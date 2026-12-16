    const RunSaveSystem = {
    _key: 'intoTheBox_savedRun_v1',

    hasSavedRun() {
        try {
            return !!localStorage.getItem(this._key);
        } catch (e) {
            return false;
        }
    },

    getSavedRun() {
        try {
            const raw = localStorage.getItem(this._key);
            return raw ? JSON.parse(raw) : null;
        } catch (e) {
            return null;
        }
    },

    saveCurrentRun(overridePhase = null, allowDead = false) {
        if (!Game || !Game.player || (!allowDead && Game.player.dead) || Game.lives <= 0) return;
        if (Game.state === 'MENU' || (!allowDead && Game.state === 'DEAD')) return;

        let phase = overridePhase || Game.state;
        if (phase === 'PAUSED' || phase === 'WARPING_IN') phase = 'PLAYING';
        if (phase === 'WARPING_OUT') {
            if (Game.isBossFloor) phase = 'RELIC_SELECTION';
            else if (Game.floor === 1 && typeof PathSystem !== 'undefined' && !PathSystem.selectedId) phase = 'PATH_SELECTION';
            else phase = 'FLOOR_TRANSITION';
        }

        const p = Game.player;
        const payload = {
            version: 1,
            timestamp: Date.now(),
            phase: phase,
            floor: Game.floor,
            floorKills: Game.floorKills || 0,
            floorMaxKills: Game.floorMaxKills || 22,
            totalKills: Game.totalKills || 0,
            coins: Game.coins || 0,
            lives: Game.lives || 3,
            playTime: Game.playTime || 0,
            ultimateCharge: Game.ultimateCharge || 0,
            lastRelicCount: Game.lastRelicCount || 0,
            currentThemeIndex: Game.currentThemeIndex || 0,
            isCorrupted: !!Game.isCorrupted,
            corruptedType: Game.corruptedType || '',
            corruptedReward: Game.corruptedReward || '',
            nextIsCorrupted: !!window.nextIsCorrupted,
            nextCorruptedType: window.nextCorruptedType || '',
            nextCorruptedReward: window.nextCorruptedReward || '',
            pendingCorruptedRelic: (Game.state === 'WARPING_OUT' && !Game.isBossFloor && !!Game.isCorrupted && Game.corruptedReward === 'relic'),
            matchStats: Game.matchStats || { dmgDealt: 0, dmgTaken: 0, maxCombo: 0, maxHit: 0, parries: 0, critHits: 0, essencesUsed: { red: 0, blue: 0, green: 0 } },
            player: {
                level: p.level || 1,
                xp: p.xp || 0,
                xpNeeded: p.xpNeeded || 240,
                hp: (allowDead && p.dead) ? p.stats.maxHp : Math.max(1, p.stats.hp),
                maxHp: p.stats.maxHp,
                minDmg: p.stats.minDmg,
                maxDmg: p.stats.maxDmg,
                tempHp: p.tempHp || 0,
                isBloodShield: !!(p.tempHp > 0 && p.glacialShieldMesh && p.glacialShieldMesh.material && p.glacialShieldMesh.material.color && p.glacialShieldMesh.material.color.getHex() === 0xff1133),
                shieldColorHex: (p.glacialShieldMesh && p.glacialShieldMesh.material && p.glacialShieldMesh.material.color) ? p.glacialShieldMesh.material.color.getHex() : null,
                essenceList: Array.isArray(p.essenceList) ? [...p.essenceList] : [],
                essence: p.essence || null,
                essenceTimer: p.essenceTimer || 0,
                overdrive: !!p.overdrive,
                permafrostDashCount: p.permafrostDashCount || 0,
                rhythmShotCount: p.rhythmShotCount || 0,
                cyberShotCount: p.cyberShotCount || 0,
                baseStats: { ...p.baseStats },
                relicIds: (p.relics || []).map(r => r.id),
                pathId: (typeof PathSystem !== 'undefined' && PathSystem.selectedId) ? PathSystem.selectedId : null,
                phoenixUsedThisFloor: !!p.phoenixUsedThisFloor,
                crimsonKillCount: p.crimsonKillCount || 0
            },
            shop: {
                version: 7,
                nodes: { ...(ShopSystem.nodes || {}) },
                activeBranch: ShopSystem.activeBranch || 'attack',
                openedBranches: [...(ShopSystem.openedBranches || [])],
                openedLanes: [...(ShopSystem.openedLanes || [])],
                levels: { ...ShopSystem.levels },
                bonus: { ...ShopSystem.bonus },
                totalPurchases: ShopSystem.totalPurchases || 0
            },
            pathChoices: (typeof PathSystem !== 'undefined' && Array.isArray(PathSystem.currentChoices)) ? PathSystem.currentChoices.map(pt => pt.id) : [],
            relicChoices: (RelicSystem.currentChoices || []).map(r => r.id),
            hasReforged: !!RelicSystem.hasReforged,
            hasRerolled: !!RelicSystem.hasRerolled
        };

        try {
            localStorage.setItem(this._key, JSON.stringify(payload));
        } catch (e) {}
        this.updateMainMenuButton();
    },

    clearSavedRun() {
        try {
            localStorage.removeItem(this._key);
        } catch (e) {}
        this.updateMainMenuButton();
    },

    updateMainMenuButton() {
        const btn = document.getElementById('btn-main-play');
        const txt = document.getElementById('btn-main-play-text');
        const icon = document.getElementById('btn-main-play-icon');
        if (!btn || !txt || !icon) return;

        const saved = this.getSavedRun();
        if (saved && saved.lives > 0) {
            txt.innerText = getText('menu.resumeFloor', { floor: saved.floor }, `RIPRENDI (P.${saved.floor})`);
            icon.className = 'fa-solid fa-rotate-right text-xl sm:text-2xl text-amber-300';
        } else {
            txt.innerText = getText('menu.play', null, 'GIOCA');
            icon.className = 'fa-solid fa-play text-xl sm:text-2xl';
        }
    },

    resumeSavedRun() {
        const data = this.getSavedRun();
        if (!data || data.lives <= 0) {
            this.clearSavedRun();
            Game.startGame(0.68);
            return;
        }

        document.getElementById('mainMenu').classList.add('hidden');
        document.getElementById('hud').classList.remove('hidden');
        if (isTouchDevice) document.getElementById('mobile-controls').classList.remove('hidden');

        Game.baseDifficultyMult = 0.68;
        Game.difficultyMult = Game.baseDifficultyMult;
        Game.floor = data.floor || 1;
        Game.totalKills = data.totalKills || 0;
        Game.lives = data.lives || 3;
        Game.playTime = data.playTime || 0;
        Game.coins = data.coins || 0;
        Game.lastRelicCount = data.lastRelicCount || 0;
        Game.ultimateCharge = data.ultimateCharge || 0;
        Game.ultimateActive = false;
        Game.ultimateTimer = 0;
        Game._ultBonusAdded = 0;
        Game._ultMaxDur = 0;
        Game._killsSinceEssence = 0;
        Game.standStillTimer = 0;
        if (typeof UI !== 'undefined' && UI.resetScreenEffects) UI.resetScreenEffects();
        if (typeof UI !== 'undefined') UI._displayCoins = null;
        if (typeof DropBanner !== 'undefined' && DropBanner.clear) DropBanner.clear();
        Game.currentThemeIndex = data.currentThemeIndex !== undefined ? data.currentThemeIndex : 0;
        Game.nextThemeIndex = undefined;
        Game.isCorrupted = !!data.isCorrupted;
        Game.corruptedType = data.corruptedType || '';
        Game.corruptedReward = data.corruptedReward || '';
        Game.matchStats = Object.assign(
            { dmgDealt: 0, dmgTaken: 0, maxCombo: 0, maxHit: 0, parries: 0, critHits: 0, essencesUsed: { red: 0, blue: 0, green: 0 } },
            data.matchStats || {}
        );
        Game.pendingDrops = [];

        ShopSystem.reset();
        if (typeof PathSystem !== 'undefined') PathSystem.reset();
        if (data.player && data.player.pathId && typeof PathSystem !== 'undefined') {
            PathSystem.setSelectedById(data.player.pathId);
        }
        if (data.shop) {
            if (data.shop.nodes && typeof data.shop.nodes === 'object') {
                ShopSystem.loadState(data.shop);
            } else {
                Object.assign(ShopSystem.levels, data.shop.levels || {});
                Object.assign(ShopSystem.bonus, data.shop.bonus || {});
                ShopSystem.totalPurchases = data.shop.totalPurchases || 0;
                ShopSystem.recalculateCosts();
            }
        }

        clearScene();
        if (Game.player) {
            Game.player.destroy();
            Game.player = null;
        }
        Game.enemies = [];

        const isIntermission = (data.phase === 'FLOOR_TRANSITION' || data.phase === 'RELIC_SELECTION' || data.phase === 'PATH_SELECTION');
        // Pre-crea e ripristina livello/stats/reliquie PRIMA di setupFloor() così dmgCap dei nemici ed entryBarrier vedono i valori reali
        Game.player = new Player(0, 0);
        const p = Game.player;
        if (p && data.player) {
            p.level = data.player.level || 1;
            p.xp = data.player.xp || 0;
            p.xpNeeded = data.player.xpNeeded || 240;
            if (data.player.baseStats) {
                p.baseStats = { ...data.player.baseStats };
            }
            p.relics = [];
            if (Array.isArray(data.player.relicIds)) {
                data.player.relicIds.forEach(id => {
                    const found = RelicSystem.allRelics.find(r => r.id === id);
                    if (found) p.relics.push(found);
                });
            }
            p.recalculateModifiers();
        }

        if (isIntermission) {
            // Evita di generare una mappa live, nemici/boss, musica e timer durante Shop o scelta Reliquia
            if (Game.pursuerTimeout) { clearTimeout(Game.pursuerTimeout); Game.pursuerTimeout = null; }
            Game.isBossFloor = (Game.floor % 5 === 0);
            Game.floorKills = 0;
            Game.floorMaxKills = 1;
            Game.bossDefeatedTimer = 0;
            Game.bossCountdownDelay = 0;
            Game.floorEndTimer = 0;
            Game.floorEndTriggered = false;
            p.mesh.visible = false;
            if (p.shadowMesh) p.shadowMesh.visible = false;
        } else {
            Game.setupFloor();
        }

        if (p && data.player) {
            p.stats.hp = Math.min(p.stats.maxHp, Math.max(1, data.player.hp || p.stats.maxHp));
            p.tempHp = (data.player.tempHp !== undefined) ? Math.max(0, data.player.tempHp) : (p.tempHp || 0);
            if (p.glacialShieldMesh) {
                if (p.tempHp > 0 && p.glacialShieldMesh.material && p.glacialShieldMesh.material.color) {
                    const savedHex = data.player.shieldColorHex !== undefined && data.player.shieldColorHex !== null
                        ? data.player.shieldColorHex
                        : (data.player.isBloodShield ? 0xff1133 : null);
                    if (savedHex !== null) p.glacialShieldMesh.material.color.setHex(savedHex);
                }
                p.glacialShieldMesh.visible = p.tempHp > 0;
            }
            if (Array.isArray(data.player.essenceList)) {
                p.essenceList = data.player.essenceList.slice(0, 3);
                p.essence = data.player.essence || null;
                p.essenceTimer = data.player.essenceTimer || 0;
                p.overdrive = !!data.player.overdrive;
            }
            p.permafrostDashCount = data.player.permafrostDashCount || 0;
            p.rhythmShotCount = data.player.rhythmShotCount || 0;
            p.cyberShotCount = data.player.cyberShotCount || 0;
            p.phoenixUsedThisFloor = !!data.player.phoenixUsedThisFloor;
            p.crimsonKillCount = data.player.crimsonKillCount || 0;
            p.updateAppearance();
        }

        // Reset cache UI per forzare il ridisegno immediato di HP, Cuori, Livello e Monete
        if (UI && UI.cache) {
            Object.keys(UI.cache).forEach(k => UI.cache[k] = null);
            UI.update();
        }

        if (data.phase === 'FLOOR_TRANSITION') {
            AudioEngine.stopAllMusic();
            Game.state = 'FLOOR_TRANSITION';
            let grantedPendingRelic = false;
            if (data.pendingCorruptedRelic && p) {
                const choices = RelicSystem.getChoices(false);
                if (choices.length > 0) {
                    const dropRelic = choices[0];
                    dropRelic.apply(p);
                    p.relics.push(dropRelic);
                    if (p.syncRelicVisuals) p.syncRelicVisuals();
                    if (p.updateAppearance) p.updateAppearance();
                    if (typeof DropBanner !== 'undefined') DropBanner.showRelic(dropRelic);
                } else {
                    Game.coins += 30;
                    if (typeof Game !== 'undefined' && Game.spawnHudDust) Game.spawnHudDust('coin', Game.player ? Game.player.x : undefined, Game.player ? Game.player.y : undefined, 12);
                    if (UI && UI.els && UI.els.coins) UI.els.coins.innerText = Game.coins;
                }
                grantedPendingRelic = true;
            }
            window.prepareFloorScreen({
                nextIsCorrupted: !!data.nextIsCorrupted,
                nextCorruptedType: data.nextCorruptedType || '',
                nextCorruptedReward: data.nextCorruptedReward || ''
            });
            if (grantedPendingRelic) this.saveCurrentRun('FLOOR_TRANSITION');
            document.getElementById('floorScreen').classList.remove('hidden');
            ShopSystem.updateUI();
        } else if (data.phase === 'PATH_SELECTION' && typeof PathSystem !== 'undefined') {
            AudioEngine.stopAllMusic();
            Game.state = 'PATH_SELECTION';
            PathSystem.showChoices(data.pathChoices);
        } else if (data.phase === 'RELIC_SELECTION') {
            AudioEngine.stopAllMusic();
            Game.state = 'RELIC_SELECTION';
            RelicSystem.showChoices(data.relicChoices, !!data.hasReforged, !!data.hasRerolled);
        } else {
            if (!Game.isBossFloor && data.floorKills > 0) {
                Game.floorKills = Math.min(data.floorKills, Math.max(0, Game.floorMaxKills - 4));
            }
            Game.state = 'WARPING_IN';
            Game.warpTimer = 1.0;
            Game.camera.fov = 90;
            Game.camera.updateProjectionMatrix();
            if (p) {
                p.mesh.position.y = 800;
                p.mesh.scale.setScalar(0.01);
                p.invincibilityTimer = 1.5;
            }
        }
    },

    requestResetRun() {
        AudioEngine.playClick();
        const modal = document.getElementById('confirmResetModal');
        if (modal) modal.classList.remove('hidden');
    },

    confirmResetRun() {
        AudioEngine.playClick();
        this.clearSavedRun();
        ShopSystem.reset();
        if (typeof PathSystem !== 'undefined') PathSystem.reset();

        ['confirmResetModal', 'collectedRelicsModal', 'pauseModal'].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.classList.add('hidden');
        });

        if (Game.state === 'MENU') {
            this.updateMainMenuButton();
            return;
        }

        goToMainMenu(true);
    }
};

const TutorialSystem = {
    _storageKey: 'intoTheBox_tutorial_v1',
    enabled: true,
    firstRunDone: false,
    seen: {},
    activeStep: null,
    queue: [],
    _delayTimer: 0,
    _pendingNext: null,
    _autoTimer: 0,
    _autoDuration: 0,
    _completeTimer: 0,
    _moveAccum: 0,
    _moveTarget: 2.2,
    _lastMovePct: -1,
    _shootCount: 0,
    _shootTarget: 10,
    _dashCount: 0,
    _dashTarget: 3,
    _shieldCount: 0,
    _shieldTarget: 4,
    _essenceHitCount: 0,
    _essenceHitTarget: 6,
    _totemCount: 0,
    _totemTarget: 1,
    _obeliskProgress: 0,
    _lastObeliskPct: -1,
    _guidedStage: null,
    _pendingWaveSpawn: null,
    _waveSpawnTimer: 0,
    _waveAwaitTimer: 0,
    _waveNudged: false,
    _clearWaveNext: null,
    _clearWaveTotal: 0,
    _clearWaveRemaining: 0,
    _replenishTimer: 0,
    _lastDodgeTime: -10,
    _overdriveKind: 'overdrive',
    _pausedMission: null,
    _pendingResume: null,
    _arenaPaused: false,
    _slowMoTimer: 0,
    _slowMoDuration: 2.75,
    _highlightedBtnId: null,
    _els: null,
    _initialized: false,

    THEMES: {
        sky:     { accent: '#38bdf8', glow: 'rgba(56, 189, 248, 0.36)',  bg: 'rgba(12, 74, 110, 0.55)',  border: 'rgba(56, 189, 248, 0.72)' },
        rose:    { accent: '#fb7185', glow: 'rgba(251, 113, 133, 0.36)', bg: 'rgba(136, 19, 55, 0.55)',  border: 'rgba(251, 113, 133, 0.72)' },
        amber:   { accent: '#fbbf24', glow: 'rgba(251, 191, 36, 0.38)',  bg: 'rgba(120, 53, 15, 0.58)',  border: 'rgba(251, 191, 36, 0.76)' },
        cyan:    { accent: '#22d3ee', glow: 'rgba(34, 211, 238, 0.38)',  bg: 'rgba(22, 78, 99, 0.58)',   border: 'rgba(34, 211, 238, 0.76)' },
        emerald: { accent: '#34d399', glow: 'rgba(52, 211, 153, 0.38)',  bg: 'rgba(6, 78, 59, 0.58)',    border: 'rgba(52, 211, 153, 0.76)' },
        fuchsia: { accent: '#e879f9', glow: 'rgba(232, 121, 249, 0.40)', bg: 'rgba(112, 26, 117, 0.58)', border: 'rgba(232, 121, 249, 0.78)' },
        purple:  { accent: '#c084fc', glow: 'rgba(192, 132, 252, 0.40)', bg: 'rgba(88, 28, 135, 0.60)',  border: 'rgba(192, 132, 252, 0.78)' },
        red:     { accent: '#f87171', glow: 'rgba(248, 113, 113, 0.42)', bg: 'rgba(127, 29, 29, 0.62)',  border: 'rgba(248, 113, 113, 0.80)' }
    },

    _inputMode() {
        if (typeof isTouchDevice !== 'undefined' && isTouchDevice) return 'touch';
        if (typeof GamepadSystem !== 'undefined' && GamepadSystem.usingGamepad) return 'gamepad';
        return 'pc';
    },

    _key(label) {
        return `<kbd class="tut-key">${label}</kbd>`;
    },

    getStepDef(id) {
        const m = this._inputMode();
        const modeSuffix = m === 'touch' ? 'Touch' : (m === 'gamepad' ? 'Gamepad' : 'Pc');
        const stepTxt = (key, fallback = '') => getText(`tutorial.steps.${id}.${key}`, null, fallback);
        switch (id) {
            case 'move':
                return {
                    id, tag: stepTxt('tag', 'BASI • 1/8'), title: stepTxt('title', 'Movimento'), icon: 'fa-person-running', theme: 'sky',
                    interactive: true, targetLabel: getText('tutorial.progressMove', { pct: 0 }, 'Muoviti (0%)'),
                    html: stepTxt('html' + modeSuffix)
                };
            case 'shoot':
                return {
                    id, tag: stepTxt('tag', 'BASI • 2/8'), title: stepTxt('title', 'Attacco'), icon: 'fa-crosshairs', theme: 'rose',
                    interactive: true, targetLabel: getText('tutorial.progressShoot', { cur: 0, max: this._shootTarget }, `Colpisci (0/${this._shootTarget})`),
                    html: stepTxt('html' + modeSuffix)
                };
            case 'dash':
                return {
                    id, tag: stepTxt('tag', 'BASI • 3/8'), title: stepTxt('title', 'Scatto Rapido'), icon: 'fa-bolt', theme: 'amber',
                    interactive: true, highlightBtn: 'btn-dash', targetLabel: getText('tutorial.progressDash', { cur: 0, max: this._dashTarget }, `Schiva (0/${this._dashTarget})`),
                    html: stepTxt('html' + modeSuffix)
                };
            case 'shield':
                return {
                    id, tag: stepTxt('tag', 'BASI • 4/8'), title: stepTxt('title', 'Scudo Cinetico'), icon: 'fa-shield-halved', theme: 'cyan',
                    interactive: true, highlightBtn: 'btn-shield', targetLabel: getText('tutorial.progressShield', { cur: 0, max: this._shieldTarget }, `Assorbi (0/${this._shieldTarget})`),
                    html: stepTxt('html' + modeSuffix)
                };
            case 'essence':
                return {
                    id, tag: stepTxt('tag', 'BASI • 5/8'), title: stepTxt('title', 'Essenze Elementali'), icon: 'fa-wand-magic-sparkles', theme: 'fuchsia',
                    interactive: true, targetLabel: getText('tutorial.progressEssenceHit', { cur: 0, max: this._essenceHitTarget }, `Colpi infusi (0/${this._essenceHitTarget})`),
                    html: stepTxt('html')
                };
            case 'totem':
                return {
                    id, tag: stepTxt('tag', 'BASI • 6/8'), title: stepTxt('title', 'Evoca un Totem'), icon: 'fa-monument', theme: 'emerald',
                    interactive: true, highlightBtn: 'btn-totem', targetLabel: getText('tutorial.progressTotem', { cur: 0, max: this._totemTarget }, `Evoca su nemici (0/${this._totemTarget})`),
                    html: stepTxt('html' + modeSuffix)
                };
            case 'clear_wave':
                return {
                    id, tag: stepTxt('tag', 'CONTINUA COMBATTIMENTO'), title: stepTxt('title', 'Elimina i Nemici'), icon: 'fa-skull-crossbones', theme: 'rose',
                    interactive: true, repeatable: true, noSlowMo: true,
                    targetLabel: getText('tutorial.progressClearWave', { count: Math.max(1, this._clearWaveRemaining || 1) }, `Rimasti: ${Math.max(1, this._clearWaveRemaining || 1)}`),
                    html: stepTxt('html')
                };
            case 'obelisk':
                return {
                    id, tag: stepTxt('tag', 'BASI • 7/8'), title: stepTxt('title', 'Obelisco Arcano'), icon: 'fa-gopuram', theme: 'cyan',
                    interactive: true, targetLabel: getText('tutorial.progressObeliskFind', null, "Trova l'Obelisco"),
                    html: stepTxt('html')
                };
            case 'ultimate':
                return {
                    id, tag: stepTxt('tag', 'BASI • 8/8'), title: stepTxt('title', 'Ascensione Pronta!'), icon: 'fa-angles-up', theme: 'purple',
                    interactive: true, highlightBtn: 'btn-ult', targetLabel: getText('tutorial.progressUltimate', null, 'Attiva Ascensione'),
                    html: stepTxt('html' + modeSuffix)
                };
            case 'overdrive':
                return {
                    id, tag: stepTxt('tag', 'POTERE MASSIMO'),
                    title: this._overdriveKind === 'chroma' ? stepTxt('titleChroma', 'Totem Croma Pronto!') : stepTxt('titleOverdrive', 'Overdrive & Mega Totem!'),
                    icon: 'fa-fire-flame-curved', theme: 'amber',
                    duration: 8.5,
                    html: stepTxt('html')
                };
            case 'portal':
                return {
                    id, tag: stepTxt('tag', 'FINE PIANO'), title: stepTxt('title', 'Portale Aperto!'), icon: 'fa-hurricane', theme: 'purple',
                    duration: 5.5,
                    html: stepTxt('html')
                };
            case 'relics':
                return {
                    id, tag: stepTxt('tag', 'PROGRESSIONE'), title: stepTxt('title', 'Reliquie Leggendarie'), icon: 'fa-gem', theme: 'amber',
                    duration: 8.5, inOverlay: true,
                    html: stepTxt('html')
                };
            case 'shop':
                return {
                    id, tag: stepTxt('tag', 'PROGRESSIONE'), title: stepTxt('title', 'Albero Abilità'), icon: 'fa-diagram-project', theme: 'cyan',
                    duration: 8.5, inOverlay: true,
                    html: stepTxt('html')
                };
            case 'corrupted':
                return {
                    id, tag: stepTxt('tag', 'SFIDA SPECIALE'), title: stepTxt('title', 'Piano Corrotto!'), icon: 'fa-biohazard', theme: 'fuchsia',
                    duration: 7.2,
                    html: stepTxt('html')
                };
            case 'boss':
                return {
                    id, tag: stepTxt('tag', 'BOSS DEL PIANO'), title: stepTxt('title', 'Sfida il Boss!'), icon: 'fa-skull', theme: 'red',
                    duration: 7.5,
                    html: stepTxt('html')
                };
            case 'mega_elite':
                return {
                    id, tag: stepTxt('tag', 'NEMICO SPECIALE'), title: stepTxt('title', 'Mega-Elite!'), icon: 'fa-crown', theme: 'amber',
                    duration: 7.8,
                    html: stepTxt('html')
                };
            case 'floor_goal':
                return {
                    id, tag: stepTxt('tag', 'OBIETTIVO PIANO'), title: stepTxt('title', 'Completa il Piano'), icon: 'fa-bullseye', theme: 'purple',
                    duration: 7.5,
                    html: stepTxt('html')
                };
            case 'floor2_ready':
                return {
                    id, tag: stepTxt('tag', 'ADDESTRAMENTO COMPLETATO'), title: stepTxt('title', 'Metti Tutto in Pratica!'), icon: 'fa-trophy', theme: 'emerald',
                    duration: 7.5,
                    html: stepTxt('html')
                };
            default:
                return null;
        }
    },

    init() {
        if (this._initialized) {
            this.updateMenuButton();
            return;
        }
        this._initialized = true;
        this.load();
        this._bindEls();
        this.updateMenuButton();
    },

    _bindEls() {
        this._els = {
            wrap: document.getElementById('tutorial-toast-wrap'),
            card: document.getElementById('tutorial-card'),
            topBar: document.getElementById('tutorial-card-topbar'),
            iconWrap: document.getElementById('tutorial-card-icon-wrap'),
            icon: document.getElementById('tutorial-card-icon'),
            tag: document.getElementById('tutorial-card-tag'),
            title: document.getElementById('tutorial-card-title'),
            body: document.getElementById('tutorial-card-body'),
            statusPill: document.getElementById('tutorial-card-status'),
            timerFill: document.getElementById('tutorial-card-timer-fill'),
            closeBtn: document.getElementById('tutorial-card-close')
        };
    },

    load() {
        try {
            const raw = localStorage.getItem(this._storageKey);
            if (raw) {
                const d = JSON.parse(raw);
                if (typeof d.enabled === 'boolean') this.enabled = d.enabled;
                if (typeof d.firstRunDone === 'boolean') this.firstRunDone = d.firstRunDone;
                if (d.seen && typeof d.seen === 'object') this.seen = d.seen;
            }
        } catch (e) {}
    },

    save() {
        try {
            localStorage.setItem(this._storageKey, JSON.stringify({
                enabled: this.enabled,
                firstRunDone: this.firstRunDone,
                seen: this.seen
            }));
        } catch (e) {}
    },

    updateMenuButton() {
        const btn = document.getElementById('btn-menu-tutorial');
        const icon = document.getElementById('btn-menu-tutorial-icon');
        const lbl = document.getElementById('btn-menu-tutorial-label');
        if (!btn) return;
        btn.classList.toggle('tut-btn-on', this.enabled);
        btn.classList.toggle('tut-btn-off', !this.enabled);
        if (this.enabled) {
            btn.classList.remove('border-slate-600/70', 'text-slate-300', 'box-glow-purple');
            btn.classList.add('border-emerald-400/65', 'text-emerald-200', 'box-glow-green');
            if (icon) icon.className = 'fa-solid fa-graduation-cap text-emerald-300';
            if (lbl) lbl.innerText = getText('menu.tutorialOn', null, 'TUTORIAL: ON');
        } else {
            btn.classList.remove('border-emerald-400/65', 'text-emerald-200', 'box-glow-green');
            btn.classList.add('border-slate-500/60', 'text-slate-300');
            if (icon) icon.className = 'fa-solid fa-graduation-cap text-slate-400';
            if (lbl) lbl.innerText = getText('menu.tutorialOff', null, 'TUTORIAL: OFF');
        }
    },

    toggleFromMenu() {
        this.enabled = !this.enabled;
        if (this.enabled) {
            this.seen = {};
            this.firstRunDone = false;
            this._resetCounters();
            if (typeof AudioEngine !== 'undefined' && AudioEngine.playTutorialTick) AudioEngine.playTutorialTick();
            else if (typeof AudioEngine !== 'undefined' && AudioEngine.playCollect) AudioEngine.playCollect();
            else if (typeof AudioEngine !== 'undefined' && AudioEngine.playClick) AudioEngine.playClick();
        } else {
            this.hideCurrent();
            this.queue.length = 0;
            this._pendingNext = null;
            if (typeof AudioEngine !== 'undefined' && AudioEngine.playClick) AudioEngine.playClick();
        }
        this.save();
        this.updateMenuButton();
        const btn = document.getElementById('btn-menu-tutorial');
        if (btn && typeof UI !== 'undefined' && UI.triggerPulseClass) {
            UI.triggerPulseClass(btn, 'anim-hud-pop');
        }
    },

    _resetCounters() {
        this._moveAccum = 0;
        this._lastMovePct = -1;
        this._shootCount = 0;
        this._dashCount = 0;
        this._shieldCount = 0;
        this._essenceHitCount = 0;
        this._totemCount = 0;
        this._obeliskProgress = 0;
        this._lastObeliskPct = -1;
        this._guidedStage = null;
        this._pendingWaveSpawn = null;
        this._waveSpawnTimer = 0;
        this._waveAwaitTimer = 0;
        this._waveNudged = false;
        this._clearWaveNext = null;
        this._clearWaveTotal = 0;
        this._clearWaveRemaining = 0;
        this._replenishTimer = 0;
        this._lastDodgeTime = -10;
        this._overdriveKind = 'overdrive';
        this._pausedMission = null;
        this._pendingResume = null;
        this._arenaPaused = false;
        this._slowMoTimer = 0;
    },

    onExitToMenu() {
        this.hideCurrent(false);
        this.queue.length = 0;
        this._pendingNext = null;
        this._delayTimer = 0;
        this._resetCounters();
        this.updateMenuButton();
    },

    _isRealEnemy(e) {
        return !!(e && !e.dead && !e.isDying && e.type !== 'crystal' && e.type !== 'crate' && e.type !== 'urn');
    },

    _countCombatEnemies(tag = null) {
        if (typeof Game === 'undefined' || !Game.enemies) return 0;
        let c = 0;
        for (let i = 0; i < Game.enemies.length; i++) {
            const e = Game.enemies[i];
            if (this._isRealEnemy(e) && (!tag || e._tutWaveTag === tag)) c++;
        }
        return c;
    },

    /** Vero se siamo sul Piano 1 ad-hoc in modalità Tutorial ON. */
    isGuidedFloor1() {
        return !!(this.enabled && typeof Game !== 'undefined' && !Game.isBossFloor && Game.floor === 1);
    },

    /** Vero durante le fasi guidate 1..8 del Piano 1 (prima del completamento barra finale): controlla spawn ad-hoc e blocca fine piano anticipata. */
    isGuidedWavesActive() {
        return !!(this.isGuidedFloor1() && this._guidedStage && this._guidedStage !== 'floor_goal' && this._guidedStage !== 'free');
    },

    /** Blocca l'apertura del portale durante le fasi guidate 1..8 del Piano 1. */
    isFloorEndBlocked() {
        return this.isGuidedWavesActive();
    },

    /** Vero se il box di indicatore direzionale verso l'Obelisco deve essere disegnato sull'HUD. */
    shouldPointToObelisk() {
        return !!(this.enabled && this.activeStep && this.activeStep.id === 'obelisk' && this._completeTimer <= 0 && this._obeliskProgress <= 0.01);
    },

    /** Vero se durante 'clear_wave' ci sono nemici rimasti (usato per la freccia bordo schermo se sono fuori visuale). */
    shouldPointToClearTarget() {
        return !!(this.enabled && this.isGuidedFloor1() && this._guidedStage === 'clear_wave' && this.activeStep && this.activeStep.id === 'clear_wave' && this._completeTimer <= 0);
    },

    /** Rallentatore globale (-50% per tutto: giocatore, nemici, proiettili e hazard) alla comparsa di un box tutorial in arena. */
    getGlobalTimeScale() {
        if (!this.enabled || this._slowMoTimer <= 0) return 1.0;
        const easeOutWindow = 0.60;
        if (this._slowMoTimer >= easeOutWindow) return 0.50;
        return Math.max(0.50, Math.min(1.0, 1.0 - (this._slowMoTimer / easeOutWindow) * 0.50));
    },

    /** Scala temporale aggiuntiva solo nemici/proiettili: ritmo leggermente più leggibile sul Piano 1 guidato. */
    getEnemyTimeScale() {
        if (!this.enabled) return 1.0;
        if (this._slowMoTimer <= 0 && this.isGuidedFloor1() && typeof Game !== 'undefined' && Game.state === 'PLAYING') {
            return (this._guidedStage === 'move') ? 0.50 : 0.86;
        }
        return 1.0;
    },

    /** Riduce il cooldown del 40% durante la specifica missione tutorial attiva (dash / shield / totem). */
    getAbilityCooldownMult(abilityId) {
        if (!this.enabled || !abilityId || this._completeTimer > 0) return 1.0;
        if (this.activeStep && this.activeStep.id === abilityId) return 0.60;
        return 1.0;
    },

    /** Vero durante la fase iniziale del Piano 1 con Tutorial ON (zero nemici casuali iniziali). */
    isFloor1SafeIntro() {
        return !!(this.isGuidedFloor1() && !this.seen.floor_goal);
    },

    _startGuidedWave(waveTag, delaySec = 0.55) {
        this._pendingWaveSpawn = waveTag;
        this._waveSpawnTimer = Math.max(0.05, delaySec);
        this._waveNudged = false;
    },

    _enterClearWaveOrNext(afterStageId) {
        const alive = this._countCombatEnemies();
        if (alive > 0) {
            this._guidedStage = 'clear_wave';
            this._clearWaveNext = afterStageId;
            this._clearWaveTotal = alive;
            this._clearWaveRemaining = alive;
            this._scheduleNext('clear_wave', 0.25);
            return true;
        }
        return this._startNextGuidedStageAfterClear(afterStageId);
    },

    _startNextGuidedStageAfterClear(afterStageId) {
        this._clearWaveNext = null;
        this._clearWaveTotal = 0;
        this._clearWaveRemaining = 0;
        if (!this.isGuidedFloor1()) return false;

        if (afterStageId === 'after_shoot') {
            if (!this.seen.dash) {
                this._guidedStage = 'await_goblins';
                this._startGuidedWave('goblins', 0.45);
                return true;
            }
            afterStageId = 'after_dash';
        }
        if (afterStageId === 'after_dash') {
            if (!this.seen.shield) {
                this._guidedStage = 'await_archers';
                this._startGuidedWave('archers', 0.45);
                return true;
            }
            afterStageId = 'after_shield';
        }
        if (afterStageId === 'after_shield') {
            if (!this.seen.essence) {
                this._guidedStage = 'essence';
                this._startGuidedWave('essence_targets', 0.35);
                this._scheduleNext('essence', 0.55);
                return true;
            }
            if (!this.seen.totem) return this._advanceGuidedFloor1('essence');
            afterStageId = 'after_totem';
        }
        if (afterStageId === 'after_totem') {
            if (!this.seen.obelisk) {
                const hasActiveObelisk = (typeof Game !== 'undefined' && Game.auras && Game.auras.some(a => a && a.active && !a.captured));
                if (hasActiveObelisk) {
                    this._guidedStage = 'obelisk';
                    this._obeliskProgress = 0;
                    this._lastObeliskPct = -1;
                    this._scheduleNext('obelisk', 0.55);
                    return true;
                } else {
                    // Fallback di sicurezza se tutti gli obelischi erano già prosciugati
                    this.seen.obelisk = true;
                    this.save();
                }
            }
            return this._advanceGuidedFloor1('obelisk');
        }
        return false;
    },

    _advanceGuidedFloor1(completedId) {
        if (!this.isGuidedFloor1()) return false;
        if (completedId === 'clear_wave') {
            const nextAfter = this._clearWaveNext;
            this._clearWaveNext = null;
            if (nextAfter) return this._startNextGuidedStageAfterClear(nextAfter);
            return false;
        }
        if (completedId === 'move') {
            if (!this.seen.shoot) {
                this._guidedStage = 'await_orcs';
                this._startGuidedWave('orcs', 0.35);
                return true;
            }
        }
        if (completedId === 'shoot') {
            return this._enterClearWaveOrNext('after_shoot');
        }
        if (completedId === 'dash') {
            return this._enterClearWaveOrNext('after_dash');
        }
        if (completedId === 'shield') {
            return this._enterClearWaveOrNext('after_shield');
        }
        if (completedId === 'essence') {
            if (!this.seen.totem) {
                // Mantiene vivi eventuali nemici superstiti di 'essence' e li rinforza fuori visuale fino a formare un gruppo di 4 nemici
                if (typeof Game !== 'undefined' && Game.player) {
                    if (!Game.player.essenceList || Game.player.essenceList.length === 0) {
                        if (typeof Game.spawnTutorialEssences === 'function') Game.spawnTutorialEssences(2);
                    }
                }
                const aliveNow = this._countCombatEnemies();
                const needed = Math.max(0, 4 - aliveNow);
                if (aliveNow === 0) {
                    this._guidedStage = 'await_totem';
                    this._startGuidedWave('totem_group', 0.35);
                    return true;
                }
                if (needed > 0 && typeof Game !== 'undefined' && typeof Game.spawnTutorialWave === 'function') {
                    Game.spawnTutorialWave('totem_group', needed);
                }
                this._guidedStage = 'totem';
                this._scheduleNext('totem', 0.55);
                return true;
            }
        }
        if (completedId === 'totem') {
            return this._enterClearWaveOrNext('after_totem');
        }
        if (completedId === 'obelisk') {
            if (!this.seen.ultimate) {
                this._guidedStage = 'ultimate';
                this._startGuidedWave('ult_targets', 0.35);
                if (typeof Game !== 'undefined' && typeof Game.fillTutorialUltimate === 'function') {
                    Game.fillTutorialUltimate();
                }
                this._scheduleNext('ultimate', 0.55);
                return true;
            }
            completedId = 'ultimate';
        }
        if (completedId === 'ultimate') {
            this._guidedStage = 'floor_goal';
            if (typeof Game !== 'undefined' && typeof Game.startTutorialFinalClear === 'function') {
                Game.startTutorialFinalClear();
            }
            if (!this.seen.floor_goal) {
                this._scheduleNext('floor_goal', 0.65);
            }
            return true;
        }
        return false;
    },

    _tickGuidedFloor1(dt) {
        if (!this.isGuidedFloor1() || this._arenaPaused) return;
        if (typeof Game === 'undefined' || Game.state !== 'PLAYING' || !Game.player || Game.player.dead) return;

        // 1. Spawn programmato dell'ondata successiva (rigorosamente fuori dalla visuale)
        if (this._pendingWaveSpawn && this._completeTimer <= 0) {
            this._waveSpawnTimer -= dt;
            if (this._waveSpawnTimer <= 0) {
                const tag = this._pendingWaveSpawn;
                this._pendingWaveSpawn = null;
                if (typeof Game.spawnTutorialWave === 'function') {
                    Game.spawnTutorialWave(tag);
                }
                if (tag === 'essence_targets' && typeof Game.spawnTutorialEssences === 'function') {
                    Game.spawnTutorialEssences(2);
                }
                if (this._guidedStage === 'await_orcs' || this._guidedStage === 'await_goblins' || this._guidedStage === 'await_archers' || this._guidedStage === 'await_totem') {
                    this._waveAwaitTimer = 5.5;
                    this._waveNudged = false;
                }
            }
        }

        // 2. Fallback di sicurezza se un'ondata off-screen impiega troppo tempo a entrare in visuale
        if (this._waveAwaitTimer > 0 && !this._pendingWaveSpawn) {
            this._waveAwaitTimer -= dt;
            if (!this._waveNudged && this._waveAwaitTimer <= 2.8) {
                this._waveNudged = true;
                const awaitTag = this._guidedStage === 'await_orcs' ? 'orcs'
                    : (this._guidedStage === 'await_goblins' ? 'goblins'
                    : (this._guidedStage === 'await_archers' ? 'archers'
                    : (this._guidedStage === 'await_totem' ? 'totem_group' : null)));
                if (awaitTag && typeof Game.nudgeTutorialWaveTowardPlayer === 'function') {
                    Game.nudgeTutorialWaveTowardPlayer(awaitTag);
                }
            }
            if (this._waveAwaitTimer <= 0) {
                if (this._guidedStage === 'await_orcs') this.onEvent('wave_visible', 'orcs');
                else if (this._guidedStage === 'await_goblins') this.onEvent('wave_visible', 'goblins');
                else if (this._guidedStage === 'await_archers') this.onEvent('wave_visible', 'archers');
                else if (this._guidedStage === 'await_totem') this.onEvent('wave_visible', 'totem_group');
            }
        }

        // 2b. Avanzamento automatico di 'clear_wave' (anche se l'ultimo nemico muore durante la celebrazione o per un DoT/Totem)
        if (this._guidedStage === 'clear_wave' && this._completeTimer <= 0) {
            const alive = this._countCombatEnemies();
            if (alive === 0) {
                if (this.activeStep && this.activeStep.id === 'clear_wave') {
                    this.completeActive(true);
                } else if (this._pendingNext === 'clear_wave') {
                    this._pendingNext = null;
                    const nextAfter = this._clearWaveNext;
                    this._clearWaveNext = null;
                    if (nextAfter) this._startNextGuidedStageAfterClear(nextAfter);
                }
            } else if (this.activeStep && this.activeStep.id === 'clear_wave' && alive !== this._clearWaveRemaining) {
                const dropped = alive < this._clearWaveRemaining;
                this._clearWaveRemaining = alive;
                this._renderStep(this.activeStep, false);
                this._pulseStatusPill();
                if (dropped && typeof AudioEngine !== 'undefined' && AudioEngine.playTutorialTick) AudioEngine.playTutorialTick();
            }
        }

        // 3. Controllo anti-softlock (rifornisce nemici fuori visuale / essenze se finiscono prima del completamento della task)
        this._replenishTimer += dt;
        if (this._replenishTimer >= 0.65) {
            this._replenishTimer = 0;
            const hasGroundEssenceNear = () => {
                if (!Game.essences) return false;
                for (let i = 0; i < Game.essences.length; i++) {
                    const es = Game.essences[i];
                    if (es && es.active && MathUtils.distanceSq(es, Game.player) < 420 * 420) return true;
                }
                return false;
            };

            if (this._guidedStage === 'shoot' && !this._pendingWaveSpawn && this._countCombatEnemies('orcs') < 2) {
                if (typeof Game.spawnTutorialWave === 'function') Game.spawnTutorialWave('orcs', 2 - this._countCombatEnemies('orcs'));
            } else if (this._guidedStage === 'dash' && !this._pendingWaveSpawn && this._countCombatEnemies('goblins') < 2) {
                if (typeof Game.spawnTutorialWave === 'function') Game.spawnTutorialWave('goblins', 2 - this._countCombatEnemies('goblins'));
            } else if (this._guidedStage === 'shield' && !this._pendingWaveSpawn && this._countCombatEnemies('archers') < 2) {
                if (typeof Game.spawnTutorialWave === 'function') Game.spawnTutorialWave('archers', 2 - this._countCombatEnemies('archers'));
            } else if (this._guidedStage === 'essence' && !this._pendingWaveSpawn) {
                if (this._countCombatEnemies() < 2 && typeof Game.spawnTutorialWave === 'function') {
                    Game.spawnTutorialWave('essence_targets', 2 - this._countCombatEnemies());
                }
                if (!Game.player.essence && (!Game.player.essenceList || Game.player.essenceList.length === 0) && !hasGroundEssenceNear()) {
                    if (typeof Game.spawnTutorialEssences === 'function') Game.spawnTutorialEssences(1);
                }
            } else if (this._guidedStage === 'totem' && !this._pendingWaveSpawn) {
                if (this._countCombatEnemies() < 2 && typeof Game.spawnTutorialWave === 'function') {
                    Game.spawnTutorialWave('totem_group', 3 - this._countCombatEnemies());
                }
                if ((!Game.player.essenceList || Game.player.essenceList.length === 0) && !hasGroundEssenceNear()) {
                    if (typeof Game.spawnTutorialEssences === 'function') Game.spawnTutorialEssences(1);
                }
            } else if (this._guidedStage === 'obelisk' && this.activeStep && this.activeStep.id === 'obelisk' && this._completeTimer <= 0) {
                const hasActiveObelisk = (Game.auras && Game.auras.some(a => a && a.active && !a.captured));
                if (!hasActiveObelisk) {
                    this.completeActive(true);
                }
            } else if (this._guidedStage === 'ultimate' && this.activeStep && this.activeStep.id === 'ultimate' && this._completeTimer <= 0) {
                if (!Game.ultimateActive && (Game.ultimateCharge || 0) < 100 && typeof Game.fillTutorialUltimate === 'function') {
                    Game.fillTutorialUltimate();
                }
            }
        }
    },

    _isFloorTransitionStep(id) {
        return id === 'portal' || id === 'relics' || id === 'shop';
    },

    _pauseArenaMission() {
        this._arenaPaused = true;
        if (this.activeStep && !this._isFloorTransitionStep(this.activeStep.id)) {
            if (this._completeTimer > 0) {
                // La missione era già completata (solo celebrazione): nascondi senza sovrascrivere
                this.hideCurrent(false);
            } else {
                if (!this._pausedMission) {
                    this._pausedMission = {
                        id: this.activeStep.id,
                        autoTimer: this._autoTimer,
                        autoDuration: this._autoDuration
                    };
                }
                this.hideCurrent(false);
            }
        }
    },

    _resumeArenaMission(delaySec = 0.40) {
        this._arenaPaused = false;
        if (this._pausedMission) {
            const pm = this._pausedMission;
            if (this.seen[pm.id]) {
                this._pausedMission = null;
            } else {
                if (pm.id === 'obelisk') {
                    this._obeliskProgress = 0;
                    this._lastObeliskPct = -1;
                }
                if (this.activeStep) {
                    // Se c'è già un banner intro (es. Boss / Piano Corrotto), resta in attesa e riprenderà subito dopo
                    return;
                }
                this._pausedMission = null;
                this._pendingResume = pm;
                this._delayTimer = Math.max(0.12, delaySec || 0.40);
                return;
            }
        }
        if (!this.activeStep) {
            if (this._pendingNext) {
                this._delayTimer = Math.max(this._delayTimer, delaySec || 0.35);
            } else if (this.queue.length > 0) {
                const nextId = this.queue.shift();
                if (!this.seen[nextId]) this._scheduleNext(nextId, delaySec || 0.35);
            }
        }
    },

    onNewRun() {
        this.hideCurrent();
        this.queue.length = 0;
        this._pendingNext = null;
        this._delayTimer = 0;
        this._resetCounters();
        if (this.enabled) {
            // Se Tutorial è ON dal menu principale, ogni nuova partita riparte sempre pulita dal Piano 1
            this.seen = {};
            this.firstRunDone = false;
            this.save();
            this._runActive = true;
        } else {
            this._runActive = false;
        }
    },

    onFirstGameFinished() {
        this.hideCurrent();
        this.queue.length = 0;
        this._pendingNext = null;
        this._resetCounters();
        if (this.enabled) {
            this.firstRunDone = true;
            this.enabled = false;
            this.save();
            this.updateMenuButton();
        }
    },

    _clearBtnHighlight() {
        if (this._highlightedBtnId) {
            const prev = document.getElementById(this._highlightedBtnId);
            if (prev) prev.classList.remove('tut-btn-beacon');
            this._highlightedBtnId = null;
        }
    },

    _setBtnHighlight(btnId) {
        this._clearBtnHighlight();
        if (!btnId) return;
        const el = document.getElementById(btnId);
        if (el) {
            el.classList.add('tut-btn-beacon');
            this._highlightedBtnId = btnId;
        }
    },

    request(stepId, immediate = false) {
        if (!this.enabled || !stepId || this.seen[stepId]) return;
        if (this.activeStep && this.activeStep.id === stepId) return;
        if (this._pausedMission && this._pausedMission.id === stepId) return;
        if (this._pendingResume && this._pendingResume.id === stepId) return;
        if (this.queue.indexOf(stepId) !== -1) return;

        // Durante il passaggio livello / schermate overlay, accoda le missioni di arena senza mostrarle
        if (this._arenaPaused && !this._isFloorTransitionStep(stepId)) {
            this.queue.push(stepId);
            return;
        }

        if (immediate || (!this.activeStep && !this._pendingNext && !this._pendingResume)) {
            if (immediate && this.activeStep) {
                if (!this._isFloorTransitionStep(this.activeStep.id) && this._isFloorTransitionStep(stepId)) {
                    this._pauseArenaMission();
                } else {
                    this.hideCurrent(false);
                }
            }
            this._showStep(stepId);
        } else {
            this.queue.push(stepId);
        }
    },

    _showStep(stepId, restoredAutoTimer = null) {
        if (!this.enabled) return;
        const def = this.getStepDef(stepId);
        if (!def) return;
        if (!def.repeatable && this.seen[stepId]) return;
        if (stepId === 'clear_wave') {
            const aliveNow = this._countCombatEnemies();
            if (aliveNow <= 0) {
                const nextAfter = this._clearWaveNext;
                this._clearWaveNext = null;
                if (nextAfter) this._startNextGuidedStageAfterClear(nextAfter);
                return;
            }
            this._clearWaveRemaining = aliveNow;
            this._clearWaveTotal = Math.max(this._clearWaveTotal || aliveNow, aliveNow);
        }
        if (!this._els || !this._els.wrap) this._bindEls();
        const e = this._els;
        if (!e || !e.wrap || !e.card) return;

        this.activeStep = def;
        this._completeTimer = 0;
        this._autoDuration = def.interactive ? 0 : (def.duration || 7.0);
        if (!def.interactive && restoredAutoTimer !== null && restoredAutoTimer > 0.25) {
            this._autoTimer = Math.min(this._autoDuration, restoredAutoTimer);
        } else {
            this._autoTimer = this._autoDuration;
        }

        this._renderStep(def, false);
        this._setBtnHighlight(def.highlightBtn || null);

        e.wrap.classList.toggle('tut-overlay-mode', !!def.inOverlay);
        e.wrap.classList.toggle('tut-shop-mode', stepId === 'shop');
        e.wrap.classList.toggle('tut-relic-mode', stepId === 'relics');
        document.body.classList.toggle('tut-shop-active', stepId === 'shop');
        document.body.classList.toggle('tut-relic-active', stepId === 'relics');
        e.wrap.classList.remove('hidden');
        e.card.classList.remove('tut-exit', 'tut-complete', 'tut-slowmo-pulse');
        e.card.classList.add('tut-enter');

        // Rallentatore globale breve (-50% per tutto) ogni volta che compare un box tutorial in arena (saltato per 'clear_wave')
        const shouldSlowMo = !def.inOverlay && !def.noSlowMo
            && (typeof Game !== 'undefined' && Game.state === 'PLAYING');
        if (shouldSlowMo) {
            this._slowMoTimer = this._slowMoDuration;
            e.card.classList.add('tut-slowmo-pulse');
        } else {
            this._slowMoTimer = 0;
        }
        if (typeof AudioEngine !== 'undefined' && AudioEngine.playHover) {
            AudioEngine.playHover();
        }
    },

    _getInteractiveProgress(def) {
        if (!def || !def.interactive) return null;
        if (def.id === 'move') {
            const frac = Math.max(0, Math.min(1, this._moveAccum / this._moveTarget));
            const pct = Math.min(100, Math.floor(frac * 100));
            return { frac, label: getText('tutorial.progressMove', { pct }, `Muoviti (${pct}%)`) };
        }
        if (def.id === 'shoot') {
            const cur = Math.min(this._shootTarget, this._shootCount);
            return { frac: cur / this._shootTarget, label: getText('tutorial.progressShoot', { cur, max: this._shootTarget }, `Colpisci (${cur}/${this._shootTarget})`) };
        }
        if (def.id === 'dash') {
            const cur = Math.min(this._dashTarget, this._dashCount);
            return { frac: cur / this._dashTarget, label: getText('tutorial.progressDash', { cur, max: this._dashTarget }, `Schiva (${cur}/${this._dashTarget})`) };
        }
        if (def.id === 'shield') {
            const cur = Math.min(this._shieldTarget, this._shieldCount);
            return { frac: cur / this._shieldTarget, label: getText('tutorial.progressShield', { cur, max: this._shieldTarget }, `Assorbi (${cur}/${this._shieldTarget})`) };
        }
        if (def.id === 'essence') {
            const hasEss = (typeof Game !== 'undefined' && Game.player && !!Game.player.essence);
            if (!hasEss && this._essenceHitCount === 0) {
                return { frac: 0, label: getText('tutorial.progressEssenceCollect', null, "Raccogli un'Essenza") };
            }
            const cur = Math.min(this._essenceHitTarget, this._essenceHitCount);
            return { frac: cur / this._essenceHitTarget, label: getText('tutorial.progressEssenceHit', { cur, max: this._essenceHitTarget }, `Colpi infusi (${cur}/${this._essenceHitTarget})`) };
        }
        if (def.id === 'totem') {
            const cur = Math.min(this._totemTarget, this._totemCount);
            return { frac: cur / this._totemTarget, label: getText('tutorial.progressTotem', { cur, max: this._totemTarget }, `Evoca su nemici (${cur}/${this._totemTarget})`) };
        }
        if (def.id === 'clear_wave') {
            const total = Math.max(1, this._clearWaveTotal || 1);
            const rem = Math.max(0, this._clearWaveRemaining);
            const frac = Math.max(0, Math.min(1, (total - rem) / total));
            const lbl = rem === 1
                ? getText('tutorial.progressClearWaveOne', null, '1 nemico rimasto')
                : getText('tutorial.progressClearWaveMany', { count: rem }, `${rem} nemici rimasti`);
            return { frac, label: lbl };
        }
        if (def.id === 'obelisk') {
            const frac = Math.max(0, Math.min(1, this._obeliskProgress));
            if (frac <= 0.001) return { frac: 0, label: getText('tutorial.progressObeliskFind', null, "Trova l'Obelisco") };
            const pct = Math.min(100, Math.floor(frac * 100));
            return { frac, label: getText('tutorial.progressObeliskDrain', { pct }, `Prosciuga (${pct}%)`) };
        }
        return { frac: 0, label: def.targetLabel || '' };
    },

    _pulseStatusPill() {
        if (this._els && this._els.statusPill && typeof UI !== 'undefined' && UI.triggerPulseClass) {
            UI.triggerPulseClass(this._els.statusPill, 'anim-hud-pop');
        }
    },

    _renderStep(def, completed = false) {
        const e = this._els;
        if (!e || !e.card) return;
        const prog = (!completed && def.interactive) ? this._getInteractiveProgress(def) : null;
        const sameStatic = (this._renderedStepId === def.id && this._renderedCompleted === completed && this._renderedHtml === def.html && !completed && def.interactive);
        if (sameStatic) {
            if (e.statusPill) {
                const lbl = (prog && prog.label) ? prog.label : (def.targetLabel || '');
                if (this._renderedStatusLbl !== lbl) {
                    this._renderedStatusLbl = lbl;
                    if (lbl) {
                        const txtSpan = e.statusPill.lastElementChild;
                        if (txtSpan && txtSpan.tagName === 'SPAN' && e.statusPill.childElementCount === 2) {
                            txtSpan.innerText = lbl;
                        } else {
                            e.statusPill.innerHTML = `<span class="tut-dot-pulse"></span><span>${lbl}</span>`;
                        }
                        e.statusPill.className = 'tut-status-pill';
                    } else {
                        e.statusPill.className = 'tut-status-pill hidden';
                    }
                }
            }
            if (e.timerFill) {
                const frac = prog ? prog.frac : 0;
                e.timerFill.parentElement.classList.toggle('opacity-0', frac <= 0.001);
                e.timerFill.style.transform = `scaleX(${frac})`;
            }
            return;
        }
        this._renderedStepId = def.id;
        this._renderedCompleted = completed;
        this._renderedHtml = def.html;
        this._renderedStatusLbl = null;

        const pal = completed
            ? { accent: '#34d399', glow: 'rgba(52, 211, 153, 0.55)', bg: 'rgba(6, 95, 70, 0.72)', border: 'rgba(110, 231, 183, 0.95)' }
            : (this.THEMES[def.theme] || this.THEMES.cyan);

        e.card.style.setProperty('--tut-accent', pal.accent);
        e.card.style.setProperty('--tut-glow', pal.glow);
        e.card.style.setProperty('--tut-bg', pal.bg);
        e.card.style.setProperty('--tut-border', pal.border);
        if (e.topBar) e.topBar.style.background = `linear-gradient(90deg, transparent 0%, ${pal.accent} 50%, transparent 100%)`;
        if (e.iconWrap) {
            e.iconWrap.style.borderColor = pal.border;
            e.iconWrap.style.color = pal.accent;
            e.iconWrap.style.boxShadow = `0 0 14px ${pal.glow}`;
        }
        if (e.icon) {
            e.icon.className = completed ? 'fa-solid fa-check text-base sm:text-lg' : `fa-solid ${def.icon} text-base sm:text-lg`;
        }
        if (e.tag) {
            e.tag.innerText = completed ? getText('tutorial.completedTag', null, 'COMPLETATO!') : def.tag;
            e.tag.style.color = pal.accent;
        }
        if (e.title) e.title.innerText = def.title;
        if (e.body) e.body.innerHTML = def.html;

        if (e.statusPill) {
            if (completed) {
                e.statusPill.innerHTML = `<i class="fa-solid fa-sparkles"></i> ${getText('tutorial.perfectLabel', null, 'Perfetto!')}`;
                e.statusPill.className = 'tut-status-pill tut-status-done';
            } else if (def.interactive && (prog && prog.label || def.targetLabel)) {
                const lbl = (prog && prog.label) ? prog.label : def.targetLabel;
                this._renderedStatusLbl = lbl;
                e.statusPill.innerHTML = `<span class="tut-dot-pulse"></span><span>${lbl}</span>`;
                e.statusPill.className = 'tut-status-pill';
            } else {
                e.statusPill.className = 'tut-status-pill hidden';
            }
        }
        if (e.timerFill) {
            if (completed) {
                e.timerFill.parentElement.classList.remove('opacity-0');
                e.timerFill.style.transform = 'scaleX(1)';
            } else if (def.interactive) {
                const frac = prog ? prog.frac : 0;
                e.timerFill.parentElement.classList.toggle('opacity-0', frac <= 0.001);
                e.timerFill.style.transform = `scaleX(${frac})`;
            } else {
                e.timerFill.parentElement.classList.remove('opacity-0');
                const frac = this._autoDuration > 0 ? Math.max(0, Math.min(1, this._autoTimer / this._autoDuration)) : 0;
                e.timerFill.style.transform = `scaleX(${frac})`;
            }
        }
    },

    refreshLabels() {
        if (!this.activeStep || this._completeTimer > 0) return;
        const fresh = this.getStepDef(this.activeStep.id);
        if (fresh) {
            this.activeStep = fresh;
            this._renderStep(fresh, false);
        }
    },

    completeActive(celebrate = true) {
        if (!this.activeStep || this._completeTimer > 0) return;
        const doneStep = this.activeStep;
        const doneId = doneStep.id;
        if (!doneStep.repeatable) {
            this.seen[doneId] = true;
            this.save();
        }
        this._clearBtnHighlight();
        this._slowMoTimer = 0;
        if (this._els && this._els.card) this._els.card.classList.remove('tut-slowmo-pulse');

        // Sequenza guidata Piano 1 ad-hoc (oppure fallback standard dal Piano 2+)
        if (!this._advanceGuidedFloor1(doneId)) {
            if (doneId === 'move' && !this.seen.shoot) this._scheduleNext('shoot', 0.45);
            else if (doneId === 'shoot' && !this.seen.dash) this._scheduleNext('dash', 0.65);
            else if (doneId === 'dash' && !this.seen.shield) this._scheduleNext('shield', 1.25);
            else if (doneId === 'essence' && !this.seen.totem && typeof Game !== 'undefined' && Game.player && Game.player.essenceList && Game.player.essenceList.length > 0) {
                this._scheduleNext('totem', 0.55);
            }
        }

        if (celebrate && this._els && this._els.card) {
            this._renderStep(this.activeStep, true);
            this._els.card.classList.remove('tut-enter');
            this._els.card.classList.add('tut-complete');
            this._completeTimer = (doneId === 'clear_wave') ? 0.62 : 0.95;
            if (typeof AudioEngine !== 'undefined' && AudioEngine.playTutorialComplete) {
                AudioEngine.playTutorialComplete();
            } else if (typeof AudioEngine !== 'undefined' && AudioEngine.playCollect) {
                AudioEngine.playCollect();
            }
        } else {
            this.hideCurrent(true);
        }
    },

    dismissActive() {
        if (!this.activeStep) return;
        if (this._completeTimer > 0) {
            this._completeTimer = 0;
            this.hideCurrent(true);
            return;
        }
        const step = this.activeStep;
        const id = step.id;
        const wasTransition = this._isFloorTransitionStep(id);
        if (!step.repeatable) {
            this.seen[id] = true;
            this.save();
        }
        this._slowMoTimer = 0;
        if (!this._advanceGuidedFloor1(id)) {
            if (id === 'move' && !this.seen.shoot) this._scheduleNext('shoot', 0.4);
            else if (id === 'shoot' && !this.seen.dash) this._scheduleNext('dash', 0.4);
            else if (id === 'dash' && !this.seen.shield) this._scheduleNext('shield', 0.6);
            else if (id === 'essence' && !this.seen.totem && typeof Game !== 'undefined' && Game.player && Game.player.essenceList && Game.player.essenceList.length > 0) {
                this._scheduleNext('totem', 0.45);
            }
        }
        this.hideCurrent(!wasTransition);
        if (typeof AudioEngine !== 'undefined' && AudioEngine.playClick) AudioEngine.playClick();
    },

    _scheduleNext(stepId, delaySec) {
        if (!this.enabled) return;
        if (stepId !== 'clear_wave' && this.seen[stepId]) return;
        this._pendingNext = stepId;
        this._delayTimer = Math.max(0.1, delaySec || 0.5);
    },

    hideTransient(ids) {
        if (this.activeStep && ids.indexOf(this.activeStep.id) !== -1) {
            this.seen[this.activeStep.id] = true;
            this.save();
            this.hideCurrent(false);
        }
        this.queue = this.queue.filter(q => ids.indexOf(q) === -1);
    },

    hideCurrent(advanceQueue = false) {
        this._clearBtnHighlight();
        this.activeStep = null;
        this._completeTimer = 0;
        this._autoTimer = 0;
        this._slowMoTimer = 0;
        document.body.classList.remove('tut-shop-active', 'tut-relic-active');
        if (this._els && this._els.wrap && this._els.card) {
            this._els.card.classList.remove('tut-enter', 'tut-complete', 'tut-slowmo-pulse');
            this._els.wrap.classList.remove('tut-overlay-mode', 'tut-shop-mode', 'tut-relic-mode');
            this._els.wrap.classList.add('hidden');
        }
        if (advanceQueue && this.enabled && !this._arenaPaused) {
            if (this._pausedMission && !this.seen[this._pausedMission.id]) {
                const pm = this._pausedMission;
                this._pausedMission = null;
                if (pm.id === 'obelisk') {
                    this._obeliskProgress = 0;
                    this._lastObeliskPct = -1;
                }
                this._pendingResume = pm;
                this._delayTimer = 0.35;
            } else if (this._pendingResume || this._pendingNext) {
                // Gestito da update() con _delayTimer
            } else if (this.queue.length > 0) {
                const nextId = this.queue.shift();
                this._scheduleNext(nextId, 0.35);
            }
        }
    },

    trackMove(dt) {
        if (!this.enabled || this._arenaPaused || !this.activeStep || this.activeStep.id !== 'move' || this._completeTimer > 0) return;
        this._moveAccum += dt;
        const frac = Math.max(0, Math.min(1, this._moveAccum / this._moveTarget));
        if (this._els && this._els.timerFill) {
            this._els.timerFill.parentElement.classList.remove('opacity-0');
            this._els.timerFill.style.transform = `scaleX(${frac})`;
        }
        const pctStep = Math.floor((frac * 100) / 5) * 5;
        if (pctStep !== this._lastMovePct && this._els && this._els.statusPill) {
            this._lastMovePct = pctStep;
            this._els.statusPill.innerHTML = `<span class="tut-dot-pulse"></span><span>${getText('tutorial.progressMove', { pct: Math.min(100, pctStep) }, `Muoviti (${Math.min(100, pctStep)}%)`)}</span>`;
        }
        if (this._moveAccum >= this._moveTarget) {
            this.completeActive(true);
        }
    },

    onEvent(evt, payload = null) {
        if (!this.enabled) return;
        if (evt === 'floor_started') {
            // Chiude eventuali banner di transizione rimasti
            if (this.activeStep && this._isFloorTransitionStep(this.activeStep.id)) {
                this.seen[this.activeStep.id] = true;
                this.save();
                this.hideCurrent(false);
            }
            this._arenaPaused = false;

            if (payload && payload.floor === 1 && !payload.isBossFloor) {
                if (!this.seen.move) {
                    this._guidedStage = 'move';
                    this._scheduleNext('move', 0.35);
                } else {
                    // Riprende dal primo step guidato non visto o lascia libero il Piano 1
                    const order = ['shoot', 'dash', 'shield', 'essence', 'totem', 'obelisk', 'ultimate', 'floor_goal'];
                    const firstUnseen = order.find(s => !this.seen[s]);
                    if (!firstUnseen) {
                        this._guidedStage = 'free';
                        if (typeof Game !== 'undefined' && typeof Game.startTutorialFinalClear === 'function') Game.startTutorialFinalClear();
                    } else if (firstUnseen === 'shoot') {
                        this._advanceGuidedFloor1('move');
                    } else if (firstUnseen === 'dash') {
                        this._advanceGuidedFloor1('shoot');
                    } else if (firstUnseen === 'shield') {
                        this._advanceGuidedFloor1('dash');
                    } else if (firstUnseen === 'essence') {
                        this._advanceGuidedFloor1('shield');
                    } else if (firstUnseen === 'totem') {
                        this._advanceGuidedFloor1('essence');
                    } else if (firstUnseen === 'obelisk') {
                        this._advanceGuidedFloor1('totem');
                    } else if (firstUnseen === 'ultimate') {
                        this._advanceGuidedFloor1('obelisk');
                    } else {
                        this._advanceGuidedFloor1('ultimate');
                    }
                }
                return;
            }

            // Piano 2+: disattiva il regista guidato del Piano 1
            this._guidedStage = null;
            this._pendingWaveSpawn = null;
            this._waveAwaitTimer = 0;
            this._waveNudged = false;
            this._clearWaveNext = null;
            this._clearWaveTotal = 0;
            this._clearWaveRemaining = 0;

            if (payload && payload.floor === 2 && !payload.isBossFloor && !this.seen.floor2_ready) {
                this.request('floor2_ready', true);
                if (payload.isCorrupted && !this.seen.corrupted) {
                    this.request('corrupted');
                }
            } else if (payload && payload.isBossFloor && !this.seen.boss) {
                this.request('boss', true);
            } else if (payload && payload.isCorrupted && !this.seen.corrupted) {
                this.request('corrupted', true);
            } else if (this._pausedMission || this._pendingResume || this._pendingNext || this.queue.length > 0) {
                this._resumeArenaMission(0.40);
            }
            return;
        }
        if (evt === 'wave_visible') {
            if (!this.isGuidedFloor1() || this._arenaPaused) return;
            if (payload === 'orcs' && this._guidedStage === 'await_orcs') {
                this._guidedStage = 'shoot';
                this._waveAwaitTimer = 0;
                this._showStep('shoot');
            } else if (payload === 'goblins' && this._guidedStage === 'await_goblins') {
                this._guidedStage = 'dash';
                this._waveAwaitTimer = 0;
                this._showStep('dash');
            } else if (payload === 'archers' && this._guidedStage === 'await_archers') {
                this._guidedStage = 'shield';
                this._waveAwaitTimer = 0;
                this._showStep('shield');
            } else if (payload === 'totem_group' && this._guidedStage === 'await_totem') {
                this._guidedStage = 'totem';
                this._waveAwaitTimer = 0;
                this._showStep('totem');
            }
            return;
        }
        if (evt === 'enemy_killed') {
            if (this._arenaPaused || !this.isGuidedFloor1()) return;
            if (this._guidedStage === 'clear_wave' && this._completeTimer <= 0) {
                const alive = this._countCombatEnemies();
                if (alive <= 0) {
                    this._clearWaveRemaining = 0;
                    if (this.activeStep && this.activeStep.id === 'clear_wave') {
                        this.completeActive(true);
                    } else if (this._pendingNext === 'clear_wave') {
                        this._pendingNext = null;
                        const nextAfter = this._clearWaveNext;
                        this._clearWaveNext = null;
                        if (nextAfter) this._startNextGuidedStageAfterClear(nextAfter);
                    }
                } else if (this.activeStep && this.activeStep.id === 'clear_wave' && alive !== this._clearWaveRemaining) {
                    const dropped = alive < this._clearWaveRemaining;
                    this._clearWaveRemaining = alive;
                    this._renderStep(this.activeStep, false);
                    this._pulseStatusPill();
                    if (dropped && typeof AudioEngine !== 'undefined' && AudioEngine.playTutorialTick) AudioEngine.playTutorialTick();
                }
            }
            return;
        }
        if (evt === 'portal') {
            if (this.seen.ultimate && !this.seen.floor_goal) {
                this.seen.floor_goal = true;
                this.queue = this.queue.filter(q => q !== 'floor_goal');
                if (this._pendingNext === 'floor_goal') this._pendingNext = null;
                this.save();
            }
            this._pauseArenaMission();
            if (!this.seen.portal) {
                this._showStep('portal');
            }
            return;
        }
        if (evt === 'portal_cancelled') {
            if (this.activeStep && this.activeStep.id === 'portal') {
                this.hideCurrent(false);
            }
            if (this._arenaPaused) {
                this._resumeArenaMission(0.25);
            }
            return;
        }
        if (evt === 'relics') {
            this._pauseArenaMission();
            if (this.activeStep && this.activeStep.id === 'portal') {
                this.seen.portal = true;
                this.save();
                this.hideCurrent(false);
            }
            this.request('relics', true);
            return;
        }
        if (evt === 'shop') {
            this._pauseArenaMission();
            if (this.activeStep && this.activeStep.id === 'portal') {
                this.seen.portal = true;
                this.save();
                this.hideCurrent(false);
            }
            this.request('shop', true);
            return;
        }
        if (evt === 'enemy_hit') {
            if (this._arenaPaused) return;
            if (this.activeStep && this.activeStep.id === 'shoot' && this._completeTimer <= 0) {
                this._shootCount++;
                if (this._shootCount >= this._shootTarget) {
                    this.completeActive(true);
                } else {
                    this._renderStep(this.activeStep, false);
                    if (this._shootCount === Math.floor(this._shootTarget / 2) && typeof AudioEngine !== 'undefined' && AudioEngine.playTutorialTick) {
                        AudioEngine.playTutorialTick();
                        this._pulseStatusPill();
                    }
                }
            } else if (this.activeStep && this.activeStep.id === 'essence' && this._completeTimer <= 0 && payload && payload.infused) {
                this._essenceHitCount++;
                if (this._essenceHitCount >= this._essenceHitTarget) {
                    this.completeActive(true);
                } else {
                    this._renderStep(this.activeStep, false);
                    if (this._essenceHitCount === Math.floor(this._essenceHitTarget / 2) && typeof AudioEngine !== 'undefined' && AudioEngine.playTutorialTick) {
                        AudioEngine.playTutorialTick();
                        this._pulseStatusPill();
                    }
                }
            }
            return;
        }
        if (evt === 'dash_dodge') {
            if (this._arenaPaused) return;
            if (this.activeStep && this.activeStep.id === 'dash' && this._completeTimer <= 0) {
                const nowT = (typeof Game !== 'undefined' && typeof Game.playTime === 'number') ? Game.playTime : performance.now() * 0.001;
                if (nowT - this._lastDodgeTime < 0.28) return;
                this._lastDodgeTime = nowT;
                this._dashCount++;
                if (typeof Game !== 'undefined' && Game.player && Game.getFloatingText) {
                    Game.getFloatingText().spawn(Game.player.x, Game.player.y + 24, getText('tutorial.floatDodged', { cur: Math.min(this._dashTarget, this._dashCount), max: this._dashTarget }, `SCHIVATO! (${Math.min(this._dashTarget, this._dashCount)}/${this._dashTarget})`), '#fbbf24', 24, true);
                }
                if (this._dashCount >= this._dashTarget) {
                    this.completeActive(true);
                } else {
                    this._renderStep(this.activeStep, false);
                    this._pulseStatusPill();
                    if (typeof AudioEngine !== 'undefined' && AudioEngine.playTutorialTick) AudioEngine.playTutorialTick();
                }
            }
            return;
        }
        if (evt === 'shield_absorb') {
            if (this._arenaPaused) return;
            if (this.activeStep && this.activeStep.id === 'shield' && this._completeTimer <= 0) {
                this._shieldCount++;
                if (this._shieldCount >= this._shieldTarget) {
                    this.completeActive(true);
                } else {
                    this._renderStep(this.activeStep, false);
                    this._pulseStatusPill();
                    if (typeof AudioEngine !== 'undefined' && AudioEngine.playTutorialTick) AudioEngine.playTutorialTick();
                }
            }
            return;
        }
        if (evt === 'essence') {
            if (this.activeStep && this.activeStep.id === 'essence' && this._completeTimer <= 0) {
                this._renderStep(this.activeStep, false);
                this._pulseStatusPill();
                if (typeof AudioEngine !== 'undefined' && AudioEngine.playTutorialTick) AudioEngine.playTutorialTick();
            } else if (!this.isGuidedFloor1()) {
                if (!this.seen.essence) this.request('essence');
                else if (!this.seen.totem) this.request('totem');
            }
            return;
        }
        if (evt === 'totem') {
            if (this._arenaPaused) return;
            if (this.activeStep && this.activeStep.id === 'totem' && this._completeTimer <= 0) {
                // Sul Piano 1 guidato, verifica che il Totem sia evocato vicino/su un gruppo di nemici
                if (this.isGuidedFloor1() && typeof Game !== 'undefined' && Game.enemies) {
                    const castPos = (payload && typeof payload.x === 'number' && typeof payload.y === 'number')
                        ? payload
                        : (Game.player || { x: 0, y: 0 });
                    const totalAlive = this._countCombatEnemies();
                    if (totalAlive > 0) {
                        const maxRangeSq = 340 * 340;
                        let hitGroup = false;
                        for (let i = 0; i < Game.enemies.length; i++) {
                            const en = Game.enemies[i];
                            if (this._isRealEnemy(en) && MathUtils.distanceSq(castPos, en) <= maxRangeSq) {
                                hitGroup = true;
                                break;
                            }
                        }
                        if (!hitGroup) {
                            if (Game.player) Game.player.totemCooldown = 0;
                            if (typeof Game.spawnTutorialEssences === 'function') Game.spawnTutorialEssences(1);
                            if (Game.getFloatingText && Game.player) {
                                Game.getFloatingText().spawn(Game.player.x, Game.player.y + 34, getText('tutorial.floatTotemNearEnemies', null, "EVOCA VICINO AI NEMICI!"), '#fbbf24', 24, true);
                            }
                            this._pulseStatusPill();
                            return;
                        }
                    }
                }
                this._totemCount++;
                if (this._totemCount >= this._totemTarget) {
                    this.completeActive(true);
                } else {
                    this._renderStep(this.activeStep, false);
                    this._pulseStatusPill();
                    if (typeof AudioEngine !== 'undefined' && AudioEngine.playTutorialTick) AudioEngine.playTutorialTick();
                }
            } else if (!this.isGuidedFloor1() && !this.seen.totem && (!this._pausedMission || this._pausedMission.id !== 'totem')) {
                this._totemCount++;
                if (this._totemCount >= this._totemTarget) {
                    this.seen.totem = true;
                    this.save();
                }
            }
            return;
        }
        if (evt === 'overdrive' || evt === 'chroma_ready') {
            // Overdrive / Mega-Totem / Croma si mostrano solo dal Piano 2 in poi!
            if (typeof Game !== 'undefined' && (Game.floor || 1) < 2) return;
            if (!this.seen.overdrive) {
                this._overdriveKind = (evt === 'chroma_ready') ? 'chroma' : 'overdrive';
                this.request('overdrive');
            }
            return;
        }
        if (evt === 'ultimate_ready') {
            if (this.isGuidedFloor1() && this._guidedStage !== 'ultimate') return;
            this.request('ultimate');
            return;
        }
        if (evt === 'ultimate_used') {
            if (this._arenaPaused) return;
            if (this.activeStep && this.activeStep.id === 'ultimate') {
                this.completeActive(true);
            } else if (!this.isGuidedFloor1() && !this.seen.ultimate) {
                this.seen.ultimate = true;
                this.queue = this.queue.filter(q => q !== 'ultimate');
                this.save();
            }
            return;
        }
        if (evt === 'mega_elite') {
            // I Mega-Elite e il relativo box tutorial partono dal Piano 2 in poi
            if (typeof Game !== 'undefined' && (Game.floor || 1) < 2) return;
            this.request('mega_elite');
            return;
        }
        if (evt === 'obelisk') {
            if (this.seen.obelisk) return;
            const prog = (payload && typeof payload.progress === 'number') ? Math.max(0, Math.min(1, payload.progress)) : 0;
            if (this.activeStep && this.activeStep.id === 'obelisk' && this._completeTimer <= 0) {
                this._obeliskProgress = prog;
                if (this._els && this._els.timerFill) {
                    this._els.timerFill.parentElement.classList.remove('opacity-0');
                    this._els.timerFill.style.transform = `scaleX(${prog})`;
                }
                const pctStep = Math.floor((prog * 100) / 5) * 5;
                if (pctStep !== this._lastObeliskPct && this._els && this._els.statusPill) {
                    this._lastObeliskPct = pctStep;
                    this._els.statusPill.innerHTML = `<span class="tut-dot-pulse"></span><span>${getText('tutorial.progressObeliskDrain', { pct: Math.min(100, pctStep) }, `Prosciuga (${Math.min(100, pctStep)}%)`)}</span>`;
                }
            } else if (!this.isGuidedFloor1() && !this._arenaPaused) {
                this._obeliskProgress = prog;
                this.request('obelisk');
            }
            return;
        }
        if (evt === 'obelisk_captured') {
            if (this.seen.obelisk) return;
            if (this.activeStep && this.activeStep.id === 'obelisk' && this._completeTimer <= 0) {
                this._obeliskProgress = 1;
                this.completeActive(true);
            } else if (!this.isGuidedFloor1()) {
                if (this._pausedMission && this._pausedMission.id === 'obelisk') {
                    this._pausedMission = null;
                    this.seen.obelisk = true;
                    this.save();
                } else if (this.queue.indexOf('obelisk') !== -1) {
                    this.queue = this.queue.filter(q => q !== 'obelisk');
                    this.seen.obelisk = true;
                    this.save();
                }
            }
            return;
        }
    },

    update(dt) {
        if (!this.enabled) return;
        const safeDt = Math.min(0.1, Math.max(0, dt || 0));

        // Nasconde temporaneamente durante la pausa (mantiene stato)
        if (this._els && this._els.wrap && this.activeStep) {
            const isPaused = (typeof Game !== 'undefined' && Game.state === 'PAUSED');
            if (this._lastPausedHidden !== isPaused) {
                this._lastPausedHidden = isPaused;
                this._els.wrap.classList.toggle('opacity-0', isPaused);
            }
            if (isPaused) return;
        }
        if (typeof Game !== 'undefined' && Game.state === 'PAUSED') return;

        this._tickGuidedFloor1(safeDt);

        if (this._slowMoTimer > 0) {
            this._slowMoTimer = Math.max(0, this._slowMoTimer - safeDt);
            if (this._slowMoTimer <= 0 && this._els && this._els.card) {
                this._els.card.classList.remove('tut-slowmo-pulse');
            }
        }

        if (this._completeTimer > 0) {
            this._completeTimer -= safeDt;
            if (this._completeTimer <= 0) {
                this.hideCurrent(!this._arenaPaused);
            }
            return;
        }

        if (this.activeStep && !this.activeStep.interactive && this._autoDuration > 0) {
            this._autoTimer -= safeDt;
            if (this._els && this._els.timerFill) {
                const frac = Math.max(0, Math.min(1, this._autoTimer / this._autoDuration));
                this._els.timerFill.style.transform = `scaleX(${frac})`;
            }
            if (this._autoTimer <= 0) {
                const finishedId = this.activeStep.id;
                const wasTransition = this._isFloorTransitionStep(finishedId);
                this.seen[finishedId] = true;
                this.save();
                if (finishedId === 'essence' && !this.seen.totem && typeof Game !== 'undefined' && Game.player && Game.player.essenceList && Game.player.essenceList.length > 0) {
                    this._scheduleNext('totem', 0.45);
                }
                this.hideCurrent(!wasTransition);
            }
            return;
        }

        // Finché siamo nel passaggio livello / shop / reliquie non avanza la coda di arena
        if (this._arenaPaused) return;

        if (!this.activeStep && this._pendingResume) {
            this._delayTimer -= safeDt;
            if (this._delayTimer <= 0) {
                const pm = this._pendingResume;
                this._pendingResume = null;
                if (!this.seen[pm.id]) {
                    this._showStep(pm.id, pm.autoTimer);
                } else {
                    this._resumeArenaMission(0.25);
                }
            }
        } else if (!this.activeStep && this._pendingNext) {
            this._delayTimer -= safeDt;
            if (this._delayTimer <= 0) {
                const nextId = this._pendingNext;
                this._pendingNext = null;
                if (nextId === 'clear_wave' || !this.seen[nextId]) {
                    this._showStep(nextId);
                } else if (this.queue.length > 0) {
                    this._scheduleNext(this.queue.shift(), 0.25);
                }
            }
        } else if (!this.activeStep && this.queue.length > 0) {
            const nextId = this.queue.shift();
            if (!this.seen[nextId]) this._showStep(nextId);
        }
    }
};

const UIManager = {
    updateInfoModal() {
        const touchMode = (typeof isTouchDevice !== 'undefined') && isTouchDevice;
        const gpMode = !touchMode && (typeof GamepadSystem !== 'undefined') && (GamepadSystem.connected || GamepadSystem.usingGamepad);
        const dodgeBtn = document.getElementById('info-dodge-btn');
        if (dodgeBtn) dodgeBtn.innerText = touchMode ? getText('manual.dodgeKeyTouch', null, "Doppio Tap") : (gpMode ? getText('manual.dodgeKeyGamepad', null, "A / LB / Spazio") : getText('manual.dodgeKeyPc', null, "Spazio"));
        const shieldBtn = document.getElementById('info-shield-btn');
        if (shieldBtn) shieldBtn.innerText = touchMode ? getText('manual.shieldKeyTouch', null, "Tasto Scudo") : (gpMode ? getText('manual.shieldKeyGamepad', null, "X / Shift") : getText('manual.shieldKeyPc', null, "Shift"));
        const totemBtn = document.getElementById('info-totem-btn');
        if (totemBtn) totemBtn.innerText = touchMode ? getText('manual.totemKeyTouch', null, "Tasto Totem") : (gpMode ? getText('manual.totemKeyGamepad', null, "B / Q") : getText('manual.totemKeyPc', null, "Q"));

        const ctrlIcon = document.getElementById('info-ctrl-icon');
        if (ctrlIcon) ctrlIcon.className = touchMode ? "fa-solid fa-mobile-screen-button" : (gpMode ? "fa-solid fa-gamepad" : "fa-solid fa-keyboard");

        const ctrlDesc = document.getElementById('info-controls-desc');
        if (!ctrlDesc) return;
        ctrlDesc.innerHTML = touchMode
            ? getText('manual.controlsTouchHtml')
            : (gpMode ? getText('manual.controlsGamepadHtml') : getText('manual.controlsPcHtml'));
    },
    showModal(id) {
        if (typeof Game !== 'undefined' && Game.state === 'MENU' && performance.now() < (window._mainMenuLockedUntil || 0)) return;
        AudioEngine.playClick();
        if(id === 'optionsModal') this.updateOptionsUI();
        if(id === 'skinModal') SkinSystem.renderModal(false);
        if(id === 'infoModal') this.updateInfoModal();
        const modalEl = document.getElementById(id);
        if (modalEl) modalEl.classList.remove('hidden');
        if(id === 'infoModal') {
            const scroller = document.getElementById('info-scroll-body');
            if (scroller) scroller.scrollTop = 0;
        }
    },
    hideModal(id) {
        AudioEngine.playClick();
        const modalEl = document.getElementById(id);
        if (modalEl) modalEl.classList.add('hidden');
        if (id === 'optionsModal') {
            if (typeof TitleSystem !== 'undefined' && TitleSystem.initialized) TitleSystem.resize();
            if (typeof Game !== 'undefined' && Game.renderer) Game.resize();
        }
    },
    togglePause() {
        if (Game.state === 'PLAYING' && (!Game.player || !Game.player.dead)) {
            Game.state = 'PAUSED';
            if (Game.player && Game.player.clearInputBuffer) Game.player.clearInputBuffer();
            document.getElementById('pauseModal').classList.remove('hidden');
            AudioEngine.playClick();
        } else if (Game.state === 'PAUSED') {
            Game.state = 'PLAYING';
            document.getElementById('pauseModal').classList.add('hidden');
            AudioEngine.playClick();
        }
    },
   quitFromPause() {
        AudioEngine.playClick();
        document.getElementById('pauseModal').classList.add('hidden');

        goToMainMenu();
    },
  showCollectedRelics() {
        AudioEngine.playClick();

        if (Game.player && Game.player.relics) {
            Game.lastRelicCount = Game.player.relics.length;
        }

        const btnRelics = document.querySelector('#floorScreen button[onclick="UIManager.showCollectedRelics()"]');
        if (btnRelics) btnRelics.classList.remove('btn-relic-pulse');

        const notif = document.getElementById('relic-notif');
        if (notif) notif.remove();

        const masteryPanel = document.getElementById('inventoryMasteryPanel');
        const peakBadge = document.getElementById('inventoryPeakBadge');
        const pathBadgeBtn = document.getElementById('inventoryPathBadge');
        const pathBadgeImg = document.getElementById('inventoryPathImg');
        const pathBadgeName = document.getElementById('inventoryPathName');
        const relicCountBadge = document.getElementById('inventoryRelicCount');
        const relicSubBadge = document.getElementById('inventoryRelicSubBadge');
        const summaryBadge = document.getElementById('inventoryPlayerSummary');
        const grid = document.getElementById('collectedRelicsGrid');
        const inspBox = document.getElementById('relic-detail-box');
        const inspWrap = document.getElementById('inv-insp-icon-wrap');
        const inspIcon = document.getElementById('inv-insp-icon');
        const inspImg = document.getElementById('inv-insp-img');
        const detailBadge = document.getElementById('relic-detail-badge');
        const detailName = document.getElementById('relic-detail-name');
        const detailDesc = document.getElementById('relic-detail-desc');
        const scrollBody = document.getElementById('inventoryScrollBody');

        if (scrollBody) scrollBody.scrollTop = 0;

        const clearSelection = () => {
            if (masteryPanel) {
                masteryPanel.querySelectorAll('.inv-selected').forEach(el => el.classList.remove('inv-selected'));
            }
            if (grid) {
                Array.from(grid.children).forEach(el => el.classList.remove('inv-selected'));
            }
        };

        const setInspector = (opts) => {
            const accent = opts.accent || '#fbbf24';
            const glow = opts.glow || 'rgba(251, 191, 36, 0.25)';
            if (inspBox) {
                inspBox.style.borderColor = accent;
                inspBox.style.boxShadow = `0 0 22px ${glow}`;
            }
            if (inspWrap) {
                inspWrap.style.borderColor = accent;
                inspWrap.style.color = accent;
                inspWrap.style.boxShadow = `0 0 14px ${glow}`;
            }
            if (inspImg && inspIcon) {
                if (opts.image) {
                    inspImg.dataset.fb = '0';
                    inspImg.style.display = '';
                    inspImg.src = opts.image;
                    inspImg.classList.remove('hidden');
                    inspIcon.style.display = 'none';
                    inspIcon.className = `fa-solid ${opts.icon || 'fa-gem'} text-lg`;
                    inspImg.onload = () => { inspIcon.style.display = 'none'; };
                } else {
                    inspImg.classList.add('hidden');
                    inspImg.removeAttribute('src');
                    inspIcon.style.display = '';
                    inspIcon.className = `fa-solid ${opts.icon || 'fa-wand-magic-sparkles'} text-lg`;
                }
            }
            if (detailName) {
                detailName.innerText = opts.title || getText('inventory.defaultDetailTitle', null, 'Arsenale Eroe');
                detailName.style.color = accent;
            }
            if (detailBadge) {
                detailBadge.innerText = opts.badge || getText('inventory.defaultDetailBadge', null, 'Ispettore');
                detailBadge.className = opts.badgeClass || 'text-[8px] sm:text-[9px] font-black uppercase px-2 py-0.5 rounded bg-amber-500/20 text-amber-200 border border-amber-400/50 shrink-0';
            }
            if (detailDesc) {
                detailDesc.innerText = opts.desc || '';
                detailDesc.style.color = opts.muted ? '#cbd5e1' : '#f1f5f9';
            }
        };

        const selectAndInspect = (el, opts) => {
            AudioEngine.playHover();
            clearSelection();
            if (el) el.classList.add('inv-selected');
            setInspector(opts);
        };

        const pl = Game.player;
        let summaryText = `P.${Game.floor || 1}`;
        let armorPts = 0;
        let miserHoardBonus = 0;
        let liveBranchSummary = { attack: '—', defense: '—', utility: '—' };
        if (pl && pl.stats && pl.modifiers) {
            const miserStacks = pl.modifiers.miserPact ? Math.min(10, Math.floor((Game.coins || 0) / 20)) : 0;
            miserHoardBonus = miserStacks * 0.02;
            const miserAtkBonus = miserStacks * 0.015;
            const wBaseMult = pl.modifiers.weaponBaseDmgMult || 1.0;
            const minD = Math.round(pl.stats.minDmg * pl.modifiers.dmgMult * wBaseMult * (1 + miserHoardBonus));
            const maxD = Math.round(pl.stats.maxDmg * pl.modifiers.dmgMult * wBaseMult * (1 + miserHoardBonus));
            const spdPct = Math.round(pl.modifiers.speedMult * 100);
            const atkSec = (pl.baseAttackSpeed * pl.modifiers.atkSpeedMult * (1 + pl.modifiers.bonusAtkSpeed) * (1 + miserAtkBonus) * (pl.modifiers.atkSpeedPenalty || 1)).toFixed(1);
            const critPct = Math.min(100, Math.round((pl.modifiers.critChance + pl.modifiers.bonusCritChance) * 100));
            armorPts = pl.getEffectiveArmor ? pl.getEffectiveArmor() : 0;
            const maxTot = 2 + (pl.modifiers.bonusMaxTotems || 0);
            liveBranchSummary = {
                attack: getText('inventory.branchAttackSummary', { minD, maxD, crit: critPct, atkSec }, `${minD}-${maxD} • ${critPct}% • ${atkSec}/s`),
                defense: getText('inventory.branchDefenseSummary', { hp: Math.ceil(pl.stats.hp), maxHp: Math.ceil(pl.stats.maxHp), armor: armorPts }, `${Math.ceil(pl.stats.hp)}/${Math.ceil(pl.stats.maxHp)} • Arm.${armorPts}`),
                utility: getText('inventory.branchUtilitySummary', { spd: spdPct, totems: maxTot }, `Vel.${spdPct}% • ${maxTot} Totem`)
            };
            summaryText = getText('inventory.summaryLive', { floor: Game.floor || 1, level: pl.level || 1, armor: armorPts, crit: (pl.modifiers.critDmgMult || 1.5).toFixed(2) }, `P.${Game.floor || 1} • Lv.${pl.level || 1} • Arm.${armorPts} • Crit ×${(pl.modifiers.critDmgMult || 1.5).toFixed(2)}`);
        }
        if (summaryBadge) summaryBadge.innerText = summaryText;

        const activePath = (typeof PathSystem !== 'undefined' && PathSystem.getActivePath) ? PathSystem.getActivePath() : null;
        if (pathBadgeBtn) {
            if (activePath) {
                pathBadgeBtn.classList.remove('hidden');
                pathBadgeBtn.classList.add('flex');
                pathBadgeBtn.style.borderColor = activePath.color;
                pathBadgeBtn.style.boxShadow = `0 0 12px ${activePath.glow}`;
                if (pathBadgeImg) pathBadgeImg.src = activePath.image;
                if (pathBadgeName) {
                    pathBadgeName.innerText = activePath.shortName;
                    pathBadgeName.style.color = activePath.color;
                }
                pathBadgeBtn.onclick = () => selectAndInspect(pathBadgeBtn, {
                    accent: activePath.color,
                    glow: activePath.glow,
                    icon: activePath.icon,
                    image: activePath.image,
                    title: activePath.name,
                    badge: activePath.treeBonusLabel,
                    badgeClass: 'text-[8px] sm:text-[9px] font-black uppercase px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-200 border border-cyan-400/60 shrink-0',
                    desc: getText('paths.inventoryDesc', { effect: activePath.effect, tradeoff: activePath.tradeoff }, `${activePath.effect} Compromesso: ${activePath.tradeoff}.`),
                    muted: false
                });
            } else {
                pathBadgeBtn.classList.add('hidden');
                pathBadgeBtn.classList.remove('flex');
                pathBadgeBtn.onclick = null;
            }
        }

        // Sezione 3 Macro-Alberi delle Abilità (Attacco, Difesa, Utilità)
        const completedPeaks = (typeof ShopSystem !== 'undefined' && ShopSystem.getUnlockedPeakCount) ? ShopSystem.getUnlockedPeakCount() : 0;
        const totalPeaks = (typeof ShopSystem !== 'undefined' && ShopSystem.getTotalPeakCount) ? ShopSystem.getTotalPeakCount() : 48;
        if (masteryPanel && typeof ShopSystem !== 'undefined' && ShopSystem.branches && ShopSystem.branchOrder) {
            masteryPanel.innerHTML = '';
            ShopSystem.branchOrder.forEach(bId => {
                const b = ShopSystem.branches[bId];
                if (!b) return;
                const bNodes = ShopSystem.getBranchNodes(bId);
                const doneCount = ShopSystem.getBranchCompletedPeaks(bId, true);
                const topCount = ShopSystem.getBranchTopCount ? ShopSystem.getBranchTopCount(bId) : 0;
                const topDone = topCount > 0;
                const pct = ShopSystem.getBranchProgressPct(bId);

                const card = document.createElement('div');
                card.className = `inv-branch-card flex flex-col gap-1 p-2 sm:p-2.5 rounded-2xl relative shrink-0${topDone ? ' cap-done' : ''}`;
                card.style.setProperty('--c-main', b.color);
                card.style.setProperty('--c-dark', b.dark);
                card.style.setProperty('--c-border', b.border);
                card.style.setProperty('--c-glow', b.glow);
                card.style.setProperty('--c-bg-top', b.bgTop);
                card.style.setProperty('--c-bg-bot', b.bgBot);

                const head = document.createElement('div');
                head.className = 'flex items-center justify-between gap-1 shrink-0';
                head.innerHTML = `
                    <div class="flex items-center gap-1 min-w-0">
                        <i class="fa-solid ${b.icon} text-xs shrink-0" style="color:${b.color}; filter:drop-shadow(0 0 5px ${b.color});"></i>
                        <span class="text-[10.5px] sm:text-xs font-display font-black uppercase tracking-wider text-white truncate">${b.short}</span>
                    </div>
                    <span class="text-[9px] sm:text-[10px] font-black text-amber-200 bg-black/55 px-1.5 py-0.5 rounded-lg border border-white/15 shrink-0">${doneCount}/${bNodes.length}${topDone ? ' ★' : ''}</span>
                `;

                const subStat = document.createElement('div');
                subStat.className = 'text-[9px] sm:text-[10px] font-bold text-slate-300 leading-tight truncate shrink-0';
                subStat.innerText = liveBranchSummary[bId] || '';

                const barWrap = document.createElement('div');
                barWrap.className = 'w-full h-1.5 rounded-full bg-black/65 overflow-hidden shrink-0 my-0.5';
                barWrap.innerHTML = `<div class="h-full rounded-full transition-all duration-300" style="width:${pct}%; background:${topDone ? '#fde047' : b.color}; box-shadow:0 0 8px ${topDone ? '#fde047' : b.color};"></div>`;

                const orbsRow = document.createElement('div');
                orbsRow.className = 'flex flex-wrap items-center gap-1 shrink-0';
                bNodes.forEach(n => {
                    const r = ShopSystem.getRank(n.id);
                    const maxed = r >= n.maxRank;
                    const partial = r > 0 && !maxed;
                    const orb = document.createElement('button');
                    orb.type = 'button';
                    orb.className = `inv-tree-orb${maxed ? ' unlocked' : (partial ? ' partial' : '')}${n.kind === 'top' ? ' is-cap' : (n.kind === 'flat' ? ' is-flat' : '')}`;
                    orb.title = n.name;
                    const badgeTxt = n.maxRank > 1 && r > 0 ? `${r}/${n.maxRank}` : '';
                    orb.innerHTML = `<i class="fa-solid ${n.icon} pointer-events-none"></i>${badgeTxt ? `<span class="inv-orb-lvl">${badgeTxt}</span>` : ''}`;
                    const showNode = (evt) => {
                        if (evt) evt.stopPropagation();
                        const statusBadge = maxed
                            ? (n.maxRank > 1 ? getText('inventory.nodeMaxWithRank', { rank: r, max: n.maxRank }, `★ MAX (${r}/${n.maxRank})`) : getText('shop.badgeActive', null, '★ ATTIVO'))
                            : (partial ? getText('shop.badgeRank', { rank: r, max: n.maxRank }, `GRADO ${r}/${n.maxRank}`) : (n.kind === 'top' ? getText('inventory.nodeTopLocked', null, 'TOP • BLOCCATO') : (n.kind === 'flat' ? getText('inventory.nodeBonusLocked', null, 'BONUS • BLOCCATO') : `0/${n.maxRank}`)));
                        selectAndInspect(orb, {
                            accent: maxed ? '#fbbf24' : b.color,
                            glow: maxed ? 'rgba(251, 191, 36, 0.35)' : b.glow,
                            icon: n.icon,
                            title: `${b.short} • ${n.name}`,
                            badge: statusBadge,
                            badgeClass: maxed
                                ? 'text-[8px] sm:text-[9px] font-black uppercase px-2 py-0.5 rounded bg-amber-500/30 text-amber-200 border border-amber-300 shrink-0'
                                : (partial
                                    ? 'text-[8px] sm:text-[9px] font-black uppercase px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-200 border border-cyan-300/60 shrink-0'
                                    : 'text-[8px] sm:text-[9px] font-black uppercase px-2 py-0.5 rounded bg-white/10 text-gray-300 border border-white/25 shrink-0'),
                            desc: typeof n.desc === 'function' ? n.desc(r) : n.desc,
                            muted: r <= 0
                        });
                    };
                    orb.onmouseenter = showNode;
                    orb.onclick = showNode;
                    orbsRow.appendChild(orb);
                });

                card.appendChild(head);
                card.appendChild(subStat);
                card.appendChild(barWrap);
                card.appendChild(orbsRow);
                masteryPanel.appendChild(card);
            });
        }
        if (peakBadge) {
            const synCount = (typeof ShopSystem !== 'undefined' && ShopSystem.getActiveSynergies) ? ShopSystem.getActiveSynergies().length : 0;
            peakBadge.innerText = synCount > 0 ? `${completedPeaks}/${totalPeaks} • ${synCount}🔗` : `${completedPeaks}/${totalPeaks}`;
        }

        // Sezione Reliquie Leggendarie in Possesso
        const ownedRelics = (Game.player && Game.player.relics) ? Game.player.relics : [];
        const totalPoolCount = (typeof RelicSystem !== 'undefined' && RelicSystem.allRelics) ? RelicSystem.allRelics.length : ownedRelics.length;
        if (relicCountBadge) {
            relicCountBadge.innerText = `${ownedRelics.length}/${totalPoolCount}`;
        }
        if (relicSubBadge) {
            relicSubBadge.innerText = ownedRelics.length === 1
                ? getText('inventory.relicCountSingular', null, '1 Leggendaria')
                : getText('inventory.relicCountPlural', { count: ownedRelics.length }, `${ownedRelics.length} Leggendarie`);
        }

        grid.innerHTML = '';
        setInspector({
            accent: '#fbbf24',
            glow: 'rgba(251, 191, 36, 0.22)',
            icon: 'fa-wand-magic-sparkles',
            title: getText('inventory.defaultDetailTitle', null, 'Arsenale Eroe'),
            badge: getText('inventory.openDetailBadge', { relics: ownedRelics.length, peaks: completedPeaks }, `${ownedRelics.length} Leggendarie • ${completedPeaks} Peak`),
            desc: getText('inventory.openDetailDesc', null, "Tocca un nodo dell'Albero delle Abilità o una Reliquia Leggendaria per leggerne l'effetto completo."),
            muted: false
        });

        if (ownedRelics.length === 0) {
            grid.className = 'flex-1 min-h-[96px] flex flex-col items-center justify-center gap-2 text-center px-4 py-6 text-gray-400';
            grid.innerHTML = `<i class="fa-solid fa-box-open text-2xl text-purple-400/50"></i><span class="text-xs font-bold">${getText('inventory.emptyRelics', null, 'Nessuna reliquia raccolta in questa run.')}</span>`;
        } else {
            grid.className = 'flex-1 min-h-0 overflow-y-auto custom-scrollbar p-1 grid grid-cols-[repeat(auto-fill,minmax(56px,1fr))] sm:grid-cols-[repeat(auto-fill,minmax(64px,1fr))] gap-2 content-start';
            const rarityStyles = {
                legendary: {
                    bgTop: 'rgba(120, 53, 15, 0.84)', bgBot: 'rgba(54, 18, 5, 0.96)',
                    border: 'rgba(251, 191, 36, 0.88)', glow: 'rgba(245, 158, 11, 0.42)',
                    main: '#fbbf24', label: getText('relics.rarities.legendary', null, 'LEGGENDARIA'),
                    badge: 'bg-amber-950/90 text-amber-200 border-amber-400/80'
                },
                epic: {
                    bgTop: 'rgba(88, 28, 135, 0.82)', bgBot: 'rgba(38, 10, 68, 0.96)',
                    border: 'rgba(192, 132, 252, 0.82)', glow: 'rgba(168, 85, 247, 0.38)',
                    main: '#c084fc', label: getText('relics.rarities.epic', null, 'EPICA'),
                    badge: 'bg-purple-950/90 text-purple-200 border-purple-400/80'
                },
                rare: {
                    bgTop: 'rgba(30, 58, 138, 0.82)', bgBot: 'rgba(12, 26, 74, 0.96)',
                    border: 'rgba(96, 165, 250, 0.80)', glow: 'rgba(59, 130, 246, 0.36)',
                    main: '#60a5fa', label: getText('relics.rarities.rare', null, 'RARA'),
                    badge: 'bg-blue-950/90 text-blue-200 border-blue-400/80'
                },
                common: {
                    bgTop: 'rgba(20, 83, 45, 0.78)', bgBot: 'rgba(6, 40, 20, 0.96)',
                    border: 'rgba(74, 222, 128, 0.76)', glow: 'rgba(34, 197, 94, 0.32)',
                    main: '#4ade80', label: getText('relics.rarities.common', null, 'COMUNE'),
                    badge: 'bg-green-950/90 text-green-200 border-green-400/75'
                }
            };

            ownedRelics.forEach(relic => {
                const pal = rarityStyles[relic.rarity] || rarityStyles.common;

                let imgBox = document.createElement('div');
                imgBox.className = 'inv-relic-slot w-full aspect-square overflow-hidden cursor-pointer flex items-center justify-center relative';
                imgBox.style.setProperty('--r-bg-top', pal.bgTop);
                imgBox.style.setProperty('--r-bg-bot', pal.bgBot);
                imgBox.style.setProperty('--r-border', pal.border);
                imgBox.style.setProperty('--r-glow', pal.glow);
                imgBox.innerHTML = `<img src="${relic.image}" alt="${relic.name}" class="w-full h-full object-cover pointer-events-none relative z-10" onerror="window.handleRelicImgError(this, false)"><i class="fa-solid ${relic.icon || 'fa-gem'} text-xl sm:text-2xl pointer-events-none relative z-10" style="display:none; color:${pal.main};"></i>`;

                const updateDetails = () => selectAndInspect(imgBox, {
                    accent: pal.main,
                    glow: pal.glow,
                    icon: relic.icon || 'fa-gem',
                    image: relic.image,
                    title: relic.name,
                    badge: pal.label,
                    badgeClass: `text-[8px] sm:text-[9px] font-black uppercase px-2 py-0.5 rounded border shrink-0 ${pal.badge}`,
                    desc: relic.desc,
                    muted: false
                });

                imgBox.onmouseenter = updateDetails;
                imgBox.onclick = updateDetails;

                grid.appendChild(imgBox);
            });
        }
        document.getElementById('collectedRelicsModal').classList.remove('hidden');
    },
    updateOptionsUI() {
        const txtOn = getText('options.on', null, 'ON');
        const txtOff = getText('options.off', null, 'OFF');

        const gfxTxt = document.getElementById('opt-gfx-text');
        const btnGfx = document.getElementById('btn-opt-gfx');
        btnGfx.classList.remove('text-yellow-500', 'text-green-400', 'text-cyan-400', 'text-fuchsia-400');
        if (AppSettings.mode === 0) { gfxTxt.innerHTML = (isTouchDevice ? '<i class="fa-solid fa-bolt"></i> ' : '<i class="fa-solid fa-mobile-screen-button"></i> ') + getText('options.graphicsPerf', null, 'PERF.'); btnGfx.classList.add('text-yellow-500'); }
        else if (AppSettings.mode === 1) { gfxTxt.innerHTML = '<i class="fa-solid fa-scale-balanced"></i> ' + getText('options.graphicsBalanced', null, 'BILANC.'); btnGfx.classList.add('text-green-400'); }
        else { gfxTxt.innerHTML = '<i class="fa-solid fa-wand-magic-sparkles"></i> ' + getText('options.graphicsUltra', null, 'ULTRA'); btnGfx.classList.add('text-cyan-400'); }

        const musTxt = document.getElementById('opt-music-text');
        if(AudioEngine.musicMuted) { musTxt.innerText = txtOff; musTxt.className = "text-red-500"; }
        else { musTxt.innerText = txtOn; musTxt.className = "text-green-400"; }

        const sfxTxt = document.getElementById('opt-sfx-text');
        if(AudioEngine.sfxMuted) { sfxTxt.innerText = txtOff; sfxTxt.className = "text-red-500"; }
        else { sfxTxt.innerText = txtOn; sfxTxt.className = "text-green-400"; }

        const btnVib = document.getElementById('btn-opt-vibration');
        const vibTxt = document.getElementById('opt-vibration-text');
        if (btnVib && vibTxt) {
            const canVibrate = (!isTouchDevice) || (isTouchDevice && typeof navigator !== 'undefined' && 'vibrate' in navigator);
            if (canVibrate) {

                btnVib.classList.remove('hidden');
                btnVib.classList.add('flex');

                if(Haptics.enabled) {
                    vibTxt.innerText = txtOn;
                    vibTxt.className = "text-green-400";
                } else {
                    vibTxt.innerText = txtOff;
                    vibTxt.className = "text-red-500";
                }
            } else {

                btnVib.classList.add('hidden');
                btnVib.classList.remove('flex');
            }
        }

        const shakeTxt = document.getElementById('opt-shake-text');
        if (shakeTxt) {
            if(AppSettings.screenShake) { shakeTxt.innerText = txtOn; shakeTxt.className = "text-green-400"; }
            else { shakeTxt.innerText = txtOff; shakeTxt.className = "text-red-500"; }
        }

        const dmgNumTxt = document.getElementById('opt-dmgnum-text');
        if (dmgNumTxt) {
            if(AppSettings.damageNumbers) { dmgNumTxt.innerText = txtOn; dmgNumTxt.className = "text-green-400"; }
            else { dmgNumTxt.innerText = txtOff; dmgNumTxt.className = "text-red-500"; }
        }

        const cbTxt = document.getElementById('opt-colorblind-text');
        if (cbTxt) {
            if (AppSettings.colorblind) { cbTxt.innerText = txtOn; cbTxt.className = "text-fuchsia-400 font-black"; }
            else { cbTxt.innerText = txtOff; cbTxt.className = "text-red-500"; }
        }

        const fpsTxt = document.getElementById('opt-fps-text');
        if (fpsTxt) {
            if(AppSettings.fpsCap === 60) { fpsTxt.innerText = getText('options.fps60', null, "60 FPS"); fpsTxt.className = "text-green-400"; }
            else { fpsTxt.innerText = getText('options.fps30', null, "30 FPS"); fpsTxt.className = "text-yellow-400"; }
        }

        const btnOrient = document.getElementById('btn-opt-orientation');
        if (btnOrient) {
            btnOrient.classList.toggle('hidden', !isTouchDevice);
            btnOrient.classList.toggle('flex', isTouchDevice);
        }
        const orientTxt = document.getElementById('opt-orientation-text');
        if (orientTxt) {
            if (AppSettings.orientation === 'landscape') {
                orientTxt.innerHTML = '<i class="fa-solid fa-mobile-screen rotate-90 mr-1"></i> ' + getText('options.orientationHorizontal', null, 'ORIZZONTALE');
                orientTxt.className = "text-amber-300 font-black";
            } else {
                orientTxt.innerHTML = '<i class="fa-solid fa-mobile-screen mr-1"></i> ' + getText('options.orientationVertical', null, 'VERTICALE');
                orientTxt.className = "text-cyan-300 font-black";
            }
        }
    },
    closeTopModal() {
        const subModals = ['confirmResetModal', 'collectedRelicsModal', 'optionsModal', 'infoModal', 'skinModal', 'reforgeSelectModal'];
        for (let i = 0; i < subModals.length; i++) {
            const id = subModals[i];
            const el = document.getElementById(id);
            if (el && !el.classList.contains('hidden')) {
                this.hideModal(id);
                return true;
            }
        }
        return false;
    }
};
window.handleRelicImgError = function(img, isReforgeSlot) {
    const base = (img.getAttribute('src') || '').split('/').pop();
    const step = parseInt(img.dataset.fb || '0', 10);
    if (base && base !== 'fa_shieldx.png') {
        if (step === 0) { img.dataset.fb = '1'; img.src = 'reliquie/' + base; return; }
        if (step === 1) { img.dataset.fb = '2'; img.src = 'Icone/' + base; return; }
        if (step === 2) { img.dataset.fb = '3'; img.src = 'Reliquie/' + base; return; }
    }
    if (isReforgeSlot) {
        img.classList.add('hidden');
        const def = document.getElementById('reforge-icon-default');
        if (def) def.classList.remove('hidden');
    } else {
        img.style.display = 'none';
        if (img.nextElementSibling) img.nextElementSibling.style.display = 'block';
    }
};

const PathSystem = {
    selectedId: null,
    pendingPath: null,
    currentChoices: [],

    allPaths: [
        {
            id: 'guardian',
            name: getText('paths.items.guardian.name', null, 'Via del Guardiano'),
            shortName: getText('paths.items.guardian.shortName', null, 'Guardiano'),
            tag: getText('paths.items.guardian.tag', null, 'SCUDO'),
            image: 'via_guardiano.png',
            icon: 'fa-shield-halved',
            color: '#22d3ee',
            border: 'rgba(34, 211, 238, 0.78)',
            glow: 'rgba(34, 211, 238, 0.38)',
            bgTop: 'rgba(8, 72, 96, 0.72)',
            bgBot: 'rgba(5, 22, 36, 0.96)',
            effect: getText('paths.items.guardian.effect'),
            tradeoff: getText('paths.items.guardian.tradeoff'),
            treeBonusLabel: getText('paths.items.guardian.treeBonusLabel'),
            defaultBranch: 'defense',
            apply: (p) => {
                p.modifiers.pathGuardian = true;
                p.modifiers.atkSpeedPenalty *= 0.85;
            }
        },
        {
            id: 'wind',
            name: getText('paths.items.wind.name', null, 'Via del Vento'),
            shortName: getText('paths.items.wind.shortName', null, 'Vento'),
            tag: getText('paths.items.wind.tag', null, 'SCATTO'),
            image: 'via_vento.png',
            icon: 'fa-wind',
            color: '#38bdf8',
            border: 'rgba(56, 189, 248, 0.80)',
            glow: 'rgba(56, 189, 248, 0.38)',
            bgTop: 'rgba(12, 74, 110, 0.72)',
            bgBot: 'rgba(7, 24, 42, 0.96)',
            effect: getText('paths.items.wind.effect'),
            tradeoff: getText('paths.items.wind.tradeoff'),
            treeBonusLabel: getText('paths.items.wind.treeBonusLabel'),
            defaultBranch: 'utility',
            apply: (p) => {
                p.modifiers.pathWind = true;
                p.modifiers.dashMaxCharges = 2;
                p.modifiers.shieldCooldownMult = (p.modifiers.shieldCooldownMult || 1.0) * 1.40;
            }
        },
        {
            id: 'blade',
            name: getText('paths.items.blade.name', null, 'Via della Lama'),
            shortName: getText('paths.items.blade.shortName', null, 'Lama'),
            tag: getText('paths.items.blade.tag', null, 'RAVVICINATO'),
            image: 'via_lama.png',
            icon: 'fa-khanda',
            color: '#f97316',
            border: 'rgba(251, 146, 60, 0.82)',
            glow: 'rgba(249, 115, 22, 0.40)',
            bgTop: 'rgba(124, 45, 18, 0.72)',
            bgBot: 'rgba(38, 12, 6, 0.96)',
            effect: getText('paths.items.blade.effect'),
            tradeoff: getText('paths.items.blade.tradeoff'),
            treeBonusLabel: getText('paths.items.blade.treeBonusLabel'),
            defaultBranch: 'attack',
            apply: (p) => {
                p.modifiers.pathBlade = true;
                p.modifiers.speedMult += 0.10;
            }
        },
        {
            id: 'summoner',
            name: getText('paths.items.summoner.name', null, "Via dell'Evocatore"),
            shortName: getText('paths.items.summoner.shortName', null, 'Evocatore'),
            tag: getText('paths.items.summoner.tag', null, 'TOTEM'),
            image: 'via_evocatore.png',
            icon: 'fa-monument',
            color: '#34d399',
            border: 'rgba(52, 211, 153, 0.80)',
            glow: 'rgba(16, 185, 129, 0.38)',
            bgTop: 'rgba(6, 78, 59, 0.72)',
            bgBot: 'rgba(4, 28, 22, 0.96)',
            effect: getText('paths.items.summoner.effect'),
            tradeoff: getText('paths.items.summoner.tradeoff'),
            treeBonusLabel: getText('paths.items.summoner.treeBonusLabel'),
            defaultBranch: 'utility',
            apply: (p) => {
                p.modifiers.pathSummoner = true;
                p.modifiers.bonusMaxTotems += 1;
                p.modifiers.weaponBaseDmgMult = (p.modifiers.weaponBaseDmgMult || 1.0) * 0.85;
                p.modifiers.atkSpeedPenalty *= 0.85;
            }
        },
        {
            id: 'hunter',
            name: getText('paths.items.hunter.name', null, 'Via del Cacciatore'),
            shortName: getText('paths.items.hunter.shortName', null, 'Cacciatore'),
            tag: getText('paths.items.hunter.tag', null, 'DISTANZA'),
            image: 'via_cacciatore.png',
            icon: 'fa-crosshairs',
            color: '#c084fc',
            border: 'rgba(192, 132, 252, 0.82)',
            glow: 'rgba(168, 85, 247, 0.42)',
            bgTop: 'rgba(88, 28, 135, 0.72)',
            bgBot: 'rgba(26, 8, 48, 0.96)',
            effect: getText('paths.items.hunter.effect'),
            tradeoff: getText('paths.items.hunter.tradeoff'),
            treeBonusLabel: getText('paths.items.hunter.treeBonusLabel'),
            defaultBranch: 'attack',
            apply: (p) => {
                p.modifiers.pathHunter = true;
                p.modifiers.atkSpeedPenalty *= 0.85;
            }
        }
    ],

    getById(id) {
        if (!id) return null;
        return this.allPaths.find(p => p.id === id) || null;
    },

    getActivePath() {
        return this.getById(this.selectedId);
    },

    setSelectedById(id) {
        const found = this.getById(id);
        this.selectedId = found ? found.id : null;
        return found;
    },

    reset() {
        this.selectedId = null;
        this.pendingPath = null;
        this.currentChoices = [];
        const sc = document.getElementById('pathScreen');
        if (sc) sc.classList.add('hidden');
    },

    isNodeDiscounted(def) {
        if (!def || !this.selectedId) return false;
        if (this.selectedId === 'guardian') return def.branch === 'defense';
        if (this.selectedId === 'wind') return def.branch === 'utility';
        if (this.selectedId === 'blade' || this.selectedId === 'hunter') return def.branch === 'attack';
        if (this.selectedId === 'summoner') {
            if (def.id === 'utility_root') return true;
            const slot = def.slot || '';
            const lane = slot.charAt(slot.length - 1);
            if (def.branch === 'utility' && (lane === 'b' || lane === 'c')) return true;
            if (def.branch === 'attack' && lane === 'c') return true;
        }
        return false;
    },

    hasDiscountInBranch(branchId) {
        if (!this.selectedId || !branchId) return false;
        if (this.selectedId === 'guardian') return branchId === 'defense';
        if (this.selectedId === 'wind') return branchId === 'utility';
        if (this.selectedId === 'blade' || this.selectedId === 'hunter') return branchId === 'attack';
        if (this.selectedId === 'summoner') return branchId === 'utility' || branchId === 'attack';
        return false;
    },

    applyToPlayer(p) {
        const path = this.getActivePath();
        if (path && p && p.modifiers && typeof path.apply === 'function') {
            path.apply(p);
        }
    },

    rollChoices() {
        const pool = this.allPaths.slice();
        for (let i = pool.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            const tmp = pool[i]; pool[i] = pool[j]; pool[j] = tmp;
        }
        return pool.slice(0, 2);
    },

    showChoices(savedChoiceIds = null) {
        this.pendingPath = null;
        let restored = Array.isArray(savedChoiceIds)
            ? savedChoiceIds.map(id => this.getById(id)).filter(Boolean)
            : [];
        this.currentChoices = restored.length === 2 ? restored : this.rollChoices();

        const container = document.getElementById('pathCardsContainer');
        const btnProceed = document.getElementById('btn-proceed-path');
        if (!container || !btnProceed) {
            this.proceedToShop();
            return;
        }

        container.innerHTML = '';
        btnProceed.disabled = true;
        btnProceed.innerHTML = `<i class="fa-solid fa-hand-pointer opacity-70"></i> <span>${getText('paths.selectBtn', null, 'SELEZIONA UNA VIA')}</span>`;
        btnProceed.className = 'w-full max-w-[460px] min-h-[50px] sm:min-h-[58px] py-3 px-6 rounded-xl font-display font-black text-xs sm:text-sm uppercase tracking-widest text-gray-400 bg-slate-950/90 border-2 border-gray-700/80 flex items-center justify-center gap-2 shrink-0 cursor-not-allowed z-10';

        this.currentChoices.forEach((path, i) => {
            const card = document.createElement('div');
            card.id = `path-card-${i}`;
            card.className = 'path-card stagger-enter cursor-pointer relative overflow-hidden';
            card.style.animationDelay = `${i * 110}ms`;
            card.style.setProperty('--p-bg-top', path.bgTop);
            card.style.setProperty('--p-bg-bot', path.bgBot);
            card.style.setProperty('--p-border', path.border);
            card.style.setProperty('--p-glow', path.glow);
            card.style.setProperty('--p-main', path.color);

            card.innerHTML = `
                <div class="path-card-accent-top pointer-events-none"></div>
                <div class="path-card-visual flex flex-col items-center justify-center gap-1.5 relative z-10 pointer-events-none">
                    <div class="path-art-frame relative w-24 h-24 sm:w-36 sm:h-36 shrink-0 overflow-hidden flex items-center justify-center">
                        <div class="path-art-aura absolute inset-0 pointer-events-none"></div>
                        <img src="${path.image}" alt="${path.name}" class="w-full h-full object-cover relative z-10">
                    </div>
                    <span class="path-tag-pill text-[8.5px] sm:text-[9.5px] font-display font-black uppercase tracking-[0.2em] px-2.5 py-0.5 rounded-full border shrink-0" style="color:${path.color}; border-color:${path.border}; background:rgba(5,9,20,0.88);">${path.tag}</span>
                </div>
                <div class="path-card-body flex flex-col gap-1.5 sm:gap-2 min-w-0 relative z-10 pointer-events-none">
                    <h3 class="path-card-title text-xs sm:text-lg font-display font-black text-white uppercase tracking-wider leading-tight m-0 drop-shadow-[0_2px_8px_rgba(0,0,0,0.95)]">${path.name}</h3>
                    <div class="path-bonus-box flex items-start gap-1.5 sm:gap-2 rounded-xl px-2.5 py-2 sm:px-3 sm:py-2.5 text-left">
                        <i class="fa-solid fa-circle-plus text-emerald-400 text-[11px] sm:text-xs mt-0.5 shrink-0"></i>
                        <p class="path-bonus-text text-[10px] sm:text-xs font-bold leading-snug text-emerald-100 m-0">${path.effect}</p>
                    </div>
                    <div class="path-malus-box flex items-center gap-1.5 sm:gap-2 rounded-lg px-2.5 py-1.5 sm:px-3 sm:py-2 text-left">
                        <i class="fa-solid fa-triangle-exclamation text-rose-400 text-[10px] sm:text-xs shrink-0"></i>
                        <span class="path-malus-text text-[9.5px] sm:text-[11px] font-black text-rose-200 leading-tight">${path.tradeoff}</span>
                    </div>
                    <div class="path-tree-box flex items-center gap-1.5 sm:gap-2 rounded-lg px-2.5 py-1.5 sm:px-3 sm:py-2 text-left">
                        <i class="fa-solid fa-tag text-amber-300 text-[10px] sm:text-xs shrink-0"></i>
                        <span class="path-tree-text text-[9.5px] sm:text-[11px] font-black text-amber-200 leading-tight">${getText('paths.treePrefix', { bonus: path.treeBonusLabel }, `Albero: ${path.treeBonusLabel}`)}</span>
                    </div>
                </div>
                <div id="path-pick-pill-${i}" class="path-pick-pill w-full py-1.5 sm:py-2 rounded-xl bg-slate-900/90 border border-white/20 text-[9px] sm:text-[11px] font-display font-black uppercase tracking-widest text-center text-gray-200 transition-all shrink-0 pointer-events-none z-10">
                    ${getText('paths.pickDefault', null, 'Scegli')}
                </div>
            `;

            card.onclick = () => {
                AudioEngine.playHover();
                this.pendingPath = path;

                this.currentChoices.forEach((_, j) => {
                    const c = document.getElementById(`path-card-${j}`);
                    const pill = document.getElementById(`path-pick-pill-${j}`);
                    if (c) {
                        c.classList.remove('selected-path');
                        c.classList.add('unselected-path');
                    }
                    if (pill) {
                        pill.className = 'path-pick-pill w-full py-1.5 sm:py-2 rounded-xl bg-slate-900/90 border border-white/20 text-[9px] sm:text-[11px] font-display font-black uppercase tracking-widest text-center text-gray-300 transition-all shrink-0 pointer-events-none z-10';
                        pill.innerHTML = getText('paths.pickDefault', null, 'Scegli');
                    }
                });

                card.classList.remove('unselected-path');
                card.classList.add('selected-path');
                const activePill = document.getElementById(`path-pick-pill-${i}`);
                if (activePill) {
                    activePill.className = 'path-pick-pill w-full py-1.5 sm:py-2 rounded-xl bg-gradient-to-b from-[#9d2458] via-[#6b1d7e] to-[#3f0e56] border border-[#f6d68e] text-[9px] sm:text-[11px] font-display font-bold uppercase tracking-widest text-center text-[#fef9c3] shadow-[0_3px_0_rgba(5,2,12,0.85),0_0_16px_rgba(218,175,92,0.55)] transition-all shrink-0 pointer-events-none z-10';
                    activePill.innerHTML = `<i class="fa-solid fa-check"></i> ${getText('paths.pickSelected', null, 'Via Scelta')}`;
                }

                btnProceed.disabled = false;
                btnProceed.innerHTML = `<span>${getText('paths.confirmBtn', null, 'CONFERMA LA VIA')}</span> <i class="fa-solid fa-angles-right"></i>`;
                btnProceed.className = 'w-full max-w-[460px] min-h-[50px] sm:min-h-[58px] py-3 px-6 rounded-xl font-display font-black text-xs sm:text-sm uppercase tracking-widest text-slate-950 bg-gradient-to-r from-amber-300 via-yellow-400 to-amber-500 border-2 border-white shadow-[0_0_30px_rgba(251,191,36,0.78)] flex items-center justify-center gap-2 shrink-0 cursor-pointer transition-all active:scale-95 z-10';
            };
            container.appendChild(card);
        });

        document.getElementById('pathScreen').classList.remove('hidden');
        RunSaveSystem.saveCurrentRun('PATH_SELECTION');
    },

    confirmSelection() {
        if (!this.pendingPath) return;
        AudioEngine.playLevelUp();
        this.selectedId = this.pendingPath.id;
        if (Game.player) {
            Game.player.recalculateModifiers();
            if (Game.player.modifiers && Game.player.modifiers.dashMaxCharges > 1) {
                Game.player.dashCharges = Game.player.modifiers.dashMaxCharges;
                Game.player.dashCooldown = 0;
            }
        }
        if (typeof ShopSystem !== 'undefined' && this.pendingPath.defaultBranch) {
            ShopSystem.activeBranch = this.pendingPath.defaultBranch;
            ShopSystem.inspectedNode = `${this.pendingPath.defaultBranch}_root`;
        }
        if (typeof Haptics !== 'undefined') Haptics.rumble(90, 0.45, 0.72, false);
        document.getElementById('pathScreen').classList.add('hidden');
        this.proceedToShop();
    },

    proceedToShop() {
        Game.state = 'FLOOR_TRANSITION';
        window.prepareFloorScreen();
        ShopSystem.updateUI();
        document.getElementById('floorScreen').classList.remove('hidden');
        if (typeof RunSaveSystem !== 'undefined') RunSaveSystem.saveCurrentRun('FLOOR_TRANSITION');
    }
};

const RelicSystem = {
    allRelics: [
        { id: 'e2', name: getText('relics.items.e2.name'), desc: getText('relics.items.e2.desc'), rarity: "legendary", image: "icona_riciclo_magico.png", icon: "fa-recycle", apply: (p) => { p.modifiers.keepEssenceOnCombo = true; p.modifiers.totemCooldownMult = Math.max(0.40, (p.modifiers.totemCooldownMult || 1.0) - 0.15); if(p.syncRelicVisuals) p.syncRelicVisuals(); } },
        { id: 'l1', name: getText('relics.items.l1.name'), desc: getText('relics.items.l1.desc'), rarity: "legendary", image: "icona_follia_omicida.png", icon: "fa-skull", apply: (p) => { p.modifiers.critDmgMult += 0.40; p.modifiers.homicidalFrenzy = true; if(p.syncRelicVisuals) p.syncRelicVisuals(); } },
        { id: 'l5', name: getText('relics.items.l5.name'), desc: getText('relics.items.l5.desc'), rarity: "legendary", image: "icona_maestria_del_flow.png", icon: "fa-infinity", apply: (p) => { p.modifiers.flowMastery = true; p.modifiers.comboDecayRate *= 0.5; if(p.syncRelicVisuals) p.syncRelicVisuals(); } },
        { id: 'e6', name: getText('relics.items.e6.name'), desc: getText('relics.items.e6.desc'), rarity: "legendary", image: "icona_batteria_ioni.png", icon: "fa-battery-full", apply: (p) => { p.modifiers.shieldDurationAdd += 1.0; p.modifiers.ionBattery = true; if(p.syncRelicVisuals) p.syncRelicVisuals(); } },
        { id: 'e8', name: getText('relics.items.e8.name'), desc: getText('relics.items.e8.desc'), rarity: "legendary", image: "icona_patto_avaro.png", icon: "fa-sack-dollar", apply: (p) => { p.modifiers.miserPact = true; p.modifiers.critGold = true; p.modifiers.critGoldChance = 0.20; p.modifiers.critGoldCd = 1.5; if(p.syncRelicVisuals) p.syncRelicVisuals(); } },
        { id: 'l2', name: getText('relics.items.l2.name'), desc: getText('relics.items.l2.desc'), rarity: "legendary", image: "icona_lama_del_giudizio.png", icon: "fa-gavel", apply: (p) => { p.modifiers.executioner = true; if(p.syncRelicVisuals) p.syncRelicVisuals(); } },
        { id: 'l4', name: getText('relics.items.l4.name'), desc: getText('relics.items.l4.desc'), rarity: "legendary", image: "icona_sete_di_sangue_eterna.png", icon: "fa-droplet", apply: (p) => { p.modifiers.bloodthirst = true; if(p.syncRelicVisuals) p.syncRelicVisuals(); } },
        { id: 'e3', name: getText('relics.items.e3.name'), desc: getText('relics.items.e3.desc'), rarity: "legendary", image: "icona_passo_infernale.png", icon: "fa-fire-flame-curved", apply: (p) => { p.modifiers.fireTrail = true; p.modifiers.fireTrailDebuff = true; if(p.syncRelicVisuals) p.syncRelicVisuals(); } },
        { id: 'l7', name: getText('relics.items.l7.name'), desc: getText('relics.items.l7.desc'), rarity: "legendary", image: "icona_impatto_tonante.png", icon: "fa-bolt", apply: (p) => { p.modifiers.dashLightning = true; if(p.syncRelicVisuals) p.syncRelicVisuals(); } },
        { id: 'l6', name: getText('relics.items.l6.name'), desc: getText('relics.items.l6.desc'), rarity: "legendary", image: "icona_aegis_del_guardiano.png", icon: "fa-shield", apply: (p) => { p.modifiers.explosiveShield = true; if(p.syncRelicVisuals) p.syncRelicVisuals(); } },
        { id: 'l8', name: getText('relics.items.l8.name'), desc: getText('relics.items.l8.desc'), rarity: "legendary", image: "icona_specchio_giano.png", icon: "fa-clone", apply: (p) => { p.modifiers.janusMirror = true; if(p.syncRelicVisuals) p.syncRelicVisuals(); } },
        { id: 'l9', name: getText('relics.items.l9.name'), desc: getText('relics.items.l9.desc'), rarity: "legendary", image: "icona_eco_cinetico.png", icon: "fa-bolt-lightning", apply: (p) => { p.modifiers.kineticEcho = true; if(p.syncRelicVisuals) p.syncRelicVisuals(); } },
        { id: 'l10', name: getText('relics.items.l10.name'), desc: getText('relics.items.l10.desc'), rarity: "legendary", image: "icona_legame_monoliti.png", icon: "fa-link", apply: (p) => { p.modifiers.monolithTether = true; p.modifiers.totemDurationMult = (p.modifiers.totemDurationMult || 1.0) + 0.20; if(p.syncRelicVisuals) p.syncRelicVisuals(); } },
        { id: 'l11', name: getText('relics.items.l11.name'), desc: getText('relics.items.l11.desc'), rarity: "legendary", image: "icona_cuore_prismatico.png", icon: "fa-gem", apply: (p) => { p.modifiers.prismaticHeart = true; if(p.syncRelicVisuals) p.syncRelicVisuals(); } },
        { id: 'l12', name: getText('relics.items.l12.name'), desc: getText('relics.items.l12.desc'), rarity: "legendary", image: "icona_orbita_runica.png", icon: "fa-atom", apply: (p) => { p.modifiers.runicOrbs = true; if(p.syncRelicVisuals) p.syncRelicVisuals(); } },
        { id: 'l13', name: getText('relics.items.l13.name'), desc: getText('relics.items.l13.desc'), rarity: "legendary", image: "icona_impatto_esoterico.png", icon: "fa-burst", apply: (p) => { p.modifiers.esotericImpact = true; if(p.syncRelicVisuals) p.syncRelicVisuals(); } }
    ],
    getRandomRarity() {
        return 'legendary';
    },
    getBossRarity() {
        return 'legendary';
    },
    pickRelicFromPool(availablePool, targetRarity, preferHighTier = false) {
        if (!availablePool || availablePool.length === 0) return null;
        let poolForRarity = availablePool.filter(r => r.rarity === targetRarity);
        if (poolForRarity.length === 0 && preferHighTier) {
            const fallbackOrder = {
                legendary: ['epic', 'rare', 'common'],
                epic: ['legendary', 'rare', 'common'],
                rare: ['epic', 'legendary', 'common'],
                common: ['rare', 'epic', 'legendary']
            }[targetRarity] || [];
            for (let i = 0; i < fallbackOrder.length; i++) {
                poolForRarity = availablePool.filter(r => r.rarity === fallbackOrder[i]);
                if (poolForRarity.length > 0) break;
            }
        }
        if (poolForRarity.length === 0) poolForRarity = availablePool;
        return poolForRarity[Math.floor(Math.random() * poolForRarity.length)];
    },
    getChoices(isBossReward = (typeof Game !== 'undefined' && !!Game.isBossFloor)) {
        let choices = [];
        // Filtra via le reliquie che il giocatore possiede già (Senza allocare funzioni in RAM)
        let availablePool = [];
        for (let i = 0; i < this.allRelics.length; i++) {
            let r = this.allRelics[i];
            let hasRelic = false;
            for (let j = 0; j < Game.player.relics.length; j++) {
                if (Game.player.relics[j].id === r.id) { hasRelic = true; break; }
            }
            if (!hasRelic) availablePool.push(r);
        }

        if (availablePool.length === 0) return [];

        for (let i = 0; i < 3; i++) {
            if (availablePool.length === 0) break;
            let targetRarity = isBossReward ? this.getBossRarity(Game.floor, i) : this.getRandomRarity();
            let selectedRelic = this.pickRelicFromPool(availablePool, targetRarity, isBossReward);
            choices.push(selectedRelic);
            availablePool = availablePool.filter(r => r.id !== selectedRelic.id);
        }
        for (let i = choices.length - 1; i > 0; i--) {
            let j = Math.floor(Math.random() * (i + 1));
            let tmp = choices[i]; choices[i] = choices[j]; choices[j] = tmp;
        }
        return choices;
    },
    hasReforged: false,
    hasRerolled: false,
    rerollCost: 20,
    selectedForReforge: null,
    currentChoices: [],
    selectedMainRelic: null,

    _updateRerollButton() {
        const btn = document.getElementById('btn-reroll-relics');
        const lbl = document.getElementById('btn-reroll-relics-label');
        if (!btn) return;
        const ownedIds = new Set((Game.player && Game.player.relics ? Game.player.relics : []).map(r => r.id));
        const shownIds = new Set((this.currentChoices || []).map(r => r.id));
        const freshRemaining = this.allRelics.filter(r => !ownedIds.has(r.id) && !shownIds.has(r.id)).length;
        const canReroll = !this.hasRerolled && (Game.coins >= this.rerollCost) && freshRemaining > 0;
        btn.disabled = !canReroll;
        if (lbl) lbl.innerText = this.hasRerolled ? getText('relics.rerollDone', null, 'FATTO') : String(this.rerollCost);
        btn.className = canReroll
            ? 'px-2 sm:px-2.5 py-1.5 rounded-lg bg-amber-950/85 hover:bg-amber-900/90 border border-yellow-400/80 text-yellow-200 font-black text-[10px] sm:text-xs uppercase tracking-wider flex items-center gap-1 shadow-[0_0_12px_rgba(250,204,21,0.35)] transition active:scale-95 cursor-pointer shrink-0'
            : 'px-2 sm:px-2.5 py-1.5 rounded-lg bg-slate-900/70 border border-slate-700 text-gray-500 font-black text-[10px] sm:text-xs uppercase tracking-wider flex items-center gap-1 opacity-55 cursor-not-allowed shrink-0';
    },

    _clearReforgeTimers() {
        if (this._reforgeTimers) {
            for (let i = 0; i < this._reforgeTimers.length; i++) clearTimeout(this._reforgeTimers[i]);
            this._reforgeTimers.length = 0;
        }
    },

    rerollChoices() {
        this._clearReforgeTimers();
        if (this.hasRerolled || Game.coins < this.rerollCost) return;
        const ownedIds = new Set((Game.player && Game.player.relics ? Game.player.relics : []).map(r => r.id));
        const prevIds = new Set((this.currentChoices || []).map(r => r.id));
        let freshPool = this.allRelics.filter(r => !ownedIds.has(r.id) && !prevIds.has(r.id));
        if (freshPool.length === 0) return;

        Game.coins -= this.rerollCost;
        if (UI && UI.els && UI.els.coins) UI.els.coins.innerText = Game.coins;
        this.hasRerolled = true;
        AudioEngine.playRelicDrop();
        const newChoices = [];
        for (let i = 0; i < 3 && freshPool.length > 0; i++) {
            const idx = Math.floor(Math.random() * freshPool.length);
            newChoices.push(freshPool.splice(idx, 1)[0]);
        }
        if (newChoices.length < 3) {
            let fallback = this.allRelics.filter(r => !ownedIds.has(r.id) && !newChoices.some(c => c.id === r.id));
            while (newChoices.length < 3 && fallback.length > 0) {
                const idx = Math.floor(Math.random() * fallback.length);
                newChoices.push(fallback.splice(idx, 1)[0]);
            }
        }
        this.showChoices(newChoices.map(r => r.id), this.hasReforged, true);
    },

    showChoices(savedChoiceIds = null, savedHasReforged = false, savedHasRerolled = false) {
        this._clearReforgeTimers();
        this.hasReforged = !!savedHasReforged;
        this.hasRerolled = !!savedHasRerolled;
        this.selectedForReforge = null;
        this.selectedMainRelic = null;
        let restored = Array.isArray(savedChoiceIds)
            ? savedChoiceIds.map(id => this.allRelics.find(r => r.id === id)).filter(Boolean)
            : [];
        this.currentChoices = restored.length > 0 ? restored : this.getChoices(!!Game.isBossFloor);

        const subEl = document.getElementById('relic-screen-subtitle');
        if (subEl) {
            if (Game.isBossFloor) {
                subEl.innerText = getText('relics.subtitleBoss', { floor: Game.floor }, `Bottino Boss (P.${Game.floor}): Scegli 1 Reliquia Leggendaria`);
                subEl.className = "text-[9px] sm:text-[11px] text-amber-300/95 font-bold uppercase tracking-widest m-0 mt-0.5 truncate";
            } else {
                subEl.innerText = getText('relics.subtitleStandard', null, "Affina la tua build con un artefatto Leggendario");
                subEl.className = "text-[9px] sm:text-[11px] text-amber-300/85 font-bold uppercase tracking-widest m-0 mt-0.5 truncate";
            }
        }
        this._updateRerollButton();

        const container = document.getElementById('relicCardsContainer');
        container.innerHTML = '';

        const reforgeSection = document.getElementById('reforgeSection');
        const btnProceed = document.getElementById('btn-proceed-relic');
        const statusBadge = document.getElementById('reforge-status-badge');

        if (Game.player.relics.length > 0 && this.hasReforged) {
            reforgeSection.classList.remove('hidden');
            reforgeSection.style.display = 'flex';
            document.getElementById('reforge-icon-default').classList.remove('hidden');
            document.getElementById('reforge-icon-img').classList.add('hidden');
            document.getElementById('reforge-overlay').classList.add('hidden');
            if (statusBadge) {
                statusBadge.innerText = getText('relics.reforge.statusDone', null, "Completata");
                statusBadge.className = "text-[9px] sm:text-[10px] font-bold text-green-400 bg-green-950/60 px-2 py-0.5 rounded-md border border-green-500/40 uppercase tracking-wider";
            }
            let btnDo = document.getElementById('btn-do-reforge');
            btnDo.disabled = true;
            btnDo.onclick = null;
            btnDo.className = "btn-cyber px-3 py-2.5 text-[10px] sm:text-xs text-gray-500 border-gray-700 opacity-50 cursor-not-allowed shrink-0";
            btnDo.innerHTML = `<i class="fa-solid fa-check"></i> ${getText('relics.reforge.btnDone', null, 'Fatto')}`;
            let descTitle = document.getElementById('reforge-desc-title');
            let descText = document.getElementById('reforge-desc-text');
            descTitle.innerText = getText('relics.reforge.titleUsed', null, "Forgia già utilizzata");
            descTitle.className = "text-xs sm:text-sm text-gray-300 font-black uppercase tracking-wide truncate m-0";
            descText.innerText = getText('relics.reforge.descUsed', null, "Hai già riforgiato una reliquia in questo piano.");
            descText.className = "text-[10px] sm:text-xs text-gray-400 mt-0.5 leading-snug font-bold";
            descText.classList.remove('hidden');
            let btnSel = document.getElementById('btn-select-reforge');
            btnSel.style.boxShadow = '';
            btnSel.className = "w-16 h-16 sm:w-[72px] sm:h-[72px] rounded-xl border-2 border-dashed border-gray-700 flex items-center justify-center bg-slate-950/70 opacity-60 cursor-not-allowed shrink-0 relative overflow-hidden";
            btnSel.onclick = null;
        } else if (Game.player.relics.length > 0) {
            reforgeSection.classList.remove('hidden');
            reforgeSection.style.display = 'flex';
            document.getElementById('reforge-icon-default').classList.remove('hidden');
            document.getElementById('reforge-icon-img').classList.add('hidden');
            document.getElementById('reforge-overlay').classList.add('hidden');

            if (statusBadge) {
                statusBadge.innerText = getText('relics.reforge.statusAvailable', null, "1 Uso Disponibile");
                statusBadge.className = "text-[9px] sm:text-[10px] font-bold text-purple-300 bg-purple-950/60 px-2 py-0.5 rounded-md border border-purple-500/40 uppercase tracking-wider";
            }

            let btnDo = document.getElementById('btn-do-reforge');
            btnDo.disabled = false;
            btnDo.className = "btn-cyber box-glow-purple px-3 sm:px-4 py-3 text-[10px] sm:text-xs text-purple-300 border-purple-500/60 shrink-0";
            btnDo.innerHTML = `<i class="fa-solid fa-repeat"></i> ${getText('relics.reforge.btnChoose', null, 'Scegli')}`;
            btnDo.onclick = () => RelicSystem.openReforgeModal();

            let descTitle = document.getElementById('reforge-desc-title');
            let descText = document.getElementById('reforge-desc-text');
            descTitle.innerText = getText('relics.reforge.titleAvailable', null, "Scambia una Leggendaria");
            descTitle.className = "text-xs sm:text-sm text-white font-black uppercase tracking-wide truncate m-0";
            descText.innerText = getText('relics.reforge.descAvailable', null, "Sacrifica una Leggendaria che non si sposa col tuo Albero per ottenerne una nuova.");
            descText.className = "text-[10px] sm:text-xs text-gray-400 mt-0.5 leading-snug font-bold";
            descText.classList.remove('hidden');

            let btnSel = document.getElementById('btn-select-reforge');
            btnSel.style.boxShadow = '';
            btnSel.className = "w-16 h-16 sm:w-[72px] sm:h-[72px] rounded-xl border-2 border-dashed border-purple-400/80 hover:border-white flex items-center justify-center bg-slate-950 shadow-[0_0_18px_rgba(168,85,247,0.38)] transition-all active:scale-95 group relative overflow-hidden shrink-0";
            btnSel.onclick = () => RelicSystem.openReforgeModal();
        } else {
            reforgeSection.classList.remove('hidden');
            reforgeSection.style.display = 'flex';
            document.getElementById('reforge-icon-default').classList.remove('hidden');
            document.getElementById('reforge-icon-img').classList.add('hidden');
            document.getElementById('reforge-overlay').classList.add('hidden');
            if (statusBadge) {
                statusBadge.innerText = getText('relics.reforge.statusNeedRelic', null, "Richiede 1 Reliquia");
                statusBadge.className = "text-[9px] sm:text-[10px] font-bold text-gray-400 bg-slate-900/90 px-2.5 py-0.5 rounded-md border border-gray-700 uppercase tracking-wider";
            }
            let btnDo = document.getElementById('btn-do-reforge');
            btnDo.disabled = true;
            btnDo.className = "btn-cyber px-3.5 py-3 text-[10px] sm:text-xs text-gray-500 border-gray-700/80 bg-slate-900/60 opacity-60 cursor-not-allowed shrink-0";
            btnDo.innerHTML = `<i class="fa-solid fa-lock"></i> ${getText('relics.reforge.btnLocked', null, 'Bloccata')}`;
            btnDo.onclick = null;
            let descTitle = document.getElementById('reforge-desc-title');
            let descText = document.getElementById('reforge-desc-text');
            descTitle.innerText = getText('relics.reforge.titleEmpty', null, "Inventario Reliquie Vuoto");
            descTitle.className = "text-xs sm:text-sm text-gray-300 font-black uppercase tracking-wide truncate m-0";
            descText.innerText = getText('relics.reforge.descEmpty', null, "Scegli la tua prima reliquia qui sopra per attivare la Forgia nei prossimi piani.");
            descText.className = "text-[10px] sm:text-xs text-gray-400 mt-1 leading-snug font-bold";
            let btnSel = document.getElementById('btn-select-reforge');
            btnSel.style.boxShadow = '';
            btnSel.className = "w-16 h-16 sm:w-[72px] sm:h-[72px] rounded-xl border-2 border-dashed border-gray-700 flex items-center justify-center bg-slate-950/70 opacity-60 cursor-not-allowed shrink-0 relative overflow-hidden";
            btnSel.onclick = null;
            reforgeSection.style.display = 'flex';
        }

        if (this.currentChoices.length === 0 && Game.player.relics.length === 0) {
            this.proceedToNextFloor(true);
            return;
        }

        const relicCountEl = document.getElementById('relic-screen-count');
        if (relicCountEl) relicCountEl.innerText = Game.player.relics.length;

        if (this.currentChoices.length === 0) {
            btnProceed.disabled = false;
            btnProceed.innerHTML = `<span>${getText('relics.proceedNextBtn', null, 'PROCEDI AL PROSSIMO PIANO')}</span> <i class="fa-solid fa-bolt"></i>`;
            btnProceed.className = "w-full min-h-[56px] sm:min-h-[60px] py-3.5 sm:py-4 px-6 rounded-xl font-display font-black text-xs sm:text-sm uppercase tracking-widest text-slate-950 bg-gradient-to-r from-cyan-300 via-sky-400 to-blue-500 border-2 border-white shadow-[0_0_25px_rgba(56,189,248,0.7)] flex items-center justify-center gap-2 shrink-0 cursor-pointer transition-all active:scale-95";
        } else {
            btnProceed.disabled = true;
            btnProceed.innerHTML = `<i class="fa-solid fa-hand-pointer opacity-70"></i> <span>${getText('relics.selectBtn', null, 'SELEZIONA UNA RELIQUIA')}</span>`;
            btnProceed.className = "w-full min-h-[56px] sm:min-h-[60px] py-3.5 sm:py-4 px-6 rounded-xl font-display font-black text-xs sm:text-sm uppercase tracking-widest text-gray-400 bg-slate-950/90 border-2 border-gray-700/80 flex items-center justify-center gap-2 shrink-0 cursor-not-allowed";
        }
        for (let i = 0; i < this.currentChoices.length; i++) {
            let relic = this.currentChoices[i];

            let rPal = {
                bgTop: 'rgba(20, 83, 45, 0.76)', bgBot: 'rgba(6, 46, 22, 0.94)',
                border: 'rgba(74, 222, 128, 0.72)', glow: 'rgba(34, 197, 94, 0.32)', main: '#22c55e',
                badgeClass: 'bg-green-950/90 text-green-300 border-green-400/65 shadow-[0_0_10px_rgba(34,197,94,0.35)]',
                iconBorder: 'border-green-400/80', titleCol: 'text-green-200',
                fallbackIcon: 'fa-gem', rarityLabel: getText('relics.rarities.common', null, 'COMUNE')
            };
            if (relic.rarity === 'rare') {
                rPal = {
                    bgTop: 'rgba(30, 58, 138, 0.80)', bgBot: 'rgba(12, 28, 78, 0.95)',
                    border: 'rgba(96, 165, 250, 0.76)', glow: 'rgba(59, 130, 246, 0.36)', main: '#3b82f6',
                    badgeClass: 'bg-blue-950/90 text-blue-200 border-blue-400/70 shadow-[0_0_10px_rgba(59,130,246,0.4)]',
                    iconBorder: 'border-blue-400/85', titleCol: 'text-blue-200',
                    fallbackIcon: 'fa-shield-halved', rarityLabel: getText('relics.rarities.rare', null, 'RARA')
                };
            } else if (relic.rarity === 'epic') {
                rPal = {
                    bgTop: 'rgba(88, 28, 135, 0.82)', bgBot: 'rgba(42, 10, 74, 0.95)',
                    border: 'rgba(192, 132, 252, 0.80)', glow: 'rgba(168, 85, 247, 0.40)', main: '#a855f7',
                    badgeClass: 'bg-purple-950/90 text-purple-200 border-purple-400/75 shadow-[0_0_12px_rgba(168,85,247,0.45)]',
                    iconBorder: 'border-purple-400/85', titleCol: 'text-purple-200',
                    fallbackIcon: 'fa-eye', rarityLabel: getText('relics.rarities.epic', null, 'EPICA')
                };
            } else if (relic.rarity === 'legendary') {
                rPal = {
                    bgTop: 'rgba(120, 53, 15, 0.85)', bgBot: 'rgba(62, 22, 6, 0.96)',
                    border: 'rgba(251, 191, 36, 0.88)', glow: 'rgba(245, 158, 11, 0.46)', main: '#fbbf24',
                    badgeClass: 'bg-amber-950/90 text-amber-200 border-amber-400/80 shadow-[0_0_14px_rgba(251,191,36,0.5)]',
                    iconBorder: 'border-amber-400/90', titleCol: 'text-amber-200',
                    fallbackIcon: 'fa-crown', rarityLabel: getText('relics.rarities.legendary', null, 'LEGGENDARIA')
                };
            }

            let iconClass = relic.icon || rPal.fallbackIcon;
            let card = document.createElement('div');
            card.id = `main-relic-card-${i}`;
            card.className = `relic-card stagger-enter flex flex-col items-center justify-between p-2.5 sm:p-3 cursor-pointer relative overflow-hidden`;
            card.style.animationDelay = `${i * 90}ms`;
            card.style.setProperty('--r-bg-top', rPal.bgTop);
            card.style.setProperty('--r-bg-bot', rPal.bgBot);
            card.style.setProperty('--r-border', rPal.border);
            card.style.setProperty('--r-glow', rPal.glow);
            card.style.setProperty('--r-main', rPal.main);

            card.innerHTML = `
                <span class="relic-rarity-badge text-[8px] sm:text-[9px] font-black uppercase tracking-widest px-2.5 py-0.5 rounded-full border ${rPal.badgeClass} pointer-events-none relative z-10 shrink-0">${rPal.rarityLabel}</span>
                <div class="relic-icon-frame relative flex justify-center items-center my-2 w-16 h-16 sm:w-[92px] sm:h-[92px] shrink-0 bg-slate-950 border-2 ${rPal.iconBorder} overflow-hidden pointer-events-none z-10">
                    <div class="absolute inset-0 opacity-45 pointer-events-none" style="background: radial-gradient(circle at center, ${rPal.main} 0%, transparent 72%);"></div>
                    <img src="${relic.image}" alt="${relic.name}" onload="this.nextElementSibling.style.display='none';" onerror="window.handleRelicImgError(this, false)" class="w-full h-full object-cover relative z-10">
                    <i class="fa-solid ${iconClass} text-3xl sm:text-4xl opacity-95 relative z-10" style="display:none; color:${rPal.main};"></i>
                </div>
                <h3 class="relic-card-title text-[11px] sm:text-sm font-display font-black ${rPal.titleCol} text-center uppercase tracking-wider leading-tight min-h-[2.4em] flex items-center justify-center m-0 drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)] pointer-events-none relative z-10 shrink-0">${relic.name}</h3>
                <div class="relic-desc-box flex-1 w-full bg-slate-950/90 border border-white/15 rounded-lg px-2 py-2 my-1.5 min-h-[64px] sm:min-h-[72px] flex items-center justify-center pointer-events-none z-10">
                    <p class="text-[9.5px] sm:text-xs font-bold text-center leading-snug text-gray-100 m-0">${relic.desc}</p>
                </div>
                <div id="relic-pick-pill-${i}" class="w-full py-1.5 rounded-lg bg-slate-900/90 border border-white/20 text-[8.5px] sm:text-[10px] font-black uppercase tracking-widest text-center text-gray-200 transition-all shrink-0 pointer-events-none z-10">
                    ${getText('relics.pickDefault', null, 'Scegli')}
                </div>
            `;

            card.onclick = () => {
                AudioEngine.playHover();
                this.selectedMainRelic = relic;

                for (let j = 0; j < this.currentChoices.length; j++) {
                    let c = document.getElementById(`main-relic-card-${j}`);
                    let pill = document.getElementById(`relic-pick-pill-${j}`);
                    if (c) {
                        c.classList.remove('selected-relic');
                        c.classList.add('opacity-55');
                    }
                    if (pill) {
                        pill.className = "w-full py-1.5 rounded-lg bg-slate-900/90 border border-white/20 text-[8.5px] sm:text-[10px] font-black uppercase tracking-widest text-center text-gray-300 transition-all shrink-0 pointer-events-none z-10";
                        pill.innerHTML = getText('relics.pickDefault', null, "Scegli");
                    }
                }

                card.classList.remove('opacity-55');
                card.classList.add('selected-relic');
                let activePill = document.getElementById(`relic-pick-pill-${i}`);
                if (activePill) {
                    activePill.className = "w-full py-1.5 rounded-lg bg-gradient-to-b from-[#9d2458] via-[#6b1d7e] to-[#3f0e56] border border-[#f6d68e] text-[8.5px] sm:text-[10px] font-bold uppercase tracking-widest text-center text-[#fef9c3] shadow-[0_3px_0_rgba(5,2,12,0.85),0_0_14px_rgba(218,175,92,0.55)] transition-all shrink-0 pointer-events-none z-10";
                    activePill.innerHTML = `<i class="fa-solid fa-check"></i> ${getText('relics.pickSelected', null, 'Scelta')}`;
                }

                btnProceed.disabled = false;
                btnProceed.innerHTML = `<span>${getText('relics.confirmProceedBtn', null, 'CONFERMA E PROCEDI')}</span> <i class="fa-solid fa-angles-right"></i>`;
                btnProceed.className = "w-full min-h-[56px] sm:min-h-[60px] py-3.5 sm:py-4 px-6 rounded-xl font-display font-black text-xs sm:text-sm uppercase tracking-widest text-slate-950 bg-gradient-to-r from-amber-300 via-yellow-400 to-amber-500 border-2 border-white shadow-[0_0_28px_rgba(251,191,36,0.75)] flex items-center justify-center gap-2 shrink-0 cursor-pointer transition-all active:scale-95";
            };
            container.appendChild(card);
        }

        document.getElementById('relicScreen').classList.remove('hidden');
        RunSaveSystem.saveCurrentRun('RELIC_SELECTION');
        if (typeof TutorialSystem !== 'undefined') TutorialSystem.onEvent('relics');
    },

    openReforgeModal() {
        if (this.hasReforged) return;
        AudioEngine.playClick();
        const grid = document.getElementById('reforgeSelectGrid');
        grid.innerHTML = '';

        this.tempSelectedForReforge = null;

        const btnConfirm = document.getElementById('btn-confirm-sacrifice');
        btnConfirm.disabled = true;
        btnConfirm.className = "btn-cyber glass-panel flex-1 min-h-[48px] sm:min-h-[52px] py-3 rounded-xl text-xs sm:text-sm font-bold text-purple-300 uppercase tracking-widest opacity-50 cursor-not-allowed grayscale";

        const modalName = document.getElementById('reforge-modal-name');
        const modalDesc = document.getElementById('reforge-modal-desc');
        modalName.innerText = getText('relics.reforge.modalNoneTitle', null, "NESSUNA SELEZIONE");
        modalName.className = "text-xs sm:text-sm font-black text-gray-400 uppercase tracking-widest mb-1";
        modalDesc.innerText = getText('relics.reforge.modalNoneDesc', null, "Tocca un'icona qui sopra per visualizzarne l'effetto.");
        modalDesc.className = "text-[11px] sm:text-xs text-gray-500 font-bold leading-snug m-0";

        Game.player.relics.forEach((relic, index) => {
            let colorClass = relic.rarity === 'legendary' ? 'border-amber-400 shadow-[3px_3px_0px_#78350f]' :
                             relic.rarity === 'epic' ? 'border-purple-400 shadow-[3px_3px_0px_#581c87]' :
                             relic.rarity === 'rare' ? 'border-blue-400 shadow-[3px_3px_0px_#1e3a8a]' : 'border-green-400 shadow-[3px_3px_0px_#14532d]';

            let textColor = relic.rarity === 'legendary' ? 'text-amber-400' :
                            relic.rarity === 'epic' ? 'text-purple-400' :
                            relic.rarity === 'rare' ? 'text-blue-400' : 'text-green-400';

            let imgBox = document.createElement('div');
            imgBox.id = `reforge-choice-${index}`;
           imgBox.className = `w-11 h-11 sm:w-13 sm:h-13 aspect-square rounded-lg border-2 bg-slate-950 ${colorClass} overflow-hidden cursor-pointer transition-all relative flex items-center justify-center shrink-0`;
            imgBox.innerHTML = `<img src="${relic.image}" class="w-full h-full object-cover" onerror="window.handleRelicImgError(this, false)"><i class="fa-solid ${relic.icon || 'fa-gem'} text-2xl ${textColor}" style="display:none;"></i>`;

            const showDetails = () => {
                const guaranteeHint = relic.rarity === 'legendary'
                    ? getText('relics.reforge.hintLegendary', null, 'Trasmuta in una nuova Leggendaria')
                    : (relic.rarity === 'epic'
                        ? getText('relics.reforge.hintEpic', null, 'Garantita: Epica (35% Leggendaria!)')
                        : (relic.rarity === 'rare'
                            ? getText('relics.reforge.hintRare', null, 'Garantita: Rara (35% Epica!)')
                            : getText('relics.reforge.hintCommon', null, 'Garantita: Comune (35% Rara!)')));
                modalName.innerText = `${relic.name} · ${guaranteeHint}`;
                modalName.className = `text-xs sm:text-sm font-black uppercase tracking-wide mb-1 truncate max-w-full ${textColor}`;
                modalDesc.innerText = relic.desc;
                modalDesc.className = "text-[11px] sm:text-xs text-white font-bold leading-snug m-0 line-clamp-3 overflow-hidden";
            };

            imgBox.onmouseenter = showDetails;

            imgBox.onclick = () => {
                AudioEngine.playClick();
                this.tempSelectedForReforge = { relic, index };
                showDetails();

                Game.player.relics.forEach((_, j) => {
                    let box = document.getElementById(`reforge-choice-${j}`);
                    if (box) {
                        if (j === index) {
                            box.classList.remove('opacity-40');
                            box.classList.add('border-white', 'shadow-[0_0_15px_rgba(168,85,247,0.9)]');
                        } else {
                            box.classList.remove('border-white', 'shadow-[0_0_15px_rgba(168,85,247,0.9)]');
                            box.classList.add('opacity-40');
                        }
                    }
                });

                btnConfirm.disabled = false;
                btnConfirm.className = "flex-1 min-h-[48px] sm:min-h-[52px] py-3 rounded-xl font-display font-black text-xs sm:text-sm text-slate-950 bg-gradient-to-r from-purple-300 via-fuchsia-400 to-purple-500 border-2 border-white shadow-[0_0_22px_rgba(168,85,247,0.75)] uppercase tracking-widest cursor-pointer transition-all active:scale-95";
            };

            grid.appendChild(imgBox);
        });
        UIManager.showModal('reforgeSelectModal');
    },

    confirmSacrificeSelection() {
        if (!this.tempSelectedForReforge) return;
        this.selectedForReforge = this.tempSelectedForReforge;
        UIManager.hideModal('reforgeSelectModal');

        this.executeReforge();
    },

    rollReforgeOutcome(availablePool, sacrificedRarity) {
        if (!availablePool || availablePool.length === 0) return { relic: null, isUpgrade: false };
        const rarityOrder = ['common', 'rare', 'epic', 'legendary'];
        const baseIdx = Math.max(0, rarityOrder.indexOf(sacrificedRarity || 'common'));
        const didRollUpgrade = (baseIdx < rarityOrder.length - 1) && (Math.random() < 0.35);
        const targetIdx = didRollUpgrade ? (baseIdx + 1) : baseIdx;

        let poolForRarity = availablePool.filter(r => r.rarity === rarityOrder[targetIdx]);
        if (poolForRarity.length === 0) {
            for (let k = targetIdx + 1; k < rarityOrder.length; k++) {
                poolForRarity = availablePool.filter(r => r.rarity === rarityOrder[k]);
                if (poolForRarity.length > 0) break;
            }
        }
        if (poolForRarity.length === 0) {
            for (let k = targetIdx - 1; k >= baseIdx; k--) {
                poolForRarity = availablePool.filter(r => r.rarity === rarityOrder[k]);
                if (poolForRarity.length > 0) break;
            }
        }
        if (poolForRarity.length === 0) {
            for (let k = baseIdx - 1; k >= 0; k--) {
                poolForRarity = availablePool.filter(r => r.rarity === rarityOrder[k]);
                if (poolForRarity.length > 0) break;
            }
        }
        if (poolForRarity.length === 0) poolForRarity = availablePool;

        const chosen = poolForRarity[Math.floor(Math.random() * poolForRarity.length)];
        const chosenIdx = Math.max(0, rarityOrder.indexOf(chosen.rarity));
        return { relic: chosen, isUpgrade: chosenIdx > baseIdx };
    },

    executeReforge() {
        if (this.hasReforged || !this.selectedForReforge) return;
        let sacrificedRelic = this.selectedForReforge.relic;
        let sacrificedRelicId = sacrificedRelic.id;
        let sacrificedRarity = sacrificedRelic.rarity || 'common';

        let availablePool = this.allRelics.filter(r =>
            !Game.player.relics.some(pr => pr.id === r.id) &&
            !this.currentChoices.some(c => c.id === r.id) &&
            r.id !== sacrificedRelicId
        );
        if (availablePool.length === 0) {
            const noRelicMsg = getText('relics.reforge.noRelicAvailable', null, "NESSUNA RELIQUIA DISPONIBILE");
            const descTitle = document.getElementById('reforge-desc-title');
            const descText = document.getElementById('reforge-desc-text');
            if (descTitle) {
                descTitle.innerText = noRelicMsg;
                descTitle.className = "text-xs sm:text-sm font-black uppercase tracking-wide truncate m-0 text-rose-400";
            }
            if (descText) {
                descText.innerText = getText('relics.reforge.allOwnedHint', null, "Hai già ottenuto tutte le reliquie disponibili.");
                descText.className = "text-[10px] sm:text-xs text-rose-200/80 mt-0.5 leading-snug font-bold";
            }
            return;
        }

        this._clearReforgeTimers();
        this.hasReforged = true;

        AudioEngine.playShoot('explosive_arrow');
        Game.addTrauma(0.5);

        const statusBadge = document.getElementById('reforge-status-badge');
        if (statusBadge) {
            statusBadge.innerText = getText('relics.reforge.statusDone', null, "Completata");
            statusBadge.className = "text-[9px] sm:text-[10px] font-bold text-green-400 bg-green-950/60 px-2 py-0.5 rounded-md border border-green-500/40 uppercase tracking-wider";
        }

        let btnDo = document.getElementById('btn-do-reforge');
        btnDo.disabled = true;
        btnDo.onclick = null;
        btnDo.className = "btn-cyber px-3 py-2.5 text-[10px] sm:text-xs text-gray-500 border-gray-700 opacity-50 cursor-not-allowed shrink-0";
        btnDo.innerHTML = `<i class="fa-solid fa-check"></i> ${getText('relics.reforge.btnDone', null, 'Fatto')}`;

        let btnSel = document.getElementById('btn-select-reforge');
        btnSel.onclick = null;
        document.getElementById('reforge-overlay').classList.add('hidden');

        Game.player.relics.splice(this.selectedForReforge.index, 1);
        Game.player.recalculateModifiers();

        const outcome = this.rollReforgeOutcome(availablePool, sacrificedRarity);
        let newRelic = outcome.relic;
        let isUpgrade = outcome.isUpgrade;

        if (newRelic) {
            newRelic.apply(Game.player);
            Game.player.relics.push(newRelic);
            RunSaveSystem.saveCurrentRun('RELIC_SELECTION');

            document.getElementById('reforge-icon-default').classList.add('hidden');
            let imgEl = document.getElementById('reforge-icon-img');
            delete imgEl.dataset.fb;
            imgEl.src = newRelic.image;
            imgEl.classList.remove('hidden');

            btnSel.classList.add('anim-reforge');
            if (!this._reforgeTimers) this._reforgeTimers = [];

            this._reforgeTimers.push(setTimeout(() => {
                if (!Game.player || Game.state !== 'RELIC_SELECTION') return;
                let colorGlow = newRelic.rarity === 'legendary' ? '#fbbf24' :
                                newRelic.rarity === 'epic' ? '#a855f7' :
                                newRelic.rarity === 'rare' ? '#3b82f6' : '#22c55e';

                let borderColor = newRelic.rarity === 'legendary' ? 'border-amber-400' :
                                  newRelic.rarity === 'epic' ? 'border-purple-400' :
                                  newRelic.rarity === 'rare' ? 'border-blue-400' : 'border-green-400';

                btnSel.className = `w-16 h-16 sm:w-[72px] sm:h-[72px] rounded-xl border-2 border-solid ${borderColor} flex items-center justify-center bg-slate-950 shrink-0 relative overflow-hidden`;
                btnSel.style.boxShadow = `0 0 18px ${colorGlow}`;

                let descTitle = document.getElementById('reforge-desc-title');
                let descText = document.getElementById('reforge-desc-text');

                let titleColor = newRelic.rarity === 'legendary' ? 'text-amber-400' :
                                 newRelic.rarity === 'epic' ? 'text-purple-400' :
                                 newRelic.rarity === 'rare' ? 'text-blue-400' : 'text-green-400';

                let prefixLabel = isUpgrade
                    ? `<span class="text-amber-300 text-[10px]">${getText('relics.reforge.resultUpgradePrefix', null, 'GRADO SUPERIORE!')}</span> `
                    : `<span class="text-white/70 text-[10px]">${getText('relics.reforge.resultNormalPrefix', null, 'OTTENUTA:')}</span> `;
                descTitle.innerHTML = `${prefixLabel}<span class="${titleColor}">${newRelic.name.toUpperCase()}</span>`;
                descTitle.className = "text-xs sm:text-sm font-black uppercase tracking-wide truncate m-0";
                descText.innerText = newRelic.desc;
                descText.className = "text-[10px] sm:text-xs text-gray-200 mt-0.5 leading-snug font-bold";

                const relicCountEl = document.getElementById('relic-screen-count');
                if (relicCountEl) relicCountEl.innerText = Game.player.relics.length;
                if (isUpgrade) {
                    Game.getFloatingText().spawn(Game.player.x, Game.player.y + 32, getText('combat.criticalReforge', null, "RIFORGIA CRITICA!"), '#fbbf24', 34, true);
                }
                AudioEngine.playRelicDrop();
                for(let i=0; i<20; i++) Game.getParticle().spawn(Game.player.x, 20, Game.player.y, SharedMat.spriteLevel, 'spark');
            }, 250));

            this._reforgeTimers.push(setTimeout(() => {
                btnSel.classList.remove('anim-reforge');
            }, 600));
        }
    },

 proceedToNextFloor(forceSkip = false) {
        if (!this.selectedMainRelic && !forceSkip && this.currentChoices.length > 0) return;
        this._clearReforgeTimers();
        AudioEngine.playClick();

        if (this.selectedMainRelic) {
            this.selectedMainRelic.apply(Game.player);
            Game.player.relics.push(this.selectedMainRelic);
            Haptics.rumble(90, 0.40, 0.70, false);
        }

        document.getElementById('relicScreen').classList.add('hidden');
        if (typeof TutorialSystem !== 'undefined') TutorialSystem.hideTransient(['relics']);

        // Passa direttamente allo Shop (l'animazione è già avvenuta sotto il portale)
        Game.state = 'FLOOR_TRANSITION';
        window.prepareFloorScreen();
        ShopSystem.updateUI();
        document.getElementById('floorScreen').classList.remove('hidden');
    }

};

const DropBanner = {
    DISPLAY_DURATION_MS: 3000,
    EXIT_DURATION_MS: 380,
    QUEUE_GAP_MS: 140,
    _els: null,
    _queue: [],
    _active: false,
    _playToken: 0,
    _hideTimer: null,
    _cleanupTimer: null,
    _nextTimer: null,
    _purpleCrystalSvg: `
        <svg class="drop-banner-crystal-svg" viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
            <defs>
                <radialGradient id="dbCryAura" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stop-color="#f0abfc" stop-opacity="0.72"/>
                    <stop offset="55%" stop-color="#a855f7" stop-opacity="0.26"/>
                    <stop offset="100%" stop-color="#581c87" stop-opacity="0"/>
                </radialGradient>
                <linearGradient id="dbCryMain" x1="20%" y1="5%" x2="80%" y2="95%">
                    <stop offset="0%" stop-color="#fdf4ff"/>
                    <stop offset="30%" stop-color="#e879f9"/>
                    <stop offset="68%" stop-color="#9333ea"/>
                    <stop offset="100%" stop-color="#4c1d95"/>
                </linearGradient>
                <linearGradient id="dbCryLight" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stop-color="#ffffff" stop-opacity="0.95"/>
                    <stop offset="55%" stop-color="#f0abfc" stop-opacity="0.75"/>
                    <stop offset="100%" stop-color="#c084fc" stop-opacity="0.25"/>
                </linearGradient>
                <linearGradient id="dbCryDark" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stop-color="#7e22ce" stop-opacity="0.88"/>
                    <stop offset="100%" stop-color="#2e1065" stop-opacity="0.96"/>
                </linearGradient>
            </defs>
            <circle cx="32" cy="32" r="28" fill="url(#dbCryAura)"/>
            <polygon points="15,44 10,31 18,22 24,35 21,49" fill="#7e22ce" stroke="#d8b4fe" stroke-width="1" stroke-linejoin="round"/>
            <polygon points="18,22 10,31 19,33" fill="#e879f9" opacity="0.75"/>
            <polygon points="49,44 54,31 46,22 40,35 43,49" fill="#581c87" stroke="#c084fc" stroke-width="1" stroke-linejoin="round"/>
            <polygon points="46,22 40,35 47,33" fill="#c084fc" opacity="0.65"/>
            <polygon points="32,5 45,21 41,49 32,59 23,49 19,21" fill="url(#dbCryMain)" stroke="#f5d0fe" stroke-width="1.5" stroke-linejoin="round"/>
            <polygon points="32,5 19,21 28,25 32,16" fill="url(#dbCryLight)"/>
            <polygon points="32,16 38,25 36,46 32,53 28,46 26,25" fill="#e879f9" opacity="0.42"/>
            <polygon points="32,5 45,21 38,25 32,16" fill="#a855f7" opacity="0.58"/>
            <polygon points="45,21 41,49 32,59 36,46 38,25" fill="url(#dbCryDark)" opacity="0.75"/>
            <polyline points="32,7 28,24 30,45" fill="none" stroke="#ffffff" stroke-width="1.2" stroke-linecap="round" opacity="0.82"/>
            <path d="M13 13 L14.4 16.2 L17.6 17.6 L14.4 19 L13 22.2 L11.6 19 L8.4 17.6 L11.6 16.2 Z" fill="#fdf4ff" opacity="0.95"/>
            <path d="M51 11 L52 13.4 L54.4 14.4 L52 15.4 L51 17.8 L50 15.4 L47.6 14.4 L50 13.4 Z" fill="#f0abfc" opacity="0.9"/>
            <circle cx="49" cy="51" r="1.6" fill="#f5d0fe" opacity="0.85"/>
        </svg>
    `,

    _ensureEls() {
        if (this._els && this._els.wrap) return this._els;
        const wrap = document.getElementById('drop-banner-wrap');
        if (!wrap) return null;
        this._els = {
            wrap,
            card: document.getElementById('drop-banner-card'),
            img: document.getElementById('drop-banner-img'),
            fa: document.getElementById('drop-banner-fa'),
            svg: document.getElementById('drop-banner-svg'),
            tag: document.getElementById('drop-banner-tag'),
            title: document.getElementById('drop-banner-title')
        };
        return this._els;
    },

    showRelic(relic) {
        if (!relic) return;
        const rarityMap = {
            legendary: { text: '#fef3c7', kicker: 'rgba(253, 224, 71, 0.82)', aura: 'rgba(245, 158, 11, 0.28)', halo: 'rgba(251, 191, 36, 0.52)', line: 'rgba(254, 240, 138, 0.48)', iconCol: '#fbbf24', fallback: 'fa-crown' },
            epic:      { text: '#f3e8ff', kicker: 'rgba(216, 180, 254, 0.85)', aura: 'rgba(168, 85, 247, 0.28)', halo: 'rgba(192, 132, 252, 0.52)', line: 'rgba(233, 213, 255, 0.48)', iconCol: '#c084fc', fallback: 'fa-eye' },
            rare:      { text: '#dbeafe', kicker: 'rgba(147, 197, 253, 0.85)', aura: 'rgba(59, 130, 246, 0.28)', halo: 'rgba(96, 165, 250, 0.52)', line: 'rgba(191, 219, 254, 0.48)', iconCol: '#60a5fa', fallback: 'fa-shield-halved' }
        };
        const pal = rarityMap[relic.rarity] || rarityMap.legendary;
        this._enqueue({
            kind: 'relic',
            kicker: getText('relics.dropBannerKicker', null, 'Reliquia'),
            title: relic.name || getText('relics.dropBannerDefaultTitle', null, 'Reliquia'),
            image: relic.image || '',
            icon: relic.icon || pal.fallback,
            palette: pal,
            duration: this.DISPLAY_DURATION_MS
        });
    },

    showCrystal(amount = 1) {
        const add = Math.max(1, Math.floor(Number(amount) || 1));
        this._enqueue({
            kind: 'crystal',
            kicker: '',
            title: add > 1
                ? getText('relics.dropBannerCrystalPlural', { count: add }, `+${add} Cristalli Viola`)
                : getText('relics.dropBannerCrystalSingular', null, '+1 Cristallo Viola'),
            palette: {
                text: '#f5d0fe',
                kicker: 'rgba(240, 171, 252, 0.85)',
                aura: 'rgba(168, 85, 247, 0.34)',
                halo: 'rgba(216, 180, 254, 0.58)',
                line: 'rgba(240, 171, 252, 0.52)',
                iconCol: '#e879f9'
            },
            duration: this.DISPLAY_DURATION_MS
        });
    },

    _enqueue(item) {
        if (this._queue.length >= 5) this._queue.shift();
        this._queue.push(item);
        if (!this._active) this._playNext();
    },

    _playNext() {
        if (this._queue.length === 0) {
            this._active = false;
            return;
        }
        const els = this._ensureEls();
        if (!els || !els.card) {
            this._queue.length = 0;
            this._active = false;
            return;
        }

        const item = this._queue.shift();
        this._active = true;
        const playToken = ++this._playToken;
        const pal = item.palette;
        const dur = item.duration || this.DISPLAY_DURATION_MS;

        els.card.style.setProperty('--db-text', pal.text);
        els.card.style.setProperty('--db-kicker', pal.kicker);
        els.card.style.setProperty('--db-aura', pal.aura);
        els.card.style.setProperty('--db-halo', pal.halo);
        els.card.style.setProperty('--db-line', pal.line);

        if (els.tag) {
            els.tag.textContent = item.kicker || '';
            els.tag.classList.toggle('hidden', !item.kicker);
        }
        if (els.title) {
            els.title.textContent = item.title;
        }

        // Reset visual slots
        els.img.classList.add('hidden');
        els.fa.classList.add('hidden');
        els.svg.classList.add('hidden');
        els.img.onload = null;
        els.img.onerror = null;

        if (item.kind === 'crystal') {
            els.svg.innerHTML = this._purpleCrystalSvg;
            els.svg.classList.remove('hidden');
        } else {
            els.fa.className = `fa-solid ${item.icon || 'fa-crown'} text-2xl sm:text-3xl relative z-10`;
            els.fa.style.color = pal.iconCol;
            if (item.image) {
                els.img.alt = item.title;
                // Mostra subito l'icona di fallback durante il caricamento async dell'immagine per piena visibilità dal frame 0
                els.fa.classList.remove('hidden');
                els.img.onload = () => {
                    if (this._playToken !== playToken) return;
                    els.fa.classList.add('hidden');
                    els.img.classList.remove('hidden');
                };
                els.img.onerror = () => {
                    if (this._playToken !== playToken) return;
                    els.img.classList.add('hidden');
                    els.fa.classList.remove('hidden');
                };
                els.img.src = item.image;
                if (els.img.complete && els.img.naturalWidth > 0) {
                    els.fa.classList.add('hidden');
                    els.img.classList.remove('hidden');
                }
            } else {
                els.fa.classList.remove('hidden');
            }
        }

        els.wrap.classList.remove('hidden');
        els.card.classList.remove('drop-banner-enter', 'drop-banner-exit');
        void els.card.offsetWidth;
        els.card.classList.add('drop-banner-enter');

        clearTimeout(this._hideTimer);
        clearTimeout(this._cleanupTimer);
        clearTimeout(this._nextTimer);

        this._hideTimer = setTimeout(() => {
            if (this._playToken !== playToken || !this._els || !this._els.card) return;
            this._els.card.classList.remove('drop-banner-enter');
            this._els.card.classList.add('drop-banner-exit');
            this._cleanupTimer = setTimeout(() => {
                if (this._playToken !== playToken) return;
                if (this._els && this._els.wrap) {
                    this._els.wrap.classList.add('hidden');
                    this._els.card.classList.remove('drop-banner-exit');
                }
                if (this._queue.length > 0) {
                    this._nextTimer = setTimeout(() => this._playNext(), this.QUEUE_GAP_MS);
                } else {
                    this._active = false;
                }
            }, this.EXIT_DURATION_MS);
        }, dur);
    },

    clear() {
        this._playToken++;
        clearTimeout(this._hideTimer);
        clearTimeout(this._cleanupTimer);
        clearTimeout(this._nextTimer);
        this._queue.length = 0;
        this._active = false;
        const els = this._ensureEls();
        if (els && els.wrap && els.card) {
            els.wrap.classList.add('hidden');
            els.card.classList.remove('drop-banner-enter', 'drop-banner-exit');
        }
    }
};

const UI = {
    cache: { hpPct: null, hpText: null, floor: null, enemiesLeft: null, ultActive: null, ultCharge: null, ultReady: null, comboOpacity: null, lives: null, level: null, xpPct: null, isBossFloor: false, progressPct: null, coins: null, essenceMegaGlow: '' },
    els: {},
    resetScreenEffects() {
        if (this._deathCountRaf) {
            cancelAnimationFrame(this._deathCountRaf);
            this._deathCountRaf = 0;
        }
        if (this._comboScaleTimeout) {
            clearTimeout(this._comboScaleTimeout);
            this._comboScaleTimeout = null;
        }
        if (this._announcerTimeout) {
            clearTimeout(this._announcerTimeout);
            this._announcerTimeout = null;
        }
        if (this._announcerScaleTimeout) {
            clearTimeout(this._announcerScaleTimeout);
            this._announcerScaleTimeout = null;
        }
        if (this.els) {
            if (this.els.bloodVignette) {
                this.els.bloodVignette.classList.remove('vignette-low-hp-active', 'death-fade-active');
                if (this.els.lowHpOverlay) this.els.lowHpOverlay.classList.remove('active');
                this.els.bloodVignette.style.webkitMaskImage = '';
                this.els.bloodVignette.style.maskImage = '';
                this.els.bloodVignette.style.opacity = '0';
                this.els.bloodVignette.style.background = '';
                this.els.bloodVignette.style.zIndex = '';
            }
            if (this.els.damageFlash) {
                this.els.damageFlash.style.opacity = '0';
            }
            if (this.els.gameContainer) {
                this.els.gameContainer.style.transition = 'none';
                this.els.gameContainer.style.filter = 'none';
            }
            if (this.cache) {
                this.cache.isLowHp = false;
                this.cache.lowHpMask = null;
                this.cache.lowHpTransform = null;
                this.cache.lowHpCrtOp = null;
                this.cache.flashActive = false;
                this.cache.grayVal = 0;
            }
        }
        document.body.classList.remove('crt-active');
    },
    init() {
        this.els.fpsValue = document.getElementById('fps-value');
        this.els.coins = document.getElementById('ui-coins');
        this.els.shopCoins = document.getElementById('shop-coins');
        this.els.coinsCard = document.getElementById('hud-coins-card');
        this.els.vitalsCard = document.getElementById('hud-vitals-card');
        this.els.levelBadge = document.getElementById('hud-level-badge');
        this.els.hpTrack = document.getElementById('hud-hp-track');
        this.els.hpFill = document.getElementById('ui-hp-fill');
        this.els.hpCatchup = document.getElementById('ui-hp-catchup');
        this.els.hpText = document.getElementById('ui-hp-text');
        this.els.armorBadge = document.getElementById('hud-armor-badge');
        this.els.armorText = document.getElementById('ui-armor-text');
        this.els.armorBonus = document.getElementById('ui-armor-bonus');
        this.els.tempHpPill = document.getElementById('ui-temphp-pill');
        this.els.tempHpFill = document.getElementById('ui-temphp-fill');
        this.els.tempHpText = document.getElementById('ui-temphp-text');
        this.els.lives = document.getElementById('ui-lives');
        this.els.level = document.getElementById('ui-level');
        this.els.xpCircle = document.getElementById('ui-xp-circle');
        this.els.floor = document.getElementById('ui-floor');
        this.els.floorIcon = document.getElementById('ui-floor-icon');
        this.els.corruptionLabel = document.getElementById('ui-corruption-label');
        this.els.floorProgress = document.getElementById('ui-floor-progress');
        this.els.floorProgressGlow = document.getElementById('ui-floor-progress-glow');
        this.els.essenceHud = document.getElementById('essence-hud');
        this.els.essencePanel = document.getElementById('essence-panel');
        this.els.essenceTimer = document.getElementById('essence-timer');
        this.els.essenceTotemTag = document.getElementById('essence-totem-tag');
        this.els.overdriveText = document.getElementById('overdrive-text');
        this.els.stacks = [
            document.getElementById('stack-1'),
            document.getElementById('stack-2'),
            document.getElementById('stack-3')
        ].filter(Boolean);
        this.els.comboContainer = document.getElementById('combo-container');
        this.els.comboPanel = document.getElementById('combo-panel');
        this.els.comboLabel = document.getElementById('combo-label');
        this.els.comboX = document.getElementById('combo-x');
        this.els.comboText = document.getElementById('combo-text');
        this.els.comboBar = document.getElementById('combo-bar');
        this.els.btnUlt = document.getElementById('btn-ult');
        this.els.btnUltFill = document.getElementById('btn-ult-fill');
        this.els.btnUltCd = document.getElementById('btn-ult-cd');

        this.els.btnTotem = document.getElementById('btn-totem');
        this.els.btnTotemFill = document.getElementById('btn-totem-fill');
        this.els.btnTotemCd = document.getElementById('btn-totem-cd');
        this.els.btnTotemTier = document.getElementById('btn-totem-tier');
        this.els.btnShield = document.getElementById('btn-shield');
        this.els.btnShieldFill = document.getElementById('btn-shield-fill');
        this.els.btnShieldCd = document.getElementById('btn-shield-cd');
        this.els.btnDash = document.getElementById('btn-dash');
        this.els.btnDashFill = document.getElementById('btn-dash-fill');
        this.els.btnDashCd = document.getElementById('btn-dash-cd');
        this.els.btnDashCharges = document.getElementById('btn-dash-charges');
        this.els.vignette = document.getElementById('vignette');
        this.els.bloodVignette = document.getElementById('blood-vignette');
        let lowHpWrap = document.getElementById('low-hp-overlay');
        if (!lowHpWrap) {
            lowHpWrap = document.createElement('div');
            lowHpWrap.id = 'low-hp-overlay';
            lowHpWrap.innerHTML = '<div id="low-hp-tunnel"></div><div id="low-hp-crt"></div>';
            document.body.appendChild(lowHpWrap);
        }
        this.els.lowHpOverlay = lowHpWrap;
        this.els.lowHpTunnel = document.getElementById('low-hp-tunnel');
        this.els.lowHpCrt = document.getElementById('low-hp-crt');

        let flashDiv = document.createElement('div');
        flashDiv.className = 'absolute inset-0 pointer-events-none z-[6] opacity-0 transition-opacity duration-75';
        flashDiv.style.background = 'radial-gradient(circle at center, transparent 40%, rgba(255, 0, 0, 0.8) 100%)';
        flashDiv.style.backgroundColor = 'rgba(200, 0, 0, 0.2)';
        document.getElementById('hud').appendChild(flashDiv);
        this.els.damageFlash = flashDiv;

        let annDiv = document.createElement('div');
        annDiv.id = 'hud-announcer';
        annDiv.className = 'absolute top-[22%] sm:top-[20%] left-1/2 transform -translate-x-1/2 z-50 pointer-events-none text-center opacity-0 transition-all duration-300';
        annDiv.innerHTML = '<div id="announcer-box" class="arc-announcer-wrap"><div class="arc-announcer-mist"></div><div class="arc-announcer-line arc-announcer-line-top"></div><div class="arc-announcer-line arc-announcer-line-bot"></div><div class="relative z-10 flex flex-col items-center"><h1 id="announcer-text" class="text-3xl sm:text-5xl font-bold uppercase font-display" style="transition: transform 0.28s cubic-bezier(0.22, 1, 0.36, 1); transform: scale(0.92);"></h1><span id="announcer-sub" class="hidden mt-1 text-[10px] sm:text-xs font-semibold uppercase tracking-[0.18em]"></span></div></div>';
        document.getElementById('hud').appendChild(annDiv);
        this.els.announcer = annDiv;
        this.els.announcerBox = document.getElementById('announcer-box');
        this.els.announcerText = document.getElementById('announcer-text');
        this.els.announcerSub = document.getElementById('announcer-sub');
        this.els.gameContainer = document.getElementById('game-container');
    },
    triggerPulseClass(el, cls) {
        if (!el || !cls) return;
        // Evita forced synchronous layout reflow (el.offsetWidth) nel loop 60 FPS e supporta classi concorrenti
        if (!el._pulseRafs) el._pulseRafs = {};
        if (!el._activePulseClasses) el._activePulseClasses = new Set();
        if (el._pulseRafs[cls]) {
            cancelAnimationFrame(el._pulseRafs[cls]);
            el._pulseRafs[cls] = 0;
        }
        el._activePulseClasses.add(cls);
        if (el.classList.contains(cls)) {
            el.classList.remove(cls);
            el._pulseRafs[cls] = requestAnimationFrame(() => {
                el._pulseRafs[cls] = 0;
                el.classList.add(cls);
            });
        } else {
            el.classList.add(cls);
        }
        if (!el._pulseBound) {
            el._pulseBound = true;
            el.addEventListener('animationend', (e) => {
                if (e.target !== el || !el._activePulseClasses) return;
                el._activePulseClasses.forEach((c) => {
                    if (!el._pulseRafs || !el._pulseRafs[c]) el.classList.remove(c);
                });
                el._activePulseClasses.clear();
            });
        }
    },
    formatCd(sec) {
        if (!sec || sec <= 0) return '';
        return sec >= 9.95 ? String(Math.ceil(sec)) : Math.max(0.1, sec).toFixed(1);
    },
    setBtnCountdown(btnEl, cdEl, cacheKey, txt, mode = '') {
        const modeKey = cacheKey + '_m';
        if (this.cache[cacheKey] === txt && this.cache[modeKey] === mode) return;
        this.cache[cacheKey] = txt;
        this.cache[modeKey] = mode;
        if (cdEl) {
            if (txt) {
                cdEl.innerText = txt;
                cdEl.className = mode ? ('hud-skill-cd ' + mode) : 'hud-skill-cd';
            } else {
                cdEl.innerText = '';
                cdEl.className = 'hud-skill-cd hidden';
            }
        }
        if (btnEl) {
            btnEl.classList.toggle('hud-skill-on-cd', !!txt);
        }
    },
    update() {
        if (!Game.player) return;

        let currentHp = Math.floor(Game.player.stats.hp);
        let maxHp = Math.floor(Game.player.stats.maxHp);
        let hpDamaged = false;

        if (this.cache.currHp !== currentHp || this.cache.maxHp !== maxHp) {
            if (this.cache.currHp !== undefined && this.cache.currHp !== null && currentHp < this.cache.currHp) {
                hpDamaged = true;
                this.triggerPulseClass(this.els.hpTrack || (this.els.hpFill ? this.els.hpFill.parentElement : this.els.hpText), 'anim-hud-jolt');
                const vitalsCard = this.els.vitalsCard || document.getElementById('hud-vitals-card');
                if (vitalsCard) this.triggerPulseClass(vitalsCard, 'anim-hp-dmg-recoil');
                if (this.els.hpText) this.triggerPulseClass(this.els.hpText, 'anim-hp-dmg-flash');
            } else if (this.cache.currHp !== undefined && this.cache.currHp !== null && currentHp > this.cache.currHp) {
                if (this.els.hpFill) this.triggerPulseClass(this.els.hpFill, 'anim-hp-heal-shine');
                if (this.els.hpText) this.triggerPulseClass(this.els.hpText, 'anim-hud-pop');
            }
            this.els.hpText.innerText = `${currentHp}/${maxHp}`;
            this.cache.currHp = currentHp;
            this.cache.maxHp = maxHp;
        }

        const rawHp = Math.max(0, Game.player.stats.hp || 0);
        const rawMaxHp = Math.max(1, Game.player.stats.maxHp || 1);
        const rawTempHp = Math.max(0, Game.player.tempHp || 0);
        const tempHpInt = Math.ceil(rawTempHp);
        const isBloodShield = !!(rawTempHp > 0 && Game.player.glacialShieldMesh && Game.player.glacialShieldMesh.material && Game.player.glacialShieldMesh.material.color && Game.player.glacialShieldMesh.material.color.getHex() === 0xff1133);

        // Barra HP + Vita Extra Scudo affiancati proporzionalmente (mai sovrapposti)
        const totalCap = Math.max(rawMaxHp, rawHp + rawTempHp);
        const hpBarPct = Math.max(0, Math.min(100, Math.round((rawHp / totalCap) * 1000) / 10));
        const tempBarPct = rawTempHp > 0
            ? Math.max(0, Math.min(100 - hpBarPct, Math.round((rawTempHp / totalCap) * 1000) / 10))
            : 0;
        if (this.cache.hpBarPct !== hpBarPct || this.cache.tempBarPct !== tempBarPct || this.cache.tempHpInt !== tempHpInt || this.cache.isBloodShield !== isBloodShield) {
            const prevTempHpInt = this.cache.tempHpInt || 0;
            if (hpDamaged) {
                this.els.hpCatchup.style.transition = 'transform 0.4s ease-out 0.15s';
            } else {
                this.els.hpCatchup.style.transition = 'none';
            }
            this.els.hpFill.style.transform = `scaleX(${hpBarPct / 100})`;
            this.els.hpCatchup.style.transform = `scaleX(${hpBarPct / 100})`;
            if (this.els.hpTrack) {
                this.els.hpTrack.classList.toggle('has-temphp', tempHpInt > 0);
                this.els.hpTrack.classList.toggle('has-blood-shield', tempHpInt > 0 && isBloodShield);
                this.els.hpTrack.classList.toggle('hp-empty', hpBarPct <= 0.1);
            }
            if (this.els.tempHpFill) {
                this.els.tempHpFill.style.left = `${hpBarPct}%`;
                this.els.tempHpFill.style.width = `${tempBarPct}%`;
                this.els.tempHpFill.classList.toggle('is-active', tempBarPct > 0);
                this.els.tempHpFill.classList.toggle('temphp-blood', isBloodShield);
            }
            if (this.els.tempHpPill && this.els.tempHpText) {
                if (tempHpInt > 0) {
                    this.els.tempHpText.innerText = `+${tempHpInt}`;
                    this.els.tempHpPill.classList.remove('hidden');
                    this.els.tempHpPill.classList.toggle('is-blood', isBloodShield);
                    if (tempHpInt > prevTempHpInt) {
                        this.triggerPulseClass(this.els.tempHpPill, 'anim-hud-pop');
                    }
                } else {
                    this.els.tempHpText.innerText = '';
                    this.els.tempHpPill.classList.add('hidden');
                    this.els.tempHpPill.classList.remove('is-blood');
                }
            }
            this.cache.hpBarPct = hpBarPct;
            this.cache.tempBarPct = tempBarPct;
            this.cache.tempHpInt = tempHpInt;
            this.cache.isBloodShield = isBloodShield;
        }

        // Armatura Base + Armatura Bonus Momentanea (include tutte le riduzioni danno attive come armatura)
        const baseArmor = Math.max(0, Math.round(Game.player.getBaseArmor ? Game.player.getBaseArmor() : (Game.player.getEffectiveArmor ? Game.player.getEffectiveArmor() : 0)));
        const bonusArmor = Math.max(0, Math.round(Game.player.getDisplayBonusArmor ? Game.player.getDisplayBonusArmor() : (Game.player.getBonusArmor ? Game.player.getBonusArmor() : 0)));
        const totalArmor = baseArmor + bonusArmor;
        if (this.cache.baseArmor !== baseArmor || this.cache.bonusArmor !== bonusArmor) {
            const prevTotalArmor = this.cache.armorVal;
            if (this.els.armorText) this.els.armorText.innerText = String(baseArmor);
            if (this.els.armorBonus) {
                if (bonusArmor > 0) {
                    this.els.armorBonus.innerText = `+${bonusArmor}`;
                    this.els.armorBonus.classList.remove('hidden');
                } else {
                    this.els.armorBonus.innerText = '';
                    this.els.armorBonus.classList.add('hidden');
                }
            }
            if (this.els.armorBadge) {
                this.els.armorBadge.classList.toggle('is-zero', totalArmor <= 0);
                this.els.armorBadge.classList.toggle('has-bonus', bonusArmor > 0);
                if (prevTotalArmor !== undefined && prevTotalArmor !== null && totalArmor > prevTotalArmor) {
                    this.triggerPulseClass(this.els.armorBadge, 'anim-hud-pop');
                }
            }
            this.cache.baseArmor = baseArmor;
            this.cache.bonusArmor = bonusArmor;
            this.cache.armorVal = totalArmor;
        }

        // Aura energetica barra HP e riflesso ciano sul badge armatura quando lo Scudo Cinetico è attivo
        const kineticActive = (Game.player.activeShieldTimer || 0) > 0;
        const kineticExpiring = kineticActive && !Game.player.autoShieldActive && Game.player.activeShieldTimer < 1.0;
        if (this.cache.kineticActive !== kineticActive || this.cache.kineticExpiring !== kineticExpiring) {
            if (this.els.hpTrack) {
                this.els.hpTrack.classList.toggle('kinetic-shield-on', kineticActive);
                this.els.hpTrack.classList.toggle('kinetic-shield-expiring', kineticExpiring);
            }
            if (this.els.armorBadge) {
                this.els.armorBadge.classList.toggle('kinetic-linked', kineticActive);
                this.els.armorBadge.classList.toggle('kinetic-expiring', kineticExpiring);
            }
            this.cache.kineticActive = kineticActive;
            this.cache.kineticExpiring = kineticExpiring;
        }

        if (this.cache.lives !== Game.lives) {
            let hearts = '';
            for (let i = 0; i < Math.max(0, Game.lives); i++) {
                hearts += '<i class="fa-solid fa-heart text-red-500 drop-shadow-[0_0_5px_rgba(220,38,38,0.9)] transition-all"></i>';
            }
            this.els.lives.innerHTML = hearts;
            this.cache.lives = Game.lives;
        }

        if (this.cache.level !== Game.player.level) {
            if (this.cache.level !== null && Game.player.level > this.cache.level) {
                this.triggerPulseClass(this.els.levelBadge, 'anim-levelup-glow');
                if (typeof Game !== 'undefined' && Game.spawnHudBurst) {
                    Game.spawnHudBurst('level', '#fde047', 14, 28);
                }
            }
            this.els.level.innerText = Game.player.level;
            this.cache.level = Game.player.level;
        }

        if (this.cache.coins !== Game.coins) {
            const prevCoins = this.cache.coins;
            if (prevCoins !== null && Game.coins > prevCoins) {
                this.triggerPulseClass(this.els.coinsCard, 'anim-hud-elastic');
                this.triggerPulseClass(this.els.coinsCard, 'anim-coin-gleam');
                if (this._displayCoins === undefined || this._displayCoins === null) this._displayCoins = prevCoins;
            } else {
                this._displayCoins = Game.coins;
                if (this.els.coins) this.els.coins.innerText = Game.coins;
            }
            this.cache.coins = Game.coins;
        }
        if (this._displayCoins !== undefined && this._displayCoins !== Game.coins && this.els.coins) {
            const diff = Game.coins - this._displayCoins;
            if (diff > 0) {
                const step = Math.max(1, Math.ceil(diff * 0.24));
                this._displayCoins = Math.min(Game.coins, this._displayCoins + step);
            } else {
                this._displayCoins = Game.coins;
            }
            this.els.coins.innerText = this._displayCoins;
        }

        let xpPct = Math.round(((Game.player.xp / Game.player.xpNeeded) * 100) * 10) / 10;
        if (this.cache.xpPct !== xpPct) {
            this.els.xpCircle.setAttribute('stroke-dasharray', `${xpPct}, 100`);
            this.cache.xpPct = xpPct;
        }

        if (this.cache.floor !== Game.floor || this.cache.corrupted !== Game.isCorrupted || this.cache.isBossFloor !== Game.isBossFloor) {
            this.els.floor.innerText = Game.floor;

            let progWrap = this.els.floorProgress ? this.els.floorProgress.parentElement : null;
            if (Game.isCorrupted) {
                const corruptLabels = (window.GAME_TEXTS && window.GAME_TEXTS.hud && window.GAME_TEXTS.hud.corruptedShort) || {};
                this.els.corruptionLabel.innerText = corruptLabels[Game.corruptedType] || "";
                this.els.corruptionLabel.classList.remove('hidden');
                this.els.corruptionLabel.classList.add('animate-pulse');
                if (progWrap) progWrap.classList.add('corrupted-progress-wrap');
                if (this.els.floorProgress) this.els.floorProgress.classList.add('corrupted-progress-fill');
            } else {
                this.els.corruptionLabel.classList.add('hidden');
                this.els.corruptionLabel.classList.remove('animate-pulse');
                if (progWrap) progWrap.classList.remove('corrupted-progress-wrap');
                if (this.els.floorProgress) this.els.floorProgress.classList.remove('corrupted-progress-fill');
            }

            if (this.els.floorIcon) {
                this.els.floorIcon.className = "fa-solid fa-skull mr-1.5 transition-all duration-300 ";
                if (Game.isBossFloor) {
                    this.els.floorIcon.className += "text-red-500 scale-110";
                } else if (Game.isCorrupted) {
                    this.els.floorIcon.className += "text-fuchsia-400";
                } else {
                    this.els.floorIcon.className += "text-purple-300";
                }
            }

            this.cache.floor = Game.floor;
            this.cache.corrupted = Game.isCorrupted;
            this.cache.isBossFloor = Game.isBossFloor;
        }

        let eLeft = Math.max(0, Game.floorMaxKills - Game.floorKills);
        let progressPct = Game.isBossFloor ? ((Game.floorMaxKills - eLeft) / Game.floorMaxKills) * 100 : Math.min(100, (Game.floorKills / Math.max(1, Game.floorMaxKills - 3)) * 100);

        if (this.cache.progressPct !== progressPct) {
            const prevProg = this.cache.progressPct;
            this.els.floorProgress.style.transform = `scaleX(${progressPct / 100})`;
            if (this.els.floorProgressGlow) this.els.floorProgressGlow.style.opacity = (progressPct / 100).toString();
            const isFull = progressPct >= 100;
            this.els.floorProgress.classList.toggle('floor-portal-ready', isFull);
            if (isFull && prevProg !== undefined && prevProg !== null && prevProg < 100) {
                this.triggerPulseClass(this.els.floorProgress, 'anim-bar-portal-flash');
                if (typeof Game !== 'undefined' && Game.spawnHudBurst) {
                    Game.spawnHudBurst('bar', '#fde047', 12, 22);
                }
            }
            this.cache.progressPct = progressPct;
        }
        if (typeof Game !== 'undefined') {
            Game._hudFloorProgress = Math.max(0, Math.min(1, progressPct / 100));
        }

        const plTot = Game.player;
        const eList = plTot.essenceList || [];
        const eLen = eList.length;
        const e0 = eLen > 0 ? eList[0] : null;
        const e1 = eLen > 1 ? eList[1] : null;
        const e2 = eLen > 2 ? eList[2] : null;
        const totCd = plTot.totemCooldown || 0;
        if (this.cache._tcLen !== eLen || this.cache._tc0 !== e0 || this.cache._tc1 !== e1 || this.cache._tc2 !== e2 || this.cache._tcOd !== !!plTot.overdrive || this.cache._tcEss !== (plTot.essence || null)) {
            this.cache._tcLen = eLen;
            this.cache._tc0 = e0;
            this.cache._tc1 = e1;
            this.cache._tc2 = e2;
            this.cache._tcOd = !!plTot.overdrive;
            this.cache._tcEss = plTot.essence || null;
            this.cache._totCast = plTot.resolveTotemCast ? plTot.resolveTotemCast() : null;
        }
        const totCast = this.cache._totCast;
        let hasEssence = eLen > 0 || plTot.overdrive || !!plTot.essence;
        if (this.cache.hasEssence !== hasEssence) {
            if (hasEssence) {
                this.els.essenceHud.classList.remove('opacity-0');
                this.els.essenceHud.classList.add('opacity-100');
            } else {
                this.els.essenceHud.classList.remove('opacity-100');
                this.els.essenceHud.classList.add('opacity-0');
            }
            this.cache.hasEssence = hasEssence;
        }

        if (hasEssence) {
            const isWeaponActive = !!(plTot.overdrive || plTot.essence);
            const castSig = totCast ? `${totCast.tier}:${totCast.elem}` : 'none';
            let essenceSig = (plTot.overdrive ? `OD_${plTot.essence}` : (eList.length > 0 ? eList.join('_') : `INF_${plTot.essence || ''}`)) + (isWeaponActive ? '|1|' : '|0|') + castSig;
            if (this.cache.essenceSig !== essenceSig) {
                const prevEssenceSig = this.cache.essenceSig;
                const wasSynergy = !!(this.cache.essenceSynergy);
                const isSynergy = !!(plTot.overdrive || (totCast && (totCast.tier === 'mega' || totCast.tier === 'chroma')));
                this.cache.essenceSig = essenceSig;
                this.cache.essenceSynergy = isSynergy;
                const s0 = this.els.stacks[0];
                const s1 = this.els.stacks[1];
                const s2 = this.els.stacks[2];
                const activePulseCls = isWeaponActive ? ' essence-active-pulse' : '';
                if (plTot.overdrive) {
                    const odCol = plTot.essence || 'red';
                    if (s0) s0.className = `stack-dot stack-dot-old active ${odCol} stack-dot-contrib`;
                    if (s1) s1.className = `stack-dot stack-dot-old active ${odCol} stack-dot-contrib`;
                    if (s2) s2.className = `stack-dot stack-dot-main active ${odCol} stack-dot-contrib essence-active-pulse`;
                } else {
                    const dotCls = (col, isRight, isContrib) => {
                        if (!col) return `stack-dot ${isRight ? 'stack-dot-main' : 'stack-dot-old'}`;
                        const stateCls = isContrib ? ' stack-dot-contrib' : ' stack-dot-dim';
                        return `stack-dot ${isRight ? 'stack-dot-main' : 'stack-dot-old'} active ${col}${stateCls}${isRight ? activePulseCls : ''}`;
                    };
                    const cElem = totCast ? totCast.elem : null;
                    const cTier = totCast ? totCast.tier : null;
                    if (eList.length === 1) {
                        if (s0) s0.className = dotCls(null, false, false);
                        if (s1) s1.className = dotCls(null, false, false);
                        if (s2) s2.className = dotCls(eList[0], true, true);
                    } else if (eList.length === 2) {
                        const bothSame = (eList[0] === eList[1]);
                        if (s0) s0.className = dotCls(null, false, false);
                        if (s1) s1.className = dotCls(eList[0], false, bothSame);
                        if (s2) s2.className = dotCls(eList[1], true, true);
                    } else if (eList.length >= 3) {
                        const allMatch = (cTier === 'chroma' || cTier === 'mega');
                        if (s0) s0.className = dotCls(eList[0], false, allMatch || eList[0] === cElem);
                        if (s1) s1.className = dotCls(eList[1], false, allMatch || eList[1] === cElem);
                        if (s2) s2.className = dotCls(eList[2], true, allMatch || eList[2] === cElem);
                    } else {
                        if (s0) s0.className = dotCls(null, false, false);
                        if (s1) s1.className = dotCls(null, false, false);
                        if (s2) s2.className = dotCls(plTot.essence || null, true, !!plTot.essence);
                    }
                }
                if (prevEssenceSig) {
                    if (isSynergy && !wasSynergy) {
                        [s0, s1, s2].forEach((dot, idx) => {
                            if (!dot) return;
                            setTimeout(() => this.triggerPulseClass(dot, 'anim-orb-cascade'), idx * 75);
                        });
                    } else if (s2 && (eList.length > 0 || plTot.essence)) {
                        this.triggerPulseClass(s2, 'anim-orb-socket');
                    }
                }
                if (this.els.overdriveText) this.els.overdriveText.classList.add('hidden');
            }

            // Etichetta chiara "zero confusione" sotto i 3 pallini (traduce subito le essenze nel Totem pronto)
            if (this.els.essenceTotemTag) {
                const cdStr = totCd > 0 ? this.formatCd(totCd) : '';
                const castTier = totCast ? totCast.tier : '';
                const castElem = totCast ? totCast.elem : '';
                if (this.cache.essTagCd !== cdStr || this.cache.essTagTier !== castTier || this.cache.essTagElem !== castElem) {
                    this.cache.essTagCd = cdStr;
                    this.cache.essTagTier = castTier;
                    this.cache.essTagElem = castElem;
                    let tagTxt = '';
                    let tagCls = 'essence-totem-tag pr-3 sm:pr-4 relative z-10';
                    if (cdStr) {
                        tagTxt = getText('essences.totemTagCd', { cd: cdStr }, `CD ${cdStr}s`);
                        tagCls += ' tag-cd';
                    } else if (totCast) {
                        const elemNames = (window.GAME_TEXTS && window.GAME_TEXTS.essences && window.GAME_TEXTS.essences.hudElements) || { red: 'FUOCO', blue: 'GELO', green: 'NATURA' };
                        const eName = elemNames[castElem] || '';
                        if (castTier === 'chroma') {
                            tagTxt = getText('essences.totemTagChroma', null, 'CROMA III');
                            tagCls += ' tag-chroma';
                        } else if (castTier === 'mega') {
                            tagTxt = getText('essences.totemTagMega', { elem: eName }, `${eName} III`);
                            tagCls += ` tag-${castElem} tag-mega`;
                        } else if (castTier === 'normal') {
                            tagTxt = getText('essences.totemTagNormal', { elem: eName }, `${eName} II`);
                            tagCls += ` tag-${castElem}`;
                        } else {
                            tagTxt = getText('essences.totemTagMini', { elem: eName }, `${eName} I`);
                            tagCls += ` tag-${castElem}`;
                        }
                    }
                    if (tagTxt) {
                        this.els.essenceTotemTag.innerText = tagTxt;
                        this.els.essenceTotemTag.className = tagCls;
                    } else {
                        this.els.essenceTotemTag.className = 'essence-totem-tag hidden pr-3 sm:pr-4 relative z-10';
                    }
                }
            }

            let odBase = 5.0 + (SkinSystem.selectedId === 'dark_mage' ? 2.0 : 0.0);
            let baseDur = plTot.overdrive ? odBase : ((eList.length === 0 && plTot.essence) ? 6.0 : 8.0);
            let maxTimer = baseDur * plTot.modifiers.essenceDurationMult;
            let activeWeaponFrac = (plTot.overdrive || plTot.essence) ? Math.max(0, Math.min(100, Math.round((plTot.essenceTimer / maxTimer) * 100))) : 0;
            if (this.cache.essenceWidth !== activeWeaponFrac) {
                this.els.essenceTimer.style.transform = `scaleY(${activeWeaponFrac / 100})`;
                this.cache.essenceWidth = activeWeaponFrac;
            }
        } else if (this.cache.essenceSig !== '') {
            if (this.els.stacks[0]) this.els.stacks[0].className = 'stack-dot stack-dot-old';
            if (this.els.stacks[1]) this.els.stacks[1].className = 'stack-dot stack-dot-old';
            if (this.els.stacks[2]) this.els.stacks[2].className = 'stack-dot stack-dot-main';
            if (this.els.overdriveText) this.els.overdriveText.classList.add('hidden');
            if (this.els.essenceTotemTag) this.els.essenceTotemTag.className = 'essence-totem-tag hidden pr-3 sm:pr-4 relative z-10';
            this.els.essenceTimer.style.transform = 'scaleY(0)';
            this.cache.essenceSig = '';
            this.cache.essTagCd = null;
            this.cache.essTagTier = null;
            this.cache.essTagElem = null;
            this.cache.essenceWidth = 0;
        }

        const megaGlow = (hasEssence && !plTot.dead && totCd <= 0 && totCast && (totCast.tier === 'mega' || totCast.tier === 'chroma'))
            ? totCast.elem
            : '';
        if (this.cache.essenceMegaGlow !== megaGlow) {
            this.cache.essenceMegaGlow = megaGlow;
            if (this.els.essencePanel) {
                this.els.essencePanel.classList.remove(
                    'essence-od-ready', 'essence-mega-red', 'essence-mega-blue', 'essence-mega-green', 'essence-mega-chroma'
                );
                if (megaGlow) {
                    this.els.essencePanel.classList.add(`essence-mega-${megaGlow}`);
                }
            }
        }

        if (this.els.btnTotem && this.els.btnTotemFill) {
            const totMaxCd = plTot.getTotemMaxCooldown ? plTot.getTotemMaxCooldown() : 6.0;
            const cast = totCast;
            const btn = this.els.btnTotem;
            const fill = this.els.btnTotemFill;
            const tierBadge = this.els.btnTotemTier;

            if (totCd > 0) {
                const cdPct = Math.max(0, Math.min(100, Math.round((1 - (totCd / totMaxCd)) * 100)));
                if (this.cache.totemState !== 'cooldown') {
                    this.cache.totemState = 'cooldown';
                    btn.classList.remove(
                        'opacity-100', 'opacity-75', 'text-white',
                        'skill-totem-red', 'skill-totem-blue', 'skill-totem-green', 'skill-totem-mixed',
                        'skill-totem-mega', 'skill-totem-mini',
                        'skill-totem-tier1', 'skill-totem-tier2', 'skill-totem-tier3'
                    );
                    btn.classList.add('border-slate-600', 'hud-skill-inactive', 'text-slate-300');
                    fill.className = 'absolute bottom-0 left-0 w-full h-full bg-gradient-to-t from-slate-800/80 to-sky-500/40 transition-transform duration-100 pointer-events-none';
                    if (tierBadge) tierBadge.className = 'hud-totem-tier hidden';
                }
                if (this.cache.totemCdPct !== cdPct) {
                    fill.style.transform = `scaleY(${cdPct / 100})`;
                    this.cache.totemCdPct = cdPct;
                }
                this.setBtnCountdown(btn, this.els.btnTotemCd, 'totemCdTxt', this.formatCd(totCd), '');
            } else {
                this.cache.totemCdPct = null;
                this.setBtnCountdown(btn, this.els.btnTotemCd, 'totemCdTxt', '', '');
                const totemState = cast ? `${cast.tier}_${cast.elem}` : 'empty';
                if (this.cache.totemState !== totemState) {
                    const prevState = this.cache.totemState;
                    this.cache.totemState = totemState;
                    btn.classList.remove(
                        'border-slate-600', 'opacity-75', 'opacity-100', 'hud-skill-inactive', 'text-slate-300', 'text-white',
                        'skill-totem-red', 'skill-totem-blue', 'skill-totem-green', 'skill-totem-mixed',
                        'skill-totem-mega', 'skill-totem-mini',
                        'skill-totem-tier1', 'skill-totem-tier2', 'skill-totem-tier3'
                    );
                    if (!cast) {
                        btn.classList.add('border-slate-600', 'hud-skill-inactive', 'text-slate-300');
                        fill.className = 'absolute bottom-0 left-0 w-full h-full bg-gradient-to-t from-slate-700/75 to-slate-400/75 transition-transform duration-150 pointer-events-none';
                        fill.style.transform = 'scaleY(0)';
                        if (tierBadge) tierBadge.className = 'hud-totem-tier hidden';
                    } else if (cast.tier === 'chroma') {
                        btn.classList.add('opacity-100', 'text-white', 'skill-totem-mixed', 'skill-totem-tier3');
                        fill.className = 'absolute bottom-0 left-0 w-full h-full totem-fill-mixed transition-transform duration-150 pointer-events-none';
                        fill.style.transform = 'scaleY(1)';
                        if (tierBadge) { tierBadge.innerText = 'III'; tierBadge.className = 'hud-totem-tier tier-3 elem-mixed'; }
                    } else if (cast.tier === 'mega') {
                        btn.classList.add('opacity-100', 'text-white', `skill-totem-${cast.elem}`, 'skill-totem-tier3');
                        if (cast.elem === 'red') {
                            fill.className = 'absolute bottom-0 left-0 w-full h-full totem-fill-red bg-gradient-to-t from-red-800/90 via-red-600/85 to-rose-400/90 transition-transform duration-150 pointer-events-none';
                        } else if (cast.elem === 'blue') {
                            fill.className = 'absolute bottom-0 left-0 w-full h-full totem-fill-blue bg-gradient-to-t from-blue-800/90 via-sky-500/85 to-cyan-300/90 transition-transform duration-150 pointer-events-none';
                        } else {
                            fill.className = 'absolute bottom-0 left-0 w-full h-full totem-fill-green bg-gradient-to-t from-emerald-800/90 via-emerald-500/85 to-lime-300/90 transition-transform duration-150 pointer-events-none';
                        }
                        fill.style.transform = 'scaleY(1)';
                        if (tierBadge) { tierBadge.innerText = 'III'; tierBadge.className = `hud-totem-tier tier-3 elem-${cast.elem}`; }
                    } else if (cast.tier === 'normal') {
                        btn.classList.add('opacity-100', 'text-white', `skill-totem-${cast.elem}`, 'skill-totem-tier2');
                        fill.className = 'absolute bottom-0 left-0 w-full h-full transition-transform duration-150 pointer-events-none';
                        fill.style.transform = 'scaleY(0)';
                        if (tierBadge) { tierBadge.innerText = 'II'; tierBadge.className = `hud-totem-tier tier-2 elem-${cast.elem}`; }
                    } else {
                        btn.classList.add('opacity-100', 'text-white', `skill-totem-${cast.elem}`, 'skill-totem-tier1');
                        fill.className = 'absolute bottom-0 left-0 w-full h-full transition-transform duration-150 pointer-events-none';
                        fill.style.transform = 'scaleY(0)';
                        if (tierBadge) { tierBadge.innerText = 'I'; tierBadge.className = `hud-totem-tier tier-1 elem-${cast.elem}`; }
                    }
                    if (cast && prevState === 'cooldown') {
                        this.triggerPulseClass(btn, 'anim-skill-ready-flash');
                        if (typeof Game !== 'undefined' && Game.spawnHudBurst) {
                            const bCol = cast.tier === 'chroma' ? '#ffffff' : (cast.elem === 'red' ? '#fb7185' : (cast.elem === 'blue' ? '#38bdf8' : '#4ade80'));
                            Game.spawnHudBurst('totem', bCol, 9, 28);
                        }
                    } else if (cast && prevState && prevState !== totemState) {
                        this.triggerPulseClass(btn, 'anim-hud-pop');
                        if ((cast.tier === 'mega' || cast.tier === 'chroma') && typeof Game !== 'undefined' && Game.spawnHudBurst) {
                            const bCol = cast.tier === 'chroma' ? '#f8fafc' : (cast.elem === 'red' ? '#fb7185' : (cast.elem === 'blue' ? '#38bdf8' : '#4ade80'));
                            Game.spawnHudBurst('totem', bCol, 10, 30);
                        }
                    }
                }
            }
        }

        const ultReady = Game.ultimateActive || Game.ultimateCharge >= 100;
        const ultDenom = Game._ultMaxDur || ((10.0 + Game.player.modifiers.ascensionDurationAdd) * Game.player.modifiers.ultDurationPenalty);
        const uNum = Game.ultimateActive
            ? Math.max(0, Math.min(100, Math.round((Game.ultimateTimer / Math.max(0.1, ultDenom)) * 100)))
            : Math.max(0, Math.min(100, Math.floor(Game.ultimateCharge)));
        if (this.cache.ultCharge !== uNum || this.cache.ultActive !== Game.ultimateActive) {
            if (this.els.btnUltFill) this.els.btnUltFill.style.transform = `scaleY(${uNum / 100})`;
            this.cache.ultCharge = uNum;
            this.cache.ultActive = Game.ultimateActive;
        }
        if (this.cache.ultReady !== ultReady && this.els.btnUlt) {
            const becameReady = (this.cache.ultReady === false && ultReady && !Game.ultimateActive && Game.ultimateCharge >= 100);
            this.els.btnUlt.classList.toggle('opacity-100', ultReady);
            this.els.btnUlt.classList.toggle('ult-ready', ultReady);
            this.els.btnUlt.classList.toggle('hud-skill-inactive', !ultReady);
            this.els.btnUlt.classList.toggle('opacity-75', false);
            this.els.btnUlt.classList.toggle('border-slate-600', !ultReady);
            this.cache.ultReady = ultReady;
            if (becameReady) {
                this.triggerPulseClass(this.els.btnUlt, 'anim-skill-ready-flash');
                if (typeof Game !== 'undefined' && Game.spawnHudBurst) {
                    Game.spawnHudBurst('ult', '#e879f9', 12, 32);
                }
            }
        }
        if (this.els.btnUlt) {
            if (Game.ultimateActive) {
                this.setBtnCountdown(this.els.btnUlt, this.els.btnUltCd, 'ultCdTxt', this.formatCd(Game.ultimateTimer), 'is-active-timer');
            } else if (Game.ultimateCharge >= 100) {
                this.setBtnCountdown(this.els.btnUlt, this.els.btnUltCd, 'ultCdTxt', '', '');
            } else if (uNum > 0) {
                this.setBtnCountdown(this.els.btnUlt, this.els.btnUltCd, 'ultCdTxt', `${uNum}%`, 'is-pct');
            } else {
                this.setBtnCountdown(this.els.btnUlt, this.els.btnUltCd, 'ultCdTxt', '', '');
            }
        }

        let isCombo = Game.combo > 0;
        if (this.cache.comboOpacity !== isCombo) {
            if (isCombo) {
                this.els.comboContainer.classList.remove('opacity-0', 'translate-x-12');
                this.els.comboContainer.classList.add('opacity-100', 'translate-x-0');
            } else {
                this.els.comboContainer.classList.remove('opacity-100', 'translate-x-0');
                this.els.comboContainer.classList.add('opacity-0', 'translate-x-12');
            }
            this.cache.comboOpacity = isCombo;
        }
        if (isCombo) {
            let cPct = Math.round((Game.comboTimer / Game.comboMaxTime) * 100);
            if (this.cache.comboWidth !== cPct) {
                this.els.comboBar.style.transform = `scaleY(${cPct / 100})`;
                this.els.comboBar.classList.toggle('combo-bar-urgent', cPct > 0 && cPct <= 25);
                this.cache.comboWidth = cPct;
            }
        } else if (this.cache.comboWidth !== 0) {
            if (this.els.comboBar) this.els.comboBar.classList.remove('combo-bar-urgent');
            this.cache.comboWidth = 0;
        }

        if (Game.player.activeShieldTimer > 0 && !Game.player.autoShieldActive) {
            let isExpiring = Game.player.activeShieldTimer < 1.0;
            let stateKey = isExpiring ? 'expiring' : 'active';
            if (this.cache.shieldActive !== stateKey) {
                if (this.els.btnShield) {
                    this.els.btnShield.classList.remove('border-slate-600', 'opacity-75', 'hud-skill-inactive', 'skill-shield-ready', 'border-red-500', 'animate-pulse');
                    if (isExpiring) {
                        this.els.btnShield.classList.add('border-red-500', 'opacity-100', 'animate-pulse');
                        if (this.els.btnShieldFill) this.els.btnShieldFill.className = "absolute bottom-0 left-0 w-full h-full bg-gradient-to-t from-red-700/80 to-rose-400/80 transition-transform duration-75 pointer-events-none";
                    } else {
                        this.els.btnShield.classList.add('skill-shield-ready', 'opacity-100');
                        if (this.els.btnShieldFill) this.els.btnShieldFill.className = "absolute bottom-0 left-0 w-full h-full bg-gradient-to-t from-blue-600/75 to-cyan-300/75 transition-transform duration-100 pointer-events-none";
                    }
                }
                this.cache.shieldActive = stateKey;
                this.cache.shieldReady = null;
            }
            if (this.els.btnShieldFill) {
                let shieldMaxDur = 3.0 + Game.player.modifiers.shieldDurationAdd;
                let activePct = Math.max(0, Math.min(100, Math.round((Game.player.activeShieldTimer / shieldMaxDur) * 100)));
                if (this.cache.shieldPct !== activePct) {
                    this.els.btnShieldFill.style.transform = `scaleY(${activePct / 100})`;
                    this.cache.shieldPct = activePct;
                }
            }
            this.setBtnCountdown(this.els.btnShield, this.els.btnShieldCd, 'shieldCdTxt', this.formatCd(Game.player.activeShieldTimer), isExpiring ? 'is-active-warn' : 'is-active-timer');
        } else {
            this.cache.shieldActive = false;
            if (this.els.btnShield) {
                let maxShieldCd = Game.player.getShieldMaxCooldown ? Game.player.getShieldMaxCooldown() : 8.0;
                let cdPct = Game.player.activeShieldCooldown > 0 ? (1 - (Game.player.activeShieldCooldown / Math.max(0.1, maxShieldCd))) * 100 : 100;
                let roundedPct = Math.max(0, Math.min(100, Math.round(cdPct)));

                if (this.cache.shieldPct !== roundedPct) {
                    if (this.els.btnShieldFill) this.els.btnShieldFill.style.transform = `scaleY(${roundedPct / 100})`;
                    this.cache.shieldPct = roundedPct;
                }

                if (Game.player.activeShieldCooldown <= 0) {
                    if (this.cache.shieldReady !== true) {
                        const shieldJustReady = (this.cache.shieldReady === false);
                        if (this.els.btnShieldFill) this.els.btnShieldFill.className = "absolute bottom-0 left-0 w-full h-full bg-gradient-to-t from-blue-600/75 to-cyan-300/75 transition-transform duration-100 pointer-events-none";
                        this.els.btnShield.classList.add('skill-shield-ready', 'opacity-100');
                        this.els.btnShield.classList.remove('border-slate-600', 'opacity-75', 'hud-skill-inactive', 'border-red-500', 'animate-pulse');
                        this.cache.shieldReady = true;
                        if (shieldJustReady) {
                            this.triggerPulseClass(this.els.btnShield, 'anim-skill-ready-flash');
                            if (typeof Game !== 'undefined' && Game.spawnHudBurst) {
                                Game.spawnHudBurst('btn-shield', '#38bdf8', 8, 28);
                            }
                        }
                    }
                    this.setBtnCountdown(this.els.btnShield, this.els.btnShieldCd, 'shieldCdTxt', '', '');
                } else {
                    if (this.cache.shieldReady !== false) {
                        if (this.els.btnShieldFill) this.els.btnShieldFill.className = "absolute bottom-0 left-0 w-full h-full bg-gradient-to-t from-slate-700/70 to-cyan-600/50 transition-transform duration-100 pointer-events-none";
                        this.els.btnShield.classList.remove('skill-shield-ready', 'opacity-100', 'opacity-75', 'border-red-500', 'animate-pulse');
                        this.els.btnShield.classList.add('border-slate-600', 'hud-skill-inactive');
                        this.cache.shieldReady = false;
                    }
                    this.setBtnCountdown(this.els.btnShield, this.els.btnShieldCd, 'shieldCdTxt', this.formatCd(Game.player.activeShieldCooldown), '');
                }
            }
        }

        if (this.els.btnDash) {
            const maxCharges = (Game.player.modifiers && Game.player.modifiers.dashMaxCharges) ? Game.player.modifiers.dashMaxCharges : 1;
            const curCharges = maxCharges > 1 ? Math.max(0, Math.min(maxCharges, Game.player.dashCharges !== undefined ? Game.player.dashCharges : maxCharges)) : (Game.player.dashCooldown <= 0 ? 1 : 0);
            const hasChargeReady = curCharges > 0;
            let maxDashCd = Game.player.getDashMaxCooldown ? Game.player.getDashMaxCooldown() : (2.5 * Game.player.modifiers.dashCooldownMult);
            let dashCdPct = hasChargeReady
                ? (maxCharges > 1 && curCharges < maxCharges ? Math.round(((1 - (Game.player.dashCooldown / Math.max(0.1, maxDashCd))) * 0.5 + 0.5) * 100) : 100)
                : (Game.player.dashCooldown > 0 ? (1 - (Game.player.dashCooldown / Math.max(0.1, maxDashCd))) * 100 : 100);
            let roundedDashPct = Math.max(0, Math.min(100, Math.round(dashCdPct)));

            if (this.cache.dashPct !== roundedDashPct) {
                if (this.els.btnDashFill) this.els.btnDashFill.style.transform = `scaleY(${roundedDashPct / 100})`;
                this.cache.dashPct = roundedDashPct;
            }

            if (this.els.btnDashCharges) {
                const chargeSig = maxCharges > 1 ? `${curCharges}/${maxCharges}` : '';
                if (this.cache.dashChargeSig !== chargeSig) {
                    this.cache.dashChargeSig = chargeSig;
                    if (maxCharges > 1) {
                        this.els.btnDashCharges.innerText = String(curCharges);
                        this.els.btnDashCharges.className = `hud-dash-charges${curCharges <= 0 ? ' is-empty' : ''}`;
                    } else {
                        this.els.btnDashCharges.className = 'hud-dash-charges hidden';
                    }
                }
            }

            if (hasChargeReady) {
                if (this.cache.dashReady !== true) {
                    const dashJustReady = (this.cache.dashReady === false);
                    this.els.btnDash.classList.add('skill-dash-ready', 'opacity-100');
                    this.els.btnDash.classList.remove('border-slate-600', 'opacity-75', 'hud-skill-inactive');
                    if (this.els.btnDashFill) this.els.btnDashFill.className = "absolute bottom-0 left-0 w-full h-full bg-gradient-to-t from-amber-600/75 to-yellow-300/75 transition-transform duration-100 pointer-events-none";
                    this.cache.dashReady = true;
                    if (dashJustReady) {
                        this.triggerPulseClass(this.els.btnDash, 'anim-skill-ready-flash');
                        if (typeof Game !== 'undefined' && Game.spawnHudBurst) {
                            Game.spawnHudBurst('btn-dash', '#fde047', 7, 26);
                        }
                    }
                }
                this.setBtnCountdown(this.els.btnDash, this.els.btnDashCd, 'dashCdTxt', '', '');
            } else {
                if (this.cache.dashReady !== false) {
                    this.els.btnDash.classList.remove('skill-dash-ready', 'opacity-100', 'opacity-75');
                    this.els.btnDash.classList.add('border-slate-600', 'hud-skill-inactive');
                    if (this.els.btnDashFill) this.els.btnDashFill.className = "absolute bottom-0 left-0 w-full h-full bg-slate-700/60 transition-transform duration-100 pointer-events-none";
                    this.cache.dashReady = false;
                }
                this.setBtnCountdown(this.els.btnDash, this.els.btnDashCd, 'dashCdTxt', this.formatCd(Game.player.dashCooldown), '');
            }
        }

        if (Game.player && Game.player.flashTimer > 0 && !Game.player.dead) {
            this.els.damageFlash.style.opacity = (Game.player.flashTimer / 0.1) * 0.6;
            this.cache.flashActive = true;
        } else if (this.cache.flashActive) {
            this.els.damageFlash.style.opacity = '0';
            this.cache.flashActive = false;
        }

        let hpRatio = Game.player.stats.hp / Game.player.stats.maxHp;
        let isLowHp = hpRatio < 0.30 && !Game.player.dead && Game.state === 'PLAYING';

        if (!isLowHp) {
            if (this.cache.isLowHp !== false) {
                if (this.els.lowHpOverlay) this.els.lowHpOverlay.classList.remove('active');
                if (this.els.bloodVignette) this.els.bloodVignette.classList.remove('vignette-low-hp-active');
                document.body.classList.remove('crt-active');
                this.cache.isLowHp = false;
                this.cache.lowHpTransform = null;
                this.cache.lowHpCrtOp = null;
            }
        } else {
            if (this.cache.isLowHp !== true) {
                if (this.els.lowHpOverlay) this.els.lowHpOverlay.classList.add('active');
                document.body.classList.remove('crt-active');
                this.cache.isLowHp = true;
                this.cache.lowHpTransform = null;
                this.cache.lowHpCrtOp = null;
            }

            if (this.els.lowHpTunnel && this.els.lowHpCrt && (this.cache.lowHpTransform === null || (Game.frameCount % 2 === 0))) {
                let t = Math.max(0, Math.min(1, (0.30 - hpRatio) / 0.30));
                let pulseWave = Math.sin(Game.playTime * 7.85);
                let beat = Math.pow(Math.max(0, pulseWave), 4) * (0.035 + t * 0.045);
                let tunnelScale = Math.max(0.88, (1.16 - t * 0.22) - beat);

                let offX = 0, offY = 0;
                if (typeof Game.toScreenPosition === 'function' && Game.camera) {
                    let sp = Game.toScreenPosition(Game.player.x, 14, Game.player.y);
                    if (sp && Number.isFinite(sp.x) && Number.isFinite(sp.y)) {
                        let maxOffX = Game.width * 0.12;
                        let maxOffY = Game.height * 0.12;
                        offX = Math.round(MathUtils.clamp(sp.x - Game.width * 0.5, -maxOffX, maxOffX) * 0.5) * 2;
                        offY = Math.round(MathUtils.clamp(sp.y - Game.height * 0.5, -maxOffY, maxOffY) * 0.5) * 2;
                    }
                }

                const nextTransform = `translate3d(${offX}px, ${offY}px, 0) scale3d(${tunnelScale.toFixed(2)}, ${tunnelScale.toFixed(2)}, 1)`;
                if (this.cache.lowHpTransform !== nextTransform) {
                    this.els.lowHpTunnel.style.transform = nextTransform;
                    this.cache.lowHpTransform = nextTransform;
                }
                const nextCrtOp = (Math.round(Math.min(1, 0.45 + t * 0.40 + beat * 1.2) * 50) / 50).toFixed(2);
                if (this.cache.lowHpCrtOp !== nextCrtOp) {
                    this.els.lowHpCrt.style.opacity = nextCrtOp;
                    this.cache.lowHpCrtOp = nextCrtOp;
                }
            }
        }

        if (isLowHp !== AudioEngine.isLowHp) {
            AudioEngine.setLowHpState(isLowHp);
        }

        let container = this.els.gameContainer;
        if (Game.player.dead) {
            if (this.cache.grayVal !== 'dead') {
                container.style.transition = 'filter 2.5s ease-out';
                container.style.filter = `grayscale(1)`;
                this.cache.grayVal = 'dead';
            }
        } else {
            if (this.cache.grayVal !== 0) {
                container.style.transition = 'none';
                container.style.filter = 'none';
                this.cache.grayVal = 0;
            }
        }
    },

    triggerComboAnim(combo) {
        this.els.comboText.innerText = combo;

        const tierBoost = combo >= 30 ? 0.14 : (combo >= 15 ? 0.08 : 0);
        let scale = (isTouchDevice ? (1.12 + Math.min(combo * 0.018, 0.28)) : (1.14 + Math.min(combo * 0.015, 0.28))) + tierBoost;
        const tilt = (combo % 2 === 0 ? -1 : 1) * (2.6 + Math.min(3.4, combo * 0.12));
        this.els.comboText.style.transform = `scale(${scale.toFixed(3)}) rotate(${tilt.toFixed(1)}deg)`;

        let hue;
        if (combo <= 20) {
            let p = (combo - 1) / 19.0;
            hue = 60 - (p * 25);
        } else if (combo <= 50) {
            let p = (combo - 20) / 30.0;
            hue = 35 - (p * 35);
        } else {
            let p = Math.min(1.0, (combo - 50) / 50.0);
            hue = 360 - (p * 80);
        }

        let mainColor = `hsl(${hue}, 100%, 55%)`;
        let lightColor = `hsl(${hue}, 100%, 75%)`;
        let shadowColor = `hsla(${hue}, 100%, 50%, 0.8)`;
        let borderColor = `hsla(${hue}, 100%, 50%, 0.9)`;

        this.els.comboText.style.color = mainColor;
        this.els.comboText.style.textShadow = `0 2px 0 rgba(0,0,0,0.94), 0 0 20px ${shadowColor}`;

        const comboLabel = this.els.comboLabel;
        if (comboLabel) {
            comboLabel.style.color = lightColor;
            comboLabel.style.textShadow = `0 0 8px ${shadowColor}`;
        }
        if (this.els.comboX) this.els.comboX.style.color = lightColor;

        if (this.els.comboBar) {
            this.els.comboBar.style.backgroundColor = borderColor;
        }

        if (this.els.comboPanel) {
            this.els.comboPanel.style.borderColor = borderColor;
        }

        if (this._comboScaleTimeout) clearTimeout(this._comboScaleTimeout);
        this._comboScaleTimeout = setTimeout(() => {
            this.els.comboText.style.transform = `scale(${(1 + Math.min(combo * 0.008, 0.12)).toFixed(3)}) rotate(0deg)`;
        }, 78);
    },

    animateDeathStatsCountUp(floor, kills, dmgDealt, extraStats, timeStr, isNewRecord) {
        if (this._deathCountRaf) {
            cancelAnimationFrame(this._deathCountRaf);
            this._deathCountRaf = 0;
        }
        const subEl = document.getElementById('deathSubtitle');
        const dealtEl = document.getElementById('death-stat-dmg-dealt');
        const dpsEl = document.getElementById('death-stat-dps');
        const maxHitEl = document.getElementById('death-stat-max-hit');
        const maxComboEl = document.getElementById('death-stat-max-combo');
        const parriesEl = document.getElementById('death-stat-parries');
        if (subEl) subEl.classList.remove('anim-record-flash');

        const isObj = (extraStats && typeof extraStats === 'object');
        const targetKills = Math.max(0, Math.floor(kills || 0));
        const targetDealt = Math.max(0, Math.floor(dmgDealt || 0));
        const targetDps = Math.max(0, Math.floor(isObj ? (extraStats.dps || 0) : 0));
        const targetMaxHit = Math.max(0, Math.floor(isObj ? (extraStats.maxHit || 0) : 0));
        const targetMaxCombo = Math.max(0, Math.floor(isObj ? (extraStats.maxCombo || 0) : 0));
        const targetParries = Math.max(0, Math.floor(isObj ? (extraStats.parries || 0) : 0));

        const fmtNum = (n) => n >= 100000 ? `${(n / 1000).toFixed(1)}k` : n.toLocaleString('it-IT');
        const dur = AppSettings.isLow ? 220 : 560;
        const startTime = performance.now();

        const renderValues = (ease, finished) => {
            const kVal = Math.round(targetKills * ease);
            if (subEl) {
                const baseTxt = getText('death.ripSubtitle', { floor, kills: kVal, time: timeStr }, `Piano: ${floor} | Demoni: ${kVal} | Tempo: ${timeStr}`);
                subEl.innerText = (finished && isNewRecord) ? `★ ${baseTxt} ★` : baseTxt;
            }
            if (dealtEl) dealtEl.innerText = fmtNum(Math.round(targetDealt * ease));
            if (dpsEl) dpsEl.innerText = `${fmtNum(Math.round(targetDps * ease))}/s`;
            if (maxHitEl) maxHitEl.innerText = fmtNum(Math.round(targetMaxHit * ease));
            if (maxComboEl) maxComboEl.innerText = `×${Math.round(targetMaxCombo * ease)}`;
            if (parriesEl) parriesEl.innerText = String(Math.round(targetParries * ease));
        };

        renderValues(0, false);
        const tick = (now) => {
            const raw = Math.min(1, (now - startTime) / dur);
            const ease = 1 - Math.pow(1 - raw, 3);
            renderValues(ease, raw >= 1);
            if (raw < 1) {
                this._deathCountRaf = requestAnimationFrame(tick);
            } else {
                this._deathCountRaf = 0;
                if (isNewRecord && subEl) {
                    this.triggerPulseClass(subEl, 'anim-record-flash');
                }
            }
        };
        this._deathCountRaf = requestAnimationFrame(tick);
    },

    showAnnouncer(text, colorHex, subText = '') {
        if (!this.els.announcer) return;
        const glowCol = colorHex || '#f5d0fe';
        this.els.announcerText.innerText = text;
        this.els.announcerText.style.color = glowCol;
        this.els.announcerText.style.textShadow = `0 2px 0 rgba(0, 0, 0, 0.94), 0 3px 10px rgba(0, 0, 0, 0.96), 0 0 10px ${glowCol}`;
        if (this.els.announcerSub) {
            if (subText) {
                this.els.announcerSub.innerText = subText;
                this.els.announcerSub.classList.remove('hidden');
            } else {
                this.els.announcerSub.innerText = '';
                this.els.announcerSub.classList.add('hidden');
            }
        }
        if (this.els.announcerBox) {
            this.els.announcerBox.style.setProperty('--ann-line', glowCol);
        }

        this.els.announcer.classList.remove('opacity-0', 'translate-y-4', '-translate-y-4');
        this.els.announcer.classList.add('opacity-100', 'translate-y-0');
        this.els.announcerText.style.transform = 'scale(1.06)';

        clearTimeout(this._announcerScaleTimeout);
        this._announcerScaleTimeout = setTimeout(() => {
            if (this.els.announcerText) this.els.announcerText.style.transform = 'scale(1.0)';
        }, 180);

        clearTimeout(this._announcerTimeout);
        this._announcerTimeout = setTimeout(() => {
            this.els.announcer.classList.remove('opacity-100', 'translate-y-0');
            this.els.announcer.classList.add('opacity-0', '-translate-y-4');
            this.els.announcerText.style.transform = 'scale(0.94)';
        }, subText ? 3000 : 2200);
    }
};

const ShopSystem = {
    bonus: { hp: 0, dmg: 0, speed: 0, atkSpeed: 0, crit: 0, critDmg: 0 },
    levels: { hp: 0, dmg: 0, speed: 0, atkSpeed: 0, crit: 0 },
    nodes: {},
    openedBranches: [],
    openedLanes: [],
    activeBranch: 'attack',
    inspectedNode: 'attack_root',
    _synergyInspectIdx: 0,
    totalPurchases: 0,
    _domBuilt: false,
    _nodeMap: null,
    _resizeHooked: false,

    branchOrder: ['attack', 'defense', 'utility'],

    branches: {
        attack: {
            id: 'attack', name: getText('shop.branches.attack.name', null, 'Attacco'), short: getText('shop.branches.attack.short', null, 'ATTACCO'), icon: 'fa-khanda',
            color: '#ef4444', dark: '#b91c1c', border: 'rgba(248, 113, 113, 0.76)', glow: 'rgba(239, 68, 68, 0.36)',
            bgTop: 'rgba(127, 29, 29, 0.58)', bgBot: 'rgba(42, 7, 11, 0.92)', btnTop: 'rgba(220, 38, 38, 0.95)'
        },
        defense: {
            id: 'defense', name: getText('shop.branches.defense.name', null, 'Difesa'), short: getText('shop.branches.defense.short', null, 'DIFESA'), icon: 'fa-shield-halved',
            color: '#22c55e', dark: '#15803d', border: 'rgba(74, 222, 128, 0.76)', glow: 'rgba(34, 197, 94, 0.34)',
            bgTop: 'rgba(20, 83, 45, 0.58)', bgBot: 'rgba(5, 34, 16, 0.92)', btnTop: 'rgba(22, 163, 74, 0.95)'
        },
        utility: {
            id: 'utility', name: getText('shop.branches.utility.name', null, 'Utilità'), short: getText('shop.branches.utility.short', null, 'UTILITÀ'), icon: 'fa-compass',
            color: '#38bdf8', dark: '#0284c7', border: 'rgba(125, 211, 252, 0.82)', glow: 'rgba(56, 189, 248, 0.38)',
            bgTop: 'rgba(12, 74, 110, 0.62)', bgBot: 'rgba(6, 26, 48, 0.94)', btnTop: 'rgba(2, 132, 199, 0.95)'
        }
    },

    // Layout verticale (Mobile Portrait & PC Desktop) — 6 livelli alternati (Inc 0/3 <-> Flat/TOP) su 3 vie, viewBox 420x460
    slotCoordsVertical: {
        root:   { x: 210, y: 410, lx: 50.0, ly: 89.1 },
        flat1a: { x: 74,  y: 335, lx: 17.6, ly: 72.8 },
        flat1b: { x: 210, y: 335, lx: 50.0, ly: 72.8 },
        flat1c: { x: 346, y: 335, lx: 82.4, ly: 72.8 },
        inc2a:  { x: 74,  y: 260, lx: 17.6, ly: 56.5 },
        inc2b:  { x: 210, y: 260, lx: 50.0, ly: 56.5 },
        inc2c:  { x: 346, y: 260, lx: 82.4, ly: 56.5 },
        flat2a: { x: 74,  y: 185, lx: 17.6, ly: 40.2 },
        flat2b: { x: 210, y: 185, lx: 50.0, ly: 40.2 },
        flat2c: { x: 346, y: 185, lx: 82.4, ly: 40.2 },
        inc3a:  { x: 74,  y: 110, lx: 17.6, ly: 23.9 },
        inc3b:  { x: 210, y: 110, lx: 50.0, ly: 23.9 },
        inc3c:  { x: 346, y: 110, lx: 82.4, ly: 23.9 },
        topa:   { x: 74,  y: 36,  lx: 17.6, ly: 7.8  },
        topb:   { x: 210, y: 36,  lx: 50.0, ly: 7.8  },
        topc:   { x: 346, y: 36,  lx: 82.4, ly: 7.8  }
    },

    // Layout orizzontale (Mobile Landscape) — 6 colonne da sinistra a destra su 3 corsie, viewBox 540x300
    slotCoordsHorizontal: {
        root:   { x: 44,  y: 142, lx: 8.1,  ly: 47.3 },
        flat1a: { x: 135, y: 44,  lx: 25.0, ly: 14.7 },
        flat1b: { x: 135, y: 142, lx: 25.0, ly: 47.3 },
        flat1c: { x: 135, y: 240, lx: 25.0, ly: 80.0 },
        inc2a:  { x: 226, y: 44,  lx: 41.9, ly: 14.7 },
        inc2b:  { x: 226, y: 142, lx: 41.9, ly: 47.3 },
        inc2c:  { x: 226, y: 240, lx: 41.9, ly: 80.0 },
        flat2a: { x: 317, y: 44,  lx: 58.7, ly: 14.7 },
        flat2b: { x: 317, y: 142, lx: 58.7, ly: 47.3 },
        flat2c: { x: 317, y: 240, lx: 58.7, ly: 80.0 },
        inc3a:  { x: 408, y: 44,  lx: 75.6, ly: 14.7 },
        inc3b:  { x: 408, y: 142, lx: 75.6, ly: 47.3 },
        inc3c:  { x: 408, y: 240, lx: 75.6, ly: 80.0 },
        topa:   { x: 496, y: 44,  lx: 91.9, ly: 14.7 },
        topb:   { x: 496, y: 142, lx: 91.9, ly: 47.3 },
        topc:   { x: 496, y: 240, lx: 91.9, ly: 80.0 }
    },

    synergies: [],

    branchAliases: {
        fury: 'attack',
        tempo: 'utility',
        bulwark: 'defense',
        arcane: 'utility'
    },

    nodeAliases: {
        // Legacy v5 (4-branch) -> v6 (3-macro-tree)
        fury_inc1: 'attack_root', fury_root: 'attack_root',
        fury_flat1a: 'attack_flat1a', fury_pierce: 'attack_flat1a', fury_mid_pierce: 'attack_flat1a', fury_a2: 'attack_flat1a', fury_shatter: 'attack_flat1a',
        fury_flat1b: 'attack_flat1b', fury_greed: 'attack_flat1b', fury_mid_greed: 'attack_flat1b', fury_b1: 'attack_flat1b',
        fury_inc2a: 'attack_inc2a', fury_ambush: 'attack_inc2a', fury_m1: 'attack_inc2a', fury_a1: 'attack_inc2a',
        fury_inc2b: 'attack_inc2a', fury_s1: 'attack_inc2a', fury_statAdv: 'attack_inc2a',
        fury_flat2a: 'attack_flat2a', fury_flat2b: 'attack_flat2a', fury_echo: 'attack_flat2a', fury_mid_echo: 'attack_flat2a', fury_vital: 'attack_flat2a', fury_b2: 'attack_flat2a',
        fury_top: 'attack_topa', fury_cap: 'attack_topa', fury_capstone: 'attack_topa', fury_cap_exec: 'attack_topa', fury_cap_apex: 'attack_topa',

        tempo_inc1: 'utility_root', tempo_root: 'utility_root',
        tempo_flat1a: 'utility_flat1a', tempo_feather: 'utility_flat1a', tempo_mercury: 'utility_flat1a', tempo_m1: 'utility_flat1a', tempo_a1: 'utility_flat1a',
        tempo_flat1b: 'attack_flat1b', tempo_rhythm: 'attack_flat1b', tempo_trigger: 'attack_flat1b', tempo_mid_rhythm: 'attack_flat1b', tempo_b1: 'attack_flat1b',
        tempo_inc2a: 'utility_inc2a', tempo_statAdv: 'utility_inc2a',
        tempo_inc2b: 'attack_inc2b', tempo_s1: 'attack_inc2b',
        tempo_flat2a: 'utility_flat2a', tempo_windblade: 'utility_flat2a', tempo_mid_wind: 'utility_flat2a', tempo_a2: 'utility_flat2a',
        tempo_flat2b: 'attack_flat2b', tempo_mid_barrage: 'attack_flat2b', tempo_b2: 'attack_flat2b', tempo_permafrost: 'attack_flat2b',
        tempo_top: 'utility_topa', tempo_cap: 'utility_topa', tempo_capstone: 'utility_topa', tempo_cap_frost: 'utility_topa', tempo_cap_storm: 'attack_topb',

        bulwark_inc1: 'defense_root', bulwark_root: 'defense_root',
        bulwark_flat1a: 'defense_flat1a', bulwark_regen: 'defense_flat1a', bulwark_entry: 'defense_flat1b', bulwark_m1: 'defense_flat1a', bulwark_a1: 'defense_flat1a',
        bulwark_flat1b: 'defense_flat1c', bulwark_seismic: 'defense_flat1c', bulwark_mid_seismic: 'defense_flat1c', bulwark_a2: 'defense_flat1c',
        bulwark_inc2a: 'defense_inc2a', bulwark_statAdv: 'defense_inc2a',
        bulwark_inc2b: 'defense_inc2b', bulwark_s1: 'defense_inc2b', bulwark_adrenaline: 'defense_inc2b', bulwark_mid_adren: 'defense_inc2b', bulwark_b1: 'defense_inc2b',
        bulwark_flat2a: 'defense_flat2c', bulwark_aegis: 'defense_flat2c', bulwark_mid_twin: 'defense_topc', bulwark_b2: 'defense_flat2c',
        bulwark_flat2b: 'utility_flat2c', bulwark_cap_aegis: 'utility_flat2c',
        bulwark_top: 'defense_topa', bulwark_cap: 'defense_topa', bulwark_capstone: 'defense_topa', bulwark_cap_phoenix: 'defense_topa', bulwark_phoenix: 'defense_topa',

        arcane_inc1: 'utility_inc2b', arcane_root: 'utility_inc2b',
        arcane_flat1a: 'attack_flat1c', arcane_baptism: 'attack_flat1c', arcane_mid_baptism: 'attack_flat1c', arcane_a2: 'attack_flat1c',
        arcane_flat1b: 'utility_flat1c', arcane_magnet: 'utility_flat1c', arcane_xp: 'utility_inc2c', arcane_m1: 'utility_flat1c', arcane_b1: 'utility_flat1c',
        arcane_inc2a: 'utility_inc2b', arcane_waves: 'utility_inc2b', arcane_s1: 'utility_inc2b', arcane_a1: 'utility_inc2b',
        arcane_inc2b: 'attack_inc2c', arcane_statAdv: 'attack_inc2c',
        arcane_flat2a: 'utility_flat2b', arcane_mid_prism: 'utility_flat2b', arcane_b2: 'utility_flat2b', arcane_ascetic: 'utility_flat2b',
        arcane_flat2b: 'utility_topc', arcane_mid_ethereal: 'utility_topc', arcane_ethereal: 'utility_topc',
        arcane_top: 'utility_topb', arcane_cap: 'utility_topb', arcane_capstone: 'utility_topb', arcane_cap_triad: 'utility_topb', arcane_cap_nexus: 'utility_topb'
    },

    _fmtInc(r, maxR, baseDesc, curVal, nextVal, maxFull, maxShort = null) {
        const mShort = maxShort || maxFull;
        if (r <= 0) return getText('shop.fmtIncZero', { base: baseDesc, maxShort: mShort }, `${baseDesc} (max ${mShort}).`);
        if (r < maxR) return getText('shop.fmtIncMid', { cur: curVal, next: nextVal, maxShort: mShort }, `Attuale: ${curVal} • Prossimo: ${nextVal} (max ${mShort}).`);
        return getText('shop.fmtIncMax', { maxFull }, `${maxFull}.`);
    },

    _fmtNodeInc(nodeId, r, maxR, curVars, nextVars) {
        const p = `shop.nodes.${nodeId}`;
        return this._fmtInc(
            r, maxR,
            getText(`${p}.base`),
            getText(`${p}.cur`, curVars),
            getText(`${p}.next`, nextVars),
            getText(`${p}.maxFull`),
            getText(`${p}.maxShort`)
        );
    },

    nodeDefs: [
        // ==================== 1. ATTACCO (Inc 0/3 -> Flat 1 -> Inc 0/3 -> Flat 2 -> Inc 0/3 -> TOP) ====================
        {
            id: 'attack_root', branch: 'attack', slot: 'root', kind: 'inc', maxRank: 3,
            name: getText('shop.nodes.attack_root.name', null, 'Potenza'), short: getText('shop.nodes.attack_root.short', null, 'Potenza'), icon: 'fa-fire',
            costs: [3, 5, 7], reqs: {},
            desc: (r) => ShopSystem._fmtNodeInc('attack_root', r, 3, { val: r * 5 }, { val: (r + 1) * 5 }),
            apply: (p, r) => { p.modifiers.dmgMult += 0.05 * r; }
        },
        // Via A: Arma & Critico
        {
            id: 'attack_flat1a', branch: 'attack', slot: 'flat1a', kind: 'flat', maxRank: 1,
            name: getText('shop.nodes.attack_flat1a.name', null, 'Perforazione'), short: getText('shop.nodes.attack_flat1a.short', null, 'Perfora'), icon: 'fa-angles-right',
            costs: [12], reqs: { completedNode: 'attack_root' },
            desc: () => getText('shop.nodes.attack_flat1a.desc'),
            apply: (p) => { p.modifiers.pierceMastery = true; }
        },
        {
            id: 'attack_inc2a', branch: 'attack', slot: 'inc2a', kind: 'inc', maxRank: 3,
            name: getText('shop.nodes.attack_inc2a.name', null, 'Precisione'), short: getText('shop.nodes.attack_inc2a.short', null, 'Precisione'), icon: 'fa-bullseye',
            costs: [8, 11, 14], reqs: { completedNode: 'attack_flat1a' },
            desc: (r) => ShopSystem._fmtNodeInc('attack_inc2a', r, 3, { val: r * 4 }, { val: (r + 1) * 4 }),
            apply: (p, r) => { p.modifiers.bonusCritChance += 0.04 * r; }
        },
        {
            id: 'attack_flat2a', branch: 'attack', slot: 'flat2a', kind: 'flat', maxRank: 1,
            name: getText('shop.nodes.attack_flat2a.name', null, 'Eco Critico'), short: getText('shop.nodes.attack_flat2a.short', null, 'Eco Crit.'), icon: 'fa-burst',
            costs: [25], reqs: { completedNode: 'attack_inc2a' },
            desc: () => getText('shop.nodes.attack_flat2a.desc'),
            apply: (p) => { p.modifiers.lethalEcho = true; }
        },
        {
            id: 'attack_inc3a', branch: 'attack', slot: 'inc3a', kind: 'inc', maxRank: 3,
            name: getText('shop.nodes.attack_inc3a.name', null, 'Ferocia'), short: getText('shop.nodes.attack_inc3a.short', null, 'Ferocia'), icon: 'fa-skull-crossbones',
            costs: [16, 21, 26], reqs: { completedNode: 'attack_flat2a' },
            desc: (r) => ShopSystem._fmtNodeInc('attack_inc3a', r, 3, { val: r * 10 }, { val: (r + 1) * 10 }),
            apply: (p, r) => { p.modifiers.critDmgMult += 0.10 * r; }
        },
        {
            id: 'attack_topa', branch: 'attack', slot: 'topa', kind: 'top', maxRank: 1,
            name: getText('shop.nodes.attack_topa.name', null, 'Colpo Mortale'), short: getText('shop.nodes.attack_topa.short', null, 'Mortale'), icon: 'fa-crown',
            costs: [52], reqs: { completedNode: 'attack_inc3a' },
            desc: () => getText('shop.nodes.attack_topa.desc'),
            apply: (p) => { p.modifiers.critDmgMult += 0.35; p.modifiers.furyApex = true; }
        },
        // Via B: Cadenza & Combo
        {
            id: 'attack_flat1b', branch: 'attack', slot: 'flat1b', kind: 'flat', maxRank: 1,
            name: getText('shop.nodes.attack_flat1b.name', null, 'Ritmo'), short: getText('shop.nodes.attack_flat1b.short', null, 'Ritmo'), icon: 'fa-stopwatch',
            costs: [12], reqs: { completedNode: 'attack_root' },
            desc: () => getText('shop.nodes.attack_flat1b.desc'),
            apply: (p) => { p.modifiers.comboStep += 1; }
        },
        {
            id: 'attack_inc2b', branch: 'attack', slot: 'inc2b', kind: 'inc', maxRank: 3,
            name: getText('shop.nodes.attack_inc2b.name', null, 'Cadenza'), short: getText('shop.nodes.attack_inc2b.short', null, 'Cadenza'), icon: 'fa-gauge-high',
            costs: [8, 11, 14], reqs: { completedNode: 'attack_flat1b' },
            desc: (r) => ShopSystem._fmtNodeInc('attack_inc2b', r, 3, { val: r * 5 }, { val: (r + 1) * 5 }),
            apply: (p, r) => { p.modifiers.bonusAtkSpeed += 0.05 * r; }
        },
        {
            id: 'attack_flat2b', branch: 'attack', slot: 'flat2b', kind: 'flat', maxRank: 1,
            name: getText('shop.nodes.attack_flat2b.name', null, 'Raffica 5x'), short: getText('shop.nodes.attack_flat2b.short', null, 'Raffica'), icon: 'fa-forward-fast',
            costs: [25], reqs: { completedNode: 'attack_inc2b' },
            desc: () => getText('shop.nodes.attack_flat2b.desc'),
            apply: (p) => { p.modifiers.carpetFire = true; }
        },
        {
            id: 'attack_inc3b', branch: 'attack', slot: 'inc3b', kind: 'inc', maxRank: 3,
            name: getText('shop.nodes.attack_inc3b.name', null, 'Agguato'), short: getText('shop.nodes.attack_inc3b.short', null, 'Agguato'), icon: 'fa-bolt-lightning',
            costs: [16, 21, 26], reqs: { completedNode: 'attack_flat2b' },
            desc: (r) => ShopSystem._fmtNodeInc('attack_inc3b', r, 3, { val: r * 7 }, { val: (r + 1) * 7 }),
            apply: (p, r) => { p.modifiers.openerDmg = true; p.modifiers.openerDmgBonus += 0.07 * r; }
        },
        {
            id: 'attack_topb', branch: 'attack', slot: 'topb', kind: 'top', maxRank: 1,
            name: getText('shop.nodes.attack_topb.name', null, 'Tempesta'), short: getText('shop.nodes.attack_topb.short', null, 'Tempesta'), icon: 'fa-bolt',
            costs: [52], reqs: { completedNode: 'attack_inc3b' },
            desc: () => getText('shop.nodes.attack_topb.desc'),
            apply: (p) => { p.modifiers.tempoStormDirect = true; }
        },
        // Via C: Totem Offensivo
        {
            id: 'attack_flat1c', branch: 'attack', slot: 'flat1c', kind: 'flat', maxRank: 1,
            name: getText('shop.nodes.attack_flat1c.name', null, 'Infusione'), short: getText('shop.nodes.attack_flat1c.short', null, 'Infusione'), icon: 'fa-wand-magic-sparkles',
            costs: [12], reqs: { completedNode: 'attack_root' },
            desc: () => getText('shop.nodes.attack_flat1c.desc'),
            apply: (p) => { p.modifiers.totemBaptism = true; }
        },
        {
            id: 'attack_inc2c', branch: 'attack', slot: 'inc2c', kind: 'inc', maxRank: 3,
            name: getText('shop.nodes.attack_inc2c.name', null, 'Furia Runica'), short: getText('shop.nodes.attack_inc2c.short', null, 'F. Runica'), icon: 'fa-monument',
            costs: [8, 11, 14], reqs: { completedNode: 'attack_flat1c' },
            desc: (r) => ShopSystem._fmtNodeInc('attack_inc2c', r, 3, { val: r * 7 }, { val: (r + 1) * 7 }),
            apply: (p, r) => { p.modifiers.totemDmgMult += 0.07 * r; }
        },
        {
            id: 'attack_flat2c', branch: 'attack', slot: 'flat2c', kind: 'flat', maxRank: 1,
            name: getText('shop.nodes.attack_flat2c.name', null, 'Frequenza'), short: getText('shop.nodes.attack_flat2c.short', null, 'Frequenza'), icon: 'fa-tower-broadcast',
            costs: [25], reqs: { completedNode: 'attack_inc2c' },
            desc: () => getText('shop.nodes.attack_flat2c.desc'),
            apply: (p) => { p.modifiers.totemWaveSpeedMult += 0.30; }
        },
        {
            id: 'attack_inc3c', branch: 'attack', slot: 'inc3c', kind: 'inc', maxRank: 3,
            name: getText('shop.nodes.attack_inc3c.name', null, 'Sovraccarico'), short: getText('shop.nodes.attack_inc3c.short', null, 'Carica'), icon: 'fa-radiation',
            costs: [16, 21, 26], reqs: { completedNode: 'attack_flat2c' },
            desc: (r) => ShopSystem._fmtNodeInc('attack_inc3c', r, 3, { v1: r * 5, v2: r * 3 }, { v1: (r + 1) * 5, v2: (r + 1) * 3 }),
            apply: (p, r) => {
                p.modifiers.totemActiveBonus = (p.modifiers.totemActiveBonus || 0) + 0.05 * r;
                p.modifiers.totemWeaponDmgBonus = (p.modifiers.totemWeaponDmgBonus || 0) + 0.03 * r;
            }
        },
        {
            id: 'attack_topc', branch: 'attack', slot: 'topc', kind: 'top', maxRank: 1,
            name: getText('shop.nodes.attack_topc.name', null, 'Sentinella Runica'), short: getText('shop.nodes.attack_topc.short', null, 'Sentinella'), icon: 'fa-crosshairs',
            costs: [52], reqs: { completedNode: 'attack_inc3c' },
            desc: () => getText('shop.nodes.attack_topc.desc'),
            apply: (p) => { p.modifiers.totemSentinel = true; }
        },

        // ==================== 2. DIFESA (Inc 0/3 -> Flat 1 -> Inc 0/3 -> Flat 2 -> Inc 0/3 -> TOP) ====================
        {
            id: 'defense_root', branch: 'defense', slot: 'root', kind: 'inc', maxRank: 3,
            name: getText('shop.nodes.defense_root.name', null, 'Tempra'), short: getText('shop.nodes.defense_root.short', null, 'Tempra'), icon: 'fa-shield-halved',
            costs: [3, 5, 7], reqs: {},
            desc: (r) => {
                const hpStep = ShopSystem.getHpGainForCurrentFloor();
                if (r <= 0) return getText('shop.nodes.defense_root.descZero', { hpStep }, `+${hpStep} HP Max (scala col piano) e +2 Armatura per grado (max 3 gradi).`);
                if (r < 3) return getText('shop.nodes.defense_root.descMid', { armor: r * 2, hpStep, r }, `Attuale: +${r * 2} Armatura • Prossimo: +${hpStep} HP Max, +2 Armatura (${r}/3).`);
                return getText('shop.nodes.defense_root.descMax', { totalHp: ShopSystem.bonus.hp || (hpStep * 3) }, `+6 Armatura e +${ShopSystem.bonus.hp || (hpStep * 3)} HP Massimi ottenuti.`);
            },
            apply: (p, r) => { p.modifiers.treeArmor += 2 * r; }
        },
        // Via A: Vitalità & Cure
        {
            id: 'defense_flat1a', branch: 'defense', slot: 'flat1a', kind: 'flat', maxRank: 1,
            name: getText('shop.nodes.defense_flat1a.name', null, 'Rigenerazione'), short: getText('shop.nodes.defense_flat1a.short', null, 'Rigenera'), icon: 'fa-heart-pulse',
            costs: [12], reqs: { completedNode: 'defense_root' },
            desc: () => getText('shop.nodes.defense_flat1a.desc'),
            apply: (p) => { p.modifiers.outOfCombatRegen = true; }
        },
        {
            id: 'defense_inc2a', branch: 'defense', slot: 'inc2a', kind: 'inc', maxRank: 3,
            name: getText('shop.nodes.defense_inc2a.name', null, 'Linfa Vitale'), short: getText('shop.nodes.defense_inc2a.short', null, 'Linfa'), icon: 'fa-heart',
            costs: [8, 11, 14], reqs: { completedNode: 'defense_flat1a' },
            desc: (r) => ShopSystem._fmtNodeInc('defense_inc2a', r, 3, { val: r * 7 }, { val: (r + 1) * 7 }),
            apply: (p, r) => { p.stats.maxHp = Math.floor(p.stats.maxHp * (1 + 0.07 * r)); }
        },
        {
            id: 'defense_flat2a', branch: 'defense', slot: 'flat2a', kind: 'flat', maxRank: 1,
            name: getText('shop.nodes.defense_flat2a.name', null, 'Ristoro'), short: getText('shop.nodes.defense_flat2a.short', null, 'Ristoro'), icon: 'fa-droplet',
            costs: [25], reqs: { completedNode: 'defense_inc2a' },
            desc: () => getText('shop.nodes.defense_flat2a.desc'),
            apply: (p) => { p.modifiers.killHealEvery10 = true; }
        },
        {
            id: 'defense_inc3a', branch: 'defense', slot: 'inc3a', kind: 'inc', maxRank: 3,
            name: getText('shop.nodes.defense_inc3a.name', null, 'Benedizione'), short: getText('shop.nodes.defense_inc3a.short', null, 'Cure+'), icon: 'fa-hand-holding-heart',
            costs: [16, 21, 26], reqs: { completedNode: 'defense_flat2a' },
            desc: (r) => ShopSystem._fmtNodeInc('defense_inc3a', r, 3, { val: r * 10 }, { val: (r + 1) * 10 }),
            apply: (p, r) => { p.modifiers.healEfficiencyBonus += 0.10 * r; }
        },
        {
            id: 'defense_topa', branch: 'defense', slot: 'topa', kind: 'top', maxRank: 1,
            name: getText('shop.nodes.defense_topa.name', null, 'Scudo della Fenice'), short: getText('shop.nodes.defense_topa.short', null, 'Fenice'), icon: 'fa-fire-flame-curved',
            costs: [52], reqs: { completedNode: 'defense_inc3a' },
            desc: () => getText('shop.nodes.defense_topa.desc'),
            apply: (p) => { p.modifiers.phoenixShield = true; }
        },
        // Via B: Armatura & Resistenza
        {
            id: 'defense_flat1b', branch: 'defense', slot: 'flat1b', kind: 'flat', maxRank: 1,
            name: getText('shop.nodes.defense_flat1b.name', null, 'Barriera'), short: getText('shop.nodes.defense_flat1b.short', null, 'Barriera'), icon: 'fa-circle-dot',
            costs: [12], reqs: { completedNode: 'defense_root' },
            desc: () => getText('shop.nodes.defense_flat1b.desc'),
            apply: (p) => { p.modifiers.entryBarrier = true; }
        },
        {
            id: 'defense_inc2b', branch: 'defense', slot: 'inc2b', kind: 'inc', maxRank: 3,
            name: getText('shop.nodes.defense_inc2b.name', null, 'Corazza'), short: getText('shop.nodes.defense_inc2b.short', null, 'Corazza'), icon: 'fa-shield',
            costs: [8, 11, 14], reqs: { completedNode: 'defense_flat1b' },
            desc: (r) => ShopSystem._fmtNodeInc('defense_inc2b', r, 3, { val: r * 3 }, { val: (r + 1) * 3 }),
            apply: (p, r) => { p.modifiers.treeArmor += 3 * r; }
        },
        {
            id: 'defense_flat2b', branch: 'defense', slot: 'flat2b', kind: 'flat', maxRank: 1,
            name: getText('shop.nodes.defense_flat2b.name', null, 'Pelle di Ferro'), short: getText('shop.nodes.defense_flat2b.short', null, 'P. Ferro'), icon: 'fa-gem',
            costs: [25], reqs: { completedNode: 'defense_inc2b' },
            desc: () => getText('shop.nodes.defense_flat2b.desc'),
            apply: (p) => { p.modifiers.ironSkinCap = true; }
        },
        {
            id: 'defense_inc3b', branch: 'defense', slot: 'inc3b', kind: 'inc', maxRank: 3,
            name: getText('shop.nodes.defense_inc3b.name', null, 'Tenacia'), short: getText('shop.nodes.defense_inc3b.short', null, 'Tenacia'), icon: 'fa-anchor',
            costs: [16, 21, 26], reqs: { completedNode: 'defense_flat2b' },
            desc: (r) => ShopSystem._fmtNodeInc('defense_inc3b', r, 3, { val: r * 7 }, { val: (r + 1) * 7 }),
            apply: (p, r) => { p.modifiers.lowHpDmgRed = true; p.modifiers.lowHpDmgRedBonus += 0.07 * r; }
        },
        {
            id: 'defense_topb', branch: 'defense', slot: 'topb', kind: 'top', maxRank: 1,
            name: getText('shop.nodes.defense_topb.name', null, 'Colosso'), short: getText('shop.nodes.defense_topb.short', null, 'Colosso'), icon: 'fa-chess-rook',
            costs: [52], reqs: { completedNode: 'defense_inc3b' },
            desc: () => getText('shop.nodes.defense_topb.desc'),
            apply: (p) => { p.modifiers.colossusActive = true; p.modifiers.treeArmor += 10; p.stats.maxHp = Math.floor(p.stats.maxHp * 1.20); }
        },
        // Via C: Scudo Cinetico
        {
            id: 'defense_flat1c', branch: 'defense', slot: 'flat1c', kind: 'flat', maxRank: 1,
            name: getText('shop.nodes.defense_flat1c.name', null, 'Urto Sismico'), short: getText('shop.nodes.defense_flat1c.short', null, 'Urto'), icon: 'fa-wifi',
            costs: [12], reqs: { completedNode: 'defense_root' },
            desc: () => getText('shop.nodes.defense_flat1c.desc'),
            apply: (p) => { p.modifiers.seismicShield = true; }
        },
        {
            id: 'defense_inc2c', branch: 'defense', slot: 'inc2c', kind: 'inc', maxRank: 3,
            name: getText('shop.nodes.defense_inc2c.name', null, 'Bastione'), short: getText('shop.nodes.defense_inc2c.short', null, 'Bastione'), icon: 'fa-shield-heart',
            costs: [8, 11, 14], reqs: { completedNode: 'defense_flat1c' },
            desc: (r) => ShopSystem._fmtNodeInc('defense_inc2c', r, 3, { val: (r * 0.40).toFixed(1) }, { val: ((r + 1) * 0.40).toFixed(1) }),
            apply: (p, r) => { p.modifiers.shieldDurationAdd += 0.40 * r; }
        },
        {
            id: 'defense_flat2c', branch: 'defense', slot: 'flat2c', kind: 'flat', maxRank: 1,
            name: getText('shop.nodes.defense_flat2c.name', null, 'Egida Auto'), short: getText('shop.nodes.defense_flat2c.short', null, 'Egida Auto'), icon: 'fa-rotate',
            costs: [25], reqs: { completedNode: 'defense_inc2c' },
            desc: () => getText('shop.nodes.defense_flat2c.desc'),
            apply: (p) => { p.modifiers.shieldActive = true; }
        },
        {
            id: 'defense_inc3c', branch: 'defense', slot: 'inc3c', kind: 'inc', maxRank: 3,
            name: getText('shop.nodes.defense_inc3c.name', null, 'Frenesia Egida'), short: getText('shop.nodes.defense_inc3c.short', null, 'Atk Scudo'), icon: 'fa-bolt',
            costs: [16, 21, 26], reqs: { completedNode: 'defense_flat2c' },
            desc: (r) => ShopSystem._fmtNodeInc('defense_inc3c', r, 3, { val: r * 6 }, { val: (r + 1) * 6 }),
            apply: (p, r) => { p.modifiers.shieldAtkSpeedBonus = Math.max(p.modifiers.shieldAtkSpeedBonus || 0, 0.06 * r); }
        },
        {
            id: 'defense_topc', branch: 'defense', slot: 'topc', kind: 'top', maxRank: 1,
            name: getText('shop.nodes.defense_topc.name', null, 'Egida Gemella'), short: getText('shop.nodes.defense_topc.short', null, 'Egida 2x'), icon: 'fa-clone',
            costs: [52], reqs: { completedNode: 'defense_inc3c' },
            desc: () => getText('shop.nodes.defense_topc.desc'),
            apply: (p) => { p.modifiers.twinKinetic = true; }
        },

        // ==================== 3. UTILITÀ (Inc 0/3 -> Flat 1 -> Inc 0/3 -> Flat 2 -> Inc 0/3 -> TOP) ====================
        {
            id: 'utility_root', branch: 'utility', slot: 'root', kind: 'inc', maxRank: 3,
            name: getText('shop.nodes.utility_root.name', null, 'Maestria del Tempo'), short: getText('shop.nodes.utility_root.short', null, 'Tempo'), icon: 'fa-hourglass-half',
            costs: [3, 5, 7], reqs: {},
            desc: (r) => ShopSystem._fmtNodeInc('utility_root', r, 3, { v1: r * 3, v2: r * 5 }, { v1: (r + 1) * 3, v2: (r + 1) * 5 }),
            apply: (p, r) => {
                p.modifiers.speedMult += 0.03 * r;
                p.modifiers.globalCdrMult = Math.max(0.50, (p.modifiers.globalCdrMult || 1.0) - 0.05 * r);
            }
        },
        // Via A: Scatto Tattico & Controllo
        {
            id: 'utility_flat1a', branch: 'utility', slot: 'flat1a', kind: 'flat', maxRank: 1,
            name: getText('shop.nodes.utility_flat1a.name', null, 'Scatto Fantasma'), short: getText('shop.nodes.utility_flat1a.short', null, 'Fantasma'), icon: 'fa-person-running',
            costs: [12], reqs: { completedNode: 'utility_root' },
            desc: () => getText('shop.nodes.utility_flat1a.desc'),
            apply: (p) => { p.modifiers.dashInvul = true; }
        },
        {
            id: 'utility_inc2a', branch: 'utility', slot: 'inc2a', kind: 'inc', maxRank: 3,
            name: getText('shop.nodes.utility_inc2a.name', null, 'Slancio'), short: getText('shop.nodes.utility_inc2a.short', null, 'Slancio'), icon: 'fa-wind',
            costs: [8, 11, 14], reqs: { completedNode: 'utility_flat1a' },
            desc: (r) => ShopSystem._fmtNodeInc('utility_inc2a', r, 3, { val: r * 8 }, { val: (r + 1) * 8 }),
            apply: (p, r) => { p.modifiers.dashCooldownMult = Math.max(0.45, p.modifiers.dashCooldownMult - 0.08 * r); }
        },
        {
            id: 'utility_flat2a', branch: 'utility', slot: 'flat2a', kind: 'flat', maxRank: 1,
            name: getText('shop.nodes.utility_flat2a.name', null, 'Lama Vento'), short: getText('shop.nodes.utility_flat2a.short', null, 'L. Vento'), icon: 'fa-bolt-lightning',
            costs: [25], reqs: { completedNode: 'utility_inc2a' },
            desc: () => getText('shop.nodes.utility_flat2a.desc'),
            apply: (p) => { p.modifiers.dashCritsEnabled = true; }
        },
        {
            id: 'utility_inc3a', branch: 'utility', slot: 'inc3a', kind: 'inc', maxRank: 3,
            name: getText('shop.nodes.utility_inc3a.name', null, 'Slancio Tattico'), short: getText('shop.nodes.utility_inc3a.short', null, 'Tattico'), icon: 'fa-crosshairs',
            costs: [16, 21, 26], reqs: { completedNode: 'utility_flat2a' },
            desc: (r) => ShopSystem._fmtNodeInc('utility_inc3a', r, 3, { v1: (r * 0.5).toFixed(1), v2: r * 6 }, { v1: ((r + 1) * 0.5).toFixed(1), v2: (r + 1) * 6 }),
            apply: (p, r) => {
                p.modifiers.comboDecayAdd += 0.5 * r;
                p.modifiers.ccDmgBonus = (p.modifiers.ccDmgBonus || 0) + 0.06 * r;
            }
        },
        {
            id: 'utility_topa', branch: 'utility', slot: 'topa', kind: 'top', maxRank: 1,
            name: getText('shop.nodes.utility_topa.name', null, 'Scatto Glaciale'), short: getText('shop.nodes.utility_topa.short', null, 'Glaciale'), icon: 'fa-snowflake',
            costs: [52], reqs: { completedNode: 'utility_inc3a' },
            desc: () => getText('shop.nodes.utility_topa.desc'),
            apply: (p) => { p.modifiers.permafrostMastery = true; }
        },
        // Via B: Totem, Debuff & CDR
        {
            id: 'utility_flat1b', branch: 'utility', slot: 'flat1b', kind: 'flat', maxRank: 1,
            name: getText('shop.nodes.utility_flat1b.name', null, 'Onda Istantanea'), short: getText('shop.nodes.utility_flat1b.short', null, 'Onda 0s'), icon: 'fa-wave-square',
            costs: [12], reqs: { completedNode: 'utility_root' },
            desc: () => getText('shop.nodes.utility_flat1b.desc'),
            apply: (p) => { p.modifiers.totemInstantWave = true; }
        },
        {
            id: 'utility_inc2b', branch: 'utility', slot: 'inc2b', kind: 'inc', maxRank: 3,
            name: getText('shop.nodes.utility_inc2b.name', null, 'Sintonia'), short: getText('shop.nodes.utility_inc2b.short', null, 'Sintonia'), icon: 'fa-hurricane',
            costs: [8, 11, 14], reqs: { completedNode: 'utility_flat1b' },
            desc: (r) => ShopSystem._fmtNodeInc('utility_inc2b', r, 3, { val: r * 8 }, { val: (r + 1) * 8 }),
            apply: (p, r) => { p.modifiers.totemCooldownMult = Math.max(0.40, (p.modifiers.totemCooldownMult || 1.0) - 0.08 * r); }
        },
        {
            id: 'utility_flat2b', branch: 'utility', slot: 'flat2b', kind: 'flat', maxRank: 1,
            name: getText('shop.nodes.utility_flat2b.name', null, 'Eco del Bioma'), short: getText('shop.nodes.utility_flat2b.short', null, 'Bioma'), icon: 'fa-sun',
            costs: [25], reqs: { completedNode: 'utility_inc2b' },
            desc: () => getText('shop.nodes.utility_flat2b.desc'),
            apply: (p) => { p.modifiers.prismaticSurgeBoost = true; }
        },
        {
            id: 'utility_inc3b', branch: 'utility', slot: 'inc3b', kind: 'inc', maxRank: 3,
            name: getText('shop.nodes.utility_inc3b.name', null, 'Risonanza'), short: getText('shop.nodes.utility_inc3b.short', null, 'Raggio+'), icon: 'fa-arrows-left-right-to-line',
            costs: [16, 21, 26], reqs: { completedNode: 'utility_flat2b' },
            desc: (r) => ShopSystem._fmtNodeInc('utility_inc3b', r, 3, { v1: r * 8, v2: r * 4 }, { v1: (r + 1) * 8, v2: (r + 1) * 4 }),
            apply: (p, r) => {
                p.modifiers.totemRadiusMult += 0.08 * r;
                p.modifiers.totemDurationMult = (p.modifiers.totemDurationMult || 1.0) + 0.08 * r;
                p.modifiers.totemVulnBonus = (p.modifiers.totemVulnBonus || 0) + 0.04 * r;
            }
        },
        {
            id: 'utility_topb', branch: 'utility', slot: 'topb', kind: 'top', maxRank: 1,
            name: getText('shop.nodes.utility_topb.name', null, 'Triade Arcana'), short: getText('shop.nodes.utility_topb.short', null, 'Triade'), icon: 'fa-cubes',
            costs: [52], reqs: { completedNode: 'utility_inc3b' },
            desc: () => getText('shop.nodes.utility_topb.desc'),
            apply: (p) => { p.modifiers.bonusMaxTotems += 1; p.modifiers.totemSovereignty = true; }
        },
        // Via C: Risorse, Essenze & Ascensione
        {
            id: 'utility_flat1c', branch: 'utility', slot: 'flat1c', kind: 'flat', maxRank: 1,
            name: getText('shop.nodes.utility_flat1c.name', null, 'Magnete'), short: getText('shop.nodes.utility_flat1c.short', null, 'Magnete'), icon: 'fa-magnet',
            costs: [12], reqs: { completedNode: 'utility_root' },
            desc: () => getText('shop.nodes.utility_flat1c.desc'),
            apply: (p) => { p.modifiers.coinMagnet = true; }
        },
        {
            id: 'utility_inc2c', branch: 'utility', slot: 'inc2c', kind: 'inc', maxRank: 3,
            name: getText('shop.nodes.utility_inc2c.name', null, 'Catalizzatore'), short: getText('shop.nodes.utility_inc2c.short', null, 'Ulti+'), icon: 'fa-star',
            costs: [8, 11, 14], reqs: { completedNode: 'utility_flat1c' },
            desc: (r) => ShopSystem._fmtNodeInc('utility_inc2c', r, 3, { val: r * 10 }, { val: (r + 1) * 10 }),
            apply: (p, r) => { p.modifiers.ultChargeBonus += 0.10 * r; }
        },
        {
            id: 'utility_flat2c', branch: 'utility', slot: 'flat2c', kind: 'flat', maxRank: 1,
            name: getText('shop.nodes.utility_flat2c.name', null, 'Riflesso Scudo'), short: getText('shop.nodes.utility_flat2c.short', null, 'Riflesso'), icon: 'fa-shield-virus',
            costs: [25], reqs: { completedNode: 'utility_inc2c' },
            desc: () => getText('shop.nodes.utility_flat2c.desc'),
            apply: (p) => { p.modifiers.bulwarkCapstone = true; }
        },
        {
            id: 'utility_inc3c', branch: 'utility', slot: 'inc3c', kind: 'inc', maxRank: 3,
            name: getText('shop.nodes.utility_inc3c.name', null, 'Saggezza'), short: getText('shop.nodes.utility_inc3c.short', null, 'Saggezza'), icon: 'fa-book-open',
            costs: [16, 21, 26], reqs: { completedNode: 'utility_flat2c' },
            desc: (r) => ShopSystem._fmtNodeInc('utility_inc3c', r, 3, { v1: r * 10, v2: r * 4 }, { v1: (r + 1) * 10, v2: (r + 1) * 4 }),
            apply: (p, r) => {
                p.modifiers.xpMult += 0.10 * r;
                p.modifiers.essenceDurationMult += 0.10 * r;
                p.modifiers.essenceActiveDmgBonus = (p.modifiers.essenceActiveDmgBonus || 0) + 0.04 * r;
            }
        },
        {
            id: 'utility_topc', branch: 'utility', slot: 'topc', kind: 'top', maxRank: 1,
            name: getText('shop.nodes.utility_topc.name', null, 'Ascensione Infinita'), short: getText('shop.nodes.utility_topc.short', null, 'Ascesa+'), icon: 'fa-meteor',
            costs: [52], reqs: { completedNode: 'utility_inc3c' },
            desc: () => getText('shop.nodes.utility_topc.desc'),
            apply: (p) => { p.modifiers.ultDurationPerKill = true; }
        }
    ],

    _ensureNodeMap() {
        if (!this._nodeMap) {
            this._nodeMap = {};
            for (let i = 0; i < this.nodeDefs.length; i++) {
                this._nodeMap[this.nodeDefs[i].id] = this.nodeDefs[i];
            }
        }
        return this._nodeMap;
    },

    getBranchCapstoneIds(branchId) {
        return [`${branchId}_topa`, `${branchId}_topb`, `${branchId}_topc`];
    },

    getBranchCapstoneId(branchId) {
        return `${branchId}_topa`;
    },

    getBranchTopCount(branchId) {
        const ids = this.getBranchCapstoneIds(branchId);
        let c = 0;
        for (let i = 0; i < ids.length; i++) {
            if (this.isNodeCompleted(ids[i])) c++;
        }
        return c;
    },

    resolveNodeId(id) {
        if (!id) return id;
        const map = this._ensureNodeMap();
        if (map[id]) return id;
        return this.nodeAliases[id] || id;
    },

    getNodeDef(id) {
        const canonical = this.resolveNodeId(id);
        return this._ensureNodeMap()[canonical] || null;
    },

    getBranchNodes(branchId) {
        return this.nodeDefs.filter(n => n.branch === branchId);
    },

    getRank(nodeId) {
        if (!this.nodes) return 0;
        const canonical = this.resolveNodeId(nodeId);
        const def = this._ensureNodeMap()[canonical];
        let r = this.nodes[canonical] || 0;
        if (!r && nodeId !== canonical && this.nodes[nodeId]) r = this.nodes[nodeId];
        return def ? Math.min(def.maxRank, r) : r;
    },

    hasNode(nodeId) {
        return this.getRank(nodeId) > 0;
    },

    isNodeCompleted(nodeId) {
        const def = this.getNodeDef(nodeId);
        if (!def) return false;
        return this.getRank(def.id) >= def.maxRank;
    },

    hasBranchFlatPeak(branchId) {
        return this.nodeDefs.some(n => n.branch === branchId && n.kind === 'flat' && this.isNodeCompleted(n.id));
    },

    getActiveSynergies() {
        return [];
    },

    hasMastery(type, tier) {
        if (type === 'hp') return tier === 1 ? (this.hasNode('defense_flat1a') || this.hasNode('defense_flat1b')) : this.hasNode('defense_topa');
        if (type === 'dmg') return tier === 1 ? this.hasNode('attack_flat1a') : this.hasNode('attack_flat2a');
        if (type === 'speed') return tier === 1 ? this.hasNode('utility_flat1a') : this.hasNode('utility_topa');
        if (type === 'atkSpeed') return tier === 1 ? (this.hasNode('attack_flat1b') || this.hasNode('attack_flat2b')) : this.hasNode('attack_topb');
        if (type === 'crit') return this.hasNode('attack_flat2a');
        return this.hasNode(type);
    },

    getBranchCompletedPeaks(branchId, includeTop = false) {
        let count = 0;
        for (let i = 0; i < this.nodeDefs.length; i++) {
            const n = this.nodeDefs[i];
            if (n.branch !== branchId) continue;
            if (!includeTop && n.kind === 'top') continue;
            if (this.isNodeCompleted(n.id)) count++;
        }
        return count;
    },

    getBranchProgressPct(branchId) {
        let earned = 0;
        let maxTotal = 0;
        for (let i = 0; i < this.nodeDefs.length; i++) {
            const n = this.nodeDefs[i];
            if (n.branch !== branchId) continue;
            earned += this.getRank(n.id);
            maxTotal += n.maxRank;
        }
        return maxTotal > 0 ? Math.min(100, Math.round((earned / maxTotal) * 100)) : 0;
    },

    getBranchPoints(branchId) {
        return this.getBranchCompletedPeaks(branchId, true);
    },

    getBranchMaxPoints(branchId) {
        return this.getBranchNodes(branchId).length;
    },

    getUnlockedPeakCount() {
        let count = 0;
        for (let i = 0; i < this.nodeDefs.length; i++) {
            if (this.isNodeCompleted(this.nodeDefs[i].id)) count++;
        }
        return count;
    },

    getTotalPeakCount() {
        return this.nodeDefs.length;
    },

    getUnlockedCapstoneCount() {
        let count = 0;
        for (let i = 0; i < this.nodeDefs.length; i++) {
            if (this.nodeDefs[i].kind === 'top' && this.isNodeCompleted(this.nodeDefs[i].id)) count++;
        }
        return count;
    },

    isLockedByChoice() {
        return false;
    },

    isCapstoneCapped() {
        return false;
    },

    getNodeMissingReq(nodeId) {
        const def = this.getNodeDef(nodeId);
        if (!def) return getText('shop.missingNode', null, 'Nodo inesistente');
        const reqs = def.reqs || {};
        if (reqs.completedNode && !this.isNodeCompleted(reqs.completedNode)) {
            const parentDef = this.getNodeDef(reqs.completedNode);
            if (parentDef && parentDef.maxRank > 1) {
                const cur = this.getRank(parentDef.id);
                return `${parentDef.short} ${cur}/${parentDef.maxRank}`;
            }
            return getText('shop.reqServe', { name: parentDef ? parentDef.short : reqs.completedNode }, `Serve ${parentDef ? parentDef.short : reqs.completedNode}`);
        }
        return null;
    },

    canUnlockNode(nodeId) {
        const def = this.getNodeDef(nodeId);
        if (!def) return false;
        const rank = this.getRank(def.id);
        if (rank >= def.maxRank) return false;
        return this.getNodeMissingReq(def.id) === null;
    },

    getNodeLaneKey(def) {
        if (!def || !def.slot || def.slot === 'root') return null;
        const ch = def.slot.charAt(def.slot.length - 1);
        if (ch !== 'a' && ch !== 'b' && ch !== 'c') return null;
        return `${def.branch}:${ch}`;
    },

    getNodeSurchargeInfo(nodeId) {
        const def = this.getNodeDef(nodeId);
        if (!def || this.isNodeCompleted(def.id)) {
            return { mult: 1.0, pct: 0, label: '' };
        }
        // 1. Sovrapprezzo progressivo sui TOP successivi: 1° = 0%, 2° = +50%, 3° = +110%, 4°+ = +70% extra ciascuno
        if (def.kind === 'top') {
            const tops = this.getUnlockedCapstoneCount();
            if (tops <= 0) return { mult: 1.0, pct: 0, label: '' };
            const mult = tops === 1 ? 1.50 : (tops === 2 ? 2.10 : (2.10 + (tops - 2) * 0.70));
            const pct = Math.round((mult - 1) * 100);
            return { mult, pct, label: getText('shop.surchargeTop', { n: tops + 1, pct }, `${tops + 1}° TOP +${pct}%`) };
        }
        // 2. Radice: 1° albero = 0%, 2° albero = +25%, 3° albero = +55%
        if (def.slot === 'root') {
            const list = this.openedBranches || [];
            const existingIdx = list.indexOf(def.branch);
            const idx = existingIdx >= 0 ? existingIdx : list.length;
            if (idx <= 0) return { mult: 1.0, pct: 0, label: '' };
            const mult = idx === 1 ? 1.25 : 1.55;
            const pct = Math.round((mult - 1) * 100);
            return { mult, pct, label: getText('shop.surchargeBranch', { n: idx + 1, pct }, `${idx + 1}° ALBERO +${pct}%`) };
        }
        // 3. Tassa di espansione sulle Vie secondarie: 1ª via = 0%, 2ª = +25%, 3ª = +55%, 4ª+ = +90% (+35% per via extra)
        const laneKey = this.getNodeLaneKey(def);
        if (!laneKey) return { mult: 1.0, pct: 0, label: '' };
        const list = this.openedLanes || [];
        const existingIdx = list.indexOf(laneKey);
        const idx = existingIdx >= 0 ? existingIdx : list.length;
        if (idx <= 0) return { mult: 1.0, pct: 0, label: '' };
        const mult = idx === 1 ? 1.25 : (idx === 2 ? 1.55 : (1.90 + (idx - 3) * 0.35));
        const pct = Math.round((mult - 1) * 100);
        return { mult, pct, label: getText('shop.surchargeLane', { n: idx + 1, pct }, `${idx + 1}ª VIA +${pct}%`) };
    },

    isNodeDiscounted(nodeIdOrDef) {
        const def = typeof nodeIdOrDef === 'string' ? this.getNodeDef(nodeIdOrDef) : nodeIdOrDef;
        return !!(def && typeof PathSystem !== 'undefined' && PathSystem.isNodeDiscounted && PathSystem.isNodeDiscounted(def));
    },

    getNodeCost(nodeId) {
        const def = this.getNodeDef(nodeId);
        if (!def) return 999;
        const rank = this.getRank(def.id);
        if (rank >= def.maxRank) return 0;
        const base = (typeof def.costs === 'function')
            ? Math.max(1, Math.round(def.costs(rank)))
            : Math.max(1, def.costs[Math.min(rank, def.costs.length - 1)] || 10);
        const globalMult = 1.05;
        const discountMult = this.isNodeDiscounted(def) ? 0.85 : 1.0;
        const surcharge = this.getNodeSurchargeInfo(def.id);
        return Math.max(1, Math.round(base * globalMult * discountMult * surcharge.mult));
    },

    getBranchAffordableCount(branchId) {
        const coins = (typeof Game !== 'undefined' && Game.coins) ? Game.coins : 0;
        let count = 0;
        const list = this.getBranchNodes(branchId);
        for (let i = 0; i < list.length; i++) {
            const n = list[i];
            if (this.canUnlockNode(n.id) && coins >= this.getNodeCost(n.id)) count++;
        }
        return count;
    },

    getHpGainForCurrentFloor() {
        let f = (typeof Game !== 'undefined' && Game.floor) ? Game.floor : 1;
        return 16 + Math.floor((f - 1) * 1.5);
    },

    _syncLegacyLevels() {
        this.levels.hp = this.getRank('defense_root') + this.getRank('defense_inc2a');
        this.levels.dmg = this.getRank('attack_root');
        this.levels.speed = this.getRank('utility_root') + this.getRank('utility_inc2a');
        this.levels.atkSpeed = this.getRank('attack_inc2b');
        this.levels.crit = this.getRank('attack_inc2a');
    },

    recalculateCosts() {
        this._syncLegacyLevels();
    },

    applyMasteriesToPlayer(p) {
        if (!p || !p.modifiers) return;
        for (let i = 0; i < this.nodeDefs.length; i++) {
            const n = this.nodeDefs[i];
            const r = this.getRank(n.id);
            if (r > 0 && typeof n.apply === 'function') {
                n.apply(p, r);
            }
        }
        const totalCrit = (p.modifiers.critChance || 0) + (p.modifiers.bonusCritChance || 0);
        if (totalCrit > 0.75) {
            const excess = totalCrit - 0.75;
            p.modifiers.bonusCritChance = Math.max(0, 0.75 - (p.modifiers.critChance || 0));
            p.modifiers.critDmgMult += (excess / 0.05) * 0.12;
        }
    },

    selectBranch(branchId) {
        const canonicalBranch = this.branches[branchId] ? branchId : (this.branchAliases[branchId] || 'attack');
        if (!this.branches[canonicalBranch]) return;
        const changed = this.activeBranch !== canonicalBranch;
        this.activeBranch = canonicalBranch;
        if (changed && typeof AudioEngine !== 'undefined' && AudioEngine.playClick) AudioEngine.playClick();

        const bNodes = this.getBranchNodes(canonicalBranch);
        const curDef = this.getNodeDef(this.inspectedNode);
        if (!curDef || curDef.branch !== canonicalBranch) {
            const pick = bNodes.find(n => this.canUnlockNode(n.id) && (Game.coins >= this.getNodeCost(n.id)))
                || bNodes.find(n => this.canUnlockNode(n.id))
                || bNodes[0];
            this.inspectedNode = pick ? pick.id : `${canonicalBranch}_root`;
        }
        this.updateUI();
        this.inspectNode(this.inspectedNode);
    },

    inspectSynergies() {
        // Sinergie tra rami rimosse
    },

    inspectNode(nodeId, evt) {
        if (evt) evt.stopPropagation();
        const def = this.getNodeDef(nodeId);
        if (!def) return;
        const b = this.branches[def.branch];
        this.inspectedNode = def.id;

        document.querySelectorAll('#shop-tree-container .st-node').forEach(el => {
            el.classList.toggle('inspected', el.dataset.nodeId === def.id);
        });

        const inspBox = document.getElementById('shop-inspector');
        const wrap = document.getElementById('shop-insp-icon-wrap');
        const icon = document.getElementById('shop-insp-icon');
        const title = document.getElementById('shop-insp-title');
        const badge = document.getElementById('shop-insp-badge');
        const desc = document.getElementById('shop-insp-desc');
        const buyBtn = document.getElementById('shop-insp-buy-btn');
        if (!title || !desc) return;

        const rank = this.getRank(def.id);
        const maxed = rank >= def.maxRank;
        const missingReq = this.getNodeMissingReq(def.id);
        const cost = this.getNodeCost(def.id);
        const surcharge = this.getNodeSurchargeInfo(def.id);
        const isDiscounted = this.isNodeDiscounted(def);
        const canAfford = !maxed && !missingReq && Game.coins >= cost;

        const accentCol = maxed ? '#fbbf24' : (canAfford ? b.color : (missingReq ? '#64748b' : b.color));
        if (inspBox) {
            inspBox.style.borderColor = accentCol;
            inspBox.style.boxShadow = `0 0 20px ${maxed ? 'rgba(251,191,36,0.35)' : b.glow}`;
        }
        if (wrap) {
            wrap.style.borderColor = accentCol;
            wrap.style.color = accentCol;
            wrap.style.boxShadow = `0 0 12px ${accentCol}`;
        }
        if (icon) icon.className = `fa-solid ${def.icon} text-base sm:text-lg`;

        const rankSuffix = def.maxRank > 1 ? ` ${rank}/${def.maxRank}` : '';
        title.innerText = `${def.name}${rankSuffix}`;
        title.style.color = maxed ? '#fde047' : '#ffffff';

        if (badge) {
            const discTag = isDiscounted && !maxed ? ' · -15%' : '';
            if (maxed) {
                badge.innerText = def.kind === 'top' ? getText('shop.badgeTopActive', null, '★ TOP ATTIVO') : (def.maxRank > 1 ? getText('shop.badgeMax', null, '★ MAX') : getText('shop.badgeActive', null, '★ ATTIVO'));
                badge.className = 'text-[8px] sm:text-[10px] font-black uppercase px-1.5 py-0.5 rounded-lg bg-amber-500/30 text-amber-200 border border-amber-300 shrink-0';
            } else if (missingReq) {
                badge.innerText = `🔒 ${missingReq}${discTag}`;
                badge.className = 'text-[8px] sm:text-[10px] font-black uppercase px-1.5 py-0.5 rounded-lg bg-slate-800 text-slate-300 border border-slate-600 shrink-0 truncate max-w-[54%]';
            } else if (surcharge.pct > 0) {
                badge.innerText = `${surcharge.label}${discTag}`;
                badge.className = 'text-[8px] sm:text-[10px] font-black uppercase px-1.5 py-0.5 rounded-lg bg-amber-500/20 text-amber-200 border border-amber-400/70 shrink-0';
            } else if (def.kind === 'top') {
                badge.innerText = `${getText('shop.badgeTop', null, '★ TOP')}${discTag}`;
                badge.className = 'text-[8px] sm:text-[10px] font-black uppercase px-1.5 py-0.5 rounded-lg bg-amber-500/25 text-amber-200 border border-amber-400/75 shrink-0';
            } else if (def.kind === 'flat') {
                badge.innerText = `${getText('shop.badgeBonus', null, 'BONUS')}${discTag}`;
                badge.className = 'text-[8px] sm:text-[10px] font-black uppercase px-1.5 py-0.5 rounded-lg bg-white/15 text-white border border-white/35 shrink-0';
            } else {
                badge.innerText = `${getText('shop.badgeRank', { rank, max: def.maxRank }, `GRADO ${rank}/${def.maxRank}`)}${discTag}`;
                badge.className = isDiscounted
                    ? 'text-[8px] sm:text-[10px] font-black uppercase px-1.5 py-0.5 rounded-lg bg-cyan-500/20 text-cyan-200 border border-cyan-400/65 shrink-0'
                    : 'text-[8px] sm:text-[10px] font-black uppercase px-1.5 py-0.5 rounded-lg bg-white/10 text-slate-100 border border-white/25 shrink-0';
            }
        }

        const baseDescText = typeof def.desc === 'function' ? def.desc(rank) : def.desc;
        desc.innerText = (!maxed && missingReq && surcharge.pct > 0)
            ? `${baseDescText} (${surcharge.label})`
            : baseDescText;

        if (buyBtn) {
            if (maxed) {
                buyBtn.disabled = true;
                buyBtn.className = 'st-buy-btn locked px-2 sm:px-4 py-2 rounded-2xl font-display font-black text-xs uppercase tracking-wider flex flex-col items-center justify-center shrink-0 min-w-[74px] sm:min-w-[106px]';
                buyBtn.innerHTML = `<i class="fa-solid fa-check text-amber-300 text-sm"></i><span class="text-amber-200 text-[9px] mt-0.5">${getText('shop.btnActive', null, 'ATTIVO')}</span>`;
            } else if (missingReq) {
                buyBtn.disabled = true;
                buyBtn.className = 'st-buy-btn locked px-2 sm:px-4 py-2 rounded-2xl font-display font-black text-xs uppercase tracking-wider flex flex-col items-center justify-center shrink-0 min-w-[74px] sm:min-w-[106px]';
                buyBtn.innerHTML = `<i class="fa-solid fa-lock text-slate-400 text-xs"></i><span class="text-slate-400 text-[9px] mt-0.5">${cost} <i class="fa-solid fa-coins text-[8px]"></i></span>`;
            } else if (canAfford) {
                buyBtn.disabled = false;
                buyBtn.style.setProperty('--c-main', b.color);
                buyBtn.style.setProperty('--c-dark', b.dark);
                buyBtn.style.setProperty('--c-btn-top', b.btnTop);
                buyBtn.className = 'st-buy-btn can-afford px-2 sm:px-4 py-2 rounded-2xl font-display font-black text-xs uppercase tracking-wider flex flex-col items-center justify-center shrink-0 min-w-[74px] sm:min-w-[106px] cursor-pointer active:scale-95';
                buyBtn.innerHTML = `<span class="text-white text-[9px] sm:text-[10px] tracking-widest leading-none">${rank > 0 ? getText('shop.btnUpgrade', null, 'POTENZIA') : getText('shop.btnUnlock', null, 'SBLOCCA')}</span><span class="flex items-center gap-1 text-yellow-200 text-sm sm:text-base mt-0.5 leading-none"><i class="fa-solid fa-coins text-yellow-300 text-xs"></i>${cost}</span>`;
            } else {
                buyBtn.disabled = true;
                buyBtn.className = 'st-buy-btn locked px-2 sm:px-4 py-2 rounded-2xl font-display font-black text-xs uppercase tracking-wider flex flex-col items-center justify-center shrink-0 min-w-[74px] sm:min-w-[106px]';
                buyBtn.innerHTML = `<span class="text-rose-300/80 text-[8.5px] tracking-wider leading-none">${getText('shop.btnCoinsNeeded', null, 'MONETE')}</span><span class="flex items-center gap-1 text-gray-400 text-sm mt-0.5 leading-none"><i class="fa-solid fa-coins text-gray-500 text-xs"></i>${cost}</span>`;
            }
        }
    },

    isTouchUi() {
        if (typeof isTouchDevice !== 'undefined' && isTouchDevice) return true;
        if (typeof document !== 'undefined' && document.body && document.body.classList) {
            const cl = document.body.classList;
            if (cl.contains('is-touch') || cl.contains('mobile-portrait') || cl.contains('mobile-landscape') || cl.contains('force-rotate-portrait') || cl.contains('force-rotate-landscape')) {
                return true;
            }
        }
        if (typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(pointer: coarse)').matches) return true;
        return false;
    },

    onNodeHover(nodeId, evt) {
        if (this.isTouchUi()) return;
        this.inspectNode(nodeId, evt);
    },

    onNodeClick(nodeId, evt) {
        if (evt) evt.stopPropagation();
        const canonical = this.resolveNodeId(nodeId);
        // Su smartphone/touch il tocco su un nodo serve SOLO a ispezionarlo; l'acquisto avviene tramite il tasto apposito
        if (!this.isTouchUi() && this.inspectedNode === canonical && this.canUnlockNode(canonical) && Game.coins >= this.getNodeCost(canonical)) {
            this.buy(canonical);
        } else {
            if (typeof AudioEngine !== 'undefined' && AudioEngine.playHover) AudioEngine.playHover();
            this.inspectNode(canonical);
        }
    },

    buyInspected() {
        if (this.inspectedNode) this.buy(this.inspectedNode);
    },

    spawnFX(targetEl, colorHex, count = 10, mode = 'upward') {
        if (AppSettings.isLow || !targetEl) return;
        const layer = document.getElementById('shop-fx-layer');
        if (!layer) return;
        const rect = targetEl.getBoundingClientRect();
        const rawCx = rect.left + rect.width * 0.5;
        const rawCy = rect.top + rect.height * 0.5;

        let cx = rawCx;
        let cy = rawCy;
        if (AppSettings.isForcedLandscapeRotation()) {
            cx = rawCy;
            cy = (window.innerWidth || 1) - rawCx;
        } else if (AppSettings.isForcedPortraitRotation()) {
            cx = (window.innerHeight || 1) - rawCy;
            cy = rawCx;
        }

        const ring = document.createElement('div');
        ring.className = 'shop-shockwave';
        ring.style.left = `${cx}px`;
        ring.style.top = `${cy}px`;
        ring.style.borderColor = mode === 'mastery' ? colorHex : '#fde047';
        if (mode !== 'mastery') {
            ring.style.width = '24px';
            ring.style.height = '24px';
        }
        layer.appendChild(ring);
        setTimeout(() => ring.remove(), 560);

        for (let i = 0; i < count; i++) {
            const p = document.createElement('div');
            p.className = 'shop-fx-particle';
            const size = mode === 'mastery' ? MathUtils.randomRange(6, 11) : MathUtils.randomRange(4, 8);
            const angle = (Math.PI * 2 / count) * i + MathUtils.randomRange(-0.25, 0.25);
            const dist = mode === 'mastery' ? MathUtils.randomRange(45, 115) : MathUtils.randomRange(28, 72);
            const tx = Math.cos(angle) * dist;
            const ty = Math.sin(angle) * dist - (mode === 'upward' ? 24 : 10);
            const dur = MathUtils.randomRange(0.45, 0.78);

            p.style.width = `${size}px`;
            p.style.height = `${size}px`;
            p.style.left = `${cx - size * 0.5}px`;
            p.style.top = `${cy - size * 0.5}px`;
            p.style.background = i % 3 === 0 ? '#ffffff' : (i % 3 === 1 ? colorHex : '#fde047');
            p.style.boxShadow = `0 0 12px ${colorHex}`;
            p.style.setProperty('--tx', `${tx}px`);
            p.style.setProperty('--ty', `${ty}px`);
            p.style.setProperty('--dur', `${dur}s`);
            layer.appendChild(p);
            setTimeout(() => p.remove(), dur * 1000 + 50);
        }
    },

    isHorizontalLayout() {
        if (document.body) {
            if (document.body.classList.contains('force-rotate-portrait')) return false;
            if (document.body.classList.contains('mobile-landscape') || document.body.classList.contains('force-rotate-landscape')) return true;
        }
        if (typeof window !== 'undefined' && window.innerWidth && window.innerHeight) {
            return (window.innerWidth > window.innerHeight) && (window.innerHeight <= 540);
        }
        return false;
    },

    _hookResizeListener() {
        if (this._resizeHooked || typeof window === 'undefined' || !window.addEventListener) return;
        this._resizeHooked = true;
        let lastHoriz = this.isHorizontalLayout();
        const onOrient = () => {
            const nextHoriz = this.isHorizontalLayout();
            if (nextHoriz !== lastHoriz) {
                lastHoriz = nextHoriz;
                const fs = document.getElementById('floorScreen');
                if (this._domBuilt && fs && !fs.classList.contains('hidden')) this._renderActiveGraph();
            }
        };
        window.addEventListener('resize', onOrient);
        window.addEventListener('orientationchange', () => setTimeout(onOrient, 120));
    },

    buildDOM(container) {
        if (!container) return;
        this._hookResizeListener();
        const tabsHtml = this.branchOrder.map((bId) => {
            const b = this.branches[bId];
            return `
                <button id="st-tab-${bId}" type="button" onclick="ShopSystem.selectBranch('${bId}')"
                        class="st-tab flex flex-col items-center justify-center px-2 py-2 sm:py-2.5 rounded-2xl relative overflow-hidden cursor-pointer transition-all"
                        style="--c-main:${b.color}; --c-dark:${b.dark}; --c-border:${b.border}; --c-glow:${b.glow}; --c-bg-top:${b.bgTop}; --c-bg-bot:${b.bgBot};">
                    <span id="st-tab-dot-${bId}" class="hidden absolute top-1 right-1 w-2 h-2 rounded-full bg-yellow-300 shadow-[0_0_8px_#fde047] animate-pulse"></span>
                    <div class="flex items-center gap-1 sm:gap-1.5 px-1">
                        <i class="fa-solid ${b.icon} text-[11px] sm:text-sm" style="color:${b.color}; filter:drop-shadow(0 0 6px ${b.color});"></i>
                        <span class="text-[10.5px] sm:text-xs font-display font-black uppercase tracking-wide sm:tracking-wider text-white">${b.short}</span>
                    </div>
                    <div class="w-full h-1.5 rounded-full bg-black/60 mt-1.5 overflow-hidden">
                        <div id="st-tab-bar-${bId}" class="h-full rounded-full transition-all duration-300" style="width:0%; background:${b.color};"></div>
                    </div>
                </button>
            `;
        }).join('');

        container.innerHTML = `
            <div class="st-shell w-full h-full flex flex-col gap-1.5 sm:gap-2 min-h-0">
                <div id="st-tabs-row" class="grid grid-cols-3 gap-1.5 sm:gap-2 shrink-0">
                    ${tabsHtml}
                </div>
                <div id="st-graph-wrap" class="st-graph-wrap flex-1 min-h-0 relative rounded-2xl overflow-hidden select-none">
                    <svg id="st-svg-lines" viewBox="0 0 420 460" preserveAspectRatio="none" class="absolute inset-0 w-full h-full pointer-events-none z-0"></svg>
                    <div id="st-nodes-layer" class="absolute inset-0 z-10"></div>
                </div>
            </div>
        `;
        this._domBuilt = true;
    },

    _renderActiveGraph() {
        const bId = this.branches[this.activeBranch] ? this.activeBranch : 'attack';
        const b = this.branches[bId];
        const graphWrap = document.getElementById('st-graph-wrap');
        const svg = document.getElementById('st-svg-lines');
        const nodesLayer = document.getElementById('st-nodes-layer');
        const synPill = document.getElementById('st-synergy-pill');
        if (synPill) synPill.classList.add('hidden');
        if (!b || !graphWrap || !svg || !nodesLayer) return;

        graphWrap.style.setProperty('--c-main', b.color);
        graphWrap.style.setProperty('--c-dark', b.dark);
        graphWrap.style.setProperty('--c-border', b.border);
        graphWrap.style.setProperty('--c-glow', b.glow);
        graphWrap.style.setProperty('--c-bg-top', b.bgTop);
        graphWrap.style.setProperty('--c-bg-bot', b.bgBot);

        const isHoriz = this.isHorizontalLayout();
        svg.setAttribute('viewBox', isHoriz ? '0 0 540 300' : '0 0 420 460');
        const C = isHoriz ? this.slotCoordsHorizontal : this.slotCoordsVertical;

        const bNodes = this.getBranchNodes(bId);
        const bySlot = {};
        bNodes.forEach(n => { bySlot[n.slot] = n; });

        const edges = [
            ['root', 'flat1a'], ['root', 'flat1b'], ['root', 'flat1c'],
            ['flat1a', 'inc2a'], ['flat1b', 'inc2b'], ['flat1c', 'inc2c'],
            ['inc2a', 'flat2a'], ['inc2b', 'flat2b'], ['inc2c', 'flat2c'],
            ['flat2a', 'inc3a'], ['flat2b', 'inc3b'], ['flat2c', 'inc3c'],
            ['inc3a', 'topa'], ['inc3b', 'topb'], ['inc3c', 'topc']
        ];

        let svgHtml = '';
        edges.forEach(([sFrom, sTo]) => {
            const nFrom = bySlot[sFrom];
            const nTo = bySlot[sTo];
            if (!nFrom || !nTo) return;
            const p1 = C[sFrom], p2 = C[sTo];
            const fromDone = this.isNodeCompleted(nFrom.id);
            const fromPartial = this.getRank(nFrom.id) > 0;
            const toLit = this.getRank(nTo.id) > 0;
            const toOpen = this.canUnlockNode(nTo.id);

            let strokeCol = 'rgba(148, 163, 184, 0.24)';
            let strokeW = 2.6;
            let dash = 'stroke-dasharray="5 5"';
            let glowStyle = '';

            if (fromDone && toLit) {
                strokeCol = '#fde047'; strokeW = 4.8; dash = '';
                glowStyle = `filter:drop-shadow(0 0 6px ${strokeCol});`;
            } else if (fromDone && toOpen) {
                strokeCol = b.color; strokeW = 3.8; dash = '';
                glowStyle = `filter:drop-shadow(0 0 6px ${strokeCol});`;
            } else if (fromPartial) {
                strokeCol = b.border; strokeW = 3.0; dash = 'stroke-dasharray="4 5"';
            }

            if (sFrom === 'root' && sTo !== 'flat1b') {
                // Curva morbida dal nodo radice ai rami laterali per una ramificazione pulita
                const cx = isHoriz ? ((p1.x + p2.x) * 0.5) : p2.x;
                const cy = isHoriz ? p2.y : ((p1.y + p2.y) * 0.5);
                svgHtml += `<path d="M ${p1.x} ${p1.y} Q ${cx} ${cy} ${p2.x} ${p2.y}" fill="none" stroke="${strokeCol}" stroke-width="${strokeW}" stroke-linecap="round" ${dash} style="${glowStyle}" />`;
            } else {
                svgHtml += `<line x1="${p1.x}" y1="${p1.y}" x2="${p2.x}" y2="${p2.y}" stroke="${strokeCol}" stroke-width="${strokeW}" stroke-linecap="round" ${dash} style="${glowStyle}" />`;
            }
        });
        svg.innerHTML = svgHtml;

        let nodesHtml = '';
        bNodes.forEach(n => {
            const pos = C[n.slot];
            const rank = this.getRank(n.id);
            const maxed = rank >= n.maxRank;
            const unlocked = rank > 0;
            const canBuy = this.canUnlockNode(n.id);
            const cost = this.getNodeCost(n.id);
            const affordable = canBuy && Game.coins >= cost;
            const inspected = this.inspectedNode === n.id;
            const discounted = this.isNodeDiscounted(n);

            let stateClass = 'locked';
            if (maxed) stateClass = 'maxed';
            else if (unlocked && affordable) stateClass = 'partial affordable';
            else if (unlocked) stateClass = 'partial';
            else if (affordable) stateClass = 'affordable';
            else if (canBuy) stateClass = 'available';

            const kindClass = n.kind === 'top'
                ? 'is-capstone is-top'
                : (n.kind === 'flat' ? 'is-flat' : (n.slot === 'root' ? 'is-root is-inc' : 'is-inc'));

            let pipsHtml = '';
            if (n.kind === 'inc' && n.maxRank > 1) {
                let dots = '';
                for (let k = 1; k <= n.maxRank; k++) {
                    dots += `<span class="st-pip${k <= rank ? ' lit' : ''}"></span>`;
                }
                pipsHtml = `<div class="st-pips">${dots}</div>`;
            }

            let pillHtml = '';
            if (maxed) {
                pillHtml = n.kind === 'top'
                    ? '<span class="st-node-pill done"><i class="fa-solid fa-star"></i></span>'
                    : '<span class="st-node-pill done"><i class="fa-solid fa-check"></i></span>';
            } else if (n.kind === 'top') {
                if (canBuy) {
                    pillHtml = `<span class="st-node-pill${affordable ? ' afford' : ''}">★ ${cost}</span>`;
                } else {
                    pillHtml = `<span class="st-node-pill locked-pill"><i class="fa-solid fa-lock"></i> ${cost}</span>`;
                }
            } else if (n.kind === 'inc') {
                if (canBuy) {
                    pillHtml = `<span class="st-node-pill${affordable ? ' afford' : ''}">${rank}/${n.maxRank} · ${cost}</span>`;
                } else {
                    pillHtml = `<span class="st-node-pill locked-pill">${rank}/${n.maxRank}</span>`;
                }
            } else {
                if (canBuy) {
                    pillHtml = `<span class="st-node-pill${affordable ? ' afford' : ''}">${cost}</span>`;
                } else {
                    pillHtml = `<span class="st-node-pill locked-pill"><i class="fa-solid fa-lock"></i> ${cost}</span>`;
                }
            }

            nodesHtml += `
                <button id="st-node-${n.id}" type="button" data-node-id="${n.id}"
                        onclick="ShopSystem.onNodeClick('${n.id}', event)"
                        onmouseenter="ShopSystem.onNodeHover('${n.id}', event)"
                        class="st-node ${stateClass} ${kindClass}${discounted ? ' path-discounted' : ''}${inspected ? ' inspected' : ''}"
                        style="left:${pos.lx}%; top:${pos.ly}%;">
                    <div class="st-node-orb flex items-center justify-center relative">
                        ${pipsHtml}
                        <i class="fa-solid ${n.icon} pointer-events-none"></i>
                        ${pillHtml}
                    </div>
                    <span class="st-node-lbl">${n.short}</span>
                </button>
            `;
        });
        nodesLayer.innerHTML = nodesHtml;
    },

    updateUI() {
        const coinEl = document.getElementById('shop-coins');
        if (coinEl) coinEl.innerText = Game.coins;
        if (UI && UI.els && UI.els.coins) UI.els.coins.innerText = Game.coins;

        const container = document.getElementById('shop-tree-container');
        if (!container) return;
        if (!this._domBuilt || container.children.length === 0) {
            this.buildDOM(container);
        }

        this.recalculateCosts();

        const activePath = (typeof PathSystem !== 'undefined' && PathSystem.getActivePath) ? PathSystem.getActivePath() : null;
        const shopPathBadge = document.getElementById('shop-path-badge');
        if (shopPathBadge) {
            if (activePath) {
                shopPathBadge.classList.remove('hidden');
                shopPathBadge.classList.add('flex');
                shopPathBadge.style.borderColor = activePath.color;
                shopPathBadge.style.boxShadow = `0 0 12px ${activePath.glow}`;
                const spImg = document.getElementById('shop-path-img');
                const spName = document.getElementById('shop-path-name');
                if (spImg) spImg.src = activePath.image;
                if (spName) { spName.innerText = activePath.shortName; spName.style.color = activePath.color; }
            } else {
                shopPathBadge.classList.add('hidden');
                shopPathBadge.classList.remove('flex');
            }
        }

        this.branchOrder.forEach(bId => {
            const tab = document.getElementById(`st-tab-${bId}`);
            const bar = document.getElementById(`st-tab-bar-${bId}`);
            const dot = document.getElementById(`st-tab-dot-${bId}`);
            const pct = this.getBranchProgressPct(bId);
            const topDone = this.getBranchTopCount(bId) > 0;
            const affCount = this.getBranchAffordableCount(bId);
            const pathBoosted = !!(typeof PathSystem !== 'undefined' && PathSystem.hasDiscountInBranch && PathSystem.hasDiscountInBranch(bId));

            if (tab) {
                tab.classList.toggle('active', this.activeBranch === bId);
                tab.classList.toggle('cap-done', topDone);
                tab.classList.toggle('path-boosted', pathBoosted);
            }
            if (bar) {
                bar.style.width = `${pct}%`;
                bar.style.background = topDone ? '#fde047' : this.branches[bId].color;
            }
            if (dot) dot.classList.toggle('hidden', affCount <= 0);
        });

        this._renderActiveGraph();

        const curDef = this.getNodeDef(this.inspectedNode);
        const inActiveBranch = curDef && this.getBranchNodes(this.activeBranch).some(n => n.id === curDef.id);
        if (!inActiveBranch) {
            this.inspectedNode = `${this.activeBranch}_root`;
        }
        this.inspectNode(this.inspectedNode);
    },

    buy(nodeIdOrLegacyKey) {
        const legacyMap = { hp: 'defense_root', dmg: 'attack_root', speed: 'utility_root', atkSpeed: 'attack_inc2b', crit: 'attack_inc2a' };
        const resolved = this.resolveNodeId(nodeIdOrLegacyKey);
        const nodeId = this.getNodeDef(resolved) ? resolved : (legacyMap[resolved] || resolved);
        const def = this.getNodeDef(nodeId);
        if (!def) return false;

        const nodeEl = document.getElementById(`st-node-${def.id}`);
        const buyBtn = document.getElementById('shop-insp-buy-btn');

        if (!this.canUnlockNode(def.id)) {
            if (typeof AudioEngine !== 'undefined' && AudioEngine.playClick) AudioEngine.playClick();
            return false;
        }
        const cost = this.getNodeCost(def.id);
        if (Game.coins < cost) {
            if (typeof AudioEngine !== 'undefined' && AudioEngine.playClick) AudioEngine.playClick();
            if (buyBtn) {
                buyBtn.style.borderColor = '#ef4444';
                setTimeout(() => { buyBtn.style.borderColor = ''; }, 180);
            }
            return false;
        }

        Game.coins -= cost;
        const newRank = this.getRank(def.id) + 1;
        this.nodes[def.id] = Math.min(def.maxRank, newRank);
        this.totalPurchases++;
        if (!this.openedBranches) this.openedBranches = [];
        if (!this.openedBranches.includes(def.branch)) this.openedBranches.push(def.branch);
        const laneKey = this.getNodeLaneKey(def);
        if (!this.openedLanes) this.openedLanes = [];
        if (laneKey && !this.openedLanes.includes(laneKey)) this.openedLanes.push(laneKey);

        const p = Game.player;
        if (p) {
            const prevMaxHp = p.stats.maxHp;
            if (def.id === 'defense_root') {
                const rawGain = this.getHpGainForCurrentFloor();
                p.baseStats.maxHp += rawGain;
                this.bonus.hp += rawGain;
            }
            p.recalculateModifiers();
            const deltaMax = p.stats.maxHp - prevMaxHp;
            if (deltaMax > 0) {
                p.stats.hp = Math.min(p.stats.maxHp, p.stats.hp + deltaMax);
            }
        }

        this.recalculateCosts();
        this.updateUI();
        this.inspectNode(def.id);
        if (typeof RunSaveSystem !== 'undefined') RunSaveSystem.saveCurrentRun('FLOOR_TRANSITION');

        const bColor = this.branches[def.branch].color;
        const isMajor = (def.kind === 'flat' || def.kind === 'top' || this.isNodeCompleted(def.id));
        const fxAnchor = document.getElementById(`st-node-${def.id}`) || nodeEl || buyBtn;
        if (typeof UI !== 'undefined' && UI.triggerPulseClass) {
            if (fxAnchor) UI.triggerPulseClass(fxAnchor, 'anim-st-node-bought');
            const shopSvg = document.querySelector('#shop-tree-container svg');
            if (shopSvg) UI.triggerPulseClass(shopSvg, 'anim-st-edge-surge');
            const coinsPill = document.getElementById('shop-coins-pill');
            if (coinsPill) UI.triggerPulseClass(coinsPill, 'anim-hud-elastic');
        }
        if (isMajor) {
            if (typeof AudioEngine !== 'undefined') {
                AudioEngine.playLevelUp();
                AudioEngine.playShoot('chain_lightning');
            }
            if (typeof Haptics !== 'undefined') Haptics.onElementalCombo();
            const wrapEl = document.getElementById('shop-main-wrap');
            if (wrapEl && AppSettings.screenShake) {
                wrapEl.classList.remove('anim-shop-jolt');
                void wrapEl.offsetWidth;
                wrapEl.classList.add('anim-shop-jolt');
            }
            this.spawnFX(fxAnchor, bColor, def.kind === 'top' ? 32 : 24, 'mastery');
        } else {
            if (typeof AudioEngine !== 'undefined') {
                AudioEngine.playCoin();
                AudioEngine.playCollect();
            }
            if (typeof Haptics !== 'undefined') Haptics.vibrate(15);
            this.spawnFX(fxAnchor, bColor, 14, 'upward');
        }
        return true;
    },

    loadState(shopData) {
        this.bonus = { hp: 0, dmg: 0, speed: 0, atkSpeed: 0, crit: 0, critDmg: 0 };
        this.levels = { hp: 0, dmg: 0, speed: 0, atkSpeed: 0, crit: 0 };
        this.nodes = {};
        this.openedBranches = [];
        this.openedLanes = [];
        this.activeBranch = 'attack';
        this.inspectedNode = 'attack_root';
        this.totalPurchases = 0;

        if (!shopData) return;

        if (shopData.nodes && typeof shopData.nodes === 'object') {
            for (const [k, v] of Object.entries(shopData.nodes)) {
                if (!v || v <= 0) continue;
                const canon = this.resolveNodeId(k);
                const def = this.getNodeDef(canon);
                if (!def) continue;
                this.nodes[canon] = Math.min(def.maxRank, Math.max(this.nodes[canon] || 0, v));
            }
        }
        if (shopData.activeBranch) {
            const mapped = this.branches[shopData.activeBranch]
                ? shopData.activeBranch
                : (this.branchAliases[shopData.activeBranch] || 'attack');
            this.activeBranch = mapped;
            this.inspectedNode = `${mapped}_root`;
        }
        // Ripristina ordine di apertura alberi e vie (o ricostruisce dai nodi per salvataggi legacy)
        if (Array.isArray(shopData.openedBranches) && shopData.openedBranches.length > 0) {
            shopData.openedBranches.forEach(bId => {
                const canonB = this.branches[bId] ? bId : (this.branchAliases[bId] || null);
                if (canonB && !this.openedBranches.includes(canonB)) this.openedBranches.push(canonB);
            });
        }
        if (Array.isArray(shopData.openedLanes) && shopData.openedLanes.length > 0) {
            shopData.openedLanes.forEach(lk => {
                if (typeof lk === 'string' && !this.openedLanes.includes(lk)) this.openedLanes.push(lk);
            });
        }
        // Assicura coerenza tra nodi sbloccati e openedBranches / openedLanes
        const branchScore = {};
        const laneScore = {};
        for (let i = 0; i < this.nodeDefs.length; i++) {
            const n = this.nodeDefs[i];
            const r = this.getRank(n.id);
            if (r <= 0) continue;
            branchScore[n.branch] = (branchScore[n.branch] || 0) + r;
            const lk = this.getNodeLaneKey(n);
            if (lk) laneScore[lk] = (laneScore[lk] || 0) + r;
        }
        Object.keys(branchScore)
            .sort((a, b) => (b === this.activeBranch ? 1 : 0) - (a === this.activeBranch ? 1 : 0) || (branchScore[b] - branchScore[a]))
            .forEach(bId => { if (!this.openedBranches.includes(bId)) this.openedBranches.push(bId); });
        Object.keys(laneScore)
            .sort((a, b) => (laneScore[b] - laneScore[a]))
            .forEach(lk => { if (!this.openedLanes.includes(lk)) this.openedLanes.push(lk); });

        if (shopData.bonus) Object.assign(this.bonus, shopData.bonus);
        this.totalPurchases = shopData.totalPurchases || 0;
        this.recalculateCosts();
    },

    reset() {
        this.bonus = { hp: 0, dmg: 0, speed: 0, atkSpeed: 0, crit: 0, critDmg: 0 };
        this.levels = { hp: 0, dmg: 0, speed: 0, atkSpeed: 0, crit: 0 };
        this.nodes = {};
        this.openedBranches = [];
        this.openedLanes = [];
        this.activeBranch = 'attack';
        this.inspectedNode = 'attack_root';
        this._synergyInspectIdx = 0;
        this.totalPurchases = 0;
        this.recalculateCosts();
        if (this._domBuilt) this.updateUI();
    }
};
