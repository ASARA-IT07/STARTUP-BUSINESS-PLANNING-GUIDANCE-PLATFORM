"use client";

// The list page for products or services. Both pages use this, with a different type.
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Check,
  ChevronDown,
  Eye,
  Package,
  Pencil,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import Sidebar from "@/components/sidebar/Sidebar";
import TopNavbar from "@/components/TopNavbar";
import Dialog from "@/components/prod-servs/Dialog";
import {
  deleteItem,
  errorMessage,
  formatLkr,
  listItems,
  needsLogin,
  type Item,
  type ItemType,
} from "@/lib/prodServsApi";

const TEXT = {
  PRODUCT: {
    one: "Product",
    many: "Products",
    addLink: "/prod-servs/add-new-product",
    editLink: "/prod-servs/edit-product",
    quantity: "Stock Quantity",
    available: "Currently available for sale",
  },
  SERVICE: {
    one: "Service",
    many: "Services",
    addLink: "/prod-servs/add-new-service",
    editLink: "/prod-servs/edit-service",
    quantity: "Material Quantity",
    available: "Currently available",
  },
};

const TABS: { type: ItemType; label: string; href: string }[] = [
  { type: "PRODUCT", label: "Products", href: "/prod-servs/view-products" },
  { type: "SERVICE", label: "Services", href: "/prod-servs/view-services" },
];

// colours for each status badge
const statusColors: Record<Item["status"], string> = {
  Active: "bg-[#d9eadb] text-[#2f6b3f]",
  "Low Stock": "bg-[#fbe9b8] text-[#9a6a00]",
  "Out of Stock": "bg-[#f8d0d0] text-[#b42318]",
};

// colours for the stock number
const stockColors: Record<Item["status"], string> = {
  Active: "text-gray-700",
  "Low Stock": "text-amber-700",
  "Out of Stock": "text-red-600",
};

