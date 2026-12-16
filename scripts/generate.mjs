import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const USERNAME = process.env.GITHUB_USERNAME || 'debangshuuii';
const OFFLINE = process.argv.includes('--offline');

const THEME = {
  bg: '#09090b',
  card: '#111114',
  tile: '#18181c',
  border: '#27272a',
  crimson: '#ff3b30',
  crimsonBright: '#ff6b63',
  amber: '#fb923c',
  text: '#fafafa',
  muted: '#a1a1aa',
  dim: '#71717a',
};

const LANG_COLORS = {
  TypeScript: '#3178c6',
  JavaScript: '#f7df1e',
  HTML: '#e34f26',
  CSS: '#38bdf8',
  Python: '#3572a5',
  'Full-Stack': '#ff3b30',
  Other: '#ff3b30',
};

const FEATURED_PROJECTS = [
  {
    id: 'synapse',
    index: '01',
    name: 'Synapse',
    tag: 'Full-Stack',
    desc: 'Flagship intelligent web platform with modern architecture.',
    accent: '#ff3b30',
  },
  {
    id: 'ghosttrace',
    index: '02',
    name: 'GhostTRACE',
    tag: 'TypeScript',
    desc: 'Real-time tracing, diagnostics & security observability.',
    accent: '#3178c6',
  },
  {
    id: 'proofix',
    index: '03',
    name: 'PROOFix',
    tag: 'TypeScript',
    desc: 'Automated verification & developer workflow tooling.',
    accent: '#fb923c',
  },
  {
    id: 'sahay',
    index: '04',
    name: 'Sahay',
    tag: 'TypeScript',
    desc: 'Accessible, community-first assistive web application.',
    accent: '#22c55e',
  },
  {
    id: 'drawild',
    index: '05',
    name: 'DraWILD',
    tag: 'TypeScript',
    desc: 'Interactive HTML5 canvas & fluid creative drawing UI.',
    accent: '#a855f7',
  },
  {
    id: 'landslide',
    index: '06',
    name: 'LANDSLIDE-DETECTOR1',
    tag: 'TypeScript',
    desc: 'Early-warning geospatial hazard detection system.',
    accent: '#ef4444',
  },
];

function escapeXml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

async function loadData() {
  const cacheDir = path.join(ROOT, '.cache');
  if (OFFLINE && fs.existsSync(path.join(cacheDir, 'contributions.html'))) {
    const html = fs.readFileSync(path.join(cacheDir, 'contributions.html'), 'utf8');
    return {
      user: { login: USERNAME, name: 'DEBANGSHU SINHA', public_repos: 14, followers: 4 },
      repos: [
        { name: 'PROOFix', language: 'TypeScript', stargazers_count: 0 },
        { name: 'Sahay', language: 'TypeScript', stargazers_count: 0 },
        { name: 'GhostTRACE', language: 'TypeScript', stargazers_count: 0 },
        { name: 'DraWILD', language: 'TypeScript', stargazers_count: 0 },
        { name: 'LANDSLIDE-DETECTOR1', language: 'TypeScript', stargazers_count: 1 },
        { name: 'Aasra', language: 'TypeScript', stargazers_count: 1 },
        { name: 'QR-RAKSHA', language: 'JavaScript', stargazers_count: 0 },
        { name: 'TrailQR-RAKSHA', language: 'JavaScript', stargazers_count: 0 },
        { name: 'FOR-HER-', language: 'JavaScript', stargazers_count: 0 },
        { name: 'puja-pass-control', language: 'HTML', stargazers_count: 0 },
        { name: 'the-joy-of-bengal', language: 'HTML', stargazers_count: 0 },
      ],
      contributionsHtml: html,
    };
  }

  const headers = { 'User-Agent': `${USERNAME}-profile-generator` };
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;

  const [userRes, reposRes, contribRes] = await Promise.all([
    fetch(`https://api.github.com/users/${USERNAME}`, { headers }),
    fetch(`https://api.github.com/users/${USERNAME}/repos?per_page=100&sort=updated`, { headers }),
    fetch(`https://github.com/users/${USERNAME}/contributions`, {
      headers: { 'User-Agent': `${USERNAME}-profile-generator` },
    }),
  ]);

  if (!userRes.ok) throw new Error(`GitHub user fetch failed: ${userRes.status}`);
  const user = await userRes.json();
  const repos = reposRes.ok ? await reposRes.json() : [];
  const contributionsHtml = contribRes.ok ? await contribRes.text() : '';
  return { user, repos: Array.isArray(repos) ? repos : [], contributionsHtml };
}

