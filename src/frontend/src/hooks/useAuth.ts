import { useInternetIdentity } from "@caffeineai/core-infrastructure";
import { useCallback, useEffect } from "react";
import { useTrafficStore } from "../stores/trafficStore";
import type { Role } from "../types/traffic";

export function useAuth() {
  const { identity, login, clear, loginStatus, isInitializing, isLoggingIn } =
    useInternetIdentity();
  const { role, setRole } = useTrafficStore();

  const isAuthenticated = !!identity;

  // Check role from canister after login
  const checkRole = useCallback(async () => {
    if (!identity) return;
    try {
      // In production: const result = await actor.getMyRole()
      // For now, simulate role assignment
      const storedRole = localStorage.getItem(
        "traffic_user_role",
      ) as Role | null;
      if (storedRole) {
        setRole(storedRole);
      } else {
        // First user claims admin
        const principalStr = identity.getPrincipal().toString();
        const firstUser = localStorage.getItem("traffic_first_user");
        if (!firstUser) {
          localStorage.setItem("traffic_first_user", principalStr);
          localStorage.setItem("traffic_user_role", "admin");
          setRole("admin");
        } else if (firstUser === principalStr) {
          setRole("admin");
        } else {
          localStorage.setItem("traffic_user_role", "user");
          setRole("user");
        }
      }
    } catch (err) {
      console.error("Role check failed:", err);
      setRole("user");
    }
  }, [identity, setRole]);

  useEffect(() => {
    if (isAuthenticated) {
      checkRole();
    }
  }, [isAuthenticated, checkRole]);

  const logout = useCallback(() => {
    clear();
    localStorage.removeItem("traffic_user_role");
    setRole("user");
  }, [clear, setRole]);

  return {
    identity,
    isAuthenticated,
    isInitializing,
    isLoggingIn,
    loginStatus,
    role,
    login,
    logout,
    checkRole,
  };
}
