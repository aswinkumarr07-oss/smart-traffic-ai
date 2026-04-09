import { RouterProvider, createRouter } from "@tanstack/react-router";
import { createRootRoute, createRoute } from "@tanstack/react-router";
import { ThemeProvider } from "next-themes";
import { useAuth } from "./hooks/useAuth";
import { useBackend } from "./hooks/useBackend";
import AuthPage from "./pages/AuthPage";
import DashboardPage from "./pages/DashboardPage";
import LandingPage from "./pages/LandingPage";
import SimulationPage from "./pages/SimulationPage";

// Bootstraps backend polling inside router context
function BackendBootstrap({ children }: { children: React.ReactNode }) {
  useBackend();
  return <>{children}</>;
}

// Protected route wrapper
function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isInitializing } = useAuth();
  if (isInitializing) return null;
  if (!isAuthenticated) {
    router.navigate({ to: "/login" });
    return null;
  }
  return <>{children}</>;
}

// Route definitions
const rootRoute = createRootRoute();

const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/",
  component: LandingPage,
});

const loginRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/login",
  component: AuthPage,
});

const dashboardRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/dashboard",
  component: () => (
    <ProtectedRoute>
      <DashboardPage />
    </ProtectedRoute>
  ),
});

const simulationRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/simulation",
  component: () => (
    <ProtectedRoute>
      <SimulationPage />
    </ProtectedRoute>
  ),
});

const routeTree = rootRoute.addChildren([
  indexRoute,
  loginRoute,
  dashboardRoute,
  simulationRoute,
]);

const router = createRouter({ routeTree });

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}

export default function App() {
  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="dark"
      storageKey="traffic-theme"
    >
      <BackendBootstrap>
        <RouterProvider router={router} />
      </BackendBootstrap>
    </ThemeProvider>
  );
}
