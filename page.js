// Fabrique la page de résultats (docs/index.html), publiée gratuitement par GitHub Pages.
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const pct = (v, signe = true) => (v == null || isNaN(v)) ? '—' : (signe && v > 0 ? '+' : '') + String(v).replace('.', ',').replace('-', '−') + ' %';
const eur = (v) => v == null ? '—' : v.toLocaleString('fr-FR', { maximumFractionDigits: v >= 100 ? 0 : 2 }) + ' €';
const COUL = ['#2e9e6a', '#3f7dd8', '#c06090', '#e08a3c', '#7f7fbf', '#5aa5a0', '#b0563f', '#9a9a3a', '#8c6d3f', '#d16ba5', '#4f8f4f', '#a58bd0'];

function graphique(res) {
  // Pour rester lisible : v13, v14, v15, les 5 dernières versions gardées et la meilleure
  const adop = res.versions.filter((v) => v.statut === 'adoptée').map((v) => v.nom);
  const noms = [...new Set(['v13', 'v14', 'v15', ...adop.slice(-5), res.meilleure])].filter((n) => res.courbes[n]);
  const mois = Object.keys(res.courbes[noms[0]] || {}).sort();
  if (!mois.length) return '';
  const W = 760, H = 330, m = { t: 22, r: 12, b: 26, l: 52 };
  const series = noms.map((n, i) => ({ n, c: COUL[i % COUL.length], v: mois.map((k) => res.courbes[n][k]) }));
  if (res.etf) series.push({ n: 'ETF monde', c: '#555', v: mois.map((k) => res.etf[k]), dash: true });
  const tous = series.flatMap((s) => s.v).filter((x) => x > 0);
  const lo = Math.log(Math.min(15, ...tous) * 0.9), hi = Math.log(Math.max(30, ...tous) * 1.05);
  const x = (i) => m.l + (W - m.l - m.r) * i / (mois.length - 1);
  const y = (v) => m.t + (H - m.t - m.b) * (1 - (Math.log(Math.max(v, 1e-6)) - lo) / (hi - lo));
  let svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Capital de chaque version depuis 2019">`;
  for (const t of [5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000]) if (Math.log(t) > lo && Math.log(t) < hi) svg += `<line x1="${m.l}" x2="${W - m.r}" y1="${y(t)}" y2="${y(t)}" class="g"/><text x="${m.l - 6}" y="${y(t) + 4}" text-anchor="end">${t} €</text>`;
  mois.forEach((k, i) => { if (k.endsWith('-01')) svg += `<text x="${x(i)}" y="${H - 8}" text-anchor="middle">${k.slice(0, 4)}</text>`; });
  for (const [k, lab] of [['2023-01', 'validation'], ['2025-01', 'test']]) { const i = mois.indexOf(k); if (i > 0) svg += `<line x1="${x(i)}" x2="${x(i)}" y1="${m.t}" y2="${H - m.b}" class="z"/><text x="${x(i) + 4}" y="${m.t - 6}">${lab} →</text>`; }
  svg += `<text x="${m.l + 4}" y="${m.t - 6}">réglage →</text>`;
  for (const s of series) svg += `<polyline fill="none" stroke="${s.c}" stroke-width="${s.n === res.meilleure ? 3 : 1.6}"${s.dash ? ' stroke-dasharray="5 4"' : ''} points="${s.v.map((v, i) => v ? x(i).toFixed(1) + ',' + y(v).toFixed(1) : '').filter(Boolean).join(' ')}"/>`;
  svg += '</svg>';
  const leg = series.map((s) => `<span><i style="background:${s.c}"></i>${esc(s.n)}${s.n === res.meilleure ? ' (meilleure)' : ''} : ${eur(s.v[s.v.length - 1])}</span>`).join('');
  return `<div class="carte">${svg}<div class="leg">${leg}</div></div>`;
}

function ligne(v) {
  const st = v.statut === 'adoptée' ? 'ok' : v.statut === 'rejetée' ? 'ko' : 'neutre';
  const bloc = (lab, p) => p ? `<div><b>${lab}</b>${pct(p.an)}/an<small>pire baisse ${pct(p.baisse, false)}${p.trades ? ' · ' + p.gagnes + '/' + p.trades + ' gagnés' : ''}</small></div>` : '';
  return `<div class="v"><div class="h"><strong>${esc(v.nom || 'essai')} · ${esc(v.titre)}</strong><span class="b ${st}">${esc(v.statut)}</span></div>
<p>${esc(v.changement)}${v.base ? ' <small>(testé à partir de ' + esc(v.base) + ')</small>' : ''}</p><div class="n">${bloc('Réglage 2019-22', v.R)}${bloc('Validation 2023-24', v.V)}${bloc('Test 2025 →', v.T)}</div></div>`;
}

