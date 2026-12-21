import Link from "next/link";
import DailyQuiz from "@/components/daily-quiz";
import IndiaRegionSelector from "@/components/india-region-selector";
import NewspaperEdition from "@/components/newspaper-edition";
import SiteHeader from "@/components/site-header";
import NewsSection from "@/components/news-section";
import LiveUpdatesDesk from "@/components/live-updates-desk";
import IntelligenceEnginePanel from "@/components/intelligence-engine-panel";
import PersonalizedStoriesPanel from "@/components/personalized-stories-panel";
import FeatureWorkspace from "@/components/feature-workspace";
import StudentWorkspaces from "@/components/student-workspaces";
import { SITE_SECTIONS, type SiteSection } from "@/lib/site-sections";

function FeatureCard({ title, description }: { title: string; description: string }) {
  return <div className="border border-[#d8d4cc] bg-white p-5"><span className="text-xs font-bold uppercase tracking-[.16em] text-[#a3292e]">WorldBrief</span><h3 className="mt-3 font-serif text-xl">{title}</h3><p className="mt-2 text-sm leading-6 text-[#77736d]">{description}</p></div>;
}

const NEWS_DESKS: Record<string, string> = {
  india: "India", world: "World", "city-news": "Local", business: "Business", technology: "Technology",
  science: "Science", sports: "Sports", education: "Education", entertainment: "Entertainment",
};

export default function FeaturePage({ section }: { section: SiteSection }) {
  if (section.slug === "live") return <LiveUpdatesDesk />;
  if (section.slug === "search") return <NewsSection mode="trending" searchEnabled />;
  if (NEWS_DESKS[section.slug]) return <NewsSection mode="trending" category={NEWS_DESKS[section.slug]} />;
  if (section.slug === "daily-quiz") return <><SiteHeader /><DailyQuiz /></>;
  if (section.slug === "newspaper-edition") return <NewspaperEdition />;
  if (section.slug === "newspaper") return <NewsSection mode="newspaper" />;
  const workingFeatureSlugs = ["briefcast","storylens","evidence-desk","multiple-perspectives","timeline","campus-brief","student-hub","examprep","fact-check"];
  if (workingFeatureSlugs.includes(section.slug)) return <><SiteHeader /><main className="min-h-screen bg-[#f7f5f0] text-[#171717]"><div className="mx-auto max-w-7xl px-5 py-8 sm:px-8 sm:py-12"><Link href="/" className="text-sm font-semibold text-[#a3292e]">← WorldBrief home</Link><header className="mt-7 border-b-2 border-[#171717] pb-7"><p className="text-[10px] font-bold uppercase tracking-[.24em] text-[#a3292e]">{section.eyebrow}</p><h1 className="mt-3 font-serif text-4xl tracking-[-.04em] sm:text-6xl">{section.title}</h1><p className="mt-4 max-w-3xl text-sm leading-7 text-[#625f59] sm:text-base">{section.description}</p></header>{section.slug === "campus-brief" || section.slug === "student-hub" ? <StudentWorkspaces slug={section.slug} title={section.title} /> : <FeatureWorkspace slug={section.slug} title={section.title} />}<footer className="border-t border-[#d8d4cc] py-6 text-xs text-[#77736d]">WorldBrief · The world is moving. Stay informed.</footer></div></main></>;
  const related = SITE_SECTIONS.filter(item => item.slug !== section.slug).slice(0, 6);
  return <main className="min-h-screen bg-[#f7f5f0] text-[#171717]">
    <SiteHeader />
    <div className="mx-auto max-w-7xl px-5 py-8 sm:px-8 sm:py-12">
      <Link href="/" className="text-sm font-semibold text-[#a3292e]">← WorldBrief home</Link>
      <header className="mt-7 border-b-2 border-[#171717] pb-7">
        <p className="text-[10px] font-bold uppercase tracking-[.24em] text-[#a3292e]">{section.eyebrow}</p>
        <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-3xl"><h1 className="font-serif text-4xl tracking-[-.04em] sm:text-6xl">{section.title}</h1><p className="mt-4 max-w-2xl text-sm leading-7 text-[#625f59] sm:text-base">{section.description}</p></div>
          <span className="border border-[#c9c4bb] bg-[#eeece6] px-3 py-2 text-[10px] font-bold uppercase tracking-[.12em] text-[#625f59]">{section.status === "foundation" ? "Foundation available" : "Planned module"}</span>
        </div>
      </header>
      <IntelligenceEnginePanel section={section.slug} />
      <PersonalizedStoriesPanel section={section.title} />
      {section.slug === "india" ? <IndiaRegionSelector /> : null}
      <section className="py-8">
        <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-[10px] font-bold uppercase tracking-[.2em] text-[#a3292e]">What belongs here</p><h2 className="mt-2 font-serif text-3xl">Your {section.title} desk</h2></div><p className="max-w-md text-xs leading-5 text-[#77736d]">This is the product structure. Live stories and connected tools will appear only after their data and services are integrated.</p></div>
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{section.features.map((feature,i)=><FeatureCard key={feature} title={feature} description={descriptions[i % descriptions.length]} />)}</div>
      </section>
      <section className="border-y border-[#d8d4cc] py-7"><p className="text-[10px] font-bold uppercase tracking-[.2em] text-[#a3292e]">Implementation checklist</p><h2 className="mt-2 font-serif text-2xl">What comes next</h2><ul className="mt-4 grid gap-3 sm:grid-cols-2">{section.nextSteps.map(step=><li key={step} className="flex gap-3 border border-[#d8d4cc] bg-[#eeece6] p-4 text-sm leading-6"><span className="font-bold text-[#a3292e]">→</span>{step}</li>)}</ul></section>
      <section className="py-8"><div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-[10px] font-bold uppercase tracking-[.2em] text-[#a3292e]">Explore more</p><h2 className="mt-2 font-serif text-2xl">Across WorldBrief</h2></div><Link href="/trending" className="text-sm font-semibold text-[#a3292e] underline underline-offset-4">Open current news desk ↗</Link></div><div className="mt-4 flex flex-wrap gap-2">{related.map(item=><Link key={item.slug} href={`/${item.slug}`} className="border border-[#c9c4bb] px-3 py-2 text-xs hover:border-[#a3292e] hover:text-[#a3292e]">{item.title} ↗</Link>)}</div></section>
      <footer className="border-t border-[#d8d4cc] py-6 text-xs text-[#77736d]">WorldBrief · The world is moving. Stay informed. · <Link href="/about" className="underline">About</Link></footer>
    </div>
  </main>;
}

const descriptions = [
  "A clear, organised space with source attribution, dates and useful context.",
  "Reader-friendly coverage with original publisher links and transparent limitations.",
  "Designed to connect reporting, background and practical understanding without hiding uncertainty."
];
