"use client";

export type ApiResult<T = Record<string, unknown>> =
  | ({ ok: true } & T)
  | { ok: false; code: string; message: string };

/** Sends JSON to our own API and always resolves to a result the screen can show. */
export async function sendJson<T = Record<string, unknown>>(
  method: "POST" | "PATCH" | "PUT",
  url: string,
  body: unknown = {},
): Promise<ApiResult<T>> {
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    return { ok: false, code: "offline", message: "You're offline. Connect to the internet and try again." };
  }
  try {
    const response = await fetch(url, {
      method,
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      credentials: "same-origin",
    });
    const data = (await response.json().catch(() => null)) as ApiResult<T> | null;
    if (data && typeof data.ok === "boolean") return data;
    return {
      ok: false,
      code: "server",
      message: `Something went wrong on the server (error ${response.status}). Please try again in a moment.`,
    };
  } catch {
    return { ok: false, code: "network", message: "Couldn't reach the server. Check your connection and try again." };
  }
}

export function postJson<T = Record<string, unknown>>(url: string, body: unknown = {}): Promise<ApiResult<T>> {
  return sendJson<T>("POST", url, body);
}
