// HTML templates. Plain template strings, no build step.
import { story as buildStory, PERSONA_GUIDE } from './story.js';
import { TOOLS, aiShare, cardTools, headlineTool, shareText, splitText } from './tools.js';
import { statColumns } from './card.js';
import { BULK_LINES } from './aggregate.js';
import { COUNTRIES, countryName } from './geo.js';

// Small flag image (emoji flags don't show on Windows).
const flag = (code) => {
  const name = code && countryName(code);
  return name ? `<img class="flag" src="/flags/${code.toLowerCase()}.svg" alt="${esc(name)}" title="${esc(name)}" width="20" height="15" loading="lazy">` : '';
};

const esc = (s = '') =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const fmt = (n) => Number(n).toLocaleString('en-US');

const ADSENSE = process.env.ADSENSE_CLIENT;
const DEV = process.env.NODE_ENV !== 'production';
const BOOT = Date.now(); // cache-busts the page scripts on every deploy
const GITLAB_ON = Boolean(process.env.GITLAB_CLIENT_ID && process.env.GITLAB_CLIENT_SECRET);
const REPO_URL = process.env.REPO_URL;

// One ad unit. Shows a dashed placeholder locally and nothing in production
// until AdSense is configured.
export function ad(slotEnv) {
  const slot = process.env[slotEnv];
  if (ADSENSE && slot) {
    return `<div class="ad"><ins class="adsbygoogle" style="display:block" data-ad-client="${esc(ADSENSE)}" data-ad-slot="${esc(slot)}" data-ad-format="auto" data-full-width-responsive="true"></ins><script>(adsbygoogle=window.adsbygoogle||[]).push({});</script></div>`;
  }
  return DEV ? `<div class="ad ad-placeholder">Ad slot · ${esc(slotEnv)}</div>` : '';
}