function parseContributions(html) {
  const totalMatch = html.match(/([\d,]+)\s+contributions\s+in\s+the\s+last\s+year/i);
  const totalText = totalMatch ? totalMatch[1] : '0';

  const days = [];
  for (const tag of html.match(/<td[^>]*class="ContributionCalendar-day"[^>]*>/g) || []) {
    const dateM = tag.match(/data-date="(\d{4}-\d{2}-\d{2})"/);
    const levelM = tag.match(/data-level="(\d)"/);
    if (dateM && levelM) days.push({ date: dateM[1], level: Number(levelM[1]) });
  }
  if (days.length === 0) {
    for (const m of html.matchAll(/data-date="(\d{4}-\d{2}-\d{2})"[^>]*data-level="(\d)"/g)) {
      days.push({ date: m[1], level: Number(m[2]) });
    }
  }
  days.sort((a, b) => a.date.localeCompare(b.date));

  let activeDays = 0;
  let longestStreak = 0;
  let running = 0;
  for (const d of days) {
    if (d.level > 0) {
      activeDays++;
      running++;
      if (running > longestStreak) longestStreak = running;
    } else {
      running = 0;
    }
  }

  const bucketCount = 14;
  const bucketSize = Math.max(1, Math.floor(days.length / bucketCount));
  const buckets = [];
  for (let i = 0; i < bucketCount; i++) {
    const slice = days.slice(i * bucketSize, (i + 1) * bucketSize);
    const score = slice.reduce((acc, d) => acc + d.level * 4 + (d.level > 0 ? 2 : 0), 0);
    buckets.push(score);
  }
  return { totalText, activeDays, longestStreak, buckets };
}

function computeLanguages(repos) {
  const counts = {};
  let total = 0;
  for (const r of repos) {
    if (r.language) {
      counts[r.language] = (counts[r.language] || 0) + 1;
      total++;
    }
  }
  if (total === 0) return [{ name: 'TypeScript', pct: 100, color: LANG_COLORS.TypeScript }];
  return Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([name, count]) => ({
      name,
      pct: Math.round((count / total) * 100),
      color: LANG_COLORS[name] || LANG_COLORS.Other,
    }));
}

