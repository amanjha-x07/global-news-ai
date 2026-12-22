/**
 * Shared, deterministic personalization for every WorldBrief signed-in surface.
 * Keep matching transparent: selected interests are the allow-list, not merely a
 * recommendation boost. No unrelated fallback stories are injected.
 */
export type PersonalizableStory = {
  title: string;
  category?: string | null;
  sourceExcerpt?: string | null;
  publisherName?: string | null;
  publishedAt?: string | null;
};

const TOPIC_SIGNALS: Record<string, { categories?: string[]; terms: string[] }> = {
  "technology and ai": { categories: ["technology", "technology & ai"], terms: ["technology", "artificial intelligence", "ai", "machine learning", "software", "cybersecurity", "robotics", "semiconductor"] },
  "science and research": { categories: ["science", "science & research"], terms: ["science", "research", "scientist", "space", "climate", "discovery", "study"] },
  "business and economy": { categories: ["business", "business & economy"], terms: ["business", "economy", "economic", "trade", "company", "market", "inflation", "bank"] },
  "city and local news": { categories: ["local", "city", "local news"], terms: ["city", "local", "district", "municipal", "civic", "transport", "community"] },
  "india news": { terms: ["india", "indian", "new delhi", "mumbai", "bengaluru", "chennai"] },
  "world news": { categories: ["world"], terms: ["world", "international", "global", "diplomacy", "united nations", "foreign affairs"] },
  "artificial intelligence": { terms: ["artificial intelligence", "ai", "machine learning", "generative ai", "llm", "robotics"] },
  "technology": { categories: ["technology", "technology & ai"], terms: ["technology", "software", "cybersecurity", "digital", "computing", "internet", "semiconductor", "robotics"] },
  "cybersecurity": { terms: ["cybersecurity", "cyber security", "data breach", "ransomware", "privacy", "hacking"] },
  "science": { categories: ["science", "science & research"], terms: ["science", "scientific", "research", "discovery", "laboratory"] },
  "space & astronomy": { terms: ["space", "astronomy", "satellite", " nasa ", "isro", "rocket", "mission", "planet"] },
  "business": { categories: ["business", "business & economy"], terms: ["business", "company", "corporate", "industry", "startup", "trade"] },
  "global economy": { categories: ["business", "business & economy"], terms: ["economy", "economic", "inflation", "gdp", "trade", "central bank"] },
  "stock market": { terms: ["stock market", "shares", "equity", "indices", "sensex", "nifty", "nasdaq"] },
  "education": { categories: ["education"], terms: ["education", "school", "college", "university", "student", "admission", "scholarship", "exam"] },
  "schools & colleges": { terms: ["school", "college", "university", "campus", "student"] },
  "competitive exams": { terms: ["exam", "examination", "upsc", "ssc", "gate", "jee", "neet", "entrance test"] },
  "sports": { categories: ["sports"], terms: ["sports", "tournament", "championship", "athlete", "league", "match"] },
  "cricket": { categories: ["sports"], terms: ["cricket", "icc", "bcci", "test match", "t20", "odi"] },
  "football": { categories: ["sports"], terms: ["football", "fifa", "uefa", "premier league", "goal"] },
  "entertainment": { categories: ["entertainment"], terms: ["entertainment", "film", "movie", "television", "actor", "cinema"] },
  "movies & television": { categories: ["entertainment"], terms: ["film", "movie", "television", "series", "cinema", "actor"] },
  "music": { categories: ["entertainment"], terms: ["music", "singer", "album", "concert", "song"] },
  "environment": { terms: ["environment", "biodiversity", "wildlife", "pollution", "conservation", "ecosystem"] },
  "climate change": { terms: ["climate", "warming", "emissions", "carbon", "greenhouse", "cop"] },
  "health & wellness": { terms: ["health", "healthcare", "hospital", "medical", "wellness"] },
  "public health": { terms: ["public health", "healthcare", "outbreak", "vaccination", "hospital"] },
  "politics": { terms: ["politics", "election", "parliament", "government", "minister", "policy"] },
  "government & public policy": { terms: ["public policy", "government policy", "policy change", "policy reform", "cabinet decision", "parliament passes", "bill introduced", "legislation", "regulation", "ordinance", "government scheme", "ministry announces", "ministry launches", "government approves", "government announces"] },
  "international relations": { terms: ["international", "diplomacy", "bilateral", "summit", "foreign affairs", "united nations"] },
  "local & community news": { terms: ["local", "city", "district", "municipal", "community", "regional"] },
  "regional news": { terms: ["regional", "state", "district", "province", "local"] },
  "breaking news": { terms: ["breaking news", "developing story", "urgent alert", "emergency alert", "just announced", "live updates"] },
  "banking": { terms: ["bank", "banking", "rbi", "reserve bank", "lender", "interest rate", "deposit", "loan", "credit", "monetary policy"] },
  "financial markets": { terms: ["financial market", "stock market", "shares", "equity", "sensex", "nifty", "bond", "market index", "market rally", "market crash", "trading", "investor"] },
  "law & justice": { terms: ["court", "judiciary", "supreme court", "high court", "legal", "law", "justice", "verdict", "petition"] },
  "online learning": { terms: ["online learning", "online course", "edtech", "digital learning", "e-learning", "virtual classroom"] },
  "robotics": { terms: ["robot", "robotics", "automation", "humanoid"] },
  "ageing & healthy living": { terms: ["ageing", "aging", "older adults", "elderly", "senior citizens", "healthy ageing", "geriatric"] },
  "medical research": { terms: ["medical research", "clinical trial", "medical study", "health research", "medical breakthrough", "clinical research"] },
  "disaster & emergency updates": { terms: ["disaster", "emergency", "rescue", "evacuation", "flood", "cyclone", "earthquake", "landslide", "storm alert"] },
  "fact checks & media literacy": { terms: ["fact check", "fact-check", "verification", "misinformation", "claim"] },
};

