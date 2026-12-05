"""Client library for the Darija translator REST API.

    GET {base}/auth/me                    -> {"username": "..."}
    GET {base}/translator/translate?text= -> {"output": "..."}

Both endpoints use HTTP Basic authentication.
"""

from __future__ import annotations

import base64
import os

import requests
from dotenv import load_dotenv

load_dotenv()
BASE_URL = os.getenv("BASE_URL", "http://localhost:8080")

# The text travels in the URL (GET), so keep it short.
MAX_TEXT_LENGTH = 5000


class DarijaApiError(Exception):
    """Base class for every error raised by the client."""


class AuthenticationError(DarijaApiError):
    """Wrong credentials, or the session is no longer valid (HTTP 401/403)."""


class ConnectionFailed(DarijaApiError):
    """The server could not be reached (down, wrong URL, timeout)."""


class Client:
    def __init__(
        self,
        username: str,
        password: str,
        base_url: str = BASE_URL,
        timeout: float = 15.0,
    ) -> None:
        self.base_url = base_url.rstrip("/")
        self.timeout = timeout

        # Encoded manually so non-ASCII credentials work (UTF-8).
        token = base64.b64encode(f"{username}:{password}".encode("utf-8")).decode("ascii")
        self._headers = {
            "Authorization": f"Basic {token}",
            "Accept": "application/json",
        }

    def me(self) -> dict:
        """Validate the credentials and return the user, e.g. {'username': 'zak'}."""
        return self._get("/auth/me")

    def translate(self, text: str) -> str:
        """Translate `text` to Moroccan Darija."""
        text = text.strip()

        if not text:
            raise ValueError("Please enter some text.")
        if len(text) > MAX_TEXT_LENGTH:
            raise ValueError(f"Text is too long (maximum {MAX_TEXT_LENGTH} characters).")

        data = self._get("/translator/translate", params={"text": text})
        output = data.get("output")

        if not isinstance(output, str) or not output:
            raise DarijaApiError("The server returned an empty translation.")

        return output

    def _get(self, path: str, params: dict | None = None) -> dict:
        try:
            response = requests.get(
                f"{self.base_url}{path}",
                params=params,
                headers=self._headers,
                timeout=self.timeout,
            )
        except requests.RequestException as exc:
            raise ConnectionFailed(
                f"Cannot reach the server at {self.base_url}. Is the API running?"
            ) from exc

        if response.status_code in (401, 403):
            raise AuthenticationError("Invalid username or password.")
        if not response.ok:
            raise DarijaApiError(f"Request failed (HTTP {response.status_code}).")

        try:
            data = response.json()
        except ValueError as exc:
            raise DarijaApiError("The server returned an invalid response.") from exc

        return data if isinstance(data, dict) else {}