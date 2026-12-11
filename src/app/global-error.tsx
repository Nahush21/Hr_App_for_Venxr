"use client";

// Last resort when the root layout itself fails: no app styles or components are loaded here.
export default function GlobalError({ error }: { error: Error & { digest?: string } }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, fontFamily: "system-ui, sans-serif", background: "#f5f7ff", color: "#050545" }}>
        <main style={{ maxWidth: 420, margin: "15vh auto", padding: 24, textAlign: "center" }}>
          <h1 style={{ fontSize: 22 }}>Something went wrong</h1>
          <p style={{ fontSize: 14, opacity: 0.75 }}>The app may have been updated while it was open. Reload to get the latest version.</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            style={{ marginTop: 12, width: "100%", minHeight: 48, border: 0, borderRadius: 999, background: "#050545", color: "#fff", fontSize: 15, fontWeight: 700 }}
          >
            Reload
          </button>
          {error.digest && <p style={{ fontSize: 12, opacity: 0.5 }}>Error reference: {error.digest}</p>}
        </main>
      </body>
    </html>
  );
}
