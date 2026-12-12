import 'reflect-metadata';
import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function main() {
  const app = await NestFactory.create(AppModule, { logger: ['error', 'warn'] });
  app.enableCors();
  const port = Number(process.env.PORT ?? 3000);
  await app.listen(port);
  console.log(`\n🏢 Pixel Studio abierto (proveedor: ${process.env.LLM_PROVIDER ?? 'gemini'})`);
  console.log(`   Panel de prueba: http://localhost:${port}/app/`);
  console.log(`   API:             POST http://localhost:${port}/games  { "idea": "..." }\n`);
}

main();
