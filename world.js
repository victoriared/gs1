'use strict';
const scene = new THREE.Scene();
scene.background = new THREE.Color('#8fcdf0');
scene.fog = new THREE.Fog('#8fcdf0', 60, 170);
const city = new THREE.Group(); scene.add(city);
const hemi = new THREE.HemisphereLight('#dcefff', '#5a4a3a', .85); scene.add(hemi);
const sun = new THREE.DirectionalLight('#fff1d6', .75); sun.position.set(25, 45, 30); scene.add(sun);

const solids = [];        // outdoor collision boxes
const doors = [];         // enterable building doors
const hideSpots = [];     // dumpsters
const nightMats = [];     // windows that light up
const lampBulbs = [];
const solid = (x, z, w, d, list = solids, soft = false) => list.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, soft });   // soft = small thing you can clip into a little

function flat(w, d, tex, x, y, z, parent = city) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), texMat(tex)); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); parent.add(m); return m;
}
flat(230, 180, surface('grass', '#62964a', 60, 46), 0, 0, 8);
for (const z of [0, 38]) {
  flat(230, 9, surface('asphalt', '#45474d', 80, 3), 0, .02, z);
  for (const s of [-1, 1]) flat(230, 2.8, surface('tile', '#aaa59a', 90, 1), 0, .04, z + s * 5.9);
  for (let x = -110; x < 112; x += 6) box(city, 2.6, .02, .22, '#e9dc9a', x, .06, z);
}
flat(3.2, 11, surface('stone', '#8a847a', 1, 4), 0, .05, 12.8);   // Oscar's path to the road
flat(3.2, 12, surface('stone', '#8a847a', 1, 4), 0, .05, 25);

/* one building. dir = +1 faces +z, -1 faces -z */
function building(o) {
  const { x, front, dir, w, h, d = 9, kind = 'brick', color = '#9b5a47', name, id, awning, signBg = '#20242e', signFg = '#fff' } = o;
  const g = new THREE.Group(); g.position.set(x, 0, front - dir * d / 2); g.rotation.y = dir > 0 ? 0 : Math.PI; city.add(g);
  const floors = Math.max(2, Math.round(h / 3));
  const f = facade(kind, color, Math.max(2, Math.round(w / 3)), floors), s = facade(kind, color, 3, floors);
  const fm = texMat(f.map, { emissive: '#000', emissiveMap: f.em }), sm = texMat(s.map, { emissive: '#000', emissiveMap: s.em });
  nightMats.push(fm, sm);
  const roof = mat('#55504c');
  box(g, w, h, d, [sm, sm, roof, roof, fm, sm], 0, h / 2, 0);
  box(g, w + .5, .4, d + .5, '#d3c9b4', 0, h + .15, 0);
  box(g, w + .1, .6, d + .1, '#6a625a', 0, .3, 0);
  box(g, 1.6, .9, 1.4, '#8d9296', rand(-w / 4, w / 4), h + .8, -1); // rooftop unit
  const z = d / 2;
  const glass = texMat(canvasTex(64, 48, c => { const gr = c.createLinearGradient(0, 0, 64, 48); gr.addColorStop(0, '#b9dcec'); gr.addColorStop(.45, '#446079'); gr.addColorStop(1, '#273646'); c.fillStyle = gr; c.fillRect(0, 0, 64, 48); c.fillStyle = '#fff5'; c.fillRect(10, 0, 4, 48); c.fillStyle = '#d8d0bc'; c.fillRect(31, 0, 2, 48); }), { emissive: '#000' });
  glass.emissiveMap = glass.map; nightMats.push(glass);
  const win = Math.max(1.4, w / 2 - 2);
  for (const s2 of [-1, 1]) { box(g, win + .25, 2.05, .1, '#e5dcc6', s2 * (w / 4 + .55), 1.65, z + .02); box(g, win, 1.8, .14, glass, s2 * (w / 4 + .55), 1.65, z + .04); }
  box(g, 2.1, 3, .1, '#e5dcc6', 0, 1.5, z + .01); box(g, 1.7, 2.7, .1, '#15110e', 0, 1.35, z + .04);
  const hinge = new THREE.Group(); hinge.position.set(-.85, 0, z + .13); g.add(hinge);
  const dm = texMat(surface('wood', id ? '#7a4a2a' : '#4d5560'));
  box(hinge, 1.68, 2.68, .12, dm, .85, 1.35, 0); box(hinge, .9, .8, .14, glass, .85, 1.95, 0); box(hinge, .1, .24, .1, '#e2c35a', 1.45, 1.3, .1);
  box(g, 2.5, .14, .7, '#9a948a', 0, .08, z + .35);
  if (awning) for (let i = 0; i < 12; i++) { const a = box(g, w * .9 / 12, .12, 1.3, i % 2 ? '#f2ead8' : awning, -w * .45 + (i + .5) * w * .9 / 12, 3.1, z + .6); a.rotation.x = .28; }
  if (name) {
    const sw = Math.min(w * .96, 11), sh = 1.7;
    box(g, sw, sh, .2, texMat(signTex(name, signBg, signFg, 320, Math.round(320 * sh / sw))), 0, 4.3, z + (awning ? .2 : .12));
  }
  solid(x, front - dir * d / 2, w, d);
  const door = { id, name, x, z: front + dir * 1.1, dir, hinge, open: 0, target: 0 };
  if (id) doors.push(door);
  return g;
}

