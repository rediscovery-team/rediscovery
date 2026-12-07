import { ATTR_LABEL, DIFFICULTY_LABEL, completionRatio, weekKey, type DayEntry, type Quest } from '../game';
import { fmt } from '../data';

interface Props {
  quest: Quest;
  entry?: DayEntry;
  date: string;
  locked: boolean;
  onCheck: () => void;
  onPartial: () => void;
  onSkip: () => void;
  onUndo: () => void;
  onEdit: () => void;
}

export default function QuestCard({ quest, entry, date, locked, onCheck, onPartial, onSkip, onUndo, onEdit }: Props) {
  const status = entry?.status ?? 'pending';
  const ratio = completionRatio(quest, entry);
  const attr = ATTR_LABEL[quest.attr];
  const weekCount = quest.weekKey === weekKey(date) ? quest.weekCount : 0;
  const progress = entry?.progress ?? 0;

  return (
    <article className="quest" data-glyph={attr.short} style={{ opacity: status === 'skipped' ? 0.55 : 1 }}>
      <span className="accent" style={{ background: attr.color, boxShadow: `0 0 10px ${attr.color}` }} />
      <div className="row" style={{ alignItems: 'flex-start' }}>
        <div className="grow">
          <div className="quest-title">
            {quest.title}
            {quest.target ? <span className="num" style={{ fontSize: 15, marginLeft: 8, color: 'var(--accent-2)' }}>{fmt(quest.target)} {quest.unit}</span> : null}
          </div>
          {quest.note ? <div className="small muted" style={{ marginTop: 2 }}>{quest.note}</div> : null}
          <div className="quest-meta">
            <span style={{ color: attr.color }}>{attr.full}</span>
            <span>⟳ {quest.freqPerWeek === 7 ? '每天' : `${quest.freqPerWeek}x/週`}・本週 {weekCount}/{quest.freqPerWeek}</span>
            <span>{DIFFICULTY_LABEL[quest.difficulty]}</span>
            {quest.streak > 0 && <span style={{ color: '#fdba74' }}>🔥 {quest.streak}</span>}
            {quest.target ? <span className="num">{fmt(progress)} / {fmt(quest.target)} {quest.unit}</span> : null}
            {status === 'partial' && !quest.target && <span>部分完成</span>}
          </div>
        </div>
        <button
          className={`check ${status === 'done' ? 'done' : ''}`}
          onClick={status === 'pending' ? onCheck : onUndo}
          disabled={locked}
          aria-label={status === 'pending' ? `完成 ${quest.title}` : `復原 ${quest.title}`}
        >
          {status === 'done' ? '✓' : status === 'skipped' ? '—' : status === 'partial' ? '½' : quest.target ? '+' : '✓'}
        </button>
      </div>

      {quest.target ? <div className="quest-progress"><i style={{ width: `${ratio * 100}%` }} /></div> : null}

      {!locked && (
        <div className="quest-actions">
          {status === 'pending' ? (
            <>
              {!quest.target && <button className="btn ghost sm" onClick={onPartial}>部分完成</button>}
              <button className="btn ghost sm" onClick={onSkip}>跳過</button>
            </>
          ) : (
            <button className="btn ghost sm" onClick={onUndo}>復原</button>
          )}
          <span className="grow" />
          <button className="btn ghost sm" onClick={onEdit} aria-label={`編輯 ${quest.title}`}>編輯</button>
        </div>
      )}
    </article>
  );
}
