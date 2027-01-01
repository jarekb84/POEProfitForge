// Importing the trade site's sales, an icon beside the prices on every page.
import { IconSold } from "@/ui/icons";
import { useSalesImport } from "./useSalesImport";

export function ImportSalesButton() {
  const { fromClipboard } = useSalesImport();
  return (
    <button
      type="button"
      className="btn btn--sm btn--icon import-sales"
      title={`Import sales: records what sold, at the exact times, and corrects the times of sales already here.
On the trade site's Merchant History, copy them with the Profit Forge button (Settings, Scripts); then click here, or press Ctrl+V on any page.`}
      aria-label="Import sales"
      onClick={fromClipboard}
    >
      <IconSold width={18} height={18} />
    </button>
  );
}
