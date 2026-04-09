import { OrbitControls } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import {
  Activity,
  Eye,
  EyeOff,
  Pause,
  Play,
  RotateCcw,
  Zap,
} from "lucide-react";
import { motion } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import type { ReactElement } from "react";
import * as THREE from "three";
import {
  selectEmergencyActive,
  selectIntersections,
  selectVehicles,
  useTrafficStore,
} from "../stores/trafficStore";
import type { Intersection, SignalPhase, Vehicle } from "../types/traffic";

// ─── Constants ────────────────────────────────────────────────────────────────

const GRID_SIZE = 6;
const GRID_SPACING = 4;
const HALF = ((GRID_SIZE - 1) * GRID_SPACING) / 2;

const SIGNAL_COLORS: Record<SignalPhase, string> = {
  green: "#00ff88",
  yellow: "#ffaa00",
  red: "#ff3366",
};

const VEHICLE_COLORS = {
  car: "#e0e0ff",
  bus: "#3399ff",
  truck: "#ff9933",
  emergency: "#ff2244",
};

function gridPos(col: number, row: number): [number, number, number] {
  return [col * GRID_SPACING - HALF, 0, row * GRID_SPACING - HALF];
}

// ─── Building Block ────────────────────────────────────────────────────────────

function CityBuildings() {
  const buildings: { pos: [number, number, number]; h: number; s: number }[] =
    [];
  for (let r = 0; r < GRID_SIZE - 1; r++) {
    for (let c = 0; c < GRID_SIZE - 1; c++) {
      const cx = (c + 0.5) * GRID_SPACING - HALF;
      const cz = (r + 0.5) * GRID_SPACING - HALF;
      const h = 0.3 + Math.random() * 1.2;
      const s = 0.8 + Math.random() * 0.8;
      buildings.push({ pos: [cx, h / 2, cz], h, s });
    }
  }
  return (
    <group>
      {buildings.map((b, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: static buildings array, index is stable
        // biome-ignore lint/a11y/useKeyWithClickEvents: 3D mesh
        <mesh key={`b${i}`} position={b.pos} castShadow>
          <boxGeometry args={[b.s, b.h, b.s]} />
          <meshStandardMaterial
            color="#0a1020"
            emissive="#0a1a30"
            emissiveIntensity={0.3}
            metalness={0.7}
            roughness={0.4}
          />
        </mesh>
      ))}
    </group>
  );
}

// ─── Street Grid ──────────────────────────────────────────────────────────────

