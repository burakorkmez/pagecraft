// Reads OpenRouter's server-sent events: lines like `data: {...json...}`, ending with `data: [DONE]`.

export type Chunk = { text: string; cost?: number };

export async function* readStream(res: Response): AsyncGenerator<Chunk> {
  const reader = res.body!.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) return;
    buffer += value;
    const lines = buffer.split("\n");
    buffer = lines.pop()!; // the last line may be cut in half; keep it for the next chunk
    for (const line of lines) {
      if (!line.startsWith("data: ")) continue; // blank lines and ": keep-alive" comments
      const data = line.slice(6).trim();
      if (data === "[DONE]") return;
      const json = JSON.parse(data);
      if (json.error) throw new Error(json.error.message ?? "The model returned an error.");
      yield { text: json.choices?.[0]?.delta?.content ?? "", cost: json.usage?.cost };
    }
  }
}
