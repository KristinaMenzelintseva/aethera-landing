/* Aethera — interactive 3D room viewer (procedural low-poly models, no external assets) */
import * as T from './three.module.min.js';
import { OrbitControls } from './OrbitControls.js';
import { RoundedBoxGeometry } from './RoundedBoxGeometry.js';

const ROOMS = ['Living room', 'Kitchen', 'Master bedroom', 'Terrace'];
const BG = [0xeeeae3, 0xeeeae3, 0xeeeae3, 0xeadfce];

/* ---------- materials ---------- */
function planks(base, line, w = 512, n = 8) {
  const c = document.createElement('canvas'); c.width = c.height = w; const g = c.getContext('2d');
  g.fillStyle = base; g.fillRect(0, 0, w, w);
  for (let i = 0; i < n; i++) {
    const y = i * w / n;
    for (let k = 0; k < 40; k++) { g.fillStyle = `rgba(0,0,0,${Math.random() * .035})`; g.fillRect(0, y + Math.random() * w / n, w, 1 + Math.random() * 2) }
    g.fillStyle = line; g.fillRect(0, y, w, 2);
    const off = (i % 2) * w / 2 + Math.random() * 60; g.fillRect(off % w, y, 2, w / n);
  }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; return t;
}
const M = {};
function mats() {
  const S = (c, r = .8, m = 0) => new T.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
  M.oakTex = planks('#bf9b78', 'rgba(70,45,25,.35)');
  M.deckTex = planks('#8a6a4f', 'rgba(30,20,10,.55)', 512, 10);
  M.floor = new T.MeshStandardMaterial({ map: M.oakTex, roughness: .7 });
  M.deck = new T.MeshStandardMaterial({ map: M.deckTex, roughness: .85 });
  M.wall = S(0xefe9df, .95); M.wallDark = S(0xe3dbcf, .95);
  M.steel = S(0x2a2724, .5, .6); M.walnut = S(0x6a4a34, .6); M.oak = S(0xb89574, .65);
  M.linen = S(0xddd3c5, 1); M.fabric = S(0x9c8b78, 1); M.cushion = S(0xc9b8a2, 1); M.accent = S(0x7b5a43, 1);
  M.stone = S(0xe8e3db, .35); M.concrete = S(0xb9b2a8, .95); M.black = S(0x1c1b1a, .4, .2);
  M.leaf = S(0x77805a, .9); M.leaf2 = S(0x8b9468, .9); M.bark = S(0x5b4a3a, 1); M.terra = S(0xa9805f, .9);
  M.rug = S(0xcfc4b3, 1); M.rug2 = S(0xb7a792, 1); M.white = S(0xf7f4ef, .6);
  M.glass = new T.MeshPhysicalMaterial({ color: 0xdfe9ee, roughness: .05, transmission: .9, thickness: .02, transparent: true, opacity: .25 });
  M.shade = new T.MeshStandardMaterial({ color: 0xf3e6d0, emissive: 0xffd9a0, emissiveIntensity: .55, roughness: 1 });
  M.bulb = new T.MeshStandardMaterial({ color: 0xffe2b0, emissive: 0xffc779, emissiveIntensity: 2 });
  M.view = new T.MeshBasicMaterial({ color: 0xd9c3a3 });
}

/* ---------- helpers (y = bottom of the object) ---------- */
let G;
const add = (m, p = G) => { m.castShadow = m.receiveShadow = true; p.add(m); return m };
function box(w, h, d, mat, x, y, z, p, r = 0) {
  if (typeof p === 'number') { r = p; p = G }
  const geo = r ? new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2, h / 2, d / 2)) : new T.BoxGeometry(w, h, d);
  const m = add(new T.Mesh(geo, mat), p); m.position.set(x, y + h / 2, z); return m;
}
function cyl(rt, rb, h, mat, x, y, z, p, s = 32) { if (typeof p === 'number') { s = p; p = G } const m = add(new T.Mesh(new T.CylinderGeometry(rt, rb, h, s), mat), p); m.position.set(x, y + h / 2, z); return m }
function grp(x = 0, z = 0, ry = 0, p = G) { const g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = ry; p.add(g); return g }

