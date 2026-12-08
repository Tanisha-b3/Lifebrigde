import { createHmac, randomBytes, randomUUID, scryptSync, timingSafeEqual } from "node:crypto";
import type { Role } from "./action.service";

export interface UserAccount {
  id: string;
  name: string;
  email: string;
  role: Role;
  passwordHash: string;
  createdAt: string;
}

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: Role;
}

// Read lazily: server.ts loads .env after this module is imported. Without AUTH_SECRET a random per-process secret
// is used, which signs everyone out whenever the server restarts.
let generatedSecret: string | undefined;
function tokenSecret(): string {
  return process.env.AUTH_SECRET || (generatedSecret ??= randomBytes(32).toString("hex"));
}
const TOKEN_TTL_MS = 24 * 60 * 60 * 1000;

function hashPassword(password: string, salt?: string): string {
  const s = salt ?? randomBytes(16).toString("hex");
  const derived = scryptSync(password, s, 64).toString("hex");
  return `${s}:${derived}`;
}

function verifyPassword(password: string, stored: string): boolean {
  const [salt, hashHex] = stored.split(":");
  if (!salt || !hashHex) return false;
  const candidate = scryptSync(password, salt, 64);
  const expected = Buffer.from(hashHex, "hex");
  if (candidate.length !== expected.length) return false;
  return timingSafeEqual(candidate, expected);
}

export function signSessionToken(user: PublicUser): string {
  const payload = Buffer.from(
    JSON.stringify({
      sub: user.id,
      role: user.role,
      name: user.name,
      email: user.email,
      exp: Date.now() + TOKEN_TTL_MS,
    }),
  ).toString("base64url");
  const sig = createHmac("sha256", tokenSecret()).update(payload).digest("base64url");
  return `lb.${payload}.${sig}`;
}

export function verifySessionToken(token: string): PublicUser | null {
  const parts = token.split(".");
  if (parts.length !== 3 || parts[0] !== "lb") return null;
  const [, payload, sig] = parts;
  if (!payload || !sig) return null;
  const expectedSig = createHmac("sha256", tokenSecret()).update(payload).digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
      sub?: string;
      role?: string;
      name?: string;
      email?: string;
      exp?: number;
    };
    if (!parsed.sub || !parsed.role || !parsed.exp || parsed.exp < Date.now()) return null;
    const role = parsed.role === "citizen" ? "user" : parsed.role;
    if (role !== "user" && role !== "responder") return null;
    return {
      id: parsed.sub,
      role,
      name: parsed.name ?? "User",
      email: parsed.email ?? "",
    };
  } catch {
    return null;
  }
}

export class AuthConflictError extends Error {}
export class InvalidCredentialsError extends Error {}

export interface UserPersistence {
  listUsers(): UserAccount[];
  saveUser(user: UserAccount): void;
}

export class AuthService {
  private usersByEmail = new Map<string, UserAccount>();

  constructor(private persistence?: UserPersistence) {
    if (persistence) {
      for (const u of persistence.listUsers()) {
        // Preserve existing reporter accounts after the role rename.
        if ((u.role as string) === "citizen" || (u.role as string) === "viewer") {
          u.role = "user";
          persistence.saveUser(u);
        }
        this.usersByEmail.set(u.email, u);
      }
    }
  }

  signup(args: { name: string; email: string; password: string; role?: "user" | "responder" }) {
    const email = args.email.trim().toLowerCase();
    if (this.usersByEmail.has(email)) {
      throw new AuthConflictError("An account with this email already exists");
    }
    const user: UserAccount = {
      id: `usr_${randomUUID().slice(0, 8)}`,
      name: args.name.trim(),
      email,
      role: args.role ?? "user",
      passwordHash: hashPassword(args.password),
      createdAt: new Date().toISOString(),
    };
    this.usersByEmail.set(email, user);
    this.persistence?.saveUser(user);
    const pub: PublicUser = { id: user.id, name: user.name, email: user.email, role: user.role };
    return { token: signSessionToken(pub), user: pub };
  }

  login(args: { email: string; password: string }) {
    const email = args.email.trim().toLowerCase();
    const user = this.usersByEmail.get(email);
    if (!user || !verifyPassword(args.password, user.passwordHash)) {
      throw new InvalidCredentialsError("Invalid email or password");
    }
    const pub: PublicUser = { id: user.id, name: user.name, email: user.email, role: user.role };
    return { token: signSessionToken(pub), user: pub };
  }
}
