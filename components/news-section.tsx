"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import SiteHeader from "@/components/site-header";
import IntelligenceEnginePanel from "@/components/intelligence-engine-panel";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { uiText } from "@/lib/ui-translations";
import { interestsForSection } from "@/lib/personalization/engine";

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
type Profile = { country_code: string | null; city_name: string | null; preferred_language: string; interests: string[]; display_name: string | null };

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

const CATEGORY_FALLBACKS: Record<string, string> = {
  "top stories": "/images/fallbacks/top-stories.svg",
  politics: "/images/fallbacks/politics.svg",
  business: "/images/fallbacks/business.svg",
  health: "/images/fallbacks/health.svg",
  sports: "/images/fallbacks/sports.svg",
  cricket: "/images/fallbacks/sports.svg",
  technology: "/images/fallbacks/tech.svg",
  tech: "/images/fallbacks/tech.svg",
  default: "/images/fallbacks/worldbrief-default.svg",
};
export function getCategoryFallbackImage(category: string | null | undefined): string {
  const key = (category || "").toLowerCase().trim();
  if (CATEGORY_FALLBACKS[key]) return CATEGORY_FALLBACKS[key];
  if (key.includes("politic") || key.includes("government")) return CATEGORY_FALLBACKS.politics;
  if (key.includes("business") || key.includes("econom")) return CATEGORY_FALLBACKS.business;
  if (key.includes("health") || key.includes("medical")) return CATEGORY_FALLBACKS.health;
  if (key.includes("sport") || key.includes("cricket")) return CATEGORY_FALLBACKS.sports;
  if (key.includes("tech") || key.includes("artificial intelligence")) return CATEGORY_FALLBACKS.technology;
  if (key.includes("top stor")) return CATEGORY_FALLBACKS["top stories"];
  return CATEGORY_FALLBACKS.default;
}
function NewsImage({ article, className = "" }: { article: Article; className?: string }) {
  const [isAiIllustration, setIsAiIllustration] = useState(false);
  const [showFallback, setShowFallback] = useState(false);
  const [unsplashCredit, setUnsplashCredit] = useState<{ name: string; profileUrl: string; photoUrl: string } | null>(null);
  const category = article.category || "Top Stories";
  const categoryFallbackImage = getCategoryFallbackImage(category);
  const categoryKey = category.toLowerCase();
  const fallbackTone = categoryKey.includes("tech")
    ? "from-slate-950 via-blue-950 to-cyan-900"
    : categoryKey.includes("business") || categoryKey.includes("econom")
      ? "from-stone-950 via-amber-950 to-orange-900"
      : categoryKey.includes("sport")
        ? "from-slate-950 via-emerald-950 to-teal-900"
        : categoryKey.includes("science")
          ? "from-slate-950 via-indigo-950 to-violet-900"
          : categoryKey.includes("education") || categoryKey.includes("student")
            ? "from-slate-950 via-rose-950 to-red-900"
            : "from-slate-950 via-red-950 to-[#71313b]";
  const initialSrc = article.image_url
    ? `/api/news/image?url=${encodeURIComponent(article.image_url)}&article=${encodeURIComponent(article.canonical_url)}`
    : `/api/news/image?article=${encodeURIComponent(article.canonical_url)}`;

  async function loadUnsplash(image: HTMLImageElement) {
    if (image.dataset.unsplashTried === "true") {
      image.style.display = "none";
      setShowFallback(true);
      return;
    }
    image.dataset.unsplashTried = "true";
    try {
      const response = await fetch(`/api/news/unsplash?q=${encodeURIComponent(article.title.slice(0, 100))}&category=${encodeURIComponent(category)}`);
      if (!response.ok) throw new Error("Unsplash image search unavailable");
      const photo = await response.json() as {
        imageUrl?: string;
        photographer?: string;
        photographerUrl?: string;
        photoUrl?: string;
        downloadLocation?: string;
      };
      if (!photo.imageUrl || !photo.photographer || !photo.photographerUrl || !photo.photoUrl || !photo.downloadLocation) {
        throw new Error("No suitable Unsplash photo");
      }
      setUnsplashCredit({ name: photo.photographer, profileUrl: photo.photographerUrl, photoUrl: photo.photoUrl });
      image.dataset.imageStage = "unsplash";
      image.src = photo.imageUrl;
      image.style.display = "";
      (image as HTMLImageElement & { dataset: DOMStringMap }).dataset.downloadLocation = photo.downloadLocation;
    } catch {
      image.dataset.imageStage = "illustration";
      const params = new URLSearchParams({
        title: article.title.slice(0, 240),
        category,
        article: article.canonical_url,
      });
      image.src = `/api/news/illustration?${params.toString()}`;
    }
  }

  return (
    <div className={`relative block aspect-[16/9] w-full overflow-hidden bg-[#292724] ${className}`}>
      {showFallback && (
        <div className={`absolute inset-0 flex flex-col justify-between bg-gradient-to-br ${fallbackTone} p-4 text-white sm:p-6`}>
          <div className="flex items-center justify-between gap-3">
            <span className="text-[10px] font-black uppercase tracking-[.24em] text-white/75">WorldBrief</span>
            <span className="rounded-full border border-white/25 px-2.5 py-1 text-[9px] font-bold uppercase tracking-wider text-white/85">{category}</span>
          </div>
          <div className="max-w-[85%]">
            <div className="mb-2 h-px w-10 bg-white/60" />
            <p className="line-clamp-3 font-serif text-lg leading-tight text-white/95 sm:text-2xl">{article.title}</p>
          </div>
        </div>
      )}
      <img
        src={initialSrc}
        alt={article.title}
        data-image-stage={article.image_url ? "proxy" : "article"}
        onLoad={(event) => {
          const image = event.currentTarget;
          setShowFallback(false);
          setIsAiIllustration(image.dataset.imageStage === "illustration");
          if (image.dataset.imageStage === "unsplash" && image.dataset.downloadTracked !== "true" && image.dataset.downloadLocation) {
            image.dataset.downloadTracked = "true";
            void fetch("/api/news/unsplash", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ downloadLocation: image.dataset.downloadLocation }),
            }).catch(() => undefined);
          }
        }}
        onError={(event) => {
          const image = event.currentTarget;
          const stage = image.dataset.imageStage;
          if (stage === "proxy" && article.image_url) {
            image.dataset.imageStage = "direct";
            image.src = article.image_url;
          } else if ((stage === "direct" || stage === "proxy") && article.canonical_url) {
            image.dataset.imageStage = "article";
            image.src = `/api/news/image?article=${encodeURIComponent(article.canonical_url)}`;
          } else if (stage === "article") {
            void loadUnsplash(image);
          } else if (stage === "unsplash") {
            image.dataset.imageStage = "illustration";
            const params = new URLSearchParams({ title: article.title.slice(0, 240), category, article: article.canonical_url });
            image.src = `/api/news/illustration?${params.toString()}`;
          } else if (stage === "illustration") {
            image.dataset.imageStage = "category-fallback";
            image.src = categoryFallbackImage;
          } else {
            image.style.display = "none";
            setShowFallback(true);
            setIsAiIllustration(false);
          }
        }}
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        className={`absolute inset-0 z-0 block h-full w-full object-cover ${showFallback ? "hidden" : ""}`}
      />
      {unsplashCredit && !showFallback && (
        <div className="absolute right-2 top-2 z-20 max-w-[85%] rounded bg-black/75 px-2 py-1 text-[9px] text-white">
          Photo by <a href={unsplashCredit.profileUrl} target="_blank" rel="noopener noreferrer" className="underline"> {unsplashCredit.name}</a> on <a href={unsplashCredit.photoUrl} target="_blank" rel="noopener noreferrer" className="underline">Unsplash</a>
        </div>
      )}
      {isAiIllustration && !showFallback && (
        <span className="absolute right-2 top-2 z-20 rounded bg-black/75 px-2 py-1 text-[9px] font-bold uppercase tracking-wider text-white">
          AI Illustration
        </span>
      )}
      {!showFallback && (
        <div className="absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-black/85 via-black/25 to-transparent px-4 pb-4 pt-12 text-white">
          <span className="text-[10px] font-bold uppercase tracking-[.2em] text-white/90">{category}</span>
          {unsplashCredit && <span className="ml-2 text-[9px] text-white/80">Illustrative image</span>}
        </div>
      )}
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

