/* 토포탱크 — Google AI Studio(Gemini API) 실제 고도 단면 턴제 포격전
 * 서버 없이 브라우저에서 Gemini REST API를 직접 호출합니다(BYOK). 키가 없으면 로컬 봇/2인 모드로 플레이. */
const $ = (s) => document.querySelector(s);
const API = "https://generativelanguage.googleapis.com/v1beta/models/";
const Q = new URLSearchParams(location.search);
const DEMO = Q.has("demo");
const MODELS = ["gemini-4-neon", "gemini-4-carbon", "gemini-helium"];
const state = {
  lang: Q.get("lang") || localStorage.getItem("topo.lang") || "ko",
  key: localStorage.getItem("topo.key") || "",
  model: localStorage.getItem("topo.model") || "gemini-4-neon",
  sound: localStorage.getItem("topo.sound") !== "off",
  map: Q.get("map") || "everest", mode: Q.get("mode") || "gemini", diff: 1,
  brief: null, briefSrc: "demo",
};
const L = () => I18N[state.lang];
const t = (k, v = {}) => String(L()[k] ?? k).replace(/\{(\w+)\}/g, (_, x) => v[x] ?? "");
const esc = (s = "") => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function toast(msg) { const el = $("#toast"); el.textContent = msg; el.classList.add("on"); clearTimeout(toast.h); toast.h = setTimeout(() => el.classList.remove("on"), 2800); }
function pop(msg) { const el = $("#pop"); el.textContent = msg; el.classList.remove("on"); void el.offsetWidth; el.classList.add("on"); }

/* ---------- Gemini ---------- */
async function gemini(text, schema, temperature = 0.8) {
  if (!state.key) throw new Error(t("needKey"));
  const body = { contents: [{ role: "user", parts: [{ text }] }], generationConfig: { temperature } };
  if (schema) Object.assign(body.generationConfig, { responseMimeType: "application/json", responseSchema: schema });
  const r = await fetch(API + encodeURIComponent(state.model) + ":generateContent", {
    method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": state.key }, body: JSON.stringify(body),
  });
  const j = await r.json();
  if (!r.ok) throw new Error(j.error?.message || r.statusText);
  const out = j.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("") || "";
  return schema ? JSON.parse(out) : out;
}

/* ---------- 실제 지형 고도 단면(내장, 단순화한 근사값, 단위 m) ---------- */
const MAPS = {
  everest: { km: 60, pts: [2850, 3300, 3450, 3900, 4250, 4400, 4900, 5300, 5400, 5800, 6400, 7200, 7900, 8500, 8849, 8400, 7600, 6800, 6100, 5800, 5550, 5300, 5150, 5100, 5050, 5000, 4950, 4900, 4850], water: [] },
  grandcanyon: { km: 30, pts: [2150, 2160, 2140, 2100, 2080, 2000, 1700, 1450, 1300, 1250, 1100, 850, 760, 740, 900, 1200, 1250, 1400, 1650, 2000, 2300, 2400, 2450, 2480, 2500], water: [{ level: 790, from: 0.4, to: 0.62 }] },
  montblanc: { km: 25, pts: [1035, 1100, 1400, 2000, 2500, 3000, 3600, 4000, 4300, 4808, 4500, 4000, 3500, 3200, 3500, 3000, 2500, 2000, 1600, 1300, 1224], water: [] },
  hallasan: { km: 35, pts: [-60, -30, 0, 40, 150, 300, 500, 750, 1000, 1300, 1600, 1800, 1947, 1840, 1940, 1700, 1400, 1100, 850, 600, 400, 250, 120, 40, 0, -30, -60], water: [{ level: 0, from: 0, to: 1 }] },
  kilimanjaro: { km: 60, pts: [800, 900, 1100, 1500, 2000, 2700, 3400, 4100, 4700, 5300, 5700, 5895, 5700, 5850, 5500, 4900, 4200, 3500, 2800, 2100, 1600, 1300, 1200, 1150], water: [] },
  aconcagua: { km: 200, pts: [-300, -80, 0, 300, 600, 800, 1200, 1800, 2600, 3500, 4300, 5200, 6100, 6961, 6000, 5000, 4200, 3500, 3000, 2500, 2000, 1600, 1200, 900, 800], water: [{ level: 0, from: 0, to: 0.3 }] },
  baekdu: { km: 20, pts: [1700, 1900, 2100, 2300, 2500, 2650, 2744, 2500, 2300, 2050, 1900, 1850, 1900, 2050, 2300, 2550, 2700, 2650, 2450, 2200, 2000, 1800], water: [{ level: 2190, from: 0.3, to: 0.72 }] },
  deathvalley: { km: 40, pts: [3366, 3100, 2700, 2200, 1700, 1200, 800, 400, 100, -50, -86, -80, -60, 0, 200, 600, 1000, 1400, 1600, 1700, 1650, 1500], water: [] },
};
const MAP_IDS = Object.keys(MAPS);
const WW = 1600, WH = 900, Y0 = 770, Y1 = 290; // 최저 고도 → Y0, 최고 고도 → Y1
const G = 420, WINDK = 9, DT = 1 / 120, VK = 9.5;
const WEAPONS = [
  { r: 34, dmg: 34, n: Infinity, ico: "●" },
  { r: 58, dmg: 48, n: 2, ico: "⬤" },
  { r: 22, dmg: 16, n: 2, ico: "⁂", cluster: 5 },
  { r: 52, dmg: 0, n: 2, ico: "▲", dirt: true },
];

let seed = 1;
const rnd = () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let q = Math.imul(seed ^ (seed >>> 15), 1 | seed); q = (q + Math.imul(q ^ (q >>> 7), 61 | q)) ^ q; return ((q ^ (q >>> 14)) >>> 0) / 4294967296; };
const gauss = () => { let u = 0; for (let i = 0; i < 6; i++) u += rnd(); return (u - 3) / 1.22; };

function profile(id) {
  const m = MAPS[id], p = m.pts, n = p.length - 1;
  const emin = Math.min(...p), emax = Math.max(...p);
  const elev = new Float32Array(WW);
  for (let x = 0; x < WW; x++) {
    const f = (x / (WW - 1)) * n, i = Math.min(n - 1, Math.floor(f)), u = f - i;
    const p0 = p[Math.max(0, i - 1)], p1 = p[i], p2 = p[i + 1], p3 = p[Math.min(n, i + 2)];
    elev[x] = 0.5 * (2 * p1 + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u + (-p0 + 3 * p1 - 3 * p2 + p3) * u * u * u);
  }
  return { ...m, id, emin, emax, elev };
}
const yOfE = (P, e) => Y0 - ((e - P.emin) / (P.emax - P.emin)) * (Y0 - Y1);
const eOfY = (P, y) => P.emin + ((Y0 - y) / (Y0 - Y1)) * (P.emax - P.emin);

/* ---------- 사운드(WebAudio 합성) ---------- */
let AC = null, NOISE = null;
function ac() {
  if (!state.sound) return null;
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    if (!NOISE) { NOISE = AC.createBuffer(1, AC.sampleRate, AC.sampleRate); const d = NOISE.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    return AC;
  } catch { return null; }
}
function noise(dur, f0, f1, vol = 0.4, type = "lowpass") {
  const a = ac(); if (!a) return;
  const s = a.createBufferSource(), fl = a.createBiquadFilter(), g = a.createGain(), t0 = a.currentTime;
  s.buffer = NOISE; s.loop = true; fl.type = type; fl.frequency.setValueAtTime(f0, t0); fl.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
  g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  s.connect(fl).connect(g).connect(a.destination); s.start(t0); s.stop(t0 + dur + 0.05);
}
function tone(f0, f1, dur, vol = 0.15, type = "triangle") {
  const a = ac(); if (!a) return;
  const o = a.createOscillator(), g = a.createGain(), t0 = a.currentTime;
  o.type = type; o.frequency.setValueAtTime(f0, t0); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(a.destination); o.start(t0); o.stop(t0 + dur + 0.05);
}
const sfx = {
  fire: () => { noise(0.35, 2000, 200, 0.5); tone(120, 40, 0.3, 0.3, "sine"); },
  whistle: () => tone(1400, 500, 1.1, 0.04, "sine"),
  boom: (big) => { noise(big ? 1.1 : 0.7, 1500, 60, big ? 0.8 : 0.6); tone(80, 30, big ? 0.8 : 0.5, 0.35, "sine"); },
  splash: () => noise(0.5, 4000, 600, 0.3, "highpass"),
  click: () => tone(900, 700, 0.05, 0.06, "square"),
  turn: () => { tone(523, 523, 0.08, 0.08); setTimeout(() => tone(784, 784, 0.12, 0.08), 90); },
  win: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, f, 0.25, 0.12), i * 130)),
};

