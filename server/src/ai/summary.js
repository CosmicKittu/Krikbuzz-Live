import { generateText, isLlmConfigured } from './llm.js';
import {
  buildAllowedNumberSet,
  collectValuesForNumberCheck,
  verifyNumbersAgainstAllowed,
} from './verify.js';

/**
 * Compute deterministic facts and top 3 highlights for a completed innings.
 */
export function buildInningsFacts(inningsState) {
  const team = inningsState.battingTeam?.name ?? `Innings ${inningsState.innings}`;
  const summaryFact = `${team} finished on ${inningsState.runs}/${inningsState.wickets} in ${inningsState.overs} overs (run rate ${inningsState.runRate}).`;

  const highlights = [];

  const batters = Object.values(inningsState.batters ?? {})
    .filter((b) => b.balls > 0 || b.runs > 0)
    .sort((a, b) => b.runs - a.runs || a.balls - b.balls);
  if (batters[0]) {
    const top = batters[0];
    highlights.push(
      `Top scorer: ${top.name} made ${top.runs} off ${top.balls} balls (${top.fours} fours, ${top.sixes} sixes).`
    );
  }

  const bowlers = Object.values(inningsState.bowlers ?? {})
    .filter((b) => b.legalBalls > 0)
    .sort((a, b) => b.wickets - a.wickets || a.runs - b.runs);
  if (bowlers[0]) {
    const best = bowlers[0];
    highlights.push(
      `Best bowler: ${best.name} returned ${best.wickets}/${best.runs} in ${best.overs} overs (economy ${best.economy}).`
    );
  }

  const overs = [...(inningsState.overHistory ?? [])].sort((a, b) => b.runs - a.runs);
  if (overs[0]) {
    highlights.push(
      `Biggest over: over ${overs[0].over} produced ${overs[0].runs} runs (${overs[0].wickets} wickets).`
    );
  }

  while (highlights.length < 3) {
    highlights.push(`Total extras conceded: ${inningsState.extras?.total ?? 0} runs.`);
    break;
  }

  return {
    summaryFact,
    highlights: highlights.slice(0, 3),
    data: {
      innings: inningsState.innings,
      team,
      runs: inningsState.runs,
      wickets: inningsState.wickets,
      overs: inningsState.overs,
      runRate: inningsState.runRate,
      topBatter: batters[0]
        ? { name: batters[0].name, runs: batters[0].runs, balls: batters[0].balls }
        : null,
      bestBowler: bowlers[0]
        ? {
            name: bowlers[0].name,
            wickets: bowlers[0].wickets,
            runs: bowlers[0].runs,
            overs: bowlers[0].overs,
          }
        : null,
      biggestOver: overs[0] ? { over: overs[0].over, runs: overs[0].runs } : null,
      extras: inningsState.extras?.total ?? 0,
    },
  };
}

/**
 * Innings summary generator (G2): computes facts and 3 highlights in code,
 * optionally lets LLM word the summary, and rejects any hallucinated number.
 */
export async function generateInningsSummary({ innings, inningsState, facts = [], highlights = [] }) {
  let deterministicSummary;
  let finalHighlights;
  let dataForCheck;

  if (inningsState) {
    const computed = buildInningsFacts(inningsState);
    deterministicSummary = computed.summaryFact;
    finalHighlights = computed.highlights;
    dataForCheck = computed.data;
  } else {
    deterministicSummary = facts.join(' ');
    finalHighlights = highlights.slice(0, 3);
    dataForCheck = { innings, facts, highlights: finalHighlights };
  }

  if (!isLlmConfigured() || !deterministicSummary) {
    return {
      innings,
      summary: deterministicSummary,
      highlights: finalHighlights,
    };
  }

  const systemPrompt =
    'Write a crisp 2-sentence cricket innings summary using ONLY the facts and numbers in the JSON data. Never introduce any number not present in the JSON.';
  const userPrompt = `Innings facts:\n${JSON.stringify(dataForCheck)}`;

  const llmSummary = await generateText({
    systemPrompt,
    userPrompt,
    timeoutMs: 3000,
    maxTokens: 140,
    temperature: 0.4,
    retries: 0,
  });

  if (!llmSummary) {
    return { innings, summary: deterministicSummary, highlights: finalHighlights };
  }

  const allowed = buildAllowedNumberSet(collectValuesForNumberCheck(dataForCheck));
  if (!verifyNumbersAgainstAllowed(llmSummary, allowed)) {
    return { innings, summary: deterministicSummary, highlights: finalHighlights };
  }

  return {
    innings,
    summary: llmSummary,
    highlights: finalHighlights,
  };
}
