# Color Wars Cast: economics

## 1. What one viewer costs

Where the numbers come from: Langfuse project `color-wars-cast`, session (broadcast) id `3989b326-3d1f-4dfc-9f74-891e716f430e` (trace `95c7c55e01c663b92a1205083528a1c7`). I exported the lines from Langfuse as a CSV and added them up.
Game: `r01-s01` (red `Bot 4` vs blue `Bot 1`). Voice: `Charon`. Persona: `Lafi Alanazi`.

| Number                                   | Value   | Where I found it                                            |
| ---------------------------------------- | ------- | ----------------------------------------------------------- |
| Lines in the broadcast                   | 17      | Langfuse: generations in the trace                          |
| Cost per line (average)                  | $0.0101 | Langfuse: trace cost / lines ($0.1711 / 17)                 |
| Cost per game (one 2-minute broadcast)   | $0.1711 | Langfuse: the trace's total cost                            |
| Latency (update to first audio, average) | 828 ms  | Langfuse: the generations' latency (slowest line 1,248 ms)  |
| Audio seconds per game                   | 148.0 s | Langfuse metadata `audioSeconds`, added up                  |
| Cost per viewer-hour                     | $4.05   | Cost per game x (60 / game minutes) = $0.1711 x (60 / 2.54) |

Which part costs the most: input audio, at about 60% of the cost. Output audio is next at about 27%. Input text is about 9% and thinking plus output text about 4%. The commentator hears all of its own earlier audio again on every line, so each line costs more than the one before: the first line cost $0.0059 and the last $0.0157.

## 2. Two voices or two personas

I compared: two voices, Puck and Charon, on the same game (Bot 4 vs Bot 1), with the same persona.

|                               | Option A: Puck                    | Option B: Charon                       |
| ----------------------------- | --------------------------------- | -------------------------------------- |
| Cost per game                 | $0.1458                           | $0.1711                                |
| Cost per line                 | $0.0091                           | $0.0101                                |
| Audio seconds per game        | 127.4                             | 148.0                                  |
| Latency (average)             | 1,782 ms                          | 828 ms                                 |
| Which sounded better, and why | Not as clear or natural as Charon | Charon sounds clearer and more natural |

Puck is cheaper, by $0.0253 per game (about 15%), because Charon talks more: 148 seconds of audio against 127. Charon sounds better to me, and it also started speaking faster. Puck had two slow lines, at 4.4 and 10.4 seconds, but I only ran each voice once, so that could be a one-off. Charon is worth its extra cost: a clearer, more natural voice is worth about $1.34 more per subscriber per month, even though it cuts the margin.

## 3. My price

Model (pick one): subscription.

|                                       | Value           |
| ------------------------------------- | --------------- |
| Price                                 | $9.99 per month |
| Cost to serve that unit               | $8.10 per month |
| Gross margin = (price - cost) / price | 19%             |

How I worked out the cost of one unit: I assume a subscriber watches 2 hours a month, so 2 x $4.05 per viewer-hour = $8.10. (With Puck it would be 2 x $3.38 = $6.76 and a 32% margin.)

What the viewer sees on my pricing page: "Watch every game called live, for $9.99 a month."

## 4. One residual risk

Viewers could watch more than 2 hours a month. At $4.05 per viewer-hour, a subscriber who watches more than about 2.5 hours a month (that is $9.99 / $4.05) costs me more than they pay, and my margin is only 19% at 2 hours. What I would do about it: include about 2 hours a month in the pass and charge a small fee for each extra hour.
