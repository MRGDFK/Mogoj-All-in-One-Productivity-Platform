import { useMemo, useState } from "react";
import { FlatList } from "react-native";
import { useRouter, type Href } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import type { JournalListItem } from "@mogoj/shared";
import { useSession } from "../../lib/session";
import { fullDay } from "../../lib/agenda";
import { logbookSummary } from "../../lib/pageSummary";
import { colors, space } from "../../lib/theme";
import { OptionRow, placeOf, SkeletonRows } from "../../components/list";
import { TextInput } from "../../components/Text";
import { Button, EmptyState, Screen, styles } from "../../components/ui";
import { useRefresh } from "../../components/useRefresh";

const dayName = (day: string) => `${fullDay(day)}, ${day.slice(0, 4)}`;

/** Logbook: every day you wrote in the journal, newest first. */
export default function Logbook() {
  const { api, status } = useSession();
  const router = useRouter();
  const refreshControl = useRefresh();
  const [text, setText] = useState("");
  const list = useQuery({ queryKey: ["journal"], enabled: status === "signedIn", queryFn: () => api.request<JournalListItem[]>("GET", "/journal") });
  // A cleared entry keeps its row but has nothing to read
  const written = useMemo(() => (list.data ?? []).filter((e) => e.wordCount > 0 || e.highlight).sort((a, b) => b.day.localeCompare(a.day)), [list.data]);
  const q = text.trim().toLowerCase();
  const rows = q ? written.filter((e) => [dayName(e.day), e.preview, e.highlight ?? ""].some((x) => x.toLowerCase().includes(q))) : written;

  return (
    <Screen title="Logbook" subtitle={logbookSummary(written) || undefined} onBack>
      {written.length ? (
        <TextInput value={text} onChangeText={setText} placeholder="Search entries" placeholderTextColor={colors.muted} returnKeyType="search" accessibilityLabel="Search entries" style={[styles.input, { marginBottom: space.md }]} />
      ) : null}
      <FlatList
        data={rows}
        keyExtractor={(e) => e.day}
        keyboardShouldPersistTaps="handled"
        style={{ marginHorizontal: -space.lg }}
        contentContainerStyle={{ paddingHorizontal: space.lg, paddingBottom: space.xl, flexGrow: 1 }}
        refreshControl={refreshControl}
        ListEmptyComponent={
          list.isPending ? (
            <SkeletonRows count={6} />
          ) : !list.data ? (
            <EmptyState icon="cloud-off" title="Couldn't load the logbook" hint="The journal needs a connection. Pull down to try again." />
          ) : q ? (
            <EmptyState title={`Nothing matches “${text.trim()}”`} />
          ) : (
            <EmptyState icon="book-open" title="Nothing written yet" hint="Each day you write on My Day is kept here.">
              <Button label="Write today's entry" onPress={() => router.replace("/my-day")} />
            </EmptyState>
          )
        }
        renderItem={({ item: e, index }) => (
          <OptionRow label={dayName(e.day)} hint={(e.highlight || e.preview).slice(0, 120)} place={placeOf(index, rows.length)} onPress={() => router.push(`/logbook/${e.day}` as Href)} />
        )}
      />
    </Screen>
  );
}
