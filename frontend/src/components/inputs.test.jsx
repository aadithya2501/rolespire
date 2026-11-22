import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { CheckboxGroup, ConfirmDialog, FileDropzone, RangeSlider, RichTextEditor, SelectField, Tabs, TagInput } from '.';

function ControlledTags({ fetchSuggestions, max, initial = [] }) {
  const [tags, setTags] = useState(initial);
  return <TagInput label="Skills" value={tags} onChange={setTags} fetchSuggestions={fetchSuggestions} max={max} />;
}

describe('TagInput', () => {
  it('adds tags with Enter and comma, ignoring duplicates', async () => {
    const user = userEvent.setup();
    render(<ControlledTags />);
    const input = screen.getByRole('combobox', { name: 'Skills' });

    await user.type(input, 'React{Enter}SQL,react{Enter}');

    const tags = screen.getByRole('list', { name: 'Selected skills' });
    expect(tags).toHaveTextContent('React');
    expect(tags).toHaveTextContent('SQL');
    expect(screen.getAllByRole('button', { name: /Remove/ })).toHaveLength(2);
  });

  it('removes tags with the button or Backspace', async () => {
    const user = userEvent.setup();
    render(<ControlledTags initial={['React', 'SQL']} />);

    await user.click(screen.getByRole('button', { name: 'Remove React' }));
    expect(screen.queryByRole('button', { name: 'Remove React' })).not.toBeInTheDocument();

    await user.type(screen.getByRole('combobox'), '{Backspace}');
    expect(screen.queryByRole('button', { name: 'Remove SQL' })).not.toBeInTheDocument();
  });

  it('suggests matches and picks one with the keyboard', async () => {
    const user = userEvent.setup();
    const fetchSuggestions = vi.fn().mockResolvedValue(['PostgreSQL', 'Python']);
    render(<ControlledTags fetchSuggestions={fetchSuggestions} />);
    const input = screen.getByRole('combobox');

    await user.type(input, 'p');
    const listbox = await screen.findByRole('listbox');
    expect(listbox).toHaveTextContent('PostgreSQL');
    expect(input).toHaveAttribute('aria-expanded', 'true');

    await user.keyboard('{ArrowDown}{ArrowDown}');
    expect(screen.getByRole('option', { name: 'Python' })).toHaveAttribute('aria-selected', 'true');

    await user.keyboard('{Enter}');
    expect(screen.getByRole('button', { name: 'Remove Python' })).toBeInTheDocument();
    expect(fetchSuggestions).toHaveBeenCalledWith('p', expect.any(AbortSignal));
  });

  it('stops accepting tags at the maximum', async () => {
    render(<ControlledTags max={2} initial={['A', 'B']} />);
    expect(screen.getByRole('combobox')).toBeDisabled();
    expect(screen.getByRole('combobox')).toHaveAttribute('placeholder', 'Maximum of 2 reached');
  });
});

describe('FileDropzone', () => {
  const props = { label: 'Company logo', accept: ['image/png'], maxBytes: 1024 };

  it('passes valid files to onFile', async () => {
    const user = userEvent.setup();
    const onFile = vi.fn();
    render(<FileDropzone {...props} onFile={onFile} />);

    const file = new File(['x'], 'logo.png', { type: 'image/png' });
    await user.upload(screen.getByLabelText('Company logo'), file);

    expect(onFile).toHaveBeenCalledWith(file);
  });

  it('rejects files of the wrong type or size before uploading', async () => {
    const onFile = vi.fn();
    render(<FileDropzone {...props} onFile={onFile} />);
    const input = screen.getByLabelText('Company logo');

    fireEvent.change(input, { target: { files: [new File(['x'], 'logo.svg', { type: 'image/svg+xml' })] } });
    expect(screen.getByRole('alert')).toHaveTextContent('That file type is not supported.');

    fireEvent.change(input, { target: { files: [new File(['x'.repeat(2048)], 'big.png', { type: 'image/png' })] } });
    expect(screen.getByRole('alert')).toHaveTextContent('smaller than 1 KB');
    expect(onFile).not.toHaveBeenCalled();
  });

  it('accepts dropped files', () => {
    const onFile = vi.fn();
    render(<FileDropzone {...props} onFile={onFile} />);
    const file = new File(['x'], 'logo.png', { type: 'image/png' });

    fireEvent.drop(screen.getByText(/drag and drop/).closest('label'), { dataTransfer: { files: [file] } });

    expect(onFile).toHaveBeenCalledWith(file);
  });
});

