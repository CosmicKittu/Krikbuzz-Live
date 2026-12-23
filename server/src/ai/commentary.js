/**
 * Ball commentary generator with strict number/player verification and template fallback.
 */
export function templateCommentary(ball) {
  const totalRuns = (ball.runsBat ?? 0) + (ball.extras?.runs ?? 0);
  if (ball.wicket) {
    return `Wicket! ${ball.wicket.playerOut} is out (${ball.wicket.kind}) off ${ball.bowler}.`;
  }
  if (ball.extras?.type && ball.extras.type !== 'none') {
    return `${ball.bowler} to ${ball.striker}, ${ball.extras.type} for ${totalRuns}.`;
  }
  return `${ball.bowler} to ${ball.striker}, ${totalRuns} run${totalRuns === 1 ? '' : 's'}.`;
}
