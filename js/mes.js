// Pestaña Mes: resumen, pendientes, me deben, rápidos, movimientos y aviso de respaldo
// ---------- render: mes ----------
function renderMes() {
  $('monthLabel').textContent = monthName(cur);
  const items = db.movements.filter(m => m.date.startsWith(cur)).sort(byDateDesc);
  const sum = f => items.filter(f).reduce((s, m) => s + m.amount, 0);
  const tin = sum(m => m.type === 'ingreso');
  const tout = sum(m => m.type === 'egreso');
  const spent = sum(m => m.type === 'egreso' && !NO_GASTO.includes(m.cat));
  const bal = tin - tout;
  $('tIn').textContent = clp.format(tin);
  $('tOut').textContent = clp.format(tout);
  $('tBal').textContent = clp.format(bal);
  $('tBal').className = 'val ' + (bal < 0 ? 'neg' : 'pos');
  $('total').textContent = clp.format(spent);
  const tcItems = items.filter(m => m.type === 'egreso' && m.tc);
  $('tcInfo').innerHTML = `<span>💳 Con tarjeta de crédito</span><span><b>${clp.format(tcItems.reduce((s, m) => s + m.amount, 0))}</b> · ${tcItems.length} mov.</span>`;

  const b = db.budget;
  if (b > 0) {
    const pct = spent / b;
    const cls = pct > 1 ? 'over' : pct >= 0.8 ? 'near' : '';
    let alert = '';
    if (pct > 1) alert = `<div class="alert over">⚠️ Te pasaste por ${clp.format(spent - b)}</div>`;
    else if (pct >= 0.8) alert = `<div class="alert near">Ojo: llevas el ${Math.round(pct * 100)}% del presupuesto</div>`;
    $('budgetBox').innerHTML = `<div class="bar ${cls}"><div style="width:${Math.min(pct, 1) * 100}%"></div></div>
      <div class="budget-info"><span>Presupuesto ${clp.format(b)}</span><span>${pct <= 1 ? 'Quedan ' + clp.format(b - spent) : ''}</span></div>${alert}`;
  } else {
    $('budgetBox').innerHTML = `<div class="budget-info"><span>Sin presupuesto definido</span></div>`;
  }

  // por categoría (con su presupuesto si tiene)
  const sums = {};
  items.filter(m => m.type === 'egreso').forEach(m => sums[m.cat] = (sums[m.cat] || 0) + m.amount);
  Object.keys(db.catBudgets).forEach(id => { if (!(id in sums)) sums[id] = 0; });
  const rows = Object.entries(sums).sort((a, b) => b[1] - a[1]);
  const max = Math.max(1, ...rows.map(r => r[1]));
  const overCats = [];
  $('byCat').innerHTML = rows.length ? rows.map(([id, v]) => {
    const c = catOf(id), lim = db.catBudgets[id];
    if (lim) {
      const pct = v / lim, cls = pct > 1 ? 'over' : pct >= 0.8 ? 'near' : '';
      if (pct > 1) overCats.push(c.name);
      const extra = pct > 1 ? `<span class="neg"> · +${clp.format(v - lim)}</span>` : `<span style="color:var(--muted)"> · quedan ${clp.format(lim - v)}</span>`;
      return `<div class="cat-row" data-catf="${id}"><div class="emoji">${c.e}</div><div class="name">${c.name}${extra}</div>
        <div class="amount">${clp.format(v)} <span style="color:var(--muted);font-weight:500">/ ${clp.format(lim)}</span></div>
        <div class="bar ${cls}"><div style="width:${Math.min(pct, 1) * 100}%"></div></div></div>`;
    }
    return `<div class="cat-row" data-catf="${id}"><div class="emoji">${c.e}</div><div class="name">${c.name}
      <span style="color:var(--muted)">· ${tout ? Math.round(v / tout * 100) : 0}%</span></div>
      <div class="amount">${clp.format(v)}</div>
      <div class="bar"><div style="width:${v / max * 100}%"></div></div></div>`;
  }).join('') : '<div class="empty">Sin egresos este mes</div>';
  if (overCats.length) $('budgetBox').insertAdjacentHTML('beforeend',
    `<div class="alert over">⚠️ Te pasaste en ${overCats.join(', ').replace(/, ([^,]*)$/, ' y $1')}</div>`);

  renderPending();
  renderQuick();
  renderBackupBanner();

  // filtro por categoría: botón con la elegida; la lista se arma al abrirla (openCatFilter)
  $('catFilterBtn').innerHTML = catFilter === 'all' ? '<span>🗂️ Todas las categorías</span><b>▾</b>'
    : `<span>${catOf(catFilter).e} ${catLabel(catOf(catFilter))}</span><b>▾</b>`;
  $('catFilterBtn').classList.toggle('on', catFilter !== 'all');

  const shown = items.filter(m => (typeFilter === 'all' || m.type === typeFilter) && (tcFilter === 'all' || (tcFilter === 'tc' ? m.tc : (m.type === 'egreso' && !m.tc)))
    && (catFilter === 'all' || m.cat === catFilter));
  const filtered = typeFilter !== 'all' || tcFilter !== 'all' || catFilter !== 'all';
  $('typeChip').hidden = typeFilter === 'all';
  $('typeChip').textContent = typeFilter === 'ingreso' ? '💖 Solo ingresos  ✕' : '💸 Solo egresos  ✕';
  document.querySelectorAll('[data-tf]').forEach(t => t.classList.toggle('sel', t.dataset.tf === typeFilter));
  const emptyMsg = filtered ? 'Sin movimientos con este filtro' : 'Toca + para agregar un movimiento';
  const net = shown.reduce((s, m) => s + (m.type === 'ingreso' ? -m.amount : m.amount), 0);
  $('filterSum').hidden = !filtered || !shown.length;
  $('filterSum').innerHTML = `<span>${shown.length} ${shown.length === 1 ? 'movimiento' : 'movimientos'}</span><span>Total <b>${clp.format(Math.abs(net))}</b>${net < 0 && typeFilter !== 'ingreso' ? ' (ingreso)' : ''}</span>`;
  $('list').innerHTML = shown.length ? shown.map(m => {
    const c = catOf(m.cat), inc = m.type === 'ingreso';
    return `<div class="list-item tap" data-edit="${m.id}"><div class="emoji">${c.e}</div>
      <div><div>${m.note ? esc(m.note) : c.name}${tcBadge(m)}${oweBadge(m)}</div><div class="meta">${c.name} · ${fmtDay(m.date)}</div></div>
      <div style="text-align:right"><div class="amt ${inc ? 'pos' : ''}">${inc ? '+' : ''}${clp.format(m.amount)}</div></div></div>`;
  }).join('') : `<div class="empty">${emptyMsg}</div>`;
  renderOwed();
  document.querySelectorAll('#tcFilter button').forEach(b => b.classList.toggle('sel', b.dataset.f === tcFilter));
}

