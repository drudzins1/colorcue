document.addEventListener('DOMContentLoaded', function () {
    let isPickInProgress = false;

    // Keep the toolbar icon readable on both light/dark browser themes.
    applyToolbarIconTheme(window.matchMedia('(prefers-color-scheme: dark)').matches);
    const colorSchemeMedia = window.matchMedia('(prefers-color-scheme: dark)');
    if (typeof colorSchemeMedia.addEventListener === 'function') {
        colorSchemeMedia.addEventListener('change', (event) => applyToolbarIconTheme(event.matches));
    } else if (typeof colorSchemeMedia.addListener === 'function') {
        colorSchemeMedia.addListener((event) => applyToolbarIconTheme(event.matches));
    }

    const recentTab = document.getElementById('recentTab');
    const palettesTab = document.getElementById('palettesTab');
    const recentContent = document.getElementById('recentContent');
    const palettesContent = document.getElementById('palettesContent');

    // ── Tab switching ────────────────────────────────────────────────
    recentTab.addEventListener('click', () => {
        recentTab.classList.add('active');
        palettesTab.classList.remove('active');
        recentContent.classList.add('active');
        palettesContent.classList.remove('active');
    });

    palettesTab.addEventListener('click', () => {
        palettesTab.classList.add('active');
        recentTab.classList.remove('active');
        palettesContent.classList.add('active');
        recentContent.classList.remove('active');
    });

    // ── Pick button ──────────────────────────────────────────────────
    document.getElementById('pickButton').addEventListener('click', async (event) => {
        if (isPickInProgress) {
            return;
        }

        isPickInProgress = true;
        const pickButton = document.getElementById('pickButton');
        pickButton.disabled = true;
        pickButton.style.opacity = '0.75';

        let continueMultiPick = event.shiftKey || await getGlobalShiftState();

        try {
            do {
                const eyeDropper = new EyeDropper();
                const result = await eyeDropper.open();
                await saveRecentColor(result.sRGBHex);
                continueMultiPick = continueMultiPick && await getGlobalShiftState();
            } while (continueMultiPick);
        } catch (err) {
            // User cancelled or browser unsupported — stop the sequence silently
        } finally {
            isPickInProgress = false;
            pickButton.disabled = false;
            pickButton.style.opacity = '';
        }
    });

    // ── Clear button ─────────────────────────────────────────────────
    document.getElementById('clearRecent').addEventListener('click', () => {
        chrome.storage.local.set({ recentColors: [] }, displayRecentColors);
    });

    // ── Create palette button ────────────────────────────────────────
    // FIX: wired here at init so it works before the user ever clicks the tab
    document.getElementById('createPalette').addEventListener('click', () => {
        chrome.storage.local.get(['palettes'], (data) => {
            const palettes = Array.isArray(data.palettes) ? data.palettes : [];
            palettes.push({ name: 'New Palette', colors: [] });
            chrome.storage.local.set({ palettes }, displayPalettes);
        });
    });

    // ── Global dropdown-close handler ────────────────────────────────
    // FIX: registered once here, not inside the per-color forEach
    document.addEventListener('click', (e) => {
        if (!e.target.closest('.palette-dropdown') && !e.target.closest('.add-to-palette')) {
            closeAllDropdowns();
        }
    });

    // ── Initial render ───────────────────────────────────────────────
    displayRecentColors();
    displayPalettes();
});

// ── Helpers ──────────────────────────────────────────────────────────

function closeAllDropdowns() {
    document.querySelectorAll('.palette-dropdown.active').forEach(d => d.classList.remove('active'));
}

function getGlobalShiftState() {
    return new Promise((resolve) => {
        chrome.runtime.sendMessage({ type: 'getShiftState' }, (response) => {
            if (chrome.runtime.lastError || !response) {
                resolve(false);
                return;
            }
            resolve(Boolean(response.isShiftHeld));
        });
    });
}

function saveRecentColor(color) {
    return new Promise((resolve) => {
        chrome.storage.local.get(['recentColors'], (data) => {
            let colors = data.recentColors || [];
            colors = colors.filter(c => c !== color);
            colors.unshift(color);
            colors = colors.slice(0, 10);
            chrome.storage.local.set({ recentColors: colors }, () => {
                displayRecentColors();
                resolve();
            });
        });
    });
}

