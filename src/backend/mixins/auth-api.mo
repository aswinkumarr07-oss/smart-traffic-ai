// Public API mixin for user role management
import Common "../types/common";
import AuthLib "../lib/auth";
import Map "mo:core/Map";
import Runtime "mo:core/Runtime";

mixin (
  roles : Map.Map<Common.UserId, Common.Role>,
) {

  /// Returns the role of the calling principal
  public query ({ caller }) func getMyRole() : async Common.Role {
    AuthLib.getRole(roles, caller);
  };

  /// Admin-only: assign a role to a target principal
  public shared ({ caller }) func setUserRole(
    target : Common.UserId,
    role : Common.Role,
  ) : async () {
    AuthLib.setRole(roles, caller, target, role);
  };

  /// First caller becomes admin if no admin exists yet (bootstrap)
  public shared ({ caller }) func claimAdmin() : async () {
    // Only allow if no Admin exists in the roles map yet
    let hasAdmin = roles.any(func(_k : Common.UserId, v : Common.Role) : Bool {
      switch (v) { case (#Admin) true; case _ false }
    });
    if (hasAdmin) {
      Runtime.trap("Admin already claimed");
    };
    roles.add(caller, #Admin);
  };
};
