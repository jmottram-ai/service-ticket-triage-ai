import { test } from "node:test";
import assert from "node:assert/strict";
import { customerAlertsClientScript } from "../src/customer-alerts.ts";
import { repairOrderClientScript } from "../src/repair-order.ts";

// The bundler renames a module-level constant when another module declares the same name
// (for example MONTHS became MONTHS2). Helpers copied to the browser with toString() keep the
// renamed reference, so every free constant they use must be declared under the same name.
function declared(script: string): Set<string> {
  return new Set([...script.matchAll(/\b(?:var|let|const|function)\s+([A-Za-z_$][\w$]*)/g)].map((m) => m[1]));
}

test("browser copies of the alert helpers only use month/day constants declared beside them", () => {
  const script = customerAlertsClientScript();
  const names = declared(script);
  for (const b of ["UTC", "JSON", "NaN"]) names.add(b);
  const body = script.slice(script.indexOf("var equipmentPhrase"));
  for (const m of body.matchAll(/\b([A-Z][A-Z0-9_]{2,})\b/g)) {
    assert.ok(names.has(m[1]), m[1] + " is used by a browser helper but not declared in the alert script");
  }
  assert.match(script, /ALERT_MONTHS\[dt\.getUTCMonth\(\)\]/);
});

test("browser copy of the stage/status mapping can resolve the closed status", () => {
  const script = repairOrderClientScript();
  assert.match(script, /var WO_CLOSED_STATUS = "Completed";/);
  const fn = new Function(script + "\nreturn statusForStage(4);");
  assert.equal(fn(), "Complete, waiting to close");
});
