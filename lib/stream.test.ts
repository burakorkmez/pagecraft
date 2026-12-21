import { test } from "node:test";
import assert from "node:assert/strict";
import { readStream } from "./stream.ts";

const responseFrom = (...chunks: string[]) =>
  new Response(new ReadableStream({ start(c) { chunks.forEach((s) => c.enqueue(new TextEncoder().encode(s))); c.close(); } }));

const collect = async (res: Response) => {
  const out = [];
  for await (const chunk of readStream(res)) out.push(chunk);
  return out;
};

test("joins lines split across chunks and reads the cost", async () => {
  const res = responseFrom(
    ': OPENROUTER PROCESSING\n\ndata: {"choices":[{"delta":{"content":"Hel"}}]}\n\ndata: {"choi',
    'ces":[{"delta":{"content":"lo"}}]}\n\ndata: {"choices":[],"usage":{"cost":0.0042}}\n\ndata: [DONE]\n\n'
  );
  const chunks = await collect(res);
  assert.equal(chunks.map((c) => c.text).join(""), "Hello");
  assert.equal(chunks.at(-1)?.cost, 0.0042);
});

test("throws on an error event", async () => {
  const res = responseFrom('data: {"error":{"message":"Rate limited"}}\n\n');
  await assert.rejects(collect(res), /Rate limited/);
});
