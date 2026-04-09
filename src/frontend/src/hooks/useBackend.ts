import { useCallback, useEffect, useRef } from "react";
import { useTrafficStore } from "../stores/trafficStore";
import type {
  AIOptimization,
  Intersection,
  Route,
  StateSnapshot,
  TrafficAlert,
  Vehicle,
} from "../types/traffic";

// Simulated data generators for the digital twin
function generateSnapshot(): StateSnapshot {
  const now = BigInt(Date.now());

  const intersections: Intersection[] = [
    {
      id: "int-01",
      name: "A4-Expressway / Plaza Blvd",
      lat: 35.6762,
      lng: 139.6503,
      vehicleCount: 47 + Math.floor(Math.random() * 20),
      congestionLevel: 72 + Math.floor(Math.random() * 15),
      signal: { id: "sig-01", phase: "green", timing: 45, aiOptimized: true },
      aiScore: 89,
    },
    {
      id: "int-02",
      name: "Tech Corridor Hub",
      lat: 35.6795,
      lng: 139.6534,
      vehicleCount: 31 + Math.floor(Math.random() * 15),
      congestionLevel: 55 + Math.floor(Math.random() * 20),
      signal: { id: "sig-02", phase: "red", timing: 30, aiOptimized: true },
      aiScore: 76,
    },
    {
      id: "int-03",
      name: "Cyber-District Alpha",
      lat: 35.673,
      lng: 139.648,
      vehicleCount: 28 + Math.floor(Math.random() * 12),
      congestionLevel: 38 + Math.floor(Math.random() * 20),
      signal: { id: "sig-03", phase: "yellow", timing: 15, aiOptimized: false },
      aiScore: 62,
    },
    {
      id: "int-04",
      name: "Neo-Tokyo Central Gate",
      lat: 35.685,
      lng: 139.655,
      vehicleCount: 63 + Math.floor(Math.random() * 25),
      congestionLevel: 88 + Math.floor(Math.random() * 10),
      signal: { id: "sig-04", phase: "red", timing: 60, aiOptimized: true },
      aiScore: 91,
    },
  ];

  const vehicles: Vehicle[] = Array.from({ length: 12 }, (_, i) => ({
    id: `veh-${i + 1}`,
    type:
      i === 2
        ? "emergency"
        : i % 3 === 0
          ? "bus"
          : i % 5 === 0
            ? "truck"
            : "car",
    intersectionId: intersections[i % intersections.length].id,
    speed: 20 + Math.floor(Math.random() * 80),
    heading: Math.floor(Math.random() * 360),
    isEmergency: i === 2,
  }));

  const alerts: TrafficAlert[] = [
    {
      id: "alert-01",
      severity: "critical",
      message:
        "Multi-vehicle collision detected — emergency services dispatched",
      location: "A4-West Corridor",
      timestamp: now - BigInt(120000),
      resolved: false,
    },
    {
      id: "alert-02",
      severity: "high",
      message: "Congestion threshold exceeded — AI rerouting activated",
      location: "Plaza Blvd Zone B",
      timestamp: now - BigInt(300000),
      resolved: false,
    },
    {
      id: "alert-03",
      severity: "medium",
      message:
        "Road debris detected by sensor array — lane restriction in effect",
      location: "Tech Exit Node",
      timestamp: now - BigInt(600000),
      resolved: true,
    },
    {
      id: "alert-04",
      severity: "low",
      message:
        "Public transit delay — bus route 42 running 8 minutes behind schedule",
      location: "Neo-Tokyo Central",
      timestamp: now - BigInt(900000),
      resolved: false,
    },
  ];

  const aiScores: AIOptimization[] = intersections.map((int) => ({
    intersectionId: int.id,
    recommendedTiming: 30 + Math.floor(Math.random() * 45),
    predictedReduction: 10 + Math.floor(Math.random() * 30),
    confidence: 0.72 + Math.random() * 0.25,
    reasoning:
      "Q-Learning converged on optimal phase cycle based on rolling 15-min density",
  }));

  return {
    intersections,
    vehicles,
    alerts,
    aiScores,
    totalCO2: 2840 + Math.floor(Math.random() * 200),
    emergencyActive: Math.random() < 0.15,
    networkHealth: 85 + Math.floor(Math.random() * 12),
    timestamp: now,
  };
}

export function useBackend() {
  const { setSnapshot, setLoading, setError } = useTrafficStore();
  const snapshotIntervalRef = useRef<ReturnType<typeof setInterval> | null>(
    null,
  );
  const tickIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const fetchSnapshot = useCallback(async () => {
    try {
      // Simulate backend call — replace with real actor call when backend is ready
      const snapshot = generateSnapshot();
      setSnapshot(snapshot);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to fetch traffic data",
      );
    }
  }, [setSnapshot, setError]);

  const runTick = useCallback(() => {
    // Simulate simulationTick backend call
    // In production: await actor.simulationTick()
  }, []);

  useEffect(() => {
    setLoading(true);
    fetchSnapshot().then(() => setLoading(false));

    snapshotIntervalRef.current = setInterval(fetchSnapshot, 2000);
    tickIntervalRef.current = setInterval(runTick, 5000);

    return () => {
      if (snapshotIntervalRef.current)
        clearInterval(snapshotIntervalRef.current);
      if (tickIntervalRef.current) clearInterval(tickIntervalRef.current);
    };
  }, [fetchSnapshot, runTick, setLoading]);

  return { refetch: fetchSnapshot };
}

export type { Route };
