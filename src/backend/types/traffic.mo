// Traffic domain types: intersections, signals, vehicles, routes
import Common "common";
module {
  // Signal state for a single direction at an intersection
  public type SignalPhase = { #Green; #Yellow; #Red };

  // A single traffic signal at an intersection
  public type TrafficSignal = {
    intersectionId : Common.IntersectionId;
    phase : SignalPhase;
    greenDuration : Nat;   // seconds (0-60)
    yellowDuration : Nat;  // seconds, typically 3-5
    redDuration : Nat;     // seconds
    timeInPhase : Nat;     // elapsed seconds in current phase
  };

  // An intersection on the 10x10 grid
  public type Intersection = {
    id : Common.IntersectionId;
    position : Common.GridPosition;
    signal : TrafficSignal;
    trafficDensity : Nat;   // 0-100 percent
    vehicleCount : Nat;
    isPriorityZone : Bool;  // emergency priority active
  };

  // A vehicle in the simulation
  public type Vehicle = {
    id : Common.VehicleId;
    vehicleType : VehicleType;
    position : Common.GridPosition;
    direction : Common.Direction;
    speed : Nat;      // grid cells per tick
    routeId : ?Common.RouteId;
    isEmergency : Bool;
  };

  public type VehicleType = { #Car; #Bus; #Truck; #Emergency };

  // A route from origin to destination
  public type Route = {
    id : Common.RouteId;
    waypoints : [Common.GridPosition];
    estimatedTimeSecs : Nat;
    co2Grams : Float;
    congestionLevel : Nat; // 0-100
  };

  // AI Q-learning optimization result
  public type AIOptimizationResult = {
    intersectionId : Common.IntersectionId;
    recommendedGreenDuration : Nat; // seconds
    confidence : Float;             // 0.0 - 1.0
    qValue : Float;
  };

  // Carbon emission record per vehicle-route pair
  public type EmissionRecord = {
    vehicleId : Common.VehicleId;
    routeId : Common.RouteId;
    distanceMeters : Float;
    congestionLevel : Nat;
    co2Grams : Float;
    timestamp : Common.Timestamp;
  };

  // Alert types
  public type AlertSeverity = { #Info; #Warning; #Critical };
  public type AlertType = {
    #Congestion;
    #Incident;
    #Emergency;
    #SignalOverride;
  };

  public type Alert = {
    id : Common.AlertId;
    alertType : AlertType;
    severity : AlertSeverity;
    intersectionId : ?Common.IntersectionId;
    message : Text;
    timestamp : Common.Timestamp;
    active : Bool;
  };

  // Full state snapshot returned by polling endpoint
  public type StateSnapshot = {
    tick : Nat;
    timestamp : Common.Timestamp;
    intersections : [Intersection];
    vehicles : [Vehicle];
    alerts : [Alert];
    aiScores : [AIOptimizationResult];
    totalCO2Grams : Float;
    emergencyActive : Bool;
    emergencyRouteId : ?Common.RouteId;
  };

  // Route suggestion request/response
  public type RouteSuggestionRequest = {
    origin : Common.GridPosition;
    destination : Common.GridPosition;
  };

  public type RouteSuggestion = {
    rank : Nat; // 1-3
    route : Route;
    routeLabel : Text; // e.g. "Fastest", "Eco-Friendly", "Balanced"
  };

  // Admin signal override
  public type SignalOverride = {
    intersectionId : Common.IntersectionId;
    greenDuration : Nat;
    overriddenBy : Common.UserId;
  };
};
