<?php
// Configuration File Template
// Copy this file to config.php and update with your environment settings
// Do not commit config.php to version control

// Database Configuration
define('DB_HOST', 'localhost');
define('DB_NAME', 'noteline');
define('DB_USER', 'user');
define('DB_PASS', 'password');

// Session Configuration
define('SESSION_NAME', 'noteline_session');
define('SESSION_LIFETIME', 86400); // 24 hours

// Security Configuration
define('LOGIN_CODE_LENGTH', 8);
define('LOGIN_CODE_VALIDITY', 300); // 5 minutes in seconds

// SMTP Configuration
define('SMTP_HOST', 'localhost');
define('SMTP_PORT', 1025);
define('SMTP_AUTH', false); // Set to true if authentication is required
define('SMTP_USERNAME', '');
define('SMTP_PASSWORD', '');
define('SMTP_SECURE', ''); // 'tls', 'ssl', or ''
define('SMTP_FROM_EMAIL', 'noreply@example.com');
define('SMTP_FROM_NAME', 'Noteline');

// Editor Configuration
define('AUTOSAVE_INTERVAL', 10000); // Autosave interval in milliseconds (10 seconds)
