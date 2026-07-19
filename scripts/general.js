/*
   - UI helpers: sanitize, isValidEmail
   - role-tabs wiring (sets hidden #role)
   - session helpers: setEncryptedSession/getEncryptedSession (optional)
   - login wiring fallback if you prefer centralised event listeners
   - M00851824
   - M01033352
*/

// --- Utility: Sanitize Input ---
// Removes potentially harmful characters from a string.
function sanitizeInput(str) {
  if (typeof str !== 'string') return '';
  return str.replace(/[<>\/'"`;]/g, '').trim();
}

// --- Utility: Validate Email ---
// Checks if a string follows a basic email format.
function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

// --- UI: Setup Role Tabs ---
// Manages the click/keyboard events for the login role switcher.
function setupRoleTabs() {
  var tabs = document.querySelectorAll('.role-tab');
  var hiddenRole = document.getElementById('role');
  if (!tabs || tabs.length === 0 || !hiddenRole) return;

  // --- Helper: Set Active Tab ---
  function setActive(selected) {
    for (var i = 0; i < tabs.length; i++) {
      var t = tabs[i];
      if (t === selected) {
        t.setAttribute('aria-pressed', 'true');
        hiddenRole.value = t.getAttribute('data-role') || '';
      } else {
        t.setAttribute('aria-pressed', 'false');
      }
    }
  }

  // initialize state
  if (hiddenRole.value) {
    var cur = document.querySelector('.role-tab[data-role="' + hiddenRole.value + '"]');
    if (cur) setActive(cur); else setActive(tabs[0]);
  } else setActive(tabs[0]);

  // Attach event listeners
  for (var j = 0; j < tabs.length; j++) {
    (function (t) {
      t.addEventListener('click', function () { setActive(t); });
      t.addEventListener('keydown', function (ev) {
        if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); setActive(t); }
      });
    })(tabs[j]);
  }
}

/* Minimal encrypted session (CryptoJS required if you choose encryption).
   If you do not want to include CryptoJS, use sessionStorage.setItem('clinic_session', JSON.stringify(...))
   Keep key usage noted in report (demo-only).
*/
var SESSION_KEY = 'clinic_session_token';
var CRYPTO_KEY = 'demo-secret-key-please-change'; // demo only; state in report

// --- Session: Set Encrypted Session ---
// Saves user data to sessionStorage, encrypting it if CryptoJS is available.
function setEncryptedSession(user) {
  try {
    if (typeof CryptoJS === 'undefined') {
      // fallback: store minimal session in sessionStorage (no encryption)
      sessionStorage.setItem(SESSION_KEY, JSON.stringify({ id: user.id || null, role: user.role || null, name: user.FirstName || user.name || '' }));
      return true;
    }
    var payload = { id: user.id || null, role: user.role || null, name: user.FirstName || user.name || '' };
    var json = JSON.stringify(payload);
    var encrypted = CryptoJS.AES.encrypt(json, CRYPTO_KEY).toString();
    sessionStorage.setItem(SESSION_KEY, encrypted);
    return true;
  } catch (e) {
    console.warn('setEncryptedSession failed', e);
    return false;
  }
}

// --- Session: Get Encrypted Session ---
// Retrieves and decrypts user data from sessionStorage.
function getEncryptedSession() {
  try {
    var val = sessionStorage.getItem(SESSION_KEY);
    if (!val) return null;
    if (typeof CryptoJS === 'undefined') {
      return JSON.parse(val);
    }
    var bytes = CryptoJS.AES.decrypt(val, CRYPTO_KEY);
    var plain = bytes.toString(CryptoJS.enc.Utf8);
    if (!plain) return null;
    return JSON.parse(plain);
  } catch (e) {
    console.warn('getEncryptedSession failed', e);
    return null;
  }
}

// --- Session: Clear Session ---
// Removes the session token from sessionStorage (logout).
function clearSession() {
  try { sessionStorage.removeItem(SESSION_KEY); } catch (e) { /* ignore */ }
}

// --- Global Export: AppUtils ---
// Exports helper functions to the window object for other scripts to use.
window.AppUtils = {
  sanitizeInput: sanitizeInput,
  isValidEmail: isValidEmail,
  setupRoleTabs: setupRoleTabs,
  setEncryptedSession: setEncryptedSession,
  getEncryptedSession: getEncryptedSession,
  clearSession: clearSession
};

// --- Initialization: Auto-setup Role Tabs ---
// Runs setupRoleTabs on page load if that UI component exists.
document.addEventListener('DOMContentLoaded', function () {
  try { setupRoleTabs(); } catch (e) { /* ignore */ }
}, { once: true });