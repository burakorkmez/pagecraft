import { MODELS } from "@/lib/models";
import { buildMessages } from "@/lib/prompt";
import { openRouter } from "@/lib/openrouter";

// Long generations on slow models can take a few minutes.
export const maxDuration = 300;

export async function POST(request: Request) {
  const { model, prompt, history = [], files = null } = await request.json();
  if (!MODELS.some((m) => m.id === model)) return Response.json({ error: "Unknown model." }, { status: 400 });
  if (typeof prompt !== "string" || !prompt.trim()) return Response.json({ error: "Prompt is empty." }, { status: 400 });

  const res = await openRouter(
    "/chat/completions",
    // Short, hidden reasoning: long thinking made free models take minutes before writing any code.
    { model, stream: true, reasoning: { effort: "low", exclude: true }, messages: buildMessages(history, files, prompt) },
    request.signal
  );
  if (!res.ok) return res;

  // Pass OpenRouter's stream straight to the browser, which reads it in lib/stream.ts.
  return new Response(res.body, { headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache" } });
}
