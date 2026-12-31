import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="container flex min-h-[60dvh] flex-col items-center justify-center py-16 text-center">
      <p className="font-display text-6xl font-bold uppercase tracking-wide text-primary">404</p>
      <h1 className="mt-4 font-display text-2xl font-bold uppercase tracking-wide">
        Part not found
      </h1>
      <p className="mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
        We couldn&apos;t find that page. It may have moved, or the part is no longer in the catalog.
        Try finding parts for your vehicle instead.
      </p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <Button asChild>
          <Link href="/#find">Find parts for your vehicle</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/parts">Browse all parts</Link>
        </Button>
      </div>
      <p className="mt-6 text-sm text-muted-foreground">
        Or <Link href="/" className="text-primary hover:underline">go home</Link> ·{" "}
        <Link href="/search" className="text-primary hover:underline">search parts</Link>
      </p>
    </div>
  );
}
