export type ParsedResponse = {
  /** The site name from a leading "# Name" line, if the model wrote one */
  name: string | null;
  /** Text the model wrote before the first file */
  message: string;
  /** "/App.js" -> code (possibly still incomplete) */
  files: Record<string, string>;
  /** The file still being written, if any */
  activeFile: string | null;
};

/** Parses `summary <file path="App.js">...</file>` text. Works on partial (still streaming) input. */
export function parseResponse(text: string): ParsedResponse {
  const first = text.indexOf("<file");
  const intro = (first === -1 ? text : text.slice(0, first)).trim();
  const heading = intro.match(/^#+\s*(.+)\n?/);
  const message = heading ? intro.slice(heading[0].length).trim() : intro;
  const files: Record<string, string> = {};
  let activeFile: string | null = null;

  for (const match of text.matchAll(/<file path="([^"]+)">\n?([\s\S]*?)(<\/file>|$)/g)) {
    const path = "/" + match[1].replace(/^\//, "");
    files[path] = match[2].replace(/^```\w*\n/, "").replace(/```\s*$/, ""); // models sometimes add code fences anyway
    if (!match[3]) activeFile = path;
  }

  return { name: heading?.[1].trim() ?? null, message, files, activeFile };
}
