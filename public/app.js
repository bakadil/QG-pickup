// QG Pick'Up : le campus 3D de la startup, ses équipes au travail, le terrain (missions en cercle, stand-up) et la buvette.
import * as THREE from './vendor/three/three.module.min.js';
import { OrbitControls } from './vendor/three/OrbitControls.js';
import { PointerLockControls } from './vendor/three/PointerLockControls.js';

const JETON = document.querySelector('meta[name="qg-jeton"]').content;
const $ = (id) => document.getElementById(id);
const doux = matchMedia('(prefers-reduced-motion: reduce)');
const hasard = (a, b) => a + Math.random() * (b - a);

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
    if (v === false || v == null) continue;
    if (k === 'class') e.className = v; else if (k === 'style') e.style.cssText = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v === true ? '' : v);
  }
  for (const c of enfants) if (c != null) e.append(c instanceof Node ? c : String(c));
  return e;
}
const dollars = (n) => `${(n ?? 0).toFixed(2).replace('.', ',')} $`;
const heure = (iso) => (iso ? new Date(iso).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '');
const pourcent = (p) => `${Math.round((p ?? 0) * 100)} %`;

// ---------- Scène ----------
const C = { bitume: 0x2C251E, surf: 0x211C17, craie: 0xF3EDE0, ligne: 0x463D33, mur: 0x5a4e40, foot: 0x43B65D, eau: 0x24505c, sable: 0xC9B48A, herbe: 0x3c5a2e, poteau: 0x6b6256, bois: 0x7a5a3c, route: 0x3a3128 };
const hex = (s) => parseInt(s.slice(1), 16);
const R = new THREE.WebGLRenderer({ antialias: true });
R.setPixelRatio(Math.min(devicePixelRatio, 2));
R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
R.outputColorSpace = THREE.SRGBColorSpace; R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.05;
$('scene').appendChild(R.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0f1416);
scene.fog = new THREE.Fog(0x0f1416, 170, 420);
const cam = new THREE.PerspectiveCamera(45, innerWidth / innerHeight, 0.1, 900);
const VUE_HAUTE = new THREE.Vector3(78, 96, 118);
cam.position.copy(VUE_HAUTE);
const orbite = new OrbitControls(cam, R.domElement);
orbite.enableDamping = true; orbite.maxPolarAngle = 1.35; orbite.minDistance = 12; orbite.maxDistance = 240;
const marche = new PointerLockControls(cam, document.body);

scene.add(new THREE.HemisphereLight(0xffe7c4, 0x2a3238, 1.4));
const soleil = new THREE.DirectionalLight(0xffc98a, 2.4);
soleil.position.set(-70, 55, 35); soleil.castShadow = true; soleil.shadow.mapSize.set(2048, 2048);
Object.assign(soleil.shadow.camera, { left: -90, right: 90, top: 90, bottom: -90, far: 260 });
scene.add(soleil);

const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.9, ...o });
function boite(w, h, d, c, x = 0, y = 0, z = 0, o) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), M(c, o));
  m.position.set(x, y + h / 2, z); m.castShadow = m.receiveShadow = true; return m;
}
function texteCanvas(lignes, { couleur = '#F3EDE0', fond = '#16130F', cadre = true, police = 64, largeurMin = 0 } = {}) {
  const cv = document.createElement('canvas'), g = cv.getContext('2d');
  const fonte = (p, i) => `${i === 0 ? 900 : 600} ${p}px ${i === 0 ? '"Big Shoulders Display", Impact' : '"Bricolage Grotesque"'}, sans-serif`;
  const tailles = lignes.map((_, i) => (i === 0 ? police : police * 0.5));
  let w = largeurMin;
  lignes.forEach((l, i) => { g.font = fonte(tailles[i], i); w = Math.max(w, g.measureText(l).width + 40); });
  const h = tailles.reduce((s, t) => s + t * 1.2, 0) + 24;
  cv.width = Math.ceil(w); cv.height = Math.ceil(h);
  if (fond) { g.fillStyle = fond; g.fillRect(0, 0, cv.width, cv.height); }
  if (cadre) { g.strokeStyle = couleur; g.lineWidth = 6; g.strokeRect(3, 3, cv.width - 6, cv.height - 6); }
  let y = 12; g.textBaseline = 'top';
  lignes.forEach((l, i) => { g.font = fonte(tailles[i], i); g.fillStyle = i === 0 ? couleur : '#B9AF9D'; g.fillText(l, 20, y + tailles[i] * 0.1); y += tailles[i] * 1.2; });
  return cv;
}
function sprite(cv, hauteur) {
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true }));
  s.scale.set((cv.width / cv.height) * hauteur, hauteur, 1); s.renderOrder = 9; s.userData.tex = t; return s;
}
function majSprite(s, cv, hauteur) {
  s.material.map.dispose(); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  s.material.map = t; s.material.needsUpdate = true; s.scale.set((cv.width / cv.height) * hauteur, hauteur, 1);
}

// Île, mer, sable, route en anneau
const R_ILE = 72, R_BAT = 54, R_ROUTE = 44;
const mer = new THREE.Mesh(new THREE.CircleGeometry(480, 48), M(C.eau, { roughness: 0.35, metalness: 0.1 }));
mer.rotation.x = -Math.PI / 2; mer.position.y = -2.2; scene.add(mer);
const sable = new THREE.Mesh(new THREE.CylinderGeometry(R_ILE + 4, R_ILE + 4, 0.6, 96), M(C.sable)); sable.position.y = -1.2; scene.add(sable);
const roche = new THREE.Mesh(new THREE.CylinderGeometry(R_ILE + 1, R_ILE - 10, 6, 96), M(0x4a3f33)); roche.position.y = -4; scene.add(roche);
const sol = new THREE.Mesh(new THREE.CylinderGeometry(R_ILE + 1, R_ILE + 1, 1, 96), M(C.bitume)); sol.position.y = -0.5; sol.receiveShadow = true; scene.add(sol);
const route = new THREE.Mesh(new THREE.RingGeometry(R_ROUTE - 3, R_ROUTE + 3, 120), M(C.route)); route.rotation.x = -Math.PI / 2; route.position.y = 0.02; route.receiveShadow = true; scene.add(route);
for (let i = 0; i < 60; i++) { const a = (i / 60) * Math.PI * 2; const m = boite(0.25, 0.03, 1.6, C.craie, Math.sin(a) * R_ROUTE, 0.02, Math.cos(a) * R_ROUTE); m.rotation.y = a; scene.add(m); }

// Le terrain au centre : l'âme sportive du QG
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
for (const [x, z] of [[-31, -22], [31, 22], [-31, 22], [31, -22]]) {
  const g = new THREE.Group(); g.add(boite(0.3, 11, 0.3, C.poteau)); g.add(boite(2, 1, 0.6, C.craie, 0, 11, 0, { emissive: 0xfff1cc, emissiveIntensity: 1.2 }));
  g.position.set(x, 0, z); scene.add(g);
}

// Collisions pour la promenade : rectangles dans le repère local de chaque groupe
const obstacles = [];
function bloque(pos) {
  if (Math.hypot(pos.x, pos.z) > R_ILE - 4) return true;
  for (const o of obstacles) {
    const p = o.groupe.worldToLocal(pos.clone());
    for (const [a, b, c, d] of o.rects) if (p.x > a - 0.4 && p.x < b + 0.4 && p.z > c - 0.4 && p.z < d + 0.4) return true;
  }
  return false;
}

// Tableau d'affichage
const cvTab = document.createElement('canvas'); cvTab.width = 1024; cvTab.height = 512;
const texTab = new THREE.CanvasTexture(cvTab); texTab.colorSpace = THREE.SRGBColorSpace;
function dessinerTableau(e) {
  const k = cvTab.getContext('2d');
  k.fillStyle = '#0d0b09'; k.fillRect(0, 0, 1024, 512);
  k.fillStyle = '#F3EDE0'; k.font = '900 84px "Big Shoulders Display", Impact'; k.fillText("QG PICK'UP", 48, 110);
  k.fillStyle = '#FF6A2B'; k.font = '900 220px "Big Shoulders Display", Impact'; k.fillText(String(e.enJeu ?? 0), 60, 380);
  k.fillStyle = '#D5F03C'; k.fillText(dollars(e.depenseJour), 430, 380);
  k.fillStyle = '#B9AF9D'; k.font = '600 40px "Bricolage Grotesque", sans-serif';
  k.fillText('au travail', 64, 460); k.fillText(`dépensés sur ${e.plafondJour ?? 10} $ aujourd'hui`, 434, 460);
  texTab.needsUpdate = true;
}
{
  const g = new THREE.Group();
  g.add(boite(0.6, 12, 0.6, C.poteau, -7, 0, 0)); g.add(boite(0.6, 12, 0.6, C.poteau, 7, 0, 0));
  const ecran = new THREE.Mesh(new THREE.BoxGeometry(16, 8, 0.5), [M(C.surf), M(C.surf), M(C.surf), M(C.surf), new THREE.MeshBasicMaterial({ map: texTab }), M(C.surf)]);
  ecran.position.y = 15; ecran.castShadow = true; g.add(ecran);
  g.position.set(0, 0, -31); scene.add(g);
  obstacles.push({ groupe: g, rects: [[-7.3, -6.7, -0.3, 0.3], [6.7, 7.3, -0.3, 0.3]] });
}

