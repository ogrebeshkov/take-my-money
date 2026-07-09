export interface GlobeMarker {
  slug: string;
  name: string;
  lat: number;
  lng: number;
  mdiScore: number;
  country: string;
}

interface Props {
  markers: GlobeMarker[];
  browseBase: string;
  ariaLabel: string;
}

/**
 * Zero-dependency 2D fallback: an equirectangular dot map cropped to the
 * region that holds the markers. Same data, same click behavior as the globe.
 */
export default function FlatMap2D({ markers, browseBase, ariaLabel }: Props) {
  // Viewport bounds with padding around markers
  const lats = markers.map((m) => m.lat);
  const lngs = markers.map((m) => m.lng);
  const pad = 6;
  const minLat = Math.min(...lats) - pad;
  const maxLat = Math.max(...lats) + pad + 2;
  const minLng = Math.min(...lngs) - pad - 4;
  const maxLng = Math.max(...lngs) + pad + 4;

  const W = 600;
  const H = 420;
  const x = (lng: number) => ((lng - minLng) / (maxLng - minLng)) * W;
  const y = (lat: number) => ((maxLat - lat) / (maxLat - minLat)) * H;
  const color = (s: number) => (s >= 90 ? "#34d399" : s >= 80 ? "#a3e635" : "#facc15");

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="w-full max-w-[560px] mx-auto"
      role="img"
      aria-label={ariaLabel}
    >
      <defs>
        <radialGradient id="map-bg" cx="50%" cy="40%" r="80%">
          <stop offset="0%" stopColor="#1e2a44" />
          <stop offset="100%" stopColor="#0b1220" />
        </radialGradient>
      </defs>
      <rect width={W} height={H} rx="24" fill="url(#map-bg)" stroke="rgba(255,255,255,0.08)" />
      {/* graticule */}
      {Array.from({ length: 7 }, (_, i) => (
        <line key={`h${i}`} x1="0" x2={W} y1={(H / 7) * (i + 0.5)} y2={(H / 7) * (i + 0.5)} stroke="rgba(255,255,255,0.04)" />
      ))}
      {Array.from({ length: 9 }, (_, i) => (
        <line key={`v${i}`} y1="0" y2={H} x1={(W / 9) * (i + 0.5)} x2={(W / 9) * (i + 0.5)} stroke="rgba(255,255,255,0.04)" />
      ))}
      {markers.map((m) => (
        <a key={m.slug} href={`${browseBase}?country=${m.country}`} aria-label={`${m.name} (${m.mdiScore})`}>
          <circle cx={x(m.lng)} cy={y(m.lat)} r="7" fill={color(m.mdiScore)} opacity="0.25" />
          <circle cx={x(m.lng)} cy={y(m.lat)} r="3.5" fill={color(m.mdiScore)} />
        </a>
      ))}
    </svg>
  );
}
