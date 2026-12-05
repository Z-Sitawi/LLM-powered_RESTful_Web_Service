<?php
declare(strict_types=1);

/** Base class for every error raised by the client. */
class DarijaApiException extends RuntimeException {}

/** Wrong credentials, or the session is no longer valid (HTTP 401 / 403). */
class DarijaAuthException extends DarijaApiException {}

/** The server could not be reached (down, wrong URL, timeout). */
class DarijaConnectionException extends DarijaApiException {}

/**
 * Minimal client for the Darija translator REST API.
 *
 *   GET {base}/auth/me                    -> {"username": "..."}
 *   GET {base}/translator/translate?text= -> {"output": "..."}
 *
 * Both endpoints use HTTP Basic authentication.
 * Requires PHP 8.0+ with the curl and json extensions.
 */
final class Client
{
    /** Same limit as the browser extension: the text travels in the URL. */
    public const MAX_TEXT_LENGTH = 1000;

    private string $baseUrl;

    public function __construct(
        string $baseUrl,
        private string $authorization,
        private int $timeoutSeconds = 15
    ) {
        $this->baseUrl = rtrim($baseUrl, '/');
    }

    /** Builds the value of an "Authorization" header (UTF-8 safe). */
    public static function basicAuth(string $username, string $password): string
    {
        return 'Basic ' . base64_encode($username . ':' . $password);
    }

    /** Validates the credentials and returns the user, e.g. ['username' => 'zak']. */
    public function me(): array
    {
        return $this->get('/auth/me');
    }

    /** Translates $text to Moroccan Darija and returns the translation. */
    public function translate(string $text): string
    {
        $text = trim($text);

        if ($text === '') {
            throw new InvalidArgumentException('Please enter some text.');
        }
        if (mb_strlen($text) > self::MAX_TEXT_LENGTH) {
            throw new InvalidArgumentException(
                'Text is too long (maximum ' . self::MAX_TEXT_LENGTH . ' characters).'
            );
        }

        $data = $this->get('/translator/translate', ['text' => $text]);
        $output = $data['output'] ?? '';

        if (!is_string($output) || $output === '') {
            throw new DarijaApiException('The server returned an empty translation.');
        }

        return $output;
    }

    private function get(string $path, array $query = []): array
    {
        $url = $this->baseUrl . $path;
        if ($query !== []) {
            $url .= '?' . http_build_query($query, '', '&', PHP_QUERY_RFC3986);
        }

        $ch = curl_init($url);
        curl_setopt_array($ch, [
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_CONNECTTIMEOUT => 5,
            CURLOPT_TIMEOUT        => $this->timeoutSeconds,
            CURLOPT_HTTPHEADER     => [
                'Accept: application/json',
                'Authorization: ' . $this->authorization,
            ],
        ]);

        $body = curl_exec($ch);

        if ($body === false) {
            throw new DarijaConnectionException(
                'Cannot reach the server: ' . curl_error($ch)
            );
        }

        $status = (int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE);

        if ($status === 401 || $status === 403) {
            throw new DarijaAuthException('Invalid username or password.');
        }
        if ($status < 200 || $status >= 300) {
            throw new DarijaApiException("Request failed (HTTP $status).");
        }

        try {
            $data = json_decode((string) $body, true, 512, JSON_THROW_ON_ERROR);
        } catch (JsonException) {
            throw new DarijaApiException('The server returned an invalid response.');
        }

        return is_array($data) ? $data : [];
    }
}
