(() => {
  'use strict';

  /* 英語聽力單題音檔解壓與記憶體快取（直接由 originals/<year>-english-listening.zip 取出第 1–21 題對應 MP3） */
  const maxArchiveSize = 55_000_000;
  const questionTrackNumbers = [
    4, 5, 6,                       // 第 1–3 題
    8, 9, 10, 11, 12, 13, 14, 15,  // 第 4–11 題
    17, 18, 19, 20, 21, 22, 23, 24, 25, 26 // 第 12–21 題
  ];
  const yearCache = new Map();
  const pendingLoads = new Map();

  function readEntries(buffer) {
    const view = new DataView(buffer);
    let end = view.byteLength - 22;
    const minEnd = Math.max(0, end - 65535);
    while (end >= minEnd && view.getUint32(end, true) !== 0x06054b50) end--;
    if (end < minEnd) throw new Error('請選擇官方英語聽力 ZIP。');
    const count = view.getUint16(end + 10, true);
    let pos = view.getUint32(end + 16, true);
    if (count > 100 || pos + view.getUint32(end + 12, true) > end) throw new Error('ZIP 目錄格式有誤。');
    const dec = new TextDecoder();
    const entries = [];
    for (let i = 0; i < count; i++) {
      if (pos + 46 > end || view.getUint32(pos, true) !== 0x02014b50) throw new Error('ZIP 目錄格式有誤。');
      const nameLen = view.getUint16(pos + 28, true);
      if (pos + 46 + nameLen > end) throw new Error('ZIP 目錄格式有誤。');
      const name = dec.decode(new Uint8Array(buffer, pos + 46, nameLen));
      entries.push({
        name,
        method: view.getUint16(pos + 10, true),
        packedSize: view.getUint32(pos + 20, true),
        size: view.getUint32(pos + 24, true),
        offset: view.getUint32(pos + 42, true),
      });
      pos += 46 + nameLen + view.getUint16(pos + 30, true) + view.getUint16(pos + 32, true);
    }
    return entries;
  }

  async function inflateEntry(buffer, entry, mime) {
    const view = new DataView(buffer);
    if (entry.offset + 30 > view.byteLength || view.getUint32(entry.offset, true) !== 0x04034b50) {
      throw new Error('ZIP 內容格式有誤。');
    }
    const start = entry.offset + 30 + view.getUint16(entry.offset + 26, true) + view.getUint16(entry.offset + 28, true);
    const raw = new Uint8Array(buffer, start, entry.packedSize);
    let blob = new Blob([raw], { type: mime });
    if (entry.method === 8) {
      const stream = blob.stream().pipeThrough(new DecompressionStream('deflate-raw'));
      const reader = stream.getReader();
      const chunks = [];
      let total = 0;
      try {
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          total += value.byteLength;
          if (total > entry.size) throw new Error('ZIP 音檔大小異常。');
          chunks.push(value);
        }
      } finally {
        await reader.cancel().catch(() => {});
        reader.releaseLock();
      }
      blob = new Blob(chunks, { type: mime });
    } else if (entry.method !== 0) {
      throw new Error('不支援此壓縮格式。');
    }
    if (blob.size !== entry.size) throw new Error('ZIP 音檔大小異常。');
    return blob;
  }

  async function unpackYearFromBlob(year, blob) {
    if (blob.size > maxArchiveSize || blob.size < 22) throw new Error('請選擇官方英語聽力 ZIP。');
    const buffer = await blob.arrayBuffer();
    const entries = readEntries(buffer);
    const pdfRe = new RegExp('(?:^|/)' + year + 'P_Listening[^/]*\\.pdf$', 'i');
    if (!entries.some(e => pdfRe.test(e.name))) {
      throw new Error('此 ZIP 不是 ' + year + ' 年英語聽力檔案。');
    }
    const byNum = new Map();
    for (const e of entries) {
      const m = /(?:^|\/)(\d{2})\s[^/]+\.mp3$/i.exec(e.name);
      if (m) byNum.set(Number(m[1]), e);
    }
    const qEntries = questionTrackNumbers.map(n => byNum.get(n));
    if (qEntries.some(e => !e)) throw new Error('ZIP 內的 21 題音軌不完整。');
    if (qEntries.reduce((total, entry) => total + entry.size, 0) > maxArchiveSize) throw new Error('ZIP 音檔大小異常。');
    const audio = await Promise.all(qEntries.map(e => inflateEntry(buffer, e, 'audio/mpeg')));
    const urls = audio.map(blob => URL.createObjectURL(blob));
    const prev = yearCache.get(year);
    if (prev) prev.forEach(URL.revokeObjectURL);
    yearCache.set(year, urls);
    return urls;
  }

  async function ensureYearLoaded(year, customFile = null) {
    if (customFile) return unpackYearFromBlob(year, customFile);
    if (yearCache.has(year)) return yearCache.get(year);
    if (pendingLoads.has(year)) return pendingLoads.get(year);
    const task = (async () => {
      try {
        const res = await fetch(`./originals/${year}-english-listening.zip`, { credentials: 'omit' });
        if (!res.ok) throw new Error('本機未放置聽力壓縮檔');
        return await unpackYearFromBlob(year, await res.blob());
      } finally {
        pendingLoads.delete(year);
      }
    })();
    pendingLoads.set(year, task);
    return task;
  }

  globalThis.CapAudio = {
    hasYear: year => yearCache.has(year),
    async getQuestionUrl(year, qno, file = null) {
      const urls = await ensureYearLoaded(year, file);
      return urls[qno - 1] || null;
    }
  };
})();
