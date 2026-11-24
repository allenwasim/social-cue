import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { BottomNav } from './BottomNav';
import { FLOOR_PATH } from '@/routes/paths';

const { role } = vi.hoisted(() => ({ role: { current: 'staff' } }));
vi.mock('@/auth/useAuthContext', () => ({
  useAuthContext: () => ({ status: { state: 'authed', user: { role: role.current } } }),
}));

function renderBar(path = FLOOR_PATH, onMore = vi.fn()) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <BottomNav onMore={onMore} moreOpen={false} />
    </MemoryRouter>,
  );
  const bar = screen.getByRole('navigation', { name: 'Main' });
  const links = within(bar)
    .getAllByRole('link')
    .map((l) => l.textContent);
  return { bar, links, onMore };
}

test.each([
  ['staff', ['Floor', 'Log', 'Stock', 'Expenses']],
  ['admin', ['Floor', 'Log', 'Stock', 'Accounts']],
  ['shareholder', ['Floor', 'Accounts', 'Analytics', 'Dashboard']],
])('%s get their everyday pages pinned, in order', (who, expected) => {
  role.current = who;
  expect(renderBar().links).toEqual(expected);
});

test('marks the open page', () => {
  role.current = 'staff';
  const { bar } = renderBar('/stock');
  expect(within(bar).getByRole('link', { name: 'Stock' })).toHaveAttribute('aria-current', 'page');
  expect(within(bar).getByRole('link', { name: 'Floor' })).not.toHaveAttribute('aria-current');
});

test('More opens the drawer for everything else', async () => {
  role.current = 'staff';
  const { bar, onMore } = renderBar('/guests');
  // Guests lives in the drawer, so no pinned page claims to be open.
  expect(within(bar).queryByRole('link', { current: 'page' })).not.toBeInTheDocument();
  await userEvent.click(within(bar).getByRole('button', { name: 'More pages' }));
  expect(onMore).toHaveBeenCalled();
});

test('the floor is marked as open on its own page', () => {
  role.current = 'staff';
  const { bar } = renderBar(FLOOR_PATH);
  expect(within(bar).getByRole('link', { name: 'Floor' })).toHaveAttribute('aria-current', 'page');
});
