# Robot d’entraînement · trading papier

Un programme qui s’entraîne tout seul, chaque dimanche, **sur les serveurs de GitHub** :
- pas sur ton PC ;
- sans Claude, donc sans tes crédits ;
- gratuit tant que le dépôt est **public** (GitHub ne fait pas payer les tâches des dépôts publics).

Argent fictif uniquement. Le robot ne passe aucun ordre et ne touche à aucun compte.

## Ce qu’il fait chaque semaine

1. Il télécharge les nouvelles bougies 1 jour de 32 cryptos (archives publiques Binance, en dollars) et l’ETF monde (Stooq, si disponible).
2. Il part de la meilleure version connue (au début : la v13).
3. Il fait 200 simulations chaque dimanche, ou le nombre que tu choisis quand tu le lances à la main (10 000 par défaut) : d’abord les idées de sa liste (dont **v14** et **v15**), puis des réglages tirés au hasard autour de la meilleure version.
4. Il garde un changement seulement s’il fait mieux sur **2019-2022** (réglage) **et** pas moins bien sur **2023-2024** (validation), avec une pénalité si la pire baisse dépasse 20 %.
5. Il recalcule toutes les versions sur **2025 → aujourd’hui** (test). Cette période ne sert jamais à choisir : c’est la note honnête.
6. Il publie la page de résultats (`docs/index.html`) et garde l’historique dans `etat.json`.

## Mise en route (environ 5 minutes, une seule fois)

1. Crée un compte sur github.com si tu n’en as pas.
2. Crée un dépôt **public** nommé `robot-trading` (bouton « New »).
3. Fichiers : `robot.js`, `sim2.js`, `donnees.js`, `page.js` à la racine, et `.github/workflows/entrainement.yml` pour le planning.
4. Après le premier passage : « Settings » → « Pages » → Source : « Deploy from a branch », branche `main`, dossier `/docs` → « Save ».
5. Onglet « Actions » → « Entraînement » → « Run workflow » : laisse 10 000 (ou mets entre 1 000 et 10 000) et valide. Le premier passage télécharge 8 ans de prix : compte environ 20 minutes.
6. Ta page : `https://TON-PSEUDO.github.io/robot-trading/` (quelques minutes après le premier passage).

## Les limites, honnêtement

- Données en dollars (Binance), pas en euros comme sur TradingView : les chiffres ne seront pas identiques à ceux du tableau de bord.
- Le robot ne lit pas les actus ni les réseaux : il ne regarde que les prix.
- 10 000 simulations ne donnent pas 10 000 versions : une version n’est gardée que si elle passe le réglage et la validation (souvent 5 à 20 sur 10 000).
- Plus il essaie de réglages, plus il risque de « coller au passé ». Si le test 2025 → baisse pendant que le réglage monte, il faut se méfier.
- GitHub peut mettre en pause une tâche planifiée si le dépôt reste longtemps sans activité ; les enregistrements du robot devraient suffire à l’éviter (pas sûr). Le bouton « Run workflow » le relance.
- Aucun gain n’est garanti, jamais.
