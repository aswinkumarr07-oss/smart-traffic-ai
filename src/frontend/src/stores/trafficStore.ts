import { create } from "zustand";
import type {
  AIOptimization,
  Role,
  StateSnapshot,
  TrafficAlert,
} from "../types/traffic";

interface TrafficState {
  snapshot: StateSnapshot | null;
  role: Role | null;
  isLoading: boolean;
  error: string | null;
  // Derived / UI state
  selectedIntersectionId: string | null;
  /** When true, polling must not overwrite emergencyActive in the snapshot */
  manualEmergencyOverride: boolean;
}

interface TrafficActions {
  setSnapshot: (snapshot: StateSnapshot) => void;
  setRole: (role: Role) => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  setSelectedIntersection: (id: string | null) => void;
  clearSnapshot: () => void;
  /** Manually toggle emergency state and pin it so polling does not overwrite it */
  setEmergencyActive: (active: boolean) => void;
}

type TrafficStore = TrafficState & TrafficActions;

export const useTrafficStore = create<TrafficStore>((set) => ({
  snapshot: null,
  role: null,
  isLoading: false,
  error: null,
  selectedIntersectionId: null,
  manualEmergencyOverride: false,

  setSnapshot: (snapshot) =>
    set((state) => ({
      snapshot:
        state.manualEmergencyOverride && state.snapshot
          ? { ...snapshot, emergencyActive: state.snapshot.emergencyActive }
          : snapshot,
      error: null,
    })),
  setRole: (role) => set({ role }),
  setLoading: (isLoading) => set({ isLoading }),
  setError: (error) => set({ error }),
  setSelectedIntersection: (id) => set({ selectedIntersectionId: id }),
  clearSnapshot: () => set({ snapshot: null }),
  setEmergencyActive: (active) =>
    set((state) => ({
      manualEmergencyOverride: true,
      snapshot: state.snapshot
        ? { ...state.snapshot, emergencyActive: active }
        : state.snapshot,
    })),
}));

export const selectManualEmergencyOverride = (s: TrafficStore) =>
  s.manualEmergencyOverride;

// Selector helpers
export const selectIntersections = (s: TrafficStore) =>
  s.snapshot?.intersections ?? [];
export const selectVehicles = (s: TrafficStore) => s.snapshot?.vehicles ?? [];
export const selectAlerts = (s: TrafficStore): TrafficAlert[] =>
  s.snapshot?.alerts ?? [];
export const selectAIScores = (s: TrafficStore): AIOptimization[] =>
  s.snapshot?.aiScores ?? [];
export const selectTotalCO2 = (s: TrafficStore) => s.snapshot?.totalCO2 ?? 0;
export const selectEmergencyActive = (s: TrafficStore) =>
  s.snapshot?.emergencyActive ?? false;
export const selectNetworkHealth = (s: TrafficStore) =>
  s.snapshot?.networkHealth ?? 0;
