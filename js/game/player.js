const ENTITY_DMG_KIND_COLORS = {
    player_hit: '#ff4444',
    crit: '#fde047',
    burn: '#fb923c',
    totem_red: '#ff6b4a',
    totem_blue: '#38bdf8',
    totem_green: '#4ade80',
    totem_chroma: '#e879f9',
    blocked: '#94a3b8',
    normal: '#ffffff'
};

class Entity {
    constructor(x, y, radius, speed) {
        this.id = Math.random().toString(36).substr(2, 9); this.x = x; this.y = y; this.radius = radius; this.speed = speed;
        this.angle = 0; this.dead = false; this.mesh = new THREE.Group(); this.stats = { hp: 100, maxHp: 100, minDmg: 5, maxDmg: 10 };
        this.mesh.matrixAutoUpdate = false; // OTTIMIZZAZIONE GPU MASSICCIA: Disabilita il calcolo matriciale automatico
        this.flashTimer = 0; this.flashMats = [];
        this.isFlying = false;

        // FIX BOTTLENECK GPU: Condivisione della geometria dell'ombra invece di istanziarne 80 nuove!
        if (!window.GLOBAL_TELEGRAPH_GEO) {
            window.GLOBAL_TELEGRAPH_GEO = new THREE.PlaneGeometry(1, 1);
            window.GLOBAL_TELEGRAPH_GEO.rotateX(-Math.PI / 2);
        }
        this.shadowMesh = new THREE.Mesh(window.GLOBAL_TELEGRAPH_GEO, SharedMat.blobShadow);
        this.shadowMesh.matrixAutoUpdate = false;
        this.shadowMesh.renderOrder = -4;
        this.shadowMesh.visible = false;
        Game.scene.add(this.shadowMesh);

        this.auraRingMesh = new THREE.Mesh(SharedGeo.torus, SharedMat.entAuraRing_blue);
        this.auraRingMesh.rotation.x = -Math.PI / 2;
        this.auraRingMesh.matrixAutoUpdate = false;
        this.auraRingMesh.visible = false;
        Game.scene.add(this.auraRingMesh); // Agganciato alla scena globale per prevenire freeze

        this.auraGlow = new THREE.Mesh(window.GLOBAL_TELEGRAPH_GEO, SharedMat.entAuraGlow_blue);
        this.auraGlow.scale.set(radius * 6, 1, radius * 6);
        this.auraGlow.matrixAutoUpdate = false;
        this.auraGlow.visible = false;
        Game.scene.add(this.auraGlow); // Agganciato alla scena globale per prevenire freeze

        }
        hideAuras() {
        this.auraRingMesh.visible = false;
        this.auraGlow.visible = false;
        this.shadowMesh.visible = false;
        if (this.megaAuraRing) this.megaAuraRing.visible = false;
        if (this.megaAuraGlow) this.megaAuraGlow.visible = false;
        if (this.trapperAuraRing) this.trapperAuraRing.visible = false;
        if (this.trapperAuraGlow) this.trapperAuraGlow.visible = false;
    }

    move(dx, dy, dt) {
        if (!Number.isFinite(dx) || !Number.isFinite(dy) || !Number.isFinite(dt) || dt <= 0) return;
        let isP = (this === Game.player);
        let len = Math.sqrt(dx*dx + dy*dy); if (len > 0) { dx /= len; dy /= len; }
        let totalDist = this.speed * dt;
        if (!Number.isFinite(totalDist) || totalDist <= 0) return;
        let steps = Math.min(24, Math.max(1, Math.ceil(totalDist / 12))); let stepDist = totalDist / steps;
        const r = isP ? Math.max(this.radius * 1.25, 20) : this.radius * 0.8;
        for (let i = 0; i < steps; i++) {
            let newX = this.x + dx * stepDist; let newY = this.y + dy * stepDist;
            if (dx !== 0) {
                let testX = dx > 0 ? newX + r : newX - r;
                let topFree = !Game.map.isSolid(testX, this.y - r, this.isFlying, isP);
                let midFree = !Game.map.isSolid(testX, this.y, this.isFlying, isP);
                let botFree = !Game.map.isSolid(testX, this.y + r, this.isFlying, isP);
                if (topFree && midFree && botFree) {
                    this.x = newX;
                } else if (!isP && midFree && (topFree !== botFree)) {
                    // Corner-sliding per i nemici: scivola via dallo spigolo della fossa senza incastrarsi
                    let slideY = this.y + (topFree ? -1 : 1) * stepDist * 0.75;
                    if (!Game.map.isSolid(this.x, slideY + (topFree ? -r : r), this.isFlying, false)) this.y = slideY;
                }
            }
            if (dy !== 0) {
                let testY = dy > 0 ? newY + r : newY - r;
                let leftFree = !Game.map.isSolid(this.x - r, testY, this.isFlying, isP);
                let midFree = !Game.map.isSolid(this.x, testY, this.isFlying, isP);
                let rightFree = !Game.map.isSolid(this.x + r, testY, this.isFlying, isP);
                if (leftFree && midFree && rightFree) {
                    this.y = newY;
                } else if (!isP && midFree && (leftFree !== rightFree)) {
                    let slideX = this.x + (leftFree ? -1 : 1) * stepDist * 0.75;
                    if (!Game.map.isSolid(slideX + (leftFree ? -r : r), this.y, this.isFlying, false)) this.x = slideX;
                }
            }
        }
        this.mesh.position.set(this.x, this.mesh.position.y, this.y);
        this.mesh.updateMatrix();
    }
    push(nx, ny, dist) {
        if (this.isPursuer) return;
        if (!Number.isFinite(nx) || !Number.isFinite(ny) || !Number.isFinite(dist) || dist <= 0) return;
        let isP = (this === Game.player);
        let steps = Math.min(24, Math.max(1, Math.ceil(dist / 12))); let stepDist = dist / steps;
        const r = isP ? Math.max(this.radius * 1.25, 20) : this.radius * 0.8;
        for (let i = 0; i < steps; i++) {
            let newX = this.x + nx * stepDist; let newY = this.y + ny * stepDist;
            if (nx !== 0) {
                let testX = nx > 0 ? newX + r : newX - r;
                if (!Game.map.isSolid(testX, this.y - r, this.isFlying, isP) &&
                    !Game.map.isSolid(testX, this.y, this.isFlying, isP) &&
                    !Game.map.isSolid(testX, this.y + r, this.isFlying, isP)) {
                    this.x = newX;
                }
            }
            if (ny !== 0) {
                let testY = ny > 0 ? newY + r : newY - r;
                if (!Game.map.isSolid(this.x - r, testY, this.isFlying, isP) &&
                    !Game.map.isSolid(this.x, testY, this.isFlying, isP) &&
                    !Game.map.isSolid(this.x + r, testY, this.isFlying, isP)) {
                    this.y = newY;
                }
            }
        }
        this.mesh.position.set(this.x, this.mesh.position.y, this.y);
        this.mesh.updateMatrix();
    }
    takeDamage(amount, source, isCrit = false, dmgKind = null) {
        if (this.dead) return; this.stats.hp -= amount;
        const wasShieldBlocked = !!this._shieldClang;

        if (source === Game.player) {
            if (this._shieldClang) {
                AudioEngine.playHit('shield_clang');
                this._shieldClang = false;
                Haptics.vibrate(8);
            } else {
                AudioEngine.playHit(isCrit ? 'crit' : 'enemy');
                Haptics.vibrate(isCrit ? [20, 10, 20] : 15);
            }
        }

        if (isCrit && source === Game.player) {
            Game.addTrauma(0.5); Game.addCombo();
            if (!isTouchDevice) Game._crosshairCritTimer = 0.14;
        } else if (source === Game.player) {
            Game.addCombo();
        }

        if (AppSettings.damageNumbers) {
            const isPlayerTarget = (this === Game.player);
            let resolvedKind = dmgKind;
            if (!resolvedKind) {
                if (isPlayerTarget) resolvedKind = 'player_hit';
                else if (source === 'solar_burn' || source === 'hazard') resolvedKind = 'burn';
                else if (wasShieldBlocked && !isCrit) resolvedKind = 'blocked';
                else if (isCrit) resolvedKind = 'crit';
                else resolvedKind = 'normal';
            }
            const textColor = isCrit ? '#fde047' : (ENTITY_DMG_KIND_COLORS[resolvedKind] || '#ffffff');
            const baseSize = isCrit ? 28 : (resolvedKind === 'player_hit' ? 24 : (resolvedKind === 'burn' || resolvedKind === 'blocked' ? 17 : 20));
            const stackKey = isCrit ? 'crit' : resolvedKind;

            let foundText = (this._activeDmgText && this._activeDmgText.active && this._activeDmgText.targetId === this.id && this._activeDmgText.dmgKind === stackKey)
                ? this._activeDmgText
                : null;
            if (foundText) {
                foundText.accumulated += amount;
                foundText.text = (isPlayerTarget ? '-' : '') + MathUtils.formatDmg(foundText.accumulated);
                foundText.life = foundText.maxLife;
                foundText.vy = isCrit || foundText.isCrit ? 55 : 28;
                foundText.scalePop = 1.45;
                foundText.color = textColor;
                if (isCrit) foundText.isCrit = true;
                foundText.size = Math.min(foundText.size + 3, 44);
            } else {
                let ft = Game.getFloatingText();
                const label = (isPlayerTarget ? '-' : '') + MathUtils.formatDmg(amount);
                ft.spawn(this.x, this.y, label, textColor, baseSize, isCrit);
                ft.targetId = this.id;
                ft.accumulated = amount;
                ft.dmgKind = stackKey;
                this._activeDmgText = ft;
            }
        }

       let pCount = AppSettings.isLow ? (isCrit ? 2 : 1) : (isCrit ? (AppSettings.useMobileLimits ? 4 : (AppSettings.isDesktopUltra ? 16 : 8)) : (AppSettings.useMobileLimits ? 2 : (AppSettings.isDesktopUltra ? 8 : 4)));
        for(let i=0; i<pCount; i++) Game.getParticle().spawn(this.x, 20, this.y, SharedMat.spriteBlood, 'blood');

        if (source === Game.player) {
            let impactAngle = Math.atan2(this.y - Game.player.y, this.x - Game.player.x);

            let sparkMat = SharedMat.spriteWhite;
            if (Game.ultimateActive) sparkMat = SharedMat.spritePurple || SharedMat.spritePink;
            else if (Game.player.essence === 'red') sparkMat = SharedMat.spriteRed;
            else if (Game.player.essence === 'blue') sparkMat = SharedMat.spriteBlue;
            else if (Game.player.essence === 'green') sparkMat = SharedMat.spriteGreen;

            let sparkCount = AppSettings.isLow ? 2 : (isCrit ? 6 : 3);
            for(let i=0; i<sparkCount; i++) {
                let spread = impactAngle + MathUtils.randomRange(-0.4, 0.4);
                let p = Game.getParticle();
                p.spawn(this.x, 20, this.y, sparkMat, 'spark');

                let spd = MathUtils.randomRange(300, 650);
                p.vx = Math.cos(spread) * spd;
                p.vz = Math.sin(spread) * spd;
                p.vy = MathUtils.randomRange(80, 200);
                p.baseSize = MathUtils.randomRange(22, 35);
                p.life = MathUtils.randomRange(0.2, 0.45);
                p.maxLife = p.life;
            }
        }

        this.flashTimer = (this === Game.player) ? 0.1 : 0.08;
        this.hitSquashTimer = 0.15;
        let flashHex = 0xcccccc;
        let flashInt = 0.42;
        if (this === Game.player) {
            flashHex = 0xff3333;
            flashInt = 0.55;
        } else if (isCrit) {
            flashHex = 0xfff0c2;
            flashInt = 0.55;
        } else if (source === 'solar_burn' || source === 'hazard') {
            flashHex = 0xff4422;
            flashInt = 0.42;
        } else if (source === Game.player) {
            if (Game.ultimateActive) { flashHex = 0xc084fc; flashInt = 0.46; }
            else if (Game.player && Game.player.essence === 'red') { flashHex = 0xff3b22; flashInt = 0.42; }
            else if (Game.player && Game.player.essence === 'blue') { flashHex = 0x38bdf8; flashInt = 0.42; }
            else if (Game.player && Game.player.essence === 'green') { flashHex = 0x22c55e; flashInt = 0.36; }
        }
        for (let i = 0; i < this.flashMats.length; i++) {
            this.flashMats[i].emissive.setHex(flashHex);
            if (this !== Game.player) {
                this.flashMats[i].emissiveIntensity = this.isGolden ? Math.max(1.65, flashInt) : flashInt;
            } else if (this.flashMats[i].emissiveIntensity !== undefined) {
                this.flashMats[i].emissiveIntensity = Math.max(this.flashMats[i].emissiveIntensity, 0.55);
            }
        }
        if (this.stats.hp <= 0) {
            this.stats.hp = 0;
            this.dead = true;

            if (this !== Game.player && Game.player && !Game.player.dead && Game.player.modifiers.bloodthirst && !this._bossCleanupKill && !this.isEssencePod && this.type !== 'crystal' && this.type !== 'crate' && this.type !== 'urn') {
                let p = Game.player;
                if (!p._lastBloodHealTime || Game.playTime - p._lastBloodHealTime >= 0.5) {
                    p._lastBloodHealTime = Game.playTime;
                    p._bloodHaloPulse = 0.30;
                    let heal = p.stats.maxHp * 0.015 * Game.getHealScale();
                    let maxBloodShield = p.stats.maxHp * 0.15;
                    let missingHp = p.stats.maxHp - p.stats.hp;
                    if (missingHp > 0) {
                        let actualHeal = Math.min(missingHp, heal);
                        p.stats.hp += actualHeal;
                        let overflow = heal - actualHeal;
                        if (overflow > 0 && (p.tempHp || 0) < maxBloodShield) {
                            p.tempHp = Math.min(maxBloodShield, (p.tempHp || 0) + overflow);
                            p.glacialShieldMesh.material.color.setHex(0xff1133);
                            p.glacialShieldMesh.visible = true;
                        }
                    } else if ((p.tempHp || 0) < maxBloodShield) {
                        p.tempHp = Math.min(maxBloodShield, (p.tempHp || 0) + heal);
                        p.glacialShieldMesh.material.color.setHex(0xff1133);
                        p.glacialShieldMesh.visible = true;
                    }
                }
            }
        }
    }
    updateFlash(dt) {
       if (this.flashTimer > 0) {
            this.flashTimer -= dt;
            if (this.flashTimer <= 0) {
                if (this === Game.player) {
                    this.updateAppearance();
                } else {
                    const isCustF = !!(this.mat && this.mat.map && this.mat.map._isCustomAtlas);
                    let baseEmissive = this.isPursuer ? 0x7a0822 : (this.isGolden ? 0xffaa00 : (this.isBerserk ? 0xcc1100 : (this.isMegaElite ? (this.type === 'ring_walker' ? 0x3a0412 : 0x550014) : (this.isElite ? (this.type === 'ring_walker' ? 0x220406 : 0x380000) : (this.type === 'goblin' ? (isCustF ? 0x000000 : 0xff2200) : ((this.type === 'slime' || this.type === 'slime_mini') ? (isCustF ? 0x000000 : (this.type === 'slime' ? 0xaa00ff : 0xcc33ff)) : 0x000000))))));
                    let baseIntensity = this.isPursuer ? 0.62 : (this.isGolden ? 1.65 : (this.isBerserk ? 0.55 : (this.isMegaElite ? (this.type === 'ring_walker' ? 0.45 : 0.65) : (this.isElite ? (this.type === 'ring_walker' ? 0.35 : 0.50) : (this.type === 'goblin' ? (isCustF ? 0.0 : 0.75) : ((this.type === 'slime' || this.type === 'slime_mini') ? (isCustF ? 0.0 : 0.35) : 0.0))))));
                    for (let i = 0; i < this.flashMats.length; i++) {
                        this.flashMats[i].emissive.setHex(baseEmissive);
                        this.flashMats[i].emissiveIntensity = baseIntensity;
                    }
                }
            }
        }
        // Squash & Stretch + Rinculo Fisico all'indietro sui danni (preserva l'ingrandimento del Fire Demon)
        let chargeMult = this.demonChargeScale || 1.0;
        if (this.hitSquashTimer > 0) {
            this.hitSquashTimer -= dt;
            if (this.type !== 'crystal' && this.type !== 'slime' && this.type !== 'slime_mini') {
                let visualScale = (this.isMegaElite ? 2.15 : (this.isElite ? 1.65 : 1.0)) * chargeMult;
                let squash = 1.0 + (this.hitSquashTimer * 1.8);
                let stretch = 1.0 - (this.hitSquashTimer * 1.2);
                this.mesh.scale.set(visualScale * squash, visualScale * stretch, visualScale * squash);
                if (this !== Game.player && this.state !== 'leaping') {
                    this.mesh.rotation.x = -this.hitSquashTimer * 2.5;
                }
            }
        } else if (this.type !== 'crystal' && this.type !== 'slime' && this.type !== 'slime_mini') {
            let visualScale = (this.isMegaElite ? 2.15 : (this.isElite ? 1.65 : 1.0)) * chargeMult;
            this.mesh.scale.setScalar(visualScale);
            if (this !== Game.player && this.state !== 'leaping' && this.type !== 'goblin') {
                this.mesh.rotation.x = 0;
            }
        }
    }
}

const SKIN_WALK_PROFILES = {
    // Passi con contatto a terra visibile: zero levitazione sulle 6 skin terrestri (solo void_walker levita)
    dark_mage:          { freq: 9.6,  stepHeight: 3.6, arcPow: 0.90, waddleRoll: 0.095, hipShift: 1.05, squash: 0.050, pitch: 0.15, nodPitch: 0.030, strafeRoll: 0.13, yawStep: 0.075, headBob: 0.42, headLag: 0.35, swingX: 1.75, swingY: 1.25, swingZ: 0.65, swingRz: 0.095 },
    astral_arcanist:    { freq: 9.0,  stepHeight: 3.2, arcPow: 0.95, waddleRoll: 0.082, hipShift: 0.90, squash: 0.044, pitch: 0.13, nodPitch: 0.025, strafeRoll: 0.14, yawStep: 0.065, headBob: 0.34, headLag: 0.40, swingX: 1.45, swingY: 1.05, swingZ: 0.55, swingRz: 0.078 },
    emerald_warden:     { freq: 10.6, stepHeight: 4.0, arcPow: 0.85, waddleRoll: 0.100, hipShift: 1.10, squash: 0.052, pitch: 0.19, nodPitch: 0.035, strafeRoll: 0.15, yawStep: 0.095, headBob: 0.44, headLag: 0.30, swingX: 1.05, swingY: 1.00, swingZ: 1.50, swingRz: 0.055 },
    crimson_inquisitor: { freq: 8.0,  stepHeight: 3.1, arcPow: 1.05, waddleRoll: 0.110, hipShift: 1.25, squash: 0.062, pitch: 0.14, nodPitch: 0.040, strafeRoll: 0.10, yawStep: 0.085, headBob: 0.36, headLag: 0.42, swingX: 0.95, swingY: 1.35, swingZ: 0.95, swingRz: 0.055 },
    solar_archon:       { freq: 8.6,  stepHeight: 3.3, arcPow: 0.95, waddleRoll: 0.080, hipShift: 0.90, squash: 0.045, pitch: 0.13, nodPitch: 0.025, strafeRoll: 0.13, yawStep: 0.068, headBob: 0.32, headLag: 0.38, swingX: 1.10, swingY: 0.95, swingZ: 0.85, swingRz: 0.055 },
    cyber_phantom:      { freq: 11.4, stepHeight: 3.0, arcPow: 0.88, waddleRoll: 0.075, hipShift: 0.85, squash: 0.042, pitch: 0.22, nodPitch: 0.025, strafeRoll: 0.18, yawStep: 0.055, headBob: 0.24, headLag: 0.25, swingX: 0.45, swingY: 0.55, swingZ: 0.65, swingRz: 0.022 }
};

