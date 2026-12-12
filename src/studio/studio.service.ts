import { Injectable } from '@nestjs/common';
import { mkdir, writeFile, copyFile } from 'fs/promises';
import { join, resolve } from 'path';
import { StudioEvents } from '../events/studio-events';
import { DesignerAgent } from '../agents/designer.agent';
import { ProgrammerAgent } from '../agents/programmer.agent';
import { TesterAgent } from '../agents/tester.agent';
import { GameDesign } from '../agents/prompts';

export interface StudioResult {
  folder: string;
  gamePath: string;
  design: GameDesign;
  approved: boolean;
  rounds: number;
  pendingBugs: string[];
}

/**
 * La Jefa (productora): coordina el flujo
 * idea -> diseño -> código -> pruebas -> (correcciones) -> entrega.
 * Es lógica normal, no gasta tokens.
 */
@Injectable()
export class StudioService {
  readonly id = 'producer';
  private readonly maxRounds = Number(process.env.MAX_FIX_ROUNDS ?? 3);

  constructor(
    private readonly events: StudioEvents,
    private readonly designer: DesignerAgent,
    private readonly programmer: ProgrammerAgent,
    private readonly tester: TesterAgent,
  ) {}

  async createGame(idea: string, gameId = makeGameId(idea)): Promise<StudioResult> {
    const folder = resolve('games', gameId);
    await mkdir(folder, { recursive: true });

    this.events.status(this.id, 'working', `Nuevo encargo: "${idea}"`);
    this.events.message(this.id, 'designer', 'Valen, diséñame esto. Algo pequeño pero bien divertido.');

    // 1. Diseño
    const design = await this.designer.design(idea);
    await writeFile(join(folder, 'design.json'), JSON.stringify(design, null, 2));
    this.events.message('designer', 'programmer', `Don Jairo, ahí le va: ${design.pitch}`);

    // 2. Código + 3. Pruebas, con máximo N rondas de corrección
    let html = await this.programmer.write(design);
    let bugs: string[] = [];
    let round = 1;
    let versionPath = '';

    while (true) {
      versionPath = join(folder, `v${round}.html`);
      await writeFile(versionPath, html);
      this.events.message('programmer', 'tester', `Pipe, pruebe la versión ${round}.`);

      const report = await this.tester.playtest(versionPath, join(folder, `screenshot-v${round}.png`), round);
      bugs = report.bugs;
      if (bugs.length === 0) break;

      this.events.message('tester', 'programmer', bugs.join(' | '));
      if (round > this.maxRounds) {
        this.events.status(this.id, 'waiting', `Se acabaron las ${this.maxRounds} rondas de corrección. Entrego con pendientes.`);
        break;
      }
      round++;
      html = await this.programmer.fix(design, html, bugs);
    }

    // 4. Entrega
    const gamePath = join(folder, 'index.html');
    await copyFile(versionPath, gamePath);
    const approved = bugs.length === 0;
    const result: StudioResult = { folder, gamePath, design, approved, rounds: round, pendingBugs: bugs };
    await writeFile(join(folder, 'report.json'), JSON.stringify({ idea, ...result }, null, 2));

    this.events.status(
      this.id,
      approved ? 'done' : 'error',
      approved ? `"${design.title}" aprobado en ${round} ronda(s). ¡A jugar! 🕹️` : `"${design.title}" entregado con ${bugs.length} bug(s) pendiente(s).`,
    );
    return result;
  }
}

export function makeGameId(idea: string) {
  return `${slug(idea)}-${Date.now()}`;
}

function slug(text: string) {
  return (
    text
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 40) || 'juego'
  );
}
