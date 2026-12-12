import { GoogleGenAI } from '@google/genai';
import Bottleneck from 'bottleneck';
import { StudioEvents } from '../events/studio-events';
import { LlmProvider, LlmRequest, LlmResponse } from './llm-provider';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export class GeminiProvider implements LlmProvider {
  readonly name = 'gemini';
  private readonly ai: GoogleGenAI;
  private readonly models: Record<'strong' | 'light', string>;

  /**
   * Cola central: todos los agentes piden turno aquí.
   * maxConcurrent 1 + minTime evita pasarse de las solicitudes por minuto del plan gratis.
   */
  private readonly queue: Bottleneck;

  constructor(private readonly events: StudioEvents) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error('Falta GEMINI_API_KEY en el .env (o usa LLM_PROVIDER=mock para probar sin key).');
    }
    this.ai = new GoogleGenAI({ apiKey });
    this.models = {
      strong: process.env.GEMINI_MODEL_STRONG ?? 'gemini-3.5-flash-lite',
      light: process.env.GEMINI_MODEL_LIGHT ?? 'gemini-3.5-flash-lite',
    };
    this.queue = new Bottleneck({
      maxConcurrent: 1,
      minTime: Number(process.env.LLM_MIN_INTERVAL_MS ?? 6500),
    });
  }

  generate(req: LlmRequest): Promise<LlmResponse> {
    if (this.queue.counts().QUEUED > 0 || this.queue.counts().RUNNING > 0) {
      this.events.status(req.agent, 'waiting', 'Esperando turno ⏳');
    }
    return this.queue.schedule(() => this.callWithRetry(req));
  }

  private async callWithRetry(req: LlmRequest, maxAttempts = 5): Promise<LlmResponse> {
    let wait = 4000;
    for (let attempt = 1; ; attempt++) {
      try {
        const res = await this.ai.models.generateContent({
          model: this.models[req.tier],
          contents: req.prompt,
          config: {
            systemInstruction: req.system,
            temperature: req.temperature ?? 0.7,
            ...(req.json ? { responseMimeType: 'application/json' } : {}),
          },
        });
        return {
          text: res.text ?? '',
          inputTokens: res.usageMetadata?.promptTokenCount ?? 0,
          outputTokens: res.usageMetadata?.candidatesTokenCount ?? 0,
        };
      } catch (err: any) {
        const status = err?.status ?? err?.code;
        const retryable = status === 429 || status === 500 || status === 503;
        if (!retryable || attempt >= maxAttempts) throw err;
        this.events.status(
          req.agent,
          'waiting',
          `Límite de Gemini (${status}). Reintento ${attempt}/${maxAttempts - 1} en ${wait / 1000}s ⏳`,
        );
        await sleep(wait);
        wait *= 2; // espera exponencial: 4s, 8s, 16s, 32s
      }
    }
  }
}
