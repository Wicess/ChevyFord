"use client";

// Root fallback for errors thrown in the root layout itself. Must render its
// own <html>/<body> because it replaces the whole document.
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100dvh",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          fontFamily: "system-ui, sans-serif",
          background: "#0b0c0f",
          color: "#e7e9ee",
          textAlign: "center",
          padding: "2rem",
        }}
      >
        <h1 style={{ fontSize: "1.5rem", textTransform: "uppercase", letterSpacing: "0.04em" }}>
          Something went wrong
        </h1>
        <p style={{ marginTop: "0.5rem", maxWidth: "28rem", color: "#9aa0ac" }}>
          Please try again in a moment.
        </p>
        <button
          onClick={() => reset()}
          style={{
            marginTop: "1.5rem",
            padding: "0.6rem 1.25rem",
            borderRadius: "0.5rem",
            border: "none",
            background: "#c8102e",
            color: "#fff",
            fontWeight: 600,
            cursor: "pointer",
          }}
        >
          Try again
        </button>
        {error.digest ? (
          <p style={{ marginTop: "1rem", fontSize: "0.75rem", color: "#5a5f6a" }}>
            Reference: {error.digest}
          </p>
        ) : null}
      </body>
    </html>
  );
}
