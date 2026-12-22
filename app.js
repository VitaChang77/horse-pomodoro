"use strict";
/* 閃電小馬牧場：養馬、專心跑道、專注力小遊戲 — standalone static version.
   Progress is saved in localStorage on this device only.
   No personal data is bundled; parent contacts default to empty. */

const HORSES = [
  // 閃電 is a plain brown horse; the next ones are drawn after the real horses at the riding stable
  { id:"lightning", name:"閃電", coat:"#8a5530", mane:"#24160f", tail:"#24160f", marking:"", muzzle:"#5a3622", price:0 },
  { id:"cloud", name:"小白雲", coat:"#e6e6e3", mane:"#bdbcb8", tail:"#dcdbd7", marking:"", muzzle:"#6e6e73", price:150, req:2 },
  { id:"cocoa", name:"可可", coat:"#3f2823", mane:"#151012", marking:"", muzzle:"#2b1d1a", price:250, req:5 },
  { id:"chestnut", name:"栗子", coat:"#9a5226", mane:"#6a3315", marking:"#fbf5ec", price:300 },
  { id:"buckskin", name:"布丁", coat:"#cfa468", mane:"#2a1d15", tail:"#241913", marking:"", price:350 },
  { id:"flower", name:"花花", coat:"#a8531f", mane:"#e4b47a", marking:"#fbf7f1", pattern:"pinto", tack:true, price:400, req:10 },
  { id:"storm", name:"黑旋風", coat:"#3a3a42", mane:"#15151a", marking:"#8a8a96", price:600, req:18 },
  { id:"prince", name:"金鬃王子", coat:"#d9a44a", mane:"#f6d67c", marking:"#fff6dd", price:900, req:30 },
  { id:"rainbow", name:"傳說的彩虹小馬", coat:"#f6e7f4", mane:"#e56aa0", marking:"#b388e6", price:1500, req:50 },
];
const EQUIPMENT = [
  { id:"strawhat", name:"草帽", slot:"hat", price:30, emoji:"👒" },
  { id:"bow", name:"紅蝴蝶結", slot:"accessory", price:40, emoji:"🎀" },
  { id:"wreath", name:"花圈", slot:"hat", price:50, emoji:"🌸" },
  { id:"bell", name:"金鈴鐺", slot:"accessory", price:60, emoji:"🔔" },
  { id:"sunglasses", name:"墨鏡", slot:"accessory", price:70, emoji:"🕶️" },
  { id:"bluesaddle", name:"藍馬鞍", slot:"saddle", price:80, emoji:"🟦" },
  { id:"pinksaddle", name:"粉紅馬鞍", slot:"saddle", price:90, emoji:"🩷" },
  { id:"santa", name:"聖誕帽", slot:"hat", price:100, emoji:"🎅" },
  { id:"greensaddle", name:"綠馬鞍", slot:"saddle", price:110, emoji:"🟩" },
  { id:"redcape", name:"紅披風", slot:"cape", price:120, emoji:"🧣" },
  { id:"crown", name:"皇冠", slot:"hat", price:150, emoji:"👑" },
  { id:"purplecape", name:"紫披風", slot:"cape", price:160, emoji:"🟪" },
  { id:"goldsaddle", name:"金馬鞍", slot:"saddle", price:200, emoji:"🟨" },
  { id:"starcape", name:"星星披風", slot:"cape", price:250, emoji:"⭐" },
];
const FOODS = [
  { id:"hay", name:"乾草", emoji:"🌾", price:0, full:12, mood:0, bond:0 },
  { id:"carrot", name:"紅蘿蔔", emoji:"🥕", price:5, full:20, mood:8, bond:2 },
  { id:"apple", name:"蘋果", emoji:"🍎", price:8, full:25, mood:12, bond:3 },
  { id:"sugar", name:"方糖", emoji:"🧊", price:12, full:5, mood:22, bond:3 },
];
const SLOT_NAME = { hat:"帽子", accessory:"小飾品", saddle:"馬鞍", cape:"披風" };
const HURDLES = [0.25, 0.5, 0.75]; // arena fence positions (progress)
const KEY = "horsePomodoroCollectionV1";
const DAY = () => new Date().toDateString();

const defaultState = () => ({
  v:2, coins:30, roundsTotal:0, roundsToday:0, today:DAY(), gamesToday:0,
  ownedHorses:["lightning"], currentHorse:"lightning", names:{},
  ownedEquip:[], gear:{}, food:{ carrot:3, apple:1, sugar:0 },
  care:{}, best:{}, hist:{},
  settings:{ focusMin:10, breakMin:3, sound:true, scene:"pasture", gameLimit:6,
             notify:true, dad:"", mom:"", pinHash:"" },
});
let S = load();
function load(){
  try{
    const raw = localStorage.getItem(KEY);
    if(!raw) return defaultState();
    const old = JSON.parse(raw);
    const s = Object.assign(defaultState(), old);
    s.settings = Object.assign(defaultState().settings, old.settings||{});
    if(!old.v){                                   // version 1 (timer + carrots) -> version 2 (horse care + coins)
      s.coins = (Number(old.carrots) || 0) * 10 + 30;
      s.gear = old.currentHorse ? { [old.currentHorse]: old.equipped || {} } : {};
      HORSES.forEach(h => { if(h.req && s.roundsTotal >= h.req && !s.ownedHorses.includes(h.id)) s.ownedHorses.push(h.id); });
      delete s.carrots; delete s.equipped; s.v = 2;
    }
    s.ownedHorses = s.ownedHorses.filter(id => HORSES.some(h => h.id === id));
    if(!s.ownedHorses.length) s.ownedHorses = ["lightning"];
    if(!s.ownedHorses.includes(s.currentHorse)) s.currentHorse = s.ownedHorses[0];
    if(s.today !== DAY()){ s.today = DAY(); s.roundsToday = 0; s.gamesToday = 0; }
    return s;
  }catch(e){ return defaultState(); }
}
function save(){ try{ localStorage.setItem(KEY, JSON.stringify(S)); }catch(e){} }
const $ = id => document.getElementById(id);
const horseById = id => HORSES.find(h=>h.id===id) || HORSES[0];
const displayName = h => (S.names[h.id] || h.name);
const gearOf = id => (S.gear[id] || (S.gear[id] = {}));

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
  const sockFill = (sock || c.pinto) ? c.sock : low;
  const fleck = c.fleck ? (d => `<path d="${d}" fill="url(#${c.uid}f)" opacity="${near ? .8 : .5}"/>`) : (() => "");
  const midFill = c.pinto ? c.sock : low;
  const upper = fore
    ? `<path d="M-11 -18C-12 4-7.5 24-4.4 38L4.4 38C6 24 9 6 10 -18Z" fill="${fill}"/>` + fleck("M-11 -2C-12 4-7.5 24-4.4 38L4.4 38C6 24 9 6 10 -2Z") +
      (near ? `<path d="M-11.4 0C-10 14-7 28-4.4 38M4.4 38C5.8 26 8 12 9.4 0" ${line}/>` : "")
    : `<path d="M-16 -22C-19 4-9.5 26-5.2 42L4.6 42C7.5 30 13.5 8 13 -20Z" fill="${fill}"/>` + fleck("M-17 -4C-19 4-9.5 26-5.2 42L4.6 42C7.5 30 13.5 8 13 -4Z") +
      (near ? `<path d="M-16.4 -2C-15 14-9 30-5.2 42M4.6 42C6.8 32 10.5 18 12 4" ${line}/>` +
              `<path d="M-6 6C-3 16-1 26 0 34" fill="none" stroke="${c.line}" stroke-opacity=".18" stroke-width="1.2"/>` : "");
  const joint = fore
    ? `<ellipse cx=".4" cy="0" rx="5.4" ry="6.2" fill="${midFill}"/>`
    : `<path d="M-4.6 -7C-10.5 -6-10 4-4.2 7L3 5 4 -6Z" fill="${midFill}"/>`;
  const mid = `${joint}<path d="M-4.2 -1L-3.5 ${HL[k].L[1]}L3.5 ${HL[k].L[1]}L4.4 -1Z" fill="${midFill}"/>` +
    fleck(`M-4.2 -1L-3.5 ${HL[k].L[1]}L3.5 ${HL[k].L[1]}L4.4 -1Z`) +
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

const BRIDLE = `<g fill="none" stroke="#1c1b1e" stroke-linecap="round">
  <path d="M254.5 16C258 29 266 45 276.5 57.5" stroke-width="2.6"/>
  <path d="M255 18.5C259 16 264 15 268.5 16.5" stroke-width="2.3"/>
  <path d="M269 49.5C275 45 281 43.5 286.5 43.5" stroke-width="2.8"/>
  <path d="M254.5 18C252.5 27 253.5 35 258 41" stroke-width="1.6"/>
  <circle cx="277" cy="58" r="2.7" stroke="#b8b8be" stroke-width="1.3"/></g>
  <rect x="262.5" y="13.5" width="3.4" height="3.4" rx=".6" fill="#f08a24" transform="rotate(20 264 15)"/>`;
