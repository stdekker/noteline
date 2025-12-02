<?php $CACHE_BUST = 9; ?>
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Noteline - Login</title>
    <link rel="stylesheet" href="assets/css/variables.css?v=<?= $CACHE_BUST ?>">
    <link rel="stylesheet" href="assets/css/base.css?v=<?= $CACHE_BUST ?>">
    <link rel="stylesheet" href="assets/css/components.css?v=<?= $CACHE_BUST ?>">
    <link rel="stylesheet" href="assets/css/layout.css?v=<?= $CACHE_BUST ?>">
    <link rel="stylesheet" href="assets/css/login.css?v=<?= $CACHE_BUST ?>">
    <link rel="stylesheet" href="assets/css/dark.css?v=<?= $CACHE_BUST ?>">
</head>
<body>
    <!-- Login Screen -->
    <div id="login-screen" class="screen" style="display: flex;">
        <div class="container">
            <h1>Noteline</h1>
            <p class="subtitle">A simple timeline of notes, stored as markdown</p>
            
            <form id="login-form">
                <input type="email" id="email" placeholder="Enter your email" required autocomplete="email">
                <button type="submit" class="btn">Login</button>
            </form>
            
            <div id="code-form-container" style="display: none;">
                <p class="info">Check your email for the login code</p>
                <form id="code-form">
                    <input type="text" id="code" placeholder="Enter 8-character code" maxlength="8" required autocomplete="one-time-code">
                    <button type="submit" class="btn">Login</button>
                </form>
            </div>
            
            <div id="login-message" class="message"></div>
        </div>
    </div>
    
    <script nonce="<?php echo CSP_NONCE; ?>">
        window.NotelineConfig = {
            isAuthenticated: <?php echo json_encode($isAuthenticated ?? false); ?>,
            csrfToken: <?php echo json_encode(Csrf::getToken()); ?>
        };
    </script>
    <script type="module" src="assets/app.js?v=7"></script>
</body>
</html>

