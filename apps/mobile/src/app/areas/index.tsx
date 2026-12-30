import { SectionList } from "react-native";
import { useRouter, type Href } from "expo-router";
import { groupAreasBySection } from "@mogoj/shared";
import { useAreas } from "../../lib/useData";
import { areasSummary } from "../../lib/pageSummary";
import { space } from "../../lib/theme";
import { useActions } from "../../components/Actions";
import { EntityIcon } from "../../components/EntityIcon";
import { OptionRow, placeOf, SectionHeader, SkeletonRows } from "../../components/list";
import { Button, EmptyState, IconButton, Screen } from "../../components/ui";
import { useRefresh } from "../../components/useRefresh";

const count = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;

/** Areas: the ongoing parts of life, with how much is open in each. */
export default function Areas() {
  const router = useRouter();
  const actions = useActions();
  const refreshControl = useRefresh();
  const { query, areas } = useAreas();
  return (
    <Screen title="Areas" subtitle={areasSummary(areas) || undefined} onBack right={<IconButton icon="plus" label="New area" onPress={() => actions.create("area")} />}>
      {/* Grouped by section (Life, Work…) like the web; no headings when no area has one */}
      <SectionList
        // With no areas the helper returns one empty group, which would hide the empty message
        sections={(areas.length ? groupAreasBySection(areas) : []).map((g) => ({ key: g.key ?? "__other", title: g.label, data: g.areas }))}
        stickySectionHeadersEnabled={false}
        renderSectionHeader={({ section }) => (section.title ? <SectionHeader title={section.title} count={section.data.length} /> : null)}
        keyExtractor={(a) => a.id}
        style={{ marginHorizontal: -space.lg }}
        contentContainerStyle={{ paddingHorizontal: space.lg, paddingBottom: space.xl, flexGrow: 1 }}
        refreshControl={refreshControl}
        ListEmptyComponent={
          query.isPending ? (
            <SkeletonRows count={5} />
          ) : !query.data ? (
            <EmptyState icon="cloud-off" title="Couldn't load areas" hint="Check your connection, then pull down to try again." />
          ) : (
            <EmptyState icon="compass" title="No areas yet" hint="An area is an ongoing part of your life, like Work, Home or Health. Projects live inside areas.">
              <Button label="New area" onPress={() => actions.create("area")} />
            </EmptyState>
          )
        }
        renderItem={({ item: a, index, section }) => (
          <OptionRow
            icon={<EntityIcon icon={a.icon} color={a.color} size={17} background />}
            label={a.name}
            hint={`${count(a.projectCount ?? 0, "project")}, ${count(a.openTaskCount ?? 0, "open task")}`}
            place={placeOf(index, section.data.length)}
            onPress={() => router.push(`/areas/${a.id}` as Href)}
          />
        )}
      />
    </Screen>
  );
}
