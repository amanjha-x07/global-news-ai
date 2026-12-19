"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import SiteHeader from "@/components/site-header";
import IntelligenceEnginePanel from "@/components/intelligence-engine-panel";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { uiText } from "@/lib/ui-translations";

type Article = {
  id: string;
  title: string;
  canonical_url: string;
  image_url: string | null;
  category: string | null;
  published_at: string | null;
  is_breaking: boolean;
  aiSummary?: string | null;
  aiGenerated?: boolean;
  publishers: { name: string; website_url: string } | { name: string; website_url: string }[] | null;
};
type Profile = { country_code: string | null; preferred_language: string; interests: string[]; display_name: string | null };

function publisherName(article: Article) {
  const publisher = Array.isArray(article.publishers) ? article.publishers[0] : article.publishers;
  return publisher?.name || "Original publisher";
}
function formatDate(value: string | null, language: string) {
  if (!value) return "Date not supplied by publisher";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date not supplied by publisher";
  return new Intl.DateTimeFormat(language || "en", {
    dateStyle: "medium", timeStyle: "short",
  }).format(date);
}

function NewsImage({ article, className = "" }: { article: Article; className?: string }) {
  const articleUrl = encodeURIComponent(article.canonical_url);
  const originalImage = article.image_url || "";
  const [imageSrc, setImageSrc] = useState(
    originalImage || `/api/news/image?article=${articleUrl}`
  );
  const [imageStage, setImageStage] = useState(0);

  useEffect(() => {
    setImageSrc(originalImage || `/api/news/image?article=${articleUrl}`);
    setImageStage(0);
  }, [originalImage, article.canonical_url, articleUrl]);

  const handleImageError = () => {
    if (imageStage === 0 && originalImage) {
      setImageSrc(`/api/news/image?url=${encodeURIComponent(originalImage)}&article=${articleUrl}`);
      setImageStage(1);
      return;
    }
    if (imageStage <= 1 && originalImage) {
      setImageSrc(`https://images.weserv.nl/?url=${encodeURIComponent(originalImage)}&w=1200&h=675&fit=cover`);
      setImageStage(2);
      return;
    }
    setImageSrc("");
    setImageStage(3);
  };

  return (
    <div className={`relative flex w-full items-end overflow-hidden bg-[#292724] ${className}`}>
      {imageSrc ? (
        <img src={imageSrc} alt={article.title} loading="lazy" decoding="async" onError={handleImageError} className="absolute inset-0 h-full w-full object-cover" />
      ) : (
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_75%_20%,rgba(163,41,46,.55),transparent_42%),linear-gradient(135deg,#292724,#51483f)]">
          <div className="absolute left-5 top-5 h-8 w-1 bg-[#c54b4f]" />
          <span className="absolute left-8 top-5 text-[10px] font-bold uppercase tracking-[.22em] text-white/70">WorldBrief · {article.category || "News"}</span>
        </div>
      )}
      <div className="relative z-10 w-full bg-gradient-to-t from-black/85 via-black/25 to-transparent p-4 pt-12 text-white">
        <span className="text-[10px] font-bold uppercase tracking-[.2em] text-white/75">{article.category || "Top Stories"}</span>
      </div>
    </div>
  );
}
const NEWSPAPER_PUBLISHERS = [
  { id: "the-hindu", name: "The Hindu", language: "English" },
  { id: "times-of-india", name: "Times of India", language: "English" },
  { id: "indian-express", name: "The Indian Express", language: "English" },
  { id: "hindustan-times", name: "Hindustan Times", language: "English" },
  { id: "economic-times", name: "Economic Times", language: "English" },
  { id: "dainik-bhaskar", name: "Dainik Bhaskar", language: "Hindi" },
  { id: "dainik-jagran", name: "Dainik Jagran", language: "Hindi" },
] as const;