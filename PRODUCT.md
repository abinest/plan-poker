# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Software teams who estimate backlog items together during refinement or sprint planning. The usual setting is a remote team on a video call: each member votes from their own laptop, with the abinest panel open beside the call. One member moderates. They pick the item, reveal the cards and settle the estimate while everyone else votes or watches.

Roles in a session: the **moderator** (whoever opened it), **voters** (members who joined) and **observers** (people who follow along without voting and are not counted).

## Product Purpose

plan-poker is an abinest plugin that adds a "Planning poker" room type to a workspace. In a poker room the team opens voting sessions, votes on items with a card deck, reveals the votes together and agrees on a final estimate. It succeeds when a team on a call can go from "next item" to an agreed estimate quickly, and when everyone can tell at a glance who has voted, what was revealed and what was decided.

## Positioning

Native to the workspace. Sessions live inside the project's own abinest room, so nobody needs a separate account, an invite link or another site. Past sessions and their estimates stay with the project.

## Operating Context

- Embedded in the abinest panel as a room renderer. The host draws the room header, and the plugin draws the room body below it. The host may reuse the same component when a member switches between poker rooms.
- Used live during a call, often while someone shares their screen. Moderator actions and vote state need to be readable to everyone at the same moment.
- Archived poker rooms stay viewable, read-only.

## Capabilities and Constraints

- Ships as an abinest plugin: a server entry (`src/index.ts`, code in `src/server/`), a panel entry (`src/ui.ts`, code in `src/panel/`) and the `plugin.json` manifest. Storage is Prisma on Postgres in the plugin's own schema `p_plan_poker`.
- Sessions are stored on the server and shared live by everyone who can see the room. The server enforces the session rules, and nobody receives another member's card before reveal.
- Panel UI uses Naive UI components with their default light and dark themes and no `themeOverrides`. Icons come from Lucide (the room type uses a spade).
- All surfaces are Operate mode. Scanability, consistency, accessibility and familiar interaction patterns come before decorative expression.
- Languages: English and Turkish. Every user-facing string goes through `src/panel/i18n.ts`, and a missing locale falls back to English.
- Decks: Fibonacci, T-shirt or custom, each with optional "?" and coffee cards. A session's deck is fixed once it opens. Numeric decks show an average after reveal.
- SDK limits: `UserChip` is not exported, so people are drawn with Naive UI avatars showing their profile photo, or their initials without one.
- Rendered UI is checked by hand. Agents do not open a browser or take screenshots to sign off plugin UI.

## Brand Commitments

- Room type name: "Planning poker" (en), "Planlama pokeri" (tr). Plugin persona name: "Plan Poker".
- Visual identity is the host's. The plugin should look like part of the abinest panel, not like a separate product.

## Evidence on Hand

No users, usage data, testimonials or screenshots yet. Do not invent any.

## Product Principles

1. **Belongs to the panel.** It should feel like a native part of abinest: host components, host themes, host patterns.
2. **Readable on a call.** Who has voted, what was revealed and what was decided should be clear at a glance to a whole team watching at once.
3. **The moderator drives, everyone can follow.** Moderator controls are obvious to the moderator and never confusing to voters or observers.
4. **State is never ambiguous.** Open, voting, revealed, estimated, skipped and completed each look distinct, and votes stay hidden until reveal.

## Accessibility & Inclusion

WCAG 2.2 AA. Voting and every moderator action must work from the keyboard with visible focus. Voted, revealed, observer and item status must not rely on color alone. Both English and Turkish text must fit without truncating meaning.
