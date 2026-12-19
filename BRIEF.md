# BRIEF.md — le QG de Pick'Up

## L'idée
Un QG en 3D, sur ma machine, où je vois mon équipe d'agents travailler pour Pick'Up. L'île est un **complexe sportif de quartier** : des bâtiments sans toit (un par pôle, voir `EQUIPE.md`) posés autour de terrains (foot, basket, padel, tennis). Je survole l'île, je clique sur un agent, je discute avec lui ou je lui confie une tâche. Je peux aussi descendre marcher à la première personne entre les terrains et entrer dans les bâtiments.

## Les lieux
| Bâtiment | Pôle | Repère visuel |
|---|---|---|
| Le Vestiaire | Produit (Le Coach, L'Analyste) | bancs, casiers, tableau tactique à craie |
| Le Centre technique | Développement (Le Meneur, L'Ailier, Le Pivot, Le Passeur) | 4 postes, écrans |
| La Salle VAR | QA et sécurité (L'Arbitre, Le Gardien) | écrans de ralenti, sifflet |
| L'Atelier du traceur | Design et langues (Le Traceur, Le Speaker) | rouleau de peinture à lignes, nuancier des sports |
| La Buvette | Croissance et lancement (Le Recruteur, La Vitrine, Le Crieur) | comptoir, affiches de matchs |
| Le Local technique | Exploitation (L'Intendant) | armoire électrique, projecteurs |
| Le tableau d'affichage | — | grand tableau de score : tâches en cours, budget dépensé du jour |

## Le style
Le même parti pris que l'application : **« le terrain »**.
- Bitume chaud `#16130F`, surfaces `#211C17`, blanc craie `#F3EDE0` pour les lignes et le texte.
- Un accent = un sport : foot `#43B65D`, basket `#FF6A2B`, tennis `#D5F03C`, padel `#FF7AB6`. Chaque pôle prend la couleur d'un terrain voisin, jamais une couleur décorative.
- Polices : Big Shoulders Display (titres, chiffres du tableau), Bricolage Grotesque (texte).
- Fin d'après-midi, lumière rasante, projecteurs qui s'allument le soir. Formes simples, style « maquette d'architecte » : pas de photoréalisme.
- Interdits : dégradés violet/bleu, verre dépoli, emoji, icônes standard, robots ou cerveaux lumineux pour représenter l'IA.

## Les références
- Les maquettes de `design/` du dépôt Pick-Up-Games (carte sombre, billets de match, tampon « COMPLET »).
- Un city-builder en vue isométrique pour la vue d'en haut ; un jeu de marche tranquille pour la première personne.

## Les règles (non négociables)
1. Le serveur écoute sur **127.0.0.1 seulement** et refuse toute requête dont l'origine n'est pas la page du QG.
2. **Aucun secret** dans les fichiers, les tâches ou l'écran. Les connecteurs utilisent les connexions déjà faites dans Claude Code.
3. **Pas d'acceptation automatique** : jamais `--dangerously-skip-permissions`. Chaque agent a une liste d'outils autorisés et interdits, et ne travaille que dans son dossier.
4. Plafond de **2 $ par tâche**, **4 tâches** simultanées, modèle Sonnet par défaut. Le tableau d'affichage montre la dépense.
5. Connecteurs en **lecture seule** ; Gmail en **brouillons uniquement** ; aucun envoi, aucune suppression.
6. Aucun `git push`, aucune fusion, aucune action sur la production depuis le QG.
7. On commence par des tâches en lecture seule, on élargit agent par agent.
8. Le QG vit dans `C:\QG-Pickup`, hors OneDrive et hors des dépôts.

## Ce que je valide avant le code
Trois maquettes 3D de l'île (disposition, ambiance, taille). Je choisis une direction, puis on construit.
