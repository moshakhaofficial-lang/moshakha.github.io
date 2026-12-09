/**
 * Generates the site's original explainer diagrams as WebP.
 *
 * These are drawn rather than photographed on purpose: the articles explain
 * specs and technique, which a stock photo of a shiny car cannot illustrate.
 * They are also our own assets, with no licence attached.
 *
 * Run: node scripts/make-diagrams.mjs
 */
import sharp from 'sharp';
import { mkdir, writeFile } from 'node:fs/promises';

const OUT = 'src/assets/images';
const PUBLIC_OUT = 'public/diagrams';
const DATA_DIR = 'src/data';
const W = 1200, H = 675;

// Field Manual palette — mirrors src/styles/global.css so diagrams and page
// share one set of colors.
const C = {
  bg: '#f7f6f2', card: '#ffffff', ink: '#16181a', ink2: '#4a5157', ink3: '#6c737a',
  line: '#dcdad2', brand: '#c4451e', brandLight: '#fbede8', accent: '#a8792f',
  good: '#1b6e4a', goodBg: '#edf6f1', bad: '#a3302b', badBg: '#fbeeed',
};

const F = `-apple-system, 'Helvetica Neue', Helvetica, Arial, sans-serif`;

const frame = (title, sub, body) => `
<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img">
  <title>${title}</title><desc>${sub}</desc>
  <rect width="${W}" height="${H}" fill="${C.bg}"/>
  <rect x="0" y="0" width="${W}" height="6" fill="${C.brand}"/>
  <text x="56" y="74" font-family="${F}" font-size="34" font-weight="700" fill="${C.ink}">${title}</text>
  <text x="56" y="108" font-family="${F}" font-size="19" fill="${C.ink3}">${sub}</text>
  ${body}
  <text x="${W - 56}" y="${H - 30}" text-anchor="end" font-family="${F}" font-size="16" font-weight="700" fill="${C.ink3}" letter-spacing="3">MOSHAKHA</text>
</svg>`;

/** Repeating pile shapes for a towel cross-section. */
function pile(kind, x, y, w, h, color) {
  let s = '';
  if (kind === 'twisted') {
    for (let i = 0; i < 26; i++) {
      const px = x + 6 + i * ((w - 12) / 26);
      s += `<path d="M${px} ${y + h} q6 -${h * 0.55} 0 -${h * 0.85} q-6 -${h * 0.18} 2 -${h * 0.3}"
            stroke="${color}" stroke-width="4" fill="none" stroke-linecap="round"/>`;
    }
  } else if (kind === 'plush') {
    for (let i = 0; i < 40; i++) {
      const px = x + 5 + i * ((w - 10) / 40);
      const jitter = (i % 5) * 4;
      s += `<line x1="${px}" y1="${y + h}" x2="${px + (i % 3) - 1}" y2="${y + h - (h * 0.78) + jitter}"
            stroke="${color}" stroke-width="3.4" stroke-linecap="round"/>`;
    }
  } else if (kind === 'waffle') {
    const cell = (w - 12) / 7;
    for (let i = 0; i < 7; i++) {
      const px = x + 6 + i * cell;
      s += `<rect x="${px + 3}" y="${y + h - h * 0.42}" width="${cell - 6}" height="${h * 0.42}"
            fill="none" stroke="${color}" stroke-width="3.5" rx="2"/>`;
    }
  }
  return s;
}


/** librsvg has no foreignObject support, so wrap text into <text> lines manually. */
function wrap(text, x, y, maxChars, size, fill, lh = 1.45) {
  const clean = String(text).replace(/<\/?b>/g, '');
  const words = clean.split(' ');
  const lines = [];
  let cur = '';
  for (const w of words) {
    if ((cur + ' ' + w).trim().length > maxChars) { lines.push(cur.trim()); cur = w; }
    else cur += ' ' + w;
  }
  if (cur.trim()) lines.push(cur.trim());
  return lines.map((l, i) =>
    `<text x="${x}" y="${y + i * size * lh}" font-family="${F}" font-size="${size}" fill="${fill}">${l}</text>`
  ).join('');
}

const diagrams = {};

/* ---------- 1. Weave types ---------- */
{
  const cols = [
    { k: 'twisted', name: 'Twisted loop', use: 'Drying panels', note: 'Loops pull water up into the pile — the towel glides', ok: true },
    { k: 'plush', name: 'Plush / high pile', use: 'Wax + sealant removal', note: 'Soft and deep, but saturates sooner', ok: true },
    { k: 'waffle', name: 'Waffle weave', use: 'Glass', note: 'Thin and low-lint — poor at drying a whole car', ok: true },
  ];
  let body = '';
  cols.forEach((c, i) => {
    const x = 56 + i * 366, w = 330;
    body += `<rect x="${x}" y="150" width="${w}" height="400" rx="14" fill="${C.card}" stroke="${C.line}" stroke-width="2"/>
      <text x="${x + 24}" y="192" font-family="${F}" font-size="22" font-weight="700" fill="${C.ink}">${c.name}</text>
      <rect x="${x + 24}" y="300" width="${w - 48}" height="26" fill="${C.ink2}" rx="3"/>
      ${pile(c.k, x + 24, 214, w - 48, 86, C.brand)}
      <text x="${x + 24}" y="368" font-family="${F}" font-size="13" font-weight="700" fill="${C.brand}" letter-spacing="1.2">BEST FOR</text>
      <text x="${x + 24}" y="396" font-family="${F}" font-size="20" font-weight="600" fill="${C.ink}">${c.use}</text>
      ${wrap(c.note, x + 24, 434, 34, 16, C.ink2)}`;
  });
  diagrams['weave-types'] = frame('Microfiber weave types', 'The spec that matters more than GSM — matched to the job each one actually does', body);
}

/* ---------- 2. GSM ladder ---------- */
{
  const rows = [
    { r: '200–350', job: 'Glass, mirrors, final buff', bad: 'No capacity for drying panels', pct: 0.18 },
    { r: '350–500', job: 'Interiors, door shuts, general purpose', bad: 'Too thin to dry a whole car', pct: 0.32 },
    { r: '500–800', job: 'All-rounder — wax removal, quick detailer', bad: 'Streaks on glass', pct: 0.5 },
    { r: '800–1200', job: 'Drying panels — the sweet spot', bad: 'Clumsy on tight areas', pct: 0.75 },
    { r: '1200–1600+', job: 'Large SUVs, trucks, two cars back to back', bad: 'Wrong for glass and interiors', pct: 1.0 },
  ];
  let body = `<text x="56" y="168" font-family="${F}" font-size="13" font-weight="700" fill="${C.ink3}" letter-spacing="1.2">GSM</text>
    <text x="230" y="168" font-family="${F}" font-size="13" font-weight="700" fill="${C.good}" letter-spacing="1.2">RIGHT JOB</text>
    <text x="740" y="168" font-family="${F}" font-size="13" font-weight="700" fill="${C.bad}" letter-spacing="1.2">WRONG JOB</text>`;
  rows.forEach((row, i) => {
    const y = 186 + i * 78;
    const barW = 120 * row.pct;
    body += `<rect x="56" y="${y}" width="1088" height="66" rx="10" fill="${C.card}" stroke="${C.line}" stroke-width="2"/>
      <rect x="72" y="${y + 40}" width="${barW}" height="12" rx="3" fill="${C.brand}" opacity="${0.4 + row.pct * 0.6}"/>
      <text x="72" y="${y + 30}" font-family="${F}" font-size="19" font-weight="700" fill="${C.ink}">${row.r}</text>
      <text x="230" y="${y + 40}" font-family="${F}" font-size="18" fill="${C.ink}">${row.job}</text>
      <text x="740" y="${y + 40}" font-family="${F}" font-size="17" fill="${C.ink3}">${row.bad}</text>`;
  });
  diagrams['gsm-scale'] = frame('What GSM is actually for', 'GSM measures density, not quality — the right number depends entirely on the task', body);
}

/* ---------- 3. Mitt vs sponge ---------- */
{
  const panel = (x, title, ok, desc) => {
    const col = ok ? C.good : C.bad, bg = ok ? C.goodBg : C.badBg;
    let grit = '';
    if (ok) {
      // grit lifted up into the pile, away from paint
      for (let i = 0; i < 7; i++) grit += `<circle cx="${x + 60 + i * 62}" cy="${300 - (i % 3) * 22}" r="7" fill="${col}"/>`;
      for (let i = 0; i < 30; i++) {
        const px = x + 36 + i * ((470 - 72) / 30);
        grit += `<line x1="${px}" y1="360" x2="${px + (i % 3) - 1}" y2="286" stroke="${C.brand}" stroke-width="3.4" stroke-linecap="round"/>`;
      }
    } else {
      // grit pinned against the paint by a flat face
      grit += `<rect x="${x + 32}" y="286" width="438" height="74" rx="8" fill="#f0dcbc" stroke="${C.accent}" stroke-width="3"/>`;
      for (let i = 0; i < 7; i++) grit += `<circle cx="${x + 60 + i * 62}" cy="372" r="7" fill="${col}"/>`;
    }
    return `<rect x="${x}" y="150" width="502" height="400" rx="14" fill="${C.card}" stroke="${col}" stroke-width="2.5"/>
      <rect x="${x}" y="150" width="502" height="52" rx="14" fill="${bg}"/>
      <rect x="${x}" y="188" width="502" height="14" fill="${bg}"/>
      <text x="${x + 24}" y="184" font-family="${F}" font-size="22" font-weight="700" fill="${col}">${title}</text>
      ${grit}
      <rect x="${x + 32}" y="380" width="438" height="22" fill="${C.ink2}" rx="3"/>
      <text x="${x + 32}" y="424" font-family="${F}" font-size="13" font-weight="700" fill="${C.ink3}" letter-spacing="1.2">PAINT SURFACE</text>
      ${wrap(desc, x + 24, 462, 46, 17, C.ink2)}`;
  };
  const body =
    panel(56, 'Wash mitt — grit lifted away', true,
      'Deep pile draws particles <b>up and away</b> from the contact surface, where they stay suspended until you rinse.') +
    panel(642, 'Sponge — grit trapped against paint', false,
      'A flat, closed face has nowhere to put the grit except <b>between the sponge and your clear coat</b>. Every pass drags it.');
  diagrams['mitt-vs-sponge'] = frame('Why a sponge causes swirl marks', 'The difference is structural — not a matter of being careful enough', body);
}

/* ---------- 4. Two bucket method ---------- */
{
  const bucket = (x, label, color, sub) => `
    <path d="M${x} 250 L${x + 24} 430 L${x + 156} 430 L${x + 180} 250 Z" fill="${C.card}" stroke="${color}" stroke-width="3"/>
    <path d="M${x + 8} 300 L${x + 26} 424 L${x + 154} 424 L${x + 172} 300 Z" fill="${color}" opacity="0.16"/>
    <ellipse cx="${x + 90}" cy="250" rx="90" ry="16" fill="${C.card}" stroke="${color}" stroke-width="3"/>
    <rect x="${x + 26}" y="404" width="128" height="10" rx="3" fill="${color}" opacity="0.55"/>
    <text x="${x + 90}" y="466" text-anchor="middle" font-family="${F}" font-size="21" font-weight="700" fill="${C.ink}">${label}</text>
    <text x="${x + 90}" y="492" text-anchor="middle" font-family="${F}" font-size="16" fill="${C.ink3}">${sub}</text>`;
  const body = `
    ${bucket(150, 'SOAP', C.brand, 'Load the mitt here')}
    ${bucket(830, 'RINSE', C.ink3, 'Release grit here')}
    <path d="M400 300 q200 -70 400 0" stroke="${C.accent}" stroke-width="5" fill="none" marker-end="url(#a)"/>
    <path d="M800 400 q-200 70 -400 0" stroke="${C.brand}" stroke-width="5" fill="none" marker-end="url(#b)"/>
    <defs>
      <marker id="a" markerWidth="12" markerHeight="12" refX="9" refY="6" orient="auto"><path d="M0 0 L12 6 L0 12 z" fill="${C.accent}"/></marker>
      <marker id="b" markerWidth="12" markerHeight="12" refX="9" refY="6" orient="auto"><path d="M0 0 L12 6 L0 12 z" fill="${C.brand}"/></marker>
    </defs>
    <text x="600" y="268" text-anchor="middle" font-family="${F}" font-size="17" font-weight="600" fill="${C.accent}">1. Wash one panel</text>
    <text x="600" y="452" text-anchor="middle" font-family="${F}" font-size="17" font-weight="600" fill="${C.brand}">2. Rinse before reloading</text>
    <rect x="150" y="540" width="900" height="52" rx="10" fill="${C.brandLight}"/>
    <text x="600" y="573" text-anchor="middle" font-family="${F}" font-size="18" font-weight="600" fill="${C.brand}">Grit guards in both buckets keep settled dirt from being stirred back up</text>`;
  diagrams['two-bucket-method'] = frame('The two-bucket method', 'The single highest-impact habit in the entire wash process', body);
}

/* ---------- 5. Microfiber laundry do / don't ---------- */
{
  const item = (x, y, ok, text) => `
    <circle cx="${x + 18}" cy="${y - 6}" r="15" fill="${ok ? C.goodBg : C.badBg}" stroke="${ok ? C.good : C.bad}" stroke-width="2"/>
    <text x="${x + 18}" y="${y}" text-anchor="middle" font-family="${F}" font-size="17" font-weight="700" fill="${ok ? C.good : C.bad}">${ok ? '✓' : '✕'}</text>
    <text x="${x + 46}" y="${y}" font-family="${F}" font-size="18" fill="${C.ink}">${text}</text>`;
  let body = `
    <rect x="56" y="150" width="530" height="400" rx="14" fill="${C.card}" stroke="${C.good}" stroke-width="2.5"/>
    <text x="86" y="196" font-family="${F}" font-size="23" font-weight="700" fill="${C.good}">Do</text>
    <rect x="614" y="150" width="530" height="400" rx="14" fill="${C.card}" stroke="${C.bad}" stroke-width="2.5"/>
    <text x="644" y="196" font-family="${F}" font-size="23" font-weight="700" fill="${C.bad}">Don't</text>`;
  const dos = ['Wash cold or warm, max 40°C', 'Air dry, or tumble on low heat', 'Wash microfiber alone', 'Separate glass, paint, wax, wheels', 'Use plain detergent, sparingly', 'Strip wash with white vinegar'];
  const donts = ['Wash hot — it melts split fibers', 'Tumble dry on high heat', 'Mix with cotton — lint transfers', 'Wash all towel types together', 'Use fabric softener, ever', 'Use dryer sheets'];
  dos.forEach((t, i) => { body += item(86, 250 + i * 50, true, t); });
  donts.forEach((t, i) => { body += item(644, 250 + i * 50, false, t); });
  diagrams['microfiber-laundry'] = frame('Microfiber laundry rules', 'Laundering habits affect towel life more than what you paid for the towel', body);
}

/* ---------- 6. 500 vs 800 GSM ---------- */
{
  const col = (x, gsm, pileH, jobs, weak) => `
    <rect x="${x}" y="150" width="502" height="400" rx="14" fill="${C.card}" stroke="${C.line}" stroke-width="2"/>
    <text x="${x + 28}" y="200" font-family="${F}" font-size="30" font-weight="700" fill="${C.brand}">${gsm}</text>
    ${pile('plush', x + 28, 300 - pileH, 446, pileH, C.brand)}
    <rect x="${x + 28}" y="300" width="446" height="22" fill="${C.ink2}" rx="3"/>
    <text x="${x + 28}" y="358" font-family="${F}" font-size="13" font-weight="700" fill="${C.good}" letter-spacing="1.2">GOOD AT</text>
    ${wrap(jobs, x + 28, 384, 44, 17, C.ink)}
    <text x="${x + 28}" y="478" font-family="${F}" font-size="13" font-weight="700" fill="${C.bad}" letter-spacing="1.2">POOR AT</text>
    ${wrap(weak, x + 28, 504, 44, 17, C.ink2)}`;
  const body =
    col(56, '500 GSM', 58, 'Interiors, door shuts, general wiping, applying product', 'Drying a whole car') +
    col(642, '800 GSM', 108, 'Wax and sealant removal, quick detailer, light drying', 'Interiors, trim, anything tight');
  diagrams['500-vs-800-gsm'] = frame('500 GSM vs 800 GSM', 'Different tools — not better and worse', body);
}

