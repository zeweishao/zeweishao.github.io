/* 雪宝游记 · 小屋场景
 * 状态来自 /api/xuebao（服务器算时间，防止改手机时间多领）。
 * 雪宝：点一下会说话并跳一下；双击/鼠标来回摸是摸摸头；长按是抱抱；按住拖动可以把她挪到地毯别处。
 */
(() => {
  "use strict";
  const D = window.XUEBAO_DATA;
  const ART = window.XUEBAO_ART || { pc: {}, sv: {}, ch: {} };
  const A = "xuebao-assets/";
  const $ = (id) => document.getElementById(id);
  const store = {
    get(k, d) { try { const v = localStorage.getItem("xuebao:" + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem("xuebao:" + k, JSON.stringify(v)); } catch { /* 隐私模式 */ } }
  };
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const rand = (a, b) => a + Math.random() * (b - a);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const DEST = Object.fromEntries(D.DESTS.map((d) => [d.id, d]));
  const CHAR = Object.fromEntries(D.CHARS.map((c) => [c.id, c]));
  const money = (n) => "¥" + (Math.round(n * 100) / 100).toString();
  const hm = (t) => new Date(t).toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit", hour12: false });
  const whenAt = (t) => { const d = new Date(t); return `${d.getMonth() + 1}月${d.getDate()}日 周${"日一二三四五六"[d.getDay()]} ${hm(t)}`; };
  // “一周”按满 7 天算：显示这一周到哪天几点结束
  const teaLine = () => !S.started ? "第一次领礼物后满一周，带回第一张" : S.teaDueAt ? (S.teaDueAt <= now() ? "这周的奶茶券已经满一周，下一份礼物里就有" : `每满一周一张，${whenAt(S.teaDueAt)} 之后的那份礼物里`) : "每满一周带回一张";
  const md = (t) => { const d = new Date(t); return `${d.getMonth() + 1}月${d.getDate()}日`; };
  const dur = (ms) => {
    ms = Math.max(0, ms); const h = Math.floor(ms / 3600000), m = Math.floor((ms % 3600000) / 60000), s = Math.floor((ms % 60000) / 1000);
    return h ? `${h}小时${String(m).padStart(2, "0")}分` : `${m}分${String(s).padStart(2, "0")}秒`;
  };

  const stage = $("stage"), viewport = $("viewport"), me = $("xuebao"), meImg = $("xbImg"), shadow = $("xbShadow"), fx = $("fx");
  let S = null; // 服务器状态
  let offset = 0; // 服务器时间 - 本机时间
  const now = () => Date.now() + offset;

  // ---------- 声音（WebAudio 现合成，不加载文件） ----------
  const Sound = (() => {
    let ctx = null, muted = store.get("muted", false), music = null;
    const ac = () => { if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; } } if (ctx.state === "suspended") ctx.resume(); return ctx; };
    const tone = (f, d = 0.18, type = "sine", v = 0.12, when = 0) => {
      if (muted) return; const c = ac(); if (!c) return;
      const t = c.currentTime + when, o = c.createOscillator(), g = c.createGain();
      o.type = type; o.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0008, t + d);
      o.connect(g).connect(c.destination); o.start(t); o.stop(t + d + 0.05);
    };
    const PENTA = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66];
    return {
      get muted() { return muted; },
      toggle() { muted = !muted; store.set("muted", muted); if (muted) this.stopMusic(); return muted; },
      pop() { tone(rand(620, 760), 0.12, "triangle", 0.09); },
      boop() { tone(440, 0.1, "sine", 0.08); tone(660, 0.14, "sine", 0.07, 0.06); },
      coin() { tone(1318, 0.12, "square", 0.04); tone(1760, 0.3, "square", 0.04, 0.08); },
      chime() { for (let i = 0; i < 5; i++) tone(pick(PENTA) * 2, 1.4, "sine", 0.05, i * 0.11); },
      sparkle() { [0, 1, 2, 3].forEach((i) => tone(PENTA[i + 2] * 2, 0.5, "triangle", 0.05, i * 0.07)); },
      open() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.6, "triangle", 0.08, i * 0.09)); },
      fanfare() { [523, 659, 784, 1046, 784, 1046, 1318].forEach((f, i) => tone(f, 0.45, "triangle", 0.08, i * 0.12)); },
      paper() { tone(rand(180, 260), 0.08, "sawtooth", 0.02); },
      // 一段滤过的白噪声：水花（低一点、短一点）和二段跳的风声（高一点、上扬）
      noise(dur = 0.35, f0 = 900, f1 = 2600, v = 0.12) {
        if (muted) return; const c = ac(); if (!c) return;
        const n = Math.ceil(c.sampleRate * dur), buf = c.createBuffer(1, n, c.sampleRate), d = buf.getChannelData(0);
        for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 1.6);
        const src = c.createBufferSource(), bp = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime;
        bp.type = "bandpass"; bp.Q.value = 1.1; bp.frequency.setValueAtTime(f0, t); bp.frequency.exponentialRampToValueAtTime(f1, t + dur);
        g.gain.setValueAtTime(v, t); src.buffer = buf; src.connect(bp).connect(g).connect(c.destination); src.start(t);
      },
      splash(k = 1) { this.noise(0.28 + k * 0.18, 1400, 520, 0.1 + k * 0.06); tone(rand(300, 380), 0.12, "sine", 0.04, 0.04); },
      whoosh() { this.noise(0.32, 500, 2400, 0.07); },
      get playing() { return !!music; },
      startMusic() {
        if (muted || music) return; const c = ac(); if (!c) return;
        const seq = [0, 2, 4, 2, 5, 4, 2, 1, 0, 2, 3, 4, 6, 4, 2, 0]; let i = 0;
        music = setInterval(() => { tone(PENTA[seq[i % seq.length]], 0.9, "sine", 0.05); if (i % 4 === 0) tone(PENTA[seq[i % seq.length]] / 2, 1.2, "triangle", 0.03); i++; }, 380);
      },
      stopMusic() { clearInterval(music); music = null; }
    };
  })();
  // 右上角齿轮：设置（声音、视角拉近拉远回正、身份切换）。右下角只留跳、情景键、动作
  const syncMute = () => {};
  $("setBtn").addEventListener("click", () => openSettings());
  function openSettings() {
    const r = who(), H = window.XBHall;
    sheet(`<h2>设置</h2>
      <div class="xb-set">
        <div class="set-row"><span>声音</span><button class="set-tog ${Sound.muted ? "" : "on"}" id="setSound" role="switch" aria-checked="${!Sound.muted}"><i></i></button></div>
        ${H ? `<div class="set-row"><span>视角</span><div class="set-cam"><button data-cam="in">＋ 拉近</button><button data-cam="out">－ 拉远</button><button data-cam="reset">⟲ 回正</button></div></div>
        <p class="sub set-tip">在画面上双指捏合、滚轮也能缩放，拖动可以转视角。</p>` : ""}
        ${H ? `<div class="set-row"><span>卡住了</span><div class="set-cam"><button data-rescue="near">脱离卡顿</button><button data-rescue="home">回到屋里</button></div></div>
        <p class="sub set-tip">卡在东西里、跳不下来时点一下，会挪到旁边的空地上。</p>` : ""}
        <div class="set-row"><span>身份</span><span class="set-who">${r === "泽" ? "泽泽" : r === "雪" ? "雪雪" : "还没选"}<button class="xb-link" id="setWho">切换</button></span></div>
      </div>`, (el) => {
      el.querySelector("#setSound").onclick = (e) => { Sound.toggle(); if (!Sound.muted) Sound.pop(); const b = e.currentTarget; b.classList.toggle("on", !Sound.muted); b.setAttribute("aria-checked", String(!Sound.muted)); };
      el.querySelectorAll("[data-cam]").forEach((b) => b.onclick = () => {
        const v = window.XBHall?.view; if (!v) return; const c = b.dataset.cam;
        if (c === "reset") { v.reset(); v.touched = false; } else { v.touched = true; v.zoom(c === "in" ? 0.8 : 1.25); }
        Sound.pop();
      });
      el.querySelectorAll("[data-rescue]").forEach((b) => b.onclick = () => {
        const h = window.XBHall?.hall; if (!h?.rescue) return;
        h.rescue(b.dataset.rescue === "home"); Sound.pop(); closeSheet(); window.XBGame?.react?.(b.dataset.rescue === "home" ? "回到屋里啦～" : "好啦，脱身了～");
      });
      el.querySelector("#setWho").onclick = () => askWho();
    });
  }
  syncMute();

  // ---------- 布局：舞台按 3:2，窄屏左右滑动 ----------
  const RATIO = 1.5;
  function layout() {
    const vw = innerWidth, vh = innerHeight - viewport.getBoundingClientRect().top;
    let h, w;
    if (document.body.classList.contains("hall")) { h = vh; w = vw; } // 3D 花园大厅：铺满整个画面
    else if (vw / vh >= RATIO * 0.98 || vw > 980) { h = Math.min(vh - 28, (vw - 28) / RATIO); w = h * RATIO; }
    else { h = vh; w = h * RATIO; }
    stage.style.width = w + "px"; stage.style.height = h + "px";
    viewport.style.justifyContent = w > vw ? "flex-start" : "center";
    requestAnimationFrame(placeHud);
    placeMe(true);
  }
  function centerOn(xPct, smooth) {
    const w = stage.offsetWidth; if (w <= viewport.clientWidth) return;
    viewport.scrollTo({ left: Math.max(0, w * xPct / 100 - viewport.clientWidth / 2), behavior: smooth ? "smooth" : "auto" });
  }
  addEventListener("resize", layout);
  // HUD 贴着画面右上角（窄屏贴着屏幕右上角）
  function placeHud() {
    const r = stage.getBoundingClientRect(), hud = $("hud");
    hud.style.right = Math.max(8, innerWidth - Math.min(innerWidth, r.right) + 12) + "px";
    hud.style.top = Math.max(viewport.getBoundingClientRect().top + 8, r.top + 10) + "px";
  }
  const ICON = {
    sunny: '<svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="6.5" fill="#ffd56b"/><g stroke="#ffe7a3" stroke-width="2.2" stroke-linecap="round">' + [0, 45, 90, 135, 180, 225, 270, 315].map((a) => `<line x1="16" y1="3.5" x2="16" y2="7" transform="rotate(${a} 16 16)"/>`).join("") + "</g></svg>",
    blossom: '<svg viewBox="0 0 32 32"><g fill="#ffc2d4">' + [0, 72, 144, 216, 288].map((a) => `<ellipse cx="16" cy="9.5" rx="4.3" ry="6.2" transform="rotate(${a} 16 16)"/>`).join("") + '</g><circle cx="16" cy="16" r="2.6" fill="#ffe28a"/></svg>',
    rainy: '<svg viewBox="0 0 32 32"><path d="M9 19a5 5 0 0 1 .6-10A7 7 0 0 1 23 10.5 4.5 4.5 0 0 1 23 19Z" fill="#dfe7f0"/><g stroke="#9cc4ff" stroke-width="2" stroke-linecap="round"><line x1="11" y1="22" x2="9.5" y2="27"/><line x1="16.5" y1="22" x2="15" y2="27"/><line x1="22" y1="22" x2="20.5" y2="27"/></g></svg>',
    snowy: '<svg viewBox="0 0 32 32"><path d="M9 17a5 5 0 0 1 .6-10A7 7 0 0 1 23 8.5 4.5 4.5 0 0 1 23 17Z" fill="#eef3fa"/><g fill="#fff" stroke="#b9d3f0" stroke-width=".8"><circle cx="10" cy="23" r="2.2"/><circle cx="16.5" cy="26" r="2.2"/><circle cx="22.5" cy="22.5" r="2.2"/></g></svg>',
    night: '<svg viewBox="0 0 32 32"><path d="M20.5 5.5A11 11 0 1 0 26.5 22 9 9 0 0 1 20.5 5.5Z" fill="#ffe3a0"/><circle cx="25" cy="7" r="1.3" fill="#fff"/><circle cx="28" cy="13" r=".9" fill="#fff"/></svg>'
  };
  // 天气：自动 / 手动切换（只记在这台设备上）
  const wxPanel = $("wxPanel");
  wxPanel.querySelectorAll("[data-ico]").forEach((e) => { e.innerHTML = e.dataset.ico === "auto" ? '<svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="10" fill="none" stroke="#ffcf8a" stroke-width="2"/><path d="M16 9v7l5 3" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round"/></svg>' : ICON[e.dataset.ico]; });
  function openWx() {
    const r = $("hud").getBoundingClientRect(), mode = store.get("weatherMode", null) || "auto";
    wxPanel.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.wx === mode)));
    wxPanel.style.top = r.bottom + 6 + "px"; wxPanel.style.right = Math.max(8, innerWidth - r.right) + "px";
    wxPanel.hidden = false; Sound.pop();
  }
  $("hud").addEventListener("click", (e) => { e.stopPropagation(); wxPanel.hidden ? openWx() : (wxPanel.hidden = true); });
  $("hud").addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openWx(); } });
  document.addEventListener("click", (e) => { if (!wxPanel.hidden && !wxPanel.contains(e.target)) wxPanel.hidden = true; });
  wxPanel.addEventListener("click", (e) => {
    const b = e.target.closest("[data-wx]"); if (!b) return;
    store.set("weatherMode", b.dataset.wx === "auto" ? null : b.dataset.wx);
    wxPanel.hidden = true; Sound.chime(); sky(); hud();
    if (b.dataset.wx === "auto") say("天气交给纽约的天空决定啦。", me, 2600);
  });

  function hud() {
    const t = new Date(now());
    const ny = (o) => t.toLocaleString("zh-CN", { timeZone: "America/New_York", ...o });
    $("hudTime").textContent = ny({ hour: "2-digit", minute: "2-digit", hour12: false });
    $("hudDate").textContent = `${ny({ month: "long", day: "numeric" })} ${ny({ weekday: "short" })}`;
    const manual = !!store.get("weatherMode", null);
    $("hudWeather").innerHTML = `纽约 · ${weather.name}${manual ? ' <span class="hud-tag">手动</span>' : ""}`;
    if ($("hudIco").dataset.w !== weather.id) { $("hudIco").innerHTML = ICON[weather.id] || ICON.sunny; $("hudIco").dataset.w = weather.id; }
    $("hudHz").textContent = "杭州 " + t.toLocaleTimeString("zh-CN", { timeZone: "Asia/Shanghai", hour: "2-digit", minute: "2-digit", hour12: false });
    const h = Number(new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour: "numeric", hourCycle: "h23" }).format(t)) % 24;
    const nextH = h < 6 ? 6 : h < 10 ? 10 : h < 14 ? 14 : h < 19 ? 19 : 6;
    $("hudNext").textContent = `天气 ${String(nextH).padStart(2, "0")}:00 变化`;
    if (S && !S.offline) {
      const tt = now();
      $("hudTrip").textContent = S.phase === "away" ? `雪宝旅行中 · ${dur(S.nextAt - tt)}后回来` : S.phase === "home" ? `雪宝在家 · ${dur(S.leaveAt - tt)}后出门` : `雪宝回来啦 · ${S.ready} 份礼物`;
    }
  }

  // ---------- 气泡和特效 ----------
  const bubble = $("bubble"); let bubbleT = 0;
  function say(text, el = me, ms = 2600) {
    if (!text) return;
    const r = el.getBoundingClientRect();
    bubble.textContent = text;
    const x = Math.min(innerWidth - 20, Math.max(20, r.left + r.width / 2));
    bubble.style.left = x + "px"; bubble.style.top = Math.max(70, r.top + (el === me ? r.height * 0.06 : 0) - 8) + "px";
    bubble.classList.add("show"); clearTimeout(bubbleT);
    bubbleT = setTimeout(() => bubble.classList.remove("show"), ms);
  }
  function stagePoint(el, fy = 0.2) {
    const s = stage.getBoundingClientRect(), r = el.getBoundingClientRect();
    return { x: ((r.left + r.width / 2 - s.left) / s.width) * 100, y: ((r.top + r.height * fy - s.top) / s.height) * 100 };
  }
  function burst(kind, x, y, n = 6) {
    for (let i = 0; i < n; i++) {
      const e = document.createElement("i"); e.className = "fx-" + kind;
      e.style.left = `calc(${x}% + ${rand(-2.5, 2.5)}cqi)`; e.style.top = `calc(${y}% + ${rand(-1.5, 1.5)}cqi)`;
      e.style.setProperty("--dx", rand(-40, 40) + "px"); e.style.setProperty("--dy", rand(-50, -10) + "px");
      e.style.animationDelay = i * 0.07 + "s";
      if (kind === "note") e.textContent = pick(["♪", "♫", "♩"]);
      if (kind === "z") e.textContent = "z";
      fx.append(e); setTimeout(() => e.remove(), 3000);
    }
  }

  // ---------- 雪宝本人 ----------
  const POSE = { idle: "xb-idle", tea: "xb-tea", book: "xb-book", nap: "xb-nap", wave: "xb-wave", jump: "xb-jump", wow: "xb-wow", back: "xb-back", wait: "xb-wait", pack: "xb-pack" };
  const ratio = {}; // 宽/高
  Object.entries(POSE).forEach(([k, f]) => { const im = new Image(); im.onload = () => { ratio[k] = im.naturalWidth / im.naturalHeight; if (k === pose) placeMe(true); }; im.src = A + f + ".webp?v=3"; });
  let pose = "idle", pos = { x: 52, y: 93 }, sitting = false;
  const SPOT = { rug: { x: 52, y: 93 }, door: { x: 89.5, y: 77.5 } };
  // 给 3D 花园大厅（xuebao-hall.js）读：雪宝站在哪、什么姿势
  window.XBGame = { get pos() { return pos; }, get pose() { return pose; }, get phase() { return S?.phase; }, get role() { return who(); }, SPOT,
    openWish, openWishTree, openWishWrite, openEma, aimDone, talkToZe, talkPet, openFishing, fishInfo: () => S?.fishing,
    // 进入分页面前的确认卡：带一句话，“进去看看”或“先不去”
    confirm({ icon = "", img = "", title, text = "", ok = "进去看看", cancel = "先不去" }) {
      return new Promise((resolve) => {
        let done = false; const fin = (v) => { if (done) return; done = true; closeSheet(); resolve(v); };
        // 有插图时：上面一张绘本插画（Seedream 5.5 画的），图上压一枚小图标，下面标题、一句话、两个按钮
        const art = img ? `<div class="cf-art"><img src="${esc(img)}" alt="" onload="this.parentNode.classList.add('ok')">${icon ? `<span class="cf-badge">${esc(icon)}</span>` : ""}</div>` : icon ? `<div class="cf-ico">${esc(icon)}</div>` : "";
        sheet(`<div class="xb-confirm${img ? " has-art" : ""}">${art}<h2>${esc(title)}</h2>${text ? `<p class="sub">${esc(text)}</p>` : ""}
          <div class="xb-row"><button class="xb-btn" data-cf="1">${esc(ok)}</button><button class="xb-btn ghost" data-cf="0">${esc(cancel)}</button></div></div>`, (el) => {
          el.querySelectorAll("[data-cf]").forEach((b) => b.addEventListener("click", () => fin(b.dataset.cf === "1")));
          el.querySelector(".xb-close")?.addEventListener("click", () => { if (!done) { done = true; resolve(false); } });
        });
      });
    },
    openCollection: () => openAlbum("sv"),
    sound(k, ...a) { Sound[k]?.(...a); },
    // 花园里的互动（喷泉、秋千……）：雪宝说一句，暂停日常动作一会儿
    react(line) {
      if (["away", "back", "waiting"].includes(S?.phase) && stage.classList.contains("hall") && stage.dataset.phase === S.phase) {
        if (line) say(line);
        return;
      }
      if (S?.phase !== "home") return;
      clearTimeout(routineT); clearInterval(zzzT); if (line) say(line); routineT = setTimeout(routine, rand(14000, 22000));
    },
    // 大厅里用键盘走路：开始时停下日常动作，停下时记住新位置（w 为地板坐标）
    moved(w) {
      if (who() === "泽" || !S || S.phase !== "home") return;
      clearTimeout(routineT); clearInterval(zzzT); clearTimeout(walkT);
      if (!w) { if (pose !== "idle") setPose("idle"); return; }
      const k = pos.x.toFixed(2) + "," + pos.y.toFixed(2); pos = { ...pos, wx: w.wx, wz: w.wz, wk: k }; store.set("spot", pos);
      routineT = setTimeout(routine, rand(12000, 20000));
    } };
  function placeMe(instant) {
    const r = ratio[pose] || 0.66;
    const hPct = Math.max(29, Math.min(36, 31 + (pos.y - 77.5) * 0.26)); // 越靠里越小
    const wPct = (hPct * r) / RATIO;
    if (instant) { me.style.transition = "none"; shadow.style.transition = "none"; }
    me.style.width = wPct + "%"; me.style.left = pos.x - wPct / 2 + "%"; me.style.top = pos.y - hPct + "%";
    shadow.style.width = wPct * 0.7 + "%"; shadow.style.left = pos.x - wPct * 0.35 + "%"; shadow.style.top = pos.y - 1.6 + "%";
    if (instant) { me.offsetWidth; me.style.transition = ""; shadow.style.transition = ""; }
  }
  function setPose(p) {
    if (p === pose && meImg.src.includes(POSE[p])) return;
    pose = p; sitting = ["tea", "book", "nap", "wait", "pack"].includes(p);
    meImg.src = A + POSE[p] + ".webp?v=3";
    me.classList.remove("swap"); void me.offsetWidth; me.classList.add("swap");
    placeMe(false);
  }
  function anim(cls, ms = 600) { me.classList.remove(cls); void me.offsetWidth; me.classList.add(cls); setTimeout(() => me.classList.remove(cls), ms); }

  // 在家时的小日常
  let routineT = 0, zzzT = 0;
  function routine() {
    clearTimeout(routineT); clearInterval(zzzT);
    if (!S || S.phase !== "home" || dragging) return;
    const next = pick(["idle", "idle", "tea", "book", "nap", "wave"]);
    setPose(next);
    if (next === "nap") zzzT = setInterval(() => { const p = stagePoint(me, 0.12); burst("z", p.x + 3, p.y, 1); }, 1700);
    if (next === "wave") setTimeout(() => say(pick(D.LINES.tap)), 300);
    routineT = setTimeout(routine, rand(15000, 26000));
  }

  // 互动：点、双击/摸摸、长按抱抱、拖动
  let downAt = 0, downX = 0, downY = 0, pressT = 0, longDone = false, dragging = false, lastTap = 0, tapT = 0, rub = 0, rubLast = null;
  me.addEventListener("pointerdown", (e) => {
    if (who() === "泽" && stage.classList.contains("hall")) return;
    if (!S || S.phase === "away") return;
    me.setPointerCapture(e.pointerId);
    downAt = Date.now(); downX = e.clientX; downY = e.clientY; longDone = false; dragging = false;
    pressT = setTimeout(() => { longDone = true; hugMe(); }, 650);
  });
  me.addEventListener("pointermove", (e) => {
    if (downAt) {
      if (!dragging && Math.hypot(e.clientX - downX, e.clientY - downY) > 10 && !longDone && S.phase === "home") {
        dragging = true; clearTimeout(pressT); clearTimeout(routineT); clearInterval(zzzT);
        me.classList.add("dragging"); setPose("jump"); Sound.boop(); say(document.body.classList.contains("hall") ? "等等我～我跟着你跑！" : "哇——飞起来啦！");
      }
      if (dragging) {
        const s = stage.getBoundingClientRect();
        const hall = document.body.classList.contains("hall");
        pos.x = Math.min(hall ? 100 : 80, Math.max(hall ? 0 : 24, ((e.clientX - s.left) / s.width) * 100));
        pos.y = Math.min(hall ? 100 : 97, Math.max(hall ? 0 : 80, ((e.clientY - s.top) / s.height) * 100 + (hall ? 6 : 18)));
        placeMe(true);
      }
      return;
    }
    if (e.pointerType === "mouse") { // 鼠标来回摸头
      const r = me.getBoundingClientRect();
      if (e.clientY > r.top + r.height * 0.45) return;
      if (rubLast) rub += Math.abs(e.clientX - rubLast);
      rubLast = e.clientX;
      if (rub > 420) { rub = 0; petMe(); }
    }
  });
  me.addEventListener("pointerleave", () => { rub = 0; rubLast = null; });
  const endPress = () => {
    clearTimeout(pressT);
    if (!downAt) return; downAt = 0;
    if (dragging) {
      dragging = false; me.classList.remove("dragging"); setPose("wow"); anim("squash", 450); Sound.pop();
      store.set("spot", pos);
      setTimeout(() => { if (S?.phase === "home") routine(); }, 1300);
      return;
    }
    if (longDone) return;
    const t = Date.now();
    if (t - lastTap < 320) { clearTimeout(tapT); lastTap = 0; petMe(); return; }
    lastTap = t; tapT = setTimeout(tapMe, 260);
  };
  me.addEventListener("pointerup", endPress);
  me.addEventListener("pointercancel", endPress);
  me.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); tapMe(); } });

  // 点地板：雪宝走过去（2.5D 场景发出 xb:floor）
  let walkT = 0;
  addEventListener("xb:floor", (e) => {
    if (!S || dragging) return;
    if (S.phase !== "home") { if (S.phase === "back" || S.phase === "waiting") say("我带了礼物回来，点左上角的礼物盒拆开吧～"); return; }
    if (pose === "nap") { clearTimeout(routineT); clearInterval(zzzT); setPose("wow"); say("唔……醒啦，这就过来！"); Sound.boop(); setTimeout(() => walkTo(e.detail), 900); return; }
    walkTo(e.detail);
  });
  function walkTo(d) {
    const hall = document.body.classList.contains("hall");
    const to = hall ? { x: d.x, y: d.y, ...(d.wx != null ? { wx: d.wx, wz: d.wz, wk: d.wk } : {}) } : { x: Math.min(80, Math.max(24, d.x)), y: Math.min(97, Math.max(80, d.y)) };
    const dist = Math.hypot(to.x - pos.x, (to.y - pos.y) * 1.5); if (dist < 2) { tapMe(); return; }
    clearTimeout(routineT); clearInterval(zzzT); clearTimeout(walkT);
    if (pose !== "idle" && pose !== "wave") setPose("idle");
    me.style.transitionDuration = Math.min(2.2, 0.35 + dist * 0.045) + "s";
    meImg.style.scale = to.x < pos.x ? "-1 1" : "";
    pos = to; store.set("spot", pos); me.classList.add("walk"); placeMe(false); Sound.paper();
    walkT = setTimeout(() => { me.classList.remove("walk"); me.style.transitionDuration = ""; meImg.style.scale = ""; store.set("spot", pos); anim("hop", 560);
      if (Math.random() < 0.5) say(pick(["到啦！", "这里也很好。", "走过来啦～", weather.id === "night" ? "这儿离灯近，暖暖的。" : "这儿能晒到太阳。"])); routineT = setTimeout(routine, rand(9000, 16000)); }, Math.min(2200, 350 + dist * 45));
  }

  function tapMe() {
    if (!S) return;
    Sound.pop(); anim("hop", 560);
    const p = stagePoint(me, 0.15); burst("heart", p.x, p.y, 3);
    if (S.phase === "back" || S.phase === "waiting") { say(S.phase === "waiting" ? pick(D.LINES.wait) : pick(D.LINES.back)); return; }
    const lines = pose === "nap" ? D.LINES.sleepy : pose === "tea" ? D.LINES.tea : pose === "book" ? D.LINES.book : D.LINES.tap;
    say(pick(lines));
    if (pose === "nap" && Math.random() < 0.5) { setTimeout(() => { setPose("wow"); say("啊，被你叫醒了！"); setTimeout(routine, 2400); }, 900); }
  }
  function petMe() {
    Sound.sparkle(); anim("hug", 900);
    const p = stagePoint(me, 0.1); burst("heart", p.x, p.y, 7);
    say(pick(D.LINES.pet));
    if (S?.phase === "home" && pose !== "jump") { setPose("jump"); clearTimeout(routineT); routineT = setTimeout(routine, 3000); }
  }
  function hugMe() {
    Sound.fanfare(); anim("hug", 900);
    const p = stagePoint(me, 0.3); burst("heart", p.x, p.y, 14);
    say("抱抱！最喜欢你了。", me, 3000);
  }

  // ---------- 场景道具 ----------
  const props = {
    chime(el) { el.classList.remove("ring"); void el.offsetWidth; el.classList.add("ring"); Sound.chime(); say("叮铃——风从纽约吹过来了。", el); },
    // 收音机 = 音乐播放器：放《我的小怪兽》；再点一下停
    radio(el) {
      wiggle(el); Sound.stopMusic();
      if (Music.playing) { Music.pause(); say("音乐停啦。", el); }
      else { Music.play(); say("放我们的歌——《我的小怪兽》。", el); }
    },
    lamp() { stage.classList.toggle("lamp-on"); store.set("lamp:" + weather.id, stage.classList.contains("lamp-on")); Sound.boop(); },
    plant(el) {
      wiggle(el); Sound.pop(); const p = stagePoint(el, 0.2); burst("leaf", p.x, p.y, 3);
      const n = store.get("water", 0) + 1; store.set("water", n);
      say(n % 5 === 0 ? `浇了 ${n} 次水，它好像长高了一点点。` : pick(["给它浇点水。", "叶子晃了晃，像在说谢谢。", "它在努力长大。"]), el);
    },
    mug(el) { wiggle(el); Sound.pop(); say(pick(["热可可，还是热的。", "等你醒来就有热的喝。"]), el); },
    hat(el) { el.classList.remove("hop"); void el.offsetWidth; el.classList.add("hop"); Sound.boop(); say("雪宝出门旅行时会戴上它。", el); },
    globe(el) { wiggle(el); Sound.sparkle(); if (S && window.XUEBAO_PLACES) openAtlas(); else { const visited = Object.keys(S?.collection || {}).length; say(`雪宝已经去过 ${visited} 个地方啦，还有 ${D.DESTS.length - visited} 个。`, el); } },
    door(el) {
      if (!S) return;
      if (S.phase === "away") say(`雪宝还在路上，${S.nextAt ? hm(S.nextAt) + " 左右回来" : "快回来了"}。`, el);
      else if (S.phase === "home") say("雪宝休息一会儿，就从这扇门出去旅行。", el);
      else openPack();
    },
    piggy: () => openWallet(),
    jar: () => openShards(),
    map: () => openAlbum("pc"),
    cardbox: () => openAlbum("pc"),
    frame() { const g = S?.history?.find((h) => ART.pc[h.dest]) || S?.history?.[0]; if (g) openPostcard(g); else say("还没有明信片，等雪宝第一次回来吧。", document.querySelector('[data-prop="frame"]')); },
    calendar: () => openCalendar(),
    mailbox: () => openMailbox(),
    note: () => openNote()
  };
  function wiggle(el) { el.classList.remove("wiggle"); void el.offsetWidth; el.classList.add("wiggle"); }
  document.querySelectorAll("[data-prop]").forEach((el) => el.addEventListener("click", () => props[el.dataset.prop]?.(el)));
  $("windowHot").addEventListener("click", (e) => {
    const ny = new Date().toLocaleTimeString("zh-CN", { timeZone: "America/New_York", hour: "2-digit", minute: "2-digit", hour12: false });
    const hz = new Date().toLocaleTimeString("zh-CN", { timeZone: "Asia/Shanghai", hour: "2-digit", minute: "2-digit", hour12: false });
    Sound.pop(); say(`纽约现在 ${ny}，${weather.name}。杭州 ${hz}。${weather.line}`, e.currentTarget, 3600);
  });
  $("cta").addEventListener("click", () => openPack());
  $("giftBtn").addEventListener("click", () => {
    if (!S || S.offline) { say("小屋暂时连不上，过一会儿再来看看。"); return; }
    if (who() === "泽" || ((S.phase === "back" || S.phase === "waiting") && S.ready > 0)) { openPack(); return; }
    Sound.boop(); say(S.phase === "away" ? `我还在路上，${dur(S.nextAt - now())}后带礼物回来～` : `下一份礼物大约 ${hm(S.nextAt)} 准备好，等我出门带回来！`);
  });
  $("collectionChip").addEventListener("click", () => { if (S) openAlbum("sv"); });
  $("moneyChip").addEventListener("click", () => openWallet());
  $("shardChip").addEventListener("click", () => openShards());
  $("tripPill").addEventListener("click", () => openCalendar());

  // ---------- 天色 ----------
  // 天气（纽约时间分时段刷新，见 xuebao-data.js 的 weatherAt）；?weather=night 可以预览
  let weather = D.weatherAt ? D.weatherAt() : { id: "sunny", name: "晴", line: "" };
  function sky() {
    const forced = new URLSearchParams(location.search).get("weather") || store.get("weatherMode", null);
    weather = D.weatherAt ? D.weatherAt(now()) : weather;
    if (forced && D.WEATHERS?.[forced]) weather = { id: forced, ...D.WEATHERS[forced] };
    const id = weather.id, changed = stage.dataset.weather && stage.dataset.weather !== id;
    stage.dataset.weather = id; document.body.dataset.weather = id === "snowy" ? "rainy" : id; document.body.dataset.wx = id;
    stage.dataset.sky = id === "night" ? "night" : "day";
    const src = A + "room-" + (id === "snowy" ? "rainy" : id) + ".webp"; if (!$("roomImg").src.endsWith(src)) $("roomImg").src = src;
    const lamp = store.get("lamp:" + id, null);
    stage.classList.toggle("lamp-on", lamp == null ? (id === "night" || id === "rainy" || id === "snowy") : lamp);
    if (changed && S?.phase !== "away") setTimeout(() => say(weather.line), 800);
  }
  (function motes() {
    const box = stage.querySelector(".xb-motes");
    for (let i = 0; i < 16; i++) {
      const m = document.createElement("i");
      m.style.left = rand(8, 60) + "%"; m.style.top = rand(45, 95) + "%";
      m.style.animationDuration = rand(7, 14) + "s"; m.style.animationDelay = -rand(0, 14) + "s";
      box.append(m);
    }
  })();

  // ---------- 读状态 ----------
  async function api(body) {
    const r = await fetch("/api/xuebao", body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : { cache: "no-store" });
    const j = await r.json().catch(() => ({}));
    if (j.now) offset = j.now - Date.now();
    if (!r.ok) { const e = new Error(j.error || "小屋暂时连不上"); e.data = j; e.status = r.status; throw e; }
    return j;
  }
  let lastPhase = null;
  async function refresh(animate) {
    try { S = await api(); }
    catch (e) { $("statusLine").textContent = "小屋暂时连不上，过一会儿再来看看。"; if (!S) { S = { phase: "home", offline: true, history: [], collection: {}, meets: {}, coupons: [], wallet: { balance: 0, weekPaid: 0, weekCap: 520, ledger: [] }, frag: { given: 0, target: 99, pendingSkins: 0 } }; render(); } return; }
    const prev = lastPhase; render();
    if (animate && prev && prev !== S.phase) {
      if (prev === "home" && S.phase === "away") departAnim();
      if (prev === "away" && (S.phase === "back" || S.phase === "waiting")) arriveAnim();
    }
  }

  function render() {
    applyPetNames();
    const ph = S.phase, prevPh = lastPhase; lastPhase = ph;
    stage.dataset.phase = ph;
    // 雪宝的位置和姿势
    if (!dragging) {
      if (ph === "back" || ph === "waiting") { pos = { ...SPOT.door }; setPose(ph === "waiting" ? "wait" : "back"); clearTimeout(routineT); clearInterval(zzzT); }
      else if (ph === "home") { if (prevPh !== "home") pos = store.get("spot", SPOT.rug); if (["back", "wait"].includes(pose)) setPose("idle"); placeMe(false); if (!routineT) routineT = setTimeout(routine, 6000); }
      placeMe(false);
    }
    // 状态文字
    const st = $("statusLine");
    if (S.offline) st.textContent = "小屋暂时连不上，过一会儿再来看看。";
    else if (ph === "home") st.textContent = `雪宝在家休息，大约 ${hm(S.leaveAt)} 出门旅行`;
    else if (ph === "away") st.textContent = `雪宝出门旅行了，${hm(S.nextAt)} 左右带礼物回来`;
    else if (ph === "back" && !S.started) st.textContent = "雪宝在门口给你准备了一份见面礼，领了就开始旅行";
    else if (ph === "back") st.textContent = `雪宝回来啦！带回 ${S.ready} 份礼物${S.nextAt ? `，下一份 ${hm(S.nextAt)}` : ""}`;
    else st.textContent = "雪宝带回了 3 份礼物，在门口等你";
    // CTA
    const cta = $("cta"), pill = $("tripPill");
    const role = who(), isZe = role === "泽";
    me.setAttribute("aria-label", isZe ? "泽泽角色" : "雪宝角色");
    cta.hidden = !(ph === "back" || ph === "waiting");
    $("ctaText").textContent = isZe ? `雪雪有 ${S.ready} 份礼物待拆` : `拆礼物 · ${S.ready} 份`;
    pill.hidden = !cta.hidden || S.offline;
    // 左上角礼物入口（不显示数字角标，发光跳动就表示有礼物）
    { const g = $("giftBtn"), has = (ph === "back" || ph === "waiting") && S.ready > 0;
      g.classList.toggle("has", has);
      if (has && window.XBGiftBox && !render.pre) { render.pre = true; setTimeout(() => (window.requestIdleCallback || setTimeout)(() => window.XBGiftBox.preload()), 1500); } // 有礼物时提前把盲盒加载好
      $("giftTxt").textContent = isZe ? "看礼物" : has ? "领礼物" : S.offline ? "礼物" : S.nextAt ? `${hm(S.nextAt)} 到` : "礼物";
      g.setAttribute("aria-label", isZe ? "查看礼物" : has ? `领取 ${S.ready} 份礼物` : "礼物还在路上"); }
    // 顶部数字
    $("moneyText").textContent = money(S.wallet.balance);
    $("shardText").textContent = `${S.frag.given}/${S.frag.target}`;
    $("jarFill").style.height = Math.min(80, (S.frag.given / S.frag.target) * 80) + "%";
    // 相框：最近的一张明信片
    const g = S.history?.find((h) => ART.pc[h.dest]) || S.history?.[0];
    $("framePic").style.backgroundImage = g && ART.pc[g.dest] ? `url(${A}pc-${g.dest}.webp)` : g ? fallbackBg(g.dest) : "";
    tick();
  }

  function tick() {
    hud();
    if (!S || S.offline) return;
    const t = now();
    const cal = $("calText"), pill = $("tripText");
    const day = new Date().toLocaleDateString("zh-CN", { timeZone: "America/New_York", day: "numeric" }).replace("日", "");
    if (S.phase === "away" || S.phase === "home") {
      const total = S.tripHours * 3600000, left = S.nextAt - t;
      $("tripRing").style.setProperty("--p", Math.min(1, Math.max(0, 1 - left / total)).toFixed(3));
      pill.textContent = S.phase === "away" ? `雪宝在路上 · 还有 ${dur(left)}` : `雪宝在家 · ${dur(S.leaveAt - t)}后出门`;
      cal.innerHTML = `<b>${day}</b>${S.phase === "away" ? hm(S.nextAt) + "回" : "在家"}`;
      if (left <= 0 || (S.phase === "home" && S.leaveAt && t >= S.leaveAt)) { S.nextAt = t + 60000; S.leaveAt = null; refresh(true); }
    } else cal.innerHTML = `<b>${day}</b>回来啦`;
  }
  setInterval(tick, 1000);

  async function departAnim() {
    pos = store.get("spot", SPOT.rug); stage.dataset.phase = "home"; placeMe(true);
    setPose("pack"); say("收拾一下背包……");
    await sleep(2400); setPose("wave"); say(pick(D.LINES.away) + "回来讲给你听！"); Sound.boop();
    await sleep(1600); pos = { ...SPOT.door }; placeMe(false);
    await sleep(1000); stage.dataset.phase = "away"; Sound.paper();
  }
  async function arriveAnim() {
    centerOn(84, true); Sound.open();
    me.classList.add("gone"); await sleep(500); me.classList.remove("gone");
    anim("hop", 600); const p = stagePoint(me, 0.2); burst("spark", p.x, p.y, 10);
    say(pick(D.LINES.back), me, 3200);
  }

  // ---------- 身份 ----------
  let selectedRole;
  function who() {
    if (selectedRole !== undefined) return selectedRole;
    let w = store.get("who", null);
    if (!w) { try { const sp = JSON.parse(localStorage.getItem("starpost:me")); if (sp === "雪" || sp === "泽") { w = sp; store.set("who", w); } } catch { /* 无 */ } }
    selectedRole = w === "雪" || w === "泽" ? w : null;
    return selectedRole;
  }
  function askWho(then) {
    sheet(`<h2>你是谁呀？</h2><p class="sub">选择在小屋里扮演谁。雪雪可以拆旅途中带回的礼物，泽泽可以预览。</p>
      <div class="xb-row"><button class="xb-btn" data-w="雪">我是雪雪</button><button class="xb-btn ghost" data-w="泽">我是泽泽</button></div>`, (el) => {
      el.querySelectorAll("[data-w]").forEach((b) => b.addEventListener("click", () => {
        selectedRole = b.dataset.w; store.set("who", selectedRole); closeSheet(); if (S) render();
        if (then) then(); else if (b.dataset.w === "雪") setTimeout(welcome, 450);
      }));
    });
  }
  // 雪雪第一次进来：还没开始旅行时，先送上见面礼
  function welcome() {
    if (!S || S.offline || S.started || who() !== "雪" || !(S.phase === "back" || S.phase === "waiting") || !S.ready) return;
    welcome.shown = true;
    sheet(`<div class="xb-welcome"><img class="wg" src="${A}ic-gift.webp" alt="">
      <h2>欢迎雪雪来到小屋！</h2>
      <p class="sub">雪宝早就在门口等你了，还偷偷准备了一份见面礼。拆开它，雪宝就会出发去旅行，以后每次回来都会给你带礼物。</p>
      <div class="xb-row"><button class="xb-btn" id="wgOpen">拆开见面礼</button><button class="xb-btn ghost" id="wgLater">等会儿再拆</button></div></div>`, (el) => {
      el.querySelector("#wgOpen").addEventListener("click", () => { closeSheet(); openPack(); });
      el.querySelector("#wgLater").addEventListener("click", () => { closeSheet(); say("见面礼就放在左上角，想拆的时候点一下就好。", me, 3200); });
    });
    Sound.boop?.();
  }

  // ---------- 面板 ----------
  const wrap = $("sheetWrap"), sheetEl = $("sheet");
  // 长列表统一分批显示：先出 step 条，底下「查看更多」每次再加一批，不一次把几百条都塞进页面
  // （账本、礼物记录、遇见记录……以后新加的长列表都走它；点击事件请用事件委托，后加的条目才能点）
  const MORE = {}; let moreSeq = 0;
  function moreList(items, render, step = 20, wrap = "li") { // wrap：列表里用 li，网格（卡片、绘马）里用 div
    const id = "m" + (++moreSeq); MORE[id] = { items, render, step, n: Math.min(step, items.length) };
    const rest = items.length - step;
    return items.slice(0, step).map((x, i) => render(x, i)).join("") + (rest > 0 ? `<${wrap} class="xb-more-li"><button class="xb-more" data-more="${id}">查看更多 · 还有 ${rest} 条</button></${wrap}>` : "");
  }
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-more]"); if (!b) return; const m = MORE[b.dataset.more]; if (!m) return;
    const next = m.items.slice(m.n, m.n + m.step), li = b.closest(".xb-more-li");
    li.insertAdjacentHTML("beforebegin", next.map((x, i) => m.render(x, m.n + i)).join("")); m.n += next.length;
    const rest = m.items.length - m.n; if (rest > 0) b.textContent = `查看更多 · 还有 ${rest} 条`; else { li.remove(); delete MORE[b.dataset.more]; }
  });
  function sheet(html, bind) {
    sheetEl.style.width = ""; sheetEl.innerHTML = `<button class="xb-close" aria-label="关闭">×</button>${html}`;
    wrap.hidden = false; sheetEl.scrollTop = 0;
    sheetEl.querySelector(".xb-close").addEventListener("click", closeSheet);
    bind?.(sheetEl); Sound.paper();
  }
  function closeSheet() { sheetEl.querySelectorAll("video").forEach((v) => v.pause()); wrap.hidden = true; sheetEl.innerHTML = ""; }

  // ---------- 唱片机 / 音乐播放器：《我的小怪兽 · 给雪子》 ----------
  // 只听歌用单独的音频（小），看 MV 用视频；两个不同时出声。正在放歌时页面顶上有个小唱片条，点它能暂停或打开唱片机。
  const SONG = { title: "我的小怪兽", sub: "给雪子", audio: "xuebao-media/wode-xiaoguaishou.m4a?v=20261123", video: "xuebao-media/wode-xiaoguaishou.mp4?v=20261123", cover: A + "mv-xiaoguaishou-cover.jpg" };
  const Music = (() => {
    let au = null; const subs = new Set();
    const pill = document.createElement("button"); pill.type = "button"; pill.className = "xb-np"; pill.hidden = true;
    pill.innerHTML = `<i class="disc" style="background-image:url('${SONG.cover}')"></i><span><b>${SONG.title}</b><small>正在播放 · 点我打开唱片机</small></span><em aria-hidden="true">❚❚</em>`;
    document.body.append(pill);
    pill.addEventListener("click", (e) => { if (e.target.closest("em")) { M.toggle(); return; } M.open("song"); });
    const emit = () => { pill.hidden = !M.playing || !wrap.hidden; pill.querySelector("em").textContent = M.playing ? "❚❚" : "▶"; subs.forEach((f) => f(M.playing)); };
    const audio = () => { if (!au) { au = new Audio(SONG.audio); au.preload = "auto"; au.addEventListener("play", emit); au.addEventListener("pause", emit); au.addEventListener("ended", emit); au.addEventListener("timeupdate", () => subs.forEach((f) => f(M.playing, au))); } return au; };
    const M = {
      SONG,
      get playing() { return !!au && !au.paused; },
      get audioEl() { return au; },
      play() { Sound.stopMusic(); const a = audio(); a.play().catch(() => say("先点一下页面，再让我放歌～")); },
      pause() { au?.pause(); },
      toggle() { M.playing ? M.pause() : M.play(); },
      on(f) { subs.add(f); return () => subs.delete(f); },
      // 打开唱片机：mode = "video" 直接看 MV；"song" 只听歌
      open(mode = "video") {
        const fmt = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;
        sheet(`<div class="xb-player" data-mode="${mode}">
          <p class="xb-player-kicker">唱片机 · 我们的歌</p>
          <h3>${SONG.title}<small>${SONG.sub}</small></h3>
          <div class="xb-player-tabs" role="tablist"><button type="button" data-tab="video" role="tab">🎬 看 MV</button><button type="button" data-tab="song" role="tab">🎵 只听歌</button></div>
          <div class="xb-player-video"><video playsinline controls preload="metadata" poster="${SONG.cover}"></video></div>
          <div class="xb-player-song">
            <div class="xb-vinyl"><i style="background-image:url('${SONG.cover}')"></i></div>
            <div class="xb-player-bar"><span></span></div>
            <div class="xb-player-time"><span class="cur">0:00</span><span class="dur">4:03</span></div>
            <button type="button" class="xb-player-play">▶ 播放</button>
            <p class="xb-player-tip">关掉唱片机歌也会继续放，可以一边听一边逛小世界。</p>
          </div>
        </div>`, (el) => {
          const box = el.querySelector(".xb-player"), vid = el.querySelector("video"), btn = el.querySelector(".xb-player-play"), bar = el.querySelector(".xb-player-bar span");
          const cur = el.querySelector(".cur"), dur = el.querySelector(".dur");
          const setMode = (m) => {
            box.dataset.mode = m; el.querySelectorAll("[data-tab]").forEach((b) => b.setAttribute("aria-selected", b.dataset.tab === m));
            if (m === "video") { const at = au?.currentTime || 0; M.pause(); if (!vid.src) vid.src = SONG.video; vid.currentTime = at; vid.play().catch(() => {}); }
            else { const at = vid.currentTime || 0; vid.pause(); if (at > 1) audio().currentTime = at; M.play(); }
          };
          el.querySelectorAll("[data-tab]").forEach((b) => b.addEventListener("click", () => setMode(b.dataset.tab)));
          btn.addEventListener("click", () => M.toggle());
          const paint = () => { const a = au; btn.textContent = M.playing ? "❚❚ 暂停" : "▶ 播放"; box.classList.toggle("spinning", M.playing); if (a && a.duration) { bar.style.width = (a.currentTime / a.duration * 100).toFixed(2) + "%"; cur.textContent = fmt(a.currentTime); dur.textContent = fmt(a.duration); } };
          el.querySelector(".xb-player-bar").addEventListener("click", (e) => { const a = audio(), r = e.currentTarget.getBoundingClientRect(); if (a.duration) a.currentTime = (e.clientX - r.left) / r.width * a.duration; paint(); });
          const off = M.on(paint); paint();
          new MutationObserver((_, ob) => { if (!el.contains(box)) { off(); ob.disconnect(); emit(); } }).observe(el, { childList: true });
          setMode(mode);
        });
        emit();
      }
    };
    new MutationObserver(emit).observe(wrap, { attributes: true, attributeFilter: ["hidden"] });
    return M;
  })();
  window.XBGame.music = Music;
  wrap.addEventListener("click", (e) => { if (e.target === wrap) closeSheet(); });
  addEventListener("keydown", (e) => { if (e.key === "Escape") { if (!wrap.hidden) closeSheet(); } });

  function bar(v, max, cls = "") { return `<div class="xb-bar ${cls}"><i data-w="${Math.min(100, (v / max) * 100)}"></i></div>`; }
  const growBars = (el) => requestAnimationFrame(() => requestAnimationFrame(() => el.querySelectorAll(".xb-bar i").forEach((i) => (i.style.width = i.dataset.w + "%"))));

  function openWallet() {
    const w = S.wallet, unused = S.coupons.filter((c) => !c.used), used = S.coupons.filter((c) => c.used);
    sheet(`<h2>雪宝的存钱罐</h2><p class="sub">雪宝每次旅行都会带一点钱回来，攒着找泽兑换。</p>
      <div class="xb-big"><img src="${A}prop-piggy.webp?v=2" alt=""><div><small>现在存着</small><b>${money(w.balance)}</b><small>一共带回 ${money(w.earned || 0)}</small></div></div>
      <div class="xb-sec"><h3>奶茶券 · ${unused.length} 张能用</h3><p class="sub" style="margin:0 0 8px">${teaLine()}</p>
        ${S.coupons.length ? `<div class="xb-coupons">${moreList([...unused, ...used], (c) => `<div class="xb-coupon ${c.used ? "used" : ""}"><img src="${A}ic-tea.webp" alt="">${esc(c.title)}<br><small>${md(c.at)}</small></div>`, 12, "div")}</div>` : `<p class="sub">还没有。</p>`}
      </div>
      <div class="xb-sec"><h3>账本</h3><ul class="xb-list">${w.ledger.length ? moreList(w.ledger, (l) => `<li><span>${md(l.at)} ${esc(l.note)}</span><span class="${l.delta >= 0 ? "plus" : "minus"}">${l.delta ? (l.delta > 0 ? "+" : "−") + money(Math.abs(l.delta)).slice(1) : "✓"}</span></li>`, 15) : "<li><span>还没有记录</span></li>"}</ul></div>
      <p class="xb-row" style="justify-content:space-between;margin-top:16px"><button class="xb-link" id="adminLink">记账（泽用）</button><button class="xb-link" id="whoLink">我是${who() === "雪" ? "雪雪" : esc(who() || "？")} · 切换</button></p>`, (el) => {
      growBars(el);
      el.querySelector("#adminLink").addEventListener("click", () => openAdmin());
      el.querySelector("#whoLink").addEventListener("click", () => askWho());
    });
  }

  function openShards() {
    const f = S.frag;
    sheet(`<h2>皮肤碎片罐</h2><p class="sub">雪宝在路上捡到的亮晶晶的碎片，集齐 ${f.target} 个就能找泽兑换一个 168 的王者荣耀皮肤。</p>
      <div class="xb-jarbig"><img src="${A}prop-jar.webp?v=2" alt=""><span class="level" id="lvl"></span><span class="num">${f.given}</span></div>
      <div class="xb-meta"><span>${f.given} / ${f.target}</span><span>还差 ${f.target - f.given} 个</span></div>${bar(f.given, f.target, "shard")}
      ${f.pendingSkins ? `<p class="xb-reward special" style="margin-top:12px">已经集齐 ${f.pendingSkins} 个皮肤，等泽兑现！</p>` : ""}
      <p class="sub" style="margin-top:12px">碎片是随机掉的，有时候一个都没有，有时候一下掉一大把。一般一到两个月能集齐一个。${f.redeemed ? `已经兑现过 ${f.redeemed} 个皮肤。` : ""}</p>`, (el) => {
      growBars(el); requestAnimationFrame(() => (el.querySelector("#lvl").style.height = Math.min(78, (f.given / f.target) * 78) + "%"));
    });
  }

  function openCalendar() {
    const t = now();
    const ny = (x) => new Date(x).toLocaleString("zh-CN", { timeZone: "America/New_York", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false });
    const hz = (x) => new Date(x).toLocaleString("zh-CN", { timeZone: "Asia/Shanghai", hour: "2-digit", minute: "2-digit", hour12: false });
    const line = S.phase === "away" ? `雪宝在路上，<b>${dur(S.nextAt - t)}</b>后回来` : S.phase === "home" ? `雪宝在家，<b>${dur(S.leaveAt - t)}</b>后出门` : S.phase === "back" ? `雪宝回来啦，门口有 <b>${S.ready}</b> 份礼物` : `门口已经攒了 <b>3</b> 份礼物，雪宝在等你`;
    sheet(`<h2>旅行日历</h2><p class="sub">${line}</p>
      <ul class="xb-list">
        ${S.nextAt ? `<li><span>下一份礼物</span><span>纽约 ${ny(S.nextAt)} · 杭州 ${hz(S.nextAt)}</span></li>` : `<li><span>下一份礼物</span><span>先把门口的领了，雪宝才会再出门</span></li>`}
        <li><span>每趟旅行</span><span>${S.tripHours} 小时</span></li>
        <li><span>门口最多攒</span><span>${S.max} 份（睡多久都不会丢）</span></li>
        <li><span>奶茶券</span><span>${teaLine()}</span></li>
        <li><span>去过的地方</span><span>${Object.keys(S.collection).length} / ${D.DESTS.length}</span></li>
        <li><span>遇见的旅伴</span><span>${Object.keys(S.meets).length} / ${D.CHARS.length}</span></li>
      </ul>`);
  }

  function openNote() {
    sheet(`<h2>雪宝留的纸条</h2><div class="xb-face back" style="position:relative;transform:none;display:block;border-radius:10px;padding:18px 20px">
      <p class="story" style="margin:0">雪雪：<br>我出门啦！这次去哪里先保密，${S.nextAt ? hm(S.nextAt) : "过一会儿"}左右回来。<br>热可可在桌上，记得喝。<span class="sign">—— 雪宝</span></p></div>`);
  }

  // 信箱：和星星邮差共用信件
  let letters = null;
  async function loadLetters() {
    try {
      const r = await fetch("/api/star-letters", { cache: "no-store" }); const j = await r.json();
      letters = (j.letters || []).filter((l) => l.to === "雪");
    } catch { letters = []; }
    const seen = store.get("lettersSeen", "");
    const fresh = letters.filter((l) => !l.locked && l.date > seen).length;
  }
  function openMailbox() {
    const open = (letters || []).filter((l) => !l.locked), locked = (letters || []).filter((l) => l.locked);
    const seen = store.get("lettersSeen", ""), fresh = open.filter((l) => l.date > seen).length;
    sheet(`<h2>小信箱</h2><p class="sub">${fresh ? `有 <b>${fresh}</b> 封新信！` : open.length ? `一共收到 ${open.length} 封信。` : "信箱里还空着。"}${locked.length ? `还有 ${locked.length} 封在路上。` : ""}</p>
      <div class="xb-big"><img src="${A}prop-mailbox.webp?v=2" alt=""><div class="xb-row" style="flex-direction:column;align-items:flex-start">
        <a class="xb-btn" href="star-post.html#mailbox" id="readLetters">打开信箱看信</a>
        <a class="xb-btn ghost" href="star-post.html#write">写一封信</a></div></div>
      ${open.length ? `<ul class="xb-list">${open.slice(-5).reverse().map((l) => `<li><span>${esc(l.title)}</span><span>${esc(l.date)}</span></li>`).join("")}</ul>` : ""}`, (el) => {
      el.querySelector("#readLetters").addEventListener("click", () => { const last = open.map((l) => l.date).sort().pop(); if (last) store.set("lettersSeen", last); });
    });
  }


  // ---------- 睡莲池钓鱼（小游戏） ----------
  // 抛竿 → 等鱼咬钩 → 按住屏幕让指针往上、松开往下掉，指针留在金色“完美区间”里，右边的收线进度就涨；
  // 进度满了钓上来，见底了鱼跑掉。鱼越稀有，区间越窄、跑得越快。是哪条鱼抛竿时服务器就定好了。
  const FISH = Object.fromEntries((D.FISH || []).map((f) => [f.id, f])), FTIER = Object.fromEntries((D.FISH_TIERS || []).map((t) => [t.id, t]));
  const fishArt = (id) => (FISH[id] ? `${A}fish-${id}.webp?v=1` : "");
  const companionFish = Object.values(FISH).filter((f) => f.companion);
  const companionFishProgress = (dex) => `旅伴鱼 · 已钓到 ${companionFish.filter((f) => dex[f.id]).length} / ${companionFish.length}`;
  const fishCompanionNote = (f) => f.companion ? `<p class="sub">造型灵感来自 ${esc(f.companion)}</p>` : "";
  function fishSvg(f, dark) {
    const [a, b] = dark ? ["#c9c2b8", "#b3aca2"] : f.c;
    if (f.id === "shrimp" || f.id === "crayking") return `<svg viewBox="0 0 100 60"><path d="M15 38c10-22 40-26 62-14l10-6-4 12 10 4-12 2c-18 14-46 18-66 2z" fill="${a}" stroke="${b}" stroke-width="3"/><path d="M78 24l12-14M80 28l16-6" stroke="${b}" stroke-width="3" fill="none"/>${dark ? "" : '<circle cx="70" cy="30" r="3" fill="#2a2733"/>'}</svg>`;
    return `<svg viewBox="0 0 100 60"><path d="M8 30l16-14v28z" fill="${b}"/><ellipse cx="54" cy="30" rx="36" ry="${f.id === "loach" || f.id === "whitebait" ? 11 : 18}" fill="${a}" stroke="${b}" stroke-width="3"/><path d="M40 16c6 10 6 18 0 28M52 14c6 10 6 22 0 32" stroke="${b}" stroke-width="2.5" fill="none" opacity=".6"/><path d="M50 12l10-8 6 10z" fill="${b}"/>${dark ? "" : '<circle cx="76" cy="26" r="3.6" fill="#2a2733"/><circle cx="77" cy="25" r="1.2" fill="#fff"/>'}</svg>`;
  }
  const fishPic = (f) => { const src = fishArt(f.id); return src ? `<img src="${src}" alt="" loading="lazy">` : fishSvg(f); };
  // 许愿礼物的小插画（Seedream 5.5 画的 xuebao-assets/wg-<id>.webp），图没加载出来就用原来的 emoji
  const wgPic = (g) => `<img class="wg-img" src="${A}wg-${g.id}.webp?v=1" alt="" loading="lazy" onerror="this.replaceWith(document.createTextNode('${g.icon}'))">`;
  let fishUI = null;
  const FSHAD = '<svg viewBox="0 0 60 34" width="100%" height="100%"><path d="M2 17 13 6v22zM12 17C20 3 44 2 57 17 44 32 20 31 12 17z" fill="currentColor"/><circle cx="47" cy="14" r="2.2" fill="#fff"/></svg>';
  const fishBurst = (tier) => { const n = [0, 8, 12, 16, 24][tier] || 8, col = ["", "#9fd7b5", "#7fc4e6", "#c79bf0", "#ffd84a"][tier];
    return Array.from({ length: n }, (_, i) => `<i style="--a:${Math.round(i * 360 / n)}deg;--r:${60 + tier * 14 + (i % 3) * 10}px;--c:${i % 2 ? col : "#fff3b0"};animation-delay:${(i % 4) * 40}ms"></i>`).join(""); };
  // 钓鱼窗口里的小图标：Seedream 5.5 画的（xuebao-assets/fic-*.webp），图没加载出来就退回 emoji
  const fic = (k, emo) => `<span class="fic"><img src="${A}fic-${k}.webp?v=1" alt="" onerror="this.replaceWith(document.createTextNode('${emo}'))"></span>`;
  // 睡莲池钓鱼：一个窗口装下所有东西——上面一张池塘插画，下面「钓鱼 / 鱼篓 / 图鉴」三页，抛竿、收线、看鱼都在这里
  function openFishing(tab = "fish") {
    const H = window.XBHall?.hall;
    if (fishUI) { fishUI.tab?.(tab); return; }
    const el = document.createElement("div"); el.className = "xb-fish"; document.body.append(el); document.body.classList.add("xb-fishing");
    const dim = document.createElement("div"); dim.className = "xb-fish-dim"; document.body.append(dim);
    fishUI = { el, phase: "idle", cast: null, raf: 0, view: tab };
    const F = () => S.fishing || { bait: 5, daily: 20, used: 0, left: 20 };
    const todayKey = (t) => new Date(t).toLocaleDateString("en-US", { timeZone: "America/New_York" });
    const todayCatch = () => (S.fishLog || []).filter((l) => l.ok && todayKey(l.at) === todayKey(now()));
    const busy = () => fishUI.phase !== "idle";
    el.innerHTML = `<div class="fhero"><img src="${A}fish-banner.webp?v=1" alt="" onerror="this.remove()"><div class="fhero-t"><b>睡莲钓鱼池</b><small>池子里据说住着会发光的锦鲤……</small></div><button class="fx" aria-label="收竿离开">×</button><button class="fq" aria-label="怎么钓鱼">?</button></div>
      <div class="fchips"></div><div class="xb-tabs ftabs"><button data-ft="fish">${fic("rod", "🎣")}钓鱼</button><button data-ft="bag">${fic("bag", "🧺")}鱼篓</button><button data-ft="dex">${fic("dex", "📖")}图鉴</button></div><div class="fmain"></div>`;
    const main = el.querySelector(".fmain");
    const chips = () => { const f = F(); el.querySelector(".fchips").innerHTML = `<span>${fic("bait", "🪱")}鱼饵 <b>¥${f.bait}</b>/竿</span><span>${fic("rod", "🎣")}今天还能钓 <b>${f.left}</b>/${f.daily}</span><span>${fic("piggy", "🐷")}存钱罐 <b>${money(S.wallet.balance)}</b></span>`; };
    const setTabs = () => { el.querySelectorAll("[data-ft]").forEach((b) => { b.classList.toggle("on", b.dataset.ft === fishUI.view); b.disabled = busy() && b.dataset.ft !== "fish"; });
      const dex = S.fishDex || {}; el.querySelector('[data-ft="bag"]').lastChild.textContent = `鱼篓${todayCatch().length ? ` ${todayCatch().length}` : ""}`; el.querySelector('[data-ft="dex"]').lastChild.textContent = `图鉴 ${Object.keys(dex).length}/${(D.FISH || []).length}`; };
    const close = () => { document.body.classList.remove("xb-fishing"); cancelAnimationFrame(fishUI?.raf); removeEventListener("keydown", onKey, true); removeEventListener("keyup", onKeyUp, true); el.remove(); dim.remove(); fishUI = null; H?.fishEnd?.(); };
    const quit = () => (fishUI?.phase === "casting" || fishUI?.phase === "fight" ? reel(false, true) : close());
    el.querySelector(".fx").onclick = quit; dim.onclick = () => { if (!busy()) close(); };
    el.querySelector(".ftabs").addEventListener("click", (e) => { const b = e.target.closest("[data-ft]"); if (b && !b.disabled) show(b.dataset.ft); });
    let holding = false;
    // 钓鱼时空格只用来收线，不让它触发跳跃（跳一下会把钓鱼动作打断）
    const MOVE = /^(Arrow(Up|Down|Left|Right)|Key[WASD]|ShiftLeft|ShiftRight)$/;
    const onKey = (e) => { if (fishUI?.guide) { if (e.key === "Escape") { e.preventDefault(); e.stopImmediatePropagation(); fishUI.closeGuide(); } else if (e.code === "Space") { e.preventDefault(); e.stopImmediatePropagation(); } return; } if (e.code === "Space") { e.preventDefault(); e.stopImmediatePropagation(); holding = true; if (fishUI?.phase === "idle" && fishUI.view === "fish" && !e.repeat && !main.querySelector("#fCast, #fAgain")?.disabled) cast(); } else if (e.key === "Escape") quit(); else if (MOVE.test(e.code)) e.stopImmediatePropagation(); };
    const onKeyUp = (e) => { if (e.code === "Space") { e.stopImmediatePropagation(); holding = false; } };
    addEventListener("keydown", onKey, true); addEventListener("keyup", onKeyUp, true);
    function show(v, arg) { if (busy() && v !== "fish") return; fishUI.view = v; chips(); setTabs(); main.scrollTop = 0; ({ fish: idle, bag, dex, detail })[v](arg); }
    fishUI.tab = (v) => show(v);
    // ---- 钓鱼页：怎么玩 + 抛竿 ----
    function idle(msg = "") {
      fishUI.phase = "idle"; fishUI.view = "fish"; setTabs(); chips(); H?.fishSet?.({ phase: "idle" });
      const f = F(), xue = who() === "雪", can = xue && f.left > 0 && S.wallet.balance >= f.bait - 0.001;
      if (!xue && !msg) msg = "鱼饵用的是雪雪存钱罐里的钱，让雪雪来钓吧～（鱼篓和图鉴可以随便看）";
      main.innerHTML = `${msg ? `<p class="fwarn">${msg}</p>` : ""}
        <ol class="fhow"><li><i>1</i><span>抛竿，等浮标<b>往下一沉</b></span></li><li><i>2</i><span><b>按住</b>屏幕或空格，浮标往上；<b>松手</b>往下</span></li><li><i>3</i><span>把浮标留在<b>鱼影</b>那一格里，收线圈满了就钓上来</span></li></ol>
        <div class="frow big"><button class="xb-btn fcast" id="fCast" ${can ? "" : "disabled"}>${fic("rod", "🎣")}${f.left > 0 ? `抛竿 · ¥${f.bait}` : "今天的竿用完啦"}</button><button class="xb-btn ghost" id="fStop">先不钓</button></div>
        <p class="fsub">${f.left > 0 ? (can ? "钓上来的鱼直接卖掉，钱进存钱罐（不算进每周 520）" : xue ? "存钱罐里的钱不够买鱼饵啦" : "") : "明天再来，池子里的鱼跑不掉～"}</p>
        <div class="fpeek"><div><h4>今天的鱼篓<button data-go="bag">全部 ›</button></h4><div class="fstrip">${todayCatch().slice(0, 8).map((l) => `<button data-fish="${l.fish}">${fishPic(FISH[l.fish])}</button>`).join("") || '<span class="empty">今天还没钓到鱼</span>'}</div></div>
          <div><h4>池子里还藏着 ${(D.FISH || []).filter((x) => !(S.fishDex || {})[x.id]).length} 种没见过的鱼<button data-go="dex">图鉴 ›</button></h4><div class="fstrip">${(D.FISH || []).filter((x) => !(S.fishDex || {})[x.id]).sort((x, y) => y.tier - x.tier).slice(0, 8).map((x) => `<button class="sec" data-fish="${x.id}">${fishPic(x)}</button>`).join("") || '<span class="empty">全部都钓到过啦！</span>'}</div></div></div>`;
      main.querySelectorAll("[data-go]").forEach((b) => (b.onclick = () => show(b.dataset.go)));
      main.querySelector("#fCast")?.addEventListener("click", cast); main.querySelector("#fStop").onclick = close;
    }
    // ---- 鱼篓：今天钓到的鱼，往下是以前的记录（查看更多） ----
    function bag() {
      const all = (S.fishLog || []).filter((l) => FISH[l.fish]), today = todayCatch(), earn = today.reduce((a, l) => a + (l.price || 0), 0);
      const row = (l) => { const f = FISH[l.fish], t = FTIER[f.tier]; return `<li class="fbag-i${l.ok ? "" : " miss"}"><button data-fish="${f.id}"><span class="fpic">${fishPic(f)}</span><span class="fbag-t"><b>${esc(f.name)}</b><small><i style="background:${t.color}">${t.name}</i>${l.ok ? `${l.cm} cm` : "跑掉了"} · ${md(l.at)} ${hm(l.at)}</small></span><span class="fbag-p">${l.ok ? `+¥${l.price}` : "—"}</span></button></li>`; };
      main.innerHTML = `<div class="fbag-sum"><div><b>${today.length}</b><small>今天钓到</small></div><div><b>¥${Math.round(earn * 100) / 100}</b><small>今天卖了</small></div><div><b>${all.filter((l) => l.ok).length}</b><small>一共钓到</small></div></div>
        ${all.length ? `<ul class="fbag">${moreList(all, row, 12)}</ul>` : `<p class="fempty">鱼篓还是空的，去抛一竿吧～</p>`}`;
    }
    // ---- 图鉴：按稀有度分组，点一条鱼在窗口里看详情 ----
    function dex() {
      const dx = S.fishDex || {};
      main.innerHTML = `<p class="sub">${companionFishProgress(dx)}</p>` + (D.FISH_TIERS || []).map((t) => { const L = D.FISH.filter((f) => f.tier === t.id);
        return `<h3 class="fgrp"><i style="background:${t.color}"></i>${t.name}<small>${L.filter((f) => dx[f.id]).length} / ${L.length}</small></h3><div class="fdex">${L.map((f) => { const d = dx[f.id], secret = !d && f.tier >= 3;
          return `<button class="fdex-c t${t.id}${d ? "" : secret ? " secret" : " locked"}" data-fish="${f.id}"><span class="fpic">${fishPic(f)}</span><b>${d || !secret ? esc(f.name) : "？？？"}</b><small>${d ? `钓到 ${d.n} 次` : secret ? "还没遇见" : `¥${f.price}`}</small></button>`; }).join("")}</div>`; }).join("");
    }
    function detail(id) {
      const f = FISH[id]; if (!f) return dex(); const t = FTIER[f.tier], d = (S.fishDex || {})[id], secret = !d && f.tier >= 3;
      main.innerHTML = `<button class="xb-link fback">‹ 返回图鉴</button><div class="xb-fishhero t${f.tier}${d ? "" : secret ? " secret" : " locked"}">${fishPic(f)}</div>
        <h3 class="fdt"><span class="ftag" style="background:${t.color}">${t.name}</span>${secret ? "神秘的鱼" : esc(f.name)}</h3>
        <p class="fnote">${secret ? "据说只有运气很好的时候才会上钩……钓到它，这里就会写上它的故事。" : esc(f.note)}</p>${d ? fishCompanionNote(f) : ""}
        <ul class="xb-list"><li><span>售价</span><span>¥${f.price}</span></li><li><span>体长</span><span>${f.cm[0]}–${f.cm[1]} cm</span></li><li><span>钓到</span><span>${d ? `${d.n} 次 · 最大 ${d.best} cm` : "还没钓到"}</span></li><li><span>上钩难度</span><span>${["", "好钓", "要点耐心", "挺难的", "非常难"][f.tier]}</span></li></ul>`;
      main.querySelector(".fback").onclick = () => show("dex");
    }
    main.addEventListener("click", (e) => { const b = e.target.closest("[data-fish]"); if (b) { fishUI.view = "dex"; setTabs(); detail(b.dataset.fish); main.scrollTop = 0; } });
    async function cast() {
      if (fishUI.phase !== "idle") return;
      fishUI.phase = "casting"; fishUI.view = "fish"; setTabs(); Sound.pop();
      try { S = await api({ action: "fish", role: who(), op: "cast" }); render(); }
      catch (e) { if (e.data?.wallet) { S = e.data; render(); } idle(e.message); return; }
      if (!fishUI) return;
      const c = S.cast; fishUI.cast = c; chips();
      H?.fishSet?.({ phase: "cast" });
      main.innerHTML = `<div class="fpond"><i class="pad a"></i><i class="pad b"></i><i class="line"></i><i class="rip"></i><i class="rip r2"></i><i class="bob"></i><b class="bang">!</b></div><p class="fsub">浮标漂在水面上……等鱼上钩</p>`;
      const wait = 1400 + Math.random() * 2200;
      setTimeout(() => {
        if (fishUI?.phase !== "casting") return;
        H?.fishSet?.({ phase: "bite" }); Sound.pop?.(); main.querySelector(".fpond")?.classList.add("bite");
        main.querySelector(".fsub").textContent = "有动静了！";
        setTimeout(() => { if (fishUI?.phase === "casting") fight(c); }, 620);
      }, wait);
    }
    function fight(c) {
      fishUI.phase = "fight";
      const tc = FTIER[c.tier]?.color || "#e8b53a";
      main.innerHTML = `<div class="fbody fight"><div class="fstat"><b>上钩了！</b><span>按住收线，松手浮标下沉</span></div>
        <div class="fgame"><div class="fbar"><div class="fzone" style="--tc:${tc}"><span class="ffish">${FSHAD}</span></div><div class="fptr"></div></div>
          <div class="fside"><div class="fring"><svg viewBox="0 0 120 120"><defs><linearGradient id="fgrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7fd6a0"/><stop offset="1" stop-color="${tc}"/></linearGradient></defs><circle class="trk" cx="60" cy="60" r="52"/><circle class="arc" cx="60" cy="60" r="52"/></svg><i class="spk"></i>
            <div class="fcore"><span class="fshadow">${FSHAD}</span><b class="fpct">30%</b></div></div><p class="ftip">稳住…</p><p class="fsub">${FTIER[c.tier]?.name || ""}的鱼</p></div></div></div>`;
      const zoneEl = main.querySelector(".fzone"), ptrEl = main.querySelector(".fptr"), arcEl = main.querySelector(".fring .arc"), ringEl = main.querySelector(".fring"), pctEl = main.querySelector(".fpct"), tipEl = main.querySelector(".ftip"), game = main.querySelector(".fbody");
      let tipState = "";
      const down = (e) => { e.preventDefault(); holding = true; }, up = () => { holding = false; };
      game.addEventListener("pointerdown", down); addEventListener("pointerup", up); addEventListener("pointercancel", up);
      // 难度（2026-11-30 调低）：区间里每秒 +16%，出了区间每秒 −6%，从 30% 开始，头 1.5 秒不掉；浮标手感更“肉”一点
      let zc = 0.5, zt = 0.5, zv = 0, nextT = 1.5, p = 0.5, v = 0, prog = 0.3, T = 0, last = performance.now();
      const zs = c.zone, sp = c.speed;
      zoneEl.style.height = zs * 100 + "%";
      const step = (now) => {
        if (!fishUI || fishUI.phase !== "fight") return;
        const dt = Math.min(0.05, (now - last) / 1000); last = now; T += dt;
        if (T > nextT) { zt = zs / 2 + Math.random() * (1 - zs); nextT = T + (0.7 + Math.random() * 1.3) / sp; }
        zv += ((zt - zc) * 4 * sp - zv * 3.4) * dt; zc = Math.min(1 - zs / 2, Math.max(zs / 2, zc + zv * dt));
        v += (holding ? 2.0 : -1.7) * dt; v *= 1 - 2.2 * dt; p += v * dt;
        if (p < 0) { p = 0; v = Math.max(0, v) * 0.2; } if (p > 1) { p = 1; v = Math.min(0, v) * 0.2; }
        const inZ = Math.abs(p - zc) < zs / 2 + 0.02;
        prog = Math.min(1, Math.max(0, prog + (inZ ? 0.16 : T < 1.5 ? 0 : -0.06) * dt));
        zoneEl.style.bottom = (zc - zs / 2) * 100 + "%"; ptrEl.style.bottom = `calc(${p * 100}% - 15px)`;
        arcEl.style.strokeDashoffset = (326.7 * (1 - prog)).toFixed(1); pctEl.textContent = Math.round(prog * 100) + "%";
        zoneEl.classList.toggle("on", inZ); ringEl.classList.toggle("reeling", inZ); game.classList.toggle("shake", !inZ && prog < 0.3);
        const ts = inZ ? (prog > 0.8 ? "near" : "in") : prog < 0.2 ? "danger" : "out";
        if (ts !== tipState) { tipState = ts; tipEl.className = "ftip " + ts; tipEl.textContent = { in: "收线中…", near: "快上来了！", out: "鱼在挣扎！", danger: "要跑了！" }[ts]; }
        H?.fishSet?.({ phase: "fight", tension: prog, out: !inZ });
        if (prog >= 1) { cleanup(); reel(true); return; }
        if (prog <= 0 || T > 50) { cleanup(); reel(false); return; }
        fishUI.raf = requestAnimationFrame(step);
      };
      const cleanup = () => { game.removeEventListener("pointerdown", down); removeEventListener("pointerup", up); removeEventListener("pointercancel", up); holding = false; };
      fishUI.raf = requestAnimationFrame(step);
    }
    async function reel(ok, quitting) {
      if (!fishUI) return;
      const c = fishUI.cast; fishUI.phase = "reel"; cancelAnimationFrame(fishUI.raf);
      H?.fishSet?.({ phase: ok ? "caught" : "lost" });
      let r = null;
      try { S = await api({ action: "fish", role: who(), op: "reel", id: c?.id, ticket: c?.ticket, ok: !!ok }); render(); r = S.reel; }
      catch (e) { if (e.data?.wallet) { S = e.data; render(); } }
      if (quitting || !fishUI) { if (fishUI) close(); return; }
      fishUI.phase = "idle"; setTabs(); chips();
      const f = FISH[r?.fish], again = `<div class="frow big"><button class="xb-btn fcast" id="fAgain" ${F().left > 0 && S.wallet.balance >= F().bait - 0.001 ? "" : "disabled"}>${fic("rod", "🎣")}再来一竿 · ¥${F().bait}</button><button class="xb-btn ghost" id="fStop">收竿</button></div>`;
      if (ok && r?.ok && f) {
        Sound.pop?.();
        const banner = f.tier >= 3 ? `<div class="fbanner t${f.tier}">${f.tier === 4 ? "✦ 传说 ✦" : "稀有！"}</div>` : "";
        main.innerHTML = `${banner}<div class="fcatch t${f.tier}"><div class="fburst">${fishBurst(f.tier)}</div><div class="fpic">${fishPic(f)}</div><div><span class="ftier" style="background:${FTIER[f.tier].color}">${FTIER[f.tier].name}</span>${r.isNew ? '<span class="fnew">新！</span>' : ""}
          <h3>${esc(f.name)}</h3><p>${r.cm} cm${r.best && !r.isNew ? " · 最大的一条！" : ""}</p><p class="fnote">${esc(f.note)}</p><p class="fprice">卖了 <b>+¥${r.price}</b></p></div></div>${again}`;
      } else {
        main.innerHTML = `<div class="flost"><span class="fshadow" style="display:inline-block;width:64px;color:#3c8fae">${FSHAD}</span></div><p class="fmsg">${f ? `是一条<b>${FTIER[f.tier].name}</b>的鱼……` : ""}线一松，它跑掉了。<br>下一竿一定行！</p>${again}`;
      }
      main.querySelector("#fStop").onclick = close;
      main.querySelector("#fAgain").onclick = () => { idle(); cast(); };
    }
    // ---- 玩法指引：第一次进钓鱼自动打开；之后点横幅左上角的“？”再看 ----
    const GUIDE = [
      { h: "抛一竿", p: "点<b>抛竿</b>，花 <b>¥5</b> 鱼饵把线甩进池子。每天最多钓 <b>20</b> 竿，鱼饵用雪雪存钱罐里的钱。", art: `<div class="gpond"><i class="pad"></i><i class="gline"></i><i class="gbob"></i></div>` },
      { h: "等鱼咬钩", p: "浮标漂在水面上。看到它<b>往下一沉、冒出“！”</b>，就是鱼上钩了，会自动进入收线。", art: `<div class="gpond bite"><i class="pad"></i><i class="gline"></i><i class="gbob"></i><b>!</b></div>` },
      { h: "按住收线", p: "左边竖条里有一格<b>发光的鱼影</b>在上下游。<b>按住</b>屏幕（电脑按住<b>空格</b>）浮标往上，<b>松手</b>往下沉。把浮标留在鱼影那格里，右边的收线圈就会涨。", art: `<div class="gbar"><div class="gzone"></div><div class="gptr"></div></div><div class="gring"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="50"/><circle class="arc" cx="60" cy="60" r="50"/></svg></div>` },
      { h: "钓上来！", p: "收线圈<b>满了</b>就钓上来，鱼直接卖掉、钱进存钱罐，还会记进<b>鱼篓</b>和<b>图鉴</b>。圈<b>见底</b>或拖太久，鱼就跑了。越稀有的鱼，鱼影越小、游得越快。", art: `<div class="gcatch">🐟<i>+¥</i></div>` },
    ];
    function guide(first) {
      if (!fishUI || el.querySelector(".fguide")) return;
      const g = document.createElement("div"); g.className = "fguide"; el.append(g); fishUI.guide = true;
      let k = 0;
      const done = () => { try { localStorage.setItem("xb-fish-guide-v1", "1"); } catch (e) {} g.remove(); if (fishUI) fishUI.guide = false; };
      const draw = () => {
        const s0 = GUIDE[k], last = k === GUIDE.length - 1;
        g.innerHTML = `<div class="gcard" role="dialog" aria-label="钓鱼怎么玩"><button class="gx" aria-label="关闭指引">×</button>
          <small>${first ? "第一次钓鱼？先看看怎么玩" : "钓鱼怎么玩"} · ${k + 1}/${GUIDE.length}</small>
          <div class="gart s${k}">${s0.art}</div><h3>${s0.h}</h3><p>${s0.p}</p>
          <div class="gdots">${GUIDE.map((_, i) => `<i class="${i === k ? "on" : ""}"></i>`).join("")}</div>
          <div class="frow"><button class="xb-btn ghost" data-g="prev" ${k ? "" : "disabled"}>上一步</button><button class="xb-btn" data-g="next">${last ? "开始钓鱼" : "下一步"}</button></div></div>`;
        g.querySelector(".gx").onclick = done;
        g.querySelector('[data-g="prev"]').onclick = () => { if (k) { k--; draw(); } };
        g.querySelector('[data-g="next"]').onclick = () => { if (last) done(); else { k++; draw(); } };
      };
      draw();
    }
    fishUI.closeGuide = () => el.querySelector(".fguide .gx")?.click();
    el.querySelector(".fq").onclick = () => { if (!busy()) guide(false); };
    show(tab);
    let seen = false; try { seen = localStorage.getItem("xb-fish-guide-v1") === "1"; } catch (e) {}
    if (!seen) guide(true);
  }

  function openFish(id, back) {
    const f = FISH[id]; if (!f) return; const t = FTIER[f.tier], d = (S.fishDex || {})[id];
    const secret = !d && f.tier >= 3;
    sheet(`<h2>${esc(f.name)}</h2><p class="sub"><span class="ftag" style="background:${t.color}">${t.name}</span> 售价 <b>¥${f.price}</b> · 体长 ${f.cm[0]}–${f.cm[1]} cm</p>
      <div class="xb-fishhero t${f.tier}${d ? "" : secret ? " secret" : " locked"}">${fishPic(f)}</div>
      <p class="xb-wish-card">${secret && f.companion ? "钓到后，就能看清她的模样。" : esc(f.note)}</p>${d ? fishCompanionNote(f) : ""}
      <ul class="xb-list"><li><span>钓到</span><span>${d ? `${d.n} 次` : "还没钓到"}</span></li>${d ? `<li><span>最大的一条</span><span>${d.best} cm</span></li><li><span>第一次钓到</span><span>${md(d.first)}</span></li>` : ""}
        <li><span>上钩难度</span><span>${["", "好钓", "要点耐心", "挺难的", "非常难"][f.tier]}</span></li></ul>
      <div class="xb-row"><button class="xb-btn ghost" id="fishBack">返回图鉴</button></div>`, (el) => { el.querySelector("#fishBack").onclick = () => (back || (() => openAlbum("fish")))(); });
  }

  // ---------- 小动物的小档案和昵称 ----------
  const PET_DEFAULT = { cat: "布偶猫", bunny: "小兔子", husky: "哈士奇" };
  const PET_PROFILE = {
    cat: { kind: "布偶猫", age: "两岁半", trait: "慵懒、黏人，但嘴很硬", like: "晒太阳、窝在沙发底下、偷看池子里的小鱼", dislike: "被抱太久、下雨天", secret: "每天晚上会偷偷跑到壁炉边，等泽泽给它留的小鱼干。" },
    bunny: { kind: "垂耳小兔", age: "一岁", trait: "胆小又好奇，不高兴就跺后脚", like: "胡萝卜、被摸耳朵、在蘑菇圈旁边蹦来蹦去", dislike: "打雷、哈士奇突然冲过来", secret: "它把最喜欢的一根胡萝卜藏在了秋千下面。" },
    husky: { kind: "哈士奇", age: "三岁", trait: "精力用不完，傻乎乎的拆家小能手", like: "雪天、扔球（但从来不把球叼回来）、对着天空唱歌", dislike: "洗澡、被关在屋外", secret: "其实它很怕那只小猫，每次都绕着走。" }
  };
  const petName = (k) => S?.pets?.[k]?.name || PET_DEFAULT[k];
  function applyPetNames() {
    for (const k of Object.keys(PET_DEFAULT)) {
      if (CAST?.[k]) CAST[k].name = petName(k);
      const sp = window.XBHall?.hall?.SPOTS?.["pet-" + k]; if (sp) sp.name = petName(k);
    }
  }
  function openPetProfile(kind) {
    const P = PET_PROFILE[kind]; if (!P) return;
    sheet(`<h2>${esc(petName(kind))}的小档案</h2><p class="sub">${esc(P.kind)} · ${esc(P.age)}${S?.pets?.[kind]?.name ? ` · 本名${esc(PET_DEFAULT[kind])}` : ""}</p>
      <div class="xb-big"><img src="${A}pet-${kind}.webp" alt="" style="max-height:160px"><ul class="xb-list" style="flex:1">
        <li><span>性格</span><span>${esc(P.trait)}</span></li><li><span>喜欢</span><span>${esc(P.like)}</span></li><li><span>讨厌</span><span>${esc(P.dislike)}</span></li></ul></div>
      <p class="xb-wish-card">小秘密：${esc(P.secret)}</p>
      <div class="xb-sec"><h3>昵称</h3><div class="xb-row"><input class="xb-input" id="petNick" maxlength="8" placeholder="${esc(PET_DEFAULT[kind])}" value="${esc(S?.pets?.[kind]?.name || "")}"><button class="xb-btn" id="petSave">改名</button></div>
      <p class="sub">最多 8 个字，留空就是原来的名字。两个人看到的一样。</p><p class="xb-err" id="err"></p></div>`, (el) => {
      el.querySelector("#petSave").onclick = async () => {
        try { S = await api({ action: "pet", op: "rename", kind, name: el.querySelector("#petNick").value }); render(); Sound.pop(); openPetProfile(kind); }
        catch (e) { el.querySelector("#err").textContent = e.message; }
      };
    });
  }

  // ---------- 图鉴 ----------
  const PAL = [["#f6d9c9", "#cfe1f2", "#f9efe0"], ["#d9ead3", "#f5dfb8", "#eef4e4"], ["#dde3f6", "#f2cfd6", "#f5f0fa"], ["#f9e2b8", "#cfe6e0", "#fff3dc"], ["#e6d6f0", "#cde4f6", "#f6eefb"]];
  const palFor = (id) => PAL[[...id].reduce((a, c) => a + c.charCodeAt(0), 0) % PAL.length];
  function fallbackBg(id) { const p = palFor(id); return `radial-gradient(circle at 30% 30%, ${p[0]}, transparent 60%), linear-gradient(160deg, ${p[2]}, ${p[1]})`; }
  const pcSrc = (id) => (ART.pc[id] ? `${A}pc-${id}.webp` : "");
  const svSrc = (id) => (ART.sv[id] ? `${A}sv-${id}.webp` : `${A}ic-gift.webp`);
  // 旅伴头像：手办团用手办屋同一份缩略图；鸣潮用 xuebao-assets/ch-<id>.webp
  const chSrc = (id) => { const c = CHAR[id]; return !c ? "" : c.img || (c.from !== "fig" ? `${A}ch-${id}.webp` : ""); };

  function openAlbum(tab = "pc") {
    const got = S.collection || {}, met = S.meets || {};
    const nPc = Object.keys(got).length, nCh = Object.keys(met).length;
    const tiers = { 1: "普通", 2: "少见", 3: "稀有" };
    const { REGIONS: RG = [], PLACES: PLC = {} } = PL();
    const byRegion = (cell) => { const groups = RG.map((r) => [r, D.DESTS.filter((d) => PLC[d.id]?.region === r)]).filter(([, L]) => L.length);
      const rest = D.DESTS.filter((d) => !RG.includes(PLC[d.id]?.region)); if (rest.length) groups.push(["其他", rest]);
      return groups.map(([r, L]) => `<h3 class="xb-grp">${r}<small>${L.filter((d) => got[d.id]).length} / ${L.length}</small></h3><div class="xb-grid">${L.map(cell).join("")}</div>`).join(""); };
    const pcCell = (d) => got[d.id]
      ? `<button class="xb-cell" data-pc="${d.id}"><span class="xb-tier t${d.tier}">${tiers[d.tier]}</span><div class="thumb" style="background-image:${pcSrc(d.id) ? `url(${pcSrc(d.id)})` : fallbackBg(d.id)}"></div><p>${esc(d.place)}</p></button>`
      : `<div class="xb-cell locked"><span class="xb-tier t${d.tier}">${tiers[d.tier]}</span><div class="thumb" style="background-image:${pcSrc(d.id) ? `url(${pcSrc(d.id)})` : fallbackBg(d.id)}"></div><p>${esc(d.place)}<br><span class="xb-count">还没去过</span></p></div>`;
    const svCell = (d) => got[d.id]
      ? `<button class="xb-cell" data-pc="${d.id}"><div class="thumb sq" style="background-image:url(${svSrc(d.id)})"></div><p>${esc(d.gift)}</p></button>`
      : `<div class="xb-cell locked"><div class="thumb sq" style="background-image:url(${svSrc(d.id)})"></div><p>${esc(d.gift)}<br><span class="xb-count">未收集</span></p></div>`;
    // 旅伴分两组：鸣潮、高能手办团；还没遇见的是剪影，名字先藏起来
    const chCell = (c) => met[c.id]
      ? `<button class="xb-cell ch" data-companion="${c.id}"><div class="thumb sq ch-img" style="background-image:url(${chSrc(c.id)})"></div><p>${esc(c.name)}<br><span class="xb-count">遇见 ${met[c.id]} 次</span></p></button>`
      : `<button class="xb-cell ch unmet" data-companion="${c.id}"><div class="thumb sq ch-img shadow" style="background-image:url(${chSrc(c.id)})"></div><p>${esc(c.name)}<br><span class="xb-count">未遇见</span></p></button>`;
    const grp = (from, title) => { const L = D.CHARS.filter((c) => (c.from || "ww") === from), n = L.filter((c) => met[c.id]).length;
      return `<h3 class="xb-grp">${title}<small>${n} / ${L.length}</small></h3><div class="xb-grid">${L.sort((a, b) => (met[b.id] ? 1 : 0) - (met[a.id] ? 1 : 0)).map(chCell).join("")}</div>`; };
    const chs = grp("ww", "鸣潮") + grp("fig", "高能手办团");
    const wishes = (S.wishes || []).map(w => wishById[w.gift]).filter(Boolean);
    const wishList = wishes.length ? moreList(wishes, (g) => `<div class="xb-cell"><div class="thumb sq xb-wish-icon">${wgPic(g)}</div><p><strong>${esc(g.name)}</strong><br>${esc(g.note)}</p></div>`, 12, "div")
      : '<p class="sub">许愿树抽到的礼物会收在这里。</p>';
    // 礼物记录：每次带回来的东西，按天分组，新的在上面
    const hist = (S.history || []).filter((g) => DEST[g.dest]);
    const day = (t) => { const d = new Date(t); return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`; };
    const logItem = (g, i) => { const d = DEST[g.dest], c = g.meet && CHAR[g.meet];
      const tags = [g.first ? "见面礼" : "", g.money > 0 ? `¥${g.money}` : "", g.frag > 0 ? `碎片 +${g.frag}` : "", g.coupon ? "奶茶券 1 张" : "", g.newStamp ? "新明信片" : "", g.skinDone ? "集齐一个皮肤" : "", c ? `遇见 ${c.name}` : "", g.special ? `特别礼物：${g.special.title}` : ""].filter(Boolean);
      return `<li class="xb-log"><span class="t">${hm(g.at)}</span><div><button class="xb-link" data-log="${i}">${esc(d.place)}</button><small> · 带回 ${esc(d.gift)}</small><div class="tags">${tags.map((x) => `<i>${esc(x)}</i>`).join("")}</div></div></li>`; };
    let lastDay = "";
    const logs = hist.length ? `<ul class="xb-list xb-loglist">${moreList(hist, (g, i) => { const k = day(g.at), h = k !== lastDay ? `<li class="xb-logday">${k}</li>` : ""; lastDay = k; return h + logItem(g, i); }, 20)}</ul><p class="sub">共 ${hist.length} 份礼物${hist.length >= 300 ? "（只保留最近 300 份）" : ""}</p>`
      : '<p class="sub">还没有领过礼物。</p>';
    const dex = S.fishDex || {}, nF = Object.values(FISH).filter((f) => dex[f.id]).length;
    const fishDex = `<p class="sub">钓到过 ${nF} / ${(D.FISH || []).length} 种鱼${S.fishing ? ` · 今天还能钓 ${S.fishing.left} 竿` : ""}</p><p class="sub">${companionFishProgress(dex)}</p>` + (D.FISH_TIERS || []).map((t) => { const L = D.FISH.filter((f) => f.tier === t.id);
      return `<h3 class="xb-grp">${t.name}<small>${L.filter((f) => dex[f.id]).length} / ${L.length}</small></h3><div class="xb-grid">${L.map((f) => dex[f.id]
        ? `<button class="xb-cell fishc t${t.id}" data-fish="${f.id}"><span class="xb-tier" style="background:${t.color};color:#fff">${t.name}</span><div class="thumb sq fpic">${fishPic(f)}</div><p>${esc(f.name)} · ¥${f.price}<br><span class="xb-count">钓到 ${dex[f.id].n} 次 · 最大 ${dex[f.id].best}cm</span></p></button>`
        : `<button class="xb-cell fishc locked${t.id >= 3 ? " secret" : ""}" data-fish="${f.id}"><span class="xb-tier" style="background:${t.color};color:#fff">${t.name}</span><div class="thumb sq fpic">${fishPic(f)}</div><p>${esc(f.name)} · ¥${f.price}<br><span class="xb-count">${t.id >= 3 ? "钓上来才能看清它" : "未钓到"}</span></p></button>`).join("")}</div>`; }).join("");
    sheet(`<h2>小屋收藏</h2><p class="sub">去过 ${nPc} / ${D.DESTS.length} 个地方 · 遇见 ${nCh} / ${D.CHARS.length} 位旅伴</p>
      <div class="xb-tabs"><button data-t="pc">明信片</button><button data-t="sv">纪念品</button><button data-t="ch">旅伴</button><button data-t="wish">许愿礼物</button><button data-t="fish">鱼塘图鉴</button><button data-t="log">礼物记录</button></div>
      <div data-g="pc">${byRegion(pcCell)}</div><div data-g="sv">${byRegion(svCell)}</div><div data-g="fish">${fishDex}</div><div data-g="log">${logs}</div><div data-g="ch">${chs}</div><div class="xb-grid" data-g="wish">${wishList}</div>`, (el) => {
      const show = (t) => { tab = t; el.querySelectorAll("[data-t]").forEach((b) => b.classList.toggle("on", b.dataset.t === t)); el.querySelectorAll("[data-g]").forEach((g) => (g.hidden = g.dataset.g !== t)); };
      el.querySelectorAll("[data-t]").forEach((b) => b.addEventListener("click", () => show(b.dataset.t)));
      el.querySelectorAll("[data-pc]").forEach((b) => b.addEventListener("click", () => {
        const g = S.history.find((h) => h.dest === b.dataset.pc) || { dest: b.dataset.pc, at: got[b.dataset.pc] };
        openPostcard(g, () => openAlbum(tab));
      }));
      el.querySelectorAll("[data-companion]").forEach(b => b.onclick = () => openCompanion(b.dataset.companion));
      el.querySelectorAll("[data-fish]").forEach((b) => b.addEventListener("click", () => openFish(b.dataset.fish, () => openAlbum("fish"))));
      el.addEventListener("click", (e) => { const b = e.target.closest("[data-log]"); if (b) openPostcard(hist[Number(b.dataset.log)], () => openAlbum("log")); });
      show(tab);
    });
  }

  // ---------- 衣柜：背包（点一下换上）+ 衣服图鉴（每套的设定图和小故事） ----------
  // 衣服目录在 xuebao-src/eri-model.js 的 ERI_OUTFITS；只显示服务器上已获得的（S.outfits，默认只有樱落神乐），
  // 所以新衣服可以先跟着代码上线，发放（管理员 giveOutfit）之后才出现。穿哪套也存在服务器上（S.outfit）。
  // 套装自带头饰（圣诞帽）会盖住头顶的小鸭，换下这套小鸭自己回来。
  const outfitSrc = (o) => `${A}${o.art}`;
  const ownedOutfits = () => { const E = window.XBEri, have = S?.outfits?.length ? S.outfits : ["miko"]; return (E?.OUTFITS || []).filter((o) => have.includes(o.id) && E.SKINS[o.id]); };
  function openWardrobe(tab = "bag") {
    const E = window.XBEri, own = ownedOutfits();
    if (!E || !own.length) { sheet(`<h2>衣柜</h2><p class="sub">小屋还在加载，等她站好再来换衣服吧～</p>`); return; }
    const cur = E.skin;
    const cell = (o, act) => `<button class="xb-cell wd${o.id === cur ? " on" : ""}" data-${act}="${o.id}">${o.id === cur ? '<span class="wd-on">穿着中</span>' : ""}<div class="thumb sq" style="background-image:url(${outfitSrc(o)})"></div><p>${esc(o.name)}</p></button>`;
    sheet(`<h2>衣柜</h2><p class="sub">已收集 ${own.length} 套衣服</p>
      <div class="xb-tabs"><button data-t="bag">背包</button><button data-t="dex">衣服图鉴</button></div>
      <div data-g="bag"><p class="sub wd-tip">点一下就换上。</p><div class="xb-grid">${own.map((o) => cell(o, "wear")).join("")}</div></div>
      <div data-g="dex"><p class="sub wd-tip">收集到的每一套衣服都在这里，点开看看它的样子。</p><div class="xb-grid">${own.map((o) => cell(o, "od")).join("")}</div></div>`, (el) => {
      const show = (t) => { tab = t; el.querySelectorAll("[data-t]").forEach((b) => b.classList.toggle("on", b.dataset.t === t)); el.querySelectorAll("[data-g]").forEach((g) => (g.hidden = g.dataset.g !== t)); };
      el.querySelectorAll("[data-t]").forEach((b) => b.addEventListener("click", () => { show(b.dataset.t); }));
      el.querySelectorAll("[data-wear]").forEach((b) => b.addEventListener("click", () => wearOutfit(b.dataset.wear, () => openWardrobe("bag"))));
      el.querySelectorAll("[data-od]").forEach((b) => b.addEventListener("click", () => openOutfit(b.dataset.od, () => openWardrobe("dex"))));
      show(tab);
    });
  }
  // 穿哪套是存在服务器上的配置（S.outfit），换了以后哪台设备进来都是这一套；本机 localStorage 只是缓存，让 3D 场景一打开就先穿对
  const eriSkinPreview = new URLSearchParams(location.search).get("eriSkin"); // ?eriSkin=xx 只临时预览，不跟服务器同步
  let outfitSaving = null;
  function wearOutfit(id, then) {
    const E = window.XBEri, o = ownedOutfits().find((x) => x.id === id); if (!o) return;
    if (E.skin !== id) {
      E.setSkin(id); store.set("eriSkin", id); Sound.pop(); window.XBGame?.react?.(o.hat ? "戴上圣诞帽啦～小鸭在帽子里取暖！" : `换上${o.name}啦～`);
      outfitSaving = id;
      api({ action: "outfit", id }).then((d) => { if (outfitSaving === id) outfitSaving = null; S = d; render(); })
        .catch((e) => { if (outfitSaving === id) outfitSaving = null; syncOutfit(); window.XBGame?.react?.(`衣服没存上：${e.message}`); });
    }
    then?.();
  }
  function syncOutfit() {
    const E = window.XBEri; if (!E || !S?.outfit || S.offline || outfitSaving || eriSkinPreview) return;
    if (E.skin !== S.outfit && E.SKINS[S.outfit]) { E.setSkin(S.outfit); store.set("eriSkin", S.outfit); }
  }
  function openOutfit(id, back) {
    const E = window.XBEri, o = ownedOutfits().find((x) => x.id === id); if (!o) return;
    const wearing = E.skin === id;
    sheet(`<h2>${esc(o.name)}</h2><p class="sub">${wearing ? "穿着中" : "在背包里"}</p>
      <div class="wd-hero"><img src="${outfitSrc(o)}" alt="${esc(o.name)}"></div>
      <p class="xb-wish-card">${esc(o.desc)}</p>
      <div class="xb-row"><button class="xb-btn" id="wdWear"${wearing ? " disabled" : ""}>${wearing ? "已经穿上了" : "穿上"}</button><button class="xb-btn ghost" id="wdBack">返回衣柜</button></div>`, (el) => {
      el.querySelector("#wdBack").onclick = () => back();
      el.querySelector("#wdWear").onclick = () => wearOutfit(id, () => openOutfit(id, back));
    });
  }
  $("wardrobeBtn")?.addEventListener("click", () => openWardrobe("bag"));

  const heroCache = {};
  async function heroInfo(id) { // 手办团：figures-data/heroes/<id>.json（职业、阵营、一句台词、人物简介、声优）
    const hid = /^fig-(\d+)$/.exec(id)?.[1]; if (!hid) return null;
    if (!(hid in heroCache)) { try { const r = await fetch(`figures-data/heroes/${hid}.json`); heroCache[hid] = r.ok ? await r.json() : null; } catch { heroCache[hid] = null; } }
    return heroCache[hid];
  }
  async function openCompanion(id) {
    const c = CHAR[id]; if (!c) return;
    const met = S.meets?.[id] || 0;
    const visits = S.history.filter(g => g.meet === id && DEST[g.dest]);
    const related = D.DESTS.find(d => d.meet === id);
    const h = c.from === "fig" ? await heroInfo(id) : null;
    const src = chSrc(id), from = c.from === "fig" ? "高能手办团" : "鸣潮";
    const meetLine = met ? (visits.length ? c.line.replace("{place}", DEST[visits[0].dest].place) : c.line.replace("在{place}", "旅途中")) : "";
    const facts = h ? [h.profession?.name && ["职业", h.profession.name], h.brand?.name && ["阵营", h.brand.name], h.cv?.zh && ["中文配音", h.cv.zh], h.cv?.ja && ["日文配音", h.cv.ja]].filter(Boolean) : [];
    sheet(`<h2>${esc(c.name)}</h2><p class="sub">来自《${from}》 · ${met ? `遇见 ${met} 次` : "还没遇见"}${related ? ` · 常在${esc(related.place)}出没` : ""}</p>
      <div class="xb-big">${src ? `<div class="xb-ch-portrait${met ? "" : " unmet"}" style="background-image:url(${src})"></div>` : ""}<div style="flex:1;min-width:0">
        ${h?.tagline ? `<p class="xb-wish-card" style="margin-top:0">「${esc(h.tagline)}」</p>` : ""}
        ${facts.length ? `<ul class="xb-list">${facts.map(([k, v]) => `<li><span>${k}</span><span>${esc(v)}</span></li>`).join("")}</ul>` : ""}
      </div></div>
      ${h?.story ? `<div class="xb-sec"><h3>人物简介</h3><p class="xb-ch-story">${esc(h.story).replace(/\n/g, "<br>")}</p></div>` : ""}
      ${met ? `<div class="xb-sec"><h3>雪宝的旅记</h3><p class="xb-wish-card">${esc(meetLine)}</p></div>` : `<p class="xb-wish-card">还没在旅途中遇见${esc(c.name)}。雪宝每次出门都有机会碰到旅伴，没见过的会优先遇见哦。</p>`}
      ${visits.length ? `<div class="xb-sec"><h3>在哪里遇见过</h3><ul class="xb-list">${moreList(visits, (g, i) => `<li><button class="xb-link" data-companion-visit="${i}">${esc(DEST[g.dest].place)}</button><span>${md(g.at)}</span></li>`, 10)}</ul></div>` : ""}
      <div class="xb-row"><button id="companionBack" class="xb-btn ghost">返回旅伴</button></div>`, el => {
      el.querySelector("#companionBack").onclick = () => openAlbum("ch");
      el.addEventListener("click", (e) => { const b = e.target.closest("[data-companion-visit]"); if (b) openPostcard(visits[Number(b.dataset.companionVisit)], () => openCompanion(id)); });
    });
  }
  // ---------- 地点图鉴（地球仪） ----------
  // 足迹地图 + 按大区分的地点卡；每个地点一页：明信片、地点小记、雪宝的旅记、纪念品、旅伴、去过几次
  const PL = () => window.XUEBAO_PLACES || { REGIONS: [], PLACES: {} };
  const visitsOf = (id) => (S.history || []).filter((h) => h.dest === id);
  // 真实中国地图（xuebao-china.js，Albers 投影）：经纬度 → 地图上的百分比位置
  function mapXY(p) {
    const M = window.XUEBAO_CHINA, q = M.proj, r = Math.PI / 180, n = (Math.sin(q.p1 * r) + Math.sin(q.p2 * r)) / 2, C = Math.cos(q.p1 * r) ** 2 + 2 * n * Math.sin(q.p1 * r);
    const rho0 = Math.sqrt(C - 2 * n * Math.sin(q.lat0 * r)) / n, th = n * (p.lon - q.lon0) * r, rho = Math.sqrt(C - 2 * n * Math.sin(p.lat * r)) / n;
    const x = (rho * Math.sin(th) - q.minx) * q.s + q.pad, y = (q.maxy - (rho0 - rho * Math.cos(th))) * q.s + q.pad;
    return [(x / M.W) * 100, (y / M.H) * 100];
  }
  let chinaLoading = null;
  const loadChina = () => window.XUEBAO_CHINA ? Promise.resolve() : (chinaLoading ||= new Promise((ok, no) => { const sc = document.createElement("script"); sc.src = "xuebao-china.js?v=20261123a"; sc.onload = ok; sc.onerror = no; document.head.append(sc); }));
  function openAtlas(region = "") {
    if (!window.XUEBAO_CHINA) { loadChina().then(() => openAtlas(region), () => say("地图没加载出来，过一会儿再试试。")); return; }
    const { REGIONS, PLACES } = PL(), got = S.collection || {}, tiers = { 1: "普通", 2: "少见", 3: "稀有" }, M = window.XUEBAO_CHINA;
    const nGot = D.DESTS.filter((d) => got[d.id]).length;
    const shown = D.DESTS.filter((d) => PLACES[d.id] && (!region || PLACES[d.id].region === region));
    // 去过的省份点亮
    const litProv = new Set(D.DESTS.filter((d) => got[d.id]).map((d) => M.where[d.id]));
    const svg = `<svg viewBox="0 0 ${M.W} ${M.H}" aria-hidden="true">${M.prov.map((p) => `<path class="${litProv.has(p.n) ? "lit" : ""}" d="${p.d}"/>`).join("")}
      <g class="inset"><rect x="${M.inset.x}" y="${M.inset.y}" width="${M.inset.w}" height="${M.inset.h}" rx="4"/><path d="${M.inset.land}"/><path class="jd" d="${M.inset.jd}"/><text x="${M.inset.x + M.inset.w - 6}" y="${M.inset.y + M.inset.h - 6}" text-anchor="end">南海诸岛</text></g></svg>`;
    const pins = shown.map((d) => { const [x, y] = mapXY(PLACES[d.id]); return `<button class="pin ${got[d.id] ? "on" : ""} t${d.tier}" style="left:${x}%;top:${y}%" data-place="${d.id}" aria-label="${esc(d.place)}"><i></i>${got[d.id] ? `<span>${esc(d.place.split("·")[0])}</span>` : ""}</button>`; }).join("");
    // 选了大区就把地图放大到那一片
    let zoom = "";
    if (region && shown.length) {
      const xy = shown.map((d) => mapXY(PLACES[d.id])), xs = xy.map((p) => p[0]), ys = xy.map((p) => p[1]);
      const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
      const k = Math.max(1, Math.min(3.2, 80 / Math.max(x1 - x0, 1), 80 / Math.max(y1 - y0, 1))), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
      zoom = `--k:${k.toFixed(2)};transform:translate(${(50 - cx * k).toFixed(2)}%,${(50 - cy * k).toFixed(2)}%) scale(${k.toFixed(2)})`;
    }
    const groups = REGIONS.filter((r) => !region || r === region).map((r) => {
      const ds = D.DESTS.filter((d) => PLACES[d.id]?.region === r); if (!ds.length) return "";
      const n = ds.filter((d) => got[d.id]).length;
      return `<h3 class="xb-region">${r}<small>${n} / ${ds.length}</small></h3><div class="xb-grid">${ds.map((d) => got[d.id]
        ? `<button class="xb-cell" data-place="${d.id}"><span class="xb-tier t${d.tier}">${tiers[d.tier]}</span><div class="thumb" style="background-image:${pcSrc(d.id) ? `url(${pcSrc(d.id)})` : fallbackBg(d.id)}"></div><p>${esc(d.place)}<br><span class="xb-count">去过 ${Math.max(1, visitsOf(d.id).length)} 次</span></p></button>`
        : `<button class="xb-cell locked" data-place="${d.id}"><span class="xb-tier t${d.tier}">${tiers[d.tier]}</span><div class="thumb"><span class="q">?</span></div><p>${esc(d.place.split("·")[0])}·？？<br><span class="xb-count">还没去过</span></p></button>`).join("")}</div>`;
    }).join("");
    sheet(`<h2>雪宝的足迹地图</h2><p class="sub">去过 ${nGot} / ${D.DESTS.length} 个地方 · 点亮的点都可以点开看</p>
      <div class="xb-atlas" style="aspect-ratio:${M.W} / ${M.H}"><div class="map${region ? " zoomed" : ""}" style="${zoom}">${svg}${pins}</div><span class="compass">N</span></div>
      <div class="xb-tabs xb-regions"><button data-r="" class="${region ? "" : "on"}">全部</button>${REGIONS.map((r) => `<button data-r="${r}" class="${r === region ? "on" : ""}">${r}</button>`).join("")}</div>
      ${groups}`, (el) => {
      el.querySelectorAll("[data-place]").forEach((b) => b.addEventListener("click", () => openPlace(b.dataset.place, () => openAtlas(region))));
      el.querySelectorAll("[data-r]").forEach((b) => b.addEventListener("click", () => openAtlas(b.dataset.r)));
    });
    sheetEl.style.width = "min(680px, 100%)";
  }
  function openPlace(id, back) {
    const d = DEST[id], p = PL().PLACES[id] || {}, got = (S.collection || {})[id], tiers = { 1: "普通", 2: "少见", 3: "稀有" };
    const vs = visitsOf(id), metIds = [...new Set(vs.map((v) => v.meet).filter(Boolean))];
    const about = esc(p.about || "");
    if (!got) {
      const half = about.split(/[，。]/)[0];
      sheet(`<h2>${esc(d.place.split("·")[0])} · ？？</h2><p class="sub">${esc(p.region || "")} · ${tiers[d.tier]}</p>
        <div class="xb-place locked"><div class="hero"><span class="q">?</span></div>
        <p class="about"><b>听说</b>${half}……</p><p class="sub">雪宝还没去过这里。等她哪天出门，说不定就寄回这里的明信片了。</p></div>
        ${back ? `<p class="xb-row"><button class="xb-btn ghost" id="backAtlas">回到地图</button></p>` : ""}`, (el) => el.querySelector("#backAtlas")?.addEventListener("click", back));
      return;
    }
    const first = vs.length ? Math.min(...vs.map((v) => v.at || got)) : got, lastV = vs.length ? Math.max(...vs.map((v) => v.at || got)) : got;
    const chars = metIds.map((c) => CHAR[c]).filter(Boolean);
    sheet(`<h2>${esc(d.place)}</h2><p class="sub">${esc(p.region || "")} · ${tiers[d.tier]} · 去过 ${Math.max(1, vs.length)} 次</p>
      <div class="xb-place"><button class="hero" id="pcOpen" style="background-image:${pcSrc(id) ? `url(${pcSrc(id)})` : fallbackBg(id)}" aria-label="看明信片"><span>点开明信片</span></button>
      <h3>地点小记</h3><p class="about">${about}</p>
      <h3>雪宝的旅记</h3><p class="story">${esc(d.story)}</p>
      <div class="facts"><div><img src="${svSrc(id)}" alt=""><span><small>带回来的纪念品</small>${esc(d.gift)}<br><small>${esc(d.giftNote)}</small></span></div>
      ${chars.length ? chars.map((c) => `<div>${chSrc(c.id) ? `<img src="${chSrc(c.id)}" alt="">` : ""}<span><small>在这里遇见</small>${esc(c.name)}</span></div>`).join("") : d.meet && CHAR[d.meet] ? `<div><span class="q">?</span><span><small>听说在这里能遇见</small>一位旅伴</span></div>` : ""}
      <div><span class="q">🗓</span><span><small>第一次来</small>${md(first)}${vs.length > 1 ? `<br><small>最近一次</small>${md(lastV)}` : ""}</span></div></div></div>
      ${back ? `<p class="xb-row"><button class="xb-btn ghost" id="backAtlas">回到地图</button></p>` : ""}`, (el) => {
      el.querySelector("#backAtlas")?.addEventListener("click", back);
      el.querySelector("#pcOpen").addEventListener("click", () => { const g = vs[vs.length - 1] || { dest: id, at: got }; openPostcard(g, () => openPlace(id, back)); });
    });
    sheetEl.style.width = "min(640px, 100%)";
  }

  function cardHTML(g) {
    const d = DEST[g.dest], c = g.meet && CHAR[g.meet];
    const front = pcSrc(d.id) ? `<img src="${pcSrc(d.id)}" alt="${esc(d.place)}的明信片">`
      : `<div class="xb-pc-fallback"><div class="art" style="--c1:${palFor(d.id)[0]};--c2:${palFor(d.id)[1]};--c3:${palFor(d.id)[2]}"><span class="name">${esc(d.place)}</span><span class="hint">手绘明信片还在路上，先寄一张速写</span><span class="stampbox"></span><img class="me" src="${A}xb-wave.webp?v=3" alt=""></div></div>`;
    return `<div class="xb-card-wrap"><div class="xb-card" tabindex="0"><div class="xb-card-in">
      <div class="xb-face front">${front}</div>
      <div class="xb-face back"><div class="story">${esc(d.story)}${c ? `<span class="meet">${esc(c.line.replace("{place}", d.place.split("·").pop()))}</span>` : ""}${g.special ? `<span class="meet">附：${esc(g.special.title)}——${esc(g.special.text)}</span>` : ""}<span class="sign">—— 雪宝 · ${md(g.at || Date.now())}</span></div>
        <div class="side"><span class="stamp" style="background-image:url(${svSrc(d.id)})"></span><span class="place">${esc(d.place)}</span><span>带回：${esc(d.gift)}</span><span class="xb-count">${esc(d.giftNote)}</span>${c && chSrc(c.id) ? `<img class="meetimg" src="${chSrc(c.id)}" alt="${esc(c.name)}">` : ""}</div></div>
    </div></div></div>`;
  }
  function bindCard(el) {
    const card = el.querySelector(".xb-card");
    const flip = () => { card.classList.toggle("flipped"); Sound.paper(); };
    card.addEventListener("click", flip);
    card.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); flip(); } });
    return card;
  }
  function openPostcard(g, back) {
    sheet(`<h2>${esc(DEST[g.dest].place)}</h2><p class="sub">点明信片可以翻面</p>${cardHTML(g)}${back ? `<p class="xb-row"><button class="xb-btn ghost" id="backAlbum">回到图鉴</button></p>` : ""}`, (el) => {
      bindCard(el); el.querySelector("#backAlbum")?.addEventListener("click", back);
    });
    sheetEl.style.width = "min(640px, 100%)";
  }

  // ---------- 记账（泽用） ----------
  function openAdmin() {
    const pw = sessionStorage.getItem("xuebao:pw");
    if (!pw) {
      sheet(`<h2>记账</h2><p class="sub">只有泽知道口令。用来扣减兑换掉的钱、核销奶茶券、兑现皮肤，或者给雪宝塞一份特别的礼物。</p>
        <div class="xb-row"><input class="xb-input" id="pw" type="password" placeholder="口令" autocomplete="off"><button class="xb-btn" id="pwGo">进入</button></div><p class="xb-err" id="err"></p>`, (el) => {
        const go = async () => {
          const v = el.querySelector("#pw").value;
          try { await api({ action: "admin", op: "check", password: v }); sessionStorage.setItem("xuebao:pw", v); openAdmin(); }
          catch (e) { el.querySelector("#err").textContent = e.message; }
        };
        el.querySelector("#pwGo").addEventListener("click", go);
        el.querySelector("#pw").addEventListener("keydown", (e) => { if (e.key === "Enter") go(); });
        el.querySelector("#pw").focus();
      });
      return;
    }
    const unused = S.coupons.filter((c) => !c.used), usedRecent = S.coupons.filter((c) => c.used).slice(0, 3); // 撤销兑现：能进记账（有口令）就是泽泽
    sheet(`<h2>记账</h2><p class="sub">余额 ${money(S.wallet.balance)} · 碎片 ${S.frag.given}/${S.frag.target} · 待兑现皮肤 ${S.frag.pendingSkins} · 待投递 ${S.queued || 0} 份</p>
      <div class="xb-sec"><h3>扣减余额（兑换掉的钱）</h3><div class="xb-row"><input class="xb-input" id="amt" type="number" min="0" step="0.01" placeholder="金额" style="max-width:110px"><input class="xb-input" id="amtNote" placeholder="备注，例如：兑换了一顿火锅"><button class="xb-btn" id="doDeduct">扣减</button></div></div>
      <div class="xb-sec"><h3>奶茶券</h3>${unused.length ? `<ul class="xb-list">${unused.map((c) => `<li><span>${esc(c.title)} · ${md(c.at)}</span><button class="xb-link" data-use="${c.id}">已兑现</button></li>`).join("")}</ul>` : `<p class="sub">没有待兑现的券。</p>`}${usedRecent.length ? `<p class="sub" style="margin-top:8px">点错了？最近兑现的券可以撤销：</p><ul class="xb-list">${usedRecent.map((c) => `<li><span>${esc(c.title)} · ${md(c.at)}（${md(c.usedAt || c.at)} 已兑现）</span><button class="xb-link" data-unuse="${c.id}">撤销兑现</button></li>`).join("")}</ul>` : ""}</div>
      <div class="xb-sec"><h3>皮肤</h3>${S.frag.pendingSkins ? `<button class="xb-btn" id="doSkin">兑现一个皮肤</button>` : `<p class="sub">还没有集齐的皮肤。</p>`}</div>
      <div class="xb-sec"><h3>衣柜：发放新衣服</h3><p class="sub">做好的衣服先跟着代码上线，发放之后才会出现在她的衣柜里。</p>${(() => { const L = (D.OUTFITS || []).filter((id) => !(D.OUTFIT_START || []).includes(id)), have = S.outfits || [], nm = (id) => window.XBEri?.OUTFITS.find((o) => o.id === id)?.name || id;
        return L.length ? `<ul class="xb-list">${L.map((id) => `<li><span>${esc(nm(id))} · ${have.includes(id) ? "已发放" : "未发放"}</span><button class="xb-link" data-outfit="${id}" data-op="${have.includes(id) ? "takeOutfit" : "giveOutfit"}">${have.includes(id) ? "收回" : "发放"}</button></li>`).join("")}</ul>` : '<p class="sub">还没有可以发放的新衣服。</p>'; })()}</div>
      <div class="xb-sec"><h3>定向投递：下一次回家一定带回</h3><input class="xb-input" id="qTitle" placeholder="标题，例如：生日快乐" style="width:100%"><textarea class="xb-input" id="qText" placeholder="想让雪宝带给她的话" style="margin-top:6px"></textarea><div class="xb-row"><button class="xb-btn" id="doQueue">放进背包</button></div></div>
      <p class="xb-err" id="err"></p><p class="xb-row"><button class="xb-link" id="logout">退出记账</button></p>`, (el) => {
      const run = async (body) => {
        try { S = await api({ action: "admin", password: pw, ...body }); render(); openAdmin(); }
        catch (e) { if (e.data && /口令/.test(e.message)) sessionStorage.removeItem("xuebao:pw"); el.querySelector("#err").textContent = e.message; }
      };
      el.querySelector("#doDeduct").addEventListener("click", () => run({ op: "deduct", amount: el.querySelector("#amt").value, note: el.querySelector("#amtNote").value }));
      el.querySelectorAll("[data-use]").forEach((b) => b.addEventListener("click", () => run({ op: "useCoupon", id: b.dataset.use })));
      el.querySelectorAll("[data-unuse]").forEach((b) => b.addEventListener("click", () => run({ op: "unuseCoupon", id: b.dataset.unuse })));
      el.querySelector("#doSkin")?.addEventListener("click", () => run({ op: "redeemSkin" }));
      el.querySelectorAll("[data-outfit]").forEach((b) => b.addEventListener("click", () => run({ op: b.dataset.op, id: b.dataset.outfit })));
      el.querySelector("#doQueue").addEventListener("click", () => run({ op: "queue", title: el.querySelector("#qTitle").value, text: el.querySelector("#qText").value }));
      el.querySelector("#logout").addEventListener("click", () => { sessionStorage.removeItem("xuebao:pw"); closeSheet(); });
    });
  }

  // ---------- 樱花许愿：许愿池自己瞄准扔硬币 → 写下自己的愿望 → 挂到樱花许愿树；树下也能直接挂愿望牌 ----------
  const wishById = Object.fromEntries(D.WISH_GIFTS.map(g => [g.id, g]));
  const cardById = Object.fromEntries(D.WISH_CARDS.map(c => [c.id, c]));
  const luckById = Object.fromEntries(D.WISH_LUCK.map(l => [l.id, l]));
  const WSTYLES = [{ id: "pink", name: "樱粉", c: "#f3a9bd" }, { id: "red", name: "朱红", c: "#d2394f" }, { id: "gold", name: "金箔", c: "#e2b456" }, { id: "white", name: "素白", c: "#f1ebe0" }];
  const wishTitle = (w) => w.text ? (w.title || w.text.slice(0, 6)) : (cardById[w.card]?.title || "如愿");
  const wishLine = (w) => w.text || cardById[w.card]?.line || "";
  const rid = (k) => globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}-${k}`;
  // 树上挂的：自己写的愿望和以前抽的签（新的在前）+ 泽泽一开始挂好的几块
  const treeWishes = () => [...(S?.wishes || []).map(w => ({ ...w, by: w.by || "雪" })), ...D.WISH_SEED.map((w, i) => ({ ...w, at: i + 1 }))];
  const costNote = () => who() === "泽" ? "泽泽挂愿望不花钱。" : `挂上去要从存钱罐出 ¥${D.WISH_COST}（现在 ${money(S.wallet.balance)}）。`;
  const canPay = () => who() === "泽" || S.wallet.balance >= D.WISH_COST - 0.001;
  let wishSending = false, wishRequest = null;
  function openWish() {
    if (!S) return;
    if (!who()) { askWho(() => openWish()); return; }
    const coins = (S.wishes || []).filter((w) => w.coin).length;
    sheet(`<div class="xb-wishpool"><div class="wp-coin"><img src="${A}ic-coin.webp" alt=""></div>
      <h2>玫瑰许愿池</h2>
      <p class="sub">拿起一枚硬币，点一下池子里的水面，它就落在你点的地方。然后写下愿望，挂到樱花许愿树上。</p>
      <div class="wp-stats"><span>池底的硬币 <b>${coins}</b></span><span>树上的愿望 <b>${treeWishes().length}</b></span></div>
      <p class="sub" role="status">${canPay() ? costNote() : `还差一点点，要 ¥${D.WISH_COST} 才能许愿。`}</p>
      <div class="xb-row"><button class="xb-btn" id="wishAim" ${canPay() && !S.offline ? "" : "disabled"}>拿起硬币</button><button class="xb-btn ghost" id="wishTreeBtn">看许愿树</button></div></div>`, (el) => {
      el.querySelector("#wishTreeBtn").onclick = () => openWishTree();
      el.querySelector("#wishAim").onclick = () => startAim();
    });
  }
  // 瞄准：关掉面板，下面一条提示和“先不扔了”；点水面后硬币飞过去，落定了再写愿望
  const aimHint = document.createElement("div"); aimHint.className = "xb-aimhint"; aimHint.hidden = true;
  aimHint.innerHTML = `<span><img src="${A}ic-coin.webp" alt="">点一下池子里的水面，把硬币扔进去</span><button class="xb-btn ghost" type="button">先不扔了</button>`;
  document.body.append(aimHint);
  aimHint.querySelector("button").onclick = () => { aimHint.hidden = true; dispatchEvent(new Event("xb:wish-aim-cancel")); };
  function startAim() {
    closeSheet(); aimHint.hidden = false;
    dispatchEvent(new CustomEvent("xb:wish-aim", { detail: { done: (coin) => { aimHint.hidden = true; openWishWrite({ coin }); } } }));
  }
  function aimDone() { aimHint.hidden = true; }
  function openWishWrite({ coin = null } = {}) {
    if (!S) return;
    if (!who()) { askWho(() => openWishWrite({ coin })); return; }
    const cancelCoin = () => { if (coin) dispatchEvent(new Event("xb:wish-aim-cancel")); };
    sheet(`<div class="xb-wishwrite"><h2>${coin ? "硬币落进水里了" : "挂一块愿望牌"}</h2>
      <p class="sub">${coin ? "闭上眼睛，把愿望写下来，挂到樱花许愿树上。" : "写下愿望，挂到樱花许愿树上，两个人都看得到。"}</p>
      <label class="ww-f"><span>标题（可以不写）</span><input id="wwTitle" maxlength="10" placeholder="比如：一起看樱花" autocomplete="off"></label>
      <label class="ww-f"><span>愿望</span><textarea id="wwText" maxlength="80" rows="3" placeholder="想对樱花树说的话"></textarea><small id="wwCount">0/80</small></label>
      <div class="ww-styles" role="radiogroup" aria-label="愿望牌颜色">${WSTYLES.map((s, i) => `<button type="button" role="radio" aria-checked="${i === 0}" data-st="${s.id}" style="--sc:${s.c}"><i></i>${s.name}</button>`).join("")}</div>
      <p class="sub" role="status" id="wwStatus">${canPay() ? costNote() : `还差一点点，要 ¥${D.WISH_COST} 才能许愿。`}</p>
      <div class="xb-row"><button class="xb-btn" id="wwHang" ${canPay() ? "" : "disabled"}>挂到许愿树上</button><button class="xb-btn ghost" id="wwCancel">${coin ? "不写了" : "先不挂"}</button></div></div>`, (el) => {
      let style = "pink"; const t = el.querySelector("#wwText"), cnt = el.querySelector("#wwCount");
      t.addEventListener("input", () => { cnt.textContent = `${t.value.length}/80`; });
      el.querySelectorAll("[data-st]").forEach((b) => b.onclick = () => { style = b.dataset.st; el.querySelectorAll("[data-st]").forEach((x) => x.setAttribute("aria-checked", String(x === b))); });
      el.querySelector("#wwCancel").onclick = () => { closeSheet(); cancelCoin(); };
      el.querySelector(".xb-close")?.addEventListener("click", cancelCoin);
      el.querySelector("#wwHang").onclick = () => sendWish(el, { coin, style, title: el.querySelector("#wwTitle").value, text: t.value });
      setTimeout(() => t.focus(), 60);
    });
  }
  async function sendWish(el, w) {
    if (wishSending) return;
    const st = el.querySelector("#wwStatus");
    if (!w.text.trim()) { st.textContent = "先写下你的愿望吧。"; el.querySelector("#wwText").focus(); return; }
    wishSending = true; el.querySelector("#wwHang").disabled = true; st.textContent = "正在挂到树上……";
    wishRequest ||= rid("wish");
    try {
      const data = await api({ action: "wish", role: who(), requestId: wishRequest, ...w });
      wishRequest = null; wishSending = false; S = data; render(); syncTree(true); syncCoins(true);
      closeSheet(); Sound.chime?.();
      dispatchEvent(new CustomEvent("xb:wish-hung", { detail: { wish: data.wish } }));
      const g = data.wish?.gift && wishById[data.wish.gift];
      say(g ? `挂好啦！还捞到一件樱花礼物：${g.name}` : "挂好啦，风一吹它就会轻轻晃。", me, 3200);
    } catch (e) {
      wishSending = false; el.querySelector("#wwHang").disabled = false;
      if (e.status === 400 || e.status === 403 || e.data?.wallet) wishRequest = null;
      if (e.data?.wallet) { S = e.data; render(); }
      st.textContent = e.message || "没挂上，再试一次吧。";
    }
  }
  // 许愿树：所有挂着的愿望；点一块看那一块
  function openWishTree(one) {
    if (!S) return;
    const list = treeWishes();
    const who2 = (w) => (w.by === "泽" ? "泽泽" : "雪雪");
    if (one) {
      const L = luckById[one.luck] || D.WISH_LUCK[1], g = one.gift && wishById[one.gift], st = WSTYLES.find((s) => s.id === one.style);
      sheet(`<div class="xb-ema-view"><div class="ema-board${one.text ? " own" : ""}"${st ? ` style="--wc:${st.c}"` : ""}><span class="sl-stamp" style="--lc:${L.color}">${esc(L.name)}</span><h2>${esc(wishTitle(one))}</h2><p>${esc(wishLine(one))}</p>
        <small>${one.text ? `${who2(one)}许的愿` : one.by === "泽" ? "泽泽替你挂的" : "雪雪抽到的签"}${one.at > 1e9 ? ` · ${md(one.at)}` : ""}${one.coin ? " · 许愿池里有它的硬币" : ""}</small></div>
        ${g ? `<p class="sub">这个愿望带回了：<span class="wg-inline">${wgPic(g)}</span>${esc(g.name)}</p>` : ""}
        <div class="xb-row"><button class="xb-btn ghost" id="emaAll">看看其它愿望</button></div></div>`, (el) => { el.querySelector("#emaAll").onclick = () => openWishTree(); });
      return;
    }
    sheet(`<h2>樱花许愿树</h2><p class="sub">树上挂着 ${list.length} 个愿望，点一块就能读。</p>
      <div class="xb-ema-list">${moreList(list, (w, i) => { const L = luckById[w.luck] || D.WISH_LUCK[1], st = WSTYLES.find((s) => s.id === w.style); return `<button class="ema-mini${w.text ? " own" : ""}" data-ema="${i}"${st ? ` style="--wc:${st.c}"` : ""}><i style="--lc:${L.color}">${esc(L.name)}</i><b>${esc(wishTitle(w))}</b><small>${who2(w)}</small></button>`; }, 12, "div")}</div>
      <div class="xb-row"><button class="xb-btn" id="wishHang">挂一块愿望牌</button><button class="xb-btn ghost" id="emaPool">去许愿池扔硬币</button></div>`, (el) => {
      el.addEventListener("click", (e) => { const b = e.target.closest("[data-ema]"); if (b) openWishTree(list[Number(b.dataset.ema)]); });
      el.querySelector("#wishHang").onclick = () => openWishWrite();
      el.querySelector("#emaPool").onclick = () => openWish();
    });
  }
  // ---------- 神社绘马架：自己写一块绘马挂上去（和许愿树分开） ----------
  const EMA_KINDS = [{ id: "love", name: "恋爱", ic: "💗" }, { id: "peace", name: "平安", ic: "⛩️" }, { id: "health", name: "健康", ic: "🍀" }, { id: "study", name: "学业", ic: "📚" }, { id: "wish", name: "心愿", ic: "🌸" }];
  const kindOf = (id) => EMA_KINDS.find((k) => k.id === id) || EMA_KINDS[4];
  let emaSending = false, emaRequest = null;
  function openEma(one) {
    if (!S) return;
    const list = S.emas || [];
    if (one) {
      const k = kindOf(one.kind);
      sheet(`<div class="xb-ema-view"><div class="ema-board wood"><span class="ek">${k.ic} ${esc(k.name)}</span><p class="et">${esc(one.text)}</p>
        <small>${one.by === "泽" ? "泽泽" : "雪雪"}挂的${one.at > 1e9 ? ` · ${md(one.at)}` : ""}</small></div>
        <div class="xb-row"><button class="xb-btn ghost" id="emaBack">看看其它绘马</button></div></div>`, (el) => { el.querySelector("#emaBack").onclick = () => openEma(); });
      return;
    }
    sheet(`<h2>绘马架</h2><p class="sub">${list.length ? `架子上挂着 ${list.length} 块绘马。` : "架子上还空着，写第一块绘马吧。"}在木牌上写下祈愿，挂在神社里。</p>
      ${list.length ? `<div class="xb-ema-list">${moreList(list, (e, i) => { const k = kindOf(e.kind); return `<button class="ema-mini wood" data-em="${i}"><i style="--lc:#8a5a3a">${k.ic} ${esc(k.name)}</i><b>${esc(e.text.slice(0, 6))}</b><small>${e.by === "泽" ? "泽泽" : "雪雪"}</small></button>`; }, 12, "div")}</div>` : ""}
      <div class="xb-row"><button class="xb-btn" id="emaWrite">写一块绘马</button></div>`, (el) => {
      el.addEventListener("click", (e) => { const b = e.target.closest("[data-em]"); if (b) openEma(list[Number(b.dataset.em)]); });
      el.querySelector("#emaWrite").onclick = () => openEmaWrite();
    });
  }
  function openEmaWrite() {
    if (!S) return;
    if (!who()) { askWho(() => openEmaWrite()); return; }
    sheet(`<div class="xb-wishwrite ema"><h2>写一块绘马</h2><p class="sub">选一个祈愿，写在木牌上，挂到神社的绘马架上。</p>
      <div class="ww-styles kinds" role="radiogroup" aria-label="祈愿">${EMA_KINDS.map((k, i) => `<button type="button" role="radio" aria-checked="${i === 0}" data-k="${k.id}">${k.ic} ${k.name}</button>`).join("")}</div>
      <label class="ww-f"><span>祈愿</span><textarea id="ewText" maxlength="40" rows="2" placeholder="比如：愿我们一直在一起"></textarea><small id="ewCount">0/40</small></label>
      <p class="sub" role="status" id="ewStatus">${who() === "泽" ? "泽泽挂绘马不花钱。" : `挂上去要从存钱罐出 ¥${D.WISH_COST}（现在 ${money(S.wallet.balance)}）。`}</p>
      <div class="xb-row"><button class="xb-btn" id="ewHang" ${canPay() ? "" : "disabled"}>挂到绘马架上</button><button class="xb-btn ghost" id="ewCancel">先不挂</button></div></div>`, (el) => {
      let kind = "love"; const t = el.querySelector("#ewText");
      t.addEventListener("input", () => { el.querySelector("#ewCount").textContent = `${t.value.length}/40`; });
      el.querySelectorAll("[data-k]").forEach((b) => b.onclick = () => { kind = b.dataset.k; el.querySelectorAll("[data-k]").forEach((x) => x.setAttribute("aria-checked", String(x === b))); });
      el.querySelector("#ewCancel").onclick = () => closeSheet();
      el.querySelector("#ewHang").onclick = async () => {
        if (emaSending) return; const st = el.querySelector("#ewStatus");
        if (!t.value.trim()) { st.textContent = "绘马上还没写字呢。"; t.focus(); return; }
        emaSending = true; el.querySelector("#ewHang").disabled = true; st.textContent = "正在挂上去……"; emaRequest ||= rid("ema");
        try {
          const data = await api({ action: "ema", role: who(), requestId: emaRequest, kind, text: t.value });
          emaRequest = null; emaSending = false; S = data; render(); syncEmas(true); closeSheet(); Sound.chime?.();
          say("绘马挂好啦，神明大人会看到的。", me, 3000);
        } catch (e) {
          emaSending = false; el.querySelector("#ewHang").disabled = false;
          if (e.status === 400 || e.status === 403 || e.data?.wallet) emaRequest = null;
          if (e.data?.wallet) { S = e.data; render(); }
          st.textContent = e.message || "没挂上，再试一次吧。";
        }
      };
      setTimeout(() => t.focus(), 60);
    });
  }
  // 把愿望、硬币、绘马同步给 3D 场景
  let treeKey = "", coinKey = "", emaKey = "";
  function syncTree(force) {
    const t = window.XBHall?.hall?.wishTree; if (!t || !S) return;
    const list = treeWishes(), k = list.map((w) => (w.id || w.at + w.card)).join("|");
    if (!force && k === treeKey) return; treeKey = k; t.setWishes(list, D.WISH_CARDS);
  }
  function syncCoins(force) {
    const h = window.XBHall?.hall; if (!h?.setCoins || !S) return;
    const list = (S.wishes || []).filter((w) => w.coin).map((w) => w.coin), k = list.map((c) => c.x + "," + c.z).join("|");
    if (!force && k === coinKey) return; coinKey = k; h.setCoins(list);
  }
  function syncEmas(force) {
    const r = window.XBHall?.hall?.shrine; if (!r?.setEmas || !S) return;
    const list = S.emas || [], k = list.map((e) => e.id).join("|");
    if (!force && k === emaKey) return; emaKey = k; r.setEmas(list, EMA_KINDS);
  }
  setInterval(() => { syncTree(false); syncCoins(false); syncEmas(false); syncOutfit(); }, 1500);

  // ---------- 剧情对话（Galgame 那样：立绘 + 名字牌 + 一个字一个字打出来的台词 + 选项） ----------
  // node：{ who, text（可以是函数）, next | choices: [{ t, go | act | end }] }；act 会关掉对话再做动作
  const CAST = {
    ze: { name: "泽泽", img: `${A}ze-stand.webp`, color: "#3a3946" },
    cat: { name: "布偶猫", img: `${A}pet-cat.webp`, pet: true, color: "#c9a26a" },
    bunny: { name: "小兔子", img: `${A}pet-bunny.webp`, pet: true, color: "#d98aa0" },
    husky: { name: "哈士奇", img: `${A}pet-husky.webp`, pet: true, color: "#6f7f96" },
    me: { name: "雪雪", color: "#c0506f" }
  };
  let dlg = null;
  function vn(script, start = "start") {
    dlgClose(true);
    const el = document.createElement("div"); el.className = "xb-dlg"; el.innerHTML = `<div class="dl-dim"></div><div class="dl-stand"></div>
      <div class="dl-box"><div class="dl-name"></div><p class="dl-text" aria-live="polite"></p><i class="dl-more">▼</i><div class="dl-choices"></div><button class="dl-x" aria-label="结束对话">×</button></div>`;
    document.body.append(el); requestAnimationFrame(() => el.classList.add("on"));
    // 立绘的高度跟着对话框走：选项多、框变高时，小动物立绘也跟着往上坐，不被挡住
    const ro = typeof ResizeObserver === "function" ? new ResizeObserver(() => el.style.setProperty("--boxh", el.querySelector(".dl-box").offsetHeight + "px")) : null; ro?.observe(el.querySelector(".dl-box"));
    dlg = { el, script, timer: null, full: "", typing: false, ro };
    el.querySelector(".dl-x").onclick = () => dlgClose();
    el.querySelector(".dl-dim").onclick = () => dlgClose();
    el.querySelector(".dl-box").addEventListener("click", (e) => { if (e.target.closest(".dl-choices, .dl-x")) return; if (dlg.typing) dlgFinish(); else if (dlg.node?.next) dlgGo(dlg.node.next); else if (!dlg.node?.choices) dlgClose(); });
    dlgGo(start);
  }
  function dlgGo(id) {
    const n = dlg?.script[id]; if (!n) { dlgClose(); return; }
    dlg.node = n; const c = CAST[n.who] || CAST.ze, el = dlg.el;
    const stand = el.querySelector(".dl-stand");
    if (stand.dataset.who !== n.who) { stand.dataset.who = n.who; stand.classList.toggle("pet", !!c.pet); stand.innerHTML = c.img ? `<img src="${c.img}" alt="">` : c.emoji ? `<span class="emo">${c.emoji}</span>` : ""; stand.classList.remove("pop"); void stand.offsetWidth; stand.classList.add("pop"); }
    stand.classList.toggle("speaking", n.who !== "me");
    el.querySelector(".dl-name").textContent = c.name; el.querySelector(".dl-name").style.background = c.color;
    el.querySelector(".dl-choices").innerHTML = ""; el.querySelector(".dl-more").hidden = true;
    dlg.full = typeof n.text === "function" ? n.text() : Array.isArray(n.text) ? pick(n.text) : n.text;
    const p = el.querySelector(".dl-text"); p.textContent = ""; let k = 0; dlg.typing = true; clearInterval(dlg.timer);
    dlg.timer = setInterval(() => { k++; p.textContent = dlg.full.slice(0, k); if (k % 3 === 0 && !Sound.muted) Sound.paper(); if (k >= dlg.full.length) dlgFinish(); }, 38);
    n.enter?.();
  }
  function dlgFinish() {
    if (!dlg) return; clearInterval(dlg.timer); dlg.typing = false; const el = dlg.el, n = dlg.node;
    el.querySelector(".dl-text").textContent = dlg.full;
    if (n.choices) {
      const cs = typeof n.choices === "function" ? n.choices() : n.choices;
      el.querySelector(".dl-choices").innerHTML = cs.map((c, i) => `<button data-i="${i}" style="--d:${i * 60}ms">${esc(c.t)}</button>`).join("");
      el.querySelectorAll(".dl-choices button").forEach((b) => b.onclick = (e) => { e.stopPropagation(); const c = cs[Number(b.dataset.i)]; Sound.pop();
        if (c.act) { dlgClose(); setTimeout(() => c.act(), 200); } else if (c.end) dlgClose(); else dlgGo(c.go); });
    } else el.querySelector(".dl-more").hidden = false;
  }
  function dlgClose(now) {
    if (!dlg) return; const el = dlg.el; clearInterval(dlg.timer); dlg.ro?.disconnect(); dlg = null;
    if (now) { el.remove(); return; } el.classList.remove("on"); setTimeout(() => el.remove(), 260);
  }
  addEventListener("keydown", (e) => { if (!dlg) return; if (e.key === "Escape") dlgClose(); else if ((e.code === "Space" || e.key === "Enter") && !dlg.node?.choices) { e.preventDefault(); e.stopPropagation(); dlg.el.querySelector(".dl-box").click(); } }, true);

  const zeDo = (id) => () => window.dispatchEvent(new CustomEvent("xb:ze-action", { detail: id }));
  const ZE_TALK = [
    "你来啦。我在壁炉边等你好久了。", "今天累不累？过来烤烤火。", "花园里的樱花开了，晚点一起去许个愿？",
    "你笑起来的时候，壁炉都没你暖。", "饿不饿？想喝三分糖的那杯吗？", "我刚刚在想，下次见面先去哪儿。"
  ];
  function talkToZe() {
    if (!S || who() !== "雪") return;
    const holding = () => !!window.XBHall?.hall?.zeFollow;
    vn({
      start: { who: "ze", text: ZE_TALK, choices: () => [
        { t: "今天过得怎么样？", go: "day" },
        { t: "想和你一起做点什么", go: "do" },
        { t: "雪宝去哪儿了？", go: "xb" },
        { t: "没事，就想看看你", go: "look" }
      ] },
      day: { who: "ze", text: ["我今天一直在想你：醒了没有、吃饭了没有、有没有被谁欺负。", "今天还好，就是有点想你，想得有点多。"], next: "day2" },
      day2: { who: "ze", text: "那你呢？今天开心吗？", choices: [
        { t: "开心！", go: "happy" }, { t: "有点累……", go: "tired" }, { t: "想你了", go: "miss" }
      ] },
      happy: { who: "ze", text: "那我也开心。来，奖励一个抱抱。", choices: [{ t: "抱抱！", act: zeDo("hug") }, { t: "嘿嘿，先不要", go: "shy" }] },
      tired: { who: "ze", text: "那过来，我给你捏捏肩。累了就靠着我，什么都不用想。", choices: [{ t: "要抱抱", act: zeDo("hug") }, { t: "想要举高高", act: zeDo("lift") }, { t: "陪我烤烤火吧", go: "fire" }] },
      miss: { who: "ze", text: "我也是。每天都比昨天更想一点。", choices: [{ t: "亲一下", act: zeDo("kiss") }, { t: "牵着手走走", act: zeDo("hand") }] },
      shy: { who: "ze", text: "好吧好吧，那我先欠着，你想要的时候随时来领。", choices: [{ t: "嗯！", end: true }] },
      fire: { who: "ze", text: "好。火刚添了柴，噼里啪啦的，听着就暖和。", choices: [{ t: "靠过去", act: zeDo("hug") }, { t: "就这样待一会儿", end: true }] },
      do: { who: "ze", text: "好呀，你想做什么，我都陪你。", choices: () => [
        { t: "🤗 抱抱", act: zeDo("hug") }, { t: "💋 亲亲", act: zeDo("kiss") }, { t: "⬆️ 举高高", act: zeDo("lift") },
        { t: "✋ 击个掌", act: zeDo("five") }, { t: holding() ? "🤝 先松开手" : "🤝 牵手走走", act: zeDo("hand") }
      ] },
      xb: { who: "ze", text: () => S.phase === "away" ? "雪宝出门旅行啦，说要给你带好东西回来，还偷偷问我你喜欢什么颜色。"
        : S.phase === "home" ? "她在家呢，刚刚还在偷吃奶茶里的珍珠，被我发现了。" : "她回来啦！背着一大包礼物在门口等你拆呢。", next: "xb2" },
      xb2: { who: "ze", text: "有它陪着你，我就放心多了。", choices: [{ t: "嗯，我们都在", end: true }] },
      look: { who: "ze", text: "那就多看一会儿，我又不跑。", choices: [{ t: "那我也不走", end: true }] }
    });
  }
  // 小动物：猫、兔子
  const PET_TALK = {
    cat: { start: { who: "cat", text: ["喵～", "喵呜？（它歪着头看你）", "咕噜咕噜……"], choices: [{ t: "摸摸头", go: "pat" }, { t: "给它一条小鱼干", go: "fish" }, { t: "拜拜", end: true }] },
      pat: { who: "cat", text: "咕噜咕噜……（它眯起眼睛，往你手心里蹭）", choices: [{ t: "再摸一下", go: "pat2" }, { t: "好啦，去玩吧", end: true }] },
      pat2: { who: "cat", text: "喵！（它翻了个身，把肚皮露给你）", choices: [{ t: "揉揉肚子", go: "belly" }, { t: "拜拜", end: true }] },
      belly: { who: "cat", text: "嗷呜！（它轻轻咬了你一口，又假装什么都没发生）", choices: [{ t: "哈哈，坏猫", end: true }] },
      fish: { who: "cat", text: "（它叼着小鱼干，一溜烟跑到沙发底下，只露出一截尾巴）", choices: [{ t: "吃慢点哦", end: true }] } },
    bunny: { start: { who: "bunny", text: ["（它动了动鼻子，盯着你看）", "（耳朵一抖一抖的）", "（它蹦到你脚边，又蹦开了）"], choices: [{ t: "摸摸耳朵", go: "ear" }, { t: "给它一根胡萝卜", go: "carrot" }, { t: "拜拜", end: true }] },
      ear: { who: "bunny", text: "（耳朵软软的、暖暖的，它乖乖地不动了）", choices: [{ t: "好乖", end: true }] },
      carrot: { who: "bunny", text: "（咔嚓咔嚓咔嚓——一根胡萝卜三口就没了，它又看着你）", choices: [{ t: "没有啦！", go: "none" }, { t: "再给一根", go: "carrot" }] },
      none: { who: "bunny", text: "（它跺了跺后脚，扭头蹦走了，尾巴一颠一颠的）", choices: [{ t: "哈哈", end: true }] } },
    husky: { start: { who: "husky", text: ["汪！汪汪！（尾巴摇成了螺旋桨）", "嗷呜～（它歪着头，一脸傻笑）", "（它扑过来，差点把你撞倒）"], choices: [{ t: "摸摸头", go: "pat" }, { t: "扔个球给它", go: "ball" }, { t: "拜拜", end: true }] },
      pat: { who: "husky", text: "（它闭上眼睛，把整个脑袋往你手里拱，喉咙里发出呜呜的声音）", choices: [{ t: "好乖好乖", go: "howl" }, { t: "去玩吧", end: true }] },
      howl: { who: "husky", text: "嗷——呜——！（它突然仰头唱起歌来，自己还挺得意）", choices: [{ t: "一起嗷呜！", go: "duet" }, { t: "哈哈哈", end: true }] },
      duet: { who: "husky", text: "（你们俩对着天空一起嗷呜，远处的小猫翻了个白眼）", choices: [{ t: "合唱成功", end: true }] },
      ball: { who: "husky", text: "（球飞出去——它往反方向跑了。过了一会儿叼回来一根树枝，骄傲地放在你脚边）", choices: [{ t: "……谢谢你哦", go: "stick" }, { t: "球呢？！", go: "lost" }] },
      stick: { who: "husky", text: "汪！（它觉得自己立了大功，原地转了三圈）", choices: [{ t: "真棒", end: true }] },
      lost: { who: "husky", text: "（它想了想，躺下来露出肚皮。意思是：球的事就算了吧）", choices: [{ t: "好吧，揉揉肚子", end: true }] } }
  };
  function talkPet(kind) {
    const k = PET_TALK[kind] ? kind : "cat", base = PET_TALK[k], ex = window.XBHall?.hall?.extras;
    // 每只小动物都能选“跟我走”：跟着雪宝在屋里、花园到处走；再说一次“不用跟着啦”就回去自己玩
    const follow = ex?.isFollow?.(kind);
    const script = { ...base, start: { ...base.start, choices: () => [
      follow ? { t: "不用跟着啦，去玩吧", act: () => { ex?.setFollow?.(kind, false); say(kind === "husky" ? "它摇着尾巴跑开了～" : kind === "cat" ? "它伸了个懒腰，慢悠悠走开了。" : "它蹦蹦跳跳地回去了。"); } }
             : { t: "跟我走吧", act: () => { ex?.setFollow?.(kind, true); say(kind === "husky" ? "汪！它兴奋地贴在你脚边～" : kind === "cat" ? "喵～它竖着尾巴跟上来了。" : "它一蹦一蹦地跟上来了！"); } },
      { t: "看看它的小档案", act: () => openPetProfile(kind) },
      ...base.start.choices] } };
    vn(script);
  }

  // ---------- 打开背包 ----------
  const layer = $("openLayer");
  let opening = false;
  async function openPack() {
    if (!S || opening) return;
    const w = who();
    if (!w) { askWho(openPack); return; }
    if (w === "泽") { viewGifts(); return; }
    if (!(S.phase === "back" || S.phase === "waiting")) return;
    opening = true;
    // 3D 小屋里：用拆盲盒的演出（按住封条往右撕）
    if (window.XBGiftBox && document.body.classList.contains("hall")) {
      const GB = window.XBGiftBox; GB.busy = true; window.XBMuted = () => Sound.muted;
      GB.open({
        layer, claim: () => api({ action: "claim", role: "雪" }),
        tierOf: (r) => (r.gifts || []).some((g) => g.outfit) ? 3 : Math.max(...(r.gifts || []).map((g) => DEST[g.dest]?.tier || 1)), // 有衣服就按最稀有的光效拆
        onDone: (r) => { GB.busy = false; S = r; layer.className = "xb-open"; layer.innerHTML = ""; showGift(r.gifts, 0); },
        onError: (e) => { GB.busy = false; layer.className = "xb-open"; layer.innerHTML = ""; layer.hidden = true; opening = false; S = e.data?.phase ? e.data : S; render(); say(e.message || "礼物没拆开，过一会儿再试试。"); }
      });
      return;
    }
    layer.hidden = false;
    layer.innerHTML = `<div class="xb-rays"></div><div class="xb-openpack" id="op"><img src="${A}ic-gift.webp" alt="礼物"></div>
      <h2>雪宝带回了 ${S.ready} 份礼物</h2><p class="tip">点一下礼物，拆开看看</p>`;
    Sound.boop();
    layer.querySelector("#op").addEventListener("click", async () => {
      const opImg = layer.querySelector("#op img");
      layer.querySelector("#op").classList.add("pop"); Sound.open();
      layer.querySelector(".tip").textContent = "正在拿出来……";
      let res;
      try { res = await api({ action: "claim", role: "雪" }); }
      catch (e) { layer.querySelector(".tip").textContent = e.message; S = e.data?.phase ? e.data : S; setTimeout(closeLayer, 1800); return; }
      await sleep(500);
      S = res; showGift(res.gifts, 0);
    }, { once: true });
  }
  function viewGifts() {
    const recent = (S.history || []).filter((g) => DEST[g.dest]);
    sheet(`<h2>泽泽的礼物预览</h2><p class="sub">${S.ready ? `有 ${S.ready} 份封存礼物等雪雪回来拆。` : "目前没有待拆礼物。"} 已拆的礼物可以回看。</p>
      <div class="xb-row"><button class="xb-btn" id="giftDemo">试玩拆盒动画</button><button class="xb-btn ghost" id="giftCollection">打开收藏</button></div>
      ${recent.length ? `<ul class="xb-list">${moreList(recent, (g, i) => `<li><button class="xb-link" data-past-gift="${i}">${esc(DEST[g.dest]?.gift || "旅行礼物")}</button><span>${esc(DEST[g.dest]?.place || "")} · ${md(g.at)}</span></li>`, 10)}</ul>` : ""}`, (el) => {
      el.querySelector("#giftCollection").onclick = () => openAlbum("sv");
      el.querySelector("#giftDemo").onclick = previewGiftAnimation;
      el.addEventListener("click", (e) => { const b = e.target.closest("[data-past-gift]"); if (b) openPostcard(recent[Number(b.dataset.pastGift)], viewGifts); });
    });
  }

  function previewGiftAnimation() {
    const GB = window.XBGiftBox;
    if (opening) return;
    if (!GB || !document.body.classList.contains("hall")) {
      sheet(`<h2>礼物预览</h2><div class="xb-openpack pop"><img src="${A}ic-gift.webp" alt="礼物盒"></div><p class="sub">拆盒演示。旅行礼物仍等雪雪领取。</p><button class="xb-btn ghost" id="backPreview">返回礼物</button>`,
        el => { el.querySelector("#backPreview").onclick = viewGifts; });
      return;
    }
    closeSheet(); opening = true; GB.busy = true; window.XBMuted = () => Sound.muted;
    const finish = () => { GB.busy = false; layer.className = "xb-open"; closeLayer(); viewGifts(); };
    try {
      GB.open({ layer, demo: true, claim: async () => ({}), tierOf: () => 1, onDone: finish, onError: finish });
    } catch { finish(); }
  }
  function closeLayer() { layer.hidden = true; layer.innerHTML = ""; opening = false; render(); }

  function showGift(gifts, i) {
    const g = gifts[i], d = DEST[g.dest], c = g.meet && CHAR[g.meet];
    layer.innerHTML = `<div class="xb-rays"></div>
      <h2>${g.first ? "雪宝的第一次旅行：" : ""}${esc(d.place)}</h2><p class="tip">点明信片可以翻面 · ${i + 1} / ${gifts.length}</p>
      ${cardHTML(g)}<div class="xb-rewards" id="rw"></div>
      <div class="xb-open-actions"><button class="xb-btn" id="nextG">${i + 1 < gifts.length ? "下一份" : "收下啦"}</button></div>`;
    const card = bindCard(layer);
    setTimeout(() => { if (!card.classList.contains("flipped")) { card.classList.add("flipped"); Sound.paper(); } }, 2600);
    const rw = layer.querySelector("#rw");
    const chips = [];
    if (g.money > 0) chips.push(["coin", `<img src="${A}ic-coins.webp" alt=""><span data-count="${g.money}">¥0</span>`]);
    if (g.frag > 0) chips.push(["sparkle", `<img src="${A}ic-shard.webp" alt="">皮肤碎片 +${g.frag}`]);
    if (g.coupon) chips.push(["sparkle", `<img src="${A}ic-tea.webp" alt="">奶茶券 ×1`, true]);
    if (g.newStamp) chips.push(["pop", `<img src="${A}prop-map.webp?v=2" alt="">新地点 · 收进图鉴`]);
    chips.push(["pop", `<img src="${svSrc(d.id)}" alt="">${esc(d.gift)}`]);
    if (c) chips.push(["sparkle", `${chSrc(c.id) ? `<img src="${chSrc(c.id)}" alt="">` : ""}偶遇旅伴 · ${esc(c.name)}`, true]);
    if (g.special) chips.push(["fanfare", `<img src="${A}ic-gift.webp" alt="">特别的礼物：${esc(g.special.title)}`, true]);
    if (g.outfit) chips.push(["sparkle", `<img src="${A}ic-wardrobe.webp" alt="">还有一份……不太一样的礼物？`, true]);
    chips.forEach(([snd, html, sp], k) => setTimeout(() => {
      const e = document.createElement("span"); e.className = "xb-reward" + (sp ? " special" : ""); e.innerHTML = html; rw.append(e); Sound[snd]?.();
      const n = e.querySelector("[data-count]"); if (n) countUp(n, Number(n.dataset.count));
    }, 700 + k * 420));
    layer.querySelector("#nextG").addEventListener("click", () => { const go = () => (i + 1 < gifts.length ? showGift(gifts, i + 1) : summary(gifts)); g.outfit ? outfitReveal(g.outfit, go) : go(); });
  }
  // ---------- 稀有衣服开场：领礼物时掉出衣服（服务器 OUTFIT_DROPS），泽泽送的 ----------
  // 夜色压下来 → 冰蓝光柱里落雪、浮着一个发光的礼盒 → 点它：抖三下越来越亮 → 白光炸开、雪花四散 → 翻出衣服卡（全息流光边框）+ 泽泽的话 → 马上换上 / 收进衣柜
  const OUTFIT_FALLBACK = { ice: { name: "雪见霜纱", art: "outfit-ice.webp" }, xmas: { name: "圣夜铃音", art: "outfit-xmas.webp?v=2" } };
  const outfitInfo = (id) => window.XBEri?.OUTFITS?.find((o) => o.id === id) || OUTFIT_FALLBACK[id] || { name: "新衣服", art: "outfit-miko.webp" };
  const OUTFIT_NOTES = { ice: "冬天到啦，这是我送你的第一套衣服。愿你每一个下雪天，都被暖暖地抱着。" };
  function outfitReveal(drop, then) {
    const o = outfitInfo(drop.id), note = OUTFIT_NOTES[drop.id] || "送你的新衣服，穿上给我看看～";
    const flakes = Array.from({ length: 36 }, (_, k) => `<i style="left:${(k * 37) % 100}%;animation-delay:${(-k * 0.37).toFixed(2)}s;animation-duration:${(5 + (k % 5)).toFixed(1)}s;transform:scale(${(0.5 + (k % 4) * 0.25).toFixed(2)})">❄</i>`).join("");
    layer.className = "xb-open xb-orev";
    layer.innerHTML = `<div class="or-sky"></div><div class="or-snow">${flakes}</div><div class="or-pillar"></div><div class="or-rays"></div><div class="or-flash"></div><div class="or-burst"></div>
      <p class="or-hint">好像……还有一份不一样的礼物</p>
      <button class="or-box" type="button" aria-label="打开这份礼物"><span class="or-ring"></span><img src="${A}ic-gift.webp" alt=""><small>点开它</small></button>
      <div class="or-card" hidden>
        <div class="or-tag">✦ 稀有 · 衣服 ✦</div>
        <div class="or-frame"><img src="${A}${o.art}" alt="${esc(o.name)}"><span class="or-shine"></span></div>
        <h2>${esc(o.name)}</h2>
        <p class="or-from">${drop.firstOutfit ? "泽泽送你的第一套衣服" : "泽泽送你的衣服"}</p>
        <p class="or-note">${esc(note)}<br><span>—— 泽泽</span></p>
        <div class="xb-open-actions"><button class="xb-btn" id="orWear">马上换上</button><button class="xb-btn ghost" id="orKeep">先收进衣柜</button></div>
      </div>`;
    Sound.chime();
    const box = layer.querySelector(".or-box"), card = layer.querySelector(".or-card"), hint = layer.querySelector(".or-hint");
    let opened = false;
    const open = async () => {
      if (opened) return; opened = true; clearTimeout(autoT); box.disabled = true;
      hint.textContent = "……";
      for (let k = 1; k <= 3; k++) { box.classList.remove("shake"); void box.offsetWidth; box.classList.add("shake"); box.style.setProperty("--g", k); Sound.boop(); await sleep(520); }
      layer.classList.add("burst"); Sound.open();
      const b = layer.querySelector(".or-burst");
      b.innerHTML = Array.from({ length: 28 }, (_, k) => { const a = (k / 28) * Math.PI * 2, r = 140 + (k % 3) * 60; return `<i style="--x:${Math.round(Math.cos(a) * r)}px;--y:${Math.round(Math.sin(a) * r)}px;animation-delay:${(k % 4) * 0.03}s">❄</i>`; }).join("");
      await sleep(650);
      box.hidden = true; hint.hidden = true; card.hidden = false; layer.classList.add("shown");
      Sound.fanfare(); setTimeout(() => Sound.sparkle(), 900);
    };
    box.addEventListener("click", open);
    const autoT = setTimeout(open, 9000); // 不点也会自己打开
    layer.querySelector("#orWear").addEventListener("click", () => { wearOutfit(drop.id); Sound.chime(); layer.classList.remove("xb-orev", "burst", "shown"); then(); });
    layer.querySelector("#orKeep").addEventListener("click", () => { Sound.pop(); layer.classList.remove("xb-orev", "burst", "shown"); then(); });
  }
  function countUp(el, to) {
    const t0 = performance.now(), d = 900;
    const f = (t) => { const p = Math.min(1, (t - t0) / d); el.textContent = "+" + money(to * (1 - Math.pow(1 - p, 3))).replace("¥", "¥"); if (p < 1) requestAnimationFrame(f); else el.textContent = "+" + money(to); };
    requestAnimationFrame(f);
  }
  function summary(gifts) {
    const total = gifts.reduce((a, g) => a + g.money, 0), frag = gifts.reduce((a, g) => a + g.frag, 0);
    const skin = gifts.some((g) => g.skinDone), tea = gifts.filter((g) => g.coupon).length;
    layer.innerHTML = `<div class="xb-rays"></div>
      <h2>都收好啦</h2>
      <div class="xb-summary">
        <h3>这次带回</h3>
        <ul class="xb-list">
          <li><span>钱</span><span class="plus">+${money(total)}</span></li>
          <li><span>皮肤碎片</span>${frag ? `<span class="plus">+${frag}</span>` : `<span>这次没捡到</span>`}</li>
          ${tea ? `<li><span>奶茶券</span><span class="plus">+${tea}</span></li>` : ""}
          <li><span>明信片</span><span>${gifts.length} 张</span></li>
          ${gifts.filter((g) => g.outfit).map((g) => `<li><span>衣服</span><span class="plus">${esc(outfitInfo(g.outfit.id).name)}</span></li>`).join("")}
        </ul>
        <div class="xb-meta" style="margin-top:10px"><span>存钱罐里现在有</span><span>${money(S.wallet.balance)}</span></div>
        <div class="xb-meta" style="margin-top:8px"><span>碎片 ${S.frag.given} / ${S.frag.target}</span><span>${skin ? "集齐一个皮肤！" : `还差 ${S.frag.target - S.frag.given} 个`}</span></div>${bar(S.frag.given, S.frag.target, "shard")}
        ${skin ? `<p class="xb-reward special" style="margin-top:10px">集齐 99 个碎片！可以找泽兑换皮肤啦</p>` : ""}
      </div>
      <div class="xb-open-actions"><button class="xb-btn" id="done">回到小屋</button></div>`;
    growBars(layer);
    if (skin) { Sound.fanfare(); confetti(60); } else Sound.sparkle();
    layer.querySelector("#done").addEventListener("click", () => {
      closeLayer(); Sound.boop();
      stage.dataset.phase = "home"; pos = store.get("spot", SPOT.rug); setPose("jump"); placeMe(false); centerOn(pos.x, true);
      setTimeout(() => { say("喜欢吗？我歇一会儿再出发！", me, 3200); const p = stagePoint(me, 0.2); burst("heart", p.x, p.y, 8); }, 900);
      clearTimeout(routineT); routineT = setTimeout(routine, 5000);
      $("moneyChip").classList.remove("bump"); void $("moneyChip").offsetWidth; $("moneyChip").classList.add("bump");
    });
  }
  function confetti(n) {
    for (let i = 0; i < n; i++) {
      const e = document.createElement("span"); e.className = "confetti";
      e.textContent = pick(["♥", "✦", "❀", "♥", "★"]); e.style.color = pick(["#e0635a", "#f2b84b", "#9a7cf0", "#f49ab0", "#7fb2e5"]);
      e.style.left = rand(0, 100) + "vw"; e.style.fontSize = rand(12, 26) + "px";
      e.style.setProperty("--dx", rand(-80, 80) + "px"); e.style.setProperty("--r", rand(-720, 720) + "deg");
      e.style.animationDuration = rand(2.4, 4.6) + "s"; e.style.animationDelay = rand(0, 1.2) + "s";
      document.body.append(e); setTimeout(() => e.remove(), 6500);
    }
  }

  // ---------- 启动 ----------
  sky(); setInterval(sky, 60000);
  pos = store.get("spot", SPOT.rug);
  layout();
  refresh(false).then(() => {
    layout();
    centerOn(S.phase === "back" || S.phase === "waiting" ? 82 : pos.x, false);
    // 只有 2D 平面小屋（没有 3D）才需要“左右滑一滑”的提示
    if (stage.offsetWidth > viewport.clientWidth + 40 && !store.get("swipeHint", false)) {
      setTimeout(() => { if (stage.classList.contains("hall") || document.querySelector(".hall-canvas")) return; store.set("swipeHint", true); say("← 左右滑一滑，小屋里还有好多东西可以点 →", me, 4200); }, 600);
    }
    if (!S.offline && !who()) setTimeout(() => askWho(), 900);
    else if (!S.offline && !S.started && who() === "雪") setTimeout(welcome, 900);
    else if (S.phase === "back" || S.phase === "waiting") setTimeout(() => say(pick(D.LINES.back), me, 3200), 900);
  });
  loadLetters();
  setInterval(() => { if (!document.hidden) refresh(true); }, 5 * 60000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) refresh(true); });
})();