function buildHeroBanner() {
  const W = 880;
  const H = 292;

  let gridLines = '';
  for (let i = -7; i <= 7; i++) {
    const x1 = 440 + i * 42;
    const x2 = 440 + i * 135;
    gridLines += `<line x1="${x1}" y1="192" x2="${x2}" y2="${H}" stroke="#ff3b30" stroke-opacity="0.14" stroke-width="1"/>`;
  }
  for (let j = 0; j < 5; j++) {
    const y = 204 + j * 21;
    gridLines += `<line x1="0" y1="${y}" x2="${W}" y2="${y}" stroke="#ff3b30" stroke-opacity="${(0.07 + j * 0.035).toFixed(2)}" stroke-width="1"/>`;
  }

  // Floating ambient particles
  const particles = [
    { x: 140, y: 42, r: 1.6, d: '0s' },
    { x: 310, y: 210, r: 2.0, d: '1.1s' },
    { x: 520, y: 54, r: 1.8, d: '0.6s' },
    { x: 615, y: 230, r: 1.5, d: '1.8s' },
    { x: 820, y: 66, r: 2.1, d: '0.3s' },
  ]
    .map((p) => `<circle cx="${p.x}" cy="${p.y}" r="${p.r}" fill="#ff6b63" class="spark" style="animation-delay:${p.d}"/>`)
    .join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Debangshu Sinha Hero Banner">
  <style>
    .sans { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; }
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; }
    .float3d { animation: floatY 4.4s ease-in-out infinite; }
    @keyframes floatY {
      0%, 100% { transform: translateY(0px); }
      50% { transform: translateY(-10px); }
    }
    .pulseDot { animation: pulse 2s ease-in-out infinite; }
    @keyframes pulse {
      0%, 100% { opacity: 1; transform: scale(1); }
      50% { opacity: 0.4; transform: scale(0.8); }
    }
    .beam { animation: sweepBeam 3.8s ease-in-out infinite; }
    @keyframes sweepBeam {
      0% { transform: translateX(-180px); opacity: 0; }
      20% { opacity: 1; }
      80% { opacity: 1; }
      100% { transform: translateX(480px); opacity: 0; }
    }
    .orbit1 { transform-origin: 725px 142px; animation: spinOrbit 13s linear infinite; }
    .orbit2 { transform-origin: 725px 142px; animation: spinOrbitRev 19s linear infinite; }
    @keyframes spinOrbit { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
    @keyframes spinOrbitRev { from { transform: rotate(360deg); } to { transform: rotate(0deg); } }
    .spark { animation: twinkle 3.2s ease-in-out infinite; }
    @keyframes twinkle { 0%, 100% { opacity: 0.2; } 50% { opacity: 0.9; } }
  </style>
  <defs>
    <radialGradient id="crimsonGlow" cx="78%" cy="46%" r="50%">
      <stop offset="0%" stop-color="#ff3b30" stop-opacity="0.32"/>
      <stop offset="55%" stop-color="#991b1b" stop-opacity="0.1"/>
      <stop offset="100%" stop-color="#09090b" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="leftGlow" cx="18%" cy="35%" r="42%">
      <stop offset="0%" stop-color="#ff3b30" stop-opacity="0.1"/>
      <stop offset="100%" stop-color="#09090b" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="titleGrad" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#ffffff"/>
      <stop offset="68%" stop-color="#e4e4e7"/>
      <stop offset="100%" stop-color="#ff6b63"/>
    </linearGradient>
    <linearGradient id="beamGrad" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#ff3b30" stop-opacity="0"/>
      <stop offset="50%" stop-color="#ff3b30" stop-opacity="1"/>
      <stop offset="100%" stop-color="#fb923c" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="cubeTop" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#ff3b30" stop-opacity="0.42"/>
      <stop offset="100%" stop-color="#fb923c" stop-opacity="0.14"/>
    </linearGradient>
    <clipPath id="heroClip">
      <rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="16"/>
    </clipPath>
  </defs>

  <g clip-path="url(#heroClip)">
    <rect width="${W}" height="${H}" fill="${THEME.bg}"/>
    <rect width="${W}" height="${H}" fill="url(#crimsonGlow)"/>
    <rect width="${W}" height="${H}" fill="url(#leftGlow)"/>
    ${gridLines}
    ${particles}

    <!-- HUD Corner Brackets -->
    <path d="M 18 32 L 18 18 L 32 18" fill="none" stroke="#ff3b30" stroke-opacity="0.55" stroke-width="1.5"/>
    <path d="M 848 18 L 862 18 L 862 32" fill="none" stroke="#ff3b30" stroke-opacity="0.55" stroke-width="1.5"/>
    <path d="M 18 260 L 18 274 L 32 274" fill="none" stroke="#ff3b30" stroke-opacity="0.55" stroke-width="1.5"/>
    <path d="M 848 274 L 862 274 L 862 260" fill="none" stroke="#ff3b30" stroke-opacity="0.55" stroke-width="1.5"/>

    <!-- Left Content -->
    <g transform="translate(48, 48)">
      <rect x="0" y="0" width="248" height="27" rx="13.5" fill="#18181b" stroke="#27272a"/>
      <circle cx="16" cy="13.5" r="4" fill="#22c55e" class="pulseDot" style="transform-origin:16px 13.5px"/>
      <text x="28" y="17.5" fill="#e4e4e7" font-size="10.5" letter-spacing="1.2" class="mono">CREATIVE TECHNOLOGIST</text>

      <text x="0" y="88" fill="url(#titleGrad)" font-size="46" font-weight="800" letter-spacing="-1" class="sans">DEBANGSHU SINHA</text>

      <rect x="0" y="102" width="445" height="2" rx="1" fill="#27272a"/>
      <rect x="0" y="102" width="150" height="2" rx="1" fill="url(#beamGrad)" class="beam"/>

      <!-- Skill Pills -->
      <g transform="translate(0, 120)">
        <rect x="0" y="0" width="102" height="24" rx="6" fill="#18181b" stroke="#ff3b30" stroke-opacity="0.45"/>
        <text x="51" y="15.5" text-anchor="middle" fill="#ff6b63" font-size="10.5" font-weight="700" class="mono">FRONTEND</text>
        <rect x="112" y="0" width="84" height="24" rx="6" fill="#18181b" stroke="#27272a"/>
        <text x="154" y="15.5" text-anchor="middle" fill="#e4e4e7" font-size="10.5" font-weight="700" class="mono">UI / UX</text>
        <rect x="206" y="0" width="114" height="24" rx="6" fill="#18181b" stroke="#27272a"/>
        <text x="263" y="15.5" text-anchor="middle" fill="#fb923c" font-size="10.5" font-weight="700" class="mono">BLENDER 3D</text>
      </g>

      <text x="0" y="176" fill="${THEME.muted}" font-size="14" class="sans">Crafting fast, kinetic interfaces &amp; 3D-inspired web experiences.</text>
      <text x="0" y="206" fill="${THEME.dim}" font-size="11" class="mono">ID: @${escapeXml(USERNAME)}   //   LOC: INDIA   //   MODE: SHIPPING</text>
    </g>

    <!-- Right 3D Isometric Geometry -->
    <g class="orbit1">
      <ellipse cx="725" cy="142" rx="94" ry="34" fill="none" stroke="#ff3b30" stroke-opacity="0.32" stroke-width="1" stroke-dasharray="6 6"/>
    </g>
    <g class="orbit2">
      <ellipse cx="725" cy="142" rx="76" ry="52" fill="none" stroke="#fb923c" stroke-opacity="0.2" stroke-width="1" stroke-dasharray="3 7"/>
    </g>
    <g class="float3d">
      <polygon points="725,68 790,104 725,140 660,104" fill="url(#cubeTop)" stroke="#ff3b30" stroke-width="1.6"/>
      <polygon points="660,104 725,140 725,212 660,176" fill="#18181b" fill-opacity="0.78" stroke="#ff3b30" stroke-opacity="0.72" stroke-width="1.4"/>
      <polygon points="790,104 725,140 725,212 790,176" fill="#09090b" fill-opacity="0.88" stroke="#ff3b30" stroke-opacity="0.92" stroke-width="1.4"/>
      <polygon points="725,102 758,120 725,138 692,120" fill="#ff3b30" fill-opacity="0.28" stroke="#fb923c" stroke-width="1.1"/>
      <line x1="725" y1="138" x2="725" y2="178" stroke="#fb923c" stroke-width="1.1" stroke-opacity="0.85"/>
      <circle cx="725" cy="68" r="3.4" fill="#ffffff"/>
      <circle cx="790" cy="104" r="3.2" fill="#ff3b30"/>
      <circle cx="660" cy="104" r="3.2" fill="#ff3b30"/>
      <circle cx="725" cy="140" r="3.8" fill="#fb923c"/>
      <circle cx="725" cy="212" r="3.4" fill="#ffffff"/>
    </g>
  </g>
  <rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="16" fill="none" stroke="${THEME.border}"/>
</svg>`;
}

function buildBentoDashboard(user, repos, contrib) {
  const W = 880;
  const H = 324;
  const totalStars = repos.reduce((s, r) => s + (r.stargazers_count || 0), 0);
  const langs = computeLanguages(repos);

  const chartX = 24;
  const chartY = 66;
  const chartW = 490;
  const chartH = 90;
  const buckets = contrib.buckets;
  const maxB = Math.max(1, ...buckets);

  const pts = buckets.map((val, i) => {
    const x = chartX + (i / (buckets.length - 1)) * chartW;
    const y = chartY + chartH - (val / maxB) * (chartH - 14) - 6;
    return { x: Number(x.toFixed(1)), y: Number(y.toFixed(1)) };
  });

  let linePath = `M ${pts[0].x} ${pts[0].y}`;
  for (let i = 1; i < pts.length; i++) {
    const xc = ((pts[i - 1].x + pts[i].x) / 2).toFixed(1);
    const yc = ((pts[i - 1].y + pts[i].y) / 2).toFixed(1);
    linePath += ` Q ${pts[i - 1].x} ${pts[i - 1].y}, ${xc} ${yc}`;
  }
  const last = pts[pts.length - 1];
  linePath += ` T ${last.x} ${last.y}`;
  const areaPath = `${linePath} L ${last.x} ${chartY + chartH} L ${pts[0].x} ${chartY + chartH} Z`;

  const dotsSvg = pts
    .map((p, i) => `<circle cx="${p.x}" cy="${p.y}" r="${i === pts.length - 1 ? 4.8 : 2.5}" fill="${i === pts.length - 1 ? '#ffffff' : THEME.crimson}" stroke="${THEME.crimson}" stroke-width="1.5"/>`)
    .join('');

  const telemetry = [
    { label: 'CONTRIBUTIONS', val: contrib.totalText, accent: true },
    { label: 'BEST STREAK', val: `${contrib.longestStreak}d` },
    { label: 'PUBLIC REPOS', val: String(user.public_repos ?? repos.length) },
    { label: 'ACTIVE DAYS', val: `${contrib.activeDays} (${totalStars}★)` },
  ];

  const tilesSvg = telemetry
    .map((t, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const tx = 568 + col * 146;
      const ty = 52 + row * 62;
      return `
  <g transform="translate(${tx}, ${ty})">
    <rect width="136" height="52" rx="9" fill="${THEME.tile}" stroke="${THEME.border}"/>
    <line x1="10" y1="0.5" x2="54" y2="0.5" stroke="${t.accent ? THEME.crimson : '#3f3f46'}" stroke-width="1.5"/>
    <text x="12" y="19" fill="${THEME.dim}" font-size="9.5" letter-spacing="0.8" class="mono">${escapeXml(t.label)}</text>
    <text x="12" y="41" fill="${t.accent ? THEME.crimson : THEME.text}" font-size="18" font-weight="700" class="sans">${escapeXml(t.val)}</text>
  </g>`;
    })
    .join('');

  let accX = 24;
  const barTotalW = 490;
  const langBars = langs
    .map((l) => {
      const w = Math.max(14, Math.round((l.pct / 100) * barTotalW));
      const rect = `<rect x="${accX}" y="246" width="${w - 3}" height="10" rx="4" fill="${l.color}"/>`;
      accX += w;
      return rect;
    })
    .join('');

  const langLegend = langs
    .map((l, i) => {
      const lx = 24 + i * 124;
      return `<circle cx="${lx + 5}" cy="278" r="4" fill="${l.color}"/><text x="${lx + 15}" y="282" fill="${THEME.muted}" font-size="11.5" class="mono">${escapeXml(l.name)} <tspan fill="${THEME.text}">${l.pct}%</tspan></text>`;
    })
    .join('');

  const eqHeights = [18, 34, 24, 42, 28, 46, 22, 38, 30, 18];
  const eqSvg = eqHeights
    .map((h, i) => {
      const bx = 576 + i * 26;
      const by = 286 - h;
      const delay = (i * 0.11).toFixed(2);
      return `<rect x="${bx}" y="${by}" width="14" height="${h}" rx="3" fill="${i % 3 === 0 ? THEME.amber : THEME.crimson}" class="eq" style="animation-delay:${delay}s"/>`;
    })
    .join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Debangshu Bento Dashboard">
  <style>
    .sans { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; }
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; }
    .drawLine {
      stroke-dasharray: 1000;
      stroke-dashoffset: 1000;
      animation: draw 2.2s cubic-bezier(0.22, 1, 0.36, 1) forwards;
    }
    @keyframes draw { to { stroke-dashoffset: 0; } }
    .eq {
      transform-box: fill-box;
      transform-origin: bottom;
      animation: bounce 1.6s ease-in-out infinite alternate;
    }
    @keyframes bounce {
      0% { transform: scaleY(0.42); opacity: 0.58; }
      100% { transform: scaleY(1); opacity: 1; }
    }
  </style>
  <defs>
    <linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#ff3b30" stop-opacity="0.45"/>
      <stop offset="100%" stop-color="#ff3b30" stop-opacity="0.0"/>
    </linearGradient>
    <filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
      <feGaussianBlur stdDeviation="2.5" result="blur"/>
      <feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
  </defs>

  <!-- Card 1 -->
  <rect x="0.5" y="0.5" width="538" height="186" rx="14" fill="${THEME.card}" stroke="${THEME.border}"/>
  <line x1="24" y1="0.5" x2="180" y2="0.5" stroke="#ff3b30" stroke-opacity="0.6" stroke-width="1.5"/>
  <text x="24" y="30" fill="${THEME.muted}" font-size="11" letter-spacing="1.2" class="mono">CONTRIBUTION VELOCITY (12M)</text>
  <rect x="414" y="14" width="102" height="22" rx="11" fill="#18181b" stroke="#27272a"/>
  <text x="465" y="29" text-anchor="middle" fill="${THEME.crimson}" font-size="10.5" font-weight="700" class="mono">${escapeXml(contrib.totalText)} COMMITS</text>

  <path d="${areaPath}" fill="url(#areaGrad)"/>
  <path d="${linePath}" fill="none" stroke="${THEME.crimson}" stroke-width="2.6" stroke-linecap="round" filter="url(#glow)" class="drawLine"/>
  ${dotsSvg}

  <!-- Card 2 -->
  <rect x="550.5" y="0.5" width="329" height="186" rx="14" fill="${THEME.card}" stroke="${THEME.border}"/>
  <text x="568" y="30" fill="${THEME.muted}" font-size="11" letter-spacing="1.2" class="mono">TELEMETRY</text>
  ${tilesSvg}

  <!-- Card 3 -->
  <rect x="0.5" y="200.5" width="538" height="122" rx="14" fill="${THEME.card}" stroke="${THEME.border}"/>
  <text x="24" y="228" fill="${THEME.muted}" font-size="11" letter-spacing="1.2" class="mono">LANGUAGE DNA</text>
  ${langBars}
  ${langLegend}

  <!-- Card 4 -->
  <rect x="550.5" y="200.5" width="329" height="122" rx="14" fill="${THEME.card}" stroke="${THEME.border}"/>
  <text x="568" y="228" fill="${THEME.muted}" font-size="11" letter-spacing="1.2" class="mono">STUDIO PULSE // 3D &amp; UI</text>
  ${eqSvg}
</svg>`;
}

