/* 樱花神社 · 本殿内部（独立场景，分区 "shrine"）
 * 参考和风奇幻游戏里的神龛殿：朱红柱、金箔襖绘、格天井、三层神坛（宫形、神镜、御币、榊）、注连绳、
 * 两排红白提灯、太鼓、赛钱箱、狐火和飘落的樱花。
 * 放在花园外面（世界坐标 x≈20, z≈-12）的一块平地上，里面比外面看起来大；从拜殿门口淡出进来，从这里的门口淡出回去。
 * 贴图（Seedream 5.5 画的 xuebao-assets/si-*.webp）第一次进来才加载。
 */
import { swapToGlb } from "./prop-glb.js";
export function buildShrineInner(THREE, scene, { A = "xuebao-assets/", maxAniso = 8, mobile = false } = {}) {
  const C = { x: 20, z: -12 }, HW = 4, HD = 5, HH = 4.2; // 半宽、半深、层高
  const root = new THREE.Group(); root.name = "shrineInner"; root.position.set(C.x, 0, C.z); root.visible = false; scene.add(root);
  const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.7, ...o });
  const M = {
    red: std({ color: "#b8372f", roughness: 0.45 }), redD: std({ color: "#7d2622", roughness: 0.5 }), black: std({ color: "#231b1a", roughness: 0.35 }),
    gold: std({ color: "#e2b456", metalness: 0.85, roughness: 0.3 }), plaster: std({ color: "#efe5d3", roughness: 0.95 }), woodD: std({ color: "#4a3022", roughness: 0.6 }),
    wood: std({ color: "#8a5a3a", roughness: 0.65 }), paper: std({ color: "#ffffff", roughness: 0.8, side: THREE.DoubleSide }), rope: std({ color: "#e8dcb5", roughness: 0.9 }),
    leaf: std({ color: "#3f6b3a", roughness: 0.8 }), white: std({ color: "#f7f3ea", roughness: 0.6 }),
    floor: std({ color: "#6b4430", roughness: 0.35 }), ceil: std({ color: "#8e2a25", roughness: 0.6 }),
    fus: std({ color: "#d9c08a", roughness: 0.8 }), side: std({ color: "#d9c08a", roughness: 0.85 }), scrollA: std({ color: "#ece2cc" }), scrollB: std({ color: "#ece2cc" }), noren: std({ color: "#f4f0e8", side: THREE.DoubleSide, roughness: 0.9 }),
    lampR: null, lampW: null,
    flame: new THREE.MeshBasicMaterial({ color: "#ffd27a" }), mirror: std({ color: "#f0d9a0", metalness: 1, roughness: 0.15, emissive: "#6b4a18", emissiveIntensity: 0.25 }),
  };
  // 贴图材质登记：第一次进殿才统一加载（sp-* 从 Seedream 参考图裁的，si-* 是生成的贴图）
  const TXS = [];
  const tm = (name, o = {}, ex = {}) => { const m = ex.phys ? new THREE.MeshPhysicalMaterial({ roughness: 0.5, ...o }) : std(o); TXS.push({ m, name, ...ex }); return m; };
  M.lampR = tm("si-lamp-red", { color: "#ff8a70", emissive: "#ff6a4a", emissiveIntensity: 0.85, roughness: 0.8 }, { emis: true });
  M.lampW = tm("si-lamp-white", { color: "#fff6e6", emissive: "#ffd79a", emissiveIntensity: 0.85, roughness: 0.8 }, { emis: true });
  const mk = (geo, mat, x, y, z, o = {}, parent = root) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); if (o.rx) m.rotation.x = o.rx; if (o.ry) m.rotation.y = o.ry; if (o.rz) m.rotation.z = o.rz; m.castShadow = !!o.cast; m.receiveShadow = o.recv !== false; parent.add(m); return m; };
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d), cyl = (a, b, h, n = 14) => new THREE.CylinderGeometry(a, b, h, n);
  const blockers = [];

  // ---------- 地面、榻榻米走道 ----------
  const floor = mk(new THREE.PlaneGeometry(HW * 2, HD * 2), M.floor, 0, 0.002, 0, { rx: -Math.PI / 2 });
  const tatamiTex = (() => { const c = document.createElement("canvas"); c.width = 128; c.height = 512; const g = c.getContext("2d"); g.fillStyle = "#cdbf8f"; g.fillRect(0, 0, 128, 512);
    for (let y = 0; y < 512; y += 3) { g.fillStyle = `rgba(120,100,50,${0.08 + Math.random() * 0.08})`; g.fillRect(0, y, 128, 1); }
    g.fillStyle = "#2f3b2c"; g.fillRect(0, 0, 10, 512); g.fillRect(118, 0, 10, 512); g.fillStyle = "#c9a24e"; g.fillRect(3, 0, 2, 512); g.fillRect(123, 0, 2, 512);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, 3); t.anisotropy = maxAniso; return t; })();
  mk(new THREE.PlaneGeometry(1.5, 7.4), std({ map: tatamiTex, roughness: 0.9 }), 0, 0.006, 1.2, { rx: -Math.PI / 2 });

  // ---------- 墙：下半深色木腰板、上半白灰；前墙留门 ----------
  const wall = (w, x, z, ry) => { const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; root.add(g);
    mk(box(w, HH, 0.12), M.plaster, 0, HH / 2, 0, {}, g); mk(box(w, 0.9, 0.14), M.woodD, 0, 0.45, 0.01, {}, g); mk(box(w, 0.1, 0.16), M.black, 0, 3.25, 0.02, {}, g); blockers.push(g); return g; };
  wall(HW * 2, 0, -HD, 0); wall(HD * 2, -HW, 0, Math.PI / 2); wall(HD * 2, HW, 0, -Math.PI / 2);
  for (const k of [-1, 1]) { const g = new THREE.Group(); g.position.set(k * (HW + 0.8) / 2 + k * 0.0, 0, HD); root.add(g); const w = HW - 0.8;
    g.position.x = k * (0.8 + w / 2); mk(box(w, HH, 0.12), M.plaster, 0, HH / 2, 0, {}, g); mk(box(w, 0.9, 0.14), M.woodD, 0, 0.45, -0.01, {}, g); blockers.push(g); }
  mk(box(1.6, HH - 2.5, 0.12), M.plaster, 0, 2.5 + (HH - 2.5) / 2, HD); // 门楣上面的墙
  for (const k of [-1, 1]) mk(box(0.16, 2.6, 0.2), M.red, k * 0.82, 1.3, HD - 0.02); mk(box(1.8, 0.16, 0.22), M.red, 0, 2.55, HD - 0.02); // 门框
  // 暖帘（门内侧上半）
  const noren = mk(new THREE.PlaneGeometry(1.5, 0.9), M.noren, 0, 2.02, HD - 0.12, { ry: Math.PI, recv: false });
  // 门洞里一对关着的障子门（殿里只画殿内，门洞原来露出一块灰天空）：木格 + 透着白天光的和纸，走到门口照样淡出回花园
  const shojiTex = (() => { const c = document.createElement("canvas"); c.width = 256; c.height = 512; const x = c.getContext("2d");
    const gr = x.createLinearGradient(0, 0, 0, 512); gr.addColorStop(0, "#fffaf0"); gr.addColorStop(1, "#f3e9d6"); x.fillStyle = gr; x.fillRect(0, 0, 256, 512);
    x.fillStyle = "#5a3a26"; const f = 14, b = 5; x.fillRect(0, 0, 256, f); x.fillRect(0, 512 - f * 1.6, 256, f * 1.6); x.fillRect(0, 0, f, 512); x.fillRect(256 - f, 0, f, 512);
    for (let i = 1; i < 3; i++) x.fillRect(i * 256 / 3 - b / 2, 0, b, 512); for (let j = 1; j < 6; j++) x.fillRect(0, j * 512 / 6 - b / 2, 256, b);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso; return t; })();
  const mShoji = std({ map: shojiTex, emissive: "#fff3dc", emissiveMap: shojiTex, emissiveIntensity: 0.55, roughness: 0.9 });
  for (const k of [-1, 1]) mk(new THREE.PlaneGeometry(0.74, 2.46), mShoji, k * 0.37, 1.23, HD + 0.03, { ry: Math.PI, recv: false });

  // ---------- 柱子、横梁 ----------
  const pillarZ = [-3.9, -1.4, 1.1, 3.6];
  for (const k of [-1, 1]) for (const z of pillarZ) {
    const p = mk(cyl(0.14, 0.15, HH), M.red, k * 3.35, HH / 2, z, { cast: true }); blockers.push(p);
    mk(cyl(0.2, 0.2, 0.12), M.black, k * 3.35, 0.06, z); mk(cyl(0.18, 0.16, 0.1), M.gold, k * 3.35, 3.3, z);
  }
  for (const z of pillarZ) mk(box(HW * 2 - 0.2, 0.22, 0.2), M.red, 0, 3.6, z);
  for (const k of [-1, 1]) mk(box(0.2, 0.22, HD * 2 - 0.2), M.red, k * 3.35, 3.6, 0);

  // ---------- 格天井 ----------
  const ceil = mk(new THREE.PlaneGeometry(HW * 2, HD * 2), M.ceil, 0, HH, 0, { rx: Math.PI / 2, recv: false });
  for (let i = -HW + 1; i < HW; i += 1) mk(box(0.07, 0.08, HD * 2), M.black, i, HH - 0.04, 0);
  for (let j = -HD + 1; j < HD; j += 1) mk(box(HW * 2, 0.08, 0.07), M.black, 0, HH - 0.04, j);

  // ---------- 襖绘：后墙大幅、两侧墙 ----------
  const fus = mk(new THREE.PlaneGeometry(7.2, 2.4), M.fus, 0, 2.15 + 0.2, -HD + 0.075, { recv: false });
  mk(box(7.4, 0.08, 0.06), M.gold, 0, 3.62, -HD + 0.08); mk(box(7.4, 0.08, 0.06), M.gold, 0, 1.1, -HD + 0.08);
  for (const k of [-1, 1]) { mk(new THREE.PlaneGeometry(3.6, 1.8), M.side, k * (HW - 0.075), 2.0, -1.8, { ry: -k * Math.PI / 2, recv: false }); }
  // 挂轴
  for (const [k, mat] of [[-1, M.scrollA], [1, M.scrollB]]) {
    mk(new THREE.PlaneGeometry(0.62, 1.6), mat, k * (HW - 0.08), 2.05, 2.35, { ry: -k * Math.PI / 2, recv: false });
    mk(cyl(0.025, 0.025, 0.74), M.woodD, k * (HW - 0.1), 1.24, 2.35, { rx: Math.PI / 2, rz: 0, ry: 0 }).rotation.set(0, 0, Math.PI / 2);
  }

  // ---------- 神坛：三层台 ----------
  const altar = new THREE.Group(); altar.position.set(0, 0, -3.8); root.add(altar);
  const mTier = tm("si-wood", { color: "#5a3a28", roughness: 0.4 }, { rep: [4, 1] });
  [[6.0, 2.2, 0], [4.4, 1.6, -0.25], [2.8, 1.0, -0.45]].forEach(([w, d, dz], i) => {
    const y = 0.15 + i * 0.3; const t = mk(box(w, 0.3, d), i === 2 ? M.black : mTier, 0, y, dz, { cast: true }, altar);
    mk(box(w + 0.02, 0.04, d + 0.02), M.gold, 0, y + 0.15, dz, {}, altar); if (i === 0) blockers.push(t);
  });
  // 台阶
  for (let i = 0; i < 2; i++) mk(box(1.2, 0.15, 0.3), M.woodD, 0, 0.075 + i * 0.15, 1.25 - i * 0.25, {}, altar);
  const topY = 0.15 + 2 * 0.3 + 0.15;
  // 宫形（小神殿柜）：台基两层、朱红栏杆和小台阶、朱红殿身、半开的龙纹门、金色雕花额枋、
  // 铜绿色曲面屋顶、屋脊上的金色千木和坚鱼木、檐下挂的古钱红白绳（门、屋顶、额枋、台基都贴了从参考图裁的贴图）
  { const g = new THREE.Group(); g.position.set(0, topY, -0.55); altar.add(g);
    const mBase = tm("sp-base", { color: "#2a2422", roughness: 0.3 }), mDoor = tm("sp-door", { color: "#b23a2e", roughness: 0.4, side: THREE.DoubleSide });
    const mRoof = tm("sp-roof", { color: "#5f8a72", roughness: 0.85, side: THREE.DoubleSide }, { rep: [4, 2] }), mFrieze = tm("sp-frieze", { color: "#c99b45", roughness: 0.35, metalness: 0.5 });
    mk(box(1.55, 0.12, 0.98), M.black, 0, 0.06, 0, { cast: true }, g); mk(box(1.35, 0.1, 0.82), M.black, 0, 0.17, 0, {}, g);
    mk(new THREE.PlaneGeometry(1.35, 0.1), mBase, 0, 0.17, 0.411, {}, g); mk(new THREE.PlaneGeometry(1.55, 0.12), mBase, 0, 0.06, 0.491, {}, g);
    for (const y of [0.121, 0.221]) mk(box(y < 0.2 ? 1.56 : 1.36, 0.012, y < 0.2 ? 0.99 : 0.83), M.gold, 0, y, 0, {}, g);
    mk(box(1.28, 0.03, 0.78), M.red, 0, 0.235, 0, {}, g); // 回廊地板
    // 栏杆：前面左右两段 + 两侧
    const post = (x, z) => { mk(cyl(0.012, 0.012, 0.14), M.red, x, 0.32, z, {}, g); mk(new THREE.SphereGeometry(0.016, 8, 6), M.gold, x, 0.4, z, {}, g); };
    for (const k of [-1, 1]) { for (const x of [0.18, 0.32, 0.46, 0.62]) post(k * x, 0.38); mk(box(0.46, 0.014, 0.014), M.red, k * 0.4, 0.37, 0.38, {}, g); mk(box(0.46, 0.01, 0.01), M.red, k * 0.4, 0.3, 0.38, {}, g);
      for (const z of [-0.36, -0.12, 0.12]) post(k * 0.62, z); mk(box(0.014, 0.014, 0.76), M.red, k * 0.62, 0.37, 0, {}, g); mk(box(0.01, 0.01, 0.76), M.red, k * 0.62, 0.3, 0, {}, g); }
    for (let i = 0; i < 3; i++) mk(box(0.3, 0.04, 0.07), M.red, 0, 0.215 - i * 0.07, 0.43 + i * 0.07, {}, g); // 小台阶
    // 殿身 + 四根柱
    mk(box(0.82, 0.56, 0.56), M.red, 0, 0.53, -0.06, { cast: true }, g);
    for (const x of [-0.43, 0.43]) for (const z of [-0.35, 0.23]) { mk(cyl(0.028, 0.028, 0.62), M.red, x, 0.56, z, {}, g); mk(cyl(0.035, 0.035, 0.03), M.gold, x, 0.26, z, {}, g); }
    mk(new THREE.PlaneGeometry(0.52, 0.48), M.black, 0, 0.5, 0.222, {}, g); // 门里面暗
    for (const k of [-1, 1]) { const h = new THREE.Group(); h.position.set(k * 0.26, 0.5, 0.225); h.rotation.y = k * 0.25; g.add(h); // 门往外开一点，龙纹门板看得见
      const d = mk(new THREE.PlaneGeometry(0.26, 0.48), mDoor, -k * 0.13, 0, 0, {}, h); if (k > 0) d.scale.x = -1; }
    mk(new THREE.PlaneGeometry(0.84, 0.075), mFrieze, 0, 0.78, 0.225, {}, g); // 金雕额枋
    mk(box(0.9, 0.035, 0.62), M.red, 0, 0.83, -0.06, {}, g);
    // 屋顶：两片向外凹、檐角上翘的曲面
    const RY = 1.2, slope = (k) => { const geo = new THREE.PlaneGeometry(1.7, 1, 18, 10), p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), s = p.getY(i) + 0.5, e = 1 - s; // s=1 屋脊，0 檐口
        p.setXYZ(i, x * (1 + 0.04 * e), RY - 0.42 * e + 0.16 * e * e + 0.07 * Math.pow(Math.abs(x) / 0.85, 4) * e, k * (0.02 + e * 0.6)); }
      geo.computeVertexNormals(); return geo; };
    for (const k of [-1, 1]) { const r = mk(slope(k), mRoof, 0, 0, -0.06, { cast: true }, g); r.castShadow = true;
      const eave = mk(box(1.76, 0.03, 0.03), M.red, 0, RY - 0.42 + 0.16 + 0.005, -0.06 + k * 0.62, {}, g); }
    mk(box(1.6, 0.06, 0.09), std({ color: "#3e5a4a", roughness: 0.6 }), 0, RY + 0.02, -0.06, {}, g);
    for (let i = -2; i <= 2; i++) mk(cyl(0.026, 0.026, 0.17, 12), M.gold, i * 0.2, RY + 0.075, -0.06, { rx: Math.PI / 2 }, g); // 坚鱼木
    for (const x of [-0.74, 0.74]) for (const k of [-1, 1]) mk(box(0.03, 0.42, 0.05), M.gold, x, RY + 0.12, -0.06 + k * 0.05, { rx: k * 0.55 }, g); // 千木
    for (const x of [-0.5, -0.17, 0.17, 0.5]) { mk(cyl(0.003, 0.003, 0.1), M.red, x, RY - 0.31, 0.53, {}, g); mk(new THREE.TorusGeometry(0.022, 0.007, 6, 16), M.gold, x, RY - 0.39, 0.53, {}, g); }
  }
  // 神镜：参考图里抠出来的火焰金框圆镜 + 黑漆云形镜架（一张透明贴图，正面看就是完整的神镜），站在第二层台子前面
  const mMirror = tm("sp-mirror", { color: "#ffffff", transparent: true, alphaTest: 0.35, side: THREE.DoubleSide, roughness: 0.4, metalness: 0.2, emissive: "#ffd98a", emissiveIntensity: 0.05 }, { emis: true });
  M.mirror = mMirror;
  const mirror = mk(new THREE.PlaneGeometry(0.66, 0.93), mMirror, 0, 0.6 + 0.465, 0.32, { recv: false }, altar);
  // 御币
  const gohei = (x, z) => { const g = new THREE.Group(); g.position.set(x, topY - 0.3, z); altar.add(g); mk(cyl(0.015, 0.015, 1.1), M.wood, 0, 0.55, 0, {}, g);
    for (const k of [-1, 1]) for (let i = 0; i < 4; i++) mk(box(0.12, 0.09, 0.005), M.paper, k * (0.06 + (i % 2) * 0.04), 1.0 - i * 0.1, 0, { rz: k * (i % 2 ? -0.3 : 0.3) }, g); return g; };
  const goheis = [gohei(-0.85, -0.2), gohei(0.85, -0.2)];
  // 榊
  for (const k of [-1, 1]) { const g = new THREE.Group(); g.position.set(k * 1.45, topY - 0.3, -0.1); altar.add(g); mk(cyl(0.07, 0.06, 0.22), M.white, 0, 0.11, 0, {}, g);
    for (let i = 0; i < 9; i++) { const l = mk(new THREE.SphereGeometry(0.06, 8, 6), M.leaf, Math.sin(i * 2.1) * 0.1, 0.3 + i * 0.045, Math.cos(i * 1.7) * 0.06, {}, g); l.scale.set(1, 0.5, 1.7); } }
  // 三方（供品）
  for (const k of [-1, 1]) { const g = new THREE.Group(); g.position.set(k * 0.72, topY - 0.3, 0.3); altar.add(g); mk(box(0.26, 0.14, 0.26), M.white, 0, 0.07, 0, {}, g); mk(box(0.3, 0.03, 0.3), M.white, 0, 0.15, 0, {}, g);
    mk(new THREE.SphereGeometry(0.08, 12, 8), M.white, 0, 0.2, 0, {}, g).scale.set(1, 0.8, 1); }
  // 蜡烛
  const flames = [];
  for (const x of [-2.4, -1.9, 1.9, 2.4]) { const g = new THREE.Group(); g.position.set(x, 0.3 + 0.15, 0.6); altar.add(g); mk(cyl(0.03, 0.04, 0.5), M.gold, 0, 0.25, 0, {}, g); mk(cyl(0.025, 0.025, 0.16), M.white, 0, 0.58, 0, {}, g);
    const f = mk(new THREE.SphereGeometry(0.025, 8, 6), M.flame, 0, 0.7, 0, { recv: false }, g); f.scale.set(1, 1.8, 1); flames.push(f); }
  // 白狐：白瓷描红描金（身上、尾巴、台座、围兜都是从参考图裁的贴图），口衔金宝珠，红色围兜，尾巴高高卷起，尾尖金色火焰
  // 身体、后腿、尾巴有红金花纹；头、脖子、前腿是素白瓷
  const mFoxPat = tm("sp-fox-body", { color: "#ffffff", roughness: 0.32, clearcoat: 0.5, clearcoatRoughness: 0.2, envMapIntensity: 0.55 }, { phys: true });
  const mFox = new THREE.MeshPhysicalMaterial({ color: "#faf6ee", roughness: 0.3, clearcoat: 0.5, clearcoatRoughness: 0.2, envMapIntensity: 0.55 });
  const mTail = tm("sp-fox-tail", { color: "#ffffff", roughness: 0.32, clearcoat: 0.5, clearcoatRoughness: 0.2, envMapIntensity: 0.55 }, { phys: true });
  const mFoxBase = tm("sp-fox-base", { color: "#b8372f", roughness: 0.3 }, { rep: [6, 1] }), mBib = tm("sp-fox-bib", { color: "#c8402f", transparent: true, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.5 });
  const fox = (x, flip) => { const g = new THREE.Group(); g.position.set(x, 0.3, 0.72); g.rotation.y = flip * 0.32; g.scale.set(flip * 1.15, 1.15, 1.15); altar.add(g);
    const S = (r, px, py, pz, sx = 1, sy = 1, sz = 1, mat = mFox) => { const m = mk(new THREE.SphereGeometry(r, 24, 18), mat, px, py, pz, { cast: true }, g); m.scale.set(sx, sy, sz); return m; };
    mk(cyl(0.25, 0.27, 0.15, 6), [mFoxBase, M.red, M.red], 0, 0.075, 0, { cast: true }, g);
    for (const y of [0.004, 0.15]) mk(cyl(0.272, 0.272, 0.018, 6), M.gold, 0, y, 0, {}, g);
    S(0.13, 0, 0.33, -0.03, 0.85, 1.25, 1, mFoxPat).rotation.x = -0.25;    // 身体
    S(0.095, 0, 0.42, 0.06, 1, 1.1, 0.9);                                    // 胸口
    for (const k of [-1, 1]) { S(0.1, k * 0.075, 0.25, -0.07, 0.8, 1, 1.15, mFoxPat).rotation.y = k * 1.2;  // 后腿
      const leg = mk(new THREE.CapsuleGeometry(0.027, 0.17, 6, 12), mFox, k * 0.048, 0.25, 0.085, { cast: true }, g); leg.rotation.x = -0.12;
      S(0.034, k * 0.048, 0.168, 0.11, 1, 0.6, 1.35); S(0.034, k * 0.1, 0.168, 0.02, 1, 0.6, 1.3);
      for (let c = -1; c <= 1; c++) mk(new THREE.ConeGeometry(0.006, 0.02, 6), M.gold, k * 0.048 + c * 0.014, 0.162, 0.152, { rx: Math.PI / 2 }, g); }
    const neck = mk(cyl(0.055, 0.07, 0.15, 16), mFox, 0, 0.53, 0.05, {}, g); neck.rotation.x = 0.25;
    mk(new THREE.TorusGeometry(0.066, 0.012, 8, 24), M.gold, 0, 0.5, 0.045, { rx: Math.PI / 2 - 0.25 }, g); // 金项圈
    const bib = mk(new THREE.CylinderGeometry(0.085, 0.1, 0.1, 20, 1, true, -0.9, 1.8), mBib, 0, 0.455, 0.045, { recv: false }, g); bib.rotation.x = -0.2;
    const head = new THREE.Group(); head.position.set(0, 0.64, 0.08); g.add(head);
    const hs = (r, px, py, pz, sx, sy, sz, mat = mFox) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 22, 16), mat); m.position.set(px, py, pz); m.scale.set(sx, sy, sz); m.castShadow = true; head.add(m); return m; };
    hs(0.075, 0, 0, 0, 1, 0.92, 1.05);
    const muz = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.12, 18), mFox); muz.rotation.x = Math.PI / 2; muz.position.set(0, -0.022, 0.1); muz.scale.set(1, 1, 0.75); head.add(muz);
    hs(0.012, 0, -0.012, 0.16, 1, 0.8, 1, M.black);                            // 鼻头
    hs(0.022, 0, -0.048, 0.14, 1, 1, 1, M.gold);                               // 口衔宝珠
    for (const k of [-1, 1]) { hs(0.011, k * 0.033, 0.018, 0.058, 1, 0.7, 0.6, M.gold); // 金色眼睛
      const ln = new THREE.Mesh(box(0.035, 0.005, 0.006), M.red); ln.position.set(k * 0.036, 0.03, 0.058); ln.rotation.z = k * 0.35; head.add(ln);
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.095, 12), mFox); ear.position.set(k * 0.042, 0.085, -0.012); ear.rotation.z = -k * 0.22; head.add(ear);
      const inner = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.065, 3), M.red); inner.position.set(k * 0.042, 0.08, 0.005); inner.rotation.set(-0.15, 0, -k * 0.22); head.add(inner); }
    // 尾巴：沿曲线一串由粗到细的球连成，尾尖金色火焰
    const tc = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.22, -0.14), new THREE.Vector3(0.03, 0.36, -0.26), new THREE.Vector3(0.02, 0.56, -0.25), new THREE.Vector3(-0.02, 0.68, -0.14), new THREE.Vector3(0, 0.66, -0.05)]);
    for (let i = 0; i <= 14; i++) { const t = i / 14, p = tc.getPoint(t); S(0.075 - t * 0.04, p.x, p.y, p.z, 1, 1, 1, mTail); }
    const tip = tc.getPoint(1); mk(new THREE.ConeGeometry(0.035, 0.11, 10), M.gold, tip.x, tip.y + 0.06, tip.z + 0.02, { rx: 0.4 }, g);
    return g; };
  const foxes = [fox(-2.5, 1), fox(2.5, -1)];

  // ---------- 注连绳 + 纸垂 ----------
  { const pts = []; for (let i = 0; i <= 24; i++) { const t = i / 24; pts.push(new THREE.Vector3(-3.0 + t * 6, 3.3 - Math.sin(t * Math.PI) * 0.35, -2.6)); }
    mk(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, 0.09, 10), M.rope, 0, 0, 0);
    for (let i = 1; i < 6; i++) { const t = i / 6, x = -3.0 + t * 6, y = 3.3 - Math.sin(t * Math.PI) * 0.35 - 0.1; const g = new THREE.Group(); g.position.set(x, y, -2.6); root.add(g);
      for (let j = 0; j < 4; j++) mk(box(0.14, 0.1, 0.005), M.paper, (j % 2 ? 0.04 : -0.04), -j * 0.1, 0, { rz: j % 2 ? 0.25 : -0.25 }, g); } }

  // ---------- 提灯：两排红白 ----------
  const lamps = [];
  for (const k of [-1, 1]) for (let i = 0; i < 5; i++) {
    const z = -3.0 + i * 1.55, g = new THREE.Group(); g.position.set(k * 2.6, 3.0, z); root.add(g);
    mk(cyl(0.006, 0.006, 0.5), M.black, 0, 0.3, 0, {}, g);
    const body = mk(new THREE.SphereGeometry(0.2, 24, 16), (i + (k > 0 ? 1 : 0)) % 2 ? M.lampW : M.lampR, 0, 0, 0, { recv: false }, g); body.scale.set(1, 1.35, 1); body.rotation.y = -k * Math.PI / 2; // 家纹朝走道
    mk(cyl(0.13, 0.13, 0.05), M.black, 0, 0.27, 0, {}, g); mk(cyl(0.13, 0.13, 0.05), M.black, 0, -0.27, 0, {}, g);
    lamps.push(g);
  }
  // 地灯笼：六角青铜灯笼（莲花底座、立柱、镂空樱花灯窗透暖光、上翘铜屋顶、檐角小铃；贴图裁自参考图）
  const mBz = tm("sp-lan-col", { color: "#8a7a5a", roughness: 0.55, metalness: 0.55 }, { rep: [6, 1] }), mBzBase = tm("sp-lan-base", { color: "#7a6a4a", roughness: 0.55, metalness: 0.5 }, { rep: [3, 1] });
  const mBzRoof = tm("sp-lan-roof", { color: "#6f7a5e", roughness: 0.6, metalness: 0.45, side: THREE.DoubleSide }, { rep: [3, 1] }), mWin = tm("sp-lan-win", { color: "#ffffff", emissive: "#ffb060", emissiveIntensity: 1.2, roughness: 0.7, side: THREE.DoubleSide }, { emis: true, rep: [6, 1] });
  const bronze = std({ color: "#5e5236", roughness: 0.5, metalness: 0.6 });
  for (const k of [-1, 1]) { const g = new THREE.Group(); g.position.set(k * 3.0, 0, -1.9); root.add(g);
    mk(cyl(0.28, 0.32, 0.06, 6), bronze, 0, 0.03, 0, {}, g); mk(cyl(0.22, 0.29, 0.14, 6), [mBzBase, bronze, bronze], 0, 0.13, 0, { cast: true }, g);
    mk(cyl(0.16, 0.2, 0.1, 6), bronze, 0, 0.25, 0, {}, g);
    mk(cyl(0.065, 0.08, 0.72, 6), [mBz, bronze, bronze], 0, 0.66, 0, { cast: true }, g);
    mk(cyl(0.1, 0.07, 0.06, 6), bronze, 0, 1.04, 0, {}, g); mk(cyl(0.24, 0.2, 0.05, 6), bronze, 0, 1.09, 0, {}, g);
    mk(cyl(0.155, 0.155, 0.3, 6, 1, true), mWin, 0, 1.27, 0, { recv: false }, g);
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + Math.PI / 6; mk(box(0.022, 0.32, 0.022), bronze, Math.sin(a) * 0.155, 1.27, Math.cos(a) * 0.155, {}, g); }
    mk(cyl(0.34, 0.3, 0.035, 6), bronze, 0, 1.44, 0, {}, g);
    mk(new THREE.ConeGeometry(0.33, 0.22, 6, 1, true), mBzRoof, 0, 1.56, 0, { cast: true }, g);
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; const cx = Math.sin(a) * 0.33, cz = Math.cos(a) * 0.33;
      mk(new THREE.ConeGeometry(0.02, 0.06, 6), bronze, cx * 1.03, 1.47, cz * 1.03, { rx: Math.PI }, g); mk(new THREE.SphereGeometry(0.018, 8, 6), bronze, cx, 1.4, cz, {}, g); }
    mk(new THREE.SphereGeometry(0.06, 14, 10), bronze, 0, 1.72, 0, {}, g); mk(new THREE.ConeGeometry(0.03, 0.08, 10), bronze, 0, 1.8, 0, {}, g);
    blockers.push(g); }

  // ---------- 太鼓、赛钱箱 ----------
  const taiko = new THREE.Group(); taiko.position.set(-2.4, 0, 2.6); taiko.rotation.y = 0.5; root.add(taiko);
  for (const k of [-1, 1]) mk(box(0.06, 0.9, 0.06), M.red, k * 0.38, 0.45, 0, {}, taiko);
  mk(box(0.82, 0.06, 0.08), M.red, 0, 0.2, 0, {}, taiko);
  const drum = mk(cyl(0.34, 0.34, 0.44, 24), M.redD, 0, 0.88, 0, { rz: Math.PI / 2, cast: true }, taiko);
  const mDrum = tm("si-drum", { color: "#f2e6c8", roughness: 0.75 });
  for (const k of [-1, 1]) { const cap = mk(new THREE.CircleGeometry(0.335, 40), mDrum, k * 0.223, 0.88, 0, {}, taiko); cap.rotation.y = k * Math.PI / 2; }
  { const stud = new THREE.InstancedMesh(new THREE.SphereGeometry(0.012, 8, 6), M.gold, 56), o = new THREE.Object3D(); let n = 0;
    for (const k of [-1, 1]) for (let i = 0; i < 28; i++) { const a = i / 28 * Math.PI * 2; o.position.set(k * 0.205, 0.88 + Math.sin(a) * 0.342, Math.cos(a) * 0.342); o.updateMatrix(); stud.setMatrixAt(n++, o.matrix); }
    taiko.add(stud); }
  blockers.push(taiko);
  const box2 = new THREE.Group(); box2.position.set(0, 0, -1.3); root.add(box2);
  mk(box(1.0, 0.45, 0.5), M.woodD, 0, 0.225, 0, { cast: true }, box2); for (let i = -4; i <= 4; i++) mk(box(0.04, 0.03, 0.52), M.wood, i * 0.1, 0.46, 0, {}, box2);
  const mBox = tm("si-box", { color: "#5a3a26", roughness: 0.55 });
  mk(new THREE.PlaneGeometry(1.0, 0.44), mBox, 0, 0.225, 0.252, {}, box2); mk(new THREE.PlaneGeometry(1.0, 0.44), mBox, 0, 0.225, -0.252, { ry: Math.PI }, box2);
  // 铃（挂在赛钱箱上方）
  const bell = new THREE.Group(); bell.position.set(0, 3.55, -1.1); root.add(bell);
  mk(new THREE.SphereGeometry(0.14, 16, 12), M.gold, 0, -0.15, 0, {}, bell);
  mk(cyl(0.025, 0.025, 0.7), std({ color: "#e45a4f" }), 0, -0.62, 0, {}, bell); // 铃绳短一点，别挡住神镜

  // ---------- 狐火（蓝色小火苗）+ 樱花瓣 ----------
  const radial = (() => { const c = document.createElement("canvas"); c.width = c.height = 64; const g = c.getContext("2d"); const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.3, "rgba(170,220,255,.7)"); gr.addColorStop(1, "rgba(80,140,255,0)"); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  const wisps = [];
  for (let i = 0; i < 9; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: radial, color: "#8fd0ff", blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
    s.userData = { x: (Math.random() - 0.5) * 5.5, z: -3.5 + Math.random() * 6, y: 1.2 + Math.random() * 1.6, ph: Math.random() * 6.28, sp: 0.4 + Math.random() * 0.5 }; s.scale.setScalar(0.32); root.add(s); wisps.push(s); }
  const PN = mobile ? 60 : 120, pp = new Float32Array(PN * 3), seeds = [];
  for (let i = 0; i < PN; i++) { seeds.push([Math.random(), Math.random(), Math.random()]); }
  const pgeo = new THREE.BufferGeometry(); pgeo.setAttribute("position", new THREE.BufferAttribute(pp, 3));
  const petalTex = (() => { const c = document.createElement("canvas"); c.width = c.height = 32; const g = c.getContext("2d"); g.fillStyle = "#ffc4d4"; g.beginPath(); g.ellipse(16, 16, 9, 6, 0.6, 0, 7); g.fill(); return new THREE.CanvasTexture(c); })();
  const petals = new THREE.Points(pgeo, new THREE.PointsMaterial({ size: 0.07, map: petalTex, transparent: true, depthWrite: false, alphaTest: 0.1 })); petals.frustumCulled = false; root.add(petals);

  // ---------- 两盏暖光（只在这个区亮，平时强度 0，不重新编译材质）----------
  const warm1 = new THREE.PointLight("#ffb46a", 0, 9, 1.6); warm1.position.set(0, 3.0, -2.2); scene.add(warm1);
  const warm2 = new THREE.PointLight("#ff9a6a", 0, 8, 1.6); warm2.position.set(0, 2.6, 2.6); scene.add(warm2);
  warm1.position.add(new THREE.Vector3(C.x, 0, C.z)); warm2.position.add(new THREE.Vector3(C.x, 0, C.z));

  // ---------- 贴图：第一次进来才加载 ----------
  let texLoaded = false;
  function loadTex() {
    if (texLoaded) return; texLoaded = true;
    foxes.forEach((g) => swapToGlb(THREE, g, "xuebao-3d/props/fox-tripo.glb?v=1")); // Tripo 精模（失败保留程序化）
    const L = new THREE.TextureLoader();
    const set = (mat, name, rep) => L.load(`${A}si-${name}.webp?v=1`, (t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso; if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); } mat.map = t; mat.color.set("#ffffff"); mat.needsUpdate = true; });
    for (const t of TXS) L.load(`${A}${t.name}.webp?v=2`, (tx) => { tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = maxAniso;
      if (t.rep) { tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.repeat.set(...t.rep); } t.m.map = tx; t.m.color.set("#ffffff"); if (t.emis) t.m.emissiveMap = tx; t.m.needsUpdate = true; });
    set(M.floor, "wood", [3, 4]); set(M.ceil, "ceiling", [8, 10]); set(M.fus, "fusuma"); set(M.side, "side"); set(M.scrollA, "scroll-fox"); set(M.scrollB, "scroll-sakura"); set(M.noren, "noren");
  }

  // ---------- 能走的地方 ----------
  const W2 = (lx, lz) => [C.x + lx, C.z + lz];
  function walk(map) {
    map.rect(C.x - HW + 0.35, C.x + HW - 0.35, C.z - HD + 0.4, C.z + HD - 0.25, 1);
    map.rect(C.x - 0.6, C.x + 0.6, C.z + HD - 0.3, C.z + HD + 0.25, 1); // 门口
    map.rect(C.x - 3.3, C.x + 3.3, C.z - HD, C.z - 2.5, 0); // 神坛
    for (const k of [-1, 1]) for (const z of pillarZ) map.circle(...W2(k * 3.35, z), 0.38);
    for (const k of [-1, 1]) map.circle(...W2(k * 3.0, -1.9), 0.4);
    map.circle(...W2(-2.4, 2.6), 0.6); map.rect(C.x - 0.75, C.x + 0.75, C.z - 1.75, C.z - 0.85, 0);
  }
  const at = (lx, ly, lz) => [C.x + lx, ly, C.z + lz];
  const sp = (lx, lz) => ({ x: C.x + lx, z: C.z + lz });
  let pray = 0, drumHit = 0, bellV = 0, bellA = 0;
  const spots = [
    { id: "si-pray", name: "神坛", icon: "⛩️", verb: "参拜", at: at(0, 2.6, -2.4), spot: sp(0, -0.45), face: Math.PI, pick: [mirror], clip: "wow", dur: 3.2, inner: true,
      lines: ["（摇铃、拍手两下）……希望我们一直在一起。", "神镜里好像有光在动。", "狐狸大人，请保佑我们～", "愿每年的樱花都和你一起看。"], start() { pray = 1; bellV += 4; } },
    { id: "si-taiko", name: "太鼓", icon: "🥁", verb: "敲太鼓", at: at(-2.4, 1.6, 2.6), spot: sp(-1.75, 2.15), face: Math.atan2(-0.65, 0.45), pick: [drum], clip: "wave", dur: 1.8, inner: true,
      lines: ["咚——咚咚！", "好响！狐火都跳起来了。"], start() { drumHit = 1; } },
  ];
  const doorIn = { x: C.x, z: C.z + HD - 0.9, yaw: Math.PI }; // 进来时站的位置（面朝神坛）
  const atDoor = (p) => p.z > C.z + HD - 0.35 && Math.abs(p.x - C.x) < 0.9;
  const inside = (p) => Math.abs(p.x - C.x) < HW + 0.5 && Math.abs(p.z - C.z) < HD + 0.6;
  const bound = { x0: C.x - HW + 0.25, x1: C.x + HW - 0.25, y0: 0.25, y1: HH - 0.25, z0: C.z - HD + 0.25, z1: C.z + HD - 0.15 };
  const flat = { x0: C.x - HW - 0.6, x1: C.x + HW + 0.6, z0: C.z - HD - 0.6, z1: C.z + HD + 0.8, y: 0 };

  function update(dt, t, on) {
    warm1.intensity = on ? 6.5 + Math.sin(t * 7) * 0.25 : 0; warm2.intensity = on ? 4.0 : 0;
    if (!on) return;
    pray = Math.max(0, pray - dt * 0.4); drumHit = Math.max(0, drumHit - dt * 1.6);
    wisps.forEach((s, i) => { const u = s.userData, boost = 1 + pray * 1.5 + drumHit * 0.8;
      s.position.set(u.x + Math.sin(t * u.sp + u.ph) * 0.35, u.y + Math.sin(t * u.sp * 1.7 + u.ph) * 0.2 + drumHit * 0.3, u.z + Math.cos(t * u.sp + u.ph) * 0.3);
      s.scale.setScalar((0.26 + Math.sin(t * 3 + i) * 0.04) * boost); s.material.opacity = 0.75; });
    for (let i = 0; i < PN; i++) { const [a, b, c] = seeds[i]; const f = (t * (0.02 + a * 0.02) + b) % 1; pp[i * 3] = (c - 0.5) * 7 + Math.sin(t * 0.6 + a * 9) * 0.3; pp[i * 3 + 1] = HH - 0.2 - f * (HH - 0.2); pp[i * 3 + 2] = (a - 0.5) * 9 + Math.cos(t * 0.5 + c * 7) * 0.3; }
    pgeo.attributes.position.needsUpdate = true;
    flames.forEach((f, i) => { f.scale.set(1 + Math.sin(t * 13 + i) * 0.15, 1.8 + Math.sin(t * 11 + i * 2) * 0.3, 1); });
    lamps.forEach((g, i) => { g.rotation.z = Math.sin(t * 0.8 + i) * 0.03; });
    noren.rotation.x = Math.sin(t * 1.3) * 0.03;
    bellV += (-bellA * 30 - bellV * 3) * dt; bellA += bellV * dt; bell.rotation.z = bellA * 0.25;
    taiko.position.y = drumHit * 0.02 * Math.sin(t * 60);
    M.mirror.emissiveIntensity = 0.06 + pray * 0.9;
  }
  return { root, spots, walk, update, loadTex, doorIn, atDoor, inside, bound, flat, blockers, lights: [warm1, warm2] };
}
