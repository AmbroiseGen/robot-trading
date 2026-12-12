// Téléchargement des bougies 1 jour (archives publiques Binance, en USDT) avec cache dans data/.
// Tourne sur les serveurs de GitHub, jamais sur le PC d'Ambroise.
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const DOSSIER = path.join(__dirname, 'data');
const BASE = 'https://data.binance.vision/data/spot';
const DEBUT = [2018, 1]; // un an d'avance pour que les moyennes soient prêtes en 2019

const pad = (n) => String(n).padStart(2, '0');

async function telecharger(url) {
  for (let essai = 0; essai < 3; essai++) {
    try {
      const r = await fetch(url);
      if (r.status === 404) return null;
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return Buffer.from(await r.arrayBuffer());
    } catch (e) {
      if (essai === 2) throw e;
      await new Promise((ok) => setTimeout(ok, 1500 * (essai + 1)));
    }
  }
  return null;
}

// Une ligne Binance : ouverture, ouvert, haut, bas, clôture, volume, fermeture, volume en USDT, ...
function lireZip(buf) {
  const tmp = path.join(DOSSIER, '_tmp.zip');
  fs.writeFileSync(tmp, buf);
  const csv = execFileSync('unzip', ['-p', tmp], { encoding: 'utf8', maxBuffer: 1 << 26 });
  fs.unlinkSync(tmp);
  const out = [];
  for (const ligne of csv.split('\n')) {
    const c = ligne.trim().split(',');
    if (c.length < 8 || isNaN(+c[0])) continue; // saute l'en-tête éventuel
    let t = +c[0];
    if (t > 1e14) t = t / 1000; // depuis 2025 Binance donne des microsecondes
    out.push([Math.floor(t / 1000), +c[1], +c[2], +c[3], +c[4], +c[7]]);
  }
  return out;
}

// Met à jour le fichier data/<SYMBOLE>.json : mois complets, puis jours du mois en cours.
async function majSymbole(sym, aujourdhui) {
  const fichier = path.join(DOSSIER, sym + '.json');
  let barres = fs.existsSync(fichier) ? JSON.parse(fs.readFileSync(fichier, 'utf8')) : [];
  const connu = new Set(barres.map((b) => b[0]));
  const paire = sym + 'USDT';
  const [ay, am] = [aujourdhui.getUTCFullYear(), aujourdhui.getUTCMonth() + 1];
  const dernier = barres.length ? new Date(barres[barres.length - 1][0] * 1000) : null;
  let [y, m] = dernier ? [dernier.getUTCFullYear(), dernier.getUTCMonth() + 1] : DEBUT;
  while (y < ay || (y === ay && m < am)) {
    const buf = await telecharger(`${BASE}/monthly/klines/${paire}/1d/${paire}-1d-${y}-${pad(m)}.zip`);
    if (buf) for (const b of lireZip(buf)) if (!connu.has(b[0])) { barres.push(b); connu.add(b[0]); }
    m++; if (m > 12) { m = 1; y++; }
  }
  for (let j = 1; j < aujourdhui.getUTCDate(); j++) {
    const jour = Date.UTC(ay, am - 1, j) / 1000;
    if (connu.has(jour)) continue;
    const buf = await telecharger(`${BASE}/daily/klines/${paire}/1d/${paire}-1d-${ay}-${pad(am)}-${pad(j)}.zip`);
    if (buf) for (const b of lireZip(buf)) if (!connu.has(b[0])) { barres.push(b); connu.add(b[0]); }
  }
  barres.sort((a, b) => a[0] - b[0]);
  fs.writeFileSync(fichier, JSON.stringify(barres));
  return barres;
}

// ETF monde (repère à battre) : fichier CSV de Stooq. Facultatif : si ça échoue, la page le dit.
async function majETF() {
  const fichier = path.join(DOSSIER, 'ETF.json');
  try {
    const r = await fetch('https://stooq.com/q/d/l/?s=iwda.uk&i=d');
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const lignes = (await r.text()).trim().split('\n').slice(1);
    const barres = [];
    for (const l of lignes) {
      const c = l.split(',');
      const t = Date.parse(c[0] + 'T00:00:00Z') / 1000;
      if (!isNaN(t) && +c[4] > 0) barres.push([t, +c[1], +c[2], +c[3], +c[4], 0]);
    }
    if (barres.length < 500) throw new Error('trop peu de lignes');
    fs.writeFileSync(fichier, JSON.stringify(barres));
    return barres;
  } catch (e) {
    console.log('ETF monde indisponible :', e.message);
    return fs.existsSync(fichier) ? JSON.parse(fs.readFileSync(fichier, 'utf8')) : null;
  }
}

async function toutMettreAJour(symboles, aujourdhui) {
  fs.mkdirSync(DOSSIER, { recursive: true });
  const H = {};
  for (const s of symboles) {
    try { H[s] = await majSymbole(s, aujourdhui); console.log(s, H[s].length, 'jours'); }
    catch (e) { console.log(s, 'échec :', e.message); }
  }
  const etf = await majETF();
  return { H, etf };
}

module.exports = { toutMettreAJour, DOSSIER };
