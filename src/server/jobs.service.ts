import { Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { readdir, readFile } from 'fs/promises';
import { join, resolve } from 'path';
import { jobContext } from '../events/studio-events';
import { makeGameId, StudioService } from '../studio/studio.service';

export type JobStatus = 'queued' | 'running' | 'done' | 'error';
export interface Job { id: string; idea: string; status: JobStatus; error?: string; createdAt: number }

/**
 * Cola de encargos: se procesa UNO a la vez para no pasarse del cupo de Gemini.
 * El id del encargo es también el nombre de su carpeta en games/.
 */
@Injectable()
export class JobsService {
  private readonly jobs = new Map<string, Job>();
  private readonly queue: string[] = [];
  private running = false;

  constructor(
    private readonly studio: StudioService,
    private readonly bus: EventEmitter2,
  ) {}

  enqueue(idea: string): Job {
    const job: Job = { id: makeGameId(idea), idea, status: 'queued', createdAt: Date.now() };
    this.jobs.set(job.id, job);
    this.queue.push(job.id);
    this.publish(job);
    void this.drain();
    return job;
  }

  getJob(id: string) {
    return this.jobs.get(id);
  }

  /** Posición en la cola (0 = el próximo). */
  position(id: string) {
    return this.queue.indexOf(id);
  }

  private async drain() {
    if (this.running) return;
    this.running = true;
    while (this.queue.length) {
      const job = this.jobs.get(this.queue.shift()!)!;
      job.status = 'running';
      this.publish(job);
      try {
        await jobContext.run({ jobId: job.id }, () => this.studio.createGame(job.idea, job.id));
        job.status = 'done';
      } catch (err: any) {
        job.status = 'error';
        job.error = err?.message ?? String(err);
      }
      this.publish(job);
    }
    this.running = false;
  }

  private publish(job: Job) {
    this.bus.emit('job.update', { jobId: job.id, status: job.status, idea: job.idea, error: job.error, at: Date.now() });
  }

  /** Juegos terminados en disco (sobreviven a reinicios) + encargos en memoria. */
  async list() {
    const done: any[] = [];
    try {
      for (const id of await readdir(resolve('games'))) {
        const report = await this.readJson(join('games', id, 'report.json'));
        if (report) done.push({ id, idea: report.idea, title: report.design?.title, approved: report.approved, url: `/play/${id}/index.html` });
      }
    } catch { /* aún no hay carpeta games */ }
    const pending = [...this.jobs.values()].filter((j) => j.status !== 'done');
    return { games: done, jobs: pending };
  }

  async detail(id: string) {
    const job = this.jobs.get(id);
    const folder = join('games', id);
    const design = await this.readJson(join(folder, 'design.json'));
    const report = await this.readJson(join(folder, 'report.json'));
    if (!job && !design && !report) return null;
    return {
      id,
      status: job?.status ?? 'done',
      position: this.position(id),
      error: job?.error,
      design,
      report,
      url: report ? `/play/${id}/index.html` : undefined,
    };
  }

  private async readJson(path: string) {
    try {
      return JSON.parse(await readFile(resolve(path), 'utf8'));
    } catch {
      return null;
    }
  }
}
