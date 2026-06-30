/* ============================================================
   Docs engine · router + block renderer + interactions
   Reads window.DOCS (content.js) and window.DIAGRAMS (diagrams.js)
   ============================================================ */
(function () {
  "use strict";

  /* ---------- Icons (lucide-style, 24x24 stroke) ---------- */
  const P = {
    brain: 'M9.5 2A2.5 2.5 0 0 1 12 4.5v15a2.5 2.5 0 0 1-4.96.44 2.5 2.5 0 0 1-2.96-3.08 3 3 0 0 1-.34-5.58 2.5 2.5 0 0 1 1.32-4.24 2.5 2.5 0 0 1 1.98-3A2.5 2.5 0 0 1 9.5 2Z M14.5 2A2.5 2.5 0 0 0 12 4.5v15a2.5 2.5 0 0 0 4.96.44 2.5 2.5 0 0 0 2.96-3.08 3 3 0 0 0 .34-5.58 2.5 2.5 0 0 0-1.32-4.24 2.5 2.5 0 0 0-1.98-3A2.5 2.5 0 0 0 14.5 2Z',
    inbox: 'M22 12h-6l-2 3h-4l-2-3H2 M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z',
    message: 'M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z',
    network: 'M12 2v6 M5 16a3 3 0 1 0 0 6 3 3 0 0 0 0-6z M19 16a3 3 0 1 0 0 6 3 3 0 0 0 0-6z M12 2a3 3 0 1 0 0 6 3 3 0 0 0 0-6z M6.5 17.5 12 8l5.5 9.5',
    shield: 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z M9 12l2 2 4-4',
    gauge: 'M12 14l4-4 M3.34 19a10 10 0 1 1 17.32 0',
    bot: 'M12 8V4H8 M4 8h16a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2z M2 14h2 M20 14h2 M9 13v2 M15 13v2',
    factory: 'M2 20a1 1 0 0 0 1 1h18a1 1 0 0 0 1-1V8l-7 5V8l-7 5V4a1 1 0 0 0-1-1H3a1 1 0 0 0-1 1z M17 18h1 M12 18h1 M7 18h1',
    pulse: 'M22 12h-4l-3 9L9 3l-3 9H2',
    trending: 'M22 7l-8.5 8.5-5-5L2 17 M16 7h6v6',
    calendar: 'M8 2v4 M16 2v4 M3 10h18 M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z',
    users: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M22 21v-2a4 4 0 0 0-3-3.87 M16 3.13a4 4 0 0 1 0 7.75',
    book: 'M4 19.5A2.5 2.5 0 0 1 6.5 17H20 M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z',
    scale: 'M12 3v18 M5 7h14 M5 7l-3 7a4 4 0 0 0 6 0z M19 7l-3 7a4 4 0 0 0 6 0z M6 21h12',
    search: 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16z M21 21l-4.3-4.3',
    wallet: 'M19 7V5a2 2 0 0 0-2-2H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4a1 1 0 0 1-1 1 M3 5v14a2 2 0 0 0 2 2h14a1 1 0 0 0 1-1v-4 M18 12a1 1 0 0 0 0 2h0',
    command: 'M15 6v12a3 3 0 1 0 3-3H6a3 3 0 1 0 3 3V6a3 3 0 1 0-3 3h12a3 3 0 1 0-3-3',
    activity: 'M22 12h-4l-3 9L9 3l-3 9H2',
    smile: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z M8 14s1.5 2 4 2 4-2 4-2 M9 9h.01 M15 9h.01',
    plug: 'M9 2v6 M15 2v6 M7 8h10v3a5 5 0 0 1-10 0z M12 16v6',
    lock: 'M5 11h14a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2z M7 11V7a5 5 0 0 1 10 0v4',
    rocket: 'M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z M12 15l-3-3a22 22 0 0 1 8-10c2.34 1.17 4.5 3.5 5 8a22 22 0 0 1-10 8z M15 9a1 1 0 1 0 0-2 1 1 0 0 0 0 2z',
    settings: 'M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
    layers: 'M12 2 2 7l10 5 10-5z M2 17l10 5 10-5 M2 12l10 5 10-5',
    database: 'M12 8c4.97 0 9-1.34 9-3s-4.03-3-9-3-9 1.34-9 3 4.03 3 9 3z M3 5v14c0 1.66 4.03 3 9 3s9-1.34 9-3V5 M3 12c0 1.66 4.03 3 9 3s9-1.34 9-3',
    sparkles: 'M9.94 8.06 12 2l2.06 6.06L20 10l-5.94 1.94L12 18l-2.06-6.06L4 10z M19 3v4 M21 5h-4 M5 17v3 M6.5 18.5h-3',
    bolt: 'M13 2 3 14h9l-1 8 10-12h-9z',
    info: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z M12 16v-4 M12 8h.01',
    check: 'M20 6 9 17l-5-5',
    alert: 'M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z M12 9v4 M12 17h.01',
    arrow: 'M5 12h14 M12 5l7 7-7 7',
    sun: 'M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10z M12 1v2 M12 21v2 M4.22 4.22l1.42 1.42 M18.36 18.36l1.42 1.42 M1 12h2 M21 12h2 M4.22 19.78l1.42-1.42 M18.36 5.64l1.42-1.42',
    moon: 'M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z',
    menu: 'M4 6h16 M4 12h16 M4 18h16',
    chevron: 'M9 18l6-6-6-6',
    home: 'M3 9.5 12 3l9 6.5V20a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z',
    target: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z M12 18a6 6 0 1 0 0-12 6 6 0 0 0 0 12z M12 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
    flow: 'M3 3v18h18 M7 14l4-4 4 4 5-6',
    eye: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
    clock: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z M12 6v6l4 2',
    git: 'M12 3v12 M18 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M6 21a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M15 6a9 9 0 0 1-9 9',
    zap: 'M4 14h6l-2 7 10-13h-6l2-6z',
    key: 'M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.778 7.778 5.5 5.5 0 0 1 7.777-7.777zm0 0L15.5 7.5m0 0 3 3L22 7l-3-3',
    file: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z M14 2v6h6 M9 13h6 M9 17h6',
    list: 'M8 6h13 M8 12h13 M8 18h13 M3 6h.01 M3 12h.01 M3 18h.01',
  };
  function icon(name, cls) {
    const d = P[name] || P.sparkles;
    const paths = d.split(" M").map((s, i) => (i === 0 ? s : "M" + s)).map((p) => `<path d="${p}"/>`).join("");
    return `<svg class="${cls || ""}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`;
  }

  /* ---------- helpers ---------- */
  const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));
  function highlight(code, lang) {
    let h = esc(code);
    if (lang === "json") {
      h = h.replace(/(&quot;|")([^"]*?)\1(\s*:)/g, '<span class="tok-p">$1$2$1</span>$3')
           .replace(/: (&quot;|")(.*?)\1/g, ': <span class="tok-s">$1$2$1</span>')
           .replace(/\b(true|false|null)\b/g, '<span class="tok-k">$1</span>')
           .replace(/\b(\d+)\b/g, '<span class="tok-n">$1</span>');
      return h;
    }
    // bash / env / generic
    return h.split("\n").map((line) => {
      const c = line.indexOf("#");
      let pre = line, com = "";
      if (c >= 0 && !/https?:/.test(line.slice(Math.max(0, c - 5), c + 1))) { pre = line.slice(0, c); com = line.slice(c); }
      pre = pre
        .replace(/(&quot;|&#39;|").*?\1/g, (m) => `<span class="tok-s">${m}</span>`)
        .replace(/^(\s*)(npm|npx|curl|cd|node|git|prisma|cp|mv|export|bash|sh|tsx)\b/g, '$1<span class="tok-f">$2</span>')
        .replace(/(\s)(--?[a-zA-Z][\w-]*)/g, '$1<span class="tok-n">$2</span>')
        .replace(/\b([A-Z][A-Z0-9_]{2,})\b/g, '<span class="tok-p">$1</span>');
      return pre + (com ? `<span class="tok-c">${com}</span>` : "");
    }).join("\n");
  }

  /* ---------- block renderers ---------- */
  const R = {
    hero(b) {
      const cta = (b.cta || []).map((c) => `<a class="btn ${c.primary ? "btn-primary" : "btn-ghost"}" href="${c.href}">${c.label} ${c.primary ? icon("arrow") : ""}</a>`).join("");
      return `<div class="block reveal"><div class="hero">
        <div class="hero-grid">${b.diagram && DIAGRAMS[b.diagram] ? DIAGRAMS[b.diagram]() : ""}</div>
        <div style="position:relative;max-width:60%">
          <h2>${b.heading}</h2><p>${b.text}</p>${cta ? `<div class="hero-cta">${cta}</div>` : ""}
        </div></div></div>`;
    },
    prose(b) { return `<div class="block reveal prose">${b.html}</div>`; },
    section(b) {
      return `<div class="block reveal"><h2 class="sec" id="${slug(b.heading)}"><span class="hbar"></span>${b.heading}</h2><div class="prose">${b.html}</div></div>`;
    },
    diagram(b) {
      const svg = DIAGRAMS[b.name] ? DIAGRAMS[b.name]() : `<div style="color:var(--text-mute)">[${b.name}]</div>`;
      return `<div class="block reveal"><div class="diagram-frame">${svg}${b.caption ? `<div class="dcap">${b.caption}</div>` : ""}</div></div>`;
    },
    splitDiagram(b) {
      const svg = DIAGRAMS[b.name] ? DIAGRAMS[b.name]() : "";
      const left = `<div>${b.heading ? `<h2 class="sec" id="${slug(b.heading)}"><span class="hbar"></span>${b.heading}</h2>` : ""}<div class="prose">${b.html || ""}</div></div>`;
      const right = `<div class="diagram-frame">${svg}${b.caption ? `<div class="dcap">${b.caption}</div>` : ""}</div>`;
      return `<div class="block reveal"><div class="split">${b.flip ? right + left : left + right}</div></div>`;
    },
    features(b) {
      const items = b.items.map((f) => `<div class="card ${f.accent ? "accent-" + f.accent : ""}">
        <div class="ci">${icon(f.icon || "sparkles")}</div><h4>${f.title}</h4><p>${f.detail}</p>${f.tagline ? `<div class="tagline">${f.tagline}</div>` : ""}</div>`).join("");
      return `<div class="block reveal"><div class="grid cols-${b.cols || 3}">${items}</div></div>`;
    },
    frows(b) {
      const items = b.items.map((f) => `<div class="frow"><div class="fi">${icon(f.icon || "check")}</div><div><h4>${f.title}</h4><p>${f.detail}</p></div></div>`).join("");
      return `<div class="block reveal"><div class="card" style="padding:8px 22px">${items}</div></div>`;
    },
    steps(b) {
      const items = b.items.map((s) => `<div class="step"><div class="snum"></div><div class="sbody"><h4>${s.title}</h4><p>${s.detail}</p></div></div>`).join("");
      return `<div class="block reveal">${b.heading ? `<h2 class="sec" id="${slug(b.heading)}"><span class="hbar"></span>${b.heading}</h2>` : ""}<div class="steps">${items}</div></div>`;
    },
    callout(b) {
      const ic = { tip: "bolt", warn: "alert", danger: "alert", success: "check", info: "info" }[b.variant || "info"];
      return `<div class="block reveal"><div class="callout ${b.variant || ""}"><div class="cali">${icon(ic)}</div><div class="ctxt">${b.title ? `<strong>${b.title}</strong> ` : ""}${b.html}</div></div></div>`;
    },
    cards(b) {
      const items = b.items.map((c) => `<div class="card ${c.accent ? "accent-" + c.accent : ""}">
        ${c.icon ? `<div class="ci">${icon(c.icon)}</div>` : ""}<h4>${c.title}</h4><p>${c.detail}</p>${c.tagline ? `<div class="tagline">${c.tagline}</div>` : ""}</div>`).join("");
      return `<div class="block reveal"><div class="grid cols-${b.cols || 2}">${items}</div></div>`;
    },
    table(b) {
      const head = `<tr>${b.headers.map((h) => `<th>${h}</th>`).join("")}</tr>`;
      const rows = b.rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("");
      return `<div class="block reveal">${b.heading ? `<h3 class="sub">${b.heading}</h3>` : ""}<div class="tbl-wrap"><table class="tbl"><thead>${head}</thead><tbody>${rows}</tbody></table></div></div>`;
    },
    stats(b) {
      const items = b.items.map((s) => `<div class="stat"><div class="sv" data-count="${s.value}">${s.value}</div><div class="sl">${s.label}</div>${s.note ? `<div class="sn">${s.note}</div>` : ""}</div>`).join("");
      return `<div class="block reveal"><div class="stats">${items}</div></div>`;
    },
    code(b) {
      return `<div class="block reveal"><div class="code"><div class="code-head"><span class="dots"><i></i><i></i><i></i></span>${b.title ? `<span class="ctitle">${b.title}</span>` : ""}<span class="copy" data-copy>Copy</span></div><pre><code>${highlight(b.code, b.lang)}</code></pre></div></div>`;
    },
    pills(b) {
      return `<div class="block reveal"><div class="pillrow">${b.items.map((p) => `<span class="pill ${p.variant || ""}">${p.icon ? icon(p.icon) : ""}${p.label}</span>`).join("")}</div></div>`;
    },
    accordion(b) {
      const items = b.items.map((a) => `<div class="acc-item"><div class="acc-head">${a.q}<span class="chev">${icon("chevron")}</span></div><div class="acc-body"><div class="acc-body-inner">${a.a}</div></div></div>`).join("");
      return `<div class="block reveal">${b.heading ? `<h2 class="sec" id="${slug(b.heading)}"><span class="hbar"></span>${b.heading}</h2>` : ""}<div class="acc">${items}</div></div>`;
    },
    timeline(b) {
      const items = b.items.map((t) => `<div class="tl-item">${t.tag ? `<div class="tl-tag">${t.tag}</div>` : ""}<h4>${t.title}</h4><p>${t.detail}</p></div>`).join("");
      return `<div class="block reveal">${b.heading ? `<h2 class="sec" id="${slug(b.heading)}"><span class="hbar"></span>${b.heading}</h2>` : ""}<div class="tl">${items}</div></div>`;
    },
  };

  function renderBlocks(blocks) { return (blocks || []).map((b) => (R[b.t] ? R[b.t](b) : "")).join(""); }

  function slug(s) { return String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, ""); }

  /* ---------- build flat page list ---------- */
  const DOCS = window.DOCS || { groups: [] };
  const flat = [];
  DOCS.groups.forEach((g) => g.pages.forEach((p) => flat.push(Object.assign({ _group: g.title, _gicon: g.icon }, p))));
  const byId = {};
  flat.forEach((p, i) => { p._index = i; byId[p.id] = p; });

  /* ---------- sidebar ---------- */
  function buildNav() {
    const el = document.getElementById("nav");
    el.innerHTML = DOCS.groups.map((g, gi) => `
      <div class="nav-group">
        <div class="nav-title"><span class="gnum">${String(gi + 1).padStart(2, "0")}</span>${g.title}</div>
        ${g.pages.map((p) => `<a class="nav-link" data-id="${p.id}" href="#/${p.id}">${icon(p.icon || "file", "ni")}<span>${p.navTitle || p.title}</span></a>`).join("")}
      </div>`).join("");
  }

  /* ---------- render a page ---------- */
  function renderPage(id) {
    const page = byId[id] || flat[0];
    const main = document.getElementById("content");
    const head = `<div class="page-head reveal">
      ${page.eyebrow ? `<span class="eyebrow"><span class="dot"></span>${page.eyebrow}</span>` : ""}
      <h1 class="page-title">${page.title}</h1>
      ${page.subtitle ? `<p class="page-sub">${page.subtitle}</p>` : ""}</div>`;
    const body = renderBlocks(page.blocks);

    const prev = flat[page._index - 1], next = flat[page._index + 1];
    const pn = `<div class="pagenav">
      ${prev ? `<a href="#/${prev.id}"><div class="pn-label">← Previous</div><div class="pn-title">${prev.navTitle || prev.title}</div></a>` : "<span></span>"}
      ${next ? `<a class="next" href="#/${next.id}"><div class="pn-label">Next →</div><div class="pn-title">${next.navTitle || next.title}</div></a>` : ""}
    </div>`;

    main.innerHTML = `<div class="page">${head}${body}${pn}</div>`;
    buildTOC(page);
    // active nav
    document.querySelectorAll(".nav-link").forEach((a) => a.classList.toggle("active", a.dataset.id === page.id));
    document.title = `${page.title} · BizMemory Docs`;
    main.parentElement.scrollTo ? window.scrollTo(0, 0) : null;
    window.scrollTo({ top: 0, behavior: "auto" });
    initReveal();
    initCounters();
    document.body.classList.remove("nav-open");
  }

  /* ---------- TOC ---------- */
  function buildTOC(page) {
    const toc = document.getElementById("toc");
    const heads = [];
    (page.blocks || []).forEach((b) => {
      if ((b.t === "section" || b.t === "steps" || b.t === "accordion" || b.t === "timeline" || b.t === "splitDiagram") && b.heading) heads.push(b.heading);
    });
    if (heads.length < 2) { toc.innerHTML = ""; return; }
    toc.innerHTML = `<div class="toc-title">On this page</div>` + heads.map((h) => `<a href="#${slug(h)}" data-h="${slug(h)}">${h}</a>`).join("");
  }

  /* ---------- scroll reveal ---------- */
  let io;
  function initReveal() {
    if (io) io.disconnect();
    io = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } });
    }, { threshold: 0.12, rootMargin: "0px 0px -8% 0px" });
    document.querySelectorAll(".reveal").forEach((el) => io.observe(el));
  }

  /* ---------- animated counters ---------- */
  function initCounters() {
    document.querySelectorAll(".sv[data-count]").forEach((el) => {
      const raw = el.getAttribute("data-count");
      const m = raw.match(/^([^\d]*)([\d.,]+)(.*)$/);
      if (!m) return;
      const pre = m[1], target = parseFloat(m[2].replace(/,/g, "")), post = m[3];
      const dec = (m[2].split(".")[1] || "").length;
      const cobs = new IntersectionObserver((ents) => {
        ents.forEach((en) => {
          if (!en.isIntersecting) return;
          cobs.unobserve(el);
          let t0 = null; const dur = 1400;
          function tick(ts) {
            if (!t0) t0 = ts; const p = Math.min(1, (ts - t0) / dur);
            const eased = 1 - Math.pow(1 - p, 3);
            const val = target * eased;
            el.textContent = pre + (dec ? val.toFixed(dec) : Math.round(val).toLocaleString()) + post;
            if (p < 1) requestAnimationFrame(tick);
          }
          requestAnimationFrame(tick);
        });
      }, { threshold: 0.5 });
      cobs.observe(el);
    });
  }

  /* ---------- scroll progress + toc highlight ---------- */
  function onScroll() {
    const h = document.documentElement;
    const sc = h.scrollTop || document.body.scrollTop;
    const max = h.scrollHeight - h.clientHeight;
    document.getElementById("progress").style.width = (max > 0 ? (sc / max) * 100 : 0) + "%";
    // toc active
    const links = document.querySelectorAll("#toc a");
    let cur = null;
    document.querySelectorAll("h2.sec[id]").forEach((hd) => { if (hd.getBoundingClientRect().top < 140) cur = hd.id; });
    links.forEach((a) => a.classList.toggle("active", a.dataset.h === cur));
  }

  /* ---------- search ---------- */
  function buildSearchIndex() {
    return flat.map((p) => {
      let text = (p.title + " " + (p.subtitle || "") + " " + p.eyebrow + " " + p._group).toLowerCase();
      (p.blocks || []).forEach((b) => { text += " " + JSON.stringify(b).toLowerCase(); });
      return { id: p.id, title: p.title, group: p._group, icon: p.icon, text };
    });
  }
  const sindex = buildSearchIndex();
  function runSearch(q) {
    q = q.trim().toLowerCase();
    const panel = document.getElementById("searchResults");
    if (!q) { panel.style.display = "none"; return; }
    const terms = q.split(/\s+/);
    const hits = sindex.map((s) => ({ s, score: terms.reduce((a, t) => a + (s.title.toLowerCase().includes(t) ? 5 : 0) + (s.text.includes(t) ? 1 : 0), 0) }))
      .filter((x) => x.score > 0).sort((a, b) => b.score - a.score).slice(0, 8);
    panel.innerHTML = hits.length ? hits.map((h) => `<a class="sr" href="#/${h.s.id}">${icon(h.s.icon || "file")}<div><div class="sr-t">${h.s.title}</div><div class="sr-g">${h.s.group}</div></div></a>`).join("") : `<div class="sr-empty">No matches</div>`;
    panel.style.display = "block";
  }

  /* ---------- theme ---------- */
  function setTheme(t) {
    document.documentElement.setAttribute("data-theme", t);
    try { localStorage.setItem("bm-theme", t); } catch (e) {}
    document.getElementById("themeBtn").innerHTML = icon(t === "dark" ? "sun" : "moon");
    // re-render current page so SVG var colors recompute crisply (vars are live, but force reflow)
  }

  /* ---------- router ---------- */
  function route() {
    const hash = location.hash.replace(/^#\//, "");
    if (byId[hash]) renderPage(hash);
    else if (location.hash.startsWith("#") && document.getElementById(location.hash.slice(1))) {
      document.getElementById(location.hash.slice(1)).scrollIntoView({ behavior: "smooth" });
    } else renderPage(flat[0].id);
  }

  /* ---------- events ---------- */
  function wire() {
    document.addEventListener("click", (e) => {
      const acc = e.target.closest(".acc-head");
      if (acc) { acc.parentElement.classList.toggle("open"); return; }
      const copy = e.target.closest("[data-copy]");
      if (copy) {
        const code = copy.closest(".code").querySelector("code").innerText;
        navigator.clipboard && navigator.clipboard.writeText(code);
        copy.textContent = "Copied!"; setTimeout(() => (copy.textContent = "Copy"), 1400);
        return;
      }
      const sr = e.target.closest(".sr");
      if (sr) { document.getElementById("searchResults").style.display = "none"; document.getElementById("searchInput").value = ""; }
      if (e.target.closest(".backdrop") || e.target.closest(".menu-toggle")) document.body.classList.toggle("nav-open");
    });
    document.getElementById("themeBtn").addEventListener("click", () => {
      setTheme(document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark");
    });
    const si = document.getElementById("searchInput");
    si.addEventListener("input", () => runSearch(si.value));
    si.addEventListener("focus", () => runSearch(si.value));
    document.addEventListener("keydown", (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") { e.preventDefault(); si.focus(); }
      if (e.key === "Escape") { document.getElementById("searchResults").style.display = "none"; si.blur(); }
    });
    document.addEventListener("click", (e) => { if (!e.target.closest(".search") && !e.target.closest("#searchResults")) document.getElementById("searchResults").style.display = "none"; });
    window.addEventListener("hashchange", route);
    window.addEventListener("scroll", onScroll, { passive: true });
  }

  /* ---------- boot ---------- */
  function boot() {
    let t = "light";
    try { t = localStorage.getItem("bm-theme") || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"); } catch (e) {}
    setTheme(t);
    buildNav();
    wire();
    route();
    onScroll();
  }
  if (document.readyState !== "loading") boot(); else document.addEventListener("DOMContentLoaded", boot);
})();
