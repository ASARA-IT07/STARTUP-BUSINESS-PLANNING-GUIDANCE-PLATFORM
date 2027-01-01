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
  const [serverError, setServerError] = useState("");

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const found = checkSignup(form);
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setBusy(true);
    setServerError("");
    const email = String(form.get("email")).trim();
    const result = await createAccount(email, String(form.get("password")), {
      fullName: String(form.get("fullName")).trim(),
      businessName: String(form.get("businessName") ?? "").trim() || undefined,
    });
    setBusy(false);

    if (result.ok) router.push("/questions");
    else if (result.reason === "taken")
      setErrors({ email: "There's already an account with this email. Log in instead." });
    else setServerError(result.message);
  }

  function clearError(field: keyof SignupErrors) {
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: undefined }));
  }

  return (
    <main className="grid min-h-screen font-sans md:grid-cols-[54%_46%]">
      <section className="flex items-center justify-center bg-white px-6 py-12">
        <div className="w-full max-w-md">
          <h1 className="mb-6 text-3xl font-semibold text-gray-900">Create your account</h1>

          {serverError && (
            <div role="alert" className="mb-5 rounded-md border border-[#f1c4bf] bg-[#fbebe9] px-4 py-3 text-sm">
              <p className="font-semibold text-[#b3261e]">{serverError}</p>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="space-y-5">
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
              className="w-full rounded-md bg-ob-brand py-2.5 text-sm font-medium text-white hover:bg-ob-brand-394 focus:outline-none focus-visible:ring-2 focus-visible:ring-ob-brand focus-visible:ring-offset-2 disabled:opacity-60"
            >
              {busy ? "Creating account…" : "Create account"}
            </button>
          </form>

          <p className="mt-5 text-sm text-gray-500">
            Already have an account?{" "}
            <Link href="/login" className="font-semibold text-ob-brand hover:underline">
              Log in
            </Link>
          </p>
        </div>
      </section>

      <GreenPanel />
    </main>
  );
}