/* North side (facing the first road) */
const apt = (x, front, dir, h, color, n) => building({ x, front, dir, w: 11, h, color, kind: pick(['brick', 'stucco', 'brick']), name: `APARTMENTS ${n}`, signBg: '#3b3430' });
apt(-67, -8, 1, 12, '#a4654c', 1);
building({ x: -52, front: -8, dir: 1, w: 13, h: 9, kind: 'stone', color: '#b8a888', name: 'CITY LIBRARY', id: 'library1' });
apt(-37, -8, 1, 9, '#7f8f9c', 2);
apt(-23, -8, 1, 18, '#9a8f80', 3);
building({ x: -11, front: -8, dir: 1, w: 9, h: 6.4, kind: 'stucco', color: '#e5b87a', name: 'SUNNY CRUMB BAKERY', id: 'bakery', awning: '#c8524a' });
building({ x: 1, front: -8, dir: 1, w: 11, h: 7, kind: 'brick', color: '#5b4646', name: 'WHAM BAM MACE IN THE HAND', id: 'weapons', awning: '#b02a2a', signBg: '#2a1010', signFg: '#ffd84a' });
building({ x: 18, front: -8, dir: 1, w: 9, h: 10, kind: 'brick', color: '#8e4f3d', name: 'MUD & WHEEL POTTERY', id: 'pottery', awning: '#3f7d74' });
building({ x: 29, front: -8, dir: 1, w: 10, h: 6.4, kind: 'stucco', color: '#d97a4a', name: 'CASA PALOMA', id: 'mexican', awning: '#2f8a4e', signBg: '#8c1f1f', signFg: '#ffe08a' });
building({ x: 41, front: -8, dir: 1, w: 9, h: 14, kind: 'brick', color: '#6f6a78', name: 'SNAPSHOT FILM LAB', id: 'photo', awning: '#caa63a' });
building({ x: 55, front: -8, dir: 1, w: 12, h: 8, kind: 'stone', color: '#7d90ab', name: 'POLICE STATION', signBg: '#14244a' });
apt(70, -8, 1, 15, '#b07a55', 4);
/* South side (facing the second road) */
apt(-62, 46, -1, 12, '#8d6b8f', 5);
building({ x: -47, front: 46, dir: -1, w: 13, h: 9, kind: 'brick', color: '#7c5040', name: 'EASTSIDE LIBRARY', id: 'library2' });
apt(-33, 46, -1, 15, '#5f8473', 6);
apt(-19, 46, -1, 9, '#c29a68', 7);
building({ x: -5, front: 46, dir: -1, w: 11, h: 7, kind: 'stucco', color: '#9fb3b8', name: 'PSS GROCERY', id: 'grocery', awning: '#2f7fb5', signBg: '#14405e' });
apt(9, 46, -1, 18, '#a65d4e', 8);
apt(23, 46, -1, 12, '#66779a', 9);
apt(37, 46, -1, 9, '#97885c', 10);
building({ x: 52, front: 46, dir: -1, w: 12, h: 8, kind: 'brick', color: '#6b4f3a', name: 'PAWN SHOP (NIGHT ONLY)', id: 'pawn', awning: '#7a3fa5', signBg: '#2b1b3a', signFg: '#ffd84a' });
const homeBuilding = building({ x: -16, front: 21, dir: -1, w: 9, h: 6.4, kind: 'stucco', color: '#d8c3a0', name: 'HOME', id: 'home', awning: '#4c9a63' });
homeBuilding.visible = false; /* hidden on the title screen so it never blocks the view */
/* Bad Feather Bank: far east end of the south road, heavily guarded */
const bank = building({ x: 76, front: 46, dir: -1, w: 14, h: 10, d: 10, kind: 'stone', color: '#c7c2b4', name: 'BAD FEATHER BANK', id: 'bank', signBg: '#14361f', signFg: '#f2d36b' });
for (const x of [-5.5, -2.8, 2.8, 5.5]) cyl(bank, .32, .38, 3.2, '#ded8c8', x, 1.6, 5.7, 8);
for (const [x, z, yaw] of [[72.2, 43.4, 0], [79.8, 43.4, 0], [68.5, 41, 1.2], [83.5, 41, -1.2], [76, 40.6, 0]]) {
  const gm = guardPerson(); gm.position.set(x, 0, z); city.add(gm); makeGuard(gm, city, 0, null, yaw); solid(x, z, .8, .8);
}
/* skyline (scenery only) */
for (let x = -100; x <= 100; x += 15) for (const [z, dir] of [[-30, 1], [66, -1]]) {
  building({ x: x + rand(-2, 2), front: z + rand(-2, 2), dir, w: rand(8, 12), h: rand(9, 26), kind: pick(['brick', 'stone', 'stucco']), color: pick(['#8b8f99', '#a27763', '#b3a58c', '#6e7f8f', '#97706f']) });
}
for (const x of [-92, -80, 85, 98]) { if (x !== -80) building({ x, front: -8, dir: 1, w: 10, h: rand(8, 16), color: '#8f7f70' }); if (x !== 85) building({ x: x - 3, front: 46, dir: -1, w: 10, h: rand(8, 16), color: '#76808a', kind: 'stone' }); }

