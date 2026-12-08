/* ============================================================
   DAFTAR LAGU BAWAAN
   Taruh file lagu di folder "lagu" (sebelah index.html), lalu
   tulis di sini. Contoh:
   { title:"Judul Lagu", artist:"Mahalini", album:"Nama Album", file:"lagu/judul-lagu.mp3" }
   ============================================================ */
const LAGU = [
  // { title:"Sisa Rasa", artist:"Mahalini", album:"Sisa Rasa", file:"lagu/sisa-rasa.mp3" },
];

const $ = id => document.getElementById(id);
const au = $('au');
let db, lib = [], view = [], filter = null, idx = -1, shuf = false, rep = false, blobUrl = null;

/* ---------- penyimpanan offline (IndexedDB) ---------- */
const req = indexedDB.open('musikku', 1);
req.onupgradeneeded = e => e.target.result.createObjectStore('t', { keyPath: 'id', autoIncrement: true });
req.onsuccess = e => { db = e.target.result; load(); };
req.onerror = () => load();
const store = m => db.transaction('t', m).objectStore('t');

function load() {
  const base = LAGU.map((t, i) => ({ ...t, id: 'f' + i }));
  if (!db) { lib = base; return render(); }
  store('readonly').getAll().onsuccess = e => { lib = [...base, ...e.target.result]; render(); };
}

/* ---------- tambah lagu ---------- */
let pending = [];
$('fl').onchange = e => {
  pending = [...e.target.files];
  $('form').hidden = !pending.length;
};
$('save').onclick = () => {
  if (!pending.length || !db) return;
  const artist = $('art').value.trim() || 'Tanpa artis';
  const album = $('alb').value.trim() || 'Single';
  const s = store('readwrite');
  pending.forEach(f => s.add({ title: f.name.replace(/\.[^.]+$/, ''), artist, album, blob: f }));
  s.transaction.oncomplete = () => {
    pending = []; $('fl').value = ''; $('form').hidden = true; load();
  };
};
function del(id, ev) {
  ev.stopPropagation();
  if (typeof id !== 'number' || !confirm('Hapus lagu ini dari perpustakaan?')) return;
  store('readwrite').delete(id).onsuccess = load;
}

/* ---------- tampilan ---------- */
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function grad(name) {
  let h = 0; for (const c of name) h = (h * 31 + c.charCodeAt(0)) % 360;
  return `linear-gradient(135deg,hsl(${h},70%,55%),hsl(${(h + 60) % 360},70%,40%))`;
}

function render() {
  const groups = {};
  lib.forEach(t => (groups[t.artist + '||' + t.album] ||= []).push(t));
  let h = `<div class="alb ${filter ? '' : 'on'}" data-k=""><div class="mini" style="background:var(--card)">♫</div><div><b>Semua lagu</b><small>${lib.length} lagu</small></div></div>`;
  Object.keys(groups).sort().forEach(k => {
    const [a, b] = k.split('||');
    h += `<div class="alb ${filter === k ? 'on' : ''}" data-k="${esc(k)}"><div class="mini" style="background:${grad(b)}">${esc(b[0].toUpperCase())}</div><div><b>${esc(b)}</b><small>${esc(a)} · ${groups[k].length}</small></div></div>`;
  });
  $('albums').innerHTML = h;
  $('albums').querySelectorAll('.alb').forEach(el => el.onclick = () => { filter = el.dataset.k || null; idx = -1; render(); });

  view = filter ? lib.filter(t => t.artist + '||' + t.album === filter) : lib;
  $('listTitle').textContent = filter ? filter.split('||').reverse().join(' — ') : 'Semua lagu';
  const cur = idx >= 0 && view[idx] ? view[idx].id : null;
  $('tracks').innerHTML = view.length ? view.map((t, i) =>
    `<div class="trk ${t.id === cur ? 'on' : ''}" data-i="${i}"><span class="n">${t.id === cur && !au.paused ? '♪' : i + 1}</span><div class="t"><b>${esc(t.title)}</b><br><small>${esc(t.artist)} · ${esc(t.album)}</small></div><button class="x" data-id="${t.id}">✕</button></div>`
  ).join('') : '<p class="empty">Belum ada lagu. Klik “＋ Tambah lagu” di kiri.</p>';
  $('tracks').querySelectorAll('.trk').forEach(el => {
    el.onclick = () => play(+el.dataset.i);
    el.querySelector('.x').onclick = ev => del(isNaN(el.querySelector('.x').dataset.id) ? el.querySelector('.x').dataset.id : +el.querySelector('.x').dataset.id, ev);
  });
}

/* ---------- pemutar ---------- */
function play(i) {
  const t = view[i]; if (!t) return;
  idx = i;
  if (blobUrl) { URL.revokeObjectURL(blobUrl); blobUrl = null; }
  if (t.blob) { blobUrl = URL.createObjectURL(t.blob); au.src = blobUrl; } else au.src = t.file;
  au.play().catch(() => {});
  $('title').textContent = t.title;
  $('sub').textContent = t.artist + ' · ' + t.album;
  $('cover').style.background = grad(t.album);
  $('cover').textContent = t.album[0].toUpperCase();
  render();
}
const next = () => { if (view.length) play(shuf ? Math.floor(Math.random() * view.length) : (idx + 1) % view.length); };
const prev = () => { if (!view.length) return; if (au.currentTime > 3) au.currentTime = 0; else play((idx - 1 + view.length) % view.length); };

$('pp').onclick = () => { if (!au.src) { if (view.length) play(0); } else au.paused ? au.play() : au.pause(); };
$('next').onclick = next;
$('prev').onclick = prev;
$('sh').onclick = () => { shuf = !shuf; $('sh').classList.toggle('active', shuf); };
$('rp').onclick = () => { rep = !rep; $('rp').classList.toggle('active', rep); };
$('vol').oninput = e => au.volume = e.target.value;
$('seek').oninput = e => { if (au.duration) au.currentTime = e.target.value / 100 * au.duration; };

au.onplay = () => { $('pp').textContent = '⏸'; render(); };
au.onpause = () => { $('pp').textContent = '▶'; render(); };
au.onended = () => { if (rep) play(idx); else if (shuf || idx < view.length - 1) next(); };
const fmt = s => isFinite(s) ? Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0') : '0:00';
au.ontimeupdate = () => {
  $('cur').textContent = fmt(au.currentTime);
  $('dur').textContent = fmt(au.duration);
  $('seek').value = au.duration ? au.currentTime / au.duration * 100 : 0;
};

load();
