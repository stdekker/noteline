// Noteline - Frontend JavaScript
import * as API from './modules/api.js';
import { EditorManager } from './modules/editor.js';
import { UIManager } from './modules/ui.js';
import { ShortcutsManager } from './modules/shortcuts.js';
import { KeyboardHandler } from './modules/keyboard-handler.js';
import { CaretCentering } from './modules/editor-focus.js';
import { debounce } from './modules/utils.js';

// LocalStorage key for remembering last edited note
const LAST_NOTE_ID_KEY = 'noteline_lastNoteId';

class NotelineApp {
    constructor() {
        this.currentNote = null;
        this.notes = [];
        this.autosaveTimer = null;
        this.isSaving = false;
        this.isLoadingNote = false;

        this.ui = new UIManager();
        this.editorManager = new EditorManager();
        this.shortcuts = new ShortcutsManager();
        this.keyboardHandler = new KeyboardHandler();
        this.caretCentering = new CaretCentering();

        this.init();
    }

    async init() {
        // Check authentication status
        const authStatus = await API.checkAuth();

        if (authStatus.authenticated) {
            this.ui.showApp();
            this.editorManager.init(
                () => this.triggerAutosave(), // onUpdate
                () => this.ui.closeMobileTimeline(), // onFocus
                '', // content
                true, // editable
                {
                    onEnterEditMode: () => this.setAppEditable(true),
                    onExitEditMode: () => {
                        this.setAppEditable(false);
                        // Clear pending autosave timer
                        if (this.autosaveTimer) {
                            clearTimeout(this.autosaveTimer);
                            this.autosaveTimer = null;
                        }
                        // Save immediately when exiting edit mode
                        if (this.hasUnsavedChanges()) {
                            this.saveNote(true);
                        } else {
                            // Clear any stale "Unsaved changes" status
                            this.ui.updateSaveStatus('');
                        }
                    },
                }
            );

            await this.loadNotes();

            // Startup logic: Try to load last edited note, or newest note, or create new one
            const lastNoteId = localStorage.getItem(LAST_NOTE_ID_KEY);
            let noteToLoad = null;

            // Check if last note ID exists and is still valid
            if (lastNoteId && this.notes.some(note => note.id === lastNoteId)) {
                noteToLoad = lastNoteId;
            } else if (this.notes.length > 0) {
                noteToLoad = this.notes[0].id;
            }

            if (noteToLoad) {
                await this.loadNote(noteToLoad);
            } else {
                this.newNote();
            }

            // Initialize keyboard handler for mobile with editorManager reference
            this.keyboardHandler.init(this.editorManager);

            // Initialize caret centering
            this.caretCentering.init(this.editorManager);
        } else {
            // SECURITY: URL-based auto-login removed to prevent credential exposure
            // in browser history, server logs, and referrer headers
            this.ui.showLogin();
        }

        this.setupEventListeners();
        this.setupShortcuts();
    }

    setupShortcuts() {
        // Save Note (silent to keep editor focus)
        this.shortcuts.register('Mod+S', () => {
            if (this.currentNote) {
                this.saveNote(true);
            }
        });

        // Toggle Source Mode
        this.shortcuts.register('Mod+Shift+M', () => {
            if (this.currentNote) {
                this.editorManager.toggleSourceMode();
            }
        });

        // New Note
        this.shortcuts.register('Mod+Alt+N', () => {
            this.newNote();
        });

        // Search - open timeline (on mobile) then focus search input
        this.shortcuts.register('Mod+Shift+F', () => {
            this.ui.openMobileTimeline();
            const searchInput = document.getElementById('search');
            if (searchInput) {
                setTimeout(() => searchInput.focus(), 100);
            }
        });

        // Shortcuts Help
        this.shortcuts.register('Mod+/', () => {
            this.ui.toggleShortcutsHelp();
        });
    }

