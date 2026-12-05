const API_BASE_URL =
    "http://localhost:8080/mini_llm_project-1.0-SNAPSHOT/api";

// A selection made this recently is still offered when the panel opens.
const FRESH_SELECTION_MS = 5 * 60 * 1000;

// ---------- Elements ----------
const $ = (id) => document.getElementById(id);

const loginSection = $("login-section");
const translatorSection = $("translator-section");
const loginForm = $("login-form");
const logoutBtn = $("logout-btn");

const sourceText = $("source-text");
const translatedText = $("translated-text");
const charCount = $("char-count");
const selectionHint = $("selection-hint");

const translateBtn = $("translate-btn");
const resultActions = $("result-actions");
const copyBtn = $("copy-btn");
const speakBtn = $("speak-btn");

const message = $("message");

// ---------- UI helpers ----------
function setMessage(text, type = "info") {
    message.textContent = text;
    message.className = text ? type : "";
}

function showTranslator() {
    loginSection.hidden = true;
    translatorSection.hidden = false;
}

function showLogin() {
    translatorSection.hidden = true;
    loginSection.hidden = false;
}

function updateCount() {
    charCount.textContent = `${sourceText.value.length} / ${sourceText.maxLength}`;
}

function friendlyError(error) {
    // fetch() rejects with a TypeError when the server cannot be reached.
    if (error instanceof TypeError) {
        return "Cannot reach the server. Check that the API is running.";
    }
    return error.message;
}

// Convert credentials to a Base64 Basic Auth value.
// TextEncoder also handles non-ASCII characters.
function createBasicAuth(username, password) {
    const bytes = new TextEncoder().encode(`${username}:${password}`);

    let binary = "";
    bytes.forEach((byte) => {
        binary += String.fromCharCode(byte);
    });

    return `Basic ${btoa(binary)}`;
}

// ---------- Result: show / hide the Copy and Speak buttons ----------
function showResultActions(visible) {
    resultActions.hidden = !visible;
}

function clearResult() {
    stopSpeaking();
    translatedText.value = "";
    showResultActions(false);
}

// ---------- Text to speech ----------
const canSpeak = "speechSynthesis" in window;

function setSpeaking(isSpeaking) {
    speakBtn.classList.toggle("speaking", isSpeaking);
    const label = isSpeaking ? "Stop" : "Listen to pronunciation";
    speakBtn.setAttribute("aria-label", label);
    speakBtn.title = label;
}

function stopSpeaking() {
    if (!canSpeak) return;
    speechSynthesis.cancel();
    setSpeaking(false);
}

// Prefer a Moroccan Arabic voice, then any Arabic voice.
// What is available depends on the user's operating system and browser.
function pickVoice() {
    const voices = speechSynthesis.getVoices();
    const find = (prefix) =>
        voices.find((v) => v.lang.replace("_", "-").toLowerCase().startsWith(prefix));
    return find("ar-ma") || find("ar");
}

function speak() {
    const text = translatedText.value.trim();
    if (!text) return;

    // A second click stops playback.
    if (speechSynthesis.speaking) {
        stopSpeaking();
        return;
    }

    const utterance = new SpeechSynthesisUtterance(text);
    const voice = pickVoice();

    utterance.lang = voice ? voice.lang : "ar-MA";
    if (voice) utterance.voice = voice;
    utterance.rate = 0.9;

    utterance.onstart = () => setSpeaking(true);
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);

    speechSynthesis.speak(utterance);
}

if (canSpeak) {
    speakBtn.addEventListener("click", speak);
    window.addEventListener("pagehide", stopSpeaking);
} else {
    speakBtn.hidden = true;
}

// ---------- Copy ----------
copyBtn.addEventListener("click", async () => {
    if (!translatedText.value) return;

    try {
        await navigator.clipboard.writeText(translatedText.value);
        copyBtn.textContent = "Copied";
        setTimeout(() => (copyBtn.textContent = "Copy"), 1500);
    } catch {
        translatedText.select();
    }
});

