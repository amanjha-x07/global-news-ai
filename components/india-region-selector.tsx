"use client";

import { useMemo, useState } from "react";
import Link from "next/link";

const regions: Record<string, string[]> = {
  "Madhya Pradesh": ["Bhopal","Indore","Jabalpur","Gwalior","Ujjain","Sagar","Rewa","Satna"],
  "Maharashtra": ["Mumbai","Pune","Nagpur","Nashik","Thane","Aurangabad"],
  "Uttar Pradesh": ["Lucknow","Kanpur","Varanasi","Prayagraj","Agra","Noida","Ghaziabad","Gorakhpur"],
  "Rajasthan": ["Jaipur","Jodhpur","Udaipur","Kota","Ajmer","Bikaner"],
  "Gujarat": ["Ahmedabad","Surat","Vadodara","Rajkot","Gandhinagar"],
  "Bihar": ["Patna","Gaya","Bhagalpur","Muzaffarpur","Darbhanga"],
  "Delhi": ["New Delhi","Central Delhi","South Delhi","North Delhi","West Delhi","East Delhi"],
  "Karnataka": ["Bengaluru","Mysuru","Mangaluru","Hubballi","Belagavi"],
  "Tamil Nadu": ["Chennai","Coimbatore","Madurai","Tiruchirappalli","Salem"],
  "West Bengal": ["Kolkata","Howrah","Siliguri","Durgapur","Asansol"],
  "Telangana": ["Hyderabad","Warangal","Nizamabad","Karimnagar"],
  "Andhra Pradesh": ["Visakhapatnam","Vijayawada","Guntur","Tirupati","Nellore"],
  "Kerala": ["Thiruvananthapuram","Kochi","Kozhikode","Thrissur","Kollam"],
  "Punjab": ["Ludhiana","Amritsar","Jalandhar","Patiala","Bathinda"],
  "Haryana": ["Gurugram","Faridabad","Panipat","Ambala","Hisar"],
  "Odisha": ["Bhubaneswar","Cuttack","Rourkela","Puri","Sambalpur"],
  "Jharkhand": ["Ranchi","Jamshedpur","Dhanbad","Bokaro","Deoghar"],
  "Chhattisgarh": ["Raipur","Bilaspur","Durg","Bhilai","Korba"],
  "Assam": ["Guwahati","Dibrugarh","Silchar","Jorhat","Tezpur"],
  "Uttarakhand": ["Dehradun","Haridwar","Haldwani","Rishikesh","Roorkee"],
  "Himachal Pradesh": ["Shimla","Dharamshala","Manali","Solan","Mandi"],
  "Jammu and Kashmir": ["Srinagar","Jammu","Anantnag","Baramulla"],
  "Goa": ["Panaji","Margao","Vasco da Gama","Mapusa"],
  "Tripura": ["Agartala","Udaipur","Dharmanagar"],
  "Meghalaya": ["Shillong","Tura","Jowai"],
  "Manipur": ["Imphal","Thoubal","Churachandpur"],
  "Nagaland": ["Kohima","Dimapur","Mokokchung"],
  "Arunachal Pradesh": ["Itanagar","Naharlagun","Pasighat"],
  "Mizoram": ["Aizawl","Lunglei","Champhai"],
  "Sikkim": ["Gangtok","Namchi","Gyalshing"],
  "Andaman and Nicobar Islands": ["Port Blair"],
  "Chandigarh": ["Chandigarh"],
  "Dadra and Nagar Haveli and Daman and Diu": ["Daman","Silvassa"],
  "Lakshadweep": ["Kavaratti"],
  "Puducherry": ["Puducherry","Karaikal","Mahe","Yanam"]
};

export default function IndiaRegionSelector() {
  const [state, setState] = useState("Madhya Pradesh");
  const [city, setCity] = useState("Bhopal");
  const cities = useMemo(() => regions[state] ?? [], [state]);
  const href = `/city-news?state=${encodeURIComponent(state)}&city=${encodeURIComponent(city)}`;

  return (
    <section className="my-8 border border-[#d8d4cc] bg-white p-5 sm:p-7">
      <p className="text-[10px] font-bold uppercase tracking-[.2em] text-[#a3292e]">Choose your local edition</p>
      <h2 className="mt-2 font-serif text-2xl sm:text-3xl">Your State & City</h2>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-[#77736d]">Select a state and city to open the corresponding local news desk. Bhopal is preselected as a starting example; change it to your area.</p>
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <label className="grid gap-2 text-sm font-semibold text-[#38352f]">
          State / Union Territory
          <select value={state} onChange={e => { setState(e.target.value); setCity(regions[e.target.value]?.[0] ?? ""); }} className="min-h-12 rounded-lg border border-[#c9c4bb] bg-[#f7f5f0] px-3 text-sm">
            {Object.keys(regions).sort().map(name => <option key={name} value={name}>{name}</option>)}
          </select>
        </label>
        <label className="grid gap-2 text-sm font-semibold text-[#38352f]">
          City / Local area
          <select value={city} onChange={e => setCity(e.target.value)} className="min-h-12 rounded-lg border border-[#c9c4bb] bg-[#f7f5f0] px-3 text-sm">
            {cities.map(name => <option key={name} value={name}>{name}</option>)}
          </select>
        </label>
      </div>
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#e5e1d9] pt-4">
        <p className="text-sm text-[#625f59]">Selected edition: <strong className="text-[#171717]">{city}, {state}</strong></p>
        <Link href={href} className="inline-flex rounded-full bg-[#a3292e] px-5 py-3 text-sm font-bold text-white hover:bg-[#842126]">Open local news desk ↗</Link>
      </div>
      <p className="mt-3 text-xs leading-5 text-[#77736d]">Local news availability depends on connected sources. Selecting a location does not imply live coverage is already available.</p>
    </section>
  );
}
