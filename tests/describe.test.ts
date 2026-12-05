// Step 2: describeUpdate() writes what the live commentator is told.
import { describe, expect, it } from "vitest";
import { describeUpdate } from "@/lib/cast/describe";
import {
  ENERGY_TAGS,
  pregameUpdate,
  postgameUpdate,
  stateAt,
  summarizeSince,
} from "@/lib/cast/events";
import type { Game } from "@/lib/cast/types";
import { fakeGame } from "./helpers/game";

/**
 * A made-up game with a story: red leads early, blue surges and takes over,
 * then red pulls ahead again near the end.
 */
function storyGame(): Game {
  const scores: [number, number][] = [];
  for (let i = 0; i < 300; i++) {
    const red =
      i < 120
        ? 5 + i
        : i < 220
          ? 125 + Math.floor((i - 120) / 4)
          : 150 + (i - 220);
    const blue =
      i < 120
        ? 5 + Math.floor(i / 2)
        : i < 220
          ? 65 + (i - 120) * 2
          : 265 + Math.floor((i - 220) / 3);
    scores.push([red, blue]);
  }
  const game = fakeGame(scores, { winner: "blue" });
  game.stakes = {
    red: { rank: 3, points: 21, w: 7, d: 0, l: 2 },
    blue: { rank: 6, points: 15, w: 5, d: 0, l: 4 },
  };
  return game;
}

const words = (text: string) => text.split(/\s+/).filter(Boolean).length;
const opening = (text: string) =>
  text
    .replace(/^\[[^\]]*\]\s*/, "")
    .split(/\s+/)
    .slice(0, 3)
    .join(" ");

/** Every update the app could send while the game plays, every 10 turns. */
function allUpdates(game: Game) {
  const last = game.turns.length - 1;
  const out: {
    text: string;
    update: ReturnType<typeof summarizeSince>;
    i: number;
  }[] = [];
  let line = 2;
  for (let from = 0; from < last; from += 10) {
    const to = Math.min(from + 10, last);
    const update = summarizeSince(game, from, to, line++);
    out.push({
      text: describeUpdate(update, stateAt(game, to)),
      update,
      i: to,
    });
  }
  return out;
}

describe("describeUpdate", () => {
  const game = storyGame();

  it("starts every update with its energy tag", () => {
    for (const { text, update } of allUpdates(game))
      expect(text.startsWith(ENERGY_TAGS[update.energy] + " ")).toBe(true);
  });

  it("is short, plain and names both players", () => {
    for (const { text } of allUpdates(game)) {
      expect(words(text)).toBeLessThanOrEqual(60);
      expect(text.replace(/^\[[^\]]*\]/, "")).not.toMatch(/[{}[\]]/);
      expect(text).toContain("Ada");
      expect(text).toContain("Bo");
    }
  });

  it("gives the score when showScore is true, and the swing number when there is a swing", () => {
    for (const { text, update, i } of allUpdates(game)) {
      const state = stateAt(game, i);
      if (update.showScore) {
        expect(text).toContain(String(state.score.red));
        expect(text).toContain(String(state.score.blue));
      }
      if (update.swing) expect(text).toContain(String(update.swing.amount));
    }
  });

  it("does not give the score on lines that do not ask for it", () => {
    const quiet = allUpdates(game).filter(
      ({ update }) => update.kind === "play" && !update.showScore,
    );
    expect(quiet.length).toBeGreaterThan(0);
    for (const { text } of quiet) expect(text).not.toContain("It stands");
  });

  it("never says who wins, or that the game is final, before the final", () => {
    const early = allUpdates(game).filter(
      ({ update }) => update.kind !== "final",
    );
    expect(early.length).toBeGreaterThan(10);
    for (const { text } of early)
      expect(text).not.toMatch(
        /\bwins?\b|\bwon\b|\bfinal\b|\bbeats?\b|\bwinner\b/i,
      );
  });

  it("introduces both players with their records before the game", () => {
    const text = describeUpdate(pregameUpdate(game), stateAt(game, 0));
    expect(text).toContain("7-0-2");
    expect(text).toContain("5-0-4");
    expect(text).toContain("21 points");
    expect(text).toContain("rank 6");
  });

  it("still works before the game when the records are not known", () => {
    const bare = fakeGame([
      [5, 5],
      [6, 6],
    ]);
    const text = describeUpdate(pregameUpdate(bare), stateAt(bare, 0));
    expect(text).toContain("Ada");
    expect(text).toContain("Bo");
  });

  it("names the winner in the final and wraps up after it", () => {
    const last = game.turns.length - 1;
    const final = describeUpdate(
      summarizeSince(game, last - 9, last, 30),
      stateAt(game, last),
    );
    expect(final).toMatch(/Bo beats Ada/);
    expect(final).toMatch(/\bover\b/);
    const wrap = describeUpdate(postgameUpdate(game, 31), stateAt(game, last));
    expect(wrap).toMatch(/Bo took it from Ada/);
  });

  it("says it is a draw when nobody won", () => {
    const tied = fakeGame(
      [
        [5, 5],
        [10, 10],
        [20, 20],
      ],
      { winner: "draw" },
    );
    const text = describeUpdate(
      summarizeSince(tied, 1, 2, 5),
      stateAt(tied, 2),
    );
    expect(text).toMatch(/draw/);
  });

  it("changes its wording from one line to the next", () => {
    for (const [from, to] of [
      [20, 60],
      [130, 200],
      [200, 260],
    ]) {
      const state = stateAt(game, to);
      const a = describeUpdate(summarizeSince(game, from, to, 10), state);
      const b = describeUpdate(summarizeSince(game, from, to, 11), state);
      expect(opening(a)).not.toBe(opening(b));
    }
  });

  it("uses only what has happened so far: the same turns give the same text, whatever comes later", () => {
    const longer = fakeGame([
      ...game.turns.map((t) => [t.red, t.blue] as [number, number]),
      [900, 0],
      [950, 0],
    ]);
    longer.stakes = game.stakes;
    const a = describeUpdate(
      summarizeSince(game, 90, 100, 7),
      stateAt(game, 100),
    );
    const b = describeUpdate(
      summarizeSince(longer, 90, 100, 7),
      stateAt(longer, 100),
    );
    expect(b).toBe(a);
  });
});
