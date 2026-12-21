"use client";

import { ArrowUp, ImageIcon, Square } from "lucide-react";
import { ModelSelect } from "@/components/model-select";
import { Switch } from "@/components/ui/switch";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

type PromptBoxProps = {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  placeholder: string;
  variant?: "hero" | "compact";
  busy?: boolean;
  onStop?: () => void;
  imageToggle?: { checked: boolean; onChange: (checked: boolean) => void };
  autoFocus?: boolean;
  textareaRef?: React.Ref<HTMLTextAreaElement>;
};

export function PromptBox({
  value,
  onChange,
  onSubmit,
  placeholder,
  variant = "compact",
  busy = false,
  onStop,
  imageToggle,
  autoFocus,
  textareaRef,
}: PromptBoxProps) {
  const hero = variant === "hero";
  const canSubmit = value.trim().length > 0 && !busy;

  const submit = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (canSubmit) onSubmit();
  };

  return (
    <form onSubmit={submit} className="group/prompt relative">
      <div
        className={cn(
          "relative border bg-background transition-[border-color,box-shadow] duration-200 group-focus-within/prompt:border-brand/50 group-focus-within/prompt:ring-4 group-focus-within/prompt:ring-brand/10",
          hero
            ? "rounded-3xl p-3 shadow-[0_1px_2px_rgba(0,0,0,0.04),0_12px_32px_-16px_rgba(0,0,0,0.12)]"
            : "rounded-2xl p-2 shadow-xs"
        )}
      >
        <label htmlFor={hero ? "hero-prompt" : "chat-prompt"} className="sr-only">
          Describe your website
        </label>
        <textarea
          id={hero ? "hero-prompt" : "chat-prompt"}
          ref={textareaRef}
          value={value}
          autoFocus={autoFocus}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) submit(e);
          }}
          placeholder={placeholder}
          rows={hero ? 3 : 2}
          className={cn(
            "field-sizing-content block w-full resize-none bg-transparent outline-none placeholder:text-muted-foreground/70",
            hero ? "max-h-64 min-h-24 px-2.5 pt-1.5 text-base leading-relaxed md:text-[17px]" : "max-h-48 min-h-12 px-2 pt-1 text-sm"
          )}
        />

        <div className={cn("flex items-center gap-2", hero ? "mt-3" : "mt-1.5")}>
          <ModelSelect />

          {imageToggle && (
            <Tooltip>
              <TooltipTrigger asChild>
                <label className="flex h-8 cursor-pointer items-center gap-2 rounded-full bg-muted/70 pr-2 pl-3 text-xs font-medium transition-colors hover:bg-muted">
                  <ImageIcon className={cn("size-3.5 transition-colors", imageToggle.checked ? "text-brand" : "text-muted-foreground")} />
                  <span className="hidden sm:inline">Hero image</span>
                  <Switch
                    size="sm"
                    checked={imageToggle.checked}
                    onCheckedChange={imageToggle.onChange}
                    aria-label="Generate an AI hero image"
                  />
                </label>
              </TooltipTrigger>
              <TooltipContent>Generate an AI hero image with the first build</TooltipContent>
            </Tooltip>
          )}

          <div className="ml-auto flex items-center gap-2">
            {hero && !busy && (
              <span className="hidden text-xs text-muted-foreground sm:inline">
                <kbd className="font-sans">↵</kbd> to generate
              </span>
            )}
            {busy ? (
              <button
                type="button"
                onClick={onStop}
                aria-label="Stop generating"
                className="grid size-8 place-items-center rounded-full bg-foreground text-background transition-transform hover:scale-105 active:scale-95"
              >
                <Square className="size-3 fill-current" />
              </button>
            ) : (
              <button
                type="submit"
                disabled={!canSubmit}
                aria-label={hero ? "Generate" : "Send"}
                className={cn(
                  "grid place-items-center rounded-full bg-foreground text-background transition-all hover:scale-105 active:scale-95 disabled:pointer-events-none disabled:opacity-25",
                  hero ? "size-9" : "size-8",
                  hero && canSubmit && "bg-brand text-white"
                )}
              >
                <ArrowUp className="size-4" strokeWidth={2.5} />
              </button>
            )}
          </div>
        </div>
      </div>
    </form>
  );
}
