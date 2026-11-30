(function (root) {
  'use strict';
  const maxFileSize = 20 * 1024 * 1024, maxTotalSize = 50 * 1024 * 1024;
  const records = new Map(), faces = new Map();
  const family = record => `'${record.id}',sans-serif`;
  const validId = id => typeof id === 'string' && /^CourtFont_[a-f0-9]{32}$/.test(id);
  let database;
  function openDatabase() {
    if (!database) database = new Promise((resolve, reject) => {
      if (!root.indexedDB) return reject(new Error('폰트 저장 공간을 사용할 수 없습니다.'));
      const request = root.indexedDB.open('baby-court.fonts.v1', 1);
      const timer = setTimeout(() => reject(new Error('폰트 저장 공간을 열지 못했습니다.')), 2500);
      request.onupgradeneeded = () => request.result.createObjectStore('fonts', { keyPath: 'id' });
      request.onsuccess = () => { clearTimeout(timer); request.result.onversionchange = () => request.result.close(); resolve(request.result); };
      request.onerror = request.onblocked = () => { clearTimeout(timer); reject(new Error('폰트를 저장할 수 없습니다.')); };
    });
    return database;
  }
  async function store(items) {
    try {
      const db = await openDatabase();
      await new Promise((resolve, reject) => {
        const tx = db.transaction('fonts', 'readwrite');
        for (const item of items) tx.objectStore('fonts').put(item);
        tx.oncomplete = resolve; tx.onerror = tx.onabort = () => reject(tx.error);
      });
      return true;
    } catch { return false; }
  }
  async function idFor(data) {
    const digest = await root.crypto.subtle.digest('SHA-256', data);
    return 'CourtFont_' + [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, '0')).join('').slice(0, 32);
  }
  function validate(record) {
    if (!record || !validId(record.id) || typeof record.name !== 'string' || !record.name.trim() || record.name.length > 200) throw new Error('폰트 정보를 읽을 수 없습니다.');
    if (record.source === 'file') {
      if (!(record.data instanceof ArrayBuffer) || !record.data.byteLength || record.data.byteLength > maxFileSize) throw new Error('폰트 파일은 한 개당 20MB 이하로 선택해 주세요.');
      return { id: record.id, name: record.name, source: 'file', data: record.data };
    }
    if (record.source === 'local' && typeof record.local === 'string' && record.local.length > 0 && record.local.length <= 200) return { id: record.id, name: record.name, source: 'local', local: record.local };
    throw new Error('지원하지 않는 폰트 정보입니다.');
  }
  async function load(record) {
    if (faces.has(record.id)) return faces.get(record.id);
    const face = new root.FontFace(record.id, record.source === 'file' ? record.data : `local(${JSON.stringify(record.local)})`);
    try { await face.load(); } catch { throw new Error(`${record.name}: 폰트를 열지 못했습니다. 다른 폰트 파일을 선택해 주세요.`); }
    return face;
  }
  function checkTotal(incoming) {
    const combined = new Map(records);
    for (const record of incoming) combined.set(record.id, record);
    const total = [...combined.values()].reduce((sum, record) => sum + (record.data?.byteLength || 0), 0);
    if (total > maxTotalSize || combined.size > 200) throw new Error('폰트 보관함은 최대 50MB, 200개까지 사용할 수 있습니다.');
  }
  async function addMany(items) {
    const incoming = items.map(validate); checkTotal(incoming);
    // Validate the entire import before changing the library or its saved copy.
    const loaded = [];
    for (const record of incoming) loaded.push(await load(record));
    incoming.forEach((record, index) => { records.set(record.id, record); faces.set(record.id, loaded[index]); root.document.fonts.add(loaded[index]); });
    const saved = await store(incoming);
    return { saved, records: incoming };
  }
  async function fromFile(file) {
    if (!/\.(ttf|otf|woff2?)$/i.test(file.name)) throw new Error(`${file.name}: TTF·OTF·WOFF·WOFF2 파일을 선택해 주세요.`);
    if (!file.size || file.size > maxFileSize) throw new Error(`${file.name}: 폰트 파일은 한 개당 20MB 이하로 선택해 주세요.`);
    const data = await file.arrayBuffer();
    return { id: await idFor(data), name: file.name.replace(/\.(ttf|otf|woff2?)$/i, '').slice(0, 200), source: 'file', data };
  }
  async function fromLocal(font) {
    const local = font.postscriptName || font.fullName;
    const name = font.fullName || font.family;
    return validate({ id: await idFor(new TextEncoder().encode(`local:${local}`)), name: (font.style && !name.toLocaleLowerCase().includes(font.style.toLocaleLowerCase()) ? `${name} · ${font.style}` : name).slice(0, 200), source: 'local', local });
  }
  function encode(data) {
    const bytes = new Uint8Array(data); let binary = '';
    for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
    return btoa(binary);
  }
  function pack() { return [...records.values()].map(record => record.source === 'file' ? { ...record, data: encode(record.data) } : { ...record }); }
  async function unpack(items) {
    if (items === undefined) return [];
    if (!Array.isArray(items) || items.length > 200) throw new Error('폰트 보관함 형식을 확인해 주세요.');
    let total = 0;
    const incoming = [];
    for (const item of items) {
      let record = item;
      if (item?.source === 'file') {
        if (typeof item.data !== 'string' || item.data.length > Math.ceil(maxFileSize / 3) * 4) throw new Error('폰트 파일은 한 개당 20MB 이하로 선택해 주세요.');
        total += item.data.length * .75;
        if (total > maxTotalSize + items.length * 2) throw new Error('폰트 보관함은 최대 50MB까지 사용할 수 있습니다.');
        let bytes;
        try { bytes = Uint8Array.from(atob(item.data), ch => ch.charCodeAt(0)); } catch { throw new Error('폰트 파일 데이터를 읽을 수 없습니다.'); }
        record = { ...item, data: bytes.buffer };
      }
      record = validate(record);
      const expected = await idFor(record.source === 'file' ? record.data : new TextEncoder().encode(`local:${record.local}`));
      if (expected !== record.id) throw new Error('폰트 파일 정보가 일치하지 않습니다. 설정을 다시 내보내 주세요.');
      incoming.push(record);
    }
    return incoming;
  }
  const ready = root.document ? (async () => {
    try {
      const db = await openDatabase();
      const items = await new Promise((resolve, reject) => { const request = db.transaction('fonts').objectStore('fonts').getAll(); request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); });
      let failed = 0;
      for (const item of items) {
        try { const record = validate(item); checkTotal([record]); const face = await load(record); records.set(record.id, record); faces.set(record.id, face); root.document.fonts.add(face); } catch { failed++; }
      }
      return { saved: true, failed };
    } catch { return { saved: false, failed: 0 }; }
  })() : Promise.resolve({ saved: false, failed: 0 });
  const api = { family, validId, validate, fromFile, fromLocal, addMany, pack, unpack, ready, list: () => [...records.values()] };
  root.CourtStudioFonts = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(globalThis);
