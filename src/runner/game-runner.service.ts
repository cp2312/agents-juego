import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { Browser, chromium } from 'playwright';
import { pathToFileURL } from 'url';

export interface PlaytestReport {
  bugs: string[];
  screenshotPath: string;
  consoleErrors: string[];
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Abre el juego en un Chromium sin ventana, lo "juega" y recoge evidencia. */
@Injectable()
export class GameRunnerService implements OnModuleDestroy {
  private browser?: Browser;

  private async getBrowser() {
    this.browser ??= await chromium.launch({
      headless: true,
      executablePath: process.env.CHROME_PATH || undefined,
    });
    return this.browser;
  }

  async playtest(htmlPath: string, screenshotPath: string): Promise<PlaytestReport> {
    const browser = await this.getBrowser();
    const page = await browser.newPage({ viewport: { width: 1000, height: 640 } });
    const consoleErrors: string[] = [];
    const bugs: string[] = [];

    page.on('pageerror', (err) => consoleErrors.push(`Error de JavaScript: ${err.message}`));
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(`console.error: ${msg.text()}`);
    });

    // El juego debe ser autocontenido: se bloquea todo lo que no sea el propio archivo.
    const external: string[] = [];
    await page.route('**/*', (route) => {
      const url = route.request().url();
      if (url.startsWith('file:') || url.startsWith('data:') || url.startsWith('blob:')) return route.continue();
      external.push(url);
      return route.abort();
    });

    try {
      await page.goto(pathToFileURL(htmlPath).href, { waitUntil: 'load', timeout: 15000 });
      await sleep(1500);

      const hasCanvas = await page.$('canvas#game');
      if (!hasCanvas) {
        bugs.push('No existe un <canvas id="game"> en la página.');
      } else {
        await page.click('canvas#game').catch(() => undefined); // darle foco
        const first = await this.canvasStats(page);
        if (first.distinctColors <= 1) {
          bugs.push('El canvas está en blanco o de un solo color después de cargar: no se está dibujando nada.');
        }

        await sleep(600);
        const second = await this.canvasStats(page);
        const animated = first.hash !== second.hash;

        // Simula a un jugador presionando teclas típicas durante ~2.5 s
        for (const key of ['Enter', ' ', 'ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft', 'w', 'a', 's', 'd', ' ']) {
          await page.keyboard.down(key);
          await sleep(220);
          await page.keyboard.up(key);
        }
        const afterInput = await this.canvasStats(page);
        if (!animated && afterInput.hash === second.hash) {
          bugs.push('La pantalla no cambia ni sola ni al presionar teclas: el ciclo del juego o los controles no funcionan.');
        }
      }

      await page.screenshot({ path: screenshotPath });
    } catch (err: any) {
      bugs.push(`La página no cargó correctamente: ${err.message}`);
    } finally {
      await page.close();
    }

    if (external.length) {
      bugs.push(`El juego intenta cargar recursos externos (no permitido): ${[...new Set(external)].slice(0, 3).join(', ')}`);
    }
    for (const e of [...new Set(consoleErrors)].slice(0, 5)) bugs.unshift(e);

    return { bugs, screenshotPath, consoleErrors };
  }

  /** Cuenta colores y saca una "huella" del canvas para saber si cambia en el tiempo. */
  private canvasStats(page: import('playwright').Page) {
    return page.evaluate(() => {
      const c = document.querySelector('canvas#game') as HTMLCanvasElement | null;
      const ctx = c?.getContext('2d');
      if (!c || !ctx) return { distinctColors: 0, hash: '' };
      const { data } = ctx.getImageData(0, 0, c.width, c.height);
      const colors = new Set<number>();
      let hash = 0;
      for (let i = 0; i < data.length; i += 4 * 97) {
        const v = (data[i] << 16) | (data[i + 1] << 8) | data[i + 2];
        colors.add(v);
        hash = (hash * 31 + v) | 0;
      }
      return { distinctColors: colors.size, hash: String(hash) };
    });
  }

  async onModuleDestroy() {
    await this.browser?.close();
  }
}
