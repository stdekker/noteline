<?php

use PHPMailer\PHPMailer\PHPMailer;
use PHPMailer\PHPMailer\Exception;

class Auth {
    private $pdo;
    private $rateLimit;
    private $authLogPath;
    
    public function __construct($pdo) {
        $this->pdo = $pdo;
        $this->rateLimit = new RateLimit($pdo);
        $this->authLogPath = __DIR__ . '/../../log/auth.log';
    }
    
    /**
     * Log authentication events to dedicated log file outside web directory
     */
    private function authLog($message) {
        $logDir = dirname($this->authLogPath);
        if (!is_dir($logDir)) {
            mkdir($logDir, 0750, true);
        }
        
        $timestamp = date('Y-m-d H:i:s');
        $logEntry = "[{$timestamp}] {$message}" . PHP_EOL;
        file_put_contents($this->authLogPath, $logEntry, FILE_APPEND | LOCK_EX);
    }
    
    /**
     * Generate and send login code to user's email
     */
    public function requestLogin($email) {
        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
            return ['success' => false, 'error' => 'Invalid email address'];
        }
        
        // Check rate limit - max 5 attempts per 15 minutes
        if ($this->rateLimit->isRateLimited($email, 'login_request', 5, 900)) {
            $this->authLog("RATE_LIMIT login_request: {$email}");
            return ['success' => false, 'error' => 'Too many login attempts. Please try again later.'];
        }
        
        // Record this attempt
        $this->rateLimit->recordAttempt($email, 'login_request');
        
        // Generate random 8-character code
        $code = $this->generateCode(LOGIN_CODE_LENGTH);
        $expires = date('Y-m-d H:i:s', time() + LOGIN_CODE_VALIDITY);
        
        // Find user
        $stmt = $this->pdo->prepare('SELECT id FROM users WHERE email = ?');
        $stmt->execute([$email]);
        $user = $stmt->fetch();
        
        if (!$user) {
            // For security reasons, we don't want to reveal if an email exists or not
            // So we pretend we sent the email, but we actually don't
            // Or we could return an error if we want to be explicit (requested: only allow pre-configured mail addresses)
            $this->authLog("LOGIN_DENIED unknown_user: {$email} IP: " . ($_SERVER['REMOTE_ADDR'] ?? 'unknown'));
            return ['success' => false, 'error' => 'Access denied. Please contact administrator.'];
        }
        
        $this->authLog("LOGIN_REQUEST user: {$email} IP: " . ($_SERVER['REMOTE_ADDR'] ?? 'unknown'));
        
        $stmt = $this->pdo->prepare('UPDATE users SET login_code = ?, login_code_expires = ? WHERE email = ?');
        $stmt->execute([$code, $expires, $email]);
        
        // Send email
        $sent = $this->sendLoginEmail($email, $code);
        
