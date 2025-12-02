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

// Prepare view data
$isAuthenticated = isset($_SESSION['user_id']);

// Load the appropriate view
if ($isAuthenticated) {
    require __DIR__ . '/views/app.php';
} else {
    require __DIR__ . '/views/login.php';
}