function construirePage(res) {
  const best = res.versions.find((v) => v.nom === res.meilleure);
  const mois = res.etf ? Object.keys(res.etf).sort() : [];
  let etfT = null;
  if (mois.length) { const a = res.etf['2024-12'], b = res.etf[mois[mois.length - 1]]; const n = mois.length - mois.indexOf('2024-12') - 1; if (a && b && n > 0) etfT = +((Math.pow(b / a, 12 / n) - 1) * 100).toFixed(1); }
  return `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Robot trading papier · résultats</title><style>
body{margin:0;font:15px/1.45 system-ui,-apple-system,Segoe UI,sans-serif;background:#f7f7f5;color:#1d1d1b}
main{max-width:820px;margin:0 auto;padding:18px 14px 40px}h1{font-size:20px;margin:0 0 4px}h2{font-size:16px;margin:22px 0 8px}
.sous{color:#6b6b66;font-size:13px}.carte{background:#fff;border:1px solid #e4e4df;border-radius:10px;padding:12px;margin:10px 0}
.kpi{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}.kpi div{background:#fff;border:1px solid #e4e4df;border-radius:10px;padding:10px}
.kpi b{display:block;font-size:12px;color:#6b6b66;font-weight:500}.kpi span{font-size:20px;font-variant-numeric:tabular-nums}
svg{width:100%;height:auto}svg text{font-size:11px;fill:#6b6b66}svg .g{stroke:#eee}svg .z{stroke:#bbb;stroke-dasharray:3 3}
.leg{display:flex;flex-wrap:wrap;gap:6px 14px;font-size:12px;margin-top:6px}.leg i{display:inline-block;width:12px;height:3px;margin-right:5px;vertical-align:middle}
.v{background:#fff;border:1px solid #e4e4df;border-radius:10px;padding:10px 12px;margin:8px 0}.v .h{display:flex;justify-content:space-between;gap:8px;align-items:baseline}
.v p{margin:4px 0 6px;font-size:14px}.v small{color:#6b6b66}.n{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}.n div{font-variant-numeric:tabular-nums}
.n b{display:block;font-size:11px;color:#6b6b66;font-weight:500}.n small{display:block;font-size:11px}
.b{font-size:12px;padding:1px 8px;border-radius:99px}.ok{background:#e3f4ea;color:#1f7a4c}.ko{background:#fbe6e4;color:#a33a2c}.neutre{background:#eee;color:#555}
details summary{cursor:pointer;color:#3f7dd8}@media(max-width:520px){.kpi span{font-size:17px}.n{grid-template-columns:1fr 1fr 1fr;font-size:13px}}
</style></head><body><main>
<h1>Robot d’entraînement · trading papier</h1>
<div class="sous">Mis à jour le ${new Date(res.maj).toLocaleString('fr-FR', { timeZone: 'Europe/Paris' })} · bougies jusqu’au ${esc(res.dernier_jour)} · ${res.symboles} actifs · argent fictif, départ 20 €</div>
<div class="kpi" style="margin-top:12px"><div><b>Meilleure : ${esc(res.meilleure)} · test 2025 →</b><span>${best ? pct(best.T.an) + '/an' : '—'}</span></div>
<div><b>ETF monde · même période</b><span>${etfT == null ? '—' : pct(etfT) + '/an'}</span></div>
<div><b>Pire baisse ${esc(res.meilleure)} · test</b><span>${best ? pct(best.T.baisse, false) : '—'}</span></div></div>
<div class="carte" style="font-size:14px">${res.passage ? `Dernier passage : <b>${res.passage.essais.toLocaleString('fr-FR')}</b> simulations en ${String(res.passage.minutes).replace('.', ',')} min, <b>${res.passage.adoptees}</b> version(s) gardée(s). ` : ''}Total depuis le début : <b>${(res.total_essais || 0).toLocaleString('fr-FR')}</b> simulations, <b>${res.versions.filter((v) => v.statut === 'adoptée').length}</b> versions gardées.</div>
<h2>Capital de 20 € depuis 2019</h2>${graphique(res)}
<h2>Versions</h2>${res.versions.slice().reverse().map(ligne).join('')}
<details class="carte"><summary>Derniers essais rejetés (${res.essais.length})</summary>${res.essais.slice().reverse().map(ligne).join('')}</details>
<h2>Comment il apprend</h2><div class="carte"><p>Chaque dimanche, le robot télécharge les nouvelles bougies (archives publiques Binance, en dollars) et fait 200 simulations (ou 1 000 à 10 000 quand tu le lances à la main) : d’abord les idées de sa liste, puis des réglages tirés au hasard autour de la meilleure version. Il garde un changement seulement s’il fait mieux sur 2019-2022 <b>et</b> pas moins bien sur 2023-2024, avec une pénalité si la pire baisse dépasse 20 %. La période 2025 → aujourd’hui ne sert jamais à choisir : c’est elle qui dit si le robot progresse vraiment.</p>
<p>Plus il essaie, plus il risque de « coller au passé ». Si le test 2025 → baisse pendant que le réglage monte, c’est le signal qu’il triche sans le vouloir. Aucun gain n’est garanti.</p></div>
</main></body></html>`;
}

module.exports = { construirePage };