const CSS = `
/* Layout: one narrow centred column, card image is the hero on every page. */
@font-face { font-family: Bricolage; src: url(/fonts/bricolage/bricolage-grotesque-latin-400-normal.woff2) format('woff2'); font-weight: 400; font-display: swap; }
@font-face { font-family: Bricolage; src: url(/fonts/bricolage/bricolage-grotesque-latin-700-normal.woff2) format('woff2'); font-weight: 700; font-display: swap; }
@font-face { font-family: Bricolage; src: url(/fonts/bricolage/bricolage-grotesque-latin-800-normal.woff2) format('woff2'); font-weight: 800; font-display: swap; }
@font-face { font-family: Mono; src: url(/fonts/mono/jetbrains-mono-latin-400-normal.woff2) format('woff2'); font-weight: 400; font-display: swap; }
:root {
  --bg: #141612; --panel: #1c1f1a; --line: #2b3029; --text: #ecebe4; --muted: #8f958a;
  --add: #5fd38d; --add-ink: #0f2a1a; --del: #f07167;
  --display: Bricolage, 'Segoe UI', system-ui, sans-serif;
  --mono: Mono, ui-monospace, 'Cascadia Mono', Consolas, monospace;
  color-scheme: dark;
}
@media (prefers-color-scheme: light) {
  :root { --bg: #f5f6f1; --panel: #ffffff; --line: #dde0d6; --text: #171a15; --muted: #62695c; --add: #17924a; --add-ink: #ffffff; --del: #c8443a; color-scheme: light; }
}
* { box-sizing: border-box; }
html { -webkit-text-size-adjust: 100%; }
body { margin: 0; background: var(--bg); color: var(--text); font: 17px/1.55 var(--display); }
a { color: inherit; }
.wrap { max-width: 860px; margin: 0 auto; padding-block: 20px 48px; padding-left: max(16px, env(safe-area-inset-left, 0px)); padding-right: max(16px, env(safe-area-inset-right, 0px)); display: flex; flex-direction: column; gap: 36px; }
header.top { display: flex; justify-content: space-between; align-items: center; font-family: var(--mono); font-size: 15px; }
header.top a { text-decoration: none; }
.mark b { color: var(--add); font-weight: 400; }
h1 { font-size: clamp(36px, 7vw, 64px); line-height: 1.02; letter-spacing: -0.03em; font-weight: 800; margin: 0; text-wrap: balance; }
h1 em { font-style: normal; color: var(--add); }
h2 { font-size: 24px; margin: 0; text-wrap: balance; }
p { margin: 0; max-width: 62ch; }
.lede { font-size: 20px; color: var(--muted); }
code, .mono { font-family: var(--mono); font-size: 0.88em; }
.hero { display: flex; flex-direction: column; gap: 20px; padding-top: 24px; }
.actions { display: flex; flex-wrap: wrap; gap: 12px; align-items: center; }
.btn { display: inline-flex; align-items: center; gap: 10px; padding: 14px 20px; border-radius: 10px; border: 1px solid var(--line); background: var(--panel); color: var(--text); font: 600 16px var(--display); text-decoration: none; cursor: pointer; }
.btn:hover { border-color: var(--muted); }
.btn.primary { background: var(--add); border-color: var(--add); color: var(--add-ink); }
.btn.primary:hover { filter: brightness(1.08); }
.btn:focus-visible { outline: 2px solid var(--add); outline-offset: 3px; }
.btn svg { width: 18px; height: 18px; fill: currentColor; flex: none; }
.fine { font-size: 14px; color: var(--muted); }
.compare { display: flex; flex-direction: column; gap: 8px; }
.compare .row { display: flex; gap: 10px; flex-wrap: wrap; }
.compare input { flex: 1; min-width: 200px; padding: 14px 16px; border-radius: 10px; border: 1px solid var(--line); background: var(--panel); color: var(--text); font: 16px var(--mono); }
.vs { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
.vs > div { border: 1px solid var(--line); border-radius: 14px; padding: 18px; background: var(--panel); display: flex; flex-direction: column; gap: 6px; min-width: 0; }
.vs .win { border-color: var(--add); }
.vs b.big { font: 800 clamp(26px, 6vw, 44px) var(--display); color: var(--add); letter-spacing: -1px; overflow-wrap: anywhere; }
.admin { width: 100%; border-collapse: collapse; font: 13px var(--mono); }
.admin th, .admin td { text-align: left; padding: 6px 8px; border-bottom: 1px solid var(--line); vertical-align: top; }
.admin td form { display: inline; }
.admin .hid { opacity: .45; }
.scroll { overflow-x: auto; }
.listed button.link { color: var(--add); }
.flag { display: inline-block; width: 0.8em; height: auto; aspect-ratio: 4 / 3; margin-right: 0.3em; vertical-align: -0.02em; border-radius: 2px; }
table .flag { width: 20px; margin-right: 8px; vertical-align: -2px; }
.country { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.country label .flag { width: 18px; margin: 0 0 0 4px; vertical-align: -2px; }
.country select { font: inherit; color: var(--text); background: var(--panel); border: 1px solid var(--line); border-radius: 8px; padding: 4px 8px; max-width: 220px; }
.tabs { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 16px; }
.modes { display: flex; gap: 8px; flex-wrap: wrap; }
.modes .btn { padding: 10px 14px; font-size: 14px; }
.modes .btn.on { border-color: var(--add); color: var(--add); }
.field select { padding: 10px 12px; border-radius: 8px; border: 1px solid var(--line); background: var(--panel); color: var(--text); font: 15px var(--display); }
.card-img { width: 100%; max-width: 100%; aspect-ratio: 1200 / 630; height: auto; border-radius: 14px; border: 1px solid var(--line); display: block; background: var(--panel); }
figure { margin: 0; display: flex; flex-direction: column; gap: 8px; }
figcaption { font-family: var(--mono); font-size: 13px; color: var(--muted); }
.steps { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; padding: 0; margin: 0; list-style: none; counter-reset: s; }
.steps li { border-top: 1px solid var(--line); padding-top: 14px; display: flex; flex-direction: column; gap: 6px; min-width: 0; }
.steps li::before { counter-increment: s; content: counter(s, decimal-leading-zero); font-family: var(--mono); font-size: 13px; color: var(--add); }
.steps b { font-size: 18px; }
.steps span { color: var(--muted); font-size: 15px; }
.totals { font-family: var(--mono); font-size: 15px; color: var(--muted); }
.totals b { color: var(--add); font-weight: 400; }
.share { display: flex; flex-wrap: wrap; gap: 10px; }
.notice { border: 1px solid var(--line); background: var(--panel); border-radius: 10px; padding: 14px 16px; font-size: 15px; }
.notice.err { border-color: var(--del); }
.progress { display: flex; flex-direction: column; gap: 14px; padding-top: 40px; }
.bar { height: 10px; border-radius: 5px; background: var(--line); overflow: hidden; }
.bar i { display: block; height: 100%; width: 8%; background: var(--add); transition: width .4s; }
.log { font-family: var(--mono); font-size: 15px; color: var(--muted); }
.ad { min-height: 90px; display: flex; justify-content: center; }
.ad-placeholder { align-items: center; border: 1px dashed var(--line); border-radius: 10px; color: var(--muted); font-family: var(--mono); font-size: 13px; }
footer .links { display: flex; gap: 20px; }
table.tools { width: 100%; border-collapse: collapse; font-variant-numeric: tabular-nums; font-size: 16px; }
table.tools th { text-align: left; font: 400 13px var(--mono); color: var(--muted); padding: 0 12px 8px 0; border-bottom: 1px solid var(--line); }
table.tools td { padding: 10px 12px 10px 0; border-bottom: 1px solid var(--line); }
table.tools th:not(:first-child), table.tools td:not(:first-child) { text-align: right; font-family: var(--mono); font-size: 15px; }
table.repos td:first-child { overflow-wrap: anywhere; font-family: var(--mono); font-size: 14px; }
table.repos a { color: var(--text); text-decoration-color: var(--line); text-underline-offset: 3px; }
table.tools td i { display: inline-block; width: 11px; height: 11px; border-radius: 3px; margin-right: 10px; vertical-align: 0; }
.owner { border: 1px solid var(--add); border-radius: 14px; padding: 20px; display: flex; flex-direction: column; gap: 14px; background: var(--panel); }
.owner-head { display: flex; flex-wrap: wrap; gap: 6px 14px; align-items: baseline; justify-content: space-between; }
.sources { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; }
.sources li { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 10px 0; border-top: 1px solid var(--line); min-width: 0; }
.sources li > span { min-width: 0; overflow-wrap: anywhere; }
.sources form { margin: 0; }
button.link { background: none; border: 0; padding: 4px; color: var(--del); font: 400 14px var(--mono); cursor: pointer; }
button.link:focus-visible { outline: 2px solid var(--add); outline-offset: 2px; }
.paste { display: flex; flex-direction: column; gap: 14px; }
.paste h2 { margin-top: 8px; }
pre.cmd { margin: 0; padding: 14px 16px; border: 1px solid var(--line); border-radius: 10px; background: var(--panel); font: 400 13px/1.5 var(--mono); white-space: pre-wrap; word-break: break-all; }
.field { display: flex; flex-direction: column; gap: 6px; font-size: 14px; color: var(--muted); }
.paste input, .paste textarea { width: 100%; border: 1px solid var(--line); border-radius: 10px; background: var(--panel); color: var(--text); font: 400 14px var(--mono); padding: 12px 14px; }
.paste input:focus-visible, .paste textarea:focus-visible { outline: 2px solid var(--add); outline-offset: 1px; }
.paste textarea { min-height: 180px; resize: vertical; }
.log-summary { font: 400 15px var(--mono); color: var(--add); min-height: 1.5em; }
dl.stats { margin: 0; display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 20px 24px; }
dl.stats div { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
dl.stats dt { font-size: 30px; font-weight: 700; line-height: 1.1; font-variant-numeric: tabular-nums; }
dl.stats dd { margin: 0; font: 400 14px var(--mono); color: var(--muted); }
dl.stats .rank { grid-column: 1 / -1; }
.story { margin: 48px 0 24px; padding-top: 32px; border-top: 1px solid var(--line); }
.story .kicker { color: var(--muted); margin: 0; }
.story h2 { font-size: 44px; margin: 4px 0 0; color: var(--add); line-height: 1.1; }
.story .persona-head { display: flex; align-items: center; gap: 12px; }
.story .info { flex: none; width: 26px; height: 26px; margin-top: 6px; border-radius: 50%; border: 1px solid var(--line); background: transparent; color: var(--muted); font: 700 14px var(--mono); cursor: pointer; padding: 0; }
.story .info:hover, .story .info[aria-expanded="true"] { color: var(--text); border-color: var(--muted); }
.story .personas { margin: 12px 0 0; padding: 16px 18px; border: 1px solid var(--line); border-radius: 12px; background: var(--panel); font-size: 15px; }
.story .personas p { margin: 0 0 12px; color: var(--muted); }
.story .personas ul { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 10px; }
.story .personas li { display: flex; flex-direction: column; gap: 2px; }
.story .personas li > span { color: var(--muted); }
.story .personas li em { font-style: normal; font: 400 13px var(--mono); }
.story .personas li.mine b { color: var(--add); }
.story .personas b span { font: 400 11px var(--mono); color: var(--add-ink); background: var(--add); border-radius: 999px; padding: 1px 7px; margin-left: 6px; vertical-align: 2px; }
.story .chart { margin: 24px 0; }
.story .bars { display: flex; align-items: flex-end; gap: 6px; height: 120px; }
.story .bars div { flex: 1; height: 100%; display: flex; flex-direction: column; justify-content: flex-end; align-items: center; gap: 4px; }
.story .bars i { display: block; width: 100%; background: var(--add); border-radius: 3px 3px 0 0; }
.story .bars span { font: 400 11px var(--mono); color: var(--muted); height: 14px; }
.story .bars.hours { gap: 2px; height: 80px; }
.story dl.facts { margin-top: 24px; }
.story dl.facts dt { font-size: 24px; overflow-wrap: anywhere; }
dl.stats .rank dt { color: var(--add); font-size: 40px; }
.supported { display: flex; flex-direction: column; gap: 12px; }
.supported ul { list-style: none; padding: 0; margin: 0; display: flex; flex-wrap: wrap; gap: 8px; }
.supported li { font: 400 14px var(--mono); border: 1px solid var(--line); border-radius: 999px; padding: 5px 12px; display: flex; align-items: center; gap: 8px; }
.supported li i { width: 9px; height: 9px; border-radius: 50%; }
.supported li i, table.tools td i { box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--text) 18%, transparent); }
.perm { border: 1px solid var(--line); background: var(--panel); border-radius: 14px; padding: 22px; display: flex; flex-direction: column; gap: 18px; }
.perm h3 { margin: 0; font-size: 15px; font-family: var(--mono); font-weight: 400; color: var(--muted); }
.perm ul { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 14px; }
.perm li { display: grid; grid-template-columns: 28px minmax(0, 1fr); gap: 12px; align-items: start; }
.perm li i { font-style: normal; font-family: var(--mono); width: 28px; height: 28px; border-radius: 7px; display: grid; place-items: center; background: var(--bg); border: 1px solid var(--line); color: var(--add); }
.perm li i.no { color: var(--del); }
.perm li b { display: block; }
.perm li span { color: var(--muted); font-size: 15px; }
footer { display: flex; flex-wrap: wrap; gap: 8px 20px; justify-content: space-between; border-top: 1px solid var(--line); padding-top: 16px; font-size: 14px; color: var(--muted); }
.prose { display: flex; flex-direction: column; gap: 14px; }
@media (max-width: 640px) { .steps { grid-template-columns: 1fr; } .btn { width: 100%; justify-content: center; } }
@media (prefers-reduced-motion: reduce) { .bar i { transition: none; } }
`;

