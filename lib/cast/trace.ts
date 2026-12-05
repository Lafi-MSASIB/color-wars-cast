// Module 6, Step 4: send each commentator line to Langfuse, so you can see
// what the commentator costs. The app calls traceLine() on the server after
// every line, with its tokens, cost and timing in `line`, and sends (flushes)
// to Langfuse after it, so this function does not flush.
//
// In Langfuse words: one broadcast is one TRACE (named "broadcast", with its
// own session id), and each commentator line is one GENERATION in it (named
// "commentary-line") with its tokens, cost and time.
import { propagateAttributes, startObservation } from "@langfuse/tracing";
import { isLangfuseConfigured, traceParent } from "@/lib/ai/langfuse";
import type { TracedLine } from "@/lib/live/report";

export async function traceLine(line: TracedLine): Promise<void> {
  // No Langfuse keys: send nothing, and the app works as before.
  if (!isLangfuseConfigured()) return;

  // The same trace for every line of one broadcast, even across requests.
  const parentSpanContext = await traceParent(line.broadcastId);

  // The trace's own name and session id: one session per broadcast.
  propagateAttributes(
    { sessionId: line.broadcastId, traceName: "broadcast" },
    () => {
      const generation = startObservation(
        "commentary-line",
        {
          model: line.model,
          // What the commentator was told, and what it said.
          input: line.update,
          output: line.transcript,
          // The first audio: Langfuse shows startTime to this as the latency.
          ...(line.firstAudioAt
            ? { completionStartTime: new Date(line.firstAudioAt) }
            : {}),
          usageDetails: line.tokens,
          costDetails: line.cost,
          metadata: {
            gameId: line.gameId,
            line: line.line,
            energy: line.energy,
            persona: line.persona,
            voice: line.voice,
            latencyMs: line.latencyMs,
            audioSeconds: line.audioSeconds,
          },
        },
        {
          asType: "generation",
          startTime: new Date(line.sentAt),
          parentSpanContext,
        },
      );
      generation.end(new Date(line.endedAt));
    },
  );
}
