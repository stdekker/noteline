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

// Load security classes
require_once __DIR__ . '/src/Csrf.php';
require_once __DIR__ . '/src/RateLimit.php';

// Session initialization
if (session_status() === PHP_SESSION_NONE) {
    ini_set('session.cookie_httponly', 1);
    ini_set('session.use_strict_mode', 1);
    session_name(SESSION_NAME);
    
    // Automatically detect HTTPS
    $isHttps = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') 
               || (!empty($_SERVER['SERVER_PORT']) && $_SERVER['SERVER_PORT'] == 443)
               || (!empty($_SERVER['HTTP_X_FORWARDED_PROTO']) && $_SERVER['HTTP_X_FORWARDED_PROTO'] === 'https');
    
    session_set_cookie_params([
        'lifetime' => SESSION_LIFETIME,
        'path' => '/',
        'domain' => '',
        'secure' => $isHttps, // Automatically enabled for HTTPS
        'httponly' => true,
        'samesite' => 'Strict'
    ]);
    session_start();
}

// Generate CSP nonce for inline scripts
$cspNonce = base64_encode(random_bytes(16));
define('CSP_NONCE', $cspNonce);

// Content Security Policy
// Allow scripts from self and esm.sh CDN (for Tiptap), inline styles, and restrict other resources
// Use nonce for inline config scripts
header("Content-Security-Policy: " .
    "default-src 'self'; " .
    "script-src 'self' https://esm.sh 'nonce-" . $cspNonce . "'; " .
    "style-src 'self' 'unsafe-inline'; " .
    "img-src 'self' data: https:; " .
    "font-src 'self'; " .
    "connect-src 'self' https://esm.sh; " .
    "frame-ancestors 'none'; " .
    "base-uri 'self'; " .
    "form-action 'self'"
);

// Additional security headers
header("X-Content-Type-Options: nosniff");
header("X-Frame-Options: DENY");
header("X-XSS-Protection: 1; mode=block");
header("Referrer-Policy: strict-origin-when-cross-origin");
