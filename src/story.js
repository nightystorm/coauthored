// Turns a card's numbers into its "Wrapped" story: a persona plus a few
// facts. Each fact is left out when the card lacks the data (cards counted
// before Dec 2026 have no hours, models or languages until recounted).
import { aiShare, cardTools, toolById } from './tools.js';

const MONTHS = 'January February March April May June July August September October November December'.split(' ');
const SHORT = MONTHS.map((m) => m.slice(0, 3));
const DAYS = 'Monday Tuesday Wednesday Thursday Friday Saturday Sunday'.split(' ');
const fmt = (n) => Math.round(n).toLocaleString('en-US');
const sum = (a) => a.reduce((s, v) => s + v, 0);
const dateText = (iso) => { const [, m, d] = iso.split('-').map(Number); return `${d} ${SHORT[m - 1]}`; };
const hourText = (h) => `${String(h).padStart(2, '0')}:00`;

// AI share of all lines, per month. Months with few lines are skipped.
export function aiCurve(card) {
  if (!card.totalMonths) return null;
  const pts = card.months.map((ai, i) => (card.totalMonths[i] >= 200 ? Math.min(100, Math.round((ai / card.totalMonths[i]) * 100)) : null));
  return pts.filter((v) => v !== null).length >= 3 ? pts : null;
}

// Each persona states the number behind it, so the label is always true.
const pctText = (x) => `${Math.round(x * 100)}%`;
const PERSONAS = {
  owl: ['The Night Owl', (c, x) => `${pctText(x)} of your AI commits landed between 10 pm and 5 am.`],
  bird: ['The Early Bird', (c, x) => `${pctText(x)} of your AI commits landed between 5 and 9 am.`],
  weekend: ['The Weekend Builder', (c, x) => `${pctText(x)} of your AI commits landed on a weekend.`],
  marathon: ['The Marathoner', (c) => `${c.longestStreak} days in a row of shipping with AI.`],
  demolisher: ['The Demolisher', (c) => `You deleted ${Math.round((c.deletions / c.additions) * 10)} lines for every 10 you added.`],
  conductor: ['The Conductor', (c, x) => `AI co-wrote ${x}% of your lines. You set the direction.`],
  sprinter: ['The Sprinter', (c, x) => `One day, ${dateText(c.busiestDay.date)}, brought ${pctText(x)} of your AI lines.`],
  hopper: ['The Tool Hopper', (c, x) => `You shipped with ${x} AI tools this year.`],
  steady: ['The Steady Builder', (c) => `You shipped with AI on ${c.activeDays} ${c.activeDays === 1 ? 'day' : 'days'} this year.`],
};

// Every persona with a one-line meaning and the rule that earns it, for the
// "what does this mean" panel on the card page.
export const PERSONA_GUIDE = [
  ['owl', 'You do your AI coding late at night.', '30% or more of your AI commits land between 10 pm and 5 am'],
  ['bird', 'You ship before the day starts.', '25% or more land between 5 and 9 am'],
  ['weekend', 'Your weekends are for building.', '35% or more land on a Saturday or Sunday'],
  ['marathon', 'You keep going, day after day.', '10 or more days in a row shipping with AI'],
  ['demolisher', 'You clean up as much as you build.', 'you delete 6 or more lines for every 10 you add'],
  ['conductor', 'AI does the typing, you set the direction.', 'AI wrote 90% or more of all your lines'],
  ['sprinter', 'One huge day stands out in your year.', 'a single day brought 15% or more of your AI lines'],
  ['hopper', 'You switch between AI tools.', '3 or more AI tools, each in at least 10% of your AI commits'],
  ['steady', 'You keep shipping, without extremes.', 'when none of the others fit'],
].map(([id, meaning, rule]) => ({ id, name: PERSONAS[id][0], meaning, rule }));

