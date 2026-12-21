# QG Pick'Up

Le campus où travaille l'équipe d'agents de Pick'Up, organisée comme une vraie boîte tech web et mobile : 26 agents dans 13 équipes (direction, management, développement, web, intégration, tests, infra, data, audit, marketing, réseaux sociaux, recherche, support). Le stade n'est que l'habillage. Tout tourne sur ton PC : la page 3D, un petit serveur Node et les sessions Claude Code des agents.

## Installer ou mettre à jour

1. Il faut **Node.js 22 ou plus** (24 LTS conseillé), **Git** et **Claude Code** installé et connecté (`claude` doit répondre dans PowerShell).
2. Première fois : `git clone https://github.com/bakadil/QG-pickup.git` puis double-clic sur **`Ouvrir le QG.cmd`**. Il crée `config.json` à partir de `config.exemple.json`, et un raccourci **QG Pickup** sur le bureau.
3. Mise à jour : ferme la fenêtre noire du QG, puis `git pull` dans le dossier et relance. Ton `config.json` n'est pas dans Git : il est gardé tel quel.
4. Renseigne les chemins des dépôts dans `config.json` → `depots` (doubles barres obliques, par exemple `"api": "C:\\Users\\toi\\code\\Pickup-API"`). Sans chemin, les agents ne voient pas le dépôt.

Aucune dépendance à installer : Three.js est déjà dans `public/vendor/three` (0.170, licence MIT).

## Se servir du QG

- **La barre du bas** : tu écris (ou tu dictes avec **Micro**) ta demande au QG. Asmaa, la cheffe des managers, est le point d'entrée : elle l'analyse et écrit un brief aux managers concernés (Yanis : dev, web, intégration, tests, infra, data ; Karim : audit, recherche ; Sarah : marketing, réseaux sociaux, support). Chaque manager découpe son brief pour ses équipes (6 tâches au plus en tout, partagées entre les managers), et tout part sans attendre de validation. Le rattachement se règle dans `equipe.json` → `departements` → `manager`. Si c'est juste une question, elle répond directement. Pour parler à quelqu'un, choisis son nom dans la liste ou commence par `@prénom`.
- **Résultats** : chaque demande avec la réponse en bref. Quand toutes les tâches d'une demande sont finies, Asmaa écrit la synthèse : le verdict, ce qui a été fait et ce qui reste à décider. En dessous, « Le détail par agent » montre le résumé de chacun, ses liens et les fichiers ou captures qu'il a déposés dans `rendus/`, puis « Comment il a fait » ouvre son écran.
- **Donner une tâche** : pour relire le plan avant de lancer. Asmaa consulte les managers, qui proposent les tâches de leurs équipes ; tu coches, tu corriges, tu lances. Ou bien tu donnes directement une tâche à quelqu'un.
- **Sur le terrain** : quand tu lances des tâches ensemble (un plan d'Asmaa, ou les tâches proposées par une réunion), leurs agents quittent leur bureau et viennent s'asseoir en cercle dans un coin du terrain, sur un pouf, l'ordi portable allumé. Une tâche seule a son propre coin. Il y a 8 coins : au-delà, les agents travaillent à leur bureau. Au-dessus de chaque tête, une barre montre l'avancement en %, et une bulle dit ce que fait l'agent (« Lit … », « Modifie … », « Lance les tests »). Une tâche qui attend son tour s'affiche « Attend son tour ». Quand un agent a fini, il l'annonce, puis part à la buvette. De temps en temps, les autres y font aussi une pause café avant de revenir.
- **L'écran de l'agent** : clique sur sa barre de progression, ou sur « Voir son écran » dans sa fiche. Tu suis en direct chaque étape : les fichiers lus avec leur contenu, les modifications avec l'avant (rouge) et l'après (vert), les commandes lancées avec leur sortie, les recherches, et ce qu'il se dit entre deux actions. Décoche « Suivre en direct » pour revenir sur une étape. Le rendu final s'affiche en bas.
- **Réunion (stand-up)** : coche les participants (raccourcis « Le management », « Tout le monde », « Personne ») : ils viennent en cercle au rond central. **Commencer la réunion** ouvre la **fenêtre de réunion**, posée sur le campus (déplaçable par son en-tête, réductible avec –). Chacun fait son point, puis tu parles à l'équipe : tu écris, tu appuies sur **Parler** (rappuie pour envoyer), ou tu coches **Micro ouvert** pour parler librement (le message part après un court silence, le micro se coupe pendant qu'ils répondent). Les plus concernés répondent, ou la personne que tu appelles par son prénom, **à voix haute** (voix françaises de Windows ou d'Edge ; chacun garde sa voix, réglage `voix` f/m dans `equipe.json` ; décoche « Leurs voix » pour couper le son). **Synthèse** fait le point à tout moment. **Fin de la réunion** écrit le compte rendu (en bref, tour de table, décisions, tâches proposées à lancer d'un clic) et **te l'envoie par mail** (`config.json` → `mail`, voir plus bas). Les comptes rendus et ce qui s'est dit sont gardés dans `donnees/reunions/`. Au-dessus de chaque personne : son prénom et son équipe.
- **Matchs** : le terrain change de sport de temps en temps (foot, basket, hand, volley) et des ballons traînent autour. Quand personne ne travaille depuis 10 minutes, deux équipes se font un petit match sur le terrain du moment (environ toutes les 20 à 40 minutes), avec le score sur le tableau d'affichage. Le volet Matchs donne le classement des équipes et les derniers résultats. Tu peux aussi lancer un match ou changer de terrain toi-même. Jamais de match pendant une réunion, une répartition d'Asmaa ou tant qu'une tâche occupe le terrain : dès que ça commence, le match s'arrête.
- **Le bureau d'Asmaa** : elle a le sien, à elle seule, presque deux fois plus grand que les autres, avec un salon pour recevoir ses managers.
- **Organigramme** : Asmaa, les managers, puis les équipes avec leur manager, les postes et les skills de chacun.
- **Clic sur une personne** : sa fiche, ses skills, sa tâche en cours ; tu peux discuter (réponse rapide, sans outils, 0,25 $ au plus) ou lui confier une tâche.
- **Le campus** : le logo Pick'Up éclaire l'île. Chaque équipe a son panneau dessiné et ses objets géants (dossiers pour la Data, mégaphone et fusée pour le Marketing…). Quand ils n'ont rien à faire, les agents courent un tour de piste ou marchent sur le sentier jusqu'à un banc (5 à la fois au plus) ; une tâche ou une réunion les rappelle aussitôt. Tout ce décor est dans `public/decor.js`.
- **Se promener** : Z Q S D ou flèches, Maj pour courir, E pour parler à la personne en face, Échap pour remonter.