// ---------- Bâtiments ----------
const lieux = {}; // id -> { groupe, porteDedans, porteDehors, angle, places: [] }
// Les enseignes s'effacent quand on regarde un bâtiment de près depuis l'extérieur, pour voir dedans.
const enseignes = [], posEnseigne = new THREE.Vector3();
function coque(w, d, couleur, titre, sousTitre) {
  const h = 1.3, t = 0.3, porte = 3.2, g = new THREE.Group();
  g.add(boite(w, 0.25, d, C.surf));
  const murs = [[w, t, 0, -d / 2 + t / 2], [t, d, -w / 2 + t / 2, 0], [t, d, w / 2 - t / 2, 0]];
  const cote = (w - porte) / 2;
  murs.push([cote, t, -w / 2 + cote / 2, d / 2 - t / 2], [cote, t, w / 2 - cote / 2, d / 2 - t / 2]);
  const rects = [];
  for (const [mw, md, x, z] of murs) { g.add(boite(mw, h, md, C.mur, x, 0.25, z)); rects.push([x - mw / 2, x + mw / 2, z - md / 2, z + md / 2]); }
  g.add(boite(w + 0.1, 0.3, 0.5, couleur, 0, h + 0.25, d / 2 - 0.25));
  g.add(boite(porte, 0.03, 1.2, couleur, 0, 0, d / 2 + 0.7));
  const nom = sprite(texteCanvas([titre.toUpperCase(), ...(sousTitre ? [sousTitre] : [])], { couleur: `#${couleur.toString(16).padStart(6, '0')}` }), sousTitre ? 3.4 : 2.4);
  nom.position.set(0, h + 2.8, -d / 2); g.add(nom); enseignes.push(nom);
  return { g, rects, h };
}
function poser(id, g, rects, i, n, d) {
  const a = (i / n) * Math.PI * 2;
  g.position.set(Math.sin(a) * R_BAT, 0, Math.cos(a) * R_BAT); g.rotation.y = a + Math.PI;
  scene.add(g); g.updateMatrixWorld(true); obstacles.push({ groupe: g, rects });
  lieux[id] = { groupe: g, angle: a, porteDedans: g.localToWorld(new THREE.Vector3(0, 0, d / 2 - 1.4)), porteDehors: g.localToWorld(new THREE.Vector3(0, 0, d / 2 + 2.2)), places: [] };
  return lieux[id];
}
const versMonde = (g, x, z) => g.localToWorld(new THREE.Vector3(x, 0, z));
const angleVers = (de, vers) => Math.atan2(vers.x - de.x, vers.z - de.z);

function bureauEquipe(dep, membres, i, n) {
  const couleur = hex(dep.couleur), w = 14, d = 10;
  const { g, rects } = coque(w, d, couleur, dep.nom, dep.role.length > 34 ? `${dep.role.slice(0, 33)}…` : dep.role);
  const pas = (w - 3) / Math.max(1, membres.length);
  const postes = membres.map((a, k) => {
    const x = -w / 2 + 1.5 + pas * (k + 0.5);
    g.add(boite(Math.min(2.2, pas - 0.3), 0.9, 1, C.ligne, x, 0.25, -d / 2 + 1.3)); rects.push([x - 1.1, x + 1.1, -d / 2, -d / 2 + 1.8]);
    const ecran = boite(Math.min(1.4, pas - 0.6), 0.8, 0.08, 0x0d0b09, x, 1.15, -d / 2 + 1.0, { emissive: couleur, emissiveIntensity: 0.12 });
    g.add(ecran);
    return { x, ecran };
  });
  const lieu = poser(dep.id, g, rects, i, n, d);
  membres.forEach((a, k) => {
    lieu.places.push({ agent: a.id, pos: versMonde(g, postes[k].x, -d / 2 + 2.4), regard: lieu.angle + Math.PI + Math.PI, ecran: postes[k].ecran });
  });
  return lieu;
}
// Le rond central du terrain : réunions debout (stand-up), deux cercles autour du rond.
const CENTRE = new THREE.Vector3(0, 0, 0);
function rondCentral() {
  const sieges = [];
  for (const [r, n] of [[5.4, 14], [7.4, 12]]) for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2 + (r > 6 ? 0.13 : 0), pos = new THREE.Vector3(Math.sin(a) * r, 0, Math.cos(a) * r);
    sieges.push({ pos, regard: angleVers(pos, CENTRE), debout: true, libre: true });
  }
  lieux.reunion = { groupe: { position: CENTRE }, sieges };
}
// Coins de travail sur le terrain : les agents d'une même mission s'y assoient en cercle avec leur ordi.
const COINS = [[-9.5, -6.5], [9.5, 6.5], [9.5, -6.5], [-9.5, 6.5], [-17, -6.5], [17, 6.5], [17, -6.5], [-17, 6.5]].map(([x, z]) => new THREE.Vector3(x, 0, z));
const cercles = new Map(); // groupe -> { coin, membres: [] }
// Un lieu « terrain » : on y arrive depuis la route, en ligne droite.
function lieuTerrain(pos) {
  const a = Math.atan2(pos.x, pos.z);
  return { terrain: true, angle: a, porteDehors: new THREE.Vector3(Math.sin(a) * (R_ROUTE - 2.5), 0, Math.cos(a) * (R_ROUTE - 2.5)), porteDedans: pos.clone() };
}
function buvette(i, n) {
  const w = 14, d = 10, { g, rects } = coque(w, d, 0xF2C94C, 'La buvette', 'Café, jus, pause');
  g.add(boite(10, 1.1, 1, C.bois, 0, 0.25, -d / 2 + 1.6)); rects.push([-5, 5, -d / 2, -d / 2 + 2.2]);
  g.add(boite(1, 1.2, 0.8, 0x222222, -3.5, 1.35, -d / 2 + 1.5, { metalness: 0.6, roughness: 0.4 }));
  for (let k = 0; k < 4; k++) g.add(boite(0.4, 0.3, 0.4, [0xFF6A2B, 0xD5F03C, 0x43B65D, 0xFF7AB6][k], -1 + k * 1.2, 1.35, -d / 2 + 1.5));
  for (const [x, z] of [[-3.5, 1.2], [3.5, 1.2]]) { g.add(boite(1.2, 1.1, 1.2, C.bois, x, 0.25, z)); rects.push([x - 0.6, x + 0.6, z - 0.6, z + 0.6]); }
  const lieu = poser('buvette', g, rects, i, n, d);
  const spots = [[-4, -1.5, 0], [-2, -1.5, 0], [0, -1.5, 0], [2, -1.5, 0], [4, -1.5, 0], [-3.5, 2.6, Math.PI], [3.5, 2.6, Math.PI], [-2.2, 1.2, -Math.PI / 2], [2.2, 1.2, Math.PI / 2]];
  lieu.sieges = spots.map(([x, z, s]) => ({ pos: versMonde(g, x, z), regard: lieu.angle + Math.PI + s, libre: true }));
  return lieu;
}

