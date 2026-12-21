"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { Logo } from "@/components/logo";
import { PromptBox } from "@/components/prompt-box";
import { Button } from "@/components/ui/button";
import { SUGGESTIONS } from "@/lib/suggestions";
import { useProject } from "@/lib/project-store";

export function Landing() {
  const router = useRouter();
  const { generate, project, hydrated } = useProject();
  const [prompt, setPrompt] = useState("");
  const [image, setImage] = useState(true);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const hasProject = hydrated && project.versions.length > 0;

  const start = () => {
    generate(prompt.trim(), { fresh: true, image });
    router.push("/workspace");
  };

  return (
    <div className="relative isolate flex min-h-dvh flex-col overflow-hidden">
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute inset-0 bg-grid mask-[radial-gradient(ellipse_70%_55%_at_50%_0%,black,transparent)]" />
        <div className="absolute inset-x-0 top-0 h-[520px] bg-[radial-gradient(50%_60%_at_35%_0%,color-mix(in_oklch,var(--brand)_14%,transparent),transparent),radial-gradient(45%_55%_at_70%_0%,color-mix(in_oklch,var(--brand-2)_11%,transparent),transparent)]" />
      </div>

      <header className="mx-auto flex h-16 w-full max-w-6xl items-center px-5 sm:px-8">
        <Logo />
        {hasProject && (
          <Button asChild variant="outline" className="ml-auto rounded-full">
            <Link href="/workspace">
              Open workspace <ArrowRight data-icon="inline-end" />
            </Link>
          </Button>
        )}
      </header>

      <main className="mx-auto flex w-full max-w-3xl flex-1 animate-in flex-col items-center px-5 pt-16 pb-16 text-center duration-500 fade-in sm:px-8 sm:pt-28 md:pt-32">
        <h1 className="text-[42px] leading-[1.04] font-semibold tracking-[-0.045em] text-balance sm:text-6xl md:text-7xl">
          Build websites <br className="max-sm:hidden" />
          <span className="text-brand-gradient box-decoration-clone pb-1">by describing them.</span>
        </h1>

        <p className="mt-6 max-w-lg text-base text-balance text-muted-foreground sm:text-lg">
          Write what you want in plain words. Pagecraft writes the React code, runs it, and changes it when you ask.
        </p>

        <div className="mt-10 w-full text-left">
          <PromptBox
            variant="hero"
            value={prompt}
            onChange={setPrompt}
            onSubmit={start}
            placeholder="A website for a neighborhood bakery, with a menu and opening hours…"
            imageToggle={{ checked: image, onChange: setImage }}
            textareaRef={textareaRef}
            autoFocus
          />
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-1.5">
          <span className="mr-1 text-[13px] text-muted-foreground">Try</span>
          {SUGGESTIONS.map(({ key, label, prompt: suggestion }) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                setPrompt(suggestion);
                textareaRef.current?.focus();
              }}
              className="rounded-full border bg-background/80 px-3 py-1 text-[13px] text-muted-foreground transition-colors hover:border-brand/40 hover:bg-brand/5 hover:text-foreground"
            >
              {label}
            </button>
          ))}
        </div>

        {hasProject && (
          <Link
            href="/workspace"
            className="group mt-14 flex w-full max-w-sm items-center gap-3 rounded-2xl border bg-background/80 p-2 pr-4 text-left transition-colors hover:border-brand/30"
          >
            <div className="size-12 shrink-0 overflow-hidden rounded-xl bg-muted">
              {/* eslint-disable-next-line @next/next/no-img-element -- data URL */}
              {project.heroImage && <img src={project.heroImage} alt="" className="size-full object-cover" />}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs text-muted-foreground">Continue where you left off</p>
              <p className="truncate text-sm font-medium">{project.name}</p>
            </div>
            <span className="text-xs text-muted-foreground tabular-nums">
              {project.versions.length} version{project.versions.length === 1 ? "" : "s"}
            </span>
            <ArrowRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
          </Link>
        )}
      </main>

      <footer className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-2 px-5 py-5 text-xs text-muted-foreground sm:px-8">
        <span>© 2026 Pagecraft</span>
        <span>Free model included. No sign-up.</span>
      </footer>
    </div>
  );
}
