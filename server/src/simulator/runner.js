/**
 * Match simulator timer and persistence runner.
 * Implemented in Step 3 of the build order.
 */

export function createSimulatorRunner() {
  return {
    isRunning(_matchId) {
      return false;
    },
    start(_matchId) {
      throw new Error('Simulator runner not implemented yet');
    },
    stop(_matchId) {},
    stopAll() {},
  };
}
