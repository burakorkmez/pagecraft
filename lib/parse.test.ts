import { test } from "node:test";
import assert from "node:assert/strict";
import { parseResponse } from "./parse.ts";

test("complete response", () => {
  const r = parseResponse(
    '# Lumen\nBuilt it.\n<file path="App.js">\nexport default 1;\n</file>\n<file path="styles.css">\nbody{}\n</file>'
  );
  assert.equal(r.name, "Lumen");
  assert.equal(r.message, "Built it.");
  assert.equal(r.files["/App.js"], "export default 1;\n");
  assert.equal(r.files["/styles.css"], "body{}\n");
  assert.equal(r.activeFile, null);
});

test("partial response marks the file being written", () => {
  const r = parseResponse('Hi\n<file path="App.js">\nexport def');
  assert.equal(r.files["/App.js"], "export def");
  assert.equal(r.activeFile, "/App.js");
});

test("summary only, half-written tag", () => {
  const r = parseResponse("Working on it <file pa");
  assert.equal(r.message, "Working on it");
  assert.deepEqual(r.files, {});
});

test("strips code fences inside a file", () => {
  const r = parseResponse('<file path="App.js">\n```jsx\nexport default 1;\n```\n</file>');
  assert.equal(r.files["/App.js"], "export default 1;\n");
  assert.equal(r.name, null);
});
