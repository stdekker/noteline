<?php
// API Handler for Noteline
// Handles all JSON API endpoints

require_once __DIR__ . '/bootstrap.php';
require_once __DIR__ . '/src/Auth.php';
require_once __DIR__ . '/src/Note.php';

// Set JSON response header
header('Content-Type: application/json');

// Initialize dependencies
$pdo = getDbConnection();
$auth = new Auth($pdo);
$note = new Note($pdo);

// Get request method and path
$method = $_SERVER['REQUEST_METHOD'];
$path = $_GET['action'] ?? '';

// CSRF Protection - Validate token for all state-changing requests
if (in_array($method, ['POST', 'PUT', 'DELETE'])) {
    // Get CSRF token from header or JSON body
    $csrfToken = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? null;
    
    if (!$csrfToken) {
        // Try to get from JSON body as fallback
        $input = json_decode(file_get_contents('php://input'), true);
        $csrfToken = $input['csrf_token'] ?? null;
    }
    
    if (!Csrf::validateToken($csrfToken)) {
        error_log("CSRF token validation failed for path: " . $path . " from IP: " . ($_SERVER['REMOTE_ADDR'] ?? 'unknown'));
        http_response_code(403);
        echo json_encode(['error' => 'Invalid CSRF token']);
        exit;
    }
}

// Helper function to get JSON input
function getJsonInput() {
    return json_decode(file_get_contents('php://input'), true) ?? [];
}

// Helper function to send JSON response
function jsonResponse($data, $status = 200) {
    http_response_code($status);
    echo json_encode($data);
    exit;
}

// Route handling
switch ($path) {
    // Authentication endpoints
    case 'request-login':
        if ($method !== 'POST') jsonResponse(['error' => 'Method not allowed'], 405);
        $input = getJsonInput();
        $result = $auth->requestLogin($input['email'] ?? '');
        jsonResponse($result, $result['success'] ? 200 : 400);
        break;
        
    case 'verify-login':
        if ($method !== 'POST') jsonResponse(['error' => 'Method not allowed'], 405);
        $input = getJsonInput();
        $result = $auth->verifyLogin($input['email'] ?? '', $input['code'] ?? '');
        jsonResponse($result, $result['success'] ? 200 : 400);
        break;
    
    case 'verify-autologin':
        if ($method !== 'POST') jsonResponse(['error' => 'Method not allowed'], 405);
        $input = getJsonInput();
        $result = $auth->verifyAutoLogin($input['token'] ?? '');
        jsonResponse($result, $result['success'] ? 200 : 400);
        break;
        
    case 'logout':
        if ($method !== 'POST') jsonResponse(['error' => 'Method not allowed'], 405);
        $result = $auth->logout();
        jsonResponse($result);
        break;
        
    case 'check-auth':
        jsonResponse(['authenticated' => $auth->isAuthenticated()]);
        break;
    
    // Note endpoints (require authentication)
    case 'notes':
        if (!$auth->isAuthenticated()) jsonResponse(['error' => 'Unauthorized'], 401);
        $userId = $auth->getUserId();
        
        if ($method === 'GET') {
            $notes = $note->getAll($userId);
            jsonResponse(['success' => true, 'notes' => $notes]);
        } elseif ($method === 'POST') {
            $input = getJsonInput();
            $result = $note->create(
                $userId,
                $input['title'] ?? '',
                $input['content'] ?? '',
                $input['labels'] ?? []
            );
            jsonResponse($result, $result['success'] ? 201 : 400);
        } else {
            jsonResponse(['error' => 'Method not allowed'], 405);
        }
        break;
        
    case 'note':
        if (!$auth->isAuthenticated()) jsonResponse(['error' => 'Unauthorized'], 401);
        $userId = $auth->getUserId();
        $noteId = $_GET['id'] ?? 0;
        
        if ($method === 'GET') {
            $noteData = $note->getById($noteId, $userId);
            if (!$noteData) jsonResponse(['error' => 'Note not found'], 404);
            jsonResponse(['success' => true, 'note' => $noteData]);
        } elseif ($method === 'PUT') {
            $input = getJsonInput();
            $result = $note->update(
                $noteId,
                $userId,
                $input['title'] ?? '',
                $input['content'] ?? '',
                $input['labels'] ?? []
            );
            jsonResponse($result, $result['success'] ? 200 : 400);
        } elseif ($method === 'DELETE') {
            $result = $note->delete($noteId, $userId);
            jsonResponse($result);
        } else {
            jsonResponse(['error' => 'Method not allowed'], 405);
        }
        break;
        
    case 'search':
        if (!$auth->isAuthenticated()) jsonResponse(['error' => 'Unauthorized'], 401);
        $userId = $auth->getUserId();
        $query = $_GET['q'] ?? '';
        
        if (empty($query)) {
            jsonResponse(['success' => true, 'notes' => []]);
        }
        
        $results = $note->search($userId, $query);
        jsonResponse(['success' => true, 'notes' => $results]);
        break;
        
    case 'labels':
        if (!$auth->isAuthenticated()) jsonResponse(['error' => 'Unauthorized'], 401);
        $userId = $auth->getUserId();
        $labels = $note->getLabels($userId);
        jsonResponse(['success' => true, 'labels' => $labels]);
        break;
        
    case 'link-notes':
        if (!$auth->isAuthenticated()) jsonResponse(['error' => 'Unauthorized'], 401);
        if ($method !== 'POST') jsonResponse(['error' => 'Method not allowed'], 405);
        $userId = $auth->getUserId();
        $input = getJsonInput();
        $result = $note->linkNotes(
            $input['source_id'] ?? 0,
            $input['target_id'] ?? 0,
            $userId
        );
        jsonResponse($result, $result['success'] ? 201 : 400);
        break;
        
    default:
        jsonResponse(['error' => 'Endpoint not found'], 404);
}
