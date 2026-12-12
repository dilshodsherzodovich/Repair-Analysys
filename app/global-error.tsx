"use client";

// Last-resort error boundary: reports render crashes to GlitchTip and shows a
// minimal page instead of a blank screen. Must render its own <html>/<body>.
import * as Sentry from "@sentry/nextjs";
import { useEffect } from "react";

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <html lang="uz">
      <body style={{ fontFamily: "sans-serif", display: "flex", minHeight: "100vh", alignItems: "center", justifyContent: "center" }}>
        <div style={{ textAlign: "center" }}>
          <h2>Kutilmagan xatolik yuz berdi</h2>
          <p style={{ color: "#666" }}>Xatolik haqida ma&apos;lumot yuborildi.</p>
          <button onClick={() => reset()} style={{ marginTop: 12, padding: "8px 16px", cursor: "pointer" }}>
            Qayta urinish
          </button>
        </div>
      </body>
    </html>
  );
}
