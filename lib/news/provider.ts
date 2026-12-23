import { unstable_cache } from "next/cache";
import type { WorldBriefArticle, NewsLanguage } from "./types";

export type { WorldBriefArticle } from "./types";

type GdeltArticle = {
  url?: string;
  title?: string;
  socialimage?: string;
  seendate?: string;
  domain?: string;
  language?: string;
  sourcecountry?: string;
};
type GdeltResponse = { articles?: GdeltArticle[] };

const GDELT_DOC_API = "https://api.gdeltproject.org/api/v2/doc/doc";
const SEARCH_TERMS = "(India OR world OR economy OR business OR politics OR technology OR science OR sports OR climate OR education OR health OR startup)";

const COUNTRY_SEARCH_TERMS: Record<string,string> = {
  AF:"Afghanistan OR Afghan OR Kabul OR Kandahar OR Herat",
  IN:"India OR Indian OR Delhi OR Mumbai OR Bengaluru OR Chennai",
  US:"United States OR US OR American OR Washington OR New York",
  GB:"United Kingdom OR Britain OR British OR UK OR London",
  CA:"Canada OR Canadian OR Ottawa OR Toronto",
  AU:"Australia OR Australian OR Canberra OR Sydney",
  PK:"Pakistan OR Pakistani OR Islamabad OR Karachi",
  BD:"Bangladesh OR Bangladeshi OR Dhaka",
  NP:"Nepal OR Nepali OR Kathmandu",
  LK:"Sri Lanka OR Lankan OR Colombo",
  AE:"United Arab Emirates OR UAE OR Dubai OR Abu Dhabi",
  SA:"Saudi Arabia OR Saudi OR Riyadh",
  QA:"Qatar OR Qatari OR Doha",
  SG:"Singapore OR Singaporean",
  MY:"Malaysia OR Malaysian OR Kuala Lumpur",
  ID:"Indonesia OR Indonesian OR Jakarta",
  JP:"Japan OR Japanese OR Tokyo",
  KR:"South Korea OR Korean OR Seoul",
  CN:"China OR Chinese OR Beijing OR Shanghai",
  HK:"Hong Kong",
  DE:"Germany OR German OR Berlin",
  FR:"France OR French OR Paris",
  IT:"Italy OR Italian OR Rome",
  ES:"Spain OR Spanish OR Madrid",
  NL:"Netherlands OR Dutch OR Amsterdam",
  RU:"Russia OR Russian OR Moscow",
  UA:"Ukraine OR Ukrainian OR Kyiv",
  BR:"Brazil OR Brazilian OR Brasilia",
  MX:"Mexico OR Mexican OR Mexico City",
  ZA:"South Africa OR South African OR Johannesburg",
  NG:"Nigeria OR Nigerian OR Lagos OR Abuja",
  KE:"Kenya OR Kenyan OR Nairobi",
  EG:"Egypt OR Egyptian OR Cairo",
  TR:"Türkiye OR Turkey OR Turkish OR Ankara OR Istanbul",
  IL:"Israel OR Israeli OR Jerusalem OR Tel Aviv",
  NZ:"New Zealand OR Auckland OR Wellington",
  IE:"Ireland OR Irish OR Dublin",
  SE:"Sweden OR Swedish OR Stockholm",
  NO:"Norway OR Norwegian OR Oslo",
  CH:"Switzerland OR Swiss OR Bern OR Zurich",
};

const CATEGORY_TERMS: Record<string, string> = {
  country: "(national OR local OR government OR parliament OR policy OR public services OR regional OR state)",
  india: "(India OR Indian OR New Delhi OR Mumbai OR Bengaluru OR Chennai OR Kolkata)",
  world: "(international OR global OR world OR diplomacy OR foreign affairs OR United Nations)",
  business: "(business OR economy OR markets OR companies OR trade OR inflation OR finance OR startups)",
  technology: "(technology OR artificial intelligence OR software OR cybersecurity OR semiconductor OR digital)",
  science: "(science OR research OR space OR NASA OR ISRO OR climate research OR discovery)",
  sports: "(sports OR cricket OR football OR tennis OR hockey OR Olympics OR tournament)",
  education: "(education OR university OR college OR school OR scholarship OR admissions OR students)",
  student: "(student OR students OR school OR college OR university OR campus OR education OR scholarship OR fellowship OR internship OR placement OR admissions OR entrance exam OR board exam OR exam results OR student loan OR tuition OR hostel OR research OR online learning OR edtech OR hackathon OR olympiad OR study abroad OR youth employment OR skill development)",
  entertainment: "(entertainment OR film OR cinema OR music OR television OR books OR culture)",
  health: "(health OR medicine OR public health OR hospital OR medical research)",
  local: "(city OR local news OR municipal OR district OR state government OR public transport OR civic OR neighbourhood OR mayor OR local council)",
};

function safeHttpUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null;
  } catch {
    return null;
  }
}

function safeNewsImageUrl(value: unknown): string | null {
  const url = safeHttpUrl(value);
  if (!url) return null;
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase().replace(/^www\\./, "");
    // Avoid Google-owned branding and favicon assets being used as story photos.
    if (host === "google.com" || host.endsWith(".google.com") ||
        host === "gstatic.com" || host.endsWith(".gstatic.com") ||
        host === "googleusercontent.com" || host.endsWith(".googleusercontent.com")) return null;
    if (/(?:^|[\\/_-])(logo|favicon|avatar|sprite|placeholder|icon|tracking|pixel)(?:[\\/_-]|\\.)/i.test(parsed.pathname)) return null;
    return url;
  } catch { return null; }
}

function toGdeltDateTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) throw new Error("INVALID_DATE");
  return date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "");
}

function parseGdeltDate(value: string | undefined): string | null {
  if (!value) return null;
  const match = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z?$/.exec(value);
  if (match) {
    const [, year, month, day, hour, minute, second] = match;
    return new Date(Date.UTC(+year, +month - 1, +day, +hour, +minute, +second)).toISOString();
  }
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
}

function normalizeNewsLanguage(value: string | undefined): NewsLanguage | null {
  const normalized = (value || "").trim().toLowerCase();
  if (["hindi", "hin", "hi"].includes(normalized)) return "hi";
  if (["english", "eng", "en"].includes(normalized)) return "en";
  return "en";
}

function classifyArticleCategory(title: string, url: string): string {
  const text = `${title} ${url}`.toLowerCase();
  const rules: Array<[string, RegExp]> = [
    ["Local", /municipal|city council|local government|district|mayor|public transport|civic|neighbourhood|neighborhood|local news|state government/],
    ["Business", /market|stock|sensex|nifty|shares|earnings|company|business|economy|trade|inflation|bank|rupee|budget/],
    ["Technology", /technology|tech|artificial intelligence|\bai\b|software|cyber|semiconductor|smartphone|internet|digital/],
    ["Sports", /cricket|football|tennis|hockey|olympic|sports|match|tournament|player|team/],
    ["Science", /science|research|scientist|space|nasa|isro|discovery|study|experiment/],
    ["Education", /education|school|college|university|exam|student|scholarship|admission/],
    ["Health", /health|medical|hospital|doctor|disease|medicine|who|wellness/],
    ["Environment", /climate|environment|weather|pollution|forest|wildlife|earthquake|flood/],
    ["Entertainment", /film|movie|actor|actress|music|celebrity|television|ott/],
    ["Politics", /election|parliament|minister|government|prime minister|president|political|policy|court|supreme court/],
    ["World", /international|global|world|foreign|united states|china|pakistan|ukraine|russia/],
    ["India", /india|indian|new delhi|mumbai|bengaluru|chennai|kolkata/],
  ];
  return rules.find(([, pattern]) => pattern.test(text))?.[0] ?? "Top Stories";
}

/**
 * Fetch one shared GDELT batch for both supported editions. Previously English
 * and Hindi caused separate upstream calls, which needlessly hit GDELT's
 * public rate limit. The response is filtered into editions after retrieval.
 */