/* ---------- 게임 상태 ---------- */
const S = {
  P: null, ground: new Float32Array(WW), tanks: [], cur: 0, phase: "menu", wind: 0, turn: 0,
  shells: [], fx: [], texts: [], dust: [], shake: 0, aiPlan: null, timer: 0, over: false, lastShot: [null, null],
  terrainDirty: true, focus: { x: WW / 2, y: WH / 2 },
};
const keys = new Set();
const names = () => state.mode === "pvp" ? [t("p1"), t("p2")] : [t("you"), state.mode === "gemini" ? t("gem") : t("bot")];
const isAI = (i) => state.mode !== "pvp" && i === 1;

function inWater(x, y) {
  for (const w of S.P.water) {
    if (x < w.from * WW || x > w.to * WW) continue;
    const ly = yOfE(S.P, w.level);
    if (y >= ly && S.ground[x | 0] > ly) return ly;
  }
  return null;
}
function waterAt(x) { for (const w of S.P.water) { if (x >= w.from * WW && x <= w.to * WW) { const ly = yOfE(S.P, w.level); if (S.ground[x | 0] > ly + 2) return ly; } } return null; }

function placeTank(x0, x1) {
  let best = (x0 + x1) / 2, bs = 1e9;
  for (let x = x0; x <= x1; x += 4) {
    if (waterAt(x) !== null) continue;
    const s = Math.abs(S.ground[x + 10] - S.ground[x - 10]) + rnd() * 6;
    if (s < bs) { bs = s; best = x; }
  }
  return best;
}

function newBattle() {
  seed = (Date.now() % 100000) + MAP_IDS.indexOf(state.map) * 7;
  if (Q.has("seed")) seed = +Q.get("seed");
  S.P = profile(state.map);
  for (let x = 0; x < WW; x++) {
    const n = Math.sin(x * 0.045 + 1.3) * 2.2 + Math.sin(x * 0.13 + 0.7) * 1.1 + Math.sin(x * 0.011) * 3;
    S.ground[x] = yOfE(S.P, S.P.elev[x]) + n;
  }
  const nm = names();
  S.tanks = [0, 1].map((i) => {
    const x = i === 0 ? placeTank(120, 330) : placeTank(1270, 1480);
    return { i, name: nm[i], x, y: S.ground[x], hp: 100, ang: i === 0 ? 50 : 130, pow: 62, fuel: 60, wep: 0, ammo: WEAPONS.map((w) => w.n), vy: 0, buried: false, shots: 0, hits: 0, dmg: 0, best: 0, history: [], dead: false };
  });
  S.cur = 0; S.turn = 0; S.wind = Math.round(gauss() * 4); S.shells = []; S.fx = []; S.texts = []; S.over = false; S.lastShot = [null, null];
  S.terrainDirty = true; S.shake = 0; keys.clear();
  S.dust = Array.from({ length: 46 }, () => ({ x: rnd() * WW, y: 60 + rnd() * 600, l: 10 + rnd() * 30, s: 0.5 + rnd() }));
  $("#log").innerHTML = "";
  const M = L().maps[state.map];
  logMsg("sys", `🗺️ <b>${esc(M.name)}</b> — ${esc(M.region)}`);
  $("#mapTag").innerHTML = `<b>${esc(M.name)}</b><br>${esc(M.region)}<br>${t("exag", { x: exag() })}`;
  startTurn(true);
}
const exag = () => Math.round(((S.P.km * 1000) / WW) / ((S.P.emax - S.P.emin) / (Y0 - Y1)));
const pxToM = (px) => Math.round((Math.abs(px) * S.P.km * 1000) / WW);

function logMsg(cls, html) {
  const el = document.createElement("div"); el.className = "msg " + cls; el.innerHTML = html;
  const box = $("#log"); box.prepend(el); while (box.children.length > 30) box.lastChild.remove();
}

function startTurn(first = false) {
  if (!first) { S.cur = 1 - S.cur; S.turn++; S.wind = clamp(Math.round(S.wind + gauss() * 2.5), -10, 10); }
  const T = S.tanks[S.cur];
  T.fuel = T.buried ? 0 : 60; T.buried = false;
  S.phase = "aim"; S.aiPlan = null;
  logMsg("sys", `🌬️ ${t("wind")} ${S.wind > 0 ? "→" : S.wind < 0 ? "←" : "·"} ${Math.abs(S.wind)}`);
  sfx.turn(); hud();
  if (isAI(S.cur)) { S.phase = "ai"; setTimeout(aiTurn, 700); }
}

/* ---------- 탄도 시뮬레이션 (봇·AI 공통, 실제 비행과 같은 적분) ---------- */
function muzzle(T, ang) {
  const a = (ang * Math.PI) / 180;
  return { x: T.x + Math.cos(a) * 24, y: T.y - 14 - Math.sin(a) * 24, vx: Math.cos(a), vy: -Math.sin(a) };
}
function simulate(T, ang, pow, wind = S.wind) {
  const m = muzzle(T, ang), v = pow * VK;
  let x = m.x, y = m.y, vx = m.vx * v, vy = m.vy * v;
  const other = S.tanks[1 - T.i];
  for (let k = 0; k < 2400; k++) {
    vx += wind * WINDK * DT; vy += G * DT; x += vx * DT; y += vy * DT;
    if (x < -40 || x > WW + 40) return { x, y, out: true };
    if (Math.hypot(x - other.x, y - (other.y - 8)) < 16) return { x, y, tank: true };
    if (x >= 0 && x < WW && y >= S.ground[x | 0]) return { x, y };
    if (x >= 0 && x < WW && inWater(x, y) !== null) return { x, y, water: true };
  }
  return { x, y, out: true };
}
function solve(T, target) {
  const right = target.x > T.x;
  let best = null;
  for (let a = right ? 12 : 92; a <= (right ? 88 : 168); a += 2)
    for (let p = 18; p <= 100; p += 1.5) {
      const r = simulate(T, a, p);
      if (r.out) continue;
      const d = r.tank ? 0 : Math.hypot(r.x - target.x, (r.y - target.y) * 0.5);
      const score = d + Math.abs(a - 90) * 0.02 + p * 0.01;
      if (!best || score < best.score) best = { a, p, d, score };
    }
  return best || { a: right ? 45 : 135, p: 70, d: 999 };
}

/* ---------- AI 턴 ---------- */
const AI_SCHEMA = {
  type: "OBJECT",
  properties: {
    angle: { type: "INTEGER", description: "포신 각도(도). 0=오른쪽 수평, 90=수직, 180=왼쪽 수평" },
    power: { type: "INTEGER", description: "발사 힘 10~100" },
    weapon: { type: "STRING", enum: ["shell", "heavy", "cluster", "dirt"] },
    plan: { type: "STRING", description: "이번 사격 계산 근거 한 줄" },
    taunt: { type: "STRING", description: "상대에게 보내는 짧은 무전(도발/허세), 30자 안팎" },
  },
  required: ["angle", "power", "weapon", "plan", "taunt"],
};
const WEP_KEYS = ["shell", "heavy", "cluster", "dirt"];

function botPlan(T) {
  const target = S.tanks[1 - T.i];
  const sol = solve(T, { x: target.x, y: target.y - 6 });
  const learn = Math.pow(0.72, T.shots);
  const ep = [7, 3.4, 1.3][state.diff] * Math.max(0.35, learn), ea = [5, 2.4, 0.8][state.diff] * Math.max(0.35, learn);
  let w = 0;
  const r = rnd();
  if (T.ammo[1] > 0 && sol.d < 60 && r < 0.35) w = 1;
  else if (T.ammo[2] > 0 && r > 0.82) w = 2;
  else if (T.ammo[3] > 0 && target.hp > 60 && r > 0.95) w = 3;
  return { angle: Math.round(sol.a + gauss() * ea), power: clamp(Math.round(sol.p + gauss() * ep), 10, 100), weapon: w };
}