class Player extends Entity {
    constructor(x, y) {

        super(x, y, 16, 175); this.baseSpeed = 175; this.level = 1; this.xp = 0; this.xpNeeded = 240; this.tempHp = 0;
        this.attackTimer = 0; this.baseAttackSpeed = 2.8; this.isAttacking = false; this.attackSwing = 0;
        this.dashTimer = 0; this.isDashing = false; this.dashCooldown = 0;
        this.dashCharges = 1;
        this._dashHitIds = new Set();
        this._windKillWindowTimer = 0;
        this._windRefundTextCd = 0;
        this._guardianShieldCdRefund = 0;
        this._guardianAbsorbIcd = 0;
        this._guardianSlowTick = 0;
        this.walkPhase = 0; this.idlePhase = 0; this.moveBlend = 0;
        this._groundY = 0; this._stepEffects = []; this._dashColors = []; this._cachedRestPose = null;
       this.stats = { hp: 100, maxHp: 100, minDmg: 8, maxDmg: 15 };
        this.baseStats = { maxHp: 100, minDmg: 8, maxDmg: 15 };

        // FIX: Nel constructor l'array deve essere creato da zero con []!
        this.essenceList = [];
        this.essence = null; this.essenceTimer = 0; this.overdrive = false; this.invincibilityTimer = 0; this.relics = [];
        this.activeShieldTimer = 0;
        this.activeShieldCooldown = 0;
        this.totemCooldown = 0;
        this.baseTotemCooldown = 6.0;
        this.shieldAbsorbed = 0;
        this.shockSpeedTimer = 0;
        this.chaosHoTTimer = 0;
        this.chaosHoTAmount = 0;
        this.chaosHoTTickTimer = 0;
        this.dashSpeedTimer = 0;
        this.dashResistTimer = 0;
        this.prismaticBuffTimer = 0;
        this.shortBuffs = { atkSpeed: 0, movSpeed: 0, regen: 0 };
        this.coinSpeedTimer = 0;
        this.coinSpeedStacks = 0;
        this.shieldCounterTimer = 0;
        this._parryInternalCd = 0;
        this._ironSkinCd = 0;
        this._tutMercyUsed = false;
        this._inputBuffer = { dash: 0, shield: 0, totem: 0 };

        this.modifiers = {
            critChance: 0.10, bonusCritChance: 0, dmgMult: 1.0, speedMult: 1.0, atkSpeedMult: 1.0, bonusAtkSpeed: 0, dashCooldownMult: 1.0, vampirismMaxHp: 0,
            fireTrail: false, fireTrailDebuff: false, ascensionDurationAdd: 0, dmgTakenMult: 1.0, xpMult: 1.0, healDropMult: 1.0,
            executioner: false, shieldActive: false, shieldConsumed: false, essenceDurationMult: 1.0, critDmgMult: 1.5,
            comboStep: 1, comboDecayAdd: 0, comboDecayRate: 1.0, keepEssenceOnCombo: false, pickupRadiusMult: 1.0,
            passiveUltCharge: false, noHealDrops: false, noMaxHpLevelUp: false, bloodthirst: false, bloodthirstCount: 0, flowMastery: false,
            timeSinceLastHit: 0, explosiveShield: false, shieldDurationAdd: 0, dashCritsEnabled: false, dashCritsStacks: 0, dashLightning: false,

           critGold: false, critGoldChance: 0.30, critGoldCd: 1.0, lowHpAtkSpeed: false, lowHpAtkSpeedBonus: 0, lowHpDmgRed: false, lowHpDmgRedBonus: 0, dashInvul: false, outOfCombatRegen: false, essenceSpeedStacks: false, levelUpNova: false, openerDmg: false, openerDmgBonus: 0, miserPact: false, dashSpeedBuff: false, dashResist: false,
           seismicShield: false, ultDurationPerKill: false, ultKillCount: 0, twinKinetic: false, coinMagnet: false, shieldAtkSpeedBonus: 0, healEfficiencyBonus: 0,
           shatterImpact: false, pierceMastery: false, focusShatter: false, vitalPoint: false, lethalEcho: false, furyCapstone: false,
           kineticReturn: false, rapidTrigger: false, carpetFire: false, permafrostMastery: false, tempoCapstone: false,
           treeArmor: 0, entryBarrier: false, phoenixShield: false, phoenixArmor: false, bulwarkCapstone: false,
           ionBattery: false, homicidalFrenzy: false, atkSpeedPenalty: 1.0, ultDurationPenalty: 1.0, janusMirror: false, kineticEcho: false,
           bonusMaxTotems: 0, totemWaveSpeedMult: 0, totemDmgMult: 1.0, totemRadiusMult: 1.0, totemCooldownMult: 1.0, totemDurationMult: 1.0,
           totemWaveUltCharge: false, totemBaptism: false, totemInstantWave: false, totemSentinel: false, prismaticSurgeBoost: false, totemActiveBonus: 0, totemWeaponDmgBonus: 0, totemSovereignty: false,
           monolithTether: false, prismaticHeart: false, runicOrbs: false, esotericImpact: false,
           tempoStormDirect: false, killHealEvery10: false, ironSkinCap: false, colossusActive: false,
           furyApex: false, tempoStorm: false, arcaneNexus: false, ultChargeBonus: 0,
           globalCdrMult: 1.0, ccDmgBonus: 0, totemVulnBonus: 0, essenceActiveDmgBonus: 0,
           pathGuardian: false, pathWind: false, pathBlade: false, pathSummoner: false, pathHunter: false,
           dashMaxCharges: 1, shieldCooldownMult: 1.0, weaponBaseDmgMult: 1.0
        };

        this.modelParts = ModelFactory.buildPlayer(
            applyCharacterShader(new THREE.MeshStandardMaterial({
                color: 0x555555,
                roughness: 0.7,
                metalness: 0.1,
                map: PcUltraGraphics.getCharTex(),
                bumpMap: (!isTouchDevice || !AppSettings.isLow) ? PcUltraGraphics.getCharTex() : null,
                bumpScale: 0.08
            }), 0.56),
            new THREE.MeshPhongMaterial({color: 0xffff00, emissive: 0xffff00})
        );
        this.mesh = this.modelParts.group; this.staffGemMat = this.modelParts.staffGem.material;
        this._origHatMat = this.staffGemMat;
        this._tmpHatOffset = new THREE.Vector3();

       // Esclude le parti dell'arma dal generare ombre su se stesse così la PointLight sulla punta proietta ombre pulite a 360°
        if (this.modelParts.staff) this.modelParts.staff.castShadow = false;
        if (this.modelParts.staffGem) this.modelParts.staffGem.castShadow = false;
        if (this.modelParts.halo) this.modelParts.halo.castShadow = false;

        let lightRadius = AppSettings.playerLightRadius;
        // Luce sulla punta dell'arma con decay 2.0 per non sovraesporre mai il giocatore o il pavimento
        this.light = new THREE.PointLight(0xffcc44, 2.4, lightRadius, 2.0);
        this.light.position.set(12, 34, 16);

        this.mesh.add(this.light); this.mesh.position.set(this.x, 0, this.y); Game.scene.add(this.mesh);
        this.mesh.traverse(c => { if(c.material && c.material.emissive && c !== this.modelParts.staffGem && c !== this.modelParts.halo && c !== this.modelParts.accentMesh && c !== this.modelParts.headAccentMesh && c !== this.modelParts.hatBandMesh) this.flashMats.push(c.material); });

        this.shieldMesh = new THREE.Mesh(
            SharedGeo.icosahedron,
            new THREE.MeshBasicMaterial({ color: 0x00DDFF, wireframe: true, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false })
        );
        this.shieldMesh.scale.set(30, 30, 30);
        this.shieldMesh.position.y = 14;
        this.shieldMesh.visible = false;

        this.shieldCoreMat = new THREE.MeshBasicMaterial({
            color: 0x00DDFF, transparent: true, opacity: 0.24, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false
        });
        let shieldCore = new THREE.Mesh(SharedGeo.icosahedron, this.shieldCoreMat);
        shieldCore.scale.setScalar(0.92);
        this.shieldMesh.add(shieldCore);

        this.shieldGyroRing = null;

        this.shieldHaloMat = new THREE.SpriteMaterial({
            map: GLOW_TEX, color: 0x00DDFF, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false
        });
        let shieldHalo = new THREE.Sprite(this.shieldHaloMat);
        shieldHalo.scale.set(2.8, 2.8, 1);
        this.shieldMesh.add(shieldHalo);

        this.mesh.add(this.shieldMesh);

        this.shieldFloorMat = new THREE.MeshBasicMaterial({
            color: 0x00DDFF, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false
        });
        this.shieldFloorRing = new THREE.Mesh(SharedGeo.auraRing, this.shieldFloorMat);
        this.shieldFloorRing.rotation.x = -Math.PI / 2;
        this.shieldFloorRing.position.y = 1.2;
        this.shieldFloorRing.scale.set(34, 34, 1);
        this.shieldFloorRing.visible = false;
        this.mesh.add(this.shieldFloorRing);

        // Anello arcano leggero ai piedi del giocatore + arco direzionale di mira (1 sola draw call)
        this.footAnchorMat = new THREE.MeshBasicMaterial({
            color: 0x7dd3fc,
            transparent: true,
            opacity: 0.44,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        });
        this.footAnchorMat.customProgramCacheKey = () => 'player_foot_anchor_v1';
        this.footAnchorMat.onBeforeCompile = (shader) => {
            shader.uniforms.uTime = (typeof InteractiveGrassSystem !== 'undefined' && InteractiveGrassSystem.uniforms)
                ? InteractiveGrassSystem.uniforms.uTime
                : { value: 0.0 };
            shader.vertexShader = `
                varying vec2 vFootUv;
            ` + shader.vertexShader.replace(
                '#include <begin_vertex>',
                `
                #include <begin_vertex>
                vFootUv = uv;
                `
            );
            shader.fragmentShader = `
                uniform float uTime;
                varying vec2 vFootUv;
            ` + shader.fragmentShader.replace(
                '#include <color_fragment>',
                `
                #include <color_fragment>
                vec2 p = vFootUv * 2.0 - 1.0;
                float r = length(p);
                float ring = smoothstep(0.64, 0.71, r) * (1.0 - smoothstep(0.73, 0.80, r));
                float softInner = smoothstep(0.45, 0.72, r) * (1.0 - smoothstep(0.72, 0.90, r)) * 0.24;
                float fwd = -p.y / max(r, 0.0001);
                float aimArc = smoothstep(0.76, 0.95, fwd) * smoothstep(0.76, 0.84, r) * (1.0 - smoothstep(0.88, 0.96, r));
                float pulse = 0.88 + 0.12 * sin(uTime * 3.8);
                float a = (ring * 0.78 + softInner + aimArc * 1.05) * pulse;
                diffuseColor.a *= clamp(a, 0.0, 1.0);
                `
            );
        };
        this.footAnchorRing = new THREE.Mesh(window.GLOBAL_TELEGRAPH_GEO, this.footAnchorMat);
        this.footAnchorRing.position.y = 0.95;
        this.footAnchorRing.scale.set(42, 1, 42);
        this.footAnchorRing.renderOrder = -2;
        this.mesh.add(this.footAnchorRing);

        this.glacialShieldMesh = new THREE.Mesh(SharedGeo.sphere, new THREE.MeshBasicMaterial({
            color: 0x00ffaa,
            transparent: true,
            opacity: 0.4,
            side: THREE.DoubleSide
        }));
        this.glacialShieldMesh.scale.set(30, 30, 30);
        this.glacialShieldMesh.position.y = 12;
        this.glacialShieldMesh.visible = false;
        this.mesh.add(this.glacialShieldMesh);

        this.fakeBloom = new THREE.Sprite(SharedMat.spriteWhite.clone());
        this.fakeBloom.scale.set(22, 22, 1);
        this.fakeBloom.position.set(0, 0, 0);
        this.modelParts.staffGem.add(this.fakeBloom);

        this.weaponCoreBloom = new THREE.Sprite(SharedMat.spriteWhite.clone());
        this.weaponCoreBloom.scale.set(9, 9, 1);
        this.weaponCoreBloom.position.set(0, 0, 0);
        this.modelParts.staffGem.add(this.weaponCoreBloom);

        this.shadowMesh.scale.set(32, 1, 32);
        this.shadowMesh.visible = AppSettings.showContactShadows;

        this.deadBody = new THREE.Mesh(this.modelParts.body.geometry, this.modelParts.body.material);
        this.deadBody.matrixAutoUpdate = false;

        this.deadHead = new THREE.Mesh(this.modelParts.head.geometry, this.modelParts.head.material);
        this.deadHead.matrixAutoUpdate = false;
        this.deadHeadAccent = new THREE.Mesh(this.modelParts.headAccentMesh.geometry, this.staffGemMat);
        this.deadHeadAccent.visible = false;
        this.deadHeadBand = new THREE.Mesh(SharedGeo.box, this.modelParts.scarf.material);
        this.deadHeadBand.visible = false;
        this.deadHead.add(this.deadHeadAccent, this.deadHeadBand);

        this.deadHat = new THREE.Group();
        this.deadHat.matrixAutoUpdate = false;
        this.deadHatMesh = new THREE.Mesh(this.modelParts.headAccentMesh.geometry, this.modelParts.body.material);
        this.deadHatBandMesh = new THREE.Mesh(SharedGeo.box, this.modelParts.scarf.material);
        this.deadHatBandMesh.visible = false;
        this.deadHat.add(this.deadHatMesh, this.deadHatBandMesh);

        this.deadWeapon = this.modelParts.weaponGroup.clone();
        this.deadWeapon.matrixAutoUpdate = false;

        this.deadBody.visible = false; this.deadHead.visible = false; this.deadHat.visible = false; this.deadWeapon.visible = false;
        Game.scene.add(this.deadBody); Game.scene.add(this.deadHead); Game.scene.add(this.deadHat); Game.scene.add(this.deadWeapon);

        this.deadHatPart = { mesh: this.deadHat, original: this.modelParts.head, isHat: true, hatOffset: new THREE.Vector3(), vx: 0, vy: 0, vz: 0, rx: 0, rz: 0, floorY: 4.5 };
        this.deadPhysicsParts = [
            { mesh: this.deadBody, original: this.modelParts.body, vx: 0, vy: 0, vz: 0, rx: 0, rz: 0, floorY: 2 },
            { mesh: this.deadHead, original: this.modelParts.head, vx: 0, vy: 0, vz: 0, rx: 0, rz: 0, floorY: 2 },
            this.deadHatPart,
            { mesh: this.deadWeapon, original: this.modelParts.weaponGroup, vx: 0, vy: 0, vz: 0, rx: 0, rz: 0, floorY: 2 }
        ];

        this.dashGhosts = [];
        this._ghostSpawnTimer = 0;
        this._ghostIdx = 0;
        for (let i = 0; i < 4; i++) {
            let gMat = new THREE.MeshBasicMaterial({ color: 0xffdd22, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
            let gMesh = new THREE.Mesh(this.modelParts.body.geometry, gMat);
            gMesh.matrixAutoUpdate = false;
            gMesh.visible = false;
            Game.scene.add(gMesh);
            this.dashGhosts.push({ mesh: gMesh, mat: gMat, life: 0 });
        }

        this.janusClones = [];
        for (let i = 0; i < 2; i++) {
            this.janusClones.push(this._createSpectralCloneSlot(0x38bdf8, false));
        }
        this.kineticEchoes = [];
        for (let i = 0; i < 3; i++) {
            this.kineticEchoes.push(this._createSpectralCloneSlot(0x2dd4bf, true));
        }
        this.runicOrbs = [];
        for (let i = 0; i < 2; i++) {
            this.runicOrbs.push(this._createRunicOrbSlot(i));
        }

        if (!SharedMat.purpleCrystal) {
            SharedMat.purpleCrystal = new THREE.MeshStandardMaterial({
                color: 0xf3e8ff, emissive: 0xa855f7, emissiveIntensity: 2.2, metalness: 0.9, roughness: 0.1
            });
            if (typeof SharedMatSet !== 'undefined') SharedMatSet.add(SharedMat.purpleCrystal);
        }
        this.overheadCrystal = new THREE.Group();
        this.overheadCrystal.matrixAutoUpdate = false;

        let ohCore = new THREE.Mesh(SharedGeo.icosahedron, SharedMat.purpleCrystal);
        ohCore.scale.set(8.5, 14.5, 8.5);
        ohCore.matrixAutoUpdate = false; ohCore.updateMatrix();

        let ohRing = new THREE.Mesh(SharedGeo.torus, SharedMat.auraCorruptedRing);
        ohRing.scale.set(13.5, 13.5, 2.5);
        ohRing.rotation.x = Math.PI / 3;
        ohRing.matrixAutoUpdate = false; ohRing.updateMatrix();

        let ohGlow = new THREE.Sprite(SharedMat.spritePink);
        ohGlow.scale.set(48, 48, 1);
        ohGlow.matrixAutoUpdate = false; ohGlow.updateMatrix();

        this.overheadCrystal.add(ohCore, ohRing, ohGlow);
        this.overheadCrystal.position.set(0, 50, 0);
        this.overheadCrystal.updateMatrix();
        this.overheadCrystal.visible = false;
        this.overheadCrystalTimer = 0;
        this.mesh.add(this.overheadCrystal);

        this.relicPetsContainer = new THREE.Group();
        this.mesh.add(this.relicPetsContainer);
        this.relicPetMeshes = {};
        this.activePetList = [];
        this._buildRelicPetModels();
        this.syncRelicVisuals();

        this.applySkin();
    }

    _buildRelicPetModels() {
        let grimoire = ModelFactory.buildRelicPet('pet_grimoire');
        grimoire.visible = false;

        let skull = ModelFactory.buildRelicPet('pet_skull');
        skull.visible = false;

        let box = ModelFactory.buildRelicPet('pet_box');
        box.visible = false;

        let wisp = ModelFactory.buildRelicPet('pet_wisp');
        wisp.visible = false;

        this.relicPetMeshes = { grimoire, skull, box, wisp };
        this.relicPetsContainer.add(grimoire, skull, box, wisp);

        if (!window._bloodHaloAssets) {
            const ringGeo = new THREE.TorusGeometry(7.8, 0.85, 8, 28);
            ringGeo.rotateX(Math.PI / 2);
            ringGeo._isGlobalCached = true;

            const ringMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
            ringMat._isGlobalCached = true;
            ringMat.customProgramCacheKey = () => 'blood_halo_ring_v1';
            ringMat.onBeforeCompile = (shader) => {
                shader.uniforms.uTime = InteractiveGrassSystem.uniforms.uTime;
                shader.vertexShader = `
                    uniform float uTime;
                    varying vec2 vRingUv;
                ` + shader.vertexShader.replace(
                    '#include <begin_vertex>',
                    `
                    #include <begin_vertex>
                    vRingUv = uv;
                    float rAng = uv.x * 6.2831853;
                    transformed.y += sin(rAng * 5.0 - uTime * 8.0) * 0.28;
                    `
                );
                shader.fragmentShader = `
                    uniform float uTime;
                    varying vec2 vRingUv;
                ` + shader.fragmentShader.replace(
                    '#include <color_fragment>',
                    `
                    #include <color_fragment>
                    float rAng = vRingUv.x * 6.2831853;
                    float pulse = 0.5 + 0.5 * sin(rAng * 6.0 - uTime * 9.0 + cos(rAng * 3.0 + uTime * 5.0));
                    vec3 darkCrimson = vec3(0.75, 0.03, 0.04);
                    vec3 moltenGold  = vec3(1.0, 0.72, 0.20);
                    diffuseColor.rgb = mix(darkCrimson, moltenGold, pow(pulse, 1.4));
                    `
                );
            };

            const flameGeo = new THREE.CylinderGeometry(7.0, 8.1, 8.2, 28, 4, true);
            flameGeo.translate(0, 3.6, 0);
            flameGeo._isGlobalCached = true;

            const flameMat = new THREE.MeshBasicMaterial({
                color: 0xffffff,
                transparent: true,
                blending: THREE.AdditiveBlending,
                depthWrite: false,
                side: THREE.DoubleSide
            });
            flameMat._isGlobalCached = true;
            flameMat.customProgramCacheKey = () => 'blood_halo_flame_v1';
            flameMat.onBeforeCompile = (shader) => {
                shader.uniforms.uTime = InteractiveGrassSystem.uniforms.uTime;
                shader.vertexShader = `
                    uniform float uTime;
                    varying vec2 vFlameUv;
                ` + shader.vertexShader.replace(
                    '#include <begin_vertex>',
                    `
                    #include <begin_vertex>
                    vFlameUv = uv;
                    float fAng = uv.x * 6.2831853;
                    float sway = sin(fAng * 7.0 + uTime * 9.5) * 0.6 + cos(fAng * 13.0 - uTime * 12.0) * 0.4;
                    transformed.xz *= 1.0 + sway * 0.11 * uv.y;
                    `
                );
                shader.fragmentShader = `
                    uniform float uTime;
                    varying vec2 vFlameUv;
                ` + shader.fragmentShader.replace(
                    '#include <color_fragment>',
                    `
                    #include <color_fragment>
                    float ang = vFlameUv.x * 6.2831853;
                    float h = vFlameUv.y;
                    float n1 = sin(ang * 8.0 - uTime * 6.8 + sin(h * 5.0 - uTime * 10.5) * 1.4);
                    float n2 = cos(ang * 13.0 + uTime * 8.4 - cos(h * 6.0 - uTime * 12.5) * 1.2);
                    float n3 = sin(ang * 21.0 - uTime * 11.5 + h * 8.0);
                    float flameNoise = clamp(0.5 + 0.26 * n1 + 0.16 * n2 + 0.08 * n3, 0.0, 1.0);

                    float tongueH = 0.30 + pow(flameNoise, 1.30) * 0.70;
                    float alpha = smoothstep(tongueH, tongueH * 0.16, h) * smoothstep(0.0, 0.10, h);

                    float heat = clamp((1.0 - h / max(0.05, tongueH)) * 0.85 + flameNoise * 0.22, 0.0, 1.0);
                    vec3 bloodRed   = vec3(0.82, 0.02, 0.06);
                    vec3 fireOrange = vec3(1.0, 0.30, 0.02);
                    vec3 hotCore    = vec3(1.0, 0.86, 0.32);
                    vec3 col = mix(bloodRed, fireOrange, smoothstep(0.16, 0.60, heat));
                    col = mix(col, hotCore, smoothstep(0.68, 0.96, heat));

                    diffuseColor = vec4(col, alpha * 0.92);
                    `
                );
            };

            if (typeof SharedMatSet !== 'undefined') {
                SharedMatSet.add(ringMat);
                SharedMatSet.add(flameMat);
            }
            window._bloodHaloAssets = { ringGeo, ringMat, flameGeo, flameMat };
        }

        this.bloodHaloGroup = new THREE.Group();
        this.bloodHaloGroup.position.set(0, 12.2, 0);

        let haloRing = new THREE.Mesh(window._bloodHaloAssets.ringGeo, window._bloodHaloAssets.ringMat);
        let haloFlames = new THREE.Mesh(window._bloodHaloAssets.flameGeo, window._bloodHaloAssets.flameMat);
        let haloGlow = new THREE.Sprite(SharedMat.spriteRed);
        haloGlow.scale.set(28, 15, 1);
        haloGlow.position.set(0, 1.8, 0);

        haloRing.castShadow = false; haloRing.receiveShadow = false;
        haloFlames.castShadow = false; haloFlames.receiveShadow = false;

        this.bloodHaloGroup.add(haloRing, haloFlames, haloGlow);
        this.bloodHaloGroup.visible = false;
        if (this.modelParts && this.modelParts.head) {
            this.modelParts.head.add(this.bloodHaloGroup);
        } else {
            this.bloodHaloGroup.position.set(0, 41, 0);
            this.mesh.add(this.bloodHaloGroup);
        }
    }

    syncRelicVisuals() {
        if (!this.relicPetMeshes) return;
        this.activePetList.length = 0;
        let m = this.modifiers;

        this.relicPetMeshes.grimoire.visible = !!m.keepEssenceOnCombo;
        if (m.keepEssenceOnCombo) this.activePetList.push(this.relicPetMeshes.grimoire);

        this.relicPetMeshes.skull.visible = !!m.homicidalFrenzy;
        if (m.homicidalFrenzy) this.activePetList.push(this.relicPetMeshes.skull);
        else { this._skullCritPop = 0; this._skullAimAngle = undefined; }

        this.relicPetMeshes.box.visible = !!m.flowMastery;
        if (m.flowMastery) this.activePetList.push(this.relicPetMeshes.box);

        this.relicPetMeshes.wisp.visible = !!m.ionBattery;
        if (m.ionBattery) this.activePetList.push(this.relicPetMeshes.wisp);

        if (this.bloodHaloGroup) {
            this.bloodHaloGroup.visible = !!m.bloodthirst;
        }
        if (this.runicOrbs && !m.runicOrbs) {
            this.clearRunicOrbs(true);
        }
    }

    fireGrimoireBolts(count = 3) {
        if (!this.modifiers.keepEssenceOnCombo) return;
        const boltCount = Math.max(1, count || 3);
        let baseDmg = ((this.stats.minDmg + this.stats.maxDmg) * 0.5) * 1.50 * this.modifiers.dmgMult;
        const spreadStep = boltCount >= 4 ? 0.28 : 0.35;
        const half = (boltCount - 1) * 0.5;
        for (let i = 0; i < boltCount; i++) {
            let a = this.angle + (i - half) * spreadStep;
            let p = Game.getProjectile();
            p.spawn(this.x, this.y, a, 750, baseDmg, 'player', 'homing_arrow', false, false);
            p.canInfect = false;
        }

        this._grimoireCastPop = 0.3;
        let gNova = Game.getParticle();
        gNova.spawn(this.x, 30, this.y, SharedMat.spriteYellow, 'nova');
        gNova.baseSize = 70;
        Game.spawnLightFlash(this.x, this.y, 0xffd700, 4.5, 350, 0.18);
        for (let s = 0; s < 6; s++) Game.getParticle().spawn(this.x, 28, this.y, SharedMat.spriteYellow, 'spark');
    }

    fireSkullBoneDart(preCritBaseDmg, preferredTarget = null) {
        if (!this.modifiers || !this.modifiers.homicidalFrenzy || !this.relicPetMeshes || !this.relicPetMeshes.skull) return;
        if ((this._skullDartCd || 0) > 0) return;
        this._skullDartCd = 0.20;

        let skull = this.relicPetMeshes.skull;
        let mScale = (this.mesh && this.mesh.scale) ? this.mesh.scale.x : 1.0;
        let lx = (skull.position ? skull.position.x : 0) * mScale;
        let lz = (skull.position ? skull.position.z : 0) * mScale;
        let rotY = this.mesh ? this.mesh.rotation.y : 0;
        let cosR = Math.cos(rotY), sinR = Math.sin(rotY);
        let sx = this.x + lx * cosR + lz * sinR;
        let sy = this.y - lx * sinR + lz * cosR;

        let spawnX = sx, spawnY = sy;
        if (Game.map && Game.map.isSolid && Game.map.isSolid(spawnX, spawnY, true)) {
            spawnX = this.x;
            spawnY = this.y;
        }

        let target = (preferredTarget && !preferredTarget.dead && preferredTarget.active) ? preferredTarget : null;
        if (!target && Game.enemyGrid && Game.enemyGrid.findNearby) {
            let nearby = Game.enemyGrid.findNearby({ x: spawnX, y: spawnY }, 480);
            let minDistSq = 480 * 480;
            for (let i = 0, len = nearby.length; i < len; i++) {
                let e = nearby[i];
                if (!e || e.dead) continue;
                let dx = e.x - spawnX, dy = e.y - spawnY;
                let dSq = dx * dx + dy * dy;
                if (dSq < minDistSq) {
                    minDistSq = dSq;
                    target = e;
                }
            }
        }
        let dartAngle = target ? Math.atan2(target.y - spawnY, target.x - spawnX) : this.angle;
        let dartDmg = (preCritBaseDmg !== undefined && preCritBaseDmg > 0)
            ? (preCritBaseDmg * 0.60)
            : (((this.stats.minDmg + this.stats.maxDmg) * 0.5) * this.modifiers.dmgMult * 0.60);

        let dart = Game.getProjectile();
        dart.spawn(spawnX, spawnY, dartAngle, 760, dartDmg, 'player', 'bone_dart', false, false, null);
        dart.canInfect = false;
        if (target && !target.dead) dart.target = target;

        this._skullCritPop = 0.24;
        this._skullAimAngle = dartAngle;

        let sNova = Game.getParticle();
        sNova.spawn(spawnX, 28, spawnY, SharedMat.spriteRed, 'nova');
        sNova.baseSize = 44;
        sNova.life = 0.12; sNova.maxLife = 0.12;
        if (typeof AppSettings !== 'undefined' && !AppSettings.isLow) {
            for (let k = 0; k < 2; k++) {
                let sp = Game.getParticle();
                sp.spawn(spawnX, 28, spawnY, k === 0 ? SharedMat.spriteWhite : SharedMat.spriteRed, 'spark', dartAngle + (k === 0 ? -0.25 : 0.25));
                sp.baseSize = 10; sp.life = 0.16; sp.maxLife = 0.16;
            }
        }
        if (typeof AudioEngine !== 'undefined' && AudioEngine.playBoneDart) AudioEngine.playBoneDart();
    }

    showOverheadCrystal() {
        if (!this.overheadCrystal) return;
        this.overheadCrystalTimer = 2.5;
        this.overheadCrystal.visible = true;

        Game.spawnLightFlash(this.x, this.y, 0xaa00ff, 12.0, 550, 0.45);
        Haptics.vibrate([30, 40, 70]);

        let pCount = AppSettings.isLow ? 6 : 16;
        for (let i = 0; i < pCount; i++) {
            let a = (Math.PI * 2 / pCount) * i;
            let p = Game.getParticle();
            p.spawn(this.x, 28, this.y, i % 2 === 0 ? SharedMat.spritePink : SharedMat.spriteWhite, 'spark', a);
            p.vy = MathUtils.randomRange(120, 260);
            p.baseSize = MathUtils.randomRange(16, 26);
        }
    }
    collectEssence(type) {

        if (this.modifiers.essenceSpeedStacks) {
            this.essenceSpdTimer = 3.0;
            this.essenceSpdStacks = Math.min(5, (this.essenceSpdStacks || 0) + 1);
            this.essenceSpeedBonus = this.essenceSpdStacks * 0.03;
            Game.getParticle().spawn(this.x, 2, this.y, SharedMat.spriteWhite, 'dust');
        }

        Game.addUltimateCharge(10);
        AudioEngine.playCollect();
        if (this.modifiers && this.modifiers.bulwarkCapstone) {
            this.refundDashCooldown(0.5);
            this.activeShieldCooldown = Math.max(0, (this.activeShieldCooldown || 0) - 0.5);
        }
        if (this.modifiers && this.modifiers.pathSummoner && this.totemCooldown > 0) {
            this.totemCooldown = Math.max(0, this.totemCooldown - 1.0);
        }

        if (this.overdrive) {
            if (type === this.essence) {
                let odBase = 5.0 + (SkinSystem.selectedId === 'dark_mage' ? 2.0 : 0.0);
                let baseOdTime = odBase * this.modifiers.essenceDurationMult;
                let bonusTime = 3.0 * this.modifiers.essenceDurationMult;
                this.essenceTimer = Math.min(baseOdTime * 1.5, this.essenceTimer + bonusTime);
                this.essenceList = [this.essence, this.essence, this.essence];
                Haptics.rumble(75, 0.35, 0.65, false);
            }
            return;
        }

        // Coda FIFO a 3 slot essenza
        if (this.essenceList.length >= 3) {
            this.essenceList.shift();
        }
        this.essenceList.push(type);
        this.essence = type;

        // 3 essenze uguali -> attiva automaticamente OVERDRIVE mantenendo i 3 slot (così si può consumare per il Mega Totem!)
        if (this.essenceList.length === 3 && this.essenceList[0] === type && this.essenceList[1] === type && this.essenceList[2] === type) {
            this.triggerOverdrive();
            this.updateAppearance();
            return;
        }

        this.essenceTimer = 8.0 * this.modifiers.essenceDurationMult;
        if (typeof UI !== 'undefined' && UI.triggerPulseClass && UI.els.stacks) {
            let dotEl = UI.els.stacks[2] || UI.els.stacks[1] || UI.els.stacks[0];
            if (dotEl) UI.triggerPulseClass(dotEl, 'anim-hud-pop');
        }
        this.updateAppearance();
        if (typeof TutorialSystem !== 'undefined') {
            if (this.essenceList.length === 3 && this.essenceList[0] !== this.essenceList[1] && this.essenceList[1] !== this.essenceList[2] && this.essenceList[0] !== this.essenceList[2]) {
                TutorialSystem.onEvent('chroma_ready');
            }
            TutorialSystem.onEvent('essence');
        }
    }

    getBiomeTotemElement() {
        const themeIdx = (typeof Game !== 'undefined' && typeof Game.currentThemeIndex === 'number') ? Game.currentThemeIndex : 0;
        if (themeIdx === 1) return 'red';
        if (themeIdx === 2) return 'blue';
        return 'green';
    }

    getTotemMaxCooldown() {
        const mult = (this.modifiers && this.modifiers.totemCooldownMult) ? this.modifiers.totemCooldownMult : 1.0;
        const globalCdr = (this.modifiers && this.modifiers.globalCdrMult) ? this.modifiers.globalCdrMult : 1.0;
        const isSummonerFloor = (typeof Game !== 'undefined' && Game.isCorrupted && Game.corruptedType === 'unstable');
        const tutMult = (typeof TutorialSystem !== 'undefined' && TutorialSystem.getAbilityCooldownMult) ? TutorialSystem.getAbilityCooldownMult('totem') : 1.0;
        const rawCd = (this.baseTotemCooldown || 6.0) * mult * globalCdr * (isSummonerFloor ? 0.50 : 1.0) * tutMult;
        return Math.max((isSummonerFloor || tutMult < 1.0) ? 1.0 : 1.8, rawCd);
    }

    getDashMaxCharges() {
        return (this.modifiers && this.modifiers.dashMaxCharges) ? this.modifiers.dashMaxCharges : 1;
    }

    refundDashCooldown(seconds) {
        if (!Number.isFinite(seconds) || seconds <= 0) return false;
        const maxCharges = Math.max(1, this.getDashMaxCharges());
        const maxCd = this.getDashMaxCooldown();
        if (!Number.isFinite(this.dashCharges)) this.dashCharges = maxCharges;
        if (!Number.isFinite(this.dashCooldown) || this.dashCooldown < 0) this.dashCooldown = 0;
        if (this.dashCharges >= maxCharges && this.dashCooldown <= 0) return false;
        let rem = Math.min(seconds, maxCd * maxCharges);
        let guard = 8;
        while (rem > 1e-6 && guard-- > 0 && (this.dashCharges < maxCharges || this.dashCooldown > 0)) {
            if (this.dashCooldown > 0) {
                if (this.dashCooldown > rem) {
                    this.dashCooldown -= rem;
                    rem = 0;
                } else {
                    rem -= this.dashCooldown;
                    this.dashCooldown = 0;
                    if (this.dashCharges < maxCharges) {
                        this.dashCharges++;
                        if (this.dashCharges < maxCharges && rem > 1e-6) {
                            this.dashCooldown = maxCd;
                        }
                    }
                }
            } else if (this.dashCharges < maxCharges) {
                this.dashCooldown = maxCd;
            } else {
                break;
            }
        }
        if (this.dashCharges >= maxCharges) {
            this.dashCharges = maxCharges;
            this.dashCooldown = 0;
        }
        return true;
    }

    getDashMaxCooldown() {
        const dashMult = (this.modifiers && Number.isFinite(this.modifiers.dashCooldownMult) && this.modifiers.dashCooldownMult > 0) ? this.modifiers.dashCooldownMult : 1.0;
        const globalCdr = (this.modifiers && Number.isFinite(this.modifiers.globalCdrMult) && this.modifiers.globalCdrMult > 0) ? this.modifiers.globalCdrMult : 1.0;
        const triadCdr = (this.modifiers && this.modifiers.totemSovereignty && this.getActiveTotemCount() >= 2) ? 0.85 : 1.0;
        const rawTut = (typeof TutorialSystem !== 'undefined' && TutorialSystem.getAbilityCooldownMult) ? TutorialSystem.getAbilityCooldownMult('dash') : 1.0;
        const tutDashMult = (Number.isFinite(rawTut) && rawTut > 0) ? rawTut : 1.0;
        const raw = 2.5 * dashMult * globalCdr * triadCdr * tutDashMult;
        return Number.isFinite(raw) ? Math.max(0.45, raw) : 2.5;
    }

    getShieldMaxCooldown() {
        const shieldMult = (this.modifiers && this.modifiers.shieldCooldownMult) ? this.modifiers.shieldCooldownMult : 1.0;
        const globalCdr = (this.modifiers && this.modifiers.globalCdrMult) ? this.modifiers.globalCdrMult : 1.0;
        const triadCdr = (this.modifiers && this.modifiers.totemSovereignty && this.getActiveTotemCount() >= 2) ? 0.85 : 1.0;
        const tutShieldMult = (typeof TutorialSystem !== 'undefined' && TutorialSystem.getAbilityCooldownMult) ? TutorialSystem.getAbilityCooldownMult('shield') : 1.0;
        return Math.max(2.0, 8.0 * shieldMult * globalCdr * triadCdr * tutShieldMult);
    }

    resolveTotemCast() {
        if (this.overdrive) {
            const elem = (this.essence === 'blue' || this.essence === 'green') ? this.essence : 'red';
            return { elem, tier: 'mega', powerScale: 1.0, areaScale: 1.0, durScale: 1.0, modelScale: 1.46, consumesOverdrive: true, isMixed: false, secondaryElem: null };
        }
        const list = this.essenceList;
        if (!list || list.length === 0) return null;

        const len = list.length;
        const lastElem = list[len - 1];
        const counts = { red: 0, blue: 0, green: 0 };
        for (let i = 0; i < len; i++) {
            if (counts[list[i]] !== undefined) counts[list[i]]++;
        }

        // 3 essenze diverse (1+1+1) -> MEGA CROMA TOTEM
        if (len === 3 && counts.red === 1 && counts.blue === 1 && counts.green === 1) {
            return { elem: 'chroma', tier: 'chroma', powerScale: 1.0, areaScale: 1.0, durScale: 1.0, modelScale: 1.48, consumesOverdrive: false, isMixed: true, secondaryElem: lastElem };
        }

        // Determina la maggioranza (in caso di parità prevale l'ultima essenza raccolta)
        let majElem = lastElem;
        let maxCount = counts[lastElem] || 0;
        for (let i = 0; i < ESSENCE_TYPES.length; i++) {
            const k = ESSENCE_TYPES[i];
            if (counts[k] > maxCount) {
                maxCount = counts[k];
                majElem = k;
            }
        }

        if (maxCount >= 3) {
            return { elem: majElem, tier: 'mega', powerScale: 1.0, areaScale: 1.0, durScale: 1.0, modelScale: 1.46, consumesOverdrive: false, isMixed: false, secondaryElem: null };
        }
        if (maxCount === 2) {
            // 2 essenze uguali oppure 2+1 -> Totem Normale (75% potenza, 80% area, 78% durata)
            const secondary = (len === 3) ? (list.find(c => c !== majElem) || null) : null;
            return { elem: majElem, tier: 'normal', powerScale: 0.75, areaScale: 0.80, durScale: 0.78, modelScale: 1.14, consumesOverdrive: false, isMixed: len === 3, secondaryElem: secondary };
        }
        // 1 essenza (o 2 diverse 1+1) -> Mini Totem (50% potenza, 55% area, 52% durata)
        const secondary = (len === 2) ? list[0] : null;
        return { elem: lastElem, tier: 'mini', powerScale: 0.50, areaScale: 0.55, durScale: 0.52, modelScale: 0.86, consumesOverdrive: false, isMixed: len === 2, secondaryElem: secondary };
    }

    clearInputBuffer() {
        if (this._inputBuffer) {
            this._inputBuffer.dash = 0;
            this._inputBuffer.shield = 0;
            this._inputBuffer.totem = 0;
        }
    }

    activateTotem(fromBuffer = false) {
        if (typeof Game !== 'undefined' && Game.state !== 'PLAYING') return false;
        if (this.dead) return false;
        const cast = this.resolveTotemCast();
        if (this.totemCooldown > 0 || !cast) {
            if (!fromBuffer) {
                if (this._inputBuffer) this._inputBuffer.totem = 0.14;
                if (typeof UI !== 'undefined' && UI.triggerPulseClass && UI.els && UI.els.btnTotem) {
                    UI.triggerPulseClass(UI.els.btnTotem, 'anim-skill-blocked');
                }
            }
            return false;
        }
        if (this._inputBuffer) this._inputBuffer.totem = 0;

        const elem = cast.elem;
        const biomeElem = this.getBiomeTotemElement();
        const isBiomeResonant = (elem !== 'chroma' && elem === biomeElem);
        const prismBoost = !!(this.modifiers && this.modifiers.prismaticSurgeBoost);

        this.totemCooldown = this.getTotemMaxCooldown();

        const baseDur = 12.0 * cast.durScale;
        if (typeof Game.spawnTotem === 'function') {
            Game.spawnTotem(this.x, this.y, elem, {
                duration: baseDur,
                powerScale: cast.powerScale,
                areaScale: cast.areaScale,
                modelScale: cast.modelScale,
                tier: cast.tier,
                biomeResonant: isBiomeResonant
            });
        }

        const colHex = elem === 'chroma'
            ? '#f8fafc'
            : ('#' + (ESSENCE_COLORS[elem] || 0x22c55e).toString(16).padStart(6, '0'));
        let label = '';
        if (elem === 'chroma') {
            label = getText('combat.totemMegaChroma', null, 'MEGA CROMA TOTEM!');
        } else {
            const elemTitle = elem === 'red'
                ? getText('combat.totemForge', null, 'TOTEM FUCINA')
                : (elem === 'blue' ? getText('combat.totemCryo', null, 'TOTEM CRIOGENICO') : getText('combat.totemSylvan', null, 'TOTEM SILVANO'));
            const prefix = cast.tier === 'mega'
                ? getText('combat.totemPrefixMega', null, 'MEGA ')
                : (cast.tier === 'mini' ? getText('combat.totemPrefixMini', null, 'MINI ') : '');
            label = `${prefix}${elemTitle}!`;
            if (isBiomeResonant) label += getText('combat.totemBiomeBonus', null, ' (+20% BIOMA!)');
        }

        if (prismBoost && typeof Game.addUltimateCharge === 'function') {
            Game.addUltimateCharge(10);
            label += getText('combat.totemUltBonus', null, ' +10% ULT');
        }
        if (this.modifiers.prismaticHeart && typeof Game.spawnTotem === 'function') {
            const ang = Math.random() * Math.PI * 2;
            const randElems = ['red', 'blue', 'green'];
            const randElem = randElems[Math.floor(Math.random() * randElems.length)];
            Game.spawnTotem(this.x + Math.cos(ang) * 44, this.y + Math.sin(ang) * 44, randElem, {
                ephemeral: true,
                duration: 5.0,
                powerScale: 0.55,
                areaScale: 0.70,
                modelScale: 0.88,
                tier: 'mini',
                biomeResonant: randElem === biomeElem
            });
        }

        if (typeof UI !== 'undefined' && UI.triggerPulseClass && UI.els.btnTotem) {
            UI.triggerPulseClass(UI.els.btnTotem, 'anim-hud-pop');
        }
        if (typeof Haptics !== 'undefined' && Haptics.onElementalCombo) Haptics.onElementalCombo();

        // Attivare il Totem consuma SEMPRE tutte le essenze in possesso e termina l'Overdrive
        const fallbackElem = elem === 'chroma' ? (cast.secondaryElem || biomeElem) : elem;
        this.overdrive = false;
        this.essenceList.length = 0;
        this.essence = null;
        this.essenceTimer = 0;
        if (this.modelParts && this.modelParts.halo) this.modelParts.halo.scale.setScalar(1.0);

        if (this.modifiers.keepEssenceOnCombo) {
            const boltCount = (cast.tier === 'mega' || cast.tier === 'chroma') ? 4 : (cast.tier === 'normal' ? 3 : 2);
            this.fireGrimoireBolts(boltCount);
        }
        if (this.modifiers.totemBaptism) {
            this.essence = fallbackElem;
            this.essenceTimer = 6.0 * this.modifiers.essenceDurationMult;
        }
        this.updateAppearance();
        if (typeof TutorialSystem !== 'undefined') TutorialSystem.onEvent('totem', { x: this.x, y: this.y });
        return true;
    }

    triggerOverdrive() {
        this.overdrive = true; Game.hitStop = 0.2; Game.addTrauma(1.0);
        if (typeof TutorialSystem !== 'undefined') TutorialSystem.onEvent('overdrive');
        AudioEngine.playOverdrive(this.essence);
        Haptics.onOverdrive();
        let odBase = 5.0 + (SkinSystem.selectedId === 'dark_mage' ? 2.0 : 0.0);
        this.essenceTimer = odBase * this.modifiers.essenceDurationMult;
        if (typeof UI !== 'undefined' && UI.triggerPulseClass && UI.els.essenceHud) {
            UI.triggerPulseClass(UI.els.essenceHud, 'anim-hud-pop');
        }
        if (Game.matchStats) Game.matchStats.essencesUsed[this.essence]++;
        let mat = this.essence === 'red' ? SharedMat.spriteRed : (this.essence === 'blue' ? SharedMat.spriteBlue : SharedMat.spriteGreen);
        let pCount = AppSettings.isLow ? 4 : (AppSettings.useMobileLimits ? 10 : (AppSettings.isDesktopUltra ? 60 : 30));
        for(let i=0; i<pCount; i++) Game.getParticle().spawn(this.x, 20, this.y, mat, 'trail');
        this.fireGrimoireBolts();
    }

    recalculateModifiers() {
        let oldBlood = this.modifiers.bloodthirstCount;
        let oldUlt = this.modifiers.ultKillCount;

        this.stats.maxHp = this.baseStats.maxHp;
        this.stats.minDmg = this.baseStats.minDmg;
        this.stats.maxDmg = this.baseStats.maxDmg;
        if (this.stats.hp > this.stats.maxHp) this.stats.hp = this.stats.maxHp;

        this.essenceSpeedBonus = 0;
        this.essenceSpdStacks = 0;
        this.essenceSpdTimer = 0;
        this.modifiers = {
            critChance: 0.10, bonusCritChance: 0, dmgMult: 1.0, speedMult: 1.0, atkSpeedMult: 1.0, bonusAtkSpeed: 0, dashCooldownMult: 1.0, vampirismMaxHp: 0,
            fireTrail: false, fireTrailDebuff: false, ascensionDurationAdd: 0, dmgTakenMult: 1.0, xpMult: 1.0, healDropMult: 1.0,
            executioner: false, shieldActive: false, shieldConsumed: false, essenceDurationMult: 1.0, critDmgMult: 1.5,
            comboStep: 1, comboDecayAdd: 0, comboDecayRate: 1.0, keepEssenceOnCombo: false, pickupRadiusMult: 1.0,
            passiveUltCharge: false, noHealDrops: false, noMaxHpLevelUp: false, bloodthirst: false, bloodthirstCount: oldBlood, flowMastery: false,
            timeSinceLastHit: 0, explosiveShield: false, shieldDurationAdd: 0, dashCritsEnabled: false, dashCritsStacks: 0, dashLightning: false,
            critGold: false, critGoldChance: 0.30, critGoldCd: 1.0, lowHpAtkSpeed: false, lowHpAtkSpeedBonus: 0, lowHpDmgRed: false, lowHpDmgRedBonus: 0, dashInvul: false, outOfCombatRegen: false, essenceSpeedStacks: false, levelUpNova: false, openerDmg: false, openerDmgBonus: 0, miserPact: false, dashSpeedBuff: false, dashResist: false,
            seismicShield: false, ultDurationPerKill: false, ultKillCount: oldUlt, twinKinetic: false, coinMagnet: false, shieldAtkSpeedBonus: 0, healEfficiencyBonus: 0,
            shatterImpact: false, pierceMastery: false, focusShatter: false, vitalPoint: false, lethalEcho: false, furyCapstone: false,
            kineticReturn: false, rapidTrigger: false, carpetFire: false, permafrostMastery: false, tempoCapstone: false,
            treeArmor: 0, entryBarrier: false, phoenixShield: false, phoenixArmor: false, bulwarkCapstone: false,
            ionBattery: false, homicidalFrenzy: false, atkSpeedPenalty: 1.0, ultDurationPenalty: 1.0, janusMirror: false, kineticEcho: false,
            bonusMaxTotems: 0, totemWaveSpeedMult: 0, totemDmgMult: 1.0, totemRadiusMult: 1.0, totemCooldownMult: 1.0, totemDurationMult: 1.0,
            totemWaveUltCharge: false, totemBaptism: false, totemInstantWave: false, totemSentinel: false, prismaticSurgeBoost: false, totemActiveBonus: 0, totemWeaponDmgBonus: 0, totemSovereignty: false,
            monolithTether: false, prismaticHeart: false, runicOrbs: false, esotericImpact: false,
            tempoStormDirect: false, killHealEvery10: false, ironSkinCap: false, colossusActive: false,
            furyApex: false, tempoStorm: false, arcaneNexus: false, ultChargeBonus: 0,
            globalCdrMult: 1.0, ccDmgBonus: 0, totemVulnBonus: 0, essenceActiveDmgBonus: 0,
            pathGuardian: false, pathWind: false, pathBlade: false, pathSummoner: false, pathHunter: false,
            dashMaxCharges: 1, shieldCooldownMult: 1.0, weaponBaseDmgMult: 1.0
        };

        const hasTreeNodes = typeof ShopSystem !== 'undefined' && ShopSystem.nodes && Object.keys(ShopSystem.nodes).length > 0;
        if (!hasTreeNodes && typeof ShopSystem !== 'undefined' && ShopSystem.bonus) {
            this.modifiers.dmgMult += ShopSystem.bonus.dmg;
            this.modifiers.speedMult += ShopSystem.bonus.speed;
            this.modifiers.bonusAtkSpeed += ShopSystem.bonus.atkSpeed;
            this.modifiers.bonusCritChance += ShopSystem.bonus.crit;
            this.modifiers.critDmgMult += (ShopSystem.bonus.critDmg || 0);
        }
        if (typeof ShopSystem !== 'undefined' && ShopSystem.applyMasteriesToPlayer) {
            ShopSystem.applyMasteriesToPlayer(this);
        }
        if (typeof PathSystem !== 'undefined' && PathSystem.applyToPlayer) {
            PathSystem.applyToPlayer(this);
        }

        this.relics.forEach(r => r.apply(this));
        const prevMaxDC = this._lastDashMaxCharges || 1;
        const maxDC = this.getDashMaxCharges();
        if (this.dashCharges === undefined) this.dashCharges = maxDC;
        else if (maxDC > prevMaxDC) this.dashCharges = Math.min(maxDC, this.dashCharges + (maxDC - prevMaxDC));
        else if (this.dashCharges > maxDC) this.dashCharges = maxDC;
        this._lastDashMaxCharges = maxDC;
        if (this.stats.hp > this.stats.maxHp) this.stats.hp = this.stats.maxHp;
        this.syncRelicVisuals(); // Rimuove istantaneamente gli FX delle reliquie sacrificate e attiva quelli nuovi
        this.updateAppearance();
    }
   applySkin() {
        let skin = SkinSystem.getCurrentSkin();
        let geos = PlayerGeometryBuilder.getGeometries(skin.id);

        this.modelParts.body.geometry = geos.body;
        this.modelParts.head.geometry = geos.head;
        this.modelParts.scarf.geometry = geos.scarf;
        this.modelParts.staff.geometry = geos.staff;
        const gemData = PlayerGeometryBuilder.getCenteredPart(geos.gem);
        const haloData = PlayerGeometryBuilder.getCenteredPart(geos.halo);
        this.modelParts.staffGem.geometry = gemData.geo;
        this.modelParts.halo.geometry = haloData.geo;

        let gemOff = PlayerGeometryBuilder.getWeaponGemOffset(skin.id);
        let gemY = gemOff.y, gemZ = gemOff.z;
        let rest = PlayerGeometryBuilder.getRestPose(skin.id);
        this._cachedRestPose = rest;

        this.modelParts.staffGem.position.set(gemData.offset.x, gemY + gemData.offset.y, gemZ + gemData.offset.z);
        this.modelParts.halo.position.set(haloData.offset.x, gemY + haloData.offset.y, gemZ + haloData.offset.z);
        this.modelParts.halo.rotation.set(0, 0, 0);
        this.modelParts.halo.scale.setScalar(1.0);
        this.modelParts.staffGem.rotation.set(0, 0, 0);
        this.walkPhase = 0;
        this.moveBlend = 0;
        if (this.mesh) {
            this.mesh.rotation.z = 0;
        }
        if (this.modelParts.body) {
            this.modelParts.body.position.set(0, 12, 0);
            this.modelParts.body.rotation.set(0, 0, 0);
        }
        if (this.modelParts.head) {
            this.modelParts.head.position.set(0, 17, 0);
            this.modelParts.head.rotation.set(0, 0, 0);
        }
        if (this.modelParts.scarf) {
            this.modelParts.scarf.position.set(0, 12, 0);
            this.modelParts.scarf.rotation.set(0, 0, 0);
        }
        if (this.modelParts.weaponGroup) {
            this.modelParts.weaponGroup.rotation.set(rest.rx, rest.ry, rest.rz);
        }

        applySkinMaterials(this.modelParts, skin);

        if (this.fakeBloom) {
            this.fakeBloom.position.set(0, 0, 0);
            if (skin.id === 'crimson_inquisitor') {
                this.fakeBloom.scale.set(20, 20, 1);
            } else if (skin.id === 'solar_archon' || skin.id === 'emerald_warden') {
                this.fakeBloom.scale.set(18, 18, 1);
            } else if (skin.id === 'void_walker' || skin.id === 'cyber_phantom') {
                this.fakeBloom.scale.set(17, 17, 1);
            } else {
                this.fakeBloom.scale.set(22, 22, 1);
            }
            if (this.weaponCoreBloom) {
                this.weaponCoreBloom.position.set(0, 0, 0);
                let coreSize = this.fakeBloom.scale.x * 0.40;
                this.weaponCoreBloom.scale.set(coreSize, coreSize, 1);
            }
        }

        if (this.modelParts.accentMesh) {
            this.modelParts.accentMesh.rotation.set(0, 0, 0);
            this.modelParts.accentMesh.scale.set(1, 1, 1);
            if (geos.accent) {
                this.modelParts.accentMesh.geometry = geos.accent;
                this.modelParts.accentMesh.visible = true;
            } else {
                this.modelParts.accentMesh.visible = false;
            }
        }

        if (this.modelParts.headAccentMesh) {
            if (geos.headAccent) {
                this.modelParts.headAccentMesh.geometry = geos.headAccent;
                this.modelParts.headAccentMesh.visible = true;
            } else {
                this.modelParts.headAccentMesh.visible = false;
            }
        }

        if (this.modelParts.hatBandMesh) {
            if (geos.hatBand) {
                this.modelParts.hatBandMesh.geometry = geos.hatBand;
                this.modelParts.hatBandMesh.visible = true;
            } else {
                this.modelParts.hatBandMesh.visible = false;
            }
        }

        if (this.modelParts.auraMesh) {
            if (geos.aura) {
                this.modelParts.auraMesh.geometry = geos.aura;
                this.modelParts.auraMesh.visible = true;
            } else {
                this.modelParts.auraMesh.visible = false;
            }
        }

       if (this.deadBody) this.deadBody.geometry = geos.body;
        if (this.deadHead) {
            this.deadHead.geometry = geos.head;
            const starterHat = isStarterHatSkin(skin.id);
            if (starterHat && geos.headAccent) {
                if (this.deadHeadAccent) this.deadHeadAccent.visible = false;
                if (this.deadHeadBand) this.deadHeadBand.visible = false;
                if (this.deadHat && this.deadHatMesh) {
                    const hc = PlayerGeometryBuilder.getCenterOffset(geos.headAccent);
                    this.deadHatMesh.geometry = geos.headAccent;
                    this.deadHatMesh.position.set(-hc.x, -hc.y, -hc.z);
                    this.deadHatMesh.material = this.modelParts.body.material;
                    if (this.deadHatBandMesh) {
                        if (geos.hatBand) {
                            this.deadHatBandMesh.geometry = geos.hatBand;
                            this.deadHatBandMesh.position.set(-hc.x, -hc.y, -hc.z);
                            this.deadHatBandMesh.material = this.modelParts.scarf.material;
                            this.deadHatBandMesh.visible = true;
                        } else {
                            this.deadHatBandMesh.visible = false;
                        }
                    }
                    if (this.deadHatPart && this.deadHatPart.hatOffset) {
                        this.deadHatPart.hatOffset.set(hc.x, hc.y, hc.z);
                    }
                }
            } else {
                if (this.deadHat) this.deadHat.visible = false;
                if (this.deadHeadAccent) {
                    if (geos.headAccent) {
                        this.deadHeadAccent.geometry = geos.headAccent;
                        this.deadHeadAccent.material = this._origHatMat || this.staffGemMat;
                        this.deadHeadAccent.visible = true;
                    } else {
                        this.deadHeadAccent.visible = false;
                    }
                }
                if (this.deadHeadBand) {
                    if (geos.hatBand) {
                        this.deadHeadBand.geometry = geos.hatBand;
                        this.deadHeadBand.material = this.modelParts.scarf.material;
                        this.deadHeadBand.visible = true;
                    } else {
                        this.deadHeadBand.visible = false;
                    }
                }
            }
        }
        if (this.deadWeapon && this.deadWeapon.children.length >= 3) {
            this.deadWeapon.children[0].geometry = geos.staff;
            this.deadWeapon.children[1].geometry = gemData.geo;
            this.deadWeapon.children[2].geometry = haloData.geo;
            this.deadWeapon.children[1].position.set(gemData.offset.x, gemY + gemData.offset.y, gemZ + gemData.offset.z);
            this.deadWeapon.children[2].position.set(haloData.offset.x, gemY + haloData.offset.y, gemZ + haloData.offset.z);
        }
        if (this.deadPhysicsParts && !this.dead) {
            for (let i = 0; i < this.deadPhysicsParts.length; i++) {
                this.deadPhysicsParts[i].mesh.visible = false;
            }
        }
        if (this.dashGhosts) {
            for (let i = 0; i < this.dashGhosts.length; i++) {
                this.dashGhosts[i].mesh.geometry = geos.body;
            }
        }
        const syncCloneRigList = (list) => {
            if (!list) return;
            for (let i = 0; i < list.length; i++) {
                let c = list[i];
                c.bodyMesh.geometry = geos.body;
                c.headMesh.geometry = geos.head;
                c.staffMesh.geometry = geos.staff;
                c.gemMesh.geometry = gemData.geo;
                c.gemMesh.position.set(gemData.offset.x, gemY + gemData.offset.y, gemZ + gemData.offset.z);
                c.weaponGroup.rotation.set(rest.rx, rest.ry, rest.rz);
            }
        };
        syncCloneRigList(this.janusClones);
        syncCloneRigList(this.kineticEchoes);

        this.updateAppearance();
    }
    destroy() {
        if (this.deadPhysicsParts) {
            for (let i = 0; i < this.deadPhysicsParts.length; i++) {
                this.deadPhysicsParts[i].mesh.visible = false;
                this.deadPhysicsParts[i].vx = 0;
                this.deadPhysicsParts[i].vy = 0;
                this.deadPhysicsParts[i].vz = 0;
                Game.scene.remove(this.deadPhysicsParts[i].mesh);
            }
        }
        if (this.dashGhosts) {
            for (let i = 0; i < this.dashGhosts.length; i++) {
                this.dashGhosts[i].life = 0;
                this.dashGhosts[i].mesh.visible = false;
                if (this.dashGhosts[i].mat) this.dashGhosts[i].mat.dispose();
                Game.scene.remove(this.dashGhosts[i].mesh);
            }
        }
        const disposeCloneList = (list) => {
            if (!list) return;
            for (let i = 0; i < list.length; i++) {
                let c = list[i];
                c.active = false;
                c.life = 0;
                c.group.visible = false;
                if (c.holoMat) c.holoMat.dispose();
                if (c.ringMat) c.ringMat.dispose();
                if (c.glowMat) c.glowMat.dispose();
                Game.scene.remove(c.group);
            }
        };
        disposeCloneList(this.janusClones);
        disposeCloneList(this.kineticEchoes);
        if (this.runicOrbs) {
            for (let i = 0; i < this.runicOrbs.length; i++) {
                let orb = this.runicOrbs[i];
                if (orb.group) {
                    orb.group.visible = false;
                    Game.scene.remove(orb.group);
                }
                if (orb.coreMat) orb.coreMat.dispose();
                if (orb.shellMat) orb.shellMat.dispose();
                if (orb.ringMat) orb.ringMat.dispose();
                if (orb.glowMat) orb.glowMat.dispose();
            }
        }
        if (this.shadowMesh) {
            this.shadowMesh.visible = false;
            Game.scene.remove(this.shadowMesh);
        }
        if (this.auraRingMesh) {
            this.auraRingMesh.visible = false;
            Game.scene.remove(this.auraRingMesh);
        }
        if (this.auraGlow) {
            this.auraGlow.visible = false;
            Game.scene.remove(this.auraGlow);
        }
        if (this.mesh) {
            const cachedPlayerGeos = new Set();
            if (typeof PlayerGeometryBuilder !== 'undefined' && PlayerGeometryBuilder.cache) {
                Object.values(PlayerGeometryBuilder.cache).forEach(entry => {
                    if (entry) Object.values(entry).forEach(g => { if (g) cachedPlayerGeos.add(g); });
                });
            }
            const sharedHalo = window._bloodHaloAssets || {};
            this.mesh.traverse(c => {
                if (c.isMesh || c.isSprite) {
                    if (c.geometry && !c.geometry._isGlobalCached && !cachedPlayerGeos.has(c.geometry) && !SharedGeoSet.has(c.geometry) && c.geometry !== sharedHalo.ringGeo && c.geometry !== sharedHalo.flameGeo && c.geometry !== window.GLOBAL_TELEGRAPH_GEO) {
                        c.geometry.dispose();
                    }
                    if (c.material && !c.material._isGlobalCached && !SharedMatSet.has(c.material) && c.material !== sharedHalo.ringMat && c.material !== sharedHalo.flameMat && c.material !== SharedMat.purpleCrystal) {
                        if (Array.isArray(c.material)) c.material.forEach(m => m.dispose());
                        else c.material.dispose();
                    }
                }
            });
            Game.scene.remove(this.mesh);
        }
    }
    setShieldVisualColor(hexColor, ringColor = hexColor) {
        this.shieldMesh.material.color.setHex(hexColor);
        if (this.shieldCoreMat) this.shieldCoreMat.color.setHex(hexColor);
        if (this.shieldHaloMat) this.shieldHaloMat.color.setHex(hexColor);
        if (this.shieldFloorMat) this.shieldFloorMat.color.setHex(ringColor);
    }
    updateAppearance() {
        let skin = SkinSystem.getCurrentSkin();
        let hasActiveEssence = Boolean(this.essence || Game.ultimateActive);
        let lColor = 0xffcc44;
        let gemColor = 0xffdd33;

        if (this.essence) {
            lColor = ESSENCE_COLORS[this.essence];
            gemColor = ESSENCE_COLORS[this.essence];
        }

        if (Game.ultimateActive) {
            lColor = 0xa855f7;
            gemColor = 0xc084fc;
        }

        // Rileva le prime due skin col cappello (Mago Oscuro e Arcanista Astrale) e se è attiva una skin PNG personalizzata
        let isStarterPurpleSkin = isStarterHatSkin(skin.id);
        let robeColor = isStarterPurpleSkin ? 0x3b1561 : skin.colors.body;
        let baseScarfColor = isStarterPurpleSkin ? 0xdc2626 : skin.colors.scarf;
        let isCustomSkinTex = !!(
            (this.modelParts.body && this.modelParts.body.material && this.modelParts.body.material.map && this.modelParts.body.material.map._isCustomAtlas) ||
            (this.modelParts.head && this.modelParts.head.material && this.modelParts.head.material.map && this.modelParts.head.material.map._isCustomAtlas)
        );

        this.modelParts.head.material.color.setHex(isCustomSkinTex ? 0xffffff : skin.colors.head);
        this.modelParts.head.material.emissive.setHex(isCustomSkinTex ? 0x000000 : 0x222222);
        this.modelParts.head.material.emissiveIntensity = isCustomSkinTex ? 0.0 : 1.0;

        this.modelParts.body.material.color.setHex(isCustomSkinTex ? 0xffffff : robeColor);

        // 3. Cappello (headAccentMesh): nelle prime 2 skin usa il materiale della tunica
        let hatMesh = this.modelParts.headAccentMesh;
        if (hatMesh && hatMesh !== this.bloodHaloGroup) {
            if (!this._origHatMat) {
                this._origHatMat = this.staffGemMat;
            }
            if (isStarterPurpleSkin) {
                hatMesh.material = this.modelParts.body.material;
                if (this.deadHatMesh) this.deadHatMesh.material = this.modelParts.body.material;
                if (this.deadHatBandMesh) this.deadHatBandMesh.material = this.modelParts.scarf.material;
            } else if (this._origHatMat) {
                hatMesh.material = this._origHatMat;
                if (this.deadHeadAccent) this.deadHeadAccent.material = this._origHatMat;
            }
        }
        if (this.modelParts.hatBandMesh) {
            this.modelParts.hatBandMesh.material = this.modelParts.scarf.material;
        }
        if (this.deadHeadBand) {
            this.deadHeadBand.material = this.modelParts.scarf.material;
        }
        if (this.modelParts.staff) {
            this.modelParts.staff.material.color.setHex(isCustomSkinTex ? 0xffffff : skin.colors.staff);
            this.modelParts.staff.material.emissive.setHex(hasActiveEssence ? gemColor : (isCustomSkinTex ? 0x000000 : 0x332200));
            this.modelParts.staff.material.emissiveIntensity = (this.overdrive || Game.ultimateActive)
                ? (isCustomSkinTex ? 0.28 : 0.40)
                : (hasActiveEssence ? (isCustomSkinTex ? 0.16 : 0.22) : (isCustomSkinTex ? 0.0 : 0.08));
        }

        if (hasActiveEssence) {
            this.modelParts.scarf.material.color.setHex(gemColor);
            this.modelParts.scarf.material.emissive.setHex(gemColor);
            this.modelParts.scarf.material.emissiveIntensity = (this.overdrive || Game.ultimateActive) ? 0.50 : 0.30;
        } else {
            this.modelParts.scarf.material.color.setHex(isCustomSkinTex ? 0xffffff : baseScarfColor);
            this.modelParts.scarf.material.emissive.setHex((!isCustomSkinTex && isStarterPurpleSkin) ? 0x330505 : 0x000000);
            this.modelParts.scarf.material.emissiveIntensity = (!isCustomSkinTex && isStarterPurpleSkin) ? 0.25 : 0.0;
        }

        this.light.color.setHex(lColor);
        this.staffGemMat.color.setHex(gemColor);
        if (this.footAnchorMat) {
            const ringHex = Game.ultimateActive ? 0xc084fc : (this.essence ? gemColor : 0x7dd3fc);
            this.footAnchorMat.color.setHex(ringHex);
            this.footAnchorMat.opacity = (this.overdrive || Game.ultimateActive) ? 0.62 : (this.essence ? 0.52 : 0.40);
        }
        this.staffGemMat.emissive.setHex(gemColor);
        this.staffGemMat.emissiveIntensity = (this.overdrive || Game.ultimateActive) ? 1.6 : (hasActiveEssence ? 1.3 : 1.0);

        const bloomActiveP = !AppSettings.isLow && !AppSettings.useMobileLimits;
        const bloomGlowScale = bloomActiveP ? 0.55 : 1.0;
        const mobLightScale = (isTouchDevice && AppSettings.isUltra) ? 0.82 : 1.0;

        this.fakeBloom.material.color.setHex(gemColor);
        this.fakeBloom.material.opacity = ((this.overdrive || Game.ultimateActive) ? 0.80 : (hasActiveEssence ? 0.70 : 0.50)) * bloomGlowScale;
        if (this.weaponCoreBloom) {
            this.weaponCoreBloom.material.color.setHex(bloomActiveP ? gemColor : 0xffffff);
            this.weaponCoreBloom.material.opacity = ((this.overdrive || Game.ultimateActive) ? 0.75 : 0.60) * (bloomActiveP ? 0.45 : 1.0);
        }

        if (this.modelParts.auraMat) {
            this.modelParts.auraMat.color.setHex(gemColor);
            this.modelParts.auraMat.opacity = (this.overdrive || Game.ultimateActive) ? 0.45 : (this.essence ? 0.38 : 0.28);
        }

        if (Game.ultimateActive) {
            this.modelParts.body.material.emissive.setHex(0x6b21a8);
            this.modelParts.body.material.emissiveIntensity = 0.14;
            this.light.intensity = ((Game.currentThemeIndex === 2) ? 3.3 : 3.6) * mobLightScale;
            this.light.distance = AppSettings.useMobileLimits ? 700 : 1100;
        } else if (this.overdrive) {
            this.light.intensity = ((Game.currentThemeIndex === 2) ? 2.9 : 3.2) * mobLightScale;
            this.light.distance = AppSettings.playerLightRadius;
            this.modelParts.body.material.emissive.setHex(gemColor);
            this.modelParts.body.material.emissiveIntensity = 0.10;
        } else {
            this.light.intensity = (this.essence ? 2.5 : 2.0) * ((Game.currentThemeIndex === 2) ? 0.92 : 1.0) * mobLightScale;
            this.light.distance = AppSettings.playerLightRadius;
            this.modelParts.body.material.emissive.setHex(0x000000);
            this.modelParts.body.material.emissiveIntensity = 0.0;
        }

        if (Game.isCorrupted && !Game.isBossFloor && Game.corruptedType === 'darkness') {
            this.light.intensity = Game.ultimateActive ? 6.0 : 4.0;
            this.light.distance = AppSettings.useMobileLimits ? 500 : 750;
        }

        if (this.shieldMesh.visible) {
            let sColor = 0x00DDFF;
            if (this.essence === 'red') sColor = ESSENCE_COLORS.red;
            else if (this.essence === 'blue') sColor = ESSENCE_COLORS.blue;
            else if (this.essence === 'green') sColor = ESSENCE_COLORS.green;
            this.setShieldVisualColor(sColor, sColor);
        }

        let pAura = this._lastAuraType;
        if (pAura) {
            let auraKey = (pAura === 'blue' || pAura === 'green' || pAura === 'red') ? pAura : 'corrupted';
            this.auraRingMesh.material = SharedMat['entAuraRing_' + auraKey];
            this.auraGlow.material = SharedMat['entAuraGlow_' + auraKey];

            if (!Game.ultimateActive && !this.overdrive) {
                let emitColor = pAura === 'blue' ? 0x002255 : (pAura === 'green' ? 0x113311 : (pAura === 'red' ? 0x440000 : 0x440055));
                this.modelParts.body.material.emissive.setHex(emitColor);
                this.modelParts.body.material.emissiveIntensity = 1.0;
            }
        }
    }

    updatePitRipplesUniform(dt, isMoving, dirX, dirY, inPit, isIce) {
        if (!InteractiveGrassSystem.uniforms.uPlayerPit || !InteractiveGrassSystem.uniforms.uPlayerPitDir) return;
        let uPP = InteractiveGrassSystem.uniforms.uPlayerPit.value;
        let uPDir = InteractiveGrassSystem.uniforms.uPlayerPitDir.value;

        uPP.x = this.x;
        uPP.y = this.y;

        let targetMove = (isMoving || this.isDashing) ? 1.0 : 0.0;
        uPP.z += (targetMove - uPP.z) * Math.min(1.0, dt * 9.0);

        let targetPit = inPit ? 1.0 : 0.0;
        uPP.w += (targetPit - uPP.w) * Math.min(1.0, dt * 10.0);

        let moveLen = Math.hypot(dirX, dirY);
        if (moveLen > 0.03) {
            let targetDirX = dirX / moveLen;
            let targetDirY = dirY / moveLen;
            let turnLerp = Math.min(1.0, dt * 12.0);
            uPDir.x += (targetDirX - uPDir.x) * turnLerp;
            uPDir.y += (targetDirY - uPDir.y) * turnLerp;
            let normLen = Math.hypot(uPDir.x, uPDir.y);
            if (normLen > 0.001) {
                uPDir.x /= normLen;
                uPDir.y /= normLen;
            }
        }
        let targetSpdRatio = this.isDashing ? 2.0 : (isMoving ? 1.0 : 0.0);
        uPDir.z += (targetSpdRatio - uPDir.z) * Math.min(1.0, dt * 8.0);
        if (inPit && targetMove > 0.01) {
            uPDir.w += dt * (this.isDashing ? 18.0 : 9.5);
        }
    }

    update(dt) {

        if (this.dead) {
            this._wasInPit = false;
            if (InteractiveGrassSystem.uniforms.uPlayerPit) {
                InteractiveGrassSystem.uniforms.uPlayerPit.value.w *= Math.exp(-dt * 5.0);
            }
            for (let i = 0; i < this.deadPhysicsParts.length; i++) {
                let p = this.deadPhysicsParts[i];
                if (p.vy === 0 && p.vx === 0 && p.vz === 0) continue;

                p.vy -= 1200 * dt;
                p.mesh.position.x += p.vx * dt;
                p.mesh.position.y += p.vy * dt;
                p.mesh.position.z += p.vz * dt;
                p.mesh.rotation.x += p.rx * dt;
                p.mesh.rotation.z += p.rz * dt;

                let floorY = p.floorY || 2;
                if (p.mesh.position.y <= floorY) {
                    p.mesh.position.y = floorY;
                    p.vy *= -0.4; p.vx *= 0.6; p.vz *= 0.6; p.rx *= 0.6; p.rz *= 0.6;
                    if (Math.abs(p.vy) < 25) { p.vy = 0; p.vx = 0; p.vz = 0; }
                }
                p.mesh.updateMatrix();
            }
            return;
        }
       if (dt === 0) return;
        this.updateFlash(dt);

        // Passiva Viandante del Vuoto: Vola (ignora gli effetti di acqua, lava e ghiaccio)
        let isVoidWalker = (SkinSystem.selectedId === 'void_walker');
        let pitInfo = (Game.map && Game.map.getPitDepthInfo) ? Game.map.getPitDepthInfo(this.x, this.y) : { groundY: 0, inPit: false, sDist: -999 };
        let inPit = isVoidWalker ? false : pitInfo.inPit;
        let pitGroundY = isVoidWalker ? 8.0 : pitInfo.groundY;
        let isIce = (Game.currentThemeIndex === 2);

        if (this.chaosHoTTimer > 0) {
            this.chaosHoTTimer -= dt;
            let healChunk = (this.chaosHoTAmount / 4.0) * dt;
            this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + healChunk);

            this.chaosHoTTickTimer -= dt;
            if (this.chaosHoTTickTimer <= 0) {
                this.chaosHoTTickTimer = 0.5;
                let tickVal = Math.floor((this.chaosHoTAmount / 4.0) * 0.5);
                if (tickVal > 0) Game.getFloatingText().spawn(this.x, this.y + 10, `+${tickVal}`, '#00ffaa', 15);
                Game.getParticle().spawn(this.x + MathUtils.randomRange(-10, 10), 15, this.y + MathUtils.randomRange(-10, 10), SharedMat.spriteGreen, 'spark');
            }
        }

        if (this.modifiers.bloodthirst && this.bloodHaloGroup) {
            this.bloodHaloGroup.rotation.y += dt * 1.6;
            if (this._bloodHaloPulse > 0) {
                this._bloodHaloPulse = Math.max(0, this._bloodHaloPulse - dt);
                let flare = 1.0 + (this._bloodHaloPulse / 0.30) * 0.32;
                this.bloodHaloGroup.scale.set(flare, flare * 1.15, flare);
            } else {
                let idlePulse = 1.0 + Math.sin(Game.playTime * 6.0) * 0.04;
                this.bloodHaloGroup.scale.setScalar(idlePulse);
            }

            if (Game.frameCount % (AppSettings.useMobileLimits ? 10 : 5) === 0) {
                let ha = Math.random() * Math.PI * 2;
                let hx = this.x + Math.cos(ha) * 7.8;
                let hz = this.y + Math.sin(ha) * 7.8;
                let hy = (this.mesh.position.y || 0) + 41;
                let bSpark = Game.getParticle();
                bSpark.spawn(hx, hy, hz, Math.random() > 0.35 ? SharedMat.spriteRed : SharedMat.spriteYellow, 'trail');
                bSpark.baseSize = MathUtils.randomRange(8, 13);
                bSpark.vx = MathUtils.randomRange(-8, 8);
                bSpark.vz = MathUtils.randomRange(-8, 8);
                bSpark.vy = MathUtils.randomRange(28, 55);
                bSpark.life = 0.30;
                bSpark.maxLife = 0.30;
            }
        }

        if (this.modifiers.outOfCombatRegen) {
            if (this.outOfCombatTimer === undefined) this.outOfCombatTimer = 0;

            if (this.outOfCombatTimer > 0) {
                this.outOfCombatTimer -= dt;
            } else if (this.stats.hp < this.stats.maxHp) {

                if (!this.regenTickTimer) this.regenTickTimer = 0;
                this.regenTickTimer += dt;

                if (this.regenTickTimer >= 1.0) {
                    let healAmount = this.stats.maxHp * 0.015 * (Game.getHealScale ? Game.getHealScale() : 1.0);
                    this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + healAmount);

                    Game.getFloatingText().spawn(this.x, this.y + 20, `+${Math.max(1, Math.floor(healAmount))}`, '#00ffaa', 16, false);
                    Game.getParticle().spawn(this.x, 20, this.y, SharedMat.spriteGreen, 'spark');
                    this.regenTickTimer = 0;
                }
            }
        }
        let curSkin = SkinSystem.selectedId;

        if (curSkin === 'dark_mage') {
            let castBoost = this.isAttacking ? 4.2 : 1.4;
            this.modelParts.halo.rotation.y += dt * castBoost;
            this.modelParts.halo.rotation.x = Math.sin(Game.playTime * 2.4) * 0.22;
            this.modelParts.halo.rotation.z = Math.cos(Game.playTime * 2.4) * 0.22;
            this.modelParts.staffGem.rotation.y += dt * (castBoost * 1.15);
        } else if (curSkin === 'astral_arcanist') {
            let castBoost = this.isAttacking ? 4.2 : 1.2;
            this.modelParts.halo.rotation.y += dt * castBoost;
            this.modelParts.halo.rotation.x += dt * (castBoost * 0.65);
            this.modelParts.halo.rotation.z += dt * (castBoost * 0.75);
            this.modelParts.staffGem.rotation.y += dt * (castBoost * 1.15);
        }
        if (this.activeShieldCooldown > 0) this.activeShieldCooldown -= dt;
      if (this.shadowMesh.visible && this.mesh.visible) {
            let isIceTheme = (Game.currentThemeIndex === 2);
            let minShadowY = isIceTheme ? -8.15 : -17.2;
            let shadowY = isVoidWalker ? (pitInfo.inPit ? minShadowY : 0.45) : Math.max(minShadowY, pitGroundY + 0.45);
            let baseShadow = (Game.isCorrupted && Game.corruptedType === 'critical_mass') ? (36 * (1.0 + Math.min(Game.combo * 0.03, 1.5))) : (isVoidWalker ? 30 : 36);
            let liftH = isVoidWalker ? 0 : Math.max(0, this.mesh.position.y - pitGroundY);
            let pShadowScale = baseShadow * Math.max(0.80, 1.0 - liftH * 0.032);
            let hipWorldX = 0, hipWorldZ = 0;
            if (!isVoidWalker && this.modelParts && this.modelParts.body && this.modelParts.body.position.x !== 0) {
                let hxLocal = this.modelParts.body.position.x * 0.5;
                let rotY = this.mesh.rotation.y;
                hipWorldX = Math.cos(rotY) * hxLocal;
                hipWorldZ = -Math.sin(rotY) * hxLocal;
            }
            this.shadowMesh.position.set(this.x + 2 + hipWorldX, shadowY, this.y + 3 + hipWorldZ);
            this.shadowMesh.scale.set(pShadowScale, 1, pShadowScale);
            this.shadowMesh.updateMatrix();
        }

        if (this.activeShieldTimer > 0) {
            this.activeShieldTimer -= dt;
            this.shieldMesh.visible = true;
            if (this.shieldFloorRing) this.shieldFloorRing.visible = true;

            let baseColor = 0x00DDFF;
            if (this.essence === 'red') baseColor = ESSENCE_COLORS.red;
            else if (this.essence === 'blue') baseColor = ESSENCE_COLORS.blue;
            else if (this.essence === 'green') baseColor = ESSENCE_COLORS.green;

                        let rotBoost = this.activeShieldTimer < 1.0 ? 2.2 : 1.0;
            this.shieldMesh.rotation.y += dt * 4.5 * rotBoost;
            this.shieldMesh.rotation.z += dt * 2.8 * rotBoost;

            if (this.shieldFlashTimer > 0) {
                this.shieldFlashTimer -= dt;
                let pulse = this.shieldFlashTimer / 0.15;
                this.setShieldVisualColor(0xffffff, baseColor);
                this.shieldMesh.material.opacity = 1.0;
                if (this.shieldCoreMat) this.shieldCoreMat.opacity = 0.45 * pulse + 0.22;
                let sScale = 30 + 10 * pulse;
                this.shieldMesh.scale.set(sScale, sScale, sScale);
                if (this.shieldFloorRing) this.shieldFloorRing.scale.set(34 + 8 * pulse, 34 + 8 * pulse, 1);
            } else if (this.activeShieldTimer < 1.0) {
                let urgency = 1.0 - Math.max(0, this.activeShieldTimer);
                let freq = 24 + urgency * 38;
                let wave = Math.sin(this.activeShieldTimer * freq);
                let isAlertPeak = wave > 0;

                this.setShieldVisualColor(isAlertPeak ? 0xffffff : 0xff2244, isAlertPeak ? 0xff2244 : baseColor);
                this.shieldMesh.material.opacity = isAlertPeak ? 0.95 : 0.25;
                if (this.shieldCoreMat) this.shieldCoreMat.opacity = isAlertPeak ? 0.38 : 0.08;
                if (this.shieldHaloMat) this.shieldHaloMat.opacity = isAlertPeak ? 0.60 : 0.15;
                if (this.shieldFloorMat) this.shieldFloorMat.opacity = isAlertPeak ? 0.95 : 0.30;

                let sScale = 30 + wave * 3.2;
                this.shieldMesh.scale.set(sScale, sScale, sScale);

                if (this.shieldFloorRing) {
                    let floorRad = Math.max(18, 34 * (0.55 + 0.45 * this.activeShieldTimer));
                    this.shieldFloorRing.scale.set(floorRad, floorRad, 1);
                }

                if (Game.frameCount % (AppSettings.useMobileLimits ? 5 : 3) === 0 && !AppSettings.isLow) {
                    let a = Math.random() * Math.PI * 2;
                    let p = Game.getParticle();
                    p.spawn(this.x + Math.cos(a) * 26, 16, this.y + Math.sin(a) * 26, isAlertPeak ? SharedMat.spriteWhite : SharedMat.spriteRed, 'spark', a);
                    p.baseSize = 14;
                }

                this._shieldWarnTick = (this._shieldWarnTick || 0) - dt;
                if (this._shieldWarnTick <= 0) {
                    this._shieldWarnTick = Math.max(0.10, 0.24 - urgency * 0.12);
                    AudioEngine.playHover();
                }
            } else {
                this._shieldWarnTick = 0;
                let breath = Math.sin(Game.playTime * 6.0);
                this.setShieldVisualColor(baseColor, baseColor);
                this.shieldMesh.material.opacity = 0.88 + breath * 0.08;
                if (this.shieldCoreMat) this.shieldCoreMat.opacity = 0.22 + breath * 0.05;
                if (this.shieldHaloMat) this.shieldHaloMat.opacity = 0.42 + breath * 0.08;
                if (this.shieldFloorMat) this.shieldFloorMat.opacity = 0.80 + breath * 0.10;
                let sScale = 30 + breath * 1.0;
                this.shieldMesh.scale.set(sScale, sScale, sScale);
                if (this.shieldFloorRing) this.shieldFloorRing.scale.set(34, 34, 1);
            }

            if (this.modifiers.explosiveShield && Game.frameCount % (AppSettings.useMobileLimits ? 6 : 3) === 0) {
                let va = Game.playTime * 8.0;
                let vp = Game.getParticle();
                vp.spawn(this.x + Math.cos(va) * 26, 16, this.y + Math.sin(va) * 26, SharedMat.spritePink, 'trail');
                vp.baseSize = 18;
            }

            if (this.modifiers.ionBattery) {
                let effectiveSpdRatio = Math.max(0.35, this.getAttackSpeedMult() * ((this.baseAttackSpeed || 2.8) / 2.8));
                let ionZapInterval = Math.max(0.14, 1.0 / effectiveSpdRatio);
                this.ionZapTimer = (this.ionZapTimer || 0) + dt;
                if (this.ionZapTimer >= ionZapInterval) {
                    this.ionZapTimer = 0;
                    let nearby = Game.enemyGrid.findNearby(this, 260);
                    let bestTarget = null, bestDistSq = Infinity;
                    for (let k = 0; k < nearby.length; k++) {
                        let e = nearby[k];
                        if (!e.dead && !e.isPursuer && e.type !== 'crystal' && e.type !== 'crate' && e.type !== 'urn' && !e.isEssencePod) {
                            let maxR = 260 + (e.radius || 16);
                            let dSq = MathUtils.distanceSq(this, e);
                            if (dSq <= maxR * maxR && dSq < bestDistSq) {
                                bestDistSq = dSq;
                                bestTarget = e;
                            }
                        }
                    }
                    if (bestTarget) {
                        let e = bestTarget;
                        let zapDmg = ((this.stats.minDmg + this.stats.maxDmg) * 0.5) * 0.80 * this.modifiers.dmgMult;
                        e.takeDamage(zapDmg, this, false, false);
                        let dx = e.x - this.x, dy = e.y - this.y;
                        let dist = Math.sqrt(dx * dx + dy * dy) || 1;
                        let angle = Math.atan2(dy, dx);
                        Game.getDashLine().spawn(this.x + dx * 0.5, this.y + dy * 0.5, dist, angle, 0x00eeff, 7.5, 0.18);
                        Game.spawnLightFlash(e.x, e.y, 0x00eeff, 4.5, 320, 0.15);
                        let zNova = Game.getParticle();
                        zNova.spawn(e.x, 22, e.y, SharedMat.spriteWhite, 'nova');
                        zNova.baseSize = 65;
                        for (let s = 0; s < 5; s++) Game.getParticle().spawn(e.x, 18, e.y, SharedMat.spriteBlue, 'spark');
                        AudioEngine.playShoot('chain_lightning');
                    }
                }
            }

            if (this.modifiers.pathGuardian && Game.enemyGrid) {
                this._guardianSlowTick = (this._guardianSlowTick || 0) - dt;
                if (this._guardianSlowTick <= 0) {
                    this._guardianSlowTick = 0.15;
                    const gSlowRad = 225;
                    const gSlowRadSq = gSlowRad * gSlowRad;
                    const nearG = Game.enemyGrid.findNearby(this, gSlowRad);
                    for (let gi = 0; gi < nearG.length; gi++) {
                        const ge = nearG[gi];
                        if (ge && !ge.dead && !ge.isPursuer && ge.type !== 'crystal' && ge.type !== 'crate' && ge.type !== 'urn' && MathUtils.distanceSq(this, ge) <= gSlowRadSq) {
                            ge.slowedTimer = Math.max(ge.slowedTimer || 0, 0.55);
                            ge.slowMult = Math.min(ge.slowMult !== undefined ? ge.slowMult : 1.0, 0.58);
                            ge.slowType = 'blue';
                        }
                    }
                }
            }

            if (this.activeShieldTimer <= 0) {
                this.ionZapTimer = 0;
                this.shieldMesh.visible = false;
                if (this.shieldFloorRing) this.shieldFloorRing.visible = false;
                if (!this.autoShieldActive) {
                    const guardRefund = this.modifiers.pathGuardian ? Math.min(3.5, this._guardianShieldCdRefund || 0) : 0;
                    this.activeShieldCooldown = Math.max(2.0, this.getShieldMaxCooldown() - guardRefund);
                }
                this._guardianShieldCdRefund = 0;
                this.autoShieldActive = false;

                if (this.modifiers.pathGuardian && Game.enemyGrid) {
                    const gStunRad = 235;
                    const gStunRadSq = gStunRad * gStunRad;
                    const nearStun = Game.enemyGrid.findNearby(this, gStunRad);
                    let stunnedCount = 0;
                    for (let gi = 0; gi < nearStun.length; gi++) {
                        const ge = nearStun[gi];
                        if (ge && !ge.dead && !ge.isPursuer && ge.type !== 'crystal' && ge.type !== 'crate' && ge.type !== 'urn' && MathUtils.distanceSq(this, ge) <= gStunRadSq) {
                            if (ge.isBoss) {
                                ge.slowedTimer = Math.max(ge.slowedTimer || 0, 1.5);
                                ge.slowMult = Math.min(ge.slowMult !== undefined ? ge.slowMult : 1.0, 0.55);
                                ge.slowType = 'blue';
                            } else {
                                ge.frozenTimer = Math.max(ge.frozenTimer || 0, 1.5);
                            }
                            stunnedCount++;
                        }
                    }
                    Game.getHazard().spawn(this.x, this.y, gStunRad, 0.36, 0, 0x22d3ee, 'nova_ring');
                    Game.spawnLightFlash(this.x, this.y, 0x22d3ee, 4.8, 380, 0.24);
                    const gn = Game.getParticle();
                    gn.spawn(this.x, 18, this.y, SharedMat.spriteBlue, 'nova');
                    gn.baseSize = 185;
                    if (stunnedCount > 0) {
                        Game.getFloatingText().spawn(this.x, this.y + 24, getText('combat.stunnedCount', { count: stunnedCount }, `STORDITI (${stunnedCount})!`), '#22d3ee', 26, true);
                        AudioEngine.playShoot('chain_lightning');
                        Game.addTrauma(0.35);
                    }
                }

                if (this.modifiers.explosiveShield) {
                    let stacks = Math.min(this.shieldAbsorbed, 12);
                    let mult = 1.75 + (stacks / 12) * 2.25;
                    let totalDmg = this.stats.maxDmg * mult * this.modifiers.dmgMult;
                    let totalRadius = Math.min(160 + stacks * 18, 376);

                    if (stacks > 0) {
                        let aegisHeal = this.stats.maxHp * (0.015 * stacks) * Game.getHealScale();
                        this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + aegisHeal);
                    }

                    Game.getHazard().spawn(this.x, this.y, totalRadius, 0.5, totalDmg, 0xc084fc, 'nova_ring');
                    let n1 = Game.getParticle(); n1.spawn(this.x, 20, this.y, SharedMat.spritePink, 'nova'); n1.baseSize = totalRadius * 0.8;
                    let n2 = Game.getParticle(); n2.spawn(this.x, 20, this.y, SharedMat.spriteBlue, 'nova'); n2.baseSize = totalRadius * 0.5;
                    let arcMats = [SharedMat.spritePink, SharedMat.spriteBlue, SharedMat.spriteYellow, SharedMat.spriteWhite];
                    for (let s = 0; s < 16; s++) {
                        let a = (Math.PI * 2 / 16) * s;
                        Game.getParticle().spawn(this.x, 18, this.y, arcMats[s % 4], 'spark', a);
                    }
                    Game.addTrauma(1.5);
                    AudioEngine.playShoot('explosive_arrow');
                    Haptics.onAttack('nova');
                    if (stacks > 0) Game.getFloatingText().spawn(this.x, this.y + 20, getText('combat.aegisNova', { stacks }, `AEGIS NOVA (${stacks}x)!`), '#e879f9', 35, true);
                    this.shieldAbsorbed = 0;
                } else {
                    AudioEngine.playShieldDown();
                    let pop = Game.getParticle();
                    pop.spawn(this.x, 16, this.y, SharedMat.spriteBlue, 'nova');
                    pop.baseSize = 65; pop.life = 0.12; pop.maxLife = 0.12;
                    let spCount = AppSettings.isLow ? 3 : 6;
                    for (let s = 0; s < spCount; s++) {
                        let a = (Math.PI * 2 / spCount) * s;
                        Game.getParticle().spawn(this.x + Math.cos(a) * 20, 16, this.y + Math.sin(a) * 20, SharedMat.spriteWhite, 'spark', a);
                    }
                }
            }
        } else {
            this.shieldMesh.visible = false;
            if (this.shieldFloorRing) this.shieldFloorRing.visible = false;
        }

