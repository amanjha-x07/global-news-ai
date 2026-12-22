import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

export async function GET(request: NextRequest) {
  const accessKey = process.env.UNSPLASH_ACCESS_KEY;
  if (!accessKey) return jsonError("Unsplash image service is not configured.", 503);

  const query = (request.nextUrl.searchParams.get("q") || "").trim().slice(0, 100);
  const category = (request.nextUrl.searchParams.get("category") || "").trim().slice(0, 40);
  if (query.length < 3) return jsonError("A descriptive image search is required.", 400);

  const searchQueries = [
    [query, category, "editorial photo"].filter(Boolean).join(" "),
    [category, "editorial photography"].filter(Boolean).join(" "),
    category ? `${category} news photo` : "news editorial photography",
  ].filter((value, index, all) => value.length >= 3 && all.indexOf(value) === index);
  try {
    let photo: {
      id: string;
      urls?: { regular?: string };
      links?: { html?: string; download_location?: string };
      user?: { name?: string; links?: { html?: string } };
    } | undefined;
    for (const searchQuery of searchQueries) {
      const endpoint = new URL("https://api.unsplash.com/search/photos");
      endpoint.searchParams.set("query", searchQuery);
      endpoint.searchParams.set("per_page", "1");
      endpoint.searchParams.set("orientation", "landscape");
      endpoint.searchParams.set("content_filter", "high");
      const response = await fetch(endpoint, {
        headers: { Authorization: `Client-ID ${accessKey}`, "Accept-Version": "v1" },
        next: { revalidate: 3600 },
      });
      if (!response.ok) {
        console.error("[unsplash] search failed", { status: response.status });
        if (response.status === 429) return jsonError("Unsplash image search rate limit reached. Please try again later.", 429);
        continue;
      }
      const payload = await response.json() as {
        results?: Array<{
          id: string;
          urls?: { regular?: string };
          links?: { html?: string; download_location?: string };
          user?: { name?: string; links?: { html?: string } };
        }>;
      };
      photo = payload.results?.[0];
      if (photo?.urls?.regular && photo.user?.name && photo.user.links?.html && photo.links?.html && photo.links?.download_location) break;
      photo = undefined;
    }
    const imageUrl = photo?.urls?.regular;
    const photographer = photo?.user?.name;
    const photographerUrl = photo?.user?.links?.html;
    const photoUrl = photo?.links?.html;
    const downloadLocation = photo?.links?.download_location;
    if (!imageUrl || !photographer || !photographerUrl || !photoUrl || !downloadLocation) {
      return jsonError("No suitable illustrative photo was found.", 404);
    }
    return NextResponse.json({
      imageUrl,
      photographer,
      photographerUrl: `${photographerUrl}?utm_source=worldbrief&utm_medium=referral`,
      photoUrl: `${photoUrl}?utm_source=worldbrief&utm_medium=referral`,
      downloadLocation,
    }, {
      headers: { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" },
    });
  } catch (error) {
    console.error("[unsplash] search error", error instanceof Error ? error.name : "unknown");
    return jsonError("Unsplash image search failed.", 502);
  }
}

export async function POST(request: NextRequest) {
  const accessKey = process.env.UNSPLASH_ACCESS_KEY;
  if (!accessKey) return jsonError("Unsplash image service is not configured.", 503);
  try {
    const body = await request.json() as { downloadLocation?: string };
    const downloadLocation = body.downloadLocation || "";
    const parsed = new URL(downloadLocation);
    if (parsed.protocol !== "https:" || parsed.hostname !== "api.unsplash.com" ||
        !parsed.pathname.startsWith("/photos/") || !parsed.pathname.endsWith("/download")) {
      return jsonError("Invalid Unsplash download tracking URL.", 400);
    }
    const response = await fetch(parsed, {
      headers: { Authorization: `Client-ID ${accessKey}`, "Accept-Version": "v1" },
      cache: "no-store",
    });
    if (!response.ok) {
      console.warn("[unsplash] download tracking failed", { status: response.status });
      return jsonError("Unsplash download tracking failed.", 502);
    }
    return NextResponse.json({ ok: true }, { status: 200 });
  } catch {
    return jsonError("Invalid Unsplash download tracking request.", 400);
  }
}
