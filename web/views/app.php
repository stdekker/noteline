<?php $CACHE_BUST = 18; ?>
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Noteline - Minimalist Notes</title>
    <link rel="stylesheet" href="assets/css/variables.css?v=<?= $CACHE_BUST ?>">
    <link rel="stylesheet" href="assets/css/base.css?v=<?= $CACHE_BUST ?>">
    <link rel="stylesheet" href="assets/css/components.css?v=<?= $CACHE_BUST ?>">
    <link rel="stylesheet" href="assets/css/layout.css?v=<?= $CACHE_BUST ?>">
    <link rel="stylesheet" href="assets/css/timeline.css?v=<?= $CACHE_BUST ?>">
    <link rel="stylesheet" href="assets/css/editor.css?v=<?= $CACHE_BUST ?>">
    <link rel="stylesheet" href="assets/css/mobile.css?v=<?= $CACHE_BUST ?>">
    <link rel="stylesheet" href="assets/css/dark.css?v=<?= $CACHE_BUST ?>">
    <link rel="stylesheet" href="assets/css/print.css?v=<?= $CACHE_BUST ?>" media="print">
</head>
<body>
    <!-- Main App Screen -->
    <div id="app-screen" class="screen">
        <!-- Unified Header -->
        <header>
            <div class="header-left">
                <button id="mobile-menu-btn" class="icon-btn">
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <path d="M3 12h18M3 6h18M3 18h18"/>
                    </svg>
                </button>
                <span class="logo">Noteline</span>
            </div>
            <div class="header-right">
                <button id="mobile-search-btn" class="icon-btn">
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/>
                    </svg>
                </button>
            </div>
        </header>
        
        <div id="mobile-controls-panel" class="mobile-panel" style="display: none;">
            <div class="mobile-panel-actions">
                <button id="mobile-new-note-btn" class="btn btn-primary">+ New Note</button>
                <button id="mobile-logout-btn" class="btn btn-secondary">Logout</button>
            </div>
            
            <div style="border-top: 1px solid var(--border-color); margin: 0.5rem 0;"></div>

            <input type="text" id="mobile-note-labels" placeholder="Add labels (comma-separated)">
            <div class="mobile-panel-actions">
                <button id="mobile-source-btn" class="btn btn-secondary">Source</button>
                <button id="mobile-save-btn" class="btn btn-primary">Save</button>
                <button id="mobile-delete-btn" class="btn btn-danger">Delete</button>
                <button id="mobile-close-btn" class="btn btn-secondary">Close</button>
            </div>
        </div>
        
        <div id="mobile-search-panel" class="mobile-panel" style="display: none;">
            <input type="search" id="mobile-search" placeholder="Search notes...">
        </div>
        
        <main>
            <section id="editor-section" style="display: none;">
                <div id="editor-header">
                    <div style="display: flex; align-items: center; justify-content: space-between;">
                        <input type="text" id="note-title" placeholder="Note title...">
                    </div>
                    <div class="editor-actions">
                        <input type="text" id="note-labels" placeholder="Add labels (comma-separated)">
                        <button id="toggle-mode-btn" class="btn btn-secondary" title="Switch between Visual and Markdown">Source</button>
                        <button id="save-note-btn" class="btn btn-primary">Save</button>
                        <button id="delete-note-btn" class="btn btn-danger">Delete</button>
                        <button id="close-editor-btn" class="btn btn-secondary">Close</button>
                    </div>
                </div>
                
                <!-- Tiptap Editor Container -->
                <div id="editor-container">
                    <div id="bubble-menu" class="bubble-menu">
                        <button id="bm-bold" class="bm-btn">Bold</button>
                        <button id="bm-italic" class="bm-btn">Italic</button>
                        <button id="bm-h1" class="bm-btn">H1</button>
                        <button id="bm-h2" class="bm-btn">H2</button>
                    </div>
                    <div id="tiptap-editor"></div>
                    <textarea id="markdown-editor" style="display: none;"></textarea>
                    <div id="save-status" class="editor-status"></div>
                </div>
            </section>
            
            <div id="empty-state" class="empty-state">
                <p>Select a note or create a new one to get started</p>
            </div>
            
            <?php include __DIR__ . '/partials/timeline.php'; ?>
        </main>

        <!-- Shortcuts Help Modal -->
        <div id="shortcuts-overlay" class="shortcuts-overlay"></div>
        <div id="shortcuts-modal" class="shortcuts-modal">
            <h3>Keyboard Shortcuts</h3>
            <div class="shortcut-row">
                <span>Save Note</span>
                <span class="shortcut-key">Mod + S</span>
            </div>
            <div class="shortcut-row">
                <span>New Note</span>
                <span class="shortcut-key">Mod + Alt + N</span>
            </div>
            <div class="shortcut-row">
                <span>Toggle Source Mode</span>
                <span class="shortcut-key">Mod + Shift + M</span>
            </div>
            <div class="shortcut-row">
                <span>Search Notes</span>
                <span class="shortcut-key">Mod + Shift + F</span>
            </div>
             <div class="shortcut-row">
                <span>Show Shortcuts</span>
                <span class="shortcut-key">Mod + /</span>
            </div>
            <div style="margin-top: 1.5rem; text-align: right;">
                <button id="close-shortcuts-btn" class="btn btn-secondary">Close</button>
            </div>
        </div>
    </div>
    
    <script nonce="<?php echo CSP_NONCE; ?>">
        window.NotelineConfig = {
            isAuthenticated: <?php echo json_encode($isAuthenticated ?? false); ?>,
            autosaveInterval: <?php echo defined('AUTOSAVE_INTERVAL') ? AUTOSAVE_INTERVAL : 10000; ?>,
            csrfToken: <?php echo json_encode(Csrf::getToken()); ?>
        };
    </script>
    <script type="module" src="assets/app.js?v=<?= $CACHE_BUST ?>"></script>
</body>
</html>