    setupEventListeners() {
        // Login form
        document.getElementById('login-form')?.addEventListener('submit', async (e) => {
            e.preventDefault();
            const email = document.getElementById('email').value;
            await this.requestLogin(email);
        });

        // Code form
        document.getElementById('code-form')?.addEventListener('submit', async (e) => {
            e.preventDefault();
            const email = document.getElementById('email').value;
            const code = document.getElementById('code').value;
            await this.verifyLogin(email, code);
        });

        // Logout
        document.getElementById('logout-btn')?.addEventListener('click', async () => {
            await API.logout();
            location.reload();
        });

        // New note
        document.getElementById('new-note-btn')?.addEventListener('click', () => {
            this.newNote();
        });

        // Save note
        document.getElementById('save-note-btn')?.addEventListener('click', async () => {
            await this.saveNote();
        });

        // Delete note
        document.getElementById('delete-note-btn')?.addEventListener('click', async () => {
            if (confirm('Are you sure you want to delete this note?')) {
                await this.deleteNote();
            }
        });

        // Close editor
        document.getElementById('close-editor-btn')?.addEventListener('click', async () => {
            await this.closeEditor();
        });

        // Toggle Source Mode
        document.getElementById('toggle-mode-btn')?.addEventListener('click', () => {
            this.editorManager.toggleSourceMode();
        });

        // Search
        const searchInput = document.getElementById('search');
        searchInput?.addEventListener('input', debounce((e) => {
            this.searchNotes(e.target.value);
        }, 300));

        // Autosave listeners
        document.getElementById('note-title')?.addEventListener('input', (e) => {
            // Sync data-title for print styling
            e.target.parentElement.setAttribute('data-title', e.target.value);
            this.triggerAutosave();
        });
        document.getElementById('note-labels')?.addEventListener('input', () => this.triggerAutosave());
        document.getElementById('markdown-editor')?.addEventListener('input', () => this.triggerAutosave());

        // Floating menu FAB
        document.getElementById('app-menu-fab')?.addEventListener('click', () => {
            this.ui.toggleAppMenu();
        });

        // Focus-mode hook: mark when the editor has focus-within.
        // (CSS can't reliably target the FAB from #editor-section:focus-within since the FAB is earlier in the DOM.)
        const editorSectionEl = document.getElementById('editor-section');
        const updateEditorFocusWithin = () => {
            const hasFocusWithin = !!(editorSectionEl && editorSectionEl.contains(document.activeElement));
            document.body.classList.toggle('editor-focus-within', hasFocusWithin);
        };

        editorSectionEl?.addEventListener('focusin', updateEditorFocusWithin);
        editorSectionEl?.addEventListener('focusout', () => {
            // Defer so focus has time to move to the next element
            requestAnimationFrame(updateEditorFocusWithin);
        });
        document.addEventListener('visibilitychange', updateEditorFocusWithin);

        // Menu modal buttons
        document.getElementById('menu-new-note-btn')?.addEventListener('click', () => {
            this.newNote();
            this.ui.closeOverlays();
        });

        document.getElementById('menu-logout-btn')?.addEventListener('click', async () => {
            await API.logout();
            location.reload();
        });

        document.getElementById('menu-source-btn')?.addEventListener('click', () => {
            this.editorManager.toggleSourceMode();
        });

        document.getElementById('menu-save-btn')?.addEventListener('click', async () => {
            await this.saveNote();
        });

        document.getElementById('menu-delete-btn')?.addEventListener('click', async () => {
            if (confirm('Are you sure you want to delete this note?')) {
                await this.deleteNote();
            }
        });

        document.getElementById('menu-note-labels')?.addEventListener('input', () => {
            // Sync modal labels → hidden desktop field
            document.getElementById('note-labels').value = document.getElementById('menu-note-labels').value;
            this.triggerAutosave();
        });

        // Mobile timeline toggle
        document.getElementById('mobile-timeline-toggle')?.addEventListener('click', () => {
            this.ui.toggleMobileTimeline();
        });

        // Close mobile timeline when focusing on title or markdown editor
        document.getElementById('note-title')?.addEventListener('focus', () => {
            this.ui.closeMobileTimeline();
        });

        document.getElementById('markdown-editor')?.addEventListener('focus', () => {
            this.ui.closeMobileTimeline();
        });

        // Double click to edit
        document.getElementById('editor-section')?.addEventListener('dblclick', (e) => {
            this.setAppEditable(true);

            // Position cursor at clicked location
            if (this.editorManager.editor && this.editorManager.editor.view) {
                // Get the position in the editor that corresponds to the click
                const pos = this.editorManager.editor.view.posAtCoords({
                    left: e.clientX,
                    top: e.clientY
                });

                if (pos) {
                    // Set the cursor position
                    this.editorManager.editor.chain()
                        .focus()
                        .setTextSelection(pos.pos)
                        .run();
                } else {
                    // Fallback: just focus the editor
                    this.editorManager.editor.commands.focus();
                }
            }
        });

        // Click outside to disable edit
        document.addEventListener('click', (e) => {
            const editorSection = document.getElementById('editor-section');
            const menuModal = document.getElementById('app-menu-modal');

            const isInside = (editorSection && editorSection.contains(e.target)) ||
                (menuModal && menuModal.contains(e.target));

            if (!isInside && this.editorManager.isEditable()) {
                this.setAppEditable(false);
            }
        });
    }

