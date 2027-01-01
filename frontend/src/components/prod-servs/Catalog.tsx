"use client";

// The All, Products and Services pages. They look the same, but show different lists.
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import DownloadMenu from "@/components/downloads/DownloadMenu";
import ItemsSection from "@/components/prod-servs/ItemsSection";
import Sidebar from "@/components/sidebar/Sidebar";
import TopNavbar from "@/components/TopNavbar";
import type { DownloadTable } from "@/lib/downloads";
import { errorMessage, listItems, needsLogin, type ItemType } from "@/lib/prodServsApi";

type Tab = {
  label: string;
  title: string;
  href: string;
  fileName: string;
  types: ItemType[];
};

const TABS: Record<"ALL" | ItemType, Tab> = {
  ALL: {
    label: "All",
    title: "Products & Services",
    href: "/prod-servs/view-all",
    fileName: "products-and-services",
    types: ["PRODUCT", "SERVICE"],
  },
  PRODUCT: {
    label: "Products",
    title: "Products",
    href: "/prod-servs/view-products",
    fileName: "products",
    types: ["PRODUCT"],
  },
  SERVICE: {
    label: "Services",
    title: "Services",
    href: "/prod-servs/view-services",
    fileName: "services",
    types: ["SERVICE"],
  },
};

const ADD_LINKS = {
  PRODUCT: { label: "Add Product", href: "/prod-servs/add-new-product" },
  SERVICE: { label: "Add Service", href: "/prod-servs/add-new-service" },
};

export default function Catalog({ show }: { show: keyof typeof TABS }) {
  const router = useRouter();
  const tab = TABS[show];
  const [error, setError] = useState("");

  // Everything the View window shows, for every item on this page
  async function getTable(): Promise<DownloadTable> {
    setError("");
    const items = (await Promise.all(tab.types.map(listItems))).flat();
    return {
      fileName: tab.fileName,
      title: tab.title,
      headings: [
        "ID",
        "Name",
        "Type",
        "Category",
        "Description",
        "Selling Price (LKR)",
        "Cost Price (LKR)",
        "Profit per Unit (LKR)",
        "Quantity",
        "Unit",
        "Low Stock Alert Level",
        "Status",
      ],
      rows: items.map((item) => [
        item.code,
        item.name,
        item.type === "PRODUCT" ? "Product" : "Service",
        item.category.name,
        item.description ?? "",
        item.sellingPrice,
        item.costPrice,
        item.profitPerUnit,
        item.stockQuantity,
        item.unit,
        item.lowStockLevel,
        item.status,
      ]),
    };
  }

  return (
    <div className="flex min-h-screen">
      <Sidebar />

      <div className="flex-1 bg-[#F4F7F2]">
        <TopNavbar title="Products & Services" />

        <main className="min-h-screen bg-[#f0f4ec] px-5 py-6 text-gray-800">
          {/* Header */}
          <header className="flex items-start justify-between">
            <div>
              <h1 className="text-[26px] font-bold text-[#1f4d36]">{tab.title}</h1>
              <p className="mt-1 text-[12px] text-gray-600">
                Manage your products and services in one place.
              </p>
            </div>

            <div className="flex gap-3">
              {tab.types.map((type) => (
                <Link
                  key={type}
                  href={ADD_LINKS[type].href}
                  className="flex items-center gap-2 rounded-lg bg-[#1f5136] px-6 py-3 text-[12px] font-semibold text-white"
                >
                  <Plus size={14} />
                  {tab.types.length > 1 ? ADD_LINKS[type].label : "Add New"}
                </Link>
              ))}
            </div>
          </header>

          {/* Tabs */}
          <div className="mt-6 flex items-center justify-between">
            <div className="inline-flex rounded-xl bg-[#dfe9dc] p-1">
              {Object.values(TABS).map((one) => (
                <Link
                  key={one.label}
                  href={one.href}
                  aria-current={one === tab ? "page" : undefined}
                  className={`rounded-lg px-6 py-2 text-[11px] font-semibold ${
                    one === tab ? "bg-[#1f5136] text-white" : "text-[#1f4d36]"
                  }`}
                >
                  {one.label}
                </Link>
              ))}
            </div>

            <DownloadMenu
              getTable={getTable}
              onError={(problem) => {
                if (needsLogin(problem)) router.replace("/login");
                else setError(errorMessage(problem));
              }}
            />
          </div>
          {error && (
            <p role="alert" className="mt-2 text-right text-[11px] text-red-600">{error}</p>
          )}

          {/* On the All page, services come below products */}
          <div className="space-y-10">
            {tab.types.map((type) => (
              <div key={type}>
                <ItemsSection type={type} />
              </div>
            ))}
          </div>
        </main>
      </div>
    </div>
  );
}
