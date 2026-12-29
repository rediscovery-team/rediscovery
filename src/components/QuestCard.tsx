import { ATTR_LABEL, DIFFICULTY_LABEL, completionRatio, liveQuestState, type DayEntry, type Quest } from '../game';
import { fmt } from '../data';
import { useRef, useState, type TouchEvent } from 'react';
import QuestArt from './QuestArt';
import Haptic from './Haptic';
import { CHALLENGE_TITLE, RELAX_TITLE, isElder, openRelaxVideos } from '../elder';

const OPEN = -150; // 左滑後停住的位置（露出「部分完成／跳過」）
const DONE = 90; // 右滑超過這個距離就完成

/** 手指按的位置（滑動完成時沒有） */
export type Tap = { clientX: number; clientY: number };

interface Props {
  quest: Quest;
  entry?: DayEntry;
  date: string;
  isToday: boolean;
  locked: boolean;
  saving: boolean; // 正在存，先不能再按
  pop?: boolean; // 剛打勾成功，勾勾彈一下
  onCheck: (tap?: Tap) => void;
  onPartial: (tap?: Tap) => void;
  onSkip: (tap?: Tap) => void;
  onUndo: (tap?: Tap) => void;
  onEdit: () => void;
}

export default function QuestCard({ quest, entry, date, isToday, locked, saving, pop, onCheck, onPartial, onSkip, onUndo, onEdit }: Props) {
  const ratio = completionRatio(quest, entry);
  const status = ratio >= 1 ? 'done' : entry?.status ?? 'pending';
  const attr = ATTR_LABEL[quest.attr];
  // 本週次數、連續次數是「現在」的，看以前的日子時不顯示
  const live = isToday ? liveQuestState(quest, date, ratio >= 1) : null;
  const progress = entry?.progress ?? 0;
  const elder = isElder();
  const L = {
    partial: elder ? '做了一點' : '部分完成',
    skip: progress > 0 ? '今天就到這裡' : elder ? '今天休息' : '跳過',
    undo: elder ? '按錯了，改回還沒做' : '復原', edit: elder ? '修改' : '編輯',
  };

  // 打勾、取消的聲音在 Home 的 mark() 播（真的有記到才響）；數量型只是打開視窗，用一般的按鍵聲
  const checkSfx = status === 'pending' && quest.target ? 'tap' : 'none';

  // 長輩版：不常用的按鈕（做了一點、今天休息、修改）收在「更多」裡，卡片只留打勾
  const [more, setMore] = useState(false);

  // 滑動：左滑露出「部分完成／跳過」，右滑直接完成
  const [dx, setDxState] = useState(0);
  const dxRef = useRef(0);
  const setDx = (v: number) => { dxRef.current = v; setDxState(v); };
  const [dragging, setDragging] = useState(false);
  const start = useRef<{ x: number; y: number; base: number; lock: 'x' | 'y' | null } | null>(null);
  const canSwipe = !locked && !saving && status === 'pending';

  function onTouchStart(e: TouchEvent) {
    if (!canSwipe) return;
    const t = e.touches[0];
    start.current = { x: t.clientX, y: t.clientY, base: dxRef.current, lock: null };
  }
  function onTouchMove(e: TouchEvent) {
    const st = start.current;
    if (!st) return;
    const t = e.touches[0];
    const mx = t.clientX - st.x;
    const my = t.clientY - st.y;
    if (!st.lock) {
      if (Math.abs(mx) < 8 && Math.abs(my) < 8) return;
      st.lock = Math.abs(mx) > Math.abs(my) ? 'x' : 'y';
    }
    if (st.lock !== 'x') return;
    setDragging(true);
    setDx(Math.max(-180, Math.min(140, st.base + mx)));
  }
  function onTouchEnd() {
    const st = start.current;
    start.current = null;
    setDragging(false);
    if (!st || st.lock !== 'x') return;
    const dx = dxRef.current;
    if (dx > DONE) {
      setDx(0);
      onCheck();
    } else if (dx < OPEN / 2) setDx(OPEN);
    else setDx(0);
  }
  const close = (fn: (tap?: Tap) => void) => (tap: Tap) => { setDx(0); fn(tap); };

  return (
    <div className="swipe-wrap">
      {canSwipe && (
        <div className="swipe-under" aria-hidden={dx === 0}>
          <span className="swipe-done" style={{ opacity: dx > 0 ? Math.min(1, dx / DONE) : 0 }}>✓ 完成</span>
          <span className="grow" />
          {!quest.target && <button className="swipe-btn partial" tabIndex={dx < 0 ? 0 : -1} data-sfx="none" onClick={close(onPartial)}>{L.partial}</button>}
          <button className="swipe-btn skip" tabIndex={dx < 0 ? 0 : -1} data-sfx="none" onClick={close(onSkip)}>{L.skip}</button>
        </div>
      )}
    <article
      className="quest"
      data-glyph={attr.short}
      style={{ opacity: status === 'skipped' ? (elder ? 0.8 : 0.55) : 1, transform: dx ? `translateX(${dx}px)` : undefined, transition: dragging ? 'none' : 'transform 0.2s ease' }}
      onTouchStart={onTouchStart}
      onTouchMove={onTouchMove}
      onTouchEnd={onTouchEnd}
      onClick={() => dx !== 0 && setDx(0)}
    >
      <span className="accent" style={{ background: attr.color, boxShadow: `0 0 10px ${attr.color}` }} />
      <div className="row" style={{ alignItems: 'flex-start' }}>
        <QuestArt title={quest.title} attr={quest.attr} color={attr.color} />
        <div className="grow">
          <div className="quest-title">
            {quest.title}
            {quest.target ? <span className="num" style={{ fontSize: 15, marginLeft: 8, color: 'var(--accent-2)' }}>{fmt(quest.target)} {quest.unit}</span> : null}
          </div>
          {quest.note ? <div className="small muted" style={{ marginTop: 2 }}>{quest.note}</div> : null}
          {quest.title === RELAX_TITLE && (
            <button
              type="button" className="relax-link"
              onClick={(e) => { e.stopPropagation(); openRelaxVideos(); }}
              onTouchStart={(e) => e.stopPropagation()}
            >
              ▶ 相關影片可參考這裡
            </button>
          )}
          {quest.title === CHALLENGE_TITLE && (
            <button
              type="button" className="relax-link"
              onClick={(e) => { e.stopPropagation(); openRelaxVideos('challenge'); }}
              onTouchStart={(e) => e.stopPropagation()}
            >
              ▶ 看本週挑戰影片
            </button>
          )}
          <div className="quest-meta">
            {elder ? (
              <>
                {quest.freqPerWeek < 7 && <span>一週 {quest.freqPerWeek} 次{live && `，這週做了 ${live.weekCount} 次`}</span>}
                {quest.target && progress > 0 ? <span>目前 {fmt(progress)} {quest.unit}</span> : null}
              </>
            ) : (
              <>
                <span style={{ color: attr.color }}>{attr.full}</span>
                <span>⟳ {quest.freqPerWeek === 7 ? '每天' : `${quest.freqPerWeek}x/週`}{live && `・本週 ${live.weekCount}/${quest.freqPerWeek}`}</span>
                <span>{DIFFICULTY_LABEL[quest.difficulty]}</span>
                {live && live.streak > 0 && <span style={{ color: 'var(--hot, #fdba74)' }}>🔥 {live.streak}</span>}
                {quest.target ? <span className="num">{fmt(progress)} / {fmt(quest.target)} {quest.unit}</span> : null}
              </>
            )}
            {status === 'partial' && !quest.target && <span>{L.partial}</span>}
          </div>
        </div>
        <Haptic onTap={status === 'pending' ? onCheck : onUndo} disabled={locked || saving} sfx={checkSfx}>
        <button
          className={`check ${status === 'done' ? 'done' : ''} ${pop && status === 'done' ? 'pop' : ''}`}
          data-sfx={checkSfx}
          onClick={status === 'pending' ? onCheck : onUndo}
          disabled={locked || saving}
          aria-busy={saving}
          aria-label={status === 'pending' ? `完成 ${quest.title}` : elder ? `${quest.title} 改回還沒做` : `復原 ${quest.title}`}
        >
          {saving ? '…' : status === 'done' ? '✓' : status === 'skipped' ? '—' : status === 'partial' ? '½' : quest.target ? '+' : '✓'}
        </button>
        </Haptic>
      </div>

      {quest.target && (!elder || progress > 0) ? <div className="quest-progress"><i style={{ width: `${ratio * 100}%` }} /></div> : null}

      {!locked && elder && !more && (
        <button className="more-btn" onClick={() => setMore(true)} aria-expanded={false} aria-label={`${quest.title} 更多選項`}>更多 ▾</button>
      )}
      {!locked && (!elder || more) && (
        <div className="quest-actions">
          {status === 'pending' ? (
            <>
              {!quest.target && <button className="btn ghost sm" disabled={saving} data-sfx="none" onClick={onPartial}>{L.partial}</button>}
              <button className="btn ghost sm" disabled={saving} data-sfx="none" onClick={onSkip}>{L.skip}</button>
            </>
          ) : (
            <button className="btn ghost sm" disabled={saving} data-sfx="none" onClick={onUndo}>{L.undo}</button>
          )}
          <span className="grow" />
          {!quest.fixed && <button className="btn ghost sm" onClick={onEdit} aria-label={`${L.edit} ${quest.title}`}>{L.edit}</button>}
          {elder && <button className="btn ghost sm" onClick={() => setMore(false)}>收起 ▴</button>}
        </div>
      )}
    </article>
    </div>
  );
}
