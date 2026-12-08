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
    if (!login) {
      setErr("Enter a GitHub username.");
      return;
    }
    if (!/^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i.test(login)) {
      setErr("GitHub usernames use letters, numbers and single hyphens, up to 39 characters.");
      return;
    }
    setErr("");
    setBusy(true);
    router.push(`/${year}?u=${encodeURIComponent(login)}`);
  }

  return (
    <form onSubmit={submit} noValidate>
      <div className="field">
        <label htmlFor="u">@</label>
        <input
          id="u"
          value={u}
          onChange={(e) => setU(e.target.value)}
          placeholder="GitHub username"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          aria-invalid={!!err}
          aria-describedby={err ? "u-err" : undefined}
        />
        <button className="btn" disabled={busy}>
          {busy ? "Loading…" : `See ${year}`}
        </button>
      </div>
      {err && <p className="err" id="u-err">{err}</p>}
    </form>
  );
}
