// Scene 3D: gelas es kopi Ranah (dibangun dari kode, tanpa file .glb),
// embun di gelas, es batu, tutup yang bisa terangkat, dan biji kopi melayang.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// Gelas oval (U-cup) 12 oz: kira-kira Ø atas 90 mm x tinggi 105 mm, dasar membulat.
// Skala: 1 unit ≈ 36 mm. Ubah di sini kalau ukuran gelas berbeda.
const CUP_H = 2.9;      // tinggi gelas
const R_TOP = 1.25;     // jari-jari bibir gelas
const R_CURVE = 1.1;    // jari-jari di titik dinding mulai membulat ke dasar
const Y_CURVE = 0.95;   // tinggi lengkungan dasar (bentuk "U")
const R_BASE = 0.5;     // jari-jari dasar datar
const LIQ_H = 2.62;     // tinggi permukaan minuman
const radiusAt = (y) => {
  if (y >= Y_CURVE) return R_CURVE + (R_TOP - R_CURVE) * ((y - Y_CURVE) / (CUP_H - Y_CURVE));
  const u = 1 - Math.max(0, y) / Y_CURVE; // 1 di dasar, 0 di awal dinding
  return R_BASE + (R_CURVE - R_BASE) * Math.sqrt(1 - u * u);
};
// Titik-titik profil dari dasar ke atas, rapat di lengkungan supaya mulus.
const profileYs = (y0, y1, nCurve, nWall) => {
  const ys = [];
  for (let k = 0; k <= nCurve; k++) ys.push(Math.max(y0, Y_CURVE * Math.sin((k / nCurve) * Math.PI / 2)));
  for (let k = 1; k <= nWall; k++) ys.push(Y_CURVE + (y1 - Y_CURVE) * (k / nWall));
  return ys.filter((y, i, a) => i === 0 || y > a[i - 1]);
};
const V2 = (x, y) => new THREE.Vector2(x, y);
// Harus sama dengan media query HP di style.css.
export const MOBILE_QUERY = '(max-width: 800px), (max-aspect-ratio: 4/5)';

