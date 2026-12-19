# QG Pick'Up

Le stade où travaille l'équipe d'agents de Pick'Up. Tout tourne sur ce PC : la page 3D, le petit serveur Node et les sessions Claude Code des agents.

## Lancer

1. Il faut **Node.js 22 ou plus** (24 LTS conseillé) et **Claude Code** installé et connecté (`claude` doit répondre dans PowerShell).
2. Dans l'Explorateur, ouvre `C:\QG-Pickup` et double-clique sur **`Ouvrir le QG.cmd`**. La première fois, il crée un raccourci **QG Pickup** sur ton bureau ; ensuite, ce raccourci suffit.
3. Le navigateur s'ouvre sur http://127.0.0.1:4317. Laisse la fenêtre noire ouverte : la fermer arrête le QG.

Aucune dépendance à installer : Three.js est déjà dans `public/vendor/three` (version 0.170, licence MIT).

## Se servir du QG

- **Donner une tâche** (bouton du tableau) :
  - *Le Coach répartit* : tu écris un objectif (« préparer la bêta à Casablanca »). Le Coach propose une tâche par joueur concerné ; tu coches, tu corriges, puis tu lances.
  - *À un joueur précis* : tu choisis le joueur et tu écris la consigne.
  - En bas, la liste de toutes les tâches avec leur état, leur coût et leur journal.
- **Réunion de suivi** (bouton du tableau, à tout moment) : toute l'équipe se retrouve au rond central. Le compte rendu donne, équipe par équipe, ce qui est fait, en cours, bloqué et le prochain pas, à partir des tâches et des rendus des 14 derniers jours. Il se termine par les décisions qui t'attendent et les tâches proposées. Tu peux préciser un sujet. Les comptes rendus sont gardés dans `donnees/reunions/`.
- **Vue d'en haut** : glisser pour tourner, molette pour zoomer, clic sur un joueur pour ouvrir sa fiche (discuter ou lui confier une tâche).
- **Descendre sur le terrain** : Z Q S D ou les flèches pour marcher, Maj pour courir, E pour parler au joueur en face, Échap pour remonter.
- **La feuille de match** : la liste des 14 agents par pôle.
- **Discuter** : une réponse rapide, sans outils ni enregistrement (0,25 $ au plus).
- **Le tableau d'affichage** : tâches en jeu, tâches sur le banc (en attente), dépense du jour.

## Premiers pas conseillés

1. Commence par des tâches **en lecture** : « Le Coach : liste les hypothèses H encore ouvertes », « Le Gardien : relis l'audit de sécurité V4 et dis ce qui reste à traiter ».
2. Renseigne les chemins des dépôts dans `config.json` (`depots`), par exemple `"monorepo": "C:\\Users\\toi\\code\\Pick-Up-Games"` (doubles barres obliques). Sans chemin, l'agent ne voit pas le dépôt.
3. Pour qu'un agent technique modifie du code, crée-lui une **copie de travail** dans son dossier, sur une branche à lui :
   ```
   git -C C:\chemin\vers\Pick-Up-Games worktree add C:\QG-Pickup\agents\pivot\travail -b qg/pivot/essai
   ```
   Il commit dans cette copie ; c'est toi qui relis, pousses et ouvres la PR.

## Sécurité : ce qui est verrouillé

- Le serveur écoute sur **127.0.0.1 uniquement**. Il refuse les autres hôtes (protection contre le « DNS rebinding ») et les autres origines. Il exige aussi un jeton tiré au hasard à chaque démarrage.
- **Pas d'acceptation automatique** : les agents tournent en mode de permission normal, jamais avec `--dangerously-skip-permissions`. Un outil absent de la liste du poste est **refusé**, sans question. Ces listes sont dans `equipe.json`, rubrique `profils`.
- Ce que tu tapes n'est jamais passé en ligne de commande : il passe par l'entrée standard de Claude Code.
- `--setting-sources project` : tes réglages personnels de Claude Code (s'ils autorisent plus de choses) ne s'appliquent pas aux agents.
- Plafonds : **2 $ par tâche**, **1 $ par réunion**, **10 $ par jour**, **4 tâches en même temps**, modèle **Sonnet**. Tout se règle dans `config.json`.
- Aucun agent ne peut lancer `git push`, `git reset`, `rm`, `docker compose down` ni `curl`, ni lire un fichier `.env`.
- Aucun connecteur par défaut (`--strict-mcp-config`). Pour en ouvrir un, ajoute dans `config.json` → `connecteurs` l'id de l'agent et la liste **exacte** des outils autorisés, en lecture ou en brouillon seulement. Par exemple : `"crieur": ["mcp__gmail__create_draft"]`. Jamais d'outil d'envoi ni de suppression.
- Aucun secret dans ce dossier. `donnees/` (historique des tâches et dépenses) et `agents/*/travail/` sont exclus de Git.

## Skills conseillés (à installer toi-même, après lecture)

| Pour | Skill | Commande |
|---|---|---|
| L'Ailier (mobile) | Expo officiel | `claude plugin install expo@claude-plugins-official` |
| La Vitrine, Le Recruteur, Le Crieur | aso, launch, referrals (coreyhaines31/marketingskills) | `npx skills add coreyhaines31/marketingskills --skill aso` |

## Fichiers

| Fichier | Rôle |
|---|---|
| `EQUIPE.md`, `BRIEF.md` | L'équipe, les rôles, le brief du QG |
| `equipe.json` | Les agents, leurs pôles et leurs listes d'outils (c'est ce fichier qui fait foi pour le serveur) |
| `config.json` | Port, plafonds, chemins des dépôts, connecteurs |
| `Ouvrir le QG.cmd` | Le lanceur (double-clic) |
| `server.js` | Le serveur local |
| `public/` | La page 3D |
| `agents/<id>/CLAUDE.md` | Le rôle de chaque agent, créé au premier lancement (tu peux l'enrichir) |

## Pas encore fait (étapes 8 du tuto)

Figurants, réglage de la qualité graphique, onglets supplémentaires. À ajouter quand le reste te convient.
