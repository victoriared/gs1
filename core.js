'use strict';
/* ---------- helpers ---------- */
const $ = s => document.querySelector(s);
const rand = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const wait = ms => new Promise(r => setTimeout(r, ms));
const angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

/* ---------- AUDIO ----------
   To use real recordings, put the file next to index.html and name it here, e.g. footstep:'footstep.mp3'.
   Anything left null uses a synthesized placeholder. */
const SOUND_FILES = {
  footstep: null, sprint: null, doorOpen: null, doorClose: null, npcVoice: null, npcScream: null,
  pickup: null, bark: null, bite: null, hurt: null, zap: null, thunder: null, cash: null, crash: null, thud: null, eat: null, siren: null, carEngine: null, whoop: null, ring: null, shutter: null,
  pigeon: null, crow: null, seagull: null, coyote: null, wheel: null,
  mainMusic: null, oscarPiano: null, restaurantMusic: null
};
const Sound = {
  ctx: null, on: true, files: {}, music: null, musicName: null, timer: null,
  start() {
    if (this.ctx) return;
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.out = this.ctx.createGain(); this.out.connect(this.ctx.destination);
      const n = this.ctx.sampleRate; this.noiseBuf = this.ctx.createBuffer(1, n, n);
      const d = this.noiseBuf.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    } catch (e) { this.ctx = null; return; }
    for (const [k, f] of Object.entries(SOUND_FILES)) if (f) this.files[k] = new Audio(f);
  },
  toggle() { this.on = !this.on; if (this.out) this.out.gain.value = this.on ? 1 : 0; for (const a of Object.values(this.files)) a.muted = !this.on; return this.on; },
  tone(f, dur, type = 'square', vol = .08, slide = 0, delay = 0) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + delay, o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f + slide), t + dur);
    g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + .015); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(g); g.connect(this.out); o.start(t); o.stop(t + dur + .02);
  },
  noise(dur, freq, vol = .1, delay = 0) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + delay, s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    s.buffer = this.noiseBuf; f.type = 'bandpass'; f.frequency.value = freq;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(this.out); s.start(t, Math.random() * .5); s.stop(t + dur);
  },
  play(name) {
    if (!this.ctx || !this.on) return;
    const file = this.files[name];
    if (file) { const a = file.cloneNode(); a.play().catch(() => {}); return; }
    const T = (...a) => this.tone(...a), N = (...a) => this.noise(...a);
    ({
      footstep: () => N(.07, rand(250, 420), .16), sprint: () => N(.09, rand(450, 700), .22),
      doorOpen: () => { T(140, .55, 'sawtooth', .035, 90); N(.08, 900, .2); },
      doorClose: () => { N(.14, 160, .5); T(80, .15, 'sine', .2); },
      npcVoice: () => { for (let i = 0; i < 5; i++) T(rand(180, 420), .07, 'square', .035, rand(-60, 60), i * .08); },
      npcScream: () => T(rand(600, 800), .45, 'sawtooth', .06, 350),
      bark: () => { T(380, .1, 'square', .08, -120); T(300, .12, 'square', .08, -100, .14); },
      bite: () => { N(.1, 1200, .4); T(200, .12, 'sawtooth', .1, -80); },
      hurt: () => T(160, .22, 'sawtooth', .14, -90),
      zap: () => { N(.4, 3500, .5); for (let i = 0; i < 6; i++) T(rand(600, 1800), .05, 'square', .07, 0, i * .05); },
      thunder: () => { N(1.4, 120, .9); T(55, 1.2, 'sawtooth', .25, -20); N(.5, 2500, .5, .05); },
      cash: () => { T(1200, .07, 'square', .08); T(1600, .1, 'square', .08, 0, .07); T(2000, .14, 'square', .08, 0, .14); },
      crash: () => { N(.4, 220, .7); T(75, .35, 'sawtooth', .2, -35); N(.25, 2000, .35, .06); },
      thud: () => { N(.12, 140, .6); T(90, .12, 'sine', .25, -40); },
      pickup: () => { T(520, .08); T(780, .1, 'square', .07, 0, .08); },
      eat: () => { for (let i = 0; i < 4; i++) N(.09, rand(900, 1800), .25, i * .19); },
      siren: () => { T(620, .4, 'square', .035, 300); T(920, .4, 'square', .035, -300, .4); },
      carEngine: () => T(rand(55, 70), .22, 'sawtooth', .05),
      whoop: () => { T(220, .5, 'sine', .22, 900); T(1320, .5, 'sine', .08, 0, .45); T(1760, .6, 'sine', .06, 0, .55); },
      ring: () => { for (let i = 0; i < 6; i++) T(i % 2 ? 880 : 700, .1, 'sine', .08, 0, i * .11); },
      shutter: () => { N(.04, 3000, .4); N(.06, 1500, .3, .09); },
      pigeon: () => { T(330, .18, 'sine', .07, -80); T(300, .3, 'sine', .07, -90, .22); },
      crow: () => { T(520, .16, 'sawtooth', .05, -200); T(500, .2, 'sawtooth', .05, -220, .22); },
      seagull: () => { T(1300, .25, 'triangle', .05, -400); T(1250, .3, 'triangle', .05, -500, .3); },
      coyote: () => { T(320, .6, 'triangle', .1, 420); T(740, 1.3, 'triangle', .08, -330, .55); },
      wheel: () => N(.12, 220, .06)
    }[name] || (() => {}))();
  },
  /* Store music and main theme. Real files loop; placeholders are generated note by note. */
  setMusic(name) {
    if (!this.ctx || this.musicName === name) return;
    this.musicName = name; clearInterval(this.timer);
    if (this.music) { this.music.pause(); this.music = null; }
    if (!name) return;
    if (this.files[name]) { this.music = this.files[name]; this.music.loop = true; this.music.volume = .5; this.music.currentTime = 0; this.music.play().catch(() => {}); return; }
    const songs = {
      mainMusic: { bpm: 96, wave: 'triangle', mel: [57, 0, 60, 62, 64, 0, 62, 60, 55, 0, 59, 60, 62, 0, 59, 0], bass: [33, 33, 31, 31] },
      oscarPiano: { bpm: 84, wave: 'sine', mel: [72, 76, 79, 76, 74, 77, 81, 77, 71, 74, 79, 74, 72, 0, 67, 0], bass: [48, 50, 43, 48] },
      restaurantMusic: { bpm: 132, wave: 'triangle', mel: [67, 71, 74, 0, 74, 72, 71, 0, 69, 72, 76, 0, 74, 71, 67, 0], bass: [43, 50, 45, 38] }
    }, s = songs[name] || songs.mainMusic;
    const hz = m => 440 * Math.pow(2, (m - 69) / 12); let i = 0;
    this.timer = setInterval(() => {
      if (!this.on || document.hidden) return;
      const m = s.mel[i % 16];
      if (m) { this.tone(hz(m), .55, s.wave, .045); this.tone(hz(m) * 2, .3, 'sine', .01); }
      if (i % 2 === 0) this.tone(hz(s.bass[Math.floor(i / 4) % 4] + (i % 4 ? 7 : 0)), .45, 'sine', .08);
      i++;
    }, 30000 / s.bpm);
  }
};