function renderOwed() {
  const gs = owedByPerson();
  $('oweCard').hidden = !gs.length;
  if (!gs.length) return;
  $('oweTotal').textContent = clp.format(gs.reduce((s, g) => s + g.total, 0));
  $('oweTotal').classList.add('no-spark');
  $('oweList').innerHTML = gs.map((g, i) => `<div class="owe-person">
      <div class="owe-head"><div class="emoji">👯</div>
        <div><b>${esc(g.who)}</b><div class="meta">${g.items.length} ${g.items.length === 1 ? 'gasto' : 'gastos'}</div></div>
        <div style="text-align:right"><div class="amt">${clp.format(g.total)}</div>
          <div class="pend-actions"><button class="ok" data-paidall="${i}">✓ Me pagó</button></div></div></div>
      <details><summary>Ver detalle</summary>${g.items.sort(byDateDesc).map(m => `<div class="list-item"><div class="emoji">${catOf(m.cat).e}</div>
        <div><div>${esc(m.note || catOf(m.cat).name)}</div><div class="meta">${fmtDate(m.date)} · gasto ${clp.format(m.amount)}</div></div>
        <div style="text-align:right"><div class="amt">${clp.format(m.owed.amount)}</div>
          <div class="pend-actions"><button class="skip" data-paidone="${m.id}">✓ Pagó este</button></div></div></div>`).join('')}</details>
    </div>`).join('');
}
let paying = null; // { who, items }
function askPaid(who, items) {
  paying = { who, items };
  const total = items.reduce((s, m) => s + m.owed.amount, 0);
  $('pdTitle').textContent = `¿${who} te pagó?`;
  $('pdText').innerHTML = `${items.length === 1 ? `"${esc(items[0].note || catOf(items[0].cat).name)}"` : `${items.length} gastos`} · <b>${clp.format(total)}</b>
    <p class="hint">Si registras el ingreso, queda como <b>Devoluciones</b> con fecha de hoy, igual que en tu Excel.</p>`;
  $('dlgPaid').showModal();
}
function markPaid(withIncome) {
  const { who, items } = paying, t = today();
  const total = items.reduce((s, m) => s + m.owed.amount, 0);
  items.forEach(m => { m.owed.paid = true; m.owed.paidOn = t; });
  if (withIncome) db.movements.push({ id: newId(), created: Date.now(), type: 'ingreso', cat: 'devoluciones', amount: total, date: t, note: `Devolución ${who}`, tc: false });
  save(); $('dlgPaid').close(); render();
  toast(withIncome ? `Devolución de ${who} guardada` : 'Marcado como pagado');
}
$('pdIncome').onclick = () => markPaid(true);
$('pdOnly').onclick = () => markPaid(false);
$('oweList').onclick = e => {
  const all = e.target.closest('[data-paidall]'), one = e.target.closest('[data-paidone]');
  if (all) { const g = owedByPerson()[+all.dataset.paidall]; askPaid(g.who, g.items); }
  else if (one) { const m = db.movements.find(x => x.id === one.dataset.paidone); askPaid(m.owed.who, [m]); }
};

