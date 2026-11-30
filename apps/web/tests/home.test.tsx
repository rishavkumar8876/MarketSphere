import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import HomePage from '../src/app/page';

describe('HomePage', () => {
  it('renders MarketSphere brand and portal navigation', () => {
    render(<HomePage />);
    expect(screen.getByText('MarketSphere')).toBeDefined();
    expect(screen.getByText('Seller Portal')).toBeDefined();
  });
});
