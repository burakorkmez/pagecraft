"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { compressImage } from "./image";
import { DEFAULT_MODEL, getModel } from "./models";
import { parseResponse } from "./parse";
import { readStream } from "./stream";

export type Files = Record<string, string>;

export type Version = {
  id: string;
  number: number;
  label: string;
  files: Files;
  createdAt: number;
};

export type Message = {
  id: string;
  role: "user" | "assistant";
  kind?: "image" | "notice";
  content: string;
  createdAt: number;
  versionId?: string;
  model?: string;
  cost?: number;
  durationMs?: number;
  image?: string;
};

export type Project = {
  name: string;
  messages: Message[];
  versions: Version[];
  currentVersionId: string | null;
  heroImage: string | null;
};

/** thinking → writing → (image) → idle. The image starts with the code but usually finishes after it. */
export type Status = "idle" | "thinking" | "image" | "writing";

type GenerateOptions = { fresh?: boolean; image?: boolean };

type ProjectContext = {
  project: Project;
  hydrated: boolean;
  currentVersion: Version | null;
  totalCost: number;
  status: Status;
  /** The stages of the running job, for progress UI */
  steps: Status[];
  streamText: string;
  startedAt: number | null;
  model: string;
  setModel: (id: string) => void;
  generate: (prompt: string, options?: GenerateOptions) => void;
  regenerateImage: () => void;
  stop: () => void;
  restore: (versionId: string) => void;
  saveEdit: (files: Files) => void;
  newProject: () => void;
};

const STORAGE_KEY = "pagecraft:project";
const MODEL_KEY = "pagecraft:model";

const EMPTY: Project = { name: "Untitled project", messages: [], versions: [], currentVersionId: null, heroImage: null };

const Context = createContext<ProjectContext | null>(null);

const uid = () => crypto.randomUUID();

const withMessage = (p: Project, message: Omit<Message, "id" | "createdAt">): Project => ({
  ...p,
  messages: [...p.messages, { id: uid(), createdAt: Date.now(), ...message }],
});

/** POSTs JSON to one of our API routes and throws the route's readable error if it fails. */
async function post(url: string, body: object, signal: AbortSignal) {
  const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal });
  if (!res.ok) throw new Error((await res.json().catch(() => null))?.error ?? `Request failed (${res.status}).`);
  return res;
}

/** Generates a hero image and shrinks it: a full-size copy for the site, a tiny one for the chat. */
async function makeHeroImage(prompt: string, signal: AbortSignal) {
  const { image, cost } = await (await post("/api/image", { prompt }, signal)).json();
  return { heroImage: await compressImage(image), thumbnail: await compressImage(image, 320), cost: cost as number };
}

