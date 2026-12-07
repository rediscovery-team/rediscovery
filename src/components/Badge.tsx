import { TIER, type Achievement } from '../achievements';

/** 原創成就徽章：六角形外框＋等級色＋中央的字 */
export default function Badge({ a, locked, size = 64 }: { a: Achievement; locked?: boolean; size?: number }) {
  const t = TIER[a.tier];
  const c = locked ? '#334155' : t.color;
  const id = `g-${a.id}-${locked ? 'l' : 'u'}`;
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true" className={locked ? 'badge locked' : 'badge'}>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={c} stopOpacity={locked ? 0.25 : 0.55} />
          <stop offset="1" stopColor="#030712" stopOpacity="0.95" />
        </linearGradient>
      </defs>
      <polygon points="50,4 91,27 91,73 50,96 9,73 9,27" fill={`url(#${id})`} stroke={c} strokeWidth="3" />
      <polygon points="50,14 82,32 82,68 50,86 18,68 18,32" fill="none" stroke={c} strokeOpacity="0.45" strokeWidth="1.5" />
      {a.tier >= 3 && !locked && (
        <g stroke={c} strokeWidth="2" strokeLinecap="round">
          <line x1="50" y1="0" x2="50" y2="8" />
          <line x1="8" y1="50" x2="2" y2="50" />
          <line x1="92" y1="50" x2="98" y2="50" />
        </g>
      )}
      <text
        x="50"
        y="52"
        textAnchor="middle"
        dominantBaseline="central"
        fontSize={a.glyph.length > 1 ? 28 : 38}
        fontWeight="900"
        fill={locked ? '#475569' : '#f8fafc'}
        style={{ fontFamily: "'Noto Sans TC', 'Orbitron', sans-serif" }}
      >
        {locked ? '?' : a.glyph}
      </text>
    </svg>
  );
}
