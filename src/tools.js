// AI coding tools we recognise in "Co-authored-by:" lines.
// Patterns are tested against "Name <email>" with any "(model)" part removed,
// so "Kiro (Claude Opus 5.5)" counts as Kiro and "opencode (glm-5)" as opencode.
// Formats checked against real public commits in Oct 2026. Names that are
// also human first names (Devin, Kimi, Junie, Jules) match on email only.
export const TOOLS = [
  { id: 'claude', name: 'Claude', color: '#e0a35c', match: /^claude\b|@anthropic\.com/i },
  { id: 'cursor', name: 'Cursor', color: '#7aa2f7', match: /^cursor\b|@cursor\.(com|sh)/i },
  { id: 'copilot', name: 'GitHub Copilot', color: '#b48ead', match: /^copilot\b|\+copilot@users\.noreply/i },
  { id: 'codex', name: 'OpenAI Codex', color: '#c0caf5', match: /^codex\b|@openai\.com/i },
  { id: 'gemini', name: 'Gemini', color: '#4fc1c9', match: /^gemini\b|gemini-code-assist/i },
  { id: 'jules', name: 'Jules', color: '#9ccfd8', match: /google-labs-jules/i },
  { id: 'kimi', name: 'Kimi', color: '#f6c177', match: /@moonshot\.(ai|cn)|moonshot-agent/i },
  { id: 'qwen', name: 'Qwen', color: '#c4a7e7', match: /^qwen\b|@alibaba|@qwen/i },
  { id: 'deepseek', name: 'DeepSeek', color: '#6e9fff', match: /^deepseek\b|@deepseek\.com/i },
  { id: 'glm', name: 'GLM', color: '#eb6f92', match: /^glm\b|@z\.ai|zai-org@/i },
  { id: 'grok', name: 'Grok', color: '#d7d7cf', match: /^grok\b|@x\.ai|grok-by-xai/i },
  { id: 'aider', name: 'Aider', color: '#a3be8c', match: /^aider\b|@aider\.chat/i },
  { id: 'amp', name: 'Amp', color: '#ff9e64', match: /^amp\s*(<|$)|@ampcode\.com>/i },
  { id: 'opencode', name: 'opencode', color: '#89ddff', match: /^opencode\b|@opencode\.ai/i },
  { id: 'devin', name: 'Devin', color: '#73daca', match: /devin-ai-integration|@cognition\.ai/i },
  { id: 'windsurf', name: 'Windsurf', color: '#2ac3de', match: /^windsurf\b|@windsurf\.com|@codeium\.com/i },
  { id: 'droid', name: 'Factory Droid', color: '#e0af68', match: /factory-droid|@factory\.ai/i },
  { id: 'junie', name: 'Junie', color: '#ff7a93', match: /junie@jetbrains\.com|junie@air\.dev/i },
  { id: 'cline', name: 'Cline', color: '#bb9af7', match: /^cline\b|@cline\.bot/i },
  { id: 'kiro', name: 'Kiro', color: '#9d7cd8', match: /kiro-agent|@kiro\.dev/i },
  { id: 'augment', name: 'Augment', color: '#7dcfff', match: /@augmentcode\.com/i },
  { id: 'zed', name: 'Zed Agent', color: '#a9b1d6', match: /agent@zed\.dev/i },
  { id: 'kilo', name: 'Kilo Code', color: '#e6e36b', match: /kiloconnect\[bot\]|^kilo\s*code\b|@kilocode\.ai/i },
];

const TRAILER = /^co-authored-by:\s*(.+)$/gim;

// Returns the tools credited in a commit message (each at most once).
export function toolsInMessage(message) {
  const found = new Set();
  for (const [, who] of message.matchAll(TRAILER)) {
    const clean = who.replace(/\s*\([^)]*\)/g, '').trim();
    const tool = TOOLS.find((t) => t.match.test(clean));
    if (tool) found.add(tool.id);
  }
  return [...found];
}