const getCachedGlobalHeadlines = unstable_cache(
  async (startDateTime?: string, endDateTime?: string, sourceCountry?: string, category?: string): Promise<WorldBriefArticle[]> => {
    const params = new URLSearchParams({
      query: sourceCountry
        ? `(${COUNTRY_SEARCH_TERMS[sourceCountry] || sourceCountry}) AND ${CATEGORY_TERMS[category || ""] || "(government OR economy OR business OR technology OR science OR sports OR climate OR education OR health OR court OR policy OR parliament OR market OR company OR research OR university OR national OR local)"}`
        : (CATEGORY_TERMS[category || ""] || SEARCH_TERMS),
      mode: "artlist",
      format: "json",
      maxrecords: "250",
      sort: "datedesc",
    });
    if (startDateTime && endDateTime) {
      params.set("startdatetime", toGdeltDateTime(startDateTime));
      params.set("enddatetime", toGdeltDateTime(endDateTime));
    } else {
      params.set("timespan", "7d");
    }

    const response = await fetch(`${GDELT_DOC_API}?${params.toString()}`, {
      method: "GET",
      headers: { Accept: "application/json", "User-Agent": "WorldBrief/1.0" },
      cache: "no-store",
      signal: AbortSignal.timeout(6500),
    });

    if (!response.ok) {
      if (response.status === 429) throw new Error("NEWS_PROVIDER_RATE_LIMIT");
      throw new Error("NEWS_PROVIDER_UPSTREAM_ERROR");
    }

    const responseText = await response.text();
    let payload: GdeltResponse;
    try {
      payload = JSON.parse(responseText) as GdeltResponse;
    } catch {
      const lower = responseText.toLowerCase();
      if (lower.includes("too many request") || lower.includes("limit") || lower.includes("wait")) {
        throw new Error("NEWS_PROVIDER_RATE_LIMIT");
      }
      throw new Error("NEWS_PROVIDER_INVALID_RESPONSE");
    }

    const articles = (payload.articles ?? [])
      .filter((item) => typeof item.title === "string" && safeHttpUrl(item.url) !== null)
      .map((item): WorldBriefArticle | null => {
        const url = safeHttpUrl(item.url);
        const languageCode = normalizeNewsLanguage(item.language);
        if (!url || !languageCode) return null;
        let host = item.domain?.trim().toLowerCase() || "";
        if (!host) {
          try { host = new URL(url).hostname.toLowerCase(); } catch { host = ""; }
        }
        host = host.replace(/^www\./, "");
        if (!host) return null;
        return {
          id: url,
          title: item.title!.trim(),
          url,
          imageUrl: safeNewsImageUrl(item.socialimage),
          publishedAt: parseGdeltDate(item.seendate),
          languageCode,
          publisherName: host,
          publisherUrl: `https://${host}`,
          publisherCountryCode: normalizeGdeltSourceCountry(item.sourcecountry),
          category: classifyArticleCategory(item.title!, url),
        };
      })
      .filter((item): item is WorldBriefArticle => item !== null && item.title.length > 0);
    // Keep feed delivery independent from slow publisher image servers. The client image proxy
    // extracts original publisher artwork lazily after the headlines are already visible.
    return articles;
  },
  ["worldbrief-gdelt-country-broad-headlines-v8"],
  { revalidate: 60 },
);


