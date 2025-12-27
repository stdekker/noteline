import { Extension } from 'https://esm.sh/@tiptap/core';
import { Plugin, PluginKey } from 'https://esm.sh/@tiptap/pm/state';
import { Decoration, DecorationSet } from 'https://esm.sh/@tiptap/pm/view';

// Cache Intl.Segmenter once (avoid per-decoration try/catch + object creation)
const sentenceSegmenter = (typeof Intl !== 'undefined' && Intl.Segmenter)
    ? new Intl.Segmenter('en', { granularity: 'sentence' })
    : null;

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
        this._checkQueued = false;
        this._checkRafId = null;
        this._scrollRafId = null;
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

        const maybeSchedule = () => {
            if (this.isMouseInteraction) {
                this.isMouseInteraction = false;
                return;
            }
            this.scheduleCheckAndScroll();
        };

        // Listen to selection updates in TipTap (typing usually moves selection)
        editor.on('selectionUpdate', maybeSchedule);
        // Keep update too, but single-flight scheduling prevents double work
        editor.on('update', maybeSchedule);
    }

    scheduleCheckAndScroll() {
        if (this._checkQueued) return;
        this._checkQueued = true;
        this._checkRafId = requestAnimationFrame(() => {
            this._checkQueued = false;
            this._checkRafId = null;
            this.checkAndScroll();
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
        // Cancel any in-flight animation to avoid stacking rAF loops
        if (this._scrollRafId) {
            cancelAnimationFrame(this._scrollRafId);
            this._scrollRafId = null;
        }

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
                this._scrollRafId = requestAnimationFrame(animateScroll);
            } else {
                element.scrollTop = target;
                this._scrollRafId = null;
            }
        };

        this._scrollRafId = requestAnimationFrame(animateScroll);
    }
}

