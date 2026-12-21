"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, ChevronDown, Coins, Download, History, MessageSquare, Monitor, Plus } from "lucide-react";
import { toast } from "sonner";
import { Logo, LogoMark } from "@/components/logo";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { ChatPanel } from "@/components/workspace/chat-panel";
import { PreviewPanel } from "@/components/workspace/preview-panel";
import { downloadProject } from "@/lib/download";
import { assetsFile } from "@/lib/image";
import { formatCost } from "@/lib/models";
import { useProject } from "@/lib/project-store";
import { cn } from "@/lib/utils";

type MobileView = "chat" | "preview";

export function Workspace() {
  const router = useRouter();
  const { hydrated, project } = useProject();
  const [mobileView, setMobileView] = useState<MobileView>("chat");
  const empty = project.messages.length === 0;

  useEffect(() => {
    if (hydrated && empty) router.replace("/");
  }, [hydrated, empty, router]);

  if (!hydrated || empty) {
    return (
      <div className="grid h-dvh place-items-center">
        <LogoMark className="size-10 animate-pulse" />
      </div>
    );
  }

  return (
    <div className="flex h-dvh flex-col bg-muted/60">
      <Header mobileView={mobileView} setMobileView={setMobileView} />
      <div className="flex min-h-0 flex-1 gap-2 px-2 pb-2">
        <ChatPanel className={cn("w-full md:w-90 lg:w-105", mobileView !== "chat" && "max-md:hidden")} />
        <PreviewPanel className={cn("flex-1", mobileView !== "preview" && "max-md:hidden")} />
      </div>
    </div>
  );
}

function Header({ mobileView, setMobileView }: { mobileView: MobileView; setMobileView: (v: MobileView) => void }) {
  const router = useRouter();
  const { project, currentVersion, totalCost, restore, newProject, status } = useProject();

  const download = async () => {
    if (!currentVersion) return;
    await downloadProject(project.name, { ...currentVersion.files, "/assets.js": assetsFile(project.heroImage) });
    toast.success("Source code downloaded", { description: "Unzip it, then run npm install && npm run dev." });
  };

  return (
    <header className="flex h-13 shrink-0 items-center gap-2 px-3 sm:gap-3">
      <Logo className="max-sm:[&>span]:hidden" />
      <span className="h-5 w-px bg-border" />

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            className="max-w-[46vw] gap-2 px-2 sm:max-w-72"
            disabled={!project.versions.length}
            aria-label="Version history"
          >
            <span className="truncate font-semibold">{project.name}</span>
            {currentVersion && (
              <span className="rounded-md bg-background px-1.5 py-px text-[11px] font-medium text-muted-foreground tabular-nums shadow-xs">
                v{currentVersion.number}
              </span>
            )}
            <ChevronDown className="text-muted-foreground" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-80">
          <DropdownMenuLabel className="flex items-center gap-2">
            <History className="size-3.5" /> Version history
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <div className="max-h-80 overflow-y-auto">
            {[...project.versions].reverse().map((v) => {
              const current = v.id === currentVersion?.id;
              return (
                <DropdownMenuItem key={v.id} onSelect={() => !current && restore(v.id)} disabled={status !== "idle"} className="items-start gap-3 py-2">
                  <span
                    className={cn(
                      "mt-0.5 grid h-5 min-w-7 place-items-center rounded-md px-1 text-[10px] font-semibold tabular-nums",
                      current ? "bg-foreground text-background" : "bg-muted text-muted-foreground"
                    )}
                  >
                    v{v.number}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm">{v.label}</span>
                    <span className="text-xs text-muted-foreground">
                      {new Date(v.createdAt).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
                    </span>
                  </span>
                  {current && <Check className="mt-1 text-foreground" />}
                </DropdownMenuItem>
              );
            })}
          </div>
        </DropdownMenuContent>
      </DropdownMenu>

      {/* Mobile: switch between chat and preview */}
      <div className="ml-auto flex rounded-lg bg-background p-0.5 shadow-xs md:hidden">
        {(
          [
            ["chat", MessageSquare],
            ["preview", Monitor],
          ] as const
        ).map(([view, Icon]) => (
          <button
            key={view}
            onClick={() => setMobileView(view)}
            aria-label={`Show ${view}`}
            className={cn(
              "grid size-7 place-items-center rounded-md transition-colors",
              mobileView === view ? "bg-foreground text-background" : "text-muted-foreground"
            )}
          >
            <Icon className="size-3.5" />
          </button>
        ))}
      </div>

      <div className="flex items-center gap-1.5 md:ml-auto">
        <Tooltip>
          <TooltipTrigger asChild>
            <span className="hidden h-8 items-center gap-1.5 rounded-lg bg-background px-2.5 text-xs font-medium tabular-nums shadow-xs sm:flex">
              <Coins className="size-3.5 text-amber-500" />
              {formatCost(totalCost)}
            </span>
          </TooltipTrigger>
          <TooltipContent>Total AI cost for this project</TooltipContent>
        </Tooltip>

        <Dialog>
          <Tooltip>
            <TooltipTrigger asChild>
              <DialogTrigger asChild>
                <Button variant="ghost" size="icon" aria-label="New project">
                  <Plus />
                </Button>
              </DialogTrigger>
            </TooltipTrigger>
            <TooltipContent>New project</TooltipContent>
          </Tooltip>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Start a new project?</DialogTitle>
              <DialogDescription>
                This clears {project.name}, its chat and all {project.versions.length} versions. Download the code first if you want to keep it.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <DialogClose asChild>
                <Button variant="outline">Cancel</Button>
              </DialogClose>
              <Button
                variant="destructive"
                onClick={() => {
                  newProject();
                  router.push("/");
                }}
              >
                Clear and start over
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Button onClick={download} disabled={!currentVersion} className="max-sm:size-8 max-sm:px-0">
          <Download />
          <span className="max-sm:hidden">Download</span>
        </Button>
      </div>
    </header>
  );
}
