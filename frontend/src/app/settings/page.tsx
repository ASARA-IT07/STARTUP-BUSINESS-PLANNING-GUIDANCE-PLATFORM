"use client";

import { RequireSignIn } from "@/components/onboarding/require-sign-in";
import { Suspense, useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Bell } from "lucide-react";
import Sidebar from "@/components/sidebar/Sidebar";
import TopNavbar from "@/components/TopNavbar-onboarding";
import { Field } from "@/components/onboarding/auth";
import { buildDashboard } from "@/lib/onboarding/dashboard";
import { deleteAccount as removeAccount, updateProfile } from "@/lib/onboarding/account";
import { loadProgress } from "@/lib/onboarding/progress";
import { loadUser, type User } from "@/lib/onboarding/user";

const noSubscribe = () => () => {};
// The Questions tab only shows when frontend/.env.local turns it on (that file is never uploaded).
const SHOW_QUESTION_EDITOR = process.env.NEXT_PUBLIC_SHOW_QUESTION_EDITOR === "1";
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type Tab = "profile" | "notifications";

export default function SettingsPage() {
  // Saved details live in the browser, so wait until we're in the browser to read them.
  const inBrowser = useSyncExternalStore(noSubscribe, () => true, () => false);
  return inBrowser ? (
    <RequireSignIn>
      <Suspense>
        <Settings />
      </Suspense>
    </RequireSignIn>
  ) : null;
}

function Settings() {
  const router = useRouter();
  const searchParams = useSearchParams();
  // Signed in but no saved profile (shouldn't happen)? Show empty boxes to fill in.
  const [user, setUser] = useState<User>(() => loadUser() ?? { fullName: "" });
  // /settings?tab=notifications opens straight on Notifications (the bell links there).
  const tab: Tab = searchParams.get("tab") === "notifications" ? "notifications" : "profile";
  const setTab = (t: Tab) => router.replace(t === "profile" ? "/settings" : `/settings?tab=${t}`);

  return (
    <div className="flex min-h-screen font-sans">
      <Sidebar activeItem="Settings" businessName={user.businessName?.trim() || "Your business"} />

      <div className="flex-1 bg-[#e5ebe0]">
        {/* Pinned: the shared top bar stays visible while the page scrolls. */}
        <div className="sticky top-0 z-20">
          <TopNavbar
            title="Settings"
            hasUnreadNotifications={Boolean(loadProgress()?.completed)}
            onProfileClick={() => setTab("profile")}
            onNotificationsClick={() => setTab("notifications")}
          />
        </div>

        <main className="px-8 py-8">
          <div role="tablist" aria-label="Settings sections" className="flex w-fit">
            {(["profile", "notifications"] as const).map((t) => (
              <button
                key={t}
                role="tab"
                id={`tab-${t}`}
                aria-selected={tab === t}
                aria-controls={`panel-${t}`}
                onClick={() => setTab(t)}
                className={`border-b-[5px] px-6 pb-2 text-sm capitalize transition ${
                  tab === t
                    ? "border-[#335e48] font-semibold text-[#2f5240]"
                    : "border-[#c9d4c5] text-[#5f6b63] hover:text-[#2f5240]"
                }`}
              >
                {t}
              </button>
            ))}
            {SHOW_QUESTION_EDITOR && (
              <button
                role="tab"
                aria-selected={false}
                onClick={() => router.push("/settings/questions")}
                className="border-b-[5px] border-[#c9d4c5] px-6 pb-2 text-sm text-[#5f6b63] transition hover:text-[#2f5240]"
              >
                Questions
              </button>
            )}
          </div>

          <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} className="mt-6 max-w-[1000px]">
            {tab === "profile" ? (
              <ProfileTab user={user} onSaved={setUser} />
            ) : (
              <NotificationsTab />
            )}
          </div>
        </main>
      </div>
    </div>
  );
}

type ProfileErrors = { fullName?: string; email?: string };

