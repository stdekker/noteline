<?php

if (php_sapi_name() !== 'cli') {
    die("This script must be run from the command line.\n");
}

require_once __DIR__ . '/../web/database.php';

function showUsage() {
    echo "Usage: php bin/clear-articles.php [email]\n";
    echo "  - If email is provided, clears all articles for that user\n";
    echo "  - If no email is provided, clears ALL articles for ALL users\n";
    echo "\nExamples:\n";
    echo "  php bin/clear-articles.php user@example.com  # Clear articles for specific user\n";
    echo "  php bin/clear-articles.php                   # Clear ALL articles\n";
    exit(1);
}

$pdo = getDbConnection();

// Check if email argument provided
$email = null;
$userId = null;

if ($argc > 1) {
    if ($argv[1] === '--help' || $argv[1] === '-h') {
        showUsage();
    }
    
    $email = $argv[1];
    
    // Validate and get user
    $stmt = $pdo->prepare("SELECT id FROM users WHERE email = ?");
    $stmt->execute([$email]);
    $user = $stmt->fetch();
    
    if (!$user) {
        echo "Error: User '$email' not found.\n";
        exit(1);
    }
    
    $userId = $user['id'];
}

// Get count of articles to be deleted
if ($userId) {
    $stmt = $pdo->prepare("SELECT COUNT(*) as count FROM notes WHERE user_id = ?");
    $stmt->execute([$userId]);
} else {
    $stmt = $pdo->query("SELECT COUNT(*) as count FROM notes");
}
$result = $stmt->fetch();
$count = $result['count'];

if ($count === 0) {
    if ($userId) {
        echo "No articles found for user '$email'.\n";
    } else {
        echo "No articles found in the database.\n";
    }
    exit(0);
}

// Confirm deletion
if ($userId) {
    echo "This will delete $count article(s) for user '$email'.\n";
} else {
    echo "WARNING: This will delete ALL $count article(s) for ALL users!\n";
}

echo "Are you sure you want to continue? (y/N): ";
$handle = fopen("php://stdin", "r");
$line = fgets($handle);
fclose($handle);

if (trim(strtolower($line)) !== 'y') {
    echo "Operation cancelled.\n";
    exit(0);
}

// Delete articles
try {
    $pdo->beginTransaction();
    
    if ($userId) {
        $stmt = $pdo->prepare("DELETE FROM notes WHERE user_id = ?");
        $stmt->execute([$userId]);
    } else {
        $pdo->exec("DELETE FROM notes");
    }
    
    $pdo->commit();
    
    if ($userId) {
        echo "Successfully deleted $count article(s) for user '$email'.\n";
    } else {
        echo "Successfully deleted all $count article(s).\n";
    }
    
} catch (Exception $e) {
    $pdo->rollBack();
    echo "Error: " . $e->getMessage() . "\n";
    exit(1);
}