export const EditorFocus = Extension.create({
    name: 'editorFocus',

    addProseMirrorPlugins() {
        const key = new PluginKey('editorFocus');

        // Track focus cheaply; when blurred we can skip decorations entirely.
        let isFocused = true;

        /**
         * Plugin state shape:
         * - empty: boolean (whether to return DecorationSet.empty)
         * - blockKey: string identifying current textblock (based on depth + start position)
         * - blockStart: number absolute start pos of the textblock
         * - text: string (cached text content of the active textblock)
         * - segments: Array<{ start:number, end:number }>
         * - dimDecos: Decoration[] (one per segment)
         * - activeIndex: number
         * - decoSet: DecorationSet (contains all dim decorations except active sentence)
         */
        const buildStateForSelection = (state) => {
            const { selection, doc } = state;
            const { $from } = selection;

            if (!isFocused || !selection.empty || !$from.parent.isTextblock) {
                return {
                    empty: true,
                    blockKey: null,
                    blockStart: null,
                    text: '',
                    segments: [],
                    dimDecos: [],
                    activeIndex: -1,
                    decoSet: DecorationSet.empty,
                };
            }

            const parent = $from.parent;
            const blockStart = $from.start();
            const text = parent.textContent || '';

            if (!text || !sentenceSegmenter) {
                return {
                    empty: true,
                    blockKey: `${$from.depth}:${blockStart}`,
                    blockStart,
                    text,
                    segments: [],
                    dimDecos: [],
                    activeIndex: -1,
                    decoSet: DecorationSet.empty,
                };
            }

            // Segment into sentence ranges (relative to the paragraph text)
            const segments = Array.from(sentenceSegmenter.segment(text), seg => {
                const start = seg.index;
                const end = seg.index + seg.segment.length;
                return { start, end };
            });

            if (!segments.length) {
                return {
                    empty: true,
                    blockKey: `${$from.depth}:${blockStart}`,
                    blockStart,
                    text,
                    segments: [],
                    dimDecos: [],
                    activeIndex: -1,
                    decoSet: DecorationSet.empty,
                };
            }

            const relativePos = $from.pos - blockStart;

            // Find active sentence using a binary search over ends (first end > relativePos)
            const ends = segments.map(s => s.end);
            let lo = 0;
            let hi = ends.length;
            while (lo < hi) {
                const mid = (lo + hi) >> 1;
                if (ends[mid] > relativePos) hi = mid;
                else lo = mid + 1;
            }

            let activeIndex = lo;
            if (activeIndex >= segments.length) {
                // Cursor at/after end: only treat as active if exactly at end-of-text
                activeIndex = (relativePos === text.length) ? (segments.length - 1) : -1;
            } else {
                const seg = segments[activeIndex];
                if (relativePos < seg.start || relativePos > seg.end) {
                    activeIndex = -1;
                }
                // If exactly at a boundary (relativePos === seg.end), prefer next segment if it exists
                if (activeIndex !== -1 && relativePos === seg.end && relativePos !== text.length && activeIndex + 1 < segments.length) {
                    activeIndex = activeIndex + 1;
                }
            }

            if (activeIndex === -1) {
                return {
                    empty: true,
                    blockKey: `${$from.depth}:${blockStart}`,
                    blockStart,
                    text,
                    segments: [],
                    dimDecos: [],
                    activeIndex: -1,
                    decoSet: DecorationSet.empty,
                };
            }

            // Pre-build one decoration per sentence segment
            const dimDecos = segments.map(seg => {
                const from = blockStart + seg.start;
                const to = blockStart + seg.end;
                return Decoration.inline(from, to, { class: 'sentence-dimmed' });
            });

            const decorations = [];
            for (let i = 0; i < dimDecos.length; i++) {
                if (i === activeIndex) continue;
                decorations.push(dimDecos[i]);
            }

            const decoSet = DecorationSet.create(doc, decorations);

            return {
                empty: false,
                blockKey: `${$from.depth}:${blockStart}`,
                blockStart,
                text,
                segments,
                dimDecos,
                activeIndex,
                decoSet,
            };
        };

        return [
            new Plugin({
                key,
                state: {
                    init: (_config, state) => buildStateForSelection(state),
                    apply: (tr, prev, _oldState, newState) => {
                        // Fast path: if we were empty and remain empty, or selection not in textblock.
                        const { selection } = newState;
                        const { $from } = selection;

                        if (!isFocused || !selection.empty || !$from.parent.isTextblock) {
                            if (prev.empty) return prev;
                            return {
                                empty: true,
                                blockKey: null,
                                blockStart: null,
                                text: '',
                                segments: [],
                                dimDecos: [],
                                activeIndex: -1,
                                decoSet: DecorationSet.empty,
                            };
                        }

                        const blockStart = $from.start();
                        const blockKey = `${$from.depth}:${blockStart}`;
                        const text = $from.parent.textContent || '';

                        // Rebuild if:
                        // - doc changed (typing) AND text differs, or
                        // - moved to a different block, or
                        // - we previously had no cache.
                        const mustRebuild =
                            !sentenceSegmenter ||
                            prev.empty ||
                            prev.blockKey !== blockKey ||
                            (tr.docChanged && prev.text !== text);

                        if (mustRebuild) {
                            return buildStateForSelection(newState);
                        }

                        // Selection moved within same block without text changes: update active sentence incrementally.
                        const relativePos = $from.pos - blockStart;

                        // Binary search over segment ends
                        let lo = 0;
                        let hi = prev.segments.length;
                        while (lo < hi) {
                            const mid = (lo + hi) >> 1;
                            if (prev.segments[mid].end > relativePos) hi = mid;
                            else lo = mid + 1;
                        }

                        let nextActive = lo;
                        if (nextActive >= prev.segments.length) {
                            nextActive = (relativePos === text.length) ? (prev.segments.length - 1) : -1;
                        } else {
                            const seg = prev.segments[nextActive];
                            if (relativePos < seg.start || relativePos > seg.end) {
                                nextActive = -1;
                            }
                            if (nextActive !== -1 && relativePos === seg.end && relativePos !== text.length && nextActive + 1 < prev.segments.length) {
                                nextActive = nextActive + 1;
                            }
                        }

                        if (nextActive === -1) {
                            // Cursor not in a segment: show no sentence dimming
                            if (prev.empty) return prev;
                            return {
                                ...prev,
                                empty: true,
                                activeIndex: -1,
                                decoSet: DecorationSet.empty,
                            };
                        }

                        if (nextActive === prev.activeIndex) {
                            return prev;
                        }

                        // Incremental update: add back previous active decoration, remove new active decoration
                        let decoSet = prev.decoSet;
                        if (prev.activeIndex >= 0 && prev.dimDecos[prev.activeIndex]) {
                            decoSet = decoSet.add(newState.doc, [prev.dimDecos[prev.activeIndex]]);
                        }
                        if (prev.dimDecos[nextActive]) {
                            decoSet = decoSet.remove([prev.dimDecos[nextActive]]);
                        }

                        return {
                            ...prev,
                            empty: false,
                            activeIndex: nextActive,
                            decoSet,
                        };
                    },
                },
                props: {
                    decorations(state) {
                        if (!isFocused) return DecorationSet.empty;
                        const pluginState = key.getState(state);
                        return pluginState?.decoSet || DecorationSet.empty;
                    },
                },
                view: () => {
                    const onFocus = () => { isFocused = true; };
                    const onBlur = () => { isFocused = false; };
                    window.addEventListener('focus', onFocus);
                    window.addEventListener('blur', onBlur);

                    return {
                        destroy() {
                            window.removeEventListener('focus', onFocus);
                            window.removeEventListener('blur', onBlur);
                        }
                    };
                },
            }),
        ];
    },
});
