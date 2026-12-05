// Module 6, Step 2: what the live commentator is told. Each time it finishes
// a line, the app sums up what happened since (lib/cast/events.ts) and sends
// your text to the commentator, who answers it out loud.
//
// The text is plain code, no AI: a few rules choose the best fact for the
// moment and put it in one short sentence. It uses only `update` and `state`
// (what has happened so far), so it can never give away the result early.
import {
  ENERGY_TAGS,
  type LiveState,
  type LiveUpdate,
} from "@/lib/cast/events";
import type { Side, Standing } from "@/lib/cast/types";

/** The update's body (after the energy tag) is kept under this many words. */
const MAX_BODY_WORDS = 52;

const other = (side: Side): Side => (side === "red" ? "blue" : "red");

/** Pick one option, rotating with the line number so wording keeps changing. */
const rotate = <T>(options: T[], line: number): T =>
  options[((line % options.length) + options.length) % options.length];

const words = (text: string) => text.split(/\s+/).filter(Boolean).length;

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

const signed = (n: number) => (n >= 0 ? `+${n}` : `${n}`);

/** The gap (red minus blue) as words: who is ahead and by how much. */
function gapText(gap: number, state: LiveState): string {
  if (gap === 0) return "dead level";
  return gap > 0
    ? `${state.red} by ${gap}`
    : `${state.blue} by ${Math.abs(gap)}`;
}

function recordText(name: string, standing: Standing | null): string {
  if (!standing) return name;
  const { w, d, l, points, rank } = standing;
  return `${name} (rank ${rank}, ${w}-${d}-${l}, ${points} points)`;
}

// --- one sentence for each kind of moment ---------------------------------

function pregame(state: LiveState): string {
  const { red, blue, stakes } = state;
  const intro = `Welcome to the arena! ${recordText(red, stakes.red)} takes red. ${recordText(blue, stakes.blue)} takes blue.`;
  return stakes.red && stakes.blue ? `${intro} Both want the points.` : intro;
}

function comeback(
  c: NonNullable<LiveUpdate["comeback"]>,
  state: LiveState,
  line: number,
): string {
  const side = state[c.side];
  const rival = state[other(c.side)];
  return rotate(
    [
      `${side} was ${plural(c.behind, "square")} behind and has stormed back into the lead against ${rival}!`,
      `Comeback! ${rival} led by ${c.behind}, and now ${side} is out in front.`,
      `Down by ${c.behind} not long ago, ${side} now leads ${rival}.`,
    ],
    line,
  );
}

function leadChange(
  changes: LiveUpdate["leadChanges"],
  state: LiveState,
  line: number,
): string {
  const side = changes[changes.length - 1].side;
  const leader = state[side];
  const loser = state[other(side)];
  if (changes.length > 1) {
    const n = changes.length;
    return rotate(
      [
        `The lead changed hands ${n} times, and ${leader} holds it now over ${loser}.`,
        `${leader} and ${loser} trade the lead ${n} times, with ${leader} on top.`,
        `${n} lead changes in a few turns! ${leader} is in front of ${loser}.`,
      ],
      line,
    );
  }
  return rotate(
    [
      `${leader} grabs the lead from ${loser}.`,
      `The lead flips: ${leader} is in front of ${loser} now.`,
      `${loser} loses the lead, and ${leader} takes over.`,
    ],
    line,
  );
}

function swingText(
  s: NonNullable<LiveUpdate["swing"]>,
  state: LiveState,
  line: number,
): string {
  const side = state[s.side];
  const rival = state[other(s.side)];
  return rotate(
    [
      `${side} rips ${plural(s.amount, "square")} out of the gap against ${rival}.`,
      `Big swing: ${side} moves the gap ${s.amount} squares on ${rival}.`,
      `The gap shifts ${s.amount} squares toward ${side}, and ${rival} has to answer.`,
    ],
    line,
  );
}

