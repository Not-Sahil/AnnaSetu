import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { ImpactCalculator } from '@/components/charts/ImpactCalculator';
import { UrgencyBadge } from '@/components/common/UrgencyBadge';
import { FoodSafetyChecklist } from '@/components/food/FoodComponents';
import { getDefaultChecklist } from '@/utils/urgency';
import { AuthProvider } from '@/contexts/AuthContext';
import { LoginPage } from '@/pages/auth/LoginPage';

describe('UI Components', () => {
  it('updates ImpactCalculator dynamically when slider changes', () => {
    render(<ImpactCalculator />);
    const slider = screen.getByLabelText(/surplus food rescued/i);
    expect(screen.getAllByText('40 kg').length).toBeGreaterThan(0);

    fireEvent.change(slider, { target: { value: '100' } });
    expect(screen.getAllByText('100 kg').length).toBeGreaterThan(0);
    expect(screen.getAllByText('250').length).toBeGreaterThan(0);
    expect(screen.getByText('250 kg')).toBeInTheDocument();
    expect(screen.getByText(/Methodology Disclaimer/i)).toBeInTheDocument();
  });

  it('renders UrgencyBadge and FoodSafetyChecklist disclaimer', () => {
    const soon = new Date(Date.now() + 30 * 60000).toISOString();
    render(
      <div>
        <UrgencyBadge safeConsumeBy={soon} />
        <FoodSafetyChecklist value={getDefaultChecklist(true)} readOnly />
      </div>
    );
    expect(screen.getByText(/Urgent \(<1h\)/i)).toBeInTheDocument();
    expect(
      screen.getByText(/constitute independent food safety or FSSAI certification/i)
    ).toBeInTheDocument();
  });

  it('renders LoginPage with demo buttons', () => {
    render(
      <MemoryRouter>
        <AuthProvider>
          <LoginPage />
        </AuthProvider>
      </MemoryRouter>
    );
    expect(screen.getByText(/Login as Demo Donor/i)).toBeInTheDocument();
    expect(screen.getByText(/Login as Demo Collector/i)).toBeInTheDocument();
  });
});