À savoir : les pauses et les déplacements sont une animation. La vraie tâche continue pendant ce temps. Le pourcentage est une estimation (nombre d'actions et temps écoulé), il passe à 100 % quand la tâche est rendue. Le micro utilise la reconnaissance vocale du navigateur (Chrome ou Edge) : sur Chrome, la voix est transcrite par un service de Google.

## Le mail du compte rendu

À la fin de chaque réunion, le QG t'envoie le compte rendu, à toi seul (l'adresse de `mail.a`). Pour Gmail :
1. Active la validation en deux étapes sur ton compte Google, puis crée un **mot de passe d'application** sur https://myaccount.google.com/apppasswords (nom : « QG Pick'Up »).
2. Dans `config.json` → `mail` : `"a"` = ton adresse, `smtp.utilisateur` = ton adresse Gmail, `smtp.motDePasse` = les 16 lettres du mot de passe d'application (sans espaces). Ou laisse-le vide et mets-le dans la variable d'environnement `QG_SMTP_MOT_DE_PASSE`.
3. Relance le QG. `config.json` n'est jamais envoyé sur GitHub.

Sans réglage, la fenêtre propose « Ouvrir le mail » (ton logiciel de mail, pré-rempli). Si l'envoi échoue, la raison s'affiche avec un bouton pour réessayer.

## Les skills

Chaque agent a au moins deux skills complémentaires, copiés dans `skills/` (48 skills, sources et licences dans `skills/SOURCES.md` et `skills/LICENCES/`). Au démarrage, le serveur les copie tous dans `agents/<id>/.claude/skills/` de chaque agent. La liste `skills` de `equipe.json` indique sa spécialité.