// ---------- Les personnes ----------
const gens = new Map(); // id -> état de la personne
const maillesCliquables = [];
function personne(a, dep) {
  const couleur = hex(dep.couleur), g = new THREE.Group();
  const corps = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.42, 1.2, 14), M(0x8a7d68)); corps.position.y = 0.85; corps.castShadow = true;
  const tete = new THREE.Mesh(new THREE.SphereGeometry(0.32, 18, 14), M(couleur, { emissive: couleur, emissiveIntensity: 0.2 })); tete.position.y = 1.75; tete.castShadow = true;
  const visiere = boite(0.36, 0.1, 0.16, C.craie, 0, 1.68, 0.27);
  const brasG = boite(0.14, 0.7, 0.14, 0x8a7d68, -0.48, 0.75, 0), brasD = boite(0.14, 0.7, 0.14, 0x8a7d68, 0.48, 0.75, 0);
  for (const b of [brasG, brasD]) { b.geometry.translate(0, -0.35, 0); b.position.y = 1.45; }
  const tasse = boite(0.16, 0.2, 0.16, 0xF3EDE0, 0.48, 0.85, 0.25); tasse.visible = false;
  // Sur le terrain : un pouf et un ordi portable, ouvert devant soi.
  const pouf = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 0.42, 14), M(couleur, { roughness: 0.9 })); pouf.position.set(0, 0.51, -0.12); pouf.visible = false;
  const portable = new THREE.Group(); portable.visible = false;
  portable.add(boite(0.62, 0.04, 0.42, 0x2a2622, 0, 0, 0));
  const ecranPortable = boite(0.62, 0.42, 0.03, 0x0d0b09, 0, 0, 0, { emissive: couleur, emissiveIntensity: 0.1 });
  ecranPortable.geometry.translate(0, 0.21, 0); ecranPortable.position.set(0, 0.02, 0.2); ecranPortable.rotation.x = -0.3; portable.add(ecranPortable);
  portable.position.set(0, 0.98, 0.5);
  g.add(corps, tete, visiere, brasG, brasD, tasse, pouf, portable);
  const nom = sprite(texteCanvas([a.nom.toUpperCase()], { police: 56 }), 0.6); nom.position.set(0, 2.55, 0); g.add(nom);
  const barre = sprite(dessinerBarre(0, dep.couleur), 0.42); barre.position.set(0, 3.05, 0); barre.visible = false; g.add(barre);
  const bulle = sprite(texteCanvas(['…'], { police: 44 }), 0.55); bulle.position.set(0, 3.55, 0); bulle.visible = false; g.add(bulle);
  corps.userData.agent = tete.userData.agent = a.id; maillesCliquables.push(corps, tete);
  scene.add(g);
  barre.userData.agent = a.id; maillesCliquables.push(barre);
  const p = { id: a.id, a, dep, g, tete, brasG, brasD, tasse, barre, bulle, pouf, portable, ecranPortable, mission: null, missionCle: null, lieu: null, couleur: dep.couleur, phase: Math.random() * 6,
    etat: 'poste', chemin: [], ou: 'poste', place: null, siege: null, progression: 0, travail: null, pauseFin: 0, prochaineIdee: performance.now() / 1000 + hasard(20, 90),
    bulleFin: 0, bulleTexte: '', barreValeur: -1, enReunion: false };
  gens.set(a.id, p);
  return p;
}
function dessinerBarre(v, couleur) {
  const cv = document.createElement('canvas'); cv.width = 320; cv.height = 64; const g = cv.getContext('2d');
  g.fillStyle = '#0d0b09'; g.fillRect(0, 0, 320, 64); g.strokeStyle = '#F3EDE0'; g.lineWidth = 4; g.strokeRect(2, 2, 316, 60);
  g.fillStyle = couleur; g.fillRect(8, 8, 214 * v, 48);
  g.fillStyle = '#F3EDE0'; g.font = '900 44px "Big Shoulders Display", Impact'; g.textBaseline = 'middle'; g.fillText(pourcent(v), 232, 34);
  return cv;
}
function direBulle(p, texte, duree = 6) {
  const t = texte.length > 46 ? `${texte.slice(0, 45)}…` : texte;
  if (t !== p.bulleTexte) { majSprite(p.bulle, texteCanvas([t], { police: 44, couleur: p.couleur }), 0.55); p.bulleTexte = t; }
  p.bulle.visible = true; p.bulleFin = performance.now() / 1000 + duree;
}

// ---------- Déplacements ----------
function arc(a0, a1) {
  let da = a1 - a0; while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2;
  const pts = [], pas = Math.max(1, Math.ceil(Math.abs(da) / 0.16));
  for (let k = 0; k <= pas; k++) { const a = a0 + (da * k) / pas; pts.push(new THREE.Vector3(Math.sin(a) * R_ROUTE, 0, Math.cos(a) * R_ROUTE)); }
  return pts;
}
function lieuDe(p) { return p.lieu ?? lieux[p.dep.id]; }
function allerA(p, ou, cible, regard, ensuite, versLieu) {
  const de = lieuDe(p), vers = versLieu ?? lieux[ou === 'poste' ? p.dep.id : ou];
  const chemin = [];
  p.portable.visible = p.pouf.visible = false;
  if (de === vers || (de.terrain && vers.terrain)) chemin.push(cible);
  else if (vers.terrain) chemin.push(de.porteDedans, de.porteDehors, cible); // vers le terrain : tout droit depuis la porte
  else if (de.terrain) chemin.push(vers.porteDehors, vers.porteDedans, cible);
  else chemin.push(de.porteDedans, de.porteDehors, ...arc(de.angle, vers.angle), vers.porteDehors, vers.porteDedans, cible);
  p.chemin = chemin.map((v) => v.clone()); p.etat = 'marche'; p.ou = ou; p.lieu = vers; p.regardFinal = regard; p.ensuite = ensuite;
}
function libererSiege(p) { if (p.siege) { p.siege.libre = true; p.siege = null; } }
// Où la personne doit être quand elle ne fait rien d'autre : son cercle de mission sur le terrain, ou son bureau.
function rentrer(p) {
  libererSiege(p); p.tasse.visible = false;
  const m = p.mission;
  p.presse = Boolean(m); // on se presse pour rejoindre sa mission
  if (m) { p.missionCle = m.cle; allerA(p, 'terrain', m.pos, m.regard, () => { p.etat = 'collabore'; p.portable.visible = p.pouf.visible = true; }, lieuTerrain(m.pos)); }
  else { p.missionCle = null; allerA(p, 'poste', p.place.pos, p.place.regard, () => { p.etat = 'poste'; }); }
}
// Range les agents en cercles : une mission (des tâches lancées ensemble) = un coin du terrain.
function organiserCercles(agentsEtat) {
  const groupes = new Map();
  for (const [id, w] of Object.entries(agentsEtat)) { if (!gens.has(id)) continue; const g = w.groupe ?? w.tache; if (!groupes.has(g)) groupes.set(g, []); groupes.get(g).push(id); }
  for (const g of [...cercles.keys()]) if (!groupes.has(g)) cercles.delete(g);
  const pris = new Set([...cercles.values()].map((c) => c.coin));
  for (const [g, ids] of groupes) {
    if (!cercles.has(g)) { const coin = COINS.find((c) => !pris.has(c)); if (!coin) continue; pris.add(coin); cercles.set(g, { coin, membres: [] }); }
    const c = cercles.get(g); c.membres = ids.sort();
  }
  const maintenant = performance.now() / 1000;
  for (const p of gens.values()) {
    const w = agentsEtat[p.id], c = w && cercles.get(w.groupe ?? w.tache);
    if (c) {
      const n = c.membres.length, k = c.membres.indexOf(p.id), r = n === 1 ? 0 : Math.max(1.7, (n * 1.3) / (Math.PI * 2));
      const a = (k / n) * Math.PI * 2, pos = c.coin.clone().add(new THREE.Vector3(Math.sin(a) * r, 0, Math.cos(a) * r));
      p.mission = { cle: `${w.groupe}:${k}:${n}`, pos, regard: n === 1 ? angleVers(pos, CENTRE) : angleVers(pos, c.coin) };
    } else p.mission = null;
    if (p.enReunion || maintenant < (p.finiJusqua ?? 0)) continue;
    const cle = p.mission?.cle ?? null;
    if (cle !== p.missionCle && ['poste', 'collabore', 'arrive'].includes(p.etat)) rentrer(p);
    else if (cle !== p.missionCle && p.etat === 'marche' && p.ou !== 'buvette') rentrer(p);
  }
}
function allerBuvette(p, duree) {
  const siege = lieux.buvette.sieges.find((s) => s.libre); if (!siege) return false;
  siege.libre = false; p.siege = siege; p.presse = false;
  allerA(p, 'buvette', siege.pos, siege.regard, () => { p.etat = 'pause'; p.tasse.visible = true; p.pauseFin = performance.now() / 1000 + duree; });
  if (p.travail) direBulle(p, 'Petite pause café, je reviens', 4);
  return true;
}
function allerReunion(p) {
  if (p.enReunion) return;
  const libres = lieux.reunion.sieges.filter((s) => s.libre);
  const siege = libres.find((s) => !s.debout) ?? libres[0]; if (!siege) return;
  libererSiege(p); p.tasse.visible = false; siege.libre = false; p.siege = siege; p.enReunion = true; p.missionCle = undefined;
  p.presse = true; allerA(p, 'reunion', siege.pos, siege.regard, () => { p.etat = 'debout'; }, lieuTerrain(siege.pos));
}
function quitterReunion(p) { if (!p.enReunion) return; p.enReunion = false; rentrer(p); }