    // Auth methods
    async requestLogin(email) {
        const result = await API.requestLogin(email);
        if (result.success) {
            document.getElementById('code-form-container').style.display = 'block';
            this.ui.showMessage('Login code sent! Check your email.', 'success');
        } else {
            this.ui.showMessage(result.error || 'Failed to send login code', 'error');
        }
    }

    async verifyLogin(email, code) {
        const result = await API.verifyLogin(email, code);
        if (result.success) {
            window.location.reload();
        } else {
            this.ui.showMessage(result.error || 'Invalid or expired code', 'error');
        }
    }

    // Note methods
    async loadNotes() {
        const result = await API.fetchNotes();
        if (result.success) {
            this.notes = result.notes;
            this.renderNotesList();
        }
    }

    renderNotesList() {
        this.ui.renderNotesList(
            this.notes,
            this.currentNote?.id,
            (id) => this.loadNote(id), // onNoteClick
            () => { // onCreateClick
                this.newNote();
                this.triggerAutosave();
            }
        );
    }

    async loadNote(noteId) {
        // Save current note before switching if it has unsaved changes
        if (this.currentNote && this.hasUnsavedChanges()) {
            await this.saveNote(true);
        }

        const result = await API.fetchNote(noteId);

        if (result.success) {
            this.currentNote = result.note;
            this.displayNote(true, false);
            this.ui.closeMobileTimeline();

            // Remember this note as the last edited one
            localStorage.setItem(LAST_NOTE_ID_KEY, noteId);
        }
    }

    displayNote(resetHistory = false, editable = false) {
        this.isLoadingNote = true;
        this.ui.showEditor();

        const titleEl = document.getElementById('note-title');
        titleEl.value = this.currentNote.title || '';
        // Sync data-title for print styling (allows multi-line title in print)
        titleEl.parentElement.setAttribute('data-title', this.currentNote.title || '');
        
        document.getElementById('note-labels').value = this.currentNote.labels || '';

        // Set content
        const content = this.currentNote.content || '';
        if (resetHistory) {
            this.editorManager.reset(content, editable);
            // Reattach caret tracking after editor reset
            this.caretCentering.reattachCaretTracking();
        } else {
            this.editorManager.setContent(content);
            this.editorManager.setEditable(editable);
        }

        this.setAppEditable(editable);

        this.isLoadingNote = false;

        // Update active state
        this.renderNotesList();
    }

    setAppEditable(editable) {
        this.editorManager.setEditable(editable);
        const titleEl = document.getElementById('note-title');
        const labelsEl = document.getElementById('note-labels');
        if (titleEl) titleEl.readOnly = !editable;
        if (labelsEl) labelsEl.readOnly = !editable;

        const editorSection = document.getElementById('editor-section');
        if (editable) {
            editorSection.classList.add('is-editing');
        } else {
            editorSection.classList.remove('is-editing');
        }
    }

