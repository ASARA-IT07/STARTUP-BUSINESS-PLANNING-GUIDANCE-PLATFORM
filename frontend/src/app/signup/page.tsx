"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Field, GreenPanel } from "@/components/onboarding/auth";
import { createAccount } from "@/lib/onboarding/account";

type SignupErrors = {
  fullName?: string;
  email?: string;
  password?: string;
  confirmPassword?: string;
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function checkSignup(form: FormData): SignupErrors {
  const fullName = String(form.get("fullName") ?? "").trim();
  const email = String(form.get("email") ?? "").trim();
  const password = String(form.get("password") ?? "");
  const confirmPassword = String(form.get("confirmPassword") ?? "");

  const errors: SignupErrors = {};
  if (!fullName) errors.fullName = "Enter your full name";
  if (!EMAIL_PATTERN.test(email)) errors.email = "Enter a valid email, like name@example.com";
  if (password.length < 8) errors.password = "Use at least 8 characters";
  if (!confirmPassword) errors.confirmPassword = "Repeat your password";
  else if (confirmPassword !== password) errors.confirmPassword = "Passwords don't match";
  return errors;
}

export default function SignupPage() {
  const router = useRouter();
  const [errors, setErrors] = useState<SignupErrors>({});
  const [busy, setBusy] = useState(false);
  const [requestError, setRequestError] = useState("");

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const found = checkSignup(form);
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setBusy(true);
    setRequestError("");
    const email = String(form.get("email")).trim();
    let created = false;
    let requestFailed = false;
    try {
      created = await createAccount(email, String(form.get("password")), {
        fullName: String(form.get("fullName")).trim(),
        businessName: String(form.get("businessName") ?? "").trim() || undefined,
      });
    } catch (error) {
      requestFailed = true;
      setRequestError(
        error instanceof Error
          ? error.message
          : "Could not create your account. Try again.",
      );
    } finally {
      setBusy(false);
    }

    if (!created && !requestFailed) {
      setErrors({ email: "There's already an account with this email. Log in instead." });
      return;
    }
    if (requestFailed) return;
    // Signed in as the new account, which starts with no answers: go to Question 1.
    router.push("/questions");
  }

  // Hide a field's error as soon as the user starts fixing it.
  function clearError(field: keyof SignupErrors) {
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: undefined }));
  }

  return (
    <main className="grid min-h-screen font-sans md:grid-cols-[54%_46%]">
      <section className="flex items-center justify-center bg-white px-6 py-12">
        <div className="w-full max-w-md">
          <h1 className="mb-6 text-3xl font-semibold text-gray-900">Create your account</h1>

          <form onSubmit={handleSubmit} noValidate className="space-y-5">
            {requestError && (
              <div role="alert" className="rounded-md border border-[#f1c4bf] bg-[#fbebe9] px-4 py-3 text-sm text-[#b3261e]">
                {requestError}
              </div>
            )}
            <Field
              label="Full name"
              name="fullName"
              type="text"
              placeholder="Kasun Perera"
              autoComplete="name"
              error={errors.fullName}
              onChange={() => clearError("fullName")}
            />
            <Field
              label="Business name (optional)"
              name="businessName"
              type="text"
              placeholder="Willow & Co."
              autoComplete="organization"
              hint="No name yet? Leave it blank and add it later."
            />
            <Field
              label="Email"
              name="email"
              type="email"
              placeholder="you@example.com"
              autoComplete="email"
              error={errors.email}
              onChange={() => clearError("email")}
            />
            <Field
              label="Password"
              name="password"
              type="password"
              placeholder="At least 8 characters"
              autoComplete="new-password"
              error={errors.password}
              onChange={() => clearError("password")}
            />
            <Field
              label="Confirm password"
              name="confirmPassword"
              type="password"
              placeholder="Repeat your password"
              autoComplete="new-password"
              error={errors.confirmPassword}
              onChange={() => clearError("confirmPassword")}
            />

            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-md bg-[#335e48] py-2.5 text-sm font-medium text-white hover:bg-[#2a4f3c] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#335e48] focus-visible:ring-offset-2 disabled:opacity-60"
            >
              {busy ? "Creating account…" : "Create account"}
            </button>
          </form>

          <p className="mt-5 text-sm text-gray-500">
            Already have an account?{" "}
            <Link href="/login" className="font-semibold text-[#335e48] hover:underline">
              Log in
            </Link>
          </p>
        </div>
      </section>

      <GreenPanel />
    </main>
  );
}
