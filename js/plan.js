// Pestaña Plan: gastos fijos, cuotas, tarjetas y presupuestos
// ---------- pestaña Plan ----------

function renderPlan() {
  // fijos
  const recs = [...db.recurring].sort((a, b) => a.day - b.day);
  $('recList').innerHTML = recs.length ? recs.map(r => {
    const c = catOf(r.cat), inc = r.type === 'ingreso';
    return `<div class="list-item tap" data-redit="${r.id}"><div class="emoji">${c.e}</div>
      <div><div>${esc(r.note)}${tcBadge(r)}</div><div class="meta">${c.name} · día ${r.day}</div></div>
      <div style="text-align:right"><div class="amt ${inc ? 'pos' : ''}">${inc ? '+' : ''}${clp.format(r.amount)}</div></div></div>`;
  }).join('') : '<div class="empty">Agrega tus cuentas de todos los meses: luz, internet, plan, sueldo…</div>';

  // cuotas
  const gs = cuotaGroups();
  const nextYm = shiftMonth(today().slice(0, 7), 1);
  const nextMonth = gs.reduce((s, g) => s + g.future.filter(m => m.date.startsWith(nextYm)).reduce((a, m) => a + m.amount, 0), 0);
  $('cuotaSummary').innerHTML = gs.length ? `<div class="summary-pill">
      <div><div class="lbl">Te queda por pagar</div><div class="val">${clp.format(gs.reduce((s, g) => s + g.remaining, 0))}</div></div>
      <div><div class="lbl">Cuotas de ${shortMonth(nextYm)}</div><div class="val">${clp.format(nextMonth)}</div></div></div>` : '';
  $('cuotaList').innerHTML = gs.length ? gs.map(g => `<div class="list-item tap" data-qedit="${esc(g.key)}"><div class="emoji">${catOf(g.cat).e}</div>
      <div><div>${esc(g.name)}</div><div class="meta">${g.paid} de ${g.total} pagadas · termina ${shortMonth(g.last.slice(0, 7))}</div></div>
      <div style="text-align:right"><div class="amt">${clp.format(g.remaining)}</div>
      <div class="meta">${g.future.length} por pagar</div></div></div>`).join('')
    : '<div class="empty">No tienes cuotas pendientes</div>';

  renderCard();

  // presupuestos
  $('pBudget').value = db.budget ? clp.format(db.budget) : '';
  $('catBudgetList').innerHTML = BUDGET_CATS.map(c => `<div class="plan-row"><div class="emoji">${c.e}</div><div>${c.name}</div>
    <input class="money" data-cb="${c.id}" inputmode="numeric" placeholder="Sin límite" value="${db.catBudgets[c.id] ? clp.format(db.catBudgets[c.id]) : ''}"></div>`).join('');
}

function stmtBlock(p, title, sub) {
  const list = p.items.map(m => `<div class="list-item"><div class="emoji">${catOf(m.cat).e}</div>
    <div><div>${m.note ? esc(m.note) : catOf(m.cat).name}</div><div class="meta">${fmtDate(m.date)}</div></div>
    <div class="amt">${clp.format(m.amount)}</div></div>`).join('');
  return `<div class="stmt"><div class="lbl">${title} · ${fmtDM(p.from)} – ${fmtDM(p.to)}</div>
    <div class="val">${clp.format(p.total)}</div><div class="lbl">${sub} · ${p.items.length} mov.</div>
    ${p.items.length ? `<details><summary>Ver movimientos</summary>${list}</details>` : ''}</div>`;
}
function renderCard() {
  const t = today();
  const blocks = db.cards.map(card => {
    const { open, billed } = cardPeriods(card);
    const paid = t > billed.payDate;
    return `<div class="card-head"><div><b>💳 ${esc(card.name)}</b><div class="meta">cierra el día ${card.close} · se paga el día ${card.pay}</div></div>
        <button class="mini" data-cedit="${card.id}">Editar</button></div>` +
      stmtBlock(billed, '🧾 Facturado', `${paid ? 'Se pagó' : 'Se paga'} el ${fmtDM(billed.payDate)}`) +
      stmtBlock(open, '🛒 Período actual', `Cierra el ${fmtDM(open.to)} · se paga el ${fmtDM(open.payDate)}`);
  });
  const loose = unassignedTc();
  const looseHtml = loose.length && db.cards.length ? `<div class="stmt"><div class="lbl">⚠️ ${loose.length} ${loose.length === 1 ? 'gasto' : 'gastos'} con 💳 TC sin tarjeta (últimos 3 meses)</div>
      <details><summary>Asignarles tarjeta</summary>${loose.map(m => `<div class="list-item tap" data-edit="${m.id}"><div class="emoji">${catOf(m.cat).e}</div>
        <div><div>${m.note ? esc(m.note) : catOf(m.cat).name}</div><div class="meta">${fmtDate(m.date)}</div></div>
        <div style="text-align:right"><div class="amt">${clp.format(m.amount)}</div></div></div>`).join('')}</details></div>` : '';
  $('cardStmt').innerHTML = blocks.length ? blocks.join('<div class="card-sep"></div>') + looseHtml
    : '<p class="hint">Agrega tus tarjetas con su día de cierre y de pago para ver qué se factura en cada período. Al registrar un gasto con 💳 eliges con cuál pagaste.</p>';
}
$('cardStmt').onclick = e => {
  const c = e.target.closest('[data-cedit]'), m = e.target.closest('[data-edit]');
  if (c) openCard(cardById(c.dataset.cedit));
  else if (m) openMove(db.movements.find(x => x.id === m.dataset.edit));
};

