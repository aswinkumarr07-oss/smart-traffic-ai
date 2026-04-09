// Public API mixin for traffic simulation and AI optimization
import Common "../types/common";
import T "../types/traffic";
import TrafficLib "../lib/traffic";
import AuthLib "../lib/auth";
import List "mo:core/List";
import Map "mo:core/Map";
import Array "mo:core/Array";
import Nat "mo:core/Nat";
import Int "mo:core/Int";
import Time "mo:core/Time";

mixin (
  intersections : List.List<T.Intersection>,
  vehicles : List.List<T.Vehicle>,
  alerts : List.List<T.Alert>,
  aiScores : List.List<T.AIOptimizationResult>,
  emissions : List.List<T.EmissionRecord>,
  routes : List.List<T.Route>,
  signalOverrides : Map.Map<Common.IntersectionId, T.SignalOverride>,
  roles : Map.Map<Common.UserId, Common.Role>,
) {
  var tick : Nat = 0;
  var nextAlertId : Nat = 0;
  var nextVehicleId : Common.VehicleId = 0;
  var emergencyActive : Bool = false;
  var emergencyRouteId : ?Common.RouteId = null;

  // Initialize grid and vehicles eagerly at actor creation
  do {
    let grid = TrafficLib.initGrid();
    grid.forEach(func(i) { intersections.add(i) });
    let fleet = TrafficLib.initVehicles();
    fleet.forEach(func(v) { vehicles.add(v) });
    nextVehicleId := 30;
  };

  // ── Polling Endpoint ───────────────────────────────────────────────────────

  /// Returns the full current state snapshot for frontend polling
  public query func getStateSnapshot() : async T.StateSnapshot {
    TrafficLib.buildSnapshot(
      tick,
      Time.now(),
      intersections,
      vehicles,
      alerts,
      aiScores,
      emissions,
      emergencyActive,
      emergencyRouteId,
    );
  };

  // ── Simulation Tick ────────────────────────────────────────────────────────

  /// Advance simulation by one tick (vehicle movement, signal updates, AI optimization)
  public func simulationTick() : async () {
    tick += 1;
    let now = Time.now();

    // 1. Advance vehicle positions
    TrafficLib.advanceVehicles(vehicles, intersections, emergencyActive, emergencyRouteId);

    // 2. Update traffic density based on vehicle positions (recount per intersection)
    intersections.mapInPlace(func(i) {
      let count = vehicles.filter(func(v : T.Vehicle) : Bool {
        v.position.row == i.position.row and v.position.col == i.position.col
      }).size();
      let density = Nat.min(100, count * 12 + (i.trafficDensity * 80 / 100));
      { i with vehicleCount = count; trafficDensity = density }
    });

    // 3. Run AI optimization every 5 ticks
    if (tick % 5 == 0) {
      let newScores = TrafficLib.batchOptimize(intersections);
      aiScores.clear();
      newScores.forEach(func(s) { aiScores.add(s) });
      // Record emissions for a sample of vehicles
      vehicles.forEach(func(v) {
        if (v.id % 5 == tick % 5) {
          let congestion = switch (TrafficLib.getIntersection(intersections, v.position.row * 10 + v.position.col)) {
            case (?i) i.trafficDensity;
            case null 30;
          };
          let rec = TrafficLib.calcEmission(v.id, 0, 100.0, congestion, v.vehicleType, now);
          emissions.add(rec);
          // Keep emissions list bounded to last 500 records
          if (emissions.size() > 500) {
            ignore emissions.removeLast();
          };
        };
      });
    };

    // 4. Advance signal phases
    TrafficLib.advanceSignals(intersections, aiScores, signalOverrides, emergencyActive, emergencyRouteId);

    // 5. Generate alerts
    nextAlertId := TrafficLib.generateCongestionAlerts(intersections, alerts, nextAlertId, now);
    nextAlertId := TrafficLib.maybeGenerateIncidentAlert(intersections, alerts, nextAlertId, now, tick);

    // 6. Expire old alerts (older than 5 minutes)
    TrafficLib.expireAlerts(alerts, now, 300);
  };

  // ── Route Suggestions ─────────────────────────────────────────────────────

  /// Get 3 route suggestions between origin and destination grid positions
  public query func suggestRoutes(
    req : T.RouteSuggestionRequest
  ) : async [T.RouteSuggestion] {
    TrafficLib.suggestRoutes(req.origin, req.destination, intersections);
  };

  // ── AI Optimization ───────────────────────────────────────────────────────

  /// Trigger AI optimization for a specific intersection (returns result immediately)
  public query func getAIOptimization(
    intersectionId : Common.IntersectionId,
    trafficDensity : Nat,
    vehicleCount : Nat,
    currentGreenDuration : Nat,
  ) : async T.AIOptimizationResult {
    TrafficLib.optimizeSignal(intersectionId, trafficDensity, vehicleCount, currentGreenDuration);
  };

  // ── Admin: Signal Override ────────────────────────────────────────────────

  /// Admin-only: override signal timing at a specific intersection
  public shared ({ caller }) func overrideSignal(
    intersectionId : Common.IntersectionId,
    greenDuration : Nat,
  ) : async () {
    AuthLib.requireAdmin(roles, caller);
    let override_ : T.SignalOverride = {
      intersectionId;
      greenDuration;
      overriddenBy = caller;
    };
    signalOverrides.add(intersectionId, override_);
    TrafficLib.applySignalOverride(intersections, override_);
    let now = Time.now();
    let alert : T.Alert = {
      id = nextAlertId;
      alertType = #SignalOverride;
      severity = #Info;
      intersectionId = ?intersectionId;
      message = "Signal override applied at intersection " # intersectionId.toText() # " (green: " # greenDuration.toText() # "s)";
      timestamp = now;
      active = true;
    };
    alerts.add(alert);
    nextAlertId += 1;
  };

  // ── Admin: Emergency Priority ─────────────────────────────────────────────

  /// Admin-only: activate emergency priority routing for a given route
  public shared ({ caller }) func activateEmergency(
    routeId : Common.RouteId,
  ) : async () {
    AuthLib.requireAdmin(roles, caller);
    emergencyActive := true;
    emergencyRouteId := ?routeId;
    TrafficLib.activateEmergencyRoute(intersections, routeId, routes);
    let now = Time.now();
    nextAlertId := TrafficLib.addEmergencyAlert(alerts, nextAlertId, null, now);
  };

  /// Admin-only: deactivate emergency priority routing
  public shared ({ caller }) func deactivateEmergency() : async () {
    AuthLib.requireAdmin(roles, caller);
    emergencyActive := false;
    emergencyRouteId := null;
    TrafficLib.deactivateEmergencyRoute(intersections);
  };

  // ── Carbon Data ───────────────────────────────────────────────────────────

  /// Returns total cumulative CO2 emissions in grams
  public query func getTotalCO2() : async Float {
    TrafficLib.totalCO2(emissions);
  };

  /// Returns recent emission records (last N)
  public query func getEmissionRecords(limit : Nat) : async [T.EmissionRecord] {
    let all = emissions.toArray();
    let size = all.size();
    if (limit >= size) return all;
    let from : Int = Int.fromNat(size - limit);
    let to : Int = Int.fromNat(size);
    all.sliceToArray(from, to);
  };

  // ── Alerts ────────────────────────────────────────────────────────────────

  /// Returns all currently active alerts
  public query func getActiveAlerts() : async [T.Alert] {
    alerts.filter(func(a : T.Alert) : Bool { a.active }).toArray();
  };
};
