import Link from "next/link";

export default function NotFound() {
  return (
    <div className="space-y-2 pt-24">
      <h1 className="font-serif text-[40px] leading-[1.05]">Not found</h1>
      <Link href="/" className="text-fg underline underline-offset-4">
        All ratings
      </Link>
    </div>
  );
}
