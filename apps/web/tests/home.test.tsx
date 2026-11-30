import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import HomePage from '../src/app/page';

describe('HomePage', () => {
  it('renders MarketSphere marketplace hero and portal cards', () => {
    render(<HomePage />);
    expect(screen.getByText('MarketSphere Multi-Vendor Marketplace')).toBeDefined();
    expect(screen.getByRole('heading', { name: 'Seller Portal' })).toBeDefined();
    expect(screen.getByText('Warehouse Ops')).toBeDefined();
  });
});
