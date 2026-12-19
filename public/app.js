// QG Pick'Up : le stade en 3D, la marche à la première personne et les panneaux des agents.
import * as THREE from './vendor/three/three.module.min.js';
import { OrbitControls } from './vendor/three/OrbitControls.js';
import { PointerLockControls } from './vendor/three/PointerLockControls.js';

const JETON = document.querySelector('meta[name="qg-jeton"]').content;
const $ = (id) => document.getElementById(id);
const doux = matchMedia('(prefers-reduced-motion: reduce)');

// ---------- Appels au serveur local ----------
async function appel(chemin, corps) {
  const r = await fetch(chemin, {
    method: corps ? 'POST' : 'GET',
    headers: { 'X-QG-Jeton': JETON, ...(corps ? { 'Content-Type': 'application/json' } : {}) },
    body: corps ? JSON.stringify(corps) : undefined,
  });
  const json = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(json.erreur || `Erreur ${r.status}`);
  return json;
}
function el(tag, attrs = {}, ...enfants) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') e.className = v; else if (k === 'style') e.style.cssText = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v);
  }
  for (const c of enfants) if (c != null) e.append(c instanceof Node ? c : String(c));
  return e;
}
const dollars = (n) => `${(n ?? 0).toFixed(2).replace('.', ',')} $`;
const heure = (iso) => (iso ? new Date(iso).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '');

// ---------- Scène ----------
const C = { bitume: 0x2C251E, surf: 0x211C17, craie: 0xF3EDE0, ligne: 0x463D33, mur: 0x5a4e40, foot: 0x43B65D, eau: 0x24505c, sable: 0xC9B48A, herbe: 0x3c5a2e, poteau: 0x6b6256 };
const hex = (s) => parseInt(s.slice(1), 16);
const R = new THREE.WebGLRenderer({ antialias: true });
R.setPixelRatio(Math.min(devicePixelRatio, 2));
R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
R.outputColorSpace = THREE.SRGBColorSpace; R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.05;
$('scene').appendChild(R.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0f1416);
scene.fog = new THREE.Fog(0x0f1416, 150, 360);
const cam = new THREE.PerspectiveCamera(45, innerWidth / innerHeight, 0.1, 800);
const VUE_HAUTE = new THREE.Vector3(62, 70, 92);
cam.position.copy(VUE_HAUTE);
const orbite = new OrbitControls(cam, R.domElement);
orbite.enableDamping = true; orbite.maxPolarAngle = 1.35; orbite.minDistance = 20; orbite.maxDistance = 200;
const marche = new PointerLockControls(cam, document.body);

scene.add(new THREE.HemisphereLight(0xffe7c4, 0x2a3238, 1.4));
const soleil = new THREE.DirectionalLight(0xffc98a, 2.4);
soleil.position.set(-60, 45, 30); soleil.castShadow = true; soleil.shadow.mapSize.set(2048, 2048);
Object.assign(soleil.shadow.camera, { left: -80, right: 80, top: 80, bottom: -80, far: 220 });
scene.add(soleil);

const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.9, ...o });
function boite(w, h, d, c, x = 0, y = 0, z = 0, o) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), M(c, o));
  m.position.set(x, y + h / 2, z); m.castShadow = m.receiveShadow = true; return m;
}
function etiquette(texte, couleur = '#F3EDE0', taille = 1) {
  const cv = document.createElement('canvas'), g = cv.getContext('2d');
  g.font = '900 64px "Big Shoulders Display", Impact, sans-serif';
  const w = Math.ceil(g.measureText(texte).width) + 40; cv.width = w; cv.height = 96;
  g.fillStyle = '#16130F'; g.fillRect(0, 0, w, 96); g.strokeStyle = couleur; g.lineWidth = 6; g.strokeRect(3, 3, w - 6, 90);
  g.fillStyle = couleur; g.font = '900 64px "Big Shoulders Display", Impact, sans-serif'; g.textBaseline = 'middle'; g.fillText(texte, 20, 52);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false }));
  s.scale.set((w / 96) * 2.2 * taille, 2.2 * taille, 1); s.renderOrder = 9; return s;
}

// Île, mer, sable
const mer = new THREE.Mesh(new THREE.CircleGeometry(400, 48), M(C.eau, { roughness: 0.35, metalness: 0.1 }));
mer.rotation.x = -Math.PI / 2; mer.position.y = -2.2; scene.add(mer);
const sable = new THREE.Mesh(new THREE.CylinderGeometry(58, 58, 0.6, 72), M(C.sable)); sable.position.y = -1.2; scene.add(sable);
const roche = new THREE.Mesh(new THREE.CylinderGeometry(55, 45, 6, 72), M(0x4a3f33)); roche.position.y = -4; scene.add(roche);
const sol = new THREE.Mesh(new THREE.CylinderGeometry(55, 55, 1, 72), M(C.bitume)); sol.position.y = -0.5; sol.receiveShadow = true; scene.add(sol);

