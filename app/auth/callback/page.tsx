"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

export default function AuthCallbackPage() {
  const router = useRouter();
  const [message, setMessage] = useState("Verifying your secure sign-in link…");

  useEffect(() => {
    const params = new URLSearchParams(window.location.hash.slice(1));
    const access_token = params.get("access_token");
    const refresh_token = params.get("refresh_token");
    const expires_in = Number(params.get("expires_in"));

    if (!access_token || !refresh_token || !Number.isFinite(expires_in)) {
      queueMicrotask(() => setMessage("This sign-in link is invalid or expired."));
      return;
    }

    // Remove bearer tokens from browser history before sending them to the server.
    history.replaceState(null, "", window.location.pathname);
    fetch("/api/auth/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ access_token, refresh_token, expires_in }),
    })
      .then(async (response) => {
        if (!response.ok) throw new Error("Session rejected");
        router.replace("/login");
        router.refresh();
      })
      .catch(() => setMessage("We could not establish your session. Request a new link."));
  }, [router]);

  return (
    <main style={{ minHeight: "70vh", display: "grid", placeItems: "center", padding: 24 }}>
      <p role="status">{message}</p>
    </main>
  );
}
