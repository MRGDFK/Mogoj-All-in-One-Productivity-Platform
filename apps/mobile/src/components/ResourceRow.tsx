import { useRouter, type Href } from "expo-router";
import type { Resource } from "@mogoj/shared";
import type { IconName } from "./Icon";
import { OptionRow, type RowPlace } from "./list";

const RESOURCE_ICON: Record<Resource["type"], IconName> = { note: "file-text", link: "link", pdf: "file", image: "image" };
const KIND: Record<Resource["type"], string> = { note: "Note", link: "Link", pdf: "PDF", image: "Image" };
const DATE_FMT = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" });

export function ResourceRow({ resource: r, place, hidePlace }: { resource: Resource; place: RowPlace; hidePlace?: boolean }) {
  const router = useRouter();
  const home = hidePlace ? undefined : (r.projects[0]?.name ?? r.areas[0]?.name);
  return (
    <OptionRow
      icon={RESOURCE_ICON[r.type]}
      label={r.title}
      hint={[KIND[r.type], home, DATE_FMT.format(new Date(r.createdAt))].filter(Boolean).join(" · ")}
      place={place}
      onPress={() => router.push(`/resources/${r.id}` as Href)}
    />
  );
}
