import { memo } from "react";
import { FlatList, Pressable, ScrollView, StyleSheet, View } from "react-native";
import * as Haptics from "expo-haptics";
import { ICON_COLORS } from "../lib/iconColors";
import { ICON_LIBRARY } from "../lib/iconRegistry";
import { colors, radius, space, TOUCH } from "../lib/theme";
import { Icon } from "./Icon";
import { Sheet } from "./Sheet";

const NAMES = Object.keys(ICON_LIBRARY);
const COLUMNS = 6;

/** Icon and colour of a project or area, from the web's own set. Emoji and images are set on the web. */
export function IconSheet({ visible, icon, color, onChange, onClose }: { visible: boolean; icon: string; color: string; onChange: (next: { icon?: string; color?: string }) => void; onClose: () => void }) {
  return (
    <Sheet visible={visible} onClose={onClose} title="Icon and colour">
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.swatches} contentContainerStyle={{ paddingHorizontal: space.sm }}>
        {ICON_COLORS.map((c, i) => (
          <Pressable
            key={c}
            accessibilityRole="button"
            accessibilityLabel={`Colour ${i + 1} of ${ICON_COLORS.length}`}
            accessibilityState={{ selected: c === color }}
            onPress={() => {
              void Haptics.selectionAsync();
              onChange({ color: c });
            }}
            style={s.swatchHit}
          >
            <View style={[s.swatch, { backgroundColor: c }]}>{c === color ? <Icon name="check" size={16} color={colors.background} /> : null}</View>
          </Pressable>
        ))}
      </ScrollView>
      <FlatList
        data={NAMES}
        numColumns={COLUMNS}
        keyExtractor={(n) => n}
        style={{ height: 340 }}
        initialNumToRender={48}
        extraData={`${icon}${color}`}
        renderItem={({ item }) => <Cell name={item} selected={item === icon} color={color} onPress={onChange} />}
      />
    </Sheet>
  );
}

const Cell = memo(function Cell({ name, selected, color, onPress }: { name: string; selected: boolean; color: string; onPress: (next: { icon: string }) => void }) {
  const Glyph = ICON_LIBRARY[name]!;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={name.replace(/(\D)([A-Z0-9])/g, "$1 $2")}
      accessibilityState={{ selected }}
      onPress={() => {
        void Haptics.selectionAsync();
        onPress({ icon: name });
      }}
      style={({ pressed }) => [s.cell, (pressed || selected) && { backgroundColor: colors.cardPressed }]}
    >
      <Glyph size={22} color={selected ? color : colors.muted} strokeWidth={1.9} />
    </Pressable>
  );
});

const s = StyleSheet.create({
  swatches: { flexGrow: 0, marginHorizontal: -space.lg },
  swatchHit: { width: TOUCH, height: TOUCH, alignItems: "center", justifyContent: "center" },
  swatch: { width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  cell: { flex: 1 / COLUMNS, height: 52, alignItems: "center", justifyContent: "center", borderRadius: radius.sm },
});
