<?php
// Start a PHP built-in web server with:  php -S localhost:3000
declare(strict_types=1);

require 'Client.php';

$config = require 'config.php';

session_start();

if (empty($_SESSION['csrf'])) {
    $_SESSION['csrf'] = bin2hex(random_bytes(32));
}

function e(string $value): string
{
    return htmlspecialchars($value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

function redirect(): void
{
    header('Location: ' . strtok($_SERVER['REQUEST_URI'], '?'));
    exit;
}

// One-time message left by the previous request (after a redirect).
$message = $_SESSION['flash'] ?? ['type' => '', 'text' => ''];
unset($_SESSION['flash']);

$source = '';
$output = '';

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    if (!hash_equals($_SESSION['csrf'], (string) ($_POST['csrf'] ?? ''))) {
        http_response_code(400);
        exit('Invalid request (CSRF token).');
    }

    $action = (string) ($_POST['action'] ?? '');

    try {
        if ($action === 'login') {
            $authorization = Client::basicAuth(
                trim((string) ($_POST['username'] ?? '')),
                (string) ($_POST['password'] ?? '')
            );

            // Validate the credentials against the API.
            $user = (new Client($config['api_base_url'], $authorization))->me();

            session_regenerate_id(true);
            $_SESSION['authorization'] = $authorization;
            $_SESSION['username'] = (string) ($user['username'] ?? '');
            $_SESSION['flash'] = ['type' => 'success', 'text' => 'Welcome, ' . $_SESSION['username'] . '!'];
            redirect();
        }

        if ($action === 'logout') {
            unset($_SESSION['authorization'], $_SESSION['username']);
            $_SESSION['flash'] = ['type' => 'info', 'text' => 'Logged out.'];
            redirect();
        }

        if ($action === 'translate') {
            $source = (string) ($_POST['text'] ?? '');

            if (empty($_SESSION['authorization'])) {
                throw new DarijaAuthException('Please sign in first.');
            }

            $client = new Client($config['api_base_url'], $_SESSION['authorization']);
            $output = $client->translate($source);
            $message = ['type' => 'success', 'text' => 'Translation ready.'];
        }
    } catch (DarijaAuthException $ex) {
        if ($action === 'translate') {
            unset($_SESSION['authorization'], $_SESSION['username']);
            $message = ['type' => 'error', 'text' => 'Session expired. Please sign in again.'];
        } else {
            $message = ['type' => 'error', 'text' => $ex->getMessage()];
        }
    } catch (InvalidArgumentException | DarijaApiException $ex) {
        $message = ['type' => 'error', 'text' => $ex->getMessage()];
    }
}

$loggedIn = !empty($_SESSION['authorization']);
?>
<!doctype html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Darija Translator</title>
    <style>
        :root { --red:#c1272d; --green:#006233; --green-deep:#004b27; --gold:#c9a227;
                --gold-light:#f2d675; --gold-wash:#f7edc8; --black:#16120f; --soft:#5a5148;
                --ivory:#fbf8f1; --line:#e7dfcb; }
        * { box-sizing: border-box; }
        body { margin:0; background:var(--ivory); color:var(--black);
               font:15px/1.5 "Segoe UI","Noto Sans Arabic",Tahoma,system-ui,sans-serif; }
        .app { max-width:560px; margin:0 auto; min-height:100vh; background:#fff;
               box-shadow:0 0 0 1px var(--line); }
        .band { background:var(--red); color:#fff; padding:22px 20px; border-bottom:4px solid var(--gold);
                display:flex; align-items:center; justify-content:space-between; gap:12px; }
        .band h1 { margin:0; font-size:21px; }
        .band .ar { color:var(--gold-light); margin:2px 0 0; }
        .content { padding:22px 20px; display:flex; flex-direction:column; gap:14px; }
        label { font-weight:600; font-size:13px; color:var(--soft); display:block; margin-bottom:5px; }
        input, textarea { width:100%; padding:11px 13px; font:inherit; border:1px solid var(--line);
                          border-radius:11px; background:#fff; }
        textarea { min-height:120px; resize:vertical; }
        input:focus, textarea:focus { outline:none; border-color:var(--green);
                                      box-shadow:0 0 0 3px rgba(0,98,51,.18); }
        button { font:inherit; font-weight:650; cursor:pointer; border:0; border-radius:11px; padding:11px 16px; }
        .primary { width:100%; background:var(--green); color:#fff; box-shadow:inset 0 -3px 0 var(--gold); }
        .primary:hover { background:var(--green-deep); }
        .light { background:rgba(0,0,0,.14); color:#fff; border:1px solid rgba(255,255,255,.5); padding:7px 12px; }
        .msg { margin:0; padding:10px 13px; border-radius:11px; border:1px solid var(--line);
               background:var(--gold-wash); font-size:14px; }
        .msg.error { background:#fdecea; border-color:#f2c1be; color:#9b1c22; }
        .msg.success { background:#e4f4ec; border-color:#b7dec8; color:var(--green-deep); }
        .result { background:#fffdf6; border:1.5px solid var(--gold); border-radius:16px; padding:12px 16px; }
        .result h2 { margin:0 0 6px; font-size:13px; color:var(--soft); }
        .result p { margin:0; font-size:19px; line-height:1.75; white-space:pre-wrap; }
    </style>
</head>
<body>
<main class="app">

    <header class="band">
        <div>
            <h1>Darija Translator</h1>
            <p class="ar" lang="ar" dir="rtl">مترجم الدارجة المغربية</p>
        </div>
        <?php if ($loggedIn): ?>
            <form method="post">
                <input type="hidden" name="csrf" value="<?= e($_SESSION['csrf']) ?>">
                <input type="hidden" name="action" value="logout">
                <button class="light" type="submit">Log out</button>
            </form>
        <?php endif; ?>
    </header>

    <div class="content">
        <?php if ($message['text'] !== ''): ?>
            <p class="msg <?= e($message['type']) ?>" role="status"><?= e($message['text']) ?></p>
        <?php endif; ?>

        <?php if (!$loggedIn): ?>
            <form method="post" class="content" style="padding:0">
                <input type="hidden" name="csrf" value="<?= e($_SESSION['csrf']) ?>">
                <input type="hidden" name="action" value="login">
                <div>
                    <label for="username">Username</label>
                    <input id="username" name="username" autocomplete="username" required>
                </div>
                <div>
                    <label for="password">Password</label>
                    <input id="password" name="password" type="password" autocomplete="current-password" required>
                </div>
                <button class="primary" type="submit">Sign in</button>
            </form>
        <?php else: ?>
            <form method="post" class="content" style="padding:0">
                <input type="hidden" name="csrf" value="<?= e($_SESSION['csrf']) ?>">
                <input type="hidden" name="action" value="translate">
                <div>
                    <label for="text">Original text</label>
                    <textarea id="text" name="text" dir="auto" maxlength="<?= Client::MAX_TEXT_LENGTH ?>"
                              placeholder="Type or paste text in any language"><?= e($source) ?></textarea>
                </div>
                <button class="primary" type="submit">Translate to Darija</button>
            </form>

            <?php if ($output !== ''): ?>
                <section class="result">
                    <h2>Darija translation</h2>
                    <p dir="auto"><?= e($output) ?></p>
                </section>
            <?php endif; ?>
        <?php endif; ?>
    </div>

</main>
</body>
</html>
