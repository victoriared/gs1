'use strict';
/* ================= GS1 systems: vitals, sus score, weapons, robbing, dogs, guards, Zeus, home, pawn, map ================= */
const FOODVAL = { Croissant: [8, 12], Baguette: [14, 16], 'Pink cupcake': [7, 12], 'Cinnamon roll': [10, 14], Cookie: [5, 8], Pie: [18, 22], 'Chips and salsa': [8, 10], Taco: [12, 15], Burrito: [25, 30], Churro: [8, 12], Apple: [6, 10], Banana: [6, 14], 'Milk carton': [10, 10], 'Bread loaf': [12, 15], 'Bag of chips': [6, 12], 'Energy bar': [6, 35] };
Object.assign(G, { hp: 100, energy: 100, sus: 0, stash: 0, weapons: ['bat'], swing: 0, atkCd: 0, weaponT: 0, prevNight: isNight(), running: false, dog: null });

/* ---------- solid people, cars and dogs (on foot) ---------- */
function bodyCollide(pos, r) {
  if (G.room || G.vehicle) return;
  const push = (cx, cz, rad) => { const dx = pos.x - cx, dz = pos.z - cz, d = Math.hypot(dx, dz), m = rad + r; if (d < m) { const k = d < .001 ? 0 : 1 / d; pos.x = cx + (d < .001 ? m : dx * k * m); pos.z = cz + (d < .001 ? 0 : dz * k * m); } };
  for (const n of npcs) if (n.state !== 'gone' && n.m.visible) push(n.m.position.x, n.m.position.z, .45);
  for (const d of dogs) if (!d.removed && !d.stolen && d.m.visible) push(d.m.position.x, d.m.position.z, .4);
  for (const v of vehicles) {
    const p = v.mesh.position;
    if (!v.car) { push(p.x, p.z, .7); continue; }
    const a = v.mesh.rotation.y, fx = Math.sin(a), fz = Math.cos(a), dx = pos.x - p.x, dz = pos.z - p.z;
    let lx = dx * fz - dz * fx, lz = dx * fx + dz * fz;          /* car space: lx = sideways, lz = forwards */
    const hx = 1.05 + r, hz = 2.1 + r;
    if (Math.abs(lx) < hx && Math.abs(lz) < hz) {
      if (hx - Math.abs(lx) < hz - Math.abs(lz)) lx = Math.sign(lx || 1) * hx; else lz = Math.sign(lz || 1) * hz;
      pos.x = p.x + lx * fz + lz * fx; pos.z = p.z - lx * fx + lz * fz;
    }
  }
}

/* ---------- sus, health, energy ---------- */
function susAdd(n) {
  const before = G.sus; G.sus = clamp(G.sus + n, 0, 100);
  if (before <= 50 && G.sus > 50) toast('Everyone is suspicious of you now! Shopkeepers and neighbors will not trust you.', 4500);
  else if (before > 50 && G.sus <= 50) toast('People are starting to trust you again.');
}
function damage(n, why) {
  if (G.hp <= 0) return; G.hp = Math.max(0, G.hp - n);
  const h = $('#hurt'); h.style.transition = 'none'; h.style.opacity = .8; requestAnimationFrame(() => requestAnimationFrame(() => { h.style.transition = 'opacity .8s'; h.style.opacity = 0; }));
  Sound.play('hurt'); if (G.hp <= 0) blackout(why);
}
async function blackout(why) {
  if (G.dying) return; G.dying = true;
  while (G.busy || dialogResolve) await wait(250);
  await respawnHome(why === 'coyote' ? 'THE COYOTES GOT YOU...' : 'YOU BLACKED OUT...', 40); G.dying = false;
}
function eatFood(f) {
  const v = FOODVAL[f.name] || [10, 12]; G.hp = Math.min(100, G.hp + v[0]); G.energy = Math.min(100, G.energy + v[1]);
  toast(`Yum! +${v[0]} health, +${v[1]} energy`);
}
function restock() { for (const r of Object.values(rooms)) for (const i of r.items) { i.taken = false; i.mesh.visible = true; } }
function setMorning() { G.time = (Math.floor(G.time / DAY_LENGTH) + 1) * DAY_LENGTH + DAY_LENGTH * .08; G.day++; G.prevNight = false; G.light = undefined; restock(); }
function updateVitals(dt) {
  if (G.running) { G.energy -= 1.8 * dt; if (G.energy <= 0) { G.energy = 0; collapse(); } }
  else G.energy = Math.min(100, G.energy + (speed < .5 ? 3 : 1.2) * dt);
  if (G.energy < 18 && !G.warnedEn) { G.warnedEn = true; toast('You are exhausted! Stop running or you will collapse.', 3500); }
  if (G.energy > 40) G.warnedEn = false;
  G.sus = Math.max(0, G.sus - dt * .03);
}
async function collapse() {
  if (G.busy || G.collapsing) return; G.collapsing = true; G.busy = true; G.running = false;
  const lost = G.money, u = player.userData, bills = [];
  Sound.play('thud'); u.body.rotation.x = -1.45; u.body.position.y = -.35;
  toast('You ran out of energy and collapsed!', 4000);
  if (lost > 0) {
    for (let i = 0; i < 9; i++) { const b = box(scene, .3, .02, .18, '#58c46a', player.position.x + rand(-.4, .4), .9, player.position.z + rand(-.4, .4)); b.userData = { vx: rand(-3, 3), vz: rand(-3, 3), vy: rand(3, 6) }; bills.push(b); }
    if (!G.room) for (const n of npcs) if (n.state !== 'gone' && n.state !== 'down' && n.state !== 'zap' && n.m.position.distanceTo(player.position) < 22) { n.state = 'grab'; n.t = 4; }
  }
  const t0 = performance.now();
  while (performance.now() - t0 < 2600) { bills.forEach(b => { const k = b.userData; k.vy -= 12 * .016; b.position.x += k.vx * .016; b.position.z += k.vz * .016; b.position.y = Math.max(.05, b.position.y + k.vy * .016); b.rotation.y += .2; }); await wait(16); }
  bills.forEach(b => scene.remove(b)); G.money = 0; u.body.rotation.x = 0; u.body.position.y = 0; G.energy = 25;
  toast(lost > 0 ? `People swiped your $${lost}! Keep money in your cupboard at home.` : 'You are exhausted. Take it easy.', 5000);
  G.busy = false; G.collapsing = false;
}
async function respawnHome(text, hp = 50) {
  G.busy = true; closePhone(); await fade(true, text); await wait(900);
  if (G.vehicle) dismount();
  endWanted(); setWeapon(null); G.hidden = false; player.visible = true; cine = null; document.body.classList.remove('cine'); $('#cinetext').textContent = '';
  setXray(player, false); const u = player.userData; u.body.rotation.x = 0; u.body.position.y = 0; player.position.y = 0;
  if (zeusM) zeusM.visible = false; if (boltM) { scene.remove(boltM); boltM = null; } G.zeusDark = false;
  if (G.room) G.room.group.visible = false; jail.visible = false;
  const h = rooms.home; city.visible = false; h.group.visible = true; G.room = h; G.door = doors.find(d => d.id === 'home');
  player.position.set(h.ox - 3, 0, 1.5); player.rotation.y = Math.PI; G.hp = Math.max(G.hp, hp); G.energy = Math.max(G.energy, 30);
  Sound.setMusic('oscarPiano'); snapCamera(); await fade(false); G.busy = false;
}
function guardPenalty() {
  const r = G.room; if (!r || !r.guards) return 0;
  const n = r.guards.filter(g => g.state === 'stand' && Math.hypot(player.position.x - (g.m.position.x + g.ox), player.position.z - g.m.position.z) < 11).length;
  return Math.min(70, n * 22);
}
function weaponSeen() { if (G.weaponT > 0) return; G.weaponT = 10; crime(2, 'your weapon', true, null, true); }

