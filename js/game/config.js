const isTouchDevice = (function() {
    const ua = (typeof navigator !== 'undefined' && navigator.userAgent) ? navigator.userAgent : '';
    const isCapacitorNative = !!(typeof window !== 'undefined' && window.Capacitor && typeof window.Capacitor.isNativePlatform === 'function' && window.Capacitor.isNativePlatform());
    if (isCapacitorNative) return true;
    const isMobileUA = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|Mobile/i.test(ua)
        || (typeof navigator !== 'undefined' && navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    if (isMobileUA) return true;
    const hasTouch = ('ontouchstart' in window) || ((typeof navigator !== 'undefined' && navigator.maxTouchPoints) > 0);
    const coarseOnly = !!(typeof window !== 'undefined' && window.matchMedia
        && window.matchMedia('(pointer: coarse)').matches
        && !window.matchMedia('(pointer: fine)').matches);
    return hasTouch && coarseOnly;
})();
let ESSENCE_COLORS = { 'red': 0xFF1838, 'blue': 0x00CCFF, 'green': 0x22FF44 };
const ESSENCE_NAMES = { 'red': 'INFERNO', 'blue': 'TEMPESTA', 'green': 'PANDEMIA' };
const ESSENCE_TYPES = ['red', 'blue', 'green'];
const AppSettings = {
    mode: 1,
    fpsCap: 60,
    colorblind: false,
    screenShake: true,
    damageNumbers: true,
    orientation: isTouchDevice ? 'portrait' : 'landscape',
    get isLow() { return this.mode === 0; },
    get isUltra() { return this.mode >= 2; },
    get isBalanced() { return this.mode === 1; },
    get isMega() { return isTouchDevice && this.mode >= 2; },
    get isUltraPC() { return this.mode >= 2; },
    get isDesktopUltra() { return !isTouchDevice && this.mode >= 2; },
    get useMobileLimits() { return isTouchDevice && this.mode < 2; },
    _storageKey: 'intoTheBox_settings_v1',
    _thermalDprScale: 1.0,
    get maxParticlesPerFrame() { return isTouchDevice ? (this.mode === 0 ? 7 : (this.mode === 1 ? 18 : 34)) : (this.mode === 0 ? 12 : (this.mode === 1 ? 30 : 55)); },
    get maxDebrisPerFrame() { return isTouchDevice ? (this.mode === 0 ? 2 : (this.mode === 1 ? 6 : 12)) : (this.mode === 0 ? 4 : (this.mode === 1 ? 10 : 18)); },
    get maxTextsDrawn() { return isTouchDevice ? (this.mode === 0 ? 7 : (this.mode === 1 ? 14 : 24)) : (this.mode === 0 ? 10 : (this.mode === 1 ? 22 : 35)); },
    get maxWindSources() { return isTouchDevice ? (this.mode === 0 ? 3 : (this.mode === 1 ? 4 : 8)) : (this.mode === 0 ? 3 : (this.mode === 1 ? 5 : 10)); },
    get maxWaveRings() { return this.mode === 0 ? 0 : (this.mode === 1 ? 3 : 6); },
    get grassDensityMult() { return isTouchDevice ? (this.mode === 0 ? 0.18 : (this.mode === 1 ? 0.50 : 1.0)) : (this.mode === 0 ? 0.24 : (this.mode === 1 ? 0.56 : 1.0)); },
    get grassPerfScale() { return this.mode === 0 ? (isTouchDevice ? 1.26 : 1.24) : (this.mode === 1 ? 1.08 : 1.0); },
    get grassCullScale() { return this.mode === 0 ? 0.72 : (this.mode === 1 ? 0.86 : 1.0); },
    get targetFogCount() { return this.mode === 0 ? 0 : (isTouchDevice ? (this.mode === 1 ? 10 : 24) : (this.mode === 1 ? 32 : 95)); },
    get playerLightRadius() { return isTouchDevice ? (this.mode === 0 ? 560 : (this.mode === 1 ? 760 : 1000)) : (this.mode === 0 ? 720 : (this.mode === 1 ? 920 : 1050)); },
    get targetParticlePool() { return isTouchDevice ? (this.isUltra ? 650 : 380) : 2500; },
    get targetDebrisPool() { return isTouchDevice ? (this.isUltra ? 120 : 85) : 250; },
    get targetMaxBlood() { return isTouchDevice ? (this.isUltra ? 80 : 55) : 150; },
    get targetFlashLights() { return (this.isLow || this.useMobileLimits) ? 0 : (isTouchDevice ? 2 : (this.isUltra ? 10 : 2)); },
    get targetAmbientGpuCount() { return isTouchDevice ? 120 : 200; },
    get bloomDivisor() { return this.isUltra ? 2 : 4; },
    get useEnemyBump() { return this.isUltra; },
    get usePrimaryBump() { return !this.isLow && !this.useMobileLimits; },
    getTargetAnisotropy(maxCap) {
        const cap = maxCap || 1;
        if (this.mode === 0) return 1;
        if (this.mode === 1) return Math.min(isTouchDevice ? 2 : 4, cap);
        return isTouchDevice ? Math.min(8, cap) : cap;
    },
    getTargetPixelRatio() {
        const dpr = window.devicePixelRatio || 1;
        if (isTouchDevice) {
            if (this._batteryLow) return Math.min(dpr * 0.55, 0.82);
            // ULTRA smartphone: pixel ratio a 1.25 (limitato al DPR nativo solo su schermi < 1.25)
            if (this.mode >= 2) return Math.min(dpr, 1.25);
            const tScale = this._thermalDprScale || 1.0;
            if (this.mode === 1) return Math.max(0.64, Math.max(0.76, Math.min(dpr * 0.52, 0.90)) * tScale);
            return Math.max(0.48, Math.max(0.56, Math.min(dpr * 0.40, 0.68)) * tScale);
        }
        if (this.mode >= 2) return Math.min(dpr, 1.0);
        if (this.mode === 1) return Math.min(dpr, 0.85);
        return 0.62;
    },
    getTargetUiDpr() {
        const dpr = window.devicePixelRatio || 1;
        if (!isTouchDevice) {
            if (this.mode >= 2) return dpr;
            return this.mode === 1 ? Math.min(dpr, 1.25) : 1.0;
        }
        if (this.mode >= 2) return Math.min(dpr, 1.25);
        return this.mode === 1 ? 0.90 : 0.78;
    },
    detectHardwareTier() {
        if (!isTouchDevice) return 1;
        const mem = navigator.deviceMemory || 4;
        const cores = navigator.hardwareConcurrency || 6;
        const dpr = window.devicePixelRatio || 2;
        if (mem <= 3 || cores <= 4) return 0;
        if (mem >= 8 && cores >= 8 && dpr >= 2.5) return 2;
        return 1;
    },
    save() {
        try {
            localStorage.setItem(this._storageKey, JSON.stringify({
                mode: this.mode, fpsCap: this.fpsCap, colorblind: this.colorblind,
                screenShake: this.screenShake, damageNumbers: this.damageNumbers,
                orientation: isTouchDevice ? this.orientation : 'landscape',
                haptics: (typeof Haptics !== 'undefined' ? Haptics.enabled : true),
                musicMuted: (typeof AudioEngine !== 'undefined' ? !!AudioEngine.musicMuted : false),
                sfxMuted: (typeof AudioEngine !== 'undefined' ? !!AudioEngine.sfxMuted : false)
            }));
        } catch (e) {}
    },

    isForcedLandscapeRotation() {
        return document.body && document.body.classList.contains('force-rotate-landscape');
    },
    isForcedPortraitRotation() {
        return document.body && document.body.classList.contains('force-rotate-portrait');
    },
    getViewportSize() {
        const w = window.innerWidth || 1;
        const h = window.innerHeight || 1;
        if (this.isForcedLandscapeRotation() || this.isForcedPortraitRotation()) {
            return { width: h, height: w };
        }
        return { width: w, height: h };
    },
    toggleOrientation() {
        if (!isTouchDevice) return;
        this.orientation = (this.orientation === 'landscape') ? 'portrait' : 'landscape';
        this.save();
        this.applyOrientation(true);
    },
    applyOrientation(fromUserClick = false) {
        if (!document.body) return;
        if (!isTouchDevice) this.orientation = 'landscape';
        const isLand = !isTouchDevice || (this.orientation === 'landscape');
        document.body.classList.toggle('is-touch', isTouchDevice);
        document.body.classList.toggle('pc-desktop', !isTouchDevice);
        document.body.classList.toggle('mobile-landscape', isTouchDevice && isLand);
        document.body.classList.toggle('mobile-portrait', isTouchDevice && !isLand);

        if (fromUserClick && isTouchDevice && screen.orientation && typeof screen.orientation.lock === 'function') {
            screen.orientation.lock(isLand ? 'landscape' : 'portrait').catch(() => {});
        }

        const rawW = window.innerWidth || 1;
        const rawH = window.innerHeight || 1;
        // Se lo smartphone ha la rotazione bloccata o il browser non ruota la finestra,
        // ruota il viewport via CSS a costo zero così la modalità scelta funziona istantaneamente
        const needForceLand = isTouchDevice && isLand && (rawW < rawH);
        const needForcePort = isTouchDevice && !isLand && (rawW > rawH);
        document.body.classList.toggle('force-rotate-landscape', needForceLand);
        document.body.classList.toggle('force-rotate-portrait', needForcePort);

        const vp = this.getViewportSize();
        const pcScale = !isTouchDevice
            ? Math.max(1.0, Math.min(2.25, Math.min(vp.width / 1600, vp.height / 900)))
            : 1.0;
        this.pcUiScale = pcScale;
        document.documentElement.style.setProperty('--pc-hud-scale', pcScale.toFixed(3));
        document.documentElement.style.setProperty('--app-w', vp.width + 'px');
        document.documentElement.style.setProperty('--app-h', vp.height + 'px');
        document.documentElement.style.setProperty('--raw-vw', rawW + 'px');
        document.documentElement.style.setProperty('--raw-vh', rawH + 'px');

        if (typeof Game !== 'undefined' && Game.renderer) {
            Game.resize();
            if (Game.player && (Game.state === 'PLAYING' || Game.state === 'PAUSED')) {
                Game.snapCamera();
                if (Game.state === 'PAUSED' && Game.scene && Game.camera) {
                    Game.renderer.render(Game.scene, Game.camera);
                }
            }
        }
        if (typeof TitleSystem !== 'undefined' && TitleSystem.initialized) {
            TitleSystem.resize();
        }
        if (typeof DeathSceneSystem !== 'undefined' && DeathSceneSystem.initialized) {
            DeathSceneSystem.resize();
        }
        if (typeof ShopSystem !== 'undefined' && ShopSystem._domBuilt && ShopSystem._renderActiveGraph) {
            ShopSystem._renderActiveGraph();
        }
        if (fromUserClick) {
            setTimeout(() => this.applyOrientation(false), 120);
        }
    },

   get shadowsEnabled() { return this.mode >= 2; },
   get showContactShadows() { return !this.shadowsEnabled || this.isUltraPC; },
    loadAndDetect() {
        let loaded = false;
        const maxAllowedMode = 2;
        try {
            const raw = localStorage.getItem(this._storageKey);
            if (raw) {
                const data = JSON.parse(raw);
                if (typeof data.mode === 'number' && data.mode >= 0) {
                    this.mode = Math.min(maxAllowedMode, data.mode);
                    loaded = true;
                }
                if (data.fpsCap === 30 || data.fpsCap === 60) this.fpsCap = data.fpsCap;
                if (typeof data.screenShake === 'boolean') this.screenShake = data.screenShake;
                if (typeof data.damageNumbers === 'boolean') this.damageNumbers = data.damageNumbers;
                if (typeof data.haptics === 'boolean' && typeof Haptics !== 'undefined') Haptics.enabled = data.haptics;
                if (typeof data.musicMuted === 'boolean' && typeof AudioEngine !== 'undefined') {
                    AudioEngine.musicMuted = data.musicMuted;
                    if (AudioEngine.menuBGM) AudioEngine.menuBGM.muted = data.musicMuted;
                    if (AudioEngine.gameBGM) AudioEngine.gameBGM.muted = data.musicMuted;
                    if (AudioEngine.bossBGM) AudioEngine.bossBGM.muted = data.musicMuted;
                }
                if (typeof data.sfxMuted === 'boolean' && typeof AudioEngine !== 'undefined') {
                    AudioEngine.sfxMuted = data.sfxMuted;
                    if (AudioEngine.countdownSFX) AudioEngine.countdownSFX.muted = data.sfxMuted;
                    if (AudioEngine.victorySFX) AudioEngine.victorySFX.muted = data.sfxMuted;
                }
                if (isTouchDevice && (data.orientation === 'landscape' || data.orientation === 'portrait')) {
                    this.orientation = data.orientation;
                } else if (!isTouchDevice) {
                    this.orientation = 'landscape';
                }
                if (typeof data.colorblind === 'boolean' && data.colorblind !== this.colorblind) {
                    this.colorblind = data.colorblind;
                    if (this.colorblind) {
                        document.body.classList.add('colorblind-mode');
                        ESSENCE_COLORS = { 'red': 0xFF00AA, 'blue': 0x00CCFF, 'green': 0xFFFF00 };
                        this.syncColorblindMaterials();
                    }
                }
            }
        } catch (e) {}
        if (!loaded) {
            this.mode = this.detectHardwareTier();
        }
        if (this.isLow) document.body.classList.add('low-spec');
        else document.body.classList.remove('low-spec');
        this.applyOrientation(false);
        if (!this._orientationListenerBound) {
            this._orientationListenerBound = true;
            this._resizeTimer = null;
            window.addEventListener('resize', () => {
                if (this._resizeTimer) clearTimeout(this._resizeTimer);
                this._resizeTimer = setTimeout(() => {
                    this._resizeTimer = null;
                    this.applyOrientation(false);
                }, 100);
            });
            window.addEventListener('orientationchange', () => setTimeout(() => this.applyOrientation(false), 60));
        }
        // Monitoraggio nativo Batteria Android per prevenire overheating a batteria scarica
        if (isTouchDevice && navigator.getBattery) {
            navigator.getBattery().then(bat => {
                const checkBattery = () => {
                    const isLow = (!bat.charging && bat.level <= 0.20);
                    if (this._batteryLow !== isLow) {
                        this._batteryLow = isLow;
                        if (isLow && this.mode >= 2) {
                            this.mode = 1;
                            if (typeof UIManager !== 'undefined') UIManager.updateOptionsUI();
                        }
                        this.applyGraphics();
                    }
                };
                checkBattery();
                bat.addEventListener('levelchange', checkBattery);
                bat.addEventListener('chargingchange', checkBattery);
            }).catch(() => {});
        }
    },

    init() {
        if (this.isLow) document.body.classList.add('low-spec');
    },

    toggleGraphics() {
        this.mode = (this.mode + 1) % 3;
        this._thermalDprScale = 1.0;
        this.save();
        this.applyGraphics();
    },

    applyGraphics() {
        const vignette = document.getElementById('vignette');
        if (vignette) {
            if (typeof Game !== 'undefined' && Game.isCorrupted && Game.corruptedType === 'darkness') {
                vignette.style.opacity = '1';
            } else {
                vignette.style.opacity = this.mode === 0 ? '0' : '1';
            }
        }

        if (typeof Game !== 'undefined' && Game.mistSystem) {
            Game.mistSystem.visible = !this.isLow;
            if (Game.mistMat1 && !Game.bossLightClear) {
                Game.mistMat1.opacity = (typeof Game.getMistOpacity === 'function')
                    ? Game.getMistOpacity(Game.currentThemeIndex)
                    : 0.30;
            }
        }
        if (typeof Game !== 'undefined' && Game.snowSystem) {
            if (typeof Game.syncWeatherSystem === 'function') {
                Game.syncWeatherSystem(Game.currentThemeIndex || 0);
            } else {
                Game.snowSystem.visible = (Game.currentThemeIndex === 2) || !this.isLow;
            }
        }

        if (this.isLow) document.body.classList.add('low-spec');
        else document.body.classList.remove('low-spec');

        const wantCharTex = (typeof PcUltraGraphics !== 'undefined') ? PcUltraGraphics.getCharTex() : CHAR_GRUNGE_TEX;
        const wantDarkArmorTex = (typeof Preloader !== 'undefined' && Preloader.textures && Preloader.textures.mon_dark_armor)
            ? Preloader.textures.mon_dark_armor
            : wantCharTex;
        const wantDesktopBump = this.usePrimaryBump ? wantCharTex : null;
        const wantDarkArmorBump = this.useEnemyBump ? wantDarkArmorTex : null;
        if (typeof SharedMat !== 'undefined') {
            if (SharedMat.blobShadow) {
                SharedMat.blobShadow.opacity = this.isUltraPC ? 0.34 : 0.75;
            }
            if (SharedMat.enemyDark && (SharedMat.enemyDark.bumpMap !== wantDarkArmorBump || SharedMat.enemyDark.map !== wantDarkArmorTex)) {
                SharedMat.enemyDark.map = wantDarkArmorTex;
                SharedMat.enemyDark.bumpMap = wantDarkArmorBump;
                SharedMat.enemyDark.needsUpdate = true;
            }
            const obTex = (typeof getPropTexture === 'function')
                ? getPropTexture('obelisk')
                : ((typeof ModelTextureFactory !== 'undefined') ? ModelTextureFactory.getUtility('obelisk') : wantCharTex);
            const obTrueCol = !!(obTex && obTex._isCustomAtlas);
            const wantObBump = (this.useEnemyBump && !obTrueCol) ? obTex : null;
            if (SharedMat.deadObelisk && (SharedMat.deadObelisk.bumpMap !== wantObBump || SharedMat.deadObelisk.map !== obTex || SharedMat.deadObelisk.vertexColors !== !obTrueCol)) {
                SharedMat.deadObelisk.color.setHex(obTrueCol ? 0x4a4e5c : 0x1c1e26);
                SharedMat.deadObelisk.map = obTex;
                SharedMat.deadObelisk.bumpMap = wantObBump;
                SharedMat.deadObelisk.vertexColors = !obTrueCol;
                SharedMat.deadObelisk.needsUpdate = true;
            }
        }

        if (typeof InteractiveGrassSystem !== 'undefined' && InteractiveGrassSystem.uniforms) {
            if (InteractiveGrassSystem.uniforms.uPerfScale) InteractiveGrassSystem.uniforms.uPerfScale.value = this.grassPerfScale;
            if (InteractiveGrassSystem.uniforms.uCullScale) InteractiveGrassSystem.uniforms.uCullScale.value = this.grassCullScale;
        }

        if (typeof Game !== 'undefined' && Game.renderer) {
            const pr = this.getTargetPixelRatio();
            Game.renderer.setPixelRatio(pr);
            if (!this.isLow && !this.useMobileLimits) {
                if (Game.ensureMegaPools) Game.ensureMegaPools();
            } else if (Game.disposeComposer) {
                Game.disposeComposer();
            }
            if (Game.syncFlashLights) Game.syncFlashLights();
            Game.resize();

            const targetAniso = this.getTargetAnisotropy(Game.renderer.capabilities.getMaxAnisotropy());
            const setAniso = (t) => { if (t && t.anisotropy !== targetAniso) { t.anisotropy = targetAniso; t.needsUpdate = true; } };
            if (typeof Preloader !== 'undefined' && Preloader.textures) {
                for (const k of ['dirt', 'grass', 'rock', 'wall']) {
                    for (const v of ['', '_lava', '_ice']) setAniso(Preloader.textures[k + v]);
                }
                for (const k of ['coin', 'crate', 'urn', 'treeBark', 'arcaneBox', 'runeCircle', 'mon_dark_armor', 'mon_flesh', 'mon_bone', 'mon_slime', 'mon_magma', 'mon_rune_metal', 'mon_cloth', 'mon_chitin', 'skin_dark_mage', 'skin_astral_arcanist', 'skin_emerald_warden', 'skin_crimson_inquisitor', 'skin_void_walker', 'skin_solar_archon', 'skin_cyber_phantom']) {
                    setAniso(Preloader.textures[k]);
                }
            }
            if (typeof ModelTextureFactory !== 'undefined') {
                ['_skinCache', '_enemyCache', '_utilCache'].forEach(ck => {
                    const cacheObj = ModelTextureFactory[ck];
                    if (cacheObj) Object.values(cacheObj).forEach(setAniso);
                });
            }

            let showFakeShadows = this.showContactShadows;
            if (Game.player && Game.player.shadowMesh) Game.player.shadowMesh.visible = showFakeShadows && !Game.player.dead;
            for (let i = 0; i < Game.enemies.length; i++) {
                if (Game.enemies[i].shadowMesh) Game.enemies[i].shadowMesh.visible = showFakeShadows && !Game.enemies[i].dead && Game.enemies[i].type !== 'trapper';
            }
            if (Game.map && Game.map.mapGroup) {
                Game.map.mapGroup.children.forEach(c => {
                    if (c.material === SharedMat.blobShadow) c.visible = showFakeShadows;
                });
                // Scala in tempo reale Erba 3D, Detriti statici, Raggi Divini e Nebbia Bassa senza ricaricare il piano
                if (Game.map.grassMesh && Game.map.totalGrassSpawned !== undefined) {
                    Game.map.grassMesh.count = Math.floor(Game.map.totalGrassSpawned * this.grassDensityMult);
                }
                if (Game.map.treeCanopyMesh) {
                    Game.map.treeCanopyMesh.castShadow = this.isUltra;
                }
                if (Game.map.debrisStaticMesh) {
                    Game.map.debrisStaticMesh.castShadow = !isTouchDevice && this.isUltraPC;
                    if (Game.map.totalDebrisStaticSpawned !== undefined) {
                        const debMult = this.isLow ? 0.20 : (this.isUltra ? 1.0 : 0.58);
                        Game.map.debrisStaticMesh.count = Math.floor(Game.map.totalDebrisStaticSpawned * debMult);
                    }
                }
                if (Game.map.biomeDecorMesh && Game.map.totalBiomeDecorSpawned !== undefined) {
                    const decMult = this.isLow ? 0.24 : (this.isUltra ? 1.0 : 0.60);
                    const decCount = Math.floor(Game.map.totalBiomeDecorSpawned * decMult);
                    Game.map.biomeDecorMesh.count = decCount;
                    if (Game.map.biomeDecorShadowMesh) {
                        Game.map.biomeDecorShadowMesh.count = decCount;
                        Game.map.biomeDecorShadowMesh.visible = showFakeShadows;
                    }
                }
                const envMult = this.isLow ? 0.18 : (this.isUltra ? 1.0 : 0.55);
                if (Game.map.biomeDecalMesh && Game.map.totalBiomeDecalSpawned !== undefined) {
                    Game.map.biomeDecalMesh.count = Math.floor(Game.map.totalBiomeDecalSpawned * envMult);
                }
                if (Game.map.biomeFoliageMesh && Game.map.totalBiomeFoliageSpawned !== undefined) {
                    Game.map.biomeFoliageMesh.count = Math.floor(Game.map.totalBiomeFoliageSpawned * envMult);
                }
                if (Game.map.meshPitRimStones && Game.map.totalPitRimStonesSpawned !== undefined) {
                    const rimMult = this.isLow ? 0.45 : (this.isUltra ? 1.0 : 0.75);
                    Game.map.meshPitRimStones.count = Math.floor(Game.map.totalPitRimStonesSpawned * rimMult);
                }
                if (Game.map.meshPitAccents) {
                    Game.map.meshPitAccents.visible = !this.isLow;
                }
                if (Game.map.meshPitBanks && Game.map.meshPitBanks.material) {
                    const bankMat = Game.map.meshPitBanks.material;
                    const wantBankBump = this.usePrimaryBump
                        ? ((typeof PcUltraGraphics !== 'undefined' && PcUltraGraphics.getHeightBumpMap && bankMat.map) ? (PcUltraGraphics.getHeightBumpMap(bankMat.map) || bankMat.map) : bankMat.map)
                        : null;
                    if (bankMat.bumpMap !== wantBankBump) {
                        bankMat.bumpMap = wantBankBump;
                        bankMat.needsUpdate = true;
                    }
                }
                if (Game.map.raysMesh) {
                    Game.map.raysMesh.visible = !this.isLow;
                }
                if (Game.map.fogMesh && Game.map.maxFogAllocated !== undefined) {
                    const tFog = Math.min(this.targetFogCount, Game.map.maxFogAllocated);
                    Game.map.fogMesh.count = tFog;
                    Game.map.fogMesh.visible = tFog > 0;
                }
            }
            if (Game.player) {
                if (Game.player.light) Game.player.light.distance = this.playerLightRadius;
                if (Game.player.modelParts && Game.player.modelParts.body && Game.player.modelParts.body.material) {
                    const bodyMat = Game.player.modelParts.body.material;
                    const wantBump = this.usePrimaryBump ? wantCharTex : null;
                    if (bodyMat.bumpMap !== wantBump) {
                        bodyMat.bumpMap = wantBump;
                        bodyMat.needsUpdate = true;
                    }
                }
                if (Game.player.modelParts && Game.player.modelParts.scarf && Game.player.modelParts.scarf.material) {
                    const scarfMat = Game.player.modelParts.scarf.material;
                    const wantScarfBump = this.usePrimaryBump ? (scarfMat.map || wantCharTex) : null;
                    if (scarfMat.bumpMap !== wantScarfBump) {
                        scarfMat.bumpMap = wantScarfBump;
                        scarfMat.needsUpdate = true;
                    }
                }
                if (typeof applySkinMaterials === 'function' && Game.player.modelParts && typeof SkinSystem !== 'undefined') {
                    applySkinMaterials(Game.player.modelParts, SkinSystem.getCurrentSkin());
                }
            }
            if (Game.flashLights) {
                const activeFlashCap = this.targetFlashLights;
                for (let i = 0; i < Game.flashLights.length; i++) {
                    if (this.isLow || this.useMobileLimits || i >= activeFlashCap) {
                        Game.flashLights[i].life = 0;
                        Game.flashLights[i].light.intensity = 0;
                    }
                }
            }
        }

        if (typeof Game !== 'undefined' && Game.applyBloomSpec) {
            Game.applyBloomSpec(Game.currentThemeIndex);
        }
        if (typeof PcUltraGraphics !== 'undefined') {
            PcUltraGraphics.syncState();
        }
        if (typeof TitleSystem !== 'undefined' && TitleSystem.initialized && TitleSystem.syncQuality) {
            TitleSystem.syncQuality();
        }
    },
    syncColorblindMaterials() {
        if (typeof SharedMat === 'undefined') return;
        if (SharedMat.spriteRed) SharedMat.spriteRed.color.setHex(ESSENCE_COLORS.red);
        if (SharedMat.spriteBlue) SharedMat.spriteBlue.color.setHex(ESSENCE_COLORS.blue);
        if (SharedMat.spriteGreen) SharedMat.spriteGreen.color.setHex(ESSENCE_COLORS.green);

        if (SharedMat.explosiveArrow) SharedMat.explosiveArrow.color.setHex(ESSENCE_COLORS.red);
        if (SharedMat.chainLightning) SharedMat.chainLightning.color.setHex(ESSENCE_COLORS.blue);
        if (SharedMat.homingArrow) {
            if (SharedMat.homingArrow.emissive) SharedMat.homingArrow.emissive.setHex(ESSENCE_COLORS.green);
            else SharedMat.homingArrow.color.setHex(ESSENCE_COLORS.green);
        }

        for (let i = 0; i < ESSENCE_TYPES.length; i++) {
            const t = ESSENCE_TYPES[i];
            const c = ESSENCE_COLORS[t];
            if (SharedMat['essenceCore_' + t]) SharedMat['essenceCore_' + t].color.setHex(c);
            if (SharedMat['essenceHalo_' + t]) SharedMat['essenceHalo_' + t].color.setHex(c);
            if (SharedMat['essenceGlow_' + t]) SharedMat['essenceGlow_' + t].color.setHex(c);
        }
    },
    toggleColorblind() {
        this.colorblind = !this.colorblind;
        this.save();
        if(this.colorblind) {
            document.body.classList.add('colorblind-mode');
            ESSENCE_COLORS = { 'red': 0xFF00AA, 'blue': 0x00CCFF, 'green': 0xFFFF00 };
        } else {
            document.body.classList.remove('colorblind-mode');
            ESSENCE_COLORS = { 'red': 0xFF1838, 'blue': 0x00CCFF, 'green': 0x22FF44 };
        }
        this.syncColorblindMaterials();
        if(typeof Game !== 'undefined' && Game.player) Game.player.updateAppearance();
    },
   toggleScreenShake() { this.screenShake = !this.screenShake; this.save(); },
    toggleDamageNumbers() { this.damageNumbers = !this.damageNumbers; this.save(); },
    toggleFPS() {
        this.fpsCap = this.fpsCap === 60 ? 30 : 60;
        this.save();
        if (typeof Game !== 'undefined') Game.frameInterval = 1000 / this.fpsCap;
    }
};

// Essendo modificate dinamicamente, queste variabili non possono essere costanti.

const Haptics = {
    enabled: true,
    _seqTimers: [],
    _lastObeliskMs: 0,
    _lastAtkMs: 0,
    _priorityUntil: 0,
    _clearSeq() {
        while (this._seqTimers.length > 0) {
            clearTimeout(this._seqTimers.pop());
        }
    },
    _playDualRumble(durationMs, strongMag = 0.5, weakMag = 0.5) {
        if (!this.enabled || isTouchDevice) return;
        if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') return;
        let pads;
        try { pads = navigator.getGamepads(); } catch (e) { return; }
        if (!pads) return;
        const dur = Math.max(10, Math.min(2000, Math.round(durationMs || 40)));
        const strong = Math.max(0, Math.min(1, strongMag || 0));
        const weak = Math.max(0, Math.min(1, weakMag || 0));
        for (let i = 0; i < pads.length; i++) {
            const gp = pads[i];
            if (!gp || !gp.connected) continue;
            try {
                if (gp.vibrationActuator && typeof gp.vibrationActuator.playEffect === 'function') {
                    gp.vibrationActuator.playEffect('dual-rumble', {
                        startDelay: 0,
                        duration: dur,
                        weakMagnitude: weak,
                        strongMagnitude: strong
                    }).catch(() => {});
                } else if (gp.hapticActuators && gp.hapticActuators.length > 0 && typeof gp.hapticActuators[0].pulse === 'function') {
                    gp.hapticActuators[0].pulse(Math.min(1, strong * 0.65 + weak * 0.35), dur).catch(() => {});
                }
            } catch (e) {}
        }
    },
    rumble(durationMs, strongMag = 0.5, weakMag = 0.5, isPriority = false) {
        if (!this.enabled) return;
        if (isTouchDevice) {
            if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
                try { navigator.vibrate(Math.max(10, Math.round(durationMs || 20))); } catch (e) {}
            }
            return;
        }
        const now = performance.now();
        if (!isPriority && now < this._priorityUntil) return;
        if (isPriority) {
            this._clearSeq();
            this._priorityUntil = now + (durationMs || 40);
        }
        this._playDualRumble(durationMs, strongMag, weakMag);
    },
    pulseSequence(steps, isPriority = true) {
        if (!this.enabled || !Array.isArray(steps) || steps.length === 0) return;
        if (isTouchDevice) {
            if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
                const pat = [];
                for (let i = 0; i < steps.length; i++) {
                    pat.push(Math.max(10, Math.round(steps[i].d || 30)));
                    if (i < steps.length - 1) pat.push(Math.max(10, Math.round(steps[i].gap || 25)));
                }
                try { navigator.vibrate(pat); } catch (e) {}
            }
            return;
        }
        const now = performance.now();
        if (!isPriority && now < this._priorityUntil) return;
        this._clearSeq();
        let totalDur = 0;
        for (let i = 0; i < steps.length; i++) {
            totalDur += (steps[i].d || 40) + (i < steps.length - 1 ? (steps[i].gap || 20) : 0);
        }
        if (isPriority) this._priorityUntil = now + totalDur;
        let offset = 0;
        for (let i = 0; i < steps.length; i++) {
            const st = steps[i];
            if (offset === 0) {
                this._playDualRumble(st.d, st.s, st.w);
            } else {
                const tid = setTimeout(() => this._playDualRumble(st.d, st.s, st.w), offset);
                this._seqTimers.push(tid);
            }
            offset += (st.d || 40) + (st.gap || 20);
        }
    },
    vibrate(pattern) {
        if (!this.enabled) return;
        if (isTouchDevice) {
            if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
                try { navigator.vibrate(pattern); } catch (e) {}
            }
            return;
        }
        if (typeof pattern === 'number') {
            this.rumble(pattern, 0.35, 0.55, false);
        } else if (Array.isArray(pattern) && pattern.length > 0) {
            const steps = [];
            for (let i = 0; i < pattern.length; i += 2) {
                const d = Number(pattern[i]) || 30;
                const gap = Number(pattern[i + 1]) || 20;
                const power = d >= 65 ? 0.85 : (d >= 40 ? 0.60 : 0.40);
                steps.push({ d, s: power, w: Math.min(1, power + 0.15), gap });
            }
            this.pulseSequence(steps, false);
        }
    },
    onMenuMove() { this.rumble(16, 0.0, 0.16, false); },
    onMenuConfirm() { this.rumble(32, 0.15, 0.35, false); },
    onMenuBack() { this.rumble(25, 0.12, 0.24, false); },
    onDash(perfectDodge) {
        if (perfectDodge) {
            this.pulseSequence([{ d: 45, s: 0.45, w: 0.85, gap: 20 }, { d: 80, s: 0.65, w: 1.0 }], false);
        } else {
            this.rumble(45, 0.22, 0.50, false);
        }
    },
    onShieldUp(isSeismic) {
        this.rumble(isSeismic ? 135 : 70, isSeismic ? 0.75 : 0.35, 0.72, false);
    },
    onShieldBlock() { this.rumble(55, 0.40, 0.70, false); },
    onOverdrive() {
        this.pulseSequence([
            { d: 65, s: 0.45, w: 0.75, gap: 25 },
            { d: 85, s: 0.80, w: 0.95, gap: 25 },
            { d: 230, s: 1.0, w: 1.0 }
        ], true);
    },
    onElementalCombo() {
        this.pulseSequence([
            { d: 75, s: 0.65, w: 0.85, gap: 20 },
            { d: 155, s: 0.85, w: 0.95 }
        ], true);
    },
    onUltimate() {
        this.pulseSequence([
            { d: 85, s: 0.85, w: 1.0, gap: 30 },
            { d: 110, s: 0.95, w: 1.0, gap: 30 },
            { d: 320, s: 1.0, w: 1.0 }
        ], true);
    },
    onObeliskDrain(aura) {
        const now = performance.now();
        if (now - this._lastObeliskMs < 105 || now < this._priorityUntil) return;
        this._lastObeliskMs = now;
        const origR = (aura && aura.originalRadiusSq) ? Math.sqrt(aura.originalRadiusSq) : 180;
        const curR = (aura && aura.radius !== undefined) ? aura.radius : origR;
        const prog = origR > 45 ? Math.max(0, Math.min(1, (origR - curR) / (origR - 45))) : 0.5;
        this.rumble(105, 0.14 + prog * 0.34, 0.26 + prog * 0.46, false);
    },
    onObeliskComplete() {
        this.pulseSequence([
            { d: 135, s: 1.0, w: 1.0, gap: 35 },
            { d: 250, s: 0.90, w: 0.75 }
        ], true);
    },
    onPlayerHit(isFatal) {
        if (isFatal) {
            this.pulseSequence([
                { d: 180, s: 1.0, w: 1.0, gap: 40 },
                { d: 140, s: 0.90, w: 0.90, gap: 40 },
                { d: 360, s: 1.0, w: 0.75 }
            ], true);
        } else {
            this.pulseSequence([
                { d: 120, s: 0.95, w: 1.0, gap: 30 },
                { d: 95, s: 0.70, w: 0.85 }
            ], true);
        }
    },
    onAttack(kind) {
        if (!this.enabled) return;
        const now = performance.now();
        if (now < this._priorityUntil) return;
        if (kind === 'crit') {
            if (now - this._lastAtkMs < 55) return;
            this._lastAtkMs = now;
            this.rumble(35, 0.25, 0.45, false);
        } else if (kind === 'laser') {
            this._lastAtkMs = now;
            this.rumble(75, 0.50, 0.75, false);
        } else if (kind === 'flamethrower') {
            if (now - this._lastAtkMs < 85) return;
            this._lastAtkMs = now;
            this.rumble(55, 0.18, 0.35, false);
        } else if (kind === 'nova') {
            this._lastAtkMs = now;
            this.rumble(160, 0.80, 0.90, false);
        }
    },
    toggle() {
        this.enabled = !this.enabled;
        if (typeof AppSettings !== 'undefined' && AppSettings.save) AppSettings.save();
        if (this.enabled) this.rumble(55, 0.40, 0.70, false);
        else this._clearSeq();
        AudioEngine.playClick();
    }
};

