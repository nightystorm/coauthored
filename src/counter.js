// Counts a GitHub user's commits co-authored with AI tools in a given year.
// 1. Commit search finds every commit with a co-author line (max 1000 results
//    per query, so big date ranges are split until each piece fits). Each
//    co-author line is matched against the tool list in tools.js.
// 2. GraphQL fetches additions/deletions for 100 commits per request.
import crypto from 'node:crypto';
import { toolsInMessage, unknownAiTags, modelsInMessage, hourOf } from './tools.js';
import { addLang } from './langs.js';
import { BULK_LINES } from './aggregate.js';

const API = 'https://api.github.com';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function gh(token, url, opts = {}, attempt = 0) {
  const res = await fetch(url.startsWith('http') ? url : API + url, {
    ...opts,
    headers: {
      Accept: 'application/vnd.github+json',
      'User-Agent': 'codewrapped-app',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...opts.headers,
    },
  });
  // Search allows 30 requests a minute; wait and retry when we hit it.
  // Other 403s (no permission, blocked app) fail straight away.
  const limited =
    res.status === 429 ||
    (res.status === 403 && (res.headers.get('x-ratelimit-remaining') === '0' || res.headers.has('retry-after')));
  if (limited && attempt < 4) {
    const retryAfter = Number(res.headers.get('retry-after'));
    const reset = Number(res.headers.get('x-ratelimit-reset'));
    const wait = retryAfter
      ? retryAfter * 1000
      : reset
        ? Math.max(1000, reset * 1000 - Date.now() + 500)
        : 5000 * (attempt + 1);
    await sleep(Math.min(wait, 65000));
    return gh(token, url, opts, attempt + 1);
  }
  if (!res.ok) {
    const body = await res.text();
    let message = body.slice(0, 200);
    try { message = JSON.parse(body).message || message; } catch {}
    throw new Error(`GitHub said ${res.status}: ${message}`);
  }
  const json = await res.json();
  if (json.errors && !json.data) throw new Error(`GitHub said: ${json.errors[0]?.message || 'query failed'}`);
  return json;
}

const day = 86400000;
const iso = (t) => new Date(t).toISOString().slice(0, 10);

// Runs a commit search for one date range, splitting it in halves until each
// piece has at most 1000 results (the most GitHub search will return).
async function searchRange(token, base, from, to, onItems) {
  const q = `${base} author-date:${iso(from)}..${iso(to)}`;
  const first = await gh(token, `/search/commits?q=${encodeURIComponent(q)}&per_page=100&page=1`);
  if (first.total_count > 1000 && to - from >= day) {
    const mid = from + Math.floor((to - from) / day / 2) * day;
    await searchRange(token, base, from, mid, onItems);
    await searchRange(token, base, mid + day, to, onItems);
    return;
  }
  const pages = Math.min(10, Math.ceil(first.total_count / 100));
  onItems(first.items);
  for (let p = 2; p <= pages; p++) {
    const r = await gh(token, `/search/commits?q=${encodeURIComponent(q)}&per_page=100&page=${p}`);
    onItems(r.items);
  }
}

const STATS_QUERY = `query($ids:[ID!]!){ nodes(ids:$ids){ ... on Commit { oid additions deletions } } }`;

