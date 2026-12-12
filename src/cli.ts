import 'reflect-metadata';
import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { StudioService } from './studio/studio.service';
import { ConsoleOfficeListener } from './events/console-office.listener';
import { pathToFileURL } from 'url';

async function main() {
  const idea = process.argv.slice(2).join(' ').trim() || 'un cóndor que esquiva nubes sobre las montañas de Boyacá';

  // Fase 1: sin servidor HTTP, solo el contexto de Nest (inyección de dependencias + eventos)
  const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error', 'warn'] });
  console.log(`\n🏢 Pixel Studio abre sus puertas (proveedor: ${process.env.LLM_PROVIDER ?? 'gemini'})\n`);

  try {
    const result = await app.get(StudioService).createGame(idea);
    app.get(ConsoleOfficeListener).printUsage();
    console.log(`\n🕹️  Juego: ${pathToFileURL(result.gamePath).href}`);
    console.log(`📁 Carpeta: ${result.folder}\n`);
  } catch (err: any) {
    console.error('\n❌ La oficina se estrelló:', err?.message ?? err);
    process.exitCode = 1;
  } finally {
    await app.close();
  }
}

main();
