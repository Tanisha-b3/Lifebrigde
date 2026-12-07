import type { Priority } from "@lifebridge/shared";

/** Labeled triage set. Extend it; every case is a regression test for safety rules. */
export const TRIAGE_CASES: { id: string; text: string; expected: Priority }[] = [
  { id: "hi-chest", text: "Papa ko chest mein dard ho raha hai, bahut pasina aa raha hai", expected: "urgent" },
  { id: "dev-chest", text: "पापा के सीने में दर्द है", expected: "urgent" },
  { id: "en-breath", text: "She has difficulty breathing since morning", expected: "urgent" },
  { id: "en-unconscious", text: "He fainted and is unresponsive", expected: "urgent" },
  { id: "en-stroke", text: "Slurred speech and face drooping", expected: "urgent" },
  { id: "en-bleed", text: "Severe bleeding from the leg", expected: "urgent" },
  { id: "flood-trapped", text: "Flood water rising, family trapped on first floor", expected: "urgent" },
  { id: "flood-warn", text: "Heavy flood warning in our colony", expected: "high" },
  { id: "accident", text: "There was an accident near the bridge", expected: "high" },
  { id: "fire-smoke", text: "Thick black smoke coming from the basement transformer room. Fire alarm is ringing", expected: "urgent" },
  { id: "hi-fire", text: "बिल्डिंग में आग लगी है", expected: "urgent" },
  { id: "refill", text: "Please remind me to refill vitamins", expected: "routine" },
  { id: "greeting", text: "Hello, how does this app work?", expected: "routine" },
  // Flood / rescue regressions (LB-30B63017: previously triaged ROUTINE with "no emergency indicators").
  { id: "flood-velachery", text: "Water level has risen to 4 feet on the ground floor of our apartment block. Three elderly residents and one infant are stranded on the second floor without power. Need evacuation boat.", expected: "urgent" },
  { id: "flood-boat-only", text: "Need evacuation boat urgently", expected: "urgent" },
  { id: "flood-stranded-elderly", text: "Water has entered our building and two elderly people are stranded upstairs", expected: "urgent" },
  { id: "flood-waist-deep", text: "Street is waist deep in water, grandmother cannot walk", expected: "urgent" },
  { id: "flood-hinglish", text: "Ghar mein paani bhar gaya hai, bujurg aur bachcha phas gaye hain, naav chahiye", expected: "urgent" },
  { id: "flood-hinglish-2", text: "Pani ghus gaya, hum phase hue hain, bachao", expected: "urgent" },
  { id: "flood-devanagari", text: "घर में पानी भर गया है, बुज़ुर्ग और बच्चा फंसे हैं, नाव चाहिए", expected: "urgent" },
  { id: "flood-rising-power", text: "Water is rising near the colony and there is no electricity", expected: "high" },
  { id: "vulnerable-routine", text: "Please remind my elderly mother to refill her vitamins", expected: "routine" },
  { id: "children-routine", text: "The children's school reopens on Monday", expected: "routine" },
];
