// The league setting's control: every league the price source lists, grouped by game version.
import { useEffect, useMemo } from "react";
import { SETTING_KEYS, setSetting, useLeague } from "@/features/settings/settings.repo";
import { groupLeagues } from "./catalogue";
import { refreshLeagueCatalogue, useLeagueCatalogue } from "./catalogue.repo";

/** Offered when the source has never been reached: the one league that always exists. */
const FALLBACK = ["Standard"];

export function LeaguePicker() {
  const selected = useLeague() ?? "";
  const catalogue = useLeagueCatalogue();

  useEffect(() => {
    refreshLeagueCatalogue();
  }, []);

  const groups = useMemo(() => {
    const names = catalogue.length > 0 ? catalogue.map((l) => l.name) : FALLBACK;
    // A league that has ended still shows while it is the setting.
    return groupLeagues(selected && !names.includes(selected) ? [selected, ...names] : names);
  }, [catalogue, selected]);

  return (
    <label className="field">
      <span className="label">League (for market prices, trade and poe.ninja links)</span>
      <select
        className="input"
        value={selected}
        onChange={(e) => setSetting(SETTING_KEYS.league, e.target.value)}
      >
        {!selected && <option value="">Select a league…</option>}
        {groups.map((g) => (
          <optgroup key={g.label} label={g.label}>
            {g.leagues.map((l) => (
              <option key={l} value={l}>
                {l}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
    </label>
  );
}
