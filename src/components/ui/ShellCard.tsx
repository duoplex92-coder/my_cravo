import type { PropsWithChildren } from "react";
import { clsx } from "clsx";

type ShellCardProps = PropsWithChildren<{
  className?: string;
}>;

export function ShellCard({ className, children }: ShellCardProps) {
  return (
    <div
      className={clsx(
        "rounded-2xl border border-neutral-150 bg-neutral-100 p-5 shadow-2xl shadow-black/10 backdrop-blur",
        className,
      )}
    >
      {children}
    </div>
  );
}

export function Pill({ label }: { label: string }) {
  return (
    <span className="rounded-full border border-violet-300/40 bg-violet-500/20 px-3 py-1 text-xs font-semibold text-violet-200">
      {label}
    </span>
  );
}
