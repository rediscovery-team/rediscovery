import { useState } from 'react';
import { addDays, todayKey, type NutritionGoal, type Profile } from '../game';
import { ACTIVITY, FOODS, GOALS, MEAL_TYPES, dailyGoal, sumMeals, type Meal, type MealType } from '../nutrition';
import { addMeal, deleteMeal, updateProfile, useMeals } from '../store';
import { Modal } from '../components/ui';

export default function Calories({ uid, profile, onBack }: { uid: string; profile: Profile; onBack: () => void }) {
  const goal = profile.nutrition;
  const [setup, setSetup] = useState(!goal);
  const [date, setDate] = useState(todayKey());
  const [adding, setAdding] = useState<MealType | null>(null);
  const meals = useMeals<Meal>(uid, date);
  const total = sumMeals(meals ?? []);

  if (setup || !goal) return <GoalSetup uid={uid} initial={goal} onBack={goal ? () => setSetup(false) : onBack} onSaved={() => setSetup(false)} />;

  const pct = (v: number, g: number) => Math.min(100, (v / Math.max(1, g)) * 100);
  const left = goal.kcal - total.kcal;

  return (
    <div className="stack" style={{ marginTop: 12 }}>
      <div className="row">
        <button className="icon-btn" onClick={onBack} aria-label="返回工具">‹</button>
        <div style={{ fontSize: 24, fontWeight: 900, marginLeft: 6 }}>卡路里</div>
        <span className="grow" />
        <button className="btn ghost sm" onClick={() => setSetup(true)}>目標</button>
      </div>

      <div className="row between">
        <button className="icon-btn" onClick={() => setDate(addDays(date, -1))} aria-label="前一天">‹</button>
        <b>{date === todayKey() ? '今天' : date}</b>
        <button className="icon-btn" disabled={date >= todayKey()} onClick={() => setDate(addDays(date, 1))} aria-label="後一天">›</button>
      </div>

      <section className="sys stack">
        <div className="sys-title">今日熱量</div>
        <div className="row between" style={{ alignItems: 'flex-end' }}>
          <div className="num glow-text" style={{ fontSize: 36, fontWeight: 800 }}>{Math.round(total.kcal)}<small className="muted" style={{ fontSize: 15 }}> / {goal.kcal} kcal</small></div>
          <div className="small" style={{ color: left >= 0 ? 'var(--ok)' : 'var(--danger)' }}>{left >= 0 ? `還可以吃 ${Math.round(left)}` : `超過 ${Math.round(-left)}`} kcal</div>
        </div>
        <div className="ring-meter"><i className={left < 0 ? 'over' : ''} style={{ width: `${pct(total.kcal, goal.kcal)}%` }} /></div>
        {([['蛋白質 P', total.protein, goal.protein, '#f87171'], ['碳水 C', total.carbs, goal.carbs, '#facc15'], ['脂肪 F', total.fat, goal.fat, '#38bdf8']] as const).map(([k, v, g, c]) => (
          <div key={k}>
            <div className="row between small"><span>{k}</span><span className="num">{Math.round(v)} / {g} g</span></div>
            <div className="ring-meter" style={{ height: 6 }}><i style={{ width: `${pct(v, g)}%`, background: c }} /></div>
          </div>
        ))}
      </section>

      {MEAL_TYPES.map((t) => {
        const list = (meals ?? []).filter((m) => m.type === t.v);
        const sum = sumMeals(list);
        return (
          <section key={t.v} className="sys">
            <div className="row between">
              <b>{t.name}</b>
              <span className="row small muted">
                <span className="num">{Math.round(sum.kcal)} kcal</span>
                <button className="icon-btn" style={{ width: 34, height: 34, fontSize: 18 }} onClick={() => setAdding(t.v)} aria-label={`新增${t.name}`}>＋</button>
              </span>
            </div>
            {list.map((m) => (
              <div key={m.id} className="list-row small">
                <div className="grow ellipsis">{m.name}</div>
                <span className="num muted">P{Math.round(m.protein)} C{Math.round(m.carbs)} F{Math.round(m.fat)}</span>
                <span className="num">{Math.round(m.kcal)}</span>
                <button className="btn ghost sm" style={{ padding: '0 6px' }} onClick={() => deleteMeal(uid, m.id)} aria-label="刪除">✕</button>
              </div>
            ))}
          </section>
        );
      })}
      <div className="small muted">食物熱量是常見份量的估計值，僅供參考。</div>
      {adding && <AddMeal uid={uid} date={date} type={adding} onClose={() => setAdding(null)} />}
    </div>
  );
}

