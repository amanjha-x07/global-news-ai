const topics = ["All","Technology","Business","Politics","Science","Sports","Education","World Affairs"];
const demoStories = [
  { category: "TECHNOLOGY", title: "Technology coverage will be tailored to the topics you follow", detail: "Choose your interests to build a focused reading feed.", time: "Product preview", tone: "blue" },
  { category: "BUSINESS", title: "Understand business stories with clear context", detail: "Explore market, company and economy reporting from attributed publishers.", time: "Product preview", tone: "gold" },
  { category: "WORLD", title: "Follow important developments across countries", detail: "Switch between your home country and global coverage.", time: "Product preview", tone: "green" }
];

export default function Home() {
  return (
    <main className="min-h-screen">
      <div className="bg-slate-950 text-slate-100">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-3 text-xs">
          <span className="tracking-[.18em] text-slate-300">WORLD NEWS • CLEAR CONTEXT</span>
          <span className="text-slate-400">A global view, shaped around you</span>
        </div>
      </div>
      <header className="sticky top-0 z-10 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4">
          <a href="#" className="text-xl font-black tracking-tight">WorldBrief<span className="text-blue-600">.</span></a>
          <nav className="hidden items-center gap-7 text-sm font-medium text-slate-600 md:flex">
            <a href="#country">My Country</a><a href="#global">Global</a><a href="#sections">Sections</a><a href="#about">About</a>
          </nav>
          <a href="#get-started" className="rounded-full bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800">Get started</a>
        </div>
      </header>

      <section className="bg-white">
        <div className="mx-auto grid max-w-7xl gap-10 px-5 py-16 md:grid-cols-[1.15fr_.85fr] md:items-center md:py-24">
          <div>
            <p className="mb-5 inline-flex rounded-full border border-blue-100 bg-blue-50 px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-blue-700">Your world. Your perspective.</p>
            <h1 className="max-w-3xl text-5xl font-black leading-[1.06] tracking-tight text-slate-950 md:text-7xl">The world is moving. <span className="text-blue-700">Stay informed.</span></h1>
            <p className="mt-6 max-w-xl text-lg leading-8 text-slate-600">A smarter way to explore news by country, topic and language—with clear summaries and transparent source links.</p>
            <div className="mt-8 flex flex-wrap gap-3"><a href="#get-started" className="rounded-full bg-blue-700 px-6 py-3 font-semibold text-white shadow-lg shadow-blue-700/20">Explore the platform</a><a href="#about" className="rounded-full border border-slate-300 px-6 py-3 font-semibold text-slate-700">How it works</a></div>
            <p className="mt-5 text-xs text-slate-400">Early product preview · News feeds and account features are not connected yet.</p>
          </div>
          <div className="rounded-[2rem] bg-slate-950 p-6 text-white shadow-2xl shadow-slate-900/15 md:p-8">
            <div className="flex items-center justify-between"><span className="text-xs font-bold tracking-[.2em] text-blue-300">YOUR NEWS SPACE</span><span className="rounded-full bg-white/10 px-3 py-1 text-xs text-slate-300">Preview</span></div>
            <div className="mt-8 grid grid-cols-2 gap-3">
              <div className="rounded-2xl border border-white/10 bg-white/5 p-5"><div className="text-2xl">🇮🇳</div><p className="mt-4 font-bold">My Country</p><p className="mt-1 text-xs leading-5 text-slate-400">News from your selected country</p></div>
              <div className="rounded-2xl border border-white/10 bg-white/5 p-5"><div className="text-2xl">🌍</div><p className="mt-4 font-bold">Global News</p><p className="mt-1 text-xs leading-5 text-slate-400">Stories from around the world</p></div>
            </div>
            <div className="mt-3 rounded-2xl bg-blue-600 p-5"><p className="text-xs font-bold tracking-widest text-blue-100">BUILT AROUND YOUR INTERESTS</p><p className="mt-2 text-xl font-bold">Technology · Business · Science · More</p></div>
          </div>
        </div>
      </section>

      <section id="global" className="mx-auto max-w-7xl px-5 py-16">
        <div className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-bold tracking-[.2em] text-blue-700">DISCOVER</p><h2 className="mt-2 text-3xl font-black tracking-tight">A clearer view of what matters</h2></div><span className="text-sm text-slate-500">Illustrative cards — not live reports</span></div>
        <div className="mt-7 flex flex-wrap gap-2">{topics.map((topic, i) => <span key={topic} className={`rounded-full px-4 py-2 text-sm font-semibold ${i === 0 ? "bg-slate-950 text-white" : "border border-slate-200 bg-white text-slate-600"}`}>{topic}</span>)}</div>
        <div className="mt-8 grid gap-5 md:grid-cols-3">{demoStories.map((story) => <article key={story.category} className="overflow-hidden rounded-3xl border border-slate-200 bg-white">
          <div className={`flex h-36 items-end p-5 ${story.tone === "blue" ? "bg-gradient-to-br from-blue-950 to-blue-500" : story.tone === "gold" ? "bg-gradient-to-br from-amber-950 to-amber-500" : "bg-gradient-to-br from-emerald-950 to-emerald-500"}`}><span className="rounded-full bg-black/20 px-3 py-1 text-xs font-bold tracking-wider text-white">{story.category}</span></div>
          <div className="p-6"><p className="text-xs font-semibold text-slate-400">{story.time}</p><h3 className="mt-3 text-xl font-bold leading-snug">{story.title}</h3><p className="mt-3 text-sm leading-6 text-slate-600">{story.detail}</p></div>
        </article>)}</div>
      </section>

      <section id="sections" className="bg-white py-16"><div className="mx-auto max-w-7xl px-5"><p className="text-xs font-bold tracking-[.2em] text-blue-700">ONE PLACE, MANY PERSPECTIVES</p><h2 className="mt-2 text-3xl font-black tracking-tight">Explore your interests</h2><div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">{["Technology & AI","Business & Economy","Politics","Stock Market","Science & Research","Sports","Education","Government Jobs","Competitive Exams","Current Affairs","Environment","Entertainment"].map((item) => <div key={item} className="rounded-2xl border border-slate-200 p-4 text-sm font-semibold text-slate-700 transition hover:border-blue-300 hover:bg-blue-50">{item}</div>)}</div></div></section>

      <section id="get-started" className="mx-auto max-w-7xl px-5 py-16"><div className="rounded-[2rem] bg-blue-700 px-7 py-10 text-white md:px-12 md:py-14"><p className="text-xs font-bold tracking-[.2em] text-blue-200">COMING TOGETHER</p><h2 className="mt-3 max-w-2xl text-3xl font-black md:text-4xl">News should be accessible, understandable and transparent.</h2><p className="mt-4 max-w-2xl leading-7 text-blue-100">We are building the foundation first. Secure sign-in, verified publisher feeds and AI-powered language tools will be added and tested before public launch.</p></div></section>
      <footer id="about" className="border-t border-slate-200 bg-white"><div className="mx-auto flex max-w-7xl flex-col gap-2 px-5 py-8 text-sm text-slate-500 md:flex-row md:items-center md:justify-between"><span className="font-bold text-slate-900">WorldBrief.</span><span>Independent project preview · Sources and accuracy come first.</span><span>© 2026 WorldBrief</span></div></footer>
    </main>
  );
}
