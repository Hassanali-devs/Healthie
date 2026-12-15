import { create } from 'zustand';

type UiState = {
  equipment: string;
  muscle: string;
  draftWeight: string;
  draftReps: string;
  setEquipment: (equipment: string) => void;
  setMuscle: (muscle: string) => void;
  setDraft: (weight: string, reps: string) => void;
};

export const useUiStore = create<UiState>((set) => ({
  equipment: 'any',
  muscle: 'any',
  draftWeight: '',
  draftReps: '',
  setEquipment: (equipment) => set({ equipment }),
  setMuscle: (muscle) => set({ muscle }),
  setDraft: (draftWeight, draftReps) => set({ draftWeight, draftReps }),
}));
