import { useEffect, useState } from "react";
import { Eye, EyeOff, HeartPulse, Lock, LogOut, Mail, PhoneCall, ShieldCheck, Sparkles, User, X } from "lucide-react";
import { loginApi, signupApi, type AuthUser } from "../services/api";

interface AuthModalProps {
  open: boolean;
  fullPage?: boolean;
  initialMode?: "login" | "signup";
  user: AuthUser | null;
  onClose: () => void;
  onAuthenticated: (user: AuthUser | null) => void;
  onOpenEmergencyMode?: () => void;
}

export function AuthModal({
  open,
  fullPage = false,
  initialMode = "login",
  user,
  onClose,
  onAuthenticated,
  onOpenEmergencyMode,
}: AuthModalProps) {
  const [mode, setMode] = useState<"login" | "signup">(initialMode);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [role, setRole] = useState<"user" | "responder">("user");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || fullPage) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, fullPage, onClose]);

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const trimmedName = name.trim();
    const trimmedEmail = email.trim();
    if (mode === "signup" && (trimmedName.length < 2 || trimmedName.length > 80)) {
      return setError("Name must be between 2 and 80 characters.");
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail) || trimmedEmail.length > 120) {
      return setError("Enter a valid email address (max 120 characters).");
    }
    if (mode === "signup" && (password.length < 6 || password.length > 128)) {
      return setError("Password must be between 6 and 128 characters.");
    }
    if (mode === "login" && password.length === 0) {
      return setError("Enter your password.");
    }
    setBusy(true);
    try {
      const session =
        mode === "signup"
          ? await signupApi({ name: trimmedName, email: trimmedEmail, password, role })
          : await loginApi({ email: trimmedEmail, password });
      onAuthenticated(session.user);
      if (!fullPage) onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed");
    } finally {
      setBusy(false);
    }
  }

  const card = (
    <div
      role="dialog"
      aria-modal={!fullPage}
      aria-labelledby="auth-modal-title"
      className="w-full max-w-md lb-card p-6 sm:p-7 shadow-card space-y-5"
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="h-10 w-10 rounded-xl bg-teal-50 border border-teal-100 text-brand flex items-center justify-center shrink-0">
            <HeartPulse className="h-5 w-5" />
          </div>
          <div>
            <h1 id="auth-modal-title" className="text-base font-bold flex items-center gap-1.5">
              <span>{user ? "Account Profile" : mode === "login" ? "Sign in to LifeBridge AI" : "Create Account"}</span>
            </h1>
            <p className="text-[11px] text-[var(--lb-muted)] flex items-center gap-1">
              <span>From human intent to life-saving action</span>
              <Sparkles className="h-2.5 w-2.5 text-brand" />
            </p>
          </div>
        </div>
        {!fullPage && (
          <button type="button" onClick={onClose} aria-label="Close modal" className="p-1.5 rounded-lg hover:bg-slate-100">
            <X className="h-4 w-4 text-[var(--lb-muted)]" />
          </button>
        )}
      </div>

      {user ? (
        <div className="space-y-4">
          <div className="rounded-xl border border-[var(--lb-border)] bg-[var(--lb-bg)] p-4 space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-[var(--lb-muted)]">Name</span>
              <span className="font-bold">{user.name}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[var(--lb-muted)]">Email</span>
              <span className="font-semibold">{user.email}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[var(--lb-muted)]">Role</span>
              <span className="rounded-full bg-teal-50 text-brand px-2.5 py-0.5 font-semibold capitalize">
                {user.role}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              onAuthenticated(null);
              onClose();
            }}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-red-200 text-critical py-2.5 text-xs font-semibold hover:bg-red-50"
          >
            <LogOut className="h-4 w-4" />
            <span>Sign Out</span>
          </button>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 rounded-xl border border-[var(--lb-border)] bg-[var(--lb-bg)] p-1 text-xs">
            <button
              type="button"
              onClick={() => {
                setMode("login");
                setError(null);
              }}
              className={`rounded-lg py-2 font-semibold ${
                mode === "login" ? "bg-[var(--lb-card)] text-brand shadow-subtle" : "text-[var(--lb-muted)]"
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("signup");
                setError(null);
              }}
              className={`rounded-lg py-2 font-semibold ${
                mode === "signup" ? "bg-[var(--lb-card)] text-brand shadow-subtle" : "text-[var(--lb-muted)]"
              }`}
            >
              Create Account
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3 text-xs">
            {mode === "signup" && (
              <div>
                <label className="block font-semibold mb-1">Full Name</label>
                <div className="flex items-center gap-2 rounded-xl border border-[var(--lb-border)] bg-[var(--lb-bg)] px-3 py-2">
                  <User className="h-3.5 w-3.5 text-[var(--lb-muted)]" />
                  <input
                    type="text"
                    required
                    minLength={2}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Aarav Sharma"
                    className="flex-1 bg-transparent outline-none"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block font-semibold mb-1">Email</label>
              <div className="flex items-center gap-2 rounded-xl border border-[var(--lb-border)] bg-[var(--lb-bg)] px-3 py-2">
                <Mail className="h-3.5 w-3.5 text-[var(--lb-muted)]" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="flex-1 bg-transparent outline-none"
                />
              </div>
            </div>

            <div>
              <label htmlFor="auth-password" className="block font-semibold mb-1">Password</label>
              <div className="flex items-center gap-2 rounded-xl border border-[var(--lb-border)] bg-[var(--lb-bg)] px-3 py-2">
                <Lock className="h-3.5 w-3.5 text-[var(--lb-muted)]" />
                <input
                  id="auth-password"
                  type={showPassword ? "text" : "password"}
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  autoComplete={mode === "login" ? "current-password" : "new-password"}
                  className="flex-1 bg-transparent outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  aria-pressed={showPassword}
                  className="h-8 w-8 -mr-1 shrink-0 rounded-lg flex items-center justify-center text-[var(--lb-muted)] hover:text-brand hover:bg-[var(--lb-card)]"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {mode === "signup" && (
              <div>
                <label className="block font-semibold mb-1">Account Role</label>
                <div className="grid grid-cols-2 gap-2">
                  {(["user", "responder"] as const).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setRole(r)}
                      aria-pressed={role === r}
                      className={`rounded-xl border py-2 font-semibold capitalize flex items-center justify-center gap-1.5 ${
                        role === r ? "border-brand bg-teal-50 text-brand" : "border-[var(--lb-border)] bg-[var(--lb-bg)]"
                      }`}
                    >
                      <ShieldCheck className="h-3.5 w-3.5" />
                      <span>{r}</span>
                    </button>
                  ))}
                </div>
                <p className="mt-2 text-xs text-[var(--lb-muted)]">{role === "user" ? "Create incidents and follow responder replies and approvals." : "Review user incidents, respond, and approve."}</p>
              </div>
            )}

            {error && (
              <p role="alert" className="text-xs font-medium text-critical">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-xl bg-brand text-white py-2.5 text-xs font-bold hover:bg-teal-700 disabled:opacity-50 min-h-[42px]"
            >
              {busy ? "Please wait…" : mode === "login" ? "Sign In to Dashboard" : "Create Account & Continue"}
            </button>
          </form>
        </>
      )}
    </div>
  );

  if (fullPage) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-[#F8FAFC] via-cyan-50/40 to-teal-50/40 dark:from-[#0B1120] dark:to-[#0F172A] flex flex-col items-center justify-center p-4 gap-4">
        {card}
        {onOpenEmergencyMode && (
          <div className="flex flex-wrap items-center justify-center gap-2.5 text-xs">
            <a
              href="tel:112"
              className="inline-flex items-center gap-1.5 rounded-full bg-critical px-4 py-2 font-bold text-white shadow-subtle hover:bg-red-700"
            >
              <PhoneCall className="h-3.5 w-3.5" />
              <span>Call 112 Now</span>
            </a>
            <button
              type="button"
              onClick={onOpenEmergencyMode}
              className="rounded-full border border-[var(--lb-border)] bg-[var(--lb-card)] px-4 py-2 font-semibold hover:border-brand"
            >
              Open Simple Emergency Mode without login
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-[1px]">
      {card}
    </div>
  );
}
