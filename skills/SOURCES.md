# Skills des agents : sources et licences

Ces skills ont été trouvés avec la recherche de skills (find-skills, skills.sh), puis copiés tels quels, sans modification, le 19/12/2026. Au démarrage, le serveur copie dans `agents/<id>/.claude/skills/` les skills listés pour chaque agent dans `equipe.json`.

| Source | Skills | Licence |
|---|---|---|
| [coreyhaines31/marketingskills](https://github.com/coreyhaines31/marketingskills) | aso, launch, referrals, community-marketing, events, co-marketing, marketing-plan, analytics, ab-testing, social, content-strategy, video, image, copywriting, emails, onboarding, churn-prevention, customer-research, seo-audit, product-marketing | MIT (`LICENCES/marketingskills-MIT.txt`) |
| [expo/skills](https://github.com/expo/skills) (officiel Expo) | expo-overview, expo-router, expo-dev-client, expo-data-fetching, expo-upgrade, expo-animation, expo-native-ui, eas-app-stores, eas-workflows, eas-update | MIT (`LICENCES/expo-MIT.txt`) |
| [anthropics/skills](https://github.com/anthropics/skills) | frontend-design, webapp-testing | Apache 2.0 (`LICENCES/anthropics-*.txt`) |
| [obra/superpowers](https://github.com/obra/superpowers) | test-driven-development, systematic-debugging, verification-before-completion | MIT (`LICENCES/superpowers-MIT.txt`) |
| [supabase/agent-skills](https://github.com/supabase/agent-skills) | supabase-postgres-best-practices (les bonnes pratiques PostgreSQL valent hors Supabase) | MIT (`LICENCES/supabase-MIT.txt`) |
| [trailofbits/skills](https://github.com/trailofbits/skills) | differential-review, entry-point-analyzer, sharp-edges | CC BY-SA 4.0 (`LICENCES/trailofbits-CC-BY-SA-4.0.txt`) |
| [github/spec-kit](https://github.com/github/spec-kit) v1.5.1 (officiel GitHub) | speckit-constitution, speckit-specify, speckit-clarify, speckit-plan, speckit-checklist, speckit-tasks, speckit-analyze, speckit-implement, speckit-converge (donnés à tous les profils « code » ; ils ont besoin du dossier `.specify/` dans le dépôt) | MIT (`LICENCES/spec-kit-MIT.txt`) |

Contrôle fait avant la copie : aucune instruction suspecte (envoi de données, contournement des permissions). Certains skills citent des commandes (`npx`, `curl`, `rm`) : les profils d'outils des agents les refusent de toute façon.
Pour mettre un skill à jour, recopie son dossier depuis la source, puis relance le QG.
