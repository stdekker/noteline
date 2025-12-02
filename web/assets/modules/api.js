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
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email })
    });
    return await response.json();
}

export async function verifyLogin(email, code) {
    const response = await fetch('api.php?action=verify-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, code })
    });
    return await response.json();
}

export async function logout() {
    await fetch('api.php?action=logout', { method: 'POST' });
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
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        });
    } else {
        // Create new note
        response = await fetch('api.php?action=notes', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        });
    }
    return await response.json();
}

export async function deleteNote(id) {
    const response = await fetch(`api.php?action=note&id=${id}`, {
        method: 'DELETE'
    });
    return await response.json();
}

export async function searchNotes(query) {
    const response = await fetch(`api.php?action=search&q=${encodeURIComponent(query)}`);
    return await response.json();
}
