"use client";

import { ErrorScreen } from "@/components/error-screen";

/** Shown when an employee screen fails to load. */
export default function AppError({ error, retry }: { error: unknown; retry: () => void }) {
  return <ErrorScreen error={error} retry={retry} home="/" />;
}
