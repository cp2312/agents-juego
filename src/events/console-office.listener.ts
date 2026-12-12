import { Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { AgentMessageEvent, AgentStatusEvent, UsageEvent } from './studio-events';
import { PERSONAS } from '../agents/personas';

const C = { reset: '\x1b[0m', dim: '\x1b[2m', bold: '\x1b[1m' };

/** "Oficina" en modo texto: imprime lo que hace cada agente y lleva el contador de tokens. */
@Injectable()
export class ConsoleOfficeListener {
  private readonly usage = new Map<string, { input: number; output: number; calls: number }>();

  private tag(agent: string) {
    const p = PERSONAS[agent as keyof typeof PERSONAS];
    return p ? `${p.color}${p.emoji} ${p.name}${C.reset}` : agent;
  }

  @OnEvent('agent.status')
  onStatus(e: AgentStatusEvent) {
    const icon = { idle: '💤', working: '⚙️ ', waiting: '⏳', done: '✅', error: '❌' }[e.state];
    console.log(`${icon} ${this.tag(e.agent)} ${C.dim}·${C.reset} ${e.text}`);
  }

  @OnEvent('agent.message')
  onMessage(e: AgentMessageEvent) {
    console.log(`   💬 ${this.tag(e.from)} → ${this.tag(e.to)}: ${C.dim}${e.text}${C.reset}`);
  }

  @OnEvent('agent.usage')
  onUsage(e: UsageEvent) {
    const u = this.usage.get(e.agent) ?? { input: 0, output: 0, calls: 0 };
    u.input += e.inputTokens;
    u.output += e.outputTokens;
    u.calls++;
    this.usage.set(e.agent, u);
  }

  printUsage() {
    console.log(`\n${C.bold}📊 Consumo de tokens${C.reset}`);
    let total = 0, calls = 0;
    for (const [agent, u] of this.usage) {
      total += u.input + u.output;
      calls += u.calls;
      console.log(`   ${this.tag(agent)}: ${u.calls} llamadas · ${u.input} entrada · ${u.output} salida`);
    }
    console.log(`   ${C.bold}Total: ${calls} llamadas · ${total} tokens${C.reset}`);
  }
}
