// Keyboard Handler Module
// Detects mobile keyboard visibility and adjusts UI elements accordingly



export class KeyboardHandler {
    constructor() {
        this.timelineToggle = null;
        this.saveStatus = null;
        this.isKeyboardOpen = false;
        this.originalTimelineBottom = 16; // 1rem default
        this.originalStatusBottom = 8; // 0.5rem default
    }

    init(editorManager = null) {
        this.timelineToggle = document.getElementById('mobile-timeline-toggle');
        this.saveStatus = document.getElementById('save-status');

        this.saveStatus = document.getElementById('save-status');

        // Use Visual Viewport API to detect keyboard
        if (window.visualViewport) {
            window.visualViewport.addEventListener('resize', () => this.handleViewportChange());
            window.visualViewport.addEventListener('scroll', () => this.handleViewportChange());
        }

        // Initial check
        this.handleViewportChange();
    }



    handleViewportChange() {
        if (!window.visualViewport) return;

        const viewport = window.visualViewport;
        const windowHeight = window.innerHeight;
        const viewportHeight = viewport.height;
        const viewportTop = viewport.offsetTop;

        // Calculate the distance from the window bottom to the visual viewport bottom
        // When keyboard is open, viewportTop increases
        const heightDiff = windowHeight - viewportHeight;

        // Consider keyboard open if difference is more than 150px
        const keyboardOpen = heightDiff > 150;

        if (keyboardOpen !== this.isKeyboardOpen) {
            this.isKeyboardOpen = keyboardOpen;
            this.updateElementPositions(viewportTop, viewportHeight);

            if (keyboardOpen) {
                // Keyboard opened
            }
        } else if (keyboardOpen) {
            // Update positions even if keyboard state hasn't changed (for scrolling)
            this.updateElementPositions(viewportTop, viewportHeight);
        }
    }

    updateElementPositions(viewportTop = 0, viewportHeight = window.innerHeight) {
        if (!this.timelineToggle && !this.saveStatus) return;

        if (this.isKeyboardOpen && window.visualViewport) {
            // Position elements relative to the visual viewport's bottom
            // We want them to appear just above the visual viewport (keyboard area)

            // Calculate position from window bottom
            const windowHeight = window.innerHeight;
            const visualViewportBottom = viewportTop + viewportHeight;
            const spaceBelow = windowHeight - visualViewportBottom;

            // Position elements slightly above the visual viewport bottom (add small padding)
            const timelineOffset = spaceBelow + 16; // 16px above visual viewport bottom
            const statusOffset = spaceBelow + 8; // 8px above visual viewport bottom

            if (this.timelineToggle) {
                this.timelineToggle.style.bottom = `${timelineOffset}px`;
            }

            if (this.saveStatus) {
                this.saveStatus.style.bottom = `${statusOffset}px`;
            }
        } else {
            // Reset to original positions
            if (this.timelineToggle) {
                this.timelineToggle.style.bottom = '';
            }

            if (this.saveStatus) {
                this.saveStatus.style.bottom = '';
            }
        }
    }
}
