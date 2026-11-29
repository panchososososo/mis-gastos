// Opciones: CSV, respaldo (y su recordatorio), importar y tema
// ---------- exportar / respaldo / importar ----------

$('btnCsv').onclick = () => {
  if (!db.movements.length && !db.savings.length) { toast('No hay datos para exportar'); return; }
  const q = s => `"${String(s).replace(/"/g, '""')}"`;
  const lines = [['fecha', 'tipo', 'categoria_o_fondo', 'monto_clp', 'nota', 'tarjeta_credito'].join(';')];
  db.movements.forEach(m => lines.push([m.date, m.type === 'ingreso' ? 'Ingreso' : 'Egreso', q(catOf(m.cat).name), m.amount, q(m.note), m.tc ? q(cardById(m.cardId) ? cardById(m.cardId).name : 'Sí') : 'No'].join(';')));
  db.savings.forEach(s => lines.push([s.date, s.type === 'deposito' ? 'Depósito ahorro' : 'Retiro ahorro', q(s.fund), s.amount, q(s.note), ''].join(';')));
  const body = [lines[0], ...lines.slice(1).sort()].join('\r\n');
  download(`gastos-${today()}.csv`, '﻿' + body, 'text/csv;charset=utf-8');
};
function doBackup() {
  const data = { app: 'mis-gastos', version: 2, exported: new Date().toISOString(), ...db };
  download(`respaldo-gastos-${today()}.json`, JSON.stringify(data), 'application/json');
  lsSet('gastos.lastBackup', today());
  render(); toast('Respaldo guardado');
}
$('btnBackup').onclick = doBackup;

function renderBackupBanner() {
  const last = lsGet('gastos.lastBackup'), snooze = lsGet('gastos.backupSnooze');
  const hasData = db.movements.length + db.savings.length >= 5;
  const due = last ? daysSince(last) >= BACKUP_DAYS : true;
  const show = hasData && due && !(snooze && snooze > today());
  $('bkBanner').hidden = !show;
  if (show) $('bkText').innerHTML = last
    ? `Hace <b>${daysSince(last)} días</b> que no respaldas. Si se borran los datos de Chrome, perderías lo registrado desde entonces.`
    : 'Aún no has hecho ningún respaldo. Si se borran los datos de Chrome, perderías todo lo registrado.';
}
$('bkNow').onclick = doBackup;
$('bkLater').onclick = () => {
  const d = new Date(); d.setDate(d.getDate() + 3);
  lsSet('gastos.backupSnooze', d.toLocaleDateString('sv-SE'));
  render(); toast('Te recuerdo en 3 días');
};
$('btnImport').onclick = () => $('fileImport').click();
$('fileImport').onchange = async e => {
  const file = e.target.files[0]; e.target.value = '';
  if (!file) return;
  let data;
  try { data = JSON.parse(await file.text()); } catch { toast('El archivo no es un JSON válido'); return; }
  if (data.app !== 'mis-gastos' || !Array.isArray(data.movements)) { toast('Este archivo no es de Mis Gastos'); return; }
  const n = db.movements.length + db.savings.length;
  const msg = `Se cargarán ${data.movements.length} movimientos y ${(data.savings || []).length} de ahorro.` +
    (n ? `\n\nEsto REEMPLAZA los ${n} registros que tienes ahora. Si no tienes respaldo, cancela y toca "Respaldo" primero.` : '');
  if (!confirm(msg)) return;
  // los movimientos se reemplazan; la configuración (fijos, presupuestos) se mantiene si el archivo no la trae
  db = {
    movements: data.movements, savings: data.savings || [],
    funds: [...new Set([...(data.funds || []), ...(data.savings || []).map(s => s.fund)])],
    budget: data.budget ?? db.budget,
    recurring: data.recurring ?? db.recurring,
    skipped: data.skipped ?? db.skipped,
    catBudgets: data.catBudgets ?? db.catBudgets,
    goals: data.goals ?? db.goals,
    // respaldos antiguos traen una sola tarjeta en `card`
    cards: data.cards ?? (data.card && data.card.close ? migrate({ card: data.card }).cards : db.cards),
  };
  if (!db.funds.length) db.funds = [...DEFAULT_FUNDS];
  save(); render(); toast('Datos importados');
};

// ---------- tema ----------
function getTheme() { try { return localStorage.getItem('gastos.theme') || 'auto'; } catch { return 'auto'; } }
function applyTheme(t) {
  if (t === 'auto') delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = t;
  try { t === 'auto' ? localStorage.removeItem('gastos.theme') : localStorage.setItem('gastos.theme', t); } catch {}
  const dark = t === 'dark' || (t === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.querySelector('meta[name="theme-color"]').content = dark ? '#2a0b20' : '#e8368f';
  document.querySelectorAll('#themePick button').forEach(b => b.classList.toggle('sel', b.dataset.theme === t));
}
$('themePick').onclick = e => { const b = e.target.closest('[data-theme]'); if (b) applyTheme(b.dataset.theme); };
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => applyTheme(getTheme()));
applyTheme(getTheme());
