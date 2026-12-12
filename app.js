"use strict";
/* 閃電蕃茄鐘：養馬收集 — standalone static version.
   Progress is saved in localStorage on this device only.
   No personal data is bundled; parent contacts default to empty. */

const HORSES = [
  { id:"lightning", name:"閃電", coat:"#b5763a", mane:"#5d3a1a", marking:"#fff3e0", req:0 },
  { id:"cloud", name:"小白雲", coat:"#f2ede4", mane:"#cbbfa8", marking:"#ffffff", req:2 },
  { id:"cocoa", name:"可可", coat:"#6f4a2f", mane:"#33200f", marking:"#a97c50", req:5 },
  { id:"flower", name:"花花", coat:"#e8c39a", mane:"#a85f2a", marking:"#ffffff", req:10 },
  { id:"storm", name:"黑旋風", coat:"#3a3a42", mane:"#15151a", marking:"#8a8a96", req:18 },
  { id:"prince", name:"金鬃王子", coat:"#d9a44a", mane:"#f6d67c", marking:"#fff6dd", req:30 },
  { id:"rainbow", name:"傳說的彩虹小馬", coat:"#f6e7f4", mane:"#e56aa0", marking:"#b388e6", req:50 },
];
const EQUIPMENT = [
  { id:"strawhat", name:"草帽", slot:"hat", price:3, emoji:"👒" },
  { id:"wreath", name:"花圈", slot:"hat", price:5, emoji:"🌸" },
  { id:"crown", name:"皇冠", slot:"hat", price:15, emoji:"👑" },
  { id:"bow", name:"紅蝴蝶結", slot:"accessory", price:4, emoji:"🎀" },
  { id:"bell", name:"金鈴鐺", slot:"accessory", price:6, emoji:"🔔" },
  { id:"sunglasses", name:"墨鏡", slot:"accessory", price:7, emoji:"🕶️" },
  { id:"bluesaddle", name:"藍馬鞍", slot:"saddle", price:8, emoji:"🟦" },
  { id:"goldsaddle", name:"金馬鞍", slot:"saddle", price:20, emoji:"🟨" },
  { id:"redcape", name:"紅披風", slot:"cape", price:12, emoji:"🧣" },
  { id:"starcape", name:"星星披風", slot:"cape", price:25, emoji:"⭐" },
];
const HURDLES = [0.25, 0.5, 0.75]; // arena fence positions (progress)
const KEY = "horsePomodoroCollectionV1";

const defaultState = () => ({
  carrots:0, roundsTotal:0, roundsToday:0, today:new Date().toDateString(),
  ownedHorses:["lightning"], currentHorse:"lightning", names:{},
  ownedEquip:[], equipped:{},
  settings:{ focusMin:10, breakMin:3, sound:true, scene:"pasture",
             notify:true, dad:"", mom:"", pinHash:"" },
});
let S = load();
function load(){
  try{
    const raw = localStorage.getItem(KEY);
    if(!raw) return defaultState();
    const s = Object.assign(defaultState(), JSON.parse(raw));
    s.settings = Object.assign(defaultState().settings, s.settings||{});
    if(s.today !== new Date().toDateString()){ s.today = new Date().toDateString(); s.roundsToday = 0; }
    return s;
  }catch(e){ return defaultState(); }
}
function save(){ try{ localStorage.setItem(KEY, JSON.stringify(S)); }catch(e){} }
const $ = id => document.getElementById(id);
const horseById = id => HORSES.find(h=>h.id===id) || HORSES[0];
const displayName = h => (S.names[h.id] || h.name);

/* ---------- detailed horse SVG (side profile, articulated gallop) ----------
   The horse is drawn once per horse/equipment change; each animation frame only
   updates joint transforms and mane/tail strands (see poseHorseEl). */
let HORSE_UID = 0;
const HORSE_GROUND = 188;
const HORSE_CYCLE_MS = 560;                       // one gallop stride
const HL = {                                      // leg pivots and segment lengths
  fh: { x:105, y:97,  L:[45,32,11], fore:false },
  ff: { x:205, y:102, L:[41,31,11], fore:true  },
  nh: { x:115, y:99,  L:[45,32,11], fore:false },
  nf: { x:216, y:104, L:[41,31,11], fore:true  },
};
const HSTAND = { nf:[-3,0,-22,1], ff:[5,0,-22,1], nh:[24,-24,-20,1], fh:[17,-17,-20,1] };
const HOFFS  = { fh:0.00, nh:0.10, ff:0.28, nf:0.38 };   // transverse gallop footfalls
// [time, upper, middle, lower, on-ground weight]
const HFORE = [
  [0.00,-30,  2,-12,1],[0.12, -2,  0,-50,1],[0.26, 28,  6, -4,1],
  [0.36, 30, 55, 40,0],[0.52,  6, 98, 46,0],[0.70,-32, 96, 22,0],[0.86,-50, 24, -6,0],
];
const HHIND = [
  [0.00, -8,-14,-15,1],[0.12, 14,-24,-50,1],[0.26, 48,-14, 16,1],
  [0.36, 52,-42, 36,0],[0.52, 20,-92, 42,0],[0.70,-14,-76, 16,0],[0.86,-26,-30,-10,0],
];
const HJUMP_F = [-58,128,38,0], HJUMP_H = [56,-24,22,0];
const RAINBOW = ["#ff6b6b","#ffa94d","#ffd43b","#69db7c","#4dabf7","#9775fa","#f783ac"];

const f1 = v => (Math.round(v * 10) / 10).toString();
function catmull(p0,p1,p2,p3,u){
  const u2=u*u, u3=u2*u;
  return 0.5*((2*p1)+(-p0+p2)*u+(2*p0-5*p1+4*p2-p3)*u2+(-p0+3*p1-3*p2+p3)*u3);
}
function sampleGait(tab, t){
  t = ((t % 1) + 1) % 1;
  const n = tab.length;
  let i = 0;
  for(let k=0;k<n;k++) if(tab[k][0] <= t) i = k;
  const k0 = tab[(i-1+n)%n], k1 = tab[i], k2 = tab[(i+1)%n], k3 = tab[(i+2)%n];
  const t2 = i+1 < n ? k2[0] : 1 + k2[0];
  const u = (t - k1[0]) / (t2 - k1[0]);
  return [1,2,3,4].map(j => catmull(k0[j],k1[j],k2[j],k3[j],u));
}
function mix(a, b, k){
  const p = parseInt(a.slice(1),16), q = parseInt(b.slice(1),16);
  return "#" + [16,8,0].map(s => Math.round(((p>>s)&255)*(1-k) + ((q>>s)&255)*k).toString(16).padStart(2,"0")).join("");
}
function rot(x, y, deg){ const a = deg*Math.PI/180, c = Math.cos(a), s = Math.sin(a); return [x*c - y*s, x*s + y*c]; }

/* tapered hair strand: root (x0,y0), tip offset (dx,dy), half-width w, two bends */
function strandD(x0,y0,dx,dy,w,b1,b2){
  const len = Math.hypot(dx,dy) || 1, nx = -dy/len, ny = dx/len;
  const c1x = x0+dx*.33+nx*b1, c1y = y0+dy*.33+ny*b1, c2x = x0+dx*.68+nx*b2, c2y = y0+dy*.68+ny*b2;
  const tx = x0+dx, ty = y0+dy;
  return `M${f1(x0+nx*w)} ${f1(y0+ny*w)}C${f1(c1x+nx*w*.8)} ${f1(c1y+ny*w*.8)} ${f1(c2x+nx*w*.4)} ${f1(c2y+ny*w*.4)} ${f1(tx)} ${f1(ty)}`+
         `C${f1(c2x-nx*w*.4)} ${f1(c2y-ny*w*.4)} ${f1(c1x-nx*w*.8)} ${f1(c1y-ny*w*.8)} ${f1(x0-nx*w)} ${f1(y0-ny*w)}Z`;
}
function bez(p, t){ const m = 1-t; return [0,1].map(j => m*m*m*p[0][j] + 3*m*m*t*p[1][j] + 3*m*t*t*p[2][j] + t*t*t*p[3][j]); }
const CREST = [[199,63],[212,40],[234,17],[258,7]];
const MANE_N = 16, TAIL_N = 9;

