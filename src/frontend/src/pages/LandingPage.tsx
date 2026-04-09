import { useNavigate } from "@tanstack/react-router";
import {
  Activity,
  Ambulance,
  ArrowRight,
  Brain,
  ChevronRight,
  Leaf,
  Radio,
  Shield,
  TrafficCone,
} from "lucide-react";
import { motion, useInView } from "motion/react";
import { useEffect, useRef, useState } from "react";

// ─── Canvas: Animated City Grid ──────────────────────────────────────────────
function CityGridCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animFrame: number;
    let time = 0;
    const COLS = 14;
    const ROWS = 9;

    type Vehicle = {
      x: number;
      y: number;
      tx: number;
      ty: number;
      t: number;
      speed: number;
      hue: string;
    };

    const vehicles: Vehicle[] = Array.from({ length: 32 }, () => {
      const c = Math.floor(Math.random() * COLS);
      const r = Math.floor(Math.random() * ROWS);
      const tc = Math.max(
        0,
        Math.min(COLS - 1, c + (Math.random() > 0.5 ? 1 : -1)),
      );
      return {
        x: c,
        y: r,
        tx: tc === c ? c : tc,
        ty: tc === c ? Math.max(0, Math.min(ROWS - 1, r + 1)) : r,
        t: Math.random(),
        speed: 0.003 + Math.random() * 0.007,
        hue:
          Math.random() > 0.55
            ? "0.7 0.25 255"
            : Math.random() > 0.5
              ? "0.75 0.22 140"
              : "0.65 0.2 60",
      };
    });

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener("resize", resize);

    function draw() {
      if (!ctx || !canvas) return;
      time += 0.004;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      const px = canvas.width * 0.06;
      const py = canvas.height * 0.08;
      const cw = (canvas.width - px * 2) / (COLS - 1);
      const ch = (canvas.height - py * 2) / (ROWS - 1);
      const s = (cx: number, cy: number) => ({
        sx: px + cx * cw,
        sy: py + cy * ch,
      });

      // Grid lines
      for (let c = 0; c < COLS; c++) {
        for (let r = 0; r < ROWS; r++) {
          if (c < COLS - 1) {
            const { sx: x1, sy: y1 } = s(c, r);
            const { sx: x2, sy: y2 } = s(c + 1, r);
            const a = 0.05 + 0.025 * Math.sin(time + c * 0.5 + r * 0.3);
            ctx.strokeStyle = `oklch(0.7 0.25 255 / ${a})`;
            ctx.lineWidth = 0.6;
            ctx.beginPath();
            ctx.moveTo(x1, y1);
            ctx.lineTo(x2, y2);
            ctx.stroke();
          }
          if (r < ROWS - 1) {
            const { sx: x1, sy: y1 } = s(c, r);
            const { sx: x2, sy: y2 } = s(c, r + 1);
            const a = 0.04 + 0.02 * Math.sin(time + r * 0.5 + c * 0.3);
            ctx.strokeStyle = `oklch(0.7 0.22 140 / ${a})`;
            ctx.lineWidth = 0.6;
            ctx.beginPath();
            ctx.moveTo(x1, y1);
            ctx.lineTo(x2, y2);
            ctx.stroke();
          }
        }
      }

      // Intersection dots
      for (let c = 0; c < COLS; c++) {
        for (let r = 0; r < ROWS; r++) {
          const { sx, sy } = s(c, r);
          const a = 0.1 + 0.08 * Math.sin(time * 1.5 + c + r);
          ctx.beginPath();
          ctx.arc(sx, sy, 1.5, 0, Math.PI * 2);
          ctx.fillStyle = `oklch(0.7 0.25 255 / ${a})`;
          ctx.fill();
        }
      }

      // Vehicles
      for (const v of vehicles) {
        v.t += v.speed;
        if (v.t >= 1) {
          v.x = v.tx;
          v.y = v.ty;
          v.t = 0;
          const dirs = [
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
          ];
          const [dx, dy] = dirs[Math.floor(Math.random() * dirs.length)];
          v.tx = Math.max(0, Math.min(COLS - 1, v.x + dx));
          v.ty = Math.max(0, Math.min(ROWS - 1, v.y + dy));
          if (v.tx === v.x && v.ty === v.y)
            v.tx = Math.max(0, Math.min(COLS - 1, v.x + 1));
        }
        const { sx: x1, sy: y1 } = s(v.x, v.y);
        const { sx: x2, sy: y2 } = s(v.tx, v.ty);
        const vx = x1 + (x2 - x1) * v.t;
        const vy = y1 + (y2 - y1) * v.t;
        const g = ctx.createRadialGradient(vx, vy, 0, vx, vy, 7);
        g.addColorStop(0, `oklch(${v.hue} / 0.9)`);
        g.addColorStop(1, `oklch(${v.hue} / 0)`);
        ctx.beginPath();
        ctx.arc(vx, vy, 5, 0, Math.PI * 2);
        ctx.fillStyle = g;
        ctx.fill();
      }

      animFrame = requestAnimationFrame(draw);
    }

    draw();
    return () => {
      cancelAnimationFrame(animFrame);
      window.removeEventListener("resize", resize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 w-full h-full pointer-events-none"
      style={{ opacity: 0.55 }}
    />
  );
}

