---
title: "Designing a discovery credential that passes security review"
description: "Read-only access is only the starting point. How to scope, name, time-box and audit discovery credentials cleanly."
updated: "2026-12-10"
order: 2
topic: "Security"
---

One of the quickest ways to lose three weeks during due diligence is to ask casually for broad directory access.
Someone grants Global Reader, the information security team raises an objection, and discovery stalls while a
review catches up with a design conversation that should have happened up front.

Read-only permission is essential, yet on its own it is rarely enough to satisfy a thorough reviewer. A tenant-wide
read-only account can still inspect sensitive mailboxes, private files and executive directories unless the scope
is deliberately narrowed.

## Four principles for clean credential design

**Minimum practical scope.** Request access only for the workloads actually included in the current phase, and
write down why each permission is needed. Security reviewers are far quicker to approve a concise, well-explained
list than an unexplained broad role.

**Clear naming by purpose.** Create one dedicated workload identity per purpose rather than a single catch-all
account. A credential named `acqi-discovery-m365-phase1` with a documented owner is straightforward to audit; an
unnamed shared account raises immediate flags.

**Explicit expiry date.** Build a time box directly into the request. Ninety days usually covers diligence and
early planning comfortably, ensuring the access does not linger forgotten after close.

**Per-run audit trail.** Every discovery run should log which credential queried which endpoint and when. When a
security officer asks what was read during the diligence window, you should be able to answer with facts in
minutes.

## The one-page note to send first

Before submitting an access ticket, share a brief summary with the security team covering four points:

1. Which systems and metadata will be read in this phase.
2. What is explicitly excluded (for instance, mailbox bodies and private document contents).
3. Where discovery outputs are stored inside your own environment and how they are protected.
4. When the credential expires and who is responsible for confirming revocation.

Spending twenty minutes on that note prevents the most common bottleneck in technical due diligence.

## Common pitfalls to avoid

**Asking for write permissions "just in case".** Discovery only needs read access. Carrying write permissions
through an assessment phase forces reviewers to evaluate worst-case change risk before any change is even planned.

**Tying discovery to a personal account.** People rotate off deals and change roles. Use a dedicated service
principal or workload identity with a named custodian and an expiry date.

**Skipping revocation verification.** Put credential clean-up on the closeout checklist and confirm it actually
happened. Clean revocation builds immediate trust for the next transaction.

## What good looks like at closeout

At the end of discovery, your team should be able to produce one tidy register in under five minutes showing every
credential used, its approved permissions, creation and expiry dates, the runs it performed, and proof that it was
revoked on schedule.
