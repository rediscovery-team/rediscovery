// 重新計算 docs/WBS.md 最上方的「進度總覽」：npm run wbs
import fs from 'node:fs';

const file = new URL('../docs/WBS.md', import.meta.url);
let s = fs.readFileSync(file, 'utf8');
const order = ['✅', '🔵', '⬜', '⏸'];
const count = {};
for (const m of s.matchAll(/^\| \d+\.\d+ \|[^|]*\|[^|]*\| (MVP|V1\.1|V2) \| P\d \| (\S+) /gm)) {
  count[m[1]] ??= Object.fromEntries(order.map((o) => [o, 0]));
  count[m[1]][m[2]]++;
}
const total = Object.fromEntries(order.map((o) => [o, 0]));
const rows = ['MVP', 'V1.1', 'V2'].map((v) => {
  const c = count[v];
  const n = order.reduce((a, o) => a + c[o], 0);
  order.forEach((o) => (total[o] += c[o]));
  return `| ${v} | ${n} | ${order.map((o) => c[o]).join(' | ')} |`;
});
const n = order.reduce((a, o) => a + total[o], 0);
rows.push(`| **合計** | **${n}** | ${order.map((o) => `**${total[o]}**`).join(' | ')} |`);
s = s.replace(/(\| --- \| --- \| --- \| --- \| --- \| --- \|\n)(?:\|.*\|\n){4}/, (_, h) => h + rows.join('\n') + '\n');
fs.writeFileSync(file, s);
console.log(rows.join('\n'));
