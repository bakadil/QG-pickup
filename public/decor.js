// Le décor du campus : le logo Pick'Up lumineux, les espaces verts, les circuits, et l'univers de chaque équipe
// (panneau dessiné derrière le bâtiment, objets géants sur les côtés). Aucune règle ici, seulement du décor.
import * as THREE from './vendor/three/three.module.min.js';

const CRAIE = '#F3EDE0', FOND = '#16130F', ALERTE = '#F25A5C';
const TITRE = '"Big Shoulders Display", Impact, sans-serif';
const TAU = Math.PI * 2;
const animations = []; // (t) => void, appelées à chaque image

// ---------- Petits outils ----------
const matieres = new Map();
function mat(c, o = {}) {
  const cle = `${c}|${JSON.stringify(o)}`;
  if (!matieres.has(cle)) matieres.set(cle, new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, ...o }));
  return matieres.get(cle);
}
const lumineux = (c, i = 0.7) => mat(c, { emissive: c, emissiveIntensity: i });
function poseMaille(g, geo, m, x = 0, y = 0, z = 0) {
  const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); return o;
}
// Un pavé posé sur y (comme dans app.js), un cylindre posé sur y, une boule centrée.
const pave = (g, w, h, d, m, x = 0, y = 0, z = 0) => poseMaille(g, new THREE.BoxGeometry(w, h, d), m, x, y + h / 2, z);
const cyl = (g, r1, r2, h, m, x = 0, y = 0, z = 0, n = 24) => poseMaille(g, new THREE.CylinderGeometry(r1, r2, h, n), m, x, y + h / 2, z);
const boule = (g, r, m, x = 0, y = 0, z = 0) => poseMaille(g, new THREE.SphereGeometry(r, 24, 16), m, x, y, z);
const anneau = (g, r, e, m, x = 0, y = 0, z = 0, angle = TAU) => poseMaille(g, new THREE.TorusGeometry(r, e, 10, 40, angle), m, x, y, z);
function extrude(g, points, epaisseur, m, x = 0, y = 0, z = 0) {
  const f = points instanceof THREE.Shape ? points : new THREE.Shape(points.map(([a, b]) => new THREE.Vector2(a, b)));
  return poseMaille(g, new THREE.ExtrudeGeometry(f, { depth: epaisseur, bevelEnabled: false, curveSegments: 20 }), m, x, y, z);
}
function toile(w, h, dessiner) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; dessiner(cv.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
// Un écran dessiné, posé sur une face : il brille un peu, comme un vrai écran.
function ecran(g, w, h, texture, x, y, z) {
  const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: texture })); o.position.set(x, y, z); g.add(o); return o;
}
// Pose à plat, au ras du sol ; « niveau » évite que les surfaces superposées scintillent vues de loin.
function aPlat(scene, geo, couleur, niveau) {
  const o = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: couleur, roughness: 1, polygonOffset: true, polygonOffsetFactor: -niveau, polygonOffsetUnits: -niveau * 4 }));
  o.rotation.x = -Math.PI / 2; o.position.y = 0.015 * niveau; o.receiveShadow = true; scene.add(o); return o;
}
const polaire = (a, r, y = 0) => new THREE.Vector3(Math.sin(a) * r, y, Math.cos(a) * r);

// ---------- Le logo Pick'Up ----------
// Mêmes formes que le logo de l'écran de connexion (Pickup-Web, packages/shared, logo-e8.ts) : six balles autour du « +1 ».
const MARQUE = [
  { rond: [0, -52, 20], plein: 'craie' },
  { trace: 'M0 -72 L0 -32', trait: 'fond', epaisseur: 2.6 },
  { trace: 'M-20 -52 L20 -52', trait: 'fond', epaisseur: 2.6 },
  { trace: 'M-14 -66 Q0 -52 -14 -38', trait: 'fond', epaisseur: 2.6 },
  { trace: 'M14 -66 Q0 -52 14 -38', trait: 'fond', epaisseur: 2.6 },
  { rond: [45.03, -26, 20], trait: 'alerte', epaisseur: 3.2, tirets: [7, 3.5] },
  { trace: 'M37.03 -26 L47.03 -26', trait: 'craie', epaisseur: 3.6 },
  { trace: 'M42.03 -31 L42.03 -21', trait: 'craie', epaisseur: 3.6 },
  { trace: 'M53.03 -35 L53.03 -17 M53.03 -35 L49.53 -31.5', trait: 'craie', epaisseur: 3.6 },
  { rond: [45.03, 26, 20], plein: 'craie' },
  { trace: 'M29.03 10 Q47.03 26 29.03 42', trait: 'fond', epaisseur: 3.2 },
  { trace: 'M61.03 10 Q43.03 26 61.03 42', trait: 'fond', epaisseur: 3.2 },
  { rond: [0, 52, 20], plein: 'craie' },
  { trace: 'M0 32 Q-3 52 -14 66', trait: 'fond', epaisseur: 2.8 },
  { trace: 'M0 32 Q3 52 14 66', trait: 'fond', epaisseur: 2.8 },
  { trace: 'M-14 66 Q0 60 14 66', trait: 'fond', epaisseur: 2.8 },
  { rond: [-45.03, 26, 20], plein: 'craie' },
  { trace: 'M-45.03 19 L-38.37 23.84 L-40.92 31.66 L-49.14 31.66 L-51.69 23.84 Z', plein: 'fond' },
  { trace: 'M-45.03 19 L-45.03 7', trait: 'fond', epaisseur: 2.2 },
  { trace: 'M-38.37 23.84 L-26.96 20.13', trait: 'fond', epaisseur: 2.2 },
  { trace: 'M-40.92 31.66 L-33.86 41.37', trait: 'fond', epaisseur: 2.2 },
  { trace: 'M-49.14 31.66 L-56.2 41.37', trait: 'fond', epaisseur: 2.2 },
  { trace: 'M-51.69 23.84 L-63.1 20.13', trait: 'fond', epaisseur: 2.2 },
  { rond: [-45.03, -26, 20], plein: 'craie' },
  { trace: 'M-65.03 -30 Q-45.03 -40 -25.03 -30', trait: 'fond', epaisseur: 2.8 },
  { trace: 'M-65.03 -18 Q-45.03 -28 -25.03 -18', trait: 'fond', epaisseur: 2.8 },];
