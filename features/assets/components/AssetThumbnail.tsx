"use client";

import type { AssetDefinition } from "@/types";

/**
 * Lightweight procedural SVG thumbnails for the asset catalog.
 * Kept as pure SVG so the library has zero image dependencies.
 */
export function AssetThumbnail({ asset }: { asset: AssetDefinition }) {
  const color = asset.color;

  return (
    <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
      <defs>
        <linearGradient id={`sky-${asset.id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#26313c" />
          <stop offset="100%" stopColor="#1a222b" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="10" fill={`url(#sky-${asset.id})`} />
      <rect x="0" y="46" width="64" height="18" fill="#2b3a2c" opacity="0.7" />
      {renderShape(asset, color)}
    </svg>
  );
}

function renderShape(asset: AssetDefinition, color: string) {
  switch (asset.kind) {
    case "building":
      return (
        <g>
          <rect x="16" y="20" width="32" height="28" rx="2" fill={color} />
          <rect x="12" y="16" width="40" height="5" rx="1.5" fill="#8f9aa5" />
          <rect x="21" y="26" width="7" height="7" fill="#25313b" />
          <rect x="36" y="26" width="7" height="7" fill="#25313b" />
          <rect x="28" y="38" width="8" height="10" fill="#4a3323" />
        </g>
      );
    case "wall":
    case "gate":
      return (
        <g>
          <rect x="8" y="28" width="48" height="18" rx="2" fill={color} />
          <rect x="8" y="25" width="48" height="4" rx="1.5" fill="#9aa4ad" />
          {asset.kind === "gate" && <rect x="26" y="30" width="12" height="16" rx="1" fill="#2c333a" />}
        </g>
      );
    case "tree":
      return (
        <g>
          <rect x="29" y="30" width="6" height="18" rx="2" fill="#6b4f36" />
          <circle cx="32" cy="24" r="13" fill={color} />
          <circle cx="23" cy="29" r="8" fill={color} opacity="0.85" />
          <circle cx="41" cy="29" r="8" fill={color} opacity="0.85" />
        </g>
      );
    case "bush":
      return (
        <g>
          <ellipse cx="32" cy="38" rx="15" ry="11" fill={color} />
          <circle cx="25" cy="32" r="6" fill={color} opacity="0.9" />
          <circle cx="39" cy="33" r="5" fill={color} opacity="0.9" />
        </g>
      );
    case "flower":
      return (
        <g>
          {[20, 32, 44].map((x) => (
            <g key={x}>
              <rect x={x - 1} y="32" width="2" height="14" fill="#4c7c34" />
              <circle cx={x} cy="29" r="5" fill={color} />
              <circle cx={x} cy="29" r="2" fill="#f4e9c8" />
            </g>
          ))}
        </g>
      );
    case "grass":
      return (
        <g>
          {Array.from({ length: 7 }).map((_, i) => (
            <path
              key={i}
              d={`M${14 + i * 6} 46 Q ${13 + i * 6} ${28 + (i % 3) * 3} ${17 + i * 6} ${22 + (i % 2) * 5}`}
              stroke={color}
              strokeWidth="2.5"
              fill="none"
              strokeLinecap="round"
            />
          ))}
        </g>
      );
    case "waterChannel":
      return (
        <g>
          <rect x="8" y="30" width="48" height="12" rx="3" fill="#2e7fa8" />
          <rect x="8" y="27" width="48" height="4" rx="2" fill={color} />
          <rect x="8" y="41" width="48" height="4" rx="2" fill={color} />
          <path d="M14 36 q 6 -3 12 0 t 12 0 t 12 0" stroke="#bfe6f2" strokeWidth="1.4" fill="none" opacity="0.7" />
        </g>
      );
    case "pool":
    case "pond":
    case "reflectingPool":
      return (
        <g>
          <rect x="10" y="26" width="44" height="22" rx="5" fill={color} />
          <rect x="15" y="30" width="34" height="14" rx="3" fill="#2e7fa8" />
          <path d="M18 37 q 5 -2.5 10 0 t 10 0 t 8 0" stroke="#bfe6f2" strokeWidth="1.3" fill="none" opacity="0.7" />
        </g>
      );
    case "fountain":
    case "waterfall":
      return (
        <g>
          <rect x="12" y="40" width="40" height="8" rx="4" fill={color} />
          <rect x="29" y="24" width="6" height="17" rx="2" fill={color} />
          <ellipse cx="32" cy="22" rx="12" ry="3.5" fill={color} />
          <rect x="30" y="12" width="4" height="10" rx="2" fill="#bfe6f2" opacity="0.8" />
        </g>
      );
    case "gazebo":
    case "pergola":
    case "pavilion":
    case "seating":
    case "dining":
      return (
        <g>
          <rect x="14" y="32" width="4" height="16" fill={color} />
          <rect x="46" y="32" width="4" height="16" fill={color} />
          <polygon points="32,16 12,32 52,32" fill={color} />
          <rect x="12" y="31" width="40" height="3" rx="1.5" fill="#9aa4ad" />
        </g>
      );
    case "bench":
    case "table":
      return (
        <g>
          <rect x="14" y="32" width="36" height="5" rx="2" fill={color} />
          <rect x="18" y="37" width="4" height="10" fill="#4c5259" />
          <rect x="42" y="37" width="4" height="10" fill="#4c5259" />
          <rect x="14" y="24" width="36" height="4" rx="2" fill={color} opacity="0.8" />
        </g>
      );
    case "bbq":
    case "kitchen":
      return (
        <g>
          <rect x="16" y="30" width="32" height="18" rx="2" fill={color} />
          <rect x="13" y="27" width="38" height="4" rx="2" fill="#b6ada0" />
          <rect x="22" y="20" width="6" height="8" fill="#8f4b38" />
          <rect x="28" y="24" width="12" height="3" fill="#e0713c" opacity="0.9" />
        </g>
      );
    case "parking":
      return (
        <g>
          <rect x="10" y="30" width="44" height="16" rx="2" fill={color} />
          <rect x="14" y="22" width="36" height="4" rx="2" fill="#4c5259" />
          <rect x="15" y="26" width="3" height="20" fill="#4c5259" />
          <rect x="46" y="26" width="3" height="20" fill="#4c5259" />
          <rect x="20" y="37" width="24" height="2" fill="#e8e4d8" opacity="0.8" />
        </g>
      );
    case "path":
      return (
        <g>
          <rect x="8" y="30" width="48" height="12" rx="3" fill={color} />
          {[12, 24, 36, 48].map((x) => (
            <rect key={x} x={x - 4} y="31" width="8" height="10" rx="1.5" fill="#00000022" />
          ))}
        </g>
      );
    case "light":
      return (
        <g>
          <rect x="30" y="22" width="4" height="24" rx="2" fill={color} />
          <path d="M24 22 L40 22 L36 15 L28 15 Z" fill={color} />
          <circle cx="32" cy="25" r="4" fill="#ffe9a8" />
          <circle cx="32" cy="25" r="8" fill="#ffe9a8" opacity="0.18" />
        </g>
      );
    default:
      return <rect x="20" y="24" width="24" height="24" rx="3" fill={color} />;
  }
}
