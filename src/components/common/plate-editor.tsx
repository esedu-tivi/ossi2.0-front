import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { Descendant, Value } from "platejs";
import { KEYS } from "platejs";
import {
  BoldPlugin,
  ItalicPlugin,
  UnderlinePlugin,
  BlockquotePlugin,
  H1Plugin,
  H2Plugin,
  H3Plugin,
} from "@platejs/basic-nodes/react";
import { IndentPlugin } from "@platejs/indent/react";
import { ListPlugin } from "@platejs/list/react";
import { LinkPlugin } from "@platejs/link/react";
import { unwrapLink, upsertLink } from "@platejs/link";
import LinkDialog, { type LinkValue } from "@/components/common/LinkDialog";
import { prepareListsForPlate, restoreImageAlts, serializeToHtml } from "@/components/common/plate-editor-html";
import { insertImages, type ImageEditor } from "@/components/common/editor-images";
import { ACCEPTED_IMAGE_TYPES, imageFiles, uploadImage } from "@/lib/image-upload";
import { MediaEmbedPlugin, ImagePlugin } from "@platejs/media/react";
import { TrailingBlockPlugin } from "platejs";
import { Plate, PlateContent, useEditorRef, useEditorSelector, usePlateEditor } from "platejs/react";
import { parseInternalLink } from "@/lib/internal-links";
import { Label } from "@/components/ui/label";
import { toggleList } from "@platejs/list";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu";

import {
  Bold,
  Italic,
  Underline,
  Heading1,
  Heading2,
  Heading3,
  List,
  ListOrdered,
  Quote,
  Link,
  Video,
  ImagePlus,
  Image as ImageIcon,
  Link2,
  Loader2,
  Maximize2,
  Minimize2,
  X,
} from "lucide-react";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------


interface PlateEditorProps {
  value: string;
  onChange: (content: string) => void;
  label?: string;
  height?: number;
  maxHeight?: number;
  /**
   * Images are pasted, dropped and chosen from files, and uploaded to OSSI: in the texts of
   * themes and projects, by teachers. Elsewhere a pasted image file is not taken in.
   */
  imageUpload?: boolean;
  /**
   * The loaded value as the editor gives it back (its own form of the HTML), each time a value
   * is loaded: for telling a change by the user from the editor's normalizing.
   */
  onLoaded?: (html: string) => void;
}

interface SlateText {
  text: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  [key: string]: unknown;
}

interface SlateElement {
  type?: string;
  url?: string;
  listStyleType?: string;
  indent?: number;
  children: (SlateElement | SlateText)[];
  [key: string]: unknown;
}

interface MediaEmbedElementProps {
  attributes: Record<string, unknown>;
  children: React.ReactNode;
  element: { url?: string; [key: string]: unknown };
}

interface ImageElementProps {
  attributes: Record<string, unknown>;
  children: React.ReactNode;
  element: { url?: string; alt?: string; uploadId?: string; [key: string]: unknown };
}

interface LinkElementProps {
  attributes: Record<string, unknown>;
  children: React.ReactNode;
  element: { url?: string; [key: string]: unknown };
}

/** The editor calls the link dialog needs (Plate's editor API). */
interface LinkEditor {
  selection: unknown;
  api: {
    above: (options: { match: { type: string } }) => [{ url?: string; target?: string }, unknown] | undefined;
    range: (at: unknown) => unknown;
    after: (at: unknown) => unknown;
    string: (at: unknown) => string;
  };
  tf: {
    select: (at: unknown) => void;
    focus: (options?: { edge?: "start" | "end" }) => void;
    insertText: (text: string, options: { at: unknown }) => void;
  };
}

