import Svg, { Defs, LinearGradient, Path, Stop } from "react-native-svg";
import { colors } from "../lib/theme";
import { MARK_PATHS, MARK_VIEWBOX } from "../lib/mogojMarkPaths";

/** Same mark as apps/web/components/layout/MogojMark.tsx: four quadrants (PARA), Projects lit. */
export function MogojMark({ size = 20 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox={MARK_VIEWBOX} accessibilityElementsHidden importantForAccessibility="no">
      <Defs>
        <LinearGradient id="r" x1="127.46" y1="381.98" x2="601.11" y2="935.17" gradientUnits="userSpaceOnUse">
          <Stop offset={0.29} stopColor="#555864" />
          <Stop offset={0.88} stopColor="#3a3d46" />
        </LinearGradient>
        <LinearGradient id="a" x1="447.6" y1="106.5" x2="856.54" y2="584.11" gradientUnits="userSpaceOnUse">
          <Stop offset={0.3} stopColor="#555864" />
          <Stop offset={1} stopColor="#3a3d46" />
        </LinearGradient>
        <LinearGradient id="x" x1="424.15" y1="376.37" x2="954.88" y2="996.24" gradientUnits="userSpaceOnUse">
          <Stop offset={0.28} stopColor="#555864" />
          <Stop offset={0.39} stopColor="#4b4e59" />
          <Stop offset={0.58} stopColor="#3e414a" />
          <Stop offset={0.75} stopColor="#3a3d46" />
        </LinearGradient>
      </Defs>
      <Path d={MARK_PATHS.areas} fill="url(#a)" />
      <Path d={MARK_PATHS.resources} fill="url(#r)" />
      <Path d={MARK_PATHS.archive} fill="url(#x)" />
      <Path d={MARK_PATHS.projects} fill={colors.brand} />
    </Svg>
  );
}