/* Fun Land tower, from the drawing */
(() => {
  const g = new THREE.Group(); g.position.set(10.3, 0, -9.5); city.add(g);
  for (const s of [-1, 1]) { const l = box(g, .35, 6.4, .35, '#c9ccd2', s * .55, 3.1, 0); l.rotation.z = s * .17; const r = box(g, .2, 4.2, .2, '#c9ccd2', 0, 2.7, 0); r.rotation.z = s * .38; }
  const cone = new THREE.Mesh(new THREE.ConeGeometry(.9, 1.7, 4), mat('#e0533d')); cone.rotation.x = Math.PI; cone.position.y = 6.4; g.add(cone);
  cyl(g, .22, .22, 2.4, '#c9ccd2', 0, 8.1, 0); box(g, 3.2, .35, .8, '#e0533d', 0, 9.3, 0); box(g, .12, .7, .12, '#c9ccd2', 0, 9.8, 0);
  box(g, 3.4, 1.05, .25, texMat(signTex('FUN LAND', '#ffd84a', '#7a1f6a', 192, 60)), 0, 10.6, 0);
  solid(10.3, -9.5, 1.6, 1);
})();

function tree(x, z, s = 1) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(s); city.add(g);
  cyl(g, .22, .32, 2.2, '#6e4426', 0, 1.1, 0);
  for (const [dx, dy, dz, r] of [[0, 2.9, 0, 1.25], [-.8, 2.6, .2, .8], [.85, 2.7, -.2, .85], [.1, 3.7, 0, .8]]) {
    const l = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 0), mat(pick(['#2f8a3c', '#3b9a45', '#277534']))); l.position.set(dx, dy, dz); g.add(l);
  }
  solid(x, z, .35 * s, .35 * s, solids, true);
}
tree(-5.4, 17.5); tree(6, 16.5);
for (const [x, z] of [[-14, 14], [-22, 26], [-34, 17], [-50, 25], [-64, 16], [15, 25], [26, 13], [40, 24], [55, 15], [68, 28], [10, 29]]) tree(x, z, rand(.9, 1.25));
for (let x = -75; x <= 75; x += 18) for (const z of [-6.9, 31.2]) {
  cyl(city, .09, .12, 4.2, '#34383f', x + 6, 2.1, z);
  const b = box(city, .5, .3, .5, new THREE.MeshBasicMaterial({ color: '#666' }), x + 6, 4.35, z); lampBulbs.push(b);
  solid(x + 6, z, .2, .2, solids, true);
}
function dumpster(x, z) {
  box(city, 2.4, 1.3, 1.3, texMat(surface('stucco', '#2f6a4c')), x, .75, z); box(city, 2.5, .14, 1.4, '#1f4733', x, 1.47, z);
  solid(x, z, 2.4, 1.3); hideSpots.push({ x, z });
}
dumpster(-30.3, -9); dumpster(47.8, -9); dumpster(-26, 46.8); dumpster(16, 46.8); dumpster(-18, 22);
for (const [x, z] of [[-8, 9], [8, 31], [-42, 12], [34, 30]]) { box(city, 2.2, .16, .7, '#8a5a34', x, .55, z); box(city, 2.2, .6, .14, '#8a5a34', x, .95, z + .3); box(city, .2, .5, .6, '#333', x - .8, .25, z); box(city, .2, .5, .6, '#333', x + .8, .25, z); solid(x, z, 2.2, .5, solids, true); }

