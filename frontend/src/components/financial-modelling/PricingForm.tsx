"use client";

// The Pricing page: the sales assumptions of one item, and the forecast for all of them.
import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import DownloadMenu from "@/components/downloads/DownloadMenu";
import MonthlyExpenses from "@/components/financial-modelling/MonthlyExpenses";
import SaveButton from "@/components/financial-modelling/SaveButton";
import Sidebar from "@/components/sidebar/Sidebar";
import TopNavbar from "@/components/TopNavbar";
import {
  listAssumptions,
  saveAssumption,
  yearRevenue,
  type SalesAssumption,
  type SalesNumbers,
} from "@/lib/financialModellingApi";
import type { DownloadTable } from "@/lib/downloads";
import { errorMessage, listItems, needsLogin, type Item } from "@/lib/prodServsApi";

const labelStyle = "text-[9px] text-gray-600";
const inputStyle =
  "mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-[11px] outline-none focus:border-[#1f5136]";

const money = (amount: number) =>
  amount.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const round = (amount: number) => Math.round(amount * 100) / 100;

const perMonth = (numbers: SalesNumbers) => numbers.expectedMonthlySales * numbers.sellingPrice;

// What the form shows for an item: its saved numbers, or an empty form with its price
function startingForm(item: Item, saved?: SalesAssumption) {
  return {
    sellingPrice: String(item.sellingPrice),
    expectedMonthlySales: saved ? String(saved.expectedMonthlySales) : "",
    monthlyGrowthPercent: saved ? String(saved.monthlyGrowthPercent) : "",
    projectionMonths: saved ? String(saved.projectionMonths) : "12",
  };
}

const EMPTY_FORM = {
  sellingPrice: "",
  expectedMonthlySales: "",
  monthlyGrowthPercent: "",
  projectionMonths: "12",
};

