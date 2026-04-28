chrome.runtime.onInstalled.addListener(() => {
    chrome.storage.local.get(['recentColors', 'palettes'], (data) => {
        const updates = {};
        if (!data.recentColors) updates.recentColors = [];
        if (!data.palettes) updates.palettes = [];
        if (Object.keys(updates).length) chrome.storage.local.set(updates);
    });
});

let isShiftHeld = false;

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message?.type === 'shiftStateChanged') {
        isShiftHeld = Boolean(message.isShiftHeld);
        return;
    }

    if (message?.type === 'getShiftState') {
        sendResponse({ isShiftHeld });
        return true;
    }
});
