import { request } from "./client";
const known = ["instagram","telegram","google","linkedin","youtube","facebook","tiktok"];
function fromHost(host: string): string {
  const domain = host.toLowerCase();
  const matches = (x: string) => domain === x || domain.endsWith("." + x);
  if (matches("t.me") || matches("telegram.org")) return "telegram";
  if (matches("youtu.be") || matches("youtube.com")) return "youtube";
  if (matches("google.com") || matches("google.co.uz") || matches("google.uz")) return "google";
  for (const source of known) if (matches(source + ".com")) return source;
  return "other";
}
export function attribution(url: URL, referrer: string) {
  const utm = (url.searchParams.get("utm_source") ?? "").toLowerCase();
  const campaign = url.searchParams.get("utm_campaign")?.toLowerCase() ?? "";
  let source = known.includes(utm) ? utm : utm ? "other" : "direct";
  if (!utm && referrer) {
    try { const previous = new URL(referrer); if (previous.origin !== url.origin) source = fromHost(previous.hostname); } catch { source = "other"; }
  }
  return {source,campaign: /^[a-z0-9_-]{1,64}$/.test(campaign) ? campaign : null};
}
// One random ID per tab; no fingerprint, cross-site tracking, account ID or raw referrer.
export function trackTraffic() {
  if (navigator.doNotTrack === "1") return;
  let visit: { id: string; source: string; campaign: string | null; touched: number };
  try {
    if (localStorage.getItem("ea23-analytics-optout") === "1") return;
    const stored=sessionStorage.getItem("ea23-visit");
    const prior=stored ? JSON.parse(stored) : null;
    visit=prior && Date.now()-prior.touched<30*60*1000 ? prior : {id:crypto.randomUUID(), ...attribution(new URL(location.href),document.referrer), touched:Date.now()};
    visit.touched=Date.now();
    sessionStorage.setItem("ea23-visit",JSON.stringify(visit));
  } catch { return; }
  void request("traffic",{id:visit.id,source:visit.source,campaign:visit.campaign}).catch(()=>{});
}