const tmp = new THREE.Vector3();
function animer(p, t, dt) {
  const g = p.g;
  if (p.etat === 'marche') {
    const cible = p.chemin[0];
    if (!cible) { p.etat = 'arrive'; g.rotation.y = p.regardFinal; p.ensuite?.(); }
    else {
      tmp.subVectors(cible, g.position); tmp.y = 0; const dist = tmp.length(), v = (p.presse ? 10 : 6) * dt;
      if (dist <= v || doux.matches) { g.position.set(cible.x, 0, cible.z); p.chemin.shift(); }
      else { g.position.addScaledVector(tmp.normalize(), v); g.rotation.y = Math.atan2(tmp.x, tmp.z); }
      const s = Math.sin(t * 10 + p.phase);
      p.brasG.rotation.x = s * 0.7; p.brasD.rotation.x = -s * 0.7; g.position.y = Math.abs(s) * 0.12;
    }
    return;
  }
  g.position.y = 0;
  if (p.etat === 'assis' || p.etat === 'collabore') g.position.y = -0.3; // assis sur son pouf
  const travaille = p.travail?.etat === 'en jeu' && (p.etat === 'poste' || p.etat === 'collabore');
  if (travaille && !doux.matches) { // il tape au clavier
    p.brasG.rotation.x = -1.1 + Math.sin(t * 18 + p.phase) * 0.15; p.brasD.rotation.x = -1.1 + Math.sin(t * 18 + p.phase + 1.5) * 0.15;
    p.tete.position.y = 1.75 + Math.sin(t * 3 + p.phase) * 0.02;
  } else if (p.etat === 'pause') {
    p.brasD.rotation.x = -0.9 + (Math.sin(t * 0.8 + p.phase) > 0.85 ? -0.8 : 0); p.brasG.rotation.x = 0;
    p.tasse.position.set(0.48, 1.45 - 0.7 * Math.cos(p.brasD.rotation.x), 0.7 * Math.sin(-p.brasD.rotation.x));
  } else if (p.etat === 'assis' || p.etat === 'debout') {
    const parle = reunionEnCours && Math.floor(t / 3 + p.phase) % gens.size === 0;
    p.brasG.rotation.x = 0; p.brasD.rotation.x = parle && !doux.matches ? -0.6 + Math.sin(t * 6) * 0.3 : 0;
  } else { p.brasG.rotation.x = p.brasD.rotation.x = 0; }
  if (p.place?.ecran) p.place.ecran.material.emissiveIntensity = travaille && p.etat === 'poste' ? 0.9 + Math.sin(t * 5 + p.phase) * 0.1 : 0.12;
  if (p.portable.visible) p.ecranPortable.material.emissiveIntensity = travaille ? 0.8 + Math.sin(t * 5 + p.phase) * 0.15 : 0.1;
}
// La vie du campus : des pauses, des allées et venues
function vivre(maintenant) {
  if (doux.matches) return;
  for (const p of gens.values()) {
    if (p.enReunion) continue;
    if (p.etat === 'pause' && maintenant > p.pauseFin) { rentrer(p); continue; }
    if ((p.etat === 'poste' || p.etat === 'arrive' || p.etat === 'collabore') && maintenant > p.prochaineIdee) {
      p.prochaineIdee = maintenant + (p.travail ? hasard(120, 300) : hasard(45, 160));
      const auBar = [...gens.values()].filter((x) => x.ou === 'buvette').length;
      if (auBar < 4 && Math.random() < (p.travail ? 0.25 : 0.45)) allerBuvette(p, p.travail ? hasard(8, 16) : hasard(15, 35));
    }
  }
}

// ---------- Construction du campus ----------
let EQUIPE = null;
const ORDRE = ['management', 'dev', 'web', 'integration', 'tests', 'infra', 'buvette', 'data', 'audit', 'recherche', 'marketing', 'social', 'support'];
async function construire() {
  EQUIPE = await appel('/api/equipe');
  const ids = [...ORDRE.filter((x) => x === 'buvette' || EQUIPE.departements.some((d) => d.id === x)),
    ...EQUIPE.departements.map((d) => d.id).filter((x) => !ORDRE.includes(x))];
  rondCentral();
  ids.forEach((id, i) => {
    if (id === 'buvette') buvette(i, ids.length);
    else { const dep = EQUIPE.departements.find((d) => d.id === id); bureauEquipe(dep, EQUIPE.agents.filter((a) => a.departement === id), i, ids.length); }
  });
  for (const a of EQUIPE.agents) {
    const dep = EQUIPE.departements.find((d) => d.id === a.departement);
    const p = personne(a, dep);
    p.place = lieux[dep.id].places.find((x) => x.agent === a.id);
    p.g.position.copy(p.place.pos); p.g.rotation.y = p.place.regard;
  }
  remplirCibles(); remplirOrga(); remplirParticipants();
}

// ---------- Vue d'en haut, promenade, caméra ----------
let modeMarche = false, pauseMarche = false, ouvertureParE = false, volVers = null;
const touches = new Set();
function voler(cible, distance = 26) {
  if (modeMarche) return;
  const dir = new THREE.Vector3().subVectors(cam.position, orbite.target).normalize();
  volVers = { cible: cible.clone(), cam: cible.clone().addScaledVector(dir, distance).setY(Math.max(cible.y + distance * 0.6, 10)) };
}
function descendre() {
  modeMarche = true; orbite.enabled = false; volVers = null;
  cam.position.set(0, 1.7, 30); cam.lookAt(0, 1.7, 60);
  fermerTout(); $('aide').hidden = true; $('infoMarche').hidden = false; $('bMarcher').textContent = "Vue d'en haut";
  marche.lock();
}
function remonter() {
  modeMarche = false; pauseMarche = false; if (marche.isLocked) marche.unlock();
  orbite.enabled = true; cam.position.copy(VUE_HAUTE); orbite.target.set(0, 0, 0); orbite.update();
  $('aide').hidden = false; $('infoMarche').hidden = true; $('viseur').hidden = true; $('proche').hidden = true; $('bMarcher').textContent = 'Se promener';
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
addEventListener('keydown', (e) => {
  if (e.target.closest?.('textarea, input, select')) return;
  if (modeMarche && pauseMarche && e.key === 'Escape') { remonter(); return; }
  if (!modeMarche || !marche.isLocked) return;
  touches.add(e.code);
  if (e.code === 'KeyE' && proche) { ouvertureParE = true; marche.unlock(); ouvrirAgent(proche); }
});
addEventListener('keyup', (e) => touches.delete(e.code));
let proche = null;
const devant = new THREE.Vector3();
function deplacer(dt) {
  const v = (touches.has('ShiftLeft') || touches.has('ShiftRight') ? 9 : 4.5) * dt;
  const av = (touches.has('KeyW') || touches.has('ArrowUp') ? 1 : 0) - (touches.has('KeyS') || touches.has('ArrowDown') ? 1 : 0);
  const dr = (touches.has('KeyD') || touches.has('ArrowRight') ? 1 : 0) - (touches.has('KeyA') || touches.has('ArrowLeft') ? 1 : 0);
  // KeyW / KeyA suivent la position physique des touches : Z et Q sur un clavier AZERTY.
  if (av) { const avant = cam.position.clone(); marche.moveForward(av * v); if (bloque(cam.position)) cam.position.copy(avant); }
  if (dr) { const avant = cam.position.clone(); marche.moveRight(dr * v); if (bloque(cam.position)) cam.position.copy(avant); }
  cam.position.y = 1.7;
  cam.getWorldDirection(devant); proche = null; let meilleur = 4;
  for (const [id, p] of gens) {
    const dx = p.g.position.x - cam.position.x, dz = p.g.position.z - cam.position.z, dist = Math.hypot(dx, dz);
    if (dist < meilleur && (dx * devant.x + dz * devant.z) / dist > 0.5) { meilleur = dist; proche = id; }
  }
  const el2 = $('proche');
  if (proche) { el2.hidden = false; el2.textContent = `E : parler à ${gens.get(proche).a.nom}`; } else el2.hidden = true;
}
const rayon = new THREE.Raycaster(), souris = new THREE.Vector2();
let depart = null;
const viser = (e) => { souris.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); rayon.setFromCamera(souris, cam); return rayon.intersectObjects(maillesCliquables)[0]; };
R.domElement.addEventListener('pointerdown', (e) => { depart = [e.clientX, e.clientY]; volVers = null; });
R.domElement.addEventListener('pointermove', (e) => { if (!modeMarche) R.domElement.style.cursor = viser(e) ? 'pointer' : 'grab'; });
R.domElement.addEventListener('pointerup', (e) => {
  if (modeMarche || !depart || Math.hypot(e.clientX - depart[0], e.clientY - depart[1]) > 5) return;
  const touche = viser(e);
  if (touche) { const id = touche.object.userData.agent, w = etat.agents?.[id]; ouvrirAgent(id); voler(gens.get(id).g.position, 24); if (w && touche.object === gens.get(id).barre) ouvrirJournal(w.tache); }
});

