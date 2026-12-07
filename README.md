![alt text](image.png)

# LLM-powered RESTful Web Service: Darija Translator

A Jakarta EE REST service that translates text from any language into **Moroccan Darija** (in Arabic script) using Google's Gemini API, together with four ready-to-use clients: a Chrome extension, a Python desktop app, a PHP web app and a React Native mobile app.


#### 📚 Academic Project: Interoperability & Data Exchange Course
#### 👨‍🏫 Instructor: Pr. El Habib Nfaoui
#### 👩‍🎓 Developer: AAICHAOU ZAKARIA - Master WISD Student

# Demo Video
[![Watch the video](https://img.youtube.com/vi/-ZDTtWLg8nM/maxresdefault.jpg)](https://www.youtube.com/watch?v=-ZDTtWLg8nM)


## Table of contents

- [Features](#features)
- [UML](#uml)
- [Architecture](#architecture)
- [Tech stack](#tech-stack)
- [Project structure](#project-structure)
- [Getting started: the web service](#getting-started-the-web-service)
- [API reference](#api-reference)
- [Clients](#clients)
- [Configuration reference](#configuration-reference)
- [Troubleshooting](#troubleshooting)
- [Security notes](#security-notes)

## Features

- **Translation to Moroccan Darija** through a single REST endpoint, written in Arabic letters, with no explanations added.
- **HTTP Basic authentication** with role-based access (`user`, `admin`, `boss`).
- **CORS support**, so browser-based clients can call the API.
- **Four clients** that share the same look (Moroccan flag colours) and the same two endpoints:
  - Chrome side-panel extension: select text on any page, it lands in the translator; listen to the result.
  - Python desktop app (Tkinter).
  - PHP web app.
  - React Native (Expo) mobile app: paste text, translate, copy, listen.

## UML

![alt text](image-1.png)
![alt text](image-2.png)
![alt text](image-3.png)
![alt text](image-4.png)

## Architecture

```
┌──────────────────┐
│ Chrome extension │──┐
├──────────────────┤  │
│ Python (Tkinter) │──┤   HTTP + Basic auth    ┌────────────────────────┐        ┌────────┐
├──────────────────┤  ├──────────────────────▶ │ Jakarta EE REST (WAR)  │ ─────▶ │ Gemini │
│ PHP web app      │──┤   GET /api/...         │ /api/auth, /api/trans… │        │  API   │
├──────────────────┤  │                        └────────────────────────┘        └────────┘
│ React Native app │──┘
└──────────────────┘
```

## Tech stack

| Part | Technology |
|------|------------|
| Backend | Jakarta EE 11 API (JAX-RS), packaged as a WAR, built with Maven |
| LLM | Google Gemini via the `google-genai` Java SDK |
| Configuration | `dotenv-java` (reads a `.env` file) |
| Security | Servlet `BASIC` login, `<security-constraint>` in `web.xml` |
| Browser extension | Manifest V3, side panel, content script, Web Speech API |
| Desktop client | Python, Tkinter, `requests` |
| Web client | PHP 8, cURL |
| Mobile client | React Native 0.88, Expo SDK 58 |

## Project structure

```
.
├── pom.xml                          # Maven build (WAR: mini_llm_project)
├── mvnw, mvnw.cmd                   # Maven wrapper
├── src/main/
│   ├── java/org/example/mini_llm_project/
│   │   ├── HelloApplication.java    # JAX-RS application, base path /api
│   │   ├── AuthResource.java        # GET /api/auth/me
│   │   ├── TranslatorResource.java  # GET /api/translator/translate
│   │   ├── CorsFilter.java          # CORS + preflight handling
│   │   └── services/
│   │       └── GeminiTranslationService.java   # prompt + Gemini call
│   └── webapp/
│       ├── WEB-INF/web.xml          # Basic auth, roles, protected URL pattern
│       └── translator-extension/    # Chrome extension (load unpacked)
├── PythonClient/                    # Tkinter desktop app
│   ├── main.py
│   ├── client.py
│   └── libraries.txt
├── PhpClient/                       # PHP web app
│   ├── index.php
│   ├── Client.php
│   └── config.php
└── darija-translator-mobile/        # React Native (Expo) app
```

## Getting started: the web service

### Prerequisites

- JDK 17 or newer (required by Jakarta EE 11)
- A Jakarta EE 11 compatible application server. `web.xml` uses the realm name `ApplicationRealm`, which is WildFly's default application realm.
- A [Gemini API key](https://aistudio.google.com/apikey)

### 1. Add your API key

Create a `.env` file in the directory the application server is **started from** (the service reads `./.env`):

```env
GEMINI_API_KEY=your_api_key_here
```

`.env` files are ignored by Git. Never commit your key. Without this file the service fails to start.

### 2. Build

```bash
./mvnw clean package        # Windows: mvnw.cmd clean package
```

The WAR is created at `target/mini_llm_project-1.0-SNAPSHOT.war`.

### 3. Create users

Add application users to the server's `ApplicationRealm` with at least one of the roles `user`, `admin` or `boss`. On WildFly, use the `add-user` script (`add-user.sh` / `add-user.bat`) and choose "Application User".

### 4. Deploy and check

Deploy the WAR. The context path follows the file name, so the API base URL is:

```
http://localhost:8080/mini_llm_project-1.0-SNAPSHOT/api
```

Check that it works (replace the credentials):

```bash
curl -u myuser:mypassword http://localhost:8080/mini_llm_project-1.0-SNAPSHOT/api/auth/me
```

## API reference

All endpoints require HTTP Basic authentication with one of the roles `user`, `admin` or `boss`.

### `GET /api/auth/me`

Returns the authenticated user. Used by the clients to validate a login.

```json
{ "username": "myuser", "admin": false }
```

### `GET /api/translator/translate?text={text}`

Translates `text` into Moroccan Darija (Arabic script).

```bash
curl -u myuser:mypassword -G \
  --data-urlencode "text=Hello, how are you?" \
  http://localhost:8080/mini_llm_project-1.0-SNAPSHOT/api/translator/translate
```

```json
{ "output": "سلام، لاباس عليك؟" }
```

| Status | Meaning |
|--------|---------|
| `200` | Translation returned |
| `401` / `403` | Missing or wrong credentials, or the user has none of the required roles |
| `500` | The translation failed (plain-text body: `Error during translation`) |

The text travels in the query string, so keep inputs short. The clients limit it to between 1000 and 5000 characters.

## Clients

All clients need the service from the previous section to be running, and valid credentials.

### Chrome extension

Folder: `src/main/webapp/translator-extension`

1. Open `chrome://extensions` and enable **Developer mode**.
2. Click **Load unpacked** and select the folder.
3. Click the extension icon to open the side panel, then sign in.

**Usage:** select text on any page and it appears in the translator. You can also right-click a selection and choose *Translate to Darija*. After a successful translation, the speaker button reads it aloud (the voice depends on what your system provides). Reload tabs that were open before installing the extension.

**Configuration:** the API address is the `API_BASE_URL` constant at the top of `popup.js`. If you change the host, also update `host_permissions` in `manifest.json`.

### Python desktop app

Folder: `PythonClient`

```bash
cd PythonClient
pip install -r libraries.txt
python main.py
```

Create a `.env` file in `PythonClient` with the **full** API address (the built-in default does not include the context path):

```env
BASE_URL=http://localhost:8080/mini_llm_project-1.0-SNAPSHOT/api
DARIJA_USER=myuser          # optional: pre-fills the username field
```

On Windows and Linux, `arabic-reshaper` and `python-bidi` (included in `libraries.txt`) are used to display Arabic correctly in Tkinter.

### PHP web app

Folder: `PhpClient`. Requires PHP 8.0+ with the `curl`, `json` and `mbstring` extensions.

```bash
cd PhpClient
API_URL=http://localhost:8080/mini_llm_project-1.0-SNAPSHOT/api php -S localhost:8000
```

On Windows PowerShell:

```powershell
cd PhpClient
$env:API_URL="http://localhost:8080/mini_llm_project-1.0-SNAPSHOT/api"
php -S localhost:8000
```

Open <http://localhost:8000>.

### Mobile app (React Native / Expo)

Folder: `darija-translator-mobile`

```bash
cd darija-translator-mobile
npm install
npx expo start
```

Scan the QR code with **Expo Go**, or press `a` / `i` / `w` for an Android emulator, iOS simulator or the web build.

In development the app builds the API address from your computer's address as shown by Expo (the phone and the computer must be on the same Wi-Fi). To set it explicitly, create a `.env` file in `darija-translator-mobile`:

```env
EXPO_PUBLIC_API_URL=http://<your-pc-ip>:8080/mini_llm_project-1.0-SNAPSHOT/api
```

Then restart with `npx expo start -c`. Without a detected address, the app falls back to `10.0.2.2` on the Android emulator and `localhost` elsewhere.

## Configuration reference

| Where | Variable / setting | Purpose |
|-------|--------------------|---------|
| Backend `.env` | `GEMINI_API_KEY` | Gemini API key (required) |
| `GeminiTranslationService.java` | `GEMINI_MODEL`, `THINKING_LEVEL` | Model and reasoning level (hard-coded) |
| `web.xml` | `<realm-name>`, `<role-name>` | Authentication realm and allowed roles |
| Extension | `API_BASE_URL` in `popup.js`, `host_permissions` in `manifest.json` | API address |
| Python client | `BASE_URL`, `DARIJA_USER` | API address, pre-filled username |
| PHP client | `API_URL` | API address |
| Mobile app | `EXPO_PUBLIC_API_URL` | API address override |

## Troubleshooting

| Problem | Likely cause and fix |
|---------|----------------------|
| The service fails to start with a missing `.env` error | Create `.env` with `GEMINI_API_KEY` in the directory the server is started from. |
| `401` / `403` on every request | Wrong credentials, or the user has none of the roles `user`, `admin`, `boss`. |
| `500 Error during translation` | Check the server log: invalid or missing API key, no network access, or the Gemini model name is no longer available. |
| Phone: "Cannot reach the server" | `localhost` on a phone is the phone itself. Use your PC's IP address, bind the server to `0.0.0.0`, allow port 8080 in the firewall, and keep both devices on the same Wi-Fi. |
| Web build or browser client blocked | CORS: the `OPTIONS` method must stay excluded from the security constraint in `web.xml`, and `CorsFilter` must be deployed. |
| Python app starts but cannot reach the API | `BASE_URL` is missing the context path. Use the full URL shown above. |
| Arabic looks disconnected in the Tkinter app | Install `arabic-reshaper` and `python-bidi` (`pip install -r libraries.txt`). |

## Security notes

- Credentials are sent with Basic authentication over plain `http://` in this development setup. Use HTTPS before exposing the service.
- `CorsFilter` currently answers `Access-Control-Allow-Origin: *`. Restrict it to your real front-end origin in production.
- The Gemini API key lives only in the server's `.env` file. Clients never see it.
- The extension keeps the login in session storage, the mobile app in the device's secure storage, and the PHP app in the server-side session.

## Author

[Z-Sitawi](https://github.com/Z-Sitawi)

## License

No license has been specified yet.