// Le grand terrain
function terrain(w, d) {
  const g = new THREE.Group(); g.add(boite(w, 0.2, d, C.foot, 0, 0, 0, { roughness: 1 }));
  const L = 0.18, y = 0.2, ln = (lw, ld, x, z) => g.add(boite(lw, 0.03, ld, C.craie, x, y, z));
  const iw = w - 2, id = d - 2;
  ln(iw, L, 0, -id / 2); ln(iw, L, 0, id / 2); ln(L, id, -iw / 2, 0); ln(L, id, iw / 2, 0); ln(L, id, 0, 0);
  const rond = new THREE.Mesh(new THREE.TorusGeometry(id * 0.16, 0.09, 4, 48), M(C.craie)); rond.rotation.x = Math.PI / 2; rond.position.y = 0.24; g.add(rond);
  for (const s of [-1, 1]) {
    ln(6, L, s * (iw / 2 - 3), -5); ln(6, L, s * (iw / 2 - 3), 5); ln(L, 10, s * (iw / 2 - 6), 0);
    g.add(boite(0.2, 2.2, 0.2, C.craie, s * iw / 2, 0, -3)); g.add(boite(0.2, 2.2, 0.2, C.craie, s * iw / 2, 0, 3)); g.add(boite(0.2, 0.2, 6.2, C.craie, s * iw / 2, 2.2, 0));
  }
  return g;
}
scene.add(terrain(46, 28));

// Projecteurs
for (const [x, z] of [[-30, -20], [30, 20], [-30, 20], [30, -20]]) {
  const g = new THREE.Group();
  g.add(boite(0.3, 10, 0.3, C.poteau)); g.add(boite(2, 1, 0.6, C.craie, 0, 10, 0, { emissive: 0xfff1cc, emissiveIntensity: 1.2 }));
  g.position.set(x, 0, z); scene.add(g);
}

// Collisions : rectangles dans le repère local de chaque groupe
const obstacles = []; // { groupe, rects: [[minx, maxx, minz, maxz]] }
function bloque(pos) {
  if (Math.hypot(pos.x, pos.z) > 52) return true;
  for (const o of obstacles) {
    const p = o.groupe.worldToLocal(pos.clone());
    for (const [a, b, c, d] of o.rects) if (p.x > a - 0.4 && p.x < b + 0.4 && p.z > c - 0.4 && p.z < d + 0.4) return true;
  }
  return false;
}

// Tableau d'affichage géant
const cvTab = document.createElement('canvas'); cvTab.width = 1024; cvTab.height = 512;
const texTab = new THREE.CanvasTexture(cvTab); texTab.colorSpace = THREE.SRGBColorSpace;
function dessinerTableau(e) {
  const k = cvTab.getContext('2d');
  k.fillStyle = '#0d0b09'; k.fillRect(0, 0, 1024, 512);
  k.fillStyle = '#F3EDE0'; k.font = '900 84px "Big Shoulders Display", Impact'; k.fillText("QG PICK'UP", 48, 110);
  k.fillStyle = '#FF6A2B'; k.font = '900 220px "Big Shoulders Display", Impact'; k.fillText(String(e.enJeu ?? 0), 60, 380);
  k.fillStyle = '#D5F03C'; k.fillText(dollars(e.depenseJour), 430, 380);
  k.fillStyle = '#B9AF9D'; k.font = '600 40px "Bricolage Grotesque", sans-serif';
  k.fillText('en jeu', 64, 460); k.fillText(`dépensés sur ${e.plafondJour ?? 10} $ aujourd'hui`, 434, 460);
  texTab.needsUpdate = true;
}
{
  const g = new THREE.Group();
  g.add(boite(0.6, 12, 0.6, C.poteau, -7, 0, 0)); g.add(boite(0.6, 12, 0.6, C.poteau, 7, 0, 0));
  const ecran = new THREE.Mesh(new THREE.BoxGeometry(16, 8, 0.5), [M(C.surf), M(C.surf), M(C.surf), M(C.surf), new THREE.MeshBasicMaterial({ map: texTab }), M(C.surf)]);
  ecran.position.y = 15; ecran.castShadow = true; g.add(ecran);
  g.position.set(0, 0, -49); scene.add(g);
  obstacles.push({ groupe: g, rects: [[-7.3, -6.7, -0.3, 0.3], [6.7, 7.3, -0.3, 0.3]] });
}