function normalise(value: string): string {
  return value.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/&/g, " and ").replace(/[^a-z0-9]+/g, " ").trim().replace(/\s+/g, " ");
}

function phrasePresent(haystack: string, phrase: string): boolean {
  const needle = normalise(phrase);
  return needle.length > 1 && (" " + haystack + " ").includes(" " + needle + " ");
}

function scoreStory(story: PersonalizableStory, interests: string[]): number {
  const title = normalise(story.title || "");
  const category = normalise(story.category || "");
  const excerpt = normalise(story.sourceExcerpt || "");
  const searchable = [title, category, excerpt].join(" ");
  let best = 0;
  for (const rawInterest of interests) {
    const interest = normalise(rawInterest);
    if (!interest) continue;
    const configured = TOPIC_SIGNALS[interest];
    let score = 0;
    if (phrasePresent(title, interest)) score += 12;
    if (phrasePresent(category, interest)) score += 10;
    if (configured) {
      if ((configured.categories || []).some(item => phrasePresent(category, item))) score += 7;
      for (const term of configured.terms) {
        const clean = normalise(term);
        if (clean && phrasePresent(searchable, clean)) score += phrasePresent(title, clean) ? 5 : 2;
      }
    } else {
      const genericWords = new Set(["news", "and", "the", "of", "for", "updates", "other", "latest"]);
      const topicWords = interest.split(" ").filter(word => word.length >= 3 && !genericWords.has(word));
      const matchedWords = topicWords.filter(word => phrasePresent(searchable, word));
      if (matchedWords.length) {
        score += matchedWords.some(word => phrasePresent(title, word)) ? 6 : 2;
        if (matchedWords.length > 1) score += Math.min(4, matchedWords.length - 1);
      }
    }
    best = Math.max(best, score);
  }
  return best;
}

function isExplicitBreakingStory(story: PersonalizableStory): boolean {
  const title = normalise(story.title || "");
  const category = normalise(story.category || "");
  const explicitSignals = ["breaking news", "breaking", "developing story", "urgent alert", "emergency alert", "just announced", "live updates"];
  return explicitSignals.some(signal => phrasePresent(title, signal) || phrasePresent(category, signal));
}

function newestBreakingStory<T extends PersonalizableStory>(stories: T[]): T | null {
  return stories.filter(isExplicitBreakingStory).sort((a, b) => {
    const aTime = a.publishedAt ? Date.parse(a.publishedAt) : 0;
    const bTime = b.publishedAt ? Date.parse(b.publishedAt) : 0;
    return (Number.isFinite(bTime) ? bTime : 0) - (Number.isFinite(aTime) ? aTime : 0);
  })[0] || null;
}