/* room shell: floor + back wall (with optional window) + left wall */
function shell(W, D, H, o = {}) {
  const f = box(W, .06, D, o.deck ? M.deck : M.floor, 0, -.06, 0); f.material = f.material.clone(); f.material.map = f.material.map.clone(); f.material.map.repeat.set(W / 1.6, D / 1.6); f.material.map.needsUpdate = true;
  if (o.deck) return;
  box(W + .24, .1, D + .24, M.wallDark, 0, -.16, 0);
  // back wall with a window opening [x0,x1], sill s, head h
  const t = .14, z = -D / 2 - t / 2, win = o.win;
  if (win) {
    const [x0, x1, s, h] = win, L = -W / 2 - t, R = W / 2;
    box(x0 - L, H, t, M.wall, (L + x0) / 2, 0, z);
    box(R - x1, H, t, M.wall, (x1 + R) / 2, 0, z);
    if (s > 0) box(x1 - x0, s, t, M.wall, (x0 + x1) / 2, 0, z);
    box(x1 - x0, H - h, t, M.wall, (x0 + x1) / 2, h, z);
    // steel frame + mullions + glass
    const fw = .05;
    box(x1 - x0, fw, fw * 1.6, M.steel, (x0 + x1) / 2, s, z); box(x1 - x0, fw, fw * 1.6, M.steel, (x0 + x1) / 2, h - fw, z);
    const n = Math.max(2, Math.round((x1 - x0) / 1.1));
    for (let i = 0; i <= n; i++) box(fw, h - s, fw * 1.6, M.steel, x0 + (x1 - x0) * i / n, s, z);
    const gl = new T.Mesh(new T.PlaneGeometry(x1 - x0, h - s), M.glass); gl.position.set((x0 + x1) / 2, (s + h) / 2, z); G.add(gl);
    const v = new T.Mesh(new T.PlaneGeometry(x1 - x0 + 2, h - s + 2), M.view); v.position.set((x0 + x1) / 2, (s + h) / 2, z - 1.2); G.add(v);
  } else box(W + t, H, t, M.wall, -t / 2, 0, z);
  box(t, H, D, M.wall, -W / 2 - t / 2, 0, 0);
  // skirting
  box(W, .08, .02, M.wallDark, 0, 0, -D / 2 + .01); box(.02, .08, D, M.wallDark, -W / 2 + .01, 0, 0);
}

