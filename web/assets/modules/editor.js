// SECURITY NOTE: These external dependencies are loaded from esm.sh CDN
// For production environments, it's recommended to:
// 1. Bundle dependencies locally using a build tool (Vite, Webpack, etc.)
// 2. Use package.json + npm/yarn to manage and verify dependencies
// 3. Implement Subresource Integrity (SRI) for any remaining external resources
// Current CDN approach is convenient for development but poses supply chain risks

// Pinned versions for better security (prevents automatic updates)
import { Editor } from 'https://esm.sh/@tiptap/core@2.1.13';
import StarterKit from 'https://esm.sh/@tiptap/starter-kit@2.1.13';
import BubbleMenu from 'https://esm.sh/@tiptap/extension-bubble-menu@2.1.13';
import Focus from 'https://esm.sh/@tiptap/extension-focus@2.1.13';
import { Markdown } from 'https://esm.sh/tiptap-markdown@0.8.2';
import Link from 'https://esm.sh/@tiptap/extension-link@2.1.13';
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
        this.titleEl = document.getElementById('note-title');

        this.onUpdate = null;
        this.onFocus = null;
        this.onEnterEditMode = null;
        this.onExitEditMode = null;
        this.setupBubbleMenuListeners();
        this.setupDoubleClickModeToggle();
    }

    init(onUpdate, onFocus, content = '', editable = true, { onEnterEditMode = null, onExitEditMode = null } = {}) {
        if (onUpdate) this.onUpdate = onUpdate;
        if (onFocus) this.onFocus = onFocus;
        if (onEnterEditMode) this.onEnterEditMode = onEnterEditMode;
        if (onExitEditMode) this.onExitEditMode = onExitEditMode;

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

    setupDoubleClickModeToggle() {
        document.addEventListener('dblclick', (event) => {
            if (!this.editor) return;

            // Check if double-click was inside the editable content area (title or editor)
            const isInsideEditableArea = this.tiptapEl?.contains(event.target) ||
                                         this.markdownEl?.contains(event.target) ||
                                         this.titleEl?.contains(event.target) ||
                                         event.target === this.titleEl;

            // Ignore clicks on bubble menu (shouldn't toggle mode)
            const isOnBubbleMenu = this.bubbleMenuEl?.contains(event.target);
            if (isOnBubbleMenu) return;

            if (isInsideEditableArea) {
                // Double-click inside → enter edit mode (if not already editing)
                if (!this.editor.isEditable) {
                    this.setEditable(true);
                    if (this.onEnterEditMode) this.onEnterEditMode();
                }
            } else {
                // Double-click outside → exit edit mode (if currently editing)
                if (this.editor.isEditable) {
                    this.setEditable(false);
                    if (this.onExitEditMode) this.onExitEditMode();
                }
            }
        });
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