        if (this.tempHp > 0) {
            this.glacialShieldMesh.visible = true;

            this.glacialShieldMesh.material.opacity = 0.3 + Math.sin(Game.playTime * 3) * 0.1;
            this.glacialShieldMesh.rotation.y -= dt * 2;
            this.glacialShieldMesh.rotation.z -= dt * 1.5;
        } else {
            this.glacialShieldMesh.visible = false;
        }

       if (this.modifiers.shieldActive) {
            if (this.modifiers.autoShieldTimer === undefined) this.modifiers.autoShieldTimer = 0;
            if (this.activeShieldTimer <= 0) {
                this.modifiers.autoShieldTimer += dt;
            }
            if (this.modifiers.autoShieldTimer >= 15.0 && this.activeShieldTimer <= 0) {
                this.modifiers.autoShieldTimer = 0;
                this.activeShieldTimer = 3.0 + this.modifiers.shieldDurationAdd;
                this.shieldAbsorbed = 0;
                this.shieldHealCount = 0;
                this._guardianShieldCdRefund = 0;
                this._guardianAbsorbIcd = 0;
                this._guardianSlowTick = 0;
                this.shieldMesh.visible = true;
                if (this.shieldFloorRing) this.shieldFloorRing.visible = true;
                this.updateAppearance();
                this.shieldMesh.material.opacity = 0.6;
                this.autoShieldActive = true;
                AudioEngine.playShieldUp(!!this.modifiers.seismicShield);
                Haptics.onShieldUp(!!this.modifiers.seismicShield);
                if (this.modifiers.seismicShield) {
                    Game.getHazard().spawn(this.x, this.y, 250, 0.4, this.stats.maxDmg * 0.2 * this.modifiers.dmgMult, 0xffffff, 'seismic_nova_ring');
                    if (Game.spawnDecal) Game.spawnDecal(this.x, this.y, 'crack', 1.15);
                }
                if (this.modifiers.janusMirror) this.spawnJanusClone('shield');
            }
        }

