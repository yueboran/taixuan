'use strict';

const fs = require('node:fs/promises');
const path = require('node:path');
const { randomUUID } = require('node:crypto');

const UUID_RE = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;

/**
 * 校验并规范化字符串输入
 */
function normalizeString(value, maxLength, label, fallback = '') {
  if (value === undefined || value === null) return fallback;
  if (typeof value !== 'string') throw new Error(`${label}格式无效。`);
  if (value.length > maxLength) throw new Error(`${label}长度不能超过 ${maxLength} 字。`);
  return value;
}

/**
 * 统计正文有效字数（去除空白符）
 */
function countWords(text) {
  if (typeof text !== 'string' || !text) return 0;
  return text.replace(/\s+/g, '').length;
}

/**
 * 构建作品摘要信息
 */
function summarizeBook(book) {
  const chapters = Array.isArray(book.chapters) ? book.chapters : [];
  const totalWords = chapters.reduce((sum, ch) => sum + (typeof ch.wordCount === 'number' ? ch.wordCount : countWords(ch.content)), 0);
  return {
    id: book.id,
    title: book.title,
    description: book.description || '',
    chapterCount: chapters.length,
    totalWords,
    createdAt: book.createdAt,
    updatedAt: book.updatedAt,
  };
}

/**
 * 本地写作作品与章节持久化存储管理器
 */
class WriterStore {
  constructor(rootDir) {
    this.rootDir = rootDir;
    this.writerDir = path.join(rootDir, '写作');
    this.trashDir = path.join(rootDir, '已删除写作');
    this.locks = new Map();
  }

  /**
   * 针对指定作品加锁串行执行异步操作，避免并发写入冲突
   */
  async transaction(key, operation) {
    const pending = (this.locks.get(key) || Promise.resolve()).catch(() => {}).then(operation);
    this.locks.set(key, pending);
    try {
      return await pending;
    } finally {
      if (this.locks.get(key) === pending) this.locks.delete(key);
    }
  }

  /**
   * 校验并返回作品目录路径
   */
  async bookDir(bookId, mustExist = true) {
    if (typeof bookId !== 'string' || !UUID_RE.test(bookId)) {
      throw new Error('作品编号无效。');
    }
    const dir = path.resolve(this.writerDir, bookId);
    if (path.dirname(dir) !== path.resolve(this.writerDir)) {
      throw new Error('作品目录路径无效。');
    }
    if (mustExist) {
      try {
        const stat = await fs.lstat(dir);
        if (!stat.isDirectory() || stat.isSymbolicLink()) throw new Error('invalid');
        await fs.access(path.join(dir, 'book.json'));
      } catch {
        throw new Error('作品不存在或已被删除。');
      }
    }
    return dir;
  }

  /**
   * 读取作品完整 JSON 数据
   */
  async readBook(bookId) {
    const dir = await this.bookDir(bookId, true);
    try {
      const raw = await fs.readFile(path.join(dir, 'book.json'), 'utf8');
      const data = JSON.parse(raw);
      if (data.version !== 1 || data.id !== bookId || !Array.isArray(data.chapters)) {
        throw new Error('invalid');
      }
      return data;
    } catch (error) {
      if (error.message === '作品不存在或已被删除。') throw error;
      throw new Error('作品数据文件损坏，已保留原文件，请勿覆盖。');
    }
  }

  /**
   * 原子写入作品 JSON 数据（带 Windows 文件占用重试）
   */
  async writeBook(book) {
    const dir = await this.bookDir(book.id, false);
    await fs.mkdir(dir, { recursive: true });
    const target = path.join(dir, 'book.json');
    const temp = path.join(dir, `book.${randomUUID()}.tmp`);
    try {
      await fs.writeFile(temp, JSON.stringify(book, null, 2), 'utf8');
      for (let i = 0; ; i++) {
        try {
          await fs.rename(temp, target);
          break;
        } catch (error) {
          if (i >= 2 || !['EPERM', 'EBUSY', 'EACCES'].includes(error.code)) throw error;
          await new Promise((resolve) => setTimeout(resolve, 120));
        }
      }
    } finally {
      await fs.unlink(temp).catch(() => {});
    }
  }

