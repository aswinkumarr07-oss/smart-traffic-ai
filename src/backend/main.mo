// Composition root — wires all state and includes domain mixins
import Common "types/common";
import T "types/traffic";
import List "mo:core/List";
import Map "mo:core/Map";
import TrafficApi "mixins/traffic-api";
import AuthApi "mixins/auth-api";

actor {
  // ── Simulation State ────────────────────────────────────────────────────────
  let intersections = List.empty<T.Intersection>();
  let vehicles      = List.empty<T.Vehicle>();
  let alerts        = List.empty<T.Alert>();
  let aiScores      = List.empty<T.AIOptimizationResult>();
  let emissions     = List.empty<T.EmissionRecord>();
  let routes        = List.empty<T.Route>();

  // Signal overrides: intersectionId → override config
  let signalOverrides = Map.empty<Common.IntersectionId, T.SignalOverride>();

  // Role map: userId → role
  let roles = Map.empty<Common.UserId, Common.Role>();

  // ── Domain Mixins ───────────────────────────────────────────────────────────
  include TrafficApi(
    intersections,
    vehicles,
    alerts,
    aiScores,
    emissions,
    routes,
    signalOverrides,
    roles,
  );

  include AuthApi(roles);
};
