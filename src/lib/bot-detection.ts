/**
 * Cheap user-agent bot detection. Edge-safe pure function (no DB, no I/O).
 *
 * This is a cost lever as much as a data-quality one: filtering crawlers before
 * we touch Postgres means the big, constant stream of bot traffic never wakes
 * Neon to write a PageView. Real humans running JS are what trigger a write.
 */
const BOT_UA =
  /(bot|crawler|spider|crawl|slurp|mediapartners|facebookexternalhit|embedly|quora link preview|bitlybot|skypeuripreview|nuzzel|dispatch|headless|phantomjs|selenium|puppeteer|playwright|lighthouse|pingdom|uptimerobot|gtmetrix|curl|wget|python-requests|axios|go-http|java\/|okhttp|httpclient|scrapy|semrush|ahrefs|mj12bot|dotbot|petalbot|bytespider|gptbot|oai-searchbot|chatgpt-user|perplexitybot|claudebot|anthropic-ai|google-extended|applebot|ccbot)/i;

export function isBotUserAgent(ua: string | null | undefined): boolean {
  if (!ua) return true; // no UA at all → treat as a bot/synthetic client
  return BOT_UA.test(ua);
}
