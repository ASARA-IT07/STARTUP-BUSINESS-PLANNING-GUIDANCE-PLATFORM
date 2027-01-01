"use client";

// The Add New and Edit pages for products and services. With an itemId, it edits that item.
import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ChevronDown } from "lucide-react";
import Sidebar from "@/components/sidebar/Sidebar";
import TopNavbar from "@/components/TopNavbar";
import {
  createCategory,
  createItem,
  errorMessage,
  formatLkr,
  getItem,
  listCategories,
  listItems,
  needsLogin,
  nextCode,
  updateItem,
  type Category,
  type ItemType,
} from "@/lib/prodServsApi";

const TEXT = {
  PRODUCT: { one: "Product", many: "Products", listLink: "/prod-servs/view-products" },
  SERVICE: { one: "Service", many: "Services", listLink: "/prod-servs/view-services" },
};

const EMPTY_FORM = {
  name: "",
  categoryId: "",
  description: "",
  sellingPrice: "",
  costPrice: "",
  stockQuantity: "",
  lowStockLevel: "",
  unit: "Pieces",
};

const ADD_CATEGORY = "add-category"; // the last option in the category dropdown

// The largest numbers the database can store
const MAX_PRICE = 9999999999.99;
const MAX_QUANTITY = 2147483647;

const labelStyle = "text-[9px] text-gray-600";
const inputStyle =
  "mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-[11px] outline-none focus:border-[#1f5136]";
const lockedStyle =
  "mt-1 w-full rounded-lg bg-[#e6ede2] px-3 py-2 text-[11px] text-gray-500 outline-none";
const selectStyle =
  "w-full appearance-none rounded-lg border border-gray-300 bg-white px-3 py-2 text-[11px] outline-none focus:border-[#1f5136]";

