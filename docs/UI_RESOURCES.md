# Frontend resource bucket

Reviewed 25 December 2026 for Carefully, the Margaret care communication simulator. This catalogue combines the user's bookmark screenshot with the earlier Hallmark and 21st.dev requests. Curved Marquee and Originkit are one provider; both Aceternity bookmarks are one provider. Public catalogues, documentation, selected component pages and available licence/price pages were screened; every component in every catalogue has not been individually audited.

## Selection rules

- Use only a verified free component or original project code. No paid templates, Pro-only code, paid generation, trials requiring payment, or upgrades.
- A public preview is not evidence that source code is free. Verify the selected item's entitlement and licence before importing it; retain required notices.
- Ask for sign-in only for a specific useful item whose no-payment access has been confirmed. No login is currently required to continue with the strongest shortlist.
- Prefer changes that improve recording, transcript review, feedback or navigation. The app is a training simulator, not a component showcase.
- The current project uses React 19, Vite, TypeScript and plain CSS. Tailwind/shadcn/Motion components introduce setup/dependencies; do not add several design systems for a single effect.
- Respect keyboard access, 44px touch targets, reduced motion and screen-reader announcements. State must reflect the real request/recording, never decorative animation or a fake success.

## Provider inventory

| Resource and official references | Free/access findings | Best potential use here | Decision |
| --- | --- | --- | --- |
| [Hallmark](https://www.usehallmark.com/), locally available toolkit and MIT package licence | Local toolkit available; no sign-in needed for the installed tools | Typography, composition, colour tokens, focus/reduced-motion checks | Use as a quality check. The rejected Dose theme is not the redesign direction. |
| [21st.dev](https://21st.dev/), [current pricing](https://21st.dev/pricing), [MCP setup](https://21st.dev/mcp) | Current Starter page: $0, 2 unlocks/day, browsing/search/saves, no monthly AI credits. MCP sign-in remains unconnected. Older indexed pricing differs; use current pricing. Individual component licences still matter. | Targeted inspiration and selected community components | Optional. No paid generation or subscription required/requested. There are sufficient public alternatives to proceed without it. |
| [Originkit](https://www.originkit.dev/), [Curved Marquee](https://www.originkit.dev/components/curvedmarquee), [account/billing](https://www.originkit.dev/docs/account-billing) | A free tier is advertised alongside paid plans. Official billing text mentions copy/MCP allowances, but the live page was not text-readable and indexed allowance counts conflict. Do not assume all source or templates are free. | At most a very restrained control interaction, subject to item-level verification | Low priority. Curved/draggable marquee text has no useful role in this practice screen. No account/key requested. |
| [Lightswind UI](https://lightswind.com/), [terms](https://lightswind.com/terms), [Skeleton](https://lightswind.com/components/skeleton) | Public terms distinguish MIT-licensed free registry code from proprietary Pro components/shaders/templates. Skeleton has an install command; its web source section currently says sign in to view code. The dev.lightswind.com login is an admin development site, not the user-facing login to request. | Loading skeleton, form field, button or alert, only from free registry | Functional candidate. No sign-in requested: a simple original CSS skeleton/field avoids an unnecessary access dependency. |
| [Design Prompts](https://designprompts.dev/) | Official page states free use with no sign-up. This is a style/prompt reference, not a blanket licence to redistribute third-party code or sample assets. | Compare editorial typography and layout direction | Useful reference. Do not copy its sample metrics, testimonials or marketing sections into this product. |
| [Animmaster Lib](https://animmasterlib.dev/) | Official pricing/FAQ describes a one-time purchase and Pro/Premium packs. No suitable free source entitlement was verified. | No required component | Excluded under the user's free-only constraint. No sign-in or purchase requested. |
| [Aceternity UI free catalogue](https://ui.aceternity.com/components), [pricing](https://ui.aceternity.com/pricing), [Stateful Button](https://ui.aceternity.com/components/stateful-button) | Official site separates free copy-paste components from paid All-Access blocks/templates. Stateful Button documentation and its public install command are accessible. | Recording/send request state feedback; restrained transitions | Strongest targeted functional reference. Audit the chosen source and licence before importing. No All-Access material. |
| [React Bits](https://www.reactbits.dev/), [introduction/licence](https://www.reactbits.dev/get-started/introduction), [Animated Content](https://www.reactbits.dev/animations/animated-content) | Free library, with separate Pro catalogue. Published licence is MIT + Commons Clause, not plain MIT. TS + plain CSS variants fit this stack; source is copied into the app. | A small functional state transition if it improves orientation | Secondary. Scroll reveals, blur and kinetic text are not needed for readable dialogue. Do not add them just to use the library. |
| [Shader Gradient](https://www.shadergradient.co/), [maintainer repository/licence](https://github.com/ruucm/shadergradient) | Maintainer repo is public and identifies an MIT licence; React renderer uses Three.js-related dependencies. Framer workflow/access is separate from the React source. | No needed role in the core practice room | Not selected: a moving shader is a poor fit for focused care training and adds rendering/dependency cost. |
| [Cult UI](https://www.cult-ui.com/), [official index](https://www.cult-ui.com/llms.txt), [maintainer licence](https://github.com/nolly-studio/cult-ui/blob/main/LICENSE.md) | Public component registry and MIT maintainer licence. Paid templates/services are separate; verify a specific item before copying. Most components expect Tailwind v4, shadcn tokens and often Motion. | Halo Field's label/help/error composition, or Toolbar Expandable for the practice guide | Useful functional references; preserve their useful structure without adopting unrelated frosted/glowing styles or a new design system unnecessarily. |

## Ranked component shortlist

1. **Message/record action states**: Aceternity Stateful Button is a useful reference for idle/loading/success feedback. Our handlers currently catch errors, so a third-party button must not infer success merely because its onClick promise resolved. Tie success to the server/session result. Keep the trainer pause immediately available.
2. **Labelled transcript composer**: Cult UI's [Halo Field](https://www.cult-ui.com/docs/components/halo-field.md) offers a label, help and error arrangement. Keep a visible textarea label, editable recognition result, clear record/stop buttons and keyboard sending. Do not inherit decorative gradient borders or frosted fills.
3. **Initial loading state**: Lightswind Skeleton is a functional reference. A small original implementation is enough if its source remains gated. Match the shape of the incoming practice room; do not fake a transcript or measured progress.
4. **Practice guide disclosure**: Cult UI's [Toolbar Expandable](https://www.cult-ui.com/docs/components/toolbar-expandable.md) is worth comparing to the current native dialog. Prefer the simpler existing accessible dialog if an expandable toolbar adds no benefit.
5. **View-change transition**: React Bits has TS/plain-CSS components, but the conversation should remain immediately readable. If using a transition, keep it short, state-driven and disabled for reduced motion.

## Design recommendation

Implemented direction: a graphite-and-amber conversation studio, combining the user’s preferred palette with a concise resident brief, an open editorial transcript, serif display type and readable sans controls. The company research informs the training context and clarity, not an invented claim about its preferred colours. See [company research](COMPANY_DESIGN_RESEARCH.md).

Remove the generic rounded profile-card/conversation-card composition. Give Margaret a concise textual brief, make the transcript the main reading surface, and group record/send/trainer actions by task. Distinctiveness should come from composition and type rather than unrelated animation effects.

## Access requests

**None required for the shortlist now.** Hallmark is installed; Aceternity/Cult/React Bits expose public documentation and source routes. 21st.dev is optional, with free-plan limits. Lightswind's web source asks for sign-in, but it is not a blocker. Originkit requires further item-level/free-plan verification before any account request. Animmaster is excluded because the confirmed offering is paid.

No external UI component code was imported. The implemented controls and responsive layout are original project code informed by these public references. No payment, subscription, trial or account connection has been initiated.