// ── Display: recent colors ────────────────────────────────────────────

function displayRecentColors() {
    const container = document.querySelector('.recent-colors');
    const emptyState = document.getElementById('recentEmpty');
    const clearBtn = document.getElementById('clearRecent');

    chrome.storage.local.get(['recentColors'], (data) => {
        const colors = data.recentColors || [];
        container.innerHTML = '';

        if (colors.length === 0) {
            emptyState.style.display = 'flex';
            clearBtn.style.display = 'none';
            return;
        }

        emptyState.style.display = 'none';
        clearBtn.style.display = 'block';

        colors.forEach((color, index) => {
            const item = document.createElement('div');
            item.className = 'color-item';
            item.innerHTML = `
                <div class="color-swatch" style="background-color:${color}"></div>
                <div class="color-info">
                    <span class="color-hex">${color.toUpperCase()}</span>
                </div>
                <div class="hover-actions">
                    <button class="icon-btn add-to-palette" title="Add to palette">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                            <path d="M12 3a9 9 0 0 0 0 18c.83 0 1.5-.67 1.5-1.5 0-.39-.15-.74-.39-1.01-.23-.26-.38-.61-.38-.99 0-.83.67-1.5 1.5-1.5H16a5 5 0 0 0 5-5c0-4.42-4.03-8-9-8Zm-5.5 9A1.5 1.5 0 1 1 6.5 9a1.5 1.5 0 0 1 0 3Zm3-4A1.5 1.5 0 1 1 9.5 5a1.5 1.5 0 0 1 0 3Zm5 0A1.5 1.5 0 1 1 14.5 5a1.5 1.5 0 0 1 0 3Zm3 4a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3Z"/>
                        </svg>
                    </button>
                    <button class="icon-btn danger delete-color" title="Remove">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                            <path d="M16 9v10H8V9h8m-1.5-6h-5l-1 1H5v2h14V4h-3.5l-1-1zM18 7H6v12c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7z"/>
                        </svg>
                    </button>
                </div>
                <div class="palette-dropdown">
                    <div class="palette-list"></div>
                </div>
            `;

            // Copy on row click
            item.addEventListener('click', async () => {
                try {
                    await navigator.clipboard.writeText(color);
                    flashCopiedState(item);
                } catch (_) {}
            });

            // Add to palette
            const dropdown = item.querySelector('.palette-dropdown');
            item.querySelector('.add-to-palette').addEventListener('click', (e) => {
                e.stopPropagation();
                closeAllDropdowns();
                dropdown.classList.toggle('active');

                chrome.storage.local.get(['palettes'], (data) => {
                    const palettes = Array.isArray(data.palettes) ? data.palettes : [];
                    const list = dropdown.querySelector('.palette-list');
                    list.innerHTML = palettes.length
                        ? ''
                        : '<div class="no-palettes">No palettes created</div>';

                    palettes.forEach((palette, pi) => {
                        const opt = document.createElement('div');
                        opt.className = 'palette-option';
                        opt.textContent = palette.name;
                        opt.addEventListener('click', (e) => {
                            e.stopPropagation();
                            palette.colors = palette.colors || [];
                            if (!palette.colors.includes(color)) {
                                palette.colors.push(color);
                                chrome.storage.local.set({ palettes }, () => {
                                    closeAllDropdowns();
                                    displayPalettes();
                                });
                            } else {
                                closeAllDropdowns();
                            }
                        });
                        list.appendChild(opt);
                    });
                });
            });

            // Delete color
            item.querySelector('.delete-color').addEventListener('click', (e) => {
                e.stopPropagation();
                chrome.storage.local.get(['recentColors'], (data) => {
                    const updated = (data.recentColors || []).filter((_, i) => i !== index);
                    chrome.storage.local.set({ recentColors: updated }, displayRecentColors);
                });
            });

            container.appendChild(item);
        });
    });
}

// ── Display: palettes ──────────────────────────────────────────────────

