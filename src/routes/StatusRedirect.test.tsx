import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import { StatusRedirect } from './StatusRedirect';

function Probe() {
  const location = useLocation();
  return <p>{`${location.pathname}${location.hash}`}</p>;
}

function renderAt(url: string) {
  return render(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route path="/status" element={<StatusRedirect />} />
        <Route path="/home" element={<Probe />} />
        <Route path="/shelf" element={<Probe />} />
      </Routes>
    </MemoryRouter>,
  );
}

test('/status lands on the live-floor section', () => {
  renderAt('/status');
  expect(screen.getByText('/home#live')).toBeInTheDocument();
});

test('/status?tab=games lands on the games shelf page', () => {
  renderAt('/status?tab=games');
  expect(screen.getByText('/shelf')).toBeInTheDocument();
});
