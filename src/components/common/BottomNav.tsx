import React from 'react';
import { Flame, Map, Spade, Calculator, LineChart } from 'lucide-react';
import { MainTab, useNavStore } from '../../store/useNavStore';

const TABS: { id: MainTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'home', label: '今日', icon: Flame },
  { id: 'learn', label: '闯关', icon: Map },
  { id: 'play', label: '牌桌', icon: Spade },
  { id: 'lab', label: '算牌', icon: Calculator },
  { id: 'review', label: '复盘', icon: LineChart },
];

export const BottomNav: React.FC = () => {
  const tab = useNavStore((s) => s.tab);
  const subView = useNavStore((s) => s.subView);
  const setTab = useNavStore((s) => s.setTab);

  // Hide bottom nav inside immersive lesson flow
  if (subView?.type === 'lesson') return null;

  return (
    <nav className="shrink-0 bg-[#0b101b]/95 backdrop-blur-md border-t border-slate-800/90 px-1.5 pb-[max(0.45rem,var(--safe-bottom))] pt-1.5">
      <div className="grid grid-cols-5 gap-0.5">
        {TABS.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id && !subView;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`flex flex-col items-center justify-center py-1.5 rounded-xl transition ${
                active
                  ? 'text-emerald-400 bg-emerald-500/10'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Icon className={`w-5 h-5 ${active ? 'stroke-[2.3]' : 'stroke-[1.8]'}`} />
              <span className="text-[10.5px] mt-0.5 font-medium">{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
