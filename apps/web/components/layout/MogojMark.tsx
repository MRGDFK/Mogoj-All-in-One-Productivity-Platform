import { useId } from "react";
import { MARK_PATHS, MARK_VIEWBOX } from "@/lib/mogojMarkPaths";

/** The Mogoj mark: four quadrants (Projects lit, Areas, Resources, Archive). */
export function MogojMark({ size = 20 }: { size?: number }) {
  const id = useId();
  return (
    <svg width={size} height={size} viewBox={MARK_VIEWBOX} overflow="visible" aria-hidden="true">
      <defs>
        <linearGradient id={`${id}r`} x1="127.46" y1="381.98" x2="601.11" y2="935.17" gradientUnits="userSpaceOnUse">
          <stop offset=".29" stopColor="#555864" />
          <stop offset=".88" stopColor="#3a3d46" />
        </linearGradient>
        <linearGradient id={`${id}a`} x1="447.6" y1="106.5" x2="856.54" y2="584.11" gradientUnits="userSpaceOnUse">
          <stop offset=".3" stopColor="#555864" />
          <stop offset="1" stopColor="#3a3d46" />
        </linearGradient>
        <linearGradient id={`${id}x`} x1="424.15" y1="376.37" x2="954.88" y2="996.24" gradientUnits="userSpaceOnUse">
          <stop offset=".28" stopColor="#555864" />
          <stop offset=".39" stopColor="#4b4e59" />
          <stop offset=".58" stopColor="#3e414a" />
          <stop offset=".75" stopColor="#3a3d46" />
        </linearGradient>
        {/* Rebuilds the logo's raster glow as a blur, so no embedded image ships */}
        <filter id={`${id}g`} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="28" />
        </filter>
      </defs>
      <path d={MARK_PATHS.areas} fill={`url(#${id}a)`} />
      <path d={MARK_PATHS.resources} fill={`url(#${id}r)`} />
      <path d={MARK_PATHS.archive} fill={`url(#${id}x)`} />
      <path d={MARK_PATHS.projects} fill="#7c9cff" opacity="0.45" filter={`url(#${id}g)`} />
      <path d={MARK_PATHS.projects} fill="#7c9cff" />
    </svg>
  );
}
