// Robot d'entraînement d'Ambroise : chaque semaine, il met les prix à jour, essaie des changements de règle
// et ne garde que ceux qui font mieux sur 2019-2022 (réglage) ET 2023-2024 (validation).
// La période 2025 → aujourd'hui (test) ne sert jamais à choisir : c'est la note honnête.
// Argent fictif. Aucun ordre n'est passé. Aucune IA payante n'est appelée.
const fs = require('fs');
const path = require('path');
const { toutMettreAJour } = require('./donnees');
const { construirePage } = require('./page');

const RACINE = __dirname;
const ETAT = path.join(RACINE, 'etat.json');

// --- Simulateur (même code que celui des tests précédents, avec volumes et risque total) ---
const W = {};
new Function('window', fs.readFileSync(path.join(__dirname, 'sim2.js'), 'utf8'))(W);

const C8 = ['BTC', 'ETH', 'SOL', 'XRP', 'LINK', 'ADA', 'DOT', 'AVAX'];
const AUTRES = ['DOGE', 'LTC', 'BCH', 'ATOM', 'NEAR', 'UNI', 'AAVE', 'ALGO', 'XLM', 'TRX', 'FIL', 'ETC', 'SHIB', 'XTZ', 'ICP', 'INJ', 'GRT', 'SAND', 'MANA', 'KSM', 'SNX', 'PEPE', 'SUI', 'FTT'];
W.__CRY = C8.concat(AUTRES);

const jour = (y, m, d) => Date.UTC(y, m - 1, d) / 864e5;
const PERIODES = { R: [jour(2019, 1, 1), jour(2022, 12, 31)], V: [jour(2023, 1, 1), jour(2024, 12, 31)], T: [jour(2025, 1, 1), null] };

const V13 = { ...W.__BASE, stopK: 2, trailK: 8, units: 2, addK: 2, risk: 0.02, riskMin: 0.0134, skipWin: 1 };

// Idées à essayer, dans l'ordre. Les deux premières sont la v14 et la v15 demandées par Ambroise.
const IDEES = [
  { nom: 'v14', titre: 'Sortie plus patiente', changement: 'Sortie quand le prix casse son plus bas des 20 jours au lieu de 10 (Turtles, système 2).', p: { exitN: 20 } },
  { nom: 'v15', titre: 'Univers choisi sans tricher', changement: 'Chaque jour, seulement les 10 cryptos les plus échangées sur 90 jours, parmi 32, au lieu des 8 grandes choisies aujourd’hui.', p: { uni: 'top', topN: 10 } },
  { titre: '3 positions, risque total plafonné', changement: 'Jusqu’à 3 positions, jamais plus de 4 % du capital en risque en même temps.', p: { maxPos: 3, heat: 0.04 } },
  { titre: 'Cassure 55 jours', changement: 'Entrée seulement sur le plus haut des 55 jours (Turtles, système 2).', p: { n: 55 } },
  { titre: '3 lots de renfort', changement: 'Jusqu’à 3 achats sur un gagnant au lieu de 2.', p: { units: 3 } },
  { titre: 'Stop un peu plus large', changement: 'Stop à 2,5 ATR au lieu de 2.', p: { stopK: 2.5 } },
  { titre: 'Cryptos plus agitées acceptées', changement: 'Le pessimiste accepte jusqu’à 10 % d’agitation au lieu de 7 %.', p: { volmax: 0.1 } },
  { titre: 'Marché plus sain exigé', changement: 'Le préventif veut 50 % des cryptos au-dessus de leur moyenne 50 j au lieu de 30 %.', p: { breadth: 0.5 } },
];

// Petits réglages tirés au hasard autour de la meilleure version.
const ESPACE = {
  stopK: [1.5, 2, 2.5, 3], trailK: [4, 6, 8], exitN: [10, 15, 20], n: [15, 20, 30, 55], maxPos: [1, 2, 3, 4],
  risk: [0.0149, 0.0175, 0.02, 0.025], units: [1, 2, 3], thr: [2, 3, 4], breadth: [0, 0.3, 0.5], volmax: [0.05, 0.07, 0.1],
  heat: [0, 0.03, 0.04, 0.06], topN: [6, 10, 15],
};
const NOMS = { stopK: 'stop (en ATR)', trailK: 'filet suiveur (en ATR)', exitN: 'sortie au plus bas de N jours', n: 'cassure du plus haut de N jours', maxPos: 'positions max', risk: 'risque max par trade', units: 'lots de renfort', thr: 'voix nécessaires', breadth: 'part du marché en hausse exigée', volmax: 'agitation max', heat: 'risque total max', topN: 'nombre de cryptos suivies' };
const fmtVal = (k, v) => (k === 'risk' || k === 'heat') ? (v * 100).toLocaleString('fr-FR') + ' %' : (k === 'breadth' || k === 'volmax') ? Math.round(v * 100) + ' %' : String(v).replace('.', ',');

