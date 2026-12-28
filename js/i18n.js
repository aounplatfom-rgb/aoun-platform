// محرك ترجمة ذاتي يدعم 15 لغة مع ضبط الاتجاه (LTR / RTL) ونظام التحقق الفوري تحت كل حقل.
window.I18n = (() => {
  const supported = ['tr', 'ar', 'en', 'ru', 'hi', 'es', 'pt', 'de', 'fr', 'ur', 'it', 'ja', 'zh', 'ko', 'id'];
  const rtlLanguages = ['ar', 'ur'];
  let language = 'tr';
  try {
    const saved = localStorage.getItem('aoun-language');
    if (supported.includes(saved)) language = saved;
  } catch (_) {}

  const textNodes = [];
  const attributes = [];
  const dynamic = new Map();
  const initialTitle = document.title;

  function t(source) {
    return window.AOUN_TRANSLATIONS[source]?.[language] || source;
  }

  function format(source, vars = {}) {
    let str = t(source);
    for (const [k, v] of Object.entries(vars)) {
      str = str.replaceAll(`{${k}}`, v ?? '');
    }
    return str;
  }

  function setText(element, source, translate = true, vars = null) {
    if (!element) return;
    dynamic.set(element, { source, translate, vars });
    element.textContent = translate ? (vars ? format(source, vars) : t(source)) : source;
  }

  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let node;
  while ((node = walker.nextNode())) {
    if (node.parentElement.closest('script, style, #language')) continue;
    if (node.textContent.trim()) textNodes.push({ node, source: node.textContent });
  }

  document.querySelectorAll('[placeholder], [aria-label], img[alt]').forEach(element => {
    for (const name of ['placeholder', 'aria-label', 'alt']) {
      if (element.hasAttribute(name)) {
        attributes.push({ element, name, source: element.getAttribute(name) });
      }
    }
  });

  function apply(next) {
    language = supported.includes(next) ? next : 'tr';
    const isRtl = rtlLanguages.includes(language);
    try { localStorage.setItem('aoun-language', language); } catch (_) {}
    document.documentElement.lang = language;
    document.documentElement.dir = isRtl ? 'rtl' : 'ltr';

    const bsLink = document.getElementById('bootstrap-style');
    if (bsLink) {
      bsLink.href = 'https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap' + (isRtl ? '.rtl' : '') + '.min.css';
    }
    const langSelect = document.getElementById('language');
    if (langSelect) langSelect.value = language;

    document.title = t(initialTitle.split(' | ')[0]) + ' | AOUN';

    textNodes.forEach(({ node, source }) => {
      if (node.isConnected) node.textContent = source.replace(source.trim(), t(source.trim()));
    });

    attributes.forEach(({ element, name, source }) => {
      element.setAttribute(name, t(source));
    });

    dynamic.forEach(({ source, translate, vars }, element) => {
      if (element.isConnected) {
        element.textContent = translate ? (vars ? format(source, vars) : t(source)) : source;
      } else {
        dynamic.delete(element);
      }
    });

    // تحديث جميع رسائل الخطأ الحمراء الظاهرة تحت الحقول عند تبديل اللغة
    document.querySelectorAll('.field-error-msg[data-error-key]').forEach(errEl => {
      errEl.textContent = t(errEl.dataset.errorKey);
    });

    if (window.Aoun?.auth) Aoun.auth.languageCode = language;
    document.dispatchEvent(new Event('languagechange'));
  }

  const selectEl = document.getElementById('language');
  if (selectEl) {
    selectEl.addEventListener('change', event => apply(event.target.value));
  }

  return { t, format, setText, apply, get language() { return language; } };
})();