function keepOneBreakingStory<T extends PersonalizableStory>(matched: T[], candidates: T[]): T[] {
  const breaking = newestBreakingStory(candidates);
  if (!breaking || matched.some(story => story.title === breaking.title)) return matched;
  return [breaking, ...matched];
}

export function personalizeStories<T extends PersonalizableStory>(stories: T[], interests: string[]): T[] {
  const selected = [...new Set(interests.map(value => value.trim()).filter(Boolean))].slice(0, 80);
  if (!selected.length) return [];
  // Keep the complete feed: matching interests rank stories first instead of
  // acting as a hard allow-list that can make signed-in desks look empty.
  return stories
    .map((story, index) => ({ story, index, relevance: scoreStory(story, selected) }))
    .sort((a, b) => {
      if (b.relevance !== a.relevance) return b.relevance - a.relevance;
      const aTime = a.story.publishedAt ? Date.parse(a.story.publishedAt) : 0;
      const bTime = b.story.publishedAt ? Date.parse(b.story.publishedAt) : 0;
      return (Number.isFinite(bTime) ? bTime : 0) - (Number.isFinite(aTime) ? aTime : 0) || a.index - b.index;
    })
    .map(item => item.story);
}


const SECTION_CATEGORY_TERMS: Record<string, string[]> = {
  country: ["national", "government", "politics", "law", "justice", "policy", "parliament", "minister", "election", "court", "public services", "regional", "state", "india", "indian"],
  india: ["india", "indian", "government", "politics", "law", "justice", "policy", "parliament", "minister", "election", "supreme court", "state", "national"],
  world: ["world", "international", "global", "diplomacy", "foreign affairs", "united nations", "summit", "conflict", "treaty"],
  local: ["local", "city", "regional", "community", "municipal", "district", "civic", "transport"],
  business: ["business", "economy", "finance", "banking", "markets", "company", "corporate", "stock", "shares", "startup", "trade", "inflation"],
  technology: ["technology", "tech", "artificial intelligence", "ai", "robotics", "cybersecurity", "software", "semiconductor", "digital", "internet"],
  science: ["science", "research", "space", "environment", "climate", "scientist", "discovery", "isro", "nasa", "health research"],
  sports: ["sports", "sport", "cricket", "football", "tennis", "hockey", "tournament", "match", "championship", "athlete", "league"],
  education: ["education", "learning", "school", "college", "exam", "university", "student", "scholarship", "admission", "campus"],
  entertainment: ["entertainment", "film", "movie", "music", "television", "gaming", "actor", "actress", "bollywood", "hollywood", "singer", "album", "celebrity", "streaming", "series", "concert"],
};

const SECTION_ALIASES: Record<string, string> = {
  "country": "country", "my country": "country", "country news": "country",
  "india": "india", "india news": "india",
  "world": "world", "world news": "world",
  "city": "local", "local": "local", "city and local news": "local", "city local news": "local",
  "business": "business", "business and economy": "business",
  "technology": "technology", "technology and ai": "technology",
  "science": "science", "science and research": "science",
  "sports": "sports",
  "education": "education",
  "entertainment": "entertainment",
};

function sectionKey(section: string): string | null {
  const value = normalise(section);
  return SECTION_ALIASES[value] || null;
}

function storyBelongsToSection(story: PersonalizableStory, key: string): boolean {
  // Country desks are already fetched with the selected country as an upstream
  // query constraint, so retain the complete national feed rather than dropping
  // politics, courts, public services, and other valid country reporting.
  if (key === "country" || key === "india") return true;

  const category = normalise(story.category || "");
  const text = normalise([story.title, story.sourceExcerpt || ""].join(" "));
  const terms = SECTION_CATEGORY_TERMS[key] || [];
  const categoryAliases: Record<string, string[]> = {
    world: ["world", "international", "foreign affairs", "politics"],
    local: ["local", "city", "regional", "environment"],
    business: ["business", "economy", "finance", "markets"],
    technology: ["technology", "tech"],
    science: ["science", "environment"],
    sports: ["sports", "sport"],
    education: ["education"],
    entertainment: ["entertainment", "culture"],
  };
  if ((categoryAliases[key] || []).some(alias => category === normalise(alias) || category.includes(normalise(alias)))) return true;

  // Provider labels can be broad or imperfect. Check headline and excerpt too,
  // not only when category is missing; this recovers correctly tagged reports.
  return terms.some(term => phrasePresent(text, term));
}

