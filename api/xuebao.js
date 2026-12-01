"use strict";

/*
 * 雪宝游记 · 状态接口
 *   GET  /api/xuebao                         → 当前状态（雪宝在哪、可领几份、钱包、碎片、奶茶券、图鉴）
 *   POST /api/xuebao {action:"claim"}        → 领取攒好的礼物（最多 3 份）
 *   POST /api/xuebao {action:"admin", password, op, ...}  记账口令操作：
 *        op=deduct {amount, note}     扣减余额（兑换）
 *        op=useCoupon {id, note}      核销一张奶茶券
 *        op=unuseCoupon {id}          撤销核销（点错了），券回到能用
 *   POST /api/xuebao {action:"fish", role:"雪", op:"cast"}           抛竿：不写存档，返回签名鱼票 cast.ticket
 *   POST /api/xuebao {action:"fish", role:"雪", op:"reel", id, ticket, ok}  收竿：一次性扣鱼饵、记一竿、卖鱼（只写一次存档）
 *        op=redeemSkin {note}         兑现一个已集齐的皮肤
 *        op=queue {title, text}       定向投递：下一次回家一定带回这个
 *        op=unqueue {id}              撤回定向投递
 *        op=check                     只验证口令
 *   POST /api/xuebao {action:"fish", role:"雪", op:"cast"}      睡莲池钓鱼：扣 ¥5 鱼饵、每天 20 竿（纽约日期），服务器先定好是哪条鱼
 *   POST /api/xuebao {action:"fish", role:"雪", op:"reel", id, ok}  小游戏结束：ok=true 钓上来按价卖进存钱罐（不算每周 520）
 *   POST /api/xuebao {action:"pet", op:"rename", kind, name}   给小动物改昵称（两个人看到的一样）
 *   POST /api/xuebao {action:"wish", role, requestId, title, text, style, coin?:{x,z}}  自己写愿望挂到樱花许愿树（coin=许愿池里硬币落点，-1..1）；雪雪 ¥5，泽泽免费
 *   POST /api/xuebao {action:"ema", role, requestId, kind, text}  神社绘马架挂一块绘马；雪雪 ¥5，泽泽免费
 *
 * 规则：从第一次进门领礼物那一刻才开始计时（之前门口只放一份见面礼）。
 *       之后每 5 小时完成一趟旅行，最多攒 3 份；攒满后雪宝在家等，不会丢。
 * “一周”都按满 7 天算，不按自然周：
 *   钱：每满一周上限 520，尽量凑满；上一周到期后，下一次领礼物那一刻开始新的一周。
 *   奶茶券：每满一周一张；周三领到，下一张就在下周三之后的第一份礼物里。
 * 碎片：按天积累额度，约 35–60 天集齐 99 个。
 * 存储：线上 Vercel Blob（xuebao/state.json），本地 server.js 设置 XUEBAO_FILE 时存 JSON 文件。
 * 口令：环境变量 XUEBAO_PASSWORD；未设置时记账功能关闭。
 */

const DATA = require("../xuebao-data.js");

const HOUR = 3600 * 1000;
const DAY = 24 * HOUR;
const TRIP = DATA.TRIP_HOURS * HOUR;
const MAX = DATA.MAX_READY;
const CAP = DATA.WEEK_CAP;
const TARGET = DATA.FRAG_TARGET;
const REST = 90 * 60 * 1000; // 领完后在家待一会儿再出门
const PATHNAME = "xuebao/state.json";

const sendJson = (res, status, payload) => {
  res.setHeader("Cache-Control", "no-store, max-age=0");
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.status(status).json(payload);
};
// 旧版许愿记录只有 gift（每次必出礼物）：补成“中吉 + 一张愿望签”
const wishOut = (w) => w.text
  ? { id: w.id, by: w.by || "雪", title: w.title || "", text: w.text, style: w.style || "pink", luck: w.luck || "chukichi", gift: w.gift || null, coin: w.coin || null, src: w.src || "tree", at: w.at }
  : { card: w.card || "peace", luck: w.luck || "chukichi", gift: w.gift || null, at: w.at };
const emaOut = (e) => ({ id: e.id, by: e.by || "雪", kind: e.kind || "wish", text: e.text, at: e.at });
// 自己写的愿望 / 绘马：去掉控制字符、压空白、限长
const clean = (v, n) => String(v ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, n);
const WISH_STYLES = ["pink", "red", "gold", "white"];
const EMA_KINDS = ["love", "peace", "health", "study", "wish"];
const readJsonBody = (req) => {
  if (req.body && typeof req.body === "object") return req.body;
  if (typeof req.body === "string") return JSON.parse(req.body || "{}");
  return {};
};
const rand = (a, b) => a + Math.random() * (b - a);
const randInt = (a, b) => Math.floor(rand(a, b + 1));
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const uid = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
const round2 = (n) => Math.round(n * 100) / 100;