function hasard(graine) { let a = graine >>> 0; return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

function evaluer(P) {
  const out = {};
  for (const [k, [a, b]] of Object.entries(PERIODES)) {
    const fin = b == null ? W.__LAST : b;
    const s = W.__st2(W.__sim2(P, a, fin));
    out[k] = { an: +(s.cagr * 100).toFixed(1), baisse: +(s.dd * 100).toFixed(0), trades: s.tr, gagnes: s.w, mois10: s.ms.filter((x) => x >= 0.1).length, note: W.__score(s) };
  }
  return out;
}
function courbe(P) {
  const r = W.__sim2(P, PERIODES.R[0], W.__LAST);
  const m = {}; for (const [d, v] of r.eqs) m[new Date(d * 864e5).toISOString().slice(0, 7)] = +v.toFixed(2);
  return m;
}
const passe = (c, b) => c.R.note >= b.R.note + 0.005 && c.V.note >= b.V.note - 1e-9;

async function main() {
  const auj = new Date();
  const hors_ligne = process.env.HORS_LIGNE === '1';
  let H, etf;
  if (hors_ligne) {
    H = {}; for (const f of fs.readdirSync(path.join(RACINE, 'data'))) if (f.endsWith('.json') && f !== 'ETF.json') H[f.slice(0, -5)] = JSON.parse(fs.readFileSync(path.join(RACINE, 'data', f)));
    const fe = path.join(RACINE, 'data', 'ETF.json'); etf = fs.existsSync(fe) ? JSON.parse(fs.readFileSync(fe)) : null;
  } else ({ H, etf } = await toutMettreAJour(W.__CRY, auj));
  W.__H = {}; for (const s of Object.keys(H)) if (H[s] && H[s].length > 100) W.__H[s] = H[s];
  if (etf) W.__H.CW8 = etf;
  W.__prep2();
  if (!W.__I.BTC) throw new Error('Pas de données BTC : arrêt.');
  W.__LAST = W.__I.BTC.t[W.__I.BTC.n - 1];

  const etat = fs.existsSync(ETAT) ? JSON.parse(fs.readFileSync(ETAT, 'utf8')) : {
    prochain: 16, idee: 0, meilleure: 'v13',
    versions: [{ nom: 'v13', date: '2026-12-12', titre: 'Point de départ (v13)', changement: 'Comité de 5 voix, stop 2 ATR, sortie au plus bas 10 j, renfort, mise 1,34 % à 2 % selon la confiance.', statut: 'départ', params: V13 }],
    essais: [], executions: [],
  };
  const parNom = (n) => etat.versions.find((v) => v.nom === n);
  let best = parNom(etat.meilleure); let bestE = evaluer(best.params);
  const journal = [];

  // Budget de simulations : 200 par semaine, ou ce qu'Ambroise choisit au lancement (1 000 à 10 000).
  const BUDGET = Math.max(20, Math.min(20000, parseInt(process.env.ESSAIS || '200', 10) || 200));
  const t0 = Date.now(); let essais = 0, passeReglage = 0, adoptees = 0;
  const vus = new Set(etat.versions.map((v) => JSON.stringify(v.params)));
  const dateJ = auj.toISOString().slice(0, 10);
  // Note sur le réglage d'abord (rapide) ; validation seulement si le réglage progresse.
  const essayer = (P) => {
    const cle = JSON.stringify(P); if (vus.has(cle)) return null; vus.add(cle); essais++;
    const [a, b] = PERIODES.R; const sR = W.__st2(W.__sim2(P, a, b)); const nR = W.__score(sR);
    if (nR < bestE.R.note + 0.005) return { ok: false, nR };
    passeReglage++;
    const e = evaluer(P); return { ok: passe(e, bestE), e };
  };
  const adopter = (fiche, e, nomForce) => {
    fiche.nom = nomForce || 'v' + etat.prochain++; fiche.statut = 'adoptée'; Object.assign(fiche, e);
    etat.versions.push(fiche); best = fiche; bestE = e; etat.meilleure = fiche.nom; adoptees++;
    journal.push(`${fiche.nom} ${fiche.titre} : adoptée`);
  };

  // 1) Les idées de la liste (v14 et v15 la première fois), toujours testées en premier
  const nbIdees = BUDGET >= 1000 ? IDEES.length : 2;
  for (let k = 0; k < nbIdees && etat.idee < IDEES.length; k++, etat.idee++) {
    const id = IDEES[etat.idee];
    const P = { ...best.params, ...id.p }; vus.add(JSON.stringify(P)); essais++;
    const e = evaluer(P); const ok = passe(e, bestE);
    const fiche = { date: dateJ, titre: id.titre, changement: id.changement, base: best.nom, params: P };
    if (ok) adopter(fiche, e, id.nom);
    else { Object.assign(fiche, e, { statut: 'rejetée' }); if (id.nom) { fiche.nom = id.nom; etat.versions.push(fiche); } else etat.essais.push(fiche); journal.push(`${id.nom || 'essai'} ${id.titre} : rejetée`); }
  }

  // 2) Recherche : manches de 20 essais autour de la meilleure version ; on garde le meilleur qui passe
  const rnd = hasard(+dateJ.replace(/-/g, '') + BUDGET);
  const tirer = (P) => {
    const cles = Object.keys(ESPACE).filter((c) => c !== 'topN' || P.uni === 'top');
    const cle = cles[Math.floor(rnd() * cles.length)];
    const choix = ESPACE[cle].filter((v) => v !== P[cle]); if (!choix.length) return null;
    const val = choix[Math.floor(rnd() * choix.length)];
    const Q = { ...P, [cle]: val }; if (cle === 'risk') Q.riskMin = +(val * 0.67).toFixed(4);
    return { Q, txt: `${NOMS[cle]} : ${fmtVal(cle, P[cle])} → ${fmtVal(cle, val)}` };
  };
  let rejetsAffiches = 0, dejaVus = 0;
  while (essais < BUDGET) {
    let gagnant = null;
    for (let k = 0; k < 20 && essais < BUDGET; k++) {
      // 3 fois sur 4 : un seul réglage ; sinon 2 ou 3 réglages d'un coup pour sortir des impasses.
      // Quand les voisins proches sont tous déjà essayés, on saute plus loin (jusqu'à 5 réglages).
      let P = best.params, txts = [];
      const loin = dejaVus > 50;
      const nb = loin ? 3 + Math.floor(rnd() * 3) : (rnd() < 0.75 ? 1 : 2 + Math.floor(rnd() * 2));
      for (let j = 0; j < nb; j++) { const t = tirer(P); if (t) P = t.Q; }
      // Le texte décrit l'écart réel avec la meilleure version (un même réglage tiré deux fois ne compte qu'une fois)
      for (const c of Object.keys(ESPACE)) if (P[c] !== best.params[c]) txts.push(`${NOMS[c]} : ${fmtVal(c, best.params[c])} → ${fmtVal(c, P[c])}`);
      if (!txts.length) continue;
      const r = essayer(P); if (!r) { if (++dejaVus > 5000) break; continue; } dejaVus = 0;
      const fiche = { date: dateJ, titre: txts.length > 1 ? 'Réglages combinés' : 'Réglage : ' + txts[0].split(' : ')[0], changement: txts.join(' ; ') + '.', base: best.nom, params: P };
      if (r.ok && (!gagnant || r.e.R.note > gagnant.e.R.note)) gagnant = { fiche, e: r.e };
      else if (r.e && rejetsAffiches < 40) { etat.essais.push({ ...fiche, ...r.e, statut: 'rejetée' }); rejetsAffiches++; }
    }
    if (gagnant) adopter(gagnant.fiche, gagnant.e);
    if (dejaVus > 5000) { console.log('Plus rien de nouveau à essayer près de la meilleure version : arrêt.'); break; }
    if (essais % 1000 < 20) console.error(`${essais} essais · ${adoptees} versions gardées · meilleure ${etat.meilleure} · ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  }
  etat.essais = etat.essais.slice(-60);
  etat.total_essais = (etat.total_essais || 0) + essais;
  const passage = { date: auj.toISOString(), essais, passe_reglage: passeReglage, adoptees, minutes: +((Date.now() - t0) / 60000).toFixed(1) };

  // 3) Résultats à jour pour toutes les versions (les nouvelles bougies changent la période test)
  for (const v of etat.versions) Object.assign(v, evaluer(v.params));
  const courbes = {}; for (const v of etat.versions) courbes[v.nom] = courbe(v.params);
  let etfC = null;
  if (W.__I.CW8) { const B = W.__I.CW8; etfC = {}; let last = null, val = 20; for (let d = PERIODES.R[0]; d <= W.__LAST; d++) { const i = B.map[d]; if (i !== undefined) { if (last) val *= B.c[i] / last; last = B.c[i]; } etfC[new Date(d * 864e5).toISOString().slice(0, 7)] = +val.toFixed(2); } }
  etat.executions.push({ ...passage, journal: journal.slice(-30), meilleure: etat.meilleure });
  etat.executions = etat.executions.slice(-30);

  fs.writeFileSync(ETAT, JSON.stringify(etat, null, 1));
  const res = { maj: auj.toISOString(), dernier_jour: new Date(W.__LAST * 864e5).toISOString().slice(0, 10), meilleure: etat.meilleure, versions: etat.versions.map(({ params, ...v }) => v), essais: etat.essais.slice(-20).map(({ params, ...v }) => v), courbes, etf: etfC, symboles: Object.keys(W.__H).length, passage, total_essais: etat.total_essais };
  fs.mkdirSync(path.join(RACINE, 'docs'), { recursive: true });
  fs.writeFileSync(path.join(RACINE, 'docs', 'resultats.json'), JSON.stringify(res));
  fs.writeFileSync(path.join(RACINE, 'docs', 'index.html'), construirePage(res));
  console.log(journal.slice(-30).join('\n') || 'Aucun changement adopté.');
  console.log(`Passage : ${essais} simulations en ${passage.minutes} min, ${adoptees} versions gardées.`);
  console.log('Meilleure version :', etat.meilleure);
}

main().catch((e) => { console.error(e); process.exit(1); });