// Bâtiments, tribunes et agents
const maillesAgents = []; // têtes et corps cliquables
const agents3d = new Map(); // id -> { groupe, tete, enJeu, etiquette }
function batiment(pole, ags) {
  const couleur = hex(pole.couleur), w = 13, d = 9, h = 3.4, t = 0.35, porte = 3.2;
  const g = new THREE.Group();
  g.add(boite(w, 0.25, d, C.surf));
  const murs = [[w, t, 0, -d / 2 + t / 2], [t, d, -w / 2 + t / 2, 0], [t, d, w / 2 - t / 2, 0]];
  const cote = (w - porte) / 2;
  murs.push([cote, t, -w / 2 + cote / 2, d / 2 - t / 2], [cote, t, w / 2 - cote / 2, d / 2 - t / 2]);
  const rects = [];
  for (const [mw, md, x, z] of murs) { g.add(boite(mw, h, md, C.mur, x, 0.25, z)); rects.push([x - mw / 2, x + mw / 2, z - md / 2, z + md / 2]); }
  g.add(boite(w + 0.1, 0.3, 0.5, couleur, 0, h + 0.25, d / 2 - 0.25));
  g.add(boite(porte, 0.03, 1.2, couleur, 0, 0, d / 2 + 0.7));
  const n = ags.length, pas = (w - 3) / Math.max(1, n);
  ags.forEach((a, i) => {
    const x = -w / 2 + 1.5 + pas * (i + 0.5);
    g.add(boite(Math.min(2, pas - 0.3), 0.9, 1, C.ligne, x, 0.25, -d / 2 + 1.3)); rects.push([x - 1, x + 1, -d / 2, -d / 2 + 1.8]);
    g.add(boite(Math.min(1.4, pas - 0.6), 0.8, 0.08, 0x0d0b09, x, 1.15, -d / 2 + 1.0, { emissive: couleur, emissiveIntensity: 0.15 }));
    g.add(joueur(a, couleur, x, -d / 2 + 2.7));
  });
  const nom = etiquette(pole.nom.toUpperCase(), pole.couleur, 1.1); nom.position.set(0, h + 3.4, 0); g.add(nom);
  return { g, rects };
}
function joueur(a, couleur, x, z) {
  const g = new THREE.Group();
  const corps = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.42, 1.2, 14), M(0x8a7d68)); corps.position.y = 0.85; corps.castShadow = true;
  const tete = new THREE.Mesh(new THREE.SphereGeometry(0.32, 18, 14), M(couleur, { emissive: couleur, emissiveIntensity: 0.2 })); tete.position.y = 1.75; tete.castShadow = true;
  const visiere = boite(0.36, 0.1, 0.16, C.craie, 0, 1.7, 0.27);
  g.add(corps, tete, visiere);
  const et = etiquette(a.nom.toUpperCase(), '#F3EDE0', 0.7); et.position.set(0, 2.9, 0); g.add(et);
  const jeu = etiquette('EN JEU', '#FF6A2B', 0.7); jeu.position.set(0, 3.9, 0); jeu.visible = false; g.add(jeu);
  g.position.set(x, 0.25, z);
  corps.userData.agent = tete.userData.agent = a.id;
  maillesAgents.push(corps, tete);
  agents3d.set(a.id, { groupe: g, tete, jeu, phase: Math.random() * 6, maison: new THREE.Vector3(x, 0.25, z), cible: null });
  return g;
}
function tribune(a, r) {
  const g = new THREE.Group();
  for (let k = 0; k < 5; k++) g.add(boite(20, 1, 2.2, k % 2 ? C.ligne : 0x3a3128, 0, k, -k * 2.2));
  g.position.set(Math.sin(a) * r, 0, Math.cos(a) * r); g.rotation.y = a + Math.PI;
  scene.add(g); obstacles.push({ groupe: g, rects: [[-10, 10, -10.4, 1.1]] });
}

let EQUIPE = null;
async function construire() {
  EQUIPE = await appel('/api/equipe');
  EQUIPE.poles.forEach((pole, i) => {
    const a = (i / EQUIPE.poles.length) * Math.PI * 2 + Math.PI / 6;
    const { g, rects } = batiment(pole, EQUIPE.agents.filter((x) => x.pole === pole.id));
    g.position.set(Math.sin(a) * 36, 0, Math.cos(a) * 36); g.rotation.y = a + Math.PI;
    scene.add(g); obstacles.push({ groupe: g, rects });
    tribune(a, 44);
  });
  scene.updateMatrixWorld(true);
  remplirFeuille();
}

