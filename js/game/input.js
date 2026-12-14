const GamepadSystem = {
    connected: false,
    usingGamepad: false,
    aimActive: false,
    aimX: 0,
    aimY: 0,
    isShooting: false,
    focusedEl: null,
    _initialized: false,
    _activeIdx: -1,
    _prevButtons: new Array(18).fill(false),
    _wasMovingWithPad: false,
    _lastMouseX: -1,
    _lastMouseY: -1,
    _lastScreenId: '',
    _navDirX: 0,
    _navDirY: 0,
    _navNextMs: 0,
    _padRestAxes: Object.create(null),
    _lastActiveInputMs: 0,
    _toastEl: null,
    _toastTimer: null,

    init() {
        if (isTouchDevice || this._initialized) return;
        this._initialized = true;
        window.addEventListener('gamepadconnected', (e) => {
            if (e && e.gamepad) {
                this._recordPadRest(e.gamepad, true);
                if (this._activeIdx < 0 || e.gamepad.mapping === 'standard') {
                    this._activeIdx = e.gamepad.index;
                }
            }
            const wasConnected = this.connected;
            this.connected = true;
            this.syncConnectHints();
            if (!wasConnected) this._showStatusToast(getText('gamepad.connected', null, 'Gamepad Connesso'), true);
        });
        window.addEventListener('gamepaddisconnected', (e) => {
            if (e && e.gamepad) {
                delete this._padRestAxes[e.gamepad.index];
                if (this._activeIdx === e.gamepad.index) this._activeIdx = -1;
            }
            const wasConnected = this.connected;
            this._syncConnectedFlag();
            if (!this.connected) {
                this.setUsingGamepad(false);
                this._resetGameplayInput();
                if (wasConnected) this._showStatusToast(getText('gamepad.disconnected', null, 'Gamepad Disconnesso'), false);
            }
            this.syncConnectHints();
        });
        window.addEventListener('blur', () => {
            this._resetGameplayInput();
            for (let i = 0; i < 18; i++) this._prevButtons[i] = false;
        });
        window.addEventListener('mousemove', (e) => {
            if (this._lastMouseX >= 0) {
                const moved = Math.abs(e.clientX - this._lastMouseX) + Math.abs(e.clientY - this._lastMouseY);
                const padBusy = (performance.now() - this._lastActiveInputMs) < 350;
                const threshold = padBusy ? 26 : 12;
                if (moved > threshold) this.setUsingGamepad(false);
            }
            this._lastMouseX = e.clientX;
            this._lastMouseY = e.clientY;
        }, { passive: true });
        window.addEventListener('mousedown', () => {
            this.setUsingGamepad(false);
        }, { passive: true });
        window.addEventListener('keydown', (e) => {
            if (e.key === 'Tab' || e.key.startsWith('Arrow') || e.key === 'Enter' || e.key === 'Escape' || e.code === 'Space' || e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyQ' || /^[wasd]$/i.test(e.key)) {
                this.setUsingGamepad(false);
            }
        });
        this._syncConnectedFlag();
        this.syncConnectHints();
        this.updateHudHints();
        if (typeof TutorialSystem !== 'undefined') TutorialSystem.refreshLabels();
    },

    _resetGameplayInput() {
        if (this._wasMovingWithPad && typeof Game !== 'undefined' && Game.inputs) {
            Game.inputs.left.active = false;
            Game.inputs.left.x = 0;
            Game.inputs.left.y = 0;
            this._wasMovingWithPad = false;
        }
        this.aimActive = false;
        this.aimX = 0;
        this.aimY = 0;
        this.isShooting = false;
    },

    _showStatusToast(label, isConnected) {
        if (isTouchDevice || typeof document === 'undefined' || !document.body) return;
        if (!this._toastEl) {
            const el = document.createElement('div');
            el.id = 'gp-status-toast';
            el.className = 'gp-toast';
            document.body.appendChild(el);
            this._toastEl = el;
        }
        const el = this._toastEl;
        el.innerHTML = `<i class="fa-solid fa-gamepad"></i><span>${label}</span>`;
        el.classList.toggle('gp-toast-off', !isConnected);
        el.classList.add('gp-toast-show');
        if (this._toastTimer) clearTimeout(this._toastTimer);
        this._toastTimer = setTimeout(() => {
            if (this._toastEl) this._toastEl.classList.remove('gp-toast-show');
        }, 2400);
    },

    _recordPadRest(gp, force = false) {
        if (!gp || !gp.axes) return null;
        const cur = this._padRestAxes[gp.index];
        if (!force && cur && cur.id === gp.id && cur.axes.length === gp.axes.length) {
            return cur;
        }
        const rest = new Array(gp.axes.length);
        for (let i = 0; i < gp.axes.length; i++) {
            const v = Number(gp.axes[i]) || 0;
            // Analog triggers resting at -1.0 or DirectInput HAT resting at > 1.1
            if (v > 1.1 || v < -1.1) rest[i] = v;
            else if (v <= -0.78 && i >= 2) rest[i] = -1.0;
            else if (v >= 0.78 && i >= 2) rest[i] = 1.0;
            else rest[i] = 0.0;
        }
        // Detect DirectInput PS4/PS5 layout where axes[3] & axes[4] rest at -1 (triggers) and axes[5] is RY
        const isNonStd = gp.mapping !== 'standard';
        const hasDInputRightY = isNonStd && gp.axes.length >= 6 && rest[3] <= -0.78 && Math.abs(rest[5]) < 0.35;
        const hasDInputTriggers = isNonStd && gp.axes.length >= 5 && rest[3] <= -0.78 && rest[4] <= -0.78;
        const hasDInputHat = isNonStd && gp.axes.length >= 10 && (rest[9] > 1.1 || rest[9] < -1.1);
        const rec = {
            id: gp.id || '',
            axes: rest,
            rightXIdx: 2,
            rightYIdx: hasDInputRightY ? 5 : 3,
            ltAxisIdx: hasDInputTriggers ? 3 : -1,
            rtAxisIdx: hasDInputTriggers ? 4 : -1,
            hatAxisIdx: hasDInputHat ? 9 : -1
        };
        this._padRestAxes[gp.index] = rec;
        return rec;
    },

    _readHatDpad(gp) {
        const rec = this._recordPadRest(gp);
        if (!rec || rec.hatAxisIdx < 0 || !gp.axes || gp.axes.length <= rec.hatAxisIdx) {
            return { x: 0, y: 0 };
        }
        const h = gp.axes[rec.hatAxisIdx];
        if (!Number.isFinite(h) || h > 1.1 || h < -1.1) return { x: 0, y: 0 };
        // Standard DirectInput 8-way POV HAT encoding (-1.0 = Up, clockwise in steps of 2/7)
        if (Math.abs(h + 1.0) < 0.16) return { x: 0, y: -1 };
        if (Math.abs(h + 0.714) < 0.16) return { x: 1, y: -1 };
        if (Math.abs(h + 0.429) < 0.16) return { x: 1, y: 0 };
        if (Math.abs(h + 0.143) < 0.16) return { x: 1, y: 1 };
        if (Math.abs(h - 0.143) < 0.16) return { x: 0, y: 1 };
        if (Math.abs(h - 0.429) < 0.16) return { x: -1, y: 1 };
        if (Math.abs(h - 0.714) < 0.16) return { x: -1, y: 0 };
        if (Math.abs(h - 1.0) < 0.16) return { x: -1, y: -1 };
        return { x: 0, y: 0 };
    },

    _readLeftStick(gp) {
        if (!gp || !gp.axes || gp.axes.length < 2) return { x: 0, y: 0 };
        return { x: gp.axes[0] || 0, y: gp.axes[1] || 0 };
    },

    _readRightStick(gp) {
        if (!gp || !gp.axes) return { x: 0, y: 0 };
        const rec = this._recordPadRest(gp);
        const rxIdx = rec ? rec.rightXIdx : 2;
        const ryIdx = rec ? rec.rightYIdx : 3;
        if (gp.axes.length <= Math.max(rxIdx, ryIdx)) return { x: 0, y: 0 };
        // Ignore axis if it is a resting trigger axis
        const rxRest = (rec && rec.axes[rxIdx]) || 0;
        const ryRest = (rec && rec.axes[ryIdx]) || 0;
        const rx = Math.abs(rxRest) > 0.7 ? 0 : (gp.axes[rxIdx] || 0);
        const ry = Math.abs(ryRest) > 0.7 ? 0 : (gp.axes[ryIdx] || 0);
        return { x: rx, y: ry };
    },

    _readDpad(gp) {
        let x = 0, y = 0;
        if (this._isPressed(gp, 12)) y -= 1;
        if (this._isPressed(gp, 13)) y += 1;
        if (this._isPressed(gp, 14)) x -= 1;
        if (this._isPressed(gp, 15)) x += 1;
        if (x === 0 && y === 0) {
            const hat = this._readHatDpad(gp);
            x = hat.x;
            y = hat.y;
        }
        return { x, y };
    },

    _syncConnectedFlag() {
        if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') {
            this.connected = false;
            return;
        }
        let pads;
        try { pads = navigator.getGamepads(); } catch (e) { pads = null; }
        let any = false;
        if (pads) {
            for (let i = 0; i < pads.length; i++) {
                if (pads[i] && pads[i].connected) {
                    this._recordPadRest(pads[i]);
                    any = true;
                }
            }
        }
        this.connected = any;
    },

    syncConnectHints() {
        if (isTouchDevice) return;
        const startTextEl = document.getElementById('startText');
        if (startTextEl) {
            startTextEl.innerText = this.connected
                ? getText('loading.startGamepad', null, 'Premi A o Clicca per Entrare')
                : getText('loading.startPc', null, 'Clicca per Entrare');
        }
        const infoModal = document.getElementById('infoModal');
        if (infoModal && !infoModal.classList.contains('hidden') && typeof UIManager !== 'undefined') {
            UIManager.updateInfoModal();
        }
    },

    setUsingGamepad(val) {
        const next = !!val;
        if (this.usingGamepad === next) return;
        this.usingGamepad = next;
        if (!next) {
            this.clearFocus();
            this._resetGameplayInput();
        }
        this.updateHudHints();
        if (typeof TutorialSystem !== 'undefined') TutorialSystem.refreshLabels();
        const infoModal = document.getElementById('infoModal');
        if (infoModal && !infoModal.classList.contains('hidden') && typeof UIManager !== 'undefined') {
            UIManager.updateInfoModal();
        }
    },

    updateHudHints() {
        if (isTouchDevice) return;
        const setLbl = (btnId, txt) => {
            const btn = document.getElementById(btnId);
            const sp = btn ? btn.querySelector('span') : null;
            if (sp) sp.textContent = txt;
        };
        if (this.usingGamepad) {
            setLbl('btn-dash', 'A / LB');
            setLbl('btn-shield', 'X');
            setLbl('btn-totem', 'B');
            setLbl('btn-ult', 'Y');
        } else {
            setLbl('btn-dash', 'SPAZIO');
            setLbl('btn-shield', 'SHIFT');
            setLbl('btn-totem', 'Q');
            setLbl('btn-ult', 'TASTO DX');
        }
    },

    getActivePad() {
        if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') return null;
        let pads;
        try { pads = navigator.getGamepads(); } catch (e) { return null; }
        if (!pads) return null;

        let stdFallback = null;
        let anyFallback = null;
        for (let i = 0; i < pads.length; i++) {
            const p = pads[i];
            if (!p || !p.connected) continue;
            this._recordPadRest(p);
            if (!anyFallback) anyFallback = p;
            if (!stdFallback && p.mapping === 'standard') stdFallback = p;
            if (this._hasAnyActivity(p)) {
                this._activeIdx = i;
                return p;
            }
        }
        if (this._activeIdx >= 0 && pads[this._activeIdx] && pads[this._activeIdx].connected) {
            return pads[this._activeIdx];
        }
        return stdFallback || anyFallback;
    },

    _isPressed(gp, idx) {
        if (!gp) return false;
        if (gp.buttons && idx < gp.buttons.length) {
            const btn = gp.buttons[idx];
            if (btn) {
                if (idx === 6 || idx === 7) {
                    if (btn.pressed || btn.value > 0.25) return true;
                } else if (btn.pressed) {
                    return true;
                }
            }
        }
        // Fallback for non-standard DirectInput triggers mapped on axes
        if ((idx === 6 || idx === 7) && gp.axes) {
            const rec = this._recordPadRest(gp);
            const axisIdx = idx === 6 ? (rec ? rec.ltAxisIdx : -1) : (rec ? rec.rtAxisIdx : -1);
            if (axisIdx >= 0 && axisIdx < gp.axes.length) {
                const v = gp.axes[axisIdx];
                if (Number.isFinite(v) && v > -0.45) return true;
            }
        }
        return false;
    },

    _hasAnyActivity(gp) {
        if (!gp) return false;
        const btnCount = Math.min(18, gp.buttons ? gp.buttons.length : 0);
        for (let i = 0; i < btnCount; i++) {
            if (this._isPressed(gp, i)) return true;
        }
        const ls = this._readLeftStick(gp);
        if (Math.hypot(ls.x, ls.y) > 0.24) return true;
        const rs = this._readRightStick(gp);
        if (Math.hypot(rs.x, rs.y) > 0.24) return true;
        const hat = this._readHatDpad(gp);
        if (hat.x !== 0 || hat.y !== 0) return true;
        return false;
    },

    _shapeStick(rawX, rawY, deadzone) {
        const mag = Math.hypot(rawX || 0, rawY || 0);
        if (mag <= deadzone) return { x: 0, y: 0, active: false, mag: 0 };
        const clamped = Math.min(1, mag);
        const norm = (clamped - deadzone) / (1 - deadzone);
        return {
            x: (rawX / mag) * norm,
            y: (rawY / mag) * norm,
            active: true,
            mag: norm
        };
    },

    _getActiveMenuId() {
        const priority = [
            'confirmResetModal',
            'reforgeSelectModal',
            'collectedRelicsModal',
            'optionsModal',
            'infoModal',
            'skinModal',
            'highScoreScreen',
            'pauseModal',
            'pathScreen',
            'relicScreen',
            'floorScreen',
            'deathScreen',
            'mainMenu',
            'initScreen'
        ];
        for (let i = 0; i < priority.length; i++) {
            const el = document.getElementById(priority[i]);
            if (el && !el.classList.contains('hidden')) return priority[i];
        }
        return '';
    },

    _isElementVisible(el) {
        if (!el) return false;
        if (el.classList && el.classList.contains('hidden')) return false;
        const cs = window.getComputedStyle(el);
        if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) === 0) return false;
        const r = el.getBoundingClientRect();
        return r.width > 1 && r.height > 1;
    },

    _getFocusables(screenId, screenEl) {
        if (!screenEl) return [];
        const raw = [];
        if (screenId === 'initScreen') {
            return [];
        } else if (screenId === 'mainMenu') {
            const ids = ['btn-menu-skins', 'btn-menu-crystals', 'btn-main-play'];
            ids.forEach(id => { const b = document.getElementById(id); if (b) raw.push(b); });
            screenEl.querySelectorAll('.menu-sec-btn').forEach(b => raw.push(b));
        } else if (screenId === 'skinModal') {
            screenEl.querySelectorAll('#skinListContainer > div').forEach(c => raw.push(c));
            screenEl.querySelectorAll('button').forEach(b => {
                if (!b.closest('#skinListContainer')) raw.push(b);
            });
        } else if (screenId === 'collectedRelicsModal') {
            const closeTop = screenEl.querySelector('#inv-header button:not(#inventoryPathBadge)');
            if (closeTop) raw.push(closeTop);
            const invPath = document.getElementById('inventoryPathBadge');
            if (invPath && !invPath.classList.contains('hidden')) raw.push(invPath);
            screenEl.querySelectorAll('.inv-tree-orb, .inv-mastery-orb').forEach(o => raw.push(o));
            screenEl.querySelectorAll('.inv-relic-slot').forEach(s => raw.push(s));
            const closeBot = document.getElementById('btn-close-inventory');
            if (closeBot) raw.push(closeBot);
        } else if (screenId === 'reforgeSelectModal') {
            screenEl.querySelectorAll('#reforgeSelectGrid > div').forEach(c => raw.push(c));
            screenEl.querySelectorAll('button').forEach(b => {
                if (!b.disabled) raw.push(b);
            });
        } else if (screenId === 'pathScreen') {
            screenEl.querySelectorAll('#pathCardsContainer .path-card').forEach(c => raw.push(c));
            const btnProcPath = document.getElementById('btn-proceed-path');
            if (btnProcPath && !btnProcPath.disabled) raw.push(btnProcPath);
        } else if (screenId === 'relicScreen') {
            const btnReroll = document.getElementById('btn-reroll-relics');
            if (btnReroll && !btnReroll.disabled) raw.push(btnReroll);
            screenEl.querySelectorAll('#relic-main-wrap > div:first-child button').forEach(b => {
                if (!b.disabled) raw.push(b);
            });
            screenEl.querySelectorAll('#relicCardsContainer .relic-card').forEach(c => raw.push(c));
            const btnDo = document.getElementById('btn-do-reforge');
            if (btnDo && !btnDo.disabled) raw.push(btnDo);
            const btnProc = document.getElementById('btn-proceed-relic');
            if (btnProc && !btnProc.disabled) raw.push(btnProc);
        } else if (screenId === 'floorScreen') {
            screenEl.querySelectorAll('#shop-tree-container .st-tab').forEach(t => raw.push(t));
            screenEl.querySelectorAll('#shop-tree-container .st-node').forEach(n => raw.push(n));
            const buyBtn = document.getElementById('shop-insp-buy-btn');
            if (buyBtn && !buyBtn.disabled) raw.push(buyBtn);
            screenEl.querySelectorAll('#shop-main-wrap > div:last-child button').forEach(b => raw.push(b));
        } else if (screenId === 'deathScreen') {
            const saveBox = document.getElementById('score-save-container');
            if (saveBox && !saveBox.classList.contains('hidden')) {
                const inp = document.getElementById('playerName');
                const btnSave = document.getElementById('btn-save-score');
                if (inp) raw.push(inp);
                if (btnSave && !btnSave.disabled) raw.push(btnSave);
            }
            screenEl.querySelectorAll('#death-action-console button').forEach(b => {
                if (b.id !== 'btn-save-score' && !b.disabled) raw.push(b);
            });
        } else {
            screenEl.querySelectorAll('button').forEach(b => {
                if (!b.disabled) raw.push(b);
            });
        }

        const out = [];
        const seen = new Set();
        for (let i = 0; i < raw.length; i++) {
            const el = raw[i];
            if (!el || seen.has(el)) continue;
            seen.add(el);
            if (this._isElementVisible(el)) out.push(el);
        }
        return out;
    },

    _getDefaultFocus(screenId, items) {
        if (!items || items.length === 0) return null;
        const pickId = (id) => items.find(el => el.id === id);
        if (screenId === 'mainMenu') return pickId('btn-main-play') || items[0];
        if (screenId === 'optionsModal') return pickId('btn-opt-gfx') || items[0];
        if (screenId === 'pauseModal') return items[0];
        if (screenId === 'confirmResetModal') return items[0];
        if (screenId === 'pathScreen') return pickId('path-card-0') || pickId('btn-proceed-path') || items[0];
        if (screenId === 'relicScreen') return pickId('main-relic-card-0') || pickId('btn-proceed-relic') || items[0];
        if (screenId === 'floorScreen') return pickId(`st-node-${ShopSystem && ShopSystem.inspectedNode ? ShopSystem.inspectedNode : 'attack_root'}`) || items.find(el => el.classList.contains('st-node')) || items[0];
        if (screenId === 'deathScreen') return pickId('btn-respawn') || pickId('btn-restart') || items[0];
        if (screenId === 'infoModal') return items[items.length - 1];
        if (screenId === 'skinModal') return items.find(el => el.parentElement && el.parentElement.id === 'skinListContainer') || items[0];
        if (screenId === 'collectedRelicsModal') return items.find(el => el.classList.contains('inv-tree-orb') || el.classList.contains('inv-mastery-orb')) || pickId('btn-close-inventory') || items[0];
        if (screenId === 'reforgeSelectModal') return items.find(el => el.id && el.id.startsWith('reforge-choice-')) || items[0];
        return items[0];
    },

    clearFocus() {
        if (this.focusedEl && this.focusedEl.classList) {
            this.focusedEl.classList.remove('gp-focus');
        }
        this.focusedEl = null;
    },

    setFocus(el, fromMove = false) {
        if (this.focusedEl && this.focusedEl !== el && this.focusedEl.classList) {
            this.focusedEl.classList.remove('gp-focus');
        }
        this.focusedEl = el || null;
        if (!el) return;
        el.classList.add('gp-focus');
        if (typeof el.scrollIntoView === 'function') {
            try { el.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch (e) {}
        }
        const isInspectorHost = !!(el.closest('#shop-tree-container') || el.closest('#collectedRelicsModal') || el.closest('#reforgeSelectModal'));
        if (isInspectorHost && typeof el.onmouseenter === 'function') {
            el.onmouseenter();
        } else if (fromMove && typeof AudioEngine !== 'undefined' && AudioEngine.playHover) {
            AudioEngine.playHover();
        }
        if (fromMove && typeof Haptics !== 'undefined') {
            Haptics.onMenuMove();
        }
    },

    _moveFocus(dx, dy, items) {
        if (!items || items.length === 0) return;
        if (!this.focusedEl || !document.body.contains(this.focusedEl) || !this._isElementVisible(this.focusedEl)) {
            this.setFocus(this._getDefaultFocus(this._lastScreenId, items), true);
            return;
        }
        const curRect = this.focusedEl.getBoundingClientRect();
        const cx = curRect.left + curRect.width * 0.5;
        const cy = curRect.top + curRect.height * 0.5;

        let best = null;
        let bestScore = Infinity;
        for (let i = 0; i < items.length; i++) {
            const cand = items[i];
            if (cand === this.focusedEl) continue;
            const r = cand.getBoundingClientRect();
            const rx = r.left + r.width * 0.5;
            const ry = r.top + r.height * 0.5;
            const vx = rx - cx;
            const vy = ry - cy;
            const prim = vx * dx + vy * dy;
            if (prim <= 4) continue;
            const perp = Math.abs(vx * (-dy) + vy * dx);
            const perpLimit = Math.max(curRect.width, curRect.height, r.width, r.height) * 2.5;
            if (perp > perpLimit && prim < perp * 0.45) continue;
            const score = prim + perp * 2.4;
            if (score < bestScore) {
                bestScore = score;
                best = cand;
            }
        }
        if (best) {
            this.setFocus(best, true);
        }
    },

    _activateElement(el) {
        if (!el) return;
        if (el.id === 'playerName') {
            if (!el.value || !el.value.trim()) el.value = 'EROE';
            if (typeof Haptics !== 'undefined') Haptics.onMenuConfirm();
            const btnSave = document.getElementById('btn-save-score');
            if (btnSave && !btnSave.disabled) this.setFocus(btnSave, false);
            return;
        }
        if (this._lastScreenId === 'relicScreen' && el.classList.contains('relic-card') && el.classList.contains('selected-relic')) {
            const btnProc = document.getElementById('btn-proceed-relic');
            if (btnProc && !btnProc.disabled) {
                if (typeof Haptics !== 'undefined') Haptics.onMenuConfirm();
                btnProc.click();
                return;
            }
        }
        if (this._lastScreenId === 'reforgeSelectModal' && el.id && el.id.startsWith('reforge-choice-') && el.classList.contains('border-white')) {
            const btnConf = document.getElementById('btn-confirm-sacrifice');
            if (btnConf && !btnConf.disabled) {
                if (typeof Haptics !== 'undefined') Haptics.onMenuConfirm();
                btnConf.click();
                return;
            }
        }
        if (el.classList && el.classList.contains('st-node') && el.dataset && el.dataset.nodeId) {
            if (typeof ShopSystem !== 'undefined' && ShopSystem.buy) {
                ShopSystem.buy(el.dataset.nodeId);
                return;
            }
        }
        if (el.id && el.id.startsWith('totem-btn-')) {
            const statKey = el.id.replace('totem-btn-', '');
            if (typeof ShopSystem !== 'undefined' && ShopSystem.buy) {
                ShopSystem.buy(statKey);
                return;
            }
        }
        if (typeof Haptics !== 'undefined') Haptics.onMenuConfirm();
        if (typeof el.click === 'function') el.click();
    },

    _closeTopMenu() {
        if (typeof UIManager !== 'undefined' && UIManager.closeTopModal && UIManager.closeTopModal()) {
            if (typeof Haptics !== 'undefined') Haptics.onMenuBack();
            return true;
        }
        const high = document.getElementById('highScoreScreen');
        if (high && !high.classList.contains('hidden') && typeof hideHighScores === 'function') {
            hideHighScores();
            if (typeof Haptics !== 'undefined') Haptics.onMenuBack();
            return true;
        }
        const pause = document.getElementById('pauseModal');
        if (pause && !pause.classList.contains('hidden') && typeof UIManager !== 'undefined') {
            UIManager.togglePause();
            if (typeof Haptics !== 'undefined') Haptics.onMenuBack();
            return true;
        }
        return false;
    },

    _scrollActivePanel(dy) {
        const scrollerIds = {
            infoModal: 'info-scroll-body',
            highScoreScreen: 'highScoresList',
            skinModal: 'skinListContainer',
            collectedRelicsModal: 'collectedRelicsGrid',
            reforgeSelectModal: 'reforgeSelectGrid'
        };
        const targetId = scrollerIds[this._lastScreenId];
        if (!targetId) return false;
        const scroller = document.getElementById(targetId);
        if (!scroller || scroller.scrollHeight <= scroller.clientHeight + 4) return false;
        scroller.scrollTop += dy;
        return true;
    },

    updateMenuNavigation(gp, now, edgeFn, freshScreen, pollDt = 1 / 60) {
        const screenId = this._lastScreenId;
        const screenEl = document.getElementById(screenId);
        if (!screenEl) return;

        if (screenId === 'initScreen') {
            const startTextEl = document.getElementById('startText');
            if (startTextEl && !startTextEl.classList.contains('hidden')) {
                if (edgeFn(0) || edgeFn(9)) {
                    if (typeof Haptics !== 'undefined') Haptics.onMenuConfirm();
                    screenEl.click();
                }
            }
            return;
        }

        const items = this._getFocusables(screenId, screenEl);
        if (this.usingGamepad) {
            if (!this.focusedEl || !document.body.contains(this.focusedEl) || !this._isElementVisible(this.focusedEl)) {
                this.setFocus(this._getDefaultFocus(screenId, items), false);
            } else {
                this.focusedEl.classList.add('gp-focus');
            }
        }

        // Right stick scroll for info/highscores/skins/inventory (frame-rate independent)
        const rsMenu = this._readRightStick(gp);
        if (Math.abs(rsMenu.y) > 0.25) this._scrollActivePanel(rsMenu.y * 720 * pollDt);

        // Compute directional nav from D-Pad (standard + DirectInput HAT) + Left Stick
        const dpadMenu = this._readDpad(gp);
        let dirX = dpadMenu.x, dirY = dpadMenu.y;

        if (dirX === 0 && dirY === 0) {
            const lsMenu = this._readLeftStick(gp);
            if (Math.abs(lsMenu.x) > 0.45 || Math.abs(lsMenu.y) > 0.45) {
                if (Math.abs(lsMenu.x) >= Math.abs(lsMenu.y)) dirX = lsMenu.x > 0 ? 1 : -1;
                else dirY = lsMenu.y > 0 ? 1 : -1;
            }
        }

        if (dirX !== 0 || dirY !== 0) {
            const changed = (dirX !== this._navDirX || dirY !== this._navDirY);
            if (changed) {
                this._navDirX = dirX;
                this._navDirY = dirY;
                this._navNextMs = now + 260;
                if (screenId === 'infoModal' && dirY !== 0) {
                    if (!this._scrollActivePanel(dirY * 72)) this._moveFocus(dirX, dirY, items);
                } else {
                    this._moveFocus(dirX, dirY, items);
                }
            } else if (now >= this._navNextMs) {
                this._navNextMs = now + 115;
                if (screenId === 'infoModal' && dirY !== 0) {
                    this._scrollActivePanel(dirY * 72);
                } else {
                    this._moveFocus(dirX, dirY, items);
                }
            }
        } else {
            this._navDirX = 0;
            this._navDirY = 0;
        }

        if (freshScreen) return;

        if (edgeFn(0)) {
            const target = (this.focusedEl && document.body.contains(this.focusedEl) && this._isElementVisible(this.focusedEl))
                ? this.focusedEl
                : this._getDefaultFocus(screenId, items);
            if (target) this._activateElement(target);
        } else if (edgeFn(1)) {
            this._closeTopMenu();
        } else if (edgeFn(9)) {
            if (screenId === 'pauseModal' && typeof UIManager !== 'undefined') {
                UIManager.togglePause();
                if (typeof Haptics !== 'undefined') Haptics.onMenuBack();
            } else if (screenId === 'mainMenu') {
                const playBtn = document.getElementById('btn-main-play');
                if (playBtn) { if (typeof Haptics !== 'undefined') Haptics.onMenuConfirm(); playBtn.click(); }
            } else if (screenId === 'pathScreen') {
            screenEl.querySelectorAll('#pathCardsContainer .path-card').forEach(c => raw.push(c));
            const btnProcPath = document.getElementById('btn-proceed-path');
            if (btnProcPath && !btnProcPath.disabled) raw.push(btnProcPath);
        } else if (screenId === 'relicScreen') {
                const btnProc = document.getElementById('btn-proceed-relic');
                if (btnProc && !btnProc.disabled) { if (typeof Haptics !== 'undefined') Haptics.onMenuConfirm(); btnProc.click(); }
            } else if (screenId === 'floorScreen') {
                const btnNext = document.getElementById('btn-next-floor');
                if (btnNext) { if (typeof Haptics !== 'undefined') Haptics.onMenuConfirm(); btnNext.click(); }
            } else if (screenId === 'deathScreen') {
                const btnResp = document.getElementById('btn-respawn');
                const btnRest = document.getElementById('btn-restart');
                const targetBtn = (btnResp && this._isElementVisible(btnResp)) ? btnResp : btnRest;
                if (targetBtn) { if (typeof Haptics !== 'undefined') Haptics.onMenuConfirm(); targetBtn.click(); }
            }
        } else if (edgeFn(3)) {
            if (screenId === 'collectedRelicsModal' && typeof UIManager !== 'undefined') {
                UIManager.hideModal('collectedRelicsModal');
                if (typeof Haptics !== 'undefined') Haptics.onMenuBack();
            } else if ((screenId === 'floorScreen' || screenId === 'relicScreen' || screenId === 'pauseModal' || screenId === 'deathScreen') && typeof UIManager !== 'undefined') {
                UIManager.showCollectedRelics();
                if (typeof Haptics !== 'undefined') Haptics.onMenuConfirm();
            }
        } else if (edgeFn(2)) {
            if (screenId === 'relicScreen' && typeof RelicSystem !== 'undefined') {
                const btnDo = document.getElementById('btn-do-reforge');
                if (btnDo && !btnDo.disabled) {
                    if (typeof Haptics !== 'undefined') Haptics.onMenuConfirm();
                    RelicSystem.openReforgeModal();
                }
            }
        } else if (edgeFn(8)) {
            if (screenId === 'pauseModal' && typeof UIManager !== 'undefined') {
                UIManager.showCollectedRelics();
                if (typeof Haptics !== 'undefined') Haptics.onMenuConfirm();
            }
        }
    },

    poll(timestamp) {
        if (isTouchDevice) return;
        if (!this._initialized) this.init();

        const gp = this.getActivePad();
        const now = timestamp || performance.now();
        const pollDt = this._lastPollMs ? Math.min(0.05, Math.max(0.001, (now - this._lastPollMs) / 1000)) : (1 / 60);
        this._lastPollMs = now;

        if (!gp) {
            if (this.connected) {
                this.connected = false;
                this.syncConnectHints();
            }
            if (this.usingGamepad) this.setUsingGamepad(false);
            for (let i = 0; i < 18; i++) this._prevButtons[i] = false;
            return;
        }

        if (!this.connected) {
            this.connected = true;
            this.syncConnectHints();
        }

        const anyAct = this._hasAnyActivity(gp);
        if (anyAct) {
            this._lastActiveInputMs = now;
            this.setUsingGamepad(true);
        }

        const edge = (idx) => !this._prevButtons[idx] && this._isPressed(gp, idx);
        const screenId = this._getActiveMenuId();
        const freshScreen = (screenId !== this._lastScreenId);
        if (freshScreen) {
            this.clearFocus();
            this._navDirX = 0;
            this._navDirY = 0;
            this._lastScreenId = screenId;
        }

        if (screenId) {
            this._resetGameplayInput();
            this.updateMenuNavigation(gp, now, edge, freshScreen, pollDt);
        } else if (typeof Game !== 'undefined') {
            this.clearFocus();
            if (Game.state === 'PLAYING' && Game.player && !Game.player.dead) {
                const rawL = this._readLeftStick(gp);
                const lStick = this._shapeStick(rawL.x, rawL.y, 0.16);
                const dpad = this._readDpad(gp);
                let mx = lStick.x + dpad.x;
                let my = lStick.y + dpad.y;
                const mLen = Math.hypot(mx, my);
                if (mLen > 0.05) {
                    if (mLen > 1) { mx /= mLen; my /= mLen; }
                    Game.inputs.left.x = mx;
                    Game.inputs.left.y = my;
                    Game.inputs.left.active = true;
                    this._wasMovingWithPad = true;
                } else if (this._wasMovingWithPad) {
                    Game.inputs.left.x = 0;
                    Game.inputs.left.y = 0;
                    Game.inputs.left.active = false;
                    this._wasMovingWithPad = false;
                }

                const rawR = this._readRightStick(gp);
                const rStick = this._shapeStick(rawR.x, rawR.y, 0.18);
                if (rStick.active) {
                    this.aimX = rStick.x;
                    this.aimY = rStick.y;
                    this.aimActive = true;
                } else {
                    this.aimX = 0;
                    this.aimY = 0;
                    this.aimActive = false;
                }

                this.isShooting = this._isPressed(gp, 7) || this._isPressed(gp, 5) || (rStick.active && rStick.mag >= 0.58);

                if (!freshScreen) {
                    if (edge(0) || edge(4) || edge(6)) Game.player.dash();
                    if (edge(2)) Game.player.activateShield();
                    if (edge(1) || edge(10)) Game.player.activateTotem();
                    if (edge(3) || edge(11)) Game.activateUltimate();
                    if ((edge(9) || edge(8)) && typeof UIManager !== 'undefined') UIManager.togglePause();
                }
            } else {
                this._resetGameplayInput();
            }
        }

        for (let i = 0; i < 18; i++) {
            this._prevButtons[i] = this._isPressed(gp, i);
        }
    }
};

