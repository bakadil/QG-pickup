# L'équipe de Pick'Up

Une vraie boîte tech web et mobile : 26 agents dans 13 équipes. Chacun a accès à tous les skills et aux 4 dépôts ; la colonne Skills donne sa spécialité. Le fichier qui fait foi pour le serveur est `equipe.json`.

## Direction
_Le bureau d'Asmaa, point d'entrée du QG_

| Agent | Poste | Accès | Skills |
|---|---|---|---|
| Asmaa | Cheffe des managers | lecture | launch, verification-before-completion |

## Management
_Pilotage, tech leads et managers des équipes_

| Agent | Poste | Accès | Skills |
|---|---|---|---|
| Yanis | Tech lead (CTO) | code | expo-overview, differential-review, supabase-postgres-best-practices |
| Karim | Product owner | lecture | product-marketing, customer-research, onboarding |
| Sarah | Responsable marketing et communication | lecture | marketing-plan, launch, product-marketing |

## Développement
_Application mobile et API_ · Manager : Yanis

| Agent | Poste | Accès | Skills |
|---|---|---|---|
| Sofia | Développeuse mobile (Expo) | code | expo-router, expo-dev-client, expo-data-fetching, test-driven-development |
| Malik | Développeur mobile UI | code | expo-native-ui, expo-animation, frontend-design |
| Thomas | Développeur back-end (API) | code | supabase-postgres-best-practices, test-driven-development, systematic-debugging |

## Équipe web
_Front web, site vitrine, textes et langues_ · Manager : Yanis

| Agent | Poste | Accès | Skills |
|---|---|---|---|
| Léa | Développeuse web (Angular) | code | frontend-design, seo-audit, webapp-testing |
| Amine | Rédacteur UX et traductions | lecture-stricte | copywriting, onboarding |

## Intégration
_Assemblage des dépôts, builds, mise en production_ · Manager : Yanis

| Agent | Poste | Accès | Skills |
|---|---|---|---|
| Camille | Responsable release et stores | code | eas-app-stores, eas-workflows, eas-update |
| Noé | Intégrateur monorepo | code | differential-review, verification-before-completion |

## Tests
_Carnets de non-régression, recette_ · Manager : Yanis

| Agent | Poste | Accès | Skills |
|---|---|---|---|
| Salma | Testeuse QA | qa | webapp-testing, test-driven-development |
| Julien | Testeur, recette et bogues | qa | systematic-debugging, verification-before-completion, webapp-testing |

## Infra
_Serveurs, CI/CD, sauvegardes, coûts_ · Manager : Yanis

| Agent | Poste | Accès | Skills |
|---|---|---|---|
| Omar | Ingénieur infra et DevOps | audit | sharp-edges, systematic-debugging, eas-workflows |

## Data
_Base de données, données qui circulent, indicateurs_ · Manager : Yanis

| Agent | Poste | Accès | Skills |
|---|---|---|---|
| Nour | Data analyste | lecture | analytics, ab-testing |
| Hugo | Data engineer | lecture | supabase-postgres-best-practices, analytics, entry-point-analyzer |

## Audit
_Sécurité, normes et réglementations avant la prod_ · Manager : Karim

| Agent | Poste | Accès | Skills |
|---|---|---|---|
| Rayan | Auditeur sécurité | audit | sharp-edges, entry-point-analyzer, differential-review |
| Julie | Auditrice conformité | audit | eas-app-stores, verification-before-completion |

## Marketing
_Lancement, stores, croissance en production_ · Manager : Sarah

| Agent | Poste | Accès | Skills |
|---|---|---|---|
| Mehdi | Spécialiste ASO et SEO | lecture | aso, seo-audit |
| Lina | Growth et partenariats | lecture | referrals, community-marketing, events, co-marketing |

## Réseaux sociaux
_Publications, suivi, communauté en ligne_ · Manager : Sarah

| Agent | Poste | Accès | Skills |
|---|---|---|---|
| Yasmine | Social media manager | lecture | social, content-strategy |
| Bilal | Créateur de contenu vidéo | lecture | video, image |
| Chloé | Rédactrice contenus et e-mails | lecture | copywriting, emails, content-strategy |

## Recherche
_Améliorations, veille, prototypes_ · Manager : Karim

| Agent | Poste | Accès | Skills |
|---|---|---|---|
| Zoé | Chercheuse UX | lecture | customer-research, frontend-design, onboarding |
| Adam | Veille technologique et prototypes | lecture | expo-overview, expo-upgrade, ab-testing |

## Support
_Utilisateurs, FAQ, retours terrain_ · Manager : Sarah

| Agent | Poste | Accès | Skills |
|---|---|---|---|
| Anaïs | Responsable support | lecture | onboarding, churn-prevention, customer-research |

Le point d'entrée : **Asmaa**, cheffe des managers. Elle répartit chaque demande entre les managers, qui la descendent à leurs équipes.

Profils d'accès : `lecture` (lit les dépôts et le web), `lecture-stricte` (lit, sans accès au web), `audit` (lit, lit git et lance pnpm audit), `qa` (lance les tests, les carnets et `pnpm infra:up` dans les dépôts, sans les modifier), `code` (modifie le code dans ses copies de travail créées par le QG, branche `qg/<id>/<dépôt>`, commit, push de cette seule branche et ouverture de PR). Aucun profil ne peut fusionner, effacer ni lire un `.env`.
