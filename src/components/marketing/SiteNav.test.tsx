import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { SiteNav, type SiteLinkBase } from './SiteNav';

function renderNav(path = '/home', linkBase: SiteLinkBase = '') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <SiteNav linkBase={linkBase} />
    </MemoryRouter>,
  );
}

test('menu button reveals the section links and closes on selection', async () => {
  const user = userEvent.setup();
  const { container } = renderNav();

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

  await user.click(within(menu as HTMLElement).getByRole('link', { name: 'Visit' }));
  expect(container.querySelector('#site-menu')).toBeNull();
});

test('the phone menu lists every section, the games shelf and a call button', async () => {
  const user = userEvent.setup();
  const { container } = renderNav();
  await user.click(screen.getByRole('button', { name: 'Open menu' }));
  const menu = within(container.querySelector('#site-menu')!);
  for (const label of [
    'The lounge',
    'Play',
    'Live tables',
    'Private lounge',
    'Reviews',
    'Games',
    'Visit',
  ]) {
    expect(menu.getByRole('link', { name: label })).toBeInTheDocument();
  }
  expect(menu.getByRole('link', { name: 'Games' })).toHaveAttribute('href', '/shelf');
  expect(menu.getByRole('link', { name: /^Call / })).toHaveAttribute('href', 'tel:+918891212177');
});

test('the desktop pill leaves the live board to its own button', () => {
  renderNav();
  const pill = screen.getAllByRole('navigation', { name: 'Sections' })[0]!;
  expect(within(pill).queryByRole('link', { name: 'Live tables' })).toBeNull();
  expect(screen.getByRole('link', { name: 'Live tables' })).toHaveAttribute('href', '#live');
});

test('on other pages, section links lead back to the home page', () => {
  renderNav('/shelf', '/home');
  const pill = screen.getAllByRole('navigation', { name: 'Sections' })[0]!;
  expect(within(pill).getByRole('link', { name: 'The lounge' })).toHaveAttribute(
    'href',
    '/home#about',
  );
  expect(screen.getByRole('link', { name: 'Live tables' })).toHaveAttribute('href', '/home#live');
  expect(within(pill).getByRole('link', { name: 'Games' })).toHaveAttribute('aria-current', 'page');
});

test('an Events link appears only while the home page has events', () => {
  const { unmount } = renderNav();
  expect(screen.queryByRole('link', { name: 'Events' })).not.toBeInTheDocument();
  unmount();
  render(
    <MemoryRouter initialEntries={['/home']}>
      <SiteNav showEvents />
    </MemoryRouter>,
  );
  expect(screen.getByRole('link', { name: 'Events' })).toHaveAttribute('href', '#events');
});
