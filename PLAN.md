# Pagecraft: implementation plan

An AI website builder: describe a site, watch the code stream in, see it running live, then edit it by chatting.

## Decisions

- **Saving:** one project at a time, kept in the browser (localStorage). "New project" starts over.
- **API key:** `OPENROUTER_API_KEY` in `.env.local`, used only on the server.
- **Generated sites:** a single `App.js` plus plain CSS. The only extra package they may import is `lucide-react`.
- **Hero images:** generated on the first build, at the same time as the code, plus a "Regenerate image" button.
- **Not included:** login, database, payments.

## 1. Architecture

There are three layers, and only the browser holds any data:

```
┌─────────────────── Browser (all state lives here) ───────────────────┐
│ app/page.tsx ── useProject() ── localStorage ("pagecraft:project")   │
│   ├─ ChatPanel     prompt box · model select · messages · restore    │
│   └─ PreviewPanel  Sandpack preview/code · desktop/mobile · download │
└──────────┬───────────────────────────────┬───────────────────────────┘
           │ POST /api/generate            │ POST /api/image
           │ (stream passed straight on)   │ (JSON)
┌──────────▼───────────────────────────────▼───────────────────────────┐
│ Next.js route handlers: add OPENROUTER_API_KEY + system prompt,      │
│ check the model is on the allowed list. Nothing else.                │
└──────────┬───────────────────────────────┬───────────────────────────┘
           ▼                               ▼
   OpenRouter /api/v1/chat/completions   OpenRouter /api/v1/images
```

Why it stays beginner-friendly:

- **The server only hides your key.** Parsing, versions and cost tracking all run in the browser, so you can watch them in React DevTools.
- **No AI SDK.** OpenRouter streams server-sent events (SSE): plain text lines that start with `data:`. Passing them through and reading them takes about 30 lines.
- **No state library.** One `useProject` hook holds the whole project.
- **No build server.** Sandpack bundles the generated site and shows it in an iframe.

### Data model

```ts
type Files = { "/App.js": string; "/styles.css": string };
type Version = { id: string; files: Files; createdAt: number };
type Message = {
  id: string;
  role: "user" | "assistant";
  content: string;        // user prompt, or the AI's short summary
  versionId?: string;     // the version this reply produced
  model?: string;
  cost?: number;          // USD; project total = sum of message costs
};
type Project = {
  messages: Message[];
  versions: Version[];    // append-only
  currentVersionId: string | null;
  heroImage: string | null; // compressed WebP data URL, stored once
};
```

### What the AI sends back

The model replies with plain text and file tags, not JSON:

```
Built a coffee shop landing page with a hero, menu and contact form.
<file path="App.js">
...full code...
</file>
<file path="styles.css">
...full code...
</file>
```

- **Why tags instead of JSON:** you can't show JSON until it's complete, and models often break its escaping. Tags can be read halfway through, so one regex in `lib/parse.ts` runs on every chunk.
- **Why full files instead of small edits:** each reply rewrites both files in full. Free and small models get this right far more often than search-and-replace edits. The downside is that every edit pays for the whole file again.

### How a generation works (first build and edits are the same)

1. The browser posts `{ model, history, currentFiles, prompt }` to `/api/generate`.
2. The route builds the messages for the model:
   - the system prompt
   - the last ~10 turns, as prompts and summaries only, with no old code
   - the current `App.js` and `styles.css`, plus the new request

   It calls OpenRouter with `stream: true` and passes the response straight back.
3. The browser reads the stream as it arrives. The chat summary and a live code view (a plain `<pre>`) update with each chunk.
4. OpenRouter always ends a stream with a usage chunk that holds `usage.cost` in USD. That cost is saved on the message.
5. When the stream ends:
   - If both files came through, a new version is created and made current, and the view switches to the Preview tab.
   - If not, an error is shown and the previous version stays.

Half-finished code never goes to Sandpack, because it would just flash compile errors.

### How the hero image works

- On the first build, `/api/image` runs at the same time as `/api/generate`. It asks OpenRouter's `/api/v1/images` for the image as base64 text. The other option, a link, expires after 24 hours.
- The browser shrinks the image to WebP about 1600px wide using a `<canvas>`. That takes it from 1–2 MB down to about 200 KB, so it fits the browser's ~5 MB storage limit.
- Pagecraft adds the image to Sandpack as a third file that it manages itself: `/assets.js` exports `heroImage`. Until the image arrives, it exports a gradient placeholder. The system prompt tells the AI to `import { heroImage } from "./assets"`.
- **`assets.js` is never sent to the model.** Putting the image inside App.js would add about 100k tokens to every edit.

## 2. Key choices

| Concern | Choice |
|---|---|
| Streaming | `fetch`, with the stream passed through unchanged and read in `lib/stream.ts` |
| Preview | `@codesandbox/sandpack-react`, `react` template, `lucide-react` added through `customSetup.dependencies` |
| Saving | localStorage, written once per finished build, not on every chunk |
| Models | Fixed list in `lib/models.ts`; the server rejects any model not on it |
| Download | `jszip` in the browser, producing a runnable Vite project |

The only extra packages beyond create-next-app and shadcn are `@codesandbox/sandpack-react` and `jszip`.

**Starting model list.** Checked against OpenRouter's live model list on 2026-12-21. Free model IDs change often, so check them again when you build.

