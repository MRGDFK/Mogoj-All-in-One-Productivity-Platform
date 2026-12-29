import Svg, { Circle, Path } from "react-native-svg";
import type { Priority } from "@mogoj/shared";
import { colors } from "../lib/theme";

// Same drawing as apps/web/components/shared/PriorityIcon.tsx: the fuller the disc, the more urgent.
const FILL: Record<Exclude<Priority, "critical">, string> = {
  low: "M8,8 L8,1.5 A6.5,6.5 0 0 1 14.5,8 Z",
  medium: "M8,8 L8,1.5 A6.5,6.5 0 0 1 14.5,8 A6.5,6.5 0 0 1 8,14.5 Z",
  high: "M8,8 L8,1.5 A6.5,6.5 0 0 1 14.5,8 A6.5,6.5 0 0 1 8,14.5 A6.5,6.5 0 0 1 1.5,8 Z",
};

export function PriorityIcon({ priority, size = 16 }: { priority: Priority; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 16 16" importantForAccessibility="no">
      {priority === "critical" ? (
        <Circle cx={8} cy={8} r={6.5} fill={colors.prio.critical} />
      ) : (
        <>
          <Circle cx={8} cy={8} r={6.5} fill="none" stroke="rgba(209,209,204,0.7)" strokeWidth={1.5} />
          <Path d={FILL[priority]} fill={colors.prio[priority]} />
        </>
      )}
    </Svg>
  );
}
