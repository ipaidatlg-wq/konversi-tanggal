import type { Segment, Token } from "@/lib/types";
import { TYPE_LABEL, TYPE_STYLE, tokenSummary } from "@/lib/types";
import { cn } from "@/lib/utils";

export function SegmentBreakdown({ segments, testId }: { segments: Segment[]; testId?: string }) {
  return (
    <div className="flex flex-wrap gap-1.5" data-testid={testId}>
      {segments.map((s, i) => (
        <div
          key={i}
          className={cn("animate-rise rounded border px-2 py-1 text-center", TYPE_STYLE[s.type])}
          style={{ animationDelay: `${i * 40}ms` }}
        >
          <div className="font-mono text-lg font-bold tracking-wider">{s.text || "·"}</div>
          <div className="text-[10px] uppercase tracking-widest opacity-80">{TYPE_LABEL[s.type]}</div>
        </div>
      ))}
    </div>
  );
}

export function FormulaPills({ tokens }: { tokens: Token[] }) {
  return (
    <div className="flex flex-wrap gap-1">
      {tokens.map((t, i) => (
        <span
          key={i}
          className={cn("rounded border px-1.5 py-0.5 font-mono text-xs font-semibold", TYPE_STYLE[t.type])}
          title={`${TYPE_LABEL[t.type]}${t.table_id ? ` · tabel ${t.table_id}` : ""}`}
        >
          {tokenSummary(t)}
          {t.encoding !== "plain" && t.type !== "literal" ? "*" : ""}
        </span>
      ))}
    </div>
  );
}
