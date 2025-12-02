<?php
// This script checks if the current config.php has all the constants defined in config.example.php

$configFile = __DIR__ . '/../config/config.php';
$exampleFile = __DIR__ . '/../config/config.example.php';

if (!file_exists($configFile)) {
    echo "ERROR: config/config.php not found!\n";
    exit(1);
}

if (!file_exists($exampleFile)) {
    echo "WARNING: config/config.example.php not found. Cannot verify configuration.\n";
    exit(0);
}

// Read example file to find defined constants
$exampleContent = file_get_contents($exampleFile);
preg_match_all("/define\(\s*['\"]([^'\"]+)['\"]/", $exampleContent, $matches);
$expectedConstants = $matches[1];

// Load actual config
require_once $configFile;

$missing = [];
foreach ($expectedConstants as $const) {
    if (!defined($const)) {
        $missing[] = $const;
    }
}

if (!empty($missing)) {
    echo "\nWARNING: The following configuration constants are missing in your config/config.php:\n";
    foreach ($missing as $const) {
        echo " - $const\n";
    }
    echo "Please check config/config.example.php for reference.\n\n";
    exit(0); // Exit 0 to not fail deployment, just warn
}

echo "Configuration check passed.\n";
exit(0);
