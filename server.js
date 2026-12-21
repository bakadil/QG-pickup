// QG Pick'Up : serveur local. Node 22+, aucune dépendance.
// Sécurité : écoute sur 127.0.0.1 seulement, vérifie l'hôte, l'origine et un jeton tiré à chaque démarrage,
// ne passe jamais le texte saisi en argument de commande (il passe par l'entrée standard),
// et lance Claude Code sans acceptation automatique, avec une liste d'outils par agent et un plafond de dépense.
import http from 'node:http';
import { spawn, execFileSync } from 'node:child_process';
import { randomBytes, randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { envoyerMail } from './mail.js';

const RACINE = path.dirname(fileURLToPath(import.meta.url));
const lireJson = (f) => JSON.parse(fs.readFileSync(path.join(RACINE, f), 'utf8').replace(/^\uFEFF/, ''));
// config.json est propre à chaque PC (chemins des dépôts) et n'est pas suivi par Git : on le crée depuis l'exemple.
if (!fs.existsSync(path.join(RACINE, 'config.json'))) fs.copyFileSync(path.join(RACINE, 'config.exemple.json'), path.join(RACINE, 'config.json'));
const CONFIG = lireJson('config.json');
{ // Nouveaux réglages ajoutés à config.json depuis l'exemple, sans toucher aux réglages existants.
  const exemple = lireJson('config.exemple.json'), manquants = Object.keys(exemple).filter((k) => !(k in CONFIG));
  if (manquants.length) {
    for (const k of manquants) CONFIG[k] = exemple[k];
    fs.writeFileSync(path.join(RACINE, 'config.json'), JSON.stringify(CONFIG, null, 2));
    console.log(`Nouveaux réglages ajoutés à config.json : ${manquants.join(', ')}`);
  }
}
const EQUIPE = lireJson('equipe.json');
const DEPTS = EQUIPE.departements;
const HOTE = '127.0.0.1';
const PORT = Number(process.env.QG_PORT || CONFIG.port || 4317);
const JETON = randomBytes(24).toString('hex');
const ORIGINES = new Set([`http://${HOTE}:${PORT}`, `http://localhost:${PORT}`]);
const HOTES = new Set([`${HOTE}:${PORT}`, `localhost:${PORT}`]);
const DONNEES = path.join(RACINE, 'donnees');
const AGENTS_DIR = path.join(RACINE, 'agents');
const PUBLIC = path.join(RACINE, 'public');
const SKILLS = path.join(RACINE, 'skills');
fs.mkdirSync(DONNEES, { recursive: true });

const agents = new Map(EQUIPE.agents.map((a) => [a.id, a]));
const dept = (a) => DEPTS.find((d) => d.id === a.departement);
const REPARTITEUR = agents.get(EQUIPE.repartiteur) ?? EQUIPE.agents[0];
// La hiérarchie : Asmaa (REPARTITEUR) → les managers (champ « manager » de chaque équipe) → les membres.
const MANAGERS = [...new Set(DEPTS.map((d) => d.manager))].filter((id) => agents.has(id) && id !== REPARTITEUR.id).map((id) => agents.get(id));
const managerDe = (a) => (a === REPARTITEUR ? null : MANAGERS.includes(a) ? REPARTITEUR : agents.get(dept(a)?.manager) ?? REPARTITEUR);
const equipesDe = (m) => DEPTS.filter((d) => d.manager === m.id);

// ---------- Dossiers des agents ----------
const MARQUE = '<!-- Fichier généré par le QG. Supprime cette ligne pour garder tes modifications. -->';
function copierDossier(src, dst) {
  fs.mkdirSync(dst, { recursive: true });
  for (const e of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, e.name), d = path.join(dst, e.name);
    if (e.isDirectory()) copierDossier(s, d); else fs.copyFileSync(s, d);
  }
}
// Copies de travail : pour un profil « code », une copie git par dépôt dans agents/<id>/travail/<dépôt>,
// sur la branche qg/<id>/<dépôt>, créée par le QG lui-même (jamais main ni une branche de version).
function copiesDeTravail(a) {
  if (a.profil !== 'code') return [];
  const faites = [];
  for (const d of a.depots ?? []) {
    const depot = CONFIG.depots?.[d];
    if (!depot || !fs.existsSync(path.join(depot, '.git'))) continue;
    const dest = path.join(AGENTS_DIR, a.id, 'travail', d), branche = `qg/${a.id}/${d}`;
    if (!fs.existsSync(dest)) {
      try {
        fs.mkdirSync(path.dirname(dest), { recursive: true });
        let existe = true;
        try { execFileSync('git', ['-C', depot, 'rev-parse', '--verify', '--quiet', `refs/heads/${branche}`], { stdio: 'ignore' }); } catch { existe = false; }
        execFileSync('git', ['-C', depot, 'worktree', 'add', ...(existe ? [dest, branche] : ['-b', branche, dest])], { stdio: 'ignore', timeout: 120000 });
      } catch (e) { console.log(`Copie de travail impossible pour ${a.nom} (${d}) : ${e.message.split('\n')[0]}`); continue; }
    }
    faites.push({ depot: d, chemin: dest, branche });
  }
  return faites;
}
function preparerAgent(a) {
  const dir = path.join(AGENTS_DIR, a.id);
  fs.mkdirSync(path.join(dir, 'rendus'), { recursive: true });
  const d = dept(a);
  const claudeMd = path.join(dir, 'CLAUDE.md');
  if (!fs.existsSync(claudeMd) || fs.readFileSync(claudeMd, 'utf8').startsWith(MARQUE)) {
    fs.writeFileSync(claudeMd, `${MARQUE}
# ${a.nom} — ${a.poste}

Tu es ${a.nom}, ${a.poste} chez Pick'Up, équipe ${d?.nom ?? a.departement} (${d?.role ?? ''}).
Pick'Up est une startup qui développe une application iOS, Android et web pour trouver des partenaires et des terrains de sport.
Aba est le fondateur et porteur du projet : c'est lui qui valide, fusionne et envoie.

## Ta mission
${a.mission}

## Ta place dans l'équipe
${a === REPARTITEUR ? `Tu es le point d'entrée du QG. Tu répartis les demandes d'Aba entre les managers : ${MANAGERS.map((m) => `${m.nom} (${equipesDe(m).map((e) => e.nom).join(', ')})`).join(' ; ')}.`
    : `Tu dépends de ${managerDe(a).nom}, ${managerDe(a).poste}.${MANAGERS.includes(a) ? ` Tu manages : ${equipesDe(a).map((e) => e.nom).join(', ')}.` : ''}`}

## Tes skills
Ta spécialité :
${(a.skills ?? []).map((s) => `- ${s}`).join('\n') || '- aucun'}
Tous les autres skills du QG sont aussi dans ./.claude/skills/. Utilise-les quand la tâche s'y prête.

## Règles
- Réponds en français, ton direct, vocabulaire de vestiaire.
- Avant une tâche sur le code ou le produit, lis CLAUDE.md et docs/journal-des-decisions.md du dépôt (une décision récente remplace les autres documents). L'organigramme du QG est dans ../../EQUIPE.md.
- Tu n'écris que dans ton dossier.${a.profil === 'code' ? ` Le code se modifie uniquement dans tes copies de travail ./travail/<dépôt> (branche qg/${a.id}/<dépôt>, créées par le QG), jamais sur main, staging ni une branche de version.` : ''}${a.profil === 'qa' ? ' Tu testes dans les dépôts d\'origine sans les modifier : tu lances les tests et les carnets, tu lis les résultats, tu écris ton rapport dans ./rendus/.' : ''}
- Interdits : ${a.profil === 'code' ? 'pousser une autre branche que la tienne, fusionner une PR' : 'git push'}, réécrire l'historique, supprimer en masse, envoyer un e-mail ou un message, lire un fichier .env, écrire un secret.
- Une règle métier non tranchée : propose une hypothèse (format H-xx), ne l'invente pas en silence.
- Termine chaque tâche par un rendu ./rendus/AAAA-MM-JJ-sujet.md : fait, reste à faire, décisions pour Aba.

## Tes dossiers
${(a.depots ?? []).map((d) => `- ${d} : ${CONFIG.depots?.[d] && fs.existsSync(CONFIG.depots[d]) ? CONFIG.depots[d].replaceAll('\\', '/') : 'chemin non renseigné dans config.json'}`).join('\n') || '- aucun dépôt'}${a.profil === 'code' ? `\n- Tes copies de travail : ./travail/<dépôt>` : ''}

## Commandes (sinon elles sont refusées, personne n'est là pour les approuver)
- Une seule commande par appel Bash : pas de &&, ;, | ni de boucle.
- Pour travailler dans un dépôt : lance d'abord \`cd <chemin du dépôt>\` seul, avec des barres obliques « / » (jamais « \\ » ni \`git -C\`), puis la commande (git status, pnpm test…) dans un second appel.
- GitHub se lit avec gh (\`gh pr list\`, \`gh pr view\`, \`gh pr checks\`, \`gh run list\`…) depuis le dépôt, si ton profil le permet.
- Pour chercher des fichiers, utilise Glob et Grep avec un chemin précis (pas tout le dépôt, évite node_modules), pas find ni ls -R.
- Si un accès te manque, dis-le dans ton rendu (quelle commande, pourquoi) au lieu de tourner en rond.
${a.profil === 'code' ? `
## Pousser et proposer une PR
- Seule forme acceptée, depuis ta copie de travail : \`git push -u origin qg/${a.id}/<dépôt>\`, sans rien d'autre.
- Puis \`gh pr create --base staging --title "…" --body "…"\` (--base main si le dépôt n'a pas de branche staging). Aba relit et fusionne.

## Spec Kit (nouvelle fonctionnalité)
Pour une nouvelle fonctionnalité, passe par Spec Kit dans ta copie de travail, avant de coder : /speckit-specify (la spec, dans specs/), puis /speckit-plan, /speckit-tasks, et seulement ensuite /speckit-implement. /speckit-clarify et /speckit-analyze au besoin.
- Lance \`cd ./travail/<dépôt>\` seul d'abord : les scripts \`.specify/scripts/bash/…\` se lancent depuis la racine du dépôt.
- Si la copie de travail n'a pas de dossier .specify/, Spec Kit n'est pas encore dans ce dépôt : écris la spec à la main dans specs/ et signale-le dans ton rendu.
- Ne touche pas à .specify/memory/constitution.md sans qu'Aba le demande.
` : ''}`);
  }
  // Décision d'Aba (21/12) : tous les agents ont tous les skills ; a.skills reste leur spécialité.
  for (const s of fs.existsSync(SKILLS) ? fs.readdirSync(SKILLS) : []) {
    if (fs.existsSync(path.join(SKILLS, s, 'SKILL.md'))) copierDossier(path.join(SKILLS, s), path.join(dir, '.claude', 'skills', s));
  }
  return dir;
}
EQUIPE.agents.forEach(preparerAgent);

// ---------- Persistance ----------
const F_TACHES = path.join(DONNEES, 'taches.json');
const F_DEPENSES = path.join(DONNEES, 'depenses.json');
const F_REUNIONS = path.join(DONNEES, 'reunions.json');
const F_MISSIONS = path.join(DONNEES, 'missions.json');
const F_MATCHS = path.join(DONNEES, 'matchs.json');
const charger = (f, def) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return def; } };
const taches = charger(F_TACHES, []);
const depenses = charger(F_DEPENSES, {});
const reunions = charger(F_REUNIONS, []);
const missions = charger(F_MISSIONS, []); // une demande d'Aba et les tâches qu'elle a déclenchées
const matchs = charger(F_MATCHS, []);     // les matchs de détente entre équipes
for (const t of taches) if (t.etat === 'en jeu' || t.etat === 'en attente') { t.etat = 'interrompue'; t.fin ??= new Date().toISOString(); }
for (const r of reunions) { if (['en cours', 'compte rendu'].includes(r.etat)) r.etat = 'interrompue'; r.occupe = ''; }
for (const m of missions) if (m.syntheseEnCours) { m.syntheseEnCours = false; m.syntheseRatee = true; }
let sauvegardePrevue = false;
function sauver() {
  if (sauvegardePrevue) return;
  sauvegardePrevue = true;
  setTimeout(() => {
    sauvegardePrevue = false;
    fs.writeFileSync(F_TACHES, JSON.stringify(taches.slice(-500), null, 1));
    fs.writeFileSync(F_DEPENSES, JSON.stringify(depenses, null, 1));
    fs.writeFileSync(F_REUNIONS, JSON.stringify(reunions.slice(-100), null, 1));
    fs.writeFileSync(F_MISSIONS, JSON.stringify(missions.slice(-300), null, 1));
    fs.writeFileSync(F_MATCHS, JSON.stringify(matchs.slice(-300), null, 1));
  }, 300);
}
const jour = () => new Date().toLocaleDateString('sv-SE'); // AAAA-MM-JJ, heure locale
const depenseDuJour = () => depenses[jour()] ?? 0;
function ajouterDepense(usd) { if (usd > 0) { depenses[jour()] = +(depenseDuJour() + usd).toFixed(4); sauver(); } }
function verifierPlafond() { if (depenseDuJour() >= CONFIG.plafondJourUSD) throw new Error(`Plafond du jour atteint (${CONFIG.plafondJourUSD} $).`); }

// ---------- Lancement de Claude Code ----------
function trouverClaude() {
  if (process.env.QG_CLAUDE) return process.env.QG_CLAUDE;
  if (CONFIG.claude) return CONFIG.claude;
  if (process.platform !== 'win32') return 'claude';
  try {
    const lignes = execFileSync('where.exe', ['claude'], { encoding: 'utf8' }).split(/\r?\n/).filter(Boolean);
    return lignes.find((l) => l.toLowerCase().endsWith('.exe')) ?? lignes.find((l) => l.toLowerCase().endsWith('.cmd')) ?? 'claude';
  } catch { return 'claude'; }
}
const CLAUDE = trouverClaude();
const viaShell = process.platform === 'win32' && /\.(cmd|bat)$/i.test(CLAUDE);
const BASE = () => ['-p', '--model', CONFIG.modele || 'sonnet', '--permission-mode', 'default', '--setting-sources', 'project',
  '--output-format', 'stream-json', '--verbose'];

function argumentsTache(a) {
  const profil = EQUIPE.profils[a.profil];
  const connecteurs = CONFIG.connecteurs?.[a.id] ?? [];
  // « ./ » suit le dossier courant après un cd : on fixe la règle sur le dossier de l'agent.
  const sonDossier = path.join(AGENTS_DIR, a.id).replaceAll('\\', '/').replace(/^([A-Za-z]):/, (_, l) => `/${l.toLowerCase()}`);
  const autorises = profil.autorises.map((x) => (x === 'Edit(./**)' ? `Edit(/${sonDossier}/**)` : x));
  // Décision d'Aba (21/12) : un développeur pousse sa propre branche, en forme exacte (sans joker : pas de « branche:main »). Aba fusionne.
  if (a.profil === 'code') for (const d of a.depots ?? []) autorises.push(`Bash(git push -u origin qg/${a.id}/${d})`);
  // Décision d'Aba (19/12) : les testeurs peuvent démarrer l'infra locale (jamais l'arrêter ni l'effacer).
  if (a.profil === 'qa' && CONFIG.testeursInfraUp !== false) autorises.push('Bash(pnpm infra:up)');
  const args = [...BASE(), '--max-budget-usd', String(CONFIG.plafondTacheUSD ?? 2), '--tools', [...profil.outils, ...(connecteurs.length ? ['ToolSearch'] : [])].join(','),
    '--allowedTools', ...autorises, ...connecteurs];
  if (profil.interdits.length) args.push('--disallowedTools', ...profil.interdits);
  if (!Array.isArray(connecteurs) || !connecteurs.length) args.push('--strict-mcp-config');
  // Claude Code ne charge pas de lui-même le CLAUDE.md de l'agent ici : on le donne explicitement.
  args.push('--append-system-prompt-file', path.join(AGENTS_DIR, a.id, 'CLAUDE.md'));
  for (const d of a.depots ?? []) {
    const p = CONFIG.depots?.[d];
    if (p && fs.existsSync(p)) args.push('--add-dir', p);
  }
  args.push('--add-dir', RACINE); // le brief et l'équipe du QG, en lecture
  return args;
}
const argumentsSansOutils = (plafond) => [...BASE(), '--tools', '', '--strict-mcp-config', '--no-session-persistence', '--max-budget-usd', String(plafond)];

// Les arguments ne viennent que de config.json et equipe.json (jamais de la page) ; on les cite quand même pour cmd.exe.
const citer = (s) => (/^[\w\-.,:/\\=]+$/.test(s) ? s : `"${s.replace(/"/g, '')}"`);
function lancerClaude(args, cwd, prompt, surEvenement) {
  const enfant = viaShell
    ? spawn(`"${CLAUDE}" ${args.map(citer).join(' ')}`, { cwd, shell: true, windowsHide: true })
    : spawn(CLAUDE, args, { cwd, windowsHide: true });
  enfant.stdin.end(prompt);
  let tampon = '';
  enfant.stdout.on('data', (d) => {
    tampon += d.toString('utf8');
    let i;
    while ((i = tampon.indexOf('\n')) >= 0) {
      const ligne = tampon.slice(0, i).trim();
      tampon = tampon.slice(i + 1);
      if (!ligne) continue;
      try { surEvenement(JSON.parse(ligne)); } catch { surEvenement({ type: 'texte_brut', texte: ligne }); }
    }
  });
  let erreurs = '';
  enfant.stderr.on('data', (d) => { erreurs = (erreurs + d.toString('utf8')).slice(-4000); });
  return { enfant, erreurs: () => erreurs };
}
function attendreClaude(args, cwd, prompt) {
  return new Promise((ok) => {
    let texte = '', cout = 0, erreur = false;
    const p = lancerClaude(args, cwd, prompt, (ev) => {
      if (ev.type === 'result') { texte = ev.result ?? ''; cout = ev.total_cost_usd ?? 0; erreur = Boolean(ev.is_error); }
    });
    const fin = (code) => { ajouterDepense(cout); ok({ texte, cout, erreur: erreur || !texte, code, stderr: p.erreurs() }); };
    p.enfant.on('close', fin); p.enfant.on('error', () => fin(-1));
  });
}

const court = (s, n = 40) => { s = String(s ?? ''); return s.length > n ? `${s.slice(0, n - 1)}…` : s; };
function decrireOutil(nom, entree = {}) {
  const fichier = path.basename(String(entree.file_path ?? entree.path ?? entree.notebook_path ?? ''));
  switch (nom) {
    case 'Read': return `Lit ${fichier || 'un fichier'}`;
    case 'Write': return `Écrit ${fichier || 'un fichier'}`;
    case 'Edit': return `Modifie ${fichier || 'un fichier'}`;
    case 'Grep': return `Cherche « ${court(entree.pattern, 24)} »`;
    case 'Glob': return 'Parcourt les dossiers';
    case 'Bash': return `Lance ${court(entree.command, 32)}`;
    case 'WebSearch': return `Cherche sur le web : ${court(entree.query, 26)}`;
    case 'WebFetch': return 'Lit une page web';
    case 'Skill': return `Ouvre le skill ${court(entree.skill ?? entree.name ?? entree.command, 24)}`;
    default: return court(nom, 36);
  }
}
// Ce que l'écran de l'agent montre : le fichier, la commande, et pour une modification l'avant et l'après.
const coupe = (v, n) => (typeof v === 'string' ? v.slice(0, n) : undefined);
function texteSortie(c) {
  if (typeof c === 'string') return c;
  if (Array.isArray(c)) return c.map((x) => (x.type === 'text' ? x.text : `[${x.type}]`)).join('\n');
  return JSON.stringify(c ?? '');
}
function detailOutil(c) {
  const e = c.input ?? {}, d = { quoi: 'outil', outil: c.name, id: c.id, action: decrireOutil(c.name, e), texte: `${c.name} ${JSON.stringify(e).slice(0, 300)}` };
  const f = e.file_path ?? e.path ?? e.notebook_path; if (typeof f === 'string') d.fichier = f.slice(-200);
  if (c.name === 'Edit') { d.ancien = coupe(e.old_string, 1500); d.nouveau = coupe(e.new_string, 1500); }
  if (c.name === 'MultiEdit' && Array.isArray(e.edits)) { d.ancien = coupe(e.edits.map((x) => x.old_string).join('\n…\n'), 1500); d.nouveau = coupe(e.edits.map((x) => x.new_string).join('\n…\n'), 1500); }
  if (c.name === 'Write') d.nouveau = coupe(e.content, 1500);
  if (c.name === 'Bash') d.commande = coupe(e.command, 400);
  if (c.name === 'Grep' || c.name === 'Glob') d.motif = coupe(e.pattern, 200);
  if (c.name === 'WebSearch') d.motif = coupe(e.query, 200);
  if (c.name === 'WebFetch') d.lien = coupe(e.url, 300);
  return d;
}
function resumer(ev) {
  if (ev.type === 'assistant') {
    return (ev.message?.content ?? []).map((c) => {
      if (c.type === 'text') return { quoi: 'texte', texte: c.text };
      if (c.type === 'tool_use') return detailOutil(c);
      return null;
    }).filter(Boolean);
  }
  if (ev.type === 'user') {
    return (ev.message?.content ?? []).filter((c) => c.type === 'tool_result')
      .map((c) => ({ quoi: c.is_error ? 'refus' : 'sortie', pour: c.tool_use_id, texte: texteSortie(c.content).slice(0, 1500) }));
  }
  if (ev.type === 'texte_brut') return [{ quoi: 'texte', texte: ev.texte }];
  return [];
}
// Avancement estimé : Claude Code ne donne pas de pourcentage. On combine le nombre d'actions et le temps écoulé,
// sans jamais dépasser 95 % avant la fin réelle.
function progression(t) {
  if (t.etat === 'terminée') return 1;
  if (t.etat !== 'en jeu') return 0;
  const n = t.actions ?? 0, minutes = (Date.now() - Date.parse(t.debut)) / 60000;
  return Math.min(0.95, Math.max(1 - Math.exp(-n / 12), 1 - Math.exp(-minutes / 6)) * 0.95 + 0.03);
}

// ---------- File des tâches ----------
const enCours = new Map(); // id tâche -> processus
function demarrerSuivantes() {
  for (const t of taches) {
    if (enCours.size >= (CONFIG.tachesSimultanees ?? 4)) return;
    if (t.etat !== 'en attente') continue;
    if (depenseDuJour() >= CONFIG.plafondJourUSD) { t.etat = 'refusée'; t.resultat = 'Plafond du jour atteint.'; sauver(); continue; }
    executer(t);
  }
}
function executer(t) {
  const a = agents.get(t.agent);
  t.etat = 'en jeu'; t.debut = new Date().toISOString(); t.journal = []; t.actions = 0; t.action = 'Lit la consigne';
  const copies = copiesDeTravail(a);
  if (copies.length) t.journal.push({ quoi: 'texte', texte: `Copies de travail prêtes : ${copies.map((c) => `travail/${c.depot} (branche ${c.branche})`).join(', ')}.`, heure: t.debut });
  const consigne = `${t.consigne}\n\n(Tâche ${t.id} confiée par Aba depuis le QG le ${new Date().toLocaleString('fr-FR')}. Termine par ton rendu dans ./rendus/.)

Ta réponse finale se termine par une section « ## Résumé » de 3 à 6 lignes qui répond directement à la demande (verdict, chiffres clés, liens utiles). Si tu produis une capture d'écran, une image ou un fichier à montrer, enregistre-le dans ./rendus/ et cite son nom.`;
  const p = lancerClaude(argumentsTache(a), preparerAgent(a), consigne, (ev) => {
    for (const r of resumer(ev)) {
      if (r.pour) { // la sortie d'un outil va avec l'appel correspondant
        const appel = t.journal.findLast((x) => x.id === r.pour);
        if (appel) { appel.sortie = r.texte; if (r.quoi === 'refus') appel.refuse = true; }
        else if (r.quoi === 'refus') t.journal.push({ quoi: 'refus', texte: r.texte, heure: new Date().toISOString() });
        continue;
      }
      const { action, ...entree } = r; t.journal.push({ ...entree, heure: new Date().toISOString() });
      if (r.quoi === 'outil') { t.actions++; t.action = r.action; } else if (r.quoi === 'texte') t.action = 'Réfléchit';
    }
    if (t.journal.length > 400) t.journal.splice(0, t.journal.length - 400);
    if (ev.type === 'result') {
      t.cout = ev.total_cost_usd ?? 0;
      t.resultat = ev.result ?? ev.subtype ?? '';
      t.sousEtat = ev.is_error ? 'erreur' : ev.subtype;
      ajouterDepense(t.cout);
    }
  });
  enCours.set(t.id, p.enfant);
  p.enfant.on('close', (code) => {
    enCours.delete(t.id);
    if (t.etat === 'en jeu') {
      t.etat = code === 0 && t.sousEtat === 'success' ? 'terminée' : 'échec';
      if (t.etat === 'échec' && !t.resultat) t.resultat = p.erreurs() || `Arrêt (code ${code}).`;
    }
    t.fin = new Date().toISOString(); t.action = '';
    t.fichiers = fichiersProduits(t);
    sauver();
    demarrerSuivantes();
    finirMission(t.groupe);
  });
  p.enfant.on('error', (e) => { t.etat = 'échec'; t.resultat = `Claude Code introuvable ou impossible à lancer : ${e.message}`; });
  sauver();
}
// ---------- Rendus : ce qu'on montre dans l'onglet Résultats ----------
function resumeDe(texte) {
  const s = String(texte ?? '');
  const m = s.match(/#{1,4}\s*R[ée]sum[ée][^\n]*\n([\s\S]*?)(?=\n#{1,4}\s|$)/i);
  const r = (m ? m[1] : s).trim();
  return r.length > 900 ? `${r.slice(0, 899)}…` : r;
}
const liensDe = (texte) => [...new Set(String(texte ?? '').match(/https?:\/\/[^\s)<>"'\]]+/g) ?? [])].slice(0, 12);
const EXT_RENDUS = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp',
  '.md': 'text/plain; charset=utf-8', '.txt': 'text/plain; charset=utf-8', '.csv': 'text/plain; charset=utf-8', '.json': 'text/plain; charset=utf-8',
  '.log': 'text/plain; charset=utf-8', '.html': 'text/plain; charset=utf-8', '.pdf': 'application/pdf' };
const NOM_RENDU = /^[\w.\- ()]{1,120}$/;
// Les fichiers déposés dans rendus/ pendant la tâche.
function fichiersProduits(t) {
  try {
    const dossier = path.join(AGENTS_DIR, t.agent, 'rendus'), debut = Date.parse(t.debut ?? t.creee) - 2000;
    return fs.readdirSync(dossier).filter((n) => NOM_RENDU.test(n) && EXT_RENDUS[path.extname(n).toLowerCase()])
      .map((n) => ({ nom: n, st: fs.statSync(path.join(dossier, n)) })).filter((f) => f.st.isFile() && f.st.mtimeMs >= debut)
      .slice(0, 20).map((f) => ({ nom: f.nom, taille: f.st.size, image: /^image\//.test(EXT_RENDUS[path.extname(f.nom).toLowerCase()]) }));
  } catch { return []; }
}
function creerMission(id, objectif, source, extra = {}) {
  let m = missions.find((x) => x.id === id);
  if (!m) { m = { id, objectif: String(objectif ?? '').slice(0, 4000), source, creee: new Date().toISOString(), ...extra }; missions.push(m); sauver(); }
  return m;
}
const tachesDe = (m) => taches.filter((t) => t.groupe === m.id);
function etatMission(m) {
  const ts = tachesDe(m);
  if (ts.some((t) => t.etat === 'en jeu' || t.etat === 'en attente')) return 'en cours';
  if (ts.length > 1 && !m.synthese && !m.syntheseRatee) return 'synthèse';
  if (!ts.length) return m.synthese ? 'terminée' : 'en cours';
  return ts.every((t) => t.etat === 'terminée') ? 'terminée' : ts.some((t) => t.etat === 'terminée') ? 'en partie' : 'échec';
}
// Quand toutes les tâches d'une mission sont finies, la cheffe des managers répond au besoin initial.
async function finirMission(id) {
  const m = missions.find((x) => x.id === id); if (!m || m.synthese || m.syntheseEnCours) return;
  const ts = tachesDe(m); if (!ts.length || ts.some((t) => t.etat === 'en jeu' || t.etat === 'en attente')) return;
  m.fin = new Date().toISOString();
  if (ts.length === 1) { m.synthese = resumeDe(ts[0].resultat); sauver(); return; }
  if (depenseDuJour() >= CONFIG.plafondJourUSD) { m.syntheseRatee = true; sauver(); return; }
  m.syntheseEnCours = true;
  const a = REPARTITEUR;
  const prompt = `Tu es ${a.nom}, ${a.poste} chez Pick'Up. Aba, le fondateur, avait demandé :
« ${m.objectif} »

Voici les rendus des équipes :
${ts.map((t) => `### ${agents.get(t.agent)?.nom} (${agents.get(t.agent)?.poste}) · ${t.etat}
Consigne : ${court(t.consigne, 400)}
Rendu : ${String(t.resultat ?? '').slice(0, 2500)}`).join('\n\n')}

Écris pour Aba, en français, court et direct, en Markdown :
## Verdict
Une ou deux phrases : le besoin est-il couvert ?
## Ce qui a été fait
3 à 6 puces, avec les chiffres et les liens utiles.
## À décider ou à faire
Les puces qui restent, ou « Rien ».`;
  const r = await attendreClaude(argumentsSansOutils(CONFIG.plafondDiscussionUSD ?? 0.25), preparerAgent(a), prompt);
  m.syntheseEnCours = false;
  if (r.erreur) m.syntheseRatee = true; else { m.synthese = r.texte.trim(); m.cout = (m.cout ?? 0) + (r.cout ?? 0); }
  sauver();
}
const vueMission = (m) => ({
  id: m.id, objectif: m.objectif, source: m.source, creee: m.creee, fin: m.fin, message: m.message, analyse: m.analyse, equipes: m.equipes,
  briefs: m.briefs ?? [], synthese: m.synthese ?? '', etat: etatMission(m),
  cout: tachesDe(m).reduce((n, t) => n + (t.cout ?? 0), m.cout ?? 0),
  taches: tachesDe(m).map((t) => ({ ...vueTache(t), resume: resumeDe(t.resultat), liens: liensDe(t.resultat), fichiers: t.fichiers ?? [], responsable: t.responsable })),
});

function arreter(t) {
  const enfant = enCours.get(t.id);
  if (t.etat === 'en attente') { t.etat = 'arrêtée'; sauver(); return; }
  if (!enfant) return;
  t.etat = 'arrêtée';
  if (process.platform === 'win32') spawn('taskkill', ['/pid', String(enfant.pid), '/T', '/F'], { windowsHide: true });
  else enfant.kill('SIGTERM');
}
function creerTache(agent, consigne, groupe, objectif, source = 'direct', responsable) {
  if (!agents.has(agent)) throw new Error('Agent inconnu');
  if (groupe !== undefined && !(typeof groupe === 'string' && /^[\w-]{1,40}$/.test(groupe))) throw new Error('Groupe invalide');
  if (typeof consigne !== 'string' || !consigne.trim() || consigne.length > 8000) throw new Error('Consigne vide ou trop longue');
  verifierPlafond();
  // groupe : les tâches lancées ensemble ; leurs agents travaillent en cercle sur le terrain.
  const t = { id: randomUUID(), agent, consigne: consigne.trim(), etat: 'en attente', creee: new Date().toISOString(), groupe: groupe ?? randomUUID() };
  t.responsable = agents.has(responsable) ? responsable : managerDe(agents.get(agent))?.id;
  creerMission(t.groupe, typeof objectif === 'string' && objectif.trim() ? objectif.trim() : t.consigne, source);
  taches.push(t); sauver(); demarrerSuivantes();
  return t;
}

// ---------- Réunions ----------
const presentation = (a) => `${a.id} | ${a.nom}, ${a.poste} (équipe ${dept(a)?.nom}) : ${a.mission}`;
function activite(a, depuis) {
  const ts = taches.filter((t) => t.agent === a.id && Date.parse(t.creee) >= depuis).slice(-8);
  const dossier = path.join(AGENTS_DIR, a.id, 'rendus');
  const rendus = fs.existsSync(dossier) ? fs.readdirSync(dossier).filter((f) => f.endsWith('.md')).slice(-5) : [];
  const det = ts.length
    ? ts.map((t) => `    • [${t.etat}] ${t.consigne.slice(0, 200)}${t.resultat ? `\n      Résultat : ${String(t.resultat).replace(/\s+/g, ' ').slice(0, 500)}` : ''}`).join('\n')
    : '    • aucune tâche ces 14 derniers jours';
  return `- ${a.nom} (${a.id}, ${a.poste}, équipe ${dept(a)?.nom}) — rendus : ${rendus.map((f) => `${a.id}/rendus/${f}`).join(', ') || 'aucun'}\n${det}`;
}
function lireTachesProposees(texte) {
  const bloc = texte.split(/^#+\s*Tâches proposées\s*$/mi)[1] ?? '';
  return bloc.split(/\r?\n/).map((l) => l.match(/^\s*[-*•]\s*\**([\w-]+)\**\s*:\s*(.+)$/)).filter(Boolean)
    .map((m) => ({ agent: m[1].toLowerCase(), consigne: m[2].trim() })).filter((t) => agents.has(t.agent));
}
// Une réunion est vivante : Aba parle (écrit ou dicte), les participants concernés répondent à voix haute,
// une synthèse est possible à tout moment, et le compte rendu part par mail à la fin.
const nomAgent = (id) => (id === 'aba' ? 'Aba' : agents.get(id)?.nom ?? id);
const transcription = (r) => (r.fil ?? []).map((m) => `${nomAgent(m.de)} : ${m.texte}`).join('\n');
const contexteReunion = (r) => {
  const depuis = Date.now() - 14 * 24 * 3600 * 1000;
  const presents = r.participants.map((id) => agents.get(id)).filter(Boolean);
  return { presents, texte: `Réunion de suivi debout (stand-up) au rond central du QG de Pick'Up, avec Aba, le fondateur. Nous sommes le ${new Date().toLocaleString('fr-FR')}.
Participants : ${presents.map((a) => `${a.nom} (id ${a.id}, ${a.poste}, équipe ${dept(a)?.nom})`).join(', ')}.
${r.sujet ? `Sujet demandé par Aba : ${r.sujet}\n` : ''}
Activité de chaque participant sur 14 jours :
${presents.map((a) => activite(a, depuis)).join('\n')}` };
};
const plafondEchanges = () => CONFIG.plafondEchangesReunionUSD ?? 1.5;
function lireRepliques(texte, ids) {
  let json;
  try { json = JSON.parse(texte.slice(texte.indexOf('{'), texte.lastIndexOf('}') + 1)); } catch { return []; }
  return (Array.isArray(json.repliques) ? json.repliques : [])
    .filter((x) => ids.includes(x?.agent) && typeof x.texte === 'string' && x.texte.trim())
    .map((x) => ({ de: x.agent, texte: x.texte.replace(/\s+/g, ' ').trim().slice(0, 1200), t: new Date().toISOString() }));
}
// Fait parler les participants : le tour de table à l'ouverture, puis les réponses à ce que dit Aba.
async function fairePasser(r, ouverture) {
  if (r.occupe) throw new Error('Ils sont encore en train de répondre.');
  if ((r.coutEchanges ?? 0) >= plafondEchanges()) throw new Error(`Plafond de la réunion atteint (${plafondEchanges()} $ d'échanges). Termine-la pour avoir le compte rendu.`);
  verifierPlafond();
  r.occupe = ouverture ? 'Tour de table…' : 'Ils réfléchissent…'; sauver();
  const { presents, texte } = contexteReunion(r);
  const ids = presents.map((a) => a.id);
  const prompt = `${texte}

${ouverture ? '' : `Ce qui s'est dit jusqu'ici :\n${transcription(r)}\n\n`}Tu fais parler les participants, à l'oral : leurs répliques sont lues à voix haute par une synthèse vocale.
${ouverture
    ? `Ouvre la réunion : chaque participant (${Math.min(8, ids.length)} au plus, les plus concernés d'abord) fait son point en une ou deux phrases à la première personne : ce qu'il a fait, ce qui est en cours, ce qui le bloque.${r.sujet ? ' Ramène-le au sujet demandé.' : ''}`
    : 'Réponds à la dernière intervention d\'Aba. Si Aba s\'adresse à quelqu\'un par son prénom, c\'est cette personne qui répond. Sinon, seuls répondent les 1 à 3 participants les plus concernés. Ils peuvent se répondre entre eux.'}
Règles : français parlé, ton vestiaire, phrases courtes, pas de Markdown ni de liste ni d'emoji, 50 mots au plus par réplique. N'invente aucun travail qui n'apparaît pas dans l'activité ci-dessus. Si une action est nécessaire, le participant propose de la prendre en tâche.
Réponds UNIQUEMENT avec un objet JSON, sans texte autour :
{"repliques": [{"agent": "<id du participant>", "texte": "<ce qu'il dit>"}]}
Ids possibles : ${ids.join(', ')}.`;
  try {
    const res = await attendreClaude(argumentsSansOutils(CONFIG.plafondDiscussionUSD ?? 0.25), AGENTS_DIR, prompt);
    r.cout = +((r.cout ?? 0) + (res.cout ?? 0)).toFixed(4); r.coutEchanges = +((r.coutEchanges ?? 0) + (res.cout ?? 0)).toFixed(4);
    const repliques = res.erreur ? [] : lireRepliques(res.texte, ids);
    if (repliques.length) r.fil.push(...repliques);
    else r.fil.push({ de: 'qg', texte: res.erreur ? `Pas de réponse de Claude Code (code ${res.code}).` : 'Personne n\'a su répondre. Reformule ou interpelle quelqu\'un par son prénom.', t: new Date().toISOString() });
  } finally { r.occupe = ''; sauver(); }
}
async function faireSynthese(r) {
  if (r.occupe) throw new Error('Ils sont encore en train de répondre.');
  if (!(r.fil ?? []).length) throw new Error('Rien à synthétiser pour l\'instant.');
  verifierPlafond();
  r.occupe = 'Synthèse…'; sauver();
  const prompt = `Voici une réunion en cours entre Aba et son équipe.
${r.sujet ? `Sujet : ${r.sujet}\n` : ''}
${transcription(r)}

Fais la synthèse pour Aba, en français, en Markdown, 120 mots au plus :
## Où on en est
2 à 4 puces.
## À décider
Les questions ouvertes, ou « Rien pour l'instant ».`;
  try {
    const res = await attendreClaude(argumentsSansOutils(CONFIG.plafondDiscussionUSD ?? 0.25), AGENTS_DIR, prompt);
    r.cout = +((r.cout ?? 0) + (res.cout ?? 0)).toFixed(4);
    if (!res.erreur) { r.synthese = res.texte.trim(); r.syntheseA = new Date().toISOString(); }
  } finally { r.occupe = ''; sauver(); }
}
async function terminerReunion(r) {
  r.etat = 'compte rendu'; r.occupe = 'Compte rendu…'; sauver();
  const { presents, texte } = contexteReunion(r);
  const prompt = `${texte}
Tu peux lire les rendus cités (chemins relatifs au dossier courant) pour préciser.

${(r.fil ?? []).length ? `Ce qui s'est dit pendant la réunion :\n${transcription(r)}` : 'Aucun échange : fais le tour de table à partir de l\'activité.'}

Rédige le compte rendu en français, en Markdown, concret, au ton vestiaire :
# Réunion de suivi du <date>
## En bref
3 phrases au plus : ce qu'il faut retenir.
## Tour de table
Pour chaque participant, une ligne « - **Prénom (poste)** : » où il dit en une ou deux phrases ce qu'il a fait, ce qui est en cours, ce qui le bloque et son prochain pas.
## Décisions pour Aba
Liste numérotée : ce qui a été décidé pendant la réunion, puis ce qui reste à trancher.
## Tâches proposées
Une ligne par tâche, exactement au format « - <id de l'agent> : <consigne complète> », uniquement pour les participants (ids : ${presents.map((a) => a.id).join(', ')}).
N'invente aucun travail qui n'apparaît pas ci-dessus ou dans les rendus.`;
  const args = [...BASE(), '--tools', 'Read,Grep,Glob', '--disallowedTools', 'Read(**/.env*)', '--strict-mcp-config', '--no-session-persistence', '--max-budget-usd', String(CONFIG.plafondReunionUSD ?? 1)];
  const res = await attendreClaude(args, AGENTS_DIR, prompt);
  r.fin = new Date().toISOString(); r.cout = +((r.cout ?? 0) + (res.cout ?? 0)).toFixed(4); r.occupe = '';
  if (res.erreur) { r.etat = 'échec'; r.compteRendu = res.texte || `Pas de réponse de Claude Code (code ${res.code}). ${res.stderr.slice(-500)}`; sauver(); return; }
  r.etat = 'terminée'; r.compteRendu = res.texte; r.tachesProposees = lireTachesProposees(res.texte);
  fs.mkdirSync(path.join(DONNEES, 'reunions'), { recursive: true });
  const fil = (r.fil ?? []).length ? `\n\n---\n\n## Ce qui s'est dit\n\n${(r.fil ?? []).map((m) => `- **${nomAgent(m.de)}** : ${m.texte}`).join('\n')}\n` : '';
  fs.writeFileSync(path.join(DONNEES, 'reunions', `${r.debut.slice(0, 16).replace(/[T:]/g, '-')}.md`), res.texte + fil);
  sauver();
  await envoyerCompteRendu(r);
}
// Le compte rendu part à Aba seul, par SMTP (config.json → mail). Sans réglage, la page propose « Ouvrir le mail ».
function reglageMail() {
  const m = CONFIG.mail ?? {}, s = m.smtp ?? {};
  const motDePasse = process.env.QG_SMTP_MOT_DE_PASSE || s.motDePasse;
  if (!m.a || !s.hote || !s.utilisateur || !motDePasse) return null;
  return { hote: s.hote, port: s.port ?? 465, securise: s.securise ?? (s.port ?? 465) === 465, utilisateur: s.utilisateur, motDePasse, de: m.de || s.utilisateur, a: m.a };
}
const sujetMail = (r) => `QG Pick'Up · Réunion du ${new Date(r.debut).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}${r.sujet ? ` · ${court(r.sujet, 60)}` : ''}`;
const texteMail = (r) => `${r.compteRendu}\n\n--\nParticipants : ${r.participants.map(nomAgent).join(', ')}.\nDurée : ${Math.max(1, Math.round((Date.parse(r.fin) - Date.parse(r.debut)) / 60000))} min · Coût : ${(r.cout ?? 0).toFixed(2)} $.\nEnvoyé par le QG Pick'Up (ton PC).`;
async function envoyerCompteRendu(r) {
  const reglage = reglageMail();
  if (!reglage) { r.mail = { etat: 'non configuré', a: CONFIG.mail?.a ?? '' }; sauver(); return; }
  r.mail = { etat: 'envoi', a: reglage.a }; sauver();
  try { await envoyerMail({ ...reglage, sujet: sujetMail(r), texte: texteMail(r) }); r.mail = { etat: 'envoyé', a: reglage.a, le: new Date().toISOString() }; }
  catch (e) { r.mail = { etat: 'échec', a: reglage.a, erreur: String(e.message).slice(0, 300) }; console.log(`Mail du compte rendu non envoyé : ${e.message}`); }
  sauver();
}
const vueReunion = (r) => ({ ...r, plafondEchanges: plafondEchanges(), mailPret: Boolean(reglageMail()), sujetMail: r.compteRendu ? sujetMail(r) : undefined });

// ---------- Répartition en deux temps : Asmaa briefe les managers, chaque manager distribue à ses équipes ----------
const SPORTS = ['foot', 'basket', 'hand', 'volley'];
const lireObjet = (texte) => { try { return JSON.parse(texte.slice(texte.indexOf('{'), texte.lastIndexOf('}') + 1)); } catch { return null; } };
const repartitions = new Set(); // répartitions en cours : { managers: ids qui préparent leurs tâches }
async function planifier(objectif) {
  if (typeof objectif !== 'string' || !objectif.trim() || objectif.length > 4000) throw new Error('Demande vide ou trop longue');
  verifierPlafond();
  const suivi = { managers: [] }; repartitions.add(suivi);
  try { return await repartirParManagers(objectif.trim(), suivi); } finally { repartitions.delete(suivi); }
}
async function repartirParManagers(objectif, suivi) {
  const a = REPARTITEUR, maxi = CONFIG.tachesParMissionMax ?? 6;
  const prompt = `Tu es ${a.nom}, ${a.poste} de la startup Pick'Up (application iOS, Android et web pour trouver des partenaires et des terrains de sport). Tu es le point d'entrée du QG : Aba, le fondateur, te parle, et tu répartis son besoin entre les managers. Eux le découpent ensuite pour leurs équipes.
1. Analyse son besoin et reformule-le en une phrase.
2. Choisis seulement les managers concernés (un seul suffit souvent).
3. Écris à chacun un brief qui se suffit à lui-même : contexte, ce que ses équipes doivent livrer, limites avec le travail des autres managers. Ne désigne pas les exécutants : c'est le travail du manager.
Si Aba pose seulement une question à laquelle tu peux répondre sans travail, réponds dans "message" et laisse "briefs" vide.

Tes managers et leurs équipes :
${MANAGERS.map((m) => `- ${m.id} | ${m.nom}, ${m.poste}. Équipes : ${equipesDe(m).map((d) => `${d.nom} (${d.role})`).join(' ; ')}. ${m.mission}`).join('\n')}

Demande d'Aba : ${objectif}

Réponds UNIQUEMENT avec un objet JSON, sans texte autour :
{"message": "<2 phrases pour Aba>", "analyse": "<le besoin en une phrase>", "briefs": [{"manager": "<id>", "brief": "<brief>"}]}`;
  const r = await attendreClaude(argumentsSansOutils(CONFIG.plafondDiscussionUSD ?? 0.25), preparerAgent(a), prompt);
  if (r.erreur) throw new Error(r.texte || `Pas de réponse de Claude Code (code ${r.code}). ${r.stderr.slice(-500)}`);
  const plan = lireObjet(r.texte);
  if (!plan) throw new Error(`${a.nom} n'a pas rendu un plan lisible : ${r.texte.slice(0, 400)}`);
  const parManager = new Map();
  for (const b of Array.isArray(plan.briefs) ? plan.briefs : []) {
    if (typeof b?.brief !== 'string' || !b.brief.trim() || !MANAGERS.some((m) => m.id === b.manager)) continue;
    parManager.set(b.manager, [parManager.get(b.manager), b.brief.trim()].filter(Boolean).join('\n\n').slice(0, 6000));
  }
  const briefs = [...parManager].slice(0, maxi).map(([manager, brief]) => ({ manager, brief }));
  if (briefs.length) verifierPlafond();
  suivi.managers = briefs.map((b) => b.manager);
  const quota = Math.max(1, Math.floor(maxi / Math.max(1, briefs.length))); // les places sont partagées entre les managers
  const parts = await Promise.all(briefs.map(async (b) => {
    const part = await distribuer(agents.get(b.manager), b.brief, objectif, quota);
    suivi.managers = suivi.managers.filter((id) => id !== b.manager);
    return part;
  }));
  const taches = parts.flatMap((p) => p.taches);
  const equipes = [...new Set(taches.map((t) => agents.get(t.agent).departement))]
    .map((d) => ({ departement: d, responsable: taches.find((t) => agents.get(t.agent).departement === d).responsable }));
  return { message: String(plan.message ?? '').slice(0, 2000), analyse: String(plan.analyse ?? '').slice(0, 1000), briefs, equipes, taches,
    ignorees: parts.reduce((n, p) => n + p.ignorees, 0), cout: r.cout + parts.reduce((n, p) => n + p.cout, 0) };
}
// Un manager découpe le brief d'Asmaa pour les membres de ses équipes. S'il ne rend pas de plan lisible, il garde le brief pour lui.
async function distribuer(manager, brief, objectif, quota) {
  const membres = [manager, ...EQUIPE.agents.filter((x) => managerDe(x) === manager)];
  const prompt = `Tu es ${manager.nom}, ${manager.poste} de la startup Pick'Up (application iOS, Android et web pour trouver des partenaires et des terrains de sport). ${REPARTITEUR.nom}, la cheffe des managers, te confie un brief. Répartis-le dans tes équipes :
1. Découpe-le en sous-tâches concrètes et confie chacune au membre le plus compétent (selon son poste et ses skills). Un brief simple tient en une seule tâche. Au plus ${quota} tâche${quota > 1 ? 's' : ''}. Ne garde une tâche pour toi que si elle relève de ton poste.
2. Chaque consigne se suffit à elle-même : contexte, dépôt concerné, ce qu'il faut faire, le rendu attendu.
3. Pour une nouvelle fonctionnalité, demande au développeur concerné de passer par Spec Kit (/speckit-specify, /speckit-plan, /speckit-tasks) avant de coder ; le code (/speckit-implement) peut être une tâche suivante.

Toi et tes équipes (id | prénom, poste, équipe : mission) :
${membres.map((x) => `${presentation(x)} Skills : ${(x.skills ?? []).join(', ')}.`).join('\n')}

Demande d'origine d'Aba : ${objectif}

Brief de ${REPARTITEUR.nom} : ${brief}

Réponds UNIQUEMENT avec un objet JSON, sans texte autour :
{"taches": [{"agent": "<id>", "consigne": "<consigne>"}]}`;
  const r = await attendreClaude(argumentsSansOutils(CONFIG.plafondDiscussionUSD ?? 0.25), preparerAgent(manager), prompt);
  const plan = r.erreur ? null : lireObjet(r.texte);
  const taches = (Array.isArray(plan?.taches) ? plan.taches : [])
    .filter((t) => membres.some((x) => x.id === t?.agent) && typeof t.consigne === 'string' && t.consigne.trim())
    .map((t) => ({ agent: t.agent, consigne: t.consigne.trim().slice(0, 8000), responsable: manager.id }));
  if (!taches.length) taches.push({ agent: manager.id, consigne: brief, responsable: manager.id });
  return { taches: taches.slice(0, quota), ignorees: Math.max(0, taches.length - quota), cout: r.cout };
}

// ---------- HTTP ----------
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.txt': 'text/plain; charset=utf-8', '.png': 'image/png' };
const ENTETES = {
  'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'no-referrer', 'Cache-Control': 'no-store',
  'Permissions-Policy': 'microphone=(self), camera=(), geolocation=()',
  'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data: blob:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
};
function repondre(res, code, corps, type = 'application/json; charset=utf-8') {
  res.writeHead(code, { ...ENTETES, 'Content-Type': type });
  res.end(typeof corps === 'string' || Buffer.isBuffer(corps) ? corps : JSON.stringify(corps));
}
function lireCorps(req) {
  return new Promise((ok, ko) => {
    let n = 0; const morceaux = [];
    req.on('data', (d) => { n += d.length; if (n > 64 * 1024) { ko(new Error('trop gros')); req.destroy(); } else morceaux.push(d); });
    req.on('end', () => { try { ok(JSON.parse(Buffer.concat(morceaux).toString('utf8') || '{}')); } catch { ko(new Error('JSON invalide')); } });
  });
}
const vueTache = (t, complet = false) => ({
  id: t.id, agent: t.agent, consigne: t.consigne, etat: t.etat, cout: t.cout ?? 0, creee: t.creee, debut: t.debut, fin: t.fin,
  resultat: t.resultat, groupe: t.groupe, actions: t.actions ?? 0, progression: progression(t), action: t.action ?? '', ...(complet ? { journal: t.journal ?? [] } : {}),
});

const serveur = http.createServer(async (req, res) => {
  // Anti « DNS rebinding » : seul l'hôte local exact est accepté.
  if (!HOTES.has(req.headers.host ?? '')) return repondre(res, 421, { erreur: 'Hôte refusé' });
  const url = new URL(req.url, `http://${req.headers.host}`);
  if (url.pathname.startsWith('/api/')) {
    // Origine de la page du QG et jeton du jour obligatoires sur toute l'API.
    const origine = req.headers.origin;
    if (origine && !ORIGINES.has(origine)) return repondre(res, 403, { erreur: 'Origine refusée' });
    if (req.headers['sec-fetch-site'] && req.headers['sec-fetch-site'] !== 'same-origin') return repondre(res, 403, { erreur: 'Requête croisée refusée' });
    if (req.headers['x-qg-jeton'] !== JETON) return repondre(res, 403, { erreur: 'Jeton manquant' });
    if (req.method === 'POST' && !(req.headers['content-type'] ?? '').startsWith('application/json')) return repondre(res, 415, { erreur: 'JSON attendu' });
    try { return await api(req, res, url); } catch (e) { return repondre(res, 400, { erreur: e.message }); }
  }
  if (req.method !== 'GET') return repondre(res, 405, { erreur: 'Méthode refusée' });
  const rel = url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname).replace(/^\/+/, '');
  const fichier = path.resolve(PUBLIC, rel);
  if (!fichier.startsWith(PUBLIC + path.sep) || !fs.existsSync(fichier) || !fs.statSync(fichier).isFile()) return repondre(res, 404, 'Introuvable', 'text/plain; charset=utf-8');
  let contenu = fs.readFileSync(fichier);
  if (rel === 'index.html') contenu = contenu.toString('utf8').replace('__JETON__', JETON);
  repondre(res, 200, contenu, TYPES[path.extname(fichier)] ?? 'application/octet-stream');
});

