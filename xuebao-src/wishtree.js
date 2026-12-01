/* 樱花许愿树：花园正北小山上的老枝垂樱，整个院子的视觉中心。
 * 盘曲的老树干分出八根大枝、层层分叉；枝头是蓬松的花团（中心深粉、外圈近白），外圈枝头还垂下一条条“枝垂”花串；
 * 树下一圈石砌花台和苔藓，树干系注连绳；枝间挂几盏纸灯笼，夜里亮起来，花也跟着微微发光。
 * 愿望牌：两个人自己写的愿望挂成彩色纸牌（樱粉/朱红/金箔/素白），以前抽的签仍是木头绘马；点哪块读哪块。
 * 花瓣一片片转着落下来，落在地上铺成一圈粉色。
 */
export function buildWishTree(THREE, scene, { heightAt, mobile, x = 1.42, z = -16.83, K = 1.55 }) {
  const root = new THREE.Group(); root.name = "樱花许愿树";
  const y0 = heightAt(x, z); root.position.set(x, y0, z); scene.add(root);
  const T = new THREE.Group(); T.scale.setScalar(K); root.add(T); // 树本身按 K 放大；落花、地面在 root 上按米算
  let seed = 31; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647), R = (a, b) => a + rnd() * (b - a);
  const V = (a, b, c) => new THREE.Vector3(a, b, c);
  const dummy = new THREE.Object3D(), col = new THREE.Color();

  // ---------- 树干和枝条：一条条弯管，越往外越细 ----------
  const barkTex = (() => {
    const c = document.createElement("canvas"); c.width = 64; c.height = 256; const g = c.getContext("2d");
    g.fillStyle = "#6f4c40"; g.fillRect(0, 0, 64, 256);
    for (let i = 0; i < 34; i++) { g.fillStyle = `rgba(${36 + rnd() * 30},${22 + rnd() * 20},${20 + rnd() * 14},${0.35 + rnd() * 0.4})`; g.fillRect(rnd() * 64, rnd() * 256, 2 + rnd() * 5, 18 + rnd() * 60); }
    for (let i = 0; i < 16; i++) { g.fillStyle = "rgba(170,140,120,.28)"; g.fillRect(0, rnd() * 256, 64, 1.5); } // 樱花树皮上的横纹
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const bark = new THREE.MeshStandardMaterial({ color: "#ffffff", map: barkTex, roughness: 0.92 });
  const tips = []; // { p, d, depth, outer }
  function limb(pts, r0, r1, tip) {
    const curve = new THREE.CatmullRomCurve3(pts);
    const seg = 14, ring = 8, geo = new THREE.TubeGeometry(curve, seg, 1, ring, false), p = geo.attributes.position, n = geo.attributes.normal;
    for (let i = 0; i <= seg; i++) { const k = i / seg, r = r0 + (r1 - r0) * Math.pow(k, 0.75), c = curve.getPointAt(k); for (let j = 0; j <= ring; j++) { const id = i * (ring + 1) + j; p.setXYZ(id, c.x + n.getX(id) * r, c.y + n.getY(id) * r, c.z + n.getZ(id) * r); } }
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, bark); m.castShadow = m.receiveShadow = true; T.add(m);
    if (tip) tips.push({ p: pts[pts.length - 1].clone(), d: curve.getTangentAt(1), ...tip });
    return curve;
  }
  // 主干：根部外扩，往上扭一下再分叉
  limb([V(0, -0.05, 0), V(0.08, 0.45, 0.03), V(-0.08, 0.95, -0.05), V(0.05, 1.35, 0.02), V(0, 1.6, 0)], 0.3, 0.17);
  for (let i = 0; i < 6; i++) { const a = i * 1.05 + 0.3; limb([V(Math.cos(a) * 0.14, 0.3, Math.sin(a) * 0.14), V(Math.cos(a) * 0.36, 0.07, Math.sin(a) * 0.36), V(Math.cos(a) * 0.58, -0.03, Math.sin(a) * 0.58)], 0.11, 0.03); } // 板根
  // 大枝：八根往四周斜伸，每根再分两三级小枝；外圈的枝头会垂下花串
  function branch(from, dir, len, r0, depth) {
    const end = from.clone().addScaledVector(dir, len), mid = from.clone().lerp(end, 0.5).add(V(R(-0.12, 0.12), R(0.04, 0.2), R(-0.12, 0.12)));
    limb([from, mid, end], r0, r0 * 0.55, depth === 0 ? { depth: 2, outer: Math.hypot(end.x, end.z) > 1.1 } : null);
    if (depth === 0) return;
    const n = depth === 2 ? 3 : 2;
    for (let k = 0; k < n; k++) {
      const s = from.clone().lerp(end, R(0.55, 0.9)), d2 = dir.clone().add(V(R(-0.6, 0.6), R(-0.05, 0.45), R(-0.6, 0.6))).normalize();
      branch(s, d2, len * R(0.5, 0.68), r0 * 0.5, depth - 1);
    }
    tips.push({ p: end.clone(), d: dir.clone(), depth: 3 - depth, outer: Math.hypot(end.x, end.z) > 1.1 });
  }
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + R(-0.2, 0.2), up = i % 2 ? R(0.55, 0.8) : R(0.25, 0.45);
    const dir = V(Math.cos(a), up, Math.sin(a)).normalize();
    branch(V(R(-0.05, 0.05), 1.45 + (i % 3) * 0.06, R(-0.05, 0.05)), dir, R(1.0, 1.35), 0.12, 2);
  }

  // ---------- 花：画布画一小撮五瓣樱花，贴在交叉面片上 ----------
  const blossomTex = (() => {
    const c = document.createElement("canvas"); c.width = c.height = 256; const g = c.getContext("2d");
    const flower = (cx, cy, r, rot, light) => {
      for (let i = 0; i < 5; i++) {
        const a = rot + (i / 5) * Math.PI * 2; g.save(); g.translate(cx, cy); g.rotate(a);
        const gr = g.createLinearGradient(0, 0, 0, -r); gr.addColorStop(0, light ? "#fbd3de" : "#f2a2b8"); gr.addColorStop(1, light ? "#fff6f8" : "#fbdbe4");
        g.fillStyle = gr; g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(-r * 0.55, -r * 0.3, -r * 0.5, -r * 0.95, -r * 0.12, -r); g.lineTo(0, -r * 0.86); g.lineTo(r * 0.12, -r); g.bezierCurveTo(r * 0.5, -r * 0.95, r * 0.55, -r * 0.3, 0, 0); g.fill(); g.restore();
      }
      g.fillStyle = "#e0587a"; g.beginPath(); g.arc(cx, cy, r * 0.16, 0, 7); g.fill();
      g.fillStyle = "#ffe08a"; for (let i = 0; i < 6; i++) { const a = i * 1.05; g.beginPath(); g.arc(cx + Math.cos(a) * r * 0.24, cy + Math.sin(a) * r * 0.24, r * 0.045, 0, 7); g.fill(); }
    };
    for (let i = 0; i < 30; i++) { const a = rnd() * 6.28, d = Math.sqrt(rnd()) * 92; flower(128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 20 + rnd() * 14, rnd() * 6, rnd() < 0.5); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const bloomMat = new THREE.MeshStandardMaterial({ map: blossomTex, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.85, emissive: "#f4b6c8", emissiveIntensity: 0.12 });
  const cross = (() => { // 两片交叉的面片 = 一个花簇
    const a = new THREE.PlaneGeometry(1, 1), b = new THREE.PlaneGeometry(1, 1).rotateY(Math.PI / 2), g = new THREE.BufferGeometry();
    const pa = a.attributes.position.array, pb = b.attributes.position.array, ua = a.attributes.uv.array, ub = b.attributes.uv.array, na = a.attributes.normal.array, nb = b.attributes.normal.array;
    g.setAttribute("position", new THREE.Float32BufferAttribute([...pa, ...pb], 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute([...ua, ...ub], 2));
    g.setAttribute("normal", new THREE.Float32BufferAttribute([...na, ...nb].map((v, i) => (i % 3 === 1 ? 1 : v * 0.3)), 3)); // 法线朝上偏，树冠受光更均匀
    const ia = a.index.array, ib = [...b.index.array].map((v) => v + 4); g.setIndex([...ia, ...ib]); return g;
  })();
  // 树冠：围着每个枝头一团，外圈和上面颜色淡、里面和下面深
  const clusters = tips.map((t) => ({ c: t.p.clone().add(V(0, 0.12, 0)), r: t.depth >= 2 ? 0.5 : 0.62 }));
  clusters.push({ c: V(0, 2.55, 0), r: 0.8 }, { c: V(0.15, 2.95, -0.1), r: 0.6 }, { c: V(-0.3, 2.7, 0.35), r: 0.55 });
  const NB = mobile ? 900 : 1700, blooms = new THREE.InstancedMesh(cross, bloomMat, NB);
  for (let i = 0; i < NB; i++) {
    const cl = clusters[i % clusters.length], u = rnd() * 2 - 1, a = rnd() * Math.PI * 2, rr = Math.cbrt(rnd()) * cl.r, s0 = Math.sqrt(1 - u * u);
    dummy.position.set(cl.c.x + Math.cos(a) * s0 * rr * 1.2, cl.c.y + u * rr * 0.6, cl.c.z + Math.sin(a) * s0 * rr * 1.2);
    dummy.rotation.set(R(-0.5, 0.5), R(0, 6.28), R(-0.5, 0.5)); dummy.scale.setScalar(R(0.3, 0.48)); dummy.updateMatrix();
    blooms.setMatrixAt(i, dummy.matrix);
    const out = Math.min(1, Math.hypot(dummy.position.x, dummy.position.z) / 2.2) * 0.6 + Math.min(1, Math.max(0, (dummy.position.y - 1.8) / 1.6)) * 0.4;
    blooms.setColorAt(i, col.setHSL(0.955 + R(-0.012, 0.012), 0.78 - out * 0.3, 0.8 + out * 0.17 + R(-0.03, 0.03)));
  }
  blooms.receiveShadow = true; T.add(blooms);
  // 枝垂：外圈枝头往下垂一条条花串，像帘子一样，风一吹轻轻摆
  const drip = new THREE.Group(); T.add(drip);
  const strands = [];
  tips.filter((t) => t.outer && rnd() < 0.7).forEach((t) => { strands.push({ top: t.p.clone().add(V(R(-0.15, 0.15), -0.08, R(-0.15, 0.15))), len: R(0.4, 1.0), out: V(t.p.x, 0, t.p.z).normalize().multiplyScalar(R(0.06, 0.22)) }); });
  const PER = mobile ? 7 : 10, ND = strands.length * PER, drips = new THREE.InstancedMesh(cross, bloomMat, ND);
  strands.forEach((s, si) => { for (let k = 0; k < PER; k++) { const u = k / (PER - 1);
    dummy.position.copy(s.top).addScaledVector(s.out, Math.sin(u * Math.PI * 0.5)); dummy.position.y -= u * s.len;
    dummy.rotation.set(R(-0.4, 0.4), R(0, 6.28), R(-0.4, 0.4)); dummy.scale.setScalar(R(0.13, 0.2) * (1 - u * 0.4)); dummy.updateMatrix(); drips.setMatrixAt(si * PER + k, dummy.matrix);
    drips.setColorAt(si * PER + k, col.setHSL(0.955, 0.55 - u * 0.2, 0.9 + u * 0.06)); } });
  // 枝垂的细枝（一根根细线，花串挂在上面）
  { const pos = []; strands.forEach((s) => { for (let k = 0; k < 6; k++) { const u0 = k / 6, u1 = (k + 1) / 6; const p0 = s.top.clone().addScaledVector(s.out, Math.sin(u0 * Math.PI * 0.5)); p0.y -= u0 * s.len; const p1 = s.top.clone().addScaledVector(s.out, Math.sin(u1 * Math.PI * 0.5)); p1.y -= u1 * s.len; pos.push(p0.x, p0.y, p0.z, p1.x, p1.y, p1.z); } });
    const lg = new THREE.BufferGeometry(); lg.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); const lines = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: "#5c3d33" })); lines.userData.noHit = true; drip.add(lines); }
  drip.add(drips);

  // ---------- 树下：石砌花台、苔藓、落花铺地、木牌 ----------
  {
    const stone = new THREE.MeshStandardMaterial({ color: "#d8d0c2", roughness: 0.9 }), moss = new THREE.MeshStandardMaterial({ color: "#8aa76a", roughness: 1 });
    const N = 22, ring = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), stone, N);
    for (let i = 0; i < N; i++) { const a = (i / N) * Math.PI * 2; dummy.position.set(Math.cos(a) * 0.78, 0.1, Math.sin(a) * 0.78); dummy.rotation.set(0, -a, 0); dummy.scale.set(0.16, R(0.18, 0.24), 0.24); dummy.updateMatrix(); ring.setMatrixAt(i, dummy.matrix); ring.setColorAt(i, col.set("#d8d0c2").offsetHSL(0, 0, R(-0.06, 0.04))); }
    ring.castShadow = ring.receiveShadow = true; T.add(ring);
    const bed = new THREE.Mesh(new THREE.CylinderGeometry(0.74, 0.76, 0.16, 32), moss); bed.position.y = 0.06; bed.receiveShadow = true; T.add(bed);
    // 木牌
    const tex = (() => { const c = document.createElement("canvas"); c.width = 256; c.height = 96; const g = c.getContext("2d"); g.fillStyle = "#e9cf9f"; g.fillRect(0, 0, 256, 96); g.strokeStyle = "#7d5636"; g.lineWidth = 6; g.strokeRect(3, 3, 250, 90);
      g.fillStyle = "#4a2c1b"; g.textAlign = "center"; g.textBaseline = "middle"; g.font = "bold 44px 'Ma Shan Zheng','STKaiti','KaiTi',serif"; g.fillText("樱花许愿树", 128, 50); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
    // 小木牌：矮矮立在花台前，两根细腿在牌子后面，不挡字；放在 root 上按米算，不跟树一起放大
    const sg = new THREE.Group(); sg.position.set(0.8, 0, 1.5); sg.rotation.y = -0.3; root.add(sg);
    const legM = new THREE.MeshStandardMaterial({ color: "#6a4630" }), edgeM = new THREE.MeshStandardMaterial({ color: "#7d5636" });
    for (const k of [-1, 1]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.38, 0.022), legM); leg.position.set(k * 0.12, 0.19, -0.022); leg.castShadow = true; sg.add(leg); }
    const board = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.1, 0.016), [edgeM, edgeM, edgeM, edgeM, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 }), edgeM]); board.position.y = 0.33; board.castShadow = true; sg.add(board);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.018, 0.05), legM); cap.position.set(0, 0.39, -0.008); sg.add(cap);
  }
  // 注连绳 + 纸垂
  {
    const rope = new THREE.MeshStandardMaterial({ color: "#d9c08a", roughness: 0.9 }), paper = new THREE.MeshStandardMaterial({ color: "#fffdf6", roughness: 0.7, side: THREE.DoubleSide });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.03, 8, 40), rope); ring.rotation.x = Math.PI / 2; ring.position.y = 1.0; T.add(ring);
    const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(0.03, 0); sh.lineTo(0.03, -0.05); sh.lineTo(0.05, -0.05); sh.lineTo(0.05, -0.1); sh.lineTo(0.03, -0.1); sh.lineTo(0.03, -0.15); sh.lineTo(0.05, -0.15); sh.lineTo(0.05, -0.2); sh.lineTo(0.02, -0.2); sh.lineTo(0.02, -0.15); sh.lineTo(0, -0.15); sh.closePath();
    const sgeo = new THREE.ShapeGeometry(sh);
    for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2 + 0.4, m = new THREE.Mesh(sgeo, paper); m.position.set(Math.sin(a) * 0.26, 0.98, Math.cos(a) * 0.26); m.rotation.y = a; T.add(m); }
  }
  // ---------- 纸灯笼：挂在中层枝上，夜里亮 ----------
  const paperMat = new THREE.MeshStandardMaterial({ color: "#fff1dc", emissive: "#ffcf8a", emissiveIntensity: 0.25, roughness: 0.7 });
  const capMat = new THREE.MeshStandardMaterial({ color: "#c8333f", roughness: 0.6 });
  const lanterns = [];
  tips.filter((t) => t.depth === 1 && t.p.y < 2.6).slice(0, 7).forEach((t, i) => {
    const g = new THREE.Group(); g.position.copy(t.p).add(V(0, -0.05, 0)); T.add(g);
    const str = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.22, 4).translate(0, -0.11, 0), capMat); g.add(str);
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.075, 16, 12), paperMat); body.scale.y = 1.25; body.position.y = -0.3; g.add(body);
    for (const yy of [-0.21, -0.39]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.02, 12), capMat); c.position.y = yy; g.add(c); }
    lanterns.push({ g, ph: i * 1.7 });
  });

  // ---------- 愿望牌：自己写的是彩色纸牌，以前抽的签是木头绘马 ----------
  const SLOTS = [];
  { // 围着树冠下沿一圈：离树干 0.8～1.8、高度 1.75～2.3，靠前（玩家多半从前面看）的先挂
    const N = 56;
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2 * 3 + R(-0.1, 0.1), r = 0.8 + ((i * 0.37) % 1) * 1.0, hy = R(1.75, 2.3), drop = R(0.2, 0.42);
      SLOTS.push({ x: Math.cos(a) * r, z: Math.sin(a) * r, hang: hy, y: hy - drop, a });
    }
    SLOTS.sort((p, q) => q.z - p.z);
  }
  const emaShape = (() => { const s0 = new THREE.Shape(); s0.moveTo(-0.08, -0.06); s0.lineTo(0.08, -0.06); s0.lineTo(0.08, 0.04); s0.lineTo(0, 0.075); s0.lineTo(-0.08, 0.04); s0.closePath(); return s0; })();
  const emaGeo = new THREE.ExtrudeGeometry(emaShape, { depth: 0.012, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.003, bevelSegments: 1 });
  emaGeo.translate(0, 0, -0.006);
  { const p = emaGeo.attributes.position, uv = emaGeo.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + 0.084) / 0.168, (p.getY(i) + 0.064) / 0.143); }
  const tagGeo = new THREE.BoxGeometry(0.1, 0.17, 0.004); // 纸愿望牌（短册）
  const wood = new THREE.MeshStandardMaterial({ color: "#d8b58a", roughness: 0.75 });
  const redRope = new THREE.MeshStandardMaterial({ color: "#c8333f", roughness: 0.6 });
  const LUCKC = { daikichi: "#d2394f", chukichi: "#e0704d", shokichi: "#c98a2e", kichi: "#8b7a5a" };
  const LUCKN = { daikichi: "大吉", chukichi: "中吉", shokichi: "小吉", kichi: "吉" };
  const STYLEC = { pink: ["#f8c9d6", "#e98aa4"], red: ["#e0525f", "#a8283a"], gold: ["#f3d58a", "#c99a3a"], white: ["#fbf7ef", "#d9cdb8"] };
  function emaTex(title, luck, by) {
    const c = document.createElement("canvas"); c.width = 160; c.height = 132; const g = c.getContext("2d");
    g.fillStyle = "#e6c79c"; g.fillRect(0, 0, 160, 132);
    for (let i = 0; i < 9; i++) { g.strokeStyle = "rgba(150,105,60,.18)"; g.lineWidth = 1.5; g.beginPath(); g.moveTo(0, 14 * i + 6); g.bezierCurveTo(50, 14 * i, 110, 14 * i + 12, 160, 14 * i + 5); g.stroke(); }
    g.fillStyle = LUCKC[luck] || "#c8333f"; g.fillRect(10, 14, 34, 34); g.fillStyle = "#fff"; g.font = "bold 17px 'PingFang SC',serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(LUCKN[luck] || "吉", 27, 32);
    g.fillStyle = "#3b2418"; g.font = `bold ${title.length > 2 ? 30 : 38}px 'Ma Shan Zheng','STKaiti','KaiTi',serif`; g.fillText(title, 96, 70);
    g.font = "13px 'PingFang SC',sans-serif"; g.fillStyle = "rgba(70,40,25,.75)"; g.fillText(by === "泽" ? "—— 泽泽" : "—— 雪雪", 112, 112);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  }
  // 纸愿望牌：竖着写标题（最多 6 个字），底下署名
  function tagTex(title, style, by) {
    const [bg, edge] = STYLEC[style] || STYLEC.pink, c = document.createElement("canvas"); c.width = 96; c.height = 164; const g = c.getContext("2d");
    g.fillStyle = bg; g.fillRect(0, 0, 96, 164); g.strokeStyle = edge; g.lineWidth = 6; g.strokeRect(3, 3, 90, 158);
    g.fillStyle = style === "red" ? "#fff6ea" : "#3b2418"; g.textAlign = "center"; g.textBaseline = "middle";
    const s = [...title].slice(0, 6), fs = s.length > 4 ? 19 : 24; g.font = `bold ${fs}px 'Ma Shan Zheng','STKaiti','KaiTi',serif`;
    s.forEach((ch, i) => g.fillText(ch, 48, 26 + i * (fs + 3)));
    g.font = "11px 'PingFang SC',sans-serif"; g.globalAlpha = 0.8; g.fillText(by === "泽" ? "泽泽" : "雪雪", 48, 150);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  }
  const emas = [], emaPick = [], tagsG = new THREE.Group(); T.add(tagsG); // 愿望牌都挂在 tagsG 下，点树时能点到
  function setWishes(list, CARDS) {
    const byId = Object.fromEntries((CARDS || []).map((c) => [c.id, c]));
    const show = list.slice(0, SLOTS.length);
    const key = (w) => w.id || `${w.at || 0}-${w.card}`;
    const keep = new Set(show.map(key));
    for (let i = emas.length - 1; i >= 0; i--) if (!keep.has(emas[i].key)) { tagsG.remove(emas[i].pivot); emaPick.splice(emaPick.indexOf(emas[i].mesh), 1); emas.splice(i, 1); }
    const have = new Set(emas.map((e) => e.key)), used = new Set(emas.map((e) => e.slot));
    show.forEach((w) => {
      if (have.has(key(w))) return;
      const slot = SLOTS.findIndex((_, i) => !used.has(i)); if (slot < 0) return; used.add(slot);
      const S = SLOTS[slot];
      const pivot = new THREE.Group(); pivot.position.set(S.x, S.hang, S.z); tagsG.add(pivot);
      const len = S.hang - S.y;
      pivot.add(new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, len, 4).translate(0, -len / 2, 0), redRope));
      let mesh;
      if (w.text) { // 自己写的愿望：纸牌
        const face = new THREE.MeshStandardMaterial({ map: tagTex(w.title || w.text.slice(0, 6), w.style, w.by), roughness: 0.8 }), edge = new THREE.MeshStandardMaterial({ color: (STYLEC[w.style] || STYLEC.pink)[1] });
        mesh = new THREE.Mesh(tagGeo, [edge, edge, edge, edge, face, face]); mesh.position.y = -len - 0.085;
      } else {
        const c = byId[w.card] || { title: "如愿" };
        mesh = new THREE.Mesh(emaGeo, [new THREE.MeshStandardMaterial({ map: emaTex(c.title, w.luck, w.by), roughness: 0.7 }), wood]); mesh.position.y = -len - 0.06;
      }
      mesh.rotation.y = -S.a + Math.PI / 2 + R(-0.4, 0.4); mesh.castShadow = true; pivot.add(mesh);
      const knot = new THREE.Mesh(new THREE.SphereGeometry(0.008, 6, 4), redRope); knot.position.y = -len + 0.01; pivot.add(knot);
      mesh.userData.wish = w; emaPick.push(mesh);
      emas.push({ pivot, mesh, w, slot, key: key(w), ph: R(0, 6) });
    });
  }

  // ---------- 落花：一片片小花瓣，转着飘下来，落地停一会儿再淡掉（按米算，在 root 上） ----------
  const petalTex = (() => { const c = document.createElement("canvas"); c.width = c.height = 64; const g = c.getContext("2d"); const gr = g.createLinearGradient(0, 64, 0, 0); gr.addColorStop(0, "#f3a9be"); gr.addColorStop(1, "#fff0f4"); g.fillStyle = gr; g.beginPath(); g.moveTo(32, 62); g.bezierCurveTo(4, 40, 10, 6, 26, 4); g.lineTo(32, 12); g.lineTo(38, 4); g.bezierCurveTo(54, 6, 60, 40, 32, 62); g.fill(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const petalMat = new THREE.MeshStandardMaterial({ map: petalTex, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.8, emissive: "#f6c1cf", emissiveIntensity: 0.15 });
  const NP = mobile ? 150 : 260, petals = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.055, 0.055), petalMat, NP);
  petals.userData.noHit = true; petals.frustumCulled = false; root.add(petals);
  const P = Array.from({ length: NP }, () => ({ x: 0, y: -1, z: 0, vx: 0, vz: 0, rx: 0, ry: 0, rz: 0, sp: 0, ground: 0 }));
  const spawn = (p) => { const cl = clusters[Math.floor(rnd() * clusters.length)]; p.x = cl.c.x * K + R(-0.6, 0.6); p.y = cl.c.y * K + R(-0.3, 0.3); p.z = cl.c.z * K + R(-0.6, 0.6); p.vx = R(0.05, 0.25); p.vz = R(-0.08, 0.08); p.sp = R(1.5, 4); p.rx = R(0, 6); p.ry = R(0, 6); p.ground = 0; };
  P.forEach((p) => { spawn(p); p.y = R(0, 4.5); });
  const NG = mobile ? 220 : 380, groundPetals = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.055, 0.055).rotateX(-Math.PI / 2), petalMat, NG);
  for (let i = 0; i < NG; i++) { const a = rnd() * 6.28, r = 1.2 + Math.pow(rnd(), 0.7) * 2.2; dummy.position.set(Math.cos(a) * r, heightAt(x + Math.cos(a) * r, z + Math.sin(a) * r) - y0 + 0.01, Math.sin(a) * r); dummy.rotation.set(0, R(0, 6.28), 0); dummy.scale.setScalar(R(0.8, 1.3)); dummy.updateMatrix(); groundPetals.setMatrixAt(i, dummy.matrix); }
  groundPetals.userData.noHit = true; groundPetals.receiveShadow = true; root.add(groundPetals);
  // 树冠在地上的柔和投影（花簇面片不投影，省性能）
  const shadowTex = (() => { const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d"); const gr = g.createRadialGradient(64, 64, 10, 64, 64, 64); gr.addColorStop(0, "rgba(60,30,40,.3)"); gr.addColorStop(1, "rgba(60,30,40,0)"); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })();
  const shade = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 6).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }));
  shade.position.y = 0.012; shade.userData.noHit = true; root.add(shade);

  // ---------- 能点的：整棵树（许愿 / 读愿望），每块愿望牌（读这一块） ----------
  const spots = [{ id: "wish-tree", name: "樱花许愿树", icon: "🌸", verb: "许愿", action: "wish-tree", at: [x, y0 + 3.4 * K, z], spot: { x, z: z + 1.75 }, near: 2.4, pick: [blooms, drips, tagsG] }];

  let glow = 0;
  function update(dt, t, night) {
    glow += ((night ? 1 : 0) - glow) * Math.min(1, dt * 1.5);
    paperMat.emissiveIntensity = 0.25 + glow * 1.6; bloomMat.emissiveIntensity = 0.12 + glow * 0.22;
    lanterns.forEach((l) => { l.g.rotation.z = Math.sin(t * 0.9 + l.ph) * 0.05; l.g.rotation.x = Math.sin(t * 0.7 + l.ph) * 0.04; });
    drip.rotation.z = Math.sin(t * 0.5) * 0.006; drip.rotation.x = Math.sin(t * 0.37) * 0.005;
    emas.forEach((e) => { const age = t - (e.bornT ??= t), kick = Math.exp(-age * 1.6) * 0.5; e.pivot.rotation.x = Math.sin(t * 1.4 + e.ph) * 0.06 + Math.sin(age * 6) * kick; e.pivot.rotation.z = Math.sin(t * 1.1 + e.ph * 1.3) * 0.08 + Math.cos(age * 5) * kick * 0.6; });
    const wind = 0.6 + Math.sin(t * 0.3) * 0.4;
    for (let i = 0; i < NP; i++) {
      const p = P[i];
      if (p.ground > 0) { p.ground -= dt; if (p.ground <= 0) spawn(p); }
      else {
        p.y -= dt * 0.32; p.x += (p.vx * wind + Math.sin(t * 1.3 + i) * 0.12) * dt; p.z += (p.vz + Math.cos(t * 0.9 + i * 0.7) * 0.08) * dt;
        p.rx += dt * p.sp; p.ry += dt * p.sp * 0.7;
        const gy = heightAt(x + p.x, z + p.z) - y0 + 0.012; if (p.y <= gy) { p.y = gy; p.rx = -Math.PI / 2; p.ry = 0; p.ground = R(2, 5); }
      }
      dummy.position.set(p.x, p.y, p.z); dummy.rotation.set(p.rx, p.ry, p.rz); dummy.scale.setScalar(1); dummy.updateMatrix(); petals.setMatrixAt(i, dummy.matrix);
    }
    petals.instanceMatrix.needsUpdate = true;
  }
  // 挡路：石砌花台一圈
  const walk = (WM) => WM.circle(x, z, 0.82 * K + 0.12);
  return { root, spots, update, walk, setWishes, emaPick, pos: { x, y: y0, z } };
}
