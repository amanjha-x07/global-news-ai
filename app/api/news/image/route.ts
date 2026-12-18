import { NextRequest, NextResponse } from "next/server";
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

export const runtime = "nodejs";
export const maxDuration = 15;

function isPrivateIpv4(ip: string): boolean {
  const parts = ip.split(".").map(Number);
  if (parts.length !== 4 || parts.some((part) => !Number.isInteger(part) || part < 0 || part > 255)) return true;
  const [a, b] = parts;
  return a === 0 || a === 10 || a === 127 || a >= 224 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) || (a === 198 && (b === 18 || b === 19));
}

function isPublicIp(ip: string): boolean {
  const version = isIP(ip);
  if (version === 4) return !isPrivateIpv4(ip);
  if (version === 6) {
    const value = ip.toLowerCase();
    return value.startsWith("2") || value.startsWith("3");
  }
  return false;
}

async function validatePublicUrl(value: string): Promise<URL | null> {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    if (url.username || url.password || !url.hostname) return null;
    const hostname = url.hostname.toLowerCase().replace(/^\[|\]$/g, "");
    if (hostname === "localhost" || hostname.endsWith(".localhost") || hostname.endsWith(".local")) return null;
    const version = isIP(hostname);
    if (version) return isPublicIp(hostname) ? url : null;
    const addresses = await lookup(hostname, { all: true, verbatim: true });
    if (!addresses.length || addresses.some((entry) => !isPublicIp(entry.address))) return null;
    return url;
  } catch {
    return null;
  }
}

export async function GET(request: NextRequest) {
  const raw = request.nextUrl.searchParams.get("url");
  if (!raw || raw.length > 4096) {
    return NextResponse.json({ error: "A valid image URL is required." }, { status: 400 });
  }

  let target = await validatePublicUrl(raw);
  if (!target) return NextResponse.json({ error: "Image URL is not allowed." }, { status: 400 });

  try {
    let response: Response | null = null;
    for (let attempt = 0; attempt < 4; attempt += 1) {
      response = await fetch(target, {
        headers: {
          Accept: "image/avif,image/webp,image/apng,image/svg+xml,image/*;q=0.9,*/*;q=0.5",
          "User-Agent": "Mozilla/5.0 (compatible; WorldBrief/1.0)",
        },
        redirect: "manual",
        signal: AbortSignal.timeout(9000),
        cache: "no-store",
      });
      if (response.status < 300 || response.status >= 400) break;
      const location = response.headers.get("location");
      if (!location) return new NextResponse(null, { status: 502 });
      const redirected = await validatePublicUrl(new URL(location, target).toString());
      if (!redirected) return new NextResponse(null, { status: 502 });
      target = redirected;
    }

    if (!response?.ok) return new NextResponse(null, { status: 502 });
    const contentType = (response.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
    if (!contentType.startsWith("image/") || contentType === "image/svg+xml") {
      return new NextResponse(null, { status: 415 });
    }
    const declaredLength = Number(response.headers.get("content-length") || 0);
    if (declaredLength > 8 * 1024 * 1024) return new NextResponse(null, { status: 413 });
    const bytes = await response.arrayBuffer();
    if (bytes.byteLength === 0 || bytes.byteLength > 8 * 1024 * 1024) {
      return new NextResponse(null, { status: 413 });
    }
    return new NextResponse(bytes, {
      headers: {
        "Content-Type": contentType,
        "Content-Length": String(bytes.byteLength),
        "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new NextResponse(null, { status: 502 });
  }
}
