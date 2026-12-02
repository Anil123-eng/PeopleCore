import { render, screen } from '@testing-library/react';
import { LoadingSpinner } from './LoadingSpinner';
import { StatCard } from './StatCard';

describe('LoadingSpinner', () => {
  it('renders with default size', () => {
    render(<LoadingSpinner />);
    const spinner = screen.getByRole('status');
    expect(spinner).toBeInTheDocument();
  });

  it('renders with small size', () => {
    render(<LoadingSpinner size="sm" />);
    const spinner = screen.getByRole('status');
    expect(spinner).toHaveClass('w-4');
    expect(spinner).toHaveClass('h-4');
  });

  it('renders with large size', () => {
    render(<LoadingSpinner size="lg" />);
    const spinner = screen.getByRole('status');
    expect(spinner).toHaveClass('w-12');
    expect(spinner).toHaveClass('h-12');
  });

  it('applies custom className', () => {
    render(<LoadingSpinner className="custom-class" />);
    const container = screen.getByTestId('loading-spinner-container');
    expect(container).toHaveClass('custom-class');
  });
});

describe('StatCard', () => {
  const MockIcon = () => <svg data-testid="icon" className="w-6 h-6" />;

  it('renders title and value', () => {
    render(
      <StatCard
        title="Test Stat"
        value={42}
        icon={MockIcon}
        color="text-blue-600"
        bgColor="bg-blue-50"
      />
    );
    expect(screen.getByText('Test Stat')).toBeInTheDocument();
    expect(screen.getByText('42')).toBeInTheDocument();
  });

  it('formats large numbers with commas', () => {
    render(
      <StatCard
        title="Large Number"
        value={1234567}
        icon={MockIcon}
        color="text-green-600"
        bgColor="bg-green-50"
      />
    );
    expect(screen.getByText(new Intl.NumberFormat().format(1234567))).toBeInTheDocument();
  });

  it('applies correct color classes', () => {
    render(
      <StatCard
        title="Test"
        value={10}
        icon={MockIcon}
        color="text-red-600"
        bgColor="bg-red-50"
      />
    );
    const card = screen.getByText('Test').closest('.card');
    expect(card).toHaveClass('bg-red-50');
    expect(card).toHaveClass('border-red-600');
  });
});