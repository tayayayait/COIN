import { EventEmitter } from 'events';
import { WsEvent } from '../../domain/events';

export type BusEvent = WsEvent | { type: 'system.log'; ts: number; payload: { message: string } };

export class RealtimeBus {
  private emitter = new EventEmitter();

  publish(event: BusEvent) {
    this.emitter.emit(event.type, event);
    this.emitter.emit('*', event);
  }

  on<T extends BusEvent['type']>(type: T, handler: (event: Extract<BusEvent, { type: T }>) => void) {
    this.emitter.on(type, handler);
  }

  off<T extends BusEvent['type']>(type: T, handler: (event: Extract<BusEvent, { type: T }>) => void) {
    this.emitter.off(type, handler);
  }

  onAny(handler: (event: BusEvent) => void) {
    this.emitter.on('*', handler);
  }
}