function buildProjectCard(proj) {
  const W = 430;
  const H = 126;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${escapeXml(proj.name)}">
  <style>
    .sans { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; }
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; }
    .shimmer { animation: slide 4.8s ease-in-out infinite; }
    @keyframes slide {
      0%, 100% { opacity: 0.45; }
      50% { opacity: 1; }
    }
  </style>
  <rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="12" fill="${THEME.card}" stroke="${THEME.border}"/>
  <line x1="20" y1="0.5" x2="110" y2="0.5" stroke="${proj.accent}" stroke-width="2" class="shimmer"/>

  <text x="22" y="28" fill="${THEME.dim}" font-size="10.5" letter-spacing="1.2" class="mono">${proj.index} // REPOSITORY</text>
  <text x="404" y="29" text-anchor="end" fill="${proj.accent}" font-size="15" font-weight="700" class="sans">↗</text>

  <text x="22" y="58" fill="${THEME.text}" font-size="20" font-weight="700" class="sans">${escapeXml(proj.name)}</text>
  <text x="22" y="81" fill="${THEME.muted}" font-size="12.5" class="sans">${escapeXml(proj.desc)}</text>

  <circle cx="27" cy="104" r="4" fill="${proj.accent}"/>
  <text x="38" y="108" fill="#d4d4d8" font-size="11" class="mono">${escapeXml(proj.tag)}</text>
  <text x="404" y="108" text-anchor="end" fill="${THEME.dim}" font-size="10.5" class="mono">github.com/${escapeXml(USERNAME)}</text>
