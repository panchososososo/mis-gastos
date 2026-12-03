// Datos guardados, estado de la pantalla y cálculos (sin dibujar nada)
// ---------- datos ----------
// recurring: gastos/ingresos fijos · skipped: "idFijo|YYYY-MM" omitidos · catBudgets: { categoria: límite }
// goals: { fondo: { amount, date: 'YYYY-MM' } } · cards: [{ id, name, close, pay }] tarjetas de crédito
// Un movimiento con tc: true puede llevar cardId (la tarjeta usada); sin cardId queda "sin especificar".
function emptyDb() { return { movements: [], savings: [], funds: [...DEFAULT_FUNDS], budget: 0, recurring: [], skipped: [], catBudgets: {}, goals: {}, cards: [] }; }
// Versiones antiguas tenían una sola tarjeta en `card: { close, pay }`: pasa a ser "Tarjeta 1".
// Los movimientos ya marcados con TC no se asignan a ninguna tarjeta (decisión del usuario).
function migrate(d) {
  if (!Array.isArray(d.cards)) {
    const c = d.card;
    d.cards = c && c.close && c.pay ? [{ id: newId(), name: 'Tarjeta 1', close: c.close, pay: c.pay }] : [];
  }
  delete d.card;
  return d;
}
function load() {
  try {
    const v2 = JSON.parse(localStorage.getItem(KEY));
    if (v2) return Object.assign(emptyDb(), migrate(v2));
    const v1 = JSON.parse(localStorage.getItem('gastos.v1')); // migración desde la versión 1
    if (v1) {
      const db = emptyDb();
      db.budget = v1.budget || 0;
      db.movements = (v1.expenses || []).map(e => ({ ...e, type: 'egreso', cat: e.cat === 'cuentas' ? 'servicios' : (e.cat === 'ropa' ? 'cuidado' : e.cat) }));
      return db;
    }
  } catch {}
  return emptyDb();
}
function save() { localStorage.setItem(KEY, JSON.stringify(db)); }
let db = load();

// ---------- estado ----------

let cur = today().slice(0, 7);
let tab = 'mes';
let tcFilter = 'all';
let typeFilter = 'all'; // 'ingreso' | 'egreso' al tocar esos totales del resumen
let catFilter = 'all'; // categoría elegida en Movimientos (se mantiene al cambiar de mes)
let edit = { id: null, type: 'egreso', cat: 'comida' };
let sedit = { id: null, type: 'deposito' };

function fundBalances() {
  const bal = Object.fromEntries(db.funds.map(f => [f, 0]));
  db.savings.forEach(s => bal[s.fund] = (bal[s.fund] || 0) + (s.type === 'deposito' ? s.amount : -s.amount));
  return bal;
}

// ---------- me deben ----------
const oweBadge = m => !m.owed ? '' : m.owed.paid ? '<span class="badge">👯 ✓</span>' : `<span class="badge">👯 ${esc(m.owed.who)}</span>`;
// nombres usados, los más frecuentes primero
function people() {
  const c = {};
  db.movements.forEach(m => { if (m.owed) c[m.owed.who] = (c[m.owed.who] || 0) + 1; });
  return Object.keys(c).sort((a, b) => c[b] - c[a]);
}
function owedByPerson() {
  const g = {};
  db.movements.filter(m => m.owed && !m.owed.paid).forEach(m => {
    const k = norm(m.owed.who);
    (g[k] || (g[k] = { who: m.owed.who, items: [], total: 0 })).items.push(m);
    g[k].total += m.owed.amount;
  });
  return Object.values(g).sort((a, b) => b.total - a.total);
}

// ---------- metas de ahorro ----------

// ritmo: promedio neto mensual (depósitos − retiros) del fondo en los últimos 3 meses
function fundPace(fund) {
  const now = today().slice(0, 7), from = shiftMonth(now, -2);
  const net = db.savings.filter(s => s.fund === fund && s.date.slice(0, 7) >= from && s.date.slice(0, 7) <= now)
    .reduce((t, s) => t + (s.type === 'deposito' ? s.amount : -s.amount), 0);
  return net / 3;
}
function goalStatus(fund, bal, g = db.goals[fund]) {
  const pct = g.amount ? Math.max(0, Math.round(bal / g.amount * 100)) : 0;
  const left = g.amount - bal, now = today().slice(0, 7);
  if (left <= 0) return { pct, text: '🎉 <b>¡Meta cumplida!</b>' };
  const parts = [`Faltan <b>${clp.format(left)}</b>`];
  if (g.date) {
    const n = monthsBetween(now, g.date);
    parts.push(n > 0 ? `ahorra <b>${clp.format(Math.ceil(left / n))}/mes</b> hasta ${shortMonth(g.date)}` : `la fecha (${shortMonth(g.date)}) ya pasó`);
  }
  const pace = fundPace(fund);
  parts.push(pace > 0 ? `a tu ritmo (~${clp.format(Math.round(pace))}/mes) llegas en ${shortMonth(shiftMonth(now, Math.ceil(left / pace)))}` : 'sin depósitos los últimos 3 meses');
  return { pct, text: parts.join(' · ') };
}

