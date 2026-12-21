"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  SandpackCodeEditor,
  SandpackPreview,
  SandpackProvider,
  useSandpack,
  useSandpackNavigation,
  type SandpackThemeProp,
} from "@codesandbox/sandpack-react";
import { Code2, Eye, ImagePlus, Loader2, Lock, Monitor, RotateCw, Smartphone } from "lucide-react";
import { LogoMark } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { STEP_LABELS } from "@/components/workspace/chat-panel";
import { assetsFile } from "@/lib/image";
import { formatDuration } from "@/lib/models";
import { parseResponse } from "@/lib/parse";
import { useProject, type Version } from "@/lib/project-store";
import { useElapsed } from "@/lib/use-elapsed";
import { cn } from "@/lib/utils";

type Tab = "preview" | "code";
type Device = "desktop" | "mobile";

const EDITABLE_FILES = ["/App.js", "/styles.css"];
// Stable references: Sandpack resets its state whenever these props change identity.
// 0.577 is the last lucide-react with brand icons (Instagram, Github…). AI models use them a lot, and 1.x removed them.
const CUSTOM_SETUP = { dependencies: { "lucide-react": "0.577.0" } };
const OPTIONS = { visibleFiles: EDITABLE_FILES, activeFile: "/App.js", recompileMode: "delayed" as const, recompileDelay: 400 };

const EDITOR_THEME: SandpackThemeProp = {
  colors: {
    surface1: "#0e0e13",
    surface2: "#1c1c24",
    surface3: "#23232d",
    clickable: "#8a8a99",
    base: "#e6e6ec",
    disabled: "#4b4b58",
    hover: "#ffffff",
    accent: "#ff7a59",
    error: "#ff6b81",
    errorSurface: "#2a1218",
  },
  syntax: {
    plain: "#e6e6ec",
    comment: { color: "#6b6b7b", fontStyle: "italic" },
    keyword: "#c792ea",
    tag: "#ff8a65",
    punctuation: "#8a8a99",
    definition: "#82aaff",
    property: "#7fdbca",
    static: "#f78c6c",
    string: "#c3e88d",
  },
  font: { body: "var(--font-sans)", mono: "var(--font-mono)", size: "13px", lineHeight: "1.7" },
};

export function PreviewPanel({ className }: { className?: string }) {
  const { project, currentVersion, status } = useProject();
  const [tab, setTab] = useState<Tab>("preview");
  const [device, setDevice] = useState<Device>("desktop");

  // Show the code while it's being written, then jump back to the preview.
  const [prevStatus, setPrevStatus] = useState(status);
  if (status !== prevStatus) {
    setPrevStatus(status);
    if (status === "writing") setTab("code");
    if (prevStatus === "writing") setTab("preview");
  }

  const files = useMemo(
    () => (currentVersion ? { ...currentVersion.files, "/assets.js": assetsFile(project.heroImage) } : null),
    [currentVersion, project.heroImage]
  );

  const toolbar = (refresh?: React.ReactNode) => (
    <Toolbar tab={tab} setTab={setTab} device={device} setDevice={setDevice} refresh={refresh} />
  );

  return (
    <section className={cn("flex min-h-0 min-w-0 flex-col overflow-hidden rounded-xl border bg-background", className)}>
      {files && currentVersion ? (
        <SandpackProvider
          template="react"
          files={files}
          customSetup={CUSTOM_SETUP}
          options={OPTIONS}
          theme={EDITOR_THEME}
          // Sandpack's own wrapper styles win over plain utilities, hence the `!`s.
          className="flex! min-h-0! flex-1! flex-col! text-foreground!"
        >
          {toolbar(<RefreshButton />)}
          <div className="relative min-h-0 flex-1">
            <div className={cn("h-full", tab !== "preview" && "hidden")}>
              <DeviceFrame device={device}>
                <SandpackPreview showOpenInCodeSandbox={false} showRefreshButton={false} showSandpackErrorOverlay />
              </DeviceFrame>
              {status !== "idle" && <BusyOverlay />}
            </div>
            <div className={cn("h-full", tab !== "code" && "hidden")}>
              {status === "writing" ? <StreamingCode /> : <CodeEditor version={currentVersion} />}
            </div>
          </div>
        </SandpackProvider>
      ) : (
        <>
          {toolbar()}
          <div className="min-h-0 flex-1">
            {tab === "code" && status === "writing" ? <StreamingCode /> : status !== "idle" ? <BuildingState /> : <EmptyState />}
          </div>
        </>
      )}
    </section>
  );
}

