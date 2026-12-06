# Make pytest faster

Evaluate the entire pytest suite and recommend a faster default developer run while preserving valuable coverage.

1. **Baseline.** Discover the project's pytest configuration and normal test command. Collect all test cases, then measure the suite and per-test durations, including setup and teardown. Record the command, environment, results, and total time. If the suite cannot complete, report the blocker and measure what you can.
2. **Investigate.** Account for every collected test case, grouping cases only when they share the same cost and remedy. For slow cases, trace the measured cost to its cause (including shared fixtures, I/O, external services, or collection where relevant); distinguish evidence from hypotheses. Identify concrete accelerations and their coverage or isolation trade-offs. Mark cases that are already fast as such rather than inventing a cause.
3. **Categorize.** For costs that cannot reasonably be reduced, recommend which tests belong in the default run and which should run on demand. Preserve essential regression coverage in the default run; explain the value, trigger, and proposed invocation for each on-demand group. Consider existing CI and test-selection conventions.
4. **Report.** Give the baseline, a case-by-case or shared-cause inventory covering every collected case, prioritized recommendations, and the proposed default and on-demand commands. State any unmeasured cases, blockers, and uncertainty. Distinguish measured improvements from estimates.

User Request:
$ARGUMENTS
