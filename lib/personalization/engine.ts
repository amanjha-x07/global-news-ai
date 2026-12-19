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
  "government & public policy": { terms: ["government", "policy", "minister", "parliament", "public policy", "cabinet"] },
  "world news": { terms: ["international", "global", "world", "diplomacy", "united nations"] },
  "international relations": { terms: ["international", "diplomacy", "bilateral", "summit", "foreign affairs", "united nations"] },
  "local & community news": { terms: ["local", "city", "district", "municipal", "community", "regional"] },
  "regional news": { terms: ["regional", "state", "district", "province", "local"] },
  "breaking news": { terms: ["breaking", "developing", "urgent"] },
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
    } else if (interest.length >= 3 && phrasePresent(searchable, interest)) {
      score += phrasePresent(title, interest) ? 8 : 3;
    }
    best = Math.max(best, score);
  }
  return best;
}

export function personalizeStories<T extends PersonalizableStory>(stories: T[], interests: string[]): T[] {
  const selected = [...new Set(interests.map(value => value.trim()).filter(Boolean))].slice(0, 80);
  if (!selected.length) return [];
  return stories
    .map((story, index) => ({ story, index, relevance: scoreStory(story, selected) }))
    .filter(item => item.relevance > 0)
    .sort((a, b) => {
      if (b.relevance !== a.relevance) return b.relevance - a.relevance;
      const aTime = a.story.publishedAt ? Date.parse(a.story.publishedAt) : 0;
      const bTime = b.story.publishedAt ? Date.parse(b.story.publishedAt) : 0;
      return (Number.isFinite(bTime) ? bTime : 0) - (Number.isFinite(aTime) ? aTime : 0) || a.index - b.index;
    })
    .map(item => item.story);
}