        if (this.modifiers.passiveUltCharge && !Game.ultimateActive) { Game.addUltimateCharge(1.8 * dt); }

        if (this.shieldHoTTickTimer === undefined) this.shieldHoTTickTimer = 0;
        if (this.shieldPoolSfxTimer === undefined) this.shieldPoolSfxTimer = 0;

        // L'effetto non stacka con altre cure over time (es. Caos Elementale o Cristallo Vitale fuori combattimento)
        let isAlreadyHealingOverTime = (this.chaosHoTTimer > 0) || (this.modifiers.outOfCombatRegen && this.outOfCombatTimer <= 0 && this.stats.hp < this.stats.maxHp);

        if (this.isHealingFromShield && this.activeShieldTimer > 0) {
            this.shieldPoolSfxTimer -= dt;
            if (this.shieldPoolSfxTimer <= 0) {
                this.shieldPoolSfxTimer = 0.42;
                AudioEngine.playShieldAbsorb('pool', this.shieldAbsorbed);
                if ((this.shieldFlashTimer || 0) < 0.08) this.shieldFlashTimer = 0.08;
                if (isAlreadyHealingOverTime) {
                    Game.getParticle().spawn(this.x, 15, this.y, SharedMat.spriteBlue, 'spark');
                }
            }

            if (!isAlreadyHealingOverTime) {
                const hScale = Game.getHealScale ? Game.getHealScale() : 1.0;
                let healAmount = this.stats.maxHp * 0.02 * hScale * dt;
                this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + healAmount);
                Game.addUltimateCharge(2.0 * dt);

                this.shieldHoTTickTimer -= dt;
                if (this.shieldHoTTickTimer <= 0) {
                    this.shieldHoTTickTimer = 1.0;

                    let tickHp = Math.floor(this.stats.maxHp * 0.02 * hScale);
                    if (tickHp > 0) Game.getFloatingText().spawn(this.x - 15, this.y + 10, `+${tickHp}`, '#00ffaa', 20);
                    Game.getFloatingText().spawn(this.x + 15, this.y + 10, `+2%`, '#00DDFF', 20);
                    Game.getParticle().spawn(this.x, 15, this.y, SharedMat.spriteBlue, 'spark');
                }
            } else {
                this.shieldHoTTickTimer = 0;
            }
        } else {
            this.shieldPoolSfxTimer = 0;
            this.shieldHoTTickTimer = 0;
        }

        // Resettiamo sempre il flag a fine frame.
        // Se il giocatore copre 1 o 10 pozze contemporaneamente, la class Hazard lo riporterà a 'true' una sola volta, garantendo il Cap matematico.
        this.isHealingFromShield = false;

        // OTTIMIZZAZIONE CPU: Ciclo for standard per evitare la creazione di funzioni anonime ad ogni frame
       if (this.overheadCrystalTimer > 0) {
            this.overheadCrystalTimer -= dt;
            let prog = 1.0 - (this.overheadCrystalTimer / 2.5);

            let popScale = prog < 0.12 ? (prog / 0.12) * 1.25 : (prog > 0.84 ? ((1.0 - prog) / 0.16) : 1.0 + Math.sin(prog * Math.PI * 6) * 0.08);
            this.overheadCrystal.position.y = 50 + Math.sin(prog * Math.PI * 4) * 3.5;
            this.overheadCrystal.rotation.y += dt * 5.5;
            this.overheadCrystal.scale.setScalar(Math.max(0.01, popScale));
            this.overheadCrystal.updateMatrix();
            if (this.overheadCrystalTimer <= 0) {
                this.overheadCrystal.visible = false;
            }
        } else if (this.overheadCrystal && this.overheadCrystal.visible) {
            this.overheadCrystal.visible = false;
        }

        if (this.invincibilityTimer > 0) {
            this.invincibilityTimer -= dt;
            const pulseHi = (Math.floor(this.invincibilityTimer * 16) % 2 === 0);
            const flashHex = pulseHi ? 0xff4455 : 0xffffff;
            const flashInt = pulseHi ? 0.62 : 0.24;
            if (this.flashMats && this.flashTimer <= 0) {
                for (let i = 0; i < this.flashMats.length; i++) {
                    if (this.flashMats[i] && this.flashMats[i].emissive) {
                        this.flashMats[i].emissive.setHex(flashHex);
                        if (this.flashMats[i].emissiveIntensity !== undefined) {
                            this.flashMats[i].emissiveIntensity = flashInt;
                        }
                    }
                }
            }
            if (this.footAnchorMat) {
                this.footAnchorMat.color.setHex(pulseHi ? 0xff3b4e : 0xffffff);
                this.footAnchorMat.opacity = pulseHi ? 0.78 : 0.45;
            }

            if (this.invincibilityTimer <= 0) {
                this.updateAppearance();
            }
        }
        if (this.footAnchorRing) {
            this.footAnchorRing.visible = !this.dead;
        }
       if (!Game.ultimateActive && this.modelParts.body.material.emissive.getHex() === 0x6b21a8) this.updateAppearance();

        if (this.prismaticBuffTimer > 0) this.prismaticBuffTimer -= dt;

        if (this.essenceSpdTimer > 0) {
            this.essenceSpdTimer -= dt;
            if (this.essenceSpdTimer <= 0) {
                this.essenceSpdStacks = 0;
                this.essenceSpeedBonus = 0;
            }
        }
        if (this.overdrive || (this.essence && this.essenceTimer > 0)) {
            const tutEssDecay = (typeof TutorialSystem !== 'undefined' && TutorialSystem.isGuidedWavesActive && TutorialSystem.isGuidedWavesActive()
                && (TutorialSystem._guidedStage === 'essence' || TutorialSystem._guidedStage === 'totem')) ? 0.45 : 1.0;
            this.essenceTimer -= dt * tutEssDecay;
            if (this.overdrive && this.essenceTimer > 0 && this.essenceTimer < 1.0) {
                let odWave = 1.0 + Math.sin(this.essenceTimer * 28) * 0.35;
                if (this.modelParts.halo) this.modelParts.halo.scale.setScalar(odWave);
                this._odWarnTick = (this._odWarnTick || 0) - dt;
                if (this._odWarnTick <= 0) {
                    this._odWarnTick = 0.25;
                    AudioEngine.playHover();
                }
            } else if (this.modelParts.halo) {
                this.modelParts.halo.scale.setScalar(1.0);
                this._odWarnTick = 0;
            }
            if (this.essenceTimer <= 0) {
                this.essenceTimer = 0;
                if (this.modelParts.halo) this.modelParts.halo.scale.setScalar(1.0);
                if (this.overdrive) {
                    let kept = this.modifiers.keepEssenceOnCombo ? this.essence : null;
                    this.essenceList.length = 0; this.essence = null; this.overdrive = false;
                    if (kept) {
                        this.essenceList.push(kept); this.essence = kept;
                        this.essenceTimer = 8.0 * this.modifiers.essenceDurationMult;
                        this.fireGrimoireBolts();
                    }
                } else {
                    // Fine del buff temporaneo dell'arma elementale: gli slot restano conservati fino all'uso del Totem/Overdrive!
                    this.essence = null;
                }
                this.updateAppearance();
            }
        }

        const maxDashCharges = this.getDashMaxCharges();
        if (this.dashCharges === undefined) this.dashCharges = maxDashCharges;
        if (this.dashCharges > maxDashCharges) this.dashCharges = maxDashCharges;
        if (this.dashCooldown > 0) {
            this.dashCooldown -= dt;
            if (this.dashCooldown <= 0) {
                if (this.dashCharges < maxDashCharges) {
                    this.dashCharges++;
                    if (this.dashCharges < maxDashCharges) {
                        this.dashCooldown = this.getDashMaxCooldown();
                    } else {
                        this.dashCooldown = 0;
                    }
                } else {
                    this.dashCooldown = 0;
                }
            }
        } else if (this.dashCharges < maxDashCharges) {
            this.dashCooldown = this.getDashMaxCooldown();
        }
        if (this._windKillWindowTimer > 0) this._windKillWindowTimer = Math.max(0, this._windKillWindowTimer - dt);
        if (this._windRefundTextCd > 0) this._windRefundTextCd = Math.max(0, this._windRefundTextCd - dt);
        if (this._guardianAbsorbIcd > 0) this._guardianAbsorbIcd = Math.max(0, this._guardianAbsorbIcd - dt);
        if (this.totemCooldown > 0) this.totemCooldown = Math.max(0, this.totemCooldown - dt);
        if (this._skullDartCd > 0) this._skullDartCd = Math.max(0, this._skullDartCd - dt);
        if (this._ironSkinCd > 0) this._ironSkinCd = Math.max(0, this._ironSkinCd - dt);

        if (this._inputBuffer && !this.dead && typeof Game !== 'undefined' && Game.state === 'PLAYING') {
            if (this._inputBuffer.dash > 0) {
                this._inputBuffer.dash = Math.max(0, this._inputBuffer.dash - dt);
                if (this.dashCharges > 0 && !this.isDashing) {
                    this._inputBuffer.dash = 0;
                    this.dash(true);
                }
            }
            if (this._inputBuffer.shield > 0) {
                this._inputBuffer.shield = Math.max(0, this._inputBuffer.shield - dt);
                if (this.activeShieldCooldown <= 0 && (this.activeShieldTimer <= 0 || this.autoShieldActive)) {
                    this._inputBuffer.shield = 0;
                    this.activateShield(true);
                }
            }
            if (this._inputBuffer.totem > 0) {
                this._inputBuffer.totem = Math.max(0, this._inputBuffer.totem - dt);
                if (this.totemCooldown <= 0 && this.resolveTotemCast()) {
                    this._inputBuffer.totem = 0;
                    this.activateTotem(true);
                }
            }
        }

        const padAiming = (!isTouchDevice && typeof GamepadSystem !== 'undefined' && GamepadSystem.aimActive);
        if (Game.inputs.right.active || padAiming) {
            let rawAngle = padAiming
                ? Math.atan2(GamepadSystem.aimY, GamepadSystem.aimX)
                : Math.atan2(Game.inputs.right.y, Game.inputs.right.x);
            let finalAngle = rawAngle;

            // Cono magnetico stretto (±16°, cioè 0.28 rad): corregge solo i piccoli errori del pollice
            // senza mai bloccare la mira se vuoi cambiare bersaglio o colpire casse/vasi
            const maxCone = 0.28;
            const maxRange = 520;
            let nearby = Game.enemyGrid.findNearby(this, maxRange);
            let bestDiff = 0;
            let bestScore = Infinity;

            for (let i = 0, len = nearby.length; i < len; i++) {
                let e = nearby[i];

                if (!e.active || e.dead || e.isPursuer || e.type === 'crystal' || e.type === 'crate' || e.type === 'urn' || e.isEssencePod) continue;

                let dx = e.x - this.x;
                let dy = e.y - this.y;
                let distSq = dx * dx + dy * dy;
                if (distSq > maxRange * maxRange || distSq < 100) continue;

                let targetAngle = Math.atan2(dy, dx);
                let diff = MathUtils.wrapAngle(targetAngle - rawAngle);

                let absDiff = Math.abs(diff);
                if (absDiff < maxCone) {
                    // Controllo rapido linea di vista (2 punti): non aggancia nemici dietro un muro!
                    if (Game.map.isSolid(this.x + dx * 0.4, this.y + dy * 0.4, true) ||
                        Game.map.isSolid(this.x + dx * 0.75, this.y + dy * 0.75, true)) continue;

                    let score = (absDiff * 350) + Math.sqrt(distSq) * 0.35;
                    if (score < bestScore) {
                        bestScore = score;
                        bestDiff = diff;
                    }
                }
            }

            if (bestScore < Infinity) {

                let strength = 0.55 * (1.0 - (Math.abs(bestDiff) / maxCone) * 0.3);
                finalAngle = rawAngle + bestDiff * strength;
            }
            this.angle = finalAngle;
        } else if (!isTouchDevice && typeof GamepadSystem !== 'undefined' && GamepadSystem.usingGamepad) {
            if (Game.inputs.left.active) {
                this.angle = Math.atan2(Game.inputs.left.y, Game.inputs.left.x);
            }
        } else if (!isTouchDevice || Game.mouse.leftDown) {
            this.angle = Math.atan2(Game.mouse.worldY - this.y, Game.mouse.worldX - this.x);
        }

        let displayAngle = this.isDashing ? this.dashAngle : this.angle;
        this.mesh.rotation.y = -displayAngle + Math.PI/2;

        if (this.shockSpeedTimer > 0) {
            this.shockSpeedTimer -= dt;

            if (Game.frameCount % 3 === 0) {
                let a = Math.random() * Math.PI * 2;
                Game.getParticle().spawn(this.x + Math.cos(a)*15, 5 + Math.random()*20, this.y + Math.sin(a)*15, SharedMat.spriteBlue, 'spark');
            }
        }
       let shockSpdMult = this.shockSpeedTimer > 0 ? 1.20 : 1.0;

        if (this.dashSpeedTimer > 0) this.dashSpeedTimer -= dt;
        if (this.dashResistTimer > 0) this.dashResistTimer -= dt;
        let dashSpdMult = this.dashSpeedTimer > 0 ? 1.15 : 1.0;

        const passiveHealScale = Game.getHealScale ? Game.getHealScale() : 1.0;
        if (this.shortBuffs.atkSpeed > 0) this.shortBuffs.atkSpeed -= dt;
        if (this.shortBuffs.movSpeed > 0) this.shortBuffs.movSpeed -= dt;
        if (this.shortBuffs.regen > 0) {
            this.shortBuffs.regen -= dt;
            let healAmount = this.stats.maxHp * 0.02 * passiveHealScale * dt;
            this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + healAmount);
            if (Game.frameCount % 20 === 0) {
                Game.getParticle().spawn(this.x, 25, this.y, SharedMat.spriteGreen, 'spark');
            }
        }

        if (this.obeliskDmgTimer > 0) this.obeliskDmgTimer -= dt;
        if (this.obeliskSpdTimer > 0) this.obeliskSpdTimer -= dt;
        if (this.obeliskBurnTimer > 0) this.obeliskBurnTimer -= dt;
        if (this.obeliskSlowTimer > 0) this.obeliskSlowTimer -= dt;
        if (this.obeliskHealTimer > 0) {
            this.obeliskHealTimer -= dt;

            let healAmount = this.stats.maxHp * (0.30 / 10.0) * passiveHealScale * dt;
            this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + healAmount);
            if (Game.frameCount % 15 === 0) {
                Game.getParticle().spawn(this.x + MathUtils.randomRange(-10, 10), 25, this.y + MathUtils.randomRange(-10, 10), SharedMat.spriteGreen, 'spark');
            }
        }

        this.shieldCounterTimer = 0;
        if (this._parryInternalCd > 0) this._parryInternalCd = Math.max(0, this._parryInternalCd - dt);

        let flowCapMult = this.modifiers.flowMastery ? 2 : 1;
        let aura = Game.getAuraAt(this.x, this.y);

        if (aura === 'green') {
            let healAmount = this.stats.maxHp * 0.01 * passiveHealScale * dt;
            this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + healAmount);

            if (this.auraHealTimer === undefined) this.auraHealTimer = 0;
            this.auraHealTimer += dt;

            if (this.auraHealTimer >= 1.0 && this.stats.hp < this.stats.maxHp) {
                this.auraHealTimer = 0;
                Game.getFloatingText().spawn(this.x, this.y + 15, `+${Math.max(1, Math.floor(this.stats.maxHp * 0.01 * passiveHealScale))}`, '#66ff33', 18);
                Game.getParticle().spawn(this.x, 20, this.y, SharedMat.spriteGreen, 'spark');
            }
        }

        if (this._lastAuraType !== aura) {
            this._lastAuraType = aura;
            if (aura) {
                this.auraRingMesh.visible = true;
                this.auraGlow.visible = true;
            } else {
                this.auraRingMesh.visible = false;
                this.auraGlow.visible = false;
                this._lastAuraType = null;
            }
            this.updateAppearance();
        }
        if (aura) {
            this.auraRingMesh.position.set(this.x, 0.5, this.y);
            this.auraRingMesh.rotation.z -= dt * 2;
            this.auraRingMesh.updateMatrix();
            this.auraGlow.position.set(this.x, 0.4, this.y);
            this.auraGlow.scale.set(this.radius * 6, 1, this.radius * 6);
            this.auraGlow.updateMatrix();
        }

       const colossusImmune = !!(this.modifiers && this.modifiers.colossusActive);
       let auraSpdMult = (aura === 'blue') ? (colossusImmune ? 1.0 : 0.6) : (aura === 'corrupted' ? 1.2 : 1.0);

      if (aura === 'corrupted') {
            this.stats.hp = Math.max(1, this.stats.hp - (this.stats.maxHp * 0.01 * dt));
            if (Game.frameCount % 20 === 0 && !AppSettings.useMobileLimits) {
                Game.getParticle().spawn(this.x, 20, this.y, SharedMat.spritePink, 'dust');
            }
        }

        if (this.greenSpeedTimer > 0) {
            this.greenSpeedTimer -= dt;
            if (this.greenSpeedTimer <= 0) this.greenSpeedStacks = 0;
        }
        let greenSpdMult = 1.0 + ((this.greenSpeedStacks || 0) * 0.05);

      // --- SCALA VISIVA EROICA (1.22x su Mobile) SEPARATA DALL'HITBOX (16) ---
        let heroVisualMult = isTouchDevice ? 1.22 : 1.10;
        let logicMassScale = 1.0;
        let massSpeedPenalty = 1.0;
        if (Game.isCorrupted && Game.corruptedType === 'critical_mass') {
            logicMassScale = 1.0 + Math.min(Game.combo * 0.03, 1.5);
            massSpeedPenalty = Math.max(0.7, 1.0 - (logicMassScale - 1.0) * 0.2);
        }
        // L'hitbox cresce SOLO nel mutatore Massa Critica, restando 16 di base per schivare bene!
        this.radius = 16 * logicMassScale;

        let massScale = logicMassScale * heroVisualMult;

let buffMovMult = (this.shortBuffs.movSpeed > 0 ? 1.10 : 1.0) * (this.prismaticBuffTimer > 0 ? 1.18 : 1.0);

let isTrappedInPrison = (this.activePrison && this.activePrison.active && this.activePrison.type === 'arcane_prison' && MathUtils.distanceSq(this, this.activePrison) <= this.activePrison.radius * this.activePrison.radius);
if (!isTrappedInPrison && this.activePrison && !this.activePrison.active) this.activePrison = null;
let prisonSlowMult = (isTrappedInPrison && !colossusImmune) ? 0.7 : 1.0;

