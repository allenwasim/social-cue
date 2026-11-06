import userEvent from '@testing-library/user-event';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { Sidebar } from './Sidebar';

const { role } = vi.hoisted(() => ({ role: { current: 'staff' } }));
vi.mock('@/auth/useAuthContext', () => ({
  useAuthContext: () => ({ status: { state: 'authed', user: { role: role.current } } }),
}));

function renderSidebar() {
  render(
    <MemoryRouter>
      <Sidebar open onClose={() => undefined} />
    </MemoryRouter>,
  );
}

test('staff get the expense form but not the ledger', () => {
  role.current = 'staff';
  renderSidebar();
  expect(screen.getByRole('link', { name: 'Expenses' })).toBeInTheDocument();
  expect(screen.queryByRole('link', { name: 'Accounts' })).not.toBeInTheDocument();
});

test('admins log expenses from Accounts, so the staff entry stays hidden', () => {
  role.current = 'admin';
  renderSidebar();
  expect(screen.getByRole('link', { name: 'Accounts' })).toBeInTheDocument();
  expect(screen.queryByRole('link', { name: 'Expenses' })).not.toBeInTheDocument();
});

test('shareholders see reports but cannot log expenses', () => {
  role.current = 'shareholder';
  renderSidebar();
  expect(screen.getByRole('link', { name: 'Accounts' })).toBeInTheDocument();
  expect(screen.queryByRole('link', { name: 'Expenses' })).not.toBeInTheDocument();
});

test('closed phone drawer is not in the keyboard or accessibility navigation', () => {
  render(
    <MemoryRouter>
      <Sidebar open={false} onClose={() => undefined} />
    </MemoryRouter>,
  );
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(screen.queryByRole('link', { name: 'Floor' })).not.toBeInTheDocument();
  expect(document.getElementById('app-navigation')).toHaveAttribute('inert');
});

test('drawer focuses Close, traps Tab, handles Escape and restores focus and scrolling', async () => {
  role.current = 'admin';
  const trigger = document.createElement('button');
  document.body.append(trigger);
  trigger.focus();
  const close = vi.fn();
  const { unmount } = render(
    <MemoryRouter>
      <Sidebar open onClose={close} />
    </MemoryRouter>,
  );
  expect(screen.getByRole('button', { name: 'Close navigation' })).toHaveFocus();
  expect(document.body.style.overflow).toBe('hidden');
  await userEvent.tab({ shift: true });
  expect(screen.getByRole('link', { name: 'Admin' })).toHaveFocus();
  await userEvent.tab();
  expect(screen.getByRole('button', { name: 'Close navigation' })).toHaveFocus();
  fireEvent.keyDown(document, { key: 'Escape' });
  expect(close).toHaveBeenCalledTimes(1);
  await userEvent.click(screen.getByRole('button', { name: 'Close navigation' }));
  expect(close).toHaveBeenCalledTimes(2);
  unmount();
  expect(document.body.style.overflow).not.toBe('hidden');
  expect(trigger).toHaveFocus();
  trigger.remove();
});

test('desktop navigation stays available without a modal or scroll lock', () => {
  render(
    <MemoryRouter>
      <Sidebar open={false} desktop onClose={() => undefined} />
    </MemoryRouter>,
  );
  expect(screen.getByRole('navigation', { name: 'All pages' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Floor' })).toBeInTheDocument();
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(document.body.style.overflow).not.toBe('hidden');
});

test('selecting a route closes the drawer', async () => {
  const close = vi.fn();
  render(
    <MemoryRouter>
      <Sidebar open onClose={close} />
    </MemoryRouter>,
  );
  await userEvent.click(screen.getByRole('link', { name: 'Stock' }));
  expect(close).toHaveBeenCalledTimes(1);
});
