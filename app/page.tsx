import NewsSection from "@/components/news-section";

export default function Home() {
  // The homepage is the open newsroom. Account creation is only needed for personalisation.
  return <NewsSection mode="trending" showFutureFeatures />;
}
