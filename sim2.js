// Simulateur v2 : comité + options (univers, pyramide, conviction, frein, placement de l'argent qui dort)
// Règle anti-triche : signal à la clôture du jour d, exécution à l'ouverture de la barre suivante de l'actif.
window.__C8 = ['BTC','ETH','SOL','XRP','LINK','ADA','DOT','AVAX'];
window.__BENCH = ['CW8','EUNL'];
window.__prep2 = function () {
  const I = {}, NS = [10, 15, 20, 30, 55];
  for (const s in window.__H) {
    const raw = window.__H[s].filter(x => x[4] > 0 && x[2] >= x[3] && x[1] > 0);
    const n = raw.length, t = [], o = [], h = [], l = [], c = [], qv = [], vq90 = [];
    for (const x of raw) { t.push(Math.floor(x[0] / 86400)); o.push(x[1]); h.push(x[2]); l.push(x[3]); c.push(x[4]); qv.push(x[5] || 0); }
    { let acc = 0; for (let i = 0; i < n; i++) { acc += qv[i]; if (i >= 90) acc -= qv[i - 90]; vq90.push(acc); } }
    const e20 = [], e50 = [], atr = [], rsi = [], roc = [], hh30 = [], ll = {}, hh = {}, map = {};
    let a = 0, ag = 0, al = 0;
    for (let i = 0; i < n; i++) {
      map[t[i]] = i;
      e20.push(i ? e20[i - 1] + (c[i] - e20[i - 1]) * 2 / 21 : c[i]);
      e50.push(i ? e50[i - 1] + (c[i] - e50[i - 1]) * 2 / 51 : c[i]);
      const tr = i ? Math.max(h[i] - l[i], Math.abs(h[i] - c[i - 1]), Math.abs(l[i] - c[i - 1])) : h[i] - l[i];
      if (i < 14) { a += tr / 14; atr.push(a * 14 / (i + 1)); } else atr.push((atr[i - 1] * 13 + tr) / 14);
      const d = i ? c[i] - c[i - 1] : 0, g = Math.max(d, 0), ls = Math.max(-d, 0);
      if (i <= 14) { ag += g / 14; al += ls / 14; } else { ag = (ag * 13 + g) / 14; al = (al * 13 + ls) / 14; }
      rsi.push(al === 0 ? 100 : 100 - 100 / (1 + ag / al));
      roc.push(i >= 20 ? c[i] / c[i - 20] - 1 : 0);
      let m = -1e18; for (let j = Math.max(0, i - 29); j <= i; j++) m = Math.max(m, h[j]); hh30.push(m);
    }
    for (const N of NS) { // plus haut des N barres AVANT i (sans i)
      const H = new Array(n), L = new Array(n);
      for (let i = 0; i < n; i++) { let mx = -1e18, mn = 1e18; for (let j = Math.max(0, i - N); j < i; j++) { if (h[j] > mx) mx = h[j]; if (l[j] < mn) mn = l[j]; } H[i] = mx; L[i] = mn; }
      hh[N] = H; ll[N] = L;
    }
    const grp = window.__BENCH.includes(s) ? 'bench' : ((window.__C8.includes(s) || /EUR$/.test(s) || (window.__CRY || []).includes(s)) ? 'crypto' : 'etf');
    I[s] = { t, o, h, l, c, vq90, e20, e50, atr, rsi, roc, hh30, hh, ll, map, n, grp, c8: window.__C8.includes(s) };
  }
  window.__I = I;
  return Object.keys(I).length;
};
window.__BASE = { uni: 'c8', n: 20, exitN: 10, stopK: 3, trailK: 2, thr: 3, breadth: 0.3, volmax: 0.07, ext: 2, rsiMax: 80,
  maxPos: 2, risk: 0.0149, riskMin: 0.0149, units: 1, addK: 0, skipWin: 0, entry: 'comite', btcF: 0, stopPct: 0, stopCap: 0, allin: 0, beTrail: 0, heat: 0, topN: 10, brake: 0, park: 'cash', fee: 0.0015 };
