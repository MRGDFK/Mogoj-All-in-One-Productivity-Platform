import { ScrollView, View } from "react-native";
import type { Area } from "@mogoj/shared";
import FolderKanban from "lucide-react-native/icons/folder-kanban";
import type { ListedProject } from "../lib/projects";
import { useAreas, useProjects } from "../lib/useData";
import { space } from "../lib/theme";
import { EntityIcon } from "./EntityIcon";
import { OptionRow, placeOf } from "./list";
import { Sheet } from "./Sheet";
import { styles } from "./ui";
import { Text } from "./Text";

export interface Place {
  areaId: string | null;
  projectId: string | null;
}

/** "Garden" for a project, the area's name for a task that sits in one directly, null for neither. */
export function placeName({ areaId, projectId }: Place, areas: Area[], projects: ListedProject[]): string | null {
  return projects.find((p) => p.id === projectId)?.name ?? areas.find((a) => a.id === areaId)?.name ?? null;
}

/** Where something lives: each area with its open projects under it. `areasOnly` for a project, which needs an area. */
export function PlaceSheet({
  visible,
  value,
  areasOnly = false,
  onPick,
  onNewArea,
  onClose,
}: {
  visible: boolean;
  value: Place;
  areasOnly?: boolean;
  onPick: (place: Place) => void;
  onNewArea?: () => void;
  onClose: () => void;
}) {
  const { areas } = useAreas();
  const { projects } = useProjects();
  const pick = (place: Place) => {
    onPick(place);
    onClose();
  };

  return (
    <Sheet visible={visible} onClose={onClose} title={areasOnly ? "Area" : "Project or area"}>
      <ScrollView style={{ flexShrink: 1 }} contentContainerStyle={{ gap: space.md, paddingBottom: space.sm }} keyboardShouldPersistTaps="handled">
        {areasOnly ? null : (
          <OptionRow icon="inbox" label="None" selected={!value.areaId && !value.projectId} place={placeOf(0, 1)} onPress={() => pick({ areaId: null, projectId: null })} />
        )}
        {areas.map((a) => {
          const inside = areasOnly ? [] : projects.filter((p) => p.areaId === a.id && (p.status === "active" || p.status === "on_hold"));
          return (
            <View key={a.id}>
              <OptionRow
                icon={<EntityIcon icon={a.icon} color={a.color} size={19} />}
                label={a.name}
                selected={value.areaId === a.id && !value.projectId}
                place={placeOf(0, inside.length + 1)}
                onPress={() => pick({ areaId: a.id, projectId: null })}
              />
              {inside.map((p, i) => (
                <OptionRow
                  key={p.id}
                  icon={
                    <View style={{ paddingLeft: space.xl }}>
                      <EntityIcon icon={p.icon} color={p.color} size={17} fallback={FolderKanban} />
                    </View>
                  }
                  label={p.name}
                  selected={value.projectId === p.id}
                  place={placeOf(i + 1, inside.length + 1)}
                  onPress={() => pick({ areaId: a.id, projectId: p.id })}
                />
              ))}
            </View>
          );
        })}
        {areas.length ? null : <Text style={styles.muted}>No areas yet. An area is an ongoing part of your life, like Work, Home or Health.</Text>}
        {onNewArea ? <OptionRow icon="plus" label="New area" chevron={false} place={placeOf(0, 1)} onPress={onNewArea} /> : null}
      </ScrollView>
    </Sheet>
  );
}
