"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Field, GreenPanel } from "@/components/onboarding/auth";
import { signIn } from "@/lib/onboarding/account";
import { loadProgress, pageAfterLogin } from "@/lib/onboarding/progress";

type LoginErrors = {
  email?: string;
  password?: string;
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function LoginPage() {
  const router = useRouter();
  const [errors, setErrors] = useState<LoginErrors>({});
  const [wrongDetails, setWrongDetails] = useState(false);
  const [busy, setBusy] = useState(false);
  const [serverError, setServerError] = useState("");

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const email = String(form.get("email") ?? "").trim();
    const password = String(form.get("password") ?? "");

    const found: LoginErrors = {};
    if (!EMAIL_PATTERN.test(email)) found.email = "Enter a valid email, like name@example.com";
    if (!password) found.password = "Enter your password";
    setErrors(found);

    if (Object.keys(found).length > 0) {
      setWrongDetails(false);
      return;
    }

    setBusy(true);
    setServerError("");
    const result = await signIn(email, password);
    setBusy(false);

    if (result.ok) router.push(pageAfterLogin(loadProgress()));
    else if (result.reason === "wrong") setWrongDetails(true);
    else {
      setWrongDetails(false);
      setServerError(result.message);
    }
  }

  function clearError(field: keyof LoginErrors) {
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: undefined }));
  }

  return (
    <main className="grid min-h-screen font-sans md:grid-cols-[46%_54%]">
      <GreenPanel />

      <section className="flex items-center justify-center bg-white px-6 py-12">
        <div className="w-full max-w-md">
          <h1 className="mb-6 text-3xl font-semibold text-ob-brand">Welcome back</h1>

          {wrongDetails && (
            <div role="alert" className="mb-5 rounded-md border border-[#f1c4bf] bg-[#fbebe9] px-4 py-3 text-sm">
              <p className="font-semibold text-[#b3261e]">The email and password don&apos;t match.</p>
              <p className="text-[#b3261e]">Check them and try again.</p>
            </div>
          )}

          {serverError && (
            <div role="alert" className="mb-5 rounded-md border border-[#f1c4bf] bg-[#fbebe9] px-4 py-3 text-sm">
              <p className="font-semibold text-[#b3261e]">{serverError}</p>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="space-y-5">
            <Field
              label="Email"
              name="email"
              type="email"
              placeholder="you@example.com"
              autoComplete="email"
              error={errors.email}
              onChange={() => clearError("email")}
            />

            <div>
              <Field
                label="Password"
                name="password"
                type="password"
                placeholder="At least 8 characters"
                autoComplete="current-password"
                error={errors.password}
                invalid={wrongDetails}
                onChange={() => {
                  clearError("password");
                  setWrongDetails(false);
                }}
              />
              <div className="mt-2 text-right">
                <Link href="/forgot-password" className="text-sm font-semibold text-ob-brand-406 hover:underline">
                  Forgot password?
                </Link>
              </div>
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-md bg-ob-brand py-2.5 text-sm font-medium text-white hover:bg-ob-brand-394 focus:outline-none focus-visible:ring-2 focus-visible:ring-ob-brand focus-visible:ring-offset-2 disabled:opacity-60"
            >
              {busy ? "Logging in…" : "Log in"}
            </button>
          </form>

          <p className="mt-5 text-sm text-gray-500">
            New here?{" "}
            <Link href="/signup" className="font-semibold text-ob-brand hover:underline">
              Create an account
            </Link>
          </p>
        </div>
      </section>
    </main>
  );
}
