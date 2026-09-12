"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { endSession, readMemory, readSession, startSession } from "@/lib/mirrorme-storage";
import styles from "./MirrorMeLogin.module.css";

export default function MirrorMeLogin() {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [hasSession, setHasSession] = useState(false);
  const [hasMemory, setHasMemory] = useState(false);

  useEffect(() => {
    setHasSession(Boolean(readSession()));
    setHasMemory(Boolean(readMemory()));
    setReady(true);
  }, []);

  function enterMirrorMe() {
    if (!readSession()) startSession();
    router.push("/mirrorme");
  }

  function restartSession() {
    endSession();
    startSession();
    setHasSession(true);
    router.push("/mirrorme");
  }

  return (
    <section className={styles.shell} aria-labelledby="login-title">
      <div className={styles.intro}>
        <p>Protocol Two · Local prototype access</p>
        <h1 id="login-title">Enter MirrorME</h1>
        <span>
          Start a browser-local session, create consented goal memory, send a
          bounded router request, and inspect the resulting audit record.
        </span>

        <ol className={styles.flow} aria-label="MirrorME prototype flow">
          <li><b>01</b><span>Local session</span></li>
          <li><b>02</b><span>Onboarding</span></li>
          <li><b>03</b><span>Goal memory</span></li>
          <li><b>04</b><span>Router request</span></li>
          <li><b>05</b><span>Auditable response</span></li>
        </ol>
      </div>

      <div className={styles.accessPanel}>
        <div className={styles.status}>
          <span aria-hidden="true" />
          <div>
            <small>Access state</small>
            <strong>
              {!ready
                ? "Checking this browser…"
                : hasSession
                  ? "Local session available"
                  : "No active session"}
            </strong>
          </div>
        </div>

        <dl>
          <div><dt>Authentication</dt><dd>Not implemented</dd></div>
          <div><dt>Session</dt><dd>Current browser tab</dd></div>
          <div><dt>Goal memory</dt><dd>{hasMemory ? "Consented local record found" : "None stored"}</dd></div>
          <div><dt>Execution authority</dt><dd>None</dd></div>
        </dl>

        <p className={styles.warning}>
          This screen is not account authentication. Do not enter a password or
          confidential identity data. Production login requires an authenticated
          server session and protected database.
        </p>

        <button type="button" onClick={enterMirrorMe} disabled={!ready}>
          {hasSession ? "Continue to MirrorME" : "Start local session"}
        </button>
        {hasSession && (
          <button className={styles.secondary} type="button" onClick={restartSession}>
            Start a new local session
          </button>
        )}
      </div>
    </section>
  );
}