const MathUtils = {
    distanceSq: (p1, p2) => (p2.x - p1.x)**2 + (p2.y - p1.y)**2, distance: (p1, p2) => Math.sqrt((p2.x - p1.x)**2 + (p2.y - p1.y)**2),
    angle: (p1, p2) => Math.atan2(p2.y - p1.y, p2.x - p1.x), randomRange: (min, max) => Math.random() * (max - min) + min,
    randomInt: (min, max) => Math.floor(Math.random() * (max - min + 1)) + min, lerp: (start, end, amt) => (1 - amt) * start + amt * end,
    clamp: (val, min, max) => Math.max(min, Math.min(max, val)),
    wrapAngle: (a) => {
        if (!Number.isFinite(a)) return 0;
        return Math.atan2(Math.sin(a), Math.cos(a));
    },
    formatDmg: (val) => {
        const v = Math.floor(Math.max(0, Number(val) || 0));
        if (v >= 1000000) return (v / 1000000).toFixed(2).replace(/\.?0+$/, '') + 'M';
        if (v >= 100000) return Math.round(v / 1000) + 'k';
        if (v >= 1000) return (v / 1000).toFixed(1).replace(/\.0$/, '') + 'k';
        return String(v);
    }
};

const TILE_SIZE = 64; const CHUNK_SIZE = 30; const FIXED_TIME_STEP = 1 / 60; const MAX_TIME_STEP = 0.1;

  const MAP_THEMES = [

    {
        dirt: 0x828c78, grass: 0x8eb07c, rock: 0x80907a, wall: 0x5c6b56,
        grassShader: 0x0f270b, grassEmissive: 0x010401, grassRoot: 0x0b1e07,
        canopyShader: 0x112a0c, canopyEmissive: 0x020501, tree: 0x5c4938,
        debris: 0x8c9a86, groundMist: 0x4a6e54,
        ambient: 0x24301c, dirLight: 0xe8f8c8, fog: 0x091208
    },
    // TEMA 2: FUCINA INFERNALE (Basalto vulcanico e cenere scura + luce ambra calda che stacca lava, abilità e telegraph senza dominante rossa)
    {
        dirt: 0x7e6a60, grass: 0x8e6e5c, rock: 0x74645e, wall: 0x4f433f,
        grassShader: 0x382118, grassEmissive: 0x060201, grassRoot: 0x21120c,
        canopyShader: 0x331f16, canopyEmissive: 0x050201, tree: 0x4a3830,
        debris: 0x88726a, groundMist: 0x7d4c3a,
        ambient: 0x2e201c, dirLight: 0xffcda0, fog: 0x120b0a
    },

    // TEMA 3: PICCHI GLACIALI (Azzurro glaciale vibrante ma riposante, neve sfumata azzurrina non abbagliante, granito e abeti brinati)
    {
        dirt: 0x587a9c, grass: 0x5684aa, rock: 0x466788, wall: 0x3a5978,
        grassShader: 0x1d4a68, grassEmissive: 0x020911, grassRoot: 0x122d44,
        canopyShader: 0x1a445e, canopyEmissive: 0x020810, tree: 0x3b4958,
        debris: 0x6a95ba, groundMist: 0x9ad2f4, mistEdge: 0x16324f,
        ambient: 0x192f4a, dirLight: 0xb8dcf5, fog: 0x0d1b2e
    }
];

