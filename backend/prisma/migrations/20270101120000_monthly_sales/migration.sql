-- CreateTable
CREATE TABLE "monthly_sales" (
    "id" UUID NOT NULL,
    "item_id" UUID NOT NULL,
    "month" DATE NOT NULL,
    "units_sold" INTEGER NOT NULL,
    "selling_price" DECIMAL(12,2) NOT NULL,
    "cost_price" DECIMAL(12,2) NOT NULL,
    "extra_costs" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "monthly_sales_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "monthly_sales_item_id_month_key" ON "monthly_sales"("item_id", "month");

-- AddForeignKey
ALTER TABLE "monthly_sales" ADD CONSTRAINT "monthly_sales_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "items"("id") ON DELETE CASCADE ON UPDATE CASCADE;

