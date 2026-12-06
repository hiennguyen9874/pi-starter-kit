# Make JS/TS tests faster

Evaluate the entire JavaScript/TypeScript test suite and recommend a faster default developer run while preserving valuable coverage.

1. **Baseline.** Discover the test runner (Vitest, Jest, `node:test`, Mocha), its config, and the normal test command from `package.json` scripts. List all tests, then measure the suite and per-test durations with a machine-readable reporter (e.g. `--reporter=json`, `--json`), separating per-file overhead (transform, import, setup files, global setup, environment) from test time. Record the command, runtime versions, worker/pool settings, results, and total time. When setup builds or reuses persistent artifacts (caches, venvs, databases, compiled fixtures), measure cold and warm runs separately. If the suite cannot complete, report the blocker and measure what you can.
2. **Investigate.** Account for every test, grouping tests only when they share the same cost and remedy. For slow tests, trace the measured cost to its cause (including shared setup, heavy imports, child processes, network or I/O, real timers, environment such as `jsdom`, or isolation and worker settings where relevant); distinguish evidence from hypotheses. Identify concrete accelerations and their coverage or isolation trade-offs. Mark tests that are already fast as such rather than inventing a cause.
3. **Categorize.** For costs that cannot reasonably be reduced, recommend which tests belong in the default run and which should run on demand (separate project, config, tag, or script). Preserve essential regression coverage in the default run; explain the value, trigger, and proposed invocation for each on-demand group. Consider existing CI and test-selection conventions.
4. **Report.** Give the baseline, a test-by-test or shared-cause inventory covering every test, prioritized recommendations, and the proposed default and on-demand commands. State any unmeasured tests, blockers, and uncertainty. Distinguish measured improvements from estimates.

User Request:
$ARGUMENTS