const ROLES = { craie: CRAIE, fond: '#211C17', alerte: ALERTE };
function dessinerMarque(k, cx, cy, taille) {
  k.save(); k.translate(cx, cy); k.scale(taille / 148, taille / 148); k.lineCap = k.lineJoin = 'round';
  for (const f of MARQUE) {
    const p = f.trace ? new Path2D(f.trace) : new Path2D(); if (f.rond) p.arc(...f.rond, 0, TAU);
    if (f.plein) { k.fillStyle = ROLES[f.plein]; k.fill(p); }
    if (f.trait) { k.strokeStyle = ROLES[f.trait]; k.lineWidth = f.epaisseur; k.setLineDash(f.tirets ?? []); k.stroke(p); }
  }
  k.restore();
}
// La balle en guise d'apostrophe : elle rebondit, puis change de sport tous les cinq rebonds, comme dans l'application.
const BALLES = [
  { couleur: ALERTE, traits: ['M0 -10 V10', 'M-7.5 -6 Q0 0 -7.5 6', 'M7.5 -6 Q0 0 7.5 6'] },
  { couleur: '#FF6A2B', traits: ['M0 -10 V10', 'M-10 0 H10', 'M-7 -7 Q0 0 -7 7', 'M7 -7 Q0 0 7 7'] },
  { couleur: '#D5F03C', traits: ['M-8 -8 Q1 0 -8 8', 'M8 -8 Q-1 0 8 8'] },
  { couleur: '#2D9CDB', traits: ['M-10 -3.5 H10', 'M-10 3.5 H10'] },
  { couleur: '#F2C94C', traits: ['M-10 -2 Q0 -7 10 -2', 'M-10 4 Q0 -1 10 4'] },
];
const textureBalle = (b) => toile(256, 256, (k) => {
  k.translate(128, 128); k.scale(11.5, 11.5); k.fillStyle = b.couleur; k.beginPath(); k.arc(0, 0, 10, 0, TAU); k.fill();
  k.strokeStyle = '#211C17'; k.lineWidth = 1.5; k.lineCap = 'round'; for (const t of b.traits) k.stroke(new Path2D(t));
});
export function poserLogo(scene, doux, hauteur = 47) {
  const W = 2048, H = 520, S = 380, g = new THREE.Group(), police = `900 ${S}px ${TITRE}`;
  const mesure = document.createElement('canvas').getContext('2d'); mesure.font = police;
  const lPick = mesure.measureText('PICK').width, lUp = mesure.measureText('UP').width, cap = mesure.measureText('P').actualBoundingBoxAscent;
  const marque = S * 1.12, balle = S * 0.5, total = marque + S * 0.2 + lPick + S * 0.06 + balle + S * 0.06 + lUp;
  const x0 = (W - total) / 2, base = 70 + cap, xPick = x0 + marque + S * 0.2, xBalle = xPick + lPick + S * 0.06 + balle / 2, xUp = xBalle + balle / 2 + S * 0.06;
  const dessin = (k) => {
    dessinerMarque(k, x0 + marque / 2, base - cap / 2, marque);
    k.font = police; k.fillStyle = CRAIE; k.textBaseline = 'alphabetic'; k.fillText('PICK', xPick, base); k.fillText('UP', xUp, base);
    k.strokeStyle = '#B9AF9D'; k.lineWidth = 8; k.setLineDash([26, 18]); k.beginPath(); k.moveTo(x0, base + 62); k.lineTo(x0 + total, base + 62); k.stroke();
  };
  const L = 80, ech = L / W, face = toile(W, H, dessin), geo = new THREE.PlaneGeometry(L, H * ech);
  const plan = (o, z, ordre) => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ fog: false, toneMapped: false, transparent: true, ...o })); m.position.z = z; m.renderOrder = ordre; g.add(m); return m; };
  // Le halo : le même dessin, flou, qui s'ajoute à la lumière du décor.
  const halo = toile(1024, 512, (k) => {
    for (const [flou, force] of [[50, 1], [24, 0.8], [8, 0.6]]) { k.save(); k.filter = `blur(${flou}px)`; k.globalAlpha = force; k.translate(204, 178); k.scale(616 / W, 616 / W); dessin(k); k.restore(); }
  });
  const lueur = new THREE.Mesh(new THREE.PlaneGeometry(L * 1024 / 616, L * 512 / 616), new THREE.MeshBasicMaterial({ map: halo, color: 0xffd9a0, fog: false, toneMapped: false, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  lueur.position.z = -1.4; lueur.renderOrder = 10; g.add(lueur);
  for (let i = 5; i >= 1; i--) plan({ map: face, color: 0x9a6a45, alphaTest: 0.4 }, -i * 0.2, 11); // l'épaisseur des lettres
  plan({ map: face }, 0, 12);
  const textures = BALLES.map(textureBalle), cote = balle * ech * 1.11;
  const ball = new THREE.Mesh(new THREE.PlaneGeometry(cote, cote), new THREE.MeshBasicMaterial({ map: textures[0], fog: false, toneMapped: false, transparent: true }));
  const by = (H / 2 - (base - cap / 2)) * ech; ball.position.set((xBalle - W / 2) * ech, by, 0.15); ball.renderOrder = 13; g.add(ball);
  g.position.y = hauteur; scene.add(g);
  // Sa lumière tombe sur le campus : une grande nappe chaude, et une plus légère à la couleur de la balle du moment.
  const nappe = new THREE.PointLight(0xffe2b0, 390, 0, 1.25); nappe.position.y = hauteur - 7; scene.add(nappe);
  const teinte = new THREE.PointLight(ALERTE, 120, 0, 1.25); teinte.position.y = hauteur - 16; scene.add(teinte);
  let rang = 0;
  return (t, cam) => { // le logo se tourne vers la caméra pour rester lisible de partout
    const dx = cam.position.x, dz = cam.position.z, dy = cam.position.y - hauteur;
    g.rotation.set(-Math.atan2(dy, Math.hypot(dx, dz)) * 0.6, Math.atan2(dx, dz), 0, 'YXZ');
    if (doux.matches) return;
    const phase = (t % 1.8) / 1.8, saut = Math.abs(Math.cos(phase * Math.PI)); // un rebond toutes les 1,8 s
    ball.position.y = by + (saut * 0.14 - 0.07) * S * ech; ball.scale.set(1 + (1 - saut) ** 4 * 0.12, 1 - (1 - saut) ** 4 * 0.14, 1);
    ball.rotation.z = -t * TAU / 4;
    const r = Math.floor(t / 9) % BALLES.length;
    if (r !== rang) { rang = r; ball.material.map = textures[r]; teinte.color.set(BALLES[r].couleur); }
    lueur.material.opacity = 0.9 + Math.sin(t * 1.3) * 0.1;
  };
}

// ---------- Espaces verts et circuits ----------
export const R_SENTIER = 70;
// La piste autour du terrain : un rectangle aux coins ronds, parcouru au petit trot.
function contourPiste(l, p, r) {
  const s = new THREE.Shape(); s.moveTo(-l + r, -p); s.lineTo(l - r, -p); s.absarc(l - r, -p + r, r, -Math.PI / 2, 0); s.lineTo(l, p - r); s.absarc(l - r, p - r, r, 0, Math.PI / 2);
  s.lineTo(-l + r, p); s.absarc(-l + r, p - r, r, Math.PI / 2, Math.PI); s.lineTo(-l, -p + r); s.absarc(-l + r, -p + r, r, Math.PI, Math.PI * 1.5); return s;
}
export const PISTE = contourPiste(27.8, 18.8, 10).getSpacedPoints(72).slice(0, -1).map((v) => new THREE.Vector3(v.x, 0, v.y));
const bande = (l, p, r, e) => { const s = contourPiste(l, p, r); s.holes.push(new THREE.Path(contourPiste(l - e, p - e, r - e).getPoints(16))); return new THREE.ShapeGeometry(s, 16); };

export function pelouse(sol, couleurBord) {
  const t = toile(1024, 1024, (k) => {
    k.fillStyle = '#4d7a38'; k.fillRect(0, 0, 1024, 1024);
    k.fillStyle = 'rgba(160,200,90,.10)'; for (let i = 0; i < 1024; i += 64) k.fillRect(i, 0, 32, 1024); // les bandes de tonte
    for (let i = 0; i < 9000; i++) { k.fillStyle = i % 3 ? 'rgba(30,55,20,.22)' : 'rgba(190,215,120,.16)'; k.fillRect(Math.random() * 1024, Math.random() * 1024, 2, 3); }
  });
  sol.material = [new THREE.MeshStandardMaterial({ color: couleurBord, roughness: 1 }), new THREE.MeshStandardMaterial({ map: t, roughness: 1 }), sol.material];
}
// Des objets répétés (arbres, fleurs, lampadaires) dessinés en une fois.
function semer(scene, geo, couleur, places, o = {}) {
  const m = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ roughness: 0.95, flatShading: true, color: couleur ?? 0xffffff, ...o }), places.length), d = new THREE.Object3D();
  places.forEach((p, i) => { d.position.set(p.x, p.y, p.z); d.rotation.set(0, p.a ?? 0, 0); d.scale.set(p.s ?? 1, (p.s ?? 1) * (p.h ?? 1), p.s ?? 1); d.updateMatrix(); m.setMatrixAt(i, d.matrix); if (p.c) m.setColorAt(i, new THREE.Color(p.c)); });
  m.castShadow = m.receiveShadow = true; scene.add(m); return m;
}
// n : nombre de bâtiments ; large : le rang du plus grand (pas de buissons contre ses murs). Les allées passent entre eux ; les bancs, au bord du sentier, regardent la mer.
export function planter(scene, n, { rRoute, obstacles, large = -1 }) {
  const secteur = TAU / n, entre = (i) => (i + 0.5) * secteur, h = (a, b) => a + Math.random() * (b - a);
  // Le sentier derrière les bâtiments, les allées qui y mènent, celles qui vont au terrain, et la piste.
  aPlat(scene, new THREE.RingGeometry(R_SENTIER - 1.1, R_SENTIER + 1.1, 128), 0xb79a6b, 1);
  const allee = (a, r0, r1, l) => { const o = aPlat(scene, new THREE.PlaneGeometry(l, r1 - r0), 0xb79a6b, 1); o.rotation.set(-Math.PI / 2, 0, a); o.position.copy(polaire(a, (r0 + r1) / 2, 0.015)); };
  for (let i = 0; i < n; i++) { allee(entre(i), rRoute + 3, R_SENTIER, 2); allee(i * secteur, 24, rRoute - 3, 2.2); }
  aPlat(scene, bande(30, 21, 12, 4.4), 0xb5563c, 3);
  for (const e of [0.1, 1.5, 2.9, 4.25]) aPlat(scene, bande(30 - e, 21 - e, 12 - e, 0.14), 0xf3ede0, 4);

  const troncs = [], ronds = [], sapins = [], buissons = [], fleurs = [], poteaux = [], lampes = [], rects = [];
  const arbre = (a, r, s = h(0.85, 1.25)) => {
    const { x, z } = polaire(a, r); troncs.push({ x, y: 0.8 * s, z, s }); rects.push([x - 0.3, x + 0.3, z - 0.3, z + 0.3]);
    if (Math.random() < 0.35) for (const [y, k] of [[2, 1.25], [3.1, 0.95], [4, 0.62]]) sapins.push({ x, y: y * s, z, s: s * k, a: h(0, 6), c: '#2f6340' });
    else { const c = ['#5f9a3f', '#77ad48', '#4b8a45', '#94b84e'][Math.floor(h(0, 4))]; for (const [dx, y, dz, k] of [[0, 2.6, 0, 1.3], [0.7, 2.2, 0.3, 0.85], [-0.6, 2.3, -0.4, 0.9]]) ronds.push({ x: x + dx * s, y: y * s, z: z + dz * s, s: s * k, a: h(0, 6), c }); }
  };
  const buisson = (a, r) => { const { x, z } = polaire(a, r); buissons.push({ x, y: 0.25, z, s: h(0.5, 0.85), h: 0.75, a: h(0, 6), c: ['#3f7a3a', '#5b9441'][Math.floor(h(0, 2))] }); };
  const massif = (a, r, couleurs) => { for (let k = 0; k < 16; k++) { const v = polaire(a, r).add(new THREE.Vector3(h(-1.5, 1.5), 0, h(-1.5, 1.5))); fleurs.push({ x: v.x, y: 0.22, z: v.z, s: h(0.8, 1.4), c: couleurs[k % couleurs.length] }); } };
  const lampadaire = (a, r) => { const v = polaire(a, r); poteaux.push({ x: v.x, y: 1.3, z: v.z }); lampes.push({ x: v.x, y: 2.75, z: v.z }); };
  const etangs = [Math.round(n * 0.25), Math.round(n * 0.73)]; // deux bassins, entre la piste et la route
  const teintes = [['#FF7AB6', '#F3EDE0'], ['#F2C94C', '#FF6A2B'], ['#F25A5C', '#F3EDE0'], ['#9DB4E6', '#D5F03C']];
  for (let i = 0; i < n; i++) {
    const m = entre(i), b = i * secteur;
    // au bord de la mer et derrière les panneaux
    for (const da of [-0.36, -0.2, 0.2, 0.36]) if (Math.random() < 0.85) arbre(b + da * secteur + h(-0.012, 0.012), h(73.8, 75));
    for (const da of [-0.32, 0.32]) arbre(b + da * secteur, h(66.4, 67.4), h(0.8, 1.05));
    lampadaire(m + 0.03, R_SENTIER - 1.8); lampadaire(m - 0.045, rRoute + 3.9);
    massif(b + secteur * 0.13, 67, teintes[i % 4]);
    for (const da of [-0.05, 0.05]) if (large !== (da < 0 ? i : (i + 1) % n)) buisson(m + da, h(59, 61));
    // entre la piste et la route, en laissant libres les allées des portes et le tableau d'affichage
    if (Math.abs(Math.PI - m) < 0.2) { massif(m - 0.12, 37.5, teintes[1]); massif(m + 0.12, 37.5, teintes[2]); continue; }
    if (etangs.includes(i)) { bassin(scene, polaire(m, 35.6), rects); massif(m + 0.12, 38.6, teintes[0]); massif(m - 0.12, 38.6, teintes[1]); continue; }
    arbre(m, 37.6); arbre(m + 0.07, 39, 0.8); buisson(m - 0.07, 38.6); buisson(m - 0.03, 35.6); massif(m + 0.035, 34.9, teintes[(i + 2) % 4]);
  }
  semer(scene, new THREE.CylinderGeometry(0.16, 0.24, 1.6, 7), 0x6d4c33, troncs);
  semer(scene, new THREE.IcosahedronGeometry(1, 1), null, ronds); semer(scene, new THREE.ConeGeometry(1.15, 1.7, 8), null, sapins);
  semer(scene, new THREE.IcosahedronGeometry(1, 1), null, buissons); semer(scene, new THREE.IcosahedronGeometry(0.17, 0), null, fleurs);
  semer(scene, new THREE.CylinderGeometry(0.06, 0.09, 2.6, 8), 0x3a3128, poteaux);
  semer(scene, new THREE.SphereGeometry(0.26, 14, 10), 0xffe7b0, lampes, { emissive: 0xffd58a, emissiveIntensity: 1.6 });
  const places = [];
  for (let i = 0; i < n; i += 2) {
    const a = i * secteur + (i === 0 ? 0.08 : 0), g = new THREE.Group(), bois = mat(0x9a6b42), fer = mat(0x2a2622);
    pave(g, 3, 0.12, 0.7, bois, 0, 0.5, 0); pave(g, 3, 0.55, 0.1, bois, 0, 0.75, -0.36); for (const x of [-1.2, 1.2]) pave(g, 0.12, 0.5, 0.6, fer, x, 0, 0);
    g.position.copy(polaire(a, R_SENTIER + 2.2)); g.rotation.y = a; scene.add(g); g.updateMatrixWorld(true); obstacles.push({ groupe: g, rects: [[-1.5, 1.5, -0.4, 0.4]] });
    for (const x of [-0.75, 0.75]) places.push({ pos: g.localToWorld(new THREE.Vector3(x, 0, 0.1)), regard: a, angle: a, libre: true });
  }
  const repere = new THREE.Group(); scene.add(repere); obstacles.push({ groupe: repere, rects });
  return { bancs: places };
}
function bassin(scene, pos, rects) {
  const g = new THREE.Group(); g.position.copy(pos); scene.add(g); rects.push([pos.x - 2.5, pos.x + 2.5, pos.z - 2.5, pos.z + 2.5]);
  cyl(g, 2.9, 3, 0.35, mat(0xb9af9d), 0, 0, 0, 36); const eau = cyl(g, 2.55, 2.55, 0.06, mat(0x3fa3c4, { roughness: 0.15, metalness: 0.2 }), 0, 0.33, 0, 36); eau.castShadow = false;
  cyl(g, 0.5, 0.7, 0.7, mat(0xb9af9d), 0, 0.3, 0); cyl(g, 1, 0.3, 0.25, mat(0xb9af9d), 0, 1, 0);
  const gouttes = Array.from({ length: 14 }, (_, i) => { const o = boule(g, 0.09, mat(0xd8f1f7, { emissive: 0x7fc4d8, emissiveIntensity: 0.5 })); o.castShadow = false; return { o, a: (i / 14) * TAU, d: i * 0.37 % 1 }; });
  animations.push((t) => { for (const { o, a, d } of gouttes) { const k = (t * 0.7 + d) % 1; o.position.set(Math.sin(a) * k * 1.7, 1.25 + k * 3.2 - k * k * 4.1, Math.cos(a) * k * 1.7); } });
}