const isGasto = m => m.type === 'egreso' && !NO_GASTO.includes(m.cat);
function monthTotals(ym) {
  const t = { ym, ing: 0, gas: 0, aho: 0 };
  db.movements.forEach(m => {
    if (!m.date.startsWith(ym)) return;
    if (m.type === 'ingreso') t.ing += m.amount;
    else if (NO_GASTO.includes(m.cat)) t.aho += m.amount;
    else t.gas += m.amount;
  });
  return t;
}

// ---------- gastos fijos: pendientes del mes ----------
function pendingFor(ym) {
  return db.recurring.filter(r => r.since <= ym
    && !db.skipped.includes(r.id + '|' + ym)
    && !db.movements.some(m => m.rec === r.id && m.date.startsWith(ym)))
    .sort((a, b) => a.day - b.day);
}

// ---------- sugerencia de categoría ----------
// Reglas genéricas por palabra clave. Las palabras propias de cada persona
// se aprenden del historial ("como antes"), así no quedan en el código publicado.
const RULES = [
  ['efectivo', /efectivo|cajero|giro/],
  ['mascotas', /gato|perro|mascota|veterinari|arena/],
  ['servicios', /plan celular|celular|\bgas\b|wifi|\bluz\b|internet|\bagua potable|cable/],
  ['casa', /arriendo|closet|almohada|detergente|piso|pintura|sodimac|easy|ferreter|mueble|\bcasa\b/],
  ['deuda', /amortizaci|\d+\/\d+|cuota/],
  ['super', /l[ií]der|super|la vega|despensa|feria|fruter|verdur|\bpan\b|panader|huevo|carne|jumbo|unimarc|tottus|santa isabel/],
  ['transporte', /uber|didi|cabify|colectivo|scooter|bencina|pasaje|viaje|metro|micro|\bbip\b|taxi|peaje|estacionamiento/],
  ['salud', /farmacia|dermat|oftalm|ex[aá]men|telemedicina|lentes|masaje|medicamento|radiograf|dentista|psic[oó]log|doctor|m[eé]dico|cl[ií]nica|\bgym\b/],
  ['cuidado', /ropa|zapatilla|zapato|polera|pantal[oó]n|crema|maquillaje|esmalte|u[ñn]as|peluquer|corte de pelo|perfume|joya/],
  ['educacion', /ingl[eé]s|licencia|curso|libro|universidad|matr[ií]cula/],
  ['suscrip', /youtube|netflix|spotify|disney|hbo|prime|icloud|google one/],
  ['regalos', /regal|cumple|flores/],
  ['ocio', /cerveza|trago|vino|whisk|\bbar\b|botiller|\bgin\b|pisco|mojito|terremoto|disco|fonda|festival|concierto|cine|fiesta|entrada|asado|juego/],
  ['comida', /mc ?donal|burger|\bbk\b|completo|sushi|restor|helado|snack|bebida|jugo|ceviche|almuerzo|empanad|hamburgues|papas fritas|caf[eé]|pizza|once|delivery|rappi|pedidos ya/],
];
function suggestCat(note) {
  const n = note.trim().toLowerCase(), nn = norm(note);
  if (nn.length < 2) return null;
  // 1) lo que tú has usado antes con esa misma nota
  const counts = {};
  db.movements.forEach(m => { if (m.type === 'egreso' && norm(m.note) === nn) counts[m.cat] = (counts[m.cat] || 0) + 1; });
  const best = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
  if (best) return { cat: best[0], why: 'como antes' };
  // 2) reglas por palabra clave
  const r = RULES.find(([, re]) => re.test(n));
  return r ? { cat: r[0], why: 'sugerida' } : null;
}

