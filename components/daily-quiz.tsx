"use client";

import { useMemo, useState } from "react";

type Question = {
  id: number;
  topic: string;
  difficulty: "Easy" | "Medium" | "Hard";
  question: string;
  options: string[];
  answer: number;
  explanation: string;
};

const BANK: Question[] = [
  { id: 13, topic: "Space & Science", difficulty: "Medium", question: "Which Indian mission demonstrated in-space docking in January 2025?", options: ["Chandrayaan-4", "SpaDeX", "Gaganyaan", "Aditya-L1"], answer: 1, explanation: "ISRO's SpaDeX mission demonstrated space docking technology in January 2025." },
  { id: 14, topic: "International", difficulty: "Easy", question: "Which country hosted the 2024 G20 Leaders' Summit?", options: ["India", "Brazil", "Japan", "Italy"], answer: 1, explanation: "Brazil hosted the 2024 G20 Leaders' Summit in Rio de Janeiro." },
  { id: 15, topic: "Environment", difficulty: "Easy", question: "COP29, the 2024 UN Climate Change Conference, was held in which city?", options: ["Baku", "Dubai", "Paris", "Nairobi"], answer: 0, explanation: "COP29 took place in Baku, Azerbaijan, in November 2024." },
  { id: 16, topic: "Sports", difficulty: "Easy", question: "Which country won the ICC Men's T20 World Cup 2024?", options: ["Australia", "South Africa", "India", "England"], answer: 2, explanation: "India won the 2024 ICC Men's T20 World Cup." },
  { id: 17, topic: "Awards & Honours", difficulty: "Medium", question: "Which organisation received the 2024 Nobel Peace Prize?", options: ["Nihon Hidankyo", "Japan Red Cross", "JAXA", "Peace Boat"], answer: 0, explanation: "Nihon Hidankyo, an organisation representing atomic-bomb survivors, received the 2024 Nobel Peace Prize." },
  { id: 18, topic: "India", difficulty: "Easy", question: "The consecration ceremony of the Ram Mandir in Ayodhya took place in which year?", options: ["2022", "2023", "2024", "2025"], answer: 2, explanation: "The ceremony took place on 22 January 2024." },
  { id: 19, topic: "Space & Science", difficulty: "Easy", question: "Aditya-L1 is designed primarily to study which celestial body?", options: ["Moon", "Sun", "Mars", "Venus"], answer: 1, explanation: "Aditya-L1 is India's first space-based solar observatory mission." },
  { id: 20, topic: "International", difficulty: "Easy", question: "Which country hosted the 2024 Summer Olympic Games?", options: ["Japan", "France", "USA", "Australia"], answer: 1, explanation: "Paris, France, hosted the 2024 Summer Olympic Games." },
  { id: 21, topic: "Economy", difficulty: "Medium", question: "UPI services were launched in February 2024 in which two countries?", options: ["Sri Lanka and Mauritius", "Nepal and Bhutan", "France and Germany", "Japan and South Korea"], answer: 0, explanation: "India's UPI services were launched in Sri Lanka and Mauritius in February 2024." },
  { id: 22, topic: "India", difficulty: "Easy", question: "The 2024 Indian general election constituted which Lok Sabha?", options: ["16th", "17th", "18th", "19th"], answer: 2, explanation: "The 2024 general election constituted the 18th Lok Sabha." },
  { id: 23, topic: "Environment", difficulty: "Medium", question: "Which country hosted the 2024 UN Biodiversity Conference (COP16)?", options: ["Colombia", "Brazil", "Kenya", "Canada"], answer: 0, explanation: "COP16 on biodiversity was held in Cali, Colombia, in 2024." },
  { id: 24, topic: "International", difficulty: "Medium", question: "Which country held the G20 presidency in 2025?", options: ["Brazil", "South Africa", "India", "Indonesia"], answer: 1, explanation: "South Africa held the G20 presidency in 2025." },
  { id: 25, topic: "Space & Science", difficulty: "Medium", question: "What does XPoSat study?", options: ["X-ray polarisation", "Ocean currents", "Solar winds only", "Earthquakes"], answer: 0, explanation: "XPoSat is India's X-ray Polarimeter Satellite, designed to study X-ray polarisation from celestial sources." },
  { id: 26, topic: "Sports", difficulty: "Easy", question: "Where were the 2024 Summer Paralympic Games held?", options: ["Tokyo", "Paris", "Rome", "Los Angeles"], answer: 1, explanation: "The 2024 Summer Paralympics were held in Paris, France." },
  { id: 27, topic: "Space & Science", difficulty: "Medium", question: "Which Indian mission achieved a soft landing near the Moon's south polar region in 2023?", options: ["Chandrayaan-1", "Chandrayaan-2", "Chandrayaan-3", "Mangalyaan"], answer: 2, explanation: "Chandrayaan-3 achieved a successful soft landing in August 2023." },
  { id: 41, topic: "Sports", difficulty: "Easy", question: "The sixth edition of Khelo India Winter Games 2026 held its ice-sports leg in which place?", options: ["Shimla", "Leh", "Srinagar", "Manali"], answer: 1, explanation: "The ice-sports leg of Khelo India Winter Games 2026 was held in Leh, Ladakh, from 20 to 26 January. Source: Press Information Bureau, 16 December 2026." },
  { id: 42, topic: "Environment", difficulty: "Medium", question: "According to India's International Cheetah Day update on 4 December 2026, how many cheetahs were reported in the country?", options: ["36", "48", "66", "82"], answer: 2, explanation: "The update reported 66 cheetahs, including 47 cubs born in India. Source: Ministry of Environment / Press Information Bureau, 4 December 2026." },
  { id: 43, topic: "International", difficulty: "Easy", question: "The 2026 UN Water Conference in December was held in which city?", options: ["Nairobi", "Abu Dhabi", "Geneva", "New York"], answer: 1, explanation: "The conference was held at the Abu Dhabi National Exhibition Centre, UAE, from 8 to 10 December 2026. Source: UN News." },
  { id: 44, topic: "Awards & Honours", difficulty: "Medium", question: "Who presented India's National Energy Conservation Awards 2026 on 14 December?", options: ["President of India", "Vice-President of India", "Prime Minister", "Union Finance Minister"], answer: 1, explanation: "Vice-President C. P. Radhakrishnan presented the National Energy Conservation Awards 2026. Source: Press Information Bureau, 14 December 2026." },
  { id: 45, topic: "Environment", difficulty: "Medium", question: "Which international agreement did the Union Cabinet approve India's ratification of in December 2026?", options: ["BBNJ Agreement / High Seas Treaty", "Kyoto Protocol", "Montreal Protocol", "Minamata Convention"], answer: 0, explanation: "The Union Cabinet approved India's ratification of the Biodiversity Beyond National Jurisdiction (BBNJ) Agreement, also called the High Seas Treaty. Source: Press Information Bureau, December 2026." },
  { id: 46, topic: "Government & Polity", difficulty: "Medium", question: "The 18th Pravasi Bharatiya Divas Convention in January 2025 was hosted in which Indian city?", options: ["Indore", "Bhubaneswar", "Varanasi", "Jaipur"], answer: 1, explanation: "The 18th Pravasi Bharatiya Divas Convention was held in Bhubaneswar, Odisha, in January 2025." },
  { id: 47, topic: "Government & Polity", difficulty: "Easy", question: "Who was the chief guest at India's 76th Republic Day celebrations in 2025?", options: ["Joko Widodo", "Prabowo Subianto", "Anwar Ibrahim", "Ferdinand Marcos Jr."], answer: 1, explanation: "Indonesian President Prabowo Subianto was the chief guest at the 2025 Republic Day celebrations." },
  { id: 48, topic: "Government & Polity", difficulty: "Medium", question: "In January 2025, the Union Cabinet approved the formation of which body to review central government employees' pay and allowances?", options: ["7th Finance Commission", "8th Central Pay Commission", "National Recruitment Board", "Central Wage Authority"], answer: 1, explanation: "The Union Cabinet approved the 8th Central Pay Commission in January 2025." },
  { id: 49, topic: "Government & Polity", difficulty: "Easy", question: "The 38th National Games in 2025 were hosted by which state?", options: ["Goa", "Uttarakhand", "Gujarat", "Assam"], answer: 1, explanation: "Uttarakhand hosted the 38th National Games in 2025." },
  { id: 50, topic: "Government & Polity", difficulty: "Hard", question: "Which statement best describes the focus of India's National Sports Policy 2025?", options: ["Restricting organised sport to elite institutions", "Building a broader sports ecosystem and strengthening India's sporting performance", "Replacing all state sports bodies with private leagues", "Focusing only on cricket infrastructure"], answer: 1, explanation: "The 2025 policy sets out a broader roadmap for participation, talent development, sports science, infrastructure and India's performance in international sport." },
  { id: 51, topic: "International Relations", difficulty: "Easy", question: "Which country held the G20 Presidency in 2025, the first African country to do so?", options: ["Egypt", "South Africa", "Nigeria", "Kenya"], answer: 1, explanation: "South Africa held the G20 Presidency in 2025, marking the first time an African nation held the role." },
  { id: 52, topic: "International Relations", difficulty: "Easy", question: "The 2025 G7 Leaders' Summit was hosted in which country?", options: ["Canada", "Italy", "Japan", "Germany"], answer: 0, explanation: "Canada hosted the 2025 G7 Summit in Kananaskis, Alberta." },
  { id: 53, topic: "International Relations", difficulty: "Medium", question: "The 2025 BRICS Summit was hosted by which country?", options: ["India", "Brazil", "Russia", "China"], answer: 1, explanation: "Brazil hosted the 2025 BRICS Summit in Rio de Janeiro." },
  { id: 54, topic: "International Relations", difficulty: "Medium", question: "Which country chaired ASEAN in 2025?", options: ["Thailand", "Malaysia", "Indonesia", "Vietnam"], answer: 1, explanation: "Malaysia held the ASEAN Chairmanship in 2025." },
  { id: 55, topic: "International Relations", difficulty: "Easy", question: "The 2025 AI Action Summit, co-chaired by India and France, took place in which city?", options: ["New Delhi", "Paris", "Geneva", "Singapore"], answer: 1, explanation: "The AI Action Summit was held in Paris in February 2025 and was co-chaired by India and France." },
  { id: 56, topic: "International Relations", difficulty: "Medium", question: "The 2025 United Nations Ocean Conference was held in which French city?", options: ["Marseille", "Nice", "Lyon", "Bordeaux"], answer: 1, explanation: "The third UN Ocean Conference took place in Nice, France, in June 2025." },
  { id: 57, topic: "International Relations", difficulty: "Easy", question: "Which Brazilian city hosted the 2025 UN Climate Change Conference, COP30?", options: ["Brasília", "Rio de Janeiro", "Belém", "São Paulo"], answer: 2, explanation: "COP30 was hosted in Belém, in Brazil's Pará state." },
  { id: 58, topic: "International Relations", difficulty: "Easy", question: "Expo 2025, themed around designing future society, was held in which Japanese city?", options: ["Tokyo", "Osaka", "Kyoto", "Nagoya"], answer: 1, explanation: "Expo 2025 was held in Osaka, Japan, on the artificial island of Yumeshima." },
  { id: 59, topic: "International Relations", difficulty: "Hard", question: "Which pairing of 2025 summit and host country is correct?", options: ["G20 — Brazil; BRICS — South Africa", "G20 — South Africa; BRICS — Brazil", "G7 — Japan; ASEAN — Indonesia", "COP30 — India; AI Action Summit — UAE"], answer: 1, explanation: "South Africa hosted the 2025 G20 Summit, while Brazil hosted the 2025 BRICS Summit." },
  { id: 60, topic: "Science & Technology", difficulty: "Easy", question: "Which satellite mission, launched in July 2025, is the first joint Earth-observation mission of NASA and ISRO?", options: ["NISAR", "AstroSat-2", "Mangalyaan-2", "RISAT-3"], answer: 0, explanation: "NISAR is a joint NASA–ISRO mission using dual-frequency radar to observe changes on Earth's land and ice surfaces." },
  { id: 61, topic: "Science & Technology", difficulty: "Medium", question: "Group Captain Shubhanshu Shukla travelled to the International Space Station in 2025 as part of which mission?", options: ["Artemis II", "Axiom Mission 4", "Crew-9", "Gaganyaan"], answer: 1, explanation: "Shubhanshu Shukla flew as mission pilot on Axiom Mission 4, becoming the first Indian to visit the ISS." },
  { id: 62, topic: "Science & Technology", difficulty: "Hard", question: "Which capability did ISRO's SpaDeX mission demonstrate, making India the fourth country to achieve this milestone?", options: ["Lunar sample return", "Autonomous in-space docking", "Human spaceflight to the Moon", "Reusable launch vehicle recovery"], answer: 1, explanation: "SpaDeX demonstrated satellite rendezvous and docking in low Earth orbit, an important capability for future complex space missions." },
  { id: 63, topic: "Science & Technology", difficulty: "Medium", question: "The GSLV-F15/NVS-02 launch in January 2025 marked which milestone for India's spaceport at Sriharikota?", options: ["50th launch", "75th launch", "100th launch", "150th launch"], answer: 2, explanation: "The mission marked the 100th launch from the Satish Dhawan Space Centre at Sriharikota." },
  { id: 64, topic: "Awards & Honours", difficulty: "Easy", question: "Who received the 2025 Nobel Peace Prize?", options: ["Nihon Hidankyo", "María Corina Machado", "António Guterres", "Volodymyr Zelenskyy"], answer: 1, explanation: "María Corina Machado of Venezuela received the 2025 Nobel Peace Prize for her work promoting democratic rights." },
  { id: 65, topic: "Sports", difficulty: "Easy", question: "Which team won the ICC Men's Champions Trophy 2025?", options: ["Australia", "New Zealand", "India", "South Africa"], answer: 2, explanation: "India won the 2025 ICC Men's Champions Trophy, defeating New Zealand in the final." },
  { id: 66, topic: "Sports", difficulty: "Easy", question: "Which country won its first ICC Women's Cricket World Cup title in 2025?", options: ["Australia", "England", "India", "South Africa"], answer: 2, explanation: "India won its first ICC Women's Cricket World Cup title in November 2025." },
  { id: 67, topic: "Sports", difficulty: "Medium", question: "India won the inaugural Kho Kho World Cup in 2025 in which categories?", options: ["Men only", "Women only", "Both men's and women's", "Mixed teams only"], answer: 2, explanation: "India won both the men's and women's titles at the inaugural Kho Kho World Cup in 2025." },
  { id: 68, topic: "Sports", difficulty: "Medium", question: "Which major international title did India win for the first time in 2025, according to the year's sports review?", options: ["Squash World Cup", "Thomas Cup", "Davis Cup", "Rugby World Cup"], answer: 0, explanation: "India won its first-ever Squash World Cup title in 2025." },
  { id: 69, topic: "Environment & Climate", difficulty: "Easy", question: "Which country hosted World Environment Day 2025, whose campaign focused on ending plastic pollution?", options: ["India", "Republic of Korea", "Brazil", "Kenya"], answer: 1, explanation: "The Republic of Korea hosted World Environment Day 2025, with a global focus on ending plastic pollution." },
  { id: 70, topic: "Economy & Banking", difficulty: "Medium", question: "Who took charge as the 26th Governor of the Reserve Bank of India in December 2024?", options: ["Shaktikanta Das", "Sanjay Malhotra", "Tuhin Kanta Pandey", "Urjit Patel"], answer: 1, explanation: "Sanjay Malhotra took charge as the 26th RBI Governor on 11 December 2024." },
  { id: 71, topic: "Reports & Indexes", difficulty: "Medium", question: "What was India's rank in the Global Innovation Index 2025 published by WIPO?", options: ["28th", "38th", "48th", "58th"], answer: 1, explanation: "India ranked 38th in the Global Innovation Index 2025 and remained the top-performing lower middle-income economy." },
  { id: 72, topic: "Appointments & Institutions", difficulty: "Medium", question: "Who assumed charge as the 26th Chief Election Commissioner of India in February 2025?", options: ["Rajiv Kumar", "Gyanesh Kumar", "Sukhbir Singh Sandhu", "Arun Goel"], answer: 1, explanation: "Gyanesh Kumar assumed charge as the 26th Chief Election Commissioner on 19 February 2025." },
  { id: 73, topic: "Important Days & Themes", difficulty: "Easy", question: "The United Nations designated 2025 as the International Year of which field?", options: ["Quantum Science and Technology", "Ocean Navigation", "Traditional Medicine", "Desert Agriculture"], answer: 0, explanation: "The UN General Assembly proclaimed 2025 the International Year of Quantum Science and Technology." },
  { id: 74, topic: "Important Days & Themes", difficulty: "Medium", question: "The United Nations also designated 2025 as the International Year of which theme?", options: ["Cooperatives", "Mountain Tourism", "Small Islands", "Polar Research"], answer: 0, explanation: "2025 was proclaimed the International Year of Cooperatives, highlighting cooperatives' contribution to sustainable development." },
  { id: 75, topic: "India & States", difficulty: "Easy", question: "The Maha Kumbh held in 2025 took place in which city?", options: ["Haridwar", "Prayagraj", "Nashik", "Ujjain"], answer: 1, explanation: "The 2025 Maha Kumbh was held in Prayagraj, Uttar Pradesh, at the Triveni Sangam." },
  { id: 76, topic: "International Relations", difficulty: "Hard", question: "Which statement about the 2025 G20 Presidency is correct?", options: ["South Africa held it under the theme Solidarity, Equality, Sustainability", "Brazil held it for the second consecutive year", "India held it for the third time", "Japan held it for the first time"], answer: 0, explanation: "South Africa's 2025 G20 Presidency used the theme 'Solidarity, Equality, Sustainability'." },
  { id: 77, topic: "Science & Technology", difficulty: "Hard", question: "NISAR carries radar instruments operating in which two frequency bands?", options: ["X-band and C-band", "L-band and S-band", "Ka-band and Ku-band", "VHF and UHF"], answer: 1, explanation: "NISAR combines NASA's L-band radar and ISRO's S-band radar for all-weather Earth observation." },
  { id: 78, topic: "Sports", difficulty: "Hard", question: "Which Indian cricketer was named Player of the Tournament at the ICC Women's Cricket World Cup 2025?", options: ["Smriti Mandhana", "Deepti Sharma", "Shafali Verma", "Harmanpreet Kaur"], answer: 1, explanation: "Deepti Sharma was named Player of the Tournament at the 2025 ICC Women's Cricket World Cup." },
  { id: 79, topic: "Appointments & Institutions", difficulty: "Medium", question: "Who took charge as Chairman of SEBI on 1 March 2025?", options: ["Madhabi Puri Buch", "Tuhin Kanta Pandey", "Sanjay Malhotra", "Ajay Tyagi"], answer: 1, explanation: "Tuhin Kanta Pandey took charge as Chairman of the Securities and Exchange Board of India on 1 March 2025." },
  { id: 80, topic: "Defence & Security", difficulty: "Medium", question: "Which of the following was commissioned as the lead ship of India's Project 17A stealth frigate class in January 2025?", options: ["INS Surat", "INS Nilgiri", "INS Vaghsheer", "INS Arnala"], answer: 1, explanation: "INS Nilgiri, the lead ship of the Project 17A stealth frigate class, was commissioned on 15 January 2025." },
  { id: 81, topic: "Government Schemes", difficulty: "Easy", question: "The Prime Minister Dhan-Dhaanya Krishi Yojana, approved in July 2025, is designed to cover how many districts?", options: ["50", "75", "100", "150"], answer: 2, explanation: "The scheme covers 100 districts and focuses on improving agricultural productivity and allied infrastructure." },
  { id: 82, topic: "Government Schemes", difficulty: "Hard", question: "Which combination correctly describes the Prime Minister Dhan-Dhaanya Krishi Yojana?", options: ["100 districts; agriculture and allied sectors; convergence of existing schemes", "500 cities; urban transport; metro expansion", "50 districts; coastal tourism; port development", "All districts; school education; digital classrooms"], answer: 0, explanation: "The scheme targets 100 districts with agricultural challenges and converges existing programmes to improve productivity, crop diversification, storage, irrigation and credit access." }
];

