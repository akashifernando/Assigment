import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { buildServer } from '../src/server';
import { pool } from '../src/db';
import { ensureTestDatabase, resetDatabase } from './helpers';

const app = buildServer({ logger: false });

beforeAll(async () => {
  await ensureTestDatabase();
  await app.ready();
});

beforeEach(async () => {
  await resetDatabase();
});

afterAll(async () => {
  await app.close();
  await pool.end();
});

describe('GET /tickets', () => {
  it('returns all tickets with assignee name and comment count', async () => {
    const res = await app.inject({ method: 'GET', url: '/tickets' });

    expect(res.statusCode).toBe(200);
    const tickets = res.json();
    expect(tickets).toHaveLength(3);

    const printer = tickets.find((t: any) => t.subject === 'Printer on fire');
    expect(printer).toMatchObject({
      status: 'open',
      priority: 'urgent',
      assigneeName: 'Ada Fixture',
      commentCount: 2,
      slaHours: 4,
    });
    expect(printer.createdAt).toBeTypeOf('string');

    const unassigned = tickets.find((t: any) => t.subject === 'Unassigned question');
    expect(unassigned.assigneeId).toBeNull();
    expect(unassigned.assigneeName).toBeNull();
    expect(unassigned.commentCount).toBe(0);
  });

  it('reports SLA status per ticket', async () => {
    const res = await app.inject({ method: 'GET', url: '/tickets' });
    const tickets = res.json();

    // 'Slow reports page' is 2 days old with a 24h SLA and unresolved.
    const breached = tickets.find((t: any) => t.subject === 'Slow reports page');
    expect(breached.slaStatus).toBe('breached');

    // 'Printer on fire' is 2h old with a 4h SLA.
    const onTrack = tickets.find((t: any) => t.subject === 'Printer on fire');
    expect(onTrack.slaStatus).toBe('on_track');
  });

  it('filters by status', async () => {
    const res = await app.inject({ method: 'GET', url: '/tickets?status=open' });

    expect(res.statusCode).toBe(200);
    const tickets = res.json();
    expect(tickets).toHaveLength(2);
    expect(tickets.every((t: any) => t.status === 'open')).toBe(true);
  });

  it('filters by assignee', async () => {
    const res = await app.inject({ method: 'GET', url: '/tickets?assigneeId=1' });

    expect(res.statusCode).toBe(200);
    const tickets = res.json();
    expect(tickets).toHaveLength(1);
    expect(tickets[0].subject).toBe('Printer on fire');
  });

  it('filters to unassigned tickets', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/tickets?assigneeId=unassigned',
    });

    expect(res.statusCode).toBe(200);
    const tickets = res.json();
    expect(tickets).toHaveLength(1);
    expect(tickets[0].subject).toBe('Unassigned question');
    expect(tickets[0].assigneeId).toBeNull();
  });

  it('combines status and assignee filters', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/tickets?status=in_progress&assigneeId=1',
    });

    expect(res.statusCode).toBe(200);
    // Ticket 1 is open (not in_progress), so the combination excludes it.
    expect(res.json()).toHaveLength(0);
  });

  it('rejects an invalid status filter', async () => {
    const res = await app.inject({ method: 'GET', url: '/tickets?status=archived' });

    expect(res.statusCode).toBe(400);
  });
});

describe('GET /agents', () => {
  it('lists agents ordered by name', async () => {
    const res = await app.inject({ method: 'GET', url: '/agents' });

    expect(res.statusCode).toBe(200);
    const agents = res.json();
    expect(agents).toEqual([
      { id: 1, name: 'Ada Fixture' },
      { id: 2, name: 'Grace Fixture' },
    ]);
  });
});

describe('GET /tickets/:id', () => {
  it('returns the ticket with its comments', async () => {
    const res = await app.inject({ method: 'GET', url: '/tickets/1' });

    expect(res.statusCode).toBe(200);
    const ticket = res.json();
    expect(ticket.subject).toBe('Printer on fire');
    expect(ticket.comments).toHaveLength(2);
    expect(ticket.comments[0]).toMatchObject({
      ticketId: 1,
      authorName: 'Grace Fixture',
      body: 'Extinguisher deployed, assessing damage.',
    });
  });

  it('returns 404 for an unknown ticket', async () => {
    const res = await app.inject({ method: 'GET', url: '/tickets/999' });

    expect(res.statusCode).toBe(404);
    expect(res.json()).toEqual({ error: 'Ticket 999 not found' });
  });
});

describe('POST /tickets', () => {
  it('creates a ticket with defaults applied', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/tickets',
      payload: {
        subject: 'Keyboard missing keys',
        description: 'The E and R keys have vanished.',
      },
    });

    expect(res.statusCode).toBe(201);
    const ticket = res.json();
    expect(ticket).toMatchObject({
      subject: 'Keyboard missing keys',
      status: 'open',
      priority: 'medium',
      assigneeId: null,
      assigneeName: null,
      slaHours: 8,
      commentCount: 0,
      resolvedAt: null,
    });
  });

  it('rejects an invalid payload', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/tickets',
      payload: { subject: '' },
    });

    expect(res.statusCode).toBe(400);
    expect(res.json().error).toBe('Validation failed');
  });
});

describe('PATCH /tickets/:id/status', () => {
  it('updates the status and returns the ticket', async () => {
    const res = await app.inject({
      method: 'PATCH',
      url: '/tickets/1/status',
      payload: { status: 'in_progress' },
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().status).toBe('in_progress');
  });

  it('rejects an unknown status value', async () => {
    const res = await app.inject({
      method: 'PATCH',
      url: '/tickets/1/status',
      payload: { status: 'archived' },
    });

    expect(res.statusCode).toBe(400);
  });
});
