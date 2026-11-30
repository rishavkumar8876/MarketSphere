import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import HomePage from '../src/app/page';
import { Providers } from '../src/components/Providers';

describe('HomePage', () => {
  it('renders MarketSphere Amazon/Flipkart-style storefront hero and category cards', () => {
    render(
      <Providers>
        <HomePage />
      </Providers>
    );
    expect(screen.getByText('Upgrade Your Tech Workspace')).toBeDefined();
    expect(screen.getByText('Featured Marketplace Deals')).toBeDefined();
    expect(screen.getByRole('heading', { name: 'Electronics' })).toBeDefined();
  });
});
