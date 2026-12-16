import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const USERNAME = process.env.GITHUB_USERNAME || 'debangshuuii';
const OFFLINE = process.argv.includes('--offline');

const COLORS = {
  bg: '#0d1117',
  panel: '#161b22',
  border: '#30363d',
  borderSubtle: '#21262d',
  text: '#e6edf3',
  muted: '#8b949e',
  levels: ['#161b22', '#0e4429', '#006d32', '#26a641', '#39d353'],
  accent: '#39d353',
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
    // Fallback user/repo stats if offline
    return {
      user: {
        login: USERNAME,
        name: 'DEBANGSHU',
        public_repos: 14,
        followers: 4,
      },
      repos: [
        { name: 'LANDSLIDE-DETECTOR1', stargazers_count: 1 },
        { name: 'Aasra', stargazers_count: 1 },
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
  const tagRegex = /<td[^>]*class="ContributionCalendar-day"[^>]*>/g;
  const tags = html.match(tagRegex) || [];

  for (const tag of tags) {
    const dateM = tag.match(/data-date="(\d{4}-\d{2}-\d{2})"/);
    const levelM = tag.match(/data-level="(\d)"/);
    if (dateM && levelM) {
      days.push({ date: dateM[1], level: Number(levelM[1]) });
    }
  }

  // Fallback if class order differs
  if (days.length === 0) {
    for (const m of html.matchAll(/data-date="(\d{4}-\d{2}-\d{2})"[^>]*data-level="(\d)"/g)) {
      days.push({ date: m[1], level: Number(m[2]) });
    }
  }

  days.sort((a, b) => a.date.localeCompare(b.date));

  let activeDays = 0;
  let longestStreak = 0;
  let currentStreak = 0;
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

  // Current streak from end (allow today to be 0 if not yet committed)
  for (let i = days.length - 1; i >= 0; i--) {
    if (days[i].level > 0) {
      currentStreak++;
    } else if (i === days.length - 1) {
      continue;
    } else {
      break;
    }
  }

  // Group into 14 buckets for bar chart
  const bucketCount = 14;
  const bucketSize = Math.max(1, Math.floor(days.length / bucketCount));
  const buckets = [];
  for (let i = 0; i < bucketCount; i++) {
    const slice = days.slice(i * bucketSize, (i + 1) * bucketSize);
    const score = slice.reduce((acc, d) => acc + d.level * 3 + (d.level > 0 ? 1 : 0), 0);
    buckets.push(score);
  }

  return { totalText, days, activeDays, longestStreak, currentStreak, buckets };
}

function buildContributionBanner(contrib) {
  const W = 880;
  const H = 228;
  const cols = 53;
  const rows = 7;
  const cell = 11.5;
  const gap = 3.2;
  const startX = 48;
  const startY = 58;

  // Map days into a 53x7 grid aligned by week/day-of-week
  const grid = Array.from({ length: cols }, () => Array(rows).fill(0));
  const recent = contrib.days.slice(-(cols * rows));
  for (let i = 0; i < recent.length; i++) {
    const col = Math.floor(i / rows);
    const row = i % rows;
    if (col < cols) grid[col][row] = recent[i].level;
  }

  let cellsSvg = '';
  for (let c = 0; c < cols; c++) {
    for (let r = 0; r < rows; r++) {
      const level = grid[c][r];
      const x = (startX + c * (cell + gap)).toFixed(1);
      const y = (startY + r * (cell + gap)).toFixed(1);
      const fill = COLORS.levels[level] || COLORS.levels[0];
      const delay = ((c * 0.045) + (r * 0.03)).toFixed(2);
      const animClass = level > 0 ? ` class="cell-active" style="animation-delay:${delay}s"` : '';
      cellsSvg += `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="2.5" fill="${fill}" stroke="#1b1f23" stroke-opacity="0.35" stroke-width="0.6"${animClass}/>\n`;
    }
  }

  const legend = COLORS.levels
    .map((fill, i) => `<rect x="${745 + i * 15}" y="190" width="11" height="11" rx="2" fill="${fill}" stroke="#30363d" stroke-width="0.6"/>`)
    .join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${USERNAME} contribution graph">
  <style>
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace; }
    .cell-active {
      animation: pulseGlow 3.6s ease-in-out infinite;
    }
    @keyframes pulseGlow {
      0%, 100% { opacity: 1; }
      50% { opacity: 0.62; }
    }
    .scanline {
      animation: sweep 5.5s linear infinite;
    }
    @keyframes sweep {
      0% { transform: translateX(-80px); opacity: 0; }
      10% { opacity: 0.14; }
      90% { opacity: 0.14; }
      100% { transform: translateX(860px); opacity: 0; }
    }
  </style>
  <defs>
    <linearGradient id="sweepGrad" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#39d353" stop-opacity="0"/>
      <stop offset="50%" stop-color="#39d353" stop-opacity="0.45"/>
      <stop offset="100%" stop-color="#39d353" stop-opacity="0"/>
    </linearGradient>
    <clipPath id="gridClip">
      <rect x="${startX}" y="${startY}" width="${cols * (cell + gap)}" height="${rows * (cell + gap)}" rx="4"/>
    </clipPath>
  </defs>

  <rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="10" fill="${COLORS.bg}" stroke="${COLORS.border}"/>
  <line x1="1" y1="36" x2="${W - 1}" y2="36" stroke="${COLORS.borderSubtle}"/>

  <!-- macOS Terminal Dots -->
  <circle cx="22" cy="18" r="5.5" fill="#ff5f56"/>
  <circle cx="40" cy="18" r="5.5" fill="#ffbd2e"/>
  <circle cx="58" cy="18" r="5.5" fill="#27c93f"/>
  <text x="${W / 2}" y="22" text-anchor="middle" fill="${COLORS.muted}" font-size="12" class="mono">${escapeXml(USERNAME)} / contribution.exe</text>

  <!-- Contribution Grid -->
  <g clip-path="url(#gridClip)">
    ${cellsSvg}
    <rect class="scanline" x="0" y="${startY}" width="70" height="${rows * (cell + gap)}" fill="url(#sweepGrad)"/>
  </g>

  <!-- Footer -->
  <text x="${startX}" y="200" fill="${COLORS.muted}" font-size="12" class="mono">
    <tspan fill="${COLORS.accent}" font-weight="700">${escapeXml(contrib.totalText)}</tspan> contributions in the last year
  </text>
  <text x="712" y="199" fill="${COLORS.muted}" font-size="11" class="mono">Less</text>
  ${legend}
  <text x="826" y="199" fill="${COLORS.muted}" font-size="11" class="mono">More</text>
</svg>`;
}

function buildProfileStats(user, repos, contrib, portraitLines) {
  const W = 880;
  const H = 370;

  const totalStars = repos.reduce((sum, r) => sum + (r.stargazers_count || 0), 0);
  const stats = [
    { label: 'CONTRIBUTIONS', value: contrib.totalText, accent: true },
    { label: 'PUBLIC REPOS', value: String(user.public_repos ?? repos.length) },
    { label: 'ACTIVE DAYS', value: String(contrib.activeDays) },
    { label: 'LONGEST STREAK', value: `${contrib.longestStreak}d` },
    { label: 'TOTAL STARS', value: String(totalStars) },
    { label: 'FOLLOWERS', value: String(user.followers ?? 0) },
  ];

  // Left: ASCII Portrait
  const portraitSvg = portraitLines
    .map((line, i) => {
      const y = 70 + i * 10.6;
      const delay = (i * 0.04).toFixed(2);
      return `<text x="28" y="${y.toFixed(1)}" fill="${COLORS.text}" font-size="9.5" xml:space="preserve" class="mono ascii-row" style="animation-delay:${delay}s">${escapeXml(line)}</text>`;
    })
    .join('\n  ');

  // Right Top: 2x3 Stat Cards
  const cardStartX = 415;
  const cardStartY = 58;
  const cardW = 208;
  const cardH = 56;
  const cardGapX = 14;
  const cardGapY = 12;

  const cardsSvg = stats
    .map((s, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const x = cardStartX + col * (cardW + cardGapX);
      const y = cardStartY + row * (cardH + cardGapY);
      const valColor = s.accent ? COLORS.accent : COLORS.text;
      return `
  <g transform="translate(${x}, ${y})">
    <rect width="${cardW}" height="${cardH}" rx="7" fill="${COLORS.panel}" stroke="${COLORS.borderSubtle}"/>
    <text x="14" y="21" fill="${COLORS.muted}" font-size="10" letter-spacing="0.8" class="mono">${escapeXml(s.label)}</text>
    <text x="14" y="44" fill="${valColor}" font-size="20" font-weight="700" class="mono">${escapeXml(s.value)}</text>
  </g>`;
    })
    .join('');

  // Right Bottom: Neon-green Activity Bar Chart
  const chartX = 415;
  const chartY = 264;
  const chartW = 430;
  const chartH = 78;
  const buckets = contrib.buckets;
  const maxVal = Math.max(1, ...buckets);
  const barGap = 8;
  const barW = (chartW - 24 - barGap * (buckets.length - 1)) / buckets.length;

  const barsSvg = buckets
    .map((val, i) => {
      const ratio = val / maxVal;
      const bh = Math.max(4, Math.round(ratio * 44));
      const bx = (chartX + 12 + i * (barW + barGap)).toFixed(1);
      const by = (chartY + 62 - bh).toFixed(1);
      const fill = ratio > 0.65 ? '#39d353' : ratio > 0.3 ? '#26a641' : '#0e4429';
      const delay = (i * 0.05).toFixed(2);
      return `<rect x="${bx}" y="${by}" width="${barW.toFixed(1)}" height="${bh}" rx="2.5" fill="${fill}" class="bar" style="animation-delay:${delay}s"/>`;
    })
    .join('\n  ');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${USERNAME} terminal stats">
  <style>
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace; }
    .ascii-row {
      animation: rowReveal 0.8s ease-out both;
    }
    @keyframes rowReveal {
      from { opacity: 0.15; fill: #39d353; }
      to { opacity: 0.92; fill: #e6edf3; }
    }
    .bar {
      transform-box: fill-box;
      transform-origin: bottom;
      animation: barGrow 0.9s cubic-bezier(0.22, 1, 0.36, 1) both;
    }
    @keyframes barGrow {
      from { transform: scaleY(0.1); opacity: 0.3; }
      to { transform: scaleY(1); opacity: 1; }
    }
  </style>

  <rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="10" fill="${COLORS.bg}" stroke="${COLORS.border}"/>
  <line x1="1" y1="36" x2="${W - 1}" y2="36" stroke="${COLORS.borderSubtle}"/>

  <!-- macOS Terminal Dots -->
  <circle cx="22" cy="18" r="5.5" fill="#ff5f56"/>
  <circle cx="40" cy="18" r="5.5" fill="#ffbd2e"/>
  <circle cx="58" cy="18" r="5.5" fill="#27c93f"/>
  <text x="${W / 2}" y="22" text-anchor="middle" fill="${COLORS.muted}" font-size="12" class="mono">script.sh — ${escapeXml(USERNAME)}@github</text>

  <!-- Left Panel: ASCII Portrait Frame -->
  <rect x="18" y="48" width="378" height="302" rx="8" fill="#090c10" stroke="${COLORS.borderSubtle}"/>
  ${portraitSvg}
  <text x="30" y="340" fill="${COLORS.accent}" font-size="11" class="mono">$ whoami → ${escapeXml(user.name || USERNAME)}</text>

  <!-- Right Top: Stat Cards -->
  ${cardsSvg}

  <!-- Right Bottom: Activity Bar Chart -->
  <rect x="${chartX}" y="${chartY}" width="${chartW}" height="${chartH}" rx="7" fill="${COLORS.panel}" stroke="${COLORS.borderSubtle}"/>
  <text x="${chartX + 12}" y="${chartY + 15}" fill="${COLORS.muted}" font-size="10" letter-spacing="0.8" class="mono">ACTIVITY PULSE (LAST 12M)</text>
  ${barsSvg}
</svg>`;
}

async function main() {
  const portraitPath = path.join(__dirname, 'portrait-data.json');
  const portraitLines = JSON.parse(fs.readFileSync(portraitPath, 'utf8'));

  const { user, repos, contributionsHtml } = await loadData();
  const contrib = parseContributions(contributionsHtml);

  const assetsDir = path.join(ROOT, 'assets');
  fs.mkdirSync(assetsDir, { recursive: true });

  fs.writeFileSync(path.join(assetsDir, 'contribution-banner.svg'), buildContributionBanner(contrib), 'utf8');
  fs.writeFileSync(path.join(assetsDir, 'profile-stats.svg'), buildProfileStats(user, repos, contrib, portraitLines), 'utf8');

  console.log(`Generated SVGs for ${USERNAME}: ${contrib.totalText} contributions, ${contrib.activeDays} active days, ${contrib.longestStreak}d longest streak.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
