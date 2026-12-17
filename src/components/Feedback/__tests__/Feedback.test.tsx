// Palaute: any user sends feedback; an admin makes a GitHub issue of it without the sender.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { useMutation, useQuery } from '@apollo/client';

vi.mock('@apollo/client', async () => {
  const actual = await vi.importActual('@apollo/client');
  return { ...actual, useMutation: vi.fn(), useQuery: vi.fn() };
});
const addAlert = vi.fn();
vi.mock('@/context/use-alerts', () => ({ useAlerts: () => ({ addAlert }) }));

import FeedbackDialog from '../FeedbackDialog';
import FeedbackPage from '../FeedbackPage';
import { issueDraft, newIssueUrl, type Feedback } from '../types';
import { CLOSE_FEEDBACK, CREATE_FEEDBACK_ISSUE, SEND_FEEDBACK } from '@/graphql/Feedback';

const bug: Feedback = {
  id: '4', kind: 'BUG', title: 'Tallennus ei toimi', description: 'Painoin Tallenna.\nMitään ei tapahtunut.',
  pagePath: '/teacherprojects/12', userAgent: 'Testiselain', status: 'NEW', issueNumber: null, issueUrl: null,
  handledAt: null, createdAt: '2026-12-17T09:00:00Z',
  sender: { id: '8', firstName: 'Olli', lastName: 'Opiskelija', scope: 'STUDENT' }, handledBy: null,
};
const handled: Feedback = {
  ...bug, id: '3', kind: 'IDEA', title: 'Tumma teema', status: 'ISSUE_CREATED', issueNumber: 77,
  issueUrl: 'https://github.com/esedu-tivi/ossi2.0-front/issues/77', handledAt: '2026-12-17T10:00:00Z',
  handledBy: { id: '1', firstName: 'Anna', lastName: 'Admin' },
};

const mutations = new Map<unknown, ReturnType<typeof vi.fn>>();
const mutation = (doc: unknown, result: unknown) => {
  const fn = vi.fn().mockResolvedValue({ data: result });
  mutations.set(doc, fn);
  return fn;
};

beforeEach(() => {
  mutations.clear();
  addAlert.mockReset();
  vi.mocked(useMutation).mockImplementation(doc => [mutations.get(doc) ?? vi.fn().mockResolvedValue({}), { loading: false }] as never);
});

describe('FeedbackDialog', () => {
  beforeEach(() => {
    vi.mocked(useQuery).mockReturnValue({ data: { myFeedback: { success: true, message: null, feedback: [handled] } } } as never);
  });

  it('sends the kind, title, text and the page; never asks who', async () => {
    const send = mutation(SEND_FEEDBACK, { sendFeedback: { success: true, message: null } });
    const onOpenChange = vi.fn();
    const user = userEvent.setup();
    render(<MemoryRouter initialEntries={['/teacherprojects/12?tab=2']}><FeedbackDialog open onOpenChange={onOpenChange} /></MemoryRouter>);

    expect(screen.getByText(/ilman nimeäsi/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Lähetä/ }));
    expect(screen.getByRole('alert')).toHaveTextContent('Kirjoita palautteelle otsikko.');
    expect(send).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: /Kehitysidea/ }));
    expect(screen.getByRole('button', { name: /Kehitysidea/ })).toHaveAttribute('aria-pressed', 'true');
    await user.type(screen.getByLabelText('Otsikko'), 'Tumma teema');
    await user.type(screen.getByLabelText('Kuvaus'), 'Silmät lepäävät.');
    await user.click(screen.getByRole('button', { name: /Lähetä/ }));

    expect(send).toHaveBeenCalledWith({ variables: { feedback: expect.objectContaining({ kind: 'IDEA', title: 'Tumma teema', description: 'Silmät lepäävät.', pagePath: '/teacherprojects/12?tab=2' }) } });
    expect(addAlert).toHaveBeenCalledWith('Kiitos palautteesta!', 'success');
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('shows the API\'s message when sending fails', async () => {
    mutation(SEND_FEEDBACK, { sendFeedback: { success: false, message: 'Olet lähettänyt paljon palautetta lyhyessä ajassa.' } });
    const user = userEvent.setup();
    render(<MemoryRouter><FeedbackDialog open onOpenChange={vi.fn()} /></MemoryRouter>);
    await user.type(screen.getByLabelText('Otsikko'), 'Abc');
    await user.type(screen.getByLabelText('Kuvaus'), 'x');
    await user.click(screen.getByRole('button', { name: /Lähetä/ }));
    expect(screen.getByRole('alert')).toHaveTextContent('Olet lähettänyt paljon');
  });

  it('lists the user\'s own feedback and its issue', async () => {
    const user = userEvent.setup();
    render(<MemoryRouter><FeedbackDialog open onOpenChange={vi.fn()} /></MemoryRouter>);
    await user.click(screen.getByRole('tab', { name: 'Lähettämäni (1)' }));
    expect(screen.getByText('Tumma teema')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Kehitystehtävä #77/ })).toHaveAttribute('href', handled.issueUrl);
  });
});