function plant(x, z, s = 1, p = G) {
  const g = grp(x, z, 0, p);
  cyl(.2 * s, .16 * s, .42 * s, M.terra, 0, 0, 0, g);
  cyl(.03 * s, .04 * s, .5 * s, M.bark, 0, .4 * s, 0, g, 8);
  for (let i = 0; i < 7; i++) {
    const m = add(new T.Mesh(new T.IcosahedronGeometry((.16 + Math.random() * .1) * s, 1), i % 2 ? M.leaf : M.leaf2), g);
    m.position.set((Math.random() - .5) * .45 * s, (.85 + Math.random() * .45) * s, (Math.random() - .5) * .45 * s);
  }
  return g;
}
function olive(x, z, s = 1, p = G) {
  const g = grp(x, z, 0, p);
  box(.9 * s, .55 * s, .9 * s, M.concrete, 0, 0, 0, g, .04);
  const tr = cyl(.05 * s, .08 * s, 1.4 * s, M.bark, 0, .5 * s, 0, g, 8); tr.rotation.z = .12;
  for (let i = 0; i < 12; i++) {
    const m = add(new T.Mesh(new T.IcosahedronGeometry((.22 + Math.random() * .16) * s, 1), i % 3 ? M.leaf : M.leaf2), g);
    const a = Math.random() * 6.28, r = Math.random() * .55 * s; m.position.set(Math.cos(a) * r + .1, (1.75 + Math.random() * .6) * s, Math.sin(a) * r); m.scale.y = .8;
  }
}
function lamp(x, z, p = G) {
  const g = grp(x, z, 0, p);
  cyl(.16, .18, .03, M.steel, 0, 0, 0, g); cyl(.012, .012, 1.45, M.steel, 0, .03, 0, g, 8);
  const s = cyl(.14, .24, .3, M.shade, 0, 1.45, 0, g); s.castShadow = false;
  const L = new T.PointLight(0xffcf8f, 2.2, 4, 2); L.position.set(0, 1.5, 0); g.add(L);
}
function chair(x, z, ry, mat = M.oak, p = G) {
  const g = grp(x, z, ry, p);
  box(.44, .04, .42, mat, 0, .44, 0, g, .015);
  for (const [a, b] of [[-.19, -.18], [.19, -.18], [-.19, .18], [.19, .18]]) box(.03, .44, .03, mat, a, 0, b, g);
  box(.44, .36, .03, mat, 0, .5, -.2, g, .012);
}
function armchair(x, z, ry, p = G) {
  const g = grp(x, z, ry, p);
  box(.86, .38, .82, M.fabric, 0, .08, 0, g, .08); box(.86, .5, .18, M.fabric, 0, .4, -.32, g, .08);
  box(.14, .26, .82, M.fabric, -.36, .42, 0, g, .06); box(.14, .26, .82, M.fabric, .36, .42, 0, g, .06);
  box(.6, .12, .6, M.cushion, 0, .44, .05, g, .05);
  for (const [a, b] of [[-.35, -.33], [.35, -.33], [-.35, .33], [.35, .33]]) cyl(.02, .015, .08, M.walnut, a, 0, b, g, 8);
}
function sofa(x, z, ry, len = 2.6, p = G, mat = M.fabric, cush = M.cushion) {
  const g = grp(x, z, ry, p);
  box(len, .3, .95, mat, 0, .1, 0, g, .06);
  box(len, .45, .2, mat, 0, .38, -.38, g, .08);
  box(.18, .28, .95, mat, -len / 2 + .09, .38, 0, g, .07); box(.18, .28, .95, mat, len / 2 - .09, .38, 0, g, .07);
  const n = Math.round((len - .36) / .75), cw = (len - .36) / n;
  for (let i = 0; i < n; i++) box(cw - .03, .14, .66, cush, -len / 2 + .18 + cw * (i + .5), .4, .08, g, .06);
  for (let i = 0; i < n; i++) { const b = box(cw - .12, .34, .14, cush, -len / 2 + .18 + cw * (i + .5), .52, -.22, g, .06); b.rotation.x = -.18 }
  const pl = box(.36, .3, .1, M.accent, -len / 2 + .45, .55, -.12, g, .05); pl.rotation.set(-.2, .25, .1);
  for (const a of [-len / 2 + .12, len / 2 - .12]) for (const b of [-.4, .4]) cyl(.022, .016, .1, M.walnut, a, 0, b, g, 8);
  return g;
}