export default function ItemsList({ type }: { type: ItemType }) {
  const router = useRouter();
  const text = TEXT[type];

  const [items, setItems] = useState<Item[] | null>(null); // null = still loading
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0); // goes up when they press Try again
  const [search, setSearch] = useState("");
  const [categoryId, setCategoryId] = useState(""); // empty = all categories
  const [viewing, setViewing] = useState<Item | null>(null);
  const [deleting, setDeleting] = useState<Item | null>(null);
  const [busy, setBusy] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  useEffect(() => {
    let leftPage = false;
    listItems(type)
      .then((loaded) => {
        if (!leftPage) setItems(loaded);
      })
      .catch((problem) => {
        if (leftPage) return;
        if (needsLogin(problem)) router.replace("/login");
        else setError(errorMessage(problem));
      });
    return () => {
      leftPage = true;
    };
  }, [type, attempt, router]);

  function tryAgain() {
    setError("");
    setAttempt(attempt + 1);
  }

  function askToDelete(item: Item) {
    setDeleteError("");
    setDeleting(item);
  }

  async function confirmDelete() {
    if (!deleting || busy) return;
    setBusy(true);
    setDeleteError("");
    try {
      await deleteItem(deleting.id);
      setItems((current) => current?.filter((item) => item.id !== deleting.id) ?? null);
      setDeleting(null);
    } catch (problem) {
      if (needsLogin(problem)) router.replace("/login");
      else setDeleteError(errorMessage(problem));
    } finally {
      setBusy(false);
    }
  }

  // The filter lists only the categories that have items
  const categories = [
    ...new Map(items?.map((item) => [item.category.id, item.category.name])),
  ].sort((a, b) => a[1].localeCompare(b[1]));
  // Deleting the last item of the chosen category goes back to all categories
  const chosenCategory = categories.some(([id]) => id === categoryId) ? categoryId : "";

  const words = search.trim().toLowerCase();
  const shown = (items ?? []).filter(
    (item) =>
      (!chosenCategory || item.category.id === chosenCategory) &&
      (item.name.toLowerCase().includes(words) || item.code.toLowerCase().includes(words)),
  );

  const total = items?.length ?? 0;
  const active = items?.filter((item) => item.status === "Active").length ?? 0;
  // Shown instead of a number until the items have loaded
  const count = (value: number) => (items ? value : "–");

  return (
    <div className="flex min-h-screen">
      <Sidebar />

      <div className="flex-1 bg-[#F4F7F2]">
        <TopNavbar title="Products & Services" />

        <main className="min-h-screen bg-[#f0f4ec] px-5 py-6 text-gray-800">
          <div className="mx-auto max-w-full">
            {/* Header */}
            <header className="flex items-start justify-between">
              <div>
                <h1 className="text-[26px] font-bold text-[#1f4d36]">{text.many}</h1>
                <p className="mt-1 text-[12px] text-gray-600">
                  Manage your products and services in one place.
                </p>
              </div>

              <Link href={text.addLink} className="flex items-center gap-2 rounded-lg bg-[#1f5136] px-6 py-3 text-[12px] font-semibold text-white">
                <Plus size={14} />
                Add New
              </Link>
            </header>

            {/* Tabs */}
            <div className="mt-6 flex items-center justify-between">
              <div className="inline-flex rounded-xl bg-[#dfe9dc] p-1">
                <button className="rounded-lg px-6 py-2 text-[11px] font-semibold text-[#1f4d36]">
                  All
                </button>
                {TABS.map((tab) => (
                  <Link
                    key={tab.type}
                    href={tab.href}
                    aria-current={tab.type === type ? "page" : undefined}
                    className={`rounded-lg px-6 py-2 text-[11px] font-semibold ${
                      tab.type === type ? "bg-[#1f5136] text-white" : "text-[#1f4d36]"
                    }`}
                  >
                    {tab.label}
                  </Link>
                ))}
              </div>
              <span className="text-[10px] text-gray-600">Your catalog, organized.</span>
            </div>

            {/* Stat cards */}
            <section className="mt-5 grid grid-cols-3 gap-3">
              <div className="relative rounded-xl border border-gray-200 bg-white p-4">
                <p className="text-[11px] text-gray-700">Total {text.many}</p>
                <p className="mt-1 text-[22px] font-bold text-[#1f4d36]">{count(total)}</p>
                <p className="mt-1 text-[9px] text-gray-600">
                  Across your {text.one.toLowerCase()} catalog
                </p>
                <div className="absolute right-4 top-4 flex h-[26px] w-[26px] items-center justify-center rounded-lg bg-[#dfe9dc]">
                  <Package size={15} className="text-[#1f5136]" />
                </div>
              </div>

              <div className="relative rounded-xl border border-gray-200 bg-white p-4">
                <p className="text-[11px] text-gray-700">Active {text.many}</p>
                <p className="mt-1 text-[22px] font-bold text-[#1f4d36]">{count(active)}</p>
                <p className="mt-1 text-[9px] text-gray-600">{text.available}</p>
                <div className="absolute right-4 top-4 flex h-[26px] w-[26px] items-center justify-center rounded-lg bg-[#d9eadb]">
                  <Check size={15} className="text-green-600" />
                </div>
              </div>

              {/* Counts Low Stock and Out of Stock together */}
              {type === "PRODUCT" && (
                <div className="relative rounded-xl border border-gray-200 bg-white p-4">
                  <p className="text-[11px] text-gray-700">Low Stock</p>
                  <p className="mt-1 text-[22px] font-bold text-[#1f4d36]">
                    {count(total - active)}
                  </p>
                  <p className="mt-1 text-[9px] text-gray-600">Products that need attention</p>
                  <div className="absolute right-4 top-4 flex h-[26px] w-[26px] items-center justify-center rounded-lg bg-[#fbe9b8]">
                    <AlertTriangle size={15} className="text-amber-600" />
                  </div>
                </div>
              )}
            </section>

            {/* Table card */}
            <section className="mt-5 rounded-xl border border-gray-200 bg-white">
              {/* Table top bar */}
              <div className="flex items-center justify-between px-5 py-4">
                <div className="flex items-center gap-2">
                  <h2 className="text-[15px] font-bold text-[#1f4d36]">{text.many}</h2>
                  <span className="rounded-md bg-[#dfe9dc] px-2 py-0.5 text-[10px] font-semibold text-[#1f4d36]">
                    {count(total)}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  {/* Search box */}
                  <div className="flex w-[195px] items-center gap-2 rounded-lg border border-gray-300 px-3 py-2">
                    <Search size={13} className="text-gray-500" />
                    <input
                      aria-label={`Search ${text.many.toLowerCase()}`}
                      placeholder={`Search by ${text.one.toLowerCase()} name or ID`}
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      className="w-full text-[10px] outline-none"
                    />
                  </div>

                  {/* Category dropdown */}
                  <div className="relative w-[121px]">
                    <select
                      aria-label="Category"
                      value={chosenCategory}
                      onChange={(e) => setCategoryId(e.target.value)}
                      className="w-full appearance-none truncate rounded-lg border border-gray-300 bg-white py-2 pl-3 pr-7 text-[10px] text-gray-700 outline-none focus:border-[#1f5136]"
                    >
                      <option value="">All categories</option>
                      {categories.map(([id, name]) => (
                        <option key={id} value={id}>{name}</option>
                      ))}
                    </select>
                    <ChevronDown size={13} className="pointer-events-none absolute right-3 top-2.5" />
                  </div>
                </div>
              </div>

              {/* Table */}
              <table className="w-full text-left text-[10px]">
                <thead>
                  <tr className="bg-[#eaf0e6] text-gray-700">
                    <th className="py-3 pl-5 font-medium">{text.one} ID</th>
                    <th className="px-4 py-3 font-medium">{text.one} Name</th>
                    <th className="px-4 py-3 font-medium">Category</th>
                    <th className="px-4 py-3 font-medium">Selling Price</th>
                    <th className="px-4 py-3 font-medium">{text.quantity}</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="px-4 py-3 font-medium">Actions</th>
                  </tr>
                </thead>

                <tbody>
                  {shown.map((item) => (
                    <tr key={item.id} className="border-b border-gray-200">
                      <td className="py-4 pl-5 text-gray-700">{item.code}</td>
                      <td className="px-4 py-4 font-bold text-gray-900">{item.name}</td>
                      <td className="px-4 py-4 text-gray-700">{item.category.name}</td>
                      <td className="px-4 py-4 text-gray-700">{formatLkr(item.sellingPrice)}</td>
                      <td className={`px-4 py-4 ${stockColors[item.status]}`}>
                        {item.stockQuantity} {item.unit.toLowerCase()}
                      </td>
                      <td className="px-4 py-4">
                        <span
                          className={`rounded-full px-3 py-1 text-[9px] font-medium ${statusColors[item.status]}`}
                        >
                          {item.status}
                        </span>
                      </td>
                      <td className="px-4 py-4">
                        <div className="flex items-center gap-3 text-gray-600">
                          <button aria-label={`View ${item.name}`} onClick={() => setViewing(item)}>
                            <Eye size={13} />
                          </button>
                          <Link aria-label={`Edit ${item.name}`} href={`${text.editLink}/${item.id}`}>
                            <Pencil size={13} />
                          </Link>
                          <button aria-label={`Delete ${item.name}`} onClick={() => askToDelete(item)}>
                            <Trash2 size={13} className="text-red-600" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {/* Loading, error and empty messages */}
              {error ? (
                <div role="alert" className="px-5 py-10 text-center text-[11px] text-red-600">
                  <p>{error}</p>
                  <button
                    onClick={tryAgain}
                    className="mt-3 rounded-lg border border-gray-300 bg-white px-5 py-2 font-semibold text-gray-800"
                  >
                    Try again
                  </button>
                </div>
              ) : items === null ? (
                <p role="status" className="px-5 py-10 text-center text-[11px] text-gray-600">
                  Loading your {text.many.toLowerCase()}...
                </p>
              ) : total === 0 ? (
                <p className="px-5 py-10 text-center text-[11px] text-gray-600">
                  You have no {text.many.toLowerCase()} yet. Click Add New to add your first one.
                </p>
              ) : shown.length === 0 ? (
                <p className="px-5 py-10 text-center text-[11px] text-gray-600">
                  No {text.many.toLowerCase()} match your search.
                </p>
              ) : (
                <div className="px-5 py-4 text-[9px] text-gray-600">
                  Showing {shown.length} of {total} {(total === 1 ? text.one : text.many).toLowerCase()}
                </div>
              )}
            </section>
          </div>
        </main>

        {viewing && (
          <Dialog title={viewing.name} onClose={() => setViewing(null)}>
            <dl className="mt-3 space-y-2 text-[11px]">
              {[
                [`${text.one} ID`, viewing.code],
                ["Category", viewing.category.name],
                ["Description", viewing.description ?? "None"],
                ["Selling Price", formatLkr(viewing.sellingPrice)],
                ["Cost Price", formatLkr(viewing.costPrice)],
                ["Profit per Unit", formatLkr(viewing.profitPerUnit)],
                [text.quantity, `${viewing.stockQuantity} ${viewing.unit.toLowerCase()}`],
                ["Low Stock Alert Level", viewing.lowStockLevel],
                ["Status", viewing.status],
              ].map(([label, value]) => (
                <div key={label} className="flex justify-between gap-6">
                  <dt className="shrink-0 text-gray-600">{label}</dt>
                  <dd className="min-w-0 break-words text-right font-semibold text-gray-900">{value}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-5 flex justify-end">
              <button
                autoFocus
                onClick={() => setViewing(null)}
                className="rounded-lg border border-gray-300 bg-white px-6 py-2 text-[11px] font-semibold text-gray-800"
              >
                Close
              </button>
            </div>
          </Dialog>
        )}

        {deleting && (
          <Dialog title={`Delete ${deleting.name}?`} onClose={() => setDeleting(null)}>
            <p className="mt-2 text-[11px] text-gray-600">
              This also deletes its pricing assumptions and monthly sales. You can&apos;t undo this.
            </p>
            {deleteError && (
              <p role="alert" className="mt-3 text-[11px] text-red-600">{deleteError}</p>
            )}
            <div className="mt-5 flex justify-end gap-3">
              <button
                autoFocus
                onClick={() => setDeleting(null)}
                className="rounded-lg border border-gray-300 bg-white px-6 py-2 text-[11px] font-semibold text-gray-800"
              >
                Cancel
              </button>
              <button
                onClick={confirmDelete}
                disabled={busy}
                className="rounded-lg bg-red-600 px-6 py-2 text-[11px] font-semibold text-white disabled:opacity-60"
              >
                {busy ? "Deleting..." : "Delete"}
              </button>
            </div>
          </Dialog>
        )}
      </div>
    </div>
  );
}