export function createScene(canvas, { logoUrl, onReady } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  // Semua nilai yang dianimasikan oleh scroll (lihat main.js).
  const state = {
    x: 0, y: 0, rotX: 0, rotY: 0, rotZ: 0, scale: 1,
    lid: 0,    // 0 = tutup terpasang, 1 = terangkat
    beans: 0,  // 0 = biji kopi tersembunyi, 1 = menyebar penuh
    leaves: 0, // 0 = daun matcha tersembunyi, 1 = melayang penuh
    choco: 0,  // 0 = potongan cokelat tersembunyi, 1 = melayang penuh
    dragPx: 0, // geser vertikal sementara (pixel) dari interaksi tarik menu
    // Inspeksi produk di section menu (diisi main.js dari posisi kursor):
    inspectX: 0, // -1 kursor di kiri .. 1 di kanan
    inspectY: 0, // -1 kursor di atas .. 1 di bawah
    inspectW: 0, // 0..1 seberapa aktif mode inspeksi
    // Taburan di atas foam (0 = tidak ada, 1 = penuh):
    zest: 0,   // kulit jeruk (Mont Blanc)
    crumbs: 0, // lotus crumbs (Butterscotch, Matcha Sea Salt)
    bg: new THREE.Color('#9A1219'),
    // Isi gelas, diatur per menu (lihat data-* di index.html):
    liq: {
      bottom: new THREE.Color('#3d1d0d'), // sirup / lapisan dasar
      mid: new THREE.Color('#1a0d08'),    // isi utama
      top: new THREE.Color('#f3ede2'),    // foam / cream di atas
      swirlCol: new THREE.Color('#ffffff'), // warna marbling (matcha)
      syrup: 0.35, // tinggi lapisan dasar (0–1)
      soft: 0.35,  // kehalusan batas dasar (kecil = tegas, besar = gradasi)
      foam: 0,     // tebal foam di atas (0–1)
      swirl: 0,    // kekuatan marbling (0–1)
    },
  };

  const scene = new THREE.Scene();
  scene.background = state.bg;

  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.9;

  const key = new THREE.DirectionalLight('#fff1dc', 2.2);
  key.position.set(4, 6, 6);
  const rim = new THREE.DirectionalLight('#ffd2a6', 3.2);
  rim.position.set(-6, 3, -5);
  scene.add(key, rim);

  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  camera.position.set(0, 0, 12);

  // ---------- Gelas ----------
  const root = new THREE.Group();
  root.rotation.order = 'XZY'; // putar di sumbu gelas dulu, baru dimiringkan
  scene.add(root);
  const cup = new THREE.Group();
  cup.position.y = -1.55; // titik tengah gelas di origin
  root.add(cup);

  const shellPts = [V2(0, 0)];
  profileYs(0, CUP_H, 24, 30).forEach((y) => shellPts.push(V2(radiusAt(y), y)));
  // Bibir gelas yang tergulung.
  shellPts.push(V2(R_TOP + 0.03, CUP_H + 0.02), V2(R_TOP + 0.06, CUP_H + 0.06), V2(R_TOP + 0.03, CUP_H + 0.1), V2(R_TOP - 0.02, CUP_H + 0.07));

  const plastic = new THREE.MeshPhysicalMaterial({
    color: 0xffffff, metalness: 0, roughness: 0.06,
    transmission: 1, thickness: 0.01, ior: 1.45,
    clearcoat: 1, clearcoatRoughness: 0.05,
    side: THREE.DoubleSide,
  });
  const shell = new THREE.Mesh(new THREE.LatheGeometry(shellPts, 96), plastic);
  cup.add(shell);

  // Isi kopi: warna gradasi atas-bawah, bisa diganti per menu.
  const liqPts = [V2(0, 0.05)];
  profileYs(0.05, LIQ_H, 20, 24).forEach((y) => liqPts.push(V2(radiusAt(y) - 0.035, y)));
  liqPts.push(V2(0, LIQ_H));
  const liquidMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.38, clearcoat: 0.35, clearcoatRoughness: 0.45, envMapIntensity: 0.7, side: THREE.DoubleSide });
  const liqUniforms = {
    uBottom: { value: state.liq.bottom }, uMid: { value: state.liq.mid },
    uTop: { value: state.liq.top }, uSwirlCol: { value: state.liq.swirlCol },
    uSyrup: { value: 0 }, uSoft: { value: 0 }, uFoam: { value: 0 }, uSwirl: { value: 0 },
  };
  liquidMat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, liqUniforms);
    shader.vertexShader = 'varying float vH;\nvarying vec3 vPos;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>\n  vH = position.y / ${LIQ_H.toFixed(3)};\n  vPos = position;`,
    );
    shader.fragmentShader = LIQUID_GLSL + shader.fragmentShader.replace(
      'vec4 diffuseColor = vec4( diffuse, opacity );',
      'vec4 diffuseColor = vec4( liquidColor(), opacity );',
    );
  };
  cup.add(new THREE.Mesh(new THREE.LatheGeometry(liqPts, 72), liquidMat));

  // Es batu di permukaan kopi (terlihat saat tutup terangkat).
  const iceMat = new THREE.MeshPhysicalMaterial({ color: '#eef8ff', roughness: 0.18, transmission: 1, thickness: 0.6, ior: 1.31 });
  const iceGeo = new RoundedBoxGeometry(0.44, 0.44, 0.44, 3, 0.08);
  [[0.25, 0.3], [-0.42, 0.12], [0.05, -0.45], [-0.15, 0.55], [0.55, -0.25]].forEach(([x, z], i) => {
    const ice = new THREE.Mesh(iceGeo, iceMat);
    ice.position.set(x, LIQ_H - 0.06 + (i % 2) * 0.05, z);
    ice.rotation.set(Math.random() * 0.6, Math.random() * Math.PI, Math.random() * 0.6);
    cup.add(ice);
  });

  // ---------- Taburan di atas foam ----------
  // Disebar di permukaan minuman, ikut berputar bersama gelas. Saat muncul,
  // taburan "jatuh" dari atas ke permukaan.
  const TOP_R = radiusAt(LIQ_H) - 0.16;
  const scatterTop = (count, sizeMin, sizeMax) => Array.from({ length: count }, () => {
    const r = TOP_R * Math.pow(Math.random(), 0.65);
    const a = Math.random() * Math.PI * 2;
    return {
      x: Math.cos(a) * r, z: Math.sin(a) * r,
      size: sizeMin + Math.random() * (sizeMax - sizeMin),
      rot: new THREE.Euler((Math.random() - 0.5) * 0.5, Math.random() * Math.PI * 2, (Math.random() - 0.5) * 0.5),
      delay: Math.random(),
      fall: 0.5 + Math.random() * 0.6,
    };
  });

  // Kulit jeruk: serutan tipis melengkung, oranye.
  const zestGeo = new THREE.BoxGeometry(0.22, 0.014, 0.038, 10, 1, 1);
  {
    const p = zestGeo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      p.setY(i, p.getY(i) + x * x * 1.6 + Math.sin(x * 26) * 0.005);
      p.setZ(i, p.getZ(i) + Math.sin(x * 18) * 0.012);
    }
    zestGeo.computeVertexNormals();
  }
  const zestMat = new THREE.MeshStandardMaterial({ color: '#ff6f00', roughness: 0.4, emissive: '#b33c00', emissiveIntensity: 0.45 });
  const ZEST = 85;
  const zest = new THREE.InstancedMesh(zestGeo, zestMat, ZEST);
  const zestData = scatterTop(ZEST, 0.85, 1.5);
  zest.frustumCulled = false;
  cup.add(zest);

  // Lotus crumbs: remahan biskuit karamel, bentuk tak beraturan.
  const crumbGeo = new THREE.IcosahedronGeometry(0.04, 0);
  {
    const p = crumbGeo.attributes.position;
    const jitter = new Map();
    for (let i = 0; i < p.count; i++) {
      const key = `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`;
      if (!jitter.has(key)) jitter.set(key, 0.65 + Math.random() * 0.6);
      const f = jitter.get(key);
      p.setXYZ(i, p.getX(i) * f, p.getY(i) * f * 0.75, p.getZ(i) * f);
    }
    crumbGeo.computeVertexNormals();
  }
  // Warna asli per remahan diatur lewat setColorAt (material putih supaya tidak dikalikan dua kali).
  const crumbMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9, flatShading: true });
  const CRUMBS = 150;
  const crumbs = new THREE.InstancedMesh(crumbGeo, crumbMat, CRUMBS);
  const crumbData = scatterTop(CRUMBS, 0.45, 1.5);
  // Variasi warna remahan (lebih terang / lebih gelap).
  const crumbCol = new THREE.Color();
  for (let i = 0; i < CRUMBS; i++) {
    crumbCol.set('#c08040').offsetHSL((Math.random() - 0.5) * 0.02, (Math.random() - 0.5) * 0.1, (Math.random() - 0.5) * 0.14);
    crumbs.setColorAt(i, crumbCol);
  }
  crumbs.frustumCulled = false;
  cup.add(crumbs);

  const placeToppings = (mesh, data, amount, baseScale) => {
    for (let i = 0; i < data.length; i++) {
      const d = data[i];
      let a = THREE.MathUtils.clamp(amount * 1.5 - d.delay * 0.5, 0, 1);
      a = a * a * (3 - 2 * a);
      dummy.position.set(d.x, LIQ_H + 0.012 + (1 - a) * d.fall, d.z);
      dummy.rotation.copy(d.rot);
      dummy.scale.setScalar(a > 0.001 ? baseScale * d.size : 0);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.visible = amount > 0.001;
  };

  // Embun (tetesan air) di permukaan gelas.
  const dropMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.02, transmission: 1, thickness: 0.05, ior: 1.33, clearcoat: 1 });
  const DROPS = 420;
  const drops = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), dropMat, DROPS);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < DROPS; i++) {
    const y = 0.3 + Math.random() * (CUP_H - 0.5);
    const phi = Math.random() * Math.PI * 2;
    const r = radiusAt(y) + 0.004;
    dummy.position.set(Math.sin(phi) * r, y, Math.cos(phi) * r);
    dummy.lookAt(dummy.position.x * 2, y, dummy.position.z * 2);
    const s = 0.012 + Math.pow(Math.random(), 3) * 0.045;
    dummy.scale.set(s, s * (1 + Math.random() * 0.5), s * 0.35);
    dummy.updateMatrix();
    drops.setMatrixAt(i, dummy.matrix);
  }
  cup.add(drops);

  // Tutup gelas.
  // Tutup strawless sip lid (PLP): cincin pengunci, dinding naik, atap datar,
  // dan corong minum yang timbul di satu sisi (menghadap depan, di atas logo).
  const lidPivot = new THREE.Group();
  lidPivot.position.y = CUP_H;
  lidPivot.add(makeSipLid(plastic));
  cup.add(lidPivot);

  // Logo pada gelas: pita melengkung mengikuti bentuk gelas.
  const manager = new THREE.LoadingManager(() => onReady && onReady());
  new THREE.TextureLoader(manager).load(logoUrl, (tex) => {
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    const aspect = tex.image.width / tex.image.height;
    const midY = 1.72;
    let h = 1.3;
    let theta = (h * aspect) / radiusAt(midY);
    if (theta > 2.2) { theta = 2.2; h = (theta * radiusAt(midY)) / aspect; }
    const pts = [];
    for (let k = 0; k <= 24; k++) {
      const y = midY - h / 2 + h * (k / 24);
      pts.push(V2(radiusAt(y) + 0.008, y));
    }
    const label = new THREE.Mesh(
      new THREE.LatheGeometry(pts, 64, -theta / 2, theta),
      new THREE.MeshStandardMaterial({
        map: tex, transparent: true, roughness: 0.5, metalness: 0,
        side: THREE.DoubleSide, depthWrite: false,
        polygonOffset: true, polygonOffsetFactor: -2,
      }),
    );
    cup.add(label);
  });

  // ---------- Biji kopi ----------
  const beanGeo = makeBeanGeometry();
  const beanMat = new THREE.MeshPhysicalMaterial({ color: '#4a2516', roughness: 0.42, clearcoat: 0.6, clearcoatRoughness: 0.35 });
  const BEANS = 70;
  const beans = new THREE.InstancedMesh(beanGeo, beanMat, BEANS);
  beans.frustumCulled = false;
  const beanData = [];
  for (let i = 0; i < BEANS; i++) {
    const dir = new THREE.Vector3().randomDirection();
    const dist = 2.1 + Math.random() * 2.6;
    const home = new THREE.Vector3(dir.x * dist * 1.1, dir.y * dist * 0.8, dir.z * dist * 0.6 - 0.8);
    const flat = Math.hypot(home.x, home.z);
    if (flat < 1.9) home.multiplyScalar(1.9 / Math.max(flat, 0.2));
    beanData.push({
      home,
      axis: new THREE.Vector3().randomDirection(),
      speed: 0.3 + Math.random() * 0.8,
      phase: Math.random() * Math.PI * 2,
      size: 0.75 + Math.random() * 0.6,
      delay: Math.random(),
    });
  }
  scene.add(beans);

  // ---------- Daun matcha ----------
  const leafTex = makeLeafTexture();
  leafTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const leafMat = new THREE.MeshStandardMaterial({
    map: leafTex, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.55, metalness: 0,
  });
  const LEAVES = 34;
  const leaves = new THREE.InstancedMesh(makeLeafGeometry(), leafMat, LEAVES);
  leaves.frustumCulled = false;
  const leafData = [];
  for (let i = 0; i < LEAVES; i++) {
    const dir = new THREE.Vector3().randomDirection();
    const dist = 2.0 + Math.random() * 2.8;
    const home = new THREE.Vector3(dir.x * dist * 1.15, dir.y * dist * 0.85, dir.z * dist * 0.55 - 0.6);
    const flat = Math.hypot(home.x, home.z);
    if (flat < 1.9) home.multiplyScalar(1.9 / Math.max(flat, 0.2));
    leafData.push({
      home,
      base: new THREE.Euler(Math.random() * Math.PI, Math.random() * Math.PI * 2, Math.random() * Math.PI),
      speed: 0.25 + Math.random() * 0.5,
      phase: Math.random() * Math.PI * 2,
      size: 0.7 + Math.random() * 0.6,
      delay: Math.random(),
    });
  }
  scene.add(leaves);
  const leafEuler = new THREE.Euler();

  // ---------- Potongan cokelat ----------
  const chocoMat = new THREE.MeshPhysicalMaterial({
    color: '#3b170a', roughness: 0.38, clearcoat: 0.35, clearcoatRoughness: 0.35,
    envMapIntensity: 0.55, sheen: 0.4, sheenColor: '#7a3a1c', sheenRoughness: 0.5,
  });
  const chocoGeos = [makeChocoGeometry(1, 1), makeChocoGeometry(2, 1), makeChocoGeometry(2, 2)];
  const CHOCO_PER = 10;
  const chocoMeshes = chocoGeos.map((g) => {
    const m = new THREE.InstancedMesh(g, chocoMat, CHOCO_PER);
    m.frustumCulled = false;
    scene.add(m);
    return m;
  });
  const chocoData = chocoMeshes.map(() => Array.from({ length: CHOCO_PER }, () => {
    const dir = new THREE.Vector3().randomDirection();
    const dist = 2.0 + Math.random() * 2.7;
    const home = new THREE.Vector3(dir.x * dist * 1.15, dir.y * dist * 0.85, dir.z * dist * 0.55 - 0.6);
    const flat = Math.hypot(home.x, home.z);
    if (flat < 1.9) home.multiplyScalar(1.9 / Math.max(flat, 0.2));
    return {
      home,
      axis: new THREE.Vector3().randomDirection(),
      speed: 0.25 + Math.random() * 0.6,
      phase: Math.random() * Math.PI * 2,
      size: 0.8 + Math.random() * 0.5,
      delay: Math.random(),
    };
  }));

  // ---------- Loop ----------
  let mobile = false;
  let spring = 0;
  const q = new THREE.Quaternion();
  const center = new THREE.Vector3();
  // Penempatan gelas sesuai ukuran layar (dihitung ulang tiap resize).
  // sx: pengali posisi horizontal, oy: geser vertikal, sc: skala gelas, sy: pengali posisi vertikal.
  let layout = { sx: 1, oy: 0, sc: 1, sy: 1 };
  const CUP_VIS_H = 3.6; // tinggi gelas + tutup (unit 3D)
  const CUP_VIS_W = 2.7; // lebar bibir tutup (unit 3D)

  function resize() {
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    mobile = window.matchMedia(MOBILE_QUERY).matches;

    const visH = 2 * camera.position.z * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const visW = visH * camera.aspect;
    if (mobile) {
      // HP / layar portrait: gelas di pita atas (di bawah nav), teks di bawah (lihat style.css).
      const top = 84 / h + 0.02;  // tepat di bawah nav
      const bottom = 0.42;        // teks mulai di 47% dari atas (style.css), sisakan jarak
      const sc = Math.min(((bottom - top) * visH) / CUP_VIS_H, (0.62 * visW) / CUP_VIS_W, 0.8);
      // sy = 0: offset vertikal per section (komposisi desktop) diabaikan, gelas tetap di pitanya.
      layout = { sx: 0, oy: (0.5 - (top + bottom) / 2) * visH, sc, sy: 0 };
    } else {
      // Desktop: makin sempit layar, gelas makin ke tengah & mengecil agar tidak terpotong/menimpa teks.
      const k = THREE.MathUtils.clamp(camera.aspect / 1.75, 0.6, 1.1);
      layout = { sx: k, oy: 0, sc: THREE.MathUtils.clamp(k * 1.05, 0.72, 1), sy: 1 };
    }
  }
  resize();

  function render(t, dt, velocity = 0, mouse = { x: 0, y: 0 }) {
    const { sx, oy, sc, sy } = layout;

    // Konversi pixel layar -> unit 3D di bidang gelas (z = 0), supaya gelas ikut jari.
    const pxToWorld = (2 * camera.position.z * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))) / window.innerHeight;
    root.position.set(
      state.x * sx + mouse.x * 0.12,
      state.y * sy + oy + Math.sin(t * 1.1) * 0.06 - state.dragPx * pxToWorld,
      0,
    );
    // Mode inspeksi: kursor ke atas = gelas miring memperlihatkan tutup & permukaan atas
    // (lebih kuat), ke bawah = sedikit ke arah sebaliknya, kiri/kanan = putar horizontal.
    const w = state.inspectW;
    const tiltUp = Math.max(0, -state.inspectY) * 0.42;
    const tiltDown = Math.max(0, state.inspectY) * 0.16;
    root.rotation.set(
      state.rotX + mouse.y * 0.08 * (1 - w) + tiltUp - tiltDown,
      state.rotY + Math.sin(t * 0.5) * 0.18 * (1 - 0.85 * w) + mouse.x * 0.25 * (1 - w) + state.inspectX * 0.5,
      state.rotZ,
    );
    // Di HP, saat tutup terangkat gelas sedikit mengecil supaya tutupnya tetap di dalam pita gelas.
    const lidFit = mobile ? 1 - 0.25 * state.lid : 1;
    root.scale.setScalar(state.scale * sc * lidFit);

    liqUniforms.uSyrup.value = state.liq.syrup;
    liqUniforms.uSoft.value = Math.max(0.01, state.liq.soft);
    liqUniforms.uFoam.value = state.liq.foam;
    liqUniforms.uSwirl.value = state.liq.swirl;

    placeToppings(zest, zestData, state.zest, 1);
    placeToppings(crumbs, crumbData, state.crumbs, 1);

    lidPivot.position.set(state.lid * 0.55, CUP_H + state.lid * 0.95, state.lid * 0.15);
    lidPivot.rotation.z = -state.lid * 0.42;

    // Biji kopi ikut "terlempar" saat scroll cepat (pegas sederhana).
    const target = THREE.MathUtils.clamp(-velocity * 0.03, -1.6, 1.6);
    spring += (target - spring) * Math.min(1, dt * 4);
    center.set(root.position.x * 0.75, root.position.y * 0.5, 0);

    for (let i = 0; i < BEANS; i++) {
      const d = beanData[i];
      let a = THREE.MathUtils.clamp(state.beans * 1.6 - d.delay * 0.6, 0, 1);
      a = a * a * (3 - 2 * a);
      dummy.position.copy(d.home).multiplyScalar(0.35 + 0.65 * a).add(center);
      dummy.position.y += Math.sin(t * 0.8 + d.phase) * 0.14 + spring * (0.4 + d.size * 0.5);
      q.setFromAxisAngle(d.axis, t * d.speed + d.phase);
      dummy.quaternion.copy(q);
      dummy.scale.setScalar(0.2 * d.size * a * (mobile ? 0.8 : 1));
      dummy.updateMatrix();
      beans.setMatrixAt(i, dummy.matrix);
    }
    beans.instanceMatrix.needsUpdate = true;

    // Daun matcha: melayang pelan, bergoyang seperti tertiup angin.
    for (let i = 0; i < LEAVES; i++) {
      const d = leafData[i];
      let a = THREE.MathUtils.clamp(state.leaves * 1.6 - d.delay * 0.6, 0, 1);
      a = a * a * (3 - 2 * a);
      dummy.position.copy(d.home).multiplyScalar(0.4 + 0.6 * a).add(center);
      dummy.position.x += Math.sin(t * 0.45 + d.phase) * 0.18;
      dummy.position.y += Math.sin(t * 0.7 + d.phase) * 0.25 + spring * (0.5 + d.size * 0.6) + (1 - a) * -1.2;
      leafEuler.set(
        d.base.x + Math.sin(t * 0.9 + d.phase) * 0.6,
        d.base.y + t * d.speed,
        d.base.z + Math.cos(t * 0.7 + d.phase) * 0.45,
      );
      dummy.quaternion.setFromEuler(leafEuler);
      dummy.scale.setScalar(d.size * a * (mobile ? 0.8 : 1));
      dummy.updateMatrix();
      leaves.setMatrixAt(i, dummy.matrix);
    }
    leaves.instanceMatrix.needsUpdate = true;

    // Potongan cokelat: berputar pelan, ikut terlempar saat scroll.
    chocoMeshes.forEach((mesh, k) => {
      chocoData[k].forEach((d, i) => {
        let a = THREE.MathUtils.clamp(state.choco * 1.6 - d.delay * 0.6, 0, 1);
        a = a * a * (3 - 2 * a);
        dummy.position.copy(d.home).multiplyScalar(0.35 + 0.65 * a).add(center);
        dummy.position.y += Math.sin(t * 0.75 + d.phase) * 0.16 + spring * (0.4 + d.size * 0.5);
        dummy.quaternion.setFromAxisAngle(d.axis, t * d.speed + d.phase);
        dummy.scale.setScalar(0.3 * d.size * a * (mobile ? 0.8 : 1));
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    });

    camera.position.x += (mouse.x * 0.35 - camera.position.x) * 0.05;
    camera.position.y += (-mouse.y * 0.2 - camera.position.y) * 0.05;
    camera.lookAt(0, 0, 0);
    renderer.render(scene, camera);
  }

  return { state, render, resize };
}

