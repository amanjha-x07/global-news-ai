const CORE_CAPABILITIES = [
  ["Cross-source story matching","Identify related coverage from multiple publishers and group reports about the same development."],
  ["Factual claim extraction","Separate checkable factual claims from opinion, commentary and headline framing."],
  ["Claim-to-evidence matching","Map each claim to the supplied original sources and primary documents where available."],
  ["Conflict and uncertainty analysis","Highlight disagreement, missing context and insufficient evidence without forcing a true/false verdict."],
  ["Explainable bilingual briefs","Produce clear Hindi and English explanations with source references and limitations."],
  ["Evaluation benchmark","Measure claim extraction, evidence matching, conflict detection, citation coverage, freshness and bilingual quality."]
] as const;

const DOMAIN_METHODS: Record<string, string[]> = {
  india: ["Official policy and government documents","State-wise impact and public-service claims"],
  world: ["Country and institution source comparison","International context and timeline"],
  "city-news": ["Municipal notices and local authority records","Local service and community impact"],
  business: ["Company filings and official economic data","Market claims separated from commentary"],
  technology: ["Technical documentation and research papers","Product, AI and cybersecurity claim checks"],
  science: ["Original papers and institutional releases","Methods, sample limits and research caveats"],
  sports: ["Official competition records and statistics","Match facts separated from opinion"],
  education: ["Official admission, exam and scholarship notices","Eligibility, dates and policy source checks"],
  entertainment: ["Original interviews and publisher attribution","Reported facts separated from reviews and opinion"],
  live: ["Timestamped updates and original publisher links","Changes, corrections and unresolved details"],
  search: ["Search by topic, claim, source and date","Trace results back to original material"],
  "for-you": ["Personalised topic relevance","Source-backed explainers across selected interests"],
  "my-region": ["Country, state, district and city sources","Local impact with regional context"],
  storylens: ["Background, claims, timeline and open questions","Source-by-source explanation"],
  "evidence-desk": ["Claim-to-source evidence register","Primary documents and conflicting evidence"],
  "multiple-perspectives": ["Stakeholder viewpoints","Shared facts, disagreements and evidence quality"],
  "fact-check": ["Claim review and evidence mapping","Transparent uncertainty and correction history"],
  timeline: ["Chronological source updates","Publisher corrections distinguished from new developments"],
  briefcast: ["Evidence-led audio script","Transcript, source notes and uncertainty cues"],
  "student-hub": ["Education and opportunity source checks","Current-affairs explainers for learners"],
  "campus-brief": ["Official campus and public notices","Scholarship and exam notification provenance"],
  examprep: ["Official syllabus and question provenance","Current-affairs source-linked explanations"],
  "daily-quiz": ["Source-backed answer explanations","Question quality and factual review"],
  "newspaper-edition": ["Publisher attribution and original article links","Compare coverage without reproducing protected e-papers"],
  newspaper: ["Date-stamped archived reports","Publisher and archive provenance"],
  media: ["Publisher, creator and media attribution","Rights and original-source context"],
  magazines: ["Long-form source references","Evidence notes and editorial context"],
  saved: ["Revisit source-backed stories","Preserve original publisher references"],
  history: ["Return to previously read source material","Track story updates where available"],
  notifications: ["Evidence-aware topic alerts","Link alerts to original sources"],
};

export default function IntelligenceEnginePanel({ section }: { section: string }) {
  const methods = DOMAIN_METHODS[section] || ["Source provenance and dated references","Evidence-led explanations with explicit limitations"];
  return (
    <section className="my-8 border-y-2 border-[#171717] bg-[#eeece6] px-5 py-7 sm:px-7">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-3xl">
          <p className="text-[10px] font-bold uppercase tracking-[.22em] text-[#a3292e]">WorldBrief · Core AI Innovation</p>
          <h2 className="mt-2 font-serif text-3xl tracking-tight sm:text-4xl">Evidence Intelligence Engine</h2>
          <p className="mt-3 text-sm leading-6 text-[#625f59]">The same core intelligence layer supports every WorldBrief desk. Each section uses its own relevant source types and analysis rules; it is not a generic news feed.</p>
        </div>
        <span className="border border-[#c9c4bb] bg-white px-3 py-2 text-[9px] font-bold uppercase tracking-[.14em] text-[#625f59]">Shared AI layer</span>
      </div>
      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {CORE_CAPABILITIES.map(([title, description]) => <article key={title} className="border border-[#d8d4cc] bg-white p-4">
          <h3 className="font-serif text-lg">{title}</h3><p className="mt-2 text-xs leading-5 text-[#77736d]">{description}</p>
        </article>)}
      </div>
      <div className="mt-5 border-l-2 border-[#a3292e] bg-white/70 p-4">
        <p className="text-[9px] font-bold uppercase tracking-[.16em] text-[#a3292e]">Section-specific intelligence · {section.replace(/-/g," ")}</p>
        <ul className="mt-2 grid gap-2 sm:grid-cols-2">{methods.map(method => <li key={method} className="text-xs leading-5 text-[#625f59]">• {method}</li>)}</ul>
      </div>
      <p className="mt-4 text-[10px] leading-5 text-[#77736d]">Evidence labels are limited to supplied material. Headlines alone cannot prove a claim. When sources are missing or inconclusive, the engine must say “insufficient evidence” rather than invent a verdict.</p>
    </section>
  );
}