/* ---------- PROCEDURAL TEXTURES (the realistic "wrapper" on simple shapes) ---------- */
function canvasTex(w, h, draw, rx = 1, ry = 1) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.NearestFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.encoding = THREE.sRGBEncoding;
  return t;
}
function grain(g, w, h, n, a) {
  for (let i = 0; i < n; i++) { g.fillStyle = Math.random() < .5 ? `rgba(0,0,0,${a})` : `rgba(255,255,255,${a * .7})`; g.fillRect(Math.random() * w | 0, Math.random() * h | 0, 1 + (Math.random() * 2 | 0), 1); }
}
function surface(kind, color, rx, ry) {
  return canvasTex(64, 64, (g, w, h) => {
    g.fillStyle = color; g.fillRect(0, 0, w, h);
    if (kind === 'brick') for (let y = 0; y < h; y += 8) {
      for (let x = (y % 16 ? -8 : 0); x < w; x += 16) { g.fillStyle = `rgba(${Math.random() < .5 ? '0,0,0' : '255,220,180'},${rand(0, .18)})`; g.fillRect(x, y, 16, 8); g.fillStyle = '#d8cbb766'; g.fillRect(x, y, 1, 8); }
      g.fillStyle = '#d8cbb788'; g.fillRect(0, y, w, 1);
    }
    if (kind === 'stone') for (let y = 0; y < h; y += 16) { g.fillStyle = '#0004'; g.fillRect(0, y, w, 1); for (let x = (y % 32 ? 12 : 0); x < w; x += 24) g.fillRect(x, y, 1, 16); }
    if (kind === 'wood') for (let x = 0; x < w; x += 10) { g.fillStyle = '#0005'; g.fillRect(x, 0, 1, h); for (let i = 0; i < 6; i++) { g.fillStyle = '#0002'; g.fillRect(x + rand(2, 8), rand(0, h), 1, rand(6, 20)); } }
    if (kind === 'tile') { g.fillStyle = '#0002'; g.fillRect(0, 0, 32, 32); g.fillRect(32, 32, 32, 32); g.fillStyle = '#0004'; for (let i = 0; i < w; i += 32) { g.fillRect(i, 0, 1, h); g.fillRect(0, i, w, 1); } }
    if (kind === 'stucco' || kind === 'grass' || kind === 'asphalt') grain(g, w, h, 900, .12);
    if (kind === 'grass') for (let i = 0; i < 120; i++) { g.fillStyle = pick(['#5f9a42', '#3f7a30', '#79ad50']); g.fillRect(rand(0, w), rand(0, h), 1, 3); }
    grain(g, w, h, 350, .1);
  }, rx, ry);
}
/* facade: walls plus windows, ledges, grime; second canvas marks lit windows for night */
function facade(kind, color, cols, floors) {
  const cw = 48, ch = 48, w = cols * cw, h = floors * ch;
  const base = surface(kind, color).image, glow = document.createElement('canvas'); glow.width = w; glow.height = h;
  const gg = glow.getContext('2d'); gg.fillStyle = '#000'; gg.fillRect(0, 0, w, h);
  const map = canvasTex(w, h, g => {
    g.fillStyle = g.createPattern(base, 'repeat'); g.fillRect(0, 0, w, h);
    for (let f = 0; f < floors; f++) {
      g.fillStyle = '#0003'; g.fillRect(0, f * ch, w, 3);
      for (let c = 0; c < cols; c++) {
        if (f === floors - 1) continue; // ground floor is built separately
        const x = c * cw + 12, y = f * ch + 10;
        g.fillStyle = '#e9e2cf'; g.fillRect(x - 3, y - 3, 30, 34);
        const gr = g.createLinearGradient(x, y, x + 24, y + 28); gr.addColorStop(0, '#9cc4da'); gr.addColorStop(.5, '#3d5870'); gr.addColorStop(1, '#22303f');
        g.fillStyle = gr; g.fillRect(x, y, 24, 28);
        if (Math.random() < .35) { g.fillStyle = pick(['#d9b38c', '#b5655a', '#e8e0c8']); g.fillRect(x, y, 24, rand(6, 16)); }
        g.fillStyle = '#e9e2cf'; g.fillRect(x + 11, y, 2, 28); g.fillRect(x, y + 13, 24, 2);
        g.fillStyle = '#0006'; g.fillRect(x - 4, y + 31, 32, 3);
        g.fillStyle = '#0000001c'; g.fillRect(x + rand(0, 20), y + 34, 3, rand(4, 14));
        if (Math.random() < .55) { gg.fillStyle = pick(['#ffd98a', '#ffeab5', '#a8d8ff']); gg.fillRect(x, y, 11, 13); gg.fillRect(x + 13, y, 11, 13); gg.fillRect(x, y + 15, 11, 13); gg.fillRect(x + 13, y + 15, 11, 13); }
      }
    }
    const sh = g.createLinearGradient(0, h - 60, 0, h); sh.addColorStop(0, '#0000'); sh.addColorStop(1, '#0005'); g.fillStyle = sh; g.fillRect(0, h - 60, w, 60);
  });
  const em = new THREE.CanvasTexture(glow); em.magFilter = THREE.NearestFilter;
  return { map, em };
}
function signTex(text, bg = '#222', fg = '#fff', w = 256, h = 48) {
  const K = 4, W = w * K, H = h * K, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, W, H);
  g.strokeStyle = fg; g.lineWidth = H * .06; g.strokeRect(H * .08, H * .08, W - H * .16, H - H * .16);
  const fam = 'Impact, "Arial Black", "Helvetica Neue", Arial, sans-serif'; let s = H * .62; g.font = `bold ${s}px ${fam}`;
  while (g.measureText(text).width > W - H * .5 && s > 12) g.font = `bold ${s -= 2}px ${fam}`;
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = s * .12; g.strokeStyle = 'rgba(0,0,0,.65)'; g.strokeText(text, W / 2, H / 2 + s * .04);
  g.fillStyle = fg; g.fillText(text, W / 2, H / 2 + s * .04);
  const t = new THREE.CanvasTexture(cv); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 8; t.encoding = THREE.sRGBEncoding; return t;
}

