import type { Principal } from "@icp-sdk/core/principal";
export interface Some<T> {
    __kind__: "Some";
    value: T;
}
export interface None {
    __kind__: "None";
}
export type Option<T> = Some<T> | None;
export interface EmissionRecord {
    co2Grams: number;
    routeId: RouteId;
    timestamp: Timestamp;
    congestionLevel: bigint;
    distanceMeters: number;
    vehicleId: VehicleId;
}
export interface RouteSuggestionRequest {
    destination: GridPosition;
    origin: GridPosition;
}
export type Timestamp = bigint;
export type VehicleId = bigint;
export interface Intersection {
    id: IntersectionId;
    isPriorityZone: boolean;
    vehicleCount: bigint;
    signal: TrafficSignal;
    position: GridPosition;
    trafficDensity: bigint;
}
export type AlertId = bigint;
export type RouteId = bigint;
export interface RouteSuggestion {
    rank: bigint;
    routeLabel: string;
    route: Route;
}
export interface AIOptimizationResult {
    recommendedGreenDuration: bigint;
    intersectionId: IntersectionId;
    confidence: number;
    qValue: number;
}
export type IntersectionId = bigint;
export interface GridPosition {
    col: bigint;
    row: bigint;
}
export interface Vehicle {
    id: VehicleId;
    isEmergency: boolean;
    vehicleType: VehicleType;
    direction: Direction;
    speed: bigint;
    routeId?: RouteId;
    position: GridPosition;
}
export interface StateSnapshot {
    vehicles: Array<Vehicle>;
    aiScores: Array<AIOptimizationResult>;
    alerts: Array<Alert>;
    tick: bigint;
    totalCO2Grams: number;
    timestamp: Timestamp;
    emergencyRouteId?: RouteId;
    intersections: Array<Intersection>;
    emergencyActive: boolean;
}
export type UserId = Principal;
export interface TrafficSignal {
    yellowDuration: bigint;
    redDuration: bigint;
    intersectionId: IntersectionId;
    greenDuration: bigint;
    phase: SignalPhase;
    timeInPhase: bigint;
}
export interface Alert {
    id: AlertId;
    alertType: AlertType;
    active: boolean;
    message: string;
    intersectionId?: IntersectionId;
    timestamp: Timestamp;
    severity: AlertSeverity;
}
export interface Route {
    id: RouteId;
    co2Grams: number;
    waypoints: Array<GridPosition>;
    estimatedTimeSecs: bigint;
    congestionLevel: bigint;
}
export enum AlertSeverity {
    Info = "Info",
    Critical = "Critical",
    Warning = "Warning"
}
export enum AlertType {
    Incident = "Incident",
    SignalOverride = "SignalOverride",
    Emergency = "Emergency",
    Congestion = "Congestion"
}
export enum Direction {
    South = "South",
    East = "East",
    North = "North",
    West = "West"
}
export enum Role {
    User = "User",
    Admin = "Admin"
}
export enum SignalPhase {
    Red = "Red",
    Yellow = "Yellow",
    Green = "Green"
}
export enum VehicleType {
    Bus = "Bus",
    Car = "Car",
    Truck = "Truck",
    Emergency = "Emergency"
}
export interface backendInterface {
    activateEmergency(routeId: RouteId): Promise<void>;
    claimAdmin(): Promise<void>;
    deactivateEmergency(): Promise<void>;
    getAIOptimization(intersectionId: IntersectionId, trafficDensity: bigint, vehicleCount: bigint, currentGreenDuration: bigint): Promise<AIOptimizationResult>;
    getActiveAlerts(): Promise<Array<Alert>>;
    getEmissionRecords(limit: bigint): Promise<Array<EmissionRecord>>;
    getMyRole(): Promise<Role>;
    getStateSnapshot(): Promise<StateSnapshot>;
    getTotalCO2(): Promise<number>;
    overrideSignal(intersectionId: IntersectionId, greenDuration: bigint): Promise<void>;
    setUserRole(target: UserId, role: Role): Promise<void>;
    simulationTick(): Promise<void>;
    suggestRoutes(req: RouteSuggestionRequest): Promise<Array<RouteSuggestion>>;
}
