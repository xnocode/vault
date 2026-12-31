/**
 * Generate PWA manifest icons from the vault logo.
 *
 * Usage (from the repo root): bun run scripts/gen-pwa-icons.ts
 *
 * Writes public/icon-192.png, public/icon-512.png,
 * public/apple-touch-icon.png and public/icon-maskable-512.png
 * (logo centered on the manifest background color, inside the
 * 80% maskable safe zone) — the files referenced by
 * src/app/manifest.ts and src/app/layout.tsx.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";

const ROOT = process.cwd(); // run from the repo root
const LOGO = join(ROOT, "public", "logo.svg");

async function render(svg: string, size: number, out: string) {
  const buf = await sharp(Buffer.from(svg))
    .resize(size, size)
    .png()
    .toBuffer();
  await sharp(buf).png().toFile(join(ROOT, out));
  console.log(`  wrote ${out} (${(buf.length / 1024).toFixed(1)} KB)`);
}

async function main() {
  const svg = readFileSync(LOGO, "utf8");
  console.log("Generating PWA icons from public/logo.svg …");

  await render(svg, 48, "public/favicon-48x48.png");
  await render(svg, 96, "public/favicon-96x96.png");
  await render(svg, 192, "public/icon-192.png");
  await render(svg, 512, "public/icon-512.png");
  await render(svg, 180, "public/apple-touch-icon.png");

  // Maskable: shrink the logo to ~70% and composite it onto a solid
  // background matching the manifest theme color, so OS mask cropping
  // never touches the artwork.
  const logo70 = await sharp(Buffer.from(svg))
    .resize(358, 358)
    .png()
    .toBuffer();
  const bg = await sharp({
    create: {
      width: 512,
      height: 512,
      channels: 4,
      background: { r: 0x00, g: 0x00, b: 0x00, alpha: 1 },
    },
  })
    .png()
    .toBuffer();
  await sharp(bg)
    .composite([{ input: logo70, gravity: "center" }])
    .png()
    .toFile(join(ROOT, "public/icon-maskable-512.png"));
  console.log("  wrote public/icon-maskable-512.png (512x512, maskable safe zone)");
  console.log("Done.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
