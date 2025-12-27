<?php $CACHE_BUST = 25; ?>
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
        <?php include __DIR__ . '/partials/menu-fab.php'; ?>
        <?php include __DIR__ . '/partials/menu-modal.php'; ?>

        <!-- Accessible header (visually hidden) -->
        <header class="sr-only">
            <h1>Noteline</h1>
        </header>
        
        <main>
            <section id="editor-section" style="display: none;">
                <div id="editor-header">
                    <div style="display: flex; align-items: center; justify-content: space-between;">
                        <input type="text" id="note-title" placeholder="Note title...">
                    </div>
                    <div class="editor-actions">
                        <input type="text" id="note-labels" placeholder="Add labels (comma-separated)">
                        <button id="toggle-mode-btn" class="btn btn-secondary" title="Switch between Visual and Markdown">Markdown</button>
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
                        <button id="bm-link" class="bm-btn">Link</button>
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

        <!-- Link Modal -->
        <div id="link-modal-overlay" class="modal-overlay"></div>
        <div id="link-modal" class="link-modal">
            <h3>Insert Link</h3>
            <div class="link-modal-field">
                <label for="link-url">URL</label>
                <input type="url" id="link-url" placeholder="https://example.com">
            </div>
            <div class="link-modal-field">
                <label for="link-text">Link Text</label>
                <input type="text" id="link-text" placeholder="Display text">
            </div>
            <div class="link-modal-actions">
                <button id="link-remove-btn" class="btn btn-danger">Remove Link</button>
                <div class="link-modal-actions-right">
                    <button id="link-cancel-btn" class="btn btn-secondary">Cancel</button>
                    <button id="link-save-btn" class="btn btn-primary">Save</button>
                </div>
            </div>
        </div>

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
                <span>Toggle Markdown/Visual</span>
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
