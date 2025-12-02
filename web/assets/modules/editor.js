import { Editor } from 'https://esm.sh/@tiptap/core';
import StarterKit from 'https://esm.sh/@tiptap/starter-kit';
import BubbleMenu from 'https://esm.sh/@tiptap/extension-bubble-menu';
import Focus from 'https://esm.sh/@tiptap/extension-focus';
import { Markdown } from 'https://esm.sh/tiptap-markdown';
import Link from 'https://esm.sh/@tiptap/extension-link';
import { EditorFocus } from './editor-focus.js';

export class EditorManager {
    constructor(options) {
        this.editor = null;
        this.options = options || {};
        this.isSourceMode = false;

        // DOM Elements
        this.tiptapEl = document.getElementById('tiptap-editor');
        this.markdownEl = document.getElementById('markdown-editor');
        this.bubbleMenuEl = document.getElementById('bubble-menu');
        this.toggleBtn = document.getElementById('toggle-mode-btn');

        this.onUpdate = null;
        this.onFocus = null;
        this.setupBubbleMenuListeners();
    }

    init(onUpdate, onFocus, content = '', editable = true) {
        if (onUpdate) this.onUpdate = onUpdate;
        if (onFocus) this.onFocus = onFocus;

        if (this.editor) return;

        this.editor = new Editor({
            element: this.tiptapEl,
            extensions: [
                StarterKit,
                Markdown,
                Link.configure({
                    openOnClick: false,
                    autolink: true,
                }),
                Focus.configure({
                    className: 'has-focus',
                    mode: 'all',
                }),
                EditorFocus,
                BubbleMenu.configure({
                    element: this.bubbleMenuEl,
                    shouldShow: ({ editor, view, state, oldState, from, to }) => {
                        // Only show when there's a text selection
                        return from !== to;
                    },
                }),
            ],
            content: content,
            editable: editable,
            editorProps: {
                handleClick: (view, pos, event) => {
                    // If in edit mode, prevent links from opening
                    if (this.editor && this.editor.isEditable && event.target.closest('a')) {
                        return true; // Prevent default browser behavior (navigation)
                    }
                    return false;
                }
            },
            onUpdate: () => {
                if (this.onUpdate) this.onUpdate();
            },
            onFocus: () => {
                if (this.onFocus) this.onFocus();
            },
        });
    }

    setupBubbleMenuListeners() {
        document.getElementById('bm-bold')?.addEventListener('click', () => this.editor.chain().focus().toggleBold().run());
        document.getElementById('bm-italic')?.addEventListener('click', () => this.editor.chain().focus().toggleItalic().run());
        document.getElementById('bm-h1')?.addEventListener('click', () => this.editor.chain().focus().toggleHeading({ level: 1 }).run());
        document.getElementById('bm-h2')?.addEventListener('click', () => this.editor.chain().focus().toggleHeading({ level: 2 }).run());
    }

    setContent(content) {
        if (this.isSourceMode) {
            this.markdownEl.value = content;
        } else {
            this.editor.commands.setContent(content);
        }
    }

    reset(content, editable = true) {
        this.destroy();
        this.init(null, null, content, editable);
    }

    setEditable(editable) {
        if (this.editor) {
            this.editor.setEditable(editable);
        }
        if (this.markdownEl) {
            this.markdownEl.readOnly = !editable;
        }
    }

    isEditable() {
        return this.editor ? this.editor.isEditable : false;
    }

    getContent() {
        if (this.isSourceMode) {
            return this.markdownEl.value;
        } else {
            return this.editor.storage.markdown.getMarkdown();
        }
    }

    toggleSourceMode() {
        if (this.isSourceMode) {
            // Switch to Visual Mode
            const markdown = this.markdownEl.value;
            this.editor.commands.setContent(markdown);

            this.tiptapEl.style.display = 'block';
            this.bubbleMenuEl.style.display = 'flex';
            this.markdownEl.style.display = 'none';
            if (this.toggleBtn) this.toggleBtn.textContent = 'Source';
            this.isSourceMode = false;
        } else {
            // Switch to Source Mode
            const markdown = this.editor.storage.markdown.getMarkdown();
            this.markdownEl.value = markdown;

            this.tiptapEl.style.display = 'none';
            this.bubbleMenuEl.style.display = 'none';
            this.markdownEl.style.display = 'block';
            if (this.toggleBtn) this.toggleBtn.textContent = 'Visual';
            this.isSourceMode = true;
        }
    }

    destroy() {
        if (this.editor) {
            // Ensure bubble menu is not lost during destroy if Tiptap moved it inside the editor
            if (this.bubbleMenuEl && this.tiptapEl && this.tiptapEl.parentNode) {
                this.tiptapEl.parentNode.appendChild(this.bubbleMenuEl);
            }

            this.editor.destroy();
            this.editor = null;
        }
    }
}
