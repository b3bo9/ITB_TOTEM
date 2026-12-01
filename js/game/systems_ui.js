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
                xpNeeded: p.xpNeeded || 100,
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
                version: 5,
                nodes: { ...(ShopSystem.nodes || {}) },
                activeBranch: ShopSystem.activeBranch || 'fury',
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

        Game.setupFloor();

        const p = Game.player;
        if (p && data.player) {
            p.level = data.player.level || 1;
            p.xp = data.player.xp || 0;
            p.xpNeeded = data.player.xpNeeded || 100;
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
        let liveBranchSummary = { fury: '—', tempo: '—', bulwark: '—', arcane: '—' };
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
                fury: `${minD}-${maxD} • ${critPct}%`,
                tempo: `${atkSec}/s • ${spdPct}%`,
                bulwark: `${Math.ceil(pl.stats.hp)}/${Math.ceil(pl.stats.maxHp)} • A${armorPts}`,
                arcane: `${maxTot} Totem • +${Math.round(((pl.modifiers.totemDmgMult || 1) - 1) * 100)}%`
            };
            summaryText = `P.${Game.floor || 1} • Lv.${pl.level || 1} • Arm.${armorPts} • Crit ×${(pl.modifiers.critDmgMult || 1.5).toFixed(2)}`;
        }
        if (summaryBadge) summaryBadge.innerText = summaryText;

        // Sezione 4 Costellazioni dell'Albero delle Abilità
        const completedPeaks = (typeof ShopSystem !== 'undefined' && ShopSystem.getUnlockedPeakCount) ? ShopSystem.getUnlockedPeakCount() : 0;
        const totalPeaks = (typeof ShopSystem !== 'undefined' && ShopSystem.getTotalPeakCount) ? ShopSystem.getTotalPeakCount() : 32;
        if (masteryPanel && typeof ShopSystem !== 'undefined' && ShopSystem.branches && ShopSystem.branchOrder) {
            masteryPanel.innerHTML = '';
            ShopSystem.branchOrder.forEach(bId => {
                const b = ShopSystem.branches[bId];
                if (!b) return;
                const bNodes = ShopSystem.getBranchNodes(bId);
                const doneCount = ShopSystem.getBranchCompletedPeaks(bId, true);
                const topId = ShopSystem.getBranchCapstoneId(bId);
                const topDone = ShopSystem.hasNode(topId);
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
        { id: 'l6', name: "Aegis del Guardiano", desc: "A fine Scudo esplode in una Nova Arcana (da 1.75x a 4.0x Danno, max 12 stack) e cura l'1.5% HP per colpo assorbito.", rarity: "legendary", image: "fa_shieldx.png", icon: "fa-shield", apply: (p) => { p.modifiers.explosiveShield = true; if(p.syncRelicVisuals) p.syncRelicVisuals(); } },
        { id: 'l8', name: "Specchio di Giano", desc: "Attivare lo Scudo Cinetico o l'Ascensione lascia sul posto un Clone Olografico per 5s che replica tutti i tuoi spari al 45% del danno.", rarity: "legendary", image: "icona_specchio_giano.svg", icon: "fa-clone", apply: (p) => { p.modifiers.janusMirror = true; if(p.syncRelicVisuals) p.syncRelicVisuals(); } },
        { id: 'l9', name: "Eco Cinetico", desc: "Quando esegui uno Scatto lasci al punto di partenza una Copia Spettrale che mima il tuo prossimo attacco (75% Danno) e poi esplode danneggiando i nemici intorno (180% Danno).", rarity: "legendary", image: "icona_eco_cinetico.svg", icon: "fa-bolt-lightning", apply: (p) => { p.modifiers.kineticEcho = true; if(p.syncRelicVisuals) p.syncRelicVisuals(); } },
        { id: 'l10', name: "Legame dei Monoliti", desc: "+20% Durata Totem. Collega i Totem attivi vicini (entro 480px) con un Arco Energetico continuo (65% Danno/s + effetti di entrambi) e dona +12% Danno per ogni Totem in campo.", rarity: "legendary", image: "icona_legame_monoliti.svg", icon: "fa-link", apply: (p) => { p.modifiers.monolithTether = true; p.modifiers.totemDurationMult = (p.modifiers.totemDurationMult || 1.0) + 0.20; if(p.syncRelicVisuals) p.syncRelicVisuals(); } },
        { id: 'l11', name: "Cuore Prismatico", desc: "Evocare un Totem Croma o con essenze miste genera anche un Totem Effimero per 5s (fuori limite). Durante l'Overdrive emetti ogni 2s un'onda del relativo Totem.", rarity: "legendary", image: "icona_cuore_prismatico.svg", icon: "fa-gem", apply: (p) => { p.modifiers.prismaticHeart = true; if(p.syncRelicVisuals) p.syncRelicVisuals(); } },
        { id: 'l12', name: "Orbita Runica", desc: "2 sfere arcane orbitano attorno a te, danneggiano i nemici a contatto (55% Danno), intercettano i proiettili nemici (CD 2s per sfera) e assumono il colore della tua essenza (Bruciano, Rallentano o Curano).", rarity: "legendary", image: "icona_orbita_runica.svg", icon: "fa-atom", apply: (p) => { p.modifiers.runicOrbs = true; if(p.syncRelicVisuals) p.syncRelicVisuals(); } }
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
        this.els.overdriveText = document.getElementById('overdrive-text');
        this.els.stacks = [
            document.getElementById('stack-1'),
            document.getElementById('stack-2'),
            document.getElementById('stack-3')
        ].filter(Boolean);
        this.els.comboContainer = document.getElementById('combo-container');
        this.els.comboText = document.getElementById('combo-text');
        this.els.comboBar = document.getElementById('combo-bar');
        this.els.btnUlt = document.getElementById('btn-ult');
        this.els.btnUltFill = document.getElementById('btn-ult-fill');

        this.els.btnTotem = document.getElementById('btn-totem');
        this.els.btnTotemFill = document.getElementById('btn-totem-fill');
        this.els.btnShield = document.getElementById('btn-shield');
        this.els.btnShieldFill = document.getElementById('btn-shield-fill');
        this.els.btnDash = document.getElementById('btn-dash');
        this.els.btnDashFill = document.getElementById('btn-dash-fill');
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
        el.classList.remove(cls);
        void el.offsetWidth;
        el.classList.add(cls);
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
            let essenceSig = (plTot.overdrive ? `OD_${plTot.essence}` : eList.join('_')) + (isWeaponActive ? '|1' : '|0');
            if (this.cache.essenceSig !== essenceSig) {
                this.cache.essenceSig = essenceSig;
                const s0 = this.els.stacks[0];
                const s1 = this.els.stacks[1];
                const s2 = this.els.stacks[2];
                const activePulseCls = isWeaponActive ? ' essence-active-pulse' : '';
                if (plTot.overdrive) {
                    const odCol = plTot.essence || 'red';
                    if (s0) s0.className = `stack-dot stack-dot-old active ${odCol}`;
                    if (s1) s1.className = `stack-dot stack-dot-old active ${odCol}`;
                    if (s2) s2.className = `stack-dot stack-dot-main active ${odCol} essence-active-pulse`;
                    this.els.overdriveText.classList.remove('hidden');
                    this.els.overdriveText.innerText = 'OVERDRIVE';
                    this.els.overdriveText.style.color = '#' + (ESSENCE_COLORS[odCol] || 0xffffff).toString(16).padStart(6, '0');
                } else {
                    if (eList.length === 1) {
                        if (s0) s0.className = 'stack-dot stack-dot-old';
                        if (s1) s1.className = 'stack-dot stack-dot-old';
                        if (s2) s2.className = `stack-dot stack-dot-main active ${eList[0]}${activePulseCls}`;
                    } else if (eList.length === 2) {
                        if (s0) s0.className = 'stack-dot stack-dot-old';
                        if (s1) s1.className = `stack-dot stack-dot-old active ${eList[0]}`;
                        if (s2) s2.className = `stack-dot stack-dot-main active ${eList[1]}${activePulseCls}`;
                    } else if (eList.length >= 3) {
                        if (s0) s0.className = `stack-dot stack-dot-old active ${eList[0]}`;
                        if (s1) s1.className = `stack-dot stack-dot-old active ${eList[1]}`;
                        if (s2) s2.className = `stack-dot stack-dot-main active ${eList[2]}${activePulseCls}`;
                    } else {
                        if (s0) s0.className = 'stack-dot stack-dot-old';
                        if (s1) s1.className = 'stack-dot stack-dot-old';
                        if (s2) s2.className = 'stack-dot stack-dot-main';
                    }
                    this.els.overdriveText.classList.add('hidden');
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
            this.els.overdriveText.classList.add('hidden');
            this.els.essenceTimer.style.transform = 'scaleY(0)';
            this.cache.essenceSig = '';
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

            if (totCd > 0) {
                const cdPct = Math.max(0, Math.min(100, Math.round((1 - (totCd / totMaxCd)) * 100)));
                if (this.cache.totemState !== 'cooldown') {
                    this.cache.totemState = 'cooldown';
                    btn.classList.remove(
                        'opacity-100', 'text-white',
                        'skill-totem-red', 'skill-totem-blue', 'skill-totem-green', 'skill-totem-mixed',
                        'skill-totem-mega', 'skill-totem-mini',
                        'skill-totem-tier1', 'skill-totem-tier2', 'skill-totem-tier3'
                    );
                    btn.classList.add('border-slate-600', 'opacity-75', 'text-slate-300');
                    fill.className = 'absolute bottom-0 left-0 w-full h-full bg-gradient-to-t from-slate-800/80 to-purple-500/45 transition-transform duration-100 pointer-events-none';
                }
                if (this.cache.totemCdPct !== cdPct) {
                    fill.style.transform = `scaleY(${cdPct / 100})`;
                    this.cache.totemCdPct = cdPct;
                }
            } else {
                this.cache.totemCdPct = null;
                const totemState = cast ? `${cast.tier}_${cast.elem}` : 'empty';
                if (this.cache.totemState !== totemState) {
                    this.cache.totemState = totemState;
                    btn.classList.remove(
                        'border-slate-600', 'opacity-75', 'opacity-100', 'text-slate-300', 'text-white',
                        'skill-totem-red', 'skill-totem-blue', 'skill-totem-green', 'skill-totem-mixed',
                        'skill-totem-mega', 'skill-totem-mini',
                        'skill-totem-tier1', 'skill-totem-tier2', 'skill-totem-tier3'
                    );
                    if (!cast) {
                        btn.classList.add('border-slate-600', 'opacity-75', 'text-slate-300');
                        fill.className = 'absolute bottom-0 left-0 w-full h-full bg-gradient-to-t from-slate-700/75 to-slate-400/75 transition-transform duration-150 pointer-events-none';
                        fill.style.transform = 'scaleY(0)';
                    } else if (cast.tier === 'chroma') {
                        // 3 essenze diverse (1+1+1) -> Completamente colorato prismatico
                        btn.classList.add('opacity-100', 'text-white', 'skill-totem-mixed', 'skill-totem-tier3');
                        fill.className = 'absolute bottom-0 left-0 w-full h-full totem-fill-mixed transition-transform duration-150 pointer-events-none';
                        fill.style.transform = 'scaleY(1)';
                    } else if (cast.tier === 'mega') {
                        // 3 essenze uguali -> Completamente colorato del colore corrispondente
                        btn.classList.add('opacity-100', 'text-white', `skill-totem-${cast.elem}`, 'skill-totem-tier3');
                        if (cast.elem === 'red') {
                            fill.className = 'absolute bottom-0 left-0 w-full h-full totem-fill-red bg-gradient-to-t from-red-800/90 via-red-600/85 to-rose-400/90 transition-transform duration-150 pointer-events-none';
                        } else if (cast.elem === 'blue') {
                            fill.className = 'absolute bottom-0 left-0 w-full h-full totem-fill-blue bg-gradient-to-t from-blue-800/90 via-sky-500/85 to-cyan-300/90 transition-transform duration-150 pointer-events-none';
                        } else {
                            fill.className = 'absolute bottom-0 left-0 w-full h-full totem-fill-green bg-gradient-to-t from-emerald-800/90 via-emerald-500/85 to-lime-300/90 transition-transform duration-150 pointer-events-none';
                        }
                        fill.style.transform = 'scaleY(1)';
                    } else if (cast.tier === 'normal') {
                        // 2 essenze (o 2+1) -> Doppio bordo colorato, interno scuro
                        btn.classList.add('opacity-100', 'text-white', `skill-totem-${cast.elem}`, 'skill-totem-tier2');
                        fill.className = 'absolute bottom-0 left-0 w-full h-full transition-transform duration-150 pointer-events-none';
                        fill.style.transform = 'scaleY(0)';
                    } else {
                        // 1 essenza (o 1+1) -> Solo bordo singolo colorato, interno scuro
                        btn.classList.add('opacity-100', 'text-white', `skill-totem-${cast.elem}`, 'skill-totem-tier1');
                        fill.className = 'absolute bottom-0 left-0 w-full h-full transition-transform duration-150 pointer-events-none';
                        fill.style.transform = 'scaleY(0)';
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
            this.els.btnUlt.classList.toggle('opacity-75', !ultReady);
            this.els.btnUlt.classList.toggle('border-slate-600', !ultReady);
            this.cache.ultReady = ultReady;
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
                    this.els.btnShield.classList.remove('border-slate-600', 'opacity-75', 'skill-shield-ready', 'border-red-500', 'animate-pulse');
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
                        this.els.btnShield.classList.remove('border-slate-600', 'opacity-75', 'border-red-500', 'animate-pulse');
                        this.cache.shieldReady = true;
                    }
                } else {
                    if (this.cache.shieldReady !== false) {
                        if (this.els.btnShieldFill) this.els.btnShieldFill.className = "absolute bottom-0 left-0 w-full h-full bg-gradient-to-t from-slate-700/70 to-cyan-600/50 transition-transform duration-100 pointer-events-none";
                        this.els.btnShield.classList.remove('skill-shield-ready', 'opacity-100', 'border-red-500', 'animate-pulse');
                        this.els.btnShield.classList.add('border-slate-600', 'opacity-75');
                        this.cache.shieldReady = false;
                    }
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
                    this.els.btnDash.classList.remove('border-slate-600', 'opacity-75');
                    if (this.els.btnDashFill) this.els.btnDashFill.className = "absolute bottom-0 left-0 w-full h-full bg-gradient-to-t from-amber-600/75 to-yellow-300/75 transition-transform duration-100 pointer-events-none";
                    this.cache.dashReady = true;
                }
            } else {
                if (this.cache.dashReady !== false) {
                    this.els.btnDash.classList.remove('skill-dash-ready', 'opacity-100');
                    this.els.btnDash.classList.add('border-slate-600', 'opacity-75');
                    if (this.els.btnDashFill) this.els.btnDashFill.className = "absolute bottom-0 left-0 w-full h-full bg-slate-700/60 transition-transform duration-100 pointer-events-none";
                    this.cache.dashReady = false;
                }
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
            }
        } else {
            if (this.cache.isLowHp !== true) {
                if (this.els.lowHpOverlay) this.els.lowHpOverlay.classList.add('active');
                document.body.classList.remove('crt-active');
                this.cache.isLowHp = true;
            }

            if (this.els.lowHpTunnel && this.els.lowHpCrt) {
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
                        offX = Math.round(MathUtils.clamp(sp.x - Game.width * 0.5, -maxOffX, maxOffX));
                        offY = Math.round(MathUtils.clamp(sp.y - Game.height * 0.5, -maxOffY, maxOffY));
                    }
                }

                this.els.lowHpTunnel.style.transform = `translate3d(${offX}px, ${offY}px, 0) scale3d(${tunnelScale.toFixed(3)}, ${tunnelScale.toFixed(3)}, 1)`;
                this.els.lowHpCrt.style.opacity = Math.min(1, 0.45 + t * 0.40 + beat * 1.2).toFixed(2);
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

        let comboLabel = document.getElementById('combo-label');
        if (comboLabel) {
            comboLabel.style.color = lightColor;
            comboLabel.style.textShadow = `0 0 8px ${shadowColor}`;
        }
        let comboX = document.getElementById('combo-x');
        if (comboX) comboX.style.color = lightColor;

        if (this.els.comboBar) {
            this.els.comboBar.style.backgroundColor = borderColor;
        }

        let comboPanel = document.getElementById('combo-panel');
        if (comboPanel) {
            comboPanel.style.borderColor = borderColor;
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
    activeBranch: 'fury',
    inspectedNode: 'fury_inc1',
    _synergyInspectIdx: 0,
    totalPurchases: 0,
    _domBuilt: false,
    _nodeMap: null,

    TOP_REQUIRED_PEAKS: 5,
    branchOrder: ['fury', 'tempo', 'bulwark', 'arcane'],

    branches: {
        fury: {
            id: 'fury', name: 'Furia', short: 'FURIA', icon: 'fa-fire',
            color: '#ef4444', dark: '#b91c1c', border: 'rgba(239, 68, 68, 0.72)', glow: 'rgba(239, 68, 68, 0.34)',
            bgTop: 'rgba(127, 29, 29, 0.58)', bgBot: 'rgba(42, 7, 11, 0.92)', btnTop: 'rgba(220, 38, 38, 0.95)'
        },
        tempo: {
            id: 'tempo', name: 'Tempo', short: 'TEMPO', icon: 'fa-bolt',
            color: '#f59e0b', dark: '#b45309', border: 'rgba(245, 158, 11, 0.72)', glow: 'rgba(245, 158, 11, 0.34)',
            bgTop: 'rgba(120, 53, 15, 0.58)', bgBot: 'rgba(42, 16, 4, 0.92)', btnTop: 'rgba(217, 119, 6, 0.95)'
        },
        bulwark: {
            id: 'bulwark', name: 'Vita', short: 'VITA', icon: 'fa-shield-halved',
            color: '#22c55e', dark: '#15803d', border: 'rgba(34, 197, 94, 0.72)', glow: 'rgba(34, 197, 94, 0.34)',
            bgTop: 'rgba(20, 83, 45, 0.58)', bgBot: 'rgba(5, 34, 16, 0.92)', btnTop: 'rgba(22, 163, 74, 0.95)'
        },
        arcane: {
            id: 'arcane', name: 'Totem', short: 'TOTEM', icon: 'fa-monument',
            color: '#a855f7', dark: '#7e22ce', border: 'rgba(168, 85, 247, 0.75)', glow: 'rgba(168, 85, 247, 0.36)',
            bgTop: 'rgba(88, 28, 135, 0.58)', bgBot: 'rgba(32, 7, 58, 0.92)', btnTop: 'rgba(147, 51, 234, 0.95)'
        }
    },

    // Layout verticale (Mobile Portrait & PC Desktop) — viewBox 400x320
    slotCoordsVertical: {
        inc1:   { x: 200, y: 274, lx: 50.0, ly: 85.6 },
        flat1a: { x: 100, y: 224, lx: 25.0, ly: 70.0 },
        flat1b: { x: 300, y: 224, lx: 75.0, ly: 70.0 },
        inc2a:  { x: 68,  y: 158, lx: 17.0, ly: 49.4 },
        inc2b:  { x: 332, y: 158, lx: 83.0, ly: 49.4 },
        flat2a: { x: 100, y: 92,  lx: 25.0, ly: 28.75 },
        flat2b: { x: 300, y: 92,  lx: 75.0, ly: 28.75 },
        top:    { x: 200, y: 38,  lx: 50.0, ly: 11.9 }
    },

    // Layout orizzontale (Mobile Landscape) — viewBox 400x300
    slotCoordsHorizontal: {
        inc1:   { x: 48,  y: 154, lx: 12.0, ly: 51.3 },
        flat1a: { x: 124, y: 84,  lx: 31.0, ly: 28.0 },
        flat1b: { x: 124, y: 224, lx: 31.0, ly: 74.7 },
        inc2a:  { x: 200, y: 74,  lx: 50.0, ly: 24.7 },
        inc2b:  { x: 200, y: 234, lx: 50.0, ly: 78.0 },
        flat2a: { x: 276, y: 84,  lx: 69.0, ly: 28.0 },
        flat2b: { x: 276, y: 224, lx: 69.0, ly: 74.7 },
        top:    { x: 352, y: 154, lx: 88.0, ly: 51.3 }
    },

    synergies: [
        {
            id: 'syn_fury_tempo', a: 'fury', b: 'tempo', icon: 'fa-bolt-lightning',
            name: 'Frenesia Cinetica',
            desc: 'I colpi Critici riducono la ricarica dello Scatto di 0.15s.',
            apply: (p) => { p.modifiers.synCritDash = true; }
        },
        {
            id: 'syn_fury_bulwark', a: 'fury', b: 'bulwark', icon: 'fa-shield-halved',
            name: 'Contrattacco',
            desc: 'Parare un colpo con lo Scudo potenzia il prossimo tiro (+35%).',
            apply: (p) => { p.modifiers.synShieldCounter = true; }
        },
        {
            id: 'syn_fury_arcane', a: 'fury', b: 'arcane', icon: 'fa-fire-flame-curved',
            name: 'Eco Runico',
            desc: 'I Critici vicino a un Totem ne aumentano il danno del 20% (4s).',
            apply: (p) => { p.modifiers.synRunicEcho = true; }
        },
        {
            id: 'syn_tempo_bulwark', a: 'tempo', b: 'bulwark', icon: 'fa-heart-pulse',
            name: 'Passo Egida',
            desc: 'Scattare mentre lo Scudo è attivo cura il 4% di Vita (CD 4s).',
            apply: (p) => { p.modifiers.synDashShieldHeal = true; }
        },
        {
            id: 'syn_tempo_arcane', a: 'tempo', b: 'arcane', icon: 'fa-tower-broadcast',
            name: 'Pilastri Veloci',
            desc: 'La frequenza delle onde Totem scala col 25% della Vel. Attacco.',
            apply: (p) => { p.modifiers.synFastPillars = true; }
        },
        {
            id: 'syn_bulwark_arcane', a: 'bulwark', b: 'arcane', icon: 'fa-monument',
            name: 'Santuario',
            desc: 'Vicino a un tuo Totem ottieni +5 Armatura e +15% alle Cure.',
            apply: (p) => { p.modifiers.synSanctuary = true; p.modifiers.healDropMult += 0.15; }
        }
    ],

    nodeAliases: {
        fury_root: 'fury_inc1',
        fury_s1: 'fury_inc2b',
        fury_m1: 'fury_inc2a',
        fury_a1: 'fury_inc2a',
        fury_ambush: 'fury_inc2a',
        fury_statAdv: 'fury_inc2b',
        fury_mid_pierce: 'fury_flat1a',
        fury_a2: 'fury_flat1a',
        fury_shatter: 'fury_flat1a',
        fury_pierce: 'fury_flat1a',
        fury_mid_greed: 'fury_flat1b',
        fury_b1: 'fury_flat1b',
        fury_greed: 'fury_flat1b',
        fury_mid_echo: 'fury_flat2b',
        fury_b2: 'fury_flat2b',
        fury_vital: 'fury_flat2b',
        fury_echo: 'fury_flat2b',
        fury_cap: 'fury_top',
        fury_capstone: 'fury_top',
        fury_cap_exec: 'fury_top',
        fury_cap_apex: 'fury_top',

        tempo_root: 'tempo_inc1',
        tempo_s1: 'tempo_inc2b',
        tempo_m1: 'tempo_flat1a',
        tempo_a1: 'tempo_flat1a',
        tempo_feather: 'tempo_flat1a',
        tempo_mercury: 'tempo_flat1a',
        tempo_statAdv: 'tempo_inc2a',
        tempo_mid_wind: 'tempo_flat2a',
        tempo_a2: 'tempo_flat2a',
        tempo_windblade: 'tempo_flat2a',
        tempo_mid_rhythm: 'tempo_flat1b',
        tempo_b1: 'tempo_flat1b',
        tempo_rhythm: 'tempo_flat1b',
        tempo_trigger: 'tempo_flat1b',
        tempo_mid_barrage: 'tempo_flat2b',
        tempo_b2: 'tempo_flat2b',
        tempo_permafrost: 'tempo_flat2b',
        tempo_cap: 'tempo_top',
        tempo_capstone: 'tempo_top',
        tempo_cap_frost: 'tempo_top',
        tempo_cap_storm: 'tempo_top',

        bulwark_root: 'bulwark_inc1',
        bulwark_s1: 'bulwark_inc2b',
        bulwark_m1: 'bulwark_flat1a',
        bulwark_a1: 'bulwark_flat1a',
        bulwark_regen: 'bulwark_flat1a',
        bulwark_entry: 'bulwark_flat1a',
        bulwark_statAdv: 'bulwark_inc2a',
        bulwark_mid_seismic: 'bulwark_flat1b',
        bulwark_a2: 'bulwark_flat1b',
        bulwark_seismic: 'bulwark_flat1b',
        bulwark_mid_adren: 'bulwark_inc2b',
        bulwark_b1: 'bulwark_inc2b',
        bulwark_adrenaline: 'bulwark_inc2b',
        bulwark_mid_twin: 'bulwark_flat2a',
        bulwark_b2: 'bulwark_flat2a',
        bulwark_aegis: 'bulwark_flat2a',
        bulwark_cap_aegis: 'bulwark_flat2b',
        bulwark_cap: 'bulwark_top',
        bulwark_capstone: 'bulwark_top',
        bulwark_cap_phoenix: 'bulwark_top',
        bulwark_phoenix: 'bulwark_top',

        arcane_root: 'arcane_inc1',
        arcane_s1: 'arcane_inc2a',
        arcane_a1: 'arcane_inc2a',
        arcane_waves: 'arcane_inc2a',
        arcane_m1: 'arcane_flat1b',
        arcane_b1: 'arcane_flat1b',
        arcane_magnet: 'arcane_flat1b',
        arcane_xp: 'arcane_flat1b',
        arcane_statAdv: 'arcane_inc2b',
        arcane_mid_baptism: 'arcane_flat1a',
        arcane_a2: 'arcane_flat1a',
        arcane_baptism: 'arcane_flat1a',
        arcane_mid_prism: 'arcane_flat2a',
        arcane_b2: 'arcane_flat2a',
        arcane_ascetic: 'arcane_flat2a',
        arcane_mid_ethereal: 'arcane_flat2b',
        arcane_ethereal: 'arcane_flat2b',
        arcane_cap: 'arcane_top',
        arcane_capstone: 'arcane_top',
        arcane_cap_triad: 'arcane_top',
        arcane_cap_nexus: 'arcane_top'
    },

    _fmtInc(r, maxR, baseDesc, curVal, nextVal, maxFull, maxShort = null) {
        const mShort = maxShort || maxFull;
        if (r <= 0) return `${baseDesc} (max ${mShort}).`;
        if (r < maxR) return `Attuale: ${curVal} • Prossimo: ${nextVal} (max ${mShort}).`;
        return `${maxFull}.`;
    },

    nodeDefs: [
        // ==================== 1. FURIA (Inc 0/5 -> Bonus -> Inc 0/5 -> Bonus -> TOP) ====================
        {
            id: 'fury_inc1', branch: 'fury', slot: 'inc1', kind: 'inc', maxRank: 5,
            name: 'Potenza', short: 'Potenza', icon: 'fa-fire',
            costs: [2, 3, 4, 5, 6], reqs: {},
            desc: (r) => ShopSystem._fmtInc(r, 5, '+4% Danno Base per grado', `+${r * 4}% Danno Base`, `+${(r + 1) * 4}%`, '+20% Danno Base', '+20%'),
            apply: (p, r) => { p.modifiers.dmgMult += 0.04 * r; }
        },
        {
            id: 'fury_flat1a', branch: 'fury', slot: 'flat1a', kind: 'flat', maxRank: 1,
            name: 'Perforante', short: 'Perfora', icon: 'fa-angles-right',
            costs: [12], reqs: { completedNode: 'fury_inc1' },
            desc: () => '+1 Perforazione proiettili e +30% danni agli scudi nemici.',
            apply: (p) => { p.modifiers.pierceMastery = true; p.modifiers.shatterImpact = true; }
        },
        {
            id: 'fury_flat1b', branch: 'fury', slot: 'flat1b', kind: 'flat', maxRank: 1,
            name: "Caccia d'Oro", short: 'Caccia Oro', icon: 'fa-coins',
            costs: [12], reqs: { completedNode: 'fury_inc1' },
            desc: () => 'I Critici hanno il 25% di droppare 1 moneta (CD 1.1s) e +8% Danno Base.',
            apply: (p) => { p.modifiers.critGold = true; p.modifiers.critGoldChance = 0.25; p.modifiers.critGoldCd = 1.1; p.modifiers.dmgMult += 0.08; }
        },
        {
            id: 'fury_inc2a', branch: 'fury', slot: 'inc2a', kind: 'inc', maxRank: 5,
            name: 'Agguato', short: 'Agguato', icon: 'fa-crosshairs',
            costs: [4, 5, 6, 7, 8], reqs: { completedNode: 'fury_flat1a' },
            desc: (r) => ShopSystem._fmtInc(r, 5, "+5% Danno sui nemici sopra l'80% Vita per grado", `+${r * 5}% Danno su nemici >80% HP`, `+${(r + 1) * 5}%`, "+25% Danno sui nemici sopra l'80% Vita", '+25%'),
            apply: (p, r) => { p.modifiers.openerDmg = true; p.modifiers.openerDmgBonus += 0.05 * r; }
        },
        {
            id: 'fury_inc2b', branch: 'fury', slot: 'inc2b', kind: 'inc', maxRank: 5,
            name: 'Precisione', short: 'Precisione', icon: 'fa-bullseye',
            costs: [4, 5, 6, 7, 8], reqs: { completedNode: 'fury_flat1b' },
            desc: (r) => ShopSystem._fmtInc(r, 5, '+4% Prob. Critico e +6% Danno Critico per grado', `+${r * 4}% Crit, +${r * 6}% Danno Crit`, `+${(r + 1) * 4}% / +${(r + 1) * 6}%`, '+20% Prob. Critico e +30% Danno Critico', '+20% / +30%'),
            apply: (p, r) => { p.modifiers.bonusCritChance += 0.04 * r; p.modifiers.critDmgMult += 0.06 * r; }
        },
        {
            id: 'fury_flat2a', branch: 'fury', slot: 'flat2a', kind: 'flat', maxRank: 1,
            name: 'Impatto Sfondante', short: 'Impatto', icon: 'fa-hammer',
            costs: [18], reqs: { completedNode: 'fury_inc2a' },
            desc: () => 'Colpi consecutivi sullo stesso bersaglio aumentano il danno fino a +24% e respingono i non-Boss.',
            apply: (p) => { p.modifiers.focusShatter = true; }
        },
        {
            id: 'fury_flat2b', branch: 'fury', slot: 'flat2b', kind: 'flat', maxRank: 1,
            name: 'Eco Critico', short: 'Eco Crit.', icon: 'fa-burst',
            costs: [18], reqs: { completedNode: 'fury_inc2b' },
            desc: () => 'I Critici esplodono ad area (35% danno) e guadagnano +0.5% Danno Critico per punto Combo.',
            apply: (p) => { p.modifiers.vitalPoint = true; p.modifiers.lethalEcho = true; }
        },
        {
            id: 'fury_top', branch: 'fury', slot: 'top', kind: 'top', maxRank: 1,
            name: 'Colpo Mortale', short: 'Mortale', icon: 'fa-crown',
            costs: [30], reqs: { branchCompletedPeaks: 5 },
            desc: () => 'I Critici infliggono +35% Danno Critico e perforano il 35% degli scudi; a 50+ Combo ottieni +20% Danno totale.',
            apply: (p) => { p.modifiers.critDmgMult += 0.35; p.modifiers.furyApex = true; p.modifiers.furyCapstone = true; }
        },

        // ==================== 2. TEMPO (Inc 0/5 -> Bonus -> Inc 0/5 -> Bonus -> TOP) ====================
        {
            id: 'tempo_inc1', branch: 'tempo', slot: 'inc1', kind: 'inc', maxRank: 5,
            name: 'Rapidità', short: 'Rapidità', icon: 'fa-bolt',
            costs: [2, 3, 4, 5, 6], reqs: {},
            desc: (r) => ShopSystem._fmtInc(r, 5, '+4% Vel. Attacco e +2% Movimento per grado', `+${r * 4}% Vel. Atk, +${r * 2}% Mov`, `+${(r + 1) * 4}% / +${(r + 1) * 2}%`, '+20% Vel. Attacco e +10% Movimento', '+20% / +10%'),
            apply: (p, r) => { p.modifiers.bonusAtkSpeed += 0.04 * r; p.modifiers.speedMult += 0.02 * r; }
        },
        {
            id: 'tempo_flat1a', branch: 'tempo', slot: 'flat1a', kind: 'flat', maxRank: 1,
            name: 'Scatto Agile', short: 'Scatto', icon: 'fa-person-running',
            costs: [12], reqs: { completedNode: 'tempo_inc1' },
            desc: () => '-15% ricarica Scatto, 0.35s invulnerabile, +Velocità dopo lo Scatto e -0.5s CD Scudo.',
            apply: (p) => { p.modifiers.dashCooldownMult = Math.max(0.45, p.modifiers.dashCooldownMult - 0.15); p.modifiers.dashInvul = true; p.modifiers.dashSpeedBuff = true; p.modifiers.kineticReturn = true; }
        },
        {
            id: 'tempo_flat1b', branch: 'tempo', slot: 'flat1b', kind: 'flat', maxRank: 1,
            name: 'Ritmo Puro', short: 'Ritmo', icon: 'fa-stopwatch',
            costs: [12], reqs: { completedNode: 'tempo_inc1' },
            desc: () => '+2 Combo per colpo e ogni 5° colpo è un dardo rapido (+40% velocità, +1 Combo extra).',
            apply: (p) => { p.modifiers.comboStep += 2; p.modifiers.rapidTrigger = true; }
        },
        {
            id: 'tempo_inc2a', branch: 'tempo', slot: 'inc2a', kind: 'inc', maxRank: 5,
            name: 'Slancio', short: 'Slancio', icon: 'fa-feather',
            costs: [4, 5, 6, 7, 8], reqs: { completedNode: 'tempo_flat1a' },
            desc: (r) => ShopSystem._fmtInc(r, 5, '+3% Movimento e -4% ricarica Scatto per grado', `+${r * 3}% Mov, -${r * 4}% CD Scatto`, `+${(r + 1) * 3}% / -${(r + 1) * 4}%`, '+15% Movimento e -20% ricarica Scatto', '+15% / -20%'),
            apply: (p, r) => { p.modifiers.speedMult += 0.03 * r; p.modifiers.dashCooldownMult = Math.max(0.45, p.modifiers.dashCooldownMult - 0.04 * r); }
        },
        {
            id: 'tempo_inc2b', branch: 'tempo', slot: 'inc2b', kind: 'inc', maxRank: 5,
            name: 'Cadenza', short: 'Cadenza', icon: 'fa-gauge-high',
            costs: [4, 5, 6, 7, 8], reqs: { completedNode: 'tempo_flat1b' },
            desc: (r) => ShopSystem._fmtInc(r, 5, '+5% Vel. Attacco e +0.3s durata Combo per grado', `+${r * 5}% Vel. Atk, +${(r * 0.3).toFixed(1)}s Combo`, `+${(r + 1) * 5}% / +${((r + 1) * 0.3).toFixed(1)}s`, '+25% Vel. Attacco e +1.5s durata Combo', '+25% / +1.5s'),
            apply: (p, r) => { p.modifiers.bonusAtkSpeed += 0.05 * r; p.modifiers.comboDecayAdd += 0.3 * r; }
        },
        {
            id: 'tempo_flat2a', branch: 'tempo', slot: 'flat2a', kind: 'flat', maxRank: 1,
            name: 'Lama Vento', short: 'L. Vento', icon: 'fa-wind',
            costs: [18], reqs: { completedNode: 'tempo_inc2a' },
            desc: () => 'Dopo lo Scatto, i prossimi 2 colpi sono Critici garantiti e ottieni +10 Armatura per 3s.',
            apply: (p) => { p.modifiers.dashCritsEnabled = true; p.modifiers.dashResist = true; }
        },
        {
            id: 'tempo_flat2b', branch: 'tempo', slot: 'flat2b', kind: 'flat', maxRank: 1,
            name: 'Raffica 5x', short: 'Raffica', icon: 'fa-forward-fast',
            costs: [18], reqs: { completedNode: 'tempo_inc2b' },
            desc: () => 'Ogni 5° colpo scatena una raffica radiale di 5 proiettili al 75% del danno.',
            apply: (p) => { p.modifiers.carpetFire = true; p.modifiers.rapidTrigger = true; }
        },
        {
            id: 'tempo_top', branch: 'tempo', slot: 'top', kind: 'top', maxRank: 1,
            name: 'Tempesta Permafrost', short: 'Permafrost', icon: 'fa-snowflake',
            costs: [30], reqs: { branchCompletedPeaks: 5 },
            desc: () => 'I colpi applicano Permafrost (+10% danni), ogni 3° Scatto congela ad area e 25% di sparare un dardo extra.',
            apply: (p) => { p.modifiers.permafrostMastery = true; p.modifiers.tempoCapstone = true; p.modifiers.tempoStorm = true; }
        },

        // ==================== 3. VITA (Inc 0/5 -> Bonus -> Inc 0/5 -> Bonus -> SCUDO DELLA FENICE) ====================
        {
            id: 'bulwark_inc1', branch: 'bulwark', slot: 'inc1', kind: 'inc', maxRank: 5,
            name: 'Tempra', short: 'Tempra', icon: 'fa-shield-halved',
            costs: [2, 3, 4, 5, 6], reqs: {},
            desc: (r) => {
                const hpStep = ShopSystem.getHpGainForCurrentFloor();
                if (r <= 0) return `+${hpStep} HP Max (scala col piano) e +1 Armatura per grado (max 5 gradi).`;
                if (r < 5) return `Attuale: +${r} Armatura • Prossimo: +${hpStep} HP Max, +1 Armatura (${r}/5).`;
                return `+5 Armatura e +${ShopSystem.bonus.hp || (hpStep * 5)} HP Massimi ottenuti.`;
            },
            apply: (p, r) => { p.modifiers.treeArmor += 1 * r; }
        },
        {
            id: 'bulwark_flat1a', branch: 'bulwark', slot: 'flat1a', kind: 'flat', maxRank: 1,
            name: 'Rigenera', short: 'Rigenera', icon: 'fa-heart-pulse',
            costs: [12], reqs: { completedNode: 'bulwark_inc1' },
            desc: () => "Rigeneri l'1% di Vita/s fuori lotta e inizi ogni piano con una Barriera del 12% HP.",
            apply: (p) => { p.modifiers.outOfCombatRegen = true; p.modifiers.entryBarrier = true; }
        },
        {
            id: 'bulwark_flat1b', branch: 'bulwark', slot: 'flat1b', kind: 'flat', maxRank: 1,
            name: 'Urto Scudo', short: 'Urto Scudo', icon: 'fa-wifi',
            costs: [12], reqs: { completedNode: 'bulwark_inc1' },
            desc: () => "Attivare lo Scudo sprigiona un'onda che stordisce 0.8s e aumenta del 15% tutte le Cure.",
            apply: (p) => { p.modifiers.seismicShield = true; p.modifiers.healEfficiencyBonus += 0.15; p.modifiers.healDropMult += 0.15; }
        },
        {
            id: 'bulwark_inc2a', branch: 'bulwark', slot: 'inc2a', kind: 'inc', maxRank: 5,
            name: 'Bastione', short: 'Bastione', icon: 'fa-heart',
            costs: [4, 5, 6, 7, 8], reqs: { completedNode: 'bulwark_flat1a' },
            desc: (r) => ShopSystem._fmtInc(r, 5, '+5% HP Massimi e +2 Armatura per grado', `+${r * 5}% HP Max, +${r * 2} Armatura`, `+${(r + 1) * 5}% / +${(r + 1) * 2}`, '+25% HP Massimi e +10 Armatura', '+25% / +10 Arm'),
            apply: (p, r) => { p.modifiers.treeArmor += 2 * r; p.stats.maxHp = Math.floor(p.stats.maxHp * (1 + 0.05 * r)); }
        },
        {
            id: 'bulwark_inc2b', branch: 'bulwark', slot: 'inc2b', kind: 'inc', maxRank: 5,
            name: 'Resilienza', short: 'Resilienza', icon: 'fa-shield',
            costs: [4, 5, 6, 7, 8], reqs: { completedNode: 'bulwark_flat1b' },
            desc: (r) => ShopSystem._fmtInc(r, 5, '-4% danni sotto 40% HP e +5% Vel. Atk con Scudo o HP bassi/grado', `-${r * 4}% danni (<40% HP), +${r * 5}% Vel. Atk`, `-${(r + 1) * 4}% / +${(r + 1) * 5}%`, '-20% danni sotto 40% HP e +25% Vel. Atk con Scudo o HP bassi', '-20% / +25%'),
            apply: (p, r) => {
                p.modifiers.lowHpDmgRed = true;
                p.modifiers.lowHpDmgRedBonus += 0.04 * r;
                p.modifiers.lowHpAtkSpeed = true;
                p.modifiers.lowHpAtkSpeedBonus += 0.05 * r;
                p.modifiers.shieldAtkSpeedBonus = Math.max(p.modifiers.shieldAtkSpeedBonus || 0, 0.05 * r);
            }
        },
        {
            id: 'bulwark_flat2a', branch: 'bulwark', slot: 'flat2a', kind: 'flat', maxRank: 1,
            name: 'Egida Gemella', short: 'Egida', icon: 'fa-clone',
            costs: [18], reqs: { completedNode: 'bulwark_inc2a' },
            desc: () => 'Ottieni uno Scudo automatico ogni 15s e spari un doppio proiettile (60%×2) finché attivo.',
            apply: (p) => { p.modifiers.shieldActive = true; p.modifiers.twinKinetic = true; }
        },
        {
            id: 'bulwark_flat2b', branch: 'bulwark', slot: 'flat2b', kind: 'flat', maxRank: 1,
            name: 'Riflesso Scudo', short: 'Riflesso', icon: 'fa-shield-heart',
            costs: [18], reqs: { completedNode: 'bulwark_inc2b' },
            desc: () => 'Parare con lo Scudo riduce il CD Scatto (-0.5s), carica +3% Ulti e limita il danno per colpo (-5%).',
            apply: (p) => { p.modifiers.bulwarkCapstone = true; p.modifiers.bulwarkAegis = true; }
        },
        {
            id: 'bulwark_top', branch: 'bulwark', slot: 'top', kind: 'top', maxRank: 1,
            name: 'Scudo della Fenice', short: 'Fenice', icon: 'fa-fire-flame-curved',
            costs: [30], reqs: { branchCompletedPeaks: 5 },
            desc: () => 'Una volta per piano, alla morte risorgi istantaneamente con il 50% di HP, respingi lontano i nemici e ricarichi Scatto e Scudo (+5 Armatura).',
            apply: (p) => { p.modifiers.phoenixShield = true; p.modifiers.phoenixArmor = true; p.modifiers.treeArmor += 5; }
        },

        // ==================== 4. TOTEM (Inc 0/5 -> Bonus -> Inc 0/5 -> Bonus -> TOP) ====================
        {
            id: 'arcane_inc1', branch: 'arcane', slot: 'inc1', kind: 'inc', maxRank: 5,
            name: 'Sintonia', short: 'Sintonia', icon: 'fa-monument',
            costs: [2, 3, 4, 5, 6], reqs: {},
            desc: (r) => ShopSystem._fmtInc(r, 5, '+5% Danno Totem, +4% Durata e -4% CD Totem per grado', `+${r * 5}% Danno, +${r * 4}% Durata, -${r * 4}% CD`, `+${(r + 1) * 5}% / +${(r + 1) * 4}% / -${(r + 1) * 4}%`, '+25% Danno Totem, +20% Durata e -20% CD abilità Totem', '+25% / +20% / -20% CD'),
            apply: (p, r) => { p.modifiers.totemDmgMult += 0.05 * r; p.modifiers.essenceDurationMult += 0.04 * r; p.modifiers.totemCooldownMult = Math.max(0.40, (p.modifiers.totemCooldownMult || 1.0) - 0.04 * r); }
        },
        {
            id: 'arcane_flat1a', branch: 'arcane', slot: 'flat1a', kind: 'flat', maxRank: 1,
            name: 'Infusione', short: 'Infusione', icon: 'fa-wand-magic-sparkles',
            costs: [12], reqs: { completedNode: 'arcane_inc1' },
            desc: () => "Evocare un Totem emette subito un'onda, infonde l'arma 4s e onde su 2+ nemici danno +2% Ulti.",
            apply: (p) => { p.modifiers.totemBaptism = true; p.modifiers.totemWaveUltCharge = true; }
        },
        {
            id: 'arcane_flat1b', branch: 'arcane', slot: 'flat1b', kind: 'flat', maxRank: 1,
            name: 'Magnete Arcano', short: 'Magnete', icon: 'fa-magnet',
            costs: [12], reqs: { completedNode: 'arcane_inc1' },
            desc: () => 'Attrae automaticamente monete ed essenze, +20% XP e le essenze donano fino a +15% Velocità.',
            apply: (p) => { p.modifiers.pickupRadiusMult += 0.90; p.modifiers.coinMagnet = true; p.modifiers.essenceSpeedStacks = true; p.modifiers.xpMult += 0.20; }
        },
        {
            id: 'arcane_inc2a', branch: 'arcane', slot: 'inc2a', kind: 'inc', maxRank: 5,
            name: 'Risonanza', short: 'Risonanza', icon: 'fa-tower-broadcast',
            costs: [4, 5, 6, 7, 8], reqs: { completedNode: 'arcane_flat1a' },
            desc: (r) => ShopSystem._fmtInc(r, 5, '+7% Raggio onde Totem e +6% Frequenza per grado', `+${r * 7}% Raggio, +${r * 6}% Frequenza`, `+${(r + 1) * 7}% / +${(r + 1) * 6}%`, '+35% Raggio onde Totem e +30% Frequenza', '+35% / +30%'),
            apply: (p, r) => { p.modifiers.totemRadiusMult += 0.07 * r; p.modifiers.totemWaveSpeedMult += 0.06 * r; }
        },
        {
            id: 'arcane_inc2b', branch: 'arcane', slot: 'inc2b', kind: 'inc', maxRank: 5,
            name: 'Potere Arcano', short: 'Arcano', icon: 'fa-gem',
            costs: [4, 5, 6, 7, 8], reqs: { completedNode: 'arcane_flat1b' },
            desc: (r) => ShopSystem._fmtInc(r, 5, '+6% Danno Totem e +5% ricarica Ultimate per grado', `+${r * 6}% Danno Totem, +${r * 5}% Ulti`, `+${(r + 1) * 6}% / +${(r + 1) * 5}%`, '+30% Danno Totem e +25% ricarica Ultimate', '+30% / +25%'),
            apply: (p, r) => { p.modifiers.totemDmgMult += 0.06 * r; p.modifiers.ultChargeBonus += 0.05 * r; }
        },
        {
            id: 'arcane_flat2a', branch: 'arcane', slot: 'flat2a', kind: 'flat', maxRank: 1,
            name: 'Eco del Bioma', short: 'Bioma', icon: 'fa-sun',
            costs: [18], reqs: { completedNode: 'arcane_inc2a' },
            desc: () => 'Totem del Bioma e Croma: +15% efficacia extra, -15% CD Totem e +10% Ulti evocandoli; +1.8%/s Ulti passiva.',
            apply: (p) => { p.modifiers.prismaticSurgeBoost = true; p.modifiers.passiveUltCharge = true; p.modifiers.totemCooldownMult = Math.max(0.40, (p.modifiers.totemCooldownMult || 1.0) - 0.15); }
        },
        {
            id: 'arcane_flat2b', branch: 'arcane', slot: 'flat2b', kind: 'flat', maxRank: 1,
            name: 'Sovraccarico', short: 'Overdrive', icon: 'fa-meteor',
            costs: [18], reqs: { completedNode: 'arcane_inc2b' },
            desc: () => "Le uccisioni (e i critici sui Boss) estendono l'Ascensione; +25% Vel. Attacco in Overdrive.",
            apply: (p) => { p.modifiers.ultDurationPerKill = true; p.modifiers.overdriveAtkSpeedBonus = 0.25; }
        },
        {
            id: 'arcane_top', branch: 'arcane', slot: 'top', kind: 'top', maxRank: 1,
            name: 'Triade Arcana', short: 'Triade', icon: 'fa-chess-rook',
            costs: [30], reqs: { branchCompletedPeaks: 5 },
            desc: () => '+1 Totem max (3), +20% raggio e frequenza onde, aure sinergiche con 2+ Totem e +4% Ulti a fine Totem.',
            apply: (p) => { p.modifiers.bonusMaxTotems += 1; p.modifiers.totemSovereignty = true; p.modifiers.arcaneNexus = true; p.modifiers.totemRadiusMult += 0.20; p.modifiers.totemWaveSpeedMult += 0.20; }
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

    getBranchCapstoneId(branchId) {
        return `${branchId}_top`;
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

    // Mappatura compatibile con eventuali richiami legacy hasMastery() del motore
    hasMastery(type, tier) {
        if (type === 'hp') return tier === 1 ? (this.hasNode('bulwark_flat1a') || this.hasNode('bulwark_flat1b')) : this.hasNode('bulwark_top');
        if (type === 'dmg') return tier === 1 ? this.hasNode('fury_flat1a') : this.hasNode('fury_flat2a');
        if (type === 'speed') return tier === 1 ? this.hasNode('tempo_flat1a') : this.hasNode('tempo_top');
        if (type === 'atkSpeed') return tier === 1 ? (this.hasNode('tempo_flat1b') || this.hasNode('tempo_flat2b')) : this.hasNode('tempo_flat2b');
        if (type === 'crit') return this.hasNode('fury_flat2b');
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
        for (let i = 0; i < this.branchOrder.length; i++) {
            if (this.isNodeCompleted(`${this.branchOrder[i]}_top`)) count++;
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
        if (reqs.branchCompletedPeaks) {
            const done = this.getBranchCompletedPeaks(def.branch, false);
            if (done < reqs.branchCompletedPeaks) {
                return `${done}/${reqs.branchCompletedPeaks} peak`;
            }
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

    getNodeCost(nodeId) {
        const def = this.getNodeDef(nodeId);
        if (!def) return 999;
        const rank = this.getRank(def.id);
        if (rank >= def.maxRank) return 0;
        if (typeof def.costs === 'function') return Math.max(1, Math.round(def.costs(rank)));
        return Math.max(1, def.costs[Math.min(rank, def.costs.length - 1)] || 10);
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
        return 10 + Math.floor((f - 1) * 1.0);
    },

    _syncLegacyLevels() {
        this.levels.hp = this.getRank('bulwark_inc1') + this.getRank('bulwark_inc2a');
        this.levels.dmg = this.getRank('fury_inc1') + this.getRank('fury_inc2a');
        this.levels.speed = this.getRank('tempo_inc1') + this.getRank('tempo_inc2a');
        this.levels.atkSpeed = this.getRank('tempo_inc1') + this.getRank('tempo_inc2b');
        this.levels.crit = this.getRank('fury_inc2b');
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
        // Applica le Sinergie Cross-Branch sbloccate
        const activeSyns = this.getActiveSynergies();
        for (let i = 0; i < activeSyns.length; i++) {
            if (typeof activeSyns[i].apply === 'function') {
                activeSyns[i].apply(p);
            }
        }
        // Conversione eccesso probabilità Critico oltre 75% in Danno Critico
        const totalCrit = (p.modifiers.critChance || 0) + (p.modifiers.bonusCritChance || 0);
        if (totalCrit > 0.75) {
            const excess = totalCrit - 0.75;
            p.modifiers.bonusCritChance = Math.max(0, 0.75 - (p.modifiers.critChance || 0));
            p.modifiers.critDmgMult += (excess / 0.05) * 0.12;
        }
    },

    selectBranch(branchId) {
        if (!this.branches[branchId]) return;
        const changed = this.activeBranch !== branchId;
        this.activeBranch = branchId;
        if (changed && typeof AudioEngine !== 'undefined' && AudioEngine.playClick) AudioEngine.playClick();

        const bNodes = this.getBranchNodes(branchId);
        const curDef = this.getNodeDef(this.inspectedNode);
        if (!curDef || curDef.branch !== branchId) {
            const pick = bNodes.find(n => this.canUnlockNode(n.id) && (Game.coins >= this.getNodeCost(n.id)))
                || bNodes.find(n => this.canUnlockNode(n.id))
                || bNodes[0];
            this.inspectedNode = pick ? pick.id : `${branchId}_inc1`;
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
        desc.innerText = isOn ? syn.desc : `${syn.desc} (Richiede un Bonus in entrambi i rami)`;
        if (buyBtn) {
            buyBtn.disabled = true;
            buyBtn.className = 'st-buy-btn locked px-2.5 sm:px-4 py-2 rounded-2xl font-display font-black text-xs uppercase tracking-wider flex flex-col items-center justify-center shrink-0 min-w-[74px] sm:min-w-[106px]';
            buyBtn.innerHTML = isOn
                ? '<i class="fa-solid fa-link text-sky-300 text-sm"></i><span class="text-sky-200 text-[9px] mt-0.5">ATTIVA</span>'
                : '<i class="fa-solid fa-link text-slate-400 text-xs"></i><span class="text-slate-400 text-[9px] mt-0.5">2 RAMI</span>';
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

        const descText = typeof def.desc === 'function' ? def.desc(rank) : def.desc;
        desc.innerText = descText;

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

    onNodeClick(nodeId, evt) {
        if (evt) evt.stopPropagation();
        const canonical = this.resolveNodeId(nodeId);
        if (this.inspectedNode === canonical && this.canUnlockNode(canonical) && Game.coins >= this.getNodeCost(canonical)) {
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
        return !!(document.body && (document.body.classList.contains('mobile-landscape') || document.body.classList.contains('force-rotate-landscape')));
    },

    buildDOM(container) {
        if (!container) return;
        const tabsHtml = this.branchOrder.map((bId) => {
            const b = this.branches[bId];
            return `
                <button id="st-tab-${bId}" type="button" onclick="ShopSystem.selectBranch('${bId}')"
                        class="st-tab flex flex-col items-center justify-center px-1.5 py-2 sm:py-2.5 rounded-2xl relative overflow-hidden cursor-pointer transition-all"
                        style="--c-main:${b.color}; --c-dark:${b.dark}; --c-border:${b.border}; --c-glow:${b.glow}; --c-bg-top:${b.bgTop}; --c-bg-bot:${b.bgBot};">
                    <span id="st-tab-dot-${bId}" class="hidden absolute top-1.5 right-1.5 w-2.5 h-2.5 rounded-full bg-yellow-300 shadow-[0_0_8px_#fde047] animate-pulse"></span>
                    <div class="flex items-center gap-1.5">
                        <i class="fa-solid ${b.icon} text-xs sm:text-sm" style="color:${b.color}; filter:drop-shadow(0 0 6px ${b.color});"></i>
                        <span class="text-[10.5px] sm:text-xs font-display font-black uppercase tracking-wider text-white">${b.short}</span>
                    </div>
                    <div class="w-full h-1.5 rounded-full bg-black/60 mt-1.5 overflow-hidden">
                        <div id="st-tab-bar-${bId}" class="h-full rounded-full transition-all duration-300" style="width:0%; background:${b.color};"></div>
                    </div>
                </button>
            `;
        }).join('');

        container.innerHTML = `
            <div class="st-shell w-full h-full flex flex-col gap-2 min-h-0">
                <div id="st-tabs-row" class="grid grid-cols-4 gap-1.5 sm:gap-2 shrink-0">
                    ${tabsHtml}
                </div>
                <div id="st-graph-wrap" class="st-graph-wrap flex-1 min-h-[250px] relative rounded-2xl overflow-hidden select-none">
                    <button id="st-synergy-pill" type="button" onclick="ShopSystem.inspectSynergies(event)" class="st-synergy-pill absolute left-2.5 top-2 z-20 flex items-center gap-1 px-2 py-1 rounded-full text-[9px] sm:text-[10px] font-display font-black uppercase tracking-wider cursor-pointer transition-all active:scale-95">
                        <i class="fa-solid fa-link"></i> <span id="st-synergy-txt">0/6</span>
                    </button>
                    <svg id="st-svg-lines" viewBox="0 0 400 320" preserveAspectRatio="none" class="absolute inset-0 w-full h-full pointer-events-none z-0"></svg>
                    <div id="st-nodes-layer" class="absolute inset-0 z-10"></div>
                </div>
            </div>
        `;
        this._domBuilt = true;
    },

    _renderActiveGraph() {
        const bId = this.activeBranch || 'fury';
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
            synTxt.innerText = activeSyns.length > 0 ? `${activeSyns.length} SINERGI${activeSyns.length === 1 ? 'A' : 'E'}` : `SINERGIE 0/6`;
        }

        const isHoriz = this.isHorizontalLayout();
        svg.setAttribute('viewBox', isHoriz ? '0 0 400 300' : '0 0 400 320');
        const C = isHoriz ? this.slotCoordsHorizontal : this.slotCoordsVertical;

        const bNodes = this.getBranchNodes(bId);
        const bySlot = {};
        bNodes.forEach(n => { bySlot[n.slot] = n; });

        const edges = [
            ['inc1', 'flat1a'], ['inc1', 'flat1b'],
            ['flat1a', 'inc2a'], ['flat1b', 'inc2b'],
            ['inc2a', 'flat2a'], ['inc2b', 'flat2b'],
            ['flat2a', 'top'], ['flat2b', 'top']
        ];

        const doneInBranch = this.getBranchCompletedPeaks(bId, false);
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

            if (sTo === 'top') {
                if (toLit) {
                    strokeCol = '#fde047'; strokeW = 5.0; dash = '';
                    glowStyle = `filter:drop-shadow(0 0 6px ${strokeCol});`;
                } else if (toOpen) {
                    strokeCol = fromDone ? b.color : 'rgba(253, 224, 71, 0.55)';
                    strokeW = fromDone ? 4.0 : 3.0;
                    dash = fromDone ? '' : 'stroke-dasharray="5 4"';
                    glowStyle = `filter:drop-shadow(0 0 6px ${strokeCol});`;
                } else if (fromDone) {
                    strokeCol = b.border; strokeW = 3.0; dash = 'stroke-dasharray="5 5"';
                }
            } else if (fromDone && toLit) {
                strokeCol = '#fde047'; strokeW = 5.0; dash = '';
                glowStyle = `filter:drop-shadow(0 0 6px ${strokeCol});`;
            } else if (fromDone && toOpen) {
                strokeCol = b.color; strokeW = 3.8; dash = '';
                glowStyle = `filter:drop-shadow(0 0 6px ${strokeCol});`;
            } else if (fromPartial) {
                strokeCol = b.border; strokeW = 3.0; dash = 'stroke-dasharray="4 5"';
            }

            svgHtml += `<line x1="${p1.x}" y1="${p1.y}" x2="${p2.x}" y2="${p2.y}" stroke="${strokeCol}" stroke-width="${strokeW}" stroke-linecap="round" ${dash} style="${glowStyle}" />`;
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
                : (n.kind === 'flat' ? 'is-flat' : (n.slot === 'inc1' ? 'is-root is-inc' : 'is-inc'));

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
                    const reqPeaks = (n.reqs && n.reqs.branchCompletedPeaks) ? n.reqs.branchCompletedPeaks : this.TOP_REQUIRED_PEAKS;
                    pillHtml = `<span class="st-node-pill locked-pill"><i class="fa-solid fa-lock"></i> ${doneInBranch}/${reqPeaks}</span>`;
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
                        onmouseenter="ShopSystem.inspectNode('${n.id}', event)"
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
            const topDone = this.isNodeCompleted(`${bId}_top`);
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
            this.inspectedNode = `${this.activeBranch}_inc1`;
        }
        this.inspectNode(this.inspectedNode);
    },

    buy(nodeIdOrLegacyKey) {
        const legacyMap = { hp: 'bulwark_inc1', dmg: 'fury_inc1', speed: 'tempo_inc1', atkSpeed: 'tempo_inc1', crit: 'fury_inc2b' };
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

        const p = Game.player;
        if (p) {
            const prevMaxHp = p.stats.maxHp;
            if (def.id === 'bulwark_inc1') {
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
        this.activeBranch = 'fury';
        this.inspectedNode = 'fury_inc1';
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
        if (shopData.activeBranch && this.branches[shopData.activeBranch]) {
            this.activeBranch = shopData.activeBranch;
            this.inspectedNode = `${this.activeBranch}_inc1`;
        }
        if (shopData.bonus) Object.assign(this.bonus, shopData.bonus);
        this.totalPurchases = shopData.totalPurchases || 0;
        this.recalculateCosts();
    },

    reset() {
        this.bonus = { hp: 0, dmg: 0, speed: 0, atkSpeed: 0, crit: 0, critDmg: 0 };
        this.levels = { hp: 0, dmg: 0, speed: 0, atkSpeed: 0, crit: 0 };
        this.nodes = {};
        this.activeBranch = 'fury';
        this.inspectedNode = 'fury_inc1';
        this._synergyInspectIdx = 0;
        this.totalPurchases = 0;
        this.recalculateCosts();
        if (this._domBuilt) this.updateUI();
    }
};