describe('FeedbackPage', () => {
  const setData = (githubConfigured: boolean) => vi.mocked(useQuery).mockReturnValue({
    loading: false,
    data: { feedback: { success: true, message: null, repo: 'esedu-tivi/ossi2.0-front', githubConfigured, feedback: [bug, handled] } },
  } as never);

  it('shows the new ones with the sender, and the handled ones with their issue', async () => {
    setData(true);
    const user = userEvent.setup();
    render(<FeedbackPage />);
    expect(screen.getByRole('tab', { name: 'Uudet (1)' })).toBeInTheDocument();
    expect(screen.getByText('Tallennus ei toimi')).toBeInTheDocument();
    expect(screen.getByText(/Olli Opiskelija \(opiskelija\)/)).toBeInTheDocument();
    expect(screen.queryByText('Tumma teema')).not.toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'Käsitellyt (1)' }));
    expect(screen.getByRole('link', { name: /Issue #77/ })).toHaveAttribute('href', handled.issueUrl);
    expect(screen.getByText(/Anna Admin/)).toBeInTheDocument();
  });

  it('makes an issue with the edited text, without the sender', async () => {
    setData(true);
    const create = mutation(CREATE_FEEDBACK_ISSUE, { createFeedbackIssue: { success: true, message: null } });
    const user = userEvent.setup();
    render(<FeedbackPage />);
    await user.click(screen.getByRole('button', { name: /Luo GitHub-issue/ }));
    const dialog = screen.getByRole('dialog');
    const body = within(dialog).getByLabelText('Teksti (Markdown)') as HTMLTextAreaElement;
    expect(body.value).toContain('Mitään ei tapahtunut.');
    expect(body.value).toContain('/teacherprojects/12');
    expect(body.value).not.toContain('Olli');

    await user.clear(within(dialog).getByLabelText('Otsikko'));
    await user.type(within(dialog).getByLabelText('Otsikko'), 'Projektin tallennus ei toimi');
    await user.click(within(dialog).getByRole('button', { name: 'Luo issue' }));
    expect(create).toHaveBeenCalledWith({ variables: { id: '4', title: 'Projektin tallennus ei toimi', body: body.value } });
    expect(addAlert).toHaveBeenCalledWith('Issue luotu GitHubiin.', 'success');
  });

  it('without a token, opens GitHub filled in and records the issue\'s address', async () => {
    setData(false);
    const close = mutation(CLOSE_FEEDBACK, { closeFeedback: { success: true, message: null } });
    const user = userEvent.setup();
    render(<FeedbackPage />);
    await user.click(screen.getByRole('button', { name: /Luo GitHub-issue/ }));
    const dialog = screen.getByRole('dialog');
    const link = within(dialog).getByRole('link', { name: /Avaa GitHubissa/ });
    const url = new URL(link.getAttribute('href')!);
    expect(url.pathname).toBe('/esedu-tivi/ossi2.0-front/issues/new');
    expect(url.searchParams.get('title')).toBe('Tallennus ei toimi');
    expect(url.searchParams.get('labels')).toBe('bug');
    expect(within(dialog).queryByRole('button', { name: 'Luo issue' })).not.toBeInTheDocument();

    await user.type(within(dialog).getByLabelText('Issuen osoite'), 'https://github.com/esedu-tivi/ossi2.0-front/issues/80');
    await user.click(within(dialog).getByRole('button', { name: 'Tallenna issuen osoite' }));
    expect(close).toHaveBeenCalledWith({ variables: { id: '4', issueUrl: 'https://github.com/esedu-tivi/ossi2.0-front/issues/80' } });
  });

  it('marks one handled without an issue', async () => {
    setData(true);
    const close = mutation(CLOSE_FEEDBACK, { closeFeedback: { success: true, message: null } });
    render(<FeedbackPage />);
    await userEvent.click(screen.getByRole('button', { name: /Merkitse käsitellyksi/ }));
    expect(close).toHaveBeenCalledWith({ variables: { id: '4' } });
  });
});

describe('issue text', () => {
  it('has the details but not the sender', () => {
    const text = issueDraft(bug);
    expect(text).toContain('**Tyyppi:** Bugi');
    expect(text).toContain('palaute #4');
    expect(text).not.toContain('Opiskelija');
  });

  it('a kind without a label gets none', () => {
    expect(new URL(newIssueUrl('a/b', 'OTHER', 't', 'b')).searchParams.has('labels')).toBe(false);
  });
});