const DEATH_QUOTES = [
    "L'oscurità reclama un'altra anima.", "Non sei il primo a cadere, e non sarai l'ultimo.", "La scatola si chiude su di te.", "Cenere alla cenere.",
    "I demoni banchettano con i tuoi resti.", "Un flebile respiro, poi il buio assoluto.", "Hai combattuto valorosamente, ma la scatola vince sempre.",
    "Le ombre sorridono nella tua assenza.", "Nessuno ricorderà il tuo nome qua giù.", "La tua essenza svanisce nell'oscurità."
];

const DEATH_TIPS = {
    pursuer: "L'Inseguitore è immortale: scatta e resisti senza sprecare colpi su di lui.",
    boss: {
        red: "Boss di Fuoco: schiva le esplosioni ad area e contrattacca tra una raffica e l'altra.",
        blue: "Boss del Gelo: muoviti in arco continuo per eludere i dardi teleguidati.",
        green: "Boss Tossico: evita le pozze acide al centro e guida i colpi lungo i bordi."
    },
    enemies: {
        orc: "Lento ma brutale: attacca a distanza o scatta di lato prima della clavata.",
        goblin: "Sciama in gruppo e colpisce rapido: eliminalo subito prima che ti circondi.",
        skeleton_archer: "Salta indietro sulla punta se ti avvicini: chiudi lo spazio con lo scatto.",
        slime: "Alla morte si divide in mini-slime: tieni margine per non farti accerchiare.",
        slime_mini: "Piccolo ma veloce in gruppo: indietreggia sparando per sfoltire lo sciame.",
        leaper: "Carica un balzo diretto: spostati lateralmente appena sta per saltare.",
        crystal: "Se ti avvicini troppo roteerà fino a esplodere: colpiscilo da lontano o allontanati.",
        crystal_trap: "L'anello corrotto esplode in sequenza: scatta fuori dal raggio o resta al riparo.",
        pyromancer: "Lancia fiamme persistenti: cambia corsia appena vedi partire il lancio.",
        fire_demon: "Spara sfere infuocate ad area: ruota attorno a lui per schivare l'impatto.",
        mage: "Colpisce dalla distanza: spezza la linea di tiro e premi durante le pause.",
        trapper: "Dissemina trappole sul terreno: osserva il pavimento mentre ti muovi.",
        golem: "Lo scudo laser frontale respinge i colpi: attaccalo ai fianchi o alle spalle.",
        ring_walker: "Emette onde ravvicinate: mantieni la media distanza mentre lo abbatti.",
        roller: "Carica in linea retta ad alta velocità: schiva di lato e colpisci a fine corsa.",
        dark_prophet: "Lancia maledizioni e sfere oscure: eliminarlo presto alleggerisce l'arena.",
        hazard: "Fiamme e acido restano a terra: non arretrare sulle tue stesse vie di fuga.",
        pit: "Controlla sempre i bordi delle fosse: uno scatto sbagliato può essere fatale."
    },
    general: [
        "Lo scatto ti rende invulnerabile per un istante: usalo per attraversare proiettili.",
        "Bilancia Velocità e Vita nel negozio: sopravvivere agli errori vale più del danno puro.",
        "Muoviti in cerchio attorno all'arena per raggruppare i nemici senza farti chiudere.",
        "Le reliquie creano sinergie potenti: leggi bene gli effetti prima di scegliere.",
        "Raccogli cure e scudi solo quando servono invece di sprecarli a vita piena.",
        "Contro molti nemici a distanza, cambia direzione spesso invece di correre dritto."
    ]
};