// Warna isi gelas: lapisan dasar -> isi utama (+ marbling) -> foam di atas.
const LIQUID_GLSL = /* glsl */ `
uniform vec3 uBottom; uniform vec3 uMid; uniform vec3 uTop; uniform vec3 uSwirlCol;
uniform float uSyrup; uniform float uSoft; uniform float uFoam; uniform float uSwirl;
varying float vH; varying vec3 vPos;
float lqHash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float lqNoise(vec3 x) {
  vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(lqHash(i), lqHash(i + vec3(1,0,0)), f.x), mix(lqHash(i + vec3(0,1,0)), lqHash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(lqHash(i + vec3(0,0,1)), lqHash(i + vec3(1,0,1)), f.x), mix(lqHash(i + vec3(0,1,1)), lqHash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float lqFbm(vec3 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { v += a * lqNoise(p); p *= 2.03; a *= 0.5; } return v; }
vec3 liquidColor() {
  float h = vH;
  vec3 col = mix(uBottom, uMid, smoothstep(uSyrup - uSoft, uSyrup + uSoft, h));
  vec3 q = vPos * vec3(2.2, 1.3, 2.2);
  float n = lqFbm(q + lqFbm(q * 1.6) * 1.8);
  float sw = smoothstep(0.38, 0.5, n) * smoothstep(0.08, 0.45, h) * uSwirl;
  col = mix(col, uSwirlCol, sw);
  float edge = 1.0 - uFoam;
  col = mix(col, uTop, smoothstep(edge - 0.025, edge + 0.025, h) * smoothstep(0.0, 0.03, uFoam));
  return col;
}
`;