const COUNTRY_NAMES: Record<string,string> = {
  AF:"Afghanistan",IN:"India",US:"United States",GB:"United Kingdom",CA:"Canada",AU:"Australia",
  PK:"Pakistan",BD:"Bangladesh",NP:"Nepal",LK:"Sri Lanka",AE:"United Arab Emirates",SA:"Saudi Arabia",
  QA:"Qatar",SG:"Singapore",MY:"Malaysia",ID:"Indonesia",JP:"Japan",KR:"South Korea",CN:"China",HK:"Hong Kong",
  DE:"Germany",FR:"France",IT:"Italy",ES:"Spain",NL:"Netherlands",RU:"Russia",UA:"Ukraine",BR:"Brazil",
  MX:"Mexico",ZA:"South Africa",NG:"Nigeria",KE:"Kenya",EG:"Egypt",TR:"Türkiye",IL:"Israel",
  NZ:"New Zealand",IE:"Ireland",SE:"Sweden",NO:"Norway",CH:"Switzerland"
};
const SOURCE_COUNTRY_ALIASES: Record<string, string> = {
  "UNITED STATES": "US", "UNITED STATES OF AMERICA": "US", "USA": "US",
  "UNITED KINGDOM": "GB", "GREAT BRITAIN": "GB", "BRITAIN": "GB",
  "CANADA": "CA", "INDIA": "IN", "AUSTRALIA": "AU", "NEW ZEALAND": "NZ",
  "GERMANY": "DE", "FRANCE": "FR", "JAPAN": "JP", "CHINA": "CN",
  "SOUTH KOREA": "KR", "PAKISTAN": "PK", "BANGLADESH": "BD",
  "SOUTH AFRICA": "ZA", "NIGERIA": "NG", "BRAZIL": "BR", "MEXICO": "MX",
  "SINGAPORE": "SG", "IRELAND": "IE", "NETHERLANDS": "NL", "SWITZERLAND": "CH",
};
function normalizeGdeltSourceCountry(value?: string): string | null {
  const normalized = (value || "").trim().toUpperCase();
  if (/^[A-Z]{2}$/.test(normalized)) return normalized;
  return SOURCE_COUNTRY_ALIASES[normalized] || null;
}
export function inferPublisherCountryCode(articleUrl: string, publisherName = ""): string | null {
  // Google News RSS may retain a Google redirect URL for items outside the
  // small redirect-resolution batch. In that case the publisher label is the
  // only reliable country hint available, so classify known Indian outlets
  // from the source label as well as from their domains.
  const publisher = publisherName.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const indianPublishers = [
    "the hindu", "deccan herald", "indian express", "the indian express",
    "india today", "ndtv", "hindustan times", "times of india",
    "economic times", "livemint", "business standard", "moneycontrol",
    "news18", "the print", "scroll in", "firstpost", "the wire",
    "newsonair", "press information bureau", "pib", "prasarbharati"
  ];
  if (indianPublishers.some(name => publisher === name || publisher.startsWith(name + " "))) return "IN";
  try {
    const host = new URL(articleUrl).hostname.toLowerCase().replace(/^www\./, "");
    const rules: Array<[RegExp, string]> = [
      [/\.(?:gov|nic)\.in$/, "IN"], [/\.co\.in$/, "IN"],
      [/\.ca$/, "CA"], [/\.co\.uk$|\.uk$/, "GB"], [/\.com\.au$|\.au$/, "AU"],
      [/\.co\.nz$|\.nz$/, "NZ"], [/\.de$/, "DE"], [/\.fr$/, "FR"],
      [/\.jp$/, "JP"], [/\.kr$/, "KR"], [/\.cn$/, "CN"], [/\.pk$/, "PK"],
      [/\.bd$/, "BD"], [/\.sg$/, "SG"], [/\.za$/, "ZA"], [/\.ng$/, "NG"],
      [/\.ie$/, "IE"], [/\.nl$/, "NL"], [/\.ch$/, "CH"],
    ];
    const match = rules.find(([pattern]) => pattern.test(host));
    if (match) return match[1];
    // Known publishers on generic .com domains need an explicit country signal.
    if (/(^|\.)thehindu\.com$|(^|\.)deccanherald\.com$|(^|\.)indianexpress\.com$|(^|\.)indiatoday\.in$|(^|\.)ndtv\.com$|(^|\.)hindustantimes\.com$|(^|\.)timesofindia\.indiatimes\.com$|(^|\.)livemint\.com$|(^|\.)business-standard\.com$|(^|\.)moneycontrol\.com$|(^|\.)news18\.com$|(^|\.)theprint\.in$|(^|\.)scroll\.in$/.test(host)) return "IN";
    if (/(^|\.)newsonair\.gov\.in$|(^|\.)pib\.gov\.in$|(^|\.)prasarbharati\.gov\.in$/.test(host)) return "IN";
    if (/(^|\.)cbc\.ca$|(^|\.)ctvnews\.ca$|(^|\.)globalnews\.ca$/.test(host)) return "CA";
    return null;
  } catch { return null; }
}