// ---------- L'univers de chaque équipe ----------
// dessin(k, c) : le panneau, à la craie, dans un cadre de 1024 × 400. objets(g, d, c) : deux scènes, à gauche (g) et à droite (d) du bâtiment.
const trait = (k, d, couleur = CRAIE, e = 12) => { k.strokeStyle = couleur; k.lineWidth = e; k.lineCap = k.lineJoin = 'round'; k.stroke(new Path2D(d)); };
const plein = (k, d, couleur) => { k.fillStyle = couleur; k.fill(new Path2D(d)); };
const rond = (k, x, y, r, couleur, vide) => { k.beginPath(); k.arc(x, y, r, 0, TAU); if (vide) { k.strokeStyle = couleur; k.lineWidth = vide; k.stroke(); } else { k.fillStyle = couleur; k.fill(); } };
const cadre = (k, x, y, w, h, r, couleur, vide) => { k.beginPath(); k.roundRect(x, y, w, h, r); if (vide) { k.strokeStyle = couleur; k.lineWidth = vide; k.stroke(); } else { k.fillStyle = couleur; k.fill(); } };
const mot = (k, s, x, y, p, couleur = CRAIE, align = 'center') => { k.font = `900 ${p}px ${TITRE}`; k.textAlign = align; k.textBaseline = 'middle'; k.fillStyle = couleur; k.fillText(s, x, y); };
const COEUR = 'M0 34 C-58 -6 -34 -52 0 -20 C34 -52 58 -6 0 34 Z';
const BOUCLIER = [[0, 2.6], [1.1, 2.2], [2, 2.1], [2, 0.6], [1.5, -0.9], [0, -2.1], [-1.5, -0.9], [-2, 0.6], [-2, 2.1], [-1.1, 2.2]];
const decale = (k, x, y, s, f) => { k.save(); k.translate(x, y); k.scale(s, s); f(); k.restore(); };
const blanc = () => mat(0xf3ede0), sombre = () => mat(0x211c17), metal = () => mat(0x8d867b, { metalness: 0.5, roughness: 0.45 });
function coeur3d() { const s = new THREE.Shape(); s.moveTo(0, -0.95); s.bezierCurveTo(-1.6, 0.15, -0.95, 1.4, 0, 0.55); s.bezierCurveTo(0.95, 1.4, 1.6, 0.15, 0, -0.95); return s; }
function panneauBulle(g, y, couleur, dessiner, x = 0, z = 0) { // une bulle de discussion en volume
  const s = new THREE.Shape(); s.moveTo(-1.5, -0.8); s.lineTo(-0.7, -0.8); s.lineTo(-1, -1.5); s.lineTo(0, -0.8); s.lineTo(1.5, -0.8); s.lineTo(1.5, 0.8); s.lineTo(-1.5, 0.8);
  extrude(g, s, 0.35, mat(couleur), x, y, z); ecran(g, 2.7, 1.35, toile(512, 256, (k) => { k.fillStyle = `#${new THREE.Color(couleur).getHexString()}`; k.fillRect(0, 0, 512, 256); dessiner(k); }), x, y, z + 0.37);
}
const flotte = (o, y, v = 1.2, a = 0.18) => animations.push((t) => { o.position.y = y + Math.sin(t * v + o.id) * a; });

