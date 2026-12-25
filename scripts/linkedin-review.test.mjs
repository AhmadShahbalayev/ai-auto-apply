import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";

test("LinkedIn archive parsing, matching and read-only reconciliation", () => {
  const candidates = process.env.PYTHON
    ? [[process.env.PYTHON]]
    : process.platform === "win32"
      ? [["py", "-3"], ["python"], ["python3"]]
      : [["python3"], ["python"]];
  let result;
  for (const [command, ...prefix] of candidates) {
    result = spawnSync(
      command,
      [...prefix, "-B", "scripts/test_linkedin_review.py"],
      { encoding: "utf8" },
    );
    if (result.error?.code !== "ENOENT") break;
  }
  assert.equal(result.status, 0, result.error?.message || result.stderr);
});
