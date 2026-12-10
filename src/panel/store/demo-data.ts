/**
 * Demo identities and sessions for the in-panel store. The backend change removes this file:
 * the current member and the other members will come from the host, and sessions from the API.
 */
import {
  type Action,
  type Card,
  type Deck,
  type RoomState,
  type Session,
  presetDeck,
  reduce,
} from "../../shared/poker-model";

export interface DemoMember {
  id: string;
  name: string;
}

/** The member using the panel. Shown as the translated "You", so it has no name here. */
export const CURRENT_MEMBER_ID = "demo-me";

export const DEMO_MEMBERS: readonly DemoMember[] = [
  { id: "demo-ada", name: "Ada Yılmaz" },
  { id: "demo-deniz", name: "Deniz Kaya" },
  { id: "demo-ece", name: "Ece Demir" },
  { id: "demo-kerem", name: "Kerem Aydın" },
  { id: "demo-mert", name: "Mert Şahin" },
  { id: "demo-selin", name: "Selin Arslan" },
  { id: "demo-berk", name: "Berk Çelik" },
  { id: "demo-cem", name: "Cem Doğan" },
  { id: "demo-elif", name: "Elif Öztürk" },
  { id: "demo-gizem", name: "Gizem Aksoy" },
  { id: "demo-hakan", name: "Hakan Koç" },
  { id: "demo-irmak", name: "Irmak Polat" },
  { id: "demo-onur", name: "Onur Yıldız" },
  { id: "demo-zeynep", name: "Zeynep Kurt" },
];

const [ADA, DENIZ, ECE, KEREM, MERT, SELIN] = DEMO_MEMBERS.map((member) => member.id) as [
  string,
  string,
  string,
  string,
  string,
  string,
];

/** The demo name of a member; null for the current member and unknown ids. */
export function demoMemberName(userId: string): string | null {
  return DEMO_MEMBERS.find((member) => member.id === userId)?.name ?? null;
}

export function isDemoMember(userId: string): boolean {
  return DEMO_MEMBERS.some((member) => member.id === userId);
}

/** Small stable string hash, so the same item and voter always get the same fake card. */
function hash(text: string): number {
  let value = 2166136261;
  for (let index = 0; index < text.length; index += 1) {
    value ^= text.charCodeAt(index);
    value = Math.imul(value, 16777619);
  }
  return value >>> 0;
}

/** Three fake voters for a new session, rotating through the demo members by session id. */
export function fakeVotersFor(sessionId: string): string[] {
  const start = hash(sessionId) % DEMO_MEMBERS.length;
  return [0, 1, 2].map((offset) => DEMO_MEMBERS[(start + offset) % DEMO_MEMBERS.length]?.id ?? ADA);
}

/**
 * A fake voter's card for an item: votes cluster around one card per item, with a neighbour now
 * and then and a rare "?", so a reveal looks like a real team's.
 */
export function fakeCard(deck: Deck, itemId: string, userId: string): Card {
  const cards = deck.cards;
  const center = hash(itemId) % cards.length;
  const roll = hash(`${itemId}:${userId}`);
  if (deck.question && roll % 13 === 0) return "?";
  const offset = [0, 0, 0, 1, -1][roll % 5] ?? 0;
  const index = Math.min(cards.length - 1, Math.max(0, center + offset));
  return cards[index] ?? cards[0] ?? "?";
}

/** The castVote actions every fake voter of a session sends when its active item opens for voting. */
export function fakeVoteActions(session: Session): [string, Action][] {
  const itemId = session.activeItemId;
  if (itemId === null) return [];
  return session.participants
    .filter((participant) => participant.role === "voter" && isDemoMember(participant.userId))
    .map((participant): [string, Action] => [
      participant.userId,
      {
        type: "castVote",
        sessionId: session.id,
        card: fakeCard(session.deck, itemId, participant.userId),
      },
    ]);
}

function run(state: RoomState, steps: [string, Action][]): RoomState {
  return steps.reduce((current, [actor, action]) => {
    const result = reduce(current, actor, action);
    if (!result.ok) throw new Error(`demo step ${action.type} failed: ${result.error}`);
    return result.state;
  }, state);
}

function sessionOf(state: RoomState, sessionId: string): Session {
  const session = state.sessions.find((candidate) => candidate.id === sessionId);
  if (!session) throw new Error(`demo session ${sessionId} is missing`);
  return session;
}

function daysAgo(now: Date, days: number, hours = 0): string {
  return new Date(now.getTime() - (days * 24 + hours) * 3600_000).toISOString();
}

type DemoItem = [id: string, title: string, description: string | null];