const GH_ICON = `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z"/></svg>`;

export function layout({ title, description, image, url, baseUrl, body }) {
  const desc = description || 'Count the lines of code you shipped with Claude, Cursor, Codex and other AI tools this year, and share the card.';
  const img = image || `${baseUrl}/card/example.png`;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Code Wrapped">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:image" content="${esc(img)}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
${url ? `<meta property="og:url" content="${esc(url)}"><link rel="canonical" href="${esc(url)}">` : ''}
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(desc)}">
<meta name="twitter:image" content="${esc(img)}">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='7' fill='%23141612'/%3E%3Cpath d='M9 16h14M16 9v14' stroke='%235fd38d' stroke-width='4' stroke-linecap='round'/%3E%3C/svg%3E">
<link rel="preload" href="/fonts/bricolage/bricolage-grotesque-latin-800-normal.woff2" as="font" type="font/woff2" crossorigin>
${ADSENSE ? `<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${esc(ADSENSE)}" crossorigin="anonymous"></script>` : ''}
<style>${CSS}</style>
</head>
<body>
<div class="wrap">
<header class="top"><a class="mark" href="/"><b>+</b>codewrapped</a><a href="/privacy">Privacy</a></header>
${body}
<footer><span>Not affiliated with Anthropic or GitHub.</span><span class="links">${REPO_URL ? `<a href="${esc(REPO_URL)}" target="_blank" rel="noopener">Open source: read the code</a>` : ''}<a href="/privacy">How we handle your data</a><a href="https://db-ip.com" target="_blank" rel="noopener">IP data by DB-IP</a></span></footer>
</div>
</body>
</html>`;
}

const ERRORS = {
  signin: 'GitHub sign-in did not finish. Try again, and approve access on the GitHub page.',
  owner: 'To add more to your card, first count your GitHub on this device. That proves the card is yours.',
  gitlab: 'GitLab sign-in did not finish. Try again, and approve access on the GitLab page.',
};

export function landingPage({ totals, year, error, detail, deleted }) {
  return `
${deleted ? '<div class="notice">Your card has been deleted.</div>' : ''}
${error ? `<div class="notice err">${esc(ERRORS[error] || 'Something went wrong. Try again.')}${detail ? `<br><span class="mono">GitHub said: ${esc(detail)}</span>` : ''}</div>` : ''}
<section class="hero">
  <h1>How much code did you ship with <em>AI</em> in ${year}?</h1>
  <p class="lede">Sign in with GitHub. We add up every commit an AI tool co-authored, split it by tool, and turn it into a card you can post.</p>
  <div class="actions">
    <a class="btn primary" href="/private">${GH_ICON} Count my commits</a>
    ${GITLAB_ON ? '<a class="btn" href="/login/gitlab">Count my GitLab</a>' : ''}
  </div>
  <p class="fine">Read-only access, removed the moment your card is ready. We show you exactly what GitHub will ask before you go there.</p>
  ${totals.users > 0 ? `<p class="totals"><b>${fmt(totals.users)}</b> ${totals.users === 1 ? 'developer has' : 'developers have'} counted <b>+${fmt(totals.lines)}</b> lines so far · <a href="/top">leaderboard</a></p>` : ''}
</section>
<figure>
  <img class="card-img" src="/card/example.png" alt="Example card showing +118,240 lines of code shipped with AI, split between Claude, Cursor, OpenAI Codex and Kimi" width="1200" height="630">
  <figcaption>Example card</figcaption>
</figure>
${ad('ADSENSE_SLOT_HOME')}
<ol class="steps">
  <li><b>Sign in</b><span>With GitHub, read-only. We remove our access as soon as your card is ready.</span></li>
  <li><b>We count</b><span>Commits you authored this year with an AI tool as co-author, merges left out.</span></li>
  <li><b>Share</b><span>Post your link on X, LinkedIn or WhatsApp. The card shows up as the preview.</span></li>
</ol>
<section class="supported">
  <h2>Tools we recognise</h2>
  <ul>${TOOLS.map((t) => `<li><i style="background:${esc(t.color)}"></i>${esc(t.name)}</li>`).join('')}</ul>
  <p class="fine">We count a tool when its name appears in a commit's <code>Co-authored-by</code> line. Agents like Claude Code, Cursor's agent and Aider add that line for you. Inline autocomplete leaves no trace in the commit, so it can't be counted.</p>
  <p class="fine"><b>Tip:</b> keep your AI tool's co-author tag switched on, and commit from your editor or terminal rather than editing on github.com. Then Code Wrapped can count everything you ship with AI.</p>
</section>`;
}

export function countingPage({ id, login, year }) {
  return `
<section class="progress" aria-live="polite">
  <h2>Counting commits for @${esc(login)}</h2>
  <div class="bar"><i id="bar"></i></div>
  <p class="log" id="log">Searching your ${year} commits…</p>
  <p class="fine">Most accounts take under 30 seconds. Very active ones can take a couple of minutes because GitHub limits searches to 30 a minute.</p>