// Tutup sip lid tanpa sedotan.
function makeSipLid(plastic) {
  const lid = new THREE.Group();
  const R = R_TOP;
  // Profil (jari-jari, tinggi) dari pusat atap ke bawah cincin pengunci.
  const pts = [
    V2(0, 0.30), V2(0.55, 0.30), V2(R - 0.22, 0.29), V2(R - 0.14, 0.27),
    V2(R - 0.1, 0.2), V2(R - 0.06, 0.15), V2(R + 0.02, 0.13), V2(R + 0.08, 0.1),
    V2(R + 0.1, 0.04), V2(R + 0.09, -0.04), V2(R + 0.06, -0.07),
  ];
  lid.add(new THREE.Mesh(new THREE.LatheGeometry(pts, 96), plastic));

  // Corong minum: busur timbul di tepi depan (+z), dengan atap membulat.
  const spoutArc = 1.25; // lebar busur (radian)
  const spout = new THREE.Mesh(new THREE.TorusGeometry(R - 0.3, 0.13, 20, 48, spoutArc), plastic);
  spout.rotation.x = Math.PI / 2; // bidang torus -> horizontal, busur di sisi +z
  spout.rotation.z = Math.PI / 2 - spoutArc / 2;
  spout.scale.set(1, 1, 0.75);
  spout.position.y = 0.33;
  lid.add(spout);
  // Ujung corong ditutup bola kecil supaya tidak terpotong.
  [-1, 1].forEach((side) => {
    const a = Math.PI / 2 + side * (spoutArc / 2);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.13, 20, 14), plastic);
    cap.scale.set(1, 0.75, 1);
    cap.position.set(Math.cos(a) * (R - 0.3), 0.33, Math.sin(a) * (R - 0.3));
    lid.add(cap);
  });

  // Lubang minum (celah) di puncak corong + lubang udara kecil di belakang.
  const hole = new THREE.MeshStandardMaterial({ color: '#0d0705', roughness: 0.6 });
  const slot = new THREE.Mesh(new RoundedBoxGeometry(0.42, 0.02, 0.07, 2, 0.01), hole);
  slot.position.set(0, 0.425, R - 0.3);
  lid.add(slot);
  const vent = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.02, 16), hole);
  vent.position.set(0, 0.305, -(R - 0.45));
  lid.add(vent);
  return lid;
}

