/* 扩建入口：花园外圈留三道小木门（西：神社后面，北：许愿树后面，东：手办屋后面）。
 * 以后新地图都从这里进：给 GATES 里对应的门填上 zone（hall-scene.js 的 switchZone 分区接口，像神社本殿那样单独加载），
 * 走到门口就淡出、换到新场景；没填 zone 的门是“施工中”，拉着一根绳子过不去，点它雪宝说一句话。
 */
export const GATES = [
  { id: "gate-west", name: "西边的小门", x: -12.0, z: -14.2, face: { x: -9.3, z: -12.5 }, zone: null },
  { id: "gate-north", name: "北边的小门", x: -2.4, z: -18.6, face: { x: -1.4, z: -15.6 }, zone: null },
  { id: "gate-east", name: "东边的小门", x: 8.4, z: -13.6, face: { x: 5.6, z: -12.6 }, zone: null },
];

export function buildGates(THREE, scene, { heightAt }) {
  const root = new THREE.Group(); root.name = "expansionGates"; scene.add(root);
  const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.8, ...o });
  const wood = std({ color: "#8a5a3a" }), woodD = std({ color: "#5e3d29" }), rope = std({ color: "#e8dcb5", roughness: 0.9 }), stone = std({ color: "#d6cfc3", roughness: 0.95 });
  const glow = std({ color: "#ffe9bf", emissive: "#ffc46b", emissiveIntensity: 0.6, roughness: 0.6 });
  const signTex = (() => { const c = document.createElement("canvas"); c.width = 320; c.height = 120; const g = c.getContext("2d");
    g.fillStyle = "#f0dcb2"; g.fillRect(0, 0, 320, 120); g.strokeStyle = "#7d5636"; g.lineWidth = 8; g.strokeRect(4, 4, 312, 112);
    g.fillStyle = "#4a2c1b"; g.textAlign = "center"; g.textBaseline = "middle"; g.font = "bold 40px 'Ma Shan Zheng','STKaiti','KaiTi',serif"; g.fillText("新地方 · 修建中", 160, 48);
    g.font = "22px 'PingFang SC',sans-serif"; g.fillStyle = "#7a4f33"; g.fillText("敬请期待", 160, 90);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const signMat = std({ map: signTex });
  const add = (geo, mat, x, y, z, parent, o = {}) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); if (o.rz) m.rotation.z = o.rz; if (o.rx) m.rotation.x = o.rx; m.castShadow = o.cast !== false; m.receiveShadow = true; parent.add(m); return m; };
  const spots = [], blocks = [], lamps = [];
  GATES.forEach((G) => {
    const y = heightAt(G.x, G.z), yaw = Math.atan2(G.face.x - G.x, G.face.z - G.z); // 门的正面（局部 +z）朝着花园
    const g = new THREE.Group(); g.position.set(G.x, y, G.z); g.rotation.y = yaw; g.scale.setScalar(0.82); root.add(g); // 门做矮一点，不抢主景
    // 门：两根柱子 + 上翘的横梁 + 小屋顶
    for (const k of [-1, 1]) { add(new THREE.CylinderGeometry(0.06, 0.07, 2.1, 10), wood, k * 0.7, 1.05, 0, g); add(new THREE.CylinderGeometry(0.1, 0.12, 0.12, 10), stone, k * 0.7, 0.06, 0, g); }
    add(new THREE.BoxGeometry(1.75, 0.09, 0.12), woodD, 0, 2.02, 0, g); add(new THREE.BoxGeometry(1.55, 0.07, 0.1), wood, 0, 1.78, 0, g);
    const roof = add(new THREE.CylinderGeometry(0.02, 1.05, 0.22, 4, 1), std({ color: "#4f5b70", roughness: 0.7 }), 0, 2.2, 0, g); roof.rotation.y = Math.PI / 4; roof.scale.set(1, 1, 0.28);
    // 挂一盏小灯，夜里亮
    const lamp = add(new THREE.SphereGeometry(0.075, 12, 10), glow, 0, 1.6, 0.02, g); lamp.scale.y = 1.2; lamps.push(lamp);
    // 木牌 + 拦着的绳子
    // “修建中”小木牌：挂在门柱中间偏低处，用两根细绳吊在横梁下，牌子在柱子前面，不被挡
    add(new THREE.BoxGeometry(0.6, 0.22, 0.02), [woodD, woodD, woodD, woodD, signMat, woodD], 0, 0.95, 0.1, g);
    for (const k of [-1, 1]) add(new THREE.CylinderGeometry(0.006, 0.006, 0.6, 4), rope, k * 0.24, 1.36, 0.1, g, { cast: false });
    const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(-0.68, 0.62, 0.06), new THREE.Vector3(0, 0.45, 0.08), new THREE.Vector3(0.68, 0.62, 0.06)]);
    add(new THREE.TubeGeometry(curve, 16, 0.018, 6), rope, 0, 0, 0, g);
    // 门前几块踏石，像小路在这里断开
    for (let i = 0; i < 4; i++) { const s = add(new THREE.CylinderGeometry(0.2 - i * 0.015, 0.22 - i * 0.015, 0.05, 7), stone, (i % 2 ? 0.12 : -0.1), 0.02, 0.55 + i * 0.5, g, { cast: false }); s.rotation.y = i * 0.7; }
    // 世界坐标的站位：门前 1.1 m
    const sx = G.x + Math.sin(yaw) * 1.1, sz = G.z + Math.cos(yaw) * 1.1;
    spots.push({ id: G.id, noMarker: true, name: G.name, icon: "🚧", verb: "看看", at: [G.x, y + 2.6, G.z], spot: { x: sx, z: sz }, face: yaw + Math.PI, pick: [g], clip: "wait", dur: 2.2,
      lines: ["这里以后会通往新的地方～", "门后面在修建中，等等看吧。", "下次来说不定就开了！"] });
    blocks.push([G.x - Math.cos(yaw) * 0.7, G.z + Math.sin(yaw) * 0.7], [G.x + Math.cos(yaw) * 0.7, G.z - Math.sin(yaw) * 0.7], [G.x, G.z]);
  });
  const walk = (WM) => blocks.forEach(([x, z]) => WM.circle(x, z, 0.3));
  let k = 0;
  const update = (dt, night) => { k += ((night ? 1 : 0) - k) * Math.min(1, dt * 1.5); glow.emissiveIntensity = 0.6 + k * 1.6; };
  return { root, spots, walk, update, gates: GATES };
}
