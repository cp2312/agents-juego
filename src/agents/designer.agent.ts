import { Inject, Injectable } from '@nestjs/common';
import { LLM_PROVIDER, LlmProvider } from '../llm/llm-provider';
import { StudioEvents } from '../events/studio-events';
import { DESIGNER_SYSTEM, designerPrompt, GameDesign } from './prompts';

@Injectable()
export class DesignerAgent {
  readonly id = 'designer';

  constructor(
    @Inject(LLM_PROVIDER) private readonly llm: LlmProvider,
    private readonly events: StudioEvents,
  ) {}

  async design(idea: string): Promise<GameDesign> {
    this.events.status(this.id, 'working', 'Dibujando ideas en la libreta ✏️');
    const res = await this.llm.generate({
      agent: this.id,
      tier: 'light', // tarea sencilla -> modelo liviano con más cupo
      system: DESIGNER_SYSTEM,
      prompt: designerPrompt(idea),
      json: true,
      temperature: 0.9,
    });
    this.events.usage(this.id, res.inputTokens, res.outputTokens);

    const design = parseJson<GameDesign>(res.text);
    design.canvas ??= { width: 800, height: 450 };
    this.events.status(this.id, 'done', `Diseño listo: "${design.title}"`);
    return design;
  }
}

/** Gemini a veces envuelve el JSON en ```json ...```; esto lo limpia. */
function parseJson<T>(text: string): T {
  const cleaned = text.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '').trim();
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    const match = cleaned.match(/\{[\s\S]*\}/);
    if (match) return JSON.parse(match[0]) as T;
    throw new Error('El diseñador no devolvió un JSON válido:\n' + text.slice(0, 500));
  }
}
