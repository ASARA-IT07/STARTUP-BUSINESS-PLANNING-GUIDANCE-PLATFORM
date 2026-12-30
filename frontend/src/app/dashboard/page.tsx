"use client";

import { RequireSignIn } from "@/components/onboarding/require-sign-in";
import { useEffect, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Sidebar from "@/components/sidebar/Sidebar";
import TopNavbar from "@/components/TopNavbar-onboarding";
import { loadProgress, pageAfterLogin } from "@/lib/onboarding/progress";
import { buildDashboard } from "@/lib/onboarding/dashboard";
import { businessName, loadUser } from "@/lib/onboarding/user";

const noSubscribe = () => () => {};

export default function DashboardPage() {
  // Saved answers live in the browser, so wait until we're in the browser to read them.
  const inBrowser = useSyncExternalStore(noSubscribe, () => true, () => false);
  return inBrowser ? (
    <RequireSignIn>
      <Dashboard />
    </RequireSignIn>
  ) : null;
}

function Dashboard() {
  const router = useRouter();
  const progress = loadProgress();
  const finished = Boolean(progress?.completed);

  // The dashboard is built from finished answers, so send everyone else back.
  useEffect(() => {
    if (!finished) router.replace(pageAfterLogin(progress));
  }, [finished, progress, router]);

  if (!progress || !finished) return null;

  const user = loadUser();
  const name = user?.businessName?.trim() || "";
  const { profileLine, stats, tasks, plan } = buildDashboard(progress.answers);

  return (
    <div className="flex min-h-screen font-sans">
      <Sidebar businessName={name || "Your business"} />

      <div className="flex-1 bg-ob-accent-932">
        {/* Pinned: the shared top bar stays visible while the page scrolls. */}
        <div className="sticky top-0 z-20">
          <TopNavbar
            title="Dashboard"
            hasUnreadNotifications
            onProfileClick={() => router.push("/settings")}
            onNotificationsClick={() => router.push("/settings?tab=notifications")}
          />
        </div>

        <main className="px-8 py-8">
          <h1 className="text-[26px] font-semibold text-ob-brand-406">Your next steps, in one place</h1>
          <p className="mt-1 text-sm text-[#5f6b63]">Build {businessName(user)} one decision at a time.</p>

          {/* What we know about the business */}
          <section
            aria-label="Business profile"
            className="mt-5 flex flex-wrap items-center gap-x-8 gap-y-1 rounded-xl bg-white px-5 py-4 shadow-sm"
          >
            {name && <p className="font-semibold text-ob-brand-406">{name}</p>}
            <p className="text-sm text-[#5f6b63]">{profileLine.join(" · ")}</p>
          </section>

          {/* Headline numbers */}
          <dl className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {stats.map((stat) => (
              <div key={stat.label} className="rounded-xl bg-white px-5 py-4 shadow-sm">
                <dt className="text-xs text-[#5f6b63]">{stat.label}</dt>
                <dd className="mt-1.5 text-2xl font-semibold text-[#27272a]">{stat.value}</dd>
                <dd className="mt-2 text-xs text-[#5f6b63]">{stat.detail}</dd>
              </div>
            ))}
          </dl>

          <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_380px]">
            {/* Starter tasks */}
            <section aria-labelledby="tasks-heading" className="rounded-xl bg-white px-5 py-5 shadow-sm">
              <h2 id="tasks-heading" className="text-lg font-semibold text-ob-brand-406">
                Start with these tasks
              </h2>
              <p className="mt-0.5 text-xs text-[#5f6b63]">A clearer plan starts with the missing details.</p>

              <ol className="mt-4 divide-y divide-ob-accent-953">
                {tasks.map((task, i) => (
                  // Highlight follows the mouse (or keyboard focus), not always the first task.
                  <li
                    key={task.title}
                    className="group flex items-center gap-5 rounded-lg px-3 py-4 transition-colors hover:bg-ob-accent-966 focus-within:bg-ob-accent-966"
                  >
                    <span className="w-6 text-sm text-[#5f6b63]">{String(i + 1).padStart(2, "0")}</span>
                    <div className="flex-1">
                      <p className="text-[15px] font-semibold text-[#27272a]">{task.title}</p>
                      <p className="mt-0.5 text-xs text-[#5f6b63]">{task.detail}</p>
                    </div>
                    <Link
                      href={task.href}
                      className="rounded-md px-4 py-2 text-[13px] font-semibold text-ob-brand-406 transition-colors group-hover:bg-ob-brand group-hover:text-white group-focus-within:bg-ob-brand group-focus-within:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-ob-brand focus-visible:ring-offset-2"
                    >
                      {task.action}
                      <span className="sr-only">: {task.title}</span>
                    </Link>
                  </li>
                ))}
              </ol>
            </section>

            {/* Launch plan by module */}
            <section aria-labelledby="plan-heading">
              <h2 id="plan-heading" className="text-lg font-semibold text-ob-brand-406">
                Your launch plan
              </h2>
              <p className="mt-0.5 text-xs text-[#5f6b63]">Pick up where you left off.</p>
              <ul className="mt-3 space-y-3">
                {plan.map((area) => (
                  <li key={area.module}>
                    <Link
                      href={area.href}
                      className="block rounded-xl bg-white px-4 py-4 shadow-sm transition hover:shadow-md"
                    >
                      <div className="flex items-baseline justify-between">
                        <p className="font-semibold text-ob-brand-406">{area.module}</p>
                        <p className="text-xs text-[#5f6b63]">Not started</p>
                      </div>
                      <p className="mt-0.5 text-xs text-[#5f6b63]">{area.description}</p>
                      <div className="mt-3 h-1.5 rounded-full bg-ob-accent-925" />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          </div>

          {/* Answers can change */}
          <section className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-ob-accent-966 px-5 py-4 shadow-sm">
            <div>
              <p className="text-sm font-semibold text-ob-brand-406">Built around your answers</p>
              <p className="mt-0.5 text-xs text-[#5f6b63]">
                Your plan can change as your business does. Update your answers whenever you need to.
              </p>
            </div>
            <Link href="/review" className="text-[13px] font-semibold text-ob-brand-406 hover:underline">
              Review answers
            </Link>
          </section>
        </main>
      </div>
    </div>
  );
}
