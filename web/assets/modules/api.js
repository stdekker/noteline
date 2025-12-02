// Helper function to get CSRF token
function getCsrfToken() {
    return window.NotelineConfig?.csrfToken || '';
}

// Helper function to create headers with CSRF token
function getHeaders(includeContentType = true) {
    const headers = {
        'X-CSRF-Token': getCsrfToken()
    };
    if (includeContentType) {
        headers['Content-Type'] = 'application/json';
    }
    return headers;
}

export async function checkAuth() {
    // Use pre-loaded config if available to save a request
    if (window.NotelineConfig && window.NotelineConfig.isAuthenticated !== undefined) {
        return { authenticated: window.NotelineConfig.isAuthenticated };
    }

    const response = await fetch('api.php?action=check-auth');
    return await response.json();
}

export async function requestLogin(email) {
    const response = await fetch('api.php?action=request-login', {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({ email })
    });
    return await response.json();
}

export async function verifyLogin(email, code) {
    const response = await fetch('api.php?action=verify-login', {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({ email, code })
    });
    return await response.json();
}

export async function logout() {
    await fetch('api.php?action=logout', { 
        method: 'POST',
        headers: getHeaders(false)
    });
}

export async function fetchNotes() {
    const response = await fetch('api.php?action=notes');
    return await response.json();
}

export async function fetchNote(id) {
    const response = await fetch(`api.php?action=note&id=${id}`);
    return await response.json();
}

export async function saveNote(noteData) {
    const { id, title, content, labels } = noteData;
    const data = { title, content, labels };

    let response;
    if (id) {
        // Update existing note
        response = await fetch(`api.php?action=note&id=${id}`, {
            method: 'PUT',
            headers: getHeaders(),
            body: JSON.stringify(data)
        });
    } else {
        // Create new note
        response = await fetch('api.php?action=notes', {
            method: 'POST',
            headers: getHeaders(),
            body: JSON.stringify(data)
        });
    }
    return await response.json();
}

export async function deleteNote(id) {
    const response = await fetch(`api.php?action=note&id=${id}`, {
        method: 'DELETE',
        headers: getHeaders(false)
    });
    return await response.json();
}

export async function searchNotes(query) {
    const response = await fetch(`api.php?action=search&q=${encodeURIComponent(query)}`);
    return await response.json();
}
