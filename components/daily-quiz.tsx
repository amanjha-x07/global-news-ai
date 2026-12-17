"use client";

import { useMemo, useState } from "react";

type Question = { id: number; topic: string; difficulty: "Easy" | "Medium"; question: string; options: string[]; answer: number; explanation: string };
const BANK: Question[] = [
  {id:1,topic:"India",difficulty:"Easy",question:"Which part of the Indian Constitution contains the Fundamental Rights?",options:["Part II","Part III","Part IV","Part V"],answer:1,explanation:"Fundamental Rights are set out in Part III of the Constitution, from Articles 12 to 35."},
  {id:2,topic:"Science",difficulty:"Easy",question:"Which gas do plants mainly absorb during photosynthesis?",options:["Oxygen","Nitrogen","Carbon dioxide","Hydrogen"],answer:2,explanation:"Plants use carbon dioxide, water and light energy to make sugars during photosynthesis."},
  {id:3,topic:"Geography",difficulty:"Easy",question:"Which is the largest ocean on Earth?",options:["Atlantic Ocean","Indian Ocean","Arctic Ocean","Pacific Ocean"],answer:3,explanation:"The Pacific Ocean is the largest and deepest ocean basin on Earth."},
  {id:4,topic:"Technology",difficulty:"Medium",question:"What does URL stand for?",options:["Uniform Resource Locator","Universal Reference Link","Unified Routing Language","User Resource Location"],answer:0,explanation:"A URL (Uniform Resource Locator) identifies the address of a resource on the internet."},
  {id:5,topic:"India",difficulty:"Medium",question:"Which institution is responsible for monetary policy in India?",options:["SEBI","Reserve Bank of India","NITI Aayog","Finance Commission"],answer:1,explanation:"The Reserve Bank of India is India's central bank and is responsible for monetary policy."},
  {id:6,topic:"Science",difficulty:"Medium",question:"What is the SI unit of electric current?",options:["Volt","Ohm","Ampere","Watt"],answer:2,explanation:"Electric current is measured in amperes (A), named after André-Marie Ampère."},
  {id:7,topic:"Geography",difficulty:"Easy",question:"The Equator divides Earth into which two hemispheres?",options:["Eastern and Western","Northern and Southern","Upper and Lower","Land and Water"],answer:1,explanation:"The Equator is at 0° latitude and separates the Northern and Southern Hemispheres."},
  {id:8,topic:"Environment",difficulty:"Medium",question:"Which international agreement focuses on limiting global warming under the UN climate framework?",options:["Montreal Protocol","Paris Agreement","Ramsar Convention","Basel Convention"],answer:1,explanation:"The Paris Agreement aims to hold the increase in global average temperature well below 2°C and pursue efforts to limit it to 1.5°C."},
  {id:9,topic:"Technology",difficulty:"Medium",question:"Which data structure follows the Last In, First Out (LIFO) principle?",options:["Queue","Stack","Tree","Graph"],answer:1,explanation:"A stack removes the most recently added item first, following LIFO."},
  {id:10,topic:"India",difficulty:"Easy",question:"What is the name of India's national space agency?",options:["DRDO","BARC","ISRO","CSIR"],answer:2,explanation:"ISRO stands for the Indian Space Research Organisation."},
  {id:11,topic:"Science",difficulty:"Medium",question:"Which layer of the atmosphere contains most of the ozone layer?",options:["Troposphere","Stratosphere","Mesosphere","Thermosphere"],answer:1,explanation:"Most atmospheric ozone is concentrated in the stratosphere."},
  {id:12,topic:"Civics",difficulty:"Medium",question:"Who is the constitutional head of the Union Executive in India?",options:["Prime Minister","President","Chief Justice of India","Speaker of Lok Sabha"],answer:1,explanation:"The President is the constitutional head of the Union Executive; the Council of Ministers headed by the Prime Minister aids and advises the President."}
];

const EXAMS = ["General Knowledge", "UPSC Civil Services", "State PSC", "SSC CGL", "SSC CHSL", "Banking (IBPS / SBI)", "Railway (RRB)", "GATE CSE", "GATE Data Science & AI", "JEE Main", "NEET", "CUET", "CAT", "CLAT", "NDA", "CDS"];

