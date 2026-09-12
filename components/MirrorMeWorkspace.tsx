"use client";

import { FormEvent, useEffect, useState } from "react";
import styles from "./MirrorMeWorkspace.module.css";

type Message = { role: "user" | "assistant"; content: string };
type Profile = { name: string; location: string; dream: string };
const emptyProfile: Profile = { name: "", location: "", dream: "" };

export default function MirrorMeWorkspace() {
  const [profile, setProfile] = useState<Profile>(emptyProfile);
  const [draftProfile, setDraftProfile] = useState<Profile>(emptyProfile);
  const [consent, setConsent] = useState(false);
  const [ready, setReady] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const saved = window.localStorage.getItem("mirrorme.profile.v1");
    if (!saved) return;
    try { const parsed = JSON.parse(saved) as Profile; setProfile(parsed); setDraftProfile(parsed); setConsent(true); setReady(Boolean(parsed.name && parsed.location && parsed.dream)); } catch { window.localStorage.removeItem("mirrorme.profile.v1"); }
  }, []);

  function saveProfile(event: FormEvent) {
    event.preventDefault();
    if (!consent) { setError("Consent is required to save this profile in this browser."); return; }
    const cleaned = Object.fromEntries(Object.entries(draftProfile).map(([key,value]) => [key,value.trim()])) as Profile;
    if (!cleaned.name || !cleaned.location || !cleaned.dream) { setError("Name, location and dream goal are required."); return; }
    window.localStorage.setItem("mirrorme.profile.v1", JSON.stringify(cleaned));
    setProfile(cleaned); setReady(true); setError("");
    setMessages([{ role: "assistant", content: `Hello ${cleaned.name}. I remember your goal on this device: ${cleaned.dream}. What is the most important obstacle right now?` }]);
  }

  async function send(event: FormEvent) {
    event.preventDefault();
    const content = input.trim();
    if (!content || pending) return;
    const next = [...messages, { role: "user" as const, content }];
    setMessages(next); setInput(""); setPending(true); setError("");
    try {
      const response = await fetch("/api/mirrorme", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ profile, messages: next.slice(-20) }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "MirrorME request failed.");
      setMessages((current) => [...current, { role: "assistant", content: data.message }]);
    } catch (caught) { setError(caught instanceof Error ? caught.message : "MirrorME request failed."); }
    finally { setPending(false); }
  }

  function forget() { window.localStorage.removeItem("mirrorme.profile.v1"); setProfile(emptyProfile); setDraftProfile(emptyProfile); setMessages([]); setConsent(false); setReady(false); setError(""); }

  if (!ready) return <section className={styles.workspace} aria-labelledby="mirrorme-onboarding"><div className={styles.intro}><p>Protocol Two · Identity / memory / trust</p><h2 id="mirrorme-onboarding">Create your local MirrorME profile</h2><span>This first version remembers only what you explicitly enter, in this browser. It does not verify identity or synchronise across devices.</span></div><form className={styles.profileForm} onSubmit={saveProfile}><label>Name<input value={draftProfile.name} maxLength={80} onChange={(event)=>setDraftProfile({...draftProfile,name:event.target.value})} autoComplete="name" /></label><label>Location<input value={draftProfile.location} maxLength={120} onChange={(event)=>setDraftProfile({...draftProfile,location:event.target.value})} autoComplete="country-name" /></label><label>Your dream goal<textarea value={draftProfile.dream} maxLength={600} onChange={(event)=>setDraftProfile({...draftProfile,dream:event.target.value})} rows={4} /></label><label className={styles.consent}><input type="checkbox" checked={consent} onChange={(event)=>setConsent(event.target.checked)} />I consent to storing these fields in this browser.</label>{error && <p className={styles.error} role="alert">{error}</p>}<button type="submit">Start MirrorME</button></form></section>;

  return <section className={styles.chat} aria-labelledby="mirrorme-chat"><header><div><p>MirrorME · Suggestion only</p><h2 id="mirrorme-chat">Welcome, {profile.name}</h2><span>Goal: {profile.dream}</span></div><button type="button" onClick={forget}>Forget profile</button></header><div className={styles.messages} aria-live="polite">{messages.map((message,index)=><article key={`${message.role}-${index}`} className={message.role=== "assistant"?styles.assistant:styles.user}><strong>{message.role === "assistant" ? "MirrorME" : "You"}</strong><p>{message.content}</p></article>)}</div>{error && <p className={styles.error} role="alert">{error}</p>}<form className={styles.composer} onSubmit={send}><label htmlFor="mirrorme-input">Message</label><textarea id="mirrorme-input" value={input} maxLength={4000} rows={3} onChange={(event)=>setInput(event.target.value)} placeholder="Describe the next step, decision or obstacle…" /><button type="submit" disabled={pending || !input.trim()}>{pending ? "Thinking…" : "Send"}</button></form></section>;
}
