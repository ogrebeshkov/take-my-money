import { useEffect, useRef, useState, type ComponentType } from "react";
import FlatMap2D, { type GlobeMarker } from "./FlatMap2D";

export type { GlobeMarker };

interface Props {
  markers: GlobeMarker[];
  browseBase: string; // `/{locale}/orgs`
  ariaLabel: string;
}

/**
 * Capability-gated 3D globe. The three.js bundle is imported lazily and ONLY
 * after the gate passes — fallback users never download it.
 */
function canRun3D(): boolean {
  try {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
    const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
    if (nav.deviceMemory !== undefined && nav.deviceMemory < 4) return false;
    if (nav.connection?.saveData) return false;
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl2") ?? canvas.getContext("webgl");
    if (!gl) return false;
    return true;
  } catch {
    return false;
  }
}

type GlobeComponent = ComponentType<Record<string, unknown>> & {
  // react-globe.gl accepts a ref exposing controls()/renderer()/pointOfView()
};

export default function GlobeOrFallback({ markers, browseBase, ariaLabel }: Props) {
  const [mode, setMode] = useState<"checking" | "3d" | "2d">("checking");
  const [Globe, setGlobe] = useState<GlobeComponent | null>(null);

  useEffect(() => {
    if (!canRun3D()) {
      setMode("2d");
      return;
    }
    let cancelled = false;
    import("react-globe.gl")
      .then((mod) => {
        if (cancelled) return;
        setGlobe(() => mod.default as GlobeComponent);
        setMode("3d");
      })
      .catch(() => setMode("2d"));
    return () => {
      cancelled = true;
    };
  }, []);

  if (mode === "2d") return <FlatMap2D markers={markers} browseBase={browseBase} ariaLabel={ariaLabel} />;
  if (mode === "checking" || !Globe)
    return (
      <div className="aspect-square max-h-[520px] w-full grid place-items-center" aria-hidden="true">
        <div className="size-56 rounded-full bg-night-700/40 animate-pulse" />
      </div>
    );
  return <Globe3D Globe={Globe} markers={markers} browseBase={browseBase} ariaLabel={ariaLabel} />;
}

function Globe3D({
  Globe,
  markers,
  browseBase,
  ariaLabel,
}: Props & { Globe: GlobeComponent }) {
  const globeRef = useRef<{
    controls: () => { autoRotate: boolean; autoRotateSpeed: number; enableZoom: boolean };
    renderer: () => { setPixelRatio: (r: number) => void };
    pointOfView: (pov: { lat: number; lng: number; altitude: number }, ms?: number) => void;
  } | null>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState(520);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setSize(Math.min(el.clientWidth, 560)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Pause rotation when off-screen or tab hidden.
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const setRotate = (on: boolean) => {
      const controls = globeRef.current?.controls?.();
      if (controls) controls.autoRotate = on;
    };
    const io = new IntersectionObserver(([entry]) => setRotate(entry.isIntersecting && !document.hidden), {
      threshold: 0.1,
    });
    io.observe(el);
    const onVis = () => setRotate(!document.hidden);
    document.addEventListener("visibilitychange", onVis);
    return () => {
      io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
    };
  }, []);

  const onReady = () => {
    const g = globeRef.current;
    if (!g) return;
    g.renderer().setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    const controls = g.controls();
    controls.autoRotate = true;
    controls.autoRotateSpeed = 0.55;
    controls.enableZoom = false;
    // Aim between Ukraine and Israel.
    g.pointOfView({ lat: 40, lng: 33, altitude: 1.9 }, 0);
  };

  return (
    <div ref={wrapRef} className="w-full grid place-items-center" role="img" aria-label={ariaLabel}>
      <Globe
        ref={globeRef}
        width={size}
        height={size}
        onGlobeReady={onReady}
        backgroundColor="rgba(0,0,0,0)"
        globeImageUrl="/globe/earth-blue-marble.jpg"
        bumpImageUrl="/globe/earth-topology.png"
        atmosphereColor="#6bb6ff"
        atmosphereAltitude={0.18}
        pointsData={markers}
        pointLat={(d: GlobeMarker) => d.lat}
        pointLng={(d: GlobeMarker) => d.lng}
        pointColor={(d: GlobeMarker) => (d.mdiScore >= 90 ? "#34d399" : d.mdiScore >= 80 ? "#a3e635" : "#facc15")}
        pointAltitude={(d: GlobeMarker) => 0.03 + (d.mdiScore / 100) * 0.08}
        pointRadius={0.55}
        pointLabel={(d: GlobeMarker) => `<div style="font:600 13px Rubik,sans-serif;background:#0b1220;border:1px solid rgba(255,255,255,.15);padding:6px 10px;border-radius:10px;color:#e7ecf5">${d.name} · <span style="color:#ffab3d">${d.mdiScore}</span></div>`}
        onPointClick={(d: GlobeMarker) => {
          window.location.href = `${browseBase}?country=${d.country}`;
        }}
      />
    </div>
  );
}