// ---------- Volets ----------
const VOLETS = ['panneau', 'bureau', 'reunion', 'orga'];
// Quand un volet est ouvert, on décale la vue pour que ce qu'on regarde reste visible à gauche.
function cadrer() {
  const v = VOLETS.find((id) => !$(id).hidden), l = v ? $(v).offsetWidth : 0;
  document.body.classList.toggle('avecVolet', Boolean(l)); document.body.style.setProperty('--volet', `${l}px`);
  if (l && innerWidth - l > 360) cam.setViewOffset(innerWidth, innerHeight, l / 2, 0, innerWidth, innerHeight); else cam.clearViewOffset();
}
function fermerTout() { for (const id of VOLETS) $(id).hidden = true; agentOuvert = null; cadrer(); }
function ouvrirVolet(id) { fermerTout(); $(id).hidden = false; cadrer(); }
document.querySelectorAll('.fermerVolet').forEach((b) => b.addEventListener('click', () => { fermerTout(); if (modeMarche && pauseMarche) marche.lock(); }));
addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || modeMarche) return;
  if (!$('journal').hidden) { $('journal').hidden = true; journalOuvert = null; } else fermerTout();
});
function onglets(paires, actif) {
  for (const [bouton, vue] of paires) { $(bouton).setAttribute('aria-selected', bouton === actif); $(vue).hidden = bouton !== actif; }
}

// Fiche d'une personne
let agentOuvert = null;
const fils = new Map();
function ouvrirAgent(id) {
  const a = EQUIPE.agents.find((x) => x.id === id); if (!a) return;
  const dep = EQUIPE.departements.find((d) => d.id === a.departement);
  ouvrirVolet('panneau'); agentOuvert = a;
  $('panneau').style.setProperty('--accent', dep.couleur);
  $('pDept').textContent = `Équipe ${dep.nom} · ${dep.role}`;
  $('pNom').textContent = a.nom; $('pPoste').textContent = a.poste; $('pMission').textContent = a.mission;
  $('pSkills').replaceChildren(...a.skills.map((s) => el('span', { class: 'puce' }, s)));
  $('pOutils').textContent = `Profil « ${a.profil.id} » : ${a.profil.description} Outils autorisés : ${a.profil.autorises.join(', ')}. Interdits : ${a.profil.interdits.join(', ')}. Dépôts lus : ${a.depots.map((d) => d.id + (d.branche ? '' : ' (chemin à renseigner dans config.json)')).join(', ') || 'aucun'}. Connecteurs : ${a.connecteurs.length ? a.connecteurs.join(', ') : 'aucun'}.`;
  $('nTache').textContent = `Claude Code travaille seul dans agents/${a.id}/, avec ses outils, ses skills et un plafond de ${etat.plafondTache ?? 2} $. Rien n'est poussé ni envoyé.`;
  majEnCours(); afficherFil(); chargerTaches(); onglets([['oDiscuter', 'vDiscuter'], ['oTache', 'vTache']], 'oDiscuter');
}
function majEnCours() {
  if (!agentOuvert) return;
  const w = etat.agents?.[agentOuvert.id], p = gens.get(agentOuvert.id);
  if (!w) { $('pEnCours').replaceChildren(); return; }
  $('pEnCours').replaceChildren(el('div', { class: 'encours' },
    el('strong', {}, `${w.etat === 'en attente' ? 'Sur le banc' : 'Au travail'} · ${pourcent(w.progression)}`), el('div', { class: 'barre' }, el('i', { style: `width:${Math.round(w.progression * 100)}%` })),
    `${w.action || ''}${p?.etat === 'pause' ? ' · en pause café, la tâche continue' : ''}`, el('br'), el('small', {}, w.consigne),
    el('div', { class: 'boutons' }, el('button', { type: 'button', onclick: () => ouvrirJournal(w.tache) }, 'Voir son écran'))));
}
$('oDiscuter').addEventListener('click', () => onglets([['oDiscuter', 'vDiscuter'], ['oTache', 'vTache']], 'oDiscuter'));
$('oTache').addEventListener('click', () => onglets([['oDiscuter', 'vDiscuter'], ['oTache', 'vTache']], 'oTache'));
function afficherFil() {
  const fil = fils.get(agentOuvert.id) ?? [];
  $('fil').replaceChildren(...fil.map((m) => el('div', { class: `msg ${m.de}` }, m.texte)));
}
async function discuter(id, texte, bouton) {
  const a = EQUIPE.agents.find((x) => x.id === id), p = gens.get(id);
  const fil = fils.get(id) ?? []; fils.set(id, fil);
  const historique = fil.filter((m) => m.de !== 'erreur').slice(-10);
  fil.push({ de: 'aba', texte }); if (agentOuvert?.id === id) afficherFil();
  if (bouton) { bouton.disabled = true; bouton.dataset.t = bouton.textContent; bouton.textContent = 'Réfléchit…'; }
  direBulle(p, 'Je réfléchis…', 60);
  try { const r = await appel('/api/discuter', { agent: id, message: texte, historique }); fil.push({ de: 'agent', texte: r.texte }); direBulle(p, r.texte.replace(/\s+/g, ' '), 8); }
  catch (err) { fil.push({ de: 'erreur', texte: err.message }); direBulle(p, 'Pas de réponse', 4); }
  if (bouton) { bouton.disabled = false; bouton.textContent = bouton.dataset.t; }
  if (agentOuvert?.id === a.id) afficherFil();
  rafraichir();
}
$('fDiscuter').addEventListener('submit', (e) => {
  e.preventDefault(); const texte = $('tMessage').value.trim(); if (!texte) return;
  $('tMessage').value = ''; discuter(agentOuvert.id, texte, e.submitter);
});
$('fTache').addEventListener('submit', async (e) => {
  e.preventDefault(); const consigne = $('tConsigne').value.trim(); if (!consigne) return;
  try { await appel('/api/taches', { agent: agentOuvert.id, consigne }); $('tConsigne').value = ''; direBulle(gens.get(agentOuvert.id), 'Reçu, je m\'y mets', 4); }
  catch (err) { $('listeTaches').prepend(el('li', { class: 'tache' }, el('p', { class: 'res' }, err.message))); }
  chargerTaches(); rafraichir();
});

