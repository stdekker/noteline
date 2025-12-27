<?php
/**
 * App menu modal (overlay + dialog)
 * Kept in a partial for maintainability.
 */
?>
<div id="app-menu-overlay" class="nl-overlay" aria-hidden="true"></div>

<div id="app-menu-modal" class="nl-modal" role="dialog" aria-modal="true" aria-labelledby="app-menu-title">
    <div class="nl-modal-header">
        <h3 id="app-menu-title">Actions</h3>
        <button id="app-menu-close-x" class="nl-modal-close" type="button" aria-label="Close menu">×</button>
    </div>

    <div class="nl-modal-body">
        <div class="nl-modal-section">
            <div class="nl-modal-actions">
                <button id="menu-new-note-btn" class="btn btn-primary" type="button">+ Note</button>
                <button id="menu-logout-btn" class="btn btn-secondary" type="button">Logout</button>
            </div>
        </div>

        <div class="nl-modal-section">
            <label class="nl-modal-label" for="menu-note-labels">Labels</label>
            <input type="text" id="menu-note-labels" placeholder="Add labels (comma-separated)" autocomplete="off">
        </div>

        <div class="nl-modal-section">
            <div class="nl-modal-actions">
                <button id="menu-source-btn" class="btn btn-secondary" type="button">Markdown</button>
                <button id="menu-save-btn" class="btn btn-primary" type="button">Save</button>
                <button id="menu-delete-btn" class="btn btn-danger" type="button">Delete</button>
            </div>
        </div>
    </div>
</div>


