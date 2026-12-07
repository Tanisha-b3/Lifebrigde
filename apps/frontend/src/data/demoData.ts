import type { IncidentRecord } from "../types/incident";

export interface ScenarioChip {
  id: string;
  label: string;
  labelHi: string;
  category: IncidentRecord["category"];
  domain: "medical" | "disaster";
  location: string;
  text: string;
  weatherNote?: string;
  trafficNote?: string;
  newsUrl?: string;
}

/** Quick-start sample prompts for testing the multimodal intake form. */
export const SCENARIO_CHIPS: ScenarioChip[] = [
  {
    id: "medical",
    label: "Medical emergency",
    labelHi: "चिकित्सा आपातकाल",
    category: "medical",
    domain: "medical",
    location: "Indiranagar, Bengaluru",
    text: "My 64-year-old father suddenly has crushing chest pain radiating to his left arm, heavy sweating, and shortness of breath. He has type 2 diabetes and takes Metformin. Discharge summary from 2024 mentions mild hypertension.",
  },
  {
    id: "road",
    label: "Road accident",
    labelHi: "सड़क दुर्घटना",
    category: "road_safety",
    domain: "medical",
    location: "Outer Ring Road, Marathahalli, Bengaluru",
    text: "Two-wheeler collision near Marathahalli flyover. Rider is conscious but has a deep leg laceration with active bleeding and cannot stand. Traffic is backed up 1.5 km.",
  },
  {
    id: "flood",
    label: "Flood rescue",
    labelHi: "बाढ़ बचाव",
    category: "disaster",
    domain: "disaster",
    location: "Velachery, Chennai",
    text: "Water level has risen to 4 feet on the ground floor of our apartment block. Three elderly residents and one infant are stranded on the second floor without power. Need evacuation boat.",
  },
  {
    id: "fire",
    label: "Fire incident",
    labelHi: "आग की घटना",
    category: "fire",
    domain: "disaster",
    location: "Andheri East, Mumbai",
    text: "Thick black smoke coming from the basement transformer room of a 6-storey commercial building. Fire alarm is ringing and 20 people are evacuating via the east stairwell.",
  },
  {
    id: "public",
    label: "Public safety alert",
    labelHi: "जन सुरक्षा चेतावनी",
    category: "public_safety",
    domain: "disaster",
    location: "Connaught Place, New Delhi",
    text: "Strong chemical/gas odor reported near Block B metro exit. Several pedestrians coughing and experiencing eye irritation. People are moving away from the exit.",
  },
];
