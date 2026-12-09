/* Impor pemain dari event Reclub. Payload Nuxt (devalue) dibaca tanpa dependensi. */
(function (root) {
  'use strict';
  const WRAP = ['Reactive', 'ShallowReactive', 'Ref', 'ShallowRef', 'EmptyRef', 'EmptyShallowRef'];

  function extractCode(s) {
    s = String(s || '').trim();
    const m = s.match(/reclub\.co\/(?:[a-z]{2}(?:-[a-z]+)?\/)?(?:m|meets?)\/([A-Za-z0-9]{4,10})/i);
    return m ? m[1].toUpperCase() : null;
  }
  const payloadUrl = code => 'https://reclub.co/m/' + code + '/_payload.json';

  function unflatten(arr) {
    const memo = new Map();
    let steps = 0;
    function R(i) {
      if (typeof i !== 'number' || i < 0) return undefined;
      if (memo.has(i)) return memo.get(i);
      if (++steps > 200000) throw new Error('payload terlalu besar');
      const v = arr[i];
      if (Array.isArray(v)) {
        if (typeof v[0] === 'string' && WRAP.includes(v[0])) { const r = R(v[1]); memo.set(i, r); return r; }
        const out = []; memo.set(i, out); v.forEach(x => out.push(R(x))); return out;
      }
      if (v && typeof v === 'object') { const o = {}; memo.set(i, o); for (const k of Object.keys(v)) o[k] = R(v[k]); return o; }
      return v;
    }
    return R;
  }

  function cleanName(n) {
    return String(n == null ? '' : n).replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 30);
  }

  // Terima teks payload JSON ATAU daftar nama biasa (satu per baris / koma / bernomor).
  function parse(text) {
    text = String(text || '').trim();
    if (!text) return { names: [], skipped: 0, title: '', source: 'kosong' };
    if (text.length > 3e6) throw new Error('teks terlalu besar');
    if (text[0] !== '[') { const k = text.indexOf('[{"data"'); if (k > 0 && k < 2000) text = text.slice(k).trim(); } // buang pembungkus (mis. r.jina.ai)
    if (text[0] === '[') {
      let arr; try { arr = JSON.parse(text); } catch (e) { arr = null; }
      if (Array.isArray(arr)) {
        const R = unflatten(arr);
        let rootObj = null;
        for (let i = 0; i < Math.min(arr.length, 12); i++) { const o = R(i); if (o && o.meet && o.meet.participants) { rootObj = o; break; } }
        if (!rootObj) { const hit = arr.findIndex(x => x && typeof x === 'object' && !Array.isArray(x) && 'participants' in x); if (hit >= 0) rootObj = { meet: R(hit), usersMap: {} }; }
        if (rootObj && rootObj.meet && Array.isArray(rootObj.meet.participants)) {
          const um = rootObj.usersMap || {};
          const names = [], seen = new Set(); let skipped = 0;
          rootObj.meet.participants.forEach(p => {
            if (!p || p.status !== 1) { skipped++; return; }          // 1 = terkonfirmasi; -1/-2 = batal/ditolak/antre
            const u = um[p.referenceId];
            const n = cleanName(u && (u.name || u.username));
            if (!n) { skipped++; return; }
            const k = n.toLowerCase(); if (seen.has(k)) return; seen.add(k); names.push(n);
          });
          return { names, skipped, title: cleanName(rootObj.meet.name), source: 'reclub' };
        }
      }
    }
    const seen = new Set(), names = [];
    text.split(/[\n,;]+/).forEach(l => {
      const n = cleanName(l.replace(/^\s*(?:\d+[.)]|[-*•])\s*/, ''));
      if (n && !seen.has(n.toLowerCase())) { seen.add(n.toLowerCase()); names.push(n); }
    });
    return { names, skipped: 0, title: '', source: 'daftar' };
  }

  const api = { extractCode, payloadUrl, parse, cleanName };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Reclub = api;
})(typeof self !== 'undefined' ? self : this);