// ---------- “一周”= 满 7 天 ----------
const WEEK = 7 * DAY;
const started = (s) => Boolean(s.startedAt && (s.lastClaimAt || s.history.length));
// 当前这一周：没开始或已过期时返回 null（下一次领礼物时才开新的一周）
const curWeek = (s, now) => (s.week && s.week.start && now < s.week.start + WEEK ? s.week : null);

// ---------- 存储 ----------
const fileStore = (file) => {
  const fsp = require("fs/promises");
  return {
    async load() {
      try { return JSON.parse(await fsp.readFile(file, "utf8")); }
      catch (e) { if (e.code === "ENOENT") return null; throw e; }
    },
    async save(s) {
      const tmp = `${file}.${require("node:crypto").randomUUID()}.tmp`;
      try {
        await fsp.writeFile(tmp, JSON.stringify(s, null, 2));
        await fsp.rename(tmp, file);
      } finally { await fsp.rm(tmp, { force: true }); }
    }
  };
};
const blobStore = () => {
  let etag;
  return {
    // 公开 Blob 的 get() 走 CDN，最多缓存 60 秒：刚保存过再读会拿到旧内容和旧 ETag，ifMatch 永远冲突。
    // 所以先用 head()（走存储接口，总是最新）拿 ETag，再带上 ETag 当查询参数读内容，并核对读到的就是这一版。
    async load() {
      const { head, BlobNotFoundError } = await import("@vercel/blob");
      let meta;
      try { meta = await head(PATHNAME); }
      catch (e) { if (e instanceof BlobNotFoundError) { etag = undefined; return null; } throw e; }
      if (!meta.etag) throw new Error("Missing Blob ETag");
      const url = new URL(meta.url);
      url.searchParams.set("v", meta.etag.replace(/\W/g, ""));
      const r = await fetch(url, { cache: "no-store" });
      if (!r.ok) throw new Error(`Blob read failed: ${r.status}`);
      const got = r.headers.get("etag");
      const norm = (t) => String(t || "").replace(/^W\//, "").replace(/"/g, "");
      if (got && norm(got) !== norm(meta.etag)) throw new StateConflict(); // CDN 还没刷新，稍等重读
      etag = meta.etag;
      return r.json();
    },
    async save(s) {
      const { put, BlobPreconditionFailedError } = await import("@vercel/blob");
      try {
        await put(PATHNAME, JSON.stringify(s), {
          access: "public", addRandomSuffix: false, allowOverwrite: Boolean(etag),
          ...(etag ? { ifMatch: etag } : {}),
          contentType: "application/json; charset=utf-8", cacheControlMaxAge: 60
        });
      } catch (e) {
        if (e instanceof BlobPreconditionFailedError || (!etag && /already exists/i.test(e.message))) {
          throw new StateConflict();
        }
        throw e;
      }
    }
  };
};
class StateConflict extends Error {}
const getStore = () => (process.env.XUEBAO_FILE ? fileStore(process.env.XUEBAO_FILE) : blobStore());
let fileQueue = Promise.resolve();

const freshState = (now) => ({
  v: 2,
  startedAt: 0, // 第一次领礼物时才写入，之前不计时
  anchor: now - TRIP,
  lastClaimAt: 0,
  week: null,
  wallet: { balance: 0, earned: 0, ledger: [] },
  frag: { cycleStart: now, rate: round2(rand(1.7, 2.8)), given: 0, total: 0, pendingSkins: 0, redeemed: 0 },
  coupons: [],
  lastTeaAt: 0,
  seen: [],
  collection: {},
  meets: {},
  history: [],
  queue: [],
  wishes: [],
  fishing: { day: "", casts: 0, used: [] },
  fishDex: {},
  fishLog: [],
  pets: {}
});
// 衣柜：OUTFITS 是代码里已经做好的衣服，OUTFIT_START 是一开始就有的；其余要“获得”（管理员发放，以后可以接到礼物、许愿里）才会出现在衣柜里。
// 这样新衣服可以先跟着代码上线，没发放之前谁也看不到。
const ownedOutfits = (s) => { const ok = DATA.OUTFITS || []; return [...new Set([...(DATA.OUTFIT_START || ["miko"]), ...(s.outfitsOwned || [])])].filter((id) => ok.includes(id)); };
const nyDay = (t) => new Date(t).toLocaleDateString("en-CA", { timeZone: "America/New_York" });
// 鱼票签名：密钥优先用 XUEBAO_FISH_SECRET，没有就借记账口令/Blob 令牌（只在服务器上，前端看不到）；本地开发用固定值
const fishKey = () => process.env.XUEBAO_FISH_SECRET || process.env.XUEBAO_PASSWORD || process.env.BLOB_READ_WRITE_TOKEN || "xuebao-local-fish";
const hmac = (txt) => require("node:crypto").createHmac("sha256", fishKey()).update(txt).digest("base64url");
const signTicket = (o) => { const p = Buffer.from(JSON.stringify(o)).toString("base64url"); return `${p}.${hmac(p)}`; };
function readTicket(t) {
  if (typeof t !== "string" || t.length > 600) return null;
  const [p, sig] = t.split("."); if (!p || !sig) return null;
  const want = hmac(p); if (want.length !== sig.length || !require("node:crypto").timingSafeEqual(Buffer.from(want), Buffer.from(sig))) return null;
  try { return JSON.parse(Buffer.from(p, "base64url").toString()); } catch { return null; }
}
const fishState = (s, now) => {
  s.fishing ||= { day: "", casts: 0, used: [] }; s.fishDex ||= {}; s.fishLog ||= [];
  const d = nyDay(now); if (s.fishing.day !== d) { s.fishing.day = d; s.fishing.casts = 0; }
  return s.fishing;
};

// ---------- 计算 ----------
// 没开始时门口固定一份见面礼，不攒、不计时
const readyCount = (s, now) => (started(s) ? Math.max(0, Math.min(MAX, Math.floor((now - s.anchor) / TRIP))) : 1);

// 领礼物那一刻：上一周到期（或还没有）就从现在开始新的一周
const rollWeek = (s, now) => {
  if (!curWeek(s, now)) s.week = { start: now, paid: 0 };
};

// 每次带回的钱都是有意义的数字（520 是内置的每周上限，界面上不显示）
const LUCKY = [5.2, 6.6, 8.8, 9.9, 13.14, 16.8, 18.8, 20, 25.2, 33.3, 52, 52.1, 66, 66.6, 77.7, 88, 88.8, 99, 99.9, 100, 128, 131.4, 166, 168, 188, 199, 233, 250, 288];
const luckyNear = (amt, remaining) => {
  const ok = LUCKY.filter((v) => v <= remaining + 1e-9);
  if (!ok.length) return 0;
  // 在目标附近挑几个，随机取一个，避免每次都一样
  const near = ok.filter((v) => v >= amt * 0.6 && v <= amt * 1.6);
  if (near.length) return pick(near);
  return ok.reduce((b, v) => (Math.abs(v - amt) < Math.abs(b - amt) ? v : b), ok[0]);
};
const moneyFor = (s, now, giftsLeftInClaim) => {
  rollWeek(s, now);
  const remaining = round2(CAP - s.week.paid);
  if (remaining < LUCKY[0]) return 0;
  const hoursLeft = (s.week.start + WEEK - now) / HOUR;
  // 本周最后一次：挑不超过剩余额度的最大吉利数，尽量凑满
  if (hoursLeft < 10 && giftsLeftInClaim <= 1) return Math.max(...LUCKY.filter((v) => v <= remaining));
  const expected = giftsLeftInClaim + Math.floor(hoursLeft / DATA.TRIP_HOURS) * 0.6;
  let amt = (remaining / Math.max(1, expected)) * rand(0.7, 1.35);
  if (hoursLeft < 30) amt = Math.max(amt, remaining * 0.45);
  return luckyNear(amt, remaining);
};

const fragFor = (s, now) => {
  const f = s.frag;
  const budget = Math.min(TARGET, Math.floor(((now - f.cycleStart) / DAY) * f.rate)) - f.given;
  if (budget <= 0) return 0;
  const r = Math.random();
  const n = r < 0.08 ? randInt(5, 9) : r < 0.7 ? randInt(1, 4) : 0;
  return Math.min(n, budget, TARGET - f.given);
};

// 奶茶券：上一张（或开始计时）满 7 天后的第一份礼物里一定有，一份礼物只带一张
const teaFor = (s, now) => Boolean(s.lastTeaAt) && now - s.lastTeaAt >= WEEK;

const destFor = (s, first) => {
  if (first) return DATA.DESTS.find((d) => d.id === "hz-snow");
  const r = Math.random();
  const tier = r < 0.06 ? 3 : r < 0.28 ? 2 : 1;
  let pool = DATA.DESTS.filter((d) => d.tier === tier);
  const fresh = pool.filter((d) => !s.seen.includes(d.id));
  if (!fresh.length) { s.seen = s.seen.filter((id) => !pool.some((d) => d.id === id)); }
  pool = fresh.length ? fresh : pool;
  const recent = s.history.slice(0, 3).map((g) => g.dest);
  const ok = pool.filter((d) => !recent.includes(d.id));
  return pick(ok.length ? ok : pool);
};

let meetsSeen = new Set();
const meetFor = (dest) => {
  const pref = dest.meet && DATA.CHARS.find((c) => c.id === dest.meet);
  if (pref && Math.random() < 0.45) return pref;
  // 旅伴一共 170 多位：每份礼物 25% 的机会遇到一位；鸣潮和手办团六四开，还没遇见过的优先
  if (Math.random() >= 0.25) return null;
  const from = Math.random() < 0.6 ? "ww" : "fig";
  const pool = DATA.CHARS.filter((c) => (c.from || "ww") === from);
  const fresh = pool.filter((c) => !meetsSeen.has(c.id));
  return pick(fresh.length && Math.random() < 0.7 ? fresh : pool);
};

const makeGift = (s, now, first, giftsLeft) => {
  const dest = destFor(s, first);
  const meet = first ? null : meetFor(dest);
  if (first) rollWeek(s, now);
  const money = first ? Math.min(52, CAP - s.week.paid) : moneyFor(s, now, giftsLeft);
  let frag = first ? 3 : fragFor(s, now);
  const tea = first ? false : teaFor(s, now);
  const gift = { id: uid(), at: now, dest: dest.id, money, frag, first: Boolean(first) };
  if (meet) { gift.meet = meet.id; s.meets[meet.id] = (s.meets[meet.id] || 0) + 1; }
  if (!s.seen.includes(dest.id)) s.seen.push(dest.id);
  if (!s.collection[dest.id]) { s.collection[dest.id] = now; gift.newStamp = true; }
  if (money > 0) {
    s.week.paid = round2(s.week.paid + money);
    s.wallet.balance = round2(s.wallet.balance + money);
    s.wallet.earned = round2(s.wallet.earned + money);
    s.wallet.ledger.unshift({ at: now, delta: money, note: `雪宝从${dest.place}带回`, kind: "trip" });
  }
  if (frag > 0) {
    s.frag.given += frag; s.frag.total += frag;
    if (s.frag.given >= TARGET) {
      gift.skinDone = true;
      s.frag.pendingSkins += 1;
      s.frag = { ...s.frag, cycleStart: now, rate: round2(rand(1.7, 2.8)), given: 0 };
    }
  }
  if (tea) {
    const c = { id: uid(), type: "tea", title: "任意奶茶一杯", at: now, used: false };
    s.coupons.unshift(c); s.lastTeaAt = now; gift.coupon = c.id;
  }
  if (s.queue.length) {
    const q = s.queue.shift();
    gift.special = { title: q.title, text: q.text };
  }
  return gift;
};

const view = (s, now, extra = {}) => {
  const ready = readyCount(s, now), on = started(s), wk = curWeek(s, now);
  const sinceClaim = now - (s.lastClaimAt || 0);
  const phase = ready > 0 ? (ready >= MAX ? "waiting" : "back") : sinceClaim < REST ? "home" : "away";
  const nextAt = !on || ready >= MAX ? null : s.anchor + (ready + 1) * TRIP;
  const leaveAt = phase === "home" ? s.lastClaimAt + REST : null;
  return {
    now, phase, ready, max: MAX, nextAt, leaveAt, tripHours: DATA.TRIP_HOURS, started: on, startedAt: on ? s.startedAt : null,
    wallet: { balance: s.wallet.balance, earned: s.wallet.earned,  ledger: s.wallet.ledger.slice(0, 300) },
    teaDueAt: on && s.lastTeaAt ? s.lastTeaAt + WEEK : null,
    frag: { given: s.frag.given, target: TARGET, pendingSkins: s.frag.pendingSkins, redeemed: s.frag.redeemed, total: s.frag.total },
    coupons: s.coupons.slice(0, 40),
    collection: s.collection, meets: s.meets,
    history: s.history.slice(0, 300),
    fishing: (() => { const f = s.fishing || {}, today = f.day === nyDay(now) ? f.casts : 0; return { bait: DATA.FISH_BAIT, daily: DATA.FISH_DAILY, used: today, left: Math.max(0, DATA.FISH_DAILY - today) }; })(),
    fishDex: s.fishDex || {},
    fishLog: (s.fishLog || []).slice(0, 60),
    pets: s.pets || {},
    outfits: ownedOutfits(s),
    outfit: ownedOutfits(s).includes(s.outfit) ? s.outfit : "miko",
    wishes: (s.wishes || []).map(wishOut),
    emas: (s.emas || []).slice(0, 120).map(emaOut),
    queued: s.queue.length,
    adminEnabled: Boolean(process.env.XUEBAO_PASSWORD),
    ...extra
  };
};

async function handle(req, res) {
  const store = getStore();
  const now = Date.now();
  let s = await store.load();
  let dirty = false;
  if (!s) { s = freshState(now); dirty = true; }

  if (req.method === "GET") {
    if (dirty) await store.save(s);
    sendJson(res, 200, view(s, now));
    return;
  }
  if (req.method !== "POST") { res.setHeader("Allow", "GET, POST"); sendJson(res, 405, { error: "Method not allowed" }); return; }

  const body = readJsonBody(req);

  if (body.action === "wish") {
    // 自己写的愿望（带 text）：雪雪从存钱罐出 ¥5，泽泽没有存钱罐，免费挂；旧版不带 text 的仍是抽签
    const own = typeof body.text === "string";
    if (own ? !["雪", "泽"].includes(body.role) : body.role !== "雪") { sendJson(res, 403, { error: "许愿要用雪雪存钱罐里的钱，让雪雪来投硬币吧。" }); return; }
    if (typeof body.requestId !== "string" || !/^[a-z\d-]{16,64}$/i.test(body.requestId)) {
      sendJson(res, 400, { error: "许愿请求无效。" }); return;
    }
    s.wishes ||= [];
    const previous = s.wishes.find((w) => w.requestId === body.requestId);
    if (previous) { sendJson(res, 200, view(s, now, { wish: wishOut(previous) })); return; }
    const pay = body.role === "雪";
    if (pay && s.wallet.balance < DATA.WISH_COST - 0.001) {
      sendJson(res, 409, { ...view(s, now), error: `存钱罐里还差一点点，要 ¥${DATA.WISH_COST} 才能许愿。` }); return;
    }
    if (own) {
      const text = clean(body.text, 80), title = clean(body.title, 10);
      if (!text) { sendJson(res, 400, { error: "先写下你的愿望吧。" }); return; }
      let coin = null;
      if (body.coin && Number.isFinite(body.coin.x) && Number.isFinite(body.coin.z)) {
        const x = Math.max(-1, Math.min(1, body.coin.x)), z = Math.max(-1, Math.min(1, body.coin.z)), l = Math.hypot(x, z);
        coin = l > 1 ? { x: round2(x / l), z: round2(z / l) } : { x: round2(x), z: round2(z) };
      }
      let r = Math.random(), luck = DATA.WISH_LUCK[DATA.WISH_LUCK.length - 1];
      for (const L of DATA.WISH_LUCK) { if (r < L.p) { luck = L; break; } r -= L.p; }
      const owned = new Set(s.wishes.map((w) => w.gift).filter(Boolean));
      const pool = DATA.WISH_GIFTS.filter((g) => !owned.has(g.id));
      const gift = pay && pool.length && Math.random() < luck.gift ? pick(pool).id : null;
      const entry = { id: uid(), by: body.role, title, text, style: WISH_STYLES.includes(body.style) ? body.style : "pink", luck: luck.id, gift, coin, src: coin ? "pool" : "tree", at: now, requestId: body.requestId };
      s.wishes.unshift(entry); s.wishes = s.wishes.slice(0, 200);
      if (pay) {
        s.wallet.balance = round2(s.wallet.balance - DATA.WISH_COST);
        s.wallet.ledger.unshift({ at: now, delta: -DATA.WISH_COST, note: `许愿 · ${title || text.slice(0, 8)}`, kind: "wish" });
        s.wallet.ledger = s.wallet.ledger.slice(0, 300);
      }
      await store.save(s);
      sendJson(res, 200, view(s, now, { wish: wishOut(entry) }));
      return;
    }
    // 先抽签运，再抽愿望；按签运决定这一签带不带礼物（礼物不重复，抽完就只给签）
    let r = Math.random(), luck = DATA.WISH_LUCK[DATA.WISH_LUCK.length - 1];
    for (const L of DATA.WISH_LUCK) { if (r < L.p) { luck = L; break; } r -= L.p; }
    const recent = new Set(s.wishes.slice(0, 6).map((w) => w.card));
    const cards = DATA.WISH_CARDS.filter((c) => !recent.has(c.id));
    const card = pick(cards.length ? cards : DATA.WISH_CARDS).id;
    const owned = new Set(s.wishes.map((w) => w.gift).filter(Boolean));
    const pool = DATA.WISH_GIFTS.filter((g) => !owned.has(g.id));
    const gift = pool.length && Math.random() < luck.gift ? pick(pool).id : null;
    const entry = { card, luck: luck.id, gift, at: now, requestId: body.requestId };
    s.wishes.unshift(entry); s.wishes = s.wishes.slice(0, 200);
    s.wallet.balance = round2(s.wallet.balance - DATA.WISH_COST);
    s.wallet.ledger.unshift({ at: now, delta: -DATA.WISH_COST, note: `许愿池 · ${luck.name}`, kind: "wish" });
    s.wallet.ledger = s.wallet.ledger.slice(0, 300);
    await store.save(s);
    sendJson(res, 200, view(s, now, { wish: wishOut(entry) }));
    return;
  }

  if (body.action === "ema") {
    // 神社绘马架：自己写一块绘马挂上去。雪雪 ¥5（存钱罐），泽泽免费
    if (!["雪", "泽"].includes(body.role)) { sendJson(res, 403, { error: "先选一下你是谁吧。" }); return; }
    if (typeof body.requestId !== "string" || !/^[a-z\d-]{16,64}$/i.test(body.requestId)) { sendJson(res, 400, { error: "绘马请求无效。" }); return; }
    s.emas ||= [];
    const previous = s.emas.find((e) => e.requestId === body.requestId);
    if (previous) { sendJson(res, 200, view(s, now, { ema: emaOut(previous) })); return; }
    const text = clean(body.text, 40);
    if (!text) { sendJson(res, 400, { error: "绘马上还没写字呢。" }); return; }
    const pay = body.role === "雪";
    if (pay && s.wallet.balance < DATA.WISH_COST - 0.001) { sendJson(res, 409, { ...view(s, now), error: `存钱罐里还差一点点，要 ¥${DATA.WISH_COST} 才能挂绘马。` }); return; }
    const entry = { id: uid(), by: body.role, kind: EMA_KINDS.includes(body.kind) ? body.kind : "wish", text, at: now, requestId: body.requestId };
    s.emas.unshift(entry); s.emas = s.emas.slice(0, 120);
    if (pay) {
      s.wallet.balance = round2(s.wallet.balance - DATA.WISH_COST);
      s.wallet.ledger.unshift({ at: now, delta: -DATA.WISH_COST, note: `绘马 · ${text.slice(0, 8)}`, kind: "ema" });
      s.wallet.ledger = s.wallet.ledger.slice(0, 300);
    }
    await store.save(s);
    sendJson(res, 200, view(s, now, { ema: emaOut(entry) }));
    return;
  }

  if (body.action === "fish") {
    // 鱼饵用雪雪存钱罐里的钱，所以只有雪雪能钓
    if (body.role !== "雪") { sendJson(res, 403, { error: "鱼饵要用雪雪存钱罐里的钱，让雪雪来钓吧。" }); return; }
    const f = fishState(s, now);
    // 省存档次数（Vercel Blob 免费版每月 2,000 次写入）：抛竿不写存档，服务器发一张签了名的“鱼票”（鱼种、体长、时间都在票里，改不了）；
    // 收竿时凭票一次性扣鱼饵、记一竿、卖鱼，只写一次。用过的票记在 used 里，防止同一张票重复收竿。
    if (body.op === "cast") {
      if (f.casts >= DATA.FISH_DAILY) { sendJson(res, 409, { ...view(s, now), error: `今天的 ${DATA.FISH_DAILY} 竿都钓完啦，明天再来。` }); return; }
      if (s.wallet.balance < DATA.FISH_BAIT - 0.001) { sendJson(res, 409, { ...view(s, now), error: `存钱罐里不够买鱼饵了（要 ¥${DATA.FISH_BAIT}）。` }); return; }
      let r = Math.random(), tier = DATA.FISH_TIERS[0];
      for (const T of DATA.FISH_TIERS) { if (r < T.w) { tier = T; break; } r -= T.w; }
      const fish = pick(DATA.FISH.filter((x) => x.tier === tier.id));
      const cm = Math.round(rand(fish.cm[0], fish.cm[1]) * 10) / 10;
      const id = uid(), ticket = signTicket({ id, fish: fish.id, cm, at: now });
      sendJson(res, 200, view(s, now, { cast: { id, ticket, tier: tier.id, zone: tier.zone, speed: tier.speed } }));
      return;
    }
    if (body.op === "reel") {
      const pd = readTicket(body.ticket);
      if (!pd || pd.id !== body.id) { sendJson(res, 400, { ...view(s, now), error: "这一竿的鱼票不对，重新抛一竿吧。" }); return; }
      f.used ||= [];
      if (f.used.includes(pd.id)) { sendJson(res, 409, { ...view(s, now), error: "这一竿已经结束了。" }); return; }
      if (now - pd.at > 10 * 60 * 1000) { sendJson(res, 409, { ...view(s, now), error: "这一竿等太久，鱼早就游走了。" }); return; }
      if (f.casts >= DATA.FISH_DAILY) { sendJson(res, 409, { ...view(s, now), error: `今天的 ${DATA.FISH_DAILY} 竿都钓完啦，明天再来。` }); return; }
      if (s.wallet.balance < DATA.FISH_BAIT - 0.001) { sendJson(res, 409, { ...view(s, now), error: `存钱罐里不够买鱼饵了（要 ¥${DATA.FISH_BAIT}）。` }); return; }
      f.used.unshift(pd.id); f.used = f.used.slice(0, 60); f.casts += 1; delete f.pending;
      s.wallet.balance = round2(s.wallet.balance - DATA.FISH_BAIT);
      s.wallet.ledger.unshift({ at: pd.at, delta: -DATA.FISH_BAIT, note: "钓鱼 · 鱼饵", kind: "fish" });
      const fish = DATA.FISH.find((x) => x.id === pd.fish);
      const ok = !!fish && body.ok === true && now - pd.at < 3 * 60 * 1000;
      const out = { ok, fish: fish?.id, cm: pd.cm };
      if (ok) {
        const d = s.fishDex[fish.id] || { n: 0, first: now, best: 0 };
        out.isNew = !d.n; out.best = pd.cm > d.best;
        d.n += 1; d.best = Math.max(d.best, pd.cm); s.fishDex[fish.id] = d;
        s.wallet.balance = round2(s.wallet.balance + fish.price);
        s.wallet.ledger.unshift({ at: now, delta: fish.price, note: `钓到${fish.name}（${pd.cm}cm）`, kind: "fish" });
        out.price = fish.price;
      }
      s.wallet.ledger = s.wallet.ledger.slice(0, 300);
      if (fish) { s.fishLog.unshift({ at: now, fish: fish.id, cm: pd.cm, ok, price: ok ? fish.price : 0 }); s.fishLog = s.fishLog.slice(0, 200); }
      await store.save(s);
      sendJson(res, 200, view(s, now, { reel: out }));
      return;
    }
    sendJson(res, 400, { error: "未知操作。" }); return;
  }

  // 主角穿哪套衣服（衣柜里换）：存在服务器上，换了以后在哪台设备进来都是这一套
  if (body.action === "outfit") {
    const id = String(body.id || "");
    if (!ownedOutfits(s).includes(id)) { sendJson(res, 400, { error: "衣柜里没有这件衣服。" }); return; }
    s.outfit = id; await store.save(s);
    sendJson(res, 200, view(s, now));
    return;
  }

  if (body.action === "pet") {
    const kinds = ["cat", "bunny", "husky"];
    if (body.op !== "rename" || !kinds.includes(body.kind)) { sendJson(res, 400, { error: "未知操作。" }); return; }
    const name = String(body.name || "").replace(/\s+/g, " ").trim().slice(0, 8);
    s.pets ||= {}; s.pets[body.kind] = { ...(s.pets[body.kind] || {}), name, at: now };
    if (!name) delete s.pets[body.kind].name;
    await store.save(s);
    sendJson(res, 200, view(s, now));
    return;
  }

  if (body.action === "claim") {
    if (body.role !== "雪") { sendJson(res, 403, { error: "这份礼物留给雪雪拆。" }); return; }
    const n = readyCount(s, now);
    if (!n) { sendJson(res, 409, { error: "雪宝还在路上呢。", ...view(s, now) }); return; }
    const first = !s.history.length;
    // 第一次进门领礼物：从这一刻开始计时（旅行、每周的钱、奶茶券都从这里算起）
    if (!started(s)) { s.startedAt = now; s.anchor = now - TRIP; s.lastTeaAt = now; s.week = null; s.v = 2; }
    const gifts = [];
    meetsSeen = new Set(Object.keys(s.meets || {}));
    for (let i = 0; i < n; i++) gifts.push(makeGift(s, now, first && i === 0, n - i));
    // 衣服掉落：OUTFIT_DROPS 里还没给过的衣服，下一次领礼物时放进最后一份礼物里（每件只掉一次，泽泽送的）
    const drop = (DATA.OUTFIT_DROPS || []).find((id) => (DATA.OUTFITS || []).includes(id) && !ownedOutfits(s).includes(id) && !(s.outfitDropped || []).includes(id));
    if (drop) {
      s.outfitsOwned = [...new Set([...(s.outfitsOwned || []), drop])];
      s.outfitDropped = [...(s.outfitDropped || []), drop];
      gifts[gifts.length - 1].outfit = { id: drop, firstOutfit: s.outfitDropped.length === 1 };
    }
    s.history = [...gifts.slice().reverse(), ...s.history].slice(0, 300);
    s.anchor = n >= MAX ? now : s.anchor + n * TRIP;
    s.lastClaimAt = now;
    s.wallet.ledger = s.wallet.ledger.slice(0, 300);
    await store.save(s);
    sendJson(res, 200, view(s, now, { gifts }));
    return;
  }

  if (body.action === "admin") {
    const password = String(process.env.XUEBAO_PASSWORD || "");
    if (!password) { sendJson(res, 403, { error: "记账功能还没有开启。" }); return; }
    if (String(body.password || "") !== password) { sendJson(res, 401, { error: "口令不对。" }); return; }
    const note = String(body.note || "").trim().slice(0, 40);
    switch (body.op) {
      case "check": break;
      case "deduct": {
        const amount = round2(Number(body.amount));
        if (!(amount > 0) || amount > s.wallet.balance + 0.001) { sendJson(res, 400, { error: `金额不对，余额是 ${s.wallet.balance}。` }); return; }
        s.wallet.balance = round2(s.wallet.balance - amount);
        s.wallet.ledger.unshift({ at: now, delta: -amount, note: note || "兑换", kind: "deduct" });
        break;
      }
      case "useCoupon": {
        const c = s.coupons.find((x) => x.id === body.id && !x.used);
        if (!c) { sendJson(res, 404, { error: "这张券不存在或已经用过了。" }); return; }
        Object.assign(c, { used: true, usedAt: now, note: note || "已兑现" });
        break;
      }
      case "unuseCoupon": {
        const c = s.coupons.find((x) => x.id === body.id && x.used);
        if (!c) { sendJson(res, 404, { error: "这张券不存在或还没用过。" }); return; }
        c.used = false; delete c.usedAt; delete c.note;
        break;
      }
      case "redeemSkin": {
        if (s.frag.pendingSkins < 1) { sendJson(res, 400, { error: "还没有集齐的皮肤。" }); return; }
        s.frag.pendingSkins -= 1; s.frag.redeemed += 1;
        s.wallet.ledger.unshift({ at: now, delta: 0, note: `皮肤已兑现${note ? "：" + note : ""}`, kind: "skin" });
        break;
      }
      case "queue": {
        const title = String(body.title || "").trim().slice(0, 30);
        const text = String(body.text || "").trim().slice(0, 600);
        if (!title || !text) { sendJson(res, 400, { error: "标题和内容都要写。" }); return; }
        s.queue.push({ id: uid(), title, text, at: now });
        break;
      }
      case "unqueue": s.queue = s.queue.filter((q) => q.id !== body.id); break;
      // 发放 / 收回衣服：{ op: "giveOutfit" | "takeOutfit", id }
      case "giveOutfit": case "takeOutfit": {
        const id = String(body.id || "");
        if (!(DATA.OUTFITS || []).includes(id) || (DATA.OUTFIT_START || []).includes(id)) { sendJson(res, 400, { error: "没有这件衣服，或者它本来就有。" }); return; }
        const set = new Set(s.outfitsOwned || []);
        if (body.op === "giveOutfit") set.add(id); else { set.delete(id); if (s.outfit === id) s.outfit = "miko"; }
        s.outfitsOwned = [...set];
        break;
      }
      default: sendJson(res, 400, { error: "未知操作。" }); return;
    }
    await store.save(s);
    sendJson(res, 200, view(s, now, { queue: s.queue }));
    return;
  }

  sendJson(res, 400, { error: "未知操作。" });
}

async function serve(req, res) {
  try {
    for (let attempt = 0; attempt < 5; attempt += 1) {
      try { await handle(req, res); return; }
      catch (error) {
        if (!(error instanceof StateConflict)) throw error;
        await new Promise((r) => setTimeout(r, 150 * (attempt + 1)));
      }
    }
    sendJson(res, 409, { error: "小屋正在保存上一项操作，请再试一次。" });
  } catch (error) {
    if (error?.message?.includes("BLOB_READ_WRITE_TOKEN")) { sendJson(res, 503, { error: "存储还没有配置。" }); return; }
    console.error("xuebao", error);
    sendJson(res, 500, { error: "雪宝的小屋暂时打不开，过一会儿再试。" });
  }
}

module.exports = function xuebao(req, res) {
  if (!process.env.XUEBAO_FILE) return serve(req, res);
  const work = fileQueue.then(() => serve(req, res));
  fileQueue = work.catch(() => {});
  return work;
};