| Model | Price per 1M tokens (in / out) | Role |
|---|---|---|
| `z-ai/glm-5.3:free` | free | default |
| `nvidia/nemotron-3.5-super-vl:free` | free | backup when GLM is rate-limited |
| `deepseek/deepseek-v4.1-flash` | $0.13 / $0.59 | cheap |
| `anthropic/claude-haiku-5.5` | $0.10 / $0.50 | fast |
| `anthropic/claude-sonnet-5.5` | $2 / $10 | best quality |
| `openai/gpt-6.2-sol` | $2 / $10 | alternative |
| `openai/gpt-6.3-astra` | $8 / $40 | premium |

**Image model:** `google/gemini-3.1-flash-image`, a few cents per image. Not yet confirmed that `/api/v1/images` accepts it, so check that in Phase 8.

## 3. File structure

```
pagecraft/
├─ app/
│  ├─ layout.tsx
│  ├─ page.tsx               # "use client": split layout, wires everything
│  └─ api/
│     ├─ generate/route.ts   # streams code
│     └─ image/route.ts      # hero image
├─ components/
│  ├─ chat-panel.tsx         # messages, restore, cost, prompt box
│  ├─ model-select.tsx
│  ├─ preview-panel.tsx      # Sandpack, tabs, device toggle, download
│  └─ ui/                    # shadcn
├─ lib/
│  ├─ models.ts  prompt.ts  stream.ts  parse.ts
│  ├─ image.ts               # canvas → WebP
│  ├─ download.ts            # zip export
│  └─ use-project.ts         # state + versions + localStorage
└─ .env.local                # OPENROUTER_API_KEY
```

## 4. Features, in build order

Each phase ends with a working app, so they work well as video chapters.

**0. Setup.** Run create-next-app (TypeScript, Tailwind, App Router), run `shadcn init`, and add button, textarea, select, tabs, scroll-area, toggle-group and tooltip. Install the two packages and create `.env.local`.
*Done when:* a shadcn Button renders.

**1. Layout and live preview.** Chat on the left, preview on the right. Sandpack shows a hard-coded starter `App.js`, with Preview and Code tabs.
*Done when:* the sample site renders and the Code tab shows its source.

**2. Generation and streaming.** Write `prompt.ts`, `/api/generate`, `stream.ts` and `parse.ts`. Code streams into the Code tab, and the preview renders when it finishes. Add one small `node:test` file for `parse.ts` that covers partial input, complete input and missing files. It's the only tricky logic in the app.
*Done when:* "landing page for a coffee shop" turns into a working site.

**3. Model selector.** Build `models.ts` and a Select. The chosen model goes with each request, and the route checks it against the list.
*Done when:* an unknown model ID gets a 400 error.

**4. Cost tracking.** Read `usage.cost` from the final chunk. Show `$0.0042 · claude-haiku-5.5` under each reply and the project total in the header.
*Done when:* the total matches OpenRouter's activity page.

**5. Conversational editing.** Each prompt sends the trimmed history and the current files, and the prompt rules tell the model to keep anything that wasn't mentioned.
*Done when:* "make the navbar dark" changes the navbar and nothing else.

**6. Version history and saving.** Each successful build adds a version, and each AI reply gets a Restore button. Versions are never deleted, so a restore can be undone. `useProject` loads from and saves to localStorage, and a "New project" button (with a confirm step) clears it.
*Done when:* you can restore v1, refresh the page, and still see v1 with v2 and v3 in the history.

**7. Desktop and mobile preview.** A toggle with `Monitor` and `Smartphone` icons sets the preview width to `100%` or `390px`. The generated site's own CSS media queries handle the rest.
*Done when:* the site switches to its mobile layout.

**8. AI hero images.** Build `/api/image`, the `image.ts` compression and the `assets.js` file. Add an image toggle in the prompt box (on for the first build), a "Regenerate image" button in the preview toolbar, and an image cost line in the chat.
*Done when:* the first build shows a matching hero image and it survives a refresh.

**9. Source code download.** `download.ts` zips a Vite project: `package.json`, `index.html`, `vite.config.js`, `src/main.jsx`, `src/App.jsx`, `src/styles.css`, `src/assets.js` and a README. `App.js` is renamed to `App.jsx` because Vite won't compile JSX in `.js` files by default.
*Done when:* unzip, `npm i && npm run dev`, and the same site appears.

**10. Polish.**
- A Stop button that cancels the request (`AbortController`).
- Clear error messages for: a failed request, an error inside the stream, and files that don't parse.
- An empty state with example prompts.
- A loading indicator.

### Rules for the system prompt (`lib/prompt.ts`)

- **Reply format:** a 1–2 sentence summary, then both files in full. Never "rest unchanged".
- **App.js:** one default-exported `App` component. Imports only from `react`, `lucide-react` and `./assets`.
- **styles.css:** plain CSS, mobile-first, with media queries. No Tailwind. Don't import `styles.css`, because Sandpack's `index.js` already does.
- **Images:** use `heroImage` for the hero, with no other image URLs. Use CSS gradients and shapes instead.
- **Edits:** change only what was asked.

## 5. Risks

- **Free models** are rate-limited, slower, and more likely to return broken output. The parser fails gracefully, and the error message suggests trying again or switching models.
- **Deploying publicly:** with your key and no login, anyone could spend your credits. The model list limits the damage. Also set a credit limit on the key in OpenRouter before you deploy.
- **Edit costs grow with file size,** because every edit rewrites the full files. If that gets expensive, switch to search-and-replace edits.
- **Vercel:** long generations may need a higher `maxDuration` on `/api/generate`.

**Left out on purpose:** a "fix this error with AI" button that sends Sandpack's runtime error back to the model. Cheap to add after Phase 10 if free models often produce broken sites.

**Open question:** `assets.js` means generated sites are App.js, styles.css and one image file managed by Pagecraft, a small exception to "single App.js". It's the only way to have AI hero images without huge token costs on every edit.
