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
  {id:12,topic:"Civics",difficulty:"Medium",question:"Who is the constitutional head of the Union Executive in India?",options:["Prime Minister","President","Chief Justice of India","Speaker of Lok Sabha"],answer:1,explanation:"The President is the constitutional head of the Union Executive; the Council of Ministers headed by the Prime Minister aids and advises the President."},
  {id:13,topic:"Current Affairs · Space",difficulty:"Medium",question:"Which Indian mission demonstrated in-space docking in January 2025?",options:["Chandrayaan-4","SpaDeX","Gaganyaan","Aditya-L1"],answer:1,explanation:"ISRO's SpaDeX mission demonstrated space docking technology in January 2025."},
  {id:14,topic:"Current Affairs · International",difficulty:"Easy",question:"Which country hosted the 2024 G20 Leaders' Summit?",options:["India","Brazil","Japan","Italy"],answer:1,explanation:"Brazil hosted the 2024 G20 Leaders' Summit in Rio de Janeiro."},
  {id:15,topic:"Current Affairs · Environment",difficulty:"Easy",question:"COP29 (2024 UN Climate Change Conference) was held in which city?",options:["Baku","Dubai","Paris","Nairobi"],answer:0,explanation:"COP29 took place in Baku, Azerbaijan, in November 2024."},
  {id:16,topic:"Current Affairs · Sports",difficulty:"Easy",question:"Which country won the ICC Men's T20 World Cup 2024?",options:["Australia","South Africa","India","England"],answer:2,explanation:"India won the 2024 ICC Men's T20 World Cup."},
  {id:17,topic:"Current Affairs · Awards",difficulty:"Medium",question:"Which organisation received the 2024 Nobel Peace Prize?",options:["Nihon Hidankyo","Japan Red Cross","JAXA","Peace Boat"],answer:0,explanation:"Nihon Hidankyo, an organisation representing atomic-bomb survivors, received the 2024 Nobel Peace Prize."},
  {id:18,topic:"Current Affairs · India",difficulty:"Easy",question:"The consecration ceremony of the Ram Mandir in Ayodhya took place in which year?",options:["2022","2023","2024","2025"],answer:2,explanation:"The ceremony took place on 22 January 2024."},
  {id:19,topic:"Current Affairs · Space",difficulty:"Easy",question:"Aditya-L1 is designed primarily to study which celestial body?",options:["Moon","Sun","Mars","Venus"],answer:1,explanation:"Aditya-L1 is India's first space-based solar observatory mission."},
  {id:20,topic:"Current Affairs · International",difficulty:"Easy",question:"Which country hosted the 2024 Summer Olympic Games?",options:["Japan","France","USA","Australia"],answer:1,explanation:"Paris, France, hosted the 2024 Summer Olympic Games."},
  {id:21,topic:"Current Affairs · Economy",difficulty:"Medium",question:"UPI services were launched in February 2024 in which two countries?",options:["Sri Lanka and Mauritius","Nepal and Bhutan","France and Germany","Japan and Korea"],answer:0,explanation:"India's UPI services were launched in Sri Lanka and Mauritius in February 2024."},
  {id:22,topic:"Current Affairs · India",difficulty:"Easy",question:"The 2024 Indian general election constituted which Lok Sabha?",options:["16th","17th","18th","19th"],answer:2,explanation:"The 2024 general election constituted the 18th Lok Sabha."},
  {id:23,topic:"Current Affairs · Environment",difficulty:"Medium",question:"Which country hosted the 2024 UN Biodiversity Conference (COP16)?",options:["Colombia","Brazil","Kenya","Canada"],answer:0,explanation:"COP16 on biodiversity was held in Cali, Colombia, in 2024."},
  {id:24,topic:"Current Affairs · International",difficulty:"Medium",question:"Which country held the G20 presidency in 2025?",options:["Brazil","South Africa","India","Indonesia"],answer:1,explanation:"South Africa held the G20 presidency in 2025."},
  {id:25,topic:"Current Affairs · Science",difficulty:"Medium",question:"What does XPoSat study?",options:["X-ray polarisation","Ocean currents","Solar winds only","Earthquakes"],answer:0,explanation:"XPoSat is India's X-ray Polarimeter Satellite, designed to study X-ray polarisation from celestial sources."},
  {id:26,topic:"Current Affairs · Sports",difficulty:"Easy",question:"Where were the 2024 Summer Paralympic Games held?",options:["Tokyo","Paris","Rome","Los Angeles"],answer:1,explanation:"The 2024 Summer Paralympics were held in Paris, France."},
  {id:27,topic:"Current Affairs · Science",difficulty:"Medium",question:"Which Indian mission achieved a soft landing near the Moon's south polar region in 2023?",options:["Chandrayaan-1","Chandrayaan-2","Chandrayaan-3","Mangalyaan"],answer:2,explanation:"Chandrayaan-3 achieved a successful soft landing in August 2023."},
  {id:28,topic:"JEE · Physics",difficulty:"Easy",question:"What is the SI unit of electric potential difference?",options:["Ampere","Volt","Ohm","Watt"],answer:1,explanation:"Potential difference is measured in volts."},
  {id:29,topic:"JEE · Physics",difficulty:"Medium",question:"In uniform circular motion, centripetal acceleration is directed:",options:["Tangentially","Away from centre","Towards centre","Zero"],answer:2,explanation:"Centripetal acceleration is directed towards the centre of the circular path."},
  {id:30,topic:"JEE · Chemistry",difficulty:"Easy",question:"The pH of a neutral aqueous solution at 25°C is:",options:["0","5","7","14"],answer:2,explanation:"At 25°C, a neutral aqueous solution has pH 7."},
  {id:31,topic:"JEE · Chemistry",difficulty:"Medium",question:"Which quantum number determines the shape of an orbital?",options:["Principal","Azimuthal","Magnetic","Spin"],answer:1,explanation:"The azimuthal quantum number determines the subshell and orbital shape."},
  {id:32,topic:"JEE · Mathematics",difficulty:"Easy",question:"The derivative of sin x with respect to x is:",options:["−sin x","cos x","tan x","−cos x"],answer:1,explanation:"d(sin x)/dx = cos x."},
  {id:33,topic:"JEE · Mathematics",difficulty:"Medium",question:"The determinant of a 2×2 identity matrix is:",options:["0","1","2","−1"],answer:1,explanation:"The determinant of the identity matrix is 1."},
  {id:34,topic:"NEET · Biology",difficulty:"Easy",question:"Which organelle is the primary site of cellular respiration?",options:["Ribosome","Mitochondrion","Golgi apparatus","Lysosome"],answer:1,explanation:"Mitochondria are the main site of aerobic cellular respiration in eukaryotic cells."},
  {id:35,topic:"NEET · Biology",difficulty:"Medium",question:"Which part of a neuron receives signals from other neurons?",options:["Axon","Dendrites","Myelin sheath","Synaptic vesicle"],answer:1,explanation:"Dendrites receive incoming signals and carry them towards the cell body."},
  {id:36,topic:"NEET · Biology",difficulty:"Easy",question:"Which pigment absorbs light energy for photosynthesis?",options:["Haemoglobin","Chlorophyll","Melanin","Keratin"],answer:1,explanation:"Chlorophyll pigments absorb light energy used in photosynthesis."},
  {id:37,topic:"NEET · Chemistry",difficulty:"Easy",question:"Which type of bond involves sharing electron pairs?",options:["Ionic","Covalent","Metallic","Hydrogen"],answer:1,explanation:"A covalent bond forms when atoms share electron pairs."},
  {id:38,topic:"NEET · Chemistry",difficulty:"Easy",question:"Which functional group is present in alcohols?",options:["−CHO","−COOH","−OH","−NH₂"],answer:2,explanation:"Alcohols contain the hydroxyl (−OH) functional group."},
  {id:39,topic:"NEET · Physics",difficulty:"Easy",question:"Which law relates current, voltage and resistance?",options:["Faraday's law","Ohm's law","Newton's law","Hooke's law"],answer:1,explanation:"Ohm's law states V = IR for an ohmic conductor under constant physical conditions."},
  {id:40,topic:"NEET · Physics",difficulty:"Easy",question:"The SI unit of power is:",options:["Joule","Newton","Watt","Pascal"],answer:2,explanation:"Power is measured in watts."}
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
  const [started, setStarted] = useState(false);\n  const [currentIndex, setCurrentIndex] = useState(0);\n  const [revealed, setRevealed] = useState(false);

  const available = useMemo(() => BANK.filter(q =>
    (topic === "All topics" || q.topic === topic) &&
    (difficulty === "All levels" || q.difficulty === difficulty)
  ), [topic, difficulty]);
  const maxAvailable = available.length;
  const score = questions.reduce((total, q) => total + (answers[q.id] === q.answer ? 1 : 0), 0);
  const currentQuestion = questions[currentIndex];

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
              <select value={exam} onChange={e=>{setExam(e.target.value);setTopic("All topics");setCount(5);}} className="h-12 border border-[#c9c4bb] bg-[#faf9f6] px-3 text-sm font-normal normal-case tracking-normal text-[#171717]">
                {EXAMS.map(item=><option key={item}>{item}</option>)}
              </select>
            </label>
            <label className="grid gap-2 text-xs font-bold uppercase tracking-wide text-[#625f59]">Select subject / topic
              <select value={topic} onChange={e=>{setTopic(e.target.value);setCount(5);}} className="h-12 border border-[#c9c4bb] bg-[#faf9f6] px-3 text-sm font-normal normal-case tracking-normal text-[#171717]">
                <option>All topics</option>{Array.from(new Set(examBank.map(q=>q.topic))).sort().map(item=><option key={item}>{item}</option>)}
              </select>
            </label>
            <label className="grid gap-2 text-xs font-bold uppercase tracking-wide text-[#625f59]">Difficulty
              <select value={difficulty} onChange={e=>{setDifficulty(e.target.value);setCount(5);}} className="h-12 border border-[#c9c4bb] bg-[#faf9f6] px-3 text-sm font-normal normal-case tracking-normal text-[#171717]">
                <option>All levels</option><option>Easy</option><option>Medium</option>
              </select>
            </label>
            <label className="grid gap-2 text-xs font-bold uppercase tracking-wide text-[#625f59]">Number of questions
              <input type="number" inputMode="numeric" min={1} max={maxAvailable} step={1} value={count} onChange={e=>setCount(Math.max(1, Math.min(maxAvailable || 1, Number(e.target.value) || 1)))} className="h-12 w-full border border-[#c9c4bb] bg-[#faf9f6] px-3 text-sm font-normal normal-case tracking-normal text-[#171717]" />
              <span className="text-[11px] font-normal normal-case tracking-normal text-[#77736d]">Choose 1 to {maxAvailable} questions available for this exam and topic.</span>
            </label>
          </div>
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#e2ded6] pt-4">
            <p className="text-xs leading-5 text-[#77736d]">{maxAvailable} questions currently available for this topic and difficulty.</p>
            <button onClick={startQuiz} disabled={maxAvailable<1 || count<1 || count>maxAvailable} className="bg-[#a3292e] px-6 py-3 text-sm font-bold text-white disabled:opacity-40">Start quiz →</button>
          </div>
        </section>
        <section className="mt-4 border border-[#d8d4cc] bg-[#eeece6] p-4 text-xs leading-5 text-[#625f59]">
          <strong className="text-[#171717]">Question-bank status:</strong> Exam choices are prepared for the quiz catalogue, but the 40 practice questions are currently included: General Awareness, dated 2023–2025 current-affairs milestones, and starter JEE/NEET subject questions. This is not a complete syllabus bank or an official PYQ collection. The current-affairs pack is dated practice, not a live 2026 feed.
        </section>
      </> : <>
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border border-[#d8d4cc] bg-[#eeece6] p-4">
          <div><p className="text-[10px] font-bold uppercase tracking-[.16em] text-[#a3292e]">{exam} · Practice round</p><p className="mt-1 text-sm text-[#625f59]">{questions.length} questions · {topic} · {difficulty}</p></div>
          <button onClick={backToSetup} className="border border-[#171717] px-4 py-2 text-xs font-bold">Change settings</button>
        </div>
        <div className="mt-6 flex items-center justify-between text-xs text-[#77736d]"><span>{submitted ? "Round complete" : "Your progress"}</span><span>{Object.keys(answers).length}/{questions.length} answered</span></div>
        <div className="mt-2 h-1.5 bg-[#e2ded6]"><div className="h-full bg-[#a3292e] transition-all" style={{width:`${questions.length ? Object.keys(answers).length/questions.length*100 : 0}%`}}/></div>
        {currentQuestion && <section className="mt-7 border border-[#d8d4cc] bg-white p-5 sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-[10px] font-bold uppercase tracking-[.16em] text-[#a3292e]">Question {currentIndex+1} of {questions.length} · {currentQuestion.topic}</p><span className="text-[10px] text-[#77736d]">{currentQuestion.difficulty}</span></div>
          <div className="mt-3 h-1.5 bg-[#e2ded6]"><div className="h-full bg-[#a3292e] transition-all" style={{width:`${(currentIndex+(revealed?1:0))/questions.length*100}%`}}/></div>
          <h2 className="mt-5 font-serif text-xl leading-snug sm:text-2xl">{currentQuestion.question}</h2>
          <div className="mt-5 grid gap-2 sm:grid-cols-2">{currentQuestion.options.map((option,i)=>{const chosen=answers[currentQuestion.id]===i;const correct=currentQuestion.answer===i;const style=revealed&&correct?"border-[#3b7652] bg-[#edf5ef]":revealed&&chosen&&!correct?"border-[#a3292e] bg-[#f8eeee]":chosen?"border-[#a3292e] bg-[#f7eeee]":"border-[#e2ded6] bg-[#faf9f6]";return <button key={option} disabled={revealed} onClick={()=>setAnswers(old=>({...old,[currentQuestion.id]:i}))} className={`min-h-12 border p-3 text-left text-sm ${style}`}><span className="mr-2 font-bold text-[#a3292e]">{String.fromCharCode(65+i)}.</span>{option}{revealed&&correct?" ✓":""}</button>})}</div>
          {revealed&&<div className="mt-5 border-t border-[#e2ded6] pt-4"><p className="text-xs font-bold text-[#3b7652]">Correct answer: {currentQuestion.options[currentQuestion.answer]}</p><p className="mt-1 text-sm leading-6 text-[#625f59]">{currentQuestion.explanation}</p></div>}
          {!revealed?<button disabled={answers[currentQuestion.id]===undefined} onClick={submitCurrent} className="mt-6 w-full bg-[#a3292e] px-5 py-4 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-40">Submit answer</button>:<button onClick={nextQuestion} className="mt-6 w-full bg-[#a3292e] px-5 py-4 text-sm font-bold text-white">{currentIndex===questions.length-1?"Finish quiz":"Next question →"}</button>}
        </section>}
        {submitted&&<section className="mt-6 border-2 border-[#171717] bg-[#eeece6] p-6">
          <p className="text-[10px] font-bold uppercase tracking-[.18em] text-[#a3292e]">Your result</p><p className="mt-2 font-serif text-5xl">{score}<span className="text-2xl text-[#77736d]"> / {questions.length}</span></p>
          <p className="mt-2 text-sm text-[#625f59]">{score===questions.length?"Excellent work.":score>=Math.ceil(questions.length*.7)?"Good progress. Review the explanations to strengthen your knowledge.":"Keep practising. Read each explanation and try another round."}</p>
          <button onClick={backToSetup} className="mt-5 border border-[#171717] px-5 py-3 text-sm font-bold">Create another quiz</button>
        </section>}
      </>}
      <footer className="mt-10 border-t border-[#d8d4cc] pt-5 text-xs leading-5 text-[#77736d]">Each round shuffles questions from the selected exam bank. Answers are checked one at a time; Next Question advances after submission. Current-affairs questions are dated practice content, not a live feed. Full syllabus coverage, verified PYQs and saved progress still require dedicated data/backend integration.</footer>
    </div>
  </main>;
}