const ETATS = { 'en jeu': ['AU TRAVAIL', 'jeu'], 'en attente': ['EN ATTENTE', ''], 'terminée': ['TERMINÉ', 'ok'], 'échec': ['ÉCHEC', 'ko'], 'arrêtée': ['ARRÊTÉ', 'ko'], 'interrompue': ['INTERROMPU', 'ko'], 'refusée': ['REFUSÉ', 'ko'] };
const nomDe = (id) => EQUIPE.agents.find((a) => a.id === id)?.nom ?? id;
function vueTache(t, avecNom = false) {
  const [mot, cls] = ETATS[t.etat] ?? [t.etat, ''];
  const boutons = el('div', { class: 'boutons' }, el('button', { type: 'button', onclick: () => ouvrirJournal(t.id) }, 'Écran et journal'));
  if (t.etat === 'en jeu' || t.etat === 'en attente') boutons.append(el('button', { type: 'button', onclick: async () => { await appel(`/api/taches/${t.id}/arreter`, {}); chargerTaches(); chargerToutes(); rafraichir(); } }, 'Arrêter'));
  return el('li', { class: 'tache' },
    el('div', { class: 'tete' }, el('span', { class: `etat tampon ${cls}` }, mot), el('span', {}, `${heure(t.creee)} · ${dollars(t.cout)}`)),
    t.etat === 'en jeu' ? el('div', { class: 'barre' }, el('i', { style: `width:${Math.round(t.progression * 100)}%` })) : null,
    el('p', {}, avecNom ? `${nomDe(t.agent)} · ${t.consigne}` : t.consigne),
    t.etat === 'en jeu' && t.action ? el('p', { class: 'res' }, `${pourcent(t.progression)} · ${t.action}`) : null,
    t.resultat ? el('p', { class: 'res' }, t.resultat) : null,
    boutons);
}
async function chargerTaches() {
  if (!agentOuvert) return;
  const id = agentOuvert.id, liste = await appel(`/api/taches?agent=${encodeURIComponent(id)}`).catch(() => []);
  if (agentOuvert?.id !== id) return;
  $('listeTaches').replaceChildren(...(liste.length ? liste.map((t) => vueTache(t)) : [el('li', { class: 'note' }, 'Aucune tâche pour l\'instant.')]));
}
async function chargerToutes() {
  const liste = await appel('/api/taches').catch(() => []);
  $('toutesTaches').replaceChildren(...(liste.length ? liste.slice(0, 30).map((t) => vueTache(t, true)) : [el('li', { class: 'note' }, 'Aucune tâche pour l\'instant.')]));
}
// ---------- L'écran de l'agent : ce qu'il fait, étape par étape ----------
let journalOuvert = null, etapeChoisie = null, signatureJournal = '', derniereTache = null;
async function ouvrirJournal(id) {
  journalOuvert = id; etapeChoisie = null; signatureJournal = ''; $('jSuivre').checked = true;
  $('journal').hidden = false; await majJournal(); $('fermerJournal').focus();
}
const minute = (iso) => (iso ? new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : '');
const TYPES = { Read: 'lit', Grep: 'cherche', Glob: 'cherche', Edit: 'modifie', MultiEdit: 'modifie', Write: 'ecrit', Bash: 'lance', WebSearch: 'web', WebFetch: 'web', Skill: 'skill' };
const titreEtape = (l) => (l.quoi === 'outil' ? (l.texte ? decrire(l) : l.outil) : l.quoi === 'texte' ? 'Réfléchit' : l.quoi === 'refus' ? 'Refusé' : l.quoi);
function decrire(l) {
  const f = l.fichier ? l.fichier.split(/[\\/]/).pop() : '';
  switch (l.outil) {
    case 'Read': return `Lit ${f}`; case 'Write': return `Écrit ${f}`; case 'Edit': case 'MultiEdit': return `Modifie ${f}`;
    case 'Bash': return `Lance ${(l.commande ?? '').slice(0, 40)}`; case 'Grep': return `Cherche « ${(l.motif ?? '').slice(0, 24)} »`;
    case 'Glob': return 'Parcourt les dossiers'; case 'WebSearch': return `Web : ${(l.motif ?? '').slice(0, 30)}`; case 'WebFetch': return 'Lit une page web';
    case 'Skill': return 'Ouvre un skill';
    default: return (l.texte ?? l.outil ?? '').slice(0, 50);
  }
}
const bloc = (classe, texte) => el('pre', { class: classe }, texte);
function lignesDiff(texte, signe, classe) { return (texte ?? '').split('\n').map((x) => el('span', { class: classe }, `${signe} ${x}\n`)); }
function ecranEtape(l, t) {
  if (!l) {
    if (t.etat === 'en attente') return [el('p', { class: 'note' }, 'Sur le banc : la tâche attend une place libre.')];
    return [el('p', { class: 'note' }, 'Rien pour l\'instant. L\'écran s\'allume à sa première action.')];
  }
  const sortie = l.sortie ? [el('h3', {}, l.refuse ? 'Refusé' : 'Résultat'), bloc(l.refuse ? 'terminal ko' : 'terminal', l.sortie)] : [];
  if (l.quoi === 'texte') return [el('h3', {}, 'Ce qu\'il se dit'), el('p', { class: 'pensee' }, l.texte)];
  if (l.quoi === 'refus') return [el('h3', {}, 'Refusé'), bloc('terminal ko', l.texte)];
  const tete = [el('h3', {}, decrire(l)), ...(l.fichier ? [el('p', { class: 'chemin' }, l.fichier)] : [])];
  switch (l.outil) {
    case 'Edit': case 'MultiEdit':
      return [...tete, el('pre', { class: 'diff' }, ...lignesDiff(l.ancien, '−', 'moins'), ...lignesDiff(l.nouveau, '+', 'plus')), ...(l.refuse ? sortie : [])];
    case 'Write': return [...tete, el('pre', { class: 'diff' }, ...lignesDiff(l.nouveau, '+', 'plus')), ...(l.refuse ? sortie : [])];
    case 'Bash': return [...tete, el('pre', { class: 'terminal' }, `$ ${l.commande ?? ''}\n\n${l.sortie ?? '…'}`)];
    case 'Grep': case 'Glob': case 'WebSearch': return [...tete, ...(l.motif ? [el('p', { class: 'chemin' }, l.motif)] : []), ...sortie];
    case 'WebFetch': return [...tete, ...(l.lien ? [el('p', { class: 'chemin' }, l.lien)] : []), ...sortie];
    default: return [...tete, ...(l.fichier || !l.texte ? [] : [bloc('terminal', l.texte)]), ...sortie];
  }
}
async function majJournal() {
  if (!journalOuvert) return;
  const t = await appel(`/api/taches/${journalOuvert}`).catch(() => null); if (!t) return;
  derniereTache = t;
  const [etiquette] = ETATS[t.etat] ?? [t.etat];
  $('jTitre').textContent = `L'écran de ${nomDe(t.agent)}`;
  $('jEtat').replaceChildren(el('div', { class: 'encours' },
    el('strong', {}, `${etiquette} · ${pourcent(t.progression)} · ${t.actions ?? 0} actions · ${dollars(t.cout)}`),
    el('div', { class: 'barre' }, el('i', { style: `width:${Math.round(t.progression * 100)}%` })),
    t.action || '', el('br'), el('small', {}, t.consigne)));
  const etapes = (t.journal ?? []).filter((l) => l.quoi !== 'sortie');
  const signature = `${etapes.length}:${etapes.at(-1)?.sortie?.length ?? 0}:${t.etat}:${etapeChoisie}`;
  if (signature === signatureJournal) return; signatureJournal = signature;
  const suivre = $('jSuivre').checked, i = suivre || etapeChoisie === null || etapeChoisie >= etapes.length ? etapes.length - 1 : etapeChoisie;
  $('jEtapes').replaceChildren(...etapes.map((l, k) => el('li', {},
    el('button', { type: 'button', class: `${TYPES[l.outil] ?? l.quoi}${k === i ? ' choisie' : ''}`, onclick: () => { etapeChoisie = k; $('jSuivre').checked = false; signatureJournal = ''; majJournal(); } },
      el('small', {}, minute(l.heure)), ' ', titreEtape(l)))));
  if (suivre) $('jEtapes').lastElementChild?.scrollIntoView({ block: 'nearest' });
  $('jEcran').replaceChildren(...ecranEtape(etapes[i], t));
  $('jRendu').hidden = !t.resultat; $('jRenduTexte').replaceChildren(...markdown(t.resultat ?? ''));
}
$('jSuivre').addEventListener('change', () => { signatureJournal = ''; if ($('jSuivre').checked) etapeChoisie = null; majJournal(); });
$('fermerJournal').addEventListener('click', () => { $('journal').hidden = true; journalOuvert = null; });

