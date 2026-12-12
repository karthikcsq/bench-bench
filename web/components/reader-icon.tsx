const strokes = {
  back: "M20 12H4m7-7-7 7 7 7",
  right: "M8 5l7 7-7 7",
  down: "M5 9l7 7 7-7",
  external: "M5 19 19 5M6 5h13v13",
  info: "M12 11v5M12 7.5v.2",
  fail: "m8 8 8 8m0-8-8 8",
  pass: "m7 12 3.5 3.5 6.5-7",
  unknown: "M9 9a3 3 0 1 1 5.6 1.5c-.7 1.1-2.6 1.5-2.6 3M12 16.5v.1",
  half: "M12 2a10 10 0 0 0 0 20Z",
  na: "M8 12h8",
  tune: "M3 6h3m4 0h11M3 12h11m4 0h3M3 18h4m4 0h10M10 6a2 2 0 1 1-4 0 2 2 0 0 1 4 0m8 6a2 2 0 1 1-4 0 2 2 0 0 1 4 0m-7 6a2 2 0 1 1-4 0 2 2 0 0 1 4 0",
  data: "M3 6c0-5 18-5 18 0s-18 5-18 0v12c0 5 18 5 18 0V6M3 12c0 5 18 5 18 0",
  reset: "M4 4v6h6M4 10a8 8 0 1 1 1.7 7",
  download: "M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4",
};
export function Icon({ name, size = 17 }: { name: keyof typeof strokes; size?: number }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {["info", "fail", "pass", "unknown", "na", "half"].includes(name) && <circle cx="12" cy="12" r="10" />}
      <path d={strokes[name]} fill={name === "half" ? "currentColor" : "none"} />
    </svg>
  );
}
