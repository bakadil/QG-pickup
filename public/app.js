// QG Pick'Up : le campus 3D de la startup, ses équipes au travail, le terrain (missions en cercle, stand-up) et la buvette.
import * as THREE from './vendor/three/three.module.min.js';
import { OrbitControls } from './vendor/three/OrbitControls.js';
import { PointerLockControls } from './vendor/three/PointerLockControls.js';
import { animerDecor, habiller, pelouse, PISTE, planter, poserLogo, R_SENTIER } from './decor.js';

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
const cam = new THREE.PerspectiveCamera(45, innerWidth / innerHeight, 0.3, 900);
const VUE_HAUTE = new THREE.Vector3(87, 108, 131);
cam.position.copy(VUE_HAUTE);
const orbite = new OrbitControls(cam, R.domElement);
orbite.enableDamping = true; orbite.maxPolarAngle = 1.35; orbite.minDistance = 12; orbite.maxDistance = 240;
const marche = new PointerLockControls(cam, document.body);

scene.add(new THREE.HemisphereLight(0xffe7c4, 0x2a3238, 1)); // fin de journée : le logo éclaire le campus
const soleil = new THREE.DirectionalLight(0xffc98a, 1.8);
soleil.position.set(-70, 55, 35); soleil.castShadow = true; soleil.shadow.mapSize.set(2048, 2048);
Object.assign(soleil.shadow.camera, { left: -90, right: 90, top: 90, bottom: -90, far: 260 });
scene.add(soleil);

const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.9, ...o });
function boite(w, h, d, c, x = 0, y = 0, z = 0, o) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), M(c, o));
  m.position.set(x, y + h / 2, z); m.castShadow = m.receiveShadow = true; return m;
}
function texteCanvas(lignes, { couleur = '#F3EDE0', fond = '#16130F', cadre = true, police = 64, largeurMin = 0, coeur = false } = {}) {
  const cv = document.createElement('canvas'), g = cv.getContext('2d');
  const fonte = (p, i) => `${i === 0 ? 900 : 600} ${p}px ${i === 0 ? '"Big Shoulders Display", Impact' : '"Bricolage Grotesque"'}, sans-serif`;
  const tailles = lignes.map((_, i) => (i === 0 ? police : police * 0.5));
  let w = largeurMin;
  lignes.forEach((l, i) => { g.font = fonte(tailles[i], i); w = Math.max(w, g.measureText(l).width + 40 + (coeur && i === 0 ? police * 0.95 : 0)); });
  const h = tailles.reduce((s, t) => s + t * 1.2, 0) + 24;
  cv.width = Math.ceil(w); cv.height = Math.ceil(h);
  if (fond) { g.fillStyle = fond; g.fillRect(0, 0, cv.width, cv.height); }
  if (cadre) { g.strokeStyle = couleur; g.lineWidth = 6; g.strokeRect(3, 3, cv.width - 6, cv.height - 6); }
  let y = 12; g.textBaseline = 'top';
  lignes.forEach((l, i) => { g.font = fonte(tailles[i], i); g.fillStyle = i === 0 ? couleur : '#B9AF9D'; g.fillText(l, 20, y + tailles[i] * 0.1); y += tailles[i] * 1.2; });
  if (coeur) { // dessiné à la main, juste après le nom
    g.font = fonte(police, 0); const c = police * 0.36, x = 20 + g.measureText(lignes[0]).width + police * 0.55, h0 = 12 + police * 0.52;
    g.fillStyle = couleur; g.beginPath(); g.moveTo(x, h0 + c);
    g.bezierCurveTo(x - c * 1.7, h0 - c * 0.1, x - c * 0.9, h0 - c * 1.3, x, h0 - c * 0.45);
    g.bezierCurveTo(x + c * 0.9, h0 - c * 1.3, x + c * 1.7, h0 - c * 0.1, x, h0 + c); g.fill();
  }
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
const R_ILE = 76, R_BAT = 58, R_ROUTE = 48;
const mer = new THREE.Mesh(new THREE.CircleGeometry(480, 48), M(C.eau, { roughness: 0.35, metalness: 0.1 }));
mer.rotation.x = -Math.PI / 2; mer.position.y = -2.2; scene.add(mer);
const sable = new THREE.Mesh(new THREE.CylinderGeometry(R_ILE + 4, R_ILE + 4, 0.6, 96), M(C.sable)); sable.position.y = -1.2; scene.add(sable);
const roche = new THREE.Mesh(new THREE.CylinderGeometry(R_ILE + 1, R_ILE - 10, 6, 96), M(0x4a3f33)); roche.position.y = -4; scene.add(roche);
const sol = new THREE.Mesh(new THREE.CylinderGeometry(R_ILE + 1, R_ILE + 1, 1, 96), M(C.bitume)); sol.position.y = -0.5; sol.receiveShadow = true; pelouse(sol, C.bitume); scene.add(sol);
const route = new THREE.Mesh(new THREE.RingGeometry(R_ROUTE - 3, R_ROUTE + 3, 120), M(C.route)); route.rotation.x = -Math.PI / 2; route.position.y = 0.02; route.receiveShadow = true; scene.add(route);
for (let i = 0; i < 60; i++) { const a = (i / 60) * Math.PI * 2; const m = boite(0.25, 0.03, 1.6, C.craie, Math.sin(a) * R_ROUTE, 0.02, Math.cos(a) * R_ROUTE); m.rotation.y = a; scene.add(m); }

// ---------- Le terrain au centre : il change de sport de temps en temps ----------
const LARGEUR = 46, PROF = 28;
const SPORTS = {
  foot: { nom: 'Foot', sol: 0x43B65D, joueurs: 4, but: 'BUT !', chance: 0.28, points: () => 1 },
  basket: { nom: 'Basket', sol: 0xC8823F, joueurs: 3, but: 'PANIER !', chance: 0.55, points: () => (Math.random() < 0.3 ? 3 : 2) },
  hand: { nom: 'Hand', sol: 0x2F6FB0, joueurs: 4, but: 'BUT !', chance: 0.45, points: () => 1 },
  volley: { nom: 'Volley', sol: 0xE3C27A, joueurs: 3, but: 'POINT !', chance: 0.5, points: () => 1 },
};
let sportActuel = 'foot', terrainActuel = null, match = null; // match : le match de détente en cours
function construireTerrain(sport) {
  const w = LARGEUR, d = PROF, g = new THREE.Group(), conf = SPORTS[sport];
  g.add(boite(w, 0.2, d, conf.sol, 0, 0, 0, { roughness: 1 }));
  const L = 0.18, y = 0.2, ln = (lw, ld, x, z) => g.add(boite(lw, 0.03, ld, C.craie, x, y, z));
  const iw = w - 2, id = d - 2;
  const arcCraie = (r, debut, angle, x = 0, z = 0) => { const m = new THREE.Mesh(new THREE.TorusGeometry(r, 0.09, 4, 48, angle), M(C.craie)); m.rotation.x = Math.PI / 2; m.rotation.z = debut; m.position.set(x, 0.24, z); g.add(m); };
  ln(iw, L, 0, -id / 2); ln(iw, L, 0, id / 2); ln(L, id, -iw / 2, 0); ln(L, id, iw / 2, 0);
  if (sport !== 'volley') { ln(L, id, 0, 0); arcCraie(id * 0.16, 0, Math.PI * 2); }
  for (const s of [-1, 1]) {
    if (sport === 'foot') {
      ln(6, L, s * (iw / 2 - 3), -5); ln(6, L, s * (iw / 2 - 3), 5); ln(L, 10, s * (iw / 2 - 6), 0);
      g.add(boite(0.2, 2.2, 0.2, C.craie, s * iw / 2, 0, -3)); g.add(boite(0.2, 2.2, 0.2, C.craie, s * iw / 2, 0, 3)); g.add(boite(0.2, 0.2, 6.2, C.craie, s * iw / 2, 2.2, 0));
    } else if (sport === 'hand') {
      arcCraie(6, s > 0 ? Math.PI / 2 : -Math.PI / 2, Math.PI, s * iw / 2, 0);
      g.add(boite(0.2, 2, 0.2, 0xF25A5C, s * iw / 2, 0, -1.5)); g.add(boite(0.2, 2, 0.2, 0xF25A5C, s * iw / 2, 0, 1.5)); g.add(boite(0.2, 0.2, 3.2, 0xF25A5C, s * iw / 2, 2, 0));
    } else if (sport === 'basket') {
      ln(5.8, L, s * (iw / 2 - 2.9), -2.5); ln(5.8, L, s * (iw / 2 - 2.9), 2.5); ln(L, 5, s * (iw / 2 - 5.8), 0);
      arcCraie(7.2, s > 0 ? Math.PI / 2 : -Math.PI / 2, Math.PI, s * iw / 2, 0);
      g.add(boite(0.25, 3.6, 0.25, C.poteau, s * (iw / 2 + 0.6), 0, 0));
      g.add(boite(0.1, 1.2, 1.8, C.craie, s * (iw / 2 - 0.2), 2.7, 0));
      const cercle = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.05, 6, 20), M(0xFF6A2B)); cercle.rotation.x = Math.PI / 2; cercle.position.set(s * (iw / 2 - 0.75), 3.05, 0); g.add(cercle);
    } else if (sport === 'volley') {
      ln(L, id, s * 4, 0);
    }
  }
  if (sport === 'volley') {
    g.add(boite(0.2, 2.6, 0.2, C.poteau, 0, 0, -id / 2 - 0.4)); g.add(boite(0.2, 2.6, 0.2, C.poteau, 0, 0, id / 2 + 0.4));
    const filet = new THREE.Mesh(new THREE.PlaneGeometry(id + 0.8, 1), new THREE.MeshStandardMaterial({ color: 0x16130F, transparent: true, opacity: 0.7, side: THREE.DoubleSide }));
    filet.rotation.y = Math.PI / 2; filet.position.set(0, 2.1, 0); g.add(filet);
    g.add(boite(0.08, 0.12, id + 0.8, C.craie, 0, 2.55, 0));
  }
  return g;
}
function changerTerrain(sport) {
  if (terrainActuel) { scene.remove(terrainActuel); terrainActuel.traverse((o) => { o.geometry?.dispose(); o.material?.dispose?.(); }); }
  sportActuel = sport; terrainActuel = construireTerrain(sport); scene.add(terrainActuel);
  rangerBallons();
}
// Les ballons de Pick'Up qui traînent au bord du terrain
function textureBallon(sport) {
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 128; const k = cv.getContext('2d');
  if (sport === 'foot') { k.fillStyle = '#F3EDE0'; k.fillRect(0, 0, 256, 128); k.fillStyle = '#16130F'; for (let i = 0; i < 9; i++) { k.beginPath(); k.arc((i * 61) % 256, 20 + ((i * 37) % 90), 13, 0, 7); k.fill(); } }
  if (sport === 'basket') { k.fillStyle = '#E8742A'; k.fillRect(0, 0, 256, 128); k.strokeStyle = '#16130F'; k.lineWidth = 4; k.beginPath(); k.moveTo(0, 64); k.lineTo(256, 64); k.moveTo(64, 0); k.lineTo(64, 128); k.moveTo(192, 0); k.lineTo(192, 128); k.stroke(); }
  if (sport === 'hand') { k.fillStyle = '#F2C94C'; k.fillRect(0, 0, 256, 128); k.fillStyle = '#2D9CDB'; for (let i = 0; i < 4; i++) k.fillRect(i * 64, 0, 32, 128); }
  if (sport === 'volley') { for (let i = 0; i < 6; i++) { k.fillStyle = ['#F3EDE0', '#2D9CDB', '#F2C94C'][i % 3]; k.fillRect(0, i * 22, 256, 22); } }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const ballons = Object.keys(SPORTS).map((sport) => {
  const r = sport === 'basket' ? 0.4 : sport === 'hand' ? 0.3 : 0.36;
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14), new THREE.MeshStandardMaterial({ map: textureBallon(sport), roughness: 0.6 }));
  m.castShadow = true; m.userData = { sport, r, vol: null }; scene.add(m); return m;
});
const PLACES_BALLONS = [[-25, -16], [24, 15.5], [-23.5, 16], [25.5, -15]];
function rangerBallons() {
  ballons.forEach((b, i) => { if (match && b === match.ballon) return; const [x, z] = PLACES_BALLONS[i]; b.userData.vol = null; b.position.set(x + hasard(-1, 1), b.userData.r, z + hasard(-1, 1)); });
}
// Un ballon qui part en l'air ou au sol, de a vers b.
function lancerBallon(b, vers, duree, hauteur) { b.userData.vol = { de: b.position.clone(), vers: vers.clone(), t0: performance.now() / 1000, duree, hauteur }; }
function animerBallons(dt) {
  const maintenant = performance.now() / 1000;
  for (const b of ballons) {
    const v = b.userData.vol; if (!v) continue;
    const k = Math.min(1, (maintenant - v.t0) / v.duree);
    b.position.lerpVectors(v.de, v.vers, k); b.position.y = Math.max(b.userData.r, v.de.y + (v.vers.y - v.de.y) * k + Math.sin(k * Math.PI) * v.hauteur);
    b.rotation.x += dt * 8; b.rotation.z += dt * 3;
    if (k >= 1) { b.userData.vol = null; v.fini?.(); }
  }
}
// De temps en temps, un ballon qui traîne roule un peu.
setInterval(() => {
  if (doux.matches) return;
  const libres = ballons.filter((b) => !b.userData.vol && (!match || b !== match.ballon)); if (!libres.length) return;
  const b = libres[Math.floor(Math.random() * libres.length)];
  const cible = b.position.clone().add(new THREE.Vector3(hasard(-3, 3), 0, hasard(-3, 3)));
  if (Math.hypot(cible.x, cible.z) < 40 && (Math.abs(cible.x) > 24 || Math.abs(cible.z) > 15)) lancerBallon(b, cible.setY(b.userData.r), 1.6, Math.random() < 0.4 ? 1.2 : 0);
}, 9000);
changerTerrain('foot');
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
  if (match) { // le score du match en cours
    const [a, b] = match.equipes, reste = match.debut ? Math.max(0, Math.round(match.duree - (performance.now() / 1000 - match.debut))) : null;
    k.fillStyle = '#D5F03C'; k.font = '900 64px "Big Shoulders Display", Impact'; k.fillText(`${SPORTS[match.sport].nom.toUpperCase()} · ${reste === null ? 'ÉCHAUFFEMENT' : `${reste} s`}`, 48, 90);
    k.font = '900 54px "Big Shoulders Display", Impact'; k.fillStyle = a.dep.couleur; k.fillText(a.dep.nom.toUpperCase().slice(0, 14), 48, 200); k.fillStyle = b.dep.couleur; k.fillText(b.dep.nom.toUpperCase().slice(0, 14), 560, 200);
    k.fillStyle = '#F3EDE0'; k.font = '900 230px "Big Shoulders Display", Impact'; k.fillText(String(match.scores[0]), 60, 450); k.fillText(String(match.scores[1]), 580, 450);
    k.font = '900 120px "Big Shoulders Display", Impact'; k.fillText('–', 470, 400);
    texTab.needsUpdate = true; return;
  }
  k.fillStyle = '#F3EDE0'; k.font = '900 84px "Big Shoulders Display", Impact'; k.fillText("QG PICK'UP", 48, 110);
  k.fillStyle = '#FF6A2B'; k.font = '900 220px "Big Shoulders Display", Impact'; k.fillText(String(e.enJeu ?? 0), 60, 380);
  k.fillStyle = '#D5F03C'; k.fillText(dollars(e.depenseJour), 430, 380);
  k.fillStyle = '#B9AF9D'; k.font = '600 40px "Bricolage Grotesque", sans-serif';
  k.fillText('au travail', 64, 460); k.fillText(`dépensés sur ${e.plafondJour ?? 10} $ aujourd'hui`, 434, 460);
  texTab.needsUpdate = true;
}
{
  const g = new THREE.Group();
  g.add(boite(0.6, 7, 0.6, C.poteau, -7, 0, 0)); g.add(boite(0.6, 7, 0.6, C.poteau, 7, 0, 0));
  const ecran = new THREE.Mesh(new THREE.BoxGeometry(16, 8, 0.5), [M(C.surf), M(C.surf), M(C.surf), M(C.surf), new THREE.MeshBasicMaterial({ map: texTab }), M(C.surf)]);
  ecran.position.y = 10.5; ecran.castShadow = true; g.add(ecran);
  g.position.set(0, 0, -31); scene.add(g);
  obstacles.push({ groupe: g, rects: [[-7.3, -6.7, -0.3, 0.3], [6.7, 7.3, -0.3, 0.3]] });
}

