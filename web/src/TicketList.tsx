import { useEffect, useState } from 'react';
import { request } from './api';
import type { Agent, Ticket } from './types';

function formatDate(iso: string): string {
  return new Date(iso).toLocaleString();
}

const STATUSES: Ticket['status'][] = ['open', 'in_progress', 'resolved', 'closed'];

function ticketsPath(status: string, assigneeId: string): string {
  const params = new URLSearchParams();
  if (status) params.set('status', status);
  if (assigneeId) params.set('assigneeId', assigneeId);
  const query = params.toString();
  return query ? `/tickets?${query}` : '/tickets';
}

export function TicketList() {
  const [tickets, setTickets] = useState<Ticket[] | null>(null);
  const [agents, setAgents] = useState<Agent[]>([]);
  const [error, setError] = useState<string | null>(null);

  // '' means "no filter" for both controls.
  const [status, setStatus] = useState('');
  const [assigneeId, setAssigneeId] = useState('');

  useEffect(() => {
    request<Agent[]>('/agents')
      .then(setAgents)
      .catch((err: Error) => setError(err.message));
  }, []);

  useEffect(() => {
    setTickets(null);
    request<Ticket[]>(ticketsPath(status, assigneeId))
      .then(setTickets)
      .catch((err: Error) => setError(err.message));
  }, [status, assigneeId]);

  if (error) return <p className="error">{error}</p>;

  return (
    <>
      <div className="filters">
        <label>
          Status{' '}
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {s.replace('_', ' ')}
              </option>
            ))}
          </select>
        </label>
        <label>
          Assignee{' '}
          <select
            value={assigneeId}
            onChange={(e) => setAssigneeId(e.target.value)}
          >
            <option value="">All</option>
            <option value="unassigned">Unassigned</option>
            {agents.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        </label>
      </div>

      {!tickets ? (
        <p className="muted">Loading tickets…</p>
      ) : tickets.length === 0 ? (
        <p className="muted">No tickets match these filters.</p>
      ) : (
        <table className="ticket-table">
          <thead>
            <tr>
              <th>Subject</th>
              <th>Status</th>
              <th>SLA</th>
              <th>Priority</th>
              <th>Assignee</th>
              <th>Comments</th>
              <th>Created</th>
            </tr>
          </thead>
          <tbody>
            {tickets.map((ticket) => (
              <tr key={ticket.id}>
                <td>
                  <a href={`#/tickets/${ticket.id}`}>{ticket.subject}</a>
                </td>
                <td>
                  <span className={`badge status-${ticket.status}`}>
                    {ticket.status.replace('_', ' ')}
                  </span>
                </td>
                <td>
                  {ticket.slaStatus === null ? (
                    <span className="muted">—</span>
                  ) : (
                    <span className={`badge sla-${ticket.slaStatus}`}>
                      {ticket.slaStatus === 'breached' ? 'Breached' : 'On track'}
                    </span>
                  )}
                </td>
                <td>{ticket.priority}</td>
                <td>{ticket.assigneeName ?? '—'}</td>
                <td>{ticket.commentCount}</td>
                <td>{formatDate(ticket.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