/** A short version, when the swing is added to another fact. */
const swingExtra = (s: NonNullable<LiveUpdate["swing"]>, state: LiveState) =>
  `The gap moved ${s.amount} squares toward ${state[s.side]}.`;

function flipsAndBombs(update: LiveUpdate, state: LiveState, line: number) {
  const parts: string[] = [];
  if (update.flipped > 0)
    parts.push(
      rotate(
        [
          `${plural(update.flipped, "square")} changed color between ${state.red} and ${state.blue}`,
          `Squares are flipping: ${update.flipped} changed sides between ${state.red} and ${state.blue}`,
        ],
        line,
      ),
    );
  if (update.bombs > 0) parts.push(`${plural(update.bombs, "bomb")} went off`);
  return `${parts.join(", and ")}.`;
}

function gains(update: LiveUpdate, state: LiveState, line: number): string {
  const now = state.score.red - state.score.blue;
  const then = gapText(update.gapThen, state);
  return rotate(
    [
      `${state.red} ${signed(update.gained.red)}, ${state.blue} ${signed(update.gained.blue)} since the last update, so it is ${gapText(now, state)}.`,
      `Since the last update the gap went from ${then} to ${gapText(now, state)}, with ${state.red} at ${signed(update.gained.red)} and ${state.blue} at ${signed(update.gained.blue)}.`,
    ],
    line,
  );
}

/** A story from the running stats, for when nothing new happened. */
function story(state: LiveState, line: number): string {
  const stories: string[] = [];
  const { red, blue } = state;
  if (state.stalled) {
    const stuck = state[state.stalled.side];
    stories.push(
      `${stuck} has not added a square in ${state.stalled.turns} turns, and ${state[other(state.stalled.side)]} keeps working.`,
    );
  }
  const m = state.momentum;
  if (m.red !== m.blue) {
    const ahead = m.red > m.blue ? "red" : "blue";
    stories.push(
      `${state[ahead]} has the momentum, ${Math.max(m.red, m.blue)} squares to ${Math.min(m.red, m.blue)} lately, in the fight with ${state[other(ahead)]}.`,
    );
  }
  if (state.longestLead)
    stories.push(
      `${state[state.longestLead.side]} has led for ${state.longestLead.turns} turns, the longest stretch so far, with ${state[other(state.longestLead.side)]} chasing.`,
    );
  if (state.biggestSwing)
    stories.push(
      `The biggest swing so far was ${state.biggestSwing.amount} squares, for ${state[state.biggestSwing.side]} against ${state[other(state.biggestSwing.side)]}.`,
    );
  stories.push(
    state.leadChanges > 0
      ? `The lead has changed hands ${plural(state.leadChanges, "time")} between ${red} and ${blue} so far.`
      : `Still no lead change between ${red} and ${blue}.`,
  );
  stories.push(
    `${state.painted}% of the open board is painted, ${plural(state.lastTurn - state.turn, "turn")} to go for ${red} and ${blue}.`,
  );
  return rotate(stories, line);
}

function scoreText(state: LiveState): string {
  return `It stands ${state.red} ${state.score.red}, ${state.blue} ${state.score.blue}.`;
}

/** Who won, as the official result says. Only the final and wrap-up use it. */
function winnerParts(state: LiveState) {
  const winner = state.result?.winner;
  if (winner === "red" || winner === "blue")
    return { winner: state[winner], loser: state[other(winner)], side: winner };
  return { winner: null, loser: null, side: null };
}

function final(state: LiveState): string {
  const { winner, loser, side } = winnerParts(state);
  const a = state.score[side ?? "red"];
  const b = state.score[side ? other(side) : "blue"];
  if (winner && loser)
    return `The game is over! ${winner} beats ${loser}, ${a} to ${b}.`;
  if (state.result?.winner === "draw")
    return `The game is over and it is a draw between ${state.red} and ${state.blue}, ${state.score.red} to ${state.score.blue}.`;
  return `The game is over, ${state.red} ${state.score.red} and ${state.blue} ${state.score.blue}.`;
}

