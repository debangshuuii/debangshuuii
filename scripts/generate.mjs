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
  crimsonSoft: '#991b1b',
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
  Other: '#ff3b30',
};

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
  if (process.env.GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  }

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
  const H = 268;

  // Perspective grid lines
  let gridLines = '';
  for (let i = -6; i <= 6; i++) {
    const x1 = 440 + i * 45;
    const x2 = 440 + i * 130;
    gridLines += `<line x1="${x1}" y1="175" x2="${x2}" y2="${H}" stroke="#ff3b30" stroke-opacity="0.14" stroke-width="1"/>`;
  }
  for (let j = 0; j < 5; j++) {
    const y = 188 + j * 20;
    gridLines += `<line x1="0" y1="${y}" x2="${W}" y2="${y}" stroke="#ff3b30" stroke-opacity="${(0.08 + j * 0.03).toFixed(2)}" stroke-width="1"/>`;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Debangshu Sinha Hero Banner">
  <style>
    .sans { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; }
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; }
    .float3d { animation: floatY 4.5s ease-in-out infinite; }
    @keyframes floatY {
      0%, 100% { transform: translateY(0px); }
      50% { transform: translateY(-9px); }
    }
    .pulseDot { animation: pulse 2s ease-in-out infinite; }
    @keyframes pulse {
      0%, 100% { opacity: 1; transform: scale(1); }
      50% { opacity: 0.45; transform: scale(0.82); }
    }
    .beam { animation: sweepBeam 4s ease-in-out infinite; }
    @keyframes sweepBeam {
      0% { transform: translateX(-180px); opacity: 0; }
      20% { opacity: 1; }
      80% { opacity: 1; }
      100% { transform: translateX(460px); opacity: 0; }
    }
    .orbit { transform-origin: 725px 132px; animation: spinOrbit 14s linear infinite; }
    @keyframes spinOrbit {
      from { transform: rotate(0deg); }
      to { transform: rotate(360deg); }
    }
  </style>
  <defs>
    <radialGradient id="crimsonGlow" cx="78%" cy="45%" r="48%">
      <stop offset="0%" stop-color="#ff3b30" stop-opacity="0.28"/>
      <stop offset="55%" stop-color="#991b1b" stop-opacity="0.08"/>
      <stop offset="100%" stop-color="#09090b" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="titleGrad" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#ffffff"/>
      <stop offset="65%" stop-color="#e4e4e7"/>
      <stop offset="100%" stop-color="#ff6b63"/>
    </linearGradient>
    <linearGradient id="beamGrad" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#ff3b30" stop-opacity="0"/>
      <stop offset="50%" stop-color="#ff3b30" stop-opacity="1"/>
      <stop offset="100%" stop-color="#fb923c" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="cubeTop" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#ff3b30" stop-opacity="0.35"/>
      <stop offset="100%" stop-color="#fb923c" stop-opacity="0.12"/>
    </linearGradient>
    <clipPath id="heroClip">
      <rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="14"/>
    </clipPath>
  </defs>

  <g clip-path="url(#heroClip)">
    <rect width="${W}" height="${H}" fill="${THEME.bg}"/>
    <rect width="${W}" height="${H}" fill="url(#crimsonGlow)"/>
    ${gridLines}

    <!-- Left Content -->
    <g transform="translate(46, 46)">
      <!-- Status Pill -->
      <rect x="0" y="0" width="236" height="26" rx="13" fill="#18181b" stroke="#27272a"/>
      <circle cx="16" cy="13" r="4" fill="#22c55e" class="pulseDot" style="transform-origin:16px 13px"/>
      <text x="28" y="17" fill="#d4d4d8" font-size="10.5" letter-spacing="1.1" class="mono">CREATIVE TECHNOLOGIST</text>

      <!-- Main Name -->
      <text x="0" y="84" fill="url(#titleGrad)" font-size="44" font-weight="800" letter-spacing="-0.8" class="sans">DEBANGSHU SINHA</text>

      <!-- Animated Underline Beam -->
      <rect x="0" y="98" width="430" height="2" rx="1" fill="#27272a"/>
      <rect x="0" y="98" width="140" height="2" rx="1" fill="url(#beamGrad)" class="beam"/>

      <!-- Roles -->
      <text x="0" y="130" fill="${THEME.crimson}" font-size="13" font-weight="700" letter-spacing="1.6" class="mono">FRONTEND  //  UI/UX  //  BLENDER 3D</text>

      <!-- Tagline -->
      <text x="0" y="162" fill="${THEME.muted}" font-size="13.5" class="sans">Crafting fast, interactive interfaces &amp; 3D-inspired web experiences.</text>

      <!-- Mini Specs -->
      <text x="0" y="192" fill="${THEME.dim}" font-size="11" class="mono">SYS: @${escapeXml(USERNAME)}   •   LOC: INDIA   •   STATUS: BUILDING</text>
    </g>

    <!-- Right 3D Isometric Cube (Blender 3D nod) -->
    <g class="orbit">
      <ellipse cx="725" cy="132" rx="88" ry="34" fill="none" stroke="#ff3b30" stroke-opacity="0.28" stroke-width="1" stroke-dasharray="6 6"/>
    </g>
    <g class="float3d">
      <!-- Outer Wireframe Cube -->
      <polygon points="725,62 785,96 725,130 665,96" fill="url(#cubeTop)" stroke="#ff3b30" stroke-width="1.6"/>
      <polygon points="665,96 725,130 725,198 665,164" fill="#18181b" fill-opacity="0.75" stroke="#ff3b30" stroke-opacity="0.7" stroke-width="1.4"/>
      <polygon points="785,96 725,130 725,198 785,164" fill="#09090b" fill-opacity="0.85" stroke="#ff3b30" stroke-opacity="0.9" stroke-width="1.4"/>
      <!-- Inner Core Cube -->
      <polygon points="725,94 755,111 725,128 695,111" fill="#ff3b30" fill-opacity="0.25" stroke="#fb923c" stroke-width="1"/>
      <line x1="725" y1="128" x2="725" y2="164" stroke="#fb923c" stroke-width="1" stroke-opacity="0.8"/>
      <!-- Glowing Vertices -->
      <circle cx="725" cy="62" r="3.2" fill="#ffffff"/>
      <circle cx="785" cy="96" r="3.2" fill="#ff3b30"/>
      <circle cx="665" cy="96" r="3.2" fill="#ff3b30"/>
      <circle cx="725" cy="130" r="3.5" fill="#fb923c"/>
      <circle cx="725" cy="198" r="3.2" fill="#ffffff"/>
    </g>
  </g>

  <rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="14" fill="none" stroke="${THEME.border}"/>
