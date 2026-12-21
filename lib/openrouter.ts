// Server-only: adds the secret key. Never import this from a client component.

/** POSTs to OpenRouter. On failure returns a JSON Response with a readable `error`. */
export async function openRouter(path: string, body: object, signal?: AbortSignal) {
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) return Response.json({ error: "OPENROUTER_API_KEY is missing from .env.local." }, { status: 500 });

  const res = await fetch(`https://openrouter.ai/api/v1${path}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", "X-Title": "Pagecraft" },
    body: JSON.stringify(body),
    signal,
  });
  if (res.ok) return res;

  const data = await res.json().catch(() => null);
  const error =
    res.status === 429
      ? "This model is busy right now (rate-limited). Wait a few seconds and try again, or pick another model."
      : (data?.error?.metadata?.raw ?? data?.error?.message ?? `OpenRouter returned ${res.status}.`);
  return Response.json({ error }, { status: res.status });
}
