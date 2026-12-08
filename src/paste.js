// Reads the output of the git log command shown on the "Add a repo" page.
// This file runs in the browser (served as /paste.js), so the pasted text,
// including file paths, never leaves the user's computer. Only the rows it
// returns are sent: commit id, date, lines added/deleted and AI tools.
import { toolsInMessage } from './tools.js';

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
  const all = new Set();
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
      all.add(sha.toLowerCase());
      const message = trailers.split('\x1f').filter(Boolean).map((t) => `Co-authored-by: ${t}`).join('\n');
      cur = { sha: sha.toLowerCase(), date: date.slice(0, 10), additions: 0, deletions: 0, tools: toolsInMessage(message), ...(repo >= 0 ? { repo } : {}) };
      continue;
    }
    // numstat: "<added>\t<deleted>\t<path>"; binary files show "-".
    const m = cur && line.match(/^(\d+|-)\t(\d+|-)\t/);
    if (m) {
      cur.additions += m[1] === '-' ? 0 : Number(m[1]);
      cur.deletions += m[2] === '-' ? 0 : Number(m[2]);
    }
  }
  done();
  // The same commit can sit in two clones of one repo: keep it once.
  const seen = new Set();
  const unique = commits.filter((c) => !seen.has(c.sha) && seen.add(c.sha));
  const reposWithAi = new Set(unique.map((c) => c.repo ?? -1)).size;
  return { totalCommits: all.size, commits: unique, repos: repoNames.length || 1, reposWithAi };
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
    out.push({ sha, date, additions: n(r.additions), deletions: n(r.deletions), tools, ...(repo !== null ? { repo } : {}) });
  }
  return out;
}
