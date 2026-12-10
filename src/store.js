// Saves each user's latest card. Postgres when DATABASE_URL is set
// (production), otherwise a JSON file in ./data (local development).
import fs from 'node:fs';
import path from 'node:path';

let impl;

if (process.env.DATABASE_URL) {
  const { default: pg } = await import('pg');
  const pool = new pg.Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: process.env.PGSSL === 'off' ? false : { rejectUnauthorized: false },
  });
  await pool.query(`create table if not exists cards (
    login text not null,
    year int not null,
    data jsonb not null,
    updated_at timestamptz not null default now(),
    primary key (login, year)
  )`);
  // Each card's sources (GitHub, GitLab, pasted repos) with their commit rows.
  await pool.query(`create table if not exists card_sources (
    card_id text not null,
    year int not null,
    key text not null,
    data jsonb not null,
    updated_at timestamptz not null default now(),
    primary key (card_id, year, key)
  )`);
  // Rendered card images, one per card version (data + rank).
  await pool.query(`create table if not exists card_images (
    key text primary key,
    login text not null,
    year int not null,
    png bytea not null,
    created_at timestamptz not null default now()
  )`);
  // Anonymous page-view counts per day: path and referring site only, no
  // cookies, no IP addresses.
  await pool.query(`create table if not exists page_views (
    day date not null,
    path text not null,
    ref text not null default '',
    n int not null default 0,
    primary key (day, path, ref)
  )`);
  // Failed counts and sign-ins, kept across restarts for the admin page.
  await pool.query(`create table if not exists failures (
    id bigserial primary key,
    at timestamptz not null default now(),
    what text not null,
    detail text not null,
    ctx jsonb not null default '{}'
  )`);
  const visible = `coalesce((data->>'hidden')::boolean, false) = false`;
  impl = {
    async get(login, year) {
      const r = await pool.query('select data from cards where login = $1 and year = $2', [login.toLowerCase(), year]);
      return r.rows[0]?.data || null;
    },
    async put(card) {
      await pool.query(
        `insert into cards (login, year, data) values ($1, $2, $3)
         on conflict (login, year) do update set data = excluded.data, updated_at = now()`,
        [card.login.toLowerCase(), card.year, card],
      );
    },
    async stats() {
      // People, not cards: a login counted in two years is one person.
      const r = await pool.query(
        `select count(distinct login)::int as users, coalesce(sum((data->>'additions')::bigint), 0)::bigint as lines
         from cards where ${visible} and (data->>'additions')::bigint > 0`,
      );
      return { users: r.rows[0].users, lines: Number(r.rows[0].lines) };
    },
    async listCards() {
      const r = await pool.query(`select data, updated_at from cards order by updated_at desc`);
      return r.rows.map((x) => ({ ...x.data, updatedAt: x.data.updatedAt || x.updated_at }));
    },
    // Every visible card is on the leaderboard unless its owner took it off.
    // checked: rank by lines read from GitHub/GitLab only, leaving out pasted logs.
    async leaderboard(year, limit = 50, checked = false) {
      const lines = checked ? `coalesce((data->>'verifiedAdditions')::bigint, (data->>'additions')::bigint)` : `(data->>'additions')::bigint`;
      const r = await pool.query(
        `select data from cards where year = $1 and ${visible} and coalesce((data->>'listed')::boolean, true)
         and ${lines} > 0
         order by ${lines} desc limit $2`,
        [year, limit],
      );
      return r.rows.map((x) => x.data);
    },
    async addView(path, ref) {
      await pool.query(
        `insert into page_views (day, path, ref, n) values (current_date, $1, $2, 1)
         on conflict (day, path, ref) do update set n = page_views.n + 1`,
        [path, ref],
      );
    },
    async viewStats(days = 30) {
      const since = `day > current_date - ${Number(days)}`;
      const [perDay, paths, refs] = await Promise.all([
        pool.query(`select day::text, sum(n)::int as n from page_views where ${since} group by day order by day desc`),
        pool.query(`select path, sum(n)::int as n from page_views where ${since} group by path order by n desc limit 25`),
        pool.query(`select ref, sum(n)::int as n from page_views where ${since} and ref <> '' group by ref order by n desc limit 25`),
      ]);
      return { perDay: perDay.rows, paths: paths.rows, refs: refs.rows };
    },
    async addFailure(f) {
      await pool.query('insert into failures (what, detail, ctx) values ($1, $2, $3)', [f.what, f.detail, f.ctx || {}]);
      await pool.query('delete from failures where id not in (select id from failures order by id desc limit 200)');
    },
    async recentFailures(limit = 50) {
      const r = await pool.query('select at, what, detail, ctx from failures order by id desc limit $1', [limit]);
      return r.rows.map((x) => ({ ...x, at: x.at.toISOString().slice(0, 19).replace('T', ' ') }));
    },
    // Everything except the card images (those are redrawn on demand).
    async dump() {
      const [cards, sources] = await Promise.all([
        pool.query('select login, year, data, updated_at from cards'),
        pool.query('select card_id, year, key, data, updated_at from card_sources'),
      ]);
      return { cards: cards.rows, card_sources: sources.rows };
    },
    // How many people counted more checked lines this year than `additions`.
    // Self-counted (pasted) lines are left out so the rank stays fair.
    async rank(year, additions) {
      const r = await pool.query(
        `select count(*) filter (where coalesce((data->>'verifiedAdditions')::bigint, (data->>'additions')::bigint) > $2)::int as above,
                count(*)::int as total
         from cards where year = $1 and ${visible} and coalesce((data->>'verifiedAdditions')::bigint, (data->>'additions')::bigint) > 0`,
        [year, additions],
      );
      return r.rows[0];
    },
    async getSources(cardId, year) {
      const r = await pool.query('select data from card_sources where card_id = $1 and year = $2', [cardId.toLowerCase(), year]);
      return r.rows.map((x) => x.data);
    },
    async putSource(cardId, year, source) {
      await pool.query(
        `insert into card_sources (card_id, year, key, data) values ($1, $2, $3, $4)
         on conflict (card_id, year, key) do update set data = excluded.data, updated_at = now()`,
        [cardId.toLowerCase(), year, source.key, source],
      );
    },
    async deleteSource(cardId, year, key) {
      await pool.query('delete from card_sources where card_id = $1 and year = $2 and key = $3', [cardId.toLowerCase(), year, key]);
    },
    // Removes the card, its sources and its images, for every year.
    async deleteCard(cardId) {
      const id = cardId.toLowerCase();
      await pool.query('delete from cards where login = $1', [id]);
      await pool.query('delete from card_sources where card_id = $1', [id]);
      await pool.query('delete from card_images where login = $1', [id]);
    },
    async getImage(key) {
      const r = await pool.query('select png from card_images where key = $1', [key]);
      return r.rows[0]?.png || null;
    },
    // Saves the new version and drops older versions of the same card.
    async putImage(key, login, year, png) {
      await pool.query(
        `insert into card_images (key, login, year, png) values ($1, $2, $3, $4) on conflict (key) do nothing`,
        [key, login.toLowerCase(), year, png],
      );
      await pool.query('delete from card_images where login = $1 and year = $2 and key <> $3', [login.toLowerCase(), year, key]);
    },
  };
} else {
  const { fileURLToPath } = await import('node:url');
  const file = fileURLToPath(new URL('../data/cards.json', import.meta.url));
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const sourcesFile = path.join(path.dirname(file), 'sources.json');
  const loadSources = () => {
    try { return JSON.parse(fs.readFileSync(sourcesFile, 'utf8')); } catch { return {}; }
  };
  const imgDir = path.join(path.dirname(file), 'images');
  fs.mkdirSync(imgDir, { recursive: true });
  const load = () => {
    try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return {}; }
  };
  const key = (login, year) => `${login.toLowerCase()}:${year}`;
  const views = new Map();
  const fails = [];
  impl = {
    async get(login, year) { return load()[key(login, year)] || null; },
    async put(card) {
      const all = load();
      all[key(card.login, card.year)] = card;
      fs.writeFileSync(file, JSON.stringify(all, null, 2));
    },
    async stats() {
      const all = Object.values(load()).filter((c) => !c.hidden && c.additions > 0);
      return { users: new Set(all.map((c) => c.login.toLowerCase())).size, lines: all.reduce((s, c) => s + c.additions, 0) };
    },
    async listCards() {
      return Object.values(load()).sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
    },
    async leaderboard(year, limit = 50, checked = false) {
      const v = (c) => (checked ? c.verifiedAdditions ?? c.additions : c.additions);
      return Object.values(load()).filter((c) => c.year === year && !c.hidden && c.listed !== false && v(c) > 0).sort((a, b) => v(b) - v(a)).slice(0, limit);
    },
    async addView(p, ref) {
      const k = `${new Date().toISOString().slice(0, 10)}|${p}|${ref}`;
      views.set(k, (views.get(k) || 0) + 1);
    },
    async viewStats() {
      const sum = (i) => {
        const m = new Map();
        for (const [k, n] of views) { const part = k.split('|')[i]; if (part) m.set(part, (m.get(part) || 0) + n); }
        return [...m].sort((a, b) => b[1] - a[1]);
      };
      return {
        perDay: sum(0).map(([day, n]) => ({ day, n })),
        paths: sum(1).map(([path, n]) => ({ path, n })),
        refs: sum(2).map(([ref, n]) => ({ ref, n })),
      };
    },
    async addFailure(f) { fails.unshift({ ...f, at: new Date().toISOString().slice(0, 19).replace('T', ' ') }); fails.length = Math.min(fails.length, 200); },
    async recentFailures(limit = 50) { return fails.slice(0, limit); },
    async dump() { return { cards: load(), card_sources: loadSources() }; },
    async rank(year, additions) {
      const v = (c) => c.verifiedAdditions ?? c.additions;
      const peers = Object.values(load()).filter((c) => c.year === year && !c.hidden && v(c) > 0);
      return { above: peers.filter((c) => v(c) > additions).length, total: peers.length };
    },
    async getSources(cardId, year) {
      return Object.values(loadSources()[key(cardId, year)] || {});
    },
    async putSource(cardId, year, source) {
      const all = loadSources();
      (all[key(cardId, year)] ||= {})[source.key] = source;
      fs.writeFileSync(sourcesFile, JSON.stringify(all));
    },
    async deleteSource(cardId, year, k) {
      const all = loadSources();
      if (all[key(cardId, year)]) delete all[key(cardId, year)][k];
      fs.writeFileSync(sourcesFile, JSON.stringify(all));
    },
    async deleteCard(cardId) {
      const id = cardId.toLowerCase();
      const cards = load();
      const sources = loadSources();
      for (const k of Object.keys(cards)) if (k.startsWith(`${id}:`)) delete cards[k];
      for (const k of Object.keys(sources)) if (k.startsWith(`${id}:`)) delete sources[k];
      fs.writeFileSync(file, JSON.stringify(cards, null, 2));
      fs.writeFileSync(sourcesFile, JSON.stringify(sources));
      const prefix = encodeURIComponent(`${id}:`);
      for (const f of fs.readdirSync(imgDir)) if (f.startsWith(prefix)) fs.rmSync(path.join(imgDir, f));
    },
    async getImage(key) {
      try { return fs.readFileSync(path.join(imgDir, `${encodeURIComponent(key)}.png`)); } catch { return null; }
    },
    async putImage(key, login, year, png) {
      fs.mkdirSync(imgDir, { recursive: true });
      const prefix = encodeURIComponent(`${login.toLowerCase()}:${year}:`);
      for (const f of fs.readdirSync(imgDir)) if (f.startsWith(prefix)) fs.rmSync(path.join(imgDir, f));
      fs.writeFileSync(path.join(imgDir, `${encodeURIComponent(key)}.png`), png);
    },
  };
}

// "Top 6%" style rank, only once enough people have counted for it to mean something.
export const MIN_RANKED = 50;
export async function topPercent(card) {
  const mine = card.verifiedAdditions ?? card.additions;
  if (!mine) return null;
  const { above, total } = await impl.rank(card.year, mine);
  if (total < MIN_RANKED) return null;
  const pct = Math.max(1, Math.ceil(((above + 1) / total) * 100));
  return pct <= 50 ? pct : null;
}

export const store = impl;
