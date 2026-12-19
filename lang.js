/* PumpTurn translation engine, shared by the landing page and the app.
   Dictionaries (lang-hi.js, lang-te.js) map the English text to the translation.
   Hindi and Telugu are fully translated; other languages fall back to English. */
(function () {
  "use strict";
  const D = window.PT_DICT || (window.PT_DICT = {});
  const FULL = ["hi", "te"];
  const LOCALE = { en: "en-IN", hi: "hi-IN", te: "te-IN" };
  const SKIP_TEXT = /^[\s\d:.,+%·–\-/()IVX]*$|^PumpTurn$|^\+91$/;
  let lang = localStorage.getItem("pt-lang") || "en";
  const missing = new Set();

  const fill = (s, v) => (v ? s.replace(/\{(\w+)\}/g, (m, k) => (v[k] != null ? v[k] : m)) : s);
  const isFull = (c = lang) => FULL.includes(c) && !!D[c];

  function tr(l, s, v) {
    let r = s;
    if (isFull(l)) {
      const d = D[l];
      if (d && d[s] != null) r = d[s];
      else missing.add(s);
    }
    return fill(r, v);
  }
  const t = (s, v) => tr(lang, s, v);
  // Names and other user data: translate when we know the name, never report as missing.
  const tn = s => (isFull() && D[lang] && D[lang][s]) || s;

  function lookup(key) {
    if (!isFull()) return key;
    const d = D[lang] || {};
    if (d[key] != null) return d[key];
    const h = key.match(/^([+]?[\d.]+) h$/);
    if (h) return fill(d["{n} h"] || "{n} h", { n: h[1] });
    if (!SKIP_TEXT.test(key)) missing.add(key);
    return key;
  }

  // Translate the static text and labels inside root, keeping the English
  // original on each node so the page can be switched back and forth.
  function translateDOM(root, skip) {
    const sel = "script,style,noscript" + (skip ? "," + skip : "");
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: n => {
        const p = n.parentElement;
        if (!p || p.closest(sel) || p.closest("[data-notr]")) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    let n;
    while ((n = w.nextNode())) {
      const raw = n.nodeValue;
      if (n.__tr === undefined || raw !== n.__tr) n.__en = raw;
      const src = n.__en, key = src.trim().replace(/\s+/g, " ");
      if (!key) continue;
      const lead = src.match(/^\s*/)[0], trail = src.match(/\s*$/)[0];
      const out = SKIP_TEXT.test(key) ? src : lead + lookup(key) + trail;
      if (n.nodeValue !== out) n.nodeValue = out;
      n.__tr = out;
    }
    root.querySelectorAll("[placeholder],[aria-label],[title]").forEach(el => {
      if (el.closest(sel) || el.closest("[data-notr]")) return;
      el.__enA = el.__enA || {}; el.__trA = el.__trA || {};
      ["placeholder", "aria-label", "title"].forEach(a => {
        const cur = el.getAttribute(a);
        if (cur == null) return;
        if (el.__trA[a] === undefined || cur !== el.__trA[a]) el.__enA[a] = cur;
        const out = lookup(el.__enA[a].trim());
        if (cur !== out) el.setAttribute(a, out);
        el.__trA[a] = out;
      });
    });
  }

  window.PTL = {
    FULL, D, t, tr, tn, missing, isFull, translateDOM,
    get lang() { return lang; },
    setLang(c) { lang = c; },
    locale: () => LOCALE[isFull() ? lang : "en"],
    // Run fn with another language active (used to speak English when no voice exists).
    withLang(c, fn) { const p = lang; lang = c; try { return fn(); } finally { lang = p; } }
  };
})();