interface EditorInstance {
  tf: {
    toggleMark: (mark: string) => void;
    insertNodes: (nodes: unknown[]) => void;
    setValue: (value: Value) => void;
    focus: () => void;
    setNodes: ImageEditor["tf"]["setNodes"];
    removeNodes: ImageEditor["tf"]["removeNodes"];
    h1: { toggle: () => void };
    h2: { toggle: () => void };
    h3: { toggle: () => void };
    blockquote: { toggle: () => void };
  };
  api: {
    node: (options: { match: unknown; mode: string }) => unknown;
    nodes: ImageEditor["api"]["nodes"];
    html: {
      deserialize: (options: { element: string }) => unknown;
    };
  };
  getMarks: () => Record<string, boolean> | null;
  /** The current value. */
  children: Value;
}

// ---------------------------------------------------------------------------
// Custom Elements
// ---------------------------------------------------------------------------

const MediaEmbedElement = ({ attributes, children, element }: MediaEmbedElementProps) => {
  return (
    <div {...attributes} className="relative my-6">
      <div contentEditable={false} className="relative">
        <div className="relative aspect-video w-full overflow-hidden bg-black border border-gray">
          <iframe
            src={element.url}
            title="embed"
            className="absolute inset-0 h-full w-full pointer-events-none"
            allowFullScreen
          />
        </div>
        <div className="absolute inset-0 z-10 cursor-pointer" />
      </div>
      {children}
    </div>
  );
};


/**
 * An image in the editor: dimmed with a spinner while it uploads, and with a field for its
 * alternative text (read to those who cannot see it) below.
 */
const ImageElement = ({ attributes, children, element }: ImageElementProps) => {
  const editor = useEditorRef() as unknown as EditorInstance & { api: { findPath: (node: unknown) => number[] | undefined } };
  const uploading = Boolean(element.uploadId);
  const setAlt = (alt: string) => {
    const at = editor.api.findPath(element);
    if (at) editor.tf.setNodes({ alt }, { at });
  };
  return (
    <div {...attributes} className="relative my-6">
      <div contentEditable={false} className="relative flex flex-col items-center gap-1.5">
        <div className="relative">
          <img
            src={element.url}
            alt={element.alt ?? ""}
            className={`max-w-full rounded-md border border-gray ${uploading ? "opacity-50" : ""}`}
          />
          {uploading && (
            <span className="absolute inset-0 flex items-center justify-center gap-2 text-sm font-medium" role="status">
              <Loader2 className="size-4 animate-spin" /> Ladataan kuvaa...
            </span>
          )}
        </div>
        {!uploading && (
          <input
            type="text"
            value={element.alt ?? ""}
            onChange={e => setAlt(e.target.value)}
            placeholder="Kuvan kuvaus (vaihtoehtoinen teksti)"
            aria-label="Kuvan kuvaus"
            maxLength={300}
            className="w-full max-w-md rounded-md border border-input bg-transparent px-2 py-1 text-center text-xs text-muted-foreground focus:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          />
        )}
      </div>
      {children}
    </div>
  );
};

const LinkElement = ({ attributes, children, element }: LinkElementProps) => {
  return (
    <a
      {...attributes}
      href={element.url}
      className="text-blue-600 underline cursor-text hover:text-blue-800"
      // Clicking a link in the editor places the cursor in it; the link bar shows it.
      onClick={(e) => e.preventDefault()}
    >
      {children}
    </a>
  );
};

// ---------------------------------------------------------------------------
// HTML Serializer: see plate-editor-html.ts
// ---------------------------------------------------------------------------

function ToolbarBtn({
  icon,
  active,
  onMouseDown,
  title,
}: {
  icon: React.ReactNode;
  active?: boolean;
  onMouseDown?: (e: React.MouseEvent) => void;
  title: string;
}) {
  return (
    <button
      type="button"
      title={title}
      onMouseDown={onMouseDown}
      className={`inline-flex h-8 w-8 items-center justify-center rounded-md transition-colors
      ${
        active
          ? "bg-accent text-accent-foreground"
          : "text-muted-foreground hover:bg-muted hover:text-foreground"
      }`}
    >
      {icon}
    </button>
  );
}

