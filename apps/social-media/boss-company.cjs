'use strict';
const fs = require('node:fs/promises');
const path = require('node:path');
const { createHash } = require('node:crypto');

const VALID_STATUSES = new Set(['pending', 'approved', 'favorited', 'ignored']);

function uniqueStrings(list) {
  const out = [];
  const seen = new Set();
  for (const item of Array.isArray(list) ? list : []) {
    const text = String(item || '').trim();
    if (!text || seen.has(text)) continue;
    seen.add(text);
    out.push(text);
  }
  return out;
}

function cleanObject(obj) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return {};
  const out = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v === null || v === undefined) continue;
    if (typeof v === 'string' && !v.trim()) continue;
    out[k] = typeof v === 'string' ? v.trim() : v;
  }
  return out;
}

function companyIdFrom(job) {
  const url = String(job?.companyUrl || '').trim();
  const urlMatch = /\/gongsi\/([\w~-]+)\.html/i.exec(url);
  if (urlMatch?.[1]) return `boss_${urlMatch[1]}`;
  const key = String(job?.registration?.['统一社会信用代码'] || job?.registration?.['企业名称'] || job?.company || '').trim();
  if (!key) return '';
  return 'comp_' + createHash('sha1').update(key).digest('hex').slice(0, 16);
}

/**
 * 仅从抓取到的记录中提取纯公司维度信息，严格排除所有职位字段（如职位名称、薪资、JD、职位链接等）
 */
function extractCompanyFromJob(job) {
  if (!job || typeof job !== 'object') return null;
  const name = String(job.company || '').trim();
  const registration = cleanObject(job.registration);
  const fullName = String(registration['企业名称'] || name).trim();
  const id = companyIdFrom(job);
  if (!id || (!name && !fullName)) return null;

  const rawProfile = job.companyProfile && typeof job.companyProfile === 'object' ? job.companyProfile : {};
  const companyProfile = {
    introduction: String(rawProfile.introduction || '').trim(),
    products: uniqueStrings(rawProfile.products),
    benefits: uniqueStrings(rawProfile.benefits),
    workingHours: uniqueStrings(rawProfile.workingHours),
    talentDevelopment: uniqueStrings(rawProfile.talentDevelopment),
  };
  if (rawProfile.recruitment && typeof rawProfile.recruitment === 'object') {
    companyProfile.recruitment = {
      total: Number.isFinite(rawProfile.recruitment.total) ? rawProfile.recruitment.total : 0,
      categories: Array.isArray(rawProfile.recruitment.categories)
        ? rawProfile.recruitment.categories
            .filter((item) => item && typeof item.name === 'string')
            .map((item) => ({ name: item.name.trim(), count: Number(item.count || 0) }))
        : [],
    };
  }

  const companyAddresses = uniqueStrings([
    ...(Array.isArray(job.companyAddresses) ? job.companyAddresses : []),
    job.address,
  ]);
  const benefits = uniqueStrings([
    ...(Array.isArray(job.benefits) ? job.benefits : []),
    ...companyProfile.benefits,
  ]);

  return {
    id,
    name: name || fullName,
    fullName: fullName || name,
    companyUrl: String(job.companyUrl || '').trim(),
    cities: uniqueStrings([job.city]),
    companyInfo: uniqueStrings(job.companyInfo),
    companyAddresses,
    benefits,
    registration,
    companyProfile,
  };
}

function mergeCompanyRecord(existing, incoming) {
  const now = new Date().toISOString();
  if (!existing) {
    return {
      ...incoming,
      status: 'pending',
      savedResearch: null,
      firstSeenAt: now,
      updatedAt: now,
    };
  }

  const prevReg = cleanObject(existing.registration);
  const nextReg = cleanObject(incoming.registration);
  const registration = { ...prevReg, ...nextReg };

  const prevProf = existing.companyProfile || {};
  const nextProf = incoming.companyProfile || {};
  const introduction =
    (nextProf.introduction || '').length >= (prevProf.introduction || '').length
      ? nextProf.introduction || prevProf.introduction || ''
      : prevProf.introduction || '';

  const companyProfile = {
    introduction,
    products: uniqueStrings([...(prevProf.products || []), ...(nextProf.products || [])]),
    benefits: uniqueStrings([...(prevProf.benefits || []), ...(nextProf.benefits || [])]),
    workingHours: uniqueStrings([...(prevProf.workingHours || []), ...(nextProf.workingHours || [])]),
    talentDevelopment: uniqueStrings([
      ...(prevProf.talentDevelopment || []),
      ...(nextProf.talentDevelopment || []),
    ]),
    recruitment:
      (nextProf.recruitment?.total || 0) >= (prevProf.recruitment?.total || 0)
        ? nextProf.recruitment || prevProf.recruitment
        : prevProf.recruitment,
  };

  return {
    ...existing,
    name: incoming.name || existing.name,
    fullName: registration['企业名称'] || incoming.fullName || existing.fullName,
    companyUrl: incoming.companyUrl || existing.companyUrl,
    cities: uniqueStrings([...(existing.cities || []), ...(incoming.cities || [])]),
    companyInfo: uniqueStrings([...(existing.companyInfo || []), ...(incoming.companyInfo || [])]),
    companyAddresses: uniqueStrings([
      ...(existing.companyAddresses || []),
      ...(incoming.companyAddresses || []),
    ]),
    benefits: uniqueStrings([...(existing.benefits || []), ...(incoming.benefits || [])]),
    registration,
    companyProfile,
    updatedAt: now,
  };
}

