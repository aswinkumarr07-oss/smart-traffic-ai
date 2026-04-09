// Traffic domain logic: simulation, AI optimization, carbon calculation, routing
import Common "../types/common";
import T "../types/traffic";
import List "mo:core/List";
import Map "mo:core/Map";
import Array "mo:core/Array";
import Float "mo:core/Float";
import Int "mo:core/Int";
import Nat "mo:core/Nat";

module {
  // ── Intersection / Grid Initialization ──────────────────────────────────────

  /// Initialize a 10x10 grid of intersections with default signal state
  public func initGrid() : List.List<T.Intersection> {
    let grid = List.empty<T.Intersection>();
    var id : Nat = 0;
    var row : Nat = 0;
    while (row < 10) {
      var col : Nat = 0;
      while (col < 10) {
        let signal : T.TrafficSignal = {
          intersectionId = id;
          phase = #Red;
          greenDuration = 20 + (id * 3 % 20); // stagger 20-40s
          yellowDuration = 3;
          redDuration = 25;
          timeInPhase = id % 15; // stagger phase offset
        };
        let intersection : T.Intersection = {
          id;
          position = { row; col };
          signal;
          trafficDensity = 20 + (id * 7 % 50); // 20-70 initial density
          vehicleCount = 1 + (id % 8);
          isPriorityZone = false;
        };
        grid.add(intersection);
        id += 1;
        col += 1;
      };
      row += 1;
    };
    grid;
  };

  /// Get a single intersection by id
  public func getIntersection(
    intersections : List.List<T.Intersection>,
    id : Common.IntersectionId,
  ) : ?T.Intersection {
    intersections.find(func(i) { i.id == id });
  };

  /// Update a single intersection in the list in-place
  public func updateIntersection(
    intersections : List.List<T.Intersection>,
    updated : T.Intersection,
  ) {
    intersections.mapInPlace(func(i) {
      if (i.id == updated.id) updated else i
    });
  };

  // ── Vehicle Management ────────────────────────────────────────────────────

  /// Spawn initial fleet of vehicles distributed across grid
  public func initVehicles() : List.List<T.Vehicle> {
    let fleet = List.empty<T.Vehicle>();
    let types : [T.VehicleType] = [
      #Car, #Car, #Car, #Car, #Car, #Car, #Car, #Car, #Car, #Car,
      #Car, #Car, #Car, #Car, #Car, #Car, #Car, #Car, #Car, #Car,
      #Bus, #Bus, #Bus, #Bus, #Bus,
      #Truck, #Truck, #Truck,
      #Emergency, #Emergency,
    ];
    let dirs : [Common.Direction] = [#North, #East, #South, #West];
    var idx : Nat = 0;
    while (idx < 30) {
      let vt = types[idx];
      let vehicle : T.Vehicle = {
        id = idx;
        vehicleType = vt;
        position = { row = (idx * 3) % 10; col = (idx * 7) % 10 };
        direction = dirs[idx % 4];
        speed = 1;
        routeId = null;
        isEmergency = switch (vt) { case (#Emergency) true; case _ false };
      };
      fleet.add(vehicle);
      idx += 1;
    };
    fleet;
  };

  /// Move vehicles one tick forward along their routes
  public func advanceVehicles(
    vehicles : List.List<T.Vehicle>,
    _intersections : List.List<T.Intersection>,
    _emergencyActive : Bool,
    _emergencyRouteId : ?Common.RouteId,
  ) {
    vehicles.mapInPlace(func(v) {
      let newPos : Common.GridPosition = switch (v.direction) {
        case (#North) ({ row = if (v.position.row == 0) 9 else v.position.row - 1; col = v.position.col });
        case (#South) ({ row = (v.position.row + 1) % 10; col = v.position.col });
        case (#East)  ({ row = v.position.row; col = (v.position.col + 1) % 10 });
        case (#West)  ({ row = v.position.row; col = if (v.position.col == 0) 9 else v.position.col - 1 });
      };
      // Change direction every ~7 ticks (seeded by id + position)
      let newDir : Common.Direction = if ((v.id + v.position.row + v.position.col) % 7 == 0) {
        let dirs : [Common.Direction] = [#North, #East, #South, #West];
        dirs[(v.id + v.position.col) % 4]
      } else {
        v.direction
      };
      { v with position = newPos; direction = newDir }
    });
  };

  // ── Signal Timing ──────────────────────────────────────────────────────────

  /// Advance all signal timers by one tick, cycling phases
  public func advanceSignals(
    intersections : List.List<T.Intersection>,
    aiScores : List.List<T.AIOptimizationResult>,
    overrides : Map.Map<Common.IntersectionId, T.SignalOverride>,
    emergencyActive : Bool,
    _emergencyRouteId : ?Common.RouteId,
  ) {
    intersections.mapInPlace(func(i) {
      // Emergency: keep priority zones green
      if (emergencyActive and i.isPriorityZone) {
        let sig : T.TrafficSignal = { i.signal with phase = #Green; timeInPhase = 0 };
        return { i with signal = sig };
      };
      // Determine green duration: override > AI > default
      let greenDur : Nat = switch (overrides.get(i.id)) {
        case (?ov) ov.greenDuration;
        case null {
          switch (aiScores.find(func(a : T.AIOptimizationResult) : Bool { a.intersectionId == i.id })) {
            case (?ai) ai.recommendedGreenDuration;
            case null i.signal.greenDuration;
          };
        };
      };
      let sig = i.signal;
      let newTime = sig.timeInPhase + 1;
      let phaseDuration : Nat = switch (sig.phase) {
        case (#Green) greenDur;
        case (#Yellow) sig.yellowDuration;
        case (#Red) sig.redDuration;
      };
      if (newTime >= phaseDuration) {
        let nextPhase : T.SignalPhase = switch (sig.phase) {
          case (#Green) #Yellow;
          case (#Yellow) #Red;
          case (#Red) #Green;
        };
        let newSig : T.TrafficSignal = { sig with phase = nextPhase; timeInPhase = 0; greenDuration = greenDur };
        { i with signal = newSig }
      } else {
        let newSig : T.TrafficSignal = { sig with timeInPhase = newTime };
        { i with signal = newSig }
      }
    });
  };

  /// Apply an admin signal override to a specific intersection
  public func applySignalOverride(
    intersections : List.List<T.Intersection>,
    override_ : T.SignalOverride,
  ) {
    intersections.mapInPlace(func(i) {
      if (i.id == override_.intersectionId) {
        let newSig : T.TrafficSignal = { i.signal with greenDuration = override_.greenDuration };
        { i with signal = newSig }
      } else i
    });
  };

  // ── Q-Learning AI Optimizer ───────────────────────────────────────────────

  // Convert Nat to Float via Int64 path
  func natToFloat(n : Nat) : Float {
    Float.fromInt64(n.toInt().toInt64())
  };

  /// Run simulated Q-learning for a single intersection
  /// Formula: base 20s + density/vehicleCount weighted factor
  public func optimizeSignal(
    intersectionId : Common.IntersectionId,
    trafficDensity : Nat,
    vehicleCount : Nat,
    currentGreenDuration : Nat,
  ) : T.AIOptimizationResult {
    let safeCount = if (vehicleCount == 0) 1 else vehicleCount;
    let densityF = natToFloat(trafficDensity);
    let countF = natToFloat(safeCount);
    let weightedFactor = densityF / countF;
    let rawGreen = 20.0 + weightedFactor * 0.5;
    // clamp to 15-55s
    let clamped = if (rawGreen < 15.0) 15.0 else if (rawGreen > 55.0) 55.0 else rawGreen;
    let recommended = Int.abs(clamped.toInt());
    // Q-value: reward for reducing deviation from optimal
    let currentF = natToFloat(currentGreenDuration);
    let diff = Float.abs(currentF - clamped);
    let qValue = 1.0 - diff / 55.0;
    // Confidence based on density level
    let confidence : Float = if (trafficDensity >= 40 and trafficDensity <= 80) 0.85
      else if (trafficDensity > 80) 0.65
      else 0.70;
    {
      intersectionId;
      recommendedGreenDuration = recommended;
      confidence;
      qValue = if (qValue < 0.0) 0.0 else qValue;
    };
  };

  /// Batch-optimize all intersections and return updated AI scores list
  public func batchOptimize(
    intersections : List.List<T.Intersection>,
  ) : List.List<T.AIOptimizationResult> {
    let results = List.empty<T.AIOptimizationResult>();
    intersections.forEach(func(i) {
      let r = optimizeSignal(i.id, i.trafficDensity, i.vehicleCount, i.signal.greenDuration);
      results.add(r);
    });
    results;
  };

  // ── Carbon Calculator ─────────────────────────────────────────────────────

  func vehicleTypeFactor(vt : T.VehicleType) : Float {
    switch (vt) {
      case (#Car)       0.12;
      case (#Bus)       0.08;
      case (#Truck)     0.20;
      case (#Emergency) 0.15;
    };
  };

  /// CO2 = distanceMeters * congestionMultiplier * vehicleTypeFactor
  public func calcEmission(
    vehicleId : Common.VehicleId,
    routeId : Common.RouteId,
    distanceMeters : Float,
    congestionLevel : Nat,
    vehicleType : T.VehicleType,
    timestamp : Common.Timestamp,
  ) : T.EmissionRecord {
    let congestionMultiplier = 1.0 + natToFloat(congestionLevel) / 100.0;
    let factor = vehicleTypeFactor(vehicleType);
    let co2 = distanceMeters * congestionMultiplier * factor;
    { vehicleId; routeId; distanceMeters; congestionLevel; co2Grams = co2; timestamp };
  };

  /// Sum total CO2 from all emission records
  public func totalCO2(emissions : List.List<T.EmissionRecord>) : Float {
    emissions.foldLeft<Float, T.EmissionRecord>(0.0, func(acc : Float, e : T.EmissionRecord) : Float { acc + e.co2Grams });
  };

  // ── Emergency Priority System ─────────────────────────────────────────────

  /// Mark intersections in middle band as priority zones and set signals to green
  public func activateEmergencyRoute(
    intersections : List.List<T.Intersection>,
    _routeId : Common.RouteId,
    _routes : List.List<T.Route>,
  ) {
    intersections.mapInPlace(func(i) {
      // Mark 25 central intersections (rows 3-7, cols 3-7) as priority
      let inBand = i.position.row >= 3 and i.position.row <= 7
        and i.position.col >= 3 and i.position.col <= 7;
      if (inBand) {
        let greenSig : T.TrafficSignal = { i.signal with phase = #Green; timeInPhase = 0 };
        { i with signal = greenSig; isPriorityZone = true }
      } else i
    });
  };

  /// Clear emergency priority flags, restore normal signal operation
  public func deactivateEmergencyRoute(
    intersections : List.List<T.Intersection>,
  ) {
    intersections.mapInPlace(func(i) {
      if (i.isPriorityZone) { { i with isPriorityZone = false } } else i
    });
  };

  // ── Route Suggestions ─────────────────────────────────────────────────────

  func manhattanDist(a : Common.GridPosition, b : Common.GridPosition) : Nat {
    let dr = if (a.row >= b.row) a.row - b.row else b.row - a.row;
    let dc = if (a.col >= b.col) a.col - b.col else b.col - a.col;
    dr + dc;
  };

  func avgDensityOnPath(
    waypoints : [Common.GridPosition],
    intersections : List.List<T.Intersection>,
  ) : Nat {
    let sz = waypoints.size();
    if (sz == 0) return 0;
    let total = waypoints.foldLeft(0, func(acc : Nat, wp : Common.GridPosition) : Nat {
      let id = wp.row * 10 + wp.col;
      switch (getIntersection(intersections, id)) {
        case (?i) acc + i.trafficDensity;
        case null acc;
      }
    });
    total / sz;
  };

  /// Compute 3 route suggestions (fastest, eco, balanced) between two grid positions
  public func suggestRoutes(
    origin : Common.GridPosition,
    destination : Common.GridPosition,
    intersections : List.List<T.Intersection>,
  ) : [T.RouteSuggestion] {
    let dist = manhattanDist(origin, destination);
    let safeLen = if (dist == 0) 1 else dist + 1;

    // Fast: horizontal-first (col then row)
    let colDelta = if (origin.col <= destination.col) destination.col - origin.col else origin.col - destination.col;
    let fastWaypoints : [Common.GridPosition] = Array.tabulate<Common.GridPosition>(
      safeLen,
      func(k) {
        if (k <= colDelta) {
          if (origin.col <= destination.col)
            ({ row = origin.row; col = origin.col + k })
          else
            ({ row = origin.row; col = origin.col - k })
        } else {
          let rowStep = k - colDelta;
          if (origin.row <= destination.row)
            ({ row = origin.row + rowStep; col = destination.col })
          else
            ({ row = if (origin.row >= rowStep) origin.row - rowStep else 0; col = destination.col })
        }
      }
    );

    // Eco: vertical-first (row then col)
    let rowDelta = if (origin.row <= destination.row) destination.row - origin.row else origin.row - destination.row;
    let ecoWaypoints : [Common.GridPosition] = Array.tabulate<Common.GridPosition>(
      safeLen,
      func(k) {
        if (k <= rowDelta) {
          if (origin.row <= destination.row)
            ({ row = origin.row + k; col = origin.col })
          else
            ({ row = origin.row - k; col = origin.col })
        } else {
          let colStep = k - rowDelta;
          if (origin.col <= destination.col)
            ({ row = destination.row; col = origin.col + colStep })
          else
            ({ row = destination.row; col = if (origin.col >= colStep) origin.col - colStep else 0 })
        }
      }
    );

    // Balanced: interleave row and col steps
    let balWaypoints : [Common.GridPosition] = Array.tabulate<Common.GridPosition>(
      safeLen,
      func(k) {
        let safeDist = if (dist == 0) 1 else dist;
        let rowSteps = k * rowDelta / safeDist;
        let colSteps = k * colDelta / safeDist;
        let r = if (origin.row <= destination.row) origin.row + rowSteps
                else if (origin.row >= rowSteps) origin.row - rowSteps else 0;
        let c = if (origin.col <= destination.col) origin.col + colSteps
                else if (origin.col >= colSteps) origin.col - colSteps else 0;
        ({ row = r % 10; col = c % 10 })
      }
    );

    let fastDensity = avgDensityOnPath(fastWaypoints, intersections);
    let ecoDensity  = avgDensityOnPath(ecoWaypoints, intersections);
    let balDensity  = avgDensityOnPath(balWaypoints, intersections);

    let baseDist = natToFloat(dist) * 100.0; // ~100m per grid cell

    let fastRoute : T.Route = {
      id = 1;
      waypoints = fastWaypoints;
      estimatedTimeSecs = dist * 30 + fastDensity / 5;
      co2Grams = baseDist * (1.0 + natToFloat(fastDensity) / 100.0) * 0.12;
      congestionLevel = fastDensity;
    };
    let ecoRoute : T.Route = {
      id = 2;
      waypoints = ecoWaypoints;
      estimatedTimeSecs = dist * 35 + ecoDensity / 5;
      co2Grams = baseDist * (1.0 + natToFloat(ecoDensity) / 100.0) * 0.08;
      congestionLevel = ecoDensity;
    };
    let balRoute : T.Route = {
      id = 3;
      waypoints = balWaypoints;
      estimatedTimeSecs = dist * 32 + balDensity / 5;
      co2Grams = baseDist * (1.0 + natToFloat(balDensity) / 100.0) * 0.10;
      congestionLevel = balDensity;
    };

    [
      { rank = 1; route = fastRoute; routeLabel = "Fastest" },
      { rank = 2; route = ecoRoute; routeLabel = "Eco-Friendly" },
      { rank = 3; route = balRoute; routeLabel = "Balanced" },
    ];
  };

  // ── Alert Generator ───────────────────────────────────────────────────────

  func isCongestionAlert(a : T.Alert) : Bool {
    switch (a.alertType) { case (#Congestion) true; case _ false }
  };

  /// Generate congestion alerts for intersections with density > 70
  public func generateCongestionAlerts(
    intersections : List.List<T.Intersection>,
    alerts : List.List<T.Alert>,
    nextAlertId : Nat,
    now : Common.Timestamp,
  ) : Nat {
    var idCounter = nextAlertId;
    intersections.forEach(func(i) {
      if (i.trafficDensity > 70) {
        // Skip if active congestion alert already exists for this intersection
        let alreadyExists = alerts.find(func(a : T.Alert) : Bool {
          a.active and isCongestionAlert(a) and a.intersectionId == ?i.id
        });
        switch (alreadyExists) {
          case (?_) {};
          case null {
            let alert : T.Alert = {
              id = idCounter;
              alertType = #Congestion;
              severity = if (i.trafficDensity > 90) #Critical else #Warning;
              intersectionId = ?i.id;
              message = "High congestion at intersection " # i.id.toText() # " (density: " # i.trafficDensity.toText() # "%)";
              timestamp = now;
              active = true;
            };
            alerts.add(alert);
            idCounter += 1;
          };
        };
      };
    });
    idCounter;
  };

  /// Maybe generate a random incident alert (roughly every 20 ticks)
  public func maybeGenerateIncidentAlert(
    intersections : List.List<T.Intersection>,
    alerts : List.List<T.Alert>,
    nextAlertId : Nat,
    now : Common.Timestamp,
    tick : Nat,
  ) : Nat {
    if (tick % 20 != 0 or tick == 0) return nextAlertId;
    let targetId = (tick / 20 * 13) % 100;
    switch (intersections.find(func(i : T.Intersection) : Bool { i.id == targetId })) {
      case null nextAlertId;
      case (?i) {
        let alert : T.Alert = {
          id = nextAlertId;
          alertType = #Incident;
          severity = #Warning;
          intersectionId = ?i.id;
          message = "Traffic incident reported near intersection " # i.id.toText();
          timestamp = now;
          active = true;
        };
        alerts.add(alert);
        nextAlertId + 1;
      };
    };
  };

  /// Add an emergency alert when emergency vehicle is activated
  public func addEmergencyAlert(
    alerts : List.List<T.Alert>,
    nextAlertId : Nat,
    intersectionId : ?Common.IntersectionId,
    now : Common.Timestamp,
  ) : Nat {
    let alert : T.Alert = {
      id = nextAlertId;
      alertType = #Emergency;
      severity = #Critical;
      intersectionId;
      message = "Emergency vehicle priority routing activated";
      timestamp = now;
      active = true;
    };
    alerts.add(alert);
    nextAlertId + 1;
  };

  /// Expire stale alerts older than maxAgeSecs
  public func expireAlerts(
    alerts : List.List<T.Alert>,
    now : Common.Timestamp,
    maxAgeSecs : Nat,
  ) {
    let maxAgeNs : Int = maxAgeSecs.toInt() * 1_000_000_000;
    alerts.mapInPlace(func(a) {
      if (a.active and now - a.timestamp > maxAgeNs) {
        { a with active = false }
      } else a
    });
  };

  // ── State Snapshot ────────────────────────────────────────────────────────

  /// Build the full polling snapshot from current state
  public func buildSnapshot(
    tick : Nat,
    now : Common.Timestamp,
    intersections : List.List<T.Intersection>,
    vehicles : List.List<T.Vehicle>,
    alerts : List.List<T.Alert>,
    aiScores : List.List<T.AIOptimizationResult>,
    emissions : List.List<T.EmissionRecord>,
    emergencyActive : Bool,
    emergencyRouteId : ?Common.RouteId,
  ) : T.StateSnapshot {
    {
      tick;
      timestamp = now;
      intersections = intersections.toArray();
      vehicles = vehicles.toArray();
      alerts = alerts.filter(func(a : T.Alert) : Bool { a.active }).toArray();
      aiScores = aiScores.toArray();
      totalCO2Grams = totalCO2(emissions);
      emergencyActive;
      emergencyRouteId;
    };
  };
};