function getDeathTip(killerInfo) {
    if (killerInfo) {
        if (killerInfo.isPursuer) {
            return { label: 'CONSIGLIO • INSEGUITORE', text: DEATH_TIPS.pursuer };
        }
        if (killerInfo.type === 'boss') {
            const elem = killerInfo.bossElement || 'red';
            return {
                label: 'CONSIGLIO • BOSS',
                text: DEATH_TIPS.boss[elem] || DEATH_TIPS.boss.red
            };
        }
        if (killerInfo.type && DEATH_TIPS.enemies[killerInfo.type]) {
            const tag = killerInfo.name ? String(killerInfo.name).replace(/\s*\([^)]*\)/g, '').toUpperCase() : 'NEMICO';
            return {
                label: 'CONSIGLIO • ' + tag,
                text: DEATH_TIPS.enemies[killerInfo.type]
            };
        }
    }
    const g = DEATH_TIPS.general;
    return {
        label: 'CONSIGLIO DI GIOCO',
        text: g[Math.floor(Math.random() * g.length)]
    };
}

const ScoreManager = {
    scores: [],
    init() { let saved = localStorage.getItem('intoTheBoxScores'); if (saved) { try { this.scores = JSON.parse(saved); } catch(e) { this.scores = []; } } },
    save(name, floor, kills, time, diff) {
        let finalName = name.trim().toUpperCase() || 'IGNOTO';
        let currentSkinId = (typeof SkinSystem !== 'undefined' && SkinSystem.selectedId) ? SkinSystem.selectedId : 'dark_mage';
        let currentPathId = (typeof PathSystem !== 'undefined' && PathSystem.selectedId) ? PathSystem.selectedId : null;
        this.scores.push({ name: finalName, floor: floor, kills: kills, time: time, diff: diff || 0.6, skinId: currentSkinId, pathId: currentPathId, date: Date.now() });
        this.scores.sort((a, b) => { if (b.floor !== a.floor) return b.floor - a.floor; if (b.kills !== a.kills) return b.kills - a.kills; return a.time - b.time; });
        this.scores = this.scores.slice(0, 5);
        try { localStorage.setItem('intoTheBoxScores', JSON.stringify(this.scores)); } catch (e) {}
    },
    formatTime(seconds) { let m = Math.floor(seconds / 60); let s = Math.floor(seconds % 60); return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`; }
};
