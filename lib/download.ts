import JSZip from "jszip";

/** Zips the site as a runnable Vite project and downloads it. */
export async function downloadProject(name: string, files: Record<string, string>) {
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "pagecraft-site";
  const zip = new JSZip();

  zip.file(
    "package.json",
    JSON.stringify(
      {
        name: slug,
        private: true,
        type: "module",
        scripts: { dev: "vite", build: "vite build", preview: "vite preview" },
        dependencies: { react: "^19.0.0", "react-dom": "^19.0.0", "lucide-react": "0.577.0" },
        devDependencies: { vite: "latest", "@vitejs/plugin-react": "latest" },
      },
      null,
      2
    )
  );
  zip.file(
    "vite.config.js",
    `import { defineConfig } from "vite";\nimport react from "@vitejs/plugin-react";\n\nexport default defineConfig({ plugins: [react()] });\n`
  );
  zip.file(
    "index.html",
    `<!doctype html>\n<html lang="en">\n  <head>\n    <meta charset="UTF-8" />\n    <meta name="viewport" content="width=device-width, initial-scale=1.0" />\n    <title>${name}</title>\n  </head>\n  <body>\n    <div id="root"></div>\n    <script type="module" src="/src/main.jsx"></script>\n  </body>\n</html>\n`
  );
  zip.file(
    "src/main.jsx",
    `import { StrictMode } from "react";\nimport { createRoot } from "react-dom/client";\nimport App from "./App.jsx";\nimport "./styles.css";\n\ncreateRoot(document.getElementById("root")).render(\n  <StrictMode>\n    <App />\n  </StrictMode>\n);\n`
  );
  // Vite only compiles JSX in .jsx files.
  zip.file("src/App.jsx", files["/App.js"] ?? "");
  zip.file("src/styles.css", files["/styles.css"] ?? "");
  zip.file("src/assets.js", files["/assets.js"] ?? 'export const heroImage = "";\n');
  zip.file("README.md", `# ${name}\n\nBuilt with Pagecraft.\n\n\`\`\`bash\nnpm install\nnpm run dev\n\`\`\`\n`);

  const blob = await zip.generateAsync({ type: "blob" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${slug}.zip`;
  a.click();
  URL.revokeObjectURL(url);
}
