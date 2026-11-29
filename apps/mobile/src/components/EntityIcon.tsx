import { Image, Text, View } from "react-native";
import type { LucideIcon } from "lucide-react-native";
import Folder from "lucide-react-native/icons/folder";
import { ICON_LIBRARY, isImageIcon, isLucideIconName } from "../lib/iconRegistry";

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
  const tint = color || "#8b8f99";
  let content;
  if (icon && isImageIcon(icon)) {
    const s = background ? Math.round(size * 2.2) : size;
    return <Image source={{ uri: icon }} style={{ width: s, height: s, borderRadius: background ? 10 : 4 }} />;
  } else if (icon && isLucideIconName(icon)) {
    const Icon = ICON_LIBRARY[icon]!;
    content = <Icon size={size} color={tint} strokeWidth={1.9} />;
  } else if (icon) {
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
        backgroundColor: `${tint}26`,
        borderWidth: 1,
        borderColor: `${tint}40`,
        boxShadow: `inset 0 1px 0 rgba(255,255,255,0.08), 0 0 16px -6px ${tint}`,
      }}
    >
      {content}
    </View>
  );
}