// ---------- Bâtiments ----------
const lieux = {}; // id -> { groupe, porteDedans, porteDehors, angle, places: [] }
// Les enseignes s'effacent quand on regarde un bâtiment de près depuis l'extérieur, pour voir dedans.
// De face, elles sont au-dessus du panneau de l'équipe ; vues de la mer, elles redescendent (le panneau s'efface).
const enseignes = [], posEnseigne = new THREE.Vector3(), HAUT_ENSEIGNE = 10.9, BAS_ENSEIGNE = 4.1;
function coque(w, d, couleur, titre, sousTitre, { coeur = false, haut = HAUT_ENSEIGNE } = {}) {
  const h = 1.3, t = 0.3, porte = 3.2, g = new THREE.Group();
  g.add(boite(w, 0.25, d, C.surf));
  const murs = [[w, t, 0, -d / 2 + t / 2], [t, d, -w / 2 + t / 2, 0], [t, d, w / 2 - t / 2, 0]];
  const cote = (w - porte) / 2;
  murs.push([cote, t, -w / 2 + cote / 2, d / 2 - t / 2], [cote, t, w / 2 - cote / 2, d / 2 - t / 2]);
  const rects = [];
  for (const [mw, md, x, z] of murs) { g.add(boite(mw, h, md, C.mur, x, 0.25, z)); rects.push([x - mw / 2, x + mw / 2, z - md / 2, z + md / 2]); }
  g.add(boite(w + 0.1, 0.3, 0.5, couleur, 0, h + 0.25, d / 2 - 0.25));
  g.add(boite(porte, 0.03, 1.2, couleur, 0, 0, d / 2 + 0.7));
  const nom = sprite(texteCanvas([titre.toUpperCase(), ...(sousTitre ? [sousTitre] : [])], { couleur: `#${couleur.toString(16).padStart(6, '0')}`, coeur }), sousTitre ? 3.4 : 2.4);
  nom.userData.haut = haut; nom.position.set(0, haut, -d / 2); g.add(nom); enseignes.push(nom);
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
  habiller(dep.id, g, w, d, dep.couleur, rects);
  const lieu = poser(dep.id, g, rects, i, n, d);
  membres.forEach((a, k) => {
    lieu.places.push({ agent: a.id, pos: versMonde(g, postes[k].x, -d / 2 + 2.4), regard: lieu.angle + Math.PI + Math.PI, ecran: postes[k].ecran });
  });
  return lieu;
}
// Le bureau d'Asmaa : à elle seule, bien plus grand que les autres. Elle est derrière une grande table, face à la porte.
function bureauDirection(dep, chef, i, n) {
  const couleur = hex(dep.couleur), w = 22, d = 13, zTable = -1.9;
  const { g, rects } = coque(w, d, couleur, `Bureau d'${chef.nom}`, 'Point d\'entrée du QG', { coeur: true, haut: 13 });
  // Le plateau sur ses deux caissons, un retour de chaque côté, et deux grands écrans tournés vers elle.
  g.add(boite(7, 0.16, 1.7, C.craie, 0, 1.05, zTable), boite(6.6, 0.8, 0.12, couleur, 0, 0.25, zTable + 0.7));
  for (const s of [-1, 1]) g.add(boite(1.1, 0.8, 1.5, couleur, s * 2.8, 0.25, zTable), boite(1.3, 0.16, 2, C.craie, s * 2.85, 1.05, zTable - 1.7), boite(1.1, 0.8, 1.8, couleur, s * 2.85, 0.25, zTable - 1.7));
  rects.push([-3.5, 3.5, zTable - 0.9, zTable + 0.9], [-3.5, -2.2, zTable - 2.7, zTable], [2.2, 3.5, zTable - 2.7, zTable]);
  const ecrans = [-1, 1].map((s) => { const e = boite(1.5, 0.85, 0.08, 0x0d0b09, s * 1.55, 1.35, zTable + 0.1, { emissive: couleur, emissiveIntensity: 0.12 }); e.rotation.y = -s * 0.3; g.add(e, boite(0.12, 0.2, 0.12, C.poteau, s * 1.55, 1.2, zTable + 0.1)); return e; });
  ecrans[1].material = ecrans[0].material; // ils s'allument ensemble quand elle travaille
  habiller(dep.id, g, w, d, dep.couleur, rects);
  const lieu = poser(dep.id, g, rects, i, n, d);
  // Elle contourne sa table pour entrer et sortir.
  lieu.places.push({ agent: chef.id, pos: versMonde(g, 0, zTable - 1.5), regard: lieu.angle + Math.PI, ecran: ecrans[0], detour: [versMonde(g, 4.6, 1), versMonde(g, 4.6, zTable - 3.4), versMonde(g, 1.45, zTable - 3.4), versMonde(g, 1.45, zTable - 1.5)] });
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
  habiller('buvette', g, w, d, '#F2C94C', rects);
  const lieu = poser('buvette', g, rects, i, n, d);
  const spots = [[-4, -1.5, 0], [-2, -1.5, 0], [0, -1.5, 0], [2, -1.5, 0], [4, -1.5, 0], [-3.5, 2.6, Math.PI], [3.5, 2.6, Math.PI], [-2.2, 1.2, -Math.PI / 2], [2.2, 1.2, Math.PI / 2]];
  lieu.sieges = spots.map(([x, z, s]) => ({ pos: versMonde(g, x, z), regard: lieu.angle + Math.PI + s, libre: true }));
  return lieu;
}

