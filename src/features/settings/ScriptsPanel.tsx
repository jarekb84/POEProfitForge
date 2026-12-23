// The browser scripts that copy from other sites: installed once, for every craft. The files are in public/scripts.
import { Panel } from "@/ui/primitives";

const SCRIPTS = [
  {
    file: "trade.user.js",
    site: "Trade site",
    does: "A button, bottom right: copies the results loaded so far. Paste them on the item you are pricing. On Merchant History it copies your sales: paste them on Inventory.",
  },
  {
    file: "poe-ninja.user.js",
    site: "poe.ninja builds",
    does: "A Copy button on each list. Filter to your build, copy its “… Mods” list, paste it on a craft's Modifiers tab.",
  },
  {
    file: "meetthemarket.user.js",
    site: "meetthemarket.gg",
    does: "Shows how much likelier each modifier is on dear items, sorts by it, and copies the page for the Modifiers tab.",
  },
];

export function ScriptsPanel() {
  return (
    <Panel title="Browser scripts">
      <div className="stack">
        <p className="subtle" style={{ margin: 0, fontSize: 12.5 }}>
          With a userscript extension (Tampermonkey, Violentmonkey), Install opens its install page.
          Install again after an update here. They read the page you are on when you click, and send
          nothing anywhere. The trade site’s terms don’t allow tools that extract data, so that one
          is your call.
        </p>
        <table className="table table--compact">
          <tbody>
            {SCRIPTS.map((s) => (
              <tr key={s.file}>
                <td style={{ whiteSpace: "nowrap" }}>{s.site}</td>
                <td className="subtle">{s.does}</td>
                <td className="r">
                  <a
                    className="btn btn--sm"
                    href={`/scripts/${s.file}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Install
                  </a>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}
