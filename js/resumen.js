// Resumen del año (pestaña Análisis): tu año en números y una imagen para compartir o guardar.

function yearStats(year) {
  const t = today();
  const inYear = d => d.startsWith(year) && d <= t;
  const movs = db.movements.filter(m => inYear(m.date));
  const gastos = movs.filter(isGasto);
  const sum = list => list.reduce((s, m) => s + m.amount, 0);
  const ing = sum(movs.filter(m => m.type === 'ingreso')), gas = sum(gastos);
  const sav = db.savings.filter(s => inYear(s.date));
  const ahorro = sav.reduce((s, x) => s + (x.type === 'deposito' ? x.amount : -x.amount), 0);

  // por categoría y por mes
  const byCat = {}, byMonth = {};
  gastos.forEach(m => { byCat[m.cat] = (byCat[m.cat] || 0) + m.amount; });
  const month = ym => byMonth[ym] || (byMonth[ym] = { ym, ing: 0, gas: 0, aho: 0 });
  movs.forEach(m => { const x = month(m.date.slice(0, 7)); if (m.type === 'ingreso') x.ing += m.amount; else if (isGasto(m)) x.gas += m.amount; });
  sav.forEach(s => { month(s.date.slice(0, 7)).aho += s.type === 'deposito' ? s.amount : -s.amount; });
  const months = Object.values(byMonth).sort((a, b) => a.ym.localeCompare(b.ym));
  const maxBy = (list, f) => list.reduce((best, x) => (best === null || f(x) > f(best) ? x : best), null);
  const topCat = maxBy(Object.entries(byCat), e => e[1]);
  const peakMonth = maxBy(months.filter(x => x.gas), x => x.gas);
  const saverMonth = months.some(x => x.aho > 0) ? maxBy(months, x => x.aho) : maxBy(months, x => x.ing - x.gas);

  // antojo: el gasto que más se repite (sin cuotas ni fijos)
  const groups = {};
  gastos.filter(m => m.note && !m.rec && !m.cuota && !/\d+\s*\/\s*\d+\s*$/.test(m.note)).forEach(m => {
    const k = norm(m.note);
    const g = groups[k] || (groups[k] = { note: m.note, cat: m.cat, n: 0, total: 0 });
    g.n++; g.total += m.amount;
  });
  const fav = maxBy(Object.values(groups).filter(g => g.n >= 2), g => g.n * 1e12 + g.total);

  return {
    year, ing, gas, ahorro, nMov: movs.length + sav.length, monthsCount: months.filter(x => x.gas).length,
    topCat: topCat && { cat: catOf(topCat[0]), amount: topCat[1], pct: gas ? Math.round(topCat[1] / gas * 100) : 0 },
    peakMonth, saverMonth, fav,
  };
}
const monthOnly = ym => monthName(ym).split(' ')[0];

function renderYear() {
  const s = yearStats(cur.slice(0, 4));
  $('yearTitle').textContent = `🎉 Tu ${s.year}`;
  if (!s.nMov) { $('yearBox').innerHTML = '<div class="empty">Aún no hay movimientos este año</div>'; $('yearShare').hidden = true; return; }
  $('yearShare').hidden = false;
  const avg = s.monthsCount ? Math.round(s.gas / s.monthsCount) : 0;
  const tile = (e, lbl, val, sub = '') => `<div class="ytile"><div class="ye">${e}</div><div class="lbl">${lbl}</div><div class="val">${val}</div>${sub ? `<div class="ysub">${sub}</div>` : ''}</div>`;
  $('yearBox').innerHTML = `<div class="ygrid">
    ${tile('💸', 'Gastaste', clp.format(s.gas), `≈ ${clp.format(avg)} al mes`)}
    ${tile('🐷', 'Juntaste', clp.format(s.ahorro), 'en tus fondos de ahorro')}
    ${s.topCat ? tile(s.topCat.cat.e, 'Donde más gastaste', s.topCat.cat.name, `${clp.format(s.topCat.amount)} · ${s.topCat.pct}%`) : ''}
    ${s.saverMonth ? tile('🏆', 'Tu mes más ahorrador', monthOnly(s.saverMonth.ym), s.saverMonth.aho > 0 ? `${clp.format(s.saverMonth.aho)} ahorrados` : 'el de mejor saldo') : ''}
    ${s.peakMonth ? tile('🔥', 'Tu mes de más gasto', monthOnly(s.peakMonth.ym), clp.format(s.peakMonth.gas)) : ''}
    ${s.fav ? tile('😅', 'Tu antojo más repetido', esc(s.fav.note), `${s.fav.n} veces · ${clp.format(s.fav.total)}`) : ''}
  </div><p class="hint">${s.nMov} movimientos registrados en ${s.year}${s.year === today().slice(0, 4) ? ' hasta hoy' : ''}.</p>`;
}

