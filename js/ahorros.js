// Pestaña Ahorros: fondos, metas y formulario de ahorro
// ---------- render: ahorros ----------

function renderAhorro() {
  const bal = fundBalances();
  const total = Object.values(bal).reduce((a, b) => a + b, 0);
  $('sTotal').textContent = clp.format(total);
  const rows = Object.entries(bal).sort((a, b) => b[1] - a[1]);
  const max = Math.max(1, ...rows.map(r => Math.abs(r[1])));
  $('funds').innerHTML = rows.map(([f, v]) => {
    const g = db.goals[f];
    if (g) {
      const st = goalStatus(f, v);
      return `<div class="cat-row fund" data-goal="${esc(f)}"><div class="emoji">🎯</div>
        <div class="name">${esc(f)} <span style="color:var(--muted)">· ${st.pct}%</span></div>
        <div class="amount ${v < 0 ? 'neg' : ''}">${clp.format(v)} <span style="color:var(--muted);font-weight:500">/ ${clp.format(g.amount)}</span></div>
        <div class="bar"><div style="width:${Math.min(100, st.pct)}%"></div></div>
        <div class="goal-info">${st.text}</div></div>`;
    }
    return `<div class="cat-row fund" data-goal="${esc(f)}"><div class="emoji">👛</div>
      <div class="name">${esc(f)}</div><div class="amount ${v < 0 ? 'neg' : ''}">${clp.format(v)}</div>
      <div class="bar"><div style="width:${Math.max(0, v) / max * 100}%"></div></div></div>`;
  }).join('');
  const items = [...db.savings].sort(byDateDesc);
  $('sList').innerHTML = items.length ? items.map(s => {
    const dep = s.type === 'deposito';
    return `<div class="list-item"><div class="emoji">${dep ? '⬆️' : '⬇️'}</div>
      <div><div>${s.note ? esc(s.note) : (dep ? 'Depósito' : 'Retiro')}</div><div class="meta">${esc(s.fund)} · ${fmtDate(s.date)}</div></div>
      <div style="text-align:right"><div class="amt ${dep ? 'pos' : 'neg'}">${dep ? '+' : '−'}${clp.format(s.amount)}</div>
      <button data-sedit="${s.id}">Editar</button></div></div>`;
  }).join('') : '<div class="empty">Toca + para registrar un depósito o retiro</div>';
}

let goalFund = null;
function updateGoalPreview() {
  const amount = parseAmount($('gAmount').value);
  const bal = fundBalances()[goalFund] || 0;
  $('gPreview').innerHTML = amount ? goalStatus(goalFund, bal, { amount, date: $('gDate').value }).text : 'Ingresa el monto de la meta.';
}
function openGoal(fund) {
  goalFund = fund;
  const g = db.goals[fund];
  $('gTitle').textContent = `🎯 Meta: ${fund}`;
  $('gNow').textContent = `Llevas ${clp.format(fundBalances()[fund] || 0)} en este fondo.`;
  $('gAmount').value = g ? clp.format(g.amount) : '';
  $('gDate').value = g && g.date ? g.date : '';
  $('gDelete').hidden = !g;
  updateGoalPreview();
  $('dlgGoal').showModal();
}
$('funds').onclick = e => { const r = e.target.closest('[data-goal]'); if (r) openGoal(r.dataset.goal); };
$('formGoal').addEventListener('input', updateGoalPreview);
$('formGoal').onsubmit = e => {
  const amount = parseAmount($('gAmount').value);
  if (!amount) { e.preventDefault(); toast('Ingresa el monto de la meta'); return; }
  db.goals[goalFund] = { amount, date: $('gDate').value || '' };
  save(); render(); toast('Meta guardada');
};
$('gDelete').onclick = () => { delete db.goals[goalFund]; save(); $('dlgGoal').close(); render(); toast('Meta quitada'); };

// ---------- formulario ahorro ----------
function renderFundOptions(sel) {
  $('sFund').innerHTML = db.funds.map(f => `<option ${f === sel ? 'selected' : ''}>${esc(f)}</option>`).join('')
    + '<option value="__new">+ Nuevo fondo…</option>';
}
function openSave(s) {
  sedit = s ? { id: s.id, type: s.type } : { id: null, type: 'deposito' };
  $('sTitle').textContent = s ? 'Editar movimiento de ahorro' : 'Movimiento de ahorro';
  $('sAmount').value = s ? clp.format(s.amount) : '';
  $('sDate').value = s ? s.date : today();
  $('sNote').value = s ? s.note : '';
  $('sDelete').hidden = !s;
  renderFundOptions(s ? s.fund : db.funds[0]);
  document.querySelectorAll('#sType button').forEach(b => b.classList.toggle('sel', b.dataset.type === sedit.type));
  $('dlgSave').showModal();
  if (!s) setTimeout(() => $('sAmount').focus(), 50);
}
$('sType').onclick = e => {
  const b = e.target.closest('[data-type]'); if (!b) return;
  sedit.type = b.dataset.type;
  document.querySelectorAll('#sType button').forEach(x => x.classList.toggle('sel', x === b));
};
$('sFund').onchange = () => {
  if ($('sFund').value !== '__new') return;
  const name = (prompt('Nombre del nuevo fondo') || '').trim();
  if (name && !db.funds.includes(name)) { db.funds.push(name); save(); }
  renderFundOptions(name || db.funds[0]);
};
$('formSave').onsubmit = e => {
  const amount = parseAmount($('sAmount').value);
  if (!amount) { e.preventDefault(); toast('Ingresa un monto'); return; }
  const data = { type: sedit.type, fund: $('sFund').value, amount, date: $('sDate').value || today(), note: $('sNote').value.trim() };
  if (sedit.id) Object.assign(db.savings.find(x => x.id === sedit.id), data);
  else db.savings.push({ id: newId(), created: Date.now(), ...data });
  save(); render(); toast('Ahorro guardado');
};
$('sDelete').onclick = () => {
  if (!confirm('¿Eliminar este movimiento de ahorro?')) return;
  db.savings = db.savings.filter(x => x.id !== sedit.id);
  save(); $('dlgSave').close(); render(); toast('Movimiento eliminado');
};
$('sList').onclick = e => { const b = e.target.closest('[data-sedit]'); if (b) openSave(db.savings.find(x => x.id === b.dataset.sedit)); };