/* ---------- rooms ---------- */
function living() {
  const W = 6.4, D = 5, H = 3.2; shell(W, D, H, { win: [-.9, 2.9, 0, 2.75] });
  box(3.1, .015, 2.2, M.rug, .5, 0, .4);
  sofa(-W / 2 + .62, .3, Math.PI / 2, 2.7);
  const t = cyl(.55, .55, .05, M.walnut, .3, .38, .4); t.scale.z = .55; const tb = cyl(.42, .42, .36, M.walnut, .3, .02, .4); tb.scale.z = .5;
  box(.3, .04, .22, M.stone, .15, .43, .35); cyl(.07, .05, .14, M.white, .55, .43, .45);
  armchair(1.95, .9, -Math.PI / 2 - .35); armchair(1.85, -.55, -Math.PI / 2 + .3);
  lamp(-W / 2 + .45, -1.5);
  const sb = box(1.7, .62, .45, M.walnut, -2.15, .08, -D / 2 + .25, G, .02); for (const a of [-2.85, -1.45]) box(.04, .08, .3, M.steel, a, 0, -D / 2 + .25);
  box(.5, .3, .02, M.white, -2.1, 1.25, -D / 2 + .02).rotation.z = 0; cyl(.09, .06, .3, M.terra, -2.6, .7, -D / 2 + .25);
  box(1.4, .9, .03, M.accent, -W / 2 + .02, 1.45, .3).rotation.y = Math.PI / 2;
  box(.03, .82, 1.32, M.linen, -W / 2 + .05, 1.49, .3);
  plant(2.6, -1.9, 1.15); plant(-.4, -1.95, .8);
  return { W, D, H, target: [0, .8, 0] };
}
function kitchen() {
  const W = 6, D = 4.8, H = 3.2; shell(W, D, H, { win: [.9, 2.9, .9, 2.6] });
  const z = -D / 2 + .32;
  box(3.4, .86, .62, M.walnut, -1.2, .04, z); box(3.44, .04, .66, M.stone, -1.2, .9, z);
  box(.55, .02, .4, M.black, -1.9, .94, z); cyl(.012, .012, .35, M.steel, -.6, .94, z - .2, 8);
  box(.5, .02, .35, M.steel, -.6, .935, z + .02);
  box(3.4, .7, .36, M.walnut, -1.2, 1.55, -D / 2 + .18); box(3.4, .02, .36, M.steel, -1.2, 1.53, -D / 2 + .18);
  box(.75, 2.4, .66, M.walnut, -W / 2 + .38, 0, z); box(.02, 2.3, .02, M.steel, -W / 2 + .7, .05, z + .34);
  // island + stools
  box(2.2, .9, .95, M.walnut, -.6, 0, .35, G, .02); box(2.3, .05, 1.02, M.stone, -.6, .9, .35, G, .01);
  for (let i = 0; i < 3; i++) { const g = grp(-1.3 + i * .7, 1.15); cyl(.19, .19, .05, M.oak, 0, .7, 0, g); cyl(.02, .02, .7, M.steel, 0, 0, 0, g, 8); cyl(.18, .2, .02, M.steel, 0, 0, 0, g) }
  for (let i = 0; i < 3; i++) { cyl(.006, .006, 1.1, M.black, -1.3 + i * .7, H - 1.1, .35, G, 6); const s = cyl(.04, .16, .22, M.shade, -1.3 + i * .7, H - 1.32, .35); s.castShadow = false }
  const pl = new T.PointLight(0xffcf8f, 3, 5, 2); pl.position.set(-.6, H - 1.4, .35); G.add(pl);
  // dining by the window
  cyl(.55, .55, .04, M.oak, 1.9, .72, -.9); cyl(.05, .05, .7, M.steel, 1.9, .02, -.9, 8); cyl(.3, .3, .02, M.steel, 1.9, 0, -.9);
  chair(1.25, -.7, Math.PI / 2 + .3); chair(2.5, -.6, -Math.PI / 2 - .3); chair(1.9, -.2, Math.PI);
  cyl(.06, .05, .2, M.white, 1.9, .76, -.9); plant(2.65, .9, 1); box(1.4, .015, 1.3, M.rug2, 1.9, 0, -.8);
  return { W, D, H, target: [0, .9, 0] };
}
function bedroom() {
  const W = 5.6, D = 5, H = 3.2; shell(W, D, H, { win: [1.4, 2.8, 0, 2.75] });
  box(3, .015, 2.4, M.rug, -.6, 0, -.6);
  const zb = -D / 2 + .08;
  box(2.2, 1.15, .12, M.linen, -.6, .05, zb + .06, G, .05);
  box(1.9, .3, 2.15, M.walnut, -.6, .05, zb + 1.2, G, .03);
  box(1.8, .24, 2.0, M.white, -.6, .35, zb + 1.2, G, .08);
  box(1.84, .1, 1.35, M.cushion, -.6, .55, zb + 1.5, G, .05);
  box(1.85, .04, .55, M.accent, -.6, .62, zb + 1.95, G, .02);
  for (const a of [-1.05, -.15]) { const p = box(.68, .18, .38, M.white, a, .58, zb + .4, G, .08); p.rotation.x = -.35 }
  for (const a of [-1.05, -.15]) box(.6, .14, .3, M.linen, a, .6, zb + .62, G, .07);
  for (const a of [-2.05, .85]) { box(.5, .5, .42, M.walnut, a, 0, zb + .3, G, .02); cyl(.05, .07, .22, M.steel, a, .5, zb + .3, 12); const s = cyl(.1, .16, .2, M.shade, a, .72, zb + .3); s.castShadow = false; const L = new T.PointLight(0xffcf8f, 1.2, 3, 2); L.position.set(a, .9, zb + .35); G.add(L) }
  box(.62, 2.5, 2.4, M.oak, -W / 2 + .31, 0, 1.0, G, .01); for (const b of [.2, 1.0, 1.8]) box(.01, 2.4, .01, M.walnut, -W / 2 + .63, .05, b);
  armchair(2.1, .6, -Math.PI / 2 - .4); cyl(.25, .25, .03, M.walnut, 1.9, .5, 1.45); cyl(.03, .03, .5, M.steel, 1.9, 0, 1.45, 8);
  plant(2.45, -1.95, 1);
  return { W, D, H, target: [0, .8, 0] };
}
function terrace() {
  const W = 7, D = 5.4, H = 2.9; shell(W, D, H, { deck: true });
  // edge slab, glass balustrade
  box(W + .3, .25, D + .3, M.concrete, 0, -.31, 0);
  for (const [w, d, x, z] of [[W, .02, 0, -D / 2 + .05], [.02, D, -W / 2 + .05, 0], [W, .02, 0, D / 2 - .05]]) {
    const g = new T.Mesh(new T.BoxGeometry(w, 1, d), M.glass); g.position.set(x, .5, z); G.add(g);
    box(w ? Math.max(w, .04) : .04, .04, Math.max(d, .04), M.steel, x, 1.0, z);
  }
  // steel pergola
  for (const [x, z] of [[-W / 2 + .2, -D / 2 + .2], [W / 2 - .2, -D / 2 + .2], [-W / 2 + .2, D / 2 - .2], [W / 2 - .2, D / 2 - .2]]) box(.12, H, .12, M.steel, x, 0, z);
  box(W - .2, .16, .12, M.steel, 0, H, -D / 2 + .2); box(W - .2, .16, .12, M.steel, 0, H, D / 2 - .2);
  for (let i = 0; i < 14; i++) box(.06, .1, D - .3, M.steel, -W / 2 + .35 + i * (W - .7) / 13, H + .16, 0);
  // lounge
  sofa(-.6, -1.6, 0, 3.0, G, M.steel, M.linen);
  sofa(-2.6, .2, Math.PI / 2, 2.2, G, M.steel, M.linen);
  box(1.3, .32, .8, M.concrete, -.5, 0, -.2, G, .04);
  cyl(.35, .28, .28, M.concrete, 1.6, 0, .8); const fire = cyl(.26, .26, .04, M.bulb, 1.6, .26, .8); fire.castShadow = false;
  const fl = new T.PointLight(0xffa860, 2.5, 4, 2); fl.position.set(1.6, .6, .8); G.add(fl);
  chair(2.4, 1.6, -2.4, M.walnut); chair(.8, 1.8, 2.6, M.walnut);
  olive(2.7, -1.9, 1.1); olive(-2.9, 2.0, .9); plant(1.3, -2.1, .9);
  // string lights under the pergola
  for (let i = 0; i < 24; i++) { const t = i / 23, x = -W / 2 + .3 + t * (W - .6), y = H - .25 - Math.sin(t * Math.PI) * .35; const b = new T.Mesh(new T.SphereGeometry(.035, 8, 8), M.bulb); b.position.set(x, y, -.2); G.add(b) }
  return { W, D, H, target: [0, .7, 0] };
}
const BUILD = [living, kitchen, bedroom, terrace];