function displayPalettes() {
    const container = document.querySelector('.palettes-list');
    const emptyState = document.getElementById('palettesEmpty');

    chrome.storage.local.get(['palettes'], (data) => {
        const palettes = Array.isArray(data.palettes) ? data.palettes : [];
        container.innerHTML = '';

        if (palettes.length === 0) {
            emptyState.style.display = 'flex';
            return;
        }

        emptyState.style.display = 'none';

        palettes.forEach((palette, index) => {
            const card = document.createElement('div');
            card.className = 'palette-card';

            const colors = palette.colors || [];
            const swatches = colors
                .map(c => `<div class="color-square" style="background-color:${c}" title="${c.toUpperCase()}"></div>`)
                .join('');
            const hasColors = colors.length > 0;
            const gridContent = hasColors
                ? swatches
                : `
                    <div class="palette-empty-state">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                            <path d="M12 3a9 9 0 0 0 0 18c.83 0 1.5-.67 1.5-1.5 0-.39-.15-.74-.39-1.01-.23-.26-.38-.61-.38-.99 0-.83.67-1.5 1.5-1.5H16a5 5 0 0 0 5-5c0-4.42-4.03-8-9-8Z"/>
                        </svg>
                        <span class="palette-empty-hint">No colors yet — add from Recent</span>
                    </div>
                `;

            card.innerHTML = `
                <div class="palette-header">
                    <input type="text" class="palette-name-input" value="${escapeHtml(palette.name)}">
                    <div class="palette-actions">
                        <button class="action-btn copy" title="Duplicate palette">
                            <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor">
                                <path d="M16 1H4c-1.1 0-2 .9-2 2v12h2V3h12V1Zm3 4H8c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h11c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2Zm0 16H8V7h11v14Z"/>
                            </svg>
                        </button>
                        <button class="action-btn delete" title="Delete palette">
                            <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor">
                                <path d="M16 9v10H8V9h8m-1.5-6h-5l-1 1H5v2h14V4h-3.5l-1-1zM18 7H6v12c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7z"/>
                            </svg>
                        </button>
                    </div>
                </div>
                <div class="color-grid ${hasColors ? '' : 'is-empty'}">${gridContent}</div>
            `;

            // Rename palette
            card.querySelector('.palette-name-input').addEventListener('change', (e) => {
                const name = e.target.value.trim();
                if (name) {
                    // Re-fetch to avoid stale closure
                    chrome.storage.local.get(['palettes'], (d) => {
                        const ps = Array.isArray(d.palettes) ? d.palettes : [];
                        if (ps[index]) {
                            ps[index].name = name;
                            chrome.storage.local.set({ palettes: ps });
                        }
                    });
                }
            });

            // Duplicate palette
            card.querySelector('.copy').addEventListener('click', (e) => {
                e.stopPropagation();
                chrome.storage.local.get(['palettes'], (d) => {
                    const ps = Array.isArray(d.palettes) ? d.palettes : [];
                    if (!ps[index]) return;
                    const source = ps[index];
                    const duplicate = {
                        name: `${source.name} Copy`,
                        colors: Array.isArray(source.colors) ? [...source.colors] : []
                    };
                    ps.splice(index + 1, 0, duplicate);
                    chrome.storage.local.set({ palettes: ps }, displayPalettes);
                });
            });

            // Delete palette
            card.querySelector('.delete').addEventListener('click', (e) => {
                e.stopPropagation();
                chrome.storage.local.get(['palettes'], (d) => {
                    const ps = Array.isArray(d.palettes) ? d.palettes : [];
                    ps.splice(index, 1);
                    chrome.storage.local.set({ palettes: ps }, displayPalettes);
                });
            });

            container.appendChild(card);
        });
    });
}

function escapeHtml(str) {
    return str.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function applyToolbarIconTheme(isDarkMode) {
    const suffix = isDarkMode ? '-light' : '';
    chrome.action.setIcon({
        path: {
            16: `icons/icon16${suffix}.png`,
            32: `icons/icon32${suffix}.png`,
            48: `icons/icon48${suffix}.png`,
            128: `icons/icon128${suffix}.png`
        }
    });
}

function flashCopiedState(element, label = 'Copied!') {
    const labelEl = element.querySelector('.color-hex');
    if (!labelEl) {
        return;
    }
    const original = labelEl.textContent;
    labelEl.textContent = label;
    element.classList.add('copied');
    setTimeout(() => {
        labelEl.textContent = original;
        element.classList.remove('copied');
    }, 900);
}
