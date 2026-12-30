# EDMO 360 · Campaign planner

A simulated admissions campaign workspace for Connected University. No real ads, emails or registrations are sent. Use fictional data only.

## Run locally

Use Node.js 24. No package downloads or API keys are needed. From the repository root on `feature/campaign-planner` run

```sh
npm test
npm start
```

Open http://localhost:3000 or use the included VS Code **EDMO 360** launch configuration with F5 instead of npm start.

| Demo account       | Local password | Access        |
| ------------------ | -------------- | ------------- |
| Marketing          | demo-plan      | Full planner  |
| Admissions advisor | demo-view      | Access denied |

These public demo passwords are for evaluation only. Set distinct MARKETING_PASSWORD and ADVISOR_PASSWORD environment variables before sharing a private installation. The sign-in screen shows only the default demo values.

## Walkthrough

1. Sign in as Marketing. Adjust the sample MBA webinar brief and generate recommendations. Times use US Eastern time.
2. Select channels and edit whole-dollar budgets. Save changes to persist a draft plan. The goal is advisory. The paid budget is a hard cap.
3. Approve the plan. Try saving a 31-character Google headline or removing consent. Fix the flagged field and save before approval. Editing or regenerating clears prior approval.
4. Approve each asset, then confirm the simulation. Reload to see the live list and inspect Activity log. Starting another brief replaces the active campaign and retains audit history.
5. Sign out and use the advisor account to verify denial.

## Architecture

```text
Browser HTML/CSS/JS
  -> Node HTTP server (session, role, revision checks)
      -> planner.js (workflow, templates, approval rules)
      -> SQLite workspace (one JSON snapshot including audit)
```

GET /api returns the current snapshot with derived validation messages. POST /api accepts an action and matching rev. POST /login creates an opaque HttpOnly session. POST /logout revokes it. Sessions expire after eight hours or a process restart.

The workspace stores a revision, stage, event brief, ordered channel selections and budgets, assets (name, fields, version, approval), and newest-first audit entries (actor, UTC timestamp, action, detail). The server applies changes synchronously to a fresh snapshot, writing only successful commands. A single process avoids concurrent writers. Only submitted changes are persisted.

## Decisions and limits

- Five paid channels use fictional fixed costs per registration. Each estimate rounds down before summing. The initial split funds three channels. Audience and program inform targeting and copy.
- The injectable generate(name, brief, version) interface uses deterministic offline templates. Regeneration alternates variants. The optional LLM provider and chat are omitted.
- Google headline and description limits are 30 and 90 Unicode code points. Other headlines use 60 and remaining text uses 1,000. A conservative English phrase filter can miss paraphrases and flag harmless disclaimers. Human review remains necessary.
- The registration asset models fixed name and email fields plus editable labels and consent inclusion. Launch records a simulation only.
- Next steps include institutional SSO, per-user audit attribution, rate limiting, versioned campaign history, deeper claim review and a provider adapter with structured output validation.

## Deployment

Use a single Node 24 service or the supplied Dockerfile. Set PORT (default 3000), provide persistent writable storage at DB_PATH (default planner.db, Docker /data/planner.db), and terminate HTTPS at the host. Mount a persistent volume at /data in Docker. Use a private evaluation environment. Ephemeral serverless filesystems will lose the database.