function fleckPattern(id, col){
  // flea-bitten grey: fine reddish-brown freckles over a white coat (tile wraps seamlessly)
  const W = 48, H = 42;
  let r = 7, dots = "";
  const rnd = () => (r = (r * 9301 + 49297) % 233280) / 233280;
  for(let i = 0; i < 170; i++){
    const x = rnd()*W, y = rnd()*H, rx = .5 + rnd()*.9, ry = .35 + rnd()*.5;
    const a = (rnd()*50 - 25).toFixed(0), op = (.22 + rnd()*.4).toFixed(2);
    for(const dx of [0, x < 2 ? W : x > W-2 ? -W : 0]) for(const dy of [0, y < 2 ? H : y > H-2 ? -H : 0]){
      if((dx || dy) && !(dx && dy) && false) continue;
      const cx = (x+dx).toFixed(1), cy = (y+dy).toFixed(1);
      dots += `<ellipse cx="${cx}" cy="${cy}" rx="${rx.toFixed(2)}" ry="${ry.toFixed(2)}" fill="${col}" opacity="${op}" transform="rotate(${a} ${cx} ${cy})"/>`;
    }
  }
  return `<pattern id="${id}" patternUnits="userSpaceOnUse" width="${W}" height="${H}">${dots}</pattern>`;
}
function horseColors(h){
  const uid = "hz" + (++HORSE_UID);
  return {
    uid, coat:h.coat, light:shade(h.coat, 22), dark:shade(h.coat, -24),
    low:shade(h.coat, -12), far:shade(h.coat, -34), farLow:shade(h.coat, -44),
    line:shade(h.coat, -70), mark:h.marking, sock:h.pattern === "pinto" ? shade(h.marking, -8) : h.marking ? mix(h.marking, h.coat, 0.22) : shade(h.coat, -12), mane:h.mane,
    maneDark:shade(h.mane, -22), maneMid:shade(h.mane, 14), maneLight:shade(h.mane, 48),
    tail:h.tail || h.mane, tailDark:shade(h.tail || h.mane, -22), tailMid:shade(h.tail || h.mane, 14),
    tailLight:shade(h.tail || h.mane, 40),
    fleck:h.pattern === "flea" ? h.fleck : "", pinto:h.pattern === "pinto",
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
  const tailCol = (i) => rainbow ? RAINBOW[(i + 2) % RAINBOW.length] : [c.tailDark, c.tail, c.tailMid][i % 3];
  const tail = P.tail.map((d,i) => `<path data-tail="${i}" d="${d}" fill="${tailCol(i)}"/>`).join("") +
    P.tailHi.map((d,i) => `<path data-tailhi="${i}" d="${d}" fill="${rainbow ? "#fff" : c.tailLight}" opacity=".4"/>`).join("");
  const line = (d, op, w) => `<path d="${d}" fill="none" stroke="${c.line}" stroke-opacity="${op}" stroke-width="${w || 1.1}" stroke-linecap="round"/>`;

  let back = "", head = "", neckEq = "";
  if(eq.cape){
    const star = eq.cape === "starcape";
    const capeCol = { starcape:"#5b4a8a", redcape:"#d64541", purplecape:"#8e5cc9" }[eq.cape] || "#d64541";
    back += `<path d="M199 62C168 52 132.8 56 109.4 72C100.1 86 104.8 100 114.1 106C136 100 166 98 196 94Z" fill="${capeCol}"/>` +
      `<path d="M114.1 106C136 100 166 98 196 94" fill="none" stroke="#0003" stroke-width="2"/>` +
      `<path d="M126.6 70C142.2 66 166 64 190 66" fill="none" stroke="#fff3" stroke-width="3" stroke-linecap="round"/>` +
      (star ? `<text x="130" y="90" font-size="16">⭐</text><text x="164" y="84" font-size="11">✨</text>` : "");
  }
  if(h.tack && !eq.saddle){
    back += `<path d="M140 66C156 57 186 57 204 64L206 98C188 104 158 104 140 97Z" fill="#efe4d2" stroke="#d6c6ab" stroke-width="2" stroke-dasharray="1.5 2.5"/>` +
      `<path d="M146 70C160 63 182 62 196 67L196 92C180 97 162 97 146 92Z" fill="#232126" stroke="#3a3840" stroke-width="1.2"/>` +
      `<path d="M150 70C157 57 175 55 190 64C178 70 164 72 150 70Z" fill="#141317"/>` +
      `<path d="M186 69L189 118" stroke="#1c1b1e" stroke-width="4.5"/>` +
      `<path d="M170 72L169 102" stroke="#141317" stroke-width="2.4"/><rect x="163" y="101" width="13" height="5" rx="2" fill="#c9c9c9" stroke="#777"/>`;
  }
  if(eq.saddle){
    const s = { goldsaddle:"#f2c94c", pinksaddle:"#f28cb4", greensaddle:"#4caf7a" }[eq.saddle] || "#4a90d9";
    back += `<path d="M146 70C160 64 180 63 194 67L195 91C178 96 160 96 146 91Z" fill="${s}" stroke="#fff8" stroke-width="2"/>` +
      `<path d="M185 70L188 118" stroke="#6b4a2c" stroke-width="4.5"/>` +
      `<path d="M153 71C160 58 176 56 189 65C177 70 165 72 153 71Z" fill="${shade(s,-45)}"/>` +
      `<path d="M171 72L170 102" stroke="#6b4a2c" stroke-width="2.4"/><rect x="164" y="101" width="13" height="5" rx="2" fill="#c9c9c9" stroke="#777"/>`;
  }
  if(eq.hat === "strawhat") head += `<g transform="translate(255 2) rotate(-12)"><ellipse rx="27" ry="6.5" fill="#e3c376"/><path d="M-14 0C-13 -16 13 -16 14 0Z" fill="#f1d995"/><path d="M-13.5 -3H13.5" stroke="#d64541" stroke-width="3"/></g>`;
  if(eq.hat === "santa") head += `<g transform="translate(256 0) rotate(-14)"><path d="M-15 2C-12 -20 8 -26 22 -12C14 -14 8 -12 12 2Z" fill="#d6312f"/><rect x="-17" y="-1" width="31" height="7" rx="3.5" fill="#fff"/><circle cx="22" cy="-12" r="4.5" fill="#fff"/></g>`;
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
    ${c.fleck ? fleckPattern(u + "f", c.fleck) : ""}
    ${h.muzzle ? `<radialGradient id="${u}m" gradientUnits="userSpaceOnUse" cx="287" cy="56" r="15"><stop offset="0" stop-color="${h.muzzle}" stop-opacity=".95"/><stop offset=".55" stop-color="${h.muzzle}" stop-opacity=".7"/><stop offset="1" stop-color="${h.muzzle}" stop-opacity="0"/></radialGradient>` : ""}
    ${c.pinto ? `<clipPath id="${u}cb"><path d="M196 61C178 70 150 72 132.8 68C120.4 64 110.2 56 99.3 61C89.2 66 82.1 80 85.3 96C87.6 109 97 117 110.2 117C128.2 121 150 128 178 122C196 120 210 118 222 111C236 103 245 91 241 78C237 65 219 55 196 61Z"/></clipPath><clipPath id="${u}cn"><path d="M199 64C212 42 234 18 258 7L269 22C259 38 250 58 241 84C228 87 212 79 199 64Z"/></clipPath>` : ""}
  </defs>
  <ellipse data-p="shadow" transform="${P.shadow}" rx="78" ry="6" fill="#3a2a1a" opacity="${P.shadowOp}"/>
  <g data-p="root" transform="${P.root}">
    ${legSVG("fh", P, false, c, true)}
    ${legSVG("ff", P, false, c, false)}
    <g>${tail}</g>
    <path d="M196 61C178 70 150 72 132.8 68C120.4 64 110.2 56 99.3 61C89.2 66 82.1 80 85.3 96C87.6 109 97 117 110.2 117C128.2 121 150 128 178 122C196 120 210 118 222 111C236 103 245 91 241 78C237 65 219 55 196 61Z" fill="url(#${u}b)" stroke="${c.line}" stroke-opacity=".6" stroke-width="1.1"/>
    ${c.fleck ? `<path d="M196 61C178 70 150 72 132.8 68C120.4 64 110.2 56 99.3 61C89.2 66 82.1 80 85.3 96C87.6 109 97 117 110.2 117C128.2 121 150 128 178 122C196 120 210 118 222 111C236 103 245 91 241 78C237 65 219 55 196 61Z" fill="url(#${u}f)"/>` : ""}
    ${c.pinto ? `<g clip-path="url(#${u}cb)" fill="${c.mark}">
      <path d="M124 58C150 52 182 52 210 57C214 70 206 84 214 104C208 110 200 101 196 97C188 106 176 100 166 110C156 106 150 96 139 99C132 89 127 74 124 58Z"/>
      <path d="M214 104C208 110 200 101 196 97C188 106 176 100 166 110C156 106 150 96 139 99" fill="none" stroke="${c.coat}" stroke-opacity=".35" stroke-width="1.6"/>
      <path d="M150 62C170 58 190 58 204 62" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".5"/></g>` : ""}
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
      ${c.fleck ? `<path d="M199 64C212 42 234 18 258 7L269 22C259 38 250 58 241 84C228 87 212 79 199 64Z" fill="url(#${u}f)"/>` : ""}
      ${c.pinto ? `<g clip-path="url(#${u}cn)"><path d="M196 62C204 52 212 42 222 34C228 44 226 56 234 70C226 80 208 76 196 62Z" fill="${c.mark}"/></g>` : ""}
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
        ${c.fleck ? `<path d="M248 20C254 12 264 12 270 18C278 28 285 39 291 49C295 55 293 63 286 64.5C281 65.5 277 63 274 60C270 56 263 52 257 47C250 41 246 31 248 20Z" fill="url(#${u}f)" opacity=".45"/>` : ""}
        ${h.muzzle ? `<path d="M272 47C278 42 289 44 292.5 50.5C295 56 293 63 286 64.5C281 65.5 277 63 274 60C271 57 270 51 272 47Z" fill="url(#${u}m)"/>` : ""}
        ${line("M248 20C254 12 264 12 270 18C278 28 285 39 291 49C295 55 293 63 286 64.5C281 65.5 277 63 274 60C270 56 263 52 257 47", .65)}
        ${!c.mark ? "" : c.pinto
          ? `<path d="M262 15C270 20 280 33 289 46C292 52 290 58 286 60C283 56 281 52 278 49C272 39 265 29 259 19Z" fill="${c.mark}" opacity=".96"/>`
          : `<path d="M265 17C271 23 279 35 287 48L284 51C276 39 268 27 262 19Z" fill="${c.mark}" opacity=".92"/>`}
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
        ${h.tack ? BRIDLE : ""}
        ${head}
      </g>
      ${h.tack ? `<path d="M285 47C262 72 232 79 205 67" fill="none" stroke="#1c1b1e" stroke-width="2.3" stroke-linecap="round"/>` : ""}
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
  <rect y="236" width="1000" height="164" fill="url(#gP)"/>`;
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
  <rect x="0" y="180" width="1000" height="220" fill="url(#sdA)"/>`;
}

function starfieldArt(){
  const r = rng(23);
  let stars = "";
  for(let i=0;i<110;i++){
    const x = r()*1000, y = r()*190, s = r() < 0.15 ? 2.2 : 0.6 + r();
    stars += `<circle cx="${n1(x)}" cy="${n1(y)}" r="${n1(s)}" fill="#fff" ${i%4===0 ? `class="twinkle" style="animation-delay:${n1(r()*3)}s"` : `opacity="${n1(.4+r()*.6)}"`}/>`;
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
  <g filter="url(#glS)">${flies}</g>${flies}`;
}

function barnArt(night){
  // after the real riding stable: steel roof with flags, black posts and lanterns,
  // stall fronts with orange pine planks below and black bars above
  const wood = "#c9762f", woodDk = "#a65b1d", iron = "#1d1c20";
  const planks = x0 => [92,99,106,113,120].map(y => `<path d="M${x0} ${y}H${x0+52}" stroke="${woodDk}" stroke-width=".9" opacity=".8"/>`).join("") +
    `<circle cx="${x0+14}" cy="103" r="1" fill="${woodDk}"/><circle cx="${x0+38}" cy="116" r="1.2" fill="${woodDk}"/>`;
  const bars = x0 => Array.from({length:14}, (_,i) => `<path d="M${x0+2+i*3.7} 52V86" stroke="${iron}" stroke-width="1.3"/>`).join("");
  const stall = (x0, head) => `
    <rect x="${x0}" y="50" width="52" height="36" fill="${night ? "#2b2533" : "#5c4330"}"/>
    ${bars(x0)}
    <rect x="${x0}" y="86" width="52" height="38" fill="${wood}"/>${planks(x0)}
    <rect x="${x0}" y="49" width="52" height="75" fill="none" stroke="${iron}" stroke-width="2.4"/>
    <path d="M${x0} 86H${x0+52}" stroke="${iron}" stroke-width="2.6"/>
    ${head}
    <path transform="translate(${x0+5} 93) scale(.4)" d="M8 12C10 9 14 8 18 9L26 9C28 6 30 3 33 1L34 -2L35.5 1L38 4C38.5 6 37 6.5 35 6L32 10C31 13 31 16 30 18L31.5 28L29.5 28L28 19C25 20 21 20 18 20L15.5 28L13.5 28L14.5 19C12 18 10.5 16 10 14C8.5 18 6 21 2 23C4.5 19 6 15 8 12Z" fill="${iron}"/>
    <rect x="${x0+5}" y="105" width="14" height="3.6" rx=".6" fill="${iron}"/>`;
  const greyHead = `<g transform="translate(22 58) scale(.92)">
    <path d="M9 2C5 3 3 7 4 12C5 18 7 26 9 33C11 36 17 36 18 33C20 26 21 18 21 12C21 6 18 2 14 2Z" fill="#e9e7e2"/>
    <path d="M7 1L8.5 -5L11 1.5ZM16 1.5L18.5 -5L20 1.2Z" fill="#dcdad5"/>
    <ellipse cx="13.5" cy="31" rx="5.5" ry="4.5" fill="#7a7a7f" opacity=".75"/>
    <circle cx="8.2" cy="11" r="1.3" fill="#1a1416"/><circle cx="18.8" cy="11" r="1.3" fill="#1a1416"/></g>`;
  const pintoHead = `<g transform="translate(82 58) scale(.92)">
    <path d="M9 2C5 3 3 7 4 12C5 18 7 26 9 31C11 34 17 34 18 31C20 26 21 18 21 12C21 6 18 2 14 2Z" fill="#a8531f"/>
    <path d="M7 1L8.5 -5L11 1.5ZM16 1.5L18.5 -5L20 1.2Z" fill="#94461a"/>
    <path d="M11 6C12 14 11.5 22 11 31H16C15.5 22 15 14 16 6Z" fill="#fbf7f1"/>
    <path d="M6 1C9 -2 15 -2 20 1C18 6 14 4 13 8C11 4 8 6 6 1Z" fill="#e4b47a"/>
    <path d="M5.5 9H21.5M8 25C11 23.5 16 23.5 19 25" stroke="#1c1b1e" stroke-width="1.2" fill="none"/>
    <circle cx="8.2" cy="12" r="1.3" fill="#1a1416"/><circle cx="18.8" cy="12" r="1.3" fill="#1a1416"/></g>`;
  const lantern = x => `<g transform="translate(${x} 40)">
    ${night ? `<circle cy="8" r="11" fill="#ffd56b" opacity=".45" filter="url(#glB)"/>` : ""}
    <path d="M-1 0H1V3H-1Z" fill="${iron}"/><path d="M-3.4 3H3.4L2.6 4.6H-2.6Z" fill="${iron}"/>
    <path d="M-2.6 4.6H2.6L2 11H-2Z" fill="${night ? "#ffe39a" : "#cfd3d6"}" stroke="${iron}" stroke-width=".9"/>
    <path d="M-2.6 11H2.6L1.6 12.6H-1.6Z" fill="${iron}"/></g>`;
  const flag = (x, c) => `<g transform="translate(${x} 23)"><path d="M0 0V3" stroke="#777" stroke-width=".5"/>${c}</g>`;
  return `<svg class="barn" viewBox="0 0 132 130" aria-hidden="true">
    <defs><filter id="glB" x="-1" y="-1" width="3" height="3"><feGaussianBlur stdDeviation="3"/></filter></defs>
    <ellipse cx="66" cy="125" rx="64" ry="5" fill="#000" opacity=".2"/>
    <path d="M2 30L66 8L130 30V36H2Z" fill="#a9b1b6"/>
    ${Array.from({length:16}, (_,i) => `<path d="M${6+i*8} ${30 - (i<8 ? i : 15-i)*2.75 - 1}V35" stroke="#8b949a" stroke-width="1.1"/>`).join("")}
    <path d="M0 31L66 7L132 31" fill="none" stroke="#7d868c" stroke-width="2.4" stroke-linejoin="round"/>
    <rect x="2" y="35" width="128" height="4" fill="#5d666c"/>
    <path d="M10 39L40 46M40 39L10 46M92 39L122 46M122 39L92 46" stroke="#6f777c" stroke-width="1"/>
    ${flag(28, `<path d="M-4 3H4V9H-4Z" fill="#c8102e"/><path d="M-1.4 3H1.4V9H-1.4Z" fill="#fff"/>`)}
    ${flag(66, `<path d="M-4 3H4V9H-4Z" fill="#169b62"/><path d="M-1.3 3H1.3V9H-1.3Z" fill="#fff"/><path d="M1.3 3H4V9H1.3Z" fill="#ff883e"/>`)}
    ${flag(104, `<path d="M-4 3H4V9H-4Z" fill="#012169"/><path d="M-4 3L4 9M4 3L-4 9" stroke="#fff" stroke-width="1.4"/><path d="M0 3V9M-4 6H4" stroke="#c8102e" stroke-width="1.3"/>`)}
    ${stall(10, greyHead)}${stall(70, pintoHead)}
    <rect x="3" y="39" width="7" height="85" fill="${iron}"/><rect x="62.5" y="39" width="7.5" height="85" fill="${iron}"/><rect x="122" y="39" width="7" height="85" fill="${iron}"/>
    <rect x="64" y="66" width="4.5" height="6" rx=".6" fill="#dfe2e4"/>
    ${lantern(6.5)}${lantern(66.2)}${lantern(125.5)}
    <path d="M45 88c-3 6-3 14 1 20M47 88c-1 7 0 13 3 18" fill="none" stroke="#d64541" stroke-width="1.3"/>
    <path d="M46 88c2 6 1 12-1 17" fill="none" stroke="#4a6fd6" stroke-width="1.3"/>
    <circle cx="46" cy="87.5" r="1.1" fill="#9aa0a6"/>
  </svg>`;
}

function sceneArtHTML(scene){
  const art = scene === "arena" ? arenaArt() : scene === "starfield" ? starfieldArt() : pastureArt();
  return `<svg class="scene-bg" viewBox="0 0 1000 400" preserveAspectRatio="xMidYMax slice" aria-hidden="true">${art}</svg>` +
    layersHTML(scene) + barnArt(scene === "starfield");
}
/* ---------- moving scenery: tiled layers scroll past while the horse runs ----------
   Each layer is a repeat-x strip; nearer layers move faster (parallax).
   Speeds are multiples of the ground speed, which matches the hoof stride. */
const GROUND = 1.35;                       // horse widths per second while galloping
const svgTile = (w, h, body) => `url('data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`)}')`;
const wavyY = (x, w, base, a1, a2) => base + Math.sin(x / w * Math.PI * 4) * a1 + Math.sin(x / w * Math.PI * 6 + 1) * a2;
function band(w, h, top, a1, a2, fill){
  let d = `M0 ${h}`;
  for(let x = 0; x <= w; x += 10) d += `L${x} ${n1(wavyY(x, w, top, a1, a2))}`;
  return `<path d="${d}L${w} ${h}Z" fill="${fill}"/>`;
}
const tuft = (x, y, s, c) => `<path transform="translate(${n1(x)} ${n1(y)}) scale(${n1(s)})" d="M-6 0Q-5 -9 -8 -14Q-2 -8 0 0Q1 -11 4 -16Q4 -6 6 0Z" fill="${c}"/>`;
const daisy = (x, y, s, c) => `<g transform="translate(${n1(x)} ${n1(y)}) scale(${n1(s)})"><path d="M0 0V7" stroke="#4f9a45" stroke-width="1.3"/>` +
  `<circle r="2.7" cx="-2.1" fill="${c}"/><circle r="2.7" cx="2.1" fill="${c}"/><circle r="2.7" cy="-2.1" fill="${c}"/><circle r="2.7" cy="2.1" fill="${c}"/><circle r="1.6" fill="#f4a51c"/></g>`;
const glowFlower = (x, y, s, c) => `<g transform="translate(${n1(x)} ${n1(y)}) scale(${n1(s)})"><path d="M0 0Q1 6 0 12" stroke="#3d6b5a" stroke-width="1.3" fill="none"/>` +
  `<circle r="8" fill="${c}" opacity=".2"/>${[0,72,144,216,288].map(a=>`<ellipse rx="2.2" ry="4" cy="-3.4" transform="rotate(${a})" fill="${c}"/>`).join("")}<circle r="1.8" fill="#fff6c8"/></g>`;
function specks(w, h, n, seed, cols, y0, y1, big){
  const r = rng(seed); let s = "";
  for(let i = 0; i < n; i++){
    const x = 6 + r()*(w - 12), y = y0 + r()*(y1 - y0), k = (y - y0)/(y1 - y0 || 1);
    s += `<ellipse cx="${n1(x)}" cy="${n1(y)}" rx="${n1((1 + r()*1.6 + k*1.5) * big)}" ry="${n1((.6 + r()*.8 + k*.7) * big)}" fill="${cols[i % cols.length]}" opacity="${n1(.45 + r()*.45)}"/>`;
  }
  return s;
}
function hoofprints(w, y0, y1, seed, col){
  const r = rng(seed); let s = "";
  for(let x = 30; x < w - 30; x += 46 + r()*30){
    const y = y0 + r()*(y1 - y0);
    s += `<path d="M${n1(x-4)} ${n1(y)}a4 3.4 0 1 1 8 0" fill="none" stroke="${col}" stroke-width="1.8" opacity=".55"/>`;
  }
  return s;
}
function roadTile(w, h, st, seed){
  const top = 14, bot = h - 8;
  let edge = `M0 ${top}`;
  for(let x = 0; x <= w; x += 10) edge += `L${x} ${n1(top + Math.sin(x / w * Math.PI * 2) * 3)}`;
  let lower = `L${w} ${bot}`;
  for(let x = w; x >= 0; x -= 10) lower += `L${x} ${n1(bot + Math.sin(x / w * Math.PI * 4 + 2) * 3)}`;
  const shape = edge + lower + "Z";
  return `<defs><linearGradient id="rg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${st.hi}"/><stop offset=".5" stop-color="${st.fill}"/><stop offset="1" stop-color="${st.edge}"/></linearGradient></defs>` +
    `<path d="${shape}" fill="url(#rg)"/><path d="${edge}" fill="none" stroke="${st.edge}" stroke-width="2.4"/>` +
    specks(w, h, 70, seed, [st.dots, st.edge, st.hi], top + 6, bot - 6, 1) + hoofprints(w, top + 18, bot - 14, seed + 1, st.edge) +
    (st.grass ? Array.from({length:12}, (_, i) => tuft(14 + i * (w - 28) / 11, top + 3, .55 + (i % 3) * .15, st.grass)).join("") : "");
}
function sceneLayers(scene){
  const L = (sp, pos, w, h, body) => ({ sp, pos, w, h, body });
  if(scene === "arena"){
    const cols = ["#e5484d","#3a6fd8","#ffd43b","#2fb37a","#f08c2e","#9b59b6"];
    let wall = `<rect y="10" width="500" height="50" fill="#f7f7f2"/><path d="M0 16H500M0 56H500" stroke="#d9d9d0" stroke-width="2"/>`;
    for(let i = 0; i < 4; i++) wall += `<rect x="${i*125+8}" y="22" width="109" height="26" rx="3" fill="${["#2f7fe0","#2fb37a","#f08c2e","#9b59b6"][i]}"/><rect x="${i*125+32}" y="31" width="62" height="7" rx="3.5" fill="#fff" opacity=".75"/>`;
    for(let x = 0; x < 500; x += 25) wall += `<path d="M${x} 2l12.5 0l-6.25 11Z" fill="${cols[(x/25) % 6]}"/>`;
    wall += `<path d="M0 2H500" stroke="#888" stroke-width="1"/>`;
    const rail = `<rect y="8" width="300" height="14" fill="#fff"/><rect y="20" width="300" height="3" fill="#d6cbb4"/><rect x="70" y="4" width="8" height="22" fill="#e9e3d6"/><rect x="220" y="4" width="8" height="22" fill="#e9e3d6"/>`;
    return [
      L(.3,  "top:44.5%;height:12%", 500, 60, wall),
      L(.6,  "top:59%;height:5%", 300, 30, rail),
      L(1,   "top:64%;height:36%", 360, 220, specks(360, 220, 120, 31, ["#d8ac6c","#c9965a","#f6e3bd"], 6, 214, 1) + hoofprints(360, 30, 200, 32, "#c48f52")),
      L(1.4, "bottom:0;height:12%", 600, 80, specks(600, 80, 26, 33, ["#c9965a","#e7c48c"], 20, 74, 2.2)),
    ];
  }
  if(scene === "starfield"){
    let sil = "";
    const r = rng(41);
    for(let x = 40; x < 860; x += 90 + r()*80){ const s = .6 + r()*.6;
      sil += `<g transform="translate(${n1(x)} 160) scale(${n1(s)})"><path d="M-3 0V-40H3V0Z" fill="#221c4f"/><circle cy="-58" r="26" fill="#2a2260"/><circle cx="-16" cy="-44" r="18" fill="#2a2260"/><circle cx="16" cy="-46" r="19" fill="#2a2260"/></g>`; }
    const r2 = rng(42), fc = ["#ff8fd0","#8fd0ff","#ffe08f","#c8a6ff","#ffffff"];
    let mid = "", fg = "";
    for(let i = 0; i < 26; i++) mid += glowFlower(12 + r2()*576, 20 + r2()*44, .55 + r2()*.35, fc[i % 5]);
    for(let i = 0; i < 9; i++) fg += glowFlower(30 + r2()*640, 50 + r2()*36, 2 + r2()*1.2, fc[(i + 2) % 5]);
    return [
      L(.06, "top:39%;height:20%", 900, 160, sil),
      L(.5,  "top:58%;height:12%", 600, 70, mid),
      L(1,   "top:68.5%;height:21%", 400, 120, roadTile(400, 120, { fill:"#b8a3e6", edge:"#8f78cf", hi:"#d9ccff", dots:"#fff6c8" }, 43)),
      L(1.4, "bottom:0;height:15%", 700, 100, fg),
    ];
  }
  // pasture
  const r = rng(51);
  let hills = band(800, 160, 64, 14, 7, "#b5e09a") + band(800, 160, 96, 9, 6, "#a3d98a");
  for(const [x, s] of [[110,.32],[150,.26],[420,.3],[640,.34],[676,.24]])
    hills += tree(x, n1(wavyY(x, 800, 96, 9, 6)) + 4, s, ["#5aa04a","#6fb85a","#8ed174"]);
  let fence = `<path d="M0 24H240M0 40H240" stroke="#b07c47" stroke-width="5"/>`;
  for(const x of [56, 176]) fence += `<rect x="${x}" y="10" width="8" height="46" rx="2" fill="#9a6a3c"/><rect x="${x}" y="10" width="3" height="46" fill="#b98a58"/>`;
  fence += tuft(20, 58, .7, "#6fbb5a") + tuft(120, 58, .8, "#6fbb5a") + tuft(210, 58, .6, "#6fbb5a");
  const tcol = ["#3f8a3a","#55a646","#7cc65e"];
  const trees = tree(210, 312, 1.2, tcol) + tree(280, 316, .82, tcol) + tree(860, 314, 1.0, tcol) +
    `<ellipse cx="560" cy="312" rx="56" ry="26" fill="#4f9c43"/><ellipse cx="540" cy="300" rx="30" ry="20" fill="#68b357"/><ellipse cx="1180" cy="314" rx="44" ry="22" fill="#4f9c43"/><ellipse cx="1196" cy="302" rx="24" ry="16" fill="#68b357"/>`;
  let meadow = "";
  for(let i = 0; i < 20; i++) meadow += tuft(10 + r()*480, 20 + r()*38, .5 + r()*.4, "#5fb04f");
  for(let i = 0; i < 16; i++) meadow += daisy(10 + r()*480, 18 + r()*36, .7 + r()*.3, ["#fff","#ffe066","#ff8fab","#c3a6ff"][i % 4]);
  let fg = "";
  for(let i = 0; i < 16; i++) fg += tuft(20 + r()*660, 84 + r()*6, 2 + r()*1.4, ["#4fa443","#5fb54f","#3f9638"][i % 3]);
  for(let i = 0; i < 9; i++) fg += daisy(30 + r()*640, 60 + r()*22, 2.2 + r()*1, ["#fff","#ffe066","#ff8fab","#c3a6ff"][i % 4]);
  return [
    L(.06, "top:42%;height:20%", 800, 160, hills),
    L(.2,  "top:27%;height:36%", 1400, 320, trees),
    L(.45, "top:52%;height:10%", 240, 60, fence),
    L(.7,  "top:60%;height:9%", 500, 60, meadow),
    L(1,   "top:68.5%;height:21%", 400, 120, roadTile(400, 120, { fill:"#e8cb92", edge:"#c99f5d", hi:"#f6e2b8", dots:"#c7a36a", grass:"#6fbb5a" }, 53)),
    L(1.4, "bottom:0;height:14%", 700, 90, fg),
  ];
}
function layersHTML(scene){
  return sceneLayers(scene).map(l =>
    `<div class="px" data-sp="${l.sp}" data-tw="${l.w}" data-th="${l.h}" style="${l.pos};background-image:${svgTile(l.w, l.h, l.body)}"></div>`).join("");
}
const PX = { layers:[], sw:1, ww:1, last:0 };
const REDUCED = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
function sizeParallax(){
  const sc = $("scene"), wrap = $("horseWrap");
  PX.sw = (sc && sc.clientWidth) || 800;
  PX.ww = (wrap && wrap.clientWidth) || PX.sw * .3;
  PX.layers.forEach(l => { l.w = l.tw * ((l.el.clientHeight || 1) / l.th); });
}
function cacheParallax(){
  PX.layers = [...document.querySelectorAll("#sceneArt .px")].map(el =>
    ({ el, sp:+el.dataset.sp, tw:+el.dataset.tw, th:+el.dataset.th, w:0, off:0 }));
  sizeParallax();
}
const groundPctPerSec = () => GROUND * PX.ww / PX.sw * 100 * (REDUCED ? .4 : 1);
function scrollScenery(now){
  const dt = Math.min(.05, Math.max(0, (now - (PX.last || now)) / 1000)); PX.last = now;
  if(!runBlend) return;
  const g = GROUND * PX.ww * (REDUCED ? .4 : 1) * runBlend * dt;
  for(const l of PX.layers){
    l.off += l.sp * g; if(l.w > 1) l.off %= l.w;
    l.el.style.backgroundPosition = `${(-l.off).toFixed(1)}px 0`;
  }
}

function shade(hex, amt){
  const n = parseInt(hex.slice(1), 16);
  const c = v => Math.max(0, Math.min(255, v + amt));
  return "#" + [c(n>>16), c(n>>8&255), c(n&255)].map(v=>v.toString(16).padStart(2,"0")).join("");
}


/* ---------- day rollover, coins, little helpers ---------- */
function ensureToday(){
  if(S.today !== DAY()){ S.today = DAY(); S.roundsToday = 0; S.gamesToday = 0; save(); }
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function toast(msg, ms){
  const t = $("toast"); t.textContent = msg; t.hidden = false;
  clearTimeout(toast.tm); toast.tm = setTimeout(() => t.hidden = true, ms || 2200);
}
function addCoins(n){ S.coins = clamp(S.coins + n, 0, 99999); }
const gamesLeft = () => S.settings.gameLimit >= 99 ? Infinity : Math.max(0, S.settings.gameLimit - S.gamesToday);

/* ---------- horse care: fullness, cleanliness, mood, bond ---------- */
const DECAY = { full:3, clean:2, mood:2.5 };          // points lost per hour
const BOND_LV = [0, 30, 80, 150, 250, 400, 600, 850, 1150, 1500];
const BOND_TITLE = ["剛認識", "認得你了", "好朋友", "好夥伴", "很有默契", "最佳拍檔", "心有靈犀", "形影不離", "一輩子的朋友", "傳說搭檔"];
const CARE_BOND_CAP = 30;                              // bond from feeding/brushing/petting per horse per day
function careOf(id){
  let c = S.care[id];
  if(!c) c = S.care[id] = { full:80, clean:80, mood:85, bond:0, t:Date.now(), bd:DAY(), bt:0 };
  const hrs = (Date.now() - c.t) / 3600000;
  if(hrs > 0.02){
    for(const k in DECAY) c[k] = clamp(c[k] - DECAY[k] * hrs, 5, 100);
    c.t = Date.now();
  }
  if(c.bd !== DAY()){ c.bd = DAY(); c.bt = 0; }
  return c;
}
const bondLevel = b => BOND_LV.filter(x => b >= x).length;            // 1..10
function gainBond(id, n, fromCare){
  const c = careOf(id);
  if(fromCare){ n = Math.max(0, Math.min(n, CARE_BOND_CAP - c.bt)); c.bt += n; }
  if(!n) return;
  const before = bondLevel(c.bond);
  c.bond += n;
  const after = bondLevel(c.bond);
  if(after > before){
    addCoins(20);
    setTimeout(() => toast(`💖 和${displayName(horseById(id))}變成「${BOND_TITLE[after-1]}」了！獎勵 20 金幣`, 3200), 400);
  }
}
function changeStats(id, d){
  const c = careOf(id);
  for(const k in d) c[k] = clamp(c[k] + d[k], 5, 100);
}
function moodFace(c){
  const avg = (c.full + c.clean + c.mood) / 3;
  return avg >= 75 ? "😄" : avg >= 55 ? "🙂" : avg >= 35 ? "😐" : "🥺";
}
function horseWish(c, name){
  if(c.full < 40) return `${name}的肚子咕嚕咕嚕叫，想吃東西`;
  if(c.clean < 40) return `${name}身上癢癢的，想要刷毛`;
  if(c.mood < 40) return `${name}有點無聊，想跟你玩`;
  if(c.full < 70) return `${name}想吃點心`;
  if(c.clean < 70) return `${name}身上有點灰塵`;
  return `${name}今天很開心！`;
}

/* ---------- home: the stall ---------- */
function stallArt(){
  const planks = Array.from({length:8}, (_,i) => `<rect x="0" y="${200+i*16}" width="600" height="15" fill="${i%2?"#c9762f":"#c46f2a"}"/><path d="M0 ${215+i*16}H600" stroke="#a65b1d" stroke-width="1.2"/>`).join("");
  const bars = Array.from({length:40}, (_,i) => `<path d="M${8+i*15} 44V196" stroke="#1d1c20" stroke-width="4"/>`).join("");
  const straw = Array.from({length:70}, (_,i) => { const x = (i*53)%600, y = 300 + (i*17)%46, a = (i*37)%50 - 25;
    return `<path d="M${x} ${y}l${(30*Math.cos(a/57)).toFixed(1)} ${(6*Math.sin(a/57)).toFixed(1)}" stroke="${i%3?"#e8c36a":"#d1a84a"}" stroke-width="3" stroke-linecap="round"/>`; }).join("");
  return `<svg viewBox="0 0 600 340" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
    <rect width="600" height="200" fill="#5c4330"/><rect y="40" width="600" height="160" fill="#a8d5f2"/>
    <path d="M0 150Q120 110 240 140T480 130T600 140V200H0Z" fill="#9fd08a"/>
    ${bars}<rect y="36" width="600" height="10" fill="#1d1c20"/><rect y="194" width="600" height="8" fill="#1d1c20"/>
    ${planks}
    <rect y="300" width="600" height="40" fill="#caa65a"/>${straw}
    <g transform="translate(470 228)"><rect width="88" height="46" rx="8" fill="#7a4a24"/><rect x="6" y="6" width="76" height="16" rx="6" fill="#e2b85a"/>
      <text x="44" y="38" font-size="12" text-anchor="middle" fill="#fff" font-weight="700">飼料槽</text></g>
    <g transform="translate(36 222)"><rect width="62" height="30" rx="5" fill="#1d1c20"/><text x="31" y="20" font-size="13" text-anchor="middle" fill="#fff" font-weight="700" id="plateText"></text></g>
  </svg>`;
}
let brushing = null;          // { spots:[...], start:clean }
function renderHome(){
  ensureToday();
  const h = horseById(S.currentHorse), c = careOf(h.id), name = displayName(h);
  // horse picker
  $("horsePicker").innerHTML = S.ownedHorses.map(id => {
    const hh = horseById(id), cc = careOf(id);
    return `<button class="pick ${id===h.id?"active":""}" data-pick="${id}" type="button" aria-label="${displayName(hh)}">
      <span class="pick-face">${moodFace(cc)}</span>${displayName(hh)}</button>`;
  }).join("") + `<button class="pick add" data-goto="shop" type="button">＋ 買新馬</button>`;
  const art = $("stallArt");
  if(!art.firstChild) art.innerHTML = stallArt();
  const plate = art.querySelector("#plateText"); if(plate) plate.textContent = name.slice(0, 4);
  const key = h.id + "|" + name + "|" + JSON.stringify(gearOf(h.id));
  const wrap = $("homeHorse");
  if(wrap.dataset.key !== key){ wrap.innerHTML = horseSVG(h, { equipped: gearOf(h.id) }); wrap.dataset.key = key; }
  wrap.classList.toggle("sad", c.mood < 40);
  $("homeName").textContent = name;
  const lv = bondLevel(c.bond);
  $("homeBond").textContent = "💖".repeat(Math.min(lv, 5)) + (lv > 5 ? ` ×${lv}` : "") + `　${BOND_TITLE[lv-1]}`;
  const next = BOND_LV[lv];
  $("bondBar").style.width = (next ? (c.bond - BOND_LV[lv-1]) / (next - BOND_LV[lv-1]) * 100 : 100) + "%";
  $("bondHint").textContent = next ? `再 ${Math.ceil(next - c.bond)} 點感情升級` : "感情已經滿級了！";
  [["full","飽足"],["clean","乾淨"],["mood","心情"]].forEach(([k]) => {
    const v = Math.round(c[k]);
    const bar = $("bar-" + k); bar.style.width = v + "%";
    bar.className = v < 40 ? "low" : v < 70 ? "mid" : "";
    $("val-" + k).textContent = v;
  });
  $("bubble").textContent = brushing ? "好舒服～繼續刷！" : horseWish(c, name);
  $("careLeft").textContent = c.bt >= CARE_BOND_CAP ? "今天照顧得很棒！感情點數明天再加" : "";
  // food tray
  $("foodTray").innerHTML = FOODS.map(f => {
    const n = f.id === "hay" ? "∞" : (S.food[f.id] || 0);
    return `<button class="food" data-feed="${f.id}" type="button" ${f.id!=="hay" && !S.food[f.id] ? "disabled" : ""}>
      <span>${f.emoji}</span>${f.name}<small>${n}</small></button>`;
  }).join("") + `<button class="food more" data-goto="shop" type="button"><span>🛒</span>買食物</button>`;
  // wardrobe: everything owned can be worn by any horse
  const g = gearOf(h.id);
  $("wardrobe").innerHTML = S.ownedEquip.length
    ? S.ownedEquip.map(id => { const e = EQUIPMENT.find(x => x.id === id); if(!e) return "";
        const on = g[e.slot] === e.id;
        return `<button class="gear ${on?"on":""}" data-wear="${e.id}" type="button" title="${SLOT_NAME[e.slot]}">${e.emoji}<small>${on?"脫下":e.name}</small></button>`; }).join("")
    : `<p class="hint">還沒有裝備，可以玩小遊戲賺金幣，到商店買。</p>`;
  $("brushBtn").textContent = brushing ? "刷好了" : "🪮 刷毛";
}
function floatFx(text){
  const el = document.createElement("div");
  el.className = "fx"; el.textContent = text;
  el.style.left = (38 + Math.random()*24) + "%";
  $("fx").appendChild(el); setTimeout(() => el.remove(), 1400);
}
function feed(fid){
  const f = FOODS.find(x => x.id === fid), id = S.currentHorse, c = careOf(id);
  if(!f) return;
  if(f.id !== "hay" && !S.food[f.id]) return;
  if(c.full >= 95 && f.id !== "sugar"){ toast(`${displayName(horseById(id))}吃飽了，等一下再餵`); return; }
  if(f.id !== "hay") S.food[f.id]--;
  changeStats(id, { full:f.full, mood:f.mood });
  gainBond(id, f.bond, true);
  floatFx(`${f.emoji} 好吃！`); beep(520, .08);
  $("homeHorse").classList.remove("munch"); void $("homeHorse").offsetWidth; $("homeHorse").classList.add("munch");
  save(); renderHome(); renderTop();
}
function pet(){
  const id = S.currentHorse;
  changeStats(id, { mood:5 }); gainBond(id, 1, true);
  floatFx("💖"); neigh(); save(); renderHome();
}
// brushing: dust spots sit on the horse's body; rub them away with a finger or the mouse
function startBrush(){
  const c = careOf(S.currentHorse);
  if(c.clean >= 97){ toast("牠已經很乾淨了！"); return; }
  const n = clamp(Math.round((100 - c.clean) / 7) + 3, 4, 14);
  const spots = [];
  for(let i = 0; i < n; i++){
    const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random());
    const x = 168 + Math.cos(a) * r * 58, y = 84 + Math.sin(a) * r * 17;      // horse body in its viewBox
    spots.push({ x: x / 306 * 100, y: (y + 34) / 228 * 100 });
  }
  brushing = { spots, start: c.clean, done: 0 };
  $("dirt").innerHTML = spots.map((s,i) => `<i data-i="${i}" style="left:${s.x.toFixed(1)}%;top:${s.y.toFixed(1)}%"></i>`).join("");
  $("homeStage").classList.add("brushing");
  renderHome();
}
function stopBrush(){
  brushing = null; $("dirt").innerHTML = ""; $("homeStage").classList.remove("brushing"); $("brushCursor").hidden = true;
  renderHome();
}
function rubAt(clientX, clientY){
  if(!brushing) return;
  const cur = $("brushCursor"), st = $("homeStage").getBoundingClientRect();
  cur.hidden = false; cur.style.left = (clientX - st.left) + "px"; cur.style.top = (clientY - st.top) + "px";
  document.querySelectorAll("#dirt i:not(.gone)").forEach(el => {
    const r = el.getBoundingClientRect();
    if(Math.hypot(r.left + r.width/2 - clientX, r.top + r.height/2 - clientY) < Math.max(26, r.width)){
      el.classList.add("gone"); brushing.done++;
      const id = S.currentHorse;
      changeStats(id, { clean: (100 - brushing.start) / brushing.spots.length + 1 });
      if(brushing.done === brushing.spots.length){
        changeStats(id, { clean:100, mood:6 }); gainBond(id, 4, true);
        floatFx("✨ 亮晶晶！"); neigh(); save();
        setTimeout(stopBrush, 500);
      }else beep(700 + brushing.done * 30, .04);
      renderHome();
    }
  });
}

/* ---------- focus track (the old pomodoro, now one activity) ---------- */
let phase = "idle"; // idle | focus | break | paused-focus | paused-break | done
let endAt = 0, remainingMs = 0, rafId = null, tapJumpUntil = 0, runBlend = 0;
const focusMs = () => S.settings.focusMin * 60000;
const breakMs = () => S.settings.breakMin * 60000;
const isRunning = () => phase === "focus" || phase === "break";
const isLocked = () => phase === "focus" || phase === "paused-focus";   // the break is free time: the stable is open
const roundCoins = () => S.settings.focusMin * 3;

function progressNow(){
  if(phase === "idle") return 0;
  if(phase === "done") return 1;
  const total = (phase.includes("break")) ? breakMs() : focusMs();
  const rem = isRunning() ? Math.max(0, endAt - performance.now()) : remainingMs;
  return Math.min(1, Math.max(0, 1 - rem / total));
}
function jumpAmount(p){
  if(performance.now() < tapJumpUntil){
    const t = 1 - (tapJumpUntil - performance.now()) / 700;
    return Math.sin(Math.PI * Math.min(1, Math.max(0, t)));
  }
  if(S.settings.scene !== "arena" || phase !== "focus" && !phase.startsWith("paused")) return 0;
  const T = focusMs() / 1000;
  for(const h of HURDLES){
    const d = (p - h) * T / 0.45;
    if(Math.abs(d) < 1) return Math.sin(Math.PI * (d + 1) / 2);
  }
  return 0;
}
function renderTop(){
  $("coins").textContent = S.coins;
  $("todayRounds").textContent = S.roundsToday;
  const left = gamesLeft();
  $("gamesLeftTop").textContent = left === Infinity ? "∞" : left;
}
function render(){
  renderTop();
  const h = horseById(S.currentHorse);
  $("horseNameLabel").textContent = displayName(h);
  $("roundReward").textContent = `專心跑完一輪可以拿 ${roundCoins()} 金幣，${displayName(h)}也會更親近你。`;
  const p = progressNow();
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

  const jump = jumpAmount(p);
  const now = performance.now();
  const runTarget = isRunning() ? 1 : 0;
  runBlend += (runTarget - runBlend) * 0.12;
  if(Math.abs(runTarget - runBlend) < 0.01) runBlend = runTarget;
  const x = 8 + p * 22;
  const roadY = 13.5;
  const wrap = $("horseWrap");
  wrap.style.left = x + "%";
  wrap.style.bottom = (roadY + jump * 26) + "%";
  wrap.style.transform = `rotate(${-jump * 7}deg)`;
  const horseKey = h.id + "|" + displayName(h) + "|" + JSON.stringify(gearOf(h.id));
  if(wrap.dataset.key !== horseKey){
    wrap.innerHTML = horseSVG(h, { equipped: gearOf(h.id) });
    wrap.dataset.key = horseKey;
  }
  poseHorseEl(wrap.firstElementChild, now / HORSE_CYCLE_MS, runBlend, jump, now / 1000);
  $("jumpLabel").hidden = !(jump > 0.55 && S.settings.scene === "arena");
  const dust = $("dust");
  dust.style.left = (x + 1) + "%"; dust.style.bottom = (roadY + 1) + "%";
  dust.classList.toggle("on", runBlend > 0.5 && jump < 0.2);

  const scene = $("scene");
  scene.className = "scene " + S.settings.scene;
  const art = $("sceneArt");
  if(art && art.dataset.scene !== S.settings.scene){
    art.innerHTML = sceneArtHTML(S.settings.scene);
    art.dataset.scene = S.settings.scene;
    cacheParallax();
    $("hurdles").innerHTML = S.settings.scene === "arena"
      ? HURDLES.map((hp,i)=>`<div class="hurdle"><span class="post"></span>${
          [0,1,2].map(k=>`<i style="background:repeating-linear-gradient(90deg,${i%2?"#3a6fd8":"#d64541"} 0 8px,#fff 8px 16px)"></i>`).join("")}</div>`).join("")
      : "";
    $("waypoints").innerHTML = `<div class="minimap"><span class="mm-line"></span>` +
      (S.settings.scene === "arena"
        ? HURDLES.map(hp => `<span class="mm-mark" style="left:${hp*100}%">🚧</span>`).join("")
        : `<span class="mm-mark mm-half" style="left:50%">半路</span>`) +
      `<span class="mm-barn">🏠</span><span class="mm-horse" id="mmHorse">🐴</span></div>`;
  }
  scrollScenery(now);
  const T = (phase.includes("break") ? breakMs() : focusMs()) / 1000, gp = groundPctPerSec();
  document.querySelectorAll("#hurdles .hurdle").forEach((el, i) => {
    el.style.left = (x + 21 + (HURDLES[i] - p) * T * gp).toFixed(2) + "%";
  });
  const barn = art && art.querySelector(".barn");
  if(barn) barn.style.left = Math.min(400, x + 31 + (1 - p) * T * gp).toFixed(2) + "%";
  const mm = $("mmHorse"); if(mm) mm.style.left = (p * 100).toFixed(2) + "%";
  document.querySelectorAll("[data-scene]").forEach(b =>
    b.classList.toggle("active", b.dataset.scene === S.settings.scene));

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
    ensureToday();
    const earned = roundCoins(), id = S.currentHorse;
    addCoins(earned); S.roundsTotal++; S.roundsToday++;
    changeStats(id, { full:-12, clean:-18, mood:15 });   // a run makes the horse happy, hungry and dusty
    gainBond(id, 12, false);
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
    `${displayName(h)}跑回馬廄了！專心 ${S.settings.focusMin} 分鐘，完成今天第 ${S.roundsToday} 輪，拿到 ${earned} 金幣 🪙。牠跑得有點餓、身上沾了灰塵，休息時可以回馬廄照顧牠。`;
  const btn = $("notifyBtn"), hint = $("notifyHint");
  const hasContact = [S.settings.dad, S.settings.mom].some(x => (x||"").trim());
  if(S.settings.notify && hasContact){
    btn.hidden = false;
    btn.href = smsLink(`我完成了！專心 ${S.settings.focusMin} 分鐘，完成今天第 ${S.roundsToday} 輪，拿到 ${earned} 金幣 🪙`);
    hint.textContent = "點了會打開「訊息」App，內容已經寫好，再按傳送就好。";
  }else{
    btn.hidden = true;
    hint.textContent = S.settings.notify ? "想通知爸媽的話，先在家長設定填爸爸或媽媽的電話。" : "";
  }
  $("doneModal").hidden = false;
}

/* ---------- attention mini-games ----------
   Each one is about a minute and trains one skill seen in children's attention-training research:
   Schulte table (visual search / sustained focus), go/no-go (holding back an impulse),
   Corsi blocks (remembering an order), pairs (visual memory). */
const GAMES = [
  { id:"schulte", name:"數字馬場", emoji:"🔢", skill:"眼睛專心找",
    how:"照 1、2、3… 的順序，一個一個點乾草堆上的數字。越快越好，點錯沒關係，繼續找。", best:"秒", lower:true },
  { id:"gonogo", name:"紅蘿蔔快手", emoji:"🥕", skill:"忍住不亂點",
    how:"洞裡跑出 🥕 或 🍎 就快點！跑出 🪨 石頭或 🐝 蜜蜂要忍住，不能點。", best:"分" },
  { id:"corsi", name:"馬蹄記憶", emoji:"🐾", skill:"記住順序",
    how:"小馬會依序踩亮幾堆乾草，看完後照一樣的順序點出來。答對會越來越長。", best:"步" },
  { id:"pairs", name:"馬兒配對", emoji:"🃏", skill:"記住位置",
    how:"翻開兩張卡，一樣就配對成功。記住每張卡的位置，用越少步數越厲害。", best:"步", lower:true },
];
let game = null;                 // running game state
const gTimers = [];
function gLater(fn, ms){ const t = setTimeout(fn, ms); gTimers.push(t); return t; }
function gClear(){ while(gTimers.length) clearTimeout(gTimers.pop()); cancelAnimationFrame(gClear.raf); const b = $("gameBoard"); if(b){ b._pd = null; b.onclick = null; } }

function renderGames(){
  ensureToday();
  const left = gamesLeft();
  $("gamesLeft").textContent = left === Infinity ? "今天可以一直玩。" : left ? `今天還可以玩 ${left} 次。` : "今天的小遊戲玩完了，明天再來！想賺更多金幣，可以去專心跑道。";
  $("gameMenu").innerHTML = GAMES.map(g => {
    const b = g.id === "schulte"
      ? (S.best.schulte4 != null || S.best.schulte5 != null ? `4×4 ${S.best.schulte4 ?? "—"}／5×5 ${S.best.schulte5 ?? "—"}` : null)
      : S.best[g.id];
    return `<div class="card game-card"><div class="game-emoji">${g.emoji}</div><h3>${g.name}</h3>
      <p class="skill">練習：${g.skill}</p><p class="hint">${g.how}</p>
      <p class="best">${b != null ? `最佳紀錄：${b} ${g.best}` : "還沒有紀錄"}</p>
      ${g.id === "schulte" ? `<div class="two"><button data-play="schulte:4" ${left?"":"disabled"} type="button">4×4 暖身</button><button data-play="schulte:5" ${left?"":"disabled"} type="button">5×5 挑戰</button></div>`
        : `<button data-play="${g.id}" ${left?"":"disabled"} type="button">開始</button>`}
    </div>`;
  }).join("");
}
function openGame(id, opt){
  if(!gamesLeft()) return;
  const g = GAMES.find(x => x.id === id);
  $("gameMenuWrap").hidden = true; $("gameStage").hidden = false;
  $("gameTitle").textContent = `${g.emoji} ${g.name}`;
  $("gameHow").textContent = g.how;
  $("gameInfo").textContent = "";
  $("gameBoard").className = "game-board";
  $("gameBoard").innerHTML = `<button class="primary big" id="gameGo" type="button">準備好了，開始！</button>`;
  $("gameResult").hidden = true;
  $("gameGo").addEventListener("click", () => {
    ensureToday(); S.gamesToday++; save(); renderTop();
    $("gameBoard").className = "game-board " + id;
    ({ schulte:startSchulte, gonogo:startGoNoGo, corsi:startCorsi, pairs:startPairs })[id](opt);
  });
  game = { id, opt };
}
function closeGame(){
  gClear(); game = null;
  $("gameStage").hidden = true; $("gameMenuWrap").hidden = false; renderGames();
}
function endGame(score, coins, detail){
  gClear();
  const g = GAMES.find(x => x.id === game.id);
  const key = game.id === "schulte" ? "schulte" + game.opt : game.id;
  const prev = S.best[key];
  const better = prev == null || (g.lower ? score < prev : score > prev);
  if(better) S.best[key] = score;
  (S.hist[key] = S.hist[key] || []).push({ d: new Date().toISOString().slice(0,10), s: score });
  if(S.hist[key].length > 20) S.hist[key].shift();
  addCoins(coins); gainBond(S.currentHorse, 3, false); changeStats(S.currentHorse, { mood:4 });
  save(); renderTop();
  $("gameResult").hidden = false;
  $("gameResult").innerHTML = `<div class="modal-emoji">${better && prev != null ? "🏆" : "🎉"}</div>
    <h3>${score} ${g.best}${better && prev != null ? "，打破紀錄了！" : ""}</h3>
    <p>${detail}</p><p class="coins-won">拿到 ${coins} 金幣 🪙</p>
    ${parentNotifyHTML(`我玩了「${g.name}」，成績 ${score} ${g.best}${better && prev != null ? "，打破紀錄了" : ""}，拿到 ${coins} 金幣 🪙`)}
    <div class="controls">${gamesLeft() ? `<button class="primary" data-play="${game.id}${game.opt ? ":" + game.opt : ""}" type="button">再玩一次</button>` : ""}
    <button data-closegame type="button">回小遊戲</button><button data-goto="home" type="button">回馬廄</button></div>
    ${gamesLeft() ? "" : `<p class="hint">今天的小遊戲次數用完了。</p>`}`;
  neigh();
}
$("gameBoard").addEventListener("pointerdown", e => { const b = $("gameBoard"); if(b._pd) b._pd(e); });
function parentNotifyHTML(msg){
  if(!S.settings.notify) return "";
  const hasContact = [S.settings.dad, S.settings.mom].some(x => (x||"").trim());
  if(!hasContact) return `<p class="hint">想通知爸媽的話，先在家長設定填爸爸或媽媽的電話。</p>`;
  return `<a class="notify-btn" href="${smsLink(msg).replace(/"/g, "&quot;")}">用 iMessage 告訴爸媽 📱</a>
    <p class="hint">點了會打開「訊息」App，內容已經寫好，再按傳送就好。</p>`;
}
function shuffle(a){ for(let i = a.length - 1; i > 0; i--){ const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

// 1. Schulte table
function startSchulte(n){
  n = Number(n) || 5;
  const N = n * n, nums = shuffle(Array.from({length:N}, (_,i) => i + 1));
  let next = 1, miss = 0; const t0 = performance.now();
  const board = $("gameBoard");
  board.style.setProperty("--n", n);
  board.innerHTML = nums.map(v => `<button class="bale" data-v="${v}" type="button">${v}</button>`).join("");
  const info = () => { $("gameInfo").textContent = `找 ${next}　　⏱ ${((performance.now() - t0) / 1000).toFixed(1)} 秒`; };
  const loop = () => { info(); gClear.raf = requestAnimationFrame(loop); }; loop();
  board.onclick = e => {
    const b = e.target.closest(".bale"); if(!b || b.classList.contains("done")) return;
    if(+b.dataset.v === next){
      b.classList.add("done"); b.textContent = "🐾"; beep(600 + next * 8, .05); next++;
      if(next > N){
        board.onclick = null;
        const sec = Math.round((performance.now() - t0) / 100) / 10;
        const target = n === 5 ? 45 : 22;
        const coins = clamp(Math.round((n === 5 ? 10 : 6) + (target - sec) / (n === 5 ? 4 : 3) - miss), 3, 20);
        endGame(sec, coins, `${N} 個數字全部找到了，點錯 ${miss} 次。`);
      }
    }else{ miss++; b.classList.remove("shake"); void b.offsetWidth; b.classList.add("shake"); }
  };
}

// 2. Go / No-go
function startGoNoGo(){
  const board = $("gameBoard");
  board.innerHTML = Array.from({length:9}, (_,i) => `<div class="hole" data-h="${i}"><span></span></div>`).join("");
  const LEN = 45000, t0 = performance.now();
  let score = 0, hit = 0, goTotal = 0, held = 0, noTotal = 0, slip = 0, streak = 0, cur = null;
  const info = () => {
    const left = Math.max(0, Math.ceil((LEN - (performance.now() - t0)) / 1000));
    $("gameInfo").textContent = `得分 ${score}　　連續 ${streak}　　⏱ ${left}`;
  };
  const loop = () => { info(); gClear.raf = requestAnimationFrame(loop); }; loop();
  const pop = () => {
    const el = performance.now() - t0;
    if(el >= LEN){
      board._pd = null;
      const coins = clamp(Math.round(score * 0.45), 2, 20);
      endGame(score, coins, `點到 ${hit}/${goTotal} 個好吃的，忍住沒點石頭和蜜蜂 ${held}/${noTotal} 次。`);
      return;
    }
    const speed = 1 - Math.min(1, el / LEN) * 0.35;           // gets a little faster
    const go = Math.random() < 0.72;
    const item = go ? (Math.random() < .6 ? "🥕" : "🍎") : (Math.random() < .5 ? "🪨" : "🐝");
    const holes = board.querySelectorAll(".hole");
    let k; do{ k = Math.floor(Math.random() * 9); }while(cur && cur.k === k);
    const show = 900 * speed;
    cur = { k, go, tapped:false };
    if(go) goTotal++; else noTotal++;
    const span = holes[k].firstElementChild;
    span.textContent = item; holes[k].classList.add("up");
    const me = cur;
    gLater(() => {
      holes[k].classList.remove("up", "good", "bad");
      if(!me.tapped){ if(me.go) streak = 0; else { held++; } }
      gLater(pop, 250 + Math.random() * 350 * speed);
    }, show);
  };
  board._pd = e => {
    const h = e.target.closest(".hole"); if(!h || !cur || cur.tapped || +h.dataset.h !== cur.k || !h.classList.contains("up")) return;
    cur.tapped = true;
    if(cur.go){ hit++; streak++; score += 1 + (streak >= 5 ? 1 : 0); h.classList.add("good"); beep(760, .05); }
    else { slip++; streak = 0; score = Math.max(0, score - 2); h.classList.add("bad"); beep(200, .15); }
  };
  gLater(pop, 600);
}

// 3. Corsi blocks
function startCorsi(){
  const POS = [[12,18],[44,10],[78,20],[22,50],[56,42],[86,56],[10,82],[42,78],[74,86]];
  const board = $("gameBoard");
  board.innerHTML = POS.map((p,i) => `<button class="hay" data-i="${i}" style="left:${p[0]}%;top:${p[1]}%" type="button" disabled>🌾</button>`).join("");
  const bales = board.querySelectorAll(".hay");
  let len = 3, lives = 2, best = 0, seq = [], pos = 0, input = false;
  const say = m => { $("gameInfo").textContent = `${m}　　長度 ${len}　　❤️ ${lives}`; };
  const play = () => {
    input = false; bales.forEach(b => b.disabled = true);
    seq = []; for(let i = 0; i < len; i++){ let k; do{ k = Math.floor(Math.random()*9); }while(seq[i-1] === k); seq.push(k); }
    say("仔細看…");
    seq.forEach((k, i) => {
      gLater(() => { bales[k].classList.add("lit"); bales[k].textContent = "🐴"; beep(440 + k * 40, .12); }, 700 + i * 850);
      gLater(() => { bales[k].classList.remove("lit"); bales[k].textContent = "🌾"; }, 700 + i * 850 + 550);
    });
    gLater(() => { input = true; pos = 0; bales.forEach(b => b.disabled = false); say("換你點！"); }, 700 + len * 850);
  };
  board.onclick = e => {
    const b = e.target.closest(".hay"); if(!b || !input) return;
    const k = +b.dataset.i;
    b.classList.add("tap"); gLater(() => b.classList.remove("tap"), 200);
    if(k === seq[pos]){
      beep(440 + k * 40, .08); pos++;
      if(pos === seq.length){ best = Math.max(best, len); input = false; say("答對了！"); len++; gLater(play, 900); }
    }else{
      input = false; lives--; beep(200, .2);
      b.classList.add("wrong"); gLater(() => b.classList.remove("wrong"), 600);
      if(lives <= 0){
        board.onclick = null;
        const score = best;
        endGame(score, clamp(score * 3 - 3, 3, 24), score ? `最長記住 ${score} 步的順序。` : "這次比較難，再試一次會更好！");
      }else{ say("差一點，再一次"); gLater(play, 1100); }
    }
  };
  play();
}

// 4. Pairs
function startPairs(){
  const faces = shuffle(["🐴","🦄","🥕","🍎","🌾","🏆","🎀","👒"].flatMap(x => [x, x]));
  const board = $("gameBoard");
  board.innerHTML = faces.map((f,i) => `<button class="pcard" data-i="${i}" type="button"><span>${f}</span></button>`).join("");
  let open = [], moves = 0, found = 0, busy = false;
  $("gameInfo").textContent = "翻兩張卡　　步數 0";
  board.onclick = e => {
    const c = e.target.closest(".pcard"); if(!c || busy || c.classList.contains("up")) return;
    c.classList.add("up"); open.push(c); beep(520, .04);
    if(open.length < 2) return;
    moves++;
    const [a, b] = open; open = [];
    if(faces[a.dataset.i] === faces[b.dataset.i]){
      found++; a.classList.add("match"); b.classList.add("match"); beep(880, .08);
      if(found === 8){ board.onclick = null; gLater(() => endGame(moves, clamp(22 - (moves - 8), 4, 18), `用 ${moves} 步找到 8 對。`), 500); }
    }else{
      busy = true;
      gLater(() => { a.classList.remove("up"); b.classList.remove("up"); busy = false; }, 800);
    }
    $("gameInfo").textContent = `翻兩張卡　　步數 ${moves}`;
  };
}

/* ---------- shop: food, gear, horses ---------- */
let pendingHorse = null;
function renderShop(){
  $("shopCoins").textContent = S.coins;
  $("foodShop").innerHTML = FOODS.filter(f => f.price).map(f => `<div class="card">
      <div class="shop-emoji">${f.emoji}</div><h3>${f.name}</h3><p>🪙 ${f.price}　家裡有 ${S.food[f.id] || 0} 個</p>
      <p class="hint">飽足 +${f.full}　心情 +${f.mood}</p>
      <button data-buyfood="${f.id}" ${S.coins >= f.price ? "" : "disabled"} type="button">買一個</button></div>`).join("");
  $("gearShop").innerHTML = EQUIPMENT.map(e => {
    const owned = S.ownedEquip.includes(e.id);
    return `<div class="card"><div class="shop-emoji">${e.emoji}</div><h3>${e.name}</h3><p>${owned ? "已經有了" : "🪙 " + e.price}</p>
      <p class="hint">${SLOT_NAME[e.slot]}</p>
      ${owned ? `<button data-wear="${e.id}" type="button">${gearOf(S.currentHorse)[e.slot] === e.id ? "脫下" : "給" + displayName(horseById(S.currentHorse)) + "穿"}</button>`
              : `<button data-buy="${e.id}" ${S.coins >= e.price ? "" : "disabled"} type="button">買下來</button>`}</div>`;
  }).join("");
  $("horseShop").innerHTML = HORSES.map(h => {
    const owned = S.ownedHorses.includes(h.id);
    return `<div class="card ${owned ? "owned" : ""}"><div class="stall">${horseSVG(h, { equipped: owned ? gearOf(h.id) : {} })}</div>
      <h3>${displayName(h)}</h3>
      ${owned ? `<p>已經在你的馬廄</p><button data-pick="${h.id}" data-goto="home" type="button">去看牠</button>`
              : `<p>🪙 ${h.price}</p><button data-buyhorse="${h.id}" ${S.coins >= h.price ? "" : "disabled"} type="button">${pendingHorse === h.id ? `確定花 ${h.price} 金幣？` : "帶牠回家"}</button>`}</div>`;
  }).join("");
}

/* ---------- parent settings ---------- */
function renderParent(){
  $("focusMin").value = S.settings.focusMin;
  $("breakMin").value = S.settings.breakMin;
  $("sceneSelect").value = S.settings.scene;
  $("gameLimit").value = String(S.settings.gameLimit);
  $("soundToggle").checked = S.settings.sound;
  $("notifyToggle").checked = S.settings.notify;
  $("dadContact").value = S.settings.dad;
  $("momContact").value = S.settings.mom;
  if(document.activeElement !== $("coinInput")) $("coinInput").value = S.coins;
  $("testSms").href = smsLink("測試：小馬牧場通知爸媽功能 🐴");
  $("parentProgress").textContent =
    `專心跑道累計 ${S.roundsTotal} 輪，今天 ${S.roundsToday} 輪；今天玩了 ${S.gamesToday} 次小遊戲；金幣 ${S.coins}；有 ${S.ownedHorses.length}/${HORSES.length} 匹馬。`;
  const rows = [["schulte4","數字馬場 4×4","秒",true],["schulte5","數字馬場 5×5","秒",true],["gonogo","紅蘿蔔快手","分"],["corsi","馬蹄記憶","步"],["pairs","馬兒配對","步",true]];
  $("gameRecords").innerHTML = `<tr><th>遊戲</th><th>最佳</th><th>最近 5 次</th></tr>` + rows.map(([k, n, u, low]) => {
    const h = S.hist[k] || [];
    return `<tr><td>${n}</td><td>${S.best[k] != null ? S.best[k] + " " + u : "—"}</td><td>${h.slice(-5).map(x => x.s).join("、") || "—"}</td></tr>`;
  }).join("");
}
function renderAll(){ render(); renderHome(); renderGames(); renderShop(); renderParent(); }

/* ---------- tabs ---------- */
window.addEventListener("resize", () => sizeParallax());
let currentTab = "home";
function showTab(name){
  if(name !== "parent") parentUnlocked = false;
  if(name !== "games" && game) closeGame();
  if(name !== "home" && brushing) stopBrush();
  currentTab = name;
  document.querySelectorAll(".tab").forEach(x=>x.classList.toggle("active", x.dataset.tab===name));
  document.querySelectorAll(".panel").forEach(p=>p.classList.toggle("active", p.id==="panel-"+name));
  renderAll();
  if(name === "track"){ sizeParallax(); render(); }
  window.scrollTo(0, 0);
}
document.querySelectorAll(".tab").forEach(t => t.addEventListener("click", () => {
  if(t.disabled) return;
  if(t.dataset.tab === "parent" && !parentUnlocked){ openPin(S.settings.pinHash ? "enter" : "setup1"); return; }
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
    const keep = v; openPin(next); pinFirst = keep; return;
  }
  if(v !== pinFirst){ openPin(pinMode === "setup2" ? "setup1" : "change1", "兩次輸入的密碼不一樣，請重新設定。"); return; }
  S.settings.pinHash = hashPin(v); save();
  const wasSetup = pinMode === "setup2";
  closePin();
  if(wasSetup){ parentUnlocked = true; showTab("parent"); }
  else { $("coinNote").textContent = "家長密碼已更新。"; }
}
$("pinOk").addEventListener("click", submitPin);
$("pinInput").addEventListener("keydown", e => { if(e.key === "Enter") submitPin(); });
$("pinCancel").addEventListener("click", closePin);
$("pinForgot").addEventListener("click", () => {
  pinQuiz = [12 + Math.floor(Math.random()*38), 3 + Math.floor(Math.random()*7)];
  openPin("forgot");
});
$("pinChange").addEventListener("click", () => { if(parentUnlocked) openPin("change1"); });

/* ---------- parent: adjust coins by hand ---------- */
const coinClamp = v => clamp(Math.floor(Number(v) || 0), 0, 99999);
$("coinMinus").addEventListener("click", () => { $("coinInput").value = Math.max(0, coinClamp($("coinInput").value) - 10); });
$("coinPlus").addEventListener("click", () => { $("coinInput").value = coinClamp(Number($("coinInput").value) + 10); });
$("coinSave").addEventListener("click", () => {
  if(!parentUnlocked) return;
  S.coins = coinClamp($("coinInput").value); save(); renderAll();
  $("coinNote").textContent = `已經改成 ${S.coins} 金幣 🪙`;
});

/* ---------- track controls ---------- */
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
$("doneHome").addEventListener("click", () => {
  $("doneModal").hidden = true;
  phase = "break"; endAt = performance.now() + breakMs();
  render(); startLoop(); showTab("home");
});

/* ---------- home controls ---------- */
$("brushBtn").addEventListener("click", () => brushing ? stopBrush() : startBrush());
$("petBtn").addEventListener("click", pet);
$("homeHorse").addEventListener("click", () => { if(!brushing) pet(); });
$("renameBtn").addEventListener("click", () => {
  const h = horseById(S.currentHorse);
  const name = prompt(`幫「${h.name}」取名字（最多 12 個字，留空恢復原名）`, S.names[h.id] || "");
  if(name === null) return;
  const trimmed = name.trim().slice(0, 12);
  if(trimmed) S.names[h.id] = trimmed; else delete S.names[h.id];
  save(); renderAll();
});
const stage = $("homeStage");
stage.addEventListener("pointerdown", e => { if(brushing){ stage.setPointerCapture && stage.setPointerCapture(e.pointerId); rubAt(e.clientX, e.clientY); } });
stage.addEventListener("pointermove", e => { if(brushing) rubAt(e.clientX, e.clientY); });
stage.addEventListener("pointerleave", () => { $("brushCursor").hidden = true; });

/* ---------- one click handler for buttons built from data ---------- */
document.body.addEventListener("click", e => {
  const el = e.target.closest("button, a"); if(!el) return;
  const d = el.dataset || {};
  if(d.play){ const [id, opt] = d.play.split(":"); openGame(id, opt); return; }
  if(d.closegame !== undefined){ closeGame(); return; }
  if(isLocked() && (d.pick || d.buy || d.buyhorse || d.buyfood || d.wear || d.feed)) return;
  let changed = true;
  if(d.pick){ if(brushing) stopBrush(); if(S.ownedHorses.includes(d.pick)) S.currentHorse = d.pick; }
  else if(d.feed){ feed(d.feed); changed = false; }
  else if(d.buyfood){
    const f = FOODS.find(x => x.id === d.buyfood);
    if(!f || S.coins < f.price) return;
    S.coins -= f.price; S.food[f.id] = (S.food[f.id] || 0) + 1; toast(`買了一個${f.name}，在馬廄餵牠吧！`);
  }
  else if(d.buy){
    const item = EQUIPMENT.find(x => x.id === d.buy);
    if(!item || S.coins < item.price || S.ownedEquip.includes(item.id)) return;
    S.coins -= item.price; S.ownedEquip.push(item.id); gearOf(S.currentHorse)[item.slot] = item.id;
    toast(`${displayName(horseById(S.currentHorse))}戴上${item.name}了！`);
  }
  else if(d.buyhorse){
    const h = HORSES.find(x => x.id === d.buyhorse);
    if(!h || S.coins < h.price || S.ownedHorses.includes(h.id)) return;
    if(pendingHorse !== h.id){ pendingHorse = h.id; renderShop(); return; }     // first tap asks, second tap buys
    pendingHorse = null;
    S.coins -= h.price; S.ownedHorses.push(h.id); S.currentHorse = h.id; careOf(h.id);
    toast(`歡迎${h.name}來到你的馬廄！`, 3000);
    save(); showTab("home"); return;
  }
  else if(d.wear){
    const item = EQUIPMENT.find(x => x.id === d.wear), g = gearOf(S.currentHorse);
    if(item && S.ownedEquip.includes(item.id)){ if(g[item.slot] === item.id) delete g[item.slot]; else g[item.slot] = item.id; }
  }
  else changed = false;
  if(changed){ save(); renderAll(); }
  if(d.goto && !isLocked()) showTab(d.goto);
});
$("gameQuit").addEventListener("click", () => {
  closeGame();
});
[["focusMin","focusMin",Number],["breakMin","breakMin",Number],["gameLimit","gameLimit",Number],
 ["sceneSelect","scene",String],["dadContact","dad",String],["momContact","mom",String]
].forEach(([id,key,cast]) => $(id).addEventListener("change", e => {
  S.settings[key] = cast(e.target.value); save(); renderAll();
}));
$("soundToggle").addEventListener("change", e => { S.settings.sound = e.target.checked; save(); });
$("notifyToggle").addEventListener("change", e => { S.settings.notify = e.target.checked; save(); renderParent(); });
$("dadContact").addEventListener("input", e => { S.settings.dad = e.target.value; save(); $("testSms").href = smsLink("測試：小馬牧場通知爸媽功能 🐴"); });
$("momContact").addEventListener("input", e => { S.settings.mom = e.target.value; save(); $("testSms").href = smsLink("測試：小馬牧場通知爸媽功能 🐴"); });
$("resetAll").addEventListener("click", () => {
  if(!confirm("確定要清除全部進度嗎？馬、裝備、金幣和遊戲紀錄都會不見。")) return;
  const pin = S.settings.pinHash;
  S = defaultState(); S.settings.pinHash = pin; phase = "idle"; save(); renderAll();
});
if("wakeLock" in navigator){
  document.addEventListener("click", () => { navigator.wakeLock.request("screen").catch(()=>{}); }, { once:true });
}
setInterval(() => { if(currentTab === "home" && !brushing) renderHome(); renderTop(); }, 60000);   // stats drift slowly
renderAll();