window.__sim2 = function (P, from, to, wantTrades) {
  const I = window.__I, fee = P.fee;
  const S = Object.keys(I).filter(s => I[s].grp !== 'bench' && (P.uni === 'all' ? true : P.uni === 'top' ? I[s].grp === 'crypto' : P.uni === 'c8e' ? (I[s].c8 || I[s].grp === 'etf') : P.uni === 'call' ? I[s].grp === 'crypto' : I[s].c8));
  const B = I[P.park === 'etf' ? (I.CW8 ? 'CW8' : 'EUNL') : 'CW8'] || null;
  let cash = 20, pos = [], pend = [], eqs = [], trades = 0, wins = 0, streak = 0, peak = 20, lastB = null, expo = 0;
  const log = [], lastRes = {};
  const sdist = (px, atr) => { let x = P.stopPct ? P.stopPct * px : P.stopK * atr; if (P.stopCap) x = Math.min(x, P.stopCap * px); return x; };
  const cap = g => P.maxE ? (g === 'etf' ? P.maxE : P.maxPos) : P.maxPos;
  const cnt = (g, arr) => P.maxE ? arr.filter(p => I[p.s].grp === g).length : arr.length;
  const med = a => { a = a.slice().sort((x, y) => x - y); return a.length ? a[Math.floor(a.length / 2)] : 0; };
  const eqNow = () => cash + pos.reduce((u, p) => u + p.q * p.last, 0);
  const close = (p, px, d, why) => {
    const proceeds = p.q * px * (1 - fee); let back = proceeds;
    if (P.park === 'etf') back = proceeds * (1 - fee);
    cash += back; trades++; const pnl = back - p.cost; if (pnl > 0) { wins++; streak = 0; } else streak++;
    lastRes[p.s] = pnl > 0;
    if (wantTrades) log.push([p.s, p.d0, d, +(pnl).toFixed(3), p.u, why]);
  };
  for (let d = from; d <= to; d++) {
    // placement de l'argent qui dort
    if (P.park === 'mm') cash *= Math.pow(1 + (window.__MM[new Date(d * 864e5).getUTCFullYear()] || 0), 1 / 365);
    if (P.park === 'etf' && B) { const i = B.map[d]; if (i !== undefined) { if (lastB) cash *= B.c[i] / lastB; lastB = B.c[i]; } }
    const bar = {}; for (const s of S) { const i = I[s].map[d]; if (i !== undefined) bar[s] = i; }
    // 1 sorties décidées la veille
    for (let k = pos.length - 1; k >= 0; k--) { const p = pos[k]; if (p.ex && bar[p.s] !== undefined) { close(p, I[p.s].o[bar[p.s]], d, 'sortie'); pos.splice(k, 1); } }
    const eq0 = eqNow(); peak = Math.max(peak, eq0);
    let rmul = 1;
    if ((P.brake === 1 || P.brake === 3) && streak >= 2) rmul *= 0.5;
    if ((P.brake === 2 || P.brake === 3) && eq0 < peak * 0.9) rmul *= 0.5;
    // 2 renforts (pyramide)
    for (const p of pos) {
      const i = bar[p.s]; if (!p.add || i === undefined) continue; p.add = false;
      const op = I[p.s].o[i]; const ns = Math.max(p.stop, op - sdist(op, p.atr0)); if (op <= ns) continue;
      const openRisk = p.lots.reduce((u, z) => u + z.q * Math.max(0, z.e - ns), 0);
      const allowed = p.r * eq0 - openRisk; if (allowed <= 0) continue;
      let size = Math.min(allowed * op / (op - ns), cash * (P.park === 'etf' ? 1 - fee : 1)); if (size < 0.5) continue;
      cash -= P.park === 'etf' ? size / (1 - fee) : size;
      const q = size / (op * (1 + fee)); p.q += q; p.cost += P.park === 'etf' ? size / (1 - fee) : size; p.lots.push({ q, e: op });
      p.stop = ns; p.lastAdd = op; p.u++;
    }
    // 3 entrées en attente
    const keep = [];
    for (const e of pend) {
      const i = bar[e.s];
      if (i === undefined) { if (--e.ttl >= 0) keep.push(e); continue; }
      if (pos.some(p => p.s === e.s) || cnt(I[e.s].grp, pos) >= cap(I[e.s].grp)) continue;
      const en = I[e.s].o[i], sd = sdist(en, e.atr), st = en - sd; if (st <= 0) continue;
      let r = P.risk;
      if (P.riskMin < P.risk) { const lo = P.thr - 1, f = Math.max(0, Math.min(1, (e.v - lo) / Math.max(1, 4 - lo))); r = P.riskMin + (P.risk - P.riskMin) * f; }
      r *= rmul;
      if (P.heat) { const openAll = pos.reduce((u, p) => u + p.lots.reduce((v, z) => v + z.q * Math.max(0, z.e - p.stop), 0), 0); if (openAll + r * eq0 > P.heat * eq0) continue; }
      let size = P.allin ? eq0 / P.maxPos : r * eq0 / (sd / en); const avail = P.park === 'etf' ? cash * (1 - fee) : cash;
      size = Math.min(size, avail); if (size < 0.5) continue;
      const out = P.park === 'etf' ? size / (1 - fee) : size; cash -= out;
      const q = size / (en * (1 + fee));
      pos.push({ s: e.s, q, cost: out, e: en, stop: st, hh: I[e.s].h[i], last: en, ex: false, atr0: e.atr, lastAdd: en, u: 1, r, add: false, lots: [{ q, e: en }], d0: d });
    }
    pend = keep;
    // 4 stops touchés pendant la journée
    for (let k = pos.length - 1; k >= 0; k--) { const p = pos[k], i = bar[p.s]; if (i === undefined) continue; const X = I[p.s]; if (X.l[i] <= p.stop) { close(p, Math.min(X.o[i], p.stop), d, 'stop'); pos.splice(k, 1); } }
    // 5 fin de journée : stop suiveur, sortie au plus bas N j, renfort
    for (const p of pos) {
      const i = bar[p.s]; if (i === undefined) continue; const X = I[p.s];
      p.hh = Math.max(p.hh, X.h[i]); p.stop = Math.max(p.stop, p.hh - P.trailK * X.atr[i]); p.last = X.c[i];
      if (P.beTrail) { if (p.hh >= p.e * 1.02) p.stop = Math.max(p.stop, p.e); if (p.hh >= p.e * 1.03) p.stop = Math.max(p.stop, p.hh * 0.985); }
      if (P.exitN && X.c[i] < X.ll[P.exitN][i]) p.ex = true;
      if (!p.ex && p.u < P.units && X.c[i] >= p.lastAdd + (P.addK || P.stopK) * p.atr0) p.add = true;
    }
    // 6 signaux (avec seulement les données jusqu'à d)
    if (d < to) {
      let ok = S.filter(s => bar[s] !== undefined && bar[s] >= 60);
      if (P.uni === 'top') ok = ok.sort((a, b) => I[b].vq90[bar[b]] - I[a].vq90[bar[a]]).slice(0, P.topN || 10);
      const grpBr = {};
      for (const g of ['crypto', 'etf']) { const xs = ok.filter(s => I[s].grp === g); grpBr[g] = xs.length ? xs.filter(s => I[s].c[bar[s]] > I[s].e50[bar[s]]).length / xs.length : 0; }
      const mdg = {}; for (const g of ['crypto','etf']) mdg[g] = med(ok.filter(s => I[s].grp === g).map(s => I[s].roc[bar[s]]));
      const cand = []; const BB = I.BTC, bi = BB ? BB.map[d] : undefined; const btcOk = bi !== undefined && BB.c[bi] > BB.e50[bi];
      for (const s of ok) {
        const i = bar[s], X = I[s], c = X.c[i];
        if (P.entry === 'pull') { if (c > X.e50[i] && X.e20[i] > X.e50[i] && X.l[i] <= X.e20[i] && c > X.e20[i] && c > X.o[i] && (!P.btcF || btcOk)) cand.push({ s, sc: X.roc[i] - mdg[X.grp], atr: X.atr[i], v: 4, ttl: 3 }); continue; }
        if (!(c > X.hh[P.n][i])) continue;
        if (P.skipWin && lastRes[s] === true) { lastRes[s] = null; continue; }
        if (P.entry === 'donch') { if (c > X.e50[i] && (!P.btcF || btcOk)) cand.push({ s, sc: X.roc[i] - mdg[X.grp], atr: X.atr[i], v: 4, ttl: 3 }); continue; }
        let v = 0;
        if (X.e20[i] > X.e50[i] && c > X.e50[i]) v++;
        if (X.atr[i] / c < P.volmax && c > 0.85 * X.hh30[i]) v++;
        if ((c - X.e20[i]) / X.atr[i] < P.ext && X.rsi[i] < P.rsiMax) v++;
        if (grpBr[X.grp] >= P.breadth) v++;
        if (v >= P.thr - 1) cand.push({ s, sc: X.roc[i] - mdg[X.grp], atr: X.atr[i], v, ttl: 3 });
      }
      cand.sort((a, b) => b.sc - a.sc);
      for (const c of cand) { const g = I[c.s].grp; if (cap(g) - cnt(g, pos.filter(p => !p.ex)) - cnt(g, pend) <= 0) continue; if (pos.some(p => p.s === c.s) || pend.some(p => p.s === c.s)) continue; pend.push(c); }
    }
    const eq = eqNow(); eqs.push([d, eq]);
    expo += pos.reduce((u, p) => u + p.q * p.last, 0) / eq;
  }
  return { eqs, trades, wins, log, expo: expo / eqs.length };
};
window.__st2 = function (r) {
  const e = r.eqs; let pk = 20, dd = 0;
  for (const x of e) { pk = Math.max(pk, x[1]); dd = Math.min(dd, x[1] / pk - 1); }
  const mo = {}; for (const x of e) mo[new Date(x[0] * 864e5).toISOString().slice(0, 7)] = x[1];
  let prev = 20; const ms = []; for (const k of Object.keys(mo)) { ms.push(mo[k] / prev - 1); prev = mo[k]; }
  const end = e[e.length - 1][1], yrs = (e[e.length - 1][0] - e[0][0] + 1) / 365.25;
  return { end, cagr: Math.pow(end / 20, 1 / yrs) - 1, dd, tr: r.trades, w: r.wins, ms, expo: r.expo };
};
// Taux monétaires annuels approximatifs (BCE) pour l'argent qui dort
window.__MM = {2019:-0.0045,2020:-0.0055,2021:-0.0057,2022:0.0,2023:0.032,2024:0.036,2025:0.022,2026:0.019};
// Note : réglage = 2019-2022, test = 2023-2026 ; une version est adoptée si cette note monte d'au moins 0,5 point sur 2019-2022
window.__score = s => s.cagr - (s.dd < -0.20 ? 2 * (-s.dd - 0.20) : 0);

// Versions retenues (paramètres)
// v5  = BASE + {stopK:2, trailK:8}
// v9  = v5 + {units:2, addK:2}
// v10 = v9 + {riskMin:0.01}
// v12 = v10 + {skipWin:1}
// Anciennes versions rejouées sur 8 ans (bougies 1 jour) :
// v1 = {entry:'pull', stopPct:0.0149, allin:1, maxPos:1, beTrail:1, trailK:1e9, exitN:0}
// v2 = {entry:'donch', n:20, stopK:2, trailK:3, exitN:10, maxPos:3}
// v3 = v2 + {btcF:1}
