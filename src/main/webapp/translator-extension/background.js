// Service worker: opens the side panel and relays selected text to it.

// Clicking the toolbar icon opens the side panel.
chrome.sidePanel
    .setPanelBehavior({ openPanelOnActionClick: true })
    .catch((error) => console.error(error));

chrome.runtime.onInstalled.addListener(() => {
    chrome.contextMenus.create({
        id: "translate-darija",
        title: "Translate “%s” to Darija",
        contexts: ["selection"]
    });
});

// Text selected on a page (sent by content.js).
// Stored in session storage so the panel gets it whether it is open or not.
chrome.runtime.onMessage.addListener((message) => {
    if (message?.type === "TEXT_SELECTED" && typeof message.text === "string") {
        chrome.storage.session.set({
            selectedText: message.text,
            selectedAt: Date.now()
        });
    }
});

// Right-click > "Translate to Darija": store the text, then open the panel.
// sidePanel.open() must run directly inside the click handler (user gesture),
// so it is called without awaiting anything first.
chrome.contextMenus.onClicked.addListener((info, tab) => {
    if (info.menuItemId !== "translate-darija") return;

    chrome.storage.session.set({
        selectedText: info.selectionText || "",
        selectedAt: Date.now()
    });

    chrome.sidePanel.open({ tabId: tab.id });
});