/* ---------- number prompt, home: cupboard + bed ---------- */
function askNumber(who, text, max, def = 0) {
  if (dialogResolve) dialogResolve(-1);
  const d = $('#dialog'); d.innerHTML = '<h3></h3><p></p><div class="row"></div>'; d.querySelector('h3').textContent = who; d.querySelector('p').textContent = text; d.classList.remove('hide');
  const row = d.querySelector('.row'), inp = document.createElement('input'); inp.type = 'number'; inp.min = 0; inp.max = max; inp.value = def;
  return new Promise(res => {
    dialogResolve = v => { dialogResolve = null; d.classList.add('hide'); res(v); };
    const mk = (t, fn) => { const b = document.createElement('button'); b.textContent = t; b.onclick = fn; return b; };
    const ok = () => dialogResolve && dialogResolve(clamp(Math.floor(+inp.value || 0), 0, max));
    inp.onkeydown = e => { if (e.key === 'Enter') ok(); };
    row.append(inp, mk('OK', ok), mk('ALL', () => dialogResolve && dialogResolve(max)), mk('CANCEL', () => dialogResolve && dialogResolve(-1)));
    setTimeout(() => inp.focus(), 50);
  });
}
async function cupboard() {
  const c = await ask('CUPBOARD', `In the cupboard: $${G.stash}. On you: $${G.money}. Money in here is safe, even if you collapse.`, ['Store money', 'Take money out', 'Close']);
  if (c === 0) { if (!G.money) return toast("You don't have any money on you."); const n = await askNumber('STORE', `How much do you want to store? (you have $${G.money})`, G.money, Math.min(G.money, 10)); if (n > 0) { G.money -= n; G.stash += n; Sound.play('cash'); toast(`Stored $${n}. Cupboard: $${G.stash}.`); } }
  if (c === 1) { if (!G.stash) return toast('The cupboard is empty.'); const n = await askNumber('TAKE OUT', `How much do you want to take out? (stash $${G.stash})`, G.stash, Math.min(G.stash, 10)); if (n > 0) { G.stash -= n; G.money += n; Sound.play('cash'); toast(`Took out $${n}.`); } }
}
async function bed() {
  if (!isNight()) return ask('BED', "You can only sleep at night. (Tip: the DAY / NIGHT button is for testing.)", ['OK']);
  const c = await ask('BED', 'Sleep until morning? You will get all your energy back.', ['Sleep', 'Not yet']); if (c !== 0) return;
  G.busy = true; await fade(true, 'ZZZ...'); await wait(1600); G.energy = 100; setMorning(); susAdd(-10); await fade(false); toast(`Good morning! Day ${G.day}. Energy restored.`); G.busy = false;
}

/* ---------- pawn shop ---------- */
async function sellStolen() {
  const stolen = G.inv.filter(i => i.stolen);
  if (!stolen.length) return ask('PAWNBROKER', "Nothing stolen on you? Come back when you've... found something.", ['OK']);
  const shown = stolen.slice(0, 6), c = await ask('PAWNBROKER', `$20 each, no questions asked. You have ${stolen.length} item(s) to sell.`, [...shown.map(i => `Sell ${i.name}`), 'Sell everything', 'Never mind']);
  if (c < 0 || c === shown.length + 1) return;
  const list = c === shown.length ? stolen : [shown[c]];
  for (const i of list) { G.inv.splice(G.inv.indexOf(i), 1); G.money += 20; if (i.dogObj) { i.dogObj.removed = true; i.dogObj.m.visible = false; if (i.owner) i.owner.dog = null; } }
  Sound.play('cash'); toast(`Sold ${list.length} thing${list.length > 1 ? 's' : ''} for $${list.length * 20}.`);
}

/* ---------- items, bag, robbing ---------- */
async function useItem(it, paying) {
  const r = G.room;
  if (it.book && !paying) {
    const c = await ask(it.name, 'A book from the shelf.', ['Read it', 'Take it with you', `Buy it $${it.price}`, 'Put it back']);
    if (c === 0) await ask(it.name, it.book, ['Close book']);
    if (c === 2) paying = true; else if (c !== 1) return;
  }
  if (it.weapon && G.weapons.includes(it.weapon)) return toast(`You already own a ${WEAPONS[it.weapon].name}.`);
  if (paying) {
    if (it.weapon && G.sus > 50) { await refuseWeapons(); return; }
    if (G.money < it.price) return toast("You don't have enough money.");
    G.money -= it.price; susAdd(-.5);
  }
  it.taken = true; it.mesh.visible = false; Sound.play('pickup');
  if (it.weapon) { G.weapons.push(it.weapon); if (paying) return toast(`Bought the ${it.name} for $${it.price}. Double-tap DOWN to equip it.`, 4500); }
  else G.inv.push({ name: it.name, edible: it.edible, color: it.color, stolen: !paying, room: r.id, ref: it, book: it.book });
  if (paying) return toast(`Bought ${it.name} for $${it.price}.`);
  if (G.sneak > 60) { susAdd(3); toast(`Sneaky! Nobody noticed you take the ${it.name}.`); } else caughtInShop('take that');
}
async function refuseWeapons() {
  G.busy = true; Sound.play('npcVoice');
  await ask('WEAPONS DEALER', `"Wait... you're the weirdo everyone's talking about. I can't trust you with these weapons. Get out!"`, ['Leave']);
  G.busy = false; if (G.room && G.room.id === 'weapons') await leave(false);
}
async function afterEnter(door) { if (door.id === 'weapons' && G.sus > 50) await refuseWeapons(); }
function robRegister() {
  const r = G.room; if (r.robbedDay === G.day) return toast('The register is already empty.');
  const guarded = r.guards && r.guards.some(g => g.state === 'stand');
  if (G.sneak > 60 && !guarded) { const n = Math.round(clamp(40 + 15 * gauss(), 15, 90)); G.money += n; r.robbedDay = G.day; Sound.play('cash'); susAdd(10); toast(`You emptied the register: $${n}. Nobody noticed!`, 4000); }
  else caughtInShop('rob the register');
}
const moneyDraw = () => Math.round(clamp(10 + 4.5 * gauss(), 1, 20));
function pickpocket() {
  const n = nearestNpc(2.4); if (!n) return toast('Nobody close enough.');
  if (n.picked) return toast('Their pockets are empty now.');
  if (G.weapon) { const a = moneyDraw(); G.money += a; n.picked = true; Sound.play('cash'); susAdd(10); crime(2, 'you rob someone', true, n, true); toast(`You mugged ${n.name} for $${a}!`); return; }
  const down = n.state === 'down' || n.state === 'zap';
  const behind = down || Math.abs(angDiff(Math.atan2(player.position.x - n.m.position.x, player.position.z - n.m.position.z), n.m.rotation.y)) > 1.7;
  if (Math.random() < (behind ? (keys.KeyC || down ? .9 : .65) : .12)) { const a = moneyDraw(); G.money += a; n.picked = true; Sound.play('cash'); susAdd(6); toast(`You lifted $${a}. Sneaky.`); }
  else { n.picked = true; susAdd(12); crime(2, 'you steal from them', false, n, true); scare(n); }
}
const eatList = () => G.inv.filter(i => i.edible);
async function openBag() {
  const c = await ask('YOUR BAG', `HP ${Math.round(G.hp)} · Energy ${Math.round(G.energy)} · $${G.money} on you · $${G.stash} in cupboard`, ['Weapons', 'Items', 'Close']);
  if (c === 0) {
    const w = await ask('WEAPONS', G.weapon ? `Holding: ${WEAPONS[G.weapon].name}` : 'Nothing in your hands.', [...G.weapons.map(k => WEAPONS[k].name + (G.weapon === k ? ' (put away)' : '')), 'Back']);
    const k = G.weapons[w]; if (!k) return;
    if (G.weapon === k) { setWeapon(null); return; }
    setWeapon(k); susAdd(2); toast(`You pulled out the ${WEAPONS[k].name}. People will NOT like this.`);
    if (G.room) caughtInShop('waving that around'); else crime(2, 'a weapon', true, null, true);
  } else if (c === 1) {
    if (!G.inv.length) return toast('Your bag is empty.');
    const items = G.inv.slice(0, 8), i = await ask('ITEMS', '* = not paid for.', [...items.map(x => x.name + (x.stolen ? ' *' : '')), 'Back']); const it = items[i]; if (!it) return;
    if (it.edible) { const a = await ask(it.name, 'Eat it?', ['Eat it', 'Keep it']); if (a === 0) { G.inv.splice(G.inv.indexOf(it), 1); Sound.play('eat'); eatFood(it); } }
    else if (it.book) await ask(it.name, it.book, ['Close book']);
    else await ask(it.name, it.dogObj ? 'A very confused dog on a rope. Sell it at the pawn shop (night only).' : 'A nice thing to have.', ['Back']);
  }
}

