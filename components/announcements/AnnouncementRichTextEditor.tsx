"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { Node, mergeAttributes } from "@tiptap/core"
import { useEditor, EditorContent, NodeViewWrapper, ReactNodeViewRenderer, type Editor } from "@tiptap/react"
import type { NodeViewProps } from "@tiptap/react"
import StarterKit from "@tiptap/starter-kit"
import Underline from "@tiptap/extension-underline"
import Link from "@tiptap/extension-link"
import Highlight from "@tiptap/extension-highlight"
import TextAlign from "@tiptap/extension-text-align"
import Placeholder from "@tiptap/extension-placeholder"
import HorizontalRule from "@tiptap/extension-horizontal-rule"
import { Table } from "@tiptap/extension-table"
import { TableRow } from "@tiptap/extension-table-row"
import { TableCell } from "@tiptap/extension-table-cell"
import { TableHeader } from "@tiptap/extension-table-header"
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  ImagePlus,
  Heading1,
  Heading2,
  Heading3,
  Highlighter,
  Italic,
  Link2,
  Link2Off,
  List,
  ListOrdered,
  Minus,
  Quote,
  Redo2,
  Strikethrough,
  Table as TableIcon,
  Underline as UnderlineIcon,
  Undo2,
  Maximize2,
  Minimize2,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"
import "./announcement-editor.css"

type AnnouncementRichTextEditorProps = {
  value: string
  onChange: (html: string) => void
  disabled?: boolean
  placeholder?: string
  className?: string
  defaultExpanded?: boolean
  /** Upload an image and return its URL. Independent of the project file-upload setting. */
  onInsertImage?: (file: File) => Promise<string | null>
}

function FigureNodeView({ node, updateAttributes, deleteNode }: NodeViewProps) {
  const label = String(node.attrs.label || "")
  return (
    <NodeViewWrapper className="cc-report-figure" data-report-figure="1">
      <img src={String(node.attrs.src || "")} alt={label || "Figure"} />
      <label>
        <span>Label</span>
        <input
          value={label}
          placeholder="Name this image"
          onChange={(event) => updateAttributes({ label: event.target.value })}
        />
      </label>
      <button type="button" onClick={deleteNode}>
        Remove
      </button>
    </NodeViewWrapper>
  )
}

const ReportFigure = Node.create({
  name: "reportFigure",
  group: "block",
  atom: true,
  draggable: true,
  addAttributes() {
    return {
      src: { default: null },
      label: { default: "" },
    }
  },
  parseHTML() {
    return [
      {
        tag: "figure[data-report-figure]",
        getAttrs: (element) => {
          const node = element as HTMLElement
          return {
            src: node.querySelector("img")?.getAttribute("src"),
            label: node.querySelector("figcaption")?.textContent || "",
          }
        },
      },
    ]
  },
  renderHTML({ HTMLAttributes }) {
    const label = String(HTMLAttributes.label || "")
    return [
      "figure",
      mergeAttributes(HTMLAttributes, { "data-report-figure": "1", class: "cc-report-figure" }),
      ["img", { src: HTMLAttributes.src, alt: label || "Figure" }],
      ["figcaption", {}, label],
    ]
  },
  addNodeView() {
    return ReactNodeViewRenderer(FigureNodeView)
  },
})

function ToolbarButton({
  label,
  active,
  disabled,
  onClick,
  children,
}: {
  label: string
  active?: boolean
  disabled?: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          disabled={disabled}
          onClick={onClick}
          className={cn(
            "h-8 w-8 shrink-0 rounded-md",
            active && "bg-rose-100 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300",
          )}
          aria-label={label}
        >
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent side="bottom" className="text-xs">
        {label}
      </TooltipContent>
    </Tooltip>
  )
}

