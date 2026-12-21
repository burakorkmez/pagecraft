"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Coins, Info, Loader2, RotateCcw, Timer } from "lucide-react";
import { LogoMark } from "@/components/logo";
import { PromptBox } from "@/components/prompt-box";
import { formatCost, formatDuration, getModel } from "@/lib/models";
import { parseResponse } from "@/lib/parse";
import { useProject, type Message, type Status } from "@/lib/project-store";
import { useElapsed } from "@/lib/use-elapsed";
import { cn } from "@/lib/utils";

const QUICK_EDITS = ["Make it dark", "Add a pricing section", "Add testimonials", "Use blue accents"];

export const STEP_LABELS: Record<Status, string> = {
  idle: "Done",
  thinking: "Understanding your request",
  image: "Generating hero image",
  writing: "Writing code",
};

export function ChatPanel({ className }: { className?: string }) {
  const { project, status, generate, stop, currentVersion } = useProject();
  const [prompt, setPrompt] = useState("");
  const endRef = useRef<HTMLDivElement>(null);
  const busy = status !== "idle";

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [project.messages.length, status]);

  const send = () => {
    generate(prompt.trim());
    setPrompt("");
  };

  return (
    <aside className={cn("flex min-h-0 shrink-0 flex-col overflow-hidden rounded-xl border bg-background", className)}>
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-5 [scrollbar-width:thin]">
        <div className="space-y-6">
          {project.messages.map((message) => (
            <ChatMessage key={message.id} message={message} />
          ))}
          {busy && <GeneratingMessage />}
          <div ref={endRef} />
        </div>
      </div>

      <div className="space-y-2.5 border-t bg-background p-3">
        {!busy && currentVersion && (
          <div className="-mx-3 flex gap-1.5 overflow-x-auto px-3 [scrollbar-width:none]">
            {QUICK_EDITS.map((edit) => (
              <button
                key={edit}
                onClick={() => setPrompt(edit)}
                className="shrink-0 rounded-full border px-2.5 py-1 text-xs text-muted-foreground transition-colors hover:border-foreground/20 hover:text-foreground"
              >
                {edit}
              </button>
            ))}
          </div>
        )}
        <PromptBox
          value={prompt}
          onChange={setPrompt}
          onSubmit={send}
          busy={busy}
          onStop={stop}
          placeholder={currentVersion ? "Ask Pagecraft to change something…" : "Describe your website…"}
        />
      </div>
    </aside>
  );
}

function Avatar({ spinning = false }: { spinning?: boolean }) {
  return (
    <div className="relative mt-0.5 size-6 shrink-0">
      <LogoMark className="size-6" />
      {spinning && <span className="absolute -inset-1 animate-spin rounded-[11px] border-2 border-transparent border-t-brand-2" />}
    </div>
  );
}

