export interface TicketRow {
  id: number;
  subject: string;
  description: string;
  status: string;
  priority: string;
  assignee_id: number | null;
  sla_hours: number;
  created_at: Date;
  updated_at: Date;
  resolved_at: Date | null;
}

export interface CommentRow {
  id: number;
  ticket_id: number;
  author_id: number;
  author_name: string;
  body: string;
  created_at: Date;
}

export type SlaStatus = 'on_track' | 'breached';

export interface TicketDto {
  id: number;
  subject: string;
  description: string;
  status: string;
  priority: string;
  assigneeId: number | null;
  assigneeName: string | null;
  slaHours: number;
  slaStatus: SlaStatus | null;
  commentCount: number;
  createdAt: string;
  updatedAt: string;
  resolvedAt: string | null;
}

/**
 * A ticket breaches its SLA if it is not resolved within `sla_hours` of being
 * created. If it is already resolved we judge it by when it was resolved;
 * otherwise we judge it against the current time.
 *
 * A closed ticket with no recorded resolution time is a special case: we cannot
 * tell whether it met its SLA, so we return `null` (unknown) rather than
 * pretending it is still running and marking an old ticket as breached.
 */
export function computeSlaStatus(
  row: Pick<TicketRow, 'status' | 'created_at' | 'resolved_at' | 'sla_hours'>,
  now: Date = new Date()
): SlaStatus | null {
  if (row.status === 'closed' && row.resolved_at === null) {
    return null;
  }
  const deadline = row.created_at.getTime() + row.sla_hours * 60 * 60 * 1000;
  const comparedAt = row.resolved_at ?? now;
  return comparedAt.getTime() > deadline ? 'breached' : 'on_track';
}

export interface CommentDto {
  id: number;
  ticketId: number;
  authorId: number;
  authorName: string;
  body: string;
  createdAt: string;
}

export function toTicketDto(
  row: TicketRow,
  assigneeName: string | null,
  commentCount: number
): TicketDto {
  return {
    id: row.id,
    subject: row.subject,
    description: row.description,
    status: row.status,
    priority: row.priority,
    assigneeId: row.assignee_id,
    assigneeName,
    slaHours: row.sla_hours,
    slaStatus: computeSlaStatus(row),
    commentCount,
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
    resolvedAt: row.resolved_at ? row.resolved_at.toISOString() : null,
  };
}

export function toCommentDto(row: CommentRow): CommentDto {
  return {
    id: row.id,
    ticketId: row.ticket_id,
    authorId: row.author_id,
    authorName: row.author_name,
    body: row.body,
    createdAt: row.created_at.toISOString(),
  };
}
