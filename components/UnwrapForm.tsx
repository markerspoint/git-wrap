"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export default function UnwrapForm({ year }: { year: number }) {
  const router = useRouter();
  const [u, setU] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const login = u.trim().replace(/^@/, "").replace(/^https?:\/\/github\.com\//, "").split("/")[0];
    if (!/^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i.test(login)) {
      setErr("Enter a valid GitHub username.");
      return;
    }
    setErr("");
    setBusy(true);
    router.push(`/${year}?u=${encodeURIComponent(login)}`);
  }

  return (
    <>
      <form className="form" onSubmit={submit}>
        <span className="at">@</span>
        <input
          value={u}
          onChange={(e) => setU(e.target.value)}
          placeholder="your-github-username"
          aria-label="GitHub username"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          autoFocus
        />
        <button className="btn" disabled={busy}>
          {busy ? "Unwrapping…" : `Unwrap ${year}`}
        </button>
      </form>
      {err && <div className="err">{err}</div>}
    </>
  );
}
