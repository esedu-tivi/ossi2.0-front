import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useApolloClient, useMutation, useQuery } from '@apollo/client';
import { AlertContext } from '@/context/alert-context';

vi.mock('@apollo/client', async () => {
  const actual = await vi.importActual('@apollo/client');
  return { ...actual, useQuery: vi.fn(), useMutation: vi.fn(), useApolloClient: vi.fn() };
});

import QuizDialog from '../QuizDialog';
import { GET_QUIZ } from '@/graphql/Quiz';

const quiz = {
  passPercent: 80,
  questions: [
    { id: '1', text: 'Missä ilmoittaudutaan?', multiple: false, options: [{ id: '11', text: 'Nimenhuuto' }, { id: '12', text: 'Yleinen' }] },
    { id: '2', text: 'Työkalut?', multiple: true, options: [{ id: '21', text: 'Teams' }, { id: '22', text: 'GitHub' }, { id: '23', text: 'Faksi' }] },
  ],
};
const submit = vi.fn();

const renderDialog = () => render(
  <AlertContext.Provider value={{ alerts: [], addAlert: vi.fn(), removeAlert: vi.fn() }}>
    <QuizDialog open onClose={vi.fn()} project={{ id: 5, name: 'Orientaation pikatesti' }} />
  </AlertContext.Provider>,
);

describe('QuizDialog', () => {
  beforeEach(() => {
    submit.mockReset();
    vi.mocked(useQuery).mockImplementation(query => ({
      loading: false, data: query === GET_QUIZ ? { quiz } : { quizAttempts: { attempts: [] } },
    }) as never);
    vi.mocked(useMutation).mockReturnValue([submit, { loading: false }] as never);
    vi.mocked(useApolloClient).mockReturnValue({ refetchQueries: vi.fn() } as never);
  });

  it('asks to answer every question before sending', async () => {
    renderDialog();
    await userEvent.click(screen.getByLabelText('Nimenhuuto'));
    await userEvent.click(screen.getByRole('button', { name: 'Lähetä vastaukset' }));
    expect(screen.getByRole('alert')).toHaveTextContent('1 vastaamatta');
    expect(submit).not.toHaveBeenCalled();
  });

  it('sends the chosen options and shows which questions were wrong, then a retry', async () => {
    submit.mockResolvedValue({ data: { submitQuizAttempt: { success: true, attempt: {
      id: '1', score: 50, correctCount: 1, questionCount: 2, passed: false, createdAt: '2026-12-04T10:00:00Z',
      answers: [
        { questionId: '1', question: 'Missä ilmoittaudutaan?', chosen: ['Nimenhuuto'], correct: true },
        { questionId: '2', question: 'Työkalut?', chosen: ['Teams'], correct: false },
      ],
    } } } });
    renderDialog();
    expect(screen.getByText('Valitse kaikki oikeat')).toBeInTheDocument();
    await userEvent.click(screen.getByLabelText('Nimenhuuto'));
    await userEvent.click(screen.getByLabelText('Teams'));
    await userEvent.click(screen.getByRole('button', { name: 'Lähetä vastaukset' }));

    expect(submit.mock.calls[0][0].variables).toEqual({
      projectId: '5', answers: [{ questionId: '1', optionIds: ['11'] }, { questionId: '2', optionIds: ['21'] }],
    });
    expect(await screen.findByText(/Ei vielä hyväksytty · 50 %/)).toBeInTheDocument();
    expect(screen.getByLabelText('Väärin')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Yritä uudelleen' }));
    expect(screen.getByRole('button', { name: 'Lähetä vastaukset' })).toBeInTheDocument();
  });
});
