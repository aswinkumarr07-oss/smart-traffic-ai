// Traffic types matching backend canister data shapes

export type SignalPhase = "red" | "yellow" | "green";

export type AlertSeverity = "low" | "medium" | "high" | "critical";

export type Role = "admin" | "user";

export interface Signal {
  id: string;
  phase: SignalPhase;
  timing: number; // seconds
  aiOptimized: boolean;
}

export interface Intersection {
  id: string;
  name: string;
  lat: number;
  lng: number;
  vehicleCount: number;
  congestionLevel: number; // 0-100
  signal: Signal;
  aiScore: number; // 0-100, higher = more optimized
}

export interface Vehicle {
  id: string;
  type: "car" | "bus" | "truck" | "emergency";
  intersectionId: string;
  speed: number; // km/h
  heading: number; // degrees
  isEmergency: boolean;
}

export interface TrafficAlert {
  id: string;
  severity: AlertSeverity;
  message: string;
  location: string;
  timestamp: bigint;
  resolved: boolean;
}

export interface Route {
  id: string;
  name: string;
  from: string;
  to: string;
  estimatedTime: number; // minutes
  distance: number; // km
  congestionLevel: number; // 0-100
  recommended: boolean;
  co2Estimate: number; // grams
}

export interface EmissionRecord {
  timestamp: bigint;
  zone: string;
  co2Amount: number; // grams
  vehicleCount: number;
}

export interface AIOptimization {
  intersectionId: string;
  recommendedTiming: number;
  predictedReduction: number; // percent
  confidence: number; // 0-1
  reasoning: string;
}

export interface StateSnapshot {
  intersections: Intersection[];
  vehicles: Vehicle[];
  alerts: TrafficAlert[];
  aiScores: AIOptimization[];
  totalCO2: number;
  emergencyActive: boolean;
  networkHealth: number; // 0-100
  timestamp: bigint;
}

export interface TrafficZone {
  id: string;
  name: string;
  flowStatus: number; // 0-100
}
