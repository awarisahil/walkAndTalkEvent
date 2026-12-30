import { useEffect, useRef, useState } from "react";
import "./ShareButton.css";

export default function ShareButton({ eventTitle }: { eventTitle: string }) {
  const [state, setState] = useState<"idle" | "copied" | "error">("idle");
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  async function handleShare() {
    const url = window.location.href;
    const text = `Join me at "${eventTitle}" on Walk & Talk Events`;

    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title: eventTitle, text, url });
        return;
      } catch (error) {
        // User dismissed the share sheet — nothing to do.
        if (error instanceof Error && error.name === "AbortError") return;
      }
    }

    try {
      await navigator.clipboard.writeText(url);
      setState("copied");
    } catch {
      setState("error");
    }

    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setState("idle"), 2000);
  }

  return (
    <button
      type="button"
      className={`btn btn-secondary btn-sm share-btn${state === "copied" ? " is-copied" : ""}`}
      onClick={() => void handleShare()}
    >
      {state === "copied" ? (
        <>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M20 6L9 17l-5-5" />
          </svg>
          Link copied
        </>
      ) : (
        <>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="18" cy="5" r="3" />
            <circle cx="6" cy="12" r="3" />
            <circle cx="18" cy="19" r="3" />
            <path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4" />
          </svg>
          {state === "error" ? "Copy failed" : "Share"}
        </>
      )}
    </button>
  );
}
