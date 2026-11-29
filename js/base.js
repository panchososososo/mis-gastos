// Catálogos, utilidades de formato/fechas y avisos (toast, brillitos)
// ---------- catálogos ----------
const CATS_EGRESO = [
  { id: 'comida',     name: 'Comida',     e: '🍔' },
  { id: 'super',      name: 'Súper',      e: '🛍️' },
  { id: 'transporte', name: 'Transporte', e: '🚌' },
  { id: 'casa',       name: 'Casa',       e: '🏡' },
  { id: 'servicios',  name: 'Servicios',  e: '💡' },
  { id: 'deuda',      name: 'Deuda',      e: '💳' },
  { id: 'salud',      name: 'Salud',      e: '💊' },
  { id: 'ocio',       name: 'Ocio',       e: '🥂' },
  { id: 'cuidado',    name: 'Ropa y cuidado', e: '💅' },
  { id: 'mascotas',   name: 'Mascotas',   e: '🐾' },
  { id: 'educacion',  name: 'Educación',  e: '📚' },
  { id: 'suscrip',    name: 'Suscrip.',   e: '📱' },
  { id: 'regalos',    name: 'Regalos',    e: '🎀' },
  { id: 'efectivo',   name: 'Efectivo',   e: '💵' },
  { id: 'depa',       name: 'Depa (inversión)', e: '🏢' },
  { id: 'ahorro',     name: 'Ahorro',     e: '🐷' },
  { id: 'otros',      name: 'Otros',      e: '📦' },
];
const CATS_INGRESO = [
  { id: 'sueldo',       name: 'Sueldo',        e: '💖' },
  { id: 'saldo',        name: 'Saldo anterior', e: '↩️' },
  { id: 'devoluciones', name: 'Devoluciones',  e: '🔁' },
  { id: 'otros_ing',    name: 'Otros',         e: '➕' },
];
const ALL_CATS = Object.fromEntries([...CATS_EGRESO, ...CATS_INGRESO].map(c => [c.id, c]));
const catOf = id => ALL_CATS[id] || ALL_CATS.otros;
const NO_GASTO = ['ahorro', 'depa']; // egresos que son ahorro/inversión: no cuentan para el presupuesto
const DEFAULT_FUNDS =['Cuenta de Ahorro', 'Otros'];

const KEY = 'gastos.v2';
const clp = new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP', maximumFractionDigits: 0 });
const $ = id => document.getElementById(id);
const newId = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now() + Math.random()));

const today = () => new Date().toLocaleDateString('sv-SE'); // YYYY-MM-DD local

function shiftMonth(ym, d) {
  const [y, m] = ym.split('-').map(Number);
  const dt = new Date(y, m - 1 + d, 1);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
}
function monthName(ym) {
  const [y, m] = ym.split('-').map(Number);
  const s = new Date(y, m - 1, 1).toLocaleDateString('es-CL', { month: 'long' }) + ' ' + y;
  return s[0].toUpperCase() + s.slice(1);
}
const fmtDay = d => new Date(d + 'T12:00').toLocaleDateString('es-CL', { weekday: 'short', day: 'numeric' });
const fmtDate = d => new Date(d + 'T12:00').toLocaleDateString('es-CL', { day: 'numeric', month: 'short', year: '2-digit' });
const parseAmount = s => parseInt(String(s).replace(/\D/g, ''), 10) || 0;
const capFirst = s => { s = String(s || '').trim(); return s ? s[0].toLocaleUpperCase('es') + s.slice(1) : s; };
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const byDateDesc = (a, b) => b.date.localeCompare(a.date) || (b.created || 0) - (a.created || 0);
const pad = n => String(n).padStart(2, '0');
const daysIn = (y, m) => new Date(y, m, 0).getDate(); // m: 1-12
// fecha en el mes ym con el día dado (ajustado si el mes es más corto)
const dateIn = (ym, day) => { const [y, m] = ym.split('-').map(Number); return `${ym}-${pad(Math.min(day, daysIn(y, m)))}`; };
// suma k meses a una fecha conservando el día cuando se puede
const addMonths = (d, k) => dateIn(shiftMonth(d.slice(0, 7), k), Number(d.slice(8, 10)));
const shortMonth = ym => { const [y, m] = ym.split('-').map(Number); return new Date(y, m - 1, 1).toLocaleDateString('es-CL', { month: 'short' }).replace('.', '') + ' ' + y; };

const monthsBetween = (a, b) => { const [ay, am] = a.split('-').map(Number), [by, bm] = b.split('-').map(Number); return (by - ay) * 12 + (bm - am); };

const kfmt = n => n >= 1e6 ? (n / 1e6).toFixed(n >= 1e7 ? 0 : 1).replace('.', ',') + 'M' : n >= 1e3 ? Math.round(n / 1e3) + 'k' : String(n);

const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

const addDays = (d, k) => { const x = new Date(d + 'T12:00'); x.setDate(x.getDate() + k); return x.toLocaleDateString('sv-SE'); };
const fmtDM = d => new Date(d + 'T12:00').toLocaleDateString('es-CL', { day: 'numeric', month: 'short' }).replace('.', '');

function download(name, content, type) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([content], { type }));
  a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

function lsGet(k) { try { return localStorage.getItem(k); } catch { return null; } }
function lsSet(k, v) { try { localStorage.setItem(k, v); } catch {} }
const daysSince = d => Math.floor((new Date(today() + 'T12:00') - new Date(d + 'T12:00')) / 864e5);

// ---------- brillitos ----------
(function makeSparkles() {
  const chars = ['✦', '✧', '⋆', '✦', '✨', '♡'];
  let html = '';
  for (let i = 0; i < 22; i++) {
    html += `<span style="left:${Math.random() * 100}%;top:${Math.random() * 100}%;font-size:${10 + Math.random() * 14}px;animation-delay:${(Math.random() * 3.2).toFixed(2)}s;animation-duration:${(2.4 + Math.random() * 2).toFixed(2)}s">${chars[i % chars.length]}</span>`;
  }
  $('sparkles').innerHTML = html;
})();
function burst() {
  const r = $('fab').getBoundingClientRect();
  const x = r.left + r.width / 2, y = r.top + r.height / 2;
  const chars = ['✨', '💖', '✦', '🌸', '💕', '✧'];
  for (let i = 0; i < 14; i++) {
    const s = document.createElement('span');
    const ang = Math.PI + (Math.random() - .5) * Math.PI * 1.4; // hacia arriba-izquierda
    const dist = 60 + Math.random() * 90;
    s.className = 'burst';
    s.textContent = chars[i % chars.length];
    s.style.left = x + 'px'; s.style.top = y + 'px';
    s.style.setProperty('--dx', Math.cos(ang) * dist + 'px');
    s.style.setProperty('--dy', (Math.sin(ang) * dist - 40) + 'px');
    document.body.appendChild(s);
    setTimeout(() => s.remove(), 950);
  }
}

let tt;
function toast(msg) {
  if (/guardad|actualizad|importad/i.test(msg)) burst();
  const t = $('toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(tt); tt = setTimeout(() => t.classList.remove('show'), 2000);
}

// ---------- comunes ----------
document.addEventListener('input', e => {
  if (!e.target.classList.contains('money')) return;
  const n = parseAmount(e.target.value); e.target.value = n ? clp.format(n) : '';
});
document.querySelectorAll('[data-close]').forEach(b => b.onclick = () => b.closest('dialog').close());