/* ---------- 7. How swirl marks form ---------- */
{
  const body = `
    <rect x="56" y="150" width="1088" height="240" rx="14" fill="${C.card}" stroke="${C.line}" stroke-width="2"/>
    <rect x="88" y="330" width="1024" height="28" fill="${C.ink2}" rx="3"/>
    <text x="88" y="384" font-family="${F}" font-size="13" font-weight="700" fill="${C.ink3}" letter-spacing="1.2">CLEAR COAT</text>
    ${[0, 1, 2, 3, 4, 5].map(i => {
      const x = 150 + i * 165;
      return `<circle cx="${x}" cy="300" r="9" fill="${C.bad}"/>
        <path d="M${x} 330 q14 14 34 22" stroke="${C.bad}" stroke-width="3" fill="none" opacity="0.75"/>
        <text x="${x}" y="270" text-anchor="middle" font-family="${F}" font-size="15" fill="${C.ink3}">grit</text>`;
    }).join('')}
    <path d="M120 300 L1080 300" stroke="${C.accent}" stroke-width="4" stroke-dasharray="10 8" marker-end="url(#sw)"/>
    <defs><marker id="sw" markerWidth="12" markerHeight="12" refX="9" refY="6" orient="auto"><path d="M0 0 L12 6 L0 12 z" fill="${C.accent}"/></marker></defs>
    <text x="600" y="222" text-anchor="middle" font-family="${F}" font-size="19" font-weight="600" fill="${C.ink}">Each trapped particle cuts a shallow scratch as the towel or mitt is dragged across the panel</text>
    <rect x="56" y="418" width="352" height="132" rx="12" fill="${C.badBg}" stroke="${C.bad}" stroke-width="2"/>
    <text x="80" y="456" font-family="${F}" font-size="18" font-weight="700" fill="${C.bad}">Circular motion</text>
    <text x="80" y="486" font-family="${F}" font-size="16" fill="${C.ink2}">Overlapping arcs catch light</text>
    <text x="80" y="510" font-family="${F}" font-size="16" fill="${C.ink2}">from every angle — highly</text>
    <text x="80" y="534" font-family="${F}" font-size="16" fill="${C.ink2}">visible as swirls</text>
    <rect x="424" y="418" width="352" height="132" rx="12" fill="${C.goodBg}" stroke="${C.good}" stroke-width="2"/>
    <text x="448" y="456" font-family="${F}" font-size="18" font-weight="700" fill="${C.good}">Straight lines</text>
    <text x="448" y="486" font-family="${F}" font-size="16" fill="${C.ink2}">Parallel scratches catch</text>
    <text x="448" y="510" font-family="${F}" font-size="16" fill="${C.ink2}">light from one angle only —</text>
    <text x="448" y="534" font-family="${F}" font-size="16" fill="${C.ink2}">far less visible</text>
    <rect x="792" y="418" width="352" height="132" rx="12" fill="${C.brandLight}" stroke="${C.brand}" stroke-width="2"/>
    <text x="816" y="456" font-family="${F}" font-size="18" font-weight="700" fill="${C.brand}">Dark paint</text>
    <text x="816" y="486" font-family="${F}" font-size="16" fill="${C.ink2}">Doesn't swirl more than</text>
    <text x="816" y="510" font-family="${F}" font-size="16" fill="${C.ink2}">light paint. It just shows</text>
    <text x="816" y="534" font-family="${F}" font-size="16" fill="${C.ink2}">what is already there.</text>`;
  diagrams['swirl-marks'] = frame('How swirl marks form', 'Thousands of microscopic scratches, all catching light from a single point source', body);
}

/* ---------- 8. Towel-to-task map ---------- */
{
  const tasks = [
    ['Drying panels', '900–1200', 'Twisted loop', C.brand],
    ['Glass + mirrors', '300–400', 'Waffle / low pile', C.accent],
    ['Interior + trim', '350–500', 'Low pile, edgeless', C.good],
    ['Wax + sealant removal', '500–800', 'Plush', '#7c3aed'],
    ['Wheels + engine bay', 'Any', 'Dedicated, never reused on paint', C.bad],
  ];
  let body = `<text x="56" y="176" font-family="${F}" font-size="13" font-weight="700" fill="${C.ink3}" letter-spacing="1.2">JOB</text>
    <text x="520" y="176" font-family="${F}" font-size="13" font-weight="700" fill="${C.ink3}" letter-spacing="1.2">GSM</text>
    <text x="700" y="176" font-family="${F}" font-size="13" font-weight="700" fill="${C.ink3}" letter-spacing="1.2">WEAVE</text>`;
  tasks.forEach((t, i) => {
    const y = 196 + i * 82;
    body += `<rect x="56" y="${y}" width="1088" height="70" rx="10" fill="${C.card}" stroke="${C.line}" stroke-width="2"/>
      <rect x="56" y="${y}" width="7" height="70" rx="3" fill="${t[3]}"/>
      <text x="88" y="${y + 43}" font-family="${F}" font-size="20" font-weight="600" fill="${C.ink}">${t[0]}</text>
      <text x="520" y="${y + 43}" font-family="${F}" font-size="20" font-weight="700" fill="${t[3]}">${t[1]}</text>
      <text x="700" y="${y + 43}" font-family="${F}" font-size="18" fill="${C.ink2}">${t[2]}</text>`;
  });
  diagrams['towel-task-map'] = frame('One towel per job', 'Matching the towel to the task beats buying a more expensive towel', body);
}

/* ================= Generic reusable templates (batch 2) =================
   Three parameterized patterns cover the remaining informational articles
   without hand-authoring 14 bespoke layouts — same visual grammar as the
   batch-1 diagrams above, applied per article's actual mechanism. */

/** Two contrasting cards side by side. sides = [{label, color, bg, lines[]}, {...}] */
function twoColumn(title, sub, sides) {
  const colW = 502, gap = 84, startX = 56;
  const panel = (side, x) => {
    let s = `<rect x="${x}" y="150" width="${colW}" height="400" rx="14" fill="${C.card}" stroke="${side.color}" stroke-width="2.5"/>
      <rect x="${x}" y="150" width="${colW}" height="56" rx="14" fill="${side.bg}"/>
      <rect x="${x}" y="192" width="${colW}" height="14" fill="${side.bg}"/>
      <text x="${x + 26}" y="186" font-family="${F}" font-size="22" font-weight="700" fill="${side.color}">${side.label}</text>`;
    let y = 240;
    for (const line of side.lines) {
      s += `<circle cx="${x + 34}" cy="${y - 5}" r="4" fill="${side.color}"/>`;
      s += wrap(line, x + 52, y, 44, 17, C.ink2);
      y += 62;
    }
    return s;
  };
  const body = panel(sides[0], startX) + panel(sides[1], startX + colW + gap);
  return frame(title, sub, body);
}

/** Stacked ranked rows, each with a label, description and optional highlight. */
function ladder(title, sub, rows) {
  let body = '';
  rows.forEach((row, i) => {
    const y = 150 + i * (400 / rows.length);
    const rowH = 400 / rows.length - 10;
    const bg = row.highlight ? C.brandLight : C.card;
    const labelColor = row.highlight ? C.brand : C.ink;
    body += `<rect x="56" y="${y}" width="1088" height="${rowH}" rx="10" fill="${bg}" stroke="${row.highlight ? C.brand : C.line}" stroke-width="2"/>
      <text x="86" y="${y + rowH / 2 - 6}" font-family="${F}" font-size="20" font-weight="700" fill="${labelColor}">${row.label}</text>
      <text x="86" y="${y + rowH / 2 + 20}" font-family="${F}" font-size="16" fill="${C.ink2}">${row.desc}</text>
      ${row.note ? `<text x="1058" y="${y + rowH / 2 + 7}" text-anchor="end" font-family="${F}" font-size="15" font-weight="600" fill="${row.highlight ? C.brand : C.ink3}">${row.note}</text>` : ''}`;
  });
  return frame(title, sub, body);
}

/** Vertical numbered sequence — steps = [{label, desc}]. */
function steps(title, sub, items) {
  const rowH = 400 / items.length;
  let body = '';
  items.forEach((step, i) => {
    const y = 150 + i * rowH;
    const cy = y + rowH / 2;
    body += `<circle cx="100" cy="${cy}" r="22" fill="${C.brand}"/>
      <text x="100" y="${cy + 7}" text-anchor="middle" font-family="${F}" font-size="20" font-weight="700" fill="#fff">${i + 1}</text>`;
    if (i < items.length - 1) {
      body += `<line x1="100" y1="${cy + 22}" x2="100" y2="${y + rowH + rowH / 2 - 22}" stroke="${C.line}" stroke-width="3" stroke-dasharray="2 6"/>`;
    }
    body += `<text x="150" y="${cy - 6}" font-family="${F}" font-size="20" font-weight="700" fill="${C.ink}">${step.label}</text>
      ${wrap(step.desc, 150, cy + 20, 92, 16, C.ink2)}`;
  });
  return frame(title, sub, body);
}

diagrams['weave-vs-weight'] = twoColumn(
  'Weave vs weight, same GSM',
  'Twisted loop at 1200 GSM outperforms plush pile at the same weight — the weave decides how it releases water',
  [
    { label: 'Twisted loop', color: C.brand, bg: C.brandLight, lines: ['Loops pull water up into the pile', 'Keeps gliding as it saturates', 'The correct weave for drying panels'] },
    { label: 'Plush, same GSM', color: C.ink3, bg: '#f1f0ec', lines: ['Holds water nearer the surface', 'Saturates sooner at equal weight', 'Better suited to wax removal instead'] },
  ],
);

diagrams['jump-starter-published-specs'] = ladder(
  'What jump starter makers publish',
  '46 products, 4 brands, checked 29 October 2026 on each maker\u2019s own product pages',
  [
    { label: 'Headline amp figure', desc: 'On every product \u2014 but labeled four different ways across four brands', note: '46 of 46', highlight: true },
    { label: 'Rated engine size', desc: 'Liters of gas and diesel the unit claims to start. The figure you can actually compare', note: '30 of 46' },
    { label: 'Battery capacity (Wh or mAh)', desc: 'Stored energy \u2014 the number that would make packs comparable', note: '3 of 46' },
    { label: 'Cranking amps (SAE)', desc: 'The one standardised measurement. Published by nobody', note: '0 of 46', highlight: true },
  ],
);

diagrams['psi-max-vs-rated'] = twoColumn(
  'Two Sun Joe machines, two PSI bases',
  'Headline figures 1.5% apart. Rated pressure 35% apart. Both quoted from Sun Joe\u2019s own listings, 29 October 2026',
  [
    { label: 'SPX3000 \u2014 \u201c2030 PSI\u201d', color: C.good, bg: C.goodBg, lines: [
      'Headline figure: 2030 PSI',
      'Stated basis: certified rated \u2014 the same number',
      'Flow: 1.2 GPM, also certified rated',
      'Both figures share one basis, so PSI \u00d7 GPM is meaningful',
      'Listed at $169.00',
    ] },
    { label: 'GO \u2014 \u201c2000 PSI Max\u201d', color: C.bad, bg: C.badBg, lines: [
      'Headline figure: 2000 PSI max',
      'Rated pressure: 1500 PSI \u2014 25% lower',
      'Flow: 1.7 GPM max; rated flow not published',
      'Max pressure and max flow occur at different operating points',
      'Listed at $229.99',
    ] },
  ],
);

diagrams['loose-cargo-braking'] = twoColumn(
  'Why trunk cargo gets secured',
  'An object in a moving car is traveling at the car\u2019s speed. Braking changes the car\u2019s speed, not the object\u2019s',
  [
    { label: 'Loose in the load area', color: C.bad, bg: C.badBg, lines: [
      'Keeps moving forward when the car slows',
      'Travels until something stops it \u2014 seat back, or the cabin',
      'A full shopping bag carries real momentum',
      'Slides and tips on every corner in normal driving',
      'Noise is the symptom people notice; it is not the problem',
    ] },
    { label: 'Contained and anchored', color: C.good, bg: C.goodBg, lines: [
      'Compartments stop items sliding into each other',
      'Anchor straps or hooks tie the load to the car',
      'Heavy items belong low and forward, against the seat back',
      'Nothing above the seat line on a hatchback or SUV',
      'Tidiness is the side benefit, not the reason',
    ] },
  ],
);

diagrams['cabin-heat-sources'] = ladder(
  'What a windshield shade actually blocks',
  'Sunlight through glass is absorbed by interior surfaces, which then heat the air. The dashboard is the biggest target',
  [
    { label: 'Direct sun onto the dashboard', desc: 'The largest dark surface in the sun\u2019s path, and the one a windshield shade covers', note: 'What a shade blocks', highlight: true },
    { label: 'Sun through the side and rear glass', desc: 'Heats seats, door cards and the parcel shelf. A windshield shade does nothing here', note: 'Not covered' },
    { label: 'Heat already stored in the structure', desc: 'Metal, trim and seat foam release heat for a long time after the sun moves off', note: 'Not covered' },
    { label: 'Air with nowhere to go', desc: 'A sealed cabin traps what the surfaces give off. Cracking windows matters as much as shading', note: 'Not covered' },
  ],
);

diagrams['gsm-by-vehicle'] = ladder(
  'Matching GSM to vehicle size',
  '1600 GSM is correct for one of these and overkill for the other three',
  [
    { label: 'Hatchback, small sedan', desc: 'Around 900 GSM — anything heavier fights you around mirrors and badges', highlight: false },
    { label: 'Mid-size sedan, small SUV', desc: '900–1200 GSM twisted loop is the comfortable range', highlight: false },
    { label: 'Full-size SUV, truck', desc: '1200–1600 GSM starts to earn its capacity here', highlight: false },
    { label: 'Large SUV, van, two cars back to back', desc: '1600 GSM+ genuinely pays off — real capacity, real use case', highlight: true, note: 'Right tool' },
  ],
);

diagrams['saturation-mechanic'] = twoColumn(
  'One large towel vs two medium',
  'A large towel saturates as a single unit — once full, the whole thing is out of service',
  [
    { label: 'One large towel', color: C.bad, bg: C.badBg, lines: ['Saturates as one piece', 'No dry section to switch to', 'Hard to wring fully by hand'] },
    { label: 'Two medium towels', color: C.good, bg: C.goodBg, lines: ['Swap to a dry one mid-job', 'Each wrings out easily', 'A dropped towel still leaves a spare'] },
  ],
);

diagrams['coating-scope'] = twoColumn(
  'What a ceramic coating actually protects',
  'A layer measured in microns changes how dirt releases — it does not toughen the paint underneath',
  [
    { label: 'What it helps with', color: C.good, bg: C.goodBg, lines: ['Contamination bonds less readily', 'Faster, easier washing', 'Water sheets off, fewer spots'] },
    { label: 'What it does not stop', color: C.bad, bg: C.badBg, lines: ['Swirl marks from bad washing', 'Stone chips and key scratches', 'Automatic car wash brushes'] },
  ],
);

diagrams['two-towel-glass'] = steps(
  'The two-towel method for glass',
  'Almost all residual streaking disappears at step two',
  [
    { label: 'Damp towel, low pile', desc: 'Spray cleaner onto the towel, not the glass, and clean the surface' },
    { label: 'Dry towel, immediately after', desc: 'Buff before the cleaner evaporates — this removes what the first towel left behind' },
  ],
);

diagrams['towel-count-by-job'] = ladder(
  'How many towels, by job',
  'Running out mid-wash is when people start reusing towels they should not',
  [
    { label: 'Drying panels', desc: '1–2 towels, 900–1200 GSM twisted loop' },
    { label: 'Glass, inside and out', desc: '2 towels, 300–400 GSM low pile' },
    { label: 'Interior + door shuts', desc: '2–3 towels, 350–500 GSM' },
    { label: 'Wheels — dedicated, never reused', desc: '1–2 towels, any spec, marked and separate', highlight: true, note: 'Never touches paint' },
  ],
);

diagrams['interior-order'] = steps(
  'Cleaning a car interior in order',
  'Doing this out of order means redoing the surfaces you already finished',
  [
    { label: 'Empty it', desc: 'Everything out — mats, bottles, door pocket contents' },
    { label: 'Dry work, top down', desc: 'Dust and vacuum from the headliner downward' },
    { label: 'Hard surfaces', desc: 'Dashboard, door cards, console, trim' },
    { label: 'Fabric or leather', desc: 'Seats and carpet, after the hard surfaces are done' },
    { label: 'Glass, always last', desc: 'Anything done afterwards will mist or splash it' },
  ],
);

