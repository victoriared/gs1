'use strict';
/* ---------- renderer: drawn small, scaled up = chunky pixels ---------- */
const renderer = new THREE.WebGLRenderer({ canvas: $('#game'), antialias: false, preserveDrawingBuffer: true });
renderer.outputEncoding = THREE.sRGBEncoding;
const camera = new THREE.PerspectiveCamera(58, 1, .1, 300);
function resize() {
  const a = innerWidth / innerHeight, h = a < 1 ? 520 : 360;
  renderer.setSize(Math.round(h * a), h, false); camera.aspect = a; camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();

/* ---------- state ---------- */
const DAY_LENGTH = 900; // seconds for a full day + night (15 minutes)
const G = { mode: 'title', busy: false, time: DAY_LENGTH * .15, day: 1, money: 20, inv: [], room: null, wanted: false, hidden: false, hideTime: 0,
  sneak: 30, weapon: null, vehicle: null, friends: ['Jacob', 'Jane', 'Emma'], film: [], photos: [], chaseNpc: null, stats: { pots: 0 } };
const player = person('#d8d4c8', '#3b4a6b', '#d9a47c', '#4a2f1c'); scene.add(player);
player.position.set(0, 0, 13.5); player.rotation.y = Math.PI;
const held = {};
for (const k of Object.keys(WEAPONS)) { const m = weaponMesh(k); m.position.set(0, -.68, .15); m.rotation.x = 1.3; m.visible = false; m.traverse(o => { o.userData.keep = true; }); player.userData.aR.add(m); held[k] = m; }
function setWeapon(k) { G.weapon = k; for (const key in held) held[key].visible = key === k; }
const handPhone = new THREE.Group(); box(handPhone, .26, .46, .05, '#111'); box(handPhone, .2, .38, .02, new THREE.MeshBasicMaterial({ color: '#8fd0ff' }), 0, 0, -.035); handPhone.position.set(0, 1.42, .52); handPhone.visible = false; player.userData.body.add(handPhone); handPhone.traverse(o => { o.userData.keep = true; });

const guide = person('#e9e6dc', '#4a4d55', '#f1c9a5', '#8f8f8f', true); guide.position.set(-3.2, 0, 11); guide.rotation.y = .6; city.add(guide);
const guideTag = new THREE.Sprite(new THREE.SpriteMaterial({ map: signTex('The new one?', '#fff', '#111', 192, 48) })); guideTag.scale.set(2.6, .65, 1); guideTag.position.set(0, 2.75, 0); guide.add(guideTag);

/* ---------- UI ---------- */
let toastTimer;
function toast(t, ms = 3200) { $('#toast').textContent = t; clearTimeout(toastTimer); toastTimer = setTimeout(() => $('#toast').textContent = '', ms); }
let dialogResolve = null;
function ask(who, text, choices = ['OK']) {
  if (dialogResolve) dialogResolve(-1);
  const d = $('#dialog'); d.innerHTML = '<h3></h3><p></p><div class="row"></div>';
  d.querySelector('h3').textContent = who; d.querySelector('p').textContent = text; d.classList.remove('hide');
  return new Promise(res => {
    dialogResolve = i => { dialogResolve = null; d.classList.add('hide'); res(i); };
    choices.forEach((c, i) => { const b = document.createElement('button'); b.textContent = `${i + 1}. ${c}`; b.onclick = () => dialogResolve && dialogResolve(i); d.querySelector('.row').appendChild(b); });
  });
}
async function fade(on, text = '') { const f = $('#fade'); if (on) { f.querySelector('span').textContent = text; f.style.pointerEvents = 'auto'; } f.style.opacity = on ? 1 : 0; await wait(650); if (!on) { f.style.pointerEvents = 'none'; f.querySelector('span').textContent = ''; } }
const paused = () => G.busy || dialogResolve || !$('#phone').classList.contains('hide') || !$('#pot').classList.contains('hide');

/* ---------- input ---------- */
const keys = {}, lastTap = {};
function press(code) {
  Sound.start();
  if (dialogResolve) { const n = +code.replace(/^(Digit|Numpad)/, ''); const b = $('#dialog').querySelectorAll('button'); if (n >= 1 && n <= b.length) b[n - 1].click(); else if ((code === 'Enter' || code === 'Escape') && b.length === 1) b[0].click(); return; }
  if (G.mode !== 'play') { if (G.mode === 'title' && code === 'Enter') startGame(); return; }
  if (code === 'Escape') { closePhone(); return; }
  if (code === 'KeyP') return $('#phone').classList.contains('hide') ? openPhone() : closePhone();
  if (paused()) return;
  const now = performance.now(), dbl = now - (lastTap[code] || 0) < 320; lastTap[code] = now;
  if (code === 'ArrowUp' || code === 'KeyW') { if (dbl) { const n = nearestNpc(3.2); if (n) { lastTap[code] = 0; talk(n); } } }
  if (code === 'ArrowDown' || code === 'KeyS') { if (dbl) { lastTap[code] = 0; openBag(); } }
  if (code === 'KeyE' && actions[0]) actions[0].fn();
  if (code === 'KeyB' && actions[1]) actions[1].fn();
  if (code === 'KeyN') toggleDay();
  if (code === 'KeyG' && G.chaseNpc) chaseScene(G.chaseNpc);
  if (code === 'KeyX') pickpocket();
  if (code === 'Space' || code === 'KeyR') spaceAction();
  if (code === 'KeyF') dogMenu();
  if (code === 'KeyK') takePhoto();
  if (code === 'KeyH') $('#help').classList.toggle('hide');
}
addEventListener('keydown', e => { if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return; if (/Arrow|Space/.test(e.code)) e.preventDefault(); keys[e.code] = true; if (!e.repeat) press(e.code); });
addEventListener('keyup', e => keys[e.code] = false);
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
document.querySelectorAll('#pad button').forEach(b => {
  const k = b.dataset.k, up = () => keys[k] = false;
  b.onpointerdown = e => { e.preventDefault(); if (k === 'ShiftLeft') { keys[k] = !keys[k]; return; } keys[k] = true; press(k); };
  if (k !== 'ShiftLeft') b.onpointerup = b.onpointerleave = b.onpointercancel = up;
});
const hudButton = (id, fn) => $(id).onclick = e => { e.currentTarget.blur(); Sound.start(); fn(); };
hudButton('#bDay', () => toggleDay());
hudButton('#bPhone', () => { if (!G.busy && !dialogResolve) $('#phone').classList.contains('hide') ? openPhone() : closePhone(); });
hudButton('#bInv', () => { if (!paused()) openBag(); });
hudButton('#bSound', () => $('#bSound').textContent = 'SOUND: ' + (Sound.toggle() ? 'ON' : 'OFF'));
hudButton('#bDev', () => { if (!paused()) devMenu(); });
hudButton('#chase', () => { if (G.chaseNpc && !paused()) chaseScene(G.chaseNpc); });
hudButton('#bHome', () => { if ($('#screen').dataset.page === 'home') closePhone(); else phoneHome(); });
/* ---------- title screen: letters drift out of line at 10 frames per second ---------- */
const letters = [];
document.querySelectorAll('#logo div').forEach(div => { for (const ch of div.dataset.t) { const s = document.createElement('span'); s.innerHTML = ch === ' ' ? '&nbsp;' : ch; div.appendChild(s); letters.push({ s, y: 0, target: 0, row: div }); } });
letters.forEach((l, i) => l.y = l.target = (i % 2 ? 1 : -1) * rand(.07, .17));
function newTarget(i) {
  const l = letters[i], near = [letters[i - 1], letters[i + 1]].filter(n => n && n.row === l.row);
  for (let n = 0; n < 40; n++) { const t = rand(-.2, .2); if (Math.abs(t - l.target) > .06 && near.every(o => Math.abs(o.target - t) > .07)) return t; }
  return -l.target;
}
let tick = 0, turn = 0;
const titleTimer = setInterval(() => {
  if (G.mode !== 'title') return;
  tick++;
  if (tick % 2 === 0) { turn = (turn + 1 + Math.floor(Math.random() * (letters.length - 1))) % letters.length; letters[turn].target = newTarget(turn); }
  for (const l of letters) { const d = l.target - l.y; l.y += clamp(d, -.045, .045); l.s.style.transform = `translateY(${l.y.toFixed(3)}em)`; }
  $('#play').style.transform = `translate(-50%,${Math.round(Math.sin(tick * .55) * 9)}px)`;
}, 100);
$('#play').onclick = () => { Sound.start(); startGame(); };

async function startGame() {
  if (G.mode !== 'title') return;
  Sound.start(); G.mode = 'starting'; G.busy = true; $('#play').blur();
  await fade(true); $('#title').classList.add('hide'); clearInterval(titleTimer); homeBuilding.visible = true;
  G.mode = 'play'; Sound.setMusic('mainMusic'); $('#hud').classList.remove('hide'); snapCamera(); await fade(false);
  guideTag.visible = false; Sound.play('npcVoice');
  await ask('THE NEW ONE', "Hey, you're new! Welcome to town. Press UP to walk forward, DOWN to back up, LEFT and RIGHT to turn. Hold SHIFT to sprint.", ['Next']);
  Sound.play('npcVoice');
  await ask('THE NEW ONE', 'Next to someone? Double-tap UP to talk. Double-tap DOWN to open your bag. P opens your phone. E uses doors and picks things up.', ['Next']);
  Sound.play('npcVoice');
  await ask('THE NEW ONE', "That's your house right behind you. The bed skips the night and the cupboard keeps your money safe. Watch your health, energy and SUS bars, and check the map.", ['Next']);
  Sound.play('npcVoice');
  await ask('THE NEW ONE', "Big goal: Bad Feather Bank, way over on the far east end of the south road. It's HEAVILY guarded. Be sneaky. Keep your sneak meter past 60% and nobody sees you take things.", ["Let's go"]);
  G.busy = false; setTimeout(() => $('#help').classList.add('hide'), 45000);
}

/* ---------- movement and camera ---------- */
function collide(pos, r, list) {
  for (const s of list) {
    const r2 = s.soft ? r * .25 : r;
    if (pos.x > s.x0 - r2 && pos.x < s.x1 + r2 && pos.z > s.z0 - r2 && pos.z < s.z1 + r2) {
      const a = pos.x - (s.x0 - r2), b = s.x1 + r2 - pos.x, c = pos.z - (s.z0 - r2), d = s.z1 + r2 - pos.z, m = Math.min(a, b, c, d);
      if (m === a) pos.x = s.x0 - r2; else if (m === b) pos.x = s.x1 + r2; else if (m === c) pos.z = s.z0 - r2; else pos.z = s.z1 + r2;
    }
  }
}
function bounds(pos, r = .45) {
  if (G.room) { const m = G.room; pos.x = clamp(pos.x, m.ox - ROOM.w / 2 + r, m.ox + ROOM.w / 2 - r); pos.z = clamp(pos.z, -ROOM.d / 2 + r, ROOM.d / 2 - r);
    pos.x -= m.ox; collide(pos, r, m.solids); pos.x += m.ox;
  } else { pos.x = clamp(pos.x, -108, 108); pos.z = clamp(pos.z, -27, 63); collide(pos, r, solids); }
}
let speed = 0, stepT = 0, vSpeed = 0;
function movePlayer(dt) {
  const f = (keys.ArrowUp || keys.KeyW ? 1 : 0) - (keys.ArrowDown || keys.KeyS ? 1 : 0);
  const t = (keys.ArrowLeft || keys.KeyA ? 1 : 0) - (keys.ArrowRight || keys.KeyD ? 1 : 0);
  const sprint = keys.ShiftLeft || keys.ShiftRight, sneaking = keys.KeyC;
  if (G.hidden) { speed = 0; if (f || t) unhide(); return; }
  if (G.vehicle) {
    const v = G.vehicle, max = (sprint ? v.max : v.max * .65) * (1 - .12 * v.dmg);
    v.crashT = Math.max(0, (v.crashT || 0) - dt);
    vSpeed += f * 16 * dt; vSpeed *= f ? 1 : Math.pow(.25, dt); vSpeed = clamp(vSpeed, -5, max);
    player.rotation.y += t * dt * 2.1 * clamp(vSpeed / 5, -1, 1);
    const p = player.position, bx = p.x, bz = p.z;
    p.x += Math.sin(player.rotation.y) * vSpeed * dt; p.z += Math.cos(player.rotation.y) * vSpeed * dt;
    const wx = p.x, wz = p.z, pv = vSpeed; bounds(p, v.car ? 1.4 : .7);
    let hit = Math.hypot(p.x - wx, p.z - wz) > .01, other = null;
    if (!hit) for (const o of vehicles) {
      if (o === v) continue; const op = o.mesh.position;
      if (Math.hypot(p.x - op.x, p.z - op.z) < (v.car ? 2 : 1.2) + (o.car ? 2 : 1.2) - .4) { hit = true; other = o; o.hold = 2; op.x += Math.sin(player.rotation.y) * 1.2; op.z += Math.cos(player.rotation.y) * 1.2; p.x -= Math.sin(player.rotation.y) * .4; p.z -= Math.cos(player.rotation.y) * .4; }
    }
    if (hit) { if (Math.abs(pv) > 6 && !v.crashT) crashVehicle(v, other); else vSpeed *= .9; }
    speed = Math.hypot(p.x - bx, p.z - bz) / Math.max(dt, .001);
    v.mesh.position.copy(p); v.mesh.rotation.y = player.rotation.y;
    walkAnim(player, 0, dt); if (v.car) player.visible = false;
    stepT -= dt; if (stepT < 0 && speed > 1) { Sound.play('carEngine'); stepT = .2; }
    return;
  }
  const run = sprint && G.energy > 0; G.running = f > 0 && run && !sneaking;
  const v = f > 0 ? (run ? 8.2 : sneaking ? 2 : 4.2) : f < 0 ? -2.4 : 0;
  speed = Math.abs(v);
  player.rotation.y += t * dt * 2.7;
  player.position.x += Math.sin(player.rotation.y) * v * dt; player.position.z += Math.cos(player.rotation.y) * v * dt;
  bounds(player.position); bodyCollide(player.position, .45);
  walkAnim(player, speed, dt);
  player.userData.body.scale.y = sneaking ? .78 : 1;
  if (G.weapon) player.userData.aR.rotation.x = -.9 - (G.swing > 0 ? Math.sin(G.swing * 10.5) * 1.4 : 0);
  if (speed) { stepT -= dt; if (stepT < 0) { Sound.play(sprint && f > 0 ? 'sprint' : 'footstep'); stepT = sprint ? .25 : sneaking ? .7 : .43; } }
}
const camPos = new THREE.Vector3(), camLook = new THREE.Vector3();
let cine = null; // function(t) that places the camera during cut scenes
function wantedCamera() {
  const p = player.position, a = player.rotation.y, far = G.vehicle ? 9 : G.room ? 4.6 : 6.4, h = G.room ? 3.9 : G.vehicle ? 4.4 : 3.5;
  const c = new THREE.Vector3(p.x - Math.sin(a) * far, h, p.z - Math.cos(a) * far);
  if (G.room) { c.x = clamp(c.x, G.room.ox - 7.6, G.room.ox + 7.6); c.z = clamp(c.z, -6.1, 6.2); }
  else { // pull the camera in if a building is in the way
    for (let i = 1; i <= 10; i++) { const k = i / 10, x = lerp(p.x, c.x, k), z = lerp(p.z, c.z, k); if (solids.some(s => s.x1 - s.x0 > 3 && x > s.x0 - .3 && x < s.x1 + .3 && z > s.z0 - .3 && z < s.z1 + .3)) { c.x = lerp(p.x, c.x, k - .12); c.z = lerp(p.z, c.z, k - .12); c.y += (1 - k) * 3; break; } }
  }
  return [c, new THREE.Vector3(p.x + Math.sin(a) * 2.2, G.room ? 1.7 : 1.45, p.z + Math.cos(a) * 2.2)];
}
function snapCamera() { const [c, l] = wantedCamera(); camPos.copy(c); camLook.copy(l); }
function updateCamera(dt, t) {
  if (G.mode !== 'play') { const a = innerWidth / innerHeight; camera.position.set(Math.sin(t * .25) * .5, 8.2, a < 1 ? 38 : 28.5); camera.lookAt(0, 5.2, -4); return; }
  if (cine) return cine(dt);
  const [c, l] = wantedCamera(), k = 1 - Math.pow(.002, dt);
  camPos.lerp(c, k); camLook.lerp(l, k); camera.position.copy(camPos);
  if (G.shake > 0) { G.shake -= dt; camera.position.x += rand(-.4, .4) * G.shake; camera.position.y += rand(-.4, .4) * G.shake; }
  camera.lookAt(camLook);
}

/* ---------- doors (animated every frame so they swing smoothly) ---------- */
function swing(dt) {
  for (const d of [...doors, ...Object.values(rooms).map(r => r.exit)]) {
    if (d.open === d.target) continue;
    d.open += clamp(d.target - d.open, -dt * 1.6, dt * 1.6);
    const e = d.open * d.open * (3 - 2 * d.open); d.hinge.rotation.y = (d.inside ? 1 : -1) * e * 1.75;
  }
}
async function enter(door) {
  if (G.vehicle) return toast('Get off your ride first.');
  G.busy = true; Sound.play('doorOpen'); door.target = 1; await wait(700); await fade(true);
  door.target = 0; door.open = 0; door.hinge.rotation.y = 0;
  const r = rooms[door.id]; G.room = r; G.door = door; city.visible = false; r.group.visible = true;
  player.position.set(r.ox, 0, 4.3); player.rotation.y = Math.PI; G.sneak = 30; r.alerted = false;
  if (G.wanted) toast('You ducked inside. Stay out of sight...');
  Sound.play('doorClose'); Sound.setMusic(r.shop.music); snapCamera(); await fade(false); G.busy = false; afterEnter(door);
}
async function leave(quiet, text) {
  const r = G.room; G.busy = true;
  if (!quiet) { Sound.play('doorOpen'); r.exit.target = 1; await wait(650); }
  await fade(true, text); if (text) { Sound.play('eat'); await wait(1100); Sound.play('eat'); await wait(1000); }
  r.exit.target = r.exit.open = 0; r.exit.hinge.rotation.y = 0; r.group.visible = false; city.visible = true; G.room = null;
  const d = G.door; player.position.set(d.x, 0, d.z - d.dir * .5); player.rotation.y = d.dir > 0 ? 0 : Math.PI;
  d.open = d.target = 1; d.hinge.rotation.y = -1.75; if (G.dog) placeDog();
  Sound.setMusic('mainMusic'); snapCamera(); await fade(false);
  // step out of the door
  const t0 = performance.now();
  await new Promise(res => { const step = () => { const k = (performance.now() - t0) / 800; player.position.z = d.z - d.dir * .5 + d.dir * 1.8 * Math.min(k, 1); walkAnim(player, 3, .016); if (k < 1) requestAnimationFrame(step); else res(); }; step(); });
  d.target = 0; Sound.play('doorClose'); G.busy = false;
}

/* ---------- items, stealing, bag ---------- */
function updateSneak(dt) {
  if (!G.room.staff) { G.sneak = 100; return; }
  const r = G.room, s = r.staff.position, px = player.position.x - r.ox, pz = player.position.z;
  r.staffTimer = (r.staffTimer || 0) - dt; if (r.staffTimer < 0) { r.staffTimer = rand(2.5, 5); r.staffAngle = pick([0, 0, -.9, .9, Math.PI]); }
  r.staff.rotation.y += angDiff(r.staffAngle, r.staff.rotation.y) * Math.min(1, dt * 3);
  const dist = Math.hypot(px - s.x, pz - s.z), seen = Math.abs(angDiff(Math.atan2(px - s.x, pz - s.z), r.staff.rotation.y)) < 1.15;
  let t = 20 + clamp((dist - 2) * 6, 0, 40) + (seen ? 0 : 28) + (keys.KeyC ? 24 : 0) - (speed > 6 ? 45 : speed > 3 ? 14 : 0) - (G.weapon ? 70 : 0);
  t -= guardPenalty();
  G.sneak += (clamp(t, 0, 100) - G.sneak) * Math.min(1, dt * 1.6);
  r.seen = seen;
}
function caughtInShop(what) {
  Sound.play('npcScream'); G.room.alerted = true; susAdd(10);
  toast(`${G.room.shop.staff}: "Hey! I saw you ${what}! I'm calling the police!"`, 4500); startWanted();
}
async function order() {
  const r = G.room, food = r.shop.items;
  const i = await ask('WAITER', 'Welcome to Casa Paloma! What would you like?', [...food.map(f => `${f.name} $${f.price}`), 'Never mind']);
  if (i < 0 || i >= food.length) return;
  const f = food[i];
  const how = await ask('HOW DO YOU WANT IT?', `${f.name}, $${f.price}. You have $${G.money}.`, ['Sit at a table', 'Just devour it (cut scene)', 'Cancel']);
  if (how < 0 || how === 2) return;
  const payC = await ask('THE BILL', 'Pay now, or eat and slip out without paying?', [`Pay $${f.price}`, "Don't pay", 'Cancel']);
  if (payC < 0 || payC === 2) return;
  if (payC === 0 && G.money < f.price) return toast("You don't have enough money.");
  const sneakNow = G.sneak; if (payC === 0) G.money -= f.price; eatFood(f);
  const finish = () => { if (payC !== 1) return; if (sneakNow > 60) toast('You ate for free and nobody noticed.'); else caughtInShop('skip the bill'); };
  if (how === 1) { await leave(true, `*CHOMP CHOMP* You devour the ${f.name}.`); finish(); return; }
  G.busy = true; await fade(true);
  const t = r.table; player.position.set(r.ox + t.x + 1.5, -.28, t.z); player.rotation.y = -Math.PI / 2;
  const u = player.userData; u.lL.rotation.x = u.lR.rotation.x = -1.45; u.aL.rotation.x = u.aR.rotation.x = -.8;
  const plate = new THREE.Group(); cyl(plate, .42, .35, .06, '#f2ead8', 0, 0, 0, 10); const m = foodModel(f); m.scale.setScalar(1.25); plate.add(m); plate.position.set(t.x + .45, .9, t.z); r.group.add(plate);
  cine = () => { camera.position.set(r.ox + t.x + 1.7, 2.9, t.z + 3.8); camera.lookAt(r.ox + t.x + .4, 1, t.z); };
  await fade(false);
  for (let bites = 3; bites > 0;) {
    const c = await ask(f.name, `Enjoying the music at your table. ${bites} bite${bites > 1 ? 's' : ''} left.`, ['Take a bite', 'Just sit and listen', 'Get up']);
    if (c === 0) { bites--; Sound.play('eat'); for (let k = 0; k < 2; k++) { u.aR.rotation.x = -2.1; u.head.rotation.x = .2; await wait(220); u.aR.rotation.x = -.8; u.head.rotation.x = 0; await wait(180); } m.scale.multiplyScalar(.7); if (!bites) m.visible = false; }
    else if (c === 1) await wait(3500); else break;
  }
  await fade(true); r.group.remove(plate); u.aL.rotation.x = u.aR.rotation.x = u.lL.rotation.x = u.lR.rotation.x = 0;
  player.position.set(r.ox + t.x + 2.8, 0, t.z); cine = null; snapCamera(); await fade(false); G.busy = false; finish();
}
/* ---------- people on the street ---------- */
const npcs = [];
const LINES = ['Nice day, huh?', 'The bakery smells amazing today.', "Don't feed the gulls. Trust me.", 'I heard Bad Feather Bank got a new vault.', 'Have you tried the pottery wheel?', 'The coyotes come out at night.'];
const TIPS = ['The bank teller looks away a lot. Patience pays.', 'Dumpsters are great hiding spots when police are around.', 'Sneak with C. Your meter climbs when the staff face away.', 'A scooter is faster than any officer on foot.'];
const NAMES = ['Rico', 'Mina', 'Theo', 'Priya', 'Gus', 'Lola', 'Kenji', 'Nora'];
function spawnNpc(i) {
  const m = randomPerson(); const z = pick([-6, 6, 32.2, 43.8, rand(10, 28)]);
  m.position.set(rand(-72, 72), 0, z); city.add(m);
  npcs.push({ m, name: pick(NAMES), home: z, state: 'walk', dir: pick([-1, 1]), t: 0, spd: rand(1.1, 1.9), picked: false });
}
for (let i = 0; i < 26; i++) spawnNpc(i);
function nearestNpc(r) { if (G.room) return null; let best = null, bd = r; for (const n of npcs) { const d = n.m.position.distanceTo(player.position); if (d < bd) { bd = d; best = n; } } return best; }
function scare(n) { if (n.state === 'down' || n.state === 'zap' || n.state === 'gone') return; if (n.state !== 'flee') Sound.play('npcScream'); n.state = 'flee'; n.t = 9; }
/* level 1 = bad, level 2 = really bad (70% chance someone nearby calls the police) */
function crime(level, what, scary, victim, noPolice) {
  if (G.room) return;
  const witnesses = npcs.filter(n => n === victim || n.m.position.distanceTo(player.position) < (level > 1 ? 14 : 8));
  if (!witnesses.length) return;
  susAdd(level > 1 ? 3 : 1);
  for (const n of witnesses) { if (scary || n === victim) scare(n); else if (!['down', 'zap', 'gone', 'wait'].includes(n.state)) { n.state = 'approach'; n.t = 6; } }
  if (!noPolice && Math.random() < (level > 1 ? .7 : .35)) { toast(`Someone saw ${what} and called the police!`, 4000); startWanted(); }
  else toast(scary ? 'People are scared of you!' : `"Hey! What do you think you're doing?"`);
}
function updateNpcs(dt) {
  G.chaseNpc = null; let best = 30;
  for (const n of npcs) {
    if (n.state === 'gone') { n.t -= dt; if (n.t < 0) { n.state = 'walk'; n.m.visible = true; n.enemy = true; } continue; }
    const p = n.m.position, dx = player.position.x - p.x, dz = player.position.z - p.z, d = Math.hypot(dx, dz); let v = 0;
    n.t -= dt;
    if (n.state === 'walk') {
      v = n.spd; if (Math.abs(p.z - n.home) > .5) n.m.rotation.y = n.home > p.z ? 0 : Math.PI; else n.m.rotation.y = n.dir * Math.PI / 2;
      if (p.x > 76 || p.x < -76) n.dir = -Math.sign(p.x); if (Math.random() < dt * .05) n.dir *= -1;
      if (G.weapon && !G.room && d < 9) { scare(n); weaponSeen(); }
    } else if (n.state === 'flee') {
      v = 5.4; n.m.rotation.y = Math.atan2(-dx, -dz) + Math.sin(n.t * 2) * .4; if (Math.abs(p.x) > 74) n.m.rotation.y = p.x > 0 ? -Math.PI / 2 : Math.PI / 2;
      if (n.t < 0) n.state = 'walk';
      if (!G.room && d < best) { best = d; G.chaseNpc = n; }
    } else if (n.state === 'approach') {
      n.m.rotation.y = Math.atan2(dx, dz); v = d > 1.8 ? 2.4 : 0; if (n.t < 0 || d > 16) n.state = 'walk';
    } else if (n.state === 'down') { v = 0; if (n.t < 0) n.state = 'walk'; }
    else if (n.state === 'zap') { v = 0; n.zapT -= dt; if (n.zapT <= 0) { n.state = 'down'; n.t = n.zapDown || 5; n.sitK = 0; } }
    else if (n.state === 'wait') { v = 0; if (d < 9) n.m.rotation.y = Math.atan2(dx, dz); }
    else if (n.state === 'grab') { n.m.rotation.y = Math.atan2(dx, dz); v = d > 1.1 ? 6.5 : 0; if (n.t < 0) n.state = 'walk'; }
    if (v) { p.x += Math.sin(n.m.rotation.y) * v * dt; p.z += Math.cos(n.m.rotation.y) * v * dt; p.x = clamp(p.x, -78, 78); p.z = clamp(p.z, -26, 62); const bx = p.x, bz = p.z; collide(p, .35, solids); if (n.state === 'walk' && Math.hypot(p.x - bx, p.z - bz) > .001) { p.x += n.dir * dt * 2; } }
    walkAnim(n.m, v, dt);
    stunPose(n, dt);
    if (n.state === 'flee') n.m.userData.aL.rotation.x = n.m.userData.aR.rotation.x = -2.8;
  }
}
async function chaseScene(n) {
  if (G.busy || G.room) return;
  G.busy = true; G.chaseNpc = null; $('#chase').classList.add('hide'); document.body.classList.add('cine');
  if (G.vehicle) dismount();
  const a = player.position, b = n.m.position;
  let dir = Math.atan2(b.x - a.x, b.z - a.z); if (a.distanceTo(b) < .5) dir = player.rotation.y;
  // stage the run on open road so nothing is in the way
  await fade(true); const z = Math.abs(a.z - 38) < Math.abs(a.z) ? 38 : 0, sx = clamp(a.x, -50, 40);
  a.set(sx, 0, z); b.set(sx + 8, 0, z); player.rotation.y = n.m.rotation.y = Math.PI / 2; n.state = 'scene';
  let t = 0;
  cine = dt => {
    t += dt; const gap = Math.max(1.1, 8 - t * 2), run = t < 3.6;
    if (run) { a.x += 7 * dt; b.x = a.x + gap; Sound.timeStep = (Sound.timeStep || 0) - dt; if (Sound.timeStep < 0) { Sound.play('sprint'); Sound.timeStep = .2; } }
    walkAnim(player, run ? 9 : 0, dt); walkAnim(n.m, run ? 9 : 0, dt);
    if (t < 1.4) { camera.position.set(a.x - 4, 1, z + 2.5); camera.lookAt(b.x, 1.4, z); }
    else if (t < 2.6) { camera.position.set(b.x + 4, 1.2, z + 1.5); camera.lookAt(a.x, 1.5, z); }
    else { const k = t * .9; camera.position.set(a.x + 1 + Math.sin(k) * 5, 2.3, z + Math.cos(k) * 5); camera.lookAt(a.x + .7, 1.2, z); }
  };
  $('#cinetext').textContent = 'THE CHASE!'; await fade(false); await wait(3200); $('#cinetext').textContent = 'GOTCHA!'; await wait(1000);
  n.m.rotation.y = -Math.PI / 2; Sound.play('npcVoice'); $('#cinetext').textContent = '';
  let roll = Math.random(); if (G.forceRoll) { roll = G.forceRoll === 'friend' ? 0 : .03; G.forceRoll = null; }
  if (roll < .01) {
    n.name = n.name || pick(NAMES.filter(x => !G.friends.includes(x)));
    const c = await ask(n.name.toUpperCase(), "Whew, you're fast! Honestly? I like you. Let's be friends. Can I get your number?", ['Sure, here', 'No thanks']);
    if (c === 0) await shareContact(n.name);
  } else if (roll < .06) await ask('SCARED NEIGHBOR', "Okay, okay! I'll tell you something useful: " + pick(TIPS), ['Thanks']);
  else await ask('SCARED NEIGHBOR', "I don't know anything! Leave me alone!", ['Fine']);
  cine = null; document.body.classList.remove('cine'); n.state = 'walk'; n.home = z + 6; snapCamera(); G.busy = false;
}

/* ---------- vehicles ---------- */
const vehicles = [];
function addVehicle(car, x, z, dir, color, parked) {
  const mesh = car ? carMesh(color) : scooterMesh(color); mesh.position.set(x, 0, z); mesh.rotation.y = dir * Math.PI / 2; city.add(mesh);
  const v = { mesh, car, dir, lane: z, max: car ? 22 : 16, cruise: parked ? 0 : car ? rand(6, 9) : rand(4, 5.5), rider: null, dmg: 0, hold: 0 };
  if (!parked) { const r = randomPerson(); if (car) { r.scale.setScalar(.7); r.position.set(.4, .6, .2); } else r.position.set(0, .45, -.05); mesh.add(r); v.rider = r; }
  vehicles.push(v); return v;
}
addVehicle(true, -9, -2.2, 1, '#e8b02e'); addVehicle(true, 30, 2.2, -1, '#3f6fb5'); addVehicle(true, -45, 35.8, 1, '#c0453c'); addVehicle(true, 50, 40.2, -1, '#4c9a63');
addVehicle(false, 18, -2.6, 1, '#e0533d'); addVehicle(false, -30, 40.4, -1, '#7a55a5');
addVehicle(false, 11, 9, 1, '#38a3a5', true); addVehicle(true, -58, 4, 1, '#d8d4c8', true);
function showDamage(v) {
  const u = v.mesh.userData; u.dent.visible = v.dmg > 0; u.dent.scale.setScalar(1 + .15 * (v.dmg - 1)); u.smoke.visible = v.dmg >= 2;
}
function crashVehicle(v, other) {
  v.crashT = .9; v.dmg = Math.min(3, v.dmg + 1); showDamage(v); vSpeed = -vSpeed * .3; G.shake = .5; Sound.play('crash'); damage(15, 'crash'); susAdd(3);
  crime(1, 'you crash', false, other && other.rider ? npcs.find(n => n.m === other.rider) : null);
  toast(`CRASH! Your ${v.car ? 'car' : 'scooter'} is wrecked. Repair is $50 at the GO GO CARS (far west end of the north road).`, 5000);
}
function runOver() {
  const v = G.vehicle; if (!v || speed < 2.8) return;
  const p = player.position, fx = Math.sin(player.rotation.y), fz = Math.cos(player.rotation.y);
  for (const n of npcs) {
    if (n.state === 'down') continue; const q = n.m.position;
    if (Math.hypot(q.x - p.x, q.z - p.z) < (v.car ? 1.9 : 1.2)) {
      crime(2, 'you run someone over', false, n);
      n.state = 'down'; n.t = 4.5; n.sitK = 0; q.x += fx * 1.4; q.z += fz * 1.4; Sound.play('thud'); G.shake = .15; susAdd(8);
    }
  }
}
async function repairCar() {
  const v = G.vehicle; if (!v || G.busy) return;
  if (G.money < 50) return toast('Repairs cost $50. You only have $' + G.money + '.');
  G.busy = true; G.money -= 50; vSpeed = 0; await fade(true, 'REPAIRING...'); Sound.play('wheel'); await wait(500); Sound.play('pickup'); await wait(700);
  v.dmg = 0; showDamage(v); await fade(false); toast('Good as new! Paid $50.'); G.busy = false;
}
function updateVehicles(dt) {
  const tt = performance.now() / 1000;
  for (const v of vehicles) { const s = v.mesh.userData.smoke; if (s && s.visible) s.children.forEach((c, i) => { const k = (tt * .9 + i * .27) % 1; c.position.y = .2 + k * 1.6; c.scale.setScalar(.6 + k * 1.6); c.material.opacity = .7 * (1 - k); }); }
  for (const v of vehicles) {
    if (v === G.vehicle || !v.rider) continue;
    if (v.hold > 0) { v.hold -= dt; continue; }
    const p = v.mesh.position, ahead = (player.position.x - p.x) * v.dir;
    const blocked = !G.room && !G.vehicle && ahead > 0 && ahead < 5 && Math.abs(player.position.z - p.z) < 1.8;
    if (!blocked) p.x += v.dir * v.cruise * dt;
    if (p.x > 105) p.x = -105; if (p.x < -105) p.x = 105;
    p.z += (v.lane - p.z) * dt; v.mesh.rotation.y = v.dir * Math.PI / 2;
  }
}
function mount(v) {
  if (v.rider) {
    const r = v.rider; v.mesh.remove(r); r.scale.setScalar(1); city.add(r); r.position.set(v.mesh.position.x, 0, v.mesh.position.z + 2.4);
    const n = { m: r, home: v.mesh.position.z > 20 ? 43.8 : 6, state: 'walk', dir: 1, t: 0, spd: 1.5, picked: false }; npcs.push(n); v.rider = null;
    scare(n); crime(2, 'you push someone off their ride', true, n);
  }
  G.vehicle = v; vSpeed = 0; player.position.copy(v.mesh.position); player.rotation.y = v.mesh.rotation.y;
  toast('Arrows to drive. SHIFT to floor it. E to get off.');
}
function dismount() {
  const v = G.vehicle; if (!v) return; G.vehicle = null; player.visible = true; v.lane = v.mesh.position.z; vSpeed = 0;
  player.position.x += Math.cos(player.rotation.y) * 1.9; player.position.z -= Math.sin(player.rotation.y) * 1.9; bounds(player.position);
}

/* ---------- police ---------- */
const cops = [];
function startWanted(msg) {
  if (msg) toast(msg);
  if (G.wanted) { G.hideTime = 0; return; }
  G.wanted = true; G.hideTime = 0; G.chaseClock = 0; G.arriveIn = 4; Sound.play('siren');
}
function spawnCops() {
  const side = player.position.x > 0 ? -1 : 1, z = player.position.z > 20 ? 38 : 0, sx = clamp(player.position.x + side * 40, -105, 105);
  for (let i = 0; i < 2; i++) { const m = person('#1f2d55', '#161f3c', pick(SKINS), '#161f3c'); box(m.userData.head, .5, .14, .5, '#10193a', 0, .36, 0); m.position.set(sx + i * 2, 0, z + (i ? 2 : -2)); city.add(m); cops.push({ m, car: false }); }
  const c = carMesh('#fff', true); c.position.set(sx - side * -3, 0, z); city.add(c); cops.push({ m: c, car: true });
}
function endWanted(msg) { G.wanted = false; for (const c of cops) city.remove(c.m); cops.length = 0; G.arriveIn = 0; if (msg) toast(msg); }
function updatePolice(dt) {
  if (!G.wanted) return;
  G.chaseClock += dt;
  const out = !G.room && !G.hidden;
  if (!cops.length) { if (out) { G.arriveIn -= dt; if (G.arriveIn <= 0) spawnCops(); } else G.hideTime += dt; }
  let nearest = 999;
  for (const c of cops) {
    const p = c.m.position, dx = player.position.x - p.x, dz = player.position.z - p.z, d = Math.hypot(dx, dz);
    if (out) nearest = Math.min(nearest, d);
    if (out) {
      const v = c.car ? (d > 8 ? 12.5 : 6.5) : 6.3; c.m.rotation.y = Math.atan2(dx, dz);
      p.x += Math.sin(c.m.rotation.y) * v * dt; p.z += Math.cos(c.m.rotation.y) * v * dt; collide(p, c.car ? 1.2 : .35, solids);
      if (!c.car) walkAnim(c.m, v, dt);
      if (d < (c.car ? 2.4 : 1.15) && !(G.vehicle && Math.abs(vSpeed) > 7) && !G.busy && !dialogResolve) return arrest();
    } else if (!c.car) walkAnim(c.m, 0, dt);
    if (c.car) { const f = Math.floor(performance.now() / 180) % 2; c.m.userData.red.visible = !!f; c.m.userData.blue.visible = !f; }
  }
  G.sirenT = (G.sirenT || 0) - dt; if (G.sirenT < 0 && cops.length) { Sound.play('siren'); G.sirenT = nearest < 30 ? 1 : 2.2; }
  if (cops.length) G.hideTime = !out || nearest > 34 ? G.hideTime + dt : Math.max(0, G.hideTime - dt * 2);
  if (G.hideTime > 9) { endWanted('You lost them!'); if (G.hidden) unhide(); if (G.room) G.room.alerted = false; }
}
function hide(s) { G.hidden = true; player.visible = false; G.hideSpot = s; toast('Hiding... stay still. Press any arrow to climb out.'); }
function unhide() { G.hidden = false; player.visible = true; }

/* ---------- birds and coyotes ---------- */
const flocks = [];
function bird(color, s, beak) {
  const g = new THREE.Group(); box(g, .22, .2, .42, color, 0, .22, 0); box(g, .17, .17, .17, color, 0, .4, .22); box(g, .06, .05, .12, beak, 0, .39, .34); box(g, .18, .05, .2, color, 0, .22, -.28);
  const wing = side => { const p = new THREE.Group(); p.position.set(side * .11, .28, 0); box(p, .34, .04, .26, color, side * .17, 0, 0); g.add(p); return p; };
  g.userData = { l: wing(-1), r: wing(1) }; g.scale.setScalar(s); city.add(g); return g;
}
function flock(type, color, beak, count, cx, cz, h, r, s) {
  const birds = []; for (let i = 0; i < count; i++) birds.push({ m: bird(color, s, beak), a: rand(0, 6.3), r: rand(1, r), h: rand(-1, 1), ox: rand(-3, 3), oz: rand(-2, 2) });
  flocks.push({ type, birds, cx, cz, h, up: 0 });
}
flock('pigeon', '#8d93a3', '#d98a6a', 11, -12, 12, 0, 8, 1);
flock('crow', '#16161c', '#33333a', 8, 36, 18, 7, 10, 1.15);
flock('seagull', '#f4f4f0', '#f0b13a', 9, -30, 4, 15, 22, 1.4);
function updateBirds(dt, t) {
  for (const f of flocks) {
    const ground = f.type === 'pigeon';
    if (ground) { if (!G.room && Math.hypot(player.position.x - f.cx, player.position.z - f.cz) < 5 && speed > 1) { if (f.up <= 0) Sound.play('pigeon'); f.up = 5; } f.up -= dt; }
    for (const b of f.birds) {
      const fly = !ground || f.up > 0; const m = b.m;
      if (fly) { b.a += dt * (f.type === 'seagull' ? .35 : .8); const r = ground ? 5 + b.r : b.r; const ty = ground ? 4 + b.h : f.h + b.h + Math.sin(t + b.a * 2);
        m.position.x += (f.cx + Math.cos(b.a) * r - m.position.x) * Math.min(1, dt * 2); m.position.z += (f.cz + Math.sin(b.a) * r - m.position.z) * Math.min(1, dt * 2); m.position.y += (ty - m.position.y) * Math.min(1, dt * 1.5); m.rotation.y = -b.a;
        const w = Math.sin(t * (f.type === 'seagull' ? 6 : 14) + b.r * 5) * .8; m.userData.l.rotation.z = -w; m.userData.r.rotation.z = w;
      } else { m.position.x += (f.cx + b.ox - m.position.x) * Math.min(1, dt * 1.4); m.position.z += (f.cz + b.oz - m.position.z) * Math.min(1, dt * 1.4); m.position.y = Math.max(0, m.position.y - dt * 4); m.userData.l.rotation.z = 1.3; m.userData.r.rotation.z = -1.3; m.rotation.x = Math.sin(t * 5 + b.a * 7) > .7 ? .5 : 0; }
    }
  }
  G.birdT = (G.birdT || 5) - dt; if (G.birdT < 0) { G.birdT = rand(6, 13); if (!G.room) Sound.play(isNight() ? 'coyote' : pick(['pigeon', 'crow', 'seagull'])); }
}
const coyotes = [];
for (let i = 0; i < 5; i++) {
  const g = new THREE.Group(); box(g, .42, .45, 1.1, '#a8845a', 0, .72, 0); box(g, .38, .36, .4, '#b8946a', 0, 1, .68); box(g, .2, .18, .3, '#8a6a46', 0, .93, 1); box(g, .18, .18, .66, '#8a6a46', 0, .76, -.82);
  for (const x of [-.13, .13]) { box(g, .1, .2, .08, '#6e5236', x, 1.27, .62); box(g, .06, .05, .02, new THREE.MeshBasicMaterial({ color: '#ffe66a' }), x * .8, 1.06, .89); }
  const legs = []; for (const x of [-.15, .15]) for (const z of [-.4, .4]) { const p = new THREE.Group(); p.position.set(x, .55, z); box(p, .12, .55, .12, '#8a6a46', 0, -.27, 0); g.add(p); legs.push(p); }
  g.position.set(rand(-55, 55), 0, rand(12, 28)); city.add(g); coyotes.push({ m: g, a: rand(0, 6), legs });
}
/* ---------- day and night ---------- */
const isNight = () => (G.time % DAY_LENGTH) >= DAY_LENGTH / 2;
function toggleDay() { G.time = isNight() ? DAY_LENGTH * .15 : DAY_LENGTH * .65; G.light = undefined; G.prevNight = isNight(); toast(isNight() ? 'Night. Listen for coyotes.' : 'Daytime.'); if (isNight()) Sound.play('coyote'); }
const SKY = { day: new THREE.Color('#8fcdf0'), dusk: new THREE.Color('#e88a5a'), night: new THREE.Color('#0b1026') };
function updateSky(dt) {
  const k = (G.time % DAY_LENGTH) / DAY_LENGTH;
  const target = clamp(Math.sin(k * Math.PI * 2) * 3 + .5, 0, 1); // 1 = full day
  G.light = G.light === undefined ? target : G.light + (target - G.light) * Math.min(1, dt * 2);
  const l = G.light, sky = scene.background;
  if (G.room || jail.visible) { sky.set('#14100e'); hemi.intensity = .85; sun.intensity = .45; }
  else { if (l > .5) sky.copy(SKY.dusk).lerp(SKY.day, (l - .5) * 2); else sky.copy(SKY.night).lerp(SKY.dusk, l * 2); hemi.intensity = .22 + l * .65; sun.intensity = .08 + l * .68; }
  scene.fog.color.copy(sky);
  if (G.zeusDark) { sky.set('#15162a'); scene.fog.color.copy(sky); hemi.intensity = .3; sun.intensity = .1; }
  const glow = (1 - l) * .95; for (const m of nightMats) m.emissive.setScalar(glow);
  for (const b of lampBulbs) b.material.color.set(l < .5 ? '#ffe9a0' : '#777');
}

/* ---------- phone ---------- */
const FRIEND_COLOR = { Jacob: '#3f6fb5', Jane: '#4c9a63', Emma: '#c0508a' };
const colorOf = n => FRIEND_COLOR[n] || '#7a55a5';
const chats = {
  Jacob: [['them', 'yo you made it to town??']], Jane: [['them', 'meet me by the Fun Land sign sometime']], Emma: [['them', 'the bakery has cinnamon rolls today :)']]
};
const REPLIES = [["what's up?", { Jacob: 'scoping out Bad Feather Bank. dont tell anyone', Jane: 'just chilling. the gulls took my fries', Emma: 'developing some film! come see' }],
  ['got any tips?', { Jacob: 'sneak with C when staff look away', Jane: 'hide in a dumpster if cops show up', Emma: 'read the banking book at the library' }],
  ['ttyl', { Jacob: 'later', Jane: 'cya', Emma: 'bye!!' }]];
const el = (tag, text, cls) => { const e = document.createElement(tag); if (text !== undefined) e.textContent = text; if (cls) e.className = cls; return e; };
function page(name, ...kids) { const s = $('#screen'); s.dataset.page = name; s.replaceChildren(...kids); }
function btn(text, fn, face) { const b = el('button'); if (face) { const f = el('span', face[0], 'face'); f.style.background = colorOf(face); b.appendChild(f); } b.append(text); b.onclick = fn; return b; }
function openPhone() { if (G.busy || G.mode !== 'play') return; $('#phone').classList.remove('hide'); phoneHome(); }
function closePhone() { $('#phone').classList.add('hide'); }
function phoneHome() {
  const apps = el('div', undefined, 'apps');
  for (const [icon, name, fn] of [['💬', 'TEXTS', texts], ['📞', 'CALLS', contacts], ['🖼️', 'PHOTOS', photos]]) { const b = el('button'); b.append(el('b', icon), name); b.onclick = fn; apps.appendChild(b); }
  page('home', el('div', `Day ${G.day} · ${isNight() ? 'Night' : 'Day'}`), apps);
}
function texts() { page('texts', el('div', 'Messages'), ...G.friends.map(n => btn(n, () => chat(n), n))); }
function chat(n) {
  chats[n] = chats[n] || [['them', 'hey its ' + n + '!']];
  const kids = [el('div', n), ...chats[n].slice(-7).map(([who, t]) => el('div', t, 'msg' + (who === 'me' ? ' me' : '')))];
  for (const [q, a] of REPLIES) kids.push(btn(q, () => { chats[n].push(['me', q]); Sound.play('pickup'); chat(n); setTimeout(() => { chats[n].push(['them', a[n] || 'haha ok']); if ($('#screen').dataset.page === 'chat' + n) chat(n); Sound.play('pickup'); }, 900); }));
  page('chat' + n, ...kids); $('#screen').scrollTop = 9999;
}
function contacts() { page('contacts', el('div', 'Call a friend'), ...G.friends.map(n => btn(n, () => call(n), n))); }
function photos() { const kids = [el('div', `Photos · ${G.film.length} undeveloped`)]; if (!G.photos.length) kids.push(el('div', 'Press K to take a photo, then develop it at Snapshot Film Lab.')); for (const src of G.photos) { const i = el('img'); i.src = src; i.alt = 'developed photo'; kids.push(i); } page('photos', ...kids); }
function takePhoto() { if (G.film.length >= 12) return toast('Your film roll is full. Go develop it.'); renderer.render(scene, camera); G.film.push($('#game').toDataURL('image/jpeg', .85)); Sound.play('shutter'); toast(`Click! ${G.film.length} on the roll.`); }
const CALL_LINES = { Jacob: ['Hey! What are you up to?', 'Bad Feather Bank looks quiet today.', "Alright, don't get caught."], Jane: ['Yo, it is me.', "I'm by the park watching the pigeons.", 'Talk later, man.'], Emma: ['Hiii!', 'You should try making a pot. Mine fell over.', 'Okay, bye!'] };
async function call(n) {
  closePhone(); if (G.vehicle) dismount(); G.busy = true; Sound.play('ring');
  const u = player.userData; walkAnim(player, 0, 0); u.aL.rotation.x = u.aR.rotation.x = -1.25; handPhone.visible = true; player.userData.body.scale.y = 1;
  const a = player.rotation.y;
  cine = () => { const p = player.position; const c = new THREE.Vector3(p.x + Math.sin(a + .75) * 3.1, 2.15, p.z + Math.cos(a + .75) * 3.1); if (G.room) { c.x = clamp(c.x, G.room.ox - 7.6, G.room.ox + 7.6); c.z = clamp(c.z, -6.1, 6.2); } camera.position.copy(c); camera.lookAt(p.x, 1.45, p.z); };
  const ini = $('#initial'); ini.textContent = n[0]; ini.style.background = colorOf(n); ini.classList.remove('hide');
  await wait(1500);
  const bubble = $('#bubble');
  for (const line of CALL_LINES[n] || ['Hey, friend!', 'So glad you picked up my number.', 'See you around!']) {
    const v = handPhone.getWorldPosition(new THREE.Vector3()).project(camera);
    bubble.style.left = clamp((v.x + 1) / 2 * innerWidth + 75, 8, innerWidth - 310) + 'px'; bubble.style.top = clamp((1 - v.y) / 2 * innerHeight - 20, 130, innerHeight) + 'px';
    bubble.textContent = line; bubble.classList.remove('hide'); Sound.play('npcVoice'); await wait(2600);
  }
  bubble.classList.add('hide'); ini.classList.add('hide'); handPhone.visible = false; u.aL.rotation.x = u.aR.rotation.x = 0; cine = null; snapCamera(); G.busy = false;
}
async function shareContact(n) {
  const d = $('#drop'); d.replaceChildren(el('div', undefined, 'ring'), el('div', undefined, 'ring'), el('div', undefined, 'ring'));
  const card = el('div', undefined, 'card box'); const face = el('span', n[0], 'face'); face.style.cssText = `background:${colorOf(n)};width:80px;height:80px;font-size:40px;margin:0`;
  card.append(face, el('p', n), el('p', 'Contact received!')); d.appendChild(card); d.classList.remove('hide'); Sound.play('whoop');
  await wait(2800); d.classList.add('hide'); if (!G.friends.includes(n)) G.friends.push(n); toast(`${n} is now in your phone.`);
}

/* ---------- pottery wheel mini game ---------- */
function potteryGame() {
  const box_ = $('#pot'); box_.classList.remove('hide');
  const cv = el('canvas'); cv.width = cv.height = 160; const g = cv.getContext('2d');
  const N = 20; let prof = Array(N).fill(30), sel = 10, glaze = null, spin = 0, drag = null, done = false;
  const row = el('div', undefined, 'row');
  box_.replaceChildren(el('div', 'THE POTTERY WHEEL', 'px'), el('div', 'Drag on the clay (or use arrow keys) to squeeze it in or pull it out. Then pick a glaze and fire it.'), cv, row);
  const top = 22, rowH = 6;
  const shape = (e) => { const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 160, y = (e.clientY - r.top) / r.height * 160; const i = Math.floor((y - top) / rowH); if (i < 0 || i >= N) return; sel = i; const w = clamp(Math.abs(x - 80), 7, 62); for (let k = -3; k <= 3; k++) { const j = i + k; if (j >= 0 && j < N) prof[j] = lerp(prof[j], w, .35 * Math.exp(-k * k / 3)); } if (Math.random() < .2) Sound.play('wheel'); };
  cv.onpointerdown = e => { drag = true; cv.setPointerCapture(e.pointerId); shape(e); }; cv.onpointermove = e => drag && shape(e); cv.onpointerup = () => drag = false;
  const key = e => { if (e.code === 'ArrowUp') sel = Math.max(0, sel - 1); else if (e.code === 'ArrowDown') sel = Math.min(N - 1, sel + 1); else if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') { const d = e.code === 'ArrowLeft' ? -3 : 3; for (let k = -2; k <= 2; k++) if (prof[sel + k] !== undefined) prof[sel + k] = clamp(prof[sel + k] + d / (1 + Math.abs(k)), 7, 62); Sound.play('wheel'); } };
  addEventListener('keydown', key);
  function draw() {
    if (done) return; spin += 1.6;
    g.fillStyle = '#4a3428'; g.fillRect(0, 0, 160, 160); g.fillStyle = '#6b7480'; g.fillRect(14, 142, 132, 8); g.fillStyle = '#3d434c'; g.fillRect(60, 150, 40, 10);
    for (let y = top; y < top + N * rowH; y++) {
      const f = (y - top) / rowH - .5, i = clamp(Math.floor(f), 0, N - 1), j = Math.min(N - 1, i + 1), w = lerp(prof[i], prof[j], clamp(f - i, 0, 1));
      for (let x = -Math.round(w); x < w; x++) { const s = x / w, light = .45 + .65 * Math.sqrt(Math.max(0, 1 - s * s)) - s * .18; const speck = ((Math.floor(Math.asin(clamp(s, -1, 1)) * 14 + spin / 4) * 7 + y * 3) % 17 === 0) ? .75 : 1; const c = glaze || [181, 113, 74]; const ring = y % 7 === 0 ? .9 : 1; g.fillStyle = `rgb(${c.map(v => Math.min(255, v * light * speck * ring) | 0)})`; g.fillRect(80 + x, y, 1, 1); }
    }
    g.fillStyle = '#ffd84a'; g.fillRect(4, top + sel * rowH + 2, 7, 2); g.fillRect(149, top + sel * rowH + 2, 7, 2);
    requestAnimationFrame(draw);
  }
  draw();
  return new Promise(res => {
    const end = result => { done = true; removeEventListener('keydown', key); box_.classList.add('hide'); res(result); };
    for (const [name, c] of [['Ocean', [60, 120, 190]], ['Moss', [90, 150, 95]], ['Sunset', [225, 115, 60]], ['Cream', [225, 215, 185]]]) { const b = el('button', name + ' glaze'); b.onclick = () => { glaze = c; b.blur(); }; row.appendChild(b); }
    const fire = el('button', 'FIRE IT'); fire.onclick = () => end({ prof, glaze: glaze || [181, 113, 74] }); const quit = el('button', 'QUIT'); quit.onclick = () => end(null); row.append(fire, quit);
  });
}
async function useWheel() {
  G.busy = true; const r = G.room;
  const pot = await potteryGame(); G.busy = false;
  if (!pot) return;
  const color = '#' + pot.glaze.map(v => v.toString(16).padStart(2, '0')).join('');
  const pts = pot.prof.slice().reverse().map((w, i) => new THREE.Vector2(w / 110, i * .035)); pts.unshift(new THREE.Vector2(0, 0));
  const m = new THREE.Mesh(new THREE.LatheGeometry(pts, 10), new THREE.MeshLambertMaterial({ color, flatShading: true, side: THREE.DoubleSide })); m.material.color.convertSRGBToLinear();
  const n = r.potShelf++; m.position.set(-.5 - 1.1 + (n % 4) * .75, 1.0, 1.8); r.group.add(m);
  G.stats.pots++; G.inv.push({ name: `My pot #${G.stats.pots}`, stolen: false }); Sound.play('pickup'); toast('Fired! Your pot is on the display table and in your bag.', 4500);
}

/* ---------- what E and B do right now ---------- */
let actions = [], actionKey = '';
/* ---------- main loop ---------- */
let last = performance.now(), T = 0;
function frame(now) {
  const dt = Math.min(.05, Math.max(0, (now - last) / 1000)); last = now; T += dt;
  const halted = dialogResolve || !$('#pot').classList.contains('hide');
  if (G.mode === 'play') {
    if (!paused()) { G.running = false; movePlayer(dt); if (G.vehicle) runOver(); G.time += dt; updatePolice(dt); if (G.room) updateSneak(dt); }
    else speed = 0;
    if (!halted && !cine) { updateNpcs(dt); updateVehicles(dt); updateSystems(dt, T); }
    updateHud();
  } else { updateVehicles(dt); walkAnim(guide, 0, dt); guide.userData.aR.rotation.z = .3 + Math.sin(T * 4) * .15; }
  swing(dt); updateBirds(dt, T); updateAnimals(dt, T); updateSky(dt); updateCamera(dt, T);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
