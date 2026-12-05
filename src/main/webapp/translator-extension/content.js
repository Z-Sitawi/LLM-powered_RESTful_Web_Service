// Runs on every page. Sends the user's text selection to the extension.

const MAX_LENGTH = 1000; // keep in sync with the textarea maxlength in popup.html

const TEXT_INPUT_TYPES = ["text", "search", "url", "tel", ""];

function getSelectedText() {
    // Selections inside <textarea> / <input> are not exposed by getSelection().
    const el = document.activeElement;
    const isTextField =
        el &&
        (el.tagName === "TEXTAREA" ||
            (el.tagName === "INPUT" && TEXT_INPUT_TYPES.includes(el.type)));

    if (isTextField) {
        try {
            const { selectionStart: start, selectionEnd: end } = el;
            if (start !== null && end > start) {
                return el.value.slice(start, end).trim();
            }
        } catch {
            /* some input types throw on selectionStart */
        }
    }

    return (window.getSelection()?.toString() || "").trim();
}

function reportSelection() {
    const text = getSelectedText();
    if (!text) return; // never clear the panel when the user just clicks elsewhere

    try {
        chrome.runtime
            .sendMessage({ type: "TEXT_SELECTED", text: text.slice(0, MAX_LENGTH) })
            .catch(() => {});
    } catch {
        /* extension was reloaded: this old content script is orphaned */
    }
}

// Mouse selection (small delay so the browser finalises the selection).
document.addEventListener("mouseup", () => setTimeout(reportSelection, 10));

// Keyboard selection: Shift + arrows, Ctrl/Cmd + A.
document.addEventListener("keyup", (event) => {
    const isSelectAll = (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "a";
    if (event.shiftKey || isSelectAll) reportSelection();
});
