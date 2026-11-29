// Arranque: cambio de pestaña, navegación, atajos del ícono y modo sin internet
function render() {
  $('tabMes').hidden = tab !== 'mes';
  $('tabAhorro').hidden = tab !== 'ahorro';
  $('tabPlan').hidden = tab !== 'plan';
  $('tabAna').hidden = tab !== 'ana';
  $('monthNav').hidden = tab !== 'mes' && tab !== 'ana';
  $('fab').hidden = tab === 'plan' || tab === 'ana';
  const [tt1, tt2] = { mes: ['Mis Gastos', '🎀'], ahorro: ['Mis Ahorros', '🐷'], plan: ['Mi Plan', '📌'], ana: ['Análisis', '📊'] }[tab];
  $('title').innerHTML = `${tt1} <span class="te">${tt2}</span>`;
  $('navMes').classList.toggle('sel', tab === 'mes');
  $('navAhorro').classList.toggle('sel', tab === 'ahorro');
  $('navPlan').classList.toggle('sel', tab === 'plan');
  $('navAna').classList.toggle('sel', tab === 'ana');
  $('monthLabel').textContent = monthName(cur);
  ({ mes: renderMes, ahorro: renderAhorro, plan: renderPlan, ana: renderAna })[tab]();
}

$('fab').onclick = () => tab === 'mes' ? openMove(null) : openSave(null);
$('navMes').onclick = () => { tab = 'mes'; render(); scrollTo(0, 0); };
$('navAhorro').onclick = () => { tab = 'ahorro'; render(); scrollTo(0, 0); };
$('navPlan').onclick = () => { tab = 'plan'; render(); scrollTo(0, 0); };
$('navAna').onclick = () => { tab = 'ana'; render(); scrollTo(0, 0); };
$('prev').onclick = () => { cur = shiftMonth(cur, -1); render(); };
$('next').onclick = () => { cur = shiftMonth(cur, 1); render(); };

render();

// atajos del ícono: ./?nuevo=gasto | ./?nuevo=ahorro
(function openFromShortcut() {
  const what = new URLSearchParams(location.search).get('nuevo');
  if (!what) return;
  history.replaceState(null, '', location.pathname); // que al recargar no se vuelva a abrir
  if (what === 'ahorro') { tab = 'ahorro'; render(); whenUnlocked(() => openSave(null)); }
  else { tab = 'mes'; cur = today().slice(0, 7); render(); whenUnlocked(() => openMove(null)); }
})();

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