function ProfileTab({ user, onSaved }: { user: User; onSaved: (user: User) => void }) {
  const router = useRouter();
  const [errors, setErrors] = useState<ProfileErrors>({});
  const [saved, setSaved] = useState(false);
  const [formKey, setFormKey] = useState(0); // bumping it resets the form to the saved details
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [saving, setSaving] = useState(false);
  const [requestError, setRequestError] = useState("");

  async function handleSave(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const text = (name: string) => String(form.get(name) ?? "").trim();

    const found: ProfileErrors = {};
    if (!text("fullName")) found.fullName = "Enter your full name";
    if (!EMAIL_PATTERN.test(text("email"))) found.email = "Enter a valid email, like name@example.com";
    setErrors(found);
    if (Object.keys(found).length > 0) {
      setSaved(false);
      return;
    }

    const next: User = {
      fullName: text("fullName"),
      businessName: text("businessName") || undefined,
      email: text("email").toLowerCase(),
      phone: text("phone") || undefined,
      region: text("region") || undefined,
    };
    setSaving(true);
    setRequestError("");
    try {
      const updated = await updateProfile(next);
      if (!updated) {
        setErrors({ email: "Another account already uses this email." });
        setSaved(false);
        return;
      }
      onSaved(updated);
      setSaved(true);
    } catch (error) {
      setRequestError(
        error instanceof Error ? error.message : "Could not save your profile.",
      );
      setSaved(false);
    } finally {
      setSaving(false);
    }
  }

  function handleCancel() {
    setErrors({});
    setSaved(false);
    setFormKey((k) => k + 1);
  }

  function exportData() {
    const data = { user: loadUser(), answers: loadProgress() };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "asara-my-data.json";
    link.click();
    URL.revokeObjectURL(url);
  }

  async function deleteAccount() {
    setSaving(true);
    setRequestError("");
    try {
      await removeAccount();
      router.push("/start");
    } catch (error) {
      setRequestError(
        error instanceof Error ? error.message : "Could not delete your account.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <h2 className="text-sm font-semibold text-[#2f5240]">Profile</h2>
      <form
        key={formKey}
        onSubmit={handleSave}
        noValidate
        className="mt-3 rounded-xl bg-white px-10 py-7 shadow-sm"
        onChange={() => setSaved(false)}
      >
        {requestError && (
          <p className="mb-4 text-sm text-[#b3261e]" role="alert">
            {requestError}
          </p>
        )}
        <div className="grid gap-x-6 gap-y-5 md:grid-cols-2">
          <Field label="Full name" name="fullName" type="text" placeholder="Kasun Perera" autoComplete="name"
            defaultValue={user.fullName} error={errors.fullName} />
          <Field label="Email" name="email" type="email" placeholder="you@example.com" autoComplete="email"
            defaultValue={user.email} error={errors.email} />
          <Field label="Business name (optional)" name="businessName" type="text" placeholder="Willow & Co."
            autoComplete="organization" defaultValue={user.businessName} />
          <Field label="Phone (optional)" name="phone" type="tel" placeholder="+94 77 123 4567" autoComplete="tel"
            defaultValue={user.phone} />
          <Field label="Region" name="region" type="text" placeholder="Sri Lanka" autoComplete="country-name"
            defaultValue={user.region} />
        </div>

        <div className="mt-6 flex items-center gap-3">
          <button
            type="submit"
            disabled={saving}
            className="rounded-md bg-[#335e48] px-4 py-2 text-[13px] font-semibold text-white hover:bg-[#2a4f3c] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#335e48] focus-visible:ring-offset-2 disabled:opacity-60"
          >
            Save changes
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleCancel}
            className="rounded-md border border-[#9aaea2] bg-white px-4 py-2 text-[13px] font-semibold text-[#2f5240] hover:bg-[#f2f8ee] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#335e48]"
          >
            Cancel
          </button>
          <p aria-live="polite" className="text-sm font-semibold text-[#2f6b3f]">
            {saved ? "Changes saved." : ""}
          </p>
        </div>
      </form>

      <h2 className="mt-8 text-sm font-semibold text-[#2f5240]">Data and privacy</h2>
      <div className="mt-3 divide-y divide-[#e7ece5] rounded-xl bg-white px-6 shadow-sm">
        <div className="flex items-center justify-between py-4">
          <p className="text-sm text-[#27272a]">Export my data</p>
          <button type="button" onClick={exportData} className="text-sm font-semibold text-[#2f5240] hover:underline">
            Download
          </button>
        </div>
        <div className="flex items-center justify-between py-4">
          <p className="text-sm text-[#27272a]">Delete my account</p>
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            className="text-sm font-semibold text-[#b3261e] hover:underline"
          >
            Delete
          </button>
        </div>
      </div>

      {confirmDelete && <DeleteDialog onConfirm={() => void deleteAccount()} onCancel={() => setConfirmDelete(false)} />}
    </>
  );
}

function DeleteDialog({ onConfirm, onCancel }: { onConfirm: () => void; onCancel: () => void }) {
  const cancelRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    cancelRef.current?.focus(); // the safe choice gets focus first
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCancel]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1f2d25]/40 px-6" onClick={onCancel}>
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="delete-title"
        aria-describedby="delete-desc"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[460px] rounded-xl bg-white p-8 shadow-xl"
      >
        <h2 id="delete-title" className="text-xl font-semibold text-gray-900">
          Delete your account?
        </h2>
        <p id="delete-desc" className="mt-3 text-[15px] leading-relaxed text-[#3f4943]">
          This removes your profile and all your answers. You can&apos;t undo this.
        </p>
        <div className="mt-6 flex gap-3">
          <button
            type="button"
            onClick={onConfirm}
            className="rounded-md bg-[#b3261e] px-4 py-2 text-[13px] font-semibold text-white hover:bg-[#95201a] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#b3261e] focus-visible:ring-offset-2"
          >
            Delete account
          </button>
          <button
            ref={cancelRef}
            type="button"
            onClick={onCancel}
            className="rounded-md border border-[#9aaea2] bg-white px-4 py-2 text-[13px] font-semibold text-[#2f5240] hover:bg-[#f2f8ee] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#335e48]"
          >
            Keep my account
          </button>
        </div>
      </div>
    </div>
  );
}

function NotificationsTab() {
  const progress = loadProgress();
  const items: { title: string; detail: string }[] = [];

  if (progress?.completed) {
    const { tasks, stats } = buildDashboard(progress.answers);
    items.push({ title: "Your dashboard is ready", detail: "Built from your answers" });
    if (tasks[0]) items.push({ title: `Next up: ${tasks[0].title}`, detail: tasks[0].detail });
    if (stats[3]?.value === "Just you")
      items.push({ title: "Marketing has no owner yet", detail: "Organization · Decide what you'll handle yourself" });
  } else {
    items.push({ title: "Finish your questions", detail: "Answer them to build your dashboard" });
  }

  return (
    <>
      <h2 className="text-sm font-semibold text-[#2f5240]">Notifications</h2>
      <ul className="mt-3 divide-y divide-[#e7ece5] rounded-xl bg-white px-6 shadow-sm">
        {items.map((item) => (
          <li key={item.title} className="flex items-start gap-3 py-4">
            <Bell size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-[#5b8461]" />
            <div>
              <p className="text-sm font-medium text-[#27272a]">{item.title}</p>
              <p className="mt-0.5 text-xs text-[#5f6b63]">{item.detail}</p>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
