import { create } from 'zustand';

interface UiState {
  scorerName: string;
  setScorer: (name: string) => void;
}

export const useUi = create<UiState>((set) => ({
  scorerName: 'local',
  setScorer: (scorerName) => set({ scorerName }),
}));
