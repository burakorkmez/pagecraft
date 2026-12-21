// Shown until a real hero image exists (or when images are turned off).
const PLACEHOLDER = `data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900"><defs><linearGradient id="g" x2="1" y2="1"><stop stop-color="#ffd6b8"/><stop offset=".5" stop-color="#ffc2cc"/><stop offset="1" stop-color="#d8c8ff"/></linearGradient></defs><rect width="1600" height="900" fill="url(#g)"/></svg>`
)}`;

/** The `/assets.js` file Pagecraft adds to every site. Never sent to the AI. */
export function assetsFile(heroImage: string | null) {
  return `// Managed by Pagecraft. Never sent to the AI.\nexport const heroImage = ${JSON.stringify(heroImage || PLACEHOLDER)};\n`;
}

/** Shrinks an image to WebP so it fits in localStorage (~1-2 MB PNG → ~200 KB). */
export async function compressImage(dataUrl: string, maxWidth = 1600) {
  const img = new Image();
  img.src = dataUrl;
  await img.decode();
  const scale = Math.min(1, maxWidth / img.naturalWidth);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(img.naturalWidth * scale);
  canvas.height = Math.round(img.naturalHeight * scale);
  canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/webp", 0.82);
}
