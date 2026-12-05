// Language state: AR (default, RTL) / EN (LTR). Only the choice persists
// (localStorage). Flipping the language re-renders the current view.
let lang = localStorage.getItem('mizan_lang') || 'ar';

const dicts = { ar: null, en: null };

function t(key) {
  const d = dicts[lang] || dicts.ar;
  return key.split('.').reduce((o, k) => (o && o[k] !== undefined ? o[k] : undefined), d) ?? key;
}

function getLang() { return lang; }

function setLang(next) {
  if (next === lang) return;
  lang = next;
  localStorage.setItem('mizan_lang', next);
  applyDocumentDir();
}

function applyDocumentDir() {
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
}

// Called once at startup: binds the dictionaries and applies dir/lang.
// ar.js / en.js load before this file as classic <script> tags; their
// top-level `const ar` / `const en` live in the shared global lexical scope.
async function initLang() {
  if (typeof ar !== 'undefined') dicts.ar = ar;
  if (typeof en !== 'undefined') dicts.en = en;
  applyDocumentDir();
}

if (typeof module !== 'undefined' && module.exports) {
  // Node: allow explicit dictionary injection for verification scripts.
  module.exports = { initLang, t, getLang, setLang, dicts, applyDocumentDir };
}
