import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, beforeEach } from 'vitest';
import { SubscriptionProvider, useSubscription } from '@/context/SubscriptionContext';

function FeatureProbe() {
  const { canUseFeature } = useSubscription();

  return (
    <div>
      <span data-testid="inventory">{String(canUseFeature('inventory'))}</span>
      <span data-testid="cloud">{String(canUseFeature('cloud_sync'))}</span>
    </div>
  );
}

describe('SubscriptionProvider', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('keeps inventory available in free mode while cloud sync stays gated', () => {
    render(
      <SubscriptionProvider>
        <FeatureProbe />
      </SubscriptionProvider>,
    );

    expect(screen.getByTestId('inventory').textContent).toBe('true');
    expect(screen.getByTestId('cloud').textContent).toBe('false');
  });
});