async function aiTurn() {
  if (S.over) return;
  const T = S.tanks[S.cur];
  const useGemini = state.mode === "gemini" && state.key && !DEMO;
  $("#think").hidden = false;
  $("#thinkT").textContent = state.mode === "gemini" ? t("thinking") : t("botThinking");
  let plan = null;
  if (useGemini) {
    try { plan = await geminiPlan(T); } catch (e) { console.warn(e); toast(t("aiFallback")); }
  }
  if (!plan) {
    const b = botPlan(T);
    plan = { ...b };
    if (state.mode === "gemini") {
      const d = L().demoTaunts[T.shots % L().demoTaunts.length];
      plan.taunt = d.taunt; plan.plan = d.plan; plan.demo = true;
      if (T.shots === 3 && T.ammo[2] > 0) plan.weapon = 2;
    }
    await new Promise((r) => setTimeout(r, DEMO ? 1300 : 900));
  }
  $("#think").hidden = true;
  if (S.over) return;
  if (T.ammo[plan.weapon] <= 0) plan.weapon = 0;
  if (plan.taunt) logMsg("ai", `<b>${esc(T.name)}${plan.demo && state.mode === "gemini" ? " (" + t("srcDemoAI") + ")" : ""}</b>: “${esc(plan.taunt)}”${plan.plan ? `<small>🧮 ${esc(plan.plan)}</small>` : ""}`);
  T.wep = plan.weapon;
  S.aiPlan = { a0: T.ang, p0: T.pow, a1: plan.angle, p1: plan.power, t: 0 };
  S.phase = "aiAim"; hud();
}

async function geminiPlan(T) {
  const E = S.tanks[1 - T.i];
  const prof = [];
  const step = (E.x - T.x) / 12;
  for (let k = 0; k <= 12; k++) { const x = Math.round(T.x + step * k); prof.push(Math.round(T.y - S.ground[clamp(x, 0, WW - 1)])); }
  const hist = T.history.slice(-5);
  const info = {
    units: "px (x는 오른쪽 +, 높이는 위쪽 +)",
    physics: { gravity: G, launchSpeed: `power × ${VK} px/s`, windAccel: `wind × ${WINDK} px/s² (양수=오른쪽)`, muzzleHeight: 14 },
    me: { x: Math.round(T.x), hp: T.hp, ammo: { heavy: T.ammo[1], cluster: T.ammo[2], dirt: T.ammo[3] } },
    enemy: { dx: Math.round(E.x - T.x), dy: Math.round(T.y - E.y), hp: E.hp },
    wind: S.wind,
    terrainHeightsFromMeToEnemy: prof,
    myLastShots: hist,
    terrain: L().maps[state.map].name,
  };
  const r = await gemini(`당신은 고도 단면 지형 위 포격전 게임의 적군 탱크 사령관입니다. 상대 탱크를 맞히도록 이번 사격의 각도·힘·포탄을 결정하세요.
- 탄도는 포물선 + 바람 가속. 사거리(평지) ≈ v² sin(2θ) / g. 고도 차와 중간 지형(능선)을 고려하세요.
- myLastShots의 miss 값(+는 목표보다 멀리, -는 짧게, px)을 보고 보정하세요. 첫 발이면 탐색 사격도 괜찮습니다.
- 상대가 왼쪽에 있으면 각도는 90~180, 오른쪽이면 0~90.
- heavy(큰 폭발)·cluster(정점에서 5발 분열)·dirt(흙을 쌓아 상대 이동 봉쇄, 피해 없음)는 수량이 한정됩니다.
- plan과 taunt는 ${t("lang")}로, 짧게.
상황(JSON): ${JSON.stringify(info)}`, AI_SCHEMA, 0.6);
  const dirLeft = E.x < T.x;
  let a = clamp(Math.round(+r.angle || 135), 0, 180);
  if (dirLeft && a < 90) a = 180 - a;
  if (!dirLeft && a > 90) a = 180 - a;
  return { angle: a, power: clamp(Math.round(+r.power || 60), 10, 100), weapon: Math.max(0, WEP_KEYS.indexOf(r.weapon)), plan: r.plan, taunt: r.taunt };
}

/* ---------- 발사·폭발 ---------- */
function fire() {
  if (S.phase !== "aim" && S.phase !== "aiAim") return;
  const T = S.tanks[S.cur];
  if (T.ammo[T.wep] <= 0) T.wep = 0;
  const W = WEAPONS[T.wep];
  if (W.n !== Infinity) T.ammo[T.wep]--;
  const m = muzzle(T, T.ang), v = T.pow * VK;
  S.shells.push({ x: m.x, y: m.y, vx: m.vx * v, vy: m.vy * v, w: T.wep, owner: T.i, trail: [], age: 0, main: true });
  T.shots++;
  S.shotRec = { owner: T.i, ang: Math.round(T.ang), pow: Math.round(T.pow), w: T.wep, wind: S.wind, hit: 0, miss: null };
  logMsg(isAI(T.i) ? "ai" : "me", `<b>${esc(T.name)}</b> · ${t("shotLog", { w: t("w" + T.wep), a: Math.round(T.ang), p: Math.round(T.pow) })}`);
  S.phase = "flight"; S.acc = 0;
  S.fx.push({ k: "flash", x: m.x, y: m.y, r: 14, t: 0, life: 0.18 });
  S.shake = Math.max(S.shake, 4);
  sfx.fire(); sfx.whistle(); hud();
}

function explode(x, y, w, owner, direct) {
  const W = WEAPONS[w];
  S.fx.push({ k: "boom", x, y, r: W.r, t: 0, life: 0.55, dirt: W.dirt });
  for (let i = 0; i < (W.dirt ? 26 : 30); i++) {
    const a = rnd() * Math.PI * 2, s = 80 + rnd() * 280;
    S.fx.push({ k: "debris", x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 160, t: 0, life: 0.7 + rnd() * 0.6, c: W.dirt ? "#8a6a43" : rnd() < 0.5 ? "#7a5c3a" : "#3b3b3b" });
  }
  S.shake = Math.max(S.shake, W.r / 4);
  sfx.boom(W.r > 40);
  if (W.dirt) {
    for (let dx = -W.r; dx <= W.r; dx++) {
      const xi = Math.round(x + dx); if (xi < 0 || xi >= WW) continue;
      const top = y - Math.sqrt(W.r * W.r - dx * dx) * 0.9;
      if (top < S.ground[xi]) S.ground[xi] = Math.max(top, 40);
    }
    for (const T of S.tanks) if (Math.abs(T.x - x) < W.r && S.ground[T.x | 0] < T.y - 10) { T.buried = true; T.y = S.ground[T.x | 0]; addText(T.x, T.y - 40, "⛰️", "#8a6a43"); }
  } else {
    for (let dx = -W.r; dx <= W.r; dx++) {
      const xi = Math.round(x + dx); if (xi < 0 || xi >= WW) continue;
      const dy = Math.sqrt(W.r * W.r - dx * dx);
      if (y - dy < S.ground[xi] + 0.1 || y + dy > S.ground[xi]) S.ground[xi] = Math.min(WH + 40, Math.max(S.ground[xi], y + dy));
    }
    for (const T of S.tanks) {
      if (T.dead) continue;
      const d = Math.hypot(T.x - x, T.y - 8 - y);
      if (d < W.r + 12) {
        let dmg = Math.round(W.dmg * (1 - Math.max(0, d - 6) / (W.r + 12)) + (direct ? 10 : 0));
        dmg = Math.max(1, Math.min(dmg, T.hp));
        damage(T, dmg, owner, direct);
      }
    }
  }
  S.terrainDirty = true;
}
function damage(T, dmg, owner, direct) {
  T.hp -= dmg;
  addText(T.x, T.y - 44, (direct ? t("direct", { d: dmg }) : t("hit", { d: dmg })), "#e63946");
  if (owner !== T.i) {
    const A = S.tanks[owner]; A.hits += S.shotRec?.hitCounted ? 0 : 1; A.dmg += dmg; A.best = Math.max(A.best, dmg);
    if (S.shotRec) { S.shotRec.hit += dmg; S.shotRec.hitCounted = true; }
  }
  if (T.hp <= 0) { T.hp = 0; T.dead = true; }
}
function addText(x, y, s, c) { S.texts.push({ x, y, s, c, t: 0 }); }

