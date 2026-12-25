import { isElder, ELDER_TEMPLATES } from '../elder';
import { useState } from 'react';
import { ATTRS, ATTR_LABEL, DIFFICULTY_LABEL, type Attr, type Difficulty, type Quest } from '../game';
import { QUEST_TEMPLATES, type QuestTemplate } from '../data';
import { reservedTitle } from '../moves';
import { Modal } from './ui';

type Draft = Omit<QuestTemplate, 'key'>;

interface Props {
  quest?: Quest; // 沒有就是新增
  onClose: () => void;
  onSave: (d: Draft) => Promise<void>;
  onArchive?: () => Promise<void>;
}

const blank: Draft = { title: '', note: '', attr: 'dis', difficulty: 'easy', freqPerWeek: 7, target: null, unit: '' };

export default function QuestEditor({ quest, onClose, onSave, onArchive }: Props) {
  const [d, setD] = useState<Draft>(
    quest
      ? { title: quest.title, note: quest.note ?? '', attr: quest.attr, difficulty: quest.difficulty, freqPerWeek: quest.freqPerWeek, target: quest.target, unit: quest.unit }
      : blank,
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((x) => ({ ...x, [k]: v }));

  async function save() {
    if (!d.title.trim()) return setError(isElder() ? '請寫活動名稱' : '請輸入任務名稱');
    if (!quest?.fixed && reservedTitle(d.title)) return setError('「運動」「伸展（放鬆）」「本週挑戰」是每天固定的活動，已經在清單裡了，不能另外再加');
    if (d.target !== null && !(d.target > 0)) return setError('目標數量要大於 0');
    setBusy(true);
    try {
      await onSave({ ...d, title: d.title.trim().slice(0, 60), unit: d.unit.trim().slice(0, 8) });
      onClose();
    } catch {
      setError('儲存失敗，請再試一次');
      setBusy(false);
    }
  }

  return (
    <Modal onClose={onClose} title={isElder() ? (quest ? '修改活動' : '新增活動') : quest ? '編輯任務' : '新增任務'}>
      <div className="stack">
        {!quest && (
          <div className="field">
            <label>{isElder() ? '從常見活動挑一個' : '從模板開始'}</label>
            <select
              className="input" defaultValue=""
              onChange={(e) => {
                const t = (isElder() ? ELDER_TEMPLATES : QUEST_TEMPLATES).find((x) => x.key === e.target.value);
                if (t) setD({ title: t.title, note: t.note ?? '', attr: t.attr, difficulty: t.difficulty, freqPerWeek: t.freqPerWeek, target: t.target, unit: t.unit });
              }}
            >
              <option value="">— 自訂 —</option>
              {(isElder() ? ELDER_TEMPLATES : QUEST_TEMPLATES).filter((t) => !t.fixed).map((t) => <option key={t.key} value={t.key}>{t.title}</option>)}
            </select>
          </div>
        )}
        <div className="field">
          <label htmlFor="qt">{isElder() ? '活動名稱' : '任務名稱'}</label>
          <input id="qt" className="input" maxLength={60} value={d.title} onChange={(e) => set('title', e.target.value)} placeholder={isElder() ? '例如：散步' : '例如：跑步'} />
        </div>
        <div className="field">
          <label htmlFor="qn">{isElder() ? '提醒自己的話（可以不填）' : '備註（選填）'}</label>
          <input id="qn" className="input" maxLength={60} value={d.note ?? ''} onChange={(e) => set('note', e.target.value)} />
        </div>
        <div className="field">
          <label>{isElder() ? '這個活動對哪方面好' : '提升屬性'}</label>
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
          <label>{isElder() ? '一週做幾次' : '每週目標次數'}：{d.freqPerWeek === 7 ? '每天' : `${d.freqPerWeek} 次`}</label>
          <input type="range" min={1} max={7} value={d.freqPerWeek} onChange={(e) => set('freqPerWeek', Number(e.target.value))} />
        </div>
        <div className="field">
          <label>{isElder() ? '每次做多少（可以不填，例如 15 分鐘）' : '數量目標（選填，例如 3 公里）'}</label>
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
            onClick={async () => {
              if (!confirm(`要移除「${quest.title}」嗎？過去的紀錄會保留。`)) return;
              setBusy(true);
              await onArchive();
              onClose();
            }}
          >
            {isElder() ? '拿掉這個活動' : '移除任務'}
          </button>
        )}
      </div>
    </Modal>
  );
}
