import Lenis from 'lenis';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Color } from 'three';
import { createScene } from './scene.js';
import './style.css';

gsap.registerPlugin(ScrollTrigger);

const LOGO = '/assets/logo-cream.png';
const world = createScene(document.querySelector('#gl'), {
  logoUrl: LOGO,
  onReady: () => {
    document.body.classList.add('is-ready');
    introHero();
  },
});
const { state } = world;

// ---------- Smooth scroll ----------
const lenis = new Lenis({ lerp: 0.09 });
lenis.on('scroll', ScrollTrigger.update);
gsap.ticker.add((time) => lenis.raf(time * 1000));
gsap.ticker.lagSmoothing(0);

document.querySelectorAll('a[href^="#"]').forEach((a) => {
  a.addEventListener('click', (e) => {
    e.preventDefault();
    lenis.scrollTo(a.getAttribute('href'), { duration: 1.6 });
  });
});

// ---------- Mouse ----------
const mouse = { x: 0, y: 0 };
const mouseTarget = { x: 0, y: 0 };
window.addEventListener('pointermove', (e) => {
  mouseTarget.x = (e.clientX / window.innerWidth) * 2 - 1;
  mouseTarget.y = (e.clientY / window.innerHeight) * 2 - 1;
});

// ---------- Inspeksi produk di section menu ----------
// Gelas mengikuti posisi kursor (bukan sekadar hover): kursor ke atas memperlihatkan
// tutup & bagian atas gelas, kiri/kanan memutar gelas. Keluar section = kembali pelan.
const inspect = { x: 0, y: 0, w: 0, tx: 0, ty: 0, tw: 0 };
const resetInspect = () => { inspect.tx = 0; inspect.ty = 0; inspect.tw = 0; };
// Aktif selama section menu menutupi layar (termasuk tepat di item terakhir).
const inMenu = () => {
  const r = document.querySelector('#menu').getBoundingClientRect();
  return r.top <= 1 && r.bottom >= window.innerHeight - 1;
};
window.addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'mouse' || !inMenu()) return resetInspect();
  const r = document.querySelector('.menu-sticky').getBoundingClientRect();
  if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) return resetInspect();
  inspect.tx = gsap.utils.clamp(-1, 1, ((e.clientX - r.left) / r.width) * 2 - 1);
  inspect.ty = gsap.utils.clamp(-1, 1, ((e.clientY - r.top) / r.height) * 2 - 1);
  inspect.tw = 1;
});
document.documentElement.addEventListener('mouseleave', resetInspect);
window.addEventListener('blur', resetInspect);

gsap.ticker.add((time, deltaMs) => {
  const dt = deltaMs / 1000;
  mouse.x += (mouseTarget.x - mouse.x) * 0.06;
  mouse.y += (mouseTarget.y - mouse.y) * 0.06;
  // Redaman eksponensial: halus, tanpa pantulan, tidak tergantung frame rate.
  const k = 1 - Math.exp(-dt * 4.5);
  inspect.x += (inspect.tx - inspect.x) * k;
  inspect.y += (inspect.ty - inspect.y) * k;
  inspect.w += (inspect.tw - inspect.w) * k;
  state.inspectX = inspect.x;
  state.inspectY = inspect.y;
  state.inspectW = inspect.w;
  world.render(time, dt, lenis.velocity, mouse);
});

// ---------- Keyframe gelas per section ----------
// "at" = posisi scroll dalam satuan tinggi layar. Warna menu dibaca dari
// atribut data-* di index.html, jadi menu bisa diubah tanpa menyentuh JS.
const TAU = Math.PI * 2;
const rgb = (hex) => {
  const c = new Color(hex);
  return { r: c.r, g: c.g, b: c.b };
};

// Menu: tiap item mendapat STEP layar scroll selama section menu dipin.
const STEP = 0.7;
const menuEl = document.querySelector('#menu');
const variants = [...document.querySelectorAll('.variant')];
menuEl.style.height = `${(1 + (variants.length - 1) * STEP) * 100}vh`;

const readLiq = (el) => ({
  bg: el.dataset.bg, cat: el.dataset.cat,
  // Aset yang melayang: beans (default), leaves (matcha), chocolate.
  particles: el.dataset.particles || (el.dataset.cat === 'matcha' ? 'leaves' : 'beans'),
  // Taburan di atas foam: zest (kulit jeruk) atau lotus (lotus crumbs).
  topping: el.dataset.topping || '',
  bottom: el.dataset.bottom, mid: el.dataset.mid, top: el.dataset.top, swirlCol: el.dataset.swirlCol,
  syrup: +el.dataset.syrup, soft: +el.dataset.soft, foam: +el.dataset.foam, swirl: +el.dataset.swirl,
});
const drinks = variants.map(readLiq);
// Gelas di luar section menu = Kopi Hitam (seperti foto outlet).
const HERO = readLiq(document.querySelector('.variant[data-hero]') || variants[0]);

