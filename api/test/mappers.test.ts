import { describe, expect, it } from 'vitest';
import { computeSlaStatus, type TicketRow } from '../src/mappers';

// created_at is fixed; we vary sla_hours, resolved_at and "now".
const CREATED = new Date('2026-07-01T00:00:00.000Z');

function row(overrides: Partial<TicketRow>): TicketRow {
  return {
    id: 1,
    subject: 's',
    description: 'd',
    status: 'open',
    priority: 'medium',
    assignee_id: null,
    sla_hours: 8,
    created_at: CREATED,
    updated_at: CREATED,
    resolved_at: null,
    ...overrides,
  };
}

describe('computeSlaStatus', () => {
  it('is on_track for an unresolved ticket still within its SLA', () => {
    const now = new Date('2026-07-01T04:00:00.000Z'); // 4h in, SLA 8h
    expect(computeSlaStatus(row({ sla_hours: 8 }), now)).toBe('on_track');
  });

  it('is breached for an unresolved ticket past its SLA', () => {
    const now = new Date('2026-07-01T09:00:00.000Z'); // 9h in, SLA 8h
    expect(computeSlaStatus(row({ sla_hours: 8 }), now)).toBe('breached');
  });

  it('is on_track when resolved before the deadline', () => {
    const resolved = new Date('2026-07-01T06:00:00.000Z'); // resolved at 6h, SLA 8h
    const now = new Date('2026-07-05T00:00:00.000Z'); // long after
    expect(
      computeSlaStatus(row({ sla_hours: 8, resolved_at: resolved }), now)
    ).toBe('on_track');
  });

  it('is breached when resolved after the deadline', () => {
    const resolved = new Date('2026-07-01T10:00:00.000Z'); // resolved at 10h, SLA 8h
    const now = new Date('2026-07-01T10:00:00.000Z');
    expect(
      computeSlaStatus(row({ sla_hours: 8, resolved_at: resolved }), now)
    ).toBe('breached');
  });

  it('is on_track exactly at the deadline (breach is strictly past it)', () => {
    const now = new Date('2026-07-01T08:00:00.000Z'); // exactly 8h, SLA 8h
    expect(computeSlaStatus(row({ sla_hours: 8 }), now)).toBe('on_track');
  });

  it('is null for a closed ticket with no recorded resolution time', () => {
    const now = new Date('2026-07-05T00:00:00.000Z'); // long past the deadline
    expect(
      computeSlaStatus(row({ status: 'closed', resolved_at: null }), now)
    ).toBeNull();
  });

  it('still judges a closed ticket that has a resolution time', () => {
    const resolved = new Date('2026-07-01T10:00:00.000Z'); // 10h, SLA 8h
    const now = new Date('2026-07-05T00:00:00.000Z');
    expect(
      computeSlaStatus(
        row({ status: 'closed', sla_hours: 8, resolved_at: resolved }),
        now
      )
    ).toBe('breached');
  });
});
