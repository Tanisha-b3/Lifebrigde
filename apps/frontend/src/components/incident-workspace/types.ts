export interface ComposerAttachment {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  dataBase64: string;
  previewUrl?: string;
  kind: "image" | "document";
  progress: number;
}

export interface ComposerSubmitPayload {
  text: string;
  location: string;
  domain?: "medical" | "disaster";
  categoryHint?: "medical" | "disaster" | "road_safety" | "fire" | "public_safety";
  attachments: ComposerAttachment[];
  weatherNote?: string;
  trafficNote?: string;
  newsUrl?: string;
  audioTranscript?: string;
}
