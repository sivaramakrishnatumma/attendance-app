"use client";

import { ErrorScreen } from "@/components/error-screen";

/** Shown when an admin page fails to load. */
export default function AdminError({ error, retry }: { error: unknown; retry: () => void }) {
  return <ErrorScreen error={error} retry={retry} home="/admin" />;
}