function Separator() {
  return <div className="mx-1 h-5 w-px bg-border" />;
}

// ---------------------------------------------------------------------------
// Toolbar
// ---------------------------------------------------------------------------

/** A link's address for the link bar: OSSI's own links by what they are. */
function describeLink(url: string) {
  const internal = parseInternalLink(url);
  if (internal) return `OSSIn ${internal.kind === "theme" ? "teema" : "projekti"} (${url})`;
  return url;
}

function EditorToolbar({ editor, onPickImages, fullscreen, onToggleFullscreen }: {
  editor: EditorInstance;
  /** Opens the file dialog for images to upload; none where images are not uploaded. */
  onPickImages?: () => void;
  fullscreen: boolean;
  onToggleFullscreen: () => void;
}) {
  const toggleMark = useCallback((e: React.MouseEvent, mark: string) => {
    e.preventDefault();
    editor.tf.toggleMark(mark);
  }, [editor]);

  const toggleBlock = useCallback((e: React.MouseEvent, toggle: () => void) => {
    e.preventDefault();
    toggle();
  }, []);

  const isMarkActive = (mark: string) => {
    const marks = editor.getMarks();
    return marks ? !!marks[mark] : false;
  };

  const isBlockActive = (type: string) => {
    try {
      return !!editor.api.node({ match: { type }, mode: "highest" });
    } catch {
      return false;
    }
  };

  const isListActive = (type: string) => {
    try {
      return !!editor.api.node({
        match: (n: SlateElement) => n.listStyleType === type,
        mode: "highest",
      });
    } catch {
      return false;
    }
  };

  // The link dialog (issue #60). The editor loses its selection when the dialog opens, so
  // the selection is kept and put back before the link is added, changed or removed.
  const [linkDialog, setLinkDialog] = useState<{ selection: unknown; initial: { url?: string; text?: string; newTab?: boolean }; editing: boolean } | null>(null);
  const slate = editor as unknown as LinkEditor;

  const openLinkDialog = useCallback(
    () => {
      const selection = slate.selection;
      const linkEntry = selection ? slate.api.above({ match: { type: "a" } }) : undefined;
      if (linkEntry) {
        const [link, path] = linkEntry;
        setLinkDialog({
          selection: slate.api.range(path),
          initial: { url: link.url, text: slate.api.string(path), newTab: link.target === "_blank" },
          editing: true,
        });
      } else {
        setLinkDialog({ selection, initial: { text: selection ? slate.api.string(selection) : "" }, editing: false });
      }
    },
    [slate]
  );

  const handleLink = (e: React.MouseEvent) => {
    e.preventDefault();
    openLinkDialog();
  };

  // The link the cursor is in, shown below the toolbar with its address and actions.
  const linkAtCursor = useEditorSelector((ed) => {
    try {
      const entry = (ed as unknown as LinkEditor).api.above({ match: { type: "a" } });
      return entry ? `${entry[0].url ?? ""}\u0000${JSON.stringify(entry[1])}` : null;
    } catch {
      return null;
    }
  }, []);
  const [cursorUrl, cursorPathJson] = linkAtCursor ? linkAtCursor.split("\u0000") : [null, null];

  const unlinkAtCursor = (e: React.MouseEvent) => {
    e.preventDefault();
    if (!cursorPathJson) return;
    slate.tf.select(slate.api.range(JSON.parse(cursorPathJson)));
    unwrapLink(editor as never);
  };

  const restoreSelection = () => {
    if (linkDialog?.selection) slate.tf.select(linkDialog.selection);
    else slate.tf.focus({ edge: "end" });
  };

  const saveLink = (link: LinkValue) => {
    restoreSelection();
    upsertLink(editor as never, {
      url: link.url,
      text: link.text,
      target: link.newTab ? "_blank" : undefined,
      skipValidation: true,
    });
    // Continue writing after the link, not inside it: a space follows a new link, and the
    // cursor is placed after it. (At the very edge of the link the browser keeps the cursor
    // inside the link.) The dialog gives the focus back as it closes, so this is done after that.
    const added = linkDialog?.editing ? undefined : slate.api.above({ match: { type: "a" } });
    const after = added ? slate.api.after(added[1]) as { path: number[]; offset: number } | undefined : undefined;
    if (after) slate.tf.insertText(" ", { at: after });
    setLinkDialog(null);
    setTimeout(() => {
      editor.tf.focus();
      if (after) slate.tf.select({ path: after.path, offset: after.offset + 1 });
    }, 0);
  };

  const removeLink = () => {
    restoreSelection();
    unwrapLink(editor as never);
    setLinkDialog(null);
    setTimeout(() => editor.tf.focus(), 0);
  };

  const handleEmbed = useCallback(() => {
    const input = window.prompt("YouTube URL:");
    if (!input) return;

    let finalUrl = "";

    if (input.includes("<iframe")) {
      const match = input.match(/src="([^"]+)"/);
      if (match) finalUrl = match[1];
    } else if (input.includes("v=")) {
      const id = input.split("v=")[1].split("&")[0];
      finalUrl = `https://www.youtube.com/embed/${id}`;
    } else if (input.includes("youtu.be/")) {
      const id = input.split("youtu.be/")[1].split("?")[0];
      finalUrl = `https://www.youtube.com/embed/${id}`;
    } else if (input.startsWith("http")) {
      finalUrl = input;
    }

    if (finalUrl) {
      editor.tf.insertNodes([
        { type: "media_embed", url: finalUrl, children: [{ text: "" }] },
        { type: "p", children: [{ text: "" }] },
      ]);
    }
  }, [editor]);

  const handleImage = useCallback(() => {
    const url = window.prompt("Kuvan verkko-osoite:");
    if (!url) return;

    editor.tf.insertNodes([
      { type: "img", url, children: [{ text: "" }] },
      { type: "p", children: [{ text: "" }] },
    ]);
  }, [editor]);

  const iconSize = 16;

  return (
    <>
    <div className="flex flex-wrap items-center gap-0.5 border-b px-2 py-1">
      <ToolbarBtn icon={<Heading1 size={iconSize} />} active={isBlockActive("h1")} onMouseDown={(e) => toggleBlock(e, () => editor.tf.h1.toggle())} title="Otsikko 1" />
      <ToolbarBtn icon={<Heading2 size={iconSize} />} active={isBlockActive("h2")} onMouseDown={(e) => toggleBlock(e, () => editor.tf.h2.toggle())} title="Otsikko 2" />
      <ToolbarBtn icon={<Heading3 size={iconSize} />} active={isBlockActive("h3")} onMouseDown={(e) => toggleBlock(e, () => editor.tf.h3.toggle())} title="Otsikko 3" />

      <Separator />

      <ToolbarBtn icon={<Bold size={iconSize} />} active={isMarkActive("bold")} onMouseDown={(e) => toggleMark(e, "bold")} title="Lihavointi (⌘B)" />
      <ToolbarBtn icon={<Italic size={iconSize} />} active={isMarkActive("italic")} onMouseDown={(e) => toggleMark(e, "italic")} title="Kursiivi (⌘I)" />
      <ToolbarBtn icon={<Underline size={iconSize} />} active={isMarkActive("underline")} onMouseDown={(e) => toggleMark(e, "underline")} title="Alleviivaus (⌘U)" />

      <Separator />

      <ToolbarBtn icon={<List size={iconSize} />} active={isListActive("disc")} onMouseDown={(e) => toggleBlock(e, () => toggleList(editor as never, { listStyleType: "disc" }))} title="Luettelo" />
      <ToolbarBtn icon={<ListOrdered size={iconSize} />} active={isListActive("decimal")} onMouseDown={(e) => toggleBlock(e, () => toggleList(editor as never, { listStyleType: "decimal" }))} title="Numeroitu luettelo" />

      <Separator />

      <ToolbarBtn icon={<Quote size={iconSize} />} active={isBlockActive("blockquote")} onMouseDown={(e) => toggleBlock(e, () => editor.tf.blockquote.toggle())} title="Lainaus" />

      <ToolbarBtn icon={<Link size={iconSize} />} title="Linkki" onMouseDown={handleLink} />
      {linkDialog && (
        <LinkDialog
          open
          initial={linkDialog.initial}
          onSave={saveLink}
          onRemove={linkDialog.editing ? removeLink : undefined}
          onClose={() => setLinkDialog(null)}
        />
      )}

    <DropdownMenu>
  <DropdownMenuTrigger asChild>
    <button
      type="button"
      className="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
      title="Kuva tai video"
    >
      <ImagePlus size={iconSize} />
    </button>
  </DropdownMenuTrigger>

  <DropdownMenuContent align="start">
    {onPickImages && (
      <DropdownMenuItem onSelect={() => onPickImages()}>
        <ImageIcon size={iconSize} />
        Kuva tiedostosta...
      </DropdownMenuItem>
    )}
    <DropdownMenuItem
      onSelect={(e) => {
        e.preventDefault();
        handleImage();
      }}
    >
      {onPickImages ? <Link2 size={iconSize} /> : <ImageIcon size={iconSize} />}
      Kuva verkko-osoitteesta...
    </DropdownMenuItem>

    <DropdownMenuItem
      onSelect={(e) => {
        e.preventDefault();
        handleEmbed();
      }}
    >
      <Video size={iconSize} />
      Video (YouTube)...
    </DropdownMenuItem>
  </DropdownMenuContent>
</DropdownMenu>
      <button
        type="button"
        className="ml-auto inline-flex h-8 items-center gap-1.5 rounded-md px-2 text-sm text-muted-foreground hover:bg-muted hover:text-foreground"
        title={fullscreen ? "Pienennä (Esc)" : "Muokkaa koko näytössä"}
        aria-pressed={fullscreen}
        onMouseDown={(e) => { e.preventDefault(); onToggleFullscreen(); }}
      >
        {fullscreen ? <Minimize2 size={iconSize} /> : <Maximize2 size={iconSize} />}
        <span className="hidden sm:inline">{fullscreen ? "Pienennä" : "Koko näyttö"}</span>
      </button>
    </div>
    {cursorUrl !== null && (
      <div className="flex flex-wrap items-center gap-2 border-b bg-muted/40 px-3 py-1.5 text-sm" contentEditable={false}>
        <Link size={14} className="shrink-0 text-muted-foreground" />
        <span className="min-w-0 flex-1 truncate" title={cursorUrl}>
          {describeLink(cursorUrl)}
        </span>
        <button type="button" className="rounded px-2 py-0.5 hover:bg-muted" onMouseDown={(e) => { e.preventDefault(); openLinkDialog(); }}>
          Muokkaa
        </button>
        {!cursorUrl.startsWith("/") && (
          <a href={cursorUrl} target="_blank" rel="noopener noreferrer" className="rounded px-2 py-0.5 text-primary hover:bg-muted">
            Avaa
          </a>
        )}
        <button type="button" className="rounded px-2 py-0.5 text-destructive hover:bg-muted" onMouseDown={unlinkAtCursor}>
          Poista linkki
        </button>
      </div>
    )}
    </>
  );
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