</section>
<script>
(function () {
  var bar = document.getElementById('bar'), log = document.getElementById('log');
  function tick() {
    fetch('/api/jobs/${esc(id)}').then(function (r) { return r.json(); }).then(function (j) {
      if (j.status === 'done') { location.href = '/u/' + encodeURIComponent(j.login) + '?new=1' + (j.removed ? '&removed=1' : ''); return; }
      if (j.status === 'error' || j.status === 'missing') { log.textContent = 'The count failed' + (j.error ? ': ' + j.error : '.') + ' Go back and sign in again.'; return; }
      var p = j.progress || {};
      if (p.phase === 'search') { log.textContent = 'Found ' + (p.found || 0) + ' AI co-authored commits so far…'; bar.style.width = '30%'; }
      if (p.phase === 'gitlab') { log.textContent = p.total ? 'Reading GitLab project ' + (p.done + 1) + ' of ' + p.total + ', ' + (p.found || 0) + ' AI commits so far…' : 'Finding your GitLab projects…'; bar.style.width = (10 + 80 * (p.total ? p.done / p.total : 0)) + '%'; }
      if (p.phase === 'branches') { log.textContent = 'Checking unmerged branches: ' + p.done + ' of ' + p.total + ' repos done, ' + (p.found || 0) + ' AI commits so far…'; bar.style.width = (30 + 30 * p.done / Math.max(p.total, 1)) + '%'; }
      if (p.phase === 'card') { log.textContent = 'Drawing your card…'; bar.style.width = '95%'; }
      if (p.phase === 'cleanup') { log.textContent = 'Removing our access from your GitHub…'; bar.style.width = '100%'; }
      if (p.phase === 'stats') { log.textContent = 'Adding up lines: ' + p.done + ' of ' + p.total + ' commits'; bar.style.width = (30 + 60 * p.done / Math.max(p.total, 1)) + '%'; }
      if (p.phase === 'langs') { log.textContent = 'Finding your languages: ' + p.done + ' of ' + p.total + ' commits'; bar.style.width = (90 + 10 * p.done / Math.max(p.total, 1)) + '%'; }
      setTimeout(tick, 1200);
    }).catch(function () { setTimeout(tick, 2500); });
  }
  tick();
})();
</script>`;
}

// Where the card's numbers come from, e.g. "GitHub (private repos included) + 2 pasted repos".
export function sourcesText(card) {
  const list = card.sources || [{ kind: 'github' }];
  const parts = [];
  if (list.some((s) => s.kind === 'github')) parts.push(card.includesPrivate ? 'GitHub, private repos included' : 'GitHub, public repos');
  if (list.some((s) => s.kind === 'gitlab')) parts.push('GitLab');
  if (list.some((s) => s.kind === 'paste')) parts.push('repos added from git log');
  return parts.join(' + ');
}

function ownerPanel(card) {
  const extra = (card.sources || []).filter((s) => s.kind !== 'github');
  return `<section class="owner">
  <div class="owner-head"><h2>Add more to your card</h2><span class="fine">Only you see this.</span></div>
  <p class="fine">Count work we can't reach from GitHub: company organisations, GitLab servers, Bitbucket, or any repo on your computer. One command reads every repo in a folder. Commits found in two places are counted once.</p>
  <p class="fine">Missing commits? GitHub only links a commit to you if its email is on your account. If you also commit with a work email, add it in <a href="https://github.com/settings/emails" target="_blank" rel="noopener">GitHub email settings</a>, then count again.</p>
  <div class="actions">
    <a class="btn primary" href="/add/paste?card=${encodeURIComponent(card.login)}">+ Add repos from git log</a>
    ${GITLAB_ON && !(card.sources || []).some((s) => s.kind === 'gitlab') ? `<a class="btn" href="/login/gitlab?add=1&amp;card=${encodeURIComponent(card.login)}">+ Add GitLab</a>` : ''}
    ${(card.sources || [{ kind: 'github' }]).some((s) => s.kind === 'github') ? `<a class="btn" href="${card.includesPrivate ? '/private' : '/login'}">Count GitHub again</a>` : ''}
  </div>
  ${extra.length ? `<ul class="sources">${extra.map((s) => `<li><span><b>${esc(s.label)}</b> <span class="fine">${s.kind === 'paste' ? 'pasted' : s.kind === 'gitlab' ? 'gitlab.com' : esc(s.kind)}, ${fmt(s.commits)} AI ${s.commits === 1 ? 'commit' : 'commits'}</span></span>
    <form method="post" action="/api/sources/remove"><input type="hidden" name="card" value="${esc(card.login)}"><input type="hidden" name="key" value="${esc(s.key)}"><button class="link" type="submit">Remove</button></form></li>`).join('')}</ul>` : ''}
  <form method="post" action="/api/card/listed" class="fine listed">
    <input type="hidden" name="card" value="${esc(card.login)}"><input type="hidden" name="listed" value="${card.listed !== false ? '0' : '1'}">
    ${card.listed !== false ? 'Your card is on the public <a href="/top">leaderboard</a>.' : 'Your card is not on the public <a href="/top">leaderboard</a>.'}
    <button class="link" type="submit">${card.listed !== false ? 'Take it off' : 'Put it back'}</button>
  </form>
  <form method="post" action="/api/card/country" class="fine country">
    <input type="hidden" name="card" value="${esc(card.login)}">
    <label for="country">Your flag ${flag(card.country)}</label>
    <select id="country" name="country"><option value="">No flag</option>${COUNTRIES.map((c) => `<option value="${c.code}"${c.code === card.country ? ' selected' : ''}>${esc(c.name)}</option>`).join('')}</select>
    <button class="link" type="submit">Save</button>
  </form>
  <p class="fine"><a href="/delete?card=${encodeURIComponent(card.login)}">Delete my card</a></p>
</section>`;
}

export function deletePage(card) {
  return `
<section class="hero">
  <h1>Delete your card?</h1>
  <p class="lede">This removes @${esc(card.handle || card.login)}'s card, its image and everything counted for it, including pasted repos. The link will stop working.</p>
  <p class="fine">You can make a new card any time by counting again.</p>
</section>
<form method="post" action="/api/card/delete" class="actions">
  <input type="hidden" name="card" value="${esc(card.login)}">
  <button class="btn primary" type="submit">Yes, delete my card</button>
  <a class="btn" href="/u/${esc(card.login)}">Cancel</a>
</form>`;
}

export function sharePage({ card, pageUrl, image, storyImage, justCounted, removed, added, owner }) {
  const tools = cardTools(card);
  const split = splitText(card);
  const share = shareText(card);
  const text = `I shipped +${fmt(card.additions)} lines of code with ${headlineTool(card)} in ${card.year}${split ? ` (${split})` : ''}.${share ? ` AI co-wrote ${share}.` : ''}${card.rank ? ` Top ${card.rank}% on Code Wrapped.` : ''} How much did you?`;
  const stats = statColumns(card);
  const enc = encodeURIComponent;
  const x = `https://twitter.com/intent/tweet?text=${enc(text)}&url=${enc(pageUrl)}`;
  const li = `https://www.linkedin.com/sharing/share-offsite/?url=${enc(pageUrl)}`;
  const wa = `https://wa.me/?text=${enc(`${text} ${pageUrl}`)}`;
  const empty = card.commits === 0;
  return `
<section class="hero">
  ${justCounted ? `<p class="mono" style="color:var(--add)">Done. This is your card.${removed ? ' Code Wrapped has been removed from your GitHub account.' : ''}</p>` : ''}
  ${added ? '<p class="mono" style="color:var(--add)">Repo added. Your card is updated.</p>' : ''}
  <h1>${empty ? `No AI co-authored commits found for @${esc(card.handle || card.login)} yet` : `${flag(card.country)}@${esc(card.handle || card.login)} shipped <em>+${fmt(card.additions)}</em> lines with ${esc(headlineTool(card))}`}</h1>
  <p class="lede">${empty
    ? `We looked for commits in ${card.year} that you authored with an AI tool in a <code>Co-authored-by</code> line.${card.includesPrivate ? '' : ' Only public repos were counted.'}`
    : `${fmt(card.commits)} commits across ${fmt(card.repos)} ${card.repos === 1 ? 'repo' : 'repos'} in ${card.year}, ${fmt(card.deletions)} lines deleted along the way. Counted from ${esc(sourcesText(card))}.`}</p>
</section>
${owner ? ownerPanel(card) : `<p class="fine">Your card? To add more repos or delete it, <a href="${card.login.startsWith('gl~') ? '/login/gitlab' : '/private'}">count again on this device</a>. Your browser then remembers it's yours.</p>`}
<figure>
  <img class="card-img" src="${esc(image)}" alt="Card: +${fmt(card.additions)} lines of code shipped with ${esc(headlineTool(card))} in ${card.year} by @${esc(card.handle || card.login)}" width="1200" height="630">