/* ---------- MESHES ---------- */
const MATS = new Map();
function mat(color) { if (!MATS.has(color)) { const m = new THREE.MeshLambertMaterial({ color, flatShading: true }); m.color.convertSRGBToLinear(); MATS.set(color, m); } return MATS.get(color); }
const texMat = (map, extra) => new THREE.MeshLambertMaterial({ map, ...extra });
function box(parent, w, h, d, m, x = 0, y = 0, z = 0) {
  const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), typeof m === 'string' ? mat(m) : m);
  o.position.set(x, y, z); parent.add(o); return o;
}
function cyl(parent, rt, rb, h, color, x, y, z, seg = 6) {
  const o = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat(color)); o.position.set(x, y, z); parent.add(o); return o;
}
function person(shirt, pants, skin, hair, striped) {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  let sm = shirt;
  if (striped) sm = texMat(canvasTex(16, 16, c => { c.fillStyle = shirt; c.fillRect(0, 0, 16, 16); c.fillStyle = '#222'; for (let i = -16; i < 16; i += 5) for (let j = 0; j < 16; j++) c.fillRect(i + j, j, 2, 1); }));
  box(body, .62, .72, .34, sm, 0, 1.18, 0);
  const head = new THREE.Group(); head.position.y = 1.78; body.add(head);
  box(head, .42, .42, .4, skin); box(head, .46, .14, .44, hair, 0, .25, 0); box(head, .46, .3, .1, hair, 0, .08, -.2);
  box(head, .06, .07, .02, '#141414', -.1, .02, .21); box(head, .06, .07, .02, '#141414', .1, .02, .21);
  const limb = (x, y, w, len, m, tip) => { const p = new THREE.Group(); p.position.set(x, y, 0); body.add(p); box(p, w, len, w, m, 0, -len / 2, 0); box(p, w + .02, .14, w + .08, tip, 0, -len, .03); return p; };
  const aL = limb(-.43, 1.5, .2, .66, sm, skin), aR = limb(.43, 1.5, .2, .66, sm, skin);
  const lL = limb(-.17, .84, .25, .76, pants, '#2a2320'), lR = limb(.17, .84, .25, .76, pants, '#2a2320');
  g.userData = { body, head, aL, aR, lL, lR, t: rand(0, 9) };
  return g;
}
const SHIRTS = ['#c0453c', '#3f6fb5', '#4c9a63', '#d9a23a', '#7a55a5', '#d8d4c8', '#38a3a5', '#e0759a'];
const SKINS = ['#f1c9a5', '#d9a47c', '#b57b52', '#8a5a3b', '#f5d6bd'];
const randomPerson = () => person(pick(SHIRTS), pick(['#2f3a55', '#4a3b2c', '#33363b', '#6b6f78']), pick(SKINS), pick(['#221a14', '#6b4423', '#c9a24a', '#8f8f8f', '#7a2e1d']), Math.random() < .12);
function walkAnim(p, speed, dt) {
  const u = p.userData; u.t += dt * speed * 2.4;
  const s = speed > .1 ? Math.sin(u.t) * clamp(speed / 6, .35, 1) : 0;
  u.lL.rotation.x = s; u.lR.rotation.x = -s; u.aL.rotation.x = -s * .8; u.aR.rotation.x = s * .8;
  u.body.position.y = speed > .1 ? Math.abs(Math.cos(u.t)) * .06 : 0;
}

