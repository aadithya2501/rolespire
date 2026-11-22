import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { Badge, Button, Icon, TextField } from '.';

describe('Button', () => {
  it('renders a button with type="button" by default', () => {
    render(<Button>Save</Button>);
    expect(screen.getByRole('button', { name: 'Save' })).toHaveAttribute('type', 'button');
  });

  it('is disabled and busy while loading', () => {
    render(<Button isLoading>Save</Button>);
    const button = screen.getByRole('button', { name: 'Save' });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute('aria-busy', 'true');
  });

  it('renders a link when given `to`', () => {
    render(
      <MemoryRouter>
        <Button to="/jobs">Browse</Button>
      </MemoryRouter>,
    );
    expect(screen.getByRole('link', { name: 'Browse' })).toHaveAttribute('href', '/jobs');
  });
});

describe('TextField', () => {
  it('associates the label with the input', () => {
    render(<TextField label="Email" type="email" />);
    expect(screen.getByLabelText('Email')).toHaveAttribute('type', 'email');
  });

  it('exposes hints and errors through aria-describedby', () => {
    const { rerender } = render(<TextField label="Email" hint="We never share it." />);
    expect(screen.getByLabelText('Email')).toHaveAccessibleDescription('We never share it.');

    rerender(<TextField label="Email" hint="We never share it." error="Enter a valid email." />);
    const input = screen.getByLabelText('Email');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAccessibleDescription('Enter a valid email.');
  });
});

describe('Icon', () => {
  it('is hidden from assistive tech unless labelled', () => {
    const { container, rerender } = render(<Icon name="search" />);
    expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');

    rerender(<Icon name="search" label="Search" />);
    expect(screen.getByRole('img', { name: 'Search' })).toBeInTheDocument();
  });

  it('renders nothing for an unknown icon', () => {
    const { container } = render(<Icon name="nope" />);
    expect(container).toBeEmptyDOMElement();
  });
});

describe('Badge', () => {
  it('renders its content', () => {
    render(<Badge tone="success">Hired</Badge>);
    expect(screen.getByText('Hired')).toBeInTheDocument();
  });
});
