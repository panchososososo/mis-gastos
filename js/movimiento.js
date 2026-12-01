// Formulario de ingreso / egreso
// ---------- formulario movimiento ----------
function renderMoveForm() {
  document.querySelectorAll('#mType button').forEach(b => b.classList.toggle('sel', b.dataset.type === edit.type));
  const cats = edit.type === 'egreso' ? CATS_EGRESO : CATS_INGRESO;
  if (!cats.some(c => c.id === edit.cat)) edit.cat = cats[0].id;
  $('mTcRow').hidden = edit.type !== 'egreso';
  $('mOweRow').hidden = edit.type !== 'egreso';
  syncCardBox('m');
  $('mOweBox').hidden = edit.type !== 'egreso' || !$('mOwe').checked;
  $('catPicker').innerHTML = cats.map(c =>
    `<button type="button" data-cat="${c.id}" class="${c.id === edit.cat ? 'sel' : ''}"><span>${c.e}</span>${c.name}</button>`).join('');
}
function defaultDate() { return cur === today().slice(0, 7) ? today() : cur + '-01'; }
// m: movimiento a editar · pre: valores iniciales para uno nuevo (p. ej. al confirmar un gasto fijo)
function openMove(m, pre) {
  const src = m || pre;
  edit = m ? { id: m.id, type: m.type, cat: m.cat, catTouched: true }
           : { id: null, type: pre ? pre.type : 'egreso', cat: pre ? pre.cat : 'comida', rec: pre && pre.rec, catTouched: !!pre };
  $('mTitle').textContent = m ? 'Editar movimiento' : pre ? (pre.title || 'Nuevo movimiento') : 'Nuevo movimiento';
  $('mSuggest').textContent = '';
  $('mAmount').value = src && src.amount ? clp.format(src.amount) : '';
  $('mDate').value = src ? src.date : defaultDate();
  $('mNote').value = src ? src.note : '';
  $('mTc').checked = !!(src && src.tc);
  // con TC: su tarjeta (o 'sin especificar'); sin TC: la última usada, por si la marca
  $('mCard').innerHTML = cardOptions(src && src.tc ? src.cardId || '' : lastCardId());
  const ow = m && m.owed;
  $('mOwe').checked = !!ow;
  $('mOweWho').value = ow ? ow.who : '';
  $('mOweAmt').value = ow ? clp.format(ow.amount) : '';
  $('mOwePaid').hidden = !(ow && ow.paid);
  if (ow && ow.paid) $('mOwePaid').textContent = `✅ ${ow.who} ya te pagó (${fmtDate(ow.paidOn)}).`;
  $('peopleList').innerHTML = people().map(p => `<option value="${esc(p)}">`).join('');
  $('mDelete').hidden = !m;
  renderMoveForm();
  $('dlgMove').showModal();
  if (!src || !src.amount) setTimeout(() => $('mAmount').focus(), 50);
}
$('mType').onclick = e => { const b = e.target.closest('[data-type]'); if (b) { edit.type = b.dataset.type; renderMoveForm(); } };
$('mOwe').addEventListener('change', () => {
  $('mOweBox').hidden = !$('mOwe').checked;
  if ($('mOwe').checked && !$('mOweAmt').value) {  // por defecto, la mitad
    const half = Math.round(parseAmount($('mAmount').value) / 2);
    if (half) $('mOweAmt').value = clp.format(half);
  }
  if ($('mOwe').checked) setTimeout(() => $('mOweWho').focus(), 50);
});
$('catPicker').onclick = e => { const b = e.target.closest('[data-cat]'); if (b) { edit.cat = b.dataset.cat; edit.catTouched = true; $('mSuggest').textContent = ''; renderMoveForm(); } };

$('mNote').addEventListener('input', () => {
  if (edit.catTouched || edit.type !== 'egreso') return;
  const s = suggestCat($('mNote').value);
  $('mSuggest').textContent = s ? `→ ${catOf(s.cat).e} ${catOf(s.cat).name} (${s.why})` : '';
  if (s && s.cat !== edit.cat) { edit.cat = s.cat; renderMoveForm(); }
});

$('formMove').onsubmit = e => {
  const amount = parseAmount($('mAmount').value);
  if (!amount) { e.preventDefault(); toast('Ingresa un monto'); return; }
  const data = { type: edit.type, cat: edit.cat, amount, date: $('mDate').value || today(), note: $('mNote').value.trim(), tc: edit.type === 'egreso' && $('mTc').checked };
  data.cardId = data.tc ? $('mCard').value || undefined : undefined;
  // me deben
  const prevOwed = edit.id ? db.movements.find(x => x.id === edit.id).owed : null;
  if (edit.type === 'egreso' && $('mOwe').checked) {
    const who = $('mOweWho').value.trim(), oa = parseAmount($('mOweAmt').value);
    if (!who || !oa) { e.preventDefault(); toast(!who ? '¿Quién te debe?' : '¿Cuánto te debe?'); return; }
    if (oa > amount) { e.preventDefault(); toast('Te deben más que el gasto'); return; }
    data.owed = { who, amount: oa, paid: prevOwed ? !!prevOwed.paid : false, ...(prevOwed && prevOwed.paid ? { paidOn: prevOwed.paidOn } : {}) };
  } else data.owed = undefined;
  if (edit.id) Object.assign(db.movements.find(x => x.id === edit.id), data);
  else db.movements.push({ id: newId(), created: Date.now(), ...data, ...(edit.rec ? { rec: edit.rec } : {}) });
  save(); cur = data.date.slice(0, 7); render();
  toast(edit.id ? 'Movimiento actualizado' : 'Movimiento guardado');
};
$('mDelete').onclick = () => {
  if (!confirm('¿Eliminar este movimiento?')) return;
  db.movements = db.movements.filter(x => x.id !== edit.id);
  save(); $('dlgMove').close(); render(); toast('Movimiento eliminado');
};

// ---------- selector de tarjeta (movimiento, fijo y cuotas) ----------
// Aparece bajo el check de TC solo si está marcado y hay tarjetas creadas. p: prefijo 'm', 'r' o 'q'
function syncCardBox(p) { $(p + 'CardBox').hidden = !db.cards.length || !$(p + 'Tc').checked || $(p + 'TcRow').hidden; }
['m', 'r', 'q', 'ce'].forEach(p => $(p + 'Tc').addEventListener('change', () => syncCardBox(p)));
