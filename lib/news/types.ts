/**
 * Provider-neutral news contract.
 *
 * Keep this model limited to normalized metadata and original-source links.
 * A provider adapter must not add full article text or media unless the
 * applicable provider and publisher rights explicitly permit it.
 */
export type NewsLanguage = string;

export type WorldBriefArticle = {
  id: string;
  title: string;
  url: string;
  imageUrl: string | null;
  publishedAt: string | null;
  languageCode: NewsLanguage;
  publisherName: string;
  publisherUrl: string | null;
  publisherCountryCode: string | null;
  category: string | null;
  sourceExcerpt?: string | null;
};

export type NewsProviderErrorCode =
  | "NEWS_PROVIDER_NOT_CONFIGURED"
  | "NEWS_PROVIDER_RATE_LIMIT"
  | "NEWS_PROVIDER_UPSTREAM_ERROR";

export interface NewsProvider {
  readonly id: string;
  getHeadlines(language: NewsLanguage): Promise<WorldBriefArticle[]>;
}