export function persona(card) {
  const scores = []; // [id, strength, value for the text]
  const h = card.hours;
  if (h && sum(h) >= 10) {
    const night = (sum(h.slice(22)) + sum(h.slice(0, 5))) / sum(h);
    const early = sum(h.slice(5, 9)) / sum(h);
    if (night >= 0.3) scores.push(['owl', night / 0.3, night]);
    if (early >= 0.25) scores.push(['bird', early / 0.25, early]);
  }
  const w = card.weekdays;
  if (w && sum(w) >= 10) {
    const weekend = (w[5] + w[6]) / sum(w);
    if (weekend >= 0.35) scores.push(['weekend', weekend / 0.35, weekend]);
  }
  if (card.longestStreak >= 10) scores.push(['marathon', card.longestStreak / 10]);
  if (card.additions > 1000 && card.deletions / card.additions >= 0.6) scores.push(['demolisher', card.deletions / card.additions / 0.6]);
  const share = aiShare(card);
  if (share?.lines && share.pct >= 90) scores.push(['conductor', share.pct / 90, share.pct]);
  if (card.busiestDay && card.additions > 5000) {
    const x = card.busiestDay.additions / card.additions;
    if (x >= 0.15) scores.push(['sprinter', x / 0.15, x]);
  }
  const used = cardTools(card).filter((t) => t.share >= 0.1).length;
  if (used >= 3) scores.push(['hopper', 1.3, used]);
  const [id, , x] = scores.sort((a, b) => b[1] - a[1])[0] || ['steady'];
  const [name, line] = PERSONAS[id];
  return { id, name, line: line(card, x) };
}

// Main tool by month, as runs: "Cursor Jan–May, Claude Jun–Dec".
export function toolTimeline(card) {
  const runs = [];
  (card.toolMonths || []).forEach((id, i) => {
    if (!id) return;
    const last = runs[runs.length - 1];
    if (last && last.id === id) last.to = i;
    else runs.push({ id, from: i, to: i });
  });
  if (new Set(runs.map((r) => r.id)).size < 2) return null;
  return runs.map((r) => ({ name: toolById[r.id]?.name || r.id, when: r.from === r.to ? SHORT[r.from] : `${SHORT[r.from]}–${SHORT[r.to]}` }));
}

export function story(card) {
  if (!card.commits) return null;
  const facts = [];
  const curve = aiCurve(card);
  if (curve) {
    const pts = curve.map((v, i) => [v, i]).filter(([v]) => v !== null);
    const [a, ai] = pts[0];
    const [b, bi] = pts[pts.length - 1];
    facts.push({
      id: 'curve', value: `${a}% to ${b}%`, label: Math.abs(b - a) < 10
        ? `AI's share of your code stayed around ${Math.round((a + b) / 2)}% from ${MONTHS[ai]} to ${MONTHS[bi]}`
        : `AI's share of your code, ${MONTHS[ai]} to ${MONTHS[bi]}`,
    });
  }
  if (card.hours && sum(card.hours) >= 5) {
    const peak = card.hours.indexOf(Math.max(...card.hours));
    facts.push({ id: 'hour', value: hourText(peak), label: 'your favourite hour to ship with AI' });
  }
  if (card.weekdays && sum(card.weekdays) >= 5) {
    const d = card.weekdays.indexOf(Math.max(...card.weekdays));
    facts.push({ id: 'day', value: DAYS[d], label: 'your busiest day of the week' });
  }
  if (card.models?.length) {
    const tagged = sum(card.models.map((m) => m.commits));
    const top = card.models[0];
    facts.push({ id: 'model', value: top.name, label: `your top model, named in ${fmt(top.commits)} ${top.commits === 1 ? 'commit' : 'commits'}${card.models.length > 1 ? ` (${Math.round((top.commits / tagged) * 100)}% of those naming one)` : ''}` });
  }
  if (card.langs?.length) {
    const total = sum(card.langs.map((l) => l.lines));
    facts.push({ id: 'langs', value: card.langs.slice(0, 3).map((l) => l.name).join(', '), label: `top languages (${card.langs.slice(0, 3).map((l) => `${Math.max(1, Math.round((l.lines / total) * 100))}%`).join(', ')} of AI lines)` });
  }
  const timeline = toolTimeline(card);
  if (timeline) facts.push({ id: 'timeline', value: timeline.map((r) => r.name).join(', then '), label: timeline.map((r) => `${r.name} ${r.when}`).join(', ') });
  if (card.biggestCommit) facts.push({ id: 'biggest', value: `+${fmt(card.biggestCommit.additions)}`, label: `lines in your biggest AI commit, on ${dateText(card.biggestCommit.date)}${card.biggestCommit.repo ? ` in ${card.biggestCommit.repo}` : ''}` });
  return { persona: persona(card), facts, curve, hours: card.hours && sum(card.hours) >= 5 ? card.hours : null };
}
