import { getFeedProducts } from "@/lib/feed";
import { SITE, SITE_URL } from "@/lib/constants";

export const dynamic = "force-dynamic";

/**
 * Google Merchant Center "standard Shopping" feed (RSS 2.0 + g: namespace).
 * Required attrs: id, title, description, link, image_link, availability,
 * price, condition, brand + an identifier (gtin/mpn) or identifier_exists=no.
 * Fitment is intentionally omitted — Vehicle Ads exclude parts, so fitment
 * stays on-site. Rebuilt per request; cached a short while at the edge.
 */
function xmlEscape(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export async function GET() {
  const products = await getFeedProducts();

  const items = products
    .map((p) => {
      const identifier =
        p.gtin || p.mpn
          ? `${p.gtin ? `<g:gtin>${xmlEscape(p.gtin)}</g:gtin>` : ""}${p.mpn ? `<g:mpn>${xmlEscape(p.mpn)}</g:mpn>` : ""}`
          : `<g:identifier_exists>no</g:identifier_exists>`;
      const extraImgs = p.additionalImages
        .map((u) => `<g:additional_image_link>${xmlEscape(u)}</g:additional_image_link>`)
        .join("");
      return `    <item>
      <g:id>${xmlEscape(p.id)}</g:id>
      <title>${xmlEscape(p.title)}</title>
      <description>${xmlEscape(p.description)}</description>
      <link>${xmlEscape(p.link)}</link>
      ${p.imageLink ? `<g:image_link>${xmlEscape(p.imageLink)}</g:image_link>` : ""}
      ${extraImgs}
      <g:availability>${p.availability}</g:availability>
      <g:price>${p.priceUsd} USD</g:price>
      <g:condition>${p.condition}</g:condition>
      <g:brand>${xmlEscape(p.brand)}</g:brand>
      ${identifier}
      <g:google_product_category>888</g:google_product_category>
      <g:shipping><g:country>US</g:country></g:shipping>
    </item>`;
    })
    .join("\n");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">
  <channel>
    <title>${xmlEscape(SITE.name)}</title>
    <link>${SITE_URL}</link>
    <description>${xmlEscape(SITE.description)}</description>
${items}
  </channel>
</rss>`;

  return new Response(xml, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=3600, s-maxage=3600",
    },
  });
}