const CITY_OPTIONS: Record<string, string[]> = {
  IN: ["Bhopal","Delhi","Mumbai","Bengaluru","Chennai","Kolkata","Hyderabad","Pune","Jaipur","Lucknow","Indore","Ahmedabad","Chandigarh","Kochi","Patna","Nagpur","Surat","Varanasi","Thiruvananthapuram","Guwahati","Agra","Prayagraj","Kanpur","Meerut","Ghaziabad","Noida","Faridabad","Gurugram","Amritsar","Ludhiana","Jalandhar","Jammu","Srinagar","Shimla","Dharamshala","Dehradun","Haridwar","Roorkee","Rishikesh","Ranchi","Jamshedpur","Dhanbad","Bokaro","Raipur","Bilaspur","Bhilai","Udaipur","Jodhpur","Kota","Ajmer","Bikaner","Alwar","Sikar","Gwalior","Jabalpur","Ujjain","Sagar","Satna","Rewa","Dewas","Ratlam","Khandwa","Burhanpur","Vadodara","Rajkot","Bhavnagar","Jamnagar","Junagadh","Anand","Gandhinagar","Nashik","Aurangabad","Chhatrapati Sambhajinagar","Kolhapur","Solapur","Amravati","Akola","Nanded","Thane","Navi Mumbai","Panaji","Margao","Mangaluru","Mysuru","Hubballi","Belagavi","Davangere","Shivamogga","Vijayawada","Visakhapatnam","Guntur","Tirupati","Nellore","Kurnool","Rajahmundry","Warangal","Nizamabad","Karimnagar","Madurai","Coimbatore","Tiruchirappalli","Salem","Erode","Tirunelveli","Vellore","Thoothukudi","Puducherry","Thrissur","Kozhikode","Kannur","Kollam","Alappuzha","Kottayam","Palakkad","Malappuram","Siliguri","Durgapur","Asansol","Howrah","Bardhaman","Kharagpur","Cuttack","Bhubaneswar","Rourkela","Sambalpur","Puri","Berhampur","Shillong","Imphal","Aizawl","Kohima","Itanagar","Agartala","Gangtok","Port Blair"],
  US: ["New York","Los Angeles","Chicago","Houston","Phoenix","Philadelphia","San Antonio","San Diego","Dallas","San Jose","Austin","Seattle","Boston","Washington, D.C.","Miami","Atlanta","Denver","San Francisco"],
  GB: ["London","Manchester","Birmingham","Glasgow","Liverpool","Leeds","Edinburgh","Bristol","Sheffield","Newcastle"],
  CA: ["Toronto","Montreal","Vancouver","Calgary","Edmonton","Ottawa","Winnipeg","Quebec City","Hamilton"],
  AU: ["Sydney","Melbourne","Brisbane","Perth","Adelaide","Canberra","Gold Coast","Hobart"],
  AF: ["Kabul","Kandahar","Herat","Mazar-i-Sharif","Jalalabad"],
  PK: ["Karachi","Lahore","Islamabad","Rawalpindi","Faisalabad","Peshawar","Quetta"],
  BD: ["Dhaka","Chattogram","Khulna","Rajshahi","Sylhet"],
  NP: ["Kathmandu","Pokhara","Lalitpur","Biratnagar","Bharatpur"],
  LK: ["Colombo","Kandy","Galle","Jaffna","Negombo"],
  AE: ["Dubai","Abu Dhabi","Sharjah","Ajman","Al Ain"],
  SA: ["Riyadh","Jeddah","Mecca","Medina","Dammam"],
  QA: ["Doha","Al Wakrah","Al Rayyan"],
  SG: ["Singapore"],
  MY: ["Kuala Lumpur","George Town","Johor Bahru","Kota Kinabalu","Ipoh"],
  ID: ["Jakarta","Surabaya","Bandung","Medan","Semarang","Yogyakarta"],
  JP: ["Tokyo","Osaka","Kyoto","Yokohama","Nagoya","Sapporo","Fukuoka"],
  KR: ["Seoul","Busan","Incheon","Daegu","Daejeon"],
  CN: ["Beijing","Shanghai","Guangzhou","Shenzhen","Chengdu","Wuhan","Hangzhou"],
  HK: ["Hong Kong"],
  DE: ["Berlin","Hamburg","Munich","Cologne","Frankfurt","Stuttgart"],
  FR: ["Paris","Marseille","Lyon","Toulouse","Nice","Bordeaux"],
  IT: ["Rome","Milan","Naples","Turin","Florence","Venice"],
  ES: ["Madrid","Barcelona","Valencia","Seville","Bilbao"],
  NL: ["Amsterdam","Rotterdam","The Hague","Utrecht","Eindhoven"],
  RU: ["Moscow","Saint Petersburg","Novosibirsk","Yekaterinburg","Kazan"],
  UA: ["Kyiv","Kharkiv","Odesa","Lviv","Dnipro"],
  BR: ["São Paulo","Rio de Janeiro","Brasília","Salvador","Belo Horizonte"],
  MX: ["Mexico City","Guadalajara","Monterrey","Puebla","Tijuana"],
  ZA: ["Johannesburg","Cape Town","Durban","Pretoria","Gqeberha"],
  NG: ["Lagos","Abuja","Kano","Ibadan","Port Harcourt"],
  KE: ["Nairobi","Mombasa","Kisumu","Nakuru"],
  EG: ["Cairo","Alexandria","Giza","Luxor","Aswan"],
  TR: ["Istanbul","Ankara","Izmir","Antalya","Bursa"],
  IL: ["Jerusalem","Tel Aviv","Haifa","Beersheba"],
  NZ: ["Auckland","Wellington","Christchurch","Hamilton","Dunedin"],
  IE: ["Dublin","Cork","Galway","Limerick"],
  SE: ["Stockholm","Gothenburg","Malmö","Uppsala"],
  NO: ["Oslo","Bergen","Trondheim","Stavanger"],
  CH: ["Zurich","Geneva","Basel","Bern","Lausanne"],
};