</svg>`;
}

function buildFooterWave() {
  const W = 880;
  const H = 96;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Footer Wave">
  <style>
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; }
    .wave1 { animation: shift1 6s ease-in-out infinite alternate; }
    .wave2 { animation: shift2 8s ease-in-out infinite alternate; }
    @keyframes shift1 { from { transform: translateX(-20px); } to { transform: translateX(20px); } }
    @keyframes shift2 { from { transform: translateX(20px); } to { transform: translateX(-20px); } }
  </style>
  <defs>
    <linearGradient id="waveGrad" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#09090b"/>
      <stop offset="50%" stop-color="#ff3b30" stop-opacity="0.38"/>
      <stop offset="100%" stop-color="#09090b"/>
    </linearGradient>
    <clipPath id="footClip">
      <rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="14"/>
    </clipPath>
  </defs>
  <g clip-path="url(#footClip)">
    <rect width="${W}" height="${H}" fill="${THEME.bg}"/>
    <path class="wave1" d="M -40 62 Q 180 20 440 58 T 920 52 L 920 110 L -40 110 Z" fill="url(#waveGrad)"/>
    <path class="wave2" d="M -40 72 Q 220 34 460 68 T 920 64 L 920 110 L -40 110 Z" fill="#ff3b30" fill-opacity="0.14"/>
    <text x="${W / 2}" y="44" text-anchor="middle" fill="#e4e4e7" font-size="11.5" letter-spacing="2" class="mono">CRAFTED WITH CODE &amp; MOTION BY DEBANGSHU SINHA</text>
  </g>
  <rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="14" fill="none" stroke="${THEME.border}"/>
</svg>`;
}

async function main() {
  const { user, repos, contributionsHtml } = await loadData();
  const contrib = parseContributions(contributionsHtml);

  const assetsDir = path.join(ROOT, 'assets');
  fs.mkdirSync(assetsDir, { recursive: true });

  fs.writeFileSync(path.join(assetsDir, 'hero-banner.svg'), buildHeroBanner(), 'utf8');
  fs.writeFileSync(path.join(assetsDir, 'dashboard-bento.svg'), buildBentoDashboard(user, repos, contrib), 'utf8');
  fs.writeFileSync(path.join(assetsDir, 'footer-wave.svg'), buildFooterWave(), 'utf8');

  for (const proj of FEATURED_PROJECTS) {
    fs.writeFileSync(path.join(assetsDir, `card-${proj.id}.svg`), buildProjectCard(proj), 'utf8');
  }

  console.log(`Generated upgraded Obsidian & Crimson suite (9 SVGs) for ${USERNAME}: ${contrib.totalText} contributions.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