diagrams['waterless-vs-rinseless'] = ladder(
  'How dirty is too dirty for waterless',
  'The honest test: run a finger across a panel — visible dirt means rinse the car instead',
  [
    { label: 'Light dust, few dry days', desc: 'Waterless spray + towels is safe here' },
    { label: 'Light road film', desc: 'Rinseless — a bucket of dilute solution carries grit away' },
    { label: 'Rain film, visible dirt', desc: 'Needs a full two-bucket wash, not a spray product', highlight: true, note: 'Full wash' },
    { label: 'Mud, salt, bonded grime', desc: 'Full wash only — no spray product has enough lubrication' },
  ],
);

diagrams['contamination-chain'] = steps(
  'Why wheel tools never touch paint',
  'Brake dust is metallic — this is not a rinsing problem, it is a permanent separation rule',
  [
    { label: 'Brake dust on the wheel', desc: 'Hot metallic particles, sometimes partially bonded on contact' },
    { label: 'Picked up by a mitt or brush', desc: 'Particles embed in the pile and stay through a normal rinse' },
    { label: 'That tool touches paint', desc: 'Metal is dragged across the clear coat under hand pressure — scratches' },
  ],
);

diagrams['sidewall-vs-placard'] = twoColumn(
  'Sidewall max vs door placard',
  'One of these is your target pressure. The other is a warning label.',
  [
    { label: 'Tire sidewall', color: C.ink3, bg: '#f1f0ec', lines: ['The tire’s maximum safe pressure', 'Not specific to your car', 'Inflating to this over-inflates most cars'] },
    { label: 'Door jamb placard', color: C.brand, bg: C.brandLight, lines: ['Set by the manufacturer for this car', 'Often differs front to rear', 'This is the number to use, checked cold'] },
  ],
);

diagrams['mat-material-contrast'] = twoColumn(
  'Rubber and carpet need opposite treatment',
  'Cleaning a rubber liner like carpet leaves it chalky; soaking a carpet mat like rubber saturates it',
  [
    { label: 'Rubber / TPE liners', color: C.brand, bg: C.brandLight, lines: ['Rubber-specific cleaner, stiff brush', 'Rinse thoroughly, no residue left in tread', 'Never a gloss dressing — slip hazard'] },
    { label: 'Carpet mats', color: C.ink3, bg: '#f1f0ec', lines: ['Minimal moisture, extraction not soaking', 'Backing holds water you cannot see', 'Can take a full day to dry properly'] },
  ],
);

diagrams['jump-start-sequence'] = steps(
  'Jump start connection order',
  'The last connection is the one that can spark — make it away from the battery',
  [
    { label: 'Red to dead battery, positive', desc: 'Circuit is not complete yet — nothing to spark' },
    { label: 'Red to donor or pack, positive', desc: 'Still no complete circuit' },
    { label: 'Black to donor negative', desc: 'One connection left' },
    { label: 'Black to chassis earth, away from the battery', desc: 'This is the connection that can spark — keep it clear of the battery, which vents hydrogen' },
  ],
);

diagrams['clay-lubrication'] = twoColumn(
  'The lubrication rule for claying',
  'Being sparing with lubricant is the single most common cause of clay marring',
  [
    { label: 'Dry or under-lubricated', color: C.bad, bg: C.badBg, lines: ['Clay grabs at the paint', 'Extracted grit drags across the surface', 'This is how claying marrs paint'] },
    { label: 'Properly lubricated', color: C.good, bg: C.goodBg, lines: ['Clay floats on a wet film', 'Glides once the section is clear', 'Visibly wet panel, the whole time'] },
  ],
);

diagrams['streak-diagnosis'] = ladder(
  'Diagnosing a streaking towel',
  'Three causes account for nearly all of it — check in this order',
  [
    { label: 'Water beads instead of soaking in', desc: 'Fabric softener or dryer sheet contamination — strip wash it' },
    { label: 'Only glass streaks, paint is fine', desc: 'Too much pile for a smooth surface — switch to 300–400 GSM' },
    { label: 'Streaks everywhere, used for wax before', desc: 'Product carried over from another job — launder categories separately', highlight: true, note: 'Sort by job' },
  ],
);

// ---------------------------------------------------------------------------
// Batch 3 — diagrams for the September expansion, plus backfill for the six
// August articles that shipped without a hero image.
// ---------------------------------------------------------------------------

diagrams['leather-vs-vinyl-test'] = twoColumn(
  'Most "leather" seats are coated vinyl',
  'The water-drop test tells you which product you actually need',
  [
    { label: 'Coated / vinyl surface', color: C.ink2, bg: C.bg, lines: ['A water drop sits on top and beads', 'Uniform grain — repeats panel to panel', 'Needs a pH-neutral interior cleaner', 'Conditioner cannot soak in anyway'] },
    { label: 'Uncoated / aniline leather', color: C.brand, bg: C.brandLight, lines: ['A water drop darkens and soaks in', 'Grain varies naturally across the hide', 'Rare in mass-market cars', 'This is the surface that needs feeding'] },
  ],
);

diagrams['winter-paint-priorities'] = ladder(
  'Winter paint protection, in order of return',
  'Rinsing frequency beats every product decision you can make',
  [
    { label: 'Rinse salt off regularly', desc: 'Removes the corrosive agent — nothing else matters as much', highlight: true, note: 'Do this first' },
    { label: 'Cover the underbody and arches', desc: 'Where salt collects and sits unseen for months' },
    { label: 'Then worry about wax or sealant', desc: 'Helps grime release — it does not stop salt already sitting there' },
  ],
);

diagrams['cold-weather-drying'] = ladder(
  'Why cars refreeze after a winter wash',
  'The water that causes trouble is not on the paint',
  [
    { label: 'Door and boot seals hold water', desc: 'It refreezes overnight and glues the door shut by morning', highlight: true, note: 'The real problem' },
    { label: 'Locks, handles and mirror housings', desc: 'Small trapped volumes freeze first and fastest' },
    { label: 'Paint dries fine on its own', desc: 'Flat panels shed and evaporate — they are not the failure point' },
  ],
);

diagrams['quick-detailer-limits'] = twoColumn(
  'Quick detailer: the dry-panel warning',
  'The same spray is safe or abrasive depending on what is under it',
  [
    { label: 'Safe use', color: C.good, bg: C.goodBg, lines: ['Panel already washed and clean', 'Light dust or fresh fingerprints', 'Plenty of product, clean plush towel', 'Wiping a lubricated surface'] },
    { label: 'Causes marring', color: C.bad, bg: C.badBg, lines: ['Spraying onto a visibly dirty panel', 'Grit still sitting on the paint', 'Too little product to lubricate', 'You are sanding, not cleaning'] },
  ],
);

diagrams['wheel-coating-payoff'] = twoColumn(
  'Coating wheels returns more than coating paint',
  'Same product, very different amount of work saved',
  [
    { label: 'Coated paint', color: C.ink2, bg: C.bg, lines: ['Contamination is mostly dust and rain', 'Washing was already straightforward', 'Gain is gloss and easier drying'] },
    { label: 'Coated wheels', color: C.brand, bg: C.brandLight, lines: ['Hot brake dust bonds to bare finish', 'Was the hardest part of every wash', 'Grime releases instead of etching in', 'Biggest labour saving on the car'] },
  ],
);

diagrams['interior-cleaner-strength'] = ladder(
  'Match cleaner strength to the surface',
  'All-purpose cleaner is the usual cause of a ruined dashboard',
  [
    { label: 'Dashboard, door cards, screens', desc: 'Interior detailer only — diluted APC still hazes and dries plastics' },
    { label: 'Fabric seats and carpet', desc: 'APC at fabric dilution, agitated and extracted' },
    { label: 'Rubber mats, sills, engine bay', desc: 'Full-strength APC is fine here — nothing delicate to damage', highlight: true, note: 'Safe zone' },
  ],
);

diagrams['third-bucket-value'] = ladder(
  'Is a third wash bucket worth it?',
  'What each bucket you add actually removes from the paint',
  [
    { label: 'One bucket', desc: 'Grit goes straight back onto the mitt and the paint' },
    { label: 'Two buckets, both with grit guards', desc: 'Rinse bucket captures nearly all of it — the big win', highlight: true, note: 'The real jump' },
    { label: 'Third bucket for wheels', desc: 'Keeps brake dust out of the paint water — worth it' },
    { label: 'Third bucket for paint only', desc: 'Marginal once bucket two has a grit guard' },
  ],
);

diagrams['pet-hair-sequence'] = steps(
  'Removing pet hair, in the order that works',
  'Vacuuming first fails — hair is woven into the pile, not sitting on it',
  [
    { label: 'Agitate the hair loose first', desc: 'A rubber brush, pumice block or gloved hand rolls woven hair up out of the pile. Suction alone cannot lift what is wrapped around the fibers.' },
    { label: 'Work in one direction', desc: 'Sweeping back and forth re-embeds what you just lifted. Pull consistently toward one edge so the hair gathers into a removable clump.' },
    { label: 'Collect the clumps by hand', desc: 'Lift the gathered piles out before vacuuming — they will otherwise clog a small handheld vacuum immediately.' },
    { label: 'Then vacuum the remainder', desc: 'Now the vacuum is picking up loose hair and grit rather than fighting the carpet, which is what it is actually good at.' },
  ],
);

diagrams['iron-fallout-mechanism'] = steps(
  'What iron fallout remover actually does',
  'The purple bleed is a chemical reaction, not a marketing effect',
  [
    { label: 'Hot metal particles land on the surface', desc: 'Brake dust and rail dust embed into paint and wheel finishes while still hot enough to bond.' },
    { label: 'They rust in place', desc: 'Embedded iron oxidises, expands slightly and locks itself into the clear coat — washing cannot lift it.' },
    { label: 'The remover dissolves the iron', desc: 'A chelating agent reacts with the iron and turns visibly purple as it does. The color is the reaction, not a dye for show.' },
    { label: 'Rinse before it dries', desc: 'Left to dry, the dissolved iron simply redeposits. This is the step people skip.' },
  ],
);

diagrams['fabric-seat-sequence'] = steps(
  'Cleaning fabric seats without a wet seat for days',
  'Over-wetting is the mistake — foam pads underneath hold water for a week',
  [
    { label: 'Vacuum thoroughly first', desc: 'Any liquid applied before vacuuming turns loose grit into mud and works it deeper into the weave.' },
    { label: 'Mist the cleaner onto the brush, not the seat', desc: 'This is the whole trick. It puts cleaner where the agitation happens without soaking the foam beneath the fabric.' },
    { label: 'Agitate, then extract immediately', desc: 'A dry microfiber towel pressed firmly pulls the suspended dirt back out. Waiting lets it dry back into the fibers.' },
    { label: 'Ventilate until fully dry', desc: 'Doors open, or a fan. Fabric that stays damp inside a closed car is exactly how interiors start to smell.' },
  ],
);

diagrams['dashboard-glare-finish'] = twoColumn(
  'Why dressed dashboards cause windshield glare',
  'Finish matters more than the product category',
  [
    { label: 'Glossy dressing', color: C.bad, bg: C.badBg, lines: ['Reflects sunlight up into the glass', 'Worst in low winter sun', 'Also attracts and shows dust faster', 'Looks wet rather than new'] },
    { label: 'Matte / satin protectant', color: C.good, bg: C.goodBg, lines: ['Scatters light instead of reflecting it', 'Same UV protection as a gloss finish', 'Closer to the factory appearance', 'Buff off any excess either way'] },
  ],
);

diagrams['dish-soap-damage'] = twoColumn(
  'Dish soap vs car shampoo',
  'Both clean. Only one is designed to be safe on paint',
  [
    { label: 'Dish soap', color: C.bad, bg: C.badBg, lines: ['Degreaser — strips wax and sealant', 'Little lubrication, so grit drags', 'Alkaline, not pH-neutral', 'Fine for a bare-paint strip wash only'] },
    { label: 'Car shampoo', color: C.good, bg: C.goodBg, lines: ['pH-neutral, leaves protection intact', 'Thick suds lubricate the wash mitt', 'Formulated to rinse without residue', 'The lubrication is the actual product'] },
  ],
);

diagrams['bug-tar-sequence'] = steps(
  'Bugs and tar: soften, never scrub',
  'Both are bonded deposits — pressure is what causes the damage',
  [
    { label: 'Soak, do not attack', desc: 'A soaked microfiber laid over the area for several minutes softens bug residue far more safely than any amount of rubbing.' },
    { label: 'Use a dedicated solvent for tar', desc: 'Tar is petroleum-based and needs a solvent to release. Shampoo will not touch it and scrubbing just grinds it in.' },
    { label: 'Let dwell time do the work', desc: 'Apply, wait, then wipe with almost no pressure. If it needs force, it has not dwelled long enough.' },
    { label: 'Rewash and reprotect the area', desc: 'Solvents strip wax and sealant locally. That patch is now bare and needs protection back on it.' },
  ],
);

diagrams['tree-sap-timing'] = ladder(
  'Tree sap: how long it has been there decides the fix',
  'Sap hardens and then etches — the window matters',
  [
    { label: 'Fresh, still soft', desc: 'Warm soapy water and a soaked towel will lift it — no solvent needed', highlight: true, note: 'Easiest' },
    { label: 'Hardened but sitting on top', desc: 'Isopropyl alcohol or a dedicated remover, then reprotect the area' },
    { label: 'Etched into the clear coat', desc: 'A dull ring remains after removal — that is damage, and needs polishing' },
  ],
);

diagrams['wheel-cleaner-ph'] = ladder(
  'Wheel cleaner pH, and what it is safe on',
  'Acidic cleaners work fastest and ruin finishes fastest',
  [
    { label: 'pH-neutral', desc: 'Safe on every wheel finish including coated, polished and anodised', highlight: true, note: 'Default choice' },
    { label: 'Alkaline', desc: 'Stronger on brake dust and road film; fine on most painted wheels' },
    { label: 'Acidic', desc: 'Fast on heavy iron, but attacks polished, anodised and bare metal finishes' },
  ],
);

diagrams['tire-dressing-types'] = twoColumn(
  'Do tire dressings damage tires?',
  'The carrier matters — the dressing category does not',
  [
    { label: 'Solvent-based', color: C.bad, bg: C.badBg, lines: ['Can strip the tire\'s own antiozonants', 'Those additives resist cracking', 'Repeated use may accelerate browning', 'The high-gloss "wet look" tier'] },
    { label: 'Water-based', color: C.good, bg: C.goodBg, lines: ['Leaves the rubber\'s own protection intact', 'Satin finish rather than wet gloss', 'Safe to use as often as you like', 'What most reputable brands now sell'] },
  ],
);

diagrams['snow-foam-vs-shampoo'] = twoColumn(
  'Snow foam and car shampoo are different jobs',
  'One removes grit before contact, the other lubricates contact',
  [
    { label: 'Snow foam (pre-wash)', color: C.ink2, bg: C.bg, lines: ['Sprayed on, dwells, rinsed off', 'Removes grit before the mitt touches', 'No contact washing involved', 'Cannot finish the job alone'] },
    { label: 'Car shampoo (contact wash)', color: C.brand, bg: C.brandLight, lines: ['Goes in the bucket with the mitt', 'Lubricates the mitt against the paint', 'Removes what foam left behind', 'Still required after foaming'] },
  ],
);

diagrams['wheel-well-sequence'] = steps(
  'Cleaning wheel arches without spreading the mess',
  'Arches are the dirtiest part of the car — order prevents rework',
  [
    { label: 'Do arches before the paint, always', desc: 'Cleaning them afterwards throws grit and dirty water back over panels you have already finished.' },
    { label: 'Rinse the loose material out first', desc: 'A pressure rinse clears packed mud and grit so the cleaner reaches the liner rather than the debris on it.' },
    { label: 'Use a dedicated mitt or brush', desc: 'Never the paint mitt. Arch grit is coarse enough to scratch paint permanently if it transfers.' },
    { label: 'Dress the liner if you want, sparingly', desc: 'A satin trim dressing tidies faded plastic liners. Skip the gloss — it slings onto the paint on the first drive.' },
  ],
);

