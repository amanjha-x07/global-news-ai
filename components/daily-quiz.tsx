"use client";

import { useEffect, useMemo, useState } from "react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import IntelligenceEnginePanel from "@/components/intelligence-engine-panel";
import { personalizeStories } from "@/lib/personalization/engine";

type Question = {
  id: number;
  topic: string;
  difficulty: "Easy" | "Medium" | "Hard";
  question: string;
  options: string[];
  answer: number;
  explanation: string;
  sourceUrl?: string;
  sourcePublisher?: string;
  sourceDate?: string;
};

const INDIA_EXAMS = [
  "General Current Affairs",
  "UPSC Civil Services",
  "State PSC",
  "SSC CGL",
  "SSC CHSL",
  "Banking (IBPS / SBI)",
  "Railway (RRB)",
  "CLAT",
  "NDA",
  "CDS",
  "CUET General Test"
];

const COUNTRY_EXAMS: Record<string, string[]> = {
  IN: INDIA_EXAMS,
  PK: ["General Current Affairs", "CSS Current Affairs (MCQ practice)"]
};

function getExamsForCountry(countryCode: string) {
  return COUNTRY_EXAMS[countryCode] || ["General Current Affairs"];
}

const EXAM_STANDARDS: Record<string, string> = {
  "General Current Affairs": "Broad, balanced questions on major national and international developments.",
  "UPSC Civil Services": "Higher-order questions emphasising context, causes, implications, institutions and links across subjects.",
  "State PSC": "State-aware general studies questions alongside national and international developments. State-specific coverage requires a state selection and verified question bank.",
  "SSC CGL": "Mostly direct, concise General Awareness questions with clear factual recall.",
  "SSC CHSL": "Foundation-level, direct General Awareness questions and essential current events.",
  "Banking (IBPS / SBI)": "Economy, banking, finance, policy and important national/international updates.",
  "Railway (RRB)": "Direct factual General Awareness questions across major current events and general knowledge.",
  "CLAT": "Current-affairs and legal-context awareness. This MCQ drill does not reproduce CLAT's passage-based format.",
  "NDA": "General-knowledge and national/international awareness at the GAT practice level.",
  "CDS": "General Knowledge-style questions on major events, institutions, science and society.",
  "CUET General Test": "Direct general-awareness questions on current events and broad knowledge.",
  "CSS Current Affairs (MCQ practice)": "Analytical global-affairs and Pakistan-context standard. The official CSS Current Affairs paper is primarily descriptive; this is only an MCQ supplement."
};

function shuffled<T,>(items: T[]) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

type ExamRule = { questions: number; minutes: number; positive: number; negative: number; note: string };

const EXAM_RULES: Record<string, ExamRule> = {
  "General Current Affairs": { questions: 20, minutes: 20, positive: 1, negative: 0, note: "General practice preset; no negative marking." },
  "UPSC Civil Services": { questions: 25, minutes: 30, positive: 2, negative: 2 / 3, note: "Scaled current-affairs drill based on the UPSC Prelims GS-I penalty pattern." },
  "State PSC": { questions: 25, minutes: 30, positive: 2, negative: 2 / 3, note: "State PSC rules vary; verify your state's latest notification." },
  "SSC CGL": { questions: 25, minutes: 15, positive: 2, negative: 0.5, note: "Tier-I General Awareness-style scoring preset." },
  "SSC CHSL": { questions: 25, minutes: 15, positive: 2, negative: 0.5, note: "Tier-I General Awareness-style scoring preset." },
  "Banking (IBPS / SBI)": { questions: 25, minutes: 20, positive: 1, negative: 0.25, note: "Mains-style General/Economy Awareness practice; prelims generally do not have this section." },
  "Railway (RRB)": { questions: 25, minutes: 20, positive: 1, negative: 1 / 3, note: "Common RRB objective-test penalty preset." },
  "CLAT": { questions: 25, minutes: 25, positive: 1, negative: 0.25, note: "Practice-only MCQs; actual CLAT current affairs is passage-based." },
  "NDA": { questions: 25, minutes: 20, positive: 4, negative: 4 / 3, note: "Scaled GAT current-affairs drill, not the full NDA GAT paper." },
  "CDS": { questions: 25, minutes: 20, positive: 1, negative: 1 / 3, note: "Scaled General Knowledge practice preset." },
  "CUET General Test": { questions: 25, minutes: 20, positive: 5, negative: 1, note: "Common CUET General Test scoring preset; check the current information bulletin." }
};

