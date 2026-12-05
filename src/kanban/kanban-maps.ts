/**
 * Kanban node type maps — `@rakenjs/app` `defineNode` value-first typing for the shared Kanban
 * example (spec Unit D). Renderer-agnostic: nothing here imports `@rakenjs/ui` or any renderer.
 *
 * The board itself is a `board<Card>({ name: 'cards', … })` recipe (`@rakenjs/app`) consumed by
 * `app-schema.ts` via `.tools(board(...))`. A recipe adds its tools outside the node map, so
 * `kanbanMap` below takes the recipe's own fragment, `board.shape(BOARD_NAME, {} as Card)` (see
 * `@rakenjs/app`'s `docs/AI-README.md` §"Typing a `.view` against a recipe's output"), and adds this
 * app's entries to it:
 * - the board fragment declares `ns.cards` (`{items,exiting}`), the derived `cardsByGroup`/`cardsCounts`/
 *   `cardsExiting` and the six `cards:*` events;
 * - the namespaced-state tool named `ui` (added in app-schema.ts) owns `ns.board` (`{query,selectedId}`).
 *
 * The tools supply the real runtime state; this map lets `createApp(...).view(...)` type-check against
 * it. **Keep the `ui` names in sync with the tool in app-schema.ts.**
 */
import { board, defineNode, events } from '@rakenjs/app';
import type { AppActionShape } from '@rakenjs/app';
import type { BoardItem, BoardState } from '@rakenjs/app';

/**
 * Board name used for the `board<Card>` recipe and for its map fragment, so the two cannot drift. Event types
 * are `cards:add`, `cards:move`, etc.
 */
export const BOARD_NAME = 'cards';

export const COLUMNS = ['todo', 'doing', 'review', 'done'] as const;
export type ColumnId = (typeof COLUMNS)[number];

export type Priority = 'low' | 'med' | 'high';

/** The Kanban card shape — a `BoardItem` (id/group/order) plus the demo's own fields. */
export type Card = BoardItem & {
  readonly title: string;
  readonly labels: readonly string[];
  readonly priority: Priority;
};

/** Seed cards — a handful spread across all four columns. */
export const INITIAL_CARDS: readonly Card[] = [
  { id: 'card-1', group: 'todo', order: 0, title: 'Design empty states', labels: ['design'], priority: 'med' },
  { id: 'card-2', group: 'todo', order: 1, title: 'Write onboarding copy', labels: ['content'], priority: 'low' },
  { id: 'card-3', group: 'doing', order: 0, title: 'Board drag-and-drop', labels: ['eng'], priority: 'high' },
  { id: 'card-4', group: 'review', order: 0, title: 'Card exit animation', labels: ['eng', 'motion'], priority: 'med' },
  { id: 'card-5', group: 'done', order: 0, title: 'Kanban spec', labels: ['docs'], priority: 'low' },
];

/** State produced by the `board<Card>({ name: 'cards' })` recipe. */
export type CardsState = BoardState<Card>;

/** A single card, view-model shaped: `board`'s raw `Card` plus `exiting`/`matches` flags for the renderer. */
export type CardVM = Card & { readonly exiting: boolean; readonly matches: boolean };

/** One column's view-model: its id/title, the "real" (non-exiting) count, and its ordered cards. */
export type ColumnVM = {
  readonly id: ColumnId;
  readonly title: string;
  readonly count: number;
  readonly cards: readonly CardVM[];
};

/** The `Board` view's props — everything a renderer needs to paint the four columns + the detail drawer. */
export type BoardVM = {
  readonly columns: readonly ColumnVM[];
  readonly query: string;
  /** The full selected card, or `null` when none is selected (drawer closed) — see `UiState.selectedId`. */
  readonly selectedCard: Card | null;
};

/** Human-facing column titles, index-aligned with {@link COLUMNS}. */
export const COLUMN_TITLES: Record<ColumnId, string> = {
  todo: 'To do',
  doing: 'Doing',
  review: 'Review',
  done: 'Done',
};

/**
 * This app-def's own events. The six `cards:*` board events come from the board fragment in `kanbanMap`.
 */
