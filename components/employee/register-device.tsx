"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { SignOutButton } from "@/components/forms/sign-out-button";
import { Alert, PrimaryButton } from "@/components/ui";
import { postJson } from "@/lib/client/api";
import { createDeviceKey, isIosNotInstalled, rememberDeviceId, signWithDevice } from "@/lib/client/device-key";
import { useDevice } from "@/lib/client/use-device";
import { registerMessage } from "@/lib/device/messages";
import { CheckCircle, PendingCircle, Screen, Unsupported, WarningNote } from "./parts";

export function RegisterDevice({ employeeId }: { employeeId: string }) {
  const router = useRouter();
  const { view, refresh } = useDevice((fresh) => {
    if (fresh.kind === "known" && fresh.state === "active") router.replace("/");
  });

  if (view.kind === "loading" || (view.kind === "known" && view.state === "active")) {
    return <Screen title="Register this phone" busy />;
  }
  if (view.kind === "unsupported") return <Unsupported />;
  if (view.kind === "known" && view.state === "pending") {
    return <Waiting name={view.name} requestedAt={view.requestedAt} onCheck={refresh} />;
  }
  return (
    <RegisterForm
      employeeId={employeeId}
      replacing={view.kind === "none" && view.hasOtherApprovedPhone}
      previous={view.kind === "known" ? view.state : null}
      error={view.kind === "error" ? view.message : null}
      onDone={refresh}
    />
  );
}

function RegisterForm({
  employeeId,
  replacing,
  previous,
  error: initialError,
  onDone,
}: {
  employeeId: string;
  replacing: boolean;
  previous: "rejected" | "revoked" | "blocked" | "pending" | "active" | null;
  error: string | null;
  onDone: () => Promise<void>;
}) {
  const [name, setName] = useState("");
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(initialError);
  const [iosWarning] = useState(() => isIosNotInstalled());

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!name.trim()) return setError("Give this phone a name.");
    if (!consent) return setError("Please agree to the location notice to continue.");
    setBusy(true);
    setError(null);
    try {
      const device = await createDeviceKey();
      const issuedAt = Date.now();
      const signature = await signWithDevice(device, registerMessage(employeeId, issuedAt));
      const result = await postJson<{ deviceId: string; status: string }>("/api/device/register", {
        name: name.trim(),
        consent,
        publicKey: device.publicJwk,
        issuedAt,
        signature,
      });
      if (!result.ok) {
        setBusy(false);
        setError(result.message);
        return;
      }
      await rememberDeviceId(device, result.deviceId);
      await onDone();
    } catch {
      setBusy(false);
      setError("This phone couldn't create its secure key. Try again, or use another browser.");
    }
  }

  const previousNote =
    previous === "revoked"
      ? "Your administrator revoked this phone. Register again to request approval."
      : previous === "blocked"
        ? "This phone was blocked by your administrator. Register again only if they asked you to."
        : previous === "rejected"
          ? "Your last request was not approved. You can send a new one."
          : null;

  return (
    <Screen title="Register this phone" subtitle="You can record attendance only from one approved phone.">
      <form onSubmit={onSubmit} className="flex flex-1 flex-col gap-4" noValidate>
        {error ? <Alert>{error}</Alert> : null}
        {previousNote ? <WarningNote>{previousNote}</WarningNote> : null}
        {replacing ? (
          <WarningNote>
            You already have an approved phone. Registering this one sends a replacement request; your old phone stops
            working when it is approved.
          </WarningNote>
        ) : null}
        {iosWarning ? (
          <WarningNote>
            On iPhone, first add this app to your Home Screen (Share › Add to Home Screen) and register from there.
            Otherwise Safari may delete the phone&apos;s key.
          </WarningNote>
        ) : null}

        <div className="flex flex-col gap-1.5">
          <label htmlFor="deviceName" className="text-sm font-medium">
            Name this phone
          </label>
          <input
            id="deviceName"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={60}
            placeholder="e.g. Priya's Pixel 8"
            className="h-12 rounded-[10px] border border-field bg-white px-3.5 text-base outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
          />
          <span className="text-[13px] text-muted">Helps your administrator recognise it.</span>
        </div>

        <div className="flex items-start gap-3 rounded-xl border border-line bg-white p-4">
          <input
            id="consent"
            type="checkbox"
            checked={consent}
            onChange={(e) => setConsent(e.target.checked)}
            className="mt-px h-[22px] w-[22px] flex-none accent-brand"
          />
          <label htmlFor="consent" className="text-sm leading-[21px] text-[#344054]">
            I agree that my location is read only when I tap Check in or Check out, and is saved with that attendance
            record.
          </label>
        </div>

        <div className="flex flex-col gap-2.5 rounded-xl border border-line bg-white p-4">
          <div className="text-[13px] font-semibold text-muted">What happens next</div>
          <ol className="list-inside list-decimal text-sm leading-[21px] text-[#344054]">
            <li>A secure key is created on this phone.</li>
            <li>Your administrator approves the phone.</li>
            <li>You can check in.</li>
          </ol>
        </div>

        <div className="mt-auto flex flex-col gap-2.5">
          <PrimaryButton type="submit" busy={busy}>
            Register this phone
          </PrimaryButton>
          <div className="flex justify-center">
            <SignOutButton who="employee" variant="text" />
          </div>
        </div>
      </form>
    </Screen>
  );
}

function Waiting({ name, requestedAt, onCheck }: { name: string; requestedAt: string; onCheck: () => Promise<void> }) {
  const [checking, setChecking] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const when = requestedAt
    ? new Date(requestedAt).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })
    : "";

  async function check() {
    setChecking(true);
    await onCheck();
    setChecking(false);
    setNote("Still waiting for approval.");
  }

  return (
    <Screen title="Register this phone" subtitle="You can record attendance only from one approved phone.">
      <ol className="flex flex-col gap-4 rounded-[14px] border border-line bg-white p-[18px]">
        <li className="flex items-start gap-3">
          <CheckCircle />
          <div>
            <div className="text-[15px] leading-[22px] font-semibold">Secure key created</div>
            <div className="text-[13px] leading-[18px] text-muted">The private key stays on this phone.</div>
          </div>
        </li>
        <li className="flex items-start gap-3">
          <PendingCircle />
          <div>
            <div className="text-[15px] leading-[22px] font-semibold">Waiting for admin approval</div>
            <div className="text-[13px] leading-[18px] text-muted">
              Requested {when}. You&apos;ll be able to check in once it&apos;s approved.
            </div>
          </div>
        </li>
      </ol>
      <div className="flex flex-col gap-2.5 rounded-[14px] border border-line bg-white px-[18px] py-4">
        <div className="text-[13px] font-semibold tracking-wide text-muted uppercase">This request</div>
        <div className="flex justify-between text-sm">
          <span className="text-muted">Phone name</span>
          <span className="font-medium">{name}</span>
        </div>
      </div>
      <WarningNote>Clearing this app&apos;s data deletes the key. You&apos;d need to register again.</WarningNote>
      <div className="mt-auto flex flex-col gap-2.5">
        {note ? (
          <p role="status" className="text-center text-sm text-muted">
            {note}
          </p>
        ) : null}
        <button
          type="button"
          onClick={check}
          disabled={checking}
          className="h-[52px] rounded-xl border border-field bg-white text-base font-semibold disabled:opacity-60"
        >
          {checking ? "Checking…" : "Check approval status"}
        </button>
        <div className="flex justify-center">
          <SignOutButton who="employee" variant="text" />
        </div>
      </div>
    </Screen>
  );
}
