/* 道具精模替换：AI 生成的 GLB（xuebao-3d/props/）加载成功后，替换掉同位置的程序化道具。
 * 精模按程序化版本的包围盒对齐：同样高、底部贴地、水平居中；加载失败就保留程序化版本，不报错。
 * 调试：window.XBPropGlb 列出所有替换，可以改 rotY 后调 refit()，或 toggle() 在精模 / 程序化之间切换对比。
 */
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

const loader = new GLTFLoader();
const cache = new Map(); // url -> Promise<gltf.scene>
const swaps = [];
if (typeof window !== "undefined") window.XBPropGlb = swaps;

function load(url) {
  if (!cache.has(url)) cache.set(url, new Promise((res, rej) => loader.load(url, (g) => res(g.scene), undefined, rej)));
  return cache.get(url);
}

// holder 是程序化道具所在的 Group；hide 是要被精模替换掉的那些子物体
export function swapToGlb(THREE, holder, url, { hide, rotY = 0, scaleK = 1, fit = "y", mat } = {}) {
  const parts = hide || [...holder.children];
  const rec = { url, holder, parts, rotY, scaleK, fit, model: null, on: false };
  swaps.push(rec);

  // 程序化部分在 holder 局部坐标里的包围盒
  function localBox() {
    holder.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(holder.matrixWorld).invert(), box = new THREE.Box3(), b = new THREE.Box3(), v = new THREE.Vector3();
    for (const p of parts) {
      b.setFromObject(p); if (b.isEmpty()) continue;
      for (let i = 0; i < 8; i++) { v.set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).applyMatrix4(inv); box.expandByPoint(v); }
    }
    return box;
  }
  const target = localBox();

  rec.refit = () => {
    const m = rec.model; if (!m) return;
    if (m.parent) m.parent.remove(m); // 先脱离 holder，量出来的才是模型自己的局部包围盒
    m.rotation.set(0, rec.rotY, 0); m.scale.setScalar(1); m.position.set(0, 0, 0); m.updateMatrixWorld(true);
    const mb = new THREE.Box3().setFromObject(m), ms = mb.getSize(new THREE.Vector3()), ts = target.getSize(new THREE.Vector3());
    holder.add(m);
    // fit="y" 按高度对齐；fit="xz" 按占地最长边对齐（程序化版本有高高的装饰时用）
    const k = (rec.fit === "xz" ? Math.max(ts.x, ts.z) / Math.max(ms.x, ms.z) : ts.y / ms.y) * rec.scaleK; m.scale.setScalar(k);
    const tc = target.getCenter(new THREE.Vector3()), mc = mb.getCenter(new THREE.Vector3());
    m.position.set(tc.x - mc.x * k, target.min.y - mb.min.y * k, tc.z - mc.z * k);
  };
  rec.toggle = (on = !rec.on) => { rec.on = on; if (rec.model) rec.model.visible = on; parts.forEach((p) => (p.visible = !on)); };

  load(url).then((scene) => {
    const m = scene.parent ? scene.clone(true) : scene; // 同一个模型放两份（一对狐狸）时克隆
    m.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = true; o.receiveShadow = true;
      const ms = Array.isArray(o.material) ? o.material : [o.material];
      ms.forEach((x) => { x.metalness = 0; x.roughness = Math.max(x.roughness ?? 0.5, 0.45); if (mat) Object.assign(x, mat); x.needsUpdate = true; });
    });
    rec.model = m; holder.add(m); rec.refit(); rec.toggle(true);
  }).catch((e) => console.warn("[prop-glb] 精模加载失败，保留程序化版本：", url, e?.message || e));
  return rec;
}
