import { StyleSheet, View } from "react-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { JournalEntry } from "@mogoj/shared";
import { useSession } from "../lib/session";
import { docToText, textToDoc } from "../lib/myDay";
import { docParagraphs } from "../lib/para";
import { useAutosave } from "../lib/useAutosave";
import { colors, radius, space, type } from "../lib/theme";
import { SkeletonRows } from "./list";
import { Text, TextInput } from "./Text";
import { styles } from "./ui";

/** One day's journal as a plain text box that saves itself. Give it a `key` of the day. */
export function Journal({ day, tall }: { day: string; tall?: boolean }) {
  const { api } = useSession();
  const queryClient = useQueryClient();
  const entry = useQuery({
    queryKey: ["journal", "day", day],
    queryFn: () => api.request<JournalEntry | null>("GET", `/journal/day/${day}`),
  });
  const save = useMutation({
    mutationFn: (text: string) => api.request<JournalEntry | null>("PUT", `/journal/day/${day}`, { content: textToDoc(text) }),
    onSuccess: (saved) => {
      queryClient.setQueryData(["journal", "day", day], saved);
      void queryClient.invalidateQueries({ queryKey: ["journal"], exact: true }); // the Logbook's and the heatmap's list
    },
  });
  const stored = entry.data === undefined ? "" : docToText(entry.data?.content ?? null);
  // `keep`: a failed save has nowhere to wait, so what was typed stays in the box
  const field = useAutosave(stored ?? "", save.mutate, { keep: true });

  if (entry.isPending) return <SkeletonRows count={2} />;
  // Never show an empty box when the load failed: typing would overwrite the entry
  if (entry.isError) {
    return (
      <View style={s.box}>
        <Text style={styles.muted}>Couldn&apos;t load this entry. The journal needs a connection.</Text>
      </View>
    );
  }
  if (stored === null) {
    return (
      <View style={[s.box, { gap: space.sm }]}>
        {docParagraphs(entry.data?.content).map((p, i) => (
          <Text key={i} style={styles.text} selectable>
            {p}
          </Text>
        ))}
        <Text style={[type.meta, { color: colors.muted }]}>This entry has formatting, so edit it on the web to keep it.</Text>
      </View>
    );
  }
  return (
    <View style={{ gap: space.xs }}>
      <TextInput {...field} multiline placeholder="How was your day?" placeholderTextColor={colors.muted} accessibilityLabel="Journal" textAlignVertical="top" style={[type.body, s.box, tall && { minHeight: 320 }]} />
      <Text style={[type.meta, { color: save.isError ? colors.error : colors.muted, minHeight: 18 }]} accessibilityLiveRegion="polite">
        {save.isPending ? "Saving…" : save.isError ? "Couldn't save. Keep this screen open and type again once you're online" : save.isSuccess ? "Saved" : ""}
      </Text>
    </View>
  );
}

const s = StyleSheet.create({
  box: { minHeight: 140, color: colors.foreground, padding: space.lg, borderRadius: radius.md, borderWidth: 1, borderColor: colors.hairline, backgroundColor: colors.card },
});