function addItems(sessionId: string, moderatorId: string, items: DemoItem[]): [string, Action][] {
  return items.map(([id, title, description]) => [
    moderatorId,
    { type: "addItem", sessionId, id, title, description },
  ]);
}

/** How a demo vote ends: revealed and left open, skipped, or saved with an estimate. */
type Finish = "reveal" | "skip" | { estimate: Card };

/** Votes on the active item with the fake voters, then finishes it as `finish` says. */
function voteActive(state: RoomState, sessionId: string, finish: Finish): RoomState {
  let next = run(state, fakeVoteActions(sessionOf(state, sessionId)));
  const moderatorId = sessionOf(next, sessionId).moderatorId;
  if (finish === "skip") return run(next, [[moderatorId, { type: "skip", sessionId }]]);
  next = run(next, [[moderatorId, { type: "reveal", sessionId }]]);
  if (finish === "reveal") return next;
  return run(next, [[moderatorId, { type: "saveEstimate", sessionId, card: finish.estimate }]]);
}

/**
 * Adds an open session of 15 to the room, moderated by the current member: everyone else is a fake
 * member, two of them observing, with an item in voting that two voters have not voted on yet.
 */
function addCrowdSession(state: RoomState, sessionId: string, now: Date): RoomState {
  const others = DEMO_MEMBERS.map((member) => member.id);
  const itemId = `${sessionId}-1`;
  let next = run(state, [
    [
      CURRENT_MEMBER_ID,
      {
        type: "createSession",
        id: sessionId,
        title: "Quarterly roadmap sizing",
        deck: presetDeck("fibonacci"),
        now: daysAgo(now, 0, 2),
      },
    ],
    ...others.map((userId): [string, Action] => [userId, { type: "join", sessionId }]),
    ...others
      .slice(-2)
      .map((userId): [string, Action] => [
        userId,
        { type: "setRole", sessionId, userId, role: "observer" },
      ]),
    ...addItems(sessionId, CURRENT_MEMBER_ID, [
      [
        itemId,
        "Move billing to the new service",
        "Includes the data migration and a rollback plan.",
      ],
      [`${sessionId}-2`, "Public API rate limits", null],
      [`${sessionId}-3`, "Mobile offline mode", null],
    ]),
    [CURRENT_MEMBER_ID, { type: "startVote", sessionId, itemId }],
  ]);
  next = run(next, fakeVoteActions(sessionOf(next, sessionId)).slice(0, -2));
  return next;
}

/**
 * Adds an open session with a custom deck, moderated by the current member, that waits for its next
 * item: one item is estimated and the others have not been voted on.
 */
function addWaitingSession(state: RoomState, sessionId: string, now: Date): RoomState {
  const next = run(state, [
    [
      CURRENT_MEMBER_ID,
      {
        type: "createSession",
        id: sessionId,
        title: "Tech debt triage",
        deck: { preset: "custom", cards: ["1", "2", "4", "8", "16"], question: true, coffee: true },
        now: daysAgo(now, 2),
      },
    ],
    [DENIZ, { type: "join", sessionId }],
    [SELIN, { type: "join", sessionId }],
    [MERT, { type: "join", sessionId }],
    [ECE, { type: "join", sessionId }],
    ...addItems(sessionId, CURRENT_MEMBER_ID, [
      [`${sessionId}-1`, "Remove the legacy auth middleware", null],
      [`${sessionId}-2`, "Upgrade the job queue library", "Two breaking changes in the retry API."],
      [`${sessionId}-3`, "Split the settings page bundle", null],
      [`${sessionId}-4`, "Delete unused feature flags", null],
    ]),
    [CURRENT_MEMBER_ID, { type: "startVote", sessionId, itemId: `${sessionId}-1` }],
  ]);
  return voteActive(next, sessionId, { estimate: "4" });
}

/**
 * Adds the demo sessions to a room: a completed Fibonacci session, an open T-shirt session
 * moderated by the current member with a revealed item, an open Fibonacci session moderated by a
 * fake member that the current member has not joined, with an item in voting, a crowded one and
 * one waiting for its next item.
 */
