import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SiteNav } from './SiteNav';

test('menu button reveals the section links and closes on selection', async () => {
  const user = userEvent.setup();
  const { container } = render(<SiteNav />);

  expect(container.querySelector('#site-menu')).toBeNull();
  expect(screen.getByRole('button', { name: 'Open menu' })).toHaveAttribute(
    'aria-expanded',
    'false',
  );

  await user.click(screen.getByRole('button', { name: 'Open menu' }));
  const menu = container.querySelector('#site-menu');
  expect(menu).not.toBeNull();
  expect(screen.getByRole('button', { name: 'Close menu' })).toHaveAttribute(
    'aria-expanded',
    'true',
  );

  await user.click(within(menu as HTMLElement).getByRole('link', { name: 'Gallery' }));
  expect(container.querySelector('#site-menu')).toBeNull();
});

test('the phone menu lists every section including the live board', async () => {
  const user = userEvent.setup();
  const { container } = render(<SiteNav />);
  await user.click(screen.getByRole('button', { name: 'Open menu' }));
  const menu = within(container.querySelector('#site-menu')!);
  for (const label of [
    'The lounge',
    'What we offer',
    'Live availability',
    'Gallery',
    'Games',
    'Visit',
  ]) {
    expect(menu.getByRole('link', { name: label })).toBeInTheDocument();
  }
});
