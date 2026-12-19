// QG Pick'Up : serveur local. Node 24, aucune dépendance.
// Sécurité : écoute sur 127.0.0.1 seulement, vérifie l'hôte, l'origine et un jeton tiré à chaque démarrage,
// ne passe jamais le texte saisi en argument de commande (il passe par l'entrée standard),
// et lance Claude Code sans acceptation automatique, avec une liste d'outils par agent et un plafond de dépense.
import http from 'node:http';
import { spawn, execFileSync } from 'node:child_process';
import { randomBytes, randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RACINE = path.dirname(fileURLToPath(import.meta.url));
const lireJson = (f) => JSON.parse(fs.readFileSync(path.join(RACINE, f), 'utf8'));
const CONFIG = lireJson('config.json');
const EQUIPE = lireJson('equipe.json');
const HOTE = '127.0.0.1';
const PORT = Number(process.env.QG_PORT || CONFIG.port || 4317);
const JETON = randomBytes(24).toString('hex');
const ORIGINES = new Set([`http://${HOTE}:${PORT}`, `http://localhost:${PORT}`]);
const HOTES = new Set([`${HOTE}:${PORT}`, `localhost:${PORT}`]);
const DONNEES = path.join(RACINE, 'donnees');
const AGENTS_DIR = path.join(RACINE, 'agents');
const PUBLIC = path.join(RACINE, 'public');
fs.mkdirSync(DONNEES, { recursive: true });

const agents = new Map(EQUIPE.agents.map((a) => [a.id, a]));

// ---------- Dossiers des agents ----------
function preparerAgent(a) {
  const dir = path.join(AGENTS_DIR, a.id);
  fs.mkdirSync(path.join(dir, 'rendus'), { recursive: true });
  const pole = EQUIPE.poles.find((p) => p.id === a.pole);
  const claudeMd = path.join(dir, 'CLAUDE.md');
  if (!fs.existsSync(claudeMd)) {
    fs.writeFileSync(claudeMd, `# ${a.nom} — ${a.poste}

Tu es ${a.nom}, agent du QG de Pick'Up, pôle ${pole?.nom ?? a.pole} (${pole?.role ?? ''}).
Pick'Up est une application iOS, Android et web pour trouver des partenaires et des terrains de sport.

## Ta mission
${a.mission}

## Règles
- Réponds en français, ton direct, vocabulaire de vestiaire.
- Avant une tâche sur le code ou le produit, lis CLAUDE.md et docs/journal-des-decisions.md du dépôt (une décision récente remplace les autres documents) ; le brief du QG est dans ../../BRIEF.md.
- Tu n'écris que dans ton dossier. Le code se modifie uniquement dans ./travail (copie de travail git sur une branche qg/${a.id}/…), jamais sur main, staging ni une branche de version.
- Interdits : git push, réécrire l'historique, supprimer en masse, envoyer un e-mail ou un message, lire un fichier .env, écrire un secret.
- Une règle métier non tranchée : propose une hypothèse (format H-xx), ne l'invente pas en silence.
- Termine chaque tâche par un rendu ./rendus/AAAA-MM-JJ-sujet.md : fait, reste à faire, décisions pour Aba.
`);
  }
  return dir;
}
EQUIPE.agents.forEach(preparerAgent);

// ---------- Persistance ----------
const F_TACHES = path.join(DONNEES, 'taches.json');
const F_DEPENSES = path.join(DONNEES, 'depenses.json');
const charger = (f, def) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return def; } };
const taches = charger(F_TACHES, []);
const depenses = charger(F_DEPENSES, {});
for (const t of taches) if (t.etat === 'en jeu' || t.etat === 'en attente') { t.etat = 'interrompue'; t.fin ??= new Date().toISOString(); }
let sauvegardePrevue = false;
function sauver() {
  if (sauvegardePrevue) return;
  sauvegardePrevue = true;
  setTimeout(() => {
    sauvegardePrevue = false;
    fs.writeFileSync(F_TACHES, JSON.stringify(taches.slice(-500), null, 1));
    fs.writeFileSync(F_DEPENSES, JSON.stringify(depenses, null, 1));
  }, 300);
}
const jour = () => new Date().toLocaleDateString('sv-SE'); // AAAA-MM-JJ, heure locale
const depenseDuJour = () => depenses[jour()] ?? 0;
function ajouterDepense(usd) { if (usd > 0) { depenses[jour()] = +(depenseDuJour() + usd).toFixed(4); sauver(); } }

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