function ChatMessage({ message }: { message: Message }) {
  const { currentVersion, restore, project, status } = useProject();

  if (message.role === "user") {
    return (
      <div className="flex animate-in justify-end duration-300 fade-in slide-in-from-bottom-1">
        <p className="max-w-[85%] rounded-2xl rounded-br-md bg-muted px-3.5 py-2.5 text-sm leading-relaxed whitespace-pre-wrap">
          {message.content}
        </p>
      </div>
    );
  }

  if (message.kind === "notice") {
    return (
      <p className="flex items-center gap-2 pl-9 text-xs text-muted-foreground">
        <Info className="size-3.5" /> {message.content}
      </p>
    );
  }

  const version = project.versions.find((v) => v.id === message.versionId);
  const isCurrent = version && version.id === currentVersion?.id;

  return (
    <div className="flex animate-in gap-3 duration-300 fade-in slide-in-from-bottom-1">
      <Avatar />
      <div className="min-w-0 flex-1 space-y-2.5">
        <p className="text-sm leading-relaxed">{message.content}</p>

        {message.image && (
          // eslint-disable-next-line @next/next/no-img-element -- data URL
          <img src={message.image} alt="Generated hero image" className="aspect-video w-full max-w-64 rounded-lg border object-cover" />
        )}

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-muted-foreground">
          {version && (
            <span className="flex items-center gap-1.5">
              <span className="rounded-md border px-1.5 py-px font-medium tabular-nums">v{version.number}</span>
              {isCurrent ? (
                <span className="flex items-center gap-1 text-emerald-600">
                  <Check className="size-3" /> Current
                </span>
              ) : (
                <button
                  onClick={() => restore(version.id)}
                  disabled={status !== "idle"}
                  className="flex items-center gap-1 rounded-md px-1 font-medium text-foreground/80 transition-colors hover:bg-muted hover:text-foreground disabled:opacity-50"
                >
                  <RotateCcw className="size-3" /> Restore
                </button>
              )}
            </span>
          )}
          {message.durationMs !== undefined && (
            <span className="flex items-center gap-1 tabular-nums">
              <Timer className="size-3" /> {formatDuration(message.durationMs)}
            </span>
          )}
          {message.cost !== undefined && (
            <span className="flex items-center gap-1 tabular-nums">
              <Coins className="size-3" /> {formatCost(message.cost)}
            </span>
          )}
          {message.model && <span className="truncate">{getModel(message.model).name}</span>}
        </div>
      </div>
    </div>
  );
}

function GeneratingMessage() {
  const { status, steps, streamText, startedAt } = useProject();
  const elapsed = useElapsed(startedAt);
  const { files, activeFile } = parseResponse(streamText);
  const currentIndex = steps.indexOf(status);

  return (
    <div className="flex animate-in gap-3 duration-300 fade-in slide-in-from-bottom-1">
      <Avatar spinning />
      <div className="min-w-0 flex-1 space-y-2.5">
        <div className="flex items-center justify-between gap-2 text-sm">
          <span className="text-shimmer font-medium">{STEP_LABELS[status]}…</span>
          <span className="text-xs text-muted-foreground tabular-nums">{formatDuration(elapsed)}</span>
        </div>

        <ol className="space-y-2.5 rounded-xl border bg-muted/30 p-3">
          {steps.map((step, i) => {
            const state = i < currentIndex ? "done" : i === currentIndex ? "active" : "pending";
            return (
              <li key={step} className="text-xs">
                <div className="flex items-center gap-2.5">
                  <StepIcon state={state} />
                  <span className={cn(state === "pending" ? "text-muted-foreground" : "text-foreground")}>{STEP_LABELS[step]}</span>
                </div>

                {step === "writing" && state === "active" && (
                  <div className="mt-2 ml-6.5 space-y-1.5 font-mono text-[11px]">
                    {["/App.js", "/styles.css"].map((path) => {
                      const code = files[path];
                      const writing = path === activeFile;
                      return (
                        <div key={path} className="flex items-center gap-2 text-muted-foreground">
                          <span
                            className={cn(
                              "size-1.5 rounded-full",
                              code === undefined ? "bg-border" : writing ? "animate-pulse bg-brand-2" : "bg-emerald-500"
                            )}
                          />
                          <span className={cn(code !== undefined && "text-foreground")}>{path.slice(1)}</span>
                          {code !== undefined && <span className="ml-auto tabular-nums">{code.split("\n").length} lines</span>}
                        </div>
                      );
                    })}
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}

function StepIcon({ state }: { state: "done" | "active" | "pending" }) {
  if (state === "done")
    return (
      <span className="grid size-4 place-items-center rounded-full bg-emerald-500 text-white">
        <Check className="size-2.5" strokeWidth={3} />
      </span>
    );
  if (state === "active") return <Loader2 className="size-4 animate-spin text-brand-2" />;
  return <span className="size-4 rounded-full border border-dashed border-muted-foreground/40" />;
}