// Donner une tâche
function propositions(liste, conteneur, prefixe) {
  conteneur.replaceChildren(...liste.map((t, i) => {
    const choix = el('select', { id: `${prefixe}A${i}`, 'aria-label': 'Personne' }, ...EQUIPE.agents.map((a) => el('option', { value: a.id }, `${a.nom} · ${a.poste}`)));
    choix.value = t.agent;
    const texte = el('textarea', { id: `${prefixe}C${i}`, rows: '3', 'aria-label': 'Consigne' }); texte.value = t.consigne;
    return el('li', {}, el('input', { type: 'checkbox', id: `${prefixe}K${i}`, checked: true, 'aria-label': 'Lancer cette tâche' }), el('div', { class: 'champs' }, choix, texte));
  }));
}
async function lancerPropositions(conteneur, prefixe, message) {
  let n = 0; const groupe = crypto.randomUUID(); // les tâches lancées ensemble forment un cercle sur le terrain
  for (const [i, li] of [...conteneur.children].entries()) {
    if (!$(`${prefixe}K${i}`)?.checked) continue;
    const agent = $(`${prefixe}A${i}`).value, consigne = $(`${prefixe}C${i}`).value.trim(); if (!consigne) continue;
    try { await appel('/api/taches', { agent, consigne, groupe }); li.hidden = true; $(`${prefixe}K${i}`).checked = false; n++; direBulle(gens.get(agent), 'Reçu, je m\'y mets', 4); }
    catch (err) { message.textContent = err.message; break; }
  }
  if (n) message.textContent = `${n} tâche${n > 1 ? 's' : ''} lancée${n > 1 ? 's' : ''}. Regarde-les s'installer en cercle sur le terrain.`;
  chargerToutes(); rafraichir();
}
$('bBureau').addEventListener('click', () => ouvrirBureau());
function ouvrirBureau() { ouvrirVolet('bureau'); chargerToutes(); }
$('oRepartir').addEventListener('click', () => onglets([['oRepartir', 'vRepartir'], ['oDirect', 'vDirect']], 'oRepartir'));
$('oDirect').addEventListener('click', () => onglets([['oRepartir', 'vRepartir'], ['oDirect', 'vDirect']], 'oDirect'));
async function repartir(objectif, bouton) {
  const rep = gens.get(EQUIPE.repartiteur);
  ouvrirBureau(); onglets([['oRepartir', 'vRepartir'], ['oDirect', 'vDirect']], 'oRepartir');
  $('tObjectif').value = objectif; $('planMessage').textContent = `${rep.a.nom} prépare le plan…`; $('fPlan').hidden = true;
  if (bouton) bouton.disabled = true; direBulle(rep, 'Je prépare la répartition…', 90);
  try {
    const r = await appel('/api/repartir', { objectif });
    $('planMessage').textContent = r.message || (r.taches.length ? '' : `${rep.a.nom} ne propose aucune tâche.`);
    propositions(r.taches, $('plan'), 'p'); $('fPlan').hidden = !r.taches.length;
    direBulle(rep, r.taches.length ? `Plan prêt : ${r.taches.length} tâches` : 'Rien à répartir', 6);
  } catch (err) { $('planMessage').textContent = err.message; direBulle(rep, 'Pas de plan', 4); }
  if (bouton) bouton.disabled = false; rafraichir();
}
$('fRepartir').addEventListener('submit', (e) => { e.preventDefault(); const o = $('tObjectif').value.trim(); if (o) repartir(o, e.submitter); });
$('fPlan').addEventListener('submit', (e) => { e.preventDefault(); lancerPropositions($('plan'), 'p', $('planMessage')); });
$('fDirect').addEventListener('submit', async (e) => {
  e.preventDefault(); const consigne = $('tDirect').value.trim(); if (!consigne) return;
  try { await appel('/api/taches', { agent: $('sAgent').value, consigne }); $('tDirect').value = ''; direBulle(gens.get($('sAgent').value), 'Reçu, je m\'y mets', 4); }
  catch (err) { $('toutesTaches').prepend(el('li', { class: 'tache' }, el('p', { class: 'res' }, err.message))); }
  chargerToutes(); rafraichir();
});

// Organigramme
function remplirOrga() {
  $('contenuOrga').replaceChildren(...EQUIPE.departements.map((d) => el('section', { class: 'equipeO', style: `--accent:${d.couleur}` },
    el('h3', { style: `color:${d.couleur}` }, d.nom), el('p', { class: 'role' }, d.role),
    ...EQUIPE.agents.filter((a) => a.departement === d.id).map((a) => el('div', { class: 'membre' },
      el('div', {}, el('strong', {}, a.nom), ' · ', a.poste, el('br'), el('small', {}, a.mission)),
      el('button', { type: 'button', onclick: () => { ouvrirAgent(a.id); voler(gens.get(a.id).g.position, 24); } }, 'Ouvrir'),
      el('div', { class: 'puces' }, ...a.skills.map((s) => el('span', { class: 'puce' }, s))))))));
  $('nRepartir').textContent = `Donne un objectif : ${nomDe(EQUIPE.repartiteur)}, la cheffe de projet, propose une tâche pour chaque personne concernée. Tu coches, tu corriges, puis tu lances. Plafond : 0,25 $ pour le plan, puis 2 $ par tâche.`;
  $('sAgent').replaceChildren(...EQUIPE.agents.map((a) => el('option', { value: a.id }, `${a.nom} · ${a.poste}`)));
}
$('bOrga').addEventListener('click', () => ouvrirVolet('orga'));