export function ProjectProvider({ children }: { children: React.ReactNode }) {
  const [project, setProject] = useState<Project>(EMPTY);
  const [hydrated, setHydrated] = useState(false);
  const [status, setStatus] = useState<Status>("idle");
  const [steps, setSteps] = useState<Status[]>([]);
  const [streamText, setStreamText] = useState("");
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [model, setModelState] = useState(DEFAULT_MODEL);

  // Refs so async generation always reads the latest values.
  const projectRef = useRef(project);
  const modelRef = useRef(model);
  const abortRef = useRef<AbortController | null>(null);
  useEffect(() => { projectRef.current = project; }, [project]);
  useEffect(() => { modelRef.current = model; }, [model]);

  // Load once on mount (localStorage doesn't exist on the server).
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) setProject(JSON.parse(saved));
      const savedModel = localStorage.getItem(MODEL_KEY);
      if (savedModel) setModelState(getModel(savedModel).id);
    } catch {
      localStorage.removeItem(STORAGE_KEY);
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(project));
    } catch {
      toast.error("Couldn't save the project: browser storage is full.");
    }
  }, [project, hydrated]);

  const setModel = useCallback((id: string) => {
    setModelState(id);
    localStorage.setItem(MODEL_KEY, id);
  }, []);

  /** Runs one job with shared busy/abort/timer handling. */
  const run = useCallback(async (jobSteps: Status[], job: (signal: AbortSignal, startedAt: number) => Promise<void>) => {
    if (abortRef.current) return;
    setSteps(jobSteps);
    const controller = new AbortController();
    abortRef.current = controller;
    const start = Date.now();
    setStartedAt(start);
    try {
      await job(controller.signal, start);
    } catch (error) {
      if (controller.signal.reason === "reset") return; // project was cleared, nothing to report
      const stopped = error instanceof DOMException && error.name === "AbortError";
      const content = stopped ? "Generation stopped." : `Something went wrong: ${error instanceof Error ? error.message : "please try again."}`;
      setProject((p) => withMessage(p, { role: "assistant", kind: "notice", content }));
    } finally {
      controller.abort(); // cancels a hero image still loading if the code failed
      abortRef.current = null;
      setStatus("idle");
      setStreamText("");
      setStartedAt(null);
    }
  }, []);

  const generate = useCallback(
    (prompt: string, { fresh = false, image = false }: GenerateOptions = {}) => {
      if (abortRef.current) return;
      const base = fresh ? EMPTY : projectRef.current;
      setProject({ ...base, messages: [...base.messages, { id: uid(), role: "user", content: prompt, createdAt: Date.now() }] });

      void run(image ? ["thinking", "writing", "image"] : ["thinking", "writing"], async (signal, start) => {
        const model = modelRef.current;
        const previous = base.versions.find((v) => v.id === base.currentVersionId);

        // Start the image now so it's made while the code streams.
        const imageJob = image ? makeHeroImage(prompt, signal) : null;
        imageJob?.catch(() => {}); // its error is reported below, after the code

        setStatus("thinking");
        const history = base.messages.filter((m) => !m.kind).map((m) => ({ role: m.role, content: m.content }));
        const res = await post("/api/generate", { model, prompt, history, files: previous?.files ?? null }, signal);

        let text = "";
        let cost = 0;
        for await (const chunk of readStream(res)) {
          if (chunk.cost !== undefined) cost = chunk.cost;
          if (!chunk.text) continue;
          text += chunk.text;
          setStatus("writing");
          setStreamText(text);
        }

        const { name, message, files: newFiles, activeFile } = parseResponse(text);
        const files = { ...previous?.files, ...newFiles };
        if (activeFile || !files["/App.js"] || !Object.keys(newFiles).length) {
          // Never show half-written code. The credits were still spent, so record the cost.
          setProject((p) => withMessage(p, { role: "assistant", kind: "notice", content: "The model's reply was incomplete, so nothing changed. Try again or pick another model.", model, cost }));
        } else {
          setProject((p) => {
            const version: Version = { id: uid(), number: p.versions.length + 1, label: prompt, files, createdAt: Date.now() };
            return {
              ...p,
              name: previous ? p.name : (name ?? prompt.slice(0, 40)),
              versions: [...p.versions, version],
              currentVersionId: version.id,
              messages: [
                ...p.messages,
                { id: uid(), role: "assistant", content: message || "Done.", createdAt: Date.now(), versionId: version.id, model, cost, durationMs: Date.now() - start },
              ],
            };
          });
        }

        if (!imageJob) return;
        setStatus("image");
        try {
          const { heroImage, thumbnail, cost } = await imageJob;
          setProject((p) => withMessage({ ...p, heroImage }, { role: "assistant", kind: "image", content: "Generated a hero image", image: thumbnail, cost }));
        } catch (error) {
          if (signal.aborted) throw error;
          setProject((p) => withMessage(p, { role: "assistant", kind: "notice", content: `Couldn't generate the hero image: ${(error as Error).message}` }));
        }
      });
    },
    [run]
  );

  const regenerateImage = useCallback(() => {
    const { messages, name } = projectRef.current;
    const sitePrompt = messages.find((m) => m.role === "user")?.content ?? name;
    void run(["image"], async (signal) => {
      setStatus("image");
      const { heroImage, thumbnail, cost } = await makeHeroImage(sitePrompt, signal);
      setProject((p) => withMessage({ ...p, heroImage }, { role: "assistant", kind: "image", content: "Regenerated the hero image", image: thumbnail, cost }));
    });
  }, [run]);

  const stop = useCallback(() => abortRef.current?.abort(), []);

  const restore = useCallback((versionId: string) => {
    const version = projectRef.current.versions.find((v) => v.id === versionId);
    if (!version) return;
    setProject((p) => ({ ...p, currentVersionId: versionId }));
    toast.success(`Restored version ${version.number}`);
  }, []);

  const saveEdit = useCallback((files: Files) => {
    setProject((p) => {
      const current = p.versions.find((v) => v.id === p.currentVersionId);
      if (!current) return p;
      const version: Version = { ...current, id: uid(), number: p.versions.length + 1, label: "Manual code edit", files, createdAt: Date.now() };
      return {
        ...p,
        versions: [...p.versions, version],
        currentVersionId: version.id,
        messages: [...p.messages, { id: uid(), role: "assistant", content: `Saved your code edits as version ${version.number}.`, createdAt: Date.now(), versionId: version.id, cost: 0 }],
      };
    });
    toast.success("Code changes saved as a new version");
  }, []);

  const newProject = useCallback(() => {
    abortRef.current?.abort("reset");
    setProject(EMPTY);
  }, []);

  const currentVersion = project.versions.find((v) => v.id === project.currentVersionId) ?? null;
  const totalCost = project.messages.reduce((sum, m) => sum + (m.cost ?? 0), 0);

  return (
    <Context.Provider
      value={{ project, hydrated, currentVersion, totalCost, status, steps, streamText, startedAt, model, setModel, generate, regenerateImage, stop, restore, saveEdit, newProject }}
    >
      {children}
    </Context.Provider>
  );
}

export function useProject() {
  const ctx = useContext(Context);
  if (!ctx) throw new Error("useProject must be used inside <ProjectProvider>");
  return ctx;
}
