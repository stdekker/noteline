export class ShortcutsManager {
    constructor() {
        this.shortcuts = new Map();
        this.init();
    }

    init() {
        document.addEventListener('keydown', (e) => this.handleKeyDown(e));
    }

    handleKeyDown(e) {
        const parts = [];
        
        if (e.metaKey || e.ctrlKey) parts.push('Mod');
        if (e.altKey) parts.push('Alt');
        if (e.shiftKey) parts.push('Shift');
        
        // Handle special keys and regular keys
        let key = e.key;
        
        // Normalize key names
        if (key === ' ') key = 'Space';
        if (key === 'Escape') key = 'Esc';
        
        // Ignore modifier keys themselves
        if (['Control', 'Meta', 'Alt', 'Shift'].includes(key)) return;

        parts.push(key.toUpperCase());
        const combo = parts.join('+');

        // Check for matches
        if (this.shortcuts.has(combo)) {
            e.preventDefault();
            const action = this.shortcuts.get(combo);
            action(e);
        }
    }

    register(combo, callback) {
        // Normalize combo string if needed, for now assume standard format: "Mod+Shift+S"
        this.shortcuts.set(combo, callback);
    }

    unregister(combo) {
        this.shortcuts.delete(combo);
    }
}