/* ---------- x-ray, stun, taser ---------- */
function ensureBones(m) {
  const u = m.userData; if (u.bones) return;
  u.skin = []; m.traverse(o => { if (o.isMesh && !o.userData.keep) u.skin.push(o); });
  u.bones = []; const bm = new THREE.MeshBasicMaterial({ color: '#f4f1e4' }), dk = new THREE.MeshBasicMaterial({ color: '#16161a' });
  const add = (p, w, h, d, x, y, z, mm = bm) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mm); b.position.set(x, y, z); b.visible = false; b.userData.keep = true; p.add(b); u.bones.push(b); };
  add(u.head, .36, .36, .34, 0, 0, 0); add(u.head, .26, .1, .26, 0, -.24, .02); add(u.head, .08, .08, .02, -.09, .03, .18, dk); add(u.head, .08, .08, .02, .09, .03, .18, dk);
  add(u.body, .08, .85, .08, 0, 1.2, 0); for (let i = 0; i < 4; i++) add(u.body, .52 - i * .03, .06, .26, 0, 1.5 - i * .14, 0); add(u.body, .44, .14, .22, 0, .86, 0);
  for (const a of [u.aL, u.aR]) { add(a, .08, .62, .08, 0, -.33, 0); add(a, .16, .1, .1, 0, -.68, 0); }
  for (const l of [u.lL, u.lR]) { add(l, .1, .72, .1, 0, -.4, 0); add(l, .13, .12, .22, 0, -.8, .05); }
  u.arcs = []; const am = new THREE.MeshBasicMaterial({ color: '#8fe8ff' });
  for (let i = 0; i < 9; i++) { const a = new THREE.Mesh(new THREE.BoxGeometry(.05, rand(.3, .7), .05), am); a.userData.keep = true; a.visible = false; m.add(a); u.arcs.push(a); }
}
function setXray(m, on) { ensureBones(m); const u = m.userData; if (u.xr === on) return; u.xr = on; u.skin.forEach(o => { o.visible = !on; }); u.bones.forEach(b => { b.visible = on; }); }
function arcs(m, show) { const u = m.userData; if (!u.arcs) return; for (const a of u.arcs) { a.visible = show; if (show) { a.position.set(rand(-.5, .5), rand(.2, 2.1), rand(-.35, .35)); a.rotation.set(rand(0, 3), rand(0, 3), rand(0, 3)); } } }
function stunPose(n, dt) {
  const u = n.m.userData;
  if (n.state === 'down') {
    n.sitK = Math.min(1, (n.sitK || 0) + dt * 12);
    u.body.position.y = -.62 * n.sitK; u.lL.rotation.x = u.lR.rotation.x = -1.45 * n.sitK; u.aL.rotation.x = u.aR.rotation.x = -.5 * n.sitK; u.head.rotation.x = .25 * n.sitK; u.body.rotation.z = 0;
    if (!n.stars) { n.stars = makeStars(); u.head.add(n.stars); }
    n.stars.visible = true; n.stars.rotation.y += dt * 7;
    if (u.xr) { setXray(n.m, false); arcs(n.m, false); }
  } else if (n.state === 'zap') {
    n.zapT = n.zapT || 0; const on = Math.floor(n.zapT * 7) % 2 === 0; setXray(n.m, on); arcs(n.m, true);
    u.body.rotation.z = rand(-.1, .1); u.lL.rotation.x = rand(-.3, .3); u.lR.rotation.x = rand(-.3, .3); u.aL.rotation.x = rand(-1, 1); u.aR.rotation.x = rand(-1, 1);
    if (n.stars) n.stars.visible = false; if (Math.random() < dt * 8) Sound.play('zap');
  } else { n.sitK = 0; u.head.rotation.x = 0; u.body.rotation.z = 0; if (n.stars) n.stars.visible = false; if (u.xr) { setXray(n.m, false); arcs(n.m, false); } }
}
function flashBeam(a, b) { const len = Math.max(.1, a.distanceTo(b)), m = new THREE.Mesh(new THREE.BoxGeometry(.07, .07, len), new THREE.MeshBasicMaterial({ color: '#8fe8ff' })); m.position.copy(a).lerp(b, .5); m.lookAt(b); scene.add(m); setTimeout(() => scene.remove(m), 170); }

/* ---------- attacking ---------- */
function spaceAction() { if (catchDog()) return; attack(); }
function attack() {
  if (G.vehicle) return;
  if (!G.weapon) return toast('Double-tap DOWN and pull out a weapon first.');
  if (G.atkCd > 0) return;
  const W = WEAPONS[G.weapon]; G.atkCd = W.cd; G.swing = .3; Sound.play(W.ranged ? 'zap' : 'thud');
  const p = player.position, fa = player.rotation.y, reach = (W.range || W.reach) + (W.ranged ? 0 : .8), cone = W.ranged ? .5 : 1.5;
  let best = null, bd = 1e9;
  const consider = (x, z, obj, kind) => { const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz); if (d > reach || d < .01 || Math.abs(angDiff(Math.atan2(dx, dz), fa)) > cone || d >= bd) return; bd = d; best = { obj, kind }; };
  for (const g of guards) if (g.state === 'stand' && (G.room ? g.room === G.room.id : !g.room)) consider(g.m.position.x + g.ox, g.m.position.z, g, 'guard');
  if (!G.room) {
    for (const n of npcs) if (!['down', 'zap', 'gone'].includes(n.state) && n.m.visible) consider(n.m.position.x, n.m.position.z, n, 'npc');
    for (const c of coyotes) if (c.m.visible && !(c.stun > 0)) consider(c.m.position.x, c.m.position.z, c, 'coyote');
  }
  if (W.ranged) { const from = new THREE.Vector3(p.x + Math.sin(fa) * .5, 1.3, p.z + Math.cos(fa) * .5), to = best ? new THREE.Vector3(...(best.kind === 'guard' ? [best.obj.m.position.x + best.obj.ox, 1.2, best.obj.m.position.z] : [best.obj.m.position.x, 1.2, best.obj.m.position.z])) : new THREE.Vector3(p.x + Math.sin(fa) * 8, 1.2, p.z + Math.cos(fa) * 8); flashBeam(from, to); }
  if (best) {
    const o = best.obj; if (best.kind !== 'coyote') susAdd(W.sus);
    if (best.kind === 'npc') {
      crime(2, 'you smack someone', true, o);
      if (W.ranged) { o.state = 'zap'; o.zapT = 3; o.zapDown = W.stun; } else { o.state = 'down'; o.t = W.stun; o.m.position.x += Math.sin(fa) * .8; o.m.position.z += Math.cos(fa) * .8; } o.sitK = 0;
    } else if (best.kind === 'guard') { guardHit(o, W); if (!G.room) startWanted('The guards are after you!'); }
    else { o.stun = W.stun * .6 + 2; Sound.play('bark'); }
  } else if (!G.room) toast(W.ranged ? 'The taser zaps nothing.' : 'You swing at the air.');
  if (G.room && best) caughtInShop('swing a weapon');
}
function guardHit(g, W) {
  if (g.state !== 'stand') return;
  if (W.ranged) { g.state = 'zap'; g.zapT = 3; g.zapDown = W.stun; } else { g.state = 'down'; g.t = W.stun + 3; g.sitK = 0; dropGun(g); }
}
function dropGun(g) { if (g.gunDown) return; g.gunDown = true; g.root.add(g.gun); g.gun.position.set(g.m.position.x + .9, .3, g.m.position.z + .2); g.gun.rotation.set(0, rand(0, 6), 0); }
function regrabGun(g) { g.gunDown = false; const u = g.m.userData; u.body.add(g.gun); g.gun.position.set(.1, 1.22, .42); g.gun.rotation.set(0, 0, 0); }
function updateGuards(dt, t) {
  for (const g of guards) {
    if (!(G.room ? g.room === G.room.id : !g.room)) continue;
    const u = g.m.userData, gx = g.m.position.x + g.ox, gz = g.m.position.z, d = Math.hypot(player.position.x - gx, player.position.z - gz);
    if (g.state === 'zap') { g.zapT -= dt; if (g.zapT <= 0) { g.state = 'down'; g.t = g.zapDown || 5; g.sitK = 0; dropGun(g); } }
    else if (g.state === 'down') { g.t -= dt; if (g.t <= 0) { g.state = 'stand'; regrabGun(g); } }
    walkAnim(g.m, 0, dt); stunPose(g, dt);
    if (g.state === 'stand') {
      g.m.rotation.y = g.baseYaw + Math.sin(t * .6 + g.i * 1.7) * .9; u.aL.rotation.x = -1.2; u.aR.rotation.x = -1.0;
      if (G.wanted && d < 1.7 && !G.busy && !dialogResolve) arrest();
    }
  }
}

