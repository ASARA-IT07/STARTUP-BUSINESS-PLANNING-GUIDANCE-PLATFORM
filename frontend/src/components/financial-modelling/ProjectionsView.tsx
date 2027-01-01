"use client";

// The Sales Projections page: one item's graph, and a form to record what it sold.
import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import ProjectionGraph from "@/components/financial-modelling/ProjectionGraph";
import DownloadMenu from "@/components/downloads/DownloadMenu";
import SaveButton from "@/components/financial-modelling/SaveButton";
import Dialog from "@/components/prod-servs/Dialog";
import Sidebar from "@/components/sidebar/Sidebar";
import TopNavbar from "@/components/TopNavbar";
import {
  addMonths,
  currentMonth,
  deleteMonth,
  getProjection,
  monthName,
  saveMonth,
  type ItemMonth,
  type ItemProjection,
} from "@/lib/financialModellingApi";
import type { DownloadTable } from "@/lib/downloads";
import { errorMessage, listItems, needsLogin, type Item } from "@/lib/prodServsApi";

const labelStyle = "text-[9px] text-gray-600";
const inputStyle =
  "mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-[11px] outline-none focus:border-[#1f5136]";

const EMPTY_FORM = { month: "", unitsSold: "", extraCosts: "" };

const MONTHS_BACK = 60; // the backend accepts sales from the last 5 years
const MONTH_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;

// What the form shows for a month: its recorded numbers, or empty boxes
function startingForm(month: string, months: ItemMonth[]) {
  const recorded = months.find((data) => data.month === month && data.kind === "actual");
  return {
    month,
    unitsSold: recorded ? String(recorded.unitsSold) : "",
    extraCosts: recorded ? String(recorded.extraCosts) : "",
  };
}

// The same sums as the backend, so the graph can change before anything is saved
function withTypedMonth(
  months: ItemMonth[],
  item: Item,
  typed: { month: string; unitsSold: number; extraCosts: number },
): ItemMonth[] {
  const recorded = months.find((data) => data.month === typed.month && data.kind === "actual");
  // A month that was saved before keeps the prices of that time
  const { sellingPrice, costPrice } = recorded ?? item;
  const revenue = typed.unitsSold * sellingPrice;
  const expenses = typed.unitsSold * costPrice + typed.extraCosts;
  const data: ItemMonth = {
    ...typed,
    kind: "actual",
    sellingPrice,
    costPrice,
    revenue,
    expenses,
    profit: revenue - expenses,
  };
  return [...months.filter((one) => one.month !== typed.month), data].sort((a, b) =>
    a.month.localeCompare(b.month),
  );
}

