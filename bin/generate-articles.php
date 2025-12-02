<?php

if (php_sapi_name() !== 'cli') {
    die("This script must be run from the command line.\n");
}

require_once __DIR__ . '/../web/database.php';

function showUsage() {
    echo "Usage: php bin/generate-articles.php <email> <count> <range>\n";
    echo "Example: php bin/generate-articles.php user@example.com 10 \"1 year\"\n";
    echo "       php bin/generate-articles.php user@example.com 5 \"6 months\"\n";
    exit(1);
}

if ($argc < 4) {
    showUsage();
}

$email = $argv[1];
$count = (int)$argv[2];
$rangeStr = $argv[3];

if ($count <= 0) {
    echo "Error: Count must be a positive integer.\n";
    exit(1);
}

$pdo = getDbConnection();

// 1. Get User ID
$stmt = $pdo->prepare("SELECT id FROM users WHERE email = ?");
$stmt->execute([$email]);
$user = $stmt->fetch();

if (!$user) {
    echo "Error: User '$email' not found.\n";
    exit(1);
}

$userId = $user['id'];

// 2. Parse Range
if (!preg_match('/^(\d+)\s+(year|month|day)s?$/i', $rangeStr, $matches)) {
    echo "Error: Invalid range format. Use 'N year(s)', 'N month(s)', or 'N day(s)'.\n";
    exit(1);
}

$amount = (int)$matches[1];
$unit = strtolower($matches[2]);
// Add 's' if missing for strtotime
$unit .= 's'; 

$endTime = time();
$startTime = strtotime("-$amount $unit");

if ($startTime === false) {
     echo "Error: Could not calculate start time from range '$rangeStr'.\n";
     exit(1);
}

echo "Generating $count articles for $email over the last $rangeStr...\n";

// 3. Lorem Ipsum Generator
function generateLoremIpsum($words = 50) {
    $lorem = "Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat. Duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla pariatur. Excepteur sint occaecat cupidatat non proident, sunt in culpa qui officia deserunt mollit anim id est laborum.";
    $wordList = str_word_count($lorem, 1);
    $text = [];
    for ($i = 0; $i < $words; $i++) {
        $text[] = $wordList[array_rand($wordList)];
    }
    return ucfirst(implode(' ', $text)) . '.';
}

function generateTitle() {
    return rtrim(generateLoremIpsum(rand(3, 8)), '.');
}

function generateContent() {
    $paragraphs = rand(2, 5);
    $content = "";
    for ($i = 0; $i < $paragraphs; $i++) {
        $content .= generateLoremIpsum(rand(30, 100)) . "\n\n";
    }
    return trim($content);
}

// 4. Generate and Insert
$pdo->beginTransaction();

try {
    $stmt = $pdo->prepare("INSERT INTO notes (user_id, title, content, created_at, updated_at) VALUES (?, ?, ?, ?, ?)");
    
    for ($i = 0; $i < $count; $i++) {
        $randomTimestamp = rand($startTime, $endTime);
        $dateStr = date('Y-m-d H:i:s', $randomTimestamp);
        
        $title = generateTitle();
        $content = generateContent();
        
        $stmt->execute([$userId, $title, $content, $dateStr, $dateStr]);
        
        if (($i + 1) % 10 === 0) {
            echo "Generated " . ($i + 1) . " articles...\n";
        }
    }
    
    $pdo->commit();
    echo "Successfully created $count articles.\n";
    
} catch (Exception $e) {
    $pdo->rollBack();
    echo "Error: " . $e->getMessage() . "\n";
    exit(1);
}

