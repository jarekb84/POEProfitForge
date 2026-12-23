// The dossier's materials section: each application with its frozen cost, removable while crafting.
import type { Item } from "@/domain/batch";
import { IconTrash } from "@/ui/icons";
import { MoneyText } from "@/ui/money";
import { CurrencyIcon } from "@/ui/primitives";
import { removeApplication } from "./item.repo";

export function MaterialsApplied({ item, removable }: { item: Item; removable: boolean }) {
  if (item.applications.length === 0) return null;
  return (
    <div>
      <div className="label mb">Materials applied</div>
      <table className="table table--compact" style={{ maxWidth: 620 }}>
        <tbody>
          {item.applications.map((a) => (
            <tr key={a.id}>
              <td>
                <CurrencyIcon currency={a.currency} size={16} /> {a.currency}
              </td>
              <td className="r">{a.qty}</td>
              <td className="r">
                <MoneyText divine={a.qty * a.divineEach} at={a.snapshotId} />
              </td>
              <td className="dim">{new Date(a.appliedAt).toLocaleString()}</td>
              {removable && (
                <td>
                  <button
                    type="button"
                    className="btn btn--ghost btn--sm btn--icon"
                    title="Remove"
                    onClick={() => removeApplication(item.id, a.id)}
                  >
                    <IconTrash />
                  </button>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