type AppEvents = {
  'set-query': string;
  // `add-card` maps here; the handler mints the card id from state, then dispatches `cards:add`.
  'create-card': { group: string; title: string };
  // `card-exited` maps here; the handler drops the card only if it is actually exiting.
  'finish-card-exit': string;
  // Detail-drawer increment: select/clear the card the drawer shows (see the `ui` namespaced-state
  // block below for why these aren't `cards:*` board events).
  'select-card': string;
  'clear-selection': undefined;
};

/**
 * State shape of the `board` namespace of the `ui` tool (a `namespacedStateTool`, added in
 * app-schema.ts) — demo-local UI state (the filter `query`, and the detail-drawer's `selectedId`),
 * separate from the board recipe's own `cards` namespace (`{ items, exiting }`). The node has no
 * primary state; both are read declaratively via the `ns.<namespace>.<field>` dotted path (see
 * `@rakenjs/app`'s `tools/derived/index.ts` `resolvePathValue`). `selectedId` is a sibling field of
 * `query` in the same `board` namespace entry (both are board-scoped ui state).
 */
export type UiState = {
  readonly board: { readonly query: string; readonly selectedId: string | null };
};

/**
 * Local, renderer-agnostic action shape for this demo's `mapEvents` callbacks — a structural
 * refinement of `AppActionShape` (narrows `identifier`/`payload` to what this demo's ui actions
 * actually carry). Declared locally so this schema module never needs a type import from a renderer
 * bridge package (renderer-agnosticism holds at the type level, matching todo/signup).
 */
export type KanbanAction = {
  readonly type: string;
  readonly identifier?: string;
  readonly payload?: unknown;
};

// Compile-time-only check (mirrors todo-maps.ts's own check): proves `KanbanAction` is a valid
// `createApp(...,{action})` override. Type-only reference — erased entirely from emitted JS.
function checkKanbanActionSatisfiesAppActionShape(action: KanbanAction): void {
  void (action satisfies AppActionShape);
}
void checkKanbanActionSatisfiesAppActionShape;

/**
 * Root node map for `Kanban`: the `board<Card>({ name: 'cards' })` recipe's own fragment (the recipe
 * supplies the real tools via `.tools(board(...))` in app-schema.ts) merged with the `board`
 * namespace supplied by the `ui` tool, this app's two derived values, its events and the `Board` view's prop contract.
 */
export const kanbanMap = defineNode(board.shape(BOARD_NAME, {} as Card), {
  namespaces: {
    board: { query: '' as string, selectedId: null as string | null },
  },
  derived: {
    // The `query` derivedTool added in app-schema.ts (reads `ns.board.query` off the `ui`
    // namespaced-state tool).
    query: '' as string,
    // The `selectedCard` derivedTool added in app-schema.ts (reads `ns.board.selectedId` off
    // the `ui` namespaced-state tool, resolved against `ns.cards.items`).
    selectedCard: null as Card | null,
  },
  events: events<AppEvents>(),
  views: {
    Board: {} as BoardVM,
  },
});

/** Case-insensitive substring match; an empty/whitespace-only query matches every card (no filter). */
export function cardMatchesQuery(title: string, query: string): boolean {
  const q = query.trim().toLowerCase();
  return q === '' || title.toLowerCase().includes(q);
}

/**
 * Builds this demo's `Board` view-model from the board recipe's three derived values plus the
 * derived `query` and `selectedCard`: one {@link ColumnVM} per fixed column (in `COLUMNS` order),
 * each card annotated with an `exiting` flag (cross-referenced from `cardsExiting`) and a
 * `matches` flag (title vs. `query`, case-insensitive; empty query → every card matches). `query`
 * defaults to `''` and
 * `selectedCard` defaults to `null` so callers/tests that don't thread them through (pre-filter/
 * pre-drawer-increment call sites) keep seeing the pre-increment behavior (`matches: true` everywhere;
 * drawer closed).
 */
export function boardViewModel(
  byGroup: Record<string, readonly Card[]>,
  counts: Record<string, number>,
  exiting: readonly string[],
  query = '',
  selectedCard: Card | null = null
): BoardVM {
  const exitingSet = new Set(exiting);
  const columns: ColumnVM[] = COLUMNS.map((id) => ({
    id,
    title: COLUMN_TITLES[id],
    count: counts[id] ?? 0,
    cards: (byGroup[id] ?? []).map((card) => ({
      ...card,
      exiting: exitingSet.has(card.id),
      matches: cardMatchesQuery(card.title, query),
    })),
  }));
  return { columns, query, selectedCard };
}
