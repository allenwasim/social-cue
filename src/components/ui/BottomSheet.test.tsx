import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BottomSheet } from './BottomSheet';

test('does not render when closed', () => {
  render(
    <BottomSheet open={false} onClose={vi.fn()} title="Hi">
      body
    </BottomSheet>,
  );
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

test('renders title and body when open', () => {
  render(
    <BottomSheet open onClose={vi.fn()} title="Start session">
      <p>Pick a guest</p>
    </BottomSheet>,
  );
  expect(screen.getByRole('dialog')).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Start session' })).toBeInTheDocument();
  expect(screen.getByText('Pick a guest')).toBeInTheDocument();
});

test('closes on Escape and on close-button click', async () => {
  const onClose = vi.fn();
  render(
    <BottomSheet open onClose={onClose} title="X">
      body
    </BottomSheet>,
  );

  await userEvent.keyboard('{Escape}');
  expect(onClose).toHaveBeenCalledTimes(1);

  await userEvent.click(screen.getByRole('button', { name: 'Close' }));
  expect(onClose).toHaveBeenCalledTimes(2);
});

test('only the top sheet handles Escape and keeps scrolling locked until all sheets close', async () => {
  const parentClose = vi.fn();
  const childClose = vi.fn();
  const parent = render(
    <BottomSheet open onClose={parentClose} title="Parent">
      Parent body
    </BottomSheet>,
  );
  const child = render(
    <BottomSheet open onClose={childClose} title="Child">
      Child body
    </BottomSheet>,
  );
  await userEvent.keyboard('{Escape}');
  expect(childClose).toHaveBeenCalledOnce();
  expect(parentClose).not.toHaveBeenCalled();
  child.unmount();
  expect(document.body.style.overflow).toBe('hidden');
  await userEvent.keyboard('{Escape}');
  expect(parentClose).toHaveBeenCalledOnce();
  parent.unmount();
  expect(document.body.style.overflow).toBe('');
});

test('keeps keyboard focus inside the sheet and restores the trigger', async () => {
  const trigger = document.createElement('button');
  document.body.append(trigger);
  trigger.focus();
  const sheet = render(
    <BottomSheet open onClose={vi.fn()} title="Form">
      <input aria-label="Name" />
    </BottomSheet>,
  );
  expect(screen.getByRole('button', { name: 'Close' })).toHaveFocus();
  await userEvent.tab({ shift: true });
  expect(screen.getByRole('textbox', { name: 'Name' })).toHaveFocus();
  await userEvent.tab();
  expect(screen.getByRole('button', { name: 'Close' })).toHaveFocus();
  sheet.unmount();
  expect(trigger).toHaveFocus();
  trigger.remove();
});

test('fits a phone sheet to the visible viewport when the keyboard opens', () => {
  const viewport = Object.assign(new EventTarget(), { offsetTop: 0, height: 700 });
  vi.stubGlobal('visualViewport', viewport);
  vi.stubGlobal('innerWidth', 390);
  try {
    const sheet = render(
      <BottomSheet open onClose={vi.fn()} title="Form">
        Body
      </BottomSheet>,
    );
    const dialog = screen.getByRole('dialog');
    expect(dialog.style.height).toBe('700px');
    viewport.height = 360;
    viewport.offsetTop = 20;
    viewport.dispatchEvent(new Event('resize'));
    expect(dialog.style.height).toBe('360px');
    expect(dialog.style.top).toBe('20px');
    sheet.unmount();
  } finally {
    vi.unstubAllGlobals();
  }
});