// ---------- Vue d'en haut / marche ----------
let modeMarche = false, pauseMarche = false;
const touches = new Set();
function descendre() {
  modeMarche = true; orbite.enabled = false;
  cam.position.set(0, 1.7, 20); cam.lookAt(0, 1.7, 40);
  fermerPanneau(); $('aide').hidden = true; $('infoMarche').hidden = false; $('bMarcher').textContent = "Remonter en vue d'en haut";
  marche.lock();
}
function remonter() {
  modeMarche = false; pauseMarche = false; if (marche.isLocked) marche.unlock();
  orbite.enabled = true; cam.position.copy(VUE_HAUTE); orbite.target.set(0, 0, 0); orbite.update();
  $('aide').hidden = false; $('infoMarche').hidden = true; $('viseur').hidden = true; $('proche').hidden = true; $('bMarcher').textContent = 'Descendre sur le terrain';
}
$('bMarcher').addEventListener('click', () => (modeMarche ? remonter() : descendre()));
marche.addEventListener('lock', () => { pauseMarche = false; $('viseur').hidden = false; $('infoMarche').hidden = false; });
marche.addEventListener('unlock', () => {
  $('viseur').hidden = true; touches.clear();
  if (!modeMarche) return;
  if (ouvertureParE) { pauseMarche = true; ouvertureParE = false; $('infoMarche').hidden = true; return; }
  remonter();
});
R.domElement.addEventListener('click', () => { if (modeMarche && pauseMarche && $('panneau').hidden) marche.lock(); });
let ouvertureParE = false;
addEventListener('keydown', (e) => {
  if (e.target.closest?.('textarea, input')) return;
  if (modeMarche && pauseMarche && e.key === 'Escape') { remonter(); return; }
  if (!modeMarche || !marche.isLocked) return;
  touches.add(e.code);
  if (e.code === 'KeyE' && agentProche) { ouvertureParE = true; marche.unlock(); ouvrirAgent(agentProche); }
});
addEventListener('keyup', (e) => touches.delete(e.code));

let agentProche = null;
const tmp = new THREE.Vector3(), devant = new THREE.Vector3();
function deplacer(dt) {
  const v = (touches.has('ShiftLeft') || touches.has('ShiftRight') ? 9 : 4.5) * dt;
  const av = (touches.has('KeyW') || touches.has('ArrowUp') ? 1 : 0) - (touches.has('KeyS') || touches.has('ArrowDown') ? 1 : 0);
  const dr = (touches.has('KeyD') || touches.has('ArrowRight') ? 1 : 0) - (touches.has('KeyA') || touches.has('ArrowLeft') ? 1 : 0);
  // KeyW / KeyA suivent la position physique : Z et Q sur un clavier AZERTY.
  if (av) { const avant = cam.position.clone(); marche.moveForward(av * v); if (bloque(cam.position)) cam.position.copy(avant); }
  if (dr) { const avant = cam.position.clone(); marche.moveRight(dr * v); if (bloque(cam.position)) cam.position.copy(avant); }
  cam.position.y = 1.7;
  // Le joueur le plus proche, devant soi
  cam.getWorldDirection(devant); agentProche = null; let meilleur = 4;
  for (const [id, o] of agents3d) {
    o.groupe.getWorldPosition(tmp); const dx = tmp.x - cam.position.x, dz = tmp.z - cam.position.z, dist = Math.hypot(dx, dz);
    if (dist < meilleur && (dx * devant.x + dz * devant.z) / dist > 0.5) { meilleur = dist; agentProche = id; }
  }
  const p = $('proche');
  if (agentProche) { p.hidden = false; p.textContent = `E : parler à ${EQUIPE.agents.find((a) => a.id === agentProche).nom}`; } else p.hidden = true;
}

// Clic sur un joueur en vue d'en haut
const rayon = new THREE.Raycaster(), souris = new THREE.Vector2();
let depart = null;
R.domElement.addEventListener('pointerdown', (e) => { depart = [e.clientX, e.clientY]; });
R.domElement.addEventListener('pointermove', (e) => {
  if (modeMarche) return;
  souris.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); rayon.setFromCamera(souris, cam);
  R.domElement.style.cursor = rayon.intersectObjects(maillesAgents)[0] ? 'pointer' : 'grab';
});
R.domElement.addEventListener('pointerup', (e) => {
  if (modeMarche || !depart || Math.hypot(e.clientX - depart[0], e.clientY - depart[1]) > 5) return;
  souris.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); rayon.setFromCamera(souris, cam);
  const touche = rayon.intersectObjects(maillesAgents)[0];
  if (touche) ouvrirAgent(touche.object.userData.agent);
});