/* ---------- zeus ---------- */
let zeusM = null, boltM = null;
function makeZeus() {
  const z = person('#f4f1e6', '#f4f1e6', '#e8c4a0', '#f2f2f2'), u = z.userData;
  box(u.head, .46, .5, .2, '#f2f2f2', 0, -.35, .2); box(u.head, .52, .1, .5, '#d9b44a', 0, .32, 0);
  box(u.body, .9, 1.1, .5, '#f4f1e6', 0, .8, 0); box(u.body, .7, .1, .4, '#d9b44a', 0, 1.46, 0); u.aR.rotation.x = -2.9; u.aL.rotation.x = -.4;
  z.scale.setScalar(2.2);
  const cloud = new THREE.Group(); for (let i = 0; i < 7; i++) { const c = new THREE.Mesh(new THREE.IcosahedronGeometry(rand(.6, 1), 0), new THREE.MeshLambertMaterial({ color: '#e8ecf4', emissive: '#556' })); c.position.set(rand(-1.6, 1.6), rand(-.3, .3), rand(-1, 1)); cloud.add(c); }
  cloud.position.y = -.5; z.add(cloud); return z;
}
function makeBolt(from, to) {
  const g = new THREE.Group(); let prev = from.clone();
  for (let i = 1; i <= 7; i++) {
    const pt = from.clone().lerp(to, i / 7); if (i < 7) { pt.x += rand(-.9, .9); pt.z += rand(-.9, .9); }
    const len = prev.distanceTo(pt), s = new THREE.Mesh(new THREE.BoxGeometry(.3, .3, len), new THREE.MeshBasicMaterial({ color: '#fffbd0' }));
    s.position.copy(prev).lerp(pt, .5); s.lookAt(pt); g.add(s); prev = pt;
  }
  return g;
}
/* find a camera spot with nothing solid between it and the player/Zeus */
function blockedLine(x1, z1, x2, z2) {
  const n = Math.ceil(Math.hypot(x2 - x1, z2 - z1) / .5);
  for (let i = 0; i <= n; i++) { const x = x1 + (x2 - x1) * i / n, z = z1 + (z2 - z1) * i / n; for (const s of solids) if (x > s.x0 - .4 && x < s.x1 + .4 && z > s.z0 - .4 && z < s.z1 + .4) return true; }
  return false;
}
function clearCam(p, zp) {
  if (G.room) return new THREE.Vector3(p.x + 3, 9.5, p.z + 6.5);
  let best = null, bs = -1e9;
  for (let r = 11; r <= 20; r += 3) for (let a = 0; a < 360; a += 20) {
    const rad = a * Math.PI / 180, x = p.x + Math.sin(rad) * r, z = p.z + Math.cos(rad) * r;
    if (blockedLine(x, z, p.x, p.z) || blockedLine(x, z, zp.x, zp.z)) continue;
    const sc = -Math.abs(angDiff(rad, .4)) * 3 - r * .2; if (sc > bs) { bs = sc; best = new THREE.Vector3(x, 9.5 + r * .15, z); }
  }
  return best || new THREE.Vector3(p.x + 4, 22, p.z + 9);
}
async function zeusStrike() {
  if (G.busy) return; G.busy = true; closePhone(); document.body.classList.add('cine'); Sound.setMusic(null); G.zeusDark = true;
  if (!zeusM) { zeusM = makeZeus(); scene.add(zeusM); }
  const p = player.position, zp = new THREE.Vector3(p.x, 10, p.z + 4), cam = clearCam(p, zp);
  zeusM.position.copy(zp); zeusM.visible = true; zeusM.rotation.y = Math.atan2(cam.x - zp.x, cam.z - zp.z);
  let shot = 1; cine = () => { if (shot === 1) { camera.position.copy(cam); camera.lookAt(zp.x, zp.y + 2.2, zp.z); } else { camera.position.set(cam.x, 3.5, cam.z); camera.lookAt(p.x, 4, p.z); } };
  Sound.play('thunder'); await wait(1300); $('#cinetext').textContent = 'NO VIOLENCE IN THIS WORLD!'; Sound.play('npcVoice'); await wait(2800); $('#cinetext').textContent = '';
  shot = 2; boltM = makeBolt(new THREE.Vector3(zp.x + 1.4, zp.y + 1.5, zp.z), new THREE.Vector3(p.x, 1.4, p.z)); scene.add(boltM);
  const fl = $('#flash'); fl.style.transition = 'none'; fl.style.opacity = 1; requestAnimationFrame(() => requestAnimationFrame(() => { fl.style.transition = 'opacity .9s'; fl.style.opacity = 0; }));
  Sound.play('thunder'); damage(0, 'zeus');
  for (let i = 0; i < 8; i++) { setXray(player, i % 2 === 0); await wait(150); }
  scene.remove(boltM); boltM = null; player.userData.body.rotation.x = -1.4; player.userData.body.position.y = -.4; await wait(900);
  zeusM.visible = false; G.zeusDark = false; G.hp = 0; await respawnHome('YOU WERE STRUCK DOWN BY ZEUS!', 60);
}

/* ---------- coyotes ---------- */
function updateAnimals(dt, t) {
  const show = (G.time % DAY_LENGTH) > DAY_LENGTH * .4;
  for (const c of coyotes) {
    c.m.visible = show; if (!show) continue;
    const p = c.m.position;
    if (c.stun > 0) { c.stun -= dt; if (!c.stars) { c.stars = makeStars(1.55, .4); c.m.add(c.stars); } c.stars.visible = true; c.stars.rotation.y += dt * 7; continue; }
    if (c.stars) c.stars.visible = false;
    if (c.flee > 0) { c.flee -= dt; p.x += Math.sin(c.a) * 7 * dt; p.z += Math.cos(c.a) * 7 * dt; collide(p, .5, solids); p.x = clamp(p.x, -100, 100); p.z = clamp(p.z, -6.5, 44); c.m.rotation.y = c.a; c.legs.forEach((l, i) => l.rotation.x = Math.sin(t * 28 + (i % 3 ? Math.PI : 0)) * .6); continue; }
    c.biteCd = Math.max(0, (c.biteCd || 0) - dt);
    let tgt = null, bd = 1e9, tn = null;
    if (!G.room && !G.hidden) { const d = Math.hypot(player.position.x - p.x, player.position.z - p.z); if (d < 18) { tgt = player.position; bd = d; } }
    for (const n of npcs) { if (n.state === 'gone' || !n.m.visible) continue; const d = Math.hypot(n.m.position.x - p.x, n.m.position.z - p.z); if (d < 12 && d < bd) { bd = d; tgt = n.m.position; tn = n; } }
    let v = 1.8;
    if (tgt) {
      c.a = Math.atan2(tgt.x - p.x, tgt.z - p.z); v = bd < 1.1 ? 0 : 5.6;
      if (bd < 1.4 && c.biteCd <= 0) { c.biteCd = 1.5; c.flee = 5; c.a = Math.atan2(p.x - tgt.x, p.z - tgt.z) + rand(-.5, .5); Sound.play('bite'); if (tn) { scare(tn); tn.state = 'down'; tn.t = 3; tn.sitK = 0; } else if (!G.vehicle) damage(10, 'coyote'); }
    } else if (Math.random() < dt * .3) c.a += rand(-1.5, 1.5);
    p.x += Math.sin(c.a) * v * dt; p.z += Math.cos(c.a) * v * dt; collide(p, .5, solids); p.x = clamp(p.x, -100, 100); p.z = clamp(p.z, -6.5, 44);
    c.m.rotation.y = c.a; c.legs.forEach((l, i) => l.rotation.x = Math.sin(t * Math.max(v, 1) * 4 + (i % 3 ? Math.PI : 0)) * .6);
  }
}

