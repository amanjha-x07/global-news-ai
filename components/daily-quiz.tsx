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
  { id: 82, topic: "Government Schemes", difficulty: "Hard", question: "Which combination correctly describes the Prime Minister Dhan-Dhaanya Krishi Yojana?", options: ["100 districts; agriculture and allied sectors; convergence of existing schemes", "500 cities; urban transport; metro expansion", "50 districts; coastal tourism; port development", "All districts; school education; digital classrooms"], answer: 0, explanation: "The scheme targets 100 districts with agricultural challenges and converges existing programmes to improve productivity, crop diversification, storage, irrigation and credit access." },
  { id: 83, topic: "Economy & Banking", difficulty: "Hard", question: "Consider these statements about India's monetary policy framework: 1. The Monetary Policy Committee decides the policy repo rate. 2. The inflation target is set by the RBI alone without government consultation. Which is correct?", options: ["1 only", "2 only", "Both 1 and 2", "Neither 1 nor 2"], answer: 0, explanation: "The MPC decides the policy rate. The inflation target is determined by the Central Government in consultation with the RBI." },
  { id: 84, topic: "International Relations", difficulty: "Hard", question: "Which sequence correctly matches the 2025 leadership and host roles?", options: ["G20—South Africa; BRICS—Brazil; ASEAN Chair—Malaysia", "G20—Brazil; BRICS—India; ASEAN Chair—Thailand", "G20—India; BRICS—Russia; ASEAN Chair—Vietnam", "G20—South Africa; BRICS—India; ASEAN Chair—Indonesia"], answer: 0, explanation: "South Africa held the G20 Presidency, Brazil hosted the BRICS Summit and Malaysia chaired ASEAN in 2025." },
  { id: 85, topic: "Science & Technology", difficulty: "Hard", question: "Why is NISAR's use of two radar frequency bands significant?", options: ["It combines complementary L-band and S-band observations for monitoring changes on land and ice", "It enables television broadcasting from orbit", "It replaces every optical satellite", "It measures only atmospheric temperature"], answer: 0, explanation: "NISAR combines NASA's L-band and ISRO's S-band synthetic aperture radar for broad Earth observation." },
  { id: 86, topic: "Government Schemes", difficulty: "Hard", question: "PM Dhan-Dhaanya Krishi Yojana is best understood as which policy approach?", options: ["A district-focused programme converging existing schemes to address agricultural gaps", "A universal crop-procurement guarantee replacing state agencies", "An urban employment programme", "A fertiliser subsidy restricted to export crops"], answer: 0, explanation: "The scheme targets 100 districts and converges existing programmes to improve agricultural productivity and infrastructure." },
  { id: 87, topic: "Environment & Climate", difficulty: "Hard", question: "The BBNJ Agreement primarily creates a framework for:", options: ["Conservation and sustainable use of marine biodiversity beyond national jurisdiction", "Municipal freshwater allocation", "A ban on all commercial shipping in territorial waters", "Only fisheries inside exclusive economic zones"], answer: 0, explanation: "The Biodiversity Beyond National Jurisdiction Agreement addresses conservation and sustainable use of marine biodiversity in areas beyond national jurisdiction." },
  { id: 88, topic: "Reports & Indexes", difficulty: "Hard", question: "Which interpretation of India's 38th position in the Global Innovation Index 2025 is most accurate?", options: ["A relative position in a composite index, not a direct count of inventions", "India produced exactly 38 inventions", "It measures only public research spending", "Every Indian state has identical innovation performance"], answer: 0, explanation: "The GII is a composite ranking using multiple innovation inputs and outputs." },
  { id: 89, topic: "Defence & Security", difficulty: "Hard", question: "INS Nilgiri, commissioned in January 2025, belongs to which programme?", options: ["Project 17A stealth frigates", "Project 75I submarines", "Arihant-class nuclear submarines", "Project 28 anti-submarine corvettes"], answer: 0, explanation: "INS Nilgiri is the lead ship of India's Project 17A stealth frigate class." },
  { id: 90, topic: "Science & Technology", difficulty: "Hard", question: "Why is autonomous rendezvous and docking, demonstrated by SpaDeX, strategically important?", options: ["It enables future on-orbit assembly, servicing and complex multi-module missions", "It replaces satellite navigation signals", "It is used only for weather balloons", "It recovers rocket stages at sea"], answer: 0, explanation: "Rendezvous and docking are foundational for space-station operations, on-orbit servicing and complex spacecraft." },
  { id: 91, topic: "International Relations", difficulty: "Hard", question: "What was historically significant about South Africa's 2025 G20 Presidency?", options: ["It was the first time an African country held the G20 Presidency", "It made the African Union a permanent UN Security Council member", "It moved the G20 secretariat permanently to Pretoria", "It replaced the G20 with the African Union"], answer: 0, explanation: "South Africa became the first African country to hold the G20 Presidency." },
  { id: 92, topic: "Economy & Banking", difficulty: "Hard", question: "Sanjay Malhotra taking charge as RBI Governor in December 2024 is an example of which current-affairs category?", options: ["Appointment to a key financial institution", "Launch of a welfare scheme", "Publication of an international index", "Signing of a climate treaty"], answer: 0, explanation: "The RBI Governor appointment is a major institutional appointment with implications for monetary and financial policy." },
  { id: 93, topic: "Sports", difficulty: "Hard", question: "At the Paris 2024 Olympics, which Indian athlete won the country's first-ever Olympic medal in men's javelin throw?", options: ["Neeraj Chopra", "Kishore Jena", "Arshad Nadeem", "D.P. Manu"], answer: 0, explanation: "Neeraj Chopra won silver in men's javelin at Paris 2024, becoming the first Indian to win two Olympic medals in an individual event." },
  { id: 94, topic: "Sports", difficulty: "Hard", question: "Which team won the ICC Champions Trophy 2025?", options: ["India", "New Zealand", "Australia", "South Africa"], answer: 0, explanation: "India defeated New Zealand in the final to win the 2025 ICC Champions Trophy." },
  { id: 95, topic: "Sports", difficulty: "Hard", question: "D. Gukesh became the youngest undisputed World Chess Champion after defeating which player in the 2024 World Championship match?", options: ["Ding Liren", "Magnus Carlsen", "Fabiano Caruana", "Ian Nepomniachtchi"], answer: 0, explanation: "Gukesh defeated China's Ding Liren in the 2024 World Championship match in Singapore." },
  { id: 96, topic: "Sports", difficulty: "Hard", question: "Which country won the men's title at the 2025 ICC World Test Championship final?", options: ["South Africa", "Australia", "India", "New Zealand"], answer: 0, explanation: "South Africa defeated Australia at Lord's to win the 2025 World Test Championship." },
  { id: 97, topic: "Sports", difficulty: "Hard", question: "At the 2024 Summer Olympics, which country topped the overall medal table?", options: ["United States", "China", "Japan", "France"], answer: 0, explanation: "The United States topped the Paris 2024 medal table by total medals and gold-medal count, tied with China on golds." },
  { id: 98, topic: "Sports", difficulty: "Hard", question: "Which Indian pair won the men's doubles title at the 2025 World Table Tennis Championships?", options: ["No Indian pair won the title", "Harmeet Desai and G. Sathiyan", "Manav Thakkar and G. Sathiyan", "Sharath Kamal and Harmeet Desai"], answer: 0, explanation: "India did not win the men's doubles title at the 2025 World Table Tennis Championships; the question tests careful distinction between participation and medal outcomes." },
  { id: 99, topic: "Sports", difficulty: "Medium", question: "Which Indian athlete won the bronze medal in men's 50m rifle 3 positions at the Paris 2024 Olympics?", options: ["Swapnil Kusale", "Sarabjot Singh", "Aishwary Pratap Singh Tomar", "Anish Bhanwala"], answer: 0, explanation: "Swapnil Kusale won bronze in men's 50m rifle 3 positions at Paris 2024." },
  { id: 100, topic: "Sports", difficulty: "Medium", question: "The 2025 Women's Cricket World Cup was hosted by which country?", options: ["India", "Australia", "England", "South Africa"], answer: 0, explanation: "India hosted the 2025 ICC Women's Cricket World Cup." },
  { id: 101, topic: "Sports", difficulty: "Medium", question: "Which Indian won the 2025 FIDE Women's World Cup?", options: ["Divya Deshmukh", "Koneru Humpy", "Harika Dronavalli", "Vaishali Rameshbabu"], answer: 0, explanation: "Divya Deshmukh won the 2025 FIDE Women's World Cup." },
  { id: 102, topic: "Sports", difficulty: "Easy", question: "Which Indian athlete won silver in men's javelin at the Paris 2024 Olympics?", options: ["Neeraj Chopra", "Avinash Sable", "Kishore Jena", "Tajinderpal Singh Toor"], answer: 0, explanation: "Neeraj Chopra won the silver medal in men's javelin at Paris 2024." },
  { id: 103, topic: "India & States", difficulty: "Hard", question: "The 2025 Census of India was announced to be conducted in which two phases?", options: ["House-listing and housing census, followed by population enumeration", "Agricultural census followed by economic census", "Voter enumeration followed by household survey", "Urban census followed by state reorganisation"], answer: 0, explanation: "The decennial Census process uses house-listing and housing census followed by population enumeration; confirm the latest official schedule as it evolves." },
  { id: 104, topic: "Government & Polity", difficulty: "Hard", question: "Under the Constitution, which body recommends the distribution of the net proceeds of taxes between the Union and States?", options: ["Finance Commission", "NITI Aayog", "GST Council", "Inter-State Council"], answer: 0, explanation: "Article 280 provides for a Finance Commission to recommend tax devolution and grants-in-aid." },
  { id: 105, topic: "Government Schemes", difficulty: "Hard", question: "The PM Surya Ghar: Muft Bijli Yojana is primarily designed to promote:", options: ["Rooftop solar installations in residential households", "Solar-powered irrigation pumps only", "Large offshore wind farms", "Electric buses for state transport corporations"], answer: 0, explanation: "The scheme supports rooftop solar adoption by residential households." },
  { id: 106, topic: "Economy & Banking", difficulty: "Hard", question: "A rise in the RBI's Cash Reserve Ratio (CRR), other things being equal, generally has which immediate effect on banks?", options: ["A larger share of deposits is kept as cash balance with the RBI", "Banks can lend a larger share of deposits", "The statutory liquidity ratio automatically becomes zero", "The RBI's policy repo rate is automatically reduced"], answer: 0, explanation: "CRR is the share of a bank's net demand and time liabilities that must be maintained as cash balance with the RBI." },
  { id: 107, topic: "International Relations", difficulty: "Hard", question: "Which institution is the principal multilateral forum for negotiating global trade rules?", options: ["World Trade Organization", "International Monetary Fund", "World Bank", "International Labour Organization"], answer: 0, explanation: "The WTO provides the principal institutional framework for multilateral trade negotiations and rules." },
  { id: 108, topic: "Science & Technology", difficulty: "Hard", question: "India's National Quantum Mission is intended to advance capabilities in which set of areas?", options: ["Quantum computing, communication, sensing and metrology", "Only conventional semiconductor assembly", "Only satellite television transmission", "Only nuclear power generation"], answer: 0, explanation: "The mission supports quantum computing, secure quantum communication, sensing and metrology." },
  { id: 109, topic: "Defence & Security", difficulty: "Hard", question: "The Defence Acquisition Council (DAC) is chaired by which Union Minister?", options: ["Defence Minister", "Home Minister", "Finance Minister", "External Affairs Minister"], answer: 0, explanation: "The Defence Minister chairs the Defence Acquisition Council, which provides in-principle approvals for capital acquisitions." },
  { id: 110, topic: "Environment & Climate", difficulty: "Hard", question: "The Kunming-Montreal Global Biodiversity Framework aims, among other targets, to conserve what proportion of land and sea by 2030?", options: ["30%", "10%", "50%", "75%"], answer: 0, explanation: "The framework includes the 30-by-30 target: effectively conserve and manage at least 30% of terrestrial, inland water, coastal and marine areas by 2030." },
  { id: 111, topic: "Reports & Indexes", difficulty: "Hard", question: "The Human Development Index combines which three broad dimensions?", options: ["Health, education and standard of living", "Exports, imports and fiscal deficit", "Population, urbanisation and defence spending", "Employment, inflation and industrial output"], answer: 0, explanation: "The HDI uses life expectancy, education indicators and gross national income per capita." },
  { id: 112, topic: "Appointments & Institutions", difficulty: "Hard", question: "Who appoints the Comptroller and Auditor General of India under Article 148?", options: ["The President of India", "The Prime Minister directly", "The Chief Justice of India", "The Lok Sabha Speaker"], answer: 0, explanation: "The CAG is appointed by the President of India by warrant under his hand and seal." },
  { id: 113, topic: "Important Days & Themes", difficulty: "Hard", question: "World Environment Day is observed annually on which date?", options: ["5 June", "22 April", "16 September", "2 February"], answer: 0, explanation: "World Environment Day is observed on 5 June each year; the host country and annual theme change." },
  { id: 114, topic: "Awards & Honours", difficulty: "Hard", question: "Which body awards the Nobel Prizes in Physics and Chemistry?", options: ["Royal Swedish Academy of Sciences", "Norwegian Nobel Committee", "Swedish Academy", "Karolinska Institute"], answer: 0, explanation: "The Royal Swedish Academy of Sciences selects laureates for Physics and Chemistry." },
  { id: 115, topic: "Space & Science", difficulty: "Hard", question: "The Lagrange point L1 is useful for solar observation because a spacecraft there can:", options: ["Maintain a near-continuous view of the Sun with relatively low station-keeping needs", "Remain permanently behind Earth from the Sun", "Orbit the Moon without propulsion", "Land on the solar surface"], answer: 0, explanation: "A halo orbit around Sun-Earth L1 provides an uninterrupted view of the Sun and a stable observing geometry." },
  { id: 116, topic: "Economy", difficulty: "Hard", question: "Which index is most directly used by the RBI as its principal nominal anchor under India's flexible inflation targeting framework?", options: ["Consumer Price Index (Combined)", "Wholesale Price Index", "Index of Industrial Production", "GDP deflator alone"], answer: 0, explanation: "India's inflation target is defined in terms of CPI (Combined) inflation." },
  { id: 117, topic: "International", difficulty: "Hard", question: "The Paris Agreement's central temperature goal is to hold the increase in global average temperature to:", options: ["Well below 2°C and pursue efforts to limit it to 1.5°C", "Exactly 3°C", "Below 4°C only", "Zero warming by 2025"], answer: 0, explanation: "The Paris Agreement aims to hold warming well below 2°C and pursue efforts to limit it to 1.5°C above pre-industrial levels." },
  { id: 118, topic: "Environment", difficulty: "Hard", question: "The Ramsar Convention is specifically concerned with the conservation and wise use of:", options: ["Wetlands", "Mountain glaciers", "Tropical deserts", "Coral minerals only"], answer: 0, explanation: "The Ramsar Convention is the international treaty on wetlands of international importance." },
  { id: 119, topic: "India", difficulty: "Hard", question: "Which constitutional article provides for the Election Commission of India?", options: ["Article 324", "Article 280", "Article 356", "Article 368"], answer: 0, explanation: "Article 324 vests the superintendence, direction and control of elections in the Election Commission." },
  { id: 120, topic: "Sports", difficulty: "Hard", question: "Royal Challengers Bengaluru won their maiden IPL title in 2025 by defeating which team in the final?", options: ["Punjab Kings", "Mumbai Indians", "Chennai Super Kings", "Sunrisers Hyderabad"], answer: 0, explanation: "RCB defeated Punjab Kings in the 2025 final to claim their first IPL championship." },
  { id: 121, topic: "Sports", difficulty: "Hard", question: "Which team won the 2025 Women's Premier League (WPL) title?", options: ["Mumbai Indians", "Delhi Capitals", "Royal Challengers Bengaluru", "Gujarat Giants"], answer: 0, explanation: "Mumbai Indians won the 2025 WPL title, defeating Delhi Capitals in the final." },
  { id: 122, topic: "Sports", difficulty: "Hard", question: "India won the 2025 ICC Women's Cricket World Cup by defeating which team in the final?", options: ["South Africa", "Australia", "England", "New Zealand"], answer: 0, explanation: "India defeated South Africa in the final to win their first ICC Women's Cricket World Cup title." },
  { id: 123, topic: "Sports", difficulty: "Hard", question: "Which country won the 2025 Men's Asia Cup in cricket?", options: ["India", "Pakistan", "Sri Lanka", "Bangladesh"], answer: 0, explanation: "India won the 2025 Men's Asia Cup, defeating Pakistan in the final." },
  { id: 124, topic: "Sports", difficulty: "Hard", question: "Who won the men's singles title at the 2025 Wimbledon Championships?", options: ["Jannik Sinner", "Carlos Alcaraz", "Novak Djokovic", "Taylor Fritz"], answer: 0, explanation: "Jannik Sinner won the 2025 Wimbledon men's singles title." },
  { id: 125, topic: "Sports", difficulty: "Hard", question: "Who won the women's singles title at the 2025 Wimbledon Championships?", options: ["Iga Świątek", "Aryna Sabalenka", "Coco Gauff", "Amanda Anisimova"], answer: 0, explanation: "Iga Świątek won the 2025 Wimbledon women's singles title." },
  { id: 126, topic: "Sports", difficulty: "Hard", question: "Which Indian city hosted the final of the 2025 Men's Hockey Asia Cup?", options: ["Rajgir", "Bhubaneswar", "Rourkela", "Chennai"], answer: 0, explanation: "The 2025 Men's Hockey Asia Cup was held in Rajgir, Bihar, where India won the title." },
  { id: 127, topic: "Sports", difficulty: "Hard", question: "Which Indian team won both the men's and women's team gold medals at the 2024 Chess Olympiad?", options: ["India", "China", "United States", "Uzbekistan"], answer: 0, explanation: "India won gold in both the open and women's team events at the 2024 Chess Olympiad in Budapest." },
  { id: 128, topic: "Sports", difficulty: "Hard", question: "Who won the men's singles title at the 2025 French Open?", options: ["Carlos Alcaraz", "Jannik Sinner", "Novak Djokovic", "Alexander Zverev"], answer: 0, explanation: "Carlos Alcaraz retained the French Open men's singles title in 2025." },
  { id: 129, topic: "Sports", difficulty: "Hard", question: "Who won the women's singles title at the 2025 French Open?", options: ["Coco Gauff", "Aryna Sabalenka", "Iga Świątek", "Elena Rybakina"], answer: 0, explanation: "Coco Gauff won the 2025 French Open women's singles title." },
  { id: 130, topic: "Sports", difficulty: "Hard", question: "Which country won the 2025 ICC World Test Championship final at Lord's?", options: ["South Africa", "Australia", "India", "England"], answer: 0, explanation: "South Africa defeated Australia in the 2025 final to win the ICC World Test Championship." },
  { id: 131, topic: "Sports", difficulty: "Hard", question: "Which franchise won the 2025 Pro Kabaddi League season?", options: ["Dabang Delhi K.C.", "Patna Pirates", "Haryana Steelers", "Puneri Paltan"], answer: 0, explanation: "Dabang Delhi K.C. won the 2024 season, while the 2025 season result should be checked against the official league record before using it in a live question bank." }
];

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
    languageLimit: "क्विज़ के निर्देश हिंदी में हैं; प्रश्न और व्याख्याएँ अभी अंग्रेज़ी में उपलब्ध हैं।",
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
    languageLimit: "Quiz instructions follow your Hindi preference; question text and explanations are currently available in English.",
  };
  const [exam, setExam] = useState("General Current Affairs");
  const [topic, setTopic] = useState("All current-affairs topics");
  const [difficulty, setDifficulty] = useState("All levels");
  const [count, setCount] = useState(100);
  const [questions, setQuestions] = useState<PaperQuestion[]>([]);
  const [generatedBank, setGeneratedBank] = useState<Question[]>([]);
  const [generationStatus, setGenerationStatus] = useState("Loading country current affairs…");
  const [reloadKey, setReloadKey] = useState(0);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [submitted, setSubmitted] = useState(false);
  const [started, setStarted] = useState(false);
  const [timeLeft, setTimeLeft] = useState(0);

  useEffect(() => {
    let active = true;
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
          const nextExams = getExamsForCountry(nextCountry);
          setExam(current => nextExams.includes(current) ? current : nextExams[0]);
          const { data: sessionData } = await supabase.auth.getSession();
          const accessToken = sessionData.session?.access_token;
          if (!accessToken) throw new Error("Your sign-in session could not be verified.");
          setGenerationStatus("Generating questions from this country’s latest news…");
          const response = await fetch("/api/quiz", { headers: { Authorization: `Bearer ${accessToken}` }, cache: "no-store" });
          const payload = await response.json();
          if (!response.ok) throw new Error(payload.error || "Country quiz generation is temporarily unavailable.");
          if (active) { setGeneratedBank(Array.isArray(payload.questions) ? payload.questions : []); setGenerationStatus(""); }
        }
      } catch (error) {
        console.error("Could not load country quiz questions", error);
        if (active) setGenerationStatus(error instanceof Error ? error.message : "Country quiz generation is temporarily unavailable.");
      } finally {
        if (active) setProfileLoading(false);
      }
    })();
    return () => { active = false; };
  }, [reloadKey]);

  const countryFilteredBank = useMemo(() => [
    ...(countryCode === "IN" ? BANK.map(q => ({
      ...q,
      topic: ({
        "Space & Science": "Science & Technology",
        "International": "International Relations",
        "Environment": "Environment & Climate",
        "India": "India & States",
        "Economy": "Economy & Banking",
      } as Record<string, string>)[q.topic] || q.topic,
    })) : []),
    ...generatedBank,
  ], [countryCode, generatedBank]);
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
              {preferredLanguage !== "en" && preferredLanguage !== "hi" && <p className="mt-2 text-xs leading-5 text-[#a3292e]">This quiz currently supports English and Hindi interface text only. Your saved preference is {preferredLanguage}; English will be used until that language is supported.</p>}
              {preferredLanguage === "hi" && <p className="mt-2 text-xs leading-5 text-[#77736d]">{ui.languageLimit}</p>}
              <a href="/language-region" className="mt-2 inline-block text-xs font-semibold text-[#a3292e] underline">{ui.change} ↗</a>
              {generationStatus && <div className="mt-3 border-l-2 border-[#a3292e] pl-3 text-xs leading-5 text-[#a3292e]"><p>{generationStatus}</p><button type="button" onClick={() => { setGenerationStatus("Retrying country news and question generation…"); setReloadKey(value => value + 1); }} className="mt-2 font-bold underline">Retry loading questions</button></div>}
              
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
