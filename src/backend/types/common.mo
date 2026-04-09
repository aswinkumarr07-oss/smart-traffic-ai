// Common cross-cutting types shared across all domains
module {
  // Unique identifier types
  public type IntersectionId = Nat; // row * 10 + col (0-99 for 10x10 grid)
  public type VehicleId = Nat;
  public type RouteId = Nat;
  public type AlertId = Nat;
  public type UserId = Principal;
  public type Timestamp = Int; // nanoseconds since epoch

  // Spatial types
  public type GridPosition = { row : Nat; col : Nat };

  // Role-based access
  public type Role = { #Admin; #User };

  // Direction on the grid
  public type Direction = { #North; #South; #East; #West };
};
