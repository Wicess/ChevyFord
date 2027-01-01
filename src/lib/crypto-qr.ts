import "server-only";
import { createHash } from "node:crypto";
import QRCode from "qrcode";
import sharp from "sharp";
import { uploadObject } from "@/lib/r2";

/**
 * Bitcoin receive QR, generated from the wallet address and hosted on R2 so it
 * renders everywhere the payment details go — order page, chat and email
 * (email clients can't draw a QR client-side).
 *
 * Encodes a BIP21 `bitcoin:<address>` URI, which every mainstream wallet reads.
 * No amount is baked in: the BTC equivalent moves with the price, so the buyer
 * sends the USD total shown next to the code. Error correction is set to H so the
 * centre badge can cover part of the code and it still scans.
 *
 * The R2 key is a hash of the address, so the same address always maps to the
 * same image (re-saving settings is a no-op upload) and a new address gets a
 * new key — CDN caches can never serve a stale code for a changed wallet.
 */
export async function bitcoinQrUrl(address: string): Promise<string> {
  const clean = address.trim();
  const hash = createHash("sha256").update(clean).digest("hex").slice(0, 16);

  const size = 720;
  const qr = await QRCode.toBuffer(`bitcoin:${clean}`, {
    errorCorrectionLevel: "H",
    margin: 2,
    width: size,
    color: { dark: "#0b0b0fff", light: "#ffffffff" },
  });

  // Bitcoin badge: orange hexagon with the ₿ mark, on a white ring so the
  // modules around it stay crisp. ~20% of the width — well inside level H.
  const badge = Math.round(size * 0.2);
  const badgeSvg = Buffer.from(`
    <svg xmlns="http://www.w3.org/2000/svg" width="${badge}" height="${badge}" viewBox="0 0 100 100">
      <rect width="100" height="100" rx="22" fill="#ffffff"/>
      <polygon points="50,9 86,29.5 86,70.5 50,91 14,70.5 14,29.5" fill="#f7931a"/>
      <text x="50" y="66" text-anchor="middle" font-family="Arial, Helvetica, sans-serif"
            font-size="48" font-weight="700" fill="#ffffff">₿</text>
    </svg>`);

  const png = await sharp(qr)
    .composite([{ input: badgeSvg, gravity: "center" }])
    .png({ compressionLevel: 9 })
    .toBuffer();

  const { publicUrl } = await uploadObject({
    key: `payments/btc-qr-${hash}.png`,
    body: png,
    contentType: "image/png",
  });
  return publicUrl;
}