// tarjetas: formulario
let cedit = null;
function openCard(card) {
  cedit = card ? card.id : null;
  $('cTitle').textContent = card ? 'Editar tarjeta' : 'Nueva tarjeta';
  $('cName').value = card ? card.name : '';
  $('cClose').value = card ? card.close : '';
  $('cPay').value = card ? card.pay : '';
  $('cDelete').hidden = !card;
  $('dlgCard').showModal();
}
$('addCard').onclick = () => openCard(null);
$('formCard').onsubmit = e => {
  const name = $('cName').value.trim(), day = id => parseInt($(id).value, 10);
  const close = day('cClose'), pay = day('cPay');
  const okDay = d => d >= 1 && d <= 31;
  if (!name || !okDay(close) || !okDay(pay)) { e.preventDefault(); toast(!name ? 'Ponle un nombre' : 'Revisa los días (1 a 31)'); return; }
  if (cedit) Object.assign(cardById(cedit), { name, close, pay });
  else db.cards.push({ id: newId(), name, close, pay });
  save(); render(); toast(cedit ? 'Tarjeta actualizada' : 'Tarjeta guardada');
};
$('cDelete').onclick = () => {
  const n = db.movements.filter(m => m.cardId === cedit).length;
  if (!confirm(`¿Eliminar esta tarjeta?${n ? `\nSus ${n} movimientos se mantienen, marcados con 💳 TC sin tarjeta.` : ''}`)) return;
  db.cards = db.cards.filter(c => c.id !== cedit);
  save(); $('dlgCard').close(); render(); toast('Tarjeta eliminada');
};

// presupuestos: se guardan al salir del campo
$('pBudget').addEventListener('change', () => { db.budget = parseAmount($('pBudget').value); save(); toast('Presupuesto guardado'); });
$('catBudgetList').addEventListener('change', e => {
  const id = e.target.dataset.cb; if (!id) return;
  const n = parseAmount(e.target.value);
  if (n) db.catBudgets[id] = n; else delete db.catBudgets[id];
  save(); toast(n ? `Límite de ${catOf(id).name} guardado` : `Sin límite en ${catOf(id).name}`);
});

// fijos: formulario
let redit = { id: null, type: 'egreso' };
function renderRecCats(sel) {
  const cats = redit.type === 'egreso' ? CATS_EGRESO : CATS_INGRESO;
  $('rCat').innerHTML = cats.map(c => `<option value="${c.id}" ${c.id === sel ? 'selected' : ''}>${c.e} ${c.name}</option>`).join('');
  $('rTcRow').hidden = redit.type !== 'egreso';
  syncCardBox('r');
  document.querySelectorAll('#rType button').forEach(b => b.classList.toggle('sel', b.dataset.type === redit.type));
}
function openRec(r) {
  redit = r ? { id: r.id, type: r.type } : { id: null, type: 'egreso' };
  $('rTitle').textContent = r ? 'Editar fijo' : 'Nuevo gasto fijo';
  $('rNote').value = r ? r.note : '';
  $('rAmount').value = r ? clp.format(r.amount) : '';
  $('rDay').value = r ? r.day : 1;
  $('rTc').checked = !!(r && r.tc);
  $('rCard').innerHTML = cardOptions(r ? r.cardId : lastCardId());
  $('rDelete').hidden = !r;
  renderRecCats(r ? r.cat : 'servicios');
  $('dlgRec').showModal();
}
$('addRec').onclick = () => openRec(null);
$('rType').onclick = e => { const b = e.target.closest('[data-type]'); if (b) { redit.type = b.dataset.type; renderRecCats(redit.type === 'egreso' ? 'servicios' : 'sueldo'); } };
$('recList').onclick = e => { const b = e.target.closest('[data-redit]'); if (b) openRec(db.recurring.find(x => x.id === b.dataset.redit)); };
$('formRec').onsubmit = e => {
  const amount = parseAmount($('rAmount').value), note = $('rNote').value.trim();
  const day = Math.min(31, Math.max(1, parseInt($('rDay').value, 10) || 1));
  if (!amount || !note) { e.preventDefault(); toast(!note ? 'Ponle un nombre' : 'Ingresa un monto'); return; }
  const data = { type: redit.type, note, amount, cat: $('rCat').value, day, tc: redit.type === 'egreso' && $('rTc').checked };
  data.cardId = data.tc ? $('rCard').value || undefined : undefined;
  if (redit.id) Object.assign(db.recurring.find(x => x.id === redit.id), data);
  else db.recurring.push({ id: newId(), since: today().slice(0, 7), ...data });
  save(); render(); toast(redit.id ? 'Fijo actualizado' : 'Fijo guardado');
};
$('rDelete').onclick = () => {
  if (!confirm('¿Eliminar este gasto fijo? Los movimientos que ya confirmaste se mantienen.')) return;
  db.recurring = db.recurring.filter(x => x.id !== redit.id);
  save(); $('dlgRec').close(); render(); toast('Fijo eliminado');
};