async function api(req, res, url) {
  const m = req.method, p = url.pathname;
  if (m === 'GET' && p === '/api/etat') {
    const actives = taches.filter((t) => t.etat === 'en jeu');
    const reunion = reunions.find((r) => ['en cours', 'compte rendu'].includes(r.etat));
    return repondre(res, 200, {
      enJeu: actives.length, enAttente: taches.filter((t) => t.etat === 'en attente').length,
      depenseJour: depenseDuJour(), plafondJour: CONFIG.plafondJourUSD, plafondTache: CONFIG.plafondTacheUSD, simultanees: CONFIG.tachesSimultanees,
      // Un agent peut avoir une tâche en jeu et d'autres sur le banc : celle en jeu passe devant.
      agents: Object.fromEntries([...taches.filter((t) => t.etat === 'en attente'), ...actives].map((t) => [t.agent,
        { tache: t.id, etat: t.etat, groupe: t.groupe ?? t.id, progression: progression(t), action: t.etat === 'en jeu' ? (t.action ?? '') : 'Attend son tour', consigne: court(t.consigne, 80) }])),
      termineesRecentes: taches.filter((t) => t.fin && Date.now() - Date.parse(t.fin) < 15000).map((t) => ({ agent: t.agent, etat: t.etat })),
      reunion: reunion ? { id: reunion.id, participants: reunion.participants, etat: reunion.etat, occupe: reunion.occupe, messages: reunion.fil?.length ?? 0 } : null,
      repartiteur: REPARTITEUR.id, managersEnPlan: [...repartitions].flatMap((x) => x.managers),
    });
  }
  if (m === 'GET' && p === '/api/equipe') {
    return repondre(res, 200, {
      departements: DEPTS, repartiteur: REPARTITEUR.id,
      agents: EQUIPE.agents.map((a) => ({ ...a, profil: { id: a.profil, ...EQUIPE.profils[a.profil] },
        depots: (a.depots ?? []).map((d) => ({ id: d, branche: Boolean(CONFIG.depots?.[d] && fs.existsSync(CONFIG.depots[d])) })),
        connecteurs: CONFIG.connecteurs?.[a.id] ?? [] })),
    });
  }
  if (m === 'GET' && p === '/api/taches') {
    const agent = url.searchParams.get('agent');
    return repondre(res, 200, taches.filter((t) => !agent || t.agent === agent).slice(-60).reverse().map((t) => vueTache(t)));
  }
  const mt = p.match(/^\/api\/taches\/([\w-]{36})(\/arreter)?$/);
  if (mt) {
    const t = taches.find((x) => x.id === mt[1]);
    if (!t) return repondre(res, 404, { erreur: 'Tâche inconnue' });
    if (m === 'GET' && !mt[2]) return repondre(res, 200, vueTache(t, true));
    if (m === 'POST' && mt[2]) { arreter(t); return repondre(res, 200, vueTache(t)); }
  }
  if (m === 'POST' && p === '/api/taches') {
    const { agent, consigne, groupe, objectif, source } = await lireCorps(req);
    return repondre(res, 201, vueTache(creerTache(agent, consigne, groupe, objectif, ['plan', 'reunion'].includes(source) ? source : 'direct')));
  }
  if (m === 'POST' && p === '/api/discuter') {
    const { agent, message, historique } = await lireCorps(req);
    const a = agents.get(agent);
    if (!a) throw new Error('Agent inconnu');
    if (typeof message !== 'string' || !message.trim() || message.length > 4000) throw new Error('Message vide ou trop long');
    verifierPlafond();
    const fil = (Array.isArray(historique) ? historique : []).slice(-10)
      .map((h) => `${h.de === 'aba' ? 'Aba' : a.nom} : ${String(h.texte ?? '').slice(0, 2000)}`).join('\n');
    const enJeu = taches.find((t) => t.agent === a.id && t.etat === 'en jeu');
    const prompt = `Tu es ${a.nom}, ${a.poste} chez Pick'Up (équipe ${dept(a)?.nom}). Mission : ${a.mission}
Tes skills : ${(a.skills ?? []).join(', ')}.${enJeu ? `\nEn ce moment, tu travailles sur : ${court(enJeu.consigne, 300)} (${enJeu.action}).` : ''}
C'est une discussion sans outils avec Aba, le fondateur : réponds en français, court et direct, au ton vestiaire. Si une action est nécessaire, propose-lui de te la confier comme tâche.

${fil ? `Conversation jusqu'ici :\n${fil}\n\n` : ''}Aba : ${message.trim()}`;
    const r = await attendreClaude(argumentsSansOutils(CONFIG.plafondDiscussionUSD ?? 0.25), preparerAgent(a), prompt);
    if (r.erreur) return repondre(res, 502, { erreur: r.texte || `Pas de réponse de Claude Code (code ${r.code}). ${r.stderr.slice(-500)}` });
    return repondre(res, 200, { texte: r.texte, cout: r.cout });
  }
  if (m === 'POST' && p === '/api/repartir') { // plan à relire avant de lancer
    const { objectif } = await lireCorps(req);
    const plan = await planifier(objectif);
    return repondre(res, 200, { message: plan.message, taches: plan.taches, cout: plan.cout, de: REPARTITEUR.id });
  }
  if (m === 'POST' && p === '/api/demande') { // tout automatique : Asmaa briefe les managers, qui affectent à leurs équipes, et ça part
    const { texte } = await lireCorps(req);
    const plan = await planifier(texte);
    const id = randomUUID(), maxi = CONFIG.tachesParMissionMax ?? 6;
    const mission = creerMission(id, texte.trim(), 'qg', { message: plan.message, analyse: plan.analyse, briefs: plan.briefs, equipes: plan.equipes, cout: plan.cout });
    const lancees = [];
    for (const t of plan.taches.slice(0, maxi)) lancees.push(vueTache(creerTache(t.agent, t.consigne, id, texte, 'qg', t.responsable)));
    if (!lancees.length) { mission.synthese = plan.message; mission.fin = new Date().toISOString(); sauver(); }
    return repondre(res, 201, { mission: vueMission(mission), message: plan.message, taches: lancees, ignorees: plan.ignorees + Math.max(0, plan.taches.length - maxi), de: REPARTITEUR.id });
  }
  const ms = p.match(/^\/api\/missions\/([\w-]{1,40})\/synthese$/);
  if (m === 'POST' && ms) { // refaire la synthèse d'une mission
    const x = missions.find((y) => y.id === ms[1]); if (!x) return repondre(res, 404, { erreur: 'Mission inconnue' });
    verifierPlafond(); x.synthese = undefined; x.syntheseRatee = false; finirMission(x.id);
    return repondre(res, 202, vueMission(x));
  }
  if (m === 'GET' && p === '/api/missions') return repondre(res, 200, missions.slice(-60).reverse().map(vueMission));
  const mr = p.match(/^\/api\/rendus\/([\w-]{1,40})\/([^/]{1,200})$/);
  if (m === 'GET' && mr) { // fichiers déposés par un agent dans son dossier rendus/, en lecture seule
    const nom = decodeURIComponent(mr[2]), type = EXT_RENDUS[path.extname(nom).toLowerCase()];
    if (!agents.has(mr[1]) || !NOM_RENDU.test(nom) || nom.includes('..') || !type) return repondre(res, 404, { erreur: 'Fichier inconnu' });
    const dossier = path.join(AGENTS_DIR, mr[1], 'rendus'), f = path.join(dossier, nom);
    if (path.dirname(f) !== dossier || !fs.existsSync(f) || fs.statSync(f).size > 15 * 1024 * 1024) return repondre(res, 404, { erreur: 'Fichier inconnu' });
    return repondre(res, 200, fs.readFileSync(f), type);
  }
  if (m === 'GET' && p === '/api/matchs') return repondre(res, 200, matchs.slice(-100).reverse());
  if (m === 'POST' && p === '/api/matchs') {
    const { sport, equipeA, equipeB, scoreA, scoreB, interrompu } = await lireCorps(req);
    const ok = (x) => Number.isInteger(x) && x >= 0 && x <= 300;
    if (!SPORTS.includes(sport) || !DEPTS.some((d) => d.id === equipeA) || !DEPTS.some((d) => d.id === equipeB) || equipeA === equipeB || !ok(scoreA) || !ok(scoreB)) throw new Error('Match invalide');
    const x = { id: randomUUID(), sport, equipeA, equipeB, scoreA, scoreB, interrompu: Boolean(interrompu), fin: new Date().toISOString() };
    matchs.push(x); sauver();
    return repondre(res, 201, x);
  }
  if (m === 'GET' && p === '/api/reunions') return repondre(res, 200, reunions.slice(-20).reverse().map(vueReunion));
  if (m === 'POST' && p === '/api/reunions') {
    const { sujet, participants } = await lireCorps(req);
    if (reunions.some((r) => ['en cours', 'compte rendu'].includes(r.etat))) throw new Error('Une réunion est déjà en cours.');
    const ids = [...new Set(Array.isArray(participants) ? participants : [])].filter((id) => agents.has(id));
    if (!ids.length) throw new Error('Choisis au moins un participant.');
    verifierPlafond();
    const r = { id: randomUUID(), etat: 'en cours', debut: new Date().toISOString(), participants: ids, sujet: typeof sujet === 'string' ? sujet.trim().slice(0, 1000) : '', fil: [], cout: 0, coutEchanges: 0, occupe: '' };
    reunions.push(r); sauver(); fairePasser(r, true).catch((e) => console.log(`Tour de table : ${e.message}`));
    return repondre(res, 201, vueReunion(r));
  }
  const mreu = p.match(/^\/api\/reunions\/([\w-]{36})(?:\/(message|synthese|terminer|mail|participants))?$/);
  if (mreu) {
    const r = reunions.find((x) => x.id === mreu[1]);
    if (!r) return repondre(res, 404, { erreur: 'Réunion inconnue' });
    const action = mreu[2];
    if (m === 'GET' && !action) return repondre(res, 200, vueReunion(r));
    if (m === 'POST' && action === 'mail') {
      if (!r.compteRendu || r.etat !== 'terminée') throw new Error('Pas encore de compte rendu.');
      if (!reglageMail()) throw new Error('Envoi par mail non réglé : renseigne mail dans config.json.');
      await envoyerCompteRendu(r); return repondre(res, 200, vueReunion(r));
    }
    if (m !== 'POST' || !action) return repondre(res, 405, { erreur: 'Méthode refusée' });
    if (r.etat !== 'en cours') throw new Error('Cette réunion est terminée.');
    if (action === 'participants') {
      const { participants } = await lireCorps(req);
      const ids = [...new Set(Array.isArray(participants) ? participants : [])].filter((id) => agents.has(id));
      if (ids.length) { r.participants = ids; sauver(); }
      return repondre(res, 200, vueReunion(r));
    }
    if (action === 'message') {
      const { texte } = await lireCorps(req);
      if (typeof texte !== 'string' || !texte.trim() || texte.length > 2000) throw new Error('Message vide ou trop long');
      if (r.occupe) throw new Error('Ils sont encore en train de répondre.');
      if ((r.coutEchanges ?? 0) >= plafondEchanges()) throw new Error(`Plafond de la réunion atteint (${plafondEchanges()} $ d'échanges). Termine-la pour avoir le compte rendu.`);
      verifierPlafond();
      r.fil.push({ de: 'aba', texte: texte.trim(), t: new Date().toISOString() });
      fairePasser(r, false).catch((e) => { r.fil.push({ de: 'qg', texte: e.message, t: new Date().toISOString() }); sauver(); });
      return repondre(res, 202, vueReunion(r));
    }
    if (action === 'synthese') {
      if (r.occupe) throw new Error('Ils sont encore en train de répondre.');
      if (!r.fil.length) throw new Error('Rien à synthétiser pour l\'instant.');
      verifierPlafond(); faireSynthese(r).catch(() => {});
      return repondre(res, 202, vueReunion(r));
    }
    if (action === 'terminer') {
      if (r.occupe && r.occupe !== 'Synthèse…') throw new Error('Laisse-les finir leur réponse.');
      terminerReunion(r).catch((e) => { r.etat = 'échec'; r.occupe = ''; r.compteRendu = e.message; sauver(); });
      return repondre(res, 202, vueReunion(r));
    }
  }
  return repondre(res, 404, { erreur: 'Route inconnue' });
}

serveur.on('error', (e) => {
  if (e.code === 'EADDRINUSE') console.log(`Le QG tourne déjà sur http://${HOTE}:${PORT} (ou le port est pris). Ouvre cette adresse dans ton navigateur.`);
  else console.error(e);
  process.exit(1);
});
serveur.listen(PORT, HOTE, () => {
  console.log(`QG Pick'Up ouvert sur http://${HOTE}:${PORT}  (Claude Code : ${CLAUDE})`);
  console.log(`${EQUIPE.agents.length} agents dans ${DEPTS.length} équipes. Plafonds : ${CONFIG.plafondTacheUSD} $ par tâche, ${CONFIG.plafondJourUSD} $ par jour, ${CONFIG.tachesSimultanees} tâches en même temps.`);
  const manquants = Object.entries(CONFIG.depots ?? {}).filter(([, v]) => !v || !fs.existsSync(v)).map(([k]) => k);
  if (manquants.length) console.log(`Dépôts non renseignés dans config.json (les agents ne les verront pas) : ${manquants.join(', ')}`);
});
