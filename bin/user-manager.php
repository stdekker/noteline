<?php

if (php_sapi_name() !== 'cli') {
    die("This script must be run from the command line.\n");
}

require_once __DIR__ . '/../web/database.php';

function showUsage() {
    echo "Usage:\n";
    echo "  php bin/user-manager.php list\n";
    echo "  php bin/user-manager.php add <email>\n";
    echo "  php bin/user-manager.php update <current_email> <new_email>\n";
    echo "  php bin/user-manager.php delete <email>\n";
    echo "  php bin/user-manager.php login <email>\n";
    exit(1);
}

if ($argc < 2) {
    showUsage();
}

$command = $argv[1];
$pdo = getDbConnection();

switch ($command) {
    case 'list':
        listUsers($pdo);
        break;
    case 'add':
        if ($argc < 3) {
            echo "Error: Email required.\n";
            showUsage();
        }
        addUser($pdo, $argv[2]);
        break;
    case 'update':
        if ($argc < 4) {
            echo "Error: Current email and new email required.\n";
            showUsage();
        }
        updateUser($pdo, $argv[2], $argv[3]);
        break;
    case 'delete':
        if ($argc < 3) {
            echo "Error: Email required.\n";
            showUsage();
        }
        deleteUser($pdo, $argv[2]);
        break;
    case 'login':
        if ($argc < 3) {
            echo "Error: Email required.\n";
            showUsage();
        }
        generateLoginLink($pdo, $argv[2]);
        break;
    default:
        echo "Unknown command: $command\n";
        showUsage();
}

function listUsers($pdo) {
    echo "Registered Users:\n";
    echo str_repeat("-", 40) . "\n";
    echo sprintf("%-5s | %-30s\n", "ID", "Email");
    echo str_repeat("-", 40) . "\n";

    $stmt = $pdo->query("SELECT id, email FROM users ORDER BY id");
    $users = $stmt->fetchAll();

    if (empty($users)) {
        echo "No users found.\n";
    } else {
        foreach ($users as $user) {
            echo sprintf("%-5d | %-30s\n", $user['id'], $user['email']);
        }
    }
    echo str_repeat("-", 40) . "\n";
}

function addUser($pdo, $email) {
    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
        echo "Error: Invalid email address.\n";
        exit(1);
    }

    // Check if exists
    $stmt = $pdo->prepare("SELECT id FROM users WHERE email = ?");
    $stmt->execute([$email]);
    if ($stmt->fetch()) {
        echo "Error: User with this email already exists.\n";
        exit(1);
    }

    try {
        $stmt = $pdo->prepare("INSERT INTO users (email) VALUES (?)");
        $stmt->execute([$email]);
        echo "User added successfully: $email\n";
    } catch (PDOException $e) {
        echo "Error adding user: " . $e->getMessage() . "\n";
        exit(1);
    }
}

function updateUser($pdo, $currentEmail, $newEmail) {
    if (!filter_var($newEmail, FILTER_VALIDATE_EMAIL)) {
        echo "Error: Invalid new email address.\n";
        exit(1);
    }

    // Check if current user exists
    $stmt = $pdo->prepare("SELECT id FROM users WHERE email = ?");
    $stmt->execute([$currentEmail]);
    $user = $stmt->fetch();

    if (!$user) {
        echo "Error: User '$currentEmail' not found.\n";
        exit(1);
    }

    // Check if new email already taken
    $stmt = $pdo->prepare("SELECT id FROM users WHERE email = ?");
    $stmt->execute([$newEmail]);
    if ($stmt->fetch()) {
        echo "Error: Email '$newEmail' is already in use.\n";
        exit(1);
    }

    try {
        $stmt = $pdo->prepare("UPDATE users SET email = ? WHERE id = ?");
        $stmt->execute([$newEmail, $user['id']]);
        echo "User updated successfully: $currentEmail -> $newEmail\n";
    } catch (PDOException $e) {
        echo "Error updating user: " . $e->getMessage() . "\n";
        exit(1);
    }
}

function deleteUser($pdo, $email) {
    // Check if exists
    $stmt = $pdo->prepare("SELECT id FROM users WHERE email = ?");
    $stmt->execute([$email]);
    $user = $stmt->fetch();

    if (!$user) {
        echo "Error: User not found.\n";
        exit(1);
    }

    echo "Are you sure you want to delete user '$email'? This will delete ALL their notes and data. (y/N): ";
    $handle = fopen("php://stdin", "r");
    $line = fgets($handle);
    if (trim(strtolower($line)) != 'y') {
        echo "Operation cancelled.\n";
        exit;
    }

    try {
        $pdo->beginTransaction();
        
        $stmt = $pdo->prepare("DELETE FROM users WHERE id = ?");
        $stmt->execute([$user['id']]);
        
        $pdo->commit();
        echo "User deleted successfully.\n";
    } catch (PDOException $e) {
        $pdo->rollBack();
        echo "Error deleting user: " . $e->getMessage() . "\n";
        exit(1);
    }
}

function generateLoginLink($pdo, $email) {
    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
        echo "Error: Invalid email address.\n";
        exit(1);
    }

    // Check if user exists
    $stmt = $pdo->prepare("SELECT id FROM users WHERE email = ?");
    $stmt->execute([$email]);
    $user = $stmt->fetch();

    if (!$user) {
        echo "Error: User not found.\n";
        exit(1);
    }

    // Generate random 8-character code (same as Auth class)
    $chars = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    $code = '';
    for ($i = 0; $i < LOGIN_CODE_LENGTH; $i++) {
        $code .= $chars[random_int(0, strlen($chars) - 1)];
    }

    // Set expiration (same as Auth class)
    $expires = date('Y-m-d H:i:s', time() + LOGIN_CODE_VALIDITY);

    // Update user with login code
    try {
        $stmt = $pdo->prepare('UPDATE users SET login_code = ?, login_code_expires = ? WHERE email = ?');
        $stmt->execute([$code, $expires, $email]);

        // Determine the base URL (you may need to adjust this based on your setup)
        $baseUrl = getenv('APP_URL') ?: 'http://localhost';
        $loginUrl = $baseUrl . '/?email=' . urlencode($email) . '&code=' . urlencode($code);

        echo "\n";
        echo "Auto-login link generated for: $email\n";
        echo str_repeat("-", 60) . "\n";
        echo "Login Code: $code\n";
        echo "Expires: $expires\n";
        echo "\n";
        echo "Login URL:\n";
        echo "$loginUrl\n";
        echo "\n";
        echo "This link will expire in " . (LOGIN_CODE_VALIDITY / 60) . " minutes.\n";
        echo str_repeat("-", 60) . "\n";
    } catch (PDOException $e) {
        echo "Error generating login link: " . $e->getMessage() . "\n";
        exit(1);
    }
}