const UNIVERS = {
  direction: { // le bureau d'Asmaa : tout est à l'intérieur, le bâtiment prend la largeur
    devise: 'Tout passe par Asmaa', echelle: 1.3,
    dessin(k, c) { // un cœur au centre, d'où partent les demandes vers les trois managers
      decale(k, 512, 150, 2.1, () => plein(k, COEUR, c));
      for (const [x, y, t] of [[190, 300, '#FF6A2B'], [512, 338, '#F2C94C'], [834, 300, '#D5F03C']]) rond(k, x, y, 40, t);
      k.setLineDash([22, 18]); trait(k, 'M400 190 C320 210 250 230 222 262', CRAIE, 10); trait(k, 'M512 238 V284', CRAIE, 10); trait(k, 'M624 190 C704 210 774 230 802 262', CRAIE, 10); k.setLineDash([]);
      for (const x of [190, 834]) trait(k, `M${x - 90} 90 H${x + 90} M${x - 60} 130 H${x + 60}`, '#857864', 14);
    },
    dedans(g, w, d, c, rects) {
      const rose = mat(new THREE.Color(c).getHex()), clair = mat(0xffb3d1), bois = mat(0x7a5a3c), or = mat(0xf2c94c, { metalness: 0.6, roughness: 0.3 }), y = 0.28;
      const tapis = cyl(g, 3.1, 3.1, 0.04, clair, 0, y, 2.6, 48); tapis.castShadow = false; const coeur = extrude(g, coeur3d(), 0.03, rose, 0, y + 0.05, 2.5); coeur.rotation.x = -Math.PI / 2; coeur.scale.setScalar(1.5); coeur.castShadow = false;
      // son fauteuil, à haut dossier
      const f = new THREE.Group(); f.position.set(0, y, -4.35); g.add(f); cyl(f, 0.5, 0.55, 0.12, or); cyl(f, 0.09, 0.09, 0.4, or, 0, 0.1, 0); pave(f, 1.2, 0.2, 0.9, rose, 0, 0.5, 0); pave(f, 1.2, 1.7, 0.2, rose, 0, 0.6, -0.45); for (const s of [-1, 1]) pave(f, 0.15, 0.4, 0.8, clair, s * 0.6, 0.6, 0); rects.push([-0.68, 0.68, -4.9, -3.95]);
      // le coin salon, pour recevoir ses managers
      for (const [x, r] of [[-8.9, Math.PI / 2], [-5.1, -Math.PI / 2]]) { const s = new THREE.Group(); s.position.set(x, y, 1.6); s.rotation.y = r; g.add(s); pave(s, 3.6, 0.5, 1.2, rose); pave(s, 3.6, 0.7, 0.3, rose, 0, 0.5, -0.45); for (const k of [-0.85, 0.85]) pave(s, 1.5, 0.16, 0.8, clair, k, 0.5, 0.12); rects.push([x - 0.7, x + 0.7, -0.2, 3.4]); }
      cyl(g, 0.75, 0.75, 0.1, blanc(), -7, y + 0.45, 1.6, 32); cyl(g, 0.12, 0.3, 0.45, or, -7, y, 1.6); for (const k of [-0.3, 0.3]) cyl(g, 0.1, 0.08, 0.16, rose, -7 + k, y + 0.55, 1.6); rects.push([-7.7, -6.3, 0.9, 2.3]);
      // le tableau des trois managers et la bibliothèque
      const tableau = toile(768, 420, (k) => { k.fillStyle = FOND; k.fillRect(0, 0, 768, 420); mot(k, 'QUI FAIT QUOI', 384, 58, 64, c); for (const [i, [nom, t]] of [['YANIS', '#FF6A2B'], ['KARIM', '#F2C94C'], ['SARAH', '#D5F03C']].entries()) { const x = 140 + i * 244; cadre(k, x - 100, 120, 200, 70, 12, t); mot(k, nom, x, 157, 50, FOND); for (let j = 0; j < 3; j++) cadre(k, x - 84, 222 + j * 58, 168 - ((i + j) % 3) * 34, 26, 8, j === i ? CRAIE : '#857864'); } });
      const t = new THREE.Group(); t.position.set(7.6, y, -5.1); t.rotation.y = -0.35; g.add(t); pave(t, 4.2, 2.4, 0.12, or, 0, 0.6, -0.08); ecran(t, 4, 2.2, tableau, 0, 1.8, 0); for (const s of [-1.7, 1.7]) pave(t, 0.12, 0.7, 0.12, or, s, 0, -0.08);
      pave(g, 4.2, 2.7, 0.7, bois, -7.6, y, -5.8); rects.push([-9.7, -5.5, -6.2, -5.4]); for (let e = 0; e < 3; e++) for (let i = 0; i < 12; i++) if ((i + e * 5) % 7) pave(g, 0.2, 0.5 + ((i * 7 + e) % 3) * 0.07, 0.3, [rose, clair, blanc(), or, mat(0x9db4e6)][(i + e) % 5], -9.35 + i * 0.32, y + 0.2 + e * 0.85, -5.4);
      // des plantes, et deux cœurs lumineux qui battent de chaque côté de l'entrée
      for (const [x, z] of [[9.8, 5.2], [-9.8, 5.2], [9.8, 0.4]]) { cyl(g, 0.42, 0.3, 0.7, blanc(), x, y, z); for (let i = 0; i < 6; i++) { const b = boule(g, 0.34, mat(i % 2 ? 0x5b9441 : 0x3f7a3a), x + Math.sin(i * 1.05) * 0.32, y + 1 + (i % 3) * 0.32, z + Math.cos(i * 1.05) * 0.32); b.scale.y = 1.35; } rects.push([x - 0.45, x + 0.45, z - 0.45, z + 0.45]); }
      for (const s of [-1, 1]) {
        cyl(g, 0.1, 0.12, 2.6, or, s * 2.3, 0, d / 2 - 0.25); const o = extrude(g, coeur3d(), 0.3, lumineux(new THREE.Color(c).getHex(), 0.9), s * 2.3, 3.1, d / 2 - 0.4);
        animations.push((t) => { const b = Math.max(0, Math.sin(t * 3)) ** 6; o.scale.setScalar(0.55 + b * 0.09); });
      }
    },
  },
  management: {
    devise: 'On fixe le cap',
    dessin(k, c) { // le tableau tactique du coach
      cadre(k, 232, 30, 560, 340, 14, CRAIE, 9); trait(k, 'M512 30 V370', CRAIE, 6); rond(k, 512, 200, 58, CRAIE, 6);
      for (const [x, y] of [[312, 110], [312, 290], [430, 200]]) rond(k, x, y, 22, ALERTE);
      for (const [x, y] of [[690, 100], [720, 300]]) trait(k, `M${x - 18} ${y - 18} L${x + 18} ${y + 18} M${x + 18} ${y - 18} L${x - 18} ${y + 18}`, CRAIE, 10);
      k.setLineDash([22, 18]); trait(k, 'M456 190 C540 120 590 260 668 204', '#D5F03C', 11); k.setLineDash([]); trait(k, 'M640 182 L672 202 L646 230', '#D5F03C', 11);
    },
    objets(g, d) { // la coupe et le mât du QG
      cyl(g, 1.6, 1.8, 0.9, sombre()); cyl(g, 0.85, 1, 0.35, mat(0xf2c94c, { metalness: 0.6, roughness: 0.3 }), 0, 0.9, 0); const or = mat(0xf2c94c, { metalness: 0.6, roughness: 0.3 });
      cyl(g, 0.18, 0.4, 1, or, 0, 1.25, 0); cyl(g, 1.15, 0.45, 1.6, or, 0, 2.2, 0); for (const s of [-1, 1]) { const a = anneau(g, 0.55, 0.1, or, s * 1.1, 3.1, 0); a.scale.x = 0.8; }
      cyl(d, 0.5, 0.7, 0.4, sombre()); cyl(d, 0.08, 0.1, 7.4, blanc()); boule(d, 0.18, or, 0, 7.9, 0);
      const t = toile(512, 320, (k) => { k.fillStyle = FOND; k.fillRect(0, 0, 512, 320); dessinerMarque(k, 256, 160, 270); });
      const f = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 2, 16, 1), new THREE.MeshStandardMaterial({ map: t, side: THREE.DoubleSide, roughness: 0.9 })); f.geometry.translate(1.6, 0, 0); f.position.set(0.08, 6.5, 0); f.castShadow = true; d.add(f);
      const p = f.geometry.attributes.position; animations.push((temps) => { for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 2.2 - temps * 3.2) * 0.11 * p.getX(i)); p.needsUpdate = true; });
    },
  },
  dev: {
    devise: 'On construit l\'appli',
    dessin(k, c) {
      trait(k, 'M170 110 L80 200 L170 290 M854 110 L944 200 L854 290', c, 26); cadre(k, 262, 40, 500, 320, 18, CRAIE, 10); trait(k, 'M262 100 H762', CRAIE, 8);
      for (const [i, x] of [300, 336, 372].entries()) rond(k, x, 70, 11, [ALERTE, '#F2C94C', '#43B65D'][i]);
      for (const [x, y, w, t] of [[300, 145, 150, c], [470, 145, 90, CRAIE], [340, 195, 220, CRAIE], [340, 245, 120, '#D5F03C'], [480, 245, 200, CRAIE], [300, 300, 90, c]]) cadre(k, x, y, w, 20, 10, t);
    },
    objets(g, d, c) { // un portable géant et un téléphone qui affiche l'application
      const code = toile(512, 320, (k) => { k.fillStyle = '#0d0b09'; k.fillRect(0, 0, 512, 320); for (let i = 0; i < 9; i++) { let x = 30 + [0, 30, 60, 60, 30, 30, 60, 30, 0][i]; for (let j = 0; j < 3; j++) { const w = 40 + ((i * 53 + j * 71) % 90); cadre(k, x, 24 + i * 32, w, 14, 7, [c, CRAIE, '#D5F03C', '#9DB4E6'][(i + j * 2) % 4]); x += w + 14; } } });
      pave(g, 4.2, 0.25, 2.6, metal(), 0, 0.6, 0.5); pave(g, 3.6, 0.6, 2, sombre(), 0, 0, 0.5); const e = new THREE.Group(); e.position.set(0, 0.85, -0.8); e.rotation.x = -0.22; g.add(e); pave(e, 4.2, 2.8, 0.18, metal()); ecran(e, 3.9, 2.45, code, 0, 1.4, 0.1);
      for (let l = 0; l < 3; l++) for (let i = 0; i < 9; i++) pave(g, 0.34, 0.06, 0.34, sombre(), -1.7 + i * 0.425, 0.85, 0 + l * 0.45);
      const app = toile(256, 480, (k) => { k.fillStyle = '#2f4a3a'; k.fillRect(0, 0, 256, 480); trait(k, 'M-10 160 L270 90 M60 -10 L130 490 M-10 330 L270 380', '#C9B48A', 12); for (const [x, y, t] of [[80, 120, '#43B65D'], [180, 220, '#FF6A2B'], [90, 300, '#D5F03C']]) { plein(k, `M${x} ${y + 34} L${x - 20} ${y} H${x + 20} Z`, t); rond(k, x, y - 6, 22, t); rond(k, x, y - 6, 8, FOND); } cadre(k, 16, 390, 224, 74, 10, CRAIE); mot(k, 'JE VIENS', 128, 430, 46, FOND); });
      pave(d, 2.2, 0.35, 1.4, sombre()); pave(d, 2.3, 4.2, 0.3, mat(0x16130f), 0, 0.35, 0); ecran(d, 2.05, 3.85, app, 0, 2.45, 0.17);
    },
  },
  web: {
    devise: 'On soigne la vitrine',
    dessin(k, c) {
      cadre(k, 180, 30, 664, 340, 18, CRAIE, 10); trait(k, 'M180 96 H844', CRAIE, 8); cadre(k, 330, 50, 420, 28, 14, '#463D33'); rond(k, 214, 63, 11, c); rond(k, 248, 63, 11, CRAIE); rond(k, 282, 63, 11, CRAIE);
      rond(k, 340, 232, 96, c, 12); trait(k, 'M244 232 H436 M340 136 V328 M340 136 C270 190 270 274 340 328 M340 136 C410 190 410 274 340 328', c, 8);
      cadre(k, 500, 146, 280, 34, 8, CRAIE); cadre(k, 500, 204, 210, 18, 9, '#857864'); cadre(k, 500, 240, 250, 18, 9, '#857864'); cadre(k, 500, 286, 150, 48, 8, c);
    },
    objets(g, d, c) { // un globe qui tourne et des panneaux en trois langues
      cyl(g, 0.9, 1.1, 0.5, sombre()); cyl(g, 0.12, 0.12, 0.8, metal(), 0, 0.5, 0); const s = new THREE.Group(); s.position.y = 2.9; s.rotation.z = 0.3; g.add(s); boule(s, 1.6, mat(0x2f5d73, { roughness: 0.6 }));
      for (let i = 0; i < 4; i++) { const a = anneau(s, 1.63, 0.035, lumineux(c, 0.5)); a.rotation.y = i * Math.PI / 4; } for (const y of [-0.8, 0, 0.8]) { const a = anneau(s, Math.sqrt(1.63 ** 2 - y * y), 0.035, lumineux(c, 0.5), 0, y, 0); a.rotation.x = Math.PI / 2; }
      animations.push((t) => { s.rotation.y = t * 0.3; });
      cyl(d, 0.12, 0.14, 5, metal());
      for (const [i, texte] of ['BONJOUR', 'HELLO', 'مرحبا'].entries()) { const f = [c, '#D5F03C', CRAIE][i], b = new THREE.Group(); b.position.set(0, 4 - i * 1.15, 0.1); b.rotation.y = [0.25, -0.2, 0.12][i]; d.add(b); pave(b, 3, 0.85, 0.14, mat(new THREE.Color(f).getHex())); ecran(b, 2.9, 0.8, toile(464, 128, (k) => { k.fillStyle = f; k.fillRect(0, 0, 464, 128); mot(k, texte, 232, 68, 92, FOND); }), 0, 0.42, 0.08); }
    },
  },
  integration: {
    devise: 'On assemble tout',
    dessin(k, c) { // trois briques qui convergent vers la mise en production
      const piece = 'M0 0 H50 C36 -34 84 -34 70 0 H120 V50 C154 36 154 84 120 70 V120 H0 Z';
      for (const [x, y, t, s] of [[190, 60, c, 1], [190, 232, CRAIE, 1], [372, 146, '#D5F03C', 1]]) { k.save(); k.translate(x, y); k.scale(s, s); plein(k, piece, t); k.restore(); }
      trait(k, 'M560 206 H690 M650 160 L696 206 L650 252', CRAIE, 16); cadre(k, 740, 96, 180, 220, 22, c, 14); trait(k, 'M786 206 L820 242 L880 168', '#43B65D', 20);
    },
    objets(g, d, c) { // des conteneurs et leur grue ; des pièces de puzzle
      const caisse = (x, y, z, t, l) => { pave(g, 3, 1.25, 1.4, mat(t), x, y, z); for (let i = 0; i < 7; i++) pave(g, 0.08, 1.05, 0.05, sombre(), x - 1.3 + i * 0.43, y + 0.1, z + 0.71); ecran(g, 1.5, 0.6, toile(256, 102, (k) => { k.fillStyle = CRAIE; k.fillRect(0, 0, 256, 102); mot(k, l, 128, 54, 76, FOND); }), x, y + 0.62, z + 0.76); };
      caisse(0.3, 0, 0.7, 0x2d9cdb, 'API'); caisse(0.3, 0, -0.9, 0xff6a2b, 'WEB'); caisse(0.1, 1.27, 0.5, 0xff7ab6, 'MOBILE');
      pave(g, 0.35, 5.6, 0.35, mat(0xf2c94c), -1.7, 0, -1.2); pave(g, 4, 0.3, 0.3, mat(0xf2c94c), 0.1, 5.5, -1.2); const cable = pave(g, 0.05, 1.6, 0.05, sombre(), 1.4, 3.9, -1.2); const crochet = pave(g, 0.8, 0.6, 0.8, mat(0x43b65d), 1.4, 3.4, -1.2);
      animations.push((t) => { cable.position.x = crochet.position.x = 0.6 + Math.sin(t * 0.4) * 1; });
      const p = () => { const s = new THREE.Shape(); s.moveTo(-1, -1); s.lineTo(1, -1); s.lineTo(1, -0.3); s.absarc(1.25, 0, 0.36, -2.2, 2.2, false); s.lineTo(1, 1); s.lineTo(0.3, 1); s.absarc(0, 1.25, 0.36, -0.7, Math.PI + 0.7, false); s.lineTo(-1, 1); s.closePath(); return s; };
      for (const [x, y, t, r] of [[-0.6, 1, new THREE.Color(c).getHex(), 0], [0.5, 3.4, 0xd5f03c, 0.35]]) { const o = extrude(d, p(), 0.5, mat(t), x, y, -0.2); o.rotation.z = r; if (r) flotte(o, y); }
    },
  },
  tests: {
    devise: 'On casse avant vous',
    dessin(k, c) {
      cadre(k, 200, 50, 270, 320, 14, CRAIE, 10); cadre(k, 280, 26, 110, 46, 10, c); for (const [i, y] of [130, 205, 280].entries()) { trait(k, `M236 ${y} L254 ${y + 18} L286 ${y - 20}`, i === 2 ? ALERTE : '#43B65D', 12); cadre(k, 314, y - 10, 120, 20, 10, '#857864'); }
      rond(k, 690, 170, 108, CRAIE, 16); trait(k, 'M768 248 L862 344', c, 34); k.save(); k.translate(690, 172); k.fillStyle = ALERTE; k.beginPath(); k.ellipse(0, 6, 34, 46, 0, 0, TAU); k.fill(); rond(k, 0, -46, 18, ALERTE); trait(k, 'M-32 -14 L-62 -30 M-36 10 H-68 M-32 34 L-60 54 M32 -14 L62 -30 M36 10 H68 M32 34 L60 54', ALERTE, 8); trait(k, 'M0 -38 V50', FOND, 6); k.restore();
    },
    objets(g, d, c) { // des tubes à essai et une loupe posée sur un insecte
      pave(g, 4, 0.3, 1.4, mat(0x7a5a3c)); pave(g, 4, 0.2, 1.4, mat(0x7a5a3c), 0, 1.9, 0); for (const x of [-1.9, 1.9]) pave(g, 0.2, 2.1, 1.4, mat(0x7a5a3c), x, 0, 0);
      for (const [i, t] of [new THREE.Color(c).getHex(), 0xf25a5c, 0xd5f03c].entries()) { const x = -1.15 + i * 1.15; cyl(g, 0.38, 0.38, 1.4 + i * 0.35, lumineux(t, 0.45), x, 0.4, 0); cyl(g, 0.42, 0.42, 3, mat(0xdfeef0, { transparent: true, opacity: 0.3, roughness: 0.1 }), x, 0.35, 0).castShadow = false; }
      const l = new THREE.Group(); l.position.set(0.2, 2.9, 0.4); l.rotation.set(-0.35, 0, 0.5); d.add(l); anneau(l, 1.35, 0.17, metal()); const v = cyl(l, 1.3, 1.3, 0.05, mat(0xbfe6ea, { transparent: true, opacity: 0.35 })); v.rotation.x = Math.PI / 2; v.castShadow = false; pave(l, 0.34, 2.3, 0.34, mat(0x1fb8a6), 0, -3.75, 0);
      const b = new THREE.Group(); d.add(b); boule(b, 0.55, mat(0xf25a5c), 0, 0.5, 0).scale.set(1, 0.7, 1.25); boule(b, 0.28, sombre(), 0, 0.5, 0.75); for (const s of [-1, 1]) for (const z of [-0.4, 0, 0.4]) pave(b, 0.7, 0.07, 0.07, sombre(), s * 0.75, 0.3, z);
      animations.push((t) => { b.position.set(Math.sin(t * 0.5) * 1.1, 0, 1.2 + Math.cos(t * 0.5) * 0.5); b.rotation.y = t * 0.5 + Math.PI / 2; });
    },
  },
  infra: {
    devise: 'On garde les lumières allumées',
    dessin(k, c) {
      for (const y of [60, 165, 270]) { cadre(k, 170, y, 330, 82, 12, CRAIE, 10); rond(k, 214, y + 41, 12, '#43B65D'); rond(k, 252, y + 41, 12, y === 165 ? '#F2C94C' : '#43B65D'); trait(k, `M310 ${y + 41} H460`, '#857864', 12); }
      trait(k, 'M500 206 H600', c, 12); trait(k, 'M660 290 H846 C916 290 926 196 856 184 C850 96 730 84 708 156 C624 140 590 280 660 290 Z', c, 14); trait(k, 'M758 262 V186 M726 214 L758 182 L790 214', CRAIE, 14);
    },
    objets(g, d, c) { // des baies de serveurs qui clignotent et une antenne
      const voyants = [];
      for (const x of [-1.25, 1.25]) { pave(g, 2.1, 4, 1.7, mat(0x1b1815), x, 0, 0); for (let i = 0; i < 6; i++) { pave(g, 1.85, 0.42, 0.08, mat(0x3a352f), x, 0.35 + i * 0.6, 0.86); for (let j = 0; j < 3; j++) { const o = pave(g, 0.13, 0.13, 0.05, new THREE.MeshBasicMaterial({ color: 0x43b65d }), x - 0.7 + j * 0.24, 0.5 + i * 0.6, 0.92); o.castShadow = false; voyants.push(o); } } }
      const vert = new THREE.Color(0x5df07c), ambre = new THREE.Color(0xf2c94c), eteint = new THREE.Color(0x1d3a24); let pas = -1;
      animations.push((t) => { const n = Math.floor(t * 4); if (n === pas) return; pas = n; voyants.forEach((o, i) => o.material.color.copy((n * 7 + i * 13) % 11 < 3 ? eteint : i % 9 === 4 ? ambre : vert)); });
      for (const s of [-1, 1]) for (const z of [-1, 1]) { const b = pave(d, 0.12, 5, 0.12, metal(), s * 0.5, 0, z * 0.5); b.rotation.set(-z * 0.08, 0, s * 0.08); } for (const y of [1.2, 2.6, 4]) pave(d, 1.1 - y * 0.12, 0.1, 1.1 - y * 0.12, metal(), 0, y, 0);
      const p = new THREE.Group(); p.position.set(0, 5.2, 0); d.add(p); const bol = poseMaille(p, new THREE.SphereGeometry(1.2, 24, 12, 0, TAU, 0, 1), mat(0xf3ede0, { side: THREE.DoubleSide }), 0, 0, -0.5); bol.rotation.x = -Math.PI / 2 - 0.4; boule(p, 0.14, lumineux(0xf25a5c, 1.2), 0, 0.25, 0.4); animations.push((t) => { p.rotation.y = Math.sin(t * 0.25) * 1.2; });
    },
  },
  data: {
    devise: 'On range et on compte',
    dessin(k, c) { // la base, le dossier, le graphique
      const base = (y) => `M130 ${y} C130 ${y + 44} 330 ${y + 44} 330 ${y}`; plein(k, 'M130 90 V310 C130 354 330 354 330 310 V90 Z', c); k.fillStyle = CRAIE; k.beginPath(); k.ellipse(230, 90, 100, 34, 0, 0, TAU); k.fill(); trait(k, `${base(164)} ${base(238)}`, FOND, 9);
      plein(k, 'M420 110 H510 L536 142 H660 V320 H420 Z', '#F2C94C'); plein(k, 'M446 92 H640 V200 H446 Z', CRAIE); plein(k, 'M404 180 H640 L664 320 H420 Z', '#D9A066'); trait(k, 'M470 120 H610 M470 148 H580', '#857864', 8);
      trait(k, 'M740 70 V330 H930', CRAIE, 10); for (const [i, h] of [70, 120, 95, 190].entries()) cadre(k, 766 + i * 42, 322 - h, 28, h, 5, i === 3 ? '#D5F03C' : c);
    },
    objets(g, d, c) { // un meuble à dossiers géant, tiroir ouvert, et la base de données
      const bleu = mat(new THREE.Color(c).getHex()), fonce = mat(0x1d5f8a); pave(g, 2.9, 5, 2, bleu, 0, 0, -0.6);
      const facade = (y, z, l) => { pave(g, 2.6, 1.4, 0.16, fonce, 0, y, z); pave(g, 0.9, 0.12, 0.14, metal(), 0, y + 0.35, z + 0.14); ecran(g, 1.3, 0.45, toile(260, 90, (k) => { k.fillStyle = CRAIE; k.fillRect(0, 0, 260, 90); mot(k, l, 130, 48, 62, FOND); }), 0, y + 0.95, z + 0.09); };
      facade(0.15, 0.45, 'JOUEURS'); facade(3.35, 0.45, 'MATCHS'); facade(1.75, 2, 'TERRAINS'); pave(g, 2.4, 0.15, 1.6, fonce, 0, 1.8, 1.2); for (const x of [-1.2, 1.2]) pave(g, 0.1, 1, 1.6, fonce, x, 1.8, 1.2);
      for (const [i, t] of [0xf2c94c, 0xf3ede0, 0xff7ab6, 0xf2c94c, 0xd5f03c].entries()) { const o = pave(g, 2, 1.35 + (i % 2) * 0.2, 0.08, mat(t), 0, 1.95, 0.6 + i * 0.27); o.rotation.x = -0.08; pave(g, 0.6, 0.22, 0.08, mat(t), -0.6 + i * 0.3, 3.25 + (i % 2) * 0.2, 0.56 + i * 0.27); }
      for (let i = 0; i < 3; i++) { cyl(d, 1.6, 1.6, 1.05, bleu, 0, i * 1.3, 0, 36); cyl(d, 1.62, 1.62, 0.1, lumineux(0xf3ede0, 0.5), 0, 1.08 + i * 1.3, 0, 36); }
      const v = Array.from({ length: 6 }, (_, i) => pave(d, 0.32, 0.32, 0.32, lumineux(i % 2 ? 0xd5f03c : 0xf3ede0, 0.6))); animations.push((t) => v.forEach((o, i) => { const a = t * 0.6 + (i / 6) * TAU; o.position.set(Math.sin(a) * 1.95, 1 + ((t * 0.35 + i / 6) % 1) * 3.6, Math.cos(a) * 1.95); o.rotation.y = a; })); // les données qui montent
    },
  },
  audit: {
    devise: 'On vérifie avant la prod',
    dessin(k, c) {
      plein(k, 'M300 40 L430 82 V206 C430 292 360 344 300 368 C240 344 170 292 170 206 V82 Z', c); trait(k, 'M236 200 L286 252 L370 148', CRAIE, 26);
      trait(k, 'M700 60 V340 M620 344 H780 M560 112 H840', CRAIE, 12); trait(k, 'M560 112 L510 230 M560 112 L610 230 M840 112 L790 230 M840 112 L890 230', CRAIE, 6); plein(k, 'M500 230 H620 C614 288 506 288 500 230 Z M780 230 H900 C894 288 786 288 780 230 Z', c);
    },
    objets(g, d, c) { // un bouclier et un cadenas
      pave(g, 2.4, 0.5, 1.4, sombre()); const s = new THREE.Group(); s.position.set(0, 3, 0); g.add(s); extrude(s, BOUCLIER.map(([x, y]) => [x * 1.05, y * 1.05]), 0.3, blanc(), 0, 0, -0.2); extrude(s, BOUCLIER.map(([x, y]) => [x * 0.86, y * 0.86]), 0.36, mat(new THREE.Color(c).getHex()), 0, 0, -0.1);
      const coche = (l, x, y, r) => { const o = poseMaille(s, new THREE.BoxGeometry(l, 0.32, 0.2), blanc(), x, y, 0.34); o.rotation.z = r; }; coche(0.95, -0.52, -0.1, -0.85); coche(1.8, 0.36, 0.28, 0.9);
      const or = mat(0xf2c94c, { metalness: 0.45, roughness: 0.4 }); pave(d, 3, 2.4, 1.2, or, 0, 0.2, 0); const anse = anneau(d, 0.95, 0.2, metal(), 0, 3.2, 0, Math.PI); for (const x of [-0.95, 0.95]) cyl(d, 0.2, 0.2, 0.8, metal(), x, 2.5, 0); anse.castShadow = true; const t = cyl(d, 0.32, 0.32, 0.1, sombre(), 0, 1.55, 0.62); t.rotation.x = Math.PI / 2; pave(d, 0.26, 0.8, 0.1, sombre(), 0, 0.75, 0.62);
    },
  },
  marketing: {
    devise: 'On remplit les terrains',
    dessin(k, c) {
      plein(k, 'M170 160 H260 L430 70 V330 L260 240 H170 Z', c); plein(k, 'M206 246 H266 L292 350 H236 Z', CRAIE); trait(k, 'M476 150 L530 120 M484 200 H550 M476 250 L530 280', CRAIE, 14);
      trait(k, 'M620 330 H930 M620 330 V80', CRAIE, 10); trait(k, 'M640 290 L720 230 L780 256 L900 110', '#FF6A2B', 18); trait(k, 'M838 106 H904 V172', '#FF6A2B', 18);
    },
    objets(g, d, c) { // un mégaphone et une fusée de lancement
      const jaune = mat(new THREE.Color(c).getHex()); pave(g, 1.6, 0.4, 1.6, sombre()); cyl(g, 0.16, 0.22, 1.9, metal(), 0, 0.4, 0);
      const m = new THREE.Group(); m.position.set(0, 3, 0); g.add(m); const pav = poseMaille(m, new THREE.CylinderGeometry(1.35, 0.42, 2.6, 32, 1, true), mat(new THREE.Color(c).getHex(), { side: THREE.DoubleSide }), 0, 0, 0.7); pav.rotation.x = Math.PI / 2; const ar = poseMaille(m, new THREE.CylinderGeometry(0.44, 0.44, 0.9, 24), blanc(), 0, 0, -1); ar.rotation.x = Math.PI / 2; anneau(m, 1.35, 0.09, mat(0xff6a2b), 0, 0, 2); pave(m, 0.25, 0.9, 0.4, mat(0xff6a2b), 0, -1.2, -0.8);
      const ondes = [0, 1, 2].map(() => { const o = anneau(m, 1, 0.05, new THREE.MeshBasicMaterial({ color: 0xf3ede0, transparent: true })); o.castShadow = false; return o; });
      animations.push((t) => { m.rotation.set(-0.25, Math.sin(t * 0.5) * 0.35, 0); ondes.forEach((o, i) => { const k = (t * 0.5 + i / 3) % 1; o.position.z = 2.1 + k * 1.6; o.scale.setScalar(1.2 + k * 0.7); o.material.opacity = 0.8 * (1 - k); }); });
      cyl(d, 1.5, 1.7, 0.4, sombre()); const f = new THREE.Group(); d.add(f); cyl(f, 0.75, 0.6, 2.6, blanc(), 0, 0, 0); poseMaille(f, new THREE.ConeGeometry(0.75, 1.3, 24), mat(0xff6a2b), 0, 3.25, 0); const h = anneau(f, 0.32, 0.09, mat(0xff6a2b), 0, 1.9, 0.7); h.rotation.x = -0.05; boule(f, 0.3, mat(0x2d9cdb), 0, 1.9, 0.55);
      for (let i = 0; i < 3; i++) { const b = new THREE.Group(); b.rotation.y = i * TAU / 3 + 0.5; f.add(b); extrude(b, [[0.55, 0], [1.35, -0.45], [1.35, 0.3], [0.68, 1.3]], 0.12, jaune, 0, 0, -0.06); }
      const feu = poseMaille(f, new THREE.ConeGeometry(0.42, 1.1, 16), new THREE.MeshBasicMaterial({ color: 0xffb13b }), 0, -0.5, 0); feu.rotation.x = Math.PI; feu.castShadow = false; f.position.y = 1.4; animations.push((t) => { f.position.y = 1.5 + Math.sin(t * 1.1) * 0.2; feu.scale.y = 1 + Math.sin(t * 21) * 0.2; });
    },
  },
  social: {
    devise: 'On fait parler du match',
    dessin(k, c) {
      cadre(k, 400, 24, 224, 356, 28, CRAIE, 12); cadre(k, 430, 70, 164, 150, 10, c); plein(k, 'M486 108 L556 146 L486 184 Z', FOND); decale(k, 456, 262, 0.62, () => plein(k, COEUR, ALERTE)); cadre(k, 496, 250, 96, 18, 9, '#857864'); cadre(k, 430, 304, 130, 16, 8, '#857864');
      plein(k, 'M120 90 H330 V220 H210 L170 262 V220 H120 Z', CRAIE); decale(k, 225, 158, 1.05, () => plein(k, COEUR, ALERTE)); plein(k, 'M700 170 H910 V300 H862 V342 L820 300 H700 Z', c); for (const x of [752, 805, 858]) rond(k, x, 236, 14, FOND);
    },
    objets(g, d, c) { // un téléphone et ses cœurs qui s'envolent ; un studio photo
      const fil = toile(256, 460, (k) => { k.fillStyle = CRAIE; k.fillRect(0, 0, 256, 460); rond(k, 38, 40, 20, c); cadre(k, 72, 30, 120, 18, 9, '#857864'); cadre(k, 0, 76, 256, 250, 0, '#43B65D'); trait(k, 'M128 76 V326', CRAIE, 5); rond(k, 128, 201, 44, CRAIE, 5); rond(k, 176, 150, 20, '#FF6A2B'); decale(k, 42, 362, 0.6, () => plein(k, COEUR, ALERTE)); cadre(k, 20, 408, 180, 16, 8, '#857864'); });
      pave(g, 2.4, 0.35, 1.4, sombre()); pave(g, 2.5, 4.3, 0.3, mat(0x16130f), 0, 0.35, 0); ecran(g, 2.2, 3.95, fil, 0, 2.5, 0.17);
      const rouge = lumineux(0xf25a5c, 0.4), coeurs = [0, 1, 2, 3].map(() => { const o = extrude(g, coeur3d(), 0.25, rouge); return o; }); animations.push((t) => coeurs.forEach((o, i) => { const k = (t * 0.22 + i / 4) % 1; o.position.set(Math.sin(k * 7 + i * 2) * 0.6 + 0.9, 3.4 + k * 3.6, 0.5); o.scale.setScalar(0.42 * Math.sin(Math.min(1, k * 1.05) * Math.PI) + 0.02); }));
      for (let i = 0; i < 3; i++) { const p = cyl(d, 0.06, 0.06, 2.5, metal(), Math.sin(i * TAU / 3) * 0.55, 0, Math.cos(i * TAU / 3) * 0.55); p.rotation.set(-Math.cos(i * TAU / 3) * 0.42, 0, Math.sin(i * TAU / 3) * 0.42); }
      pave(d, 2, 1.35, 1.1, mat(0x2a2622), 0, 2.4, 0); const o = cyl(d, 0.52, 0.58, 0.8, metal(), 0, 2.68, 0.8); o.rotation.x = Math.PI / 2; const v = cyl(d, 0.42, 0.42, 0.06, mat(0x2d9cdb, { roughness: 0.1 }), 0, 3.05, 1.22); v.rotation.x = Math.PI / 2; boule(d, 0.11, lumineux(0xf25a5c, 1.4), 0.75, 3.55, 0.56); anneau(d, 1.5, 0.11, lumineux(0xfff1cc, 1.2), 0, 3.1, -0.7);
    },
  },
  recherche: {
    devise: 'On cherche le prochain geste',
    dessin(k, c) {
      rond(k, 300, 160, 104, '#F2C94C', 14); trait(k, 'M262 262 H338 M266 298 H334 M282 332 H318', CRAIE, 14); trait(k, 'M264 170 L286 140 L314 184 L338 148', CRAIE, 9); trait(k, 'M300 10 V28 M150 160 H168 M432 160 H450 M194 54 L208 68 M406 54 L392 68', '#F2C94C', 12);
      for (const r of [0, 60, 120]) { k.save(); k.translate(716, 200); k.rotate((r * Math.PI) / 180); k.beginPath(); k.ellipse(0, 0, 170, 58, 0, 0, TAU); k.strokeStyle = c; k.lineWidth = 10; k.stroke(); k.restore(); } rond(k, 716, 200, 26, CRAIE); rond(k, 886, 200, 16, '#FF6A2B'); rond(k, 631, 53, 16, '#D5F03C');
    },
    objets(g, d, c) { // une ampoule et une lunette pointée vers le ciel
      cyl(g, 0.9, 1.1, 0.4, sombre()); cyl(g, 0.55, 0.5, 0.9, metal(), 0, 0.4, 0); for (const y of [0.55, 0.8, 1.05]) { const a = anneau(g, 0.56, 0.06, sombre(), 0, y, 0); a.rotation.x = Math.PI / 2; }
      const a = boule(g, 1.35, new THREE.MeshStandardMaterial({ color: 0xffe08a, emissive: 0xffc94a, emissiveIntensity: 0.8, transparent: true, opacity: 0.85, roughness: 0.2 }), 0, 2.75, 0); cyl(g, 1, 0.55, 0.6, mat(0xffe08a), 0, 1.3, 0); animations.push((t) => { a.material.emissiveIntensity = 0.7 + Math.max(0, Math.sin(t * 0.9)) * 0.7; });
      for (let i = 0; i < 3; i++) { const p = cyl(d, 0.08, 0.08, 2.8, mat(0x7a5a3c), Math.sin(i * TAU / 3) * 0.6, 0, Math.cos(i * TAU / 3) * 0.6); p.rotation.set(-Math.cos(i * TAU / 3) * 0.42, 0, Math.sin(i * TAU / 3) * 0.42); }
      const l = new THREE.Group(); l.position.set(0, 2.9, 0); d.add(l); const t1 = cyl(l, 0.5, 0.42, 2.2, mat(new THREE.Color(c).getHex()), 0, 0, 0), t2 = cyl(l, 0.3, 0.3, 1.2, metal(), 0, -1.1, 0), t3 = cyl(l, 0.58, 0.58, 0.3, blanc(), 0, 2.1, 0); t1.castShadow = t2.castShadow = t3.castShadow = true; animations.push((t) => { l.rotation.set(0.85, Math.sin(t * 0.2) * 0.8, 0, 'YXZ'); });
    },
  },
  support: {
    devise: 'On répond à tout le monde',
    dessin(k, c) {
      trait(k, 'M200 220 C200 40 424 40 424 220', CRAIE, 20); cadre(k, 170, 196, 62, 110, 22, c); cadre(k, 392, 196, 62, 110, 22, c); trait(k, 'M424 306 C424 356 372 358 330 358', CRAIE, 12); rond(k, 318, 358, 18, c);
      plein(k, 'M560 60 H760 V190 H650 L606 234 V190 H560 Z', CRAIE); mot(k, '?', 660, 128, 120, FOND); plein(k, 'M720 220 H920 V340 H876 V376 L836 340 H720 Z', c); trait(k, 'M776 280 L808 310 L866 252', CRAIE, 16);
    },
    objets(g, d, c) { // un casque géant et une bouée
      const vert = mat(new THREE.Color(c).getHex()); pave(g, 2.6, 0.4, 1.4, sombre()); const arc = anneau(g, 1.45, 0.17, blanc(), 0, 2.2, 0, Math.PI); arc.castShadow = true; for (const s of [-1, 1]) { const e = cyl(g, 0.75, 0.75, 0.55, vert, s * 1.45, 1.6, 0); e.rotation.z = Math.PI / 2; } const mic = anneau(g, 1, 0.07, metal(), 0.45, 1.4, 0.35, Math.PI / 2); mic.rotation.z = -Math.PI / 2; boule(g, 0.2, sombre(), 0.4, 0.45, 0.4);
      panneauBulle(g, 4.9, 0x43b65d, (k) => { for (const x of [150, 256, 362]) rond(k, x, 128, 28, CRAIE); }, 0.3, 0);
      const b = new THREE.Group(); b.position.set(0, 2.2, 0); d.add(b); for (let i = 0; i < 8; i++) { const o = anneau(b, 1.35, 0.42, i % 2 ? blanc() : mat(0xf25a5c), 0, 0, 0, TAU / 8); o.rotation.z = (i * TAU) / 8; } pave(d, 2.2, 0.5, 1.3, sombre()); 
    },
  },
  buvette: {
    devise: 'On souffle cinq minutes',
    dessin(k, c) {
      plein(k, 'M250 130 H450 L432 320 C430 344 270 344 268 320 Z', CRAIE); trait(k, 'M450 168 C530 160 520 268 440 262', CRAIE, 16); trait(k, 'M300 96 C280 70 320 56 300 28 M350 96 C330 70 370 56 350 28 M400 96 C380 70 420 56 400 28', c, 10);
      plein(k, 'M640 120 H800 L776 344 H664 Z', '#FF6A2B'); trait(k, 'M736 118 L766 26 H810', CRAIE, 12); rond(k, 640, 120, 50, '#F2C94C'); trait(k, 'M640 78 V162 M598 120 H682', '#FF6A2B', 6);
    },
    objets(g, d) { // la terrasse : parasols, tables et un grand gobelet
      for (const [o, x, t] of [[g, 0, 0xf25a5c], [d, 0, 0x43b65d]]) {
        cyl(o, 0.9, 0.9, 0.1, mat(0x9a6b42), x, 0.85, 0); cyl(o, 0.07, 0.07, 3.4, blanc(), x, 0, 0); cyl(o, 0.5, 0.5, 0.1, sombre(), x, 0, 0);
        for (let i = 0; i < 8; i++) { const q = poseMaille(o, new THREE.ConeGeometry(2, 0.9, 3, 1, true, (i * TAU) / 8, TAU / 8), i % 2 ? mat(0xf3ede0, { side: THREE.DoubleSide }) : mat(t, { side: THREE.DoubleSide }), x, 3.4, 0); q.castShadow = true; }
        for (const a of [0.6, 2.7, 4.7]) cyl(o, 0.32, 0.36, 0.5, mat(t), x + Math.sin(a) * 1.5, 0, Math.cos(a) * 1.5); cyl(o, 0.14, 0.1, 0.3, blanc(), x + 0.4, 0.95, 0.2);
      }
    },
  },
};
const DEFAUT = { devise: 'On joue collectif', dessin(k, c) { rond(k, 512, 200, 150, c, 16); trait(k, 'M512 50 V350 M362 200 H662', CRAIE, 10); }, objets(g, d, c) { for (const o of [g, d]) { cyl(o, 0.9, 1.1, 0.6, sombre()); boule(o, 1.1, mat(new THREE.Color(c).getHex()), 0, 1.7, 0); } } };