</figure>
<div class="share">
  <a class="btn primary" href="${esc(x)}" target="_blank" rel="noopener">Post on X</a>
  <a class="btn" href="${esc(li)}" target="_blank" rel="noopener">Share on LinkedIn</a>
  <a class="btn" href="${esc(wa)}" target="_blank" rel="noopener">Send on WhatsApp</a>
  <button class="btn" id="copy" type="button">Copy link</button>
  <a class="btn" href="${esc(image)}" download="codewrapped-${esc(card.login)}-${card.year}.png">Download image</a>
  <button class="btn" id="native" type="button" hidden>Share…</button>
</div>
<p class="fine">On LinkedIn and WhatsApp the card appears as the link preview. Counted ${new Date(card.updatedAt).toUTCString().slice(5, 16)}. <a href="${card.includesPrivate ? '/private' : '/login'}">Count again</a></p>
${empty || !(stats.length || card.rank) ? '' : `<dl class="stats">
  ${card.rank ? `<div class="rank"><dt>Top ${card.rank}%</dt><dd>more lines than ${100 - card.rank}% of developers on Code Wrapped</dd></div>` : ''}
  ${stats.map(([v, l]) => `<div><dt>${esc(v)}</dt><dd>${esc(l)}</dd></div>`).join('')}
</dl>`}
${empty ? '' : storySection(card, storyImage)}
${!empty && card.totalCommits ? `<p class="fine">${card.totalAdditions ? `The share counts lines added in AI-tagged commits against all ${fmt(card.totalAdditions)} lines you added in ${card.year}. ` : ''}AI share is counted from <code>Co-authored-by</code> tags. Commits without one count as non-AI, even if AI wrote them: edits made on github.com, commits from sessions with the AI tag turned off, or messages typed by hand.</p>` : ''}
${card.bulkCommits ? `<p class="fine">${fmt(card.bulkCommits)} very large ${card.bulkCommits === 1 ? 'commit' : 'commits'} (over ${fmt(BULK_LINES)} lines added, usually lock files or generated code) ${card.bulkCommits === 1 ? 'is' : 'are'} counted as ${card.bulkCommits === 1 ? 'a commit' : 'commits'} but ${card.bulkCommits === 1 ? 'its' : 'their'} lines are left out.</p>` : ''}
${empty ? '' : `<table class="tools">
  <thead><tr><th>Tool</th><th>Commits</th><th>Lines added</th><th>Share</th></tr></thead>
  <tbody>${tools.map((t) => `<tr><td><i style="background:${esc(t.color)}"></i>${esc(t.name)}</td><td>${fmt(t.commits)}</td><td>+${fmt(t.additions)}</td><td>${Math.max(1, Math.round(t.share * 100))}%</td></tr>`).join('')}</tbody>
</table>`}
${empty || !card.repoList?.length ? '' : `<table class="tools repos">
  <thead><tr><th>Repo</th><th>Commits</th><th>Lines added</th><th>Share</th></tr></thead>
  <tbody>${card.repoList.map((r) => {
    const label = r.group === 'private'
      ? `${fmt(r.repos)} private ${r.repos === 1 ? 'repo' : 'repos'}`
      : r.group === 'self'
        ? `${fmt(r.repos)} pasted ${r.repos === 1 ? 'repo' : 'repos'} (self-counted)`
      : r.group === 'public'
        ? `${fmt(r.repos)} more public ${r.repos === 1 ? 'repo' : 'repos'}`
        : `<a href="${esc(r.url || `https://github.com/${r.name}`)}" target="_blank" rel="noopener">${esc(r.name)}</a>`;
    const share = card.additions ? Math.max(r.additions ? 1 : 0, Math.round((r.additions / card.additions) * 100)) : 0;
    return `<tr><td>${label}</td><td>${fmt(r.commits)}</td><td>+${fmt(r.additions)}</td><td>${share}%</td></tr>`;
  }).join('')}</tbody>
</table>
${card.repoList.some((r) => r.group === 'private' || r.group === 'self') ? '<p class="fine">Private and pasted repo names are never shown. Pasted repos are counted by their owner and are left out of the ranking.</p>' : ''}`}
<form class="compare" onsubmit="var f=this.friend.value.trim().split('/u/').pop().split(/[?#]/)[0].replace('@','');if(f){location.href='/vs/${esc(encodeURIComponent(card.login))}/'+encodeURIComponent(f);}return false;">
  <label class="fine" for="friend">Compare with a friend who has a card</label>
  <div class="row"><input id="friend" name="friend" placeholder="their username or card link" autocomplete="off"><button class="btn" type="submit">Compare</button></div>
</form>
${ad('ADSENSE_SLOT_SHARE')}
<section class="hero">
  <h2>Count yours</h2>
  <div class="actions"><a class="btn primary" href="/login">${GH_ICON} Count my commits</a></div>
