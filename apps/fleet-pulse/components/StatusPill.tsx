import type { DomainStatus } from "@/lib/types";

const styles: Record<DomainStatus, string> = {
  ok: "bg-emerald-500/10 text-emerald-300 border-emerald-500/20",
  watch: "bg-amber-500/10 text-amber-200 border-amber-500/25",
  broken: "bg-red-500/10 text-red-300 border-red-500/25",
};

export function StatusPill({ status }: { status: DomainStatus }) {
  return (
    <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium uppercase tracking-wide ${styles[status]}`}>
      {status}
    </span>
  );
}