const PlateEditor = ({
  value,
  onChange,
  label,
  height = 400,
  maxHeight = 600,
  imageUpload = false,
  onLoaded,
}: PlateEditorProps) => {
  const skipRef = useRef(false);
  const onLoadedRef = useRef(onLoaded);
  onLoadedRef.current = onLoaded;
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(0);
  const [imageMessage, setImageMessage] = useState<string | null>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const lastValueRef = useRef(value);

  // Koko näyttö: the page does not scroll under the editor, and Esc returns (unless a dialog
  // of the editor, e.g. the link's, is open: Esc closes that first).
  useEffect(() => {
    if (!fullscreen) return;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || document.querySelector('[role="dialog"], [role="alertdialog"], [role="menu"]')) return;
      setFullscreen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = overflow;
      document.removeEventListener("keydown", onKey);
    };
  }, [fullscreen]);

  const editor = usePlateEditor({
    plugins: [
      BoldPlugin,
      ItalicPlugin,
      UnderlinePlugin,
      H1Plugin,
      H2Plugin,
      H3Plugin,
      BlockquotePlugin,
      TrailingBlockPlugin,
      IndentPlugin.configure({
        inject: { targetPlugins: [...KEYS.heading, KEYS.p, KEYS.blockquote] },
      }),
      ListPlugin.configure({
        inject: { targetPlugins: [...KEYS.heading, KEYS.p, KEYS.blockquote] },
      }),
      LinkPlugin.configure({
        render: { node: LinkElement },
        // The cursor can be just after a link, so writing after a link does not extend it.
        rules: { selection: { affinity: "hard" } },
      }),
      MediaEmbedPlugin.configure({
        render: { node: MediaEmbedElement },
      }).extend(() => ({ isVoid: true }) as never),
      ImagePlugin.configure({
        render: { node: ImageElement },
        // A pasted image file is handled by the editor (handleImageData), never kept in the
        // text as a data: address.
        options: { disableUploadInsert: true },
      }).extend(() => ({ isVoid: true }) as never),
    ],
  }) as unknown as EditorInstance;

  const setFromHtml = useCallback(
    (html: string) => {
      skipRef.current = true;
      // Plain text (no tags) is shown as paragraphs; the HTML parser would drop it.
      if (!/<[a-z][^>]*>/i.test(html)) {
        html = html
          .split(/\r?\n/)
          .map(line => `<p>${line.replace(/&(?![a-z#0-9]+;)/gi, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')}</p>`)
          .join('');
      }
      try {
        const deserialized = restoreImageAlts(html, editor.api.html.deserialize({ element: prepareListsForPlate(html) }));
        editor.tf.setValue(deserialized as Value);
      } catch {
        editor.tf.setValue([{ type: "p", children: [{ text: html }] }] as Value);
      }
      onLoadedRef.current?.(serializeToHtml(editor.children as Descendant[]));
      setTimeout(() => (skipRef.current = false), 0);
    },
    [editor]
  );

  useEffect(() => {
    if (value) setFromHtml(value);
    else onLoadedRef.current?.(serializeToHtml(editor.children as Descendant[]));
  }, []);

  useEffect(() => {
    if (value !== lastValueRef.current) {
      lastValueRef.current = value;
      if (value) setFromHtml(value);
    }
  }, [value, setFromHtml]);