// ─── Animated Counter ─────────────────────────────────────────────────────────
function Counter({
  target,
  suffix,
  decimals = 0,
}: { target: number; suffix: string; decimals?: number }) {
  const [val, setVal] = useState(0);
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: "-50px" });

  useEffect(() => {
    if (!inView) return;
    const dur = 1800;
    const start = performance.now();
    const tick = (now: number) => {
      const p = Math.min((now - start) / dur, 1);
      const ease = 1 - (1 - p) ** 3;
      setVal(ease * target);
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }, [inView, target]);

  return (
    <span ref={ref}>
      {val.toFixed(decimals)}
      {suffix}
    </span>
  );
}

// ─── Data ─────────────────────────────────────────────────────────────────────
const STATS = [
  {
    target: 10,
    suffix: "K+ Vehicles",
    label: "Tracked In Real-time",
    color: "text-cyan-400",
  },
  {
    target: 99.2,
    suffix: "% Uptime",
    label: "Signal Reliability",
    color: "text-emerald-400",
    decimals: 1,
  },
  {
    target: 34,
    suffix: "% Less CO₂",
    label: "Emissions Reduced",
    color: "text-green-400",
  },
  {
    target: 120,
    suffix: "ms",
    label: "AI Response Time",
    color: "text-orange-400",
  },
];

const FEATURES = [
  {
    Icon: Activity,
    title: "Live Traffic Simulation",
    desc: "Real-time digital twin mirrors the full city road network — every vehicle, intersection, and signal state synced at sub-second precision with Three.js 3D visualization.",
    border: "border-cyan-500/30",
    iconColor: "text-cyan-400",
    iconBg: "bg-cyan-500/10",
    hoverGlow: "hover:glow-cyan",
  },
  {
    Icon: Brain,
    title: "AI Signal Optimization",
    desc: "Deep Q-Network RL agent adapts signal timings continuously to minimize congestion across 500+ intersections, cutting average wait time by 42%.",
    border: "border-emerald-500/30",
    iconColor: "text-emerald-400",
    iconBg: "bg-emerald-500/10",
    hoverGlow: "hover:glow-green",
  },
  {
    Icon: Leaf,
    title: "Carbon Emission Tracking",
    desc: "Per-vehicle emission modeling aggregated citywide. Live dashboards show CO₂ reductions from AI-optimized routing versus historical baseline.",
    border: "border-green-500/30",
    iconColor: "text-green-400",
    iconBg: "bg-green-500/10",
    hoverGlow: "hover:glow-green",
  },
  {
    Icon: Ambulance,
    title: "Emergency Priority Routing",
    desc: "Autonomous signal corridor cleared in under 800ms for emergency vehicles. Multi-intersection cascading green wave — zero manual override required.",
    border: "border-red-500/30",
    iconColor: "text-red-400",
    iconBg: "bg-red-500/10",
    hoverGlow: "hover:glow-red",
  },
];

const HOW_IT_WORKS = [
  {
    num: "01",
    Icon: Radio,
    title: "Sensor Data Collection",
    desc: "Smart cameras, induction loops, GPS feeds, and ride-sharing APIs stream live vehicle density, speed, and position into the central digital twin engine in real time.",
    color: "text-cyan-400",
    border: "border-cyan-500/40",
  },
  {
    num: "02",
    Icon: Brain,
    title: "AI Decision Processing",
    desc: "Multi-agent RL system analyzes the digital twin state, computing optimal signal timings and routing recommendations with sub-100ms latency across every active zone.",
    color: "text-emerald-400",
    border: "border-emerald-500/40",
  },
  {
    num: "03",
    Icon: Shield,
    title: "Smart Signal Control",
    desc: "Optimized commands push to connected traffic controllers across the city, dynamically adapting to incidents, weather conditions, and special events without any manual input.",
    color: "text-purple-400",
    border: "border-purple-500/40",
  },
];

