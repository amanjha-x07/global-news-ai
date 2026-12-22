import { createClient } from "@supabase/supabase-js";
import type { NewsLanguage, WorldBriefArticle } from "./types";
import { inferPublisherCountryCode } from "./provider";

type ArchiveRow = {
  id: string;
  title: string;
  canonical_url: string;
  image_url: string | null;
  category: string | null;
  published_at: string | null;
  language_code: string | null;
  publishers: { name: string; website_url: string } | { name: string; website_url: string }[] | null;
};

export async function getArchivedHeadlines(
  url: string,
  key: string,
  language: NewsLanguage,
  start: string,
  end: string,
  accessToken?: string,
): Promise<WorldBriefArticle[]> {
  const supabase = createClient(url, key, {
    ...(accessToken ? { global: { headers: { Authorization: `Bearer ${accessToken}` } } } : {}),
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await supabase
    .from("news_articles")
    .select("id,title,canonical_url,image_url,category,published_at,language_code,publishers(name,website_url)")
    .eq("language_code", language)
    .gte("published_at", start)
    .lt("published_at", end)
    .order("published_at", { ascending: false })
    .limit(250);
  if (error) throw new Error("NEWS_ARCHIVE_READ_FAILED");
  return ((data ?? []) as unknown as ArchiveRow[]).map((row) => {
    const publisher = Array.isArray(row.publishers) ? row.publishers[0] : row.publishers;
    let host = "Original publisher";
    try { host = new URL(row.canonical_url).hostname.replace(/^www\./, ""); } catch { /* keep fallback */ }
    return {
      id: row.canonical_url || row.id,
      title: row.title,
      url: row.canonical_url,
      imageUrl: row.image_url,
      publishedAt: row.published_at,
      languageCode: language,
      publisherName: publisher?.name || host,
      publisherUrl: publisher?.website_url || (host === "Original publisher" ? null : `https://${host}`),
      publisherCountryCode: inferPublisherCountryCode(row.canonical_url),
      category: row.category || "Top Stories",
    };
  });
}
