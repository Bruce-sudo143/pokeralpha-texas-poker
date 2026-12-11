import { create } from 'zustand';

export type MainTab = 'home' | 'learn' | 'play' | 'lab' | 'review';
export type SubView =
  | null
  | { type: 'lesson'; stageId: string; initialMode?: 'cards' | 'drills' }
  | { type: 'glossary' };

export interface NavStore {
  tab: MainTab;
  subView: SubView;
  setTab: (tab: MainTab) => void;
  openLesson: (stageId: string, initialMode?: 'cards' | 'drills') => void;
  openGlossary: () => void;
  closeSubView: () => void;
  goToTableWithStage: (stageId?: string) => void;
}

export const useNavStore = create<NavStore>((set) => ({
  tab: 'home',
  subView: null,
  setTab: (tab) => set({ tab, subView: null }),
  openLesson: (stageId, initialMode = 'cards') =>
    set({ tab: 'learn', subView: { type: 'lesson', stageId, initialMode } }),
  openGlossary: () => set({ subView: { type: 'glossary' } }),
  closeSubView: () => set({ subView: null }),
  goToTableWithStage: () => set({ tab: 'play', subView: null }),
}));
