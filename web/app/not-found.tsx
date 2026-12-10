import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-6xl space-y-2 px-5 pt-24">
      <h1 className="text-lg font-semibold">Not found</h1>
      <Link href="/" className="text-accent hover:underline">
        Leaderboard
      </Link>
    </div>
  );
}
