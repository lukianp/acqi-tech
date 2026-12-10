---
title: "Test Day-1 plans against recorded estate state, not just a runbook"
description: "Reading through a runbook checks whether the steps make sense on paper. Testing against recorded estate evidence shows what would actually fail."
updated: "2026-12-10"
order: 5
topic: "Planning"
---

Many Day-1 rehearsals check the wrong layer. The programme team gathers on a call, reads through the runbook line
by line, confirms each step has an owner, and declares the plan rehearsed. That proves the document is coherent,
not that the live estate matches its assumptions.

## Two complementary kinds of rehearsal

**A runbook walkthrough** reviews sequence, timing, escalations and handover responsibilities. It is fast,
practical and catches missing owners or conflicting schedules.

**An estate-state check** tests your mappings and prerequisites directly against the latest discovered inventory.
It flags real blockers ahead of time: an identity mapping with no matching account in the destination estate, a
shared mailbox referencing departed owners, a branch site missing network routing, or an expiring service
credential scheduled to lapse during the window.

Running both turns readiness from an opinion into a verifiable checklist.

## What a reliable estate check requires

To produce trustworthy findings, the underlying record needs four qualities:

- **Fresh discovery timestamps**, showing clearly when each source system was last read.
- **Explicit mappings** covering identities, domains, sites, permissions and key applications.
- **Mapped dependencies**, so prerequisite ordering errors surface automatically.
- **Honest gap markers**, distinguishing unread systems from genuinely empty ones.

If gaps are hidden as blank fields or zeros, a rehearsal creates false confidence, which is far riskier than
knowing a section still needs work.

## Turning checks into a clear action list

A good readiness check outputs a concise worklist rather than a narrative report. Each finding should show:

1. The planned step or wave affected.
2. The exact entity, account or workload involved.
3. The underlying evidence from the discovery record.
4. The concrete fix and named owner needed to clear it.

## Run twice before Day 1

Run the first estate check early while schedules and scopes are still easy to adjust, and welcome a long list of
findings: every issue caught three weeks out is one fewer fire on cut-over weekend.

Run the second check in the final week against refreshed discovery data. That list should be short. If new
conflicts appear late, you immediately know the source estate changed under your feet before you open the change
window.
