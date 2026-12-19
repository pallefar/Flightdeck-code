# Skybar activity in Flightdeck Studio

Use **Connection settings** and check the operator connection and project. Close settings to reveal **Skybar** in the project bar. Choose **Follow work** to keep a compact monitor visible while you continue editing. The monitor sits above the composer so the draft and cancellation controls remain available.

The panel reflects existing Studio events.

- **Draft builder** follows submitted requests, clarifications, context review, received proposals, refusal, cancellation and errors. A local cancellation can leave remote work in progress.
- **Process template** shows preparation and receipt of generated draft source.
- **Workflow workspace** shows loading, save and execution requests, and reads the execution state from the matched saved revision. An interrupted or unconfirmed operation requires inspection. Edits and project changes suppress outdated results.

**Go to review** uses Studio navigation. Existing controls govern context sends, execution and human approvals. The panel adds no polling, model calls, storage or credential handling. The optional Mac link contains only the fixed key `flightdeck-studio`. It carries no project IDs, source, transcript, credentials, workflow inputs, proposal text or decisions.

This integration belongs to the standalone Studio frontend. The existing OS launcher, operator sign-in, project checks, workflow protections and host deployment boundaries remain in place. The activity panel cannot authorize host access or publish a draft.

## Local verification

From this checkout with locked dependencies installed, run the focused checks.

```sh
./node_modules/.bin/tsc -p packages/studio-drafts/tsconfig.json
./node_modules/.bin/vitest run --maxWorkers=1 --no-file-parallelism \
  src/skybar/studio-activity.test.ts src/studio/StudioShell.test.tsx \
  src/studio/__tests__/controller.test.ts src/studio/__tests__/connection.test.ts \
  src/studio/__tests__/ai-builder-ui.test.tsx src/studio/__tests__/workspace.test.ts
./node_modules/.bin/tsc --noEmit
```

All 75 focused tests passed. An additional isolated Chromium check rendered Studio with synthetic service responses at desktop and 390-pixel widths. It checked the hidden state before connection, live status, follow mode, cancellation with a late reply, review navigation without another request, and hiding activity after a project switch. No live model, hosted project, or deployed OS login participated in that check.