/* ---------- viewer UI ---------- */
let ui, renderer, scene, camera, controls, raf, cur = 0, cb = {}, rot = 1, idle = 0, sun;
const CSS = `
.v3d{position:fixed;inset:0;z-index:400;display:flex;align-items:center;justify-content:center;background:#0c0b0aa6;opacity:0;transition:opacity .4s}
.v3d.on{opacity:1}
.v3d .box{position:relative;width:min(1180px,94vw);height:min(760px,88vh);border-radius:24px;overflow:hidden;background:#eeeae3;transform:translateY(24px) scale(.97);transition:transform .6s cubic-bezier(.22,.8,.26,1)}
.v3d.on .box{transform:none}
.v3d canvas{display:block;width:100%;height:100%;cursor:grab;touch-action:none}
.v3d canvas:active{cursor:grabbing}
.v3d .top{position:absolute;left:24px;right:24px;top:20px;display:flex;justify-content:space-between;align-items:flex-start;pointer-events:none}
.v3d .ttl p{font:500 14px/1.3 var(--in);color:#00000080}
.v3d .ttl h3{font:500 28px/1.15 var(--pj);letter-spacing:-.03em;color:#090909;margin-top:4px}
.v3d .ttl h3 i{font-family:'Ed',serif;font-weight:400}
.v3d .x{pointer-events:auto;width:44px;height:44px;border-radius:12px;background:#fff;display:flex;align-items:center;justify-content:center;font-size:22px;line-height:1;color:#090909;box-shadow:0 8px 24px #0000001f;transition:transform .3s}
.v3d .x:hover{transform:rotate(90deg)}
.v3d .bot{position:absolute;left:0;right:0;bottom:20px;display:flex;flex-direction:column;align-items:center;gap:10px;pointer-events:none}
.v3d .tabs3{pointer-events:auto;display:flex;gap:4px;padding:4px;border-radius:12px;background:#ffffffd9;box-shadow:0 8px 24px #0000001a}
.v3d .tabs3 button{padding:10px 16px;border-radius:8px;font:500 14px/1 var(--in);color:#090909b3;white-space:nowrap;transition:background .3s,color .3s}
.v3d .tabs3 button[aria-selected=true]{background:#090909;color:#fff}
.v3d .hint{font:500 12px/1 var(--in);color:#0000007a}
.v3d .ld{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font:500 14px var(--in);color:#00000080;transition:opacity .4s;pointer-events:none}
@media (max-width:640px){.v3d .box{width:100vw;height:100%;border-radius:0}.v3d .ttl h3{font-size:22px}.v3d .tabs3{max-width:calc(100vw - 24px);overflow-x:auto}.v3d .tabs3 button{padding:9px 9px;font-size:12px}}
@media (prefers-reduced-motion:reduce){.v3d,.v3d .box{transition:none}}`;