</section>
<script>
(function () {
  var url = ${JSON.stringify(pageUrl)}, text = ${JSON.stringify(text)};
  var copy = document.getElementById('copy');
  copy.addEventListener('click', function () {
    navigator.clipboard.writeText(url).then(function () { copy.textContent = 'Link copied'; }, function () { prompt('Copy this link', url); });
  });
  var native = document.getElementById('native');
  if (navigator.share) {
    native.hidden = false;
    native.addEventListener('click', function () { navigator.share({ title: 'Code Wrapped', text: text, url: url }).catch(function () {}); });
  }
})();
</script>`;
}

// "Your 2026 with AI": persona, monthly AI share, favourite hour and facts.
function storySection(card, storyImage) {
  const st = buildStory(card);
  if (!st) return '';
  const M = 'JFMAMJJASOND';
  const curve = st.curve ? `<div class="chart"><p class="fine">AI's share of your code by month</p><div class="bars">${st.curve.map((v, i) =>
    `<div title="${v === null ? 'few lines' : v + '%'}"><i style="height:${v === null ? 2 : Math.max(3, v)}%;${v === null ? 'opacity:.3' : ''}"></i><span>${M[i]}</span></div>`).join('')}</div></div>` : '';
  const max = st.hours ? Math.max(...st.hours, 1) : 1;
  const hours = st.hours ? `<div class="chart"><p class="fine">AI commits by hour of day (your local time)</p><div class="bars hours">${st.hours.map((v, i) =>
    `<div title="${String(i).padStart(2, '0')}:00, ${v} ${v === 1 ? 'commit' : 'commits'}"><i style="height:${Math.max(3, Math.round((v / max) * 100))}%"></i><span>${i % 6 === 0 ? String(i).padStart(2, '0') : ''}</span></div>`).join('')}</div></div>` : '';
  const old = !card.hours && !card.totalMonths;
  return `<section class="story">
  <p class="mono kicker">Your ${card.year} with AI</p>
  <div class="persona-head"><h2>${esc(st.persona.name)}</h2><button type="button" class="info" aria-expanded="false" aria-controls="personas" aria-label="What does this persona mean?" onclick="var p=document.getElementById('personas');p.hidden=!p.hidden;this.setAttribute('aria-expanded',String(!p.hidden))">i</button></div>
  <p class="lede">${esc(st.persona.line)}</p>
  <div id="personas" class="personas" hidden>
    <p>Your persona comes from when and how you shipped with AI this year. If you fit several, you get the one you fit most strongly.</p>
    <ul>${PERSONA_GUIDE.map((p) => `<li${p.id === st.persona.id ? ' class="mine"' : ''}><b>${esc(p.name)}${p.id === st.persona.id ? ' <span>you</span>' : ''}</b><span>${esc(p.meaning)} <em>${esc(p.rule[0].toUpperCase() + p.rule.slice(1))}.</em></span></li>`).join('')}</ul>
  </div>
  ${curve}${hours}
  ${st.facts.length ? `<dl class="stats facts">${st.facts.map((f) => `<div><dt>${esc(f.value)}</dt><dd>${esc(f.label)}</dd></div>`).join('')}</dl>` : ''}
  ${old ? '<p class="fine">Count again to see your monthly AI share, favourite hour, top model and languages.</p>' : ''}
  ${storyImage ? `<div class="share"><a class="btn" href="${esc(storyImage)}" download="codewrapped-${esc(card.login)}-${card.year}-story.png">Download story image</a></div>` : ''}
</section>`;
}

export function missingPage(login) {
  return `
<section class="hero">
  <h1>@${esc(login)} hasn't counted yet</h1>
  <p class="lede">Cards appear here once someone signs in and counts their commits.</p>
  <div class="actions"><a class="btn primary" href="/login">${GH_ICON} Count my commits</a></div>
</section>`;
}

export function privacyPage(contact) {
  return `
<section class="prose">
  <h1>Privacy</h1>
  <p>When you sign in with GitHub, we use the access GitHub gives us to search for commits you authored this year whose <code>Co-authored-by</code> lines name an AI tool, and to read how many lines each one added and deleted.</p>
  <p>We keep only the totals shown on your card: your GitHub username, display name, avatar link, commit count, lines added and deleted, number of repos and lines per month. We never store your code, commit messages or private repo names.</p>
  <p>For public repos, signing in only tells us who you are. GitHub gives us no access to your repositories.</p>
  <p>With GitLab (gitlab.com), you grant read-only access so we can read this year's commits in your projects. We revoke that access as soon as the count finishes, and private project names are never stored.</p>
  <p>When you add a repo by pasting a git log, your paste is read in your browser. Only each AI commit's id, date, line counts and tool are sent to us.</p>
  <p>For private repos, you install our GitHub App with read-only access to the repositories you choose. It cannot change anything. As soon as the count finishes we uninstall the app from your account and revoke the sign-in, so nothing stays connected. We never keep your access token.</p>
  <p>Your card page is public, so anyone with the link can see it. You can delete it yourself with "Delete my card" on your card page, from the browser you counted with. That removes the card and everything counted for it.${contact ? ` If you can't, email <a href="mailto:${esc(contact)}">${esc(contact)}</a> and we will delete it.` : ''}</p>
  <p>Cards appear on the public leaderboard. You can take yours off at any time from your card page.</p>
  <p>When you count, we look up which country your IP address is in, using a database on our own server, and keep only the country to show a flag on your card and the leaderboard. The IP address itself is not stored. You can change the flag or remove it on your card page.</p>
  <p>We count visits to each page and which site sent the visitor, per day. That count uses no cookies and stores no IP address or anything else that identifies you.</p>
  ${ADSENSE ? '<p>This site shows ads served by Google. Google may use cookies to show ads based on your visits to this and other sites. You can manage this in <a href="https://adssettings.google.com" target="_blank" rel="noopener">Google Ad Settings</a>.</p>' : '<p>This site shows no ads and sets no tracking cookies.</p>'}
  <p>Code Wrapped is not affiliated with Anthropic or GitHub.</p>
</section>`;
}

export function privatePage({ repoUrl }) {
  return `
<section class="hero">
  <h1>Count your commits</h1>
  <p class="lede">Most code lives in private repos, so we count those too. GitHub will ask you to install Code Wrapped. Here is exactly what that screen means before you see it.</p>
</section>
<section class="perm">
  <h3>What GitHub will ask for</h3>
  <ul>
    <li><i>✓</i><div><b>Read-only access to code and metadata</b><span>GitHub has no narrower permission for reading commits. We only read each commit's message and its line count.</span></div></li>
    <li><i>✓</i><div><b>All repositories, or only the ones you pick</b><span>Choose "Only select repositories" if you want to count some and leave others out.</span></div></li>
    <li><i>✓</i><div><b>Your account, or a company organisation</b><span>GitHub asks where to install. Pick your own account. Installing on a company organisation needs an owner's approval, so you'll usually only see "request sent". For company repos, count your account first, then add them from git log on your card page: one command covers a whole folder.</span></div></li>
    <li><i class="no">×</i><div><b>No write access</b><span>The app cannot push, edit, delete or open anything in your repos.</span></div></li>
  </ul>
  <h3>What happens after</h3>
  <ul>
    <li><i>−</i><div><b>We remove ourselves</b><span>The moment your card is ready, we uninstall the app from your account and drop the sign-in. You can check under GitHub Settings, Applications.</span></div></li>
    <li><i>−</i><div><b>Unmerged work counts too</b><span>For the repos you choose, we also check every branch, not just the main one.</span></div></li>
    <li><i>−</i><div><b>Only totals are kept</b><span>Commit count, lines added and deleted, lines per month. No code, no commit messages, no private repo names.</span></div></li>
  </ul>
</section>
<div class="actions">
  <a class="btn primary" href="/login/private">${GH_ICON} Continue to GitHub</a>
</div>
<p class="fine">Rather not? <a href="/login/public">Count only public repos</a>. That needs no access to your repos at all.</p>
${repoUrl ? `<p class="fine">Code Wrapped is open source, so you can check every line of this yourself: <a href="${esc(repoUrl)}" target="_blank" rel="noopener">read the code</a>.</p>` : ''}`;
}

export function pastePage({ card, year }) {
  return `
