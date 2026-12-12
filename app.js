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
             notify:true, dad:"", mom:"" },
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

/* ---------- realistic horse SVG (side profile, jointed legs) ---------- */
function leg(x, y, phase, coat, dark){
  // two-segment leg: upper rotates at shoulder/hip, lower at knee/hock
  const swing = Math.sin(phase) * 34;
  const bend = Math.max(0, Math.sin(phase + 0.9)) * 46;
  return `<g transform="translate(${x} ${y}) rotate(${swing})">
    <path d="M-7 0 Q0 26 2 48 L10 48 Q8 22 8 0 Z" fill="${coat}"/>
    <g transform="translate(6 48) rotate(${-bend})">
      <path d="M-5 0 Q-2 24 0 44 L8 44 Q7 20 7 0 Z" fill="${dark}"/>
      <rect x="-2" y="42" width="13" height="7" rx="2" fill="#4a3520"/>
    </g></g>`;
}
function horseSVG(h, opts){
  opts = opts || {};
  const phase = opts.phase || 0;            // gait phase (radians)
  const jump = opts.jump || 0;              // 0..1 airborne amount
  const eq = opts.equipped || {};
  const dark = shade(h.coat, -28);
  const neckStretch = jump * 10;
  const frontPhase = jump ? 2.4 : phase;            // tucked when jumping
  const hindPhase  = jump ? -2.2 : phase + Math.PI; // extended when jumping
  let equip = "";
  if(eq.cape) equip += `<path d="M118 62 Q60 40 34 96 Q78 96 116 92 Z" fill="${eq.cape==="starcape"?"#5b4a8a":"#d64541"}" opacity=".92"/>${eq.cape==="starcape"?'<text x="62" y="78" font-size="18">⭐</text>':""}`;
  if(eq.saddle) equip += `<path d="M118 58 Q146 48 172 58 L168 78 Q144 70 122 78 Z" fill="${eq.saddle==="goldsaddle"?"#f2c94c":"#4a90d9"}" stroke="#0003"/>`;
  if(eq.hat==="strawhat") equip += `<g transform="translate(218 18) rotate(-8)"><ellipse rx="30" ry="7" fill="#ecd28a"/><path d="M-16 0 Q0 -22 16 0 Z" fill="#f4df9e"/></g>`;
  if(eq.hat==="wreath") equip += `<text x="196" y="30" font-size="24">🌸🌼</text>`;
  if(eq.hat==="crown") equip += `<path d="M204 22 L210 4 L220 16 L230 2 L236 22 Z" fill="#ffd93d" stroke="#d9a400"/>`;
  if(eq.accessory==="bow") equip += `<text x="196" y="44" font-size="24">🎀</text>`;
  if(eq.accessory==="bell") equip += `<circle cx="196" cy="86" r="9" fill="#ffd93d" stroke="#d9a400"/><circle cx="196" cy="90" r="2.5" fill="#8a6a00"/>`;
  if(eq.accessory==="sunglasses") equip += `<g fill="#222"><rect x="222" y="34" width="20" height="11" rx="4"/><rect x="204" y="34" width="16" height="11" rx="4"/></g>`;
  return `<svg viewBox="0 0 300 190" role="img" aria-label="${displayName(h)}">
    ${leg(96, 96, hindPhase + 0.5, dark, shade(dark,-14))}
    ${leg(196, 96, frontPhase + 0.5, dark, shade(dark,-14))}
    <path d="M66 66 Q40 78 34 ${118 + Math.sin(phase*2)*4} Q52 122 66 100 Q74 82 76 70 Z" fill="${h.mane}"/>
    <path d="M70 58 Q140 38 196 54 Q216 62 214 86 Q212 112 182 118 Q120 128 84 114 Q60 104 62 80 Q63 64 70 58 Z" fill="${h.coat}"/>
    <ellipse cx="110" cy="86" rx="34" ry="22" fill="${h.marking}" opacity=".55"/>
    <g transform="translate(${neckStretch} ${-jump*4})">
      <path d="M188 66 Q202 30 224 16 L244 30 Q230 58 222 88 Q204 92 188 82 Z" fill="${h.coat}"/>
      <path d="M196 58 Q206 22 228 8 Q222 34 214 62 Q204 66 196 58 Z" fill="${h.mane}"/>
      <path d="M220 12 L252 34 Q264 44 258 56 Q252 66 236 62 L216 48 Q208 28 220 12 Z" fill="${h.coat}"/>
      <path d="M238 52 Q254 50 258 56 Q252 66 236 62 Z" fill="${h.marking}"/>
      <path d="M216 14 L210 -4 L226 6 Z" fill="${h.coat}"/><path d="M230 12 L228 -6 L242 6 Z" fill="${dark}"/>
      <circle cx="232" cy="36" r="4.5" fill="#241708"/><circle cx="233.5" cy="34.5" r="1.5" fill="#fff"/>
      <circle cx="252" cy="54" r="2.4" fill="#5d3a1a"/>
    </g>
    ${equip}
    ${leg(108, 98, hindPhase, h.coat, dark)}
    ${leg(206, 98, frontPhase, h.coat, dark)}
  </svg>`;
}
function shade(hex, amt){
  const n = parseInt(hex.slice(1), 16);
  const c = v => Math.max(0, Math.min(255, v + amt));
  return "#" + [c(n>>16), c(n>>8&255), c(n&255)].map(v=>v.toString(16).padStart(2,"0")).join("");
}