function buildUI() {
  const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
  ui = document.createElement('div'); ui.className = 'v3d'; ui.setAttribute('role', 'dialog'); ui.setAttribute('aria-modal', 'true'); ui.setAttribute('aria-label', 'Apartment 2B 3D model');
  ui.innerHTML = `<div class="box"><div class="ld">Loading 3D model…</div>
    <div class="top"><div class="ttl"><p>Apartment 2B · Canyon Ridge</p><h3></h3></div><button class="x" aria-label="Close 3D view">×</button></div>
    <div class="bot"><div class="tabs3" role="tablist">${ROOMS.map((r, i) => `<button role="tab" aria-selected="false" data-i="${i}">${r}</button>`).join('')}</div>
    <p class="hint">Drag to rotate · Scroll or pinch to zoom</p></div></div>`;
  document.body.appendChild(ui);
  ui.addEventListener('click', e => { if (e.target === ui) close() });
  ui.querySelector('.x').addEventListener('click', close);
  ui.querySelectorAll('.tabs3 button').forEach(b => b.addEventListener('click', () => { show(+b.dataset.i); cb.onChange && cb.onChange(+b.dataset.i) }));
  addEventListener('keydown', e => { if (e.key === 'Escape' && ui.classList.contains('on')) close() });

  const box_ = ui.querySelector('.box');
  renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: false });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = T.SRGBColorSpace; renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
  box_.prepend(renderer.domElement);
  scene = new T.Scene();
  camera = new T.PerspectiveCamera(38, 1, .1, 100);
  scene.add(new T.HemisphereLight(0xfff4e6, 0xb8a48c, 1.25));
  sun = new T.DirectionalLight(0xffe2bd, 2.6); sun.position.set(4, 7, -5); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: .5, far: 25 }); sun.shadow.bias = -.0004; sun.shadow.radius = 4;
  scene.add(sun);
  const fill = new T.DirectionalLight(0xffffff, .55); fill.position.set(6, 4, 6); scene.add(fill);
  controls = new OrbitControls(camera, renderer.domElement);
  Object.assign(controls, { enableDamping: true, dampingFactor: .07, enablePan: false, minDistance: 4.5, maxDistance: 22, minPolarAngle: .35, maxPolarAngle: 1.32, minAzimuthAngle: -.1, maxAzimuthAngle: 1.65, rotateSpeed: .7 });
  controls.addEventListener('start', () => { idle = performance.now() + 4000 });
  new ResizeObserver(size).observe(box_);
  mats();
}
function size() { const b = ui.querySelector('.box'), w = b.clientWidth, h = b.clientHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = w < 640 ? 50 : 38; camera.updateProjectionMatrix() }

