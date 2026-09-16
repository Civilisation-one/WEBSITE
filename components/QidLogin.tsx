"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { readSession, startSession } from "@/lib/mirrorme-storage";
import styles from "./MirrorMeLogin.module.css";

type Member = { authenticated: true; qid: string; email: string | null };

export default function QidLogin() {
  const router = useRouter();
  const [member, setMember] = useState<Member | null>(null);
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"checking" | "ready" | "sending" | "sent">("checking");
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/auth/me", { cache: "no-store" })
      .then(async (response) => {
        if (response.ok) setMember((await response.json()) as Member);
      })
      .finally(() => setState("ready"));
  }, []);

  async function sendLink(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setState("sending");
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
  }

  function enterMirrorMe() {
    if (!readSession()) startSession();
    router.push("/mirrorme");
  }

  async function signOut() {
    await fetch("/api/auth/logout", { method: "POST" });
    setMember(null);
    setState("ready");
  }

  return (
    <section className={styles.shell} aria-labelledby="login-title">
      <div className={styles.intro}>
        <p>Quantum Identity · Passwordless access</p>
        <h1 id="login-title">Enter with QID</h1>
        <span>
          Register or sign in through a one-time email link. After the address is
          verified, Civilisation.One assigns one permanent Quantum Identity.
        </span>
        <ol className={styles.flow} aria-label="QID authentication flow">
          <li><b>01</b><span>Email request</span></li>
          <li><b>02</b><span>Magic link</span></li>
          <li><b>03</b><span>Email verified</span></li>
          <li><b>04</b><span>Permanent QID</span></li>
          <li><b>05</b><span>MirrorME session</span></li>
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
            <button type="button" onClick={enterMirrorMe}>Continue to MirrorME</button>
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
