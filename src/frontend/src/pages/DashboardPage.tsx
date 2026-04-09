import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Activity,
  AlertTriangle,
  Brain,
  Car,
  ChevronDown,
  ChevronUp,
  Cpu,
  Leaf,
  Lock,
  Navigation,
  Radio,
  Shield,
  Siren,
  TrendingDown,
  TrendingUp,
  Wind,
  Zap,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { toast } from "sonner";
import { Layout } from "../components/Layout";
import { useAuth } from "../hooks/useAuth";
import {
  selectAIScores,
  selectAlerts,
  selectEmergencyActive,
  selectIntersections,
  selectNetworkHealth,
  selectTotalCO2,
  selectVehicles,
  useTrafficStore,
} from "../stores/trafficStore";
import type {
  AlertSeverity,
  Intersection,
  Route,
  SignalPhase,
  TrafficAlert,
} from "../types/traffic";

// ──────────────────────────────────────────────────────────
// CONSTANTS & HELPERS
// ──────────────────────────────────────────────────────────

const PHASE_COLORS: Record<SignalPhase, string> = {
  green: "oklch(0.75 0.22 140)",
  yellow: "oklch(0.78 0.18 80)",
  red: "oklch(0.65 0.22 30)",
};

const SEVERITY_CONFIG: Record<
  AlertSeverity,
  { label: string; bg: string; text: string; border: string; glow: string }
> = {
  critical: {
    label: "CRITICAL",
    bg: "bg-destructive/10",
    text: "text-destructive",
    border: "border-destructive/40",
    glow: "glow-red",
  },
  high: {
    label: "HIGH",
    bg: "bg-accent/10",
    text: "text-accent",
    border: "border-accent/40",
    glow: "glow-orange",
  },
  medium: {
    label: "MED",
    bg: "bg-chart-3/10",
    text: "text-chart-3",
    border: "border-chart-3/40",
    glow: "",
  },
  low: {
    label: "LOW",
    bg: "bg-muted/30",
    text: "text-muted-foreground",
    border: "border-border/40",
    glow: "",
  },
};

const GRID_POSITIONS = [
  "A1",
  "A2",
  "A3",
  "A4",
  "B1",
  "B2",
  "B3",
  "B4",
  "C1",
  "C2",
  "C3",
  "C4",
  "D1",
  "D2",
  "D3",
  "D4",
];

const VEHICLE_MIX = [
  { name: "Cars", value: 64, color: "oklch(0.7 0.25 255)" },
  { name: "Buses", value: 18, color: "oklch(0.75 0.22 140)" },
  { name: "Trucks", value: 12, color: "oklch(0.65 0.2 60)" },
  { name: "Emergency", value: 6, color: "oklch(0.65 0.22 30)" },
];

function formatTimestamp(ts: bigint): string {
  const ms = Number(ts);
  const diff = Date.now() - ms;
  if (diff < 60000) return `${Math.floor(diff / 1000)}s ago`;
  if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
  return `${Math.floor(diff / 3600000)}h ago`;
}

function confidenceColor(c: number): string {
  if (c >= 0.8) return "text-chart-2";
  if (c >= 0.6) return "text-accent";
  return "text-destructive";
}

// ──────────────────────────────────────────────────────────
// SHARED WIDGET SHELL
// ──────────────────────────────────────────────────────────

function Widget({
  title,
  icon,
  children,
  delay = 0,
  className = "",
  glowClass = "",
  adminOnly = false,
  isAdmin = false,
  noPad = false,
  "data-ocid": dataOcid,
}: {
  title: string;
  icon: React.ReactNode;
  children: React.ReactNode;
  delay?: number;
  className?: string;
  glowClass?: string;
  adminOnly?: boolean;
  isAdmin?: boolean;
  noPad?: boolean;
  "data-ocid"?: string;
}) {
  const locked = adminOnly && !isAdmin;
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
      className={`glass-card rounded-xl border border-primary/20 flex flex-col overflow-hidden ${glowClass} ${className}`}
      data-ocid={dataOcid}
    >
      <div className="flex items-center justify-between px-4 py-2.5 border-b border-border/30 flex-shrink-0">
        <div className="flex items-center gap-2">
          <span className="text-primary opacity-70">{icon}</span>
          <span className="font-mono text-[10px] text-foreground tracking-widest uppercase font-semibold">
            {title}
          </span>
        </div>
        {locked && (
          <div className="flex items-center gap-1.5 text-muted-foreground">
            <Lock size={10} />
            <span className="font-mono text-[9px] tracking-widest">
              ADMIN ONLY
            </span>
          </div>
        )}
      </div>
      {locked ? (
        <div className="flex-1 flex flex-col items-center justify-center gap-3 py-8 text-muted-foreground">
          <Lock size={28} className="opacity-30" />
          <span className="font-mono text-[10px] tracking-widest text-center px-4">
            ADMIN ACCESS REQUIRED
          </span>
        </div>
      ) : (
        <div className={`flex-1 overflow-hidden ${noPad ? "" : "p-3"}`}>
          {children}
        </div>
      )}
    </motion.div>
  );
}

// ──────────────────────────────────────────────────────────
// WIDGET 1 — LIVE TRAFFIC MAP
// ──────────────────────────────────────────────────────────

const GRID_COLS = 8;
const GRID_ROWS = 8;
const CELL = 42; // px per cell
const PAD = 12;

interface TooltipInfo {
  id: string;
  name: string;
  density: number;
  phase: SignalPhase;
  x: number;
  y: number;
}