// cuotas: selector Deuda / Depa (botones .seg)
const setSeg = (id, v) => document.querySelectorAll(`#${id} button`).forEach(b => b.classList.toggle('sel', b.dataset.cat === v));
const segVal = id => (document.querySelector(`#${id} button.sel`) || {}).dataset?.cat || 'deuda';
['qCat', 'ceCat'].forEach(id => $(id).onclick = e => {
  const b = e.target.closest('[data-cat]'); if (b) setSeg(id, b.dataset.cat);
});

// cuotas: formulario
function cuotaPlan() {
  const name = $('qName').value.trim(), amount = parseAmount($('qAmount').value);
  const n = Math.max(1, parseInt($('qN').value, 10) || 1);
  const start = Math.min(n, Math.max(1, parseInt($('qStart').value, 10) || 1));
  const first = $('qDate').value || today();
  const list = [];
  for (let i = start; i <= n; i++) list.push({ i, date: addMonths(first, i - start) });
  return { name, amount, n, start, list };
}
function updateCuotaPreview() {
  const p = cuotaPlan();
  $('qPreview').innerHTML = p.amount
    ? `Se crearán <b>${p.list.length} cuotas</b> de ${clp.format(p.amount)} (${clp.format(p.amount * p.list.length)}), de ${shortMonth(p.list[0].date.slice(0, 7))} a ${shortMonth(p.list[p.list.length - 1].date.slice(0, 7))}.`
    : 'Ingresa el monto de cada cuota.';
}
$('addCuota').onclick = () => {
  $('qName').value = ''; $('qAmount').value = ''; $('qN').value = 6; $('qStart').value = 1;
  $('qDate').value = today(); $('qTc').checked = true; setSeg('qCat', 'deuda');
  $('qCard').innerHTML = cardOptions(lastCardId()); syncCardBox('q');
  updateCuotaPreview(); $('dlgCuota').showModal();
};
$('formCuota').addEventListener('input', updateCuotaPreview);
$('formCuota').onsubmit = e => {
  const p = cuotaPlan();
  if (!p.name || !p.amount) { e.preventDefault(); toast(!p.name ? 'Ponle un nombre' : 'Ingresa el monto de la cuota'); return; }
  const gid = newId(), tc = $('qTc').checked, cardId = tc ? $('qCard').value || undefined : undefined;
  const cat = segVal('qCat');
  p.list.forEach(({ i, date }, k) => db.movements.push({
    id: newId(), created: Date.now() + k, type: 'egreso', cat, amount: p.amount,
    date, note: `${p.name} ${i}/${p.n}`, tc, cardId, cuota: gid,
  }));
  save(); render(); toast(`${p.list.length} cuotas guardadas`);
};
// ---------- editar una compra en cuotas ----------
// Nombre y N° total se aplican a todas las cuotas (cambia "Nombre i/N"); monto, día y tarjeta solo a las que faltan.
// Subir el N° agrega cuotas al final; bajarlo quita las últimas (solo si aún no se pagan).
let qedit = null; // grupo que se edita (de cuotaGroups)
const cuotaNum = m => +(m.note.match(/(\d+)\s*\/\s*\d+\s*$/) || [0, 0])[1];
function cuotaEditPlan() {
  const g = qedit, name = $('ceName').value.trim(), amount = parseAmount($('ceAmount').value);
  const n = Math.max(1, parseInt($('ceN').value, 10) || g.total);
  const day = Math.min(31, Math.max(1, parseInt($('ceDay').value, 10) || 1));
  const maxI = Math.max(...g.items.map(cuotaNum));
  const last = g.items[g.items.length - 1];
  const added = [];
  for (let i = maxI + 1, k = 1; i <= n; i++, k++) added.push({ i, date: dateIn(shiftMonth(last.date.slice(0, 7), k), day) });
  const removed = g.items.filter(m => cuotaNum(m) > n);
  const keptFuture = g.future.filter(m => cuotaNum(m) <= n);
  return {
    name, amount, n, day, added, removed, paidRemoved: removed.filter(m => !g.future.includes(m)),
    left: keptFuture.length + added.length,
    lastDate: added.length ? added[added.length - 1].date : (keptFuture.length ? keptFuture[keptFuture.length - 1].date : null),
  };
}
function updateCuotaEditPreview() {
  const p = cuotaEditPlan();
  if (p.paidRemoved.length) { $('cePreview').innerHTML = `⚠️ No puedes bajar a ${p.n} cuotas: ya pagaste la cuota ${Math.max(...p.paidRemoved.map(cuotaNum))}.`; return; }
  $('cePreview').innerHTML = !p.amount ? 'Ingresa el monto de cada cuota.'
    : p.left ? `Quedarán <b>${p.left} ${p.left === 1 ? 'cuota' : 'cuotas'}</b> de ${clp.format(p.amount)} (${clp.format(p.amount * p.left)}), hasta ${shortMonth(p.lastDate.slice(0, 7))}.`
    : 'No quedarán cuotas por pagar.';
}
function openCuotaEdit(g) {
  qedit = g;
  const ref = g.future[0] || g.items[g.items.length - 1];
  $('ceTitle').textContent = `${catOf(g.cat).e} ${g.name}`;
  setSeg('ceCat', g.cat);
  $('ceItems').innerHTML = g.items.map(m => `<div class="ce-item${g.future.includes(m) ? '' : ' paid'}">
    <span>${cuotaNum(m)}/${g.total}</span><span>${fmtDate(m.date)}</span><span>${clp.format(m.amount)}</span>
    <span>${g.future.includes(m) ? '⏳ por pagar' : '✅ pagada'}</span></div>`).join('');
  $('ceInfo').textContent = `${g.paid} de ${g.total} pagadas · en las pagadas solo cambia nombre y categoría`;
  $('ceName').value = g.name;
  $('ceAmount').value = clp.format(ref.amount);
  $('ceN').value = g.total; $('ceN').min = g.paid || 1;
  $('ceDay').value = Number(ref.date.slice(8, 10));
  $('ceTc').checked = !!ref.tc;
  $('ceCard').innerHTML = cardOptions(ref.tc ? ref.cardId || '' : lastCardId()); syncCardBox('ce');
  updateCuotaEditPreview();
  $('dlgCuotaEdit').showModal();
}
$('cuotaList').onclick = e => {
  const r = e.target.closest('[data-qedit]'); if (!r) return;
  const g = cuotaGroups().find(x => x.key === r.dataset.qedit); if (g) openCuotaEdit(g);
};
$('formCuotaEdit').addEventListener('input', updateCuotaEditPreview);
$('formCuotaEdit').onsubmit = e => {
  const g = qedit, p = cuotaEditPlan();
  if (!p.name || !p.amount) { e.preventDefault(); toast(!p.name ? 'Ponle un nombre' : 'Ingresa el monto de la cuota'); return; }
  if (p.paidRemoved.length) { e.preventDefault(); toast('No puedes quitar cuotas ya pagadas'); return; }
  const tc = $('ceTc').checked, cardId = tc ? $('ceCard').value || undefined : undefined, cat = segVal('ceCat');
  const gid = (g.items.find(m => m.cuota) || {}).cuota || newId();
  const removedIds = new Set(p.removed.map(m => m.id));
  db.movements = db.movements.filter(m => !removedIds.has(m.id));
  g.items.filter(m => !removedIds.has(m.id)).forEach(m => {
    m.note = `${p.name} ${cuotaNum(m)}/${p.n}`; m.cat = cat;
    if (g.future.includes(m)) Object.assign(m, { amount: p.amount, date: dateIn(m.date.slice(0, 7), p.day), tc, cardId });
  });
  p.added.forEach(({ i, date }, k) => db.movements.push({
    id: newId(), created: Date.now() + k, type: 'egreso', cat, amount: p.amount,
    date, note: `${p.name} ${i}/${p.n}`, tc, cardId, cuota: gid,
  }));
  save(); render(); toast('Cuotas actualizadas');
};
$('ceDelete').onclick = () => {
  const g = qedit;
  if (!confirm(`¿Quitar las ${g.future.length} cuotas futuras de "${g.name}" (${clp.format(g.remaining)})?\nÚsalo si la prepagaste o anulaste la compra. Las ya pagadas se mantienen.`)) return;
  const ids = new Set(g.future.map(m => m.id));
  db.movements = db.movements.filter(m => !ids.has(m.id));
  save(); $('dlgCuotaEdit').close(); render(); toast('Cuotas futuras quitadas');
};
