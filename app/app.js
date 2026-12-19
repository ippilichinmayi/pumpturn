/* PumpTurn farmer app (front-end demo). All data lives in localStorage.
   Every visible string goes through t() so it can be translated (see ../lang.js). */
(() => {
  "use strict";
  const P = window.PTL;
  const t = P.t, tn = P.tn;

  /* =========================================================
     Utilities
     ========================================================= */
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const MIN = 60000, HOUR = 60 * MIN, DAY = 24 * HOUR;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const uid = p => `${p}${Math.random().toString(36).slice(2, 8)}`;
  const icon = (id, cls = "ic") => `<svg class="${cls}" aria-hidden="true"><use href="#i-${id}"/></svg>`;
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const startOfDay = x => { const d = new Date(x); d.setHours(0, 0, 0, 0); return d.getTime(); };
  const loc = () => P.locale();
  const isEn = () => !P.isFull();
  const fmtTime = x => { const s = new Date(x).toLocaleTimeString(loc(), { hour: "numeric", minute: "2-digit", hour12: true }); return isEn() ? s.replace(/\s?(am|pm)/i, (m, y) => " " + y.toUpperCase()) : s; };
  const dayDiff = x => Math.round((startOfDay(x) - startOfDay(now())) / DAY);
  const fmtDate = (x, o) => new Date(x).toLocaleDateString(loc(), o);
  const fmtDay = x => { const d = dayDiff(x); return d === 0 ? t("Today") : d === 1 ? t("Tomorrow") : d === -1 ? t("Yesterday") : fmtDate(x, { weekday: "short", day: "numeric", month: "short" }); };
  const dayLow = x => { const s = fmtDay(x); return isEn() && Math.abs(dayDiff(x)) <= 1 ? s.toLowerCase() : s; };
  const fmtWeekday = x => fmtDate(x, { weekday: "long" });
  const fmtWd = x => fmtDate(x, { weekday: "short" });
  const fmtClock = ms => { ms = Math.max(0, ms); const s = Math.floor(ms / 1000); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return h ? `${h}:${String(m).padStart(2, "0")}:${String(x).padStart(2, "0")}` : `${String(m).padStart(2, "0")}:${String(x).padStart(2, "0")}`; };
  const fmtMin = m => t("{n} min", { n: Math.round(m) });
  const fmtLeft = ms => { const m = Math.max(1, Math.round(ms / MIN)); if (m < 60) return fmtMin(m); const h = Math.floor(m / 60), r = m % 60; return r ? t("{h} h {m} min", { h, m: r }) : t("{n} h", { n: h }); };
  const num1 = h => (Math.round(h * 10) / 10).toFixed(1);
  const fmtH = h => t("{n} h", { n: num1(h) });
  const ago = x => { const m = Math.round((now() - x) / MIN); if (m < 1) return t("just now"); if (m < 60) return t("{n} min ago", { n: m }); const h = Math.round(m / 60); if (h < 24) return t("{n} h ago", { n: h }); return fmtDay(x); };
  const overlap = (a1, a2, b1, b2) => Math.max(0, Math.min(a2, b2) - Math.max(a1, b1));

  /* =========================================================
     Session + store
     ========================================================= */
  const session = JSON.parse(localStorage.getItem("pt-session") || "null");
  if (!session) return; // index.html already redirects

  const KEY = "pt-demo-v1";
  let S = JSON.parse(localStorage.getItem(KEY) || "null");
  const save = () => localStorage.setItem(KEY, JSON.stringify(S));
  const now = () => Date.now() + (S ? S.clockOffset || 0 : 0);
  const shareHours = acres => Math.round(acres * (S && S.rules ? S.rules.perAcre : 1.5) * 2) / 2;

  const CROPS = ["Paddy", "Cotton", "Chilli", "Groundnut", "Sugarcane", "Vegetables", "Maize", "Banana", "Mango", "Turmeric"];
  const mkTurn = (f, start, creditMin = 0, type) => ({ id: uid("t"), farmerId: f.farmerId, fieldId: f.id, start, end: start + shareHours(f.acres) * HOUR + creditMin * MIN, type: type || (creditMin ? "credit" : "normal"), creditMin, lostMin: 0, pausedMin: 0, shiftMin: 0, skipped: false });

  function seed() {
    const t0 = Math.floor(Date.now() / (10 * MIN)) * 10 * MIN;
    const meName = (session.name || "Suresh Kumar").trim();
    const farmers = [
      { id: "f1", name: "Ramesh Naidu", credit: 0 },
      { id: "f2", name: "Lakshmi Reddy", credit: 0 },
      { id: "me", name: meName, credit: 0, me: true },
      { id: "f4", name: "Anjali Rao", credit: 0 },
      { id: "f5", name: "Imran Shaikh", credit: 0 },
      { id: "f6", name: "Venkat Rao", credit: 0 },
      { id: "f7", name: "Fatima Begum", credit: 0 }
    ];
    // Avoid two people with the same first name as the logged-in farmer.
    const spare = ["Kavitha Devi", "Mohan Das", "Sunita Patil", "Ravi Teja"];
    const myFirst = meName.split(" ")[0].toLowerCase();
    farmers.forEach(f => { if (!f.me && f.name.split(" ")[0].toLowerCase() === myFirst) f.name = spare.find(n => n.split(" ")[0].toLowerCase() !== myFirst); });
    const fl = (id, farmerId, name, acres, crop, row, col) => ({ id, farmerId, name, acres, crop, row, col, status: "active" });
    const fields = [
      fl("fd1", "f1", "North field", 2.0, "Paddy", "top", 0),
      fl("fd2", "f2", "Mango plot", 1.6, "Mango", "top", 1),
      fl("fd3", "me", "South field", 2.4, "Cotton", "top", 2),
      fl("fd7", "f7", "Banana grove", 2.0, "Banana", "top", 3),
      fl("fd4", "f4", "Paddy strip", 2.2, "Paddy", "bottom", 0),
      fl("fd6", "f6", "East field", 1.5, "Groundnut", "bottom", 1),
      fl("fd8", "me", "Well-side plot", 1.6, "Vegetables", "bottom", 2),
      fl("fd5", "f5", "Cane field", 1.8, "Sugarcane", "bottom", 3)
    ];
    const F = Object.fromEntries(fields.map(f => [f.id, f]));
    const order = ["fd1", "fd2", "fd6", "fd7", "fd3", "fd4", "fd5", "fd8"];
    const cycleStart = startOfDay(t0 - 2 * DAY), cycleEnd = cycleStart + 7 * DAY;
    S = { rules: { perAcre: 1.5 } }; // shareHours needs the rules while seeding
    const turns = [];
    // Running turn right now: Ramesh, started 100 minutes ago.
    let i = 0, start = t0 - 100 * MIN, creditUsed = false;
    while (start < cycleEnd) {
      const fid = order[i % order.length];
      const credit = fid === "fd3" && !creditUsed ? 90 : 0; // +1.5 h carried from Cycle 13
      if (credit) creditUsed = true;
      const x = mkTurn(F[fid], start, credit);
      if (x.end > cycleEnd) break;
      turns.push(x); start = x.end; i++;
    }
    // Earlier turns this cycle (already done).
    let j = order.length - 1, end = t0 - 100 * MIN;
    while (true) {
      const fid = order[j % order.length];
      const dur = shareHours(F[fid].acres) * HOUR;
      if (end - dur < cycleStart) break;
      turns.unshift(mkTurn(F[fid], end - dur)); end -= dur; j = (j - 1 + order.length) % order.length;
    }
    const lastPast = fid => [...turns].reverse().find(x => x.fieldId === fid && x.end < t0);
    const venkatT = lastPast("fd6"), anjaliT = lastPast("fd4");
    const outages = [];
    const ledger = [{ fid: "me", time: cycleStart - 3 * DAY, h: 1.5, key: "Power cut during your turn in Cycle {n}", vars: { n: 13 } }];
    const creditTurn = turns.find(x => x.type === "credit");
    if (creditTurn) ledger.push({ fid: "me", time: creditTurn.start, h: -1.5, key: "Added to your {field} turn on {day}", vars: { field: { fd: "fd3" }, day: { D: creditTurn.start } } });
    if (anjaliT) {
      outages.push({ id: "o0", start: anjaliT.start + 50 * MIN, end: anjaliT.start + 90 * MIN, reportedBy: "f4", confirms: ["f4", "f5"], status: "confirmed", turnId: anjaliT.id, credited: true });
      anjaliT.lostMin = 40;
      farmers.find(f => f.id === "f4").credit = 40 / 60;
      ledger.push({ fid: "f4", time: anjaliT.start + 3 * HOUR, h: 40 / 60, key: "Power cut during the turn on {day}", vars: { day: { D: anjaliT.start } } });
    }
    if (venkatT) outages.push({ id: "o1", start: venkatT.start + 40 * MIN, end: venkatT.start + 85 * MIN, reportedBy: "f2", confirms: ["f2"], status: "pending", turnId: venkatT.id, credited: false });

    const rainDay = startOfDay(t0) + 2 * DAY;
    const rainEligible = [...new Set(turns.filter(x => startOfDay(x.start) === rainDay).map(x => x.farmerId))];
    const nextImran = turns.find(x => x.fieldId === "fd5" && x.start > t0);
    const nextWell = turns.find(x => x.fieldId === "fd8" && x.start > t0);

    const proposals = [];
    if (venkatT) proposals.push({ id: "p1", type: "outage", outageId: "o1", from: "f2", createdAt: venkatT.start + 90 * MIN, deadline: t0 + 4 * HOUR, yes: ["f2"], no: [], needed: 2 });
    proposals.push({ id: "p2", type: "weather", day: rainDay, from: "f2", createdAt: t0 - 3 * HOUR, deadline: t0 + 9 * HOUR, yes: rainEligible.filter(id => id !== "me").slice(0, 3), no: [], eligible: rainEligible });
    proposals.push({ id: "p3", type: "member", name: "Meena Devi", key: "Wants to join with {acres} acres of {crop} next to the {field}. Phone ending {last4}.", vars: { acres: 1.2, crop: { s: "Chilli" }, field: { fd: "fd5" }, last4: "4471" }, from: "f2", createdAt: t0 - 5 * HOUR, deadline: t0 + 19 * HOUR, yes: ["f2"], no: [], needed: 2 });
    if (nextImran && nextWell) proposals.push({ id: "p4", type: "swap", from: "f5", to: "me", theirTurn: nextImran.id, myTurn: nextWell.id, createdAt: t0 - 40 * MIN, deadline: Math.min(nextImran.start, nextWell.start) - 30 * MIN, yes: [], no: [] });
    proposals.push({ id: "p0", type: "outage", outageId: "o0", from: "f4", createdAt: (anjaliT ? anjaliT.start : t0) + 95 * MIN, deadline: t0, yes: ["f4", "f5"], no: [], needed: 2, result: "passed", decidedAt: (anjaliT ? anjaliT.start : t0) + 3 * HOUR });
    proposals.push({ id: "p5", type: "member", name: "Fatima Begum", key: "Joined with {acres} acres of {crop}.", vars: { acres: 2.0, crop: { s: "Banana" } }, from: "f1", createdAt: cycleStart - 3 * DAY, deadline: cycleStart - 2 * DAY, yes: ["f1", "f2", "me"], no: [], needed: 2, result: "passed", decidedAt: cycleStart - 2.5 * DAY });

    const n = (kind, key, vars, time, read, href) => ({ id: uid("n"), kind, key, vars, time, read, href });
    const notifs = [
      n("swap", "{name} asked to swap turns with you.", { name: { f: "f5" } }, t0 - 40 * MIN, false, "#/swaps"),
      n("zap", "{name} reported a power cut during {other}'s turn. Can you confirm it?", { name: { f: "f2" }, other: { f: "f6" } }, (venkatT ? venkatT.start : t0) + 90 * MIN, false, "#/community"),
      n("rain", "Vote open: skip {day}'s turns for rain?", { day: { wd: rainDay } }, t0 - 3 * HOUR, false, "#/weather"),
      n("check", "The power cut during {name}'s turn was confirmed. {name} gets {h} of credit next cycle.", { name: { f: "f4" }, h: { h: 40 / 60 } }, (anjaliT ? anjaliT.start : t0) + 3 * HOUR, true, "#/history"),
      n("calendar", "Cycle {n} is published. One of your turns includes {h} of credit.", { n: 14, h: { h: 1.5 } }, cycleStart - 6 * HOUR, true, "#/schedule")
    ];
    const log = [
      { time: (anjaliT ? anjaliT.start : t0) + 3 * HOUR, who: "f5", key: "confirmed the power cut during {name}'s turn", vars: { name: { f: "f4" } } },
      { time: cycleStart - 6 * HOUR, who: "system", key: "generated Cycle {n} from the village rules", vars: { n: 14 } }
    ];
    S = {
      v: 2, clockOffset: 0,
      village: { name: "Kondapur", code: session.village || "KDR-204" },
      cycle: { no: 14, start: cycleStart, end: cycleEnd },
      rules: { perAcre: 1.5, confirms: 2, lateMin: 30, voteHours: 12 },
      farmers, fields, order, turns, outages, proposals, notifs, log, ledger,
      skipDays: [],
      past: [
        { no: 11, allotted: 24.0, used: 24.0, lost: 0 },
        { no: 12, allotted: 24.0, used: 22.5, lost: 1.5 },
        { no: 13, allotted: 25.5, used: 24.0, lost: 1.5 }
      ],
      requests: [{ id: uid("r"), fieldId: "fd3", hours: 3.5, slot: "morning", note: "", createdAt: cycleStart - DAY, status: "scheduled" }],
      weather: [
        { d: 0, icon: "sun", label: "Sunny", hi: 34, lo: 22, rain: 0, wind: 8 },
        { d: 1, icon: "cloud-sun", label: "Partly cloudy", hi: 32, lo: 22, rain: 10, wind: 10 },
        { d: 2, icon: "rain", label: "Heavy rain", hi: 26, lo: 21, rain: 80, wind: 18 },
        { d: 3, icon: "rain", label: "Showers", hi: 27, lo: 21, rain: 55, wind: 14 },
        { d: 4, icon: "sun", label: "Sunny", hi: 33, lo: 22, rain: 5, wind: 9 }
      ],
      weatherBase: startOfDay(t0),
      settings: { reminder: "60", channel: "sms", voice: true, speak: true },
      approvals: session.pending ? { count: 0, needed: 2 } : null,
      lastSync: Date.now()
    };
    save();
  }
  if (!S || S.v !== 2 || S.cycle.end < Date.now()) seed();
  if (session.pending && !S.approvals && !S.approvalsDone) { S.approvals = { count: 0, needed: 2 }; save(); }
  const me = () => S.farmers.find(f => f.me);
  if (session.name && me().name !== session.name) { me().name = session.name; save(); }

  /* ---------- derived data ---------- */
  const farmer = id => S.farmers.find(f => f.id === id) || { name: "Someone", id, credit: 0 };
  const fullName = id => id === "system" ? "PumpTurn" : tn(farmer(id).name);
  const first = id => fullName(id).split(" ")[0];
  const field = id => S.fields.find(f => f.id === id);
  const fname = f => f ? tn(f.name) : "";
  const fieldName = id => fname(field(id));
  const turnById = id => S.turns.find(x => x.id === id);
  const statusOf = (x, T = now()) => x.skipped ? "skipped" : T >= x.end ? "done" : T >= x.start ? "running" : "upcoming";
  const runningTurn = (T = now()) => S.turns.find(x => !x.skipped && x.start <= T && T < x.end);
  const activeOutage = () => S.outages.find(o => !o.end);
  const outageAt = T => S.outages.find(o => o.status !== "rejected" && o.start <= T && T < (o.end || now()));
  const myTurns = () => S.turns.filter(x => x.farmerId === "me");
  const myNext = () => myTurns().filter(x => !x.skipped && x.end > now()).sort((a, b) => a.start - b.start)[0];
  const myFields = (all = false) => S.fields.filter(f => f.farmerId === "me" && (all ? f.status !== "removed" : f.status === "active"));
  const durH = x => (x.end - x.start) / HOUR;
  const waterH = x => durH(x) - (x.pausedMin || 0) / 60; // paused time is not water
  const roundStart = T => Math.max(S.cycle.start, ...S.turns.filter(x => x.fieldId === S.order[0] && x.start <= T).map(x => x.start));
  const liveLostMin = x => {
    let m = x.lostMin;
    S.outages.forEach(o => { if (!o.live && o.turnId === x.id && !o.credited && o.status !== "rejected") m += overlap(o.start, o.end || now(), x.start, x.end) / MIN; });
    return m;
  };
  const pendingForMe = () => S.proposals.filter(p => !p.result && p.from !== "me" && !p.yes.includes("me") && !p.no.includes("me") && (p.type !== "weather" || p.eligible.includes("me")) && (p.type !== "swap" || p.to === "me"));
  const unread = () => S.notifs.filter(x => !x.read).length;

  function turnUse(x, T = now()) {
    if (x.skipped) return { allot: 0, used: 0, lost: 0 };
    const allot = waterH(x), lost = liveLostMin(x) / 60, st = statusOf(x, T);
    let used = 0;
    if (st === "done") used = allot - lost;
    if (st === "running") used = Math.max(0, (T - x.start) / HOUR - (x.pausedMin || 0) / 60 - lost);
    return { allot, used, lost };
  }
  function cycleStats(fid = "me") {
    let allotted = 0, used = 0, lost = 0, paused = 0;
    S.turns.filter(x => x.farmerId === fid).forEach(x => { const u = turnUse(x); allotted += u.allot; used += u.used; lost += u.lost; paused += (x.pausedMin || 0) / 60; });
    return { allotted, used, lost, paused, left: Math.max(0, allotted - used - lost) };
  }

  /* Variables stored in notifications and logs are resolved when shown,
     so they appear in the language chosen at that moment. */
  function rv(v) {
    if (!v) return v;
    const o = {};
    for (const k in v) {
      const x = v[k];
      if (!x || typeof x !== "object") { o[k] = x; continue; }
      o[k] = x.f !== undefined ? first(x.f) : x.F !== undefined ? fullName(x.F) : x.fd !== undefined ? fieldName(x.fd)
        : x.d !== undefined ? dayLow(x.d) : x.D !== undefined ? fmtDay(x.D) : x.tm !== undefined ? fmtTime(x.tm)
        : x.wd !== undefined ? fmtWeekday(x.wd) : x.h !== undefined ? fmtH(x.h) : x.m !== undefined ? fmtMin(x.m)
        : x.ms !== undefined ? fmtLeft(x.ms) : x.s !== undefined ? tn(x.s) : x.k !== undefined ? t(x.k) : "";
    }
    return o;
  }
  const T = (k, v) => t(k, rv(v));
  const E = (k, v) => esc(T(k, v));

  /* =========================================================
     Mutations
     ========================================================= */
  function addLog(who, key, vars) { S.log.unshift({ time: now(), who, key, vars }); }
  function notify(kind, key, vars, href) { S.notifs.unshift({ id: uid("n"), kind, key, vars, time: now(), read: false, href }); }
  function addCredit(fid, h, key, vars) { farmer(fid).credit += h; S.ledger.unshift({ fid, time: now(), h, key, vars }); }
  function applyCredit(o) {
    if (o.credited || o.status !== "confirmed" || !o.end) return;
    const x = turnById(o.turnId);
    if (!x) { o.credited = true; return; }
    const lost = overlap(o.start, o.end, x.start, x.end) / MIN;
    x.lostMin += lost;
    addCredit(x.farmerId, lost / 60, "Power cut during the turn on {day}", { day: { D: x.start } });
    o.credited = true;
    addLog("system", "added {h} of credit to {name} for the power cut", { h: { h: lost / 60 }, name: { f: x.farmerId } });
    if (x.farmerId === "me") notify("history", "{h} of credit was added to your next cycle for the power cut.", { h: { h: lost / 60 } }, "#/history");
  }

  // Lay out every turn that has not started yet again, from the rotation order.
  function relayout(fromT) {
    const sorted = [...S.turns].sort((a, b) => a.start - b.start);
    const kept = sorted.filter(x => x.start < fromT), old = sorted.filter(x => x.start >= fromT);
    const credit = {};
    old.forEach(x => { if (x.creditMin && credit[x.fieldId] == null) credit[x.fieldId] = x.creditMin; });
    const last = kept[kept.length - 1];
    let start = last ? Math.max(last.end, fromT) : fromT;
    if (!last || last.end < fromT) start = Math.ceil(fromT / (10 * MIN)) * 10 * MIN;
    let idx = last ? S.order.indexOf(last.fieldId) + 1 : 0;
    const out = [];
    for (let guard = 0; guard < 500; guard++) {
      const fid = S.order[((idx % S.order.length) + S.order.length) % S.order.length];
      const f = field(fid);
      const cm = credit[fid] || 0; delete credit[fid];
      const x = mkTurn(f, start, cm);
      if (x.end > S.cycle.end) break;
      if (S.skipDays.includes(startOfDay(x.start))) x.skipped = true;
      out.push(x); start = x.end; idx++;
    }
    // Keep open swap requests pointing at the same field's nearest turn.
    S.proposals.filter(p => p.type === "swap" && !p.result).forEach(p => {
      ["theirTurn", "myTurn"].forEach(k => {
        const ot = old.find(x => x.id === p[k]);
        if (!ot) return;
        const nt = out.filter(x => x.fieldId === ot.fieldId).sort((a, b) => Math.abs(a.start - ot.start) - Math.abs(b.start - ot.start))[0];
        if (nt) p[k] = nt.id; else { p.result = "expired"; p.decidedAt = now(); }
      });
    });
    S.turns = kept.concat(out);
  }

  function doSwap(p) {
    const a = turnById(p.theirTurn), b = turnById(p.myTurn);
    if (!a || !b) return null;
    [a.farmerId, b.farmerId] = [b.farmerId, a.farmerId];
    [a.fieldId, b.fieldId] = [b.fieldId, a.fieldId];
    a.type = b.type = "swap";
    p.result = "passed"; p.decidedAt = now();
    const other = p.from === "me" ? p.to : p.from;
    addLog("me", "swapped turns with {name}", { name: { f: other } });
    return a.farmerId === "me" ? a : b;
  }

  function passWeather(p) {
    p.result = "passed"; p.decidedAt = now();
    if (!S.skipDays.includes(p.day)) S.skipDays.push(p.day);
    S.turns.filter(x => startOfDay(x.start) === p.day && statusOf(x) === "upcoming").forEach(x => { x.skipped = true; });
    addLog("system", "skipped {day}'s turns for rain after a village vote", { day: { wd: p.day } });
    notify("rain", "{day}'s turns are skipped for rain. They are not counted as missed.", { day: { wd: p.day } }, "#/schedule");
  }

  function approveField(p) {
    const f = field(p.fieldId);
    if (!f) return;
    if (activeOutage()) { toast(t("Wait until the power is back, then approve the field.")); return; }
    p.result = "passed"; p.decidedAt = now(); p.yes = ["f1", "f2"];
    f.status = "active";
    if (!S.order.includes(f.id)) S.order.push(f.id);
    relayout(now());
    const ft = S.turns.filter(x => x.fieldId === f.id && !x.skipped).sort((a, b) => a.start - b.start)[0];
    addLog("system", "added {field} to the rotation after 2 approvals", { field: { fd: f.id } });
    if (ft) {
      notify("sprout", "{field} is approved. Its first turn is {day} at {time}.", { field: { fd: f.id }, day: { d: ft.start }, time: { tm: ft.start } }, "#/schedule");
      toast(T("{field} is approved. Its first turn is {day} at {time}.", { field: { fd: f.id }, day: { d: ft.start }, time: { tm: ft.start } }), 5200);
    } else toast(T("{field} is approved. It joins the rotation from the next cycle.", { field: { fd: f.id } }), 5200);
  }

  function vote(pid, yes) {
    const p = S.proposals.find(x => x.id === pid);
    if (!p || p.result) return;
    (yes ? p.yes : p.no).push("me");
    let msg = t("Your vote is recorded.");
    if (p.type === "outage") {
      const o = S.outages.find(x => x.id === p.outageId);
      if (yes) addLog("me", "confirmed the power cut reported by {name}", { name: { f: p.from } });
      if (p.yes.length >= p.needed) {
        p.result = "passed"; p.decidedAt = now(); o.status = "confirmed"; o.confirms = [...p.yes];
        applyCredit(o);
        const x = turnById(o.turnId);
        msg = T("Power cut confirmed. {name} gets {h} of credit.", { name: { f: x.farmerId }, h: { h: overlap(o.start, o.end, x.start, x.end) / HOUR } });
      } else if (p.no.length >= 2) { p.result = "failed"; p.decidedAt = now(); o.status = "rejected"; }
      else if (!yes) msg = t("Marked as 'power was on'. If one more farmer agrees, the report is dropped.");
    }
    if (p.type === "weather") {
      const n = p.eligible.length;
      if (p.yes.length >= 3 && p.yes.length > n / 2) { passWeather(p); msg = T("Vote passed. {day}'s turns are skipped and not counted as missed.", { day: { wd: p.day } }); }
      else if (p.no.length >= n / 2) { p.result = "failed"; p.decidedAt = now(); msg = t("Vote failed. Turns stay as planned."); }
    }
    if (p.type === "member") {
      if (p.yes.length >= p.needed) {
        p.result = "passed"; p.decidedAt = now();
        S.farmers.push({ id: uid("f"), name: p.name, credit: 0 });
        addLog("me", "approved {name} as a new member", { name: { s: p.name } });
        msg = T("{name} is now a member of {village}.", { name: { s: p.name }, village: { s: S.village.name } });
      } else if (p.no.length >= 2) { p.result = "failed"; p.decidedAt = now(); }
      else if (!yes) msg = t("Noted. Other members can still approve.");
    }
    if (p.type === "swap") {
      if (yes) { const mine = doSwap(p); msg = mine ? T("Swapped. Your turn is now {day} at {time}.", { day: { d: mine.start }, time: { tm: mine.start } }) : t("That turn has already passed."); }
      else { p.result = "failed"; p.decidedAt = now(); msg = T("You declined {name}'s swap.", { name: { f: p.from } }); }
    }
    save(); toast(msg, 4200); render();
  }

  /* ---------- live power cut: pause the running turn, push later turns ---------- */
  function applyShift() {
    const o = activeOutage();
    if (!o || !o.live || !o.base) return false;
    const el = Math.max(0, now() - o.start);
    for (const id in o.base) {
      const x = turnById(id); if (!x) continue;
      const [bs, be, sh, pa] = o.base[id];
      if (bs <= o.start) { x.end = be + el; x.pausedMin = pa + el / MIN; }
      else { x.start = bs + el; x.end = be + el; x.shiftMin = sh + el / MIN; }
    }
    return true;
  }
  function reportOutage() {
    if (activeOutage()) return;
    const T0 = now(), r = runningTurn(T0);
    const base = {};
    if (r) S.turns.forEach(x => { if (x.end > T0) base[x.id] = [x.start, x.end, x.shiftMin || 0, x.pausedMin || 0]; });
    S.outages.push({ id: uid("o"), start: T0, end: null, reportedBy: "me", confirms: ["me"], status: "pending", turnId: r ? r.id : null, credited: true, live: true, base, moved: Math.max(0, Object.keys(base).length - 1) });
    if (r) addLog("me", "reported a power cut during {name}'s turn", { name: { f: r.farmerId } });
    else addLog("me", "reported a power cut (no turn running)");
    save(); render();
    toast(r ? T("Power cut reported. {name}'s turn is paused and every later turn moves with the clock.", { name: { f: r.farmerId } }) : t("Power cut reported. No turn was running, so nothing moves."), 5000);
  }
  function confirmOutageDemo() {
    const o = activeOutage();
    if (!o || o.status === "confirmed") return;
    const x = o.turnId && turnById(o.turnId);
    const helper = S.farmers.find(f => !f.me && f.id !== o.reportedBy && (!x || f.id !== x.farmerId));
    o.confirms.push(helper.id); o.status = "confirmed";
    addLog(helper.id, "confirmed the power cut");
    save(); render(); toast(T("{name} confirmed the power cut.", { name: { f: helper.id } }));
  }
  function powerBack() {
    const o = activeOutage();
    if (!o) return null;
    const myBefore = myNext();
    const myBeforeStart = myBefore && (o.base && o.base[myBefore.id] ? o.base[myBefore.id][0] : myBefore.start);
    applyShift();
    o.end = now();
    const mins = (o.end - o.start) / MIN;
    o.durMin = mins;
    delete o.base;
    // Time pushed past the end of the cycle becomes credit for the next cycle.
    const over = {};
    S.turns = S.turns.filter(x => {
      if (x.end <= S.cycle.end) return true;
      const cut = (x.end - Math.max(x.start, S.cycle.end)) / MIN;
      if (!x.skipped) over[x.farmerId] = (over[x.farmerId] || 0) + cut;
      if (x.start >= S.cycle.end) return false;
      x.end = S.cycle.end; if (!x.skipped) x.lostMin += cut;
      return true;
    });
    Object.keys(over).forEach(fid => {
      addCredit(fid, over[fid] / 60, "Pushed past the end of Cycle {n} by a power cut", { n: S.cycle.no });
      addLog("system", "gave {name} {h} of credit: the power cut pushed it past the cycle end", { name: { f: fid }, h: { h: over[fid] / 60 } });
    });
    addLog("me", "reported that power is back after {m}", { m: { m: mins } });
    if (o.turnId) {
      const mine = myNext();
      if (mine && myBeforeStart && mine.start !== myBeforeStart && statusOf(mine) === "upcoming") notify("clock", "Power cut: your next turn moved to {day} at {time}.", { day: { d: mine.start }, time: { tm: mine.start } }, "#/schedule");
    }
    save(); render();
    toast(o.turnId ? T("Power is back after {m}. The turn continues and later turns stay moved.", { m: { m: mins } }) : t("Power is back."), 5000);
    return { mins, moved: o.moved };
  }

  /* =========================================================
     Language
     ========================================================= */
  const SCRIPT_FONT = { Devanagari: "Devanagari", Telugu: "Telugu" };
  const LANGS = window.PT_LANGS || [{ code: "en", en: "English", native: "English" }];
  let lang = P.lang;
  const loadedFonts = new Set();
  function applyLang(announce) {
    const meta = LANGS.find(l => l.code === lang) || LANGS[0];
    lang = meta.code;
    localStorage.setItem("pt-lang", lang);
    P.setLang(lang);
    $("#langCurrent").textContent = meta.native;
    const html = document.documentElement;
    const fam = SCRIPT_FONT[meta.script];
    if (P.isFull() && fam) {
      html.lang = lang; html.dataset.script = "indic";
      if (!loadedFonts.has(fam)) {
        loadedFonts.add(fam);
        const l = document.createElement("link"); l.rel = "stylesheet";
        l.href = `https://fonts.googleapis.com/css2?family=Noto+Serif+${fam}:wght@500;600&family=Noto+Sans+${fam}:wght@400;600;700&display=swap`;
        document.head.appendChild(l);
      }
      html.style.setProperty("--font-body", `"Manrope", "Noto Sans ${fam}", "Nirmala UI", system-ui, sans-serif`);
      html.style.setProperty("--font-display", `"Cormorant Garamond", "Noto Serif ${fam}", "Nirmala UI", serif`);
    } else {
      html.lang = "en"; delete html.dataset.script; html.style.removeProperty("--font-body"); html.style.removeProperty("--font-display");
    }
    P.translateDOM(document.body, "#view,#sheetBody,#notifPanel,#toast,#langList,#cutBar,#pumpPill,#sideNav,#tabBar,#sideVillage,#avatar,#langCurrent");
    if (announce) toast(P.isFull() ? t("Language changed. Everything is now in {lang}.", { lang: meta.native }) : lang === "en" ? t("Language set to English") : `${meta.native} · ${meta.en}: ${t("translation coming soon, showing English for now")}`, 4200);
  }

  const langBtn = $("#langBtn"), langMenu = $("#langMenu"), langList = $("#langList"), langSearch = $("#langSearch");
  let langIdx = -1;
  function renderLangList(q = "") {
    q = q.trim().toLowerCase();
    const items = LANGS.filter(l => !q || l.en.toLowerCase().includes(q) || l.native.toLowerCase().includes(q));
    langList.innerHTML = items.length ? items.map(l => `<li class="lang__opt" role="option" id="lo-${l.code}" data-code="${l.code}" aria-selected="${l.code === lang}"><span class="lang__native" lang="${l.code}" ${l.rtl ? 'dir="rtl"' : ""}>${l.native}${P.isFull(l.code) ? `<span class="lang__badge">${t("Translated")}</span>` : ""}</span><span class="lang__en">${l.en}</span></li>`).join("") : `<li class="lang__empty">${t("No language found")}</li>`;
    langIdx = -1;
  }
  function setLangCode(c) { lang = c; applyLang(true); render(); }
  function closeLang(focus = true) { langMenu.hidden = true; langBtn.setAttribute("aria-expanded", "false"); if (focus) langBtn.focus(); }
  langBtn.addEventListener("click", () => {
    if (!langMenu.hidden) return closeLang();
    closeNotif(false);
    langMenu.hidden = false; langBtn.setAttribute("aria-expanded", "true"); langSearch.value = ""; renderLangList();
    requestAnimationFrame(() => { langSearch.focus(); const s = $('[aria-selected="true"]', langList); s && s.scrollIntoView({ block: "nearest" }); });
  });
  langSearch.addEventListener("input", () => renderLangList(langSearch.value));
  langList.addEventListener("click", e => { const o = e.target.closest(".lang__opt"); if (o) { closeLang(); setLangCode(o.dataset.code); } });
  langMenu.addEventListener("keydown", e => {
    const opts = $$(".lang__opt", langList);
    if (e.key === "Escape") { e.preventDefault(); return closeLang(); }
    if (!opts.length) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      langIdx = e.key === "ArrowDown" ? Math.min(opts.length - 1, langIdx + 1) : Math.max(0, langIdx - 1);
      opts.forEach((o, i) => o.classList.toggle("is-active", i === langIdx));
      opts[langIdx].scrollIntoView({ block: "nearest" });
      langSearch.setAttribute("aria-activedescendant", opts[langIdx].id);
    } else if (e.key === "Enter") { e.preventDefault(); closeLang(); setLangCode(opts[Math.max(0, langIdx)].dataset.code); }
  });

  /* =========================================================
     Toast, notifications, sheet
     ========================================================= */
  const toastEl = $("#toast"); let toastT;
  function toast(msg, ms = 3200) { toastEl.textContent = msg; toastEl.classList.add("is-on"); clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove("is-on"), ms); }

  const bellBtn = $("#bellBtn"), notifPanel = $("#notifPanel");
  const NOTIF_IC = { swap: ["swap", "ic-gold"], zap: ["zap", "ic-clay"], rain: ["rain", "ic-water"], check: ["check", "ic-leaf"], calendar: ["calendar", "ic-leaf"], history: ["history", "ic-gold"], bell: ["bell", "ic-leaf"], users: ["users", "ic-leaf"], sprout: ["sprout", "ic-leaf"], clock: ["clock", "ic-clay"] };
  function renderNotif() {
    const n = unread();
    $("#bellBadge").hidden = !n; $("#bellBadge").textContent = n;
    bellBtn.setAttribute("aria-label", n ? t("Notifications, {n} unread", { n }) : t("Notifications"));
    if (notifPanel.hidden) return;
    notifPanel.innerHTML = `<div class="notif__head"><h2>${t("Notifications")}</h2><button class="link" data-act="read-all">${t("Mark all read")}</button></div>` +
      (S.notifs.length ? S.notifs.slice(0, 25).map(x => { const [ic, cls] = NOTIF_IC[x.kind] || NOTIF_IC.bell; return `<a class="notif__item ${x.read ? "" : "is-unread"}" href="${x.href || "#/home"}" data-notif="${x.id}"><span class="notif__ic ${cls}">${icon(ic)}</span><span>${E(x.key, x.vars)}<time>${ago(x.time)}</time></span></a>`; }).join("") : `<div class="empty">${icon("bell")}<b>${t("No notifications")}</b></div>`);
  }
  function closeNotif(focus = true) { if (notifPanel.hidden) return; notifPanel.hidden = true; bellBtn.setAttribute("aria-expanded", "false"); if (focus) bellBtn.focus(); }
  bellBtn.addEventListener("click", () => {
    if (!notifPanel.hidden) return closeNotif();
    closeLang(false);
    notifPanel.hidden = false; bellBtn.setAttribute("aria-expanded", "true"); renderNotif();
  });
  notifPanel.addEventListener("click", e => {
    if (e.target.closest('[data-act="read-all"]')) { S.notifs.forEach(x => { x.read = true; }); save(); renderNotif(); return; }
    const a = e.target.closest("[data-notif]");
    if (a) { const x = S.notifs.find(y => y.id === a.dataset.notif); if (x) x.read = true; save(); closeNotif(false); renderNotif(); }
  });
  document.addEventListener("click", e => {
    if (!langMenu.hidden && !e.target.closest("#lang")) closeLang(false);
    if (!notifPanel.hidden && !e.target.closest(".notif")) closeNotif(false);
  });
  document.addEventListener("keydown", e => { if (e.key === "Escape") { closeNotif(); if (!sheet.hidden) closeSheet(); } });

  const sheet = $("#sheet"); let sheetReturn = null, sheetKind = null;
  function openSheet(html, kind = null) {
    sheetReturn = document.activeElement; sheetKind = kind;
    $("#sheetBody").innerHTML = html; sheet.hidden = false;
    $(".sheet__close", sheet).setAttribute("aria-label", t("Close"));
    setTimeout(() => $(".sheet__close", sheet).focus(), 30);
  }
  function closeSheet() {
    sheet.hidden = true; sheetKind = null;
    if (recog) recog.abort();
    sheetReturn && sheetReturn.focus && sheetReturn.focus();
  }

  /* =========================================================
     Voice: listening (speech recognition) and reading aloud
     ========================================================= */
  const SRC = window.SpeechRecognition || window.webkitSpeechRecognition;
  const SPEECH_LANG = { en: "en-IN", hi: "hi-IN", te: "te-IN" };
  const vLang = () => P.isFull() ? P.lang : "en";
  let recog = null, voices = [];
  const loadVoices = () => { voices = "speechSynthesis" in window ? speechSynthesis.getVoices() : []; };
  if ("speechSynthesis" in window) { loadVoices(); speechSynthesis.addEventListener("voiceschanged", loadVoices); }
  const findVoice = l => voices.find(v => v.lang.replace("_", "-").toLowerCase() === SPEECH_LANG[l].toLowerCase()) || voices.find(v => v.lang.toLowerCase().startsWith(l));
  const VOICE_ERR = {
    "not-allowed": "The microphone is blocked. Allow it for this site in the browser, or tap a phrase below.",
    "service-not-allowed": "The microphone is blocked. Allow it for this site in the browser, or tap a phrase below.",
    network: "Voice needs an internet connection in this browser. Tap a phrase below instead.",
    "no-speech": "I didn't hear anything. Tap the microphone and speak again.",
    "audio-capture": "No microphone was found. Tap a phrase below instead.",
    "language-not-supported": "This browser can't listen in this language yet. Tap a phrase below instead.",
    unsupported: "This browser can't listen. Use Chrome or Edge, or tap a phrase below.",
    start: "The microphone could not start. Tap a phrase below instead."
  };

  function listen({ onText, onFinal, onState }) {
    if (!SRC) { onState("error", "unsupported"); return; }
    if (recog) { recog.stop(); return; }
    const r = recog = new SRC();
    r.lang = SPEECH_LANG[vLang()]; r.interimResults = true; r.maxAlternatives = 1; r.continuous = false;
    let finalText = "", failed = false;
    onState("listening");
    r.onresult = e => { const txt = [...e.results].map(x => x[0].transcript).join(" "); onText(txt); if (e.results[e.results.length - 1].isFinal) finalText = txt; };
    r.onerror = e => { failed = e.error !== "aborted"; if (failed) onState("error", e.error); };
    r.onend = () => { recog = null; if (!failed) onState("idle"); if (finalText) onFinal(finalText); };
    try { r.start(); } catch (err) { recog = null; onState("error", "start"); }
  }
  // Presentation fallback: "speaks" a phrase by typing it out, then handles it like real speech.
  function simulate(text, onText, onFinal) {
    let i = 0;
    const step = () => { i = Math.min(text.length, i + 2); onText(text.slice(0, i)); if (i < text.length) setTimeout(step, 40); else setTimeout(() => onFinal(text), 250); };
    step();
  }

  function say(key, vars, btn) {
    if (!("speechSynthesis" in window)) { toast(t("This browser can't read aloud.")); return; }
    if (!S.settings.speak && !btn) return;
    speechSynthesis.cancel();
    let l = vLang(), v = findVoice(l), text;
    if (!v && l !== "en") {
      l = "en"; v = findVoice("en");
      text = P.withLang("en", () => T(key, vars));
      toast(t("No voice for this language on this device, so it reads in English."), 4200);
    } else text = T(key, vars);
    const u = new SpeechSynthesisUtterance(text);
    u.lang = SPEECH_LANG[l]; if (v) u.voice = v; u.rate = 0.95;
    if (btn) { btn.classList.add("is-speaking"); u.onend = u.onerror = () => btn.classList.remove("is-speaking"); }
    speechSynthesis.speak(u);
  }
  function turnSpeech() {
    const n = myNext();
    if (!n) return ["You have no more turns this cycle.", {}];
    if (statusOf(n) === "running") return activeOutage() ? ["Your turn on {field} is paused by a power cut. Your time is kept.", { field: { fd: n.fieldId } }] : ["Your turn is running on {field}. {left} left.", { field: { fd: n.fieldId }, left: { ms: n.end - now() } }];
    return ["Your next turn is {day} at {time}, on {field}, for {h}.", { day: { d: n.start }, time: { tm: n.start }, field: { fd: n.fieldId }, h: { h: waterH(n) } }];
  }

  const NUMW = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, "एक": 1, "दो": 2, "तीन": 3, "चार": 4, "पांच": 5, "पाँच": 5, "छह": 6, "छः": 6, "सात": 7, "आठ": 8, "नौ": 9, "दस": 10, "ఒకటి": 1, "రెండు": 2, "మూడు": 3, "నాలుగు": 4, "ఐదు": 5, "ఆరు": 6, "ఏడు": 7, "ఎనిమిది": 8, "తొమ్మిది": 9, "పది": 10, "ఒక": 1 };
  function parseHours(s) {
    const m = s.match(/(\d+(?:[.,]\d+)?)/);
    let h = m ? parseFloat(m[1].replace(",", ".")) : null;
    if (h == null) {
      if (/डेढ़|डेढ/.test(s)) h = 1.5;
      else if (/ढाई/.test(s)) h = 2.5;
      else for (const w in NUMW) if (new RegExp(`(^|\\s)${w}`).test(s)) { h = NUMW[w]; break; }
    }
    if (h == null && /half an hour|आधा घंटा|అరగంట/.test(s)) h = 0.5;
    if (h != null && /and a half|साढ़े|న్నర/.test(s)) h += 0.5;
    if (h == null || !/hour|hr|घंट|గంట|\d/.test(s)) return null;
    return Math.min(12, Math.max(0.5, Math.round(h * 2) / 2));
  }
  const SLOT_WORDS = [["morning", /morning|सुबह|ఉదయం|పొద్దున/], ["afternoon", /afternoon|दोपहर|మధ్యాహ్నం/], ["evening", /evening|शाम|సాయంత్రం/], ["night", /night|रात|రాత్రి/]];
  const ROUTE_WORDS = [
    ["swaps", /swap|exchange|अदला|बदली|मार्पि|మార్పిడి|మార్చుకో|స్వాప్/],
    ["map", /\bmap\b|नक्शा|नक्शे|మ్యాప్|పటం/],
    ["schedule", /schedule|timetable|समय-?सारणी|शेड्यूल|షెడ్యూల్|సమయ పట్టిక/],
    ["weather", /weather|rain|forecast|मौसम|बारिश|వాతావరణం|వర్షం/],
    ["history", /history|इतिहास|చరిత్ర/],
    ["fields", /field|खेत|పొలం|పొలాలు/],
    ["village", /village|rules|गाँव|गांव|नियम|గ్రామం|ఊరు|నియమాలు/],
    ["community", /vote|community|वोट|समुदाय|ఓటు|సమాజం/],
    ["me", /settings|profile|सेटिंग|ప్రొఫైల్|సెట్టింగ్/],
    ["home", /\bhome\b|होम|హోమ్/]
  ];
  const PAGE_NAMES = { home: "Home", map: "Map", schedule: "Schedule", community: "Community", me: "Me", history: "History", fields: "My fields", swaps: "Swaps", village: "Village", weather: "Weather" };

  function understand(raw) {
    const s = raw.toLowerCase().trim();
    if (/power (is )?(back|on)|came back|बिजली (वापस|आ गई|आ गयी|आई)|लाइट (आ गई|आई)|करंट आ|కరెంట్ వచ్చింది|కరెంటు వచ్చింది|పవర్ వచ్చింది/.test(s)) return { intent: "back" };
    if (/power (is )?(off|gone|cut|out)|no power|बिजली (चली|गई|गयी|नहीं|कट)|लाइट (चली|गई)|కరెంట్ (పోయింది|లేదు|పోయి)|కరెంటు (పోయింది|లేదు)|పవర్ (పోయింది|కట్)/.test(s)) return { intent: "off" };
    const hours = parseHours(s);
    const slotW = SLOT_WORDS.find(([, re]) => re.test(s));
    const fld = myFields().find(f => [f.name, tn(f.name)].some(nm => { const n = nm.toLowerCase(), w = n.split(/\s+/)[0]; return s.includes(n) || (w.length > 2 && s.includes(w)); }));
    if (hours || (fld && slotW) || /water|पानी|నీళ్లు|నీరు/.test(s)) return { intent: "request", hours, slot: slotW && slotW[0], fieldId: fld && fld.id };
    if (/credit|owed|क्रेडिट|बकाया|క్రెడిట్|బాకీ/.test(s)) return { intent: "credit" };
    const rw = ROUTE_WORDS.find(([, re]) => re.test(s));
    if (rw && rw[0] === "swaps") return { intent: "go", route: "swaps" };
    if (/turn|बारी|వంతు|టర్న్/.test(s)) return { intent: "turn" };
    if (rw) return { intent: "go", route: rw[0] };
    return { intent: "unknown" };
  }
  function act(cmd) {
    switch (cmd.intent) {
      case "back": {
        if (!activeOutage()) return ["There is no power cut right now.", {}];
        const r = powerBack();
        return ["Marked: power is back after {m}. Later turns stay moved.", { m: { m: r ? r.mins : 0 } }];
      }
      case "off": {
        if (activeOutage()) return ["A power cut is already being counted.", {}];
        reportOutage();
        return runningTurn() ? ["Power cut reported at {time}. {name}'s turn is paused and later turns are moving.", { time: { tm: now() }, name: { f: runningTurn().farmerId } }] : ["Power cut reported at {time}.", { time: { tm: now() } }];
      }
      case "request": {
        const f = field(cmd.fieldId) || myFields()[0];
        req = { fieldId: f.id, hours: cmd.hours || shareHours(f.acres), slot: cmd.slot || "morning", note: "" };
        reqDone = null; keepReq = true;
        setTimeout(() => { location.hash = "#/request"; if (route === "request") render(); closeSheet(); }, 1400);
        return ["Filled in {h} for {field}, {slot}. Check it and tap Send.", { h: { h: req.hours }, field: { fd: f.id }, slot: { k: SLOTS.find(x => x[0] === req.slot)[1] } }];
      }
      case "credit": return ["You are owed {h} of credit.", { h: { h: me().credit } }];
      case "turn": return turnSpeech();
      case "go":
        setTimeout(() => { closeSheet(); location.hash = `#/${cmd.route}`; }, 1400);
        return ["Opening {page}.", { page: { k: PAGE_NAMES[cmd.route] } }];
      default: return ["Sorry, I didn't catch that. Try one of the phrases below.", {}];
    }
  }
  const voiceSamples = () => {
    const f = myFields()[0];
    return [t("When is my turn?"), t("The power is off"), t("Power is back"), T("{n} hours for {field} in the morning", { n: 3, field: { fd: f.id } }), t("Show the map"), t("How much credit do I have?")];
  };
  function openVoice() {
    openSheet(`<p class="tile__kicker" style="margin-bottom:6px">${t("Voice")}</p><h2 id="sheetTitle">${t("Speak to PumpTurn")}</h2>
      <p class="muted" style="margin-top:4px">${t("Speak in English, Hindi or Telugu. The language follows the globe button.")}</p>
      <div class="vbox"><button class="voice__btn voice__btn--big" data-act="vlisten" aria-label="${t("Start listening")}">${icon("mic")}</button>
        <p class="vbox__text" id="vText" aria-live="polite">${t("Tap the microphone and speak.")}</p></div>
      <div class="vreply" id="vReply" hidden></div>
      <p class="flabel" style="margin-top:6px">${t("Try saying")}</p>
      <div class="vchips">${voiceSamples().map(s => `<button type="button" class="vchip" data-act="vsample" data-text="${esc(s)}">${icon("mic", "ic ic--sm")}${esc(s)}</button>`).join("")}</div>
      <form class="vtype" id="vForm"><input id="vInput" type="text" autocomplete="off" placeholder="${t("Or type it here")}" aria-label="${t("Or type it here")}" /><button class="btn btn--dark" type="submit" aria-label="${t("Send")}">${icon("arrow")}</button></form>`, "voice");
  }
  function voiceHandle(text) {
    const out = $("#vText"); if (out) out.innerHTML = `<b>“${esc(text)}”</b>`;
    const [key, vars] = act(understand(text));
    const box = $("#vReply");
    if (box) { box.hidden = false; box.innerHTML = `${icon("volume")}<span>${E(key, vars)}</span>`; }
    say(key, vars);
  }
  function voiceState(st, err) {
    const btn = $('[data-act="vlisten"]'), out = $("#vText");
    if (!btn) return;
    btn.classList.toggle("is-listening", st === "listening");
    if (st === "listening") out.innerHTML = `<b>${t("Listening…")}</b>${t("Speak now")}`;
    if (st === "error") out.innerHTML = `<span class="verr">${icon("alert", "ic ic--sm")}${t(VOICE_ERR[err] || VOICE_ERR.start)}</span>`;
  }

  /* =========================================================
     Village map (SVG), laid out from the fields
     ========================================================= */
  const JIT = [[6, -6, -8, 4, 6, -4, -6, 2], [-4, 4, 6, -6, -6, 4, 4, -6], [4, 2, -6, -2, 4, -4, -2, 6], [-2, -4, 4, 6, -4, 2, 6, -4], [3, 5, -5, -3, 5, -5, 3, 4], [-5, -3, 3, 5, -3, 4, -4, -3]];
  function layout(extra) {
    const vis = S.fields.filter(f => f.status !== "removed").concat(extra ? [extra] : []);
    const row = r => vis.filter(f => f.row === r).sort((a, b) => a.col - b.col);
    const geo = {}, gap = 20;
    const put = (list, x0, x1, y1, y2, lblY, inY) => {
      const n = list.length; if (!n) return;
      const w = (x1 - x0 - gap * (n - 1)) / n;
      list.forEach((f, i) => {
        const a = x0 + i * (w + gap), b = a + w, j = JIT[(i + (y1 > 300 ? 3 : 0)) % JIT.length];
        const pts = [[a + j[0], y1 + j[1]], [b + j[2], y1 + j[3]], [b - j[4], y2 + j[5]], [a - j[6], y2 + j[7]]].map(p => p.map(v => Math.round(v)).join(",")).join(" ");
        geo[f.id] = { pts, lbl: [Math.round(a + w / 2), lblY], inlet: [Math.round(a + w / 2), inY], w };
      });
    };
    put(row("top"), 36, 864, 40, 250, 140, 250);
    const bot = row("bottom"), nl = Math.ceil(bot.length / 2);
    put(bot.slice(0, nl), 36, 392, 330, 528, 425, 330);
    put(bot.slice(nl), 508, 864, 330, 528, 425, 330);
    return geo;
  }
  function placeNewField() {
    const top = S.fields.filter(f => f.row === "top" && f.status !== "removed"), bot = S.fields.filter(f => f.row === "bottom" && f.status !== "removed");
    const rowName = top.length < 6 && top.length <= bot.length + 1 ? "top" : "bottom";
    const list = rowName === "top" ? top : bot;
    return { row: rowName, col: list.length ? Math.max(...list.map(f => f.col)) + 1 : 0 };
  }
  function mapSVG(Tm, { mini = false, locate = null, preview = null } = {}) {
    const run = runningTurn(Tm), cut = run && outageAt(Tm);
    const geo = layout(preview);
    const all = S.fields.filter(f => f.status !== "removed").concat(preview ? [preview] : []);
    const rs = roundStart(Tm);
    const rows = all.map(f => {
      const g = geo[f.id]; if (!g) return "";
      const pending = f.status === "pending" || f === preview;
      const fTurns = S.turns.filter(x => x.fieldId === f.id);
      const active = run && run.fieldId === f.id;
      const skipNow = fTurns.some(x => x.skipped && x.start <= Tm && Tm < x.end);
      const done = !active && fTurns.some(x => !x.skipped && x.end <= Tm && x.start >= rs);
      const mine = f.farmerId === "me";
      const cls = ["field", active && "is-active", active && cut && "is-cut", mine && "is-mine", skipNow && "is-skip", pending && "is-pending", locate === f.id && "is-located"].filter(Boolean).join(" ");
      const sub = pending ? t("NEW · NEEDS APPROVAL") : active ? (cut ? t("POWER CUT") : t("IRRIGATING")) : skipNow ? t("SKIPPED · RAIN") : done ? t("DONE") : t("{n} AC · WAITING", { n: f.acres });
      const [ix, iy] = g.inlet, rip = iy < 290 ? iy - 14 : iy + 14;
      const who = f === preview ? t("New field") : `${first(f.farmerId)}${mine ? ` ${t("(you)")}` : ""}`;
      return `<g class="${cls}" data-field="${pending ? "" : f.id}" tabindex="${mini || pending ? -1 : 0}" role="${mini || pending ? "presentation" : "button"}" aria-label="${esc(fullName(f.farmerId))}, ${esc(fname(f))}, ${esc(sub.toLowerCase())}">
        <polygon points="${g.pts}" class="field-shape" fill="${pending ? "#D8C89A" : done ? "#6E9A3E" : "#C9B07A"}"/>
        <polygon points="${g.pts}" fill="url(#rows)" pointer-events="none"/>
        <polygon points="${g.pts}" class="field-wet" fill="#5A4630"/>
        <polygon points="${g.pts}" class="field-wet" fill="url(#rows)"/>
        <polygon points="${g.pts}" class="field-hatch" fill="url(#hatch)"/>
        <polygon points="${g.pts}" class="field-outline"/>
        <circle class="ripple" cx="${ix}" cy="${rip}" r="4"/><circle class="ripple" cx="${ix}" cy="${rip}" r="4"/><circle class="ripple" cx="${ix}" cy="${rip}" r="4"/>
        <text x="${g.lbl[0]}" y="${g.lbl[1]}" text-anchor="middle" class="field-label" ${mini ? 'style="font-size:22px"' : g.w < 150 ? 'style="font-size:13px"' : ""}>${esc(who)}</text>
        ${mini ? "" : `<text x="${g.lbl[0]}" y="${g.lbl[1] + 20}" text-anchor="middle" class="field-sub">${esc(sub)}</text><text x="${g.lbl[0]}" y="${g.lbl[1] + 38}" text-anchor="middle" class="field-sub" style="opacity:.75">${esc(f === preview ? (f.name || t("New field")) : fname(f))}</text>`}
      </g>`;
    }).join("");
    const route = g => `M450 470 V290 H${g.inlet[0]} V${g.inlet[1]}`;
    const gs = all.map(f => geo[f.id]).filter(Boolean);
    const pipes = gs.map(g => `<path d="${route(g)}" class="pipe-outer"/>`).join("") + gs.map(g => `<path d="${route(g)}" class="pipe-inner"/>`).join("");
    const valves = all.map(f => {
      const g = geo[f.id]; if (!g) return "";
      const open = run && run.fieldId === f.id;
      return `<g class="valve-g ${open ? "is-open" : ""}" transform="translate(${g.inlet[0]} ${g.inlet[1] < 290 ? 270 : 310})"><circle r="8" class="valve"/><line x1="-5" y1="0" x2="5" y2="0" class="valve-bar"/></g>`;
    }).join("");
    let water = "";
    if (run && geo[run.fieldId]) { const g = geo[run.fieldId]; water = `<path d="${route(g)}" class="wfill" pathLength="1"/><path d="${route(g)}" class="water-flow wflow"/>`; }
    return `<svg viewBox="0 0 900 560" role="img" aria-label="${esc(run ? T("Village irrigation map: water going to {name}'s {field}", { name: { f: run.farmerId }, field: { fd: run.fieldId } }) : t("Village irrigation map"))}">
      <defs>
        <pattern id="soilTex" width="6" height="6" patternUnits="userSpaceOnUse"><rect width="6" height="6" fill="#3A4A2C"/><circle cx="1" cy="1" r=".6" fill="#45573A"/><circle cx="4" cy="4" r=".5" fill="#33422A"/></pattern>
        <pattern id="rows" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(-4)"><path d="M0 7h14" stroke="rgba(60,40,20,.28)" stroke-width="2"/></pattern>
        <pattern id="hatch" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="10" height="10" fill="rgba(185,83,58,.18)"/><path d="M0 0v10" stroke="rgba(214,96,66,.85)" stroke-width="3"/></pattern>
        <filter id="soft" x="-5%" y="-5%" width="110%" height="110%"><feDropShadow dx="0" dy="3" stdDeviation="4" flood-color="#000" flood-opacity=".35"/></filter>
      </defs>
      <rect width="900" height="560" fill="url(#soilTex)"/>
      <path d="M0 290 C 200 280, 700 300, 900 288" stroke="#4E5E3B" stroke-width="26" fill="none" opacity=".55"/>
      <g fill="#2B3B22"><circle cx="18" cy="18" r="14"/><circle cx="884" cy="20" r="14"/><circle cx="16" cy="548" r="14"/><circle cx="884" cy="548" r="14"/></g>
      <g>${rows}</g>
      <g fill="none" stroke-linecap="round" stroke-linejoin="round">${pipes}</g>
      <g fill="none" stroke-linecap="round" stroke-linejoin="round">${water}</g>
      <g>${valves}</g>
      <g transform="translate(450 500)" filter="url(#soft)">
        <circle class="pump__ring" r="34" fill="none" stroke-width="3"/>
        <rect x="-26" y="-22" width="52" height="40" rx="6" fill="#E9E1CB"/>
        <path d="M-30 -20 L0 -40 L30 -20 Z" fill="#8C5A3C"/>
        <circle r="10" fill="#2E3A2A"/>
        <g class="pump__fan"><path d="M0 -8 L3 0 L0 8 L-3 0Z M-8 0 L0 3 L8 0 L0 -3Z" fill="#E9E1CB"/></g>
        <text y="40" text-anchor="middle" class="map__pumplabel">${t("PUMP")}</text>
      </g>
      <g class="outage-badge" transform="translate(450 330)"><rect x="-130" y="-16" width="260" height="32" rx="16" fill="#B9533A"/><text y="5" text-anchor="middle">${t("Power cut · schedule paused")}</text></g>
    </svg>`;
  }
  const style = document.createElement("style");
  style.textContent = `.wfill{stroke:#3F93B8;stroke-width:7;stroke-dasharray:1;stroke-dashoffset:${reduceMotion ? 0 : 1};animation:wfill 1.4s cubic-bezier(.2,.8,.2,1) forwards}@keyframes wfill{to{stroke-dashoffset:0}}.wflow{opacity:0;animation:flow .9s linear infinite,wshow .5s 1.1s forwards}@keyframes wshow{to{opacity:1}}.map.is-cut .wflow{opacity:.25;animation-play-state:paused}.map.is-cut .wfill{opacity:.45}.map .outage-badge{opacity:0}.map.is-cut .outage-badge{opacity:1}`;
  document.head.appendChild(style);

  /* =========================================================
     Shell: nav, pump pill, cut banner
     ========================================================= */
  const MAIN = [["home", "home", "Home"], ["map", "map", "Map"], ["schedule", "calendar", "Schedule"], ["community", "users", "Community"], ["me", "user", "Me"]];
  const MORE = [["history", "history", "History"], ["fields", "sprout", "My fields"], ["swaps", "swap", "Swaps"], ["village", "shield", "Village"], ["weather", "cloud-sun", "Weather"]];
  const PARENT = { request: "home", outage: "home", history: "me", fields: "me", swaps: "me", village: "me", weather: "me" };
  let route = "home";
  function renderNav() {
    const count = pendingForMe().length;
    const cur = (r, side) => route === r || (PARENT[route] === r && (r === "home" || !side));
    const item = ([r, ic, label], cls) => `<a class="${cls}" href="#/${r}" ${cur(r, cls === "navlink") ? 'aria-current="page"' : ""}>${icon(ic)}<span>${t(label)}</span>${r === "community" && count ? `<span class="${cls === "navlink" ? "navlink__count" : "tab__count"}" aria-label="${t("{n} waiting", { n: count })}">${count}</span>` : ""}</a>`;
    $("#sideNav").innerHTML = MAIN.map(m => item(m, "navlink")).join("") + `<p class="side__label">${t("More")}</p>` + MORE.map(m => `<a class="navlink" href="#/${m[0]}" ${route === m[0] ? 'aria-current="page"' : ""}>${icon(m[1])}<span>${t(m[2])}</span></a>`).join("");
    $("#tabBar").innerHTML = MAIN.map(m => item(m, "")).join("");
    $("#sideVillage").innerHTML = `<b>${esc(tn(S.village.name))}</b>${t("{a} members · {b} fields", { a: S.farmers.length, b: S.fields.filter(f => f.status === "active").length })}<br><span class="code">${icon("share", "ic ic--sm")}${esc(S.village.code)}</span>`;
    const initials = me().name.split(/\s+/).map(w => w[0]).slice(0, 2).join("").toUpperCase();
    $("#avatar").textContent = initials;
    $("#voiceBtn").setAttribute("aria-label", t("Speak to PumpTurn"));
  }
  function renderChrome() {
    const run = runningTurn(), o = activeOutage();
    const pill = $("#pumpPill");
    pill.classList.toggle("is-cut", !!o);
    if (o) pill.innerHTML = `<span class="live-dot is-cut"></span>${t("Power cut")} · <b data-el="${o.start}">${fmtClock(now() - o.start)}</b>`;
    else if (run) pill.innerHTML = `<span class="live-dot"></span>${run.farmerId === "me" ? t("Your turn") : esc(T("Running · {name}", { name: { f: run.farmerId } }))} <span class="muted">·</span> <b data-cd="${run.end}">${fmtClock(run.end - now())}</b> <span class="muted">${t("left")}</span>`;
    else pill.innerHTML = `<span class="live-dot" style="background:#8A7F72"></span>${t("Pump idle")}`;
    const bar = $("#cutBar");
    document.body.classList.toggle("has-cut", !!o);
    if (o) {
      const x = o.turnId && turnById(o.turnId);
      bar.hidden = false;
      const whose = x ? (x.farmerId === "me" ? t("Your turn is paused") : T("{name}'s turn is paused", { name: { f: x.farmerId } })) : t("No turn was running");
      bar.innerHTML = `${icon("zap")}<span>${t("Power cut since {time}", { time: fmtTime(o.start) })} · <b data-el="${o.start}">${fmtClock(now() - o.start)}</b> · ${esc(whose)}${x ? ` · ${t("{n} later turns moving", { n: o.moved })}` : ""} · ${o.status === "confirmed" ? t("confirmed") : t("waiting for 1 confirmation")}</span><span class="cutbar__btns">${o.status !== "confirmed" ? `<button class="btn btn--sm btn--line" data-act="demo-confirm">${t("Demo: neighbour confirms")}</button>` : ""}${x ? `<button class="btn btn--sm btn--line" data-act="skip15">${icon("clock")}${t("Demo: +15 min")}</button>` : ""}<button class="btn btn--sm" data-act="power-back">${icon("check")}${t("Power is back")}</button></span>`;
    } else bar.hidden = true;
    renderNotif();
  }

  /* =========================================================
     Views
     ========================================================= */
  const greet = () => { const h = new Date(now()).getHours(); return h < 5 ? t("Good night") : h < 12 ? t("Good morning") : h < 17 ? t("Good afternoon") : t("Good evening"); };
  const chip = (cls, ic, txt) => `<span class="chip ${cls}">${ic ? icon(ic) : ""}${txt}</span>`;
  // Live-updating time for a turn while a power cut moves it.
  const tt = (x, which = "s") => `<span data-tt="${x.id}|${which}">${which === "e" ? fmtTime(x.end) : which === "ds" ? `${fmtDay(x.start)}, ${fmtTime(x.start)}` : fmtTime(x.start)}</span>`;
  const turnTags = (x, Tm = now()) => {
    const st = statusOf(x, Tm), tags = [];
    const o = S.outages.find(y => y.turnId === x.id && y.status !== "rejected" && !y.live);
    if (st === "running") tags.push(outageAt(Tm) ? chip("chip--clay", "zap", t("Paused · power cut")) : chip("chip--water", "droplet", t("Running")));
    if (st === "done") tags.push(chip("chip--leaf", "check", t("Done")));
    if (st === "skipped") tags.push(chip("chip--water", "rain", t("Skipped for rain")));
    if (st === "upcoming") tags.push(chip("chip--wait", "", t("Upcoming")));
    if (x.type === "credit") tags.push(chip("chip--sand", "history", t("+{h} credit", { h: fmtH(x.creditMin / 60) })));
    if (x.type === "swap") tags.push(chip("chip--sand", "swap", t("Swapped")));
    if (x.shiftMin >= 1) tags.push(`<span class="chip chip--move">${icon("clock")}<span data-shift="${x.id}">${t("Moved +{m}", { m: fmtMin(x.shiftMin) })}</span></span>`);
    if (x.pausedMin >= 1 && st !== "running") tags.push(chip("chip--move", "zap", t("Paused {m}, time given back", { m: fmtMin(x.pausedMin) })));
    if (o && st !== "running") tags.push(chip("chip--clay", "zap", t("{m} lost", { m: fmtMin(liveLostMin(x)) }) + (o.status === "pending" ? ` · ${t("unconfirmed")}` : "")));
    return tags.join("");
  };
  const speakBtn = (actName, label) => `<button class="speakbtn" data-act="${actName}" aria-label="${label}" title="${label}">${icon("volume")}</button>`;
  const backlink = (href, label) => `<a class="backlink" href="${href}">${icon("chev-l", "ic ic--sm")}${label}</a>`;
  const phead = (eyebrow, title, sub, actions = "") => `<div class="phead"><div><p class="eyebrow"><span class="eyebrow__line"></span>${eyebrow}</p><h1>${title}</h1>${sub ? `<p>${sub}</p>` : ""}</div>${actions ? `<div class="phead__actions no-print">${actions}</div>` : ""}</div>`;

  function propCard(p, compact) {
    const from = first(p.from);
    let ic, title, detail, yesL, noL, meta;
    if (p.type === "outage") {
      const o = S.outages.find(x => x.id === p.outageId), x = turnById(o.turnId);
      ic = ["zap", "ic-clay"]; title = t("Confirm a power cut");
      detail = E("{name} reported no power {day} from {start} to {end}, during {other}'s turn. Confirming gives {other} {m} of credit.", { name: { f: p.from }, day: { d: o.start }, start: { tm: o.start }, end: { tm: o.end }, other: { f: x.farmerId }, m: { m: overlap(o.start, o.end, x.start, x.end) / MIN } });
      yesL = t("I saw it too"); noL = t("Power was on"); meta = t("{a} of {b} confirmations", { a: p.yes.length, b: p.needed });
    } else if (p.type === "weather") {
      const w = S.weather.find(x => S.weatherBase + x.d * DAY === p.day);
      ic = ["rain", "ic-water"]; title = E("Skip {day}'s turns for rain?", { day: { wd: p.day } });
      detail = (w ? E("{p}% chance of {what}.", { p: w.rain, what: { k: w.label } }) + " " : "") + E("If this passes, {n} farmers' turns that day are skipped and are not counted as missed.", { n: p.eligible.length });
      yesL = t("Yes, skip"); noL = t("No, keep turns"); meta = t("{a} yes · {b} no · {c} can vote", { a: p.yes.length, b: p.no.length, c: p.eligible.length });
    } else if (p.type === "member") {
      ic = ["users", "ic-leaf"]; title = E("Approve {name}?", { name: { s: p.name } }); detail = E(p.key, p.vars);
      yesL = t("Approve"); noL = t("I don't know them"); meta = t("{a} of {b} approvals", { a: p.yes.length, b: p.needed });
    } else if (p.type === "swap") {
      const a = turnById(p.theirTurn), b = turnById(p.myTurn);
      ic = ["swap", "ic-gold"];
      if (p.from === "me") {
        title = E("You asked {name} to swap", { name: { f: p.to } });
        detail = a && b ? E("Your turn {d1} at {t1} for {name}'s turn {d2} at {t2}.", { d1: { d: b.start }, t1: { tm: b.start }, name: { f: p.to }, d2: { d: a.start }, t2: { tm: a.start } }) : "";
        meta = E("Waiting for {name}", { name: { f: p.to } });
      } else {
        title = E("{name} asks to swap turns", { name: { f: p.from } });
        detail = !a || !b ? "" : p.result === "passed" ? E("Swapped: you now irrigate {day} at {time}.", { day: { d: (a.farmerId === "me" ? a : b).start }, time: { tm: (a.farmerId === "me" ? a : b).start } }) : E("Their turn {d1} at {t1} ({h1}) for your turn {d2} at {t2} ({h2}).", { d1: { d: a.start }, t1: { tm: a.start }, h1: { h: durH(a) }, d2: { d: b.start }, t2: { tm: b.start }, h2: { h: durH(b) } });
        meta = t("Only you need to answer");
      }
      yesL = t("Accept swap"); noL = t("Decline");
    } else if (p.type === "request") {
      ic = ["droplet", "ic-water"]; title = E("Extra water for {field}", { field: { fd: p.fieldId } });
      detail = E("You asked for {h}, which is more than your fair share of {s}. Other members decide.", { h: { h: p.hours }, s: { h: shareHours(field(p.fieldId).acres) } });
      meta = t("{a} yes · {b} no", { a: p.yes.length, b: p.no.length });
    } else if (p.type === "field") {
      const f = field(p.fieldId);
      ic = ["sprout", "ic-leaf"]; title = E("New field: {field}", { field: { fd: p.fieldId } });
      detail = f ? E("{name} wants to add {acres} acres of {crop}. Fair share: {h} per turn.", { name: { F: f.farmerId }, acres: f.acres, crop: { s: f.crop }, h: { h: shareHours(f.acres) } }) : "";
      yesL = t("Approve"); noL = t("Not sure"); meta = t("{a} of {b} approvals", { a: p.yes.length, b: 2 });
    } else if (p.type === "rule") {
      ic = ["shield", "ic-leaf"]; title = t("Change a village rule");
      detail = E("{name} suggests {new} of pump time per acre instead of {old}.", { name: { f: p.from }, new: { h: p.value }, old: { h: p.old } });
      meta = t("{a} yes · {b} no", { a: p.yes.length, b: p.no.length });
    }
    const pct = p.type === "weather" ? (p.yes.length / Math.max(1, p.eligible.length)) * 100 : ["outage", "member", "field"].includes(p.type) ? (p.yes.length / (p.needed || 2)) * 100 : 0;
    const votedMe = p.yes.includes("me") ? "yes" : p.no.includes("me") ? "no" : null;
    const closes = p.result ? "" : p.deadline <= now() ? t("closing soon") : t("closes in {x}", { x: `<span data-cd="${p.deadline}">${fmtClock(p.deadline - now())}</span>` });
    let foot;
    if (p.result) foot = `<div class="prop__done ${p.result !== "passed" ? "is-no" : ""}">${icon(p.result !== "passed" ? "x" : "check")}${p.result === "expired" ? t("Expired") : p.result === "failed" ? t("Did not pass") : p.type === "swap" ? t("Swap accepted") : t("Passed")} · ${ago(p.decidedAt)}</div>`;
    else if (p.from === "me") {
      const demo = p.type === "swap" ? `<button class="btn btn--line btn--sm" data-act="demo-swap" data-id="${p.id}">${E("Demo: {name} accepts", { name: { f: p.to } })}</button>` : p.type === "field" ? `<button class="btn btn--line btn--sm" data-act="demo-field" data-id="${p.id}">${t("Demo: 2 neighbours approve")}</button>` : p.type === "weather" ? `<button class="btn btn--line btn--sm" data-act="demo-rain" data-id="${p.id}">${t("Demo: neighbours vote yes")}</button>` : "";
      foot = `<div class="prop__done">${icon("clock")}${t("Waiting for other members")}</div>${demo ? `<div class="prop__btns">${demo}</div>` : ""}`;
    }
    else if (votedMe) foot = `<div class="prop__done">${icon("check")}${t("You voted \"{v}\". Waiting for others.", { v: votedMe === "yes" ? yesL : noL })}</div>`;
    else if (p.type === "weather" && !p.eligible.includes("me")) foot = `<div class="prop__done">${icon("info")}${t("You don't have a turn that day.")}</div>`;
    else if (p.type === "request" || p.type === "rule") foot = `<div class="prop__done">${icon("clock")}${t("Waiting for other members")}</div>`;
    else foot = `<div class="prop__btns"><button class="btn btn--dark" data-act="vote" data-id="${p.id}" data-v="1">${icon("check")}${yesL}</button><button class="btn btn--line" data-act="vote" data-id="${p.id}" data-v="0">${noL}</button></div>`;
    if (compact) return `<li><a class="action" href="${p.type === "swap" ? "#/swaps" : p.type === "weather" ? "#/weather" : "#/community"}"><span class="action__ic ${ic[1]}">${icon(ic[0])}</span><span><span class="action__title">${title}</span><span class="action__sub">${meta}${closes ? ` · ${closes}` : ""}</span></span>${icon("chev-r")}</a></li>`;
    return `<article class="tile prop"><div class="prop__top"><span class="action__ic ${ic[1]}">${icon(ic[0])}</span><div><h3 class="prop__title">${title}</h3><p class="muted" style="font-size:13px">${t("From {name}", { name: esc(from) })} · ${ago(p.createdAt)}</p></div></div><p class="prop__detail">${detail}</p>${pct ? `<div class="prop__meta"><span class="ring ring--light" style="--p:${Math.min(100, pct)}"><span>${Math.round(Math.min(100, pct))}%</span></span><span><b>${meta}</b><br>${p.result ? t("Closed") : closes}</span></div>` : `<div class="prop__meta"><span><b>${meta}</b>${closes ? ` · ${closes}` : ""}</span></div>`}${foot}</article>`;
  }

  /* ---------- HOME ---------- */
  function viewHome() {
    const m = me(), next = myNext(), run = runningTurn(), o = activeOutage();
    const st = cycleStats();
    const myRunning = next && statusOf(next) === "running";
    const pend = pendingForMe();
    let hero;
    if (myRunning) {
      const el = now() - next.start, total = next.end - next.start;
      hero = `<section class="tile tile--dark span-12 nextturn running" aria-label="${t("Your turn is running")}">
        <div><span class="tile__kicker">${o ? t("Power cut · your turn is paused") : t("Your turn is running")} ${speakBtn("speak-turn", t("Read aloud"))}</span>
          <p class="nextturn__when">${esc(fieldName(next.fieldId))}</p>
          <p class="nextturn__field">${t("Started {a} · ends {b} · {h}", { a: fmtTime(next.start), b: tt(next, "e"), h: fmtH(waterH(next)) })}</p></div>
        <div class="countdown"><div class="countdown__num" data-cd="${next.end}">${fmtClock(next.end - now())}</div><div class="countdown__lbl">${o ? t("kept for you while the power is off") : t("left in your turn")}</div></div>
        <div class="running__bar"><div class="flowbar"><div class="flowbar__fill" style="--p:${Math.min(100, el / total * 100)}%" data-prog="${next.start}|${next.end}">${o ? "" : '<span class="flowbar__wave"></span>'}</div></div>
          <div class="running__meta"><span>${fmtTime(next.start)}</span><span>${o ? t("Paused {m} so far", { m: fmtMin(next.pausedMin || 0) }) : t("{m} of water so far", { m: fmtMin(turnUse(next).used * 60) })}</span><span>${tt(next, "e")}</span></div></div>
        <div class="running__actions">${o ? `<button class="btn btn--leaf btn--lg" data-act="power-back">${icon("check")}<span>${t("Power is back")}</span></button>` : `<a class="btn btn--clay btn--lg" href="#/outage">${icon("zap")}<span>${t("Power is off")}</span></a>`}<a class="btn btn--line-dark btn--lg" href="#/map">${icon("map")}<span>${t("See it on the map")}</span></a></div>
      </section>`;
    } else if (next) {
      hero = `<section class="tile tile--dark span-12 nextturn" aria-label="${t("Your next turn")}">
        <div><span class="tile__kicker">${t("Your next turn")} ${speakBtn("speak-turn", t("Read aloud"))}</span>
          <p class="nextturn__when">${tt(next, "ds")}</p>
          <p class="nextturn__field">${esc(fieldName(next.fieldId))} · ${fmtH(waterH(next))} · ${t("until {time}", { time: tt(next, "e") })}</p>
          <div class="nextturn__chips">${next.type === "credit" ? `<span class="chip chip--gold">${icon("history")}${t("+{h} credit included", { h: fmtH(next.creditMin / 60) })}</span>` : ""}${next.type === "swap" ? `<span class="chip chip--glass">${icon("swap")}${t("Swapped turn")}</span>` : ""}${next.shiftMin >= 1 ? `<span class="chip chip--gold">${icon("clock")}<span data-shift="${next.id}">${t("Moved +{m}", { m: fmtMin(next.shiftMin) })}</span></span>` : ""}<span class="chip chip--glass">${icon("bell")}${t("Reminder {when} before by {how}", { when: S.settings.reminder === "60" ? t("1 hour") : t("30 min"), how: S.settings.channel === "sms" ? t("SMS") : t("App") })}</span></div></div>
        <div class="countdown"><div class="countdown__num" data-cd="${next.start}" data-cdt="${next.id}">${fmtClock(next.start - now())}</div><div class="countdown__lbl">${o ? t("moving later while the power is off") : t("until your turn starts")}</div></div>
      </section>`;
    } else {
      hero = `<section class="tile tile--dark span-12 nextturn"><div><span class="tile__kicker">${t("This cycle")}</span><p class="nextturn__when">${t("No more turns this cycle")}</p><p class="nextturn__field">${t("Cycle {n} is generated {day} at {time}.", { n: S.cycle.no + 1, day: dayLow(S.cycle.end - 6 * HOUR), time: fmtTime(S.cycle.end - 6 * HOUR) })}</p></div><div><a class="btn btn--leaf btn--lg" href="#/request">${icon("droplet")}<span>${t("Ask for water")}</span></a></div></section>`;
    }
    const approvals = S.approvals ? `<section class="tile tile--dark span-12 pending"><span class="ring" style="--p:${S.approvals.count / S.approvals.needed * 100}"><span>${S.approvals.count}/${S.approvals.needed}</span></span><div><span class="tile__kicker">${t("Waiting for approval")}</span><p class="tile__title" style="margin-top:4px">${t("{n} more members need to approve you", { n: S.approvals.needed - S.approvals.count })}</p><p class="muted">${t("You can look around now. Your requests count once you're approved.")}</p></div><button class="btn btn--leaf" data-act="demo-approve">${t("Demo: simulate approval")}</button></section>` : "";
    const totalBar = st.allotted || 1;
    const nextOther = run && S.turns.filter(x => x.start >= run.end && !x.skipped).sort((a, b) => a.start - b.start)[0];
    const runTxt = run ? (o ? E("Power cut during {name}'s turn", { name: { f: run.farmerId } }) : run.farmerId === "me" ? t("Water is going to your field") : `${esc(first(run.farmerId))} · ${esc(fieldName(run.fieldId))}`) : t("Nobody is irrigating");
    const wx = S.weather.map(w => { const day = S.weatherBase + w.d * DAY; return `<div class="wx__day ${w.rain >= 50 ? "is-rain" : ""}"><span class="muted">${w.d === 0 ? t("Today") : fmtWd(day)}</span>${icon(w.icon)}<b>${w.hi}°</b><span class="muted">${t("{p}% rain", { p: w.rain })}</span></div>`; }).join("");
    const rainProp = S.proposals.find(p => p.type === "weather" && !p.result);
    return `
      <div class="hello"><h1>${greet()}, <em>${esc(m.name.split(" ")[0])}</em></h1>
        <p><span>${icon("calendar", "ic ic--sm")}${fmtDate(now(), { weekday: "long", day: "numeric", month: "long" })}</span><span>${icon("sprout", "ic ic--sm")}${esc(tn(S.village.name))} · ${t("Cycle {n}", { n: S.cycle.no })}</span>${S.clockOffset ? `<span class="chip chip--gold" style="color:#9A6A12">${icon("clock")}${t("Demo time")}</span>` : ""}</p></div>
      <div class="grid grid--home">
        ${approvals}
        ${hero}
        <section class="tile span-4"><div class="tile__head"><span class="tile__kicker">${t("Credit owed to you")}</span><a class="tile__link" href="#/history">${icon("history")}</a></div>
          <div class="stat__num stat__num--gold">${num1(m.credit)}<small> ${t("h")}</small></div>
          <p class="stat__text">${m.credit > 0.04 ? t("Lost to confirmed power cuts. It goes first in the next cycle.") : myTurns().some(x => x.type === "credit") ? t("1.5 h from Cycle 13 is already in one of this cycle's turns.") : t("No lost time this cycle.")}</p></section>
        <section class="tile span-8"><div class="tile__head"><span class="tile__kicker">${t("This cycle · your water")}</span><a class="tile__link" href="#/history">${t("History")}${icon("chev-r", "ic ic--sm")}</a></div>
          <div class="stat__num">${num1(st.used)}<small> ${t("of {n} h used", { n: num1(st.allotted) })}</small></div>
          <div class="cyclebar" role="img" aria-label="${esc(t("{a} used, {b} lost, {c} still to come", { a: fmtH(st.used), b: fmtH(st.lost), c: fmtH(st.left) }))}"><span class="used" style="width:${st.used / totalBar * 100}%"></span><span class="lost" style="width:${st.lost / totalBar * 100}%"></span><span class="left" style="width:${st.left / totalBar * 100}%"></span></div>
          <div class="legend"><span><i class="sw sw--used"></i>${t("Used")} <b>${fmtH(st.used)}</b></span><span><i class="sw sw--cut"></i>${t("Lost to power cuts")} <b>${fmtH(st.lost)}</b></span><span><i class="sw sw--left"></i>${t("Still to come")} <b>${fmtH(st.left)}</b></span></div></section>
        <section class="tile span-7"><div class="tile__head"><h2 class="tile__title">${t("Needs your answer")}</h2><a class="tile__link" href="#/community">${t("All")}${icon("chev-r", "ic ic--sm")}</a></div>
          ${pend.length ? `<ul class="actions">${pend.slice(0, 4).map(p => propCard(p, true)).join("")}</ul>` : `<div class="empty">${icon("check")}<b>${t("You're all caught up")}</b>${t("Nothing is waiting for your vote.")}</div>`}</section>
        <section class="tile span-5"><div class="tile__head"><span class="tile__kicker">${t("Pump right now")}</span><a class="tile__link" href="#/map">${t("Open map")}${icon("chev-r", "ic ic--sm")}</a></div>
          <div class="pumpnow"><span class="live-dot ${o ? "is-cut" : ""}" ${run ? "" : 'style="background:#8A7F72"'}></span><div><p class="pumpnow__who">${runTxt}</p>${run ? `<p class="muted" style="font-size:14px">${t("Ends {time}", { time: tt(run, "e") })}${nextOther ? ` · ${t("next: {name}", { name: esc(first(nextOther.farmerId)) })}` : ""}</p>` : ""}</div></div>
          <a class="map mini-map ${o ? "is-cut" : ""}" href="#/map" aria-label="${t("Open the village map")}">${mapSVG(now(), { mini: true })}</a></section>
        <section class="span-12 quick" aria-label="${t("Quick actions")}">
          <a class="quick__btn" href="#/request"><span class="action__ic ic-water">${icon("droplet")}</span><span><b>${t("Ask for water")}</b><small>${t("Type or speak your request")}</small></span></a>
          <a class="quick__btn quick__btn--clay" href="#/outage"><span class="action__ic">${icon("zap")}</span><span><b>${o ? t("Power cut ongoing") : t("Report a power cut")}</b><small>${o ? t("See details and confirmations") : t("One tap when the power goes")}</small></span></a>
          <a class="quick__btn" href="#/swaps"><span class="action__ic ic-gold">${icon("swap")}</span><span><b>${t("Swap a turn")}</b><small>${t("Trade times with a neighbour")}</small></span></a>
          <button class="quick__btn" data-act="voice"><span class="action__ic ic-leaf">${icon("mic")}</span><span><b>${t("Speak")}</b><small>${t("Ask by voice in your language")}</small></span></button>
        </section>
        <section class="tile span-12"><div class="tile__head"><span class="tile__kicker">${t("Weather · next 5 days")}</span><a class="tile__link" href="#/weather">${t("Weather")}${icon("chev-r", "ic ic--sm")}</a></div>
          <div class="wx">${wx}</div>
          ${rainProp ? `<p class="wx__note">${icon("rain")}<span>${E("Rain is likely {day}. The village is voting on skipping that day's turns.", { day: { wd: rainProp.day } })} <a class="link" href="#/weather">${t("Vote now")}</a></span></p>` : ""}</section>
      </div>`;
  }

  /* ---------- MAP ---------- */
  let mapT = null, locateId = null;
  function viewMap() {
    const Tm = mapT ?? now(), live = mapT === null;
    const run = runningTurn(Tm), cut = run && outageAt(Tm);
    const list = S.fields.filter(f => f.status !== "removed").map(f => {
      if (f.status === "pending") return `<button disabled><span class="dot" style="background:#D8C89A"></span><span><span class="maplist__name">${esc(first(f.farmerId))}${f.farmerId === "me" ? ` ${t("(you)")}` : ""}</span><span class="maplist__sub">${esc(fname(f))}</span></span>${chip("chip--sand", "", t("Needs approval"))}</button>`;
      const tNow = S.turns.find(x => x.fieldId === f.id && x.start <= Tm && Tm < x.end);
      const nextT = S.turns.filter(x => x.fieldId === f.id && x.start > Tm && !x.skipped).sort((a, b) => a.start - b.start)[0];
      const st = tNow ? statusOf(tNow, Tm) : S.turns.some(x => x.fieldId === f.id && x.end <= Tm && !x.skipped && x.start >= roundStart(Tm)) ? "done" : "upcoming";
      const c = st === "running" ? (cut ? chip("chip--clay", "", t("Power cut")) : chip("chip--water", "", t("Irrigating"))) : st === "skipped" ? chip("chip--water", "", t("Rain skip")) : st === "done" ? chip("chip--leaf", "", t("Done")) : chip("chip--wait", "", t("Waiting"));
      const dot = st === "running" ? "#5A4630" : st === "done" ? "#6E9A3E" : st === "skipped" ? "#9FB7C4" : "#C9B07A";
      return `<button data-act="field" data-id="${f.id}" class="${st === "running" ? "is-run" : ""}"><span class="dot" style="background:${dot}"></span><span><span class="maplist__name">${esc(first(f.farmerId))}${f.farmerId === "me" ? ` ${t("(you)")}` : ""}</span><span class="maplist__sub">${esc(fname(f))}${nextT ? ` · ${t("next {day} {time}", { day: dayLow(nextT.start), time: tt(nextT) })}` : ""}</span></span>${c}</button>`;
    }).join("");
    const span = S.cycle.end - S.cycle.start, pos = Math.round((Tm - S.cycle.start) / span * 1000);
    const ticks = Array.from({ length: 7 }, (_, i) => `<span>${fmtWd(S.cycle.start + i * DAY)}</span>`).join("");
    return `
      ${phead(t("Live village map"), live ? t("Where the water is <em>now</em>") : t("Replaying the cycle"), t("Tap a field for details. Your fields have a gold outline."))}
      <div class="mapwrap-app">
        <div>
          <div class="map mapcard ${cut ? "is-cut" : ""}" id="bigMap">
            ${mapSVG(Tm, { locate: locateId })}
            <div class="mapcard__tools"><button class="btn btn--sm" data-act="locate">${icon("locate")}${t("Find my field")}</button></div>
            <div class="mapcard__time ${live ? "" : "is-past"}">${live ? t("Live") : `${fmtDay(Tm)} · ${fmtTime(Tm)}`}</div>
          </div>
          <div class="scrub">
            <div class="scrub__row"><label for="scrub">${t("<b>Time</b> · drag to replay the cycle or preview turns")}</label>${live ? `<span class="chip chip--leaf"><span class="live-dot"></span>${t("Live")}</span>` : `<button class="btn btn--sm btn--line" data-act="live">${icon("refresh")}${t("Back to live")}</button>`}</div>
            <input type="range" id="scrub" min="0" max="1000" value="${pos}" aria-valuetext="${fmtDay(Tm)} ${fmtTime(Tm)}" />
            <div class="scrub__ticks" aria-hidden="true">${ticks}</div>
          </div>
          <div class="legend maplegend--app"><span><i class="sw sw--water"></i>${t("Water flowing")}</span><span><i class="sw sw--wet"></i>${t("Irrigating")}</span><span><i class="sw sw--done"></i>${t("Done this round")}</span><span><i class="sw sw--dry"></i>${t("Waiting")}</span><span><i class="sw sw--cut"></i>${t("Power cut")}</span><span><i class="sw" style="background:#9FB7C4"></i>${t("Rain skip")}</span></div>
        </div>
        <aside class="maplist" aria-label="${t("Fields")}">${list}<a class="btn btn--line btn--block" href="#/fields">${icon("plus")}${t("Add a field")}</a></aside>
      </div>`;
  }
  function fieldSheet(fid) {
    const f = field(fid); if (!f) return;
    const fa = farmer(f.farmerId);
    const Tm = mapT ?? now();
    const tNow = S.turns.find(x => x.fieldId === f.id && x.start <= Tm && Tm < x.end);
    const nextT = S.turns.filter(x => x.fieldId === f.id && x.start > Tm && !x.skipped).sort((a, b) => a.start - b.start)[0];
    const cyc = S.turns.filter(x => x.fieldId === f.id && !x.skipped).reduce((a, x) => a + waterH(x), 0);
    openSheet(`<p class="tile__kicker" style="margin-bottom:6px">${esc(tn(f.crop))} · ${t("{n} acres", { n: f.acres })}</p><h2 id="sheetTitle">${esc(fname(f))}</h2><p class="muted" style="margin-top:4px">${esc(fullName(fa.id))}${fa.me ? ` ${t("(you)")}` : ""}</p>
      <ul class="kv" style="margin-top:16px">
        <li><span class="kv__label">${t("Right now")}</span><span>${tNow ? turnTags(tNow, Tm) : chip("chip--wait", "", t("Not irrigating"))}</span></li>
        <li><span class="kv__label">${t("Next turn")}</span><span>${nextT ? `${tt(nextT, "ds")} · ${fmtH(waterH(nextT))}` : t("None this cycle")}</span></li>
        <li><span class="kv__label">${t("Fair share per turn")}<small>${t("{n} h per acre", { n: S.rules.perAcre })}</small></span><span>${fmtH(shareHours(f.acres))}</span></li>
        <li><span class="kv__label">${t("Hours this cycle")}</span><span>${fmtH(cyc)}</span></li>
        <li><span class="kv__label">${t("Credit owed")}</span><span>${fmtH(fa.credit)}</span></li>
      </ul>`);
  }

  /* ---------- SCHEDULE ---------- */
  let schedDay = null, onlyMine = false;
  function viewSchedule() {
    const days = Array.from({ length: 7 }, (_, i) => S.cycle.start + i * DAY);
    if (schedDay === null) schedDay = startOfDay(now());
    if (!days.includes(schedDay)) schedDay = days[0];
    const dayTurns = S.turns.filter(x => x.end > schedDay && x.start < schedDay + DAY && (!onlyMine || x.farmerId === "me")).sort((a, b) => a.start - b.start);
    const tabs = days.map(d => { const mine = S.turns.some(x => x.farmerId === "me" && startOfDay(x.start) === d); return `<button class="daytab" role="tab" aria-selected="${d === schedDay}" data-act="day" data-d="${d}"><span>${dayDiff(d) === 0 ? t("Today") : fmtWd(d)}</span><b>${new Date(d).getDate()}</b><span class="mine-dot ${mine ? "" : "is-none"}" title="${mine ? t("You have a turn") : ""}"></span></button>`; }).join("");
    const rows = dayTurns.map(x => {
      const st = statusOf(x), mine = x.farmerId === "me";
      const prog = st === "running" ? `<span class="turn__bar" style="width:${(now() - x.start) / (x.end - x.start) * 100}%" data-prog="${x.start}|${x.end}"></span>` : "";
      const crosses = startOfDay(x.start) !== startOfDay(x.end - 1);
      return `<li><button class="turn ${mine ? "is-mine" : ""} ${st === "running" ? "is-run" : ""} ${st === "done" ? "is-done" : ""} ${st === "skipped" ? "is-skip" : ""} ${x.shiftMin >= 1 ? "is-moved" : ""}" data-act="turn" data-id="${x.id}" style="width:100%;text-align:left"><span class="turn__time"><b>${tt(x)}</b><span>${t("to {time}", { time: tt(x, "e") })}${crosses ? " +1" : ""}</span></span><span><span class="turn__who">${esc(fullName(x.farmerId))}${mine ? ` ${t("(you)")}` : ""}</span><br><span class="turn__field">${esc(fieldName(x.fieldId))} · ${fmtH(waterH(x))}</span></span><span class="turn__tags">${turnTags(x)}</span>${prog}</button></li>`;
    }).join("");
    const myCount = S.turns.filter(x => x.farmerId === "me" && startOfDay(x.start) === schedDay).length;
    const printRows = days.map(d => { const ts = S.turns.filter(x => startOfDay(x.start) === d).sort((a, b) => a.start - b.start); return `<tr class="day"><td colspan="5">${fmtDate(d, { weekday: "long", day: "numeric", month: "long" })}</td></tr>` + ts.map(x => `<tr><td>${fmtTime(x.start)} – ${fmtTime(x.end)}</td><td>${esc(fullName(x.farmerId))}</td><td>${esc(fieldName(x.fieldId))}</td><td>${fmtH(waterH(x))}</td><td>${x.skipped ? t("Skipped (rain)") : x.type === "credit" ? t("Includes +{h} credit", { h: fmtH(x.creditMin / 60) }) : x.type === "swap" ? t("Swapped") : x.shiftMin >= 1 ? t("Moved +{m}", { m: fmtMin(x.shiftMin) }) : ""}</td></tr>`).join(""); }).join("");
    const cutNote = activeOutage() ? `<p class="livenote">${icon("zap")}<span>${t("Power cut: the running turn is paused, and every later turn moves forward with the clock. Watch the times change.")}</span></p>` : "";
    const dl = fmtDay(schedDay);
    return `
      ${phead(t("Cycle {n} · {a} to {b}", { n: S.cycle.no, a: fmtDate(S.cycle.start, { day: "numeric", month: "short" }), b: fmtDate(S.cycle.end - 1, { day: "numeric", month: "short" }) }), t("Village <em>schedule</em>"), t("Made automatically from the village rules. Gold rows are your turns."), `${speakBtn("speak-day", t("Read this day aloud"))}<button class="btn btn--line" data-act="share">${icon("share")}${t("Share")}</button><button class="btn btn--dark" data-act="print">${icon("printer")}${t("Print for notice board")}</button>`)}
      <div class="daytabs" role="tablist" aria-label="${t("Days")}">${tabs}</div>
      ${cutNote}
      <div class="toolbar"><h2 class="tile__title">${dl}${Math.abs(dayDiff(schedDay)) <= 1 ? ` · ${fmtDate(schedDay, { day: "numeric", month: "long" })}` : ""}</h2>
        <label class="toggle"><input type="checkbox" data-act="only-mine" ${onlyMine ? "checked" : ""}/>${t("Only my turns")}</label></div>
      ${rows ? `<ul class="turns">${rows}</ul>` : `<div class="tile empty">${icon("calendar")}<b>${onlyMine ? t("You have no turns this day") : t("No turns this day")}</b>${onlyMine ? t("Turn off \"Only my turns\" to see the village.") : ""}</div>`}
      <p class="daysum">${icon("droplet", "ic ic--sm")} ${t("{n} turns · {h} of pump time", { n: dayTurns.length, h: fmtH(dayTurns.reduce((a, x) => a + waterH(x), 0)) })}${myCount ? ` · ${t("{n} of them yours", { n: myCount })}` : ""}</p>
      <div class="print-only"><h1>PumpTurn · ${esc(tn(S.village.name))}</h1><p>${t("Cycle {n}, {a} to {b} · Village code {code}", { n: S.cycle.no, a: fmtDate(S.cycle.start, { day: "numeric", month: "long" }), b: fmtDate(S.cycle.end - 1, { day: "numeric", month: "long", year: "numeric" }), code: esc(S.village.code) })}</p><table><thead><tr><th>${t("Time")}</th><th>${t("Farmer")}</th><th>${t("Field")}</th><th>${t("Hours")}</th><th>${t("Note")}</th></tr></thead><tbody>${printRows}</tbody></table><div class="sig"><span>${t("Generated by PumpTurn from the village rules")}</span><span>${t("Checked by:")} ____________________</span></div></div>`;
  }
  function turnSheet(id) {
    const x = turnById(id); if (!x) return;
    const f = field(x.fieldId), st = statusOf(x), mine = x.farmerId === "me";
    const o = S.outages.filter(y => y.turnId === x.id && y.status !== "rejected");
    openSheet(`<p class="tile__kicker" style="margin-bottom:6px">${fmtDay(x.start)} · ${t("{a} to {b}", { a: tt(x), b: tt(x, "e") })}</p><h2 id="sheetTitle">${esc(fullName(x.farmerId))}${mine ? ` ${t("(you)")}` : ""}</h2><p class="muted" style="margin-top:4px">${esc(fname(f))} · ${esc(tn(f.crop))} · ${t("{n} acres", { n: f.acres })}</p>
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin:16px 0">${turnTags(x)}</div>
      <ul class="kv">
        <li><span class="kv__label">${t("Water time")}</span><span>${fmtH(waterH(x))}${x.creditMin ? ` (${t("incl. +{h} credit", { h: fmtH(x.creditMin / 60) })})` : ""}</span></li>
        <li><span class="kv__label">${t("Lost to power cuts")}</span><span>${fmtMin(liveLostMin(x))}</span></li>
        ${x.pausedMin >= 1 ? `<li><span class="kv__label">${t("Paused for power cuts")}<small>${t("Given back by moving the end time")}</small></span><span>${fmtMin(x.pausedMin)}</span></li>` : ""}
        ${x.shiftMin >= 1 ? `<li><span class="kv__label">${t("Moved later by power cuts")}</span><span>${fmtMin(x.shiftMin)}</span></li>` : ""}
        ${o.map(y => `<li><span class="kv__label">${t("Power cut")}<small>${t("reported by {name}", { name: esc(first(y.reportedBy)) })}</small></span><span>${fmtTime(y.start)} – ${y.end ? fmtTime(y.end) : t("ongoing")} · ${t(y.status === "confirmed" ? "Confirmed" : y.status === "pending" ? "Needs confirming" : "Dropped")}</span></li>`).join("")}
      </ul>
      ${mine && st === "upcoming" ? `<a class="btn btn--line btn--block" style="margin-top:16px" href="#/swaps" data-act="swap-from" data-id="${x.id}">${icon("swap")}${t("Ask someone to swap")}</a>` : ""}`);
  }

  /* ---------- COMMUNITY ---------- */
  let commTab = "pending";
  function viewCommunity() {
    const open = S.proposals.filter(p => !p.result).sort((a, b) => (pendingForMe().includes(b)) - (pendingForMe().includes(a)) || a.deadline - b.deadline);
    const done = S.proposals.filter(p => p.result).sort((a, b) => b.decidedAt - a.decidedAt);
    const list = commTab === "pending" ? open : done;
    const logRows = S.log.slice(0, 10).map(l => `<li><span><b>${esc(first(l.who))}</b> ${E(l.key, l.vars)}</span><span class="muted" style="white-space:nowrap">${ago(l.time)}</span></li>`).join("");
    const n = pendingForMe().length;
    return `
      ${phead(t("No admin · the village decides"), t("Community"), t("Confirm power cuts, approve neighbours and vote on rain skips. Every answer goes in the public log."))}
      <div class="segs" role="tablist" aria-label="${t("Proposals")}"><button role="tab" aria-selected="${commTab === "pending"}" data-act="ctab" data-t="pending">${t("Open")}${n ? `<span class="n">${n}</span>` : ""}</button><button role="tab" aria-selected="${commTab === "done"}" data-act="ctab" data-t="done">${t("Decided")}</button></div>
      ${list.length ? `<div class="props">${list.map(p => propCard(p)).join("")}</div>` : `<div class="tile empty">${icon("check")}<b>${commTab === "pending" ? t("Nothing open right now") : t("No decisions yet")}</b></div>`}
      <section class="tile" style="margin-top:18px"><div class="tile__head"><h2 class="tile__title">${t("Public activity log")}</h2>${icon("shield")}</div><ul class="reqlist">${logRows}</ul></section>`;
  }

  /* ---------- REQUEST ---------- */
  const SLOTS = [["morning", "Morning", "5 AM to 11 AM"], ["afternoon", "Afternoon", "11 AM to 5 PM"], ["evening", "Evening", "5 PM to 10 PM"], ["night", "Night", "10 PM to 5 AM"]];
  let req = null, reqDone = null, keepReq = false;
  const shareHint = (f, share, over) => over ? `${icon("alert", "ic ic--sm")} ${t("That's {x} over your fair share of {s}, so the village will vote on it.", { x: fmtH(req.hours - share), s: fmtH(share) })}` : t("Your fair share for {field} is {s} per turn ({n} h per acre). Up to that is accepted automatically.", { field: esc(fname(f)), s: `<b>${fmtH(share)}</b>`, n: S.rules.perAcre });
  function viewRequest() {
    if (!req) req = { fieldId: myFields()[0].id, hours: shareHours(myFields()[0].acres), slot: "morning", note: "" };
    const f = field(req.fieldId), share = shareHours(f.acres), over = req.hours > share;
    const genAt = S.cycle.end - 6 * HOUR;
    if (reqDone) {
      return `${backlink("#/home", t("Home"))}
        <section class="tile tile--dark" style="max-width:640px"><span class="tile__kicker">${reqDone.status === "approved" ? t("Request accepted") : t("Sent to the village")}</span><p class="nextturn__when" style="font-size:40px">${t("{h} for {field}", { h: fmtH(reqDone.hours), field: esc(fieldName(reqDone.fieldId)) })}</p><p class="nextturn__field">${reqDone.status === "approved" ? t("Within your fair share, so it's accepted automatically. It will be in Cycle {n}, generated {day} at {time}.", { n: S.cycle.no + 1, day: dayLow(genAt), time: fmtTime(genAt) }) : t("This is more than your fair share, so other members will vote on it. You'll get a notification.")}</p>
        <div class="running__actions" style="margin-top:22px"><a class="btn btn--leaf" href="#/home">${icon("home")}<span>${t("Back to home")}</span></a><button class="btn btn--line-dark" data-act="req-again">${t("Ask again")}</button></div></section>`;
    }
    const statusL = { scheduled: "In this cycle", approved: "Accepted", vote: "Village voting" };
    const mine = S.requests.slice(0, 4).map(r => `<li><span><b>${fmtH(r.hours)}</b> · ${esc(fieldName(r.fieldId))} · ${t(SLOTS.find(s => s[0] === r.slot)[1])}</span><span class="chip ${r.status === "vote" ? "chip--gold" : "chip--leaf"}" style="${r.status === "vote" ? "color:#9A6A12" : ""}">${t(statusL[r.status])}</span></li>`).join("");
    return `${backlink("#/home", t("Home"))}
      ${phead(t("For Cycle {n}", { n: S.cycle.no + 1 }), t("Ask for <em>water</em>"), t("Requests are added when the next cycle is generated, {day} at {time}.", { day: dayLow(genAt), time: fmtTime(genAt) }))}
      <div class="formgrid">
        <form class="tile" id="reqForm" novalidate>
          <div class="fgroup voice"><button type="button" class="voice__btn" data-act="voice" aria-label="${t("Speak your request")}">${icon("mic")}</button><p class="voice__text" id="voiceText"><b>${t("Say it instead")}</b>${E("For example: \"{n} hours for {field} in the morning\"", { n: 3, field: { fd: myFields()[0].id } })}</p></div>
          <div class="fgroup"><span class="flabel" id="lblField">${t("Which field?")}</span><div class="opts" role="radiogroup" aria-labelledby="lblField">${myFields().map(x => `<label class="opt"><input type="radio" name="field" value="${x.id}" ${x.id === req.fieldId ? "checked" : ""}/><span>${esc(fname(x))}<small>${t("{n} acres", { n: x.acres })} · ${esc(tn(x.crop))}</small></span></label>`).join("")}</div></div>
          <div class="fgroup"><span class="flabel" id="lblHours">${t("How many hours?")}</span>
            <div class="stepper" role="group" aria-labelledby="lblHours"><button type="button" data-act="hrs" data-d="-0.5" aria-label="${t("Half an hour less")}">${icon("minus")}</button><output id="hrsOut" aria-live="polite">${req.hours.toFixed(1)}<small> ${t("h")}</small></output><button type="button" data-act="hrs" data-d="0.5" aria-label="${t("Half an hour more")}">${icon("plus")}</button></div>
            <div class="sharebar ${over ? "is-over" : ""}" aria-hidden="true"><span style="width:${Math.min(100, req.hours / share * 100)}%"></span></div>
            <p class="fhint" id="shareHint">${shareHint(f, share, over)}</p></div>
          <div class="fgroup"><span class="flabel" id="lblSlot">${t("Preferred time")}</span><div class="opts" role="radiogroup" aria-labelledby="lblSlot">${SLOTS.map(([v, l, h]) => `<label class="opt"><input type="radio" name="slot" value="${v}" ${req.slot === v ? "checked" : ""}/><span>${t(l)}<small>${t(h)}</small></span></label>`).join("")}</div><p class="fhint">${t("A preference only. The rules decide the final order.")}</p></div>
          <div class="fgroup"><label for="reqNote">${t("Note for neighbours (optional)")}</label><textarea id="reqNote" maxlength="160" placeholder="${t("e.g. Cotton is flowering, needs water this week")}">${esc(req.note)}</textarea></div>
          <button class="btn btn--leaf btn--lg btn--block" type="submit"><span>${t("Send request")}</span><span class="btn__dot">${icon("arrow", "ic ic--sm")}</span></button>
        </form>
        <aside class="grid">
          <section class="tile tile--cream"><div class="tile__head"><span class="tile__kicker">${t("How it's decided")}</span></div><ol class="steps-v"><li><span class="n">1</span><span><b>${t("Credit first")}</b>${t("Farmers owed time from power cuts go first.")}</span></li><li><span class="n">2</span><span><b>${t("Longest wait next")}</b>${t("Then whoever waited longest since their last turn.")}</span></li><li><span class="n">3</span><span><b>${t("Then acreage")}</b>${t("Bigger fields break ties.")}</span></li></ol></section>
          <section class="tile"><div class="tile__head"><span class="tile__kicker">${t("My requests")}</span></div><ul class="reqlist">${mine}</ul></section>
        </aside>
      </div>`;
  }
  function updateReqUI() {
    const f = field(req.fieldId), share = shareHours(f.acres), over = req.hours > share;
    $("#hrsOut").innerHTML = `${req.hours.toFixed(1)}<small> ${t("h")}</small>`;
    const bar = $(".sharebar"); bar.classList.toggle("is-over", over); $("span", bar).style.width = `${Math.min(100, req.hours / share * 100)}%`;
    $("#shareHint").innerHTML = shareHint(f, share, over);
  }

  /* ---------- OUTAGE ---------- */
  function viewOutage() {
    const o = activeOutage(), run = runningTurn();
    const stLabel = { confirmed: "Confirmed", rejected: "Dropped", pending: "Needs confirming" };
    const recent = S.outages.filter(x => x.end).sort((a, b) => b.start - a.start).slice(0, 5).map(x => { const y = x.turnId && turnById(x.turnId); return `<li><span><b>${fmtDay(x.start)} ${fmtTime(x.start)}–${fmtTime(x.end)}</b>${y ? ` · ${E("{name}'s turn", { name: { f: y.farmerId } })}` : ""}${x.live ? ` · ${t("schedule moved {m}", { m: fmtMin(x.durMin || 0) })}` : ""}</span><span class="chip ${x.status === "confirmed" ? "chip--leaf" : x.status === "rejected" ? "chip--wait" : "chip--gold"}" ${x.status === "pending" ? 'style="color:#9A6A12"' : ""}>${t(stLabel[x.status])}</span></li>`; }).join("");
    let main;
    if (o) {
      const x = o.turnId && turnById(o.turnId);
      main = `<section class="tile bigcut"><span class="tile__kicker" style="color:var(--clay-500)">${t("Power cut in progress")}</span><div class="bigcut__timer" data-el="${o.start}">${fmtClock(now() - o.start)}</div><p class="muted">${t("Since {time}", { time: fmtTime(o.start) })}${x ? ` · ${x.farmerId === "me" ? t("your turn is paused") : E("{name}'s turn is paused", { name: { f: x.farmerId } })}` : ""}</p>
        ${x ? `<p class="livenote" style="margin:4px 0 0">${icon("clock")}<span>${t("{n} later turns are moving forward with the clock.", { n: o.moved })} <a class="link" href="#/schedule">${t("Watch the schedule")}</a></span></p>` : ""}
        <button class="bigcut__btn bigcut__btn--back" data-act="power-back">${icon("check")}${t("Power is back")}</button>
        <div class="prop__btns" style="justify-content:center">${o.status !== "confirmed" ? `<button class="btn btn--line" data-act="demo-confirm">${icon("users")}${t("Demo: a neighbour confirms")}</button>` : ""}${x ? `<button class="btn btn--line" data-act="skip15">${icon("clock")}${t("Demo: +15 min")}</button>` : ""}</div></section>`;
    } else {
      main = `<section class="tile bigcut"><span class="tile__kicker" style="color:var(--clay-500)">${t("Is the power off?")}</span><p class="muted" style="max-width:42ch">${run ? (run.farmerId === "me" ? T("Your turn is running now ({field}). It will pause, and every later turn moves later by the same time.", { field: { fd: run.fieldId } }) : T("{name}'s turn is running now ({field}). It will pause, and every later turn moves later by the same time.", { name: { f: run.farmerId }, field: { fd: run.fieldId } })) : t("No turn is running right now, so nothing moves. You can still report it for the log.")}</p>
        <button class="bigcut__btn" data-act="report">${icon("zap")}${t("Power is off")}</button><p class="muted" style="font-size:13px">${t("The time is filled in automatically.")}</p></section>`;
    }
    const n = o ? o.confirms.length : 0;
    const step = (done, i, title, sub) => `<li><span class="n ${done ? "is-done" : ""}">${done ? icon("check", "ic ic--sm") : i}</span><span><b>${title}</b>${sub}</span></li>`;
    return `${backlink("#/home", t("Home"))}
      ${phead(t("Power cut"), o ? t("The schedule is <em>paused</em>") : t("Report a <em>power cut</em>"), "")}
      <div class="formgrid">${main}
        <aside class="grid">
          <section class="tile"><div class="tile__head"><span class="tile__kicker">${t("What happens")}</span></div><ol class="steps-v">
            ${step(!!o, 1, t("You report it"), t("The start time is saved."))}
            ${step(!!o, 2, t("The schedule pauses"), t("The running turn stops counting, and every later turn moves later minute by minute."))}
            ${step(n >= 2, 3, t("A neighbour confirms"), o ? t("{a} of {b} confirmations", { a: n, b: 2 }) : t("Needed so reports can be trusted."))}
            ${step(false, 4, t("Power comes back"), t("The turn continues. Time pushed past the cycle end becomes credit for the next cycle."))}</ol></section>
          <section class="tile"><div class="tile__head"><span class="tile__kicker">${t("Recent power cuts")}</span></div>${recent ? `<ul class="reqlist">${recent}</ul>` : `<p class="muted">${t("None this cycle.")}</p>`}</section>
        </aside></div>`;
  }

  /* ---------- HISTORY ---------- */
  let histTab = "me";
  function viewHistory() {
    const st = cycleStats(), m = me();
    const cycles = S.past.concat([{ no: S.cycle.no, allotted: st.allotted, used: st.used, lost: st.lost, current: true }]);
    const max = Math.max(...cycles.map(c => c.allotted), 1);
    const chart = cycles.map(c => `<div class="hbar ${c.current ? "is-now" : ""}" role="img" aria-label="${esc(t("Cycle {n}: {a} allotted, {b} used, {c} lost", { n: c.no, a: fmtH(c.allotted), b: fmtH(c.used), c: fmtH(c.lost) }))}">
        <div class="hbar__cols"><span class="hbar__a" style="height:${c.allotted / max * 100}%"></span><span class="hbar__u" style="height:${c.used / max * 100}%"></span><span class="hbar__l" style="height:${Math.max(c.lost ? 3 : 0, c.lost / max * 100)}%"></span></div>
        <b>${t("Cycle {n}", { n: c.no })}</b><small>${c.current ? t("now") : `${num1(c.used)}/${num1(c.allotted)}`}</small></div>`).join("");
    const myRows = myTurns().filter(x => statusOf(x) !== "upcoming").sort((a, b) => b.start - a.start).map(x => { const u = turnUse(x); return `<tr><td>${fmtDay(x.start)}<br><small class="muted">${fmtTime(x.start)}</small></td><td>${esc(fieldName(x.fieldId))}</td><td>${fmtH(u.allot)}</td><td>${fmtH(u.used)}</td><td>${u.lost > 0.01 ? fmtH(u.lost) : "–"}</td><td>${turnTags(x)}</td></tr>`; }).join("");
    const ledger = S.ledger.filter(l => l.fid === "me").map(l => `<li><span><b class="${l.h >= 0 ? "pos" : "neg"}">${l.h >= 0 ? "+" : "−"}${fmtH(Math.abs(l.h))}</b> · ${E(l.key, l.vars)}</span><span class="muted" style="white-space:nowrap">${fmtDay(l.time)}</span></li>`).join("");
    const village = S.farmers.map(f => { const s = cycleStats(f.id); return `<tr class="${f.me ? "is-me" : ""}"><td><b>${esc(fullName(f.id))}</b>${f.me ? ` ${t("(you)")}` : ""}</td><td>${fmtH(s.allotted)}</td><td>${fmtH(s.used)}</td><td>${s.lost > 0.01 ? fmtH(s.lost) : "–"}</td><td>${f.credit > 0.04 ? fmtH(f.credit) : "–"}</td></tr>`; }).join("");
    return `${backlink("#/me", t("Me"))}
      ${phead(t("History"), t("Allotted and <em>used</em> hours"), t("Every hour is recorded: what was allotted, what was used, and what power cuts took away."))}
      <div class="segs" role="tablist" aria-label="${t("History")}"><button role="tab" aria-selected="${histTab === "me"}" data-act="htab" data-t="me">${t("My water")}</button><button role="tab" aria-selected="${histTab === "village"}" data-act="htab" data-t="village">${t("Whole village")}</button></div>
      ${histTab === "me" ? `
      <div class="grid grid--home">
        <section class="tile span-3"><span class="tile__kicker">${t("Allotted")}</span><div class="stat__num">${num1(st.allotted)}<small> ${t("h")}</small></div><p class="stat__text">${t("This cycle")}</p></section>
        <section class="tile span-3"><span class="tile__kicker">${t("Used")}</span><div class="stat__num">${num1(st.used)}<small> ${t("h")}</small></div><p class="stat__text">${t("So far")}</p></section>
        <section class="tile span-3"><span class="tile__kicker">${t("Lost to power cuts")}</span><div class="stat__num" style="color:var(--clay-500)">${num1(st.lost)}<small> ${t("h")}</small></div><p class="stat__text">${st.paused > 0.01 ? t("Plus {h} paused and given back", { h: fmtH(st.paused) }) : t("Becomes credit")}</p></section>
        <section class="tile span-3"><span class="tile__kicker">${t("Credit owed")}</span><div class="stat__num stat__num--gold">${num1(m.credit)}<small> ${t("h")}</small></div><p class="stat__text">${t("Goes first next cycle")}</p></section>
        <section class="tile span-7"><div class="tile__head"><h2 class="tile__title">${t("Last four cycles")}</h2></div>
          <div class="hchart">${chart}</div>
          <div class="legend"><span><i class="sw" style="background:#E2D7BC"></i>${t("Allotted")}</span><span><i class="sw sw--used"></i>${t("Used")}</span><span><i class="sw sw--cut"></i>${t("Lost")}</span></div></section>
        <section class="tile span-5"><div class="tile__head"><h2 class="tile__title">${t("Credit ledger")}</h2>${icon("history")}</div><ul class="reqlist">${ledger || `<li>${t("No credit yet.")}</li>`}</ul></section>
        <section class="tile span-12"><div class="tile__head"><h2 class="tile__title">${t("My turns this cycle")}</h2></div>
          <div class="tablewrap"><table class="dtable"><thead><tr><th>${t("Day")}</th><th>${t("Field")}</th><th>${t("Allotted")}</th><th>${t("Used")}</th><th>${t("Lost")}</th><th>${t("Status")}</th></tr></thead><tbody>${myRows || `<tr><td colspan="6">${t("No turns yet this cycle.")}</td></tr>`}</tbody></table></div></section>
      </div>` : `
      <section class="tile"><div class="tile__head"><h2 class="tile__title">${t("Cycle {n} · every farmer", { n: S.cycle.no })}</h2>${icon("shield")}</div>
        <p class="muted" style="margin-bottom:12px">${t("Anyone in the village can check these numbers. Nothing is hidden.")}</p>
        <div class="tablewrap"><table class="dtable"><thead><tr><th>${t("Farmer")}</th><th>${t("Allotted")}</th><th>${t("Used")}</th><th>${t("Lost")}</th><th>${t("Credit owed")}</th></tr></thead><tbody>${village}</tbody></table></div></section>`}`;
  }

  /* ---------- FIELDS ---------- */
  let nf = null, nfErr = "";
  function viewFields() {
    if (!nf) nf = { name: "", acres: 1.0, crop: "Chilli" };
    const pos = placeNewField();
    const preview = { id: "preview", farmerId: "me", name: nf.name.trim(), acres: nf.acres, crop: nf.crop, row: pos.row, col: pos.col, status: "pending" };
    const cards = myFields(true).map(f => {
      const p = S.proposals.find(x => x.type === "field" && x.fieldId === f.id && !x.result);
      const nextT = S.turns.filter(x => x.fieldId === f.id && x.end > now() && !x.skipped).sort((a, b) => a.start - b.start)[0];
      return `<article class="tile fcard ${f.status === "pending" ? "is-pending" : ""}"><div class="fcard__top"><span class="action__ic ic-leaf">${icon("sprout")}</span><div><h3 class="prop__title">${esc(fname(f))}</h3><p class="muted">${t("{n} acres", { n: f.acres })} · ${esc(tn(f.crop))}</p></div>${f.status === "pending" ? chip("chip--gold", "clock", t("Needs approval")) : chip("chip--leaf", "check", t("Active"))}</div>
        <ul class="kv"><li><span class="kv__label">${t("Fair share per turn")}</span><span>${fmtH(shareHours(f.acres))}</span></li>
        <li><span class="kv__label">${f.status === "pending" ? t("Approvals") : t("Next turn")}</span><span>${f.status === "pending" ? t("{a} of {b} approvals", { a: p ? p.yes.length : 0, b: 2 }) : nextT ? tt(nextT, "ds") : t("None this cycle")}</span></li></ul>
        <div class="prop__btns">${f.status === "pending" && p ? `<button class="btn btn--dark btn--sm" data-act="demo-field" data-id="${p.id}">${icon("users")}${t("Demo: 2 neighbours approve")}</button><button class="btn btn--line btn--sm" data-act="cancel-field" data-id="${f.id}">${t("Cancel")}</button>` : `<a class="btn btn--line btn--sm" href="#/map" data-act="locate-field" data-id="${f.id}">${icon("map")}${t("See on map")}</a>`}</div></article>`;
    }).join("");
    return `${backlink("#/me", t("Me"))}
      ${phead(t("My fields"), t("Fields and <em>acreage</em>"), t("Your fair share depends on acreage. A new field needs two neighbours to approve it, then it joins the rotation."))}
      <div class="fcards">${cards}</div>
      <div class="formgrid" style="margin-top:22px" id="add">
        <form class="tile" id="fieldForm" novalidate>
          <h2 class="tile__title" style="margin-bottom:14px">${t("Add a field")}</h2>
          <div class="fgroup"><label for="nfName">${t("Field name")}</label><input id="nfName" class="input" maxlength="30" autocomplete="off" placeholder="${t("e.g. River-side plot")}" value="${esc(nf.name)}" aria-describedby="nfErr" ${nfErr ? 'aria-invalid="true"' : ""}/><p class="ferr" id="nfErr">${nfErr ? t(nfErr) : ""}</p></div>
          <div class="fgroup"><span class="flabel" id="lblAc">${t("Size in acres")}</span>
            <div class="stepper" role="group" aria-labelledby="lblAc"><button type="button" data-act="ac" data-d="-0.5" aria-label="${t("Half an acre less")}">${icon("minus")}</button><output id="acOut" aria-live="polite">${nf.acres.toFixed(1)}<small> ${t("ac")}</small></output><button type="button" data-act="ac" data-d="0.5" aria-label="${t("Half an acre more")}">${icon("plus")}</button></div>
            <p class="fhint" id="acHint">${t("Fair share: {h} per turn ({n} h per acre).", { h: `<b>${fmtH(shareHours(nf.acres))}</b>`, n: S.rules.perAcre })}</p></div>
          <div class="fgroup"><span class="flabel" id="lblCrop">${t("Crop")}</span><div class="chipgroup chipgroup--wrap" role="radiogroup" aria-labelledby="lblCrop">${CROPS.map(c => `<button type="button" role="radio" aria-checked="${nf.crop === c}" aria-pressed="${nf.crop === c}" data-act="crop" data-v="${c}">${esc(tn(c))}</button>`).join("")}</div></div>
          <button class="btn btn--leaf btn--lg btn--block" type="submit"><span>${t("Send to neighbours for approval")}</span><span class="btn__dot">${icon("arrow", "ic ic--sm")}</span></button>
        </form>
        <aside class="grid">
          <section class="tile"><div class="tile__head"><span class="tile__kicker">${t("Where it goes on the map")}</span></div><div class="map mini-map" id="fieldPreview">${mapSVG(now(), { preview })}</div><p class="muted" style="font-size:13px;margin-top:10px">${t("The new plot is shown with a dashed outline until it is approved.")}</p></section>
          <section class="tile tile--cream"><div class="tile__head"><span class="tile__kicker">${t("What happens next")}</span></div><ol class="steps-v"><li><span class="n">1</span><span><b>${t("Neighbours approve")}</b>${t("Two members confirm the field and its size.")}</span></li><li><span class="n">2</span><span><b>${t("It joins the rotation")}</b>${t("Upcoming turns are laid out again with the new field.")}</span></li><li><span class="n">3</span><span><b>${t("You get a time")}</b>${t("You'll see its first turn on the schedule and the map.")}</span></li></ol></section>
        </aside>
      </div>`;
  }
  const refreshFieldPreview = () => {
    const pos = placeNewField();
    const pv = $("#fieldPreview"); if (pv) pv.innerHTML = mapSVG(now(), { preview: { id: "preview", farmerId: "me", name: nf.name.trim(), acres: nf.acres, crop: nf.crop, row: pos.row, col: pos.col, status: "pending" } });
    const o = $("#acOut"); if (o) o.innerHTML = `${nf.acres.toFixed(1)}<small> ${t("ac")}</small>`;
    const h = $("#acHint"); if (h) h.innerHTML = t("Fair share: {h} per turn ({n} h per acre).", { h: `<b>${fmtH(shareHours(nf.acres))}</b>`, n: S.rules.perAcre });
  };

  /* ---------- SWAPS ---------- */
  let swapMine = null, swapTheirs = null;
  function viewSwaps() {
    const incoming = S.proposals.filter(p => p.type === "swap" && !p.result && p.to === "me" && p.from !== "me");
    const outgoing = S.proposals.filter(p => p.type === "swap" && !p.result && p.from === "me");
    const past = S.proposals.filter(p => p.type === "swap" && p.result).sort((a, b) => b.decidedAt - a.decidedAt);
    const busy = new Set(S.proposals.filter(p => p.type === "swap" && !p.result).flatMap(p => [p.myTurn, p.theirTurn]));
    const mineUp = myTurns().filter(x => statusOf(x) === "upcoming" && !busy.has(x.id)).sort((a, b) => a.start - b.start);
    if (swapMine && !mineUp.some(x => x.id === swapMine)) swapMine = null;
    const sel = swapMine && turnById(swapMine);
    const cands = sel ? S.turns.filter(x => x.farmerId !== "me" && statusOf(x) === "upcoming" && !busy.has(x.id) && Math.abs(durH(x) - durH(sel)) < 0.01 && Math.abs(x.start - sel.start) < 3 * DAY).sort((a, b) => a.start - b.start) : [];
    if (swapTheirs && !cands.some(x => x.id === swapTheirs)) swapTheirs = null;
    const turnOpt = (x, name, chk) => `<label class="opt opt--row"><input type="radio" name="${name}" value="${x.id}" ${chk ? "checked" : ""}/><span><b>${fmtDay(x.start)} · ${fmtTime(x.start)}–${fmtTime(x.end)}</b><small>${esc(name === "swapMine" ? fieldName(x.fieldId) : `${fullName(x.farmerId)} · ${fieldName(x.fieldId)}`)} · ${fmtH(durH(x))}</small></span></label>`;
    return `${backlink("#/me", t("Me"))}
      ${phead(t("Swaps"), t("Trade a turn with a <em>neighbour</em>"), t("Both farmers must agree. Only turns of the same length can be swapped, so nobody else's time moves."))}
      ${incoming.length ? `<h2 class="tile__title" style="margin:6px 0 12px">${t("Asked of you")}</h2><div class="props">${incoming.map(p => propCard(p)).join("")}</div>` : ""}
      ${outgoing.length ? `<h2 class="tile__title" style="margin:18px 0 12px">${t("Your requests")}</h2><div class="props">${outgoing.map(p => propCard(p)).join("")}</div>` : ""}
      <form class="tile" id="swapForm" style="margin-top:18px">
        <h2 class="tile__title">${t("Ask for a swap")}</h2>
        <div class="swapcols">
          <div class="fgroup"><span class="flabel">${t("1. Your turn")}</span>${mineUp.length ? `<div class="opts opts--col">${mineUp.map(x => turnOpt(x, "swapMine", x.id === swapMine)).join("")}</div>` : `<p class="muted">${t("You have no upcoming turns that can be swapped.")}</p>`}</div>
          <div class="fgroup"><span class="flabel">${t("2. Their turn")}</span>${!sel ? `<p class="muted">${t("Choose one of your turns first.")}</p>` : cands.length ? `<div class="opts opts--col">${cands.map(x => turnOpt(x, "swapTheirs", x.id === swapTheirs)).join("")}</div>` : `<p class="muted">${t("No turn of the same length in the next three days.")}</p>`}</div>
        </div>
        <button class="btn btn--leaf btn--lg" type="submit" ${swapMine && swapTheirs ? "" : "disabled"}><span>${swapTheirs ? E("Send to {name}", { name: { f: turnById(swapTheirs).farmerId } }) : t("Send request")}</span><span class="btn__dot">${icon("arrow", "ic ic--sm")}</span></button>
      </form>
      ${past.length ? `<section class="tile" style="margin-top:18px"><div class="tile__head"><h2 class="tile__title">${t("Past swaps")}</h2></div><ul class="reqlist">${past.map(p => `<li><span>${E(p.from === "me" ? "You and {name}" : "{name} and you", { name: { f: p.from === "me" ? p.to : p.from } })}</span><span class="chip ${p.result === "passed" ? "chip--leaf" : "chip--wait"}">${t(p.result === "passed" ? "Swap accepted" : p.result === "expired" ? "Expired" : "Declined")}</span></li>`).join("")}</ul></section>` : ""}`;
  }

  /* ---------- VILLAGE ---------- */
  function viewVillage() {
    const totalAc = S.fields.filter(f => f.status === "active").reduce((a, f) => a + f.acres, 0);
    const pendM = S.proposals.filter(p => p.type === "member" && !p.result);
    const members = S.farmers.map(f => { const fs = S.fields.filter(x => x.farmerId === f.id && x.status === "active"); const ac = fs.reduce((a, x) => a + x.acres, 0); return `<li class="member"><span class="avatar avatar--sm">${esc(fullName(f.id).split(/\s+/).map(w => w[0]).slice(0, 2).join("").toUpperCase())}</span><span><b>${esc(fullName(f.id))}</b>${f.me ? ` ${t("(you)")}` : ""}<small>${fs.length ? fs.map(x => esc(fname(x))).join(", ") : t("No fields yet")}${ac ? ` · ${t("{n} acres", { n: num1(ac) })}` : ""}</small></span>${f.credit > 0.04 ? chip("chip--gold", "history", t("+{h} credit", { h: fmtH(f.credit) })) : ""}</li>`; }).join("") + pendM.map(p => `<li class="member is-pending"><span class="avatar avatar--sm">${esc(tn(p.name).split(/\s+/).map(w => w[0]).slice(0, 2).join(""))}</span><span><b>${esc(tn(p.name))}</b><small>${t("Waiting for approval")}</small></span><a class="btn btn--line btn--sm" href="#/community">${t("Vote")}</a></li>`).join("");
    const rules = [
      ["Fair share by land", T("Each turn gets {h} of pump time per acre.", { h: { h: S.rules.perAcre } })],
      ["Live power cuts pause the schedule", t("The running turn pauses and every later turn moves later. Nobody loses their slot.")],
      ["Lost time comes back", t("Time pushed past the cycle end, or cut and reported later, becomes credit and goes first next cycle.")],
      ["Rain is not a loss", t("Turns skipped by a rain vote are not counted as missed.")],
      ["Be on time", t("If a turn isn't started within {n} minutes, the next farmer may begin.", { n: S.rules.lateMin })],
      ["Majority decides", t("Votes close after {n} hours and need at least three votes. New members and fields need two approvals.", { n: S.rules.voteHours })]
    ];
    const ROM = ["I", "II", "III", "IV", "V", "VI"];
    return `${backlink("#/me", t("Me"))}
      ${phead(t("Village"), esc(tn(S.village.name)), t("{a} members · {b} fields · {c} acres on one shared pump", { a: S.farmers.length, b: S.fields.filter(f => f.status === "active").length, c: num1(totalAc) }), `<button class="btn btn--dark" data-act="invite">${icon("share")}${t("Invite a farmer")}</button>`)}
      <div class="grid grid--home">
        <section class="tile tile--dark span-5 invite"><span class="tile__kicker">${t("Village code")}</span><p class="invite__code">${esc(S.village.code)}</p><p class="muted">${t("New farmers sign up with this code. Two members then approve them.")}</p><div class="running__actions" style="margin-top:16px"><button class="btn btn--leaf" data-act="invite">${icon("share")}<span>${t("Share code")}</span></button><button class="btn btn--line-dark" data-act="copy-code">${t("Copy")}</button></div></section>
        <section class="tile span-7"><div class="tile__head"><h2 class="tile__title">${t("The shared pump")}</h2>${icon("droplet")}</div><ul class="kv">
          <li><span class="kv__label">${t("Pump")}</span><span>${t("7.5 HP borewell")}</span></li>
          <li><span class="kv__label">${t("Cycle length")}</span><span>${t("7 days, starts {day}", { day: fmtWeekday(S.cycle.start) })}</span></li>
          <li><span class="kv__label">${t("Pump hours this cycle")}</span><span>${fmtH(S.turns.filter(x => !x.skipped).reduce((a, x) => a + waterH(x), 0))}</span></li>
          <li><span class="kv__label">${t("Admin")}</span><span>${t("None. The rules and members decide.")}</span></li></ul></section>
        <section class="tile span-6"><div class="tile__head"><h2 class="tile__title">${t("Members")}</h2>${chip("chip--leaf", "", String(S.farmers.length))}</div><ul class="members">${members}</ul></section>
        <section class="tile span-6"><div class="tile__head"><h2 class="tile__title">${t("Village rules")}</h2>${icon("shield")}</div><ol class="rules-v">${rules.map(([h, d], i) => `<li><span class="rules-v__n">${ROM[i]}</span><span><b>${t(h)}</b>${d}</span></li>`).join("")}</ol>
          <button class="btn btn--line btn--block" style="margin-top:12px" data-act="rule-sheet">${icon("shield")}${t("Suggest a rule change")}</button></section>
      </div>`;
  }
  function ruleSheet() {
    const opts = [1.0, 1.5, 2.0].filter(v => v !== S.rules.perAcre);
    openSheet(`<p class="tile__kicker" style="margin-bottom:6px">${t("Village rules")}</p><h2 id="sheetTitle">${t("Suggest a rule change")}</h2><p class="muted" style="margin:6px 0 16px">${T("Now each turn gets {h} per acre. A change needs a majority vote.", { h: { h: S.rules.perAcre } })}</p>
      <div class="prop__btns">${opts.map(v => `<button class="btn btn--line" data-act="rule-propose" data-v="${v}">${T("{h} per acre", { h: { h: v } })}</button>`).join("")}</div>`);
  }

  /* ---------- WEATHER ---------- */
  function viewWeather() {
    const cards = S.weather.map(w => {
      const day = S.weatherBase + w.d * DAY;
      const ts = S.turns.filter(x => startOfDay(x.start) === day);
      const p = S.proposals.filter(x => x.type === "weather" && x.day === day).sort((a, b) => b.createdAt - a.createdAt)[0];
      let action = "";
      if (S.skipDays.includes(day) || (p && p.result === "passed")) action = chip("chip--water", "rain", t("Turns skipped"));
      else if (p && !p.result) action = `<a class="btn btn--line btn--sm" href="#/community">${t("Vote open: {a} yes", { a: p.yes.length })}</a>`;
      else if (w.rain >= 50 && ts.some(x => statusOf(x) === "upcoming")) action = `<button class="btn btn--dark btn--sm" data-act="propose-rain" data-d="${day}">${icon("rain")}${t("Propose skipping")}</button>`;
      return `<article class="tile wxcard ${w.rain >= 50 ? "is-rain" : ""}"><div class="wxcard__top"><span><b>${w.d === 0 ? t("Today") : fmtWeekday(day)}</b><small>${fmtDate(day, { day: "numeric", month: "short" })}</small></span>${icon(w.icon, "ic wxcard__ic")}</div>
        <p class="wxcard__temp">${w.hi}°<small> / ${w.lo}°</small></p><p class="wxcard__label">${t(w.label)}</p>
        <div class="wxcard__rain"><span style="width:${w.rain}%"></span></div><p class="muted" style="font-size:13px">${t("{p}% rain", { p: w.rain })} · ${t("wind {n} km/h", { n: w.wind })}</p>
        <p class="wxcard__turns">${t("{n} turns that day", { n: ts.length })}${ts.some(x => x.farmerId === "me") ? ` · ${t("1 is yours")}` : ""}</p>${action}</article>`;
    }).join("");
    const open = S.proposals.filter(p => p.type === "weather" && !p.result);
    return `${backlink("#/me", t("Me"))}
      ${phead(t("Weather"), t("Rain and <em>rescheduling</em>"), t("When heavy rain is likely, the farmers with turns that day vote on skipping them. A skipped turn is never counted as missed."))}
      <p class="muted" style="margin:-6px 0 14px;font-size:13px">${icon("info", "ic ic--sm")} ${t("Demo forecast. A real village would use the IMD district forecast.")}</p>
      <div class="wxcards">${cards}</div>
      ${open.length ? `<h2 class="tile__title" style="margin:22px 0 12px">${t("Rain votes")}</h2><div class="props">${open.map(p => propCard(p)).join("")}</div>` : ""}`;
  }

  /* ---------- ME ---------- */
  function viewMe() {
    const m = me(), meta = LANGS.find(l => l.code === lang) || LANGS[0];
    const chips = (key, opts) => `<span class="chipgroup">${opts.map(([v, l]) => `<button type="button" aria-pressed="${S.settings[key] === v}" data-act="set" data-k="${key}" data-v="${v}">${l}</button>`).join("")}</span>`;
    const left = S.turns.filter(x => !x.skipped && statusOf(x) === "upcoming").length;
    const myUp = myNext();
    const hasVoice = !!findVoice(vLang());
    return `
      ${phead(t("Profile and settings"), t("Me"), "")}
      <div class="grid grid--home">
        <section class="tile span-12"><div class="profile"><span class="avatar">${esc(m.name.split(/\s+/).map(w => w[0]).slice(0, 2).join("").toUpperCase())}</span><div><h2>${esc(m.name)}</h2><p class="muted">+91 ${esc((session.phone || "98765 43210").replace(/^(\d{5})(\d{5})$/, "$1 $2"))} · ${t("Member of {v} ({code})", { v: esc(tn(S.village.name)), code: esc(S.village.code) })}</p></div></div></section>
        <nav class="span-12 more" aria-label="${t("More")}">${MORE.map(([r, ic, l]) => `<a class="more__item" href="#/${r}"><span class="action__ic ic-leaf">${icon(ic)}</span><b>${t(l)}</b></a>`).join("")}</nav>
        <section class="tile span-6"><div class="tile__head"><h2 class="tile__title">${t("My fields")}</h2><span class="chip chip--leaf">${t("{n} acres", { n: num1(myFields().reduce((a, f) => a + f.acres, 0)) })}</span></div>
          ${myFields(true).map(f => `<div class="fieldrow"><span class="action__ic ic-leaf">${icon("sprout")}</span><span><b>${esc(fname(f))}</b><br><span class="muted" style="font-size:13.5px">${t("{n} acres", { n: f.acres })} · ${esc(tn(f.crop))} · ${f.status === "pending" ? t("needs approval") : t("fair share {h}", { h: fmtH(shareHours(f.acres)) })}</span></span><a class="tile__link" href="#/map" data-act="locate-field" data-id="${f.id}">${t("Map")}${icon("chev-r", "ic ic--sm")}</a></div>`).join("")}
          <a class="btn btn--line btn--block" style="margin-top:12px" href="#/fields">${icon("plus")}${t("Add a field")}</a></section>
        <section class="tile span-6"><div class="tile__head"><h2 class="tile__title">${t("Reminders")}</h2>${icon("bell")}</div>
          <ul class="kv">
            <li><span class="kv__label">${t("When")}<small>${t("Before each of your turns")}</small></span>${chips("reminder", [["60", t("1 hour")], ["30", t("30 min")]])}</li>
            <li><span class="kv__label">${t("How")}</span>${chips("channel", [["sms", t("SMS")], ["app", t("App")]])}</li>
            <li><span class="kv__label">${t("Next reminder")}</span><span>${myUp && statusOf(myUp) === "upcoming" ? `${fmtDay(myUp.start - Number(S.settings.reminder) * MIN)}, ${fmtTime(myUp.start - Number(S.settings.reminder) * MIN)}` : t("None")}</span></li>
          </ul></section>
        <section class="tile span-6"><div class="tile__head"><h2 class="tile__title">${t("Language and voice")}</h2>${icon("globe")}</div>
          <ul class="kv">
            <li><span class="kv__label">${t("Language")}<small>${t("Change it from the globe button at the top")}</small></span><span><b>${meta.native}</b> · ${meta.en}</span></li>
            <li><span class="kv__label">${t("Voice input")}<small>${SRC ? t("This browser can listen") : t("This browser can't listen. Phrases still work.")}</small></span><label class="toggle"><input type="checkbox" data-act="voice-toggle" ${S.settings.voice ? "checked" : ""} aria-label="${t("Voice input")}"/></label></li>
            <li><span class="kv__label">${t("Read replies aloud")}<small>${hasVoice ? t("A voice for this language is installed") : t("No voice for this language here, so it reads in English")}</small></span><label class="toggle"><input type="checkbox" data-act="speak-toggle" ${S.settings.speak ? "checked" : ""} aria-label="${t("Read replies aloud")}"/></label></li>
          </ul>
          <div class="prop__btns" style="margin-top:12px"><button class="btn btn--dark btn--sm" data-act="voice">${icon("mic")}${t("Try voice")}</button><button class="btn btn--line btn--sm" data-act="speak-turn">${icon("volume")}${t("Read my next turn")}</button></div></section>
        <section class="tile span-6"><div class="tile__head"><h2 class="tile__title">${t("Offline and sync")}</h2>${icon("wifi")}</div>
          <ul class="kv"><li><span class="kv__label">${t("Saved on this phone")}<small>${t("Schedule, map and your reports work without internet")}</small></span><span class="chip chip--leaf">${icon("check")}${t("Ready")}</span></li>
            <li><span class="kv__label">${t("Last synced")}</span><span>${ago(S.lastSync)}</span></li></ul>
          <button class="btn btn--line btn--block" style="margin-top:12px" data-act="sync">${icon("refresh")}${t("Sync now")}</button></section>
        <section class="tile span-12 demo"><div class="tile__head"><h2 class="tile__title">${t("Demo tools")}</h2><span class="chip chip--sand">${t("Only in this demo")}</span></div>
          <p class="muted" style="margin-bottom:14px">${t("Try the special states without waiting. {n} turns are still to come this cycle.", { n: left })}</p>
          <div class="phead__actions">
            ${S.clockOffset ? `<button class="btn btn--dark" data-act="real-time">${icon("clock")}${t("Back to real time")}</button>` : `<button class="btn btn--dark" data-act="jump-turn">${icon("clock")}${t("Jump to my next turn")}</button>`}
            ${S.approvals ? `<button class="btn btn--line" data-act="demo-approve">${icon("users")}${t("Simulate approval")}</button>` : ""}
            <button class="btn btn--line" data-act="reset">${icon("refresh")}${t("Reset demo data")}</button>
            <button class="btn btn--line" data-act="logout">${icon("logout")}${t("Log out")}</button>
          </div></section>
      </div>`;
  }

  /* =========================================================
     Router + render
     ========================================================= */
  const VIEWS = { home: viewHome, map: viewMap, schedule: viewSchedule, community: viewCommunity, me: viewMe, request: viewRequest, outage: viewOutage, history: viewHistory, fields: viewFields, swaps: viewSwaps, village: viewVillage, weather: viewWeather };
  const TITLES = { home: "Home", map: "Map", schedule: "Schedule", community: "Community", me: "Me", request: "Ask for water", outage: "Power cut", history: "History", fields: "My fields", swaps: "Swaps", village: "Village", weather: "Weather" };
  const view = $("#view");
  function render(enter = false) {
    renderNav(); renderChrome();
    const active = document.activeElement && document.activeElement.id;
    view.innerHTML = VIEWS[route]();
    if (active && view.contains(document.getElementById(active)) && active !== "view") document.getElementById(active).focus();
    if (enter && !reduceMotion) { view.classList.remove("is-entering"); void view.offsetWidth; view.classList.add("is-entering"); }
    document.title = `${t(TITLES[route])} · PumpTurn`;
  }
  function onRoute() {
    const r = (location.hash.match(/^#\/(\w+)/) || [])[1];
    const prev = route;
    route = VIEWS[r] ? r : "home";
    if (route === "request" && prev !== "request" && !keepReq) { req = null; reqDone = null; }
    keepReq = false;
    if (route === "map" && prev !== "map") mapT = null;
    if (route === "fields" && prev !== "fields") nfErr = "";
    if (!sheet.hidden && sheetKind !== "voice") closeSheet();
    render(true);
    if (prev !== route) { scrollTo({ top: 0, behavior: "instant" }); view.focus({ preventScroll: true }); }
  }
  addEventListener("hashchange", onRoute);

  /* ---------- actions (shared by the page and the sheet) ---------- */
  function onAct(a, e) {
    const act = a.dataset.act;
    if (act === "vote") return vote(a.dataset.id, a.dataset.v === "1");
    if (act === "power-back") return powerBack();
    if (act === "demo-confirm") return confirmOutageDemo();
    if (act === "report") return reportOutage();
    if (act === "skip15") { S.clockOffset += 15 * MIN; applyShift(); save(); render(); return toast(t("Demo clock moved 15 minutes. Every later turn moved with it."), 4200); }
    if (act === "field") return fieldSheet(a.dataset.id);
    if (act === "turn") return turnSheet(a.dataset.id);
    if (act === "locate") { const f = myFields()[0]; locateId = f.id; render(); setTimeout(() => { locateId = null; }, 3200); $(`[data-field="${f.id}"]`)?.scrollIntoView({ block: "center", behavior: "smooth" }); return; }
    if (act === "locate-field") { locateId = a.dataset.id; setTimeout(() => { locateId = null; }, 3500); return; }
    if (act === "live") { mapT = null; return render(); }
    if (act === "day") { schedDay = Number(a.dataset.d); return render(); }
    if (act === "ctab") { commTab = a.dataset.t; return render(); }
    if (act === "htab") { histTab = a.dataset.t; return render(); }
    if (act === "print") return window.print();
    if (act === "share" || act === "invite") {
      const text = act === "invite" ? T("Join {village} on PumpTurn with village code {code}.", { village: { s: S.village.name }, code: S.village.code }) : T("{village} pump schedule, Cycle {n}. Village code {code}.", { village: { s: S.village.name }, n: S.cycle.no, code: S.village.code });
      const url = act === "invite" ? new URL("../index.html#signup", location.href).href : location.href;
      if (navigator.share) navigator.share({ title: "PumpTurn", text, url }).catch(() => {});
      else navigator.clipboard?.writeText(`${text} ${url}`).then(() => toast(t("Link copied. Paste it in WhatsApp.")), () => toast(t("Couldn't copy the link.")));
      return;
    }
    if (act === "copy-code") { navigator.clipboard?.writeText(S.village.code).then(() => toast(t("Village code copied."))); return; }
    if (act === "hrs") { req.hours = Math.min(12, Math.max(0.5, req.hours + Number(a.dataset.d))); return updateReqUI(); }
    if (act === "ac") { nf.acres = Math.min(10, Math.max(0.5, nf.acres + Number(a.dataset.d))); return refreshFieldPreview(); }
    if (act === "crop") { nf.crop = a.dataset.v; $$('[data-act="crop"]').forEach(b => { const on = b.dataset.v === nf.crop; b.setAttribute("aria-checked", on); b.setAttribute("aria-pressed", on); }); return; }
    if (act === "cancel-field") {
      const f = field(a.dataset.id); if (!f) return;
      f.status = "removed";
      S.proposals.filter(p => p.type === "field" && p.fieldId === f.id && !p.result).forEach(p => { p.result = "failed"; p.decidedAt = now(); });
      save(); render(); return toast(t("Field request cancelled."));
    }
    if (act === "demo-field") { const p = S.proposals.find(x => x.id === a.dataset.id); if (p) { approveField(p); save(); render(); } return; }
    if (act === "demo-swap") {
      const p = S.proposals.find(x => x.id === a.dataset.id); if (!p) return;
      const mine = doSwap(p); save(); render();
      return toast(mine ? T("{name} accepted. Your turn is now {day} at {time}.", { name: { f: p.to }, day: { d: mine.start }, time: { tm: mine.start } }) : t("That turn has already passed."), 4500);
    }
    if (act === "demo-rain") {
      const p = S.proposals.find(x => x.id === a.dataset.id); if (!p) return;
      p.eligible.filter(id => id !== "me" && !p.yes.includes(id)).slice(0, 3).forEach(id => p.yes.push(id));
      if (p.yes.length >= 3 && p.yes.length > p.eligible.length / 2) { passWeather(p); toast(T("Vote passed. {day}'s turns are skipped and not counted as missed.", { day: { wd: p.day } }), 4500); }
      save(); return render();
    }
    if (act === "propose-rain") {
      const day = Number(a.dataset.d);
      const eligible = [...new Set(S.turns.filter(x => startOfDay(x.start) === day).map(x => x.farmerId))];
      S.proposals.push({ id: uid("p"), type: "weather", day, from: "me", createdAt: now(), deadline: now() + S.rules.voteHours * HOUR, yes: eligible.includes("me") ? ["me"] : [], no: [], eligible });
      addLog("me", "proposed skipping {day}'s turns for rain", { day: { wd: day } });
      save(); render(); return toast(T("Sent. Farmers with turns on {day} can now vote.", { day: { wd: day } }), 4200);
    }
    if (act === "rule-sheet") return ruleSheet();
    if (act === "rule-propose") {
      S.proposals.push({ id: uid("p"), type: "rule", from: "me", value: Number(a.dataset.v), old: S.rules.perAcre, createdAt: now(), deadline: now() + S.rules.voteHours * HOUR, yes: ["me"], no: [] });
      addLog("me", "suggested a rule change");
      save(); closeSheet(); render(); return toast(t("Your suggestion is in Community for everyone to vote on."), 4200);
    }
    if (act === "voice") return S.settings.voice ? openVoice() : toast(t("Voice input is off. Turn it on in Me."));
    if (act === "vlisten") return listen({ onText: txt => { const o = $("#vText"); if (o) o.innerHTML = `<b>“${esc(txt)}”</b>`; }, onFinal: voiceHandle, onState: voiceState });
    if (act === "vsample") { if (recog) recog.abort(); return simulate(a.dataset.text, txt => { const o = $("#vText"); if (o) o.innerHTML = `<b>“${esc(txt)}”</b>`; }, voiceHandle); }
    if (act === "speak-turn") { const [k, v] = turnSpeech(); return say(k, v, a); }
    if (act === "speak-day") {
      const ts = S.turns.filter(x => x.end > schedDay && x.start < schedDay + DAY && !x.skipped).sort((x, y) => x.start - y.start);
      if (!ts.length) return say("No turns this day", {}, a);
      const parts = ts.slice(0, 8).map(x => T("{time}, {name}", { time: { tm: x.start }, name: { f: x.farmerId } })).join(". ");
      const en = P.withLang("en", () => ts.slice(0, 8).map(x => T("{time}, {name}", { time: { tm: x.start }, name: { f: x.farmerId } })).join(". "));
      return say("{day}: {list}.", { day: { D: schedDay }, list: P.isFull() && findVoice(vLang()) ? parts : en }, a);
    }
    if (act === "req-again") { req = null; reqDone = null; return render(); }
    if (act === "set") { S.settings[a.dataset.k] = a.dataset.v; save(); render(); return toast(t("Saved.")); }
    if (act === "sync") { a.classList.add("is-loading"); setTimeout(() => { S.lastSync = Date.now(); save(); render(); toast(t("Everything is up to date.")); }, 900); return; }
    if (act === "swap-from") { swapMine = a.dataset.id; swapTheirs = null; closeSheet(); return; }
    if (act === "demo-approve") {
      S.approvals.count++;
      const who = ["f2", "f1"][S.approvals.count - 1];
      if (S.approvals.count >= S.approvals.needed) { S.approvals = null; S.approvalsDone = true; notify("users", "You're approved. Welcome to the village!"); toast(t("You're approved. Welcome to the village!")); }
      else toast(T("{name} approved you.", { name: { f: who || "f1" } }));
      save(); return render();
    }
    if (act === "jump-turn") {
      const n = myTurns().filter(x => !x.skipped && x.start > Date.now()).sort((x, y) => x.start - y.start)[0];
      if (!n) return toast(t("You have no more turns this cycle."));
      S.clockOffset = n.start + 5 * MIN - Date.now(); save(); location.hash = "#/home"; render(); return toast(t("Demo clock moved to 5 minutes into your turn."));
    }
    if (act === "real-time") { if (activeOutage()) return toast(t("Finish the power cut first: tap \"Power is back\".")); S.clockOffset = 0; save(); render(); return toast(t("Back to real time.")); }
    if (act === "reset") { if (confirm(t("Reset all demo data? Votes, requests, fields and power cuts you added will be cleared."))) { localStorage.removeItem(KEY); location.hash = "#/home"; location.reload(); } return; }
    if (act === "logout") { localStorage.removeItem("pt-session"); location.href = "../index.html"; }
  }
  view.addEventListener("click", e => {
    const a = e.target.closest("[data-act]");
    const g = e.target.closest("[data-field]");
    if (!a && g && g.dataset.field && route === "map") return fieldSheet(g.dataset.field);
    if (a) onAct(a, e);
  });
  sheet.addEventListener("click", e => {
    if (e.target.closest("[data-sheet-close]")) return closeSheet();
    const a = e.target.closest("[data-act]");
    if (a) onAct(a, e);
  });
  sheet.addEventListener("submit", e => {
    if (e.target.id !== "vForm") return;
    e.preventDefault();
    const v = $("#vInput").value.trim(); if (!v) return;
    $("#vInput").value = ""; voiceHandle(v);
  });
  $("#cutBar").addEventListener("click", e => { const a = e.target.closest("[data-act]"); if (a) onAct(a, e); });
  $("#voiceBtn").addEventListener("click", () => onAct({ dataset: { act: "voice" } }));
  view.addEventListener("change", e => {
    const x = e.target;
    if (x.matches('[data-act="only-mine"]')) { onlyMine = x.checked; return render(); }
    if (x.matches('[data-act="voice-toggle"]')) { S.settings.voice = x.checked; save(); return toast(x.checked ? t("Voice input on.") : t("Voice input off.")); }
    if (x.matches('[data-act="speak-toggle"]')) { S.settings.speak = x.checked; save(); return toast(x.checked ? t("Replies will be read aloud.") : t("Replies will not be read aloud.")); }
    if (x.name === "field" && req) { req.fieldId = x.value; return updateReqUI(); }
    if (x.name === "slot" && req) req.slot = x.value;
    if (x.name === "swapMine") { swapMine = x.value; swapTheirs = null; return render(); }
    if (x.name === "swapTheirs") { swapTheirs = x.value; return render(); }
  });
  view.addEventListener("input", e => {
    if (e.target.id === "scrub") {
      const v = Number(e.target.value);
      const Tm = S.cycle.start + (S.cycle.end - S.cycle.start) * v / 1000;
      mapT = Math.abs(Tm - now()) < 20 * MIN ? null : Tm;
      const big = $("#bigMap");
      const run = runningTurn(mapT ?? now());
      big.classList.toggle("is-cut", !!(run && outageAt(mapT ?? now())));
      big.querySelector("svg").outerHTML = mapSVG(mapT ?? now());
      const tm = $(".mapcard__time", big); tm.textContent = mapT === null ? t("Live") : `${fmtDay(mapT)} · ${fmtTime(mapT)}`; tm.classList.toggle("is-past", mapT !== null);
      e.target.setAttribute("aria-valuetext", mapT === null ? t("Live") : `${fmtDay(mapT)} ${fmtTime(mapT)}`);
    }
    if (e.target.id === "reqNote" && req) req.note = e.target.value;
    if (e.target.id === "nfName" && nf) { nf.name = e.target.value; if (nfErr) { nfErr = ""; e.target.removeAttribute("aria-invalid"); $("#nfErr").textContent = ""; } refreshFieldPreview(); }
  });
  view.addEventListener("pointerup", e => { if (e.target.id === "scrub") render(); });
  view.addEventListener("keyup", e => { if (e.target.id === "scrub") render(); });
  view.addEventListener("keydown", e => {
    const g = e.target.closest("[data-field]");
    if (g && g.dataset.field && route === "map" && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); fieldSheet(g.dataset.field); }
  });
  view.addEventListener("submit", e => {
    e.preventDefault();
    if (e.target.id === "reqForm") {
      const f = field(req.fieldId), over = req.hours > shareHours(f.acres);
      const r = { id: uid("r"), fieldId: req.fieldId, hours: req.hours, slot: req.slot, note: req.note, createdAt: now(), status: over ? "vote" : "approved" };
      S.requests.unshift(r);
      if (over) S.proposals.push({ id: uid("p"), type: "request", from: "me", fieldId: r.fieldId, hours: r.hours, createdAt: now(), deadline: now() + 12 * HOUR, yes: [], no: [] });
      addLog("me", "asked for {h} for {field}", { h: { h: r.hours }, field: { fd: f.id } });
      save(); reqDone = r; render(); scrollTo({ top: 0 });
    }
    if (e.target.id === "fieldForm") {
      const name = nf.name.trim();
      nfErr = name.length < 2 ? "Give the field a name, at least 2 letters." : myFields(true).some(f => f.name.toLowerCase() === name.toLowerCase()) ? "You already have a field with this name." : "";
      if (nfErr) { render(); $("#nfName").focus(); return; }
      const pos = placeNewField();
      const f = { id: uid("fd"), farmerId: "me", name, acres: nf.acres, crop: nf.crop, row: pos.row, col: pos.col, status: "pending" };
      S.fields.push(f);
      S.proposals.push({ id: uid("p"), type: "field", fieldId: f.id, from: "me", createdAt: now(), deadline: now() + S.rules.voteHours * HOUR, yes: [], no: [], needed: 2 });
      addLog("me", "asked to add {field} ({n} acres)", { field: { fd: f.id }, n: f.acres });
      nf = null; save(); render(); scrollTo({ top: 0, behavior: "smooth" });
      toast(T("{field} is sent to your neighbours. 2 approvals are needed.", { field: { fd: f.id } }), 4500);
    }
    if (e.target.id === "swapForm") {
      const mine = turnById(swapMine), theirs = turnById(swapTheirs);
      if (!mine || !theirs) return;
      S.proposals.push({ id: uid("p"), type: "swap", from: "me", to: theirs.farmerId, myTurn: mine.id, theirTurn: theirs.id, createdAt: now(), deadline: Math.min(mine.start, theirs.start) - 30 * MIN, yes: [], no: [] });
      addLog("me", "asked {name} to swap turns", { name: { f: theirs.farmerId } });
      swapMine = swapTheirs = null; save(); render(); scrollTo({ top: 0, behavior: "smooth" });
      toast(T("Sent to {name}. You'll be told when they answer.", { name: { f: theirs.farmerId } }), 4200);
    }
  });

  /* ---------- ticker ---------- */
  const sig = () => { const r = runningTurn(), o = activeOutage(), n = myNext(); return [r && r.id, o && o.id, o && o.status, n && n.id, n && statusOf(n)].join("|"); };
  let lastSig = sig(), saveTick = 0;
  setInterval(() => {
    if (document.hidden) return;
    const shifting = applyShift();
    if (shifting && ++saveTick % 5 === 0) save();
    const s = sig();
    if (s !== lastSig) { lastSig = s; if (!["request", "fields", "swaps"].includes(route)) render(); else renderChrome(); return; }
    const Tm = now();
    $$("[data-cd]").forEach(el => { const id = el.dataset.cdt, x = id && turnById(id); el.textContent = fmtClock((x ? x.start : Number(el.dataset.cd)) - Tm); });
    $$("[data-el]").forEach(el => { el.textContent = fmtClock(Tm - Number(el.dataset.el)); });
    $$("[data-prog]").forEach(el => { const [a, b] = el.dataset.prog.split("|").map(Number); const p = Math.min(100, (Tm - a) / (b - a) * 100); if (el.classList.contains("flowbar__fill")) el.style.setProperty("--p", p + "%"); else el.style.width = p + "%"; });
    if (shifting) {
      $$("[data-tt]").forEach(el => {
        const [id, w] = el.dataset.tt.split("|"), x = turnById(id); if (!x) return;
        const v = w === "e" ? fmtTime(x.end) : w === "ds" ? `${fmtDay(x.start)}, ${fmtTime(x.start)}` : fmtTime(x.start);
        if (el.textContent !== v) { el.textContent = v; el.classList.remove("is-tick"); void el.offsetWidth; el.classList.add("is-tick"); }
      });
      $$("[data-shift]").forEach(el => { const x = turnById(el.dataset.shift); if (x) el.textContent = t("Moved +{m}", { m: fmtMin(x.shiftMin) }); });
      const run = runningTurn(), cd = run && $$('.countdown__num[data-cd]');
      if (cd) cd.forEach(el => { if (!el.dataset.cdt) el.dataset.cd = run.end; });
      $$("#pumpPill [data-cd]").forEach(el => { if (run) el.dataset.cd = run.end; });
      const moved = S.turns.some(x => x.shiftMin >= 1) && route === "schedule" && !$(".is-moved");
      if (moved) render();
    }
  }, 1000);

  window.addEventListener("storage", e => { if (e.key === "pt-lang" && e.newValue !== lang) { lang = e.newValue || "en"; applyLang(false); render(); } });
  applyLang(false);
  onRoute();
})();