function shuffled<T,>(items: T[]) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export default function DailyQuiz() {
  const [exam, setExam] = useState("General Knowledge");
  const [topic, setTopic] = useState("All topics");
  const [difficulty, setDifficulty] = useState("All levels");
  const [count, setCount] = useState(5);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [submitted, setSubmitted] = useState(false);
  const [started, setStarted] = useState(false);

  const available = useMemo(() => BANK.filter(q =>
    (topic === "All topics" || q.topic === topic) &&
    (difficulty === "All levels" || q.difficulty === difficulty)
  ), [topic, difficulty]);
  const maxAvailable = available.length;
  const score = questions.reduce((total, q) => total + (answers[q.id] === q.answer ? 1 : 0), 0);
  const complete = questions.length > 0 && questions.every(q => answers[q.id] !== undefined);

  function startQuiz() {
    const selected = shuffled(available).slice(0, count);
    setQuestions(selected);
    setAnswers({});
    setSubmitted(false);
    setStarted(true);
  }
  function backToSetup() {
    setStarted(false);
    setQuestions([]);
    setAnswers({});
    setSubmitted(false);
  }

  return <main className="min-h-screen bg-[#f7f5f0] text-[#171717]">
    <div className="mx-auto max-w-4xl px-5 py-9 sm:px-8 sm:py-12">
      <header className="border-b-2 border-[#171717] pb-6">
        <p className="text-[10px] font-bold uppercase tracking-[.22em] text-[#a3292e]">WorldBrief · Learn with the news</p>
        <h1 className="mt-3 font-serif text-5xl tracking-[-.05em] sm:text-6xl">Daily Quiz</h1>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-[#77736d]">Choose your exam, topic, difficulty and question count. Build knowledge through practice and explanations.</p>
      </header>

      {!started ? <>
        <section className="mt-7 border border-[#d8d4cc] bg-white p-5 sm:p-7">
          <p className="text-[10px] font-bold uppercase tracking-[.18em] text-[#a3292e]">Set up your practice</p>
          <h2 className="mt-2 font-serif text-2xl sm:text-3xl">Your quiz. Your choice.</h2>
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <label className="grid gap-2 text-xs font-bold uppercase tracking-wide text-[#625f59]">Select exam
              <select value={exam} onChange={e=>setExam(e.target.value)} className="h-12 border border-[#c9c4bb] bg-[#faf9f6] px-3 text-sm font-normal normal-case tracking-normal text-[#171717]">
                {EXAMS.map(item=><option key={item}>{item}</option>)}
              </select>
            </label>
            <label className="grid gap-2 text-xs font-bold uppercase tracking-wide text-[#625f59]">Select subject / topic
              <select value={topic} onChange={e=>{setTopic(e.target.value);setCount(5);}} className="h-12 border border-[#c9c4bb] bg-[#faf9f6] px-3 text-sm font-normal normal-case tracking-normal text-[#171717]">
                <option>All topics</option>{Array.from(new Set(BANK.map(q=>q.topic))).sort().map(item=><option key={item}>{item}</option>)}
              </select>
            </label>
            <label className="grid gap-2 text-xs font-bold uppercase tracking-wide text-[#625f59]">Difficulty
              <select value={difficulty} onChange={e=>{setDifficulty(e.target.value);setCount(5);}} className="h-12 border border-[#c9c4bb] bg-[#faf9f6] px-3 text-sm font-normal normal-case tracking-normal text-[#171717]">
                <option>All levels</option><option>Easy</option><option>Medium</option>
              </select>
            </label>
            <label className="grid gap-2 text-xs font-bold uppercase tracking-wide text-[#625f59]">Number of questions
              <input type="number" inputMode="numeric" min={1} max={maxAvailable} step={1} value={count} onChange={e=>setCount(Math.max(1, Math.min(maxAvailable || 1, Number(e.target.value) || 1)))} className="h-12 w-full border border-[#c9c4bb] bg-[#faf9f6] px-3 text-sm font-normal normal-case tracking-normal text-[#171717]" />
              <span className="text-[11px] font-normal normal-case tracking-normal text-[#77736d]">Choose any number from 1 to {maxAvailable} available questions.</span>
            </label>
          </div>
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#e2ded6] pt-4">
            <p className="text-xs leading-5 text-[#77736d]">{maxAvailable} questions currently available for this topic and difficulty.</p>
            <button onClick={startQuiz} disabled={maxAvailable<1 || count<1 || count>maxAvailable} className="bg-[#a3292e] px-6 py-3 text-sm font-bold text-white disabled:opacity-40">Start quiz →</button>
          </div>
        </section>
        <section className="mt-4 border border-[#d8d4cc] bg-[#eeece6] p-4 text-xs leading-5 text-[#625f59]">
          <strong className="text-[#171717]">Question-bank status:</strong> Exam choices are prepared for the quiz catalogue, but the currently connected pack contains only 12 curated General Awareness questions. Selecting an exam here does not yet mean its official syllabus, exam pattern or PYQs are connected. Exam-specific verified banks, including GATE technical subjects, must be populated before those mock tests can be represented as authentic.
        </section>
      </> : <>
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border border-[#d8d4cc] bg-[#eeece6] p-4">
          <div><p className="text-[10px] font-bold uppercase tracking-[.16em] text-[#a3292e]">{exam} · Practice round</p><p className="mt-1 text-sm text-[#625f59]">{questions.length} questions · {topic} · {difficulty}</p></div>
          <button onClick={backToSetup} className="border border-[#171717] px-4 py-2 text-xs font-bold">Change settings</button>
        </div>
        <div className="mt-6 flex items-center justify-between text-xs text-[#77736d]"><span>{submitted ? "Round complete" : "Your progress"}</span><span>{Object.keys(answers).length}/{questions.length} answered</span></div>
        <div className="mt-2 h-1.5 bg-[#e2ded6]"><div className="h-full bg-[#a3292e] transition-all" style={{width:`${questions.length ? Object.keys(answers).length/questions.length*100 : 0}%`}}/></div>
        <div className="mt-7 space-y-5">{questions.map((q,index)=><section key={q.id} className="border border-[#d8d4cc] bg-white p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-[10px] font-bold uppercase tracking-[.16em] text-[#a3292e]">Question {index+1} · {q.topic}</p><span className="text-[10px] text-[#77736d]">{q.difficulty}</span></div>
          <h2 className="mt-3 font-serif text-xl leading-snug sm:text-2xl">{q.question}</h2>
          <div className="mt-4 grid gap-2 sm:grid-cols-2">{q.options.map((option,i)=>{const chosen=answers[q.id]===i;const correct=q.answer===i;const style=submitted&&correct?"border-[#3b7652] bg-[#edf5ef]":submitted&&chosen&&!correct?"border-[#a3292e] bg-[#f8eeee]":chosen?"border-[#a3292e] bg-[#f7eeee]":"border-[#e2ded6] bg-[#faf9f6]";return <button key={option} disabled={submitted} onClick={()=>setAnswers(old=>({...old,[q.id]:i}))} className={`min-h-12 border p-3 text-left text-sm ${style}`}><span className="mr-2 font-bold text-[#a3292e]">{String.fromCharCode(65+i)}.</span>{option}{submitted&&correct?" ✓":""}</button>})}</div>
          {submitted&&<div className="mt-4 border-t border-[#e2ded6] pt-3"><p className="text-xs font-bold text-[#3b7652]">Correct answer: {q.options[q.answer]}</p><p className="mt-1 text-sm leading-6 text-[#625f59]">{q.explanation}</p></div>}
        </section>)}</div>
        {!submitted ? <button disabled={!complete} onClick={()=>setSubmitted(true)} className="mt-6 w-full bg-[#a3292e] px-5 py-4 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-40">Submit answers</button> : <section className="mt-6 border-2 border-[#171717] bg-[#eeece6] p-6">
          <p className="text-[10px] font-bold uppercase tracking-[.18em] text-[#a3292e]">Your result</p><p className="mt-2 font-serif text-5xl">{score}<span className="text-2xl text-[#77736d]"> / {questions.length}</span></p>
          <p className="mt-2 text-sm text-[#625f59]">{score===questions.length?"Excellent work.":score>=Math.ceil(questions.length*.7)?"Good progress. Review the explanations to strengthen your knowledge.":"Keep practising. Read each explanation and try another round."}</p>
          <button onClick={backToSetup} className="mt-5 border border-[#171717] px-5 py-3 text-sm font-bold">Create another quiz</button>
        </section>}
      </>}
      <footer className="mt-10 border-t border-[#d8d4cc] pt-5 text-xs leading-5 text-[#77736d]">The quiz interface supports exam, topic, difficulty and a user-entered question count, while each round is strictly limited to verified questions currently in the selected bank. Official exam-wise syllabus mapping, verified PYQ imports, current-affairs generation, persistent account history, streaks and weekly reports still require their data and backend services. No unverified question is labelled as an official PYQ.</footer>
    </div>
  </main>;
}
