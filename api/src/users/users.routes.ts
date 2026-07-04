import type { FastifyInstance } from 'fastify';
import * as usersRepository from './users.repository';

export async function agentRoutes(app: FastifyInstance) {
  app.get('/agents', async () => {
    return usersRepository.listAgents();
  });
}
