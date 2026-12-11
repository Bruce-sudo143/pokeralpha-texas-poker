import React, { useEffect } from 'react';
import { useNavStore } from './store/useNavStore';
import { useStatsStore } from './store/useStatsStore';
import { BottomNav } from './components/common/BottomNav';
import { GlossaryPopover } from './components/common/GlossaryPopover';
import { HomePage } from './pages/HomePage';
import { LearnMapPage } from './pages/LearnMapPage';
import { LessonFlowPage } from './pages/LessonFlowPage';
import { TablePage } from './pages/TablePage';
import { LabPage } from './pages/LabPage';
import { ReviewPage } from './pages/ReviewPage';
import { GlossaryPage } from './pages/GlossaryPage';

export const App: React.FC = () => {
  const tab = useNavStore((s) => s.tab);
  const subView = useNavStore((s) => s.subView);
  const hydrateStats = useStatsStore((s) => s.hydrate);

  useEffect(() => {
    void hydrateStats();
  }, [hydrateStats]);

  const renderContent = () => {
    if (subView?.type === 'lesson') {
      return <LessonFlowPage stageId={subView.stageId} initialMode={subView.initialMode} />;
    }
    if (subView?.type === 'glossary') {
      return <GlossaryPage />;
    }
    switch (tab) {
      case 'home':
        return <HomePage />;
      case 'learn':
        return <LearnMapPage />;
      case 'play':
        return <TablePage />;
      case 'lab':
        return <LabPage />;
      case 'review':
        return <ReviewPage />;
    }
  };

  const isTableFullHeight = !subView && tab === 'play';

  return (
    <div className="h-full w-full flex justify-center bg-[#060911]">
      {/* Mobile Portrait Shell (390-430px optimal Android viewport) */}
      <div className="w-full max-w-[430px] h-full flex flex-col bg-[#0b101b] sm:border-x sm:border-slate-800/80 shadow-2xl relative overflow-hidden pt-[var(--safe-top)]">
        <main className={`flex-1 min-h-0 ${isTableFullHeight ? 'overflow-hidden' : 'overflow-y-auto no-scrollbar'}`}>
          {renderContent()}
        </main>
        <BottomNav />
        <GlossaryPopover />
      </div>
    </div>
  );
};

export default App;
