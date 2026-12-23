# Ranah Coffee Roaster: web scroll 3D

Situs satu halaman dengan gelas es kopi 3D yang bergerak mengikuti scroll.
Dibuat dengan Three.js (3D), GSAP ScrollTrigger (animasi scroll), Lenis (scroll halus), dan Vite.

## Menjalankan

    npm install
    npm run dev      # buka http://localhost:5173
    npm run build    # hasil siap-upload di folder dist/

Tambahkan `?p=3` di URL untuk langsung ke layar ke-3 (berguna saat mengecek).

## Mengganti aset

| Yang diganti | Caranya |
|---|---|
| Logo di gelas & halaman | Simpan PNG transparan sebagai `public/assets/logo-cream.png`. Kalau logonya masih berlatar merah, simpan sebagai `public/assets/logo-source.png` lalu jalankan `npm run logo`. |
| Foto outlet | Ganti `public/assets/cup-photo.png` |
| Menu (nama, deskripsi, warna kopi, warna latar) | Edit blok `<article class="variant">` di `index.html` (atribut `data-top`, `data-bottom`, `data-bg`) |
| Bentuk/ukuran gelas (saat ini gelas oval/U 12 oz + strawless sip lid) | Konstanta di atas `src/scene.js` (`CUP_H`, `R_TOP`, `R_CURVE`, `Y_CURVE`, `R_BASE`, `LIQ_H`); tutup di fungsi `makeSipLid` |
| Posisi/gerak gelas per section | Fungsi `keyframes()` di `src/main.js` |

## Struktur

- `index.html`: semua teks dan section
- `src/scene.js`: gelas 3D, embun, es batu, tutup, biji kopi
- `src/main.js`: scroll, keyframe animasi, ganti menu
- `src/style.css`: tampilan
