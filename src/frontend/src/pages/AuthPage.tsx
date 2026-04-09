import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useNavigate } from "@tanstack/react-router";
import {
  AlertTriangle,
  ArrowLeft,
  Brain,
  CheckCircle2,
  Fingerprint,
  Globe,
  Loader2,
  Navigation,
  Shield,
  Zap,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "../hooks/useAuth";

// Feature highlight cards shown below login button
const FEATURE_CARDS = [
  {
    icon: Brain,
    title: "AI Optimization",
    description: "Reinforcement learning optimizes signal timing in real-time",
    color: "cyan",
  },
  {
    icon: Navigation,
    title: "Smart Routing",
    description: "Dynamic route suggestions to reduce urban congestion",
    color: "green",
  },
  {
    icon: Shield,
    title: "Secure Access",
    description: "Cryptographic identity — no passwords, no breach risk",
    color: "purple",
  },
];

// Animated grid lines background
function GridBackground() {
  return (
    <div className="fixed inset-0 pointer-events-none overflow-hidden">
      {/* Grid */}
      <div
        className="absolute inset-0 opacity-[0.04]"
        style={{
          backgroundImage:
            "linear-gradient(oklch(0.7 0.25 255) 1px, transparent 1px), linear-gradient(90deg, oklch(0.7 0.25 255) 1px, transparent 1px)",
          backgroundSize: "48px 48px",
        }}
      />
      {/* Scanning line */}
      <motion.div
        className="absolute inset-x-0 h-px"
        style={{
          background:
            "linear-gradient(90deg, transparent, oklch(0.7 0.25 255 / 0.6), transparent)",
        }}
        animate={{ y: ["0vh", "100vh"] }}
        transition={{
          duration: 6,
          repeat: Number.POSITIVE_INFINITY,
          ease: "linear",
        }}
      />
      {/* Ambient orbs */}
      <motion.div
        className="absolute top-1/4 -left-24 w-96 h-96 rounded-full"
        style={{
          background: "oklch(0.7 0.25 255 / 0.06)",
          filter: "blur(80px)",
        }}
        animate={{ scale: [1, 1.15, 1], opacity: [0.4, 0.7, 0.4] }}
        transition={{
          duration: 8,
          repeat: Number.POSITIVE_INFINITY,
          ease: "easeInOut",
        }}
      />
      <motion.div
        className="absolute bottom-1/4 -right-24 w-96 h-96 rounded-full"
        style={{
          background: "oklch(0.75 0.22 140 / 0.06)",
          filter: "blur(80px)",
        }}
        animate={{ scale: [1, 1.2, 1], opacity: [0.3, 0.6, 0.3] }}
        transition={{
          duration: 10,
          repeat: Number.POSITIVE_INFINITY,
          ease: "easeInOut",
          delay: 2,
        }}
      />
    </div>
  );
}

// ICP Logo SVG
function ICPLogo({ size = 20 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="Internet Computer Protocol logo"
    >
      <title>ICP</title>
      <circle cx="50" cy="50" r="48" stroke="currentColor" strokeWidth="4" />
      <path
        d="M25 50 C25 35, 38 25, 50 25 C62 25, 75 35, 75 50"
        stroke="currentColor"
        strokeWidth="5"
        strokeLinecap="round"
        fill="none"
      />
      <path
        d="M75 50 C75 65, 62 75, 50 75 C38 75, 25 65, 25 50"
        stroke="currentColor"
        strokeWidth="5"
        strokeLinecap="round"
        fill="none"
      />
      <circle cx="50" cy="50" r="8" fill="currentColor" />
    </svg>
  );
}

type AuthState = "idle" | "loading" | "success" | "error";

export default function AuthPage() {
  const navigate = useNavigate();
  const { isAuthenticated, isInitializing, isLoggingIn, login } = useAuth();
  const [authState, setAuthState] = useState<AuthState>("idle");
  const [errorMsg, setErrorMsg] = useState("");
  const hasRedirected = useRef(false);

  // On successful authentication, show success state then redirect
  useEffect(() => {
    if (isAuthenticated && !hasRedirected.current) {
      hasRedirected.current = true;
      setAuthState("success");
      const timer = setTimeout(() => {
        navigate({ to: "/dashboard" });
      }, 1800);
      return () => clearTimeout(timer);
    }
  }, [isAuthenticated, navigate]);

  // Mirror login in progress
  useEffect(() => {
    if (isLoggingIn) {
      setAuthState("loading");
      setErrorMsg("");
    } else if (!isAuthenticated && authState === "loading" && !isLoggingIn) {
      // Login flow ended without authentication — treat as cancelled/error only if we had started
      // We do nothing here to avoid false errors on mount
    }
  }, [isLoggingIn, isAuthenticated, authState]);

  const handleLogin = async () => {
    try {
      setAuthState("loading");
      setErrorMsg("");
      await login();
      // Success handled by useEffect above
    } catch (err) {
      setAuthState("error");
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Authentication failed. Please try again.",
      );
    }
  };

  const featureColorMap: Record<string, string> = {
    cyan: "text-primary border-primary/30 bg-primary/5",
    green: "text-chart-2 border-chart-2/30 bg-chart-2/5",
    purple: "text-chart-5 border-chart-5/30 bg-chart-5/5",
  };

  return (
    <div
      className="min-h-screen flex items-center justify-center relative overflow-hidden px-4 py-12"
      style={{ background: "oklch(0.08 0.01 255)" }}
      data-ocid="auth-page"
    >
      <GridBackground />

      <motion.div
        initial={{ opacity: 0, scale: 0.93, y: 32 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
        className="w-full max-w-md relative z-10"
      >
        {/* Back link */}
        <motion.button
          type="button"
          onClick={() => navigate({ to: "/" })}
          className="flex items-center gap-2 font-mono text-[10px] text-muted-foreground hover:text-foreground tracking-widest mb-6 transition-smooth group"
          data-ocid="back-to-landing"
          whileHover={{ x: -2 }}
        >
          <ArrowLeft size={12} className="transition-smooth" />
          BACK TO OVERVIEW
        </motion.button>

        {/* Main glass card */}
        <div
          className="rounded-2xl p-8 border"
          style={{
            background: "oklch(0.14 0.01 255 / 0.75)",
            backdropFilter: "blur(16px)",
            borderColor: "oklch(0.7 0.25 255 / 0.22)",
            boxShadow:
              "0 0 40px oklch(0.7 0.25 255 / 0.08), inset 0 1px 0 oklch(0.7 0.25 255 / 0.1)",
          }}
        >
          {/* Logo section */}
          <div className="text-center mb-8">
            <motion.div
              className="inline-flex w-18 h-18 rounded-2xl items-center justify-center mb-5 relative"
              style={{
                background: "oklch(0.7 0.25 255 / 0.12)",
                border: "1px solid oklch(0.7 0.25 255 / 0.4)",
                width: 72,
                height: 72,
              }}
              animate={{
                boxShadow: [
                  "0 0 16px oklch(0.7 0.25 255 / 0.3)",
                  "0 0 32px oklch(0.7 0.25 255 / 0.6)",
                  "0 0 16px oklch(0.7 0.25 255 / 0.3)",
                ],
              }}
              transition={{
                duration: 2.5,
                repeat: Number.POSITIVE_INFINITY,
                ease: "easeInOut",
              }}
            >
              <Zap size={30} className="text-primary" />
            </motion.div>

            <h1
              className="font-display font-bold text-3xl tracking-widest mb-1"
              style={{ color: "oklch(0.92 0.01 255)" }}
            >
              TRÄFFIK AI
            </h1>
            <p className="font-mono text-[9px] tracking-[0.3em] text-muted-foreground uppercase">
              Digital Twin Control System
            </p>
          </div>

          {/* Title + subtitle */}
          <div className="text-center mb-6">
            <h2 className="text-lg font-semibold text-foreground mb-1.5">
              Sign In to Smart Traffic AI
            </h2>
            <p className="text-muted-foreground text-sm leading-relaxed">
              Access the live city simulation dashboard. Authenticate securely
              using Internet Identity — no account required.
            </p>
          </div>

          {/* Status bar */}
          <div
            className="flex items-center justify-center gap-2 px-3 py-2 rounded-lg mb-6"
            style={{
              background: "oklch(0.7 0.25 255 / 0.06)",
              border: "1px solid oklch(0.7 0.25 255 / 0.18)",
            }}
          >
            <motion.div
              className="w-1.5 h-1.5 rounded-full bg-primary"
              animate={{ opacity: [1, 0.3, 1] }}
              transition={{ duration: 1.5, repeat: Number.POSITIVE_INFINITY }}
            />
            <span className="font-mono text-[9px] text-primary tracking-[0.25em] uppercase">
              Internet Identity Gateway — Active
            </span>
          </div>

          {/* Login button with states */}
          <div className="mb-6" data-ocid="login-section">
            <AnimatePresence mode="wait">
              {authState === "success" ? (
                <motion.div
                  key="success"
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0 }}
                  className="w-full h-11 rounded-lg flex items-center justify-center gap-3 font-mono text-sm tracking-wider font-semibold"
                  style={{
                    background: "oklch(0.75 0.22 140 / 0.15)",
                    border: "1px solid oklch(0.75 0.22 140 / 0.5)",
                    color: "oklch(0.75 0.22 140)",
                    boxShadow: "0 0 20px oklch(0.75 0.22 140 / 0.25)",
                  }}
                  data-ocid="auth-success-state"
                >
                  <CheckCircle2 size={18} />
                  AUTHENTICATION SUCCESSFUL
                </motion.div>
              ) : authState === "loading" ? (
                <motion.div
                  key="loading"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="w-full h-11 rounded-lg flex items-center justify-center gap-3 font-mono text-sm tracking-wider"
                  style={{
                    background: "oklch(0.7 0.25 255 / 0.1)",
                    border: "1px solid oklch(0.7 0.25 255 / 0.3)",
                    color: "oklch(0.7 0.25 255)",
                  }}
                  data-ocid="auth-loading-state"
                >
                  <Loader2 size={18} className="animate-spin" />
                  AUTHENTICATING...
                </motion.div>
              ) : (
                <motion.div
                  key="idle"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                >
                  <Button
                    onClick={handleLogin}
                    disabled={isInitializing}
                    className="w-full h-11 font-mono text-sm tracking-widest uppercase transition-smooth relative overflow-hidden group"
                    style={{
                      background: "oklch(0.7 0.25 255 / 0.15)",
                      border: "1px solid oklch(0.7 0.25 255 / 0.45)",
                      color: "oklch(0.92 0.08 255)",
                    }}
                    data-ocid="btn-internet-identity-login"
                  >
                    {/* Hover shimmer */}
                    <span
                      className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-smooth"
                      style={{ background: "oklch(0.7 0.25 255 / 0.08)" }}
                    />
                    <span className="relative flex items-center justify-center gap-2.5">
                      <span
                        className="flex-shrink-0 transition-smooth"
                        style={{ color: "oklch(0.7 0.25 255)" }}
                      >
                        <ICPLogo size={18} />
                      </span>
                      Authenticate with Internet Identity
                    </span>
                  </Button>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Error state */}
            <AnimatePresence>
              {authState === "error" && errorMsg && (
                <motion.div
                  initial={{ opacity: 0, y: -8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  className="mt-3 flex items-start gap-2.5 px-3 py-2.5 rounded-lg font-mono text-xs"
                  style={{
                    background: "oklch(0.65 0.22 30 / 0.1)",
                    border: "1px solid oklch(0.65 0.22 30 / 0.4)",
                    color: "oklch(0.75 0.18 30)",
                    boxShadow: "0 0 12px oklch(0.65 0.22 30 / 0.15)",
                  }}
                  data-ocid="auth-error-state"
                >
                  <AlertTriangle size={13} className="flex-shrink-0 mt-0.5" />
                  {errorMsg}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Demo hint */}
          <div className="flex justify-center mb-7">
            <Badge
              variant="outline"
              className="border-muted-foreground/20 text-muted-foreground font-mono text-[9px] tracking-widest"
            >
              FIRST LOGIN RECEIVES ADMIN ACCESS
            </Badge>
          </div>

          {/* Feature cards */}
          <div className="grid grid-cols-3 gap-2">
            {FEATURE_CARDS.map((feat, i) => (
              <motion.div
                key={feat.title}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3 + i * 0.1, duration: 0.4 }}
                className={`rounded-xl p-3 border text-center ${featureColorMap[feat.color]}`}
                data-ocid={`feature-card-${feat.title.toLowerCase().replace(/\s/g, "-")}`}
              >
                <feat.icon size={18} className="mx-auto mb-1.5" />
                <p className="font-mono text-[9px] font-semibold tracking-wider leading-tight mb-1">
                  {feat.title.toUpperCase()}
                </p>
                <p className="text-[9px] leading-tight opacity-70">
                  {feat.description}
                </p>
              </motion.div>
            ))}
          </div>
        </div>

        {/* Auth methods */}
        <div className="mt-4 flex items-center justify-center gap-3">
          {(
            [
              { Icon: Globe, label: "Web Auth" },
              { Icon: Fingerprint, label: "Biometric" },
              { Icon: Shield, label: "Secure" },
            ] as const
          ).map(({ Icon, label }) => (
            <div
              key={label}
              className="flex items-center gap-1.5 font-mono text-[9px] text-muted-foreground tracking-wider"
            >
              <Icon size={10} className="text-primary/60" />
              {label}
            </div>
          ))}
        </div>

        {/* Footer */}
        <p className="text-center font-mono text-[9px] text-muted-foreground mt-5 tracking-widest">
          © {new Date().getFullYear()} ·{" "}
          <a
            href={`https://caffeine.ai?utm_source=caffeine-footer&utm_medium=referral&utm_content=${encodeURIComponent(window.location.hostname)}`}
            className="hover:text-primary transition-smooth"
            target="_blank"
            rel="noopener noreferrer"
          >
            Built with love using caffeine.ai
          </a>
        </p>
      </motion.div>
    </div>
  );
}