// Cokelat batang: lempengan dasar + kotak-kotak timbul (cols x rows).
function makeChocoGeometry(cols, rows) {
  const S = 1;            // ukuran satu kotak
  const parts = [];
  const base = new RoundedBoxGeometry(cols * S, 0.22, rows * S, 2, 0.05);
  base.translate(0, 0.11, 0);
  parts.push(base);
  for (let c = 0; c < cols; c++) {
    for (let r = 0; r < rows; r++) {
      // Frustum segi empat: CylinderGeometry dengan 4 sisi, diputar 45 derajat.
      const pad = new THREE.CylinderGeometry(0.3, 0.43, 0.2, 4, 1);
      pad.rotateY(Math.PI / 4);
      pad.translate((c - (cols - 1) / 2) * S, 0.32, (r - (rows - 1) / 2) * S);
      parts.push(pad.toNonIndexed());
    }
  }
  const merged = mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)));
  merged.computeVertexNormals();
  merged.center();
  return merged;
}

// Daun matcha: bidang melengkung (terlipat di tulang daun, ujung melengkung).
function makeLeafGeometry() {
  const W = 0.36, H = 0.72;
  const g = new THREE.PlaneGeometry(W, H, 12, 24);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i);
    const nx = x / (W / 2), ny = y / (H / 2);
    const z = Math.abs(nx) * 0.05 + ny * ny * 0.1 + Math.sin(ny * 3 + nx) * 0.012;
    p.setZ(i, z);
  }
  g.computeVertexNormals();
  return g;
}

