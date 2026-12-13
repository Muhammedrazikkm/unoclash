import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import axe from 'axe-core';
import { ClashCard } from '@/components/cards/ClashCard';
import { HomePage } from '@/pages/HomePage';
import { HowToPlayPage } from '@/pages/HowToPlayPage';
import '@/i18n';

describe('UI Components & Accessibility (axe-core)', () => {
  it('renders ClashCard with accessible labels and zero axe violations', async () => {
    const { container } = render(
      <ClashCard
        card={{ id: 'red-5-1', type: 'number', color: 'red', value: 5, points: 5 }}
        playable={true}
      />
    );
    expect(screen.getByRole('button', { name: /Red 5, playable/i })).toBeInTheDocument();
    const results = await axe.run(container);
    expect(results.violations).toHaveLength(0);
  });

  it('renders HomePage cleanly with zero axe violations', async () => {
    const { container } = render(
      <MemoryRouter>
        <HomePage />
      </MemoryRouter>
    );
    expect(screen.getByRole('heading', { name: /UNO Clash/i })).toBeInTheDocument();
    const results = await axe.run(container);
    expect(results.violations).toHaveLength(0);
  });

  it('renders HowToPlayPage cleanly with zero axe violations', async () => {
    const { container } = render(
      <MemoryRouter>
        <HowToPlayPage />
      </MemoryRouter>
    );
    expect(screen.getByRole('heading', { name: /How to Play/i })).toBeInTheDocument();
    const results = await axe.run(container);
    expect(results.violations).toHaveLength(0);
  });
});