/* ---------- dogs ---------- */
const dogs = [];
function addDog(n) {
  const color = pick(DOG_COLORS), m = dogMesh(color); m.position.set(n.m.position.x + 1, 0, n.m.position.z); city.add(m);
  const leash = box(city, .04, .04, 1, '#7a4a22', 0, 0, 0), d = { m, owner: n, color, leash, trickT: 0 }; n.dog = d; dogs.push(d); return d;
}
for (const i of [2, 11, 19]) addDog(npcs[i]);
function setLeash(d, a, b, show) { d.leash.visible = show; if (!show) return; const len = Math.max(.05, a.distanceTo(b)); d.leash.position.copy(a).lerp(b, .5); d.leash.scale.z = len; d.leash.lookAt(b); }
function dogLegs(d, v, dt) { const u = d.m.userData; u.t += dt * v * 3; u.legs.forEach((l, i) => l.rotation.x = v > .3 ? Math.sin(u.t + (i % 3 ? Math.PI : 0)) * .7 : 0); u.tail.rotation.z = Math.sin(performance.now() / 90) * .5; }
function dogMove(d, ang, v, dt) { const m = d.m; m.rotation.y = ang; m.position.x += Math.sin(ang) * v * dt; m.position.z += Math.cos(ang) * v * dt; collide(m.position, .4, solids); m.position.x = clamp(m.position.x, -100, 100); m.position.z = clamp(m.position.z, -25, 60); dogLegs(d, v, dt); }
function followOwner(d, dt) {
  const n = d.owner, m = d.m, o = n.m.position;
  if (!n.m.visible) { m.visible = false; d.leash.visible = false; return; }
  m.visible = true; const tx = o.x - Math.sin(n.m.rotation.y) * 1.6, tz = o.z - Math.cos(n.m.rotation.y) * 1.6, dx = tx - m.position.x, dz = tz - m.position.z, dist = Math.hypot(dx, dz);
  if (dist > .5) dogMove(d, Math.atan2(dx, dz), Math.min(4.5, dist * 3), dt); else dogLegs(d, 0, dt);
  setLeash(d, new THREE.Vector3(o.x + Math.sin(n.m.rotation.y) * .3, 1, o.z + Math.cos(n.m.rotation.y) * .3), new THREE.Vector3(m.position.x, .8, m.position.z), dist < 6);
}
function startWalk(n) {
  const d = n.dog; if (!d) return; n.state = 'wait';
  G.dog = { d, owner: n, state: 'walk', standT: 0, runT: 0, lostT: 0, poopT: rand(10, 18), poop: null, poopAge: 0, yellT: 0, treats: 3, pendingTrick: false, dir: 0, scareCd: 0 };
  toast(`${n.name}: "Thanks! Back before night. Here are 3 treats." Press F for the dog menu.`, 5000);
}
function removePoop() { const D = G.dog; if (D && D.poop) { city.remove(D.poop); D.poop = null; } }
function finishWalk(ownerNote) {
  const D = G.dog; if (!D) return; removePoop(); const n = D.owner, d = D.d;
  n.state = 'walk'; n.dogCd = G.time + 150; d.m.position.set(n.m.position.x + 1, 0, n.m.position.z); d.m.rotation.x = 0; d.m.position.y = 0; G.dog = null; if (ownerNote) toast(ownerNote, 4500);
}
function dogNightPenalty() { const pay = Math.min(G.money, 25); G.money -= pay; susAdd(10); finishWalk(`${G.dog.owner.name}: "You kept my dog past dark!" You paid $${pay}.`); }
function ownerMad() { const pay = Math.min(G.money, 30); G.money -= pay; susAdd(10); const n = G.dog.owner; finishWalk(`${n.name}: "YOU LOST MY DOG!!" You paid $${pay}.`); }
function placeDog() { const D = G.dog, d = G.door; if (!D || !d) return; D.d.m.position.set(d.x + 1.2, 0, d.z - d.dir * 1.4); D.state = 'walk'; D.standT = 0; }
function trick(D) { D.trickT = .9; toast('★ COOL TRICK! The dog did a backflip! ★', 3500); Sound.play('bark'); }
function startRun(D, ang, secs) { D.state = 'run'; D.runT = secs; D.dir = ang; D.scareCd = 15; }
function updateWalkDog(dt) {
  const D = G.dog, d = D.d, m = d.m, p = player.position;
  if (paused()) return;
  if (isNight()) return dogNightPenalty();
  if (D.state === 'run' || D.state === 'lost') { D.barkT = (D.barkT || 0) - dt; if (D.barkT <= 0) { D.barkT = 2.2; Sound.play('bark'); D.woof = 1.2; } } D.woof = Math.max(0, (D.woof || 0) - dt);
  D.scareCd -= dt; const dx = p.x - m.position.x, dz = p.z - m.position.z, dist = Math.hypot(dx, dz);
  if (D.state === 'walk' || D.state === 'poop') { if (speed < .3) D.standT += dt; else D.standT = 0; if (D.standT > 10) { startRun(D, Math.atan2(-dx, -dz) + rand(-.8, .8), 6); D.standT = 0; toast('You stood still too long and dropped the leash! The dog ran off!', 4500); } } else D.standT = 0;
  if (D.state === 'walk') {
    D.poopT -= dt; if (D.poopT <= 0 && !D.poop) { D.state = 'poop'; D.t = 1.4; D.poopT = rand(15, 28); }
    if (D.scareCd <= 0) {
      for (const f of flocks) if (f.type === 'pigeon' && f.up <= 0 && Math.hypot(f.cx - m.position.x, f.cz - m.position.z) < 10) { startRun(D, Math.atan2(f.cx - m.position.x, f.cz - m.position.z), 5); f.up = 5; Sound.play('pigeon'); Sound.play('bark'); toast('The dog saw pigeons and bolted!', 3500); break; }
      for (const c of coyotes) if (c.m.visible && Math.hypot(c.m.position.x - m.position.x, c.m.position.z - m.position.z) < 9) { startRun(D, Math.atan2(m.position.x - c.m.position.x, m.position.z - c.m.position.z), 6); Sound.play('bark'); toast('A coyote scared your dog!', 3500); break; }
    }
  }
  if (D.state === 'walk') { if (dist > 2.3) dogMove(d, Math.atan2(dx, dz), dist > 6 ? 9 : dist > 3.6 ? 6.5 : 4.2, dt); else dogLegs(d, 0, dt); }
  else if (D.state === 'poop') { D.t -= dt; d.m.userData.body.position.y = -.12; dogLegs(d, 0, dt); if (D.t <= 0) { d.m.userData.body.position.y = 0; const pm = new THREE.Group(); cyl(pm, .12, .15, .1, '#5a3a1c', 0, .05, 0, 7); cyl(pm, .08, .1, .1, '#5a3a1c', 0, .14, 0, 7); pm.position.set(m.position.x - Math.sin(m.rotation.y) * .6, 0, m.position.z - Math.cos(m.rotation.y) * .6); city.add(pm); D.poop = pm; D.poopAge = 0; D.yellT = 2; D.state = 'walk'; toast('The dog pooped! Pick it up (E) before people notice.', 4000); } }
  else if (D.state === 'run') { D.runT -= dt; dogMove(d, D.dir, 6.8, dt); if (D.runT <= 0) D.state = 'lost'; }
  else if (D.state === 'lost') { D.lostT += dt; if (dist < 8) dogMove(d, Math.atan2(-dx, -dz), 3.6, dt); else { if (Math.random() < dt) D.dir = rand(0, 6.28); dogMove(d, D.dir, 1.2, dt); } if (D.lostT > 50) return ownerMad(); }
  else if (D.state === 'lure') { dogMove(d, Math.atan2(dx, dz), 7.5, dt); if (dist < 1.8) { D.state = 'walk'; D.lostT = 0; if (D.pendingTrick) { D.pendingTrick = false; trick(D); } } }
  if (D.state !== 'lost') D.lostT = Math.max(0, D.lostT - dt);
  if (D.poop) { D.poopAge += dt; if (D.poopAge > 8) { D.yellT -= dt; if (D.yellT <= 0) { D.yellT = 5; const y = npcs.find(n => n !== D.owner && n.state !== 'gone' && n.m.visible && n.m.position.distanceTo(p) < 20); if (y) { toast(`${y.name}: "PICK UP THAT DOG POOP!"`, 2500); Sound.play('npcVoice'); susAdd(1.5); } } } }
  if (D.trickT > 0) { D.trickT -= dt; const k = 1 - D.trickT / .9; m.rotation.x = -k * Math.PI * 2; m.position.y = Math.sin(k * Math.PI) * 1.1; if (D.trickT <= 0) { m.rotation.x = 0; m.position.y = 0; } }
  const a = player.rotation.y;
  setLeash(d, new THREE.Vector3(p.x + Math.sin(a + .6) * .35, 1.05, p.z + Math.cos(a + .6) * .35), new THREE.Vector3(m.position.x, .8, m.position.z), D.state === 'walk' || D.state === 'poop');
}
function pickPoop() { removePoop(); susAdd(-1); Sound.play('pickup'); toast('Bagged it. Good citizen!'); }
function catchDog() {
  const D = G.dog; if (!D || !(D.state === 'run' || D.state === 'lost') || G.room) return false;
  const dist = Math.hypot(player.position.x - D.d.m.position.x, player.position.z - D.d.m.position.z), reach = (keys.ShiftLeft || keys.ShiftRight) ? 6 : 4.8;
  if (dist > reach) { toast('Too far! Run up to the dog, then press CATCH DOG.'); return true; }
  if (Math.random() < (D.state === 'run' ? .8 : .95)) { D.state = 'walk'; D.lostT = 0; Sound.play('bark'); toast('Got him! Good dog.'); } else toast('The dog slipped away!');
  return true;
}
async function dogMenu() {
  const D = G.dog; if (!D || paused()) return;
  const near = Math.hypot(D.owner.m.position.x - player.position.x, D.owner.m.position.z - player.position.z) < 5;
  const opts = [{ t: `Give a treat (${D.treats} left)`, k: 'treat' }]; if (near) opts.push({ t: 'Return the dog ($20)', k: 'return' });
  opts.push({ t: 'Steal the dog!', k: 'steal' }, { t: 'Close', k: 'close' });
  const c = await ask('DOG', `A ${DOG_NAMES[D.d.color]} dog. It is ${D.state === 'walk' ? 'walking nicely' : D.state === 'run' || D.state === 'lost' ? 'RUNNING AWAY (SPACE to catch it)' : D.state}.`, opts.map(o => o.t));
  const k = opts[c] && opts[c].k;
  if (k === 'treat') {
    if (D.treats <= 0) return toast('No treats left!');
    if (Math.hypot(player.position.x - D.d.m.position.x, player.position.z - D.d.m.position.z) > 14) return toast('The dog is too far away to see the treat.');
    D.treats--; Sound.play('pickup'); D.pendingTrick = Math.random() < .2;
    if (D.state === 'run' || D.state === 'lost') { D.state = 'lure'; toast('The dog smells the treat and runs back!'); }
    else if (D.pendingTrick) { D.pendingTrick = false; trick(D); } else toast('Good dog!');
  } else if (k === 'return') { G.money += 20; susAdd(-6); const n = D.owner; finishWalk(`${n.name}: "Thank you so much! Here's $20."`); Sound.play('cash'); }
  else if (k === 'steal') {
    const s = await ask('STEAL THE DOG?', 'You could sell it at the pawn shop (night only). But everyone will know.', ['Steal it!', 'No, keep walking']); if (s !== 0) return;
    const d = D.d, n = D.owner; removePoop(); G.inv.push({ name: `Stolen ${DOG_NAMES[d.color]} dog`, color: d.color, stolen: true, dogObj: d, owner: n });
    d.stolen = true; d.m.visible = false; d.leash.visible = false; G.dog = null; n.state = 'approach'; n.t = 8; susAdd(25); Sound.play('npcScream');
    toast(`${n.name}: "THIEF! GIVE BACK MY DOG!"`, 4500); if (Math.random() < .7) startWanted('The owner called the police!');
  }
}
function updateDogs(dt) {
  for (const d of dogs) { if (d.removed || d.stolen || (G.dog && G.dog.d === d)) continue; followOwner(d, dt); }
  if (G.dog) { if (!G.room) updateWalkDog(dt); else G.dog.d.leash.visible = false; }
}

