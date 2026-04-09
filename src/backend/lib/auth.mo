// Authorization domain logic: role management for Admin/User access
import Common "../types/common";
import Map "mo:core/Map";
import Runtime "mo:core/Runtime";

module {
  /// Initialize role map with a default admin principal
  public func initRoles(
    roles : Map.Map<Common.UserId, Common.Role>,
    defaultAdmin : Common.UserId,
  ) {
    roles.add(defaultAdmin, #Admin);
  };

  /// Get the role for a caller; defaults to #User if unregistered
  public func getRole(
    roles : Map.Map<Common.UserId, Common.Role>,
    caller : Common.UserId,
  ) : Common.Role {
    switch (roles.get(caller)) {
      case (?r) r;
      case null #User;
    };
  };

  /// Assert that caller is an Admin; traps if not
  public func requireAdmin(
    roles : Map.Map<Common.UserId, Common.Role>,
    caller : Common.UserId,
  ) {
    switch (getRole(roles, caller)) {
      case (#Admin) {};
      case (#User) Runtime.trap("Unauthorized: Admin role required");
    };
  };

  /// Set the role for a user (caller must be Admin)
  public func setRole(
    roles : Map.Map<Common.UserId, Common.Role>,
    caller : Common.UserId,
    target : Common.UserId,
    role : Common.Role,
  ) {
    requireAdmin(roles, caller);
    roles.add(target, role);
  };
};