// Commit search only covers each repo's default branch. For a private count
// we can read the repos the user chose, so walk every branch of each and
// pick up AI commits that aren't merged yet. Returns how many of the user's
// commits this year live only on other branches.
const MAX_REPOS = 100;
const MAX_BRANCHES = 60;
const MAX_PAGES = 10;
// GitHub allows a signed-in user 5,000 requests an hour; leave plenty spare.
const MAX_REQUESTS = 1500;
async function scanBranches({ token, installationId, login, from, to, found, every, onProgress }) {
  const repos = [];
  for (let page = 1; page <= 10 && repos.length < MAX_REPOS; page++) {
    const r = await gh(token, `/user/installations/${installationId}/repositories?per_page=100&page=${page}`);
    repos.push(...r.repositories);
    if (r.repositories.length < 100) break;
  }
  // Recently pushed repos first; skip ones with no push this year.
  const active = repos
    .filter((r) => !r.pushed_at || Date.parse(r.pushed_at) >= from)
    .sort((a, b) => Date.parse(b.pushed_at || 0) - Date.parse(a.pushed_at || 0))
    .slice(0, MAX_REPOS);
  const onDefault = new Set();
  const elsewhere = new Set();
  const since = new Date(from).toISOString();
  const until = new Date(to + day).toISOString();
  let budget = MAX_REQUESTS;
  const get = (url) => {
    if (budget-- <= 0) throw new Error('budget');
    return gh(token, url);
  };
  let done = 0;
  const scanRepo = async (repo) => {
    let branches = [];
    try {
      for (let page = 1; page <= 3; page++) {
        const b = await get(`/repos/${repo.full_name}/branches?per_page=100&page=${page}`);
        branches.push(...b);
        if (b.length < 100) break;
      }
    } catch {
      return; // empty repo, no access or out of budget: nothing to add
    }
    // Default branch first, so its commits are known before the others.
    branches.sort((a, b) => (b.name === repo.default_branch) - (a.name === repo.default_branch));
    for (const br of branches.slice(0, MAX_BRANCHES)) {
      const isDefault = br.name === repo.default_branch;
      for (let page = 1; page <= MAX_PAGES; page++) {
        let list;
        try {
          list = await get(`/repos/${repo.full_name}/commits?sha=${encodeURIComponent(br.name)}&author=${encodeURIComponent(login)}&since=${since}&until=${until}&per_page=100&page=${page}`);
        } catch {
          break;
        }
        for (const c of list) {
          if ((c.parents || []).length > 1) continue; // merge commit
          if (every && !every.has(c.sha)) every.set(c.sha, { id: c.node_id, date: c.commit.author.date });
          if (isDefault) onDefault.add(c.sha);
          else if (!onDefault.has(c.sha)) elsewhere.add(c.sha);
          if (found.has(c.sha)) continue;
          const tools = toolsInMessage(c.commit.message);
          for (const tag of unknownAiTags(c.commit.message)) found.unknown.add(tag);
          if (tools.length) found.set(c.sha, { ...c, tools, repository: { full_name: repo.full_name, private: repo.private } });
        }
        if (list.length < 100) break;
      }
    }
  };
  // Four repos at a time; each repo's default branch is still read first.
  const queue = [...active];
  await Promise.all(Array.from({ length: 4 }, async () => {
    while (queue.length) {
      await scanRepo(queue.shift());
      done += 1;
      onProgress?.({ phase: 'branches', done, total: active.length, found: found.size });
    }
  }));
  for (const sha of onDefault) elsewhere.delete(sha);
  return elsewhere.size;
}

// Finds this year's AI co-authored commits on GitHub and returns them as a
// source for aggregate.js, plus the user's total commit count.
// Above this many commits a year we only search the AI ones (a full sweep
// would take too long), and the card shows its share by commits instead.
const MAX_ALL = 6000;
// Commits whose file list we read to find languages.
const MAX_LANG_COMMITS = 250;