function clear() { if (!G) return; scene.remove(G); G.traverse(o => { if (o.geometry) o.geometry.dispose() }) }
function show(i) {
  cur = i; clear(); G = new T.Group(); scene.add(G);
  const r = BUILD[i](); scene.background = new T.Color(BG[i]);
  ui.querySelector('h3').innerHTML = ROOMS[i] + ' <i>in 3D</i>';
  ui.querySelectorAll('.tabs3 button').forEach((b, j) => b.setAttribute('aria-selected', j === i ? 'true' : 'false'));
  controls.target.set(...r.target);
  const d = Math.max(r.W, r.D) * 1.45 * (camera.aspect < 1 ? 1.75 : 1); camera.position.set(r.target[0] + d * .72, 4.2, r.target[2] + d * .78);
  // a short dolly-in on every room change
  const from = camera.position.clone().multiplyScalar(1.18), to = camera.position.clone(), t0 = performance.now();
  camera.position.copy(from);
  (function fly(t) { const k = Math.min(1, (t - t0) / 1100), e = 1 - Math.pow(1 - k, 3); camera.position.lerpVectors(from, to, e); if (k < 1 && ui.classList.contains('on')) requestAnimationFrame(fly) })(t0);
  idle = performance.now() + 1200;
}
function loop(t) {
  raf = requestAnimationFrame(loop);
  // slow ping-pong orbit while the user is not dragging
  if (t > idle && !matchMedia('(prefers-reduced-motion:reduce)').matches) {
    const a = controls.getAzimuthalAngle(); if (a > 1.45) rot = -1; if (a < .1) rot = 1;
    controls.autoRotate = true; controls.autoRotateSpeed = .45 * rot;
  } else controls.autoRotate = false;
  controls.update(); renderer.render(scene, camera);
}
export function open(i, callbacks = {}) {
  cb = callbacks; if (!ui) buildUI();
  ui.style.display = 'flex'; size(); show(i); ui.querySelector('.ld').style.opacity = 0;
  requestAnimationFrame(() => ui.classList.add('on'));
  cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
  setTimeout(() => ui.querySelector('.x').focus({ preventScroll: true }), 50);
}
export function close() {
  if (!ui) return; ui.classList.remove('on'); cancelAnimationFrame(raf);
  setTimeout(() => { if (!ui.classList.contains('on')) ui.style.display = 'none' }, 420);
  cb.onClose && cb.onClose();
}
