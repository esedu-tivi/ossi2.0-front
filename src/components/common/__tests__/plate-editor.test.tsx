import { describe, it, expect, vi, beforeAll } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { prepareListsForPlate, restoreImageAlts, serializeToHtml } from '../plate-editor-html';

// Mock platejs/react — jsdom does not support contenteditable
vi.mock('platejs/react', async () => {
  const React = await import('react');
  return {
    Plate: ({ children }: { children: React.ReactNode }) =>
      React.createElement('div', { 'data-testid': 'plate-root' }, children),
    PlateContent: ({ placeholder, style, className, onPaste, onDrop }: Record<string, unknown>) =>
      React.createElement('div', {
        'data-testid': 'plate-content',
        'data-placeholder': placeholder,
        style,
        className,
        onPaste,
        onDrop,
        role: 'textbox',
      }),
    useEditorRef: () => ({}),
    // No link at the cursor (the link bar is hidden).
    useEditorSelector: () => null,
    usePlateEditor: () => ({
      tf: {
        toggleMark: vi.fn(),
        setValue: vi.fn(),
        h1: { toggle: vi.fn() },
        h2: { toggle: vi.fn() },
        h3: { toggle: vi.fn() },
        blockquote: { toggle: vi.fn() },
        listStyleType: { toggle: vi.fn() },
        insertLink: vi.fn(),
      },
      api: {
        node: vi.fn(),
        html: { deserialize: vi.fn(() => []) },
      },
      getMarks: () => ({}),
    }),
    KEYS: {
      heading: ['h1', 'h2', 'h3'],
      p: 'p',
      blockquote: 'blockquote',
    },
  };
});

vi.mock('@platejs/basic-nodes/react', () => ({
  BoldPlugin: {},
  ItalicPlugin: {},
  UnderlinePlugin: {},
  BlockquotePlugin: {},
  H1Plugin: { withComponent: vi.fn().mockReturnThis(), configure: vi.fn().mockReturnThis() },
  H2Plugin: { withComponent: vi.fn().mockReturnThis(), configure: vi.fn().mockReturnThis() },
  H3Plugin: { withComponent: vi.fn().mockReturnThis(), configure: vi.fn().mockReturnThis() },
}));

vi.mock('@platejs/indent/react', () => ({
  IndentPlugin: { configure: vi.fn().mockReturnValue({}) },
}));

vi.mock('@platejs/list/react', () => ({
  ListPlugin: { configure: vi.fn().mockReturnValue({}) },
}));

vi.mock('@platejs/link/react', () => ({
  LinkPlugin: { configure: vi.fn().mockReturnValue({}) },
}));

// ---------------------------------------------------------------------------
// Component rendering tests
// ---------------------------------------------------------------------------

