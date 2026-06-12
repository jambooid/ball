import { create } from 'zustand';

type ActivePanel = 'synergies' | 'battle-log' | null;

interface UiStore {
  activePanel: ActivePanel;
  showUnitTooltip: string | null;
  showBattleLog: boolean;
  setActivePanel: (panel: ActivePanel) => void;
  setShowUnitTooltip: (id: string | null) => void;
  toggleBattleLog: () => void;
}

export const useUiStore = create<UiStore>((set) => ({
  activePanel: null,
  showUnitTooltip: null,
  showBattleLog: false,
  setActivePanel: (panel) => set({ activePanel: panel }),
  setShowUnitTooltip: (id) => set({ showUnitTooltip: id }),
  toggleBattleLog: () => set((s) => ({ showBattleLog: !s.showBattleLog })),
}));
