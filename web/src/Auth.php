<?php

use PHPMailer\PHPMailer\PHPMailer;
use PHPMailer\PHPMailer\Exception;

class Auth {
    private $pdo;
    
    public function __construct($pdo) {
        $this->pdo = $pdo;
    }
    
    /**
     * Generate and send login code to user's email
     */
    public function requestLogin($email) {
        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
            return ['success' => false, 'error' => 'Invalid email address'];
        }
        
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
            return ['success' => false, 'error' => 'Access denied. Please contact administrator.'];
        }
        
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
        $stmt = $this->pdo->prepare(
            'SELECT id FROM users 
             WHERE email = ? 
             AND login_code = ? 
             AND login_code_expires > NOW()'
        );
        $stmt->execute([$email, $code]);
        $user = $stmt->fetch();
        
        if (!$user) {
            return ['success' => false, 'error' => 'Invalid or expired code'];
        }
        
        // Clear the login code
        $stmt = $this->pdo->prepare('UPDATE users SET login_code = NULL, login_code_expires = NULL WHERE id = ?');
        $stmt->execute([$user['id']]);
        
        // Create session
        $_SESSION['user_id'] = $user['id'];
        $_SESSION['email'] = $email;
        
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