function GoalSetup({ uid, initial, onBack, onSaved }: { uid: string; initial?: NutritionGoal; onBack: () => void; onSaved: () => void }) {
  const [f, setF] = useState({
    sex: initial?.sex ?? ('m' as 'm' | 'f'),
    age: initial?.age ?? 30,
    height: initial?.height ?? 170,
    weight: initial?.weight ?? 65,
    activity: initial?.activity ?? 1.375,
    goal: initial?.goal ?? ('keep' as NutritionGoal['goal']),
  });
  const valid = f.age >= 10 && f.age <= 100 && f.height >= 100 && f.height <= 230 && f.weight >= 25 && f.weight <= 250;
  const g = valid ? dailyGoal(f) : null;
  const num = (k: 'age' | 'height' | 'weight', label: string, unit: string) => (
    <div className="field">
      <label>{label}（{unit}）</label>
      <input className="input" type="number" inputMode="decimal" value={f[k]} onChange={(e) => setF({ ...f, [k]: Number(e.target.value) })} />
    </div>
  );
  return (
    <div className="stack" style={{ marginTop: 12 }}>
      <div className="row">
        <button className="icon-btn" onClick={onBack} aria-label="返回">‹</button>
        <div style={{ fontSize: 24, fontWeight: 900, marginLeft: 6 }}>卡路里目標</div>
      </div>
      <div className="sys stack">
        <div className="field">
          <label>生理性別</label>
          <div className="seg">
            <button className={f.sex === 'm' ? 'on' : ''} onClick={() => setF({ ...f, sex: 'm' })}>男</button>
            <button className={f.sex === 'f' ? 'on' : ''} onClick={() => setF({ ...f, sex: 'f' })}>女</button>
          </div>
        </div>
        <div className="row" style={{ alignItems: 'flex-start' }}>
          <div className="grow">{num('age', '年齡', '歲')}</div>
          <div className="grow">{num('height', '身高', 'cm')}</div>
          <div className="grow">{num('weight', '體重', 'kg')}</div>
        </div>
        <div className="field">
          <label>活動量</label>
          <div className="stack" style={{ gap: 6 }}>
            {ACTIVITY.map((a) => (
              <button key={a.v} className={`choice ${f.activity === a.v ? 'on' : ''}`} onClick={() => setF({ ...f, activity: a.v })}>
                <b>{a.name}</b> <span className="small muted">{a.desc}</span>
              </button>
            ))}
          </div>
        </div>
        <div className="field">
          <label>目標</label>
          <div className="seg">
            {GOALS.map((x) => (
              <button key={x.v} className={f.goal === x.v ? 'on' : ''} onClick={() => setF({ ...f, goal: x.v })}>{x.name}</button>
            ))}
          </div>
        </div>
      </div>
      {g && (
        <div className="sys" style={{ textAlign: 'center' }}>
          <div className="small muted">每日建議熱量</div>
          <div className="num glow-text" style={{ fontSize: 40, fontWeight: 800 }}>{g.kcal} <small style={{ fontSize: 16 }}>kcal</small></div>
          <div className="small">蛋白質 {g.protein} g・碳水 {g.carbs} g・脂肪 {g.fat} g</div>
        </div>
      )}
      <button className="btn primary block" disabled={!g} onClick={async () => { if (g) { await updateProfile(uid, { nutrition: g }); onSaved(); } }}>儲存目標</button>
      <div className="small muted">用 Mifflin-St Jeor 公式估算。懷孕、慢性病或有特殊飲食需求，請以醫師或營養師建議為準。</div>
    </div>
  );
}

function AddMeal({ uid, date, type, onClose }: { uid: string; date: string; type: MealType; onClose: () => void }) {
  const [q, setQ] = useState('');
  const [custom, setCustom] = useState({ name: '', kcal: '', protein: '', carbs: '', fat: '' });
  const [qty, setQty] = useState(1);
  const list = FOODS.filter((f) => !q || f.name.includes(q));

  async function save(f: { name: string; kcal: number; protein: number; carbs: number; fat: number }, n = 1) {
    await addMeal(uid, {
      date, type, at: Date.now(),
      name: n === 1 ? f.name : `${f.name} ×${n}`,
      kcal: f.kcal * n, protein: f.protein * n, carbs: f.carbs * n, fat: f.fat * n,
    });
    onClose();
  }

  return (
    <Modal title="新增餐點" sheet onClose={onClose}>
      <div className="stack">
        <input className="input" placeholder="搜尋常見食物" value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="row small">
          份量
          <div className="seg grow">
            {[0.5, 1, 1.5, 2].map((n) => <button key={n} className={qty === n ? 'on' : ''} onClick={() => setQty(n)}>×{n}</button>)}
          </div>
        </div>
        <div style={{ maxHeight: 260, overflow: 'auto' }}>
          {list.map((f) => (
            <button key={f.name} className="list-row" style={{ width: '100%', background: 'none', border: 0, borderBottom: '1px solid var(--line-soft)', textAlign: 'left' }} onClick={() => save(f, qty)}>
              <span className="grow">{f.name}</span>
              <span className="num small">{Math.round(f.kcal * qty)} kcal</span>
            </button>
          ))}
        </div>
        <div style={{ fontWeight: 700 }}>自己輸入</div>
        <input className="input" placeholder="餐點名稱" maxLength={40} value={custom.name} onChange={(e) => setCustom({ ...custom, name: e.target.value })} />
        <div className="row">
          {(['kcal', 'protein', 'carbs', 'fat'] as const).map((k) => (
            <input key={k} className="input" type="number" inputMode="decimal" placeholder={k === 'kcal' ? 'kcal' : k === 'protein' ? 'P g' : k === 'carbs' ? 'C g' : 'F g'} value={custom[k]} onChange={(e) => setCustom({ ...custom, [k]: e.target.value })} />
          ))}
        </div>
        <button
          className="btn primary block"
          disabled={!custom.name.trim() || !(Number(custom.kcal) >= 0) || custom.kcal === ''}
          onClick={() => save({ name: custom.name.trim(), kcal: Number(custom.kcal), protein: Number(custom.protein) || 0, carbs: Number(custom.carbs) || 0, fat: Number(custom.fat) || 0 })}
        >
          加入
        </button>
      </div>
    </Modal>
  );
}
