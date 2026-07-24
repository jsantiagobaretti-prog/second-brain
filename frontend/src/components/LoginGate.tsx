import { useEffect, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { AuthError, ApiError, listNotes } from "../api";
import { setStoredCredentials } from "../auth";

interface LoginGateProps {
  children: ReactNode;
}

type CheckState = "checking" | "authenticated" | "needs-login" | "unreachable";

/** Wraps the app and decides whether a login prompt is needed at all: the
 * backend only requires HTTP Basic Auth when SECOND_BRAIN_USERNAME/PASSWORD
 * are set server-side, so this probes with a real request first rather than
 * assuming either way. Locally (no auth configured) this is invisible. */
export default function LoginGate({ children }: LoginGateProps) {
  const [state, setState] = useState<CheckState>("checking");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function checkAccess() {
    try {
      await listNotes();
      setState("authenticated");
    } catch (err) {
      if (err instanceof AuthError) {
        setState("needs-login");
      } else {
        setState("unreachable");
        setError(err instanceof ApiError ? err.message : "Failed to reach the backend.");
      }
    }
  }

  useEffect(() => {
    checkAccess();
  }, []);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    setStoredCredentials(username, password);
    try {
      await listNotes();
      setState("authenticated");
    } catch (err) {
      setError(err instanceof AuthError ? "Incorrect username or password." : "Failed to reach the backend.");
    } finally {
      setSubmitting(false);
    }
  }

  if (state === "checking") {
    return <p className="login-gate-status">Loading...</p>;
  }

  if (state === "unreachable") {
    return (
      <div className="login-gate">
        <p role="alert" className="error-message">
          {error}
        </p>
        <button type="button" onClick={checkAccess}>
          Retry
        </button>
      </div>
    );
  }

  if (state === "needs-login") {
    return (
      <div className="login-gate">
        <form onSubmit={handleSubmit} className="login-form">
          <h1>Second Brain</h1>
          <p>This instance requires a username and password.</p>
          <input
            type="text"
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            placeholder="Username"
            aria-label="Username"
            autoFocus
          />
          <input
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="Password"
            aria-label="Password"
          />
          <button type="submit" disabled={submitting || !username || !password}>
            {submitting ? "Signing in..." : "Sign in"}
          </button>
          {error && (
            <p role="alert" className="error-message">
              {error}
            </p>
          )}
        </form>
      </div>
    );
  }

  return <>{children}</>;
}
