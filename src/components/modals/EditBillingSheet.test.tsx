import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { test, expect, vi } from 'vitest';
import { EditBillingSheet } from './EditBillingSheet';
test('edits payment without changing amount and offers no card method', async () => {
  const save = vi.fn().mockResolvedValue(undefined);
  render(
    <EditBillingSheet
      title="Edit bill"
      currentAmount={100}
      currentPayment="cash"
      onSave={save}
      onClose={() => undefined}
    />,
  );
  expect(screen.queryByRole('button', { name: 'Card' })).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Online' }));
  await userEvent.click(screen.getByRole('button', { name: /Save/ }));
  expect(save).toHaveBeenCalledWith({ bill: 100, payment: 'online' });
});
test('pay later corrections expose amount but keep settlement separate', () => {
  render(
    <EditBillingSheet
      title="Edit bill"
      pending
      currentAmount={100}
      currentPayment="cash"
      onSave={vi.fn()}
      onClose={() => undefined}
    />,
  );
  expect(screen.queryByRole('button', { name: 'Cash' })).not.toBeInTheDocument();
  expect(screen.getByText(/This bill stays unpaid/)).toBeInTheDocument();
});
