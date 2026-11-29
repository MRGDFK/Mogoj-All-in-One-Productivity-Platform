import Svg, { Rect } from "react-native-svg";
import { colors } from "../lib/theme";

/** Same mark as apps/web/components/layout/MogojMark.tsx: four quadrants (PARA), Projects lit. */
export function MogojMark({ size = 20 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 20 20" accessibilityElementsHidden importantForAccessibility="no">
      <Rect x={1} y={1} width={8} height={8} rx={2.5} fill={colors.brand} />
      <Rect x={11} y={1} width={8} height={8} rx={2.5} fill={colors.foreground} opacity={0.55} />
      <Rect x={1} y={11} width={8} height={8} rx={2.5} fill={colors.foreground} opacity={0.35} />
      <Rect x={11} y={11} width={8} height={8} rx={2.5} fill={colors.foreground} opacity={0.18} />
    </Svg>
  );
}