// ---------- Panneau d'un agent ----------
let agentOuvert = null;
const fils = new Map();
function ouvrirAgent(id) {
  const a = EQUIPE.agents.find((x) => x.id === id); if (!a) return;
  const pole = EQUIPE.poles.find((p) => p.id === a.pole);
  agentOuvert = a;
  fermerVolets();
  const pn = $('panneau'); pn.hidden = false; pn.style.setProperty('--accent', pole.couleur);
  $('pPole').textContent = `${pole.nom} · ${pole.role}`;
  $('pNom').textContent = a.nom; $('pPoste').textContent = a.poste; $('pMission').textContent = a.mission;
  $('pOutils').textContent = `Profil « ${a.profil.id} » : ${a.profil.description} Outils autorisés : ${a.profil.autorises.join(', ')}. Interdits : ${a.profil.interdits.join(', ')}. Dépôts lus : ${a.depots.map((d) => d.id + (d.branche ? '' : ' (chemin à renseigner dans config.json)')).join(', ') || 'aucun'}. Connecteurs : ${a.connecteurs.join(', ') || 'aucun'}.`;
  $('nTache').textContent = `Claude Code travaille seul dans agents/${a.id}/, avec ses outils et un plafond de ${etat.plafondTache ?? 2} $. Rien n'est poussé ni envoyé.`;
  afficherFil(); chargerTaches(); onglet('discuter');
}
function fermerPanneau() { $('panneau').hidden = true; agentOuvert = null; }
$('fermer').addEventListener('click', () => { fermerPanneau(); if (modeMarche && pauseMarche) marche.lock(); });
function onglet(quoi) {
  $('oDiscuter').setAttribute('aria-selected', quoi === 'discuter'); $('oTache').setAttribute('aria-selected', quoi === 'tache');
  $('vDiscuter').hidden = quoi !== 'discuter'; $('vTache').hidden = quoi !== 'tache';
}
$('oDiscuter').addEventListener('click', () => onglet('discuter'));
$('oTache').addEventListener('click', () => onglet('tache'));

function afficherFil() {
  const fil = fils.get(agentOuvert.id) ?? [];
  $('fil').replaceChildren(...fil.map((m) => el('div', { class: `msg ${m.de}` }, m.texte)));
}
$('fDiscuter').addEventListener('submit', async (e) => {
  e.preventDefault();
  const a = agentOuvert, texte = $('tMessage').value.trim(); if (!texte) return;
  const fil = fils.get(a.id) ?? []; fils.set(a.id, fil);
  const historique = fil.filter((m) => m.de !== 'erreur').slice(-10);
  fil.push({ de: 'aba', texte }); $('tMessage').value = ''; afficherFil();
  const b = e.submitter; b.disabled = true; b.textContent = 'Il réfléchit…';
  try { const r = await appel('/api/discuter', { agent: a.id, message: texte, historique }); fil.push({ de: 'agent', texte: r.texte }); }
  catch (err) { fil.push({ de: 'erreur', texte: err.message }); }
  b.disabled = false; b.textContent = 'Envoyer';
  if (agentOuvert === a) afficherFil();
  rafraichir();
});
$('fTache').addEventListener('submit', async (e) => {
  e.preventDefault();
  const consigne = $('tConsigne').value.trim(); if (!consigne) return;
  try { await appel('/api/taches', { agent: agentOuvert.id, consigne }); $('tConsigne').value = ''; }
  catch (err) { alerteTache(err.message); }
  chargerTaches(); rafraichir();
});
function alerteTache(texte) { $('listeTaches').prepend(el('li', { class: 'tache' }, el('p', { class: 'res' }, texte))); }

