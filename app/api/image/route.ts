import { imagePrompt } from "@/lib/prompt";
import { openRouter } from "@/lib/openrouter";

const IMAGE_MODEL = "google/gemini-3.1-flash-image";

export const maxDuration = 120;

export async function POST(request: Request) {
  const { prompt } = await request.json();
  if (typeof prompt !== "string" || !prompt.trim()) return Response.json({ error: "Prompt is empty." }, { status: 400 });

  const res = await openRouter("/images", { model: IMAGE_MODEL, prompt: imagePrompt(prompt) }, request.signal);
  if (!res.ok) return res;

  const { data, usage } = await res.json();
  const image = data?.[0];
  if (!image?.b64_json) return Response.json({ error: "The image model returned no image." }, { status: 502 });

  return Response.json({ image: `data:${image.media_type ?? "image/png"};base64,${image.b64_json}`, cost: usage?.cost ?? 0 });
}
