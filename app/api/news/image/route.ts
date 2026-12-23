import { NextRequest, NextResponse } from "next/server";
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

export const runtime = "nodejs";
export const maxDuration = 15;

function isPrivateIpv4(ip: string): boolean {
  const p = ip.split(".").map(Number);
  if (p.length !== 4 || p.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return true;
  const [a,b] = p;
  return a === 0 || a === 10 || a === 127 || a >= 224 ||
    (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) ||
    (a === 198 && (b === 18 || b === 19));
}
function isPublicIp(ip: string): boolean {
  const version = isIP(ip);
  if (version === 4) return !isPrivateIpv4(ip);
  if (version === 6) return ip.toLowerCase().startsWith("2") || ip.toLowerCase().startsWith("3");
  return false;
}
async function validatePublicUrl(value: string): Promise<URL | null> {
  try {
    const url = new URL(value);
    if ((url.protocol !== "https:" && url.protocol !== "http:") || url.username || url.password || !url.hostname) return null;
    const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, "");
    if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local")) return null;
    if (isIP(host)) return isPublicIp(host) ? url : null;
    const addresses = await lookup(host, { all: true, verbatim: true });
    return addresses.length && addresses.every((entry) => isPublicIp(entry.address)) ? url : null;
  } catch { return null; }
}
async function fetchPublic(url: URL, headers: Record<string,string>, timeout: number) {
  let target = url;
  for (let i=0;i<4;i++) {
    const response = await fetch(target, { headers, redirect:"manual", cache:"no-store", signal:AbortSignal.timeout(timeout) });
    if (response.status < 300 || response.status >= 400) return { response, finalUrl:target };
    const location = response.headers.get("location");
    if (!location) return null;
    const next = await validatePublicUrl(new URL(location,target).toString());
    if (!next) return null;
    target = next;
  }
  return null;
}
function isBlockedGoogleImageUrl(value: string | URL): boolean {
  try {
    const url = value instanceof URL ? value : new URL(value);
    const host = url.hostname.toLowerCase();
    return host === "google.com" || host.endsWith(".google.com") ||
      host === "gstatic.com" || host.endsWith(".gstatic.com") ||
      host === "googleusercontent.com" || host.endsWith(".googleusercontent.com");
  } catch { return true; }
}
function attr(tag:string,name:string):string {
  const match = tag.match(new RegExp("\\b"+name+"\\s*=\\s*(['\\\"])(.*?)\\1","i"));
  return (match?.[2] || "").replace(/&amp;/g,"&").replace(/&#x27;|&#39;/g,"'");
}
function publisherImage(html:string,base:string):URL|null {
  const candidates:string[]=[];
  const tags=html.match(/<meta\b[^>]*>/gi)||[];
  for (const tag of tags) {
    const property=(attr(tag,"property")||attr(tag,"name")||attr(tag,"itemprop")).toLowerCase();
    if (["og:image","og:image:secure_url","twitter:image","twitter:image:src","image"].includes(property)) {
      const raw=attr(tag,"content");
      if(raw) candidates.push(raw);
    }
  }
  for (const tag of html.match(/<link\b[^>]*>/gi)||[]) {
    if(attr(tag,"rel").toLowerCase().split(/\s+/).includes("image_src")) {
      const raw=attr(tag,"href");
      if(raw) candidates.push(raw);
    }
  }

  // Many publishers expose the lead photo only through Schema.org JSON-LD.
  const scripts=html.match(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>[\s\S]*?<\/script>/gi)||[];
  const collectImages=(value:unknown,depth=0):void=>{
    if(depth>8||!value) return;
    if(Array.isArray(value)){for(const item of value) collectImages(item,depth+1);return;}
    if(typeof value!=="object") return;
    const record=value as Record<string,unknown>;
    for(const key of ["image","thumbnailUrl","primaryImageOfPage","contentUrl"]) {
      const item=record[key];
      if(typeof item==="string") candidates.push(item);
      else if(Array.isArray(item)) collectImages(item,depth+1);
      else if(item&&typeof item==="object") {
        const nested=item as Record<string,unknown>;
        for(const nestedKey of ["url","contentUrl"]) {
          if(typeof nested[nestedKey]==="string") candidates.push(nested[nestedKey] as string);
        }
        collectImages(item,depth+1);
      }
    }
    if(typeof record.url==="string" && record["@type"]==="ImageObject") candidates.push(record.url);
    for(const [key,item] of Object.entries(record)) {
      if(key==="image"||key==="thumbnailUrl"||key==="primaryImageOfPage"||key==="contentUrl") continue;
      if(item&&typeof item==="object") collectImages(item,depth+1);
    }
  };
  for(const script of scripts) {
    const json=script.replace(/^<script\b[^>]*>/i,"").replace(/<\/script>$/i,"").trim();
    try { collectImages(JSON.parse(json)); } catch { /* Ignore malformed structured data. */ }
  }

  // Some publishers omit Open Graph metadata but expose the lead artwork
  // directly in lazy-loaded article markup. Add those candidates after OG/JSON-LD.
  for (const tag of html.match(/<img\b[^>]*>/gi) || []) {
    const raw = attr(tag, "data-src") || attr(tag, "data-original") ||
      attr(tag, "data-lazy-src") || attr(tag, "data-actualsrc") || attr(tag, "src");
    if (raw) candidates.push(raw);
    const srcset = attr(tag, "srcset") || attr(tag, "data-srcset");
    if (srcset) {
      const largest = srcset.split(",").map(value => value.trim().split(/\s+/)[0]).filter(Boolean).pop();
      if (largest) candidates.push(largest);
    }
  }
  for(const raw of candidates) {
    if(!raw) continue;
    try {
      const url=new URL(raw.replace(/&amp;/g,"&"),base);
      if((url.protocol==="https:"||url.protocol==="http:") && !isBlockedGoogleImageUrl(url) &&
        !/(?:^|[\/_-])(logo|favicon|avatar|sprite|placeholder|icon|tracking|pixel)(?:[\/_-]|\.)/i.test(url.pathname)) return url;
    } catch { /* Try the next publisher image candidate. */ }
  }
  return null;
}

async function deliverImage(target: URL, referer: string): Promise<NextResponse | null> {
  try {
    if (isBlockedGoogleImageUrl(target)) return null;
    const fetched = await fetchPublic(target, {
      Accept: "image/avif,image/webp,image/apng,image/*;q=0.9,*/*;q=0.5",
      "User-Agent": "Mozilla/5.0 (compatible; WorldBrief/1.0)",
      ...(referer ? { Referer: referer } : {}),
    }, 9000);
    if (!fetched?.response.ok || isBlockedGoogleImageUrl(fetched.finalUrl)) return null;
    const contentType = (fetched.response.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
    if (!contentType.startsWith("image/") || contentType === "image/svg+xml") return null;
    const length = Number(fetched.response.headers.get("content-length") || 0);
    if (length > 8 * 1024 * 1024) return null;
    const bytes = await fetched.response.arrayBuffer();
    if (!bytes.byteLength || bytes.byteLength > 8 * 1024 * 1024) return null;
    return new NextResponse(bytes, { headers: {
      "Content-Type": contentType,
      "Content-Length": String(bytes.byteLength),
      "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800",
      "X-Content-Type-Options": "nosniff",
    }});
  } catch {
    return null;
  }
}

export async function GET(request:NextRequest) {
  const rawImage = request.nextUrl.searchParams.get("url");
  const rawArticle = request.nextUrl.searchParams.get("article");
  console.info("[news-image] request", { hasImageUrl: Boolean(rawImage), hasArticleUrl: Boolean(rawArticle) });

  if ((!rawImage && !rawArticle) || (rawImage && rawImage.length > 4096) || (rawArticle && rawArticle.length > 4096)) {
    return NextResponse.json({ error: "A valid image or article URL is required." }, { status: 400 });
  }

  const articleUrl = rawArticle ? await validatePublicUrl(rawArticle) : null;
  if (rawArticle && !articleUrl) {
    console.info("[news-image] rejected article URL");
    return NextResponse.json({ error: "Article URL is not allowed." }, { status: 400 });
  }

  // First try the image URL supplied by RSS/GDELT. If the host blocks the
  // proxy, redirects to a non-image page, or serves an unusable response,
  // continue to the publisher article instead of stopping at the first failure.
  if (rawImage) {
    const target = await validatePublicUrl(rawImage);
    if (target) {
      const image = await deliverImage(target, articleUrl?.toString() || "");
      if (image) return image;
      console.info("[news-image] supplied image unavailable; trying publisher page");
    } else {
      console.info("[news-image] supplied image URL rejected; trying publisher page");
    }
  }

  if (articleUrl) {
    try {
      const page = await fetchPublic(articleUrl, {
        Accept: "text/html,application/xhtml+xml",
        "User-Agent": "Mozilla/5.0 (compatible; WorldBrief/1.0)",
      }, 5000);

      if (!page?.response.ok) {
        console.info("[news-image] article page unavailable", { status: page?.response.status ?? "no-response" });
        return new NextResponse(null, { status: 404 });
      }

      const type = (page.response.headers.get("content-type") || "").toLowerCase();
      if (!type.includes("text/html") && !type.includes("application/xhtml+xml")) {
        console.info("[news-image] article response is not HTML", { contentType: type.slice(0, 80) });
        return new NextResponse(null, { status: 415 });
      }

      const html = (await page.response.text()).slice(0, 500000);
      const found = publisherImage(html, page.finalUrl.toString());
      if (!found) {
        console.info("[news-image] no publisher image metadata found");
        return new NextResponse(null, { status: 404 });
      }

      if (isBlockedGoogleImageUrl(found)) {
        console.info("[news-image] rejected Google-hosted publisher image");
        return new NextResponse(null, { status: 404 });
      }
      const image = await deliverImage(found, page.finalUrl.toString());
      if (image) return image;
      console.info("[news-image] extracted publisher image could not be fetched");
      return new NextResponse(null, { status: 502 });
    } catch (error) {
      console.info("[news-image] article fetch or parsing failed", {
        errorName: error instanceof Error ? error.name : "unknown",
      });
      return new NextResponse(null, { status: 502 });
    }
  }

  console.info("[news-image] no usable image or article URL");
  return new NextResponse(null, { status: 404 });
}
