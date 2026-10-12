"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import styles from "./MirrorMeLogin.module.css";

type Member = { authenticated: true; qid: string; email: string | null };

export default function QidLogin() {
  const router = useRouter();
  const [member, setMember] = useState<Member | null>(null);
  const [now, setNow] = useState<Date | null>(null);
  const [firstLoginAt, setFirstLoginAt] = useState<number | null>(null);
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"checking" | "ready" | "sending" | "sent">("checking");
  const [error, setError] = useState("");

  useEffect(() => {
    const initialClock = window.setTimeout(() => setNow(new Date()), 0);
    const clock = window.setInterval(() => setNow(new Date()), 1000);

    fetch("/api/auth/me", { cache: "no-store" })
      .then(async (response) => {
        if (response.ok) {
          const authenticatedMember = (await response.json()) as Member;
          setMember(authenticatedMember);
          const storageKey = `qid-first-login:${authenticatedMember.qid}`;
          const storedFirstLogin = window.localStorage.getItem(storageKey);
          const loginTimestamp = storedFirstLogin ? Number(storedFirstLogin) : Date.now();
          if (!storedFirstLogin) window.localStorage.setItem(storageKey, String(loginTimestamp));
          setFirstLoginAt(Number.isFinite(loginTimestamp) ? loginTimestamp : Date.now());
        }
      })
      .finally(() => setState("ready"));

    return () => {
      window.clearTimeout(initialClock);
      window.clearInterval(clock);
    };
  }, []);

  async function sendLink(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setState("sending");
    try {
      const response = await fetch("/api/auth/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const body = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setError(body.error ?? "Unable to send the sign-in email.");
        setState("ready");
        return;
      }
      setState("sent");
    } catch {
      setError("Unable to reach the registration service. Check your connection and try again.");
      setState("ready");
    }
  }

  function enterPlatform() {
    router.push("/hub");
  }

  async function signOut() {
    await fetch("/api/auth/logout", { method: "POST" });
    setMember(null);
    setFirstLoginAt(null);
    setState("ready");
  }

  const elapsedSeconds = firstLoginAt && now
    ? Math.max(0, Math.floor((now.getTime() - firstLoginAt) / 1000))
    : 0;
  const elapsedLabel = `${String(Math.floor(elapsedSeconds / 86400)).padStart(2, "0")}d ${String(Math.floor((elapsedSeconds % 86400) / 3600)).padStart(2, "0")}h ${String(Math.floor((elapsedSeconds % 3600) / 60)).padStart(2, "0")}m ${String(elapsedSeconds % 60).padStart(2, "0")}s`;
  const dateLabel = now
    ? new Intl.DateTimeFormat(undefined, { weekday: "long", month: "long", day: "numeric", year: "numeric" }).format(now)
    : "Loading calendar…";
  const timeLabel = now
    ? new Intl.DateTimeFormat(undefined, { hour: "2-digit", minute: "2-digit", second: "2-digit" }).format(now)
    : "—:—:—";

  return (
    <section className={styles.shell} aria-labelledby="login-title">
      <div className={styles.intro}>
        <p>Quantum Identity · Passwordless access</p>
        <h1 id="login-title">Enter with QID</h1>
        <span>
          Register or sign in through a one-time email link. After the address is
          verified, Civilisation.One assigns one permanent Quantum Identity.
        </span>
        <div className={styles.timeGrid} aria-label="Current date and time">
          <div className={styles.calendar}>
            <span>Today</span>
            <strong>{now?.getDate() ?? "—"}</strong>
            <time dateTime={now?.toISOString()}>{now ? new Intl.DateTimeFormat(undefined, { month: "short" }).format(now) : "—"}</time>
          </div>
          <div className={styles.clock}>
            <span>Local time</span>
            <time dateTime={now?.toISOString()}>{timeLabel}</time>
            <small>{dateLabel}</small>
          </div>
        </div>
        <ol className={styles.flow} aria-label="QID authentication flow">
          <li><b>01</b><span>Email request</span></li>
          <li><b>02</b><span>Magic link</span></li>
          <li><b>03</b><span>Email verified</span></li>
          <li><b>04</b><span>Permanent QID</span></li>
          <li><b>05</b><span>Platform session</span></li>
        </ol>
      </div>

      <div className={styles.accessPanel}>
        <div className={styles.status}>
          <span aria-hidden="true" />
          <div>
            <small>Identity state</small>
            <strong>
              {state === "checking"
                ? "Checking secure session…"
                : member
                  ? "Authenticated member"
                  : state === "sent"
                    ? "Check your email"
                    : "Registration and login"}
            </strong>
          </div>
        </div>

        {member ? (
          <>
            <dl>
              <div><dt>Authentication</dt><dd>Passwordless email</dd></div>
              <div><dt>QID</dt><dd className={styles.qid}>{member.qid}</dd></div>
              <div><dt>Email</dt><dd>{member.email ?? "Verified"}</dd></div>
              <div><dt>Execution authority</dt><dd>Policy controlled</dd></div>
            </dl>
            <p className={styles.notice}>
              QID is your permanent account identifier. It is not a password,
              cryptographic key, proof of personhood, or execution authority.
            </p>
            <div className={styles.counter} role="status" aria-live="polite">
              <span>Time since first login</span>
              <strong>{elapsedLabel}</strong>
            </div>
            <button type="button" onClick={enterPlatform}>Continue to Global Hub</button>
            <button className={styles.secondary} type="button" onClick={signOut}>Sign out</button>
          </>
        ) : (
          <>
            <form className={styles.authForm} onSubmit={sendLink}>
              <label htmlFor="qid-email">Email address</label>
              <input
                id="qid-email"
                name="email"
                type="email"
                autoComplete="email"
                required
                maxLength={254}
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@example.com"
                disabled={state === "sending" || state === "sent"}
              />
              <button type="submit" disabled={state === "checking" || state === "sending" || state === "sent"}>
                {state === "sending" ? "Sending secure link…" : state === "sent" ? "Link sent" : "Register or sign in"}
              </button>
            </form>
            {state === "sent" && (
              <p className={styles.notice} role="status">
                Open the one-time link sent to your email. The same flow creates
                a new account or signs in an existing account.
              </p>
            )}
            {error && <p className={styles.error} role="alert">{error}</p>}
            <p className={styles.warning}>
              Never share a magic link. Civilisation.One will not ask for a
              password or use your QID as an authentication secret.
            </p>
          </>
        )}
      </div>
    </section>
  );
}