        return [
            'success' => $sent,
            'error' => $sent ? null : 'Failed to send email'
        ];
    }
    
    /**
     * Verify login code and create session
     */
    public function verifyLogin($email, $code) {
        // Check rate limit - max 5 attempts per 15 minutes
        if ($this->rateLimit->isRateLimited($email, 'login_verify', 5, 900)) {
            $this->authLog("RATE_LIMIT login_verify: {$email}");
            return ['success' => false, 'error' => 'Too many verification attempts. Please try again later.'];
        }
        
        // Record this attempt
        $this->rateLimit->recordAttempt($email, 'login_verify');
        
        $stmt = $this->pdo->prepare(
            'SELECT id FROM users 
             WHERE email = ? 
             AND login_code = ? 
             AND login_code_expires > NOW()'
        );
        $stmt->execute([$email, $code]);
        $user = $stmt->fetch();
        
        if (!$user) {
            $this->authLog("LOGIN_FAILED user: {$email} IP: " . ($_SERVER['REMOTE_ADDR'] ?? 'unknown'));
            return ['success' => false, 'error' => 'Invalid or expired code'];
        }
        
        $this->authLog("LOGIN_SUCCESS user: {$email} id: {$user['id']} IP: " . ($_SERVER['REMOTE_ADDR'] ?? 'unknown'));
        
        // Clear the login code
        $stmt = $this->pdo->prepare('UPDATE users SET login_code = NULL, login_code_expires = NULL WHERE id = ?');
        $stmt->execute([$user['id']]);
        
        // Regenerate session ID to prevent session fixation attacks
        session_regenerate_id(true);
        
        // Create session
        $_SESSION['user_id'] = $user['id'];
        $_SESSION['email'] = $email;
        
        // Clear rate limits after successful login
        $this->rateLimit->clearLimits($email, 'login_request');
        $this->rateLimit->clearLimits($email, 'login_verify');
        
        return ['success' => true, 'user_id' => $user['id']];
    }
    
    /**
     * Verify opaque autologin token and create session
     * Used for CLI-generated login links with no identifiable information visible
     */
    public function verifyAutoLogin($token) {
        $clientIp = $_SERVER['REMOTE_ADDR'] ?? 'unknown';
        
        // Check rate limit by IP - max 10 attempts per 15 minutes
        if ($this->rateLimit->isRateLimited($clientIp, 'autologin', 10, 900)) {
            $this->authLog("RATE_LIMIT autologin IP: {$clientIp}");
            return ['success' => false, 'error' => 'Too many login attempts. Please try again later.'];
        }
        
        // Record this attempt
        $this->rateLimit->recordAttempt($clientIp, 'autologin');
        
        // Validate token format (should be 64 hex characters)
        if (!preg_match('/^[a-f0-9]{64}$/i', $token)) {
            $this->authLog("AUTOLOGIN_INVALID_TOKEN IP: {$clientIp}");
            return ['success' => false, 'error' => 'Invalid login link'];
        }
        
        // Look up user by token only (no email needed)
        $stmt = $this->pdo->prepare(
            'SELECT id, email FROM users 
             WHERE login_code = ? 
             AND login_code_expires > NOW()'
        );
        $stmt->execute([$token]);
        $user = $stmt->fetch();
        
        if (!$user) {
            $this->authLog("AUTOLOGIN_FAILED IP: {$clientIp}");
            return ['success' => false, 'error' => 'Invalid or expired login link'];
        }
        
        $this->authLog("AUTOLOGIN_SUCCESS user: {$user['email']} id: {$user['id']} IP: {$clientIp}");
        
        // Clear the login token
        $stmt = $this->pdo->prepare('UPDATE users SET login_code = NULL, login_code_expires = NULL WHERE id = ?');
        $stmt->execute([$user['id']]);
        
        // Regenerate session ID to prevent session fixation attacks
        session_regenerate_id(true);
        
        // Create session
        $_SESSION['user_id'] = $user['id'];
        $_SESSION['email'] = $user['email'];
        
        // Clear rate limits after successful login
        $this->rateLimit->clearLimits($clientIp, 'autologin');
        
        return ['success' => true, 'user_id' => $user['id']];
    }
    
    /**
     * Check if user is authenticated
     */
    public function isAuthenticated() {
        return isset($_SESSION['user_id']);
    }
    
    /**
     * Get current user ID
     */
    public function getUserId() {
        return $_SESSION['user_id'] ?? null;
    }
    
    /**
     * Logout user
     */
    public function logout() {
        $userId = $_SESSION['user_id'] ?? 'unknown';
        $email = $_SESSION['email'] ?? 'unknown';
        $this->authLog("LOGOUT user: {$email} id: {$userId} IP: " . ($_SERVER['REMOTE_ADDR'] ?? 'unknown'));
        session_destroy();
        return ['success' => true];
    }
    
    /**
     * Generate random alphanumeric code
     */
    private function generateCode($length) {
        $chars = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
        $code = '';
        for ($i = 0; $i < $length; $i++) {
            $code .= $chars[random_int(0, strlen($chars) - 1)];
        }
        return $code;
    }
    
    /**
     * Send login email
     */
    private function sendLoginEmail($email, $code) {
        $mail = new PHPMailer(true);

        try {
            // Server settings
            $mail->isSMTP();
            $mail->Host       = SMTP_HOST;
            $mail->Port       = SMTP_PORT;
            $mail->SMTPAuth   = SMTP_AUTH;
            
            if (SMTP_AUTH) {
                $mail->Username = SMTP_USERNAME;
                $mail->Password = SMTP_PASSWORD;
                if (SMTP_SECURE) {
                    $mail->SMTPSecure = SMTP_SECURE;
                }
            }

            // Recipients
            $mail->setFrom(SMTP_FROM_EMAIL, SMTP_FROM_NAME);
            $mail->addAddress($email);

            // Content
            $mail->isHTML(false);
            $mail->Subject = 'Your Noteline Login Code';
            $mail->Body    = "Your login code is: $code\n\nThis code will expire in 5 minutes.";

            $mail->send();
            return true;
        } catch (Exception $e) {
            error_log("Message could not be sent. Mailer Error: {$mail->ErrorInfo}");
            return false;
        }
    }
}
