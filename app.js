(() => {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const SVGNS = "http://www.w3.org/2000/svg";

  /* ---------------- toast ---------------- */
  const toastEl = $("#toast");
  let toastT;
  function toast(msg, ms = 3200) {
    toastEl.textContent = msg;
    toastEl.classList.add("is-on");
    clearTimeout(toastT);
    toastT = setTimeout(() => toastEl.classList.remove("is-on"), ms);
  }

  /* ---------------- nav ---------------- */
  const nav = $("#nav");
  const onScroll = () => nav.classList.toggle("is-scrolled", scrollY > 40);
  addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  const burger = $("#burger"), drawer = $("#drawer");
  function setDrawer(open) {
    drawer.hidden = !open;
    burger.setAttribute("aria-expanded", String(open));
    burger.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    $("use", burger).setAttribute("href", open ? "#i-x" : "#i-menu");
  }
  burger.addEventListener("click", () => setDrawer(drawer.hidden));
  drawer.addEventListener("click", e => { if (e.target.closest("a,button")) setDrawer(false); });

  /* ---------------- hero video ---------------- */
  const video = $("#heroVideo"), vBtn = $("#videoToggle");
  if (reduceMotion) { video.removeAttribute("autoplay"); video.pause(); }
  function syncVideoBtn() {
    const paused = video.paused;
    $("use", vBtn).setAttribute("href", paused ? "#i-play" : "#i-pause");
    vBtn.setAttribute("aria-label", paused ? "Play background video" : "Pause background video");
  }
  vBtn.addEventListener("click", () => { video.paused ? video.play() : video.pause(); });
  video.addEventListener("play", syncVideoBtn);
  video.addEventListener("pause", syncVideoBtn);
  syncVideoBtn();

  // hero countdown
  let heroSecs = 80 * 60;
  const heroCd = $("#heroCountdown");
  const fmt = s => { s = Math.max(0, Math.round(s)); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return `${h}:${String(m).padStart(2, "0")}:${String(x).padStart(2, "0")}`; };
  setInterval(() => { heroSecs = heroSecs > 0 ? heroSecs - 1 : 80 * 60; heroCd.textContent = fmt(heroSecs); }, 1000);

  /* ---------------- marquee: duplicate for seamless loop ---------------- */
  const track = $(".strip__track");
  if (!reduceMotion) track.innerHTML += track.innerHTML.replace(/<span>/g, '<span aria-hidden="true">');

  /* ---------------- reveal on scroll ---------------- */
  const io = new IntersectionObserver(entries => {
    entries.forEach(en => { if (en.isIntersecting) { en.target.classList.add("is-in"); io.unobserve(en.target); } });
  }, { threshold: .15, rootMargin: "0px 0px -40px 0px" });
  $$(".reveal").forEach((el, i) => {
    const sib = el.parentElement ? [...el.parentElement.children].filter(c => c.classList.contains("reveal")) : [];
    el.style.transitionDelay = `${Math.min(sib.indexOf(el), 6) * 70}ms`;
    io.observe(el);
  });

  /* =========================================================
     LANGUAGE
     ========================================================= */
  const LANGS = window.PT_LANGS, I18N = window.PT_I18N;
  const langBtn = $("#langBtn"), langMenu = $("#langMenu"), langList = $("#langList"), langSearch = $("#langSearch");
  let current = localStorage.getItem("pt-lang") || "en";
  if (!LANGS.some(l => l.code === current)) current = "en";
  let activeIdx = -1;

  const FONT_FAMILIES = {
    Devanagari: "Devanagari", Bengali: "Bengali", Gujarati: "Gujarati", Kannada: "Kannada",
    Malayalam: "Malayalam", Gurmukhi: "Gurmukhi", Oriya: "Oriya", Tamil: "Tamil", Telugu: "Telugu"
  };
  const loadedFonts = new Set();
  function loadScriptFont(script) {
    const fam = FONT_FAMILIES[script];
    if (!fam || loadedFonts.has(fam)) return;
    loadedFonts.add(fam);
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = `https://fonts.googleapis.com/css2?family=Noto+Serif+${fam}:wght@500;600&family=Noto+Sans+${fam}:wght@400;600;700&display=swap`;
    document.head.appendChild(link);
  }

  function renderLangList(filter = "") {
    const q = filter.trim().toLowerCase();
    const items = LANGS.filter(l => !q || l.en.toLowerCase().includes(q) || l.native.toLowerCase().includes(q) || l.code === q);
    langList.innerHTML = "";
    if (!items.length) { langList.innerHTML = '<li class="lang__empty">No language found</li>'; activeIdx = -1; return; }
    items.forEach(l => {
      const li = document.createElement("li");
      li.className = "lang__opt";
      li.setAttribute("role", "option");
      li.id = `lang-${l.code}`;
      li.dataset.code = l.code;
      li.setAttribute("aria-selected", String(l.code === current));
      const translated = !!I18N[l.code] && l.code !== "en";
      li.innerHTML = `<span class="lang__native" ${l.rtl ? 'dir="rtl"' : ""} lang="${l.code}">${l.native}${translated ? '<span class="lang__badge">Translated</span>' : ""}</span><span class="lang__en">${l.en}</span>`;
      langList.appendChild(li);
    });
    activeIdx = -1;
  }

  function openLang() {
    langMenu.hidden = false;
    langBtn.setAttribute("aria-expanded", "true");
    langSearch.value = "";
    renderLangList();
    requestAnimationFrame(() => {
      langSearch.focus();
      const sel = $('[aria-selected="true"]', langList);
      sel && sel.scrollIntoView({ block: "nearest" });
    });
  }
  function closeLang(focusBtn = true) {
    langMenu.hidden = true;
    langBtn.setAttribute("aria-expanded", "false");
    if (focusBtn) langBtn.focus();
  }
  langBtn.addEventListener("click", () => langMenu.hidden ? openLang() : closeLang());
  document.addEventListener("click", e => { if (!langMenu.hidden && !e.target.closest("#lang")) closeLang(false); });
  langSearch.addEventListener("input", () => renderLangList(langSearch.value));
  langList.addEventListener("click", e => { const o = e.target.closest(".lang__opt"); if (o) { setLang(o.dataset.code, true); closeLang(); } });
  langMenu.addEventListener("keydown", e => {
    const opts = $$(".lang__opt", langList);
    if (e.key === "Escape") { e.preventDefault(); closeLang(); return; }
    if (!opts.length) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      activeIdx = e.key === "ArrowDown" ? Math.min(opts.length - 1, activeIdx + 1) : Math.max(0, activeIdx - 1);
      opts.forEach((o, i) => o.classList.toggle("is-active", i === activeIdx));
      opts[activeIdx].scrollIntoView({ block: "nearest" });
      langSearch.setAttribute("aria-activedescendant", opts[activeIdx].id);
    } else if (e.key === "Enter") {
      e.preventDefault();
      const o = opts[Math.max(0, activeIdx)];
      setLang(o.dataset.code, true); closeLang();
    }
  });

  function setLang(code, announce) {
    const meta = LANGS.find(l => l.code === code) || LANGS[0];
    current = meta.code;
    localStorage.setItem("pt-lang", current);
    $("#langCurrent").textContent = meta.native;
    const dict = I18N[current];
    const base = I18N.en;
    const use = dict || base;
    $$("[data-i18n]").forEach(el => { const k = el.dataset.i18n; el.textContent = use[k] ?? base[k] ?? el.textContent; });
    $$("[data-i18n-html]").forEach(el => { const k = el.dataset.i18nHtml; el.innerHTML = use[k] ?? base[k] ?? el.innerHTML; });

    const html = document.documentElement;
    if (dict && current !== "en") {
      html.lang = current;
      html.dataset.script = "indic";
      loadScriptFont(meta.script);
      const fam = FONT_FAMILIES[meta.script];
      html.style.setProperty("--font-display", `"Noto Serif ${fam}", "Cormorant Garamond", serif`);
      html.style.setProperty("--font-body", `"Manrope", "Noto Sans ${fam}", "Nirmala UI", system-ui, sans-serif`);
    } else {
      html.lang = "en";
      delete html.dataset.script;
      html.style.removeProperty("--font-display");
      html.style.removeProperty("--font-body");
    }
    if (announce) {
      if (current === "en") toast("Language set to English");
      else if (dict) toast(`${meta.native} · ${meta.en}: headings and menus translated`);
      else toast(`${meta.native} · ${meta.en}: translation coming soon, showing English for now`, 4200);
    }
  }
  setLang(current, false);

  /* =========================================================
     LIVE MAP SIMULATION
     ========================================================= */
  const FIELDS = [
    { id: "f1", name: "Ramesh",  area: "North field", ac: 2.0, hours: 3.0, pts: "60,70 290,58 300,258 72,266",   lbl: [180, 150], inlet: [185, 262], valve: [185, 281], route: "M450 462 V300 H185 V262" },
    { id: "f2", name: "Lakshmi", area: "Mango plot",  ac: 1.6, hours: 2.5, pts: "322,62 572,66 562,258 332,260", lbl: [447, 150], inlet: [450, 260], valve: [450, 281], route: "M450 462 V260" },
    { id: "f3", name: "Suresh",  area: "South field", ac: 2.4, hours: 3.0, pts: "602,66 842,78 832,262 592,258", lbl: [717, 155], inlet: [715, 260], valve: [715, 281], route: "M450 462 V300 H715 V260", credit: 1.5 },
    { id: "f4", name: "Anjali",  area: "Paddy",       ac: 2.2, hours: 3.5, pts: "58,342 362,338 352,522 70,528", lbl: [205, 440], inlet: [250, 340], valve: [250, 319], route: "M450 462 V300 H250 V340" },
    { id: "f5", name: "Imran",   area: "Sugarcane",   ac: 1.8, hours: 3.0, pts: "540,338 842,346 832,526 550,520", lbl: [690, 440], inlet: [650, 340], valve: [650, 319], route: "M450 462 V300 H650 V340" }
  ];
  const SIM_MIN_PER_SEC = 3; // 1 real second = 3 minutes of pump time

  const mapEl = $("#villageMap");
  const gFields = $("#fields"), gPipes = $("#pipes"), gWater = $("#water"), gValves = $("#valves");
  const el = (tag, attrs = {}, parent) => { const n = document.createElementNS(SVGNS, tag); for (const k in attrs) n.setAttribute(k, attrs[k]); parent && parent.appendChild(n); return n; };

  const state = FIELDS.map((f, i) => ({ ...f, status: i === 0 ? "run" : "wait", left: f.hours * 60, lost: 0, credit: f.credit || 0 }));
  state[0].left = 165; // demo starts mid-turn
  let activeIdxMap = 0, cut = false;

  // build fields
  state.forEach(f => {
    const g = el("g", { class: "field", id: `fld-${f.id}`, tabindex: "0", role: "button", "aria-label": `${f.name}, ${f.area}` }, gFields);
    f.g = g;
    f.shape = el("polygon", { points: f.pts, class: "field-shape", fill: "#C9B07A" }, g);
    el("polygon", { points: f.pts, fill: "url(#rows)", "pointer-events": "none" }, g);
    el("polygon", { points: f.pts, class: "field-wet", fill: "#5A4630" }, g);
    el("polygon", { points: f.pts, class: "field-wet", fill: "url(#rows)" }, g);
    el("polygon", { points: f.pts, class: "field-hatch", fill: "url(#hatch)" }, g);
    el("polygon", { points: f.pts, class: "field-outline" }, g);
    [0, 1, 2].forEach(() => el("circle", { class: "ripple", cx: f.inlet[0], cy: f.inlet[1] + (f.inlet[1] < 300 ? -14 : 14), r: 4 }, g));
    const t1 = el("text", { x: f.lbl[0], y: f.lbl[1], "text-anchor": "middle", class: "field-label" }, g); t1.textContent = f.name;
    f.subText = el("text", { x: f.lbl[0], y: f.lbl[1] + 20, "text-anchor": "middle", class: "field-sub" }, g);
    g.addEventListener("click", () => fieldInfo(f));
    g.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); fieldInfo(f); } });
  });

  // pipes
  state.forEach(f => {
    el("path", { d: f.route, class: "pipe-outer" }, gPipes);
  });
  state.forEach(f => {
    el("path", { d: f.route, class: "pipe-inner" }, gPipes);
  });
  // valves
  state.forEach(f => {
    const vg = el("g", { class: "valve-g", transform: `translate(${f.valve[0]} ${f.valve[1]})` }, gValves);
    el("circle", { r: 8, class: "valve" }, vg);
    el("line", { x1: -5, y1: 0, x2: 5, y2: 0, class: "valve-bar" }, vg);
    f.valveG = vg;
  });

  let fillPath, flowPath;
  function runWater(f, instant) {
    gWater.innerHTML = "";
    fillPath = el("path", { d: f.route, class: "water-fill" }, gWater);
    flowPath = el("path", { d: f.route, class: "water-flow" }, gWater);
    const L = fillPath.getTotalLength();
    fillPath.style.strokeDasharray = L;
    if (instant || reduceMotion) { fillPath.style.strokeDashoffset = 0; flowPath.style.opacity = 1; return; }
    fillPath.style.strokeDashoffset = L;
    flowPath.style.opacity = 0;
    fillPath.getBoundingClientRect();
    requestAnimationFrame(() => {
      fillPath.style.strokeDashoffset = 0;
      setTimeout(() => { if (flowPath) flowPath.style.opacity = 1; }, 1100);
    });
  }

  const hrs = m => `${(m / 60).toFixed(1)} h`;
  function render() {
    state.forEach((f, i) => {
      const active = i === activeIdxMap && f.status === "run";
      f.g.classList.toggle("is-active", active);
      f.g.classList.toggle("is-cut", active && cut);
      f.valveG.classList.toggle("is-open", active);
      f.shape.setAttribute("fill", f.status === "done" ? "#6E9A3E" : "#C9B07A");
      f.subText.textContent = active ? (cut ? "POWER CUT" : "IRRIGATING") : f.status === "done" ? "DONE" : `${f.ac} ac · WAITING`;
    });
    const a = state[activeIdxMap];
    mapEl.classList.toggle("is-cut", cut);
    $("#pumpStatus").classList.toggle("is-cut", cut);
    $(".live-dot", $("#pumpStatus")).classList.toggle("is-cut", cut);
    $("#pumpState").textContent = cut ? "Power cut · pump stopped" : "Pump running";
    $("#pumpWho").textContent = `${a.name} · ${a.area}`;
    $(".mappanel__timer").classList.toggle("is-cut", cut);
    $("#turnLeft").textContent = fmt(a.left * 60);

    const q = $("#queue");
    q.innerHTML = "";
    state.forEach((f, i) => {
      const li = document.createElement("li");
      const active = i === activeIdxMap && f.status === "run";
      li.classList.toggle("is-active", active);
      let tag;
      if (active && cut) tag = '<span class="queue__tag tag--cut">Power cut</span>';
      else if (active) tag = '<span class="queue__tag tag--run">Running</span>';
      else if (f.status === "done") tag = '<span class="queue__tag tag--done">Done</span>';
      else tag = '<span class="queue__tag tag--wait">Waiting</span>';
      const credit = (f.credit + f.lost / 60) > 0.04 ? `<span class="queue__credit">+${(f.credit + f.lost / 60).toFixed(1)} h</span>` : "";
      li.innerHTML = `<span class="queue__n">${i + 1}</span><span class="queue__name">${f.name}</span>${credit}${tag}`;
      q.appendChild(li);
    });
    const cutBtn = $("#cutBtn");
    cutBtn.classList.toggle("is-on", cut);
    $("span", cutBtn).textContent = cut ? "Power is back" : "Simulate power cut";
    $("use", cutBtn).setAttribute("href", cut ? "#i-check" : "#i-zap");
  }

  function nextTurn() {
    const a = state[activeIdxMap];
    a.status = "done";
    cut = false;
    let n = state.findIndex(f => f.status === "wait");
    if (n === -1) { // new cycle
      state.forEach(f => { f.status = "wait"; f.left = f.hours * 60; f.credit += f.lost / 60; f.lost = 0; });
      n = 0;
      toast("Cycle complete. A new cycle starts, and lost time is carried forward as credit.");
    }
    activeIdxMap = n;
    state[n].status = "run";
    runWater(state[n]);
    render();
  }

  $("#nextBtn").addEventListener("click", nextTurn);
  $("#cutBtn").addEventListener("click", () => {
    cut = !cut;
    if (cut) toast(`Power cut during ${state[activeIdxMap].name}'s turn. Lost minutes are now being counted.`);
    else toast(`Power restored. ${state[activeIdxMap].name} has +${hrs(state[activeIdxMap].lost)} credit for the next cycle.`);
    render();
  });

  function fieldInfo(f) {
    const status = f.status === "run" ? (cut ? "Power cut now" : "Irrigating now") : f.status === "done" ? "Done this cycle" : "Waiting";
    const credit = f.credit + f.lost / 60;
    toast(`${f.name} · ${f.area} · ${f.ac} acres · ${f.hours} h share · ${status}${credit > 0.04 ? ` · +${credit.toFixed(1)} h credit` : ""}`, 4200);
  }

  // tick, only while the map is on screen
  let mapVisible = false;
  new IntersectionObserver(([en]) => { mapVisible = en.isIntersecting; }, { threshold: .2 }).observe(mapEl);
  setInterval(() => {
    if (!mapVisible || document.hidden) return;
    const a = state[activeIdxMap];
    if (cut) { a.lost += SIM_MIN_PER_SEC; }
    else {
      a.left -= SIM_MIN_PER_SEC;
      if (a.left <= 0) { a.left = 0; nextTurn(); return; }
    }
    render();
  }, 1000);

  runWater(state[0], true);
  render();

  /* =========================================================
     AUTH MODAL (front-end demo only)
     ========================================================= */
  const modal = $("#authModal"), panel = $(".modal__panel", modal);
  const tabs = $(".tabs", modal), tabLogin = $("#tabLogin"), tabSignup = $("#tabSignup");
  const stepPhone = $("#stepPhone"), stepOtp = $("#stepOtp"), stepDone = $("#stepDone");
  const fName = $("#fName"), fPhone = $("#fPhone"), fVillage = $("#fVillage");
  const otpInputs = $$("#otpBoxes input");
  let mode = "login", lastFocus = null, resendTimer;

  function setMode(m) {
    mode = m;
    tabs.classList.toggle("is-signup", m === "signup");
    tabLogin.setAttribute("aria-selected", String(m === "login"));
    tabSignup.setAttribute("aria-selected", String(m === "signup"));
    $$(".signup-only", stepPhone).forEach(n => n.hidden = m !== "signup");
    $("#authTitle").textContent = m === "login" ? "Welcome back" : "Join your village";
    $("#authSub").textContent = m === "login"
      ? "Log in with your mobile number. We'll send a one-time code."
      : "Tell us who you are. Two members of your village will approve you.";
    showStep(stepPhone);
    clearErrors();
  }
  function showStep(s) {
    [stepPhone, stepOtp, stepDone].forEach(n => n.hidden = n !== s);
    const first = s === stepOtp ? otpInputs[0] : $("input:not([type=hidden]), button.btn", s);
    setTimeout(() => {
      const target = s === stepPhone ? (mode === "signup" ? fName : fPhone) : first;
      target && target.focus();
    }, 60);
  }
  function openModal(m) {
    lastFocus = document.activeElement;
    modal.hidden = false;
    document.body.style.overflow = "hidden";
    setMode(m);
  }
  function closeModal() {
    modal.hidden = true;
    document.body.style.overflow = "";
    clearInterval(resendTimer);
    lastFocus && lastFocus.focus();
  }
  const hasSession = () => !!localStorage.getItem("pt-session");
  $$("[data-auth]").forEach(b => b.addEventListener("click", () => hasSession() ? (location.href = "app/") : openModal(b.dataset.auth)));
  if (hasSession()) {
    $$(".nav [data-auth='login']").forEach(b => { b.textContent = "My village"; });
    $$(".nav [data-auth='signup'] [data-i18n]").forEach(b => { b.removeAttribute("data-i18n"); b.textContent = "Open app"; });
  }
  $("#goApp").addEventListener("click", () => { location.href = "app/"; });
  if (location.hash === "#login" || location.hash === "#signup") {
    const m = location.hash.slice(1);
    history.replaceState(null, "", location.pathname);
    setTimeout(() => openModal(m), 300);
  }
  modal.addEventListener("click", e => { if (e.target.closest("[data-close]")) closeModal(); });
  tabLogin.addEventListener("click", () => setMode("login"));
  tabSignup.addEventListener("click", () => setMode("signup"));
  tabs.addEventListener("keydown", e => {
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") { const m = mode === "login" ? "signup" : "login"; setMode(m); (m === "login" ? tabLogin : tabSignup).focus(); }
  });
  document.addEventListener("keydown", e => {
    if (modal.hidden) return;
    if (e.key === "Escape") closeModal();
    if (e.key === "Tab") { // focus trap
      const f = $$('button:not([disabled]), input, [tabindex="0"]', panel).filter(n => n.offsetParent !== null);
      if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });

  function setErr(input, errEl, msg) {
    const field = input.closest(".field");
    field && field.classList.toggle("has-err", !!msg);
    errEl.textContent = msg || "";
    input.setAttribute("aria-invalid", msg ? "true" : "false");
  }
  function clearErrors() {
    setErr(fPhone, $("#errPhone"), "");
    setErr(fName, $("#errName"), "");
    $("#errOtp").textContent = "";
    $("#otpBoxes").classList.remove("has-err");
  }
  fPhone.addEventListener("input", () => { fPhone.value = fPhone.value.replace(/\D/g, "").slice(0, 10); if ($("#errPhone").textContent) validatePhone(); });
  fPhone.addEventListener("blur", () => fPhone.value && validatePhone());
  fName.addEventListener("blur", () => mode === "signup" && fName.value && validateName());
  function validatePhone() {
    const v = fPhone.value;
    let msg = "";
    if (!v) msg = "Enter your mobile number.";
    else if (v.length < 10) msg = "Mobile numbers have 10 digits.";
    else if (!/^[6-9]/.test(v)) msg = "Indian mobile numbers start with 6, 7, 8 or 9.";
    setErr(fPhone, $("#errPhone"), msg);
    return !msg;
  }
  function validateName() {
    const msg = fName.value.trim().length < 2 ? "Enter your name so neighbours recognise you." : "";
    setErr(fName, $("#errName"), msg);
    return !msg;
  }

  const fakeWait = (btn, ms = 900) => new Promise(r => { btn.classList.add("is-loading"); setTimeout(() => { btn.classList.remove("is-loading"); r(); }, ms); });

  stepPhone.addEventListener("submit", async e => {
    e.preventDefault();
    const okName = mode === "signup" ? validateName() : true;
    const okPhone = validatePhone();
    if (!okName || !okPhone) { (okName ? fPhone : fName).focus(); return; }
    await fakeWait($("#sendOtp"));
    $("#otpPhone").textContent = `+91 ${fPhone.value.slice(0, 5)} ${fPhone.value.slice(5)}`;
    otpInputs.forEach(i => i.value = "");
    showStep(stepOtp);
    startResend();
  });
  $("#changePhone").addEventListener("click", () => showStep(stepPhone));

  function startResend() {
    let t = 30;
    const btn = $("#resend");
    btn.disabled = true;
    btn.innerHTML = `Resend in <span id="resendT">${t}</span>s`;
    clearInterval(resendTimer);
    resendTimer = setInterval(() => {
      t--;
      if (t <= 0) { clearInterval(resendTimer); btn.disabled = false; btn.textContent = "Resend code"; }
      else $("#resendT").textContent = t;
    }, 1000);
  }
  $("#resend").addEventListener("click", () => { toast("Demo: a new code would be sent now."); startResend(); });

  otpInputs.forEach((inp, i) => {
    inp.addEventListener("input", () => {
      const digits = inp.value.replace(/\D/g, "");
      if (digits.length > 1) { // SMS autofill or fast typing: spread across boxes
        digits.slice(0, 6 - i).split("").forEach((c, k) => { otpInputs[i + k].value = c; });
        const nextEmpty = otpInputs.find(x => !x.value);
        (nextEmpty || otpInputs[5]).focus();
        if (otpInputs.every(x => x.value)) stepOtp.requestSubmit();
        return;
      }
      inp.value = digits;
      $("#otpBoxes").classList.remove("has-err"); $("#errOtp").textContent = "";
      if (inp.value && i < 5) otpInputs[i + 1].focus();
      if (otpInputs.every(x => x.value)) stepOtp.requestSubmit();
    });
    inp.addEventListener("focus", () => inp.select());
    inp.addEventListener("keydown", e => {
      if (e.key === "Backspace" && !inp.value && i > 0) otpInputs[i - 1].focus();
      if (e.key === "ArrowLeft" && i > 0) otpInputs[i - 1].focus();
      if (e.key === "ArrowRight" && i < 5) otpInputs[i + 1].focus();
    });
    inp.addEventListener("paste", e => {
      const d = (e.clipboardData.getData("text") || "").replace(/\D/g, "").slice(0, 6);
      if (!d) return;
      e.preventDefault();
      d.split("").forEach((c, k) => otpInputs[k] && (otpInputs[k].value = c));
      (otpInputs[d.length] || otpInputs[5]).focus();
      if (d.length === 6) stepOtp.requestSubmit();
    });
  });

  stepOtp.addEventListener("submit", async e => {
    e.preventDefault();
    const code = otpInputs.map(x => x.value).join("");
    if (code.length < 6) {
      $("#otpBoxes").classList.remove("has-err"); void $("#otpBoxes").offsetWidth; $("#otpBoxes").classList.add("has-err");
      $("#errOtp").textContent = "Enter all 6 digits of the code.";
      otpInputs.find(x => !x.value).focus();
      return;
    }
    await fakeWait($("#verifyOtp"));
    clearInterval(resendTimer);
    const phone = $("#otpPhone").textContent;
    const prev = JSON.parse(localStorage.getItem("pt-session") || "null");
    const sess = { phone: fPhone.value, at: Date.now() };
    if (mode === "signup") {
      sess.name = fName.value.trim();
      sess.village = fVillage.value.trim().toUpperCase() || null;
      sess.pending = !!sess.village;
      localStorage.removeItem("pt-demo-v1"); // a new member gets a fresh demo village
    } else if (prev && prev.phone === fPhone.value) { sess.name = prev.name; sess.village = prev.village; }
    localStorage.setItem("pt-session", JSON.stringify(sess));
    if (mode === "login") {
      $("#doneTitle").textContent = "You're logged in";
      $("#doneText").textContent = `Signed in as ${phone}. Opening your village dashboard.`;
    } else {
      const v = fVillage.value.trim().toUpperCase();
      const name = fName.value.trim().split(" ")[0];
      $("#doneTitle").textContent = `Welcome, ${name}`;
      $("#doneText").textContent = v
        ? `Your request to join ${v} has been sent. Two members need to approve you, and we'll text ${phone} when they do.`
        : `Your new village code is ${(sess.village = "KDR-" + Math.floor(100 + Math.random() * 900))}. Share it with your neighbours so they can join.`;
      localStorage.setItem("pt-session", JSON.stringify(sess));
    }
    showStep(stepDone);
  });
})();
