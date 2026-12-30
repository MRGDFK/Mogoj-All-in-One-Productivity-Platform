import { useMemo } from "react";
import { Alert, SectionList, View } from "react-native";
import FolderKanban from "lucide-react-native/icons/folder-kanban";
import type { PendingCreate } from "../../lib/outbox";
import { useOutbox } from "../../lib/outboxContext";
import { groupProjects, projectsSummary } from "../../lib/projects";
import { useProjects, useTasks } from "../../lib/useData";
import { space } from "../../lib/theme";
import { useActions } from "../../components/Actions";
import { EntityIcon } from "../../components/EntityIcon";
import { OptionRow, placeOf, SectionHeader, SkeletonRows } from "../../components/list";
import { ProjectRow } from "../../components/ProjectRow";
import { OfflineMarker } from "../../components/TabBar";
import { Button, EmptyState, IconButton, Screen, useBottomInset } from "../../components/ui";
import { useRefresh } from "../../components/useRefresh";

export default function Projects() {
  const outbox = useOutbox();
  const actions = useActions();
  const bottom = useBottomInset();
  const refreshControl = useRefresh();
  const { query, projects, created } = useProjects();
  const { counts } = useTasks();
  const sections = useMemo(() => groupProjects(projects), [projects]);

  const options = (c: PendingCreate) =>
    Alert.alert("Couldn't create this project", c.error ?? "The server rejected it.", [
      { text: "Discard", style: "destructive", onPress: () => outbox.discard(c.opId) },
      { text: "Try again", onPress: () => outbox.retry(c.opId) },
    ]);

  return (
    <Screen
      title="Projects"
      subtitle={query.data && projects.length ? projectsSummary(projects, counts) : undefined}
      menu
      right={
        <>
          <OfflineMarker />
          <IconButton icon="plus" label="New project" onPress={() => actions.create("project")} />
        </>
      }
    >
      <SectionList
        sections={sections}
        keyExtractor={(p) => p.id}
        stickySectionHeadersEnabled={false}
        style={{ marginHorizontal: -space.lg }}
        contentContainerStyle={{ paddingHorizontal: space.lg, paddingBottom: bottom, flexGrow: 1 }}
        refreshControl={refreshControl}
        ListHeaderComponent={
          created.length ? (
            <View>
              <SectionHeader title="Waiting to sync" count={created.length} />
              {created.map((c, i) => (
                <OptionRow
                  key={c.key}
                  icon={<EntityIcon icon={c.input.icon as string} color={c.input.color as string} size={17} background fallback={FolderKanban} />}
                  label={c.title}
                  hint={c.sync === "failed" ? `${c.error ?? "Couldn't sync"}. Tap for options` : "Opens once you're online"}
                  chevron={false}
                  disabled={c.sync !== "failed"}
                  place={placeOf(i, created.length)}
                  onPress={() => options(c)}
                />
              ))}
            </View>
          ) : undefined
        }
        ListEmptyComponent={
          query.isPending ? (
            <SkeletonRows count={6} />
          ) : !query.data ? (
            <EmptyState icon="cloud-off" title="Couldn't load your projects" hint="Check your connection, then pull down to try again." />
          ) : created.length ? undefined : (
            <EmptyState icon="folder-kanban" title="No projects yet" hint="A project is anything that takes more than one task and has an end, like “Move house”.">
              <Button label="New project" onPress={() => actions.create("project")} />
            </EmptyState>
          )
        }
        renderSectionHeader={({ section }) => <SectionHeader title={section.title} count={section.data.length} />}
        renderItem={({ item, index, section }) => <ProjectRow project={item} counts={counts.get(item.id)} place={placeOf(index, section.data.length)} />}
      />
    </Screen>
  );
}
