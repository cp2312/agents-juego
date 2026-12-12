import { Injectable } from '@nestjs/common';
import { StudioEvents } from '../events/studio-events';
import { GameRunnerService, PlaytestReport } from '../runner/game-runner.service';

/**
 * Pipe no gasta tokens: juega el juego de verdad en un navegador
 * y reporta lo que ve. Así el cupo de Gemini queda para quien escribe código.
 */
@Injectable()
export class TesterAgent {
  readonly id = 'tester';

  constructor(
    private readonly runner: GameRunnerService,
    private readonly events: StudioEvents,
  ) {}

  async playtest(htmlPath: string, screenshotPath: string, round: number): Promise<PlaytestReport> {
    this.events.status(this.id, 'working', `Jugando la versión ${round} 🎮`);
    const report = await this.runner.playtest(htmlPath, screenshotPath);
    if (report.bugs.length === 0) {
      this.events.status(this.id, 'done', '¡No pude romperlo! Funciona 👌');
    } else {
      this.events.status(this.id, 'error', `Encontré ${report.bugs.length} problema(s)`);
    }
    return report;
  }
}