function postgame(state: LiveState, line: number): string {
  const { winner, loser } = winnerParts(state);
  const result =
    winner && loser
      ? `That is a wrap: ${winner} took it from ${loser}, ${state.score[winnerParts(state).side!]} to ${state.score[other(winnerParts(state).side!)]}.`
      : `That is a wrap between ${state.red} and ${state.blue}, ${state.score.red} to ${state.score.blue}.`;
  const facts: string[] = [];
  if (state.leadChanges > 0)
    facts.push(`The lead changed hands ${plural(state.leadChanges, "time")}.`);
  if (state.biggestSwing)
    facts.push(
      `The biggest swing was ${state.biggestSwing.amount} squares, for ${state[state.biggestSwing.side]}.`,
    );
  if (state.longestLead)
    facts.push(
      `${state[state.longestLead.side]} held the longest lead, ${plural(state.longestLead.turns, "turn")}.`,
    );
  facts.push(`${state.painted}% of the open board got painted.`);
  return `${result} ${rotate(facts, line)}`;
}

// --- putting it together ---------------------------------------------------

/**
 * One short update about `update`, in plain English, starting with its
 * energy tag. Uses only `update` and `state` (what has happened so far).
 */
export function describeUpdate(update: LiveUpdate, state: LiveState): string {
  const tag = ENERGY_TAGS[update.energy];
  const line = update.line;
  let body: string;

  if (update.kind === "pregame") {
    body = pregame(state);
  } else if (update.kind === "final") {
    body = final(state);
  } else if (update.kind === "postgame") {
    body = postgame(state, line);
  } else if (update.kind === "start") {
    body = `The game is on! ${state.red} plays red, ${state.blue} plays blue, and the board is wide open.`;
  } else {
    // A play update: the best fact first, then the swing if it is not said yet.
    const parts: string[] = [];
    let swingSaid = false;
    if (update.comeback) parts.push(comeback(update.comeback, state, line));
    else if (update.leadChanges.length > 0)
      parts.push(leadChange(update.leadChanges, state, line));
    else if (update.swing) {
      parts.push(swingText(update.swing, state, line));
      swingSaid = true;
    } else if (update.flipped >= 8 || update.bombs > 0)
      parts.push(flipsAndBombs(update, state, line));
    else if (
      Math.max(Math.abs(update.gained.red), Math.abs(update.gained.blue)) >= 6
    )
      parts.push(gains(update, state, line));
    else parts.push(story(state, line));
    // The swing number always goes in when there is one.
    if (update.swing && !swingSaid) parts.push(swingExtra(update.swing, state));
    body = parts.join(" ");
  }

  // The start and the final can have a swing too: say its number as well.
  if (
    update.swing &&
    (update.kind === "start" || update.kind === "final") &&
    !body.includes(String(update.swing.amount))
  )
    body = `${body} ${swingExtra(update.swing, state)}`;

  // The total score only on the lines that ask for it, and never in the
  // pre-game (the final and wrap-up already say it).
  if (
    update.showScore &&
    update.kind !== "pregame" &&
    update.kind !== "final" &&
    update.kind !== "postgame"
  )
    body = `${body} ${scoreText(state)}`;

  // Always name both players.
  if (!body.includes(state.red) || !body.includes(state.blue))
    body = `${body} ${state.red} and ${state.blue} play on.`;

  // Keep a play update short: if it grew too long, keep only the first
  // sentence, the swing and the score, and drop the rest.
  if (update.kind === "play" && words(body) > MAX_BODY_WORDS) {
    const sentences = body.match(/[^.!?]+[.!?]+/g) ?? [body];
    const needed = (s: string, i: number) =>
      i === 0 ||
      s.includes("It stands") ||
      (update.swing !== null && s.includes(String(update.swing.amount)));
    body = sentences
      .filter(needed)
      .join("")
      .replace(/[ \t]+/g, " ")
      .trim();
  }

  return `${tag} ${body.trim()}`;
}