function stepShells(dt) {
  S.acc += dt;
  while (S.acc >= DT) {
    S.acc -= DT;
    for (const s of S.shells) {
      if (s.done) continue;
      const pvy = s.vy;
      s.vx += S.wind * WINDK * DT; s.vy += G * DT; s.x += s.vx * DT; s.y += s.vy * DT; s.age += DT;
      if ((s.age * 120 | 0) % 3 === 0) s.trail.push([s.x, s.y]);
      const W = WEAPONS[s.w];
      if (W.cluster && s.main && pvy < 0 && s.vy >= 0) {
        s.done = true;
        for (let k = 0; k < W.cluster; k++) S.shells.push({ x: s.x, y: s.y, vx: s.vx + (k - 2) * 55, vy: s.vy - 20 + Math.abs(k - 2) * 8, w: s.w, owner: s.owner, trail: [], age: 0, main: false, tr0: s.trail });
        tone(1800, 900, 0.15, 0.05, "square");
        continue;
      }
      if (s.x < -40 || s.x > WW + 40 || s.y > WH + 60) { s.done = true; s.out = true; addText(clamp(s.x, 40, WW - 40), Math.min(s.y, S.ground[clamp(s.x | 0, 0, WW - 1)]) - 30, t("outMap"), "#6b7688"); recordMiss(s); continue; }
      let tankHit = null;
      for (const T of S.tanks) if (!T.dead && !(T.i === s.owner && s.age < 0.15) && Math.hypot(s.x - T.x, s.y - (T.y - 8)) < 16) tankHit = T;
      if (tankHit) { s.done = true; explode(s.x, s.y, s.w, s.owner, true); recordMiss(s, 0); continue; }
      if (s.x >= 0 && s.x < WW) {
        const ly = inWater(s.x, s.y);
        if (ly !== null) { s.done = true; S.fx.push({ k: "splash", x: s.x, y: ly, t: 0, life: 0.8 }); sfx.splash(); addText(s.x, ly - 30, t("splash"), "#2f6db5"); recordMiss(s); continue; }
        if (s.y >= S.ground[s.x | 0]) { s.done = true; explode(s.x, s.y, s.w, s.owner, false); recordMiss(s); continue; }
      }
    }
  }
  if (S.shells.every((s) => s.done)) {
    const main = S.shells.find((s) => s.main), kids = S.shells.filter((s) => !s.main);
    S.lastShot[S.shotRec.owner] = (main?.trail || []).concat(kids[2]?.trail || []);
    S.shells = []; S.phase = "settle"; S.timer = 0;
    finishShotRecord();
  }
}
function recordMiss(s, forced) {
  if (!S.shotRec || S.shotRec.miss !== null && forced === undefined) return;
  const E = S.tanks[1 - s.owner], T = S.tanks[s.owner];
  const dir = Math.sign(E.x - T.x);
  S.shotRec.miss = forced === 0 ? 0 : Math.round((s.x - E.x) * dir);
}
function finishShotRecord() {
  const r = S.shotRec, T = S.tanks[r.owner], E = S.tanks[1 - r.owner];
  T.history.push({ angle: r.ang, power: r.pow, weapon: WEP_KEYS[r.w], wind: r.wind, miss: r.miss ?? null, damage: r.hit });
  if (r.hit) logMsg(isAI(r.owner) ? "ai" : "me", `💥 ${t("resultHit", { d: r.hit, t: esc(E.name) })}`);
  else if (r.miss !== null) {
    logMsg(isAI(r.owner) ? "ai" : "me", `· ${t("resultMiss", { d: pxToM(r.miss).toLocaleString(), s: r.miss < 0 ? t("sShort") : t("sLong") })}`);
    if (!isAI(r.owner)) pop(r.miss < 0 ? t("short", { d: pxToM(r.miss).toLocaleString() }) : t("long", { d: pxToM(r.miss).toLocaleString() }));
  }
  if (r.hit && !isAI(r.owner)) pop(t("hit", { d: r.hit }));
}

/* ---------- 턴 진행·이동 ---------- */
function update(dt) {
  const T = S.tanks[S.cur];
  if (S.phase === "aim" && !isAI(S.cur)) {
    const fine = keys.has("ShiftLeft") || keys.has("ShiftRight") ? 0.3 : 1;
    if (keys.has("ArrowLeft") || keys.has("ang+")) T.ang = clamp(T.ang + 40 * fine * dt, 0, 180);
    if (keys.has("ArrowRight") || keys.has("ang-")) T.ang = clamp(T.ang - 40 * fine * dt, 0, 180);
    if (keys.has("ArrowUp") || keys.has("pow+")) T.pow = clamp(T.pow + 30 * fine * dt, 5, 100);
    if (keys.has("ArrowDown") || keys.has("pow-")) T.pow = clamp(T.pow - 30 * fine * dt, 5, 100);
    const mv = (keys.has("KeyD") || keys.has("right") ? 1 : 0) - (keys.has("KeyA") || keys.has("left") ? 1 : 0);
    if (mv && T.fuel > 0) drive(T, mv * 55 * dt);
    hudAim();
  }
  if (S.phase === "aiAim") {
    const p = S.aiPlan; p.t += dt / 1.0;
    const e = Math.min(1, p.t), k = e * e * (3 - 2 * e);
    T.ang = p.a0 + (p.a1 - p.a0) * k; T.pow = p.p0 + (p.p1 - p.p0) * k; hudAim();
    if (p.t >= 1.25) { T.ang = p.a1; T.pow = p.p1; fire(); }
  }
  if (S.phase === "flight") stepShells(dt);
  // 탱크 낙하(지형 붕괴)
  let falling = false;
  for (const k of S.tanks) {
    const gy = S.ground[clamp(k.x | 0, 0, WW - 1)];
    if (k.y < gy - 0.5) { k.vy += 900 * dt; k.y = Math.min(gy, k.y + k.vy * dt); falling = true; if (!k.fall0) k.fall0 = k.y; }
    else if (k.y > gy) k.y = gy;
    if (k.y >= gy - 0.5 && k.fall0 !== undefined) {
      const drop = k.y - k.fall0; k.vy = 0; delete k.fall0;
      if (drop > 45 && !k.dead) { const d = Math.min(k.hp, Math.round((drop - 45) / 6)); if (d > 0) { k.hp -= d; addText(k.x, k.y - 40, t("fallDmg", { d }), "#e76f51"); if (k.hp <= 0) { k.hp = 0; k.dead = true; } } }
    }
    if (k.y > WH + 20 && !k.dead) { k.hp = 0; k.dead = true; }
  }
  if (S.phase === "settle") {
    S.timer += dt;
    if (!falling && S.timer > 0.9 && !S.fx.some((f) => f.k === "boom")) {
      hud();
      const dead = S.tanks.filter((k) => k.dead);
      if (dead.length) endBattle(dead);
      else startTurn();
    }
  }
  // 이펙트
  for (const f of S.fx) { f.t += dt; if (f.k === "debris") { f.vy += 700 * dt; f.x += f.vx * dt; f.y += f.vy * dt; } }
  S.fx = S.fx.filter((f) => f.t < f.life);
  for (const x of S.texts) { x.t += dt; x.y -= 28 * dt; }
  S.texts = S.texts.filter((x) => x.t < 1.6);
  for (const d of S.dust) { d.x += S.wind * 14 * d.s * dt + 4 * dt; if (d.x > WW + 40) d.x = -40; if (d.x < -40) d.x = WW + 40; }
  S.shake = Math.max(0, S.shake - dt * 30);
}
function drive(T, dx) {
  const nx = clamp(T.x + dx, 24, WW - 24);
  const ny = S.ground[nx | 0];
  if (T.y - ny > 3.2 * Math.abs(dx) + 1.2) return; // 너무 가파른 오르막
  if (waterAt(nx) !== null) return;
  T.fuel = Math.max(0, T.fuel - Math.abs(dx));
  T.x = nx; if (ny >= T.y - 1) T.y = Math.max(T.y, ny); else T.y = ny;
}