EXAM_RULES["CSS Current Affairs (MCQ practice)"] = {
  questions: 20,
  minutes: 30,
  positive: 1,
  negative: 0,
  note: "Practice-only MCQ drill. Pakistan CSS Current Affairs is primarily a 100-mark written paper; this quiz does not reproduce the descriptive paper or its full official format."
};

type PaperQuestion = Question & { displayOptions: string[]; correctDisplayIndex: number };

export default function DailyQuiz() {
  const [countryCode, setCountryCode] = useState("IN");
  const [preferredLanguage, setPreferredLanguage] = useState("en");
  const [interests, setInterests] = useState<string[]>([]);
  const [profileLoading, setProfileLoading] = useState(true);
  const exams = useMemo(() => getExamsForCountry(countryCode), [countryCode]);
  const countryName = useMemo(() => {
    try { return new Intl.DisplayNames(["en"], { type: "region" }).of(countryCode) || countryCode; }
    catch { return countryCode; }
  }, [countryCode]);
  const isHindiUi = preferredLanguage === "hi";
  const ui = isHindiUi ? {
    daily: "डेली क्विज़", intro: "परीक्षा के अनुसार करेंट अफेयर्स मॉक पेपर। पूरा पेपर हल करें और अंत में जमा करें।",
    configure: "अपना पेपर तैयार करें", choose: "अपनी परीक्षा चुनें। नियम जानें।", exam: "परीक्षा चुनें",
    topic: "करेंट अफेयर्स विषय", allTopics: "सभी करेंट-अफेयर्स विषय", difficulty: "कठिनाई",
    allLevels: "सभी स्तर", easy: "आसान", medium: "मध्यम", hard: "कठिन",
    count: "इस पेपर में प्रश्न", time: "समय सीमा", correct: "सही", wrong: "गलत", unattempted: "अनुत्तरित",
    loading: "आपके अकाउंट की जानकारी लोड हो रही है…", edition: "देश का संस्करण",
    available: "उपलब्ध प्रश्न", generate: "पूरा पेपर बनाएँ", questionStandard: "प्रश्नों का स्तर",
    change: "देश और भाषा बदलें",
    globalOnly: "इस देश के लिए स्थानीय करेंट-अफेयर्स प्रश्न बैंक अभी उपलब्ध नहीं है। फिलहाल वैश्विक करेंट अफेयर्स उपलब्ध हैं।",
    languageLimit: "प्रश्न और व्याख्याएँ आपकी चुनी हुई भाषा में तैयार किए जाते हैं। कुछ स्क्रीन नियंत्रण अभी अंग्रेज़ी में रह सकते हैं।",
  } : {
    daily: "Daily Quiz", intro: "Exam-wise current-affairs mock papers. Attempt the complete paper, then submit once for evaluation.",
    configure: "Configure your exam paper", choose: "Choose your exam. Know the rules.", exam: "Select exam",
    topic: "Current-affairs topic", allTopics: "All current-affairs topics", difficulty: "Difficulty",
    allLevels: "All levels", easy: "Easy", medium: "Medium", hard: "Hard",
    count: "Questions in this paper", time: "Time limit", correct: "Correct", wrong: "Wrong", unattempted: "Unattempted",
    loading: "Loading your account preferences…", edition: "Country edition",
    available: "matching questions available", generate: "Generate full paper", questionStandard: "Question standard",
    change: "Change country & language",
    globalOnly: "A verified local current-affairs question bank is not connected for this country yet. Global current affairs is available for now.",
    languageLimit: "Questions and explanations are generated in your selected language. Some interface controls may remain in English.",
  };
  const [exam, setExam] = useState("General Current Affairs");
  const [topic, setTopic] = useState("All current-affairs topics");
  const [difficulty, setDifficulty] = useState("All levels");
  const [count, setCount] = useState(100);
  const [questions, setQuestions] = useState<PaperQuestion[]>([]);
  const [generatedBank, setGeneratedBank] = useState<Question[]>([]);
  const [generationStatus, setGenerationStatus] = useState("Loading country current affairs…");
  const [isGenerating, setIsGenerating] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [submitted, setSubmitted] = useState(false);
  const [started, setStarted] = useState(false);
  const [timeLeft, setTimeLeft] = useState(0);

  useEffect(() => {
    let active = true;
    setIsGenerating(true);
    setGenerationStatus("Generating questions from this country’s latest news…");
    (async () => {
      try {
        const supabase = getSupabaseBrowserClient();
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) { if (active) setGenerationStatus("Please sign in to load your country’s current-affairs quiz."); return; }
        const { data, error } = await supabase.from("profiles").select("country_code,preferred_language,interests").eq("id", user.id).maybeSingle();
        if (error) throw error;
        if (active && data) {
          const nextCountry = String(data.country_code || "IN").toUpperCase();
          const nextLanguage = String(data.preferred_language || "en").toLowerCase();
          setCountryCode(nextCountry);
          setPreferredLanguage(nextLanguage);
          setInterests(Array.isArray(data.interests) ? data.interests.filter((value: unknown): value is string => typeof value === "string" && value.trim().length > 0) : []);
          setProfileLoading(false);
          const nextExams = getExamsForCountry(nextCountry);
          setExam(current => nextExams.includes(current) ? current : nextExams[0]);
          const { data: sessionData } = await supabase.auth.getSession();
          const accessToken = sessionData.session?.access_token;
          if (!accessToken) throw new Error("Your sign-in session could not be verified.");
          const response = await fetch("/api/quiz", { headers: { Authorization: `Bearer ${accessToken}` }, cache: "no-store", signal: AbortSignal.timeout(55000) });
          const payload = await response.json();
          if (!response.ok) throw new Error(payload.error || "Country quiz generation is temporarily unavailable.");
          if (active) { setGeneratedBank(Array.isArray(payload.questions) ? payload.questions : []); setGenerationStatus(""); }
        }
      } catch (error) {
        console.error("Could not load country quiz questions", error);
        if (active) setGenerationStatus(error instanceof Error ? error.message : "Country quiz generation is temporarily unavailable.");
      } finally {
        if (active) { setProfileLoading(false); setIsGenerating(false); }
      }
    })();
    return () => { active = false; };
  }, [reloadKey]);

  // Only use questions generated from the signed-in user's current country news.
  // Do not mix a stale, fixed India question bank into other country editions.
  const countryFilteredBank = useMemo(() => generatedBank, [generatedBank]);
  const interestFilteredBank = useMemo(() => personalizeStories(
    countryFilteredBank.map(q => ({ ...q, title: q.question, category: q.topic, sourceExcerpt: q.explanation })),
    interests,
  ), [countryFilteredBank, interests]);
  const topicOptions = useMemo(() => Array.from(new Set(interestFilteredBank.map(q => q.topic))).sort(), [interestFilteredBank]);
  const available = useMemo(() => interestFilteredBank.filter(q =>
    (topic === "All current-affairs topics" || q.topic === topic) &&
    (difficulty === "All levels" || q.difficulty === difficulty)
  ), [interestFilteredBank, topic, difficulty]);
  const difficultyCounts = useMemo(() => ({
    easy: available.filter(q => q.difficulty === "Easy").length,
    medium: available.filter(q => q.difficulty === "Medium").length,
    hard: available.filter(q => q.difficulty === "Hard").length,
  }), [available]);

  useEffect(() => {
    if (topic !== "All current-affairs topics" && !topicOptions.includes(topic)) {
      setTopic("All current-affairs topics");
      setCount(100);
    }
  }, [topic, topicOptions]);
  const rule = EXAM_RULES[exam] || EXAM_RULES["General Current Affairs"];
  const examStandard = EXAM_STANDARDS[exam] || EXAM_STANDARDS["General Current Affairs"];
  const maxQuestions = topic === "All current-affairs topics" ? (difficulty === "All levels" ? 100 : 50) : 25;
  const attempted = Object.keys(answers).length;
  const correct = questions.filter(q => answers[q.id] !== undefined && answers[q.id] === q.correctDisplayIndex).length;
  const wrong = attempted - correct;
  const unattempted = questions.length - attempted;
  const score = correct * rule.positive - wrong * rule.negative;
  const maxScore = questions.length * rule.positive;

  useEffect(() => {
    if (!started || submitted) return;
    if (timeLeft <= 0) { setSubmitted(true); return; }
    const timer = setInterval(() => setTimeLeft(value => value - 1), 1000);
    return () => clearInterval(timer);
  }, [started, submitted, timeLeft]);

  function startQuiz() {
    // When "All levels" is selected, rotate through Easy, Medium and Hard
    // so a paper is not accidentally dominated by one difficulty.
    const selectedPool = difficulty === "All levels"
      ? (() => {
          const groups = {
            Easy: shuffled(available.filter(q => q.difficulty === "Easy")),
            Medium: shuffled(available.filter(q => q.difficulty === "Medium")),
            Hard: shuffled(available.filter(q => q.difficulty === "Hard")),
          };
          const balanced: Question[] = [];
          while (balanced.length < Math.min(count, available.length)) {
            let added = false;
            for (const level of ["Easy", "Medium", "Hard"] as const) {
              const next = groups[level].shift();
              if (next) { balanced.push(next); added = true; }
            }
            if (!added) break;
          }
          return balanced;
        })()
      : shuffled(available);
    const paper = selectedPool.slice(0, Math.min(count, available.length)).map(q => {
      const reordered = shuffled(q.options.map((option, index) => ({ option, index })));
      return {
        ...q,
        displayOptions: reordered.map(item => item.option),
        correctDisplayIndex: reordered.findIndex(item => item.index === q.answer)
      };
    });
    setQuestions(paper);
    setAnswers({});
    setSubmitted(false);
    setTimeLeft(rule.minutes * 60);
    setStarted(true);
  }

  return (
    <main className="min-h-screen bg-[#f7f5f0] text-[#171717]">
      <div className="mx-auto max-w-5xl px-5 py-9 sm:px-8 sm:py-12">
        <header className="border-b-2 border-[#171717] pb-6">
          <p className="text-[10px] font-bold uppercase tracking-[.22em] text-[#a3292e]">WorldBrief · Learn with the news</p>
          <h1 className="mt-3 font-serif text-5xl tracking-[-.05em] sm:text-6xl">{ui.daily}</h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-[#77736d]">{ui.intro}</p>
        </header>
        {!started ? (
          <>
            <section className="mt-7 border border-[#d8d4cc] bg-white p-5 sm:p-7">
              <p className="text-[10px] font-bold uppercase tracking-[.18em] text-[#a3292e]">{ui.configure}</p>
              <h2 className="mt-2 font-serif text-2xl sm:text-3xl">{ui.choose}</h2>
              <div className="mt-6 grid gap-4 sm:grid-cols-2">
                <label className="grid gap-2 text-xs font-bold uppercase tracking-wide text-[#625f59]">{ui.exam}
                  <select value={exam} onChange={e => setExam(e.target.value)} disabled={profileLoading} className="h-12 border border-[#c9c4bb] bg-[#faf9f6] px-3 text-sm font-normal normal-case tracking-normal text-[#171717] disabled:opacity-60">
                    {exams.map(item => <option key={item}>{item}</option>)}
                  </select>
                  <span className="text-[11px] font-normal normal-case tracking-normal text-[#77736d]">{profileLoading ? ui.loading : `${ui.edition}: ${countryName}`}</span>
                </label>
                <label className="grid gap-2 text-xs font-bold uppercase tracking-wide text-[#625f59]">{ui.topic}
                  <select value={topic} onChange={e => { const nextTopic = e.target.value; setTopic(nextTopic); setCount(nextTopic === "All current-affairs topics" ? (difficulty === "All levels" ? 100 : 50) : 25); }} className="h-12 border border-[#c9c4bb] bg-[#faf9f6] px-3 text-sm font-normal normal-case tracking-normal text-[#171717]">
                    <option value="All current-affairs topics">{ui.allTopics}</option>
                    {topicOptions.map(item => <option key={item}>{item}</option>)}
                  </select>
                </label>
                <label className="grid gap-2 text-xs font-bold uppercase tracking-wide text-[#625f59]">{ui.difficulty}
                  <select value={difficulty} onChange={e => { const nextDifficulty = e.target.value; setDifficulty(nextDifficulty); setCount(topic === "All current-affairs topics" ? (nextDifficulty === "All levels" ? 100 : 50) : 25); }} className="h-12 border border-[#c9c4bb] bg-[#faf9f6] px-3 text-sm font-normal normal-case tracking-normal text-[#171717]">
                    <option value="All levels">{ui.allLevels}</option><option value="Easy">{ui.easy}</option><option value="Medium">{ui.medium}</option><option value="Hard">{ui.hard}</option>
                  </select>
                </label>
                <label className="grid gap-2 text-xs font-bold uppercase tracking-wide text-[#625f59]">{ui.count}
                  <input type="number" inputMode="numeric" min={1} max={maxQuestions} value={count} onChange={e => setCount(e.target.value === "" ? 0 : Math.min(maxQuestions, Math.max(0, Number(e.target.value) || 0)))} className="h-12 w-full border border-[#c9c4bb] bg-[#faf9f6] px-3 text-sm font-normal normal-case tracking-normal text-[#171717]" />
                  <span className="text-[11px] font-normal normal-case tracking-normal text-[#77736d]">You can enter 1–{maxQuestions} questions. Matching questions available: {available.length} (Easy {difficultyCounts.easy} · Medium {difficultyCounts.medium} · Hard {difficultyCounts.hard}).</span>
                </label>
              </div>
              <div className="mt-5 grid gap-3 border-t border-[#e2ded6] pt-4 sm:grid-cols-4">
                <div><p className="text-[10px] uppercase tracking-wider text-[#77736d]">{ui.time}</p><p className="mt-1 text-lg font-bold">{rule.minutes} min</p></div>
                <div><p className="text-[10px] uppercase tracking-wider text-[#77736d]">{ui.correct}</p><p className="mt-1 text-lg font-bold">+{rule.positive}</p></div>
                <div><p className="text-[10px] uppercase tracking-wider text-[#77736d]">{ui.wrong}</p><p className="mt-1 text-lg font-bold">−{rule.negative}</p></div>
                <div><p className="text-[10px] uppercase tracking-wider text-[#77736d]">{ui.unattempted}</p><p className="mt-1 text-lg font-bold">0 marks</p></div>
              </div>
              <p className="mt-3 text-xs leading-5 text-[#77736d]">{rule.note}</p>
              <p className="mt-2 text-xs leading-5 text-[#625f59]"><strong>{ui.questionStandard}:</strong> {examStandard}</p>
              {preferredLanguage !== "en" && preferredLanguage !== "hi" && <p className="mt-2 text-xs leading-5 text-[#77736d]">Questions and explanations follow your selected language ({preferredLanguage}). Some quiz controls remain in English.</p>}
              {preferredLanguage === "hi" && <p className="mt-2 text-xs leading-5 text-[#77736d]">{ui.languageLimit}</p>}
              <a href="/language-region" className="mt-2 inline-block text-xs font-semibold text-[#a3292e] underline">{ui.change} ↗</a>
              {isGenerating ? <div className="mt-3 border-l-2 border-[#a3292e] pl-3 text-xs leading-5 text-[#a3292e]"><p>{generationStatus || "Generating questions from this country’s latest news…"}</p><p className="mt-1 text-[#77736d]">This may take up to a minute while current reports are collected and checked.</p></div> : generationStatus ? <div className="mt-3 border-l-2 border-[#a3292e] pl-3 text-xs leading-5 text-[#a3292e]"><p>{generationStatus}</p><button type="button" onClick={() => { setGeneratedBank([]); setGenerationStatus("Retrying country news and question generation…"); setIsGenerating(true); setReloadKey(value => value + 1); }} className="mt-2 font-bold underline">Retry loading questions</button></div> : null}
              
              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#e2ded6] pt-4">
                <p className="text-xs leading-5 text-[#77736d]">{available.length} {ui.available} for these filters. {count > available.length ? `Your requested ${count}-question paper is not available yet. Reduce the count to ${available.length} or fewer.` : ""}</p>
                <button onClick={startQuiz} disabled={!available.length || count < 1 || count > available.length || count > maxQuestions} className="bg-[#a3292e] px-6 py-3 text-sm font-bold text-white disabled:opacity-40">{ui.generate} →</button>
              </div>
            </section>
            
          </>
        ) : (
          <>
            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border border-[#d8d4cc] bg-[#eeece6] p-4">
              <div><p className="text-[10px] font-bold uppercase tracking-[.16em] text-[#a3292e]">{exam} · Current Affairs</p><p className="mt-1 text-sm text-[#625f59]">{questions.length} questions · {Math.floor(timeLeft / 60)}:{String(timeLeft % 60).padStart(2, "0")} remaining · +{rule.positive} / −{rule.negative}</p></div>
              {!submitted && <button onClick={() => { setStarted(false); setSubmitted(false); }} className="border border-[#171717] px-4 py-2 text-xs font-bold">Exit paper</button>}
            </div>
            <div className="mt-5 flex items-center justify-between text-xs text-[#77736d]"><span>{submitted ? "Paper evaluated" : "Complete paper · answers revealed after submission"}</span><span>{attempted}/{questions.length} attempted</span></div>
            <div className="mt-2 h-1.5 bg-[#e2ded6]"><div className="h-full bg-[#a3292e]" style={{ width: (questions.length ? attempted / questions.length * 100 : 0) + "%" }} /></div>
            <div className="mt-5 grid gap-4">
              {questions.map((q, index) => {
                const chosen = answers[q.id];
                return <section key={q.id} className="border border-[#d8d4cc] bg-white p-5 sm:p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-[10px] font-bold uppercase tracking-[.15em] text-[#a3292e]">Question {index + 1} · {q.topic}</p><span className="text-[10px] text-[#77736d]">{q.difficulty} · {rule.positive} marks</span></div>
                  <h2 className="mt-3 font-serif text-lg leading-snug sm:text-xl">{q.question}</h2>
                  <div className="mt-4 grid gap-2 sm:grid-cols-2">
                    {q.displayOptions.map((option, i) => {
                      const isChosen = chosen === i;
                      const isCorrect = q.correctDisplayIndex === i;
                      let style = isChosen ? "border-[#a3292e] bg-[#f7eeee]" : "border-[#e2ded6] bg-[#faf9f6]";
                      if (submitted && isCorrect) style = "border-[#3b7652] bg-[#edf5ef]";
                      else if (submitted && isChosen) style = "border-[#a3292e] bg-[#f8eeee]";
                      return <button key={i} disabled={submitted} onClick={() => setAnswers(old => ({ ...old, [q.id]: i }))} className={"min-h-12 border p-3 text-left text-sm " + style}><span className="mr-2 font-bold text-[#a3292e]">{String.fromCharCode(65 + i)}.</span>{option}{submitted && isCorrect ? " ✓" : ""}</button>;
                    })}
                  </div>
                  {submitted && <div className="mt-4 border-t border-[#e2ded6] pt-3"><p className={"text-xs font-bold " + (chosen === undefined ? "text-[#77736d]" : chosen === q.correctDisplayIndex ? "text-[#3b7652]" : "text-[#a3292e]")}>{chosen === undefined ? "Not attempted · 0 marks" : chosen === q.correctDisplayIndex ? "Correct · +" + rule.positive + " marks" : "Incorrect · −" + rule.negative + " marks"}</p><p className="mt-1 text-xs font-semibold text-[#171717]">Correct answer: {q.displayOptions[q.correctDisplayIndex]}</p><p className="mt-1 text-sm leading-6 text-[#625f59]">{q.explanation}</p>{q.sourceUrl && <a href={q.sourceUrl} target="_blank" rel="noreferrer" className="mt-2 inline-block text-xs font-semibold text-[#a3292e] underline">Source: {q.sourcePublisher || "Original publisher"}{q.sourceDate ? ` · ${q.sourceDate}` : ""} ↗</a>}</div>}
                </section>;
              })}
            </div>
            {!submitted ? <button onClick={() => setSubmitted(true)} className="mt-6 w-full bg-[#a3292e] px-5 py-4 text-sm font-bold text-white">Submit complete paper</button> : (
              <section className="mt-6 border-2 border-[#171717] bg-[#eeece6] p-6">
                <p className="text-[10px] font-bold uppercase tracking-[.18em] text-[#a3292e]">Final result · {exam}</p>
                <p className="mt-2 font-serif text-5xl">{score.toFixed(2)}<span className="text-2xl text-[#77736d]"> / {maxScore}</span></p>
                <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div><p className="text-xs text-[#77736d]">Attempted</p><p className="text-2xl font-bold">{attempted}</p></div>
                  <div><p className="text-xs text-[#77736d]">Correct</p><p className="text-2xl font-bold text-[#3b7652]">{correct}</p></div>
                  <div><p className="text-xs text-[#77736d]">Wrong</p><p className="text-2xl font-bold text-[#a3292e]">{wrong}</p></div>
                  <div><p className="text-xs text-[#77736d]">Unattempted</p><p className="text-2xl font-bold">{unattempted}</p></div>
                </div>
                <p className="mt-4 text-xs text-[#625f59]">Score = ({correct} × {rule.positive}) − ({wrong} × {rule.negative}). Unattempted = 0.</p>
                <button onClick={() => { setStarted(false); setSubmitted(false); setAnswers({}); }} className="mt-5 border border-[#171717] px-5 py-3 text-sm font-bold">Create another paper</button>
              </section>
            )}
          </>
        )}
        <footer className="mt-10 border-t border-[#d8d4cc] pt-5 text-xs leading-5 text-[#77736d]">All questions appear together. Answer choices are shuffled for every paper and the answer key follows the shuffled options. Results and explanations appear only after final submission.</footer>
      </div>
    </main>
  );
}