let currentSpeed = this.baseSpeed * (1 + Math.min(Game.combo * 0.008, 0.35 * flowCapMult)) * this.modifiers.speedMult * shockSpdMult * dashSpdMult * (1.0 + (this.essenceSpeedBonus || 0)) * auraSpdMult * buffMovMult * greenSpdMult * prisonSlowMult;
currentSpeed *= massSpeedPenalty;
if (Game.ultimateActive) currentSpeed *= 1.35; currentSpeed = Math.min(currentSpeed, Game.ultimateActive ? 600 : 460);
const dashSpeed = currentSpeed;

      if (Game.ultimateActive) {
          if (!SharedMat.spritePurple) {
              SharedMat.spritePurple = new THREE.SpriteMaterial({color: 0xa855f7, map: GLOW_TEX, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, alphaTest: 0.02});
              if (typeof SharedMatSet !== 'undefined') SharedMatSet.add(SharedMat.spritePurple);
          }

          if (!this.ultArcaneGroup && this.modelParts && this.modelParts.body) {
              this.ultArcaneGroup = new THREE.Group();
              this.ultArcaneGroup.position.set(0, -12, 0);

              let runeGeo = new THREE.PlaneGeometry(54, 54).rotateX(-Math.PI / 2);
              this.ultRuneMat = new THREE.MeshBasicMaterial({
                  map: RUNE_TEX, color: 0xc084fc, transparent: true, opacity: 0.78,
                  blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
              });
              this.ultRuneMesh = new THREE.Mesh(runeGeo, this.ultRuneMat);
              this.ultRuneMesh.position.y = 0.6;

              this.ultRingMat1 = new THREE.MeshBasicMaterial({
                  color: 0xa855f7, wireframe: true, transparent: true, opacity: 0.65,
                  blending: THREE.AdditiveBlending, depthWrite: false
              });
              this.ultRing1 = new THREE.Mesh(SharedGeo.torus, this.ultRingMat1);
              this.ultRing1.position.y = 14;
              this.ultRing1.scale.set(17, 17, 2.5);

              this.ultRingMat2 = new THREE.MeshBasicMaterial({
                  color: 0xe879f9, wireframe: true, transparent: true, opacity: 0.55,
                  blending: THREE.AdditiveBlending, depthWrite: false
              });
              this.ultRing2 = new THREE.Mesh(SharedGeo.torus, this.ultRingMat2);
              this.ultRing2.position.y = 16;
              this.ultRing2.scale.set(14, 14, 2.0);

              this.ultCoreGlow = new THREE.Sprite(SharedMat.spritePurple);
              this.ultCoreGlow.position.y = 15;
              this.ultCoreGlow.scale.set(52, 58, 1);

              this.ultArcaneGroup.add(this.ultRuneMesh, this.ultRing1, this.ultRing2, this.ultCoreGlow);
              this.modelParts.body.add(this.ultArcaneGroup);
          }

          if (this.ultArcaneGroup) {
              this.ultArcaneGroup.visible = true;
              let pulse = 1.0 + Math.sin(Game.playTime * 12.0) * 0.12;
              this.ultRuneMesh.rotation.y -= dt * 2.8;
              this.ultRuneMesh.scale.set(pulse, 1, pulse);
              this.ultRing1.rotation.x += dt * 4.5;
              this.ultRing1.rotation.y += dt * 3.2;
              this.ultRing2.rotation.x -= dt * 3.8;
              this.ultRing2.rotation.z += dt * 5.0;
              this.ultCoreGlow.scale.set(50 * pulse, 58 * pulse, 1);
          }

          let emitRate = AppSettings.isLow ? 5 : (AppSettings.useMobileLimits ? 3 : 2);
          if (Game.frameCount % emitRate === 0) {
              let a = Math.random() * Math.PI * 2;
              let r = MathUtils.randomRange(6, 22);
              let px = this.x + Math.cos(a) * r;
              let pz = this.y + Math.sin(a) * r;
              let mat = (Game.frameCount % 4 === 0) ? SharedMat.spritePink : SharedMat.spritePurple;

              let p = Game.getParticle();
              p.spawn(px, MathUtils.randomRange(4, 24), pz, mat, 'trail');
              p.vx = Math.cos(a) * MathUtils.randomRange(15, 45);
              p.vz = Math.sin(a) * MathUtils.randomRange(15, 45);
              p.vy = MathUtils.randomRange(55, 125);
              p.baseSize = MathUtils.randomRange(15, 26);
              p.life = MathUtils.randomRange(0.28, 0.45);
              p.maxLife = p.life;

              if (!AppSettings.isLow && Game.frameCount % (emitRate * 2) === 0) {
                  let sp = Game.getParticle();
                  sp.spawn(this.x + MathUtils.randomRange(-12, 12), MathUtils.randomRange(10, 28), this.y + MathUtils.randomRange(-12, 12), SharedMat.spriteWhite, 'electric');
                  sp.baseSize = MathUtils.randomRange(9, 15);
              }
          }

          const ultHealScale = (typeof Game !== 'undefined' && Game.getHealScale) ? Game.getHealScale() : 1.0;
          let ultHeal = this.stats.maxHp * 0.02 * ultHealScale * dt;
          this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + ultHeal);
          this.ultHealTick = (this.ultHealTick || 0) + dt;
          if (this.ultHealTick >= 1.0) {
              this.ultHealTick = 0;
              let healTickVal = Math.max(1, Math.floor(this.stats.maxHp * 0.02 * ultHealScale));
              Game.getFloatingText().spawn(this.x, this.y + 15, `+${healTickVal} HP`, '#c084fc', 18);
              Game.getParticle().spawn(this.x, 20, this.y, SharedMat.spritePurple, 'spark');
              Haptics.rumble(45, 0.18, 0.38, false);
          }
      } else {
          this.ultHealTick = 0;
          if (this.ultArcaneGroup && this.ultArcaneGroup.visible) {
              this.ultArcaneGroup.visible = false;
          }
      }
        let isShooting = Game.mouse.leftDown || Game.inputs.right.active || (!isTouchDevice && typeof GamepadSystem !== 'undefined' && GamepadSystem.isShooting);
        if (this.overdrive && this.essence === 'red' && isShooting && !this.isDashing) this.flamethrower(dt);

        if (inPit && !this._wasInPit) {
            let entryEnv = Game.currentThemeIndex === 0 ? 'water' : (Game.currentThemeIndex === 1 ? 'lava' : 'ice');
            AudioEngine.playPitSplash(entryEnv, this.isDashing);
            if (!AppSettings.isLow) {
                if (!isIce) {
                    if (Game.currentThemeIndex === 0) {
                        let dropCount = this.isDashing ? 7 : 5;
                        for (let spI = 0; spI < dropCount; spI++) {
                            let sp = Game.getParticle();
                            sp.spawn(this.x + MathUtils.randomRange(-6, 6), 2.5, this.y + MathUtils.randomRange(-6, 6), SharedMat.spriteBlue, 'spark');
                            sp.vy = MathUtils.randomRange(85, 165);
                            sp.baseSize = MathUtils.randomRange(5.5, 9.5);
                            sp.life = MathUtils.randomRange(0.22, 0.38);
                            sp.maxLife = sp.life;
                        }
                    } else {
                        let ring = Game.getParticle();
                        ring.spawn(this.x, -17.0, this.y, SharedMat.spriteYellow, 'nova');
                        ring.baseSize = this.isDashing ? 96 : 82;
                        ring.life = 0.36;
                        ring.maxLife = 0.36;

                        let dropCount = this.isDashing ? 8 : 5;
                        for (let spI = 0; spI < dropCount; spI++) {
                            let sp = Game.getParticle();
                            sp.spawn(this.x + MathUtils.randomRange(-6, 6), 2.5, this.y + MathUtils.randomRange(-6, 6), SharedMat.spriteRed, 'spark');
                            sp.vy = MathUtils.randomRange(90, 185);
                            sp.baseSize = MathUtils.randomRange(6, 11);
                            sp.life = MathUtils.randomRange(0.24, 0.42);
                            sp.maxLife = sp.life;
                        }
                    }
                } else {
                    for (let spI = 0; spI < 4; spI++) {
                        let sp = Game.getParticle();
                        sp.spawn(this.x + MathUtils.randomRange(-6, 6), 2.5, this.y + MathUtils.randomRange(-6, 6), SharedMat.spriteWhite, 'trail');
                        sp.vy = MathUtils.randomRange(45, 85);
                        sp.baseSize = MathUtils.randomRange(6, 10);
                        sp.life = MathUtils.randomRange(0.18, 0.28);
                        sp.maxLife = sp.life;
                    }
                }
            }
        }
        this._wasInPit = inPit;

        if (!this.isDashing) {
            let dx = 0, dy = 0;
            if (Game.keys['w'] || Game.keys['arrowup']) dy -= 1;
            if (Game.keys['s'] || Game.keys['arrowdown']) dy += 1;
            if (Game.keys['a'] || Game.keys['arrowleft']) dx -= 1;
            if (Game.keys['d'] || Game.keys['arrowright']) dx += 1;
            if (Game.inputs.left.active) { dx = Game.inputs.left.x; dy = Game.inputs.left.y; }

            let inputDx = dx, inputDy = dy;
            let inputLen = Math.sqrt(inputDx*inputDx + inputDy*inputDy);
            if (inputLen > 0) { inputDx /= inputLen; inputDy /= inputLen; }

            let isIce = (Game.currentThemeIndex === 2);

            let slideSpeed = 0;
            if (inPit && isIce) {
                if (this.slideDx === undefined) { this.slideDx = 0; this.slideDy = 0; }
                this.slideDx += (inputDx - this.slideDx) * dt * 1.5;
                this.slideDy += (inputDy - this.slideDy) * dt * 1.5;
                slideSpeed = Math.sqrt(this.slideDx * this.slideDx + this.slideDy * this.slideDy);
                if (inputLen === 0 && slideSpeed < 0.06) {
                    this.slideDx = 0;
                    this.slideDy = 0;
                    slideSpeed = 0;
                }
                dx = this.slideDx;
                dy = this.slideDy;
                currentSpeed *= Math.max(0.15, slideSpeed);
            } else {
                this.slideDx = inputDx;
                this.slideDy = inputDy;
                dx = inputDx;
                dy = inputDy;
            }

            let isMoving = (Math.abs(dx) > 0.05 || Math.abs(dy) > 0.05);

            this.updatePitRipplesUniform(dt, isMoving, dx, dy, inPit, isIce);

            if (inPit) {
                if (!isIce) {
                    if (!colossusImmune) currentSpeed *= 0.35;
                    this.wetFootprintTimer = 2.4;
                    this.wetFootprintTheme = Game.currentThemeIndex;
                }
                let envType = Game.currentThemeIndex === 0 ? 'water' : (Game.currentThemeIndex === 1 ? 'lava' : 'ice');
                AudioEngine.playEnvironmentSound(envType, isMoving, dt);

                if (isIce && !AppSettings.isLow && inputLen > 0.1 && slideSpeed > 0.38 && Game.frameCount % (AppSettings.useMobileLimits ? 9 : 6) === 0) {
                    let driftDot = (inputDx * this.slideDx + inputDy * this.slideDy) / slideSpeed;
                    if (driftDot < 0.45) {
                        let frost = Game.getParticle();
                        frost.spawn(this.x + MathUtils.randomRange(-4, 4), 2.5, this.y + MathUtils.randomRange(-4, 4), SharedMat.spriteWhite, 'trail');
                        frost.vx = -this.slideDx * 95 + MathUtils.randomRange(-20, 20);
                        frost.vz = -this.slideDy * 95 + MathUtils.randomRange(-20, 20);
                        frost.vy = MathUtils.randomRange(18, 42);
                        frost.baseSize = MathUtils.randomRange(6, 10);
                        frost.life = 0.18;
                        frost.maxLife = 0.18;
                    }
                }
            } else if (this.wetFootprintTimer > 0) {
                this.wetFootprintTimer -= dt;
            }

            if (this.walkPhase === undefined) this.walkPhase = 0;
            if (this.idlePhase === undefined) this.idlePhase = 0;
            if (this.moveBlend === undefined) this.moveBlend = 0;
            if (this._groundY === undefined) this._groundY = 0;
            this.idlePhase += dt * 3.0;

            let wp = SKIN_WALK_PROFILES[curSkin] || SKIN_WALK_PROFILES.dark_mage;
            let speedRatio = isMoving ? Math.max(0.45, Math.min(1.45, currentSpeed / Math.max(1, this.baseSpeed || 175))) : 0.0;
            let isStepping = isMoving && !(inPit && isIce && inputLen < 0.08);
            let stepTarget = isMoving ? (isStepping ? 1.0 : 0.20) : 0.0;
            this.moveBlend += (stepTarget - this.moveBlend) * Math.min(1, dt * 13.0);
            if (this.moveBlend < 0.002 && stepTarget === 0) {
                this.moveBlend = 0;
                this.walkPhase = 0;
            }

            let prevHalf = 0, curHalf = 0;
            if (!isVoidWalker && this.moveBlend > 0.001) {
                prevHalf = Math.floor(this.walkPhase / Math.PI);
                this.walkPhase += dt * wp.freq * (0.50 + 0.50 * speedRatio) * (isStepping ? 1.0 : this.moveBlend);
                curHalf = Math.floor(this.walkPhase / Math.PI);
            }

            if (isMoving) {
                this.speed = currentSpeed;
                this.move(dx, dy, dt);
                if (typeof TutorialSystem !== 'undefined') TutorialSystem.trackMove(dt);

                if (this.activePrison && this.activePrison.active && this.activePrison.playerTrapped) {
                    let pdx = this.x - this.activePrison.x;
                    let pdy = this.y - this.activePrison.y;
                    let pDistSq = pdx * pdx + pdy * pdy;
                    let maxR = Math.max(16, this.activePrison.radius - this.radius - 2);
                    if (pDistSq > maxR * maxR) {
                        let pDist = Math.sqrt(pDistSq) || 1;
                        this.x = this.activePrison.x + (pdx / pDist) * maxR;
                        this.y = this.activePrison.y + (pdy / pDist) * maxR;
                        this.mesh.position.x = this.x;
                        this.mesh.position.z = this.y;
                    }
                }

                let hasRelicStep = (this.modifiers.miserPact || this.modifiers.fireTrail || this.modifiers.dashLightning || this.modifiers.explosiveShield);
                let stepRate = inPit ? (isIce ? (AppSettings.useMobileLimits ? 10 : 7) : (AppSettings.useMobileLimits ? 4 : 3)) : (hasRelicStep ? (AppSettings.useMobileLimits ? 4 : 3) : 6);
                if (!isVoidWalker && !inPit && this.wetFootprintTimer <= 0 && !hasRelicStep) {
                    if (isStepping && curHalf !== prevHalf) {
                        let footSide = (curHalf & 1) ? 1 : -1;
                        let perpX = -dy * 5.2 * footSide;
                        let perpZ = dx * 5.2 * footSide;
                        let fp = Game.getParticle();
                        const stepTheme = Game.currentThemeIndex || 0;
                        const stepMat = stepTheme === 2
                            ? SharedMat.spriteWhite
                            : (stepTheme === 1 ? SharedMat.spriteAsh : SharedMat.spriteDust);
                        fp.spawn(this.x + perpX, 1.6, this.y + perpZ, stepMat, 'dust');
                        fp.vx = -dx * 24;
                        fp.vz = -dy * 24;
                        fp.vy = stepTheme === 2 ? 18 : 14;
                        if (stepTheme === 2) {
                            fp.baseSize = 10;
                            fp.life = 0.24;
                            fp.maxLife = 0.24;
                        } else if (stepTheme === 1 && !AppSettings.isLow && (curHalf & 3) === 0) {
                            let emb = Game.getParticle();
                            emb.spawn(this.x + perpX, 2.2, this.y + perpZ, SharedMat.spriteRed, 'spark');
                            emb.vx = -dx * 32 + MathUtils.randomRange(-12, 12);
                            emb.vz = -dy * 32 + MathUtils.randomRange(-12, 12);
                            emb.vy = MathUtils.randomRange(24, 48);
                            emb.baseSize = 6;
                            emb.life = 0.22;
                            emb.maxLife = 0.22;
                        }
                    }
                } else if (Game.frameCount % stepRate === 0) {
                    if (inPit) {
                        let moveAng = Math.atan2(dy, dx);
                        if (Game.currentThemeIndex === 0) {

                            let side = (Game.frameCount % 2 === 0 ? 1 : -1) * (Math.PI * 0.55 + MathUtils.randomRange(-0.25, 0.25));
                            let drop = Game.getParticle();
                            drop.spawn(this.x + MathUtils.randomRange(-4, 4), 1.8, this.y + MathUtils.randomRange(-4, 4), SharedMat.spriteBlue, 'trail');
                            let sp = MathUtils.randomRange(22, 48);
                            drop.vx = Math.cos(moveAng + side) * sp;
                            drop.vz = Math.sin(moveAng + side) * sp;
                            drop.vy = MathUtils.randomRange(28, 52);
                            drop.baseSize = MathUtils.randomRange(4.5, 7.5);
                            drop.life = 0.20; drop.maxLife = 0.20;
                        } else if (Game.currentThemeIndex === 1) {

                            let blob = Game.getParticle();
                            let bAng = moveAng + Math.PI + MathUtils.randomRange(-1.1, 1.1);
                            let bSpd = MathUtils.randomRange(16, 42);
                            blob.spawn(this.x + MathUtils.randomRange(-7, 7), 2.5, this.y + MathUtils.randomRange(-7, 7), Math.random() > 0.4 ? SharedMat.spriteRed : SharedMat.spriteYellow, 'trail');
                            blob.vx = Math.cos(bAng) * bSpd;
                            blob.vz = Math.sin(bAng) * bSpd;
                            blob.vy = MathUtils.randomRange(38, 72);
                            blob.baseSize = MathUtils.randomRange(11, 17);
                            blob.life = MathUtils.randomRange(0.26, 0.38);
                            blob.maxLife = blob.life;
                            if (!AppSettings.isLow && Game.frameCount % 2 === 0) {
                                let fume = Game.getParticle();
                                fume.spawn(this.x + MathUtils.randomRange(-6, 6), 3, this.y + MathUtils.randomRange(-6, 6), SharedMat.spriteBlackSmoke, 'dust');
                                fume.baseSize = MathUtils.randomRange(14, 20);
                                fume.vy = MathUtils.randomRange(14, 26);
                            }
                        } else if (!AppSettings.isLow && slideSpeed > 0.25) {

                            let iceP = Game.getParticle();
                            iceP.spawn(this.x + MathUtils.randomRange(-4, 4), 2.0, this.y + MathUtils.randomRange(-4, 4), SharedMat.spriteWhite, 'trail');
                            iceP.vx = -dx * 35;
                            iceP.vz = -dy * 35;
                            iceP.vy = MathUtils.randomRange(8, 18);
                            iceP.baseSize = MathUtils.randomRange(7, 10);
                            iceP.life = 0.22;
                            iceP.maxLife = 0.22;
                        }
                    } else if (this.wetFootprintTimer > 0) {

                        let wetMat = (this.wetFootprintTheme === 1) ? SharedMat.spriteRed : SharedMat.spriteBlue;
                        let fp = Game.getParticle();
                        fp.spawn(this.x + MathUtils.randomRange(-5, 5), 2, this.y + MathUtils.randomRange(-5, 5), wetMat, 'dust');
                        fp.baseSize = 14; fp.vy = 6;
                    } else if (!hasRelicStep) {
                        Game.getParticle().spawn(this.x, 2, this.y, SharedMat.spriteDust, 'dust');
                    } else {
                        let stepEffects = this._stepEffects || (this._stepEffects = []);
                        stepEffects.length = 0;
                        if (this.modifiers.miserPact) stepEffects.push('gold');
                        if (this.modifiers.fireTrail) stepEffects.push('embers');
                        if (this.modifiers.dashLightning) stepEffects.push('glitch');
                        if (this.modifiers.explosiveShield) stepEffects.push('void');

                        this._stepFxIdx = ((this._stepFxIdx || 0) + 1) % stepEffects.length;
                        let fx = stepEffects[this._stepFxIdx];
                        let ox = MathUtils.randomRange(-8, 8), oz = MathUtils.randomRange(-8, 8);

                        if (fx === 'gold') {
                            let p = Game.getParticle(); p.spawn(this.x + ox, 5, this.y + oz, SharedMat.spriteYellow, 'trail');
                            p.baseSize = 20; p.vy = 35;
                        } else if (fx === 'embers') {
                            let f = Game.getParticle(); f.spawn(this.x + ox, 5, this.y + oz, (Math.random() > 0.35 ? SharedMat.spriteRed : SharedMat.spriteYellow), 'flame');
                            f.baseSize = 22; f.vy = 55; f.vx *= 0.2; f.vz *= 0.2;
                        } else if (fx === 'glitch') {
                            let e = Game.getParticle(); e.spawn(this.x + ox, 8, this.y + oz, (this._stepFxIdx % 2 === 0 ? SharedMat.spriteBlue : SharedMat.spritePink), 'nova');
                            e.baseSize = 26; e.life = 0.12; e.maxLife = 0.12;
                        } else if (fx === 'void') {
                            let s = Game.getParticle(); s.spawn(this.x + ox, 4, this.y + oz, SharedMat.spriteBlackSmoke, 'dust'); s.baseSize = 26;
                            let v = Game.getParticle(); v.spawn(this.x, 6, this.y, SharedMat.spritePink, 'trail'); v.baseSize = 15;
                        }
                    }
                }
            }

            // 4. QUOTA SEGUENTE IL PROFILO 3D REALE DELLA FOSSA (Zero sprofondamento sul perimetro)
            let targetDepth = pitGroundY;
            if (inPit && !isIce && Game.currentThemeIndex === 1) {
                if (this.lavaTimer === undefined) this.lavaTimer = 0;
                this.lavaTimer += dt;
                if (this.lavaTimer >= 1.0) {
                    this.takeDamage(this.stats.maxHp * 0.10, 'hazard', false, false);
                    this.lavaTimer = 0;
                    AudioEngine.playLavaBurn();
                    Haptics.rumble(110, 0.60, 0.75, true);
                    for (let i = 0; i < 6; i++) {
                        let p = Game.getParticle();
                        p.spawn(this.x + MathUtils.randomRange(-6, 6), 4, this.y + MathUtils.randomRange(-6, 6), SharedMat.spriteRed, 'flame');
                        p.baseSize = MathUtils.randomRange(25, 40);
                        p.vy = MathUtils.randomRange(60, 150);
                    }
                }
            } else {
                this.lavaTimer = 0;
            }

            if (isVoidWalker && Game.frameCount % (AppSettings.useMobileLimits ? 6 : 4) === 0) {
                let p = Game.getParticle();
                let ox = MathUtils.randomRange(-7, 7), oz = MathUtils.randomRange(-7, 7);
                p.spawn(this.x + ox, 3, this.y + oz, Math.random() > 0.35 ? SharedMat.spriteBlackSmoke : SharedMat.spritePink, 'dust');
                p.baseSize = MathUtils.randomRange(16, 26);
                p.vy = MathUtils.randomRange(4, 12);
                p.vx = MathUtils.randomRange(-12, 12) - (this.slideDx || 0) * 25;
                p.vz = MathUtils.randomRange(-12, 12) - (this.slideDy || 0) * 25;
                p.life = MathUtils.randomRange(0.35, 0.55); p.maxLife = p.life;
            }

            let forwardX = Math.cos(displayAngle), forwardY = Math.sin(displayAngle);
            let strafeCross = (dx * forwardY) - (dy * forwardX);

            let activeBounce = 0.0;
            let targetPitch = 0.0;
            let targetRoll = 0.0;
            let targetYaw = 0.0;
            let sinW = 0.0, cosW = 1.0, absSin = 0.0;

            if (isVoidWalker) {
                // Solo Viandante del Vuoto levita costantemente
                activeBounce = Math.sin(Game.playTime * 4.5) * 2.2;
                this.mesh.position.y += ((targetDepth + activeBounce) - this.mesh.position.y) * Math.min(1, dt * 12);
                this.mesh.rotation.z = 0;
                this.modelParts.body.position.x = 0;
                targetPitch = 0.14 * this.moveBlend;
                targetRoll = (strafeCross * 0.15) * this.moveBlend;
            } else {
                // Passi con contatto a terra netto e spinta dal suolo (nessuna levitazione)
                this._groundY += (targetDepth - this._groundY) * Math.min(1, dt * 16.0);
                sinW = Math.sin(this.walkPhase);
                cosW = Math.cos(this.walkPhase);
                absSin = Math.abs(sinW);

                activeBounce = Math.pow(absSin, wp.arcPow) * wp.stepHeight * this.moveBlend;
                this.mesh.position.y = this._groundY + activeBounce;

                this.mesh.rotation.z = cosW * wp.waddleRoll * this.moveBlend;
                this.modelParts.body.position.x = cosW * wp.hipShift * this.moveBlend;
                targetPitch = (wp.pitch + absSin * wp.nodPitch) * this.moveBlend;
                targetRoll = strafeCross * wp.strafeRoll * this.moveBlend;
                targetYaw = cosW * wp.yawStep * this.moveBlend;
            }

            this.modelParts.body.rotation.x += (targetPitch - this.modelParts.body.rotation.x) * Math.min(1, dt * 10);
            this.modelParts.body.rotation.z += (targetRoll - this.modelParts.body.rotation.z) * Math.min(1, dt * 10);
            if (!this.isAttacking) {
                this.modelParts.body.rotation.y += (targetYaw - this.modelParts.body.rotation.y) * Math.min(1, dt * 12);
            }

            if (this.modelParts.head) {
                let headIdle = Math.sin(this.idlePhase) * 0.22;
                let headYOff = isVoidWalker
                    ? (Math.sin(this.idlePhase) * (0.22 + this.moveBlend * 0.18))
                    : (headIdle * (1.0 - this.moveBlend) + Math.sin(this.walkPhase * 2.0 - wp.headLag) * wp.headBob * this.moveBlend);
                this.modelParts.head.position.y = 17.0 + headYOff;
                this.modelParts.head.rotation.y = -this.modelParts.body.rotation.y * 0.65;
            }

            if (this.modelParts.scarf) {
                if (curSkin === 'crimson_inquisitor' || curSkin === 'cyber_phantom') {
                    this.modelParts.scarf.rotation.set(0, 0, 0);
                    this.modelParts.scarf.position.y = 12;
                } else if (curSkin === 'emerald_warden') {
                    let capeWave = Math.sin(this.idlePhase * 0.9) * 0.02 * (1.0 - this.moveBlend)
                        + Math.sin(this.walkPhase * 2.0 - 0.7) * 0.055 * this.moveBlend;
                    this.modelParts.scarf.rotation.set(0.03 + this.moveBlend * 0.12 + capeWave, 0, 0);
                    this.modelParts.scarf.position.y = 12;
                } else {
                    let colWave = isVoidWalker
                        ? Math.sin(this.idlePhase)
                        : (Math.sin(this.idlePhase) * (1.0 - this.moveBlend) + Math.sin(this.walkPhase * 2.0 - 0.5) * this.moveBlend);
                    let colRz = 0.012 + this.moveBlend * 0.023;
                    let colPy = 0.06 + this.moveBlend * 0.10;
                    this.modelParts.scarf.rotation.set(0, 0, colWave * colRz);
                    this.modelParts.scarf.position.y = 12 + colWave * colPy;
                }
            }

            let targetSwingSpd = isVoidWalker
                ? (isMoving ? 10.0 : 2.5)
                : (2.5 + (wp.freq * (0.50 + 0.50 * speedRatio) - 2.5) * this.moveBlend);
            if (this.swingPhase === undefined) { this.swingPhase = 0; this.currentSwingSpd = targetSwingSpd; }
            this.currentSwingSpd += (targetSwingSpd - this.currentSwingSpd) * Math.min(1, dt * 8.0);
            this.swingPhase += this.currentSwingSpd * dt;

            let restPose = this._cachedRestPose || PlayerGeometryBuilder.getRestPose(curSkin);
            let ampX = isVoidWalker ? (isMoving ? 2.2 : 0.45) : (0.42 + (wp.swingX - 0.42) * this.moveBlend);
            let ampY = isVoidWalker ? (isMoving ? 1.4 : 0.30) : (0.28 + (wp.swingY - 0.28) * this.moveBlend);
            let ampZ = isVoidWalker ? 0.0 : (wp.swingZ * this.moveBlend);
            let ampRz = isVoidWalker ? (isMoving ? 0.12 : 0.03) : (0.028 + (wp.swingRz - 0.028) * this.moveBlend);

            let targetX = 12 + Math.sin(this.swingPhase) * ampX;
            let targetY = 16 + Math.abs(Math.cos(this.swingPhase)) * ampY;
            let targetZ = 8 + Math.cos(this.swingPhase) * ampZ;
            let targetRotZ = restPose.rz + Math.sin(this.swingPhase) * ampRz;

            this.modelParts.weaponGroup.position.x += (targetX - this.modelParts.weaponGroup.position.x) * Math.min(1, dt * 12);
            this.modelParts.weaponGroup.position.y += (targetY - this.modelParts.weaponGroup.position.y) * Math.min(1, dt * 12);
            if (!this.isAttacking) {
                this.modelParts.weaponGroup.position.z += (targetZ - this.modelParts.weaponGroup.position.z) * Math.min(1, dt * 12);
                this.modelParts.weaponGroup.rotation.y += (restPose.ry - this.modelParts.weaponGroup.rotation.y) * Math.min(1, dt * 12);
                this.modelParts.weaponGroup.rotation.z += (targetRotZ - this.modelParts.weaponGroup.rotation.z) * Math.min(1, dt * 12);
            }

            this.light.position.x += (this.modelParts.weaponGroup.position.x + 2 - this.light.position.x) * dt * 18;
            this.light.position.y += (this.modelParts.weaponGroup.position.y + 18 - this.light.position.y) * dt * 18;
            this.light.position.z += (this.modelParts.weaponGroup.position.z + 12 - this.light.position.z) * dt * 18;

            if ((this.essence || this.overdrive || Game.ultimateActive) && Game.frameCount % (AppSettings.useMobileLimits ? 4 : 2) === 0) {
             let pMat = SharedMat.spriteWhite;
             if (Game.ultimateActive) pMat = SharedMat.spritePurple || SharedMat.spritePink;
             else if (this.essence === 'red') pMat = SharedMat.spriteRed;
                else if (this.essence === 'blue') pMat = SharedMat.spriteBlue;
                else if (this.essence === 'green') pMat = SharedMat.spriteGreen;

                let p = Game.getParticle();
                let wAngle = -this.mesh.rotation.y + Math.PI/2;
                let tipX = this.x + Math.cos(wAngle) * 12;
                let tipZ = this.y + Math.sin(wAngle) * 12;
               let tipY = 28 + Game.animFloat;

                p.spawn(tipX, tipY, tipZ, pMat, 'trail');
                p.baseSize = Game.ultimateActive ? 22 : 14;
                if (isMoving) {
                    p.vx = -dx * this.speed * 0.45;
                    p.vz = -dy * this.speed * 0.45;
                } else {
                    p.vx = MathUtils.randomRange(-10, 10);
                    p.vz = MathUtils.randomRange(-10, 10);
                }
                p.vy = MathUtils.randomRange(30, 80);
                p.life = 0.25; p.maxLife = 0.25;
            }

            if (this.hitSquashTimer > 0) {
                let hitSquash = 1.0 + (this.hitSquashTimer * 1.8);
                let hitStretch = 1.0 - (this.hitSquashTimer * 1.2);
                this.mesh.scale.set(massScale * hitSquash, massScale * hitStretch, massScale * hitSquash);
            } else if (!isVoidWalker && this.moveBlend > 0.01) {
                let sq = Math.cos(this.walkPhase * 2.0) * wp.squash * this.moveBlend;
                this.mesh.scale.set(massScale * (1.0 + sq * 0.55), massScale * (1.0 - sq), massScale * (1.0 + sq * 0.55));
            } else {
                this.mesh.scale.setScalar(massScale);
            }
        } else {
            this.dashTimer -= dt;
            this.mesh.position.y += (0 - this.mesh.position.y) * dt * 15;
            this.mesh.rotation.z = 0;
            this.modelParts.body.position.x = 0;
            this._groundY = 0;

            let progress = this.dashTimer / 0.25;
            let stretchCurve = Math.sin(progress * Math.PI);
            let stretch = 1.0 + (stretchCurve * 0.8);
            let squash = 1.0 - (stretchCurve * 0.4);
            this.mesh.scale.set(squash * massScale, squash * massScale, stretch * massScale);

            if (this.modifiers.fireTrail && Game.frameCount % 5 === 0) Game.getHazard().spawn(this.x, this.y, 24 * massScale, 2.0, this.stats.maxDmg * 0.8 * this.modifiers.dmgMult, 0xffaa00, 'fire');
            this.speed = dashSpeed;
            this.move(Math.cos(this.dashAngle), Math.sin(this.dashAngle), dt * 4.0);
            // Scia "afterimage" leggera del Dash + sbuffo contestuale al bioma (usa il pool particelle esistente)
            if (!AppSettings.isLow && Game.frameCount % (AppSettings.useMobileLimits ? 3 : 2) === 0 && Game.getParticle) {
                const dashMat = Game.ultimateActive
                    ? SharedMat.spritePurple
                    : (this.essence === 'red' ? SharedMat.spriteRed : (this.essence === 'green' ? SharedMat.spriteGreen : SharedMat.spriteBlue));
                const ghost = Game.getParticle();
                ghost.spawn(this.x - Math.cos(this.dashAngle) * 8, 16, this.y - Math.sin(this.dashAngle) * 8, dashMat, 'trail');
                ghost.vx = -Math.cos(this.dashAngle) * 26;
                ghost.vz = -Math.sin(this.dashAngle) * 26;
                ghost.vy = 6;
                ghost.baseSize = 26 * massScale;
                ghost.life = 0.17;
                ghost.maxLife = 0.17;
                if (!inPit) {
                    const puff = Game.getParticle();
                    const dTheme = Game.currentThemeIndex || 0;
                    const puffMat = dTheme === 2 ? SharedMat.spriteWhite : (dTheme === 1 ? SharedMat.spriteAsh : SharedMat.spriteDust);
                    puff.spawn(this.x - Math.cos(this.dashAngle) * 10, 2.0, this.y - Math.sin(this.dashAngle) * 10, puffMat, 'dust');
                    puff.vx = -Math.cos(this.dashAngle) * 44 + MathUtils.randomRange(-16, 16);
                    puff.vz = -Math.sin(this.dashAngle) * 44 + MathUtils.randomRange(-16, 16);
                    puff.vy = MathUtils.randomRange(16, 32);
                    puff.baseSize = dTheme === 2 ? 12 : 14;
                    puff.life = 0.22;
                    puff.maxLife = 0.22;
                }
            }
            if (this.modifiers.pathWind && Game.enemyGrid) {
                const windSearchRad = this.radius + 42;
                const nearWind = Game.enemyGrid.findNearby(this, windSearchRad);
                const dashDmg = ((this.stats.minDmg + this.stats.maxDmg) * 0.5) * 1.40 * this.modifiers.dmgMult * (Game.ultimateActive ? 2.0 : 1.0);
                for (let wi = 0; wi < nearWind.length; wi++) {
                    const we = nearWind[wi];
                    if (!we || we.dead || we.isPursuer || we.isEssencePod || this._dashHitIds.has(we.id)) continue;
                    const hitR = this.radius + (we.radius || 14) + 12;
                    if (MathUtils.distanceSq(this, we) <= hitR * hitR) {
                        this._dashHitIds.add(we.id);
                        we.takeDamage(dashDmg, this, false, false);
                        if (Game.getParticle) {
                            const sp = Game.getParticle();
                            sp.spawn(we.x, 18, we.y, SharedMat.spriteBlue, 'nova');
                            sp.baseSize = 48;
                            for (let s = 0; s < (AppSettings.isLow ? 2 : 4); s++) {
                                Game.getParticle().spawn(we.x, 18, we.y, s % 2 === 0 ? SharedMat.spriteWhite : SharedMat.spriteBlue, 'spark', this.dashAngle + (s - 1.5) * 0.28);
                            }
                        }
                    }
                }
            }
            if (this.modifiers.dashInvul && Game.enemyGrid) {
                const dashSlowRad = 110;
                const dashSlowRadSq = dashSlowRad * dashSlowRad;
                const nearDash = Game.enemyGrid.findNearby(this, dashSlowRad);
                for (let di = 0; di < nearDash.length; di++) {
                    const de = nearDash[di];
                    if (de && !de.dead && de.type !== 'crystal' && de.type !== 'crate' && de.type !== 'urn' && MathUtils.distanceSq(this, de) <= dashSlowRadSq) {
                        const wasSlowed = (de.slowedTimer || 0) > 0.2;
                        de.slowedTimer = Math.max(de.slowedTimer || 0, 1.5);
                        de.slowMult = Math.min(de.slowMult !== undefined ? de.slowMult : 1.0, 0.70);
                        de.slowType = 'blue';
                        if (!wasSlowed && Game.getParticle) {
                            const sp = Game.getParticle();
                            sp.spawn(de.x, 18, de.y, SharedMat.spriteBlue, 'spark');
                            sp.baseSize = 14;
                        }
                    }
                }
            }
            this.updatePitRipplesUniform(dt, true, Math.cos(this.dashAngle), Math.sin(this.dashAngle), inPit, isIce);
            if (inPit) {
                let dashEnv = Game.currentThemeIndex === 0 ? 'water' : (Game.currentThemeIndex === 1 ? 'lava' : 'ice');
                AudioEngine.playEnvironmentSound(dashEnv, true, dt * 1.6);
                if (!AppSettings.isLow && Game.frameCount % (AppSettings.useMobileLimits ? 4 : 2) === 0) {
                    let wake = Game.getParticle();
                    let wMat = isIce ? SharedMat.spriteWhite : (Game.currentThemeIndex === 0 ? SharedMat.spriteWhite : SharedMat.spriteRed);
                    wake.spawn(this.x - Math.cos(this.dashAngle) * 10, 2.5, this.y - Math.sin(this.dashAngle) * 10, wMat, isIce ? 'trail' : 'spark');
                    wake.vx = -Math.cos(this.dashAngle) * 70 + MathUtils.randomRange(-40, 40);
                    wake.vz = -Math.sin(this.dashAngle) * 70 + MathUtils.randomRange(-40, 40);
                    wake.vy = MathUtils.randomRange(65, 130);
                    wake.baseSize = MathUtils.randomRange(7, 12);
                    wake.life = 0.24;
                    wake.maxLife = 0.24;
                }
            }

            if (this.dashTimer <= 0) {
                this.isDashing = false;
                this.mesh.scale.setScalar(massScale);

                if (this.modifiers.dashLightning) {
                    this.triggerDashLightning();
                }
            }
        }

        this.attackTimer -= dt;
        if (isShooting && this.attackTimer <= 0 && !this.isDashing && !(this.overdrive && this.essence === 'red')) this.attack();
        let restPose = this._cachedRestPose || PlayerGeometryBuilder.getRestPose(curSkin);
        if (this.isAttacking) {
            this.attackSwing += dt * 14.5;
            if (this.attackSwing >= Math.PI) {
                this.isAttacking = false;
                this.modelParts.weaponGroup.rotation.set(restPose.rx, restPose.ry, restPose.rz);
                this.modelParts.weaponGroup.position.z = 8;
                this.modelParts.body.rotation.y = 0;
            } else {
                let prog = this.attackSwing / Math.PI;
                let sinSwing = Math.max(0, Math.sin(this.attackSwing));
                let windup = Math.sin(prog * Math.PI * 2.0);
                let wg = this.modelParts.weaponGroup;

                if (curSkin === 'cyber_phantom') {

                    let isLaserShot = (this.cyberShotCount === 0);
                    let kick = Math.sqrt(sinSwing) * (isLaserShot ? 1.25 : 1.0);
                    wg.rotation.x = -kick * 0.55;
                    wg.rotation.y = 0;
                    wg.rotation.z = restPose.rz;
                    wg.position.z = 8 - kick * 13.5;
                    this.modelParts.body.rotation.y = -kick * 0.10;
                } else if (curSkin === 'emerald_warden') {

                    wg.rotation.x = restPose.rx + sinSwing * 0.72;
                    wg.rotation.y = 0;
                    wg.rotation.z = restPose.rz;
                    wg.position.z = 8 + sinSwing * 14.0;
                    this.modelParts.body.rotation.y = sinSwing * 0.18;
                } else if (curSkin === 'crimson_inquisitor') {
                    // FALCE CREMISI: Fendente diagonale pulito in avanti (con ordine YXZ non ruota mai su se stessa!)
                    wg.rotation.x = restPose.rx - windup * 0.25 + sinSwing * 0.88;
                    wg.rotation.y = sinSwing * 0.28;
                    wg.rotation.z = -sinSwing * 0.25;
                    wg.position.z = 8 + sinSwing * 8.5;
                    this.modelParts.body.rotation.y = sinSwing * 0.22;
                } else if (curSkin === 'void_walker') {

                    wg.rotation.x = restPose.rx - windup * 0.22 + sinSwing * 0.92;
                    wg.rotation.y = sinSwing * 0.20;
                    wg.rotation.z = sinSwing * 0.24;
                    wg.position.z = 8 + sinSwing * 8.0;
                    this.modelParts.body.rotation.y = sinSwing * 0.20;
                } else if (curSkin === 'solar_archon') {

                    wg.rotation.x = restPose.rx - windup * 0.18 + sinSwing * 0.78;
                    wg.rotation.y = 0;
                    wg.rotation.z = restPose.rz;
                    wg.position.z = 8 + sinSwing * 11.5;
                    this.modelParts.body.rotation.y = sinSwing * 0.18;
                } else {

                    wg.rotation.x = restPose.rx - windup * 0.25 + sinSwing * 0.82;
                    wg.rotation.y = 0;
                    wg.rotation.z = restPose.rz;
                    wg.position.z = 8 + sinSwing * 7.0;
                    this.modelParts.body.rotation.y = sinSwing * 0.15;
                }
            }
        } else {
            this.modelParts.weaponGroup.rotation.x += (restPose.rx - this.modelParts.weaponGroup.rotation.x) * Math.min(1, dt * 14);
        }

        const isDarknessFloor = !!(Game.isCorrupted && !Game.isBossFloor && Game.corruptedType === 'darkness');
        let stackBonus = (this.essenceList ? this.essenceList.length : 0) * 0.20;
        let baseInt = isDarknessFloor
            ? (Game.ultimateActive ? 6.0 : (this.overdrive ? 4.8 : (this.essence ? (4.2 + stackBonus) : 4.0)))
            : (Game.ultimateActive ? 3.8 : (this.overdrive ? 3.4 : (this.essence ? (2.5 + stackBonus) : 2.0)));
        let flicker = (Math.sin(Game.playTime * 4.3) * 0.08) + (Math.sin(Game.playTime * 7.8) * 0.08);
        let attackSwingPulse = this.isAttacking ? Math.max(0, Math.sin(this.attackSwing)) : 0.0;
        let attackIntensityBurst = attackSwingPulse * 0.6;
        let baseRadius = isDarknessFloor
            ? (AppSettings.useMobileLimits ? 500 : 750)
            : AppSettings.playerLightRadius;
        let attackRadiusBurst = attackSwingPulse * 140;

        this.light.intensity = baseInt + flicker + attackIntensityBurst;
        this.light.distance = baseRadius + attackRadiusBurst;

        let baseOpacity = (this.overdrive || Game.ultimateActive) ? 0.80 : (this.essence ? 0.68 : 0.48);
        this.fakeBloom.material.opacity = Math.max(0.2, Math.min(0.88, baseOpacity + (flicker * 0.25) + (attackSwingPulse * 0.15)));
        if (this.weaponCoreBloom) {
            let corePulse = 1.0 + attackSwingPulse * 0.25;
            let baseCore = this.fakeBloom.scale.x * 0.40 * corePulse;
            this.weaponCoreBloom.scale.set(baseCore, baseCore, 1);
        }

        if (this.modelParts.accentMesh) {
            let moveB = this.isDashing ? 1.0 : (this.moveBlend || 0);
            if (curSkin === 'void_walker') {
                this.modelParts.accentMesh.rotation.y += dt * (2.5 + attackSwingPulse * 5.5);
                let voidFlare = 1.0 + attackSwingPulse * 0.16;
                this.modelParts.accentMesh.scale.set(voidFlare, 1.0, voidFlare);
            } else if (curSkin === 'solar_archon') {
                let idleWing = Math.sin(this.idlePhase || 0) * 0.04;
                let walkWing = Math.sin((this.walkPhase || 0) * 2.0) * 0.065;
                let wingBreath = idleWing * (1.0 - moveB) + walkWing * moveB;
                let wingFlare = 1.0 + moveB * 0.06 + wingBreath + attackSwingPulse * 0.24;
                this.modelParts.accentMesh.scale.set(wingFlare, 1.0 + moveB * 0.04 + attackSwingPulse * 0.12, 1.0);
                this.modelParts.accentMesh.rotation.set(-moveB * 0.09 - attackSwingPulse * 0.10, 0, 0);
            } else if (curSkin === 'cyber_phantom') {
                let finFlare = 1.0 + moveB * 0.10 + attackSwingPulse * 0.18;
                this.modelParts.accentMesh.scale.set(finFlare, 1.0, 1.0 + moveB * 0.06);
                this.modelParts.accentMesh.rotation.set(-moveB * 0.12 - attackSwingPulse * 0.08, 0, 0);
            }
        }

        if (this.activePetList && this.activePetList.length > 0) {
            let count = this.activePetList.length;
            let baseOrbit = Game.playTime * 2.2;
            for (let i = 0; i < count; i++) {
                let pet = this.activePetList[i];
                let a = baseOrbit + (Math.PI * 2 / count) * i;
                let px = Math.cos(a) * 24;
                let py = 28 + Math.sin(Game.playTime * 4.5 + i * 1.5) * 3.5;
                let pz = Math.sin(a) * 24;
                pet.position.set(px, py, pz);
                if (pet !== this.relicPetMeshes.skull || !(this._skullCritPop > 0)) {
                    pet.rotation.y += dt * 2.6;
                }
            }

            if (this._grimoireCastPop > 0) {
                this._grimoireCastPop -= dt;
                this.relicPetMeshes.grimoire.scale.setScalar(1.0 + (this._grimoireCastPop / 0.3) * 0.65);
            } else if (this.relicPetMeshes.grimoire.visible) {
                this.relicPetMeshes.grimoire.scale.setScalar(1.0);
            }

            if (this._skullCritPop > 0) {
                this._skullCritPop = Math.max(0, this._skullCritPop - dt);
                let popRatio = this._skullCritPop / 0.24;
                this.relicPetMeshes.skull.scale.setScalar(1.0 + popRatio * 0.75);
                if (this._skullAimAngle !== undefined) {
                    this.relicPetMeshes.skull.rotation.y = (-this._skullAimAngle + Math.PI / 2) - (this.mesh ? this.mesh.rotation.y : 0);
                }
                if (this.relicPetMeshes.skull.userData && this.relicPetMeshes.skull.userData.glow) {
                    let gSz = 30 + popRatio * 14;
                    this.relicPetMeshes.skull.userData.glow.scale.set(gSz, gSz, 1);
                }
            } else if (this.relicPetMeshes.skull.visible) {
                this.relicPetMeshes.skull.scale.setScalar(1.0);
                if (this.relicPetMeshes.skull.userData && this.relicPetMeshes.skull.userData.glow) {
                    this.relicPetMeshes.skull.userData.glow.scale.set(30, 30, 1);
                }
            }

            if (this.modifiers.flowMastery && this.relicPetMeshes.box) {
                let isHighFlow = Game.combo > 50;
                let boxData = this.relicPetMeshes.box.userData;
                boxData.wireMat.color.setHex(isHighFlow ? 0xfbbf24 : 0x00ddff);
                boxData.bGlow.material = isHighFlow ? SharedMat.spriteYellow : SharedMat.spriteBlue;
                if (boxData.outerRing) boxData.outerRing.rotation.x += dt * (isHighFlow ? 9.0 : 3.0);
                this.relicPetMeshes.box.scale.setScalar(isHighFlow ? 1.25 : 1.0);
                if (isHighFlow) {
                    this.relicPetMeshes.box.rotation.x += dt * 5.5;
                    if (Game.frameCount % (AppSettings.useMobileLimits ? 8 : 5) === 0) {
                        let fp = Game.getParticle();
                        fp.spawn(this.x + MathUtils.randomRange(-16, 16), 26, this.y + MathUtils.randomRange(-16, 16), SharedMat.spriteYellow, 'spark');
                        fp.baseSize = 14;
                    }
                }
            }

            if (this.modifiers.ionBattery && this.relicPetMeshes.wisp) {
                let wData = this.relicPetMeshes.wisp.userData;
                if (wData.wRing1) wData.wRing1.rotation.z += dt * 8.0;
                if (wData.wRing2) wData.wRing2.rotation.x -= dt * 8.0;
            }
        }

        this.mesh.updateMatrix();

        if (this.isDashing) {
            this._ghostSpawnTimer -= dt;
            if (this._ghostSpawnTimer <= 0) {
                this._ghostSpawnTimer = 0.045;
                let g = this.dashGhosts[this._ghostIdx];
                this._ghostIdx = (this._ghostIdx + 1) % this.dashGhosts.length;
                g.life = 0.22;

                let dashColors = this._dashColors || (this._dashColors = []);
                dashColors.length = 0;
                if (this.essence) dashColors.push(ESSENCE_COLORS[this.essence]);
                if (this.modifiers.dashLightning) dashColors.push(0x00ddff, 0xff00aa);
                if (this.modifiers.explosiveShield) dashColors.push(0x9333ea);
                if (this.modifiers.fireTrail) dashColors.push(0xff4400);
                if (this.modifiers.miserPact) dashColors.push(0xffd700);
                if (dashColors.length === 0) dashColors.push(0xffdd22);

                let gColor = dashColors[this._ghostIdx % dashColors.length];
                g.mat.color.setHex(gColor);
                g.mat.opacity = 0.55;
                g.mesh.position.set(this.x, this.mesh.position.y + 12 * massScale, this.y);
                g.mesh.rotation.set(0.25, this.mesh.rotation.y, 0);
                g.mesh.scale.setScalar(massScale);
                g.mesh.updateMatrix();
                g.mesh.visible = true;
            }
        }
        for (let i = 0; i < this.dashGhosts.length; i++) {
            let g = this.dashGhosts[i];
            if (g.life > 0) {
                g.life -= dt;
                if (g.life <= 0) g.mesh.visible = false;
                else g.mat.opacity = (g.life / 0.22) * 0.55;
            }
        }
        this.updateJanusClones(dt);
        this.updateKineticEchoes(dt);
        this.updateRunicOrbs(dt);
   }

    _createRunicOrbSlot(index) {
        const coreMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
        const shellMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending, depthWrite: false, wireframe: true });
        const ringMat = new THREE.MeshBasicMaterial({ color: 0xa855f7, transparent: true, opacity: 0.88, blending: THREE.AdditiveBlending, depthWrite: false });
        const glowMat = new THREE.SpriteMaterial({ map: GLOW_TEX, color: 0x38bdf8, transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending, depthWrite: false });

        const group = new THREE.Group();
        group.matrixAutoUpdate = false;
        group.visible = false;

        const coreMesh = new THREE.Mesh(SharedGeo.icosahedron, coreMat);
        coreMesh.scale.setScalar(5.8);

        const shellMesh = new THREE.Mesh(SharedGeo.icosahedron, shellMat);
        shellMesh.scale.setScalar(7.6);

        const ringMesh = new THREE.Mesh(SharedGeo.torus, ringMat);
        ringMesh.scale.set(10.5, 10.5, 2.0);
        ringMesh.rotation.x = Math.PI * 0.35;

        const glowSprite = new THREE.Sprite(glowMat);
        glowSprite.scale.set(32, 32, 1);

        group.add(coreMesh, shellMesh, ringMesh, glowSprite);
        if (typeof Game !== 'undefined' && Game.scene) Game.scene.add(group);

        return {
            index,
            x: this.x,
            y: this.y,
            interceptCd: 0,
            popTimer: 0,
            healCd: 0,
            hitTimes: new Map(),
            group, coreMesh, shellMesh, ringMesh, glowSprite,
            coreMat, shellMat, ringMat, glowMat
        };
    }

    clearRunicOrbs(resetCd = true) {
        if (!this.runicOrbs) return;
        for (let i = 0; i < this.runicOrbs.length; i++) {
            const orb = this.runicOrbs[i];
            if (resetCd) {
                orb.interceptCd = 0;
                orb.popTimer = 0;
                orb.healCd = 0;
            }
            if (orb.hitTimes) orb.hitTimes.clear();
            if (orb.group) orb.group.visible = false;
        }
    }

    updateRunicOrbs(dt) {
        if (!this.runicOrbs || this.runicOrbs.length === 0) return;
        if (!this.modifiers || !this.modifiers.runicOrbs || this.dead) {
            for (let i = 0; i < this.runicOrbs.length; i++) {
                if (this.runicOrbs[i].group) this.runicOrbs[i].group.visible = false;
            }
            return;
        }

        const orbElem = this.essence || ((this.essenceList && this.essenceList.length > 0) ? this.essenceList[this.essenceList.length - 1] : null);
        let coreHex = 0x38bdf8;
        let ringHex = 0xc084fc;
        let pMat = SharedMat.spriteBlue;
        if (orbElem === 'red') {
            coreHex = ESSENCE_COLORS.red;
            ringHex = 0xff7788;
            pMat = SharedMat.spriteRed;
        } else if (orbElem === 'blue') {
            coreHex = ESSENCE_COLORS.blue;
            ringHex = 0x7dd3fc;
            pMat = SharedMat.spriteBlue;
        } else if (orbElem === 'green') {
            coreHex = ESSENCE_COLORS.green;
            ringHex = 0x86efac;
            pMat = SharedMat.spriteGreen;
        }

        const now = (typeof Game !== 'undefined' && Game.playTime) ? Game.playTime : 0;
        const orbitRad = 46;
        const baseAng = now * 3.1;
        const orbDmg = ((this.stats.minDmg + this.stats.maxDmg) * 0.5) * 0.55 * this.modifiers.dmgMult;

        for (let i = 0; i < this.runicOrbs.length; i++) {
            const orb = this.runicOrbs[i];
            if (orb.group && !orb.group.parent && Game.scene) Game.scene.add(orb.group);

            const ang = baseAng + i * Math.PI;
            orb.x = this.x + Math.cos(ang) * orbitRad;
            orb.y = this.y + Math.sin(ang) * orbitRad;
            const orbH = 20 + Math.sin(now * 5.2 + i * Math.PI) * 3.0;

            if (orb.healCd > 0) orb.healCd = Math.max(0, orb.healCd - dt);
            if (orb.interceptCd > 0) {
                orb.interceptCd = Math.max(0, orb.interceptCd - dt);
                if (orb.interceptCd <= 0) {
                    orb.popTimer = 0.28;
                    if (typeof Game !== 'undefined' && Game.getParticle) {
                        const rp = Game.getParticle();
                        rp.spawn(orb.x, orbH, orb.y, pMat, 'nova');
                        rp.baseSize = 36;
                    }
                }
            }
            if (orb.popTimer > 0) orb.popTimer = Math.max(0, orb.popTimer - dt);

            const ready = orb.interceptCd <= 0;
            const popBoost = orb.popTimer > 0 ? (1.0 + (orb.popTimer / 0.28) * 0.42) : 1.0;

            if (orb._lastCoreHex !== coreHex) {
                if (orb.coreMat) orb.coreMat.color.setHex(coreHex);
                if (orb.ringMat) orb.ringMat.color.setHex(ringHex);
                if (orb.glowMat) orb.glowMat.color.setHex(coreHex);
                orb._lastCoreHex = coreHex;
            }
            if (orb.ringMat) {
                orb.ringMat.opacity = ready ? 0.88 : (0.16 + 0.24 * (1.0 - orb.interceptCd / 2.0));
            }
            if (orb.shellMat) orb.shellMat.opacity = ready ? 0.72 : 0.32;
            if (orb.glowMat) {
                orb.glowMat.opacity = ready ? 0.76 : 0.40;
            }
            if (orb.coreMesh) {
                orb.coreMesh.rotation.y += dt * 4.5;
                orb.coreMesh.rotation.x += dt * 2.8;
                orb.coreMesh.scale.setScalar(5.8 * popBoost);
            }
            if (orb.shellMesh) {
                orb.shellMesh.rotation.y -= dt * 3.2;
                orb.shellMesh.rotation.z += dt * 2.4;
                orb.shellMesh.scale.setScalar((ready ? 7.6 : 6.4) * popBoost);
            }
            if (orb.ringMesh) {
                orb.ringMesh.rotation.z += dt * (ready ? 6.2 : 1.8);
                const rScale = (ready ? 10.5 : 7.4) * popBoost;
                orb.ringMesh.scale.set(rScale, rScale, 2.0);
            }
            if (orb.group) {
                orb.group.position.set(orb.x, orbH, orb.y);
                orb.group.visible = true;
                orb.group.updateMatrix();
            }

            // 1. Intercettazione proiettili nemici (CD 2s per sfera) — usa la lista compatta attiva se disponibile
            const orbProjs = (typeof Game !== 'undefined') ? (Game.activeProjectiles || Game.projectiles) : null;
            if (ready && orbProjs) {
                for (let j = 0, pLen = orbProjs.length; j < pLen; j++) {
                    const pr = orbProjs[j];
                    if (!pr || !pr.active || pr.owner === 'player' || pr.type === 'fire_shape') continue;
                    const hitR = 22 + (pr.radius || 8);
                    const dx = pr.x - orb.x;
                    const dy = pr.y - orb.y;
                    if (dx * dx + dy * dy <= hitR * hitR) {
                        pr.destroy();
                        orb.interceptCd = 2.0;
                        orb.popTimer = 0.24;
                        if (Game.getParticle) {
                            const nv = Game.getParticle();
                            nv.spawn(orb.x, orbH, orb.y, pMat, 'nova');
                            nv.baseSize = 52;
                            const spCnt = (typeof AppSettings !== 'undefined' && AppSettings.isLow) ? 2 : 4;
                            for (let s = 0; s < spCnt; s++) {
                                Game.getParticle().spawn(orb.x, orbH, orb.y, s % 2 === 0 ? pMat : SharedMat.spriteWhite, 'spark', (Math.PI * 2 / spCnt) * s);
                            }
                        }
                        if (typeof AudioEngine !== 'undefined' && AudioEngine.playShieldAbsorb) {
                            AudioEngine.playShieldAbsorb('projectile', 1);
                        }
                        break;
                    }
                }
            }

            // 2. Danno da contatto ai nemici + effetto elementale dell'essenza attiva
            if (typeof Game !== 'undefined' && Game.enemyGrid && Game.enemyGrid.findNearby) {
                const nearby = Game.enemyGrid.findNearby(orb, 40);
                for (let j = 0; j < nearby.length; j++) {
                    const e = nearby[j];
                    if (!e || e.dead || e.active === false || e.isPursuer || e.isEssencePod) continue;
                    const hitR = 16 + (e.radius || 14);
                    const dx = e.x - orb.x;
                    const dy = e.y - orb.y;
                    if (dx * dx + dy * dy > hitR * hitR) continue;

                    const lastHit = orb.hitTimes.get(e.id);
                    if (lastHit !== undefined && (now - lastHit) < 0.45) continue;
                    orb.hitTimes.set(e.id, now);

                    e.takeDamage(orbDmg, this, false, false);
                    if (Game.getParticle) {
                        Game.getParticle().spawn(e.x, 18, e.y, pMat, 'spark');
                    }

                    if (!e.dead && orbElem === 'red') {
                        if (!e.burnInstances) e.burnInstances = [];
                        if (e.burnInstances.length < 4) {
                            e.burnInstances.push({ dps: orbDmg * 0.36, timer: 2.5 });
                        }
                    } else if (!e.dead && orbElem === 'blue') {
                        e.slowedTimer = Math.max(e.slowedTimer || 0, 2.0);
                        e.slowMult = Math.min(e.slowMult !== undefined ? e.slowMult : 1.0, 0.65);
                        e.slowType = 'blue';
                    } else if (orbElem === 'green' && this.stats.hp < this.stats.maxHp && orb.healCd <= 0) {
                        const healScale = Game.getHealScale ? Game.getHealScale() : 1.0;
                        const healAmt = this.stats.maxHp * 0.006 * healScale;
                        this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + healAmt);
                        orb.healCd = 0.65;
                        if (healAmt >= 1 && Game.getFloatingText) {
                            Game.getFloatingText().spawn(this.x, this.y + 18, `+${Math.round(healAmt)}`, '#4ade80', 18);
                        }
                    }
                }
                if (orb.hitTimes.size > 32) {
                    for (const [k, t] of orb.hitTimes.entries()) {
                        if (now - t > 1.5) orb.hitTimes.delete(k);
                    }
                }
            }
        }
    }

    _createSpectralCloneSlot(initHex, isEcho = false) {
        let cHolMat = new THREE.MeshBasicMaterial({ color: initHex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
        let cRingMat = new THREE.MeshBasicMaterial({ color: initHex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
        let cGlowMat = new THREE.SpriteMaterial({ map: GLOW_TEX, color: initHex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });

        let cGroup = new THREE.Group();
        cGroup.matrixAutoUpdate = false;
        cGroup.visible = false;

        let cBody = new THREE.Mesh(this.modelParts.body.geometry, cHolMat);
        cBody.position.set(0, 12, 0);
        let cHead = new THREE.Mesh(this.modelParts.head.geometry, cHolMat);
        cHead.position.set(0, 17, 0);
        cBody.add(cHead);

        let cWeapon = new THREE.Group();
        cWeapon.rotation.order = 'YXZ';
        cWeapon.position.set(12, 16, 8);
        let cStaff = new THREE.Mesh(this.modelParts.staff.geometry, cHolMat);
        let cGem = new THREE.Mesh(this.modelParts.staffGem.geometry, cHolMat);
        cGem.position.copy(this.modelParts.staffGem.position);
        cWeapon.add(cStaff, cGem);

        let cRing = new THREE.Mesh(SharedGeo.torus, cRingMat);
        cRing.rotation.x = -Math.PI / 2;
        cRing.position.set(0, 1.4, 0);
        cRing.scale.set(20, 20, 2.2);

        let cGlow = new THREE.Sprite(cGlowMat);
        cGlow.position.set(0, 16, 0);
        cGlow.scale.set(44, 44, 1);

        cGroup.add(cBody, cWeapon, cRing, cGlow);
        Game.scene.add(cGroup);

        return {
            active: false,
            isJanusClone: !isEcho,
            isKineticEcho: !!isEcho,
            state: 'idle',
            radius: 16,
            x: 0, y: 0, angle: 0,
            life: 0, maxLife: isEcho ? 6.0 : 5.0,
            detonateTimer: 0, detonateDmg: 0,
            recoil: 0, baseColor: initHex,
            _flameCd: 0,
            group: cGroup,
            bodyMesh: cBody,
            headMesh: cHead,
            weaponGroup: cWeapon,
            staffMesh: cStaff,
            gemMesh: cGem,
            ringMesh: cRing,
            glowSprite: cGlow,
            holoMat: cHolMat,
            ringMat: cRingMat,
            glowMat: cGlowMat
        };
    }

    clearJanusClones() {
        if (!this.janusClones) return;
        for (let i = 0; i < this.janusClones.length; i++) {
            let c = this.janusClones[i];
            c.active = false;
            c.life = 0;
            c._flameCd = 0;
            if (c.group) c.group.visible = false;
        }
    }

    spawnJanusClone(sourceKind = 'shield') {
        if (!this.modifiers.janusMirror || this.dead || !this.janusClones || this.janusClones.length === 0) return;
        let slot = null;
        for (let i = 0; i < this.janusClones.length; i++) {
            if (!this.janusClones[i].active) { slot = this.janusClones[i]; break; }
        }
        if (!slot) {
            slot = this.janusClones[0].life <= this.janusClones[1].life ? this.janusClones[0] : this.janusClones[1];
        }
        let cHex = (sourceKind === 'ultimate') ? 0xc084fc : 0x38bdf8;
        let matGlow = (sourceKind === 'ultimate') ? (SharedMat.spritePurple || SharedMat.spritePink) : SharedMat.spriteBlue;

        slot.active = true;
        slot.x = this.x;
        slot.y = this.y;
        slot.life = 5.0;
        slot.maxLife = 5.0;
        slot.angle = this.angle;
        slot.recoil = 0;
        slot._flameCd = 0;
        slot.baseColor = cHex;

        slot.holoMat.color.setHex(cHex);
        slot.ringMat.color.setHex(cHex);
        slot.glowMat.color.setHex(cHex);
        slot.holoMat.opacity = 0.62;
        slot.ringMat.opacity = 0.78;
        slot.glowMat.opacity = 0.48;

        slot.group.position.set(slot.x, 0, slot.y);
        slot.group.rotation.set(0, -slot.angle + Math.PI / 2, 0);
        slot.group.visible = true;
        slot.group.updateMatrix();

        let nova = Game.getParticle();
        nova.spawn(slot.x, 18, slot.y, matGlow, 'nova');
        nova.baseSize = 90;
        let spCount = AppSettings.isLow ? 3 : 6;
        for (let i = 0; i < spCount; i++) {
            let a = (Math.PI * 2 / spCount) * i;
            Game.getParticle().spawn(slot.x + Math.cos(a) * 14, 18, slot.y + Math.sin(a) * 14, i % 2 === 0 ? matGlow : SharedMat.spriteWhite, 'spark', a);
        }
    }

    _getJanusAimAngle(slot) {
        if (!slot) return this.angle;
        let best = null;
        let bestPrio = -1;
        let bestDistSq = Infinity;
        if (typeof Game !== 'undefined' && Game.enemyGrid && typeof Game.enemyGrid.findNearby === 'function') {
            let nearby = Game.enemyGrid.findNearby(slot, 680);
            for (let i = 0, len = nearby.length; i < len; i++) {
                let e = nearby[i];
                if (!e || e.dead || e.isDying || !e.active || e.type === 'crystal' || e.type === 'crate' || e.type === 'urn') continue;
                let dSq = MathUtils.distanceSq(slot, e);
                if (dSq > 680 * 680) continue;
                let prio = e.isBoss ? 3 : (e.isMegaElite ? 2 : (e.isElite ? 1 : 0));
                if (prio > bestPrio || (prio === bestPrio && dSq < bestDistSq)) {
                    best = e;
                    bestPrio = prio;
                    bestDistSq = dSq;
                }
            }
        }
        return best ? Math.atan2(best.y - slot.y, best.x - slot.x) : this.angle;
    }

    updateJanusClones(dt) {
        if (!this.janusClones) return;
        let restPose = this._cachedRestPose || PlayerGeometryBuilder.getRestPose(SkinSystem.selectedId);
        for (let i = 0; i < this.janusClones.length; i++) {
            let c = this.janusClones[i];
            if (!c.active) continue;
            c.life -= dt;
            if (c._flameCd > 0) c._flameCd -= dt;
            if (c.life <= 0) {
                c.active = false;
                c.group.visible = false;
                let pop = Game.getParticle();
                pop.spawn(c.x, 18, c.y, SharedMat.spriteBlue, 'nova');
                pop.baseSize = 60;
                continue;
            }
            c._aimCd = (c._aimCd || 0) - dt;
            if (c._aimCd <= 0 || c._cachedAim === undefined) {
                c._cachedAim = this._getJanusAimAngle(c);
                c._aimCd = 0.12;
            }
            let diff = MathUtils.wrapAngle(c._cachedAim - c.angle);
            c.angle = MathUtils.wrapAngle(c.angle + diff * Math.min(1.0, dt * 16.0));

            if (c.recoil > 0) c.recoil = Math.max(0, c.recoil - dt * 5.0);
            let fade = c.life < 0.45 ? Math.max(0, c.life / 0.45) : 1.0;
            let pulse = 0.56 + Math.sin(Game.playTime * 11.0 + i * 2.0) * 0.10;
            c.holoMat.opacity = pulse * fade;
            c.ringMat.opacity = (0.72 + Math.sin(Game.playTime * 8.0 + i) * 0.14) * fade;
            c.glowMat.opacity = 0.44 * fade;

            let hoverY = 2.0 + Math.sin(Game.playTime * 4.8 + i * 1.7) * 2.2;
            c.group.position.set(c.x, hoverY, c.y);
            c.group.rotation.set(0, -c.angle + Math.PI / 2, 0);
            c.ringMesh.rotation.z += dt * 3.5;
            c.ringMesh.position.y = 1.4 - hoverY;
            c.weaponGroup.rotation.set(restPose.rx + c.recoil * 0.48, restPose.ry, restPose.rz);
            c.weaponGroup.position.z = 8 + c.recoil * 5.5;
            c.group.updateMatrix();
        }
    }

    clearKineticEchoes() {
        if (!this.kineticEchoes) return;
        for (let i = 0; i < this.kineticEchoes.length; i++) {
            let e = this.kineticEchoes[i];
            e.active = false;
            e.state = 'idle';
            e.life = 0;
            e.detonateTimer = 0;
            e.detonateDmg = 0;
            e._flameCd = 0;
            if (e.group) {
                e.group.scale.setScalar(1.0);
                e.group.visible = false;
            }
        }
    }

    spawnKineticEcho(ox, oy, aimAngle) {
        if (!this.modifiers.kineticEcho || this.dead || !this.kineticEchoes || this.kineticEchoes.length === 0) return;
        if (!Number.isFinite(ox) || !Number.isFinite(oy)) return;
        let slot = null;
        for (let i = 0; i < this.kineticEchoes.length; i++) {
            if (!this.kineticEchoes[i].active) { slot = this.kineticEchoes[i]; break; }
        }
        if (!slot) {
            for (let i = 0; i < this.kineticEchoes.length; i++) {
                let cand = this.kineticEchoes[i];
                if (cand.state === 'waiting' && (!slot || cand.life < slot.life)) slot = cand;
            }
            if (!slot) {
                for (let i = 0; i < this.kineticEchoes.length; i++) {
                    let cand = this.kineticEchoes[i];
                    if (!slot || cand.detonateTimer < slot.detonateTimer) slot = cand;
                }
                if (slot && slot.active && slot.state === 'detonating') {
                    this._detonateKineticEcho(slot);
                }
            }
            if (!slot) slot = this.kineticEchoes[0];
        }

        const cHex = 0x2dd4bf;
        slot.active = true;
        slot.state = 'waiting';
        slot.x = ox;
        slot.y = oy;
        slot.life = 6.0;
        slot.maxLife = 6.0;
        slot.detonateTimer = 0;
        slot.detonateDmg = 0;
        slot.angle = Number.isFinite(aimAngle) ? MathUtils.wrapAngle(aimAngle) : (Number.isFinite(this.angle) ? MathUtils.wrapAngle(this.angle) : 0);
        slot.recoil = 0;
        slot._flameCd = 0;
        slot.baseColor = cHex;

        slot.holoMat.color.setHex(cHex);
        slot.ringMat.color.setHex(cHex);
        slot.glowMat.color.setHex(cHex);
        slot.holoMat.opacity = 0.68;
        slot.ringMat.opacity = 0.80;
        slot.glowMat.opacity = 0.50;

        slot.ringMesh.scale.set(20, 20, 2.2);
        slot.group.scale.setScalar(1.0);
        slot.group.position.set(slot.x, 0, slot.y);
        slot.group.rotation.set(0, -slot.angle + Math.PI / 2, 0);
        slot.group.visible = true;
        slot.group.updateMatrix();

        let matGlow = SharedMat.spriteGreen || SharedMat.spriteBlue;
        let nova = Game.getParticle();
        nova.spawn(slot.x, 18, slot.y, matGlow, 'nova');
        nova.baseSize = 84;
        let spCount = AppSettings.isLow ? 3 : 6;
        for (let i = 0; i < spCount; i++) {
            let a = (Math.PI * 2 / spCount) * i;
            Game.getParticle().spawn(slot.x + Math.cos(a) * 14, 18, slot.y + Math.sin(a) * 14, i % 2 === 0 ? matGlow : SharedMat.spriteWhite, 'spark', a);
        }
    }

    _detonateKineticEcho(slot) {
        if (!slot || !slot.active) return;
        let sx = slot.x, sy = slot.y;
        let blastDmg = slot.detonateDmg || (((this.stats.minDmg + this.stats.maxDmg) * 0.5) * this.modifiers.dmgMult * 2.00);

        slot.active = false;
        slot.state = 'idle';
        slot.detonateTimer = 0;
        slot.group.scale.setScalar(1.0);
        slot.group.visible = false;

        let blastRad = 155;
        if (Number.isFinite(sx) && Number.isFinite(sy) && typeof Game !== 'undefined' && Game.enemyGrid && typeof Game.enemyGrid.findNearby === 'function') {
            const blastCenter = { x: sx, y: sy, radius: 16 };
            let nearby = Game.enemyGrid.findNearby(blastCenter, blastRad + 40);
            const prevHitSource = Game._activeHitSourcePos;
            Game._activeHitSourcePos = blastCenter;
            try {
                for (let i = 0, len = nearby.length; i < len; i++) {
                    let e = nearby[i];
                    if (!e || e.dead || e.isDying || !e.active) continue;
                    let maxR = blastRad + (e.radius || 16);
                    let dx = e.x - sx, dy = e.y - sy;
                    let dSq = dx * dx + dy * dy;
                    if (dSq <= maxR * maxR) {
                        e.takeDamage(blastDmg, this, false, true);
                        if (!e.dead && !e.isPursuer && e.type !== 'crystal' && e.push) {
                            let dist = Math.sqrt(dSq) || 1;
                            e.push(dx / dist, dy / dist, e.isBoss ? 6 : 22);
                        }
                    }
                }
            } finally {
                Game._activeHitSourcePos = prevHitSource;
            }
        }

        if (Game.getHazard) Game.getHazard().spawn(sx, sy, blastRad, 0.36, 0, 0x2dd4bf, 'nova_ring');
        if (Game.spawnLightFlash) Game.spawnLightFlash(sx, sy, 0x2dd4bf, 5.5, 360, 0.22);
        let bNova = Game.getParticle();
        bNova.spawn(sx, 18, sy, SharedMat.spriteWhite, 'nova');
        bNova.baseSize = 150;
        let spCount = AppSettings.isLow ? 5 : (AppSettings.useMobileLimits ? 9 : 16);
        for (let i = 0; i < spCount; i++) {
            let a = (Math.PI * 2 / spCount) * i;
            let sp = Game.getParticle();
            sp.spawn(sx, 18, sy, i % 2 === 0 ? (SharedMat.spriteBlue || SharedMat.spriteGreen) : SharedMat.spriteWhite, 'spark', a);
            sp.vx = Math.cos(a) * MathUtils.randomRange(240, 480);
            sp.vz = Math.sin(a) * MathUtils.randomRange(240, 480);
            sp.vy = MathUtils.randomRange(60, 160);
            sp.baseSize = MathUtils.randomRange(14, 22);
        }
        Game.addTrauma(0.35);
        AudioEngine.playShoot('explosive_arrow', false);
    }

    updateKineticEchoes(dt) {
        if (!this.kineticEchoes) return;
        if (!Player._echoColors) {
            Player._echoColors = {
                teal: new THREE.Color(0x2dd4bf),
                burst: new THREE.Color(0xfef08a),
                hot: new THREE.Color(0xff5577)
            };
        }
        const cols = Player._echoColors;
        let restPose = this._cachedRestPose || PlayerGeometryBuilder.getRestPose(SkinSystem.selectedId);
        for (let i = 0; i < this.kineticEchoes.length; i++) {
            let e = this.kineticEchoes[i];
            if (!e.active) continue;
            if (e._flameCd > 0) e._flameCd -= dt;

            if (e.state === 'detonating') {
                e.detonateTimer -= dt;
                if (e.detonateTimer <= 0) {
                    this._detonateKineticEcho(e);
                    continue;
                }
                let prog = 1.0 - (e.detonateTimer / 0.24);
                let sc = 1.0 + prog * 0.42;
                e.group.scale.setScalar(sc);
                e.holoMat.color.copy(cols.teal).lerp(cols.burst, prog);
                e.ringMat.color.copy(cols.teal).lerp(cols.hot, prog);
                e.glowMat.color.copy(cols.teal).lerp(cols.burst, prog);
                e.holoMat.opacity = 0.72 + Math.sin(prog * Math.PI) * 0.25;
                e.ringMat.opacity = 0.90;
                e.glowMat.opacity = 0.55 + prog * 0.35;
                let rS = 20 * (1.0 + prog * 0.75);
                e.ringMesh.scale.set(rS, rS, 2.2);
                e.ringMesh.rotation.z += dt * 12.0;
                if (e.recoil > 0) e.recoil = Math.max(0, e.recoil - dt * 5.0);
                e.group.position.set(e.x, 3.0 + prog * 6.0, e.y);
                e.group.rotation.set(0, -e.angle + Math.PI / 2, 0);
                e.weaponGroup.rotation.set(restPose.rx + e.recoil * 0.48, restPose.ry, restPose.rz);
                e.weaponGroup.position.z = 8 + e.recoil * 5.5;
                e.group.updateMatrix();
                continue;
            }

            e.life -= dt;
            if (e.life <= 0) {
                e.active = false;
                e.state = 'idle';
                e.group.visible = false;
                let pop = Game.getParticle();
                pop.spawn(e.x, 18, e.y, SharedMat.spriteBlue, 'nova');
                pop.baseSize = 55;
                continue;
            }
            e._aimCd = (e._aimCd || 0) - dt;
            if (e._aimCd <= 0 || e._cachedAim === undefined) {
                e._cachedAim = this._getJanusAimAngle(e);
                e._aimCd = 0.12;
            }
            let diff = MathUtils.wrapAngle(e._cachedAim - e.angle);
            e.angle = MathUtils.wrapAngle(e.angle + diff * Math.min(1.0, dt * 16.0));

            if (e.recoil > 0) e.recoil = Math.max(0, e.recoil - dt * 5.0);
            let fade = e.life < 0.45 ? Math.max(0, e.life / 0.45) : 1.0;
            let pulse = 0.60 + Math.sin(Game.playTime * 11.0 + i * 2.0) * 0.12;
            e.holoMat.color.copy(cols.teal);
            e.ringMat.color.copy(cols.teal);
            e.glowMat.color.copy(cols.teal);
            e.holoMat.opacity = pulse * fade;
            e.ringMat.opacity = (0.76 + Math.sin(Game.playTime * 8.0 + i) * 0.14) * fade;
            e.glowMat.opacity = 0.46 * fade;

            let hoverY = 2.0 + Math.sin(Game.playTime * 4.8 + i * 1.7) * 2.2;
            e.group.scale.setScalar(1.0);
            e.group.position.set(e.x, hoverY, e.y);
            e.group.rotation.set(0, -e.angle + Math.PI / 2, 0);
            e.ringMesh.scale.set(20, 20, 2.2);
            e.ringMesh.rotation.z += dt * 3.8;
            e.ringMesh.position.y = 1.4 - hoverY;
            e.weaponGroup.rotation.set(restPose.rx + e.recoil * 0.48, restPose.ry, restPose.rz);
            e.weaponGroup.position.z = 8 + e.recoil * 5.5;
            e.group.updateMatrix();
        }
    }

    _spawnJanusFlame(dt, slot, baseDmg, dmgScale = 0.45, forceHit = false) {
        if (!slot || !slot.active) return;
        let aimAng = this._getJanusAimAngle(slot);
        slot.angle = aimAng;
        slot.recoil = 0.7;
        let cosA = Math.cos(aimAng), sinA = Math.sin(aimAng);
        if ((forceHit || Game.frameCount % (AppSettings.useMobileLimits ? 3 : 2) === 0) && !AppSettings.isLow) {
            let burstCount = forceHit ? 5 : 1;
            for (let b = 0; b < burstCount; b++) {
                let spread = MathUtils.randomRange(-0.55, 0.55);
                let pAngle = aimAng + spread;
                let p = Game.getParticle();
                p.spawn(slot.x + cosA * 18, 15, slot.y + sinA * 18, SharedMat.spriteRed, 'flame', pAngle);
                let sp = MathUtils.randomRange(480, 700);
                p.vx = Math.cos(pAngle) * sp;
                p.vz = Math.sin(pAngle) * sp;
                p.life = 0.28; p.maxLife = 0.28;
                p.baseSize = MathUtils.randomRange(20, 34);
            }
        }
        if ((forceHit || Game.frameCount % 3 === 0) && slot._flameCd <= 0) {
            slot._flameCd = 0.15;
            let flameRange = 170;
            let flameRangeSq = flameRange * flameRange;
            let nearby = Game.enemyGrid.findNearby(slot, flameRange);
            let cloneDmg = baseDmg * dmgScale;
            const prevHitSource = Game._activeHitSourcePos;
            Game._activeHitSourcePos = slot;
            try {
                for (let i = 0, len = nearby.length; i < len; i++) {
                    let e = nearby[i];
                    if (e.dead) continue;
                    let dx = e.x - slot.x, dy = e.y - slot.y;
                    let distSq = dx * dx + dy * dy;
                    if (distSq < flameRangeSq && distSq > 0) {
                        let dist = Math.sqrt(distSq);
                        let dot = (dx / dist) * cosA + (dy / dist) * sinA;
                        if (dot > 0.707) {
                            e.takeDamage(cloneDmg, this, false, true);
                            e.push(cosA, sinA, 4);
                        }
                    }
                }
            } finally {
                Game._activeHitSourcePos = prevHitSource;
            }
        }
    }

    _getWeaponBonusDmgMult(aura = Game.getAuraAt(this.x, this.y)) {
        const miserStacks = this.modifiers.miserPact ? Math.min(10, Math.floor((Game.coins || 0) / 20)) : 0;
        let mult = 1.0 + (miserStacks * 0.02);
        if (this.obeliskDmgTimer > 0) mult *= this.obeliskDmgVal;
        if (aura === 'red') mult *= 1.4;
        if (aura === 'corrupted') mult *= 1.2;
        if (this.modifiers.furyCapstone && Game.combo >= 50) mult *= 1.20;
        if ((this.essence || this.overdrive) && this.modifiers.essenceActiveDmgBonus > 0) {
            mult *= (1.0 + this.modifiers.essenceActiveDmgBonus);
        }
        const activeT = (this.modifiers.monolithTether || this.modifiers.totemWeaponDmgBonus > 0) ? this.getTotemBonusStackCount() : 0;
        if (activeT > 0) {
            if (this.modifiers.monolithTether) mult *= (1.0 + activeT * 0.12);
            if (this.modifiers.totemWeaponDmgBonus > 0) mult *= (1.0 + activeT * this.modifiers.totemWeaponDmgBonus);
        }
        if (Game.ultimateActive) mult *= 2.0;
        return mult;
    }

  flamethrower(dt) {
        if (Game.frameCount % (AppSettings.useMobileLimits ? 2 : 1) === 0) {

            let pCount = AppSettings.isLow ? 2 : (AppSettings.useMobileLimits ? 4 : (AppSettings.isDesktopUltra ? 12 : 6));
            for(let i=0; i<pCount; i++) {

                let spread = MathUtils.randomRange(-0.8, 0.8);
                let pAngle = this.angle + spread;

                let mat = (Math.abs(spread) < 0.3 && Math.random() > 0.5) ? SharedMat.spriteWhite : SharedMat.spriteRed;

                let p = Game.getParticle();
                p.spawn(this.x + Math.cos(this.angle)*20, 15 + MathUtils.randomRange(-8, 8), this.y + Math.sin(this.angle)*20, mat, 'flame', pAngle);

                let speed = MathUtils.randomRange(500, 750);
                p.vx = Math.cos(pAngle) * speed;
                p.vz = Math.sin(pAngle) * speed;
                p.life = MathUtils.randomRange(0.25, 0.45);
                p.maxLife = p.life;
                p.baseSize = MathUtils.randomRange(25, 45);
            }
        }
       if (Game.frameCount % 8 === 0) { AudioEngine.playShoot('flame'); Haptics.onAttack('flamethrower'); }

       // FIX: Calcoliamo l'angolo FUORI dall'if per evitare che generi "undefined"
        let cosA = Math.cos(this.angle); let sinA = Math.sin(this.angle);
        const flameBonusMult = this._getWeaponBonusDmgMult();
        const flameTickBase = (this.stats.maxDmg * 1.5 * this.modifiers.dmgMult * (this.modifiers.weaponBaseDmgMult || 1.0) * flameBonusMult);

        // Hitbox calcolata a 20fps (dt * 3 sul timer per-nemico mantiene la cadenza esatta di 0.15s senza alterare il DPS)
        if (Game.frameCount % 3 === 0) {
            let flameRange = 170; let flameRangeSq = flameRange * flameRange;
            let nearby = Game.enemyGrid.findNearby(this, flameRange);

            let baseDmg = flameTickBase;

            for(let i=0, len=nearby.length; i<len; i++) {
                let e = nearby[i];
                if (!e || e.dead) continue;
                let dx = e.x - this.x; let dy = e.y - this.y;
                let distSq = dx*dx + dy*dy;

                if (distSq < flameRangeSq) {
                    let dist = Math.sqrt(distSq);
                    if (dist > 0) {
                        let dot = (dx/dist)*cosA + (dy/dist)*sinA;
                        if (dot > 0.707) {
                            if (!e.flameHitTimer) e.flameHitTimer = 0;
                            e.flameHitTimer -= (dt * 3);
                            if (e.flameHitTimer <= 0) {
                                e.takeDamage(baseDmg, this, false, true);
                                e.flameHitTimer = 0.15;
                                e.push(cosA, sinA, 8);
                            }
                        }
                    }
                }
            }
        }

        if (!this.flamePoolTimer) this.flamePoolTimer = 0; this.flamePoolTimer -= dt;
        if (this.flamePoolTimer <= 0) {
            let poolX = this.x + cosA * MathUtils.randomRange(50, 160); let poolY = this.y + sinA * MathUtils.randomRange(50, 160);
            if (!Game.map.isSolid(poolX, poolY)) Game.getHazard().spawn(poolX, poolY, 35, 2.5, this.stats.maxDmg * 0.5 * this.modifiers.dmgMult, ESSENCE_COLORS.red, 'fire');
            this.flamePoolTimer = 0.4;
        }
        if (this.janusClones) {
            for (let i = 0; i < this.janusClones.length; i++) {
                if (this.janusClones[i].active) this._spawnJanusFlame(dt, this.janusClones[i], flameTickBase);
            }
        }
        if (this.kineticEchoes) {
            let echoBlastDmg = ((this.stats.minDmg + this.stats.maxDmg) * 0.5) * this.modifiers.dmgMult * flameBonusMult * 2.00;
            for (let i = 0; i < this.kineticEchoes.length; i++) {
                let echo = this.kineticEchoes[i];
                if (echo.active && echo.state === 'waiting') {
                    echo._flameCd = 0;
                    this._spawnJanusFlame(dt, echo, flameTickBase, 0.75, true);
                    echo.state = 'detonating';
                    echo.detonateTimer = 0.24;
                    echo.detonateDmg = echoBlastDmg;
                }
            }
        }
    }

    /** Returns the number of currently active, non-sinking player Totems. */
    getActiveTotemCount() {
        if (typeof Game === 'undefined' || !Game.totems) return 0;
        let count = 0;
        for (let i = 0; i < Game.totems.length; i++) {
            const t = Game.totems[i];
            if (t.active && t.state !== 'sinking') count++;
        }
        return count;
    }

    /** Returns capped Totem stacks for damage multipliers (normal Totems + max 1 ephemeral, capped at 4 or 5 on unstable floors). */
    getTotemBonusStackCount() {
        if (typeof Game === 'undefined' || !Game.totems) return 0;
        let normal = 0;
        let ephemeral = 0;
        for (let i = 0; i < Game.totems.length; i++) {
            const t = Game.totems[i];
            if (!t.active || t.state === 'sinking') continue;
            if (t.ephemeral) ephemeral++;
            else normal++;
        }
        const cap = (Game.isCorrupted && Game.corruptedType === 'unstable') ? 5 : 4;
        return Math.min(cap, normal + Math.min(1, ephemeral));
    }

    /** Handles Riflesso Scudo & Via del Guardiano cooldown/ult rewards on Shield parry. */
    onShieldParry() {
        if (typeof Game !== 'undefined' && Game.matchStats) {
            Game.matchStats.parries = (Game.matchStats.parries || 0) + 1;
        }
        if (!this.modifiers) return false;
        let triggered = false;
        if (!this.autoShieldActive && this.modifiers.pathGuardian && (this._guardianAbsorbIcd || 0) <= 0 && (this._guardianShieldCdRefund || 0) < 3.5) {
            this._guardianAbsorbIcd = 0.25;
            const gain = Math.min(0.5, 3.5 - (this._guardianShieldCdRefund || 0));
            this._guardianShieldCdRefund = (this._guardianShieldCdRefund || 0) + gain;
            triggered = true;
        }
        if (this.modifiers.bulwarkCapstone && (this._parryInternalCd || 0) <= 0) {
            this._parryInternalCd = 0.35;
            this.refundDashCooldown(0.7);
            this.totemCooldown = Math.max(0, (this.totemCooldown || 0) - 0.7);
            if (typeof Game !== 'undefined' && Game.addUltimateCharge) {
                Game.addUltimateCharge(4.0);
            }
            triggered = true;
        }
        return triggered;
    }

    _getFullPierceCount() {
        if (!this.modifiers) return 0;
        return ((this.modifiers.flowMastery && typeof Game !== 'undefined' && Game.combo >= 100) ? 1 : 0)
            + (this.modifiers.pathHunter ? 1 : 0);
    }

    _spawnPlayerVolleyProj(ox, oy, angle, projSpeed, dmg, projType, piercing, isCrit, bonusPierce, sourceEntity) {
        const p = Game.getProjectile();
        p.spawn(ox, oy, angle, projSpeed, dmg, 'player', projType, piercing, isCrit, sourceEntity);
        if (p.applyPlayerPathScaling) p.applyPlayerPathScaling(this);
        p.canInfect = true;
        p.pierceCount = bonusPierce;
        p.fullPierceCount = this._getFullPierceCount();
        p.pierceFalloff = !!(this.modifiers && this.modifiers.pierceMastery);
        return p;
    }

    _emitPlayerVolley(ox, oy, aimAngle, projSpeed, dmgScale, baseDmg, projType, piercing, isCrit, bonusPierce, isDoubleBarrel, sourceEntity) {
        let scaledDmg = baseDmg * dmgScale;
        if (this.modifiers && this.modifiers.pathBlade) {
            if (this.activeShieldTimer > 0 && this.modifiers.twinKinetic) {
                const twinBladeDmg = scaledDmg * 0.60;
                this._spawnPlayerVolleyProj(ox, oy, aimAngle - 0.16, projSpeed, twinBladeDmg, projType, piercing, isCrit, bonusPierce, sourceEntity);
                this._spawnPlayerVolleyProj(ox, oy, aimAngle, projSpeed, twinBladeDmg, projType, piercing, isCrit, bonusPierce, sourceEntity);
                this._spawnPlayerVolleyProj(ox, oy, aimAngle + 0.16, projSpeed, twinBladeDmg, projType, piercing, isCrit, bonusPierce, sourceEntity);
            } else {
                const bladeDmg = scaledDmg * 0.75;
                this._spawnPlayerVolleyProj(ox, oy, aimAngle - 0.11, projSpeed, bladeDmg, projType, piercing, isCrit, bonusPierce, sourceEntity);
                this._spawnPlayerVolleyProj(ox, oy, aimAngle + 0.11, projSpeed, bladeDmg, projType, piercing, isCrit, bonusPierce, sourceEntity);
            }
            if (isDoubleBarrel) {
                for (let k = 1; k < 5; k++) {
                    let a = aimAngle + (Math.PI * 2 / 5) * k;
                    this._spawnPlayerVolleyProj(ox, oy, a, projSpeed, scaledDmg * 0.60, projType, piercing, isCrit, bonusPierce, sourceEntity);
                }
            }
        } else if (this.activeShieldTimer > 0 && this.modifiers.twinKinetic) {
            let twinDmg = scaledDmg * 0.75;
            this._spawnPlayerVolleyProj(ox, oy, aimAngle - 0.07, projSpeed, twinDmg, projType, piercing, isCrit, bonusPierce, sourceEntity);
            this._spawnPlayerVolleyProj(ox, oy, aimAngle + 0.07, projSpeed, twinDmg, projType, piercing, isCrit, bonusPierce, sourceEntity);
            if (isDoubleBarrel) {
                for (let k = 1; k < 5; k++) {
                    let a = aimAngle + (Math.PI * 2 / 5) * k;
                    this._spawnPlayerVolleyProj(ox, oy, a, projSpeed, scaledDmg * 0.60, projType, piercing, isCrit, bonusPierce, sourceEntity);
                }
            }
        } else if (isDoubleBarrel) {
            for (let k = 0; k < 5; k++) {
                let a = aimAngle + (Math.PI * 2 / 5) * k;
                let dmg = (k === 0) ? scaledDmg : (scaledDmg * 0.60);
                this._spawnPlayerVolleyProj(ox, oy, a, projSpeed, dmg, projType, piercing, isCrit, bonusPierce, sourceEntity);
            }
        } else {
            this._spawnPlayerVolleyProj(ox, oy, aimAngle, projSpeed, scaledDmg, projType, piercing, isCrit, bonusPierce, sourceEntity);
        }

        if (this.overdrive && this.essence === 'green') {
            this._spawnPlayerVolleyProj(ox, oy, aimAngle - 0.4, 800, scaledDmg, 'homing_arrow', false, isCrit, bonusPierce, sourceEntity);
            this._spawnPlayerVolleyProj(ox, oy, aimAngle + 0.4, 800, scaledDmg, 'homing_arrow', false, isCrit, bonusPierce, sourceEntity);
        }
    }

    getAttackSpeedMult(aura = Game.getAuraAt(this.x, this.y)) {
        let flowCapMult = this.modifiers.flowMastery ? 2 : 1;
        let shopSpeed = (1.0 + this.modifiers.bonusAtkSpeed);
        let lowHpSpd = this.modifiers.lowHpAtkSpeedBonus || (this.modifiers.lowHpAtkSpeed ? 0.25 : 0);
        let adrenalineSpeed = (lowHpSpd > 0 && (this.stats.hp / this.stats.maxHp) <= 0.40) ? (1.0 + lowHpSpd) : 1.0;

        let shieldSpeed = (this.activeShieldTimer > 0 && this.modifiers.shieldAtkSpeedBonus) ? this.modifiers.shieldAtkSpeedBonus : 0;

        let shockAtkSpeed = this.shockSpeedTimer > 0 ? 1.30 : 1.0;
        const miserStacks = this.modifiers.miserPact ? Math.min(10, Math.floor((Game.coins || 0) / 20)) : 0;
        let miserAtkSpeedBonus = 1.0 + (miserStacks * 0.015);

        const colossusImmune = !!(this.modifiers && this.modifiers.colossusActive);
        let auraAtkSpd = (aura === 'blue') ? (colossusImmune ? 1.0 : 0.6) : (aura === 'red' ? 1.2 : 1.0);
        let buffAtkMult = (this.shortBuffs.atkSpeed > 0 ? 1.15 : 1.0) * (this.prismaticBuffTimer > 0 ? 1.20 : 1.0);
        if (this.obeliskSpdTimer > 0) buffAtkMult *= this.obeliskSpdVal;
        let spdMult = (1 + Math.min(Game.combo * 0.005, 0.25 * flowCapMult)) * this.modifiers.atkSpeedMult * shopSpeed * adrenalineSpeed * (1 + shieldSpeed) * shockAtkSpeed * miserAtkSpeedBonus * auraAtkSpd * buffAtkMult * this.modifiers.atkSpeedPenalty;
        if (this.overdrive && this.essence === 'blue') spdMult *= 3.0;
        if (this.essence === 'red') spdMult *= 0.6;
        if (Game.ultimateActive) spdMult *= 2.0;
        return Math.max(0.25, spdMult);
    }

    attack() {
        let flowCapMult = this.modifiers.flowMastery ? 2 : 1;
        const miserStacks = this.modifiers.miserPact ? Math.min(10, Math.floor((Game.coins || 0) / 20)) : 0;
        let miserDmgBonus = 1.0 + (miserStacks * 0.02);

        let aura = Game.getAuraAt(this.x, this.y);
        let spdMult = this.getAttackSpeedMult(aura);

        this.attackTimer = 1 / (this.baseAttackSpeed * spdMult); this.isAttacking = true; this.attackSwing = 0;
        if (!isTouchDevice && typeof Game !== 'undefined') Game._crosshairKick = Math.min(1.0, (Game._crosshairKick || 0) + 0.55);

        let critChance = this.modifiers.critChance + this.modifiers.bonusCritChance + Math.min(Game.combo * 0.003, 0.15 * flowCapMult);
        let isCrit = Math.random() < critChance;
        let isWindBladeCrit = false;
        if (this.modifiers.dashCritsStacks > 0) {
            isCrit = true;
            isWindBladeCrit = true;
            this.modifiers.dashCritsStacks--;
        }
        let overcapCritBonus = critChance > 1.0 ? (critChance - 1.0) * 1.75 : 0;

        let baseDmg = MathUtils.randomRange(this.stats.minDmg, this.stats.maxDmg) * (1 + Math.min(Game.combo * 0.02, 1.0 * flowCapMult)) * this.modifiers.dmgMult * (this.modifiers.weaponBaseDmgMult || 1.0) * miserDmgBonus;
        if (this.obeliskDmgTimer > 0) baseDmg *= this.obeliskDmgVal;

        if (Game.isCorrupted && Game.corruptedType === 'critical_mass') {
            let massScale = 1.0 + Math.min(Game.combo * 0.03, 1.5);
            baseDmg *= massScale;
        } else if (Game.isCorrupted && Game.corruptedType === 'unstable') {
            baseDmg *= 0.60;
        }

        if (aura === 'red') baseDmg *= 1.4;
        if (aura === 'corrupted') baseDmg *= 1.2;

        if (this.modifiers.furyCapstone && Game.combo >= 50) {
            baseDmg *= 1.20;
        }
        if ((this.essence || this.overdrive) && this.modifiers.essenceActiveDmgBonus > 0) {
            baseDmg *= (1.0 + this.modifiers.essenceActiveDmgBonus);
        }
        const activeT = (this.modifiers.monolithTether || this.modifiers.totemWeaponDmgBonus > 0) ? this.getTotemBonusStackCount() : 0;
        if (activeT > 0) {
            if (this.modifiers.monolithTether) baseDmg *= (1.0 + activeT * 0.12);
            if (this.modifiers.totemWeaponDmgBonus > 0) baseDmg *= (1.0 + activeT * this.modifiers.totemWeaponDmgBonus);
        }

        let preCritDmg = baseDmg;
        if (Game.ultimateActive) baseDmg *= 2.0;
        preCritDmg = baseDmg;
        if (isCrit) {
            let comboCritBonus = this.modifiers.vitalPoint ? (Math.min(Game.combo, 100 * flowCapMult) * 0.005) : 0;
            let windBladeCritBonus = isWindBladeCrit ? 0.25 : 0;
            baseDmg *= (this.modifiers.critDmgMult + comboCritBonus + overcapCritBonus + windBladeCritBonus);
            if (this.modifiers.homicidalFrenzy) {
                this.fireSkullBoneDart(preCritDmg);
            }
        }

        let projType = 'player_arrow';
        if (this.essence === 'red') projType = 'explosive_arrow';
        if (this.essence === 'blue') projType = 'chain_lightning';
        if (this.essence === 'green') projType = 'homing_arrow';
        let piercing = (this.overdrive && this.essence === 'blue');

        let bonusPierce = ((this.modifiers.flowMastery && Game.combo >= 100) ? 1 : 0)
                        + (this.modifiers.pierceMastery ? 1 : 0)
                        + (this.modifiers.pathHunter ? 1 : 0);

        this.rhythmShotCount = (this.rhythmShotCount || 0) + 1;
        let isRapidTrigger = !!this.modifiers.rapidTrigger && (this.rhythmShotCount % 5 === 0);
        let isDoubleBarrel = !!this.modifiers.carpetFire && (this.rhythmShotCount % 5 === 0);

        AudioEngine.playShoot(projType, isCrit);
        if (isCrit) Haptics.onAttack('crit');

        if (!AppSettings.isLow) {
            let muzzleX = this.x + Math.cos(this.angle) * 24 + Math.cos(this.angle + Math.PI/2) * 10;
            let muzzleZ = this.y + Math.sin(this.angle) * 24 + Math.sin(this.angle + Math.PI/2) * 10;
            let mMat = this.essence === 'red' ? SharedMat.spriteRed : (this.essence === 'blue' ? SharedMat.spriteBlue : (this.essence === 'green' ? SharedMat.spriteGreen : SharedMat.spriteYellow));
            let mf = Game.getParticle();
            mf.spawn(muzzleX, 24, muzzleZ, mMat, 'spark', this.angle);
            mf.baseSize = isCrit ? 14 : 9;
            mf.life = 0.09; mf.maxLife = 0.09;
            if (AppSettings.isUltraPC && isCrit) {
                const mFlashHex = this.essence === 'red' ? 0xff4411 : (this.essence === 'blue' ? 0x22ccff : (this.essence === 'green' ? 0x44ff66 : 0xffe066));
                Game.spawnLightFlash(muzzleX, muzzleZ, mFlashHex, 3.2, 220, 0.09);
            }
        }

        let projSpeed = (projType === 'explosive_arrow') ? 400 : 800;
        if (this.modifiers && this.modifiers.pathHunter) projSpeed *= 1.30;
        if (isRapidTrigger) {
            projSpeed *= 1.40;
            Game.addCombo(1);
        }

        this._emitPlayerVolley(this.x, this.y, this.angle, projSpeed, 1.0, baseDmg, projType, piercing, isCrit, bonusPierce, isDoubleBarrel, null);

        const stormChance = (this.modifiers.tempoStormDirect || this.modifiers.tempoStorm) ? 0.30 : 0.20;
        const stormEligible = this.modifiers.tempoStormDirect
            || (this.modifiers.tempoCapstone && (this.dashSpeedTimer > 0 || this.dashResistTimer > 0 || Game.combo >= 50));
        if (stormEligible && Math.random() < stormChance) {
            const extraAng = this.angle + MathUtils.randomRange(-0.08, 0.08);
            this._spawnPlayerVolleyProj(this.x, this.y, extraAng, projSpeed * 1.15, baseDmg * 0.70, projType, piercing, isCrit, bonusPierce, null);
            if (!AppSettings.isLow) {
                const sp = Game.getParticle();
                sp.spawn(this.x + Math.cos(extraAng) * 18, 22, this.y + Math.sin(extraAng) * 18, SharedMat.spriteYellow, 'spark', extraAng);
                sp.baseSize = 10; sp.life = 0.1; sp.maxLife = 0.1;
            }
        }

        if (this.janusClones) {
            for (let i = 0; i < this.janusClones.length; i++) {
                let clone = this.janusClones[i];
                if (!clone.active) continue;
                let cloneAngle = this._getJanusAimAngle(clone);
                clone.angle = cloneAngle;
                clone.recoil = 1.0;
                this._emitPlayerVolley(clone.x, clone.y, cloneAngle, projSpeed, 0.45, baseDmg, projType, piercing, isCrit, bonusPierce, isDoubleBarrel, clone);
                if (!AppSettings.isLow) {
                    let cs = Game.getParticle();
                    cs.spawn(clone.x + Math.cos(cloneAngle) * 16, 18, clone.y + Math.sin(cloneAngle) * 16, SharedMat.spriteBlue, 'spark', cloneAngle);
                    cs.baseSize = 10; cs.life = 0.09; cs.maxLife = 0.09;
                }
            }
        }

        if (this.kineticEchoes) {
            let isCyberFifthShot = (SkinSystem.selectedId === 'cyber_phantom' && ((this.cyberShotCount || 0) + 1) >= 5);
            for (let i = 0; i < this.kineticEchoes.length; i++) {
                let echo = this.kineticEchoes[i];
                if (!echo.active || echo.state !== 'waiting') continue;
                let echoAngle = this._getJanusAimAngle(echo);
                echo.angle = echoAngle;
                echo.recoil = 1.0;
                this._emitPlayerVolley(echo.x, echo.y, echoAngle, projSpeed, 0.75, baseDmg, projType, piercing, isCrit, bonusPierce, isDoubleBarrel, echo);
                if (isCyberFifthShot) {
                    this._fireCyberLaserShot(echo.x, echo.y, echoAngle, 0.75, echo);
                }
                echo.state = 'detonating';
                echo.detonateTimer = 0.24;
                echo.detonateDmg = preCritDmg * 2.00;
                if (!AppSettings.isLow) {
                    let es = Game.getParticle();
                    es.spawn(echo.x + Math.cos(echoAngle) * 16, 18, echo.y + Math.sin(echoAngle) * 16, SharedMat.spriteGreen || SharedMat.spriteWhite, 'spark', echoAngle);
                    es.baseSize = 12; es.life = 0.10; es.maxLife = 0.10;
                }
            }
        }

        if (SkinSystem.selectedId === 'cyber_phantom') {
            this.cyberShotCount = (this.cyberShotCount || 0) + 1;
            if (this.cyberShotCount >= 5) {
                this.cyberShotCount = 0;
                this.fireCyberLaser();
            }
        }
    }

    _fireCyberLaserShot(originX, originY, aimAngle, dmgScale, sourcePos) {
        let maxDist = 680;
        let dx = Math.cos(aimAngle);
        let dy = Math.sin(aimAngle);

        let startX = originX + dx * 24 + Math.cos(aimAngle + Math.PI / 2) * 10;
        let startY = originY + dy * 24 + Math.sin(aimAngle + Math.PI / 2) * 10;

        let dist = maxDist;
        for (let d = 16; d <= maxDist; d += 16) {
            if (Game.map.isSolid(startX + dx * d, startY + dy * d, true)) {
                dist = d;
                break;
            }
        }
        let endX = startX + dx * dist;
        let endY = startY + dy * dist;

        let beamColor = sourcePos ? sourcePos.baseColor : 0x00f0ff;
        let sparkMat = SharedMat.spriteBlue;
        if (!sourcePos) {
            if (this.essence === 'red') { beamColor = ESSENCE_COLORS.red; sparkMat = SharedMat.spriteRed; }
            else if (this.essence === 'green') { beamColor = ESSENCE_COLORS.green; sparkMat = SharedMat.spriteGreen; }
            else if (this.essence === 'blue') { beamColor = ESSENCE_COLORS.blue; sparkMat = SharedMat.spriteBlue; }
            else if (!Game.ultimateActive) { beamColor = 0x00eeff; sparkMat = SharedMat.spriteYellow; }
        }

        let laserDmg = MathUtils.randomRange(this.stats.minDmg, this.stats.maxDmg) * this.modifiers.dmgMult * (this.modifiers.weaponBaseDmgMult || 1.0) * this._getWeaponBonusDmgMult() * dmgScale;

        let dl = Game.getDashLine();
        dl.spawn(startX + dx * (dist * 0.5), startY + dy * (dist * 0.5), dist, aimAngle, beamColor, sourcePos ? 7.5 : 11.5, 0.24);

        if (!sourcePos) {
            AudioEngine.playShoot('chain_lightning', true);
            AudioEngine.playShoot('explosive_arrow', false);
            Game.addTrauma(0.35);
            Haptics.onAttack('laser');
        }

        let muzzleFlash = Game.getParticle();
        muzzleFlash.spawn(startX, 18, startY, SharedMat.spriteWhite, 'nova');
        muzzleFlash.baseSize = sourcePos ? 42 : 68;
        muzzleFlash.life = 0.12; muzzleFlash.maxLife = 0.12;
        if (!sourcePos) Game.spawnLightFlash(startX, startY, beamColor, 5.0, 380, 0.18);

        let hitNova = Game.getParticle();
        hitNova.spawn(endX, 18, endY, sparkMat, 'nova');
        hitNova.baseSize = sourcePos ? 52 : 85;
        if (!sourcePos) Game.spawnLightFlash(endX, endY, beamColor, 6.0, 420, 0.22);

        if (!AppSettings.isLow && !sourcePos) {
            let steps = AppSettings.useMobileLimits ? 6 : 14;
            for (let i = 1; i <= steps; i++) {
                let f = (i / steps) * dist;
                let p = Game.getParticle();
                p.spawn(startX + dx * f, 18, startY + dy * f, (i % 2 === 0 ? sparkMat : SharedMat.spriteWhite), 'electric', aimAngle);
                p.baseSize = MathUtils.randomRange(14, 24);
            }
        }

        if (dist > 0) {
            let A = startX - endX;
            let B = endY - startY;
            let C = (endX * startY) - (startX * endY);
            let denom = Math.sqrt(A * A + B * B) || 1;
            let nearby = Game.enemyGrid.findNearby(sourcePos || this, dist + 60);
            const prevHitSource = Game._activeHitSourcePos;
            Game._activeHitSourcePos = sourcePos;
            try {
                for (let i = 0, len = nearby.length; i < len; i++) {
                    let e = nearby[i];
                    if (e.dead) continue;
                    let ex = e.x - startX;
                    let ey = e.y - startY;
                    let proj = ex * dx + ey * dy;
                    if (proj >= -(e.radius || 16) && proj <= dist + (e.radius || 16)) {
                        let orthoDist = Math.abs(A * e.y + B * e.x + C) / denom;
                        if (orthoDist <= (e.radius || 16) + 22) {
                            e.takeDamage(laserDmg, this, false, true);
                            let hitSpark = Game.getParticle();
                            hitSpark.spawn(e.x, 20, e.y, SharedMat.spriteWhite, 'nova');
                            hitSpark.baseSize = 48;
                        }
                    }
                }
            } finally {
                Game._activeHitSourcePos = prevHitSource;
            }
        }
    }

  fireCyberLaser() {
        this._fireCyberLaserShot(this.x, this.y, this.angle, 1.0, null);
        if (this.janusClones) {
            for (let i = 0; i < this.janusClones.length; i++) {
                let c = this.janusClones[i];
                if (!c.active) continue;
                let cAng = this._getJanusAimAngle(c);
                c.angle = cAng;
                this._fireCyberLaserShot(c.x, c.y, cAng, 0.45, c);
            }
        }
    }

    triggerDashLightning() {
        Game.addTrauma(1.2);
        AudioEngine.playShoot('chain_lightning');
        Haptics.onAttack('laser');
        Game.spawnLightFlash(this.x, this.y, 0x00aaff, 5.0, 600, 0.4);

        let pCount = AppSettings.isLow ? 15 : 40;
        for (let i = 0; i < pCount; i++) {
            let a = (Math.PI * 2 / pCount) * i + MathUtils.randomRange(-0.1, 0.1);
            let p = Game.getParticle();
            let pType = i % 2 === 0 ? 'trail' : 'spark';
            p.spawn(this.x, 15, this.y, (i % 3 === 0 ? SharedMat.spritePink : SharedMat.spriteBlue), pType, a);
            let pSpeed = MathUtils.randomRange(600, 1200);
            p.vx = Math.cos(a) * pSpeed; p.vz = Math.sin(a) * pSpeed;
            p.vy = MathUtils.randomRange(10, 50);
            p.baseSize = MathUtils.randomRange(15, 30);
            p.life = MathUtils.randomRange(0.2, 0.45); p.maxLife = p.life;
        }

        if (!Game._dashImpactPoints) Game._dashImpactPoints = [{x:0, y:0}, {x:0, y:0}, {x:0, y:0}];
        Game._dashImpactPoints[0].x = this.x; Game._dashImpactPoints[0].y = this.y;
        for (let i = 1; i < 3; i++) {
            let a = Math.random() * Math.PI * 2;
            let d = MathUtils.randomRange(40, 90);
            Game._dashImpactPoints[i].x = this.x + Math.cos(a) * d;
            Game._dashImpactPoints[i].y = this.y + Math.sin(a) * d;
        }

        if (!this._dashLightningHits) this._dashLightningHits = new Set();
        const hitIds = this._dashLightningHits;
        hitIds.clear();

        for (let k = 0; k < 3; k++) {
            let pt = Game._dashImpactPoints[k];
            let nextPt = Game._dashImpactPoints[(k + 1) % 3];
            let arcDx = nextPt.x - pt.x, arcDy = nextPt.y - pt.y;
            let arcDist = Math.sqrt(arcDx * arcDx + arcDy * arcDy);
            if (arcDist > 5) {
                Game.getDashLine().spawn(pt.x + arcDx * 0.5, pt.y + arcDy * 0.5, arcDist, Math.atan2(arcDy, arcDx), (k % 2 === 0 ? 0x00eeff : 0xff00aa), 6.0, 0.22);
            }
            let baseSpark = Game.getParticle();
            baseSpark.spawn(pt.x, 10, pt.y, SharedMat.spriteBlue, 'nova');
            baseSpark.baseSize = 160;

            for (let j = 0; j < 4; j++) {
                let spark = Game.getParticle();
                spark.spawn(pt.x, 20 + (j * 45), pt.y, SharedMat.spriteWhite, 'nova');
                spark.baseSize = 100 - (j * 20);
            }

            let nearby = Game.enemyGrid.findNearby(pt, 120);
            for (let j = 0; j < nearby.length; j++) {
                let e = nearby[j];
                if (!e || e.dead || hitIds.has(e.id) || MathUtils.distanceSq(pt, e) >= 120 * 120) continue;
                hitIds.add(e.id);
                e.takeDamage(this.stats.maxDmg * 1.0 * this.modifiers.dmgMult, this, false, false);
                if (!e.dead && !e.isPursuer && !e.isEssencePod && e.type !== 'crystal' && e.type !== 'crate' && e.type !== 'urn') {
                    if (e.isBoss) {
                        e.slowedTimer = Math.max(e.slowedTimer || 0, 1.8);
                        e.slowMult = Math.min(e.slowMult !== undefined ? e.slowMult : 1.0, 0.55);
                        e.slowType = 'blue';
                    } else if (e.frozenTimer !== undefined) {
                        e.frozenTimer = Math.max(e.frozenTimer || 0, 1.8);
                    }
                }
                Game.getParticle().spawn(e.x, 30, e.y, SharedMat.spriteBlue, 'nova');
            }
        }
    }

  dash(fromBuffer = false) {
        if (this.dead) return false;
        const maxCharges = this.getDashMaxCharges();
        if (this.dashCharges === undefined) this.dashCharges = maxCharges;
        if (this.dashCharges <= 0 || this.isDashing) {
            if (!fromBuffer) {
                if (this._inputBuffer) this._inputBuffer.dash = 0.14;
                if (!this.isDashing && typeof UI !== 'undefined' && UI.triggerPulseClass && UI.els && UI.els.btnDash) {
                    UI.triggerPulseClass(UI.els.btnDash, 'anim-skill-blocked');
                }
            }
            return false;
        }
        if (this._inputBuffer) this._inputBuffer.dash = 0;

        AudioEngine.playDash();

        let dX = 0, dY = 0;
        if (Game.keys['w'] || Game.keys['arrowup']) dY -= 1;
        if (Game.keys['s'] || Game.keys['arrowdown']) dY += 1;
        if (Game.keys['a'] || Game.keys['arrowleft']) dX -= 1;
        if (Game.keys['d'] || Game.keys['arrowright']) dX += 1;

        if (Game.inputs.left.active) {
            this.dashAngle = Math.atan2(Game.inputs.left.y, Game.inputs.left.x);
        } else if (dX !== 0 || dY !== 0) {
            this.dashAngle = Math.atan2(dY, dX);
        } else {
            this.dashAngle = this.angle;
        }

        let dashOriginX = this.x, dashOriginY = this.y;
        this.isDashing = true; this.dashTimer = 0.25;
        this.lastDashTime = Game.playTime;
        this._dashHitIds.clear();
        if (this.modifiers.pathWind) {
            this._windKillWindowTimer = 1.25;
            this._windRefundsThisDash = 0;
        }
        this.dashCharges = Math.max(0, this.dashCharges - 1);
        if (this.dashCooldown <= 0) {
            this.dashCooldown = this.getDashMaxCooldown();
        }
        // Rilevamento schivata reale di un attacco in arrivo per la missione Tutorial Dash
        if (typeof TutorialSystem !== 'undefined' && TutorialSystem.enabled && TutorialSystem.activeStep && TutorialSystem.activeStep.id === 'dash' && TutorialSystem._completeTimer <= 0) {
            let dodgedAttack = false;
            if (Game.enemies) {
                for (let ei = 0; ei < Game.enemies.length; ei++) {
                    const en = Game.enemies[ei];
                    if (!en || en.dead || en._tutDodgeCredited) continue;
                    const dSq = MathUtils.distanceSq(this, en);
                    const isAttacking = (en.state === 'goblin_windup' || en.state === 'goblin_dive' || (en.telegraphTimer && en.telegraphTimer > 0));
                    if ((isAttacking && dSq <= 285 * 285) || (en.type === 'goblin' && dSq <= 118 * 118)) {
                        en._tutDodgeCredited = true;
                        dodgedAttack = true;
                        break;
                    }
                }
            }
            if (!dodgedAttack && Game.projectiles) {
                for (let pi = 0; pi < Game.projectiles.length; pi++) {
                    const pr = Game.projectiles[pi];
                    if (!pr || !pr.active || pr.owner === 'player' || pr._tutDodgeCredited) continue;
                    if (MathUtils.distanceSq(this, pr) <= 175 * 175) {
                        pr._tutDodgeCredited = true;
                        dodgedAttack = true;
                        break;
                    }
                }
            }
            if (dodgedAttack) TutorialSystem.onEvent('dash_dodge');
        }
        Haptics.onDash(false);
        if (this.modifiers.dashCritsEnabled) this.modifiers.dashCritsStacks = 2;
        if (this.modifiers.kineticEcho) this.spawnKineticEcho(dashOriginX, dashOriginY, this.angle);
        if (typeof UI !== 'undefined' && UI.triggerPulseClass && UI.els.btnDash) {
            UI.triggerPulseClass(UI.els.btnDash, 'anim-hud-pop');
        }

        if (this.modifiers.dashInvul) {
            this.invincibilityTimer = Math.max(this.invincibilityTimer, 0.35);
        }
        if (this.modifiers.dashSpeedBuff) {
            this.dashSpeedTimer = 1.5;
        }
        if (this.modifiers.dashResist) {
            this.dashResistTimer = 3.0;
        }

        if (this.modifiers.kineticReturn || this.modifiers.pathGuardian) {
            if (this.activeShieldCooldown > 0) {
                this.activeShieldCooldown = Math.max(0, this.activeShieldCooldown - 0.5);
            } else if (this.modifiers.pathGuardian && this.activeShieldTimer > 0 && !this.autoShieldActive) {
                this._guardianShieldCdRefund = Math.min(3.5, (this._guardianShieldCdRefund || 0) + 0.5);
            }
        }

        this.permafrostDashCount = (this.permafrostDashCount || 0) + 1;
        if (this.modifiers.permafrostMastery && (this.permafrostDashCount % 3 === 0)) {
            let novaRad = 195;
            let novaRadSq = novaRad * novaRad;
            let novaDmg = this.stats.maxDmg * 2.00 * this.modifiers.dmgMult;
            Game.getHazard().spawn(this.x, this.y, novaRad, 0.45, 0, 0x00ddff, 'nova_ring');
            Game.spawnLightFlash(this.x, this.y, 0x00eeff, 3.8, 420, 0.32);
            AudioEngine.playShoot('chain_lightning');
            Game.addTrauma(0.45);
            Haptics.onAttack('nova');
            let pCount = AppSettings.isLow ? 10 : (AppSettings.useMobileLimits ? 16 : 26);
            for (let i = 0; i < pCount; i++) {
                let a = (Math.PI * 2 / pCount) * i + MathUtils.randomRange(-0.1, 0.1);
                let sp = MathUtils.randomRange(240, 520);
                let p = Game.getParticle();
                p.spawn(this.x, 12, this.y, (i % 2 === 0 ? SharedMat.spriteBlue : SharedMat.spriteWhite), 'spark', a);
                p.vx = Math.cos(a) * sp;
                p.vz = Math.sin(a) * sp;
                p.vy = MathUtils.randomRange(15, 55);
                p.baseSize = MathUtils.randomRange(14, 24);
                p.life = MathUtils.randomRange(0.24, 0.42); p.maxLife = p.life;
            }
            let nearby = Game.enemyGrid.findNearby(this, novaRad);
            for (let i = 0; i < nearby.length; i++) {
                let e = nearby[i];
                if (!e.dead && e.type !== 'crystal' && MathUtils.distanceSq(this, e) <= novaRadSq) {
                    e.takeDamage(novaDmg, this, false, false);
                    if (e.isBoss || e.isPursuer) {
                        e.slowedTimer = Math.max(e.slowedTimer || 0, 2.5);
                        e.slowMult = Math.min(e.slowMult !== undefined ? e.slowMult : 1.0, 0.70);
                        e.slowType = 'blue';
                    } else {
                        e.frozenTimer = Math.max(e.frozenTimer || 0, 1.8);
                    }
                }
            }
        }
    }

    isNearOwnTotem() {
        if (typeof Game === 'undefined' || !Game.totems) return false;
        for (let i = 0; i < Game.totems.length; i++) {
            const t = Game.totems[i];
            if (!t.active || t.state === 'sinking') continue;
            const r = (t.waveMaxRadius || 200) + 34;
            if (MathUtils.distanceSq(this, t) <= r * r) return true;
        }
        return false;
    }

    getBaseArmor() {
        return (this.modifiers && this.modifiers.treeArmor)
            ? this.modifiers.treeArmor
            : ((typeof ShopSystem !== 'undefined' && ShopSystem.levels) ? Math.min(10, ShopSystem.levels.hp || 0) : 0);
    }

    getBonusArmor() {
        let bonus = 0;
        if (this.dashResistTimer > 0) bonus += 10;
        if (this.isDashing && this.modifiers && this.modifiers.pathWind) bonus += 25;
        if (this.modifiers && this.modifiers.flowMastery && (typeof Game === 'undefined' || Game.combo < 100)) {
            bonus += 8;
        }
        return bonus;
    }

    getEffectiveArmor() {
        return this.getBaseArmor() + this.getBonusArmor();
    }

    getDisplayBonusArmor() {
        let bonus = this.getBonusArmor();
        if ((this.activeShieldTimer || 0) > 0) {
            bonus += (this.modifiers && this.modifiers.ionBattery) ? 42 : 30;
        }
        if (typeof Game !== 'undefined' && Game.ultimateActive) {
            bonus += 15;
        }
        const curAura = (this._lastAuraType !== undefined)
            ? this._lastAuraType
            : ((typeof Game !== 'undefined' && Game.getAuraAt) ? Game.getAuraAt(this.x, this.y) : null);
        if (curAura === 'green') {
            bonus += 24;
        }
        if (this.modifiers && this.stats && this.stats.maxHp > 0) {
            const lowHpRed = this.modifiers.lowHpDmgRedBonus || (this.modifiers.lowHpDmgRed ? 0.15 : 0);
            if (lowHpRed > 0 && (this.stats.hp / this.stats.maxHp) <= 0.40) {
                bonus += Math.round(Math.min(0.50, lowHpRed) * 60);
            }
            if (this.modifiers.dmgTakenMult && this.modifiers.dmgTakenMult < 0.999) {
                bonus += Math.round((1 - this.modifiers.dmgTakenMult) * 60);
            }
        }
        return bonus;
    }

    takeDamage(amount, source) {
        if (this.dead || this.invincibilityTimer > 0) return;

        if (source === 'hazard') {
            amount = Math.min(amount, this.stats.maxHp * 0.25);
        } else {
            let maxHitPct = (Game.floor <= 4 ? 0.28 : (Game.floor <= 11 ? 0.36 : 0.45));
            amount = Math.min(amount, this.stats.maxHp * maxHitPct);
        }

        let aura = Game.getAuraAt(this.x, this.y);
        if (aura === 'green') amount *= 0.6;
        if (aura === 'corrupted') amount *= 1.2;

        if (this.activeShieldTimer > 0) {
            let shieldReduction = this.modifiers.ionBattery ? 0.30 : 0.50;
            amount *= shieldReduction;

            this.shieldAbsorbed++;
            this.onShieldParry();
            Haptics.onShieldBlock();
            AudioEngine.playShieldAbsorb(source === 'hazard' ? 'pool' : 'projectile', this.shieldAbsorbed);

            if (this.essence === 'blue' && source && !source.dead && !source.isPursuer) {
                if (source.isBoss) {
                    source.slowedTimer = Math.max(source.slowedTimer || 0, 1.5);
                    source.slowMult = Math.min(source.slowMult !== undefined ? source.slowMult : 1.0, 0.55);
                    source.slowType = 'blue';
                } else if (source.frozenTimer !== undefined) {
                    source.frozenTimer = Math.max(source.frozenTimer || 0, 1.5);
                }
                Game.getParticle().spawn(source.x, 20, source.y, SharedMat.spriteBlue, 'nova');
                AudioEngine.playShoot('chain_lightning');
            }

            else if (this.essence === 'green') {
                this.greenSpeedTimer = 3.0;
                this.greenSpeedStacks = Math.min(4, (this.greenSpeedStacks || 0) + 1);
                Game.getParticle().spawn(this.x, 20, this.y, SharedMat.spriteGreen, 'spark');
            }
        }

        if (Game.ultimateActive) {
            amount *= 0.75;
        }

        amount *= this.modifiers.dmgTakenMult;
        let lowHpRed = this.modifiers.lowHpDmgRedBonus || (this.modifiers.lowHpDmgRed ? 0.15 : 0);
        if (lowHpRed > 0 && (this.stats.hp / this.stats.maxHp) <= 0.40) {
            amount *= Math.max(0.50, 1.0 - lowHpRed);
        }

        let armorPts = this.getEffectiveArmor ? this.getEffectiveArmor() : 0;
        amount *= Math.max(0.20, 1.0 - (armorPts * 0.015));

        if (source !== 'hazard' && this.modifiers && this.modifiers.ironSkinCap && (this._ironSkinCd || 0) <= 0) {
            const ironCap = this.stats.maxHp * 0.20;
            if (amount > ironCap) {
                amount = ironCap;
                this._ironSkinCd = 5.0;
                if (Game.getParticle) Game.getParticle().spawn(this.x, 20, this.y, SharedMat.spriteWhite, 'spark');
                if (Game.getFloatingText) Game.getFloatingText().spawn(this.x, this.y + 24, getText('combat.ironSkin', null, 'PELLE DI FERRO!'), '#cbd5e1', 20, true);
            }
        }

        amount = Math.max(0, amount);

        if (this.tempHp > 0) {
            Game.getParticle().spawn(this.x, 20, this.y, SharedMat.spriteGreen, 'spark');
            this.glacialShieldMesh.material.opacity = 0.8;
            this.invincibilityTimer = 0.2;
            this.outOfCombatTimer = 3.0;

            if (this.tempHp > amount) {
                this.tempHp -= amount;
                Haptics.onShieldBlock();
                return;
            } else {
                amount -= this.tempHp;
                this.tempHp = 0;
                this.glacialShieldMesh.visible = false;
                AudioEngine.playShoot('explosive_arrow');
                if (amount <= 0.001) {
                    Haptics.onShieldBlock();
                    return;
                }
            }
        }

        let wasDead = this.dead;
        if (Game.matchStats) Game.matchStats.dmgTaken += amount;

        super.takeDamage(amount, source);
        this.invincibilityTimer = 0.30;
      this.outOfCombatTimer = 3.0;
        let attacker = (source && source.sourceEntity) ? source.sourceEntity : source;
        if (attacker && attacker.consecutiveHitsFromPlayer) {
            attacker.consecutiveHitsFromPlayer = 0;
        }
        if (this._focusTarget === attacker) {
            this._focusTarget = null;
        }
        AudioEngine.playHit('player');
       Haptics.onPlayerHit(this.stats.hp <= 0);
      // La combo si spezza sempre quando vieni colpito
        Game.resetCombo();

        if (!wasDead) {
            Game.addTrauma(0.8);

            const hasPhoenixShield = !!((this.modifiers && this.modifiers.phoenixShield) || (typeof ShopSystem !== 'undefined' && ShopSystem.hasMastery('hp', 2)));
            if (this.stats.hp <= 0 && hasPhoenixShield && !this.phoenixUsedThisFloor) {
                this.phoenixUsedThisFloor = true;
                this.dead = false;
                this.stats.hp = Math.max(1, Math.round(this.stats.maxHp * 0.50));
                this.invincibilityTimer = 1.5;
                this.dashCooldown = 0;
                this.dashCharges = this.getDashMaxCharges();
                this.activeShieldCooldown = 0;
                this.totemCooldown = 0;

                Game.hitStop = 0.15;
                Game.addTrauma(1.5);
                AudioEngine.playLevelUp();
                AudioEngine.playShoot('explosive_arrow');
                Game.spawnLightFlash(this.x, this.y, 0xff7722, 11.0, 680, 0.45);
                if (Game.spawnDecal) Game.spawnDecal(this.x, this.y, 'scorch', 1.45);

                const phoenixRad = 320;
                let pNova = Game.getParticle();
                pNova.spawn(this.x, 20, this.y, SharedMat.spriteRed, 'nova');
                pNova.baseSize = 360;
                let pGold = Game.getParticle();
                pGold.spawn(this.x, 26, this.y, SharedMat.spriteYellow, 'nova');
                pGold.baseSize = 260;
                Game.getHazard().spawn(this.x, this.y, phoenixRad, 0.5, 0, 0xff6600, 'nova_ring');

                // Spazza via i proiettili nemici attorno al giocatore durante la resurrezione
                if (Game.projectiles) {
                    const projRadSq = phoenixRad * phoenixRad;
                    for (let i = 0; i < Game.projectiles.length; i++) {
                        let pr = Game.projectiles[i];
                        if (pr.active && pr.owner !== 'player' && MathUtils.distanceSq(this, pr) <= projRadSq) {
                            pr.destroy();
                        }
                    }
                }

                let phoenixDmg = this.stats.maxDmg * 3.0 * this.modifiers.dmgMult;
                let nearby = Game.enemyGrid.findNearby(this, phoenixRad);
                for (let i = 0; i < nearby.length; i++) {
                    let e = nearby[i];
                    if (!e.dead && e.type !== 'crystal' && ((e.type !== 'crate' && e.type !== 'urn') || e.isEssencePod)) {
                        let maxR = phoenixRad + (e.radius || 16);
                        if (MathUtils.distanceSq(this, e) <= maxR * maxR) {
                            e.takeDamage(phoenixDmg, this, false, false);
                            if (!e.dead) {
                                let pushAng = Math.atan2(e.y - this.y, e.x - this.x);
                                let pushDist = e.isBoss ? 120 : (e.type === 'golem' ? 210 : 320);
                                e.push(Math.cos(pushAng), Math.sin(pushAng), pushDist);
                                if (!e.isBoss) e.frozenTimer = Math.max(e.frozenTimer || 0, 1.0);
                            }
                        }
                    }
                }
                Game.getFloatingText().spawn(this.x, this.y + 30, getText('combat.phoenixShield', null, "SCUDO DELLA FENICE (+50% HP)!"), '#fb923c', 36, true);
                return;
            }
            if (this.stats.hp <= 0 && !this._tutMercyUsed && typeof TutorialSystem !== 'undefined' && TutorialSystem.isGuidedWavesActive && TutorialSystem.isGuidedWavesActive()) {
                this._tutMercyUsed = true;
                this.dead = false;
                this.stats.hp = Math.max(1, Math.ceil(this.stats.maxHp * 0.35));
                this.invincibilityTimer = 2.2;
                Game.hitStop = 0.08;
                Game.addTrauma(0.5);
                Game.spawnLightFlash(this.x, this.y, 0x38bdf8, 5.0, 320, 0.35);
                if (typeof AudioEngine !== 'undefined' && AudioEngine.playShieldUp) AudioEngine.playShieldUp(true);
                const mercyNova = Game.getParticle();
                if (mercyNova) { mercyNova.spawn(this.x, 18, this.y, SharedMat.spriteBlue, 'nova'); mercyNova.baseSize = 180; }
                const nearbyMercy = Game.enemyGrid.findNearby(this, 220);
                for (let i = 0; i < nearbyMercy.length; i++) {
                    const me = nearbyMercy[i];
                    if (me && !me.dead && me.type !== 'crystal' && me.type !== 'crate' && me.type !== 'urn') {
                        const pushAng = Math.atan2(me.y - this.y, me.x - this.x);
                        me.push(Math.cos(pushAng), Math.sin(pushAng), 260);
                    }
                }
                Game.getFloatingText().spawn(this.x, this.y + 30, getText('tutorial.floatSecondChance', null, "SECONDA CHANCE! (+35% HP)"), '#38bdf8', 32, true);
                return;
            }
          if (this.stats.hp <= 0) {
                this.dead = true;
                this.clearInputBuffer();
                this.clearJanusClones();
                this.clearKineticEchoes();
                this.clearRunicOrbs(true);
                Game.lives--;

                const lostCoins = Math.floor(Game.coins / 3);
                Game.lastCoinsLost = lostCoins;
                Game.coins = Math.max(0, Game.coins - lostCoins);
                if(UI.els.coins) UI.els.coins.innerText = Game.coins;

              if (Game.lives <= 0) {
                    RunSaveSystem.clearSavedRun();
                    if (typeof TutorialSystem !== 'undefined') TutorialSystem.onFirstGameFinished();
                } else {
                    RunSaveSystem.saveCurrentRun('PLAYING', true);
                }

                let pDirX = 0, pDirY = 0;
                if (this.isDashing) {
                    pDirX = Math.cos(this.dashAngle);
                    pDirY = Math.sin(this.dashAngle);
                } else {
                    if (Game.keys['w'] || Game.keys['arrowup']) pDirY -= 1;
                    if (Game.keys['s'] || Game.keys['arrowdown']) pDirY += 1;
                    if (Game.keys['a'] || Game.keys['arrowleft']) pDirX -= 1;
                    if (Game.keys['d'] || Game.keys['arrowright']) pDirX += 1;
                    if (Game.inputs.left.active) { pDirX = Game.inputs.left.x; pDirY = Game.inputs.left.y; }
                }

                let dirLen = Math.sqrt(pDirX*pDirX + pDirY*pDirY);
                if (dirLen > 0) { pDirX /= dirLen; pDirY /= dirLen; }

                let momentumX = pDirX * (this.isDashing ? 1800 : 1000);
                let momentumZ = pDirY * (this.isDashing ? 1800 : 1000);

                this.isDashing = false;

                AudioEngine.stopAllMusic();
                if (Game.lives > 0) AudioEngine.playDeathMusic(); else AudioEngine.playGameOverSound();

                Game.hitStop = 0.0; // NIENTE FREEZE! L'animazione deve scorrere fluida fin dal frame 1
                Game.addTrauma(5.0);

                AudioEngine.playShoot('explosive_arrow');
                setTimeout(() => AudioEngine.playShoot('chain_lightning'), 80);

                Game.spawnLightFlash(this.x, this.y, 0xff1133, 35.0, 1800, 1.5);
                Game.spawnDecal(this.x, this.y, 'scorch');

                let n1 = Game.getParticle(); n1.spawn(this.x, 20, this.y, SharedMat.spriteWhite, 'nova'); n1.baseSize = 250;
                let n2 = Game.getParticle(); n2.spawn(this.x, 20, this.y, SharedMat.spriteRed, 'nova'); n2.baseSize = 400;

                let pCount = AppSettings.isLow ? 30 : 90;
                for(let i=0; i<pCount; i++) {
                    let p = Game.getParticle();
                    p.spawn(this.x, 20, this.y, SharedMat.spriteBlood, 'blood');

                    p.vx += momentumX * 0.6;
                    p.vz += momentumZ * 0.6;

                    let a = (Math.PI * 2 / pCount) * i;
                    let spark = Game.getParticle();
                    spark.spawn(this.x, 20, this.y, SharedMat.spriteYellow, 'trail', a);

                    spark.vx = (Math.cos(a) * MathUtils.randomRange(600, 1200)) + momentumX * 0.8;
                    spark.vz = (Math.sin(a) * MathUtils.randomRange(600, 1200)) + momentumZ * 0.8;
                    spark.vy = MathUtils.randomRange(300, 900);
                }

                for (let i = 0; i < this.flashMats.length; i++) {
                    this.flashMats[i].emissive.setHex(0x000000);
                }
                this.updateAppearance();

                this.mesh.updateMatrixWorld(true); // FONDAMENTALE: calcola le matrici globali corrette dei figli

                const useSeparateHat = isStarterHatSkin(SkinSystem.selectedId);
                for (let i = 0; i < this.deadPhysicsParts.length; i++) {
                    let part = this.deadPhysicsParts[i];
                    if (part.isHat && !useSeparateHat) {
                        part.mesh.visible = false;
                        part.vx = 0; part.vy = 0; part.vz = 0;
                        continue;
                    }

                    part.original.getWorldPosition(Game._vec3);
                    part.original.getWorldQuaternion(Game._dummyQuat);
                    part.original.getWorldScale(Game._dummyScale);

                    if (part.isHat && part.hatOffset) {
                        this._tmpHatOffset.copy(part.hatOffset).multiply(Game._dummyScale).applyQuaternion(Game._dummyQuat);
                        Game._vec3.add(this._tmpHatOffset);
                    }

                    part.mesh.position.copy(Game._vec3);
                    part.mesh.quaternion.copy(Game._dummyQuat);
                    part.mesh.scale.copy(Game._dummyScale);
                    part.mesh.visible = true;
                    part.mesh.updateMatrix();

                    let da = Math.random() * Math.PI * 2;
                    let dSpeed = MathUtils.randomRange(40, 120);

                    part.vx = (Math.cos(da) * dSpeed) + (momentumX * 0.18);
                    part.vz = (Math.sin(da) * dSpeed) + (momentumZ * 0.18);
                    part.vy = part.isHat ? MathUtils.randomRange(320, 560) : MathUtils.randomRange(250, 500);
                    part.rx = Math.random() * 8 - 4;
                    part.rz = Math.random() * 8 - 4;
                }

                let pChildren = this.mesh.children;
                for (let c = 0; c < pChildren.length; c++) pChildren[c].visible = false;
                if (this.shieldMesh) this.shieldMesh.visible = false;
              if (this.shieldFloorRing) this.shieldFloorRing.visible = false;
                if (this.glacialShieldMesh) this.glacialShieldMesh.visible = false;
                if (this.shadowMesh) this.shadowMesh.visible = false;
                this.auraRingMesh.visible = false;
                this.auraGlow.visible = false;
                this._lastAuraType = null;

        if (typeof UI !== 'undefined' && UI.els && UI.els.bloodVignette) {
            UI.els.bloodVignette.classList.remove('vignette-low-hp-active', 'death-fade-active');
            UI.els.bloodVignette.style.webkitMaskImage = '';
            UI.els.bloodVignette.style.maskImage = '';
            UI.els.bloodVignette.style.opacity = '0';
            if (UI.cache) {
                UI.cache.isLowHp = false;
                UI.cache.lowHpMask = null;
            }
        }

                let activeBoss = (Game.isBossFloor && Game.enemies) ? Game.enemies.find(e => e && e.isBoss) : null;
                let fallbackBossElem = activeBoss ? activeBoss.bossElement : 'red';
                let killerEntity = (source === 'hazard' || source === 'pit')
                    ? { type: source }
                    : ((source && typeof source === 'object' && source.type) ? source : null);
                if (killerEntity && killerEntity.owner === 'enemy') {
                    if (killerEntity.sourceEntity && killerEntity.sourceEntity.type) {
                        killerEntity = killerEntity.sourceEntity;
                    } else {
                        const projToEnemy = { arrow: 'skeleton_archer', enemy_bolt: 'mage', enemy_fireball: 'fire_demon', fire_shape: 'pyromancer', orc_club: 'orc', homing_arrow: 'boss' };
                        killerEntity = { type: projToEnemy[killerEntity.type] || 'orc', bossElement: fallbackBossElem };
                    }
                }
                if (!killerEntity || killerEntity.type === 'crate' || killerEntity.type === 'urn') {
                    if (Game.isBossFloor) {
                        killerEntity = { type: 'boss', bossElement: fallbackBossElem };
                    } else {
                        let closestE = null, minDSq = Infinity;
                        for (let i = 0; i < Game.enemies.length; i++) {
                            let e = Game.enemies[i];
                            if (e && !e.dead && e.type !== 'crystal') {
                                let dSq = MathUtils.distanceSq(this, e);
                                if (dSq < minDSq) { minDSq = dSq; closestE = e; }
                            }
                        }
                        killerEntity = closestE || { type: 'orc' };
                    }
                }
                const defaultColors = {
                    goblin: 0xffcc00, orc: 0x5c4033, skeleton_archer: 0x888888,
                    slime: 0xaa00ff, slime_mini: 0xcc33ff, leaper: 0xaa00ff,
                    crystal: 0xff00ff, crystal_trap: 0xc026d3, pyromancer: 0xff3300, fire_demon: 0xff4400,
                    mage: 0x00aaff, trapper: 0x00e5ff, golem: 0x00aaff, ring_walker: 0x141418,
                    roller: 0xd97706, dark_prophet: 0xff5500, pursuer: 0x7a0822, boss: 0x8c1818,
                    hazard: 0xff5500, pit: 0x3b0764
                };
                const enemyNamesIT = (window.GAME_TEXTS && window.GAME_TEXTS.enemies && window.GAME_TEXTS.enemies.names) || {};
                const bossNamesIT = (window.GAME_TEXTS && window.GAME_TEXTS.enemies && window.GAME_TEXTS.enemies.bossNames) || {};
                let killerBossElem = killerEntity.bossElement || fallbackBossElem;
                let killerName = (killerEntity.type === 'boss' && bossNamesIT[killerBossElem])
                    ? bossNamesIT[killerBossElem]
                    : (enemyNamesIT[killerEntity.type] || getText('death.unknownEntity', null, 'Entità Oscura'));
                if (killerEntity.isPursuer) killerName = getText('enemies.pursuerName', null, 'Inseguitore Immortale');
                else if (killerEntity.isMegaElite) killerName += getText('enemies.suffixMegaElite', null, ' (Mega Elite)');
                else if (killerEntity.isGolden) killerName += getText('enemies.suffixGolden', null, ' (Dorato)');
                else if (killerEntity.isElite) killerName += getText('enemies.suffixElite', null, ' (Elite)');

                let fatalDmg = Math.max(1, Math.round(amount));

                Game.lastKillerInfo = {
                    type: killerEntity.type || 'orc',
                    bossElement: killerBossElem,
                    color: (killerEntity.mat && killerEntity.mat.color) ? killerEntity.mat.color.getHex() : (defaultColors[killerEntity.type] || 0x5c4033),
                    isElite: !!killerEntity.isElite,
                    isMegaElite: !!killerEntity.isMegaElite,
                    isGolden: !!killerEntity.isGolden,
                    isPursuer: !!killerEntity.isPursuer,
                    size: killerEntity.baseModelSize || 16,
                    name: killerName,
                    fatalDamage: fatalDmg
                };
                Game.lastKillerInfo.tip = getDeathTip(Game.lastKillerInfo);

                DeathSceneSystem.playDeathTransition(() => {
                    if (Game.state === 'MENU' || !this.dead) return;

                    Game.state = 'DEAD';
                    if (typeof DropBanner !== 'undefined') DropBanner.clear();
                    document.body.classList.remove('crt-active');
                    let ds = document.getElementById('deathScreen');
                    ds.style.background = '#000000';
                    ds.classList.remove('hidden');

                    let kBadge = document.getElementById('deathKillerBadge');
                    if (kBadge) {
                        let kNameEl = document.getElementById('deathKillerName');
                        let kDmgEl = document.getElementById('deathFatalDmg');
                        if (kNameEl) kNameEl.innerText = Game.lastKillerInfo.name || getText('death.defaultKiller', null, 'Nemico');
                        if (kDmgEl) kDmgEl.innerText = `-${Game.lastKillerInfo.fatalDamage || 0} HP`;
                        kBadge.classList.remove('hidden');
                    }

                    let tipBox = document.getElementById('deathTipBox');
                    if (tipBox) {
                        let tip = Game.lastKillerInfo.tip || getDeathTip(Game.lastKillerInfo);
                        let tipLabelEl = document.getElementById('deathTipLabel');
                        let tipTextEl = document.getElementById('deathTipText');
                        if (tip && tip.text) {
                            if (tipLabelEl) tipLabelEl.innerText = tip.label || getText('death.tipDefaultLabel', null, 'CONSIGLIO');
                            if (tipTextEl) tipTextEl.innerText = tip.text;
                            tipBox.classList.remove('hidden');
                        } else {
                            tipBox.classList.add('hidden');
                        }
                    }

                    if (Game.lives > 0) {
                        document.getElementById('deathTitle').innerText = getText('death.fallenTitle', null, "SEI CADUTO");
                        document.getElementById('deathSubtitle').innerText = getText('death.fallenSubtitle', { lives: Game.lives }, `Vite rimaste: ${Game.lives}`);
                        document.getElementById('deathQuote').classList.add('hidden');
                        document.getElementById('deathMatchStats').classList.add('hidden');
                        document.getElementById('score-save-container').classList.add('hidden');
                        document.getElementById('btn-respawn').classList.remove('hidden');
                        document.getElementById('btn-restart').classList.add('hidden');
                        DeathSceneSystem.start('fallen', Game.lastKillerInfo);
                    } else {
                        document.getElementById('deathTitle').innerText = getText('death.ripTitle', null, "R I P");
                        const timeFormatted = ScoreManager.formatTime(Game.playTime);
                        const prevBest = (typeof ScoreManager !== 'undefined' && ScoreManager.scores && ScoreManager.scores.length > 0) ? ScoreManager.scores[0] : null;
                        const isNewRecord = !prevBest || (Game.floor > prevBest.floor) || (Game.floor === prevBest.floor && Game.totalKills > prevBest.kills);
                        document.getElementById('deathSubtitle').innerText = getText('death.ripSubtitle', { floor: Game.floor, kills: Game.totalKills, time: timeFormatted }, `Piano: ${Game.floor} | Demoni: ${Game.totalKills} | Tempo: ${timeFormatted}`);
                        document.getElementById('deathQuote').innerText = `"${DEATH_QUOTES[Math.floor(Math.random() * DEATH_QUOTES.length)]}"`;
                        document.getElementById('deathQuote').classList.remove('hidden');

                        let mostUsed = getText('death.essenceNone', null, 'NESSUNA'); let maxUse = 0; let eColors = { red: '#ff4d6a', blue: '#38bdf8', green: '#4ade80' }; let eCol = '#cbd5e1';
                        let dmgDealtFinal = 0, avgDpsFinal = 0, maxHitFinal = 0, maxComboFinal = 0, parriesFinal = 0;
                        if (Game.matchStats) {
                            dmgDealtFinal = Math.floor(Game.matchStats.dmgDealt || 0);
                            avgDpsFinal = Math.round(dmgDealtFinal / Math.max(1, Game.playTime || 1));
                            maxHitFinal = Math.floor(Game.matchStats.maxHit || 0);
                            maxComboFinal = Math.floor(Math.max(Game.matchStats.maxCombo || 0, Game.combo || 0));
                            parriesFinal = Math.floor(Game.matchStats.parries || 0);
                            for (let e in Game.matchStats.essencesUsed) {
                                if (Game.matchStats.essencesUsed[e] > maxUse) { maxUse = Game.matchStats.essencesUsed[e]; mostUsed = ESSENCE_NAMES[e]; eCol = eColors[e]; }
                            }
                            document.getElementById('deathMatchStats').innerHTML = `
                                <div class="death-stat-cell">
                                    <span class="death-stat-lbl"><i class="fa-solid fa-fire text-rose-400"></i> ${getText('death.statDmgDealt', null, 'DANNO FATTO')}</span>
                                    <span id="death-stat-dmg-dealt" class="death-stat-val text-white tabular-nums">${dmgDealtFinal}</span>
                                </div>
                                <div class="death-stat-cell">
                                    <span class="death-stat-lbl"><i class="fa-solid fa-gauge-high text-orange-400"></i> ${getText('death.statDps', null, 'DPS MEDIO')}</span>
                                    <span id="death-stat-dps" class="death-stat-val text-orange-300 tabular-nums">${avgDpsFinal}/s</span>
                                </div>
                                <div class="death-stat-cell">
                                    <span class="death-stat-lbl"><i class="fa-solid fa-burst text-amber-300"></i> ${getText('death.statMaxHit', null, 'COLPO MAX')}</span>
                                    <span id="death-stat-max-hit" class="death-stat-val text-amber-300 tabular-nums">${maxHitFinal}</span>
                                </div>
                                <div class="death-stat-cell">
                                    <span class="death-stat-lbl"><i class="fa-solid fa-bolt text-yellow-300"></i> ${getText('death.statMaxCombo', null, 'COMBO MAX')}</span>
                                    <span id="death-stat-max-combo" class="death-stat-val text-yellow-300 tabular-nums">×${maxComboFinal}</span>
                                </div>
                                <div class="death-stat-cell">
                                    <span class="death-stat-lbl"><i class="fa-solid fa-shield-halved text-cyan-300"></i> ${getText('death.statParries', null, 'PARATE SCUDO')}</span>
                                    <span id="death-stat-parries" class="death-stat-val text-cyan-300 tabular-nums">${parriesFinal}</span>
                                </div>
                                <div class="death-stat-cell">
                                    <span class="death-stat-lbl"><i class="fa-solid fa-droplet" style="color: ${eCol}"></i> ${getText('death.statTopEssence', null, 'ESSENZA TOP')}</span>
                                    <span class="death-stat-val truncate max-w-full" style="color: ${eCol}">${mostUsed}</span>
                                </div>
                            `;
                            document.getElementById('deathMatchStats').classList.remove('hidden');
                        }
                        if (typeof UI !== 'undefined' && UI.animateDeathStatsCountUp) {
                            UI.animateDeathStatsCountUp(Game.floor, Game.totalKills, dmgDealtFinal, { dps: avgDpsFinal, maxHit: maxHitFinal, maxCombo: maxComboFinal, parries: parriesFinal }, timeFormatted, isNewRecord);
                        }

                        document.getElementById('btn-respawn').classList.add('hidden');
                        document.getElementById('btn-restart').classList.remove('hidden');
                        document.getElementById('score-save-container').classList.remove('hidden');
                        document.getElementById('playerName').value = '';
                        let btnSave = document.getElementById('btn-save-score');
                        btnSave.innerText = getText('death.saveBtnUpper', null, 'SALVA');
                        btnSave.disabled = false;
                        btnSave.classList.remove('opacity-50', 'cursor-not-allowed', 'bg-green-700');
                        btnSave.classList.add('bg-red-900', 'hover:bg-red-700');
                        DeathSceneSystem.start('rip', Game.lastKillerInfo);
                    }
                }, { mode: (Game.lives > 0 ? 'fallen' : 'rip'), killerInfo: Game.lastKillerInfo });
            }
        }
    }

    gainXp(amount, srcX, srcY) {
        if (amount > 0 && typeof Game !== 'undefined' && Game.spawnHudDust) {
            const count = amount >= 60 ? 11 : (amount >= 25 ? 8 : 6);
            Game.spawnHudDust('xp', srcX !== undefined ? srcX : this.x, srcY !== undefined ? srcY : this.y, count);
        }
        this.xp += amount * this.modifiers.xpMult;
        while (this.xp >= this.xpNeeded) {
            this.level++;
            this.xp -= this.xpNeeded;
            this.xpNeeded = Math.floor(this.xpNeeded * 1.18 + 70);
            if (!this.modifiers.noMaxHpLevelUp) {
                this.baseStats.maxHp += 16;
                let nextMaxHp = this.baseStats.maxHp;
                if (typeof ShopSystem !== 'undefined' && ShopSystem.getRank) {
                    const linfaRank = ShopSystem.getRank('defense_inc2a');
                    if (linfaRank > 0) nextMaxHp = Math.floor(nextMaxHp * (1 + 0.07 * linfaRank));
                    if (ShopSystem.hasNode && ShopSystem.hasNode('defense_topb')) nextMaxHp = Math.floor(nextMaxHp * 1.20);
                }
                this.stats.maxHp = nextMaxHp;
            }
            if (Game.floor <= 10) {
                this.stats.hp = this.stats.maxHp;
            } else {
                const missingHp = Math.max(0, this.stats.maxHp - this.stats.hp);
                const lvlHeal = Math.max(this.stats.maxHp * 0.35, missingHp * 0.65);
                this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + lvlHeal);
            }
            this.stats.minDmg += 2.5; this.stats.maxDmg += 4;
            this.baseStats.minDmg += 2.5; this.baseStats.maxDmg += 4;
            for(let i=0; i< (AppSettings.useMobileLimits?10:(AppSettings.isDesktopUltra?60:30)); i++) Game.getParticle().spawn(this.x, 20, this.y, SharedMat.spriteLevel, 'level');
            Game.getFloatingText().spawn(this.x, this.y, getText('combat.levelUp', null, "LEVEL UP!"), '#ffffff', 28, true);
            AudioEngine.playLevelUp();
            Haptics.rumble(110, 0.50, 0.75, false);
            Game.pushDebris(this.x, this.y, 250, 400);
            if (this.modifiers.levelUpNova) {
                Game.getHazard().spawn(this.x, this.y, 260, 0.45, this.stats.maxDmg * 2.0 * this.modifiers.dmgMult, 0xffd700, 'nova_ring');
                Game.addTrauma(1.0);
            }
        }
    }
    activateShield(fromBuffer = false) {
        if (this.dead) return false;
        if (this.activeShieldCooldown <= 0 && (this.activeShieldTimer <= 0 || this.autoShieldActive)) {
            if (this._inputBuffer) this._inputBuffer.shield = 0;
            this.autoShieldActive = false;
            this.activeShieldTimer = 3.0 + this.modifiers.shieldDurationAdd;
            if (this.modifiers.seismicShield) {
                Game.getHazard().spawn(this.x, this.y, 250, 0.4, this.stats.maxDmg * 1.0 * this.modifiers.dmgMult, 0xffffff, 'seismic_nova_ring');
            }
            this.shieldAbsorbed = 0;
            this.shieldHealCount = 0;
            this._guardianShieldCdRefund = 0;
            this._guardianAbsorbIcd = 0;
            this._guardianSlowTick = 0;
            this.shieldMesh.visible = true;
            if (this.shieldFloorRing) this.shieldFloorRing.visible = true;

            let shieldColor = 0x00DDFF;
            if (this.essence === 'red') shieldColor = ESSENCE_COLORS.red;
            else if (this.essence === 'blue') shieldColor = ESSENCE_COLORS.blue;
            else if (this.essence === 'green') shieldColor = ESSENCE_COLORS.green;
            this.setShieldVisualColor(shieldColor, shieldColor);

            this.shieldMesh.material.opacity = 0.9;
            if (typeof UI !== 'undefined' && UI.triggerPulseClass && UI.els.btnShield) {
                UI.triggerPulseClass(UI.els.btnShield, 'anim-hud-pop');
            }
            AudioEngine.playShieldUp(!!this.modifiers.seismicShield);
            Haptics.onShieldUp(!!this.modifiers.seismicShield);
            if (this.modifiers.janusMirror) this.spawnJanusClone('shield');
            return true;
        }
        if (!fromBuffer) {
            if (this._inputBuffer) this._inputBuffer.shield = 0.14;
            if (this.activeShieldCooldown > 0 && typeof UI !== 'undefined' && UI.triggerPulseClass && UI.els && UI.els.btnShield) {
                UI.triggerPulseClass(UI.els.btnShield, 'anim-skill-blocked');
            }
        }
        return false;
    }
}