function argumentsAgent(a, mode) {
  const args = ['-p', '--model', CONFIG.modele || 'sonnet', '--permission-mode', 'default', '--setting-sources', 'project',
    '--output-format', 'stream-json', '--verbose'];
  if (mode === 'discussion') {
    args.push('--tools', '', '--strict-mcp-config', '--no-session-persistence', '--max-budget-usd', String(CONFIG.plafondDiscussionUSD ?? 0.25));
    return args;
  }
  const profil = EQUIPE.profils[a.profil];
  const connecteurs = CONFIG.connecteurs?.[a.id] ?? [];
  args.push('--max-budget-usd', String(CONFIG.plafondTacheUSD ?? 2));
  args.push('--tools', profil.outils.join(','));
  args.push('--allowedTools', ...profil.autorises, ...connecteurs);
  if (profil.interdits.length) args.push('--disallowedTools', ...profil.interdits);
  if (!connecteurs.length) args.push('--strict-mcp-config');
  for (const d of a.depots ?? []) {
    const p = CONFIG.depots?.[d];
    if (p && fs.existsSync(p)) args.push('--add-dir', p);
  }
  return args;
}

// Les arguments ne viennent que de config.json et equipe.json (jamais de la page) ; on les cite quand même pour cmd.exe.
const citer = (s) => (/^[\w\-.,:/\\=]+$/.test(s) ? s : `"${s.replace(/"/g, '')}"`);

function lancer(a, mode, prompt, surEvenement) {
  return lancerClaude(argumentsAgent(a, mode), preparerAgent(a), prompt, surEvenement);
}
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

function resumer(ev) {
  if (ev.type === 'assistant') {
    return (ev.message?.content ?? []).map((c) => {
      if (c.type === 'text') return { quoi: 'texte', texte: c.text };
      if (c.type === 'tool_use') return { quoi: 'outil', texte: `${c.name} ${JSON.stringify(c.input).slice(0, 300)}` };
      return null;
    }).filter(Boolean);
  }
  if (ev.type === 'user') {
    return (ev.message?.content ?? []).filter((c) => c.type === 'tool_result' && c.is_error)
      .map((c) => ({ quoi: 'refus', texte: String(typeof c.content === 'string' ? c.content : JSON.stringify(c.content)).slice(0, 300) }));
  }
  if (ev.type === 'texte_brut') return [{ quoi: 'texte', texte: ev.texte }];
  return [];
}

// Lance Claude Code et attend le résultat final.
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
const BASE = ['-p', '--model', CONFIG.modele || 'sonnet', '--permission-mode', 'default', '--setting-sources', 'project', '--output-format', 'stream-json', '--verbose', '--strict-mcp-config'];
const resumeEquipe = () => EQUIPE.agents.map((a) => `- ${a.id} | ${a.nom} (${EQUIPE.poles.find((p) => p.id === a.pole)?.nom}) : ${a.poste}. ${a.mission}`).join('\n');