/* ---------- vehicles ---------- */
function carMesh(color, police) {
  const g = new THREE.Group();
  box(g, 2, .72, 4, police ? '#f1f1f1' : color, 0, .75, 0);
  box(g, 1.8, .7, 2.1, police ? '#1f2d55' : color, 0, 1.42, -.25);
  box(g, 1.84, .46, 1.7, '#8fc3df', 0, 1.46, -.25); box(g, 1.55, .46, 2.14, '#8fc3df', 0, 1.46, -.25);
  for (const x of [-1, 1]) for (const z of [-1.3, 1.3]) { const w = cyl(g, .45, .45, .34, '#16161a', x, .45, z, 8); w.rotation.z = Math.PI / 2; const h = cyl(g, .18, .18, .37, '#b9bec6', x, .45, z, 6); h.rotation.z = Math.PI / 2; }
  for (const x of [-.65, .65]) { box(g, .35, .22, .08, '#fff3b0', x, .82, 2.02); box(g, .35, .2, .08, '#d8322a', x, .82, -2.02); }
  const dent = new THREE.Group(); dent.visible = false; g.add(dent);
  box(dent, 1.9, .5, 1.05, '#2a2a2e', 0, .98, 1.5).rotation.x = -.45;
  box(dent, 1.7, .32, .5, '#4a4a50', .1, .5, 2.15).rotation.z = .2;
  box(dent, .55, .5, .4, '#0c0c0e', .55, .8, 2.0); box(dent, .3, .08, .9, '#8a8f98', -.5, 1.18, 1.7).rotation.z = .6;
  const smoke = new THREE.Group(); smoke.position.set(0, 1.2, 1.7); smoke.visible = false; g.add(smoke);
  for (let i = 0; i < 4; i++) smoke.add(new THREE.Mesh(new THREE.BoxGeometry(.4, .4, .4), new THREE.MeshBasicMaterial({ color: '#555', transparent: true, opacity: .6 })));
  g.userData.dent = dent; g.userData.smoke = smoke;
  if (police) { g.userData.red = box(g, .45, .2, .35, new THREE.MeshBasicMaterial({ color: '#f33' }), -.3, 1.9, -.25); g.userData.blue = box(g, .45, .2, .35, new THREE.MeshBasicMaterial({ color: '#36f' }), .3, 1.9, -.25); }
  return g;
}
const REPAIR = { x: -80, z: -5.2 };
function scooterMesh(color) {
  const g = new THREE.Group();
  box(g, .4, .16, 1.5, color, 0, .42, 0); box(g, .12, 1.1, .12, '#999', 0, .95, .66); box(g, .8, .1, .1, '#222', 0, 1.5, .66);
  for (const z of [-.72, .72]) { const w = cyl(g, .28, .28, .18, '#16161a', 0, .28, z, 8); w.rotation.z = Math.PI / 2; }
  const dent = new THREE.Group(); dent.visible = false; g.add(dent);
  box(dent, .1, .8, .1, '#222', 0, .65, .95).rotation.x = .7; box(dent, .9, .1, .1, '#222', .2, 1.25, .35).rotation.z = .5;
  const smoke = new THREE.Group(); smoke.position.set(0, .9, .8); smoke.visible = false; g.add(smoke);
  for (let i = 0; i < 3; i++) smoke.add(new THREE.Mesh(new THREE.BoxGeometry(.3, .3, .3), new THREE.MeshBasicMaterial({ color: '#555', transparent: true, opacity: .6 })));
  g.userData.dent = dent; g.userData.smoke = smoke;
  return g;
}