// ---------- imagen para compartir ----------
async function yearImage(s) {
  const W = 1080, H = 1350, c = document.createElement('canvas');
  c.width = W; c.height = H;
  const x = c.getContext('2d');
  try { await Promise.all(['500', '700'].map(w => document.fonts.load(`${w} 40px Quicksand`))); } catch {}
  const font = (w, px) => `${w} ${px}px Quicksand, system-ui, sans-serif`;
  const g = x.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, '#e8368f'); g.addColorStop(1, '#ff7ebd');
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  // brillitos
  x.fillStyle = 'rgba(255,255,255,.55)'; x.font = font(700, 34);
  [[90, 120], [960, 170], [140, 1230], [980, 1150], [880, 640], [70, 700]].forEach(([a, b], i) => x.fillText(i % 2 ? '✦' : '✧', a, b));
  x.textAlign = 'center'; x.fillStyle = '#fff';
  x.font = font(700, 76); x.fillText(`Mi ${s.year} ✨`, W / 2, 170);
  x.font = font(500, 34); x.fillStyle = 'rgba(255,255,255,.85)'; x.fillText('en Mis Gastos', W / 2, 225);
  const rows = [
    ['💸', 'Gasté', clp.format(s.gas)],
    ['🐷', 'Junté', clp.format(s.ahorro)],
    s.topCat && [s.topCat.cat.e, 'Donde más gasté', `${s.topCat.cat.name} · ${s.topCat.pct}%`],
    s.saverMonth && ['🏆', 'Mi mes más ahorrador', monthOnly(s.saverMonth.ym)],
    s.fav && ['😅', 'Mi antojo más repetido', `${s.fav.note.slice(0, 22)} · ${s.fav.n} veces`],
  ].filter(Boolean);
  const top = 290, gap = (H - top - 120) / rows.length;
  rows.forEach(([e, lbl, val], i) => {
    const y = top + i * gap, h = gap - 26;
    x.fillStyle = 'rgba(255,255,255,.18)';
    x.beginPath(); x.roundRect(70, y, W - 140, h, 36); x.fill();
    x.textAlign = 'left'; x.font = font(700, 70); x.fillStyle = '#fff';
    x.fillText(e, 110, y + h / 2 + 25);
    x.font = font(500, 32); x.fillStyle = 'rgba(255,255,255,.9)'; x.fillText(lbl, 230, y + h / 2 - 16);
    x.font = font(700, 50); x.fillStyle = '#fff'; x.fillText(val, 230, y + h / 2 + 42);
  });
  x.textAlign = 'center'; x.font = font(500, 28); x.fillStyle = 'rgba(255,255,255,.85)';
  x.fillText('💖 hecho con Mis Gastos', W / 2, H - 60);
  return new Promise(res => c.toBlob(res, 'image/png'));
}
$('yearShare').onclick = async () => {
  const s = yearStats(cur.slice(0, 4));
  const blob = await yearImage(s);
  const file = new File([blob], `mi-${s.year}.png`, { type: 'image/png' });
  try {
    if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: `Mi ${s.year}` }); return; }
  } catch (e) { if (e.name === 'AbortError') return; }
  download(file.name, blob, 'image/png');
  toast('Imagen guardada');
};
