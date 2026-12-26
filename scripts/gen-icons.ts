/**
 * Generate placeholder PWA / favicon icons from an inline SVG emblem.
 * Carbon tile + torch-red roundel + chrome "AMP". Replace at launch with the
 * real logo (plan step 24).
 *
 *   pnpm tsx scripts/gen-icons.ts
 */
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";

const OUT = join(process.cwd(), "public", "icons");

function emblem(size: number, maskable = false): string {
  // Maskable needs a safe zone (~10% inset); keep the mark within ~80%.
  const pad = maskable ? Math.round(size * 0.14) : Math.round(size * 0.08);
  const inner = size - pad * 2;
  const cx = size / 2;
  const cy = size / 2;
  const r = inner * 0.3;
  const fontSize = Math.round(inner * 0.26);
  const radius = maskable ? 0 : Math.round(size * 0.18);

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <defs>
    <linearGradient id="carbon" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#1a1d23"/>
      <stop offset="0.6" stop-color="#0b0c0e"/>
      <stop offset="1" stop-color="#000000"/>
    </linearGradient>
    <linearGradient id="chrome" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#9aa0a8"/>
      <stop offset="0.5" stop-color="#ffffff"/>
      <stop offset="1" stop-color="#9aa0a8"/>
    </linearGradient>
  </defs>
  <rect x="0" y="0" width="${size}" height="${size}" rx="${radius}" fill="url(#carbon)"/>
  <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#c8102e" stroke-width="${Math.max(2, Math.round(inner * 0.035))}"/>
  <text x="${cx}" y="${cy}" text-anchor="middle" dominant-baseline="central"
    font-family="Arial, Helvetica, sans-serif" font-weight="800"
    font-size="${fontSize}" letter-spacing="${Math.round(fontSize * 0.02)}" fill="url(#chrome)">AMP</text>
</svg>`;
}

async function render(name: string, size: number, maskable = false) {
  const buf = Buffer.from(emblem(size, maskable));
  const png = await sharp(buf).png().toBuffer();
  await writeFile(join(OUT, name), png);
  console.log(`  ✓ ${name} (${size}×${size})`);
}

async function main() {
  await mkdir(OUT, { recursive: true });
  console.log("Generating placeholder icons →", OUT);
  await render("icon-192.png", 192);
  await render("icon-512.png", 512);
  await render("maskable-512.png", 512, true);
  await render("apple-touch-icon.png", 180);
  // Favicon as a 48px PNG (Next serves app/icon or /favicon.ico; this is a fallback).
  await render("favicon-48.png", 48);
  console.log("Done.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