const handleChange = useCallback(
  ({ value: v }: { value: Value }) => {
    if (skipRef.current) {
      skipRef.current = false; // clear on the first onChange after a setValue
      return;
    }
    const html = serializeToHtml(v as Descendant[]);
    lastValueRef.current = html;
    onChange(html);
  },
  [onChange]
);

  const addImages = useCallback((files: File[]) => {
    if (files.length === 0) return;
    setImageMessage(null);
    setUploading(count => count + files.length);
    void insertImages(editor as unknown as ImageEditor, files, uploadImage, errors => {
      setUploading(count => count - files.length);
      if (errors.length) setImageMessage(errors.join(" "));
    });
  }, [editor]);

  /** A pasted or dropped image file: uploaded, or refused where images are not uploaded. */
  const handleImageData = useCallback((event: React.ClipboardEvent | React.DragEvent, data: DataTransfer | null) => {
    const files = imageFiles(data);
    // Text with an image (e.g. from a spreadsheet) is pasted as text.
    if (files.length === 0 || data?.getData("text/plain")) return;
    event.preventDefault();
    if (!imageUpload) {
      setImageMessage("Kuvia voi liittää vain teemojen ja projektien kuvauksiin. Voit lisätä kuvan verkko-osoitteella.");
      return;
    }
    addImages(files);
  }, [addImages, imageUpload]);

  const box = (
      <div
        className={fullscreen
          ? "fixed inset-0 z-50 flex flex-col bg-background"
          : "rounded-md border border-input ring-offset-background focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2"}
        {...(fullscreen ? { role: "region", "aria-label": `${label ?? "Teksti"} koko näytössä` } : {})}
      >
        {fullscreen && (
          <div className="flex flex-wrap items-baseline gap-x-3 border-b px-4 py-2" contentEditable={false}>
            <span className="font-semibold">{label ?? "Teksti"}</span>
            <span className="text-sm text-muted-foreground">Teksti on yhtä leveä kuin opiskelijan sivulla. Esc palaa lomakkeeseen.</span>
          </div>
        )}
        <Plate editor={editor as never} onChange={handleChange}>
          <EditorToolbar
            editor={editor}
            onPickImages={imageUpload ? () => fileInputRef.current?.click() : undefined}
            fullscreen={fullscreen}
            onToggleFullscreen={() => setFullscreen(on => !on)}
          />
          {(uploading > 0 || imageMessage) && (
            <div className="flex items-center gap-2 border-b bg-muted/40 px-3 py-1.5 text-sm" contentEditable={false}>
              {uploading > 0
                ? <p role="status" className="flex items-center gap-2 text-muted-foreground"><Loader2 className="size-4 animate-spin" /> Ladataan {uploading === 1 ? "kuvaa" : `${uploading} kuvaa`}... Tallenna vasta, kun lataus on valmis.</p>
                : <p role="alert" className="flex-1 text-destructive">{imageMessage}</p>}
              {uploading === 0 && (
                <button type="button" className="ml-auto rounded p-0.5 text-muted-foreground hover:bg-muted" aria-label="Sulje ilmoitus" onClick={() => setImageMessage(null)}>
                  <X className="size-4" />
                </button>
              )}
            </div>
          )}
          {imageUpload && (
            <input
              ref={fileInputRef}
              type="file"
              accept={ACCEPTED_IMAGE_TYPES.join(",")}
              multiple
              hidden
              data-testid="editor-image-input"
              onChange={e => {
                addImages(imageFiles(e.target));
                e.target.value = "";
              }}
            />
          )}
          {fullscreen ? (
            // The width of the student's theme and project page (max-w-4xl), so the text wraps as there.
            <div className="min-h-0 flex-1 overflow-y-auto">
              <PlateContent
                onPaste={event => handleImageData(event, event.clipboardData)}
                onDrop={event => handleImageData(event, event.dataTransfer)}
                placeholder="Kirjoita tähän..."
                className="rich-text mx-auto min-h-full w-full max-w-4xl px-6 py-4 focus-visible:outline-none"
                autoFocus
              />
            </div>
          ) : (
            <PlateContent
              onPaste={event => handleImageData(event, event.clipboardData)}
              onDrop={event => handleImageData(event, event.dataTransfer)}
              placeholder="Kirjoita tähän..."
              className="rich-text px-3 py-2 focus-visible:outline-none overflow-y-auto"
              style={{ minHeight: height, maxHeight }}
            />
          )}
        </Plate>
      </div>
  );

  return (
    <div className="mb-4">
      {label && <Label className="mb-2 block">{label}</Label>}
      {/* On top of everything, also of a form's scroll box. */}
      {fullscreen ? createPortal(box, document.body) : box}
    </div>
  );
};

export default PlateEditor;