function endBattle(dead) {
  if (S.over) return;
  S.over = true; S.phase = "over";
  for (const k of dead) { S.fx.push({ k: "boom", x: k.x, y: k.y - 8, r: 70, t: 0, life: 0.9 }); }
  sfx.boom(true);
  setTimeout(() => {
    const me = S.tanks[0], E = S.tanks[1];
    let title;
    if (me.dead && E.dead) title = t("draw");
    else if (state.mode === "pvp") title = t("pvpWin", { n: (me.dead ? E : me).name });
    else title = me.dead ? t("lose") : t("win");
    if (!me.dead) sfx.win();
    $("#endTitle").textContent = title;
    const acc = me.shots ? Math.round((me.hits / me.shots) * 100) : 0;
    $("#endKpis").innerHTML = [[t("kShots"), me.shots], [t("kHits"), me.hits], [t("kAcc"), acc + "%"], [t("kDmg"), me.dmg], [t("kTurns"), S.turn + 1], [t("kBest"), me.best]]
      .map(([k, v]) => `<div class="kpi"><span>${k}</span><b>${v}</b></div>`).join("");
    $("#report").className = "muted"; $("#report").innerHTML = t("reportEmpty");
    $("#endScr").hidden = false; $("#ctrl").classList.add("off");
  }, 1500);
}
function summary() {
  const me = S.tanks[0], E = S.tanks[1];
  return {
    map: L().maps[state.map].name, mode: state.mode, winner: me.dead && E.dead ? "draw" : me.dead ? E.name : me.name,
    turns: S.turn + 1, shots: me.shots, hits: me.hits, accuracy: me.shots ? Math.round((me.hits / me.shots) * 100) : 0,
    damage: me.dmg, bestHit: me.best, hpLeft: me.hp, enemyHpLeft: E.hp, enemyShots: E.shots, enemyHits: E.hits, finalWind: S.wind,
    myShots: me.history.slice(-8),
  };
}
async function genReport() {
  const box = $("#report"), btn = $("#reportBtn"), s = summary();
  if (DEMO || !state.key) {
    if (!DEMO && !state.key) { toast(t("needKey")); openKey(); return; }
    box.classList.remove("muted");
    box.innerHTML = esc(t("demoReport", { map: s.map, winner: s.winner, turns: s.turns, shots: s.shots, hits: s.hits, acc: s.accuracy, dmg: s.damage, best: s.bestHit, wind: s.finalWind >= 0 ? "→" : "←" })).replace(/\n/g, "<br>");
    return;
  }
  btn.disabled = true; box.classList.add("muted"); box.textContent = t("reporting");
  try {
    const text = await gemini(`당신은 고도 단면 포격전 게임의 종군 기자 겸 포병 교관입니다. 아래 전투 기록(JSON)을 보고 ${t("lang")}로 쓰세요.
형식: 마크다운 없이 짧은 문단 3개 — ① 신문 속보 같은 한 줄 헤드라인과 전투 요약 ② 숫자를 인용한 결정적 장면 분석(각도·힘·바람 보정) ③ 다음 전투에 바로 쓸 구체적 팁 3가지(이 지형의 특징 포함).
기록: ${JSON.stringify(s)}`, null, 0.7);
    box.classList.remove("muted"); box.innerHTML = esc(text).replace(/\n/g, "<br>");
  } catch (e) { box.textContent = `${t("fail")}: ${e.message}`; }
  btn.disabled = false;
}

/* ---------- 전장 브리핑 ---------- */
const BRIEF_SCHEMA = {
  type: "OBJECT",
  properties: {
    headline: { type: "STRING", description: "전장 이름을 넣은 짧은 작전명" },
    briefing: { type: "STRING", description: "실제 지형·지리 사실 2~3문장" },
    tip: { type: "STRING", description: "이 단면에서 통하는 포격 전술 한 줄" },
  },
  required: ["headline", "briefing", "tip"],
};
async function genBrief() {
  if (DEMO) { state.brief = null; state.briefSrc = "demoAI"; renderBrief(); toast(t("demoLoaded")); return; }
  if (!state.key) { toast(t("needKey")); openKey(); return; }
  const btn = $("#briefBtn"); btn.disabled = true; $("#briefing").textContent = t("genning"); $("#briefTip").textContent = "";
  try {
    const M = MAPS[state.map], N = L().maps[state.map];
    const r = await gemini(`당신은 포격전 게임의 작전 장교이자 지리학자입니다. 전장은 실제 지구 고도 단면 "${N.name}" (${N.region}), 길이 ${M.km}km, 최저 ${Math.min(...M.pts)}m, 최고 ${Math.max(...M.pts)}m입니다.
이 지형에 대한 실제 지리·지질 사실과 포격 전술을 담은 브리핑을 ${t("lang")}로 쓰세요. 사실이 불확실하면 단정하지 마세요.`, BRIEF_SCHEMA, 0.8);
    state.brief = r; state.briefSrc = "ai"; renderBrief();
  } catch (e) { toast(`${t("fail")}: ${e.message}`); renderBrief(); }
  btn.disabled = false;
}
function renderBrief() {
  const N = L().maps[state.map];
  if (state.brief && state.briefSrc === "ai") {
    $("#briefTitle").textContent = state.brief.headline; $("#briefing").textContent = state.brief.briefing; $("#briefTip").textContent = "🎯 " + state.brief.tip;
  } else {
    $("#briefTitle").textContent = t("briefTitle") + " · " + N.name; $("#briefing").textContent = N.brief; $("#briefTip").textContent = "🎯 " + N.tip;
  }
  $("#srcTag").textContent = state.briefSrc === "ai" ? t("srcAI") : state.briefSrc === "demoAI" || DEMO ? t("srcDemoAI") : t("srcDemo");
}

/* ---------- 렌더링 ---------- */
const cv = $("#cv"), ctx = cv.getContext("2d");
const tc = document.createElement("canvas"); tc.width = WW; tc.height = WH + 60; const tctx = tc.getContext("2d");
const bg = document.createElement("canvas"); bg.width = WW; bg.height = WH; const bctx = bg.getContext("2d");
let view = { s: 1, ox: 0, oy: 0, camX: 0, dpr: 1, portrait: false };
function resize() {
  view.dpr = Math.min(devicePixelRatio || 1, 2);
  cv.width = innerWidth * view.dpr; cv.height = innerHeight * view.dpr;
  view.portrait = innerHeight > innerWidth * 1.1;
  if (view.portrait) { view.s = innerWidth / 860; view.oy = (innerHeight - WH * view.s) / 2 + 10; }
  else { view.s = Math.min(innerWidth / WW, (innerHeight + 30) / WH); view.ox = (innerWidth - WW * view.s) / 2; view.oy = (innerHeight - WH * view.s) / 2 + 8; }
}
addEventListener("resize", resize);