function keyframes() {
  const vh = window.innerHeight;
  const top = (sel) => document.querySelector(sel).offsetTop / vh;
  const end = (document.documentElement.scrollHeight - vh) / vh;
  const menu = top('#menu');
  const menuKeys = drinks.map((d, i) => ({
    at: menu + i * STEP, x: 2.3, y: -0.15, rotX: 0.06, rotY: (2 + i) * TAU, rotZ: 0,
    scale: 1, lid: 0,
    beans: d.particles === 'beans' ? 0.2 : 0,
    leaves: d.particles === 'leaves' ? 1 : 0,
    choco: d.particles === 'chocolate' ? 1 : 0,
    zest: d.topping === 'zest' ? 1 : 0,
    crumbs: d.topping === 'lotus' ? 1 : 0,
    bg: d.bg, liq: d, ease: 'power2.inOut',
  }));
  const n = drinks.length;
  return [
    { at: 0, x: 2.3, y: -0.25, rotX: 0.06, rotY: 0, rotZ: 0, scale: 1, lid: 0, beans: 0, bg: '#9A1219', liq: HERO },
    { at: top('#story'), x: -2.5, y: -0.1, rotX: 0.1, rotY: TAU - 0.6, rotZ: 0.14, scale: 1, lid: 0, beans: 1, bg: '#6E0C12', liq: HERO },
    { at: top('#ice'), x: 2.4, y: -0.75, rotX: 0.5, rotY: TAU + 0.35, rotZ: -0.08, scale: 1.12, lid: 1, beans: 0.35, bg: '#2B1611', liq: HERO },
    ...menuKeys,
    { at: top('#visit'), x: -2.7, y: -0.2, rotX: 0.08, rotY: (1 + n) * TAU + 0.3, rotZ: 0.12, scale: 0.9, lid: 0, beans: 0.6, bg: '#9A1219', liq: HERO },
    { at: end, x: 0, y: 0.5, rotX: 0.1, rotY: (2 + n) * TAU, rotZ: 0, scale: 0.62, lid: 0, beans: 1, bg: '#1A0F0B', liq: HERO },
  ];
}

const NUM_KEYS = ['x', 'y', 'rotX', 'rotY', 'rotZ', 'scale', 'lid', 'beans', 'leaves', 'choco', 'zest', 'crumbs'];
const withDefaults = (k) => ({ leaves: 0, choco: 0, zest: 0, crumbs: 0, ...k });
const LIQ_NUMS = ['syrup', 'soft', 'foam', 'swirl'];
const LIQ_COLS = ['bottom', 'mid', 'top', 'swirlCol'];
const pick = (obj, keys) => Object.fromEntries(keys.map((n) => [n, obj[n]]));
let master;

function buildTimeline() {
  if (master) { master.scrollTrigger?.kill(); master.kill(); }
  const K = keyframes().map(withDefaults);
  Object.assign(state, pick(K[0], NUM_KEYS));
  Object.assign(state.liq, pick(K[0].liq, LIQ_NUMS));
  state.bg.set(K[0].bg);
  LIQ_COLS.forEach((c) => state.liq[c].set(K[0].liq[c]));

  master = gsap.timeline({ paused: true });
  for (let i = 1; i < K.length; i++) {
    const a = K[i - 1], b = K[i];
    const opts = { duration: Math.max(0.001, b.at - a.at), ease: b.ease || 'sine.inOut' };
    master.to(state, { ...pick(b, NUM_KEYS), ...opts }, a.at);
    master.to(state.bg, { ...rgb(b.bg), ...opts }, a.at);
    master.to(state.liq, { ...pick(b.liq, LIQ_NUMS), ...opts }, a.at);
    LIQ_COLS.forEach((c) => master.to(state.liq[c], { ...rgb(b.liq[c]), ...opts }, a.at));
  }
  ScrollTrigger.create({ animation: master, start: 0, end: 'max', scrub: 0.8 });
}

// ---------- Teks ----------
function introHero() {
  gsap.from('.hero .anim', { y: 40, autoAlpha: 0, duration: 1.1, ease: 'power3.out', stagger: 0.12, delay: 0.2 });
}

gsap.utils.toArray('.reveal').forEach((el) => {
  gsap.from(el, {
    y: 40, autoAlpha: 0, duration: 1, ease: 'power3.out',
    scrollTrigger: { trigger: el, start: 'top 95%', toggleActions: 'play none none reverse' },
  });
});

