---
title: "Identity is the first workstream you start and the last one you close"
description: "Why identity consolidation rarely finishes on a single cut-over date, and how to plan honestly for the long tail."
updated: "2026-12-10"
order: 7
topic: "Planning"
---

Almost every integration roadmap places identity in Wave 1. Yet months after the main workstream is marked
complete, engineers are still resolving stray service accounts, legacy application bindings and external partner
trusts one by one.

## Why identity behaves differently from other workloads

Identity is not an isolated workload; it is the foundation every other system relies on. Preparing it cleanly
across the source and destination estates means verifying five distinct elements for each principal:

- a matched account in the destination directory,
- working authentication and conditional access rules,
- group and role memberships that preserve required permissions,
- mail addressing and routing that keep communication flowing,
- and a named human owner who knows why the account exists.

The first four can be planned and structured systematically. The fifth is where hidden risk lives. Service
accounts, shared mailboxes, scheduled-task credentials and vendor accounts often outlive the people who created
them, so they cannot be retired or moved safely until their downstream dependencies are understood.

## Plan identity in two explicit phases

Treating identity as two phases with clear exit criteria prevents unrealistic schedules:

**Phase 1: Core workforce identities.** Named employees, standard distribution groups, shared resources and
documented service accounts with confirmed owners. This phase has clear readiness criteria and a verifiable finish
line.

**Phase 2: Residual and non-human identities.** Unowned service principals, legacy application bindings, B2B
external trusts and third-party automation accounts. Rather than pretending this tail disappears on Day 1, manage
it as an explicit register with a named custodian, weekly review cadence and a clear rule that nothing is retired
until its dependants are confirmed.

## Build the residual register during discovery

Surface unowned accounts early, while people who know the source estate are still available to answer questions.
A practical residual register captures six columns: principal name, account type, last sign-in or token activity,
known dependent apps, assigned custodian and agreed next step.

## Verify real work, not just sign-in

Being able to sign in to a laptop does not mean a user is ready for Day 1. Access depends on nested groups,
application roles, SharePoint permissions and legacy server ACLs. Before declaring any group ready, test real
day-to-day workflows with a small sample of users from each business function rather than stopping at a login
check.
