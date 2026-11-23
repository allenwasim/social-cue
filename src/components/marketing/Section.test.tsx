import { render, screen } from '@testing-library/react';
import { Section, SectionHeading } from './Section';

function renderSection(print: boolean | 'fade-top' = false) {
  return render(
    <Section id="play" print={print}>
      <SectionHeading sectionId="play">
        Pick your <em>game!</em>
      </SectionHeading>
    </Section>,
  );
}

test('a section is named by its heading', () => {
  renderSection();
  expect(screen.getByRole('region', { name: 'Pick your game!' })).toHaveAttribute('id', 'play');
});

test('only a printed section carries the symbol print', () => {
  const plain = renderSection();
  expect(plain.container.querySelector('pattern')).toBeNull();
  plain.unmount();

  const printed = renderSection(true);
  expect(printed.container.querySelector('pattern')).not.toBeNull();
});
