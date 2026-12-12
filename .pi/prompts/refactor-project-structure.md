# Project Structure & Architecture Review

## Objective

Perform a comprehensive review of the current project structure, code organization, and module architecture within the folder specified below.

The goal is to improve code readability, maintainability, modularity, scalability, and overall project organization while minimizing unnecessary complexity. Pick the architecture where each piece of state has one owner, each task has one way to do it, and callers need to know least.

## 1. Analyze the Current Project

- Inspect the current folder and file structure.
- Use the `outline` function to retrieve the project and source code outlines.
- Review existing modules, classes, functions, interfaces, and their responsibilities.
- Analyze dependencies, imports, module boundaries, and relationships between components.
- Inspect relevant source code to validate findings rather than relying solely on the project outline.
- Identify existing architectural patterns and coding conventions.

## 2. Identify Structural and Code Quality Issues

Evaluate the project for:

- Oversized files, classes, functions, or modules.
- Files or modules containing multiple unrelated responsibilities.
- Poor separation of concerns.
- Misplaced files, functions, classes, or components.
- Tight coupling and circular dependencies.
- Duplicate code or overlapping responsibilities.
- Inconsistent naming conventions.
- Unnecessary abstractions or overengineering.
- Confusing folder hierarchies.
- Inappropriate module boundaries.
- Potential violations of SOLID and clean code principles.

## 3. Recommend Refactoring and Reorganization

Determine whether any improvements are necessary, including:

- Splitting large files into smaller, focused files.
- Splitting large modules into cohesive submodules.
- Creating new modules where clear responsibility boundaries exist.
- Moving files, classes, functions, or components to more appropriate locations.
- Merging unnecessarily fragmented files or modules.
- Extracting reusable or shared logic.
- Renaming files, folders, modules, classes, or functions.
- Simplifying module dependencies and public interfaces.
- Improving separation of concerns and responsibility boundaries.
- Removing unnecessary complexity and redundant abstractions.

For each recommendation, provide:

- Current file or module path.
- Identified issue and supporting evidence.
- Proposed change.
- Suggested destination or new file/module name.
- Reasoning and expected benefits.
- Affected dependencies.
- Priority: Critical, High, Medium, or Low.
- Estimated effort and implementation risks.

## 4. Propose an Improved Project Structure

Provide:

- The current project directory tree.
- The proposed project directory tree.
- A comparison of the current and proposed project outlines.
- An explanation of the responsibilities of each proposed module.
- A mapping of existing files and components to their proposed locations.
- An overview of the proposed module dependencies and architectural boundaries.

## 5. Provide a Refactoring Roadmap

Create a prioritized, incremental refactoring plan that includes:

- Quick wins.
- Short-term improvements.
- Long-term architectural improvements, if necessary.
- Recommended implementation sequence.
- Dependencies between refactoring tasks.
- Testing and validation requirements to prevent regressions.

## Guiding Principles

Prioritize:

- Clean code and clean architecture.
- High cohesion and low coupling.
- Single Responsibility Principle (SRP).
- Separation of concerns (SoC).
- DRY, KISS, and YAGNI.
- Clear and intuitive project navigation.
- Consistent naming and organization.
- Easy comprehension for both human developers and AI coding agents.
- Maintainability, extensibility, and testability.

Avoid unnecessary file splitting, excessive modularization, premature abstractions, and overengineering. Do not introduce new architectural patterns unless they provide measurable or clearly justified benefits.

Preserve existing functionality, business logic, and public API contracts wherever possible.

## Important Instructions

- This is a review and recommendation task only.
- Do not modify, move, rename, create, or delete any files without my approval.
- Base every recommendation on actual findings from the codebase.
- Distinguish necessary improvements from optional preferences.
- If the current structure is already appropriate, explain why and recommend keeping it.
- Prefer practical, incremental improvements over a complete architectural rewrite.

## Expected Deliverables

1. Executive summary.
2. Current project structure and outline.
3. Architecture and code quality assessment.
4. Detailed refactoring recommendations.
5. Proposed project structure and outline.
6. Current-to-proposed file and module mapping.
7. Prioritized refactoring roadmap.
8. Final assessment and recommended next steps.

## Target Folder

$ARGUMENTS
