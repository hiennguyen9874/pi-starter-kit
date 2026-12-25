import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import test from "node:test";
import extension from "../block-find-root/index.ts";

extension({});

// `-maxdepth 0` keeps a broken wrapper from scanning the whole disk.
const run = (script) => spawnSync("bash", ["-c", script], { encoding: "utf8" });

test("refuses to search from the filesystem root", () => {
  for (const script of [
    "find / -maxdepth 0",
    "find -L // -maxdepth 0",
    "find /* -maxdepth 0",
    "find /tmp/.. -maxdepth 0",
    "d=/; find $d -maxdepth 0",
    "cd / && find . -maxdepth 0",
    "cd / && find -maxdepth 0",
  ]) {
    const result = run(script);
    assert.equal(result.status, 1, script);
    assert.match(result.stderr, /is blocked/, script);
  }
});

test("passes other commands to the real find", () => {
  for (const script of [
    "find /usr -maxdepth 0",
    "find /usr /etc -maxdepth 0",
    "cd /tmp && find -maxdepth 0",
    "find /tmp -maxdepth 0 -path /",
    'echo "find /"',
  ]) assert.equal(run(script).status, 0, script);
});

test("Python subprocesses get the wrapper too", () => {
  const code = 'import subprocess; print(subprocess.run(["find", "/", "-maxdepth", "0"]).returncode)';
  assert.equal(execFileSync("python3", ["-c", code], { encoding: "utf8", stdio: "pipe" }).trim(), "1");
});
