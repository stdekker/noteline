import { Extension } from 'https://esm.sh/@tiptap/core';
import { Plugin, PluginKey } from 'https://esm.sh/@tiptap/pm/state';
import { Decoration, DecorationSet } from 'https://esm.sh/@tiptap/pm/view';

/**
 * EditorFocus Extension
 * 
 * This extension handles sentence-level focus dimming.
 * 
 * CONFIGURATION:
 * The dimming opacity values are defined in web/assets/css/editor.css:
 * - Paragraph dimming: .ProseMirror:focus-within > *:not(.has-focus) { opacity: 0.5; }
 * - Sentence dimming: .sentence-dimmed { opacity: 0.75; }
 */

/**
 * CaretCentering Class
 * 
 * Handles automatic scrolling to keep the caret centered in the viewport.
 * Works for both desktop and mobile (handling visual viewport).
 */
export class CaretCentering {
    constructor() {
        this.editorManager = null;
        this.enabled = true;
    }

    init(editorManager) {
        this.editorManager = editorManager;

        // Set up caret tracking if editor is available
        if (editorManager && editorManager.editor) {
            this.setupCaretTracking(editorManager.editor);
        }
    }

    // Public method to reattach caret tracking after editor reset
    reattachCaretTracking() {
        if (this.editorManager && this.editorManager.editor) {
            this.setupCaretTracking(this.editorManager.editor);
        }
    }

    setupCaretTracking(editor) {
        if (!editor) return;

        // Track interactions
        this.isMouseInteraction = false;
        if (editor.options.element) {
            editor.options.element.addEventListener('mousedown', () => {
                this.isMouseInteraction = true;
            });
            editor.options.element.addEventListener('touchstart', () => {
                this.isMouseInteraction = true;
            });
        }

        // Listen to selection updates in TipTap
        editor.on('selectionUpdate', () => {
            if (this.isMouseInteraction) {
                this.isMouseInteraction = false;
                return;
            }
            requestAnimationFrame(() => this.checkAndScroll());
        });

        // Also listen to transaction events for immediate feedback
        editor.on('update', () => {
             if (this.isMouseInteraction) {
                this.isMouseInteraction = false;
                return;
            }
            requestAnimationFrame(() => this.checkAndScroll());
        });
    }

    checkAndScroll() {
        if (!this.enabled || !this.editorManager?.editor?.isEditable) {
            return;
        }

        const editor = this.editorManager.editor;
        // Get the editor element (scroll container)
        const scrollContainer = editor.options.element;
        if (!scrollContainer) return;

        // Use ProseMirror's coordsAtPos for better reliability (especially on new lines)
        const { from } = editor.state.selection;
        // end: true prefers the position after the cursor (relevant for line wrapping)
        // But for a simple cursor, simple coordsAtPos is usually fine.
        const coords = editor.view.coordsAtPos(from);
        
        // Construct a rect-like object from coords
        const rect = {
            top: coords.top,
            bottom: coords.bottom,
            height: coords.bottom - coords.top
        };

        const containerRect = scrollContainer.getBoundingClientRect();

        // Determine visible viewport height
        // Use visualViewport height if available (mobile), otherwise window height
        const viewportHeight = window.visualViewport ? window.visualViewport.height : window.innerHeight;
        
        // Calculate the visible portion of the container
        // The container might be partially off-screen (e.g. covered by keyboard on mobile)
        const containerVisibleTop = Math.max(containerRect.top, 0);
        const containerVisibleBottom = Math.min(containerRect.bottom, viewportHeight);
        
        const effectiveHeight = containerVisibleBottom - containerVisibleTop;
        
        if (effectiveHeight <= 0) return;

        // Calculate the target threshold (center of the visible container area)
        // We calculate this relative to the viewport top, just like rect.bottom
        const centerThreshold = containerVisibleTop + (effectiveHeight / 2);

        // Check if caret is below the center of the visible container area
        if (rect.bottom > centerThreshold) {
            // Calculate how much to scroll to bring it back to center
            const scrollAmount = rect.bottom - centerThreshold;

            // Scroll the container
            // Use custom smooth scroll for better control
            this.smoothScrollTo(scrollContainer, scrollContainer.scrollTop + scrollAmount, 444);
        }
    }

    // Custom smooth scroll function with duration control
    smoothScrollTo(element, target, duration) {
        const start = element.scrollTop;
        const change = target - start;
        const startTime = performance.now();
        
        const animateScroll = (currentTime) => {
            const timeElapsed = currentTime - startTime;
            
            if (timeElapsed < duration) {
                // Ease out cubic function for smooth deceleration
                const progress = timeElapsed / duration;
                const easeOutCubic = 1 - Math.pow(1 - progress, 3);
                
                element.scrollTop = start + (change * easeOutCubic);
                requestAnimationFrame(animateScroll);
            } else {
                element.scrollTop = target;
            }
        };

        requestAnimationFrame(animateScroll);
    }
}

export const EditorFocus = Extension.create({
    name: 'editorFocus',

    addProseMirrorPlugins() {
        return [
            new Plugin({
                key: new PluginKey('editorFocus'),
                props: {
                    decorations(state) {
                        const { doc, selection } = state;
                        const { $from } = selection;

                        // Only works if we are inside a text block and have a cursor selection
                        if (!selection.empty || !$from.parent.isTextblock) {
                            return DecorationSet.empty;
                        }

                        const parent = $from.parent;
                        const parentStart = $from.start();
                        const text = parent.textContent;

                        if (!text) return DecorationSet.empty;

                        // Segment text into sentences
                        // We use a try-catch block in case Intl.Segmenter is not supported, though it should be
                        let segments = [];
                        try {
                            const segmenter = new Intl.Segmenter('en', { granularity: 'sentence' });
                            segments = Array.from(segmenter.segment(text));
                        } catch (e) {
                            console.warn('Intl.Segmenter not supported, skipping sentence focus');
                            return DecorationSet.empty;
                        }

                        // Find active sentence
                        // $from.pos is absolute. We need relative to parentStart.
                        const relativePos = $from.pos - parentStart;

                        // Find the segment that contains the cursor
                        // We use < for the end to prioritize the next sentence when at the boundary
                        // But we allow == if it's the very end of the text
                        const activeSegment = segments.find(seg => {
                            const segEnd = seg.index + seg.segment.length;
                            return (relativePos >= seg.index && relativePos < segEnd) ||
                                (relativePos === segEnd && relativePos === text.length);
                        });

                        if (!activeSegment) {
                            return DecorationSet.empty;
                        }

                        const decorations = [];

                        segments.forEach(seg => {
                            if (seg === activeSegment) return;

                            const from = parentStart + seg.index;
                            const to = from + seg.segment.length;

                            decorations.push(
                                Decoration.inline(from, to, {
                                    class: 'sentence-dimmed',
                                })
                            );
                        });

                        return DecorationSet.create(doc, decorations);
                    },
                },
            }),
        ];
    },
});
