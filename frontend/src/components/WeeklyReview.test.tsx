import { fireEvent, render, screen } from '@testing-library/react';
import WeeklyReview from './WeeklyReview';
import api from '../services/api';

jest.mock('../services/api', () => ({
  get: jest.fn(), put: jest.fn(), post: jest.fn(() => Promise.resolve()),
}));
jest.mock('react-router-dom', () => ({ Link: 'a' }), { virtual: true });

const period = (start: string, end: string, amount: number, category = 'food') => ({
  start, end, total: amount, categories: { [category]: amount },
  transactions: [{ id: 1, category, amount, note: 'Lunch', created_at: start }],
});

test('inspect both weeks, retry an edit, save and remove focus', async () => {
  (api.post as jest.Mock).mockRejectedValue(new Error('analytics offline'));
  const week = '2026-01-05';
  const data = {
    current: period(week, '2026-01-11', 15),
    prior: period('2025-12-29', '2026-01-04', 10),
    changes: { food: 5 }, leader: 'food', eligible: true, delta: 5, percent: 50,
  };
  (api.get as jest.Mock).mockResolvedValueOnce({ data }).mockResolvedValueOnce({ data: {
    ...data, current: period(week, '2026-01-11', 15, 'shopping'),
    changes: { food: -10, shopping: 15 }, leader: 'shopping',
  } });
  (api.put as jest.Mock).mockRejectedValueOnce(new Error()).mockResolvedValue({});
  const refresh = jest.fn();
  render(<WeeklyReview refreshDashboard={refresh} />);
  fireEvent.click(await screen.findByText(/View Food/));
  expect(document.activeElement).toBe(screen.getByText(/Back to review/));
  fireEvent.click(screen.getByRole('button', { name: /29 Dec/ }));
  expect(screen.getByText(/29 Dec 2025 · Food/)).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: /5 Jan/ }));
  fireEvent.click(screen.getByText('Edit category'));
  expect(document.activeElement).toBe(screen.getByLabelText('New category'));
  fireEvent.change(screen.getByLabelText('New category'), { target: { value: 'shopping' } });
  fireEvent.click(screen.getByText('Save category'));
  await screen.findByRole('alert');
  expect(document.activeElement).toBe(screen.getByText('Save category'));
  expect(refresh).not.toHaveBeenCalled();
  expect(screen.getByText(/5 Jan 2026 · Food/)).toBeTruthy();
  fireEvent.click(screen.getByText('Save category'));
  await screen.findByText('Shopping transactions');
  expect(refresh).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByText(/Back to review/));
  expect(document.activeElement).toBe(screen.getByText(/View Shopping/));
  fireEvent.change(screen.getByLabelText('Focus for next week'), { target: { value: 'shopping' } });
  fireEvent.click(screen.getByText('Save focus and finish'));
  const reopen = await screen.findByText('Reopen review');
  expect(document.activeElement).toBe(reopen);
  fireEvent.click(reopen);
  expect(document.activeElement).toBe(screen.getByLabelText('Focus for next week'));
  fireEvent.change(screen.getByLabelText('Focus for next week'), { target: { value: '' } });
  fireEvent.click(screen.getByText('Finish without a focus'));
  await screen.findByText(/No focus selected/);
  expect(api.put).toHaveBeenLastCalledWith('/dashboard/weekly', { week, focus: null });
});