const ETATS = { 'en jeu': ['EN JEU', 'jeu'], 'en attente': ['SUR LE BANC', ''], 'terminée': ['TERMINÉ', 'ok'], 'échec': ['ÉCHEC', 'ko'], 'arrêtée': ['ARRÊTÉ', 'ko'], 'interrompue': ['INTERROMPU', 'ko'], 'refusée': ['REFUSÉ', 'ko'] };
async function chargerTaches() {
  if (!agentOuvert) return;
  const id = agentOuvert.id, liste = await appel(`/api/taches?agent=${encodeURIComponent(id)}`).catch(() => []);
  if (agentOuvert?.id !== id) return;
  $('listeTaches').replaceChildren(...(liste.length ? liste.map(vueTache) : [el('li', { class: 'note' }, 'Aucune tâche pour l\'instant.')]));
}
function vueTache(t, avecNom = false) {
  const [mot, cls] = ETATS[t.etat] ?? [t.etat, ''];
  const boutons = el('div', { class: 'boutons' }, el('button', { type: 'button', onclick: () => ouvrirJournal(t.id) }, 'Journal'));
  if (t.etat === 'en jeu' || t.etat === 'en attente') boutons.append(el('button', { type: 'button', onclick: async () => { await appel(`/api/taches/${t.id}/arreter`, {}); chargerTaches(); chargerToutes(); rafraichir(); } }, 'Arrêter'));
  return el('li', { class: 'tache' },
    el('div', { class: 'tete' }, el('span', { class: `etat tampon ${cls}` }, mot), el('span', {}, `${heure(t.creee)} · ${dollars(t.cout)}`)),
    el('p', {}, avecNom ? `${EQUIPE.agents.find((a) => a.id === t.agent)?.nom ?? t.agent} · ${t.consigne}` : t.consigne),
    t.resultat ? el('p', { class: 'res' }, t.resultat) : null,
    boutons);
}

// Journal d'une tâche
let journalOuvert = null;
async function ouvrirJournal(id) {
  journalOuvert = id; $('journal').hidden = false; await majJournal(); $('fermerJournal').focus();
}
async function majJournal() {
  if (!journalOuvert) return;
  const t = await appel(`/api/taches/${journalOuvert}`).catch(() => null); if (!t) return;
  $('jTitre').textContent = `Journal · ${(ETATS[t.etat] ?? [t.etat])[0]} · ${dollars(t.cout)}`;
  const lignes = t.journal.map((l) => el('div', { class: l.quoi }, l.quoi === 'outil' ? `→ ${l.texte}` : l.quoi === 'refus' ? `Refusé : ${l.texte}` : l.texte));
  $('jContenu').replaceChildren(...(lignes.length ? lignes : [el('div', {}, t.etat === 'en attente' ? 'Sur le banc : la tâche attend une place libre.' : 'Rien pour l\'instant.')]));
}
$('fermerJournal').addEventListener('click', () => { $('journal').hidden = true; journalOuvert = null; });

// Feuille de match : tous les agents par pôle
function remplirFeuille() {
  const blocs = EQUIPE.poles.flatMap((p) => [
    el('div', { class: 'poleTitre', style: `color:${p.couleur}` }, `${p.nom} · ${p.role}`),
    ...EQUIPE.agents.filter((a) => a.pole === p.id).map((a) => el('div', { class: 'ligneEquipe' },
      el('span', { class: 'pastille', style: `background:${p.couleur}` }), el('strong', {}, a.nom),
      el('button', { type: 'button', onclick: () => ouvrirAgent(a.id) }, 'Ouvrir'), el('small', {}, a.poste))),
  ]);
  $('contenuFeuille').replaceChildren(...blocs);
}
$('bEquipe').addEventListener('click', () => { const etait = $('feuille').hidden; fermerPanneau(); fermerVolets(); $('feuille').hidden = !etait; });
$('fermerFeuille').addEventListener('click', () => { $('feuille').hidden = true; });
addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || modeMarche) return;
  if (!$('journal').hidden) { $('journal').hidden = true; journalOuvert = null; } else if (!$('panneau').hidden) fermerPanneau(); else fermerVolets();
});


// ---------- Réunion : tout le monde au rond central ----------
let rassemble = false;
function rassembler(oui) {
  if (oui === rassemble) return; rassemble = oui;
  const liste = [...agents3d.values()], n = liste.length;
  liste.forEach((o, i) => {
    if (oui) {
      o.parent ??= o.groupe.parent; scene.attach(o.groupe);
      const a = (i / n) * Math.PI * 2; o.cible = new THREE.Vector3(Math.sin(a) * 6, 0.25, Math.cos(a) * 6); o.retour = false; o.enReunion = true;
      o.groupe.lookAt(0, o.groupe.position.y, 0);
    } else if (o.parent) {
      o.cible = o.parent.localToWorld(o.maison.clone()); o.retour = true; o.enReunion = false;
    }
  });
}

// ---------- Volets : donner une tâche, réunion ----------
function fermerVolets() { for (const id of ['feuille', 'bureau', 'reunion']) $(id).hidden = true; }
function ouvrirVolet(id) { fermerPanneau(); fermerVolets(); $(id).hidden = false; }
document.querySelectorAll('.fermerVolet').forEach((b) => b.addEventListener('click', fermerVolets));

