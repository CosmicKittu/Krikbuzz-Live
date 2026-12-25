import { EventEmitter } from 'node:events';

/**
 * Pub/sub bus decoupling producers (simulator, chat, scoring) from the WebSocket hub.
 * Single-node default uses EventEmitter; channel interface matches Redis pub/sub for G1 scale-out.
 */
export function createBus() {
  const emitter = new EventEmitter();
  emitter.setMaxListeners(0);

  return {
    publish(matchId, message) {
      emitter.emit(`match:${matchId}`, message);
      emitter.emit('*', { matchId, message });
    },
    subscribe(matchId, listener) {
      const channel = `match:${matchId}`;
      emitter.on(channel, listener);
      return () => emitter.off(channel, listener);
    },
    subscribeAll(listener) {
      emitter.on('*', listener);
      return () => emitter.off('*', listener);
    },
    async close() {
      emitter.removeAllListeners();
    },
  };
}