export default function ProjectionsView({ startItemId }: { startItemId?: string }) {
  const router = useRouter();
  const [items, setItems] = useState<Item[] | null>(null); // null = still loading
  const [itemId, setItemId] = useState("");
  const [projection, setProjection] = useState<ItemProjection | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [loadError, setLoadError] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [saved, setSaved] = useState(false); // the Save button says "Saved"
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false); // the delete window is open

  useEffect(() => {
    let leftPage = false;
    Promise.all([listItems("PRODUCT"), listItems("SERVICE")])
      .then(([products, services]) => {
        if (leftPage) return;
        const all = [...products, ...services];
        setItems(all);
        setItemId((all.find((item) => item.id === startItemId) ?? all[0])?.id ?? "");
      })
      .catch((problem) => {
        if (leftPage) return;
        if (needsLogin(problem)) router.replace("/login");
        else setLoadError(errorMessage(problem));
      });
    return () => {
      leftPage = true;
    };
  }, [startItemId, router]);

  // Loads the graph again whenever another item is chosen
  useEffect(() => {
    if (!itemId) return;
    let changedItem = false;
    getProjection(itemId)
      .then((loaded) => {
        if (changedItem) return;
        setProjection(loaded);
        setForm(startingForm(currentMonth(), loaded.months));
      })
      .catch((problem) => {
        if (changedItem) return;
        if (needsLogin(problem)) router.replace("/login");
        else setLoadError(errorMessage(problem));
      });
    return () => {
      changedItem = true;
    };
  }, [itemId, router]);

  function chooseItem(id: string) {
    setItemId(id);
    setProjection(null);
    setLoadError("");
    setError("");
    setMessage("");
    setSaved(false);
  }

  function chooseMonth(month: string) {
    setForm(startingForm(month, projection?.months ?? []));
    setError("");
    setMessage("");
    setSaved(false);
  }

  function change(field: "unitsSold" | "extraCosts", value: string) {
    setForm((current) => ({ ...current, [field]: value }));
    setMessage("");
    setSaved(false);
  }

  const item = items?.find((one) => one.id === itemId);
  const unitsSold = Number(form.unitsSold);
  const extraCosts = Number(form.extraCosts);
  const recorded = projection?.months.some(
    (data) => data.month === form.month && data.kind === "actual",
  );

  const latestMonth = currentMonth();
  const earliestMonth = addMonths(latestMonth, -MONTHS_BACK);
  const canPreview =
    form.unitsSold !== "" &&
    unitsSold >= 0 &&
    extraCosts >= 0 &&
    MONTH_PATTERN.test(form.month) &&
    form.month >= earliestMonth &&
    form.month <= latestMonth;

  const months =
    item && projection && canPreview
      ? withTypedMonth(projection.months, item, { month: form.month, unitsSold, extraCosts })
      : (projection?.months ?? []);

  function showError(problem: unknown) {
    if (needsLogin(problem)) router.replace("/login");
    else setError(errorMessage(problem));
  }

  // The saved months of this item, for the download
  async function getTable(): Promise<DownloadTable> {
    const { months: savedMonths } = await getProjection(itemId);
    return {
      fileName: `sales-projections-${item!.code}`,
      title: `Sales Projections: ${item!.name} (${item!.code})`,
      headings: [
        "Month",
        "Recorded or Forecast",
        "Units",
        "Selling Price (LKR)",
        "Cost Price (LKR)",
        "Extra Costs (LKR)",
        "Revenue (LKR)",
        "Expenses (LKR)",
        "Profit (LKR)",
      ],
      rows: savedMonths.map((data) => [
        monthName(data.month),
        data.kind === "actual" ? "Recorded" : "Forecast",
        data.unitsSold,
        data.sellingPrice,
        data.costPrice,
        data.extraCosts,
        data.revenue,
        data.expenses,
        data.profit,
      ]),
    };
  }

  // Runs one change, loads the saved numbers again, and clears the form for the next month
  async function run(action: () => Promise<void>, done: string): Promise<boolean> {
    if (busy) return false;
    setBusy(true);
    setError("");
    setMessage("");
    setSaved(false);
    try {
      await action();
      const loaded = await getProjection(itemId);
      setProjection(loaded);
      setForm(EMPTY_FORM);
      setMessage(done);
      return true;
    } catch (problem) {
      showError(problem);
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const worked = await run(
      () => saveMonth(itemId, form.month, { unitsSold, extraCosts }),
      `${monthName(form.month)} saved`,
    );
    if (worked) setSaved(true);
  }

  return (
    <div className="flex min-h-screen">
      <Sidebar />

      <div className="flex-1 bg-[#F4F7F2]">
        <TopNavbar title="Financial Modelling" />

        <main className="min-h-screen bg-[#f0f4ec] px-5 py-6 text-gray-800">
          <header className="flex items-start justify-between">
            <div>
              <h1 className="text-[26px] font-bold text-[#1f4d36]">Sales Projections</h1>
              <p className="mt-1 text-[12px] text-gray-600">
                See how the profit and expenses of one product or service change each month.
              </p>
            </div>

            <Link
              href={`/financial-modelling/pricing-sales-assumptions${itemId && `?item=${itemId}`}`}
              className="flex items-center gap-2 rounded-lg border border-gray-300 bg-white px-5 py-2.5 text-[11px] font-medium text-gray-800"
            >
              <ArrowLeft size={12} />
              Back to Pricing
            </Link>
          </header>

          {items && items.length > 0 && (
            <div className="mt-5 flex items-end justify-between">
              <div className="w-[320px]">
                <label htmlFor="item" className={labelStyle}>Product or Service</label>
                <select
                  id="item"
                  value={itemId}
                  disabled={busy}
                  onChange={(e) => chooseItem(e.target.value)}
                  className={inputStyle}
                >
                  {items.map((one) => (
                    <option key={one.id} value={one.id}>
                      {one.name} ({one.code})
                    </option>
                  ))}
                </select>
              </div>
              {item && <DownloadMenu getTable={getTable} onError={showError} />}
            </div>
          )}

          {loadError ? (
            <p role="alert" className="mt-5 text-[11px] text-red-600">{loadError}</p>
          ) : items?.length === 0 ? (
            <p className="mt-5 rounded-xl border border-gray-200 bg-white p-4 text-[11px] text-gray-600">
              You have no products or services yet.{" "}
              <Link href="/prod-servs/add-new-product" className="font-semibold text-[#1f5136] underline">
                Add your first one
              </Link>
            </p>
          ) : !item || !projection ? (
            <p role="status" className="mt-5 text-[11px] text-gray-600">Loading your sales...</p>
          ) : (
            <div className="mt-4 grid grid-cols-3 gap-5">
              {/* Left card: the graph */}
              <section className="col-span-2 h-fit rounded-xl border border-gray-200 bg-white p-4">
                <div className="mb-3 flex items-center justify-between gap-4">
                  <h2 className="text-[13px] font-bold text-[#1f4d36]">Monthly Profit & Expenses</h2>

                  <div className="flex gap-4 text-[10px] text-gray-600">
                    <span className="flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-full bg-green-600" />
                      Profit
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-full bg-red-600" />
                      Expenses
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span className="w-5 border-t-2 border-gray-500" />
                      Recorded
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span className="w-5 border-t-2 border-dotted border-gray-500" />
                      Forecast
                    </span>
                  </div>
                </div>

                {months.length > 0 ? (
                  <ProjectionGraph months={months} />
                ) : (
                  <p className="py-16 text-center text-[11px] text-gray-600">
                    Nothing to show yet. Record a month, or save your expected sales on the Pricing page.
                  </p>
                )}

                <p className="mt-2 text-[9px] text-gray-600">
                  {projection.hasForecast
                    ? "The forecast is an estimate from your numbers on the Pricing page."
                    : "To see a forecast, save your expected sales on the Pricing page."}
                </p>
              </section>

              {/* Right card: record one month */}
              <section className="h-fit rounded-xl border border-gray-200 bg-white p-4">
                <h2 className="text-[13px] font-bold text-[#1f4d36]">Record Monthly Sales</h2>
                <p className="mt-1 text-[10px] text-gray-600">
                  Enter what you sold. The graph changes as you type.
                </p>

                <form onSubmit={handleSubmit} className="mt-3 space-y-3">
                  <div>
                    <label htmlFor="month" className={labelStyle}>Month</label>
                    <input
                      id="month"
                      type="month"
                      required
                      min={earliestMonth}
                      max={latestMonth}
                      value={form.month}
                      onChange={(e) => chooseMonth(e.target.value)}
                      className={inputStyle}
                    />
                  </div>

                  <div>
                    <label htmlFor="units" className={labelStyle}>Units sold</label>
                    <input
                      id="units"
                      type="number"
                      required
                      min={0}
                      max={2147483647}
                      placeholder="100"
                      value={form.unitsSold}
                      onChange={(e) => change("unitsSold", e.target.value)}
                      className={inputStyle}
                    />
                  </div>

                  <div>
                    <label htmlFor="extra" className={labelStyle}>
                      Extra costs (LKR) · Optional, such as advertising
                    </label>
                    <input
                      id="extra"
                      type="number"
                      min={0}
                      max={9999999999.99}
                      step="0.01"
                      placeholder="0"
                      value={form.extraCosts}
                      onChange={(e) => change("extraCosts", e.target.value)}
                      className={inputStyle}
                    />
                  </div>

                  {error && <p role="alert" className="text-[11px] text-red-600">{error}</p>}
                  {message && <p role="status" className="text-[11px] text-green-700">{message}</p>}

                  <div className="flex justify-end gap-3 text-[11px]">
                    {recorded && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => setConfirming(true)}
                        className="rounded-lg border border-gray-300 bg-white px-5 py-2.5 font-medium text-red-600"
                      >
                        Delete
                      </button>
                    )}
                    <SaveButton saving={busy} saved={saved} />
                  </div>
                </form>
              </section>
            </div>
          )}
        </main>

        {confirming && (
          <Dialog
            title={`Delete ${monthName(form.month)}?`}
            onClose={() => setConfirming(false)}
          >
            <p className="mt-2 text-[11px] text-gray-600">
              This deletes the sales you recorded for this month. You can&apos;t undo this.
            </p>
            <div className="mt-5 flex justify-end gap-3 text-[11px] font-semibold">
              <button
                autoFocus
                onClick={() => setConfirming(false)}
                className="rounded-lg border border-gray-300 bg-white px-6 py-2 text-gray-800"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  setConfirming(false);
                  run(() => deleteMonth(itemId, form.month), `${monthName(form.month)} deleted`);
                }}
                className="rounded-lg bg-red-600 px-6 py-2 text-white"
              >
                Delete
              </button>
            </div>
          </Dialog>
        )}
      </div>
    </div>
  );
}