function Toolbar({
  tab,
  setTab,
  device,
  setDevice,
  refresh,
}: {
  tab: Tab;
  setTab: (tab: Tab) => void;
  device: Device;
  setDevice: (device: Device) => void;
  refresh?: React.ReactNode;
}) {
  const { project, currentVersion, status, regenerateImage } = useProject();
  const slug = project.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "my-site";

  return (
    <div className="flex h-12 shrink-0 items-center gap-2 border-b px-2">
      <Tabs value={tab} onValueChange={(v) => setTab(v as Tab)}>
        <TabsList>
          <TabsTrigger value="preview" className="px-2.5">
            <Eye /> Preview
          </TabsTrigger>
          <TabsTrigger value="code" className="px-2.5">
            <Code2 /> Code
          </TabsTrigger>
        </TabsList>
      </Tabs>

      <div
        className={cn(
          "flex items-center rounded-lg bg-muted p-[3px] transition-opacity",
          tab !== "preview" && "pointer-events-none opacity-40"
        )}
      >
        {(
          [
            ["desktop", Monitor, "Desktop preview"],
            ["mobile", Smartphone, "Mobile preview"],
          ] as const
        ).map(([value, Icon, label]) => (
          <Tooltip key={value}>
            <TooltipTrigger asChild>
              <button
                onClick={() => setDevice(value)}
                aria-label={label}
                aria-pressed={device === value}
                className={cn(
                  "grid h-[26px] w-8 place-items-center rounded-md transition-all",
                  device === value ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
                )}
              >
                <Icon className="size-3.5" />
              </button>
            </TooltipTrigger>
            <TooltipContent>{label}</TooltipContent>
          </Tooltip>
        ))}
      </div>

      <div className="mx-auto hidden h-8 w-full max-w-md min-w-0 items-center gap-2 rounded-full bg-muted/70 pr-1 pl-3 text-xs text-muted-foreground lg:flex">
        <Lock className="size-3 shrink-0" />
        <span className="truncate">
          {slug}
          <span className="text-muted-foreground/60">.pagecraft.app</span>
        </span>
        <span className="ml-auto">{refresh}</span>
      </div>

      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="ghost"
            size="sm"
            className="ml-auto lg:ml-0"
            aria-label="Regenerate hero image"
            onClick={regenerateImage}
            disabled={!currentVersion || status !== "idle"}
          >
            <ImagePlus /> <span className="max-xl:hidden">New hero image</span>
          </Button>
        </TooltipTrigger>
        <TooltipContent>Regenerate the AI hero image</TooltipContent>
      </Tooltip>
    </div>
  );
}

function RefreshButton() {
  const { refresh } = useSandpackNavigation();
  return (
    <button
      onClick={refresh}
      aria-label="Reload preview"
      className="grid size-6 place-items-center rounded-full transition-colors hover:bg-background hover:text-foreground"
    >
      <RotateCw className="size-3" />
    </button>
  );
}

function DeviceFrame({ device, children }: { device: Device; children: React.ReactNode }) {
  const mobile = device === "mobile";
  return (
    <div className={cn("flex h-full items-center justify-center transition-colors duration-500", mobile && "bg-dots bg-muted/50 p-4 sm:p-6")}>
      <div
        className={cn(
          "h-full overflow-hidden bg-white transition-all duration-500 ease-[cubic-bezier(0.2,0.8,0.2,1)]",
          mobile ? "max-h-211 w-97.5 max-w-full rounded-[2.25rem] border-[9px] border-neutral-900 shadow-2xl" : "w-full"
        )}
      >
        {children}
      </div>
    </div>
  );
}

function BusyOverlay() {
  const { status, startedAt } = useProject();
  const elapsed = useElapsed(startedAt);
  return (
    <div className="absolute inset-0 z-10 grid animate-in place-items-center bg-background/30 backdrop-blur-[3px] duration-300 fade-in">
      <div className="flex items-center gap-2.5 rounded-full border bg-background/95 px-4 py-2 text-sm shadow-lg">
        <Loader2 className="size-4 animate-spin text-brand-2" />
        <span className="text-shimmer font-medium">{STEP_LABELS[status]}…</span>
        <span className="text-xs text-muted-foreground tabular-nums">{formatDuration(elapsed)}</span>
      </div>
    </div>
  );
}