function decodeXml(value:string):string {
  return value.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g,"$1").replace(/&amp;/g,"&").replace(/&quot;/g,'"').replace(/&#39;|&apos;/g,"'").replace(/&lt;/g,"<").replace(/&gt;/g,">").trim();
}
function getTag(block:string,tag:string):string {
  const match=block.match(new RegExp("<"+tag+"(?:\\s[^>]*)?>([\\s\\S]*?)</"+tag+">","i"));
  return match ? decodeXml(match[1]) : "";
}
function htmlAttribute(tag:string,name:string):string {
  const match=tag.match(new RegExp("\\b"+name+"\\s*=\\s*(['\"])(.*?)\\1","i"));
  return decodeXml(match?.[2] ?? "");
}
async function getPublisherOgImage(articleUrl:string):Promise<string|null> {
  try {
    const response=await fetch(articleUrl,{
      headers:{Accept:"text/html,application/xhtml+xml","User-Agent":"Mozilla/5.0 (compatible; WorldBrief/1.0)"},
      redirect:"follow",cache:"no-store",signal:AbortSignal.timeout(4500)
    });
    if(!response.ok) return null;
    const html=(await response.text()).slice(0,700000);
    const tags=html.match(/<meta\b[^>]*>/gi)||[];
    const candidates:string[]=[];
    for(const tag of tags) {
      const property=(htmlAttribute(tag,"property")||htmlAttribute(tag,"name")||htmlAttribute(tag,"itemprop")).toLowerCase();
      if(["og:image","og:image:secure_url","twitter:image","twitter:image:src","image"].includes(property)) {
        const value=htmlAttribute(tag,"content");
        if(value) candidates.push(value);
      }
    }
    for(const tag of html.match(/<link\b[^>]*>/gi)||[]) {
      if(htmlAttribute(tag,"rel").toLowerCase().split(/\s+/).includes("image_src")) {
        const value=htmlAttribute(tag,"href");
        if(value) candidates.push(value);
      }
    }
    // Read common Schema.org JSON-LD image fields, including nested ImageObject values.
    const scripts=html.match(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>[\s\S]*?<\/script>/gi)||[];
    const collect=(value:unknown,depth=0):void=>{
      if(depth>7||!value) return;
      if(Array.isArray(value)){for(const item of value) collect(item,depth+1);return;}
      if(typeof value!=="object") return;
      const record=value as Record<string,unknown>;
      for(const key of ["image","thumbnailUrl","primaryImageOfPage","contentUrl"]) {
        const item=record[key];
        if(typeof item==="string") candidates.push(item);
        else if(item&&typeof item==="object") {
          if(Array.isArray(item)) collect(item,depth+1);
          else {
            const nested=item as Record<string,unknown>;
            for(const nestedKey of ["url","contentUrl"]) if(typeof nested[nestedKey]==="string") candidates.push(nested[nestedKey] as string);
            collect(item,depth+1);
          }
        }
      }
      for(const [key,item] of Object.entries(record)) {
        if(key!=="image"&&key!=="thumbnailUrl"&&key!=="primaryImageOfPage"&&key!=="contentUrl"&&item&&typeof item==="object") collect(item,depth+1);
      }
    };
    for(const script of scripts) {
      try { collect(JSON.parse(script.replace(/^<script\b[^>]*>/i,"").replace(/<\/script>$/i,"").trim())); } catch { /* Ignore malformed JSON-LD. */ }
    }
    // Include lazy-loaded lead images and responsive srcsets used by publisher pages.
    for(const tag of html.match(/<img\b[^>]*>/gi)||[]) {
      const value=htmlAttribute(tag,"data-src")||htmlAttribute(tag,"data-original")||
        htmlAttribute(tag,"data-lazy-src")||htmlAttribute(tag,"data-actualsrc")||htmlAttribute(tag,"src");
      if(value) candidates.push(value);
      const srcset=htmlAttribute(tag,"srcset")||htmlAttribute(tag,"data-srcset");
      if(srcset) {
        const largest=srcset.split(",").map(item=>item.trim().split(/\s+/)[0]).filter(Boolean).pop();
        if(largest) candidates.push(largest);
      }
    }
    for(const raw of candidates) {
      if(!raw) continue;
      try {
        const image=new URL(raw.replace(/&amp;/g,"&"),response.url||articleUrl);
        const validImage = safeNewsImageUrl(image.toString());
        if (!validImage) continue;
        return validImage;
      } catch { /* Try the next publisher image candidate. */ }
    }
    return null;
  } catch { return null; }
}
async function resolveGoogleNewsArticleUrl(articleUrl:string,countryCode="IN",language:NewsLanguage="en"):Promise<string|null> {
  try {
    const resolutionSignal = AbortSignal.timeout(3000);
    const parsed=new URL(articleUrl);
    if(parsed.protocol!=="https:" || parsed.hostname!=="news.google.com" || !/^\/rss\/articles\//.test(parsed.pathname)) return articleUrl;
    const id=parsed.pathname.split("/").filter(Boolean).pop();
    if(!id) return null;
    const edition=new URL(articleUrl);
    const country=(countryCode||"IN").toUpperCase();
    const locale=language==="hi"?"hi":"en";
    edition.search=new URLSearchParams({hl:locale==="hi"?"hi-"+country:"en-"+country,gl:country,ceid:country+":"+locale}).toString();
    const pageResponse=await fetch(edition.toString(),{
      headers:{Accept:"text/html","User-Agent":"Mozilla/5.0 (compatible; WorldBrief/1.0)"},
      redirect:"follow",cache:"no-store",signal:resolutionSignal
    });
    if(!pageResponse.ok) return null;
    const pageUrl=new URL(pageResponse.url);
    if(pageUrl.hostname!=="news.google.com" && !pageUrl.hostname.endsWith(".google.com")) {
      return pageUrl.protocol==="https:"||pageUrl.protocol==="http:" ? pageUrl.toString() : null;
    }
    const html=(await pageResponse.text()).slice(0,1200000);
    const signatureTag=(html.match(/<[^>]*\bdata-n-a-id=["'][^"']+["'][^>]*>/g)||[])
      .find(tag=>tag.includes('data-n-a-id="'+id+'"')||tag.includes("data-n-a-id='"+id+"'"));
    if(!signatureTag) return null;
    const timestamp=signatureTag.match(/\bdata-n-a-ts=["'](\d+)["']/i)?.[1];
    const signature=signatureTag.match(/\bdata-n-a-sg=["']([^"']+)["']/i)?.[1];
    if(!timestamp||!signature) return null;
    const gl=country;
    const hl=locale==="hi"?"hi-"+gl:"en-"+gl;
    const ceid=gl+":"+locale;
    const context=[
      [hl,gl,["FINANCE_TOP_INDICES","WEB_TEST_1_0_0"],null,null,1,1,ceid,null,180,null,null,null,null,null,0,null,null,[1608992183,723341000]],
      hl,gl,1,[2,3,4,8],1,0,"655000234",0,0,null,0
    ];
    const args=["garturlreq",context,id,Number(timestamp),signature];
    const rpcResponse=await fetch("https://news.google.com/_/DotsSplashUi/data/batchexecute?rpcids=Fbv4je",{
      method:"POST",
      headers:{"Content-Type":"application/x-www-form-urlencoded;charset=UTF-8",Accept:"*/*","User-Agent":"Mozilla/5.0 (compatible; WorldBrief/1.0)"},
      body:new URLSearchParams({"f.req":JSON.stringify([[["Fbv4je",JSON.stringify(args),null,"generic"]]])}),
      cache:"no-store",signal:resolutionSignal
    });
    if(!rpcResponse.ok) return null;
    const responseText=(await rpcResponse.text()).slice(0,500000);
    for(const line of responseText.split("\n")) {
      if(!line.startsWith("[[")) continue;
      try {
        const rows=JSON.parse(line);
        for(const row of rows) {
          if(row[0]!=="wrb.fr"||row[1]!=="Fbv4je"||typeof row[2]!=="string") continue;
          const result=JSON.parse(row[2]);
          if(result[0]!=="garturlres"||typeof result[1]!=="string") continue;
          const destination=new URL(result[1]);
          if(destination.protocol!=="https:"&&destination.protocol!=="http:") return null;
          if(destination.hostname==="news.google.com"||destination.hostname.endsWith(".google.com")) return null;
          return destination.toString();
        }
      } catch { /* Ignore non-result batchexecute lines. */ }
    }
    return null;
  } catch { return null; }
}
async function resolveTopGoogleNewsArticles(articles:WorldBriefArticle[],countryCode="IN",language:NewsLanguage="en"):Promise<WorldBriefArticle[]> {
  const result=[...articles];
  const indexes=result.map((article,index)=>({article,index})).filter(({article})=>{
    try { return new URL(article.url).hostname==="news.google.com"; } catch { return false; }
  }).slice(0,30);
  // Ten at a time; one 3-second deadline covers the Google page and RPC lookup.
  for(let start=0;start<indexes.length;start+=10) {
    const batch=indexes.slice(start,start+10);
    const settled=await Promise.allSettled(batch.map(async item=>({
      item,resolved:await resolveGoogleNewsArticleUrl(item.article.url,countryCode,language)
    })));
    for(const outcome of settled) {
      if(outcome.status!=="fulfilled"||!outcome.value.resolved) continue;
      const {item,resolved}=outcome.value;
      try {
        const destination=new URL(resolved);
        const host=destination.hostname.replace(/^www\./,"");
        result[item.index]={...item.article,id:resolved,url:resolved,publisherName:host,publisherUrl:destination.origin,publisherCountryCode:inferPublisherCountryCode(resolved) || item.article.publisherCountryCode,imageUrl:safeNewsImageUrl(item.article.imageUrl)};
      } catch { /* Keep the original feed item if the resolved URL is invalid. */ }
    }
  }
  return result;
}
export async function enrichMissingArticleImages(articles:WorldBriefArticle[],limit=10):Promise<WorldBriefArticle[]> {
  const needsImages=articles.filter(article=>!safeNewsImageUrl(article.imageUrl)).slice(0,limit);
  const resolved=await Promise.all(needsImages.map(async article=>({
    url:article.url,imageUrl:await getPublisherOgImage(article.url)
  })));
  const imageByUrl=new Map(resolved.filter(item=>item.imageUrl).map(item=>[item.url,item.imageUrl as string]));
  return articles.map(article=>{
    const validImage=safeNewsImageUrl(article.imageUrl);
    return {...article,imageUrl:validImage||imageByUrl.get(article.url)||null};
  });
}

/** Google News RSS fallback: discovers current publisher reports for the selected country. */
export async function getGoogleNewsHeadlines(countryCode:string,language:NewsLanguage,category?:string,cityName?:string,resolvePublisherLinks=true):Promise<WorldBriefArticle[]> {
  const code=countryCode.toUpperCase();
  const countryName=COUNTRY_NAMES[code] || new Intl.DisplayNames(["en"], { type: "region" }).of(code);
  if(!countryName || countryName === code) return [];
  const locale=language==="hi"?"hi":"en";
  const normalizedCategory=(category||"").trim().toLowerCase();
  const categoryTerms=CATEGORY_TERMS[normalizedCategory];
  const city = (cityName || "").trim().slice(0, 100);
  const categoryQuery = city && normalizedCategory === "local"
    ? `${city} ${countryName} local news municipal civic transport`
    : categoryTerms ? `${countryName} ${categoryTerms.replace(/[()]/g,"")}` : `${countryName} news`;
  // Always search the full country edition alongside the selected desk.
  // Narrow category-only RSS queries were starving sections when publisher
  // labels or headlines did not use the expected keywords.
  const queries = Array.from(new Set([
    categoryQuery,
    `${countryName} news`,
    `${countryName} latest news`,
    `${countryName} top stories`,
    `${countryName} national headlines today`,
    `${countryName} government politics economy news`,
    `${countryName} technology science sports education news`,
    `${countryName} breaking news reports`,
    ...(city && normalizedCategory === "local" ? [`${city} ${countryName} news`, `${city} local headlines today`] : []),
  ]));
  // Search a recent window, then the API applies the user local calendar-day
  // boundary. This preserves same-day reports without relying on one query.
  const timeWindow = " when:7d";
  const responses = await Promise.all(queries.map(async (query) => {
    try {
      const params=new URLSearchParams({q:query+timeWindow,hl:locale,gl:code,ceid:code+":"+locale});
      const response=await fetch("https://news.google.com/rss/search?"+params.toString(),{
        headers:{Accept:"application/rss+xml, application/xml, text/xml","User-Agent":"WorldBrief/1.0"},
        cache:"no-store",signal:AbortSignal.timeout(4500)
      });
      if(!response.ok) return [] as string[];
      const xml=await response.text();
      return xml.match(/<item(?:\s[^>]*)?>[\s\S]*?<\/item>/gi)||[];
    } catch {
      return [] as string[];
    }
  }));
  const editionBlocks = normalizedCategory === "" ? await (async () => {
    try {
      const params = new URLSearchParams({ hl: locale === "hi" ? "hi-" + code : "en-" + code, gl: code, ceid: code + ":" + locale });
      const response = await fetch("https://news.google.com/rss?" + params.toString(), {
        headers: { Accept: "application/rss+xml, application/xml, text/xml", "User-Agent": "WorldBrief/1.0" },
        cache: "no-store",
        signal: AbortSignal.timeout(4500),
      });
      if (!response.ok) return [] as string[];
      const xml = await response.text();
      return xml.match(/<item(?:\s[^>]*)?>[\s\S]*?<\/item>/gi) || [];
    } catch {
      return [] as string[];
    }
  })() : [];
  const blocks=[...editionBlocks,...responses.flat()];
  const uniqueBlocks=Array.from(new Set(blocks));
  const parsedArticles=uniqueBlocks.slice(0,250).flatMap((block): WorldBriefArticle[] => {
    const rawTitle=getTag(block,"title");
    const title=rawTitle.replace(/\s+-\s+[^-]+$/,"").trim();
    const publisher=rawTitle.match(/\s+-\s+([^-]+)$/)?.[1]?.trim()||"Google News publisher index";
    const sourceTag=block.match(/<source\b[^>]*>/i)?.[0]||"";
    const sourceUrl=safeHttpUrl(htmlAttribute(sourceTag,"url"));
    const link=safeHttpUrl(getTag(block,"link"));
    const date=getTag(block,"pubDate");
    const publishedAt=date&&!Number.isNaN(Date.parse(date))?new Date(date).toISOString():null;
    const description=getTag(block,"description");
    const encodedContent=getTag(block,"content:encoded");
    const imageMarkup=[description,encodedContent].filter(Boolean).join(" ");
    const sourceExcerpt=description.replace(/<[^>]*>/g," ").replace(/\s+/g," ").trim().slice(0,700);
    // Publishers place original article photos in different RSS fields.
    // Inspect both description and content:encoded, including lazy-loaded image attributes.
    const srcset = imageMarkup.match(/\b(?:srcset|data-srcset)=["']([^"']+)["']/i)?.[1];
    const srcsetCandidates = srcset
      ? srcset.split(",").map((candidate) => candidate.trim().split(/\s+/)[0]).filter(Boolean).reverse()
      : [];
    const imageCandidates = [
      block.match(/<media:thumbnail\b[^>]*\burl=["']([^"']+)["']/i)?.[1],
      block.match(/<media:content\b[^>]*\burl=["']([^"']+)["']/i)?.[1],
      block.match(/<enclosure\b[^>]*\burl=["']([^"']+)["']/i)?.[1],
      block.match(/<media:group>[\s\S]*?<media:content\b[^>]*\burl=["']([^"']+)["']/i)?.[1],
      imageMarkup.match(/<img\b[^>]*\b(?:src|data-src|data-original|data-lazy-src|data-actualsrc)=["']([^"']+)["']/i)?.[1],
      ...srcsetCandidates,
      block.match(/<image>\s*<url>([\s\S]*?)<\/url>\s*<\/image>/i)?.[1],
    ].filter((value): value is string => Boolean(value));
    const imageUrl = imageCandidates
      .map((value) => safeNewsImageUrl(decodeXml(value.startsWith("//") ? "https:" + value : value)))
      .find((value) => {
        if (!value) return false;
        try {
          const image = new URL(value);
          if (image.protocol !== "https:" && image.protocol !== "http:") return false;
          // Google News RSS often exposes its usable thumbnail through a Google
          // image proxy. Keep those thumbnails instead of discarding them.
          return !/(?:^|[\\/_-])(logo|favicon|avatar|sprite|placeholder|icon)(?:[\\/_-]|\\.)/i.test(image.pathname);
        } catch { return false; }
      }) || null;
    if(!title||!link) return [];
    return [{
      id:link,title,url:link,imageUrl,publishedAt,languageCode:language,
      publisherName:publisher,publisherUrl:sourceUrl,publisherCountryCode:inferPublisherCountryCode(sourceUrl || link, publisher),
      category:classifyArticleCategory(title,link),sourceExcerpt:sourceExcerpt.length>30?sourceExcerpt:null
    }];
  });
  // Resolve the first publisher URLs so image enrichment can read real publisher metadata.
  // Quiz generation only needs verified RSS headlines and their source URLs; skipping
  // publisher-link resolution avoids slow per-article network lookups during paper loading.
  return resolvePublisherLinks ? resolveTopGoogleNewsArticles(parsedArticles,code,language) : parsedArticles;
}

export async function getGlobalHeadlines(language: NewsLanguage, countryCode?: string, category?: string): Promise<WorldBriefArticle[]> {
  const normalizedCountryCode = (countryCode || "").trim().toUpperCase();
  const sourceCountry = /^[A-Z]{2}$/.test(normalizedCountryCode) ? normalizedCountryCode : undefined;
  const normalizedCategory = (category || "").trim().toLowerCase();
  const articles = await getCachedGlobalHeadlines(undefined, undefined, sourceCountry, normalizedCategory);
  return articles.filter((article) => article.languageCode === language);
}

export async function getGlobalHeadlinesForRange(
  language: NewsLanguage,
  startDateTime: string,
  endDateTime: string,
  countryCode?: string,
  category?: string,
): Promise<WorldBriefArticle[]> {
  const normalizedCountryCode = (countryCode || "").trim().toUpperCase();
  const sourceCountry = /^[A-Z]{2}$/.test(normalizedCountryCode) ? normalizedCountryCode : undefined;
  const normalizedCategory = (category || "").trim().toLowerCase();
  const articles = await getCachedGlobalHeadlines(startDateTime, endDateTime, sourceCountry, normalizedCategory);
  return articles.filter((article) => article.languageCode === language);
}
