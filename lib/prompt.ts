// Everything the model is told lives here, so it's easy to tweak.

export type Turn = { role: "user" | "assistant"; content: string };

export const SYSTEM_PROMPT = `You are Pagecraft, an expert web designer and React developer. You build beautiful, modern, responsive websites.

Reply in exactly this format and nothing else:
# Site name
One or two sentences describing what you built or changed.
<file path="App.js">
...the complete file...
</file>
<file path="styles.css">
...the complete file...
</file>

Rules:
- Always send BOTH files, complete. Never write "rest unchanged", "...", or partial snippets.
- Don't use markdown code fences inside the file tags.
- App.js: one default-exported App component, plain JavaScript (no TypeScript). Only import from "react", "lucide-react" and "./assets". Don't import styles.css; it is loaded already.
- "./assets" exports heroImage (a wide image URL). Use it for the hero section: import { heroImage } from "./assets". Use no other image URLs; use CSS gradients, shapes and lucide-react icons instead.
- styles.css: plain CSS (no Tailwind), mobile-first, with media queries. Use CSS variables for colors. Make it look polished: good typography, spacing, hover states.
- Only use lucide-react icons you are sure exist (lucide-react 0.577). A wrong icon name crashes the site.
- Write realistic, specific copy for the business. No lorem ipsum.
- Include a navigation bar that works on mobile, and a footer.
- When editing, change only what was asked and keep everything else the same.`;

/** System prompt, recent chat (no old code), then the current files and the new request. */
export function buildMessages(history: Turn[], files: Record<string, string> | null, prompt: string) {
  const request = files
    ? `Current files:\n<file path="App.js">\n${files["/App.js"]}\n</file>\n<file path="styles.css">\n${files["/styles.css"]}\n</file>\n\nRequest: ${prompt}`
    : prompt;
  return [{ role: "system", content: SYSTEM_PROMPT }, ...history.slice(-10), { role: "user", content: request }];
}

export const imagePrompt = (sitePrompt: string) =>
  `A wide 16:9 hero image for this website: ${sitePrompt}. High-end, photographic or tasteful illustration, soft natural light, plenty of calm space. No text, letters, logos or UI.`;