/* ---------- talking ---------- */
async function talk(n) {
  G.busy = true; const old = n.state; if (n.state !== 'wait') n.state = 'stand';
  n.m.rotation.y = Math.atan2(player.position.x - n.m.position.x, player.position.z - n.m.position.z); Sound.play('npcVoice');
  const done = () => { if (n.state === 'stand') n.state = old === 'flee' ? 'walk' : old; G.busy = false; };
  const who = n.name || 'NEIGHBOR';
  if (G.weapon) { await ask(who, 'P-please put that thing away!', ['...']); return done(); }
  if (G.dog && G.dog.owner === n) {
    const c = await ask(who, `"How's my ${DOG_NAMES[G.dog.d.color]} dog doing?"`, ['Return the dog ($20)', 'Still walking it']);
    if (c === 0) { G.money += 20; susAdd(-6); finishWalk(`${who}: "Thank you so much! Here's $20."`); Sound.play('cash'); return void (G.busy = false); }
    return done();
  }
  if (n.dog && !G.dog && !n.dog.stolen && !n.dog.removed) {
    if (G.sus > 20) { await ask(who, "Hmm... I've heard things about you. I'm not letting you near my dog.", ['Oh.']); return done(); }
    if (isNight() || (n.dogCd || 0) > G.time) { await ask(who, isNight() ? "It's too late for a walk. Maybe tomorrow!" : "Thanks, we just got back from a walk!", ['Okay']); return done(); }
    const c = await ask(who, "Can you walk my dog? I'll pay you for it.", ['Sure, I love dogs!', 'No thanks']);
    if (c === 0) { G.busy = false; startWalk(n); return; }
    return done();
  }
  const c = await ask(who, pick(LINES), ['Give them $5 (be nice)', 'Help carry their bags', 'Bye']);
  if (c === 0) { if (G.money < 5) toast("You don't have $5."); else if (n.gifted) toast('They already thanked you.'); else { G.money -= 5; n.gifted = true; susAdd(-3); Sound.play('cash'); toast(`${who}: "How kind! Thank you!"`); } }
  else if (c === 1) {
    if (n.helpedDay === G.day) toast('They already have everything.'); else if (G.energy < 10) toast("You're too tired to help.");
    else { n.helpedDay = G.day; await fade(true, 'You help carry the bags...'); await wait(600); G.energy -= 8; G.money += 3; susAdd(-4); await fade(false); toast(`${who} tips you $3. People think better of you.`); }
  }
  done();
}

/* ---------- frame someone ---------- */
let frameSel = null;
const FRAME_R = 6.1; /* 20 feet in metres */
function framePick(e) {
  const x = e.clientX / innerWidth * 2 - 1, y = -(e.clientY / innerHeight) * 2 + 1, rc = new THREE.Raycaster(); rc.setFromCamera({ x, y }, camera);
  const hit = rc.intersectObjects(frameSel.list.map(q => q.m), true)[0]; let n = null;
  if (hit) { let o = hit.object; while (o && !frameSel.list.some(q => q.m === o)) o = o.parent; n = frameSel.list.find(q => q.m === o); }
  if (!n) { let bd = 90; for (const q of frameSel.list) { const v = q.m.position.clone().add(new THREE.Vector3(0, 1.1, 0)).project(camera), dd = Math.hypot((v.x + 1) / 2 * innerWidth - e.clientX, (1 - v.y) / 2 * innerHeight - e.clientY); if (dd < bd) { bd = dd; n = q; } }
  }
  return n;
}
addEventListener('pointerdown', e => { if (!frameSel || e.target.closest('button,#dialog,#phone')) return; const n = framePick(e); if (n) frameSel.res(n); });
addEventListener('pointermove', e => { if (frameSel) frameSel.hover = framePick(e); });
function pickFrame(list) {
  const mk = (c, o) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthTest: false });
  const marks = list.map(n => {
    const g = new THREE.Group(); g.userData.keep = true; g.renderOrder = 999;
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.3, .8), mk('#ffe33a', .38)); body.position.y = 1.1; body.userData.keep = true; body.renderOrder = 999;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(.8, .07, 6, 20), mk('#ffe33a', .95)); ring.rotation.x = Math.PI / 2; ring.position.y = .05; ring.userData.keep = true; ring.renderOrder = 999;
    const arrow = new THREE.Mesh(new THREE.ConeGeometry(.28, .5, 4), mk('#ffe33a', 1)); arrow.rotation.x = Math.PI; arrow.position.y = 2.9; arrow.userData.keep = true; arrow.renderOrder = 999;
    g.add(body, ring, arrow); g.userData.parts = [body, ring, arrow]; n.m.add(g); return { g, n };
  });
  $('#cinetext').textContent = 'CLICK A YELLOW PERSON TO FRAME THEM!'; document.body.style.cursor = 'crosshair';
  const tick = setInterval(() => { if (!frameSel) return; const k = .8 + Math.sin(performance.now() / 150) * .2; for (const { g, n } of marks) { const hov = frameSel.hover === n; g.userData.parts.forEach((p, i) => { p.material.color.set(hov ? '#ff7a1a' : '#ffe33a'); p.material.opacity = (i === 0 ? (hov ? .6 : .32) : 1) * (hov ? 1 : k); }); g.children[2].position.y = 2.9 + Math.sin(performance.now() / 200) * .15; } }, 40);
  return new Promise(res => {
    const done = n => { frameSel = null; clearTimeout(tm); clearInterval(tick); document.body.style.cursor = ''; marks.forEach(({ g }) => g.parent && g.parent.remove(g)); $('#cinetext').textContent = ''; res(n); };
    const tm = setTimeout(() => done(null), 15000); frameSel = { list, res: done, hover: null };
  });
}
async function frameFlow(near) {
  const n = await pickFrame(near); if (!n) return false;
  await ask('YOU', `"It wasn't me, officer! It was ${n.name}! I saw everything!"`, ['...']);
  const p = G.sus < 10 ? 1 : G.sus > 50 ? .02 : 1 - (G.sus - 10) / 40 * .98;
  susAdd(15);
  if (Math.random() < p) {
    n.state = 'gone'; n.t = 90; n.m.visible = false; n.enemy = true; endWanted();
    await ask('POLICE', `"Hmm... that checks out. ${n.name}, you're coming with us. Sorry to bother you."`, ['Phew.']); toast(`${n.name} was arrested. They will remember this...`, 4500); return true;
  }
  susAdd(25); await ask('POLICE', `"Nice try. I know a frame job when I see one. Now you're in even more trouble."`, ['Uh oh.']); return false;
}
async function arrest() {
  G.busy = true; closePhone(); Sound.play('siren');
  const near = G.room ? [] : npcs.filter(n => n.state !== 'gone' && n.m.visible && n.m.position.distanceTo(player.position) < FRAME_R);
  if (near.length) {
    const c = await ask('POLICE', `"You're under arrest!" Someone is standing close by (within 20 feet). You could try to frame them...`, ['Frame someone (click them)', 'Go quietly']);
    if (c === 0 && await frameFlow(near)) { G.busy = false; return; }
  }
  await fade(true, 'BUSTED!'); await wait(900);
  if (G.vehicle) dismount();
  const taken = G.inv.filter(i => i.stolen); G.inv = G.inv.filter(i => !i.stolen);
  for (const i of taken) { if (i.ref) { i.ref.taken = false; i.ref.mesh.visible = true; } if (i.dogObj) { const d = i.dogObj; d.stolen = false; d.m.visible = true; d.m.position.set(i.owner.m.position.x + 1, 0, i.owner.m.position.z); } }
  if (G.dog) finishWalk(); setWeapon(null); G.hidden = false; player.visible = true; endWanted();
  if (G.room) { G.room.group.visible = false; G.room = null; }
  city.visible = false; jail.visible = true; player.position.set(900, 0, -.5); player.rotation.y = 0;
  cine = () => { camera.position.set(900.6, 2.7, 5.4); camera.lookAt(900, 1.2, -.8); };
  Sound.setMusic(null); await fade(false);
  await ask('JAIL', `You wake up in a cell. The police returned ${taken.length} stolen thing${taken.length === 1 ? '' : 's'}. You're here for one day.`, ['Skip the day']);
  await fade(true, 'ONE DAY LATER...'); await wait(900); setMorning();
  jail.visible = false; city.visible = true; cine = null; player.position.set(55, 0, -5.6); player.rotation.y = 0; snapCamera(); Sound.setMusic('mainMusic'); await fade(false); G.busy = false;
}

