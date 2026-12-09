/* Padel Host engine — Mexicano/Americano adil untuk host. Murni, tanpa dependensi. */
(function (root) {
  'use strict';
  function rngDefault() { return Math.random(); }
  function shuffle(a, rng) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

  function computeStats(state) {
    const S = {};
    state.players.forEach(p => S[p.id] = { id: p.id, name: p.name, pts: 0, played: 0, planned: 0, wins: 0, losses: 0, draws: 0, byes: 0, diff: 0, partner: {}, opp: {} });
    const inc = (o, k) => { o[k] = (o[k] || 0) + 1; };
    state.rounds.forEach(r => {
      r.byes.forEach(id => { if (S[id]) S[id].byes++; });
      r.matches.forEach(m => {
        const all = m.a.concat(m.b);
        if (!all.every(id => S[id])) return;
        all.forEach(id => S[id].planned++);
        inc(S[m.a[0]].partner, m.a[1]); inc(S[m.a[1]].partner, m.a[0]);
        inc(S[m.b[0]].partner, m.b[1]); inc(S[m.b[1]].partner, m.b[0]);
        m.a.forEach(x => m.b.forEach(y => { inc(S[x].opp, y); inc(S[y].opp, x); }));
        if (m.sa == null || m.sb == null) return;
        m.a.forEach(id => { const s = S[id]; s.pts += m.sa; s.played++; s.diff += m.sa - m.sb; m.sa > m.sb ? s.wins++ : m.sa < m.sb ? s.losses++ : s.draws++; });
        m.b.forEach(id => { const s = S[id]; s.pts += m.sb; s.played++; s.diff += m.sb - m.sa; m.sb > m.sa ? s.wins++ : m.sb < m.sa ? s.losses++ : s.draws++; });
      });
    });
    return S;
  }

  // rata-rata poin per laga; pemain tanpa laga = rata-rata semua (netral) supaya pendatang telat tidak dirugikan
  function avgOf(s) { return s.played ? s.pts / s.played : null; }
  function neutralAvg(S, ids) {
    const v = ids.map(id => avgOf(S[id])).filter(x => x != null);
    return v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0;
  }

  function ranking(state) {
    const S = computeStats(state);
    return state.players.map(p => S[p.id]).sort((a, b) => {
      const aa = avgOf(a), bb = avgOf(b);
      if ((bb == null ? -1 : bb) !== (aa == null ? -1 : aa)) return (bb == null ? -1 : bb) - (aa == null ? -1 : aa);
      return b.pts - a.pts || b.diff - a.diff || b.wins - a.wins;
    });
  }

  function buildUnits(present, byId) {
    const seen = new Set(), units = [];
    present.forEach(p => {
      if (seen.has(p.id)) return;
      const q = p.pin && byId[p.pin];
      if (q && q.present && q.pin === p.id && !seen.has(q.id)) { seen.add(p.id); seen.add(q.id); units.push({ ids: [p.id, q.id], pinned: true }); }
      else { seen.add(p.id); units.push({ ids: [p.id], pinned: false }); }
    });
    return units;
  }

  function makeRound(state, rng) {
    rng = rng || rngDefault;
    const S = computeStats(state);
    const byId = {}; state.players.forEach(p => byId[p.id] = p);
    const present = state.players.filter(p => p.present);
    const courts = Math.max(0, Math.min(state.settings.courts, Math.floor(present.length / 4)));
    if (!courts) return null;
    const presentIds = present.map(p => p.id);
    const neutral = neutralAvg(S, presentIds);
    const str = id => { const a = avgOf(S[id]); return a == null ? neutral : a; };

    // 1) siapa main / bye: yang paling sedikit main didahulukan (adil), lalu yang paling lama duduk
    let units = buildUnits(present, byId).map(u => ({ ...u, load: u.ids.reduce((a, id) => a + S[id].planned, 0) / u.ids.length, byes: u.ids.reduce((a, id) => a + S[id].byes, 0) / u.ids.length, r: rng() }));
    units.sort((a, b) => a.load - b.load || b.byes - a.byes || a.r - b.r);
    const cap = courts * 4, chosen = [];
    let total = 0;
    units.forEach(u => { if (total + u.ids.length <= cap) { chosen.push(u); total += u.ids.length; } });
    while (total % 4 !== 0 && chosen.length) total -= chosen.pop().ids.length;
    if (!total) return null;

    const playing = new Set(); chosen.forEach(u => u.ids.forEach(id => playing.add(id)));
    const pairs = chosen.filter(u => u.pinned).map(u => u.ids);
    let singles = chosen.filter(u => !u.pinned).map(u => u.ids[0]);
    const pRep = (a, b) => S[a].partner[b] || 0;
    const oRep = (A, B) => { let c = 0; A.forEach(x => B.forEach(y => c += S[x].opp[y] || 0)); return c; };
    const teamStr = t => (str(t[0]) + str(t[1])) / 2;
    const mode = state.settings.mode;
    let teams = pairs.slice(), matches = [];

    if (mode === 'americano') {
      let best = null;
      for (let i = 0; i < 400; i++) {
        const sh = shuffle(singles, rng), t = pairs.slice();
        for (let k = 0; k < sh.length; k += 2) t.push([sh[k], sh[k + 1]]);
        const ts = shuffle(t, rng); let cost = 0; const ms = [];
        t.forEach(x => { if (!pairs.includes(x)) cost += pRep(x[0], x[1]) * 1000; });
        for (let k = 0; k < ts.length; k += 2) { cost += oRep(ts[k], ts[k + 1]) * 100; ms.push([ts[k], ts[k + 1]]); }
        if (!best || cost < best.cost) best = { cost, ms };
        if (cost === 0) break;
      }
      matches = best.ms;
    } else {
      // Mexicano: urut kekuatan; kelompok 4 → 1&4 vs 2&3, ganti susunan hanya jika partner berulang
      singles = shuffle(singles, rng).sort((a, b) => str(b) - str(a));
      for (let k = 0; k < singles.length; k += 4) {
        const g = singles.slice(k, k + 4);
        if (g.length === 2) { teams.push([g[0], g[1]]); continue; }
        const opts = [[[0, 3], [1, 2]], [[0, 2], [1, 3]], [[0, 1], [2, 3]]];
        let best = null;
        opts.forEach((o, pref) => {
          const cost = o.reduce((a, [x, y]) => a + pRep(g[x], g[y]), 0) * 1000 + pref * 5;
          if (!best || cost < best.cost) best = { cost, o };
        });
        best.o.forEach(([x, y]) => teams.push([g[x], g[y]]));
      }
      teams.sort((a, b) => teamStr(b) - teamStr(a));
      const rest = teams.slice();
      while (rest.length) {
        const a = rest.shift(); let bi = 0, bc = Infinity;
        rest.forEach((b, i) => { const c = oRep(a, b) * 100 + i; if (c < bc) { bc = c; bi = i; } });
        matches.push([a, rest.splice(bi, 1)[0]]);
      }
    }
    return {
      n: state.rounds.length + 1,
      matches: matches.map(([a, b]) => ({ a: a.slice(), b: b.slice(), sa: null, sb: null })),
      byes: presentIds.filter(id => !playing.has(id))
    };
  }

  // tukar dua pemain di ronde (manual override host); skor laga terdampak direset
  function swapPlayers(round, x, y) {
    const loc = id => {
      for (let m = 0; m < round.matches.length; m++) for (const side of ['a', 'b']) { const i = round.matches[m][side].indexOf(id); if (i >= 0) return { m, side, i }; }
      const bi = round.byes.indexOf(id); return bi >= 0 ? { bye: bi } : null;
    };
    const lx = loc(x), ly = loc(y); if (!lx || !ly) return false;
    const put = (l, id) => { if (l.bye != null) round.byes[l.bye] = id; else { round.matches[l.m][l.side][l.i] = id; round.matches[l.m].sa = round.matches[l.m].sb = null; } };
    put(lx, y); put(ly, x); return true;
  }

  function standingsText(state, title) {
    const rk = ranking(state);
    const f = n => (Math.round(n * 10) / 10).toString().replace('.', ',');
    return (title || 'Klasemen') + '\n' + rk.map((s, i) => `${i + 1}. ${s.name} — rata² ${s.played ? f(s.pts / s.played) : '-'} (${s.pts} poin / ${s.played} laga, ${s.wins}M)`).join('\n');
  }

  const api = { computeStats, ranking, makeRound, swapPlayers, standingsText, avgOf };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.PadelEngine = api;
})(typeof self !== 'undefined' ? self : this);