function EditorToolbar({
  editor,
  disabled,
  isExpanded,
  onToggleExpand,
  onInsertImage,
}: {
  editor: Editor | null
  disabled?: boolean
  isExpanded?: boolean
  onToggleExpand?: () => void
  onInsertImage?: (file: File) => Promise<string | null>
}) {
  const fileRef = useRef<HTMLInputElement>(null)
  const [inserting, setInserting] = useState(false)
  const [insertError, setInsertError] = useState<string | null>(null)

  const insertImage = useCallback(
    async (file: File | undefined) => {
      if (!editor || !file || !onInsertImage) return
      setInserting(true)
      setInsertError(null)
      try {
        const url = await onInsertImage(file)
        if (!url) {
          setInsertError("Could not add that image.")
          return
        }
        const suggested =
          file.name
            .replace(/\.[^.]+$/, "")
            .replace(/[_-]+/g, " ")
            .trim() || "Figure"
        editor
          .chain()
          .focus()
          .insertContent({
            type: "reportFigure",
            attrs: { src: url, label: suggested },
          })
          .run()
      } catch (err) {
        setInsertError(err instanceof Error ? err.message : "Could not add that image.")
      } finally {
        setInserting(false)
      }
    },
    [editor, onInsertImage],
  )

  const [linkUrl, setLinkUrl] = useState<string | null>(null)
  const [invalidLink, setInvalidLink] = useState(false)
  const setLink = () => {
    setInvalidLink(false)
    setLinkUrl(editor?.getAttributes("link").href ?? "")
  }
  const applyLink = () => {
    const href = linkUrl?.trim() ?? ""
    if (!editor || !/^(https?:\/\/|mailto:|tel:)/i.test(href) || !URL.canParse(href)) {
      setInvalidLink(true)
      return
    }
    const chain = editor.chain().focus()
    if (editor.state.selection.empty && !editor.isActive("link")) {
      chain.insertContent({ type: "text", text: href, marks: [{ type: "link", attrs: { href } }] }).run()
    } else {
      chain.extendMarkRange("link").setLink({ href }).run()
    }
    setLinkUrl(null)
  }

  if (!editor) return null

  return (
    <TooltipProvider delayDuration={300}>
      <div className="flex flex-wrap items-center gap-0.5 rounded-t-xl border border-b-0 border-slate-200 bg-slate-50/90 p-1.5 dark:border-slate-700 dark:bg-slate-900/60">
        <ToolbarButton
          label="Undo"
          disabled={disabled || !editor.can().undo()}
          onClick={() => editor.chain().focus().undo().run()}
        >
          <Undo2 className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton
          label="Redo"
          disabled={disabled || !editor.can().redo()}
          onClick={() => editor.chain().focus().redo().run()}
        >
          <Redo2 className="h-4 w-4" />
        </ToolbarButton>

        <Separator orientation="vertical" className="mx-1 h-7" />

        <ToolbarButton
          label="Heading 1"
          active={editor.isActive("heading", { level: 1 })}
          disabled={disabled}
          onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}
        >
          <Heading1 className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton
          label="Heading 2"
          active={editor.isActive("heading", { level: 2 })}
          disabled={disabled}
          onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
        >
          <Heading2 className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton
          label="Heading 3"
          active={editor.isActive("heading", { level: 3 })}
          disabled={disabled}
          onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
        >
          <Heading3 className="h-4 w-4" />
        </ToolbarButton>

        <Separator orientation="vertical" className="mx-1 h-7" />

        <ToolbarButton
          label="Bold"
          active={editor.isActive("bold")}
          disabled={disabled}
          onClick={() => editor.chain().focus().toggleBold().run()}
        >
          <Bold className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton
          label="Italic"
          active={editor.isActive("italic")}
          disabled={disabled}
          onClick={() => editor.chain().focus().toggleItalic().run()}
        >
          <Italic className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton
          label="Underline"
          active={editor.isActive("underline")}
          disabled={disabled}
          onClick={() => editor.chain().focus().toggleUnderline().run()}
        >
          <UnderlineIcon className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton
          label="Strikethrough"
          active={editor.isActive("strike")}
          disabled={disabled}
          onClick={() => editor.chain().focus().toggleStrike().run()}
        >
          <Strikethrough className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton
          label="Highlight"
          active={editor.isActive("highlight")}
          disabled={disabled}
          onClick={() => editor.chain().focus().toggleHighlight().run()}
        >
          <Highlighter className="h-4 w-4" />
        </ToolbarButton>

        <Separator orientation="vertical" className="mx-1 h-7" />

        <ToolbarButton
          label="Align left"
          active={editor.isActive({ textAlign: "left" })}
          disabled={disabled}
          onClick={() => editor.chain().focus().setTextAlign("left").run()}
        >
          <AlignLeft className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton
          label="Align center"
          active={editor.isActive({ textAlign: "center" })}
          disabled={disabled}
          onClick={() => editor.chain().focus().setTextAlign("center").run()}
        >
          <AlignCenter className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton
          label="Align right"
          active={editor.isActive({ textAlign: "right" })}
          disabled={disabled}
          onClick={() => editor.chain().focus().setTextAlign("right").run()}
        >
          <AlignRight className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton
          label="Justify"
          active={editor.isActive({ textAlign: "justify" })}
          disabled={disabled}
          onClick={() => editor.chain().focus().setTextAlign("justify").run()}
        >
          <AlignJustify className="h-4 w-4" />
        </ToolbarButton>

        <Separator orientation="vertical" className="mx-1 h-7" />

        <ToolbarButton
          label="Bullet list"
          active={editor.isActive("bulletList")}
          disabled={disabled}
          onClick={() => editor.chain().focus().toggleBulletList().run()}
        >
          <List className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton
          label="Numbered list"
          active={editor.isActive("orderedList")}
          disabled={disabled}
          onClick={() => editor.chain().focus().toggleOrderedList().run()}
        >
          <ListOrdered className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton
          label="Block quote"
          active={editor.isActive("blockquote")}
          disabled={disabled}
          onClick={() => editor.chain().focus().toggleBlockquote().run()}
        >
          <Quote className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton
          label="Divider"
          disabled={disabled}
          onClick={() => editor.chain().focus().setHorizontalRule().run()}
        >
          <Minus className="h-4 w-4" />
        </ToolbarButton>

        <Separator orientation="vertical" className="mx-1 h-7" />

        <ToolbarButton label="Insert link" active={editor.isActive("link")} disabled={disabled} onClick={setLink}>
          <Link2 className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton
          label="Remove link"
          disabled={disabled || !editor.isActive("link")}
          onClick={() => editor.chain().focus().unsetLink().run()}
        >
          <Link2Off className="h-4 w-4" />
        </ToolbarButton>

        <Separator orientation="vertical" className="mx-1 h-7" />

        <ToolbarButton
          label="Insert table"
          disabled={disabled}
          onClick={() => editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()}
        >
          <TableIcon className="h-4 w-4" />
        </ToolbarButton>
        {editor.isActive("table") ? (
          <>
            <ToolbarButton
              label="Add row below"
              disabled={disabled}
              onClick={() => editor.chain().focus().addRowAfter().run()}
            >
              <span className="text-[10px] font-bold">+R</span>
            </ToolbarButton>
            <ToolbarButton
              label="Add column right"
              disabled={disabled}
              onClick={() => editor.chain().focus().addColumnAfter().run()}
            >
              <span className="text-[10px] font-bold">+C</span>
            </ToolbarButton>
            <ToolbarButton
              label="Delete table"
              disabled={disabled}
              onClick={() => editor.chain().focus().deleteTable().run()}
            >
              <span className="text-[10px] font-bold text-red-600">⊘</span>
            </ToolbarButton>
          </>
        ) : null}

        {onInsertImage ? (
          <>
            <Separator orientation="vertical" className="mx-1 h-7" />
            <input
              ref={fileRef}
              type="file"
              accept="image/*,.heic,.heif,.jpg,.jpeg,.png,.webp,.gif"
              className="fixed left-0 top-0 h-px w-px opacity-0"
              onChange={(event) => {
                const file = event.target.files?.[0]
                event.target.value = ""
                void insertImage(file)
              }}
            />
            <ToolbarButton
              label={inserting ? "Uploading image" : "Insert image"}
              disabled={disabled || inserting}
              onClick={() => fileRef.current?.click()}
            >
              <ImagePlus className="h-4 w-4" />
            </ToolbarButton>
            {insertError ? <span className="px-1 text-xs text-red-600">{insertError}</span> : null}
          </>
        ) : null}

        {onToggleExpand ? (
          <>
            <Separator orientation="vertical" className="mx-1 h-7" />
            <ToolbarButton
              label={isExpanded ? "Collapse editor" : "Expand editor"}
              active={isExpanded}
              disabled={disabled}
              onClick={onToggleExpand}
            >
              {isExpanded ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
            </ToolbarButton>
          </>
        ) : null}
      </div>
      {linkUrl !== null && (
        <div className="flex flex-wrap items-center gap-2 border-x border-t p-2 text-sm">
          <input
            autoFocus
            aria-label="Link URL"
            placeholder="https://…"
            value={linkUrl}
            disabled={disabled}
            className="min-w-0 flex-1 rounded-lg border bg-transparent px-2 py-1.5"
            onChange={(e) => {
              setLinkUrl(e.target.value)
              setInvalidLink(false)
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault()
                applyLink()
              }
              if (e.key === "Escape") {
                e.stopPropagation()
                setLinkUrl(null)
              }
            }}
          />
          <button className="px-2 font-medium" type="button" disabled={disabled} onClick={applyLink}>
            Apply link
          </button>
          <button className="px-2" type="button" onClick={() => setLinkUrl(null)}>
            Cancel link
          </button>
          {invalidLink && (
            <p className="w-full text-red-600" role="alert">
              Enter a full web, mailto or telephone URL.
            </p>
          )}
        </div>
      )}
    </TooltipProvider>
  )
}