// ---------- Source text ----------
sourceText.addEventListener("input", () => {
    updateCount();
    selectionHint.hidden = true;
});

// Ctrl/Cmd + Enter translates.
sourceText.addEventListener("keydown", (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
        translateBtn.click();
    }
});

// Text selected on a web page lands in the source box.
function applySelection(text) {
    if (!text) return;

    sourceText.value = text.slice(0, sourceText.maxLength);
    sourceText.scrollTop = 0;
    updateCount();
    clearResult();
    selectionHint.hidden = false;
    setMessage("");
}

// background.js writes every new selection to session storage.
chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "session" || !changes.selectedAt) return;

    chrome.storage.session.get("selectedText").then(({ selectedText }) => {
        applySelection(selectedText);
    });
});

// ---------- Login ----------
loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const submitBtn = loginForm.querySelector("button[type='submit']");
    const authorization = createBasicAuth(
        $("username").value,
        $("password").value
    );

    try {
        submitBtn.disabled = true;
        setMessage("Signing in…");

        // Validate credentials against the backend.
        const response = await fetch(`${API_BASE_URL}/auth/me`, {
            method: "GET",
            headers: { Authorization: authorization }
        });

        if (!response.ok) {
            throw new Error("Invalid username or password.");
        }

        const user = await response.json();

        // Keep credentials only for the current browser session.
        await chrome.storage.session.set({
            authorization,
            username: user.username
        });

        showTranslator();
        setMessage(`Welcome, ${user.username}!`, "success");
    } catch (error) {
        setMessage(friendlyError(error), "error");
    } finally {
        submitBtn.disabled = false;
    }
});

// ---------- Logout ----------
logoutBtn.addEventListener("click", async () => {
    // Remove only the login data (the latest page selection is kept).
    await chrome.storage.session.remove(["authorization", "username"]);

    clearResult();
    sourceText.value = "";
    updateCount();
    selectionHint.hidden = true;

    showLogin();
    loginForm.reset();
    setMessage("Logged out.");
});

// ---------- Translate ----------
translateBtn.addEventListener("click", async () => {
    const text = sourceText.value.trim();

    if (!text) {
        setMessage("Select text on a page or type something first.", "error");
        sourceText.focus();
        return;
    }

    try {
        translateBtn.disabled = true;
        translateBtn.classList.add("loading");
        translateBtn.setAttribute("aria-busy", "true");

        setMessage("");
        clearResult();

        // Retrieve the authenticated user's credentials.
        const { authorization } = await chrome.storage.session.get("authorization");

        if (!authorization) {
            showLogin();
            throw new Error("Please sign in first.");
        }

        const url = new URL(`${API_BASE_URL}/translator/translate`);
        url.searchParams.set("text", text);

        const response = await fetch(url, {
            method: "GET",
            headers: { Authorization: authorization }
        });

        if (response.status === 401 || response.status === 403) {
            await chrome.storage.session.remove(["authorization", "username"]);
            showLogin();
            throw new Error("Session expired. Please sign in again.");
        }

        if (!response.ok) {
            throw new Error("Translation failed. Please try again.");
        }

        const result = await response.json();

        if (!result.output) {
            throw new Error("The server returned an empty translation.");
        }

        translatedText.value = result.output;
        showResultActions(true); // the speak icon appears only now

        setMessage("Translation ready.", "success");
    } catch (error) {
        setMessage(friendlyError(error), "error");
    } finally {
        translateBtn.disabled = false;
        translateBtn.classList.remove("loading");
        translateBtn.removeAttribute("aria-busy");
    }
});

// ---------- Startup ----------
async function initialize() {
    updateCount();

    const session = await chrome.storage.session.get([
        "authorization",
        "selectedText",
        "selectedAt"
    ]);

    if (session.authorization) {
        showTranslator();
    }

    // Text selected just before the panel was opened.
    const isFresh = Date.now() - (session.selectedAt || 0) < FRESH_SELECTION_MS;
    if (session.selectedText && isFresh) {
        applySelection(session.selectedText);
    }
}

initialize();