</svg>`;
}

function buildBentoDashboard(user, repos, contrib) {
  const W = 880;
  const H = 316;
  const totalStars = repos.reduce((s, r) => s + (r.stargazers_count || 0), 0);
  const langs = computeLanguages(repos);

  // Sparkline / Area Chart points
  const chartX = 24;
  const chartY = 66;
  const chartW = 490;
  const chartH = 88;
  const buckets = contrib.buckets;
  const maxB = Math.max(1, ...buckets);

  const pts = buckets.map((val, i) => {
    const x = chartX + (i / (buckets.length - 1)) * chartW;
    const y = chartY + chartH - (val / maxB) * (chartH - 14) - 6;
    return { x: Number(x.toFixed(1)), y: Number(y.toFixed(1)) };
  });

  // Smooth quadratic path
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
    .map((p, i) => `<circle cx="${p.x}" cy="${p.y}" r="${i === pts.length - 1 ? 4.5 : 2.5}" fill="${i === pts.length - 1 ? '#ffffff' : THEME.crimson}" stroke="${THEME.crimson}" stroke-width="1.5"/>`)
    .join('');

  // Telemetry 2x2 tiles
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
      const ty = 52 + row * 60;
      return `
  <g transform="translate(${tx}, ${ty})">
    <rect width="136" height="50" rx="8" fill="${THEME.tile}" stroke="${THEME.border}"/>
    <text x="12" y="18" fill="${THEME.dim}" font-size="9.5" letter-spacing="0.8" class="mono">${escapeXml(t.label)}</text>
    <text x="12" y="39" fill="${t.accent ? THEME.crimson : THEME.text}" font-size="18" font-weight="700" class="sans">${escapeXml(t.val)}</text>
  </g>`;
    })
    .join('');

  // Language DNA segmented bar
  let accX = 24;
  const barTotalW = 490;
  const langBars = langs
    .map((l) => {
      const w = Math.max(12, Math.round((l.pct / 100) * barTotalW));
      const rect = `<rect x="${accX}" y="242" width="${w - 3}" height="10" rx="4" fill="${l.color}"/>`;
      accX += w;
      return rect;
    })
    .join('');

  const langLegend = langs
    .map((l, i) => {
      const lx = 24 + i * 124;
      return `<circle cx="${lx + 5}" cy="274" r="4" fill="${l.color}"/><text x="${lx + 15}" y="278" fill="${THEME.muted}" font-size="11.5" class="mono">${escapeXml(l.name)} <tspan fill="${THEME.text}">${l.pct}%</tspan></text>`;
    })
    .join('');

  // Studio Pulse equalizer bars
  const eqHeights = [18, 32, 24, 40, 28, 44, 22, 36, 30, 16];
  const eqSvg = eqHeights
    .map((h, i) => {
      const bx = 576 + i * 26;
      const by = 282 - h;
      const delay = (i * 0.12).toFixed(2);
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
    @keyframes draw {
      to { stroke-dashoffset: 0; }
    }
    .eq {
      transform-box: fill-box;
      transform-origin: bottom;
      animation: bounce 1.8s ease-in-out infinite alternate;
    }
    @keyframes bounce {
      0% { transform: scaleY(0.45); opacity: 0.6; }
      100% { transform: scaleY(1); opacity: 1; }
    }
  </style>
  <defs>
    <linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#ff3b30" stop-opacity="0.42"/>
      <stop offset="100%" stop-color="#ff3b30" stop-opacity="0.0"/>
    </linearGradient>
  </defs>

  <!-- Card 1: Contribution Velocity -->
  <rect x="0.5" y="0.5" width="538" height="182" rx="14" fill="${THEME.card}" stroke="${THEME.border}"/>
  <text x="24" y="30" fill="${THEME.muted}" font-size="11" letter-spacing="1.2" class="mono">CONTRIBUTION VELOCITY (12M)</text>
  <rect x="414" y="14" width="102" height="22" rx="11" fill="#18181b" stroke="#27272a"/>
  <text x="465" y="29" text-anchor="middle" fill="${THEME.crimson}" font-size="10.5" font-weight="700" class="mono">${escapeXml(contrib.totalText)} COMMITS</text>

  <path d="${areaPath}" fill="url(#areaGrad)"/>
  <path d="${linePath}" fill="none" stroke="${THEME.crimson}" stroke-width="2.5" stroke-linecap="round" class="drawLine"/>
  ${dotsSvg}

  <!-- Card 2: Telemetry -->
  <rect x="550.5" y="0.5" width="329" height="182" rx="14" fill="${THEME.card}" stroke="${THEME.border}"/>
  <text x="568" y="30" fill="${THEME.muted}" font-size="11" letter-spacing="1.2" class="mono">TELEMETRY</text>
  ${tilesSvg}

  <!-- Card 3: Language DNA -->
  <rect x="0.5" y="196.5" width="538" height="118" rx="14" fill="${THEME.card}" stroke="${THEME.border}"/>
  <text x="24" y="224" fill="${THEME.muted}" font-size="11" letter-spacing="1.2" class="mono">LANGUAGE DNA</text>
  ${langBars}
  ${langLegend}

  <!-- Card 4: Studio Pulse -->
  <rect x="550.5" y="196.5" width="329" height="118" rx="14" fill="${THEME.card}" stroke="${THEME.border}"/>
  <text x="568" y="224" fill="${THEME.muted}" font-size="11" letter-spacing="1.2" class="mono">STUDIO PULSE // 3D &amp; UI</text>
  ${eqSvg}
</svg>`;
}

async function main() {
  const { user, repos, contributionsHtml } = await loadData();
  const contrib = parseContributions(contributionsHtml);

  const assetsDir = path.join(ROOT, 'assets');
  fs.mkdirSync(assetsDir, { recursive: true });

  fs.writeFileSync(path.join(assetsDir, 'hero-banner.svg'), buildHeroBanner(), 'utf8');
  fs.writeFileSync(path.join(assetsDir, 'dashboard-bento.svg'), buildBentoDashboard(user, repos, contrib), 'utf8');

  console.log(`Generated Obsidian & Crimson SVGs for ${USERNAME}: ${contrib.totalText} contributions, ${contrib.activeDays} active days, ${contrib.longestStreak}d streak.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