window.AounValidate = (() => {
  function getAnchor(el) {
    return el.closest('.phone-picker-wrap') || el;
  }

  function showError(el, errorKey) {
    if (!el) return;
    const anchor = getAnchor(el);
    el.classList.add('is-invalid-field');
    if (anchor !== el) anchor.classList.add('is-invalid-group');

    let msgEl = anchor.nextElementSibling;
    if (!msgEl || !msgEl.classList.contains('field-error-msg')) {
      msgEl = document.createElement('p');
      msgEl.className = 'field-error-msg';
      msgEl.setAttribute('role', 'alert');
      anchor.insertAdjacentElement('afterend', msgEl);
    }
    msgEl.dataset.errorKey = errorKey;
    msgEl.textContent = I18n.t(errorKey);
  }

  function clearError(el) {
    if (!el) return;
    const anchor = getAnchor(el);
    el.classList.remove('is-invalid-field');
    if (anchor !== el) anchor.classList.remove('is-invalid-group');
    const msgEl = anchor.nextElementSibling;
    if (msgEl && msgEl.classList.contains('field-error-msg')) {
      msgEl.remove();
    }
  }

  function clearForm(formEl) {
    if (!formEl) return;
    formEl.querySelectorAll('.is-invalid-field').forEach(el => el.classList.remove('is-invalid-field'));
    formEl.querySelectorAll('.is-invalid-group').forEach(el => el.classList.remove('is-invalid-group'));
    formEl.querySelectorAll('.field-error-msg').forEach(el => el.remove());
  }

  // إزالة رسالة الخطأ الحمراء تلقائياً بمجرد أن يبدأ المستخدم بالكتابة في الخانة
  document.addEventListener('input', e => {
    if (e.target && e.target.matches('input, textarea, select')) {
      clearError(e.target);
    }
  });
  document.addEventListener('change', e => {
    if (e.target && e.target.matches('input, textarea, select')) {
      if (e.target.name === 'skills') {
        const group = document.getElementById('reg-skills-group');
        if (group) clearError(group);
      } else {
        clearError(e.target);
      }
    }
  });

  return { showError, clearError, clearForm };
})();

I18n.apply(I18n.language);

// ترجمة مفتاح محدد إلى لغة محددة (مثلاً 'tr' للوحة الإدارة)
I18n.tForLang = function (text, lang) {
  const key = (text || "").trim();
  const entry = window.AOUN_TRANSLATIONS && window.AOUN_TRANSLATIONS[key];
  if (entry && entry[lang]) return entry[lang];
  return text;
};

// محرك الترجمة التلقائية للنصوص الحرة بين اللغات الـ 15 (قاموس أولاً + Google Translate sl=auto + MyMemory + ذاكرة محلية)
window.AounAutoTranslate = (() => {
  const CACHE_KEY = "aoun-auto-tr-cache-v2";
  let cache = {};
  try { cache = JSON.parse(localStorage.getItem(CACHE_KEY) || "{}"); } catch (_) {}

  function saveCache() {
    try { localStorage.setItem(CACHE_KEY, JSON.stringify(cache)); } catch (_) {}
  }

  async function translate(text, targetLang, sourceLang = "auto") {
    const clean = (text || "").trim();
    if (!clean) return "";

    // 1. فحص القاموس المحلي المعتمد أولاً (دقة 100%)
    const dictEntry = window.AOUN_TRANSLATIONS && window.AOUN_TRANSLATIONS[clean];
    if (dictEntry && dictEntry[targetLang]) return dictEntry[targetLang];

    // 2. فحص الذاكرة المؤقتة
    const src = sourceLang || "auto";
    const cacheId = `${src}|${targetLang}|${clean}`;
    if (cache[cacheId]) return cache[cacheId];

    // 3. المحرك الأساسي: Google Translate GTX (يدعم الاكتشاف التلقائي sl=auto لجميع اللغات الـ 15)
    try {
      const gUrl = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${encodeURIComponent(src)}&tl=${encodeURIComponent(targetLang)}&dt=t&q=${encodeURIComponent(clean)}`;
      const res = await fetch(gUrl);
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data) && Array.isArray(data[0])) {
          const translated = data[0].map(seg => (seg && seg[0]) ? seg[0] : "").join("").trim();
          if (translated) {
            cache[cacheId] = translated;
            saveCache();
            return translated;
          }
        }
      }
    } catch (_) {}

    // 4. المحرك الاحتياطي: MyMemory API
    try {
      const pairSrc = src === "auto" ? "en" : src;
      if (pairSrc !== targetLang) {
        const mUrl = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(clean)}&langpair=${encodeURIComponent(pairSrc + "|" + targetLang)}`;
        const res = await fetch(mUrl);
        if (res.ok) {
          const json = await res.json();
          const translated = (json && json.responseData && json.responseData.translatedText || "").trim();
          if (translated && translated.toLowerCase() !== "please select two distinct languages") {
            cache[cacheId] = translated;
            saveCache();
            return translated;
          }
        }
      }
    } catch (_) {}

    return clean;
  }

  return { translate };
})();
