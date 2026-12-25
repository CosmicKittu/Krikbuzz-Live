import { generateText, isLlmConfigured } from './llm.js';
import {
  buildAllowedNumberSet,
  verifyBallPlayerNames,
  verifyNumbersAgainstAllowed,
} from './verify.js';

/**
 * Deterministic template commentary built strictly from the ball payload.
 */
export function templateCommentary(ball) {
  const runsBat = ball.runsBat ?? 0;
  const extraRuns = ball.extras?.runs ?? 0;
  const extraType = ball.extras?.type ?? 'none';
  const totalRuns = runsBat + extraRuns;
  const overLabel = `${Math.max(0, (ball.over ?? 1) - 1)}.${ball.ballInOver ?? 0}`;

  if (ball.wicket) {
    const fielderPart = ball.wicket.fielder ? ` (fielder: ${ball.wicket.fielder})` : '';
    return `${overLabel} WICKET! ${ball.wicket.playerOut} is out (${ball.wicket.kind})${fielderPart} off ${ball.bowler}. Score ${ball.score?.runs ?? 0}/${ball.score?.wickets ?? 0}.`;
  }

  if (extraType !== 'none') {
    if (extraType === 'noball' && runsBat > 0) {
      return `${overLabel} ${ball.bowler} to ${ball.striker}, no-ball and ${runsBat} off the bat (${totalRuns} runs total).`;
    }
    return `${overLabel} ${ball.bowler} to ${ball.striker}, ${extraType} for ${totalRuns} run${totalRuns === 1 ? '' : 's'}.`;
  }

  if (runsBat === 6) {
    return `${overLabel} SIX! ${ball.striker} launches ${ball.bowler} over the rope for 6!`;
  }
  if (runsBat === 4) {
    return `${overLabel} FOUR! ${ball.striker} threads ${ball.bowler} to the boundary for 4.`;
  }
  if (runsBat === 0) {
    return `${overLabel} ${ball.bowler} to ${ball.striker}, dot ball, no run.`;
  }
  return `${overLabel} ${ball.bowler} to ${ball.striker}, ${runsBat} run${runsBat === 1 ? '' : 's'}.`;
}

/**
 * Generate commentary for a single ball.
 * - Only calls LLM when fans are connected (`hasConnectedFans === true`).
 * - Prompt contains ONLY this ball's data.
 * - Rejects any output mentioning a number or player name not in the ball data.
 */
export async function generateCommentary(ball, { hasConnectedFans = false, allPlayers = [] } = {}) {
  const fallback = templateCommentary(ball);
  if (!hasConnectedFans || !isLlmConfigured()) {
    return fallback;
  }

  const ballData = {
    over: ball.over,
    ballInOver: ball.ballInOver,
    striker: ball.striker,
    nonStriker: ball.nonStriker,
    bowler: ball.bowler,
    runsBat: ball.runsBat ?? 0,
    extras: ball.extras ?? { type: 'none', runs: 0 },
    totalRunsOnBall: (ball.runsBat ?? 0) + (ball.extras?.runs ?? 0),
    wicket: ball.wicket ?? null,
    score: {
      runs: ball.score?.runs ?? 0,
      wickets: ball.score?.wickets ?? 0,
      overs: ball.score?.overs ?? '0.0',
    },
  };

  const systemPrompt =
    'You are a concise live cricket commentator. Write ONE vivid sentence (under 25 words) describing ONLY the ball data provided. Do NOT invent any statistics, numbers, or player names that are not in the JSON.';
  const userPrompt = `Ball data:\n${JSON.stringify(ballData)}`;

  const llmLine = await generateText({
    systemPrompt,
    userPrompt,
    timeoutMs: 2200,
    maxTokens: 80,
    temperature: 0.6,
    retries: 0,
  });

  if (!llmLine) {
    return fallback;
  }

  const singleLine = llmLine.replace(/\s+/g, ' ').trim();
  if (singleLine.length < 5 || singleLine.length > 240) {
    return fallback;
  }

  const allowedNumbers = buildAllowedNumberSet([
    ballData.over,
    Math.max(0, (ballData.over ?? 1) - 1),
    ballData.ballInOver,
    ballData.runsBat,
    ballData.extras.runs,
    ballData.totalRunsOnBall,
    ballData.score.runs,
    ballData.score.wickets,
    ballData.score.overs,
  ]);

  if (!verifyNumbersAgainstAllowed(singleLine, allowedNumbers)) {
    return fallback;
  }

  if (!verifyBallPlayerNames(singleLine, ball, allPlayers)) {
    return fallback;
  }

  return singleLine;
}
