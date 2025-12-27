import { TimelineManager } from './timeline.js';

class OverlayModal {
    constructor({ modalEl, overlayEl, closeEls = [], activeClass = 'active' } = {}) {
        this.modalEl = modalEl;
        this.overlayEl = overlayEl;
        this.closeEls = closeEls;
        this.activeClass = activeClass;

        this._onKeyDown = (e) => {
            if (e.key === 'Escape') this.hide();
        };

        this.overlayEl?.addEventListener('click', () => this.hide());
        this.closeEls.forEach(el => el?.addEventListener('click', () => this.hide()));
    }

    isOpen() {
        return this.modalEl?.classList.contains(this.activeClass) ?? false;
    }

    show() {
        if (!this.modalEl || !this.overlayEl) return;
        this.modalEl.classList.add(this.activeClass);
        this.overlayEl.classList.add(this.activeClass);
        this.overlayEl.setAttribute('aria-hidden', 'false');
        document.body.classList.add('nl-modal-open');
        document.addEventListener('keydown', this._onKeyDown);
    }

    hide() {
        if (!this.modalEl || !this.overlayEl) return;
        this.modalEl.classList.remove(this.activeClass);
        this.overlayEl.classList.remove(this.activeClass);
        this.overlayEl.setAttribute('aria-hidden', 'true');
        document.body.classList.remove('nl-modal-open');
        document.removeEventListener('keydown', this._onKeyDown);
    }

    toggle() {
        if (this.isOpen()) this.hide();
        else this.show();
    }
}

export class UIManager {
    constructor() {
        this.loginScreen = document.getElementById('login-screen');
        this.appScreen = document.getElementById('app-screen');
        this.editorSection = document.getElementById('editor-section');
        this.emptyState = document.getElementById('empty-state');

        // Timeline manager for sidebar
        this.timeline = new TimelineManager();

        // App menu modal
        this.appMenu = new OverlayModal({
            modalEl: document.getElementById('app-menu-modal'),
            overlayEl: document.getElementById('app-menu-overlay'),
            closeEls: [
                document.getElementById('app-menu-close-x'),
            ],
        });
        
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

        // Close other overlays when opening timeline
        if (this.timeline.isOpen()) {
            this.closeOverlays();
        }
    }

    closeMobileTimeline() {
        this.timeline.close();
    }

    openMobileTimeline() {
        this.timeline.open();
    }

    toggleAppMenu({ syncLabels = true } = {}) {
        if (syncLabels && !this.appMenu.isOpen()) {
            const desktopLabels = document.getElementById('note-labels')?.value ?? '';
            const modalLabels = document.getElementById('menu-note-labels');
            if (modalLabels) modalLabels.value = desktopLabels;
        }
        this.appMenu.toggle();
    }

    closeOverlays() {
        this.appMenu.hide();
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