const TouchControls = {
    lastTapTime: 0,
    lastRightTapTime: 0,

    init() {
        if (!isTouchDevice) return;
        document.getElementById('mobile-controls').classList.remove('hidden');
        this.setupJoystick(document.getElementById('joy-left-zone'), document.getElementById('joy-left-stick'), 'left');
        this.setupJoystick(document.getElementById('joy-right-zone'), document.getElementById('joy-right-stick'), 'right');

        document.body.addEventListener('touchstart', (e) => {

            if (e.target.closest('#joy-left-zone') ||
                e.target.closest('#joy-right-zone') ||
                e.target.closest('button') ||
                e.target.closest('.relic-card')) {
                return;
            }

            const now = Date.now();
            const timeSinceLastTap = now - this.lastTapTime;

            if (timeSinceLastTap < 300 && timeSinceLastTap > 0) {

                if(Game.state === 'PLAYING' && Game.player && !Game.player.dead) Game.player.dash();
            }
            this.lastTapTime = now;
        }, {passive: true});

        document.getElementById('btn-dash').addEventListener('touchstart', (e) => { e.preventDefault(); if(Game.state === 'PLAYING' && Game.player && !Game.player.dead) Game.player.dash(); });
        document.getElementById('btn-ult').addEventListener('touchstart', (e) => { e.preventDefault(); if(Game.state === 'PLAYING' && Game.player && !Game.player.dead) Game.activateUltimate(); });
        document.getElementById('btn-shield').addEventListener('touchstart', (e) => { e.preventDefault(); if(Game.state === 'PLAYING' && Game.player && !Game.player.dead) Game.player.activateShield(); });
        const btnTotemEl = document.getElementById('btn-totem');
        if (btnTotemEl) btnTotemEl.addEventListener('touchstart', (e) => { e.preventDefault(); if(Game.state === 'PLAYING' && Game.player && !Game.player.dead) Game.player.activateTotem(); });

        let scrollTarget = null;
        let lastScrollPos = 0;
        const getLocalScrollY = (t) => {
            if (AppSettings.isForcedLandscapeRotation()) return -t.clientX;
            if (AppSettings.isForcedPortraitRotation()) return t.clientX;
            return t.clientY;
        };
        const findScrollableModalEl = (el) => {
            let cur = el;
            while (cur && cur !== document.body && cur !== document.documentElement) {
                if (cur.scrollHeight > cur.clientHeight + 2) {
                    const oy = window.getComputedStyle(cur).overflowY;
                    if (oy === 'auto' || oy === 'scroll') return cur;
                }
                cur = cur.parentElement;
            }
            return null;
        };
        document.addEventListener('touchstart', (e) => {
            if (!e.touches || e.touches.length !== 1) { scrollTarget = null; return; }
            if (!AppSettings.isForcedLandscapeRotation() && !AppSettings.isForcedPortraitRotation()) { scrollTarget = null; return; }
            const inModal = e.target.closest('#optionsModal, #skinModal, #infoModal, #highScoreScreen, #collectedRelicsModal, #reforgeSelectModal');
            if (!inModal) { scrollTarget = null; return; }
            scrollTarget = findScrollableModalEl(e.target);
            if (scrollTarget) lastScrollPos = getLocalScrollY(e.touches[0]);
        }, { passive: true });
        document.addEventListener('touchmove', (e) => {
            if (!scrollTarget || !e.touches || e.touches.length !== 1) return;
            const curPos = getLocalScrollY(e.touches[0]);
            const diff = lastScrollPos - curPos;
            if (Math.abs(diff) > 0.5) {
                scrollTarget.scrollTop += diff;
                lastScrollPos = curPos;
            }
        }, { passive: true });
        document.addEventListener('touchend', () => { scrollTarget = null; }, { passive: true });
    },

    setupJoystick(zone, stick, side) {
        let identifier = null; let maxR = 40; let cx = 0, cy = 0;

        const onStart = (e) => {
            e.preventDefault();

            if (side === 'right') {
                const now = Date.now();

                if (now - TouchControls.lastRightTapTime < 300 && now - TouchControls.lastRightTapTime > 0) {
                   if (Game.state === 'PLAYING' && Game.player && !Game.player.dead) Game.player.dash();
                }
                TouchControls.lastRightTapTime = now;
            }

            let rect = zone.getBoundingClientRect();
            cx = rect.left + rect.width / 2;
            cy = rect.top + rect.height / 2;
            maxR = Math.max(36, rect.width * 0.38);
            if(e.changedTouches) {
                for(let i=0; i<e.changedTouches.length; i++) {
                    if(identifier === null) {
                        identifier = e.changedTouches[i].identifier;
                        updateStick(e.changedTouches[i].clientX, e.changedTouches[i].clientY);
                        break;
                    }
                }
            } else {
                updateStick(e.clientX, e.clientY);
            }
        };

        const onMove = (e) => {
            e.preventDefault(); if(identifier === null) return;
            if(e.changedTouches) {
                for(let i=0; i<e.changedTouches.length; i++) {
                    if(e.changedTouches[i].identifier === identifier) {
                        updateStick(e.changedTouches[i].clientX, e.changedTouches[i].clientY);
                        break;
                    }
                }
            } else {
                updateStick(e.clientX, e.clientY);
            }
        };

        const onEnd = (e) => {
            e.preventDefault(); if(identifier === null) return;
            if(e.changedTouches) {
                let found = false;
                for(let i=0; i<e.changedTouches.length; i++) {
                    if(e.changedTouches[i].identifier === identifier) found = true;
                }
                if(!found) return;
            }
            identifier = null;
            stick.style.transform = `translate(-50%, -50%) translate(0px, 0px)`;
            Game.inputs[side].x = 0;
            Game.inputs[side].y = 0;
            Game.inputs[side].active = false;
        };

        const updateStick = (clientX, clientY) => {
            let rawDx = clientX - cx; let rawDy = clientY - cy;
            let dx = rawDx, dy = rawDy;
            if (AppSettings.isForcedLandscapeRotation()) {
                dx = rawDy;
                dy = -rawDx;
            } else if (AppSettings.isForcedPortraitRotation()) {
                dx = -rawDy;
                dy = rawDx;
            }
            let distance = Math.sqrt(dx*dx + dy*dy);
            let nx = dx / distance || 0; let ny = dy / distance || 0;

            if (distance > maxR) { dx = nx * maxR; dy = ny * maxR; }

            // ZERO-ALLOCATION DOM: I browser moderni raggruppano già le modifiche CSS.
            // Usare rAF con una Arrow Function creava "spazzatura" in RAM 120 volte al secondo!
            stick.style.transform = `translate(-50%, -50%) translate(${dx}px, ${dy}px)`;

            // ZERO-ALLOCATION INPUT: Aggiorniamo le proprietà dell'oggetto preesistente
            // invece di usare `Game.inputs[side] = { ... }` che crea un nuovo oggetto ogni millisecondo.
            Game.inputs[side].x = nx;
            Game.inputs[side].y = ny;
            Game.inputs[side].active = true;
        };

        zone.addEventListener('touchstart', onStart, {passive: false});
        zone.addEventListener('touchmove', onMove, {passive: false});
        zone.addEventListener('touchend', onEnd, {passive: false});
        zone.addEventListener('touchcancel', onEnd, {passive: false});
    }
};
