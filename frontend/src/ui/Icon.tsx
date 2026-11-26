const paths = {
  logo: "M4 6a2 2 0 0 1 2-2h11a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H6a2 2 0 0 1-2-2V6Zm4-2v16m3-8 2 2 4-4",
  tasks: "M9 6h11M9 12h11M9 18h11M3.5 6h.01m-.01 6h.01m-.01 6h.01",
  books: "M4 5h6a2 2 0 0 1 2 2v13a3 3 0 0 0-2-1H4V5Zm16 0h-6a2 2 0 0 0-2 2v13a3 3 0 0 1 2-1h6V5Z",
  plus: "M12 5v14M5 12h14",
  calendar: "M7 3v4m10-4v4M4 10h16M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Z",
  clock: "M12 7v5l3 2m6-2a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z",
  check: "m7.5 12 3 3 6-6m4.5 3a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z",
  pending: "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9 0h.01",
  edit: "M14.5 5.5 18.5 9.5M4 20l4.7-1 11-11a2.8 2.8 0 0 0-4-4l-11 11L4 20Z",
  delete: "M4 7h16M10 11v6m4-6v6m-7-10 1 13h8l1-13M9 7V4h6v3",
  left: "m15 6-6 6 6 6",
  right: "m9 6 6 6-6 6",
  stats: "M4 19h16M7 15v-3m5 3V8m5 7V5",
} as const;

export type IconName = keyof typeof paths;

export function Icon({ name }: { name: IconName }) {
  return (
    <svg aria-hidden="true" className="icon" viewBox="0 0 24 24"
      fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d={paths[name]} />
    </svg>
  );
}