export default function PricingForm({ startItemId }: { startItemId?: string }) {
  const router = useRouter();
  const [items, setItems] = useState<Item[] | null>(null); // null = still loading
  const [assumptions, setAssumptions] = useState<SalesAssumption[]>([]);
  const [itemId, setItemId] = useState("");
  const [form, setForm] = useState(EMPTY_FORM);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    let leftPage = false;
    Promise.all([listItems("PRODUCT"), listItems("SERVICE"), listAssumptions()])
      .then(([products, services, loaded]) => {
        if (leftPage) return;
        const all = [...products, ...services];
        const first = all.find((item) => item.id === startItemId) ?? all[0];
        setItems(all);
        setAssumptions(loaded);
        if (first) {
          setItemId(first.id);
          setForm(startingForm(first, loaded.find((row) => row.item.id === first.id)));
        }
      })
      .catch((problem) => {
        if (leftPage) return;
        if (needsLogin(problem)) router.replace("/login");
        else setError(errorMessage(problem));
      });
    return () => {
      leftPage = true;
    };
  }, [startItemId, router]);

  const item = items?.find((one) => one.id === itemId);

  function showError(problem: unknown) {
    if (needsLogin(problem)) router.replace("/login");
    else setError(errorMessage(problem));
  }

  // The saved numbers of every item, for the download
  async function getTable(): Promise<DownloadTable> {
    const rows = await listAssumptions();
    return {
      fileName: "pricing-and-sales",
      title: "Pricing & Sales Projections",
      headings: [
        "ID",
        "Name",
        "Type",
        "Selling Price (LKR)",
        "Expected Monthly Sales",
        "Monthly Growth (%)",
        "Projection Period (months)",
        "First Month Revenue (LKR)",
        "Annual Revenue (LKR)",
      ],
      rows: rows.map((row) => [
        row.item.code,
        row.item.name,
        row.item.type === "PRODUCT" ? "Product" : "Service",
        row.sellingPrice,
        row.expectedMonthlySales,
        row.monthlyGrowthPercent,
        row.projectionMonths,
        round(perMonth(row)),
        round(yearRevenue(row)),
      ]),
    };
  }

  // Also used by Cancel, which puts the saved numbers back
  function showItem(id: string) {
    const chosen = items?.find((one) => one.id === id);
    if (!chosen) return;
    setItemId(id);
    setForm(startingForm(chosen, assumptions.find((row) => row.item.id === id)));
    setError("");
    setSaved(false);
  }

  function change(field: keyof typeof EMPTY_FORM, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
    setSaved(false);
  }

  const numbers: SalesNumbers = {
    sellingPrice: Number(form.sellingPrice),
    expectedMonthlySales: Number(form.expectedMonthlySales),
    monthlyGrowthPercent: Number(form.monthlyGrowthPercent),
    projectionMonths: Number(form.projectionMonths),
  };

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!item || saving) return;
    setError("");
    setSaving(true);
    try {
      const result = await saveAssumption(item.id, numbers);
      setAssumptions((current) => [
        ...current.filter((row) => row.item.id !== item.id),
        result,
      ]);
      // The price is stored on the item itself
      setItems((current) =>
        current!.map((one) =>
          one.id === item.id ? { ...one, sellingPrice: result.sellingPrice } : one,
        ),
      );
      setSaved(true);
    } catch (problem) {
      showError(problem);
    } finally {
      setSaving(false);
    }
  }

  // Saved items, with what is being typed in place of the chosen item's saved numbers
  const forecast = (items ?? []).flatMap((one) => {
    const row = assumptions.find((assumption) => assumption.item.id === one.id);
    if (one.id === itemId && form.expectedMonthlySales !== "") return [{ item: one, numbers }];
    return row ? [{ item: one, numbers: row }] : [];
  });
  const monthlyTotal = forecast.reduce((sum, row) => sum + perMonth(row.numbers), 0);
  const yearTotal = forecast.reduce((sum, row) => sum + yearRevenue(row.numbers), 0);

  return (
    <div className="flex min-h-screen">
      <Sidebar />

      <div className="flex-1 bg-[#F4F7F2]">
        <TopNavbar title="Financial Modelling" />

        <main className="min-h-screen bg-[#f0f4ec] px-5 py-6 text-gray-800">
          <header className="flex items-start justify-between">
            <div>
              <h1 className="text-[26px] font-bold text-[#1f4d36]">Pricing & Sales Projections</h1>
              <p className="mt-1 text-[12px] text-gray-600">Understand your earning potential.</p>
            </div>
            <DownloadMenu getTable={getTable} onError={showError} />
          </header>

          {items === null ? (
            <p
              role={error ? "alert" : "status"}
              className={`mt-5 text-[11px] ${error ? "text-red-600" : "text-gray-600"}`}
            >
              {error || "Loading your products and services..."}
            </p>
          ) : !item ? (
            <p className="mt-5 rounded-xl border border-gray-200 bg-white p-4 text-[11px] text-gray-600">
              You have no products or services yet.{" "}
              <Link href="/prod-servs/add-new-product" className="font-semibold text-[#1f5136] underline">
                Add your first one
              </Link>
            </p>
          ) : (
            <div className="mt-5 grid grid-cols-2 gap-5">
              {/* Left card: product and service pricing */}
              <section className="h-fit rounded-xl border border-gray-200 bg-white p-4">
                <h2 className="text-[13px] font-bold text-[#1f4d36]">Configure Pricing & Sales</h2>

                <form onSubmit={handleSubmit} className="mt-3 space-y-3">
                  <div>
                    <label htmlFor="item" className={labelStyle}>Select Product or Service</label>
                    <select
                      id="item"
                      value={itemId}
                      disabled={saving}
                      onChange={(e) => showItem(e.target.value)}
                      className={inputStyle}
                    >
                      {items.map((one) => (
                        <option key={one.id} value={one.id}>
                          {one.name} ({one.code})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="price" className={labelStyle}>Selling price per unit (LKR)</label>
                      <input
                        id="price"
                        type="number"
                        required
                        min={0}
                        max={9999999999.99}
                        step="0.01"
                        value={form.sellingPrice}
                        onChange={(e) => change("sellingPrice", e.target.value)}
                        className={inputStyle}
                      />
                    </div>

                    <div>
                      <label htmlFor="sales" className={labelStyle}>Expected monthly sales (units)</label>
                      <input
                        id="sales"
                        type="number"
                        required
                        min={0}
                        max={2147483647}
                        placeholder="500"
                        value={form.expectedMonthlySales}
                        onChange={(e) => change("expectedMonthlySales", e.target.value)}
                        className={inputStyle}
                      />
                    </div>

                    <div>
                      <label htmlFor="growth" className={labelStyle}>Monthly sales growth (%)</label>
                      <input
                        id="growth"
                        type="number"
                        min={-100}
                        max={100}
                        step="0.01"
                        placeholder="0"
                        value={form.monthlyGrowthPercent}
                        onChange={(e) => change("monthlyGrowthPercent", e.target.value)}
                        className={inputStyle}
                      />
                    </div>

                    <div>
                      <label htmlFor="period" className={labelStyle}>Projection period</label>
                      <select
                        id="period"
                        value={form.projectionMonths}
                        onChange={(e) => change("projectionMonths", e.target.value)}
                        className={inputStyle}
                      >
                        <option value="12">12 months</option>
                        <option value="24">24 months</option>
                        <option value="36">36 months</option>
                      </select>
                    </div>
                  </div>

                  <div className="rounded-lg bg-[#e6ede2] p-3">
                    <p className="text-[9px] text-gray-600">{item.name} monthly revenue</p>
                    <div className="mt-1 flex items-center justify-between">
                      <span className="text-[10px]">
                        {numbers.expectedMonthlySales} units × {money(numbers.sellingPrice)}
                      </span>
                      <span className="text-[16px] font-bold text-[#1f4d36]">
                        {money(perMonth(numbers))}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-3 text-[11px]">
                    {error && <p role="alert" className="mr-auto text-red-600">{error}</p>}
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => showItem(itemId)}
                      className="rounded-lg border border-gray-300 bg-white px-5 py-2.5 font-medium text-gray-800"
                    >
                      Cancel
                    </button>
                    <SaveButton saving={saving} saved={saved} />
                  </div>
                </form>
              </section>

              {/* Right card: sales projection summary */}
              <section className="h-fit rounded-xl border border-gray-200 bg-white p-4">
                <h2 className="text-[13px] font-bold text-[#1f4d36]">Revenue Forecast</h2>
                <p className="mt-1 text-[10px] text-gray-600">Based on your current assumptions, in LKR</p>

                <div className="mt-3 rounded-lg bg-[#e6ede2] p-3">
                  <p className="text-[9px] text-gray-600">Projected revenue in the first month</p>
                  <p className="mt-1 text-[22px] font-bold text-[#1f4d36]">{money(monthlyTotal)}</p>
                </div>

                <div className="mt-3 px-3">
                  <p className="text-[9px] text-gray-600">Projected annual revenue, with growth</p>
                  <p className="mt-1 text-[20px] font-bold text-[#1f4d36]">{money(yearTotal)}</p>
                </div>

                <hr className="my-4 border-gray-200" />

                <div className="space-y-3 text-[11px]">
                  {forecast.length === 0 && (
                    <p className="text-gray-600">Enter your expected sales to see a forecast.</p>
                  )}
                  {forecast.map((row) => (
                    <div key={row.item.id} className="flex justify-between gap-4">
                      <div className="min-w-0">
                        <p className="break-words font-bold text-gray-900">{row.item.name}</p>
                        <p className="text-[10px] text-gray-600">
                          {row.numbers.expectedMonthlySales} units × {money(row.numbers.sellingPrice)}
                        </p>
                      </div>
                      <span>{money(perMonth(row.numbers))}</span>
                    </div>
                  ))}
                </div>

                <div className="mt-5 flex justify-end text-[11px]">
                  <Link
                    href={`/financial-modelling/sales-projections?item=${itemId}`}
                    className="rounded-lg bg-[#1f5136] px-5 py-2.5 font-semibold text-white"
                  >
                    See projections
                  </Link>
                </div>
              </section>
            </div>
          )}

          {/* Loads again after Save, because the profit depends on the saved pricing */}
          {items && <MonthlyExpenses savedPricing={assumptions} />}
        </main>
      </div>
    </div>
  );
}
