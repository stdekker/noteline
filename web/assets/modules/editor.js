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

// LocalStorage key for editor mode preference
const EDITOR_MODE_KEY = 'noteline_editorMode';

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
        this.menuSourceBtn = document.getElementById('menu-source-btn');
        this.titleEl = document.getElementById('note-title');

        this.onUpdate = null;
        this.onFocus = null;
        this.onEnterEditMode = null;
        this.onExitEditMode = null;

        // Link modal elements
        this.linkModal = document.getElementById('link-modal');
        this.linkModalOverlay = document.getElementById('link-modal-overlay');
        this.linkUrlInput = document.getElementById('link-url');
        this.linkTextInput = document.getElementById('link-text');
        this.linkSaveBtn = document.getElementById('link-save-btn');
        this.linkCancelBtn = document.getElementById('link-cancel-btn');
        this.linkRemoveBtn = document.getElementById('link-remove-btn');

        // Store selection state when opening link modal
        this.savedSelection = null;

        this.setupBubbleMenuListeners();
        this.setupLinkModalListeners();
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
        document.getElementById('bm-link')?.addEventListener('click', () => this.openLinkModal());
    }

    setupLinkModalListeners() {
        // Save link
        this.linkSaveBtn?.addEventListener('click', () => this.saveLink());

        // Cancel
        this.linkCancelBtn?.addEventListener('click', () => this.closeLinkModal());
        this.linkModalOverlay?.addEventListener('click', () => this.closeLinkModal());

        // Remove link
        this.linkRemoveBtn?.addEventListener('click', () => this.removeLink());

        // Handle Enter key in inputs
        this.linkUrlInput?.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                this.saveLink();
            } else if (e.key === 'Escape') {
                this.closeLinkModal();
            }
        });

        this.linkTextInput?.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                this.saveLink();
            } else if (e.key === 'Escape') {
                this.closeLinkModal();
            }
        });
    }

    openLinkModal() {
        if (!this.editor) return;

        // Save the current selection before opening modal
        const { from, to } = this.editor.state.selection;
        this.savedSelection = { from, to };

        // Get selected text
        const selectedText = this.editor.state.doc.textBetween(from, to, ' ');

        // Check if there's an existing link
        const linkMark = this.editor.getAttributes('link');
        const existingUrl = linkMark.href || '';

        // Populate the modal
        this.linkUrlInput.value = existingUrl;
        this.linkTextInput.value = selectedText;

        // Show/hide remove button based on whether there's an existing link
        if (existingUrl) {
            this.linkRemoveBtn.classList.add('is-visible');
        } else {
            this.linkRemoveBtn.classList.remove('is-visible');
        }

        // Show modal
        this.linkModal.classList.add('is-active');
        this.linkModalOverlay.classList.add('is-active');

        // Focus URL input
        setTimeout(() => this.linkUrlInput.focus(), 50);
    }

    closeLinkModal() {
        this.linkModal.classList.remove('is-active');
        this.linkModalOverlay.classList.remove('is-active');

        // Clear inputs
        this.linkUrlInput.value = '';
        this.linkTextInput.value = '';

        // Restore focus to editor
        if (this.editor && this.savedSelection) {
            this.editor.chain()
                .focus()
                .setTextSelection(this.savedSelection)
                .run();
        }

        this.savedSelection = null;
    }

    saveLink() {
        if (!this.editor || !this.savedSelection) return;

        const url = this.linkUrlInput.value.trim();
        const text = this.linkTextInput.value.trim();

        if (!url) {
            this.closeLinkModal();
            return;
        }

        const { from, to } = this.savedSelection;

        // Restore selection
        this.editor.chain().focus().setTextSelection({ from, to }).run();

        // Get the original selected text
        const originalText = this.editor.state.doc.textBetween(from, to, ' ');

        if (text && text !== originalText) {
            // User changed the text - delete selection and insert new text with link
            this.editor.chain()
                .focus()
                .deleteSelection()
                .insertContent({
                    type: 'text',
                    text: text,
                    marks: [{ type: 'link', attrs: { href: url } }]
                })
                .run();
        } else {
            // Just apply/update the link to existing text
            this.editor.chain()
                .focus()
                .extendMarkRange('link')
                .setLink({ href: url })
                .run();
        }

        this.closeLinkModal();
    }

    removeLink() {
        if (!this.editor || !this.savedSelection) return;

        const { from, to } = this.savedSelection;

        // Restore selection and remove link
        this.editor.chain()
            .focus()
            .setTextSelection({ from, to })
            .extendMarkRange('link')
            .unsetLink()
            .run();

        this.closeLinkModal();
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
        // Ensure bubble menu is visible for visual mode (in case we were in source mode)
        if (this.bubbleMenuEl) {
            this.bubbleMenuEl.style.display = 'flex';
        }
        // Reset source mode flag and UI
        if (this.isSourceMode) {
            this.isSourceMode = false;
            this.tiptapEl.style.display = 'block';
            this.markdownEl.style.display = 'none';
        }
        // Reset button text to default (will be updated by applySavedEditorMode if needed)
        this.updateModeButtons(false);
        
        this.init(null, null, content, editable);
        
        // Apply user's saved editor mode preference
        this.applySavedEditorMode();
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
            this.updateModeButtons(false);
            this.isSourceMode = false;
        } else {
            // Switch to Source Mode
            const markdown = this.editor.storage.markdown.getMarkdown();
            this.markdownEl.value = markdown;

            this.tiptapEl.style.display = 'none';
            this.bubbleMenuEl.style.display = 'none';
            this.markdownEl.style.display = 'block';
            this.updateModeButtons(true);
            this.isSourceMode = true;
        }

        // Save preference to localStorage
        localStorage.setItem(EDITOR_MODE_KEY, this.isSourceMode ? 'markdown' : 'visual');
    }

    updateModeButtons(isMarkdownMode) {
        // Desktop button shows what you'll switch TO
        if (this.toggleBtn) {
            this.toggleBtn.textContent = isMarkdownMode ? 'Visual' : 'Markdown';
        }
        // Menu button shows what you'll switch TO
        if (this.menuSourceBtn) {
            this.menuSourceBtn.textContent = isMarkdownMode ? 'Visual' : 'Markdown';
        }
    }

    // Apply saved editor mode preference
    applySavedEditorMode() {
        const savedMode = localStorage.getItem(EDITOR_MODE_KEY);
        if (savedMode === 'markdown' && !this.isSourceMode) {
            this.toggleSourceMode();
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