export function addDemoSessions(state: RoomState, idPrefix: string, now = new Date()): RoomState {
  const completed = `${idPrefix}-completed`;
  const review = `${idPrefix}-review`;
  const sprint = `${idPrefix}-sprint`;
  const fib = presetDeck("fibonacci");
  let next = state;

  // Completed: Sprint 41, moderated by Deniz, the current member voted.
  next = run(next, [
    [
      DENIZ,
      {
        type: "createSession",
        id: completed,
        title: "Sprint 41 planning",
        deck: fib,
        now: daysAgo(now, 7),
      },
    ],
    [CURRENT_MEMBER_ID, { type: "join", sessionId: completed }],
    [ECE, { type: "join", sessionId: completed }],
    [MERT, { type: "join", sessionId: completed }],
    ...addItems(completed, DENIZ, [
      [`${completed}-1`, "Export invoices as CSV", null],
      [
        `${completed}-2`,
        "Retry failed webhooks",
        "Back off exponentially, give up after 24 hours.",
      ],
      [`${completed}-3`, "Audit log filters", null],
      [`${completed}-4`, "Dark mode for emails", null],
    ]),
  ]);
  for (const [itemId, finish] of [
    [`${completed}-1`, { estimate: "3" }],
    [`${completed}-2`, { estimate: "8" }],
    [`${completed}-3`, { estimate: "5" }],
    [`${completed}-4`, "skip"],
  ] satisfies [string, Finish][]) {
    next = run(next, [[DENIZ, { type: "startVote", sessionId: completed, itemId }]]);
    next = voteActive(next, completed, finish);
  }
  next = run(next, [
    [DENIZ, { type: "endSession", sessionId: completed, now: daysAgo(now, 7, -2) }],
  ]);

  // Open: design review in T-shirt sizes, moderated by the current member, one item revealed.
  next = run(next, [
    [
      CURRENT_MEMBER_ID,
      {
        type: "createSession",
        id: review,
        title: "Onboarding redesign",
        deck: presetDeck("tshirt"),
        now: daysAgo(now, 1),
      },
    ],
    [KEREM, { type: "join", sessionId: review }],
    [SELIN, { type: "join", sessionId: review }],
    [ADA, { type: "join", sessionId: review }],
    [MERT, { type: "join", sessionId: review }],
    [CURRENT_MEMBER_ID, { type: "setRole", sessionId: review, userId: MERT, role: "observer" }],
    ...addItems(review, CURRENT_MEMBER_ID, [
      [
        `${review}-1`,
        "Welcome checklist",
        "Three steps with progress, dismissible after the first project is created.",
      ],
      [`${review}-2`, "Invite teammates step", null],
      [`${review}-3`, "Sample project with demo data", null],
      [`${review}-4`, "Empty state illustrations", null],
    ]),
    [CURRENT_MEMBER_ID, { type: "startVote", sessionId: review, itemId: `${review}-1` }],
  ]);
  next = voteActive(next, review, { estimate: "M" });
  next = run(next, [
    [CURRENT_MEMBER_ID, { type: "startVote", sessionId: review, itemId: `${review}-2` }],
  ]);
  next = run(next, [[CURRENT_MEMBER_ID, { type: "castVote", sessionId: review, card: "L" }]]);
  next = voteActive(next, review, "reveal");

  // Open: Sprint 42, moderated by Ada, the current member has not joined, one item in voting.
  next = run(next, [
    [
      ADA,
      {
        type: "createSession",
        id: sprint,
        title: "Sprint 42 planning",
        deck: fib,
        now: daysAgo(now, 0, 1),
      },
    ],
    [DENIZ, { type: "join", sessionId: sprint }],
    [ECE, { type: "join", sessionId: sprint }],
    [KEREM, { type: "join", sessionId: sprint }],
    [SELIN, { type: "join", sessionId: sprint }],
    [SELIN, { type: "setRole", sessionId: sprint, userId: SELIN, role: "observer" }],
    ...addItems(sprint, ADA, [
      [`${sprint}-1`, "Login with SSO", null],
      [
        `${sprint}-2`,
        "Password reset",
        "Send a reset link by email. The link is valid for 30 minutes and can be used once. Show the same confirmation whether or not the address has an account, so the form does not reveal who is registered.",
      ],
      [`${sprint}-3`, "Profile photo upload", null],
      [`${sprint}-4`, "Notification settings", null],
      [`${sprint}-5`, "Session timeout warning", null],
    ]),
  ]);
  for (const [itemId, finish] of [
    [`${sprint}-1`, { estimate: "5" }],
    [`${sprint}-3`, { estimate: "3" }],
  ] satisfies [string, Finish][]) {
    next = run(next, [[ADA, { type: "startVote", sessionId: sprint, itemId }]]);
    next = voteActive(next, sprint, finish);
  }
  next = run(next, [[ADA, { type: "startVote", sessionId: sprint, itemId: `${sprint}-2` }]]);
  // Only some fake voters have voted yet, so the progress shows who is still thinking.
  const partial = fakeVoteActions(sessionOf(next, sprint)).filter(([userId]) => userId !== KEREM);
  next = addCrowdSession(run(next, partial), `${idPrefix}-crowd`, now);
  return addWaitingSession(next, `${idPrefix}-waiting`, now);
}
