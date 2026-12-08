import { IndianRupee, Package } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { PageHero } from "@/components/shared/page-hero";
import { SectionHeader } from "@/components/shared/section-header";
import { CategoryForm } from "@/components/admin/category-form";
import { InventoryClient } from "@/components/admin/inventory-client";
import { PriceChangeForm } from "@/components/admin/price-change-form";
import {
  listCategories,
  listInventoryTransactions,
  listPriceChanges,
  listProducts,
} from "@/lib/db/queries";
import { formatDateTime, formatINR } from "@/lib/utils";

const REASON_LABELS: Record<string, string> = {
  restock: "Restock",
  admin_adjust: "Adjustment",
  order_reserve: "Order reserve",
  order_restore: "Order restore",
  initial: "Initial",
};

export default async function InventoryPage({
  searchParams,
}: {
  searchParams: Promise<{ highlight?: string }>;
}) {
  await requireUser("HEAD");
  const params = await searchParams;
  const products = await listProducts();
  const categories = await listCategories();
  const ledger = await listInventoryTransactions(20);
  const priceHistory = await listPriceChanges(20);

  const freqLabel: Record<string, string> = {
    weekly: "Weekly",
    monthly: "Monthly",
    adhoc: "One-off",
  };

  return (
    <div className="space-y-8">
      <PageHero
        title="Inventory"
        subtitle="Add products, update market prices weekly or monthly, restock, and track every change."
      />

      <Card>
        <SectionHeader
          title="Categories"
          description="Group products for faster catalog browsing"
        />
        <div className="mb-4 flex flex-wrap gap-2">
          {categories.length === 0 ? (
            <p className="text-sm text-slate-500">No categories yet.</p>
          ) : (
            categories.map((c) => (
              <Badge key={c.id} className="bg-teal-50 text-teal-800">
                {c.name}
              </Badge>
            ))
          )}
        </div>
        <CategoryForm />
      </Card>

      <Card>
        <SectionHeader
          title="Market price update"
          description="Raise or lower prices for weekly/monthly market changes — one product, a category, or all active items."
          action={<IndianRupee className="h-5 w-5 text-teal-600" />}
        />
        <PriceChangeForm products={products} categories={categories} />
      </Card>

      <InventoryClient
        products={products}
        categories={categories}
        highlightId={params.highlight}
      />

      <Card>
        <SectionHeader
          title="Recent price changes"
          description="Weekly, monthly, and one-off market adjustments"
          action={<IndianRupee className="h-5 w-5 text-teal-600" />}
        />
        {priceHistory.length === 0 ? (
          <p className="text-sm text-slate-500">No price changes logged yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="border-b border-slate-100 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-2 py-2 font-medium">When</th>
                  <th className="px-2 py-2 font-medium">Product</th>
                  <th className="px-2 py-2 font-medium">Old → New</th>
                  <th className="px-2 py-2 font-medium">Cycle</th>
                  <th className="px-2 py-2 font-medium">Note</th>
                </tr>
              </thead>
              <tbody>
                {priceHistory.map((change) => (
                  <tr
                    key={change.id}
                    className="border-b border-slate-50 last:border-0"
                  >
                    <td className="whitespace-nowrap px-2 py-2.5 text-slate-500">
                      {formatDateTime(change.created_at)}
                    </td>
                    <td className="px-2 py-2.5">
                      <p className="font-medium text-slate-900">
                        {change.products?.name}
                      </p>
                      <p className="text-xs text-slate-500">
                        {change.products?.sku}
                      </p>
                    </td>
                    <td className="px-2 py-2.5 font-medium text-slate-900">
                      {formatINR(change.old_price)} →{" "}
                      <span
                        className={
                          change.new_price >= change.old_price
                            ? "text-amber-700"
                            : "text-emerald-700"
                        }
                      >
                        {formatINR(change.new_price)}
                      </span>
                    </td>
                    <td className="px-2 py-2.5 text-slate-600">
                      {freqLabel[change.frequency || "adhoc"] || "One-off"}
                    </td>
                    <td className="px-2 py-2.5 text-slate-500">
                      {change.note || "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card>
        <SectionHeader
          title="Recent stock movements"
          description="Audit trail of reserves, restores, and restocks"
          action={<Package className="h-5 w-5 text-teal-600" />}
        />
        {ledger.length === 0 ? (
          <p className="text-sm text-slate-500">No inventory activity yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="border-b border-slate-100 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-2 py-2 font-medium">When</th>
                  <th className="px-2 py-2 font-medium">Product</th>
                  <th className="px-2 py-2 font-medium">Change</th>
                  <th className="px-2 py-2 font-medium">Reason</th>
                  <th className="px-2 py-2 font-medium">Stock after</th>
                </tr>
              </thead>
              <tbody>
                {ledger.map((tx) => (
                  <tr
                    key={tx.id}
                    className="border-b border-slate-50 last:border-0"
                  >
                    <td className="whitespace-nowrap px-2 py-2.5 text-slate-500">
                      {formatDateTime(tx.created_at)}
                    </td>
                    <td className="px-2 py-2.5">
                      <p className="font-medium text-slate-900">
                        {tx.products?.name}
                      </p>
                      <p className="text-xs text-slate-500">{tx.products?.sku}</p>
                    </td>
                    <td
                      className={`px-2 py-2.5 font-semibold ${
                        tx.delta >= 0 ? "text-emerald-700" : "text-red-700"
                      }`}
                    >
                      {tx.delta > 0 ? `+${tx.delta}` : tx.delta}
                    </td>
                    <td className="px-2 py-2.5 text-slate-600">
                      {REASON_LABELS[tx.reason] || tx.reason}
                      {tx.note ? (
                        <span className="block text-xs text-slate-400">
                          {tx.note}
                        </span>
                      ) : null}
                    </td>
                    <td className="px-2 py-2.5 font-medium text-slate-900">
                      {tx.stock_after}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
