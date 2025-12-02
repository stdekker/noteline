<?php
// Bootstrap file for Noteline
// Handles initialization, configuration loading, and session setup

// Load Composer autoloader
require_once __DIR__ . '/../vendor/autoload.php';

// Load configuration
$configFile = __DIR__ . '/../config/config.php';
if (!file_exists($configFile)) {
    die('Configuration file not found. Please copy config/config.example.php to config/config.php and configure it.');
}
require_once $configFile;

// Load database connection logic
require_once __DIR__ . '/database.php';

// Session initialization
if (session_status() === PHP_SESSION_NONE) {
    ini_set('session.cookie_httponly', 1);
    ini_set('session.use_strict_mode', 1);
    session_name(SESSION_NAME);
    session_set_cookie_params([
        'lifetime' => SESSION_LIFETIME,
        'path' => '/',
        'domain' => '',
        'secure' => false, // Set to true in production with HTTPS
        'httponly' => true,
        'samesite' => 'Strict'
    ]);
    session_start();
}
