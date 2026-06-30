/* ============================================================
   Animated SVG diagrams · window.DIAGRAMS[name]() -> svg string
   Self-contained (SMIL + CSS vars). Themeable.
   ============================================================ */
(function () {
  const C = {
    brand: "var(--brand-500)",
    brand2: "var(--brand-300)",
    teal: "var(--teal-500)",
    violet: "var(--violet-500)",
    amber: "var(--amber-500)",
    rose: "var(--rose-500)",
    emerald: "var(--emerald-500)",
    surf: "var(--surface)",
    surf3: "var(--surface-3)",
    border: "var(--border-strong)",
    text: "var(--text)",
    soft: "var(--text-soft)",
    mute: "var(--text-mute)",
  };

  // shared defs (gradients, glow)
  const defs = `
    <defs>
      <linearGradient id="gBrand" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="${C.brand}"/><stop offset="1" stop-color="${C.violet}"/>
      </linearGradient>
      <linearGradient id="gTeal" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="${C.teal}"/><stop offset="1" stop-color="${C.brand}"/>
      </linearGradient>
      <linearGradient id="gWarm" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="${C.amber}"/><stop offset="1" stop-color="${C.rose}"/>
      </linearGradient>
      <filter id="soft" x="-40%" y="-40%" width="180%" height="180%">
        <feGaussianBlur stdDeviation="3"/>
      </filter>
      <filter id="glow" x="-60%" y="-60%" width="220%" height="220%">
        <feGaussianBlur stdDeviation="4" result="b"/>
        <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
      </filter>
    </defs>`;

  // flowing dot helper along a path id
  function flowDots(pathId, color, n, dur) {
    let out = "";
    for (let i = 0; i < n; i++) {
      const begin = (-(dur / n) * i).toFixed(2);
      out += `<circle r="3.4" fill="${color}" filter="url(#glow)">
        <animateMotion dur="${dur}s" repeatCount="indefinite" begin="${begin}s"><mpath href="#${pathId}"/></animateMotion>
        <animate attributeName="opacity" values="0;1;1;0" dur="${dur}s" repeatCount="indefinite" begin="${begin}s"/>
      </circle>`;
    }
    return out;
  }

  const node = (x, y, r, fill, label, sub, delay = 0) => `
    <g transform="translate(${x},${y})" style="animation: float-y ${(3 + (delay % 3))}s ease-in-out ${delay}s infinite">
      <circle r="${r + 6}" fill="${fill}" opacity="0.12"/>
      <circle r="${r}" fill="${fill}" filter="url(#glow)">
        <animate attributeName="r" values="${r};${r + 2};${r}" dur="3.5s" begin="${delay}s" repeatCount="indefinite"/>
      </circle>
      ${label ? `<text y="4" text-anchor="middle" font-size="11" font-weight="700" fill="#fff">${label}</text>` : ""}
      ${sub ? `<text y="${r + 16}" text-anchor="middle" font-size="11" font-weight="600" fill="${C.soft}">${sub}</text>` : ""}
    </g>`;

  const DIAGRAMS = {};

  /* ---- HERO: living knowledge graph ---- */
  DIAGRAMS.hero = () => `
  <svg viewBox="0 0 520 300" role="img" aria-label="Living knowledge graph">
    ${defs}
    <g stroke="url(#gTeal)" stroke-width="1.6" opacity="0.55" fill="none">
      <path id="he1" d="M120,150 L260,80"/><path id="he2" d="M120,150 L250,210"/>
      <path id="he3" d="M260,80 L400,120"/><path id="he4" d="M250,210 L400,200"/>
      <path id="he5" d="M260,80 L250,210"/><path id="he6" d="M400,120 L400,200"/>
      <path id="he7" d="M120,150 L60,90"/>
    </g>
    ${["he1","he2","he3","he4","he5","he6"].map((p,i)=>flowDots(p, i%2?C.teal:C.brand2, 2, 3+i*0.3)).join("")}
    ${node(120,150,26,"url(#gBrand)","YOU","Founder",0)}
    ${node(260,80,20,C.teal,"","Client A",0.4)}
    ${node(250,210,20,C.violet,"","Project",0.8)}
    ${node(400,120,17,C.brand,"","Promise",1.2)}
    ${node(400,200,17,C.emerald,"","Invoice",1.6)}
    ${node(60,90,13,C.amber,"","Email",0.6)}
    <text x="260" y="285" text-anchor="middle" font-size="11.5" fill="${C.mute}">Every conversation becomes a connected, queryable memory</text>
  </svg>`;

  /* ---- PIPELINE: text -> AI -> commitments ---- */
  DIAGRAMS.pipeline = () => `
  <svg viewBox="0 0 640 220" role="img" aria-label="Extraction pipeline">
    ${defs}
    <!-- source -->
    <g transform="translate(20,60)">
      <rect width="150" height="100" rx="12" fill="${C.surf3}" stroke="${C.border}"/>
      <text x="14" y="26" font-size="11" font-weight="700" fill="${C.soft}">RAW INPUT</text>
      <rect x="14" y="38" width="120" height="7" rx="3.5" fill="${C.mute}" opacity="0.5"/>
      <rect x="14" y="52" width="100" height="7" rx="3.5" fill="${C.mute}" opacity="0.4"/>
      <rect x="14" y="66" width="122" height="7" rx="3.5" fill="${C.mute}" opacity="0.5"/>
      <rect x="14" y="80" width="80" height="7" rx="3.5" fill="${C.mute}" opacity="0.35"/>
      <text x="75" y="-8" font-size="10.5" text-anchor="middle" fill="${C.mute}">notes · chat · email</text>
    </g>
    <!-- AI core -->
    <g transform="translate(245,110)">
      <circle r="48" fill="url(#gBrand)" opacity="0.12"/>
      <circle r="38" fill="url(#gBrand)" filter="url(#glow)"/>
      <g stroke="#fff" stroke-width="2" fill="none" opacity="0.85">
        <circle r="13"/><circle r="20" stroke-dasharray="4 4">
          <animateTransform attributeName="transform" type="rotate" from="0" to="360" dur="9s" repeatCount="indefinite"/>
        </circle>
      </g>
      <text y="58" text-anchor="middle" font-size="11.5" font-weight="700" fill="${C.text}">AI Extractor</text>
      <text y="72" text-anchor="middle" font-size="10" fill="${C.mute}">Claude / any LLM</text>
    </g>
    <!-- outputs -->
    <g transform="translate(470,28)">
      ${[0,1,2].map((i)=>`
      <g transform="translate(0,${i*60})">
        <rect width="150" height="48" rx="10" fill="${C.surf}" stroke="${C.border}"/>
        <circle cx="20" cy="24" r="8" fill="${[C.emerald,C.amber,C.brand][i]}"/>
        <text x="36" y="20" font-size="10.5" font-weight="700" fill="${C.text}">${["Owner · Deadline","Priority · Status","Client · Project"][i]}</text>
        <text x="36" y="34" font-size="9.5" fill="${C.mute}">structured commitment</text>
        <animate attributeName="opacity" values="0;1" dur="0.5s" begin="${0.8+i*0.3}s" fill="freeze"/>
      </g>`).join("")}
    </g>
    <!-- connectors -->
    <path id="pp1" d="M170,110 C200,110 200,110 207,110" stroke="${C.brand}" stroke-width="2" fill="none"/>
    <path id="pp2" d="M283,110 C360,110 380,52 468,52" stroke="${C.teal}" stroke-width="2" fill="none" opacity="0.6"/>
    <path id="pp3" d="M283,110 C380,110 380,112 468,112" stroke="${C.teal}" stroke-width="2" fill="none" opacity="0.6"/>
    <path id="pp4" d="M283,110 C360,110 380,172 468,172" stroke="${C.teal}" stroke-width="2" fill="none" opacity="0.6"/>
    ${flowDots("pp1",C.brand,3,1.6)}
    ${flowDots("pp2",C.teal,2,2)}${flowDots("pp3",C.teal,2,2)}${flowDots("pp4",C.teal,2,2)}
  </svg>`;

  /* ---- The continuous loop ---- */
  DIAGRAMS.loop = () => {
    const steps = [
      { l: "CAPTURE", s: "meetings, chat, email", c: C.brand },
      { l: "UNDERSTAND", s: "graph + intelligence", c: C.teal },
      { l: "ACT", s: "agents, governed", c: C.violet },
      { l: "PREDICT", s: "foresight + warnings", c: C.amber },
      { l: "PROTECT", s: "continuity + trust", c: C.emerald },
    ];
    const cx = 230, cy = 200, R = 150;
    let pts = steps.map((st, i) => {
      const a = -Math.PI / 2 + (i * 2 * Math.PI) / steps.length;
      return { x: cx + R * Math.cos(a), y: cy + R * Math.sin(a), ...st };
    });
    let ring = `<circle cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke="url(#gBrand)" stroke-width="2" stroke-dasharray="6 8" opacity="0.5">
      <animateTransform attributeName="transform" type="rotate" from="0 ${cx} ${cy}" to="360 ${cx} ${cy}" dur="40s" repeatCount="indefinite"/></circle>`;
    let nodes = pts.map((p, i) => `
      <g transform="translate(${p.x},${p.y})">
        <circle r="34" fill="${p.c}" opacity="0.12"/>
        <circle r="26" fill="${p.c}" filter="url(#glow)"><animate attributeName="r" values="26;28;26" dur="3s" begin="${i*0.4}s" repeatCount="indefinite"/></circle>
        <text y="-2" text-anchor="middle" font-size="9.5" font-weight="800" fill="#fff">${i + 1}</text>
        <text y="44" text-anchor="middle" font-size="11.5" font-weight="700" fill="${C.text}">${p.l}</text>
        <text y="58" text-anchor="middle" font-size="9.5" fill="${C.mute}">${p.s}</text>
      </g>`).join("");
    return `<svg viewBox="0 0 460 400" role="img" aria-label="The intelligence loop">${defs}${ring}
      <g transform="translate(${cx},${cy})"><text y="-6" text-anchor="middle" font-size="13" font-weight="800" fill="${C.text}">BUSINESS</text>
      <text y="12" text-anchor="middle" font-size="13" font-weight="800" fill="${C.text}">MEMORY</text>
      <text y="30" text-anchor="middle" font-size="10" fill="${C.mute}">a self-reinforcing loop</text></g>
      ${nodes}</svg>`;
  };

  /* ---- Architecture stack ---- */
  DIAGRAMS.architecture = () => {
    const layers = [
      { t: "Interface", s: "56 pages · Command Center · Calm UX", c: C.brand, w: 560 },
      { t: "Intelligence", s: "Graph · Predictions · Continuity · Agents", c: C.teal, w: 500 },
      { t: "Trust & Governance", s: "Confidence · Review Queue · Audit · Approvals", c: C.violet, w: 440 },
      { t: "Capture & Extract", s: "120 API routes · LLM abstraction · extractors", c: C.amber, w: 380 },
      { t: "Data", s: "Prisma + Postgres/Supabase · 33 models · tenant-scoped", c: C.emerald, w: 320 },
    ];
    let y = 24, rows = "";
    layers.forEach((l, i) => {
      const x = (600 - l.w) / 2;
      rows += `<g transform="translate(${x},${y})">
        <rect width="${l.w}" height="58" rx="13" fill="${C.surf}" stroke="${l.c}" stroke-width="1.6"/>
        <rect width="6" height="58" rx="3" fill="${l.c}"/>
        <rect width="${l.w}" height="58" rx="13" fill="${l.c}" opacity="0.06"/>
        <text x="22" y="26" font-size="14" font-weight="750" fill="${C.text}">${l.t}</text>
        <text x="22" y="44" font-size="11" fill="${C.mute}">${l.s}</text>
        <animate attributeName="opacity" values="0;1" dur="0.5s" begin="${i*0.2}s" fill="freeze"/>
      </g>`;
      if (i < layers.length - 1) {
        rows += `<line x1="300" y1="${y + 58}" x2="300" y2="${y + 70}" stroke="${C.border}" stroke-width="2"/>
          <circle cx="300" cy="${y + 64}" r="2.5" fill="${C.brand}"><animate attributeName="cy" values="${y+59};${y+69}" dur="1.4s" begin="${i*0.3}s" repeatCount="indefinite"/><animate attributeName="opacity" values="1;0" dur="1.4s" begin="${i*0.3}s" repeatCount="indefinite"/></circle>`;
      }
      y += 70;
    });
    return `<svg viewBox="0 0 600 ${y + 8}" role="img" aria-label="System architecture">${defs}${rows}</svg>`;
  };

  /* ---- Layers of intelligence (isometric-ish) ---- */
  DIAGRAMS.layers = DIAGRAMS.architecture;

  /* ---- Trust flow: AI -> confidence -> review -> approved ---- */
  DIAGRAMS.trustFlow = () => `
  <svg viewBox="0 0 640 200" role="img" aria-label="Trust layer flow">
    ${defs}
    <g transform="translate(10,70)"><rect width="120" height="60" rx="12" fill="url(#gBrand)" filter="url(#glow)"/>
      <text x="60" y="28" text-anchor="middle" font-size="12" font-weight="750" fill="#fff">AI Output</text>
      <text x="60" y="44" text-anchor="middle" font-size="9.5" fill="#dbe6ff">logged · AIOutput</text></g>
    <path id="tf1" d="M130,100 L185,100" stroke="${C.brand}" stroke-width="2" fill="none"/>${flowDots("tf1",C.brand,2,1.3)}
    <g transform="translate(190,55)"><rect width="130" height="90" rx="12" fill="${C.surf}" stroke="${C.border}"/>
      <text x="65" y="22" text-anchor="middle" font-size="11" font-weight="750" fill="${C.text}">Confidence</text>
      <text x="65" y="36" text-anchor="middle" font-size="9.5" fill="${C.mute}">scored 0–100%</text>
      <rect x="18" y="48" width="94" height="9" rx="4.5" fill="${C.surf3}"/>
      <rect x="18" y="48" width="0" height="9" rx="4.5" fill="url(#gTeal)"><animate attributeName="width" values="0;72;72" dur="2.2s" repeatCount="indefinite"/></rect>
      <text x="65" y="76" text-anchor="middle" font-size="10" fill="${C.soft}">high → auto · low → review</text></g>
    <!-- branch high -->
    <path id="tf2" d="M320,80 C370,80 380,45 430,45" stroke="${C.emerald}" stroke-width="2" fill="none"/>${flowDots("tf2",C.emerald,2,1.8)}
    <g transform="translate(432,22)"><rect width="120" height="46" rx="11" fill="${C.surf}" stroke="${C.emerald}"/>
      <circle cx="22" cy="23" r="8" fill="${C.emerald}"/><text x="38" y="20" font-size="10.5" font-weight="700" fill="${C.text}">Auto-applied</text>
      <text x="38" y="34" font-size="9" fill="${C.mute}">high confidence</text></g>
    <!-- branch low -->
    <path id="tf3" d="M320,120 C370,120 380,150 430,150" stroke="${C.amber}" stroke-width="2" fill="none"/>${flowDots("tf3",C.amber,2,1.8)}
    <g transform="translate(432,128)"><rect width="120" height="46" rx="11" fill="${C.surf}" stroke="${C.amber}"/>
      <circle cx="22" cy="23" r="8" fill="${C.amber}"/><text x="38" y="20" font-size="10.5" font-weight="700" fill="${C.text}">Review Queue</text>
      <text x="38" y="34" font-size="9" fill="${C.mute}">human decides</text></g>
    <g transform="translate(560,80)"><path d="M0,20 L20,20 M14,12 L22,20 L14,28" stroke="${C.soft}" stroke-width="2" fill="none"/></g>
  </svg>`;

  /* ---- Agent lifecycle ---- */
  DIAGRAMS.agentLifecycle = () => {
    const stg = [
      { t: "PROPOSE", s: "agent drafts action", c: C.brand },
      { t: "APPROVE", s: "human / policy gate", c: C.amber },
      { t: "EXECUTE", s: "assertApprovalChecked", c: C.emerald },
      { t: "AUDIT", s: "logged + reversible", c: C.violet },
    ];
    let x = 12, out = "";
    stg.forEach((s, i) => {
      out += `<g transform="translate(${x},40)">
        <rect width="128" height="84" rx="14" fill="${C.surf}" stroke="${s.c}" stroke-width="1.6"/>
        <rect width="128" height="84" rx="14" fill="${s.c}" opacity="0.06"/>
        <circle cx="26" cy="28" r="13" fill="${s.c}" opacity="0.16"/><text x="26" y="32" text-anchor="middle" font-size="12" font-weight="800" fill="${s.c}">${i+1}</text>
        <text x="46" y="26" font-size="12.5" font-weight="750" fill="${C.text}">${s.t}</text>
        <text x="14" y="58" font-size="10" fill="${C.mute}">${s.s}</text>
        <animate attributeName="opacity" values="0.3;1" dur="0.5s" begin="${i*0.4}s" fill="freeze"/>
      </g>`;
      if (i < stg.length - 1) {
        const ax = x + 128;
        out += `<g transform="translate(${ax},82)"><path d="M2,0 L18,0 M12,-6 L20,0 L12,6" stroke="${C.soft}" stroke-width="2" fill="none">
          <animate attributeName="opacity" values="0.3;1;0.3" dur="1.6s" begin="${i*0.4}s" repeatCount="indefinite"/></path></g>`;
      }
      x += 156;
    });
    return `<svg viewBox="0 0 640 150" role="img" aria-label="Agent lifecycle">${defs}${out}
      <text x="320" y="142" text-anchor="middle" font-size="10.5" fill="${C.mute}">No agent can execute without a checked approval — enforced in code, not convention</text></svg>`;
  };

  /* ---- Risk gauge ---- */
  DIAGRAMS.riskGauge = () => `
  <svg viewBox="0 0 320 200" role="img" aria-label="Client risk gauge">
    ${defs}
    <path d="M40,170 A120,120 0 0 1 280,170" fill="none" stroke="${C.surf3}" stroke-width="22" stroke-linecap="round"/>
    <path d="M40,170 A120,120 0 0 1 280,170" fill="none" stroke="url(#gWarm)" stroke-width="22" stroke-linecap="round"
      stroke-dasharray="377" stroke-dashoffset="377">
      <animate attributeName="stroke-dashoffset" values="377;150" dur="2.4s" fill="freeze" repeatCount="indefinite"/></path>
    <g transform="translate(160,140)">
      <line x1="0" y1="0" x2="0" y2="-92" stroke="${C.text}" stroke-width="3.5" stroke-linecap="round" transform="rotate(-40)">
        <animateTransform attributeName="transform" type="rotate" values="-90;-40;-44;-40" dur="2.6s" fill="freeze" repeatCount="indefinite"/></line>
      <circle r="8" fill="${C.text}"/></g>
    <text x="160" y="178" text-anchor="middle" font-size="26" font-weight="800" fill="${C.rose}">61</text>
    <text x="160" y="196" text-anchor="middle" font-size="11" fill="${C.mute}">risk score · at-risk client</text>
    <text x="34" y="190" font-size="10" fill="${C.emerald}">safe</text>
    <text x="270" y="190" font-size="10" fill="${C.rose}" text-anchor="end">critical</text>
  </svg>`;

  /* ---- Audit chain (tamper-evident) ---- */
  DIAGRAMS.auditChain = () => {
    let out = "", x = 14;
    const blocks = ["create", "ai.extract", "approve", "agent.exec"];
    blocks.forEach((b, i) => {
      out += `<g transform="translate(${x},60)">
        <rect width="124" height="76" rx="11" fill="${C.surf}" stroke="${C.violet}" stroke-width="1.4"/>
        <rect width="124" height="20" rx="11" fill="${C.violet}" opacity="0.12"/>
        <text x="10" y="14" font-size="9.5" font-weight="700" fill="${C.violet}" font-family="monospace">#${1040+i}</text>
        <text x="10" y="40" font-size="11.5" font-weight="700" fill="${C.text}">${b}</text>
        <text x="10" y="56" font-size="8.5" font-family="monospace" fill="${C.mute}">hash:${(0xa3f + i*0x4d).toString(16)}…</text>
        <text x="10" y="68" font-size="8.5" font-family="monospace" fill="${C.mute}">prev:${i===0?'∅':(0xa3f + (i-1)*0x4d).toString(16)+'…'}</text>
      </g>`;
      if (i < blocks.length - 1) out += `<g transform="translate(${x+124},98)"><path id="ac${i}" d="M2,0 L26,0" stroke="${C.violet}" stroke-width="2" fill="none"/>${flowDots(`ac${i}`,C.violet,1,1.4)}</g>`;
      x += 152;
    });
    return `<svg viewBox="0 0 640 170" role="img" aria-label="Tamper-evident audit chain">${defs}${out}
      <text x="320" y="158" text-anchor="middle" font-size="10.5" fill="${C.mute}">Every write is intercepted and chained — an immutable record of who/what/when</text></svg>`;
  };

  /* ---- Predictions / forecast ---- */
  DIAGRAMS.predictions = () => `
  <svg viewBox="0 0 600 240" role="img" aria-label="Predictive forecast">
    ${defs}
    <line x1="40" y1="200" x2="570" y2="200" stroke="${C.border}" stroke-width="1.5"/>
    <line x1="40" y1="30" x2="40" y2="200" stroke="${C.border}" stroke-width="1.5"/>
    <!-- history -->
    <path d="M40,160 L120,150 L200,165 L280,120" fill="none" stroke="${C.brand}" stroke-width="3" stroke-linecap="round" class="draw" style="stroke-dasharray:400;stroke-dashoffset:400"><animate attributeName="stroke-dashoffset" values="400;0" dur="2s" fill="freeze"/></path>
    <!-- forecast (dashed) -->
    <path d="M280,120 L360,135 L440,100 L540,70" fill="none" stroke="${C.teal}" stroke-width="3" stroke-dasharray="7 6" stroke-linecap="round">
      <animate attributeName="stroke-dashoffset" values="200;0" dur="3s" repeatCount="indefinite"/></path>
    <!-- confidence band -->
    <path d="M280,120 L360,115 L440,75 L540,45 L540,95 L440,125 L360,155 L280,120 Z" fill="url(#gTeal)" opacity="0.12"/>
    <!-- early warning marker -->
    <g transform="translate(360,135)">
      <circle r="20" fill="${C.amber}" opacity="0.15"><animate attributeName="r" values="14;22;14" dur="2s" repeatCount="indefinite"/></circle>
      <circle r="8" fill="${C.amber}"/><text y="3.5" text-anchor="middle" font-size="11" font-weight="800" fill="#fff">!</text>
      <text y="-26" text-anchor="middle" font-size="10.5" font-weight="700" fill="${C.amber}">early warning</text>
    </g>
    <text x="160" y="222" text-anchor="middle" font-size="11" fill="${C.mute}">actuals</text>
    <text x="440" y="222" text-anchor="middle" font-size="11" fill="${C.teal}">forecast →</text>
    <text x="20" y="36" font-size="10" fill="${C.mute}" transform="rotate(-90 20,36)">health / revenue</text>
  </svg>`;

  /* ---- Continuity / bus-factor ---- */
  DIAGRAMS.continuity = () => `
  <svg viewBox="0 0 520 240" role="img" aria-label="Key-person continuity risk">
    ${defs}
    <!-- person at center -->
    <g transform="translate(110,120)">
      <circle r="44" fill="url(#gWarm)" opacity="0.14"/>
      <circle r="34" fill="url(#gWarm)" filter="url(#glow)"/>
      <circle cy="-8" r="11" fill="#fff"/><path d="M-16,18 a16,14 0 0 1 32,0 Z" fill="#fff"/>
      <text y="58" text-anchor="middle" font-size="12" font-weight="750" fill="${C.text}">Priya</text>
      <text y="74" text-anchor="middle" font-size="10" fill="${C.rose}">irreplaceability 87%</text>
    </g>
    <!-- dependencies -->
    ${[["12 clients",-50],["8 processes",10],["3 vendors",70],["payroll",130]].map((d,i)=>{
      const y = 30 + i*48;
      return `<g transform="translate(330,${y})">
        <rect width="170" height="36" rx="9" fill="${C.surf}" stroke="${C.border}"/>
        <circle cx="18" cy="18" r="7" fill="${C.rose}"/>
        <text x="34" y="22" font-size="11.5" font-weight="650" fill="${C.text}">only Priya knows ${d[0]}</text>
        <animate attributeName="opacity" values="0;1" dur="0.5s" begin="${0.3+i*0.25}s" fill="freeze"/>
      </g>
      <path id="cn${i}" d="M154,120 C240,120 250,${y+18} 326,${y+18}" stroke="${C.rose}" stroke-width="1.6" fill="none" opacity="0.5"/>${flowDots(`cn${i}`,C.rose,1,2+i*0.2)}`;
    }).join("")}
    <text x="260" y="232" text-anchor="middle" font-size="10.5" fill="${C.mute}">If Priya leaves tomorrow, what breaks? The system already knows.</text>
  </svg>`;

  /* ---- Multi-provider LLM ---- */
  DIAGRAMS.providers = () => {
    const provs = ["Anthropic", "Groq", "Gemini", "OpenRouter", "Mistral", "HuggingFace"];
    let out = provs.map((p, i) => {
      const y = 18 + i * 33;
      return `<g transform="translate(14,${y})"><rect width="120" height="26" rx="7" fill="${C.surf}" stroke="${C.border}"/>
        <circle cx="15" cy="13" r="5" fill="${[C.violet,C.amber,C.teal,C.brand,C.rose,C.emerald][i]}"/>
        <text x="28" y="17" font-size="10.5" font-weight="600" fill="${C.text}">${p}</text>
        <path id="pv${i}" d="M134,13 C200,13 210,110 250,110" stroke="${C.brand}" stroke-width="1.4" fill="none" opacity="0.4"/>
        ${flowDots(`pv${i}`,C.brand,1,2.2+i*0.15)}</g>`;
    }).join("");
    return `<svg viewBox="0 0 480 230" role="img" aria-label="Multi-provider LLM abstraction">${defs}${out}
      <g transform="translate(250,80)"><rect width="150" height="64" rx="14" fill="url(#gBrand)" filter="url(#glow)"/>
        <text x="75" y="28" text-anchor="middle" font-size="12.5" font-weight="750" fill="#fff">LLM Adapter</text>
        <text x="75" y="46" text-anchor="middle" font-size="9.5" fill="#dbe6ff">one interface · swap freely</text></g>
      <text x="240" y="218" text-anchor="middle" font-size="10.5" fill="${C.mute}">Any OpenAI-compatible provider — no vendor lock-in, set two env vars</text></svg>`;
  };

  /* ---- Integrations hub ---- */
  DIAGRAMS.integrations = () => {
    const src = [["Gmail",C.rose,40],["Slack",C.violet,95],["WhatsApp",C.emerald,150],["Outlook",C.brand,205]];
    let out = src.map((s,i)=>`<g transform="translate(14,${s[2]})"><rect width="118" height="38" rx="10" fill="${C.surf}" stroke="${C.border}"/>
      <circle cx="20" cy="19" r="8" fill="${s[1]}"/><text x="36" y="24" font-size="11.5" font-weight="650" fill="${C.text}">${s[0]}</text>
      <path id="ig${i}" d="M132,19 C220,19 220,135 300,135" stroke="${s[1]}" stroke-width="1.6" fill="none" opacity="0.45"/>${flowDots(`ig${i}`,s[1],1,2+i*0.2)}</g>`).join("");
    return `<svg viewBox="0 0 540 270" role="img" aria-label="Integration hub">${defs}${out}
      <g transform="translate(300,105)"><rect width="160" height="62" rx="14" fill="url(#gBrand)" filter="url(#glow)"/>
      <text x="80" y="27" text-anchor="middle" font-size="12.5" font-weight="750" fill="#fff">Commitment Engine</text>
      <text x="80" y="45" text-anchor="middle" font-size="9.5" fill="#dbe6ff">extract · dedupe · track</text></g>
      <path id="igo" d="M460,136 C500,136 500,136 524,136" stroke="${C.teal}" stroke-width="2" fill="none"/>${flowDots("igo",C.teal,2,1.5)}
      <text x="270" y="258" text-anchor="middle" font-size="10.5" fill="${C.mute}">Conversations flow in from everywhere — commitments flow out to one place</text></svg>`;
  };

  /* ---- Data domains ---- */
  DIAGRAMS.dataModel = () => {
    const groups = [
      { t: "Memory", m: "Commitment · Person · Client · Project", c: C.brand },
      { t: "Knowledge", m: "KnowledgeNode · KnowledgeEdge", c: C.teal },
      { t: "Comms", m: "EmailThread · SlackMessage · Meeting", c: C.violet },
      { t: "Trust", m: "AIOutput · AuditLog · ApprovalRequest", c: C.amber },
      { t: "Money", m: "Invoice · PaymentHistory", c: C.emerald },
      { t: "Foresight", m: "Prediction · AnalyticsSnapshot", c: C.rose },
    ];
    let out = groups.map((g, i) => {
      const x = 14 + (i % 3) * 200, y = 20 + Math.floor(i / 3) * 110;
      return `<g transform="translate(${x},${y})"><rect width="186" height="92" rx="13" fill="${C.surf}" stroke="${g.c}" stroke-width="1.5"/>
        <rect width="186" height="92" rx="13" fill="${g.c}" opacity="0.05"/>
        <circle cx="24" cy="26" r="9" fill="${g.c}" opacity="0.2"/><circle cx="24" cy="26" r="4" fill="${g.c}"/>
        <text x="42" y="31" font-size="13.5" font-weight="750" fill="${C.text}">${g.t}</text>
        <text x="16" y="58" font-size="9.7" fill="${C.mute}">${g.m.split(" · ").slice(0,2).join(" · ")}</text>
        <text x="16" y="74" font-size="9.7" fill="${C.mute}">${g.m.split(" · ").slice(2).join(" · ")}</text></g>`;
    }).join("");
    return `<svg viewBox="0 0 614 252" role="img" aria-label="Data domains">${defs}${out}
      <text x="307" y="246" text-anchor="middle" font-size="10.5" fill="${C.mute}">33 Prisma models across 6 domains — additive, tenant-scoped, Postgres-native</text></svg>`;
  };

  /* ---- Meeting pipe ---- */
  DIAGRAMS.meeting = () => `
  <svg viewBox="0 0 600 180" role="img" aria-label="Meeting intelligence pipeline">
    ${defs}
    ${["Transcript","Commitments","Decisions","Follow-ups"].map((t,i)=>{
      if(i===0) return `<g transform="translate(14,55)"><rect width="130" height="70" rx="12" fill="${C.surf3}" stroke="${C.border}"/>
        <text x="65" y="30" text-anchor="middle" font-size="12" font-weight="700" fill="${C.soft}">${t}</text>
        <text x="65" y="48" text-anchor="middle" font-size="9.5" fill="${C.mute}">Zoom · Meet · upload</text></g>`;
      const y = 18 + (i-1)*52;
      return `<g transform="translate(420,${y})"><rect width="166" height="40" rx="10" fill="${C.surf}" stroke="${C.border}"/>
        <circle cx="20" cy="20" r="7" fill="${[C.emerald,C.brand,C.violet][i-1]}"/><text x="36" y="24" font-size="11" font-weight="650" fill="${C.text}">${t}</text>
        <animate attributeName="opacity" values="0;1" dur="0.5s" begin="${0.6+i*0.2}s" fill="freeze"/></g>`;
    }).join("")}
    <g transform="translate(220,70)"><circle r="40" fill="url(#gBrand)" opacity="0.12"/><circle r="30" fill="url(#gBrand)" filter="url(#glow)"/>
      <text y="4" text-anchor="middle" font-size="10.5" font-weight="750" fill="#fff">parse</text>
      <text y="52" text-anchor="middle" font-size="10" fill="${C.mute}">AI structuring</text></g>
    <path id="mp0" d="M144,90 L190,90" stroke="${C.brand}" stroke-width="2" fill="none"/>${flowDots("mp0",C.brand,2,1.4)}
    <path id="mp1" d="M250,90 C340,90 340,38 418,38" stroke="${C.teal}" stroke-width="1.8" fill="none" opacity="0.6"/>${flowDots("mp1",C.teal,1,1.8)}
    <path id="mp2" d="M250,90 C340,90 340,90 418,90" stroke="${C.teal}" stroke-width="1.8" fill="none" opacity="0.6"/>${flowDots("mp2",C.teal,1,1.8)}
    <path id="mp3" d="M250,90 C340,90 340,142 418,142" stroke="${C.teal}" stroke-width="1.8" fill="none" opacity="0.6"/>${flowDots("mp3",C.teal,1,1.8)}
  </svg>`;

  /* ---- Confidence meter (standalone) ---- */
  DIAGRAMS.confidence = () => `
  <svg viewBox="0 0 360 120" role="img" aria-label="Confidence meter">
    ${defs}
    <text x="14" y="24" font-size="12" font-weight="700" fill="${C.text}">Extraction confidence</text>
    <rect x="14" y="36" width="332" height="16" rx="8" fill="${C.surf3}"/>
    <rect x="14" y="36" width="0" height="16" rx="8" fill="url(#gTeal)"><animate attributeName="width" values="0;292" dur="2s" fill="freeze" repeatCount="indefinite"/></rect>
    <text x="14" y="78" font-size="22" font-weight="800" fill="${C.teal}">88<tspan font-size="13" fill="${C.mute}">%</tspan></text>
    <text x="120" y="78" font-size="11" fill="${C.soft}">→ above threshold, auto-applied</text>
    <text x="14" y="100" font-size="10.5" fill="${C.mute}">Below your threshold, it lands in the Review Queue for a human.</text>
  </svg>`;

  window.DIAGRAMS = DIAGRAMS;
})();
