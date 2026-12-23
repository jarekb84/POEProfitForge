// Copies the script that turns a results page into data; the user runs it, on their own page.
import { IconCopy } from "@/ui/icons";
import { useToast } from "@/ui/toast";
import pageScript from "./page-script.js?raw";

export function CopyScriptButton() {
  const toast = useToast();
  return (
    <button
      type="button"
      className="btn btn--ghost btn--sm"
      title={
        "The script that copies the listings loaded on a trade page: score, price, age, modifiers. It reads the page and nothing else.\n" +
        "On the trade page: F12, Console, paste, Enter. Saved under Sources, Snippets, it runs again with Ctrl+Enter."
      }
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(pageScript);
          toast.notify("Script copied. On the trade page: F12, Console, paste, Enter.");
        } catch {
          toast.error("Couldn't copy the script: the browser refused the clipboard.");
        }
      }}
    >
      <IconCopy /> Copy script
    </button>
  );
}
