import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Link, useRouterState } from "@tanstack/react-router";
import {
  Activity,
  Cpu,
  HelpCircle,
  LayoutDashboard,
  MapIcon,
  Menu,
  Moon,
  Radio,
  Settings,
  Sun,
  TriangleAlert,
  X,
  Zap,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useTheme } from "next-themes";
import { useState } from "react";
import { useAuth } from "../hooks/useAuth";
import { selectAlerts, useTrafficStore } from "../stores/trafficStore";

interface NavItem {
  label: string;
  href: string;
  icon: React.ReactNode;
  badge?: number;
  adminOnly?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  {
    label: "Dashboard",
    href: "/dashboard",
    icon: <LayoutDashboard size={16} />,
  },
  { label: "Simulation", href: "/simulation", icon: <Activity size={16} /> },
  { label: "AI Analysis", href: "/dashboard", icon: <Cpu size={16} /> },
  { label: "Traffic Map", href: "/dashboard", icon: <MapIcon size={16} /> },
  { label: "Alerts", href: "/dashboard", icon: <TriangleAlert size={16} /> },
  {
    label: "Settings",
    href: "/dashboard",
    icon: <Settings size={16} />,
    adminOnly: true,
  },
];

function NavLink({
  item,
  isActive,
  alertCount,
}: { item: NavItem; isActive: boolean; alertCount?: number }) {
  return (
    <Link to={item.href}>
      <motion.div
        whileHover={{ x: 4 }}
        transition={{ duration: 0.15 }}
        className={`group flex items-center gap-3 px-3 py-2.5 rounded-md cursor-pointer transition-smooth relative ${
          isActive
            ? "bg-primary/10 text-primary border border-primary/30 shadow-glow-cyan"
            : "text-muted-foreground hover:text-foreground hover:bg-muted/30"
        }`}
        data-ocid={`nav-${item.label.toLowerCase().replace(" ", "-")}`}
      >
        {isActive && (
          <motion.div
            layoutId="nav-indicator"
            className="absolute left-0 top-1/2 -translate-y-1/2 w-0.5 h-4/5 bg-primary rounded-full"
          />
        )}
        <span className={isActive ? "text-primary" : ""}>{item.icon}</span>
        <span className="font-mono text-xs tracking-widest uppercase">
          {item.label}
        </span>
        {item.badge !== undefined && item.badge > 0 && (
          <Badge
            variant="destructive"
            className="ml-auto text-[10px] px-1.5 py-0 min-w-0 h-4"
          >
            {item.badge}
          </Badge>
        )}
        {item.label === "Alerts" && (alertCount ?? 0) > 0 && (
          <Badge
            variant="destructive"
            className="ml-auto text-[10px] px-1.5 py-0 min-w-0 h-4 animate-glow-pulse"
          >
            {alertCount}
          </Badge>
        )}
      </motion.div>
    </Link>
  );
}

interface LayoutProps {
  children: React.ReactNode;
  showSidebar?: boolean;
}

