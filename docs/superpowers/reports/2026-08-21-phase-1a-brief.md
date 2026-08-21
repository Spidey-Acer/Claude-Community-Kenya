# Phase 1a — Correctness hotfix (about one day)

## Scope

Add a global 16px font-size rule on input, textarea, select in globals.css (verified absent — this one edit kills iOS zoom-on-focus across login, signup, /join and all five submission forms). Copy --ink-faint into the :root[data-theme="dark"] block (globals.css:874-886), fixing the 3.16:1 explicit-dark-toggle failure. Raise --footer-text-faint to a value passing 4.5:1 on --footer-bg. Add useReducedMotion to PageTransition.tsx. Delete the three broken local Field components in KaribuSubmitIdea, KaribuSubmitProject, and KaribuDemoRequestForm and re-point all three at KaribuVolunteer's implementation, which brings htmlFor, aria-describedby, and role=alert with it. Delete StickyMobileCTA (it targets an element that cannot exist on any page it mounts on).

## Why this phase first

Closes three critical audit findings and two major ones in a single sitting, with no codemod, no design decision, and no visual regression risk. Every fix is a small diff against a verified line number. Crucially for a maintainer with a Friday deadline, this ships tonight and is felt immediately by every iPhone visitor hitting the conversion funnel — the revamp starts paying before any of the founder decisions above are answered.
