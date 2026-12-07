import { describe, expect, it } from "vitest";
import {
  AuthConflictError,
  AuthService,
  InvalidCredentialsError,
  verifySessionToken,
} from "../../apps/backend/src/services/auth.service";

describe("AuthService (signup, login & HMAC session tokens)", () => {
  it("registers a new user with scrypt-hashed password and issues a verifiable token", () => {
    const auth = new AuthService();
    const res = auth.signup({
      name: "Aarav Sharma",
      email: "aarav@example.com",
      password: "strong-password-123",
      role: "citizen",
    });

    expect(res.user.email).toBe("aarav@example.com");
    expect(res.token.startsWith("lb.")).toBe(true);

    const verified = verifySessionToken(res.token);
    expect(verified?.id).toBe(res.user.id);
    expect(verified?.role).toBe("citizen");
  });

  it("rejects duplicate email signup and invalid login passwords", () => {
    const auth = new AuthService();
    auth.signup({
      name: "Priya",
      email: "priya@example.com",
      password: "password123",
      role: "responder",
    });

    expect(() =>
      auth.signup({
        name: "Priya 2",
        email: "PRIYA@example.com",
        password: "password123",
      }),
    ).toThrow(AuthConflictError);

    expect(() =>
      auth.login({
        email: "priya@example.com",
        password: "wrong-password",
      }),
    ).toThrow(InvalidCredentialsError);

    const loggedIn = auth.login({ email: "priya@example.com", password: "password123" });
    expect(loggedIn.user.role).toBe("responder");
  });

  it("rejects tampered tokens", () => {
    const auth = new AuthService();
    const res = auth.signup({ name: "Test", email: "t@example.com", password: "password123" });
    expect(verifySessionToken(`${res.token}tamper`)).toBeNull();
  });
});