/* pose: t = stride phase 0..1, run = 0 (standing) .. 1 (galloping), jump 0..1, time in s */
function horsePose(t, run, jump, time){
  const ground = 1 - jump;
  const pitch = run * ground * Math.sin(2*Math.PI*t + 1.3) * 2.4;
  const P = { legs:{}, mane:[], maneHi:[], tail:[], tailHi:[], forelock:"" };
  let maxY = -1e9;
  for(const k in HL){
    const L = HL[k], st = HSTAND[k];
    const g = sampleGait(L.fore ? HFORE : HHIND, t - HOFFS[k]);
    const jp = L.fore ? HJUMP_F : HJUMP_H;
    const a = [0,1,2,3].map(j => { const v = st[j] + (g[j]-st[j])*run; return v + (jp[j]-v)*jump; });
    const w = Math.max(0, Math.min(1, a[3]));
    const sum = a[0]+a[1]+a[2];
    const hoof = -(sum + pitch) * (0.3 + 0.7*w);
    const ang = [a[0], a[1], a[2], hoof];
    // forward kinematics to find the lowest point of the hoof
    let x = L.x, y = L.y, acc = 0;
    for(let s=0;s<3;s++){ acc += ang[s]; const d = rot(0, L.L[s], acc); x += d[0]; y += d[1]; }
    acc += ang[3];
    for(const c of [[-5.6,7],[6.6,7]]){
      const d = rot(c[0], c[1], acc);
      const p = rot(x + d[0] - 160, y + d[1] - 100, pitch);
      maxY = Math.max(maxY, p[1] + 100);
    }
    P.legs[k] = [
      `translate(${L.x} ${L.y}) rotate(${f1(ang[0])})`,
      `translate(0 ${L.L[0]}) rotate(${f1(ang[1])})`,
      `translate(0 ${L.L[1]}) rotate(${f1(ang[2])})`,
      `translate(0 ${L.L[2]}) rotate(${f1(ang[3])})`,
    ];
  }
  const tt = ((t % 1) + 1) % 1;
  const lift = (tt > 0.68 ? Math.sin(Math.PI*(tt-0.68)/0.32) * 9 : 0) * run * ground;
  if(horsePose.standY === undefined){ horsePose.standY = 0; horsePose.standY = HORSE_GROUND - horsePose(0,0,0,0).maxY; }
  const dy = Math.min(HORSE_GROUND - maxY, horsePose.standY + 3) * ground - lift;
  P.maxY = maxY;
  P.root = `translate(0 ${f1(dy)}) rotate(${f1(pitch)} 160 100)`;
  P.neck = `rotate(${f1(run*ground*Math.sin(2*Math.PI*t + 2.4)*4 - jump*7)} 220 80)`;
  P.shadow = `translate(160 ${HORSE_GROUND+2}) scale(${f1(1 - jump*0.45)} 1)`;
  P.shadowOp = f1(0.28 * (1 - jump*0.6));
  // mane: flows back while running, hangs down while standing
  const wv = time * (2 + run*7);
  const maneStrand = (i, k, wScale) => {
    const [x0,y0] = bez(CREST, 0.02 + i*0.06);
    const v = (i*7) % 5;                                   // length variety
    const sx = -6 - v*0.8, sy = 17 + v*2.2 - i*0.45;
    const rx = -26 - v*4 + i*0.7, ry = 2 + (i%3)*3 - i*0.35;
    const dx = sx + (rx - sx)*run, dy2 = sy + (ry - sy)*run;
    const amp = 1 + run*3;
    return strandD(x0+1, y0+3, dx, dy2, (4.8 - i*0.14)*wScale,
      Math.sin(wv + i*0.8 + k)*amp + run*3, Math.sin(wv + i*0.8 + k + 1.6)*amp*1.5);
  };
  for(let i=0;i<MANE_N;i++) P.mane.push(maneStrand(i, 0, 1));
  for(let i=1;i<MANE_N;i+=2) P.maneHi.push(maneStrand(i, 0.3, 0.28));
  P.forelock = strandD(255, 15, 12 - run*5, 12 - run*4, 4, Math.sin(wv)*1.2 - 1, Math.sin(wv+1)*1.8);
  // tail: streams behind while galloping, hangs while standing
  const tailStrand = (i, k, wScale) => {
    const sx = -10 + i*1.8, sy = 62 + (i%3)*4;
    const rx = -64 + i*2.2 - (i%2)*7, ry = -16 + i*6.5;
    const dx = sx + (rx - sx)*run, dy2 = sy + (ry - sy)*run;
    const amp = 1.5 + run*4;
    return strandD(93, 66 + i*0.9, dx, dy2, (8 - i*0.55)*wScale,
      Math.sin(wv*0.9 + i*0.7 + k)*amp*0.8 - run*7 - (1-run)*4, Math.sin(wv*0.9 + i*0.7 + k + 1.8)*amp*1.6);
  };
  for(let i=0;i<TAIL_N;i++) P.tail.push(tailStrand(i, 0, 1));
  for(let i=1;i<TAIL_N;i+=3) P.tailHi.push(tailStrand(i, 0.25, 0.3));
  return P;
}

function legParts(k, near, c, sock){
  const fore = HL[k].fore;
  const fill = near ? `url(#${c.uid}l)` : c.far;
  const low  = near ? c.low : c.farLow;
  const line = near ? `fill="none" stroke="${c.line}" stroke-width="1.1" stroke-linecap="round" stroke-opacity=".75"` : "";
  const sockFill = sock ? c.sock : low;
  const upper = fore
    ? `<path d="M-11 -18C-12 4-7.5 24-4.4 38L4.4 38C6 24 9 6 10 -18Z" fill="${fill}"/>` +
      (near ? `<path d="M-11.4 0C-10 14-7 28-4.4 38M4.4 38C5.8 26 8 12 9.4 0" ${line}/>` : "")
    : `<path d="M-16 -22C-19 4-9.5 26-5.2 42L4.6 42C7.5 30 13.5 8 13 -20Z" fill="${fill}"/>` +
      (near ? `<path d="M-16.4 -2C-15 14-9 30-5.2 42M4.6 42C6.8 32 10.5 18 12 4" ${line}/>` +
              `<path d="M-6 6C-3 16-1 26 0 34" fill="none" stroke="${c.line}" stroke-opacity=".18" stroke-width="1.2"/>` : "");
  const joint = fore
    ? `<ellipse cx=".4" cy="0" rx="5.4" ry="6.2" fill="${low}"/>`
    : `<path d="M-4.6 -7C-10.5 -6-10 4-4.2 7L3 5 4 -6Z" fill="${low}"/>`;
  const mid = `${joint}<path d="M-4.2 -1L-3.5 ${HL[k].L[1]}L3.5 ${HL[k].L[1]}L4.4 -1Z" fill="${low}"/>` +
    (near ? (fore
      ? `<path d="M-4.9 -4C-5.8 1-4.2 5-3.7 9L-3.5 ${HL[k].L[1]}M3.5 ${HL[k].L[1]}L4.2 6C5.8 3 5.9-1 4.9-5" ${line}/>`
      : `<path d="M-9 -3C-9.6 2-7 5-4 7L-3.5 ${HL[k].L[1]}M3.5 ${HL[k].L[1]}L4.2 -4" ${line}/>`) : "");
  const lower = `<circle r="4.6" fill="${sockFill}"/><path d="M-3.8 0L-2.9 11L3.3 11L4.4 0Z" fill="${sockFill}"/>` +
    (near ? `<path d="M-4.5 -1C-4.4 4-3.4 7-2.9 11M3.3 11L4.6 2" ${line}/>` : "");
  const hoof = `<path d="M-4 -1.2L-5.6 7L6.6 7L4.5 -1.2Z" fill="${near ? c.hoof : c.hoofFar}"/>` +
    (near ? `<path d="M-3.2 1.2L5 1.2" stroke="#fff" stroke-opacity=".18" stroke-width="1.2"/>` : "");
  return [upper, mid, lower, hoof];
}
function legSVG(k, P, near, c, sock){
  const tr = P.legs[k], p = legParts(k, near, c, sock);
  return `<g data-leg="${k}0" transform="${tr[0]}">${p[0]}<g data-leg="${k}1" transform="${tr[1]}">${p[1]}` +
    `<g data-leg="${k}2" transform="${tr[2]}">${p[2]}<g data-leg="${k}3" transform="${tr[3]}">${p[3]}</g></g></g></g>`;
}

function horseColors(h){
  const uid = "hz" + (++HORSE_UID);
  return {
    uid, coat:h.coat, light:shade(h.coat, 22), dark:shade(h.coat, -24),
    low:shade(h.coat, -12), far:shade(h.coat, -34), farLow:shade(h.coat, -44),
    line:shade(h.coat, -70), mark:h.marking, sock:mix(h.marking, h.coat, 0.22), mane:h.mane,
    maneDark:shade(h.mane, -22), maneMid:shade(h.mane, 14), maneLight:shade(h.mane, 48),
    hoof:"#3a2a1d", hoofFar:"#2a1d13",
  };
}