// ---------- Réunions de suivi ----------
const F_REUNIONS = path.join(DONNEES, 'reunions.json');
const reunions = charger(F_REUNIONS, []);
for (const r of reunions) if (r.etat === 'en cours') r.etat = 'interrompue';
const sauverReunions = () => fs.writeFileSync(F_REUNIONS, JSON.stringify(reunions.slice(-100), null, 1));
async function tenirReunion(r) {
  const depuis = Date.now() - 14 * 24 * 3600 * 1000;
  const blocs = EQUIPE.poles.map((p) => {
    const lignes = EQUIPE.agents.filter((a) => a.pole === p.id).map((a) => {
      const ts = taches.filter((t) => t.agent === a.id && Date.parse(t.creee) >= depuis).slice(-8);
      const rendus = fs.existsSync(path.join(AGENTS_DIR, a.id, 'rendus')) ? fs.readdirSync(path.join(AGENTS_DIR, a.id, 'rendus')).filter((f) => f.endsWith('.md')).slice(-5) : [];
      const det = ts.length ? ts.map((t) => `    • [${t.etat}] ${t.consigne.slice(0, 200)}${t.resultat ? `\n      Résultat : ${String(t.resultat).replace(/\s+/g, ' ').slice(0, 500)}` : ''}`).join('\n') : '    • aucune tâche ces 14 derniers jours';
      return `  ${a.nom} (${a.poste}) — rendus : ${rendus.map((f) => `${a.id}/rendus/${f}`).join(', ') || 'aucun'}\n${det}`;
    }).join('\n');
    return `## ${p.nom} (${p.role})\n${lignes}`;
  }).join('\n\n');
  const prompt = `Tu animes la réunion de suivi du projet Pick'Up pour Aba, le porteur du projet. Nous sommes le ${new Date().toLocaleString('fr-FR')}.
Voici l'activité de chaque équipe sur 14 jours. Tu peux lire les fichiers de rendus cités (chemins relatifs au dossier courant) pour préciser.
${r.sujet ? `\nSujet demandé par Aba : ${r.sujet}\n` : ''}
${blocs}

Rédige le compte rendu en français, en Markdown, court et concret, au ton vestiaire :
# Réunion de suivi du <date>
Puis, pour chaque équipe, un titre « ## <nom de l'équipe> » et quatre lignes : « - Fait : … », « - En cours : … », « - Bloqué : … », « - Prochain pas : … ». Si une équipe n'a rien fait, dis-le simplement.
Termine par « ## Décisions pour Aba » (liste numérotée) et « ## Tâches proposées » (une ligne par tâche : « - <id de l'agent> : <consigne> »).
N'invente aucun travail qui n'apparaît pas ci-dessus ou dans les rendus.`;
  const args = [...BASE, '--tools', 'Read,Grep,Glob', '--disallowedTools', 'Read(**/.env*)', '--max-budget-usd', String(CONFIG.plafondReunionUSD ?? 1)];
  const res = await attendreClaude(args, AGENTS_DIR, prompt);
  r.fin = new Date().toISOString(); r.cout = res.cout;
  if (res.erreur) { r.etat = 'échec'; r.compteRendu = res.texte || `Pas de réponse de Claude Code (code ${res.code}). ${res.stderr.slice(-500)}`; }
  else {
    r.etat = 'terminée'; r.compteRendu = res.texte;
    fs.mkdirSync(path.join(DONNEES, 'reunions'), { recursive: true });
    fs.writeFileSync(path.join(DONNEES, 'reunions', `${r.debut.slice(0, 16).replace(/[T:]/g, '-')}.md`), res.texte);
  }
  sauverReunions();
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
  t.etat = 'en jeu'; t.debut = new Date().toISOString(); t.journal = [];
  const consigne = `${t.consigne}\n\n(Tâche ${t.id} confiée par Aba depuis le QG le ${new Date().toLocaleString('fr-FR')}. Termine par ton rendu dans ./rendus/.)`;
  const p = lancer(a, 'tache', consigne, (ev) => {
    for (const r of resumer(ev)) t.journal.push(r);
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
    t.fin = new Date().toISOString();
    sauver();
    demarrerSuivantes();
  });
  p.enfant.on('error', (e) => { t.etat = 'échec'; t.resultat = `Claude Code introuvable ou impossible à lancer : ${e.message}`; });
  sauver();
}
function arreter(t) {
  const enfant = enCours.get(t.id);
  if (t.etat === 'en attente') { t.etat = 'arrêtée'; sauver(); return; }
  if (!enfant) return;
  t.etat = 'arrêtée';
  if (process.platform === 'win32') spawn('taskkill', ['/pid', String(enfant.pid), '/T', '/F'], { windowsHide: true });
  else enfant.kill('SIGTERM');
}

