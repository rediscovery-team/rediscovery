// 長輩版首頁的活動清單（WBS 2.15）：不分頁籤，還沒做的在上面，做完的排在下面
import type { ReactNode } from 'react';
import type { Quest } from '../game';

export interface QuestGroups { todo: Quest[]; done: Quest[]; skipped: Quest[] }

export default function QuestList({ groups, render }: { groups: QuestGroups; render: (q: Quest) => ReactNode }) {
  const total = groups.todo.length + groups.done.length + groups.skipped.length;
  if (total === 0) return <div className="empty">還沒有活動，按下面的「新增活動」加一個。</div>;
  return (
    <>
      {groups.todo.map((q) => render(q))}
      {groups.done.length > 0 && <h2 className="list-head">做完了（{groups.done.length}）</h2>}
      {groups.done.map((q) => render(q))}
      {groups.skipped.length > 0 && <h2 className="list-head">休息（{groups.skipped.length}）</h2>}
      {groups.skipped.map((q) => render(q))}
    </>
  );
}