$('bBureau').addEventListener('click', () => {
  ouvrirVolet('bureau');
  if (!$('sAgent').options.length) $('sAgent').replaceChildren(...EQUIPE.agents.map((a) => el('option', { value: a.id }, `${a.nom} · ${a.poste}`)));
  chargerToutes();
});
function ongletBureau(quoi) {
  $('oRepartir').setAttribute('aria-selected', quoi === 'repartir'); $('oDirect').setAttribute('aria-selected', quoi === 'direct');
  $('vRepartir').hidden = quoi !== 'repartir'; $('vDirect').hidden = quoi !== 'direct';
}
$('oRepartir').addEventListener('click', () => ongletBureau('repartir'));
$('oDirect').addEventListener('click', () => ongletBureau('direct'));

$('fRepartir').addEventListener('submit', async (e) => {
  e.preventDefault();
  const objectif = $('tObjectif').value.trim(); if (!objectif) return;
  const b = e.submitter; b.disabled = true; b.textContent = 'Le Coach prépare le plan…';
  $('planMessage').textContent = ''; $('fPlan').hidden = true;
  try {
    const r = await appel('/api/repartir', { objectif });
    $('planMessage').textContent = r.message || (r.taches.length ? '' : 'Le Coach ne propose aucune tâche.');
    $('plan').replaceChildren(...r.taches.map((t, i) => {
      const choix = el('select', { id: `pAgent${i}`, 'aria-label': 'Joueur' }, ...EQUIPE.agents.map((a) => el('option', { value: a.id }, a.nom)));
      choix.value = t.agent;
      const texte = el('textarea', { id: `pConsigne${i}`, rows: '3', 'aria-label': 'Consigne' }); texte.value = t.consigne;
      return el('li', {}, el('input', { type: 'checkbox', id: `pCoche${i}`, checked: '', 'aria-label': 'Lancer cette tâche' }), el('div', { class: 'champs' }, choix, texte));
    }));
    $('fPlan').hidden = !r.taches.length;
  } catch (err) { $('planMessage').textContent = err.message; }
  b.disabled = false; b.textContent = 'Répartir'; rafraichir();
});
$('fPlan').addEventListener('submit', async (e) => {
  e.preventDefault();
  const lignes = [...$('plan').children].map((li, i) => ({ coche: $(`pCoche${i}`).checked, agent: $(`pAgent${i}`).value, consigne: $(`pConsigne${i}`).value.trim(), li }));
  let n = 0;
  for (const l of lignes.filter((x) => x.coche && x.consigne)) {
    try { await appel('/api/taches', { agent: l.agent, consigne: l.consigne }); l.li.remove(); n++; }
    catch (err) { $('planMessage').textContent = err.message; break; }
  }
  if (n) $('planMessage').textContent = `${n} tâche${n > 1 ? 's' : ''} lancée${n > 1 ? 's' : ''}. Les joueurs passent « en jeu » sur le stade.`;
  if (!$('plan').children.length) $('fPlan').hidden = true;
  chargerToutes(); rafraichir();
});
$('fDirect').addEventListener('submit', async (e) => {
  e.preventDefault();
  const consigne = $('tDirect').value.trim(); if (!consigne) return;
  try { await appel('/api/taches', { agent: $('sAgent').value, consigne }); $('tDirect').value = ''; }
  catch (err) { $('toutesTaches').prepend(el('li', { class: 'tache' }, el('p', { class: 'res' }, err.message))); }
  chargerToutes(); rafraichir();
});
async function chargerToutes() {
  const liste = await appel('/api/taches').catch(() => []);
  $('toutesTaches').replaceChildren(...(liste.length ? liste.slice(0, 30).map((t) => vueTache(t, true)) : [el('li', { class: 'note' }, 'Aucune tâche pour l\'instant.')]));
}

