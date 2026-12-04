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

    saveCurrentRun(overridePhase = null) {
        if (!Game || !Game.player || Game.player.dead || Game.lives <= 0) return;
        if (Game.state === 'MENU' || Game.state === 'DEAD') return;

        let phase = overridePhase || Game.state;
        if (phase === 'PAUSED' || phase === 'WARPING_IN') phase = 'PLAYING';
        if (phase === 'WARPING_OUT') {
            phase = Game.isBossFloor ? 'RELIC_SELECTION' : 'FLOOR_TRANSITION';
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
            matchStats: Game.matchStats || { dmgDealt: 0, dmgTaken: 0, essencesUsed: { red: 0, blue: 0, green: 0 } },
            player: {
                level: p.level || 1,
                xp: p.xp || 0,
                xpNeeded: p.xpNeeded || 240,
                hp: Math.max(1, p.stats.hp),
                maxHp: p.stats.maxHp,
                minDmg: p.stats.minDmg,
                maxDmg: p.stats.maxDmg,
                tempHp: p.tempHp || 0,
                baseStats: { ...p.baseStats },
                relicIds: (p.relics || []).map(r => r.id),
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
            txt.innerText = `RIPRENDI (P.${saved.floor})`;
            icon.className = 'fa-solid fa-rotate-right text-xl sm:text-2xl text-amber-300';
        } else {
            txt.innerText = 'GIOCA';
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
        Game.currentThemeIndex = data.currentThemeIndex !== undefined ? data.currentThemeIndex : 0;
        Game.nextThemeIndex = undefined;
        Game.isCorrupted = !!data.isCorrupted;
        Game.corruptedType = data.corruptedType || '';
        Game.corruptedReward = data.corruptedReward || '';
        Game.matchStats = data.matchStats || { dmgDealt: 0, dmgTaken: 0, essencesUsed: { red: 0, blue: 0, green: 0 } };
        Game.pendingDrops = [];

        ShopSystem.reset();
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

        const isIntermission = (data.phase === 'FLOOR_TRANSITION' || data.phase === 'RELIC_SELECTION');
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
            Game.player = new Player(0, 0);
            Game.player.mesh.visible = false;
            if (Game.player.shadowMesh) Game.player.shadowMesh.visible = false;
        } else {
            Game.setupFloor();
        }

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
            p.stats.hp = Math.min(p.stats.maxHp, Math.max(1, data.player.hp || p.stats.maxHp));
            p.tempHp = data.player.tempHp || 0;
            if (p.glacialShieldMesh) {
                p.glacialShieldMesh.visible = p.tempHp > 0;
            }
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
            window.prepareFloorScreen({
                nextIsCorrupted: !!data.nextIsCorrupted,
                nextCorruptedType: data.nextCorruptedType || '',
                nextCorruptedReward: data.nextCorruptedReward || ''
            });
            document.getElementById('floorScreen').classList.remove('hidden');
            ShopSystem.updateUI();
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
const UIManager = {
    updateInfoModal() {
        const touchMode = (typeof isTouchDevice !== 'undefined') && isTouchDevice;
        const gpMode = !touchMode && (typeof GamepadSystem !== 'undefined') && (GamepadSystem.connected || GamepadSystem.usingGamepad);
        const dodgeBtn = document.getElementById('info-dodge-btn');
        if (dodgeBtn) dodgeBtn.innerText = touchMode ? "Doppio Tap" : (gpMode ? "A / LB / Spazio" : "Spazio");
        const shieldBtn = document.getElementById('info-shield-btn');
        if (shieldBtn) shieldBtn.innerText = touchMode ? "Tasto Scudo" : (gpMode ? "X / Shift" : "Shift");
        const totemBtn = document.getElementById('info-totem-btn');
        if (totemBtn) totemBtn.innerText = touchMode ? "Tasto Totem" : (gpMode ? "B / Q" : "Q");

        const ctrlIcon = document.getElementById('info-ctrl-icon');
        if (ctrlIcon) ctrlIcon.className = touchMode ? "fa-solid fa-mobile-screen-button" : (gpMode ? "fa-solid fa-gamepad" : "fa-solid fa-keyboard");

        const ctrlDesc = document.getElementById('info-controls-desc');
        if (!ctrlDesc) return;
        ctrlDesc.innerHTML = touchMode
            ? '<strong class="text-white">Stick SX</strong> per muoverti, <strong class="text-white">Stick DX</strong> per mirare e sparare, <strong class="text-fuchsia-300">Tasto Ult</strong> per l\'abilità suprema.'
            : (gpMode
                ? '<strong class="text-white">Stick SX / WASD / Frecce</strong> per muoverti, <strong class="text-white">Stick DX / RT / Mouse</strong> per mirare e sparare, <strong class="text-fuchsia-300">Y / Click DX</strong> per l\'abilità suprema.'
                : '<strong class="text-white">W A S D / Frecce</strong> (o <strong class="text-sky-300">Gamepad</strong>) per muoverti, <strong class="text-white">Mouse + Click SX</strong> per mirare e sparare, <strong class="text-fuchsia-300">Click DX</strong> per l\'abilità suprema.');
    },
    showModal(id) {
        if (typeof Game !== 'undefined' && Game.state === 'MENU' && performance.now() < (window._mainMenuLockedUntil || 0)) return;
        AudioEngine.playClick();
        document.getElementById(id).classList.remove('hidden');
        if(id === 'optionsModal') this.updateOptionsUI();
        if(id === 'skinModal') SkinSystem.renderModal();
        if(id === 'infoModal') {
            this.updateInfoModal();
            const scroller = document.getElementById('info-scroll-body');
            if (scroller) scroller.scrollTop = 0;
        }
    },
    hideModal(id) {
        AudioEngine.playClick();
        document.getElementById(id).classList.add('hidden');
        if (id === 'optionsModal') {
            if (typeof TitleSystem !== 'undefined' && TitleSystem.initialized) TitleSystem.resize();
            if (typeof Game !== 'undefined' && Game.renderer) Game.resize();
        }
    },
    togglePause() {
        if (Game.state === 'PLAYING' && (!Game.player || !Game.player.dead)) {
            Game.state = 'PAUSED';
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
                detailName.innerText = opts.title || 'Arsenale Eroe';
                detailName.style.color = accent;
            }
            if (detailBadge) {
                detailBadge.innerText = opts.badge || 'Ispettore';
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
            miserHoardBonus = pl.modifiers.miserPact ? Math.min(0.30, Math.floor((Game.coins || 0) / 25) * 0.03) : 0;
            const minD = Math.round(pl.stats.minDmg * pl.modifiers.dmgMult * (1 + miserHoardBonus));
            const maxD = Math.round(pl.stats.maxDmg * pl.modifiers.dmgMult * (1 + miserHoardBonus));
            const spdPct = Math.round(pl.modifiers.speedMult * 100);
            const atkSec = (pl.baseAttackSpeed * pl.modifiers.atkSpeedMult * (1 + pl.modifiers.bonusAtkSpeed) * (pl.modifiers.atkSpeedPenalty || 1)).toFixed(1);
            const critPct = Math.min(100, Math.round((pl.modifiers.critChance + pl.modifiers.bonusCritChance) * 100));
            armorPts = pl.getEffectiveArmor ? pl.getEffectiveArmor() : 0;
            const maxTot = 2 + (pl.modifiers.bonusMaxTotems || 0);
            liveBranchSummary = {
                attack: `${minD}-${maxD} • ${critPct}% • ${atkSec}/s`,
                defense: `${Math.ceil(pl.stats.hp)}/${Math.ceil(pl.stats.maxHp)} • Arm.${armorPts}`,
                utility: `Vel.${spdPct}% • ${maxTot} Totem`
            };
            summaryText = `P.${Game.floor || 1} • Lv.${pl.level || 1} • Arm.${armorPts} • Crit ×${(pl.modifiers.critDmgMult || 1.5).toFixed(2)}`;
        }
        if (summaryBadge) summaryBadge.innerText = summaryText;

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
                            ? (n.maxRank > 1 ? `★ MAX (${r}/${n.maxRank})` : '★ ATTIVO')
                            : (partial ? `GRADO ${r}/${n.maxRank}` : (n.kind === 'top' ? 'TOP • BLOCCATO' : (n.kind === 'flat' ? 'BONUS • BLOCCATO' : `0/${n.maxRank}`)));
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
            relicSubBadge.innerText = ownedRelics.length === 1 ? '1 Leggendaria' : `${ownedRelics.length} Leggendarie`;
        }

        grid.innerHTML = '';
        setInspector({
            accent: '#fbbf24',
            glow: 'rgba(251, 191, 36, 0.22)',
            icon: 'fa-wand-magic-sparkles',
            title: 'Arsenale Eroe',
            badge: `${ownedRelics.length} Leggendarie • ${completedPeaks} Peak`,
            desc: "Tocca un nodo dell'Albero delle Abilità o una Reliquia Leggendaria per leggerne l'effetto completo.",
            muted: false
        });

        if (ownedRelics.length === 0) {
            grid.className = 'flex-1 min-h-[96px] flex flex-col items-center justify-center gap-2 text-center px-4 py-6 text-gray-400';
            grid.innerHTML = '<i class="fa-solid fa-box-open text-2xl text-purple-400/50"></i><span class="text-xs font-bold">Nessuna reliquia raccolta in questa run.</span>';
        } else {
            grid.className = 'flex-1 min-h-0 overflow-y-auto custom-scrollbar p-1 grid grid-cols-[repeat(auto-fill,minmax(56px,1fr))] sm:grid-cols-[repeat(auto-fill,minmax(64px,1fr))] gap-2 content-start';
            const rarityStyles = {
                legendary: {
                    bgTop: 'rgba(120, 53, 15, 0.84)', bgBot: 'rgba(54, 18, 5, 0.96)',
                    border: 'rgba(251, 191, 36, 0.88)', glow: 'rgba(245, 158, 11, 0.42)',
                    main: '#fbbf24', label: 'LEGGENDARIA',
                    badge: 'bg-amber-950/90 text-amber-200 border-amber-400/80'
                },
                epic: {
                    bgTop: 'rgba(88, 28, 135, 0.82)', bgBot: 'rgba(38, 10, 68, 0.96)',
                    border: 'rgba(192, 132, 252, 0.82)', glow: 'rgba(168, 85, 247, 0.38)',
                    main: '#c084fc', label: 'EPICA',
                    badge: 'bg-purple-950/90 text-purple-200 border-purple-400/80'
                },
                rare: {
                    bgTop: 'rgba(30, 58, 138, 0.82)', bgBot: 'rgba(12, 26, 74, 0.96)',
                    border: 'rgba(96, 165, 250, 0.80)', glow: 'rgba(59, 130, 246, 0.36)',
                    main: '#60a5fa', label: 'RARA',
                    badge: 'bg-blue-950/90 text-blue-200 border-blue-400/80'
                },
                common: {
                    bgTop: 'rgba(20, 83, 45, 0.78)', bgBot: 'rgba(6, 40, 20, 0.96)',
                    border: 'rgba(74, 222, 128, 0.76)', glow: 'rgba(34, 197, 94, 0.32)',
                    main: '#4ade80', label: 'COMUNE',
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

        const gfxTxt = document.getElementById('opt-gfx-text');
        const btnGfx = document.getElementById('btn-opt-gfx');
        btnGfx.classList.remove('text-yellow-500', 'text-green-400', 'text-cyan-400', 'text-fuchsia-400');
        if (AppSettings.mode === 0) { gfxTxt.innerHTML = isTouchDevice ? '<i class="fa-solid fa-bolt"></i> PERF.' : '<i class="fa-solid fa-mobile-screen-button"></i> PERF.'; btnGfx.classList.add('text-yellow-500'); }
        else if (AppSettings.mode === 1) { gfxTxt.innerHTML = '<i class="fa-solid fa-scale-balanced"></i> BILANC.'; btnGfx.classList.add('text-green-400'); }
        else { gfxTxt.innerHTML = '<i class="fa-solid fa-wand-magic-sparkles"></i> ULTRA'; btnGfx.classList.add('text-cyan-400'); }

        const musTxt = document.getElementById('opt-music-text');
        if(AudioEngine.musicMuted) { musTxt.innerText = "OFF"; musTxt.className = "text-red-500"; }
        else { musTxt.innerText = "ON"; musTxt.className = "text-green-400"; }

        const sfxTxt = document.getElementById('opt-sfx-text');
        if(AudioEngine.sfxMuted) { sfxTxt.innerText = "OFF"; sfxTxt.className = "text-red-500"; }
        else { sfxTxt.innerText = "ON"; sfxTxt.className = "text-green-400"; }

        const btnVib = document.getElementById('btn-opt-vibration');
        const vibTxt = document.getElementById('opt-vibration-text');
        if (btnVib && vibTxt) {
            const canVibrate = (!isTouchDevice) || (isTouchDevice && typeof navigator !== 'undefined' && 'vibrate' in navigator);
            if (canVibrate) {

                btnVib.classList.remove('hidden');
                btnVib.classList.add('flex');

                if(Haptics.enabled) {
                    vibTxt.innerText = "ON";
                    vibTxt.className = "text-green-400";
                } else {
                    vibTxt.innerText = "OFF";
                    vibTxt.className = "text-red-500";
                }
            } else {

                btnVib.classList.add('hidden');
                btnVib.classList.remove('flex');
            }
        }

        const shakeTxt = document.getElementById('opt-shake-text');
        if (shakeTxt) {
            if(AppSettings.screenShake) { shakeTxt.innerText = "ON"; shakeTxt.className = "text-green-400"; }
            else { shakeTxt.innerText = "OFF"; shakeTxt.className = "text-red-500"; }
        }

        const dmgNumTxt = document.getElementById('opt-dmgnum-text');
        if (dmgNumTxt) {
            if(AppSettings.damageNumbers) { dmgNumTxt.innerText = "ON"; dmgNumTxt.className = "text-green-400"; }
            else { dmgNumTxt.innerText = "OFF"; dmgNumTxt.className = "text-red-500"; }
        }

        const fpsTxt = document.getElementById('opt-fps-text');
        if (fpsTxt) {
            if(AppSettings.fpsCap === 60) { fpsTxt.innerText = "60 FPS"; fpsTxt.className = "text-green-400"; }
            else { fpsTxt.innerText = "30 FPS"; fpsTxt.className = "text-yellow-400"; }
        }

        const btnOrient = document.getElementById('btn-opt-orientation');
        if (btnOrient) {
            btnOrient.classList.toggle('hidden', !isTouchDevice);
            btnOrient.classList.toggle('flex', isTouchDevice);
        }
        const orientTxt = document.getElementById('opt-orientation-text');
        if (orientTxt) {
            if (AppSettings.orientation === 'landscape') {
                orientTxt.innerHTML = '<i class="fa-solid fa-mobile-screen rotate-90 mr-1"></i> ORIZZONTALE';
                orientTxt.className = "text-amber-300 font-black";
            } else {
                orientTxt.innerHTML = '<i class="fa-solid fa-mobile-screen mr-1"></i> VERTICALE';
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

const RelicSystem = {
    allRelics: [
        { id: 'e2', name: "Riciclo Magico", desc: "Riduce il CD del Totem (-15%). Evocare un Totem lancia 2/3/4 dardi a ricerca (Mini/Normale/Mega, 150% Danno); l'Overdrive ne lancia 3 e a fine durata conserva 1 essenza.", rarity: "legendary", image: "icona_riciclo_magico.png", icon: "fa-recycle", apply: (p) => { p.modifiers.keepEssenceOnCombo = true; p.modifiers.totemCooldownMult = Math.max(0.40, (p.modifiers.totemCooldownMult || 1.0) - 0.15); if(p.syncRelicVisuals) p.syncRelicVisuals(); } },
        { id: 'l1', name: "Follia Omicida", desc: "Danni Critici +0.60x e +15% Prob. Critico (-12% Vel. Attacco). Il Teschio fluttuante diventa attivo: sui tuoi Critici spara un Dardo d'Osso a ricerca (60% Danno, CD 0.2s).", rarity: "legendary", image: "icona_follia_omicida.png", icon: "fa-skull", apply: (p) => { p.modifiers.critDmgMult += 0.60; p.modifiers.bonusCritChance += 0.15; p.modifiers.atkSpeedPenalty = 0.88; p.modifiers.homicidalFrenzy = true; if(p.syncRelicVisuals) p.syncRelicVisuals(); } },
        { id: 'l5', name: "Maestria del Flow", desc: "Cap Combo 200. Se >=50: +25% danni, perforazione +1 e -8 Armatura. Se <50: +8 Armatura.", rarity: "legendary", image: "icona_maestria_del_flow.png", icon: "fa-infinity", apply: (p) => { p.modifiers.flowMastery = true; p.modifiers.comboDecayRate *= 0.5; if(p.syncRelicVisuals) p.syncRelicVisuals(); } },
        { id: 'e6', name: "Batteria a Ioni", desc: "Lo Scudo dura +1s, riduce i danni del 65% e folgora i nemici vicini (la frequenza scala con la tua Velocità d'Attacco).", rarity: "legendary", image: "icona_batteria_ioni.png", icon: "fa-battery-full", apply: (p) => { p.modifiers.shieldDurationAdd += 1.0; p.modifiers.ionBattery = true; if(p.syncRelicVisuals) p.syncRelicVisuals(); } },
        { id: 'e8', name: "Patto dell'Avaro", desc: "Le monete non spariscono (+4% Vel/Atk e +3% Danno per 3s, max 5x) e danno +3% Danno ogni 25 monete (max +30%).", rarity: "legendary", image: "icona_patto_avaro.png", icon: "fa-sack-dollar", apply: (p) => { p.modifiers.miserPact = true; if(p.syncRelicVisuals) p.syncRelicVisuals(); } },
        { id: 'l2', name: "Lama del Giudizio", desc: "[Mietitore d'Anime] +75% danni ai nemici sotto il 30% HP (+25% ai Boss <20% HP) e penetra il 50% degli scudi.", rarity: "legendary", image: "icona_lama_del_giudizio.png", icon: "fa-gavel", apply: (p) => { p.modifiers.executioner = true; if(p.syncRelicVisuals) p.syncRelicVisuals(); } },
        { id: 'l4', name: "Sete di Sangue Eterna", desc: "[Esplosione Cremisi] Ogni kill cura 1.5% HP (cd 0.5s, fino a +15% Scudo Sangue a vita piena), ma -15% HP Massimi.", rarity: "legendary", image: "icona_sete_di_sangue_eterna.png", icon: "fa-droplet", apply: (p) => { p.modifiers.bloodthirst = true; p.stats.maxHp = Math.floor(p.stats.maxHp * 0.85); if (p.stats.hp > p.stats.maxHp) p.stats.hp = p.stats.maxHp; if(p.syncRelicVisuals) p.syncRelicVisuals(); } },
        { id: 'e3', name: "Passo Infernale", desc: "La scia dello scatto scala col Danno, brucia i nemici e infligge loro +20% danni da ogni fonte. Atterraggio meteorico.", rarity: "legendary", image: "icona_passo_infernale.png", icon: "fa-fire-flame-curved", apply: (p) => { p.modifiers.fireTrail = true; p.modifiers.fireTrailDebuff = true; if(p.syncRelicVisuals) p.syncRelicVisuals(); } },
        { id: 'l7', name: "Impatto Tonante", desc: "Lo scatto scatena 3 fulmini (100% Danno) che stordiscono i nemici. Atterraggio elettrico a inizio piano.", rarity: "legendary", image: "icona_impatto_tonante.png", icon: "fa-bolt", apply: (p) => { p.modifiers.dashLightning = true; if(p.syncRelicVisuals) p.syncRelicVisuals(); } },
        { id: 'l6', name: "Aegis del Guardiano", desc: "A fine Scudo esplode in una Nova Arcana (da 1.75x a 4.0x Danno, max 12 stack) e cura l'1.5% HP per colpo assorbito.", rarity: "legendary", image: "icona_aegis_del_guardiano.png", icon: "fa-shield", apply: (p) => { p.modifiers.explosiveShield = true; if(p.syncRelicVisuals) p.syncRelicVisuals(); } },
        { id: 'l8', name: "Specchio di Giano", desc: "Attivare lo Scudo Cinetico o l'Ascensione lascia sul posto un Clone Olografico per 5s che replica tutti i tuoi spari al 45% del danno.", rarity: "legendary", image: "icona_specchio_giano.png", icon: "fa-clone", apply: (p) => { p.modifiers.janusMirror = true; if(p.syncRelicVisuals) p.syncRelicVisuals(); } },
        { id: 'l9', name: "Eco Cinetico", desc: "Quando esegui uno Scatto lasci al punto di partenza una Copia Spettrale che mima il tuo prossimo attacco (75% Danno) e poi esplode danneggiando i nemici intorno (180% Danno).", rarity: "legendary", image: "icona_eco_cinetico.png", icon: "fa-bolt-lightning", apply: (p) => { p.modifiers.kineticEcho = true; if(p.syncRelicVisuals) p.syncRelicVisuals(); } },
        { id: 'l10', name: "Legame dei Monoliti", desc: "+20% Durata Totem. Collega i Totem attivi vicini (entro 480px) con un Arco Energetico continuo (65% Danno/s + effetti di entrambi) e dona +12% Danno per ogni Totem in campo.", rarity: "legendary", image: "icona_legame_monoliti.png", icon: "fa-link", apply: (p) => { p.modifiers.monolithTether = true; p.modifiers.totemDurationMult = (p.modifiers.totemDurationMult || 1.0) + 0.20; if(p.syncRelicVisuals) p.syncRelicVisuals(); } },
        { id: 'l11', name: "Cuore Prismatico", desc: "Evocare un Totem Croma o con essenze miste genera anche un Totem Effimero per 5s (fuori limite). Durante l'Overdrive emetti ogni 2s un'onda del relativo Totem.", rarity: "legendary", image: "icona_cuore_prismatico.png", icon: "fa-gem", apply: (p) => { p.modifiers.prismaticHeart = true; if(p.syncRelicVisuals) p.syncRelicVisuals(); } },
        { id: 'l12', name: "Orbita Runica", desc: "2 sfere arcane orbitano attorno a te, danneggiano i nemici a contatto (55% Danno), intercettano i proiettili nemici (CD 2s per sfera) e assumono il colore della tua essenza (Bruciano, Rallentano o Curano).", rarity: "legendary", image: "icona_orbita_runica.png", icon: "fa-atom", apply: (p) => { p.modifiers.runicOrbs = true; if(p.syncRelicVisuals) p.syncRelicVisuals(); } },
        { id: 'l13', name: "Impatto Esoterico", desc: "Al cast di un Totem potenzia l'effetto per grado (Lv.1/2/3): Rosso 1.5x/2x/3x Danno, Verde Taunt 2/3/4s, Blu Freeze 2/3/4s. Totem Croma attira i nemici per 3s danneggiandoli.", rarity: "legendary", image: "icona_impatto_esoterico.png", icon: "fa-burst", apply: (p) => { p.modifiers.esotericImpact = true; if(p.syncRelicVisuals) p.syncRelicVisuals(); } }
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
        if (lbl) lbl.innerText = this.hasRerolled ? 'FATTO' : String(this.rerollCost);
        btn.className = canReroll
            ? 'px-2 sm:px-2.5 py-1.5 rounded-lg bg-amber-950/85 hover:bg-amber-900/90 border border-yellow-400/80 text-yellow-200 font-black text-[10px] sm:text-xs uppercase tracking-wider flex items-center gap-1 shadow-[0_0_12px_rgba(250,204,21,0.35)] transition active:scale-95 cursor-pointer shrink-0'
            : 'px-2 sm:px-2.5 py-1.5 rounded-lg bg-slate-900/70 border border-slate-700 text-gray-500 font-black text-[10px] sm:text-xs uppercase tracking-wider flex items-center gap-1 opacity-55 cursor-not-allowed shrink-0';
    },

    rerollChoices() {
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
                subEl.innerText = `Bottino Boss (P.${Game.floor}): Scegli 1 Reliquia Leggendaria`;
                subEl.className = "text-[9px] sm:text-[11px] text-amber-300/95 font-bold uppercase tracking-widest m-0 mt-0.5 truncate";
            } else {
                subEl.innerText = "Affina la tua build con un artefatto Leggendario";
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
                statusBadge.innerText = "Completata";
                statusBadge.className = "text-[9px] sm:text-[10px] font-bold text-green-400 bg-green-950/60 px-2 py-0.5 rounded-md border border-green-500/40 uppercase tracking-wider";
            }
            let btnDo = document.getElementById('btn-do-reforge');
            btnDo.disabled = true;
            btnDo.onclick = null;
            btnDo.className = "btn-cyber px-3 py-2.5 text-[10px] sm:text-xs text-gray-500 border-gray-700 opacity-50 cursor-not-allowed shrink-0";
            btnDo.innerHTML = '<i class="fa-solid fa-check"></i> Fatto';
            let descTitle = document.getElementById('reforge-desc-title');
            let descText = document.getElementById('reforge-desc-text');
            descTitle.innerText = "Forgia già utilizzata";
            descTitle.className = "text-xs sm:text-sm text-gray-300 font-black uppercase tracking-wide truncate m-0";
            descText.innerText = "Hai già riforgiato una reliquia in questo piano.";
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
                statusBadge.innerText = "1 Uso Disponibile";
                statusBadge.className = "text-[9px] sm:text-[10px] font-bold text-purple-300 bg-purple-950/60 px-2 py-0.5 rounded-md border border-purple-500/40 uppercase tracking-wider";
            }

            let btnDo = document.getElementById('btn-do-reforge');
            btnDo.disabled = false;
            btnDo.className = "btn-cyber box-glow-purple px-3 sm:px-4 py-3 text-[10px] sm:text-xs text-purple-300 border-purple-500/60 shrink-0";
            btnDo.innerHTML = '<i class="fa-solid fa-repeat"></i> Scegli';
            btnDo.onclick = () => RelicSystem.openReforgeModal();

            let descTitle = document.getElementById('reforge-desc-title');
            let descText = document.getElementById('reforge-desc-text');
            descTitle.innerText = "Scambia una Leggendaria";
            descTitle.className = "text-xs sm:text-sm text-white font-black uppercase tracking-wide truncate m-0";
            descText.innerText = "Sacrifica una Leggendaria che non si sposa col tuo Albero per ottenerne una nuova.";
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
                statusBadge.innerText = "Richiede 1 Reliquia";
                statusBadge.className = "text-[9px] sm:text-[10px] font-bold text-gray-400 bg-slate-900/90 px-2.5 py-0.5 rounded-md border border-gray-700 uppercase tracking-wider";
            }
            let btnDo = document.getElementById('btn-do-reforge');
            btnDo.disabled = true;
            btnDo.className = "btn-cyber px-3.5 py-3 text-[10px] sm:text-xs text-gray-500 border-gray-700/80 bg-slate-900/60 opacity-60 cursor-not-allowed shrink-0";
            btnDo.innerHTML = '<i class="fa-solid fa-lock"></i> Bloccata';
            btnDo.onclick = null;
            let descTitle = document.getElementById('reforge-desc-title');
            let descText = document.getElementById('reforge-desc-text');
            descTitle.innerText = "Inventario Reliquie Vuoto";
            descTitle.className = "text-xs sm:text-sm text-gray-300 font-black uppercase tracking-wide truncate m-0";
            descText.innerText = "Scegli la tua prima reliquia qui sopra per attivare la Forgia nei prossimi piani.";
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
            btnProceed.innerHTML = '<span>PROCEDI AL PROSSIMO PIANO</span> <i class="fa-solid fa-bolt"></i>';
            btnProceed.className = "w-full min-h-[56px] sm:min-h-[60px] py-3.5 sm:py-4 px-6 rounded-xl font-display font-black text-xs sm:text-sm uppercase tracking-widest text-slate-950 bg-gradient-to-r from-cyan-300 via-sky-400 to-blue-500 border-2 border-white shadow-[0_0_25px_rgba(56,189,248,0.7)] flex items-center justify-center gap-2 shrink-0 cursor-pointer transition-all active:scale-95";
        } else {
            btnProceed.disabled = true;
            btnProceed.innerHTML = '<i class="fa-solid fa-hand-pointer opacity-70"></i> <span>SELEZIONA UNA RELIQUIA</span>';
            btnProceed.className = "w-full min-h-[56px] sm:min-h-[60px] py-3.5 sm:py-4 px-6 rounded-xl font-display font-black text-xs sm:text-sm uppercase tracking-widest text-gray-400 bg-slate-950/90 border-2 border-gray-700/80 flex items-center justify-center gap-2 shrink-0 cursor-not-allowed";
        }
        for (let i = 0; i < this.currentChoices.length; i++) {
            let relic = this.currentChoices[i];

            let rPal = {
                bgTop: 'rgba(20, 83, 45, 0.76)', bgBot: 'rgba(6, 46, 22, 0.94)',
                border: 'rgba(74, 222, 128, 0.72)', glow: 'rgba(34, 197, 94, 0.32)', main: '#22c55e',
                badgeClass: 'bg-green-950/90 text-green-300 border-green-400/65 shadow-[0_0_10px_rgba(34,197,94,0.35)]',
                iconBorder: 'border-green-400/80', titleCol: 'text-green-200',
                fallbackIcon: 'fa-gem', rarityLabel: 'COMUNE'
            };
            if (relic.rarity === 'rare') {
                rPal = {
                    bgTop: 'rgba(30, 58, 138, 0.80)', bgBot: 'rgba(12, 28, 78, 0.95)',
                    border: 'rgba(96, 165, 250, 0.76)', glow: 'rgba(59, 130, 246, 0.36)', main: '#3b82f6',
                    badgeClass: 'bg-blue-950/90 text-blue-200 border-blue-400/70 shadow-[0_0_10px_rgba(59,130,246,0.4)]',
                    iconBorder: 'border-blue-400/85', titleCol: 'text-blue-200',
                    fallbackIcon: 'fa-shield-halved', rarityLabel: 'RARA'
                };
            } else if (relic.rarity === 'epic') {
                rPal = {
                    bgTop: 'rgba(88, 28, 135, 0.82)', bgBot: 'rgba(42, 10, 74, 0.95)',
                    border: 'rgba(192, 132, 252, 0.80)', glow: 'rgba(168, 85, 247, 0.40)', main: '#a855f7',
                    badgeClass: 'bg-purple-950/90 text-purple-200 border-purple-400/75 shadow-[0_0_12px_rgba(168,85,247,0.45)]',
                    iconBorder: 'border-purple-400/85', titleCol: 'text-purple-200',
                    fallbackIcon: 'fa-eye', rarityLabel: 'EPICA'
                };
            } else if (relic.rarity === 'legendary') {
                rPal = {
                    bgTop: 'rgba(120, 53, 15, 0.85)', bgBot: 'rgba(62, 22, 6, 0.96)',
                    border: 'rgba(251, 191, 36, 0.88)', glow: 'rgba(245, 158, 11, 0.46)', main: '#fbbf24',
                    badgeClass: 'bg-amber-950/90 text-amber-200 border-amber-400/80 shadow-[0_0_14px_rgba(251,191,36,0.5)]',
                    iconBorder: 'border-amber-400/90', titleCol: 'text-amber-200',
                    fallbackIcon: 'fa-crown', rarityLabel: 'LEGGENDARIA'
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
                    Scegli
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
                        pill.innerHTML = "Scegli";
                    }
                }

                card.classList.remove('opacity-55');
                card.classList.add('selected-relic');
                let activePill = document.getElementById(`relic-pick-pill-${i}`);
                if (activePill) {
                    activePill.className = "w-full py-1.5 rounded-lg bg-gradient-to-r from-amber-300 via-yellow-400 to-amber-500 border border-white text-[8.5px] sm:text-[10px] font-black uppercase tracking-widest text-center text-slate-950 shadow-[0_0_12px_rgba(251,191,36,0.8)] transition-all shrink-0 pointer-events-none z-10";
                    activePill.innerHTML = '<i class="fa-solid fa-check"></i> Scelta';
                }

                btnProceed.disabled = false;
                btnProceed.innerHTML = '<span>CONFERMA E PROCEDI</span> <i class="fa-solid fa-angles-right"></i>';
                btnProceed.className = "w-full min-h-[56px] sm:min-h-[60px] py-3.5 sm:py-4 px-6 rounded-xl font-display font-black text-xs sm:text-sm uppercase tracking-widest text-slate-950 bg-gradient-to-r from-amber-300 via-yellow-400 to-amber-500 border-2 border-white shadow-[0_0_28px_rgba(251,191,36,0.75)] flex items-center justify-center gap-2 shrink-0 cursor-pointer transition-all active:scale-95";
            };
            container.appendChild(card);
        }

        document.getElementById('relicScreen').classList.remove('hidden');
        RunSaveSystem.saveCurrentRun('RELIC_SELECTION');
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
        modalName.innerText = "NESSUNA SELEZIONE";
        modalName.className = "text-xs sm:text-sm font-black text-gray-400 uppercase tracking-widest mb-1";
        modalDesc.innerText = "Tocca un'icona qui sopra per visualizzarne l'effetto.";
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
                    ? 'Trasmuta in una nuova Leggendaria'
                    : (relic.rarity === 'epic'
                        ? 'Garantita: Epica (35% Leggendaria!)'
                        : (relic.rarity === 'rare' ? 'Garantita: Rara (35% Epica!)' : 'Garantita: Comune (35% Rara!)'));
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
            Game.getFloatingText().spawn(Game.player.x, Game.player.y + 30, "NESSUNA RELIQUIA DISPONIBILE", '#f87171', 26, true);
            return;
        }

        this.hasReforged = true;

        AudioEngine.playShoot('explosive_arrow');
        Game.addTrauma(0.5);

        const statusBadge = document.getElementById('reforge-status-badge');
        if (statusBadge) {
            statusBadge.innerText = "Completata";
            statusBadge.className = "text-[9px] sm:text-[10px] font-bold text-green-400 bg-green-950/60 px-2 py-0.5 rounded-md border border-green-500/40 uppercase tracking-wider";
        }

        let btnDo = document.getElementById('btn-do-reforge');
        btnDo.disabled = true;
        btnDo.onclick = null;
        btnDo.className = "btn-cyber px-3 py-2.5 text-[10px] sm:text-xs text-gray-500 border-gray-700 opacity-50 cursor-not-allowed shrink-0";
        btnDo.innerHTML = '<i class="fa-solid fa-check"></i> Fatto';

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

            setTimeout(() => {
                if (!Game.player) return;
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

                let prefixLabel = isUpgrade ? '<span class="text-amber-300 text-[10px]">GRADO SUPERIORE!</span> ' : '<span class="text-white/70 text-[10px]">OTTENUTA:</span> ';
                descTitle.innerHTML = `${prefixLabel}<span class="${titleColor}">${newRelic.name.toUpperCase()}</span>`;
                descTitle.className = "text-xs sm:text-sm font-black uppercase tracking-wide truncate m-0";
                descText.innerText = newRelic.desc;
                descText.className = "text-[10px] sm:text-xs text-gray-200 mt-0.5 leading-snug font-bold";

                const relicCountEl = document.getElementById('relic-screen-count');
                if (relicCountEl) relicCountEl.innerText = Game.player.relics.length;
                if (isUpgrade) {
                    Game.getFloatingText().spawn(Game.player.x, Game.player.y + 32, "RIFORGIA CRITICA!", '#fbbf24', 34, true);
                }
                AudioEngine.playRelicDrop();
                for(let i=0; i<20; i++) Game.getParticle().spawn(Game.player.x, 20, Game.player.y, SharedMat.spriteLevel, 'spark');
            }, 250);

            setTimeout(() => {
                btnSel.classList.remove('anim-reforge');
            }, 600);
        }
    },

 proceedToNextFloor(forceSkip = false) {
        if (!this.selectedMainRelic && !forceSkip && this.currentChoices.length > 0) return;
        AudioEngine.playClick();

        if (this.selectedMainRelic) {
            this.selectedMainRelic.apply(Game.player);
            Game.player.relics.push(this.selectedMainRelic);
            Haptics.rumble(90, 0.40, 0.70, false);
            Game.getFloatingText().spawn(Game.player.x, Game.player.y, "POTERE ACQUISITO", '#ffff00', 40, true);
        }

        document.getElementById('relicScreen').classList.add('hidden');

        // Passa direttamente allo Shop (l'animazione è già avvenuta sotto il portale)
        Game.state = 'FLOOR_TRANSITION';
        window.prepareFloorScreen();
        ShopSystem.updateUI();
        document.getElementById('floorScreen').classList.remove('hidden');
    }

};

const UI = {
    cache: { hpPct: null, hpText: null, floor: null, enemiesLeft: null, ultActive: null, ultCharge: null, ultReady: null, comboOpacity: null, lives: null, level: null, xpPct: null, isBossFloor: false, progressPct: null, coins: null, essenceMegaGlow: '' },
    els: {},
    resetScreenEffects() {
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
        this.els.hpFill = document.getElementById('ui-hp-fill');
        this.els.hpCatchup = document.getElementById('ui-hp-catchup');
        this.els.hpText = document.getElementById('ui-hp-text');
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
        annDiv.className = 'absolute top-[22%] sm:top-[20%] left-1/2 transform -translate-x-1/2 z-50 pointer-events-none text-center opacity-0 transition-all duration-200';
        annDiv.innerHTML = '<h1 id="announcer-text" class="text-5xl sm:text-7xl font-black italic tracking-tighter uppercase font-display drop-shadow-[0_0_20px_rgba(255,0,0,0.8)]" style="transition: transform 0.15s cubic-bezier(0.175, 0.885, 0.32, 1.275); transform: skewX(-5deg) scale(0.5);"></h1>';
        document.getElementById('hud').appendChild(annDiv);
        this.els.announcer = annDiv;
        this.els.announcerText = document.getElementById('announcer-text');
        this.els.gameContainer = document.getElementById('game-container');
    },
    triggerPulseClass(el, cls) {
        if (!el) return;
        // Evita forced synchronous layout reflow (el.offsetWidth) nel loop 60 FPS
        if (el._pulseRaf) {
            cancelAnimationFrame(el._pulseRaf);
            el._pulseRaf = 0;
        }
        if (el.classList.contains(cls)) {
            el.classList.remove(cls);
            el._pulseRaf = requestAnimationFrame(() => {
                el._pulseRaf = 0;
                el.classList.add(cls);
            });
        } else {
            el.classList.add(cls);
        }
        if (!el._pulseBound) {
            el._pulseBound = true;
            el.addEventListener('animationend', (e) => {
                if (e.target === el) el.classList.remove('anim-hud-pop', 'anim-hud-jolt');
            });
        }
    },
    formatCd(sec) {
        if (!sec || sec <= 0) return '';
        return sec >= 9.95 ? String(Math.ceil(sec)) : Math.max(0.1, sec).toFixed(1);
    },
    setBtnCountdown(btnEl, cdEl, cacheKey, txt, mode = '') {
        const sig = `${txt}|${mode}`;
        if (this.cache[cacheKey] === sig) return;
        this.cache[cacheKey] = sig;
        if (cdEl) {
            if (txt) {
                cdEl.innerText = txt;
                cdEl.className = `hud-skill-cd${mode ? ' ' + mode : ''}`;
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

        if (this.cache.currHp !== currentHp || this.cache.maxHp !== maxHp) {
            if (this.cache.currHp !== undefined && currentHp < this.cache.currHp) {
                this.triggerPulseClass(this.els.hpFill ? this.els.hpFill.parentElement : this.els.hpText, 'anim-hud-jolt');
            }
            this.els.hpText.innerText = `${currentHp}/${maxHp}`;
            this.cache.currHp = currentHp;
            this.cache.maxHp = maxHp;
        }

        let hpPct = Math.round((Game.player.stats.hp / Game.player.stats.maxHp) * 100);
        if (this.cache.hpPct !== hpPct) {
            if (this.cache.hpPct !== undefined && hpPct < this.cache.hpPct) {
                this.els.hpCatchup.style.transition = 'transform 0.4s ease-out 0.15s';
            } else {
                this.els.hpCatchup.style.transition = 'none';
            }
            this.els.hpFill.style.transform = `scaleX(${hpPct / 100})`;
            this.els.hpCatchup.style.transform = `scaleX(${hpPct / 100})`;
            this.cache.hpPct = hpPct;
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
                this.triggerPulseClass(this.els.levelBadge, 'anim-hud-pop');
            }
            this.els.level.innerText = Game.player.level;
            this.cache.level = Game.player.level;
        }

        if (this.cache.coins !== Game.coins) {
            if (this.cache.coins !== null && Game.coins > this.cache.coins) {
                this.triggerPulseClass(this.els.coinsCard, 'anim-hud-pop');
            }
            if (this.els.coins) this.els.coins.innerText = Game.coins;
            this.cache.coins = Game.coins;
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
                const corruptLabels = { darkness: "OSCURITÀ", unstable: "INSTABILE", critical_mass: "MASSA CRITICA", combo: "COMBO", pursuer: "NEMESI", acid_pools: "CORROSIONE", retaliation: "RAPPRESAGLIA", snake: "SNAKE" };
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
            this.els.floorProgress.style.transform = `scaleX(${progressPct / 100})`;
            if (this.els.floorProgressGlow) this.els.floorProgressGlow.style.opacity = (progressPct / 100).toString();
            this.cache.progressPct = progressPct;
        }

        const plTot = Game.player;
        const eList = plTot.essenceList || [];
        const totCd = plTot.totemCooldown || 0;
        const totCast = plTot.resolveTotemCast ? plTot.resolveTotemCast() : null;
        let hasEssence = eList.length > 0 || plTot.overdrive;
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
            let essenceSig = (plTot.overdrive ? `OD_${plTot.essence}` : eList.join('_')) + (isWeaponActive ? '|1|' : '|0|') + castSig;
            if (this.cache.essenceSig !== essenceSig) {
                this.cache.essenceSig = essenceSig;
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
                        if (s2) s2.className = dotCls(null, true, false);
                    }
                }
                if (this.els.overdriveText) this.els.overdriveText.classList.add('hidden');
            }

            // Etichetta chiara "zero confusione" sotto i 3 pallini (traduce subito le essenze nel Totem pronto)
            if (this.els.essenceTotemTag) {
                let tagTxt = '';
                let tagCls = 'essence-totem-tag pr-3 sm:pr-4 relative z-10';
                if (totCd > 0) {
                    const cdStr = this.formatCd(totCd);
                    tagTxt = `CD ${cdStr}s`;
                    tagCls += ' tag-cd';
                } else if (totCast) {
                    const elemNames = { red: 'FUOCO', blue: 'GELO', green: 'NATURA' };
                    const eName = elemNames[totCast.elem] || '';
                    if (totCast.tier === 'chroma') {
                        tagTxt = 'CROMA III';
                        tagCls += ' tag-chroma';
                    } else if (totCast.tier === 'mega') {
                        tagTxt = `${eName} III`;
                        tagCls += ` tag-${totCast.elem} tag-mega`;
                    } else if (totCast.tier === 'normal') {
                        tagTxt = `${eName} II`;
                        tagCls += ` tag-${totCast.elem}`;
                    } else {
                        tagTxt = `${eName} I`;
                        tagCls += ` tag-${totCast.elem}`;
                    }
                }
                const tagSig = `${tagTxt}|${tagCls}`;
                if (this.cache.essenceTagSig !== tagSig) {
                    this.cache.essenceTagSig = tagSig;
                    if (tagTxt) {
                        this.els.essenceTotemTag.innerText = tagTxt;
                        this.els.essenceTotemTag.className = tagCls;
                    } else {
                        this.els.essenceTotemTag.className = 'essence-totem-tag hidden pr-3 sm:pr-4 relative z-10';
                    }
                }
            }

            let odBase = 5.0 + (SkinSystem.selectedId === 'dark_mage' ? 2.0 : 0.0);
            let maxTimer = plTot.overdrive ? (odBase * plTot.modifiers.essenceDurationMult) : (8.0 * plTot.modifiers.essenceDurationMult);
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
            this.cache.essenceTagSig = '';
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
                    if (cast && prevState && prevState !== totemState) {
                        this.triggerPulseClass(btn, 'anim-hud-pop');
                    }
                }
            }
        }

        const ultReady = Game.ultimateActive || Game.ultimateCharge >= 100;
        const uNum = Game.ultimateActive
            ? Math.max(0, Math.min(100, Math.round((Game.ultimateTimer / ((10.0 + Game.player.modifiers.ascensionDurationAdd) * Game.player.modifiers.ultDurationPenalty)) * 100)))
            : Math.max(0, Math.min(100, Math.floor(Game.ultimateCharge)));
        if (this.cache.ultCharge !== uNum || this.cache.ultActive !== Game.ultimateActive) {
            if (this.els.btnUltFill) this.els.btnUltFill.style.transform = `scaleY(${uNum / 100})`;
            this.cache.ultCharge = uNum;
            this.cache.ultActive = Game.ultimateActive;
        }
        if (this.cache.ultReady !== ultReady && this.els.btnUlt) {
            this.els.btnUlt.classList.toggle('opacity-100', ultReady);
            this.els.btnUlt.classList.toggle('ult-ready', ultReady);
            this.els.btnUlt.classList.toggle('hud-skill-inactive', !ultReady);
            this.els.btnUlt.classList.toggle('opacity-75', false);
            this.els.btnUlt.classList.toggle('border-slate-600', !ultReady);
            this.cache.ultReady = ultReady;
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
                this.cache.comboWidth = cPct;
            }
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
                let cdPct = Game.player.activeShieldCooldown > 0 ? (1 - (Game.player.activeShieldCooldown / 8.0)) * 100 : 100;
                let roundedPct = Math.max(0, Math.min(100, Math.round(cdPct)));

                if (this.cache.shieldPct !== roundedPct) {
                    if (this.els.btnShieldFill) this.els.btnShieldFill.style.transform = `scaleY(${roundedPct / 100})`;
                    this.cache.shieldPct = roundedPct;
                }

                if (Game.player.activeShieldCooldown <= 0) {
                    if (this.cache.shieldReady !== true) {
                        if (this.els.btnShieldFill) this.els.btnShieldFill.className = "absolute bottom-0 left-0 w-full h-full bg-gradient-to-t from-blue-600/75 to-cyan-300/75 transition-transform duration-100 pointer-events-none";
                        this.els.btnShield.classList.add('skill-shield-ready', 'opacity-100');
                        this.els.btnShield.classList.remove('border-slate-600', 'opacity-75', 'hud-skill-inactive', 'border-red-500', 'animate-pulse');
                        this.cache.shieldReady = true;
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
            let maxDashCd = 2.0 * Game.player.modifiers.dashCooldownMult;
            let dashCdPct = Game.player.dashCooldown > 0 ? (1 - (Game.player.dashCooldown / maxDashCd)) * 100 : 100;
            let roundedDashPct = Math.max(0, Math.min(100, Math.round(dashCdPct)));

            if (this.cache.dashPct !== roundedDashPct) {
                if (this.els.btnDashFill) this.els.btnDashFill.style.transform = `scaleY(${roundedDashPct / 100})`;
                this.cache.dashPct = roundedDashPct;
            }

            if (Game.player.dashCooldown <= 0) {
                if (this.cache.dashReady !== true) {
                    this.els.btnDash.classList.add('skill-dash-ready', 'opacity-100');
                    this.els.btnDash.classList.remove('border-slate-600', 'opacity-75', 'hud-skill-inactive');
                    if (this.els.btnDashFill) this.els.btnDashFill.className = "absolute bottom-0 left-0 w-full h-full bg-gradient-to-t from-amber-600/75 to-yellow-300/75 transition-transform duration-100 pointer-events-none";
                    this.cache.dashReady = true;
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

        let scale = isTouchDevice ? (1 + Math.min(combo * 0.02, 0.3)) : (1 + Math.min(combo * 0.015, 0.3));
        this.els.comboText.style.transform = `scale(${scale})`;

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
        this.els.comboText.style.textShadow = `0 0 20px ${shadowColor}`;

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
            this.els.comboText.style.transform = `scale(${1 + Math.min(combo * 0.01, 0.1)})`;
        }, 60);
    },

    showAnnouncer(text, colorHex) {
        if (!this.els.announcer) return;
        this.els.announcerText.innerText = text;
        this.els.announcerText.style.color = colorHex;
        this.els.announcerText.style.textShadow = `0 0 25px ${colorHex}`;

        this.els.announcer.classList.remove('opacity-0', 'translate-y-4');
        this.els.announcer.classList.add('opacity-100', 'translate-y-0');
        this.els.announcerText.style.transform = 'skewX(-8deg) scale(1.3)';

        setTimeout(() => {
            if (this.els.announcerText) this.els.announcerText.style.transform = 'skewX(-8deg) scale(1.0)';
        }, 150);

        clearTimeout(this._announcerTimeout);
        this._announcerTimeout = setTimeout(() => {
            this.els.announcer.classList.remove('opacity-100', 'translate-y-0');
            this.els.announcer.classList.add('opacity-0', '-translate-y-4');
            this.els.announcerText.style.transform = 'skewX(-8deg) scale(0.5)';
        }, 2000);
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
            id: 'attack', name: 'Attacco', short: 'ATTACCO', icon: 'fa-khanda',
            color: '#ef4444', dark: '#b91c1c', border: 'rgba(248, 113, 113, 0.76)', glow: 'rgba(239, 68, 68, 0.36)',
            bgTop: 'rgba(127, 29, 29, 0.58)', bgBot: 'rgba(42, 7, 11, 0.92)', btnTop: 'rgba(220, 38, 38, 0.95)'
        },
        defense: {
            id: 'defense', name: 'Difesa', short: 'DIFESA', icon: 'fa-shield-halved',
            color: '#22c55e', dark: '#15803d', border: 'rgba(74, 222, 128, 0.76)', glow: 'rgba(34, 197, 94, 0.34)',
            bgTop: 'rgba(20, 83, 45, 0.58)', bgBot: 'rgba(5, 34, 16, 0.92)', btnTop: 'rgba(22, 163, 74, 0.95)'
        },
        utility: {
            id: 'utility', name: 'Utilità', short: 'UTILITÀ', icon: 'fa-compass',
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

    synergies: [
        {
            id: 'syn_attack_defense', a: 'attack', b: 'defense', icon: 'fa-shield-halved',
            name: 'Contrattacco',
            desc: 'Parare un colpo con lo Scudo aumenta i tuoi Danni del +25% per 3s.',
            apply: (p) => { p.modifiers.synShieldCounter = true; }
        },
        {
            id: 'syn_attack_utility', a: 'attack', b: 'utility', icon: 'fa-bolt-lightning',
            name: 'Frenesia Cinetica',
            desc: 'I colpi Critici riducono la ricarica dello Scatto di 0.15s.',
            apply: (p) => { p.modifiers.synCritDash = true; }
        },
        {
            id: 'syn_defense_utility', a: 'defense', b: 'utility', icon: 'fa-monument',
            name: 'Santuario',
            desc: 'Vicino a un tuo Totem ottieni +5 Armatura e +15% alle Cure.',
            apply: (p) => { p.modifiers.synSanctuary = true; p.modifiers.healDropMult += 0.15; }
        }
    ],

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
        if (r <= 0) return `${baseDesc} (max ${mShort}).`;
        if (r < maxR) return `Attuale: ${curVal} • Prossimo: ${nextVal} (max ${mShort}).`;
        return `${maxFull}.`;
    },

    nodeDefs: [
        // ==================== 1. ATTACCO (Inc 0/3 -> Flat 1 -> Inc 0/3 -> Flat 2 -> Inc 0/3 -> TOP) ====================
        {
            id: 'attack_root', branch: 'attack', slot: 'root', kind: 'inc', maxRank: 3,
            name: 'Potenza', short: 'Potenza', icon: 'fa-fire',
            costs: [3, 5, 7], reqs: {},
            desc: (r) => ShopSystem._fmtInc(r, 3, '+6% Danno Base per grado', `+${r * 6}% Danno Base`, `+${(r + 1) * 6}%`, '+18% Danno Base', '+18%'),
            apply: (p, r) => { p.modifiers.dmgMult += 0.06 * r; }
        },
        // Via A: Arma & Critico
        {
            id: 'attack_flat1a', branch: 'attack', slot: 'flat1a', kind: 'flat', maxRank: 1,
            name: 'Perforazione', short: 'Perfora', icon: 'fa-angles-right',
            costs: [12], reqs: { completedNode: 'attack_root' },
            desc: () => 'I tuoi proiettili perforano +1 nemico (70% Danno al bersaglio secondario).',
            apply: (p) => { p.modifiers.pierceMastery = true; }
        },
        {
            id: 'attack_inc2a', branch: 'attack', slot: 'inc2a', kind: 'inc', maxRank: 3,
            name: 'Precisione', short: 'Precisione', icon: 'fa-bullseye',
            costs: [8, 11, 14], reqs: { completedNode: 'attack_flat1a' },
            desc: (r) => ShopSystem._fmtInc(r, 3, '+5% Prob. Critico per grado', `+${r * 5}% Prob. Critico`, `+${(r + 1) * 5}%`, '+15% Prob. Critico', '+15%'),
            apply: (p, r) => { p.modifiers.bonusCritChance += 0.05 * r; }
        },
        {
            id: 'attack_flat2a', branch: 'attack', slot: 'flat2a', kind: 'flat', maxRank: 1,
            name: 'Eco Critico', short: 'Eco Crit.', icon: 'fa-burst',
            costs: [25], reqs: { completedNode: 'attack_inc2a' },
            desc: () => 'I colpi Critici esplodono ad area infliggendo il 25% del danno.',
            apply: (p) => { p.modifiers.lethalEcho = true; }
        },
        {
            id: 'attack_inc3a', branch: 'attack', slot: 'inc3a', kind: 'inc', maxRank: 3,
            name: 'Ferocia', short: 'Ferocia', icon: 'fa-skull-crossbones',
            costs: [16, 21, 26], reqs: { completedNode: 'attack_flat2a' },
            desc: (r) => ShopSystem._fmtInc(r, 3, '+12% Danno Critico per grado', `+${r * 12}% Danno Critico`, `+${(r + 1) * 12}%`, '+36% Danno Critico', '+36%'),
            apply: (p, r) => { p.modifiers.critDmgMult += 0.12 * r; }
        },
        {
            id: 'attack_topa', branch: 'attack', slot: 'topa', kind: 'top', maxRank: 1,
            name: 'Colpo Mortale', short: 'Mortale', icon: 'fa-crown',
            costs: [52], reqs: { completedNode: 'attack_inc3a' },
            desc: () => 'I Critici ottengono +40% Danno Critico e penetrano il 40% degli scudi.',
            apply: (p) => { p.modifiers.critDmgMult += 0.40; p.modifiers.furyApex = true; }
        },
        // Via B: Cadenza & Combo
        {
            id: 'attack_flat1b', branch: 'attack', slot: 'flat1b', kind: 'flat', maxRank: 1,
            name: 'Ritmo', short: 'Ritmo', icon: 'fa-stopwatch',
            costs: [12], reqs: { completedNode: 'attack_root' },
            desc: () => 'Ogni colpo a segno genera +1 punto Combo extra.',
            apply: (p) => { p.modifiers.comboStep += 1; }
        },
        {
            id: 'attack_inc2b', branch: 'attack', slot: 'inc2b', kind: 'inc', maxRank: 3,
            name: 'Cadenza', short: 'Cadenza', icon: 'fa-gauge-high',
            costs: [8, 11, 14], reqs: { completedNode: 'attack_flat1b' },
            desc: (r) => ShopSystem._fmtInc(r, 3, "+7% Velocità d'Attacco per grado", `+${r * 7}% Vel. Attacco`, `+${(r + 1) * 7}%`, "+21% Velocità d'Attacco", '+21%'),
            apply: (p, r) => { p.modifiers.bonusAtkSpeed += 0.07 * r; }
        },
        {
            id: 'attack_flat2b', branch: 'attack', slot: 'flat2b', kind: 'flat', maxRank: 1,
            name: 'Raffica 5x', short: 'Raffica', icon: 'fa-forward-fast',
            costs: [25], reqs: { completedNode: 'attack_inc2b' },
            desc: () => 'Ogni 5° colpo scaglia una raffica a 360° di 5 proiettili (principale 100%, radiali 75% Danno).',
            apply: (p) => { p.modifiers.carpetFire = true; }
        },
        {
            id: 'attack_inc3b', branch: 'attack', slot: 'inc3b', kind: 'inc', maxRank: 3,
            name: 'Agguato', short: 'Agguato', icon: 'fa-bolt-lightning',
            costs: [16, 21, 26], reqs: { completedNode: 'attack_flat2b' },
            desc: (r) => ShopSystem._fmtInc(r, 3, "+8% Danno sui nemici sopra il 70% HP per grado", `+${r * 8}% Danno (>70% HP)`, `+${(r + 1) * 8}%`, "+24% Danno sui nemici sopra il 70% HP", '+24%'),
            apply: (p, r) => { p.modifiers.openerDmg = true; p.modifiers.openerDmgBonus += 0.08 * r; }
        },
        {
            id: 'attack_topb', branch: 'attack', slot: 'topb', kind: 'top', maxRank: 1,
            name: 'Tempesta', short: 'Tempesta', icon: 'fa-bolt',
            costs: [52], reqs: { completedNode: 'attack_inc3b' },
            desc: () => '35% di probabilità di sparare un proiettile extra (80% Danno) ad ogni attacco.',
            apply: (p) => { p.modifiers.tempoStormDirect = true; }
        },
        // Via C: Totem Offensivo
        {
            id: 'attack_flat1c', branch: 'attack', slot: 'flat1c', kind: 'flat', maxRank: 1,
            name: 'Infusione', short: 'Infusione', icon: 'fa-wand-magic-sparkles',
            costs: [12], reqs: { completedNode: 'attack_root' },
            desc: () => "Evocare un Totem infonde la tua arma di quell'elemento per 6s.",
            apply: (p) => { p.modifiers.totemBaptism = true; }
        },
        {
            id: 'attack_inc2c', branch: 'attack', slot: 'inc2c', kind: 'inc', maxRank: 3,
            name: 'Furia Runica', short: 'F. Runica', icon: 'fa-monument',
            costs: [8, 11, 14], reqs: { completedNode: 'attack_flat1c' },
            desc: (r) => ShopSystem._fmtInc(r, 3, '+8% Danno dei Totem per grado', `+${r * 8}% Danno Totem`, `+${(r + 1) * 8}%`, '+24% Danno dei Totem', '+24%'),
            apply: (p, r) => { p.modifiers.totemDmgMult += 0.08 * r; }
        },
        {
            id: 'attack_flat2c', branch: 'attack', slot: 'flat2c', kind: 'flat', maxRank: 1,
            name: 'Frequenza', short: 'Frequenza', icon: 'fa-tower-broadcast',
            costs: [25], reqs: { completedNode: 'attack_inc2c' },
            desc: () => 'Le onde dei Totem si attivano il 30% più spesso.',
            apply: (p) => { p.modifiers.totemWaveSpeedMult += 0.30; }
        },
        {
            id: 'attack_inc3c', branch: 'attack', slot: 'inc3c', kind: 'inc', maxRank: 3,
            name: 'Sovraccarico', short: 'Carica', icon: 'fa-radiation',
            costs: [16, 21, 26], reqs: { completedNode: 'attack_flat2c' },
            desc: (r) => ShopSystem._fmtInc(r, 3, '+6% Danno Totem e Vel. Attacco per Totem attivo per grado', `+${r * 6}% / Totem`, `+${(r + 1) * 6}%`, '+18% Danno Totem e Vel. Attacco per ogni Totem attivo', '+18% / Totem'),
            apply: (p, r) => { p.modifiers.totemActiveBonus = (p.modifiers.totemActiveBonus || 0) + 0.06 * r; }
        },
        {
            id: 'attack_topc', branch: 'attack', slot: 'topc', kind: 'top', maxRank: 1,
            name: 'Sentinella Runica', short: 'Sentinella', icon: 'fa-crosshairs',
            costs: [52], reqs: { completedNode: 'attack_inc3c' },
            desc: () => "Ogni Totem spara un attacco singolo contro un nemico vicino con gli effetti dell'onda al 60% di efficacia.",
            apply: (p) => { p.modifiers.totemSentinel = true; }
        },

        // ==================== 2. DIFESA (Inc 0/3 -> Flat 1 -> Inc 0/3 -> Flat 2 -> Inc 0/3 -> TOP) ====================
        {
            id: 'defense_root', branch: 'defense', slot: 'root', kind: 'inc', maxRank: 3,
            name: 'Tempra', short: 'Tempra', icon: 'fa-shield-halved',
            costs: [3, 5, 7], reqs: {},
            desc: (r) => {
                const hpStep = ShopSystem.getHpGainForCurrentFloor();
                if (r <= 0) return `+${hpStep} HP Max (scala col piano) e +2 Armatura per grado (max 3 gradi).`;
                if (r < 3) return `Attuale: +${r * 2} Armatura • Prossimo: +${hpStep} HP Max, +2 Armatura (${r}/3).`;
                return `+6 Armatura e +${ShopSystem.bonus.hp || (hpStep * 3)} HP Massimi ottenuti.`;
            },
            apply: (p, r) => { p.modifiers.treeArmor += 2 * r; }
        },
        // Via A: Vitalità & Cure
        {
            id: 'defense_flat1a', branch: 'defense', slot: 'flat1a', kind: 'flat', maxRank: 1,
            name: 'Rigenerazione', short: 'Rigenera', icon: 'fa-heart-pulse',
            costs: [12], reqs: { completedNode: 'defense_root' },
            desc: () => "Recuperi l'1.5% degli HP Massimi al secondo dopo 3s fuori dal combattimento.",
            apply: (p) => { p.modifiers.outOfCombatRegen = true; }
        },
        {
            id: 'defense_inc2a', branch: 'defense', slot: 'inc2a', kind: 'inc', maxRank: 3,
            name: 'Linfa Vitale', short: 'Linfa', icon: 'fa-heart',
            costs: [8, 11, 14], reqs: { completedNode: 'defense_flat1a' },
            desc: (r) => ShopSystem._fmtInc(r, 3, '+7% HP Massimi per grado', `+${r * 7}% HP Massimi`, `+${(r + 1) * 7}%`, '+21% HP Massimi', '+21%'),
            apply: (p, r) => { p.stats.maxHp = Math.floor(p.stats.maxHp * (1 + 0.07 * r)); }
        },
        {
            id: 'defense_flat2a', branch: 'defense', slot: 'flat2a', kind: 'flat', maxRank: 1,
            name: 'Ristoro', short: 'Ristoro', icon: 'fa-droplet',
            costs: [25], reqs: { completedNode: 'defense_inc2a' },
            desc: () => 'Ogni 10 nemici uccisi recuperi il 4% degli HP Massimi.',
            apply: (p) => { p.modifiers.killHealEvery10 = true; }
        },
        {
            id: 'defense_inc3a', branch: 'defense', slot: 'inc3a', kind: 'inc', maxRank: 3,
            name: 'Benedizione', short: 'Cure+', icon: 'fa-hand-holding-heart',
            costs: [16, 21, 26], reqs: { completedNode: 'defense_flat2a' },
            desc: (r) => ShopSystem._fmtInc(r, 3, '+10% efficacia di tutte le Cure per grado', `+${r * 10}% Cure`, `+${(r + 1) * 10}%`, '+30% efficacia di tutte le Cure', '+30%'),
            apply: (p, r) => { p.modifiers.healEfficiencyBonus += 0.10 * r; }
        },
        {
            id: 'defense_topa', branch: 'defense', slot: 'topa', kind: 'top', maxRank: 1,
            name: 'Scudo della Fenice', short: 'Fenice', icon: 'fa-fire-flame-curved',
            costs: [52], reqs: { completedNode: 'defense_inc3a' },
            desc: () => 'Una volta per piano, alla morte risorgi istantaneamente con il 50% HP (1.5s invulnerabile) e respingi i nemici.',
            apply: (p) => { p.modifiers.phoenixShield = true; }
        },
        // Via B: Armatura & Resistenza
        {
            id: 'defense_flat1b', branch: 'defense', slot: 'flat1b', kind: 'flat', maxRank: 1,
            name: 'Barriera', short: 'Barriera', icon: 'fa-circle-dot',
            costs: [12], reqs: { completedNode: 'defense_root' },
            desc: () => 'Inizi ogni piano con una Barriera pari al 15% degli HP Massimi.',
            apply: (p) => { p.modifiers.entryBarrier = true; }
        },
        {
            id: 'defense_inc2b', branch: 'defense', slot: 'inc2b', kind: 'inc', maxRank: 3,
            name: 'Corazza', short: 'Corazza', icon: 'fa-shield',
            costs: [8, 11, 14], reqs: { completedNode: 'defense_flat1b' },
            desc: (r) => ShopSystem._fmtInc(r, 3, '+3 Armatura per grado', `+${r * 3} Armatura`, `+${(r + 1) * 3}`, '+9 Armatura', '+9 Arm'),
            apply: (p, r) => { p.modifiers.treeArmor += 3 * r; }
        },
        {
            id: 'defense_flat2b', branch: 'defense', slot: 'flat2b', kind: 'flat', maxRank: 1,
            name: 'Pelle di Ferro', short: 'P. Ferro', icon: 'fa-gem',
            costs: [25], reqs: { completedNode: 'defense_inc2b' },
            desc: () => 'Nessun singolo colpo nemico può toglierti più del 28% degli HP Massimi.',
            apply: (p) => { p.modifiers.ironSkinCap = true; }
        },
        {
            id: 'defense_inc3b', branch: 'defense', slot: 'inc3b', kind: 'inc', maxRank: 3,
            name: 'Tenacia', short: 'Tenacia', icon: 'fa-anchor',
            costs: [16, 21, 26], reqs: { completedNode: 'defense_flat2b' },
            desc: (r) => ShopSystem._fmtInc(r, 3, '-7% danni subiti sotto il 40% HP per grado', `-${r * 7}% danni (<40% HP)`, `-${(r + 1) * 7}%`, '-21% danni subiti sotto il 40% HP', '-21%'),
            apply: (p, r) => { p.modifiers.lowHpDmgRed = true; p.modifiers.lowHpDmgRedBonus += 0.07 * r; }
        },
        {
            id: 'defense_topb', branch: 'defense', slot: 'topb', kind: 'top', maxRank: 1,
            name: 'Colosso', short: 'Colosso', icon: 'fa-chess-rook',
            costs: [52], reqs: { completedNode: 'defense_inc3b' },
            desc: () => '+10 Armatura, +20% HP Massimi e immunità ai rallentamenti.',
            apply: (p) => { p.modifiers.colossusActive = true; p.modifiers.treeArmor += 10; p.stats.maxHp = Math.floor(p.stats.maxHp * 1.20); }
        },
        // Via C: Scudo Cinetico
        {
            id: 'defense_flat1c', branch: 'defense', slot: 'flat1c', kind: 'flat', maxRank: 1,
            name: 'Urto Sismico', short: 'Urto', icon: 'fa-wifi',
            costs: [12], reqs: { completedNode: 'defense_root' },
            desc: () => "Attivare lo Scudo sprigiona un'onda che stordisce i nemici vicini (0.8s).",
            apply: (p) => { p.modifiers.seismicShield = true; }
        },
        {
            id: 'defense_inc2c', branch: 'defense', slot: 'inc2c', kind: 'inc', maxRank: 3,
            name: 'Bastione', short: 'Bastione', icon: 'fa-shield-heart',
            costs: [8, 11, 14], reqs: { completedNode: 'defense_flat1c' },
            desc: (r) => ShopSystem._fmtInc(r, 3, '+0.40s durata dello Scudo per grado', `+${(r * 0.40).toFixed(1)}s Scudo`, `+${((r + 1) * 0.40).toFixed(1)}s`, '+1.2s durata dello Scudo', '+1.2s'),
            apply: (p, r) => { p.modifiers.shieldDurationAdd += 0.40 * r; }
        },
        {
            id: 'defense_flat2c', branch: 'defense', slot: 'flat2c', kind: 'flat', maxRank: 1,
            name: 'Egida Auto', short: 'Egida Auto', icon: 'fa-rotate',
            costs: [25], reqs: { completedNode: 'defense_inc2c' },
            desc: () => 'Attiva automaticamente uno Scudo Cinetico ogni 15 secondi.',
            apply: (p) => { p.modifiers.shieldActive = true; }
        },
        {
            id: 'defense_inc3c', branch: 'defense', slot: 'inc3c', kind: 'inc', maxRank: 3,
            name: 'Frenesia Egida', short: 'Atk Scudo', icon: 'fa-bolt',
            costs: [16, 21, 26], reqs: { completedNode: 'defense_flat2c' },
            desc: (r) => ShopSystem._fmtInc(r, 3, "+9% Velocità d'Attacco con Scudo attivo per grado", `+${r * 9}% Vel. Atk`, `+${(r + 1) * 9}%`, "+27% Velocità d'Attacco con Scudo attivo", '+27%'),
            apply: (p, r) => { p.modifiers.shieldAtkSpeedBonus = Math.max(p.modifiers.shieldAtkSpeedBonus || 0, 0.09 * r); }
        },
        {
            id: 'defense_topc', branch: 'defense', slot: 'topc', kind: 'top', maxRank: 1,
            name: 'Egida Gemella', short: 'Egida 2x', icon: 'fa-clone',
            costs: [52], reqs: { completedNode: 'defense_inc3c' },
            desc: () => 'Finché lo Scudo è attivo spari un doppio proiettile ravvicinato (75% × 2 Danno).',
            apply: (p) => { p.modifiers.twinKinetic = true; }
        },

        // ==================== 3. UTILITÀ (Inc 0/3 -> Flat 1 -> Inc 0/3 -> Flat 2 -> Inc 0/3 -> TOP) ====================
        {
            id: 'utility_root', branch: 'utility', slot: 'root', kind: 'inc', maxRank: 3,
            name: 'Agilità', short: 'Agilità', icon: 'fa-feather',
            costs: [3, 5, 7], reqs: {},
            desc: (r) => ShopSystem._fmtInc(r, 3, '+5% Velocità di Movimento per grado', `+${r * 5}% Movimento`, `+${(r + 1) * 5}%`, '+15% Velocità di Movimento', '+15%'),
            apply: (p, r) => { p.modifiers.speedMult += 0.05 * r; }
        },
        // Via A: Scatto & Mobilità
        {
            id: 'utility_flat1a', branch: 'utility', slot: 'flat1a', kind: 'flat', maxRank: 1,
            name: 'Scatto Fantasma', short: 'Fantasma', icon: 'fa-person-running',
            costs: [12], reqs: { completedNode: 'utility_root' },
            desc: () => 'Sei invulnerabile durante lo Scatto (0.35s).',
            apply: (p) => { p.modifiers.dashInvul = true; }
        },
        {
            id: 'utility_inc2a', branch: 'utility', slot: 'inc2a', kind: 'inc', maxRank: 3,
            name: 'Slancio', short: 'Slancio', icon: 'fa-wind',
            costs: [8, 11, 14], reqs: { completedNode: 'utility_flat1a' },
            desc: (r) => ShopSystem._fmtInc(r, 3, '-8% ricarica Scatto per grado', `-${r * 8}% CD Scatto`, `-${(r + 1) * 8}%`, '-24% ricarica Scatto', '-24% CD'),
            apply: (p, r) => { p.modifiers.dashCooldownMult = Math.max(0.45, p.modifiers.dashCooldownMult - 0.08 * r); }
        },
        {
            id: 'utility_flat2a', branch: 'utility', slot: 'flat2a', kind: 'flat', maxRank: 1,
            name: 'Lama Vento', short: 'L. Vento', icon: 'fa-bolt-lightning',
            costs: [25], reqs: { completedNode: 'utility_inc2a' },
            desc: () => 'Dopo lo Scatto, i tuoi prossimi 2 colpi sono Critici garantiti.',
            apply: (p) => { p.modifiers.dashCritsEnabled = true; }
        },
        {
            id: 'utility_inc3a', branch: 'utility', slot: 'inc3a', kind: 'inc', maxRank: 3,
            name: 'Vento in Poppa', short: 'Vento', icon: 'fa-gauge',
            costs: [16, 21, 26], reqs: { completedNode: 'utility_flat2a' },
            desc: (r) => ShopSystem._fmtInc(r, 3, '+4% Movimento e +0.4s durata Combo per grado', `+${r * 4}% Mov, +${(r * 0.4).toFixed(1)}s Combo`, `+${(r + 1) * 4}% / +${((r + 1) * 0.4).toFixed(1)}s`, '+12% Movimento e +1.2s durata Combo', '+12% / +1.2s'),
            apply: (p, r) => { p.modifiers.speedMult += 0.04 * r; p.modifiers.comboDecayAdd += 0.4 * r; }
        },
        {
            id: 'utility_topa', branch: 'utility', slot: 'topa', kind: 'top', maxRank: 1,
            name: 'Scatto Glaciale', short: 'Glaciale', icon: 'fa-snowflake',
            costs: [52], reqs: { completedNode: 'utility_inc3a' },
            desc: () => 'Ogni 3° Scatto scatena una Nova (200% Danno) che congela i nemici vicini per 1.5s.',
            apply: (p) => { p.modifiers.permafrostMastery = true; }
        },
        // Via B: Utilità Totem & Bioma
        {
            id: 'utility_flat1b', branch: 'utility', slot: 'flat1b', kind: 'flat', maxRank: 1,
            name: 'Onda Istantanea', short: 'Onda 0s', icon: 'fa-wave-square',
            costs: [12], reqs: { completedNode: 'utility_root' },
            desc: () => "L'impatto iniziale all'evocazione del Totem copre il 100% del raggio con +50% potenza.",
            apply: (p) => { p.modifiers.totemInstantWave = true; }
        },
        {
            id: 'utility_inc2b', branch: 'utility', slot: 'inc2b', kind: 'inc', maxRank: 3,
            name: 'Sintonia', short: 'Sintonia', icon: 'fa-hurricane',
            costs: [8, 11, 14], reqs: { completedNode: 'utility_flat1b' },
            desc: (r) => ShopSystem._fmtInc(r, 3, '-8% tempo di ricarica Totem per grado', `-${r * 8}% CD Totem`, `-${(r + 1) * 8}%`, '-24% tempo di ricarica Totem', '-24% CD'),
            apply: (p, r) => { p.modifiers.totemCooldownMult = Math.max(0.40, (p.modifiers.totemCooldownMult || 1.0) - 0.08 * r); }
        },
        {
            id: 'utility_flat2b', branch: 'utility', slot: 'flat2b', kind: 'flat', maxRank: 1,
            name: 'Eco del Bioma', short: 'Bioma', icon: 'fa-sun',
            costs: [25], reqs: { completedNode: 'utility_inc2b' },
            desc: () => 'I Totem del Bioma e Croma guadagnano +20% efficacia extra.',
            apply: (p) => { p.modifiers.prismaticSurgeBoost = true; }
        },
        {
            id: 'utility_inc3b', branch: 'utility', slot: 'inc3b', kind: 'inc', maxRank: 3,
            name: 'Risonanza', short: 'Raggio+', icon: 'fa-arrows-left-right-to-line',
            costs: [16, 21, 26], reqs: { completedNode: 'utility_flat2b' },
            desc: (r) => ShopSystem._fmtInc(r, 3, '+10% Raggio onde e +7% Durata Totem per grado', `+${r * 10}% Raggio, +${r * 7}% Durata`, `+${(r + 1) * 10}% / +${(r + 1) * 7}%`, '+30% Raggio onde e +21% Durata Totem', '+30% / +21%'),
            apply: (p, r) => { p.modifiers.totemRadiusMult += 0.10 * r; p.modifiers.totemDurationMult = (p.modifiers.totemDurationMult || 1.0) + 0.07 * r; }
        },
        {
            id: 'utility_topb', branch: 'utility', slot: 'topb', kind: 'top', maxRank: 1,
            name: 'Triade Arcana', short: 'Triade', icon: 'fa-cubes',
            costs: [52], reqs: { completedNode: 'utility_inc3b' },
            desc: () => 'Puoi mantenere fino a 3 Totem attivi; con almeno 2 Totem in campo infliggono +20% potenza.',
            apply: (p) => { p.modifiers.bonusMaxTotems += 1; p.modifiers.totemSovereignty = true; }
        },
        // Via C: Risorse, Scudo & Ascensione
        {
            id: 'utility_flat1c', branch: 'utility', slot: 'flat1c', kind: 'flat', maxRank: 1,
            name: 'Magnete', short: 'Magnete', icon: 'fa-magnet',
            costs: [12], reqs: { completedNode: 'utility_root' },
            desc: () => 'Attrae automaticamente le monete; ogni moneta raccolta dona +3% Velocità di Movimento per 3s (max 4 stack).',
            apply: (p) => { p.modifiers.coinMagnet = true; }
        },
        {
            id: 'utility_inc2c', branch: 'utility', slot: 'inc2c', kind: 'inc', maxRank: 3,
            name: 'Catalizzatore', short: 'Ulti+', icon: 'fa-star',
            costs: [8, 11, 14], reqs: { completedNode: 'utility_flat1c' },
            desc: (r) => ShopSystem._fmtInc(r, 3, '+10% carica Ascensione per grado', `+${r * 10}% Carica Ulti`, `+${(r + 1) * 10}%`, '+30% carica Ascensione', '+30%'),
            apply: (p, r) => { p.modifiers.ultChargeBonus += 0.10 * r; }
        },
        {
            id: 'utility_flat2c', branch: 'utility', slot: 'flat2c', kind: 'flat', maxRank: 1,
            name: 'Riflesso Scudo', short: 'Riflesso', icon: 'fa-shield-virus',
            costs: [25], reqs: { completedNode: 'utility_inc2c' },
            desc: () => 'Parare con lo Scudo riduce di 0.5s il CD dello Scatto e dà +3% Ulti.',
            apply: (p) => { p.modifiers.bulwarkCapstone = true; }
        },
        {
            id: 'utility_inc3c', branch: 'utility', slot: 'inc3c', kind: 'inc', maxRank: 3,
            name: 'Saggezza', short: 'XP+', icon: 'fa-book-open',
            costs: [16, 21, 26], reqs: { completedNode: 'utility_flat2c' },
            desc: (r) => ShopSystem._fmtInc(r, 3, '+9% XP ottenuti e +8% durata Essenze per grado', `+${r * 9}% XP, +${r * 8}% Essenze`, `+${(r + 1) * 9}% / +${(r + 1) * 8}%`, '+27% XP ottenuti e +24% durata Essenze', '+27% / +24%'),
            apply: (p, r) => { p.modifiers.xpMult += 0.09 * r; p.modifiers.essenceDurationMult += 0.08 * r; }
        },
        {
            id: 'utility_topc', branch: 'utility', slot: 'topc', kind: 'top', maxRank: 1,
            name: 'Ascensione Infinita', short: 'Ascesa+', icon: 'fa-meteor',
            costs: [52], reqs: { completedNode: 'utility_inc3c' },
            desc: () => "Ogni 3 uccisioni (o 4 colpi sui Boss) estende l'Ascensione di +0.5s.",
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
        const out = [];
        for (let i = 0; i < this.synergies.length; i++) {
            const s = this.synergies[i];
            if (this.hasBranchFlatPeak(s.a) && this.hasBranchFlatPeak(s.b)) {
                out.push(s);
            }
        }
        return out;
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
        if (!def) return 'Nodo inesistente';
        const reqs = def.reqs || {};
        if (reqs.completedNode && !this.isNodeCompleted(reqs.completedNode)) {
            const parentDef = this.getNodeDef(reqs.completedNode);
            if (parentDef && parentDef.maxRank > 1) {
                const cur = this.getRank(parentDef.id);
                return `${parentDef.short} ${cur}/${parentDef.maxRank}`;
            }
            return `Serve ${parentDef ? parentDef.short : reqs.completedNode}`;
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
            return { mult, pct, label: `${tops + 1}° TOP +${pct}%` };
        }
        // 2. Radice: 1° albero = 0%, 2° albero = +25%, 3° albero = +55%
        if (def.slot === 'root') {
            const list = this.openedBranches || [];
            const existingIdx = list.indexOf(def.branch);
            const idx = existingIdx >= 0 ? existingIdx : list.length;
            if (idx <= 0) return { mult: 1.0, pct: 0, label: '' };
            const mult = idx === 1 ? 1.25 : 1.55;
            const pct = Math.round((mult - 1) * 100);
            return { mult, pct, label: `${idx + 1}° ALBERO +${pct}%` };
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
        return { mult, pct, label: `${idx + 1}ª VIA +${pct}%` };
    },

    getNodeCost(nodeId) {
        const def = this.getNodeDef(nodeId);
        if (!def) return 999;
        const rank = this.getRank(def.id);
        if (rank >= def.maxRank) return 0;
        const base = (typeof def.costs === 'function')
            ? Math.max(1, Math.round(def.costs(rank)))
            : Math.max(1, def.costs[Math.min(rank, def.costs.length - 1)] || 10);
        const surcharge = this.getNodeSurchargeInfo(def.id);
        return Math.max(1, Math.round(base * surcharge.mult));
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
        const activeSyns = this.getActiveSynergies();
        for (let i = 0; i < activeSyns.length; i++) {
            if (typeof activeSyns[i].apply === 'function') {
                activeSyns[i].apply(p);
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

    inspectSynergies(evt) {
        if (evt) evt.stopPropagation();
        if (typeof AudioEngine !== 'undefined' && AudioEngine.playHover) AudioEngine.playHover();
        const active = this.getActiveSynergies();
        const pool = active.length > 0 ? active : this.synergies;
        const syn = pool[this._synergyInspectIdx % pool.length];
        this._synergyInspectIdx = (this._synergyInspectIdx + 1) % pool.length;
        if (!syn) return;

        const isOn = active.some(s => s.id === syn.id);
        const bA = this.branches[syn.a];
        const bB = this.branches[syn.b];

        const inspBox = document.getElementById('shop-inspector');
        const wrap = document.getElementById('shop-insp-icon-wrap');
        const icon = document.getElementById('shop-insp-icon');
        const title = document.getElementById('shop-insp-title');
        const badge = document.getElementById('shop-insp-badge');
        const desc = document.getElementById('shop-insp-desc');
        const buyBtn = document.getElementById('shop-insp-buy-btn');
        if (!title || !desc) return;

        const accentCol = isOn ? '#38bdf8' : '#94a3b8';
        if (inspBox) {
            inspBox.style.borderColor = accentCol;
            inspBox.style.boxShadow = isOn ? '0 0 22px rgba(56,189,248,0.4)' : '0 0 14px rgba(148,163,184,0.2)';
        }
        if (wrap) {
            wrap.style.borderColor = accentCol;
            wrap.style.color = accentCol;
            wrap.style.boxShadow = `0 0 12px ${accentCol}`;
        }
        if (icon) icon.className = `fa-solid ${syn.icon} text-lg`;

        title.innerText = syn.name;
        title.style.color = isOn ? '#7dd3fc' : '#e2e8f0';
        if (badge) {
            const pairShort = `${bA.short} + ${bB.short}`;
            badge.innerText = isOn ? `★ ${pairShort}` : pairShort;
            badge.className = isOn
                ? 'text-[8px] sm:text-[10px] font-black uppercase px-1.5 py-0.5 rounded-lg bg-sky-500/30 text-sky-200 border border-sky-300 shrink-0'
                : 'text-[8px] sm:text-[10px] font-black uppercase px-1.5 py-0.5 rounded-lg bg-slate-800 text-slate-300 border border-slate-600 shrink-0';
        }
        desc.innerText = isOn ? syn.desc : `${syn.desc} (Richiede un Bonus in entrambi gli alberi)`;
        if (buyBtn) {
            buyBtn.disabled = true;
            buyBtn.className = 'st-buy-btn locked px-2.5 sm:px-4 py-2 rounded-2xl font-display font-black text-xs uppercase tracking-wider flex flex-col items-center justify-center shrink-0 min-w-[74px] sm:min-w-[106px]';
            buyBtn.innerHTML = isOn
                ? '<i class="fa-solid fa-link text-sky-300 text-sm"></i><span class="text-sky-200 text-[9px] mt-0.5">ATTIVA</span>'
                : '<i class="fa-solid fa-link text-slate-400 text-xs"></i><span class="text-slate-400 text-[9px] mt-0.5">2 ALBERI</span>';
        }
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
            if (maxed) {
                badge.innerText = def.kind === 'top' ? '★ TOP ATTIVO' : (def.maxRank > 1 ? '★ MAX' : '★ ATTIVO');
                badge.className = 'text-[8px] sm:text-[10px] font-black uppercase px-1.5 py-0.5 rounded-lg bg-amber-500/30 text-amber-200 border border-amber-300 shrink-0';
            } else if (missingReq) {
                badge.innerText = `🔒 ${missingReq}`;
                badge.className = 'text-[8px] sm:text-[10px] font-black uppercase px-1.5 py-0.5 rounded-lg bg-slate-800 text-slate-300 border border-slate-600 shrink-0 truncate max-w-[54%]';
            } else if (surcharge.pct > 0) {
                badge.innerText = surcharge.label;
                badge.className = 'text-[8px] sm:text-[10px] font-black uppercase px-1.5 py-0.5 rounded-lg bg-amber-500/20 text-amber-200 border border-amber-400/70 shrink-0';
            } else if (def.kind === 'top') {
                badge.innerText = '★ TOP';
                badge.className = 'text-[8px] sm:text-[10px] font-black uppercase px-1.5 py-0.5 rounded-lg bg-amber-500/25 text-amber-200 border border-amber-400/75 shrink-0';
            } else if (def.kind === 'flat') {
                badge.innerText = 'BONUS';
                badge.className = 'text-[8px] sm:text-[10px] font-black uppercase px-1.5 py-0.5 rounded-lg bg-white/15 text-white border border-white/35 shrink-0';
            } else {
                badge.innerText = `GRADO ${rank}/${def.maxRank}`;
                badge.className = 'text-[8px] sm:text-[10px] font-black uppercase px-1.5 py-0.5 rounded-lg bg-white/10 text-slate-100 border border-white/25 shrink-0';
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
                buyBtn.innerHTML = '<i class="fa-solid fa-check text-amber-300 text-sm"></i><span class="text-amber-200 text-[9px] mt-0.5">ATTIVO</span>';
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
                buyBtn.innerHTML = `<span class="text-white text-[9px] sm:text-[10px] tracking-widest leading-none">${rank > 0 ? 'POTENZIA' : 'SBLOCCA'}</span><span class="flex items-center gap-1 text-yellow-200 text-sm sm:text-base mt-0.5 leading-none"><i class="fa-solid fa-coins text-yellow-300 text-xs"></i>${cost}</span>`;
            } else {
                buyBtn.disabled = true;
                buyBtn.className = 'st-buy-btn locked px-2 sm:px-4 py-2 rounded-2xl font-display font-black text-xs uppercase tracking-wider flex flex-col items-center justify-center shrink-0 min-w-[74px] sm:min-w-[106px]';
                buyBtn.innerHTML = `<span class="text-rose-300/80 text-[8.5px] tracking-wider leading-none">MONETE</span><span class="flex items-center gap-1 text-gray-400 text-sm mt-0.5 leading-none"><i class="fa-solid fa-coins text-gray-500 text-xs"></i>${cost}</span>`;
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

        if (mode === 'mastery') {
            const ring = document.createElement('div');
            ring.className = 'shop-shockwave';
            ring.style.left = `${cx}px`;
            ring.style.top = `${cy}px`;
            ring.style.borderColor = colorHex;
            layer.appendChild(ring);
            setTimeout(() => ring.remove(), 560);
        }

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
                if (this._domBuilt) this._renderActiveGraph();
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
        const synTxt = document.getElementById('st-synergy-txt');
        if (!b || !graphWrap || !svg || !nodesLayer) return;

        graphWrap.style.setProperty('--c-main', b.color);
        graphWrap.style.setProperty('--c-dark', b.dark);
        graphWrap.style.setProperty('--c-border', b.border);
        graphWrap.style.setProperty('--c-glow', b.glow);
        graphWrap.style.setProperty('--c-bg-top', b.bgTop);
        graphWrap.style.setProperty('--c-bg-bot', b.bgBot);

        const activeSyns = this.getActiveSynergies();
        if (synPill && synTxt) {
            synPill.classList.toggle('has-active', activeSyns.length > 0);
            synTxt.innerText = `${activeSyns.length}/${this.synergies.length}`;
        }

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
                        class="st-node ${stateClass} ${kindClass}${inspected ? ' inspected' : ''}"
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

        this.branchOrder.forEach(bId => {
            const tab = document.getElementById(`st-tab-${bId}`);
            const bar = document.getElementById(`st-tab-bar-${bId}`);
            const dot = document.getElementById(`st-tab-dot-${bId}`);
            const pct = this.getBranchProgressPct(bId);
            const topDone = this.getBranchTopCount(bId) > 0;
            const affCount = this.getBranchAffordableCount(bId);

            if (tab) {
                tab.classList.toggle('active', this.activeBranch === bId);
                tab.classList.toggle('cap-done', topDone);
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
