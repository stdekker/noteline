<?php

class RateLimit {
    private $pdo;
    
    public function __construct($pdo) {
        $this->pdo = $pdo;
    }
    
    /**
     * Check if rate limit is exceeded for a given key (e.g., email address)
     * 
     * @param string $key The identifier (e.g., email or IP)
     * @param string $action The action being rate limited (e.g., 'login_request', 'login_verify')
     * @param int $maxAttempts Maximum number of attempts allowed
     * @param int $windowSeconds Time window in seconds
     * @return bool True if rate limit exceeded, false otherwise
     */
    public function isRateLimited($key, $action, $maxAttempts = 5, $windowSeconds = 900) {
        // Clean up old entries first
        $this->cleanup();
        
        $cutoffTime = date('Y-m-d H:i:s', time() - $windowSeconds);
        
        // Count attempts within the time window
        $stmt = $this->pdo->prepare(
            'SELECT COUNT(*) as attempt_count 
             FROM rate_limits 
             WHERE identifier = ? 
             AND action = ? 
             AND attempted_at > ?'
        );
        $stmt->execute([$key, $action, $cutoffTime]);
        $result = $stmt->fetch();
        
        return $result['attempt_count'] >= $maxAttempts;
    }
    
    /**
     * Record an attempt
     */
    public function recordAttempt($key, $action) {
        $stmt = $this->pdo->prepare(
            'INSERT INTO rate_limits (identifier, action, attempted_at) 
             VALUES (?, ?, NOW())'
        );
        $stmt->execute([$key, $action]);
    }
    
    /**
     * Clean up old rate limit entries (older than 24 hours)
     */
    private function cleanup() {
        $cutoffTime = date('Y-m-d H:i:s', time() - 86400); // 24 hours ago
        $stmt = $this->pdo->prepare('DELETE FROM rate_limits WHERE attempted_at < ?');
        $stmt->execute([$cutoffTime]);
    }
    
    /**
     * Clear rate limits for a specific key/action (e.g., after successful login)
     */
    public function clearLimits($key, $action) {
        $stmt = $this->pdo->prepare(
            'DELETE FROM rate_limits WHERE identifier = ? AND action = ?'
        );
        $stmt->execute([$key, $action]);
    }
}