export default function ItemForm({ type, itemId }: { type: ItemType; itemId?: string }) {
  const router = useRouter();
  const text = TEXT[type];
  const title = `${itemId ? "Edit" : "Add New"} ${text.one}`;

  const [form, setForm] = useState(EMPTY_FORM);
  const [code, setCode] = useState("");
  const [categories, setCategories] = useState<Category[]>([]);
  const [newCategory, setNewCategory] = useState<string | null>(null); // null = box hidden
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [ready, setReady] = useState(false); // the form can be saved once everything has loaded

  useEffect(() => {
    let leftPage = false;
    async function load() {
      const loadedCategories = await listCategories(type);
      if (itemId) {
        const item = await getItem(itemId);
        if (leftPage) return;
        setCode(item.code);
        setForm({
          name: item.name,
          categoryId: item.category.id,
          description: item.description ?? "",
          sellingPrice: String(item.sellingPrice),
          costPrice: String(item.costPrice),
          stockQuantity: String(item.stockQuantity),
          lowStockLevel: String(item.lowStockLevel),
          unit: item.unit,
        });
      } else {
        const items = await listItems(type);
        if (leftPage) return;
        setCode(nextCode(type, items));
      }
      setCategories(loadedCategories);
      setReady(true);
    }
    load()
      .catch((problem) => {
        if (leftPage) return;
        if (needsLogin(problem)) router.replace("/login");
        else setError(errorMessage(problem));
      });
    return () => {
      leftPage = true;
    };
  }, [type, itemId, router]);

  const change = (field: keyof typeof EMPTY_FORM, value: string) =>
    setForm((current) => ({ ...current, [field]: value }));

  function showError(problem: unknown) {
    if (needsLogin(problem)) router.replace("/login");
    else setError(errorMessage(problem));
  }

  function chooseCategory(value: string) {
    if (value === ADD_CATEGORY) {
      change("categoryId", "");
      setNewCategory("");
    } else {
      change("categoryId", value);
      setNewCategory(null);
    }
  }

  async function addCategory() {
    const name = newCategory?.trim();
    if (!name || saving) return;
    setError("");
    setSaving(true);
    try {
      const added = await createCategory(type, name);
      setCategories((current) => [...current, added]);
      change("categoryId", added.id);
      setNewCategory(null);
    } catch (problem) {
      showError(problem);
    } finally {
      setSaving(false);
    }
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (saving) return;
    setError("");
    setSaving(true);
    try {
      const details = {
        name: form.name,
        categoryId: form.categoryId,
        description: form.description,
        sellingPrice: Number(form.sellingPrice),
        costPrice: Number(form.costPrice),
        stockQuantity: Number(form.stockQuantity),
        lowStockLevel: Number(form.lowStockLevel),
        unit: form.unit,
      };
      if (itemId) {
        await updateItem(itemId, details);
      } else {
        // Checked again here, in case another item was added while this form was open
        const freeCode = nextCode(type, await listItems(type));
        await createItem({ ...details, type, code: freeCode });
      }
      router.push(text.listLink);
    } catch (problem) {
      showError(problem);
      setSaving(false);
    }
  }

  // Shown while typing. The backend works the profit out again when it saves.
  const sellingPrice = Number(form.sellingPrice);
  const costPrice = Number(form.costPrice);
  const stockLabel = itemId ? "Stock" : "Initial Stock";
  const profit = Math.round((sellingPrice - costPrice) * 100) / 100;
  const categoryName = categories.find((category) => category.id === form.categoryId)?.name;

  return (
    <div className="flex min-h-screen">
      <Sidebar />

      <div className="flex-1 bg-[#F4F7F2]">
        <TopNavbar title="Products and Services" />

        <main className="min-h-screen bg-[#f0f4ec] px-5 py-6 text-gray-800">
          <form onSubmit={handleSubmit} className="mx-auto max-w-full">
            {/* Header */}
            <header className="mt-3 flex items-start justify-between">
              <h1 className="text-[26px] font-bold text-[#1f4d36]">{title}</h1>

              <Link href={text.listLink} className="flex items-center gap-2 rounded-lg border border-gray-300 bg-white px-5 py-2.5 text-[11px] font-medium text-gray-800">
                <ArrowLeft size={12} />
                Back to {text.many}
              </Link>
            </header>

            {/* Form + summary */}
            <div className="mt-5 grid grid-cols-3 gap-5">
              {/* Left side: form cards */}
              <div className="col-span-2 space-y-3">
                {/* Basic Information */}
                <section className="rounded-xl border border-gray-200 bg-white p-4">
                  <h2 className="text-[13px] font-bold text-[#1f4d36]">Basic Information</h2>

                  <div className="mt-3 grid grid-cols-3 gap-3">
                    <div>
                      <label htmlFor="name" className={labelStyle}>{text.one} Name</label>
                      <input
                        id="name"
                        required
                        maxLength={150}
                        placeholder="Enter name"
                        value={form.name}
                        onChange={(e) => change("name", e.target.value)}
                        className={inputStyle}
                      />
                    </div>

                    <div>
                      <label htmlFor="code" className={labelStyle}>{text.one} ID</label>
                      <input id="code" disabled value={code} className={lockedStyle} />
                    </div>

                    <div>
                      <label htmlFor="category" className={labelStyle}>{text.one} Category</label>
                      <div className="relative mt-1">
                        <select
                          id="category"
                          required
                          value={newCategory === null ? form.categoryId : ADD_CATEGORY}
                          onChange={(e) => chooseCategory(e.target.value)}
                          className={selectStyle}
                        >
                          <option value="" disabled>Choose a category</option>
                          {categories.map((category) => (
                            <option key={category.id} value={category.id}>{category.name}</option>
                          ))}
                          <option value={ADD_CATEGORY}>+ Add new category</option>
                        </select>
                        <ChevronDown
                          size={13}
                          className="pointer-events-none absolute right-3 top-2.5 text-gray-600"
                        />
                      </div>

                      {newCategory !== null && (
                        <div className="mt-2 flex gap-2">
                          <input
                            autoFocus
                            required
                            maxLength={100}
                            aria-label="New category name"
                            placeholder="Category name"
                            value={newCategory}
                            onChange={(e) => setNewCategory(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key !== "Enter") return;
                              e.preventDefault(); // Enter adds the category, not the whole form
                              addCategory();
                            }}
                            className={inputStyle.replace("mt-1 ", "")}
                          />
                          <button
                            type="button"
                            onClick={addCategory}
                            disabled={saving}
                            className="rounded-lg bg-[#1f5136] px-4 text-[10px] font-semibold text-white disabled:opacity-60"
                          >
                            Add
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="mt-3 grid grid-cols-3 gap-3">
                    <div className="col-span-2">
                      <label htmlFor="description" className={labelStyle}>{text.one} Description</label>
                      <textarea
                        id="description"
                        maxLength={2000}
                        placeholder="Enter description"
                        value={form.description}
                        onChange={(e) => change("description", e.target.value)}
                        className={`${inputStyle} h-[63px] resize-none`}
                      />
                    </div>

                    {/* Switched off until the backend can store images */}
                    <div>
                      <span className={labelStyle}>{text.one} Image · Optional</span>
                      <div className="mt-1 flex h-[63px] flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed border-gray-300 bg-[#e6ede2]">
                        <button
                          type="button"
                          disabled
                          className="cursor-not-allowed rounded-lg border border-gray-300 bg-white px-4 py-1.5 text-[10px] font-semibold text-gray-400"
                        >
                          Choose image
                        </button>
                        <span className="text-[8px] text-gray-600">Coming soon</span>
                      </div>
                    </div>
                  </div>
                </section>

                {/* Pricing Information */}
                <section className="rounded-xl border border-gray-200 bg-white p-4">
                  <h2 className="text-[13px] font-bold text-[#1f4d36]">Pricing Information</h2>

                  <div className="mt-3 grid grid-cols-3 gap-3">
                    <div>
                      <label htmlFor="selling-price" className={labelStyle}>Selling Price (LKR)</label>
                      <input
                        id="selling-price"
                        type="number"
                        required
                        min={0}
                        max={MAX_PRICE}
                        step="0.01"
                        placeholder="150"
                        value={form.sellingPrice}
                        onChange={(e) => change("sellingPrice", e.target.value)}
                        className={inputStyle}
                      />
                    </div>

                    <div>
                      <label htmlFor="cost-price" className={labelStyle}>Cost Price (LKR)</label>
                      <input
                        id="cost-price"
                        type="number"
                        required
                        min={0}
                        max={MAX_PRICE}
                        step="0.01"
                        placeholder="50"
                        value={form.costPrice}
                        onChange={(e) => change("costPrice", e.target.value)}
                        className={inputStyle}
                      />
                    </div>

                    <div>
                      <label htmlFor="profit" className={labelStyle}>
                        Profit per Unit (LKR) · Calculated
                      </label>
                      <input
                        id="profit"
                        disabled
                        value={profit.toLocaleString("en-US")}
                        className={lockedStyle}
                      />
                    </div>
                  </div>
                </section>

                {/* Inventory Information */}
                <section className="rounded-xl border border-gray-200 bg-white p-4">
                  <h2 className="text-[13px] font-bold text-[#1f4d36]">Inventory Information</h2>

                  <div className="mt-3 grid grid-cols-3 gap-3">
                    <div>
                      <label htmlFor="stock" className={labelStyle}>{stockLabel} Quantity</label>
                      <input
                        id="stock"
                        type="number"
                        min={0}
                        max={MAX_QUANTITY}
                        placeholder="0"
                        value={form.stockQuantity}
                        onChange={(e) => change("stockQuantity", e.target.value)}
                        className={inputStyle}
                      />
                    </div>

                    <div>
                      <label htmlFor="low-stock" className={labelStyle}>Low Stock Alert Level</label>
                      <input
                        id="low-stock"
                        type="number"
                        min={0}
                        max={MAX_QUANTITY}
                        placeholder="0"
                        value={form.lowStockLevel}
                        onChange={(e) => change("lowStockLevel", e.target.value)}
                        className={inputStyle}
                      />
                    </div>

                    <div>
                      <label htmlFor="unit" className={labelStyle}>Unit of Measurement</label>
                      <div className="relative mt-1">
                        <select
                          id="unit"
                          value={form.unit}
                          onChange={(e) => change("unit", e.target.value)}
                          className={selectStyle}
                        >
                          <option>Pieces</option>
                          <option>Boxes</option>
                        </select>
                        <ChevronDown
                          size={13}
                          className="pointer-events-none absolute right-3 top-2.5 text-gray-600"
                        />
                      </div>
                    </div>
                  </div>
                </section>
              </div>

              {/* Right side: summary */}
              <aside className="h-fit rounded-xl border border-gray-200 bg-white p-4">
                <h2 className="text-[12px] font-bold text-[#1f4d36]">{text.one} Summary</h2>

                <span className="mt-3 inline-block rounded-md bg-[#dfe9dc] px-2.5 py-1 text-[9px] font-medium text-[#1f4d36]">
                  {itemId ? text.one : `New ${text.one}`}
                </span>

                <h3 className="mt-3 break-words text-[20px] font-bold text-[#1f4d36]">
                  {form.name || `${text.one} name`}
                </h3>
                <p className="mt-1 text-[10px] text-gray-600">
                  {code} · {categoryName ?? "No category yet"}
                </p>

                <hr className="my-4 border-gray-200" />

                <div className="flex items-center justify-between text-[10px]">
                  <span className="text-gray-600">Selling Price</span>
                  <span className="font-bold text-gray-900">{formatLkr(sellingPrice)}</span>
                </div>
                <div className="mt-3 flex items-center justify-between text-[10px]">
                  <span className="text-gray-600">Cost Price</span>
                  <span className="font-bold text-gray-900">{formatLkr(costPrice)}</span>
                </div>

                <div className="mt-4 rounded-lg bg-[#e6ede2] p-3">
                  <p className="text-[9px] text-gray-600">Profit per Unit</p>
                  <p
                    className={`mt-1 text-[16px] font-bold ${
                      profit < 0 ? "text-red-600" : "text-[#1f4d36]"
                    }`}
                  >
                    {formatLkr(profit)}
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-between text-[10px]">
                  <span className="text-gray-600">{stockLabel}</span>
                  <span className="font-bold text-gray-900">
                    {Number(form.stockQuantity)} {form.unit.toLowerCase()}
                  </span>
                </div>

                <p className="mt-3 text-[8px] text-gray-600">
                  Calculated from your {text.one.toLowerCase()} details.
                </p>
              </aside>
            </div>

            {error && (
              <p role="alert" className="mt-4 text-right text-[11px] font-medium text-red-600">
                {error}
              </p>
            )}

            {/* Bottom buttons */}
            <div className="mt-5 flex justify-end gap-3">
              <Link href={text.listLink} className="rounded-lg border border-gray-300 bg-white px-8 py-2.5 text-[11px] font-semibold text-gray-800">
                Cancel
              </Link>
              <button
                type="submit"
                disabled={saving || !ready}
                className="rounded-lg bg-[#1f5136] px-8 py-2.5 text-[11px] font-semibold text-white disabled:opacity-60"
              >
                {saving ? "Saving..." : itemId ? "Save Changes" : `Save ${text.one}`}
              </button>
            </div>
          </form>
        </main>
      </div>
    </div>
  );
}
