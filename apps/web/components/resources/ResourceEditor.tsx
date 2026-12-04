"use client";

import { useEditor, EditorContent, type Editor, type JSONContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Link from "@tiptap/extension-link";
import Placeholder from "@tiptap/extension-placeholder";
import Image from "@tiptap/extension-image";
import TextStyle from "@tiptap/extension-text-style";
import Color from "@tiptap/extension-color";
import Highlight from "@tiptap/extension-highlight";
import { Bold, Italic, List, ListOrdered, Heading2, Quote, Palette, Highlighter } from "lucide-react";
import type { TipTapDocument } from "@mogoj/shared";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/shared/Popover";
import { cn } from "@/lib/utils";
import { HIGHLIGHT_COLORS, TEXT_COLORS } from "@/lib/colors";

interface ResourceEditorProps {
  content: TipTapDocument | null;
  onChange: (doc: TipTapDocument) => void;
  placeholder?: string;
  /** Writing-focused: no frame, a slim toolbar (the journal). */
  bare?: boolean;
  /** false renders the document read-only, with no toolbar (Logbook's reading view). */
  editable?: boolean;
  onBlur?: () => void;
}

export function ResourceEditor({ content, onChange, placeholder = "Start writing…", bare = false, editable = true, onBlur }: ResourceEditorProps) {
  const editor = useEditor({
    extensions: [
      StarterKit,
      Link.configure({ openOnClick: false }),
      Image,
      Placeholder.configure({ placeholder }),
      TextStyle,
      Color,
      Highlight.configure({ multicolor: true }),
    ],
    content: (content ?? { type: "doc", content: [{ type: "paragraph" }] }) as unknown as JSONContent,
    immediatelyRender: false,
    editable,
    onUpdate: ({ editor }) => {
      onChange(editor.getJSON() as TipTapDocument);
    },
    onBlur: () => onBlur?.(),
    editorProps: {
      attributes: {
        class: bare
          ? // Placeholder styling scoped to the journal so empty Resource pages keep their current look
            `prose prose-invert max-w-none ${editable ? "min-h-40" : ""} text-[15px] leading-7 text-foreground focus:outline-none [&_p.is-editor-empty:first-child]:before:pointer-events-none [&_p.is-editor-empty:first-child]:before:float-left [&_p.is-editor-empty:first-child]:before:h-0 [&_p.is-editor-empty:first-child]:before:text-muted-foreground [&_p.is-editor-empty:first-child]:before:content-[attr(data-placeholder)]`
          : "prose prose-sm prose-invert max-w-none min-h-64 text-foreground focus:outline-none",
      },
    },
  });

  if (!editor) return null;
  if (!editable) return <EditorContent editor={editor} />;
  if (bare) {
    return (
      <div>
        <Toolbar editor={editor} className="-mx-1 mb-3 flex-wrap border-b border-white/[0.06] pb-2" />
        <EditorContent editor={editor} />
      </div>
    );
  }

  return (
    <div className="glass rounded-2xl">
      <Toolbar editor={editor} className="border-b border-border p-2" />
      <div className="p-4">
        <EditorContent editor={editor} />
      </div>
    </div>
  );
}

function Toolbar({ editor, className }: { editor: Editor; className?: string }) {
  return (
    <div className={cn("flex items-center gap-1", className)}>
      <ToolbarButton label="Bold" active={editor.isActive("bold")} onClick={() => editor.chain().focus().toggleBold().run()}>
        <Bold className="h-4 w-4" />
      </ToolbarButton>
      <ToolbarButton label="Italic" active={editor.isActive("italic")} onClick={() => editor.chain().focus().toggleItalic().run()}>
        <Italic className="h-4 w-4" />
      </ToolbarButton>
      <ToolbarButton label="Heading"
        active={editor.isActive("heading", { level: 2 })}
        onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
      >
        <Heading2 className="h-4 w-4" />
      </ToolbarButton>
      <ToolbarButton label="Bullet list"
        active={editor.isActive("bulletList")}
        onClick={() => editor.chain().focus().toggleBulletList().run()}
      >
        <List className="h-4 w-4" />
      </ToolbarButton>
      <ToolbarButton label="Numbered list"
        active={editor.isActive("orderedList")}
        onClick={() => editor.chain().focus().toggleOrderedList().run()}
      >
        <ListOrdered className="h-4 w-4" />
      </ToolbarButton>
      <ToolbarButton label="Quote"
        active={editor.isActive("blockquote")}
        onClick={() => editor.chain().focus().toggleBlockquote().run()}
      >
        <Quote className="h-4 w-4" />
      </ToolbarButton>

      <div className="mx-1 h-4 w-px shrink-0 bg-border" />

      <Popover>
        <PopoverTrigger asChild>
          <ToolbarButton label="Text color" active={editor.isActive("textStyle")}>
            <Palette className="h-4 w-4" />
          </ToolbarButton>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-auto p-2">
          <div className="grid grid-cols-4 gap-1">
            <button
              type="button"
              onClick={() => editor.chain().focus().unsetColor().run()}
              className="flex h-5 w-5 items-center justify-center rounded-full border border-border text-[9px] text-muted-foreground transition-colors hover:border-foreground/40"
              aria-label="Default color"
            >
              ×
            </button>
            {TEXT_COLORS.map((c) => (
              <button
                key={c.value}
                type="button"
                onClick={() => editor.chain().focus().setColor(c.value).run()}
                className="h-5 w-5 rounded-full border border-border/60 transition-colors hover:border-foreground/40"
                style={{ backgroundColor: c.value }}
                aria-label={c.label}
              />
            ))}
          </div>
        </PopoverContent>
      </Popover>

      <Popover>
        <PopoverTrigger asChild>
          <ToolbarButton label="Highlight" active={editor.isActive("highlight")}>
            <Highlighter className="h-4 w-4" />
          </ToolbarButton>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-auto p-2">
          <div className="grid grid-cols-4 gap-1">
            <button
              type="button"
              onClick={() => editor.chain().focus().unsetHighlight().run()}
              className="flex h-5 w-5 items-center justify-center rounded-full border border-border text-[9px] text-muted-foreground transition-colors hover:border-foreground/40"
              aria-label="No highlight"
            >
              ×
            </button>
            {HIGHLIGHT_COLORS.map((c) => (
              <button
                key={c.value}
                type="button"
                onClick={() => editor.chain().focus().setHighlight({ color: c.value }).run()}
                className="h-5 w-5 rounded-full border border-border/60 transition-colors hover:border-foreground/40"
                style={{ backgroundColor: c.value }}
                aria-label={c.label}
              />
            ))}
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
}

function ToolbarButton({
  label,
  active,
  onClick,
  children,
}: {
  label: string;
  active: boolean;
  onClick?: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={active}
      title={label}
      onClick={onClick}
      className={cn(
        "flex h-8 w-8 items-center justify-center rounded-md p-1 text-muted-foreground hover:bg-accent hover:text-accent-foreground",
        active && "bg-accent text-accent-foreground",
      )}
    >
      {children}
    </button>
  );
}