const CATEGORY_ALIASES: Record<string, string[]> = {
  india: ["india", "government & policy"],
  world: ["world"],
  business: ["business"],
  technology: ["technology"],
  science: ["science"],
  sports: ["sports"],
  education: ["education"],
  entertainment: ["entertainment"],
  local: ["local"],
};

export default function NewsSection({ mode, showFutureFeatures = false, category, searchEnabled = false }: { mode: "trending" | "newspaper"; showFutureFeatures?: boolean; category?: string; searchEnabled?: boolean }) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [publicLanguage, setPublicLanguage] = useState<"en" | "hi">("en");
  const [isPublicPreview, setIsPublicPreview] = useState(false);
  const [articles, setArticles] = useState<Article[]>([]);
  const [selectedDate, setSelectedDate] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  });
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [nextOffset, setNextOffset] = useState(0);
  const loadMoreSentinel = useRef<HTMLDivElement | null>(null);
  const [error, setError] = useState("");
  const [editionDate, setEditionDate] = useState("");
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);
  const [openedStory, setOpenedStory] = useState("");
  const [selectedPublisher, setSelectedPublisher] = useState("the-hindu");
  const [searchTerm, setSearchTerm] = useState("");
  const [cityDraft, setCityDraft] = useState("");
  const [citySaving, setCitySaving] = useState(false);
  const [cityMessage, setCityMessage] = useState("");
  async function recordReading(article: Article) {
    try {
      const supabase = getSupabaseBrowserClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      await supabase.from("reading_history").insert({
        user_id: user.id, article_id: article.id, title: article.title,
        canonical_url: article.canonical_url, publisher_name: publisherName(article),
        category: article.category,
      });
    } catch {
      // Opening a publisher report must never depend on history tracking.
    }
  }


  useEffect(() => {
    let active = true;
    async function loadProfile() {
      try {
        const supabase = getSupabaseBrowserClient();
        const { data: { session }, error: sessionError } = await supabase.auth.getSession();
        if (sessionError) throw sessionError;
        if (!session) {
          if (active) {
            setIsPublicPreview(true);
            setProfile({ country_code: null, city_name: null, preferred_language: "en", interests: [], display_name: null });
          }
          return;
        }
        const { data, error: profileError } = await supabase
          .from("profiles").select("country_code,city_name,preferred_language,interests,display_name").eq("id", session.user.id).maybeSingle();
        if (!active) return;
        if (profileError || !data?.country_code || !data?.preferred_language) {
          window.location.replace("/onboarding");
          return;
        }
        setIsPublicPreview(false);
        setProfile({ ...data, city_name: data.city_name || null, interests: Array.isArray(data.interests) ? data.interests : [], display_name: data.display_name || null });
        setCityDraft(data.city_name || "");
      } catch {
        if (!active) return;
        setError("We could not check your session. Refresh the page or try again.");
        setLoading(false);
      }
    }
    void loadProfile();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!profile) return;
    const preferredLanguage = isPublicPreview ? publicLanguage : profile.preferred_language;
    let active = true;
    const interestKey = isPublicPreview ? "public" : profile.interests.map(value => value.trim().toLowerCase()).sort().join("|");
    const cacheKey = `worldbrief:news:v5:${mode}:${category || "all"}:${isPublicPreview ? "public" : profile.country_code || "unknown"}:${category === "local" ? profile.city_name || "no-city" : "not-local"}:${preferredLanguage}:${encodeURIComponent(interestKey)}:${mode === "newspaper" ? selectedDate : "latest"}`;
    let hasCachedEdition = false;
    try {
      const cached = window.localStorage.getItem(cacheKey);
      if (cached) {
        const parsed = JSON.parse(cached) as { articles?: Article[]; savedAt?: string };
        const cacheAgeMs = parsed.savedAt ? Date.now() - Date.parse(parsed.savedAt) : Number.POSITIVE_INFINITY;
        // Never let an old localStorage snapshot masquerade as a current news edition.
        // The v5 cache key also invalidates snapshots written by earlier feed versions.
        if (Array.isArray(parsed.articles) && parsed.articles.length > 0 &&
            Number.isFinite(cacheAgeMs) && cacheAgeMs >= 0 && cacheAgeMs <= 5 * 60 * 1000) {
          hasCachedEdition = true;
          setArticles(parsed.articles);
          setLastUpdated(parsed.savedAt || null);
          setLoading(false);
        }
      }
    } catch {
      // Ignore an unavailable or invalid local cache and load from the server.
    }

    async function loadArticles() {
      if (!hasCachedEdition) setLoading(true);
      setError("");
      try {
        const supabase = getSupabaseBrowserClient();
        const { data: { session } } = await supabase.auth.getSession();
        const tzOffset = -new Date().getTimezoneOffset();
        const archiveQuery = mode === "newspaper" ? `&date=${selectedDate}&tzOffset=${tzOffset}` : "";
        const categoryQuery = category ? `&category=${encodeURIComponent(category.toLowerCase())}` : "";
        const timezoneQuery = `&tzOffset=${-new Date().getTimezoneOffset()}`;
        const pagingQuery = "&offset=0&limit=30";
        const endpoint = session?.access_token
          ? `/api/news?${[archiveQuery, categoryQuery, mode === "trending" ? timezoneQuery : "", pagingQuery].filter(Boolean).map(value => value.slice(1)).join("&")}`
          : `/api/public/news?country=IN&language=${preferredLanguage}${archiveQuery}${categoryQuery}${pagingQuery}`;
        const response = await fetch(endpoint, {
          ...(session?.access_token ? { headers: { Authorization: `Bearer ${session.access_token}` } } : {}),
          cache: "no-store",
        });
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error || "News is temporarily unavailable.");
        const rows: Article[] = (payload.articles || []).map((item: {
          id: string; title: string; url: string; imageUrl: string | null;
          publishedAt: string | null; publisherName: string; publisherUrl: string | null;
          category: string | null; aiSummary?: string | null; aiGenerated?: boolean;
        }): Article => ({
          id: item.id || item.url,
          title: item.title,
          canonical_url: item.url,
          image_url: item.imageUrl,
          category: item.category || "Top Stories",
          published_at: item.publishedAt,
          is_breaking: false,
          aiSummary: item.aiSummary || null,
          aiGenerated: Boolean(item.aiGenerated),
          publishers: { name: item.publisherName || "Original publisher", website_url: item.publisherUrl || "" },
        }));
        if (!active) return;
        setHasMore(Boolean(payload.hasMore));
        setNextOffset(Number(payload.nextOffset) || rows.length);
        if (rows.length > 0) {
          setArticles(rows);
          const savedAt = typeof payload.fetchedAt === "string" ? payload.fetchedAt : new Date().toISOString();
          setLastUpdated(savedAt);
          try { window.localStorage.setItem(cacheKey, JSON.stringify({ articles: rows, savedAt })); } catch { /* Storage may be full or disabled. */ }
          hasCachedEdition = true;
        }
        setEditionDate(selectedDate);
        if (rows.length === 0) setError(mode === "newspaper"
          ? "No stories matching your selected interests were found for this date. Try another date within the available archive."
          : (profile?.interests.length ?? 0) === 0
            ? "Choose at least one interest in Preferences & Interests to build your personalised edition."
            : "No recent reports matching your selected interests are available yet. Your feed will update as relevant reports arrive.");
      } catch (cause) {
        if (!active) return;
        const message = cause instanceof Error ? cause.message : "News is temporarily unavailable.";
        if (hasCachedEdition) {
          setError("Updates are temporarily delayed. Showing your last saved headlines.");
        } else {
          setError(message);
          setArticles([]);
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    void loadArticles();
    const refreshInterval = window.setInterval(() => { void loadArticles(); }, 5 * 60 * 1000);
    return () => { active = false; window.clearInterval(refreshInterval); };
  }, [profile, mode, selectedDate, isPublicPreview, publicLanguage, category, searchEnabled]);

  useEffect(() => {
    const target = loadMoreSentinel.current;
    if (!target || !hasMore || loading || loadingMore || !profile) return;
    const observer = new IntersectionObserver((entries) => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      void (async () => {
        setLoadingMore(true);
        try {
          const supabase = getSupabaseBrowserClient();
          const { data: { session } } = await supabase.auth.getSession();
          const preferredLanguage = isPublicPreview ? publicLanguage : profile.preferred_language;
          const archiveQuery = mode === "newspaper" ? `&date=${selectedDate}&tzOffset=${-new Date().getTimezoneOffset()}` : "";
          const categoryQuery = category ? `&category=${encodeURIComponent(category.toLowerCase())}` : "";
          const timezoneQuery = `&tzOffset=${-new Date().getTimezoneOffset()}`;
          const pagingQuery = `&offset=${nextOffset}&limit=30`;
          const endpoint = session?.access_token
            ? `/api/news?${[archiveQuery, categoryQuery, mode === "trending" ? timezoneQuery : "", pagingQuery].filter(Boolean).map(value => value.slice(1)).join("&")}`
            : `/api/public/news?country=IN&language=${preferredLanguage}${archiveQuery}${categoryQuery}${pagingQuery}`;
          const response = await fetch(endpoint, {
            ...(session?.access_token ? { headers: { Authorization: `Bearer ${session.access_token}` } } : {}),
            cache: "no-store",
          });
          const payload = await response.json();
          if (!response.ok) throw new Error(payload.error || "More news is temporarily unavailable.");
          const rows: Article[] = (payload.articles || []).map((item: {
            id: string; title: string; url: string; imageUrl: string | null;
            publishedAt: string | null; publisherName: string; publisherUrl: string | null;
            category: string | null; aiSummary?: string | null; aiGenerated?: boolean;
          }): Article => ({
            id: item.id || item.url,
            title: item.title,
            canonical_url: item.url,
            image_url: item.imageUrl,
            category: item.category || "Top Stories",
            published_at: item.publishedAt,
            is_breaking: false,
            aiSummary: item.aiSummary || null,
            aiGenerated: Boolean(item.aiGenerated),
            publishers: { name: item.publisherName || "Original publisher", website_url: item.publisherUrl || "" },
          }));
          setArticles(current => {
            const known = new Set(current.map(article => article.canonical_url));
            return [...current, ...rows.filter(article => !known.has(article.canonical_url))]
              .sort((a, b) => (b.published_at ? Date.parse(b.published_at) : 0) - (a.published_at ? Date.parse(a.published_at) : 0));
          });
          setNextOffset(Number(payload.nextOffset) || nextOffset + rows.length);
          setHasMore(Boolean(payload.hasMore) && rows.length > 0);
        } catch {
          setHasMore(false);
          setError("More news could not be loaded right now. Please refresh to retry.");
        } finally {
          setLoadingMore(false);
        }
      })();
    }, { rootMargin: "700px 0px" });
    observer.observe(target);
    return () => observer.disconnect();
  }, [hasMore, loading, loadingMore, nextOffset, profile, isPublicPreview, publicLanguage, mode, selectedDate, category]);

  async function saveSelectedCity() {
    if (!profile?.country_code) return;
    const normalized = cityDraft.trim();
    if (!CITY_OPTIONS[profile.country_code]?.includes(normalized)) {
      setCityMessage("Please choose a city from the suggested list.");
      return;
    }
    setCitySaving(true);
    setCityMessage("");
    try {
      const supabase = getSupabaseBrowserClient();
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error("Please sign in again to save your city.");
      const { error: saveError } = await supabase.from("profiles").update({ city_name: normalized }).eq("id", session.user.id);
      if (saveError) throw saveError;
      setProfile(current => current ? { ...current, city_name: normalized } : current);
      setCityMessage("City saved. Loading local headlines…");
    } catch (cause) {
      setCityMessage(cause instanceof Error ? cause.message : "City could not be saved. Please try again.");
    } finally {
      setCitySaving(false);
    }
  }

  const grouped = useMemo(() => articles.filter(article => article.id !== articles[0]?.id).reduce<Record<string, Article[]>>((groups, article) => {
    const key = article.category?.trim() || "Top Stories";
    (groups[key] ||= []).push(article);
    return groups;
  }, {}), [articles]);

  const today = (() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  })();
  const categorySlug = category?.toLowerCase();
  const categoryKey = categorySlug && categorySlug !== "india" ? (CATEGORY_ALIASES[categorySlug] || [categorySlug]).map(value => value.toLowerCase()) : null;
  // Signed-in content is already filtered by the central interest engine on the server.
  // Public previews retain their explicit desk-category filter.
  const categoryFilteredArticles = isPublicPreview && categoryKey
    ? articles.filter(article => categoryKey.includes((article.category || "").toLowerCase()))
    : articles;
  const visibleArticles = searchEnabled && searchTerm.trim()
    ? categoryFilteredArticles.filter(article => `${article.title} ${article.category || ""} ${publisherName(article)}`.toLowerCase().includes(searchTerm.trim().toLowerCase()))
    : categoryFilteredArticles;
  const lead = visibleArticles[0];
  const sideStories = visibleArticles.slice(1, 6);
  const moreStories = visibleArticles.slice(6);
  const language = isPublicPreview ? publicLanguage : profile?.preferred_language || "en";
  const t = (value: string) => uiText(language, value);
  const pageTitle = searchEnabled ? "Search WorldBrief" : category ? ({
    india: profile?.country_code ? (new Intl.DisplayNames([language || "en"], { type: "region" }).of(profile.country_code) || "My Country") : "My Country", world: t("World"), business: t("Business & Economy"), technology: t("Technology & AI"),
    science: t("Science & Research"), sports: t("Sports"), education: t("Education"), entertainment: t("Entertainment"), local: "City & Local News",
  } as Record<string, string>)[categorySlug || ""] || category : mode === "trending" ? t("Top Stories") : t("The Daily Edition");

  return (
    <main className="min-h-screen bg-[#f7f5f0] text-[#171717]">
      <SiteHeader />
      <div className={`mx-auto max-w-7xl scroll-mt-28 px-5 py-7 sm:px-8 sm:py-10 `}>
        <header className="mb-7 border-b-2 border-[#171717] pb-5">
          <p className="text-[10px] font-bold uppercase tracking-[.24em] text-[#a3292e]">WorldBrief · {mode === "trending" ? (isPublicPreview ? t("Open news desk") : t("TOP STORIES")) : t("Daily edition")}</p>
          <div className="mt-3 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h1 className="font-serif text-5xl tracking-[-.05em] sm:text-6xl">{pageTitle}</h1>
              <p className="mt-2 text-sm text-[#77736d]">{isPublicPreview ? `${t("Open edition")} · ` : `${t("The latest available reports")} · `}{new Intl.DisplayNames([language], { type: "language" }).of(language) || language} · {t("Country edition")} · {t("Updated from available publisher metadata")}</p>
            </div>
            {mode === "newspaper" && <label className="grid gap-2 text-xs font-semibold text-[#55534f]">{t("Choose edition date")}<input aria-label="Choose newspaper date" type="date" value={selectedDate} max={today} onChange={event => setSelectedDate(event.target.value)} className="min-h-11 border border-[#c9c4bb] bg-white px-3 text-sm text-[#171717]" /></label>}
          </div>
          {!isPublicPreview && profile?.interests?.length ? (() => { const deskTopics = category ? interestsForSection(profile.interests, category) : profile.interests; return <div className="mt-4 flex flex-wrap items-center gap-2"><span className="text-[9px] font-bold uppercase tracking-[.16em] text-[#a3292e]">Personalised topics</span>{deskTopics.length ? <>{deskTopics.slice(0, 8).map(topic => <span key={topic} className="rounded-full border border-[#ded4ce] bg-white px-3 py-1 text-[10px] font-semibold text-[#625f59]">{topic}</span>)}{deskTopics.length > 8 ? <span className="text-[10px] text-[#77736d]">+{deskTopics.length - 8} more</span> : null}</> : <span className="text-[10px] text-[#77736d]">No saved topics for this desk; only major public-interest updates may appear.</span>}<Link href="/preferences" className="ml-1 text-[10px] font-bold text-[#a3292e] underline underline-offset-2">Edit interests</Link></div>; })() : null}
          {mode === "newspaper" && <p className="mt-3 max-w-3xl text-xs leading-5 text-[#77736d]">{t("Select a previous date to search the available historical news and stored editions. The archive grows only when daily ingestion succeeds.")}</p>}
          {mode === "trending" && <p className="mt-3 max-w-3xl text-xs leading-5 text-[#77736d]">{t("A curated front-page layout of the latest available reports, with original publisher links. Popularity ranking will be shown only when reader engagement data is available.")}</p>}
        </header>

        {categorySlug === "local" && !isPublicPreview && profile?.country_code && (
          <section className="mb-6 border border-[#d8d4cc] bg-white p-4 sm:p-5">
            <label htmlFor="worldbrief-city" className="mb-2 block text-xs font-bold uppercase tracking-[.14em] text-[#a3292e]">Choose your city</label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <select id="worldbrief-city" value={cityDraft} onChange={event => { setCityDraft(event.target.value); setCityMessage(""); }} className="min-h-12 min-w-0 flex-1 border border-[#c9c4bb] bg-[#fbfaf7] px-4 text-sm outline-none focus:border-[#a3292e]">
                <option value="">Select your city…</option>
                {(CITY_OPTIONS[profile.country_code] || []).map(city => <option key={city} value={city}>{city}</option>)}
              </select>
              <button type="button" disabled={citySaving || !cityDraft.trim() || cityDraft.trim() === profile.city_name} onClick={saveSelectedCity} className="min-h-12 border border-[#a3292e] bg-[#a3292e] px-5 text-xs font-bold text-white disabled:opacity-50">{citySaving ? "Saving…" : "Save city"}</button>
            </div>
            <p className="mt-2 text-[11px] text-[#77736d]">{profile.city_name ? `Showing local coverage for ${profile.city_name}. Change it anytime here.` : "Select your city to personalise this local news desk."}</p>
            {cityMessage && <p role="status" className="mt-2 text-xs text-[#a3292e]">{cityMessage}</p>}
          </section>
        )}
        {categorySlug === "local" && !isPublicPreview && profile?.country_code && !profile.city_name && !cityMessage && (
          <p className="mb-5 border border-[#d8d4cc] bg-[#eeece6] p-3 text-xs text-[#625f59]">Choose and save your city above to load city-specific reports. Until then, this desk shows country-level local coverage.</p>
        )}
        {isPublicPreview && <div className="mb-5 flex flex-wrap items-center gap-2" aria-label="Choose news language"><span className="mr-2 text-xs font-semibold text-[#625f59]">{t("Edition language")}</span><button type="button" onClick={() => setPublicLanguage("en")} aria-pressed={publicLanguage === "en"} className={`min-h-10 border px-4 text-xs font-semibold ${publicLanguage === "en" ? "border-[#a3292e] bg-[#a3292e] text-white" : "border-[#c9c4bb] text-[#55534f]"}`}>{t("English")}</button><button type="button" onClick={() => setPublicLanguage("hi")} aria-pressed={publicLanguage === "hi"} className={`min-h-10 border px-4 text-xs font-semibold ${publicLanguage === "hi" ? "border-[#a3292e] bg-[#a3292e] text-white" : "border-[#c9c4bb] text-[#55534f]"}`}>{t("हिन्दी")}</button></div>}
        {isPublicPreview && <div className="mb-6 flex flex-col gap-2 border border-[#d8d4cc] bg-[#eeece6] p-4 sm:flex-row sm:items-center sm:justify-between"><p className="text-sm text-[#55534f]">{t("You are exploring the public edition. Sign in when you want a personalised feed, saved stories or learning progress.")}</p><Link href="/login" className="shrink-0 text-sm font-bold text-[#a3292e] underline underline-offset-4">{t("Create free account")} ↗</Link></div>}
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-[10px] text-[#77736d]">
          <span>{lastUpdated ? `${t("Last edition checked")}: ${formatDate(lastUpdated, language)}` : t("Checking for the latest available reports…")}</span>
          <span>{t("News desk refreshes every 5 minutes")}</span>
        </div>
        <nav aria-label="News sections" className="mb-7 flex flex-wrap gap-2 text-xs">
          <Link href="/trending" className={`border px-4 py-2.5 ${mode === "trending" ? "border-[#a3292e] bg-[#a3292e] text-white" : "border-[#c9c4bb] text-[#55534f]"}`}>{t("Top Stories")}</Link>
          <Link href="/newspaper" className={`border px-4 py-2.5 ${mode === "newspaper" ? "border-[#a3292e] bg-[#a3292e] text-white" : "border-[#c9c4bb] text-[#55534f]"}`}>{t("Newspaper & Archive")}</Link>
        </nav>
        {searchEnabled && <section className="mb-7 rounded-xl border border-[#dedbd4] bg-white p-4 sm:p-5"><label htmlFor="worldbrief-search" className="mb-2 block text-xs font-bold uppercase tracking-[.14em] text-[#a3292e]">Search headlines, topics and publishers</label><input id="worldbrief-search" type="search" value={searchTerm} onChange={event => setSearchTerm(event.target.value)} placeholder="Try AI, elections, cricket, climate…" className="min-h-12 w-full border border-[#c9c4bb] bg-[#fbfaf7] px-4 text-sm outline-none focus:border-[#a3292e]" /><p className="mt-2 text-[10px] text-[#77736d]">{visibleArticles.length} matching reports in the latest available edition</p></section>}
        {mode === "newspaper" && <section className="mb-5 flex flex-wrap items-center gap-3 rounded-xl border border-[#dedbd4] bg-white px-3 py-3 shadow-sm sm:px-4">
          <div className="mr-auto min-w-0"><p className="text-[9px] font-bold uppercase tracking-[.16em] text-[#a3292e]">Newspaper editions</p><p className="mt-0.5 text-xs text-[#77736d]">Select a publisher</p></div>
          <label className="sr-only" htmlFor="newspaper-publisher">Choose publication</label>
          <select id="newspaper-publisher" value={selectedPublisher} onChange={event => setSelectedPublisher(event.target.value)} className="min-h-10 min-w-[170px] max-w-full rounded-lg border border-[#d8d4cc] bg-[#fbfaf7] px-3 text-sm font-semibold text-[#292724]">
            {NEWSPAPER_PUBLISHERS.map(publisher => <option key={publisher.id} value={publisher.id}>{publisher.name} · {publisher.language}</option>)}
          </select>
          <Link href={`/newspaper-edition?publisher=${selectedPublisher}`} className="inline-flex min-h-10 items-center justify-center rounded-lg bg-[#a3292e] px-4 text-xs font-bold text-white transition hover:bg-[#842126]">Open edition ↗</Link>
        </section>}

        {openedStory && <div role="status" aria-live="polite" className="mb-6 flex flex-col gap-2 border-l-4 border-[#a3292e] bg-[#f7e9e8] px-4 py-3 sm:flex-row sm:items-center sm:justify-between"><div><p className="text-[9px] font-bold uppercase tracking-[.16em] text-[#a3292e]">{t("You selected this report")}</p><p className="mt-1 text-sm font-semibold text-[#171717]">{openedStory}</p><p className="mt-1 text-xs text-[#625f59]">{t("The original publisher is opening in a new tab.")}</p></div><button type="button" onClick={() => setOpenedStory("")} className="self-start text-xs font-semibold text-[#a3292e] underline underline-offset-2">{t("Dismiss")}</button></div>}



        {error && lead && <p role="status" className="mb-5 border border-[#dedbd4] bg-[#eeece6] px-4 py-3 text-xs text-[#625f59]">{t(error)}</p>}
        {loading ? <section aria-label="Loading news stories" aria-live="polite" className="space-y-6">
          <div className="h-3 w-40 animate-pulse rounded bg-[#dedbd4]" />
          <div className="grid gap-5 lg:grid-cols-[1.5fr_1fr]">
            <div className="space-y-4">
              <div className="aspect-[16/9] animate-pulse rounded-lg bg-[#e6e2da]" />
              <div className="h-4 w-2/3 animate-pulse rounded bg-[#e6e2da]" />
              <div className="h-8 w-full animate-pulse rounded bg-[#e6e2da]" />
              <div className="h-8 w-4/5 animate-pulse rounded bg-[#e6e2da]" />
            </div>
            <div className="space-y-4 border-t-4 border-[#a3292e] bg-[#eeece6] p-5">
              <div className="h-6 w-36 animate-pulse rounded bg-[#dcd8d0]" />
              {Array.from({length:4},(_,index)=><div key={index} className="space-y-2 border-b border-[#d5d1c9] py-3"><div className="h-3 w-24 animate-pulse rounded bg-[#dcd8d0]" /><div className="h-5 w-full animate-pulse rounded bg-[#dcd8d0]" /><div className="h-5 w-4/5 animate-pulse rounded bg-[#dcd8d0]" /></div>)}
            </div>
          </div>
          <p className="text-center text-xs text-[#77736d]">{t("Loading the news desk…")}</p>
        </section> :
          error && !lead ? <div role="alert" className="border border-[#d8b8b8] bg-[#f7e9e8] p-5 text-sm text-[#842126]">{t(error)}</div> :
          !lead ? <div className="border-y border-[#d8d4cc] py-16 text-center"><p className="font-serif text-3xl">{category ? `${t("No")} ${pageTitle} ${t("stories found yet.")}` : t("No edition available yet.")}</p><p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-[#77736d]">{category ? t("The current news feed has no headlines classified in this section yet. Try Top Stories for all available reports.") : `${t("No reports are available in this language")}${mode === "newspaper" ? ` ${editionDate} के लिए` : ""}। ${t("Try another date or language.")}`}</p><Link href="/language-region" className="mt-6 inline-flex border-b border-[#a3292e] pb-1 text-sm font-semibold text-[#a3292e]">{t("Review language & region")} ↗</Link></div> :
          mode === "trending" ? (
            <div className="space-y-10">
              <section className="space-y-7 border-b border-[#d8d4cc] pb-8">
                <article className="min-w-0 w-full">
                  <a href={lead.canonical_url} target="_blank" rel="noopener noreferrer" onClick={() => { setOpenedStory(`${publisherName(lead)} — ${lead.title}`); void recordReading(lead); }} className="group block min-w-0">
                    <NewsImage article={lead} className="aspect-[16/9] max-h-[560px]" />
                    <p className="mt-4 text-[10px] font-bold uppercase tracking-[.16em] text-[#a3292e]">{lead.category || "Top Story"} · {publisherName(lead)}</p>
                    <h2 className="mt-2 w-full break-words font-serif text-3xl leading-tight tracking-[-.025em] group-hover:text-[#8f252a] sm:text-4xl [overflow-wrap:anywhere]">{lead.title}</h2>
                    <p className="mt-3 text-xs text-[#77736d]">{formatDate(lead.published_at, language)} · <span className="font-semibold text-[#a3292e] underline underline-offset-2">{t("Read original report")} ↗</span></p>
                    {lead.aiSummary && <div className="mt-4 rounded-lg border-l-[3px] border-[#a3292e] bg-[#eeece6] px-4 py-3"><p className="text-[9px] font-bold uppercase tracking-[.16em] text-[#a3292e]">WorldBrief AI brief · Source-linked</p><p className="mt-1 text-sm leading-6 text-[#4e4a44]">{lead.aiSummary}</p></div>}
                  </a>
                </article>
                {sideStories.length > 0 && <aside className="w-full border-t-4 border-[#a3292e] bg-[#eeece6] px-4 py-4 sm:px-5">
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2"><h2 className="font-serif text-2xl">{t("Latest updates")}</h2><span className="text-[9px] font-bold uppercase tracking-[.15em] text-[#a3292e]">{t("Live desk")}</span></div>
                  <div className="grid gap-x-6 sm:grid-cols-2">
                    {sideStories.map((article, index) => <a key={article.id} href={article.canonical_url} target="_blank" rel="noopener noreferrer" onClick={() => { setOpenedStory(`${publisherName(article)} — ${article.title}`); void recordReading(article); }} className="grid min-w-0 grid-cols-[28px_minmax(0,1fr)] gap-3 border-b border-[#d5d1c9] py-3 last:border-0"><span className="font-serif text-sm text-[#a3292e]">{String(index + 1).padStart(2, "0")}</span><span className="min-w-0"><span className="block text-[9px] font-bold uppercase tracking-[.13em] text-[#77736d]">{article.category} · {publisherName(article)}</span><span className="mt-1 block break-words font-serif text-lg leading-snug hover:text-[#a3292e] [overflow-wrap:anywhere]">{article.title}</span><span className="mt-1 block text-[10px] text-[#8a857d]">{formatDate(article.published_at, language)}</span></span></a>)}
                  </div>
                </aside>}
              </section>

              <section>
                <div className="mb-5 flex items-end justify-between border-b-2 border-[#171717] pb-2"><h2 className="font-serif text-3xl">{t("More stories")}</h2><span className="text-[10px] uppercase tracking-[.14em] text-[#77736d]">{visibleArticles.length} reports</span></div>
                <div className="grid gap-x-6 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
                  {moreStories.map(article => <article key={article.id} className="min-w-0">
                    <a href={article.canonical_url} target="_blank" rel="noreferrer" onClick={() => setOpenedStory(`${publisherName(article)} — ${article.title}`)} className="group block">
                      <NewsImage article={article} className="aspect-[16/9]" />
                      <p className="mt-3 text-[9px] font-bold uppercase tracking-[.14em] text-[#a3292e]">{article.category} · {publisherName(article)}</p>
                      <h3 className="mt-2 break-words font-serif text-2xl leading-tight group-hover:text-[#8f252a] [overflow-wrap:anywhere]">{article.title}</h3>
                      <p className="mt-2 text-[10px] text-[#88837b]">{formatDate(article.published_at, language)}</p>
                    </a>
                  </article>)}
                </div>
              </section>
            </div>
          ) : (
            <div className="space-y-8">
              <section className="overflow-hidden rounded-2xl border border-[#dedbd4] bg-white shadow-[0_18px_55px_rgba(30,27,22,.06)]">
                <div className="border-b border-[#e8e5df] bg-[#fbfaf7] px-5 py-5 sm:px-8">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#a3292e] text-lg font-black tracking-tight text-white">W</span>
                      <div><p className="text-[10px] font-bold uppercase tracking-[.24em] text-[#a3292e]">The WorldBrief</p><p className="text-[10px] uppercase tracking-[.16em] text-[#77736d]">Independent daily briefing</p></div>
                    </div>
                    <div className="text-right"><p className="text-xs font-semibold text-[#292724]">{new Intl.DateTimeFormat(language, { dateStyle: "full" }).format(new Date(`${editionDate || selectedDate}T12:00:00`))}</p><p className="mt-1 text-[9px] font-bold uppercase tracking-[.16em] text-[#88837b]">{t("Digital edition")} · {language.toUpperCase()} · {visibleArticles.length} {t("stories")}</p></div>
                  </div>
                  <div className="mt-5 border-y-[3px] border-[#222] py-3 text-center">
                    <p className="font-serif text-4xl font-black tracking-[-.06em] text-[#171717] sm:text-6xl">WorldBrief</p>
                    <p className="mt-1 text-[9px] font-semibold uppercase tracking-[.28em] text-[#77736d]">THE WORLD IS MOVING. STAY INFORMED.</p>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[9px] font-bold uppercase tracking-[.14em] text-[#77736d]"><span>{t("Your daily global newspaper")}</span><span>{t("Edition date")}: {editionDate || selectedDate}</span><span>{t("Updated")}: {lastUpdated ? formatDate(lastUpdated, language) : t("Checking")}</span></div>
                </div>

                <div className="px-5 py-6 sm:px-8 sm:py-8">
                  <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
                    <div><p className="text-[10px] font-bold uppercase tracking-[.2em] text-[#a3292e]">{t("Front page")} / 01</p><h2 className="mt-1 font-serif text-2xl font-bold tracking-tight text-[#171717]">{t("Today’s briefing")}</h2></div>
                    <span className="rounded-full bg-[#f3f1ec] px-3 py-1.5 text-[9px] font-bold uppercase tracking-[.13em] text-[#6d6860]">{t("WorldBrief edition")}</span>
                  </div>
                  <div className="grid gap-7 lg:grid-cols-[minmax(0,1.55fr)_minmax(260px,.85fr)]">
                    <article className="min-w-0">
                      <a href={lead.canonical_url} target="_blank" rel="noopener noreferrer" onClick={() => setOpenedStory(`${publisherName(lead)} — ${lead.title}`)} className="group block">
                        <div className="overflow-hidden rounded-xl bg-[#eeece6]"><NewsImage article={lead} className="aspect-[16/9] transition duration-500 group-hover:scale-[1.02]" /></div>
                        <p className="mt-5 text-[10px] font-bold uppercase tracking-[.16em] text-[#a3292e]">{lead.category || t("Top story")} <span className="px-1 text-[#b9b4ab]">/</span> {publisherName(lead)}</p>
                        <h3 className="mt-2 break-words font-serif text-3xl font-bold leading-[1.08] tracking-[-.035em] text-[#171717] group-hover:text-[#8f252a] sm:text-5xl [overflow-wrap:anywhere]">{lead.title}</h3>
                        <p className="mt-3 text-xs leading-6 text-[#77736d]">{formatDate(lead.published_at, language)} · <span className="font-semibold text-[#a3292e]">{t("Read original report")} ↗</span></p>
                      </a>
                    </article>
                    <aside className="border-t border-[#e5e1d9] pt-5 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
                      <div className="mb-4 flex items-center justify-between"><h3 className="font-serif text-2xl font-bold">{t("Latest headlines")}</h3><span className="text-[9px] font-bold uppercase tracking-[.15em] text-[#a3292e]">02—06</span></div>
                      <div className="divide-y divide-[#e9e6e0]">
                        {sideStories.map((article,index)=><a key={article.id} href={article.canonical_url} target="_blank" rel="noopener noreferrer" onClick={() => setOpenedStory(`${publisherName(article)} — ${article.title}`)} className="group block py-4 first:pt-0">
                          <p className="text-[9px] font-bold uppercase tracking-[.14em] text-[#a3292e]">{String(index+2).padStart(2,"0")} · {article.category || t("News")} · {publisherName(article)}</p>
                          <h4 className="mt-2 font-serif text-xl font-semibold leading-snug text-[#24221f] group-hover:text-[#a3292e]">{article.title}</h4>
                          <p className="mt-2 text-[10px] text-[#8a857d]">{formatDate(article.published_at,language)}</p>
                        </a>)}
                      </div>
                    </aside>
                  </div>
                </div>
              </section>

              {Object.entries(grouped).map(([sectionName, rows],sectionIndex) => <section key={sectionName} id={`edition-${sectionName.toLowerCase().replace(/[^a-z0-9]+/g,"-")}`} className="scroll-mt-24">
                <div className="mb-5 flex flex-wrap items-end justify-between gap-3 border-b-2 border-[#24221f] pb-3">
                  <div><p className="text-[9px] font-bold uppercase tracking-[.2em] text-[#a3292e]">{t("Inside this edition")} · {(sectionIndex+2).toString().padStart(2,"0")}</p><h2 className="mt-1 font-serif text-3xl font-bold tracking-tight text-[#171717]">{t(sectionName)}</h2></div>
                  <span className="text-[10px] font-semibold uppercase tracking-[.12em] text-[#88837b]">{rows.length} {t("reports")}</span>
                </div>
                <div className="grid gap-x-6 gap-y-7 sm:grid-cols-2 lg:grid-cols-3">
                  {rows.map((article,index)=><article key={article.id} className={`min-w-0 ${index===0 ? "sm:col-span-2 lg:col-span-1" : ""}`}>
                    <a href={article.canonical_url} target="_blank" rel="noopener noreferrer" onClick={() => setOpenedStory(`${publisherName(article)} — ${article.title}`)} className="group block">
                      <div className="mb-3 overflow-hidden rounded-lg bg-[#eeece6]"><NewsImage article={article} className="aspect-[16/9] transition duration-500 group-hover:scale-[1.03]" /></div>
                      <p className="text-[9px] font-bold uppercase tracking-[.13em] text-[#a3292e]">{publisherName(article)} · {formatDate(article.published_at,language)}</p>
                      <h3 className="mt-2 break-words font-serif text-xl font-semibold leading-snug text-[#24221f] group-hover:text-[#a3292e] sm:text-2xl [overflow-wrap:anywhere]">{article.title}</h3>
                      <span className="mt-3 inline-block text-[10px] font-bold text-[#a3292e]">{t("Read at source")} ↗</span>
                    </a>
                  </article>)}
                </div>
              </section>)}

              <section className="rounded-xl border border-[#dedbd4] bg-[#fbfaf7] p-5 sm:p-7">
                <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-[9px] font-bold uppercase tracking-[.2em] text-[#a3292e]">WorldBrief archive</p><h2 className="mt-1 font-serif text-2xl font-bold">{t("Your edition, your date")}</h2></div><span className="text-[10px] text-[#77736d]">{t("Archive coverage depends on available reports")}</span></div>
                <p className="mt-2 max-w-2xl text-xs leading-5 text-[#77736d]">{t("Every headline opens the original publisher. WorldBrief presents an independent reading layout and does not reproduce complete publisher e-papers.")}</p>
                <div className="mt-4 flex flex-wrap gap-2">{NEWSPAPER_PUBLISHERS.map(publisher=><Link key={publisher.id} href={`/newspaper-edition?publisher=${publisher.id}`} className="rounded-lg border border-[#dedbd4] bg-white px-3 py-2 text-xs font-semibold text-[#4d4943] transition hover:border-[#a3292e] hover:text-[#a3292e]">{publisher.name} <span className="text-[#a3292e]">↗</span></Link>)}</div>
                <Link href="/newspaper-edition" className="mt-4 inline-flex text-xs font-bold text-[#a3292e] underline underline-offset-4">{t("Browse publisher editions")} ↗</Link>
              </section>
            </div>
          )}
      </div>

      {showFutureFeatures && <section id="experiences" className="border-t border-[#d8d4cc] bg-[#eeece6]">
        <div className="mx-auto max-w-7xl px-5 py-12 sm:px-8 sm:py-14">
          <p className="text-[10px] font-bold uppercase tracking-[.2em] text-[#a3292e]">{t("Beyond the news desk")}</p>
          <h2 className="mt-2 font-serif text-3xl tracking-tight sm:text-4xl">{t("More ways to understand the world.")}</h2>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-[#77736d]">{t("These are planned WorldBrief experiences. They will appear here as each one becomes ready; they are not presented as live features yet.")}</p>
          <div className="mt-7 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {[
              { name: "BriefCast", description: "Daily audio briefings · one presenter or a two-host format", href: "/briefcast" },
              { name: "Student Hub", description: "Campus Brief, scholarships, education and student news", href: "/student-hub" },
              { name: "ExamPrep", description: "Country-specific exams, verified PYQs and current-affairs practice", href: "/examprep" },
              { name: "StoryLens", description: "Background, evidence, timelines and multiple perspectives", href: "/storylens" },
              { name: "News Quiz", description: "Current-affairs questions with explanations and sources", href: "/daily-quiz" },
              { name: "Your WorldBrief", description: "Personalised country, language and topic-based editions", href: "/for-you" },
            ].map(({ name, description, href }) => (
              <Link
                key={name}
                href={href}
                onClick={async (event) => {
                  event.preventDefault();
                  try {
                    const { data: { session } } = await getSupabaseBrowserClient().auth.getSession();
                    const destination = session ? href : `/login?next=${encodeURIComponent(href)}`;
                    window.location.assign(destination);
                  } catch {
                    window.location.assign(`/login?next=${encodeURIComponent(href)}`);
                  }
                }}
                className="group block border border-[#d8d4cc] bg-[#f7f5f0] p-5 transition duration-200 hover:-translate-y-1 hover:border-[#a3292e] hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#a3292e] focus-visible:ring-offset-2"
                aria-label={`${name}: open planned WorldBrief experience`}
              >
                <div className="flex items-start justify-between gap-3">
                  <h3 className="font-serif text-2xl">{t(name)}</h3>
                  <span aria-hidden="true" className="text-lg text-[#a3292e] transition-transform group-hover:translate-x-1 group-hover:-translate-y-1">↗</span>
                </div>
                <p className="mt-2 text-sm leading-6 text-[#77736d]">{t(description)}</p>
                <div className="mt-5 flex items-center justify-between gap-2 border-t border-[#d8d4cc] pt-3">
                  <span className="text-[9px] font-bold uppercase tracking-[.15em] text-[#a3292e]">{t("Planned experience")}</span>
                  <span className="text-xs font-bold text-[#5f5a53] group-hover:text-[#a3292e]">Explore page →</span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>}
      <div ref={loadMoreSentinel} className="h-2 w-full" aria-hidden="true" />
      {loadingMore && <p role="status" aria-live="polite" className="my-8 flex items-center justify-center gap-3 text-xs font-semibold tracking-wide text-[#77736d]"><span className="h-4 w-4 animate-spin rounded-full border-2 border-[#d8d4cc] border-t-[#a3292e]" />Loading the news desk…</p>}
      {!hasMore && articles.length > 0 && <p className="my-8 text-center text-[11px] uppercase tracking-[.16em] text-[#8a857d]">You’re all caught up with the available reports.</p>}
      <footer className="border-t border-[#d8d4cc] px-5 py-7 text-center text-xs text-[#77736d]"><p>{t("The world is moving. Stay informed.")}</p><p className="mt-2">Headline metadata via <a href="https://www.gdeltproject.org/" target="_blank" rel="noreferrer" className="underline underline-offset-2">GDELT Project</a>. Original reporting and media remain with their respective publishers.</p></footer>
    </main>
  );
}
