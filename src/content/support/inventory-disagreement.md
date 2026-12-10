---
title: "Why two inventories of the same estate rarely agree"
description: "Disagreements between HR, directory and device inventories are not errors to hide. They are often the sharpest insight in the review."
updated: "2026-12-10"
order: 3
topic: "Consolidation"
---

Query the same company from two different systems and you will almost certainly get two different totals. The
natural temptation is to smooth them into one tidy number for the executive deck, yet smoothing away the gap
destroys some of the most valuable evidence in due diligence.

## Four reasons authoritative systems disagree

**They answer different questions.** Payroll counts salaried staff, Active Directory counts user accounts including
contractors and shared identities, and Intune counts enrolled devices. None of those numbers is wrong, yet they
are frequently quoted as though they measure the same thing.

**They refresh on different schedules.** Cloud sign-in logs update continuously, HR exports may run weekly, and
asset registers are often updated manually. Comparing them side by side compares different points in time.

**They use the same word for different objects.** A "site" in a network tool means a routed subnet, in facilities
it means a property lease, and in Active Directory it means a replication boundary.

**They have different inclusion rules.** Leavers whose accounts were disabled but never stripped of licences appear
in tenant billing long after leaving payroll. Service accounts and shared mailboxes show up in IT tools while
staying invisible to HR.

## Keep both readings visible

Rather than forcing an automatic average, record each reading alongside its source system, collection timestamp
and scope. Surface the gap cleanly and route it to an owner who has the authority to decide which figure the
programme should plan against.

That approach takes slightly longer up front, but it gives you a defensible audit trail months later when finance
asks why integration budgets assumed 4,100 active mailboxes while vendor invoices listed 4,800 seats.

## Three states every estate record should distinguish

To keep planning honest, consolidated attributes work best when labelled in one of three clear states:

**Agreed.** Multiple sources align, or one designated authoritative system has been confirmed for that attribute.
Ready for planning and budgeting.

**Conflicted.** Two sources disagree and no decision has been logged yet. Assign an owner and a resolution date
before sizing downstream workstreams.

**Unreadable.** A system exists in scope but could not be accessed during collection. Treat it explicitly as an
unknown with a documented assumption rather than letting a missing scan show up as zero.

## No silent reconciliation

If a spreadsheet or software tool resolves a conflict quietly behind the scenes, it creates an unverified fact.
Logging the resolution takes one sentence: what was chosen, who approved it and when. Reconstructing an
undocumented assumption during Day-1 preparation takes days.