// ---------- accesos rápidos ----------
// Rápidos: lo que más repites últimamente (sin fijos, cuotas, ahorro ni depa).
// Mira las últimas 6 semanas; si ahí hay poco, amplía a 3 meses, 6 meses y luego todo.
function quickItems() {
  const t = today();
  const pool = db.movements.filter(m => m.type === 'egreso' && m.note && !m.rec && !m.cuota
    && !NO_GASTO.includes(m.cat) && !/\d+\s*\/\s*\d+\s*$/.test(m.note) && m.date <= t);
  const top = since => {
    const groups = {};
    pool.filter(m => m.date >= since).forEach(m => {
      const k = norm(m.note) + '|' + m.cat;
      const g = groups[k] || (groups[k] = { n: 0, last: m });
      g.n++; if (byDateDesc(m, g.last) < 0) g.last = m;
    });
    // más veces primero; a igual cantidad, el usado más recientemente
    return Object.values(groups).filter(g => g.n >= 2)
      .sort((a, b) => b.n - a.n || b.last.date.localeCompare(a.last.date)).slice(0, 8).map(g => g.last);
  };
  let best = [];
  for (const days of [42, 90, 180, 100000]) {
    best = top(addDays(t, -days));
    if (best.length >= 3) break;
  }
  return best;
}

const BUDGET_CATS = CATS_EGRESO.filter(c => !NO_GASTO.includes(c.id));
const CUOTA_CATS = ['deuda', 'depa']; // categorías que pueden ser compras en cuotas

// Agrupa las cuotas (Deuda o Depa con nota "Nombre n/N"): sirve para las creadas aquí y las importadas del Excel
function cuotaGroups() {
  const groups = {}, t = today();
  db.movements.forEach(m => {
    if (m.type !== 'egreso' || !CUOTA_CATS.includes(m.cat)) return;
    const mt = (m.note || '').match(/^(.*?)\s*(\d+)\s*\/\s*(\d+)\s*$/);
    if (!mt) return;
    const key = mt[1].trim().toLowerCase() + '|' + mt[3];
    const g = groups[key] || (groups[key] = { name: mt[1].trim(), total: +mt[3], items: [] });
    g.items.push(m);
  });
  return Object.entries(groups).map(([key, g]) => {
    g.items.sort((a, b) => a.date.localeCompare(b.date));
    g.key = key;
    g.future = g.items.filter(m => m.date > t);
    g.paid = g.total - g.future.length;
    g.remaining = g.future.reduce((s, m) => s + m.amount, 0);
    g.last = g.items[g.items.length - 1].date;
    g.next = g.future[0];
    g.cat = (g.future[0] || g.items[g.items.length - 1]).cat; // categoría de la compra (la de la próxima cuota)
    return g;
  }).filter(g => g.future.length).sort((a, b) => a.last.localeCompare(b.last));
}

// ---------- tarjetas de crédito ----------
const cardById = id => db.cards.find(c => c.id === id);
const tcBadge = m => !m.tc ? '' : `<span class="badge">💳 ${cardById(m.cardId) ? esc(cardById(m.cardId).name) : 'TC'}</span>`;
// tarjeta sugerida para un gasto nuevo: la última usada, o la primera
function lastCardId() {
  const m = db.movements.filter(x => x.tc && cardById(x.cardId)).sort(byDateDesc)[0];
  return m ? m.cardId : db.cards.length ? db.cards[0].id : '';
}
const cardOptions = sel => db.cards.map(c => `<option value="${c.id}" ${c.id === sel ? 'selected' : ''}>💳 ${esc(c.name)}</option>`).join('')
  + `<option value="" ${cardById(sel) ? '' : 'selected'}>Sin especificar</option>`;
// movimientos con TC sin tarjeta válida, de los últimos 3 meses
const unassignedTc = () => { const from = shiftMonth(today().slice(0, 7), -2) + '-01';
  return db.movements.filter(m => m.type === 'egreso' && m.tc && !cardById(m.cardId) && m.date >= from).sort(byDateDesc); };

// ---------- estado de cuenta de una tarjeta ----------
// períodos de facturación: el abierto (cierra en curClose) y el ya facturado (cerró en prevClose)
function cardPeriods(card) {
  const { close, pay } = card, t = today(), ym = t.slice(0, 7);
  const closeOn = m => dateIn(m, close);
  const curClose = t <= closeOn(ym) ? closeOn(ym) : closeOn(shiftMonth(ym, 1));
  const prevClose = closeOn(shiftMonth(curClose.slice(0, 7), -1));
  const prevPrev = closeOn(shiftMonth(curClose.slice(0, 7), -2));
  const payFor = c => dateIn(pay > close ? c.slice(0, 7) : shiftMonth(c.slice(0, 7), 1), pay);
  const period = (from, to) => {
    const items = db.movements.filter(m => m.type === 'egreso' && m.tc && m.cardId === card.id && m.date > from && m.date <= to).sort(byDateDesc);
    return { from: addDays(from, 1), to, items, total: items.reduce((s, m) => s + m.amount, 0), payDate: payFor(to) };
  };
  return { open: period(prevClose, curClose), billed: period(prevPrev, prevClose) };
}

// ---------- recordatorio de respaldo ----------
const BACKUP_DAYS = 14;