    newNote() {
        this.currentNote = { id: null, title: '', content: '', labels: '' };
        this.displayNote(true, true);
        // Focus the markdown editor after a brief delay to ensure it's initialized
        setTimeout(() => {
            if (this.editorManager.editor) {
                this.editorManager.editor.commands.focus();
            } else {
                // Fallback to DOM element if editor manager isn't ready
                document.getElementById('markdown-editor')?.focus();
            }
        }, 100);
    }

    async saveNote(silent = false) {
        if (this.isSaving) return;

        const title = document.getElementById('note-title').value.trim();
        const content = this.editorManager.getContent();
        const labelsStr = document.getElementById('note-labels').value.trim();
        const labels = labelsStr ? labelsStr.split(',').map(l => l.trim()).filter(l => l) : [];

        if (!title && !content) {
            if (!silent) alert('Please enter a title or content');
            return;
        }

        this.isSaving = true;

        // Show saving status
        this.ui.updateSaveStatus('Saving...');

        const noteData = {
            id: this.currentNote.id,
            title,
            content,
            labels
        };

        const result = await API.saveNote(noteData);

        this.isSaving = false;

        if (result.success) {
            if (result.id) {
                this.currentNote.id = result.id;
            }

            // Update local state
            this.currentNote.title = title;
            this.currentNote.content = content;
            this.currentNote.labels = labelsStr;

            await this.loadNotes();

            // Only update UI if not silent
            if (!silent) {
                this.displayNote();
            } else {
                // Just update the list highlight
                this.renderNotesList();
                this.ui.updateSaveStatus('Saved');
                setTimeout(() => { this.ui.updateSaveStatus(''); }, 2000);
            }
        } else {
            this.ui.updateSaveStatus('Error saving');
            if (!silent) alert('Failed to save note: ' + (result.error || 'Unknown error'));
        }
    }

    async deleteNote() {
        if (!this.currentNote.id) return;

        const result = await API.deleteNote(this.currentNote.id);

        if (result.success) {
            this.closeEditor();
            await this.loadNotes();
        } else {
            alert('Failed to delete note: ' + (result.error || 'Unknown error'));
        }
    }

    async closeEditor() {
        // Save current note before closing if it has unsaved changes
        if (this.currentNote && this.hasUnsavedChanges()) {
            await this.saveNote(true);
        }

        this.ui.hideEditor();
        this.currentNote = null;
        this.renderNotesList();

        // Clear last note ID when explicitly closing editor
        localStorage.removeItem(LAST_NOTE_ID_KEY);
    }

    hasUnsavedChanges() {
        if (!this.currentNote) return false;

        const title = document.getElementById('note-title')?.value.trim() || '';
        const labelsStr = document.getElementById('note-labels')?.value.trim() || '';
        const content = this.editorManager.getContent() || '';

        // Check if anything has changed from the stored note
        const titleChanged = title !== (this.currentNote.title || '');
        const contentChanged = content !== (this.currentNote.content || '');
        const labelsChanged = labelsStr !== (this.currentNote.labels || '');

        // Also check if there's any content worth saving
        const hasContent = title || content;

        return hasContent && (titleChanged || contentChanged || labelsChanged);
    }

    triggerAutosave() {
        if (this.isLoadingNote) return;

        // Clear existing timer
        if (this.autosaveTimer) {
            clearTimeout(this.autosaveTimer);
        }

        // Get autosave interval from config (default to 10 seconds if not set)
        const autosaveInterval = window.NotelineConfig?.autosaveInterval || 10000;

        // Set new timer
        this.autosaveTimer = setTimeout(() => {
            this.saveNote(true); // true = silent mode
        }, autosaveInterval);

        // Show "Unsaved changes" indicator
        this.ui.updateSaveStatus('Unsaved changes...');
    }

    async searchNotes(query) {
        if (!query.trim()) {
            await this.loadNotes();
            return;
        }

        const result = await API.searchNotes(query);

        if (result.success) {
            this.notes = result.notes;
            this.renderNotesList();
        }
    }
}

// Initialize app when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    new NotelineApp();
});