/* ---------- interiors ---------- */
const FOOD = (name, color, price) => ({ name, color, price, edible: true });
const THING = (name, color, price) => ({ name, color, price });
const WEAPON = (name, color, price, weapon) => ({ name, color, price, weapon });
const BOOKS = [
  ['The Quiet Pigeon', 'A pigeon learns every secret in the city just by looking busy near a crumb.'],
  ['Birds of the Coast', 'Gulls steal fries. Crows remember faces. Be polite to crows.'],
  ['Banking for Beginners', 'Chapter 9 has a pencil note: "The Bad Feather vault clock runs 3 minutes slow."'],
  ['Clay and Patience', 'Wet your hands, steady your elbows, and pull up slowly.'],
  ['Night Walks', 'When the coyotes sing, the streets belong to the careful.']
];
const SHOPS = {
  bank: { title: 'Bad Feather Bank', wall: ['stone', '#b9b4a4'], floor: ['tile', '#cfc8b6'], music: 'mainMusic', staff: 'Teller', items: [THING('Bank pen', '#2b4fb0', 1), THING('Free lollipop', '#ff5a8a', 1)] },
  library1: { title: 'City Library', wall: ['wood', '#8a6a48'], floor: ['wood', '#a57e52'], music: 'oscarPiano', staff: 'Librarian', library: true },
  library2: { title: 'Eastside Library', wall: ['brick', '#8d5f4c'], floor: ['wood', '#7d6248'], music: 'oscarPiano', staff: 'Librarian', library: true },
  bakery: { title: 'Sunny Crumb Bakery', wall: ['stucco', '#f0d6a6'], floor: ['tile', '#d9a877'], music: 'oscarPiano', staff: 'Baker', items: [FOOD('Croissant', '#d99a3f', 4), FOOD('Baguette', '#c98a45', 5), FOOD('Pink cupcake', '#f08ab0', 3), FOOD('Cinnamon roll', '#a96a35', 4), FOOD('Cookie', '#8f5a2c', 2), FOOD('Pie', '#d4552f', 9)] },
  mexican: { title: 'Casa Paloma', wall: ['stucco', '#e8904f'], floor: ['tile', '#b4583a'], music: 'restaurantMusic', staff: 'Waiter', restaurant: true, items: [FOOD('Chips and salsa', '#e8c046', 4), FOOD('Taco', '#e3a335', 3), FOOD('Burrito', '#d8c39a', 8), FOOD('Churro', '#b8742f', 3)] },
  photo: { title: 'Snapshot Film Lab', wall: ['brick', '#6a5a68'], floor: ['wood', '#55463c'], music: 'oscarPiano', staff: 'Film clerk', photo: true, items: [THING('Film roll', '#f2c200', 6), THING('Old camera', '#33353b', 25), THING('Picture frame', '#b98a44', 8)] },
  weapons: { title: 'Wham Bam Mace in the Hand', wall: ['brick', '#5b4646'], floor: ['wood', '#4a3a30'], music: 'mainMusic', staff: 'Weapons dealer', items: [WEAPON('Mace', '#8d949e', 100, 'mace'), WEAPON('Spike bat', '#a9743f', 20, 'spikebat'), WEAPON('Taser', '#e8c52a', 150, 'taser')] },
  grocery: { title: 'PSS Grocery', wall: ['stucco', '#cfe0d2'], floor: ['tile', '#e6e0d0'], music: 'oscarPiano', staff: 'Cashier', items: [FOOD('Apple', '#c8352a', 1), FOOD('Banana', '#e8d23a', 1), FOOD('Milk carton', '#f4f4f0', 3), FOOD('Bread loaf', '#c98a45', 3), FOOD('Bag of chips', '#e8a23a', 2), FOOD('Energy bar', '#6a4a2a', 3)] },
  pawn: { title: 'Pawn Shop', wall: ['wood', '#4a3a52'], floor: ['wood', '#3a2c26'], music: 'oscarPiano', staff: 'Pawnbroker', pawn: true, items: [THING('Used watch', '#c9c9d0', 15), THING('Old radio', '#3a3d44', 12), THING('Gold chain', '#e2c35a', 30)] },
  home: { title: 'Home', wall: ['stucco', '#c9b99c'], floor: ['wood', '#9a7a58'], music: 'oscarPiano', home: true },
  pottery: { title: 'Mud & Wheel Pottery', wall: ['stucco', '#d9cdb4'], floor: ['wood', '#9a7a58'], music: 'oscarPiano', staff: 'Potter', pottery: true, items: [THING('Blue mug', '#3f6fb5', 7), THING('Clay bird', '#c8714a', 9), THING('Green vase', '#4c8f63', 14)] }
};
const ROOM = { w: 16, d: 13 };
function foodModel(item) {
  const g = new THREE.Group(), n = item.name;
  if (item.weapon) { const w = weaponMesh(item.weapon); w.scale.setScalar(.7); w.rotation.z = Math.PI / 2; w.position.y = .12; g.add(w); return g; }
  if (/Baguette|Churro|Burrito|pen/.test(n)) { const m = cyl(g, .1, .1, .7, item.color, 0, .1, 0, 7); m.rotation.z = Math.PI / 2; }
  else if (/cupcake/.test(n)) { cyl(g, .17, .12, .2, '#8a5a34', 0, .1, 0, 8); cyl(g, 0, .2, .24, item.color, 0, .32, 0, 8); }
  else if (/Cookie|Cinnamon|Pie|Chips/.test(n)) cyl(g, .27, .22, .15, item.color, 0, .08, 0, 9);
  else if (/Taco|Croissant/.test(n)) { const m = new THREE.Mesh(new THREE.TorusGeometry(.2, .1, 4, 6, Math.PI), mat(item.color)); m.position.y = .08; g.add(m); }
  else if (/mug|vase|lollipop/.test(n)) cyl(g, .13, .18, .38, item.color, 0, .19, 0, 8);
  else box(g, .34, .3, .24, item.color, 0, .15, 0);
  return g;
}
function buildInterior(id, index) {
  const s = SHOPS[id], g = new THREE.Group(); g.position.set(1000 + index * 50, 0, 0); g.visible = false; scene.add(g);
  const room = { id, shop: s, group: g, ox: g.position.x, solids: [], items: [], spots: [], customers: [] };
  const { w, d } = ROOM;
  flat(w, d, surface(s.floor[0], s.floor[1], 7, 6), 0, 0, 0, g);
  const wallTex = n => texMat(surface(s.wall[0], s.wall[1], n / 2.5, 2));
  const wall = (len, x, z, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(len, 5), wallTex(len)); m.position.set(x, 2.5, z); m.rotation.y = ry; g.add(m); const sk = new THREE.Mesh(new THREE.PlaneGeometry(len, .35), mat('#3c2c22')); sk.position.set(x, .18, z); sk.rotation.y = ry; sk.translateZ(.02); g.add(sk); };
  wall(w, 0, -d / 2, 0); wall(w, 0, d / 2, Math.PI); wall(d, -w / 2, 0, Math.PI / 2); wall(d, w / 2, 0, -Math.PI / 2);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(7, 1.5), new THREE.MeshBasicMaterial({ map: signTex(s.title.toUpperCase(), '#20242e', '#ffe7a8', 320, 69) })); sign.position.set(1, 3.15, -d / 2 + .05); g.add(sign);
  const exit = new THREE.Group(); exit.position.set(-.85, 0, d / 2 - .06); g.add(exit);
  const em = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 2.7), texMat(surface('wood', '#7a4a2a'))); em.rotation.y = Math.PI; em.position.set(.85, 1.35, 0); exit.add(em);
  room.exit = { hinge: exit, open: 0, target: 0, inside: true };
  const lamp = new THREE.PointLight('#ffe2b0', .35, 30); lamp.position.set(0, 4.5, 0); g.add(lamp);
  const block = (bw, bh, bd, m, x, z) => { box(g, bw, bh, bd, m, x, bh / 2, z); solid(x, z, bw, bd, room.solids); };
  const wood = texMat(surface('wood', '#8a5c38'));
  /* counter and staff */
  if (!s.home) {
    block(5, 1.15, 1, wood, 3.8, -3.4); box(g, 5.2, .12, 1.2, '#d9d2c0', 3.8, 1.2, -3.4);
    box(g, .6, .4, .4, '#30343c', 5.4, 1.45, -3.4);
    room.staff = person(id === 'bank' ? '#2c3a52' : '#e7e2d6', '#33363b', pick(SKINS), pick(['#221a14', '#6b4423']));
    room.staff.position.set(3.8, 0, -4.8); g.add(room.staff); room.staffAngle = 0;
  }
  const addItem = (item, x, y, z) => { const m = foodModel(item); m.position.set(x, y, z); g.add(m); room.items.push({ ...item, mesh: m, x, z, taken: false }); };
  const shelf = (x, z, len, books) => {
    block(len, 1, .8, wood, x, z);
    if (!books) return;
    box(g, len, 2.4, .3, wood, x, 1.7, z - .25);
    for (let row = 0; row < 3; row++) { box(g, len, .08, .55, '#5a3a24', x, 1.05 + row * .75, z - .05); for (let bx = -len / 2 + .2; bx < len / 2 - .2; bx += .2) box(g, .15, rand(.4, .62), .3, pick(SHIRTS), x + bx, 1.35 + row * .75, z); }
  };
  if (s.library) {
    shelf(-5, -5.6, 4.6, true); shelf(-.6, -5.6, 3.4, true); shelf(-5.4, -1.2, 4, true); shelf(-5.4, 2.8, 4, true);
    BOOKS.forEach((b, i) => { const spot = [[-6, -4.7], [-3.8, -4.7], [-.6, -4.7], [-5.4, -.3], [-5.4, 3.7]][i]; addItem({ name: b[0], color: pick(SHIRTS), price: 12, book: b[1] }, spot[0], 1.2, spot[1] - .5); });
    block(2.8, .8, 1.5, wood, 3.5, 1.5); for (const x of [2.6, 4.4]) { box(g, .7, .12, .7, '#7a3f3f', x, .55, 2.8); box(g, .7, .9, .12, '#7a3f3f', x, 1, 3.15); }
  } else if (s.restaurant) {
    s.items.forEach((it, i) => addItem(it, 2 + i * 1.2, 1.28, -3.35));
    const cloth = texMat(canvasTex(32, 32, c => { c.fillStyle = '#f2ead8'; c.fillRect(0, 0, 32, 32); c.fillStyle = '#c8433a'; c.fillRect(0, 0, 32, 5); c.fillStyle = '#2f8a4e'; c.fillRect(0, 8, 32, 5); c.fillStyle = '#e0a52f'; c.fillRect(0, 16, 32, 3); }));
    for (const [x, z] of [[-4.5, -2.5], [-4.5, 2], [4, 2]]) { block(1.9, .85, 1.5, cloth, x, z); for (const sx of [-1.5, 1.5]) { box(g, .7, .12, .7, '#8a5a34', x + sx, .55, z); box(g, .12, .9, .7, '#8a5a34', x + sx * 1.22, 1, z); } }
    room.table = { x: -4.5, z: 2 };
    for (let i = 0; i < 18; i++) box(g, .45, .35, .03, ['#e0533d', '#ffd84a', '#3f9a63', '#3f6fb5'][i % 4], -7.3 + i * .85, 4.4 - Math.sin(i) * .08, -2);
    const c = randomPerson(); c.position.set(5.5, -.35, 2); c.rotation.y = -Math.PI / 2; c.userData.lL.rotation.x = c.userData.lR.rotation.x = -1.4; g.add(c);
  } else if (s.pottery) {
    shelf(-5.6, -5.5, 4); shelf(-1.2, -5.5, 3.4);
    s.items.forEach((it, i) => addItem(it, -6.6 + i * 1.5, 1.0, -5.4));
    cyl(g, .65, .75, .75, '#59616c', -4, .38, 0, 9); cyl(g, .55, .55, .08, '#b9bec6', -4, .82, 0, 12); room.clay = cyl(g, .18, .3, .45, '#b5714a', -4, 1.08, 0, 10);
    box(g, .6, .5, .6, '#8a5c38', -4, .25, 1.1); solid(-4, 0, 1.4, 1.4, room.solids);
    room.spots.push({ x: -4, z: 1.1, kind: 'wheel' });
    block(2, 2, 1.4, texMat(surface('brick', '#9b5a47')), 6.7, 1); room.potShelf = 0;
    shelf(-.5, 1.8, 3); shelf(3, 4, 2.4);
  } else if (s.home) {
    flat(6, 5, canvasTex(32, 32, c => { c.fillStyle = '#8c3a3a'; c.fillRect(0, 0, 32, 32); c.fillStyle = '#d9b44a'; c.fillRect(2, 2, 28, 2); c.fillRect(2, 28, 28, 2); grain(c, 32, 32, 120, .15); }), -1, .03, 1.5, g);
    box(g, 2.4, .5, 3.8, '#6a4a2a', -5.4, .25, -4.2); box(g, 2.2, .3, 3.4, '#e8e2d0', -5.4, .65, -4.1); box(g, 2.2, .34, 1.7, '#3f6fb5', -5.4, .82, -3.4); box(g, 1.2, .25, .7, '#fff', -5.4, .92, -5.5);
    solid(-5.4, -4.2, 2.4, 3.8, room.solids); room.spots.push({ x: -5.4, z: -2.1, kind: 'bed' });
    block(3, 2.6, 1, wood, 4.5, -5.8); box(g, .05, 2.4, .05, '#3c2418', 4.5, 1.3, -5.28); box(g, .12, .3, .08, '#e2c35a', 4.3, 1.3, -5.25); box(g, .12, .3, .08, '#e2c35a', 4.7, 1.3, -5.25);
    room.spots.push({ x: 4.5, z: -4.4, kind: 'cupboard' });
    block(3, .9, 1.2, texMat(surface('stucco', '#5f6f8f')), 0, 3.6); box(g, 3, .7, .3, '#5f6f8f', 0, 1.2, 4.1);
    block(1.4, .8, 1.4, wood, 3, 1.2); box(g, .4, .35, .4, '#e8c52a', 3, 1.0, 1.2);
    box(g, 1.6, 1.1, .08, '#3f6fb5', -2, 2.7, -d / 2 + .1); box(g, 1.4, .9, .1, '#bfe3f3', -2, 2.7, -d / 2 + .12);
  } else {
    shelf(-5, -5.5, 4.6); shelf(-5.4, 0, 3.6);
    s.items.forEach((it, i) => { if (id === 'bank') addItem(it, 2.4 + i * 1.3, 1.28, -3.35); else addItem(it, i < 3 ? -6.4 + i * 1.5 : -6.4 + (i - 3) * 1.5, 1.02, i < 3 ? -5.4 : .1); });
  }
  if (s.photo) {
    block(1.6, 1.5, 1, texMat(surface('stucco', '#7b8088')), -1.2, -5.4); box(g, .8, .5, .05, '#7ee0a0', -1.2, 1.2, -4.87); room.spots.push({ x: -1.2, z: -4.4, kind: 'develop' });
    for (let i = 0; i < 7; i++) { box(g, .06, .75, .6, '#f5f0e2', -7.95, 2.6 + (i % 2) * .15, -4 + i * 1.1); box(g, .07, .5, .45, pick(SHIRTS), -7.93, 2.65 + (i % 2) * .15, -4 + i * 1.1); }
  }
  if (id === 'bank') {
    const v = cyl(g, 1.5, 1.5, .4, '#8d949e', -3.4, 1.9, -6.35, 14); v.rotation.x = Math.PI / 2;
    const k = cyl(g, .4, .4, .3, '#d9b44a', -3.4, 1.9, -6.05, 8); k.rotation.x = Math.PI / 2;
    for (const x of [-5, -2.6, -.2]) { cyl(g, .08, .12, 1, '#d9b44a', x, .5, -3.4, 8); } box(g, 4.8, .08, .08, '#a8231f', -2.6, .9, -3.4);
    room.spots.push({ x: -3.4, z: -4.4, kind: 'vault' });
  }
  if (id === 'bank') {
    room.guards = [];
    for (const [x, z, yaw] of [[-6, -1.5, .5], [-1, -2, 3.14], [6.5, .5, 3.6], [-5, 3.5, 1], [3.5, 3.8, 2.6]]) {
      const gm = guardPerson(); gm.position.set(x, 0, z); g.add(gm); solid(x, z, .8, .8, room.solids); room.guards.push(makeGuard(gm, g, g.position.x, 'bank', yaw));
    }
  }
  cyl(g, .35, .25, .6, '#9b5a47', 7, .3, 5.4); const bush = new THREE.Mesh(new THREE.IcosahedronGeometry(.6, 0), mat('#2f8a3c')); bush.position.set(7, 1.1, 5.4); g.add(bush);
  return room;
}
const rooms = {}; Object.keys(SHOPS).forEach((id, i) => rooms[id] = buildInterior(id, i));

