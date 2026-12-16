const ENEMY_STEER_FAN_ANGLES = [0.5, 0.95, 1.4, 1.85, 2.35];

class Enemy extends Entity {
    constructor() {
        super(0, 0, 14, 100);
        this.active = false;
        this.mesh = new THREE.Group();
        this.mesh.matrixAutoUpdate = false;
        this.mesh.visible = false;
        Game.scene.add(this.mesh);
       this.currentType = null;
        this.mat = null;
    }

  spawn(x, y, type, level, disableElite = false, modelOpts = null) {
        this.id = Math.random().toString(36).substr(2, 9);
        this._activeDmgText = null;
        this.distToTargetSq = undefined;
        this.isTargetingPlayer = false;
        this.moveX = 0;
        this.moveY = 0;
        this.angle = 0;
        this.active = true;
        this.dead = false;
        this.isBossNode = false;
        this.bossNodeKind = null;
        this.bossRef = null;
        this.isBossMinion = false;
        this.bossMinionElement = null;
        this._bossCleanupKill = false;
        this.thinkOffset = Math.floor(Math.random() * 5);
        this.animPhase = Math.random() * Math.PI * 2;
        this.animSpeed = MathUtils.randomRange(0.82, 1.32);
        this.x = x;
        this.y = y;
        this._gridSyncX = x;
        this._gridSyncY = y;
        this.type = type;
        this.level = level;
        this.attackCooldown = 0;
        this.telegraphTimer = 0;
      this.flashTimer = 0;
        this.hitSquashTimer = 0;
        this.isPursuer = (type === 'pursuer');
        this.isGolden = false;

        this.state = 'walk';
        this.leapTimer = 0;
        this.demonChargeScale = 1.0;
        this.beamHitCooldown = null;
        this.immuneTimer = 0;
        this._lastExecFx = 0;
        this.attackSwingTimer = 0;
        this.flameHitTimer = 0;
        this.auraHealTimer = 0;
        this.snakeTrailTimer = 0;
        this._wasSlowed = false;
        this._wasPermafrost = false;
        this._smoothMoveX = undefined;
        this._smoothMoveY = undefined;
        this.mesh.position.y = 0;
        this.mesh.rotation.set(0, 0, 0);
        this.frozenTimer = 0;
        this._stunFxHex = null;
        this.fireDebuffTimer = 0;
        this.prismaticMarkTimer = 0;
        this.sovereignBurnTimer = 0;
        this.totemVulnTimer = 0;
        this.solarBurnTimer = 0;
        this.solarBurnTick = 0;
        this.solarBurnDps = 0;
        this.obeliskBurnTimer = 0;
        this.obeliskBurnDps = 0;
        this.burnInstances = [];
        this.slowedTimer = 0;
        this.slowMult = undefined;
        this.slowType = null;
        this.permafrostTimer = 0;
        this._lastBlockTextTime = -999;
        this._lastAstralMsgTime = -999;
        this.siblingSlime = null;
        this._siblingSlimeId = null;
        this._slimeScanCd = 0;
        this.consecutiveHitsFromPlayer = 0;
        this.infected = false;
        this.isBerserk = false;
        this._lastAuraType = null;
        this.ringRecoverTimer = 0;
        this.coreExposedTimer = 0;
        this.blinkCooldown = MathUtils.randomRange(2.8, 4.5);
        this.blinkAnimTimer = 0;
        this.blinkTeleported = false;
        this._detonateCoreOnDeath = false;
        this.clubRecoveryTimer = 0;
      this.flameStreamTimer = 0;
        this.flameHitTick = 0;
        this.flamePoolTick = 0;
        this.goblinTimer = 0;
        this.goblinStunTimer = 0;
        this.goblinHitPlayer = false;
      this.rollerTimer = 0;
        this.rollerStunTimer = 0;
        this.rollerHitPlayer = false;
        this.rollAngle = 0;
        this.rollSpeed = 0;
        this.evadeCooldown = 0;
        this.evadeTimer = 0;
        this.archerReleaseTimer = 0;
        this.archerLandTimer = 0;
        this.crystalTriggered = false;
        this.crystalFuseTimer = 0;
        this.slimeAge = 0;
        this.siblingSlime = null;
        this._absorbedByFusion = false;
        this.lockedAttackAngle = undefined;
        if (this._archerLaser) {
            this._archerLaser.active = false;
            this._archerLaser.mesh.visible = false;
            this._archerLaser = null;
        }
        this.hideAuras();

        let hpMod = 1, dmgMod = 1, spdMod = 1, color = 0x666666, size = 12;
        this.isFlying = false;

        if (type === 'goblin') { color = 0xffcc00; size = 11; spdMod = 1.48; hpMod = 0.72; dmgMod = 1.05; this.aggroRange = 550; this.attackRange = 170; this.isFlying = true; }
        else if (type === 'orc') { color = 0x5c4033; size = 18; spdMod = 0.86; hpMod = 1.70; dmgMod = 1.55; this.aggroRange = 460; this.attackRange = 62; }
        else if (type === 'skeleton_archer') { color = 0x888888; size = 14; spdMod = 1.05; hpMod = 0.68; dmgMod = 1.15; this.aggroRange = 700; this.attackRange = 420; }
        else if (type === 'slime') { color = 0xaa00ff; size = 15; spdMod = 0.90; hpMod = 1.05; dmgMod = 0.95; this.aggroRange = 500; this.attackRange = 40; }
        else if (type === 'slime_mini') { color = 0xcc33ff; size = 8; spdMod = 1.36; hpMod = 0.36; dmgMod = 0.55; this.aggroRange = 600; this.attackRange = 30; }
        else if (type === 'leaper') { color = 0xaa00ff; size = 12; spdMod = 0.82; hpMod = 1.12; dmgMod = 1.45; this.aggroRange = 600; this.attackRange = 250; this.leapCooldown = 0; }
        else if (type === 'crystal') { color = 0xff00ff; size = 12; this.aggroRange = 0; this.speed = 0; hpMod = 0.001; }
       else if (type === 'pyromancer') { color = 0xff3300; size = 16.5; spdMod = 0.78; hpMod = 1.20; dmgMod = 1.15; this.aggroRange = 650; this.attackRange = 215; }
        else if (type === 'fire_demon') { color = 0xff4400; size = 14; spdMod = 0.95; hpMod = 1.38; dmgMod = 1.85; this.aggroRange = 800; this.attackRange = 560; }
        else if (type === 'mage') { color = 0x00aaff; size = 12; spdMod = 0.70; hpMod = 0.92; dmgMod = 1.30; this.aggroRange = 700; this.attackRange = 450; }
        else if (type === 'trapper') { color = 0x00e5ff; size = 14.5; spdMod = 0.72; hpMod = 1.05; dmgMod = 1.05; this.aggroRange = 720; this.attackRange = 480; }
        else if (type === 'golem') { color = 0x00aaff; size = 20; spdMod = 0.45; hpMod = 3.50; dmgMod = 1.65; this.aggroRange = 600; this.attackRange = 60; }
        else if (type === 'roller') { color = 0xd97706; size = 15; spdMod = 0.82; hpMod = 1.45; dmgMod = 1.40; this.aggroRange = 660; this.attackRange = 360; }
        else if (type === 'ring_walker') { color = 0x141418; size = 15; spdMod = 0.78; hpMod = 1.40; dmgMod = 1.45; this.aggroRange = 680; this.attackRange = 360; }
        else if (type === 'dark_prophet') { color = 0xff5500; size = 12; spdMod = 0.35; hpMod = 1.25; dmgMod = 0.80; this.aggroRange = 800; this.attackRange = 0; }
        else if (type === 'pursuer') { color = 0x1a0822; size = 18; spdMod = 1.80; hpMod = 1.0; dmgMod = 1.0; this.aggroRange = 9999; this.attackRange = 58; }
        else if (type === 'boss') { color = 0x550000; size = 35; }

        this.isProphetBuffed = false;
        this.buffTargets = [];
        this._wasBuffedLastFrame = false;

        if (type === 'dark_prophet') {
            const prophetEffFloor = Math.max(Math.floor(level || 1), (typeof Game !== 'undefined' && Game.floor) ? Game.floor : 1);
            this.maxLinks = Math.min(3, prophetEffFloor >= 15 ? 3 : (prophetEffFloor >= 9 ? 2 : 1));

            if (!this.beams) {
                this.beams = []; this.beamGlows = []; this.targetShields = [];
                for (let i = 0; i < 3; i++) {
                    let bm = new THREE.Mesh(SharedGeo.box, SharedMat.prophetBeam); bm.matrixAutoUpdate = false; bm.renderOrder = 10; Game.scene.add(bm); this.beams.push(bm);
                    let bgm = new THREE.Mesh(SharedGeo.box, SharedMat.prophetGlow); bgm.matrixAutoUpdate = false; bgm.renderOrder = 10; Game.scene.add(bgm); this.beamGlows.push(bgm);
                    let ts = new THREE.Mesh(SharedGeo.sphere, SharedMat.prophetShield); ts.matrixAutoUpdate = false; ts.renderOrder = 10; Game.scene.add(ts); this.targetShields.push(ts);
                }
            }
        }
        if (this.beams) {
            for (let i = 0; i < 3; i++) {
                this.beams[i].visible = false;
                this.beamGlows[i].visible = false;
                this.targetShields[i].visible = false;
            }
        }

        const baseModelSize = size;
        this.isElite = false;
        this.isMegaElite = false;
        this.megaAffix = null;
        this.megaEliteUsesRing = false;
        this.megaAuraTick = 0;
        this.heraldBuffTimer = 0;
        this.hunterState = null;
        this.hunterTimer = 0;
        this.hunterDashCd = 0;
        this.hunterPoolTick = 0;
        this.hunterHitPlayer = false;
        this._astralBlockedHit = false;
        this._tutWaveTag = null;
        this._tutDodgeCredited = false;
        if (this._hunterTelegraph) {
            this._hunterTelegraph.active = false;
            this._hunterTelegraph.mesh.visible = false;
            this._hunterTelegraph = null;
        }
        let eliteChance = Math.min(0.12, 0.03 + Game.floor * 0.005);
        if (!disableElite && type !== 'boss' && type !== 'crystal' && type !== 'leaper' && type !== 'slime_mini' && type !== 'dark_prophet' && type !== 'pursuer') {
            if (Math.random() < eliteChance) {
                this.isElite = true;
                size *= 1.65;
                hpMod *= (type === 'ring_walker' || type === 'golem') ? 4.8 : 6.0;
                dmgMod *= 1.35;
                spdMod *= 1.12;

                let megaChance = Math.min(0.28, 0.16 + Game.floor * 0.006);
                const allowMegaElite = (Game.floor >= 2) || !(typeof TutorialSystem !== 'undefined' && TutorialSystem.enabled);
                if (allowMegaElite && type !== 'golem' && (Game.floorMegaElites || 0) < 2 && Math.random() < megaChance) {
                    this.isMegaElite = true;
                    Game.floorMegaElites = (Game.floorMegaElites || 0) + 1;
                    size *= 1.30;
                    hpMod *= 1.85;
                    dmgMod *= 1.18;
                    const affixes = ['astral_shield', 'overload', 'herald', 'hunter'];
                    let picked = affixes[Math.floor(Math.random() * affixes.length)];
                    if (picked === Game._lastMegaAffix) {
                        picked = affixes[(affixes.indexOf(picked) + 1 + Math.floor(Math.random() * 3)) % affixes.length];
                    }
                    this.megaAffix = picked;
                    Game._lastMegaAffix = picked;
                } else if (Math.random() < 0.12) {
                    this.isGolden = true; color = 0xffd700; hpMod *= 1.60; spdMod *= 1.25;
                }
            }
        }

        this.radius = size;
        this.baseModelSize = baseModelSize;
        this.baseColorHex = color;

        const curFloor = Math.max(1, Game.floor || 1);
        let highFloorXpComp = curFloor <= 4 ? 1.0 : Math.min(1.18, 1.0 + (curFloor - 4) * 0.018);

        // Curva HP bilanciata: nessun oneshot nei primi piani (2-6 colpi), scala con Albero/Reliquie e frena dolcemente oltre il Piano 12
        let expoCurve = curFloor <= 12
            ? Math.pow(1.090, curFloor - 1)
            : (Math.pow(1.090, 11) * Math.pow(1.066, curFloor - 12));
        let baseHpFactor = (!this.isElite && type !== 'boss' && type !== 'crystal') ? 60 : 44;
        this.stats.maxHp = type === 'crystal' ? 1 : Math.floor(baseHpFactor * hpMod * (1 + level * 0.20) * expoCurve * Game.difficultyMult);
        this.stats.hp = this.stats.maxHp;

        // Curva Danno differenziata (evita l'appiattimento sul cap del 42% ai piani alti)
        let dmgCurve = Math.pow(1.030, curFloor - 1);
        let rawMinDmg = 7.5 * dmgMod * (1 + level * 0.070) * dmgCurve * Game.difficultyMult;
        let rawMaxDmg = 13.5 * dmgMod * (1 + level * 0.070) * dmgCurve * Game.difficultyMult;
        let dmgCap = Game.player ? (Game.player.stats.maxHp * 0.42) : 999;

        this.stats.minDmg = Math.max(2, Math.floor(Math.min(rawMinDmg, dmgCap * 0.72)));
        this.stats.maxDmg = Math.max(4, Math.floor(Math.min(rawMaxDmg, dmgCap)));

        // Velocità movimento più viva ai primi piani (0.90) con cap equo in lategame (1.30, sotto i 200 px/s del player per mob normali)
        let floorSpd = Math.min(1.30, 0.90 + (curFloor - 1) * 0.019);
        this.baseSpeed = 100 * spdMod * floorSpd;

        // Telegraph dinamici: più leggibili ai Piani 1-3 (1.14x -> 1.06x), più rapidi dal Piano 11+ (fino a 0.84x)
        this.telegraphScale = curFloor <= 3
            ? (1.14 - (curFloor - 1) * 0.04)
            : (curFloor <= 10 ? 1.0 : Math.max(0.84, 1.0 - (curFloor - 10) * 0.012));
        this.telegraphMax = 0.60;

        if (Game.isCorrupted && Game.corruptedType === 'darkness') {
            this.baseSpeed *= 1.15;
        }

        this.speed = this.baseSpeed;
        let xpExpo = Math.pow(1.085, curFloor - 1);
        this.xpValue = Math.floor(20 * hpMod * (1 + level * 0.45) * Math.sqrt(xpExpo) * highFloorXpComp) * (this.isElite ? 3 : 1);
        this.aggroRangeSq = this.aggroRange * this.aggroRange;
        this.attackRangeSq = this.attackRange * this.attackRange;

        const useMobEnemyMat = AppSettings.useMobileLimits || AppSettings.isLow;
        const desiredShininess = AppSettings.isUltraPC ? 60 : 30;
        const requestedBossElem = (type === 'boss' && modelOpts && modelOpts.bossElement) ? modelOpts.bossElement : null;
        const curPursuerSkin = (type === 'pursuer' && typeof SkinSystem !== 'undefined') ? SkinSystem.selectedId : null;
        if (this.currentType !== type || this._wasPursuer || (type === 'pursuer' && this._builtPursuerSkin !== curPursuerSkin) || (type === 'boss' && this._builtBossElement !== requestedBossElem) || this._matMobileLimits !== useMobEnemyMat || (!useMobEnemyMat && this._matShininess !== desiredShininess)) {
            this._wasPursuer = (type === 'pursuer');
            for (let i = this.mesh.children.length - 1; i >= 0; i--) {
                let child = this.mesh.children[i];
                if (child === this.shadowMesh || child === this.telegraphMesh || child === this.auraRingMesh || child === this.auraGlow) continue;
                this.mesh.remove(child);
            }

            if (this.mat) { this.mat.dispose(); this.mat = null; }
            if (this.modelParts && this.modelParts.coreMat && (typeof SharedMatSet === 'undefined' || !SharedMatSet.has(this.modelParts.coreMat))) {
                this.modelParts.coreMat.dispose();
                this.modelParts.coreMat = null;
            }
            if (this.modelParts && this.modelParts.fireRingMat) {
                this.modelParts.fireRingMat.dispose();
                this.modelParts.fireRingCoreMat.dispose();
                this.modelParts.ringGlowMat.dispose();
            }
            if (this.modelParts && this.modelParts.shieldLaserMat) {
                this.modelParts.shieldLaserMat.dispose();
                if (this.modelParts.shieldBeamMat) this.modelParts.shieldBeamMat.dispose();
                if (this.modelParts.shieldGlowMat) this.modelParts.shieldGlowMat.dispose();
            }

            const EnemyMatClass = useMobEnemyMat ? THREE.MeshLambertMaterial : THREE.MeshPhongMaterial;
            const eTex = (type === 'pursuer' && typeof getSkinTexture === 'function' && typeof SkinSystem !== 'undefined')
                ? getSkinTexture(SkinSystem.selectedId)
                : getEnemyTexture(type, requestedBossElem);
            const isCustTex = !!(eTex && eTex._isCustomAtlas);
            const eInitColor = (type === 'pursuer') ? 0x1e0e28 : (isCustTex ? 0xffffff : color);
            this.mat = type === 'crystal'
                ? (isCustTex
                    ? new EnemyMatClass({ color: 0xffffff, map: eTex, emissive: 0xffffff, emissiveMap: eTex, emissiveIntensity: 0.35 })
                    : new EnemyMatClass({ color: 0x000000, emissive: color }))
                : applyCharacterShader(
                    useMobEnemyMat
                        ? new THREE.MeshLambertMaterial({
                            color: eInitColor,
                            map: eTex
                        })
                        : new THREE.MeshPhongMaterial({
                            color: eInitColor,
                            shininess: desiredShininess,
                            map: eTex,
                            bumpMap: AppSettings.useEnemyBump ? eTex : null,
                            bumpScale: 0.06
                        }),
                    type === 'ring_walker' ? 0.85 : 0.75
                );

            let modelData = ModelFactory.buildEnemy(type, baseModelSize, this.mat, modelOpts);
            this.mesh.add(modelData.group);
            this.modelParts = modelData.parts;
            this.currentType = type;
            this._builtBossElement = requestedBossElem;
            this._builtPursuerSkin = curPursuerSkin;
            this._matMobileLimits = useMobEnemyMat;
            this._matShininess = desiredShininess;

            this.flashMats = [];
            if (type !== 'crystal') {
                let mats = this.flashMats;
                let targetMat = this.mat;
                this.mesh.traverse(function(c) {
                    if (c.isMesh && c.material === targetMat && mats.indexOf(c.material) === -1) mats.push(c.material);
                });
            }
        }

        let visualScale = this.isMegaElite ? 2.15 : (this.isElite ? 1.65 : 1.0);
        this.mesh.scale.setScalar(visualScale);

        const isCustMat = !!(this.mat && this.mat.map && this.mat.map._isCustomAtlas);
        const matTintHex = isCustMat ? 0xffffff : color;
        if (this.type !== 'crystal' && this.mat && this.mat._elemRimUniform) {
            this.mat._elemRimUniform.value.set(0, 0, 0, 0);
        }
        if (this.type !== 'crystal' && this.mat && this.mat.emissiveMap) {
            this.mat.emissiveMap = null;
            this.mat.needsUpdate = true;
        }
        if (this.type === 'crystal') {
            if (isCustMat) {
                this.mat.color.setHex(0xffffff);
                this.mat.emissive.setHex(0xffffff);
                if (this.mat.emissiveMap !== this.mat.map) {
                    this.mat.emissiveMap = this.mat.map;
                    this.mat.needsUpdate = true;
                }
                this.mat.emissiveIntensity = 0.35;
            } else {
                this.mat.emissive.setHex(color);
                this.mat.emissiveIntensity = 1.0;
            }
        } else if (this.isGolden) {
            this.mat.color.setHex(0xffd700);
            this.mat.emissive.setHex(0xffaa00);
            this.mat.emissiveIntensity = 1.65;
       } else if (this.isMegaElite) {
            let mEmissive = this.megaAffix === 'astral_shield' ? 0x073b5c
                : (this.megaAffix === 'herald' ? 0x5c3d04
                : (this.megaAffix === 'overload' ? 0x4c1278 : 0x6b2208));
            this.mat.color.setHex(matTintHex);
            this.mat.emissive.setHex(mEmissive);
            this.mat.emissiveIntensity = this.type === 'ring_walker' ? 0.45 : 0.62;
       } else if (this.isElite) {
            this.mat.color.setHex(matTintHex);
            this.mat.emissive.setHex(this.type === 'ring_walker' ? 0x220406 : 0x380000);
            this.mat.emissiveIntensity = this.type === 'ring_walker' ? 0.35 : 0.50;
        } else if (this.type === 'pursuer') {
            this.mat.color.setHex(0x1e0e28);
            this.mat.emissive.setHex(0x7a0822);
            this.mat.emissiveIntensity = 0.62;
        } else {
            this.mat.color.setHex(matTintHex);
            if (this.type === 'goblin' && !isCustMat) {
                this.mat.emissive.setHex(0xff2200);
                this.mat.emissiveIntensity = 0.75;
            } else {
                this.mat.emissive.setHex(0x000000);
                this.mat.emissiveIntensity = 0.0;
            }
        }

        this.stirAngle = 0;
        this.golemShieldFlashTimer = 0;
        this.trapperMaxTelegraph = 1.10;
        if (this.modelParts) {
            if (this.modelParts.armL) this.modelParts.armL.rotation.set(0, 0, 0);
            if (this.modelParts.armR) this.modelParts.armR.rotation.set(0, 0, 0);
            if (this.modelParts.legL) this.modelParts.legL.rotation.set(0, 0, 0);
            if (this.modelParts.legR) this.modelParts.legR.rotation.set(0, 0, 0);
            if (this.modelParts.crystals) this.modelParts.crystals.rotation.set(0, 0, 0);
            if (this.type === 'orc' && this.modelParts.club) {
                this.modelParts.club.visible = true;
            }
            if (this.type === 'roller' && this.modelParts.wheelGroup) {
                this.modelParts.wheelGroup.position.set(0, baseModelSize * 1.05, 0);
                this.modelParts.wheelGroup.rotation.set(0, 0, 0);
                this.modelParts.wheelGroup.scale.set(1, 1, 1);
            }
           if (this.type === 'pyromancer' && this.modelParts.nozzleGroup) {
                this.modelParts.nozzleGroup.scale.set(1, 1, 1);
                this.modelParts.nozzleGroup.position.set(0, baseModelSize * 2.85, baseModelSize * 0.18);
                this.modelParts.nozzleGroup.rotation.set(0, 0, 0);
                if (this.modelParts.lowerJaw) this.modelParts.lowerJaw.rotation.x = 0.06;
                if (this.modelParts.upperHead) this.modelParts.upperHead.rotation.x = 0;
                if (this.modelParts.dorsalSpines) this.modelParts.dorsalSpines.rotation.set(0, 0, 0);
                if (this.modelParts.fireRingBase) {
                    this.modelParts.fireRingBase.scale.setScalar(1.0);
                    this.modelParts.fireRingBase.rotation.set(0, 0, 0);
                }
                if (this.modelParts.pilotGlow) {
                    this.modelParts.pilotGlow.scale.set(baseModelSize * 2.4, baseModelSize * 2.4, 1);
                }
                if (this.modelParts.fireShield) {
                    this.modelParts.fireShield.visible = false;
                }
            }
            if (this.type === 'trapper' && this.modelParts.stirArmPivot) {
                this.modelParts.stirArmPivot.position.set(0, 0, 0);
                this.modelParts.stirArmPivot.rotation.set(0, 0, 0);
                if (this.modelParts.cageFocus) this.modelParts.cageFocus.scale.setScalar(1.0);
                if (this.modelParts.armL) this.modelParts.armL.rotation.set(0.75, 0, 0.25);
                if (this.modelParts.skirtHinges) {
                    for (let i = 0; i < this.modelParts.skirtHinges.length; i++) {
                        this.modelParts.skirtHinges[i].rotation.z = 0.92;
                    }
                }
            }
           if (this.type === 'skeleton_archer' && this.modelParts.nockedArrow) {
                this.resetSkeletonArcherPose(baseModelSize);
            }
            if (this.type === 'crystal' && this.modelParts.gem) {
                this.modelParts.gem.position.set(0, baseModelSize * 1.8, 0);
                this.modelParts.gem.rotation.set(0, 0, 0);
                this.modelParts.ring.position.set(0, baseModelSize * 1.8, 0);
                this.modelParts.ring.rotation.set(Math.PI / 2, 0, 0);
                this.modelParts.ring.scale.set(baseModelSize * 1.5, baseModelSize * 1.5, baseModelSize * 0.2);
                if (this.modelParts.dangerRing) this.modelParts.dangerRing.visible = false;
            }
            if (this.type === 'ring_walker' && this.modelParts.ringPivot) {
                this.modelParts.ringPivot.visible = true;
                this.modelParts.ringPivot.scale.setScalar(1.0);
                this.modelParts.ringPivot.rotation.set(0.26, 0, 0.20);
                this.modelParts.legL.rotation.set(0, 0, -0.13);
                this.modelParts.legR.rotation.set(0, 0, 0.13);
                this.modelParts.fireRingMat.color.setHex(0xff1a1a);
                this.modelParts.fireRingMat.opacity = 0.90;
                this.modelParts.fireRingCoreMat.color.setHex(0xff3318);
                this.modelParts.ringGlowMat.opacity = 0.50;
            }
            if (this.type === 'fire_demon' && this.modelParts.torso) {
                let bs = baseModelSize;
                this.demonChargeScale = 1.0;
                this.modelParts.torso.scale.set(1, 1, 1);
                if (this.modelParts.cageL) this.modelParts.cageL.rotation.y = 0;
                if (this.modelParts.cageR) this.modelParts.cageR.rotation.y = 0;
                this.modelParts.core.scale.setScalar(bs * 0.44);
                this.modelParts.core.position.set(0, bs * 1.50, 0);
                if (this.modelParts.coreGlow) this.modelParts.coreGlow.visible = false;
            }
            if (this.type === 'goblin' && this.modelParts.pivot) {
                this.modelParts.pivot.position.set(0, baseModelSize * 1.35, 0);
                this.modelParts.pivot.rotation.set(0, 0, 0);
                if (this.modelParts.chargeGlow) this.modelParts.chargeGlow.visible = false;
            }
            if (this.type === 'pursuer' && this.modelParts.weaponGroup) {
                const rp = this.modelParts.restPose || { rx: 0, ry: 0, rz: 0 };
                this.modelParts.weaponGroup.rotation.set(rp.rx, rp.ry, rp.rz);
                if (this.modelParts.body) this.modelParts.body.rotation.set(0, 0, 0);
            }
            if (this.type === 'golem' && this.modelParts.shieldLaserMat) {
                this.modelParts.shieldLaserMat.color.setHex(0x00d8ff);
                this.modelParts.shieldLaserMat.opacity = 0.30;
                if (this.modelParts.shieldBeamMat) {
                    this.modelParts.shieldBeamMat.color.setHex(0x7df9ff);
                    this.modelParts.shieldBeamMat.opacity = 0.90;
                }
                if (this.modelParts.shieldGlowMat) {
                    this.modelParts.shieldGlowMat.color.setHex(0x00d8ff);
                    this.modelParts.shieldGlowMat.opacity = 0.30;
                }
            }
        }

        if (type === 'slime' || type === 'slime_mini') {
            if (!this.isGolden && !isCustMat) {
                this.mat.emissive.setHex(color);
                this.mat.emissiveIntensity = 0.35;
            }
            this.mat.transparent = true;
            this.mat.opacity = 0.90;
        } else {
            this.mat.transparent = false;
            this.mat.opacity = 1.0;
        }

        this.mesh.matrixAutoUpdate = false;
        this.mesh.position.set(x, 0, y);
        this.mesh.updateMatrix();
        this.mesh.updateMatrixWorld(true);
        this.mesh.visible = true;

        let initShadowSize = (type === 'goblin') ? size * 2.4 : size * 2.8;
        this.shadowMesh.position.set(x + 2, 0.45, y + 3);
        this.shadowMesh.scale.set(initShadowSize, 1, initShadowSize);
        this.shadowMesh.updateMatrix();
        this.shadowMesh.visible = (type !== 'trapper') && AppSettings.showContactShadows;

        if (this.isMegaElite) {
            if (this.megaAffix === 'astral_shield' || this.megaAffix === 'herald') {
                this.megaEliteUsesRing = true;
                let isAstral = (this.megaAffix === 'astral_shield');
                this.megaAuraRadius = isAstral ? Math.max(175, Math.round(this.radius * 3.1 + 70)) : 250;
                if (!this.megaAuraGlow) {
                    this.megaAuraGlow = new THREE.Mesh(window.GLOBAL_TELEGRAPH_GEO, isAstral ? SharedMat.astralAuraDisc : SharedMat.heraldAuraDisc);
                    this.megaAuraGlow.matrixAutoUpdate = false;
                    this.megaAuraGlow.renderOrder = -2;
                    Game.scene.add(this.megaAuraGlow);
                } else {
                    this.megaAuraGlow.material = isAstral ? SharedMat.astralAuraDisc : SharedMat.heraldAuraDisc;
                }
                if (!this.megaAuraRing) {
                    this.megaAuraRing = new THREE.Mesh(SharedGeo.torus, isAstral ? SharedMat.astralAuraRing : SharedMat.heraldAuraRing);
                    this.megaAuraRing.rotation.x = -Math.PI / 2;
                    this.megaAuraRing.matrixAutoUpdate = false;
                    this.megaAuraRing.renderOrder = -1;
                    Game.scene.add(this.megaAuraRing);
                } else {
                    this.megaAuraRing.material = isAstral ? SharedMat.astralAuraRing : SharedMat.heraldAuraRing;
                }
                let dScale = this.megaAuraRadius * 2.22;
                this.megaAuraGlow.position.set(x, 0.48, y);
                this.megaAuraGlow.scale.set(dScale, 1, dScale);
                this.megaAuraGlow.updateMatrix();
                this.megaAuraGlow.visible = true;

                this.megaAuraRing.position.set(x, 0.56, y);
                this.megaAuraRing.scale.set(this.megaAuraRadius, this.megaAuraRadius, 0.26);
                this.megaAuraRing.updateMatrix();
                this.megaAuraRing.visible = true;
            } else {
                this.megaEliteUsesRing = false;
                if (this.megaAuraGlow) this.megaAuraGlow.visible = false;
                if (this.megaAuraRing) this.megaAuraRing.visible = false;
                if (this.megaAffix === 'hunter') {
                    this.hunterDashCd = MathUtils.randomRange(2.4, 3.6);
                }
            }
        } else {
            this.megaEliteUsesRing = false;
            if (this.megaAuraGlow) this.megaAuraGlow.visible = false;
            if (this.megaAuraRing) this.megaAuraRing.visible = false;
        }

        if (this.type === 'trapper') {
            this.trapperAuraRadius = Math.round(this.radius * 2.4 + 14);
            if (!this.trapperAuraGlow) {
                if (!SharedMat.trapperAuraGlow) {
                    SharedMat.trapperAuraGlow = new THREE.MeshBasicMaterial({
                        map: GLOW_TEX,
                        color: 0x38bdf8,
                        transparent: true,
                        opacity: 0.52,
                        blending: THREE.AdditiveBlending,
                        depthWrite: false
                    });
                    if (typeof SharedMatSet !== 'undefined') SharedMatSet.add(SharedMat.trapperAuraGlow);
                }
                this.trapperAuraGlow = new THREE.Mesh(window.GLOBAL_TELEGRAPH_GEO, SharedMat.trapperAuraGlow);
                this.trapperAuraGlow.matrixAutoUpdate = false;
                this.trapperAuraGlow.renderOrder = 1;
                Game.scene.add(this.trapperAuraGlow);
            }
            if (this.trapperAuraRing) this.trapperAuraRing.visible = false;

            let dScale = this.trapperAuraRadius * 2.5;
            this.trapperAuraGlow.position.set(x, 0.65, y);
            this.trapperAuraGlow.scale.set(dScale, 1, dScale);
            this.trapperAuraGlow.updateMatrix();
            this.trapperAuraGlow.visible = true;
        } else {
            if (this.trapperAuraGlow) this.trapperAuraGlow.visible = false;
            if (this.trapperAuraRing) this.trapperAuraRing.visible = false;
        }
    }

    clearHunterTelegraph() {
        if (this._hunterTelegraph) {
            this._hunterTelegraph.active = false;
            this._hunterTelegraph.mesh.visible = false;
            this._hunterTelegraph = null;
        }
    }

    _getThemeTrailInfo() {
        let idx = (typeof Game !== 'undefined' && Game.currentThemeIndex !== undefined) ? Game.currentThemeIndex : 0;
        if (idx === 1) return { hex: 0xff4400, mat: SharedMat.spriteRed };
        if (idx === 2) return { hex: 0x00ccff, mat: SharedMat.spriteBlue };
        return { hex: 0x33ff00, mat: SharedMat.spriteGreen };
    }

    updateMegaAffix(dt) {
        if (!this.isMegaElite || this.dead || !this.active) return false;
        let auraRad = this.megaAuraRadius || 185;

        if (this.megaEliteUsesRing) {
            if (this.megaAuraGlow && this.megaAuraGlow.visible) {
                let pulse = 1.0 + Math.sin(Game.playTime * 5.0 + (this.thinkOffset || 0)) * 0.03;
                let dScale = auraRad * 2.22 * pulse;
                this.megaAuraGlow.position.set(this.x, 0.48, this.y);
                this.megaAuraGlow.rotation.y += dt * 0.75;
                this.megaAuraGlow.scale.set(dScale, 1, dScale);
                this.megaAuraGlow.updateMatrix();
            }
            if (this.megaAuraRing && this.megaAuraRing.visible) {
                let rPulse = 1.0 + Math.sin(Game.playTime * 5.0 + (this.thinkOffset || 0)) * 0.025;
                this.megaAuraRing.position.set(this.x, 0.56, this.y);
                this.megaAuraRing.rotation.z -= dt * 1.15;
                this.megaAuraRing.scale.set(auraRad * rPulse, auraRad * rPulse, 0.26);
                this.megaAuraRing.updateMatrix();
            }
        }

        if (this.megaAffix === 'astral_shield') {
            if (!AppSettings.isLow && Game.frameCount % (AppSettings.useMobileLimits ? 12 : 8) === 0) {
                let a = Math.random() * Math.PI * 2;
                let sp = Game.getParticle();
                sp.spawn(this.x + Math.cos(a) * auraRad, 8, this.y + Math.sin(a) * auraRad, SharedMat.spriteBlue, 'trail');
                sp.baseSize = 9; sp.vy = 22; sp.life = 0.26; sp.maxLife = 0.26;
            }
            return false;
        }

        if (this.megaAffix === 'herald') {
            if (!AppSettings.isLow && Game.frameCount % (AppSettings.useMobileLimits ? 14 : 9) === 0) {
                let a = Math.random() * Math.PI * 2;
                let r = auraRad * (0.45 + Math.random() * 0.50);
                let sp = Game.getParticle();
                sp.spawn(this.x + Math.cos(a) * r, 6, this.y + Math.sin(a) * r, SharedMat.spriteYellow, 'trail');
                sp.baseSize = 9; sp.vy = 26; sp.life = 0.26; sp.maxLife = 0.26;
            }
            this.megaAuraTick = (this.megaAuraTick || 0) + dt;
            if (this.megaAuraTick >= 0.20) {
                this.megaAuraTick = 0;
                let nearby = Game.enemyGrid.findNearby(this, auraRad);
                let radSq = auraRad * auraRad;
                for (let i = 0, len = nearby.length; i < len; i++) {
                    let o = nearby[i];
                    if (o && o !== this && !o.dead && !o.isBoss && !o.isMegaElite && o.type !== 'crystal' && o.type !== 'crate' && o.type !== 'urn') {
                        if (MathUtils.distanceSq(this, o) <= radSq) {
                            o.heraldBuffTimer = 0.45;
                        }
                    }
                }
            }
            return false;
        }

        if (this.megaAffix === 'overload') {
            if (!AppSettings.isLow && Game.frameCount % (AppSettings.useMobileLimits ? 10 : 6) === 0) {
                let a = Math.random() * Math.PI * 2;
                let sp = Game.getParticle();
                sp.spawn(this.x + Math.cos(a) * (this.radius * 0.9), 18, this.y + Math.sin(a) * (this.radius * 0.9), Game.frameCount % 2 === 0 ? SharedMat.spritePink : SharedMat.spriteBlue, 'electric');
                sp.baseSize = 11; sp.vy = 32; sp.life = 0.22; sp.maxLife = 0.22;
            }
            return false;
        }

        if (this.megaAffix === 'hunter') {
            if (this.frozenTimer > 0) {
                if (this.hunterState) {
                    this.hunterState = null;
                    this.clearHunterTelegraph();
                }
                return false;
            }
            let trail = this._getThemeTrailInfo();
            if (this.hunterState === 'windup') {
                this.hunterTimer -= dt;
                this.speed = 0;
                this.updateFlash(dt);
                this.mesh.rotation.y = -this.hunterAngle + Math.PI / 2;
                if (!AppSettings.isLow && Game.frameCount % 3 === 0) {
                    Game.getParticle().spawn(this.x, 18, this.y, trail.mat, 'spark');
                }
                if (this.hunterTimer <= 0) {
                    this.clearHunterTelegraph();
                    this.hunterState = 'dash';
                    this.hunterTimer = 0.26;
                    this.hunterPoolTick = 0;
                    this.hunterHitPlayer = false;
                    AudioEngine.playDash();
                }
                this.syncFakeShadow(0);
                this.mesh.updateMatrix();
                return true;
            }
            if (this.hunterState === 'dash') {
                this.hunterTimer -= dt;
                this.updateFlash(dt);
                let dashSpd = 880;
                let step = dashSpd * dt;
                let cx = Math.cos(this.hunterAngle), cy = Math.sin(this.hunterAngle);
                let probeX = this.x + cx * (this.radius * 0.9 + step);
                let probeY = this.y + cy * (this.radius * 0.9 + step);

                this.mesh.rotation.y = -this.hunterAngle + Math.PI / 2;
                if (Game.map && Game.map.isSolid(probeX, probeY, this.isFlying)) {
                    this.hunterState = null;
                    this.hunterDashCd = MathUtils.randomRange(3.2, 4.4);
                    this.speed = this.baseSpeed;
                    return false;
                }
                this.push(cx, cy, step);

                this.hunterPoolTick += dt;
                if (this.hunterPoolTick >= 0.065) {
                    this.hunterPoolTick = 0;
                    if (!Game.map || !Game.map.isSolid(this.x, this.y)) {
                        let haz = Game.getHazard();
                        haz.spawn(this.x, this.y, 28, 2.8, this.stats.maxDmg * 0.34, trail.hex, 'enemy_fire', 0, this);
                        haz.activationTimer = 0.22;
                    }
                    if (!AppSettings.isLow) {
                        let tr = Game.getParticle();
                        tr.spawn(this.x, 12, this.y, trail.mat, 'trail');
                        tr.baseSize = 14;
                    }
                }
                if (!this.hunterHitPlayer && Game.player && !Game.player.dead && !Game.player.isDashing) {
                    let hitR = this.radius + Game.player.radius + 4;
                    if (MathUtils.distanceSq(this, Game.player) <= hitR * hitR) {
                        this.hunterHitPlayer = true;
                        if (Game.player.activeShieldTimer > 0) {
                            Game.player.shieldAbsorbed++;
                            if (Game.player.onShieldParry) Game.player.onShieldParry();
                            Game.player.shieldFlashTimer = 0.15;
                            AudioEngine.playShieldAbsorb('projectile', Game.player.shieldAbsorbed);
                        } else {
                            Game.player.takeDamage(this.stats.maxDmg * 0.90, this);
                            Game.player.push(cx, cy, 32);
                        }
                    }
                }
                if (this.hunterTimer <= 0) {
                    this.hunterState = null;
                    this.hunterDashCd = MathUtils.randomRange(3.4, 4.6);
                    this.speed = this.baseSpeed;
                }
                this.syncFakeShadow(0);
                this.mesh.updateMatrix();
                return true;
            }
            if (this.state === 'walk' && this.telegraphTimer <= 0 && (this.flameStreamTimer || 0) <= 0 && this.clubRecoveryTimer <= 0) {
                this.hunterDashCd -= dt;
                if (this.hunterDashCd <= 0 && Game.player && !Game.player.dead) {
                    let dSq = MathUtils.distanceSq(this, Game.player);
                    if (dSq >= 105 * 105 && dSq <= 500 * 500) {
                        this.hunterAngle = Math.atan2(Game.player.y - this.y, Game.player.x - this.x);
                        this.hunterState = 'windup';
                        this.hunterTimer = 0.50;
                        this.clearHunterTelegraph();
                        let dl = Game.getDashLine();
                        if (dl) {
                            let len = 280;
                            dl.spawn(this.x + Math.cos(this.hunterAngle) * (len * 0.5), this.y + Math.sin(this.hunterAngle) * (len * 0.5), len, this.hunterAngle, trail.hex, 6.5, 0.50);
                            this._hunterTelegraph = dl;
                        }
                        AudioEngine.playHover();
                        return true;
                    } else {
                        this.hunterDashCd = 0.55;
                    }
                }
            }
        }
        return false;
    }

    updateTrapperAura(dt) {
        if (this.type !== 'trapper' || this.dead || !this.active) return;
        let auraRad = this.trapperAuraRadius || 44;
        if (this.trapperAuraGlow && this.trapperAuraGlow.visible) {
            let isCharging = this.telegraphTimer > 0;
            let pulse = 1.0 + Math.sin(Game.playTime * (isCharging ? 8.0 : 3.4) + (this.animPhase || 0)) * (isCharging ? 0.14 : 0.08);
            let dScale = auraRad * 2.5 * pulse;
            this.trapperAuraGlow.position.set(this.x, 0.65, this.y);
            this.trapperAuraGlow.scale.set(dScale, 1, dScale);
            this.trapperAuraGlow.updateMatrix();
        }
        if (!AppSettings.isLow && Game.frameCount % (AppSettings.useMobileLimits ? 12 : 8) === 0) {
            let a = Math.random() * Math.PI * 2;
            let r = auraRad * (0.25 + Math.random() * 0.55);
            let sp = Game.getParticle();
            sp.spawn(this.x + Math.cos(a) * r, 4, this.y + Math.sin(a) * r, SharedMat.spriteBlue, 'trail');
            sp.baseSize = 7;
            sp.vy = 22;
            sp.life = 0.34;
            sp.maxLife = 0.34;
        }
    }

    addBurn(dps, duration = 5.0) {
        if (!this.burnInstances) this.burnInstances = [];
        if (this.burnInstances.length < 8) {
            this.burnInstances.push({ dps: dps, timer: duration });
        } else {
            let minIdx = 0;
            for (let i = 1; i < this.burnInstances.length; i++) {
                if (this.burnInstances[i].timer < this.burnInstances[minIdx].timer) minIdx = i;
            }
            const slot = this.burnInstances[minIdx];
            slot.dps = Math.max(slot.dps, dps);
            slot.timer = Math.max(slot.timer, duration);
        }
    }

    _isRayClear(ang, probeNear, probeFar) {
        const cx = Math.cos(ang), sy = Math.sin(ang);
        return !Game.map.isSolid(this.x + cx * probeNear, this.y + sy * probeNear, this.isFlying) &&
               !Game.map.isSolid(this.x + cx * probeFar, this.y + sy * probeFar, this.isFlying);
    }

    syncFakeShadow(heightOffset = 0) {
        if (this.isMegaElite && this.megaEliteUsesRing && this.megaAuraRing && this.megaAuraRing.visible) {
            this.megaAuraRing.position.set(this.x, 0.56, this.y);
            this.megaAuraRing.updateMatrix();
            if (this.megaAuraGlow) {
                this.megaAuraGlow.position.set(this.x, 0.48, this.y);
                this.megaAuraGlow.updateMatrix();
            }
        }
        if (this.type === 'trapper' && this.trapperAuraGlow && this.trapperAuraGlow.visible) {
            this.trapperAuraGlow.position.set(this.x, 0.65, this.y);
            this.trapperAuraGlow.updateMatrix();
        }
        if (!this.shadowMesh || !this.shadowMesh.visible) return;
        let isGob = (this.type === 'goblin');
        let baseScale = isGob ? this.radius * 2.4 : this.radius * 2.8;
        let hFactor = heightOffset > 0 ? Math.max(0.45, 1.0 - heightOffset / (this.isBoss ? 320 : 220)) : 1.0;
        let sSize = baseScale * hFactor;
        let ox = this.isBoss ? 3 : (isGob ? 4 : 2);
        let oz = this.isBoss ? 4 : (isGob ? 6 : 3);
        this.shadowMesh.position.set(this.x + ox, 0.45, this.y + oz);
        this.shadowMesh.scale.set(sSize, 1, sSize);
        this.shadowMesh.updateMatrix();
    }

    /** Align the two circular-bow string segments to a given backward nock offset. */
    updateArcherBowstring(nockZ, bs) {
        let p = this.modelParts;
        if (!p || !p.bowStringTop || !p.bowStringBot) return;
        let radius = bs * 1.15;
        let len = Math.hypot(radius, nockZ);
        let tilt = Math.atan2(-nockZ, radius);
        let thick = bs * 0.028;
        p.bowStringTop.scale.set(thick, len, thick);
        p.bowStringTop.position.set(0, radius * 0.5, nockZ * 0.5);
        p.bowStringTop.rotation.x = tilt;
        p.bowStringBot.scale.set(thick, len, thick);
        p.bowStringBot.position.set(0, -radius * 0.5, nockZ * 0.5);
        p.bowStringBot.rotation.x = -tilt;
    }

    /** Reset all reworked skeleton_archer limbs, unified body-spike, circular bow and string to rest pose. */
    resetSkeletonArcherPose(bs) {
        let p = this.modelParts;
        if (!p) return;
        if (p.nockedArrow) { p.nockedArrow.visible = false; p.nockedArrow.position.set(0, 0, 0); }
        if (p.releaseArrow) { p.releaseArrow.visible = false; p.releaseArrow.position.set(0, 0, 0); p.releaseArrow.scale.set(1, 1, 1); }
        if (p.tipGlint) p.tipGlint.visible = false;
        if (p.bowGroup) { p.bowGroup.position.set(0, bs * 1.88, bs * 0.85); p.bowGroup.rotation.set(0, 0, 0); }
        if (p.bodyGroup) { p.bodyGroup.position.set(0, 0, 0); p.bodyGroup.rotation.set(0, 0, 0); p.bodyGroup.scale.set(1, 1, 1); }
        if (p.skull) p.skull.rotation.set(0, 0, 0);
        if (p.armL) p.armL.rotation.set(-1.35, 0, -0.46);
        if (p.armR) p.armR.rotation.set(-1.35, 0, 0.52);
        this.updateArcherBowstring(0, bs);
    }

    /** Animate arrow launch streak, bowstring snap and bow/body recoil right after shooting. */
    updateArcherPostShotAnim(dt) {
        let p = this.modelParts;
        if (!p || !p.bowGroup) return;
        let bs = this.baseModelSize || 14;
        if (this.archerLandTimer > 0) {
            this.archerLandTimer = Math.max(0, this.archerLandTimer - dt);
            let lt = this.archerLandTimer / 0.16;
            let squash = Math.sin(lt * Math.PI) * 0.16;
            if (p.bodyGroup) p.bodyGroup.scale.set(1 + squash * 0.45, 1 - squash, 1 + squash * 0.45);
        } else {
            if (p.bodyGroup) p.bodyGroup.scale.set(1, 1, 1);
        }
        if (this.archerReleaseTimer > 0) {
            this.archerReleaseTimer = Math.max(0, this.archerReleaseTimer - dt);
            let dur = 0.28;
            let elapsed = dur - this.archerReleaseTimer;
            let kick = Math.sin(Math.min(1, elapsed / 0.16) * Math.PI) * Math.exp(-elapsed * 5);
            let twang = Math.sin(elapsed * 72) * Math.exp(-elapsed * 13) * bs * 0.34;
            this.updateArcherBowstring(twang, bs);
            p.bowGroup.position.set(0, bs * (1.88 + kick * 0.10), bs * (0.85 - kick * 0.20));
            p.bowGroup.rotation.x = -kick * 0.28;
            if (p.bodyGroup) p.bodyGroup.rotation.set(-kick * 0.14, kick * 0.10, 0);
            if (p.skull) p.skull.rotation.set(kick * 0.10, -kick * 0.08, 0);
            if (p.armR) p.armR.rotation.set(-0.62 - kick * 0.72, 0, 0.30 + kick * 0.28);
            if (p.armL) p.armL.rotation.set(-1.35 - kick * 0.18, 0, -0.46);
            if (p.releaseArrow) {
                if (elapsed < 0.11) {
                    let flyT = elapsed / 0.11;
                    p.releaseArrow.visible = true;
                    p.releaseArrow.position.set(0, 0, bs * (0.25 + flyT * 4.4));
                    let sXY = 1.0 - flyT * 0.35;
                    p.releaseArrow.scale.set(sXY, sXY, 1.25 - flyT * 0.65);
                } else {
                    p.releaseArrow.visible = false;
                }
            }
            if (p.tipGlint) {
                if (elapsed < 0.08) {
                    let fScale = bs * 2.1 * (1.0 - elapsed / 0.08);
                    p.tipGlint.visible = true;
                    p.tipGlint.position.set(0, 0, bs * 1.15);
                    p.tipGlint.scale.set(fScale, fScale, 1);
                } else {
                    p.tipGlint.visible = false;
                }
            }
            if (this.archerReleaseTimer <= 0) {
                this.resetSkeletonArcherPose(bs);
            }
        }
    }

    /** Animate golem laser shield idle pulse and brief red-on-hit flash returning to cyan. */
    updateGolemShieldVisual(dt) {
        let p = this.modelParts;
        if (!p || !p.shieldLaserMat) return;
        if (!Enemy._golemShieldColors) {
            Enemy._golemShieldColors = {
                cyanSheet: new THREE.Color(0x00d8ff),
                cyanBeam: new THREE.Color(0x7df9ff),
                redSheet: new THREE.Color(0xff1e38),
                redBeam: new THREE.Color(0xff8896)
            };
        }
        const cols = Enemy._golemShieldColors;
        if (this.golemShieldFlashTimer > 0) {
            this.golemShieldFlashTimer = Math.max(0, this.golemShieldFlashTimer - dt);
            let t = this.golemShieldFlashTimer / 0.28;
            let redBlend = t > 0.64 ? 1.0 : (t / 0.64);
            p.shieldLaserMat.color.copy(cols.cyanSheet).lerp(cols.redSheet, redBlend);
            p.shieldLaserMat.opacity = 0.30 + redBlend * 0.34;
            if (p.shieldBeamMat) {
                p.shieldBeamMat.color.copy(cols.cyanBeam).lerp(cols.redBeam, redBlend);
                p.shieldBeamMat.opacity = 0.90 + redBlend * 0.10;
            }
            if (p.shieldGlowMat) {
                p.shieldGlowMat.color.copy(cols.cyanSheet).lerp(cols.redSheet, redBlend);
                p.shieldGlowMat.opacity = 0.30 + redBlend * 0.38;
            }
        } else {
            let pulse = Math.sin(Game.playTime * 4.5 + (this.thinkOffset || 0)) * 0.04;
            p.shieldLaserMat.color.copy(cols.cyanSheet);
            p.shieldLaserMat.opacity = 0.30 + pulse;
            if (p.shieldBeamMat) {
                p.shieldBeamMat.color.copy(cols.cyanBeam);
                p.shieldBeamMat.opacity = 0.90 + pulse * 0.5;
            }
            if (p.shieldGlowMat) {
                p.shieldGlowMat.color.copy(cols.cyanSheet);
                p.shieldGlowMat.opacity = 0.30 + pulse;
            }
        }
    }

    syncElementalRim() {
        if (!this.mat || !this.mat._elemRimUniform) return;
        const u = this.mat._elemRimUniform.value;
        if (!this.mesh || !this.mesh.visible || this.dead) {
            if (u.w !== 0) u.set(0, 0, 0, 0);
            return;
        }
        const isFrozen = (this.frozenTimer > 0) && !this._stunFxHex;
        const isBurning = (this.solarBurnTimer > 0 || this.obeliskBurnTimer > 0 || this.fireDebuffTimer > 0 || (this.burnInstances && this.burnInstances.length > 0));
        const isChilled = (this.slowedTimer > 0 && this.slowType === 'blue') || (this.permafrostTimer > 0);
        if (isFrozen) {
            u.set(0.46, 0.93, 1.0, 1.08);
        } else if (isBurning) {
            u.set(1.0, 0.36, 0.05, -0.96);
        } else if (isChilled) {
            u.set(0.28, 0.78, 1.0, 0.62);
        } else if (u.w !== 0) {
            u.set(0, 0, 0, 0);
        }
    }

    update(dt) {
        if (!this.active || this.dead || dt === 0) return;
        if (this.heraldBuffTimer > 0) {
            this.heraldBuffTimer = Math.max(0, this.heraldBuffTimer - dt);
            if (!AppSettings.isLow && Game.frameCount % 12 === 0) {
                let sp = Game.getParticle();
                sp.spawn(this.x + MathUtils.randomRange(-8, 8), 16, this.y + MathUtils.randomRange(-8, 8), SharedMat.spriteYellow, 'trail');
                sp.baseSize = 7; sp.vy = 20; sp.life = 0.22; sp.maxLife = 0.22;
            }
        }
        if (this.isMegaElite && this.updateMegaAffix(dt)) return;
        if (this.type === 'trapper') this.updateTrapperAura(dt);
        if (this.type === 'golem') this.updateGolemShieldVisual(dt);

        if (this.isPursuer) {
            this.consecutiveHitsFromPlayer = 0;

            this.fireDebuffTimer = 0;
            this.infected = false;
            if (this.frozenTimer <= 0) {
                if (!this.snakeTrailTimer) this.snakeTrailTimer = 0;
                this.snakeTrailTimer += dt;
                if (this.snakeTrailTimer >= 0.25) {
                    Game.getHazard().spawn(this.x, this.y, 25, 4.0, this.stats.maxDmg * 0.25, 0xff3300, 'enemy_fire');
                    this.snakeTrailTimer = 0;
                }
                if (!AppSettings.isLow && Game.frameCount % 6 === 0) {
                    let sp = Game.getParticle();
                    sp.spawn(this.x + MathUtils.randomRange(-8, 8), 16, this.y + MathUtils.randomRange(-8, 8), (Game.frameCount % 12 === 0 ? SharedMat.spriteBlackSmoke : SharedMat.spriteRed), 'dust');
                    sp.baseSize = 14; sp.vy = 18; sp.life = 0.30; sp.maxLife = 0.30;
                }
            }
        }

        const isCustEnemyTex = !!(this.mat && this.mat.map && this.mat.map._isCustomAtlas);
        const megaDefaultEmissive = this.megaAffix === 'astral_shield' ? 0x073b5c : (this.megaAffix === 'herald' ? 0x5c3d04 : (this.megaAffix === 'overload' ? 0x4c1278 : 0x6b2208));
        let defaultEmissive = this.isPursuer ? 0x7a0822 : (this.isGolden ? 0xffaa00 : (this.isBerserk ? 0xcc1100 : (this.isMegaElite ? megaDefaultEmissive : (this.isElite ? (this.type === 'ring_walker' ? 0x220406 : 0x380000) : (this.type === 'goblin' ? (isCustEnemyTex ? 0x000000 : 0xff2200) : ((this.type === 'slime' || this.type === 'slime_mini') ? (isCustEnemyTex ? 0x000000 : (this.type === 'slime' ? 0xaa00ff : 0xcc33ff)) : 0x000000))))));
        let defaultIntensity = this.isPursuer ? 0.62 : (this.isGolden ? 1.65 : (this.isBerserk ? 0.55 : (this.isMegaElite ? (this.type === 'ring_walker' ? 0.45 : 0.62) : (this.isElite ? (this.type === 'ring_walker' ? 0.35 : 0.50) : (this.type === 'goblin' ? (isCustEnemyTex ? 0.0 : 0.75) : ((this.type === 'slime' || this.type === 'slime_mini') ? (isCustEnemyTex ? 0.0 : 0.35) : 0.0))))));

        if (this.frozenTimer > 0) {
            this.frozenTimer -= dt;
            this.speed = 0;
            if (this.type === 'goblin' && (this.state === 'goblin_dive' || this.state === 'goblin_windup')) {
                this.state = 'walk';
                this.attackCooldown = 0.8;
                if (this.modelParts && this.modelParts.chargeGlow) {
                    this.modelParts.chargeGlow.visible = false;
                }
            }
            if (this.type === 'roller' && (this.state === 'roller_roll' || this.state === 'roller_windup')) {
                this.state = 'walk';
                this.attackCooldown = 1.1;
            }
            if ((this.type === 'skeleton_archer' && this.state === 'evading') || (this.type === 'leaper' && this.state === 'leaping')) {
                this.state = 'walk';
                this.mesh.position.y = 0;
                this.attackCooldown = Math.max(this.attackCooldown || 0, 0.8);
            }
            if (this.type === 'dark_prophet' && this.buffTargets && this.buffTargets.length > 0) {
                for (let bi = 0; bi < this.buffTargets.length; bi++) {
                    const bt = this.buffTargets[bi];
                    if (bt) {
                        let still = false;
                        for (let oj = 0; oj < Game.enemies.length; oj++) {
                            const op = Game.enemies[oj];
                            if (op !== this && op.type === 'dark_prophet' && !op.dead && op.frozenTimer <= 0 && op.buffTargets && op.buffTargets.includes(bt)) { still = true; break; }
                        }
                        bt.isProphetBuffed = still;
                    }
                }
                this.buffTargets.length = 0;
                if (this.beams) {
                    for (let bi = 0; bi < 3; bi++) {
                        this.beams[bi].visible = false;
                        this.beamGlows[bi].visible = false;
                        this.targetShields[bi].visible = false;
                    }
                }
            }
            // Mantieni attivi i DoT di bruciatura anche mentre il nemico è congelato/stordito
            if ((this.solarBurnTimer > 0 || this.obeliskBurnTimer > 0 || (this.burnInstances && this.burnInstances.length > 0)) && !this.dead) {
                let totalBurnDps = 0;
                if (this.solarBurnTimer > 0) { this.solarBurnTimer -= dt; totalBurnDps += (this.solarBurnDps || 0); }
                if (this.obeliskBurnTimer > 0) { this.obeliskBurnTimer -= dt; totalBurnDps += (this.obeliskBurnDps || 0); }
                if (this.burnInstances && this.burnInstances.length > 0) {
                    for (let bi = this.burnInstances.length - 1; bi >= 0; bi--) {
                        this.burnInstances[bi].timer -= dt;
                        if (this.burnInstances[bi].timer <= 0) {
                            this.burnInstances[bi] = this.burnInstances[this.burnInstances.length - 1];
                            this.burnInstances.pop();
                        } else {
                            totalBurnDps += this.burnInstances[bi].dps;
                        }
                    }
                }
                if (totalBurnDps > 0) {
                    this.solarBurnTick = (this.solarBurnTick || 0) + dt;
                    if (this.solarBurnTick >= 0.5) {
                        this.solarBurnTick -= 0.5;
                        const burnDmg = Math.max(1, Math.round(totalBurnDps * 0.5));
                        if (Game.matchStats) Game.matchStats.dmgDealt += burnDmg;
                        super.takeDamage(burnDmg, Game.player, false, 'burn');
                        if (this.dead) return;
                    }
                }
            }

            if (this.type === 'skeleton_archer' && this.modelParts && this.modelParts.nockedArrow) {
                this.archerReleaseTimer = 0;
                this.archerLandTimer = 0;
                this.resetSkeletonArcherPose(this.baseModelSize || 14);
            }
            if (this._archerLaser) {
                this._archerLaser.active = false;
                this._archerLaser.mesh.visible = false;
                this._archerLaser = null;
            }
            if (this.flameStreamTimer > 0) {
                this.flameStreamTimer = 0;
                if (this.modelParts) {
                    let bs = this.baseModelSize || 16.5;
                    if (this.modelParts.pilotGlow) this.modelParts.pilotGlow.scale.set(bs * 2.4, bs * 2.4, 1);
                    if (this.modelParts.fireShield) this.modelParts.fireShield.visible = false;
                }
            }
            if (this._stunFxHex) {
                let intensity = 1.5 + Math.sin(Game.playTime * 15) * 1.0;
                for (let i = 0; i < this.flashMats.length; i++) {
                    this.flashMats[i].emissive.setHex(this._stunFxHex);
                    this.flashMats[i].emissiveIntensity = intensity;
                }
            } else {
                // Congelamento: base blu ghiaccio profonda + Rim cristallino nitido (evita l'effetto macchia ciano piatta)
                let icePulse = 0.42 + Math.sin(Game.playTime * 8) * 0.14;
                for (let i = 0; i < this.flashMats.length; i++) {
                    this.flashMats[i].emissive.setHex(0x0b4c7a);
                    this.flashMats[i].emissiveIntensity = icePulse;
                }
            }
            if (this._stunFxHex) {
                this.mesh.rotation.z = Math.sin(Game.playTime * 28 + (this.animPhase || 0)) * 0.14;
                if (Game.frameCount % 8 === 0) Game.getParticle().spawn(this.x, 20, this.y, SharedMat.spriteYellow, 'spark');
            } else if (Game.frameCount % 8 === 0) {
                Game.getParticle().spawn(this.x, 5, this.y, SharedMat.spriteWhite, 'trail');
            }
            if (this.frozenTimer <= 0) {
                if (this._stunFxHex) {
                    this.mesh.rotation.z = 0;
                    this._stunFxHex = null;
                }
                for (let i = 0; i < this.flashMats.length; i++) {
                    this.flashMats[i].emissive.setHex(defaultEmissive);
                    this.flashMats[i].emissiveIntensity = defaultIntensity;
                }
            }
            this.syncElementalRim();
            this.syncFakeShadow(0);
            this.mesh.updateMatrix();
            return;
        }

        this.updateFlash(dt);

        if (this.goblinStunTimer > 0) {
            this.goblinStunTimer -= dt;
            if (this.modelParts && this.modelParts.pivot) {
                let bs = this.baseModelSize || 11;
                this.modelParts.pivot.position.set(0, bs * 0.72, 0);
                this.modelParts.pivot.rotation.z = Math.sin(Game.playTime * 34) * 0.65;
                this.modelParts.pivot.rotation.x = 0.55;
                this.modelParts.wings.rotation.y += dt * 4.0;
            }
            if (Game.frameCount % 7 === 0) {
                let sp = Game.getParticle();
                sp.spawn(this.x + MathUtils.randomRange(-6, 6), 16, this.y + MathUtils.randomRange(-6, 6), SharedMat.spriteYellow, 'spark');
                sp.baseSize = 10;
            }
            if (this.goblinStunTimer <= 0) {
                this.state = 'walk';
                this.attackCooldown = 0.85;
                if (this.modelParts && this.modelParts.pivot) {
                    this.modelParts.pivot.rotation.set(0, 0, 0);
                    this.modelParts.body.rotation.x = 0;
                    this.modelParts.wings.rotation.x = 0;
                }
            }
            this.syncFakeShadow(0);
            this.mesh.updateMatrix();
            return;
        }

        if (this.rollerStunTimer > 0) {
            this.rollerStunTimer -= dt;
            if (this.modelParts && this.modelParts.wheelGroup) {
                let bs = this.baseModelSize || 15;

                this.modelParts.wheelGroup.position.set(0, bs * 0.85, 0);
                this.modelParts.wheelGroup.rotation.z = Math.sin(Game.playTime * 26) * 0.45;
                this.modelParts.wheelGroup.rotation.x += dt * 2.5;
            }
            if (this.flashTimer <= 0 && !this.isProphetBuffed) {
                for (let i = 0; i < this.flashMats.length; i++) {
                    this.flashMats[i].emissive.setHex(0x9a3412);
                    this.flashMats[i].emissiveIntensity = 0.24 + Math.sin(Game.playTime * 18) * 0.12;
                }
            }
            if (Game.frameCount % 7 === 0) {
                let sp = Game.getParticle();
                sp.spawn(this.x + MathUtils.randomRange(-8, 8), 20, this.y + MathUtils.randomRange(-8, 8), SharedMat.spriteYellow, 'spark');
                sp.baseSize = 11;
            }
            if (this.rollerStunTimer <= 0) {
                this.state = 'walk';
                this.attackCooldown = 1.15;
                if (this.modelParts && this.modelParts.wheelGroup) {
                    this.modelParts.wheelGroup.position.set(0, (this.baseModelSize || 15) * 1.05, 0);
                    this.modelParts.wheelGroup.rotation.z = 0;
                }
                for (let i = 0; i < this.flashMats.length; i++) {
                    this.flashMats[i].emissive.setHex(defaultEmissive);
                    this.flashMats[i].emissiveIntensity = defaultIntensity;
                }
            }
            this.syncFakeShadow(0);
            this.mesh.updateMatrix();
            return;
        }

        if (this.type === 'orc' && this.stats.hp < this.stats.maxHp * 0.3 && !this.isBerserk) {
            this.isBerserk = true;
            this.telegraphTimer = 0;
            this.clubRecoveryTimer = 0;
            this.mesh.rotation.x = 0;

            if (this.modelParts && this.modelParts.club) {
                this.modelParts.club.visible = false;
            }

            if (Game.player && !Game.player.dead) {
                let throwAngle = Math.atan2(Game.player.y - this.y, Game.player.x - this.x);
                this.angle = throwAngle;
                this.mesh.rotation.y = -throwAngle + Math.PI / 2;
                this.attackSwingTimer = 0.28;
                Game.getProjectile().spawn(this.x, this.y, throwAngle, this.getScaledProjSpeed(330), this.stats.maxDmg * 1.15, 'enemy', 'orc_club', false, false, this);
                AudioEngine.playDash();
            }

            this.attackRange = 48;
            this.attackRangeSq = 48 * 48;
            this.attackCooldown = 0.40;
            this.baseSpeed = Math.min(205 + Game.floor * 2.5, this.baseSpeed * 1.65);
            this.speed = this.baseSpeed;
            this.stats.maxDmg *= 1.30;
            this.stats.minDmg *= 1.30;

            this.mat.emissive.setHex(0xcc1100);
            this.mat.emissiveIntensity = 0.55;

            Game.getParticle().spawn(this.x, 20, this.y, SharedMat.spriteRed, 'nova');
            AudioEngine.playShoot('flame');
        }

        if (this.type === 'mage' || this.type === 'pyromancer' || this.type === 'dark_prophet') {
            if (this.type === 'pyromancer') {
                let pWave = Math.sin(Game.playTime * 3.8 + (this.animPhase || 0));
                this.mesh.position.y = 7.5 + pWave * 2.6;
                if (this.modelParts) {
                    if (this.modelParts.fireRingBase) {
                        let ringSpin = (this.flameStreamTimer > 0) ? 11.0 : (this.telegraphTimer > 0 ? 7.5 : 3.2);
                        this.modelParts.fireRingBase.rotation.y += dt * ringSpin;
                        let rScale = 1.0 + Math.sin(Game.playTime * 9.0 + (this.animPhase || 0)) * 0.06 + (this.flameStreamTimer > 0 ? 0.18 : 0);
                        this.modelParts.fireRingBase.scale.set(rScale, 1.0, rScale);
                    }
                    if (this.telegraphTimer <= 0 && this.flameStreamTimer <= 0) {
                        let breath = Math.sin(Game.playTime * 5.5 + (this.animPhase || 0));
                        if (this.modelParts.lowerJaw) this.modelParts.lowerJaw.rotation.x = 0.08 + Math.max(0, breath) * 0.12;
                        if (this.modelParts.upperHead) this.modelParts.upperHead.rotation.x = -breath * 0.04;
                        if (this.modelParts.pilotCore) this.modelParts.pilotCore.rotation.y += dt * 4.0;
                        if (this.modelParts.dorsalSpines) this.modelParts.dorsalSpines.rotation.z = Math.sin(Game.playTime * 2.2 + (this.animPhase || 0)) * 0.08;
                        if (this.modelParts.armL) { this.modelParts.armL.rotation.x = -0.25 + pWave * 0.08; this.modelParts.armL.rotation.z = 0.15; }
                        if (this.modelParts.armR) { this.modelParts.armR.rotation.x = -0.25 + pWave * 0.08; this.modelParts.armR.rotation.z = -0.15; }
                    }
                }
            } else {
                this.mesh.position.y = Game.animFloat;
                if (this.type === 'dark_prophet') {
                    this.mesh.rotation.y += dt * 2.0;
                    if (this.modelParts.crystals) this.modelParts.crystals.rotation.y = 0;
                } else if (this.modelParts.crystals) {
                    let cSpin = (this.type === 'mage' && this.blinkAnimTimer > 0) ? 16.0 : 2.0;
                    this.modelParts.crystals.rotation.y += dt * cSpin;
                }
            }
        }

        if (this.type === 'mage') {
            if (this.blinkAnimTimer <= 0) {
                let dSqToP = (Game.player && !Game.player.dead) ? MathUtils.distanceSq(this, Game.player) : 999999;
                if (this.blinkCooldown > 0) {

                    this.blinkCooldown = Math.max(0, this.blinkCooldown - dt * (dSqToP < 36100 ? 1.85 : 1.0));
                }
                if (this.blinkCooldown <= 0 && this.telegraphTimer <= 0 && this.state === 'walk' && dSqToP < 360000) {
                    this.blinkAnimTimer = 0.38;
                    this.blinkTeleported = false;
                    this.blinkCooldown = MathUtils.randomRange(4.2, 6.2);
                    if (!AppSettings.isLow) {
                        for (let i = 0; i < 4; i++) {
                            Game.getParticle().spawn(this.x, 18, this.y, SharedMat.spriteBlue, 'spark');
                        }
                    }
                }
            }

            if (this.blinkAnimTimer > 0) {
                this.blinkAnimTimer = Math.max(0, this.blinkAnimTimer - dt);
                let p = 1.0 - (this.blinkAnimTimer / 0.38);
                let sx = 1.0, sy = 1.0;

                if (p < 0.28) {

                    let t = p / 0.28;
                    let ease = Math.sin(t * Math.PI * 0.5);
                    sx = 1.0 + 0.50 * ease;
                    sy = 1.0 - 0.48 * ease;
                    this.mesh.position.y = Game.animFloat * (1.0 - ease * 0.7);
                } else if (p < 0.52) {

                    let t = (p - 0.28) / 0.24;
                    sx = 1.50 - 1.32 * t;
                    sy = 0.52 + 2.15 * t;
                    this.mesh.position.y = Game.animFloat + t * 18.0;
                } else {

                    if (!this.blinkTeleported) {
                        this.blinkTeleported = true;
                        if (!this.performMageBlink()) {
                            this.blinkCooldown = 0.75;
                        }
                    }
                    if (p < 0.78) {

                        let t = (p - 0.52) / 0.26;
                        sx = 0.18 + 1.28 * t;
                        sy = 2.67 - 2.10 * t;
                        this.mesh.position.y = Game.animFloat + (1.0 - t) * 14.0;
                    } else {

                        let t = (p - 0.78) / 0.22;
                        sx = 1.46 - 0.46 * t;
                        sy = 0.57 + 0.43 * t;
                        this.mesh.position.y = Game.animFloat;
                    }
                }

                let baseScale = this.isMegaElite ? 2.15 : (this.isElite ? 1.65 : 1.0);
                this.mesh.scale.set(baseScale * sx, baseScale * sy, baseScale * sx);
                if (Game.player) {
                    let angToP = Math.atan2(Game.player.y - this.y, Game.player.x - this.x);
                    this.mesh.rotation.y = -angToP + Math.PI / 2;
                }
                this.syncFakeShadow(this.mesh.position.y);
                this.mesh.updateMatrix();
                return;
            }
        }
        if (this.type === 'trapper' && this.modelParts && this.modelParts.cageFocus) {
            let bs = this.baseModelSize || 14.5;
            let isCharging = this.telegraphTimer > 0;
            let maxT = this.trapperMaxTelegraph || 1.10;
            let chargeProg = isCharging ? Math.min(1.0, Math.max(0, 1.0 - (this.telegraphTimer / maxT))) : 0;

            let medusaPhase = Game.playTime * (isCharging ? 5.2 : 3.2) + (this.animPhase || 0);
            let hoverWave = Math.sin(medusaPhase);
            this.mesh.position.y = 9.5 + hoverWave * 3.5;

            if (this.modelParts.spikeSkirt) {
                this.modelParts.spikeSkirt.rotation.y += dt * (isCharging ? 1.4 : 0.65);
                if (this.modelParts.skirtHinges) {
                    let hinges = this.modelParts.skirtHinges;
                    for (let i = 0; i < hinges.length; i++) {

                        let ripple = Math.sin(medusaPhase - 0.65 + (i % 2) * 0.22);

                        hinges[i].rotation.z = 0.88 + ripple * 0.28 + (isCharging ? chargeProg * 0.16 : 0);
                    }
                }
            }

            let stirSpeed = isCharging ? (4.0 + chargeProg * chargeProg * 34.0) : 2.0;
            this.stirAngle = (this.stirAngle || 0) + dt * stirSpeed;

            if (this.modelParts.stirArmPivot) {
                let stirRad = bs * (isCharging ? (0.18 + chargeProg * 0.22) : 0.08);
                let ca = Math.cos(this.stirAngle);
                let sa = Math.sin(this.stirAngle);
                this.modelParts.stirArmPivot.position.set(
                    ca * stirRad,
                    Math.sin(this.stirAngle * 2.0) * (bs * 0.04),
                    sa * stirRad
                );
                this.modelParts.stirArmPivot.rotation.set(
                    sa * (isCharging ? 0.35 : 0.12),
                    -ca * 0.25,
                    -ca * (isCharging ? 0.35 : 0.12)
                );
                if (this.modelParts.stirHand) {
                    this.modelParts.stirHand.rotation.y = -this.stirAngle;
                }
            }

            let spinMult = isCharging ? (3.0 + chargeProg * chargeProg * 22.0) : 2.2;
            this.modelParts.ringOuter.rotation.z += dt * spinMult;
            this.modelParts.ringInner.rotation.x += dt * (spinMult * 1.2);
            this.modelParts.ringInner.rotation.y -= dt * (spinMult * 0.9);
            this.modelParts.prisonCore.rotation.y += dt * (spinMult * 1.5);

            let fScale = isCharging ? (1.0 + chargeProg * 0.55 + Math.sin(this.stirAngle * 2) * 0.06) : 1.0;
            this.modelParts.cageFocus.scale.setScalar(fScale);
        }

        if (this.isProphetBuffed) {
            let buffSpeedMult = (this.type === 'goblin') ? 1.35 : (this.type === 'golem' ? 1.40 : 2.0);
            let maxBuffedSpeed = (this.type === 'golem') ? 145 : (this.type === 'goblin' ? 245 : (this.isBoss ? 250 : 275));
            this.speed = Math.min(this.baseSpeed * buffSpeedMult, maxBuffedSpeed);
            let pulse = 1.0 + Math.sin(Game.playTime * 20) * 0.35;
            for (let i = 0; i < this.flashMats.length; i++) {
                this.flashMats[i].emissive.setHex(0xc2280c);
                this.flashMats[i].emissiveIntensity = 0.45 + pulse * 0.28;
            }
            this._wasBuffedLastFrame = true;
        } else {
            if (this._wasBuffedLastFrame) {
                this.speed = this.baseSpeed;
                for (let i = 0; i < this.flashMats.length; i++) {
                    this.flashMats[i].emissive.setHex(defaultEmissive);
                    this.flashMats[i].emissiveIntensity = defaultIntensity;
                }
                this._wasBuffedLastFrame = false;
            }
            if (this.slowedTimer <= 0 && this.frozenTimer <= 0 && !this.isEnraged) {
                this.speed = this.baseSpeed;
            }
        }

        if (this.type === 'goblin' && this.state === 'walk' && this.modelParts && this.modelParts.pivot) {
            let t = Game.playTime * (this.animSpeed || 1.0) + (this.animPhase || 0);
            let bs = this.baseModelSize || 11;
            let hoverY = (bs * 1.35) + Math.sin(t * 6.5) * 4.0;
            let weaveX = Math.cos(t * 4.5) * 5.0;
            this.modelParts.pivot.position.set(weaveX, hoverY, 0);
            this.modelParts.pivot.rotation.z = -Math.sin(t * 4.5) * 0.4;
            this.modelParts.pivot.rotation.x = 0.10;
            this.modelParts.body.rotation.z += dt * 10.0 * (this.animSpeed || 1.0);
            this.modelParts.body.rotation.x = Math.sin(t * 7.0) * 0.25;
            this.modelParts.wings.rotation.y -= dt * 13.0 * (this.animSpeed || 1.0);
            this.modelParts.wings.rotation.x = Math.cos(t * 5.5) * 0.3;
            if (this.modelParts.glow) {
                let gSize = bs * 3.8 * (1.0 + Math.sin(t * 6.0) * 0.12);
                this.modelParts.glow.scale.set(gSize, gSize, 1);
            }
        }

        if (this.type === 'ring_walker' && this.modelParts && this.modelParts.ringPivot && this.telegraphTimer <= 0) {
            let t = Game.playTime * (this.animSpeed || 1.0) + (this.animPhase || 0);
            this.modelParts.fireRingDisc.rotation.y -= dt * (this.isProphetBuffed ? 5.5 : 3.2);
            if (this.ringRecoverTimer > 0) {
                this.ringRecoverTimer = Math.max(0, this.ringRecoverTimer - dt);
                if (this.ringRecoverTimer > 0.30) {
                    this.modelParts.ringPivot.visible = false;
                } else {
                    this.modelParts.ringPivot.visible = true;
                    let reform = 1.0 - (this.ringRecoverTimer / 0.30);
                    this.modelParts.ringPivot.scale.setScalar(0.25 + 0.75 * reform);
                    this.modelParts.ringPivot.rotation.set(0.26, 0, 0.20);
                    this.modelParts.fireRingMat.opacity = 0.90 * reform;
                }
               if (this.flashTimer <= 0 && !this.isProphetBuffed) {
                    this.mat.emissive.setHex(0x992200);
                    this.mat.emissiveIntensity = 0.35 + Math.sin(Game.playTime * 20) * 0.12;
                }
                if (Game.frameCount % (AppSettings.useMobileLimits ? 8 : 5) === 0 && !AppSettings.isLow) {
                    let hp = Game.getParticle();
                    hp.spawn(this.x + MathUtils.randomRange(-8, 8), this.radius * 2.48, this.y + MathUtils.randomRange(-8, 8), SharedMat.spriteRed, 'trail');
                    hp.baseSize = 9; hp.vy = 30;
                }
                if (this.ringRecoverTimer <= 0) {
                    this.modelParts.ringPivot.visible = true;
                    this.modelParts.ringPivot.scale.setScalar(1.0);
                    if (this.flashTimer <= 0 && !this.isProphetBuffed) {
                        this.mat.emissive.setHex(defaultEmissive);
                        this.mat.emissiveIntensity = defaultIntensity;
                    }
                }
            } else {
                this.modelParts.ringPivot.visible = true;
                this.modelParts.ringPivot.scale.setScalar(1.0 + Math.sin(t * 5.0) * 0.03);
                this.modelParts.ringPivot.rotation.x = 0.26 + Math.sin(t * 2.1) * 0.08;
                this.modelParts.ringPivot.rotation.z = 0.20 + Math.cos(t * 1.7) * 0.08;
                this.modelParts.fireRingMat.color.setHex(0xff1a1a);
                this.modelParts.fireRingMat.opacity = 0.90;
                this.modelParts.fireRingCoreMat.color.setHex(0xff3318);
                this.modelParts.ringGlowMat.opacity = 0.45 + Math.sin(t * 6.0) * 0.08;
                let bs = this.baseModelSize || 15;
                this.modelParts.ringGlow.scale.set(bs * 3.8, bs * 2.0, 1);
            }
        }

        if (this.type === 'fire_demon' && this.modelParts && this.modelParts.core) {
            let bs = this.baseModelSize || 14;
            if (this.coreExposedTimer > 0) this.coreExposedTimer = Math.max(0, this.coreExposedTimer - dt);
            let isExposed = (this.telegraphTimer > 0 || this.coreExposedTimer > 0);
            let rotSpd = isExposed ? 14.0 : 3.2;
            this.modelParts.core.rotation.x += dt * rotSpd;
            this.modelParts.core.rotation.y += dt * (rotSpd * 1.3);

            if (isExposed) {
                let openAmt = 0;
                let coreGrow = 0;
                if (this.telegraphTimer > 0) {

                    let chargeProg = Math.min(1.0, Math.max(0, 1.0 - (this.telegraphTimer / (this.telegraphMax || 0.70))));
                    openAmt = Math.min(1.0, chargeProg * 1.35);
                    coreGrow = chargeProg;
                    this.demonChargeScale = 1.0 + chargeProg * 0.28;
                } else {

                    openAmt = Math.min(1.0, this.coreExposedTimer / 0.45);
                    coreGrow = openAmt * 0.35;
                    this.demonChargeScale = 1.0 + openAmt * 0.22;
                }

                if (this.modelParts.cageL) this.modelParts.cageL.rotation.y = -openAmt * 1.15;
                if (this.modelParts.cageR) this.modelParts.cageR.rotation.y = openAmt * 1.15;

                let pulse = Math.sin(Game.playTime * 35) * 0.08 * openAmt;
                let cScale = bs * (0.44 + coreGrow * 0.68 + pulse);
                this.modelParts.core.scale.setScalar(cScale);
                this.modelParts.core.position.z = bs * (0.32 * coreGrow);

                if (this.modelParts.coreGlow) {
                    this.modelParts.coreGlow.visible = true;
                    let gs = bs * (2.6 + coreGrow * 2.2 + Math.sin(Game.playTime * 30) * 0.5);
                    this.modelParts.coreGlow.scale.set(gs, gs, 1);
                }
                if (this.flashTimer <= 0 && !this.isProphetBuffed) {
                    this.mat.emissive.setHex(0x991b00);
                    this.mat.emissiveIntensity = 0.28 + openAmt * 0.42;
                }
            } else {
                this.demonChargeScale = 1.0;
                if (this.modelParts.cageL) this.modelParts.cageL.rotation.y = 0;
                if (this.modelParts.cageR) this.modelParts.cageR.rotation.y = 0;
                this.modelParts.core.scale.setScalar(bs * 0.44);
                this.modelParts.core.position.z = 0;
                if (this.modelParts.coreGlow) this.modelParts.coreGlow.visible = false;
                if (this.flashTimer <= 0 && !this.isProphetBuffed && this.slowedTimer <= 0) {
                    this.mat.emissive.setHex(defaultEmissive);
                    this.mat.emissiveIntensity = defaultIntensity;
                }
            }
        }

        if (this.type === 'crystal' && !this.isBossNode) {
            const triggerDistSq = 100 * 100;
            const fuseDuration = 1.35;
            let distSq = (Game.player && !Game.player.dead) ? MathUtils.distanceSq(this, Game.player) : 999999;

            if (!this.crystalTriggered && distSq <= triggerDistSq) {
                this.crystalTriggered = true;
                this.crystalFuseTimer = fuseDuration;
                AudioEngine.playHover();
                if (!AppSettings.isLow) {
                    for (let k = 0; k < 6; k++) Game.getParticle().spawn(this.x, 18, this.y, SharedMat.spritePink, 'spark');
                }
            }

            let baseH = this.radius * 1.8;
            if (this.crystalTriggered) {
                this.crystalFuseTimer -= dt;
                let fuseProg = Math.min(1.0, 1.0 - Math.max(0, this.crystalFuseTimer) / fuseDuration);
                let spinSpeed = 12.0 + fuseProg * 30.0;
                this.modelParts.ring.rotation.x += dt * spinSpeed * 1.15;
                this.modelParts.ring.rotation.y += dt * spinSpeed * 0.90;
                this.modelParts.ring.rotation.z += dt * spinSpeed * 0.60;
                this.modelParts.gem.rotation.y -= dt * spinSpeed * 1.25;

                let tremor = Math.sin(Game.playTime * 68) * (1.2 + fuseProg * 2.8);
                let hoverY = baseH + 7.0 + fuseProg * 9.0 + Math.sin(Game.playTime * 42) * 2.2;
                this.modelParts.gem.position.set(tremor * 0.6, hoverY, -tremor * 0.5);
                this.modelParts.ring.position.set(0, hoverY, 0);

                let pulseScale = 1.0 + fuseProg * 0.28 + Math.sin(Game.playTime * 48) * 0.08 * fuseProg;
                this.modelParts.ring.scale.set(this.radius * 1.5 * pulseScale, this.radius * 1.5 * pulseScale, this.radius * (0.20 + fuseProg * 0.12));
                this.mat.emissiveIntensity = isCustEnemyTex
                    ? (0.55 + fuseProg * 1.35 + Math.sin(Game.playTime * 46) * 0.35)
                    : (1.8 + fuseProg * 3.8 + Math.sin(Game.playTime * 46) * 1.2);

                if (this.modelParts.dangerRing) {
                    this.modelParts.dangerRing.visible = true;
                    let rScale = 98 * (0.35 + 0.65 * Math.min(1.0, fuseProg * 2.2)) + Math.sin(Game.playTime * 42) * 2.5;
                    this.modelParts.dangerRing.scale.set(rScale, rScale, 1);
                    this.modelParts.dangerRing.rotation.z += dt * (4 + fuseProg * 12);
                }

                if (!AppSettings.isLow && Game.frameCount % (fuseProg > 0.55 ? 2 : 5) === 0) {
                    let sp = Game.getParticle();
                    sp.spawn(this.x + MathUtils.randomRange(-14, 14), 16, this.y + MathUtils.randomRange(-14, 14), SharedMat.spritePink, 'spark');
                    sp.vy = 75 + fuseProg * 80;
                }

                if (this.crystalFuseTimer <= 0) {
                    this.stats.hp = 0;
                    this.dead = true;
                }
            } else {
                this.modelParts.ring.rotation.x += dt * 1.1;
                this.modelParts.gem.rotation.y -= dt * 1.1;
                let hoverOffset = Math.sin(Game.playTime * 3 + this.thinkOffset) * 1.5;
                this.modelParts.gem.position.set(0, baseH + hoverOffset, 0);
                this.modelParts.ring.position.set(0, baseH + hoverOffset, 0);
                this.mat.emissiveIntensity = isCustEnemyTex
                    ? (0.35 + Math.sin(Game.playTime * 4 + this.thinkOffset) * 0.10)
                    : (1.0 + Math.sin(Game.playTime * 4 + this.thinkOffset) * 0.2);
                if (this.modelParts.dangerRing) this.modelParts.dangerRing.visible = false;
            }
            this.mesh.updateMatrix();
        }

        let slimeFusingPartner = null;
        if (this.type === 'slime' || this.type === 'slime_mini') {
            let bs = this.baseModelSize || this.radius;
            if (this.type === 'slime_mini') {
                this.slimeAge = (this.slimeAge || 0) + dt;
                if (this.slimeAge >= 3.5) {
                    if (this.siblingSlime && this.siblingSlime.id === this._siblingSlimeId && this.siblingSlime.active && !this.siblingSlime.dead && !this.siblingSlime._absorbedByFusion && this.siblingSlime.type === 'slime_mini') {
                        slimeFusingPartner = this.siblingSlime;
                    } else {
                        this.siblingSlime = null;
                        this._siblingSlimeId = null;
                        this._slimeScanCd = (this._slimeScanCd || 0) - dt;
                        if (this._slimeScanCd <= 0) {
                            this._slimeScanCd = 0.25;
                            let minPSq = 480 * 480;
                            const nearSlimes = Game.enemyGrid ? Game.enemyGrid.findNearby(this, 480) : Game.enemies;
                            for (let i = 0, sLen = nearSlimes.length; i < sLen; i++) {
                                let other = nearSlimes[i];
                                if (other && other !== this && other.active && !other.dead && !other._absorbedByFusion && other.type === 'slime_mini' && (other.slimeAge || 0) >= 3.5) {
                                    let dSq = MathUtils.distanceSq(this, other);
                                    if (dSq < minPSq) { minPSq = dSq; slimeFusingPartner = other; }
                                }
                            }
                            if (slimeFusingPartner) {
                                this.siblingSlime = slimeFusingPartner;
                                this._siblingSlimeId = slimeFusingPartner.id;
                            }
                        }
                    }
                }
            }
            if (this.modelParts && this.modelParts.body && this.speed > 0) {
                let pulseRate = slimeFusingPartner ? 28 : 12;
                let throb = Math.sin(Game.playTime * pulseRate + this.thinkOffset);
                this.modelParts.body.scale.y = (bs * 0.8) + (throb * bs * (slimeFusingPartner ? 0.30 : 0.20));
                this.modelParts.body.scale.x = (bs * 1.5) - (throb * bs * 0.15);
                this.modelParts.body.scale.z = (bs * 1.5) - (throb * bs * 0.15);
                if (slimeFusingPartner && this.flashTimer <= 0) {
                    this.mat.emissive.setHex(throb > 0 ? 0xff33ff : 0x9900ff);
                    this.mat.emissiveIntensity = 0.85 + Math.abs(throb) * 0.65;
                }
            }
        }

        if (this.slowedTimer > 0) this.slowedTimer -= dt;
        if (this.slowedTimer > 0) {
            this.speed = this.baseSpeed * (this.slowMult !== undefined ? this.slowMult : 0.5);
            this._wasSlowed = true;
            if (!this.isProphetBuffed && this.flashTimer <= 0) {
                let glowColor = this.slowType === 'blue' ? 0x024488 : 0x0f5c28;
                for (let i = 0; i < this.flashMats.length; i++) {
                    this.flashMats[i].emissive.setHex(glowColor);
                    this.flashMats[i].emissiveIntensity = this.isGolden ? 1.65 : 0.28;
                }
            }
            if (this.slowType === 'blue' && Game.frameCount % 5 === 0) {
                Game.getParticle().spawn(this.x, 2, this.y, SharedMat.spriteBlue, 'dust');
            }
        } else {
            this.slowMult = undefined;
            if (!this.isProphetBuffed) this.speed = this.baseSpeed;
            if (this._wasSlowed) {
                this._wasSlowed = false;
                if (!this.isProphetBuffed && this.flashTimer <= 0) {
                    for (let i = 0; i < this.flashMats.length; i++) {
                        this.flashMats[i].emissive.setHex(defaultEmissive);
                        this.flashMats[i].emissiveIntensity = defaultIntensity;
                    }
                }
            }
            this.slowType = null;
        }
        if (this.permafrostTimer > 0) this.permafrostTimer -= dt;
        if (this.permafrostTimer > 0) {
            this.speed *= 0.80;
            this._wasPermafrost = true;
            if (this.slowedTimer <= 0 && !this.isProphetBuffed && this.flashTimer <= 0) {
                for (let i = 0; i < this.flashMats.length; i++) {
                    this.flashMats[i].emissive.setHex(0x024488);
                    this.flashMats[i].emissiveIntensity = this.isGolden ? 1.65 : 0.30;
                }
            }
            if (Game.frameCount % 8 === 0 && !AppSettings.useMobileLimits) {
                Game.getParticle().spawn(this.x, 4, this.y, SharedMat.spriteBlue, 'dust');
            }
        } else if (this._wasPermafrost) {
            this._wasPermafrost = false;
            if (this.slowedTimer <= 0 && !this.isProphetBuffed && this.flashTimer <= 0) {
                for (let i = 0; i < this.flashMats.length; i++) {
                    this.flashMats[i].emissive.setHex(defaultEmissive);
                    this.flashMats[i].emissiveIntensity = defaultIntensity;
                }
            }
        }
        let aura = Game.getAuraAt(this.x, this.y);
        if (aura === 'blue') this.speed *= 0.6;
        if (this.heraldBuffTimer > 0) this.speed *= 1.25;
       if (aura === 'green' && !this.dead && this.type !== 'crystal' && !(this.type === 'ring_walker' && (this.ringRecoverTimer || 0) <= 0)) {
            let healAmount = this.stats.maxHp * 0.025 * dt;
            this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + healAmount);
            if (this.auraHealTimer === undefined) this.auraHealTimer = 0;
            this.auraHealTimer += dt;
            if (this.auraHealTimer >= 1.0 && this.stats.hp < this.stats.maxHp) {
                this.auraHealTimer = 0;
                Game.getFloatingText().spawn(this.x, this.y + 20, `+${Math.max(1, Math.floor(this.stats.maxHp * 0.025))}`, '#66ff33', 15);
                Game.getParticle().spawn(this.x, 20, this.y, SharedMat.spriteGreen, 'spark');
            }
        }
        if (this.fireDebuffTimer > 0) this.fireDebuffTimer -= dt;
        if (this.prismaticMarkTimer > 0) this.prismaticMarkTimer -= dt;
        if (this.totemVulnTimer > 0) this.totemVulnTimer = Math.max(0, this.totemVulnTimer - dt);

        if ((this.solarBurnTimer > 0 || this.obeliskBurnTimer > 0 || (this.burnInstances && this.burnInstances.length > 0)) && !this.dead && this.type !== 'crystal' && !this.isPursuer) {
            let totalBurnDps = 0;
            if (this.solarBurnTimer > 0) { this.solarBurnTimer -= dt; totalBurnDps += (this.solarBurnDps || 2); }
            if (this.obeliskBurnTimer > 0) { this.obeliskBurnTimer -= dt; totalBurnDps += (this.obeliskBurnDps || 2); }
            if (this.burnInstances && this.burnInstances.length > 0) {
                for (let i = this.burnInstances.length - 1; i >= 0; i--) {
                    let b = this.burnInstances[i];
                    b.timer -= dt;
                    if (b.timer <= 0) {
                        this.burnInstances.splice(i, 1);
                    } else {
                        totalBurnDps += b.dps;
                    }
                }
            }
            this.solarBurnTick = (this.solarBurnTick || 0) + dt;
            if (this.solarBurnTick >= 0.5) {
                this.solarBurnTick -= 0.5;
                let burnDmg = totalBurnDps * 0.5;
                if (Game.matchStats) Game.matchStats.dmgDealt += burnDmg;
                this.takeDamage(burnDmg, 'solar_burn', false, false);
                if (!AppSettings.isLow) {
                    let p = Game.getParticle();
                    p.spawn(this.x + MathUtils.randomRange(-6, 6), 18, this.y + MathUtils.randomRange(-6, 6), Math.random() > 0.4 ? SharedMat.spriteYellow : SharedMat.spriteRed, 'flame');
                    p.baseSize = 14; p.vy = 45;
                }
                if (this.dead) return;
            }
        }
        this.syncElementalRim();

        if (this.infected && Game.frameCount % 10 === 0 && !AppSettings.useMobileLimits) Game.getParticle().spawn(this.x, 20, this.y, SharedMat.spriteGreen, 'trail');
        if (this.type === 'crystal') {
            if (this.isBossNode && this.modelParts) {
                if (this.modelParts.ring) this.modelParts.ring.rotation.z += dt * 3.8;
                if (this.modelParts.gem) {
                    this.modelParts.gem.rotation.y += dt * 2.4;
                    this.modelParts.gem.position.y = (this.baseModelSize || 12) * 1.8 + Math.sin(Game.playTime * 4.5 + (this.animPhase || 0)) * 3.5;
                }
                let boss = this.bossRef;
                if (boss && !boss.dead && !boss.isDying && boss.staggerTimer <= 0 && Game.player && !Game.player.dead && Game.state === 'PLAYING') {
                    if (this.bossNodeKind === 'pylon') {
                        // Cristallo di Gelo (Boss Blu): torretta glaciale/arcana che spara dardi periodici
                        if (this.nodeActionTimer === undefined) this.nodeActionTimer = 2.6 + Math.random() * 1.2;
                        this.nodeActionTimer -= dt;
                        if (this.nodeActionTimer <= 0) {
                            this.nodeActionTimer = boss.isEnraged ? 3.8 : 4.5;
                            let ang = Math.atan2(Game.player.y - this.y, Game.player.x - this.x);
                            Game.getProjectile().spawn(this.x, this.y, ang, boss.isEnraged ? 255 : 225, boss.stats.maxDmg * 0.48, 'enemy', 'enemy_bolt', false, false, boss);
                            Game.getParticle().spawn(this.x, 22, this.y, SharedMat.spriteBlue, 'spark');
                            AudioEngine.playShoot('enemy_bolt');
                        }
                    } else if (this.bossNodeKind === 'cocoon') {
                        // Bozzolo Simbiotico (Boss Verde): se ignorato a lungo, si schiude generando covata dell'alveare
                        if (this.nodeActionTimer === undefined) this.nodeActionTimer = 9.5 + Math.random() * 2.5;
                        this.nodeActionTimer -= dt;
                        if (this.nodeActionTimer <= 0) {
                            this.nodeActionTimer = boss.isEnraged ? 9.5 : 12.0;
                            let activeM = 0;
                            for (let k = 0; k < Game.enemies.length; k++) {
                                let ek = Game.enemies[k];
                                if (ek && !ek.dead && !ek.isBoss && !ek.isBossNode) activeM++;
                            }
                            if (activeM < 3) {
                                let hatch = Game.getEnemy();
                                if (hatch) {
                                    hatch.spawn(this.x, this.y, Math.random() < 0.55 ? 'slime_mini' : 'leaper', boss.level, true);
                                    hatch.isBossMinion = true;
                                    hatch.bossMinionElement = 'green';
                                    hatch.stats.maxHp = Math.max(18, Math.floor(hatch.stats.maxHp * 0.72));
                                    hatch.stats.hp = hatch.stats.maxHp;
                                    Game.enemies.push(hatch);
                                    Game.enemyGrid.insert(hatch);
                                    Game.floorMaxKills++;
                                    let hNova = Game.getParticle();
                                    hNova.spawn(this.x, 16, this.y, SharedMat.spriteGreen, 'nova');
                                    hNova.baseSize = 75;
                                }
                            }
                        }
                    }
                }
                this.syncFakeShadow(0);
                this.mesh.updateMatrix();
            }
            return;
        }

        // Profeta della Forgia (Boss Rosso): lancia braci periodiche mentre alimenta lo scudo del Boss
        if (this.type === 'dark_prophet' && this.isBossNode && this.bossNodeKind === 'prophet') {
            let boss = this.bossRef;
            if (boss && !boss.dead && !boss.isDying && boss.staggerTimer <= 0 && Game.player && !Game.player.dead && Game.state === 'PLAYING') {
                if (this.nodeActionTimer === undefined) this.nodeActionTimer = 2.6 + Math.random() * 1.4;
                this.nodeActionTimer -= dt;
                if (this.nodeActionTimer <= 0) {
                    this.nodeActionTimer = boss.isEnraged ? 3.8 : 4.5;
                    let ang = Math.atan2(Game.player.y - this.y, Game.player.x - this.x);
                    Game.getProjectile().spawn(this.x, this.y, ang, boss.isEnraged ? 215 : 190, boss.stats.maxDmg * 0.48, 'enemy', 'enemy_fireball', false, false, boss);
                    Game.getParticle().spawn(this.x, 22, this.y, SharedMat.spriteRed, 'flame');
                    AudioEngine.playShoot('enemy_fireball');
                }
            }
        }

        if (this.clubRecoveryTimer > 0) {
            this.clubRecoveryTimer -= dt;
            let recElapsed = 0.48 - Math.max(0, this.clubRecoveryTimer);
            if (recElapsed < 0.18) {
                let settle = Math.sin((recElapsed / 0.18) * Math.PI) * 0.10;
                if (this.modelParts && this.modelParts.armR) this.modelParts.armR.rotation.x = 1.15 - settle;
                if (this.modelParts && this.modelParts.armL) this.modelParts.armL.rotation.x = 0.40 - settle * 0.4;
                this.mesh.rotation.x = 0.28 - settle * 0.25;
            } else {
                let u = Math.min(1.0, (recElapsed - 0.18) / 0.30);
                let k = 1.0 - (u * u * (3.0 - 2.0 * u));
                if (this.modelParts && this.modelParts.armR) this.modelParts.armR.rotation.x = 1.15 * k;
                if (this.modelParts && this.modelParts.armL) this.modelParts.armL.rotation.x = 0.40 * k;
                this.mesh.rotation.x = 0.28 * k;
            }
            if (this.clubRecoveryTimer <= 0) {
                this.mesh.rotation.x = 0;
                if (this.modelParts && this.modelParts.armR) this.modelParts.armR.rotation.x = 0;
                if (this.modelParts && this.modelParts.armL) this.modelParts.armL.rotation.x = 0;
            }
            this.syncFakeShadow(0);
            this.mesh.updateMatrix();
            return;
        }

        if (this.attackSwingTimer > 0) {
            this.attackSwingTimer -= dt;
            if (this.attackSwingTimer <= 0) {
                if (this.type === 'pursuer' && this.modelParts) {
                    const rp = this.modelParts.restPose || { rx: 0, ry: 0, rz: 0 };
                    if (this.modelParts.weaponGroup) this.modelParts.weaponGroup.rotation.set(rp.rx, rp.ry, rp.rz);
                    if (this.modelParts.body) this.modelParts.body.rotation.y = 0;
                } else {
                    if (this.modelParts && this.modelParts.armR) this.modelParts.armR.rotation.x = 0;
                    if (this.modelParts && this.modelParts.armL) this.modelParts.armL.rotation.x = 0;
                }
                if (this.type !== 'goblin') this.mesh.rotation.x = 0;
            } else {
                let swingProg = Math.min(1.0, Math.max(0, 1.0 - (this.attackSwingTimer / 0.28)));
                if (this.type === 'pursuer' && this.modelParts) {
                    const rp = this.modelParts.restPose || { rx: 0, ry: 0, rz: 0 };
                    let sWave = Math.sin(swingProg * Math.PI);
                    if (this.modelParts.weaponGroup) this.modelParts.weaponGroup.rotation.x = rp.rx + sWave * 0.95;
                    if (this.modelParts.body) this.modelParts.body.rotation.y = sWave * 0.25;
                } else {
                    let swingAngle = -1.6 + Math.sin(swingProg * Math.PI) * 2.8;
                    if (this.modelParts.armR) this.modelParts.armR.rotation.x = swingAngle;
                    if (this.modelParts.armL) this.modelParts.armL.rotation.x = swingAngle * 0.5;
                    if (this.type !== 'goblin') this.mesh.rotation.x = Math.sin(swingProg * Math.PI) * 0.35;
                }
            }
       } else if (this.modelParts.armL && this.modelParts.armR && this.type !== 'pyromancer' && this.type !== 'trapper' && this.type !== 'skeleton_archer' && this.speed > 0 && this.state !== 'leaping' && this.telegraphTimer <= 0 && this.flameStreamTimer <= 0) {
            this.modelParts.armL.rotation.x = Game.animArm;
            this.modelParts.armR.rotation.x = -Game.animArm;
        }

        if ((Game.frameCount + this.thinkOffset) % 5 === 0) {
            let target = Game.player; let closestDecoy = null; let minDistSq = Infinity;
            for (let i = 0, len = Game.decoys.length; i < len; i++) {
                let d = Game.decoys[i]; if (!d.active) continue;
                let distSq = MathUtils.distanceSq(this, d);
                if (distSq < minDistSq) { minDistSq = distSq; closestDecoy = d; }
            }
            if (closestDecoy) {
                const effectiveRangeSq = closestDecoy.tauntRadius ? Math.max(this.aggroRangeSq, closestDecoy.tauntRadius * closestDecoy.tauntRadius) : this.aggroRangeSq;
                if (minDistSq < effectiveRangeSq) target = closestDecoy;
            }

            let dx = target.x - this.x; let dy = target.y - this.y;
            this.distToTargetSq = dx * dx + dy * dy;
            this.angle = Math.atan2(dy, dx);
            this.isTargetingPlayer = (target === Game.player);
            this.moveX = Math.cos(this.angle);
            this.moveY = Math.sin(this.angle);

            if (this.type === 'dark_prophet' && this.isBossNode) {
                // Profeta del Boss Fuoco: collegato via tether scudo del Boss (non applica isProphetBuffed al 95%!)
                if (this.buffTargets && this.buffTargets.length > 0) {
                    for (let i = 0; i < this.buffTargets.length; i++) {
                        if (this.buffTargets[i]) this.buffTargets[i].isProphetBuffed = false;
                    }
                    this.buffTargets.length = 0;
                }
                let bRef = this.bossRef;
                if (bRef && !bRef.dead && !bRef.isDying) {
                    let bdx = bRef.x - this.x;
                    let bdy = bRef.y - this.y;
                    let bDist = Math.hypot(bdx, bdy) || 1;
                    if (bDist > 290) {
                        this.moveX = bdx / bDist;
                        this.moveY = bdy / bDist;
                    } else if (this.distToTargetSq < 165 * 165) {
                        this.moveX = -this.moveX;
                        this.moveY = -this.moveY;
                    } else if (bDist < 160) {
                        this.moveX = -bdx / bDist;
                        this.moveY = -bdy / bDist;
                    } else {
                        let orbDir = (this.thinkOffset % 2 === 0) ? 1 : -1;
                        this.moveX = (-bdy / bDist) * orbDir * 0.65;
                        this.moveY = (bdx / bDist) * orbDir * 0.65;
                    }
                } else {
                    this.moveX = 0;
                    this.moveY = 0;
                }
            } else if (this.type === 'dark_prophet') {
                const BEAM_ACQUIRE_RANGE = 380;
                const BEAM_ACQUIRE_SQ = BEAM_ACQUIRE_RANGE * BEAM_ACQUIRE_RANGE;
                const BEAM_MAX_RANGE_SQ = 520 * 520;
                const getTargetPriority = (ent) => {
                    if (!ent || ent.dead || ent.isDying || !ent.active || ent.type === 'dark_prophet' || ent.type === 'crystal' || ent.isEssencePod) return 0;
                    if (ent.isBoss || ent.isMegaElite) return 4;
                    if (ent.type === 'crate' || ent.type === 'urn') return 1;
                    if (ent.type === 'goblin') return 2;
                    return 3;
                };

                for (let i = this.buffTargets.length - 1; i >= 0; i--) {
                    let tEnt = this.buffTargets[i];
                    if (!tEnt.active || tEnt.dead || tEnt.isDying || MathUtils.distanceSq(this, tEnt) > BEAM_MAX_RANGE_SQ) {
                        let isStillBuffed = false;
                        for (let j = 0; j < Game.enemies.length; j++) {
                            let otherP = Game.enemies[j];
                            if (otherP !== this && otherP.type === 'dark_prophet' && !otherP.dead && otherP.buffTargets.includes(tEnt)) { isStillBuffed = true; break; }
                        }
                        tEnt.isProphetBuffed = isStillBuffed;
                        this.buffTargets[i] = this.buffTargets[this.buffTargets.length - 1];
                        this.buffTargets.pop();
                    }
                }

                const linkCap = Math.min(3, this.maxLinks || 1);
                while (this.buffTargets.length > linkCap) {
                    let excess = this.buffTargets.pop();
                    if (excess) excess.isProphetBuffed = false;
                }

                let nearbyP = Game.enemyGrid.findNearby(this, BEAM_ACQUIRE_RANGE);
                if (this.buffTargets.length >= linkCap) {
                    let lowestIdx = -1, lowestPrio = 99;
                    for (let i = 0; i < this.buffTargets.length; i++) {
                        let p = getTargetPriority(this.buffTargets[i]);
                        if (p < lowestPrio) { lowestPrio = p; lowestIdx = i; }
                    }
                    if (lowestPrio < 4) {
                        let hasBetter = false;
                        for (let i = 0; i < nearbyP.length; i++) {
                            let e = nearbyP[i];
                            if (!e.isProphetBuffed && getTargetPriority(e) > lowestPrio && MathUtils.distanceSq(this, e) <= BEAM_ACQUIRE_SQ) { hasBetter = true; break; }
                        }
                        if (hasBetter && lowestIdx !== -1) {
                            let dropped = this.buffTargets[lowestIdx];
                            dropped.isProphetBuffed = false;
                            this.buffTargets[lowestIdx] = this.buffTargets[this.buffTargets.length - 1];
                            this.buffTargets.pop();
                        }
                    }
                }

                for (let prio = 4; prio >= 1 && this.buffTargets.length < linkCap; prio--) {
                    for (let i = 0; i < nearbyP.length && this.buffTargets.length < linkCap; i++) {
                        let e = nearbyP[i];
                        if (getTargetPriority(e) === prio && !e.isProphetBuffed && !this.buffTargets.includes(e) && MathUtils.distanceSq(this, e) <= BEAM_ACQUIRE_SQ) {
                            this.buffTargets.push(e);
                            e.isProphetBuffed = true;

                        }
                    }
                }

                if (this.distToTargetSq < 260 * 260) {
                    this.moveX = -this.moveX; this.moveY = -this.moveY;
                } else if (this.buffTargets.length > 0) {
                    let pTarget = this.buffTargets[0];
                    if (MathUtils.distanceSq(this, pTarget) > 340 * 340) {
                        let a = Math.atan2(pTarget.y - this.y, pTarget.x - this.x);
                        this.moveX = Math.cos(a); this.moveY = Math.sin(a);
                    } else { this.moveX = 0; this.moveY = 0; }
                } else {
                    this.moveX = -this.moveX; this.moveY = -this.moveY;
                }
            } else if (this.type === 'trapper' && this.telegraphTimer <= 0) {

                if (!this.orbitDir) this.orbitDir = (this.thinkOffset % 2 === 0) ? 1 : -1;
                if (this.attackCooldown > 0 || this.distToTargetSq < 220 * 220) {
                    let awayAngle = this.angle + Math.PI;
                    if (this.distToTargetSq < 380 * 380) {
                        // Scappa allontanandosi in diagonale per non chiudersi da solo negli angoli
                        let fleeAng = awayAngle + (this.orbitDir * 0.42);
                        this.moveX = Math.cos(fleeAng);
                        this.moveY = Math.sin(fleeAng);
                    } else {

                        let kiteAng = this.angle + (Math.PI * 0.55 * this.orbitDir);
                        this.moveX = Math.cos(kiteAng);
                        this.moveY = Math.sin(kiteAng);
                    }
                }
            } else if (this.type === 'mage' && this.telegraphTimer <= 0 && this.blinkAnimTimer <= 0 && this.attackCooldown > 0) {
                if (!this.orbitDir) this.orbitDir = (this.thinkOffset % 2 === 0) ? 1 : -1;
                if (this.distToTargetSq < 210 * 210) {
                    let fleeAng = this.angle + Math.PI + (this.orbitDir * 0.45);
                    this.moveX = Math.cos(fleeAng);
                    this.moveY = Math.sin(fleeAng);
                } else if (this.distToTargetSq <= this.attackRangeSq) {
                    let kiteAng = this.angle + (Math.PI * 0.5 * this.orbitDir);
                    this.moveX = Math.cos(kiteAng);
                    this.moveY = Math.sin(kiteAng);
                }
            }

            let sepX = 0, sepY = 0;
            let checkRadius = this.radius * 2.5;
            let nearby = Game.enemyGrid.findNearby(this, checkRadius);
            for (let i = 0; i < nearby.length; i++) {
                let o = nearby[i];
                if (o.dead || o.type === 'crystal') continue;
                // Evita che i due mini-slime in fase di rifusione si respingano a vicenda
                if (this.type === 'slime_mini' && o.type === 'slime_mini' && (this.slimeAge || 0) >= 3.5) continue;
                let difX = this.x - o.x, difY = this.y - o.y;
                let dSq = difX * difX + difY * difY;
                if (dSq > 0.01 && dSq < checkRadius * checkRadius) {
                    let dist = Math.sqrt(dSq);
                    let pushForce = (checkRadius - dist) / checkRadius;
                    sepX += (difX / dist) * pushForce;
                    sepY += (difY / dist) * pushForce;
                }
            }

            if (!this.orbitDir) this.orbitDir = (this.thinkOffset % 2 === 0) ? 1 : -1;
            if (this.moveX !== 0 || this.moveY !== 0) {
                let currentDirAngle = Math.atan2(this.moveY, this.moveX);
                let probeNear = this.radius + 14;
                let probeFar = Math.max(this.radius * 2.4, 38);

                if (!this._isRayClear(currentDirAngle, probeNear, probeFar)) {
                    let chosenAngle = null;
                    for (let f = 0; f < ENEMY_STEER_FAN_ANGLES.length; f++) {
                        let aPref = currentDirAngle + ENEMY_STEER_FAN_ANGLES[f] * this.orbitDir;
                        let aAlt  = currentDirAngle - ENEMY_STEER_FAN_ANGLES[f] * this.orbitDir;
                        if (this._isRayClear(aPref, probeNear, probeFar)) { chosenAngle = aPref; break; }
                        else if (this._isRayClear(aAlt, probeNear, probeFar)) { chosenAngle = aAlt; this.orbitDir = -this.orbitDir; break; }
                    }
                    if (chosenAngle !== null) {
                        this.moveX = Math.cos(chosenAngle); this.moveY = Math.sin(chosenAngle);
                    } else {
                        let escapeAngle = currentDirAngle + (Math.PI * 0.75) * this.orbitDir;
                        this.moveX = Math.cos(escapeAngle); this.moveY = Math.sin(escapeAngle);
                    }
                }
            }

            let rawX = this.moveX + (sepX * 1.6);
            let rawY = this.moveY + (sepY * 1.6);
            let rawMag = Math.sqrt(rawX * rawX + rawY * rawY);
            if (rawMag > 0) { rawX /= rawMag; rawY /= rawMag; }

            if (this._smoothMoveX === undefined) {
                this._smoothMoveX = rawX; this._smoothMoveY = rawY;
            } else {
                this._smoothMoveX = this._smoothMoveX * 0.45 + rawX * 0.55;
                this._smoothMoveY = this._smoothMoveY * 0.45 + rawY * 0.55;
            }

            let mag = Math.sqrt(this._smoothMoveX * this._smoothMoveX + this._smoothMoveY * this._smoothMoveY);
            if (mag > 0) { this.moveX = this._smoothMoveX / mag; this.moveY = this._smoothMoveY / mag; }
            if (this.distToTargetSq > this.attackRangeSq) this.angle = Math.atan2(this.moveY, this.moveX);
        }

        if (this._lastAuraType !== aura) {
            this._lastAuraType = aura;
            if (aura) {
                this.auraRingMesh.visible = true; this.auraGlow.visible = true;
                let auraKey = (aura === 'blue' || aura === 'green' || aura === 'red') ? aura : 'corrupted';
                this.auraRingMesh.material = SharedMat['entAuraRing_' + auraKey];
                this.auraGlow.material = SharedMat['entAuraGlow_' + auraKey];
            } else {
                this.auraRingMesh.visible = false; this.auraGlow.visible = false;
            }
        }
        if (aura) {
            this.auraRingMesh.position.set(this.x, 0.5, this.y);
            this.auraRingMesh.rotation.z -= dt * 2;
            this.auraRingMesh.updateMatrix();
            this.auraGlow.position.set(this.x, 0.4, this.y);
            this.auraGlow.scale.set(this.radius * 6, 1, this.radius * 6);
            this.auraGlow.updateMatrix();
        }

        if (this.type === 'dark_prophet' && this.buffTargets) {
            for (let i = 0; i < 3; i++) {
                if (i < this.buffTargets.length && this.buffTargets[i] && !this.buffTargets[i].dead && !this.buffTargets[i].isDying && this.buffTargets[i].active) {
                    let target = this.buffTargets[i];
                    let dx = target.x - this.x; let dz = target.y - this.y;
                    let dist = Math.sqrt(dx * dx + dz * dz);
                    if (dist > 520) {
                        let isStillBuffed = false;
                        for (let j = 0; j < Game.enemies.length; j++) {
                            let otherP = Game.enemies[j];
                            if (otherP !== this && otherP.type === 'dark_prophet' && !otherP.dead && otherP.buffTargets.includes(target)) { isStillBuffed = true; break; }
                        }
                        target.isProphetBuffed = isStillBuffed;
                        this.buffTargets.splice(i, 1);
                        this.beams[i].visible = false; this.beamGlows[i].visible = false; this.targetShields[i].visible = false;
                        i--; continue;
                    }
                    let angle = Math.atan2(dz, dx);
                    this.beams[i].position.set(this.x + dx / 2, 10, this.y + dz / 2);
                    this.beams[i].scale.set(dist, 1.5, 1.5);
                    this.beams[i].rotation.y = -angle;
                    this.beams[i].updateMatrix(); this.beams[i].visible = true;

                    this.beamGlows[i].position.set(this.x + dx / 2, 10, this.y + dz / 2);
                    this.beamGlows[i].scale.set(dist, 5.0, 5.0);
                    this.beamGlows[i].rotation.y = -angle;
                    this.beamGlows[i].updateMatrix(); this.beamGlows[i].visible = true;

                    let shieldPulse = 1.0 + Math.sin(Game.playTime * 10) * 0.06;
                    let shieldSize = target.radius * 2.6 * shieldPulse;
                    this.targetShields[i].position.set(target.x, target.radius * 0.8, target.y);
                    this.targetShields[i].scale.set(shieldSize, shieldSize, shieldSize);
                    this.targetShields[i].rotation.y += dt * 2.0;
                    this.targetShields[i].rotation.z += dt * 1.5;
                    this.targetShields[i].updateMatrix(); this.targetShields[i].visible = true;

                    if (Game.player && !Game.player.dead && !Game.player.isDashing) {
                        if (!this.beamHitCooldown) this.beamHitCooldown = [0, 0, 0];
                        if (Game.playTime > this.beamHitCooldown[i]) {
                            let l2 = dist * dist;
                            if (l2 > 0) {
                                let t = Math.max(0, Math.min(1, ((Game.player.x - this.x) * dx + (Game.player.y - this.y) * dz) / l2));
                                let pdx = Game.player.x - (this.x + t * dx);
                                let pdy = Game.player.y - (this.y + t * dz);
                                if ((pdx * pdx + pdy * pdy) < (Game.player.radius + 12) ** 2) {
                                    if (Game.player.activeShieldTimer > 0) {
                                        Game.player.shieldAbsorbed++;
                                        if (Game.player.onShieldParry) Game.player.onShieldParry();
                                        Game.player.shieldFlashTimer = Math.max(Game.player.shieldFlashTimer || 0, 0.12);
                                        AudioEngine.playShieldAbsorb('projectile', Game.player.shieldAbsorbed);
                                        Game.getParticle().spawn(Game.player.x, 15, Game.player.y, SharedMat.spriteBlue, 'spark');
                                    } else {
                                        Game.player.takeDamage(this.stats.maxDmg * 0.35, this);
                                        Game.getParticle().spawn(Game.player.x, 15, Game.player.y, SharedMat.spriteWhite, 'spark');
                                    }
                                    this.beamHitCooldown[i] = Game.playTime + 0.2;
                                }
                            }
                        }
                    }
                } else {
                    this.beams[i].visible = false; this.beamGlows[i].visible = false; this.targetShields[i].visible = false;
                }
            }
        }

        if (this.type === 'slime_mini' && slimeFusingPartner) {
            let fdx = slimeFusingPartner.x - this.x;
            let fdy = slimeFusingPartner.y - this.y;
            let partnerAngle = Math.atan2(fdy, fdx);
            this.angle = partnerAngle;
            this.mesh.rotation.y = -partnerAngle + Math.PI / 2;

            if (this.slimeAge >= 5.0) {
                this.speed = this.baseSpeed * 1.35;
                this.move(Math.cos(partnerAngle), Math.sin(partnerAngle), dt);
                if (Game.frameCount % 6 === 0 && !AppSettings.isLow) {
                    Game.getParticle().spawn(this.x, 10, this.y, SharedMat.spritePink, 'trail');
                }
                let touchDist = this.radius + slimeFusingPartner.radius + 8;
                if ((fdx * fdx + fdy * fdy) <= touchDist * touchDist) {
                    let mx = (this.x + slimeFusingPartner.x) * 0.5;
                    let my = (this.y + slimeFusingPartner.y) * 0.5;

                    for (let p = 0; p < Game.enemies.length; p++) {
                        let pr = Game.enemies[p];
                        if (pr.type === 'dark_prophet' && !pr.dead && pr.buffTargets) {
                            let i1 = pr.buffTargets.indexOf(slimeFusingPartner);
                            if (i1 !== -1) pr.buffTargets.splice(i1, 1);
                            let i2 = pr.buffTargets.indexOf(this);
                            if (i2 !== -1) pr.buffTargets.splice(i2, 1);
                        }
                    }

                    slimeFusingPartner._absorbedByFusion = true;
                    slimeFusingPartner.dead = true;
                    slimeFusingPartner.isProphetBuffed = false;
                    slimeFusingPartner.hideAuras();
                    if (slimeFusingPartner.shadowMesh) slimeFusingPartner.shadowMesh.visible = false;
                    slimeFusingPartner.mesh.visible = false;

                    let savedLvl = this.level;
                    const wasBossMinion = this.isBossMinion;
                    const savedBossElem = this.bossMinionElement;
                    this.spawn(mx, my, 'slime', savedLvl, true);
                    this.isBossMinion = wasBossMinion;
                    this.bossMinionElement = savedBossElem;
                    this.baseSpeed *= 1.22;
                    this.speed = this.baseSpeed;
                    this.hitSquashTimer = 0.20;
                    Game.enemyGrid.updateClient(this);

                    let fNova = Game.getParticle();
                    fNova.spawn(mx, 16, my, SharedMat.spritePink, 'nova');
                    fNova.baseSize = 85;
                    for (let s = 0; s < 6; s++) Game.getParticle().spawn(mx, 16, my, SharedMat.spritePink, 'spark');
                    AudioEngine.playCollect();
                    return;
                }
                this.syncFakeShadow(0);
                this.mesh.updateMatrix();
                return;
            }
        }

        if (this.type === 'ring_walker' || this.type === 'skeleton_archer' || this.type === 'pyromancer' || (this.type === 'orc' && !this.isBerserk)) {
            let faceAngle = ((this.telegraphTimer > 0 || this.flameStreamTimer > 0) && this.lockedAttackAngle !== undefined) ? this.lockedAttackAngle : this.angle;
            this.mesh.rotation.y = -faceAngle + Math.PI / 2;
       } else if (this.type === 'goblin' || this.type === 'mage' || this.type === 'roller' || this.type === 'leaper' || this.type === 'orc' || this.type === 'fire_demon' || this.type === 'trapper' || this.type === 'pursuer' || this.type === 'boss' || this.type === 'slime' || this.type === 'slime_mini') {
            this.mesh.rotation.y = -this.angle + Math.PI / 2;
        } else if (this.type === 'golem') {
            let targetRot = -this.angle + Math.PI / 2;
            let diff = MathUtils.wrapAngle(targetRot - this.mesh.rotation.y);
            this.mesh.rotation.y = MathUtils.wrapAngle(this.mesh.rotation.y + diff * 0.5 * dt);
        }

        let cdRate = (this.heraldBuffTimer > 0) ? 1.25 : 1.0;
        if (this.attackCooldown > 0) this.attackCooldown -= dt * cdRate;
        if (this.type === 'leaper' && this.leapCooldown > 0) this.leapCooldown -= dt * cdRate;
        if (this.evadeCooldown > 0) this.evadeCooldown -= dt * cdRate;

        if (this.state === 'evading') {
            this.evadeTimer += dt;
            let prog = this.evadeTimer / 0.32;
            if (prog >= 1.0) {
                this.state = 'walk';
                this.mesh.position.y = 0;
                this.mesh.rotation.x = 0;
                this.attackCooldown = 0.05;
                if (this.type === 'skeleton_archer') {
                    this.archerLandTimer = 0.16;
                    this.resetSkeletonArcherPose(this.baseModelSize || 14);
                }
            } else {
                let arc = Math.sin(prog * Math.PI);
                let h = arc * 48;
                this.push(Math.cos(this.evadeAngle), Math.sin(this.evadeAngle), 390 * dt);
                if (Game.player) this.angle = Math.atan2(Game.player.y - this.y, Game.player.x - this.x);
                this.mesh.position.set(this.x, h, this.y);
                this.mesh.rotation.y = -this.angle + Math.PI / 2;
                this.mesh.rotation.x = -arc * 0.45;
                if (this.type === 'skeleton_archer' && this.modelParts && this.modelParts.bodyGroup) {
                    this.modelParts.bodyGroup.scale.set(1 - arc * 0.14, 1 + arc * 0.22, 1 - arc * 0.14);
                    this.modelParts.bodyGroup.rotation.x = arc * 0.18;
                }
                this.syncFakeShadow(h);
                this.mesh.updateMatrix();
                return;
            }
        }
        if (this.type === 'skeleton_archer' && this.state === 'walk' && this.telegraphTimer <= 0 && this.evadeCooldown <= 0 && Game.player && !Game.player.dead) {
            let dxP = this.x - Game.player.x, dyP = this.y - Game.player.y;
            if ((dxP * dxP + dyP * dyP) < 130 * 130) {
                this.state = 'evading';
                this.evadeTimer = 0;
                this.evadeCooldown = 4.0;
                this.evadeAngle = Math.atan2(dyP, dxP);
                this.archerReleaseTimer = 0;
                this.archerLandTimer = 0;
                this.resetSkeletonArcherPose(this.baseModelSize || 14);
                for (let d = 0; d < 3; d++) Game.getParticle().spawn(this.x, 4, this.y, SharedMat.spriteDust, 'dust');
                AudioEngine.playDash();
                return;
            }
        }

        if (this.type === 'pyromancer' && this.flameStreamTimer > 0) {
            this.flameStreamTimer -= dt;
            let bs = this.baseModelSize || 13;

            // 1. Redirezione ad angolo rallentato verso il giocatore (permette il counterplay girandogli attorno)
            if (Game.player && !Game.player.dead) {
                let targetAngle = Math.atan2(Game.player.y - this.y, Game.player.x - this.x);
                let diff = MathUtils.wrapAngle(targetAngle - this.lockedAttackAngle);

                let turnRate = 1.15 * (this.isProphetBuffed ? 1.35 : 1.0) * (aura === 'blue' ? 0.6 : 1.0) * (this.slowedTimer > 0 ? 0.55 : 1.0);
                let maxStep = turnRate * dt;
                if (Math.abs(diff) <= maxStep) this.lockedAttackAngle = targetAngle;
                else this.lockedAttackAngle += Math.sign(diff) * maxStep;
            }

            this.angle = this.lockedAttackAngle;
            this.mesh.rotation.y = -this.lockedAttackAngle + Math.PI / 2;
            this.mesh.position.y = Game.animFloat * 0.4;

            if (this.modelParts && this.modelParts.nozzleGroup) {
                let vibe = Math.sin(Game.playTime * 55) * 0.06;
                this.modelParts.nozzleGroup.position.set(0, bs * 2.85, bs * 0.26 + vibe * 1.2);
                this.modelParts.nozzleGroup.rotation.x = 0.06 + vibe * 0.4;
                if (this.modelParts.lowerJaw) this.modelParts.lowerJaw.rotation.x = 0.58 + vibe * 0.9;
                if (this.modelParts.upperHead) this.modelParts.upperHead.rotation.x = -0.15 + vibe * 0.4;
                if (this.modelParts.dorsalSpines) this.modelParts.dorsalSpines.rotation.z += dt * 6.0;
                if (this.modelParts.armL) { this.modelParts.armL.rotation.x = -0.75 + vibe; this.modelParts.armL.rotation.z = 0.18; }
                if (this.modelParts.armR) { this.modelParts.armR.rotation.x = -0.75 - vibe; this.modelParts.armR.rotation.z = -0.18; }
                if (this.modelParts.pilotCore) this.modelParts.pilotCore.rotation.z += dt * 20;
                if (this.modelParts.fireShield) {
                    this.modelParts.fireShield.visible = true;
                    this.modelParts.fireShield.rotation.y += dt * 4.5;
                    this.modelParts.fireShield.rotation.x += dt * 2.2;
                    let sPulse = 1.0 + Math.sin(Game.playTime * 25) * 0.05;
                    this.modelParts.fireShield.scale.setScalar(sPulse);
                }
                if (this.modelParts.pilotGlow) {
                    let gScale = bs * (3.4 + Math.sin(Game.playTime * 40) * 0.5);
                    this.modelParts.pilotGlow.scale.set(gScale, gScale, 1);
                }
            }

            let cosA = Math.cos(this.lockedAttackAngle);
            let sinA = Math.sin(this.lockedAttackAngle);
            let muzzleDist = this.radius * 1.25;
            let startX = this.x + cosA * muzzleDist;
            let startY = this.y + sinA * muzzleDist;

            let maxStreamLen = 235;
            let streamLen = maxStreamLen;
            for (let d = 20; d <= maxStreamLen; d += 20) {
                if (Game.map.isSolid(startX + cosA * d, startY + sinA * d, true)) {
                    streamLen = d;
                    break;
                }
            }

            // Progressione dell'onda di fuoco nei primi 0.18s (il danno avanza insieme alle particelle!)
            let streamTotalDur = this.isMegaElite ? 3.4 : (this.isElite ? 3.0 : 2.6);
            let elapsedStream = Math.max(0, streamTotalDur - this.flameStreamTimer);
            let streamFrontRatio = Math.min(1.0, elapsedStream / 0.18);

            if (Game.frameCount % (AppSettings.useMobileLimits ? 2 : 1) === 0) {
                let pCount = AppSettings.isLow ? 2 : (AppSettings.useMobileLimits ? 3 : 6);
                for (let i = 0; i < pCount; i++) {
                    let spread = MathUtils.randomRange(-0.10, 0.10);
                    let pAngle = this.lockedAttackAngle + spread;
                    let isCore = Math.abs(spread) < 0.045 && Math.random() > 0.45;
                    let pMat = isCore ? SharedMat.spriteYellow : SharedMat.spriteRed;

                    let p = Game.getParticle();
                    p.spawn(startX, 18 + MathUtils.randomRange(-3, 3), startY, pMat, 'flame', pAngle);

                    // Con attrito 2.5*dt e vita 0.36s, una particella percorre ~0.593 * (spd / 2.5):
                    // impostiamo spd in modo che il corpo visibile della fiamma arrivi esattamente a streamLen
                    let targetReach = streamLen * MathUtils.randomRange(0.94, 1.06);
                    let spd = (targetReach * 2.5) / 0.58;
                    p.vx = Math.cos(pAngle) * spd;
                    p.vz = Math.sin(pAngle) * spd;
                    p.vy = MathUtils.randomRange(-8, 14);
                    p.life = MathUtils.randomRange(0.34, 0.38);
                    p.maxLife = p.life;
                    p.baseSize = MathUtils.randomRange(18, 28);
                }
            }
            if (Game.frameCount % 8 === 0) AudioEngine.playShoot('flame');

            this.flameHitTick -= dt;
            let activeHitLen = streamLen * streamFrontRatio * 0.90;
            if (Game.player && !Game.player.dead && !Game.player.isDashing && activeHitLen > 12) {
                let relX = Game.player.x - startX;
                let relY = Game.player.y - startY;
                let proj = relX * cosA + relY * sinA;
                let perp = Math.abs(-relX * sinA + relY * cosA);
                let streamHalfWidth = 10 + Math.max(0, proj / maxStreamLen) * 14;

                if (proj >= -4 && proj <= activeHitLen + Game.player.radius * 0.5 && perp <= streamHalfWidth + Game.player.radius * 0.75) {
                    if (Game.player.activeShieldTimer > 0) {
                        Game.player.isHealingFromShield = true;
                        Game.player.shieldFlashTimer = Math.max(Game.player.shieldFlashTimer || 0, 0.08);
                        if (this.flameHitTick <= 0) {
                            this.flameHitTick = 0.22;
                            Game.player.shieldAbsorbed++;
                            if (Game.player.onShieldParry) Game.player.onShieldParry();
                            Game.getParticle().spawn(Game.player.x, 16, Game.player.y, SharedMat.spriteBlue, 'spark');
                        }
                    } else if (this.flameHitTick <= 0) {
                        this.flameHitTick = 0.20;
                        let buffMult = this.isProphetBuffed ? 1.75 : 1.0;
                        let tickDmg = MathUtils.randomRange(this.stats.minDmg, this.stats.maxDmg) * 0.34 * buffMult * (aura === 'red' ? 1.3 : 1.0);
                        Game.player.takeDamage(tickDmg, this);
                        Game.player.push(cosA, sinA, 7);
                        Game.getParticle().spawn(Game.player.x, 18, Game.player.y, SharedMat.spriteRed, 'flame');
                    }
                }
            }

            this.flamePoolTick += dt;
            if (this.flamePoolTick >= 0.65 && activeHitLen > 85) {
                this.flamePoolTick = 0;
                let dropDist = MathUtils.randomRange(70, activeHitLen * 0.88);
                let px = startX + cosA * dropDist;
                let py = startY + sinA * dropDist;
                if (!Game.map.isSolid(px, py)) {
                    Game.getHazard().spawn(px, py, 24, 2.2, this.stats.maxDmg * 0.45, 0xff3300, 'enemy_fire');
                }
            }

            if (this.flameStreamTimer <= 0) {
                if (this.modelParts && this.modelParts.nozzleGroup) {
                    this.modelParts.nozzleGroup.position.set(0, bs * 2.85, bs * 0.18);
                    this.modelParts.nozzleGroup.rotation.set(0, 0, 0);
                    this.modelParts.nozzleGroup.scale.set(1, 1, 1);
                    if (this.modelParts.lowerJaw) this.modelParts.lowerJaw.rotation.x = 0.06;
                    if (this.modelParts.upperHead) this.modelParts.upperHead.rotation.x = 0;
                    if (this.modelParts.dorsalSpines) this.modelParts.dorsalSpines.rotation.set(0, 0, 0);
                    if (this.modelParts.armL) this.modelParts.armL.rotation.set(0, 0, 0);
                    if (this.modelParts.armR) this.modelParts.armR.rotation.set(0, 0, 0);
                    if (this.modelParts.pilotGlow) {
                        this.modelParts.pilotGlow.scale.set(bs * 2.4, bs * 2.4, 1);
                    }
                }
                for (let i = 0; i < this.flashMats.length; i++) {
                    this.flashMats[i].emissive.setHex(defaultEmissive);
                    this.flashMats[i].emissiveIntensity = defaultIntensity;
                }
                if (this.modelParts.fireShield) {
                        this.modelParts.fireShield.visible = false;
                    }
            }

            this.syncFakeShadow(0);
            this.mesh.updateMatrix();
            return;
        }

        if (this.state === 'goblin_windup') {
            this.goblinTimer -= dt;
            let bs = this.baseModelSize || 11;
            let prog = Math.min(1.0, Math.max(0, 1.0 - (this.goblinTimer / (this.goblinMaxWindup || 0.42))));
            let vScale = this.isMegaElite ? 2.15 : (this.isElite ? 1.65 : 1.0);

            this.mesh.rotation.y = -this.diveAngle + Math.PI / 2;
            this.push(-Math.cos(this.diveAngle), -Math.sin(this.diveAngle), 24 * dt);

            let pulse = 1.0 + prog * 0.38 + Math.sin(prog * Math.PI * 6) * 0.08;
            this.mesh.scale.setScalar(vScale * pulse);
            for (let i = 0; i < this.flashMats.length; i++) {
                this.flashMats[i].emissive.setHex(prog > 0.70 ? 0xff6622 : 0xc22800);
                this.flashMats[i].emissiveIntensity = 0.35 + prog * 0.55;
            }

            if (this.modelParts && this.modelParts.pivot) {
                this.modelParts.pivot.position.set(0, bs * (1.45 + prog * 0.35), -3 * prog);
                this.modelParts.pivot.rotation.set(0.45, 0, 0);
                this.modelParts.body.rotation.z += dt * 45.0;
                this.modelParts.wings.rotation.y -= dt * 38.0;
                if (this.modelParts.glow) {
                    let gS = bs * (4.8 + prog * 3.4);
                    this.modelParts.glow.scale.set(gS, gS, 1);
                }
                if (this.modelParts.chargeGlow) {
                    this.modelParts.chargeGlow.visible = true;
                    let cS = bs * (3.5 + prog * 4.2);
                    this.modelParts.chargeGlow.scale.set(cS, cS, 1);
                }
            }

            if (Game.frameCount % 2 === 0 && !AppSettings.isLow) {
                let tp = Game.getParticle();
                tp.spawn(this.x - Math.cos(this.diveAngle) * 10, 16, this.y - Math.sin(this.diveAngle) * 10, prog > 0.5 ? SharedMat.spriteWhite : SharedMat.spriteYellow, 'trail');
                tp.baseSize = 13; tp.life = 0.16; tp.maxLife = 0.16;
            }

            if (this.goblinTimer <= 0) {
                this.state = 'goblin_dive';
                this.goblinTimer = 0.38;
                this.mesh.scale.setScalar(vScale);
                for (let i = 0; i < this.flashMats.length; i++) {
                    this.flashMats[i].emissive.setHex(0xc22800);
                    this.flashMats[i].emissiveIntensity = 0.45;
                }
                if (this.modelParts && this.modelParts.chargeGlow) {
                    this.modelParts.chargeGlow.visible = false;
                }
                AudioEngine.playShoot('homing_arrow');
            }
            this.syncFakeShadow(0);
            this.mesh.updateMatrix();
            return;
        }
        if (this.state === 'goblin_dive') {
            this.goblinTimer -= dt;
            let bs = this.baseModelSize || 11;
            let baseDiveSpd = Math.min(700, 500 + Math.max(0, (Game.floor || 1) - 1) * 10);
            let diveSpd = baseDiveSpd * (this.isProphetBuffed ? 1.25 : 1.0) * (this.heraldBuffTimer > 0 ? 1.25 : 1.0) * (aura === 'blue' ? 0.65 : 1.0);
            let cosD = Math.cos(this.diveAngle), sinD = Math.sin(this.diveAngle);
            this.mesh.rotation.y = -this.diveAngle + Math.PI / 2;

            if (this.modelParts && this.modelParts.pivot) {
                this.modelParts.pivot.position.set(0, bs * 1.20, 6);
                this.modelParts.pivot.rotation.set(0.55, 0, 0);
                this.modelParts.body.rotation.z += dt * 48.0;
                this.modelParts.wings.rotation.y -= dt * 40.0;
            }
            if (Game.frameCount % (AppSettings.useMobileLimits ? 3 : 2) === 0 && !AppSettings.isLow) {
                let tp = Game.getParticle();
                tp.spawn(this.x, 14, this.y, Game.frameCount % 4 === 0 ? SharedMat.spriteYellow : SharedMat.spriteRed, 'trail');
                tp.baseSize = 13; tp.life = 0.18; tp.maxLife = 0.18;
            }

            let totalDist = diveSpd * dt;
            let steps = Math.max(1, Math.ceil(totalDist / 14));
            let stepDist = totalDist / steps;
            let rNose = this.radius * 0.95;

            const hitsRockOrObelisk = (wx, wy) => {
                let gx = Math.floor(wx / TILE_SIZE), gy = Math.floor(wy / TILE_SIZE);
                if (gx < 0 || gy < 0 || gx >= Game.map.width || gy >= Game.map.height) return true;
                let t = Game.map.grid[gx][gy];
                if (t === 1) return true;
                if (t === 3) {
                    let cx = gx * TILE_SIZE + TILE_SIZE / 2, cy = gy * TILE_SIZE + TILE_SIZE / 2;
                    return Math.abs(wx - cx) < 18 && Math.abs(wy - cy) < 18;
                }
                return false;
            };

            for (let s = 0; s < steps; s++) {
                let nx = this.x + cosD * stepDist;
                let ny = this.y + sinD * stepDist;
                let probeX = nx + cosD * rNose, probeY = ny + sinD * rNose;

                if (hitsRockOrObelisk(probeX, probeY) ||
                    hitsRockOrObelisk(nx + cosD * rNose * 0.6 - sinD * 6, ny + sinD * rNose * 0.6 + cosD * 6) ||
                    hitsRockOrObelisk(nx + cosD * rNose * 0.6 + sinD * 6, ny + sinD * rNose * 0.6 - cosD * 6)) {
                    this.push(-cosD, -sinD, 24);
                    this.state = 'walk';
                    this.goblinStunTimer = 1.1;
                    this.hitSquashTimer = 0.15;
                    for (let i = 0; i < this.flashMats.length; i++) {
                        this.flashMats[i].emissive.setHex(defaultEmissive);
                        this.flashMats[i].emissiveIntensity = defaultIntensity;
                    }
                    AudioEngine.playHit('enemy');
                    for (let k = 0; k < 4; k++) Game.getParticle().spawn(this.x, 16, this.y, SharedMat.spriteYellow, 'spark');
                    Game.getParticle().spawn(this.x, 8, this.y, SharedMat.spriteDust, 'dust');
                    break;
                }

                this.x = nx;
                this.y = ny;

                if (!this.goblinHitPlayer && Game.player && !Game.player.dead) {
                    let pdx = Game.player.x - this.x, pdy = Game.player.y - this.y;
                    let hitR = this.radius + Game.player.radius + 4;
                    if ((pdx * pdx + pdy * pdy) <= hitR * hitR) {
                        this.goblinHitPlayer = true;
                        const isTutDashEvade = Game.player.isDashing && typeof TutorialSystem !== 'undefined' && TutorialSystem.enabled && TutorialSystem.activeStep && TutorialSystem.activeStep.id === 'dash';
                        if (isTutDashEvade || Game.player.invincibilityTimer > 0) {
                            if (!this._tutDodgeCredited && typeof TutorialSystem !== 'undefined') {
                                this._tutDodgeCredited = true;
                                TutorialSystem.onEvent('dash_dodge');
                            }
                        } else {
                            let buffDmg = this.isProphetBuffed ? 2.5 : 1.0;
                            let dmg = MathUtils.randomRange(this.stats.minDmg, this.stats.maxDmg) * buffDmg * (aura === 'red' ? 1.4 : 1.0);
                            Game.player.takeDamage(dmg, this);
                            if (!AppSettings.isLow) {
                                let fl = Game.getParticle();
                                fl.spawn(this.x, 18, this.y, SharedMat.spriteYellow, 'nova');
                                fl.baseSize = 40;
                            }
                        }
                    }
                }
            }

            if (this.goblinTimer <= 0 && this.goblinStunTimer <= 0) {
                this.state = 'walk';
                this.attackCooldown = 1.0;
                for (let i = 0; i < this.flashMats.length; i++) {
                    this.flashMats[i].emissive.setHex(defaultEmissive);
                    this.flashMats[i].emissiveIntensity = defaultIntensity;
                }
            }
            this.mesh.position.set(this.x, 0, this.y);
            this.syncFakeShadow(0);
            this.mesh.updateMatrix();
            return;
        }

        if (this.state === 'roller_windup') {
            this.rollerTimer -= dt;
            let bs = this.baseModelSize || 15;
            let prog = Math.min(1.0, Math.max(0, 1.0 - (this.rollerTimer / (this.rollerMaxWindup || 0.75))));
            let vScale = this.isMegaElite ? 2.15 : (this.isElite ? 1.65 : 1.0);

            if (prog < 0.70 && Game.player && !Game.player.dead) {
                let targetAng = Math.atan2(Game.player.y - this.y, Game.player.x - this.x);
                let diff = MathUtils.wrapAngle(targetAng - this.rollAngle);
                this.rollAngle = MathUtils.wrapAngle(this.rollAngle + diff * Math.min(1.0, dt * 6.0));
                this.angle = this.rollAngle;
            }
            this.mesh.rotation.y = -this.rollAngle + Math.PI / 2;

            if (this.modelParts && this.modelParts.wheelGroup) {
                let spinSpeed = 12.0 + prog * prog * 40.0;
                this.modelParts.wheelGroup.rotation.x += dt * spinSpeed;
                this.modelParts.wheelGroup.position.set(
                    MathUtils.randomRange(-1.2, 1.2) * prog,
                    bs * (1.05 + Math.sin(prog * Math.PI) * 0.22),
                    0
                );
            }
            this.mesh.scale.set(
                vScale * (1.0 - prog * 0.16),
                vScale * (1.0 + prog * 0.18),
                vScale * (1.0 + prog * 0.16)
            );

            for (let i = 0; i < this.flashMats.length; i++) {
                this.flashMats[i].emissive.setHex(prog > 0.70 ? 0xd9480f : 0x9a3412);
                this.flashMats[i].emissiveIntensity = 0.25 + prog * 0.48;
            }

            if (Game.frameCount % (AppSettings.useMobileLimits ? 4 : 2) === 0 && !AppSettings.isLow) {
                let backX = this.x - Math.cos(this.rollAngle) * (this.radius * 0.9);
                let backY = this.y - Math.sin(this.rollAngle) * (this.radius * 0.9);
                let p = Game.getParticle();
                p.spawn(backX + MathUtils.randomRange(-6, 6), 5, backY + MathUtils.randomRange(-6, 6), prog > 0.5 ? SharedMat.spriteYellow : SharedMat.spriteDust, prog > 0.5 ? 'spark' : 'dust');
                p.baseSize = 11 + prog * 6;
            }

            if (this.rollerTimer <= 0) {
                this.state = 'roller_roll';
                this.rollSpeed = 175;
                this.mesh.scale.setScalar(vScale);
                if (this.modelParts && this.modelParts.wheelGroup) {
                    this.modelParts.wheelGroup.position.set(0, bs * 1.05, 0);
                }
                for (let i = 0; i < this.flashMats.length; i++) {
                    this.flashMats[i].emissive.setHex(defaultEmissive);
                    this.flashMats[i].emissiveIntensity = defaultIntensity;
                }
                AudioEngine.playDash();
            }
            this.syncFakeShadow(0);
            this.mesh.updateMatrix();
            return;
        }

        if (this.state === 'roller_roll') {
            let bs = this.baseModelSize || 15;

            let baseRollSpd = Math.min(345, 245 + Math.max(0, (Game.floor || 1) - 3) * 6);
            let maxRollSpd = baseRollSpd * (this.isProphetBuffed ? 1.20 : 1.0) * (this.heraldBuffTimer > 0 ? 1.25 : 1.0) * (aura === 'blue' ? 0.65 : 1.0) * (this.slowedTimer > 0 ? 0.65 : 1.0) * (this.permafrostTimer > 0 ? 0.80 : 1.0);
            this.rollSpeed = Math.min(maxRollSpd, (this.rollSpeed || 175) + 180 * dt);

            // 2. Angolo di sterzata molto ampio (0.48 rad/s = ~27°/s): non può fare curve strette!
            if (Game.player && !Game.player.dead) {
                let targetAng = Math.atan2(Game.player.y - this.y, Game.player.x - this.x);
                let diff = MathUtils.wrapAngle(targetAng - this.rollAngle);
                let maxTurn = 0.48 * dt;
                this.rollAngle = MathUtils.wrapAngle(this.rollAngle + MathUtils.clamp(diff, -maxTurn, maxTurn));
            }

            this.angle = this.rollAngle;
            let cosR = Math.cos(this.rollAngle), sinR = Math.sin(this.rollAngle);
            this.mesh.rotation.y = -this.rollAngle + Math.PI / 2;

            if (this.modelParts && this.modelParts.wheelGroup) {
                this.modelParts.wheelGroup.rotation.x += dt * 28.0;
                this.modelParts.wheelGroup.position.y = bs * 1.05 + Math.abs(Math.sin(Game.playTime * 24)) * 2.0;
            }

            if (Game.frameCount % (AppSettings.useMobileLimits ? 3 : 2) === 0 && !AppSettings.isLow) {
                let tr = Game.getParticle();
                tr.spawn(this.x - cosR * 10, 6, this.y - sinR * 10, Game.frameCount % 4 === 0 ? SharedMat.spriteYellow : SharedMat.spriteDust, 'dust');
                tr.baseSize = 14;
            }

            // 3. Continua a rotolare all'infinito finché non sbatte contro un muro/ostacolo o contro il giocatore
            let totalDist = this.rollSpeed * dt;
            let steps = Math.max(1, Math.ceil(totalDist / 10));
            let stepDist = totalDist / steps;
            let rCheck = this.radius * 0.95;

            const hitsWallOrObstacle = (wx, wy) => {
                if (Game.map.isSolid(wx, wy, false)) return true;
                let gx = Math.floor(wx / TILE_SIZE), gy = Math.floor(wy / TILE_SIZE);
                if (gx >= 0 && gy >= 0 && gx < Game.map.width && gy < Game.map.height && Game.map.grid[gx][gy] === 3) {
                    let cx = gx * TILE_SIZE + TILE_SIZE / 2, cy = gy * TILE_SIZE + TILE_SIZE / 2;
                    if (Math.abs(wx - cx) < 20 && Math.abs(wy - cy) < 20) return true;
                }
                return false;
            };

            for (let s = 0; s < steps; s++) {
                let nx = this.x + cosR * stepDist;
                let ny = this.y + sinR * stepDist;

                if (hitsWallOrObstacle(nx + cosR * rCheck, ny + sinR * rCheck) ||
                    hitsWallOrObstacle(nx + cosR * rCheck * 0.65 - sinR * 8, ny + sinR * rCheck * 0.65 + cosR * 8) ||
                    hitsWallOrObstacle(nx + cosR * rCheck * 0.65 + sinR * 8, ny + sinR * rCheck * 0.65 - cosR * 8)) {

                    this.push(-cosR, -sinR, 26);
                    this.state = 'walk';
                    this.rollerStunTimer = 3.0;
                    this.hitSquashTimer = 0.24;
                    Game.addTrauma(0.45);
                    AudioEngine.playBreak('crate');
                    Game.getFloatingText().spawn(this.x, this.y + 24, getText('combat.stunned', null, "STORDITO!"), '#fbbf24', 26, true);
                    let crashNova = Game.getParticle();
                    crashNova.spawn(this.x, 14, this.y, SharedMat.spriteYellow, 'nova');
                    crashNova.baseSize = 65;
                    for (let k = 0; k < 6; k++) Game.getParticle().spawn(this.x, 14, this.y, SharedMat.spriteYellow, 'spark');
                    break;
                }

                this.x = nx;
                this.y = ny;

                if (!this.rollerHitPlayer && Game.player && !Game.player.dead && !Game.player.isDashing) {
                    let pdx = Game.player.x - this.x;
                    let pdy = Game.player.y - this.y;
                    let hitR = this.radius + Game.player.radius + 4;
                    if ((pdx * pdx + pdy * pdy) <= hitR * hitR) {
                        this.rollerHitPlayer = true;
                        let buffDmg = this.isProphetBuffed ? 2.2 : 1.0;
                        let dmg = MathUtils.randomRange(this.stats.minDmg, this.stats.maxDmg) * 1.25 * buffDmg * (aura === 'red' ? 1.35 : 1.0);
                        Game.player.takeDamage(dmg, this);
                        Game.player.push(cosR, sinR, 55);
                        this.push(-cosR, -sinR, 18);
                        this.state = 'walk';
                        this.attackCooldown = 1.45;
                        this.hitSquashTimer = 0.16;
                        Game.addTrauma(0.4);
                        AudioEngine.playBreak('crate');
                        for (let i = 0; i < this.flashMats.length; i++) {
                            this.flashMats[i].emissive.setHex(defaultEmissive);
                            this.flashMats[i].emissiveIntensity = defaultIntensity;
                        }
                        break;
                    }
                }
            }

            this.mesh.position.set(this.x, 0, this.y);
            this.syncFakeShadow(0);
            this.mesh.updateMatrix();
            return;
        }

        if (this.state === 'leaping') {
            this.leapTimer += dt; let progress = this.leapTimer / this.leapDuration;
            let currentHeight = 0;
            if (progress >= 1) {
                this.state = 'walk'; this.mesh.position.y = 0; this.mesh.rotation.x = 0;
                if (MathUtils.distanceSq(this, Game.player) < 70 * 70) Game.player.takeDamage(this.stats.maxDmg * 1.5, this);
                Game.addTrauma(0.3);
            } else {
                currentHeight = Math.sin(progress * Math.PI) * 120;
                this.push(Math.cos(this.leapAngle), Math.sin(this.leapAngle), 300 * dt);
                this.mesh.position.set(this.x, currentHeight, this.y);
                this.mesh.rotation.y = -this.leapAngle + Math.PI / 2;
                this.mesh.rotation.x = -Math.cos(progress * Math.PI) * 0.8;
            }
            this.syncFakeShadow(currentHeight);
            this.mesh.updateMatrix();
            return;
        }

        if (this.distToTargetSq !== undefined && this.distToTargetSq < this.aggroRangeSq) {
            if (this.telegraphTimer > 0) {
                this.telegraphTimer -= dt;
                let vScale = this.isMegaElite ? 2.15 : (this.isElite ? 1.65 : 1.0);

                if (this.type === 'ring_walker' && this.modelParts && this.modelParts.ringPivot) {
                    let prog = Math.min(1.0, Math.max(0, 1.0 - (this.telegraphTimer / (this.telegraphMax || 0.75))));
                    let curve = prog * prog;
                    if (prog < 0.65) this.lockedAttackAngle = this.angle;

                    this.modelParts.ringPivot.visible = true;
                    let ringExpand = 1.0 + curve * 0.35 + Math.sin(prog * Math.PI * 10) * 0.04 * prog;
                    this.modelParts.ringPivot.scale.setScalar(ringExpand);
                    this.modelParts.ringPivot.rotation.x = MathUtils.lerp(0.26, 0.06, curve);
                    this.modelParts.ringPivot.rotation.z = MathUtils.lerp(0.20, 0.0, curve);
                    this.modelParts.fireRingDisc.rotation.y -= dt * (4.5 + curve * 15.0);

                    if (!Game._ringChargeCol) Game._ringChargeCol = new THREE.Color();
                    if (!Game._ringHotCol) Game._ringHotCol = new THREE.Color(0xffddaa);
                    Game._ringChargeCol.setHex(0xff1a1a).lerp(Game._ringHotCol, curve * 0.85);
                    this.modelParts.fireRingMat.color.copy(Game._ringChargeCol);
                    this.modelParts.fireRingMat.opacity = 0.90 + curve * 0.10;

                    Game._ringChargeCol.setHex(0xff3318).lerp(Game._whiteColor || (Game._whiteColor = new THREE.Color(0xffffff)), curve * 0.90);
                    this.modelParts.fireRingCoreMat.color.copy(Game._ringChargeCol);
                    this.modelParts.ringGlowMat.opacity = 0.45 + curve * 0.55;
                    let bs = this.baseModelSize || 15;
                    this.modelParts.ringGlow.scale.set(bs * (3.8 + curve * 2.5), bs * (2.0 + curve * 1.5), 1);

                    this.modelParts.legL.rotation.set(-0.15 * curve, 0, -0.09 - 0.08 * curve);
                    this.modelParts.legR.rotation.set(0.15 * curve, 0, 0.09 + 0.08 * curve);
                    this.mesh.position.y = 0;
                    this.mesh.rotation.z = 0;

                    if (Game.frameCount % (AppSettings.useMobileLimits ? 5 : 3) === 0 && !AppSettings.isLow) {
                        let sa = Math.random() * Math.PI * 2;
                        let sr = this.radius * 1.35 * ringExpand;
                        let sp = Game.getParticle();
                        sp.spawn(this.x + Math.cos(sa) * sr, this.radius * 2.48, this.y + Math.sin(sa) * sr, prog > 0.6 ? SharedMat.spriteYellow : SharedMat.spriteRed, 'trail');
                        sp.baseSize = 10 + curve * 8; sp.vy = 25;
                    }

                  if (this.telegraphTimer <= 0) {
                        this.ringRecoverTimer = 5.0;
                        this.modelParts.ringPivot.visible = false;
                        this.modelParts.fireRingMat.color.setHex(0xff1a1a);
                        this.modelParts.fireRingCoreMat.color.setHex(0xff3318);
                        this.modelParts.ringGlowMat.opacity = 0.30;
                        this.modelParts.legL.rotation.set(0, 0, -0.09);
                        this.modelParts.legR.rotation.set(0, 0, 0.09);
                        this.hitSquashTimer = 0.12;
                        this.executeAttack();
                    }
                    this.syncFakeShadow(0);
                    this.mesh.updateMatrix();
                    return;
                }

                if (this.type === 'skeleton_archer') {
                    this.archerReleaseTimer = 0;
                    this.archerLandTimer = 0;
                    let archMaxT = this.telegraphMax || 0.60;
                    let prog = Math.min(1.0, Math.max(0, 1.0 - (this.telegraphTimer / archMaxT)));
                    let isTracking = (this.telegraphTimer > archMaxT * 0.33);
                    if (isTracking && Game.player && !Game.player.dead) {
                        this.lockedAttackAngle = Math.atan2(Game.player.y - this.y, Game.player.x - this.x);
                        this.angle = this.lockedAttackAngle;
                    }
                    let aimAng = (this.lockedAttackAngle !== undefined) ? this.lockedAttackAngle : this.angle;
                    this.mesh.position.y = 0;
                    this.mesh.rotation.y = -aimAng + Math.PI / 2;
                    this.mesh.rotation.x = 0;
                    this.mesh.rotation.z = 0;

                    if (this.modelParts && this.modelParts.nockedArrow) {
                        let p = this.modelParts;
                        let bs = this.baseModelSize || 14;
                        let drawBack = Math.min(1.0, prog / 0.67);
                        let nockZ = -bs * (0.12 + drawBack * 0.72);
                        if (p.bodyGroup) {
                            p.bodyGroup.scale.set(1, 1, 1);
                            p.bodyGroup.position.set(0, 0, 0);
                            p.bodyGroup.rotation.set(drawBack * 0.06, -drawBack * 0.18, 0);
                        }
                        if (p.skull) p.skull.rotation.set(-drawBack * 0.05, drawBack * 0.16, 0);
                        if (p.armL) p.armL.rotation.set(-1.35 + drawBack * 0.04, 0, -0.46);
                        if (p.armR) p.armR.rotation.set(-1.35 + drawBack * 0.68, 0, 0.52 - drawBack * 0.22);
                        p.bowGroup.position.set(0, bs * 1.88, bs * (0.85 + drawBack * 0.14));
                        p.bowGroup.rotation.set(-drawBack * 0.06, 0, 0);
                        this.updateArcherBowstring(nockZ, bs);

                        if (p.releaseArrow) p.releaseArrow.visible = false;
                        p.nockedArrow.visible = true;
                        p.nockedArrow.position.z = nockZ + bs * 0.72;
                        p.tipGlint.visible = true;

                        let glintScale = isTracking
                            ? bs * (0.85 + drawBack * 0.60)
                            : bs * (1.80 + Math.sin(this.telegraphTimer * 45) * 0.35);
                        p.tipGlint.position.set(0, 0, p.nockedArrow.position.z + bs * 1.02);
                        p.tipGlint.scale.set(glintScale, glintScale, 1);
                    }

                    if (this.telegraphTimer <= 0) {
                        this.archerReleaseTimer = 0.28;
                        if (this.modelParts && this.modelParts.nockedArrow) {
                            let p = this.modelParts;
                            let bs = this.baseModelSize || 14;
                            p.nockedArrow.visible = false;
                            if (p.releaseArrow) {
                                p.releaseArrow.visible = true;
                                p.releaseArrow.position.set(0, 0, bs * 0.25);
                                p.releaseArrow.scale.set(1, 1, 1);
                            }
                            if (p.tipGlint) {
                                p.tipGlint.visible = true;
                                p.tipGlint.position.set(0, 0, bs * 1.15);
                                p.tipGlint.scale.set(bs * 2.1, bs * 2.1, 1);
                            }
                        }
                        if (!AppSettings.isLow) {
                            let muzzleX = this.x + Math.cos(aimAng) * 18;
                            let muzzleY = this.y + Math.sin(aimAng) * 18;
                            for (let s = 0; s < 3; s++) {
                                let sp = Game.getParticle();
                                sp.spawn(muzzleX, (this.baseModelSize || 14) * 1.96, muzzleY, SharedMat.spriteWhite, 'spark');
                                let spread = aimAng + MathUtils.randomRange(-0.35, 0.35);
                                sp.vx = Math.cos(spread) * 240;
                                sp.vz = Math.sin(spread) * 240;
                            }
                        }
                        this.hitSquashTimer = 0.10;
                        this.executeAttack();
                    }
                    this.syncFakeShadow(0);
                    this.mesh.updateMatrix();
                    return;
                }

                if (this.type === 'orc' && !this.isBerserk) {
                    let prog = Math.min(1.0, Math.max(0, 1.0 - (this.telegraphTimer / (this.telegraphMax || 0.42))));
                    if (prog < 0.80) {
                        let w = prog / 0.80;
                        let easeW = w * w;
                        if (this.modelParts && this.modelParts.armR) this.modelParts.armR.rotation.x = -2.55 * easeW;
                        if (this.modelParts && this.modelParts.armL) this.modelParts.armL.rotation.x = -0.75 * easeW;
                        this.mesh.rotation.x = -0.22 * easeW;
                    } else {
                        let s = (prog - 0.80) / 0.20;
                        let easeS = s * s;
                        if (this.modelParts && this.modelParts.armR) this.modelParts.armR.rotation.x = -2.55 + 3.70 * easeS;
                        if (this.modelParts && this.modelParts.armL) this.modelParts.armL.rotation.x = -0.75 + 1.15 * easeS;
                        this.mesh.rotation.x = -0.22 + 0.50 * easeS;
                    }
                    this.mesh.position.y = 0;

                    if (this.telegraphTimer <= 0) {
                        if (this.modelParts && this.modelParts.armR) this.modelParts.armR.rotation.x = 1.15;
                        if (this.modelParts && this.modelParts.armL) this.modelParts.armL.rotation.x = 0.40;
                        this.mesh.rotation.x = 0.28;
                        this.executeAttack();
                    }
                    this.syncFakeShadow(0);
                    this.mesh.updateMatrix();
                    return;
                }

                if (this.type === 'fire_demon') {
                    let prog = Math.min(1.0, Math.max(0, 1.0 - (this.telegraphTimer / (this.telegraphMax || 0.70))));
                    this.mesh.rotation.x = -(prog * prog) * 0.20;
                    let vScale = (this.isMegaElite ? 2.15 : (this.isElite ? 1.65 : 1.0)) * (this.demonChargeScale || 1.0);
                    this.mesh.scale.setScalar(vScale);

                    if (Game.frameCount % (AppSettings.useMobileLimits ? 5 : 3) === 0 && !AppSettings.isLow) {
                        let cp = Game.getParticle();
                        cp.spawn(this.x + MathUtils.randomRange(-10, 10), this.radius * 1.5, this.y + MathUtils.randomRange(-10, 10), SharedMat.spriteYellow, 'spark');
                        cp.baseSize = 12;
                    }
                    if (this.telegraphTimer <= 0) {
                        this.mesh.rotation.x = 0;
                        this.coreExposedTimer = 1.25;
                        this.hitSquashTimer = 0.12;
                        this.executeAttack();
                    }
                    this.syncFakeShadow(0);
                    this.mesh.updateMatrix();
                    return;
                }
if (this.type === 'trapper') {
                    let maxT = this.trapperMaxTelegraph || 1.10;
                    let progT = Math.min(1.0, 1.0 - (this.telegraphTimer / maxT));
                    if (Game.player && !Game.player.dead) {
                        this.angle = Math.atan2(Game.player.y - this.y, Game.player.x - this.x);
                        this.mesh.rotation.y = -this.angle + Math.PI / 2;
                    }
                    if (!AppSettings.isLow && Game.frameCount % (AppSettings.useMobileLimits ? 6 : 4) === 0) {
                        let spX = this.x + Math.cos(this.angle) * (this.radius * 1.1);
                        let spY = this.y + Math.sin(this.angle) * (this.radius * 1.1);
                        let sp = Game.getParticle();
                        sp.spawn(spX + MathUtils.randomRange(-6, 6), this.radius * 1.6, spY + MathUtils.randomRange(-6, 6), SharedMat.spriteBlue, 'trail');
                        sp.baseSize = 8 + progT * 5;
                    }
                    if (this.telegraphTimer <= 0) {
                        if (this.modelParts && this.modelParts.stirArmPivot) {
                            this.modelParts.stirArmPivot.position.set(0, 0, 0);
                            this.modelParts.stirArmPivot.rotation.set(0, 0, 0);
                        }
                        this.hitSquashTimer = 0.12;
                        this.executeAttack();
                    }
                    this.syncFakeShadow(0);
                    this.mesh.updateMatrix();
                    return;
                }
                if (this.type === 'pyromancer') {
                    let pyroMaxT = this.telegraphMax || 0.60;
                    if (this.telegraphTimer > pyroMaxT * 0.25 && Game.player && !Game.player.dead) {
                        this.lockedAttackAngle = Math.atan2(Game.player.y - this.y, Game.player.x - this.x);
                        this.angle = this.lockedAttackAngle;
                    }
                    if (this.modelParts) {
                        let bs = this.baseModelSize || 16.5;
                        let progP = Math.min(1.0, Math.max(0, 1.0 - (this.telegraphTimer / pyroMaxT)));
                        if (this.modelParts.lowerJaw) this.modelParts.lowerJaw.rotation.x = 0.08 + progP * 0.55;
                        if (this.modelParts.upperHead) this.modelParts.upperHead.rotation.x = -progP * 0.20;
                        if (this.modelParts.dorsalSpines) this.modelParts.dorsalSpines.rotation.z += dt * (2.0 + progP * 8.0);
                        if (this.modelParts.armL) { this.modelParts.armL.rotation.x = -progP * 0.80; this.modelParts.armL.rotation.z = progP * 0.25; }
                        if (this.modelParts.armR) { this.modelParts.armR.rotation.x = -progP * 0.80; this.modelParts.armR.rotation.z = -progP * 0.25; }
                        if (this.modelParts.pilotGlow) {
                            let gScale = bs * (2.4 + progP * 2.2);
                            this.modelParts.pilotGlow.scale.set(gScale, gScale, 1);
                        }
                    }
                }

                let prog = Math.min(1.0, Math.max(0, 1.0 - (this.telegraphTimer / (this.telegraphMax || 0.60))));
                let baseHex = defaultEmissive;
                let baseInt = defaultIntensity;

                if (!Game._dummyTelegraphColor) Game._dummyTelegraphColor = new THREE.Color();
                if (!Game._whiteColor) Game._whiteColor = new THREE.Color(0xffffff);

                Game._dummyTelegraphColor.setHex(baseHex);
                let curve = prog * prog;
                Game._dummyTelegraphColor.lerp(Game._whiteColor, curve);
                let currentInt = baseInt + (curve * 1.10);

                for (let i = 0; i < this.flashMats.length; i++) {
                    this.flashMats[i].emissive.copy(Game._dummyTelegraphColor);
                    this.flashMats[i].emissiveIntensity = currentInt;
                }

                this.mesh.scale.set(vScale * (1.0 - curve * 0.2), vScale * (1.0 + curve * 0.35), vScale * (1.0 - curve * 0.2));
                this.mesh.rotation.x = -curve * 0.3;

                if (this.telegraphTimer <= 0) {
                    for (let i = 0; i < this.flashMats.length; i++) {
                        this.flashMats[i].emissive.setHex(baseHex);
                        this.flashMats[i].emissiveIntensity = baseInt;
                    }
                    this.mesh.scale.setScalar(vScale);
                    this.mesh.rotation.x = 0;
                    this.hitSquashTimer = 0.12;
                    this.executeAttack();
                }
                this.syncFakeShadow(0);
                this.mesh.updateMatrix();
                return;
            }

            let trapperRepositioning = (this.type === 'trapper' && this.telegraphTimer <= 0 && (this.attackCooldown > 0 || this.distToTargetSq < 220 * 220));
            let mageRepositioning = (this.type === 'mage' && this.telegraphTimer <= 0 && this.blinkAnimTimer <= 0 && this.attackCooldown > 0);
            let tutEnteringScreen = !!(this._tutWaveTag && this.telegraphTimer <= 0 && typeof Game !== 'undefined' && Game.isPointOffScreen && Game.isPointOffScreen(this.x, this.y, -28));
            if (this.distToTargetSq > this.attackRangeSq || trapperRepositioning || mageRepositioning || tutEnteringScreen) {
                this.move(this.moveX, this.moveY, dt);
                if (this.type === 'trapper') {
                    let medusaPhase = Game.playTime * 3.2 + (this.animPhase || 0);
                    this.mesh.position.y = 9.5 + Math.sin(medusaPhase) * 3.5;
                    this.angle = Math.atan2(this.moveY, this.moveX);
                    this.mesh.rotation.y = -this.angle + Math.PI / 2;
                } else if (this.type === 'pyromancer') {
                    this.mesh.position.y = 7.5 + Math.sin(Game.playTime * 3.8 + (this.animPhase || 0)) * 2.6;
                } else if (this.type === 'mage' || this.type === 'dark_prophet') {
                    this.mesh.position.y = Game.animFloat;
                }
                let walkPhase = (Game.playTime * 10.0) + (this.thinkOffset * 2.1);
                if (this.type === 'ring_walker') {
                    this.mesh.position.y = Math.abs(Math.sin(walkPhase)) * 3.2;
                    this.mesh.rotation.z = Math.cos(walkPhase) * 0.06;
                    if (this.modelParts.legL) {
                        let legSwing = Math.sin(walkPhase) * 0.46;
                        this.modelParts.legL.rotation.x = legSwing;
                        this.modelParts.legR.rotation.x = -legSwing;
                    }
                } else if (this.type === 'roller') {
                    this.mesh.position.y = Math.abs(Math.sin(walkPhase)) * 2.2;
                    if (this.modelParts && this.modelParts.wheelGroup) {
                        this.modelParts.wheelGroup.rotation.x += dt * 7.5;
                    }
                } else if (this.type === 'golem') {
                    this.mesh.position.y = Math.abs(Math.sin(walkPhase)) * 2.2;
                    this.mesh.rotation.z = Math.cos(walkPhase) * 0.045;
                    if (this.modelParts.legL && this.modelParts.legR) {
                        let legSwing = Math.sin(walkPhase) * 0.24;
                        this.modelParts.legL.rotation.x = legSwing;
                        this.modelParts.legR.rotation.x = -legSwing;
                    }
                    if (this.modelParts.core) {
                        this.modelParts.core.rotation.y += dt * 1.8;
                        this.modelParts.core.rotation.x += dt * 1.1;
                    }
                } else if (this.type === 'orc') {
                    this.mesh.position.y = Math.abs(Math.sin(walkPhase)) * 3.4;
                    this.mesh.rotation.z = Math.cos(walkPhase) * 0.08;
                    if (this.modelParts.legL && this.modelParts.legR) {
                        let legSwing = Math.sin(walkPhase) * (this.isBerserk ? 0.56 : 0.40);
                        this.modelParts.legL.rotation.x = legSwing;
                        this.modelParts.legR.rotation.x = -legSwing;
                    }
                } else if (this.type === 'skeleton_archer') {
                    this.mesh.position.y = Math.abs(Math.sin(walkPhase)) * 6.0;
                    this.mesh.rotation.z = Math.cos(walkPhase) * 0.09;
                    this.mesh.rotation.x = 0.08;
                    this.updateArcherPostShotAnim(dt);
                } else if (this.type === 'pursuer') {
                    let isVoidPursuer = !!(this.modelParts && this.modelParts.skinId === 'void_walker');
                    if (isVoidPursuer) {
                        this.mesh.position.y = 6.0 + Math.sin(Game.playTime * 4.2 + (this.animPhase || 0)) * 2.4;
                        this.mesh.rotation.z = 0;
                        if (this.modelParts.accentMesh) this.modelParts.accentMesh.rotation.y += dt * 2.5;
                    } else {
                        this.mesh.position.y = Math.abs(Math.sin(walkPhase)) * 2.2;
                        this.mesh.rotation.z = Math.cos(walkPhase) * 0.08;
                        if (this.modelParts && this.modelParts.body) this.modelParts.body.rotation.x = 0.12;
                    }
                    if (this.attackSwingTimer <= 0 && this.modelParts && this.modelParts.weaponGroup) {
                        const rp = this.modelParts.restPose || { rx: 0, ry: 0, rz: 0 };
                        this.modelParts.weaponGroup.rotation.x = rp.rx + Math.sin(walkPhase) * 0.14;
                    }
                } else if (this.type !== 'mage' && this.type !== 'pyromancer' && this.type !== 'dark_prophet' && this.type !== 'goblin' && this.type !== 'trapper') {
                    this.mesh.position.y = Math.abs(Math.sin(walkPhase)) * 4.5;
                    this.mesh.rotation.z = Math.cos(walkPhase) * 0.11;
                }
                if (this.modelParts.armL && this.modelParts.armR && this.type !== 'pyromancer' && this.type !== 'trapper' && this.type !== 'skeleton_archer') {
                    let armSwing = Math.sin(walkPhase) * (this.type === 'golem' ? 0.29 : 0.65);
                    this.modelParts.armL.rotation.x = armSwing;
                    this.modelParts.armR.rotation.x = -armSwing;
                }
              } else {
                if ((this.type === 'ring_walker' || this.type === 'golem' || this.type === 'orc') && this.modelParts && this.modelParts.legL && this.modelParts.legR) {
                    this.modelParts.legL.rotation.x *= 0.85;
                    this.modelParts.legR.rotation.x *= 0.85;
                }
                if (this.type === 'skeleton_archer') {
                    this.mesh.position.y = 0;
                    this.mesh.rotation.x = 0;
                    this.mesh.rotation.z *= 0.85;
                }
                if (this.type === 'pursuer') {
                    let isVoidPursuer = !!(this.modelParts && this.modelParts.skinId === 'void_walker');
                    this.mesh.position.y = isVoidPursuer ? (6.0 + Math.sin(Game.playTime * 4.2 + (this.animPhase || 0)) * 2.4) : 0;
                    this.mesh.rotation.z *= 0.85;
                    if (isVoidPursuer && this.modelParts.accentMesh) this.modelParts.accentMesh.rotation.y += dt * 2.5;
                }
                if (!Game.player || Game.player.dead) {
                    if (this.type === 'skeleton_archer') {
                        this.updateArcherPostShotAnim(dt);
                        this.syncFakeShadow(this.mesh.position.y);
                        this.mesh.updateMatrix();
                    }
                    return;
                }

                if (this.type === 'leaper' && this.leapCooldown > 0 && this.leapCooldown < 0.35) {
                    let vScale = this.isElite ? 1.5 : 1.0;
                    let compress = 1.0 - (this.leapCooldown / 0.35);
                    this.mesh.scale.set(vScale * (1.0 + compress * 0.32), vScale * (1.0 - compress * 0.42), vScale * (1.0 + compress * 0.32));
                    this.mesh.position.y = 0;
                    this.mesh.rotation.z = Math.sin(Game.playTime * 55) * 0.14 * compress;
                }

                if (this.type === 'leaper' && this.leapCooldown <= 0 && this.isTargetingPlayer) {
                    let vScale = this.isElite ? 1.5 : 1.0;
                    this.mesh.scale.setScalar(vScale);
                    this.mesh.rotation.z = 0;
                    this.state = 'leaping'; this.leapTimer = 0; this.leapDuration = 0.5;
                    let predX = Game.player.x; let predY = Game.player.y;
                    if (Game.inputs.left.active || Game.player.isDashing) {
                        let pDirX = Game.player.isDashing ? Math.cos(Game.player.dashAngle) : Game.inputs.left.x;
                        let pDirY = Game.player.isDashing ? Math.sin(Game.player.dashAngle) : Game.inputs.left.y;
                        predX += pDirX * Game.player.speed * 0.5;
                        predY += pDirY * Game.player.speed * 0.5;
                    }
                    this.leapAngle = Math.atan2(predY - this.y, predX - this.x);
                    this.leapCooldown = 2.0;
                } else if (this.attackCooldown <= 0 && this.isTargetingPlayer) {
                    this.attack();
                }
            }
        }

        if (this.type === 'skeleton_archer') this.updateArcherPostShotAnim(dt);

        if (this.shadowMesh.visible) {
            let isGob = (this.type === 'goblin');
            let sSize = isGob ? this.radius * 2.4 : this.radius * 2.8;
            this.shadowMesh.position.set(this.x + (isGob ? 4 : 2), 0.45, this.y + (isGob ? 6 : 3));
            this.shadowMesh.scale.set(sSize, 1, sSize);
            this.shadowMesh.updateMatrix();
        }
        if (this.isMegaElite && this.megaEliteUsesRing && this.megaAuraRing && this.megaAuraRing.visible) {
            this.megaAuraRing.position.set(this.x, 0.56, this.y);
            this.megaAuraRing.updateMatrix();
            if (this.megaAuraGlow) {
                this.megaAuraGlow.position.set(this.x, 0.48, this.y);
                this.megaAuraGlow.updateMatrix();
            }
        }
        this.mesh.updateMatrix();
    }

    attack() {
        let teleScale = this.telegraphScale || 1.0;
        if (this.type === 'goblin') {
            this.state = 'goblin_windup';
            this.goblinMaxWindup = 0.42 * teleScale;
            this.goblinTimer = this.goblinMaxWindup;
            this.diveAngle = Game.player ? Math.atan2(Game.player.y - this.y, Game.player.x - this.x) : this.angle;
            this.goblinHitPlayer = false;
            this._tutDodgeCredited = false;
            this.attackCooldown = 99;
            if (!Game._lastGobWarn || Game.playTime - Game._lastGobWarn > 0.14) {
                Game._lastGobWarn = Game.playTime;
                AudioEngine.playHover();
            }
            return;
        }
        if (this.type === 'roller') {
            this.state = 'roller_windup';
            this.rollerMaxWindup = 0.75 * teleScale;
            this.rollerTimer = this.rollerMaxWindup;
            this.rollAngle = Game.player ? Math.atan2(Game.player.y - this.y, Game.player.x - this.x) : this.angle;
            this.rollerHitPlayer = false;
            this.attackCooldown = 99;
            AudioEngine.playHover();
            return;
        }
        if (this.type === 'orc' && !this.isBerserk) {
            this.telegraphMax = 0.42 * teleScale;
            this.telegraphTimer = this.telegraphMax;
            this.lockedAttackAngle = Game.player ? Math.atan2(Game.player.y - this.y, Game.player.x - this.x) : this.angle;
            this.attackCooldown = 99;
            return;
        }
        let isMelee = (this.type === 'golem' || this.type === 'slime' || this.type === 'slime_mini' || this.type === 'pursuer' || (this.type === 'orc' && this.isBerserk));
        if (isMelee) {
            this.executeAttack();
        } else {
            this.trapperMaxTelegraph = 1.10 * teleScale;
            let baseTele = (this.type === 'trapper') ? this.trapperMaxTelegraph : (((this.type === 'ring_walker') ? 0.75 : (this.type === 'fire_demon' ? 0.70 : 0.60)) * teleScale);
            this.telegraphMax = baseTele;
            this.telegraphTimer = baseTele;
            this.lockedAttackAngle = Game.player ? Math.atan2(Game.player.y - this.y, Game.player.x - this.x) : this.angle;
            this.attackCooldown = 99;
        }
    }
    performMageBlink() {
        if (!Game.player || !Game.map) return false;
        let oldX = this.x;
        let oldY = this.y;
        let bestX = this.x;
        let bestY = this.y;
        let found = false;

        let mapMin = TILE_SIZE * 2.2;
        let mapMaxX = (Game.map.width - 2.2) * TILE_SIZE;
        let mapMaxY = (Game.map.height - 2.2) * TILE_SIZE;

        for (let attempt = 0; attempt < 22; attempt++) {
            let ang = Math.random() * Math.PI * 2;
            let dist = attempt < 14 ? MathUtils.randomRange(230, 390) : MathUtils.randomRange(175, 430);
            let minMoveSq = attempt < 14 ? 19600 : 10000;
            let candX = Math.max(mapMin, Math.min(mapMaxX, Game.player.x + Math.cos(ang) * dist));
            let candY = Math.max(mapMin, Math.min(mapMaxY, Game.player.y + Math.sin(ang) * dist));

            let moveDistSq = (candX - oldX) * (candX - oldX) + (candY - oldY) * (candY - oldY);
            if (moveDistSq < minMoveSq) continue;

            if (!Game.map.isSolid(candX, candY, this.isFlying) &&
                !Game.map.isSolid(candX + this.radius, candY, this.isFlying) &&
                !Game.map.isSolid(candX - this.radius, candY, this.isFlying) &&
                !Game.map.isSolid(candX, candY + this.radius, this.isFlying) &&
                !Game.map.isSolid(candX, candY - this.radius, this.isFlying)) {
                bestX = candX;
                bestY = candY;
                found = true;
                break;
            }
        }

        if (!found) return false;

        let dx = bestX - oldX;
        let dy = bestY - oldY;
        let blinkDist = Math.sqrt(dx * dx + dy * dy);
        let blinkAngle = Math.atan2(dy, dx);
        Game.getDashLine().spawn(oldX + dx * 0.5, oldY + dy * 0.5, blinkDist, blinkAngle, 0x00ccff, 5.5, 0.20);

        let startNova = Game.getParticle();
        startNova.spawn(oldX, 18, oldY, SharedMat.spriteBlue, 'nova');
        startNova.baseSize = 42;

        this.x = bestX;
        this.y = bestY;
        this.mesh.position.x = this.x;
        this.mesh.position.z = this.y;
        Game.enemyGrid.updateClient(this);

        let endNova = Game.getParticle();
        endNova.spawn(this.x, 18, this.y, SharedMat.spriteBlue, 'nova');
        endNova.baseSize = 48;

        if (!AppSettings.isLow) {
            let pCount = AppSettings.useMobileLimits ? 5 : 10;
            for (let i = 0; i < pCount; i++) {
                Game.getParticle().spawn(this.x, 18, this.y, i % 2 === 0 ? SharedMat.spriteBlue : SharedMat.spriteWhite, 'spark');
            }
        }
        AudioEngine.playDash();
        return true;
    }

    getScaledProjSpeed(baseSpeed, maxMult = 1.16) {
        const curFloor = Math.max(1, Game.floor || 1);
        const spdMult = Math.min(maxMult, 0.76 + (curFloor - 1) * 0.015);
        return baseSpeed * spdMult;
    }

    executeAttack() {
        const curFloor = Math.max(1, Game.floor || 1);
        let cdMult = Math.max(0.56, Math.min(1.16, 1.06 / Math.sqrt(Game.difficultyMult)));

        let buffDmgMult = this.isProphetBuffed ? 1.75 : 1.0;
        if (this.isProphetBuffed) cdMult *= 0.45;
        if (this.heraldBuffTimer > 0) cdMult *= 0.80;

        if (this.isElite && (this.type === 'mage' || this.type === 'skeleton_archer' || this.type === 'ring_walker')) cdMult *= 0.80;

        let aura = Game.getAuraAt(this.x, this.y);
        if (aura === 'blue') cdMult /= 0.6;
        else if (aura === 'red') cdMult /= 1.2;

       let isRanged = (this.type === 'skeleton_archer' || this.type === 'mage' || this.type === 'pyromancer' || this.type === 'fire_demon' || this.type === 'ring_walker' || this.type === 'trapper');
        if (Game.isCorrupted && Game.corruptedType === 'darkness' && isRanged) {
            cdMult *= 0.82;
        }

        this.attackCooldown = 0.9 * cdMult;
        let actualDmg = MathUtils.randomRange(this.stats.minDmg, this.stats.maxDmg) * buffDmgMult;
        if (aura === 'red') actualDmg *= 1.3;

        if (this.type === 'skeleton_archer') {
            let shotAng = (this.lockedAttackAngle !== undefined) ? this.lockedAttackAngle : this.angle;
            Game.getProjectile().spawn(this.x, this.y, shotAng, this.getScaledProjSpeed(380), actualDmg, 'enemy', 'arrow', false, false, this);
            AudioEngine.playShoot('player_arrow');
            this.attackCooldown = 1.20 * cdMult;
        }
        else if (this.type === 'mage') {
            Game.getProjectile().spawn(this.x, this.y, this.angle, this.getScaledProjSpeed(180), actualDmg * 1.10, 'enemy', 'enemy_bolt', false, false, this);
            this.attackCooldown = 1.20 * cdMult;
        }
            else if (this.type === 'trapper') {
            if (Game.player && !Game.player.dead) {
                let prisonRad = 95;
                let prisonDur = 5.0;
                Game.getHazard().spawn(Game.player.x, Game.player.y, prisonRad, prisonDur, 0, 0x00e5ff, 'arcane_prison', 0, this);
                Game.spawnLightFlash(Game.player.x, Game.player.y, 0x00e5ff, 5.0, 360, 0.25);
                AudioEngine.playShoot('chain_lightning');
                Game.getFloatingText().spawn(Game.player.x, Game.player.y + 24, getText('combat.arcanePrison', null, "PRIGIONE ARCANA!"), '#00f0ff', 28, true);
            }
            this.attackCooldown = Math.max(5.8, 6.8 * cdMult);
        }
        else if (this.type === 'fire_demon') {
            Game.getProjectile().spawn(this.x, this.y, this.angle, this.getScaledProjSpeed(128), actualDmg * 1.30, 'enemy', 'enemy_fireball', false, false, this);
            this.attackCooldown = Math.max(1.5, 2.5 * cdMult);
        }
        else if (this.type === 'pyromancer') {

            let streamDuration = this.isMegaElite ? 3.4 : (this.isElite ? 3.0 : 2.6);
            this.flameStreamTimer = streamDuration;
            this.flameHitTick = 0;
            this.flamePoolTick = 0;
            this.lockedAttackAngle = (this.lockedAttackAngle !== undefined) ? this.lockedAttackAngle : this.angle;
            AudioEngine.playShoot('flame');
            // Cooldown calcolato a partire dalla fine della gettata
            this.attackCooldown = streamDuration + (2.2 * cdMult);
        }
        else if (this.type === 'ring_walker') {
            let fireAngle = (this.lockedAttackAngle !== undefined) ? this.lockedAttackAngle : this.angle;
            let wallSpeed = this.getScaledProjSpeed(145, 1.14);
            let wallMaxRadius = 390;
            let wallDuration = (wallMaxRadius - 20) / wallSpeed;
            Game.getHazard().spawn(this.x, this.y, wallMaxRadius, wallDuration, actualDmg * 1.15, 0xff1e00, 'enemy_firewall', fireAngle, this);
            Game.spawnLightFlash(this.x, this.y, 0xff2200, 4.5, 340, 0.22);
            AudioEngine.playFireWall();
            // Rateo di attacco invariato (finestra di ricarica scudo estesa a 5.0s)
            this.attackCooldown = Math.max(4.20, 4.60 * cdMult);
        }
        else if (this.type === 'orc' && !this.isBerserk) {
            let slamAngle = (this.lockedAttackAngle !== undefined) ? this.lockedAttackAngle : this.angle;
            let impX = this.x + Math.cos(slamAngle) * 38;
            let impY = this.y + Math.sin(slamAngle) * 38;
            this.push(Math.cos(slamAngle), Math.sin(slamAngle), 12);
            this.clubRecoveryTimer = 0.48;
            this.attackCooldown = 0.95 * cdMult;

            AudioEngine.playBreak('crate');
            Game.addTrauma(0.22);
            let slamNova = Game.getParticle();
            slamNova.spawn(impX, 6, impY, SharedMat.spriteYellow, 'nova');
            slamNova.baseSize = 54;
            for (let d = 0; d < 4; d++) Game.getParticle().spawn(impX, 6, impY, SharedMat.spriteDust, 'dust');

            if (Game.player && !Game.player.dead && !Game.player.isDashing) {
                let dxP = Game.player.x - impX, dyP = Game.player.y - impY;
                let hitRad = 38 + Game.player.radius;
                if ((dxP * dxP + dyP * dyP) <= hitRad * hitRad) {
                    Game.player.takeDamage(actualDmg * 1.15, this);
                }
            }
        }
        else if (this.type !== 'leaper' && this.type !== 'dark_prophet') {
            this.attackSwingTimer = 0.28;
            let dmg = this.isPursuer ? (Game.player.stats.maxHp * 0.30) : actualDmg;
            Game.player.takeDamage(dmg, this);
            this.push(Math.cos(this.angle), Math.sin(this.angle), this.type === 'golem' ? 3 : 18);
        }
    }

    takeDamage(amount, source, isCrit = false, canInfect = true, dmgKind = null) {
        if (this.dead) return;
        if (this.isPursuer) {
            if (source === Game.player) {
                if (Game.player.obeliskSlowTimer > 0) {
                    this.slowedTimer = Math.max(this.slowedTimer || 0, 2.5);
                    this.slowMult = 0.70;
                    this.slowType = 'blue';
                    this.frozenTimer = Math.max(this.frozenTimer || 0, 0.5);
                }
            }
            if (!this.immuneTimer || Game.playTime > this.immuneTimer) {
                Game.getFloatingText().spawn(this.x, this.y + 20, getText('combat.immune', null, "IMMUNE"), '#aa00ff', 35, true);
                this.immuneTimer = Game.playTime + 0.5;
            }
            return;
        }

        if (this.isMegaElite && this.megaAffix === 'astral_shield' && source === Game.player) {
            let origin = Game._activeHitSourcePos || ((Game._activeHitProj && Game._activeHitProj.sourceEntity) ? Game._activeHitProj.sourceEntity : Game.player);
            if (origin && typeof origin.x === 'number') {
                let shieldR = this.megaAuraRadius || 185;
                let effR = shieldR + (origin.radius || 16);
                let dxO = origin.x - this.x;
                let dyO = origin.y - this.y;
                if ((dxO * dxO + dyO * dyO) > effR * effR) {
                    this._astralBlockedHit = true;
                    this._shieldClang = true;
                    AudioEngine.playHit('shield_clang');
                    Haptics.vibrate(8);
                    let blkAng = Math.atan2(dyO, dxO);
                    let bx = this.x + Math.cos(blkAng) * shieldR;
                    let by = this.y + Math.sin(blkAng) * shieldR;
                    for (let k = 0; k < (AppSettings.isLow ? 2 : 4); k++) {
                        Game.getParticle().spawn(bx + MathUtils.randomRange(-8, 8), 18, by + MathUtils.randomRange(-8, 8), SharedMat.spriteBlue, 'spark');
                    }
                    if (!this._lastAstralMsgTime || Game.playTime - this._lastAstralMsgTime >= 0.55) {
                        this._lastAstralMsgTime = Game.playTime;
                        Game.getFloatingText().spawn(this.x, this.y + 34, getText('combat.blockedAstral', null, "BLOCCATO (ASTRALE)"), '#38bdf8', 22, true);
                    }
                    return;
                }
            }
        }

        this._shieldClang = false;
        let aura = Game.getAuraAt(this.x, this.y);
        if (aura === 'green') amount *= 0.65;

        let hasJudgment = (source === Game.player && Game.player && Game.player.modifiers.executioner);
        let hasFuryApexCrit = (isCrit && source === Game.player && Game.player && Game.player.modifiers.furyApex);
        let hasShieldPen = (hasJudgment || hasFuryApexCrit);
        let shieldPenMult = (hasJudgment ? 0.50 : 1.0) * (hasFuryApexCrit ? 0.60 : 1.0);

        let shieldBreaker = (source === Game.player && Game.player && Game.player.modifiers && Game.player.modifiers.shatterImpact) ? 1.30 : 1.0;

        if (source === Game.player && Game.player && this.type !== 'crystal' && Game.player.modifiers && Game.player.modifiers.focusShatter) {
            if (Game.player._focusTarget !== this) {
                if (Game.player._focusTarget) Game.player._focusTarget.consecutiveHitsFromPlayer = 0;
                Game.player._focusTarget = this;
                this.consecutiveHitsFromPlayer = 0;
            }
            if (this.consecutiveHitsFromPlayer > 0) {
                amount *= (1.0 + Math.min(0.24, this.consecutiveHitsFromPlayer * 0.008));
            }
            this.consecutiveHitsFromPlayer = (this.consecutiveHitsFromPlayer || 0) + 1;
        }

        let executionTriggered = false;
        if (hasJudgment) {
            let hpRatio = this.stats.hp / this.stats.maxHp;
            if (!this.isBoss && hpRatio < 0.30) { amount *= 1.75; executionTriggered = true; }
            else if (this.isBoss && hpRatio < 0.20) { amount *= 1.25; executionTriggered = true; }
            if (executionTriggered && (!this._lastExecFx || Game.playTime - this._lastExecFx > 0.25)) {
                this._lastExecFx = Game.playTime;
                for (let j = 0; j < 3; j++) {
                    let ray = Game.getParticle();
                    ray.spawn(this.x, 18 + j * 24, this.y, (j === 0 ? SharedMat.spriteYellow : SharedMat.spriteWhite), 'nova');
                    ray.baseSize = 85 - j * 20;
                }
                Game.spawnLightFlash(this.x, this.y, 0xffe680, 4.0, 260, 0.14);
            }
        }
        let openerBonus = (source === Game.player && Game.player && Game.player.modifiers)
            ? (Game.player.modifiers.openerDmgBonus || (Game.player.modifiers.openerDmg ? 0.25 : 0))
            : 0;
        if (openerBonus > 0 && (this.stats.hp / this.stats.maxHp) >= 0.70) amount *= (1.0 + openerBonus);
        if ((this.totemVulnTimer || 0) > 0 && source === Game.player) {
            const extraVuln = (Game.player && Game.player.modifiers && Game.player.modifiers.totemVulnBonus) ? Game.player.modifiers.totemVulnBonus : 0;
            amount *= (1.15 + extraVuln);
        }
        if (source === Game.player && Game.player && Game.player.modifiers) {
            const isUnderCC = ((this.slowedTimer || 0) > 0 || (this.frozenTimer || 0) > 0 || (this.goblinStunTimer || 0) > 0 || (this.rollerStunTimer || 0) > 0 || (this.staggerTimer || 0) > 0 || (this.permafrostTimer || 0) > 0);
            if (isUnderCC && Game.player.modifiers.ccDmgBonus > 0) {
                amount *= (1.0 + Game.player.modifiers.ccDmgBonus);
            }
            if (Game.player.modifiers.permafrostMastery && (this.frozenTimer || 0) > 0) {
                amount *= 1.20;
            }
        }

        if (this.isProphetBuffed) {
            amount *= Math.min(1.0, (1.0 - 0.95 * shieldPenMult) * shieldBreaker);
            if (!hasShieldPen) isCrit = false;
            this._shieldClang = true;
            if (Game.frameCount % 4 === 0) Game.getParticle().spawn(this.x, 20, this.y, SharedMat.spriteWhite, 'spark');
            if (source === Game.player && !hasShieldPen && (!this._lastBlockTextTime || Game.playTime - this._lastBlockTextTime >= 0.55)) {
                this._lastBlockTextTime = Game.playTime;
                Game.getFloatingText().spawn(this.x, this.y + 26, getText('combat.blocked', null, "BLOCCATO"), '#93c5fd', 18, false);
            }
        }

        if (this.type === 'ring_walker') {
            if ((this.ringRecoverTimer || 0) <= 0) {
                amount *= Math.min(1.0, (1.0 - 0.95 * shieldPenMult) * shieldBreaker);
                if (!hasShieldPen) isCrit = false;
                this._shieldClang = true;
                if (Game.frameCount % 3 === 0) Game.getParticle().spawn(this.x, this.radius * 2.55, this.y, SharedMat.spriteRed, 'spark');
                if (source === Game.player && !hasShieldPen && (!this._lastBlockTextTime || Game.playTime - this._lastBlockTextTime >= 0.55)) {
                    this._lastBlockTextTime = Game.playTime;
                    Game.getFloatingText().spawn(this.x, this.y + 26, getText('combat.blocked', null, "BLOCCATO"), '#93c5fd', 18, false);
                }
            } else {
                amount *= 1.25;
            }
        }

        if (this.type === 'fire_demon') {
            if ((this.telegraphTimer || 0) <= 0 && (this.coreExposedTimer || 0) <= 0) {
                amount *= Math.min(1.0, (1.0 - 0.80 * shieldPenMult) * shieldBreaker);
                if (!hasShieldPen) isCrit = false;
                this._shieldClang = true;
                if (Game.frameCount % 3 === 0) Game.getParticle().spawn(this.x, this.radius * 1.5, this.y, SharedMat.spriteWhite, 'spark');
            } else {

                amount *= 1.50;
            }
        }

        if (this.type === 'pyromancer' && (this.flameStreamTimer || 0) > 0) {
            amount *= Math.min(1.0, (1.0 - 0.80 * shieldPenMult) * shieldBreaker);
            if (!hasShieldPen) isCrit = false;
            this._shieldClang = true;
            if (Game.frameCount % 3 === 0) Game.getParticle().spawn(this.x, this.radius * 1.6, this.y, SharedMat.spriteRed, 'spark');
        }

        if (this.type === 'goblin' && (this.goblinStunTimer || 0) > 0) {
            amount *= 1.50;
        }
if (this.type === 'roller') {
            if (this.state === 'roller_roll') {
                amount *= Math.min(1.0, (1.0 - 0.50 * shieldPenMult) * shieldBreaker);
                this._shieldClang = true;
                if (Game.frameCount % 3 === 0) Game.getParticle().spawn(this.x, this.radius * 1.2, this.y, SharedMat.spriteYellow, 'spark');
            } else if ((this.rollerStunTimer || 0) > 0) {

                amount *= 1.50;
            }
        }
        if (this.type === 'orc' && (this.clubRecoveryTimer || 0) > 0) {
            amount *= 1.25;
        }

        if (this.type === 'golem' && source && typeof source.x === 'number') {
            let angleToSource = Math.atan2(source.y - this.y, source.x - this.x);
            let golemFacingAngle = -this.mesh.rotation.y + Math.PI / 2;
            let diff = MathUtils.wrapAngle(angleToSource - golemFacingAngle);
            if (Math.abs(diff) < Math.PI / 1.5) {
                amount *= Math.min(1.0, (1.0 - 0.80 * shieldPenMult) * shieldBreaker);
                if (!hasShieldPen) isCrit = false;
                this._shieldClang = true;
                this.golemShieldFlashTimer = 0.28;
                Game.getParticle().spawn(this.x + Math.cos(angleToSource) * this.radius, 15, this.y + Math.sin(angleToSource) * this.radius, SharedMat.spriteBlue, 'spark');
                this.hitSquashTimer = 0.12;
                if (source === Game.player && !hasShieldPen && (!this._lastBlockTextTime || Game.playTime - this._lastBlockTextTime >= 0.50)) {
                    this._lastBlockTextTime = Game.playTime;
                    Game.getFloatingText().spawn(this.x, this.y + 28, getText('combat.blocked', null, "BLOCCATO"), '#93c5fd', 19, false);
                }
            } else {
                amount *= 1.25;
            }
        }

        if (source === Game.player && !dmgKind && this.type !== 'crystal' && !this.isEssencePod && typeof TutorialSystem !== 'undefined' && TutorialSystem.enabled) {
            TutorialSystem.onEvent('enemy_hit', { infused: !!(Game.player && Game.player.essence) });
        }

        if (source === Game.player && this.isBoss && Game.ultimateActive && Game.player.modifiers.ultDurationPerKill) {
            Game.player.modifiers.ultBossCritCount = (Game.player.modifiers.ultBossCritCount || 0) + 1;
            if (Game.player.modifiers.ultBossCritCount >= 3) {
                Game.player.modifiers.ultBossCritCount = 0;
                if (typeof Game.extendUltimate === 'function') Game.extendUltimate(0.65);
            }
        }

        const isShieldedOrInvuln = !!(this._shieldClang || this.isInvulnerable || this.isPursuer || (this.isBoss && this.bossElement === 'blue' && this.activeNodeCount > 0) || this.type === 'crystal' || this.type === 'crate' || this.type === 'urn');
        if (isCrit && !isShieldedOrInvuln && source === Game.player && Game.player.modifiers.critGold && Math.random() < (Game.player.modifiers.critGoldChance || 0.20)) {
            const cgCd = Game.player.modifiers.critGoldCd || 1.5;
            if (!Game.player._lastCritGoldTime || Game.playTime - Game.player._lastCritGoldTime >= cgCd) {
                Game.player._lastCritGoldTime = Game.playTime;
                Game.coins++;
                if (UI.els.coins) UI.els.coins.innerText = Game.coins;
                if (Game.spawnHudDust) Game.spawnHudDust('coin', this.x, this.y, 5);
                Game.getFloatingText().spawn(this.x, this.y, "+1", '#ffff00', 20);
            }
        }

        if (this.fireDebuffTimer > 0 && Game.player && Game.player.modifiers.fireTrailDebuff) amount *= 1.20;
        if (this.prismaticMarkTimer > 0) amount *= 1.20;
        if (this.permafrostTimer > 0) amount *= 1.10;
        if (source === Game.player && Game.matchStats) {
            Game.matchStats.dmgDealt += amount;
            if (amount > (Game.matchStats.maxHit || 0)) Game.matchStats.maxHit = Math.round(amount);
            if (isCrit) Game.matchStats.critHits = (Game.matchStats.critHits || 0) + 1;
        }

        let wasVulnerableFireDemon = (this.type === 'fire_demon' && ((this.telegraphTimer || 0) > 0 || (this.coreExposedTimer || 0) > 0));
        if (this.type === 'mage' && this.blinkAnimTimer <= 0 && this.blinkCooldown > 0.45) {
            this.blinkCooldown = Math.max(0.35, this.blinkCooldown * 0.45);
        }
        super.takeDamage(amount, source, isCrit, dmgKind);
        if (this.dead && wasVulnerableFireDemon) {
            this._detonateCoreOnDeath = true;
        }

        if (source === Game.player && this.type !== 'crystal' && !this.dead) {
            let isArchon = (SkinSystem.selectedId === 'solar_archon');
            let hasObeliskBurn = (Game.player.obeliskBurnTimer > 0);
            if (isArchon || hasObeliskBurn) {
                let baseAtk = ((Game.player.stats.minDmg + Game.player.stats.maxDmg) * 0.5) * Game.player.modifiers.dmgMult;
                if (Game.player.obeliskDmgTimer > 0) baseAtk *= Game.player.obeliskDmgVal;
                if (isArchon) { this.solarBurnDps = baseAtk / 5.0; this.solarBurnTimer = 5.0; }
                if (hasObeliskBurn) {
                    let burnDps = baseAtk * 0.20;
                    this.addBurn(burnDps, 5.0);
                    let pushAng = Math.atan2(this.y - Game.player.y, this.x - Game.player.x);
                    let pushDist = this.isBoss ? 8 : (this.type === 'golem' ? 12 : 28);
                    this.push(Math.cos(pushAng), Math.sin(pushAng), pushDist);
                }
            }
            if (Game.player.obeliskSlowTimer > 0) {
                this.slowedTimer = Math.max(this.slowedTimer || 0, 2.5);
                this.slowMult = 0.70;
                this.slowType = 'blue';
                this.frozenTimer = Math.max(this.frozenTimer || 0, 0.5);
            }

            if (Game.player && Game.player.modifiers && Game.player.modifiers.focusShatter && !this.isBoss) {
                let pushAng = Math.atan2(this.y - Game.player.y, this.x - Game.player.x);
                this.push(Math.cos(pushAng), Math.sin(pushAng), this.type === 'golem' ? 5 : 14);
            }
        }

        if (isCrit && source === Game.player && Game.player && Game.player.modifiers && Game.player.modifiers.lethalEcho && !Game._inCritEcho) {
            Game._inCritEcho = true;
            let echoDmg = amount * 0.25;
            let echoRadSq = 95 * 95;
            let nearby = Game.enemyGrid.findNearby(this, 95);
            for (let i = 0; i < nearby.length; i++) {
                let other = nearby[i];
                if (other !== this && !other.dead && MathUtils.distanceSq(this, other) <= echoRadSq) {
                    other.takeDamage(echoDmg, Game.player, false, false);
                }
            }
            let echoNova = Game.getParticle();
            echoNova.spawn(this.x, 18, this.y, SharedMat.spritePink, 'nova');
            echoNova.baseSize = 120;
            echoNova.life = 0.14; echoNova.maxLife = 0.14;
            Game._inCritEcho = false;
        }

        if (source === Game.player && Game.player.overdrive && Game.player.essence === 'green' && canInfect) {
            this.infected = true;
        }
    }

    onDeath() {
        if (this.telegraphMesh) this.telegraphMesh.visible = false;
        this.clearHunterTelegraph();
        if (this._archerLaser) {
            this._archerLaser.active = false;
            this._archerLaser.mesh.visible = false;
            this._archerLaser = null;
        }
        this.hideAuras();
        if (this.trapperAuraGlow) this.trapperAuraGlow.visible = false;
        if (this.megaAuraGlow) this.megaAuraGlow.visible = false;
        if (this.megaAuraRing) this.megaAuraRing.visible = false;
        if (AppSettings.isUltraPC) {
            const deathColorHex = (this.mat && this.mat.color) ? this.mat.color.getHex() : 0xffaa44;
            Game.spawnLightFlash(this.x, this.y, deathColorHex, this.isElite ? 4.5 : 2.4, this.isElite ? 300 : 190, 0.14);
        }

        if (this.beams) {
            for (let i = 0; i < 3; i++) {
                this.beams[i].visible = false;
                this.beamGlows[i].visible = false;
                this.targetShields[i].visible = false;
            }
        }
        if (this.type === 'dark_prophet' && this.buffTargets) {
            for (let i = 0; i < this.buffTargets.length; i++) {
                let target = this.buffTargets[i];
                if (!target) continue;
                let isStillBuffed = false;
                for (let j = 0; j < Game.enemies.length; j++) {
                    let otherProphet = Game.enemies[j];
                    if (otherProphet !== this && otherProphet.type === 'dark_prophet' && !otherProphet.dead && otherProphet.buffTargets && otherProphet.buffTargets.includes(target)) {
                        isStillBuffed = true;
                        break;
                    }
                }
                target.isProphetBuffed = isStillBuffed;
                if (!target.dead && !target.isDying && target.active && target.frozenTimer !== undefined && target.type !== 'crate' && target.type !== 'urn' && target.type !== 'crystal') {
                    if (!target.frozenTimer || target.frozenTimer <= 1.5) target._stunFxHex = 0xff8800;
                    target.frozenTimer = Math.max(target.frozenTimer || 0, 1.5);
                    if (target.telegraphTimer > 0) {
                        target.telegraphTimer = 0;
                        if (target.attackCooldown > 5) target.attackCooldown = 0.8;
                    }
                    if (target.clearHunterTelegraph) target.clearHunterTelegraph();
                    if (target.hunterState) target.hunterState = null;
                    let stunNova = Game.getParticle();
                    stunNova.spawn(target.x, 22, target.y, SharedMat.spriteYellow, 'nova');
                    stunNova.baseSize = Math.max(54, (target.radius || 14) * 3.4);
                    stunNova.life = 0.22; stunNova.maxLife = 0.22;
                    if (!AppSettings.isLow) {
                        let spCount = AppSettings.useMobileLimits ? 3 : 6;
                        for (let s = 0; s < spCount; s++) {
                            Game.getParticle().spawn(target.x + MathUtils.randomRange(-10, 10), 22, target.y + MathUtils.randomRange(-10, 10), s % 2 === 0 ? SharedMat.spriteYellow : SharedMat.spriteRed, 'spark');
                        }
                    }
                    Game.getFloatingText().spawn(target.x, target.y + 18, getText('combat.stun15', null, "STUN 1.5s!"), '#fbbf24', 24, true);
                }
            }
            this.buffTargets = [];
        }

        if (this.isBossNode) {
            let boss = this.bossRef;
            let kind = this.bossNodeKind;
            let wasCleanup = !!this._bossCleanupKill;
            this.isBossNode = false;
            this.bossNodeKind = null;
            this.bossRef = null;
            this._bossCleanupKill = false;
            if (this.shadowMesh) this.shadowMesh.visible = false;
            this.active = false;
            this.mesh.visible = false;
            if (wasCleanup) return;

            let isPylon = (kind === 'pylon');
            let isProphet = (kind === 'prophet');
            let nodeColorStr = isPylon ? '#00ddff' : (isProphet ? '#ff6a00' : '#33ff44');
            let nodeColorHex = isPylon ? 0x00ddff : (isProphet ? 0xff5500 : 0x33ff44);
            let pMat = isPylon ? SharedMat.spriteBlue : (isProphet ? SharedMat.spriteRed : SharedMat.spriteGreen);
            Game.addTrauma(0.45);
            let pCount = AppSettings.isLow ? 6 : (AppSettings.useMobileLimits ? 12 : 20);
            for (let i = 0; i < pCount; i++) Game.getParticle().spawn(this.x, 22, this.y, pMat, 'spark');
            let bNova = Game.getParticle();
            bNova.spawn(this.x, 18, this.y, pMat, 'nova');
            bNova.baseSize = 115;
            AudioEngine.playShoot('chain_lightning');
            if (isProphet) AudioEngine.playEnemyDeath();

            if (boss && !boss.dead && !boss.isDying && boss.active) {
                if (boss.bossNodes) {
                    let nIdx = boss.bossNodes.indexOf(this);
                    if (nIdx !== -1) boss.bossNodes.splice(nIdx, 1);
                    boss.activeNodeCount = boss.bossNodes.length;
                }
                let remaining = boss.activeNodeCount || 0;

                // Ogni Cristallo (Blu) / Bozzolo (Verde) distrutto rilascia 1 Essenza garantita in sintonia col Boss!
                let ess = Game.getEssence();
                if (ess) {
                    let bossElem = isPylon ? 'blue' : (isProphet ? 'red' : 'green');
                    let allElems = ['red', 'blue', 'green'];
                    let chosenEss = Math.random() < 0.65 ? bossElem : allElems[Math.floor(Math.random() * 3)];
                    ess.spawn(this.x, this.y, chosenEss);
                }

                let dxB = boss.x - this.x;
                let dyB = boss.y - this.y;
                let distB = Math.hypot(dxB, dyB) || 1;
                Game.getDashLine().spawn((this.x + boss.x) * 0.5, (this.y + boss.y) * 0.5, distB, Math.atan2(dyB, dxB), nodeColorHex, 7.5, 0.32);

                if (remaining > 0) {
                    let chipDmg = boss.stats.maxHp * 0.030;
                    let remTxt = remaining === 1
                        ? getText('combat.bossRemainingOne', null, '1 RIMASTO')
                        : getText('combat.bossRemainingMany', { count: remaining }, `${remaining} RIMASTI`);
                    let chipLabel = isPylon
                        ? getText('combat.bossCrystalBroken', { rem: remTxt }, `CRISTALLO INFRANTO! (${remTxt})`)
                        : getText('combat.bossCocoonBroken', { rem: remTxt }, `BOZZOLO DISTRUTTO! (${remTxt})`);
                    boss.applyDirectMechanicDamage(chipDmg, chipLabel, nodeColorStr);
                } else {
                    let shatterDmg = boss.stats.maxHp * 0.060;
                    let breakTitle = isPylon
                        ? getText('combat.bossCircuitBroken', null, "CIRCUITO SPEZZATO!")
                        : getText('combat.bossSymbiosisBroken', null, "SIMBIOSI SPEZZATA!");
                    let stagLabel = isPylon
                        ? getText('combat.bossArchonExposed', null, "ARCONTE ESPOSTO!")
                        : getText('combat.bossQueenStunned', null, "SOVRANA STORDITA!");
                    boss.applyDirectMechanicDamage(shatterDmg, breakTitle, nodeColorStr);
                    boss.triggerStagger(isPylon ? 3.4 : 3.2, stagLabel);
                    boss.nodeTimer = this.level <= 5 ? 25.0 : 22.0;

                    // Boss Verde: rompere entrambi i Bozzoli purifica le pozze tossiche intorno a lei
                    if (kind === 'cocoon' && Game.hazards) {
                        for (let hIdx = 0; hIdx < Game.hazards.length; hIdx++) {
                            let hz = Game.hazards[hIdx];
                            if (hz && hz.active && hz.type === 'enemy_fire' && MathUtils.distanceSq(boss, hz) <= 360 * 360) {
                                hz.active = false;
                                if (hz.group) hz.group.visible = false;
                            }
                        }
                    }
                }
            }
            return;
        }

        if (this.type === 'crystal') {
            this.crystalTriggered = false;
            this.crystalFuseTimer = 0;
            if (this.modelParts && this.modelParts.dangerRing) this.modelParts.dangerRing.visible = false;
            if (this.shadowMesh) this.shadowMesh.visible = false;
            Game.getHazard().spawn(this.x, this.y, 100, 0.5, 300 * Game.difficultyMult, 0xaa00ff, 'crystal_fire', 0, this);
            if (typeof Game.damageEssenceContainersInRadius === 'function') {
                Game.damageEssenceContainersInRadius(this.x, this.y, 110, 'explosion');
            }
            let cNova = Game.getParticle();
            cNova.spawn(this.x, 18, this.y, SharedMat.spritePink, 'nova');
            cNova.baseSize = 180;
            Game.spawnLightFlash(this.x, this.y, 0xff00ff, 6.0, 260, 0.25);
            let projCount = 3;
            let speed = this.getScaledProjSpeed(210);
            let dmg = this.stats.maxDmg * 1.5;
            for (let i = 0; i < projCount; i++) {
                let a = (Math.PI * 2 / projCount) * i + (Math.random() * 0.5);
                Game.getProjectile().spawn(this.x, this.y, a, speed, dmg, 'enemy', 'enemy_bolt', false, false, this);
            }
            Game.addTrauma(0.2);
            let pCount = AppSettings.isLow ? 5 : (AppSettings.isDesktopUltra ? 40 : 20);
            for (let i = 0; i < pCount; i++) Game.getParticle().spawn(this.x, 20, this.y, SharedMat.spritePink, 'spark');
            AudioEngine.playShoot('explosive_arrow');
            this.active = false; this.mesh.visible = false;
            return;
        }

        this.shadowMesh.visible = false;
        AudioEngine.playEnemyDeath();
        Game.player.gainXp(this.xpValue, this.x, this.y);

        if (this._detonateCoreOnDeath) {
            this._detonateCoreOnDeath = false;
            let expRadius = 195;
            let expRadSq = expRadius * expRadius;
            let detDmg = this.stats.maxHp * 1.25 + this.stats.maxDmg * 3.0;

            let nearby = Game.enemyGrid.findNearby(this, expRadius);
            for (let i = 0; i < nearby.length; i++) {
                let other = nearby[i];
                if (other !== this && !other.dead && other.type !== 'crystal') {
                    let dx = other.x - this.x;
                    let dy = other.y - this.y;
                    let dSq = dx * dx + dy * dy;
                    if (dSq <= expRadSq) {
                        other.takeDamage(detDmg, Game.player, true, false);
                        let pushAng = Math.atan2(dy, dx);
                        other.push(Math.cos(pushAng), Math.sin(pushAng), 110);
                    }
                }
            }

            Game.getHazard().spawn(this.x, this.y, expRadius, 0.38, 0, 0xffaa00, 'nova_ring');
            Game.spawnLightFlash(this.x, this.y, 0xffaa00, 9.5, 520, 0.32);
            Game.spawnDecal(this.x, this.y, 'scorch');
            Game.addTrauma(0.85);
            AudioEngine.playShoot('explosive_arrow');
            let fBurst = AppSettings.isLow ? 6 : 16;
            for (let b = 0; b < fBurst; b++) {
                let ba = (Math.PI * 2 / fBurst) * b;
                Game.getParticle().spawn(this.x, 18, this.y, b % 2 === 0 ? SharedMat.spriteYellow : SharedMat.spriteRed, 'flame', ba);
            }
        }

        if (Game.player && Game.player.modifiers && Game.player.modifiers.pathWind && !this._bossCleanupKill && !Game.player.dead) {
            const windCount = Game.player._windRefundsThisDash || 0;
            if (windCount < 2 && (Game.player.isDashing || (Game.player._windKillWindowTimer || 0) > 0)) {
                const refundRatio = (windCount === 0) ? 0.50 : 0.25;
                const refunded = Game.player.refundDashCooldown(Game.player.getDashMaxCooldown() * refundRatio);
                if (refunded) {
                    Game.player._windRefundsThisDash = windCount + 1;
                    if ((Game.player._windRefundTextCd || 0) <= 0) {
                        Game.player._windRefundTextCd = 0.28;
                        Game.getFloatingText().spawn(Game.player.x, Game.player.y + 22, windCount === 0 ? getText('combat.windDash50', null, '+50% SCATTO') : getText('combat.windDash25', null, '+25% SCATTO'), '#38bdf8', 20, true);
                        Game.getParticle().spawn(Game.player.x, 18, Game.player.y, SharedMat.spriteBlue, 'spark');
                    }
                }
            }
        }

        if (Game.player.modifiers.ultDurationPerKill && Game.ultimateActive) {
            Game.player.modifiers.ultKillCount++;
            if (Game.player.modifiers.ultKillCount >= 3) {
                Game.player.modifiers.ultKillCount = 0;
                if (typeof Game.extendUltimate === 'function') Game.extendUltimate(0.65);
            }
        }

        let pMods = Game.player ? Game.player.modifiers : {};
        const isCustMat = !!(this.mat && this.mat.map && this.mat.map._isCustomAtlas);
        let cHex = this.isGolden
            ? 0xffd700
            : (isCustMat
                ? (this.baseColorHex || 0x888888)
                : ((this.type === 'crystal' && this.mat.emissive) ? this.mat.emissive.getHex() : this.mat.color.getHex()));

        this.mesh.position.set(this.x, this.mesh.position.y, this.y);
        this.mesh.updateMatrix();
        this.mesh.updateMatrixWorld(true);

        const _pos = Game._vec3;
        const _quat = Game._dummyQuat;
        const _scale = Game._dummyScale;
        let pieceIdx = 0;

        this.mesh.traverse((child) => {
            if (Debris.isExcludedMesh(child, this.mat, this.modelParts)) return;
            if (Math.random() > 0.75) return;

            child.matrixWorld.decompose(_pos, _quat, _scale);
            _pos.y = Math.max(5, Math.min(60, _pos.y));
            if (Game.map && Game.map.isSolid(_pos.x, _pos.z, true)) {
                _pos.x = this.x; _pos.z = this.y;
            }

            let isRingPiece = (this.modelParts && child === this.modelParts.fireRingCore);
            let colorInfo = isRingPiece
                ? { hex: 0xff3318, isSrgb: false }
                : Debris.resolvePieceColorInfo(child, this.mat, cHex, pieceIdx);
            let pieceColor = colorInfo.hex;
            let pieceIsSrgb = colorInfo.isSrgb;
            let debrisType = Debris.resolvePieceType(child.geometry, this.type, isRingPiece);
            if (pMods.miserPact && pMods.bloodthirst) { pieceColor = (pieceIdx % 2 === 0) ? 0xffd700 : 0xaa0011; pieceIsSrgb = false; }
            else if (pMods.miserPact) { pieceColor = 0xffd700; pieceIsSrgb = false; }
            else if (pMods.bloodthirst) { pieceColor = 0xaa0011; pieceIsSrgb = false; }
            pieceIdx++;

            let debris = Game.getDebris();
            if (debris) debris.spawn(_pos, _quat, _scale, debrisType, pieceColor, this.radius, this.isElite && !pMods.miserPact, false, 0, 0, pieceIsSrgb);
        });

        if (pMods.miserPact) {
            let gNova = Game.getParticle(); gNova.spawn(this.x, 20, this.y, SharedMat.spriteYellow, 'nova'); gNova.baseSize = 85;
            for (let i = 0; i < 8; i++) { let sp = Game.getParticle(); sp.spawn(this.x, 18, this.y, SharedMat.spriteYellow, 'spark'); sp.baseSize = 18; }
        }
        if (pMods.executioner) {
            let sRing = Game.getParticle(); sRing.spawn(this.x, 15, this.y, SharedMat.spriteWhite, 'nova'); sRing.baseSize = 90;
            for (let i = 0; i < 4; i++) {
                let soul = Game.getParticle();
                soul.spawn(this.x + MathUtils.randomRange(-4, 4), 16 + i * 12, this.y + MathUtils.randomRange(-4, 4), (i % 2 === 0 ? SharedMat.spriteWhite : SharedMat.spriteBlue), 'trail');
                soul.vy = 210 + i * 45; soul.vx = 0; soul.vz = 0; soul.baseSize = 28 - i * 4; soul.life = 0.75; soul.maxLife = 0.75;
            }
        }
        if (pMods.bloodthirst) {
            let bNova = Game.getParticle(); bNova.spawn(this.x, 22, this.y, SharedMat.spriteRed, 'nova'); bNova.baseSize = 115;
            for (let i = 0; i < 6; i++) { let bp = Game.getParticle(); bp.spawn(this.x, 20, this.y, SharedMat.spriteRed, 'spark'); bp.baseSize = 20; }
        }

        if ((this.type === 'slime' || this.type === 'slime_mini') && !this._bossCleanupKill) {
            let poolRadius = this.type === 'slime' ? 45 : 25;
            let poolDamage = this.stats.maxDmg * 0.4;
            Game.getHazard().spawn(this.x, this.y, poolRadius, 4.0, poolDamage, 0xaa00ff, 'crystal_fire');
            Game.getParticle().spawn(this.x, 15, this.y, SharedMat.spritePink, 'nova');
            AudioEngine.playShoot('flame');

            if (this.type === 'slime') {
                let firstMini = null;
                for (let i = 0; i < 2; i++) {
                    let sx = this.x + (i === 0 ? -18 : 18) + MathUtils.randomRange(-6, 6);
                    let sy = this.y + MathUtils.randomRange(-14, 14);
                    if (Game.map.isSolid(sx, sy)) { sx = this.x; sy = this.y; }
                    let mini = Game.getEnemy();
                    if (mini) {
                        mini.spawn(sx, sy, 'slime_mini', this.level, true);
                        if (this.isBossMinion) {
                            mini.isBossMinion = true;
                            mini.bossMinionElement = this.bossMinionElement || 'green';
                            mini.stats.maxHp = Math.max(14, Math.floor(mini.stats.maxHp * 0.72));
                            mini.stats.hp = mini.stats.maxHp;
                        }
                        Game.enemies.push(mini);
                        Game.enemyGrid.insert(mini);
                        Game.floorMaxKills++;
                        if (!firstMini) {
                            firstMini = mini;
                        } else {
                            firstMini.siblingSlime = mini;
                            firstMini._siblingSlimeId = mini.id;
                            mini.siblingSlime = firstMini;
                            mini._siblingSlimeId = firstMini.id;
                        }
                    }
                }
            }
        }

        Game.getParticle().spawn(this.x, 15, this.y, SharedMat.spriteWhite, 'nova');
        let energyMat = SharedMat.spriteRed;
        if (this.type === 'goblin' || this.type === 'leaper') energyMat = SharedMat.spriteGreen;
        else if (this.type === 'mage' || this.type === 'skeleton_archer') energyMat = SharedMat.spriteBlue;

        let pCount = AppSettings.isLow ? 3 : (AppSettings.useMobileLimits ? 6 : 15);
        for (let i = 0; i < pCount; i++) Game.getParticle().spawn(this.x, 20, this.y, energyMat, 'spark');

        if (Game.player.modifiers.vampirismMaxHp > 0 && Math.random() < 0.10) {
            let heal = Game.player.stats.maxHp * Game.player.modifiers.vampirismMaxHp * (Game.getHealScale ? Game.getHealScale() : 1.0);
            Game.player.stats.hp = Math.min(Game.player.stats.maxHp, Game.player.stats.hp + heal);
            Game.getFloatingText().spawn(this.x, this.y, `+${Math.max(1, Math.floor(heal))} HP`, '#ff0000', 16);
        }
        if (Game.player && Game.player.modifiers && Game.player.modifiers.killHealEvery10 && !Game.player.dead) {
            Game.player._killHealCounter = (Game.player._killHealCounter || 0) + 1;
            if (Game.player._killHealCounter >= 10) {
                Game.player._killHealCounter = 0;
                const healScale = Game.getHealScale ? Game.getHealScale() : 1.0;
                const h = Game.player.stats.maxHp * 0.04 * healScale;
                Game.player.stats.hp = Math.min(Game.player.stats.maxHp, Game.player.stats.hp + h);
                Game.getFloatingText().spawn(Game.player.x, Game.player.y + 18, `+${Math.max(1, Math.floor(h))} HP`, '#4ade80', 18);
                Game.getParticle().spawn(Game.player.x, 18, Game.player.y, SharedMat.spriteGreen, 'spark');
            }
        }

        if (this.infected) Game.spawnDecal(this.x, this.y, 'poison');
        else Game.spawnDecal(this.x, this.y, 'blood');

        const cleanupChild = (child) => {
            if ((child.isMesh || child.isSprite) && child.material && child.material !== this.mat && !SharedMatSet.has(child.material)) {
                if (Array.isArray(child.material)) child.material.forEach(m => m.dispose());
                else child.material.dispose();
            }
        };
        if (this.isPursuer) this.mesh.traverse(cleanupChild);

        this.active = false; this.mesh.visible = false;

        if (this.infected) {
            Game.addTrauma(0.3);
            for (let i = 0; i < 3; i++) {
                let p = Game.getProjectile();
                p.spawn(this.x, this.y, (Math.PI * 2 / 3) * i, 600, Game.player.stats.maxDmg * 2.5 * Game.player.modifiers.dmgMult, 'player', 'homing_arrow');
                p.canInfect = false;
            }
            Game.getHazard().spawn(this.x, this.y, 40, 3.0, Game.player.stats.maxDmg * Game.player.modifiers.dmgMult, ESSENCE_COLORS.green, 'poison');
        }

        let hpRatio = Game.player.stats.hp / Game.player.stats.maxHp;
        let baseLifeChance = 0.0045;
        if (hpRatio > 0.8) baseLifeChance = 0.0009;
        else if (hpRatio < 0.3) baseLifeChance = 0.020;

        let floorLifeCurve = Math.min(1.18, 0.65 + (Game.floor * 0.035));
        let lifeChance = baseLifeChance * floorLifeCurve * Game.player.modifiers.healDropMult;
        if (this.isMegaElite) lifeChance *= 5.0;
        else if (this.isElite) lifeChance *= 3.0;
        if (Game.lives >= 3) lifeChance = lifeChance / (1 + (Game.lives - 2) * 0.50);
        if (Game.player.modifiers.noHealDrops) lifeChance = 0;

        if (this._bossCleanupKill) {
            this._bossCleanupKill = false;
            return;
        }

        let itemsToSpawn = [];
        let isMini = (this.type === 'slime_mini');

        const curF = Math.max(1, Game.floor || 1);
        let normCoinChance = Math.min(0.40, 0.30 + Math.max(0, curF - 1) * 0.007);
        let coinChance = (this.isBoss || this.isGolden || this.isMegaElite || this.isElite) ? 1.0 : (isMini ? 0.06 : normCoinChance);
        if (Math.random() < coinChance) {
            let extraNormChance = (!this.isElite && !isMini && curF >= 11) ? Math.min(0.15, (curF - 10) * 0.015) : 0;
            let eliteCount = curF <= 9 ? MathUtils.randomInt(2, 3) : MathUtils.randomInt(3, 4);
            let megaCount = MathUtils.randomInt(4, 5) + Math.min(3, Math.floor(curF / 6));
            let goldenCount = MathUtils.randomInt(7, 10) + Math.min(4, Math.floor(curF / 5));
            let count = this.isBoss ? MathUtils.randomInt(6, 9) : (this.isGolden ? goldenCount : (this.isMegaElite ? megaCount : (this.isElite ? eliteCount : (1 + (Math.random() < extraNormChance ? 1 : 0)))));
            if (Game.isCorrupted && Game.corruptedReward === 'coins') count = Math.ceil(count * 1.5);
            for (let c = 0; c < count; c++) itemsToSpawn.push('coin');
        }

        if (Math.random() < lifeChance && !isMini) {
            itemsToSpawn.push('life');
        }

        // Drop Essenze servitori Boss in sintonia col Boss attivo:
        // - Boss Verde (Sovrana): lo Sciame è la fonte primaria di Essenze (45% drop, pity garantito ogni 2 kill!)
        // - Boss Rosso / Blu: le Essenze arrivano soprattutto dalle meccaniche del Boss (Schianto/Fornace e Cristalli/Blitz), servitori come supporto leggero
        const summonerDropMult = (Game.player && Game.player.modifiers && Game.player.modifiers.pathSummoner) ? 1.30 : 1.0;
        if (this.isBossMinion) {
            const isGreenSwarm = (this.bossMinionElement === 'green');
            let bossEssChance = Math.min(1.0, (isGreenSwarm ? (isMini ? 0.22 : 0.45) : (isMini ? 0.08 : 0.18)) * summonerDropMult);
            let pityThreshold = isGreenSwarm ? 2 : (summonerDropMult > 1 ? 4 : 5);
            let droppedBossEss = false;
            if (Math.random() < bossEssChance) {
                itemsToSpawn.push('essence');
                droppedBossEss = true;
            } else if (!isMini) {
                Game._bossMinionKillsSinceEssence = (Game._bossMinionKillsSinceEssence || 0) + 1;
                if (Game._bossMinionKillsSinceEssence >= pityThreshold) {
                    itemsToSpawn.push('essence');
                    droppedBossEss = true;
                }
            }
            if (droppedBossEss) Game._bossMinionKillsSinceEssence = 0;
        } else {
            const suppressPreEssenceStage = (typeof TutorialSystem !== 'undefined' && TutorialSystem.isGuidedWavesActive && TutorialSystem.isGuidedWavesActive() && !TutorialSystem.seen.shield);
            const isSummonerFloor = (Game.isCorrupted && Game.corruptedType === 'unstable');
            const needsTutEssence = (!suppressPreEssenceStage && typeof TutorialSystem !== 'undefined' && TutorialSystem.enabled
                && !TutorialSystem.seen.totem
                && ((TutorialSystem.activeStep && (TutorialSystem.activeStep.id === 'totem' || TutorialSystem.activeStep.id === 'essence')) || (Game.floor === 1 && TutorialSystem.seen.shield))
                && Game.player && (!Game.player.essenceList || Game.player.essenceList.length < 2));
            let baseEssence = 0.082;
            let comboBonus = Math.min(0.038, Game.combo * 0.0008);
            let densityScale = Math.max(0.68, 1.0 - (Game.floor * 0.014));
            let normalEssenceChance = (baseEssence + comboBonus) * densityScale;
            if (isSummonerFloor) normalEssenceChance = Math.min(0.46, normalEssenceChance * 4.2 + 0.14);
            else if (needsTutEssence) normalEssenceChance = Math.max(normalEssenceChance, 0.40);
            normalEssenceChance = Math.min(1.0, normalEssenceChance * summonerDropMult);
            let essenceChance = suppressPreEssenceStage ? 0 : (this.isMegaElite ? 1.0
                : (this.isElite ? (isSummonerFloor ? 1.0 : Math.min(1.0, 0.55 * summonerDropMult))
                    : (isMini ? Math.min(1.0, (isSummonerFloor ? 0.08 : 0.012) * summonerDropMult) : normalEssenceChance)));
            let droppedEssence = false;
            if (!suppressPreEssenceStage && Math.random() < essenceChance) {
                itemsToSpawn.push('essence');
                droppedEssence = true;
                if (this.isMegaElite && (isSummonerFloor || Math.random() < 0.25)) itemsToSpawn.push('essence');
                else if (this.isElite && isSummonerFloor && Math.random() < 0.50) itemsToSpawn.push('essence');
            } else if (!suppressPreEssenceStage && !isMini) {
                Game._killsSinceEssence = (Game._killsSinceEssence || 0) + 1;
                const normalPity = summonerDropMult > 1 ? 9 : 12;
                if (Game._killsSinceEssence >= (needsTutEssence ? 2 : (isSummonerFloor ? 3 : normalPity))) {
                    itemsToSpawn.push('essence');
                    droppedEssence = true;
                }
            }
            if (droppedEssence) {
                Game._killsSinceEssence = 0;
            }
        }

        let dropRadius = itemsToSpawn.length === 1 ? 0 : 25;
        for (let i = 0; i < itemsToSpawn.length; i++) {
            Game.queueDrop(itemsToSpawn[i], this.x, this.y, dropRadius, false);
        }

        if (this.isElite || this.isMegaElite) {
            if (this.isGolden) Game.getFloatingText().spawn(this.x, this.y, getText('combat.jackpot', null, "JACKPOT!"), '#fbbf24', 44, true);
            else if (this.isMegaElite) {
                if (this.megaAffix === 'overload' && !this._absorbedByFusion) {
                    Game.getHazard().spawn(this.x, this.y, 175, 0.78, this.stats.maxDmg * 0.90, 0xc084fc, 'crystal_nova_ring', 0, this);
                    if (typeof Game.damageEssenceContainersInRadius === 'function') {
                        Game.damageEssenceContainersInRadius(this.x, this.y, 175, 'explosion');
                    }
                    let ovHaz = Game.getHazard();
                    ovHaz.spawn(this.x, this.y, 78, 3.0, this.stats.maxDmg * 0.42, 0xa855f7, 'enemy_fire', 0, this);
                    ovHaz.activationTimer = 0.75;
                    Game.spawnLightFlash(this.x, this.y, 0xc084fc, 8.0, 460, 0.35);
                    let baseAng = Math.random() * Math.PI * 2;
                    for (let k = 0; k < 3; k++) {
                        let orbA = baseAng + (Math.PI * 2 / 3) * k;
                        let orb = Game.getProjectile();
                        orb.spawn(this.x, this.y, orbA, 115, this.stats.maxDmg * 0.78, 'enemy', 'enemy_bolt', false, false, this);
                        orb.spiralRate = 2.15;
                        orb._curSpeed = 115;
                        orb.maxSpiralSpeed = 305;
                        orb.life = 2.4;
                    }
                    Game.getFloatingText().spawn(this.x, this.y + 34, getText('combat.overload', null, "SOVRACCARICO!"), '#e879f9', 30, true);
                } else if (this.megaAffix === 'herald') {
                    let hRad = (this.megaAuraRadius || 250) + 25;
                    let hRadSq = hRad * hRad;
                    let nearbyH = Game.enemyGrid.findNearby(this, hRad);
                    for (let i = 0, len = nearbyH.length; i < len; i++) {
                        let al = nearbyH[i];
                        if (al && al !== this && !al.dead && !al.isBoss && al.type !== 'crystal' && MathUtils.distanceSq(this, al) <= hRadSq) {
                            al.heraldBuffTimer = 0;
                            al.frozenTimer = Math.max(al.frozenTimer || 0, 0.85);
                        }
                    }
                }
            }

            let eliteDensityScale = 28 / Math.max(28, Game.floorMaxKills);
            let relicPenaltyStep = this.isMegaElite ? 0.18 : 0.25;
            let ownedRelicsPenalty = 1 / (1 + Game.player.relics.length * relicPenaltyStep);

            let baseRelicRate = this.isMegaElite ? 0.045 : 0.006;
            let eliteRelicChance = baseRelicRate * eliteDensityScale * ownedRelicsPenalty;
            let maxFloorRelicDrops = 1;

            if ((Game.floorBonusRelics || 0) < maxFloorRelicDrops && Math.random() < eliteRelicChance) {
                let choices = RelicSystem.getChoices();
                if (choices.length > 0) {
                    Game.floorBonusRelics = (Game.floorBonusRelics || 0) + 1;
                    let dropRelic = choices[0];
                    dropRelic.apply(Game.player);
                    Game.player.relics.push(dropRelic);
                    if (Game.player.syncRelicVisuals) Game.player.syncRelicVisuals();
                    if (Game.player.updateAppearance) Game.player.updateAppearance();
                    if (typeof DropBanner !== 'undefined') DropBanner.showRelic(dropRelic);
                    const relicCountEl = document.getElementById('relic-screen-count');
                if (relicCountEl) relicCountEl.innerText = Game.player.relics.length;
                AudioEngine.playRelicDrop();
                    let bonusP = AppSettings.isLow ? 10 : 40;
                    for (let i = 0; i < bonusP; i++) Game.getParticle().spawn(this.x, 20, this.y, SharedMat.spriteLevel, 'spark');
                }
            }
        }

        if (Game.isCorrupted && Game.corruptedType === 'retaliation' && !this.isBoss && this.type !== 'crystal') {
            let projCount = 3;
            let speed = this.getScaledProjSpeed(210);
            let dmg = this.stats.maxDmg * 0.6;
            for (let i = 0; i < projCount; i++) {
                let a = (Math.PI * 2 / projCount) * i;
                Game.getProjectile().spawn(this.x, this.y, a, speed, dmg, 'enemy', 'enemy_bolt', false, false, this);
            }
        }
    }
}

class BossEnemy extends Enemy {
    constructor(x, y, level, element = 'red') {
        super();
        this.bossElement = element;
        this.spawn(x, y, 'boss', level, false, { bossElement: element });
        this.isBoss = true;
        this.radius = 35;
        this.aggroRange = 2000;
        this.attackRange = element === 'blue' ? 560 : 580;

        // Curva HP & Danno Boss riallineata: accesso più progressivo al Piano 5/10 (-22% / -14%) e ~-10% dal Piano 15+ per mantenere sfida tesa ma mai spugnosa
        this.bossTier = Math.max(0, Math.floor((Math.max(5, level) - 5) / 5));
        let effLvl = Math.max(0, level - 5);
        let softExp = level <= 15
            ? Math.pow(1.115, effLvl)
            : (Math.pow(1.115, 10) * Math.pow(1.078, level - 15));
        let earlyEase = level <= 5 ? 0.78 : (level <= 10 ? 0.95 : 1.0);
        let elemHpMult = element === 'red' ? 1.03 : (element === 'blue' ? 1.00 : 0.95);
        this.stats.maxHp = Math.floor(4820 * (1.06 + (level / 5) * 1.12 + softExp * 1.16) * earlyEase * elemHpMult * Game.difficultyMult);
        this.stats.hp = this.stats.maxHp;

        const bossFloor = Math.max(5, level || Game.floor || 5);
        let dmgCurve = (1 + bossFloor * 0.075) * Math.pow(1.033, bossFloor - 1);
        let earlyDmgEase = level <= 5 ? 0.88 : 1.0;
        let elemDmgMult = element === 'red' ? 1.02 : (element === 'blue' ? 0.98 : 0.98);
        this.stats.minDmg = Math.floor(17 * dmgCurve * earlyDmgEase * elemDmgMult * Game.difficultyMult);
        this.stats.maxDmg = Math.floor(29 * dmgCurve * earlyDmgEase * elemDmgMult * Game.difficultyMult);
        this.tierProjSpdMult = level <= 5 ? 0.92 : (1.0 + Math.min(0.18, this.bossTier * 0.06));

        let spdScale = level <= 5 ? 0.93 : Math.min(1.22, 1.0 + Math.max(0, level - 5) * 0.008);
        this.baseSpeed = (element === 'blue' ? 170 : (element === 'red' ? 138 : 138)) * spdScale;
        this.speed = this.baseSpeed;
        this.xpValue = Math.floor(950 * (level / 5) * (1 + Math.max(0, level - 10) * 0.03));

        let baseColorHex = element === 'blue' ? 0x1d4ed8 : (element === 'green' ? 0x15803d : 0x991b1b);
        this.baseColorHex = baseColorHex;
        const isTrueColBoss = !!(this.mat && this.mat.map && this.mat.map._isCustomAtlas);
        if (this.mat) this.mat.color.setHex(isTrueColBoss ? 0xffffff : baseColorHex);

        this.aggroRangeSq = this.aggroRange * this.aggroRange;
        this.attackRangeSq = this.attackRange * this.attackRange;
        this.bossPhase = 1;
        this.isEnraged = false;
        this.isClimax = false;
        this.nodesUnlocked = false;
        this.isDying = false;
        this.deathTimer = 0;
        this.fightTimer = 0;
        this.staggerTimer = 0;
        this.bossState = 'normal';
        this.stateTimer = 0;
        this.chargeAngle = 0;
        this.chargePoolTick = 0;
        this.blitzRemaining = 0;
        this.blitzMidShot = false;
        this.nodeHealUiTick = 0;
        this._telegraphLaser = null;

        // Stato meccaniche uniche a 2 Fasi (Fase I -> Fase II: Furia al 50% HP)
        this.redSpecialCycle = 0;
        this.redVentTimer = 0;
        this.redVentDmgAccum = 0;
        this.redAttackToggle = 0;
        this.blueAttackToggle = 0;
        this.greenSpecialCycle = 0;
        this.hiveLeapAngle = 0;
        this._triBlitzLines = [
            { x1: 0, y1: 0, x2: 0, y2: 0, line: null },
            { x1: 0, y1: 0, x2: 0, y2: 0, line: null },
            { x1: 0, y1: 0, x2: 0, y2: 0, line: null }
        ];
        this._triBlitzIdx = 0;
        this._triBlitzDetonateTimer = 0;
        this._triBlitzStartX = 0;
        this._triBlitzStartY = 0;

        this.bossNodes = [];
        this.bossTethers = [];
        this.tetherMat = null;
        this.activeNodeCount = 0;
        this.phase1NodesDone = false;
        this.leapHitPlayer = false;
        Game._bossMinionKillsSinceEssence = 0;

        this.spawnMinionTimer = element === 'green' ? 4.2 : 6.0;
        this.hazardTimer = element === 'green' ? 5.6 : 999.0;
        this.specialTimer = element === 'red' ? 4.8 : (element === 'blue' ? 5.0 : 999.0);
        this.nodeTimer = (element === 'blue' || element === 'green') ? 10.5 : 999.0;
        this.bossLeapCooldown = element === 'green' ? 6.4 : 999.0;
        this._hiveLeapLandX = x;
        this._hiveLeapLandY = y;
        this._volleyMaxWindup = 0.55;
    }

    getBossTitle() {
        if (this.bossElement === 'blue') return getText('enemies.bossTitles.blue', null, 'ARCONTE CINETICO');
        if (this.bossElement === 'green') return getText('enemies.bossTitles.green', null, "SOVRANA DELL'ALVEARE");
        return getText('enemies.bossTitles.red', null, 'COLOSSO DELLA FORGIA');
    }

    getBossNodeKind() {
        // Solo Blu (2 Cristalli Conduttori) e Verde (2 Bozzoli Simbiotici) usano nodi; Rosso è un puro titano matador!
        return this.bossElement === 'blue' ? 'pylon' : (this.bossElement === 'green' ? 'cocoon' : null);
    }

    dropBossEssence(ox, oy, count = 1, primaryBias = 0.65) {
        if (!Game.getEssence) return;
        const allElems = ['red', 'blue', 'green'];
        const baseA = Math.random() * Math.PI * 2;
        for (let k = 0; k < count; k++) {
            const ang = baseA + (k * Math.PI * 2 / Math.max(1, count)) + (Math.random() - 0.5) * 0.4;
            let ex = ox + Math.cos(ang) * 58;
            let ey = oy + Math.sin(ang) * 58;
            if (Game.map && Game.map.isSolid(ex, ey)) {
                ex = ox; ey = oy;
            }
            const elem = (k === 0 && Math.random() < primaryBias)
                ? this.bossElement
                : allElems[Math.floor(Math.random() * 3)];
            const ess = Game.getEssence();
            if (ess) ess.spawn(ex, ey, elem);
            const sp = Game.getParticle();
            if (sp) {
                const sMat = elem === 'blue' ? SharedMat.spriteBlue : (elem === 'green' ? SharedMat.spriteGreen : SharedMat.spriteRed);
                sp.spawn(ex, 18, ey, sMat, 'nova');
                sp.baseSize = 54;
            }
        }
    }

    clearClimaxTelegraphs() {
        this._triBlitzDetonateTimer = 0;
        if (this._triBlitzLines) {
            for (let i = 0; i < this._triBlitzLines.length; i++) {
                let l = this._triBlitzLines[i].line;
                if (l) {
                    l.active = false;
                    if (l.mesh) l.mesh.visible = false;
                    this._triBlitzLines[i].line = null;
                }
            }
        }
    }

    _recordTriBlitzSegment(idx, x1, y1, x2, y2) {
        if (!this._triBlitzLines || idx < 0 || idx >= this._triBlitzLines.length) return;
        let slot = this._triBlitzLines[idx];
        slot.x1 = x1; slot.y1 = y1;
        slot.x2 = x2; slot.y2 = y2;
        if (slot.line) {
            slot.line.active = false;
            if (slot.line.mesh) slot.line.mesh.visible = false;
            slot.line = null;
        }
        let dx = x2 - x1, dy = y2 - y1;
        let len = Math.hypot(dx, dy);
        if (len > 4) {
            let dl = Game.getDashLine();
            if (dl) {
                dl.spawn(x1 + dx * 0.5, y1 + dy * 0.5, len, Math.atan2(dy, dx), 0x00eeff, 8.0, 1.35);
                slot.line = dl;
            }
        }
    }

    _pointToSegDistSq(px, py, x1, y1, x2, y2) {
        let dx = x2 - x1, dy = y2 - y1;
        let l2 = dx * dx + dy * dy;
        if (l2 <= 0.0001) return (px - x1) * (px - x1) + (py - y1) * (py - y1);
        let t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / l2));
        let projX = x1 + t * dx, projY = y1 + t * dy;
        return (px - projX) * (px - projX) + (py - projY) * (py - projY);
    }

    _detonateTriBlitzLines() {
        let hitPlayer = false;
        let hitRadSq = Game.player ? Math.pow(26 + Game.player.radius, 2) : 0;
        for (let i = 0; i < this._triBlitzLines.length; i++) {
            let seg = this._triBlitzLines[i];
            if (seg.line) {
                seg.line.active = false;
                if (seg.line.mesh) seg.line.mesh.visible = false;
                seg.line = null;
            }
            let dx = seg.x2 - seg.x1, dy = seg.y2 - seg.y1;
            let len = Math.hypot(dx, dy);
            if (len > 4) {
                let flashLine = Game.getDashLine();
                if (flashLine) {
                    flashLine.spawn(seg.x1 + dx * 0.5, seg.y1 + dy * 0.5, len, Math.atan2(dy, dx), 0xffffff, 14.0, 0.22);
                }
                if (!AppSettings.isLow) {
                    let steps = AppSettings.useMobileLimits ? 3 : 6;
                    for (let s = 1; s <= steps; s++) {
                        let f = s / (steps + 1);
                        let sx = seg.x1 + dx * f, sy = seg.y1 + dy * f;
                        Game.getParticle().spawn(sx, 18, sy, SharedMat.spriteBlue, 'electric');
                    }
                }
                if (!hitPlayer && Game.player && !Game.player.dead && !Game.player.isDashing) {
                    if (this._pointToSegDistSq(Game.player.x, Game.player.y, seg.x1, seg.y1, seg.x2, seg.y2) <= hitRadSq) {
                        hitPlayer = true;
                    }
                }
            }
        }
        AudioEngine.playShoot('chain_lightning');
        Game.addTrauma(1.0);
        if (hitPlayer && Game.player && !Game.player.dead) {
            if (Game.player.activeShieldTimer > 0) {
                Game.player.shieldAbsorbed++;
                if (Game.player.onShieldParry) Game.player.onShieldParry();
                Game.player.shieldFlashTimer = 0.15;
                AudioEngine.playShieldAbsorb('projectile', Game.player.shieldAbsorbed);
            } else {
                Game.player.takeDamage(this.stats.maxDmg * 1.02, this);
            }
        }
    }

    _damagePlayerInZoneOrShield(dmg) {
        if (!Game.player || Game.player.dead || Game.player.isDashing) return;
        if (Game.player.activeShieldTimer > 0) {
            Game.player.shieldAbsorbed++;
            if (Game.player.onShieldParry) Game.player.onShieldParry();
            Game.player.shieldFlashTimer = 0.15;
            AudioEngine.playShieldAbsorb('projectile', Game.player.shieldAbsorbed);
        } else {
            Game.player.takeDamage(dmg, this);
        }
    }

    clearTelegraphLaser() {
        if (this._telegraphLaser) {
            this._telegraphLaser.active = false;
            this._telegraphLaser.mesh.visible = false;
            this._telegraphLaser = null;
        }
    }

    spawnForwardTelegraph(dist, angle, colorHex, thickness, duration) {
        this.clearTelegraphLaser();
        let line = Game.getDashLine();
        if (line) {
            let cx = this.x + Math.cos(angle) * (dist * 0.5);
            let cy = this.y + Math.sin(angle) * (dist * 0.5);
            line.spawn(cx, cy, dist, angle, colorHex, thickness, duration);
            this._telegraphLaser = line;
        }
    }

    ensureTethers() {
        if (this.tetherMat) return;
        let tColor = this.bossElement === 'blue' ? 0x00ddff : (this.bossElement === 'red' ? 0xff5500 : 0x33ff44);
        this.tetherMat = new THREE.MeshBasicMaterial({
            color: tColor,
            transparent: true,
            opacity: 0.72,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        });
        for (let i = 0; i < 3; i++) {
            let beam = new THREE.Mesh(SharedGeo.box, this.tetherMat);
            beam.matrixAutoUpdate = false;
            beam.visible = false;
            beam.renderOrder = 10;
            if (Game.scene) Game.scene.add(beam);
            this.bossTethers.push(beam);
        }
    }

    updateTethers(dt) {
        for (let i = this.bossNodes.length - 1; i >= 0; i--) {
            let n = this.bossNodes[i];
            if (!n || !n.active || n.dead || !n.isBossNode) {
                this.bossNodes.splice(i, 1);
            }
        }
        this.activeNodeCount = this.bossNodes.length;
        if (this.activeNodeCount > 0) this.ensureTethers();
        if (this.tetherMat) {
            this.tetherMat.opacity = 0.52 + Math.sin(Game.playTime * 9.0) * 0.22;
        }
        for (let i = 0; i < this.bossTethers.length; i++) {
            let beam = this.bossTethers[i];
            if (i < this.bossNodes.length) {
                let n = this.bossNodes[i];
                let dx = n.x - this.x;
                let dz = n.y - this.y;
                let dist = Math.hypot(dx, dz) || 1;
                let ang = Math.atan2(dz, dx);
                let pulseW = 2.6 + Math.sin(Game.playTime * 12.0 + i) * 0.8;
                beam.position.set(this.x + dx * 0.5, 24, this.y + dz * 0.5);
                beam.scale.set(dist, pulseW, pulseW);
                beam.rotation.set(0, -ang, 0);
                beam.updateMatrix();
                beam.visible = true;
            } else {
                beam.visible = false;
            }
        }
    }

    disposeTethers() {
        for (let i = 0; i < this.bossTethers.length; i++) {
            let b = this.bossTethers[i];
            b.visible = false;
            if (Game.scene) Game.scene.remove(b);
        }
        this.bossTethers.length = 0;
        if (this.tetherMat) {
            this.tetherMat.dispose();
            this.tetherMat = null;
        }
    }

    triggerStagger(duration = 2.0, label = getText('combat.bossVulnerableDefault', null, "VULNERABILE!")) {
        if (this.dead || this.isDying) return;
        this.clearTelegraphLaser();
        this.clearClimaxTelegraphs();
        this.bossState = 'normal';
        this.state = 'walk';
        this.telegraphTimer = 0;
        if (this.attackCooldown > 5) this.attackCooldown = 1.0;
        this.redVentTimer = 0;
        this.redVentDmgAccum = 0;
        this.mesh.position.y = 0;
        this.mesh.rotation.x = 0;
        this.staggerTimer = Math.max(this.staggerTimer || 0, duration);

        Game.addTrauma(0.45);
        AudioEngine.playHit('crit');
        let sNova = Game.getParticle();
        sNova.spawn(this.x, 26, this.y, SharedMat.spriteYellow, 'nova');
        sNova.baseSize = 140;
        let spCount = AppSettings.isLow ? 4 : 12;
        for (let i = 0; i < spCount; i++) {
            Game.getParticle().spawn(this.x, 28, this.y, SharedMat.spriteYellow, 'spark');
        }
        Game.getFloatingText().spawn(this.x, this.y + 38, label, '#fde047', 34, true);
    }

    applyDirectMechanicDamage(dmg, label = null, colorHexStr = '#fde047') {
        if (this.dead || this.isDying) return;
        let actualDmg = Math.max(1, Math.floor(dmg));
        this.stats.hp = Math.max(0, this.stats.hp - actualDmg);
        this.flashTimer = 0.14;
        if (Game.matchStats) Game.matchStats.dmgDealt += actualDmg;
        if (label) Game.getFloatingText().spawn(this.x, this.y + 62, label, colorHexStr, 30, true);
        Game.getFloatingText().spawn(this.x, this.y + 22, `-${actualDmg}`, '#fde047', 34, true);
        if (this.stats.hp <= 0 && !this.isDying) {
            this.startDeathSequence();
        }
    }

    spawnBossNodes(kind, maxTotal = 2) {
        if (!kind) return;
        for (let i = this.bossNodes.length - 1; i >= 0; i--) {
            let n = this.bossNodes[i];
            if (!n || !n.active || n.dead || !n.isBossNode) this.bossNodes.splice(i, 1);
        }
        let needed = maxTotal - this.bossNodes.length;
        if (needed <= 0) return;

        let mapMin = TILE_SIZE * 2.4;
        let mapMaxX = Game.map ? (Game.map.width - 2.4) * TILE_SIZE : this.x + 350;
        let mapMaxY = Game.map ? (Game.map.height - 2.4) * TILE_SIZE : this.y + 350;
        let isPylon = (kind === 'pylon');
        let isProphet = (kind === 'prophet');
        let pMat = isPylon ? SharedMat.spriteBlue : (isProphet ? SharedMat.spriteRed : SharedMat.spriteGreen);
        let nodeHex = isPylon ? 0x00ddff : (isProphet ? 0xff5500 : 0x22ff44);
        let spawnType = isProphet ? 'dark_prophet' : 'crystal';
        let spawnedCount = 0;

        for (let k = 0; k < needed; k++) {
            let placedX = null, placedY = null;
            let baseA = Math.random() * Math.PI * 2 + (k * Math.PI * 2 / needed);
            for (let att = 0; att < 22; att++) {
                let ang = baseA + att * 0.38;
                let dist = MathUtils.randomRange(175, 290);
                let cx = Math.max(mapMin, Math.min(mapMaxX, this.x + Math.cos(ang) * dist));
                let cy = Math.max(mapMin, Math.min(mapMaxY, this.y + Math.sin(ang) * dist));
                if (Game.map && (Game.map.isSolid(cx, cy) || Game.map.isSolid(cx + 22, cy) || Game.map.isSolid(cx - 22, cy) || Game.map.isSolid(cx, cy + 22) || Game.map.isSolid(cx, cy - 22))) continue;
                if (att < 14 && Game.player && MathUtils.distanceSq({ x: cx, y: cy }, Game.player) < 105 * 105) continue;
                let tooClose = false;
                for (let j = 0; j < this.bossNodes.length; j++) {
                    if (MathUtils.distanceSq({ x: cx, y: cy }, this.bossNodes[j]) < 85 * 85) { tooClose = true; break; }
                }
                if (tooClose) continue;
                placedX = cx; placedY = cy;
                break;
            }
            if (placedX === null && Game.map && typeof Game.map.getRandomFloorTile === 'function') {
                let tile = Game.map.getRandomFloorTile();
                if (tile) {
                    placedX = tile.x * TILE_SIZE + TILE_SIZE / 2;
                    placedY = tile.y * TILE_SIZE + TILE_SIZE / 2;
                }
            }
            if (placedX === null) {
                let fallbackA = baseA;
                placedX = Math.max(mapMin, Math.min(mapMaxX, this.x + Math.cos(fallbackA) * 140));
                placedY = Math.max(mapMin, Math.min(mapMaxY, this.y + Math.sin(fallbackA) * 140));
            }

            let node = Game.getEnemy();
            if (!node) continue;
            node.spawn(placedX, placedY, spawnType, this.level, true);
            node.isBossNode = true;
            node.bossNodeKind = kind;
            node.bossRef = this;
            node.nodeActionTimer = undefined;
            if (isProphet) {
                node.buffTargets = [];
                node.isProphetBuffed = false;
                node.maxLinks = 0;
            }
            let nodeHp = Math.max(65, Math.floor(this.stats.maxHp * 0.042));
            node.stats.maxHp = nodeHp;
            node.stats.hp = nodeHp;
            node.radius = isProphet ? 18 : 22;
            if (node.mat && node.mat.emissive) {
                node.mat.emissive.setHex(nodeHex);
                node.mat.emissiveIntensity = isProphet ? 0.85 : 1.65;
            }
            node.mesh.scale.setScalar(isProphet ? 1.24 : 1.35);
            Game.enemies.push(node);
            Game.enemyGrid.insert(node);
            Game.floorMaxKills++;
            this.bossNodes.push(node);
            spawnedCount++;

            let sNova = Game.getParticle();
            sNova.spawn(placedX, 18, placedY, pMat, 'nova');
            sNova.baseSize = 95;
        }
        this.activeNodeCount = this.bossNodes.length;
        if (spawnedCount > 0) {
            let bannerTxt = isPylon ? "2 CRISTALLI DI GELO!" : "2 BOZZOLI SIMBIOTICI!";
            let bannerCol = isPylon ? '#38bdf8' : '#4ade80';
            Game.getFloatingText().spawn(this.x, this.y + 44, bannerTxt, bannerCol, 34, true);
            AudioEngine.playShoot('chain_lightning');
        }
    }

    updateElementModelVisuals(dt, coreExposed = false, isStagger = false) {
        let p = this.modelParts;
        if (!p) return;
        let t = Game.playTime;

        if (p.core) {
            let coreSpin = (isStagger || coreExposed) ? 10.5 : (this.isEnraged ? 5.2 : 2.6);
            p.core.rotation.x += dt * coreSpin;
            p.core.rotation.y += dt * (coreSpin * 1.3);
            let coreScale = (this.baseModelSize || 35) * (this.bossElement === 'red' ? 0.54 : 0.45) * ((coreExposed || isStagger) ? (1.18 + Math.sin(t * 24) * 0.14) : 1.0);
            p.core.scale.setScalar(coreScale);
        }
        if (p.coreGlow) {
            let gBase = (this.baseModelSize || 35) * ((coreExposed || isStagger) ? 5.4 : (this.isEnraged ? 4.4 : 3.7));
            let gPulse = gBase * (1.0 + Math.sin(t * (isStagger ? 20 : 8)) * 0.12);
            p.coreGlow.scale.set(gPulse, gPulse, 1);
        }
        if (p.crown) {
            let cRate = isStagger ? 0.35 : (this.isEnraged ? 5.5 : 2.2);
            p.crown.rotation.z += dt * cRate;
            if (p.crownInner) p.crownInner.rotation.z -= dt * (cRate * 1.6);
        }

        if (this.bossElement === 'red') {
            let targetOpen = (coreExposed || isStagger) ? 1.08 : (this.isEnraged ? 0.25 : 0.0);
            if (p.cageL) p.cageL.rotation.y += (-targetOpen - p.cageL.rotation.y) * Math.min(1.0, dt * 10);
            if (p.cageR) p.cageR.rotation.y += (targetOpen - p.cageR.rotation.y) * Math.min(1.0, dt * 10);
            if (p.legL && p.legR) {
                let gait = (this.bossState === 'normal' && !isStagger && this.speed > 0 && this.state !== 'leaping') ? Math.sin(t * 7.5) * 0.38 : 0;
                p.legL.rotation.x = gait;
                p.legR.rotation.x = -gait;
            }
        } else if (this.bossElement === 'blue') {
            if (p.bodyPivot) {
                let targetY = isStagger ? -10 : (6 + Math.sin(t * 4.5) * 4.5);
                p.bodyPivot.position.y += (targetY - p.bodyPivot.position.y) * Math.min(1.0, dt * 9);
            }
            let targetWingY = (this.bossState === 'blitz_windup' || this.bossState === 'blitz_dash' || this.bossState === 'tri_blitz_windup' || this.bossState === 'tri_blitz_dash') ? 0.85 : (isStagger ? -0.45 : (0.18 + Math.sin(t * 6.0) * 0.10));
            if (p.wingL) p.wingL.rotation.y += (targetWingY - p.wingL.rotation.y) * Math.min(1.0, dt * 12);
            if (p.wingR) p.wingR.rotation.y += (-targetWingY - p.wingR.rotation.y) * Math.min(1.0, dt * 12);
        } else if (this.bossElement === 'green') {
            if (p.sac) {
                let sacPulse = 1.0 + Math.sin(t * (this.activeNodeCount > 0 ? 7.5 : 4.2)) * 0.08 + (this.activeNodeCount * 0.06);
                p.sac.scale.setScalar(sacPulse);
            }
            let gait = (this.bossState === 'normal' && !isStagger && this.speed > 0 && this.state !== 'leaping') ? Math.sin(t * 9.0) * 0.28 : 0;
            if (p.legFL) p.legFL.rotation.x = 0.22 + gait;
            if (p.legFR) p.legFR.rotation.x = 0.22 - gait;
            if (p.legBL) p.legBL.rotation.x = -0.25 - gait;
            if (p.legBR) p.legBR.rotation.x = -0.25 + gait;
            if (p.pods) {
                let podScale = (this.baseModelSize || 35) * 0.19 * (1.0 + Math.sin(t * 8.0) * 0.14);
                for (let i = 0; i < p.pods.length; i++) p.pods[i].scale.setScalar(podScale);
            }
        }

        if (this.flashTimer <= 0 && this.frozenTimer <= 0) {
            if (isStagger) {
                let pulseInt = 0.36 + Math.sin(t * 18) * 0.16;
                if (this.mat && this.mat.emissive) {
                    this.mat.emissive.setHex(0x7c2d12);
                    this.mat.emissiveIntensity = pulseInt;
                }
                if (p.coreMat) p.coreMat.emissiveIntensity = 2.6 + Math.sin(t * 22) * 0.7;
            } else if (this.isClimax || this.isEnraged) {
                let enrageHex = this.bossElement === 'blue' ? 0x0284c7 : (this.bossElement === 'green' ? 0x15803d : 0x7f1d1d);
                if (this.mat && this.mat.emissive) {
                    this.mat.emissive.setHex(enrageHex);
                    this.mat.emissiveIntensity = this.isClimax ? 0.54 : 0.38;
                }
                if (p.coreMat) p.coreMat.emissiveIntensity = this.isClimax ? 2.65 : 2.1;
            } else {
                if (this.mat && this.mat.emissive) {
                    this.mat.emissive.setHex(0x000000);
                    this.mat.emissiveIntensity = 0.0;
                }
                if (p.coreMat) p.coreMat.emissiveIntensity = 1.5;
            }
        }
    }

    update(dt) {
        if (this.dead) return;
        if (this.isDying) {
            this.updateDeathAnimation(dt);
            return;
        }

        this.updateTethers(dt);
        if (this.fightTimer === undefined) this.fightTimer = 0;
        this.fightTimer += dt;

        // Se congelato da essenza Blu, annulla eventuali laser/windup pendenti
        if (this.frozenTimer > 0) {
            if (this.bossState !== 'normal' || this._triBlitzDetonateTimer > 0) {
                this.clearTelegraphLaser();
                this.clearClimaxTelegraphs();
                this.bossState = 'normal';
                if (this.attackCooldown > 5) this.attackCooldown = 1.0;
                this.mesh.position.y = 0;
                this.mesh.rotation.x = 0;
            }
            super.update(dt);
            return;
        }

        // Fase II — FURIA ELEMENTALE (esattamente al 50% HP: 2 fasi nette, zero fasi superflue!)
        if (this.bossPhase < 2 && this.stats.hp <= this.stats.maxHp * 0.50) {
            this.bossPhase = 2;
            this.isEnraged = true;
            Game.arenaEvolution = true;
            this.baseSpeed *= 1.14;
            this.speed = this.baseSpeed;

            const isBossTrueCol = !!(this.mat && this.mat.map && this.mat.map._isCustomAtlas);
            if (this.bossElement === 'red') {
                if (!isBossTrueCol) this.mat.color.setHex(0xdc2626);
                if (this.modelParts && this.modelParts.trimMat) this.modelParts.trimMat.emissiveIntensity = 2.3;
            } else if (this.bossElement === 'blue') {
                if (!isBossTrueCol) this.mat.color.setHex(0x2563eb);
                if (this.modelParts && this.modelParts.trimMat) this.modelParts.trimMat.emissiveIntensity = 2.3;
            } else {
                if (!isBossTrueCol) this.mat.color.setHex(0x16a34a);
                if (this.modelParts && this.modelParts.trimMat) this.modelParts.trimMat.emissiveIntensity = 2.3;
            }

            let eColStr = this.bossElement === 'blue' ? '#38bdf8' : (this.bossElement === 'green' ? '#4ade80' : '#fb923c');
            let eColHex = this.bossElement === 'blue' ? 0x00ddff : (this.bossElement === 'green' ? 0x33ff44 : 0xff4400);
            let phase2Title = this.bossElement === 'blue'
                ? getText('combat.bossPhase2Blue', null, "FASE II: FURIA CINETICA!")
                : (this.bossElement === 'green'
                    ? getText('combat.bossPhase2Green', null, "FASE II: FURIA DELL'ALVEARE!")
                    : getText('combat.bossPhase2Red', null, "FASE II: FURIA DELLA FORGIA!"));
            Game.hitStop = 0.10;
            Game.getFloatingText().spawn(this.x, this.y, phase2Title, eColStr, 48, true);
            Game.addTrauma(1.1);
            AudioEngine.playShoot('explosive_arrow');
            Game.spawnLightFlash(this.x, this.y, eColHex, 10.0, 580, 0.35);
            Game.getHazard().spawn(this.x, this.y, 270, 0.45, 0, eColHex, 'nova_ring');

            let waveCount = 8;
            let projType = this.bossElement === 'blue' ? 'enemy_bolt' : (this.bossElement === 'green' ? 'homing_arrow' : 'enemy_fireball');
            let projSpd = (this.bossElement === 'blue' ? 265 : (this.bossElement === 'green' ? 178 : 192)) * (this.tierProjSpdMult || 1.0);
            for (let i = 0; i < waveCount; i++) {
                let a = (Math.PI * 2 / waveCount) * i;
                Game.getProjectile().spawn(this.x, this.y, a, projSpd, this.stats.maxDmg * 0.76, 'enemy', projType, false, false, this);
            }

            // Blu richiama 2 Cristalli di Gelo, Verde depone 2 Bozzoli Simbiotici, Rosso scatena subito la sua mossa infuocata!
            this.nodesUnlocked = (this.bossElement === 'blue' || this.bossElement === 'green');
            if (this.nodesUnlocked && this.activeNodeCount === 0) {
                this.spawnBossNodes(this.getBossNodeKind(), 2);
                this.nodeTimer = this.level <= 5 ? 25.0 : 22.0;
            }
            this.spawnMinions(2);
            this.spawnMinionTimer = this.bossElement === 'green' ? 8.8 : 11.0;

            if (this.bossElement === 'red') {
                this.redSpecialCycle = 1; // La prima mossa di Fase II del Rosso è subito il Doppio Anello Magmatico!
                this.specialTimer = 2.0;
            } else if (this.bossElement === 'blue') {
                this.specialTimer = 2.2;
            } else {
                this.greenSpecialCycle = 1; // La prima mossa di Fase II della Verde è subito il Richiamo dell'Alveare!
                this.bossLeapCooldown = 2.4;
            }
        }

        // Boss Verde rigenera leggermente finché ha Bozzoli Simbiotici attivi (zero scudo riduci-danno!)
        if (this.bossElement === 'green' && this.activeNodeCount > 0 && this.stats.hp < this.stats.maxHp && this.staggerTimer <= 0) {
            let healPerSec = this.stats.maxHp * 0.0018 * this.activeNodeCount;
            this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + healPerSec * dt);
            this.nodeHealUiTick += dt;
            if (this.nodeHealUiTick >= 2.2) {
                this.nodeHealUiTick = 0;
                Game.getFloatingText().spawn(this.x, this.y + 30, getText('combat.bossSymbiosisHeal', { heal: Math.max(1, Math.floor(healPerSec * 2.2)) }, `+${Math.max(1, Math.floor(healPerSec * 2.2))} SIMBIOSI`), '#4ade80', 18);
            }
        }

        // Countdown Sfogo Fornace (Boss Rosso dopo la Martellata): nucleo aperto e colpibile per sovraccaricarlo
        if (this.redVentTimer > 0) {
            this.redVentTimer = Math.max(0, this.redVentTimer - dt);
            if (Game.frameCount % 5 === 0 && !AppSettings.isLow) {
                Game.getParticle().spawn(this.x + MathUtils.randomRange(-14, 14), 34, this.y + MathUtils.randomRange(-14, 14), SharedMat.spriteYellow, 'flame');
            }
            if (this.redVentTimer <= 0) {
                this.redVentDmgAccum = 0;
            }
        }

        // Finestra di Stagger / Vulnerabilità: il boss resta stordito e subisce danni molto maggiorati
        if (this.staggerTimer > 0) {
            this.staggerTimer = Math.max(0, this.staggerTimer - dt);
            this.speed = 0;
            this.updateFlash(dt);
            this.mesh.rotation.x = 0.24;
            if (this.modelParts && this.modelParts.armL) {
                this.modelParts.armL.rotation.x = 0.45;
                this.modelParts.armR.rotation.x = 0.45;
            }
            this.updateElementModelVisuals(dt, true, true);
            if (Game.frameCount % 6 === 0 && !AppSettings.isLow) {
                Game.getParticle().spawn(this.x + MathUtils.randomRange(-20, 20), 32, this.y + MathUtils.randomRange(-20, 20), SharedMat.spriteYellow, 'spark');
            }
            if (this.staggerTimer <= 0) {
                this.mesh.rotation.x = 0;
                this.speed = this.baseSpeed;
            }
            this.syncFakeShadow(this.mesh.position.y || 0);
            this.mesh.updateMatrix();
            return;
        }

        // Countdown detonazione linee del Triplo Blitz Elettrico (Boss Blu Fase II)
        if (this._triBlitzDetonateTimer > 0) {
            this._triBlitzDetonateTimer -= dt;
            if (!AppSettings.isLow && Game.frameCount % 3 === 0) {
                for (let k = 0; k < this._triBlitzLines.length; k++) {
                    let seg = this._triBlitzLines[k];
                    let f = Math.random();
                    Game.getParticle().spawn(seg.x1 + (seg.x2 - seg.x1) * f, 16, seg.y1 + (seg.y2 - seg.y1) * f, SharedMat.spriteBlue, 'electric');
                }
            }
            if (this._triBlitzDetonateTimer <= 0) {
                this._triBlitzDetonateTimer = 0;
                this._detonateTriBlitzLines();
                this.specialTimer = 7.2;
                // Boss Blu (Fase II): al termine del Triplo Blitz condensa 1 Essenza e va sempre in Sovraccarico vulnerabile!
                this.dropBossEssence(this.x, this.y, 1, 0.70);
                if (!this.dead && !this.isDying) {
                    this.triggerStagger(this.activeNodeCount === 0 ? 3.0 : 2.0, getText('combat.overload', null, "SOVRACCARICO!"));
                }
                return;
            }
        }

        // Telegraph prima dell'attacco base del Boss: blocco mira e laser/aura visibile
        if (this.bossState === 'volley_windup') {
            this.stateTimer -= dt;
            this.speed = 0;
            this.updateFlash(dt);
            this.mesh.rotation.y = -this.chargeAngle + Math.PI / 2;
            if (this.modelParts && this.modelParts.armL) {
                let chargeProg = Math.min(1.0, Math.max(0, 1.0 - (this.stateTimer / Math.max(0.1, this._volleyMaxWindup || 0.55))));
                this.modelParts.armL.rotation.x = -1.35 * chargeProg;
                this.modelParts.armR.rotation.x = -1.35 * chargeProg;
            }
            this.updateElementModelVisuals(dt, true, false);
            if (Game.frameCount % 4 === 0 && !AppSettings.isLow) {
                let pMat = this.bossElement === 'blue' ? SharedMat.spriteBlue : (this.bossElement === 'green' ? SharedMat.spriteGreen : SharedMat.spriteRed);
                Game.getParticle().spawn(this.x + MathUtils.randomRange(-16, 16), 28, this.y + MathUtils.randomRange(-16, 16), pMat, 'spark');
            }
            if (this.stateTimer <= 0) {
                this.clearTelegraphLaser();
                this.bossState = 'normal';
                if (this.modelParts && this.modelParts.armL) {
                    this.modelParts.armL.rotation.x = 0;
                    this.modelParts.armR.rotation.x = 0;
                }
                this._fireBossVolley();
            }
            this.syncFakeShadow(this.mesh.position.y || 0);
            this.mesh.updateMatrix();
            return;
        }

        // ============================================================
        // BOSS ROSSO (FASE II) — Doppio Anello Magmatico Concentrico
        // ============================================================
        if (this.bossState === 'magma_rings_inner') {
            this.stateTimer -= dt;
            this.speed = 0;
            this.updateFlash(dt);
            this.updateElementModelVisuals(dt, true, false);
            if (!AppSettings.isLow && Game.frameCount % 3 === 0) {
                let a = Math.random() * Math.PI * 2;
                let r = Math.random() * 175;
                Game.getParticle().spawn(this.x + Math.cos(a) * r, 10, this.y + Math.sin(a) * r, SharedMat.spriteRed, 'flame');
            }
            if (this.stateTimer <= 0) {
                Game.addTrauma(1.1);
                AudioEngine.playShoot('explosive_arrow');
                Game.spawnLightFlash(this.x, this.y, 0xff4400, 9.0, 420, 0.25);
                if (Game.spawnDecal) Game.spawnDecal(this.x, this.y, 'crack', 1.35);
                Game.getHazard().spawn(this.x, this.y, 185, 0.35, 0, 0xff3300, 'nova_ring');
                let pBurst = AppSettings.isLow ? 6 : 14;
                for (let k = 0; k < pBurst; k++) {
                    let a = (Math.PI * 2 / pBurst) * k;
                    let r = MathUtils.randomRange(50, 175);
                    let f = Game.getParticle();
                    f.spawn(this.x + Math.cos(a) * r, 18, this.y + Math.sin(a) * r, SharedMat.spriteYellow, 'flame', a);
                    f.baseSize = 36;
                }
                if (Game.player && !Game.player.dead && MathUtils.distanceSq(this, Game.player) <= 185 * 185) {
                    this._damagePlayerInZoneOrShield(this.stats.maxDmg * 1.05);
                }
                this.bossState = 'magma_rings_outer';
                this.stateTimer = 0.86;
                Game.getHazard().spawn(this.x, this.y, 370, 0.86, 0, 0xfb923c, 'nova_ring');
            }
            this.syncFakeShadow(0);
            this.mesh.updateMatrix();
            return;
        }

        if (this.bossState === 'magma_rings_outer') {
            this.stateTimer -= dt;
            this.speed = 0;
            this.updateFlash(dt);
            this.updateElementModelVisuals(dt, true, false);
            if (!AppSettings.isLow && Game.frameCount % 3 === 0) {
                let a = Math.random() * Math.PI * 2;
                let r = MathUtils.randomRange(190, 360);
                Game.getParticle().spawn(this.x + Math.cos(a) * r, 10, this.y + Math.sin(a) * r, SharedMat.spriteYellow, 'flame');
            }
            if (this.stateTimer <= 0) {
                Game.addTrauma(1.25);
                AudioEngine.playFireWall();
                AudioEngine.playShoot('explosive_arrow');
                Game.spawnLightFlash(this.x, this.y, 0xffaa00, 11.0, 560, 0.28);
                let pillars = 12;
                for (let k = 0; k < pillars; k++) {
                    let a = (Math.PI * 2 / pillars) * k;
                    let px = this.x + Math.cos(a) * 275;
                    let py = this.y + Math.sin(a) * 275;
                    let n = Game.getParticle();
                    n.spawn(px, 22, py, SharedMat.spriteRed, 'nova');
                    n.baseSize = 115;
                    if (!AppSettings.isLow) Game.getParticle().spawn(px, 20, py, SharedMat.spriteYellow, 'flame', a);
                }
                if (Game.player && !Game.player.dead) {
                    let dSq = MathUtils.distanceSq(this, Game.player);
                    if (dSq >= 180 * 180 && dSq <= 370 * 370) {
                        this._damagePlayerInZoneOrShield(this.stats.maxDmg * 1.05);
                    }
                }
                this.bossState = 'normal';
                this.redVentTimer = 2.9;
                this.redVentDmgAccum = 0;
                this.specialTimer = 6.2;
                this.attackCooldown = Math.max(this.attackCooldown || 0, 1.0);
            }
            this.syncFakeShadow(0);
            this.mesh.updateMatrix();
            return;
        }

        // ============================================================
        // BOSS BLU (FASE II) — Triplo Blitz Elettrico a Triangolo
        // ============================================================
        if (this.bossState === 'tri_blitz_windup') {
            this.stateTimer -= dt;
            this.speed = 0;
            this.updateFlash(dt);
            this.mesh.rotation.y = -this.chargeAngle + Math.PI / 2;
            this.updateElementModelVisuals(dt, true, false);
            if (this.stateTimer <= 0) {
                this.clearTelegraphLaser();
                this.bossState = 'tri_blitz_dash';
                this.stateTimer = 0.22;
                this.chargeHitPlayer = false;
                this._triBlitzStartX = this.x;
                this._triBlitzStartY = this.y;
                AudioEngine.playDash();
            }
            this.syncFakeShadow(this.mesh.position.y || 0);
            this.mesh.updateMatrix();
            return;
        }

        if (this.bossState === 'tri_blitz_dash') {
            this.stateTimer -= dt;
            this.updateFlash(dt);
            let dashSpd = 1080 * (this.tierProjSpdMult || 1.0);
            let step = dashSpd * dt;
            let cx = Math.cos(this.chargeAngle), cy = Math.sin(this.chargeAngle);
            let probeX = this.x + cx * (this.radius * 0.9 + step);
            let probeY = this.y + cy * (this.radius * 0.9 + step);
            if (!Game.map || !Game.map.isSolid(probeX, probeY)) {
                this.push(cx, cy, step);
            }
            this.mesh.rotation.y = -this.chargeAngle + Math.PI / 2;
            this.updateElementModelVisuals(dt, true, false);

            if (!AppSettings.isLow && Game.frameCount % 2 === 0) {
                Game.getParticle().spawn(this.x, 22, this.y, SharedMat.spriteBlue, 'electric');
            }
            if (!this.chargeHitPlayer && Game.player && !Game.player.dead && !Game.player.isDashing) {
                let hitR = this.radius + Game.player.radius + 4;
                if (MathUtils.distanceSq(this, Game.player) <= hitR * hitR) {
                    this.chargeHitPlayer = true;
                    this._damagePlayerInZoneOrShield(this.stats.maxDmg * 0.80);
                }
            }

            if (this.stateTimer <= 0) {
                this._recordTriBlitzSegment(this._triBlitzIdx, this._triBlitzStartX, this._triBlitzStartY, this.x, this.y);
                this._triBlitzIdx++;
                if (this._triBlitzIdx < 3 && Game.player && !Game.player.dead) {
                    let baseA = Math.atan2(Game.player.y - this.y, Game.player.x - this.x);
                    this.chargeAngle = baseA + (this._triBlitzIdx === 1 ? -0.46 : 0.08);
                    this.bossState = 'tri_blitz_windup';
                    this.stateTimer = 0.54;
                    this.spawnForwardTelegraph(520, this.chargeAngle, 0x00ddff, 6.0, 0.54);
                } else {
                    this.bossState = 'normal';
                    this._triBlitzDetonateTimer = 1.15;
                    this.attackCooldown = Math.max(this.attackCooldown, 1.10);
                    this.specialTimer = Math.max(this.specialTimer, 5.4);
                }
                return;
            }
            this.syncFakeShadow(this.mesh.position.y || 0);
            this.mesh.updateMatrix();
            return;
        }

        // ============================================================
        // BOSS VERDE (FASE II) — Richiamo dell'Alveare + Onda Tossica
        // ============================================================
        if (this.bossState === 'hive_vortex_pull') {
            this.stateTimer -= dt;
            this.speed = 0;
            this.updateFlash(dt);
            this.updateElementModelVisuals(dt, true, false);

            if (!AppSettings.isLow && Game.frameCount % 2 === 0) {
                let a = Math.random() * Math.PI * 2;
                let r = MathUtils.randomRange(160, 240);
                let sp = Game.getParticle();
                sp.spawn(this.x + Math.cos(a) * r, 14, this.y + Math.sin(a) * r, SharedMat.spriteGreen, 'trail', a + Math.PI);
                sp.vx = -Math.cos(a) * 320;
                sp.vz = -Math.sin(a) * 320;
                sp.life = 0.42; sp.maxLife = 0.42;
            }

            if (this.stateTimer > 0.60 && Game.player && !Game.player.dead && !Game.player.isDashing) {
                let dxP = this.x - Game.player.x, dyP = this.y - Game.player.y;
                let dSq = dxP * dxP + dyP * dyP;
                let minPullR = this.radius + Game.player.radius + 16;
                if (dSq > minPullR * minPullR && dSq <= 460 * 460) {
                    let dist = Math.sqrt(dSq) || 1;
                    Game.player.move(dxP / dist, dyP / dist, dt * 0.38);
                }
            }

            if (this.stateTimer <= 0) {
                this.bossState = 'normal';
                this.bossLeapCooldown = 6.8;
                this.attackCooldown = Math.max(this.attackCooldown || 0, 1.0);
                Game.addTrauma(1.2);
                AudioEngine.playShoot('explosive_arrow');
                Game.spawnLightFlash(this.x, this.y, 0x33ff44, 11.0, 520, 0.30);
                if (Game.spawnDecal) Game.spawnDecal(this.x, this.y, 'crack', 1.45);
                Game.getHazard().spawn(this.x, this.y, 200, 0.38, 0, 0x33ff44, 'nova_ring');

                if (Game.player && !Game.player.dead && MathUtils.distanceSq(this, Game.player) <= 200 * 200) {
                    this._damagePlayerInZoneOrShield(this.stats.maxDmg * 1.02);
                }
                let sporeCount = 5;
                let sporeSpd = 180 * (this.tierProjSpdMult || 1.0);
                for (let k = 0; k < sporeCount; k++) {
                    let a = (Math.PI * 2 / sporeCount) * k;
                    Game.getProjectile().spawn(this.x, this.y, a, sporeSpd, this.stats.maxDmg * 0.70, 'enemy', 'homing_arrow', false, false, this);
                }
                Game.getHazard().spawn(this.x, this.y, 82, 4.2, this.stats.maxDmg * 0.32, 0x33ff00, 'enemy_fire', 0, this);
                if (!this.dead && !this.isDying) {
                    this.triggerStagger(3.0, getText('combat.bossExhausted', null, "ESAURITA!"));
                }
                return;
            }
            this.syncFakeShadow(0);
            this.mesh.updateMatrix();
            return;
        }

        // ============================================================
        // BOSS ROSSO — Mossa 1: Carica del Colosso (schianto / parata / surriscaldamento garantito)
        // ============================================================
        if (this.bossState === 'magma_windup') {
            this.stateTimer -= dt;
            this.speed = 0;
            this.updateFlash(dt);
            this.mesh.rotation.y = -this.chargeAngle + Math.PI / 2;
            if (this.modelParts && this.modelParts.armL) {
                this.modelParts.armL.rotation.x = -0.85;
                this.modelParts.armR.rotation.x = -0.85;
            }
            this.updateElementModelVisuals(dt, true, false);
            if (Game.frameCount % 3 === 0 && !AppSettings.isLow) {
                Game.getParticle().spawn(this.x, 28, this.y, SharedMat.spriteRed, 'flame');
            }
            if (this.stateTimer <= 0) {
                this.clearTelegraphLaser();
                this.bossState = 'magma_charge';
                this.stateTimer = 0.92;
                this.chargePoolTick = 0;
                this.chargeHitPlayer = false;
                AudioEngine.playDash();
            }
            this.syncFakeShadow(0);
            this.mesh.updateMatrix();
            return;
        }

        if (this.bossState === 'magma_charge') {
            this.stateTimer -= dt;
            this.updateFlash(dt);
            let chargeSpd = this.isEnraged ? 730 : 620;
            let step = chargeSpd * dt;
            let cx = Math.cos(this.chargeAngle);
            let cy = Math.sin(this.chargeAngle);
            let probeX = this.x + cx * (this.radius * 0.9 + step);
            let probeY = this.y + cy * (this.radius * 0.9 + step);

            this.mesh.rotation.y = -this.chargeAngle + Math.PI / 2;
            this.updateElementModelVisuals(dt, true, false);

            if (Game.map && Game.map.isSolid(probeX, probeY)) {
                // Impatto contro muro: grosso auto-danno, espelle 2 Essenze dalla corazza e Stun Vulnerabile!
                this.specialTimer = this.isEnraged ? 5.8 : 7.0;
                this.attackCooldown = Math.max(this.attackCooldown || 0, 1.0);
                Game.getHazard().spawn(this.x, this.y, 175, 0.38, 0, 0xffaa00, 'nova_ring');
                if (Game.spawnDecal) Game.spawnDecal(this.x, this.y, 'crack', 1.45);
                Game.addTrauma(1.15);
                this.dropBossEssence(this.x, this.y, 2, 0.70);
                this.applyDirectMechanicDamage(this.stats.maxHp * 0.050, getText('combat.bossCrash', null, "SCHIANTO!"), '#fbbf24');
                if (!this.dead && !this.isDying) {
                    this.triggerStagger(3.4, getText('combat.bossCrashStun', null, "STORDITO! VULNERABILE!"));
                }
                return;
            }

            this.push(cx, cy, step);

            this.chargePoolTick += dt;
            if (this.chargePoolTick >= 0.20) {
                this.chargePoolTick = 0;
                if (!Game.map || !Game.map.isSolid(this.x, this.y)) {
                    Game.getHazard().spawn(this.x, this.y, 38, 2.4, this.stats.maxDmg * 0.34, 0xff3300, 'enemy_fire', 0, this);
                }
            }

            if (Game.player && !Game.player.dead && !Game.player.isDashing && !this.chargeHitPlayer) {
                let hitRad = this.radius + Game.player.radius + 8;
                if (MathUtils.distanceSq(this, Game.player) <= hitRad * hitRad) {
                    this.chargeHitPlayer = true;
                    if (Game.player.activeShieldTimer > 0) {
                        Game.player.shieldAbsorbed++;
                        if (Game.player.onShieldParry) Game.player.onShieldParry();
                        Game.player.shieldFlashTimer = 0.15;
                        AudioEngine.playShieldAbsorb('projectile', Game.player.shieldAbsorbed);
                        this.specialTimer = this.isEnraged ? 5.2 : 6.4;
                        Game.getHazard().spawn(this.x, this.y, 150, 0.35, 0, 0xfacc15, 'nova_ring');
                        this.dropBossEssence(this.x, this.y, 1, 0.75);
                        this.applyDirectMechanicDamage(this.stats.maxHp * 0.040, getText('combat.bossCounter', null, "CONTRATTACCO!"), '#fde047');
                        if (!this.dead && !this.isDying) {
                            this.triggerStagger(3.0, getText('combat.bossParriedM', null, "PARATO!"));
                        }
                        return;
                    }
                    Game.player.takeDamage(this.stats.maxDmg * 1.08, this);
                    Game.player.push(cx, cy, 45);
                }
            }

            if (this.stateTimer <= 0) {
                // Fine corsa senza muro: breve surriscaldamento punibile
                this.bossState = 'normal';
                this.specialTimer = this.isEnraged ? 5.8 : 7.0;
                this.attackCooldown = Math.max(this.attackCooldown || 0, 0.95);
                if (!this.dead && !this.isDying) {
                    this.triggerStagger(1.8, getText('combat.bossOverheated', null, "SURRISCALDATO!"));
                }
                return;
            }
            this.syncFakeShadow(0);
            this.mesh.updateMatrix();
            return;
        }

        // ============================================================
        // BOSS ROSSO — Mossa 2: Martellata della Forgia + Muri di Fuoco + Sfogo Nucleo colpibile
        // ============================================================
        if (this.bossState === 'forge_slam_windup') {
            this.stateTimer -= dt;
            this.speed = 0;
            this.updateFlash(dt);
            if (this.stateTimer > 0.45 && Game.player && !Game.player.dead) {
                this.chargeAngle = Math.atan2(Game.player.y - this.y, Game.player.x - this.x);
            }
            this.mesh.rotation.y = -this.chargeAngle + Math.PI / 2;
            let lift = Math.max(0, 1.0 - (this.stateTimer / (this.isEnraged ? 0.85 : 1.00)));
            this.mesh.position.y = Math.sin(lift * Math.PI * 0.85) * 24;
            if (this.modelParts && this.modelParts.armL) {
                this.modelParts.armL.rotation.x = -2.2 * lift;
                this.modelParts.armR.rotation.x = -2.2 * lift;
            }
            this.updateElementModelVisuals(dt, true, false);
            if (Game.frameCount % 3 === 0 && !AppSettings.isLow) {
                Game.getParticle().spawn(this.x + MathUtils.randomRange(-26, 26), 24, this.y + MathUtils.randomRange(-26, 26), SharedMat.spriteYellow, 'flame');
            }
            if (this.stateTimer <= 0) {
                this.bossState = 'normal';
                if (this.attackCooldown > 5) this.attackCooldown = 1.0;
                this.mesh.position.y = 0;
                if (this.modelParts && this.modelParts.armL) {
                    this.modelParts.armL.rotation.x = 0.65;
                    this.modelParts.armR.rotation.x = 0.65;
                }
                Game.addTrauma(1.1);
                AudioEngine.playFireWall();
                Game.getHazard().spawn(this.x, this.y, 165, 0.42, 0, 0xff5500, 'nova_ring');

                if (Game.player && !Game.player.dead && !Game.player.isDashing && MathUtils.distanceSq(this, Game.player) < 155 * 155) {
                    Game.player.takeDamage(this.stats.maxDmg * 0.95, this);
                }
                // Lancia muri di fuoco con corridoi leggibili (gap >= 0.36 rad tra un muro e l'altro per schivare)
                let baseAng = this.chargeAngle;
                let waveOffsets = this.isEnraged ? [-1.72, 0.0, 1.72] : [-0.95, 0.95];
                for (let w = 0; w < waveOffsets.length; w++) {
                    Game.getHazard().spawn(this.x, this.y, 370, 2.15, this.stats.maxDmg * 0.92, 0xff2200, 'enemy_firewall', baseAng + waveOffsets[w], this);
                }
                // Apre la fornace pettorale: colpire il nucleo scatena SOVRAPPRESSIONE + Stagger!
                this.redVentTimer = this.isEnraged ? 2.4 : 2.6;
                this.redVentDmgAccum = 0;
                this.specialTimer = this.isEnraged ? 5.4 : 6.8;
                this.attackCooldown = Math.max(this.attackCooldown || 0, 1.00);
            }
            this.syncFakeShadow(this.mesh.position.y || 0);
            this.mesh.updateMatrix();
            return;
        }

        // ============================================================
        // BOSS BLU — Scatto Fulmineo a Catena -> Sovraccarico Cinetico
        // ============================================================
        if (this.bossState === 'blitz_windup') {
            this.stateTimer -= dt;
            this.speed = 0;
            this.updateFlash(dt);
            this.mesh.rotation.y = -this.chargeAngle + Math.PI / 2;
            this.updateElementModelVisuals(dt, true, false);
            if (this.stateTimer <= 0) {
                this.clearTelegraphLaser();
                this.bossState = 'blitz_dash';
                this.stateTimer = 0.24;
                this.blitzMidShot = false;
                this.chargeHitPlayer = false;
                AudioEngine.playDash();
            }
            this.syncFakeShadow(this.mesh.position.y || 0);
            this.mesh.updateMatrix();
            return;
        }

        if (this.bossState === 'blitz_dash') {
            this.stateTimer -= dt;
            this.updateFlash(dt);
            let dashSpd = (this.isEnraged ? 1050 : 900) * (1 + this.activeNodeCount * 0.05);
            let step = dashSpd * dt;
            let cx = Math.cos(this.chargeAngle);
            let cy = Math.sin(this.chargeAngle);
            let probeX = this.x + cx * (this.radius * 0.9 + step);
            let probeY = this.y + cy * (this.radius * 0.9 + step);
            if (!Game.map || !Game.map.isSolid(probeX, probeY)) {
                this.push(cx, cy, step);
            }
            this.mesh.rotation.y = -this.chargeAngle + Math.PI / 2;
            this.updateElementModelVisuals(dt, true, false);

            if (Game.frameCount % 2 === 0 && !AppSettings.isLow) {
                Game.getParticle().spawn(this.x, 22, this.y, SharedMat.spriteBlue, 'spark');
            }
            if (!this.blitzMidShot && this.stateTimer <= 0.12) {
                this.blitzMidShot = true;
                Game.getProjectile().spawn(this.x, this.y, this.chargeAngle + Math.PI * 0.5, 250, this.stats.maxDmg * 0.62, 'enemy', 'enemy_bolt', false, false, this);
                Game.getProjectile().spawn(this.x, this.y, this.chargeAngle - Math.PI * 0.5, 250, this.stats.maxDmg * 0.62, 'enemy', 'enemy_bolt', false, false, this);
            }
            if (Game.player && !Game.player.dead && !Game.player.isDashing && !this.chargeHitPlayer) {
                let hitRad = this.radius + Game.player.radius + 4;
                if (MathUtils.distanceSq(this, Game.player) <= hitRad * hitRad) {
                    this.chargeHitPlayer = true;
                    if (Game.player.activeShieldTimer > 0) {
                        Game.player.shieldAbsorbed++;
                        if (Game.player.onShieldParry) Game.player.onShieldParry();
                        Game.player.shieldFlashTimer = 0.15;
                        AudioEngine.playShieldAbsorb('projectile', Game.player.shieldAbsorbed);
                    } else {
                        Game.player.takeDamage(this.stats.maxDmg * 0.85, this);
                    }
                }
            }

            if (this.stateTimer <= 0) {
                this.blitzRemaining--;
                if (this.blitzRemaining > 0 && Game.player && !Game.player.dead) {
                    this.chargeAngle = Math.atan2(Game.player.y - this.y, Game.player.x - this.x);
                    let wDur = this.isEnraged ? 0.56 : 0.65;
                    this.bossState = 'blitz_windup';
                    this.stateTimer = wDur;
                    this.spawnForwardTelegraph(620, this.chargeAngle, 0x00ddff, 5.5, wDur);
                } else {
                    this.bossState = 'normal';
                    this.specialTimer = this.isEnraged ? 6.8 : 7.6;
                    this.attackCooldown = Math.max(this.attackCooldown || 0, 1.0);
                    // Boss Blu: al termine del Blitz condensa 1 Essenza sulla scia e apre la finestra di Sovraccarico!
                    this.dropBossEssence(this.x, this.y, 1, 0.70);
                    if (!this.dead && !this.isDying) {
                        this.triggerStagger(this.activeNodeCount === 0 ? 2.6 : 1.7, getText('combat.overload', null, "SOVRACCARICO!"));
                    }
                }
                return;
            }
            this.syncFakeShadow(this.mesh.position.y || 0);
            this.mesh.updateMatrix();
            return;
        }

        // ============================================================
        // BOSS VERDE — Balzo Predatorio Telegraphed (esclusivo Sovrana dell'Alveare dal Piano 5!)
        // ============================================================
        if (this.bossState === 'hive_leap_windup') {
            this.stateTimer -= dt;
            this.speed = 0;
            this.updateFlash(dt);
            this.mesh.rotation.y = -this.hiveLeapAngle + Math.PI / 2;
            this.mesh.rotation.x = 0.25;
            this.updateElementModelVisuals(dt, true, false);
            if (this.stateTimer <= 0) {
                this.bossState = 'normal';
                this.state = 'leaping';
                this.leapTimer = 0;
                this.leapDuration = 0.78;
                this.leapAngle = this.hiveLeapAngle;
                this.leapHitPlayer = false;
                AudioEngine.playDash();
            }
            this.syncFakeShadow(0);
            this.mesh.updateMatrix();
            return;
        }

        if (this.state === 'leaping') {
            this.leapTimer += dt;
            let progress = this.leapTimer / this.leapDuration;
            if (progress >= 1) {
                this.state = 'walk';
                this.mesh.position.y = 0;
                this.mesh.rotation.x = 0;
                Game.addTrauma(1.1);
                AudioEngine.playShoot('explosive_arrow');
                this.attackCooldown = Math.max(this.attackCooldown || 0, 0.95);

                let parried = false;
                if (Game.player && !Game.player.dead && !Game.player.isDashing && MathUtils.distanceSq(this, Game.player) < 128 * 128) {
                    if (Game.player.activeShieldTimer > 0) {
                        parried = true;
                        Game.player.shieldAbsorbed++;
                        if (Game.player.onShieldParry) Game.player.onShieldParry();
                        Game.player.shieldFlashTimer = 0.15;
                        AudioEngine.playShieldAbsorb('projectile', Game.player.shieldAbsorbed);
                        Game.getHazard().spawn(this.x, this.y, 155, 0.35, 0, 0xfacc15, 'nova_ring');
                        this.applyDirectMechanicDamage(this.stats.maxHp * 0.040, getText('combat.bossCounter', null, "CONTRATTACCO!"), '#fde047');
                        if (!this.dead && !this.isDying) {
                            this.triggerStagger(3.2, getText('combat.bossParriedF', null, "PARATA!"));
                        }
                    } else {
                        this.leapHitPlayer = true;
                        Game.player.takeDamage(this.stats.maxDmg * 0.90, this);
                    }
                }
                let sporeN = this.isEnraged ? 5 : 4;
                for (let i = 0; i < sporeN; i++) {
                    let a = (Math.PI * 2 / sporeN) * i;
                    Game.getProjectile().spawn(this.x, this.y, a, 175, this.stats.maxDmg * 0.68, 'enemy', 'homing_arrow', false, false, this);
                }
                Game.getHazard().spawn(this.x, this.y, 72, 4.0, this.stats.maxDmg * 0.32, 0x33ff00, 'enemy_fire', 0, this);
                // Se il giocatore schiva l'atterraggio del Balzo, la Sovrana affonda nel terreno ed è subito VULNERABILE!
                if (!parried && !this.leapHitPlayer && !this.dead && !this.isDying) {
                    this.triggerStagger(2.6, getText('combat.bossEmptyImpact', null, "IMPATTO A VUOTO!"));
                }
            } else {
                let currentHeight = Math.sin(progress * Math.PI) * 185;
                this.push(Math.cos(this.leapAngle), Math.sin(this.leapAngle), (this.isEnraged ? 430 : 350) * dt);
                this.mesh.position.set(this.x, currentHeight, this.y);
                this.mesh.rotation.y = -this.leapAngle + Math.PI / 2;
                this.mesh.rotation.x = -Math.cos(progress * Math.PI) * 0.45;
            }
            this.syncFakeShadow(this.mesh.position.y || 0);
            this.mesh.updateMatrix();
            return;
        }

        // Gestione attivazione attacchi speciali / nodi / minion bilanciati per identità del boss
        if (this.modelParts && this.modelParts.armL && this.speed > 0) {
            this.modelParts.armL.rotation.x = Game.animArm * (this.isEnraged ? 1.8 : 1);
            this.modelParts.armR.rotation.x = -Game.animArm * (this.isEnraged ? 1.8 : 1);
        }

        if (Game.player && !Game.player.dead) {
            this.specialTimer -= dt;
            if (this.specialTimer <= 0 && this.bossState === 'normal' && this._triBlitzDetonateTimer <= 0 && (this.bossElement === 'red' || this.bossElement === 'blue')) {
                this.chargeAngle = Math.atan2(Game.player.y - this.y, Game.player.x - this.x);
                if (this.bossElement === 'red') {
                    this.redVentTimer = 0;
                    this.redVentDmgAccum = 0;
                    let useSlam = (this.redSpecialCycle % 2 === 1);
                    this.redSpecialCycle++;
                    if (useSlam) {
                        if (this.bossPhase >= 2) {
                            // Fase II Rosso: Doppio Anello Magmatico -> Fornace Aperta!
                            this.bossState = 'magma_rings_inner';
                            this.stateTimer = 0.96;
                            Game.getHazard().spawn(this.x, this.y, 185, 0.96, 0, 0xff4400, 'nova_ring');
                            return;
                        } else {
                            // Fase I Rosso: Martellata della Forgia -> Nucleo Esposto!
                            let wDur = 0.98;
                            this.bossState = 'forge_slam_windup';
                            this.stateTimer = wDur;
                            Game.getHazard().spawn(this.x, this.y, 165, wDur, 0, 0xffaa00, 'nova_ring');
                            return;
                        }
                    } else {
                        let wDur = this.isEnraged ? 0.80 : 0.95;
                        this.bossState = 'magma_windup';
                        this.stateTimer = wDur;
                        this.spawnForwardTelegraph(660, this.chargeAngle, 0xff4400, 9.0, wDur);
                        return;
                    }
                } else if (this.bossElement === 'blue') {
                    if (this.bossPhase >= 2) {
                        // Fase II Blu: Triplo Blitz a Triangolo -> Sovraccarico + Essenza!
                        this._triBlitzIdx = 0;
                        this.chargeAngle += 0.36;
                        this.bossState = 'tri_blitz_windup';
                        this.stateTimer = 0.64;
                        this.spawnForwardTelegraph(520, this.chargeAngle, 0x00ddff, 6.0, 0.64);
                        return;
                    } else {
                        // Fase I Blu: Doppio Blitz Fulmineo -> Sovraccarico + Essenza!
                        this.blitzRemaining = 2;
                        let wDur = 0.76;
                        this.bossState = 'blitz_windup';
                        this.stateTimer = wDur;
                        this.spawnForwardTelegraph(620, this.chargeAngle, 0x00ddff, 5.5, wDur);
                        return;
                    }
                }
            }

            // Nodi esclusivi di Blu (2 Cristalli di Gelo) e Verde (2 Bozzoli Simbiotici): 1 volta in Fase I, poi in Fase II con respawn comodo
            if ((this.bossElement === 'blue' || this.bossElement === 'green') && this.activeNodeCount === 0) {
                if (!this.phase1NodesDone && (this.stats.hp <= this.stats.maxHp * 0.78 || this.fightTimer >= 11.5)) {
                    this.phase1NodesDone = true;
                    this.nodesUnlocked = true;
                    this.spawnBossNodes(this.getBossNodeKind(), 2);
                    this.nodeTimer = this.level <= 5 ? 25.0 : 22.0;
                } else if (this.nodesUnlocked) {
                    this.nodeTimer -= dt;
                    if (this.nodeTimer <= 0) {
                        this.spawnBossNodes(this.getBossNodeKind(), 2);
                        this.nodeTimer = this.level <= 5 ? 25.0 : 22.0;
                    }
                }
            }

            this.spawnMinionTimer -= dt;
            if (this.spawnMinionTimer <= 0) {
                this.spawnMinions();
                let mBase = this.bossElement === 'green'
                    ? (this.isEnraged ? 8.6 : 10.2)
                    : (this.isEnraged ? 10.8 : 13.0);
                this.spawnMinionTimer = mBase + Math.random() * 1.4;
            }

            // Solo Boss Verde lancia pozze tossiche periodiche sul terreno
            if (this.bossElement === 'green') {
                this.hazardTimer -= dt;
                if (this.hazardTimer <= 0) {
                    let hRad = this.isEnraged ? 56 : 46;
                    Game.getHazard().spawn(Game.player.x, Game.player.y, hRad, 4.2, this.stats.maxDmg * 0.28, 0x33ff00, 'enemy_fire', 0, this);
                    this.hazardTimer = this.isEnraged ? 4.8 : 5.8;
                }
            }

            // Boss Verde: in Fase I esegue il Balzo Predatorio; in Fase II alterna Balzo e Richiamo dell'Alveare!
            if (this.bossElement === 'green' && this.bossState === 'normal' && this.state !== 'leaping') {
                this.bossLeapCooldown -= dt;
                if (this.bossLeapCooldown <= 0) {
                    let useVortex = (this.bossPhase >= 2 && (this.greenSpecialCycle % 2 === 1));
                    this.greenSpecialCycle++;
                    if (useVortex) {
                        this.bossState = 'hive_vortex_pull';
                        this.stateTimer = 1.32;
                        Game.getHazard().spawn(this.x, this.y, 200, 1.32, 0, 0x33ff44, 'nova_ring');
                        return;
                    } else if (MathUtils.distanceSq(this, Game.player) > 155 * 155) {
                        let wDur = this.isEnraged ? 0.62 : 0.72;
                        let leapDur = 0.78;
                        let leapSpd = this.isEnraged ? 430 : 350;
                        this.bossState = 'hive_leap_windup';
                        this.stateTimer = wDur;
                        this.hiveLeapAngle = Math.atan2(Game.player.y - this.y, Game.player.x - this.x);
                        let landX = this.x + Math.cos(this.hiveLeapAngle) * (leapSpd * leapDur);
                        let landY = this.y + Math.sin(this.hiveLeapAngle) * (leapSpd * leapDur);
                        this._hiveLeapLandX = landX;
                        this._hiveLeapLandY = landY;
                        Game.getHazard().spawn(this.x, this.y, 110, wDur, 0, 0x33ff44, 'nova_ring');
                        Game.getHazard().spawn(landX, landY, 128, wDur + leapDur, 0, 0x33ff44, 'nova_ring');
                        this.bossLeapCooldown = this.isEnraged ? 6.8 : 8.2;
                        return;
                    } else {
                        this.bossLeapCooldown = 1.4;
                    }
                }
            }
        }

        super.update(dt);
        this.updateElementModelVisuals(dt, this.redVentTimer > 0, false);
    }

    spawnMinions(forceCount = 0) {
        let activeMinions = 0;
        for (let i = 0; i < Game.enemies.length; i++) {
            let e = Game.enemies[i];
            if (e && !e.dead && !e.isBoss && !e.isBossNode) activeMinions++;
        }
        let maxCap = this.bossElement === 'green'
            ? (this.bossPhase >= 2 ? 4 : 3)
            : (this.bossPhase >= 2 ? 3 : 2);
        if (activeMinions >= maxCap) return;

        let desired = forceCount > 0 ? forceCount : (this.bossElement === 'green' ? 2 : (this.bossPhase >= 2 ? 2 : 1));
        let count = Math.min(maxCap - activeMinions, desired);
        let novaMat = this.bossElement === 'blue' ? SharedMat.spriteBlue : (this.bossElement === 'red' ? SharedMat.spriteRed : SharedMat.spriteGreen);

        for (let i = 0; i < count; i++) {
            let sx = null, sy = null;
            let baseA = Math.random() * Math.PI * 2 + (i * Math.PI);
            for (let att = 0; att < 12; att++) {
                let ang = baseA + att * 0.55;
                let dist = this.radius + 95 + (att % 3) * 28;
                let cx = this.x + Math.cos(ang) * dist;
                let cy = this.y + Math.sin(ang) * dist;
                if (!Game.map || !Game.map.isSolid(cx, cy)) {
                    sx = cx; sy = cy; break;
                }
            }
            if (sx === null) continue;

            // Servitori tematici esclusivi per ciascuno dei 3 Boss
            let r = Math.random();
            let minionType = 'orc';
            if (this.bossElement === 'red') {
                minionType = r < 0.45 ? 'roller' : (r < 0.80 ? 'pyromancer' : (this.level >= 10 ? 'fire_demon' : 'roller'));
            } else if (this.bossElement === 'blue') {
                minionType = r < 0.48 ? 'mage' : (r < 0.82 ? 'skeleton_archer' : (this.level >= 10 ? 'trapper' : 'mage'));
            } else {
                minionType = r < 0.40 ? 'leaper' : (r < 0.76 ? 'slime' : 'goblin');
            }

            let enemy = Game.getEnemy();
            if (!enemy) continue;
            enemy.spawn(sx, sy, minionType, this.level, true);
            enemy.isBossMinion = true;
            enemy.bossMinionElement = this.bossElement;
            enemy.stats.maxHp = Math.max(20, Math.floor(enemy.stats.maxHp * 0.70));
            enemy.stats.hp = enemy.stats.maxHp;
            Game.enemies.push(enemy);
            Game.enemyGrid.insert(enemy);
            Game.floorMaxKills++;

            let sNova = Game.getParticle();
            sNova.spawn(sx, 16, sy, novaMat, 'nova');
            sNova.baseSize = 68;
        }
    }

    attack() {
        if (this.bossState !== 'normal' || this.state === 'leaping') return;
        let baseTele = this.bossElement === 'blue'
            ? (this.isEnraged ? 0.48 : 0.56)
            : (this.bossElement === 'red' ? (this.isEnraged ? 0.50 : 0.58) : (this.isEnraged ? 0.46 : 0.54));
        this.bossState = 'volley_windup';
        this.stateTimer = baseTele;
        this._volleyMaxWindup = baseTele;
        this.attackCooldown = 99;
        this.chargeAngle = Game.player ? Math.atan2(Game.player.y - this.y, Game.player.x - this.x) : this.angle;
        if (this.bossElement === 'red') {
            let nextIsRing = ((this.redAttackToggle || 0) % 2 === 1);
            if (nextIsRing) {
                Game.getHazard().spawn(this.x, this.y, 145, baseTele, 0, 0xff4400, 'nova_ring');
            } else {
                this.spawnForwardTelegraph(440, this.chargeAngle, 0xff4400, 5.5, baseTele);
            }
        } else if (this.bossElement === 'blue') {
            this.spawnForwardTelegraph(480, this.chargeAngle, 0x00ddff, 5.5, baseTele);
        } else {
            this.spawnForwardTelegraph(360, this.chargeAngle, 0x33ff44, 4.5, baseTele);
        }
    }

    _fireBossVolley() {
        this.attackCooldown = this.isClimax ? 1.65 : (this.isEnraged ? 1.85 : 2.25);
        if ((this.bossElement === 'red' || this.bossElement === 'blue') && this.specialTimer < 0.70) {
            this.specialTimer = 0.70;
        }
        let baseAng = (this.chargeAngle !== undefined) ? this.chargeAngle : this.angle;
        let speed = (this.isClimax ? 215 : (this.isEnraged ? 198 : 176)) * (this.tierProjSpdMult || 1.0);

        if (this.bossElement === 'red') {
            AudioEngine.playShoot('enemy_fireball');
            this.redAttackToggle = (this.redAttackToggle || 0) + 1;
            if (this.redAttackToggle % 2 === 1) {
                // Ventaglio fuso con corridoi leggibili tra le sfere
                let fanN = this.isEnraged ? 5 : 4;
                let spread = this.isEnraged ? 1.24 : 1.05;
                for (let i = 0; i < fanN; i++) {
                    let a = baseAng - spread * 0.5 + (spread / Math.max(1, fanN - 1)) * i;
                    Game.getProjectile().spawn(this.x, this.y, a, speed * 1.05, this.stats.maxDmg * 0.85, 'enemy', 'enemy_fireball', false, false, this);
                }
            } else {
                // Anello radiale sfalsato della Forgia con ampi varchi
                let projCount = this.isEnraged ? 10 : 8;
                let rotOff = (this.redAttackToggle * 0.25);
                for (let i = 0; i < projCount; i++) {
                    let a = baseAng + rotOff + (Math.PI * 2 / projCount) * i;
                    Game.getProjectile().spawn(this.x, this.y, a, speed * 0.94, this.stats.maxDmg * 0.82, 'enemy', 'enemy_fireball', false, false, this);
                }
            }
        } else if (this.bossElement === 'blue') {
            AudioEngine.playShoot('enemy_bolt');
            this.blueAttackToggle = (this.blueAttackToggle || 0) + 1;
            if (this.blueAttackToggle % 2 === 1) {
                let fanCount = this.isEnraged ? 6 : 5;
                let coneSpread = Math.PI * 0.54;
                for (let i = 0; i < fanCount; i++) {
                    let a = baseAng - (coneSpread * 0.5) + (coneSpread / Math.max(1, fanCount - 1)) * i;
                    Game.getProjectile().spawn(this.x, this.y, a, speed * 1.38, this.stats.maxDmg * 0.76, 'enemy', 'enemy_bolt', false, false, this);
                }
            } else {
                // Tenaglia cinetica con ampio corridoio centrale schivabile
                let pincerAngles = this.isEnraged ? [-0.62, -0.38, -0.18, 0.18, 0.38, 0.62] : [-0.52, -0.24, 0.24, 0.52];
                for (let i = 0; i < pincerAngles.length; i++) {
                    Game.getProjectile().spawn(this.x, this.y, baseAng + pincerAngles[i], speed * 1.44, this.stats.maxDmg * 0.74, 'enemy', 'enemy_bolt', false, false, this);
                }
            }
        } else if (this.bossElement === 'green') {
            AudioEngine.playShoot('homing_arrow');
            let sporeCount = this.isEnraged ? 4 : 3;
            let arc = this.isEnraged ? 1.15 : 0.85;
            for (let i = 0; i < sporeCount; i++) {
                let a = baseAng - (arc * 0.5) + (arc / Math.max(1, sporeCount - 1)) * i;
                Game.getProjectile().spawn(this.x, this.y, a, speed * 0.92, this.stats.maxDmg * 0.72, 'enemy', 'homing_arrow', false, false, this);
            }
        }
    }

    takeDamage(amount, source, isCrit = false, canInfect = true, dmgKind = null) {
        if (this.isDying || this.dead) return;

        let isStaggered = (this.staggerTimer > 0);
        let isRedVent = (this.bossElement === 'red' && this.redVentTimer > 0 && !isStaggered);
        let dynamicResist = isStaggered ? 1.0 : Math.max(0.72, 0.90 - (this.level * 0.006));
        amount *= dynamicResist;

        // Solo i 2 Cristalli di Gelo del Boss Blu applicano uno scudo leggero (-20% ciascuno, max -40%): Rosso e Verde non hanno riduzioni frustranti!
        if (this.bossElement === 'blue' && this.activeNodeCount > 0 && !isStaggered) {
            amount *= Math.max(0.60, 1.0 - this.activeNodeCount * 0.20);
            if (Game.frameCount % 4 === 0) Game.getParticle().spawn(this.x, 32, this.y, SharedMat.spriteBlue, 'spark');
        }

        if (isStaggered) {
            amount *= 1.55;
            if (!AppSettings.isLow && Game.frameCount % 2 === 0) {
                Game.getParticle().spawn(this.x + MathUtils.randomRange(-14, 14), 32, this.y + MathUtils.randomRange(-14, 14), SharedMat.spriteYellow, 'spark');
            }
        } else if (isRedVent) {
            amount *= 1.25;
        }

        let burstCapPct = Math.max(0.058, 0.11 - (this.level * 0.0015)) * (isCrit ? 1.45 : 1.0) * (isStaggered ? 2.60 : 1.0);
        let burstCap = this.stats.maxHp * burstCapPct;

        if (amount > burstCap) {
            amount = burstCap + (amount - burstCap) * 0.35;
            if (Game.frameCount % 2 === 0) {
                Game.getParticle().spawn(this.x, 40, this.y, SharedMat.spriteWhite, 'spark');
            }
        }

        super.takeDamage(amount, source, isCrit, canInfect, dmgKind);

        // Sovrappressione Fornace (Boss Rosso): colpire il nucleo esposto scatena esplosione + Essenza + Stagger!
        if (isRedVent && !this.dead && !this.isDying) {
            this.redVentDmgAccum = (this.redVentDmgAccum || 0) + amount;
            let threshold = this.stats.maxHp * 0.038;
            if (this.redVentDmgAccum >= threshold) {
                this.redVentTimer = 0;
                this.redVentDmgAccum = 0;
                Game.getHazard().spawn(this.x, this.y, 175, 0.40, 0, 0xfacc15, 'nova_ring');
                this.dropBossEssence(this.x, this.y, 1, 0.70);
                this.applyDirectMechanicDamage(this.stats.maxHp * 0.045, getText('combat.bossOverpressure', null, "SOVRAPPRESSIONE!"), '#fde047');
                if (!this.dead && !this.isDying) {
                    this.triggerStagger(3.0, getText('combat.bossFurnaceBroken', null, "FORNACE INFRANTA!"));
                }
            }
        }

        if (this.dead && !this.isDying) {
            this.dead = false;
            this.startDeathSequence();
        }
    }

    startDeathSequence() {
        this.clearTelegraphLaser();
        this.clearClimaxTelegraphs();
        this.bossState = 'normal';
        this.redVentTimer = 0;
        this.redVentDmgAccum = 0;
        for (let i = 0; i < this.bossNodes.length; i++) {
            if (this.bossNodes[i]) this.bossNodes[i].bossRef = null;
        }
        this.bossNodes.length = 0;
        this.activeNodeCount = 0;
        this.disposeTethers();
        this.isDying = true;
        this.deathTimer = 0;
        this.deathDuration = 2.4;
        this.deathExplosionTick = 0;
        this.deathOriginX = this.x;
        this.deathOriginY = this.y;
        this.deathStartHeight = this.mesh.position.y || 0;
        this.state = 'dying';
        this.isProphetBuffed = false;
        this.solarBurnTimer = 0;
        this.obeliskBurnTimer = 0;
        this.hideAuras();
        if (AppSettings.showContactShadows && this.shadowMesh) this.shadowMesh.visible = true;

        // Scollega il Boss dalla griglia collisioni così i proiettili a ricerca non lo bersagliano più
        if (Game.enemyGrid) Game.enemyGrid.remove(this);

        AudioEngine.stopBossMusic();
        Game._bossIsDying = true;
        if (Game.clearPodRespawnSlots) Game.clearPodRespawnSlots();
        Game.arenaEvolution = false;
        Game.bossLightClear = true;

        let vig = document.getElementById('vignette');
        if (vig) {
            vig.classList.remove('vignette-darkness-active');
            vig.style.transition = 'opacity 1.8s ease-out';
            vig.style.opacity = AppSettings.isLow ? '0' : '1';
        }

        Game.hitStop = 0.16;
        Game.addTrauma(1.2);
        AudioEngine.playShoot('explosive_arrow');
        Haptics.vibrate([40, 20, 60]);

        let elemHex = this.bossElement === 'blue' ? 0x00ddff : (this.bossElement === 'green' ? 0x33ff44 : 0xff3300);
        Game.spawnLightFlash(this.x, this.y, elemHex, 9.0, 720, 0.38);
        let initNova = Game.getParticle();
        initNova.spawn(this.x, 35, this.y, SharedMat.spriteWhite, 'nova');
        initNova.baseSize = 180;

        for (let i = 0; i < Game.projectiles.length; i++) {
            let p = Game.projectiles[i];
            if (p.active && p.owner !== 'player') p.destroy();
        }
        for (let i = 0; i < Game.hazards.length; i++) {
            let h = Game.hazards[i];
           if (h.active && (h.type === 'enemy_fire' || h.type === 'crystal_fire' || h.type === 'crystal_nova_ring' || h.type === 'snake_fire' || h.type === 'enemy_firewall')) {
                h.active = false;
                h.group.visible = false;
            }
        }
        for (let i = 0; i < Game.enemies.length; i++) {
            let e = Game.enemies[i];
            if (e !== this && !e.dead) {
                e._bossCleanupKill = true;
                e.isProphetBuffed = false;
                if (e.beams) {
                    for (let b = 0; b < 3; b++) {
                        e.beams[b].visible = false;
                        e.beamGlows[b].visible = false;
                        e.targetShields[b].visible = false;
                    }
                }
                e.takeDamage(999999, 'boss_cleanup', false, false);
            }
        }
    }

    updateDeathAnimation(dt) {
        if (dt === 0) return;
        this.deathTimer += dt;
        let progress = Math.min(1.0, this.deathTimer / this.deathDuration);

        let elemMat = SharedMat.spriteRed;
        let elemHex = 0xff3300;
        if (this.bossElement === 'blue') { elemMat = SharedMat.spriteBlue; elemHex = 0x00ddff; }
        else if (this.bossElement === 'green') { elemMat = SharedMat.spriteGreen; elemHex = 0x33ff44; }

        let targetHover = Math.sin(progress * Math.PI * 0.85) * 34;
        let curHeight = MathUtils.lerp(this.deathStartHeight, targetHover, Math.min(1.0, progress * 4.0));
        let shakeAmp = 1.5 + progress * 7.5;
        this.x = this.deathOriginX + MathUtils.randomRange(-shakeAmp, shakeAmp);
        this.y = this.deathOriginY + MathUtils.randomRange(-shakeAmp, shakeAmp);
        this.mesh.position.set(this.x, curHeight, this.y);

        this.mesh.rotation.y += dt * (2.5 + progress * 14.0);
        this.mesh.rotation.x = -progress * 0.55 + Math.sin(this.deathTimer * 30) * 0.10;
        this.mesh.rotation.z = Math.sin(this.deathTimer * 26) * (0.12 + progress * 0.22);

        if (this.modelParts) {
            if (this.modelParts.armL) {
                this.modelParts.armL.rotation.x = -2.1 + Math.sin(this.deathTimer * 38) * 0.35;
                this.modelParts.armL.rotation.z = 0.55;
            }
            if (this.modelParts.armR) {
                this.modelParts.armR.rotation.x = -2.1 - Math.sin(this.deathTimer * 38) * 0.35;
                this.modelParts.armR.rotation.z = -0.55;
            }
            if (this.modelParts.crown) {
                this.modelParts.crown.rotation.z += dt * 22;
                this.modelParts.crown.position.y = (this.radius * 3.6) + progress * 18;
            }
        }

        if (progress > 0.70) {
            let p2 = (progress - 0.70) / 0.30;
            let swell = 1.0 + (p2 * p2 * 0.45) + Math.sin(this.deathTimer * 55) * 0.08;
            this.mesh.scale.setScalar(swell);
        } else {
            this.mesh.scale.setScalar(1.0 + Math.sin(this.deathTimer * 32) * 0.06);
        }

        if (this.mat && this.mat.emissive) {
            let flashWhite = Math.sin(this.deathTimer * (20 + progress * 40)) > 0;
            this.mat.emissive.setHex(flashWhite ? 0xffffff : elemHex);
            this.mat.emissiveIntensity = 1.5 + progress * 4.5;
        }

        if (this.shadowMesh && this.shadowMesh.visible) {
            let sScale = Math.max(20, this.radius * 2.8 * (1.0 - progress * 0.4));
            this.shadowMesh.position.set(this.deathOriginX + 3, 0.45, this.deathOriginY + 4);
            this.shadowMesh.scale.set(sScale, 1, sScale);
            this.shadowMesh.updateMatrix();
        }

        this.mesh.updateMatrix();

        this.deathExplosionTick -= dt;
        if (this.deathExplosionTick <= 0) {
            this.deathExplosionTick = Math.max(0.08, 0.24 - progress * 0.15);

            let ox = this.deathOriginX + MathUtils.randomRange(-this.radius * 0.9, this.radius * 0.9);
            let oy = curHeight + MathUtils.randomRange(15, this.radius * 2.6);
            let oz = this.deathOriginY + MathUtils.randomRange(-this.radius * 0.9, this.radius * 0.9);

            let burst = Game.getParticle();
            burst.spawn(ox, oy, oz, (Math.random() > 0.4 ? elemMat : SharedMat.spriteWhite), 'nova');
            burst.baseSize = MathUtils.randomRange(65, 125) * (1 + progress * 0.5);

            let sparkCount = AppSettings.isLow ? 2 : (AppSettings.useMobileLimits ? 4 : 8);
            for (let s = 0; s < sparkCount; s++) {
                Game.getParticle().spawn(ox, oy, oz, elemMat, 'spark');
            }

            let deb = Game.getDebris();
            if (deb) {
                Game._vec3.set(ox, oy, oz);
                Game._dummyScale.set(10, 10, 10);
                this._deathDebrisIdx = (this._deathDebrisIdx || 0) + 1;
                let agonyCol = (this.mat && this.mat.map)
                    ? Debris.sampleTextureColor(this.mat.map, null, (this.mat.color && this.mat.color.getHex() !== 0xffffff ? this.mat.color : null), this._deathDebrisIdx)
                    : null;
                let useHex = agonyCol !== null ? agonyCol : (this.baseColorHex || elemHex);
                deb.spawn(Game._vec3, Game._dummyQuat, Game._dummyScale, 'boss', useHex, this.radius, false, true, 0, 0, agonyCol !== null);
            }

            Game.spawnLightFlash(ox, oz, elemHex, 6.0 + progress * 6.0, 550, 0.18);
            Game.addTrauma(0.22 + progress * 0.18);
            AudioEngine.playHit('crit');
            Haptics.vibrate(15);
        }

        if (this.deathTimer >= this.deathDuration) {
            this.x = this.deathOriginX;
            this.y = this.deathOriginY;
            this.isDying = false;
            this.dead = true;
        }
    }

    onDeath() {
        this.clearTelegraphLaser();
        this.clearClimaxTelegraphs();
        this.disposeTethers();
        this.shadowMesh.visible = false;
        AudioEngine.stopBossMusic();
        AudioEngine.playEnemyDeath();
        AudioEngine.playShoot('explosive_arrow');
        setTimeout(() => AudioEngine.playShoot('chain_lightning'), 90);
        Haptics.vibrate([60, 40, 120]);

        let elemHex = this.bossElement === 'blue' ? 0x00ddff : (this.bossElement === 'green' ? 0x33ff44 : 0xff3300);
        let bloodMat = SharedMat.spriteBlood;
        if (this.bossElement === 'blue') bloodMat = SharedMat.spriteBlue;
        if (this.bossElement === 'green') bloodMat = SharedMat.spriteGreen;

        Game.pushDebris(this.x, this.y, 500, 900);
        Game.getHazard().spawn(this.x, this.y, 420, 0.55, 0, elemHex, 'nova_ring');
        Game.spawnLightFlash(this.x, this.y, elemHex, 10.0, 900, 0.45);
        Game.spawnDecal(this.x, this.y, 'scorch');

        let bigNova = Game.getParticle();
        bigNova.spawn(this.x, 35, this.y, SharedMat.spriteWhite, 'nova');
        bigNova.baseSize = 340;

        let pCount = AppSettings.isLow ? 8 : (AppSettings.useMobileLimits ? 20 : (AppSettings.isDesktopUltra ? 80 : 40));
        for (let i = 0; i < pCount; i++) {
            Game.getParticle().spawn(this.x, 30, this.y, bloodMat, 'blood');
            Game.getParticle().spawn(this.x, 35, this.y, SharedMat.spriteYellow, 'spark');
        }

        this.mesh.updateMatrix();
        this.mesh.updateMatrixWorld(true);
        const _pos = Game._vec3;
        const _quat = Game._dummyQuat;
        const _scale = Game._dummyScale;
        let bossPieceIdx = 0;
        let bossFallbackHex = this.baseColorHex || elemHex;
        this.mesh.traverse((child) => {
            if (Debris.isExcludedMesh(child, this.mat, this.modelParts)) return;
            child.getWorldPosition(_pos);
            _pos.y = Math.max(8, Math.min(85, _pos.y));
            child.getWorldQuaternion(_quat);
            child.getWorldScale(_scale);
            let debrisType = Debris.resolvePieceType(child.geometry, 'boss', false);
            for (let k = 0; k < 2; k++) {
                let colorInfo = Debris.resolvePieceColorInfo(child, this.mat, bossFallbackHex, bossPieceIdx++);
                let deb = Game.getDebris();
                if (deb) deb.spawn(_pos, _quat, _scale, debrisType, colorInfo.hex, this.radius, false, true, 0, 0, colorInfo.isSrgb);
            }
        });

        Game.player.gainXp(this.xpValue, this.x, this.y);

        this.mesh.traverse(child => {
            if (child.isMesh || child.isSprite) {
                if (child.geometry && !SharedGeoSet.has(child.geometry) && !child.geometry._isGlobalCached) child.geometry.dispose();
                if (child.material && !SharedMatSet.has(child.material) && !child.material._isGlobalCached) {
                    if (Array.isArray(child.material)) child.material.forEach(m => { if (m && !SharedMatSet.has(m) && !m._isGlobalCached) m.dispose(); });
                    else child.material.dispose();
                }
            }
        });

        this.mat.dispose();
        Game.scene.remove(this.mesh);

        if (Game.map && Game.map.runesMesh) {
            Game.map.runesMesh.setColorAt(0, Game._darkRuneColor || (Game._darkRuneColor = new THREE.Color(0x111111)));
            Game.map.runesMesh.instanceColor.needsUpdate = true;
        }

        if (this.telegraphMesh) { this.telegraphMesh.visible = false; Game.scene.remove(this.telegraphMesh); }
        if (this.shadowMesh) { this.shadowMesh.visible = false; Game.scene.remove(this.shadowMesh); }
        if (this.auraRingMesh) { this.auraRingMesh.visible = false; Game.scene.remove(this.auraRingMesh); }
        if (this.auraGlow) { this.auraGlow.visible = false; Game.scene.remove(this.auraGlow); }

        Game.addTrauma(2.5);

        const bossCoinTier = Math.max(0, Math.floor((Math.max(5, this.level || Game.floor || 5) - 5) / 5));
        const bossCoins = 20 + bossCoinTier * 10;
        let bossLoot = ['life'];
        for (let i = 0; i < bossCoins; i++) bossLoot.push('coin');
        for (let i = 0; i < bossLoot.length; i++) {
            Game.queueDrop(bossLoot[i], this.x, this.y, 80, true);
        }

        if (UI.showAnnouncer) UI.showAnnouncer(getText('combat.bossVictoryAnnouncer', null, "L'OSCURITÀ SI DIRADA!"), '#fde047');
        Game.bossCountdownDelay = 4.0;
        Game.bossDefeatedTimer = 0;

        // Drop bonus reliquia Leggendaria dal Boss: evento speciale scalato con il piano
        let bossTier = Math.max(0, Math.floor((Math.max(5, this.level) - 5) / 5));
        let bonusRelicChance = Math.min(0.25, 0.10 + bossTier * 0.03);
        if (Math.random() < bonusRelicChance) {
            let availablePool = RelicSystem.allRelics.filter(r => !Game.player.relics.some(pr => pr.id === r.id));
            if (availablePool.length > 0) {
                let targetRarity = RelicSystem.getBossRarity(this.level, 0);
                let extraRelic = RelicSystem.pickRelicFromPool(availablePool, targetRarity, true);
                const dropFloor = Game.floor;

                const _runBossBonusRelic = () => {
                    if ((Game.state === 'PLAYING' || Game.state === 'WARPING_OUT') && Game.floor === dropFloor && Game.player && !Game.player.dead && extraRelic) {
                        extraRelic.apply(Game.player);
                        Game.player.relics.push(extraRelic);
                        if (Game.player.syncRelicVisuals) Game.player.syncRelicVisuals();
                        if (Game.player.updateAppearance) Game.player.updateAppearance();
                        if (typeof DropBanner !== 'undefined') DropBanner.showRelic(extraRelic);
                        const relicCountEl = document.getElementById('relic-screen-count');
                        if (relicCountEl) relicCountEl.innerText = Game.player.relics.length;
                        AudioEngine.playRelicDrop();
                        let bonusParticles = AppSettings.isLow ? 10 : 40;
                        for (let i = 0; i < bonusParticles; i++) Game.getParticle().spawn(this.x, 20, this.y, SharedMat.spriteLevel, 'spark');
                    }
                };
                if (Game.scheduleFloorTimeout) Game.scheduleFloorTimeout(_runBossBonusRelic, 1000);
                else setTimeout(_runBossBonusRelic, 1000);
            }
        }

        for (let i = 0, len = Game.enemies.length; i < len; i++) {
            let e = Game.enemies[i];
            if (!e.isBoss && !e.dead) {
                e._bossCleanupKill = true;
                e.bossRef = null;
                e.takeDamage(999999, 'boss_cleanup', false, false);
            }
        }
        for (let i = 0; i < Game.hazards.length; i++) {
            let h = Game.hazards[i];
            if (h.active && (h.type === 'enemy_fire' || h.type === 'crystal_fire' || h.type === 'crystal_nova_ring' || h.type === 'snake_fire' || h.type === 'enemy_firewall' || h.type === 'arcane_prison')) {
                if (h.type === 'arcane_prison') {
                    h.playerTrapped = false;
                    if (h.prisonCageMesh) h.prisonCageMesh.visible = false;
                    if (Game.player && Game.player.activePrison === h) Game.player.activePrison = null;
                }
                h.active = false;
                h.group.visible = false;
            }
        }
    }
}