function niceStep(range, target) { const raw = range / target, p = Math.pow(10, Math.floor(Math.log10(raw))); for (const m of [1, 2, 2.5, 5, 10]) if (m * p >= raw) return m * p; return 10 * p; }
const TINTS = ["#6fa65a", "#a9c46b", "#e2cf7d", "#d6a15e", "#a8714a", "#8b6a5c"];
function drawBackground() {
  const P = S.P;
  bctx.fillStyle = "#f4eedc"; bctx.fillRect(0, 0, WW, WH);
  // 지형도 느낌의 등고선 무늬
  bctx.strokeStyle = "rgba(170,140,90,0.10)"; bctx.lineWidth = 1.2;
  const r0 = rnd;
  for (let c = 0; c < 5; c++) {
    const cx = 150 + ((c * 397) % 1300), cy = 120 + ((c * 211) % 260);
    for (let k = 1; k < 9; k++) {
      bctx.beginPath();
      for (let a = 0; a <= 64; a++) { const th = (a / 64) * Math.PI * 2, rr = k * 26 + Math.sin(th * 3 + c) * 8 + Math.sin(th * 5 + k) * 4; const px = cx + Math.cos(th) * rr * 1.5, py = cy + Math.sin(th) * rr * 0.7; a ? bctx.lineTo(px, py) : bctx.moveTo(px, py); }
      bctx.stroke();
    }
  }
  void r0;
  // 격자 + 축 라벨
  bctx.font = "600 15px system-ui, sans-serif"; bctx.fillStyle = "rgba(90,80,60,.75)";
  const es = niceStep(P.emax - P.emin, 6);
  for (let e = Math.ceil(P.emin / es) * es; e <= P.emax + 1; e += es) {
    const y = yOfE(P, e); bctx.strokeStyle = "rgba(150,130,90,.22)"; bctx.lineWidth = 1; bctx.setLineDash([6, 6]);
    bctx.beginPath(); bctx.moveTo(0, y); bctx.lineTo(WW, y); bctx.stroke(); bctx.setLineDash([]);
    bctx.fillText(`${e.toLocaleString()} m`, 10, y - 5);
  }
  const ks = niceStep(P.km, 8);
  for (let k = 0; k <= P.km + 0.01; k += ks) {
    const x = (k / P.km) * (WW - 1); bctx.strokeStyle = "rgba(150,130,90,.16)"; bctx.beginPath(); bctx.moveTo(x, 80); bctx.lineTo(x, WH); bctx.stroke();
  }
}
function drawTerrain() {
  const P = S.P;
  tctx.clearRect(0, 0, tc.width, tc.height);
  const path = new Path2D(); path.moveTo(0, tc.height);
  for (let x = 0; x < WW; x++) path.lineTo(x, S.ground[x]);
  path.lineTo(WW, tc.height); path.closePath();
  const gr = tctx.createLinearGradient(0, Y1, 0, Y0 + 60);
  let top = 0;
  if (P.emax > 4200) { const ys = clamp((yOfE(P, 4700) - Y1) / (Y0 + 60 - Y1), 0.02, 0.4); gr.addColorStop(0, "#ffffff"); gr.addColorStop(ys, "#e6ebf0"); top = ys + 0.025; }
  TINTS.slice().reverse().forEach((c, i) => gr.addColorStop(top + ((1 - top) * i) / (TINTS.length - 1), c));
  tctx.fillStyle = gr; tctx.fill(path);
  tctx.save(); tctx.clip(path);
  // 지층(등고) 선
  const es = niceStep(P.emax - P.emin, 12);
  tctx.strokeStyle = "rgba(60,40,20,.14)"; tctx.lineWidth = 1;
  for (let e = Math.ceil(P.emin / es) * es; e <= P.emax; e += es) { const y = yOfE(P, e); tctx.beginPath(); tctx.moveTo(0, y); tctx.lineTo(WW, y); tctx.stroke(); }
  // 표토 띠 + 아래쪽 음영
  const surf = new Path2D(); for (let x = 0; x < WW; x++) x ? surf.lineTo(x, S.ground[x]) : surf.moveTo(x, S.ground[x]);
  tctx.strokeStyle = "rgba(255,255,255,.16)"; tctx.lineWidth = 30; tctx.stroke(surf);
  tctx.strokeStyle = "rgba(60,90,30,.22)"; tctx.lineWidth = 10; tctx.stroke(surf);
  const dk = tctx.createLinearGradient(0, Y0 - 200, 0, WH + 60); dk.addColorStop(0, "rgba(40,25,10,0)"); dk.addColorStop(1, "rgba(40,25,10,.35)");
  tctx.fillStyle = dk; tctx.fillRect(0, 0, WW, WH + 60);
  tctx.restore();
  tctx.strokeStyle = "rgba(45,60,30,.85)"; tctx.lineWidth = 3; tctx.beginPath();
  for (let x = 0; x < WW; x++) x ? tctx.lineTo(x, S.ground[x]) : tctx.moveTo(x, S.ground[x]);
  tctx.stroke();
  S.terrainDirty = false;
}
function drawWater() {
  for (const w of S.P.water) {
    const ly = yOfE(S.P, w.level), x0 = Math.floor(w.from * WW), x1 = Math.min(WW - 1, Math.ceil(w.to * WW));
    ctx.fillStyle = "rgba(64,140,200,.72)";
    ctx.beginPath(); let open = false;
    for (let x = x0; x <= x1; x++) {
      const g = S.ground[x];
      if (g > ly) { if (!open) { ctx.moveTo(x, ly); open = true; } ctx.lineTo(x, g); }
      else if (open) { ctx.lineTo(x, ly); ctx.closePath(); open = false; }
    }
    if (open) { ctx.lineTo(x1, ly); ctx.closePath(); }
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,.7)"; ctx.lineWidth = 2; ctx.beginPath();
    for (let x = x0; x <= x1; x += 3) if (S.ground[x] > ly + 1) { ctx.moveTo(x, ly + Math.sin(x * 0.08 + now * 2) * 1.2); ctx.lineTo(x + 3, ly + Math.sin((x + 3) * 0.08 + now * 2) * 1.2); }
    ctx.stroke();
  }
}
function drawTank(T, active) {
  const x = T.x, y = T.y;
  const sl = Math.atan2(S.ground[clamp((x + 10) | 0, 0, WW - 1)] - S.ground[clamp((x - 10) | 0, 0, WW - 1)], 20);
  const col = T.dead ? "#5b5b5b" : T.i === 0 ? "#2a9d8f" : "#e76f51", dark = T.dead ? "#333" : T.i === 0 ? "#1d6f66" : "#a94a33";
  ctx.save(); ctx.translate(x, y); ctx.rotate(clamp(sl, -0.6, 0.6));
  ctx.fillStyle = "#2d2d2d"; roundRect(-19, -9, 38, 10, 5); ctx.fill();
  ctx.fillStyle = "#555"; for (let k = -14; k <= 14; k += 7) { ctx.beginPath(); ctx.arc(k, -4, 2.6, 0, 7); ctx.fill(); }
  ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(-17, -9); ctx.lineTo(17, -9); ctx.lineTo(12, -17); ctx.lineTo(-12, -17); ctx.closePath(); ctx.fill();
  ctx.fillStyle = dark; ctx.fillRect(-12, -11, 24, 2);
  ctx.restore();
  // 포신(월드 각도)
  const a = (T.ang * Math.PI) / 180, bx = x, by = y - 14;
  ctx.strokeStyle = "#333"; ctx.lineWidth = 5; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx + Math.cos(a) * 24, by - Math.sin(a) * 24); ctx.stroke();
  ctx.fillStyle = col; ctx.beginPath(); ctx.arc(bx, by, 9, Math.PI, 0); ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,.35)"; ctx.beginPath(); ctx.arc(bx - 3, by - 4, 3, 0, 7); ctx.fill();
  // 이름·체력
  ctx.font = "700 14px system-ui, sans-serif"; ctx.textAlign = "center";
  const nm = T.name.length > 12 ? T.name.slice(0, 11) + "…" : T.name, tw = ctx.measureText(nm).width + 18;
  ctx.fillStyle = "rgba(29,43,58,.85)"; roundRect(x - tw / 2, y - 62, tw, 22, 8); ctx.fill();
  ctx.fillStyle = "#fff"; ctx.fillText(nm, x, y - 46);
  ctx.fillStyle = "rgba(0,0,0,.25)"; ctx.fillRect(x - 30, y - 37, 60, 5);
  ctx.fillStyle = col; ctx.fillRect(x - 30, y - 37, (60 * T.hp) / 100, 5);
  if (active && !S.over) { const bob = Math.sin(now * 6) * 4; ctx.fillStyle = "#f2a541"; ctx.beginPath(); ctx.moveTo(x, y - 66 + bob); ctx.lineTo(x - 8, y - 78 + bob); ctx.lineTo(x + 8, y - 78 + bob); ctx.fill(); }
  if (T.buried) { ctx.fillStyle = "#8a6a43"; ctx.fillText("⛰️", x + 30, y - 20); }
  ctx.textAlign = "left";
}
function roundRect(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }

let now = 0;
function render() {
  const P = S.P; if (!P) return;
  if (S.terrainDirty) drawTerrain();
  // 카메라(세로 화면은 초점 추적)
  if (view.portrait) {
    let fx = S.tanks[S.cur]?.x ?? WW / 2;
    const live = S.shells.filter((s) => !s.done);
    if (live.length) fx = live[0].x;
    S.focus.x += (fx - S.focus.x) * 0.08;
    const vw = innerWidth / view.s; view.camX = clamp(S.focus.x - vw / 2, 0, WW - vw); view.ox = 0;
  } else {
    let top = 0;
    for (const q of S.shells) if (!q.done) top = Math.max(top, -q.y + 70);
    S.zt = (S.zt || 0) + (Math.min(top, 1400) - (S.zt || 0)) * (top > (S.zt || 0) ? 0.12 : 0.03);
    view.camX = 0; view.s = Math.min(innerWidth / WW, (innerHeight + 30) / (WH + S.zt));
    view.ox = (innerWidth - WW * view.s) / 2; view.oy = (innerHeight - (WH + S.zt) * view.s) / 2 + 8 + S.zt * view.s;
  }
  const sh = S.shake > 0.3 ? [(rnd() - 0.5) * S.shake, (rnd() - 0.5) * S.shake] : [0, 0];
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = "#f4eedc"; ctx.fillRect(0, 0, cv.width, cv.height);
  const d = view.dpr, s = view.s;
  ctx.setTransform(d * s, 0, 0, d * s, d * (view.ox - view.camX * s + sh[0]), d * (view.oy + sh[1]));
  ctx.drawImage(bg, 0, 0);
  // 바람 먼지
  ctx.strokeStyle = "rgba(120,110,90,.22)"; ctx.lineWidth = 1.5;
  for (const p of S.dust) { const len = p.l * (0.3 + Math.abs(S.wind) / 8); ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - Math.sign(S.wind || 1) * len, p.y); ctx.stroke(); }
  ctx.drawImage(tc, 0, 0);
  drawWater();
  // 지난 탄도
  for (const i of [0, 1]) {
    const tr = S.lastShot[i]; if (!tr || !tr.length) continue;
    ctx.fillStyle = i === 0 ? "rgba(42,157,143,.45)" : "rgba(231,111,81,.45)";
    for (let k = 0; k < tr.length; k += 2) { ctx.beginPath(); ctx.arc(tr[k][0], tr[k][1], 2, 0, 7); ctx.fill(); }
  }
  S.tanks.forEach((T) => { drawTank(T, T.i === S.cur && (S.phase === "aim" || S.phase === "ai" || S.phase === "aiAim")); });
  // 조준선
  const T = S.tanks[S.cur];
  if (T && (S.phase === "aim" || S.phase === "aiAim")) {
    const a = (T.ang * Math.PI) / 180, len = 30 + T.pow * 1.3;
    ctx.strokeStyle = T.i === 0 ? "rgba(42,157,143,.9)" : "rgba(231,111,81,.9)"; ctx.lineWidth = 2.5; ctx.setLineDash([8, 7]);
    ctx.beginPath(); ctx.moveTo(T.x + Math.cos(a) * 26, T.y - 14 - Math.sin(a) * 26); ctx.lineTo(T.x + Math.cos(a) * len, T.y - 14 - Math.sin(a) * len); ctx.stroke(); ctx.setLineDash([]);
    ctx.beginPath(); ctx.arc(T.x, T.y - 14, 34, -Math.max(a, 0.001), 0, a < Math.PI / 2 ? false : true); ctx.stroke();
    ctx.font = "800 15px system-ui"; ctx.fillStyle = "#1d2b3a"; ctx.fillText(`${Math.round(T.ang)}° · ${Math.round(T.pow)}`, T.x + Math.cos(a) * len + (Math.cos(a) > 0 ? 6 : -70), T.y - 14 - Math.sin(a) * len - 6);
  }
  // 포탄
  for (const sh2 of S.shells) {
    if (sh2.done) continue;
    ctx.fillStyle = "rgba(80,80,80,.3)";
    for (let k = Math.max(0, sh2.trail.length - 30); k < sh2.trail.length; k++) { ctx.beginPath(); ctx.arc(sh2.trail[k][0], sh2.trail[k][1], 2.5, 0, 7); ctx.fill(); }
    ctx.fillStyle = sh2.w === 3 ? "#8a6a43" : "#222"; ctx.beginPath(); ctx.arc(sh2.x, sh2.y, sh2.w === 1 ? 7 : 5, 0, 7); ctx.fill();
    if (sh2.y < -(S.zt || 0) - 10 && !view.portrait) { ctx.fillStyle = "#e76f51"; ctx.beginPath(); const ty = 90 - (S.zt || 0); ctx.moveTo(sh2.x, ty); ctx.lineTo(sh2.x - 9, ty + 16); ctx.lineTo(sh2.x + 9, ty + 16); ctx.fill(); }
  }
  // 이펙트
  for (const f of S.fx) {
    const k = f.t / f.life;
    if (f.k === "boom") {
      ctx.fillStyle = f.dirt ? `rgba(160,120,70,${0.6 * (1 - k)})` : `rgba(255,${180 - k * 120 | 0},60,${0.85 * (1 - k)})`;
      ctx.beginPath(); ctx.arc(f.x, f.y, f.r * (0.4 + k * 0.8), 0, 7); ctx.fill();
      ctx.strokeStyle = `rgba(255,255,255,${0.7 * (1 - k)})`; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(f.x, f.y, f.r * (0.6 + k * 1.1), 0, 7); ctx.stroke();
      ctx.fillStyle = `rgba(70,70,70,${0.35 * (1 - k)})`; ctx.beginPath(); ctx.arc(f.x, f.y - k * 50, f.r * 0.5 * (1 + k), 0, 7); ctx.fill();
    } else if (f.k === "flash") { ctx.fillStyle = `rgba(255,230,120,${1 - k})`; ctx.beginPath(); ctx.arc(f.x, f.y, f.r * (1 + k), 0, 7); ctx.fill(); }
    else if (f.k === "debris") { ctx.fillStyle = f.c; ctx.fillRect(f.x - 2, f.y - 2, 4, 4); }
    else if (f.k === "splash") { ctx.strokeStyle = `rgba(255,255,255,${1 - k})`; ctx.lineWidth = 3; for (let j = -2; j <= 2; j++) { ctx.beginPath(); ctx.moveTo(f.x + j * 6, f.y); ctx.lineTo(f.x + j * 10, f.y - 40 * Math.sin(k * Math.PI) * (1 - Math.abs(j) * 0.2)); ctx.stroke(); } }
  }
  ctx.font = "900 22px system-ui"; ctx.textAlign = "center";
  for (const x of S.texts) { ctx.globalAlpha = 1 - x.t / 1.6; ctx.lineWidth = 4; ctx.strokeStyle = "#fff"; ctx.strokeText(x.s, x.x, x.y); ctx.fillStyle = x.c; ctx.fillText(x.s, x.x, x.y); }
  ctx.globalAlpha = 1; ctx.textAlign = "left";
  // 거리 축
  ctx.font = "600 14px system-ui"; ctx.fillStyle = "rgba(255,255,255,.85)";
  const ks = niceStep(P.km, 8);
  for (let k = 0; k <= P.km + 0.01; k += ks) { const x = (k / P.km) * (WW - 1); ctx.fillText(`${+k.toFixed(1)} km`, Math.min(x + 4, WW - 60), WH - 22); }
}

/* ---------- HUD ---------- */
function hud() {
  if (!S.tanks.length) return;
  S.tanks.forEach((T, i) => {
    $("#nm" + i).textContent = T.name; $("#hpT" + i).textContent = T.hp; $("#hp" + i).style.width = T.hp + "%";
    $("#side" + i).classList.toggle("on", i === S.cur && !S.over);
  });
  const T = S.tanks[S.cur];
  $("#turnLbl").textContent = S.phase === "flight" ? t("flying") : isAI(S.cur) ? t("aiTurn", { n: T.name }) : t("yourTurn", { n: T.name });
  $("#windVal").textContent = Math.abs(S.wind);
  $("#windArrow").textContent = S.wind === 0 ? "·" : "➜"; $("#windArrow").style.transform = S.wind < 0 ? "scaleX(-1)" : "none";
  $("#weps").innerHTML = WEAPONS.map((w, i) => `<button class="wep ${T.wep === i ? "on" : ""}" data-w="${i}" ${T.ammo[i] <= 0 ? "disabled" : ""}>${w.ico} ${t("w" + i)} <em>${T.ammo[i] === Infinity ? t("inf") : "×" + T.ammo[i]}</em></button>`).join("");
  $("#ctrl").classList.toggle("off", S.phase !== "aim" || isAI(S.cur));
  hudAim();
}
function hudAim() {
  const T = S.tanks[S.cur]; if (!T) return;
  $("#angV").textContent = Math.round(T.ang) + "°"; $("#powV").textContent = Math.round(T.pow); $("#fuelV").style.width = (T.fuel / 60) * 100 + "%";
}

