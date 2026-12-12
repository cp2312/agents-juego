export const LLM_PROVIDER = Symbol('LLM_PROVIDER');

/** "strong" = modelo que razona mejor (programador); "light" = modelo barato y con más cupo. */
export type ModelTier = 'strong' | 'light';

export interface LlmRequest {
  agent: string;          // quién hace la llamada (para el contador de tokens)
  tier: ModelTier;
  system: string;         // prompt de rol
  prompt: string;         // la tarea concreta
  json?: boolean;         // pedir respuesta en JSON
  temperature?: number;
}

export interface LlmResponse {
  text: string;
  inputTokens: number;
  outputTokens: number;
}

/**
 * Capa intercambiable: hoy Gemini o mock; mañana Claude, Groq u Ollama
 * sin tocar a los agentes.
 */
export interface LlmProvider {
  readonly name: string;
  generate(req: LlmRequest): Promise<LlmResponse>;
}
