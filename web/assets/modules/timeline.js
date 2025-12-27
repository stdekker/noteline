import { escapeHtml } from './utils.js';

/**
 * TimelineManager handles rendering and interactions for the notes timeline sidebar.
 */
export class TimelineManager {
    constructor() {
        this.container = document.getElementById('notes-list');
        this.sidebar = document.getElementById('sidebar');
        this.mobileToggle = document.getElementById('mobile-timeline-toggle');
        
        // Create overlay for mobile timeline
        this._createOverlay();
    }

    /**
     * Create the mobile overlay element
     * @private
     */
    _createOverlay() {
        this.overlay = document.createElement('div');
        this.overlay.className = 'timeline-overlay';
        this.overlay.addEventListener('click', () => this.close());
        document.body.appendChild(this.overlay);
    }

    /**
     * Toggle the mobile timeline sidebar visibility
     */
    toggle() {
        if (this.sidebar) {
            this.sidebar.classList.toggle('open');
            this.overlay.classList.toggle('active');
        }
    }

    /**
     * Close the mobile timeline sidebar
     */
    close() {
        if (this.sidebar) {
            this.sidebar.classList.remove('open');
            this.overlay.classList.remove('active');
        }
    }

    /**
     * Open the mobile timeline sidebar (idempotent)
     */
    open() {
        if (this.sidebar && !this.isOpen()) {
            this.sidebar.classList.add('open');
            this.overlay.classList.add('active');
        }
    }

    /**
     * Check if the timeline is currently open (mobile)
     */
    isOpen() {
        return this.sidebar?.classList.contains('open') ?? false;
    }

    /**
     * Render the notes list in the timeline, grouped by year
     * @param {Array} notes - Array of note objects
     * @param {string|null} currentNoteId - ID of the currently selected note
     * @param {Function} onNoteClick - Callback when a note is clicked
     * @param {Function} onCreateClick - Callback when create button is clicked
     */
    render(notes, currentNoteId, onNoteClick, onCreateClick) {
        if (!this.container) return;

        // Create button is now in the header, so we don't render it here
        if (notes.length === 0) {
            this.container.innerHTML = this._renderEmptyState();
            this._bindCreateButton(onCreateClick);
            return;
        }

        // Group notes by year
        const groupedNotes = this._groupNotesByYear(notes);
        const notesHtml = this._renderGroupedNotes(groupedNotes, currentNoteId);
        
        this.container.innerHTML = notesHtml;

        this._bindCreateButton(onCreateClick);
        this._bindNoteItems(onNoteClick);
    }

    /**
     * Group notes by year based on created_at
     * @private
     */
    _groupNotesByYear(notes) {
        const groups = {};
        
        notes.forEach(note => {
            const year = this._getYearFromDate(note.created_at);
            if (!groups[year]) {
                groups[year] = [];
            }
            groups[year].push(note);
        });

        // Return as array of [year, notes] sorted by year descending
        return Object.entries(groups)
            .sort((a, b) => parseInt(b[0]) - parseInt(a[0]));
    }

    /**
     * Extract year from date string
     * @private
     */
    _getYearFromDate(dateStr) {
        if (!dateStr) return new Date().getFullYear();
        const date = new Date(dateStr);
        return date.getFullYear();
    }

    /**
     * Render grouped notes with year dividers
     * @private
     */
    _renderGroupedNotes(groupedNotes, currentNoteId) {
        let html = '';
        
        groupedNotes.forEach(([year, notes], groupIndex) => {
            // Add year divider before the group (except for the first group)
            if (groupIndex > 0) {
                html += this._renderYearDivider(year);
            }
            
            // Render notes for this year
            notes.forEach(note => {
                html += this._renderNoteItem(note, currentNoteId);
            });
        });

        return html;
    }

    /**
     * Render year divider
     * @private
     */
    _renderYearDivider(year) {
        return `
            <div class="timeline-year-divider">
                <span class="timeline-year-label">${year}</span>
                <div class="timeline-year-line"></div>
            </div>
        `;
    }

    /**
     * Render the create note button HTML
     * @private
     */
    _renderCreateButton() {
        return `
            <div class="note-item create-note-item" id="create-note-timeline-btn">
                <div class="note-item-content"></div>
                <div class="note-item-dot create-note-dot">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3">
                        <line x1="12" y1="5" x2="12" y2="19"></line>
                        <line x1="5" y1="12" x2="19" y2="12"></line>
                    </svg>
                </div>
            </div>
        `;
    }

    /**
     * Render empty state message
     * @private
     */
    _renderEmptyState() {
        return '<div class="timeline-empty">No notes yet</div>';
    }

    /**
     * Render a single note item
     * @private
     */
    _renderNoteItem(note, currentNoteId) {
        const isActive = currentNoteId === note.id ? 'active' : '';
        const title = escapeHtml(note.title || 'Untitled');

        return `
            <div class="note-item ${isActive}" data-id="${note.id}">
                <div class="note-item-dot"></div>
                <div class="note-item-content">
                    <button class="note-item-open-btn" aria-label="Open note">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                            <path d="M19 12H5M12 5l-7 7 7 7"/>
                        </svg>
                    </button>
                    <div class="note-item-title">${title}</div>
                </div>
            </div>
        `;
    }

    /**
     * Bind click handler to create button
     * @private
     */
    _bindCreateButton(onCreateClick) {
        const createBtn = document.getElementById('create-note-timeline-btn');
        createBtn?.addEventListener('click', () => {
            if (onCreateClick) onCreateClick();
        });
    }

    /**
     * Bind click handlers to note items (double-click to open, single-click to expand)
     * @private
     */
    _bindNoteItems(onNoteClick) {
        this.container.querySelectorAll('.note-item:not(.create-note-item)').forEach(item => {
            let lastTap = 0;
            const openBtn = item.querySelector('.note-item-open-btn');

            // Handle click on the open button
            openBtn?.addEventListener('click', (e) => {
                e.stopPropagation();
                // Collapse all expanded items so only one arrow is ever visible.
                this.container.querySelectorAll('.note-item.expanded').forEach(el => el.classList.remove('expanded'));
                if (onNoteClick) onNoteClick(item.dataset.id);
            });

            // Handle click on the note item itself
            item.addEventListener('click', (e) => {
                // Don't toggle if clicking the open button
                if (e.target.closest('.note-item-open-btn')) {
                    return;
                }

                // Don't allow expanding active (currently loaded) notes
                if (item.classList.contains('active')) {
                    return;
                }

                const currentTime = new Date().getTime();
                const tapLength = currentTime - lastTap;

                if (tapLength < 500 && tapLength > 0) {
                    // Double tap/click detected - open the note
                    e.stopPropagation();
                    this.container.querySelectorAll('.note-item.expanded').forEach(el => el.classList.remove('expanded'));
                    if (onNoteClick) onNoteClick(item.dataset.id);
                } else {
                    // Single tap/click - ensure only one expanded item at a time
                    const wasExpanded = item.classList.contains('expanded');
                    this.container.querySelectorAll('.note-item.expanded').forEach(el => el.classList.remove('expanded'));
                    if (!wasExpanded) item.classList.add('expanded');
                }
                lastTap = currentTime;
            });
        });
    }
}

