import Svg, { Path } from "react-native-svg";
import { color } from "./theme";

const PATHS = {
  shelf: "M4 9h16M4 19h16M6 9V5h4v4M13 9V4h5v5M7 19v-5h5v5M15 19v-4h3v4",
  box: "M4 8l8-4 8 4v8l-8 4-8-4zM4 8l8 4 8-4M12 12v8",
  scan: "M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M8 9v6M12 9v6M16 9v6",
  leaf: "M5 20C5 10 10 5 20 4c0 10-5 15-13 14M5 20c2-5 5-8 9-10",
  menu: "M4 7h16M4 12h16M4 17h10",
  check: "M5 13l4 4L19 7",
  close: "M6 6l12 12M18 6L6 18",
  down: "M6 9l6 6 6-6",
  right: "M9 5l7 7-7 7",
  back: "M15 5l-7 7 7 7",
  undo: "M9 7H15a5 5 0 010 10H8M9 7l-3.5 0M9 3.5L5.5 7 9 10.5",
  moon: "M20 14.5A8.5 8.5 0 019.5 4a8.5 8.5 0 1010.5 10.5z",
  sun: "M12 8a4 4 0 100 8 4 4 0 000-8zM12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4",
  search: "M11 4a7 7 0 100 14 7 7 0 000-14zM16.5 16.5L21 21",
  plus: "M12 5v14M5 12h14",
  minus: "M5 12h14",
  camera: "M4 8h3.5L9 5.5h6L16.5 8H20v11H4zM12 10.5a3 3 0 100 6 3 3 0 000-6z",
  flash: "M13 3L5 14h6l-1 7 8-11h-6z",
  calendar: "M5 6h14v14H5zM5 10.5h14M9 3.5V7M15 3.5V7",
  bell: "M6 16v-5a6 6 0 0112 0v5l1.5 2h-15zM10 20.5h4",
  heart: "M12 20S4 15 4 9.2A4.2 4.2 0 0112 7a4.2 4.2 0 018 2.2C20 15 12 20 12 20z",
  trash: "M5 7h14M9 7V4.5h6V7M7 7l1 13h8l1-13",
  count: "M5 5h14v14H5zM9 12l2 2 4-4.5",
  spark: "M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 16v4M17 18h4",
  refresh: "M19 12a7 7 0 11-2-5M19 3.5V7.5h-4",
  pencil: "M5 19h3.5L19 8.5 15.5 5 5 15.5zM13 7.5l3.5 3.5",
  image: "M4 5h16v14H4zM4 16l4.5-4.5 4 4 3-3L20 17M15 9.5h0.01",
  info: "M12 3.5a8.5 8.5 0 100 17 8.5 8.5 0 000-17zM12 11v5M12 8h0.01",
  truck: "M2.5 6H14v10.5H9.7M5 16.5H2.5V6M14 9.5h4l3.5 3.5v3.5H20M15.3 16.5H14M7.3 14.5a2.2 2.2 0 100 4.4 2.2 2.2 0 000-4.4zM17.6 14.5a2.2 2.2 0 100 4.4 2.2 2.2 0 000-4.4z",
  send: "M12 15V4M8 7.8L12 3.8l4 4M5.5 12v8h13v-8",
  pin: "M12 21c-4-4.3-6.5-7.7-6.5-11a6.5 6.5 0 0113 0c0 3.3-2.5 6.7-6.5 11zM12 7.6a2.4 2.4 0 100 4.8 2.4 2.4 0 000-4.8z",
} as const;
export type IconName = keyof typeof PATHS;

type Props = { name: IconName; size?: number; tone?: string; weight?: number };
export function Icon({ name, size = 24, tone = color.ink, weight = 2 }: Props) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d={PATHS[name]} stroke={tone} strokeWidth={weight} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}
