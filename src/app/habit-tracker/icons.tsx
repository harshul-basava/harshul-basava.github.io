/* Simple solid icons for habit columns, drawn on a 24×24 grid and filled with
   currentColor (white in the tracker). Stored by name, so saved habits keep
   working if a drawing is tweaked later. */

const PATHS = {
  water:
    "M12 2.5c-.3 0-.6.2-.8.4C9 6 5.5 10.6 5.5 14.5a6.5 6.5 0 0 0 13 0C18.5 10.6 15 6 12.8 2.9c-.2-.2-.5-.4-.8-.4Z",
  book: "M2 4.8c3.4-1.1 6.6-.8 9 1.2v14.5c-2.4-1.9-5.6-2.2-9-1.1Zm20 0c-3.4-1.1-6.6-.8-9 1.2v14.5c2.4-1.9 5.6-2.2 9-1.1Z",
  moon: "M14.5 2.5a9.5 9.5 0 1 0 7 15.9A8 8 0 0 1 14.5 2.5Z",
  sun: "M12 7a5 5 0 1 1 0 10 5 5 0 0 1 0-10Zm-1-5h2v3h-2Zm0 17h2v3h-2ZM2 11h3v2H2Zm17 0h3v2h-3ZM4.2 5.6l1.4-1.4 2.1 2.1-1.4 1.4Zm12.1 12.1 1.4-1.4 2.1 2.1-1.4 1.4ZM4.2 18.4l2.1-2.1 1.4 1.4-2.1 2.1Zm12.1-12.1 2.1-2.1 1.4 1.4-2.1 2.1Z",
  dumbbell:
    "M1 10h2V8h3v8H3v-2H1Zm6-4h3v12H7Zm4 5h2v2h-2Zm3-5h3v12h-3Zm4 2h3v2h2v4h-2v2h-3Z",
  heart:
    "M12 21s-8.5-5.2-8.5-11.2A4.8 4.8 0 0 1 12 6.7a4.8 4.8 0 0 1 8.5 3.1C20.5 15.8 12 21 12 21Z",
  walk: "M13.4 1.6a2.2 2.2 0 1 1 0 4.4 2.2 2.2 0 0 1 0-4.4ZM11.3 6.9h2.7l-1.1 6.4h-2.7ZM10.3 12.9l2.6-.3 2.3 4.4 1.7 4.2-2.3.8-1.9-4.3ZM10.4 12.6l2.4.9-1.7 4.5-2.9 3.9-1.9-1.3 2.5-3.3ZM13.4 7.5l3.4 2.9 1.4 2.7-1.9.8-1.2-2.2-2.4-2ZM11.5 7.5l.9 2-2.8 2-1.2 2.5-1.9-.8 1.4-3Z",
  pill: "M8.5 21.5a6 6 0 0 1-4.2-10.2l7-7a6 6 0 0 1 8.4 8.4l-7 7a6 6 0 0 1-4.2 1.8Zm-2.8-8.8-.1.1a4 4 0 0 0 5.7 5.7l3.5-3.5-5.7-5.7Z",
  coffee:
    "M3 8h14v6a6 6 0 0 1-6 6H9a6 6 0 0 1-6-6Zm14 1h1.5a3.5 3.5 0 0 1 0 7H17v-2h1.5a1.5 1.5 0 0 0 0-3H17ZM2 21h16v2H2ZM7 2h2v4H7Zm4 1h2v3h-2Z",
  pencil: "M15.1 3.6a2 2 0 0 1 2.8 0l2.5 2.5a2 2 0 0 1 0 2.8L9 20.3 3 21l.7-6Z",
  music: "M9 4.5 20 2v13.5a3 3 0 1 1-2-2.8V6.6l-7 1.6v9.3a3 3 0 1 1-2-2.8Z",
  star: "m12 2 2.9 6.3 6.9.7-5.2 4.6 1.5 6.8L12 17l-6.1 3.4 1.5-6.8L2.2 9l6.9-.7Z",
  flame:
    "M12 22a7 7 0 0 1-7-7c0-3.6 2.3-5.7 3.8-7.6.6.9 1.2 2 2.2 2.4.3-2.8 1.5-5.6 3.8-7.8.3 3 1.6 5.3 2.9 7.2A9 9 0 0 1 19 15a7 7 0 0 1-7 7Z",
  bed: "M2 5h2v8h7V8h7a4 4 0 0 1 4 4v8h-2v-3H4v3H2Zm5.5 2a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5Z",
  phone:
    "M7 1.5h10A1.5 1.5 0 0 1 18.5 3v18a1.5 1.5 0 0 1-1.5 1.5H7A1.5 1.5 0 0 1 5.5 21V3A1.5 1.5 0 0 1 7 1.5Zm3 17v1.5h4v-1.5Z",
  bolt: "M13.5 1.5 4 13.5h6.5l-1 9L19 10.5h-6.5Z",
} as const;

export type IconName = keyof typeof PATHS;
export const ICON_NAMES = Object.keys(PATHS) as IconName[];

export function isIconName(name: string): name is IconName {
  return name in PATHS;
}

export function HabitIcon({ name }: { name: string }) {
  const d = isIconName(name) ? PATHS[name] : PATHS.star; // unknown -> star
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d={d} />
    </svg>
  );
}
