import { strict as assert } from "node:assert";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));

// The npm bundled with Node ships its own glob. These are the first releases
// of each Node line whose bundled npm no longer ships a glob affected by
// CVE-2025-64756 (GHSA-5j98-mcp5-4vw2). Node 20 is end of life and never got
// one. A line missing here is rejected until its first fixed release is
// verified and added.
const FIRST_FIXED = {
  22: [22, 22, 2],
  24: [24, 13, 1],
  // Node 26.0.0 bundles npm 11.12.1, which depends on glob ^13.0.6.
  26: [26, 0, 0],
};

// Every active (uncommented) `node-version:` value in a YAML file.
function nodeVersionsIn(text) {
  const pattern = /^\s*(?:-\s*)?node-version:\s*["']?([\d.]+)["']?/gm;
  return [...text.matchAll(pattern)].map((match) => match[1]);
}

function isPatched(version) {
  const parts = version.split(".").map(Number);
  const fixed = FIRST_FIXED[parts[0]];
  if (!fixed) return false;
  // A bare major ("24") floats to that line's latest release, which is fixed.
  if (parts.length === 1) return true;
  for (let i = 0; i < 3; i++) {
    const part = parts[i] ?? 0;
    if (part !== fixed[i]) return part > fixed[i];
  }
  return true;
}

test("checker reads only active node-version keys", () => {
  const yaml = [
    "    # node-version: '24'",
    "    with:",
    "      node-version: '20'",
  ].join("\n");
  assert.deepEqual(nodeVersionsIn(yaml), ["20"]);
});

test("checker rejects unpatched and unverified Node versions", () => {
  for (const version of ["24", "24.13.1", "24.22.3", "22", "22.22.2", "26.15.0"]) {
    assert.ok(isPatched(version), `${version} should pass`);
  }
  for (const version of ["20", "20.20.2", "22.21.1", "24.8.0", "25.0.0"]) {
    assert.ok(!isPatched(version), `${version} should fail`);
  }
});

test("publish workflow uses a Node whose bundled npm has a patched glob", () => {
  const file = ".github/workflows/publish.yaml";
  const versions = nodeVersionsIn(
    readFileSync(join(__dirname, file), "utf8"),
  );
  assert.ok(versions.length > 0, `${file} has no node-version`);
  for (const version of versions) {
    assert.ok(
      isPatched(version),
      `${file} node-version ${version} bundles an npm whose glob is ` +
        "affected by CVE-2025-64756, or its Node line is not verified",
    );
  }
});
