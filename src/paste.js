// Reads the output of the git log command shown on the "Add a repo" page.
// This file runs in the browser (served as /paste.js), so the pasted text,
// including file paths, never leaves the user's computer. Only the rows it
// returns are sent: commit id, date, lines added/deleted and AI tools.
import { toolsInMessage, modelsInMessage, hourOf, MODEL_RE } from './tools.js';
import { addLang, cleanLangs } from './langs.js';

const FORMAT = '--numstat --format="@@@%H|%aI|%(trailers:key=Co-authored-by,valueonly,separator=%x1f)"';
export const pasteCommand = (year) =>
  `git log --all --since=${year}-01-01 --no-merges --author="$(git config user.email)" ${FORMAT}`;

// One command that reads every repo inside the current folder (4 levels
// deep) and copies the combined result. "###REPO <path>" lines mark where
// each repo starts; paths stay in the browser, only a repo number is sent.
export function folderCommands(year) {
  const log = (dir) => `git -C ${dir} log --all --since=${year}-01-01 --no-merges --author="$(git -C ${dir} config user.email)" ${FORMAT}`;
  const sh = `find . -maxdepth 4 -type d -name .git -prune 2>/dev/null | while IFS= read -r d; do r="$(dirname "$d")"; echo "###REPO $r"; ${log('"$r"')}; done`;
  return {
    mac: `(${sh}) | pbcopy`,
    gitbash: `(${sh}) | clip`,
    linux: `(${sh}) > codewrapped.txt`,
    powershell: `Get-ChildItem -Directory -Recurse -Depth 3 -Force -Filter .git -ErrorAction SilentlyContinue | ForEach-Object { $r = $_.Parent.FullName; "###REPO $r"; ${log('$r')} } | Set-Clipboard`,
  };
}

export function parsePastedLog(text, year) {
  const commits = [];
  const all = new Map(); // sha -> commit, AI or not
  let cur = null;
  let repo = -1; // index of the current ###REPO block, -1 for a single repo
  const repoNames = [];
  const done = () => {
    if (cur && cur.tools.length) commits.push(cur);
    cur = null;
  };
  for (const line of String(text).split(/\r?\n/)) {
    if (line.startsWith('###REPO ')) {
      done();
      repoNames.push(line.slice(8).trim());
      repo = repoNames.length - 1;
      continue;
    }
    if (line.startsWith('@@@')) {
      done();
      const [sha, date, trailers = ''] = line.slice(3).split('|');
      if (!/^[0-9a-f]{40}$/i.test(sha) || !date?.startsWith(String(year))) continue;
      const message = trailers.split('\x1f').filter(Boolean).map((t) => `Co-authored-by: ${t}`).join('\n');
      cur = {
        sha: sha.toLowerCase(), date: date.slice(0, 10), hour: hourOf(date), additions: 0, deletions: 0,
        tools: toolsInMessage(message), models: modelsInMessage(message), langs: {}, ...(repo >= 0 ? { repo } : {}),
      };
      if (all.has(cur.sha)) cur = { ...cur, tools: [] }; // second clone: already counted
      else all.set(cur.sha, cur);
      continue;
    }
    // numstat: "<added>\t<deleted>\t<path>"; binary files show "-".
    const m = cur && line.match(/^(\d+|-)\t(\d+|-)\t/);
    if (m) {
      const add = m[1] === '-' ? 0 : Number(m[1]);
      cur.additions += add;
      cur.deletions += m[2] === '-' ? 0 : Number(m[2]);
      // Only the language name is kept; the file path stays in the browser.
      if (cur.tools.length) addLang(cur.langs, line.slice(m[0].length), add);
    }
  }
  done();
  // The same commit can sit in two clones of one repo: keep it once.
  const seen = new Set();
  const unique = commits.filter((c) => !seen.has(c.sha) && seen.add(c.sha));
  const reposWithAi = new Set(unique.map((c) => c.repo ?? -1)).size;
  // Every commit's lines (AI or not), as [short sha, lines added], so the
  // card can say what share of all lines AI co-wrote.
  const lines = [...all.values()].map((c) => [c.sha.slice(0, 12), c.additions, Number(c.date.slice(5, 7)) - 1]);
  const totalAdditions = lines.reduce((s, [, a]) => s + a, 0);
  return { totalCommits: all.size, commits: unique, repos: repoNames.length || 1, reposWithAi, lines, totalAdditions };
}

// Server side: accept only well-formed rows, nothing else.
export function cleanRows(rows, year, knownTools) {
  if (!Array.isArray(rows)) return [];
  const seen = new Set();
  const out = [];
  for (const r of rows.slice(0, 50000)) {
    const sha = String(r?.sha || '').toLowerCase();
    const date = String(r?.date || '');
    if (!/^[0-9a-f]{40}$/.test(sha) || seen.has(sha)) continue;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !date.startsWith(String(year))) continue;
    const tools = (Array.isArray(r.tools) ? r.tools : []).filter((t) => knownTools.has(t)).slice(0, 5);
    if (!tools.length) continue;
    const n = (v) => Math.max(0, Math.min(Number(v) || 0, 10_000_000));
    seen.add(sha);
    const repo = Number.isInteger(r.repo) && r.repo >= 0 && r.repo < 1000 ? r.repo : null;
    const hour = Number.isInteger(r.hour) && r.hour >= 0 && r.hour < 24 ? r.hour : null;
    const models = (Array.isArray(r.models) ? r.models : []).filter((m) => typeof m === 'string' && MODEL_RE.test(m)).slice(0, 3);
    const langs = cleanLangs(r.langs);
    out.push({
      sha, date, additions: n(r.additions), deletions: n(r.deletions), tools,
      ...(hour !== null ? { hour } : {}), ...(models.length ? { models } : {}), ...(langs ? { langs } : {}),
      ...(repo !== null ? { repo } : {}),
    });
  }
  return out;
}

// Server side: [short sha, lines added, month 0-11] for every commit.
export function cleanLines(rows) {
  if (!Array.isArray(rows)) return null;
  const out = new Map();
  for (const r of rows.slice(0, 100000)) {
    const sha = String(Array.isArray(r) ? r[0] : '').toLowerCase();
    if (!/^[0-9a-f]{12}$/.test(sha)) continue;
    const month = Number.isInteger(r[2]) && r[2] >= 0 && r[2] < 12 ? r[2] : -1;
    out.set(sha, [Math.max(0, Math.min(Number(r[1]) || 0, 10_000_000)), month]);
  }
  return out.size ? [...out].map(([sha, [a, m]]) => [sha, a, m]) : null;
}
