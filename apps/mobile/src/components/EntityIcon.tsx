import { Image, View } from "react-native";
import type { LucideIcon } from "lucide-react-native";
import Folder from "lucide-react-native/icons/folder";
import { ICON_LIBRARY, isImageIcon, isLucideIconName } from "../lib/iconRegistry";
import { colors } from "../lib/theme";
import { Text } from "./Text";

/**
 * Project/area icon, same rules as the web's EntityIcon: an image URL, one of the web's Lucide
 * icons by name (tinted with the entity colour), an emoji, or the fallback icon.
 */
export function EntityIcon({
  icon,
  color,
  size = 16,
  fallback: Fallback = Folder,
  background = false,
}: {
  icon?: string | null;
  color?: string | null;
  size?: number;
  fallback?: LucideIcon;
  /** Tinted rounded-square chip behind the icon (list/card size). */
  background?: boolean;
}) {
  // Black is the API's "no colour chosen", and would vanish on this background
  const tint = !color || color === "#000000" ? colors.muted : color;
  let content;
  if (icon && isImageIcon(icon)) {
    const s = background ? Math.round(size * 2.2) : size;
    return <Image source={{ uri: icon }} style={{ width: s, height: s, borderRadius: background ? 10 : 4 }} />;
  } else if (icon && isLucideIconName(icon)) {
    const Icon = ICON_LIBRARY[icon]!;
    content = <Icon size={size} color={tint} strokeWidth={1.9} />;
  } else if (icon && !/^\w+$/.test(icon)) {
    // An emoji. A plain word is an icon name this version doesn't know: show the fallback, not the word
    content = <Text style={{ fontSize: size, lineHeight: size * 1.2 }}>{icon}</Text>;
  } else {
    content = <Fallback size={size} color={tint} strokeWidth={1.9} />;
  }
  if (!background) return content;
  const box = Math.round(size * 2.2);
  return (
    <View
      style={{
        width: box,
        height: box,
        borderRadius: 10,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: `${tint}1f`,
      }}
    >
      {content}
    </View>
  );
}
