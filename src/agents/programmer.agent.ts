import { Inject, Injectable } from '@nestjs/common';
import { LLM_PROVIDER, LlmProvider } from '../llm/llm-provider';
import { StudioEvents } from '../events/studio-events';
import {
  GameDesign,
  PROGRAMMER_SYSTEM,
  programmerFixPrompt,
  programmerWritePrompt,
} from './prompts';

@Injectable()
export class ProgrammerAgent {
  readonly id = 'programmer';

  constructor(
    @Inject(LLM_PROVIDER) private readonly llm: LlmProvider,
    private readonly events: StudioEvents,
  ) {}

  async write(design: GameDesign): Promise<string> {
    this.events.status(this.id, 'working', `Programando "${design.title}" ⌨️`);
    return this.ask(programmerWritePrompt(design), 'Primera versión lista');
  }

  async fix(design: GameDesign, html: string, bugs: string[]): Promise<string> {
    this.events.status(this.id, 'working', `Corrigiendo ${bugs.length} bug(s) 🔧`);
    return this.ask(programmerFixPrompt(design, html, bugs), 'Correcciones hechas');
  }

  private async ask(prompt: string, doneText: string): Promise<string> {
    const res = await this.llm.generate({
      agent: this.id,
      tier: 'strong', // escribir código es lo más difícil -> modelo fuerte
      system: PROGRAMMER_SYSTEM,
      prompt,
      temperature: 0.4,
    });
    this.events.usage(this.id, res.inputTokens, res.outputTokens);
    const html = extractHtml(res.text);
    this.events.status(this.id, 'done', `${doneText} (${html.length} caracteres)`);
    return html;
  }
}

function extractHtml(text: string): string {
  const block = text.match(/```html\s*([\s\S]*?)```/i) ?? text.match(/```\s*([\s\S]*?)```/);
  const html = (block ? block[1] : text).trim();
  if (!/<canvas/i.test(html)) {
    throw new Error('El programador no devolvió un HTML con <canvas>:\n' + text.slice(0, 400));
  }
  return html;
}
