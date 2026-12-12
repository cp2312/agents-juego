import { Module } from '@nestjs/common';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { LlmModule } from './llm/llm.module';
import { DesignerAgent } from './agents/designer.agent';
import { ProgrammerAgent } from './agents/programmer.agent';
import { TesterAgent } from './agents/tester.agent';
import { GameRunnerService } from './runner/game-runner.service';
import { StudioService } from './studio/studio.service';
import { ConsoleOfficeListener } from './events/console-office.listener';

@Module({
  imports: [EventEmitterModule.forRoot(), LlmModule],
  providers: [
    DesignerAgent,
    ProgrammerAgent,
    TesterAgent,
    GameRunnerService,
    StudioService,
    ConsoleOfficeListener,
  ],
})
export class AppModule {}