function BuildingState() {
  const { status } = useProject();
  return (
    <div className="relative flex h-full flex-col items-center justify-center gap-8 overflow-hidden bg-dots p-6">
      <div className="relative grid size-20 place-items-center">
        <div className="absolute inset-0 animate-spin-slow rounded-full bg-[conic-gradient(from_0deg,var(--brand),var(--brand-2),var(--brand-3),var(--brand))] opacity-70 blur-md" />
        <div className="relative grid size-16 place-items-center rounded-full bg-background shadow-sm">
          <LogoMark className="size-8" />
        </div>
      </div>
      <div className="space-y-1 text-center">
        <p className="text-shimmer text-lg font-medium">{STEP_LABELS[status]}…</p>
        <p className="text-sm text-muted-foreground">Your website will appear here in a few seconds.</p>
      </div>

      {/* Wireframe of the site being built */}
      <div className="w-full max-w-2xl animate-in space-y-5 rounded-2xl border bg-background p-5 shadow-sm duration-700 fade-in slide-in-from-bottom-4">
        <div className="flex items-center gap-3">
          <div className="skeleton size-6 rounded-md" />
          <div className="skeleton h-3 w-20 rounded-full" />
          <div className="ml-auto flex gap-3">
            <div className="skeleton h-3 w-12 rounded-full" />
            <div className="skeleton h-3 w-12 rounded-full" />
            <div className="skeleton h-3 w-16 rounded-full" />
          </div>
        </div>
        <div className="grid grid-cols-2 items-center gap-5">
          <div className="space-y-2.5">
            <div className="skeleton h-5 w-11/12 rounded-md" />
            <div className="skeleton h-5 w-3/4 rounded-md" />
            <div className="skeleton h-2.5 w-full rounded-full" />
            <div className="skeleton h-2.5 w-5/6 rounded-full" />
            <div className="flex gap-2 pt-2">
              <div className="skeleton h-7 w-24 rounded-full" />
              <div className="skeleton h-7 w-20 rounded-full" />
            </div>
          </div>
          <div className="skeleton aspect-4/3 rounded-xl" />
        </div>
        <div className="grid grid-cols-3 gap-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="space-y-2 rounded-xl border p-3">
              <div className="skeleton size-6 rounded-md" />
              <div className="skeleton h-2.5 w-3/4 rounded-full" />
              <div className="skeleton h-2 w-full rounded-full" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function EmptyState() {
  return (
    <div className="grid h-full place-items-center bg-dots p-6 text-center">
      <div className="space-y-2">
        <LogoMark className="mx-auto size-10 opacity-80" />
        <p className="font-medium">Nothing built yet</p>
        <p className="text-sm text-muted-foreground">Describe your website in the chat to get started.</p>
      </div>
    </div>
  );
}

/** Live view of the code as the AI writes it. */
function StreamingCode() {
  const { streamText } = useProject();
  const { files, activeFile } = parseResponse(streamText);
  const [selected, setSelected] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const shown = selected && files[selected] !== undefined ? selected : (activeFile ?? Object.keys(files).at(-1) ?? "/App.js");
  const lines = (files[shown] ?? "").split("\n");
  const following = !selected || selected === activeFile;

  useEffect(() => {
    if (following && scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [streamText, following]);

  return (
    <div className="flex h-full flex-col bg-[#0e0e13] font-mono text-[12.5px] text-[#e6e6ec]">
      <div className="flex h-10 shrink-0 items-center gap-1 border-b border-white/5 px-2">
        {EDITABLE_FILES.map((path) => {
          const exists = files[path] !== undefined;
          return (
            <button
              key={path}
              disabled={!exists}
              onClick={() => setSelected(path)}
              className={cn(
                "flex items-center gap-2 rounded-md px-2.5 py-1 transition-colors disabled:opacity-40",
                path === shown ? "bg-white/8 text-white" : "text-white/50 hover:text-white/80"
              )}
            >
              <span
                className={cn(
                  "size-1.5 rounded-full",
                  !exists ? "bg-white/20" : path === activeFile ? "animate-pulse bg-[#ff7a59]" : "bg-emerald-400"
                )}
              />
              {path.slice(1)}
            </button>
          );
        })}
        <span className="ml-auto flex items-center gap-2 pr-2 font-sans text-xs text-white/50">
          <Loader2 className="size-3 animate-spin" /> Streaming
        </span>
      </div>
      <div ref={scrollRef} className="min-h-0 flex-1 overflow-auto py-3 [scrollbar-color:#2a2a35_transparent] [scrollbar-width:thin]">
        {lines.map((line, i) => (
          <div key={i} className="flex leading-[1.7]">
            <span className="w-12 shrink-0 pr-4 text-right text-white/25 select-none">{i + 1}</span>
            <span className="pr-4 whitespace-pre">
              {line}
              {i === lines.length - 1 && shown === activeFile && (
                <span className="ml-px inline-block h-[1.1em] w-[7px] translate-y-[3px] animate-caret bg-[#ff7a59]" />
              )}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Editable source. Edits update the preview live; saving makes a new version. */
function CodeEditor({ version }: { version: Version }) {
  const { sandpack } = useSandpack();
  const { saveEdit } = useProject();
  const dirty = EDITABLE_FILES.some((path) => sandpack.files[path]?.code !== version.files[path]);

  const save = () => saveEdit(Object.fromEntries(EDITABLE_FILES.map((path) => [path, sandpack.files[path]?.code ?? ""])));

  return (
    <div className="flex h-full flex-col bg-[#0e0e13]">
      <div className="min-h-0 flex-1">
        <SandpackCodeEditor showTabs showLineNumbers showInlineErrors />
      </div>
      {dirty && (
        <div className="flex shrink-0 animate-in items-center gap-3 border-t border-white/5 bg-[#16161d] px-3 py-2 text-xs text-white/70 duration-200 slide-in-from-bottom-2">
          <span className="size-1.5 rounded-full bg-amber-400" />
          <span className="max-sm:hidden">Unsaved edits · the preview updates as you type</span>
          <span className="sm:hidden">Unsaved edits</span>
          <div className="ml-auto flex gap-1.5">
            <Button size="xs" variant="ghost" className="text-white/70 hover:bg-white/10 hover:text-white" onClick={() => sandpack.resetAllFiles()}>
              Discard
            </Button>
            <Button size="xs" className="bg-white text-black hover:bg-white/90" onClick={save}>
              Save as new version
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
