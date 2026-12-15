import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/ui";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[420px] flex-col justify-center px-6 py-10">
      <Logo />
      <h1 className="mt-10 mb-2 text-2xl font-bold">Page not found</h1>
      <p className="text-[15px] leading-[22px] text-muted">This address doesn&apos;t exist in the Attendance app.</p>
      <Link
        href="/"
        className="mt-7 flex h-[52px] items-center justify-center rounded-xl bg-brand px-5 text-base font-semibold text-white hover:bg-brand-dark"
      >
        Go to home
      </Link>
    </main>
  );
}