function renderPending() {
  const list = pendingFor(cur);
  $('pendCard').hidden = !list.length;
  $('pendList').innerHTML = list.map(r => {
    const c = catOf(r.cat), inc = r.type === 'ingreso';
    return `<div class="list-item"><div class="emoji">${c.e}</div>
      <div><div>${esc(r.note)}${tcBadge(r)}</div><div class="meta">${c.name} · día ${r.day}</div></div>
      <div style="text-align:right"><div class="amt ${inc ? 'pos' : ''}">${inc ? '+' : ''}${clp.format(r.amount)}</div>
      <div class="pend-actions"><button class="skip" data-skip="${r.id}">Omitir</button><button class="ok" data-confirm="${r.id}">✓ Confirmar</button></div></div></div>`;
  }).join('');
}
$('pendList').onclick = e => {
  const c = e.target.closest('[data-confirm]'), s = e.target.closest('[data-skip]');
  if (c) {
    const r = db.recurring.find(x => x.id === c.dataset.confirm);
    openMove(null, { type: r.type, cat: r.cat, amount: r.amount, note: r.note, tc: r.tc, cardId: r.cardId, date: dateIn(cur, r.day), rec: r.id, title: 'Confirmar gasto fijo' });
  } else if (s) {
    db.skipped.push(s.dataset.skip + '|' + cur); save(); render(); toast('Omitido este mes');
  }
};

function renderQuick() {
  const items = quickItems();
  $('quickCard').hidden = !items.length;
  $('quickList').innerHTML = items.map((m, i) =>
    `<button data-q="${i}">${catOf(m.cat).e} ${esc(capFirst(m.note))}</button>`).join('');
  $('quickList').onclick = e => {
    const b = e.target.closest('[data-q]'); if (!b) return;
    const m = items[+b.dataset.q];
    openMove(null, { type: 'egreso', cat: m.cat, amount: 0, note: capFirst(m.note), tc: m.tc, cardId: m.cardId, date: defaultDate(), title: `⚡ ${capFirst(m.note)}` });
  };
}

$('tcFilter').onclick = e => { const b = e.target.closest('[data-f]'); if (b) { tcFilter = b.dataset.f; renderMes(); } };
// ---------- selector de categoría (con el estilo de la app, no la lista del sistema) ----------
const catLabel = c => c.name + (c.id === 'otros_ing' ? ' (ingreso)' : '');
function openCatFilter() {
  const counts = {};
  db.movements.forEach(m => { if (m.date.startsWith(cur)) counts[m.cat] = (counts[m.cat] || 0) + 1; });
  const allCats = [...CATS_EGRESO, ...CATS_INGRESO];
  const withMovs = allCats.filter(c => counts[c.id]).sort((a, b) => counts[b.id] - counts[a.id]);
  const rest = allCats.filter(c => !counts[c.id]);
  const btn = c => `<button type="button" data-cf="${c.id}" class="${c.id === catFilter ? 'sel' : ''}"><span>${c.e}</span>${catLabel(c)}</button>`;
  $('cfBody').innerHTML = `<button type="button" class="cf-all ${catFilter === 'all' ? 'sel' : ''}" data-cf="all">🗂️ Todas las categorías</button>`
    + (withMovs.length ? `<div class="cf-group">✨ Con movimientos este mes</div><div class="cats">${withMovs.map(btn).join('')}</div>` : '')
    + `<div class="cf-group">${withMovs.length ? 'Sin movimientos este mes' : 'Categorías'}</div><div class="cats cf-rest">${rest.map(btn).join('')}</div>`;
  $('dlgCatFilter').showModal();
}
$('catFilterBtn').onclick = openCatFilter;
$('cfBody').onclick = e => {
  const b = e.target.closest('[data-cf]'); if (!b) return;
  catFilter = b.dataset.cf; $('dlgCatFilter').close(); renderMes();
};
// tocar Ingresos / Egresos del resumen muestra solo esos movimientos (tocar de nuevo lo quita)
document.querySelectorAll('[data-tf]').forEach(t => t.onclick = () => {
  typeFilter = typeFilter === t.dataset.tf ? 'all' : t.dataset.tf;
  catFilter = 'all'; tcFilter = 'all'; renderMes();
  if (typeFilter !== 'all') $('list').closest('section').scrollIntoView({ behavior: 'smooth', block: 'start' });
});
$('typeChip').onclick = () => { typeFilter = 'all'; renderMes(); };
// tocar una categoría en "Egresos por categoría" filtra la lista de movimientos
$('byCat').onclick = e => {
  const r = e.target.closest('[data-catf]'); if (!r) return;
  catFilter = r.dataset.catf; tcFilter = 'all'; typeFilter = 'all'; renderMes();
  $('catFilterBtn').closest('section').scrollIntoView({ behavior: 'smooth', block: 'start' });
};
$('list').onclick = e => { const b = e.target.closest('[data-edit]'); if (b) openMove(db.movements.find(x => x.id === b.dataset.edit)); };
