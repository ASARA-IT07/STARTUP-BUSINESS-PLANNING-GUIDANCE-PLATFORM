import Sidebar from "@/components/sidebar/Sidebar";
import TopNavbar from "@/components/TopNavbar";
import Link from "next/link";

export default function PricingSalesAssumptionsPage() {
  return (
    <div className="flex min-h-screen">
      <Sidebar />

      <div className="flex-1 bg-[#F4F7F2]">
        <TopNavbar title="Financial Modelling" />

        <main className="min-h-screen bg-[#f0f4ec] px-5 py-6 text-gray-800">
          <h1 className="text-[26px] font-bold text-[#1f4d36]">
            Pricing & Sales Projections
          </h1>
          <p className="mt-1 text-[12px] text-gray-600">
            Understand your earning potential.
          </p>

          <div className="mt-5 grid grid-cols-2 gap-5">
            {/* Left card: product and service pricing */}
            <section className="h-fit rounded-xl border border-gray-200 bg-white p-4">
              <h2 className="text-[13px] font-bold text-[#1f4d36]">
                Configure Pricing & Sales
              </h2>

              <div className="mt-3 space-y-3">
                <div>
                  <label className="text-[9px] text-gray-600">
                    Select Product or Service
                  </label>
                  <select className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-[11px] outline-none">
                    <option>Atlas Pen (PD_001)</option>
                    <option>Book (PD_002)</option>
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[9px] text-gray-600">
                      Selling price per unit
                    </label>
                    <input
                      type="number"
                      placeholder="20.00"
                      className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-[11px] outline-none"
                    />
                  </div>

                  <div>
                    <label className="text-[9px] text-gray-600">
                      Expected monthly sales
                    </label>
                    <input
                      type="number"
                      placeholder="500"
                      className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-[11px] outline-none"
                    />
                  </div>

                  <div>
                    <label className="text-[9px] text-gray-600">
                      Monthly sales growth
                    </label>
                    <input
                      type="number"
                      placeholder="0%"
                      className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-[11px] outline-none"
                    />
                  </div>

                  <div>
                    <label className="text-[9px] text-gray-600">
                      Projection period
                    </label>
                    <select className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-[11px] outline-none">
                      <option>12 months</option>
                      <option>24 months</option>
                      <option>36 months</option>
                    </select>
                  </div>
                </div>

                <div className="rounded-lg bg-[#e6ede2] p-3">
                  <p className="text-[9px] text-gray-600">
                    Atlas Pen monthly revenue
                  </p>
                  <div className="mt-1 flex items-center justify-between">
                    <span className="text-[10px]">500 units × 20.00</span>
                    <span className="text-[16px] font-bold text-[#1f4d36]">
                      10,000.00
                    </span>
                  </div>
                </div>
              </div>
            </section>

            {/* Right card: sales projection summary */}
            <section className="h-fit rounded-xl border border-gray-200 bg-white p-4">
              <h2 className="text-[13px] font-bold text-[#1f4d36]">
                Revenue Forecast
              </h2>
              <p className="mt-1 text-[10px] text-gray-600">
                Based on your current assumptions
              </p>

              <div className="mt-3 rounded-lg bg-[#e6ede2] p-3">
                <p className="text-[9px] text-gray-600">
                  Projected monthly revenue
                </p>
                <p className="mt-1 text-[22px] font-bold text-[#1f4d36]">
                  15,000.00
                </p>
              </div>

              <div className="mt-3 px-3">
                <p className="text-[9px] text-gray-600">
                  Projected annual revenue
                </p>
                <p className="mt-1 text-[20px] font-bold text-[#1f4d36]">
                  180,000.00
                </p>
              </div>

              <hr className="my-4 border-gray-200" />

              <div className="space-y-3 text-[11px]">
                <div className="flex justify-between">
                  <div>
                    <p className="font-bold text-gray-900">Atlas Pen</p>
                    <p className="text-[10px] text-gray-600">
                      500 units × 20.00
                    </p>
                  </div>
                  <span>10,000.00</span>
                </div>

                <div className="flex justify-between">
                  <div>
                    <p className="font-bold text-gray-900">Book</p>
                    <p className="text-[10px] text-gray-600">
                      100 units × 50.00
                    </p>
                  </div>
                  <span>5,000.00</span>
                </div>
              </div>

              <div className="mt-5 flex justify-end gap-3 text-[11px]">
                <button className="rounded-lg border border-gray-300 bg-white px-5 py-2.5 font-medium text-gray-800">
                  Cancel
                </button>
                <Link
                  href="/financial-modelling/sales-projections"
                  className="rounded-lg bg-[#1f5136] px-5 py-2.5 font-semibold text-white"
                >
                  See projections
                </Link>
              </div>
            </section>
          </div>
        </main>
      </div>
    </div>
  );
}
