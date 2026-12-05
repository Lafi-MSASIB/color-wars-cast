// Step 4: traceLine() sends each commentator line to Langfuse. Langfuse is
// faked here, so these tests need no keys and no network.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TracedLine } from "@/lib/live/report";

type Call = {
  name: string;
  attributes: Record<string, unknown>;
  options: Record<string, unknown>;
  trace: Record<string, unknown>;
  endedAt?: Date;
};

const calls: Call[] = [];
let currentTrace: Record<string, unknown> = {};

vi.mock("@langfuse/tracing", () => ({
  propagateAttributes: (params: Record<string, unknown>, fn: () => void) => {
    currentTrace = params;
    try {
      fn();
    } finally {
      currentTrace = {};
    }
  },
  startObservation: (
    name: string,
    attributes: Record<string, unknown>,
    options: Record<string, unknown>,
  ) => {
    const call: Call = { name, attributes, options, trace: currentTrace };
    calls.push(call);
    return { end: (at?: Date) => void (call.endedAt = at) };
  },
}));

vi.mock("@/lib/ai/langfuse", () => ({
  isLangfuseConfigured: () => Boolean(process.env.LANGFUSE_PUBLIC_KEY),
  traceParent: async (id: string) => ({
    traceId: `trace-of-${id}`,
    spanId: "span",
    traceFlags: 1,
  }),
}));

const { traceLine } = await import("@/lib/cast/trace");

function tracedLine(overrides: Partial<TracedLine> = {}): TracedLine {
  return {
    broadcastId: "b-1",
    gameId: "g1",
    line: 2,
    kind: "play",
    energy: "HUGE",
    update: "[HUGE MOMENT, go wild] Ada rips 21 squares out of the gap.",
    transcript: "What a swing from Ada!",
    usage: {},
    sentAt: "2026-01-01T00:00:00.000Z",
    firstAudioAt: "2026-01-01T00:00:00.850Z",
    endedAt: "2026-01-01T00:00:03.000Z",
    latencyMs: 850,
    audioSeconds: 2.4,
    model: "gemini-3.8-live",
    voice: "Puck",
    persona: "Lafi Alanazi",
    tokens: {
      input: 120,
      output: 190,
      total: 310,
      input_text: 120,
      input_audio: 0,
      output_text: 20,
      output_audio: 170,
      thoughts: 0,
    },
    cost: { input: 0.0001, output: 0.0004, total: 0.0005 },
    ...overrides,
  };
}

describe("traceLine", () => {
  beforeEach(() => {
    calls.length = 0;
    vi.stubEnv("LANGFUSE_PUBLIC_KEY", "pk-lf-test");
  });
  afterEach(() => vi.unstubAllEnvs());

  it("sends nothing when Langfuse is not set up", async () => {
    vi.stubEnv("LANGFUSE_PUBLIC_KEY", "");
    await traceLine(tracedLine());
    expect(calls).toHaveLength(0);
  });

  it("sends one 'commentary-line' generation for each line", async () => {
    await traceLine(tracedLine());
    expect(calls).toHaveLength(1);
    expect(calls[0].name).toBe("commentary-line");
    expect(calls[0].options.asType).toBe("generation");
  });

  it("puts the lines of one broadcast in one trace, and a new broadcast in a new one", async () => {
    await traceLine(tracedLine({ broadcastId: "b-1", line: 1 }));
    await traceLine(tracedLine({ broadcastId: "b-1", line: 2 }));
    await traceLine(tracedLine({ broadcastId: "b-2", line: 1 }));
    const trace = (i: number) =>
      (calls[i].options.parentSpanContext as { traceId: string }).traceId;
    expect(trace(0)).toBe(trace(1));
    expect(trace(2)).not.toBe(trace(0));
  });

  it("names the trace 'broadcast' and gives it a session id for the broadcast", async () => {
    await traceLine(tracedLine({ broadcastId: "b-7" }));
    expect(calls[0].trace).toMatchObject({
      traceName: "broadcast",
      sessionId: "b-7",
    });
  });

  it("records the model, what was said, tokens and cost", async () => {
    const line = tracedLine();
    await traceLine(line);
    expect(calls[0].attributes).toMatchObject({
      model: "gemini-3.8-live",
      input: line.update,
      output: line.transcript,
      usageDetails: line.tokens,
      costDetails: line.cost,
    });
  });

  it("records the times: start, first audio and end", async () => {
    await traceLine(tracedLine());
    const { startTime } = calls[0].options as { startTime: Date };
    const { completionStartTime } = calls[0].attributes as {
      completionStartTime: Date;
    };
    expect(startTime.toISOString()).toBe("2026-01-01T00:00:00.000Z");
    expect(completionStartTime.getTime() - startTime.getTime()).toBe(850);
    expect(calls[0].endedAt?.toISOString()).toBe("2026-01-01T00:00:03.000Z");
  });

  it("leaves out the first-audio time when no audio came", async () => {
    await traceLine(tracedLine({ firstAudioAt: null, latencyMs: null }));
    expect(calls[0].attributes).not.toHaveProperty("completionStartTime");
  });

  it("keeps the game, line, energy, persona, voice, latency and audio seconds as metadata", async () => {
    await traceLine(tracedLine());
    expect(calls[0].attributes.metadata).toEqual({
      gameId: "g1",
      line: 2,
      energy: "HUGE",
      persona: "Lafi Alanazi",
      voice: "Puck",
      latencyMs: 850,
      audioSeconds: 2.4,
    });
  });
});
