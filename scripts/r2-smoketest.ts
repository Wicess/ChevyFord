/**
 * R2 credential + pipeline smoke test.
 *   pnpm tsx --env-file=.env.local scripts/r2-smoketest.ts
 * Downloads a test image, converts to WebP (the real catalog pipeline), uploads
 * it + a text object to R2, then prints the public URLs to verify end-to-end.
 */
import sharp from "sharp";
import { uploadObject, publicUrl, listObjects } from "@/lib/r2";

async function main() {
  // 1. Plain object write.
  await uploadObject({
    key: "smoke/hello.txt",
    body: Buffer.from(`ok ${new Date().toISOString()}`),
    contentType: "text/plain",
  });
  console.log("text object  →", publicUrl("smoke/hello.txt"));

  // 2. Download a test image and run it through the WebP pipeline.
  const res = await fetch("https://picsum.photos/seed/ampd/1200/800");
  if (!res.ok) throw new Error(`download failed: ${res.status}`);
  const raw = Buffer.from(await res.arrayBuffer());
  const webp = await sharp(raw).resize(1200, 800, { fit: "cover" }).webp({ quality: 82 }).toBuffer();
  const { publicUrl: imgUrl } = await uploadObject({
    key: "smoke/sample.webp",
    body: webp,
    contentType: "image/webp",
  });
  console.log("image object →", imgUrl, `(${(webp.length / 1024).toFixed(0)} KB webp)`);

  // 3. List to confirm.
  const objects = await listObjects("smoke/");
  console.log("listed       →", objects.map((o) => o.Key).join(", "));
  console.log("\nR2 OK ✓");
}

main().then(() => process.exit(0)).catch((e) => {
  console.error("R2 smoke test FAILED:", e);
  process.exit(1);
});