function horseSVG(h, opts){
  opts = opts || {};
  const eq = opts.equipped || {};
  const c = horseColors(h), u = c.uid;
  const P = horsePose(opts.t || 0, opts.run || 0, opts.jump || 0, opts.time || 0);
  const rainbow = h.id === "rainbow";
  const hairCol = (i, off) => rainbow ? RAINBOW[(i + off) % RAINBOW.length] : [c.maneDark, c.mane, c.maneMid][i % 3];
  const mane = P.mane.map((d,i) => `<path data-mane="${i}" d="${d}" fill="${hairCol(i,0)}"/>`).join("") +
    P.maneHi.map((d,i) => `<path data-manehi="${i}" d="${d}" fill="${rainbow ? "#fff" : c.maneLight}" opacity=".45"/>`).join("");
  const tail = P.tail.map((d,i) => `<path data-tail="${i}" d="${d}" fill="${hairCol(i,2)}"/>`).join("") +
    P.tailHi.map((d,i) => `<path data-tailhi="${i}" d="${d}" fill="${rainbow ? "#fff" : c.maneLight}" opacity=".4"/>`).join("");
  const line = (d, op, w) => `<path d="${d}" fill="none" stroke="${c.line}" stroke-opacity="${op}" stroke-width="${w || 1.1}" stroke-linecap="round"/>`;

  let back = "", head = "", neckEq = "";
  if(eq.cape){
    const star = eq.cape === "starcape";
    back += `<path d="M199 62C168 52 132.8 56 109.4 72C100.1 86 104.8 100 114.1 106C136 100 166 98 196 94Z" fill="${star?"#5b4a8a":"#d64541"}"/>` +
      `<path d="M114.1 106C136 100 166 98 196 94" fill="none" stroke="#0003" stroke-width="2"/>` +
      `<path d="M126.6 70C142.2 66 166 64 190 66" fill="none" stroke="#fff3" stroke-width="3" stroke-linecap="round"/>` +
      (star ? `<text x="130" y="90" font-size="16">⭐</text><text x="164" y="84" font-size="11">✨</text>` : "");
  }
  if(eq.saddle){
    const s = eq.saddle === "goldsaddle" ? "#f2c94c" : "#4a90d9";
    back += `<path d="M146 70C160 64 180 63 194 67L195 91C178 96 160 96 146 91Z" fill="${s}" stroke="#fff8" stroke-width="2"/>` +
      `<path d="M185 70L188 118" stroke="#6b4a2c" stroke-width="4.5"/>` +
      `<path d="M153 71C160 58 176 56 189 65C177 70 165 72 153 71Z" fill="${shade(s,-45)}"/>` +
      `<path d="M171 72L170 102" stroke="#6b4a2c" stroke-width="2.4"/><rect x="164" y="101" width="13" height="5" rx="2" fill="#c9c9c9" stroke="#777"/>`;
  }
  if(eq.hat === "strawhat") head += `<g transform="translate(255 2) rotate(-12)"><ellipse rx="27" ry="6.5" fill="#e3c376"/><path d="M-14 0C-13 -16 13 -16 14 0Z" fill="#f1d995"/><path d="M-13.5 -3H13.5" stroke="#d64541" stroke-width="3"/></g>`;
  if(eq.hat === "wreath") head += `<text x="236" y="12" font-size="20">🌸🌼</text>`;
  if(eq.hat === "crown") head += `<path d="M245 4L249 -14L257 -3L264 -16L269 4Z" fill="#ffd93d" stroke="#d9a400" stroke-width="1.2"/><circle cx="257" cy="-1" r="2" fill="#e5484d"/>`;
  if(eq.accessory === "bow") neckEq += `<text x="232" y="30" font-size="18">🎀</text>`;
  if(eq.accessory === "bell") neckEq += `<path d="M230 64C236 72 240 78 245 82" fill="none" stroke="#c0392b" stroke-width="3.5"/><circle cx="242" cy="85" r="7" fill="#ffd93d" stroke="#d9a400" stroke-width="1.2"/><circle cx="242" cy="88" r="2" fill="#8a6a00"/>`;
  if(eq.accessory === "sunglasses") head += `<g fill="#1e1e24"><path d="M258 23H275C276 30 272 34 266.5 34C261 34 258 30 258 23Z"/><path d="M252 24H259" stroke="#1e1e24" stroke-width="2"/></g><path d="M261 26L266 26" stroke="#fff6" stroke-width="1.5"/>`;

  return `<svg viewBox="0 -34 306 228" role="img" aria-label="${displayName(h)}">
  <defs>
    <linearGradient id="${u}b" gradientUnits="userSpaceOnUse" x1="0" y1="-14" x2="0" y2="130">
      <stop offset="0" stop-color="${c.light}"/><stop offset=".7" stop-color="${c.coat}"/>
      <stop offset=".86" stop-color="${c.coat}"/><stop offset="1" stop-color="${c.dark}"/></linearGradient>
    <linearGradient id="${u}l" gradientUnits="userSpaceOnUse" x1="0" y1="-20" x2="0" y2="44">
      <stop offset="0" stop-color="${c.coat}" stop-opacity="0"/><stop offset=".3" stop-color="${c.coat}"/>
      <stop offset="1" stop-color="${c.low}"/></linearGradient>
    <radialGradient id="${u}h"><stop offset="0" stop-color="#fff" stop-opacity=".34"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
    <radialGradient id="${u}s"><stop offset="0" stop-color="#000" stop-opacity=".2"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
  </defs>
  <ellipse data-p="shadow" transform="${P.shadow}" rx="78" ry="6" fill="#3a2a1a" opacity="${P.shadowOp}"/>
  <g data-p="root" transform="${P.root}">
    ${legSVG("fh", P, false, c, true)}
    ${legSVG("ff", P, false, c, false)}
    <g>${tail}</g>
    <path d="M196 61C178 70 150 72 132.8 68C120.4 64 110.2 56 99.3 61C89.2 66 82.1 80 85.3 96C87.6 109 97 117 110.2 117C128.2 121 150 128 178 122C196 120 210 118 222 111C236 103 245 91 241 78C237 65 219 55 196 61Z" fill="url(#${u}b)" stroke="${c.line}" stroke-opacity=".6" stroke-width="1.1"/>
    <ellipse cx="150" cy="121" rx="42" ry="8" fill="url(#${u}s)"/>
    ${legSVG("nh", P, true, c, false)}
    <ellipse cx="108" cy="80" rx="24" ry="20" fill="url(#${u}h)"/>
    <ellipse cx="224" cy="90" rx="18" ry="16" fill="url(#${u}h)"/>
    <g fill="none" stroke="${c.line}" stroke-linecap="round">
      <path d="M204 66C210 80 216 94 214 108" stroke-opacity=".2" stroke-width="1.3"/>
      <path d="M125 80C121.1 92 120.4 104 123.5 114" stroke-opacity=".15" stroke-width="1.2"/>
      <path d="M111 64C105.5 72 104 84 108.7 94" stroke-opacity=".18" stroke-width="1.3"/>
      <path d="M150 98C164 94 180 94 194 98M154 106C168 103 182 103 194 106" stroke-opacity=".08" stroke-width="1.4"/>
    </g>
    ${back}
    <g data-p="neck" transform="${P.neck}">
      <path d="M199 64C212 42 234 18 258 7L269 22C259 38 250 58 241 84C228 87 212 79 199 64Z" fill="url(#${u}b)"/>
      ${line("M199 64C212 42 234 18 258 7M268 23C259 39 250 58 241 84", .6)}
      ${line("M243 78C247 64 253 52 259 42", .16, 1.4)}
      <path d="M198 64C211 41 233 17 258 6L263 12C240 23 221 44 207 68Z" fill="${rainbow ? RAINBOW[0] : c.maneDark}"/>
      ${line("M214 60C224 48 236 36 250 26", .1, 3)}
      <g transform="translate(8 -10)">
        <path d="M249.5 17C246.5 11 246.5 4 248.5 -2C253 2 255.5 8 255.5 15Z" fill="${c.dark}"/>
      </g>
      ${mane}
      <g transform="translate(8 -10)">
        <path d="M248 20C254 12 264 12 270 18C278 28 285 39 291 49C295 55 293 63 286 64.5C281 65.5 277 63 274 60C270 56 263 52 257 47C250 41 246 31 248 20Z" fill="url(#${u}b)"/>
        ${line("M248 20C254 12 264 12 270 18C278 28 285 39 291 49C295 55 293 63 286 64.5C281 65.5 277 63 274 60C270 56 263 52 257 47", .65)}
        <path d="M265 17C271 23 279 35 287 48L284 51C276 39 268 27 262 19Z" fill="${c.mark}" opacity=".92"/>
        <ellipse cx="286.5" cy="57.5" rx="7" ry="5.5" fill="${c.dark}" opacity=".35"/>
        ${line("M257 47C252 39 254 31 262 31C270 32 271 42 267 48", .2, 1.2)}
        <ellipse cx="262" cy="38" rx="7" ry="6" fill="url(#${u}h)"/>
        ${line("M283.5 52C285.5 50 289.5 51 289.5 54C288.5 56 285.5 56 284.5 55", .8, 1.4)}
        ${line("M285.5 61C282.5 61.5 279.5 61 277.5 59.5", .55, 1)}
        <ellipse cx="266" cy="28" rx="4.3" ry="3.8" fill="#1d1309"/>
        <circle cx="267.4" cy="26.6" r="1.4" fill="#fff"/><circle cx="264.8" cy="29.6" r=".6" fill="#fff" opacity=".7"/>
        ${line("M261.2 26.4C263.5 23.4 268 23 271 25.8", .8)}
        ${line("M262 25L260.4 23.2M264.4 23.8L263.6 21.6", .7, .9)}
        <path d="M253 18C250 12 250 4 252.5 -2.5C257 2 259.5 9 259 16Z" fill="${c.coat}" stroke="${c.line}" stroke-opacity=".55" stroke-width="1"/>
        <path d="M253.8 13C252.6 8 253 3.5 254 0C256.2 3.5 257.4 8 257.2 12Z" fill="${c.dark}" opacity=".5"/>
        <path data-p="forelock" d="${P.forelock}" fill="${rainbow ? RAINBOW[4] : c.mane}"/>
        ${head}
      </g>
      ${neckEq}
    </g>
    ${legSVG("nf", P, true, c, true)}
  </g>
</svg>`;
}