// Tekstur daun digambar di canvas: bentuk daun teh bergerigi, tulang & urat daun.
function makeLeafTexture() {
  const w = 256, h = 512;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  const cx = w / 2, top = 18, bottom = h - 22;
  const widthAt = (t) => Math.pow(Math.sin(Math.PI * Math.pow(t, 0.85)), 0.9) * 108;

  const edge = (side) => {
    const pts = [];
    const N = 70;
    for (let i = 0; i <= N; i++) {
      const t = i / N;
      const saw = (i % 2 === 0 ? 1 : -1) * 3.5 * Math.sin(Math.PI * t);
      pts.push([cx + side * (widthAt(t) + saw), top + (bottom - top) * t]);
    }
    return pts;
  };
  const left = edge(-1), right = edge(1).reverse();
  ctx.beginPath();
  [...left, ...right].forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();

  const grad = ctx.createLinearGradient(0, top, 0, bottom);
  grad.addColorStop(0, '#86bb3f');
  grad.addColorStop(0.5, '#5a8f24');
  grad.addColorStop(1, '#3c6a17');
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.save();
  ctx.clip();

  // Sisi kanan sedikit lebih gelap supaya terlihat ada volume.
  const side = ctx.createLinearGradient(cx - 110, 0, cx + 110, 0);
  side.addColorStop(0, 'rgba(255,255,255,0.08)');
  side.addColorStop(0.5, 'rgba(0,0,0,0)');
  side.addColorStop(1, 'rgba(0,0,0,0.18)');
  ctx.fillStyle = side;
  ctx.fillRect(0, 0, w, h);

  // Urat daun.
  ctx.strokeStyle = 'rgba(214, 236, 170, 0.55)';
  ctx.lineCap = 'round';
  for (let i = 1; i < 9; i++) {
    const t = i / 9.5;
    const y = top + (bottom - top) * t;
    const span = widthAt(t) * 0.92;
    ctx.lineWidth = 2.2;
    [-1, 1].forEach((s) => {
      ctx.beginPath();
      ctx.moveTo(cx, y + 10);
      ctx.quadraticCurveTo(cx + s * span * 0.5, y - 6, cx + s * span, y - 30);
      ctx.stroke();
    });
  }
  // Tulang daun.
  ctx.strokeStyle = 'rgba(226, 244, 190, 0.85)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(cx, top + 6);
  ctx.quadraticCurveTo(cx + 4, h / 2, cx, bottom + 10);
  ctx.stroke();
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Biji kopi: elips pipih dengan lekukan di tengah.
function makeBeanGeometry() {
  const g = new THREE.SphereGeometry(1, 40, 28);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i) * 0.62;
    let y = p.getY(i);
    const z = p.getZ(i) * 0.85;
    y = y > 0 ? y * 0.36 : y * 0.48;
    if (y > 0) {
      const taper = Math.max(0, 1 - (z * z) / 0.72);
      y -= 0.17 * Math.exp(-(x * x) / 0.012) * taper;
      x += 0.04 * Math.sin(z * 4) * Math.exp(-(x * x) / 0.02);
    }
    p.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals();
  return g;
}
