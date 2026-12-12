import { BadRequestException, Body, Controller, Get, NotFoundException, Param, Post } from '@nestjs/common';
import { JobsService } from './jobs.service';

@Controller('games')
export class StudioController {
  constructor(private readonly jobs: JobsService) {}

  /** Encarga un juego. Responde de inmediato con el jobId; el progreso llega por Socket.IO. */
  @Post()
  create(@Body() body: { idea?: string }) {
    const idea = body?.idea?.trim();
    if (!idea) throw new BadRequestException('Falta "idea" en el body.');
    const job = this.jobs.enqueue(idea);
    return { jobId: job.id, status: job.status, position: this.jobs.position(job.id) };
  }

  @Get()
  list() {
    return this.jobs.list();
  }

  @Get(':id')
  async one(@Param('id') id: string) {
    const detail = await this.jobs.detail(id);
    if (!detail) throw new NotFoundException('No existe ese juego.');
    return detail;
  }
}