diagrams['mitt-replacement-signs'] = ladder(
  'When to retire a wash mitt',
  'A mitt that has picked up grit is no longer a paint-safe tool',
  [
    { label: 'It was dropped on the ground', desc: 'Retire it immediately — embedded grit will not rinse out reliably', highlight: true, note: 'Non-negotiable' },
    { label: 'The pile is matted or flattened', desc: 'It can no longer hold grit away from the paint surface' },
    { label: 'It feels rough or grabby when wet', desc: 'Trapped contamination you can feel is contamination the paint will feel too' },
  ],
);

diagrams['drying-aid-mechanism'] = twoColumn(
  'Why professionals spray before drying',
  'A drying aid is lubrication for the highest-risk step of the wash',
  [
    { label: 'Drying a bare wet panel', color: C.bad, bg: C.badBg, lines: ['Towel drags on any remaining grit', 'Final step, so marring shows most', 'Water spots form as it evaporates'] },
    { label: 'Drying with an aid sprayed on', color: C.good, bg: C.goodBg, lines: ['Towel glides on a lubricated film', 'Grit slides rather than scratching', 'Adds a little gloss and protection', 'Costs seconds, prevents the worst marring'] },
  ],
);

// --- Backfill for the August articles that shipped without a hero image ---

diagrams['socket-power-test'] = twoColumn(
  'Does your 12V socket stay live?',
  'Test it before buying anything corded — it varies by car and by socket',
  [
    { label: 'Stays live with ignition off', color: C.good, bg: C.goodBg, lines: ['Corded inflators and vacuums work', 'Test: plug in a charger, key out', 'Indicator light stays on'] },
    { label: 'Cuts with the ignition', color: C.bad, bg: C.badBg, lines: ['Corded accessories are dead weight', 'Front and rear sockets can differ', 'Cordless or dual-power is the fix', 'Do not run the engine in a garage'] },
  ],
);

diagrams['wash-frequency-drivers'] = ladder(
  'What actually sets your wash interval',
  'Contamination urgency, not a calendar number',
  [
    { label: 'Bird droppings and tree sap', desc: 'Acidic — remove within hours, not at the next scheduled wash', highlight: true, note: 'Hours' },
    { label: 'Winter road salt', desc: 'Corrosive and recurring — rinse weekly while roads are being salted' },
    { label: 'Dust, pollen and general film', desc: 'Cosmetic — a two to three week interval is fine' },
  ],
);

diagrams['absorbency-recovery'] = steps(
  'Restoring a towel that stopped absorbing',
  'Almost always residue on the fibers, not worn-out fibers',
  [
    { label: 'Confirm it is residue, not wear', desc: 'Water beading or sliding off a towel that used to soak it up points at a coating, not damaged fibers.' },
    { label: 'Wash hot with no detergent at all', desc: 'No softener, no dryer sheet, no additives. You are removing a coating, not adding a different one.' },
    { label: 'Check absorbency once dry', desc: 'A towel that was simply coated will noticeably recover. If it does not, the pile is genuinely worn out.' },
    { label: 'Keep softener away from it permanently', desc: 'Fabric softener is designed to coat fibers — that is the exact mechanism that caused the problem.' },
  ],
);

diagrams['chamois-vs-microfiber'] = twoColumn(
  'Microfiber vs chamois for drying',
  'Chamois holds more water. Microfiber fails more gently',
  [
    { label: 'Chamois', color: C.ink2, bg: C.bg, lines: ['Holds a large volume of water', 'Smooth sheet — no pile', 'Trapped grit is pressed into the paint', 'Still good on glass and flat surfaces'] },
    { label: 'Microfiber', color: C.brand, bg: C.brandLight, lines: ['Raised pile lifts grit off the surface', 'More forgiving when something goes wrong', 'Safer on contours and edges', 'The reason it became the default'] },
  ],
);

diagrams['foam-cannon-sequence'] = steps(
  'Foam cannon: what it replaces and what it does not',
  'Pre-foaming reduces contact risk — it is not a touchless wash',
  [
    { label: 'Foam the car bottom-up', desc: 'Starting low avoids streaking foam through panels you have not covered yet. Cover arches and lower panels properly.' },
    { label: 'Let it dwell one to two minutes', desc: 'Dwell time is where the grit-lifting happens. Watch it in sun or heat — dried foam is its own cleanup problem.' },
    { label: 'Rinse thoroughly before any contact', desc: 'This rinse carries away the grit the foam lifted. Skipping it wastes most of the benefit.' },
    { label: 'Then wash normally with two buckets', desc: 'Bonded contamination and panel gaps still need a contact wash. Foam reduces the risk of that step, it does not remove it.' },
  ],
);

diagrams['water-spot-types'] = twoColumn(
  'Fresh deposit or etched? Check before you start',
  'The fingernail test decides which fix you actually need',
  [
    { label: 'Fresh mineral deposit', color: C.good, bg: C.goodBg, lines: ['Smooth to a fingernail', 'Sitting on top of the clear coat', 'A dedicated remover dissolves it', 'Clay afterwards if any remains'] },
    { label: 'Etched into the clear coat', color: C.bad, bg: C.badBg, lines: ['You can feel a ring or texture', 'The damage has already happened', 'No chemical undoes it', 'Only polishing levels it out'] },
  ],
);

diagrams['dashcam-power-paths'] = twoColumn(
  'Dash cam power: 12V socket or hardwire',
  'This choice decides whether parking mode is possible at all',
  [
    { label: '12V socket plug', color: C.ink2, bg: C.bg, lines: ['Five-minute install, no trim removal', 'Records only while driving', 'No parking mode, ever', 'Zero risk of battery drain'] },
    { label: 'Hardwired to the fuse box', color: C.brand, bg: C.brandLight, lines: ['Enables parking mode recording', 'Needs a voltage-cutoff hardwire kit', 'An always-on fuse without one flattens the battery', 'Budget an afternoon and a trim tool'] },
  ],
);

diagrams['cabin-air-order'] = ladder(
  'Car air quality, in order of what actually works',
  'The cheap step almost nobody does comes first',
  [
    { label: 'Replace the cabin air filter', desc: 'Often years overdue, cheap, and usually behind the glovebox', highlight: true, note: 'Start here' },
    { label: 'Find what is actually rotting', desc: 'Spilled food, damp carpet, or mould on the AC evaporator' },
    { label: 'Vacuum and dry the interior properly', desc: 'A musty cabin is usually contamination, not airborne particles' },
    { label: 'Only then consider a purifier', desc: 'Small unit, constantly exchanging air with outside — limited effect' },
  ],
);

// ---------------------------------------------------------------------------
// Batch 4 — September expansion into the gaps left after the roadmap emptied.
// ---------------------------------------------------------------------------

diagrams['cabin-filter-steps'] = steps(
  'Replacing a cabin air filter',
  'A ten-minute job on most cars, and usually years overdue',
  [
    { label: 'Find the housing, usually behind the glovebox', desc: 'Most cars put it there. Some use the dash or the cowl below the windshield. The manual says which, and it is worth checking before dismantling anything.' },
    { label: 'Empty and release the glovebox', desc: 'Damper arm off, side stops squeezed in, and the box swings down far enough to reach the cover. No tools on most vehicles.' },
    { label: 'Note the airflow arrow before removing the old one', desc: 'The filter is directional. Photograph it in place — fitting a new one backwards reduces airflow and shortens its life.' },
    { label: 'Slide the new one in, arrow matching', desc: 'Expect the old one to be far dirtier than you assumed. Leaves and grit in the housing come out by hand before the new filter goes in.' },
  ],
);

diagrams['engine-bay-protect'] = twoColumn(
  'Engine bay: cover before you spray',
  'Modern bays tolerate water badly in a few specific places',
  [
    { label: 'Cover these first', color: C.bad, bg: C.badBg, lines: ['Alternator and its air openings', 'Exposed electrical connectors', 'Air intake and filter housing', 'Fuse box lids and battery terminals'] },
    { label: 'Safe to wet and wipe', color: C.good, bg: C.goodBg, lines: ['Painted metal and plastic covers', 'Inner wing panels and slam panel', 'Hoses and coolant reservoirs', 'Underside of the hood'] },
  ],
);

diagrams['vent-cleaning-order'] = steps(
  'Getting dust out of air vents, not deeper in',
  'Blowing first sends it into the cabin you are about to clean',
  [
    { label: 'Vacuum with the crevice tool held at the vent', desc: 'Suction first captures the loose dust instead of relocating it onto the dash and screen you already cleaned.' },
    { label: 'Agitate the slats with a soft detail brush', desc: 'A boar-bristle brush reaches between vanes without snapping them. Vent slats are thin plastic and break at the pivot.' },
    { label: 'Vacuum again as you brush', desc: 'Brush with one hand, hold the crevice tool just below with the other, so what you dislodge is caught rather than blown deeper.' },
    { label: 'Finish with a barely damp swab, not a spray', desc: 'Spraying cleaner into a vent puts liquid into ductwork you cannot dry. Damp the swab instead and wipe the visible faces.' },
  ],
);

diagrams['wheel-grip-wear'] = ladder(
  'Why steering wheels get shiny and sticky',
  'It is skin oil and hand cream, not dirt in the usual sense',
  [
    { label: 'Oils transfer from hands every drive', desc: 'Sunscreen and hand cream accelerate it dramatically in summer', highlight: true, note: 'The cause' },
    { label: 'The build-up turns glossy and slick', desc: 'A shiny wheel is a grip problem before it is a cosmetic one' },
    { label: 'Dressings make it worse, not better', desc: 'Never use a protectant with gloss on the rim you hold' },
  ],
);

diagrams['trim-restore-tiers'] = ladder(
  'Faded black trim: three different fixes',
  'Match the fix to how far gone the plastic actually is',
  [
    { label: 'Gray and dusty, color returns when wet', desc: 'Surface oxidation — a dressing genuinely restores this' },
    { label: 'Chalky, wiping leaves gray on the cloth', desc: 'Needs cleaning back to sound plastic before any dressing' },
    { label: 'Faded through, no change when wet', desc: 'Pigment is gone — only a dye or trim restorer brings it back', highlight: true, note: 'Dye, not dressing' },
  ],
);

diagrams['exhaust-tip-material'] = twoColumn(
  'Exhaust tips: know the material first',
  'The same pad that polishes one finish ruins the other',
  [
    { label: 'Polished stainless or chrome', color: C.good, bg: C.goodBg, lines: ['Takes metal polish and fine wool', 'Soot comes off with effort and patience', 'Can be brought back to a mirror finish'] },
    { label: 'Black or ceramic coated', color: C.bad, bg: C.badBg, lines: ['No metal polish, no abrasive pads', 'Polishing strips the coating permanently', 'Wash, degrease and leave it matte'] },
  ],
);

diagrams['door-jamb-order'] = ladder(
  'Door jambs: the bit that gives the car away',
  'Clean paint with dirty shuts still reads as a dirty car',
  [
    { label: 'Do them after the wash, before drying', desc: 'The jambs are already wet and the grime is still soft', highlight: true, note: 'Right moment' },
    { label: 'Separate low-pile towel, not the paint towel', desc: 'Jamb grime is greasy and carries over to panels' },
    { label: 'Hinges and striker last', desc: 'Oily areas contaminate whatever touches them afterwards' },
  ],
);

diagrams['salt-stain-steps'] = steps(
  'Lifting winter salt stains out of carpet',
  'Salt is dissolved and extracted, never brushed away dry',
  [
    { label: 'Vacuum every loose crystal first', desc: 'Dry salt dragged across carpet fibers is abrasive, and wetting it before vacuuming turns it into a paste that sinks deeper.' },
    { label: 'Dissolve with warm water, applied to the brush', desc: 'Salt is water-soluble, so it needs very little chemistry. What it needs is enough moisture to dissolve and somewhere to go.' },
    { label: 'Extract immediately by pressing a dry towel', desc: 'This is the step that removes the salt. Left to dry in place it recrystallises and the white ring returns within a day.' },
    { label: 'Repeat rather than soaking once', desc: 'Two light passes with extraction beat one heavy soak, which drives salt into the foam backing where you cannot reach it.' },
  ],
);

diagrams['deice-dos-donts'] = twoColumn(
  'De-icing without wrecking the glass',
  'Most windshield damage in winter is self-inflicted',
  [
    { label: 'Never do this', color: C.bad, bg: C.badBg, lines: ['Hot or boiling water on cold glass', 'Metal scrapers or kitchen implements', 'Running wipers over a frozen screen', 'Scraping a chip you already had'] },
    { label: 'Do this instead', color: C.good, bg: C.goodBg, lines: ['Engine on, demist to windshield, wait', 'Plastic scraper with firm even strokes', 'De-icer fluid on stubborn edges', 'Clear the whole screen, not a porthole'] },
  ],
);

diagrams['storage-checklist'] = ladder(
  'Laying a car up for months',
  'Ordered by what actually fails while a car sits still',
  [
    { label: 'Battery on a maintainer, or disconnected', desc: 'A flat battery is the single most common storage failure', highlight: true, note: 'First' },
    { label: 'Tires up to pressure, car moved if possible', desc: 'Standing on one spot for months risks flat-spotting' },
    { label: 'Interior dry and food removed', desc: 'Damp and crumbs are how a stored car ends up smelling' },
    { label: 'Washed and protected before it sits', desc: 'Contamination left on paint has months to etch in' },
  ],
);

diagrams['protection-tiers'] = ladder(
  'Wax, sealant, coating: what actually differs',
  'Durability and effort, not how shiny the result is',
  [
    { label: 'Carnauba wax', desc: 'Warmest look, easiest to apply, measured in weeks not months' },
    { label: 'Synthetic sealant', desc: 'Months of durability, simple application, slightly cooler look' },
    { label: 'Ceramic coating', desc: 'Longest lasting by far, but prep is most of the job', highlight: true, note: 'Prep decides it' },
  ],
);

diagrams['dropping-timeline'] = ladder(
  'Bird droppings: why hours matter',
  'The damage is acid etching, and heat accelerates it',
  [
    { label: 'Removed same day', desc: 'Wipes off with a damp towel, no trace left behind', highlight: true, note: 'No damage' },
    { label: 'Left a few days in warm weather', desc: 'Dulled outline where the clear coat has begun to etch' },
    { label: 'Left through hot sun for a week', desc: 'Permanent etched ring that only polishing will level' },
  ],
);

diagrams['pollen-tactics'] = twoColumn(
  'Pollen season, done two ways',
  'Rinsing often beats washing thoroughly and rarely',
  [
    { label: 'What works', color: C.good, bg: C.goodBg, lines: ['Frequent plain rinses between washes', 'Pre-rinse heavily before any contact', 'Replace the cabin filter in spring', 'Keep glass clear rather than smeared'] },
    { label: 'What backfires', color: C.bad, bg: C.badBg, lines: ['Dry-wiping pollen off with a towel', 'Waiting for the fortnightly wash', 'Using recirculate with a clogged filter'] },
  ],
);

diagrams['headlight-layers'] = twoColumn(
  'Why restored headlights go yellow again',
  'The factory coating is the part that was protecting them',
  [
    { label: 'Sanding and polishing only', color: C.bad, bg: C.badBg, lines: ['Removes the oxidised layer and the coating', 'Looks perfect for a few months', 'Bare polycarbonate yellows faster than before', 'Back to hazy within a year'] },
    { label: 'Restore then re-coat', color: C.good, bg: C.goodBg, lines: ['Same correction, then a UV clear coat', 'The coating is doing the protecting', 'Lasts years rather than months', 'The step most kits leave out'] },
  ],
);

diagrams['wiper-failure-signs'] = ladder(
  'When a wiper blade is finished',
  'Judge by what it leaves behind, not by age',
  [
    { label: 'Streaks in a repeating band', desc: 'The rubber edge has a nick or has taken a set — replace' },
    { label: 'Chattering and juddering across the screen', desc: 'Often glass contamination, not the blade — clean first', highlight: true, note: 'Try cleaning' },
    { label: 'Smearing a film over the whole sweep', desc: 'Usually a dirty screen or off-gassed interior film' },
  ],
);

