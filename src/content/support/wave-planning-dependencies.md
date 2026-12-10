---
title: "Plan integration waves by dependency, not by department"
description: "Departmental waves look neat on a steering slide and break during cut-over. Sequencing by technical dependency survives contact with reality."
updated: "2026-12-10"
order: 4
topic: "Planning"
---

The first draft of almost every integration schedule is grouped neatly by business unit: finance in Wave 1, HR in
Wave 2, operations in Wave 3 and engineering last. It is easy to present to executives, and it breaks almost
immediately when technical dependencies cross team boundaries.

## What actually constrains an integration wave

**Identity prerequisites.** Every downstream application depends on authentication. Until users, groups and
service principals are cleanly mapped into the destination estate, dependent systems cannot be verified.

**Mail routing and shared directory objects.** Distribution lists, shared mailboxes, calendar delegations and
application SMTP relays link teams together across departments. Splitting closely coupled mail groups across
waves causes silent delivery failures that are hard to spot early.

**Application and data coupling.** An application owned by one department frequently shares a database, API or
identity provider administered by another. Moving one half without mapping the dependency leaves staff able to
sign in but unable to finish their work.

**Network and site readiness.** Workstations and branch offices depend on DNS, routing, certificates and endpoint
management rules that run on physical lead times rather than slide-deck dates.

**Contracts and third-party lead times.** Licences, vendor support windows and data-processing addenda often carry
multi-week notice periods. Treating them as schedule constraints early avoids last-minute stalls.

## Building a dependency-led sequence

Start from the real estate graph rather than the organisation chart:

1. List the workloads and services in scope from verified discovery records.
2. Document every prerequisite for each workload: identity, network, shared data, contracts and upstream apps.
3. Map the dependencies so no workload is scheduled ahead of a service it relies on.
4. Group workloads by genuine readiness date and constraint profile.
5. Name waves transparently after their scope and readiness criteria rather than pretending an entire department
   moves in one clean block.

## Keeping communication simple

Even when technical waves cut across departments, employees still deserve simple, clear communication about when
their own tools change. Separate the engineering delivery sequence from the communication view: generate a clear
team-by-team calendar derived from the real dependency plan, rather than bending the technical plan to match an
org chart.

## Two questions to test any wave boundary

First: **what breaks if this wave moves while the next wave stays behind?** If a critical dependency sits in a
later wave, adjust the boundary now while changes are inexpensive.

Second: **what must be verified before this wave gets a green light, and who signs off each item?** Every credible
wave has concrete entry criteria and named owners well before the weekend arrives.