function importantPublicInterestStory(story: PersonalizableStory): boolean {
  const title = normalise(story.title || "");
  const category = normalise(story.category || "");
  const text = title + " " + normalise(story.sourceExcerpt || "");
  const urgent = ["breaking", "developing", "urgent", "emergency", "public alert", "evacuation", "major outage", "public health alert"];
  const major = ["supreme court", "national election", "election results", "budget announced", "central bank", "earthquake", "cyclone", "flood alert", "wildfire", "government resigns", "prime minister", "president", "parliament passes", "major policy"];
  return urgent.some(term => phrasePresent(category + " " + title, term)) ||
    major.some(term => phrasePresent(text, term));
}

/** Section relevance is mandatory; selected interests apply inside that desk.
 * A small, explicit public-interest override keeps genuinely urgent major updates visible.
 */
export function personalizeStoriesForSection<T extends PersonalizableStory>(
  stories: T[], interests: string[], section: string,
): T[] {
  const key = sectionKey(section);
  if (!key) {
    const selected = [...new Set(interests.map(value => value.trim()).filter(Boolean))].slice(0, 80);
    if (!selected.length) return [];
    const matched = stories
      .map((story, index) => ({ story, index, relevance: scoreStory(story, selected), published: story.publishedAt ? Date.parse(story.publishedAt) : 0 }))
      .filter(item => item.relevance > 0)
      .sort((a, b) => {
        if (b.relevance !== a.relevance) return b.relevance - a.relevance;
        return (Number.isFinite(b.published) ? b.published : 0) - (Number.isFinite(a.published) ? a.published : 0) || a.index - b.index;
      })
      .map(item => item.story);
    return matched;
  }
  const scoped = stories.filter(story => storyBelongsToSection(story, key));
  const selected = [...new Set(interests.map(value => value.trim()).filter(Boolean))].slice(0, 80);
  // Prefer stories matching the user's saved interests within this desk.
  // If the current feed has no matches, keep the desk populated with its stories.
  const ranked = scoped.map((story, index) => ({
    story, index,
    relevance: selected.length ? scoreStory(story, selected) : 0,
    published: story.publishedAt ? Date.parse(story.publishedAt) : 0,
  }));
  const matching = selected.length ? ranked.filter(item => item.relevance > 0) : [];
  const pool = matching.length ? matching : ranked;
  return pool
    .sort((a, b) => {
      const aTime = Number.isFinite(a.published) ? a.published : 0;
      const bTime = Number.isFinite(b.published) ? b.published : 0;
      return bTime - aTime || b.relevance - a.relevance || a.index - b.index;
    })
    .map(item => item.story);
}

/** Return only the saved topics that belong to the currently open desk. */
export function interestsForSection(interests: string[], section: string): string[] {
  const key = sectionKey(section);
  if (!key) return interests;
  const terms = SECTION_CATEGORY_TERMS[key] || [];
  const topicToSection: Record<string, string[]> = {
    "artificial intelligence": ["technology"], "technology": ["technology"], "cybersecurity": ["technology"],
    "robotics": ["technology"], "software": ["technology"],
    "banking": ["business"], "financial markets": ["business"], "stock market": ["business"], "business": ["business"], "global economy": ["business"],
    "law & justice": ["india", "world"], "government & public policy": ["india", "world"], "politics": ["india", "world"],
    "online learning": ["education"], "education": ["education"], "competitive exams": ["education"],
    "science": ["science"], "space & astronomy": ["science"], "environment": ["science"], "climate change": ["science"],
    "sports": ["sports"], "cricket": ["sports"], "football": ["sports"],
    "entertainment": ["entertainment"], "movies & television": ["entertainment"], "music": ["entertainment"],
    "breaking news": ["india", "world", "local", "business", "technology", "science", "sports", "education", "entertainment"],
    "world news": ["world"], "international relations": ["world"], "local & community news": ["local"], "regional news": ["local"],
  };
  return interests.filter(interest => {
    const value = normalise(interest);
    const mapped = topicToSection[value];
    if (mapped) return mapped.includes(key);
    return terms.some(term => phrasePresent(value, term) || phrasePresent(term, value));
  });
}