class BossCompanyPool {
  constructor(root = path.join(__dirname, '数据')) {
    this.root = path.resolve(root);
    this.file = path.join(this.root, 'boss-companies-v1.json');
    this.tail = Promise.resolve();
    this.companies = [];
  }

  async init() {
    if (!this.loading) {
      this.loading = (async () => {
        await fs.mkdir(this.root, { recursive: true });
        try {
          const data = JSON.parse(await fs.readFile(this.file, 'utf8'));
          if (data.version !== 1 || !Array.isArray(data.companies)) {
            throw Error('公司研判库格式异常');
          }
          this.companies = data.companies;
        } catch (e) {
          if (e.code !== 'ENOENT') throw e;
          this.companies = [];
        }
      })();
    }
    await this.loading;
  }

  change(fn) {
    const operation = this.tail.then(async () => {
      await this.init();
      const companies = this.companies.slice();
      const result = fn(companies);
      await fs.writeFile(this.file + '.tmp', JSON.stringify({ version: 1, companies }, null, 2), 'utf8');
      await fs.rename(this.file + '.tmp', this.file);
      this.companies = companies;
      return result;
    });
    this.tail = operation.catch(() => {});
    return operation;
  }

  async snapshot() {
    await this.init();
    await this.tail;
    return structuredClone({ companies: this.companies });
  }

  upsertFromJob(job) {
    const incoming = extractCompanyFromJob(job);
    if (!incoming) return Promise.resolve(false);
    return this.change((companies) => {
      const idx = companies.findIndex(
        (c) =>
          c.id === incoming.id ||
          (incoming.companyUrl && c.companyUrl === incoming.companyUrl) ||
          (incoming.fullName && c.fullName === incoming.fullName)
      );
      if (idx < 0) {
        companies.unshift(mergeCompanyRecord(null, incoming));
        return true;
      }
      companies[idx] = mergeCompanyRecord(companies[idx], incoming);
      return false;
    });
  }

  syncFromJobs(jobs) {
    if (!Array.isArray(jobs) || !jobs.length) {
      return Promise.resolve({ total: 0, added: 0, updated: 0 });
    }
    return this.change((companies) => {
      let added = 0;
      let updated = 0;
      for (const job of jobs) {
        const incoming = extractCompanyFromJob(job);
        if (!incoming) continue;
        const idx = companies.findIndex(
          (c) =>
            c.id === incoming.id ||
            (incoming.companyUrl && c.companyUrl === incoming.companyUrl) ||
            (incoming.fullName && c.fullName === incoming.fullName)
        );
        if (idx < 0) {
          companies.push(mergeCompanyRecord(null, incoming));
          added++;
        } else {
          companies[idx] = mergeCompanyRecord(companies[idx], incoming);
          updated++;
        }
      }
      return { total: companies.length, added, updated };
    });
  }

  review(id, status) {
    if (!VALID_STATUSES.has(status)) throw Error('无效的公司研判状态');
    return this.change((companies) => {
      const idx = companies.findIndex((c) => c.id === id);
      if (idx < 0) throw Error('公司记录不存在');
      companies[idx] = { ...companies[idx], status, updatedAt: new Date().toISOString() };
      return companies[idx];
    });
  }

  saveResearch(id, payload = {}) {
    return this.change((companies) => {
      const idx = companies.findIndex((c) => c.id === id);
      if (idx < 0) throw Error('公司记录不存在');
      const prev = companies[idx];
      const nextStatus =
        payload.status && VALID_STATUSES.has(payload.status) ? payload.status : prev.status;

      if (payload.clear) {
        companies[idx] = {
          ...prev,
          status: nextStatus,
          savedResearch: null,
          updatedAt: new Date().toISOString(),
        };
        return companies[idx];
      }

      const prevSaved = prev.savedResearch || {};
      const nextSaved = {
        aiAnalysis:
          payload.aiAnalysis !== undefined ? String(payload.aiAnalysis || '').trim() : prevSaved.aiAnalysis || '',
        model: payload.model !== undefined ? String(payload.model || '').trim() : prevSaved.model || '',
        webSources:
          payload.webSources !== undefined
            ? (Array.isArray(payload.webSources) ? payload.webSources : []).map((s) => ({
                title: String(s?.title || '').trim(),
                url: String(s?.url || '').trim(),
                snippet: String(s?.snippet || '').trim(),
              })).filter((s) => s.title || s.url)
            : prevSaved.webSources || [],
        notes: payload.notes !== undefined ? String(payload.notes || '').trim() : prevSaved.notes || '',
        savedAt: new Date().toISOString(),
      };

      const hasContent =
        Boolean(nextSaved.aiAnalysis) ||
        Boolean(nextSaved.webSources?.length) ||
        Boolean(nextSaved.notes);

      companies[idx] = {
        ...prev,
        status: nextStatus,
        savedResearch: hasContent ? nextSaved : null,
        updatedAt: new Date().toISOString(),
      };
      return companies[idx];
    });
  }

  remove(id) {
    return this.change((companies) => {
      const idx = companies.findIndex((c) => c.id === id);
      if (idx < 0) throw Error('公司记录不存在');
      companies.splice(idx, 1);
    });
  }
}

const companyPoolKey = Symbol.for('starmap.boss.company.v1');
const bossCompanyPool =
  globalThis[companyPoolKey] ?? (globalThis[companyPoolKey] = new BossCompanyPool(process.env.SOCIAL_DATA_DIR));
Object.setPrototypeOf(bossCompanyPool, BossCompanyPool.prototype);

module.exports = {
  BossCompanyPool,
  bossCompanyPool,
  extractCompanyFromJob,
};
