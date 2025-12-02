# Database Migrations Guide

## Overview

Noteline uses a simple but effective database migration system to manage schema changes over time. All migrations are tracked in the database to ensure each migration runs only once.

## Running Migrations

### CLI (Recommended and Only Method)

```bash
# From project root
php bin/update.php

# Or make it executable
chmod +x bin/update.php
./bin/update.php
```

**Security Note**: For security reasons, `update.php` can ONLY be executed from the command line. Web access is blocked.

### What Happens

1. Creates `migrations` tracking table (if it doesn't exist)
2. Checks which migrations have already been applied
3. Applies any pending migrations in order
4. Records each successful migration

### Example Output

```
Noteline Database Migration Tool
=================================

[1/3] Checking migrations tracking table...
      ✓ Migrations table ready

[2/3] Checking for pending migrations...
      Found 1 pending migration(s)

[3/3] Applying migrations...
      → Applying: 001_add_rate_limits_table...
        ✓ Success

=================================
Migration completed successfully!
Database is now up to date.

Total migrations applied: 1
```

## Current Migrations

### 001_add_rate_limits_table
**Purpose**: Adds the `rate_limits` table for authentication rate limiting security feature.

**Changes**:
- Creates `rate_limits` table with columns: id, identifier, action, attempted_at
- Adds index on (identifier, action, attempted_at) for performance

**Required for**: Security hardening (OWASP compliance)

## Creating New Migrations

### Step 1: Add Migration to List

Edit `bin/update.php` and add your migration to the `getMigrations()` function:

```php
function getMigrations() {
    return [
        '001_add_rate_limits_table',
        '002_your_new_migration',  // Add here
    ];
}
```

### Step 2: Define Migration Function

Add the migration function at the bottom of `bin/update.php`:

```php
/**
 * Migration 002: Description of what this does
 */
function migration_002_your_new_migration($pdo) {
    // Example: Add a new column
    $sql = "ALTER TABLE notes ADD COLUMN archived BOOLEAN DEFAULT FALSE";
    $pdo->exec($sql);
    
    // Example: Create a new table
    $sql = "CREATE TABLE IF NOT EXISTS categories (
        id INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(100) NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci";
    $pdo->exec($sql);
}
```

### Step 3: Add Case Statement

Add a case in the `applyMigration()` function:

```php
switch ($migration) {
    case '001_add_rate_limits_table':
        migration_001_add_rate_limits_table($pdo);
        break;
        
    case '002_your_new_migration':
        migration_002_your_new_migration($pdo);
        break;
}
```

### Step 4: Test

```bash
php bin/update.php
```

## Migration Best Practices

### Naming Convention
- Use format: `NNN_descriptive_name`
- Numbers should be sequential: 001, 002, 003, etc.
- Use underscores, not hyphens
- Keep names concise but descriptive

### Writing Safe Migrations

1. **DDL Auto-Commits**: DDL statements (CREATE, ALTER, DROP) cause implicit commits in MySQL and cannot be rolled back
2. **Be Idempotent**: Use `IF NOT EXISTS` or `IF EXISTS` where possible to make migrations safe to re-run
3. **Test First**: Always test migrations in development before production
4. **Backup First**: Always backup your database before running migrations in production
5. **Small Changes**: Keep migrations focused on one logical change
6. **No Data Loss**: Avoid DROP commands unless absolutely necessary
7. **Data Migrations**: For data-only changes (UPDATE/INSERT), consider using transactions in the migration function itself

### Examples

#### Adding a Column
```php
$sql = "ALTER TABLE users ADD COLUMN last_login TIMESTAMP NULL";
$pdo->exec($sql);
```

#### Adding an Index
```php
$sql = "CREATE INDEX idx_user_email ON users(email)";
$pdo->exec($sql);
```

#### Modifying Data
```php
// For data-only changes, you can use transactions if needed
$pdo->beginTransaction();
try {
    $sql = "UPDATE notes SET archived = FALSE WHERE archived IS NULL";
    $pdo->exec($sql);
    $pdo->commit();
} catch (Exception $e) {
    $pdo->rollBack();
    throw $e;
}

// Or for simple updates without transaction
$sql = "UPDATE notes SET archived = FALSE WHERE archived IS NULL";
$pdo->exec($sql);
```

#### Creating a Table
```php
$sql = "CREATE TABLE IF NOT EXISTS new_table (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(255) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci";
$pdo->exec($sql);
```

## Troubleshooting

### Migration Fails Mid-Way
- **DDL Migrations**: Changes cannot be rolled back (DDL auto-commits in MySQL)
- **Data Migrations**: If you use transactions in your migration function, they will rollback
- Use `IF NOT EXISTS` / `IF EXISTS` to make DDL migrations idempotent
- Fix the migration and run again

### Need to Re-Run a Migration
If you need to re-run a migration (in development only):

```sql
-- Delete the migration record
DELETE FROM migrations WHERE migration = '002_your_migration';
```

Then run `php bin/update.php` again.

### Check Migration Status
```sql
-- See which migrations have been applied
SELECT * FROM migrations ORDER BY id;
```

### Reset All Migrations (Development Only - DANGEROUS)
```sql
-- WARNING: This will not undo schema changes, only the tracking
DROP TABLE migrations;
```

## Production Deployment Checklist

1. ✅ Backup the database
2. ✅ Test migrations in staging environment
3. ✅ Put application in maintenance mode (if necessary)
4. ✅ Run migrations: `php bin/update.php`
5. ✅ Verify application functionality
6. ✅ Monitor error logs
7. ✅ Remove maintenance mode

## Security Features

- ✅ **CLI Only**: Cannot be accessed via web browser
- ✅ **Idempotent DDL**: Use `IF NOT EXISTS` / `IF EXISTS` to safely re-run schema changes
- ✅ **Transaction Support**: Data-only migrations can use transactions if needed
- ✅ **One-Time Execution**: Migrations are tracked and never run twice
- ✅ **Error Logging**: All errors are logged to server error log

## Migration Tracking Table

The system automatically creates this table:

```sql
CREATE TABLE migrations (
    id INT AUTO_INCREMENT PRIMARY KEY,
    migration VARCHAR(255) NOT NULL UNIQUE,
    applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_migration (migration)
) ENGINE=InnoDB;
```

This tracks which migrations have been successfully applied.

## Common Migration Tasks

### Adding Security Features
See `001_add_rate_limits_table` as an example of adding security-related tables.

### Schema Changes
```php
// Add column with default
ALTER TABLE notes ADD COLUMN priority INT DEFAULT 0

// Modify column type
ALTER TABLE notes MODIFY COLUMN title VARCHAR(1000)

// Add foreign key
ALTER TABLE notes ADD CONSTRAINT fk_user 
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
```

### Data Migrations
```php
// Update existing data
UPDATE notes SET updated_at = created_at WHERE updated_at IS NULL

// Populate new column based on existing data
UPDATE users SET display_name = email WHERE display_name IS NULL
```

## Support

For questions or issues:
1. Check the error message in console output
2. Check server error logs
3. Review this documentation
4. Check `SECURITY_IMPLEMENTATION_SUMMARY.md` for security-related migrations

---

**Last Updated**: December 2, 2025