/* jail cell */
const jail = new THREE.Group(); jail.position.set(900, 0, 0); jail.visible = false; scene.add(jail);
flat(7, 7, surface('stone', '#77767a', 3, 3), 0, 0, 0, jail);
for (const [x, z, ry] of [[0, -3.5, 0], [-3.5, 0, Math.PI / 2], [3.5, 0, -Math.PI / 2]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(7, 5), texMat(surface('brick', '#6c6a70', 3, 2))); m.position.set(x, 2.5, z); m.rotation.y = ry; jail.add(m); }
for (let x = -3.4; x <= 3.4; x += .55) cyl(jail, .05, .05, 4.2, '#222830', x, 2.1, 2.4);
box(jail, 2.6, .45, 1.2, '#4a5568', -1.8, .5, -2.6); box(jail, .6, .2, .9, '#ddd', -2.8, .82, -2.6);

/* Fix-It Garage: drive a damaged car onto the striped pad to repair it */
building({ x: REPAIR.x, front: -8, dir: 1, w: 12, h: 6.6, kind: 'brick', color: '#6d7a86', name: 'GO GO CARS', awning: '#e0a52f', signBg: '#1d3a6b', signFg: '#ffd84a' });
flat(8, 3.4, canvasTex(32, 32, g => { g.fillStyle = '#e8c52a'; g.fillRect(0, 0, 32, 32); g.fillStyle = '#222'; for (let i = -32; i < 32; i += 16) for (let k = 0; k < 32; k++) g.fillRect(i + k, k, 8, 1); grain(g, 32, 32, 80, .15); }, 4, 1), REPAIR.x, .08, REPAIR.z);
cyl(city, .12, .12, 7, '#34383f', REPAIR.x + 5.2, 3.5, REPAIR.z + 1.4);
box(city, 3.4, 1.1, .25, texMat(signTex('REPAIR $50', '#1d3a6b', '#ffd84a', 256, 80)), REPAIR.x + 5.2, 7.2, REPAIR.z + 1.4);
