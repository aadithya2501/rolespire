import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { Alert, Badge, Button, Checkbox, DropdownMenu, Icon, PasswordField, TextField } from '.';
import { readStyles, styleBlock } from '@/test/styles';

describe('Button', () => {
  it('renders a button with type="button" by default', () => {
    render(<Button>Save</Button>);
    expect(screen.getByRole('button', { name: 'Save' })).toHaveAttribute('type', 'button');
  });

  // CSS modules aren't compiled in tests (any class name "exists"), so the
  // style contract is checked against the stylesheet itself.
  it.each(['primary', 'secondary', 'ghost', 'danger', 'signature'])('has styles for the %s variant', (variant) => {
    expect(readStyles('Button/Button.module.scss')).toMatch(new RegExp(`^\\.${variant}\\s*\\{`, 'm'));
  });

  it('has a signature badge tone (the "Pay shown by employer" mark)', () => {
    const block = /^\.signature\s*\{([\s\S]*?)^\}/m.exec(readStyles('Badge/Badge.module.scss'))?.[1] ?? '';
    expect(block).toContain('var(--color-signature-soft)');
    expect(block).toContain('var(--color-signature-text)');
  });

  it('draws the signature variant in marigold with ink text', () => {
    const block = /^\.signature\s*\{([\s\S]*?)^\}/m.exec(readStyles('Button/Button.module.scss'))?.[1] ?? '';
    expect(block).toContain('var(--color-signature)');
    expect(block).toContain('var(--color-on-signature)');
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

describe('PasswordField', () => {
  it('toggles visibility', async () => {
    const user = userEvent.setup();
    render(<PasswordField label="Password" value="" onChange={() => {}} />);

    const input = screen.getByLabelText('Password');
    expect(input).toHaveAttribute('type', 'password');

    await user.click(screen.getByRole('button', { name: 'Show password' }));
    expect(input).toHaveAttribute('type', 'text');
    expect(screen.getByRole('button', { name: 'Hide password' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('shows which password rules are met', () => {
    render(<PasswordField label="Password" value="secret12" onChange={() => {}} showRules />);

    expect(screen.getByText('At least 8 characters')).toHaveTextContent('(met)');
    expect(screen.getByText('Upper and lower case letters')).toHaveTextContent('(not met)');
    expect(screen.getByText('At least one number')).toHaveTextContent('(met)');
  });
});

describe('Checkbox', () => {
  it('is a labelled native checkbox', async () => {
    const user = userEvent.setup();
    render(<Checkbox label="Keep me signed in" />);

    const box = screen.getByRole('checkbox', { name: 'Keep me signed in' });
    await user.click(box);
    expect(box).toBeChecked();
  });
});

describe('Alert', () => {
  it('announces danger alerts immediately', () => {
    render(<Alert tone="danger">Nope</Alert>);
    expect(screen.getByRole('alert')).toHaveTextContent('Nope');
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

// Phase 1 review fixes: style contracts (CSS modules are not compiled in tests).
describe('Pay-first review fixes', () => {
  it('centres confirm dialogs (the reset sets margin: 0 on everything)', () => {
    expect(styleBlock('ConfirmDialog/ConfirmDialog.module.scss', '.dialog')).toMatch(/margin:\s*auto/);
  });

  it('lets confirm-dialog buttons wrap on narrow phones instead of clipping', () => {
    expect(styleBlock('ConfirmDialog/ConfirmDialog.module.scss', '.actions')).toMatch(/flex-wrap:\s*wrap/);
  });

  it('draws danger-button text in the on-danger colour (dark mode is light red)', () => {
    const block = styleBlock('Button/Button.module.scss', '.danger');
    expect(block).toContain('var(--color-on-danger)');
    expect(block).not.toMatch(/#fff/i);
  });

  it('shows a visible focus ring on a field with an error', () => {
    const block = styleBlock('Field/Field.module.scss', '.hasError .input');
    expect(block).toContain('0 0 0 4px var(--color-danger)');
    expect(block).not.toContain('--color-danger-soft');
  });

  it('marks the keyboard-focused menu item with an accent ring', () => {
    expect(styleBlock('DropdownMenu/DropdownMenu.module.scss', '.item')).toContain('inset 0 0 0 2px var(--color-accent)');
  });

  it('marks the active tag suggestion with an accent ring', () => {
    expect(styleBlock('TagInput/TagInput.module.scss', '.option')).toContain('inset 0 0 0 2px var(--color-accent)');
  });
});

describe('DropdownMenu', () => {
  it('opens links to other sites in a new tab, and only those', async () => {
    const user = userEvent.setup();
    render(
      <DropdownMenu
        label="Share"
        trigger="Share"
        items={[
          { label: 'LinkedIn', href: 'https://www.linkedin.com/sharing/share-offsite/?url=x', external: true },
          { label: 'Download', href: '/files/cv.pdf' },
        ]}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Share' }));
    expect(screen.getByRole('menuitem', { name: 'LinkedIn' })).toHaveAttribute('target', '_blank');
    expect(screen.getByRole('menuitem', { name: 'LinkedIn' })).toHaveAttribute('rel', 'noopener noreferrer');
    expect(screen.getByRole('menuitem', { name: 'Download' })).not.toHaveAttribute('target');
  });

  it('takes a ready-made icon as well as an icon name', async () => {
    const user = userEvent.setup();
    render(<DropdownMenu label="Share" trigger="Share" items={[{ label: 'WhatsApp', icon: <svg data-testid="brand-mark" />, href: '#' }]} />);

    await user.click(screen.getByRole('button', { name: 'Share' }));
    expect(screen.getByRole('menuitem', { name: 'WhatsApp' })).toContainElement(screen.getByTestId('brand-mark'));
  });
});