function LiveTrafficMap() {
  const intersections = useTrafficStore(selectIntersections);
  const vehicles = useTrafficStore(selectVehicles);
  const emergencyActive = useTrafficStore(selectEmergencyActive);
  const [tooltip, setTooltip] = useState<TooltipInfo | null>(null);

  // Deterministically place intersections in the 8x8 grid
  const intPositions = intersections.map((int, i) => {
    const col = [1, 5, 2, 6][i % 4];
    const row = [2, 2, 5, 5][i % 4];
    return { ...int, col, row };
  });

  // Animated vehicle positions
  const [vPos, setVPos] = useState<Record<string, { x: number; y: number }>>(
    {},
  );
  useEffect(() => {
    const next: Record<string, { x: number; y: number }> = {};
    vehicles.forEach((v, i) => {
      const col = (i * 3 + 1) % GRID_COLS;
      const row = (i * 2 + 1) % GRID_ROWS;
      next[v.id] = {
        x: PAD + col * CELL + CELL / 2,
        y: PAD + row * CELL + CELL / 2,
      };
    });
    setVPos(next);
  }, [vehicles]);

  const svgW = PAD * 2 + GRID_COLS * CELL;
  const svgH = PAD * 2 + GRID_ROWS * CELL;

  return (
    <div
      className="relative w-full overflow-hidden rounded-lg"
      style={{ background: "oklch(0.1 0.01 255 / 0.5)" }}
    >
      <svg
        width="100%"
        viewBox={`0 0 ${svgW} ${svgH}`}
        style={{ display: "block" }}
        aria-label="Live traffic grid"
        role="img"
      >
        {/* Street grid */}
        {Array.from({ length: GRID_COLS + 1 }).map((_, c) => (
          <line
            key={`vcol-${c * CELL}`}
            x1={PAD + c * CELL}
            y1={PAD}
            x2={PAD + c * CELL}
            y2={PAD + GRID_ROWS * CELL}
            stroke="oklch(0.35 0.02 255 / 0.5)"
            strokeWidth={1}
          />
        ))}
        {Array.from({ length: GRID_ROWS + 1 }).map((_, r) => (
          <line
            key={`hrow-${r * CELL}`}
            x1={PAD}
            y1={PAD + r * CELL}
            x2={PAD + GRID_COLS * CELL}
            y2={PAD + r * CELL}
            stroke="oklch(0.35 0.02 255 / 0.5)"
            strokeWidth={1}
          />
        ))}

        {/* Road highlight */}
        {Array.from({ length: GRID_COLS }).flatMap((__, c) =>
          Array.from({ length: GRID_ROWS }).map((_, r) => (
            <rect
              key={`cell-${c * GRID_ROWS + r}`}
              x={PAD + c * CELL + 1}
              y={PAD + r * CELL + 1}
              width={CELL - 2}
              height={CELL - 2}
              fill="oklch(0.14 0.02 255 / 0.3)"
              rx={1}
            />
          )),
        )}

        {/* Vehicle dots */}
        {vehicles.map((v) => {
          const pos = vPos[v.id];
          if (!pos) return null;
          const color = v.isEmergency
            ? "oklch(0.65 0.22 30)"
            : v.type === "bus"
              ? "oklch(0.75 0.22 140)"
              : v.type === "truck"
                ? "oklch(0.65 0.2 60)"
                : "oklch(0.7 0.25 255)";
          return (
            <motion.circle
              key={v.id}
              cx={pos.x}
              cy={pos.y}
              r={v.isEmergency ? 5 : 3.5}
              fill={color}
              animate={{ cx: pos.x, cy: pos.y }}
              transition={{ duration: 1.8, ease: "easeInOut" }}
              style={
                v.isEmergency
                  ? { filter: `drop-shadow(0 0 4px ${color})` }
                  : undefined
              }
            />
          );
        })}

        {/* Intersection nodes */}
        {intPositions.map((int) => {
          const cx = PAD + int.col * CELL + CELL / 2;
          const cy = PAD + int.row * CELL + CELL / 2;
          const phase = int.signal.phase;
          const color = PHASE_COLORS[phase];
          const isEmergency = emergencyActive && int.congestionLevel > 80;
          return (
            <g key={int.id}>
              {/* Glow ring */}
              <circle
                cx={cx}
                cy={cy}
                r={12}
                fill={
                  isEmergency
                    ? "oklch(0.65 0.22 30 / 0.15)"
                    : `${color.replace(")", " / 0.12)")}`
                }
                stroke={
                  isEmergency
                    ? "oklch(0.65 0.22 30 / 0.6)"
                    : `${color.replace(")", " / 0.4)")}`
                }
                strokeWidth={1.5}
              />
              {/* Core dot */}
              <motion.circle
                cx={cx}
                cy={cy}
                r={6}
                fill={color}
                animate={{
                  opacity: isEmergency ? [1, 0.4, 1] : 1,
                  r: isEmergency ? [6, 8, 6] : 6,
                }}
                transition={
                  isEmergency
                    ? { duration: 0.8, repeat: Number.POSITIVE_INFINITY }
                    : {}
                }
                style={{
                  filter: `drop-shadow(0 0 6px ${color})`,
                  cursor: "pointer",
                }}
                onMouseEnter={() =>
                  setTooltip({
                    id: int.id,
                    name: int.name,
                    density: int.congestionLevel,
                    phase,
                    x: cx,
                    y: cy,
                  })
                }
                onMouseLeave={() => setTooltip(null)}
              />
              {/* Vehicle count badge */}
              {int.vehicleCount > 0 && (
                <g>
                  <rect
                    x={cx + 7}
                    y={cy - 14}
                    width={22}
                    height={11}
                    rx={5}
                    fill="oklch(0.16 0 0 / 0.85)"
                    stroke="oklch(0.7 0.25 255 / 0.4)"
                    strokeWidth={0.5}
                  />
                  <text
                    x={cx + 18}
                    y={cy - 5}
                    textAnchor="middle"
                    fontSize={7}
                    fontFamily="JetBrains Mono"
                    fill="oklch(0.7 0.25 255)"
                  >
                    {int.vehicleCount}
                  </text>
                </g>
              )}
            </g>
          );
        })}

        {/* SVG Tooltip */}
        {tooltip && (
          <g>
            <rect
              x={Math.min(tooltip.x + 14, svgW - 110)}
              y={tooltip.y - 38}
              width={108}
              height={48}
              rx={4}
              fill="oklch(0.14 0.01 255 / 0.95)"
              stroke="oklch(0.7 0.25 255 / 0.5)"
              strokeWidth={0.8}
            />
            <text
              x={Math.min(tooltip.x + 18, svgW - 106)}
              y={tooltip.y - 24}
              fontSize={7}
              fontFamily="JetBrains Mono"
              fill="oklch(0.7 0.25 255)"
            >
              {tooltip.name.slice(0, 18)}
            </text>
            <text
              x={Math.min(tooltip.x + 18, svgW - 106)}
              y={tooltip.y - 13}
              fontSize={7}
              fontFamily="JetBrains Mono"
              fill="oklch(0.75 0 0)"
            >
              {`Density: ${tooltip.density}%  Phase: ${tooltip.phase.toUpperCase()}`}
            </text>
          </g>
        )}
      </svg>

      {/* Legend */}
      <div className="absolute bottom-2 right-2 flex gap-2">
        {(["green", "yellow", "red"] as SignalPhase[]).map((p) => (
          <div key={p} className="flex items-center gap-1">
            <div
              className="w-2 h-2 rounded-full"
              style={{
                background: PHASE_COLORS[p],
                boxShadow: `0 0 4px ${PHASE_COLORS[p]}`,
              }}
            />
            <span className="font-mono text-[8px] text-muted-foreground uppercase">
              {p}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ──────────────────────────────────────────────────────────
// WIDGET 2 — SIGNAL CONTROL PANEL (ADMIN)
// ──────────────────────────────────────────────────────────

function SignalControlPanel() {
  const intersections = useTrafficStore(selectIntersections);
  const aiScores = useTrafficStore(selectAIScores);
  const [overrideId, setOverrideId] = useState<string | null>(null);
  const [overrideTiming, setOverrideTiming] = useState("");

  const handleOverride = (id: string) => {
    if (overrideTiming && !Number.isNaN(Number(overrideTiming))) {
      toast.success(`Signal ${id} timing set to ${overrideTiming}s`);
      setOverrideId(null);
      setOverrideTiming("");
    }
  };

  const scoreMap = new Map(aiScores.map((s) => [s.intersectionId, s]));

  return (
    <div className="overflow-auto max-h-[260px]">
      <table className="w-full text-xs">
        <thead className="sticky top-0 bg-card/80 backdrop-blur-sm">
          <tr className="border-b border-border/30">
            {["ID", "Phase", "Green(s)", "Vehicles", "AI Rec.", "Action"].map(
              (h) => (
                <th
                  key={h}
                  className="px-3 py-2 text-left font-mono text-[9px] text-muted-foreground tracking-widest uppercase whitespace-nowrap"
                >
                  {h}
                </th>
              ),
            )}
          </tr>
        </thead>
        <tbody>
          {intersections.map((int, i) => {
            const ai = scoreMap.get(int.id);
            return (
              <motion.tr
                key={int.id}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.06 }}
                className="border-b border-border/10 hover:bg-muted/10 transition-smooth"
                data-ocid={`signal-row-${int.id}`}
              >
                <td className="px-3 py-2 font-mono text-[10px] text-muted-foreground">
                  {int.id.toUpperCase()}
                </td>
                <td className="px-3 py-2">
                  <span
                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-mono font-semibold"
                    style={{
                      color: PHASE_COLORS[int.signal.phase],
                      background: `${PHASE_COLORS[int.signal.phase].replace(")", " / 0.12)")}`,
                      border: `1px solid ${PHASE_COLORS[int.signal.phase].replace(")", " / 0.3)")}`,
                    }}
                  >
                    <span
                      className="w-1.5 h-1.5 rounded-full"
                      style={{ background: PHASE_COLORS[int.signal.phase] }}
                    />
                    {int.signal.phase.toUpperCase()}
                  </span>
                </td>
                <td className="px-3 py-2 font-mono text-right text-foreground">
                  {int.signal.timing}
                </td>
                <td className="px-3 py-2 font-mono text-right text-foreground">
                  {int.vehicleCount}
                </td>
                <td className="px-3 py-2">
                  {ai ? (
                    <div className="flex items-center gap-1.5">
                      {int.signal.aiOptimized && (
                        <Badge className="font-mono text-[8px] bg-chart-2/10 text-chart-2 border border-chart-2/30 px-1 py-0 h-auto tracking-widest">
                          AI
                        </Badge>
                      )}
                      <span
                        className={`font-mono text-[10px] ${confidenceColor(ai.confidence)}`}
                      >
                        {ai.recommendedTiming}s ·{" "}
                        {Math.round(ai.confidence * 100)}%
                      </span>
                    </div>
                  ) : (
                    <span className="text-muted-foreground font-mono text-[10px]">
                      —
                    </span>
                  )}
                </td>
                <td className="px-3 py-2">
                  {overrideId === int.id ? (
                    <div className="flex items-center gap-1">
                      <Input
                        className="h-6 w-14 text-[10px] font-mono px-1.5"
                        placeholder="sec"
                        value={overrideTiming}
                        onChange={(e) => setOverrideTiming(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") handleOverride(int.id);
                          if (e.key === "Escape") setOverrideId(null);
                        }}
                        autoFocus
                        data-ocid={`override-input-${int.id}`}
                      />
                      <Button
                        size="icon"
                        className="h-6 w-6"
                        onClick={() => handleOverride(int.id)}
                        data-ocid={`override-confirm-${int.id}`}
                      >
                        <Zap size={10} />
                      </Button>
                    </div>
                  ) : (
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-6 px-2 font-mono text-[9px] tracking-widest border-primary/30 text-primary hover:border-primary hover:glow-cyan transition-smooth"
                      onClick={() => {
                        setOverrideId(int.id);
                        setOverrideTiming("");
                      }}
                      data-ocid={`override-btn-${int.id}`}
                    >
                      OVERRIDE
                    </Button>
                  )}
                </td>
              </motion.tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

// ──────────────────────────────────────────────────────────
// WIDGET 3 — AI DECISION LOG
// ──────────────────────────────────────────────────────────

interface AILogEntry {
  id: string;
  intersectionId: string;
  action: string;
  confidence: number;
  timestamp: number;
  timingDelta: number;
}

function useAILog(): AILogEntry[] {
  const aiScores = useTrafficStore(selectAIScores);
  const [log, setLog] = useState<AILogEntry[]>([]);

  useEffect(() => {
    if (aiScores.length === 0) return;
    const newEntries: AILogEntry[] = aiScores.slice(0, 2).map((s) => ({
      id: `${s.intersectionId}-${Date.now()}`,
      intersectionId: s.intersectionId,
      action: `Set timing → ${s.recommendedTiming}s`,
      confidence: s.confidence,
      timestamp: Date.now(),
      timingDelta: s.recommendedTiming - (30 + Math.floor(Math.random() * 20)),
    }));
    setLog((prev) => [...newEntries, ...prev].slice(0, 10));
  }, [aiScores]);

  return log;
}

function AIDecisionLog() {
  const log = useAILog();

  return (
    <div className="space-y-1.5 max-h-[220px] overflow-y-auto pr-1">
      <AnimatePresence>
        {log.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-8 text-muted-foreground gap-2">
            <Cpu size={20} className="opacity-30 animate-pulse" />
            <span className="font-mono text-[9px] tracking-widest">
              WAITING FOR AI...
            </span>
          </div>
        ) : (
          log.map((entry) => (
            <motion.div
              key={entry.id}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              transition={{ duration: 0.3 }}
              className="flex items-start gap-2.5 p-2 rounded-md bg-muted/10 border border-border/20 hover:bg-muted/20 transition-smooth"
              data-ocid={`ai-log-${entry.id}`}
            >
              <div
                className="w-1.5 h-1.5 rounded-full mt-1.5 flex-shrink-0"
                style={{
                  background:
                    entry.confidence >= 0.8
                      ? "oklch(0.75 0.22 140)"
                      : entry.confidence >= 0.6
                        ? "oklch(0.65 0.2 60)"
                        : "oklch(0.65 0.22 30)",
                  boxShadow: `0 0 6px ${
                    entry.confidence >= 0.8
                      ? "oklch(0.75 0.22 140 / 0.6)"
                      : entry.confidence >= 0.6
                        ? "oklch(0.65 0.2 60 / 0.6)"
                        : "oklch(0.65 0.22 30 / 0.6)"
                  }`,
                }}
              />
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-1 mb-0.5">
                  <span className="font-mono text-[9px] text-primary tracking-widest">
                    {entry.intersectionId.toUpperCase()}
                  </span>
                  <span className="font-mono text-[8px] text-muted-foreground">
                    {formatTimestamp(BigInt(entry.timestamp))}
                  </span>
                </div>
                <div className="font-mono text-[10px] text-foreground truncate">
                  {entry.action}
                </div>
                <div className="flex items-center gap-2 mt-0.5">
                  <span
                    className={`font-mono text-[9px] ${confidenceColor(entry.confidence)}`}
                  >
                    {Math.round(entry.confidence * 100)}% conf.
                  </span>
                  <span
                    className={`font-mono text-[9px] flex items-center gap-0.5 ${
                      entry.timingDelta >= 0
                        ? "text-chart-2"
                        : "text-destructive"
                    }`}
                  >
                    {entry.timingDelta >= 0 ? (
                      <TrendingUp size={9} />
                    ) : (
                      <TrendingDown size={9} />
                    )}
                    {entry.timingDelta >= 0 ? "+" : ""}
                    {entry.timingDelta}s
                  </span>
                </div>
              </div>
            </motion.div>
          ))
        )}
      </AnimatePresence>
    </div>
  );
}

// ──────────────────────────────────────────────────────────
// WIDGET 4 — CARBON EMISSION TRACKER
// ──────────────────────────────────────────────────────────

function useCO2History(totalCO2: number) {
  const [history, setHistory] = useState<{ t: number; co2: number }[]>([]);
  const tick = useRef(0);
  useEffect(() => {
    tick.current += 1;
    setHistory((prev) => {
      const next = [
        ...prev,
        { t: tick.current, co2: Math.round(totalCO2) },
      ].slice(-10);
      return next;
    });
  }, [totalCO2]);
  return history;
}

function CarbonTracker() {
  const totalCO2 = useTrafficStore(selectTotalCO2);
  const history = useCO2History(totalCO2);
  const baseline = 3200;
  const saved = Math.max(0, baseline - totalCO2);
  const trend =
    history.length >= 2
      ? history[history.length - 1].co2 - history[history.length - 2].co2
      : 0;

  return (
    <div className="space-y-3">
      {/* Big CO2 number */}
      <div className="flex items-end justify-between">
        <div>
          <div className="flex items-end gap-2">
            <motion.span
              key={totalCO2}
              initial={{ opacity: 0.5, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="font-display font-bold text-3xl text-chart-2"
              style={{ textShadow: "0 0 20px oklch(0.75 0.22 140 / 0.5)" }}
            >
              {(totalCO2 / 1000).toFixed(2)}
            </motion.span>
            <span className="font-mono text-xs text-muted-foreground mb-1">
              t CO₂
            </span>
            {trend !== 0 && (
              <span
                className={`font-mono text-[10px] mb-1 flex items-center gap-0.5 ${
                  trend > 0 ? "text-destructive" : "text-chart-2"
                }`}
              >
                {trend > 0 ? (
                  <TrendingUp size={10} />
                ) : (
                  <TrendingDown size={10} />
                )}
                {trend > 0 ? "+" : ""}
                {trend}
              </span>
            )}
          </div>
          <div className="font-mono text-[9px] text-muted-foreground tracking-widest mt-0.5">
            REAL-TIME EMISSIONS
          </div>
        </div>
        <div className="text-right">
          <div className="font-mono text-[10px] text-chart-2 font-semibold">
            {(saved / 1000).toFixed(2)}t
          </div>
          <div className="font-mono text-[9px] text-muted-foreground tracking-widest">
            SAVED VS BASELINE
          </div>
        </div>
      </div>

      {/* Area chart */}
      <ResponsiveContainer width="100%" height={70}>
        <AreaChart
          data={history}
          margin={{ top: 2, right: 2, bottom: 2, left: 2 }}
        >
          <defs>
            <linearGradient id="co2Grad" x1="0" y1="0" x2="0" y2="1">
              <stop
                offset="5%"
                stopColor="oklch(0.75 0.22 140)"
                stopOpacity={0.3}
              />
              <stop
                offset="95%"
                stopColor="oklch(0.75 0.22 140)"
                stopOpacity={0}
              />
            </linearGradient>
          </defs>
          <XAxis hide />
          <YAxis hide />
          <Tooltip
            contentStyle={{
              background: "oklch(0.16 0 0 / 0.9)",
              border: "1px solid oklch(0.75 0.22 140 / 0.3)",
              fontSize: 10,
              fontFamily: "JetBrains Mono",
            }}
            formatter={(v: number) => [`${v} g`, "CO₂"]}
          />
          <Area
            type="monotone"
            dataKey="co2"
            stroke="oklch(0.75 0.22 140)"
            strokeWidth={1.5}
            fill="url(#co2Grad)"
          />
        </AreaChart>
      </ResponsiveContainer>

      {/* Donut breakdown */}
      <div className="flex items-center gap-2">
        <ResponsiveContainer width={72} height={72}>
          <PieChart>
            <Pie
              data={VEHICLE_MIX}
              cx="50%"
              cy="50%"
              innerRadius={22}
              outerRadius={34}
              dataKey="value"
              strokeWidth={0}
            >
              {VEHICLE_MIX.map((v) => (
                <Cell key={v.name} fill={v.color} />
              ))}
            </Pie>
          </PieChart>
        </ResponsiveContainer>
        <div className="flex-1 grid grid-cols-2 gap-x-3 gap-y-0.5">
          {VEHICLE_MIX.map((v) => (
            <div
              key={v.name}
              className="flex items-center gap-1 font-mono text-[9px] text-muted-foreground"
            >
              <div
                className="w-1.5 h-1.5 rounded-sm flex-shrink-0"
                style={{ background: v.color }}
              />
              <span>
                {v.name} {v.value}%
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ──────────────────────────────────────────────────────────
// WIDGET 5 — ROUTE SUGGESTIONS
// ──────────────────────────────────────────────────────────

const MOCK_ROUTES: Route[] = [
  {
    id: "r-fast",
    name: "Fast Route",
    from: "A1",
    to: "D4",
    estimatedTime: 8,
    distance: 4.2,
    congestionLevel: 45,
    recommended: false,
    co2Estimate: 420,
  },
  {
    id: "r-eco",
    name: "Eco Route",
    from: "A1",
    to: "D4",
    estimatedTime: 12,
    distance: 3.8,
    congestionLevel: 22,
    recommended: true,
    co2Estimate: 280,
  },
  {
    id: "r-balanced",
    name: "Balanced Route",
    from: "A1",
    to: "D4",
    estimatedTime: 10,
    distance: 4.0,
    congestionLevel: 35,
    recommended: false,
    co2Estimate: 350,
  },
];

const ROUTE_ICON = {
  "Fast Route": Zap,
  "Eco Route": Leaf,
  "Balanced Route": Activity,
};

function RouteSuggestions() {
  const [origin, setOrigin] = useState("A1");
  const [dest, setDest] = useState("D4");
  const [routes, setRoutes] = useState<Route[]>([]);
  const [loading, setLoading] = useState(false);

  const suggest = useCallback(async () => {
    if (!origin || !dest || origin === dest) return;
    setLoading(true);
    await new Promise((r) => setTimeout(r, 600));
    setRoutes(
      MOCK_ROUTES.map((r) => ({
        ...r,
        from: origin,
        to: dest,
        estimatedTime: r.estimatedTime + Math.floor(Math.random() * 3),
        congestionLevel: r.congestionLevel + Math.floor(Math.random() * 10),
      })),
    );
    setLoading(false);
  }, [origin, dest]);

  const RouteIcon = ({ name }: { name: string }) => {
    const Icon = ROUTE_ICON[name as keyof typeof ROUTE_ICON] ?? Navigation;
    return <Icon size={12} />;
  };

  return (
    <div className="space-y-2.5">
      <div className="flex gap-2">
        <Select value={origin} onValueChange={setOrigin}>
          <SelectTrigger
            className="flex-1 h-7 text-[10px] font-mono"
            data-ocid="route-origin"
          >
            <SelectValue placeholder="Origin" />
          </SelectTrigger>
          <SelectContent>
            {GRID_POSITIONS.map((p) => (
              <SelectItem key={p} value={p} className="font-mono text-[10px]">
                {p}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={dest} onValueChange={setDest}>
          <SelectTrigger
            className="flex-1 h-7 text-[10px] font-mono"
            data-ocid="route-dest"
          >
            <SelectValue placeholder="Destination" />
          </SelectTrigger>
          <SelectContent>
            {GRID_POSITIONS.map((p) => (
              <SelectItem key={p} value={p} className="font-mono text-[10px]">
                {p}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button
          size="sm"
          className="h-7 px-2 font-mono text-[9px] tracking-widest"
          onClick={suggest}
          disabled={loading || origin === dest}
          data-ocid="route-suggest-btn"
        >
          {loading ? <Radio size={10} className="animate-spin" /> : "GO"}
        </Button>
      </div>

      <AnimatePresence mode="wait">
        {routes.length === 0 ? (
          <motion.div
            key="empty"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="flex flex-col items-center justify-center py-6 text-muted-foreground gap-2"
          >
            <Navigation size={18} className="opacity-30" />
            <span className="font-mono text-[9px] tracking-widest">
              SELECT ORIGIN & DESTINATION
            </span>
          </motion.div>
        ) : (
          <motion.div
            key="routes"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="space-y-2"
          >
            {routes.map((r, i) => (
              <motion.div
                key={r.id}
                initial={{ opacity: 0, x: -12 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.1 }}
                className={`p-2.5 rounded-lg border transition-smooth cursor-pointer hover:bg-muted/10 ${
                  r.recommended
                    ? "border-chart-2/40 bg-chart-2/5 glow-green"
                    : "border-border/30"
                }`}
                data-ocid={`route-card-${r.id}`}
              >
                <div className="flex items-center justify-between mb-1.5">
                  <div className="flex items-center gap-1.5">
                    <span
                      className={
                        r.recommended ? "text-chart-2" : "text-primary"
                      }
                    >
                      <RouteIcon name={r.name} />
                    </span>
                    <span className="font-mono text-[10px] font-semibold text-foreground tracking-widest">
                      {r.name.toUpperCase()}
                    </span>
                    {r.recommended && (
                      <Badge className="font-mono text-[8px] bg-chart-2/10 text-chart-2 border border-chart-2/30 px-1 py-0 h-4 tracking-widest">
                        BEST
                      </Badge>
                    )}
                  </div>
                  <span className="font-mono text-[10px] text-primary">
                    {r.estimatedTime} min
                  </span>
                </div>
                <div className="flex items-center justify-between mb-1 font-mono text-[9px] text-muted-foreground">
                  <span>
                    {r.distance} km · {r.co2Estimate}g CO₂
                  </span>
                  <span>{r.congestionLevel}% congestion</span>
                </div>
                <div className="h-1 rounded-full bg-muted/30">
                  <motion.div
                    className="h-full rounded-full"
                    initial={{ width: 0 }}
                    animate={{ width: `${r.congestionLevel}%` }}
                    transition={{ delay: i * 0.1 + 0.2, duration: 0.5 }}
                    style={{
                      background:
                        r.congestionLevel > 70
                          ? "oklch(0.65 0.22 30)"
                          : r.congestionLevel > 40
                            ? "oklch(0.65 0.2 60)"
                            : "oklch(0.75 0.22 140)",
                    }}
                  />
                </div>
              </motion.div>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ──────────────────────────────────────────────────────────
// WIDGET 6 — TRAFFIC ALERTS
// ──────────────────────────────────────────────────────────

function TrafficAlertsPanel() {
  const alerts = useTrafficStore(selectAlerts);
  const [dismissed, setDismissed] = useState<Set<string>>(new Set());
  const prevLen = useRef(alerts.length);

  useEffect(() => {
    if (alerts.length > prevLen.current) {
      const newest = alerts[0];
      if (newest && !newest.resolved) {
        toast.error(`Alert: ${newest.location}`, {
          description: newest.message,
          duration: 5000,
        });
      }
    }
    prevLen.current = alerts.length;
  }, [alerts]);

  const visible = alerts.filter((a) => !dismissed.has(a.id));

  return (
    <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1">
      <AnimatePresence>
        {visible.length === 0 ? (
          <motion.div
            key="empty"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex flex-col items-center justify-center py-8 text-muted-foreground gap-2"
          >
            <Zap size={18} className="text-chart-2 opacity-60" />
            <span className="font-mono text-[9px] tracking-widest">
              ALL CLEAR
            </span>
          </motion.div>
        ) : (
          visible.map((alert) => {
            const cfg = SEVERITY_CONFIG[alert.severity];
            return (
              <motion.div
                key={alert.id}
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, x: 40, height: 0 }}
                transition={{ duration: 0.2 }}
                className={`flex items-start gap-2.5 p-2.5 rounded-lg border ${cfg.bg} ${cfg.border} transition-smooth group`}
                data-ocid={`alert-${alert.id}`}
              >
                <Badge
                  className={`font-mono text-[8px] tracking-widest shrink-0 ${cfg.bg} ${cfg.text} border ${cfg.border} px-1.5 py-0 h-auto mt-0.5`}
                >
                  {cfg.label}
                </Badge>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-1 mb-0.5">
                    <span
                      className={`font-mono text-[9px] font-semibold ${cfg.text} tracking-widest truncate`}
                    >
                      {alert.location}
                    </span>
                    <span className="font-mono text-[8px] text-muted-foreground whitespace-nowrap">
                      {formatTimestamp(alert.timestamp)}
                    </span>
                  </div>
                  <p className="font-mono text-[9px] text-foreground leading-tight line-clamp-2">
                    {alert.message}
                  </p>
                </div>
                <button
                  type="button"
                  className="opacity-0 group-hover:opacity-100 transition-smooth text-muted-foreground hover:text-foreground flex-shrink-0"
                  onClick={() =>
                    setDismissed((prev) => new Set([...prev, alert.id]))
                  }
                  aria-label="Dismiss alert"
                  data-ocid={`dismiss-alert-${alert.id}`}
                >
                  <AlertTriangle size={12} />
                </button>
              </motion.div>
            );
          })
        )}
      </AnimatePresence>
    </div>
  );
}

// ──────────────────────────────────────────────────────────
// WIDGET 7 — EMERGENCY CONTROL (ADMIN)
// ──────────────────────────────────────────────────────────

function EmergencyControl() {
  const emergencyActive = useTrafficStore(selectEmergencyActive);
  const setEmergencyActive = useTrafficStore((s) => s.setEmergencyActive);
  const intersections = useTrafficStore(selectIntersections);
  const affectedCount = intersections.filter(
    (i) => i.congestionLevel > 75,
  ).length;
  const [isPending, setIsPending] = useState(false);

  const handleActivate = async () => {
    setIsPending(true);
    try {
      // Optimistically update store so UI reflects change immediately
      setEmergencyActive(true);
      // Simulate canister call — replace with: await actor.activateEmergency()
      await new Promise<void>((resolve) => setTimeout(resolve, 400));
      toast.error("EMERGENCY MODE ACTIVATED", {
        description: `${affectedCount} intersections switched to emergency priority`,
        duration: 6000,
      });
    } catch (err) {
      // Roll back on failure
      setEmergencyActive(false);
      toast.error("Failed to activate emergency mode", {
        description:
          err instanceof Error ? err.message : "Canister call failed",
        duration: 5000,
      });
    } finally {
      setIsPending(false);
    }
  };

  const handleDeactivate = async () => {
    setIsPending(true);
    try {
      setEmergencyActive(false);
      // Simulate canister call — replace with: await actor.deactivateEmergency()
      await new Promise<void>((resolve) => setTimeout(resolve, 400));
      toast.success("Emergency mode deactivated", {
        description: "All signals returning to AI-optimized state",
        duration: 4000,
      });
    } catch (err) {
      setEmergencyActive(true);
      toast.error("Failed to deactivate emergency mode", {
        description:
          err instanceof Error ? err.message : "Canister call failed",
        duration: 5000,
      });
    } finally {
      setIsPending(false);
    }
  };

  return (
    <div className="flex flex-col items-center gap-4 py-2">
      {/* Big status indicator */}
      <motion.div
        animate={
          emergencyActive
            ? {
                boxShadow: [
                  "0 0 20px oklch(0.65 0.22 30 / 0.6)",
                  "0 0 40px oklch(0.65 0.22 30 / 0.8)",
                  "0 0 20px oklch(0.65 0.22 30 / 0.6)",
                ],
              }
            : { boxShadow: "0 0 0px transparent" }
        }
        transition={{ duration: 0.8, repeat: Number.POSITIVE_INFINITY }}
        className={`relative w-20 h-20 rounded-full flex items-center justify-center border-2 transition-smooth ${
          emergencyActive
            ? "bg-destructive/20 border-destructive"
            : "bg-muted/20 border-border/40"
        }`}
        data-ocid="emergency-status"
      >
        <Siren
          size={32}
          className={
            emergencyActive ? "text-destructive" : "text-muted-foreground"
          }
        />
        {emergencyActive && (
          <motion.div
            className="absolute inset-0 rounded-full border border-destructive/40"
            animate={{ scale: [1, 1.4, 1.4], opacity: [0.6, 0, 0] }}
            transition={{ duration: 1.2, repeat: Number.POSITIVE_INFINITY }}
          />
        )}
      </motion.div>

      <div className="text-center">
        {emergencyActive ? (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="font-mono text-xs font-bold text-destructive tracking-widest"
            style={{ textShadow: "0 0 12px oklch(0.65 0.22 30 / 0.8)" }}
          >
            EMERGENCY MODE ACTIVE
          </motion.div>
        ) : (
          <div className="font-mono text-[10px] text-muted-foreground tracking-widest">
            SYSTEM NOMINAL
          </div>
        )}
        <div className="font-mono text-[9px] text-muted-foreground mt-1">
          {affectedCount} intersections affected
        </div>
      </div>

      {/* Controls */}
      <div className="flex gap-2 w-full">
        <Button
          variant="outline"
          className="flex-1 h-8 font-mono text-[9px] tracking-widest border-destructive/40 text-destructive hover:bg-destructive/10 hover:border-destructive transition-smooth"
          onClick={handleActivate}
          disabled={emergencyActive || isPending}
          data-ocid="emergency-activate"
        >
          <Siren size={10} className="mr-1.5" />
          ACTIVATE
        </Button>
        <Button
          variant="outline"
          className="flex-1 h-8 font-mono text-[9px] tracking-widest border-chart-2/40 text-chart-2 hover:bg-chart-2/10 hover:border-chart-2 transition-smooth"
          onClick={handleDeactivate}
          disabled={!emergencyActive || isPending}
          data-ocid="emergency-deactivate"
        >
          <Shield size={10} className="mr-1.5" />
          DEACTIVATE
        </Button>
      </div>
    </div>
  );
}

// ──────────────────────────────────────────────────────────
// WIDGET 8 — SYSTEM STATS
// ──────────────────────────────────────────────────────────

function useVehicleHistory(count: number) {
  const [hist, setHist] = useState<{ t: number; v: number }[]>([]);
  const tick = useRef(0);
  useEffect(() => {
    tick.current += 1;
    setHist((prev) => [...prev, { t: tick.current, v: count }].slice(-8));
  }, [count]);
  return hist;
}

function SystemStats() {
  const intersections = useTrafficStore(selectIntersections);
  const alerts = useTrafficStore(selectAlerts);
  const networkHealth = useTrafficStore(selectNetworkHealth);
  const aiScores = useTrafficStore(selectAIScores);

  const totalVehicles = intersections.reduce((a, i) => a + i.vehicleCount, 0);
  const alertsToday = alerts.filter((a) => !a.resolved).length;
  const optimizations = aiScores.filter((s) => s.confidence > 0.75).length;
  const vehicleHist = useVehicleHistory(totalVehicles);

  const stats = [
    {
      label: "Active Vehicles",
      value: totalVehicles,
      icon: <Car size={12} />,
      glow: "text-primary",
    },
    {
      label: "Network Health",
      value: `${networkHealth}%`,
      icon: <Activity size={12} />,
      glow: "text-chart-2",
    },
    {
      label: "AI Optimizations",
      value: optimizations,
      icon: <Brain size={12} />,
      glow: "text-primary",
    },
    {
      label: "Alerts Today",
      value: alertsToday,
      icon: <AlertTriangle size={12} />,
      glow: alertsToday > 0 ? "text-destructive" : "text-chart-2",
    },
  ];

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2">
        {stats.map((s, i) => (
          <motion.div
            key={s.label}
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: i * 0.05 }}
            className="p-2.5 rounded-lg bg-muted/10 border border-border/20 hover:bg-muted/20 transition-smooth"
            data-ocid={`stat-${s.label.toLowerCase().replace(/\s+/g, "-")}`}
          >
            <div className="flex items-center gap-1.5 mb-1">
              <span className={s.glow}>{s.icon}</span>
              <span className="font-mono text-[8px] text-muted-foreground tracking-widest uppercase truncate">
                {s.label}
              </span>
            </div>
            <motion.div
              key={String(s.value)}
              initial={{ opacity: 0.6, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              className={`font-display font-bold text-xl ${s.glow}`}
            >
              {s.value}
            </motion.div>
          </motion.div>
        ))}
      </div>

      {/* Mini bar chart */}
      <div>
        <div className="font-mono text-[9px] text-muted-foreground tracking-widest mb-1.5">
          VEHICLE TREND
        </div>
        <ResponsiveContainer width="100%" height={60}>
          <BarChart data={vehicleHist} barSize={12}>
            <XAxis hide />
            <YAxis hide />
            <Tooltip
              contentStyle={{
                background: "oklch(0.16 0 0 / 0.9)",
                border: "1px solid oklch(0.7 0.25 255 / 0.3)",
                fontSize: 10,
                fontFamily: "JetBrains Mono",
              }}
              formatter={(v: number) => [v, "Vehicles"]}
            />
            <Bar dataKey="v" radius={[2, 2, 0, 0]}>
              {vehicleHist.map((_, idx) => (
                <Cell
                  // biome-ignore lint/suspicious/noArrayIndexKey: sequential bar chart cells
                  key={idx}
                  fill={`oklch(0.7 0.25 255 / ${0.4 + idx * 0.08})`}
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

// ──────────────────────────────────────────────────────────
// MAIN DASHBOARD PAGE
// ──────────────────────────────────────────────────────────

export default function DashboardPage() {
  const { role } = useAuth();
  const isAdmin = role === "admin";
  const isLoading = useTrafficStore((s) => s.isLoading);
  const emergencyActive = useTrafficStore(selectEmergencyActive);
  const networkHealth = useTrafficStore(selectNetworkHealth);

  if (isLoading) {
    return (
      <Layout>
        <div className="p-4 md:p-5 space-y-4">
          <Skeleton className="h-8 w-64 rounded-lg" />
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {Array.from({ length: 6 }).map((_, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: static skeleton placeholders
              <Skeleton key={i} className="h-64 rounded-xl" />
            ))}
          </div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="p-3 md:p-4 space-y-3 min-h-full">
        {/* ── Page header ── */}
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div>
            <h1 className="font-display font-bold text-lg tracking-wider text-foreground">
              Smart Control Center
            </h1>
            <div className="flex items-center gap-2 mt-0.5 flex-wrap">
              <Radio size={10} className="text-primary animate-pulse" />
              <span className="font-mono text-[9px] text-primary tracking-widest">
                LIVE · NEO-TOKYO SEC A-4
              </span>
              {emergencyActive && (
                <Badge
                  variant="destructive"
                  className="font-mono text-[9px] tracking-widest animate-pulse"
                >
                  ⚠ EMERGENCY ACTIVE
                </Badge>
              )}
              {isAdmin && (
                <Badge
                  variant="outline"
                  className="font-mono text-[9px] tracking-widest border-primary/40 text-primary"
                >
                  ADMIN
                </Badge>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-chart-2/10 border border-chart-2/30">
              <Wind size={10} className="text-chart-2" />
              <span className="font-mono text-[9px] text-chart-2 tracking-widest">
                NETWORK: {networkHealth}%
              </span>
            </div>
          </div>
        </div>

        {/* ── ROW 1: Traffic Map (wide) + Signal Control ── */}
        <div className="grid grid-cols-1 xl:grid-cols-5 gap-3">
          {/* Widget 1 — Live Traffic Map */}
          <Widget
            title="Live Traffic Grid"
            icon={<Activity size={12} />}
            delay={0.05}
            className="xl:col-span-3"
            data-ocid="widget-traffic-map"
          >
            <LiveTrafficMap />
          </Widget>

          {/* Widget 2 — Signal Control Panel */}
          <Widget
            title="Signal Control"
            icon={<Cpu size={12} />}
            delay={0.1}
            className="xl:col-span-2"
            adminOnly
            isAdmin={isAdmin}
            noPad
            data-ocid="widget-signal-control"
          >
            <SignalControlPanel />
          </Widget>
        </div>

        {/* ── ROW 2: AI Log + Carbon Tracker + Route Suggestions ── */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {/* Widget 3 — AI Decision Log */}
          <Widget
            title="AI Decision Log"
            icon={<Brain size={12} />}
            delay={0.15}
            data-ocid="widget-ai-log"
          >
            <AIDecisionLog />
          </Widget>

          {/* Widget 4 — Carbon Emission Tracker */}
          <Widget
            title="Carbon Emissions"
            icon={<Leaf size={12} />}
            delay={0.2}
            glowClass="glow-green"
            data-ocid="widget-carbon"
          >
            <CarbonTracker />
          </Widget>

          {/* Widget 5 — Route Suggestions */}
          <Widget
            title="Route Suggestions"
            icon={<Navigation size={12} />}
            delay={0.25}
            data-ocid="widget-routes"
          >
            <RouteSuggestions />
          </Widget>
        </div>

        {/* ── ROW 3: Alerts + Emergency Control + System Stats ── */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {/* Widget 6 — Traffic Alerts */}
          <Widget
            title="Traffic Alerts"
            icon={<AlertTriangle size={12} />}
            delay={0.3}
            data-ocid="widget-alerts"
          >
            <TrafficAlertsPanel />
          </Widget>

          {/* Widget 7 — Emergency Control */}
          <Widget
            title="Emergency Priority"
            icon={<Siren size={12} />}
            delay={0.35}
            glowClass={emergencyActive ? "glow-red border-destructive/40" : ""}
            adminOnly
            isAdmin={isAdmin}
            data-ocid="widget-emergency"
          >
            <EmergencyControl />
          </Widget>

          {/* Widget 8 — System Stats */}
          <Widget
            title="System Stats"
            icon={<ChevronUp size={12} />}
            delay={0.4}
            data-ocid="widget-stats"
          >
            <SystemStats />
          </Widget>
        </div>

        {/* Footer */}
        <div className="pt-1 pb-3 text-center">
          <a
            href={`https://caffeine.ai?utm_source=caffeine-footer&utm_medium=referral&utm_content=${encodeURIComponent(window.location.hostname)}`}
            className="font-mono text-[9px] text-muted-foreground hover:text-primary transition-smooth tracking-widest"
            target="_blank"
            rel="noopener noreferrer"
          >
            © {new Date().getFullYear()} · Built with love using caffeine.ai
          </a>
        </div>
      </div>
    </Layout>
  );
}
