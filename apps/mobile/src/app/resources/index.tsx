import { FlatList } from "react-native";
import { useResources } from "../../lib/useData";
import { resourcesSummary } from "../../lib/pageSummary";
import { space } from "../../lib/theme";
import { useActions } from "../../components/Actions";
import { placeOf, SkeletonRows } from "../../components/list";
import { ResourceRow } from "../../components/ResourceRow";
import { Button, EmptyState, IconButton, Screen } from "../../components/ui";
import { useRefresh } from "../../components/useRefresh";

/** Resources: notes, links and files, newest first. */
export default function Resources() {
  const actions = useActions();
  const refreshControl = useRefresh();
  const { query, resources } = useResources();
  return (
    <Screen title="Resources" subtitle={resourcesSummary(resources) || undefined} onBack right={<IconButton icon="plus" label="New resource" onPress={() => actions.create("resource")} />}>
      <FlatList
        data={resources}
        keyExtractor={(r) => r.id}
        style={{ marginHorizontal: -space.lg }}
        contentContainerStyle={{ paddingHorizontal: space.lg, paddingBottom: space.xl, flexGrow: 1 }}
        refreshControl={refreshControl}
        ListEmptyComponent={
          query.isPending ? (
            <SkeletonRows count={6} />
          ) : !query.data ? (
            <EmptyState icon="cloud-off" title="Couldn't load resources" hint="Check your connection, then pull down to try again." />
          ) : (
            <EmptyState icon="file-text" title="No resources yet" hint="Keep notes and links you'll want again: a recipe, a manual, an article.">
              <Button label="New resource" onPress={() => actions.create("resource")} />
            </EmptyState>
          )
        }
        renderItem={({ item, index }) => <ResourceRow resource={item} place={placeOf(index, resources.length)} />}
      />
    </Screen>
  );
}
