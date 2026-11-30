import { strict as assert } from "node:assert";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));

// The npm bundled with Node ships its own glob. These are the first releases
// of each Node line whose bundled npm no longer ships a glob affected by
// CVE-2025-64756 (GHSA-5j98-mcp5-4vw2). Node 20 is end of life and never got
// one, so it is absent.
const FIRST_FIXED = {
  22: [22, 22, 2],
  24: [24, 13, 1],
};

function nodeVersionIn(file) {
  const text = readFileSync(join(__dirname, file), "utf8");
  const match = text.match(/node-version:\s*["']?([\d.]+)["']?/);
  assert.ok(match, `${file} has no node-version`);
  return match[1];
}

function isPatched(version) {
  const parts = version.split(".").map(Number);
  const fixed = FIRST_FIXED[parts[0]];
  if (parts[0] > 24) return true;
  if (!fixed) return false;
  // A bare major ("24") floats to that line's latest release, which is fixed.
  if (parts.length === 1) return true;
  for (let i = 0; i < 3; i++) {
    const part = parts[i] ?? 0;
    if (part !== fixed[i]) return part > fixed[i];
  }
  return true;
}

test("publish workflow uses a Node whose bundled npm has a patched glob", () => {
  const version = nodeVersionIn(".github/workflows/publish.yaml");
  assert.ok(
    isPatched(version),
    `publish.yaml node-version ${version} bundles an npm whose glob is ` +
      "affected by CVE-2025-64756",
  );
});