diagrams['rain-repellent-limits'] = twoColumn(
  'Rain repellent: where it helps and where it does not',
  'It changes how water behaves, not how clean the glass is',
  [
    { label: 'Genuinely better', color: C.good, bg: C.goodBg, lines: ['Water beads and clears at speed', 'Less wiper use on the motorway', 'Easier to remove bugs and grime later'] },
    { label: 'Unchanged or worse', color: C.ink2, bg: C.bg, lines: ['Low-speed town driving still needs wipers', 'Can cause juddering on worn blades', 'Wears off and needs reapplying', 'Useless over a dirty or filmed screen'] },
  ],
);

diagrams['battery-warning-signs'] = ladder(
  'A battery about to fail usually says so',
  'Three signals, in the order people notice them',
  [
    { label: 'Slow, laboured cranking on cold mornings', desc: 'The clearest early warning, and the easiest to ignore', highlight: true, note: 'Act here' },
    { label: 'Lights dim noticeably at idle', desc: 'Capacity is dropping under load even when it starts' },
    { label: 'Needs a jump more than once in a season', desc: 'Past warning — it is a replacement, not a charging issue' },
  ],
);

diagrams['mount-placement-zones'] = twoColumn(
  'Where a phone mount belongs',
  'Sightline and airbag path decide this, not convenience',
  [
    { label: 'Poor positions', color: C.bad, bg: C.badBg, lines: ['Middle of the windshield, in the sightline', 'Anywhere over an airbag panel', 'Low center console, eyes fully off road', 'Blocking a demister vent'] },
    { label: 'Better positions', color: C.good, bg: C.goodBg, lines: ['Low corner of the screen, out of the view', 'High on the center dash near the stack', 'Where a glance needs no head movement'] },
  ],
);

diagrams['footage-rescue-steps'] = steps(
  'Saving dash cam footage after an incident',
  'The loop is already overwriting what you want to keep',
  [
    { label: 'Stop the loop before anything else', desc: 'Press the emergency lock button if the camera has one, or power the camera down. Every minute it keeps running is footage closer to being overwritten.' },
    { label: 'Take the card out rather than trusting the app', desc: 'Pulling files over wi-fi is slow and can fail partway. Removing the card and copying from a reader is the reliable route.' },
    { label: 'Copy the original files, do not edit them', desc: 'Keep an untouched copy of the raw file. Metadata and timestamps in the original matter if the footage is ever used formally.' },
    { label: 'Fit a spare card and keep recording', desc: 'The original card becomes evidence and stays out of the camera. This is the argument for owning a second card before you need one.' },
  ],
);

diagrams['underbody-salt-traps'] = ladder(
  'Where road salt actually sits',
  'The places a top-down wash never reaches',
  [
    { label: 'Wheel arch liners and their edges', desc: 'Packed with salted slush that stays damp for days', highlight: true, note: 'Worst spot' },
    { label: 'Sills, seams and subframe ledges', desc: 'Horizontal surfaces that hold residue rather than shed it' },
    { label: 'Behind bumpers and under the boot floor', desc: 'Enclosed, unventilated, and never seen until it rusts' },
  ],
);

diagrams['automatic-wash-types'] = twoColumn(
  'Automatic washes: brush versus touchless',
  'One risks your paint, the other risks your protection',
  [
    { label: 'Brush or cloth wash', color: C.bad, bg: C.badBg, lines: ['Media carries grit from the car before yours', 'Main cause of swirl marks on daily drivers', 'Fast and cheap, and it shows on dark paint'] },
    { label: 'Touchless wash', color: C.good, bg: C.goodBg, lines: ['Nothing physically contacts the paint', 'Relies on strong alkaline chemistry instead', 'Strips wax faster than a pH-neutral wash', 'The right choice for a winter salt rinse'] },
  ],
);

diagrams['black-paint-visibility'] = twoColumn(
  'Why black paint looks worse, not wears worse',
  'The same defects exist on silver — you simply cannot see them',
  [
    { label: 'Dark paint', color: C.ink2, bg: C.bg, lines: ['Scratches scatter light against a dark ground', 'Swirls show in any direct sunlight', 'Dust and water spots visible within a day'] },
    { label: 'Light and metallic paint', color: C.brand, bg: C.brandLight, lines: ['Flake and brightness hide fine scratches', 'Same damage, far less contrast', 'Forgives technique that black exposes'] },
  ],
);

diagrams['console-grime-order'] = steps(
  'Cup holders and console, in the right order',
  'Everything here is sticky rather than dusty, which changes the method',
  [
    { label: 'Lift out the removable liners first', desc: 'Most cup holders have a rubber or plastic insert that comes out and can be washed properly in a sink rather than cleaned in place.' },
    { label: 'Loosen dried spills before wiping', desc: 'Sugary residue is bonded, not loose. A damp cloth held over it for a minute does more than scrubbing at it dry.' },
    { label: 'Brush the corners while it is still damp', desc: 'A soft detail brush reaches the seams and stitch lines around the gear selector where a cloth simply bridges over the gap.' },
    { label: 'Wipe out rather than pushing crumbs deeper', desc: 'Vacuum the loosened debris out rather than sweeping it toward the gaps around the shifter and handbrake surround.' },
  ],
);

diagrams['odour-source-order'] = ladder(
  'Finding a smell instead of masking it',
  'Air fresheners fail because the source is still there',
  [
    { label: 'Remove the physical source first', desc: 'Spilled drink, food, damp carpet or a wet boot liner', highlight: true, note: 'Start here' },
    { label: 'Then the cabin filter and the vents', desc: 'Smoke and mould settle into the ventilation path' },
    { label: 'Then soft surfaces, which hold odour longest', desc: 'Headlining and fabric seats absorb and slowly release it' },
    { label: 'Only then consider an odour treatment', desc: 'Effective on residue, useless while the source remains' },
  ],
);

diagrams['decal-removal-steps'] = steps(
  'Taking a decal off without marking the paint',
  'Heat and patience, never a blade on a painted panel',
  [
    { label: 'Warm the decal until the adhesive softens', desc: 'A hairdryer at moderate heat is enough. The vinyl should feel warm and pliable rather than hot to the touch.' },
    { label: 'Lift a corner and pull back on itself', desc: 'Pull slowly at a shallow angle against the panel rather than straight up, which tears the vinyl and leaves adhesive behind.' },
    { label: 'Remove the remaining adhesive with a solvent', desc: 'A dedicated adhesive remover, worked with a cloth rather than a scraper. Plastic razor blades only on glass, never on paint.' },
    { label: 'Wash and reprotect the exposed area', desc: 'The paint under a long-fitted decal has been shielded from the sun and has no wax on it. It needs washing and protecting.' },
  ],
);


/* ---------- Batch: Oct 2026 articles ---------- */
diagrams['sunlight-wash-rules'] = steps(
  'Washing in the sun: what to do differently',
  'The heat in the panel causes the trouble, not the sunlight itself',
  [
    { label: 'Test the panel with the back of your hand', desc: 'If it feels uncomfortably warm, soap and water will dry before you can rinse. Shade or wait.' },
    { label: 'Pre-wet each panel before you touch it', desc: 'Soap should never meet a dry, hot surface. Keep the section wet the whole time you work on it.' },
    { label: 'Wash and rinse one panel at a time', desc: 'Start with the roof, the hottest surface, and rinse each section straight away instead of soaping the whole car.' },
    { label: 'Dry immediately while the panel is still wet', desc: 'A large soft towel, straight after rinsing. Letting it air-dry in the sun is what bakes the spots on.' },
  ],
);

diagrams['nozzle-angles'] = ladder(
  'Pressure washer tips, by spray angle',
  'Same water, different concentration. Narrower means harder on a smaller area',
  [
    { label: '0° (red): never on a car', desc: 'A pinpoint jet that can cut rubber and lift paint at chips. Leave it in the box', note: 'Avoid' },
    { label: '15° (yellow): not on paint', desc: 'Still too aggressive for clear coat. Suited to concrete and hard surfaces', note: 'Avoid' },
    { label: '25° (green) and 40° (white): rinsing', desc: 'The wide tips for rinsing paint, held a foot or more from the panel', highlight: true, note: 'Use' },
    { label: '65° (black): soap only', desc: 'Low pressure so the machine can draw detergent. Applies soap, does not rinse', note: 'Soap' },
  ],
);

diagrams['soap-dilution'] = twoColumn(
  'Soap per bucket: too much vs too little',
  'The bottle label is the only reliable number, because concentration differs between brands',
  [
    { label: 'Too much soap', color: C.bad, bg: C.badBg, lines: ['Suds are harder to rinse', 'Leaves a film on glass and dark paint', 'Strips wax and sealant faster'] },
    { label: 'Too little soap', color: C.bad, bg: C.badBg, lines: ['Thin lubrication layer', 'Grit drags across the clear coat', 'The direct route to swirl marks'] },
  ],
);

diagrams['edgeless-vs-edged'] = twoColumn(
  'Edgeless vs edged microfiber',
  'The border is the whole story: it is stiffer than the towel around it',
  [
    { label: 'Edgeless', color: C.good, bg: C.goodBg, lines: ['Clean-cut edge, no hard seam', 'Use on paint and glass', 'Worth paying a little more for'] },
    { label: 'Edged (stitched or bound)', color: C.ink3, bg: '#f1f0ec', lines: ['Firm border can trap grit', 'Fine for wheels, jambs, engine bay', 'Buy cheap and treat as disposable'] },
  ],
);

diagrams['jump-starter-storage'] = ladder(
  'Where a lithium jump starter should live',
  'Heat ages the battery, cold weakens it, and an empty one deteriorates',
  [
    { label: 'Shaded spot in the car', desc: 'Under a seat or in a boot compartment, out of direct sun', highlight: true, note: 'Best' },
    { label: 'Indoors in a heatwave or hard freeze', desc: 'Take it inside, carry it out for long trips', note: 'Extremes' },
    { label: 'Topped up every few months', desc: 'Check the manual for the recommended interval', note: 'Habit' },
    { label: 'Not on the dash or rear shelf', desc: 'Direct sun through glass is the worst place for it', note: 'Avoid' },
  ],
);

diagrams['dashcam-battery-drain'] = ladder(
  'Three ways to power a dash cam',
  'Only one of them can drain the battery, and it needs a voltage cut-off',
  [
    { label: '12V socket that cuts off with the ignition', desc: 'Runs only when the car runs, so no drain when parked', highlight: true, note: 'Zero risk' },
    { label: '12V socket that stays live', desc: 'The camera keeps running with the car off and no protection', note: 'Can drain' },
    { label: 'Hardwired to the fuse box', desc: 'Allows parking mode. Needs a voltage cut-off set conservatively', note: 'Needs cut-off' },
    { label: 'Old or weak battery', desc: 'Skip parking mode, or replace the battery first', note: 'Caution' },
  ],
);

diagrams['window-fog-fix'] = steps(
  'Clearing interior fog, fastest first',
  'Dry the air, do not just warm it',
  [
    { label: 'Turn the air conditioning on', desc: 'It dehumidifies the air, which clears condensation faster than heat alone, even in winter.' },
    { label: 'Switch off recirculation', desc: 'Recirculating keeps the same damp breath inside. Draw in drier outside air instead.' },
    { label: 'Point the airflow at the glass and warm it up', desc: 'Warm, dry air holds moisture and lifts it off the glass.' },
    { label: 'Find the moisture if it keeps coming back', desc: 'Damp carpets, a clogged cabin filter, door seal leaks, or a film on the inside of the glass.' },
  ],
);

diagrams['phone-heat-stack'] = ladder(
  'Why a phone overheats on a car mount',
  'Three heat sources stack up, and any one alone is usually fine',
  [
    { label: 'Direct sunlight on the dash or windshield', desc: 'The biggest contributor on a summer day', note: 'Source 1' },
    { label: 'Wireless charging', desc: 'Less efficient than a cable, so the difference is shed as warmth', note: 'Source 2' },
    { label: 'Navigation, screen on, mobile data', desc: 'The phone is working hard while it charges', note: 'Source 3' },
    { label: 'The fix: shade, airflow, a MagSafe-rated case', desc: 'Thick cases also weaken the magnet hold', highlight: true, note: 'Fix' },
  ],
);

diagrams['vacuum-corded-vs-cordless'] = twoColumn(
  'Corded vs cordless car vacuum',
  'A proper interior takes longer than most small handhelds sustain at full suction',
  [
    { label: 'Corded', color: C.good, bg: C.goodBg, lines: ['Steady suction for the whole job', 'No charging schedule', 'Needs a 12V socket that stays live'] },
    { label: 'Cordless', color: C.ink3, bg: '#f1f0ec', lines: ['Pleasant for light, quick jobs', 'Suction fades as the battery drains', 'Runs out around the second footwell'] },
  ],
);

diagrams['pre-rinse-sequence'] = steps(
  'The pre-rinse, done properly',
  'It removes the loose grit that causes swirl marks before your mitt touches the paint',
  [
    { label: 'Start at the roof and work down', desc: 'Dirt flows away from the cleaner panels instead of back onto them.' },
    { label: 'Spend longer on the lower half', desc: 'Sills, bumpers and behind the wheels are where the most grit collects.' },
    { label: 'Keep going until the runoff looks mostly clear', desc: 'Not just until the car is wet. Use a wide tip or a hose, and do not blast.' },
    { label: 'Then wash with a lubricated mitt', desc: 'The rinse does not remove traffic film. It only makes the contact wash safe.' },
  ],
);