// ---------- HTTP ----------
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.txt': 'text/plain; charset=utf-8', '.png': 'image/png' };
const ENTETES = {
  'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'no-referrer', 'Cache-Control': 'no-store',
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
const vueTache = (t, complet = false) => ({ id: t.id, agent: t.agent, consigne: t.consigne, etat: t.etat, cout: t.cout ?? 0, creee: t.creee, debut: t.debut, fin: t.fin, resultat: t.resultat, ...(complet ? { journal: t.journal ?? [] } : {}) });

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
    return repondre(res, 200, {
      enJeu: taches.filter((t) => t.etat === 'en jeu').length,
      enAttente: taches.filter((t) => t.etat === 'en attente').length,
      depenseJour: depenseDuJour(), plafondJour: CONFIG.plafondJourUSD, plafondTache: CONFIG.plafondTacheUSD,
      claude: path.basename(CLAUDE),
      reunion: reunions.some((r) => r.etat === 'en cours'),
    });
  }
  if (m === 'GET' && p === '/api/equipe') {
    return repondre(res, 200, {
      poles: EQUIPE.poles,
      agents: EQUIPE.agents.map((a) => ({ ...a, profil: { id: a.profil, ...EQUIPE.profils[a.profil] },
        depots: (a.depots ?? []).map((d) => ({ id: d, branche: Boolean(CONFIG.depots?.[d] && fs.existsSync(CONFIG.depots[d])) })),
        connecteurs: CONFIG.connecteurs?.[a.id] ?? [] })),
    });
  }
  if (m === 'GET' && p === '/api/taches') {
    const agent = url.searchParams.get('agent');
    return repondre(res, 200, taches.filter((t) => !agent || t.agent === agent).slice(-50).reverse().map((t) => vueTache(t)));
  }
  const mt = p.match(/^\/api\/taches\/([\w-]{36})(\/arreter)?$/);
  if (mt) {
    const t = taches.find((x) => x.id === mt[1]);
    if (!t) return repondre(res, 404, { erreur: 'Tâche inconnue' });
    if (m === 'GET' && !mt[2]) return repondre(res, 200, vueTache(t, true));
    if (m === 'POST' && mt[2]) { arreter(t); return repondre(res, 200, vueTache(t)); }
  }
  if (m === 'POST' && p === '/api/taches') {
    const { agent, consigne } = await lireCorps(req);
    if (!agents.has(agent)) throw new Error('Agent inconnu');
    if (typeof consigne !== 'string' || !consigne.trim() || consigne.length > 8000) throw new Error('Consigne vide ou trop longue');
    if (depenseDuJour() >= CONFIG.plafondJourUSD) throw new Error(`Plafond du jour atteint (${CONFIG.plafondJourUSD} $).`);
    const t = { id: randomUUID(), agent, consigne: consigne.trim(), etat: 'en attente', creee: new Date().toISOString() };
    taches.push(t); sauver(); demarrerSuivantes();
    return repondre(res, 201, vueTache(t));
  }
  if (m === 'POST' && p === '/api/discuter') {
    const { agent, message, historique } = await lireCorps(req);
    const a = agents.get(agent);
    if (!a) throw new Error('Agent inconnu');
    if (typeof message !== 'string' || !message.trim() || message.length > 4000) throw new Error('Message vide ou trop long');
    if (depenseDuJour() >= CONFIG.plafondJourUSD) throw new Error(`Plafond du jour atteint (${CONFIG.plafondJourUSD} $).`);
    const fil = (Array.isArray(historique) ? historique : []).slice(-10)
      .map((h) => `${h.de === 'aba' ? 'Aba' : a.nom} : ${String(h.texte ?? '').slice(0, 2000)}`).join('\n');
    const prompt = `Tu es ${a.nom}, ${a.poste} au QG de Pick'Up. Mission : ${a.mission}\nC'est une discussion, sans outils : réponds en français, court et direct, au ton vestiaire. Si une action est nécessaire, propose à Aba de te la confier comme tâche.\n\n${fil ? `Conversation jusqu'ici :\n${fil}\n\n` : ''}Aba : ${message.trim()}`;
    let texte = '', cout = 0;
    const p2 = lancer(a, 'discussion', prompt, (ev) => {
      if (ev.type === 'result') { texte = ev.result ?? ''; cout = ev.total_cost_usd ?? 0; }
    });
    const code = await new Promise((ok) => { p2.enfant.on('close', ok); p2.enfant.on('error', () => ok(-1)); });
    ajouterDepense(cout);
    if (!texte) return repondre(res, 502, { erreur: `Pas de réponse de Claude Code (code ${code}). ${p2.erreurs().slice(-500)}` });
    return repondre(res, 200, { texte, cout });
  }
  if (m === 'GET' && p === '/api/reunions') return repondre(res, 200, reunions.slice(-20).reverse());
  if (m === 'POST' && p === '/api/reunions') {
    const { sujet } = await lireCorps(req);
    if (reunions.some((r) => r.etat === 'en cours')) throw new Error('Une réunion est déjà en cours.');
    if (depenseDuJour() >= CONFIG.plafondJourUSD) throw new Error(`Plafond du jour atteint (${CONFIG.plafondJourUSD} $).`);
    const r = { id: randomUUID(), etat: 'en cours', debut: new Date().toISOString(), sujet: typeof sujet === 'string' ? sujet.trim().slice(0, 1000) : '' };
    reunions.push(r); sauverReunions(); tenirReunion(r);
    return repondre(res, 201, r);
  }
  if (m === 'POST' && p === '/api/repartir') {
    const { objectif } = await lireCorps(req);
    if (typeof objectif !== 'string' || !objectif.trim() || objectif.length > 4000) throw new Error('Objectif vide ou trop long');
    if (depenseDuJour() >= CONFIG.plafondJourUSD) throw new Error(`Plafond du jour atteint (${CONFIG.plafondJourUSD} $).`);
    const prompt = `Tu es Le Coach, chef de produit du QG de Pick'Up (application iOS, Android et web pour trouver des partenaires et des terrains de sport). Aba te donne un objectif : répartis-le en tâches concrètes entre les agents qui conviennent (pas forcément tous). Chaque consigne doit se suffire à elle-même et se terminer par le rendu attendu.

Agents (id | nom : poste. mission) :
${resumeEquipe()}

Objectif d'Aba : ${objectif.trim()}

Réponds UNIQUEMENT avec un objet JSON, sans texte autour : {"message": "<2 phrases pour Aba>", "taches": [{"agent": "<id>", "consigne": "<consigne>"}]}`;
    const args = [...BASE, '--tools', '', '--no-session-persistence', '--max-budget-usd', String(CONFIG.plafondDiscussionUSD ?? 0.25)];
    const r = await attendreClaude(args, AGENTS_DIR, prompt);
    if (r.erreur) return repondre(res, 502, { erreur: r.texte || `Pas de réponse de Claude Code (code ${r.code}). ${r.stderr.slice(-500)}` });
    let plan;
    try { plan = JSON.parse(r.texte.slice(r.texte.indexOf('{'), r.texte.lastIndexOf('}') + 1)); } catch { return repondre(res, 502, { erreur: `Le Coach n'a pas rendu un plan lisible : ${r.texte.slice(0, 400)}` }); }
    const propositions = (Array.isArray(plan.taches) ? plan.taches : []).filter((t) => agents.has(t?.agent) && typeof t.consigne === 'string' && t.consigne.trim()).map((t) => ({ agent: t.agent, consigne: t.consigne.trim().slice(0, 8000) }));
    return repondre(res, 200, { message: String(plan.message ?? ''), taches: propositions, cout: r.cout });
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
  console.log(`Plafonds : ${CONFIG.plafondTacheUSD} $ par tâche, ${CONFIG.plafondJourUSD} $ par jour, ${CONFIG.tachesSimultanees} tâches en même temps.`);
  const manquants = Object.entries(CONFIG.depots ?? {}).filter(([, v]) => !v || !fs.existsSync(v)).map(([k]) => k);
  if (manquants.length) console.log(`Dépôts non renseignés dans config.json (les agents ne les verront pas) : ${manquants.join(', ')}`);
});