export function AnnouncementRichTextEditor({
  value,
  onChange,
  disabled = false,
  placeholder = "Write your announcement… Use the toolbar for headings, lists, tables, links, and alignment.",
  className,
  defaultExpanded = false,
  onInsertImage,
}: AnnouncementRichTextEditorProps) {
  const [isExpanded, setIsExpanded] = useState(defaultExpanded)

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
        horizontalRule: false,
        link: false,
        underline: false,
      }),
      Underline,
      ReportFigure,
      Highlight,
      HorizontalRule,
      Link.configure({
        openOnClick: false,
        autolink: true,
        linkOnPaste: true,
        HTMLAttributes: {
          rel: "noopener noreferrer",
          target: "_blank",
          class: "text-rose-600 underline underline-offset-2",
        },
      }),
      TextAlign.configure({
        types: ["heading", "paragraph"],
      }),
      Table.configure({ resizable: true }),
      TableRow,
      TableHeader,
      TableCell,
      Placeholder.configure({ placeholder }),
    ],
    content: value || "",
    editable: !disabled,
    editorProps: {
      attributes: {
        class:
          "prose prose-slate dark:prose-invert max-w-none focus:outline-none text-base text-slate-800 dark:text-slate-100",
      },
    },
    onUpdate: ({ editor: ed }) => {
      onChange(ed.getHTML())
    },
  })

  useEffect(() => {
    if (!editor) return
    const current = editor.getHTML()
    if (value !== current) {
      editor.commands.setContent(value || "", { emitUpdate: false })
    }
  }, [editor, value])

  useEffect(() => {
    if (!editor) return
    editor.setEditable(!disabled)
  }, [editor, disabled])

  return (
    <div className={cn("announcement-editor overflow-hidden rounded-xl", className)}>
      <EditorToolbar
        editor={editor}
        disabled={disabled}
        isExpanded={isExpanded}
        onToggleExpand={() => setIsExpanded((prev) => !prev)}
        onInsertImage={onInsertImage}
      />
      <div
        className={cn(
          "rounded-b-xl border border-t-0 border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-950/40",
          disabled && "opacity-60 pointer-events-none",
        )}
      >
        <EditorContent
          editor={editor}
          className={cn(isExpanded ? "announcement-editor-expanded" : "announcement-editor-compact")}
        />
      </div>
    </div>
  )
}
