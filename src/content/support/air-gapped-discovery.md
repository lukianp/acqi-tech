---
title: "Air-gapped discovery: carrying evidence safely across the boundary"
description: "When an acquired company's environment cannot reach the internet, discovery becomes a signed transfer workflow. Here is how to design it."
updated: "2026-12-10"
order: 8
topic: "Architecture"
---

Many regulated environments cannot connect directly to external networks. Defence contractors, critical national
infrastructure, pharmaceutical manufacturing and segmented financial networks routinely operate without outbound
internet paths or shared external identity providers.

Thorough technical discovery is still straightforward in these environments when designed from the start as an
offline, signed transfer workflow rather than assuming live connectivity.

## Five steps for a clean air-gapped read

**1. Collect strictly inside the boundary.** Run installed, read-only discovery modules locally inside the
isolated network using approved local credentials. Nothing attempts to call out during collection.

**2. Package and cryptographically sign.** Generate a timestamped evidence archive at the point of collection and
sign both the data payload and its manifest metadata so the receiving team can verify integrity before import.

**3. Move across the customer's approved channel.** Use whichever transfer route the organisation already governs:
approved removable media, a one-way data diode, a managed file drop or a verified inspection workstation.

**4. Verify and load on the analysis side.** Validate the package signature, record chain of custody and load the
evidence into your analysis workspace while preserving the original collection timestamp rather than the ingest
time.

**5. Keep traffic one-way where policy requires.** In high-assurance environments, analysis happens outside and
only reviewed written findings or recommendations travel back across the boundary.

## Requirements worth checking in week one

**Open, inspectable schemas.** Security teams guarding an air gap will rarely approve an opaque proprietary file.
Use readable CSV and JSON formats with published schemas so gatekeepers can inspect exactly what crosses the
boundary.

**Offline licensing and updates.** An air gap fails immediately if a tool requires live cloud authentication,
online licence checks or automatic internet updates. Verify that licensing, operator login and release packages
all have documented offline paths.

**Explicit custody and staleness tracking.** Air-gapped snapshots age quickly. Keep collection time, transfer time
and review time visible side by side alongside who signed and carried each package.

## Ask the transfer question early

Before scheduling technical discovery, ask one question in the kick-off meeting: **what is the approved route for
moving an inspectable inventory file out of this network, and who signs it off?** Media-handling approvals often
take longer than the discovery scan itself, so putting that milestone on the plan in week one keeps the deal
timetable intact.