describe('PlateEditor (component)', () => {
  // Dynamic import so mocks are established first
  let PlateEditor: typeof import('../plate-editor').default;

  beforeAll(async () => {
    const mod = await import('../plate-editor');
    PlateEditor = mod.default;
  });

  it('renders with label', () => {
    render(<PlateEditor value="" onChange={vi.fn()} label="Kuvaus" />);
    expect(screen.getByText('Kuvaus')).toBeInTheDocument();
  });

  it('renders without label when not provided', () => {
    const { container } = render(<PlateEditor value="" onChange={vi.fn()} />);
    const label = container.querySelector('label');
    expect(label).not.toBeInTheDocument();
  });

  it('renders toolbar buttons', () => {
    render(<PlateEditor value="" onChange={vi.fn()} />);
    // Check for key toolbar buttons by title attribute
    expect(screen.getByTitle('Lihavointi (⌘B)')).toBeInTheDocument();
    expect(screen.getByTitle('Kursiivi (⌘I)')).toBeInTheDocument();
    expect(screen.getByTitle('Alleviivaus (⌘U)')).toBeInTheDocument();
    expect(screen.getByTitle('Otsikko 1')).toBeInTheDocument();
    expect(screen.getByTitle('Luettelo')).toBeInTheDocument();
    expect(screen.getByTitle('Lainaus')).toBeInTheDocument();
    expect(screen.getByTitle('Linkki')).toBeInTheDocument();
  });

  it('applies custom height to editor content area', () => {
    render(<PlateEditor value="" onChange={vi.fn()} height={600} />);
    const content = screen.getByTestId('plate-content');
    expect(content).toHaveStyle({ minHeight: '600px' });
  });

  it('opens in full screen at the width of the student’s page, and Esc returns', async () => {
    const user = userEvent.setup();
    render(<PlateEditor value="" onChange={vi.fn()} label="Kuvaus" />);
    expect(screen.queryByRole('region', { name: 'Kuvaus koko näytössä' })).not.toBeInTheDocument();

    fireEvent.mouseDown(screen.getByTitle('Muokkaa koko näytössä'));
    const region = screen.getByRole('region', { name: 'Kuvaus koko näytössä' });
    expect(region.parentElement).toBe(document.body);
    expect(region).toHaveClass('fixed', 'inset-0');
    expect(screen.getByTestId('plate-content')).toHaveClass('max-w-4xl');
    expect(document.body.style.overflow).toBe('hidden');

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('region', { name: 'Kuvaus koko näytössä' })).not.toBeInTheDocument();
    expect(document.body.style.overflow).toBe('');
    expect(screen.getByTestId('plate-content')).not.toHaveClass('max-w-4xl');
  });

  it('the button returns from full screen too', () => {
    render(<PlateEditor value="" onChange={vi.fn()} label="Materiaalit" />);
    fireEvent.mouseDown(screen.getByTitle('Muokkaa koko näytössä'));
    expect(screen.getByRole('region', { name: 'Materiaalit koko näytössä' })).toBeInTheDocument();
    fireEvent.mouseDown(screen.getByTitle('Pienennä (Esc)'));
    expect(screen.queryByRole('region', { name: 'Materiaalit koko näytössä' })).not.toBeInTheDocument();
  });

  it('offers images from files only where images are uploaded', async () => {
    const user = userEvent.setup();
    const { unmount } = render(<PlateEditor value="" onChange={vi.fn()} imageUpload />);
    expect(screen.getByTestId('editor-image-input')).toHaveAttribute('accept', 'image/png,image/jpeg,image/webp,image/gif');
    await user.click(screen.getByTitle('Kuva tai video'));
    expect(screen.getByRole('menuitem', { name: /Kuva tiedostosta/ })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: /Kuva verkko-osoitteesta/ })).toBeInTheDocument();
    await user.keyboard('{Escape}');
    unmount();

    render(<PlateEditor value="" onChange={vi.fn()} />);
    expect(screen.queryByTestId('editor-image-input')).not.toBeInTheDocument();
    await user.click(screen.getByTitle('Kuva tai video'));
    expect(screen.queryByRole('menuitem', { name: /Kuva tiedostosta/ })).not.toBeInTheDocument();
  });

  it('refuses a pasted image file where images are not uploaded', () => {
    render(<PlateEditor value="" onChange={vi.fn()} />);
    const file = new File(['x'], 'kuva.png', { type: 'image/png' });
    fireEvent.paste(screen.getByTestId('plate-content'), { clipboardData: { files: [file], getData: () => '' } });
    expect(screen.getByRole('alert')).toHaveTextContent('Kuvia voi liittää vain teemojen ja projektien kuvauksiin.');
    fireEvent.click(screen.getByRole('button', { name: 'Sulje ilmoitus' }));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('pastes text with an image file as text', () => {
    render(<PlateEditor value="" onChange={vi.fn()} />);
    const file = new File(['x'], 'kuva.png', { type: 'image/png' });
    fireEvent.paste(screen.getByTestId('plate-content'), { clipboardData: { files: [file], getData: () => 'A1\tB1' } });
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('applies default height when not specified', () => {
    render(<PlateEditor value="" onChange={vi.fn()} />);
    const content = screen.getByTestId('plate-content');
    expect(content).toHaveStyle({ minHeight: '400px' });
  });
});

// ---------------------------------------------------------------------------
// Serializer unit tests (pure function, no React needed)
// ---------------------------------------------------------------------------

describe('serializeToHtml', () => {
  it('serializes an image with its alternative text, and leaves out one still uploading', () => {
    expect(serializeToHtml([{ type: 'img', url: '/images/abc', alt: ' Kaavio ', children: [{ text: '' }] }] as never))
      .toContain('<img src="/images/abc" alt="Kaavio"');
    expect(serializeToHtml([{ type: 'img', url: '/images/abc', children: [{ text: '' }] }] as never)).not.toContain('alt=');
    expect(serializeToHtml([{ type: 'img', url: 'blob:http://localhost/1', uploadId: 'u1', children: [{ text: '' }] }] as never)).not.toContain('<img');
  });

  it('puts the images\' alternative texts back into the parsed nodes, in order', () => {
    const html = '<p>a</p><img src="/images/1" alt="Eka"><ul><li><img src="/images/2"></li></ul><img src="/images/3" alt="Kolmas">';
    const nodes = [
      { type: 'p', children: [{ text: 'a' }] },
      { type: 'img', url: '/images/1', children: [{ text: '' }] },
      { type: 'ul', children: [{ type: 'img', url: '/images/2', children: [{ text: '' }] }] },
      { type: 'img', url: '/images/3', children: [{ text: '' }] },
    ];
    const restored = restoreImageAlts(html, nodes) as { alt?: string; children: { alt?: string }[] }[];
    expect(restored[1].alt).toBe('Eka');
    expect(restored[2].children[0].alt).toBeUndefined();
    expect(restored[3].alt).toBe('Kolmas');
    expect(restoreImageAlts('<p>ei kuvia</p>', nodes)).toBe(nodes);
  });

  it('serializes a plain paragraph', () => {
    const nodes = [{ type: 'p', children: [{ text: 'Hello world' }] }];
    expect(serializeToHtml(nodes)).toBe('<p>Hello world</p>');
  });

  it('serializes bold, italic, underline marks', () => {
    const nodes = [
      {
        type: 'p',
        children: [
          { text: 'normal ' },
          { text: 'bold', bold: true },
          { text: ' ' },
          { text: 'italic', italic: true },
          { text: ' ' },
          { text: 'underline', underline: true },
        ],
      },
    ];
    expect(serializeToHtml(nodes)).toBe(
      '<p>normal <strong>bold</strong> <em>italic</em> <u>underline</u></p>',
    );
  });

  it('serializes nested marks (bold + italic)', () => {
    const nodes = [
      {
        type: 'p',
        children: [{ text: 'both', bold: true, italic: true }],
      },
    ];
    expect(serializeToHtml(nodes)).toBe('<p><em><strong>both</strong></em></p>');
  });

  it('serializes headings', () => {
    expect(serializeToHtml([{ type: 'h1', children: [{ text: 'Title' }] }])).toBe(
      '<h1>Title</h1>',
    );
    expect(serializeToHtml([{ type: 'h2', children: [{ text: 'Sub' }] }])).toBe(
      '<h2>Sub</h2>',
    );
    expect(serializeToHtml([{ type: 'h3', children: [{ text: 'Small' }] }])).toBe(
      '<h3>Small</h3>',
    );
  });

  it('serializes blockquotes', () => {
    const nodes = [{ type: 'blockquote', children: [{ text: 'Quote text' }] }];
    expect(serializeToHtml(nodes)).toBe('<blockquote>Quote text</blockquote>');
  });

  it('serializes links', () => {
    const nodes = [
      {
        type: 'p',
        children: [
          { text: 'Click ' },
          { type: 'a', url: 'https://example.com', children: [{ text: 'here' }] },
        ],
      },
    ];
    expect(serializeToHtml(nodes)).toBe(
      '<p>Click <a href="https://example.com">here</a></p>',
    );
  });

  it('serializes indent-based bulleted list items and merges adjacent', () => {
    const nodes = [
      { type: 'p', listStyleType: 'disc', indent: 1, children: [{ text: 'Item A' }] },
      { type: 'p', listStyleType: 'disc', indent: 1, children: [{ text: 'Item B' }] },
    ];
    expect(serializeToHtml(nodes)).toBe(
      '<ul><li>Item A</li><li>Item B</li></ul>',
    );
  });

  it('serializes indent-based numbered list items and merges adjacent', () => {
    const nodes = [
      { type: 'p', listStyleType: 'decimal', indent: 1, children: [{ text: 'First' }] },
      { type: 'p', listStyleType: 'decimal', indent: 1, children: [{ text: 'Second' }] },
    ];
    expect(serializeToHtml(nodes)).toBe(
      '<ol><li>First</li><li>Second</li></ol>',
    );
  });

  it('escapes HTML entities in text', () => {
    const nodes = [{ type: 'p', children: [{ text: '<script>alert("xss")</script>' }] }];
    expect(serializeToHtml(nodes)).toBe(
      '<p>&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;</p>',
    );
  });

  it('returns empty paragraph for empty text', () => {
    const nodes = [{ type: 'p', children: [{ text: '' }] }];
    expect(serializeToHtml(nodes)).toBe('<p></p>');
  });
});

describe('lists (saved lists survive editing)', () => {
  it('nests a deeper item in the previous one and closes the lists', () => {
    const nodes = [
      { type: 'p', children: [{ text: 'Ennen' }] },
      { type: 'p', listStyleType: 'disc', indent: 1, children: [{ text: 'A' }] },
      { type: 'p', listStyleType: 'disc', indent: 2, children: [{ text: 'A1' }] },
      { type: 'p', listStyleType: 'disc', indent: 1, children: [{ text: 'B' }] },
      { type: 'p', children: [{ text: 'Jälkeen' }] },
      { type: 'p', listStyleType: 'decimal', indent: 1, children: [{ text: 'Yksi' }] },
    ];
    expect(serializeToHtml(nodes)).toBe(
      '<p>Ennen</p><ul><li>A<ul><li>A1</li></ul></li><li>B</li></ul><p>Jälkeen</p><ol><li>Yksi</li></ol>',
    );
  });

  it('starts a new list when the type changes at the same level', () => {
    const nodes = [
      { type: 'p', listStyleType: 'disc', indent: 1, children: [{ text: 'a' }] },
      { type: 'p', listStyleType: 'decimal', indent: 1, children: [{ text: '1' }] },
    ];
    expect(serializeToHtml(nodes)).toBe('<ul><li>a</li></ul><ol><li>1</li></ol>');
  });

  it('marks list items for Plate with their style and level', () => {
    // markdown-it's loose list wraps items in <p>; a nested list is inside its item.
    const html = prepareListsForPlate('<p>x</p><ul>\n<li><p>A</p>\n<ol><li>A1</li><li>A2</li></ol></li>\n<li>B</li>\n</ul>');
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const items = Array.from(doc.querySelectorAll('li')).map(li => [li.textContent?.trim(), li.dataset.listStyleType, li.dataset.indent]);
    expect(items).toEqual([['A', 'disc', '1'], ['A1', 'decimal', '2'], ['A2', 'decimal', '2'], ['B', 'disc', '1']]);
    expect(doc.querySelector('li p')).toBeNull();
  });

  it('leaves a text without lists as it is', () => {
    expect(prepareListsForPlate('<p>Ei listaa</p>')).toBe('<p>Ei listaa</p>');
  });
});
