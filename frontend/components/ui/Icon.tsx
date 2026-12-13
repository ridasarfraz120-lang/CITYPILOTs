/** Small line-icon set (24px grid, 1.8 stroke). Replaces emoji so the UI looks the same on every device. */
const PATHS: Record<string, string> = {
  request: "M7 3h8l4 4v14H7z M15 3v4h4 M10 12h6 M10 16h6",
  message: "M4 5h16v11H9l-5 4z M8 9h8 M8 12h5",
  shield: "M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z M8.5 12l2.5 2.5 5-5",
  wrench: "M15 4a4.5 4.5 0 0 0-4 6.2L4 17.2 6.8 20l7-7A4.5 4.5 0 0 0 20 9l-3 3-3-3z",
  flag: "M5 21V4 M5 4h11l-2 4 2 4H5",
  route: "M6 20a2 2 0 1 0 0-4 2 2 0 0 0 0 4z M18 8a2 2 0 1 0 0-4 2 2 0 0 0 0 4z M8 18h6a3 3 0 0 0 0-6h-4a3 3 0 0 1 0-6h6",
  box: "M3 7.5L12 3l9 4.5v9L12 21l-9-4.5z M3 7.5L12 12l9-4.5 M12 12v9",
  cost: "M12 3v18 M16 7.5c0-1.7-1.8-3-4-3s-4 1.3-4 3 1.8 2.8 4 3.2 4 1.5 4 3.3-1.8 3-4 3-4-1.3-4-3",
  slip: "M3 8c3-3 5 3 9 0s6 3 9 0 M3 16c3-3 5 3 9 0s6 3 9 0",
  replan: "M20 11a8 8 0 0 0-14-4L4 9 M4 4v5h5 M4 13a8 8 0 0 0 14 4l2-2 M20 20v-5h-5",
  warn: "M12 3l10 18H2z M12 10v5 M12 18v.5",
  fuel: "M5 21V4h9v17 M3 21h13 M14 9h3l2 2v7a1.5 1.5 0 0 1-3 0v-3 M7 8h5",
  clock: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z M12 7v5l3 2",
  check: "M4 12.5l5 5L20 6.5",
  menu: "M4 6h16 M4 12h16 M4 18h16",
  truck: "M2 6h11v10H2z M13 9h4l3 3v4h-7 M6.5 19a1.8 1.8 0 1 0 0-3.6 1.8 1.8 0 0 0 0 3.6z M16.5 19a1.8 1.8 0 1 0 0-3.6 1.8 1.8 0 0 0 0 3.6z",
  map: "M9 4L3 6v14l6-2 6 2 6-2V4l-6 2z M9 4v14 M15 6v14",
  brain: "M12 4v16 M12 7a3 3 0 0 0-5.5-1A3 3 0 0 0 5 11a3 3 0 0 0 1 5 3 3 0 0 0 6 1 M12 7a3 3 0 0 1 5.5-1A3 3 0 0 1 19 11a3 3 0 0 1-1 5 3 3 0 0 1-6 1",
  chip: "M7 7h10v10H7z M10 3v4 M14 3v4 M10 17v4 M14 17v4 M3 10h4 M3 14h4 M17 10h4 M17 14h4",
  users: "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6 M16 4.5a3.5 3.5 0 0 1 0 6.5 M18 14.3c2.2.7 3.5 2.6 3.5 5.7",
  palette: "M12 3a9 9 0 0 0 0 18c1.5 0 2-1 1.6-2-.5-1.2.2-2.5 1.6-2.5H17a4 4 0 0 0 4-4C21 6.5 17 3 12 3z M7.5 11h.01 M10 7.5h.01 M14.5 7.5h.01",
  help: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.4-1 .9-1 1.7 M12 17v.5",
  play: "M7 4l13 8-13 8z",
  book: "M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z M4 19V5 M9 7h6",
  target: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M12 12h.01",
  grid: "M4 4h7v7H4z M13 4h7v7h-7z M4 13h7v7H4z M13 13h7v7h-7z",
  chart: "M4 20V8 M10 20V4 M16 20v-9 M22 20H2",
  cloud: "M7 18a4 4 0 0 1-.5-7.97A6 6 0 0 1 18 9a4.5 4.5 0 0 1-.5 9z",
  screen: "M3 5h18v11H3z M8 21h8 M12 16v5",
  left: "M15 5l-7 7 7 7",
  right: "M9 5l7 7-7 7",
  close: "M6 6l12 12 M18 6L6 18",
  sliders: "M4 7h10 M18 7h2 M4 17h2 M10 17h10 M16 5v4 M8 15v4",
};
export type IconName = keyof typeof PATHS;
export default function Icon({ name, size = 18 }: { name: string; size?: number }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      {(PATHS[name] || PATHS.route).split(" M").map((d, i) => <path key={i} d={(i ? "M" : "") + d} />)}
    </svg>
  );
}
