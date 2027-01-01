/** Coarse device / browser / OS buckets from a user-agent string. Pure and
 *  dependency-free so scripts and client code can share it with analytics. */
export function parseUserAgent(ua: string | null | undefined): { device: string; browser: string; os: string } {
  const s = (ua ?? "").toLowerCase();
  let device = "desktop";
  if (/ipad|tablet/.test(s)) device = "tablet";
  else if (/mobile|android|iphone|ipod/.test(s)) device = "mobile";
  let browser = "Other";
  if (/edg\//.test(s)) browser = "Edge";
  else if (/opr\/|opera/.test(s)) browser = "Opera";
  else if (/chrome|crios/.test(s)) browser = "Chrome";
  else if (/firefox|fxios/.test(s)) browser = "Firefox";
  else if (/safari/.test(s)) browser = "Safari";
  let os = "Other";
  if (/windows/.test(s)) os = "Windows";
  else if (/iphone|ipad|ipod/.test(s)) os = "iOS";
  else if (/android/.test(s)) os = "Android";
  else if (/mac os x|macintosh/.test(s)) os = "macOS";
  else if (/linux/.test(s)) os = "Linux";
  return { device, browser, os };
}
