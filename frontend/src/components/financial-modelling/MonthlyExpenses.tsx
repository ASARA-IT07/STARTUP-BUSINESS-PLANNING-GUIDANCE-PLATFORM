"use client";

// The regular monthly costs of the whole business, and the profit left after them.
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Trash2 } from "lucide-react";
import DownloadMenu from "@/components/downloads/DownloadMenu";
import SaveButton from "@/components/financial-modelling/SaveButton";
import Dialog from "@/components/prod-servs/Dialog";
import type { DownloadTable } from "@/lib/downloads";
import {
  createExpense,
  deleteExpense,
  getBusinessProjection,
  listExpenses,
  updateExpense,
  type BusinessMonth,
  type Expense,
  type SalesAssumption,
} from "@/lib/financialModellingApi";
import { errorMessage, needsLogin } from "@/lib/prodServsApi";

const labelStyle = "text-[9px] text-gray-600";
const inputStyle =
  "mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-[11px] outline-none focus:border-[#1f5136]";

const EMPTY_FORM = { name: "", monthlyAmount: "" };

const money = (amount: number) =>
  amount.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default function MonthlyExpenses({ savedPricing }: { savedPricing: SalesAssumption[] }) {
  const router = useRouter();
  const nameRef = useRef<HTMLInputElement>(null);
  const [expenses, setExpenses] = useState<Expense[] | null>(null); // null = still loading
  const [firstMonth, setFirstMonth] = useState<BusinessMonth | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [editing, setEditing] = useState<Expense | null>(null); // null = adding a new one
  const [deleting, setDeleting] = useState<Expense | null>(null);
  const [changes, setChanges] = useState(0); // goes up after every change, to load again
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    let outdated = false;
    Promise.all([listExpenses(), getBusinessProjection()])
      .then(([loaded, months]) => {
        if (outdated) return;
        setExpenses(loaded);
        setFirstMonth(months[0] ?? null);
      })
      .catch((problem) => {
        if (outdated) return;
        if (needsLogin(problem)) router.replace("/login");
        else setError(errorMessage(problem));
      });
    return () => {
      outdated = true;
    };
  }, [changes, savedPricing, router]);

  function showError(problem: unknown) {
    if (needsLogin(problem)) router.replace("/login");
    else setError(errorMessage(problem));
  }

  function change(field: keyof typeof EMPTY_FORM, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
    setSaved(false);
  }

  // With an expense, the form edits it. Without one, the form is empty for a new expense.
  function showForm(expense: Expense | null) {
    setEditing(expense);
    setForm(
      expense
        ? { name: expense.name, monthlyAmount: String(expense.monthlyAmount) }
        : EMPTY_FORM,
    );
    setError("");
    setSaved(false);
    if (expense) nameRef.current?.focus();
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const expense = { name: form.name, monthlyAmount: Number(form.monthlyAmount) };
      if (editing) await updateExpense(editing.id, expense);
      else await createExpense(expense);
      showForm(null);
      setSaved(true);
      setChanges((count) => count + 1);
    } catch (problem) {
      showError(problem);
    } finally {
      setBusy(false);
    }
  }

  async function confirmDelete() {
    if (!deleting || busy) return;
    setBusy(true);
    setError("");
    try {
      await deleteExpense(deleting.id);
      if (editing?.id === deleting.id) showForm(null);
      setChanges((count) => count + 1);
    } catch (problem) {
      showError(problem);
    } finally {
      setDeleting(null);
      setBusy(false);
    }
  }

  const total = (expenses ?? []).reduce((sum, expense) => sum + expense.monthlyAmount, 0);

  async function getTable(): Promise<DownloadTable> {
    const rows = await listExpenses();
    return {
      fileName: "monthly-expenses",
      title: "Monthly Expenses",
      headings: ["Expense", "Monthly Amount (LKR)"],
      rows: rows.map((expense) => [expense.name, expense.monthlyAmount]),
    };
  }

  return (
    <section className="mt-5 rounded-xl border border-gray-200 bg-white p-4">
      <div className="flex items-start justify-between">
        <div>
          <h2 className="text-[13px] font-bold text-[#1f4d36]">Monthly Expenses</h2>
          <p className="mt-1 text-[10px] text-gray-600">
            Regular costs of your whole business, such as rent, internet and salaries.
          </p>
        </div>
        <DownloadMenu getTable={getTable} onError={showError} />
      </div>

      <div className="mt-3 grid grid-cols-2 gap-5">
        {/* Left: add or edit one expense, and the profit */}
        <div>
          <form onSubmit={handleSubmit} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="expense-name" className={labelStyle}>Expense</label>
                <input
                  ref={nameRef}
                  id="expense-name"
                  required
                  maxLength={100}
                  placeholder="Rent"
                  value={form.name}
                  onChange={(e) => change("name", e.target.value)}
                  className={inputStyle}
                />
              </div>

              <div>
                <label htmlFor="expense-amount" className={labelStyle}>Amount each month (LKR)</label>
                <input
                  id="expense-amount"
                  type="number"
                  required
                  min={0}
                  max={9999999999.99}
                  step="0.01"
                  placeholder="25000"
                  value={form.monthlyAmount}
                  onChange={(e) => change("monthlyAmount", e.target.value)}
                  className={inputStyle}
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 text-[11px]">
              {error ? (
                <p role="alert" className="mr-auto text-red-600">{error}</p>
              ) : (
                editing && <p className="mr-auto text-gray-600">Editing {editing.name}</p>
              )}
              {editing && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => showForm(null)}
                  className="rounded-lg border border-gray-300 bg-white px-5 py-2.5 font-medium text-gray-800"
                >
                  Cancel
                </button>
              )}
              <SaveButton saving={busy} saved={saved} />
            </div>
          </form>

          <div className="mt-3 rounded-lg bg-[#e6ede2] p-3">
            <p className="text-[9px] text-gray-600">
              Estimated profit of your whole business in the first month (LKR)
            </p>
            {firstMonth ? (
              <>
                <p
                  className={`mt-1 text-[16px] font-bold ${
                    firstMonth.profit < 0 ? "text-red-600" : "text-[#1f4d36]"
                  }`}
                >
                  {money(firstMonth.profit)}
                </p>
                <p className="mt-1 text-[9px] text-gray-600">
                  Revenue {money(firstMonth.revenue)} − cost of items sold{" "}
                  {money(firstMonth.expenses - total)} − monthly expenses {money(total)}
                </p>
              </>
            ) : (
              <p className="mt-1 text-[10px]">Save the pricing of an item above to see this.</p>
            )}
          </div>
        </div>

        {/* Right: the saved expenses */}
        {expenses === null ? (
          <p role="status" className="text-[11px] text-gray-600">
            {error ? "Your expenses could not be loaded." : "Loading your expenses..."}
          </p>
        ) : expenses.length === 0 ? (
          <p className="py-6 text-center text-[11px] text-gray-600">
            You have no expenses yet. Add your first one on the left.
          </p>
        ) : (
          <table className="h-fit w-full text-left text-[10px]">
            <thead>
              <tr className="bg-[#eaf0e6] text-gray-700">
                <th className="px-4 py-3 font-medium">Expense</th>
                <th className="px-4 py-3 text-right font-medium">Each Month (LKR)</th>
                <th className="w-[90px] px-4 py-3 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {expenses.map((expense) => (
                <tr key={expense.id} className="border-b border-gray-200">
                  <td className="break-words px-4 py-3 font-bold text-gray-900">{expense.name}</td>
                  <td className="px-4 py-3 text-right text-gray-700">{money(expense.monthlyAmount)}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3 text-gray-600">
                      <button aria-label={`Edit ${expense.name}`} disabled={busy} onClick={() => showForm(expense)}>
                        <Pencil size={13} />
                      </button>
                      <button aria-label={`Delete ${expense.name}`} disabled={busy} onClick={() => setDeleting(expense)}>
                        <Trash2 size={13} className="text-red-600" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="font-bold text-[#1f4d36]">
                <td className="px-4 py-3">Total</td>
                <td className="px-4 py-3 text-right">{money(total)}</td>
                <td />
              </tr>
            </tfoot>
          </table>
        )}
      </div>

      {deleting && (
        <Dialog title={`Delete ${deleting.name}?`} onClose={() => setDeleting(null)}>
          <p className="mt-2 text-[11px] text-gray-600">You can&apos;t undo this.</p>
          <div className="mt-5 flex justify-end gap-3 text-[11px] font-semibold">
            <button
              autoFocus
              onClick={() => setDeleting(null)}
              className="rounded-lg border border-gray-300 bg-white px-6 py-2 text-gray-800"
            >
              Cancel
            </button>
            <button
              disabled={busy}
              onClick={confirmDelete}
              className="rounded-lg bg-red-600 px-6 py-2 text-white disabled:opacity-60"
            >
              {busy ? "Deleting..." : "Delete"}
            </button>
          </div>
        </Dialog>
      )}
    </section>
  );
}
