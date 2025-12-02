<?php
// Bootstrap file for Noteline
// Handles session initialization and routing

require_once __DIR__ . '/bootstrap.php';

// Route to API or HTML view
$requestUri = $_SERVER['REQUEST_URI'];
$scriptName = dirname($_SERVER['SCRIPT_NAME']);
$path = str_replace($scriptName, '', parse_url($requestUri, PHP_URL_PATH));

// API requests
if (strpos($path, '/api.php') !== false || isset($_GET['action'])) {
    require_once __DIR__ . '/api.php';
    exit;
}

// Handle autologin token (opaque URL with no identifiable information)
if (isset($_GET['autologin']) && !empty($_GET['autologin'])) {
    require_once __DIR__ . '/src/Auth.php';
    $pdo = getDbConnection();
    $auth = new Auth($pdo);
    $result = $auth->verifyAutoLogin($_GET['autologin']);
    
    // Redirect to clean URL (remove token from URL)
    $baseUrl = (isset($_SERVER['HTTPS']) && $_SERVER['HTTPS'] === 'on' ? 'https' : 'http') . '://' . $_SERVER['HTTP_HOST'];
    $basePath = dirname($_SERVER['SCRIPT_NAME']);
    $redirectUrl = $baseUrl . ($basePath !== '/' ? $basePath : '') . '/';
    
    header('Location: ' . $redirectUrl);
    exit;
}

// Prepare view data
$isAuthenticated = isset($_SESSION['user_id']);

// Load the appropriate view
if ($isAuthenticated) {
    require __DIR__ . '/views/app.php';
} else {
    require __DIR__ . '/views/login.php';
}
