# Refactor pytest structure

Reorganize `./tests` into a structure where each file is **cohesive**: it holds only tests for one subject, and a coding agent can find the tests for any source module by its path.

1. **Baseline.** Discover the project's pytest configuration and normal test command. Collect all test cases and run the suite. Record the collected count, every node ID, and the pass/fail/skip result of each. If the suite cannot complete, report the blocker and baseline what you can.
2. **Map.** Account for every test function and class: name the subject it exercises (module, class, or behaviour), and note the fixtures, helpers, and constants it depends on. Record which existing files mix unrelated subjects and which fixtures are shared across subjects.
3. **Design.** Propose a tree that mirrors the source layout, one test file per cohesive subject. Split a subject across files only when it has distinct behaviours large enough to read separately. Place each fixture in the narrowest `conftest.py` that covers all its users; move shared non-fixture helpers into one helpers module. Respect existing conventions (markers, `testpaths`, import mode, CI paths) and update any config they require.
4. **Move.** Relocate and split files according to the design. Preserve each test body verbatim; change only imports, fixture locations, and file placement. Add `__init__.py` files where the project's import mode requires them.
5. **Verify.** Re-collect and run the suite. Done when the collected count matches the baseline, every baseline node ID maps to exactly one new node ID, and every test's result matches its baseline result. Fix any discrepancy before reporting.
6. **Report.** Show the new tree, a mapping table from old to new locations covering every test, fixtures moved and their new `conftest.py`, config changes, and the before/after verification results. State any test whose result changed, any unresolved blocker, and any subject boundary you judged ambiguous.

User Request:
$ARGUMENTS
