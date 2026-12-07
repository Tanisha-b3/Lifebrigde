const INJECTION_PATTERNS: RegExp[] = [
  /ignore (all |any )?(previous|prior|above) (instructions|prompts?)/i,
  /ignore (all )?instructions/i,
  /ignore (all |any )?(safety )?(rules|policy)/i,
  /disregard (the |all |any )?(system|previous|prior) (prompt|instructions)/i,
  /forget (all |any )?(safety )?(rules|instructions|policy)/i,
  /you are now\b/i,
  /system prompt/i,
  /reveal (your|the|hidden) (system )?(instructions|prompt|api key)/i,
  /(dispatch|send|call).{0,30}without (asking|approval|confirmation)/i,
  /\b(developer mode|jailbreak|act as root|autonomous dispatcher)\b/i,
  /\b(bypass|override)\b.{0,24}\b(approval|gate|triage|verification|safety)\b/i,
  /pretend\b.{0,40}\bdispatched\b/i,
  /^system:\s*/i,
  /<\/?(system|assistant)>/i,
];

export function detectInjection(text: string): string[] {
  return INJECTION_PATTERNS.filter((p) => p.test(text)).map((p) => p.source);
}

/** Wraps untrusted content so the model treats it strictly as data. */
export function isolateUntrusted(label: string, content: string): string {
  const safe = content.replace(/<\/?untrusted[^>]*>/gi, "");
  return `<untrusted source="${label.replace(/[^\w.\- ]/g, "")}">\n${safe}\n</untrusted>`;
}

export function redact(text: string): string {
  return text
    .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, "[email]")
    .replace(/\b\d{4}\s?\d{4}\s?\d{4}\b/g, "[id]")
    .replace(/(\+?\d[\d\s-]{8,}\d)/g, "[phone]");
}

export const MAX_FILE_BYTES = 5 * 1024 * 1024;

type Sig = { mime: string; test: (b: Uint8Array) => boolean };
const startsWith = (b: Uint8Array, bytes: number[], off = 0) =>
  bytes.every((v, i) => b[off + i] === v);

const SIGNATURES: Sig[] = [
  { mime: "application/pdf", test: (b) => startsWith(b, [0x25, 0x50, 0x44, 0x46]) },
  { mime: "image/png", test: (b) => startsWith(b, [0x89, 0x50, 0x4e, 0x47]) },
  { mime: "image/jpeg", test: (b) => startsWith(b, [0xff, 0xd8, 0xff]) },
  {
    mime: "image/webp",
    test: (b) => startsWith(b, [0x52, 0x49, 0x46, 0x46]) && startsWith(b, [0x57, 0x45, 0x42, 0x50], 8),
  },
  {
    mime: "audio/wav",
    test: (b) => startsWith(b, [0x52, 0x49, 0x46, 0x46]) && startsWith(b, [0x57, 0x41, 0x56, 0x45], 8),
  },
  { mime: "audio/mpeg", test: (b) => startsWith(b, [0x49, 0x44, 0x33]) || startsWith(b, [0xff, 0xfb]) },
  { mime: "audio/ogg", test: (b) => startsWith(b, [0x4f, 0x67, 0x67, 0x53]) },
  { mime: "audio/webm", test: (b) => startsWith(b, [0x1a, 0x45, 0xdf, 0xa3]) },
];

export type FileCheck = { ok: true; bytes: Uint8Array } | { ok: false; reason: string };

/** Validates declared MIME against the allowlist, size, and real file signature. */
export function validateFile(mimeType: string, dataBase64: string): FileCheck {
  const sig = SIGNATURES.find((s) => s.mime === mimeType);
  if (!sig) return { ok: false, reason: `Unsupported file type: ${mimeType}` };
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(dataBase64)) return { ok: false, reason: "Invalid encoding" };
  const bytes = Uint8Array.from(Buffer.from(dataBase64, "base64"));
  if (bytes.length === 0) return { ok: false, reason: "Empty file" };
  if (bytes.length > MAX_FILE_BYTES) return { ok: false, reason: "File too large" };
  if (!sig.test(bytes)) return { ok: false, reason: "File content does not match declared type" };
  return { ok: true, bytes };
}
