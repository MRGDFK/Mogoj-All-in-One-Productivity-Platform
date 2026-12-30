"use client";

import type { ReactNode } from "react";
import { groupAreasBySection, type Area } from "@mogoj/shared";
import { AreaSectionHeader } from "@/components/areas/AreaSectionHeader";

/** Renders `children` once per section with a heading; no headings when no area has a section. */
export function AreaSectionGroups({ areas, children }: { areas: Area[]; children: (areas: Area[]) => ReactNode }) {
  const groups = groupAreasBySection(areas);
  return (
    <div className="space-y-4">
      {groups.map((group) => (
        <section key={group.key ?? "__other"}>
          {group.label && <AreaSectionHeader label={group.label} className="mb-1.5 text-sm" />}
          {children(group.areas)}
        </section>
      ))}
    </div>
  );
}