// ---------- Les personnes ----------
const gens = new Map(); // id -> état de la personne
const maillesCliquables = [];
// Asmaa, la cheffe des managers, a sa propre silhouette : robe cintrée rose, longs cheveux ondulés, serre-tête à nœud.
// Mêmes repères que les autres (tête à 1,75, épaules à 1,45) pour garder toutes les animations.
function silhouetteAsmaa(couleur) {
  const peau = 0xE0A882, cheveux = 0x3A2018, fonce = 0xC22E70;
  const maille = (geo, c, x, y, z, o) => { const m = new THREE.Mesh(geo, M(c, o)); m.position.set(x, y, z); m.castShadow = true; return m; };
  const profil = [[0.5, 0.42], [0.47, 0.5], [0.37, 0.72], [0.26, 0.92], [0.2, 1.05], [0.23, 1.17], [0.27, 1.29], [0.25, 1.39], [0.13, 1.46], [0.09, 1.48]].map(([r, y]) => new THREE.Vector2(r, y));
  const corps = maille(new THREE.LatheGeometry(profil, 28), couleur, 0, 0, 0, { side: THREE.DoubleSide, roughness: 0.65, emissive: couleur, emissiveIntensity: 0.12 });
  const ceinture = maille(new THREE.CylinderGeometry(0.215, 0.22, 0.07, 24), fonce, 0, 1.05, 0);
  const cou = maille(new THREE.CylinderGeometry(0.08, 0.09, 0.16, 14), peau, 0, 1.5, 0);
  const jambes = new THREE.Group();
  for (const x of [-0.13, 0.13]) jambes.add(maille(new THREE.CylinderGeometry(0.07, 0.055, 0.42, 12), peau, x, 0.28, 0), maille(new THREE.BoxGeometry(0.13, 0.09, 0.26), fonce, x, 0.05, 0.05));
  const tete = maille(new THREE.SphereGeometry(0.27, 24, 18), peau, 0, 1.75, 0, { roughness: 0.75 });
  // Les cheveux sont attachés à la tête : une calotte, deux longues mèches et une chevelure qui descend dans le dos.
  const brun = (geo, x, y, z) => maille(geo, cheveux, x, y, z, { roughness: 0.55 });
  const calotte = brun(new THREE.SphereGeometry(0.315, 26, 18, 0, Math.PI * 2, 0, Math.PI * 0.5), 0, 0.03, -0.035); calotte.rotation.x = -0.42;
  const dos = brun(new THREE.SphereGeometry(0.31, 24, 18), 0, -0.24, -0.15); dos.scale.set(1, 1.55, 0.6);
  tete.add(calotte, dos);
  for (const s of [-1, 1]) {
    const meche = new THREE.CatmullRomCurve3([[0.2, 0.17, 0.1], [0.285, -0.02, 0.1], [0.27, -0.2, 0.12], [0.32, -0.36, 0.13], [0.26, -0.52, 0.15]].map(([x, y, z]) => new THREE.Vector3(x * s, y, z)));
    tete.add(brun(new THREE.TubeGeometry(meche, 20, 0.075, 10), 0, 0, 0), brun(new THREE.SphereGeometry(0.075, 12, 10), 0.26 * s, -0.52, 0.15));
    tete.add(maille(new THREE.SphereGeometry(0.032, 12, 10), 0x2a1712, 0.095 * s, 0.01, 0.25), maille(new THREE.SphereGeometry(0.036, 12, 10), 0xE8879A, 0.155 * s, -0.075, 0.2));
    const boucle = maille(new THREE.SphereGeometry(0.085, 14, 10), couleur, 0.17 + 0.075 * s, 0.29, 0.1); boucle.scale.set(1, 0.75, 0.5); boucle.rotation.z = 0.5 * s - 0.4; tete.add(boucle);
  }
  const sourire = maille(new THREE.TorusGeometry(0.06, 0.012, 8, 16, Math.PI * 0.8), 0xB5304F, 0, -0.07, 0.252); sourire.rotation.z = Math.PI * 1.1; tete.add(sourire);
  const serreTete = maille(new THREE.TorusGeometry(0.318, 0.026, 10, 32, Math.PI), couleur, 0, 0.03, 0.03); serreTete.rotation.x = -0.12; tete.add(serreTete);
  tete.add(maille(new THREE.SphereGeometry(0.04, 10, 8), fonce, 0.17, 0.29, 0.13));
  const bras = (x) => { const b = new THREE.Mesh(new THREE.CapsuleGeometry(0.058, 0.52, 6, 12), M(peau)); b.geometry.translate(0, -0.3, 0); b.position.set(x, 1.38, 0); b.castShadow = true;
    const manche = maille(new THREE.SphereGeometry(0.1, 14, 10), couleur, 0, -0.02, 0); b.add(manche); return b; };
  return { corps, tete, brasG: bras(-0.31), brasD: bras(0.31), details: [ceinture, cou, jambes] };
}
function personne(a, dep) {
  const teinte = a.couleur ?? dep.couleur, couleur = hex(teinte), cheffe = a.allure === 'asmaa', g = new THREE.Group();
  let corps = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.42, 1.2, 14), M(0x8a7d68)); corps.position.y = 0.85; corps.castShadow = true;
  let tete = new THREE.Mesh(new THREE.SphereGeometry(0.32, 18, 14), M(couleur, { emissive: couleur, emissiveIntensity: 0.2 })); tete.position.y = 1.75; tete.castShadow = true;
  const visiere = boite(0.36, 0.1, 0.16, C.craie, 0, 1.68, 0.27);
  let brasG = boite(0.14, 0.7, 0.14, 0x8a7d68, -0.48, 0.75, 0), brasD = boite(0.14, 0.7, 0.14, 0x8a7d68, 0.48, 0.75, 0);
  for (const b of [brasG, brasD]) { b.geometry.translate(0, -0.35, 0); b.position.y = 1.45; }
  const details = [visiere];
  if (cheffe) { const s = silhouetteAsmaa(couleur); ({ corps, tete, brasG, brasD } = s); details.splice(0, 1, ...s.details); }
  const tasse = boite(0.16, 0.2, 0.16, 0xF3EDE0, 0.48, 0.85, 0.25); tasse.visible = false;
  // Sur le terrain : un pouf et un ordi portable, ouvert devant soi.
  const pouf = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 0.42, 14), M(couleur, { roughness: 0.9 })); pouf.position.set(0, 0.51, -0.12); pouf.visible = false;
  const portable = new THREE.Group(); portable.visible = false;
  portable.add(boite(0.62, 0.04, 0.42, 0x2a2622, 0, 0, 0));
  const ecranPortable = boite(0.62, 0.42, 0.03, 0x0d0b09, 0, 0, 0, { emissive: couleur, emissiveIntensity: 0.1 });
  ecranPortable.geometry.translate(0, 0.21, 0); ecranPortable.position.set(0, 0.02, 0.2); ecranPortable.rotation.x = -0.3; portable.add(ecranPortable);
  portable.position.set(0, 0.98, 0.5);
  g.add(corps, tete, ...details, brasG, brasD, tasse, pouf, portable);
  // Au-dessus de la tête : le prénom, et l'équipe dessous, dans le cadre aux couleurs de l'équipe.
  const nom = sprite(texteCanvas([a.nom.toUpperCase(), cheffe ? a.poste : `Équipe ${dep.nom}`], { police: 56, couleur: teinte, coeur: cheffe }), cheffe ? 1 : 0.84); nom.position.set(0, cheffe ? 2.82 : 2.62, 0); g.add(nom);
  const barre = sprite(dessinerBarre(0, teinte), 0.42); barre.position.set(0, cheffe ? 3.58 : 3.3, 0); barre.visible = false; g.add(barre);
  const bulle = sprite(texteCanvas(['…'], { police: 44 }), 0.55); bulle.position.set(0, cheffe ? 4.1 : 3.8, 0); bulle.visible = false; g.add(bulle);
  corps.userData.agent = tete.userData.agent = a.id; maillesCliquables.push(corps, tete);
  scene.add(g);
  barre.userData.agent = a.id; maillesCliquables.push(barre);
  const p = { id: a.id, a, dep, g, tete, brasG, brasD, tasse, barre, bulle, pouf, portable, ecranPortable, mission: null, missionCle: null, lieu: null, couleur: teinte, phase: Math.random() * 6,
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
function arc(a0, a1, r = R_ROUTE) {
  let da = a1 - a0; while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2;
  const pts = [], pas = Math.max(1, Math.ceil(Math.abs(da) / 0.16));
  for (let k = 0; k <= pas; k++) { const a = a0 + (da * k) / pas; pts.push(new THREE.Vector3(Math.sin(a) * r, 0, Math.cos(a) * r)); }
  return pts;
}
function lieuDe(p) { return p.ou === 'balade' ? lieuLibre(p.g.position) : p.lieu ?? lieux[p.dep.id]; }
function allerA(p, ou, cible, regard, ensuite, versLieu) {
  const de = lieuDe(p), vers = versLieu ?? lieux[ou === 'poste' ? p.dep.id : ou];
  const chemin = [];
  p.portable.visible = p.pouf.visible = false;
  if (de === vers || (de.terrain && vers.terrain)) chemin.push(cible);
  else if (vers.terrain) chemin.push(de.porteDedans, de.porteDehors, cible); // vers le terrain : tout droit depuis la porte
  else if (de.terrain) chemin.push(vers.porteDehors, vers.porteDedans, cible);
  else chemin.push(de.porteDedans, de.porteDehors, ...arc(de.angle, vers.angle), vers.porteDehors, vers.porteDedans, cible);
  const detour = p.place?.detour; // une table à contourner, à l'arrivée comme au départ
  if (detour && ou === 'poste') chemin.splice(-1, 0, ...detour);
  if (detour && p.g.position.distanceTo(p.place.pos) < 0.5) chemin.unshift(...detour.toReversed());
  p.chemin = chemin.map((v) => v.clone()); p.etat = 'marche'; p.ou = ou; p.lieu = vers; p.regardFinal = regard; p.ensuite = ensuite;
}
// Les balades : un tour de piste autour du terrain, ou le sentier derrière les bâtiments avec une halte sur un banc.
// Quelqu'un en balade n'est dans aucun bâtiment : son point de départ se déduit de l'endroit où il se trouve.
let nbBatiments = 1, bancs = [];
const passage = (a) => { const s = (Math.PI * 2) / nbBatiments; return (Math.floor(a / s) + 0.5) * s; }; // l'allée la plus proche, entre deux bâtiments
function lieuLibre(pos) {
  const r = Math.hypot(pos.x, pos.z), a = Math.atan2(pos.x, pos.z), sur = (b, d) => new THREE.Vector3(Math.sin(b) * d, 0, Math.cos(b) * d);
  if (r < R_ROUTE - 2.5) return lieuTerrain(pos);
  if (r < R_ROUTE + 4) return { angle: a, porteDedans: pos.clone(), porteDehors: pos.clone() };
  const b = passage(a), ecart = r * Math.abs(Math.sin(a - b));
  if (r > R_SENTIER - 2) return { angle: b, porteDedans: sur(b, R_SENTIER), porteDehors: sur(b, R_ROUTE) };
  if (ecart < 2) return { angle: b, porteDedans: pos.clone(), porteDehors: sur(b, R_ROUTE) };
  return Object.values(lieux).filter((l) => l.porteDedans).sort((x, y) => x.porteDedans.distanceTo(pos) - y.porteDedans.distanceTo(pos))[0];
}
function partirEnBalade(p, circuit = Math.random() < 0.5 ? 'piste' : 'sentier') {
  const de = lieuDe(p), chemin = [de.porteDedans, de.porteDehors];
  if (p.place?.detour && p.g.position.distanceTo(p.place.pos) < 0.5) chemin.unshift(...p.place.detour.toReversed());
  let fin = () => rentrer(p);
  if (circuit === 'piste') {
    const n = PISTE.length, debut = PISTE.reduce((m, v, i) => (v.distanceTo(de.porteDehors) < PISTE[m].distanceTo(de.porteDehors) ? i : m), 0), sens = Math.random() < 0.5 ? 1 : -1;
    for (let k = 0; k <= n; k++) chemin.push(PISTE[(((debut + sens * k) % n) + n) % n]);
  } else {
    const ecartDe = (b) => { const d = Math.abs(b.angle - de.angle) % (Math.PI * 2); return Math.min(d, Math.PI * 2 - d); };
    const banc = bancs.filter((b) => b.libre).sort((x, y) => ecartDe(x) - ecartDe(y))[Math.floor(hasard(2, 6))]; if (!banc) return false;
    const b = passage(de.angle + (Math.random() < 0.5 ? -0.05 : 0.05));
    chemin.push(...arc(de.angle, b), ...arc(b, banc.angle, R_SENTIER), banc.pos);
    banc.libre = false; p.siege = banc;
    fin = () => { p.etat = 'banc'; p.pauseFin = performance.now() / 1000 + hasard(12, 25); };
  }
  p.portable.visible = p.pouf.visible = false; p.presse = circuit === 'piste';
  p.chemin = chemin.map((v) => v.clone()); p.etat = 'marche'; p.ou = 'balade'; p.regardFinal = p.siege?.regard ?? 0; p.ensuite = fin;
  direBulle(p, circuit === 'piste' ? 'Un tour de piste et je reviens' : 'Je prends l\'air', 4);
  return true;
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
    if (p.enReunion || p.enMatch || maintenant < (p.finiJusqua ?? 0)) continue;
    const cle = p.mission?.cle ?? null;
    if (cle !== p.missionCle && ['poste', 'collabore', 'arrive', 'banc'].includes(p.etat)) rentrer(p);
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
  if (p.enMatch) finirMatch(true); // la réunion passe avant le match
  const libres = lieux.reunion.sieges.filter((s) => s.libre);
  const siege = libres.find((s) => !s.debout) ?? libres[0]; if (!siege) return;
  libererSiege(p); p.tasse.visible = false; siege.libre = false; p.siege = siege; p.enReunion = true; p.missionCle = undefined;
  p.presse = true; allerA(p, 'reunion', siege.pos, siege.regard, () => { p.etat = 'debout'; }, lieuTerrain(siege.pos));
}
function quitterReunion(p) { if (!p.enReunion) return; p.enReunion = false; rentrer(p); }

const tmp = new THREE.Vector3();
function animer(p, t, dt) {
  const g = p.g;
  if (p.etat === 'joue') { animerJoueur(p, t, dt); return; }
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
  if (p.etat === 'assis' || p.etat === 'collabore' || p.etat === 'banc') g.position.y = -0.3; // assis sur son pouf ou sur un banc
  const travaille = p.travail?.etat === 'en jeu' && (p.etat === 'poste' || p.etat === 'collabore');
  if (travaille && !doux.matches) { // il tape au clavier
    p.brasG.rotation.x = -1.1 + Math.sin(t * 18 + p.phase) * 0.15; p.brasD.rotation.x = -1.1 + Math.sin(t * 18 + p.phase + 1.5) * 0.15;
    p.tete.position.y = 1.75 + Math.sin(t * 3 + p.phase) * 0.02;
  } else if (p.etat === 'pause') {
    p.brasD.rotation.x = -0.9 + (Math.sin(t * 0.8 + p.phase) > 0.85 ? -0.8 : 0); p.brasG.rotation.x = 0;
    p.tasse.position.set(0.48, 1.45 - 0.7 * Math.cos(p.brasD.rotation.x), 0.7 * Math.sin(-p.brasD.rotation.x));
  } else if (p.etat === 'assis' || p.etat === 'debout') {
    // Pendant la réunion, celui dont on entend la voix fait des gestes ; sans voix, chacun son tour.
    const parle = voix.parleur ? voix.parleur === p.id : reunionEnCours && Math.floor(t / 3 + p.phase) % gens.size === 0;
    p.brasG.rotation.x = 0; p.brasD.rotation.x = parle && !doux.matches ? -0.6 + Math.sin(t * 6) * 0.3 : 0;
  } else { p.brasG.rotation.x = p.brasD.rotation.x = 0; }
  if (p.place?.ecran) p.place.ecran.material.emissiveIntensity = travaille && p.etat === 'poste' ? 0.9 + Math.sin(t * 5 + p.phase) * 0.1 : 0.12;
  if (p.portable.visible) p.ecranPortable.material.emissiveIntensity = travaille ? 0.8 + Math.sin(t * 5 + p.phase) * 0.15 : 0.1;
}
// La vie du campus : des pauses, des allées et venues
function vivre(maintenant) {
  if (doux.matches) return;
  for (const p of gens.values()) {
    if (p.enReunion || p.enMatch) continue;
    if ((p.etat === 'pause' || p.etat === 'banc') && maintenant > p.pauseFin) { rentrer(p); continue; }
    if ((p.etat === 'poste' || p.etat === 'arrive' || p.etat === 'collabore') && maintenant > p.prochaineIdee) {
      p.prochaineIdee = maintenant + (p.travail ? hasard(120, 300) : hasard(45, 160));
      const auBar = [...gens.values()].filter((x) => x.ou === 'buvette').length;
      if (auBar < 4 && Math.random() < (p.travail ? 0.25 : 0.45)) allerBuvette(p, p.travail ? hasard(8, 16) : hasard(15, 35));
      else if (!p.travail && Math.random() < 0.6 && [...gens.values()].filter((x) => x.ou === 'balade').length < 5) partirEnBalade(p);
    }
  }
}

// ---------- Construction du campus ----------
let EQUIPE = null;
const ORDRE = ['management', 'direction', 'dev', 'web', 'integration', 'tests', 'infra', 'buvette', 'data', 'audit', 'recherche', 'marketing', 'social', 'support'];
async function construire() {
  EQUIPE = await appel('/api/equipe');
  const ids = [...ORDRE.filter((x) => x === 'buvette' || EQUIPE.departements.some((d) => d.id === x)),
    ...EQUIPE.departements.map((d) => d.id).filter((x) => !ORDRE.includes(x))];
  rondCentral();
  nbBatiments = ids.length; ({ bancs } = planter(scene, nbBatiments, { rRoute: R_ROUTE, obstacles, large: ids.indexOf('direction') }));
  ids.forEach((id, i) => {
    if (id === 'buvette') buvette(i, ids.length);
    else { const dep = EQUIPE.departements.find((d) => d.id === id); const membres = EQUIPE.agents.filter((a) => a.departement === id); if (id === 'direction') bureauDirection(dep, membres[0], i, ids.length); else bureauEquipe(dep, membres, i, ids.length); }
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
  orbite.enabled = true; cadrer(); reculer(); orbite.target.set(0, 0, 0); orbite.update();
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
const VOLETS = ['panneau', 'bureau', 'reunion', 'orga', 'resultats', 'matchs'];
// Quand un volet est ouvert, on décale la vue pour que ce qu'on regarde reste visible à gauche.
function cadrer() {
  const v = VOLETS.find((id) => !$(id).hidden), l = v ? $(v).offsetWidth : 0;
  document.body.classList.toggle('avecVolet', Boolean(l)); document.body.style.setProperty('--volet', `${l}px`);
  // En vue d'en haut, on centre aussi entre le tableau et la barre de commande, pour que le logo ne passe pas dessous.
  const { haut, bas } = zoneLibre(), dx = l && innerWidth - l > 360 ? l / 2 : 0, dy = modeMarche ? 0 : innerHeight * 0.508 - (haut + bas) / 2;
  if (dx || dy) cam.setViewOffset(innerWidth, innerHeight, dx, dy, innerWidth, innerHeight); else cam.clearViewOffset();
}
const zoneLibre = () => ({ haut: $('tableau').getBoundingClientRect().bottom, bas: $('commande').getBoundingClientRect().top || innerHeight }); // barre masquée (petit écran, volet ouvert) : tout est libre
// Assez de recul pour voir l'île entière et le logo dans l'espace libre (ils occupent 73 % de la hauteur à la distance de base).
function reculer() { const { haut, bas } = zoneLibre(); cam.position.copy(VUE_HAUTE).multiplyScalar(Math.min(1.35, Math.max(1, (innerHeight * 0.73) / Math.max(200, bas - haut)))); }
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
  $('panneau').style.setProperty('--accent', a.couleur ?? dep.couleur);
  $('pDept').textContent = estCheffe(a.id) ? 'Point d\'entrée du QG' : `Équipe ${dep.nom} · ${dep.role}`;
  $('pNom').replaceChildren(...nomCoeur(a)); $('pPoste').textContent = a.poste; $('pMission').textContent = a.mission;
  $('pSkills').replaceChildren(...a.skills.map((s) => el('span', { class: 'puce' }, s)));
  $('pOutils').textContent = `Profil « ${a.profil.id} » : ${a.profil.description} Outils autorisés : ${a.profil.autorises.join(', ')}. Interdits : ${a.profil.interdits.join(', ')}. Dépôts lus : ${a.depots.map((d) => d.id + (d.branche ? '' : ' (chemin à renseigner dans config.json)')).join(', ') || 'aucun'}. Connecteurs : ${a.connecteurs.length ? a.connecteurs.join(', ') : 'aucun'}.`;
  $('nTache').textContent = estCheffe(a.id) ? `${a.nom} ne garde pas la tâche : elle la répartit entre les managers, qui la confient à leurs équipes.` : `Claude Code travaille seul dans agents/${a.id}/, avec ses outils, ses skills et un plafond de ${etat.plafondTache ?? 2} $. Il ne fusionne et n'envoie rien.`;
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
  if (estCheffe(agentOuvert.id)) { $('tConsigne').value = ''; demander(consigne, e.submitter); return; }
  try { await appel('/api/taches', { agent: agentOuvert.id, consigne }); $('tConsigne').value = ''; direBulle(gens.get(agentOuvert.id), 'Reçu, je m\'y mets', 4); }
  catch (err) { $('listeTaches').prepend(el('li', { class: 'tache' }, el('p', { class: 'res' }, err.message))); }
  chargerTaches(); rafraichir();
});

const ETATS = { 'en jeu': ['AU TRAVAIL', 'jeu'], 'en attente': ['EN ATTENTE', ''], 'terminée': ['TERMINÉ', 'ok'], 'échec': ['ÉCHEC', 'ko'], 'arrêtée': ['ARRÊTÉ', 'ko'], 'interrompue': ['INTERROMPU', 'ko'], 'refusée': ['REFUSÉ', 'ko'] };
const estCheffe = (id) => id === EQUIPE.repartiteur;
const nomCoeur = (a) => (estCheffe(a.id) ? [a.nom, ' ', el('span', { class: 'coeur', 'aria-hidden': 'true' }, '\u2665\uFE0E')] : [a.nom]);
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
async function lancerPropositions(conteneur, prefixe, message, objectif, source) {
  let n = 0; const groupe = crypto.randomUUID(); // les tâches lancées ensemble forment un cercle sur le terrain
  for (const [i, li] of [...conteneur.children].entries()) {
    if (!$(`${prefixe}K${i}`)?.checked) continue;
    const agent = $(`${prefixe}A${i}`).value, consigne = $(`${prefixe}C${i}`).value.trim(); if (!consigne) continue;
    try { await appel('/api/taches', { agent, consigne, groupe, objectif, source }); li.hidden = true; $(`${prefixe}K${i}`).checked = false; n++; direBulle(gens.get(agent), 'Reçu, je m\'y mets', 4); }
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
// La demande part au QG : la cheffe des managers briefe les managers, qui affectent à leurs équipes, sans validation.
let annonceFin = 0;
function annoncer(texte, bouton) {
  $('annonceTexte').textContent = texte; $('annonce').hidden = false; $('annonceVoir').hidden = !bouton;
  annonceFin = performance.now() + 15000;
}
setInterval(() => { if (!$('annonce').hidden && performance.now() > annonceFin) $('annonce').hidden = true; }, 1000);
$('annonceVoir').addEventListener('click', () => { $('annonce').hidden = true; ouvrirResultats(); });
$('annonceFermer').addEventListener('click', () => { $('annonce').hidden = true; });
let repartitionEnCours = false;
async function demander(texte, bouton) {
  const rep = gens.get(EQUIPE.repartiteur);
  if (bouton) bouton.disabled = true;
  direBulle(rep, 'J\'analyse ta demande…', 180); voler(rep.g.position, 30);
  annoncer(`${rep.a.nom} analyse ta demande et la répartit entre les managers…`, false); annonceFin = Infinity;
  repartitionEnCours = true;
  try {
    const r = await appel('/api/demande', { texte });
    const n = r.taches.length;
    direBulle(rep, n ? `C'est parti : ${n} tâche${n > 1 ? 's' : ''}` : 'Réponse envoyée', 6);
    for (const t of r.taches) direBulle(gens.get(t.agent), 'Reçu, je m\'y mets', 4);
    annoncer(`${rep.a.nom} : ${r.message || ''}${n ? ` ${n} tâche${n > 1 ? 's' : ''} lancée${n > 1 ? 's' : ''}.` : ''}${r.ignorees ? ` (${r.ignorees} de plus ignorées : plafond par mission.)` : ''}`, true);
    if (n) voler(new THREE.Vector3(0, 0, 0), 40);
  } catch (err) { direBulle(rep, 'Je n\'ai pas pu répartir', 5); annoncer(err.message, false); }
  finally { repartitionEnCours = false; }
  if (bouton) bouton.disabled = false; rafraichir(); if (!$('resultats').hidden) chargerResultats(true);
}

// ---------- Onglet Résultats : la réponse à chaque demande, en bref ----------
const blobs = new Map(); // agent/nom -> URL locale du fichier
async function fichierLocal(agent, nom) {
  const cle = `${agent}/${nom}`; if (blobs.has(cle)) return blobs.get(cle);
  const r = await fetch(`/api/rendus/${agent}/${encodeURIComponent(nom)}`, { headers: { 'X-QG-Jeton': JETON } });
  if (!r.ok) throw new Error('Fichier introuvable');
  const u = URL.createObjectURL(await r.blob()); blobs.set(cle, u); return u;
}
const SOURCES = { qg: 'Demande au QG', plan: 'Plan relu', reunion: 'Suite de réunion', direct: 'Tâche directe' };
const ETATS_MISSION = { 'en cours': ['EN COURS', 'jeu'], 'synthèse': ['SYNTHÈSE…', 'jeu'], 'terminée': ['RÉPONDU', 'ok'], 'en partie': ['EN PARTIE', ''], 'échec': ['ÉCHEC', 'ko'] };
let signatureResultats = '';
function ouvrirResultats() { ouvrirVolet('resultats'); signatureResultats = ''; chargerResultats(); }
$('bResultats').addEventListener('click', () => ouvrirResultats());
async function chargerResultats(force) {
  const liste = await appel('/api/missions').catch(() => null); if (!liste) return;
  const sig = JSON.stringify(liste.map((m) => [m.id, m.etat, m.synthese.length, m.taches.map((t) => [t.etat, Math.round(t.progression * 20)])]));
  if (!force && sig === signatureResultats) return; signatureResultats = sig;
  $('listeResultats').replaceChildren(...(liste.length ? liste.map(carteMission) : [el('p', { class: 'note' }, 'Aucune demande pour l\'instant. Écris au QG dans la barre du bas.')]));
}
function carteMission(m) {
  const [etiquette, classe] = ETATS_MISSION[m.etat] ?? [m.etat, ''];
  const faites = m.taches.filter((t) => !['en jeu', 'en attente'].includes(t.etat)).length;
  const corps = [];
  if (m.synthese) corps.push(el('div', { class: 'synthese' }, ...markdown(m.synthese)));
  else if (m.etat === 'synthèse') corps.push(el('p', { class: 'note' }, `${nomDe(EQUIPE.repartiteur)} rassemble les rendus et rédige la réponse…`));
  else if (m.taches.length) {
    const moy = m.taches.reduce((n, t) => n + t.progression, 0) / m.taches.length;
    corps.push(el('div', { class: 'encours' }, el('strong', {}, `${faites} sur ${m.taches.length} tâches finies · ${pourcent(moy)}`), el('div', { class: 'barre' }, el('i', { style: `width:${Math.round(moy * 100)}%` }))));
  }
  const equipes = (m.equipes ?? []).map((e) => { const d = EQUIPE.departements.find((x) => x.id === e.departement); return d ? el('span', { class: 'puce', style: `border-color:${d.couleur};color:${d.couleur}` }, `${d.nom}${e.responsable ? ` · ${nomDe(e.responsable)}` : ''}`) : null; }).filter(Boolean);
  return el('article', { class: 'mission' },
    el('div', { class: 'enTete' }, el('span', { class: `etat ${classe}` }, etiquette), el('small', {}, `${heure(m.creee)} · ${SOURCES[m.source] ?? ''} · ${dollars(m.cout)}`)),
    el('h3', {}, m.objectif),
    ...(m.analyse ? [el('p', { class: 'note' }, `Besoin compris : ${m.analyse}`)] : []),
    ...(m.briefs?.length ? [el('details', {}, el('summary', {}, `${nomDe(EQUIPE.repartiteur)} a briefé ${m.briefs.map((b) => nomDe(b.manager)).join(', ')}`), ...m.briefs.map((b) => el('p', { class: 'note' }, el('strong', {}, `${nomDe(b.manager)} : `), b.brief)))] : []),
    ...(equipes.length ? [el('div', { class: 'puces' }, ...equipes)] : []),
    ...corps,
    ...(m.taches.length ? [el('details', { open: m.etat !== 'terminée' ? '' : null }, el('summary', {}, `Le détail par agent (${m.taches.length})`), ...m.taches.map(carteRendu))] : []));
}
function carteRendu(t) {
  const [etiquette, classe] = ETATS[t.etat] ?? [t.etat, ''];
  const a = EQUIPE.agents.find((x) => x.id === t.agent);
  const fichiers = (t.fichiers ?? []).map((f) => {
    if (f.image) {
      const img = el('img', { alt: f.nom, class: 'capture' });
      fichierLocal(t.agent, f.nom).then((u) => { img.src = u; img.addEventListener('click', () => window.open(u, '_blank', 'noopener')); }).catch(() => img.remove());
      return img;
    }
    return el('button', { type: 'button', class: 'second petit', onclick: async () => { try { window.open(await fichierLocal(t.agent, f.nom), '_blank', 'noopener'); } catch { /* fichier disparu */ } } }, f.nom);
  });
  return el('div', { class: 'rendu' },
    el('div', { class: 'enTete' }, el('strong', {}, `${a?.nom ?? t.agent} · ${a?.poste ?? ''}${t.responsable && t.responsable !== t.agent ? ` · avec ${nomDe(t.responsable)}` : ''}`), el('span', { class: `etat ${classe}` }, etiquette)),
    el('p', { class: 'consigne' }, t.consigne.length > 220 ? `${t.consigne.slice(0, 219)}…` : t.consigne),
    ...(t.etat === 'en jeu' || t.etat === 'en attente'
      ? [el('div', { class: 'barre' }, el('i', { style: `width:${Math.round(t.progression * 100)}%` })), el('small', {}, t.action || '')]
      : [el('div', { class: 'resume' }, ...markdown(t.resume || 'Pas de rendu.'))]),
    ...(t.liens?.length ? [el('div', { class: 'puces' }, ...t.liens.map((l) => el('a', { class: 'puce', href: l, target: '_blank', rel: 'noopener noreferrer' }, l.replace(/^https?:\/\//, '').slice(0, 50))))] : []),
    ...(fichiers.length ? [el('div', { class: 'fichiers' }, ...fichiers)] : []),
    el('div', { class: 'boutons' }, el('button', { type: 'button', class: 'second', onclick: () => ouvrirJournal(t.id) }, 'Comment il a fait')));
}

$('fRepartir').addEventListener('submit', (e) => { e.preventDefault(); const o = $('tObjectif').value.trim(); if (o) repartir(o, e.submitter); });
$('fPlan').addEventListener('submit', (e) => { e.preventDefault(); lancerPropositions($('plan'), 'p', $('planMessage'), $('tObjectif').value.trim(), 'plan'); });
$('fDirect').addEventListener('submit', async (e) => {
  e.preventDefault(); const consigne = $('tDirect').value.trim(); if (!consigne) return;
  if (estCheffe($('sAgent').value)) { $('tDirect').value = ''; demander(consigne, e.submitter); return; }
  try { await appel('/api/taches', { agent: $('sAgent').value, consigne }); $('tDirect').value = ''; direBulle(gens.get($('sAgent').value), 'Reçu, je m\'y mets', 4); }
  catch (err) { $('toutesTaches').prepend(el('li', { class: 'tache' }, el('p', { class: 'res' }, err.message))); }
  chargerToutes(); rafraichir();
});

// Organigramme
function remplirOrga() {
  // De haut en bas : Asmaa, les managers, puis les équipes avec le nom de leur manager.
  const chef = EQUIPE.agents.find((a) => estCheffe(a.id));
  const sections = [{ d: { nom: 'Point d\'entrée', role: 'Toutes tes demandes passent par elle', couleur: chef.couleur ?? '#F3EDE0' }, membres: [chef] },
    ...EQUIPE.departements.map((d) => ({ d, membres: EQUIPE.agents.filter((a) => a.departement === d.id && a !== chef) })).filter((x) => x.membres.length)];
  $('contenuOrga').replaceChildren(...sections.map(({ d, membres }) => el('section', { class: 'equipeO', style: `--accent:${d.couleur}` },
    el('h3', { style: `color:${d.couleur}` }, d.nom), el('p', { class: 'role' }, `${d.role}${d.manager ? ` · Manager : ${nomDe(d.manager)}` : ''}`),
    ...membres.map((a) => el('div', { class: 'membre' },
      el('div', {}, el('strong', {}, ...nomCoeur(a)), ' · ', a.poste, el('br'), el('small', {}, a.mission)),
      el('button', { type: 'button', onclick: () => { ouvrirAgent(a.id); voler(gens.get(a.id).g.position, 24); } }, 'Ouvrir'),
      el('div', { class: 'puces' }, ...a.skills.map((s) => el('span', { class: 'puce' }, s))))))));
  $('nRepartir').textContent = `Donne un objectif : ${nomDe(EQUIPE.repartiteur)}, la cheffe des managers, le répartit entre les managers, qui proposent les tâches de leurs équipes. Tu coches, tu corriges, puis tu lances. Plafond : 0,25 $ pour Asmaa et 0,25 $ par manager consulté, puis 2 $ par tâche.`;
  $('sAgent').replaceChildren(...EQUIPE.agents.map((a) => el('option', { value: a.id }, `${a.nom} · ${a.poste}`)));
}
$('bOrga').addEventListener('click', () => ouvrirVolet('orga'));

// ---------- Réunion ----------
let reunionEnCours = false, reunionAffichee = null, attendreCR = false;
let calmeDepuis = performance.now() / 1000; // dernier instant où le terrain était pris (réunion, tâche)
const invites = new Set();
const management = () => EQUIPE.agents.filter((a) => estCheffe(a.id) || a.departement === 'management').map((a) => a.id); // Asmaa et ses managers
function remplirParticipants() {
  const raccourcis = [['Le management', management],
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
  // En pleine réunion, quelqu'un qu'on ajoute ou qu'on renvoie entre ou sort aussi de la conversation.
  if (reunionEnCours && salle.id && invites.size && !remplacer) appel(`/api/reunions/${salle.id}/participants`, { participants: [...invites] }).then(majSalle).catch(() => {});
}
$('bReunion').addEventListener('click', () => {
  ouvrirVolet('reunion'); chargerReunions();
  if (!invites.size && !reunionEnCours) inviter(management(), true);
  voler(CENTRE, 34);
});
$('bVoirSalle').addEventListener('click', () => voler(CENTRE, 28));
$('bLever').addEventListener('click', () => { if (!reunionEnCours) inviter([], true); });
$('fReunion').addEventListener('submit', async (e) => {
  e.preventDefault();
  voix.debloquer(); // la synthèse vocale doit démarrer sur un geste d'Aba
  try {
    const r = await appel('/api/reunions', { sujet: $('tSujet').value.trim(), participants: [...invites] });
    $('tSujet').value = ''; attendreCR = true; reunionAffichee = null; $('fProposees').hidden = true;
    $('compteRendu').replaceChildren(el('p', {}, 'La réunion a commencé : tout se passe dans la fenêtre de réunion.'));
    fermerTout(); ouvrirSalle(r, true); voler(CENTRE, 30);
  } catch (err) { $('compteRendu').replaceChildren(el('p', {}, err.message)); }
  rafraichir(); chargerReunions();
});
$('bRouvrirSalle').addEventListener('click', () => { if (etat.reunion) { fermerTout(); ouvrirSalle({ id: etat.reunion.id }, false); } });
async function chargerReunions() {
  const liste = await appel('/api/reunions').catch(() => []);
  const enCours = liste.find((r) => ['en cours', 'compte rendu'].includes(r.etat));
  $('rEtat').textContent = enCours ? `Réunion en cours avec ${enCours.participants.map(nomDe).join(', ')}.` : 'Coche les participants : ils viennent tout de suite en cercle au rond central. Décoche pour les renvoyer à leur poste.';
  $('bRouvrirSalle').hidden = !enCours;
  if (enCours) $('compteRendu').replaceChildren(el('p', {}, enCours.etat === 'compte rendu' ? 'Compte rendu en cours d\'écriture…' : 'La réunion se passe dans la fenêtre de réunion.'));
  else if (attendreCR || !reunionAffichee) { attendreCR = false; if (liste[0]) afficherReunion(liste[0]); }
  $('anciennes').replaceChildren(...liste.filter((r) => r !== enCours).map((r) => el('li', {},
    el('button', { type: 'button', onclick: () => afficherReunion(r) }, `${heure(r.debut)} · ${r.etat} · ${dollars(r.cout)} · ${(r.participants ?? []).length} participants${r.mail?.etat === 'envoyé' ? ' · mail envoyé' : ''}${r.sujet ? ` · ${r.sujet.slice(0, 50)}` : ''}`))));
}
function afficherReunion(r) {
  reunionAffichee = r.id;
  const fil = r.fil ?? [];
  $('compteRendu').replaceChildren(...markdown(r.compteRendu || ''),
    ...(fil.length ? [el('details', {}, el('summary', {}, `Ce qui s'est dit (${fil.length} interventions)`),
      el('ol', { class: 'liste' }, ...fil.map((m) => el('li', {}, el('strong', {}, `${m.de === 'aba' ? 'Toi' : m.de === 'qg' ? 'QG' : nomDe(m.de)} : `), m.texte))))] : []));
  const t = r.tachesProposees ?? [];
  propositions(t, $('proposees'), 'r'); $('fProposees').hidden = !t.length;
}
$('fProposees').addEventListener('submit', (e) => { e.preventDefault(); lancerPropositions($('proposees'), 'r', $('rEtat'), 'Suite de la réunion de suivi', 'reunion'); });
// Markdown simple, construit en éléments (jamais en HTML brut).
function markdown(texte) {
  const sortie = []; let liste = null;
  const enligne = (t) => {
    const f = document.createDocumentFragment();
    t.split(/(\*\*[^*]+\*\*|\[[^\]]{1,200}\]\(https?:\/\/[^\s)]+\)|https?:\/\/[^\s)<>"']+)/).forEach((m) => {
      const lien = m.match(/^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/) ?? (/^https?:\/\//.test(m) ? [m, m, m] : null);
      if (lien) f.append(el('a', { href: lien[2], target: '_blank', rel: 'noopener noreferrer' }, lien[1]));
      else f.append(/^\*\*.+\*\*$/.test(m) ? el('strong', {}, m.slice(2, -2)) : m);
    });
    return f;
  };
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

// ---------- La fenêtre de réunion : on parle à l'équipe, elle répond à voix haute ----------
// Les voix sont celles du navigateur (synthèse vocale de Windows, Edge ou Chrome), en français.
// Chaque agent garde la même voix : une voix de femme ou d'homme selon equipe.json → voix, avec sa propre hauteur et son débit.
const voix = {
  liste: [], file: [], parleur: null, actif: true, enCours: false,
  FEMMES: /denise|eloise|hortense|julie|brigitte|vivienne|celeste|coralie|jacqueline|yvette|josephine|amelie|audrey|aurelie|marie|virginie|google fran|female|femme|sylvie|ariane|charline|léa|lea\b/i,
  HOMMES: /henri|paul|remy|rémy|alain|claude|jerome|jérôme|maurice|yves|thierry|antoine|jean|fabrice|gerard|thomas|nicolas|male|homme|guillaume|daniel|mathieu|fabien/i,
  charger() {
    if (!('speechSynthesis' in window)) return;
    const fr = speechSynthesis.getVoices().filter((v) => /^fr/i.test(v.lang));
    // Les voix « naturelles » (Edge) d'abord, puis les voix de France avant celles du Canada, de Belgique ou de Suisse.
    const note = (v) => (/natural|online|neural/i.test(v.name) ? 0 : 2) + (/fr-FR/i.test(v.lang) ? 0 : 1);
    this.liste = fr.sort((a, b) => note(a) - note(b));
  },
  debloquer() { if ('speechSynthesis' in window) { const u = new SpeechSynthesisUtterance(''); u.volume = 0; speechSynthesis.speak(u); } },
  pour(id) {
    const a = EQUIPE.agents.find((x) => x.id === id);
    let h = 0; for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    const femmes = this.liste.filter((v) => this.FEMMES.test(v.name)), hommes = this.liste.filter((v) => this.HOMMES.test(v.name) && !this.FEMMES.test(v.name));
    const pool = (a?.voix === 'f' ? femmes : hommes).length ? (a?.voix === 'f' ? femmes : hommes) : this.liste;
    // Les meilleures voix d'abord : deux personnes de même voix se distinguent par la hauteur.
    const v = pool[h % Math.min(pool.length, 3)] ?? null;
    const sansVoixDediee = !(a?.voix === 'f' ? femmes : hommes).length;
    const hauteur = sansVoixDediee ? (a?.voix === 'f' ? 1.25 : 0.75) + ((h >> 3) % 5) * 0.04 : 0.9 + ((h >> 3) % 5) * 0.05;
    return { v, hauteur, debit: 1 + ((h >> 6) % 4) * 0.04 };
  },
  // Chrome coupe les longues phrases : on lit par morceaux d'une ou deux phrases.
  morceaux(texte) { return (texte.match(/[^.!?…]+[.!?…]*\s*/g) ?? [texte]).reduce((acc, m) => { if (acc.length && (acc.at(-1) + m).length < 180) acc[acc.length - 1] += m; else acc.push(m); return acc; }, []).map((x) => x.trim()).filter(Boolean); },
  dire(id, texte, li) { this.file.push({ id, texte, li }); if (!this.enCours) this.suivant(); },
  suivant() {
    const x = this.file.shift();
    if (!x) { this.enCours = false; this.parleur = null; marquerParleur(); salle.apresParole(); return; }
    this.enCours = true; this.parleur = x.id; marquerParleur();
    const p = gens.get(x.id); x.li?.classList.add('dit'); x.li?.scrollIntoView({ block: 'nearest' });
    if (!this.actif || !('speechSynthesis' in window) || !this.liste.length) { // sans voix : la bulle reste le temps de lire
      if (p) direBulle(p, x.texte, 6);
      setTimeout(() => { x.li?.classList.remove('dit'); this.suivant(); }, Math.min(9000, 1800 + x.texte.length * 45));
      return;
    }
    const { v, hauteur, debit } = this.pour(x.id), parts = this.morceaux(x.texte);
    parts.forEach((m, i) => {
      const u = new SpeechSynthesisUtterance(m); u.lang = v?.lang ?? 'fr-FR'; if (v) u.voice = v; u.pitch = hauteur; u.rate = debit;
      u.onstart = () => { if (p) direBulle(p, m, 30); };
      if (i === parts.length - 1) u.onend = u.onerror = () => { if (p) p.bulleFin = performance.now() / 1000 + 1.5; x.li?.classList.remove('dit'); this.suivant(); };
      speechSynthesis.speak(u);
    });
  },
  taire() { this.file = []; if ('speechSynthesis' in window) speechSynthesis.cancel(); this.enCours = false; this.parleur = null; marquerParleur(); },
};
voix.charger(); if ('speechSynthesis' in window) speechSynthesis.addEventListener('voiceschanged', () => voix.charger());
$('sVoix').checked = localStorage.getItem('qg-voix') !== 'non'; voix.actif = $('sVoix').checked;
$('sVoix').addEventListener('change', (e) => { voix.actif = e.target.checked; localStorage.setItem('qg-voix', voix.actif ? 'oui' : 'non'); if (!voix.actif && 'speechSynthesis' in window) speechSynthesis.cancel(); });

const salle = { id: null, r: null, vus: 0, minuteur: null, debut: 0, envoi: false, apresParole() { micro.reprendre(); } };
function ouvrirSalle(r, nouvelle) {
  if (salle.id !== r.id) { salle.id = r.id; salle.r = null; salle.vus = nouvelle ? 0 : -1; $('sFil').replaceChildren(); voix.taire(); }
  $('salle').hidden = false; $('salle').classList.remove('reduite'); $('sReduire').setAttribute('aria-expanded', 'true');
  clearInterval(salle.minuteur); salle.minuteur = setInterval(majSalle, 1200); majSalle();
  if (nouvelle) $('sTexte').focus();
}
function fermerSalle() { (salle.fermeeA ??= []).push(salle.id); clearInterval(salle.minuteur); salle.minuteur = null; $('salle').hidden = true; micro.arreter(); voix.taire(); salle.id = null; }
function couleurDe(id) { const a = EQUIPE.agents.find((x) => x.id === id); return a?.couleur ?? EQUIPE.departements.find((d) => d.id === a?.departement)?.couleur ?? '#857864'; }
function marquerParleur() { for (const s of $('sPresents').children) s.classList.toggle('parle', s.dataset.id === voix.parleur); }
const mm = (ms) => { const s = Math.max(0, Math.floor(ms / 1000)); return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };
async function majSalle(donnee) {
  if (!salle.id) return;
  const r = donnee?.id === salle.id ? donnee : await appel(`/api/reunions/${salle.id}`).catch(() => null);
  if (!r || r.id !== salle.id) return;
  salle.r = r;
  const fini = !['en cours', 'compte rendu'].includes(r.etat);
  $('sTitre').textContent = r.sujet ? `Stand-up · ${r.sujet.slice(0, 28)}${r.sujet.length > 28 ? '…' : ''}` : 'Stand-up';
  $('sChrono').textContent = mm((r.fin ? Date.parse(r.fin) : Date.now()) - Date.parse(r.debut));
  $('sCout').textContent = `${dollars(r.cout)}`;
  const ids = r.participants.join(',');
  if ($('sPresents').dataset.ids !== ids) {
    $('sPresents').dataset.ids = ids;
    $('sPresents').replaceChildren(...r.participants.map((id) => el('span', { 'data-id': id, style: `--c:${couleurDe(id)}` }, nomDe(id))));
    marquerParleur();
  }
  // Les nouvelles répliques : on les affiche, et celles des agents sont dites à voix haute.
  const fil = r.fil ?? [];
  if (salle.vus === -1) salle.vus = fil.length; // fenêtre rouverte : on ne relit pas ce qui a déjà été dit
  if ($('sFil').children.length !== fil.length) {
    const deja = $('sFil').children.length;
    for (const [i, m] of fil.entries()) {
      if (i < deja) continue;
      const qui = m.de === 'aba' ? 'Toi' : m.de === 'qg' ? 'QG' : `${nomDe(m.de)} · ${EQUIPE.departements.find((d) => d.id === EQUIPE.agents.find((a) => a.id === m.de)?.departement)?.nom ?? ''}`;
      const li = el('li', { class: m.de === 'aba' || m.de === 'qg' ? m.de : '', style: `--c:${couleurDe(m.de)}` }, el('strong', {}, qui), m.texte);
      $('sFil').append(li);
      if (i >= salle.vus && m.de !== 'aba' && m.de !== 'qg') voix.dire(m.de, m.texte, li);
    }
    salle.vus = Math.max(salle.vus, fil.length);
    $('sFil').lastElementChild?.scrollIntoView({ block: 'nearest' });
  }
  const statut = r.occupe ? r.occupe.replace('Ils réfléchissent', fil.at(-1)?.de === 'aba' ? 'L\'équipe réfléchit' : 'Ils réfléchissent')
    : voix.enCours ? `${nomDe(voix.parleur)} parle…` : fini ? '' : micro.ouvert ? 'Micro ouvert : parle, j\'envoie après un silence.' : (r.coutEchanges ?? 0) >= r.plafondEchanges ? `Plafond des échanges atteint (${r.plafondEchanges} $) : termine la réunion pour le compte rendu.` : 'À toi : écris ou appuie sur Parler.';
  $('sStatut').textContent = statut; $('sStatut').classList.toggle('attente', Boolean(r.occupe));
  const bloque = Boolean(r.occupe) || r.etat !== 'en cours' || salle.envoi;
  $('sEnvoyer').disabled = bloque; $('sBSynthese').disabled = bloque || !fil.length; $('sTerminer').disabled = r.etat !== 'en cours' || (Boolean(r.occupe) && r.occupe !== 'Synthèse…');
  $('sForm').hidden = r.etat !== 'en cours'; $('sBSynthese').hidden = $('sTerminer').hidden = r.etat !== 'en cours'; $('sMainsLibresL').hidden = !micro.dispo || r.etat !== 'en cours';
  $('sSynthese').hidden = !r.synthese || fini;
  if (r.synthese && !fini) { if ($('sSynthese').dataset.a !== r.syntheseA) { $('sSynthese').dataset.a = r.syntheseA; $('sSyntheseTexte').replaceChildren(...markdown(r.synthese)); $('sSynthese').open = true; } }
  if (r.etat === 'en cours' && !r.occupe && !voix.enCours) micro.reprendre();
  else if (r.occupe) micro.pause();
  // La fin : le compte rendu dans la fenêtre, et le mail.
  $('sFin').hidden = r.etat === 'en cours';
  if (r.etat === 'compte rendu') { $('sCompteRendu').replaceChildren(el('p', {}, 'Le compte rendu s\'écrit (une à deux minutes)…')); $('sMail').textContent = ''; }
  if (fini) {
    clearInterval(salle.minuteur); salle.minuteur = r.mail?.etat === 'envoi' ? setInterval(majSalle, 2000) : null; micro.arreter();
    if ($('sCompteRendu').dataset.id !== r.id + (r.compteRendu ?? '').length) { $('sCompteRendu').dataset.id = r.id + (r.compteRendu ?? '').length; $('sCompteRendu').replaceChildren(...markdown(r.compteRendu || 'Pas de compte rendu.')); }
    const m = r.mail ?? {};
    $('sMail').textContent = { 'envoyé': `Compte rendu envoyé par mail à ${m.a}.`, envoi: 'Envoi du mail…', 'échec': `Le mail n'est pas parti : ${m.erreur}`, 'non configuré': 'Envoi automatique pas encore réglé (config.json → mail). En attendant : Ouvrir le mail.' }[m.etat] ?? (r.etat === 'terminée' ? '' : 'Réunion interrompue.');
    $('sRenvoyer').hidden = !(r.etat === 'terminée' && r.mailPret && m.etat !== 'envoi');
    $('sRenvoyer').textContent = m.etat === 'envoyé' ? 'Renvoyer le mail' : 'Réessayer l\'envoi';
    const lien = $('sOuvrirMail'); lien.hidden = !(r.etat === 'terminée' && m.etat !== 'envoyé');
    if (!lien.hidden) lien.href = `mailto:${encodeURIComponent(m.a ?? '')}?subject=${encodeURIComponent(r.sujetMail ?? 'Compte rendu de réunion')}&body=${encodeURIComponent((r.compteRendu ?? '').slice(0, 1800))}`;
    $('sVoirTaches').hidden = !(r.tachesProposees ?? []).length;
    if (!$('reunion').hidden) { attendreCR = true; chargerReunions(); }
  }
}
async function envoyerSalle(texte) {
  texte = texte.trim(); if (!texte || !salle.id || salle.envoi) return;
  salle.envoi = true; voix.taire(); micro.pause();
  try { await majSalle(await appel(`/api/reunions/${salle.id}/message`, { texte })); }
  catch (err) { $('sStatut').textContent = err.message; }
  salle.envoi = false; majSalle();
}
$('sForm').addEventListener('submit', (e) => { e.preventDefault(); const t = $('sTexte').value; $('sTexte').value = ''; envoyerSalle(t); });
$('sBSynthese').addEventListener('click', async () => { try { await majSalle(await appel(`/api/reunions/${salle.id}/synthese`, {})); } catch (err) { $('sStatut').textContent = err.message; } });
$('sTerminer').addEventListener('click', async () => {
  micro.arreter(); voix.taire();
  try {
    const r = await appel(`/api/reunions/${salle.id}/terminer`, {}); clearInterval(salle.minuteur);
    leverSeance(); salle.minuteur = setInterval(majSalle, 2000); majSalle(r); rafraichir(); }
  catch (err) { $('sStatut').textContent = err.message; }
});
// Fin de la réunion = la séance est levée : chacun retourne à son poste pendant que le compte rendu s'écrit.
function leverSeance() {
  for (const id of [...invites]) { invites.delete(id); quitterReunion(gens.get(id)); }
  for (const a of EQUIPE.agents) { const c = $(`inv-${a.id}`); if (c) c.checked = false; }
  $('sStatut').textContent = 'Séance levée : chacun retourne à son poste. Le compte rendu s\'écrit…';
}
$('sRenvoyer').addEventListener('click', async (e) => { e.target.disabled = true; try { majSalle(await appel(`/api/reunions/${salle.id}/mail`, {})); } catch (err) { $('sMail').textContent = err.message; } e.target.disabled = false; });
$('sFermer').addEventListener('click', () => { const r = salle.r; fermerSalle(); if (r && !r.compteRendu) return; ouvrirVolet('reunion'); chargerReunions(); });
$('sVoirTaches').addEventListener('click', () => { const r = salle.r; fermerSalle(); ouvrirVolet('reunion'); if (r) afficherReunion(r); chargerReunions(); $('fProposees').scrollIntoView({ block: 'start' }); });
$('sReduire').addEventListener('click', () => { const reduite = $('salle').classList.toggle('reduite'); $('sReduire').setAttribute('aria-expanded', String(!reduite)); $('sReduire').textContent = reduite ? '+' : '–'; });
// On déplace la fenêtre en la tenant par son en-tête.
{
  let prise = null;
  $('sTete').addEventListener('pointerdown', (e) => { if (e.target.closest('button')) return; const b = $('salle').getBoundingClientRect(); prise = [e.clientX - b.left, e.clientY - b.top]; $('sTete').setPointerCapture(e.pointerId); });
  $('sTete').addEventListener('pointermove', (e) => {
    if (!prise) return; const s = $('salle');
    s.style.left = `${Math.min(innerWidth - 120, Math.max(0, e.clientX - prise[0]))}px`; s.style.top = `${Math.min(innerHeight - 50, Math.max(0, e.clientY - prise[1]))}px`;
  });
  $('sTete').addEventListener('pointerup', () => { prise = null; });
}

// Le micro de la réunion : « Parler » pour dicter un message (on rappuie pour l'envoyer),
// ou « Micro ouvert » pour parler librement : le message part après un court silence, et le micro se coupe pendant qu'ils répondent.
const micro = {
  Reco: window.SpeechRecognition || window.webkitSpeechRecognition, reco: null, ouvert: false, enPause: false, texte: '', silence: null,
  get dispo() { return Boolean(this.Reco); },
  demarrer(continu) {
    if (!this.Reco || this.reco) return;
    const reco = new this.Reco(); this.reco = reco; reco.lang = 'fr-FR'; reco.interimResults = true; reco.continuous = true;
    this.texte = ''; const base = continu ? '' : ($('sTexte').value ? `${$('sTexte').value} ` : '');
    reco.onresult = (ev) => {
      let final = '', provisoire = '';
      for (const x of ev.results) (x.isFinal ? (final += x[0].transcript) : (provisoire += x[0].transcript));
      this.texte = final; $('sTexte').value = base + final + provisoire;
      if (continu) { clearTimeout(this.silence); this.silence = setTimeout(() => this.envoyerDicte(), provisoire ? 2200 : 1300); }
    };
    reco.onerror = (ev) => { if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') { this.ouvert = false; $('sMainsLibres').checked = false; $('sStatut').textContent = 'Micro refusé par le navigateur : autorise-le (icône à gauche de l\'adresse).'; } };
    reco.onend = () => {
      this.reco = null; this.majBouton();
      if (!continu && $('sParler').dataset.envoyer === 'oui') { $('sParler').dataset.envoyer = ''; const t = $('sTexte').value; $('sTexte').value = ''; envoyerSalle(t); }
      else if (this.ouvert && !this.enPause) setTimeout(() => this.reprendre(), 300); // Chrome coupe après un long silence : on relance
    };
    try { reco.start(); } catch { this.reco = null; }
    this.majBouton();
  },
  envoyerDicte() { const t = $('sTexte').value.trim(); if (!t || !this.ouvert) return; $('sTexte').value = ''; this.pause(); envoyerSalle(t); },
  pause() { this.enPause = true; clearTimeout(this.silence); if (this.reco) { this.reco.onresult = null; this.reco.abort(); } },
  reprendre() { this.enPause = false; if (this.ouvert && !this.reco && !voix.enCours && !salle.envoi && salle.r?.etat === 'en cours' && !salle.r?.occupe) this.demarrer(true); },
  arreter() { this.ouvert = false; $('sMainsLibres').checked = false; this.pause(); this.majBouton(); },
  majBouton() { const actif = Boolean(this.reco) && !this.ouvert; $('sParler').setAttribute('aria-pressed', String(actif)); $('sParler').textContent = actif ? 'Envoyer la voix' : 'Parler'; $('sParler').disabled = this.ouvert; },
};
if (micro.dispo) {
  $('sParler').hidden = false;
  $('sParler').addEventListener('click', () => {
    if (micro.reco) { $('sParler').dataset.envoyer = 'oui'; micro.reco.stop(); return; }
    voix.taire(); micro.demarrer(false);
  });
  $('sMainsLibres').addEventListener('change', (e) => { micro.ouvert = e.target.checked; if (micro.ouvert) { micro.enPause = false; micro.reprendre(); } else micro.pause(); micro.majBouton(); majSalle(); });
}

// ---------- Barre de commande : écrire ou dicter au QG ----------
function remplirCibles() {
  const rep = EQUIPE.agents.find((a) => a.id === EQUIPE.repartiteur);
  $('cCible').replaceChildren(el('option', { value: '' }, `${rep.nom} \u2665\uFE0E répartit ta demande`),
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
  if (!cible) { demander(texte, e.submitter); return; }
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
    for (const id of etat.managersEnPlan ?? []) direBulle(gens.get(id), 'Je répartis à mon équipe…', 3.5);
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
    if (match && (Object.keys(etat.agents).length || etat.reunion)) finirMatch(true); // le travail passe avant le match
    if (Object.keys(etat.agents).length || etat.reunion) calmeDepuis = performance.now() / 1000;
    organiserCercles(etat.agents);
    const r = etat.reunion; const avant = reunionEnCours; reunionEnCours = Boolean(r);
    if (r?.etat === 'en cours') { for (const id of r.participants) if (!invites.has(id)) inviter([id], false, true); }
    if (r && salle.id !== r.id && !salle.fermeeA?.includes(r.id)) ouvrirSalle({ id: r.id }, false); // réunion en cours (page rechargée) : la fenêtre revient
    $('bReunion').textContent = reunionEnCours ? 'Réunion en cours…' : 'Réunion';
    $('bCommencer').disabled = reunionEnCours || !invites.size; $('bLever').disabled = reunionEnCours;
    if (avant && !reunionEnCours) { attendreCR = true; if (!$('reunion').hidden) chargerReunions(); }
    if (agentOuvert) { majEnCours(); if (!$('vTache').hidden) chargerTaches(); }
    if (!$('bureau').hidden) chargerToutes();
    if (!$('reunion').hidden && reunionEnCours) chargerReunions();
    if (journalOuvert) majJournal();
    if (!$('resultats').hidden) chargerResultats();
  } catch { /* serveur arrêté : on réessaie au prochain tour */ }
}

// ---------- Les matchs de détente entre équipes ----------
// Le terrain est pris : réunion (prévue ou en cours), tâches en cours ou en attente, répartition en cours,
// ou des agents encore assis en cercle (ou en route) sur le terrain.
function terrainOccupe() {
  if (reunionEnCours || etat.reunion || repartitionEnCours || Object.keys(etat.agents ?? {}).length) return true;
  const maintenant = performance.now() / 1000;
  for (const p of gens.values()) {
    if (p.enMatch) continue;
    if (p.enReunion || p.travail || p.mission || p.missionCle || p.etat === 'collabore' || maintenant < (p.finiJusqua ?? 0)) return true;
  }
  return false;
}
const dispo = (p) => !p.enReunion && !p.enMatch && !p.travail && !p.mission && ['poste', 'arrive', 'pause', 'banc'].includes(p.etat);
const FORMATIONS = {
  foot: [[-20, 0], [-12, -6], [-12, 6], [-5, 0]], hand: [[-20, 0], [-12, -6], [-12, 6], [-6, 0]],
  basket: [[-14, -5], [-14, 5], [-8, 0]], volley: [[-8, -5], [-8, 5], [-3, 0]],
};
function choisirEquipes() {
  const conf = SPORTS[sportActuel];
  const equipes = EQUIPE.departements.map((d) => ({ d, libres: [...gens.values()].filter((p) => p.dep.id === d.id && dispo(p)) }))
    .filter((e) => e.libres.length >= 2).sort(() => Math.random() - 0.5);
  if (equipes.length < 2) return null;
  const n = Math.min(conf.joueurs, equipes[0].libres.length, equipes[1].libres.length);
  return [equipes[0], equipes[1]].map((e) => ({ dep: e.d, joueurs: e.libres.slice(0, n) }));
}
function lancerMatch(forcer) {
  if (match) return 'Un match est déjà en cours.';
  if (terrainOccupe()) return 'Le terrain est pris : des agents y travaillent, ou une réunion est en cours.';
  const equipes = choisirEquipes(); if (!equipes) return 'Pas assez de joueurs libres pour un match.';
  const ballon = ballons.find((b) => b.userData.sport === sportActuel);
  match = { sport: sportActuel, equipes, scores: [0, 0], ballon, debut: null, duree: forcer ? 75 : hasard(60, 90), porteur: null, prochain: 0, presents: 0 };
  equipes.forEach((eq, cote) => eq.joueurs.forEach((p, k) => {
    const [fx, fz] = FORMATIONS[sportActuel][k], s = cote === 0 ? 1 : -1;
    p.enMatch = true; p.cote = cote; p.posteJeu = new THREE.Vector3(fx * s, 0, fz * s); p.cibleJeu = p.posteJeu.clone();
    libererSiege(p); p.tasse.visible = false; p.presse = true;
    direBulle(p, cote === 0 ? `Allez ${eq.dep.nom} !` : 'On va gagner !', 3);
    allerA(p, 'terrain', p.posteJeu, cote === 0 ? Math.PI / 2 : -Math.PI / 2, () => { if (p.enMatch && match) { p.etat = 'joue'; match.presents += 1; } else rentrer(p); }, lieuTerrain(p.posteJeu));
  }));
  lancerBallon(ballon, new THREE.Vector3(0, ballon.userData.r, 0), 2, 3);
  majTableau(); return null;
}
function finirMatch(interrompu) {
  const m = match; if (!m) return; match = null;
  const [a, b] = m.equipes;
  if (m.debut) appel('/api/matchs', { sport: m.sport, equipeA: a.dep.id, equipeB: b.dep.id, scoreA: m.scores[0], scoreB: m.scores[1], interrompu }).then(() => { if (!$('matchs').hidden) chargerMatchs(); }).catch(() => {});
  for (const eq of m.equipes) for (const p of eq.joueurs) {
    p.enMatch = false;
    if (!interrompu) direBulle(p, m.scores[eq === a ? 0 : 1] > m.scores[eq === a ? 1 : 0] ? 'Victoire !' : m.scores[0] === m.scores[1] ? 'Match nul' : 'Revanche demain', 4);
    if (!p.enReunion && p.etat !== 'marche') { if (!interrompu && Math.random() < 0.5 && allerBuvette(p, hasard(15, 30))) continue; rentrer(p); }
  }
  rangerBallons(); majTableau();
}
// Le jeu : passes, tirs et buts, à grands traits.
function jouerMatch(dt) {
  const m = match; if (!m) return;
  const tous = m.equipes.flatMap((e) => e.joueurs), maintenant = performance.now() / 1000;
  if (!m.debut) { if (m.presents >= tous.length || tous.every((p) => p.etat === 'joue')) { m.debut = maintenant; m.porteur = m.equipes[0].joueurs.at(-1); m.prochain = maintenant + 1; } else return; }
  if (maintenant - m.debut > m.duree) { finirMatch(false); return; }
  const b = m.ballon, conf = SPORTS[m.sport];
  // le porteur garde le ballon ; les autres suivent le jeu
  for (const p of tous) {
    const s = p.cote === 0 ? 1 : -1, versBallon = b.position.x * 0.35;
    p.cibleJeu.set(m.sport === 'volley' ? Math.min(-1.5, Math.max(-10, p.posteJeu.x * s + versBallon * s)) * s : p.posteJeu.x + versBallon + hasard(-0.05, 0.05), 0, p.posteJeu.z + (b.position.z - p.posteJeu.z) * 0.25);
  }
  if (m.porteur && !b.userData.vol) {
    const p = m.porteur.g.position;
    b.position.set(p.x + (m.porteur.cote === 0 ? 0.6 : -0.6), m.sport === 'basket' ? b.userData.r + Math.abs(Math.sin(maintenant * 7)) * 0.9 : m.sport === 'foot' ? b.userData.r : 1.3, p.z);
  }
  if (maintenant < m.prochain || b.userData.vol || !m.porteur) return;
  const porteur = m.porteur, cote = porteur.cote, coequipiers = m.equipes[cote].joueurs.filter((x) => x !== porteur);
  const s = cote === 0 ? 1 : -1, tir = Math.random() < (m.sport === 'volley' ? 0.55 : 0.35);
  if (!tir && coequipiers.length) { // passe
    const r = coequipiers[Math.floor(Math.random() * coequipiers.length)]; m.porteur = null;
    lancerBallon(b, r.g.position.clone().setY(1), 0.7, m.sport === 'foot' ? 0.4 : 1.5); b.userData.vol.fini = () => { m.porteur = r; };
    m.prochain = maintenant + hasard(0.9, 1.8); return;
  }
  // tir (ou attaque au volley)
  const marque = Math.random() < conf.chance;
  const cible = m.sport === 'basket' ? new THREE.Vector3(s * 21.25, 3.2, 0) : m.sport === 'volley' ? new THREE.Vector3(s * hasard(3, 11), b.userData.r, hasard(-10, 10))
    : new THREE.Vector3(s * 22.2, m.sport === 'foot' ? 0.6 : 1, marque ? hasard(-1.2, 1.2) : (Math.random() < 0.5 ? -1 : 1) * hasard(3.5, 6));
  m.porteur = null; lancerBallon(b, cible, 0.9, m.sport === 'foot' ? 1 : 2.5);
  b.userData.vol.fini = () => {
    const adverses = m.equipes[1 - cote].joueurs;
    if (marque) { m.scores[cote] += conf.points(); direBulle(porteur, conf.but, 3); majTableau(); }
    else direBulle(adverses[0], m.sport === 'volley' ? 'Défendu !' : 'Arrêté !', 2);
    const repart = adverses[Math.floor(Math.random() * adverses.length)];
    if (marque) lancerBallon(b, repart.g.position.clone().setY(1), 1, 2); else lancerBallon(b, repart.g.position.clone().setY(1), 0.7, 1);
    b.userData.vol.fini = () => { m.porteur = repart; };
  };
  m.prochain = maintenant + hasard(1.5, 2.5);
}
function animerJoueur(p, t, dt) {
  tmp.subVectors(p.cibleJeu, p.g.position); tmp.y = 0; const dist = tmp.length();
  if (dist > 0.15) { p.g.position.addScaledVector(tmp.normalize(), Math.min(dist, 6.5 * dt)); const sv = Math.sin(t * 14 + p.phase); p.brasG.rotation.x = sv * 0.9; p.brasD.rotation.x = -sv * 0.9; p.g.position.y = Math.abs(sv) * 0.15; }
  else { p.g.position.y = 0; p.brasG.rotation.x = p.brasD.rotation.x = 0; }
  if (match) p.g.rotation.y = angleVers(p.g.position, match.ballon.position);
}
// Quand personne ne travaille, un match se lance de temps en temps (rarement : toutes les 20 à 40 min),
// jamais pendant une réunion ni quand une tâche occupe le terrain, et pas avant 10 min de calme.
const CALME_AVANT_MATCH = 600;
let prochainMatch = performance.now() / 1000 + hasard(600, 1200), prochainTerrain = performance.now() / 1000 + hasard(600, 1200);
setInterval(() => {
  if (!EQUIPE) return;
  const maintenant = performance.now() / 1000, occupe = terrainOccupe();
  if (occupe) calmeDepuis = maintenant;
  if (match && occupe) { finirMatch(true); return; } // le travail et les réunions passent avant le match
  if (doux.matches) return;
  const libre = !match && !occupe;
  if (libre && maintenant > prochainTerrain) { const autres = Object.keys(SPORTS).filter((x) => x !== sportActuel); changerTerrain(autres[Math.floor(Math.random() * autres.length)]); prochainTerrain = maintenant + hasard(900, 1800); majTableau(); }
  if (libre && maintenant > prochainMatch && maintenant - calmeDepuis > CALME_AVANT_MATCH) { lancerMatch(false); prochainMatch = maintenant + hasard(1200, 2400); }
}, 5000);
// Le tableau d'affichage montre le match en cours, sinon l'activité du QG.
function majTableau() { dessinerTableau(etat); }
setInterval(() => { if (match?.debut) majTableau(); }, 1000);
// Volet des matchs : classement et derniers résultats
async function chargerMatchs() {
  const liste = await appel('/api/matchs').catch(() => []);
  const t = new Map(EQUIPE.departements.map((d) => [d.id, { d, j: 0, v: 0, n: 0, p: 0, pts: 0 }]));
  for (const x of liste) {
    if (x.interrompu) continue;
    const a = t.get(x.equipeA), b = t.get(x.equipeB); if (!a || !b) continue;
    a.j++; b.j++;
    if (x.scoreA > x.scoreB) { a.v++; b.p++; a.pts += 3; } else if (x.scoreA < x.scoreB) { b.v++; a.p++; b.pts += 3; } else { a.n++; b.n++; a.pts++; b.pts++; }
  }
  const lignes = [...t.values()].filter((x) => x.j).sort((x, y) => y.pts - x.pts || y.v - x.v);
  $('classement').replaceChildren(el('tr', {}, ...['Équipe', 'J', 'V', 'N', 'D', 'Pts'].map((h) => el('th', {}, h))),
    ...(lignes.length ? lignes.map((x) => el('tr', {}, el('td', { style: `color:${x.d.couleur}` }, x.d.nom), el('td', {}, x.j), el('td', {}, x.v), el('td', {}, x.n), el('td', {}, x.p), el('td', {}, el('strong', {}, x.pts))))
      : [el('tr', {}, el('td', { colspan: 6 }, 'Aucun match joué pour l\'instant.'))]));
  const nom = (id) => EQUIPE.departements.find((d) => d.id === id)?.nom ?? id;
  $('derniersMatchs').replaceChildren(...liste.slice(0, 30).map((x) => el('li', {},
    el('span', {}, `${heure(x.fin)} · ${SPORTS[x.sport]?.nom ?? x.sport}${x.interrompu ? ' · interrompu' : ''}`),
    el('span', {}, `${nom(x.equipeA)} `, el('span', { class: 'score' }, `${x.scoreA} – ${x.scoreB}`), ` ${nom(x.equipeB)}`))));
  $('mEtat').textContent = match ? `En cours : ${SPORTS[match.sport].nom}, ${match.equipes[0].dep.nom} ${match.scores[0]} – ${match.scores[1]} ${match.equipes[1].dep.nom}.` : `Terrain du moment : ${SPORTS[sportActuel].nom}. Quand personne ne travaille, les équipes se détendent ici.`;
}
$('bMatchs').addEventListener('click', () => { ouvrirVolet('matchs'); chargerMatchs(); });
$('bMatchMaintenant').addEventListener('click', () => { const pb = lancerMatch(true); $('mEtat').textContent = pb ?? 'Coup d\'envoi ! Les joueurs rejoignent le terrain.'; if (!pb) voler(new THREE.Vector3(0, 0, 0), 40); });
$('bChangerTerrain').addEventListener('click', () => {
  if (match) { $('mEtat').textContent = 'Un match est en cours : on change de terrain après.'; return; }
  const ordre = Object.keys(SPORTS); changerTerrain(ordre[(ordre.indexOf(sportActuel) + 1) % ordre.length]); majTableau(); chargerMatchs();
});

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
    const deLaMer = dehors > posEnseigne.length() && cam.position.x * posEnseigne.x + cam.position.z * posEnseigne.z > posEnseigne.x ** 2 + posEnseigne.z ** 2;
    const genant = deLaMer && cam.position.distanceTo(posEnseigne) < 42;
    e.position.y += ((deLaMer ? BAS_ENSEIGNE : e.userData.haut) - e.position.y) * 0.15;
    e.material.opacity += ((genant ? 0.06 : 1) - e.material.opacity) * 0.15;
  }
  animerBallons(dt); jouerMatch(dt); tournerLogo(t, cam); animerDecor(t, cam, doux);
  for (const p of gens.values()) { animer(p, t, dt); if (p.bulle.visible && maintenant > p.bulleFin) p.bulle.visible = false; }
  R.render(scene, cam);
}
setInterval(() => vivre(performance.now() / 1000), 1000);
addEventListener('resize', () => { cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); R.setSize(innerWidth, innerHeight); cadrer(); });
R.setSize(innerWidth, innerHeight);

await document.fonts.load('900 64px "Big Shoulders Display"').catch(() => {});
const tournerLogo = poserLogo(scene, doux); // après les polices : le logo est écrit avec
dessinerTableau({});
await construire();
cadrer(); reculer();
rafraichir(); setInterval(rafraichir, 2500);
boucle();
