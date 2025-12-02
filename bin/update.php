#!/usr/bin/env php
<?php
/**
 * Database Update/Migration Script
 * 
 * This script applies database migrations safely and tracks which ones have been applied.
 * 
 * SECURITY: This script can ONLY be run from the command line for security reasons.
 * 
 * Usage: 
 *   php bin/update.php
 */

// Ensure this script is only run from CLI
if (php_sapi_name() !== 'cli') {
    http_response_code(403);
    die('This script can only be run from the command line for security reasons.');
}

require_once __DIR__ . '/../vendor/autoload.php';
require_once __DIR__ . '/../config/config.php';
require_once __DIR__ . '/../web/database.php';

echo "Noteline Database Migration Tool\n";
echo "=================================\n\n";

try {
    $pdo = getDbConnection();
    
    // Step 1: Ensure migrations tracking table exists
    echo "[1/3] Checking migrations tracking table...\n";
    ensureMigrationsTable($pdo);
    echo "      ✓ Migrations table ready\n\n";
    
    // Step 2: Get list of migrations to apply
    echo "[2/3] Checking for pending migrations...\n";
    $migrations = getMigrations();
    $appliedMigrations = getAppliedMigrations($pdo);
    $pendingMigrations = array_diff($migrations, $appliedMigrations);
    
    if (empty($pendingMigrations)) {
        echo "      ✓ No pending migrations. Database is up to date!\n\n";
    } else {
        echo "      Found " . count($pendingMigrations) . " pending migration(s)\n\n";
        
        // Step 3: Apply each pending migration
        echo "[3/3] Applying migrations...\n";
        foreach ($pendingMigrations as $migration) {
            echo "      → Applying: {$migration}...\n";
            applyMigration($pdo, $migration);
            echo "        ✓ Success\n";
        }
        echo "\n";
    }
    
    echo "=================================\n";
    echo "Migration completed successfully!\n";
    echo "Database is now up to date.\n\n";
    
    // Show summary
    $totalApplied = count(getAppliedMigrations($pdo));
    echo "Total migrations applied: {$totalApplied}\n";
    
} catch (Exception $e) {
    echo "\n✗ ERROR: Migration failed!\n";
    echo "Error: " . $e->getMessage() . "\n";
    echo "\nPlease check the error and try again.\n";
    error_log("Migration error: " . $e->getMessage());
    exit(1);
}

/**
 * Ensure the migrations tracking table exists
 */
function ensureMigrationsTable($pdo) {
    $sql = "CREATE TABLE IF NOT EXISTS migrations (
        id INT AUTO_INCREMENT PRIMARY KEY,
        migration VARCHAR(255) NOT NULL UNIQUE,
        applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_migration (migration)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci";
    
    $pdo->exec($sql);
}

/**
 * Get list of all available migrations
 */
function getMigrations() {
    return [
        '001_add_rate_limits_table',
        '002_extend_login_code_column',
        // Add future migrations here
        // '003_add_new_feature',
    ];
}

/**
 * Get list of already applied migrations
 */
function getAppliedMigrations($pdo) {
    $stmt = $pdo->query("SELECT migration FROM migrations ORDER BY id");
    return $stmt->fetchAll(PDO::FETCH_COLUMN);
}

/**
 * Apply a specific migration
 */
function applyMigration($pdo, $migration) {
    try {
        // Execute the migration
        // Note: DDL statements (CREATE TABLE, ALTER TABLE) cause implicit commits in MySQL
        // so we don't wrap them in transactions
        switch ($migration) {
            case '001_add_rate_limits_table':
                migration_001_add_rate_limits_table($pdo);
                break;
            
            case '002_extend_login_code_column':
                migration_002_extend_login_code_column($pdo);
                break;
                
            // Add future migration cases here
            // case '003_add_new_feature':
            //     migration_003_add_new_feature($pdo);
            //     break;
            
            default:
                throw new Exception("Unknown migration: {$migration}");
        }
        
        // Record the migration as applied
        $stmt = $pdo->prepare("INSERT INTO migrations (migration) VALUES (?)");
        $stmt->execute([$migration]);
        
    } catch (Exception $e) {
        throw new Exception("Failed to apply {$migration}: " . $e->getMessage());
    }
}

// ============================================================================
// MIGRATION DEFINITIONS
// ============================================================================

/**
 * Migration 001: Add rate_limits table for security
 */
function migration_001_add_rate_limits_table($pdo) {
    $sql = "CREATE TABLE IF NOT EXISTS rate_limits (
        id INT AUTO_INCREMENT PRIMARY KEY,
        identifier VARCHAR(255) NOT NULL,
        action VARCHAR(50) NOT NULL,
        attempted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_identifier_action (identifier, action, attempted_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci";
    
    $pdo->exec($sql);
}

/**
 * Migration 002: Extend login_code column for opaque autologin tokens
 * Changes from CHAR(8) to VARCHAR(64) to support 64-char hex tokens
 */
function migration_002_extend_login_code_column($pdo) {
    $sql = "ALTER TABLE users MODIFY COLUMN login_code VARCHAR(64) DEFAULT NULL";
    $pdo->exec($sql);
}

// Add future migration functions here following this pattern:
// function migration_003_add_new_feature($pdo) {
//     $sql = "ALTER TABLE ...";
//     $pdo->exec($sql);
// }

