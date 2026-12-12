import { Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { AsyncLocalStorage } from 'async_hooks';

/** Guarda el jobId del encargo en curso: todo lo que se emita dentro de `run` lo lleva automáticamente. */
export const jobContext = new AsyncLocalStorage<{ jobId: string }>();

export type AgentId = 'producer' | 'designer' | 'programmer' | 'tester';
export type AgentState = 'idle' | 'working' | 'waiting' | 'done' | 'error';

export interface AgentStatusEvent { jobId?: string; agent: string; state: AgentState; text: string; at: number }
export interface AgentMessageEvent { jobId?: string; from: string; to: string; text: string; at: number }
export interface UsageEvent { jobId?: string; agent: string; inputTokens: number; outputTokens: number; at: number }

/**
 * Todo lo que pasa en la oficina sale por aquí.
 * Fase 1: lo imprime la consola. Fase 2: un gateway de WebSockets
 * escucha estos mismos eventos y mueve a los muñequitos.
 */
@Injectable()
export class StudioEvents {
  constructor(private readonly bus: EventEmitter2) {}

  status(agent: string, state: AgentState, text: string) {
    this.bus.emit('agent.status', { jobId: jobContext.getStore()?.jobId, agent, state, text, at: Date.now() } satisfies AgentStatusEvent);
  }

  message(from: string, to: string, text: string) {
    this.bus.emit('agent.message', { jobId: jobContext.getStore()?.jobId, from, to, text, at: Date.now() } satisfies AgentMessageEvent);
  }

  usage(agent: string, inputTokens: number, outputTokens: number) {
    this.bus.emit('agent.usage', { jobId: jobContext.getStore()?.jobId, agent, inputTokens, outputTokens, at: Date.now() } satisfies UsageEvent);
  }
}