describe('Tabs', () => {
  it('selects with click and arrow keys', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const items = [
      { value: 'all', label: 'All', count: 3 },
      { value: 'draft', label: 'Drafts', count: 1 },
    ];
    render(<Tabs label="Status" items={items} value="all" onChange={onChange} />);

    expect(screen.getByRole('tab', { name: 'All 3' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tab', { name: 'Drafts 1' })).toHaveAttribute('tabindex', '-1');

    await user.click(screen.getByRole('tab', { name: 'Drafts 1' }));
    expect(onChange).toHaveBeenLastCalledWith('draft');

    screen.getByRole('tab', { name: 'All 3' }).focus();
    await user.keyboard('{ArrowLeft}');
    expect(onChange).toHaveBeenLastCalledWith('draft');
  });
});

describe('RangeSlider', () => {
  function Controlled({ onChange }) {
    const [value, setValue] = useState([100, 400]);
    return (
      <RangeSlider
        label="Salary"
        min={0}
        max={500}
        step={50}
        value={value}
        onChange={(next) => {
          setValue(next);
          onChange(next);
        }}
        formatValue={(n) => `₹${n}`}
      />
    );
  }

  it('has two labelled handles that announce formatted values and cannot cross', () => {
    const onChange = vi.fn();
    render(<Controlled onChange={onChange} />);

    const low = screen.getByRole('slider', { name: 'Minimum salary' });
    const high = screen.getByRole('slider', { name: 'Maximum salary' });
    expect(low).toHaveAttribute('aria-valuetext', '₹100');

    fireEvent.change(low, { target: { value: '450' } });
    expect(onChange).toHaveBeenLastCalledWith([350, 400]); // stops one step below the max handle

    fireEvent.change(high, { target: { value: '0' } });
    expect(onChange).toHaveBeenLastCalledWith([350, 400]);
  });
});

describe('CheckboxGroup', () => {
  it('shows the first options, keeps checked ones visible, and expands', async () => {
    const user = userEvent.setup();
    const options = ['A', 'B', 'C', 'D'].map((value) => ({ value, label: `Option ${value}` }));
    render(<CheckboxGroup legend="Industry" options={options} value={['D']} onChange={() => {}} visible={2} />);

    expect(screen.getAllByRole('checkbox')).toHaveLength(3); // A, B and the checked D
    await user.click(screen.getByRole('button', { name: 'Show all 4' }));
    expect(screen.getAllByRole('checkbox')).toHaveLength(4);
  });
});

describe('SelectField', () => {
  it('renders a labelled native select with a placeholder', () => {
    render(<SelectField label="Industry" value="" onChange={() => {}} placeholder="Choose" options={[{ value: '1', label: 'IT' }]} />);
    const select = screen.getByRole('combobox', { name: 'Industry' });
    expect(select).toHaveDisplayValue('Choose');
  });
});

describe('ConfirmDialog', () => {
  it('opens as a modal and reports the choice', async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    const { rerender } = render(
      <ConfirmDialog open={false} title="Archive job?" confirmLabel="Archive" onConfirm={onConfirm} onCancel={onCancel} />,
    );
    expect(screen.queryByRole('heading', { name: 'Archive job?' })).not.toBeInTheDocument();

    rerender(<ConfirmDialog open title="Archive job?" confirmLabel="Archive" onConfirm={onConfirm} onCancel={onCancel} />);
    expect(screen.getByRole('dialog', { name: 'Archive job?' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Archive' }));
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});

describe('RichTextEditor', () => {
  it('exposes a labelled multi-line textbox and a formatting toolbar', () => {
    render(<RichTextEditor label="Job description" value="<p>Hello</p>" onChange={() => {}} />);

    const editor = screen.getByRole('textbox', { name: 'Job description' });
    expect(editor).toHaveAttribute('aria-multiline', 'true');
    expect(editor).toHaveAttribute('contenteditable', 'true');
    expect(editor.innerHTML).toBe('<p>Hello</p>');

    const toolbar = screen.getByRole('toolbar', { name: 'Job description formatting' });
    for (const name of ['Bold', 'Italic', 'Heading', 'Bulleted list', 'Numbered list', 'Add link']) {
      expect(toolbar).toContainElement(screen.getByRole('button', { name }));
    }
  });

  it('emits HTML as the user types and treats an empty editor as empty', () => {
    const onChange = vi.fn();
    render(<RichTextEditor label="Description" value="" onChange={onChange} minTextLength={10} />);
    const editor = screen.getByRole('textbox');

    editor.innerHTML = '<p>Hello world, this is long enough</p>';
    fireEvent.input(editor);
    expect(onChange).toHaveBeenLastCalledWith('<p>Hello world, this is long enough</p>');
    expect(screen.getByText(/characters/)).toHaveTextContent('32 / 10+ characters');

    editor.innerHTML = '<p><br></p>';
    fireEvent.input(editor);
    expect(onChange).toHaveBeenLastCalledWith('');
  });

  it('cleans pasted HTML before inserting it', () => {
    const execCommand = vi.fn(() => true);
    document.execCommand = execCommand;
    render(<RichTextEditor label="Description" value="" onChange={() => {}} />);

    const clipboardData = {
      getData: (type) => (type === 'text/html' ? '<p style="color:red" onclick="x()">Hi<script>bad()</script></p>' : 'Hi'),
    };
    fireEvent.paste(screen.getByRole('textbox'), { clipboardData });

    expect(execCommand).toHaveBeenCalledWith('insertHTML', false, '<p>Hi</p>');
    delete document.execCommand;
  });

  it('only accepts safe link addresses', async () => {
    const user = userEvent.setup();
    document.execCommand = vi.fn(() => true);
    render(<RichTextEditor label="Description" value="<p>Apply</p>" onChange={() => {}} />);

    await user.click(screen.getByRole('button', { name: 'Add link' }));
    const urlInput = screen.getByLabelText('Link address');

    await user.type(urlInput, 'javascript:alert(1){Enter}');
    expect(screen.getByRole('alert')).toHaveTextContent('Enter a full web address');

    await user.clear(urlInput);
    await user.type(urlInput, 'example.com/careers{Enter}');
    await waitFor(() => expect(screen.queryByLabelText('Link address')).not.toBeInTheDocument());
    expect(document.execCommand).toHaveBeenCalledWith(
      'insertHTML',
      false,
      '<a href="https://example.com/careers">https://example.com/careers</a>',
    );
    await act(async () => {});
    delete document.execCommand;
  });
});