  /**
   * 列出所有写作作品摘要（按更新时间倒序）
   */
  async listBooks() {
    await fs.mkdir(this.writerDir, { recursive: true });
    const entries = await fs.readdir(this.writerDir, { withFileTypes: true });
    const books = [];
    for (const entry of entries) {
      if (!entry.isDirectory() || !UUID_RE.test(entry.name)) continue;
      try {
        const book = await this.readBook(entry.name);
        books.push(summarizeBook(book));
      } catch {
        // 忽略损坏或未完成的目录
      }
    }
    books.sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));
    return books;
  }

  /**
   * 获取指定作品详情
   */
  async getBook(bookId) {
    await this.locks.get(bookId)?.catch(() => {});
    const book = await this.readBook(bookId);
    return { book, summary: summarizeBook(book) };
  }

  /**
   * 新建写作作品，并默认创建第 1 章
   */
  async createBook(input = {}) {
    const title = normalizeString(input.title, 120, '作品名称').trim();
    if (!title) throw new Error('请输入作品名称。');
    const description = normalizeString(input.description, 1000, '作品简介').trim();
    const now = new Date().toISOString();
    const bookId = randomUUID();
    const firstChapterTitle = normalizeString(input.firstChapterTitle, 120, '章节标题').trim() || '第 1 章';
    const book = {
      version: 1,
      id: bookId,
      title,
      description,
      createdAt: now,
      updatedAt: now,
      chapters: [
        {
          id: randomUUID(),
          number: 1,
          title: firstChapterTitle,
          content: '',
          wordCount: 0,
          createdAt: now,
          updatedAt: now,
        },
      ],
    };
    await this.transaction(bookId, () => this.writeBook(book));
    return { book, summary: summarizeBook(book) };
  }

  /**
   * 更新作品基本信息
   */
  async updateBook(bookId, input = {}) {
    return this.transaction(bookId, async () => {
      const book = await this.readBook(bookId);
      if (input.title !== undefined) {
        const title = normalizeString(input.title, 120, '作品名称').trim();
        if (!title) throw new Error('作品名称不能为空。');
        book.title = title;
      }
      if (input.description !== undefined) {
        book.description = normalizeString(input.description, 1000, '作品简介').trim();
      }
      book.updatedAt = new Date().toISOString();
      await this.writeBook(book);
      return { book, summary: summarizeBook(book) };
    });
  }

  /**
   * 删除作品（移至本地回收目录）
   */
  async deleteBook(bookId) {
    return this.transaction(bookId, async () => {
      const dir = await this.bookDir(bookId, true);
      await fs.mkdir(this.trashDir, { recursive: true });
      await fs.rename(dir, path.join(this.trashDir, `${bookId}-${Date.now()}`));
      return { deletedId: bookId, message: '作品已删除，文件已移至本机回收目录。' };
    });
  }

  /**
   * 在作品中新建章节
   */
  async createChapter(bookId, input = {}) {
    return this.transaction(bookId, async () => {
      const book = await this.readBook(bookId);
      const nextNumber = book.chapters.length + 1;
      const title = normalizeString(input.title, 120, '章节标题').trim() || `第 ${nextNumber} 章`;
      const content = normalizeString(input.content, 500000, '章节正文');
      const now = new Date().toISOString();
      const chapter = {
        id: randomUUID(),
        number: nextNumber,
        title,
        content,
        wordCount: countWords(content),
        createdAt: now,
        updatedAt: now,
      };
      book.chapters.push(chapter);
      book.updatedAt = now;
      await this.writeBook(book);
      return { book, chapter, summary: summarizeBook(book) };
    });
  }

  /**
   * 更新章节标题或正文内容
   */
  async updateChapter(bookId, chapterId, input = {}) {
    if (typeof chapterId !== 'string' || !UUID_RE.test(chapterId)) {
      throw new Error('章节编号无效。');
    }
    return this.transaction(bookId, async () => {
      const book = await this.readBook(bookId);
      const chapter = book.chapters.find((item) => item.id === chapterId);
      if (!chapter) throw new Error('章节不存在。');
      if (input.title !== undefined) {
        const title = normalizeString(input.title, 120, '章节标题').trim();
        if (!title) throw new Error('章节标题不能为空。');
        chapter.title = title;
      }
      if (input.content !== undefined) {
        const content = normalizeString(input.content, 500000, '章节正文');
        chapter.content = content;
        chapter.wordCount = countWords(content);
      }
      const now = new Date().toISOString();
      chapter.updatedAt = now;
      book.updatedAt = now;
      await this.writeBook(book);
      return { book, chapter, summary: summarizeBook(book) };
    });
  }

  /**
   * 删除章节并重排序号
   */
  async deleteChapter(bookId, chapterId) {
    if (typeof chapterId !== 'string' || !UUID_RE.test(chapterId)) {
      throw new Error('章节编号无效。');
    }
    return this.transaction(bookId, async () => {
      const book = await this.readBook(bookId);
      const index = book.chapters.findIndex((item) => item.id === chapterId);
      if (index < 0) throw new Error('章节不存在。');
      book.chapters.splice(index, 1);
      book.chapters.forEach((item, idx) => {
        item.number = idx + 1;
      });
      book.updatedAt = new Date().toISOString();
      await this.writeBook(book);
      return { book, summary: summarizeBook(book) };
    });
  }

  /**
   * 调整章节顺序（上移或下移）
   */
  async reorderChapter(bookId, chapterId, direction) {
    if (typeof chapterId !== 'string' || !UUID_RE.test(chapterId)) {
      throw new Error('章节编号无效。');
    }
    if (direction !== 'up' && direction !== 'down') {
      throw new Error('排序方向无效。');
    }
    return this.transaction(bookId, async () => {
      const book = await this.readBook(bookId);
      const index = book.chapters.findIndex((item) => item.id === chapterId);
      if (index < 0) throw new Error('章节不存在。');
      const targetIndex = direction === 'up' ? index - 1 : index + 1;
      if (targetIndex < 0 || targetIndex >= book.chapters.length) {
        return { book, summary: summarizeBook(book) };
      }
      const [moved] = book.chapters.splice(index, 1);
      book.chapters.splice(targetIndex, 0, moved);
      book.chapters.forEach((item, idx) => {
        item.number = idx + 1;
      });
      book.updatedAt = new Date().toISOString();
      await this.writeBook(book);
      return { book, summary: summarizeBook(book) };
    });
  }
}

module.exports = { WriterStore, countWords };
