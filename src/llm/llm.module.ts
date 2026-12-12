import { Global, Module } from '@nestjs/common';
import { StudioEvents } from '../events/studio-events';
import { GeminiProvider } from './gemini.provider';
import { LLM_PROVIDER } from './llm-provider';
import { MockProvider } from './mock.provider';

@Global()
@Module({
  providers: [
    StudioEvents,
    {
      provide: LLM_PROVIDER,
      inject: [StudioEvents],
      useFactory: (events: StudioEvents) =>
        (process.env.LLM_PROVIDER ?? 'gemini') === 'mock' ? new MockProvider() : new GeminiProvider(events),
    },
  ],
  exports: [LLM_PROVIDER, StudioEvents],
})
export class LlmModule {}