export async function countGitHub({ token, login, year, onProgress, installationId }) {
  const from = Date.UTC(year, 0, 1);
  const to = Math.min(Date.UTC(year, 11, 31), Date.now());
  const found = new Map();
  found.unknown = new Set();
  const allBase = `author:${login} merge:false`;
  const yearTotal = (await gh(token, `/search/commits?q=${encodeURIComponent(`${allBase} author-date:${iso(from)}..${iso(to)}`)}&per_page=1`)).total_count;
  // every: all of the user's commits this year (sha -> node id, date), AI or not,
  // so the card can say what share of all lines AI co-wrote.
  const every = yearTotal <= MAX_ALL ? new Map() : null;
  const onItems = (items) => {
    for (const it of items) {
      every?.set(it.sha, { id: it.node_id, date: it.commit.author.date });
      const tools = toolsInMessage(it.commit.message);
      if (tools.length) found.set(it.sha, { ...it, tools });
      for (const tag of unknownAiTags(it.commit.message)) found.unknown.add(tag);
    }
    onProgress?.({ phase: 'search', found: found.size });
  };
  await searchRange(token, every ? allBase : `${allBase} "Co-authored-by"`, from, to, onItems);
  // Unmerged work, only when the user let us read their repos.
  let branchOnly = 0;
  if (installationId) {
    try {
      branchOnly = await scanBranches({ token, installationId, login, from, to, found, every, onProgress });
    } catch (e) {
      console.error('branch scan failed', login, e.message);
    }
  }

  // Lines added for every commit (or just the AI ones), 100 per request.
  const items = [...found.values()];
  const nodeIds = new Map(items.map((it) => [it.sha, it.node_id]));
  for (const [sha, c] of every || []) if (c.id) nodeIds.set(sha, c.id);
  const ids = [...nodeIds.values()];
  const stats = new Map();
  for (let i = 0; i < ids.length; i += 100) {
    const r = await gh(token, '/graphql', {
      method: 'POST',
      body: JSON.stringify({ query: STATS_QUERY, variables: { ids: ids.slice(i, i + 100) } }),
    });
    for (const n of r.data?.nodes || []) if (n?.oid) stats.set(n.oid, n);
    onProgress?.({ phase: 'stats', done: Math.min(i + 100, ids.length), total: ids.length });
  }

  const totalCommits = every ? every.size : yearTotal + branchOnly;
  const lines = every ? [...every].map(([sha, c]) => [sha.slice(0, 12), stats.get(sha)?.additions || 0, Number(String(c.date).slice(5, 7)) - 1]) : null;

  // Languages: read the file list of the biggest AI commits (one request
  // each, so capped). Big commits hold most of the lines, so this is close.
  const langs = new Map();
  const byLines = items
    .map((it) => ({ it, a: stats.get(it.sha)?.additions || 0 }))
    .filter((x) => x.a > 0 && x.a <= BULK_LINES)
    .sort((x, y) => y.a - x.a)
    .slice(0, MAX_LANG_COMMITS);
  let langDone = 0;
  const queue = [...byLines];
  await Promise.all(Array.from({ length: 4 }, async () => {
    while (queue.length) {
      const { it } = queue.shift();
      try {
        const c = await gh(token, `/repos/${it.repository.full_name}/commits/${it.sha}`);
        const tally = {};
        for (const f of c.files || []) addLang(tally, f.filename, f.additions);
        langs.set(it.sha, tally);
      } catch {}
      langDone += 1;
      onProgress?.({ phase: 'langs', done: langDone, total: byLines.length });
    }
  }));


  const commits = items.map((it) => {
    const s = stats.get(it.sha) || { additions: 0, deletions: 0 };
    const name = it.repository.full_name;
    const priv = Boolean(it.repository.private);
    return {
      sha: it.sha,
      // The author date keeps the committer's own time zone, so slice the day from it.
      date: String(it.commit.author.date).slice(0, 10),
      hour: hourOf(it.commit.author.date),
      additions: s.additions,
      deletions: s.deletions,
      tools: it.tools,
      models: modelsInMessage(it.commit.message),
      ...(langs.get(it.sha) && Object.keys(langs.get(it.sha)).length ? { langs: langs.get(it.sha) } : {}),
      // Private repo names are never stored, only a one-way fingerprint.
      repoKey: priv ? `gh-${fingerprint(name)}` : `gh:${name}`,
      repo: priv ? null : name,
      private: priv,
    };
  });

  return {
    source: { key: 'github', kind: 'github', label: 'GitHub', verified: true, totalCommits: Math.max(totalCommits, commits.length), commits, lines },
    unknownTags: [...found.unknown],
  };
}

export function fingerprint(text) {
  return crypto.createHash('sha256').update(String(text).toLowerCase()).digest('hex').slice(0, 12);
}

export async function getUser(token) {
  return gh(token, '/user');
}
