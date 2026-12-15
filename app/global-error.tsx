"use client";

import "./globals.css";
import { ErrorScreen } from "@/components/error-screen";

/** Last resort when even the root layout fails. Replaces the whole document. */
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full font-sans">
        <title>Something went wrong · Attendance</title>
        <ErrorScreen error={error} retry={retry} />
      </body>
    </html>
  );
}
