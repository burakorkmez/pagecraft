"use client";

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useProject } from "@/lib/project-store";
import { MODELS } from "@/lib/models";
import { cn } from "@/lib/utils";

const TAG_STYLES: Record<string, string> = {
  Free: "bg-emerald-500/10 text-emerald-700",
  Cheap: "bg-sky-500/10 text-sky-700",
  Fast: "bg-amber-500/10 text-amber-700",
  Best: "bg-violet-500/10 text-violet-700",
};

export function ModelSelect({ className }: { className?: string }) {
  const { model, setModel } = useProject();

  return (
    <Select value={model} onValueChange={setModel}>
      <SelectTrigger
        size="sm"
        aria-label="AI model"
        className={cn("h-8 rounded-full border-transparent bg-muted/70 px-3 text-xs font-medium shadow-none hover:bg-muted", className)}
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent position="popper" align="start" className="w-64">
        {MODELS.map((m) => (
          <SelectItem key={m.id} value={m.id} className="py-1.5">
            <span className="flex flex-col items-start! gap-0.5">
              <span className="flex items-center gap-2 font-medium">
                {m.name}
                {m.tag && (
                  <span className={cn("rounded-full px-1.5 py-px text-[10px] font-semibold", TAG_STYLES[m.tag])}>{m.tag}</span>
                )}
              </span>
              <span className="text-[11px] text-muted-foreground tabular-nums in-data-[slot=select-value]:hidden">
                {m.provider} · {m.input === 0 ? "Free" : `$${m.input} / $${m.output} per 1M tokens`}
              </span>
            </span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