// Réunion de suivi
let reunionAttendue = false, reunionAffichee = null;
$('bReunion').addEventListener('click', () => { ouvrirVolet('reunion'); chargerReunions(); });
$('fReunion').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    await appel('/api/reunions', { sujet: $('tSujet').value.trim() });
    $('tSujet').value = ''; reunionAttendue = true; reunionAffichee = null;
    $('compteRendu').replaceChildren(el('p', {}, 'Tout le monde au rond central. Le compte rendu arrive dans une à deux minutes…'));
  } catch (err) { $('compteRendu').replaceChildren(el('p', {}, err.message)); }
  rafraichir(); chargerReunions();
});
async function chargerReunions() {
  const liste = await appel('/api/reunions').catch(() => []);
  const enCours = liste.find((r) => r.etat === 'en cours');
  $('fReunion').querySelector('button').disabled = Boolean(enCours);
  if (enCours) $('compteRendu').replaceChildren(el('p', {}, 'Réunion en cours : tout le monde au rond central. Le compte rendu arrive dans une à deux minutes…'));
  else if (reunionAttendue || !reunionAffichee) { reunionAttendue = false; if (liste[0]) afficherReunion(liste[0]); }
  $('anciennes').replaceChildren(...liste.filter((r) => r.etat !== 'en cours').map((r) => el('li', {},
    el('button', { type: 'button', onclick: () => afficherReunion(r) }, `${heure(r.debut)} · ${r.etat} · ${dollars(r.cout)}${r.sujet ? ` · ${r.sujet.slice(0, 60)}` : ''}`))));
}
function afficherReunion(r) { reunionAffichee = r.id; $('compteRendu').replaceChildren(...markdown(r.compteRendu || '')); }
// Markdown simple, construit en éléments (jamais en HTML brut).
function markdown(texte) {
  const sortie = []; let liste = null;
  const enligne = (t) => { const p = document.createDocumentFragment(); t.split(/(\*\*[^*]+\*\*)/).forEach((m) => p.append(/^\*\*.+\*\*$/.test(m) ? el('strong', {}, m.slice(2, -2)) : m)); return p; };
  for (const ligne of texte.split(/\r?\n/)) {
    const l = ligne.trim();
    const puce = l.match(/^[-*•]\s+(.*)/), num = l.match(/^\d+[.)]\s+(.*)/);
    if (puce || num) {
      const type = puce ? 'ul' : 'ol';
      if (!liste || liste.tagName.toLowerCase() !== type) { liste = el(type); sortie.push(liste); }
      liste.append(el('li', {}, enligne((puce || num)[1]))); continue;
    }
    liste = null;
    if (!l) continue;
    const h = l.match(/^(#{1,3})\s+(.*)/);
    sortie.push(h ? el(h[1].length === 1 ? 'h1' : 'h2', {}, enligne(h[2])) : el('p', {}, enligne(l)));
  }
  return sortie;
}

// ---------- État en direct ----------
let etat = {};
async function rafraichir() {
  try {
    etat = await appel('/api/etat');
    $('sEnJeu').textContent = etat.enJeu; $('sAttente').textContent = etat.enAttente;
    $('sDepense').textContent = dollars(etat.depenseJour); $('sPlafond').textContent = `sur ${etat.plafondJour} $ aujourd'hui`;
    dessinerTableau(etat);
    const liste = await appel('/api/taches');
    const actifs = new Set(liste.filter((t) => t.etat === 'en jeu').map((t) => t.agent));
    for (const [id, o] of agents3d) { o.enJeu = actifs.has(id); o.jeu.visible = o.enJeu; o.tete.material.emissiveIntensity = o.enJeu ? 0.8 : 0.2; }
    rassembler(etat.reunion);
    $('bReunion').textContent = etat.reunion ? 'Réunion en cours…' : 'Réunion de suivi';
    if (agentOuvert && !$('vTache').hidden) chargerTaches();
    if (!$('bureau').hidden) chargerToutes();
    if (!$('reunion').hidden && (etat.reunion || reunionAttendue)) chargerReunions();
    if (journalOuvert) majJournal();
  } catch { /* serveur arrêté : on réessaie au prochain tour */ }
}

// ---------- Boucle ----------
const horloge = new THREE.Clock();
function boucle() {
  requestAnimationFrame(boucle);
  const dt = Math.min(horloge.getDelta(), 0.1), t = horloge.elapsedTime;
  if (modeMarche && marche.isLocked) deplacer(dt); else if (!modeMarche) orbite.update();
  for (const o of agents3d.values()) {
    if (o.cible) {
      const p = o.groupe.position, d = Math.hypot(o.cible.x - p.x, o.cible.z - p.z), pas = doux.matches ? d : Math.min(d, 9 * dt);
      if (d > 0.01) { p.x += ((o.cible.x - p.x) / d) * pas; p.z += ((o.cible.z - p.z) / d) * pas; }
      else if (o.retour) { o.parent.attach(o.groupe); o.groupe.rotation.set(0, 0, 0); o.groupe.position.copy(o.maison); o.cible = null; o.retour = false; }
    }
    o.groupe.position.y = 0.25 + ((o.enJeu || o.enReunion) && !doux.matches ? Math.abs(Math.sin(t * 3 + o.phase)) * 0.25 : 0);
  }
  R.render(scene, cam);
}
addEventListener('resize', () => { cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); R.setSize(innerWidth, innerHeight); });
R.setSize(innerWidth, innerHeight);

await document.fonts.load('900 64px "Big Shoulders Display"').catch(() => {});
dessinerTableau({});
await construire();
rafraichir(); setInterval(rafraichir, 3000);
boucle();
