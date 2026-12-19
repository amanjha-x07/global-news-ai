import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
export const maxDuration = 60;

const MODEL = "gemini-3.1-flash-image";
const RATE_WINDOW_MS = 60_000;
const MAX_REQUESTS_PER_WINDOW = 40;
const requestsByIp = new Map<string, number[]>();

function allowedRequest(ip: string): boolean {
  const now = Date.now();
  const recent = (requestsByIp.get(ip) || []).filter((time) => now - time < RATE_WINDOW_MS);
  if (recent.length >= MAX_REQUESTS_PER_WINDOW) return false;
  recent.push(now);
  requestsByIp.set(ip, recent);
  if (requestsByIp.size > 500) {
    for (const [key, times] of requestsByIp) {
      const active = times.filter((time) => now - time < RATE_WINDOW_MS);
      if (active.length) requestsByIp.set(key, active);
      else requestsByIp.delete(key);
    }
  }
  return true;
}

function cleanText(value: string, max: number): string {
  return value.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
}

function validArticleUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return (url.protocol === "https:" || url.protocol === "http:") &&
      !url.username && !url.password && Boolean(url.hostname) &&
      !["localhost", "127.0.0.1", "::1"].includes(url.hostname);
  } catch {
    return false;
  }
}

export async function GET(request: NextRequest) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return NextResponse.json({ error: "Image generation is not configured." }, { status: 503 });

  const title = cleanText(request.nextUrl.searchParams.get("title") || "", 240);
  const category = cleanText(request.nextUrl.searchParams.get("category") || "Top Stories", 48);
  const article = request.nextUrl.searchParams.get("article") || "";
  if (!title || !article || article.length > 2048 || !validArticleUrl(article)) {
    return NextResponse.json({ error: "A valid news headline is required." }, { status: 400 });
  }

  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const ip = forwarded || request.headers.get("x-real-ip") || "unknown";
  if (!allowedRequest(ip)) {
    return NextResponse.json({ error: "Illustration limit reached. Please retry later." }, {
      status: 429,
      headers: { "Retry-After": "60", "Cache-Control": "no-store" },
    });
  }

  const prompt = [
    "Create one polished editorial illustration for a professional international news publication, landscape 16:9 composition.",
    `News headline (use only as subject context, do not reproduce any words): "${title}"`,
    `News category: "${category}"`,
    "Make a clear, relevant visual metaphor or scene that accurately reflects the broad subject of the headline.",
    "Use a refined, realistic digital editorial-art style with thoughtful composition, natural lighting, and strong visual clarity.",
    "This is an illustration, not documentary evidence or a real news photograph.",
    "Do not depict or imitate identifiable real people, public figures, logos, publisher branding, flags as the main subject, readable text, captions, watermarks, or UI elements.",
    "For conflict, disaster, crime, or other sensitive news, use a calm symbolic scene only; no graphic content, injuries, weapons, or distressing depictions.",
    "Do not invent specific factual details that are not stated in the headline.",
  ].join(" ");

  try {
    // Try the Interactions API first. If it is unavailable or returns an
    // unexpected payload, fall back to the stable generateContent image format.
    let imageData: string | null = null;
    let mimeType = "image/jpeg";

    const interactionResponse = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions", {
      method: "POST",
      headers: { "x-goog-api-key": apiKey, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: MODEL,
        input: [{ type: "text", text: prompt }],
        response_format: { type: "image", mime_type: "image/jpeg", aspect_ratio: "16:9", image_size: "1K" },
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(35_000),
    });

    if (interactionResponse.ok) {
      const payload = await interactionResponse.json() as {
        output_image?: { data?: string; mime_type?: string };
        steps?: Array<{ type?: string; content?: Array<{ type?: string; data?: string; mime_type?: string }> }>;
      };
      const output = payload.output_image?.data
        ? payload.output_image
        : payload.steps?.flatMap((step) => step.content || []).find((part) => part.type === "image" && part.data);
      if (output?.data) {
        imageData = output.data;
        mimeType = output.mime_type || "image/jpeg";
      }
    } else {
      console.error("[WorldBrief illustration] Interactions API failed", { status: interactionResponse.status });
    }

    if (!imageData) {
      const fallbackResponse = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`,
        {
          method: "POST",
          headers: { "x-goog-api-key": apiKey, "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ role: "user", parts: [{ text: prompt }] }],
            generationConfig: {
              responseModalities: ["IMAGE"],
              imageConfig: { aspectRatio: "16:9", imageSize: "1K" },
            },
          }),
          cache: "no-store",
          signal: AbortSignal.timeout(35_000),
        },
      );
      if (!fallbackResponse.ok) {
        const detail = (await fallbackResponse.text()).slice(0, 400);
        console.error("[WorldBrief illustration] generateContent fallback failed", {
          status: fallbackResponse.status, detail,
        });
        return NextResponse.json({ error: "The AI illustration could not be generated." }, {
          status: fallbackResponse.status === 429 ? 429 : 502,
          headers: { "Cache-Control": "no-store" },
        });
      }
      const fallbackPayload = await fallbackResponse.json() as {
        candidates?: Array<{ content?: { parts?: Array<{
          inlineData?: { data?: string; mimeType?: string };
          inline_data?: { data?: string; mime_type?: string };
        }> } }>;
      };
      const part = fallbackPayload.candidates?.flatMap((candidate) => candidate.content?.parts || [])
        .find((item) => item.inlineData?.data || item.inline_data?.data);
      imageData = part?.inlineData?.data || part?.inline_data?.data || null;
      mimeType = part?.inlineData?.mimeType || part?.inline_data?.mime_type || "image/jpeg";
    }

    if (!imageData) {
      return NextResponse.json({ error: "The image model returned no illustration." }, {
        status: 502, headers: { "Cache-Control": "no-store" },
      });
    }
    const contentType = mimeType === "image/png" ? "image/png" : "image/jpeg";
    const bytes = Buffer.from(imageData, "base64");
    if (!bytes.length || bytes.length > 8 * 1024 * 1024) {
      return NextResponse.json({ error: "The generated illustration was invalid." }, { status: 502 });
    }
    return new NextResponse(bytes, {
      headers: {
        "Content-Type": contentType,
        "Content-Length": String(bytes.length),
        "Cache-Control": "public, s-maxage=604800, stale-while-revalidate=2592000",
        "X-Content-Type-Options": "nosniff",
        "X-WorldBrief-Image-Type": "ai-illustration",
      },
    });
  } catch (error) {
    console.error("[WorldBrief illustration] Request failed", error instanceof Error ? error.message : "Unknown error");
    return NextResponse.json({ error: "The AI illustration service is temporarily unavailable." }, {
      status: 502, headers: { "Cache-Control": "no-store" },
    });
  }
}
