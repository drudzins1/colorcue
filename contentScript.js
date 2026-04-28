let isShiftHeld = false;

window.addEventListener('keydown', (event) => {
    if (event.key !== 'Shift' || isShiftHeld) {
        return;
    }
    isShiftHeld = true;
    chrome.runtime.sendMessage({ type: 'shiftStateChanged', isShiftHeld: true });
});

window.addEventListener('keyup', (event) => {
    if (event.key !== 'Shift') {
        return;
    }
    isShiftHeld = false;
    chrome.runtime.sendMessage({ type: 'shiftStateChanged', isShiftHeld: false });
});