<section class="hero">
  <h1>Add your repos from git log</h1>
  <p class="lede">For work GitHub can't see: company GitHub organisations, GitLab servers, Bitbucket, Azure DevOps, or any repo on your computer. It gets added to <a href="/u/${esc(card.login)}">your card</a>.</p>
</section>
<section class="paste">
  <h2>1. Run one command</h2>
  <div class="modes" role="tablist">
    <button class="btn on" type="button" data-mode="folder">All repos in a folder</button>
    <button class="btn" type="button" data-mode="one">One repo</button>
  </div>
  <div id="folder-help">
    <p class="fine">Open a terminal in the folder that holds your repos (for example <code>~/code</code>). The command finds every git repo inside it, up to 4 levels deep, and copies the result for you. It's plain git and only reads your history.</p>
    <label class="field"><span>Your computer</span>
      <select id="os"><option value="mac">Mac (Terminal)</option><option value="powershell">Windows (PowerShell)</option><option value="gitbash">Windows (Git Bash)</option><option value="linux">Linux</option></select></label>
    <p class="fine" id="os-note"></p>
  </div>
  <p class="fine" id="one-help" hidden>Run it inside the repo, in Terminal on Mac or Linux, Git Bash or PowerShell on Windows. It's plain git and only reads your history. Copy what it prints.</p>
  <pre class="cmd" id="cmd"></pre>
  <div class="actions"><button class="btn" type="button" id="copycmd">Copy command</button></div>

  <h2>2. Paste the output here</h2>
  <p class="fine">Your paste is read in this browser and never sent. Only the totals per commit leave your computer: commit id, date, lines added and deleted, and which AI tool. No code, file names or messages.</p>
  <label class="field"><span>A name for this, just for you to recognise it (never shown on your card)</span>
    <input id="reponame" maxlength="60" placeholder="e.g. work laptop" autocomplete="off"></label>
  <textarea id="log" rows="10" spellcheck="false" placeholder="@@@3f9c2...|${year}-03-14T10:22:01+01:00|Claude &lt;noreply@anthropic.com&gt;"></textarea>
  <p class="log-summary" id="summary" aria-live="polite"></p>
  <div class="actions">
    <button class="btn primary" type="button" id="add" disabled>Add to my card</button>
    <a class="btn" href="/u/${esc(card.login)}">Cancel</a>
  </div>
  <p class="fine">Adding the same name again replaces it, so you can run the command again later. Commits already counted from GitHub or GitLab are not counted twice. Folder paths and repo names stay in this browser.</p>
  <p class="fine">Commits are matched to you by the email in each repo's git settings. Committed with another email too? Run it again in that repo after <code>git config user.email other@example.com</code>, or use the one-repo command with that email.</p>
</section>
<script type="module">
import { parsePastedLog, pasteCommand, folderCommands } from '/js/paste.js?v=${encodeURIComponent(process.env.RAILWAY_GIT_COMMIT_SHA || String(BOOT))}';
const year = ${Number(year)};
const $ = (id) => document.getElementById(id);
const folder = folderCommands(year);
const notes = {
  mac: 'The result is copied to your clipboard. Paste it below.',
  powershell: 'The result is copied to your clipboard. Paste it below.',
  gitbash: 'The result is copied to your clipboard. Paste it below.',
  linux: 'The result is saved to codewrapped.txt in that folder. Open it, copy everything and paste it below.',
};
let mode = 'folder';
$('os').value = /Win/.test(navigator.platform) ? 'powershell' : /Linux/.test(navigator.platform) ? 'linux' : 'mac';
function showCmd() {
  $('cmd').textContent = mode === 'one' ? pasteCommand(year) : folder[$('os').value];
  $('os-note').textContent = notes[$('os').value];
  $('folder-help').hidden = mode !== 'folder';
  $('one-help').hidden = mode !== 'one';
  $('copycmd').textContent = 'Copy command';
  document.querySelectorAll('[data-mode]').forEach((b) => b.classList.toggle('on', b.dataset.mode === mode));
}
document.querySelectorAll('[data-mode]').forEach((b) => b.addEventListener('click', () => { mode = b.dataset.mode; showCmd(); }));
$('os').addEventListener('change', showCmd);
showCmd();
$('copycmd').addEventListener('click', () => {
  navigator.clipboard.writeText($('cmd').textContent).then(() => { $('copycmd').textContent = 'Copied'; }, () => {});
});
let parsed = null;
function update() {
  parsed = parsePastedLog($('log').value, year);
  const ai = parsed.commits;
  const lines = ai.reduce((s, c) => s + c.additions, 0);
  if (!$('log').value.trim()) { $('summary').textContent = ''; }
  else if (!parsed.totalCommits) { $('summary').textContent = 'No ${year} commits found yet. Paste the whole output of the command.'; }
  else { $('summary').textContent = (parsed.repos > 1 ? parsed.repos + ' repos, ' : '') + parsed.totalCommits.toLocaleString('en-US') + ' commits in ' + year + ', ' + ai.length.toLocaleString('en-US') + ' with an AI tool, +' + lines.toLocaleString('en-US') + ' lines.'; }
  $('add').disabled = !(parsed.totalCommits && $('reponame').value.trim());
}
$('log').addEventListener('input', update);
$('reponame').addEventListener('input', update);
$('add').addEventListener('click', async () => {
  $('add').disabled = true; $('add').textContent = 'Adding…';
  try {
    const r = await fetch('/api/sources/paste', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ card: ${JSON.stringify(card.login).replace(/</g, '\\u003c')}, name: $('reponame').value.trim(), totalCommits: parsed.totalCommits, commits: parsed.commits, lines: parsed.lines }),
    });
    const j = await r.json();
    if (!r.ok) throw new Error(j.error || 'Something went wrong.');
    location.href = j.url;
  } catch (e) {
    $('summary').textContent = e.message; $('add').disabled = false; $('add').textContent = 'Add to my card';
  }
});
</script>`;
}

// Public leaderboard: every card except those taken off by their owner.
export function leaderboardPage({ cards, year, checked }) {
  const v = (c) => (checked ? c.verifiedAdditions ?? c.additions : c.additions);
  const self = (c) => !checked && c.verifiedAdditions != null && c.additions > c.verifiedAdditions;
  const q = (on) => { const p = []; if (year !== new Date().getUTCFullYear()) p.push(`year=${year}`); if (on) p.push('checked=1'); return p.length ? `/top?${p.join('&')}` : '/top'; };
  return `
<section class="hero">
  <h1>Top AI shippers of ${year}</h1>
  <p class="lede">Lines shipped with AI tools. You can take your card off from your card page.</p>
  <div class="tabs" role="group" aria-label="Which lines to rank by"><a class="btn${checked ? '' : ' primary'}" href="${q(false)}"${checked ? '' : ' aria-current="page"'}>All lines</a><a class="btn${checked ? ' primary' : ''}" href="${q(true)}"${checked ? ' aria-current="page"' : ''}>Checked only</a></div>