const panneaux = [], posPanneau = new THREE.Vector3();
// g : le groupe du bâtiment (façade en +z, vers le terrain) ; w, d : son emprise ; rects : ses obstacles.
export function habiller(id, g, w, d, couleur, rects) {
  const u = UNIVERS[id] ?? DEFAUT;
  const t = toile(1024, 512, (k) => {
    k.fillStyle = FOND; k.fillRect(0, 0, 1024, 512); k.strokeStyle = 'rgba(243,237,224,.07)'; k.lineWidth = 4; k.beginPath(); k.moveTo(0, 0); k.lineTo(1024, 512); k.moveTo(1024, 0); k.lineTo(0, 512); k.stroke(); rond(k, 512, 210, 180, 'rgba(243,237,224,.07)', 4);
    k.save(); k.translate(0, 12); u.dessin(k, couleur); k.restore(); k.setLineDash([]);
    k.fillStyle = couleur; k.fillRect(0, 416, 1024, 96); mot(k, u.devise.toUpperCase(), 512, 467, 66, FOND);
  });
  // Devant, le grand panneau sur pieds, derrière l'équipe. Il s'efface quand on regarde depuis la mer, pour laisser voir les bureaux.
  const face = new THREE.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.45, roughness: 0.9, transparent: true }), bord = new THREE.MeshStandardMaterial({ color: couleur, roughness: 0.8, transparent: true });
  const p = new THREE.Group(); p.position.set(0, 0, -d / 2 - 1.1); g.add(p);
  p.scale.setScalar(u.echelle ?? 1);
  poseMaille(p, new THREE.BoxGeometry(12.4, 6.4, 0.3), bord, 0, 5.4, 0); const f = new THREE.Mesh(new THREE.PlaneGeometry(12, 6), face); f.position.set(0, 5.4, 0.3); p.add(f);
  for (const x of [-4.5, 4.5]) poseMaille(p, new THREE.BoxGeometry(0.35, 2.3, 0.35), bord, x, 1.15, 0);
  // Côté mer, le même dessin sur un plan incliné, qui ne cache rien.
  const dos = new THREE.Group(); dos.position.set(0, 0.95, -d / 2 - 1.5); dos.rotation.set(-0.85, Math.PI, 0, 'YXZ'); g.add(dos);
  poseMaille(dos, new THREE.BoxGeometry(6.4, 3.4, 0.16), mat(new THREE.Color(couleur).getHex()), 0, 0, -0.1); const fd = new THREE.Mesh(new THREE.PlaneGeometry(6, 3), new THREE.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.35 })); fd.position.z = 0.12; dos.add(fd);
  panneaux.push({ p, mats: [face, bord], v: 1 });
  // Le sol à la couleur de l'équipe, et ses objets de chaque côté.
  const tapis = new THREE.Color(couleur).lerp(new THREE.Color(0x2c251e), 0.62).getHex(); pave(g, w - 1, 0.03, d - 1, mat(tapis, { roughness: 1 }), 0, 0.25, 0).castShadow = false;
  if (u.dedans) { u.dedans(g, w, d, couleur, rects); return; }
  const cotes = [-1, 1].map((s) => { const o = new THREE.Group(), x = s * (w / 2 + 2.6); o.position.set(x, 0, -1.6); pave(o, 4.6, 0.08, 4.4, mat(0x6b5a45)); g.add(o); rects.push([x - 2.2, x + 2.2, -3.6, 0.6]); return o; });
  u.objets(cotes[0], cotes[1], couleur);
  if (id === 'data') { // le bureau de la data est un grand dossier : la chemise, son onglet et ses feuilles
    const kraft = mat(0xe0b458); pave(g, w + 0.6, 2.3, 0.18, kraft, 0, 0, -d / 2 - 0.35); pave(g, 4, 0.55, 0.18, kraft, -w / 2 + 2.2, 2.3, -d / 2 - 0.35);
    for (const [x, r] of [[-0.8, 0.04], [2.4, -0.03], [5, 0.04]]) { const o = pave(g, 3.4, 2.5, 0.05, blanc(), x, 0.1, -d / 2 - 0.2); o.rotation.z = r; }
    ecran(g, 3.4, 0.42, toile(680, 84, (k) => { k.fillStyle = CRAIE; k.fillRect(0, 0, 680, 84); mot(k, 'DOSSIER PICK\'UP', 340, 45, 62, FOND); }), -w / 2 + 2.2, 2.58, -d / 2 - 0.25);
    const rabat = pave(g, w + 0.6, 0.07, 1.5, kraft, 0, 0.02, d / 2 + 0.75); rabat.receiveShadow = true;
  }
}

// ---------- À chaque image ----------
export function animerDecor(t, cam, doux) {
  if (!doux.matches) for (const f of animations) f(t); else if (!animerDecor.pose) { animerDecor.pose = true; for (const f of animations) f(1); }
  const loin = Math.hypot(cam.position.x, cam.position.z);
  for (const o of panneaux) {
    o.p.getWorldPosition(posPanneau); const r = Math.hypot(posPanneau.x, posPanneau.z);
    const derriere = (cam.position.x * posPanneau.x + cam.position.z * posPanneau.z) / r > r - 1 && loin > r - 1;
    o.v += ((derriere ? 0 : 1) - o.v) * 0.15; o.p.visible = o.v > 0.03; for (const m of o.mats) { m.opacity = o.v; m.transparent = o.v < 0.98; m.depthWrite = !m.transparent; }
  }
}
