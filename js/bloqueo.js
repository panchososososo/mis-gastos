// Bloqueo con PIN y huella. Pide desbloquear al abrir la app y al volver tras 1 minuto en segundo plano.
// Es un bloqueo de privacidad (que nadie abra la app con tu celular en la mano): los datos siguen
// guardados en este navegador, igual que sin bloqueo. La configuración vive solo en este celular
// (no va en el respaldo): gastos.lock = { salt, hash, len, cred? }

const LOCK_KEY = 'gastos.lock';
const RELOCK_MS = 60 * 1000;
const lockCfg = () => { try { return JSON.parse(localStorage.getItem(LOCK_KEY)); } catch { return null; } };
const setLockCfg = c => { try { c ? localStorage.setItem(LOCK_KEY, JSON.stringify(c)) : localStorage.removeItem(LOCK_KEY); } catch {} };

// ---------- utilidades ----------
const toB64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf)));
const fromB64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
async function pinHash(pin, salt) {
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(salt + ':' + pin));
  return toB64(h);
}
async function pinOk(pin) { const c = lockCfg(); return !!c && (await pinHash(pin, c.salt)) === c.hash; }
const bioAvailable = async () => {
  try { return !!window.PublicKeyCredential && await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable(); }
  catch { return false; }
};
// huella / desbloqueo del celular (WebAuthn con el autenticador del propio teléfono)
async function bioRegister() {
  const cred = await navigator.credentials.create({ publicKey: {
    challenge: crypto.getRandomValues(new Uint8Array(32)),
    rp: { name: 'Mis Gastos' },
    user: { id: crypto.getRandomValues(new Uint8Array(16)), name: 'mis-gastos', displayName: 'Mis Gastos' },
    pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
    authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'discouraged' },
    timeout: 60000, attestation: 'none',
  } });
  return toB64(cred.rawId);
}
async function bioCheck() {
  const c = lockCfg(); if (!c || !c.cred) return false;
  try {
    await navigator.credentials.get({ publicKey: {
      challenge: crypto.getRandomValues(new Uint8Array(32)),
      allowCredentials: [{ type: 'public-key', id: fromB64(c.cred), transports: ['internal'] }],
      userVerification: 'required', timeout: 60000,
    } });
    return true;
  } catch { return false; }
}

// ---------- pantalla de bloqueo ----------
let locked = false, typed = '', fails = 0, waitUntil = 0, hiddenAt = 0;
const afterUnlock = [];
function whenUnlocked(fn) { locked ? afterUnlock.push(fn) : fn(); }
function renderDots(msg) {
  const len = (lockCfg() || {}).len || 4;
  $('lockDots').innerHTML = [...Array(len)].map((_, i) => `<i class="${i < typed.length ? 'on' : ''}"></i>`).join('');
  if (msg !== undefined) $('lockMsg').textContent = msg;
}
function lock() {
  const c = lockCfg(); if (!c) return;
  locked = true; typed = '';
  document.documentElement.classList.add('locked');
  $('lockBio').hidden = !c.cred;
  renderDots('Ingresa tu PIN');
  if (!$('lockScreen').open) $('lockScreen').showModal();
  if (c.cred) tryBio();
}
function unlock() {
  locked = false; typed = ''; fails = 0;
  document.documentElement.classList.remove('locked');
  $('lockScreen').close();
  afterUnlock.splice(0).forEach(fn => fn());
}
async function tryBio() { if (await bioCheck()) unlock(); }
async function pressKey(k) {
  if (!locked) return;
  if (Date.now() < waitUntil) { renderDots(`Espera ${Math.ceil((waitUntil - Date.now()) / 1000)} s`); return; }
  if (k === 'del') { typed = typed.slice(0, -1); renderDots(); return; }
  if (k === 'bio') { tryBio(); return; }
  const len = lockCfg().len;
  if (typed.length >= len) return;
  typed += k; renderDots();
  if (typed.length < len) return;
  if (await pinOk(typed)) { unlock(); return; }
  fails++; typed = '';
  if (fails >= 5) { waitUntil = Date.now() + 30000; fails = 0; }
  $('lockDots').classList.remove('shake'); void $('lockDots').offsetWidth; $('lockDots').classList.add('shake');
  renderDots(Date.now() < waitUntil ? 'Muchos intentos: espera 30 s' : 'PIN incorrecto');
}
$('keypad').onclick = e => { const b = e.target.closest('[data-k]'); if (b) pressKey(b.dataset.k); };
document.addEventListener('keydown', e => {
  if (!locked) return;
  if (/^\d$/.test(e.key)) pressKey(e.key); else if (e.key === 'Backspace') pressKey('del');
});
// que la tecla Atrás / Esc no cierre la pantalla de bloqueo
$('lockScreen').addEventListener('cancel', e => e.preventDefault());
$('lockScreen').addEventListener('close', () => { if (locked) $('lockScreen').showModal(); });
document.addEventListener('visibilitychange', () => {
  if (document.hidden) hiddenAt = Date.now();
  else if (!locked && lockCfg() && hiddenAt && Date.now() - hiddenAt >= RELOCK_MS) lock();
});

// ---------- configurar desde Opciones ----------
function renderLockBtn() { $('btnLock').textContent = lockCfg() ? '🔒 Bloqueo activado · cambiar' : '🔓 Activar bloqueo con PIN'; }
async function openLockCfg() {
  const c = lockCfg();
  $('lkTitle').textContent = c ? '🔒 Bloqueo' : '🔒 Activar bloqueo';
  $('lkCurBox').hidden = !c;
  $('lkNewLbl').textContent = c ? 'PIN nuevo (opcional, para cambiarlo)' : 'Elige un PIN de 4 a 6 números';
  ['lkCur', 'lkNew1', 'lkNew2'].forEach(id => $(id).value = '');
  $('lkOff').hidden = !c;
  const bio = await bioAvailable();
  $('lkBioRow').hidden = !bio;
  $('lkBio').checked = !!(c && c.cred);
  $('lkNoBio').hidden = bio;
  $('dlgLock').showModal();
}
$('btnLock').onclick = openLockCfg;
$('formLock').onsubmit = async e => {
  e.preventDefault();
  const c = lockCfg(), cur = $('lkCur').value, n1 = $('lkNew1').value, n2 = $('lkNew2').value;
  if (c && !(await pinOk(cur))) { toast('El PIN actual no es correcto'); return; }
  if (!c || n1 || n2) {
    if (!/^\d{4,6}$/.test(n1)) { toast('El PIN debe tener de 4 a 6 números'); return; }
    if (n1 !== n2) { toast('Los PIN no coinciden'); return; }
  }
  const next = c ? { ...c } : {};
  if (n1) { next.salt = toB64(crypto.getRandomValues(new Uint8Array(16))); next.hash = await pinHash(n1, next.salt); next.len = n1.length; }
  if ($('lkBio').checked && !next.cred) {
    try { next.cred = await bioRegister(); } catch { toast('No se pudo activar la huella'); return; }
  }
  if (!$('lkBio').checked) delete next.cred;
  setLockCfg(next);
  $('dlgLock').close(); renderLockBtn();
  toast(c ? 'Bloqueo actualizado' : 'Bloqueo activado · guardado');
};
$('lkOff').onclick = async () => {
  if (!(await pinOk($('lkCur').value))) { toast('Escribe tu PIN actual para quitar el bloqueo'); return; }
  setLockCfg(null); $('dlgLock').close(); renderLockBtn(); toast('Bloqueo quitado');
};

renderLockBtn();
if (lockCfg()) lock(); else document.documentElement.classList.remove('locked');