</section>
${cards.length ? `<table class="tools">
  <thead><tr><th>#</th><th>Developer</th><th>Lines added</th><th>Main tool</th></tr></thead>
  <tbody>${cards.map((c, i) => `<tr><td>${i + 1}</td><td>${flag(c.country)}<a href="/u/${esc(c.login)}${year !== new Date().getUTCFullYear() ? `?year=${year}` : ''}">@${esc(c.handle || c.login)}</a></td><td>+${fmt(v(c))}${self(c) ? `<br><span class="fine">incl. +${fmt(c.additions - c.verifiedAdditions)} self-counted</span>` : ''}</td><td>${esc(cardTools(c)[0]?.name || '')}</td></tr>`).join('')}</tbody>
</table>` : '<p class="fine">Nobody is listed yet. Count your commits to be the first.</p>'}
<p class="fine">${checked ? 'Ranked by lines read from GitHub and GitLab only. Repos added from a pasted git log are left out, since we can\'t check them.' : 'Includes repos people added from a pasted git log. We can\'t check those, so choose "Checked only" to rank by lines read from GitHub and GitLab.'}</p>
<div class="actions"><a class="btn primary" href="/private">${GH_ICON} Count my commits</a></div>`;
}

export function comparePage({ a, b, year }) {
  const side = (c, other) => {
    const ai = aiShare(c);
    const share = ai ? `${ai.pct}% of ${ai.lines ? 'lines' : 'commits'} with AI` : '';
    return `<div class="${c.additions >= other.additions ? 'win' : ''}">
    <a href="/u/${esc(c.login)}${year !== new Date().getUTCFullYear() ? `?year=${year}` : ''}" class="mono">@${esc(c.handle || c.login)}</a>
    <b class="big">+${fmt(c.additions)}</b>
    <span class="fine">lines with ${esc(headlineTool(c))}</span>
    <span class="fine">${fmt(c.commits)} AI commits · ${fmt(c.repos)} ${c.repos === 1 ? 'repo' : 'repos'}</span>
    ${share ? `<span class="fine">${share}</span>` : ''}
    ${c.longestStreak ? `<span class="fine">longest streak ${c.longestStreak} ${c.longestStreak === 1 ? 'day' : 'days'}</span>` : ''}
  </div>`;
  };
  const lead = a.additions === b.additions ? 'a tie' : `@${esc((a.additions > b.additions ? a : b).handle || (a.additions > b.additions ? a : b).login)} leads by +${fmt(Math.abs(a.additions - b.additions))} lines`;
  return `
<section class="hero">
  <h1>@${esc(a.handle || a.login)} vs @${esc(b.handle || b.login)}</h1>
  <p class="lede">Code shipped with AI in ${year}: ${lead}.</p>
</section>
<div class="vs">${side(a, b)}${side(b, a)}</div>
<div class="actions"><a class="btn primary" href="/private">${GH_ICON} Count my commits</a></div>`;
}

// Owner-only overview: people, cards, visits, failures, backup.
export function adminPage({ cards, totals, views, fails, unknownTags, done }) {
  const ago = (d) => new Date(d).toISOString().slice(0, 16).replace('T', ' ');
  const total = views.perDay.reduce((s, d) => s + d.n, 0);
  return `
<section class="hero"><h1>Admin</h1>
${done ? `<div class="notice">${esc({ hide: 'Card hidden.', show: 'Card shown again.', delete: 'Card deleted.', missing: 'Card not found.', unconfirmed: 'Not deleted: type the card id to confirm.' }[done] || 'Done.')}</div>` : ''}
<p class="lede">${fmt(totals.users)} people · +${fmt(totals.lines)} lines · ${fmt(cards.length)} cards stored · ${fmt(total)} page views in 30 days</p>
<div class="actions"><a class="btn" href="/admin/backup.json">Download backup (JSON)</a><a class="btn" href="/healthz/github">Settings check</a></div>
<p class="fine">Hidden cards stay reachable by their link but are left out of the counter, the ranking, the leaderboard and comparisons.</p>
</section>
<h2>Cards</h2>
<div class="scroll"><table class="admin">
<thead><tr><th>Card</th><th>Year</th><th>Lines</th><th>Commits</th><th>From</th><th>Updated</th><th></th></tr></thead>
<tbody>${cards.map((c) => `<tr class="${c.hidden ? 'hid' : ''}">
  <td><a href="/u/${esc(c.login)}?year=${c.year}">${esc(c.login)}</a>${c.name ? `<br>${esc(c.name)}` : ''}${c.listed === false ? '<br>off leaderboard' : ''}${c.hidden ? '<br>hidden' : ''}</td>
  <td>${c.year}</td><td>+${fmt(c.additions || 0)}</td><td>${fmt(c.commits || 0)}</td><td>${esc(sourcesText(c))}</td><td>${esc(ago(c.updatedAt))}</td>
  <td>
    <form method="post" action="/admin/card"><input type="hidden" name="login" value="${esc(c.login)}"><input type="hidden" name="year" value="${c.year}"><input type="hidden" name="action" value="${c.hidden ? 'show' : 'hide'}"><button class="link" type="submit">${c.hidden ? 'Show' : 'Hide'}</button></form>
    <form method="post" action="/admin/card" onsubmit="var v=prompt('Delete this card for good? Type ${esc(c.login)} to confirm.');if(v===null)return false;this.confirm.value=v;"><input type="hidden" name="login" value="${esc(c.login)}"><input type="hidden" name="year" value="${c.year}"><input type="hidden" name="action" value="delete"><input type="hidden" name="confirm" value=""><button class="link" type="submit">Delete</button></form>
  </td></tr>`).join('')}</tbody>
</table></div>
<h2>Visits, last 30 days</h2>
<div class="scroll"><table class="admin"><thead><tr><th>Day</th><th>Views</th></tr></thead><tbody>${views.perDay.map((d) => `<tr><td>${esc(d.day)}</td><td>${fmt(d.n)}</td></tr>`).join('') || '<tr><td colspan="2">No visits counted yet.</td></tr>'}</tbody></table></div>
<div class="vs">
  <div><b>Top pages</b>${views.paths.map((r) => `<span class="fine mono">${fmt(r.n)} ${esc(r.path)}</span>`).join('') || '<span class="fine">none</span>'}</div>
  <div><b>Sent by</b>${views.refs.map((r) => `<span class="fine mono">${fmt(r.n)} ${esc(r.ref)}</span>`).join('') || '<span class="fine">none yet</span>'}</div>
</div>
<h2>Failures</h2>
<div class="scroll"><table class="admin"><thead><tr><th>When (UTC)</th><th>What</th><th>Detail</th></tr></thead><tbody>${fails.map((f) => `<tr><td>${esc(f.at)}</td><td>${esc(f.what)}</td><td>${esc(f.detail)} ${esc(JSON.stringify(f.ctx || {}))}</td></tr>`).join('') || '<tr><td colspan="3">None.</td></tr>'}</tbody></table></div>
<h2>Unrecognised AI tags (since last restart)</h2>
<p class="fine mono">${unknownTags.length ? unknownTags.map(([t, n]) => `${fmt(n)}× ${esc(t)}`).join('<br>') : 'None.'}</p>`;
}