/* ---------- Batch: Nov 2026 buying guides (headline spec is the wrong one) ---------- */
{
  // Small local helpers for this batch; mechanism drawings only, no figures or products.
  const t = (x, y, s, size, fill, o = {}) =>
    `<text x="${x}" y="${y}"${o.anchor ? ` text-anchor="${o.anchor}"` : ''} font-family="${F}" font-size="${size}"${o.bold ? ' font-weight="700"' : ''}${o.ls ? ` letter-spacing="${o.ls}"` : ''} fill="${fill}">${s}</text>`;
  const lines = (arr, x, y, size, fill, anchor, lh = 1.45) =>
    arr.map((l, i) => t(x, y + i * size * lh, l, size, fill, { anchor })).join('');
  const box = (x, y, w, h, o = {}) =>
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${o.rx ?? 12}" fill="${o.fill ?? C.card}" stroke="${o.stroke ?? C.line}" stroke-width="${o.sw ?? 2}"${o.dash ? ' stroke-dasharray="8 6"' : ''}/>`;
  const arrowR = (x1, x2, y, color, dash) =>
    `<line x1="${x1}" y1="${y}" x2="${x2 - 10}" y2="${y}" stroke="${color}" stroke-width="3"${dash ? ' stroke-dasharray="8 6"' : ''}/>
     <polygon points="${x2},${y} ${x2 - 14},${y - 8} ${x2 - 14},${y + 8}" fill="${color}"/>`;
  const badge = (cx, cy, n) =>
    `<circle cx="${cx}" cy="${cy}" r="15" fill="${C.brand}"/>${t(cx, cy + 6, n, 17, '#fff', { anchor: 'middle', bold: 1 })}`;
  const dot = (x, y, color) => `<circle cx="${x}" cy="${y}" r="4" fill="${color}"/>`;
  const zig = (x1, x2, y, amp, n, color) => {
    const step = (x2 - x1) / n;
    let p = `${x1},${y}`;
    for (let i = 1; i <= n; i++) p += ` ${(x1 + i * step - step / 2).toFixed(1)},${y + (i % 2 ? -amp : amp)}`;
    p += ` ${x2},${y}`;
    return `<polyline points="${p}" fill="none" stroke="${color}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>`;
  };

  /* 1. CarPlay adapter requirement */
  {
    let b = '';
    const node = (x, w, label, sub, o = {}) =>
      box(x, 150, w, 130, { stroke: o.stroke, fill: o.fill, sw: o.sw }) +
      t(x + w / 2, 196, label, 22, o.color ?? C.ink, { bold: 1, anchor: 'middle' }) +
      lines(sub, x + w / 2, 230, 16, C.ink2, 'middle');
    b += node(56, 200, 'Phone', ['Wireless CarPlay /', 'Android Auto']);
    b += node(456, 200, 'Adapter', ['Plugs into the', "car's USB port"]);
    b += node(776, 368, 'Car head unit', ['Must already have factory', 'WIRED CarPlay / Android Auto'], { stroke: C.brand, fill: C.brandLight, sw: 2.5, color: C.brand });
    b += arrowR(270, 446, 225, C.ink3, true);
    b += lines(['Bluetooth pairs,', 'then Wi-Fi'], 356, 176, 16, C.ink3, 'middle', 1.2);
    b += arrowR(670, 766, 225, C.ink2, false);
    b += t(718, 202, 'USB', 16, C.ink2, { anchor: 'middle', bold: 1 });
    b += badge(356, 262, 1) + badge(640, 150, 2);
    const card = (x, n, head, desc) =>
      box(x, 320, 530, 140) + badge(x + 34, 358, n) +
      t(x + 62, 365, head, 20, C.ink, { bold: 1 }) + wrap(desc, x + 24, 405, 48, 17, C.ink2);
    b += card(56, 1, 'Delay point: the wireless link', 'It runs over Wi-Fi. Nearby hotspots, cell towers and dashcams can cause dropouts.');
    b += card(614, 2, 'Delay point: startup every drive', 'The dongle boots, pairs by Bluetooth, then brings up Wi-Fi before the screen appears.');
    b += box(56, 490, 1088, 96, { fill: C.badBg, stroke: C.bad });
    b += t(86, 530, 'No factory wired CarPlay or Android Auto in the car?', 21, C.bad, { bold: 1 });
    b += t(86, 560, 'The adapter has nothing to convert. Check this before you read the compatibility list.', 17, C.ink2);
    diagrams['carplay-adapter-requirement'] = frame(
      'Wireless CarPlay needs a wired car first',
      'The adapter converts the connection. It cannot add the feature, and it adds two delay points',
      b);
  }

  /* 2. OBD2 what scanners read */
  {
    let b = '';
    const panel = (x, color, bg, head, items, foot) => {
      let s = box(x, 150, 530, 250, { stroke: color, sw: 2.5 }) +
        `<rect x="${x}" y="150" width="530" height="52" rx="12" fill="${bg}"/><rect x="${x}" y="190" width="530" height="12" fill="${bg}"/>` +
        t(x + 26, 184, head, 21, color, { bold: 1 });
      items.forEach((it, i) => { s += dot(x + 34, 240 + i * 38 - 5, color) + t(x + 52, 240 + i * 38, it, 18, C.ink); });
      s += t(x + 26, 384, foot, 16, C.ink3);
      return s;
    };
    b += panel(56, C.good, C.goodBg, 'Every scanner reads', ['Engine and emissions (P) codes', 'Freeze frame', 'Readiness monitors', 'Basic live data'], 'A standard, so cheap and costly tools match');
    b += panel(614, C.ink3, '#f1f0ec', 'Only some scanners read', ['ABS', 'Airbag (SRS)', 'Transmission', 'Body modules'], 'Maker-specific. Check the listing');
    const chip = (i, label, o = {}) => {
      const x = 56 + i * 224;
      return box(x, 450, 190, 70, { fill: o.fill, stroke: o.stroke }) + lines(label, x + 95, 480, 16, o.color ?? C.ink, 'middle', 1.3);
    };
    b += chip(0, ['Fault is', 'present']) + chip(1, ['Code set,', 'light comes on']) + chip(2, ['Code', 'is cleared'], { stroke: C.brand }) +
      chip(3, ['Light', 'goes off']) + chip(4, ['Cause remains:', 'code returns'], { fill: C.badBg, stroke: C.bad, color: C.bad });
    for (let i = 0; i < 4; i++) b += arrowR(250 + i * 224, 276 + i * 224, 485, C.ink3, false);
    b += t(56, 562, 'Clearing a code turns the light off. It does not repair the fault.', 19, C.ink, { bold: 1 });
    diagrams['obd2-what-scanners-read'] = frame(
      'What an OBD2 scanner actually reads',
      'Every scanner reads engine codes. ABS, airbag and transmission depend on the tool',
      b);
  }

  /* 3. Car charger watt split */
  {
    let b = '';
    b += t(722, 158, 'TOTAL ON THE BOX: THE CEILING FOR ALL PORTS TOGETHER', 15, C.ink3, { anchor: 'middle', bold: 1, ls: 1.2 });
    b += `<path d="M300 182 V170 H1144 V182" fill="none" stroke="${C.ink3}" stroke-width="2"/>`;
    const row = (y, label, segs) => {
      let s = t(56, y + 35, label, 19, C.ink, { bold: 1 }) + box(300, y, 844, 56, { dash: true, stroke: C.ink3, rx: 8, fill: 'none' });
      let x = 300;
      segs.forEach(([w, text, fill]) => { s += `<rect x="${x}" y="${y}" width="${w}" height="56" rx="8" fill="${fill}"/>` + t(x + w / 2, y + 35, text, 18, '#fff', { anchor: 'middle', bold: 1 }); x += w + 4; });
      return s;
    };
    b += row(196, 'One port in use', [[580, 'Port 1 alone', C.brand]]);
    b += row(276, 'Two ports in use', [[410, 'Port 1', C.brand], [370, 'Port 2', C.accent]]);
    b += t(56, 372, "Your phone sees its own port's output, never the total on the box.", 18, C.ink);
    b += t(56, 398, 'Many dual-port chargers let Port 1 drop once a second device is plugged in.', 18, C.ink2);
    const card = (x, color, bg, head, items) => {
      let s = box(x, 428, 530, 160, { stroke: color, sw: 2.5 }) +
        `<rect x="${x}" y="428" width="530" height="46" rx="12" fill="${bg}"/><rect x="${x}" y="462" width="530" height="12" fill="${bg}"/>` +
        t(x + 26, 459, head, 20, color, { bold: 1 });
      let y = 505;
      items.forEach(it => { s += dot(x + 34, y - 5, color) + wrap(it, x + 52, y, 44, 17, C.ink2); y += 52; });
      return s;
    };
    b += card(56, C.good, C.goodBg, 'Look for', ['Watts stated on each USB-C port', 'Output that holds with both ports on']);
    b += card(614, C.bad, C.badBg, 'If the listing does not say', ['Assume the output splits', 'The total is a ceiling, not your share']);
    diagrams['car-charger-watt-split'] = frame(
      'Charger watts: the box vs each port',
      'The total is a ceiling shared across ports, not what one device gets',
      b);
  }

  /* 4. Bike rack weight limits */
  {
    let b = '';
    b += box(56, 150, 510, 420);
    b += t(82, 190, 'Four positions is not four bikes', 20, C.ink, { bold: 1 });
    b += wrap('A 4-bike rack still has one weight limit per bike.', 82, 218, 42, 17, C.ink2);
    const base = 520, limit = 390;
    b += `<line x1="82" y1="${limit}" x2="540" y2="${limit}" stroke="${C.ink}" stroke-width="2.5" stroke-dasharray="8 6"/>`;
    b += t(82, limit - 10, 'Per-bike limit', 16, C.ink, { bold: 1 });
    b += `<rect x="140" y="${base - 110}" width="130" height="110" rx="6" fill="${C.good}"/>`;
    b += `<rect x="360" y="${base - 200}" width="130" height="200" rx="6" fill="${C.bad}"/>`;
    b += `<line x1="82" y1="${base}" x2="540" y2="${base}" stroke="${C.ink2}" stroke-width="3"/>`;
    b += t(205, base + 28, 'Lighter bike', 17, C.ink2, { anchor: 'middle' });
    b += t(425, base + 28, 'E-bike', 17, C.ink2, { anchor: 'middle' });
    b += t(425, base - 212, 'Over the limit', 16, C.bad, { anchor: 'middle', bold: 1 });
    const rows = [
      ['Per-bike limit', 'The binding figure. Compare it with what your bike weighs.', true],
      ['Total rack limit', 'All the bikes together must stay under it too.', false],
      ['Hitch tongue weight', "Your vehicle's rating. The rack and bikes count against it.", false],
    ];
    rows.forEach(([head, desc, hi], i) => {
      const y = 150 + i * 140;
      b += box(610, y, 534, 130, { fill: hi ? C.brandLight : C.card, stroke: hi ? C.brand : C.line }) + badge(648, y + 65, i + 1) +
        t(684, y + 50, head, 21, hi ? C.brand : C.ink, { bold: 1 }) + wrap(desc, 684, y + 80, 40, 17, C.ink2);
    });
    diagrams['bike-rack-weight-limits'] = frame(
      'Bike rack limits: more than the bike count',
      'Per-bike limit, total limit and hitch tongue weight decide what it can carry',
      b);
  }

  /* 5. Motorcycle mount damping */
  {
    let b = '';
    const lane = (y, head, color, damped) => {
      let s = box(56, y, 1088, 170, { stroke: color, sw: 2.5 }) + t(80, y + 36, head, 20, color, { bold: 1 });
      const xs = [0, 1, 2, 3].map(i => 80 + i * 292), w = 170, by = y + 56;
      const names = ['Engine', 'Handlebars', damped ? 'Mount + damper' : 'Mount', 'Phone'];
      names.forEach((n, i) => {
        const special = damped && i === 2;
        s += box(xs[i], by, w, 56, { fill: special ? C.goodBg : C.card, stroke: special ? C.good : C.line }) +
          t(xs[i] + w / 2, by + 35, n, 18, special ? C.good : C.ink, { anchor: 'middle', bold: 1 });
      });
      for (let i = 0; i < 3; i++) {
        const amp = damped && i === 2 ? 3 : 14;
        s += zig(xs[i] + w + 10, xs[i + 1] - 10, by + 28, amp, damped && i === 2 ? 4 : 5, damped && i === 2 ? C.good : C.bad);
      }
      s += t(1120, y + 150, damped ? 'Much less vibration reaches the camera' : 'Full vibration reaches the camera', 16, color, { anchor: 'end', bold: 1 });
      return s;
    };
    b += lane(150, 'Rigid mount, no damper', C.bad, false);
    b += lane(336, 'Mount with a damper', C.good, true);
    b += box(56, 524, 1088, 64, { fill: C.brandLight, stroke: C.brand });
    b += t(80, 562, 'At risk: the phone camera’s optical stabilization and autofocus. Grip stops drops, not vibration.', 18, C.ink, { bold: 1 });
    diagrams['motorcycle-mount-damping'] = frame(
      'Why a motorcycle mount needs damping',
      'A tight grip stops the phone falling. It does not stop engine vibration reaching it',
      b);
  }

  /* 6. Battery maintainer vs trickle */
  {
    let b = '';
    const X0 = 270, X1 = 1130;
    b += box(56, 150, 1088, 178, { stroke: C.bad, sw: 2.5 }) + box(56, 342, 1088, 178, { stroke: C.good, sw: 2.5 });
    b += t(80, 190, 'Trickle charger', 20, C.bad, { bold: 1 }) + lines(['Fixed small current,', 'always on'], 80, 218, 16, C.ink2, undefined);
    b += `<line x1="${X0}" y1="250" x2="${X1}" y2="250" stroke="${C.bad}" stroke-width="5"/>`;
    b += t(X0, 232, 'Same current, week after week, even when the battery is full', 17, C.ink);
    b += t(X0, 292, 'Nothing steps it down once the battery is topped up', 17, C.ink2);
    b += t(80, 382, 'Smart maintainer', 20, C.good, { bold: 1 }) + lines(['Charge, then float,', 'then top up as needed'], 80, 410, 16, C.ink2, undefined);
    b += `<path d="M${X0} 480 L${X0 + 20} 396 H${X0 + 150} L${X0 + 170} 480 H${X0 + 360} L${X0 + 368} 450 H${X0 + 412} L${X0 + 420} 480 H${X0 + 620} L${X0 + 628} 450 H${X0 + 672} L${X0 + 680} 480 H${X1 - X0 + X0}" fill="none" stroke="${C.good}" stroke-width="5" stroke-linejoin="round"/>`;
    b += t(X0 + 85, 386, 'Charge', 16, C.good, { anchor: 'middle', bold: 1 });
    b += t(X0 + 265, 506, 'Float: holds a safe level', 16, C.ink2, { anchor: 'middle' });
    b += t(X0 + 390, 438, 'Top-up', 16, C.good, { anchor: 'middle', bold: 1 });
    b += t(X0 + 650, 438, 'Top-up', 16, C.good, { anchor: 'middle', bold: 1 });
    b += t(X0 + 520, 506, 'Float', 16, C.ink2, { anchor: 'middle' });
    b += t(X0 + 780, 506, 'Float', 16, C.ink2, { anchor: 'middle' });
    b += `<line x1="${X0}" y1="546" x2="${X1}" y2="546" stroke="${C.ink3}" stroke-width="2"/>`;
    ['Start', 'Week 1', 'Week 2', 'Week 3', 'Week 4'].forEach((l, i) => {
      const x = X0 + i * ((X1 - X0) / 4);
      b += `<line x1="${x}" y1="540" x2="${x}" y2="552" stroke="${C.ink3}" stroke-width="2"/>` + t(x, 572, l, 15, C.ink3, { anchor: i === 4 ? 'end' : i === 0 ? 'start' : 'middle' });
    });
    b += t(56, 612, 'For a bike that sits for months, buy the cycle, not the amps.', 18, C.ink, { bold: 1 });
    diagrams['battery-maintainer-vs-trickle'] = frame(
      'Trickle charger vs smart maintainer',
      'Over weeks of storage, what the charger does at full matters more than its amps',
      b);
  }

  /* 7. Bike light beam cut-off */
  {
    let b = '';
    const panel = (x, color, bg, head, cap, cut) => {
      let s = box(x, 150, 530, 350, { stroke: color, sw: 2.5 }) +
        `<rect x="${x}" y="150" width="530" height="52" rx="12" fill="${bg}"/><rect x="${x}" y="190" width="530" height="12" fill="${bg}"/>` +
        t(x + 26, 184, head, 21, color, { bold: 1 });
      const lx = x + 44, ly = 370, gy = 450, ex = x + 480;
      const top = cut ? ly : 262;
      s += `<polygon points="${lx + 8},${ly} ${ex - 24},${top} ${ex - 24},${gy} ${lx + 275},${gy}" fill="${C.brand}" opacity="0.28"/>`;
      s += `<line x1="${x + 20}" y1="${gy}" x2="${x + 510}" y2="${gy}" stroke="${C.ink2}" stroke-width="3"/>`;
      s += t(x + 506, gy - 10, 'Road', 15, C.ink3, { anchor: 'end' });
      s += `<circle cx="${lx}" cy="${ly}" r="9" fill="${C.ink}"/>`;
      // oncoming driver's eye, above the lamp height
      s += `<ellipse cx="${ex}" cy="270" rx="20" ry="12" fill="#fff" stroke="${C.ink}" stroke-width="2.5"/><circle cx="${ex}" cy="270" r="6" fill="${C.ink}"/>`;
      s += t(ex + 14, 240, 'Oncoming driver', 15, C.ink2, { anchor: 'end' });
      s += t(x + 26, 482, cap, 17, color, { bold: 1 });
      return s;
    };
    b += panel(56, C.bad, C.badBg, 'Unshaped round beam', 'Light goes up and into oncoming eyes', false);
    b += panel(614, C.good, C.goodBg, 'Cut-off beam', 'Light stays on the road', true);
    b += box(56, 520, 1088, 70);
    b += `<line x1="600" y1="534" x2="600" y2="576" stroke="${C.line}" stroke-width="2"/>`;
    b += t(80, 562, 'LUMENS', 14, C.brand, { bold: 1, ls: 1.2 }) + t(160, 562, 'Total light, in every direction', 17, C.ink);
    b += t(624, 562, 'LUX', 14, C.brand, { bold: 1, ls: 1.2 }) + t(676, 562, 'Light that lands on the road', 17, C.ink);
    diagrams['bike-light-beam-cutoff'] = frame(
      'Same lumens, two very different beams',
      'Beam shape decides how much light lands on the road, not the lumen number',
      b);
  }

  /* 8. Trainer types compared */
  {
    let b = '';
    const panel = (x, color, bg, head, drawing, note, rows) => {
      let s = box(x, 150, 502, 420, { stroke: color, sw: 2.5 }) +
        `<rect x="${x}" y="150" width="502" height="52" rx="12" fill="${bg}"/><rect x="${x}" y="190" width="502" height="12" fill="${bg}"/>` +
        t(x + 26, 184, head, 21, color, { bold: 1 }) + drawing(x) + lines(note, x + 250, 258, 16, C.ink2, undefined);
      rows.forEach(([k, v], i) => {
        const y = 384 + i * 46;
        s += t(x + 24, y, k, 13, color, { bold: 1, ls: 1.2 }) + t(x + 130, y, v, 17, C.ink);
      });
      return s;
    };
    const wheelOn = x => {
      const cx = x + 130, cy = 262;
      return `<circle cx="${cx}" cy="${cy}" r="46" fill="none" stroke="${C.ink2}" stroke-width="7"/><circle cx="${cx}" cy="${cy}" r="6" fill="${C.ink2}"/>` +
        `<circle cx="${cx + 4}" cy="${cy + 58}" r="12" fill="${C.brand}"/><rect x="${cx - 50}" y="${cy + 70}" width="108" height="8" rx="3" fill="${C.ink3}"/>`;
    };
    const direct = x => {
      const cx = x + 140, cy = 262;
      return `<circle cx="${cx}" cy="${cy}" r="52" fill="none" stroke="${C.line}" stroke-width="3" stroke-dasharray="6 6"/>` +
        `<circle cx="${x + 56}" cy="${cy + 20}" r="32" fill="none" stroke="${C.ink2}" stroke-width="5"/>` +
        `<line x1="${x + 56}" y1="${cy - 12}" x2="${cx}" y2="${cy - 24}" stroke="${C.ink2}" stroke-width="3"/>` +
        `<line x1="${x + 56}" y1="${cy + 52}" x2="${cx}" y2="${cy + 24}" stroke="${C.ink2}" stroke-width="3"/>` +
        `<circle cx="${cx}" cy="${cy}" r="24" fill="${C.brand}"/><circle cx="${cx}" cy="${cy}" r="8" fill="#fff"/>`;
    };
    b += panel(56, C.ink3, '#f1f0ec', 'Wheel-on', wheelOn, ['Roller presses on', 'the rear tire'], [
      ['FIT', 'Fits most bikes, no cassette'], ['ACCURACY', 'Tire contact adds variation'], ['TIRE WEAR', 'Wears the rear tire'], ['NOISE', 'Generally louder']]);
    b += panel(642, C.brand, C.brandLight, 'Direct-drive', direct, ['Rear wheel removed,', 'chain runs on the', "trainer's cassette"], [
      ['FIT', 'Needs matching axle and cassette'], ['ACCURACY', 'Measured without tire slip'], ['TIRE WEAR', 'None, the wheel is off'], ['NOISE', 'Generally quieter']]);
    diagrams['trainer-types-compared'] = frame(
      'Wheel-on vs direct-drive trainers',
      'Where the tire sits changes accuracy, wear and noise more than maximum watts do',
      b);
  }

  /* Batch 2 helpers */
  const headCard = (x, y, w, h, color, bg, head) =>
    box(x, y, w, h, { stroke: color, sw: 2.5 }) +
    `<rect x="${x}" y="${y}" width="${w}" height="52" rx="12" fill="${bg}"/><rect x="${x}" y="${y + 40}" width="${w}" height="12" fill="${bg}"/>` +
    t(x + 26, y + 34, head, 21, color, { bold: 1 });
  const checkCard = (x, y, w, h, n, head, desc, chars) =>
    box(x, y, w, h) + badge(x + 34, y + 38, n) + t(x + 62, y + 45, head, 20, C.ink, { bold: 1 }) + wrap(desc, x + 24, y + 86, chars, 17, C.ink2);
  const checklist = (rows, y0, step, h, tx) => {
    let s = '';
    rows.forEach(([label, text], i) => {
      const y = y0 + i * step;
      s += box(56, y, 1088, h) +
        `<circle cx="92" cy="${y + h / 2}" r="15" fill="${C.goodBg}" stroke="${C.good}" stroke-width="2"/>` +
        t(92, y + h / 2 + 6, '✓', 17, C.good, { anchor: 'middle', bold: 1 }) +
        t(122, y + h / 2 + 7, label, 21, C.ink, { bold: 1 }) + t(tx, y + h / 2 + 7, text, 19, C.ink2);
    });
    return s;
  };
  const rideChoice = (y, text, sub) =>
    box(56, y, 1088, 80, { dash: true, stroke: C.ink3, fill: 'none' }) +
    t(86, y + 36, text, 20, C.ink, { bold: 1 }) + t(86, y + 62, sub, 17, C.ink2);

  /* 9. Bike computer battery reality */
  {
    let b = '';
    b += box(56, 150, 1088, 240);
    b += t(80, 213, 'Box figure', 19, C.ink, { bold: 1 }) + `<rect x="270" y="186" width="850" height="44" rx="8" fill="${C.ink3}"/>`;
    b += t(290, 215, 'Measured in a light mode', 17, '#fff', { bold: 1 });
    b += t(80, 283, 'Your ride', 19, C.ink, { bold: 1 }) + box(270, 258, 850, 44, { dash: true, stroke: C.ink3, rx: 8, fill: 'none' });
    b += `<rect x="270" y="258" width="360" height="44" rx="8" fill="${C.brand}"/>` + t(290, 287, 'Less runtime in real use', 17, '#fff', { bold: 1 });
    ['Turn-by-turn navigation', 'Backlight on', 'Several sensors connected'].forEach((l, i) => {
      const x = 80 + i * 348;
      b += box(x, 336, 336, 44, { fill: C.badBg, stroke: C.bad }) + t(x + 168, 365, l, 17, C.bad, { anchor: 'middle', bold: 1 });
    });
    b += t(80, 326, 'EACH ONE CUTS REAL RUNTIME', 13, C.ink3, { bold: 1, ls: 1.2 });
    b += headCard(56, 412, 530, 176, C.good, C.goodBg, 'Check: runtime in navigation mode');
    b += wrap('Look for a figure stated with navigation running, not only the best case.', 80, 490, 46, 17, C.ink2);
    b += headCard(614, 412, 530, 176, C.good, C.goodBg, 'Check: ANT+ and Bluetooth sensors');
    b += wrap('Match the sensors you already own, such as power, heart rate or cadence.', 638, 490, 46, 17, C.ink2);
    diagrams['bike-computer-battery-reality'] = frame(
      'Bike computer battery: box vs your ride',
      'The box figure is usually a light mode. Navigation, backlight and sensors cut real runtime',
      b);
  }

  /* 10. Tire gauge accuracy vs resolution */
  {
    let b = '';
    b += headCard(56, 150, 530, 262, C.ink3, '#f1f0ec', 'Resolution');
    b += headCard(614, 150, 530, 262, C.brand, C.brandLight, 'Accuracy');
    for (let i = 0; i <= 40; i++) {
      const x = 86 + i * 11, tall = i % 5 === 0;
      b += `<line x1="${x}" y1="${tall ? 258 : 266}" x2="${x}" y2="282" stroke="${C.ink2}" stroke-width="2"/>`;
    }
    b += t(86, 244, 'Display steps', 15, C.ink3, { bold: 1 });
    b += wrap('How finely the display divides the scale. It says nothing about whether the reading is right.', 80, 330, 46, 17, C.ink2);
    const ax = 644, base = 280;
    b += `<line x1="${ax}" y1="${base}" x2="${ax + 470}" y2="${base}" stroke="${C.ink2}" stroke-width="3"/>`;
    b += `<polygon points="${ax + 180},${base - 4} ${ax + 168},${base - 24} ${ax + 192},${base - 24}" fill="${C.good}"/>`;
    b += `<polygon points="${ax + 320},${base - 4} ${ax + 308},${base - 24} ${ax + 332},${base - 24}" fill="${C.brand}"/>`;
    b += t(ax + 180, base - 36, 'True pressure', 15, C.good, { anchor: 'middle', bold: 1 }) + t(ax + 320, base - 36, 'Display shows', 15, C.brand, { anchor: 'middle', bold: 1 });
    b += `<path d="M${ax + 180} ${base + 14} V${base + 26} H${ax + 320} V${base + 14}" fill="none" stroke="${C.bad}" stroke-width="2.5"/>`;
    b += t(ax + 250, base + 50, 'Gap', 16, C.bad, { anchor: 'middle', bold: 1 });
    b += wrap('How close the reading is to the true pressure. This is what you actually need.', 638, 372, 46, 17, C.ink2);
    b += box(56, 430, 1088, 52, { fill: C.brandLight, stroke: C.brand });
    b += t(600, 464, 'A display can show 0.1 PSI steps and still be off by more than a step.', 19, C.brand, { anchor: 'middle', bold: 1 });
    b += box(56, 500, 530, 88) + t(80, 534, 'Check pressure cold', 20, C.ink, { bold: 1 }) + t(80, 562, 'Before driving, or after the car has rested.', 17, C.ink2);
    b += box(614, 500, 530, 88) + t(638, 534, 'Use the door-jamb placard number', 20, C.ink, { bold: 1 }) + t(638, 562, 'Not the maximum printed on the sidewall.', 17, C.ink2);
    diagrams['tire-gauge-accuracy-vs-resolution'] = frame(
      'Tire gauge: resolution vs accuracy',
      'More decimal places on the display do not make the reading closer to the truth',
      b);
  }

  /* 11. Heated cushion power check */
  {
    let b = '';
    const node = (x, label, sub, o = {}) =>
      box(x, 150, 300, 110, { stroke: o.stroke, fill: o.fill, sw: o.sw }) +
      t(x + 150, 192, label, 22, o.color ?? C.ink, { bold: 1, anchor: 'middle' }) + t(x + 150, 226, sub, 16, C.ink2, { anchor: 'middle' });
    b += node(56, '12V socket', 'Where the power comes from') + node(450, 'Fuse', 'Protects the circuit') + node(844, 'Heated cushion', 'Draws power to heat', { stroke: C.brand, fill: C.brandLight, sw: 2.5, color: C.brand });
    b += arrowR(366, 440, 205, C.ink2, false) + arrowR(760, 834, 205, C.ink2, false);
    b += checkCard(56, 290, 346, 160, 1, 'Socket fuse rating', 'Find it in the car manual. The cushion must fit within it.', 32);
    b += checkCard(427, 290, 346, 160, 2, 'Live with ignition off?', 'Some sockets stay powered after the key is out. Test it with the ignition off.', 32);
    b += checkCard(798, 290, 346, 160, 3, 'Auto shut-off timer', 'So it cannot run down the battery or keep heating unattended.', 32);
    b += box(56, 480, 1088, 64, { fill: C.goodBg, stroke: C.good });
    b += t(600, 520, 'Three quick checks before first use.', 19, C.good, { anchor: 'middle', bold: 1 });
    diagrams['heated-cushion-power-check'] = frame(
      'Heated cushion: check the power first',
      'It runs from the 12V socket, so the socket and the shut-off matter as much as the heat',
      b);
  }

  /* 12. Car vacuum corded vs cordless */
  {
    let b = '';
    const chart = (x, color, bg, head, cap, endY) => {
      let s = headCard(x, 150, 530, 282, color, bg, head) + t(x + 26, 234, cap, 17, color, { bold: 1 });
      s += `<line x1="${x + 50}" y1="252" x2="${x + 50}" y2="390" stroke="${C.ink3}" stroke-width="2"/><line x1="${x + 50}" y1="390" x2="${x + 490}" y2="390" stroke="${C.ink3}" stroke-width="2"/>`;
      s += t(x + 60, 266, 'Suction', 14, C.ink3, { bold: 1, ls: 1.2 });
      s += `<line x1="${x + 50}" y1="284" x2="${x + 480}" y2="${endY}" stroke="${color}" stroke-width="5" stroke-linecap="round"/>`;
      s += t(x + 50, 416, 'Start of job', 15, C.ink3) + t(x + 490, 416, 'End of job', 15, C.ink3, { anchor: 'end' });
      return s;
    };
    b += chart(56, C.good, C.goodBg, 'Corded 12V', 'Holds suction for the whole job', 284);
    b += chart(614, C.bad, C.badBg, 'Cordless', 'Suction fades as the battery drains', 366);
    b += box(56, 452, 530, 136) + t(80, 488, 'Runtime at usable power', 20, C.ink, { bold: 1 }) + wrap('Matters more than the peak suction number, which is a brief best case.', 80, 518, 46, 17, C.ink2);
    b += box(614, 452, 530, 136) + t(638, 488, 'Pet hair needs agitation', 20, C.ink, { bold: 1 }) + wrap('A brush or rubber tool lifts hair from fabric. Suction alone often leaves it woven in.', 638, 518, 46, 17, C.ink2);
    diagrams['car-vacuum-corded-vs-cordless'] = frame(
      'Car vacuum: corded vs cordless',
      'Suction over the whole job beats the peak number on the box',
      b);
  }

  /* 13. Cyclist gift fit checks */
  {
    let b = checklist([
      ['Trainer', 'Drivetrain and axle type match their bike'],
      ['Radar light', 'A compatible bike computer, or a phone on the bars'],
      ['Trunk rack', 'Fits their car, and is not for e-bikes'],
      ['Inflator', 'Valve type: Presta or Schrader'],
    ], 150, 86, 74, 300);
    b += rideChoice(500, 'Helmets and clothing: let the rider choose', 'Fit and style are personal. A gift card avoids a wrong size.');
    diagrams['cyclist-gift-fit-checks'] = frame(
      'Check before you buy a cycling gift',
      'One compatibility check per item before you buy',
      b);
  }

  /* 14. Rider gift fit checks */
  {
    let b = checklist([
      ['Battery maintainer', 'Lead-acid or lithium: it must match the battery type'],
      ['Phone mount', 'Handlebar diameter, and the phone and its case'],
      ['Inflator', 'For topping up, not inflating from flat'],
    ], 150, 108, 90, 350);
    b += rideChoice(496, 'Helmets and protective gear: let the rider choose', 'Fit and certification are personal. A gift card avoids a wrong size.');
    diagrams['rider-gift-fit-checks'] = frame(
      'Check before you buy a motorcycle gift',
      'One compatibility check per item before you buy',
      b);
  }

  /* ---------- Batch: Dec 2026 mechanism diagrams ---------- */

  /* 1. Ice scraper blade and grit */
  {
    let b = '';
    const blade = (x, y) => `<polygon points="${x},${y - 100} ${x + 40},${y - 100} ${x + 150},${y} ${x + 112},${y}" fill="${C.ink}"/>`;
    const panel = (x, color, bg, head, cap, grit) => {
      let s = headCard(x, 150, 530, 252, color, bg, head);
      s += t(x + 26, 234, cap, 17, color, { bold: 1 });
      const gy = 350;
      s += `<rect x="${x + 30}" y="${gy}" width="470" height="18" fill="${C.ink2}" rx="3"/>` + t(x + 36, gy + 36, 'GLASS', 13, C.ink3, { bold: 1, ls: 1.2 });
      s += blade(x + 130, gy);
      if (grit) {
        s += `<circle cx="${x + 252}" cy="${gy - 6}" r="6" fill="${C.bad}"/>`;
        s += `<line x1="${x + 252}" y1="${gy + 2}" x2="${x + 470}" y2="${gy + 2}" stroke="${C.bad}" stroke-width="3" stroke-linecap="round"/>`;
        s += t(x + 390, gy - 16, 'Scratch', 16, C.bad, { bold: 1, anchor: 'middle' });
        s += t(x + 266, gy - 18, 'Grit', 16, C.bad, { bold: 1 });
      } else {
        s += `<rect x="${x + 262}" y="${gy - 14}" width="210" height="14" rx="3" fill="${C.line}" stroke="${C.ink3}" stroke-width="2" stroke-dasharray="6 5"/>`;
        s += t(x + 367, gy - 24, 'Clean ice', 16, C.ink2, { bold: 1, anchor: 'middle' });
      }
      return s;
    };
    b += panel(56, C.bad, C.badBg, 'Grit trapped under the blade', 'Any blade drags it across the glass', true);
    b += panel(614, C.good, C.goodBg, 'Clean blade, clean ice', 'Nothing hard to drag', false);
    b += checkCard(56, 424, 346, 164, 1, 'Brass or plastic', 'On clean ice either blade glides. Keep the blade and glass free of grit.', 32);
    b += checkCard(427, 424, 346, 164, 2, 'Soften thick ice first', 'Run the defroster or spray a de-icer, then scrape. Less force, less risk.', 32);
    b += checkCard(798, 424, 346, 164, 3, 'Soft head on paint', 'For snow on paint, use a foam or soft head. Keep hard blades for glass.', 32);
    diagrams['ice-scraper-blade-grit'] = frame(
      'Why an ice scraper scratches glass',
      'Trapped grit does the scratching, whatever the blade is made of',
      b);
  }

  /* 2. Battery charger stages */
  {
    let b = '';
    const chart = (x, color, bg, head, cap, pts, marks) => {
      let s = headCard(x, 150, 530, 282, color, bg, head) + t(x + 26, 234, cap, 17, color, { bold: 1 });
      s += `<line x1="${x + 50}" y1="252" x2="${x + 50}" y2="390" stroke="${C.ink3}" stroke-width="2"/><line x1="${x + 50}" y1="390" x2="${x + 490}" y2="390" stroke="${C.ink3}" stroke-width="2"/>`;
      s += t(x + 60, 268, 'Current', 14, C.ink3, { bold: 1, ls: 1.2 });
      s += `<polyline points="${pts.map(([px, py]) => `${x + px},${py}`).join(' ')}" fill="none" stroke="${color}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/>`;
      s += marks(x);
      return s;
    };
    b += chart(56, C.good, C.goodBg, 'Smart charger', 'Stages step the current down', [[50, 300], [190, 300], [340, 350], [490, 350]], x =>
      `<line x1="${x + 190}" y1="260" x2="${x + 190}" y2="390" stroke="${C.line}" stroke-width="2" stroke-dasharray="4 5"/><line x1="${x + 340}" y1="260" x2="${x + 340}" y2="390" stroke="${C.line}" stroke-width="2" stroke-dasharray="4 5"/>` +
      t(x + 120, 416, 'Bulk', 16, C.ink2, { anchor: 'middle', bold: 1 }) + t(x + 265, 416, 'Absorption', 16, C.ink2, { anchor: 'middle', bold: 1 }) + t(x + 415, 416, 'Float / maintain', 16, C.ink2, { anchor: 'middle', bold: 1 }));
    b += chart(614, C.bad, C.badBg, 'Plain charger', 'Keeps pushing after the battery is full', [[50, 330], [490, 330]], x =>
      t(x + 270, 312, 'Same current, whatever the battery needs', 15, C.ink2, { anchor: 'middle' }) +
      t(x + 270, 416, 'Time', 16, C.ink2, { anchor: 'middle', bold: 1 }));
    b += box(56, 452, 420, 136) + t(80, 488, 'Amps set speed, not safety', 20, C.ink, { bold: 1 }) + wrap('Higher amps charge faster. The stages and cut-offs are what protect the battery.', 80, 518, 40, 17, C.ink2);
    b += box(500, 452, 644, 136) + t(524, 488, 'Match the mode to the battery type', 20, C.ink, { bold: 1 });
    ['Flooded', 'AGM', 'Lithium'].forEach((l, i) => {
      const x = 524 + i * 204;
      b += box(x, 502, 190, 46, { fill: C.brandLight, stroke: C.brand }) + t(x + 95, 533, l, 18, C.brand, { anchor: 'middle', bold: 1 });
    });
    b += t(524, 574, 'Each type has its own profile. A wrong one can undercharge or damage it.', 15, C.ink2);
    diagrams['battery-charger-stages'] = frame(
      'Smart charger stages vs a plain charger',
      'Stages taper the current as the battery fills. A plain charger just keeps pushing',
      b);
  }

  /* 3. Wax vs spray coating vs ceramic */
  {
    let b = '';
    const col = (i, head, sub, thick, life, lifeText, color) => {
      const x = 56 + i * 371, w = 346;
      let s = box(x, 150, w, 300, { stroke: color, sw: 2.5 }) + t(x + 24, 192, head, 21, color, { bold: 1 }) + t(x + 24, 218, sub, 16, C.ink2);
      s += t(x + 24, 256, 'COAT THICKNESS', 13, C.ink3, { bold: 1, ls: 1.2 });
      s += `<rect x="${x + 24}" y="${300 - thick}" width="${w - 48}" height="${thick}" fill="${color}"/>`;
      s += `<rect x="${x + 24}" y="300" width="${w - 48}" height="22" fill="${C.ink2}" rx="3"/>` + t(x + 30, 316, 'PAINT', 12, '#fff', { bold: 1, ls: 1.2 });
      s += t(x + 24, 360, 'LIFESPAN', 13, C.ink3, { bold: 1, ls: 1.2 });
      s += box(x + 24, 372, w - 48, 22, { stroke: C.line, rx: 6, fill: C.bg }) + `<rect x="${x + 24}" y="372" width="${(w - 48) * life}" height="22" rx="6" fill="${color}"/>`;
      s += t(x + 24, 430, lifeText, 22, color, { bold: 1 });
      return s;
    };
    b += col(0, 'Wax', 'Thin layer, easy to apply', 4, 0.18, 'Weeks', C.ink3);
    b += col(1, 'Spray sealant', 'Thin layer, spray ceramic too', 7, 0.5, 'Months', C.accent);
    b += col(2, 'True ceramic coating', 'Thicker layer, prep and cure', 18, 1, 'Years', C.brand);
    b += box(56, 474, 1088, 114, { fill: C.brandLight, stroke: C.brand });
    b += t(86, 514, 'Prep decides how well any of them bonds', 21, C.brand, { bold: 1 });
    b += t(86, 546, 'Wash, decontaminate and strip old product first. A coat on a dirty surface bonds poorly.', 17, C.ink2);
    diagrams['spray-coating-vs-ceramic'] = frame(
      'Wax, spray coating or ceramic',
      'Thickness and lifespan in relative terms: a thicker layer lasts longer and needs more prep',
      b);
  }

  /* 4. Motorcycle cover moisture */
  {
    let b = '';
    const panel = (x, color, bg, head, cap, vented) => {
      let s = headCard(x, 150, 530, 270, color, bg, head) + t(x + 26, 234, cap, 17, color, { bold: 1 });
      const gy = 392;
      s += `<path d="M${x + 60} ${gy} C${x + 60} 250 ${x + 470} 250 ${x + 470} ${gy} Z" fill="${C.card}" stroke="${color}" stroke-width="3"/>`;
      s += `<line x1="${x + 30}" y1="${gy}" x2="${x + 500}" y2="${gy}" stroke="${C.ink2}" stroke-width="3"/>`;
      s += `<circle cx="${x + 180}" cy="${gy - 22}" r="20" fill="none" stroke="${C.ink2}" stroke-width="5"/><circle cx="${x + 350}" cy="${gy - 22}" r="20" fill="none" stroke="${C.ink2}" stroke-width="5"/>`;
      s += `<rect x="${x + 180}" y="${gy - 64}" width="170" height="22" rx="6" fill="${C.ink2}"/>`;
      if (!vented) {
        [[150, 330], [215, 312], [290, 306], [365, 312], [410, 336]].forEach(([dx, dy]) => { s += `<circle cx="${x + dx}" cy="${dy}" r="5" fill="${C.bad}"/>`; });
        s += `<circle cx="${x + 235}" cy="${gy - 52}" r="4" fill="${C.bad}"/><circle cx="${x + 300}" cy="${gy - 40}" r="4" fill="${C.bad}"/>`;
        s += t(x + 265, 266, 'Droplets form inside', 15, C.bad, { anchor: 'middle', bold: 1 });
      } else {
        [190, 265, 340].forEach(dx => {
          s += `<line x1="${x + dx}" y1="326" x2="${x + dx}" y2="296" stroke="${C.good}" stroke-width="3" stroke-linecap="round" stroke-dasharray="1 8"/>`;
          s += `<polygon points="${x + dx},282 ${x + dx - 7},296 ${x + dx + 7},296" fill="${C.good}"/>`;
        });
        s += t(x + 265, 266, 'Vents + breathable fabric', 15, C.good, { anchor: 'middle', bold: 1 });
      }
      return s;
    };
    b += panel(56, C.bad, C.badBg, 'Sealed cover', 'Trapped moisture condenses and corrodes', false);
    b += panel(614, C.good, C.goodBg, 'Vented, breathable cover', 'Moisture escapes and the bike stays dry', true);
    b += checkCard(56, 442, 530, 146, 1, 'Heat-resistant exhaust panel', 'Fabric over a hot exhaust can melt. A heat-resistant panel there, and let the bike cool first.', 48);
    b += checkCard(614, 442, 530, 146, 2, 'Straps against wind', 'A loose cover flaps and rubs the paint, and can blow off. Straps keep it still.', 48);
    diagrams['motorcycle-cover-moisture'] = frame(
      'Why a sealed bike cover traps moisture',
      'Damp air condenses under a sealed cover. Vents and breathable fabric let it out',
      b);
  }

  /* 5. Floor pump gauge range */
  {
    let b = '';
    const row = (y, head, sub, zoneW, cap, color) => {
      let s = box(56, y, 1088, 124);
      s += t(80, y + 56, head, 19, C.ink, { bold: 1 }) + t(80, y + 82, sub, 15, C.ink3);
      s += `<rect x="300" y="${y + 36}" width="${zoneW}" height="48" rx="6" fill="${C.brandLight}" stroke="${C.brand}" stroke-width="2"/>`;
      s += t(304, y + 29, 'Your riding range', 14, C.brand, { bold: 1 });
      for (let i = 0; i <= 40; i++) {
        const x = 300 + i * 20, tall = i % 5 === 0;
        s += `<line x1="${x}" y1="${y + 44}" x2="${x}" y2="${y + (tall ? 72 : 60)}" stroke="${C.ink2}" stroke-width="2"/>`;
      }
      s += t(300, y + 108, cap, 17, color, { bold: 1 });
      return s;
    };
    b += row(150, 'High-range gauge', 'Tops out at a high number', 100, 'Low-pressure riding sits in a few marks, so small changes are hard to read', C.bad);
    b += row(288, 'Lower-range gauge', 'Marks packed where you ride', 500, 'The same pressures spread across many marks, so you can set them closely', C.good);
    b += checkCard(56, 430, 346, 158, 1, 'Match range to riding', 'Low-pressure MTB and gravel want a low-range gauge. Road riders can use a higher one.', 34);
    b += checkCard(427, 430, 346, 158, 2, 'Volume vs pressure pump', 'High-volume: fewer strokes for wide tires. High-pressure: easier strokes at road pressures.', 34);
    b += checkCard(798, 430, 346, 158, 3, 'Head seals both valves', 'It should fit Presta and Schrader and lock on without hissing air.', 34);
    diagrams['floor-pump-gauge-range'] = frame(
      'Floor pump gauge: range matters',
      'A gauge that tops out high packs your riding pressures into a few coarse marks',
      b);
  }

  /* 6. Helmet comms: Bluetooth vs mesh */
  {
    let b = '';
    const rider = (cx, cy, n, o = {}) =>
      `<circle cx="${cx}" cy="${cy}" r="24" fill="${o.fill ?? C.card}" stroke="${o.stroke ?? C.ink}" stroke-width="3"${o.dash ? ' stroke-dasharray="6 5"' : ''}/>` + t(cx, cy + 6, 'R' + n, 17, o.stroke ?? C.ink, { anchor: 'middle', bold: 1 });
    const link = (x1, y1, x2, y2, color, dash) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${color}" stroke-width="3.5"${dash ? ' stroke-dasharray="7 6"' : ''}/>`;
    const bt = x => {
      let s = headCard(x, 150, 530, 270, C.bad, C.badBg, 'Bluetooth intercom') + t(x + 26, 234, 'Riders link in pairs, one after another', 17, C.bad, { bold: true });
      const xs = [70, 190, 340, 460].map(v => x + v - 10), y = 316;
      s += link(xs[0] + 24, y, xs[1] - 24, y, C.ink) + link(xs[1] + 24, y, xs[2] - 24, y, C.bad, true) + link(xs[2] + 24, y, xs[3] - 24, y, C.ink);
      xs.forEach((cx, i) => { s += rider(cx, y, i + 1, i > 1 ? { stroke: C.ink3, dash: true } : {}); });
      const mx = (xs[1] + xs[2]) / 2;
      s += t(mx, y + 8, '✕', 24, C.bad, { anchor: 'middle', bold: 1 });
      s += t(mx, y - 34, 'Link drops', 15, C.bad, { anchor: 'middle', bold: 1 });
      s += t(x + 265, 392, 'R3 and R4 lose the chain', 17, C.bad, { anchor: 'middle', bold: 1 });
      return s;
    };
    const mesh = x => {
      let s = headCard(x, 150, 530, 270, C.good, C.goodBg, 'Mesh intercom') + t(x + 26, 234, 'Riders join a group and the network re-forms', 17, C.good, { bold: true });
      const p = { 1: [x + 90, 322], 2: [x + 215, 277], 3: [x + 215, 362], 4: [x + 340, 322], 5: [x + 450, 322] };
      const L = (a, c, color, dash) => link(p[a][0], p[a][1], p[c][0], p[c][1], color, dash);
      s += L(1, 2, C.bad, true) + L(2, 3, C.bad, true) + L(2, 4, C.bad, true) + L(1, 3, C.good) + L(3, 4, C.good) + L(4, 5, C.good);
      Object.entries(p).forEach(([n, [cx, cy]]) => { s += rider(cx, cy, n, n === '2' ? { stroke: C.bad, dash: true } : {}); });
      s += t(p[2][0] + 36, p[2][1] - 14, 'Drops out', 15, C.bad, { bold: 1 });
      s += t(x + 265, 410, 'The others stay linked', 17, C.good, { anchor: 'middle', bold: 1 });
      return s;
    };
    b += bt(56) + mesh(614);
    b += box(56, 442, 1088, 146);
    b += t(86, 488, 'Stated range assumes line of sight', 21, C.ink, { bold: 1 });
    b += wrap('Hills, buildings, traffic and other riders cut it. Treat the figure on the box as a best case, not a promise.', 86, 522, 56, 17, C.ink2);
    b += `<line x1="760" y1="560" x2="1120" y2="560" stroke="${C.ink2}" stroke-width="3"/>`;
    b += `<polygon points="890,560 940,486 990,560" fill="${C.line}" stroke="${C.ink3}" stroke-width="2.5"/>`;
    b += `<circle cx="790" cy="546" r="9" fill="${C.brand}"/><circle cx="1090" cy="546" r="9" fill="${C.brand}"/>`;
    b += `<line x1="802" y1="530" x2="1078" y2="530" stroke="${C.bad}" stroke-width="3" stroke-dasharray="8 7"/>`;
    b += t(940, 474, 'Terrain blocks the link', 15, C.bad, { anchor: 'middle', bold: 1 });
    diagrams['helmet-comms-mesh-vs-bluetooth'] = frame(
      'Bluetooth intercom vs mesh for riders',
      'Pairs chain and break at a dropped link. A mesh group re-forms around it',
      b);
  }
}