// Model named in a co-author line, e.g. "Claude Opus 4.5 <noreply@anthropic.com>",
// "Kiro (Claude Opus 5.5)" or "aider (openai/gpt-4o)". Only for recognised
// tools, and only text that looks like a model name (never free text).
const MODEL_WORD = /\b(opus|sonnet|haiku|claude|gpt|o\d|gemini|glm|kimi|k2|qwen|deepseek|grok|composer|codex|mistral|codestral|devstral|llama|minimax|swe)\b/i;
export const MODEL_RE = /^[\w .\-:]{2,40}$/;
export function modelsInMessage(message) {
  const out = new Map();
  for (const [, who] of message.matchAll(TRAILER)) {
    const clean = who.replace(/\s*\([^)]*\)/g, '').trim();
    if (!TOOLS.some((t) => t.match.test(clean))) continue;
    const name = who.replace(/<[^>]*>/g, '').trim();
    const paren = name.match(/\(([^)]+)\)/)?.[1];
    let m = (paren || name.replace(/\s*\([^)]*\)/g, '')).trim();
    m = m.split('/').pop().trim(); // "openai/gpt-4o" -> "gpt-4o"
    if (!/\d/.test(m) || !MODEL_WORD.test(m.replace(/[-_]/g, ' ')) || !MODEL_RE.test(m)) continue;
    out.set(m.toLowerCase(), m);
  }
  return [...out.values()].slice(0, 3);
}

// Local hour (0-23) of an ISO date that keeps its own time zone offset.
export function hourOf(isoDate) {
  const h = Number(String(isoDate).slice(11, 13));
  return Number.isInteger(h) && h >= 0 && h < 24 && /T\d\d/.test(String(isoDate)) ? h : null;
}

export const toolById = Object.fromEntries(TOOLS.map((t) => [t.id, t]));

// Co-author lines that look like an AI tool or bot but match nothing above.
// Only bot-style identities are kept (a [bot] account, a no-reply address on
// a company domain, or an "agent"/"AI" name), never ordinary people.
const BOTLIKE = /\[bot\]|noreply@|no-reply@|\bagent\b|\bai\b|assistant|@local>?$/i;
const HUMAN_NOREPLY = /^[^<]*<\d+\+[^@[\]]+@users\.noreply\.github\.com>$/i;
const IGNORE = /dependabot|github-actions|renovate|pre-commit-ci|codecov|snyk|imgbot|allcontributors/i;

export function unknownAiTags(message) {
  const out = [];
  for (const [, who] of message.matchAll(TRAILER)) {
    const clean = who.replace(/\s*\([^)]*\)/g, '').trim();
    if (TOOLS.some((t) => t.match.test(clean))) continue;
    if (!BOTLIKE.test(clean) || HUMAN_NOREPLY.test(clean) || IGNORE.test(clean)) continue;
    out.push(clean.slice(0, 120));
  }
  return out;
}

// Tool split for a saved card. Cards saved before multi-tool support were Claude only.
export function cardTools(card) {
  const list = card.tools?.length ? card.tools : [{ id: 'claude', name: 'Claude', commits: card.commits, additions: card.additions }];
  const total = list.reduce((s, t) => s + t.additions, 0) || 1;
  return list.map((t) => ({ ...t, color: toolById[t.id]?.color || '#8f958a', share: t.additions / total }));
}

// "Claude" when one tool did it all, otherwise "AI".
export function headlineTool(card) {
  const list = cardTools(card);
  return list.length === 1 ? list[0].name : 'AI';
}

// Short split for share text, e.g. "Claude 92%, Cursor 8%".
export function splitText(card, max = 3) {
  const list = cardTools(card);
  if (list.length < 2) return '';
  return list.slice(0, max).map((t) => `${t.name} ${Math.max(1, Math.round(t.share * 100))}%`).join(', ');
}

// AI's share of the year: of all lines added when we know them (cards
// counted since Dec 2026), otherwise of commits.
export function aiShare(card) {
  const pct = (a, b) => (a ? Math.min(100, Math.max(1, Math.round((a / b) * 100))) : 0);
  if (card.totalAdditions) return { pct: pct(card.additions, card.totalAdditions), lines: true, total: card.totalAdditions };
  if (card.totalCommits) return { pct: pct(card.commits, card.totalCommits), lines: false, total: card.totalCommits };
  return null;
}

// 8,412 / 612k / 1.2M
export function shortNum(n) {
  if (n < 10000) return n.toLocaleString('en-US');
  if (n < 999500) return `${Math.round(n / 1000)}k`;
  return `${(n / 1e6).toFixed(1).replace(/\.0$/, '')}M`;
}

// "23% of my 612k lines" / "88% of my commits"
export function shareText(card) {
  const s = aiShare(card);
  if (!s) return '';
  return s.lines ? `${s.pct}% of my ${shortNum(s.total)} lines` : `${s.pct}% of my commits`;
}
