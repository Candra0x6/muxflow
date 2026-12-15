import Link from "next/link";

export function Logo({ className = "", href = "#hero" }: { className?: string; href?: string }) {
  const classes = `flex w-[140px] shrink-0 items-center text-black ${className}`;
  const wordmark = <p className="arche-logo">MUXFLOW</p>;
  return href.startsWith("/") ? (
    <Link href={href} aria-label="MuxFlow home" className={classes}>
      {wordmark}
    </Link>
  ) : (
    <a href={href} aria-label="MuxFlow home" className={classes}>
      {wordmark}
    </a>
  );
}
