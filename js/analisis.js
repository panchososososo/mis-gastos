// Pestaña Análisis: gráfico, comparación y buscador
// ---------- análisis: gráfico, comparación y buscador ----------

function renderChart() {
  const months = [...Array(6)].map((_, i) => monthTotals(shiftMonth(cur, i - 5)));
  const max = Math.max(1, ...months.flatMap(t => [t.ing, t.gas, t.aho]));
  const W = 320, H = 170, top = 14, base = 140, gw = W / 6, bw = 12;
  const series = [['ing', 'var(--pos)', 'Ingresos'], ['gas', 'var(--accent)', 'Gastos'], ['aho', 'var(--accent-2)', 'Ahorro e inversión']];
  let svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Ingresos, gastos y ahorro de los últimos 6 meses">`;
  [0.5, 1].forEach(f => { const y = base - (base - top) * f;
    svg += `<line x1="0" x2="${W}" y1="${y}" y2="${y}" style="stroke:var(--border)" stroke-dasharray="3 3"/>
      <text x="${W}" y="${y - 3}" text-anchor="end" style="fill:var(--muted);font-size:9px">${kfmt(Math.round(max * f))}</text>`; });
  months.forEach((t, i) => {
    const x0 = i * gw + (gw - bw * 3 - 4) / 2;
    series.forEach(([k, color, label], j) => {
      const h = Math.max(t[k] ? 2 : 0, (base - top) * t[k] / max);
      svg += `<rect x="${x0 + j * (bw + 2)}" y="${base - h}" width="${bw}" height="${h}" rx="3" style="fill:${color}"><title>${label} ${shortMonth(t.ym)}: ${clp.format(t[k])}</title></rect>`;
    });
    const sel = t.ym === cur;
    svg += `<text x="${i * gw + gw / 2}" y="${base + 16}" text-anchor="middle" style="fill:${sel ? 'var(--accent)' : 'var(--muted)'};font-size:11px;font-weight:${sel ? 700 : 500}">${shortMonth(t.ym).split(' ')[0]}</text>`;
  });
  $('chart').innerHTML = svg + `<line x1="0" x2="${W}" y1="${base}" y2="${base}" style="stroke:var(--border)"/></svg>`;
  const withData = months.filter(t => t.gas || t.ing);
  const avg = withData.length ? withData.reduce((s, t) => s + t.gas, 0) / withData.length : 0;
  $('avgInfo').innerHTML = `<span>Promedio de gastos</span><span><b>${clp.format(Math.round(avg))}</b> / mes</span>`;
}
function renderCompare() {
  const prev = shiftMonth(cur, -1);
  $('cmpTitle').textContent = `${monthName(cur)} vs ${monthName(prev).split(' ')[0].toLowerCase()}`;
  const byCat = ym => { const s = {}; db.movements.filter(m => isGasto(m) && m.date.startsWith(ym)).forEach(m => s[m.cat] = (s[m.cat] || 0) + m.amount); return s; };
  const a = byCat(cur), b = byCat(prev);
  const ta = Object.values(a).reduce((x, y) => x + y, 0), tb = Object.values(b).reduce((x, y) => x + y, 0);
  const delta = (now, before) => {
    if (!before && !now) return '';
    if (!before) return '<span class="up">nuevo</span>';
    const d = now - before, p = Math.round(d / before * 100);
    if (!d) return '<span style="color:var(--muted)">igual</span>';
    return `<span class="${d > 0 ? 'up' : 'down'}">${d > 0 ? '▲' : '▼'} ${Math.abs(p)}% (${d > 0 ? '+' : '−'}${clp.format(Math.abs(d))})</span>`;
  };
  $('cmpTotal').innerHTML = `<div class="budget-info" style="font-size:14px;margin:0 0 10px"><span>Gastos totales: <b style="color:var(--text)">${clp.format(ta)}</b></span><span>${delta(ta, tb)}</span></div>`;
  const ids = [...new Set([...Object.keys(a), ...Object.keys(b)])]
    .sort((x, y) => Math.abs((a[y] || 0) - (b[y] || 0)) - Math.abs((a[x] || 0) - (b[x] || 0)));
  $('cmpList').innerHTML = ids.length ? ids.map(id => {
    const c = catOf(id);
    return `<div class="list-item"><div class="emoji">${c.e}</div>
      <div><div>${c.name}</div><div class="meta">antes ${clp.format(b[id] || 0)}</div></div>
      <div style="text-align:right"><div class="amt">${clp.format(a[id] || 0)}</div><div style="font-size:12px">${delta(a[id] || 0, b[id] || 0)}</div></div></div>`;
  }).join('') : '<div class="empty">Sin gastos en estos dos meses</div>';
}

function renderSearch() {
  const q = norm($('q').value);
  if (!q) { $('qResults').innerHTML = ''; return; }
  const hits = db.movements.filter(m => norm(m.note).includes(q) || norm(catOf(m.cat).name).includes(q)).sort(byDateDesc);
  if (!hits.length) { $('qResults').innerHTML = '<div class="empty">Sin resultados</div>'; return; }
  const year = cur.slice(0, 4);
  const sumOf = list => list.reduce((s, m) => s + (m.type === 'ingreso' ? -m.amount : m.amount), 0);
  const inYear = hits.filter(m => m.date.startsWith(year)), inMonth = hits.filter(m => m.date.startsWith(cur));
  const monthsWith = new Set(inYear.map(m => m.date.slice(0, 7))).size || 1;
  $('qResults').innerHTML = `<div class="q-sum"><b>${hits.length}</b> movimientos ·
      ${monthName(cur).split(' ')[0]}: <b>${clp.format(sumOf(inMonth))}</b> · ${year}: <b>${clp.format(sumOf(inYear))}</b>
      <span style="color:var(--muted)">(≈ ${clp.format(Math.round(sumOf(inYear) / monthsWith))}/mes)</span> · Total: <b>${clp.format(sumOf(hits))}</b></div>`
    + hits.slice(0, 40).map(m => {
      const c = catOf(m.cat), inc = m.type === 'ingreso';
      return `<div class="list-item"><div class="emoji">${c.e}</div>
        <div><div>${m.note ? esc(m.note) : c.name}${m.tc ? '<span class="badge">💳 TC</span>' : ''}</div><div class="meta">${c.name} · ${fmtDate(m.date)}</div></div>
        <div style="text-align:right"><div class="amt ${inc ? 'pos' : ''}">${inc ? '+' : ''}${clp.format(m.amount)}</div>
        <button data-edit="${m.id}">Editar</button></div></div>`;
    }).join('') + (hits.length > 40 ? `<div class="empty">… y ${hits.length - 40} más</div>` : '');
}
function renderAna() { renderChart(); renderCompare(); renderSearch(); }
$('q').addEventListener('input', renderSearch);
$('qResults').onclick = e => { const b = e.target.closest('[data-edit]'); if (b) openMove(db.movements.find(x => x.id === b.dataset.edit)); };
