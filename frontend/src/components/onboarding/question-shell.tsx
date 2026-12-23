// The frame around every questionnaire screen: white header, progress label and bar.
// Used by the questions, Resume, Review and Result. The header always offers Settings
// and Log out, so they're reachable from every signed-in page.
import Link from "next/link";
import { LogOut, Settings } from "lucide-react";

const headerLink =
  "flex items-center gap-1.5 rounded-md px-3 py-2 text-[13px] font-medium text-[#2f5240] hover:bg-[#f2f8ee] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#335e48]";

type QuestionShellProps = {
  label: string; // e.g. "Question 3 out of 10"
  progress: number; // 0 to 1
  onSaveAndExit?: () => void; // hides the button when not given
  children: React.ReactNode;
};

export function QuestionShell({ label, progress, onSaveAndExit, children }: QuestionShellProps) {
  const percent = Math.round(Math.min(Math.max(progress, 0), 1) * 100);

  return (
    <div className="min-h-screen bg-[#f2f8ee] font-sans">
      <header className="flex h-20 items-center justify-end gap-2 rounded-b-xl bg-white px-6 shadow-[0_4px_8px_rgba(47,82,64,0.12)] md:h-[132px] md:items-start md:px-[50px] md:pt-[52px]">
        {/* On phones only the icons show, so all three buttons fit. */}
        <Link href="/settings" aria-label="Settings" className={headerLink}>
          <Settings size={16} aria-hidden="true" />
          <span className="hidden sm:inline">Settings</span>
        </Link>
        {/* Answers save after every change, so logging out never loses progress. */}
        <Link href="/logout" aria-label="Log out" className={headerLink}>
          <LogOut size={16} aria-hidden="true" />
          <span className="hidden sm:inline">Log out</span>
        </Link>
        {onSaveAndExit && (
          <button
            type="button"
            onClick={onSaveAndExit}
            className="ml-2 rounded-md border border-[#9aaea2] px-4 py-2 text-[13px] font-medium text-[#2f5240] hover:bg-[#f2f8ee] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#335e48]"
          >
            Save and exit
          </button>
        )}
      </header>

      <div className="px-6 pt-8 md:px-[88px]">
        <p className="text-sm text-[#5f6b63]">{label}</p>
        <div
          role="progressbar"
          aria-label={label}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent}
          className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[#d3ded0]"
        >
          <div className="h-full rounded-full bg-[#335e48] transition-[width] duration-300" style={{ width: `${percent}%` }} />
        </div>
      </div>

      <main className="px-6 pb-16 pt-10 md:pt-[96px]">{children}</main>
    </div>
  );
}