// Menu: teks, tab kategori, nomor, dan progress mengikuti item aktif.
const tabs = [...document.querySelectorAll('.menu-tabs button')];
const countEl = document.querySelector('.variant-count');
const barEl = document.querySelector('.menu-progress i');
const pad = (n) => String(n).padStart(2, '0');
let current = -1;
function setVariant(i) {
  if (i === current) return;
  current = i;
  variants.forEach((el, n) => el.classList.toggle('is-active', n === i));
  tabs.forEach((t) => t.classList.toggle('is-active', t.dataset.tab === variants[i].dataset.cat));
  countEl.textContent = `· ${pad(i + 1)} / ${pad(variants.length)}`;
  barEl.style.transform = `scaleX(${(i + 1) / variants.length})`;
}
setVariant(0);
ScrollTrigger.create({
  trigger: '#menu', start: 'top top', end: 'bottom bottom',
  onUpdate: (self) => setVariant(Math.min(variants.length - 1, Math.round(self.progress * (variants.length - 1)))),
});
const scrollToItem = (i) => lenis.scrollTo(menuEl.offsetTop + i * STEP * window.innerHeight, { duration: 1.4 });
tabs.forEach((t) => t.addEventListener('click', () => {
  scrollToItem(variants.findIndex((v) => v.dataset.cat === t.dataset.tab));
}));

// ---------- Tarik menu ke bawah (pull-down) ----------
// Drag ke bawah: panel menu + gelas ikut jari/mouse (dengan efek karet).
// Lepas: kembali ke posisi semula dengan animasi pegas. Tidak mengubah layout/scroll.
(function initMenuPull() {
  const area = document.querySelector('.menu-sticky');
  const panel = document.querySelector('.menu-content');
  const drag = { y: 0 };
  const THRESHOLD = 6;
  let start = null;     // { x, y, id, type }
  let dragging = false;
  let suppressClick = false;

  const render = () => {
    panel.style.transform = drag.y ? `translate3d(0, ${drag.y}px, 0)` : '';
    state.dragPx = drag.y;
  };
  // Efek karet: makin jauh ditarik, makin berat.
  const rubber = (d) => {
    const max = window.innerHeight * 0.38;
    return max * (1 - 1 / ((d * 0.6) / max + 1));
  };

  const onDown = (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    // Di HP, tarik hanya dari panel teks; area gelas tetap scroll biasa.
    if (e.pointerType !== 'mouse' && !panel.contains(e.target)) return;
    start = { x: e.clientX, y: e.clientY, id: e.pointerId };
  };

  const onMove = (e) => {
    if (!start || e.pointerId !== start.id) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    if (!dragging) {
      if (Math.abs(dy) < THRESHOLD && Math.abs(dx) < THRESHOLD) return;
      if (dy <= 0 || Math.abs(dx) > dy) { start = null; return; } // bukan tarikan ke bawah
      dragging = true;
      gsap.killTweensOf(drag);
      area.setPointerCapture(e.pointerId);
      area.classList.add('is-dragging');
      lenis.stop();
    }
    e.preventDefault();
    drag.y = rubber(Math.max(0, dy));
    render();
  };

  const onUp = (e) => {
    if (!start || (e.pointerId !== undefined && e.pointerId !== start.id)) return;
    start = null;
    if (!dragging) return;
    dragging = false;
    suppressClick = true;
    setTimeout(() => { suppressClick = false; }, 0);
    area.classList.remove('is-dragging');
    if (area.hasPointerCapture?.(e.pointerId)) area.releasePointerCapture(e.pointerId);
    lenis.start();
    gsap.to(drag, { y: 0, duration: 1.1, ease: 'elastic.out(1, 0.45)', onUpdate: render, onComplete: render });
  };

  area.addEventListener('pointerdown', onDown);
  area.addEventListener('pointermove', onMove, { passive: false });
  area.addEventListener('pointerup', onUp);
  area.addEventListener('pointercancel', onUp);
  // Di layar sentuh, elemen yang disentuh menangkap pointer otomatis; saat capture
  // dipindah ke area menu, elemen itu memicu lostpointercapture. Abaikan yang itu.
  area.addEventListener('lostpointercapture', (e) => { if (e.target === area) onUp(e); });
  // Klik tombol tab tidak ikut terpicu setelah drag.
  area.addEventListener('click', (e) => {
    if (suppressClick) { e.stopPropagation(); e.preventDefault(); }
  }, true);
  area.addEventListener('dragstart', (e) => e.preventDefault());
})();

lenis.on('scroll', () => { if (!inMenu()) resetInspect(); });
lenis.on('scroll', ({ scroll }) => {
  document.body.classList.toggle('is-scrolled', scroll > window.innerHeight * 0.6);
});

// ---------- Resize ----------
buildTimeline();
let resizeTimer;
window.addEventListener('resize', () => {
  world.resize();
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => { ScrollTrigger.refresh(); buildTimeline(); }, 200);
});

// Untuk cek cepat: tambahkan ?p=3 di URL untuk langsung ke layar ke-3.
const p = parseFloat(new URLSearchParams(location.search).get('p'));
if (!Number.isNaN(p)) {
  requestAnimationFrame(() => lenis.scrollTo(p * window.innerHeight, { immediate: true, force: true }));
}