export function Layout({ children, showSidebar = true }: LayoutProps) {
  const { theme, setTheme } = useTheme();
  const routerState = useRouterState();
  const pathname = routerState.location.pathname;
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const alerts = useTrafficStore(selectAlerts);
  const { isAuthenticated, role, identity } = useAuth();
  const activeAlerts = alerts.filter((a) => !a.resolved).length;

  const visibleNavItems = NAV_ITEMS.filter(
    (item) => !item.adminOnly || role === "admin",
  );

  const principalShort = identity
    ? `${identity.getPrincipal().toString().slice(0, 8)}...`
    : null;

  const SidebarContent = () => (
    <div className="flex flex-col h-full">
      {/* Logo */}
      <div className="p-4 border-b border-primary/20">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-md bg-primary/20 border border-primary/40 flex items-center justify-center shadow-glow-cyan">
            <Zap size={16} className="text-primary" />
          </div>
          <div>
            <div className="font-display font-bold text-sm tracking-wider text-foreground">
              TRÄFFIK AI
            </div>
            <div className="font-mono text-[9px] text-primary tracking-widest">
              DIGITAL TWIN v2.4
            </div>
          </div>
        </div>
      </div>

      {/* System Status */}
      <div className="px-4 py-2.5 border-b border-border/40">
        <div className="flex items-center gap-2 text-[10px] font-mono">
          <Radio size={10} className="text-primary animate-pulse" />
          <span className="text-primary tracking-widest">LIVE: SEC A-4</span>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
        {visibleNavItems.map((item) => (
          <NavLink
            key={item.href + item.label}
            item={item}
            isActive={pathname === item.href}
            alertCount={item.label === "Alerts" ? activeAlerts : undefined}
          />
        ))}
      </nav>

      <Separator className="bg-border/40" />

      {/* Footer */}
      <div className="p-3 space-y-2">
        <NavLink
          item={{
            label: "Help",
            href: "/dashboard",
            icon: <HelpCircle size={16} />,
          }}
          isActive={false}
        />
        {isAuthenticated && (
          <div className="px-3 py-2 rounded-md bg-muted/20 border border-border/40">
            <div className="font-mono text-[10px] text-muted-foreground tracking-widest">
              {role === "admin" ? "ADMIN" : "USER"} · {principalShort ?? "ANON"}
            </div>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="flex h-screen bg-background overflow-hidden">
      {/* Desktop Sidebar */}
      {showSidebar && (
        <aside className="hidden md:flex w-56 flex-shrink-0 flex-col glass-card-dark border-r border-primary/15 relative z-10">
          <SidebarContent />
        </aside>
      )}

      {/* Mobile Sidebar Overlay */}
      <AnimatePresence>
        {sidebarOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-background/60 backdrop-blur-sm z-40 md:hidden"
              onClick={() => setSidebarOpen(false)}
            />
            <motion.aside
              initial={{ x: -224 }}
              animate={{ x: 0 }}
              exit={{ x: -224 }}
              transition={{ type: "spring", damping: 25, stiffness: 300 }}
              className="fixed left-0 top-0 bottom-0 w-56 glass-card-dark border-r border-primary/15 z-50 md:hidden"
            >
              <SidebarContent />
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* Main content */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Header */}
        <header className="flex-shrink-0 h-12 flex items-center justify-between px-4 glass-card-dark border-b border-primary/15 z-10">
          <div className="flex items-center gap-3">
            {showSidebar && (
              <Button
                variant="ghost"
                size="icon"
                className="md:hidden w-8 h-8"
                onClick={() => setSidebarOpen(!sidebarOpen)}
                aria-label="Toggle navigation"
              >
                {sidebarOpen ? <X size={16} /> : <Menu size={16} />}
              </Button>
            )}
            <div className="hidden sm:flex items-center gap-2">
              <span className="font-display text-sm font-bold tracking-wider text-foreground">
                CITY DIGITAL TWIN
              </span>
              <Separator orientation="vertical" className="h-4 bg-border/60" />
              <span className="font-mono text-[10px] text-muted-foreground tracking-widest uppercase">
                CONTROL DASHBOARD
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* AI Status */}
            <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-primary/10 border border-primary/30">
              <div className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
              <span className="font-mono text-[10px] text-primary tracking-widest">
                AI: SYNCED 98.4%
              </span>
            </div>

            {/* Theme toggle */}
            <Button
              variant="ghost"
              size="icon"
              className="w-8 h-8 border border-border/40 hover:border-primary/40 hover:shadow-glow-cyan transition-smooth"
              onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
              aria-label="Toggle theme"
              data-ocid="theme-toggle"
            >
              <Sun
                size={14}
                className="rotate-0 scale-100 transition-smooth dark:-rotate-90 dark:scale-0"
              />
              <Moon
                size={14}
                className="absolute rotate-90 scale-0 transition-smooth dark:rotate-0 dark:scale-100"
              />
            </Button>
          </div>
        </header>

        {/* Page content */}
        <main className="flex-1 overflow-auto bg-background">{children}</main>
      </div>
    </div>
  );
}
