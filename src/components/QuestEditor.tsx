import { isElder, ELDER_TEMPLATES } from '../elder';
import { useState } from 'react';
import { ATTRS, ATTR_LABEL, DIFFICULTY_LABEL, type Attr, type Difficulty, type Quest } from '../game';
import { QUEST_TEMPLATES, type QuestTemplate } from '../data';
import { reservedTitle } from '../moves';
import { friendlyError } from '../net';
import { Modal } from './ui';

type Draft = Omit<QuestTemplate, 'key'>;

interface Props {
  quest?: Quest; // 沒有就是新增
  others: string[]; // 清單裡其他活動的名稱：不能重複（同一個活動兩張卡會加兩次分）
  onClose: () => void;
  onSave: (d: Draft) => Promise<void>;
  onArchive?: () => Promise<void>;
}

const blank: Draft = { title: '', note: '', attr: 'dis', difficulty: 'easy', freqPerWeek: 7, target: null, unit: '' };

export default function QuestEditor({ quest, others, onClose, onSave, onArchive }: Props) {
  const [d, setD] = useState<Draft>(
    quest
      ? { title: quest.title, note: quest.note ?? '', attr: quest.attr, difficulty: quest.difficulty, freqPerWeek: quest.freqPerWeek, target: quest.target, unit: quest.unit }
      : blank,
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((x) => ({ ...x, [k]: v }));

  const elder = isElder();
  const templates = (elder ? ELDER_TEMPLATES : QUEST_TEMPLATES).filter((t) => !t.fixed && !others.includes(t.title));

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setError('');
    try {
      await fn();
      onClose();
    } catch (e) {
      setError(friendlyError(e));
      setBusy(false);
    }
  }

  function save() {
    const title = d.title.trim().slice(0, 60);
    if (!title) return setError(elder ? '請輸入活動名稱' : '請輸入任務名稱');
    if (!quest?.fixed && reservedTitle(title)) return setError('名稱裡不能有「運動」「伸展」「放鬆」「挑戰」。這幾項是每天固定的活動，清單裡已經有了。可以改成「散步」「健康操」這樣的名稱。');
    if (others.includes(title)) return setError(`清單裡已經有「${title}」了`);
    if (d.target !== null && !(d.target > 0)) return setError('目標數量要大於 0');
    run(() => onSave({ ...d, title, unit: d.unit.trim().slice(0, 8) }));
  }

  return (
    <Modal onClose={onClose} title={isElder() ? (quest ? '修改活動' : '新增活動') : quest ? '編輯任務' : '新增任務'}>
      <div className="stack">
        {!quest && templates.length > 0 && (
          <div className="field">
            <label>{isElder() ? '從常見活動挑一個' : '從模板開始'}</label>
            <select
              className="input" defaultValue=""
              onChange={(e) => {
                const t = templates.find((x) => x.key === e.target.value);
                if (t) setD({ title: t.title, note: t.note ?? '', attr: t.attr, difficulty: t.difficulty, freqPerWeek: t.freqPerWeek, target: t.target, unit: t.unit });
              }}
            >
              <option value="">— 自訂 —</option>
              {templates.map((t) => <option key={t.key} value={t.key}>{t.title}</option>)}
            </select>
          </div>
        )}
        <div className="field">
          <label htmlFor="qt">{isElder() ? '活動名稱' : '任務名稱'}</label>
          <input id="qt" className="input" maxLength={60} value={d.title} onChange={(e) => set('title', e.target.value)} placeholder={isElder() ? '例如：散步' : '例如：跑步'} />
        </div>
        <div className="field">
          <label htmlFor="qn">備註（選填）</label>
          <input id="qn" className="input" maxLength={60} value={d.note ?? ''} onChange={(e) => set('note', e.target.value)} />
        </div>
        <div className="field">
          <label>{elder ? '對哪方面有幫助' : '提升屬性'}</label>
          <div className="seg">
            {ATTRS.map((a: Attr) => (
              <button key={a} type="button" className={d.attr === a ? 'on' : ''} onClick={() => set('attr', a)}>
                {ATTR_LABEL[a].full}
              </button>
            ))}
          </div>
        </div>
        <div className="field">
          <label>{isElder() ? '難度（越難活力值越多）' : '難度（影響 XP）'}</label>
          <div className="seg">
            {(Object.keys(DIFFICULTY_LABEL) as Difficulty[]).map((k) => (
              <button key={k} type="button" className={d.difficulty === k ? 'on' : ''} onClick={() => set('difficulty', k)}>
                {DIFFICULTY_LABEL[k]}
              </button>
            ))}
          </div>
        </div>
        <div className="field">
          <label>每週目標次數：{d.freqPerWeek === 7 ? '每天' : `${d.freqPerWeek} 次`}</label>
          <input type="range" min={1} max={7} value={d.freqPerWeek} onChange={(e) => set('freqPerWeek', Number(e.target.value))} />
        </div>
        <div className="field">
          <label>數量目標（選填，例如 {elder ? '15 分鐘' : '3 公里'}）</label>
          <div className="row">
            <input
              className="input" type="number" inputMode="decimal" min={0} step="any" placeholder="數量"
              value={d.target ?? ''} onChange={(e) => set('target', e.target.value === '' ? null : Number(e.target.value))}
            />
            <input className="input" maxLength={8} placeholder="單位" value={d.unit} onChange={(e) => set('unit', e.target.value)} style={{ maxWidth: 110 }} />
          </div>
        </div>
        {error && <div className="error">{error}</div>}
        <button className="btn primary block" disabled={busy} onClick={save}>儲存</button>
        {quest && onArchive && (
          <button
            className="btn danger block" disabled={busy}
            onClick={() => {
              if (confirm(`要移除「${quest.title}」嗎？以前的紀錄和拿到的活力值都會留著。`)) run(onArchive);
            }}
          >
            {elder ? '移除活動' : '移除任務'}
          </button>
        )}
      </div>
    </Modal>
  );
}