/* ---------- map ---------- */
const MAPB = { x0: -108, x1: 108, z0: -27, z1: 63 }, MW = 176, MH = 74;
const mx = x => (x - MAPB.x0) / (MAPB.x1 - MAPB.x0) * MW, mz = z => (z - MAPB.z0) / (MAPB.z1 - MAPB.z0) * MH;
const mapBase = document.createElement('canvas'); mapBase.width = MW; mapBase.height = MH;
(function buildMapBase() {
  const c = mapBase.getContext('2d'); c.fillStyle = '#4f7f3c'; c.fillRect(0, 0, MW, MH); c.fillStyle = '#44464c';
  for (const z of [0, 38]) c.fillRect(0, mz(z - 4.5), MW, mz(z + 4.5) - mz(z - 4.5));
  c.fillStyle = '#8a7a6a'; for (const s of solids) if (s.x1 - s.x0 > 3 && s.z1 - s.z0 > 3) c.fillRect(mx(s.x0), mz(s.z0), (s.x1 - s.x0) / 216 * MW, (s.z1 - s.z0) / 90 * MH);
  const col = { bank: '#ffd84a', home: '#5fd36a', weapons: '#ff5a5a', pawn: '#c58cff', grocery: '#9be8ff' };
  for (const d of doors) { c.fillStyle = col[d.id] || '#f0f0f0'; const big = col[d.id] ? 5 : 3; c.fillRect(mx(d.x) - big / 2, mz(d.z) - big / 2, big, big); }
  c.fillStyle = '#4aa3ff'; c.fillRect(mx(REPAIR.x) - 3, mz(REPAIR.z) - 2, 6, 4);
})();
const mapG = $('#map').getContext('2d');
function drawMap() {
  mapG.drawImage(mapBase, 0, 0);
  if (G.room || jail.visible) { mapG.fillStyle = '#000b'; mapG.fillRect(0, 0, MW, MH); mapG.fillStyle = '#fff'; mapG.font = '10px monospace'; mapG.fillText('INSIDE', 70, 40); return; }
  for (const c of cops) { mapG.fillStyle = Math.floor(performance.now() / 200) % 2 ? '#f33' : '#36f'; mapG.fillRect(mx(c.m.position.x) - 2, mz(c.m.position.z) - 2, 4, 4); }
  if (G.dog) { const o = G.dog.owner.m.position, ox = clamp(mx(o.x), 6, MW - 6), oz = clamp(mz(o.z), 6, MH - 6), pulse = Math.floor(performance.now() / 350) % 2;
    mapG.fillStyle = pulse ? '#3df0ff' : '#1a7bd9'; mapG.strokeStyle = '#000'; mapG.lineWidth = 2; mapG.beginPath(); mapG.arc(ox, oz, 6, 0, 6.3); mapG.fill(); mapG.stroke(); mapG.fillStyle = '#000'; mapG.font = 'bold 9px monospace'; mapG.textAlign = 'center'; mapG.fillText('O', ox, oz + 3.5); mapG.textAlign = 'start'; }
  if (G.dog) { mapG.fillStyle = Math.floor(performance.now() / 300) % 2 ? '#ff9a2a' : '#fff'; mapG.fillRect(mx(G.dog.d.m.position.x) - 3, mz(G.dog.d.m.position.z) - 3, 7, 7); }
  const p = player.position; mapG.save(); mapG.translate(clamp(mx(p.x), 4, MW - 4), clamp(mz(p.z), 4, MH - 4)); mapG.rotate(Math.PI - player.rotation.y);
  mapG.fillStyle = '#fff'; mapG.strokeStyle = '#000'; mapG.beginPath(); mapG.moveTo(0, -5); mapG.lineTo(4, 4); mapG.lineTo(-4, 4); mapG.closePath(); mapG.fill(); mapG.stroke(); mapG.restore();
}