/* ---------- timer ---------- */
let phase = "idle"; // idle | focus | break | paused-focus | paused-break | done
let endAt = 0, remainingMs = 0, rafId = null, tapJumpUntil = 0;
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
  const gait = isRunning() ? performance.now() / 130 : 0;
  const bob = isRunning() ? Math.abs(Math.sin(gait)) * 5 : 0;
  const x = 3 + p * 68;                                   // % across scene
  const roadY = 16 + Math.sin(p * Math.PI * 2.2) * 5;    // winding up/down
  const wrap = $("horseWrap");
  wrap.style.left = x + "%";
  wrap.style.bottom = (roadY + jump * 26 + bob * 0.4) + "%";
  wrap.style.transform = `rotate(${-jump * 7}deg)`;
  wrap.innerHTML = horseSVG(h, { phase: gait, jump, equipped: S.equipped });
  $("jumpLabel").hidden = !(jump > 0.55 && S.settings.scene === "arena");
  const dust = $("dust");
  dust.style.left = (x + 2) + "%"; dust.style.bottom = (roadY - 2) + "%";
  dust.style.opacity = (isRunning() && jump < 0.2) ? 0.5 : 0;

  // scene + hurdles + waypoints
  const scene = $("scene");
  scene.className = "scene " + S.settings.scene;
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
  if(isRunning() || performance.now() < tapJumpUntil) rafId = requestAnimationFrame(tick);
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
  $("testSms").href = smsLink("測試：蕃茄鐘通知爸媽功能 🐴");
  $("parentProgress").textContent =
    `累計完成 ${S.roundsTotal} 輪，今天 ${S.roundsToday} 輪，紅蘿蔔 ${S.carrots} 根，已領取 ${S.ownedHorses.length}/7 匹馬。`;
}
function renderAll(){ render(); renderStable(); renderShop(); renderParent(); }

/* ---------- events ---------- */
document.querySelectorAll(".tab").forEach(t => t.addEventListener("click", () => {
  if(t.disabled) return;
  document.querySelectorAll(".tab").forEach(x=>x.classList.toggle("active", x===t));
  document.querySelectorAll(".panel").forEach(p=>p.classList.toggle("active", p.id==="panel-"+t.dataset.tab));
  renderAll();
}));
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
  S = defaultState(); phase = "idle"; save(); renderAll();
});
if("wakeLock" in navigator){
  document.addEventListener("click", () => { navigator.wakeLock.request("screen").catch(()=>{}); }, { once:true });
}
renderAll();
