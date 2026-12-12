import { Module } from '@nestjs/common';
import { ServeStaticModule } from '@nestjs/serve-static';
import { resolve } from 'path';
import { JobsService } from './server/jobs.service';
import { StudioController } from './server/studio.controller';
import { OfficeGateway } from './server/office.gateway';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { LlmModule } from './llm/llm.module';
import { DesignerAgent } from './agents/designer.agent';
import { ProgrammerAgent } from './agents/programmer.agent';
import { TesterAgent } from './agents/tester.agent';
import { GameRunnerService } from './runner/game-runner.service';
import { StudioService } from './studio/studio.service';
import { ConsoleOfficeListener } from './events/console-office.listener';

@Module({
  imports: [
    EventEmitterModule.forRoot(),
    LlmModule,
    // /app -> panel de prueba, /play -> los juegos generados
    ServeStaticModule.forRoot(
      { rootPath: resolve('public'), serveRoot: '/app' },
      { rootPath: resolve('games'), serveRoot: '/play' },
    ),
  ],
  controllers: [StudioController],
  providers: [
    DesignerAgent,
    ProgrammerAgent,
    TesterAgent,
    GameRunnerService,
    StudioService,
    ConsoleOfficeListener,
    JobsService,
    OfficeGateway,
  ],
})
export class AppModule {}
