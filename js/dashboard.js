// ترجمة بسيطة دون مكتبات إضافية. لا نترجم أسماء المستخدمين أو الطلبات المكتوبة يدويًا.
window.I18n = (() => {
  const supported = ['tr', 'ar', 'en'];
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

  function setText(element, source, translate = true) {
    if (!element) return;
    dynamic.set(element, { source, translate });
    element.textContent = translate ? t(source) : source;
  }

  // تُحفظ النصوص الأصلية مرة واحدة كي لا تتراكم الترجمة عند تغيير اللغة.
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let node;
  while ((node = walker.nextNode())) {
    if (node.parentElement.closest('script, style, #language')) continue;
    if (node.textContent.trim()) textNodes.push({ node, source: node.textContent });
  }

  document.querySelectorAll('[placeholder], [aria-label], img[alt]').forEach(element => {
    for (const name of ['placeholder', 'aria-label', 'alt']) {
      if (element.hasAttribute(name)) attributes.push({ element, name, source: element.getAttribute(name) });
    }
  });

  function apply(next) {
    language = supported.includes(next) ? next : 'tr';
    try { localStorage.setItem('aoun-language', language); } catch (_) {}
    document.documentElement.lang = language;
    document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr';
    document.getElementById('bootstrap-style').href =
      'https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap' +
      (language === 'ar' ? '.rtl' : '') +
      '.min.css';
    document.getElementById('language').value = language;
    document.title = t(initialTitle.split(' | ')[0]) + ' | AOUN';
    textNodes.forEach(({ node, source }) => {
      if (node.isConnected) node.textContent = source.replace(source.trim(), t(source.trim()));
    });
    attributes.forEach(({ element, name, source }) => element.setAttribute(name, t(source)));
    dynamic.forEach(({ source, translate }, element) => {
      if (element.isConnected) element.textContent = translate ? t(source) : source;
      else dynamic.delete(element);
    });
    if (window.Aoun?.auth) Aoun.auth.languageCode = language;
    document.dispatchEvent(new Event('languagechange'));
  }

  document.getElementById('language').addEventListener('change', event => apply(event.target.value));
  return { t, setText, apply, get language() { return language; } };
})();

I18n.apply(I18n.language);