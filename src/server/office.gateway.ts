import { OnEvent } from '@nestjs/event-emitter';
import { WebSocketGateway, WebSocketServer } from '@nestjs/websockets';
import { Server } from 'socket.io';

/** Reenvía a todos los navegadores conectados lo que pasa en la oficina. */
@WebSocketGateway({ cors: { origin: '*' } })
export class OfficeGateway {
  @WebSocketServer() server!: Server;

  @OnEvent('agent.status') status(e: unknown) { this.server.emit('agent.status', e); }
  @OnEvent('agent.message') message(e: unknown) { this.server.emit('agent.message', e); }
  @OnEvent('agent.usage') usage(e: unknown) { this.server.emit('agent.usage', e); }
  @OnEvent('job.update') job(e: unknown) { this.server.emit('job.update', e); }
}
