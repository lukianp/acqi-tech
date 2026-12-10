---
title: "Ten questions to ask before a vendor inspects an acquired company's estate"
description: "A practical procurement checklist for discovery and diligence software, designed to surface architectural limits early."
updated: "2026-12-10"
order: 9
topic: "Procurement"
---

Software that inventories an acquired company during a live transaction sees some of the most sensitive commercial
and security information in the deal. Standard compliance questionnaires rarely uncover how a tool actually behaves
in your network. These ten direct questions do.

## 1. Where does collected estate data physically live?

Look for a concrete answer naming infrastructure your organisation controls. "Encrypted in our multi-tenant cloud"
means your acquisition data leaves your boundary and enters the vendor's disclosure perimeter.

## 2. Does the vendor hold any standing access?

Check for persistent support tunnels, managed agents or break-glass vendor accounts. The cleanest model is zero
standing vendor access, with temporary access granted and revoked solely by your administrators.

## 3. What outbound traffic leaves the environment, and can it be disabled?

Every outbound call should be listed clearly and toggleable. If a supplier cannot enumerate what their software
sends outside your network, they do not have firm control over their own footprint.

## 4. How are read-only permissions scoped and enforced?

Read-only collection should be the baseline, with exact API permissions reviewed before scanning begins and clear
audit logs recording which credential queried each system.

## 5. Does it operate offline or air-gapped, and what changes when it does?

Ask specifically how licensing, updates, authentication and optional AI features behave without internet access.

## 6. Can you trace a single headline figure back to its raw source?

Ask to see provenance live in the product rather than on a slide: pick one entity or licence count and trace it
back to the source system, run timestamp and credential that read it.

## 7. What happens when two authoritative sources disagree?

Beware of tools that silently overwrite or average conflicting numbers. A trustworthy system distinguishes agreed
facts, open conflicts and unread gaps so a named owner makes the call.

## 8. How do we export our data when the deal or licence ends?

Confirm whether database and evidence exports use open, documented formats and whether full export is included as
standard rather than gated behind an add-on fee.

## 9. How are software vulnerabilities disclosed and patched?

Check for a published security contact, clear acknowledgement timelines and an out-of-band release process for
critical defects.

## 10. What can the product not do today?

This is often the most revealing question in any evaluation. A supplier who states openly what is live, what is
in beta and what is out of scope will give you far fewer surprises once your transaction is under way.
