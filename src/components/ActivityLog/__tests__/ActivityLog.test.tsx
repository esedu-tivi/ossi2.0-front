import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { useMutation, useQuery } from '@apollo/client';
import { renderHook } from '@testing-library/react';

vi.mock('@apollo/client', async () => {
  const actual = await vi.importActual('@apollo/client');
  return { ...actual, useQuery: vi.fn(), useMutation: vi.fn() };
});

import ActivityLog from '../ActivityLog';
import { alreadyLogged, useLogView } from '@/hooks/useLogView';

const tessi = { id: '20', firstName: 'Tessi', lastName: 'Testaaja', scope: 'STUDENT' };
const olli = { id: '1', firstName: 'Olli', lastName: 'Opettaja', scope: 'TEACHER' };
const entries = [
  { id: '3', createdAt: '2026-12-04T10:00:00Z', action: 'PROJECT_ACCEPT', details: '{"acknowledged":1}', user: olli, subject: tessi, project: { id: '14', name: 'Canvas API' }, part: null },
  { id: '2', createdAt: '2026-12-04T09:00:00Z', action: 'THEME_VIEW', details: null, user: tessi, subject: tessi, project: null, part: { id: '4', name: 'Grafiikka' } },
  { id: '1', createdAt: '2026-12-04T08:00:00Z', action: 'PROJECT_VIEW', details: null, user: tessi, subject: tessi, project: { id: '9', name: null }, part: null },
];

const mockLog = (total = entries.length) =>
  vi.mocked(useQuery).mockReturnValue({ data: { activityLog: { success: true, message: null, total, page: 1, pageSize: 50, entries } }, loading: false } as never);

const renderLog = (props: Parameters<typeof ActivityLog>[0]) =>
  render(<MemoryRouter><ActivityLog {...props} /></MemoryRouter>);

/** The variables of the log's own query (the last call without pageSize 1). */
const lastListVariables = () => vi.mocked(useQuery).mock.calls.map(call => call[1]?.variables).filter(v => v?.pageSize === 50).at(-1);

describe('ActivityLog (#87)', () => {
  beforeEach(() => {
    vi.mocked(useQuery).mockReset();
  });

  it('lists the entries in Finnish, with links, who did it and a removed project', () => {
    mockLog();
    renderLog({ studentId: '20', viewer: 'teacher' });
    expect(screen.getByText(/^Projekti hyväksyttiin/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Canvas API' })).toHaveAttribute('href', '/teacherprojects/14');
    expect(screen.getByText(/tekijä: Olli Opettaja · kuitattu 1 osaaminen/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Grafiikka' })).toHaveAttribute('href', '/qualificationunitparts/4');
    expect(screen.getByText('Poistettu projekti')).toBeInTheDocument();
    // The summary of the student's activity.
    expect(screen.getByText('Viimeisin kirjautuminen')).toBeInTheDocument();
    expect(screen.getByText('Toimintoja 7 päivässä')).toBeInTheDocument();
    expect(lastListVariables()).toMatchObject({ studentId: '20', page: 1, action: undefined });
  });

  it('a student\'s links go to their own pages', () => {
    mockLog();
    renderLog({ studentId: '20', viewer: 'student' });
    expect(screen.getByRole('link', { name: 'Canvas API' })).toHaveAttribute('href', '/studentdashboard/projects/14');
  });

  it('filters by time and pages the entries', async () => {
    mockLog(120);
    renderLog({ studentId: '20', viewer: 'teacher' });
    expect(screen.getByText('120 merkintää · sivu 1/3')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /Vanhemmat/ }));
    expect(lastListVariables()).toMatchObject({ page: 2 });

    await userEvent.type(screen.getByLabelText('Alkaen'), '2026-12-01');
    expect(lastListVariables()).toMatchObject({ page: 1, from: new Date('2026-12-01T00:00:00').toISOString() });
    await userEvent.click(screen.getByRole('button', { name: /Tyhjennä/ }));
    expect(lastListVariables()).toMatchObject({ from: undefined });
  });

  it('the whole log shows whom each entry concerns, and no summary', () => {
    mockLog();
    renderLog({ viewer: 'teacher', users: [{ id: '20', name: 'Tessi Testaaja (opiskelija)' }] });
    expect(screen.getAllByText('Tessi Testaaja:').length).toBe(3);
    expect(screen.queryByText('Viimeisin kirjautuminen')).not.toBeInTheDocument();
    expect(screen.getByText('Käyttäjä')).toBeInTheDocument();
    expect(lastListVariables()).toMatchObject({ studentId: undefined });
  });

  it('shows a refusal of the service', () => {
    vi.mocked(useQuery).mockReturnValue({ data: { activityLog: { success: false, message: 'Vain pääkäyttäjä näkee koko toimintalokin.', total: null, entries: null } }, loading: false } as never);
    renderLog({ viewer: 'teacher' });
    expect(screen.getByRole('alert')).toHaveTextContent('Vain pääkäyttäjä näkee koko toimintalokin.');
  });
});

describe('useLogView (#87)', () => {
  it('logs a view once when it opens, and nothing without a target', () => {
    const logView = vi.fn().mockResolvedValue({});
    vi.mocked(useMutation).mockReturnValue([logView, {}] as never);
    const { rerender } = renderHook(({ open }) => useLogView(open ? { action: 'PROJECT_VIEW', projectId: 14 } : null), { initialProps: { open: false } });
    expect(logView).not.toHaveBeenCalled();
    rerender({ open: true });
    rerender({ open: true });
    expect(logView).toHaveBeenCalledTimes(1);
    expect(logView).toHaveBeenCalledWith({ variables: { action: 'PROJECT_VIEW', projectId: '14', partId: null, studentId: null } });
  });

  it('does not send the same view twice within a minute', () => {
    expect(alreadyLogged('THEME_VIEW:4', 1000)).toBe(false);
    expect(alreadyLogged('THEME_VIEW:4', 30000)).toBe(true);
    expect(alreadyLogged('THEME_VIEW:5', 30000)).toBe(false);
    expect(alreadyLogged('THEME_VIEW:4', 62000)).toBe(false);
  });
});
