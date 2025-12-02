import { TimelineManager } from './timeline.js';

export class UIManager {
    constructor() {
        this.loginScreen = document.getElementById('login-screen');
        this.appScreen = document.getElementById('app-screen');
        this.editorSection = document.getElementById('editor-section');
        this.emptyState = document.getElementById('empty-state');

        // Timeline manager for sidebar
        this.timeline = new TimelineManager();

        // Mobile panels
        this.mobileControlsPanel = document.getElementById('mobile-controls-panel');
        this.mobileSearchPanel = document.getElementById('mobile-search-panel');
        
        // Shortcuts Modal
        this.shortcutsModal = document.getElementById('shortcuts-modal');
        this.shortcutsOverlay = document.getElementById('shortcuts-overlay');
        document.getElementById('close-shortcuts-btn')?.addEventListener('click', () => this.hideShortcutsHelp());
        this.shortcutsOverlay?.addEventListener('click', () => this.hideShortcutsHelp());
    }

    showLogin() {
        if (this.loginScreen) this.loginScreen.style.display = 'flex';
        if (this.appScreen) this.appScreen.style.display = 'none';
    }

    showApp() {
        if (this.loginScreen) this.loginScreen.style.display = 'none';
        if (this.appScreen) this.appScreen.style.display = 'block';
    }

    showMessage(text, type = 'info') {
        const messageEl = document.getElementById('login-message');
        if (messageEl) {
            messageEl.textContent = text;
            messageEl.className = `message ${type}`;
        }
    }

    showEditor() {
        this.emptyState.style.display = 'none';
        this.editorSection.style.display = 'flex';
    }

    hideEditor() {
        this.editorSection.style.display = 'none';
        this.emptyState.style.display = 'flex';
    }

    toggleMobileTimeline() {
        this.timeline.toggle();

        // Close other panels when opening timeline
        if (this.timeline.isOpen()) {
            this.closeMobilePanels();
        }
    }

    closeMobileTimeline() {
        this.timeline.close();
    }

    toggleMobilePanel(panel) {
        if (panel === 'controls') {
            const isVisible = this.mobileControlsPanel.style.display === 'flex';
            this.mobileControlsPanel.style.display = isVisible ? 'none' : 'flex';
            this.mobileSearchPanel.style.display = 'none';

            // Sync labels field if opening
            if (!isVisible) {
                const desktopLabels = document.getElementById('note-labels').value;
                document.getElementById('mobile-note-labels').value = desktopLabels;
            }
        } else if (panel === 'search') {
            const isVisible = this.mobileSearchPanel.style.display === 'flex';
            this.mobileSearchPanel.style.display = isVisible ? 'none' : 'flex';
            this.mobileControlsPanel.style.display = 'none';
        }
    }

    closeMobilePanels() {
        this.mobileControlsPanel.style.display = 'none';
        this.mobileSearchPanel.style.display = 'none';
    }

    renderNotesList(notes, currentNoteId, onNoteClick, onCreateClick) {
        this.timeline.render(notes, currentNoteId, onNoteClick, onCreateClick);
    }

    updateSaveStatus(text) {
        const statusEl = document.getElementById('save-status');
        if (statusEl) statusEl.textContent = text;
    }

    showShortcutsHelp() {
        if (this.shortcutsModal) this.shortcutsModal.classList.add('active');
        if (this.shortcutsOverlay) this.shortcutsOverlay.classList.add('active');
    }

    hideShortcutsHelp() {
        if (this.shortcutsModal) this.shortcutsModal.classList.remove('active');
        if (this.shortcutsOverlay) this.shortcutsOverlay.classList.remove('active');
    }

    toggleShortcutsHelp() {
        if (this.shortcutsModal && this.shortcutsModal.classList.contains('active')) {
            this.hideShortcutsHelp();
        } else {
            this.showShortcutsHelp();
        }
    }
}
