// Every icon of the phone's own interface, from lucide like the web's. Project and area icons are EntityIcon's.
// Per-icon imports: Metro does not tree-shake, so importing from the package root would bundle every icon.
import type { LucideIcon } from "lucide-react-native";
import AlarmClock from "lucide-react-native/icons/alarm-clock";
import AlignLeft from "lucide-react-native/icons/align-left";
import Archive from "lucide-react-native/icons/archive";
import ArchiveRestore from "lucide-react-native/icons/archive-restore";
import ArrowUp from "lucide-react-native/icons/arrow-up";
import Bell from "lucide-react-native/icons/bell";
import BellRing from "lucide-react-native/icons/bell-ring";
import BookOpen from "lucide-react-native/icons/book-open";
import Briefcase from "lucide-react-native/icons/briefcase";
import Calendar from "lucide-react-native/icons/calendar";
import CalendarArrowUp from "lucide-react-native/icons/calendar-arrow-up";
import CalendarDays from "lucide-react-native/icons/calendar-days";
import CalendarX from "lucide-react-native/icons/calendar-x";
import Check from "lucide-react-native/icons/check";
import CheckCheck from "lucide-react-native/icons/check-check";
import ChevronDown from "lucide-react-native/icons/chevron-down";
import ChevronLeft from "lucide-react-native/icons/chevron-left";
import ChevronRight from "lucide-react-native/icons/chevron-right";
import ChevronUp from "lucide-react-native/icons/chevron-up";
import Circle from "lucide-react-native/icons/circle";
import CircleAlert from "lucide-react-native/icons/circle-alert";
import CircleCheck from "lucide-react-native/icons/circle-check";
import CircleDashed from "lucide-react-native/icons/circle-dashed";
import CircleDot from "lucide-react-native/icons/circle-dot";
import Clock from "lucide-react-native/icons/clock";
import Cloud from "lucide-react-native/icons/cloud";
import CloudCheck from "lucide-react-native/icons/cloud-check";
import CloudFog from "lucide-react-native/icons/cloud-fog";
import CloudLightning from "lucide-react-native/icons/cloud-lightning";
import CloudMoon from "lucide-react-native/icons/cloud-moon";
import CloudOff from "lucide-react-native/icons/cloud-off";
import CloudRain from "lucide-react-native/icons/cloud-rain";
import CloudSnow from "lucide-react-native/icons/cloud-snow";
import CloudSun from "lucide-react-native/icons/cloud-sun";
import CloudUpload from "lucide-react-native/icons/cloud-upload";
import Compass from "lucide-react-native/icons/compass";
import Ellipsis from "lucide-react-native/icons/ellipsis";
import ExternalLink from "lucide-react-native/icons/external-link";
import File from "lucide-react-native/icons/file";
import FileText from "lucide-react-native/icons/file-text";
import Flag from "lucide-react-native/icons/flag";
import Folder from "lucide-react-native/icons/folder";
import FolderKanban from "lucide-react-native/icons/folder-kanban";
import ImageIcon from "lucide-react-native/icons/image";
import Inbox from "lucide-react-native/icons/inbox";
import LayoutDashboard from "lucide-react-native/icons/layout-dashboard";
import Lightbulb from "lucide-react-native/icons/lightbulb";
import Link from "lucide-react-native/icons/link";
import ListTodo from "lucide-react-native/icons/list-todo";
import Locate from "lucide-react-native/icons/locate";
import MapPin from "lucide-react-native/icons/map-pin";
import Menu from "lucide-react-native/icons/menu";
import Mic from "lucide-react-native/icons/mic";
import Moon from "lucide-react-native/icons/moon";
import Pencil from "lucide-react-native/icons/pencil";
import Plus from "lucide-react-native/icons/plus";
import Repeat from "lucide-react-native/icons/repeat";
import Search from "lucide-react-native/icons/search";
import Settings from "lucide-react-native/icons/settings";
import SlidersHorizontal from "lucide-react-native/icons/sliders-horizontal";
import Sun from "lucide-react-native/icons/sun";
import Sunrise from "lucide-react-native/icons/sunrise";
import Trash2 from "lucide-react-native/icons/trash-2";
import Undo2 from "lucide-react-native/icons/undo-2";
import X from "lucide-react-native/icons/x";
import Zap from "lucide-react-native/icons/zap";
import LogOut from "lucide-react-native/icons/log-out";
import Mail from "lucide-react-native/icons/mail";
import MessageCircleWarning from "lucide-react-native/icons/message-circle-warning";
import { colors } from "../lib/theme";

const ICONS = {
  "message-circle-warning": MessageCircleWarning,
  mail: Mail,
  "log-out": LogOut,
  "alarm-clock": AlarmClock,
  "align-left": AlignLeft,
  archive: Archive,
  "archive-restore": ArchiveRestore,
  "arrow-up": ArrowUp,
  bell: Bell,
  "bell-ring": BellRing,
  "book-open": BookOpen,
  briefcase: Briefcase,
  calendar: Calendar,
  "calendar-arrow-up": CalendarArrowUp,
  "calendar-days": CalendarDays,
  "calendar-x": CalendarX,
  check: Check,
  "check-check": CheckCheck,
  "chevron-down": ChevronDown,
  "chevron-left": ChevronLeft,
  "chevron-right": ChevronRight,
  "chevron-up": ChevronUp,
  circle: Circle,
  "circle-alert": CircleAlert,
  "circle-check": CircleCheck,
  "circle-dashed": CircleDashed,
  "circle-dot": CircleDot,
  clock: Clock,
  cloud: Cloud,
  "cloud-check": CloudCheck,
  "cloud-fog": CloudFog,
  "cloud-lightning": CloudLightning,
  "cloud-moon": CloudMoon,
  "cloud-off": CloudOff,
  "cloud-rain": CloudRain,
  "cloud-snow": CloudSnow,
  "cloud-sun": CloudSun,
  "cloud-upload": CloudUpload,
  compass: Compass,
  ellipsis: Ellipsis,
  "external-link": ExternalLink,
  file: File,
  "file-text": FileText,
  flag: Flag,
  folder: Folder,
  "folder-kanban": FolderKanban,
  image: ImageIcon,
  inbox: Inbox,
  "layout-dashboard": LayoutDashboard,
  lightbulb: Lightbulb,
  link: Link,
  "list-todo": ListTodo,
  locate: Locate,
  "map-pin": MapPin,
  menu: Menu,
  mic: Mic,
  moon: Moon,
  pencil: Pencil,
  plus: Plus,
  repeat: Repeat,
  search: Search,
  settings: Settings,
  "sliders-horizontal": SlidersHorizontal,
  sun: Sun,
  sunrise: Sunrise,
  "trash-2": Trash2,
  "undo-2": Undo2,
  x: X,
  zap: Zap,
} satisfies Record<string, LucideIcon>;

export type IconName = keyof typeof ICONS;

export function Icon({
  name,
  size = 20,
  color = colors.muted,
  filled = false,
  label,
}: {
  name: IconName;
  size?: number;
  color?: string;
  /** Solid shape, for an icon that stands for something switched on. */
  filled?: boolean;
  /** Only when the icon is the sole sign of something; decorative ones stay silent to TalkBack. */
  label?: string;
}) {
  const Glyph = ICONS[name];
  return (
    <Glyph
      size={size}
      color={color}
      strokeWidth={size <= 16 ? 2.2 : 1.9}
      fill={filled ? color : "none"}
      {...(label ? { accessible: true, accessibilityLabel: label } : { importantForAccessibility: "no" as const })}
    />
  );
}