Spec Kit (GitHub) : les profils « code » s'en servent (9 skills `speckit-*` : `/speckit-specify`, `/speckit-plan`, `/speckit-tasks`, `/speckit-implement`…) et peuvent lancer les scripts `.specify/scripts/bash/`. Pour une nouvelle fonctionnalité, Asmaa leur demande d'écrire la spec, le plan et les tâches avant de coder. Il faut que le dépôt contienne `.specify/` (PR « chore: ajouter Spec Kit » dans chaque dépôt Pick'Up).

## Sécurité : ce qui est verrouillé

- Le serveur écoute sur **127.0.0.1 uniquement**, refuse les autres hôtes (« DNS rebinding ») et les autres origines, et exige un jeton tiré au hasard à chaque démarrage.
- **Pas d'acceptation automatique** : jamais `--dangerously-skip-permissions`. Un outil absent de la liste du profil est refusé. Les profils sont dans `equipe.json` → `profils`.
- Ce que tu tapes passe par l'entrée standard de Claude Code, jamais en ligne de commande.
- `--setting-sources project` : tes réglages personnels de Claude Code ne s'appliquent pas aux agents.
- Plafonds (dans `config.json`) : 2 $ par tâche, 0,25 $ par discussion ou réplique de réunion, 1,5 $ d'échanges par réunion (`plafondEchangesReunionUSD`), 1 $ pour son compte rendu, 10 $ par jour, 4 tâches en même temps, modèle Sonnet.
- Tous les agents lisent les 4 dépôts et Git (`git status`, `log`, `diff`, `show`, `branch`, `fetch origin`). Tous sauf `lecture-stricte` lisent aussi GitHub avec `gh` (PR, tickets, CI), avec la connexion `gh` de ton PC.
- Les profils `code` poussent seulement leur propre branche `qg/<id>/<dépôt>` et peuvent ouvrir une PR ; aucun agent ne peut fusionner. Les autres profils ne poussent rien.
- Aucun agent ne peut lancer `git reset`, `rm`, `docker`, `curl` ni `npx`, ni lire un fichier `.env`.
- Aucun connecteur par défaut (`--strict-mcp-config`). Pour en ouvrir un : `config.json` → `connecteurs`, l'id de l'agent et la liste **exacte** des outils, en lecture ou en brouillon seulement (par exemple `"yasmine": ["mcp__gmail__create_draft"]`). Jamais d'outil d'envoi ni de suppression.
- `config.json`, `donnees/` et `agents/` sont exclus de Git. Aucun secret dans le dépôt.

Les agents techniques (profil `code`) ont chacun leurs copies de travail, créées par le QG à leur première tâche : `agents/<id>/travail/<dépôt>`, sur une branche `qg/<id>/<dépôt>`. Ils y modifient et commitent ; ils poussent cette branche et proposent une PR ; c'est toi qui relis et fusionnes. Les testeurs (profil `qa`) lancent les tests et les carnets directement dans tes dépôts sans les modifier, et peuvent démarrer l'infra locale avec `pnpm infra:up` (réglage `testeursInfraUp` dans `config.json`). `infra:down`, `docker compose down -v`, `api:seed:reset` et la lecture des `.env` restent interdits à tous.

Un agent lancé par le QG n'a personne pour approuver une commande : tout ce qui n'est pas dans la liste de son profil est refusé. C'est pourquoi ils lancent une commande à la fois (d'abord `cd <dépôt>`, puis la commande). Si un accès manque, ils le disent dans leur rendu : ajoute la commande exacte dans `equipe.json` → `profils`.

## Fichiers

| Fichier | Rôle |
|---|---|
| `EQUIPE.md` | L'organigramme lisible |
| `equipe.json` | Équipes, agents, skills et profils d'accès (fait foi pour le serveur) |
| `config.exemple.json` | Modèle de `config.json` (port, plafonds, dépôts, connecteurs) |
| `Ouvrir le QG.cmd` | Le lanceur (double-clic) |
| `server.js` | Le serveur local |
| `public/` | Le campus 3D |
| `skills/` | Les skills des agents, avec leurs licences |
| `maquettes/` | Les maquettes 3D de départ |
