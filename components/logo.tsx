import Link from "next/link";
import { cn } from "@/lib/utils";

/** A page with a folded corner, in an orange square. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={cn("size-7 shrink-0", className)} aria-hidden>
      <rect width="32" height="32" rx="8" className="fill-brand" />
      <path d="M10 7.5h8.5L23 12v12a.5.5 0 0 1-.5.5h-12.5A.5.5 0 0 1 9.5 24V8a.5.5 0 0 1 .5-.5Z" fill="#fff" />
      <path d="M18.5 7.5V12H23" className="fill-brand-2" />
      <path d="M12.5 16.5h7M12.5 19.5h4.5" className="stroke-brand" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

export function Logo({ className, href = "/" }: { className?: string; href?: string }) {
  return (
    <Link
      href={href}
      className={cn("flex items-center gap-2 rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50", className)}
    >
      <LogoMark />
      <span className="text-[17px] font-semibold tracking-tight">Pagecraft</span>
    </Link>
  );
}