const EXAMS: string[] = [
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

function shuffled<T,>(items: T[]) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export default function DailyQuiz() {
  const [exam, setExam] = useState(EXAMS[0]);
  const [topic, setTopic] = useState("All current-affairs topics");
  const [difficulty, setDifficulty] = useState("All levels");
  const [count, setCount] = useState(10);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [submitted, setSubmitted] = useState(false);
  const [started, setStarted] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);

  const available = useMemo(() => BANK.filter(q =>
    (topic === "All current-affairs topics" || q.topic === topic) &&
    (difficulty === "All levels" || q.difficulty === difficulty)
  ), [topic, difficulty]);
  const maxAvailable = available.length;
  const score = questions.reduce((total, q) => total + (answers[q.id] === q.answer ? 1 : 0), 0);
  const currentQuestion = questions[currentIndex];

  function startQuiz() {
    const selected = shuffled(available).slice(0, Math.min(count, available.length));
    setQuestions(selected);
    setAnswers({});
    setSubmitted(false);
    setCurrentIndex(0);
    setRevealed(false);
    setStarted(true);
  }

  function backToSetup() {
    setStarted(false);
    setQuestions([]);
    setAnswers({});
    setSubmitted(false);
    setCurrentIndex(0);
    setRevealed(false);
  }

  function submitCurrent() {
    if (currentQuestion && answers[currentQuestion.id] !== undefined) setRevealed(true);
  }

  function nextQuestion() {
    if (currentIndex < questions.length - 1) {
      setCurrentIndex(index => index + 1);
      setRevealed(false);
    } else {
      setSubmitted(true);
    }
  }

  return (
    <main className="min-h-screen bg-[#f7f5f0] text-[#171717]">
      <div className="mx-auto max-w-4xl px-5 py-9 sm:px-8 sm:py-12">
        <header className="border-b-2 border-[#171717] pb-6">
          <p className="text-[10px] font-bold uppercase tracking-[.22em] text-[#a3292e]">WorldBrief · Learn with the news</p>
          <h1 className="mt-3 font-serif text-5xl tracking-[-.05em] sm:text-6xl">Daily Quiz</h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-[#77736d]">Exam-focused current affairs practice with broader coverage, deeper questions and explanations.</p>
        </header>

        {!started ? (
          <>
            <section className="mt-7 border border-[#d8d4cc] bg-white p-5 sm:p-7">
              <p className="text-[10px] font-bold uppercase tracking-[.18em] text-[#a3292e]">Set up your practice</p>
              <h2 className="mt-2 font-serif text-2xl sm:text-3xl">Your current-affairs quiz.</h2>
              <div className="mt-6 grid gap-4 sm:grid-cols-2">
                <label className="grid gap-2 text-xs font-bold uppercase tracking-wide text-[#625f59]">Select exam
                  <select value={exam} onChange={e => setExam(e.target.value)} className="h-12 border border-[#c9c4bb] bg-[#faf9f6] px-3 text-sm font-normal normal-case tracking-normal text-[#171717]">
                    {EXAMS.map(item => <option key={item}>{item}</option>)}
                  </select>
                </label>
                <label className="grid gap-2 text-xs font-bold uppercase tracking-wide text-[#625f59]">Select current-affairs topic
                  <select value={topic} onChange={e => { setTopic(e.target.value); setCount(5); }} className="h-12 border border-[#c9c4bb] bg-[#faf9f6] px-3 text-sm font-normal normal-case tracking-normal text-[#171717]">
                    <option>All current-affairs topics</option>
                    {Array.from(new Set(BANK.map(q => q.topic))).sort().map(item => <option key={item}>{item}</option>)}
                  </select>
                </label>
                <label className="grid gap-2 text-xs font-bold uppercase tracking-wide text-[#625f59]">Difficulty
                  <select value={difficulty} onChange={e => { setDifficulty(e.target.value); setCount(5); }} className="h-12 border border-[#c9c4bb] bg-[#faf9f6] px-3 text-sm font-normal normal-case tracking-normal text-[#171717]">
                    <option>All levels</option><option>Easy</option><option>Medium</option><option>Hard</option>
                  </select>
                </label>
                <label className="grid gap-2 text-xs font-bold uppercase tracking-wide text-[#625f59]">Number of questions
                  <input type="number" inputMode="numeric" min={1} max={maxAvailable} step={1} value={count} onChange={e => setCount(Math.max(1, Math.min(maxAvailable || 1, Number(e.target.value) || 1)))} className="h-12 w-full border border-[#c9c4bb] bg-[#faf9f6] px-3 text-sm font-normal normal-case tracking-normal text-[#171717]" />
                  <span className="text-[11px] font-normal normal-case tracking-normal text-[#77736d]">Choose 1 to {maxAvailable} available questions.</span>
                </label>
              </div>
              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#e2ded6] pt-4">
                <p className="text-xs leading-5 text-[#77736d]">{maxAvailable} current-affairs questions available for this topic and difficulty.</p>
                <button onClick={startQuiz} disabled={maxAvailable < 1 || count < 1 || count > maxAvailable} className="bg-[#a3292e] px-6 py-3 text-sm font-bold text-white disabled:opacity-40">Start quiz →</button>
              </div>
            </section>
            <section className="mt-4 border border-[#d8d4cc] bg-[#eeece6] p-4 text-xs leading-5 text-[#625f59]">
              <strong className="text-[#171717]">Current scope:</strong> This quiz contains current-affairs event questions only. Exam choices are limited to exams where current affairs / general awareness is part of preparation. JEE Main, NEET and GATE are intentionally excluded. Questions are practice material, not official PYQs or guaranteed predictions. Revise fresh monthly updates and official notifications too.
            </section>
          </>
        ) : (
          <>
            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border border-[#d8d4cc] bg-[#eeece6] p-4">
              <div><p className="text-[10px] font-bold uppercase tracking-[.16em] text-[#a3292e]">{exam} · Current Affairs</p><p className="mt-1 text-sm text-[#625f59]">{questions.length} questions · {topic} · {difficulty}</p></div>
              <button onClick={backToSetup} className="border border-[#171717] px-4 py-2 text-xs font-bold">Change settings</button>
            </div>
            <div className="mt-6 flex items-center justify-between text-xs text-[#77736d]"><span>{submitted ? "Round complete" : "Your progress"}</span><span>{Object.keys(answers).length}/{questions.length} answered</span></div>
            <div className="mt-2 h-1.5 bg-[#e2ded6]"><div className="h-full bg-[#a3292e] transition-all" style={{ width: `${questions.length ? (submitted ? 100 : (currentIndex + (revealed ? 1 : 0)) / questions.length * 100) : 0}%` }} /></div>

            {!submitted && currentQuestion && (
              <section className="mt-7 border border-[#d8d4cc] bg-white p-5 sm:p-7">
                <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-[10px] font-bold uppercase tracking-[.16em] text-[#a3292e]">Question {currentIndex + 1} of {questions.length} · {currentQuestion.topic}</p><span className="text-[10px] text-[#77736d]">{currentQuestion.difficulty}</span></div>
                <h2 className="mt-5 font-serif text-xl leading-snug sm:text-2xl">{currentQuestion.question}</h2>
                <div className="mt-5 grid gap-2 sm:grid-cols-2">
                  {currentQuestion.options.map((option, i) => {
                    const chosen = answers[currentQuestion.id] === i;
                    const correct = currentQuestion.answer === i;
                    const style = revealed && correct ? "border-[#3b7652] bg-[#edf5ef]" : revealed && chosen && !correct ? "border-[#a3292e] bg-[#f8eeee]" : chosen ? "border-[#a3292e] bg-[#f7eeee]" : "border-[#e2ded6] bg-[#faf9f6]";
                    return <button key={option} disabled={revealed} onClick={() => setAnswers(old => ({ ...old, [currentQuestion.id]: i }))} className={`min-h-12 border p-3 text-left text-sm ${style}`}><span className="mr-2 font-bold text-[#a3292e]">{String.fromCharCode(65 + i)}.</span>{option}{revealed && correct ? " ✓" : ""}</button>;
                  })}
                </div>
                {revealed && <div className="mt-5 border-t border-[#e2ded6] pt-4"><p className="text-xs font-bold text-[#3b7652]">Correct answer: {currentQuestion.options[currentQuestion.answer]}</p><p className="mt-1 text-sm leading-6 text-[#625f59]">{currentQuestion.explanation}</p></div>}
                {!revealed ? (
                  <button disabled={answers[currentQuestion.id] === undefined} onClick={submitCurrent} className="mt-6 w-full bg-[#a3292e] px-5 py-4 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-40">Submit answer</button>
                ) : (
                  <button onClick={nextQuestion} className="mt-6 w-full bg-[#a3292e] px-5 py-4 text-sm font-bold text-white">{currentIndex === questions.length - 1 ? "Finish quiz" : "Next question →"}</button>
                )}
              </section>
            )}

            {submitted && (
              <section className="mt-6 border-2 border-[#171717] bg-[#eeece6] p-6">
                <p className="text-[10px] font-bold uppercase tracking-[.18em] text-[#a3292e]">Your result</p>
                <p className="mt-2 font-serif text-5xl">{score}<span className="text-2xl text-[#77736d]"> / {questions.length}</span></p>
                <p className="mt-2 text-sm text-[#625f59]">{score === questions.length ? "Excellent work." : score >= Math.ceil(questions.length * .7) ? "Good progress. Review the explanations to strengthen your knowledge." : "Keep practising. Read each explanation and try another round."}</p>
                <button onClick={backToSetup} className="mt-5 border border-[#171717] px-5 py-3 text-sm font-bold">Create another quiz</button>
              </section>
            )}
          </>
        )}
        <footer className="mt-10 border-t border-[#d8d4cc] pt-5 text-xs leading-5 text-[#77736d]">Every question in this section is about a current-affairs event. Questions are shuffled for each round. Answers are checked one at a time, with an explanation before moving to the next question. This practice bank is organised around recurring exam-relevant current-affairs areas. It is not an official PYQ set or a guarantee of future questions.</footer>
      </div>
    </main>
  );
}
