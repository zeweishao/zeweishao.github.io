/* 樱花神社 · 本殿内部（独立场景，分区 "shrine"）
 * 参考和风奇幻游戏里的神龛殿：朱红柱、金箔襖绘、格天井、三层神坛（宫形、神镜、御币、榊）、注连绳、
 * 两排红白提灯、太鼓、赛钱箱、狐火和飘落的樱花。
 * 放在花园外面（世界坐标 x≈20, z≈-12）的一块平地上，里面比外面看起来大；从拜殿门口淡出进来，从这里的门口淡出回去。
 * 贴图（Seedream 5.5 画的 xuebao-assets/si-*.webp）第一次进来才加载。
 */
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
    lampR: std({ color: "#ffb090", emissive: "#ff5a3a", emissiveIntensity: 0.9, roughness: 0.8 }), lampW: std({ color: "#fff4e0", emissive: "#ffcf8a", emissiveIntensity: 0.9, roughness: 0.8 }),
    flame: new THREE.MeshBasicMaterial({ color: "#ffd27a" }), mirror: std({ color: "#f0d9a0", metalness: 1, roughness: 0.15, emissive: "#6b4a18", emissiveIntensity: 0.25 }),
  };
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
  [[6.0, 2.2, 0], [4.4, 1.6, -0.25], [2.8, 1.0, -0.45]].forEach(([w, d, dz], i) => {
    const y = 0.15 + i * 0.3; const t = mk(box(w, 0.3, d), i === 2 ? M.black : M.woodD, 0, y, dz, { cast: true }, altar);
    mk(box(w + 0.02, 0.04, d + 0.02), M.gold, 0, y + 0.15, dz, {}, altar); if (i === 0) blockers.push(t);
  });
  // 台阶
  for (let i = 0; i < 2; i++) mk(box(1.2, 0.15, 0.3), M.woodD, 0, 0.075 + i * 0.15, 1.25 - i * 0.25, {}, altar);
  const topY = 0.15 + 2 * 0.3 + 0.15;
  // 宫形（小神殿柜）
  { const g = new THREE.Group(); g.position.set(0, topY, -0.55); altar.add(g);
    mk(box(1.1, 0.75, 0.6), M.black, 0, 0.375, 0, { cast: true }, g); mk(box(0.9, 0.62, 0.02), M.gold, 0, 0.36, 0.31, {}, g);
    for (const k of [-1, 1]) mk(box(0.43, 0.58, 0.025), M.red, k * 0.22, 0.36, 0.33, {}, g);
    mk(box(0.04, 0.58, 0.03), M.gold, 0, 0.36, 0.345, {}, g);
    for (const k of [-1, 1]) mk(box(1.4, 0.05, 0.62), M.black, 0, 0.92, k * 0.2, { rx: k * 0.55 }, g);
    mk(box(1.5, 0.06, 0.08), M.gold, 0, 1.06, 0, {}, g); for (const k of [-1, 1]) mk(box(0.05, 0.32, 0.05), M.gold, k * 0.6, 1.15, 0, { rz: k * 0.4 }, g); }
  // 神镜
  const mirrorG = new THREE.Group(); mirrorG.position.set(0, topY + 0.05, 0.05); altar.add(mirrorG);
  mk(cyl(0.05, 0.08, 0.3), M.gold, 0, 0.15, 0, {}, mirrorG);
  const mirror = mk(cyl(0.28, 0.28, 0.04, 40), M.mirror, 0, 0.6, 0, { rx: Math.PI / 2 }, mirrorG);
  mk(new THREE.TorusGeometry(0.29, 0.025, 8, 40), M.gold, 0, 0.6, 0, {}, mirrorG);
  for (const k of [-1, 1]) { const f = new THREE.Group(); f.position.set(k * 0.34, 0.6, 0); mirrorG.add(f); for (let i = 0; i < 5; i++) mk(box(0.06, 0.04, 0.02), M.gold, 0, 0, 0, {}, f).position.set(Math.cos(i * 0.6 - 1.2) * 0.12 * k, Math.sin(i * 0.6 - 1.2) * 0.12, 0); }
  // 御币
  const gohei = (x, z) => { const g = new THREE.Group(); g.position.set(x, topY - 0.3, z); altar.add(g); mk(cyl(0.015, 0.015, 1.1), M.wood, 0, 0.55, 0, {}, g);
    for (const k of [-1, 1]) for (let i = 0; i < 4; i++) mk(box(0.12, 0.09, 0.005), M.paper, k * (0.06 + (i % 2) * 0.04), 1.0 - i * 0.1, 0, { rz: k * (i % 2 ? -0.3 : 0.3) }, g); return g; };
  const goheis = [gohei(-0.85, -0.2), gohei(0.85, -0.2)];
  // 榊
  for (const k of [-1, 1]) { const g = new THREE.Group(); g.position.set(k * 1.45, topY - 0.3, -0.1); altar.add(g); mk(cyl(0.07, 0.06, 0.22), M.white, 0, 0.11, 0, {}, g);
    for (let i = 0; i < 9; i++) { const l = mk(new THREE.SphereGeometry(0.06, 8, 6), M.leaf, Math.sin(i * 2.1) * 0.1, 0.3 + i * 0.045, Math.cos(i * 1.7) * 0.06, {}, g); l.scale.set(1, 0.5, 1.7); } }
  // 三方（供品）
  for (const k of [-1, 1]) { const g = new THREE.Group(); g.position.set(k * 0.5, topY - 0.3, 0.35); altar.add(g); mk(box(0.26, 0.14, 0.26), M.white, 0, 0.07, 0, {}, g); mk(box(0.3, 0.03, 0.3), M.white, 0, 0.15, 0, {}, g);
    mk(new THREE.SphereGeometry(0.08, 12, 8), M.white, 0, 0.2, 0, {}, g).scale.set(1, 0.8, 1); }
  // 蜡烛
  const flames = [];
  for (const x of [-2.4, -1.9, 1.9, 2.4]) { const g = new THREE.Group(); g.position.set(x, 0.3 + 0.15, 0.6); altar.add(g); mk(cyl(0.03, 0.04, 0.5), M.gold, 0, 0.25, 0, {}, g); mk(cyl(0.025, 0.025, 0.16), M.white, 0, 0.58, 0, {}, g);
    const f = mk(new THREE.SphereGeometry(0.025, 8, 6), M.flame, 0, 0.7, 0, { recv: false }, g); f.scale.set(1, 1.8, 1); flames.push(f); }
  // 石狐
  const fox = (x, flip) => { const g = new THREE.Group(); g.position.set(x, 0.3, 0.75); g.rotation.y = flip * 0.35; altar.add(g);
    mk(box(0.42, 0.12, 0.42), M.woodD, 0, 0.06, 0, {}, g); const body = mk(new THREE.SphereGeometry(0.17, 16, 12), M.white, 0, 0.3, 0, { cast: true }, g); body.scale.set(0.8, 1.3, 0.9);
    const head = mk(new THREE.SphereGeometry(0.11, 14, 10), M.white, 0, 0.6, 0.05, { cast: true }, g); head.scale.set(1, 0.9, 1.2);
    mk(new THREE.ConeGeometry(0.05, 0.1, 10), M.white, 0, 0.58, 0.18, { rx: Math.PI / 2 }, g);
    for (const k of [-1, 1]) mk(new THREE.ConeGeometry(0.04, 0.12, 8), M.white, k * 0.06, 0.72, 0.03, { rz: -k * 0.2 }, g);
    mk(box(0.2, 0.05, 0.08), M.red, 0, 0.46, 0.12, {}, g); // 红围兜
    const tail = mk(new THREE.SphereGeometry(0.1, 12, 8), M.white, flip * -0.12, 0.38, -0.15, {}, g); tail.scale.set(0.7, 1.8, 0.7); tail.rotation.z = flip * 0.6;
    return g; };
  fox(-2.55, 1); fox(2.55, -1);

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
    const body = mk(new THREE.SphereGeometry(0.2, 16, 12), (i + (k > 0 ? 1 : 0)) % 2 ? M.lampW : M.lampR, 0, 0, 0, { recv: false }, g); body.scale.set(1, 1.35, 1);
    mk(cyl(0.13, 0.13, 0.05), M.black, 0, 0.27, 0, {}, g); mk(cyl(0.13, 0.13, 0.05), M.black, 0, -0.27, 0, {}, g);
    lamps.push(g);
  }
  // 地灯笼（神坛两边）
  for (const k of [-1, 1]) { const g = new THREE.Group(); g.position.set(k * 3.0, 0, -1.9); root.add(g);
    mk(cyl(0.18, 0.22, 0.12), M.black, 0, 0.06, 0, {}, g); mk(cyl(0.05, 0.05, 0.9), M.black, 0, 0.55, 0, {}, g);
    mk(box(0.36, 0.4, 0.36), M.lampW, 0, 1.2, 0, { recv: false }, g); mk(new THREE.ConeGeometry(0.32, 0.22, 4), M.black, 0, 1.52, 0, { ry: Math.PI / 4 }, g); blockers.push(g); }

  // ---------- 太鼓、赛钱箱 ----------
  const taiko = new THREE.Group(); taiko.position.set(-2.4, 0, 2.6); taiko.rotation.y = 0.5; root.add(taiko);
  for (const k of [-1, 1]) mk(box(0.06, 0.9, 0.06), M.red, k * 0.38, 0.45, 0, {}, taiko);
  mk(box(0.82, 0.06, 0.08), M.red, 0, 0.2, 0, {}, taiko);
  const drum = mk(cyl(0.34, 0.34, 0.44, 24), M.redD, 0, 0.88, 0, { rz: Math.PI / 2, cast: true }, taiko);
  for (const k of [-1, 1]) mk(cyl(0.33, 0.33, 0.02, 24), M.white, k * 0.23, 0.88, 0, { rz: Math.PI / 2 }, taiko);
  blockers.push(taiko);
  const box2 = new THREE.Group(); box2.position.set(0, 0, -1.3); root.add(box2);
  mk(box(1.0, 0.45, 0.5), M.woodD, 0, 0.225, 0, { cast: true }, box2); for (let i = -4; i <= 4; i++) mk(box(0.04, 0.03, 0.52), M.wood, i * 0.1, 0.46, 0, {}, box2);
  mk(box(0.3, 0.12, 0.01), M.gold, 0, 0.25, 0.255, {}, box2);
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
    const L = new THREE.TextureLoader();
    const set = (mat, name, rep) => L.load(`${A}si-${name}.webp?v=1`, (t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso; if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); } mat.map = t; mat.color.set("#ffffff"); mat.needsUpdate = true; });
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
    M.mirror.emissiveIntensity = 0.25 + pray * 1.2;
  }
  return { root, spots, walk, update, loadTex, doorIn, atDoor, inside, bound, flat, blockers, lights: [warm1, warm2] };
}