await mkdir(OUT, { recursive: true });
/**
 * Diagrams are written twice. src/assets/images is what articles import, so Astro
 * optimizes and content-hashes it. public/diagrams is a byte copy at a permanent,
 * unhashed URL, because /diagrams/ invites other sites to embed these: a hashed
 * filename would break every third-party embed the next time this script runs.
 */
await mkdir(PUBLIC_OUT, { recursive: true });
const titles = {};
for (const [name, svg] of Object.entries(diagrams)) {
  const buf = await sharp(Buffer.from(svg)).webp({ quality: 90 }).toBuffer();
  await writeFile(`${OUT}/${name}.webp`, buf);
  await writeFile(`${PUBLIC_OUT}/${name}.webp`, buf);
  titles[name] = {
    title: (svg.match(/<title>([^<]*)<\/title>/) || [, name])[1],
    sub: (svg.match(/<desc>([^<]*)<\/desc>/) || [, ''])[1],
  };
  console.log(`  ${name}.webp`);
}

/**
 * The site reads this file in two places: /diagrams/ lists every diagram from it,
 * and ArticleLayout uses its keys to decide whether a hero image is one of ours
 * and so may carry the reuse offer. It is written here, from the same objects that
 * produced the images, so it cannot fall out of step with what was actually drawn.
 */
await mkdir(DATA_DIR, { recursive: true });
await writeFile(`${DATA_DIR}/diagrams.json`, JSON.stringify(titles, null, 1) + '\n');

console.log(`\n${Object.keys(diagrams).length} diagrams written to ${OUT} and ${PUBLIC_OUT}`);
console.log(`${Object.keys(titles).length} titles written to ${DATA_DIR}/diagrams.json`);
