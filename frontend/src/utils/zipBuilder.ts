/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 轻量级标准 ZIP 压缩包生成器 (零外部依赖)
 * 支持：
 * 1. 标准 PKZIP 格式 (Local File Header + Central Directory + End of Central Directory)
 * 2. 标准 CRC-32 校验
 * 3. UTF-8 中文文件名支持 (通用位标志 bit 11 = 0x0800)
 */

export interface ZipEntryInput {
  name: string;
  data: Uint8Array | string;
}

const textEncoder = new TextEncoder();

// 预生成 CRC-32 查找表
const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

export function computeCrc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC32_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function toDosTimeDate(date: Date): { dosTime: number; dosDate: number } {
  const year = Math.max(1980, date.getFullYear());
  const month = date.getMonth() + 1;
  const day = date.getDate();
  const hours = date.getHours();
  const minutes = date.getMinutes();
  const seconds = Math.floor(date.getSeconds() / 2);

  const dosTime = ((hours & 0x1f) << 11) | ((minutes & 0x3f) << 5) | (seconds & 0x1f);
  const dosDate = (((year - 1980) & 0x7f) << 9) | ((month & 0x0f) << 5) | (day & 0x1f);
  return { dosTime, dosDate };
}

/**
 * 将多个文件条目打包为标准 ZIP 二进制 Uint8Array
 */
export function buildZipBytes(entries: ZipEntryInput[]): Uint8Array {
  const now = new Date();
  const { dosTime, dosDate } = toDosTimeDate(now);
  const utf8Flag = 0x0800; // 声明文件名采用 UTF-8 编码

  const localChunks: Uint8Array[] = [];
  const centralChunks: Uint8Array[] = [];
  let offset = 0;

  for (const entry of entries) {
    const cleanName = entry.name.replace(/^\/+/, '');
    const nameBytes = textEncoder.encode(cleanName);
    const dataBytes =
      typeof entry.data === 'string' ? textEncoder.encode(entry.data) : entry.data;
    const crc = computeCrc32(dataBytes);
    const size = dataBytes.length;

    // 1. Local File Header (30 bytes + filename)
    const localHeader = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(localHeader.buffer);
    lv.setUint32(0, 0x04034b50, true); // Local file header signature
    lv.setUint16(4, 20, true);         // Version needed to extract (2.0)
    lv.setUint16(6, utf8Flag, true);   // General purpose bit flag (UTF-8)
    lv.setUint16(8, 0, true);          // Compression method: 0 (Store)
    lv.setUint16(10, dosTime, true);   // Last mod file time
    lv.setUint16(12, dosDate, true);   // Last mod file date
    lv.setUint32(14, crc, true);       // CRC-32
    lv.setUint32(18, size, true);      // Compressed size
    lv.setUint32(22, size, true);      // Uncompressed size
    lv.setUint16(26, nameBytes.length, true); // File name length
    lv.setUint16(28, 0, true);         // Extra field length
    localHeader.set(nameBytes, 30);

    localChunks.push(localHeader, dataBytes);

    // 2. Central Directory Header (46 bytes + filename)
    const centralHeader = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(centralHeader.buffer);
    cv.setUint32(0, 0x02014b50, true); // Central file header signature
    cv.setUint16(4, 20, true);         // Version made by
    cv.setUint16(6, 20, true);         // Version needed to extract
    cv.setUint16(8, utf8Flag, true);   // General purpose bit flag (UTF-8)
    cv.setUint16(10, 0, true);         // Compression method: 0 (Store)
    cv.setUint16(12, dosTime, true);   // Last mod file time
    cv.setUint16(14, dosDate, true);   // Last mod file date
    cv.setUint32(16, crc, true);       // CRC-32
    cv.setUint32(20, size, true);      // Compressed size
    cv.setUint32(24, size, true);      // Uncompressed size
    cv.setUint16(28, nameBytes.length, true); // File name length
    cv.setUint16(30, 0, true);         // Extra field length
    cv.setUint16(32, 0, true);         // File comment length
    cv.setUint16(34, 0, true);         // Disk number start
    cv.setUint16(36, 0, true);         // Internal file attributes
    cv.setUint32(38, 0, true);         // External file attributes
    cv.setUint32(42, offset, true);    // Relative offset of local header
    centralHeader.set(nameBytes, 46);

    centralChunks.push(centralHeader);
    offset += localHeader.length + dataBytes.length;
  }

  const centralDirSize = centralChunks.reduce((sum, c) => sum + c.length, 0);

  // 3. End of Central Directory Record (22 bytes)
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);           // EOCD signature
  ev.setUint16(4, 0, true);                    // Number of this disk
  ev.setUint16(6, 0, true);                    // Disk where central directory starts
  ev.setUint16(8, entries.length, true);       // Total entries on this disk
  ev.setUint16(10, entries.length, true);      // Total entries in central directory
  ev.setUint32(12, centralDirSize, true);      // Size of central directory
  ev.setUint32(16, offset, true);              // Offset of start of central directory
  ev.setUint16(20, 0, true);                   // Comment length

  // 合并为完整 Uint8Array
  const totalSize = offset + centralDirSize + eocd.length;
  const output = new Uint8Array(totalSize);
  let pos = 0;
  for (const chunk of localChunks) {
    output.set(chunk, pos);
    pos += chunk.length;
  }
  for (const chunk of centralChunks) {
    output.set(chunk, pos);
    pos += chunk.length;
  }
  output.set(eocd, pos);

  return output;
}

/**
 * 构建标准 ZIP Blob
 */
export function createZipBlob(entries: ZipEntryInput[]): Blob {
  const bytes = buildZipBytes(entries);
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return new Blob([copy.buffer], { type: 'application/zip' });
}