/* ---------- what E and B do right now ---------- */
function findActions() {
  if (G.vehicle) {
    const v = G.vehicle, off = { label: 'Get off', fn: dismount };
    return v.dmg > 0 && Math.hypot(player.position.x - REPAIR.x, player.position.z - REPAIR.z) < 6 ? [{ label: 'Repair $50', fn: repairCar }, off] : [off];
  }
  if (G.hidden) return [{ label: 'Climb out', fn: unhide }];
  const p = player.position, near = (x, z, r) => Math.hypot(p.x - x, p.z - z) < r;
  if (G.room) {
    const r = G.room, px = p.x - r.ox, at = (x, z, d) => Math.hypot(px - x, p.z - z) < d;
    for (const g of guards) if (g.room === r.id && g.gunDown && Math.hypot(px - g.gun.position.x, p.z - g.gun.position.z) < 2) return [{ label: 'Pick up the gun', fn: zeusStrike }];
    if (at(0, ROOM.d / 2, 1.9)) return [{ label: 'Go outside', fn: () => leave() }];
    for (const s of r.spots) if (at(s.x, s.z, 1.6)) {
      if (s.kind === 'wheel') return [{ label: 'Throw a pot', fn: useWheel }];
      if (s.kind === 'vault') return [{ label: 'Look at the vault', fn: () => ask('THE VAULT', 'The Bad Feather vault. Bank heists are coming in a later update...', ['Back away']) }];
      if (s.kind === 'bed') return [{ label: isNight() ? 'Sleep until morning' : 'Bed (sleep at night only)', fn: bed }];
      if (s.kind === 'cupboard') return [{ label: `Cupboard ($${G.stash} stored)`, fn: cupboard }];
      if (s.kind === 'develop') return [{ label: `Develop film (${G.film.length} shots, $3)`, fn: () => { if (!G.film.length) return toast('Nothing on the roll. Press K outside to take photos.'); if (G.money < 3) return toast('Developing costs $3.'); G.money -= 3; G.photos.push(...G.film); G.film = []; Sound.play('shutter'); toast('Developed! Check PHOTOS on your phone.'); } }];
    }
    const reg = { label: 'Rob the register', fn: robRegister };
    if (r.shop.restaurant && at(3.8, -2.4, 2.6)) return [{ label: 'Order food', fn: order }, reg];
    let best = null, bd = 1.9; for (const i of r.items) { if (i.taken) continue; const d = Math.hypot(px - i.x, p.z - i.z); if (d < bd) { bd = d; best = i; } }
    if (best) return best.book ? [{ label: `Look at "${best.name}"`, fn: () => useItem(best, false) }] : [{ label: `Take ${best.name}`, fn: () => useItem(best, false) }, { label: `Buy it $${best.price}`, fn: () => useItem(best, true) }];
    if (!r.shop.home && at(3.8, -2.4, 2.2)) {
      if (r.shop.pawn) return [{ label: 'Sell stolen goods ($20 each)', fn: sellStolen }, reg];
      return [{ label: `Talk to the ${r.shop.staff}`, fn: () => { Sound.play('npcVoice'); ask(r.shop.staff.toUpperCase(), r.alerted ? 'I already called the police!' : `Welcome to ${r.shop.title}!`, ['Bye']); } }, reg];
    }
    return [];
  }
  const A = [];
  if (G.dog && (G.dog.state === 'run' || G.dog.state === 'lost')) A.push({ label: 'CATCH DOG!', fn: catchDog });
  if (G.dog && G.dog.poop && near(G.dog.poop.position.x, G.dog.poop.position.z, 2.3)) A.push({ label: 'Pick up poop', fn: pickPoop });
  for (const g of guards) if (!g.room && g.gunDown && near(g.gun.position.x, g.gun.position.z, 2)) A.push({ label: 'Pick up the gun', fn: zeusStrike });
  for (const d of doors) if (near(d.x, d.z, 1.7)) { A.push(d.id === 'pawn' && !isNight() ? { label: 'Pawn Shop (closed until night)', fn: () => toast('The pawn shop is only open at night.') } : { label: d.id === 'home' ? 'Go inside (home)' : `Enter ${SHOPS[d.id].title}`, fn: () => enter(d) }); break; }
  for (const s of hideSpots) if (near(s.x, s.z, 2.3)) { A.push({ label: 'Hide in dumpster', fn: () => hide(s) }); break; }
  if (!G.dog) for (const v of vehicles) if (near(v.mesh.position.x, v.mesh.position.z, v.car ? 3.2 : 2)) { A.push({ label: v.rider ? 'Push them off and take it' : `Ride the ${v.car ? 'car' : 'scooter'}`, fn: () => mount(v) }); break; }
  if (nearestNpc(3)) A.push({ label: 'Talk (or ↑↑)', fn: () => talk(nearestNpc(3.5) || npcs[0]) });
  return A.slice(0, 2);
}
function updateHud() {
  actions = paused() ? [] : findActions();
  const key = actions.map(a => a.label).join('|');
  if (key !== actionKey) { actionKey = key; $('#prompt').replaceChildren(...actions.map((a, i) => { const b = el('button', `${i ? 'B' : 'E'}: ${a.label}`); b.onclick = () => { b.blur(); Sound.start(); if (!paused()) a.fn(); }; return b; })); }
  const left = Math.ceil(DAY_LENGTH / 2 - (G.time % (DAY_LENGTH / 2)));
  const stats = `Day ${G.day} · ${isNight() ? 'Night' : 'Day'} ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}<br>$${G.money}${G.weapon ? ' · ' + WEAPONS[G.weapon].name.toUpperCase() : ''}${G.vehicle && G.vehicle.dmg ? ' · DAMAGED' : ''}<br>${G.room ? G.room.shop.title : 'Outside'}`;
  if ($('#stats').innerHTML !== stats) $('#stats').innerHTML = stats;
  $('#hpfill').style.width = G.hp + '%'; $('#enfill').style.width = G.energy + '%'; $('#susfill').style.width = G.sus + '%';
  $('#susfill').style.background = G.sus > 50 ? '#e0533d' : G.sus > 20 ? '#e8c52a' : '#57d06a'; $('#enfill').style.background = G.energy < 20 ? '#e0533d' : '#e8c52a';
  const showSneak = G.room && !G.room.shop.home; $('#sneak').classList.toggle('hide', !showSneak);
  if (showSneak) { const s = Math.round(G.sneak); $('#sneaktext').textContent = `SNEAKY ${s}% ${s > 60 ? '- unnoticed' : G.room.seen ? '- being watched' : ''}`; $('#sneakfill').style.width = s + '%'; $('#sneakfill').style.background = s > 60 ? '#57d06a' : '#e0533d'; }
  $('#wanted').textContent = G.wanted ? (G.hideTime > .3 ? `LOSING THEM... ${Math.ceil(9 - G.hideTime)}` : cops.length ? 'WANTED! RUN OR HIDE' : 'POLICE ON THE WAY') : '';
  $('#chase').classList.toggle('hide', !(G.chaseNpc && !paused()));
  $('#dogBtn').classList.toggle('hide', !G.dog || !!paused());
  updateDogTrack(); G.mapT = (G.mapT || 0) + 1; if (G.mapT % 4 === 0) drawMap();
}
const catchBtn = document.createElement('button'); catchBtn.textContent = '\uD83D\uDC15 CATCH DOG! (SPACE)';
catchBtn.style.cssText = 'position:fixed;left:50%;bottom:110px;transform:translateX(-50%);z-index:7;font:24px "VT323",monospace;padding:14px 26px;background:#ff4a4a;color:#fff;border:4px solid #fff;box-shadow:0 0 0 4px #000,0 0 24px #ff4a4a;cursor:pointer;display:none';
catchBtn.onclick = e => { e.currentTarget.blur(); Sound.start(); if (!paused()) catchDog(); }; document.body.appendChild(catchBtn);
const dogTrack = document.createElement('div'); dogTrack.style.cssText = 'position:fixed;left:50%;top:78px;transform:translateX(-50%);z-index:6;font:16px monospace;color:#fff;background:#000a;padding:4px 12px;border:2px solid #ff9a2a;display:none;text-align:center;pointer-events:none'; document.body.appendChild(dogTrack);
function updateDogTrack() {
  const D = G.dog; if (!D || G.room || paused()) { dogTrack.style.display = 'none'; catchBtn.style.display = 'none'; return; }
  const gone = D.state === 'run' || D.state === 'lost'; catchBtn.style.display = gone ? 'block' : 'none'; if (gone) catchBtn.style.transform = `translateX(-50%) scale(${1 + Math.sin(performance.now() / 150) * .05})`;
  const dx = D.d.m.position.x - player.position.x, dz = D.d.m.position.z - player.position.z, dist = Math.hypot(dx, dz), f = new THREE.Vector3(); camera.getWorldDirection(f);
  const ang = Math.atan2(f.x * dz - f.z * dx, f.x * dx + f.z * dz), lost = D.state === 'run' || D.state === 'lost';
  dogTrack.style.display = 'block'; dogTrack.style.borderColor = lost ? '#ff4a4a' : '#ff9a2a';
  const od = Math.round(Math.hypot(D.owner.m.position.x - player.position.x, D.owner.m.position.z - player.position.z)); dogTrack.innerHTML = `<span style="display:inline-block;font-size:26px;transform:rotate(${ang}rad)">&#10148;</span> DOG ${Math.round(dist)}m · OWNER ${od}m${D.woof > 0 ? ' · WOOF! WOOF!' : lost ? ' · RUNNING AWAY' : ''}`;
}
$('#dogBtn').onclick = e => { e.currentTarget.blur(); Sound.start(); dogMenu(); };

/* ---------- dev menu ---------- */
function tp(x, z, rot) { if (G.vehicle) dismount(); if (G.room) { G.room.group.visible = false; G.room = null; city.visible = true; } player.position.set(x, 0, z); player.rotation.y = rot; snapCamera(); }
async function devMenu() {
  const i = await ask('DEV TOOLS', 'Shortcuts for testing.', ['Add $50', 'Sus +25', 'Sus = 0', 'Health -30', 'Energy = 5', 'Teleport...', 'Police on / off', 'Close']);
  if (i === 0) G.money += 50; if (i === 1) susAdd(25); if (i === 2) G.sus = 0; if (i === 3) damage(30, 'dev'); if (i === 4) G.energy = 5;
  if (i === 6) G.wanted ? endWanted('Police cleared.') : startWanted('Dev test.');
  if (i === 5) {
    const t = await ask('TELEPORT', 'Where to?', ['Bad Feather Bank', 'GO GO CARS', 'Weapons shop', 'PSS Grocery', 'Pawn shop', 'Home', 'Dog walker (call 5 dogs near)', 'Back']);
    if (t === 0) tp(76, 38.5, 0); if (t === 1) tp(-80, -2.4, Math.PI); if (t === 2) tp(1, -4.2, Math.PI); if (t === 3) tp(-5, 42, 0); if (t === 4) tp(52, 41.5, 0); if (t === 5) tp(-16, 16.5, Math.PI);
    if (t === 6) { dogs.map(d => d.owner).forEach((n, k) => { n.m.position.set(player.position.x + 3 + k * 1.5, 0, player.position.z - 3); }); }
  }
}

/* ---------- per-frame ---------- */
function updateSystems(dt, t) {
  if (G.weaponT > 0) G.weaponT -= dt; if (G.atkCd > 0) G.atkCd -= dt; if (G.swing > 0) G.swing -= dt;
  const n = isNight(); if (G.prevNight && !n) { G.day++; restock(); toast(`Day ${G.day} begins.`); } G.prevNight = n;
  if (!paused()) updateVitals(dt);
  updateGuards(dt, t); updateDogs(dt);
  for (const e of npcs) if (e.enemy && e.state === 'walk' && e.m.visible && !G.room && e.m.position.distanceTo(player.position) < 10 && !(e.glareT > 0)) { e.glareT = 25; e.state = 'approach'; e.t = 5; toast(`${e.name}: "YOU FRAMED ME!"`, 3500); Sound.play('npcVoice'); } else if (e.glareT > 0) e.glareT -= dt;
}

requestAnimationFrame(frame);