// ---------- Réunion ----------
let reunionEnCours = false, reunionAffichee = null, attendreCR = false;
const invites = new Set();
function remplirParticipants() {
  const raccourcis = [['Le management', () => EQUIPE.agents.filter((a) => a.departement === 'management').map((a) => a.id)],
    ['Tout le monde', () => EQUIPE.agents.map((a) => a.id)], ['Personne', () => []]];
  $('rRaccourcis').replaceChildren(...raccourcis.map(([t, f]) => el('button', { type: 'button', onclick: () => inviter(f(), true) }, t)));
  $('rParticipants').replaceChildren(...EQUIPE.departements.map((d) => el('div', { class: 'equipeR' },
    el('strong', { style: `color:${d.couleur}` }, d.nom), el('br'),
    ...EQUIPE.agents.filter((a) => a.departement === d.id).map((a) => el('label', {},
      el('input', { type: 'checkbox', id: `inv-${a.id}`, onchange: (e) => inviter([a.id], false, e.target.checked) }), a.nom)))));
}
function inviter(ids, remplacer, oui = true) {
  if (reunionEnCours && remplacer) return;
  const cible = remplacer ? new Set(ids) : new Set([...invites].filter((x) => !(ids.includes(x) && !oui)).concat(oui ? ids : []));
  for (const id of [...invites]) if (!cible.has(id)) { invites.delete(id); quitterReunion(gens.get(id)); }
  for (const id of cible) if (!invites.has(id)) { invites.add(id); allerReunion(gens.get(id)); }
  for (const a of EQUIPE.agents) { const c = $(`inv-${a.id}`); if (c) c.checked = invites.has(a.id); }
  $('bCommencer').disabled = reunionEnCours || !invites.size;
}
$('bReunion').addEventListener('click', () => {
  ouvrirVolet('reunion'); chargerReunions();
  if (!invites.size && !reunionEnCours) inviter(EQUIPE.agents.filter((a) => a.departement === 'management').map((a) => a.id), true);
  voler(CENTRE, 34);
});
$('bVoirSalle').addEventListener('click', () => voler(CENTRE, 28));
$('bLever').addEventListener('click', () => { if (!reunionEnCours) inviter([], true); });
$('fReunion').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    await appel('/api/reunions', { sujet: $('tSujet').value.trim(), participants: [...invites] });
    $('tSujet').value = ''; attendreCR = true; reunionAffichee = null; $('fProposees').hidden = true;
    $('compteRendu').replaceChildren(el('p', {}, 'La réunion commence. Le compte rendu arrive dans une à deux minutes…'));
  } catch (err) { $('compteRendu').replaceChildren(el('p', {}, err.message)); }
  rafraichir(); chargerReunions();
});
async function chargerReunions() {
  const liste = await appel('/api/reunions').catch(() => []);
  const enCours = liste.find((r) => r.etat === 'en cours');
  $('rEtat').textContent = enCours ? `Réunion en cours avec ${enCours.participants.map(nomDe).join(', ')}.` : 'Coche les participants : ils viennent tout de suite en cercle au rond central. Décoche pour les renvoyer à leur poste.';
  if (enCours) $('compteRendu').replaceChildren(el('p', {}, 'Tour de table en cours. Le compte rendu arrive dans une à deux minutes…'));
  else if (attendreCR || !reunionAffichee) { attendreCR = false; if (liste[0]) afficherReunion(liste[0]); }
  $('anciennes').replaceChildren(...liste.filter((r) => r.etat !== 'en cours').map((r) => el('li', {},
    el('button', { type: 'button', onclick: () => afficherReunion(r) }, `${heure(r.debut)} · ${r.etat} · ${dollars(r.cout)} · ${(r.participants ?? []).length} participants${r.sujet ? ` · ${r.sujet.slice(0, 50)}` : ''}`))));
}
function afficherReunion(r) {
  reunionAffichee = r.id; $('compteRendu').replaceChildren(...markdown(r.compteRendu || ''));
  const t = r.tachesProposees ?? [];
  propositions(t, $('proposees'), 'r'); $('fProposees').hidden = !t.length;
}
$('fProposees').addEventListener('submit', (e) => { e.preventDefault(); lancerPropositions($('proposees'), 'r', $('rEtat')); });
// Markdown simple, construit en éléments (jamais en HTML brut).
function markdown(texte) {
  const sortie = []; let liste = null;
  const enligne = (t) => { const f = document.createDocumentFragment(); t.split(/(\*\*[^*]+\*\*)/).forEach((m) => f.append(/^\*\*.+\*\*$/.test(m) ? el('strong', {}, m.slice(2, -2)) : m)); return f; };
  for (const ligne of texte.split(/\r?\n/)) {
    const l = ligne.trim(), puce = l.match(/^[-*•]\s+(.*)/), num = l.match(/^\d+[.)]\s+(.*)/);
    if (puce || num) {
      const type = puce ? 'ul' : 'ol';
      if (!liste || liste.tagName.toLowerCase() !== type) { liste = el(type); sortie.push(liste); }
      liste.append(el('li', {}, enligne((puce || num)[1]))); continue;
    }
    liste = null; if (!l) continue;
    const h = l.match(/^(#{1,3})\s+(.*)/);
    sortie.push(h ? el(h[1].length === 1 ? 'h1' : 'h2', {}, enligne(h[2])) : el('p', {}, enligne(l)));
  }
  return sortie;
}

// ---------- Barre de commande : écrire ou dicter au QG ----------
function remplirCibles() {
  const rep = EQUIPE.agents.find((a) => a.id === EQUIPE.repartiteur);
  $('cCible').replaceChildren(el('option', { value: '' }, `${rep.nom} répartit l'objectif`),
    ...EQUIPE.departements.map((d) => el('optgroup', { label: d.nom }, ...EQUIPE.agents.filter((a) => a.departement === d.id).map((a) => el('option', { value: a.id }, `Parler à ${a.nom}`)))));
}
$('commande').addEventListener('submit', (e) => {
  e.preventDefault();
  let texte = $('cTexte').value.trim(); if (!texte) return;
  let cible = $('cCible').value;
  const arobase = texte.match(/^@([\p{L}-]+)\s+(.+)/u);
  if (arobase) {
    const a = EQUIPE.agents.find((x) => x.nom.toLowerCase() === arobase[1].toLowerCase() || x.id === arobase[1].toLowerCase());
    if (a) { cible = a.id; texte = arobase[2]; }
  }
  $('cTexte').value = '';
  if (!cible) { repartir(texte, e.submitter); return; }
  ouvrirAgent(cible); voler(gens.get(cible).g.position, 24); discuter(cible, texte, e.submitter);
});
{
  const Reco = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (Reco) {
    const b = $('cMicro'); b.hidden = false; let reco = null;
    b.addEventListener('click', () => {
      if (reco) { reco.stop(); return; }
      reco = new Reco(); reco.lang = 'fr-FR'; reco.interimResults = true; reco.continuous = false;
      const base = $('cTexte').value ? `${$('cTexte').value} ` : '';
      reco.onresult = (ev) => { $('cTexte').value = base + [...ev.results].map((r) => r[0].transcript).join(''); };
      reco.onend = () => { reco = null; b.setAttribute('aria-pressed', 'false'); b.textContent = 'Micro'; $('cTexte').focus(); };
      reco.onerror = (ev) => { $('aide').textContent = `Micro indisponible (${ev.error}). Tu peux écrire ton message.`; };
      reco.start(); b.setAttribute('aria-pressed', 'true'); b.textContent = 'Stop';
    });
  }
}

// ---------- État en direct ----------
let etat = {};
const vusTermines = new Set();
async function rafraichir() {
  try {
    etat = await appel('/api/etat');
    $('sEnJeu').textContent = etat.enJeu; $('sAttente').textContent = etat.enAttente;
    $('sDepense').textContent = dollars(etat.depenseJour); $('sPlafond').textContent = `sur ${etat.plafondJour} $ aujourd'hui`;
    dessinerTableau(etat);
    for (const p of gens.values()) {
      const w = etat.agents[p.id];
      if (w && !p.travail) direBulle(p, 'Au travail !', 3);
      p.travail = w ?? null;
      p.barre.visible = Boolean(w);
      if (w) {
        const v = Math.round(w.progression * 100) / 100;
        if (v !== p.barreValeur) { majSprite(p.barre, dessinerBarre(v, p.couleur), 0.42); p.barreValeur = v; }
        if (w.action && performance.now() / 1000 > p.bulleFin - 0.5 && (p.etat === 'poste' || p.etat === 'collabore')) direBulle(p, w.action, 3.5);
      }
    }
    for (const f of etat.termineesRecentes) {
      const cle = `${f.agent}-${f.etat}`; if (vusTermines.has(cle)) continue; vusTermines.add(cle); setTimeout(() => vusTermines.delete(cle), 20000);
      const p = gens.get(f.agent); if (!p) continue;
      direBulle(p, f.etat === 'terminée' ? 'Terminé ! Rendu déposé' : 'Tâche arrêtée', 6);
      p.finiJusqua = performance.now() / 1000 + 4.5; // il reste un instant dans le cercle pour l'annoncer
      setTimeout(() => {
        if (p.enReunion || p.mission) return;
        if (!(f.etat === 'terminée' && !doux.matches && allerBuvette(p, hasard(10, 20)))) rentrer(p);
      }, 4000);
    }
    organiserCercles(etat.agents);
    const r = etat.reunion; const avant = reunionEnCours; reunionEnCours = Boolean(r);
    if (r) { for (const id of r.participants) if (!invites.has(id)) inviter([id], false, true); }
    $('bReunion').textContent = reunionEnCours ? 'Réunion en cours…' : 'Réunion';
    $('bCommencer').disabled = reunionEnCours || !invites.size; $('bLever').disabled = reunionEnCours;
    if (avant && !reunionEnCours) { attendreCR = true; if (!$('reunion').hidden) chargerReunions(); }
    if (agentOuvert) { majEnCours(); if (!$('vTache').hidden) chargerTaches(); }
    if (!$('bureau').hidden) chargerToutes();
    if (!$('reunion').hidden && reunionEnCours) chargerReunions();
    if (journalOuvert) majJournal();
  } catch { /* serveur arrêté : on réessaie au prochain tour */ }
}

// ---------- Boucle ----------
const horloge = new THREE.Clock();
function boucle() {
  requestAnimationFrame(boucle);
  const dt = Math.min(horloge.getDelta(), 0.1), t = horloge.elapsedTime, maintenant = performance.now() / 1000;
  if (modeMarche && marche.isLocked) deplacer(dt);
  else if (!modeMarche) {
    if (volVers) {
      orbite.target.lerp(volVers.cible, 0.06); cam.position.lerp(volVers.cam, 0.06);
      if (cam.position.distanceTo(volVers.cam) < 0.3) volVers = null;
    }
    orbite.update();
  }
  const dehors = cam.position.length();
  for (const e of enseignes) {
    e.getWorldPosition(posEnseigne);
    const genant = dehors > posEnseigne.length() && cam.position.distanceTo(posEnseigne) < 42;
    e.material.opacity += ((genant ? 0.06 : 1) - e.material.opacity) * 0.15;
  }
  for (const p of gens.values()) { animer(p, t, dt); if (p.bulle.visible && maintenant > p.bulleFin) p.bulle.visible = false; }
  R.render(scene, cam);
}
setInterval(() => vivre(performance.now() / 1000), 1000);
addEventListener('resize', () => { cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); R.setSize(innerWidth, innerHeight); cadrer(); });
R.setSize(innerWidth, innerHeight);

await document.fonts.load('900 64px "Big Shoulders Display"').catch(() => {});
dessinerTableau({});
await construire();
rafraichir(); setInterval(rafraichir, 2500);
boucle();