// ─── Main Component ───────────────────────────────────────────────────────────
export default function LandingPage() {
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  const scrollTo = (id: string) => {
    setMenuOpen(false);
    document.querySelector(id)?.scrollIntoView({ behavior: "smooth" });
  };

  const NAV = [
    { label: "Features", id: "#features" },
    { label: "Simulation", id: "#how-it-works" },
    { label: "About", id: "#cta" },
  ];

  return (
    <div
      className="min-h-screen overflow-x-hidden"
      style={{ background: "oklch(0.09 0 0)", color: "oklch(0.92 0 0)" }}
    >
      {/* ─── Header ──────────────────────────────── */}
      <motion.header
        initial={{ y: -60, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.55 }}
        className="fixed top-0 left-0 right-0 z-50 glass-card-dark border-b border-cyan-500/20"
        data-ocid="nav"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          {/* Logo */}
          <div className="flex items-center gap-2.5 select-none">
            <div className="relative">
              <TrafficCone className="w-6 h-6 text-cyan-400" />
              <div className="absolute inset-0 blur-md bg-cyan-400/50 rounded-full -z-10" />
            </div>
            <span
              className="font-display text-sm font-bold tracking-widest uppercase"
              style={{ color: "oklch(0.7 0.25 255)" }}
            >
              TRÄFFIK
            </span>
            <span className="font-display text-sm font-bold tracking-widest uppercase opacity-70">
              AI
            </span>
          </div>

          {/* Desktop nav */}
          <nav className="hidden md:flex items-center gap-8">
            {NAV.map((n) => (
              <button
                type="button"
                key={n.label}
                onClick={() => scrollTo(n.id)}
                className="text-xs font-mono tracking-widest uppercase opacity-50 hover:opacity-100 hover:text-cyan-400 transition-smooth"
              >
                {n.label}
              </button>
            ))}
          </nav>

          {/* Desktop CTAs */}
          <div className="hidden md:flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigate({ to: "/login" })}
              className="text-xs font-mono tracking-widest uppercase opacity-50 hover:opacity-90 px-4 py-2 transition-smooth"
              data-ocid="nav-login"
            >
              Login
            </button>
            <button
              type="button"
              onClick={() => navigate({ to: "/dashboard" })}
              className="glass-card text-xs font-mono tracking-widest uppercase text-cyan-400 px-5 py-2 rounded-md border-cyan-500/40 hover:bg-cyan-500/15 transition-smooth glow-cyan"
              data-ocid="nav-enter-app"
            >
              Enter App
            </button>
          </div>

          {/* Mobile burger */}
          <button
            type="button"
            className="md:hidden p-2 opacity-60 hover:opacity-100 transition-smooth"
            onClick={() => setMenuOpen(!menuOpen)}
            aria-label="Toggle navigation"
          >
            <div className="space-y-1">
              <div className="w-5 h-0.5 bg-current" />
              <div className="w-5 h-0.5 bg-current" />
              <div className="w-5 h-0.5 bg-current" />
            </div>
          </button>
        </div>

        {/* Mobile drawer */}
        {menuOpen && (
          <div className="md:hidden border-t border-cyan-500/15 px-4 py-4 flex flex-col gap-3 glass-card-dark">
            {NAV.map((n) => (
              <button
                type="button"
                key={n.label}
                onClick={() => scrollTo(n.id)}
                className="text-xs font-mono tracking-widest uppercase opacity-50 hover:opacity-90 hover:text-cyan-400 text-left py-1 transition-smooth"
              >
                {n.label}
              </button>
            ))}
            <div className="flex gap-2 pt-3 border-t border-cyan-500/10">
              <button
                type="button"
                onClick={() => navigate({ to: "/login" })}
                className="flex-1 text-xs font-mono tracking-widest uppercase border border-cyan-500/20 rounded-md py-2 opacity-60"
              >
                Login
              </button>
              <button
                type="button"
                onClick={() => navigate({ to: "/dashboard" })}
                className="flex-1 text-xs font-mono tracking-widest uppercase text-cyan-400 glass-card border-cyan-500/40 rounded-md py-2"
              >
                Enter App
              </button>
            </div>
          </div>
        )}
      </motion.header>

      {/* ─── Hero ────────────────────────────────── */}
      <section className="relative min-h-screen flex flex-col items-center justify-center overflow-hidden pt-16">
        <CityGridCanvas />

        {/* Ambient glow */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              "radial-gradient(ellipse 80% 55% at 50% 38%, oklch(0.7 0.25 255 / 0.07) 0%, transparent 70%)",
          }}
        />
        <div
          className="absolute bottom-0 left-0 right-0 h-56 pointer-events-none"
          style={{
            background:
              "linear-gradient(to top, oklch(0.09 0 0) 0%, transparent 100%)",
          }}
        />

        <div className="relative z-10 text-center px-4 max-w-5xl mx-auto">
          {/* Live badge */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2, duration: 0.55 }}
            className="inline-flex items-center gap-2 glass-card-dark px-4 py-1.5 rounded-full mb-8 border-cyan-500/30"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse" />
            <span
              className="text-xs font-mono tracking-widest uppercase"
              style={{ color: "oklch(0.7 0.25 255)" }}
            >
              Digital Twin System — Online
            </span>
          </motion.div>

          {/* Headline */}
          <motion.h1
            initial={{ opacity: 0, y: 28 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.35, duration: 0.65 }}
            className="font-display font-bold leading-none tracking-tight mb-2"
            style={{ fontSize: "clamp(3rem, 9vw, 7rem)" }}
          >
            <span
              style={{
                color: "oklch(0.7 0.25 255)",
                textShadow:
                  "0 0 35px oklch(0.7 0.25 255 / 0.7), 0 0 90px oklch(0.7 0.25 255 / 0.3)",
              }}
            >
              Smart Traffic
            </span>
          </motion.h1>
          <motion.h1
            initial={{ opacity: 0, y: 28 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.45, duration: 0.65 }}
            className="font-display font-bold leading-none tracking-tight mb-8 opacity-90"
            style={{ fontSize: "clamp(3rem, 9vw, 7rem)" }}
          >
            AI
          </motion.h1>

          {/* Subtitle */}
          <motion.p
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.58, duration: 0.55 }}
            className="text-sm sm:text-base font-mono leading-relaxed max-w-2xl mx-auto mb-12 opacity-45"
          >
            City-scale digital twin powered by multi-agent reinforcement
            learning. Real-time signal optimization, carbon tracking, and
            emergency routing — one unified control interface.
          </motion.p>

          {/* CTA buttons */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.72, duration: 0.55 }}
            className="flex flex-col sm:flex-row gap-4 justify-center"
          >
            <button
              type="button"
              onClick={() => navigate({ to: "/dashboard" })}
              className="group inline-flex items-center justify-center gap-2 px-8 py-4 rounded-md font-mono text-sm tracking-widest font-bold transition-smooth"
              style={{
                background: "oklch(0.7 0.25 255)",
                color: "oklch(0.09 0 0)",
                boxShadow:
                  "0 0 28px oklch(0.7 0.25 255 / 0.55), 0 0 65px oklch(0.7 0.25 255 / 0.22)",
              }}
              data-ocid="hero-enter-dashboard"
            >
              Enter Dashboard{" "}
              <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-smooth" />
            </button>
            <button
              type="button"
              onClick={() => navigate({ to: "/simulation" })}
              className="group inline-flex items-center justify-center gap-2 px-8 py-4 rounded-md font-mono text-sm tracking-widest glass-card-dark border-cyan-500/40 hover:bg-cyan-500/10 transition-smooth text-cyan-400"
              data-ocid="hero-view-simulation"
            >
              View Simulation{" "}
              <ChevronRight className="w-4 h-4 group-hover:translate-x-1 transition-smooth" />
            </button>
          </motion.div>
        </div>

        {/* Scroll hint */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 1.3 }}
          className="absolute bottom-8 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2"
        >
          <span className="text-[10px] font-mono tracking-widest uppercase opacity-25">
            Scroll
          </span>
          <div className="w-px h-8 bg-gradient-to-b from-cyan-500/50 to-transparent animate-pulse" />
        </motion.div>
      </section>

      {/* ─── Stats Bar ───────────────────────────── */}
      <section
        className="py-12 border-y border-cyan-500/10"
        style={{ background: "oklch(0.11 0 0)" }}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-5">
            {STATS.map((s, i) => (
              <motion.div
                key={s.label}
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1, duration: 0.5 }}
                className="glass-card-dark rounded-xl p-5 text-center border-cyan-500/10"
              >
                <div
                  className={`text-2xl sm:text-3xl font-display font-bold ${s.color} mb-1`}
                >
                  <Counter
                    target={s.target}
                    suffix={s.suffix}
                    decimals={s.decimals ?? 0}
                  />
                </div>
                <p className="text-[10px] font-mono tracking-widest uppercase opacity-40">
                  {s.label}
                </p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── Features ────────────────────────────── */}
      <section
        id="features"
        className="py-24 px-4 sm:px-6"
        style={{ background: "oklch(0.09 0 0)" }}
      >
        <div className="max-w-7xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 22 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
            className="text-center mb-16"
          >
            <p
              className="text-xs font-mono tracking-widest uppercase mb-4"
              style={{ color: "oklch(0.7 0.25 255)" }}
            >
              Core Capabilities
            </p>
            <h2 className="font-display text-3xl sm:text-5xl font-bold mb-4">
              Built for the{" "}
              <span
                style={{
                  color: "oklch(0.7 0.25 255)",
                  textShadow: "0 0 25px oklch(0.7 0.25 255 / 0.5)",
                }}
              >
                Future City
              </span>
            </h2>
            <p className="font-mono text-sm max-w-xl mx-auto opacity-40 leading-relaxed">
              Four pillars of intelligent urban mobility management, working in
              concert to eliminate congestion and reduce emissions citywide.
            </p>
          </motion.div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {FEATURES.map((f, i) => (
              <motion.div
                key={f.title}
                initial={{ opacity: 0, y: 28 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.12, duration: 0.6 }}
                whileHover={{ y: -5, transition: { duration: 0.22 } }}
                className={`glass-card-dark rounded-2xl p-6 border ${f.border} transition-smooth ${f.hoverGlow} cursor-default`}
                data-ocid={`feature-card-${i}`}
              >
                <div className={`inline-flex p-3 rounded-xl ${f.iconBg} mb-5`}>
                  <f.Icon className={`w-6 h-6 ${f.iconColor}`} />
                </div>
                <h3 className="font-display text-sm font-bold mb-3 leading-snug opacity-90">
                  {f.title}
                </h3>
                <p className="text-xs font-mono leading-relaxed opacity-40">
                  {f.desc}
                </p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── How It Works ────────────────────────── */}
      <section
        id="how-it-works"
        className="py-24 px-4 sm:px-6 border-t border-cyan-500/10"
        style={{ background: "oklch(0.11 0 0)" }}
      >
        <div className="max-w-5xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 22 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
            className="text-center mb-16"
          >
            <p
              className="text-xs font-mono tracking-widest uppercase mb-4"
              style={{ color: "oklch(0.7 0.25 255)" }}
            >
              System Architecture
            </p>
            <h2 className="font-display text-3xl sm:text-5xl font-bold">
              From{" "}
              <span
                style={{
                  color: "oklch(0.75 0.22 140)",
                  textShadow: "0 0 20px oklch(0.75 0.22 140 / 0.4)",
                }}
              >
                Data
              </span>{" "}
              to{" "}
              <span
                style={{
                  color: "oklch(0.7 0.25 255)",
                  textShadow: "0 0 20px oklch(0.7 0.25 255 / 0.4)",
                }}
              >
                Action
              </span>
            </h2>
          </motion.div>

          <div className="relative">
            {/* Connector */}
            <div className="hidden md:block absolute top-10 left-[calc(16.67%)] right-[calc(16.67%)] h-px bg-gradient-to-r from-cyan-500/25 via-emerald-500/30 to-purple-500/25" />

            <div className="grid md:grid-cols-3 gap-10">
              {HOW_IT_WORKS.map((step, i) => (
                <motion.div
                  key={step.num}
                  initial={{ opacity: 0, y: 28 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: i * 0.18, duration: 0.6 }}
                  className="flex flex-col items-center text-center"
                >
                  <div
                    className={`relative w-20 h-20 rounded-full glass-card-dark border ${step.border} flex items-center justify-center mb-6 z-10`}
                  >
                    <step.Icon className={`w-8 h-8 ${step.color}`} />
                    <span
                      className={`absolute -top-2 -right-2 w-6 h-6 rounded-full glass-card-dark border ${step.border} flex items-center justify-center text-[10px] font-mono font-bold ${step.color}`}
                    >
                      {i + 1}
                    </span>
                  </div>
                  <h3 className="font-display text-sm font-bold mb-3 opacity-90">
                    {step.title}
                  </h3>
                  <p className="text-xs font-mono leading-relaxed opacity-40 max-w-xs">
                    {step.desc}
                  </p>
                </motion.div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ─── CTA Banner ──────────────────────────── */}
      <section
        id="cta"
        className="py-28 px-4 sm:px-6 relative overflow-hidden"
        style={{ background: "oklch(0.09 0 0)" }}
      >
        {/* Glow bg */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              "radial-gradient(ellipse 80% 60% at 50% 50%, oklch(0.7 0.25 255 / 0.065) 0%, transparent 70%)",
          }}
        />
        <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-cyan-500/40 to-transparent" />
        <div className="absolute bottom-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-cyan-500/20 to-transparent" />

        <div className="relative max-w-3xl mx-auto text-center">
          <motion.div
            initial={{ opacity: 0, scale: 0.97 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true }}
            transition={{ duration: 0.7 }}
          >
            <p
              className="text-xs font-mono tracking-widest uppercase mb-6"
              style={{ color: "oklch(0.7 0.25 255)" }}
            >
              Ready to Deploy
            </p>
            <h2
              className="font-display font-bold mb-6 leading-tight"
              style={{ fontSize: "clamp(2rem, 6vw, 3.5rem)" }}
            >
              Take Command of Your{" "}
              <span
                style={{
                  color: "oklch(0.7 0.25 255)",
                  textShadow: "0 0 32px oklch(0.7 0.25 255 / 0.55)",
                }}
              >
                City
              </span>
            </h2>
            <p className="font-mono text-sm leading-relaxed mb-10 max-w-xl mx-auto opacity-40">
              Access the full digital twin control interface — live traffic map,
              AI optimization controls, emission dashboards, and emergency
              response tools. All from one unified system.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <button
                type="button"
                onClick={() => navigate({ to: "/dashboard" })}
                className="group inline-flex items-center justify-center gap-2 px-10 py-4 rounded-md font-mono text-sm tracking-widest font-bold transition-smooth"
                style={{
                  background: "oklch(0.7 0.25 255)",
                  color: "oklch(0.09 0 0)",
                  boxShadow:
                    "0 0 30px oklch(0.7 0.25 255 / 0.55), 0 0 75px oklch(0.7 0.25 255 / 0.2)",
                }}
                data-ocid="cta-enter-app"
              >
                Enter App{" "}
                <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-smooth" />
              </button>
              <button
                type="button"
                onClick={() => navigate({ to: "/login" })}
                className="inline-flex items-center justify-center gap-2 px-8 py-4 rounded-md font-mono text-sm tracking-widest glass-card-dark border-cyan-500/20 hover:border-cyan-500/40 opacity-60 hover:opacity-90 transition-smooth"
                data-ocid="cta-login"
              >
                Sign In
              </button>
            </div>
          </motion.div>
        </div>
      </section>

      {/* ─── Footer ──────────────────────────────── */}
      <footer
        className="border-t border-cyan-500/10 py-8 px-4 sm:px-6"
        style={{ background: "oklch(0.07 0 0)" }}
      >
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <TrafficCone
              className="w-4 h-4 opacity-40"
              style={{ color: "oklch(0.7 0.25 255)" }}
            />
            <span className="font-display text-xs tracking-widest uppercase opacity-35">
              Träffik AI
            </span>
            <span className="opacity-20 text-xs">·</span>
            <span className="font-mono text-xs opacity-25">
              Smart City Digital Twin
            </span>
          </div>
          <p className="font-mono text-xs opacity-25 text-center">
            © {new Date().getFullYear()}.{" "}
            <a
              href={`https://caffeine.ai?utm_source=caffeine-footer&utm_medium=referral&utm_content=${encodeURIComponent(typeof window !== "undefined" ? window.location.hostname : "")}`}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:opacity-60 transition-smooth"
            >
              Built with love using caffeine.ai
            </a>
          </p>
          <div className="flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            <span className="font-mono text-[10px] tracking-widest opacity-30">
              AI: ONLINE
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
