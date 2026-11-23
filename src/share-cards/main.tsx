import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { SHARE_CARDS, type ShareCardName } from './ShareCards';
import '@/styles/global.css';

function isCardName(value: string | null): value is ShareCardName {
  return value !== null && Object.hasOwn(SHARE_CARDS, value);
}

// ?card=website renders that card alone, at the top-left, for capture;
// without it, every card is shown one under another for review.
const requested = new URLSearchParams(window.location.search).get('card');
const names = isCardName(requested) ? [requested] : (Object.keys(SHARE_CARDS) as ShareCardName[]);

const root = document.getElementById('root');
if (!root) throw new Error('Root element not found');

createRoot(root).render(
  <StrictMode>
    {names.map((name) => {
      const Card = SHARE_CARDS[name];
      return <Card key={name} />;
    })}
  </StrictMode>,
);