/* update an already-drawn horse to a new pose without rebuilding it */
function poseHorseEl(svg, t, run, jump, time){
  if(!svg) return;
  let m = svg._hz;
  if(!m){
    m = svg._hz = { leg:{}, mane:[], tail:[] };
    svg.querySelectorAll("[data-leg]").forEach(el => m.leg[el.dataset.leg] = el);
    svg.querySelectorAll("[data-mane]").forEach(el => m.mane[+el.dataset.mane] = el);
    svg.querySelectorAll("[data-tail]").forEach(el => m.tail[+el.dataset.tail] = el);
    m.maneHi = [...svg.querySelectorAll("[data-manehi]")]; m.tailHi = [...svg.querySelectorAll("[data-tailhi]")];
    ["root","neck","shadow","forelock"].forEach(k => m[k] = svg.querySelector(`[data-p="${k}"]`));
  }
  const P = horsePose(t, run, jump, time);
  for(const k in P.legs) P.legs[k].forEach((tr,i) => m.leg[k+i] && m.leg[k+i].setAttribute("transform", tr));
  P.mane.forEach((d,i) => m.mane[i] && m.mane[i].setAttribute("d", d));
  P.tail.forEach((d,i) => m.tail[i] && m.tail[i].setAttribute("d", d));
  P.maneHi.forEach((d,i) => m.maneHi[i] && m.maneHi[i].setAttribute("d", d));
  P.tailHi.forEach((d,i) => m.tailHi[i] && m.tailHi[i].setAttribute("d", d));
  m.root.setAttribute("transform", P.root);
  m.neck.setAttribute("transform", P.neck);
  m.shadow.setAttribute("transform", P.shadow);
  m.shadow.setAttribute("opacity", P.shadowOp);
  m.forelock.setAttribute("d", P.forelock);
}
/* ---------- illustrated scene backgrounds (drawn once per scene change) ----------
   Back layer: 1000x400 art cropped from the bottom centre (xMidYMax slice).
   Road layer: 0..100 units stretched to the scene, so the road follows the horse's path. */
