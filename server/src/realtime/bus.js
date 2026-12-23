import { EventEmitter } from 'node:events';

/**
 * In-memory pub/sub bus (single-node default; Redis adapter added in G1).
 */
export function createBus() {
  const emitter = new EventEmitter();
  emitter.setMaxListeners(0);

  return {
    publish(channel, message) {
      emitter.emit(channel, message);
    },
    subscribe(channel, listener) {
      emitter.on(channel, listener);
      return () => emitter.off(channel, listener);
    },
    async close() {
      emitter.removeAllListeners();
    },
  };
}
