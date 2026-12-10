// Programming language of a file, from its name. Data and docs (JSON, YAML,
// Markdown, lock files) are left out, so "top languages" means code.
// Runs in the browser too (served as /js/langs.js) for pasted git logs.
const EXT = {
  ts: 'TypeScript', tsx: 'TypeScript', mts: 'TypeScript', cts: 'TypeScript',
  js: 'JavaScript', jsx: 'JavaScript', mjs: 'JavaScript', cjs: 'JavaScript',
  py: 'Python', pyi: 'Python', rb: 'Ruby', go: 'Go', rs: 'Rust', java: 'Java',
  kt: 'Kotlin', kts: 'Kotlin', swift: 'Swift', m: 'Objective-C', mm: 'Objective-C',
  c: 'C', h: 'C', cc: 'C++', cpp: 'C++', cxx: 'C++', hpp: 'C++', hh: 'C++',
  cs: 'C#', php: 'PHP', scala: 'Scala', dart: 'Dart', lua: 'Lua', r: 'R', jl: 'Julia',
  ex: 'Elixir', exs: 'Elixir', erl: 'Erlang', hs: 'Haskell', clj: 'Clojure', cljs: 'Clojure',
  ml: 'OCaml', fs: 'F#', zig: 'Zig', nim: 'Nim', sol: 'Solidity', gd: 'GDScript',
  vue: 'Vue', svelte: 'Svelte', astro: 'Astro', html: 'HTML', htm: 'HTML',
  css: 'CSS', scss: 'CSS', sass: 'CSS', less: 'CSS', sql: 'SQL',
  sh: 'Shell', bash: 'Shell', zsh: 'Shell', fish: 'Shell', ps1: 'PowerShell', psm1: 'PowerShell',
  tf: 'Terraform', hcl: 'Terraform', pl: 'Perl', groovy: 'Groovy', vb: 'Visual Basic',
  asm: 'Assembly', s: 'Assembly', cu: 'CUDA', proto: 'Protobuf', graphql: 'GraphQL', gql: 'GraphQL',
  elm: 'Elm', purs: 'PureScript', re: 'Reason', v: 'V', odin: 'Odin', mojo: 'Mojo', gleam: 'Gleam',
};
export const LANGS = new Set(Object.values(EXT));
const SKIP = /(^|\/)(node_modules|vendor|dist|build|\.next|target)\/|\.min\.[a-z]+$|\.d\.ts$|\.(pb|generated|g)\.[a-z]+$/i;

export function langOf(path) {
  // numstat shows renames as "a => b" or "src/{a => b}.js".
  const p = String(path).replace(/\{[^}]*=> ([^}]*)\}/, '$1').replace(/^.* => /, '').replace(/\/\//g, '/');
  if (SKIP.test(p)) return null;
  const file = p.split('/').pop().toLowerCase();
  if (!file.includes('.')) return null;
  return EXT[file.split('.').pop()] || null;
}

// Adds a file's lines to a { language: lines } tally.
export function addLang(tally, path, lines) {
  const lang = lines > 0 && langOf(path);
  if (lang) tally[lang] = (tally[lang] || 0) + lines;
}

// Server side: keep only known languages and sane numbers.
export function cleanLangs(obj) {
  if (!obj || typeof obj !== 'object') return null;
  const out = {};
  for (const [k, v] of Object.entries(obj).slice(0, 30)) {
    if (LANGS.has(k) && Number(v) > 0) out[k] = Math.min(Math.round(Number(v)), 10_000_000);
  }
  return Object.keys(out).length ? out : null;
}