function rng(seed){ return () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
  t = (t + Math.imul(t ^ t >>> 7, 61 | t)) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const n1 = v => Math.round(v * 10) / 10;

function cloud(x, y, s){
  return `<g transform="translate(${x} ${y}) scale(${s})"><ellipse cx="0" cy="10" rx="62" ry="14" fill="#dbeefb"/>` +
    `<circle cx="-30" cy="0" r="22" fill="#fff"/><circle cx="2" cy="-12" r="30" fill="#fff"/><circle cx="34" cy="0" r="20" fill="#fff"/>` +
    `<rect x="-52" y="0" width="104" height="16" rx="8" fill="#fff"/></g>`;
}
function tree(x, y, s, cols){
  const [d, m, l] = cols;
  return `<g transform="translate(${x} ${y}) scale(${s})"><ellipse cx="4" cy="2" rx="38" ry="7" fill="#000" opacity=".15"/>` +
    `<path d="M-6 2L-4 -40L4 -40L7 2Z" fill="#7a5233"/><path d="M-4 -30L-16 -46M3 -34L14 -50" stroke="#7a5233" stroke-width="4" stroke-linecap="round"/>` +
    `<circle cx="-18" cy="-52" r="22" fill="${d}"/><circle cx="16" cy="-54" r="24" fill="${d}"/><circle cx="0" cy="-74" r="28" fill="${m}"/>` +
    `<circle cx="-22" cy="-62" r="16" fill="${m}"/><circle cx="20" cy="-66" r="18" fill="${m}"/>` +
    `<circle cx="-8" cy="-84" r="13" fill="${l}"/><circle cx="12" cy="-78" r="8" fill="${l}" opacity=".8"/></g>`;
}
function hillPath(y0, amp, waves, phase){
  let d = `M0 400L0 ${y0}`;
  for(let x = 0; x <= 1000; x += 25) d += `L${x} ${n1(y0 + Math.sin(x/1000*Math.PI*waves + phase)*amp)}`;
  return d + "L1000 400Z";
}

function pastureArt(){
  const r = rng(7);
  let flowers = "", tufts = "";
  for(let i=0;i<90;i++){
    const x = r()*1000, y = 250 + r()*150, s = 0.6 + (y-250)/150*0.9;
    const c = ["#fff","#ffe066","#ff8fab","#ffffff","#c3a6ff"][i%5];
    flowers += `<g transform="translate(${n1(x)} ${n1(y)}) scale(${n1(s)})"><path d="M0 0V6" stroke="#4f9a45" stroke-width="1.2"/>` +
      `<circle r="2.6" cx="-2" fill="${c}"/><circle r="2.6" cx="2" fill="${c}"/><circle r="2.6" cy="-2" fill="${c}"/><circle r="2.6" cy="2" fill="${c}"/><circle r="1.5" fill="#f4a51c"/></g>`;
  }
  for(let i=0;i<60;i++){
    const x = r()*1000, y = 240 + r()*160, s = 0.7 + (y-240)/160;
    tufts += `<path transform="translate(${n1(x)} ${n1(y)}) scale(${n1(s)})" d="M-6 0Q-5 -9 -8 -14Q-2 -8 0 0Q1 -11 4 -16Q4 -6 6 0Z" fill="#5fb04f"/>`;
  }
  let fence = "";
  for(let x = -10; x <= 1010; x += 46) fence += `<rect x="${x}" y="196" width="6" height="34" rx="2" fill="#9a6a3c"/>`;
  return `
  <defs>
    <linearGradient id="skP" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5fb6ee"/><stop offset=".45" stop-color="#a9dcfa"/><stop offset="1" stop-color="#e3f6ff"/></linearGradient>
    <radialGradient id="sunP"><stop offset="0" stop-color="#fff8c4"/><stop offset=".35" stop-color="#ffe066" stop-opacity=".9"/><stop offset="1" stop-color="#ffe066" stop-opacity="0"/></radialGradient>
    <linearGradient id="gP" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8fd36f"/><stop offset="1" stop-color="#5fb54f"/></linearGradient>
    <linearGradient id="waP" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8fd6f2"/><stop offset="1" stop-color="#4fa9d6"/></linearGradient>
  </defs>
  <rect width="1000" height="400" fill="url(#skP)"/>
  <circle cx="860" cy="72" r="110" fill="url(#sunP)"/>
  <g class="spin" style="transform-origin:860px 72px">${Array.from({length:12},(_,i)=>`<path d="M860 72L${n1(860+Math.cos(i*Math.PI/6)*82)} ${n1(72+Math.sin(i*Math.PI/6)*82)}" stroke="#fff3a6" stroke-width="5" stroke-linecap="round" opacity=".45"/>`).join("")}</g>
  <circle cx="860" cy="72" r="34" fill="#ffd93d"/><circle cx="850" cy="62" r="14" fill="#fff5b8" opacity=".7"/>
  <g class="drift">${cloud(150,70,1)}${cloud(520,46,.75)}${cloud(700,110,.55)}</g>
  <path d="M0 190L90 128L170 160L260 104L360 150L450 118L560 165L650 122L760 158L860 110L1000 160V200H0Z" fill="#a8cfe6"/>
  <path d="M260 104L240 118L262 114L280 122ZM650 122L636 132L654 128L668 136ZM860 110L842 124L862 119L880 128Z" fill="#fff" opacity=".85"/>
  <path d="${hillPath(186, 10, 3, 0.4)}" fill="#b5e09a"/>
  ${tree(330,200,.45,["#5aa04a","#6fb85a","#8ed174"])}${tree(372,204,.38,["#5aa04a","#6fb85a","#8ed174"])}${tree(610,198,.42,["#5aa04a","#6fb85a","#8ed174"])}
  <path d="${hillPath(210, 12, 2.2, 2)}" fill="#9fd884"/>
  ${fence}<path d="M-10 204H1010M-10 218H1010" stroke="#b07c47" stroke-width="5"/>
  <path d="M0 400V246Q250 226 500 240T1000 236V400Z" fill="url(#gP)"/>
  ${tree(118,286,1.05,["#3f8a3a","#55a646","#7cc65e"])}${tree(178,300,.8,["#3f8a3a","#55a646","#7cc65e"])}${tree(680,268,.7,["#3f8a3a","#55a646","#7cc65e"])}
  ${tufts}${flowers}
  <ellipse cx="300" cy="384" rx="88" ry="16" fill="url(#waP)"/><ellipse cx="290" cy="380" rx="40" ry="4" fill="#fff" opacity=".45"/>`;
}

function arenaArt(){
  const r = rng(11);
  let crowd = "";
  const cols = ["#e5484d","#3a6fd8","#ffd43b","#2fb37a","#f08c2e","#9b59b6","#ffffff","#ff8fab"];
  for(let row=0; row<5; row++){
    const y = 92 + row*17;
    for(let x = 40 + (row%2)*9; x < 970; x += 18){
      if(r() < 0.12) continue;
      const c = cols[Math.floor(r()*cols.length)];
      crowd += `<rect x="${n1(x-6)}" y="${y+5}" width="12" height="10" rx="4" fill="${c}"/><circle cx="${n1(x)}" cy="${y}" r="5" fill="${["#f3cfa8","#d9a87a","#8d5a3b","#f6dcc0"][Math.floor(r()*4)]}"/>`;
      if(r() < 0.08) crowd += `<path d="M${n1(x+4)} ${y+4}L${n1(x+10)} ${y-10}" stroke="${c}" stroke-width="3" stroke-linecap="round"/>`;
    }
  }
  let roof = "";
  for(let x = 20, i = 0; x < 980; x += 40, i++) roof += `<path d="M${x} 72L${x+40} 72L${x+34} 50L${x+6} 50Z" fill="${i%2 ? "#fff" : "#e5484d"}"/>`;
  let flags = "";
  for(let x = 60; x < 960; x += 150) flags += `<path d="M${x} 50V14" stroke="#666" stroke-width="2.5"/><path d="M${x} 14L${x+24} 21L${x} 28Z" fill="${cols[(x/150|0)%5]}"/>`;
  let bunting = "";
  for(let x = 0; x < 1000; x += 26) bunting += `<path d="M${x} ${n1(178 + Math.sin(x/60)*3)}l13 0l-6.5 12Z" fill="${cols[(x/26|0)%6]}"/>`;
  let rake = "";
  for(let i=0;i<14;i++){ const y = 230 + i*12 + (i*i)*0.35; rake += `<path d="M0 ${n1(y)}Q250 ${n1(y-4)} 500 ${n1(y)}T1000 ${n1(y)}" stroke="#d8ac6c" stroke-width="${n1(1+i*0.12)}" fill="none" opacity=".45"/>`; }
  let panels = "";
  for(let x = 0, i = 0; x < 1000; x += 125, i++) panels += `<rect x="${x+6}" y="196" width="113" height="20" rx="3" fill="${["#2f7fe0","#2fb37a","#f08c2e","#9b59b6"][i%4]}"/><rect x="${x+30}" y="203" width="64" height="6" rx="3" fill="#fff" opacity=".7"/>`;
  return `
  <defs>
    <linearGradient id="skA" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7cc4f2"/><stop offset="1" stop-color="#d9f0ff"/></linearGradient>
    <linearGradient id="sdA" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f3d9aa"/><stop offset="1" stop-color="#e2b979"/></linearGradient>
  </defs>
  <rect width="1000" height="400" fill="url(#skA)"/>
  <g class="drift">${cloud(200,28,.5)}${cloud(780,22,.6)}</g>
  ${tree(10,180,.9,["#3f8a3a","#55a646","#7cc65e"])}${tree(992,180,.9,["#3f8a3a","#55a646","#7cc65e"])}
  <rect x="20" y="70" width="960" height="112" fill="#6b7a8f"/>
  ${Array.from({length:5},(_,i)=>`<rect x="20" y="${102+i*17}" width="960" height="4" fill="#56647a"/>`).join("")}
  ${crowd}${roof}${flags}
  <rect x="0" y="180" width="1000" height="44" fill="#f7f7f2"/>
  ${panels}
  <path d="M0 186H1000M0 222H1000" stroke="#d9d9d0" stroke-width="2"/>
  ${bunting}
  <rect x="0" y="224" width="1000" height="176" fill="url(#sdA)"/>
  ${rake}`;
}

function starfieldArt(){
  const r = rng(23);
  let stars = "";
  for(let i=0;i<110;i++){
    const x = r()*1000, y = r()*190, s = r() < 0.15 ? 2.2 : 0.6 + r();
    stars += `<circle cx="${n1(x)}" cy="${n1(y)}" r="${n1(s)}" fill="#fff" ${i%4===0 ? `class="twinkle" style="animation-delay:${n1(r()*3)}s"` : `opacity="${n1(.4+r()*.6)}"`}/>`;
  }
  let flowers = "";
  const fc = ["#ff8fd0","#8fd0ff","#ffe08f","#c8a6ff","#ffffff"];
  for(let i=0;i<120;i++){
    const x = r()*1000, y = 236 + r()*164, s = 0.6 + (y-236)/164*1.1, c = fc[i%5];
    flowers += `<g transform="translate(${n1(x)} ${n1(y)}) scale(${n1(s)})"><path d="M0 0Q1 6 0 12" stroke="#3d6b5a" stroke-width="1.3" fill="none"/>` +
      `<circle r="7" fill="${c}" opacity=".18"/>${[0,72,144,216,288].map(a=>`<ellipse rx="2.2" ry="4" cy="-3.4" transform="rotate(${a})" fill="${c}"/>`).join("")}<circle r="1.8" fill="#fff6c8"/></g>`;
  }
  let flies = "";
  for(let i=0;i<14;i++) flies += `<circle class="firefly" style="animation-delay:${n1(r()*4)}s" cx="${n1(r()*1000)}" cy="${n1(190+r()*150)}" r="3" fill="#fff59d"/>`;
  return `
  <defs>
    <linearGradient id="skS" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#14123d"/><stop offset=".55" stop-color="#2f2872"/><stop offset="1" stop-color="#6b4f9e"/></linearGradient>
    <radialGradient id="moS"><stop offset="0" stop-color="#fffbe6" stop-opacity=".7"/><stop offset="1" stop-color="#fffbe6" stop-opacity="0"/></radialGradient>
    <linearGradient id="gS" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5a4890"/><stop offset="1" stop-color="#3b2d6a"/></linearGradient>
    <filter id="glS" x="-2" y="-2" width="5" height="5"><feGaussianBlur stdDeviation="2.5"/></filter>
  </defs>
  <rect width="1000" height="400" fill="url(#skS)"/>
  <path d="M0 140Q300 60 600 110T1000 70" stroke="#fff" stroke-width="40" opacity=".05" fill="none"/>
  ${stars}
  <circle cx="840" cy="78" r="90" fill="url(#moS)"/>
  <circle cx="840" cy="78" r="36" fill="#fdf6d8"/><circle cx="828" cy="70" r="7" fill="#eadfb4"/><circle cx="852" cy="90" r="5" fill="#eadfb4"/><circle cx="846" cy="64" r="3.5" fill="#eadfb4"/>
  <path class="shoot" d="M180 40L260 70" stroke="#fff" stroke-width="2" stroke-linecap="round"/>
  <path d="${hillPath(190, 14, 2.6, 1)}" fill="#3b3274"/>
  <path d="${hillPath(214, 10, 3.4, 2.5)}" fill="#4a3d86"/>
  <path d="M0 400V240Q250 222 500 236T1000 230V400Z" fill="url(#gS)"/>
  ${flowers}
  <g filter="url(#glS)">${flies}</g>${flies}`;
}

function roadLayer(scene){
  // road centre follows the horse: left = 3 + p*68 (%), bottom = 16 + sin(p*PI*2.2)*5 (%)
  const top = [], bot = [];
  for(let i=-12;i<=34;i++){
    const p = i/30, x = 15 + p*68, y = 100 - (16 + Math.sin(Math.min(1, Math.max(0,p))*Math.PI*2.2)*5) - 1.5;
    top.push(`${n1(x)} ${n1(y - 5.5)}`); bot.unshift(`${n1(x)} ${n1(y + 6.5)}`);
  }
  const shape = `M${top.join("L")}L${bot.join("L")}Z`;
  const edge = `M${top.join("L")}`;
  const st = {
    pasture:   { fill:"#e8cb92", edge:"#c99f5d", hi:"#f6e2b8", dots:"#c7a36a" },
    arena:     { fill:"#f7e4bf", edge:"#ffffff", hi:"#fff3da", dots:"#e2bf86" },
    starfield: { fill:"#b8a3e6", edge:"#e7dcff", hi:"#d9ccff", dots:"#9a83d6" },
  }[scene];
  const r = rng(5);
  let dots = "";
  for(let i=0;i<60;i++){
    const p = r()*1.1 - 0.05, x = 15 + p*68, y = 100 - (16 + Math.sin(Math.min(1, Math.max(0,p))*Math.PI*2.2)*5) - 1.5 + (r()-0.5)*9;
    dots += `<ellipse cx="${n1(x)}" cy="${n1(y)}" rx=".35" ry=".6" fill="${st.dots}"/>`;
  }
  return `<svg class="road-art" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
    <path d="${shape}" fill="${st.edge}" transform="translate(0 .8)" opacity=".9"/>
    <path d="${shape}" fill="${st.fill}"/>
    <path d="${edge}" fill="none" stroke="${st.edge}" stroke-width="1.2" vector-effect="non-scaling-stroke" opacity=".9"/>
    <path d="${shape}" fill="${st.hi}" transform="translate(0 -1.2) scale(1 1)" opacity=".35"/>
    ${dots}
  </svg>`;
}

function barnArt(night){
  return `<svg class="barn" viewBox="0 0 140 130" aria-hidden="true">
    <ellipse cx="70" cy="124" rx="66" ry="6" fill="#000" opacity=".2"/>
    <path d="M14 58L70 20L126 58V124H14Z" fill="#c8453b"/>
    <path d="M6 62L70 16L134 62" fill="none" stroke="#f4efe6" stroke-width="8" stroke-linejoin="round"/>
    <path d="M14 58L70 20L126 58" fill="none" stroke="#7b2a24" stroke-width="2" opacity=".5"/>
    ${[30,46,94,110].map(x=>`<path d="M${x} 66V122" stroke="#a83a31" stroke-width="2"/>`).join("")}
    <rect x="50" y="34" width="40" height="22" rx="3" fill="${night ? "#ffd56b" : "#5b3a1e"}" stroke="#f4efe6" stroke-width="3"/>
    ${night ? `<defs><filter id="glB" x="-1" y="-1" width="3" height="3"><feGaussianBlur stdDeviation="5"/></filter></defs><rect x="46" y="30" width="48" height="30" rx="6" fill="#ffd56b" opacity=".7" filter="url(#glB)"/>` : `<path d="M58 40Q70 50 82 40" stroke="#e8c36a" stroke-width="3" fill="none"/>`}
    <rect x="44" y="72" width="52" height="52" fill="#f4efe6"/>
    <rect x="48" y="76" width="21" height="48" fill="#b13a31"/><rect x="71" y="76" width="21" height="48" fill="#b13a31"/>
    <path d="M48 76L69 124M69 76L48 124M71 76L92 124M92 76L71 124" stroke="#f4efe6" stroke-width="3"/>
    <rect x="16" y="88" width="20" height="18" fill="#f4efe6"/><rect x="19" y="91" width="14" height="12" fill="${night ? "#ffd56b" : "#5b3a1e"}"/>
    <rect x="104" y="88" width="20" height="18" fill="#f4efe6"/><rect x="107" y="91" width="14" height="12" fill="${night ? "#ffd56b" : "#5b3a1e"}"/>
    <path d="M98 124Q104 110 112 124Z" fill="#e8c36a"/><path d="M100 124L106 112M106 124L110 114" stroke="#c9a14b" stroke-width="1.5"/>
  </svg>`;
}

function sceneArtHTML(scene){
  const art = scene === "arena" ? arenaArt() : scene === "starfield" ? starfieldArt() : pastureArt();
  return `<svg class="scene-bg" viewBox="0 0 1000 400" preserveAspectRatio="xMidYMax slice" aria-hidden="true">${art}</svg>` +
    roadLayer(scene) + barnArt(scene === "starfield");
}
function shade(hex, amt){
  const n = parseInt(hex.slice(1), 16);
  const c = v => Math.max(0, Math.min(255, v + amt));
  return "#" + [c(n>>16), c(n>>8&255), c(n&255)].map(v=>v.toString(16).padStart(2,"0")).join("");
}

/* ---------- timer ---------- */
let phase = "idle"; // idle | focus | break | paused-focus | paused-break | done
let endAt = 0, remainingMs = 0, rafId = null, tapJumpUntil = 0, runBlend = 0;
const focusMs = () => S.settings.focusMin * 60000;
const breakMs = () => S.settings.breakMin * 60000;
const isRunning = () => phase === "focus" || phase === "break";
const isLocked = () => isRunning() || phase.startsWith("paused");

function progressNow(){
  if(phase === "idle") return 0;
  if(phase === "done") return 1;
  const total = (phase.includes("break")) ? breakMs() : focusMs();
  const rem = isRunning() ? Math.max(0, endAt - performance.now()) : remainingMs;
  return Math.min(1, Math.max(0, 1 - rem / total));
}
function jumpAmount(p){
  // arena: airborne arc centred on each hurdle; tap preview in idle
  if(performance.now() < tapJumpUntil){
    const t = 1 - (tapJumpUntil - performance.now()) / 700;
    return Math.sin(Math.PI * Math.min(1, Math.max(0, t)));
  }
  if(S.settings.scene !== "arena" || phase !== "focus" && !phase.startsWith("paused")) return 0;
  for(const h of HURDLES){
    const d = (p - h) / 0.055;               // arc spans ±5.5% of the round
    if(Math.abs(d) < 1) return Math.sin(Math.PI * (d + 1) / 2);
  }
  return 0;
}
function render(){
  $("carrots").textContent = S.carrots;
  $("todayRounds").textContent = S.roundsToday;
  $("totalRounds").textContent = S.roundsTotal;
  const h = horseById(S.currentHorse);
  $("horseNameLabel").textContent = displayName(h);
  const p = progressNow();
  const total = phase.includes("break") ? breakMs() : focusMs();
  const rem = phase === "idle" ? focusMs()
    : phase === "done" ? 0
    : isRunning() ? Math.max(0, endAt - performance.now()) : remainingMs;
  const sec = Math.ceil(rem / 1000);
  $("timer").textContent = String(Math.floor(sec/60)).padStart(2,"0") + ":" + String(sec%60).padStart(2,"0");
  $("progressBar").style.width = (p * 100).toFixed(2) + "%";
  $("phaseLabel").textContent =
    phase === "focus" ? "專心中…小馬正在跑回馬廄" :
    phase === "break" ? "休息時間，喝口水吧" :
    phase.startsWith("paused") ? "暫停中" :
    phase === "done" ? "完成了！" : "準備好了嗎？";

  // horse position: winding road, continuous (decimal-second) movement
  const jump = jumpAmount(p);
  const now = performance.now();
  const runTarget = isRunning() ? 1 : 0;              // ease between standing and galloping
  runBlend += (runTarget - runBlend) * 0.12;
  if(Math.abs(runTarget - runBlend) < 0.01) runBlend = runTarget;
  const x = 3 + p * 68;                                   // % across scene
  const roadY = 16 + Math.sin(p * Math.PI * 2.2) * 5;    // winding up/down
  const wrap = $("horseWrap");
  wrap.style.left = x + "%";
  wrap.style.bottom = (roadY + jump * 26) + "%";
  wrap.style.transform = `rotate(${-jump * 7}deg)`;
  const horseKey = h.id + "|" + displayName(h) + "|" + JSON.stringify(S.equipped);
  if(wrap.dataset.key !== horseKey){                  // redraw only when horse/equipment changes
    wrap.innerHTML = horseSVG(h, { equipped: S.equipped });
    wrap.dataset.key = horseKey;
  }
  poseHorseEl(wrap.firstElementChild, now / HORSE_CYCLE_MS, runBlend, jump, now / 1000);
  $("jumpLabel").hidden = !(jump > 0.55 && S.settings.scene === "arena");
  const dust = $("dust");
  dust.style.left = (x + 2) + "%"; dust.style.bottom = (roadY - 2) + "%";
  dust.style.opacity = (isRunning() && jump < 0.2) ? 0.5 : 0;

  // scene + hurdles + waypoints
  const scene = $("scene");
  scene.className = "scene " + S.settings.scene;
  const art = $("sceneArt");
  if(art && art.dataset.scene !== S.settings.scene){     // redraw scenery only when the scene changes
    art.innerHTML = sceneArtHTML(S.settings.scene);
    art.dataset.scene = S.settings.scene;
  }
  document.querySelectorAll("[data-scene]").forEach(b =>
    b.classList.toggle("active", b.dataset.scene === S.settings.scene));
  $("hurdles").innerHTML = S.settings.scene === "arena"
    ? HURDLES.map((hp,i)=>`<div class="hurdle" style="left:${3 + hp*68 + 9}%"><span class="post"></span>${
        [0,1,2].map(k=>`<i style="background:repeating-linear-gradient(90deg,${i%2?"#3a6fd8":"#d64541"} 0 8px,#fff 8px 16px)"></i>`).join("")}</div>`).join("")
    : "";
  $("waypoints").innerHTML = S.settings.scene === "arena"
    ? HURDLES.map((hp,i)=>`<span style="left:${3 + hp*68 + 9}%">${["第一欄","第二欄","第三欄"][i]}</span>`).join("")
    : `<span style="left:30%">半路</span><span style="left:82%">馬廄</span>`;

  // focus lock
  const locked = isLocked();
  document.querySelectorAll(".tab.lockable, .scene-switch button").forEach(b => b.disabled = locked);
  $("lockNote").hidden = !locked;
  $("startBtn").hidden = isRunning();
  $("startBtn").textContent = phase.startsWith("paused") ? "繼續" : phase === "done" ? "再來一輪" : "開始專心";
  $("pauseBtn").hidden = !isRunning();
}
function tick(){
  if(isRunning() && performance.now() >= endAt){ finishPhase(); return; }
  render();
  if(isRunning() || performance.now() < tapJumpUntil || runBlend > 0) rafId = requestAnimationFrame(tick);
}
function startLoop(){ cancelAnimationFrame(rafId); rafId = requestAnimationFrame(tick); }

function beep(freq, dur){
  if(!S.settings.sound) return;
  try{
    const ctx = beep.ctx || (beep.ctx = new (window.AudioContext||window.webkitAudioContext)());
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.value = freq; o.type = "sine";
    g.gain.setValueAtTime(0.18, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    o.connect(g).connect(ctx.destination); o.start(); o.stop(ctx.currentTime + dur);
  }catch(e){}
}
function neigh(){ beep(660, .18); setTimeout(()=>beep(880, .28), 140); }

function finishPhase(){
  if(phase === "focus"){
    const earned = Math.max(1, Math.round(S.settings.focusMin / 5));
    S.carrots += earned; S.roundsTotal++; S.roundsToday++;
    phase = "done"; save(); neigh(); render();
    showDone(earned);
  }else if(phase === "break"){
    phase = "idle"; beep(880, .3); render();
  }
}
function smsLink(body){
  const to = [S.settings.dad, S.settings.mom].map(x=>(x||"").trim()).filter(Boolean).join(",");
  return "sms:" + encodeURIComponent(to) + "?&body=" + encodeURIComponent(body);
}
function showDone(earned){
  const h = horseById(S.currentHorse);
  $("doneText").textContent =
    `${displayName(h)}跑回馬廄了！專心 ${S.settings.focusMin} 分鐘，完成第 ${S.roundsToday} 輪，拿到 ${earned} 根紅蘿蔔 🥕`;
  const btn = $("notifyBtn"), hint = $("notifyHint");
  const hasContact = [S.settings.dad, S.settings.mom].some(x => (x||"").trim());
  if(S.settings.notify && hasContact){
    btn.hidden = false; btn.classList.remove("disabled");
    btn.href = smsLink(`我完成了！專心 ${S.settings.focusMin} 分鐘，完成第 ${S.roundsToday} 輪，拿到 ${earned} 根紅蘿蔔 🥕`);
    hint.textContent = "點了會打開「訊息」App，內容已經寫好，再按傳送就好。";
  }else{
    btn.hidden = true;
    hint.textContent = S.settings.notify
      ? "想通知爸媽的話，先在家長設定填爸爸或媽媽的電話。"
      : "";
  }
  $("doneModal").hidden = false;
}

/* ---------- stable & shop ---------- */
function renderStable(){
  $("stableGrid").innerHTML = HORSES.map(h=>{
    const owned = S.ownedHorses.includes(h.id);
    const canClaim = !owned && S.roundsTotal >= h.req;
    return `<div class="card ${S.currentHorse===h.id?"current":""}">
      ${horseSVG(h, { equipped: S.currentHorse===h.id ? S.equipped : {} })}
      <h3>${displayName(h)}</h3>
      ${owned ? `<p>${S.currentHorse===h.id?"出賽中":"已領取"}</p>
        <button data-pick="${h.id}" ${S.currentHorse===h.id?"disabled":""}>選牠</button>
        <button class="secondary" data-rename="${h.id}">幫牠取名字</button>`
      : `<p>完成 ${h.req} 輪後領取（目前 ${S.roundsTotal} 輪）</p>
        <button data-claim="${h.id}" ${canClaim?"":"disabled"}>領取</button>`}
    </div>`;
  }).join("");
}
function renderShop(){
  $("shopGrid").innerHTML = EQUIPMENT.map(e=>{
    const owned = S.ownedEquip.includes(e.id);
    const wearing = S.equipped[e.slot] === e.id;
    return `<div class="card"><div style="font-size:44px">${e.emoji}</div>
      <h3>${e.name}</h3><p>🥕 ${e.price}</p>
      ${owned
        ? `<button data-wear="${e.id}" ${wearing?"disabled":""}>${wearing?"穿著中":"穿上"}</button>
           ${wearing?`<button class="secondary" data-unwear="${e.slot}">脫下</button>`:""}`
        : `<button data-buy="${e.id}" ${S.carrots>=e.price?"":"disabled"}>買下來</button>`}
    </div>`;
  }).join("");
}
function renderParent(){
  $("focusMin").value = S.settings.focusMin;
  $("breakMin").value = S.settings.breakMin;
  $("sceneSelect").value = S.settings.scene;
  $("soundToggle").checked = S.settings.sound;
  $("notifyToggle").checked = S.settings.notify;
  $("dadContact").value = S.settings.dad;
  $("momContact").value = S.settings.mom;
  if(document.activeElement !== $("carrotInput")) $("carrotInput").value = S.carrots;
  $("testSms").href = smsLink("測試：蕃茄鐘通知爸媽功能 🐴");
  $("parentProgress").textContent =
    `累計完成 ${S.roundsTotal} 輪，今天 ${S.roundsToday} 輪，紅蘿蔔 ${S.carrots} 根，已領取 ${S.ownedHorses.length}/7 匹馬。`;
}
function renderAll(){ render(); renderStable(); renderShop(); renderParent(); }

/* ---------- events ---------- */
function showTab(name){
  if(name !== "parent") parentUnlocked = false;          // leaving parent settings locks it again
  document.querySelectorAll(".tab").forEach(x=>x.classList.toggle("active", x.dataset.tab===name));
  document.querySelectorAll(".panel").forEach(p=>p.classList.toggle("active", p.id==="panel-"+name));
  renderAll();
}
document.querySelectorAll(".tab").forEach(t => t.addEventListener("click", () => {
  if(t.disabled) return;
  if(t.dataset.tab === "parent" && !parentUnlocked){
    openPin(S.settings.pinHash ? "enter" : "setup1");
    return;
  }
  showTab(t.dataset.tab);
}));

/* ---------- parent password (a simple lock to keep kids out, stored on this device) ---------- */
let parentUnlocked = false, pinMode = "", pinFirst = "", pinQuiz = null;
const hashPin = p => { let h = 5381; for(const ch of "horse-pin:" + p) h = ((h * 33) ^ ch.charCodeAt(0)) >>> 0; return h.toString(36); };
const PIN_TEXT = {
  setup1: ["設定家長密碼", "第一次使用，請設定 4 到 8 位數字的密碼。"],
  setup2: ["再輸入一次", "請再輸入一次同樣的密碼。"],
  enter:  ["家長密碼", "請輸入家長密碼。"],
  change1:["更改家長密碼", "請輸入新的 4 到 8 位數字密碼。"],
  change2:["再輸入一次", "請再輸入一次新的密碼。"],
};
function openPin(mode, err){
  pinMode = mode;
  const quiz = mode === "forgot";
  $("pinTitle").textContent = quiz ? "忘記密碼" : PIN_TEXT[mode][0];
  $("pinText").textContent = quiz
    ? `請家長算出答案，答對後可以重新設定密碼：${pinQuiz[0]} × ${pinQuiz[1]} = ?`
    : PIN_TEXT[mode][1];
  $("pinInput").type = quiz ? "text" : "password";
  $("pinInput").value = "";
  $("pinError").hidden = !err; $("pinError").textContent = err || "";
  $("pinForgot").hidden = mode !== "enter";
  $("pinModal").hidden = false;
  setTimeout(() => $("pinInput").focus(), 50);
}
function closePin(){ $("pinModal").hidden = true; pinMode = ""; pinFirst = ""; }
function submitPin(){
  const v = $("pinInput").value.trim();
  if(pinMode === "forgot"){
    if(Number(v) === pinQuiz[0] * pinQuiz[1]){ S.settings.pinHash = ""; save(); openPin("setup1"); }
    else openPin("forgot", "答案不對，請再算一次。");
    return;
  }
  if(pinMode === "enter"){
    if(hashPin(v) === S.settings.pinHash){ closePin(); parentUnlocked = true; showTab("parent"); }
    else openPin("enter", "密碼不對，請再試一次。");
    return;
  }
  if(!/^\d{4,8}$/.test(v)){ openPin(pinMode, "請輸入 4 到 8 位數字。"); return; }
  if(pinMode === "setup1" || pinMode === "change1"){
    const next = pinMode === "setup1" ? "setup2" : "change2";
    pinFirst = v; const keep = v; openPin(next); pinFirst = keep; return;
  }
  if(v !== pinFirst){ openPin(pinMode === "setup2" ? "setup1" : "change1", "兩次輸入的密碼不一樣，請重新設定。"); return; }
  S.settings.pinHash = hashPin(v); save();
  const wasSetup = pinMode === "setup2";
  closePin();
  if(wasSetup){ parentUnlocked = true; showTab("parent"); }
  else { $("carrotNote").textContent = "家長密碼已更新。"; }
}
$("pinOk").addEventListener("click", submitPin);
$("pinInput").addEventListener("keydown", e => { if(e.key === "Enter") submitPin(); });
$("pinCancel").addEventListener("click", closePin);
$("pinForgot").addEventListener("click", () => {
  pinQuiz = [12 + Math.floor(Math.random()*38), 3 + Math.floor(Math.random()*7)];
  openPin("forgot");
});
$("pinChange").addEventListener("click", () => { if(parentUnlocked) openPin("change1"); });

/* ---------- parent: adjust carrots by hand ---------- */
const carrotClamp = v => Math.max(0, Math.min(9999, Math.floor(Number(v) || 0)));
$("carrotMinus").addEventListener("click", () => { $("carrotInput").value = carrotClamp($("carrotInput").value) - 1 < 0 ? 0 : carrotClamp($("carrotInput").value) - 1; });
$("carrotPlus").addEventListener("click", () => { $("carrotInput").value = carrotClamp(Number($("carrotInput").value) + 1); });
$("carrotSave").addEventListener("click", () => {
  if(!parentUnlocked) return;
  S.carrots = carrotClamp($("carrotInput").value); save(); renderAll();
  $("carrotNote").textContent = `已經改成 ${S.carrots} 根紅蘿蔔 🥕`;
});
document.querySelectorAll("[data-scene]").forEach(b => b.addEventListener("click", () => {
  if(isLocked()) return;
  S.settings.scene = b.dataset.scene; save(); renderAll();
}));
$("horseWrap").addEventListener("click", () => {
  neigh();
  if(S.settings.scene === "arena" && !isRunning()){ tapJumpUntil = performance.now() + 700; startLoop(); }
});
$("startBtn").addEventListener("click", () => {
  if(phase.startsWith("paused")){
    phase = phase === "paused-break" ? "break" : "focus";
    endAt = performance.now() + remainingMs;
  }else{
    phase = "focus"; endAt = performance.now() + focusMs();
  }
  render(); startLoop();
});
$("pauseBtn").addEventListener("click", () => {
  remainingMs = Math.max(0, endAt - performance.now());
  phase = phase === "break" ? "paused-break" : "paused-focus";
  render();
});
$("resetBtn").addEventListener("click", () => { phase = "idle"; remainingMs = 0; render(); });
$("doneClose").addEventListener("click", () => {
  $("doneModal").hidden = true;
  phase = "break"; endAt = performance.now() + breakMs();
  render(); startLoop();
});
document.body.addEventListener("click", e => {
  const d = e.target.dataset || {};
  if(isLocked()) return;
  if(d.claim){ S.ownedHorses.push(d.claim); S.currentHorse = d.claim; }
  else if(d.pick){ S.currentHorse = d.pick; }
  else if(d.rename){
    const h = horseById(d.rename);
    if(!S.ownedHorses.includes(h.id)) return;
    const name = prompt(`幫「${h.name}」取名字（最多 12 個字，留空恢復原名）`, S.names[h.id] || "");
    if(name === null) return;
    const trimmed = name.trim().slice(0, 12);
    if(trimmed) S.names[h.id] = trimmed; else delete S.names[h.id];
  }
  else if(d.buy){
    const item = EQUIPMENT.find(x=>x.id===d.buy);
    if(!item || S.carrots < item.price) return;
    S.carrots -= item.price; S.ownedEquip.push(item.id); S.equipped[item.slot] = item.id;
  }
  else if(d.wear){
    const item = EQUIPMENT.find(x=>x.id===d.wear);
    if(item) S.equipped[item.slot] = item.id;
  }
  else if(d.unwear){ delete S.equipped[d.unwear]; }
  else return;
  save(); renderAll();
});
[["focusMin","focusMin",Number],["breakMin","breakMin",Number],
 ["sceneSelect","scene",String],["dadContact","dad",String],["momContact","mom",String]
].forEach(([id,key,cast]) => $(id).addEventListener("change", e => {
  S.settings[key] = cast(e.target.value); save(); renderAll();
}));
$("soundToggle").addEventListener("change", e => { S.settings.sound = e.target.checked; save(); });
$("notifyToggle").addEventListener("change", e => { S.settings.notify = e.target.checked; save(); renderParent(); });
$("dadContact").addEventListener("input", e => { S.settings.dad = e.target.value; save(); $("testSms").href = smsLink("測試：蕃茄鐘通知爸媽功能 🐴"); });
$("momContact").addEventListener("input", e => { S.settings.mom = e.target.value; save(); $("testSms").href = smsLink("測試：蕃茄鐘通知爸媽功能 🐴"); });
$("resetAll").addEventListener("click", () => {
  if(!confirm("確定要清除全部進度嗎？馬、裝備和紅蘿蔔都會不見。")) return;
  const pin = S.settings.pinHash;                       // keep the parent password
  S = defaultState(); S.settings.pinHash = pin; phase = "idle"; save(); renderAll();
});
if("wakeLock" in navigator){
  document.addEventListener("click", () => { navigator.wakeLock.request("screen").catch(()=>{}); }, { once:true });
}
renderAll();