/* ---------- weapons, dogs, guards ---------- */
const WEAPONS = {
  bat: { name: 'Baseball bat', reach: 2.5, stun: 4, sus: 6, cd: .6 },
  spikebat: { name: 'Spike bat', reach: 2.7, stun: 6, sus: 8, cd: .65 },
  mace: { name: 'Mace', reach: 2.9, stun: 8, sus: 10, cd: .95 },
  taser: { name: 'Taser', range: 9, stun: 5, sus: 8, cd: 1.2, ranged: true }
};
function gauss() { let u = 0, v = 0; while (!u) u = Math.random(); while (!v) v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
function weaponMesh(kind) {
  const g = new THREE.Group();
  if (kind === 'bat' || kind === 'spikebat') {
    cyl(g, .1, .05, .95, '#a9743f', 0, .35, 0, 7);
    if (kind === 'spikebat') for (let i = 0; i < 12; i++) { const a = i * 1.9, y = .45 + (i % 6) * .1, dx = Math.cos(a), dz = Math.sin(a); box(g, .05, .05, .17, '#d5d9de', dx * .1, y, dz * .1).rotation.y = Math.atan2(dx, dz); }
  } else if (kind === 'mace') {
    cyl(g, .04, .05, .85, '#5a3a22', 0, .25, 0, 6);
    const head = new THREE.Mesh(new THREE.IcosahedronGeometry(.2, 0), mat('#8d949e')); head.position.y = .78; g.add(head);
    for (const d of [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0], [.7, .7, 0], [-.7, .7, 0], [0, .7, .7], [0, .7, -.7]]) {
      const v = new THREE.Vector3(...d).normalize(), s = new THREE.Mesh(new THREE.ConeGeometry(.05, .16, 4), mat('#c9ced4'));
      s.position.copy(v).multiplyScalar(.27).add(head.position); s.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v); g.add(s);
    }
  } else {
    box(g, .13, .3, .09, '#e8c52a', 0, .15, 0); box(g, .1, .22, .08, '#222', 0, -.08, 0); box(g, .09, .1, .09, '#222', 0, .35, 0);
    box(g, .02, .12, .02, '#7fe8ff', -.03, .46, 0); box(g, .02, .12, .02, '#7fe8ff', .03, .46, 0);
  }
  return g;
}
const DOG_COLORS = ['#8a5a2c', '#1f1c1a', '#d9a84a', '#e6dfcc', '#8d8d8d', '#5e3a1b'];
const DOG_NAMES = { '#8a5a2c': 'brown', '#1f1c1a': 'black', '#d9a84a': 'golden', '#e6dfcc': 'cream', '#8d8d8d': 'grey', '#5e3a1b': 'chocolate' };
function dogMesh(color) {
  const g = new THREE.Group(), b = new THREE.Group(); g.add(b);
  box(b, .38, .34, .82, color, 0, .55, 0); box(b, .3, .3, .32, color, 0, .8, .5); box(b, .14, .1, .16, '#1a1410', 0, .75, .72);
  box(b, .08, .2, .1, '#2a1c12', -.13, .98, .45); box(b, .08, .2, .1, '#2a1c12', .13, .98, .45);
  box(b, .05, .05, .02, '#111', -.08, .84, .67); box(b, .05, .05, .02, '#111', .08, .84, .67);
  box(b, .34, .07, .3, '#c0453c', 0, .7, .32);
  const tail = new THREE.Group(); tail.position.set(0, .66, -.42); b.add(tail); box(tail, .07, .07, .4, color, 0, .08, -.15).rotation.x = .5;
  const legs = []; for (const x of [-.13, .13]) for (const z of [-.28, .28]) { const l = new THREE.Group(); l.position.set(x, .4, z); b.add(l); box(l, .1, .42, .1, color, 0, -.21, 0); legs.push(l); }
  g.userData = { body: b, legs, tail, t: rand(0, 9) };
  return g;
}
function makeStars(y = .5, r = .42) {
  const g = new THREE.Group(); g.position.y = y;
  for (let i = 0; i < 3; i++) { const s = new THREE.Mesh(new THREE.OctahedronGeometry(.1, 0), new THREE.MeshBasicMaterial({ color: '#ffe23a' })); s.position.set(Math.cos(i * 2.094) * r, 0, Math.sin(i * 2.094) * r); s.userData.keep = true; g.add(s); }
  return g;
}
function guardPerson() {
  const m = person('#1f2d55', '#161f3c', pick(SKINS), '#161f3c'), u = m.userData;
  box(u.head, .5, .14, .5, '#10193a', 0, .36, 0); box(u.head, .56, .05, .3, '#10193a', 0, .3, .3);
  box(u.body, .68, .1, .38, '#cfa83a', 0, .95, 0); box(u.body, .12, .12, .04, '#d9b44a', .18, 1.4, .18);
  const gun = new THREE.Group(); box(gun, .1, .16, .95, '#16171a', 0, 0, .1); box(gun, .07, .07, .55, '#0e0f11', 0, .02, .75);
  box(gun, .1, .3, .1, '#16171a', 0, -.18, -.05); box(gun, .1, .12, .35, '#2a2d33', 0, -.01, -.38); box(gun, .08, .22, .14, '#2a2d33', 0, -.14, .25);
  gun.position.set(.1, 1.22, .42); u.body.add(gun); u.gun = gun;
  return m;
}
const guards = [];
function makeGuard(m, root, ox, roomId, yaw) {
  const g = { m, root, ox, room: roomId || null, state: 'stand', t: 0, zapT: 0, gun: m.userData.gun, baseYaw: yaw || 0, i: guards.length, gunDown: false };
  m.rotation.y = g.baseYaw; guards.push(g); return g;
}