function StreetGrid() {
  const roads: ReactElement[] = [];
  const roadW = 1.2;
  const totalLen = (GRID_SIZE - 1) * GRID_SPACING;

  for (let i = 0; i < GRID_SIZE; i++) {
    const offset = i * GRID_SPACING - HALF;
    roads.push(
      <mesh
        key={`rh${i}`}
        position={[0, 0.001, offset]}
        rotation={[-Math.PI / 2, 0, 0]}
      >
        <planeGeometry args={[totalLen + GRID_SPACING, roadW]} />
        <meshBasicMaterial color="#111827" />
      </mesh>,
      <mesh
        key={`rv${i}`}
        position={[offset, 0.001, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
      >
        <planeGeometry args={[roadW, totalLen + GRID_SPACING]} />
        <meshBasicMaterial color="#111827" />
      </mesh>,
    );
  }

  // Ground plane
  roads.push(
    <mesh key="ground" position={[0, -0.01, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[60, 60]} />
      <meshStandardMaterial color="#050a14" metalness={0.2} roughness={0.9} />
    </mesh>,
  );

  return <group>{roads}</group>;
}

// ─── Heatmap Overlay ──────────────────────────────────────────────────────────

function HeatmapOverlay({
  intersections,
  visible,
}: {
  intersections: Intersection[];
  visible: boolean;
}) {
  if (!visible) return null;
  return (
    <group>
      {intersections.map((int, idx) => {
        const col = idx % GRID_SIZE;
        const row = Math.floor(idx / GRID_SIZE);
        const [x, , z] = gridPos(col, row);
        const c = int.congestionLevel;
        const color = c > 70 ? "#ff3366" : c > 40 ? "#ffaa00" : "#00aaff";
        return (
          <mesh
            key={`heat-${int.id}`}
            position={[x, 0.02, z]}
            rotation={[-Math.PI / 2, 0, 0]}
          >
            <planeGeometry args={[GRID_SPACING - 0.2, GRID_SPACING - 0.2]} />
            <meshBasicMaterial
              color={color}
              transparent
              opacity={0.25}
              depthWrite={false}
            />
          </mesh>
        );
      })}
    </group>
  );
}

// ─── Traffic Light ────────────────────────────────────────────────────────────

function TrafficLight({
  position,
  phase,
}: { position: [number, number, number]; phase: SignalPhase }) {
  const poleH = 1.2;
  return (
    <group position={[position[0] + 0.4, 0, position[2] + 0.4]}>
      {/* Pole */}
      <mesh position={[0, poleH / 2, 0]}>
        <cylinderGeometry args={[0.03, 0.03, poleH, 8]} />
        <meshStandardMaterial color="#1a2540" />
      </mesh>
      {/* Housing */}
      <mesh position={[0, poleH + 0.22, 0]}>
        <boxGeometry args={[0.12, 0.45, 0.1]} />
        <meshStandardMaterial color="#0d1a2e" />
      </mesh>
      {(["red", "yellow", "green"] as SignalPhase[]).map((p, i) => {
        const active = p === phase;
        const yOff = poleH + 0.37 - i * 0.15;
        return (
          <mesh key={p} position={[0, yOff, 0.06]}>
            <sphereGeometry args={[0.035, 12, 12]} />
            <meshStandardMaterial
              color={SIGNAL_COLORS[p]}
              emissive={SIGNAL_COLORS[p]}
              emissiveIntensity={active ? 4 : 0.2}
              toneMapped={false}
            />
          </mesh>
        );
      })}
    </group>
  );
}

// ─── Intersection Node ────────────────────────────────────────────────────────

function IntersectionNode({
  intersection,
  position,
  isEmergency,
  simSpeed,
}: {
  intersection: Intersection;
  position: [number, number, number];
  isEmergency: boolean;
  simSpeed: number;
}) {
  const meshRef = useRef<THREE.Mesh>(null);
  const ringRef = useRef<THREE.Mesh>(null);
  const t = useRef(Math.random() * Math.PI * 2);
  const phase = intersection.signal.phase;
  const color = new THREE.Color(SIGNAL_COLORS[phase]);

  useFrame((_, delta) => {
    t.current += delta * simSpeed;
    if (ringRef.current) {
      ringRef.current.rotation.z += delta * simSpeed * 0.8;
      ringRef.current.scale.setScalar(1 + Math.sin(t.current * 2) * 0.1);
    }
    if (meshRef.current) {
      (
        meshRef.current.material as THREE.MeshStandardMaterial
      ).emissiveIntensity = isEmergency ? 3 + Math.sin(t.current * 8) * 2 : 1.8;
    }
  });

  return (
    <group position={position}>
      {/* Cylinder base */}
      <mesh ref={meshRef} position={[0, 0.08, 0]}>
        <cylinderGeometry args={[0.22, 0.28, 0.16, 24]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={2}
          toneMapped={false}
          metalness={0.3}
          roughness={0.2}
        />
      </mesh>
      {/* Pulse ring */}
      <mesh
        ref={ringRef}
        position={[0, 0.02, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
      >
        <ringGeometry args={[0.35, 0.44, 32]} />
        <meshBasicMaterial
          color={color}
          transparent
          opacity={0.45}
          side={THREE.DoubleSide}
        />
      </mesh>
      {/* Ground glow disc */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.005, 0]}>
        <circleGeometry args={[0.7, 32]} />
        <meshBasicMaterial
          color={color}
          transparent
          opacity={0.12}
          depthWrite={false}
        />
      </mesh>
      {/* Emergency point light */}
      {isEmergency && (
        <pointLight
          color="#ff2244"
          intensity={3}
          distance={6}
          decay={2}
          position={[0, 1, 0]}
        />
      )}
      <TrafficLight position={[0, 0, 0]} phase={phase} />
    </group>
  );
}

// ─── Vehicle Mesh ─────────────────────────────────────────────────────────────

interface VehicleState {
  vehicle: Vehicle;
  pos: THREE.Vector3;
  target: THREE.Vector3;
  progress: number;
  col: number;
  row: number;
  dir: number; // 0=right, 1=up, 2=left, 3=down
}

function VehicleFleet({
  vehicles,
  simSpeed,
  running,
}: {
  vehicles: Vehicle[];
  simSpeed: number;
  running: boolean;
}) {
  const statesRef = useRef<Map<string, VehicleState>>(new Map());
  const meshRefs = useRef<Map<string, THREE.Mesh>>(new Map());

  // Initialize or update vehicle states
  for (const v of vehicles.slice(0, 50)) {
    if (!statesRef.current.has(v.id)) {
      const col = Math.floor(Math.random() * GRID_SIZE);
      const row = Math.floor(Math.random() * GRID_SIZE);
      const [px, , pz] = gridPos(col, row);
      const pos = new THREE.Vector3(px, 0.1, pz);
      statesRef.current.set(v.id, {
        vehicle: v,
        pos: pos.clone(),
        target: pos.clone(),
        progress: 0,
        col,
        row,
        dir: Math.floor(Math.random() * 4),
      });
    } else {
      const s = statesRef.current.get(v.id)!;
      s.vehicle = v;
    }
  }

  useFrame((_, delta) => {
    if (!running) return;
    statesRef.current.forEach((state, id) => {
      const speed = (state.vehicle.speed / 60) * simSpeed * 0.6;
      state.progress += delta * speed;

      if (state.progress >= 1) {
        state.progress = 0;
        state.pos.copy(state.target);
        // Pick new target intersection
        const dirs = [
          [1, 0],
          [0, 1],
          [-1, 0],
          [0, -1],
        ];
        const shuffle = dirs.sort(() => Math.random() - 0.5);
        for (const [dc, dr] of shuffle) {
          const nc = state.col + dc;
          const nr = state.row + dr;
          if (nc >= 0 && nc < GRID_SIZE && nr >= 0 && nr < GRID_SIZE) {
            state.col = nc;
            state.row = nr;
            const [tx, , tz] = gridPos(nc, nr);
            state.target.set(tx, 0.1, tz);
            break;
          }
        }
      }

      const mesh = meshRefs.current.get(id);
      if (mesh) {
        mesh.position.lerpVectors(state.pos, state.target, state.progress);
        // Face movement direction
        const dir = new THREE.Vector3().subVectors(state.target, state.pos);
        if (dir.length() > 0.01) {
          const angle = Math.atan2(dir.x, dir.z);
          mesh.rotation.y = angle;
        }
      }
    });
  });

  return (
    <group>
      {vehicles.slice(0, 50).map((v) => {
        const state = statesRef.current.get(v.id);
        if (!state) return null;
        const color = v.isEmergency
          ? VEHICLE_COLORS.emergency
          : VEHICLE_COLORS[v.type];
        const size: [number, number, number] =
          v.type === "bus"
            ? [0.18, 0.1, 0.35]
            : v.type === "truck"
              ? [0.2, 0.12, 0.38]
              : [0.14, 0.07, 0.26];
        return (
          <mesh
            key={v.id}
            position={state.pos.clone()}
            ref={(m) => {
              if (m) meshRefs.current.set(v.id, m);
            }}
          >
            <boxGeometry args={size} />
            <meshStandardMaterial
              color={color}
              emissive={color}
              emissiveIntensity={v.isEmergency ? 3 : 0.8}
              toneMapped={false}
              metalness={0.5}
              roughness={0.3}
            />
          </mesh>
        );
      })}
    </group>
  );
}

// ─── Camera Reset ─────────────────────────────────────────────────────────────

function CameraController({ resetSignal }: { resetSignal: number }) {
  const { camera } = useThree();
  // biome-ignore lint/correctness/useExhaustiveDependencies: resetSignal is intentional trigger
  useEffect(() => {
    camera.position.set(14, 18, 14);
    camera.lookAt(0, 0, 0);
  }, [resetSignal, camera]);
  return null;
}

// ─── Scene ────────────────────────────────────────────────────────────────────

function SceneContent({
  running,
  simSpeed,
  showHeatmap,
  resetSignal,
}: {
  running: boolean;
  simSpeed: number;
  showHeatmap: boolean;
  resetSignal: number;
}) {
  const intersections = useTrafficStore(selectIntersections);
  const vehicles = useTrafficStore(selectVehicles);
  const emergencyActive = useTrafficStore(selectEmergencyActive);

  // Fill with mock intersections if store empty
  const displayIntersections: Intersection[] =
    intersections.length > 0
      ? intersections
      : Array.from({ length: GRID_SIZE * GRID_SIZE }, (_, i) => {
          const phases: SignalPhase[] = ["red", "yellow", "green"];
          const congestion = 20 + Math.floor(Math.random() * 70);
          return {
            id: `n${i}`,
            name: `Node ${i}`,
            lat: 0,
            lng: 0,
            vehicleCount: Math.floor(Math.random() * 20),
            congestionLevel: congestion,
            signal: {
              id: `s${i}`,
              phase: phases[Math.floor(Math.random() * 3)],
              timing: 30,
              aiOptimized: Math.random() > 0.5,
            },
            aiScore: 60 + Math.floor(Math.random() * 35),
          };
        });

  const displayVehicles: Vehicle[] =
    vehicles.length > 0
      ? vehicles
      : Array.from({ length: 30 }, (_, i) => {
          const types = [
            "car",
            "car",
            "car",
            "bus",
            "truck",
            "emergency",
          ] as const;
          const t = types[i % types.length];
          return {
            id: `v${i}`,
            type: t,
            intersectionId: `n${i % 36}`,
            speed: 30 + Math.random() * 50,
            heading: Math.random() * 360,
            isEmergency: t === "emergency",
          };
        });

  return (
    <>
      {/* Lighting */}
      <ambientLight intensity={0.12} color="#0a1830" />
      <directionalLight
        position={[10, 20, 10]}
        intensity={0.6}
        color="#4466aa"
        castShadow
      />
      <pointLight
        position={[0, 12, 0]}
        intensity={1.2}
        color="#0066ff"
        distance={40}
        decay={1.5}
      />
      <pointLight
        position={[-10, 6, -10]}
        intensity={0.5}
        color="#00ff88"
        distance={25}
        decay={2}
      />
      <pointLight
        position={[10, 6, 10]}
        intensity={0.5}
        color="#ff6600"
        distance={25}
        decay={2}
      />

      <StreetGrid />
      <CityBuildings />

      {/* Intersection nodes */}
      {displayIntersections.map((int, idx) => {
        const col = idx % GRID_SIZE;
        const row = Math.floor(idx / GRID_SIZE);
        const pos = gridPos(col, row);
        const isEmerg = emergencyActive && Math.random() < 0.1;
        return (
          <IntersectionNode
            key={int.id}
            intersection={int}
            position={pos}
            isEmergency={isEmerg}
            simSpeed={simSpeed}
          />
        );
      })}

      <HeatmapOverlay
        intersections={displayIntersections}
        visible={showHeatmap}
      />

      <VehicleFleet
        vehicles={displayVehicles}
        simSpeed={simSpeed}
        running={running}
      />

      <OrbitControls
        enablePan
        enableZoom
        enableRotate
        minDistance={5}
        maxDistance={40}
        maxPolarAngle={Math.PI / 2.1}
        autoRotate={running && simSpeed < 2}
        autoRotateSpeed={0.3}
      />

      <CameraController resetSignal={resetSignal} />
    </>
  );
}

// ─── Simulation Tick Counter ──────────────────────────────────────────────────

function useSimTick(running: boolean, speed: number) {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!running) return;
    const iv = setInterval(() => setTick((t) => t + 1), 1000 / speed);
    return () => clearInterval(iv);
  }, [running, speed]);
  return tick;
}

// ─── Main Page ─────────────────────────────────────────────────────────────────

export default function SimulationPage() {
  const [running, setRunning] = useState(true);
  const [simSpeed, setSimSpeed] = useState(1);
  const [showHeatmap, setShowHeatmap] = useState(false);
  const [resetSignal, setResetSignal] = useState(0);
  const intersections = useTrafficStore(selectIntersections);
  const vehicles = useTrafficStore(selectVehicles);
  const emergencyActive = useTrafficStore(selectEmergencyActive);
  const tick = useSimTick(running, simSpeed);

  const vehicleCount = vehicles.length || 30;
  const nodeCount = intersections.length || GRID_SIZE * GRID_SIZE;

  const phaseCounts = intersections.reduce(
    (acc, i) => {
      acc[i.signal.phase]++;
      return acc;
    },
    { red: 0, yellow: 0, green: 0 } as Record<SignalPhase, number>,
  );

  const handleReset = useCallback(() => {
    setRunning(false);
    setSimSpeed(1);
    setShowHeatmap(false);
    setTimeout(() => {
      setResetSignal((s) => s + 1);
      setRunning(true);
    }, 100);
  }, []);

  return (
    <div
      className="fixed inset-0 overflow-hidden"
      style={{ background: "#050a14" }}
    >
      {/* Full-viewport 3D Canvas */}
      <Canvas
        camera={{ position: [14, 18, 14], fov: 52 }}
        gl={{
          antialias: true,
          alpha: false,
          powerPreference: "high-performance",
        }}
        shadows
        style={{ position: "absolute", inset: 0, background: "#050a14" }}
      >
        <SceneContent
          running={running}
          simSpeed={simSpeed}
          showHeatmap={showHeatmap}
          resetSignal={resetSignal}
        />
      </Canvas>

      {/* ── TOP BAR ── */}
      <motion.div
        initial={{ y: -40, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.5 }}
        className="absolute top-0 left-0 right-0 flex items-center justify-between px-4 py-2.5 z-10"
        style={{
          background:
            "linear-gradient(180deg, rgba(5,10,20,0.92) 0%, transparent 100%)",
          backdropFilter: "blur(8px)",
          borderBottom: "1px solid rgba(0,200,255,0.12)",
        }}
      >
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-[#00ff88] animate-pulse" />
            <span
              className="font-mono text-[11px] tracking-[0.2em]"
              style={{ color: "#00ccff" }}
            >
              SMART TRAFFIC AI — DIGITAL TWIN
            </span>
          </div>
          <div
            className="px-2 py-0.5 rounded font-mono text-[10px] tracking-widest"
            style={{
              background: "rgba(0,255,136,0.1)",
              color: "#00ff88",
              border: "1px solid rgba(0,255,136,0.25)",
            }}
          >
            LIVE
          </div>
          {emergencyActive && (
            <motion.div
              animate={{ opacity: [1, 0.3, 1] }}
              transition={{ repeat: Number.POSITIVE_INFINITY, duration: 0.6 }}
              className="px-2 py-0.5 rounded font-mono text-[10px] tracking-widest"
              style={{
                background: "rgba(255,34,68,0.2)",
                color: "#ff3366",
                border: "1px solid rgba(255,34,68,0.4)",
              }}
            >
              ⚡ EMERGENCY ACTIVE
            </motion.div>
          )}
        </div>

        <div className="flex items-center gap-2">
          {/* Tick counter */}
          <div
            className="font-mono text-[10px]"
            style={{ color: "rgba(0,200,255,0.6)" }}
          >
            TICK{" "}
            <span style={{ color: "#00ccff" }}>
              {String(tick).padStart(5, "0")}
            </span>
          </div>
          {/* Signal status */}
          <div
            className="flex items-center gap-1.5 px-2 py-1 rounded"
            style={{
              background: "rgba(255,255,255,0.04)",
              border: "1px solid rgba(0,200,255,0.1)",
            }}
          >
            {(["green", "yellow", "red"] as SignalPhase[]).map((p) => (
              <div key={p} className="flex items-center gap-1">
                <div
                  className="w-1.5 h-1.5 rounded-full"
                  style={{ background: SIGNAL_COLORS[p] }}
                />
                <span
                  className="font-mono text-[9px]"
                  style={{ color: "rgba(200,220,255,0.6)" }}
                >
                  {phaseCounts[p]}
                </span>
              </div>
            ))}
          </div>
        </div>
      </motion.div>

      {/* ── LEFT CONTROLS ── */}
      <motion.div
        initial={{ x: -60, opacity: 0 }}
        animate={{ x: 0, opacity: 1 }}
        transition={{ duration: 0.5, delay: 0.1 }}
        className="absolute left-4 top-1/2 -translate-y-1/2 flex flex-col gap-3 z-10"
        style={{ width: 200 }}
      >
        {/* Play/Pause */}
        <div
          className="rounded-xl p-3 flex flex-col gap-3"
          style={{
            background: "rgba(5,15,30,0.75)",
            backdropFilter: "blur(16px)",
            border: "1px solid rgba(0,200,255,0.15)",
          }}
        >
          <div
            className="font-mono text-[9px] tracking-[0.2em]"
            style={{ color: "rgba(0,200,255,0.6)" }}
          >
            SIMULATION CONTROL
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              data-ocid="btn-sim-play-pause"
              onClick={() => setRunning((r) => !r)}
              className="flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-lg font-mono text-[10px] tracking-wider transition-all duration-200"
              style={{
                background: running
                  ? "rgba(0,255,136,0.15)"
                  : "rgba(0,200,255,0.15)",
                border: running
                  ? "1px solid rgba(0,255,136,0.35)"
                  : "1px solid rgba(0,200,255,0.35)",
                color: running ? "#00ff88" : "#00ccff",
              }}
            >
              {running ? <Pause size={11} /> : <Play size={11} />}
              {running ? "PAUSE" : "PLAY"}
            </button>
            <button
              type="button"
              data-ocid="btn-sim-reset"
              onClick={handleReset}
              className="px-2.5 py-1.5 rounded-lg transition-all duration-200"
              style={{
                background: "rgba(255,255,255,0.05)",
                border: "1px solid rgba(255,255,255,0.12)",
                color: "rgba(200,220,255,0.7)",
              }}
            >
              <RotateCcw size={11} />
            </button>
          </div>

          {/* Speed slider */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span
                className="font-mono text-[9px] tracking-widest"
                style={{ color: "rgba(0,200,255,0.6)" }}
              >
                SPEED
              </span>
              <span
                className="font-mono text-[10px] font-bold"
                style={{ color: "#00ccff" }}
              >
                {simSpeed.toFixed(1)}x
              </span>
            </div>
            <input
              type="range"
              min="0.5"
              max="5"
              step="0.5"
              value={simSpeed}
              data-ocid="slider-sim-speed"
              onChange={(e) => setSimSpeed(Number.parseFloat(e.target.value))}
              className="w-full h-1.5 rounded-full appearance-none cursor-pointer"
              style={{
                background: `linear-gradient(to right, #00ccff ${((simSpeed - 0.5) / 4.5) * 100}%, rgba(0,200,255,0.15) 0%)`,
                accentColor: "#00ccff",
              }}
            />
            <div className="flex justify-between mt-1">
              <span
                className="font-mono text-[8px]"
                style={{ color: "rgba(0,200,255,0.4)" }}
              >
                0.5x
              </span>
              <span
                className="font-mono text-[8px]"
                style={{ color: "rgba(0,200,255,0.4)" }}
              >
                5x
              </span>
            </div>
          </div>

          {/* Heatmap toggle */}
          <button
            type="button"
            data-ocid="btn-heatmap-toggle"
            onClick={() => setShowHeatmap((h) => !h)}
            className="flex items-center justify-between px-2.5 py-1.5 rounded-lg font-mono text-[10px] tracking-wider transition-all duration-200"
            style={{
              background: showHeatmap
                ? "rgba(255,170,0,0.15)"
                : "rgba(255,255,255,0.04)",
              border: showHeatmap
                ? "1px solid rgba(255,170,0,0.35)"
                : "1px solid rgba(255,255,255,0.1)",
              color: showHeatmap ? "#ffaa00" : "rgba(200,220,255,0.6)",
            }}
          >
            <span className="flex items-center gap-1.5">
              {showHeatmap ? <Eye size={10} /> : <EyeOff size={10} />}
              HEATMAP
            </span>
            <div
              className="w-7 h-3.5 rounded-full relative transition-all duration-200"
              style={{
                background: showHeatmap
                  ? "rgba(255,170,0,0.4)"
                  : "rgba(255,255,255,0.1)",
              }}
            >
              <div
                className="absolute top-0.5 w-2.5 h-2.5 rounded-full transition-all duration-200"
                style={{
                  background: showHeatmap ? "#ffaa00" : "rgba(255,255,255,0.4)",
                  left: showHeatmap ? "calc(100% - 11px)" : "2px",
                }}
              />
            </div>
          </button>

          {/* Camera reset */}
          <button
            type="button"
            data-ocid="btn-camera-reset"
            onClick={() => setResetSignal((s) => s + 1)}
            className="flex items-center justify-center gap-1.5 py-1.5 rounded-lg font-mono text-[10px] tracking-wider transition-all duration-200"
            style={{
              background: "rgba(255,255,255,0.04)",
              border: "1px solid rgba(255,255,255,0.1)",
              color: "rgba(200,220,255,0.6)",
            }}
          >
            <Activity size={10} />
            RESET CAMERA
          </button>
        </div>
      </motion.div>

      {/* ── RIGHT STATS ── */}
      <motion.div
        initial={{ x: 60, opacity: 0 }}
        animate={{ x: 0, opacity: 1 }}
        transition={{ duration: 0.5, delay: 0.15 }}
        className="absolute right-4 top-1/2 -translate-y-1/2 flex flex-col gap-3 z-10"
        style={{ width: 180 }}
      >
        <div
          className="rounded-xl p-3"
          style={{
            background: "rgba(5,15,30,0.75)",
            backdropFilter: "blur(16px)",
            border: "1px solid rgba(0,200,255,0.15)",
          }}
        >
          <div
            className="font-mono text-[9px] tracking-[0.2em] mb-3"
            style={{ color: "rgba(0,200,255,0.6)" }}
          >
            LIVE STATS
          </div>

          {[
            {
              label: "VEHICLES",
              value: vehicleCount,
              icon: <Zap size={10} />,
              color: "#00ccff",
            },
            {
              label: "INTERSECTIONS",
              value: nodeCount,
              icon: <Activity size={10} />,
              color: "#00ff88",
            },
            {
              label: "AVG CONGESTION",
              value:
                intersections.length > 0
                  ? `${Math.round(intersections.reduce((s, i) => s + i.congestionLevel, 0) / intersections.length)}%`
                  : "42%",
              icon: null,
              color: "#ffaa00",
            },
          ].map((stat) => (
            <div key={stat.label} className="mb-2.5 last:mb-0">
              <div className="flex items-center justify-between mb-0.5">
                <div
                  className="flex items-center gap-1"
                  style={{ color: "rgba(200,220,255,0.5)" }}
                >
                  {stat.icon}
                  <span className="font-mono text-[8px] tracking-widest">
                    {stat.label}
                  </span>
                </div>
                <span
                  className="font-mono text-[13px] font-bold"
                  style={{ color: stat.color }}
                >
                  {stat.value}
                </span>
              </div>
            </div>
          ))}

          {/* Signal phase bar */}
          <div
            className="mt-3 pt-3"
            style={{ borderTop: "1px solid rgba(0,200,255,0.1)" }}
          >
            <div
              className="font-mono text-[8px] tracking-widest mb-1.5"
              style={{ color: "rgba(0,200,255,0.5)" }}
            >
              SIGNAL PHASES
            </div>
            <div className="flex rounded-full overflow-hidden h-2.5 gap-px">
              {(["green", "yellow", "red"] as SignalPhase[]).map((p) => {
                const pct =
                  nodeCount > 0
                    ? ((phaseCounts[p] || nodeCount / 3) / nodeCount) * 100
                    : 33;
                return (
                  <div
                    key={p}
                    style={{
                      width: `${pct}%`,
                      background: SIGNAL_COLORS[p],
                      opacity: 0.85,
                    }}
                  />
                );
              })}
            </div>
          </div>
        </div>
      </motion.div>

      {/* ── BOTTOM LEGEND ── */}
      <motion.div
        initial={{ y: 40, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.5, delay: 0.2 }}
        className="absolute bottom-4 right-4 z-10"
      >
        <div
          className="rounded-xl p-3"
          style={{
            background: "rgba(5,15,30,0.75)",
            backdropFilter: "blur(16px)",
            border: "1px solid rgba(0,200,255,0.15)",
          }}
        >
          <div
            className="font-mono text-[9px] tracking-[0.2em] mb-2.5"
            style={{ color: "rgba(0,200,255,0.6)" }}
          >
            LEGEND
          </div>
          <div className="grid grid-cols-2 gap-x-4 gap-y-1.5">
            <div
              className="col-span-2 font-mono text-[8px] tracking-widest mb-0.5"
              style={{ color: "rgba(200,220,255,0.4)" }}
            >
              VEHICLES
            </div>
            {[
              { color: VEHICLE_COLORS.car, label: "CAR" },
              { color: VEHICLE_COLORS.bus, label: "BUS" },
              { color: VEHICLE_COLORS.truck, label: "TRUCK" },
              { color: VEHICLE_COLORS.emergency, label: "EMERGENCY" },
            ].map((item) => (
              <div key={item.label} className="flex items-center gap-1.5">
                <div
                  className="w-2 h-2 rounded-sm"
                  style={{
                    background: item.color,
                    boxShadow: `0 0 4px ${item.color}`,
                  }}
                />
                <span
                  className="font-mono text-[8px]"
                  style={{ color: "rgba(200,220,255,0.65)" }}
                >
                  {item.label}
                </span>
              </div>
            ))}
            <div
              className="col-span-2 font-mono text-[8px] tracking-widest mt-1 mb-0.5"
              style={{ color: "rgba(200,220,255,0.4)" }}
            >
              SIGNALS
            </div>
            {(["green", "yellow", "red"] as SignalPhase[]).map((p) => (
              <div key={p} className="flex items-center gap-1.5">
                <div
                  className="w-2 h-2 rounded-full"
                  style={{
                    background: SIGNAL_COLORS[p],
                    boxShadow: `0 0 6px ${SIGNAL_COLORS[p]}`,
                  }}
                />
                <span
                  className="font-mono text-[8px] uppercase"
                  style={{ color: "rgba(200,220,255,0.65)" }}
                >
                  {p}
                </span>
              </div>
            ))}
            {showHeatmap && (
              <>
                <div
                  className="col-span-2 font-mono text-[8px] tracking-widest mt-1 mb-0.5"
                  style={{ color: "rgba(200,220,255,0.4)" }}
                >
                  HEATMAP
                </div>
                {[
                  { color: "#00aaff", label: "LOW" },
                  { color: "#ffaa00", label: "MEDIUM" },
                  { color: "#ff3366", label: "HIGH" },
                ].map((item) => (
                  <div key={item.label} className="flex items-center gap-1.5">
                    <div
                      className="w-2 h-2 rounded-sm"
                      style={{ background: item.color, opacity: 0.7 }}
                    />
                    <span
                      className="font-mono text-[8px]"
                      style={{ color: "rgba(200,220,255,0.65)" }}
                    >
                      {item.label}
                    </span>
                  </div>
                ))}
              </>
            )}
          </div>
        </div>
      </motion.div>

      {/* ── BOTTOM LEFT BRANDING ── */}
      <div className="absolute bottom-4 left-4 z-10">
        <a
          href={`https://caffeine.ai?utm_source=caffeine-footer&utm_medium=referral&utm_content=${encodeURIComponent(window.location.hostname)}`}
          target="_blank"
          rel="noopener noreferrer"
          className="font-mono text-[8px] tracking-widest transition-all duration-200"
          style={{ color: "rgba(0,200,255,0.3)" }}
        >
          © {new Date().getFullYear()} · caffeine.ai
        </a>
      </div>
    </div>
  );
}