/* ---------- 입력 ---------- */
addEventListener("keydown", (e) => {
  if (e.target.closest?.("input,select,dialog")) return;
  if (S.phase === "menu" || S.over) return;
  if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Space", "Tab"].includes(e.code)) e.preventDefault();
  keys.add(e.code);
  const T = S.tanks[S.cur];
  if (S.phase === "aim" && !isAI(S.cur)) {
    if (e.code === "Space" || e.code === "Enter") fire();
    const n = { Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3 }[e.code];
    if (n !== undefined && T.ammo[n] > 0) { T.wep = n; sfx.click(); hud(); }
    if (e.code === "Tab") { do { T.wep = (T.wep + 1) % 4; } while (T.ammo[T.wep] <= 0); sfx.click(); hud(); }
  }
});
addEventListener("keyup", (e) => keys.delete(e.code));
addEventListener("blur", () => keys.clear());
$("#weps").addEventListener("click", (e) => { const b = e.target.closest("[data-w]"); if (!b) return; const T = S.tanks[S.cur]; T.wep = +b.dataset.w; sfx.click(); hud(); });
document.querySelectorAll("[data-a]").forEach((b) => {
  const a = b.dataset.a;
  b.addEventListener("pointerdown", (e) => { e.preventDefault(); keys.add(a); b.setPointerCapture?.(e.pointerId); });
  for (const ev of ["pointerup", "pointercancel", "pointerleave"]) b.addEventListener(ev, () => keys.delete(a));
});
$("#fireBtn").onclick = () => { if (!isAI(S.cur)) fire(); };
// 드래그 조준
let aiming = false;
function aimAt(e) {
  const T = S.tanks[S.cur];
  const wx = (e.clientX - view.ox) / view.s + view.camX, wy = (e.clientY - view.oy) / view.s;
  const dx = wx - T.x, dy = T.y - 14 - wy;
  let a = (Math.atan2(dy, dx) * 180) / Math.PI;
  if (a < 0) a = dx > 0 ? 0 : 180;
  T.ang = clamp(a, 0, 180); T.pow = clamp(Math.hypot(dx, dy) / 3.2, 5, 100); hudAim();
}
cv.addEventListener("pointerdown", (e) => { if (S.phase === "aim" && !isAI(S.cur)) { aiming = true; aimAt(e); } });
cv.addEventListener("pointermove", (e) => { if (aiming) aimAt(e); });
addEventListener("pointerup", () => (aiming = false));

/* ---------- 메뉴 ---------- */
function renderMaps() {
  $("#maps").innerHTML = MAP_IDS.map((id) => `<button class="map ${id === state.map ? "on" : ""}" data-id="${id}"><canvas width="160" height="46"></canvas><b>${esc(L().maps[id].name)}</b><small>${MAPS[id].km}km · ${Math.max(...MAPS[id].pts).toLocaleString()}m</small></button>`).join("");
  $("#maps").querySelectorAll(".map").forEach((b) => {
    const P = profile(b.dataset.id), c = b.querySelector("canvas").getContext("2d");
    c.fillStyle = "#efe6cf"; c.fillRect(0, 0, 160, 46);
    for (const w of P.water) { const ly = 42 - ((w.level - P.emin) / (P.emax - P.emin)) * 36; c.fillStyle = "#7fb2db"; c.fillRect(w.from * 160, ly, (w.to - w.from) * 160, 46); }
    c.beginPath(); c.moveTo(0, 46);
    for (let x = 0; x < 160; x++) c.lineTo(x, 42 - ((P.elev[Math.floor((x / 160) * WW)] - P.emin) / (P.emax - P.emin)) * 36);
    c.lineTo(160, 46); c.closePath();
    const g = c.createLinearGradient(0, 4, 0, 46); g.addColorStop(0, P.emax > 4200 ? "#fff" : "#a8714a"); g.addColorStop(0.3, "#d6a15e"); g.addColorStop(1, "#6fa65a"); c.fillStyle = g; c.fill();
    b.onclick = () => { state.map = b.dataset.id; state.brief = null; state.briefSrc = DEMO ? "demoAI" : "demo"; sfx.click(); renderMaps(); renderBrief(); previewMap(); };
  });
}
$("#modes").addEventListener("click", (e) => { const b = e.target.closest("[data-m]"); if (!b) return; state.mode = b.dataset.m; sfx.click(); syncMenu(); });
$("#diff").addEventListener("click", (e) => { const b = e.target.closest("[data-d]"); if (!b) return; state.diff = +b.dataset.d; sfx.click(); syncMenu(); });
function syncMenu() {
  document.querySelectorAll("#modes .mode").forEach((b) => b.classList.toggle("on", b.dataset.m === state.mode));
  document.querySelectorAll("#diff button").forEach((b) => b.classList.toggle("on", +b.dataset.d === state.diff));
  $("#diff").style.visibility = state.mode === "pvp" ? "hidden" : "visible";
}
function startBattle() {
  if (state.mode === "gemini" && !state.key && !DEMO) toast(t("noKeyBot"));
  $("#startScr").hidden = true; $("#endScr").hidden = true; $("#hud").hidden = false;
  ac(); newBattle(); drawBackground();
}
$("#startBtn").onclick = startBattle;
$("#againBtn").onclick = startBattle;
$("#menuBtn").onclick = () => { $("#endScr").hidden = true; $("#hud").hidden = true; $("#startScr").hidden = false; S.phase = "menu"; S.over = true; previewMap(); };
$("#reportBtn").onclick = genReport;
$("#briefBtn").onclick = genBrief;

function applyLang() {
  document.documentElement.lang = state.lang;
  document.querySelectorAll("[data-i18n]").forEach((el) => { el.innerHTML = t(el.dataset.i18n); });
  $("#langBtn").textContent = state.lang === "ko" ? "EN" : "한국어";
  $("#soundBtn").textContent = state.sound ? "🔊" : "🔇";
  if (S.tanks.length) { const nm = names(); S.tanks.forEach((T, i) => (T.name = nm[i])); const M = L().maps[state.map]; $("#mapTag").innerHTML = `<b>${esc(M.name)}</b><br>${esc(M.region)}<br>${t("exag", { x: exag() })}`; hud(); }
  renderMaps(); renderBrief(); syncMenu();
}

/* ---------- API 키 대화상자 ---------- */
function openKey() {
  $("#keyIn").value = state.key;
  const known = MODELS.includes(state.model);
  $("#modelSel").value = known ? state.model : "custom"; $("#modelCustom").hidden = known; $("#modelCustom").value = known ? "" : state.model;
  $("#keyDlg").showModal();
}
$("#modelSel").onchange = () => { $("#modelCustom").hidden = $("#modelSel").value !== "custom"; };
$("#keyBtn").onclick = openKey;
$("#keySave").onclick = () => {
  state.key = $("#keyIn").value.trim();
  const v = $("#modelSel").value; state.model = v === "custom" ? $("#modelCustom").value.trim() || "gemini-4-neon" : v;
  localStorage.setItem("topo.key", state.key); localStorage.setItem("topo.model", state.model); toast(t("saved"));
};
$("#langBtn").onclick = () => { state.lang = state.lang === "ko" ? "en" : "ko"; localStorage.setItem("topo.lang", state.lang); applyLang(); };
$("#soundBtn").onclick = () => { state.sound = !state.sound; localStorage.setItem("topo.sound", state.sound ? "on" : "off"); applyLang(); };

/* ---------- 루프 ---------- */
let last = performance.now();
function loop(ts) {
  const dt = Math.min(0.05, (ts - last) / 1000); last = ts; now += dt;
  if (S.P && S.phase !== "menu") update(dt);
  render();
  requestAnimationFrame(loop);
}

// 스크린샷·녹화용 훅
window.__topo = {
  S, state, fire, hud, startBattle, newBattle, solve, simulate,
  aim: (a, p, w = 0) => { const T = S.tanks[S.cur]; T.ang = a; T.pow = p; T.wep = w; hud(); },
  best: (err = 0) => { const T = S.tanks[S.cur], E = S.tanks[1 - S.cur]; const s = solve(T, { x: E.x, y: E.y - 6 }); return { a: s.a, p: s.p + err }; },
};

if (!MAPS[state.map]) state.map = "everest";
if (DEMO) { state.briefSrc = "demoAI"; $("#demoBadge").hidden = false; toast(t("demoLoaded")); }
resize(); applyLang();
// 메뉴 뒤 배경으로 선택한 지형 미리 보기
function previewMap() { S.P = profile(state.map); S.tanks = []; S.shells = []; S.fx = []; S.texts = []; S.lastShot = [null, null]; for (let x = 0; x < WW; x++) S.ground[x] = yOfE(S.P, S.P.elev[x]); S.terrainDirty = true; drawBackground(); }
previewMap();
requestAnimationFrame(loop);
