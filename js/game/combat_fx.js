class Projectile {
    constructor() {
        this.active = false;
        this.group = new THREE.Group();
        this.mesh = new THREE.Mesh(SharedGeo.sphere, SharedMat.arrow);
        this.group.matrixAutoUpdate = false;
        this.mesh.matrixAutoUpdate = false;
        this.group.add(this.mesh);
        this.group.visible = false;
        this.hitEnemies = new Set();
        this.updateOffset = Math.floor(Math.random() * 15);
        Game.scene.add(this.group);
        this.groundGlow = null;
        this._glowVisible = false;
        this._glowColorHex = 0xffffff;
        this._glowBaseScale = 50;
        this._glowCurScale = 50;
        this._glowCurAlpha = 0.5;
        this.streakMesh = null;
        this.streakMat = null;
        this._streakVisible = false;
        this._streakColorHex = 0xffffff;
        this._streakLen = 40;
        this._streakWid = 8;
        this._streakCurLen = 0;
        this._streakCurAlpha = 0;
        this._streakMaxOpacity = 0.60;

        this.windX = 0;
        this.windZ = 0;
        this.windIntensity = 0;
    }

    ensureGroundGlow() {
        // Sostituito dal batch instanziato unico Game.projectileGlowMesh (1 sola Draw Call su tutti i preset)
    }

    ensureStreakMesh() {
        // Sostituito dal batch instanziato unico Game.projectileStreakMesh (1 sola Draw Call su tutti i preset)
    }

    spawn(x, y, angle, speed, damage, owner, type, piercing=false, isCrit=false, sourceEntity=null) {
        this.active = true; this.group.visible = true; this.x = x; this.y = y; this.angle = angle; this.vx = Math.cos(angle) * speed; this.vy = Math.sin(angle) * speed;
       this.damage = damage; this.owner = owner; this.type = type; this.piercing = piercing; this.pierceCount = 0; this.fullPierceCount = 0; this.pierceHits = 0; this._piercedOnce = false; this.pierceFalloff = false; this.bounceCount = (type === 'chain_lightning') ? 2 : 0;
        this.isCrit = isCrit;
        this.hitEnemies.clear(); this.target = null; this.canInfect = true;
        this.sourceEntity = sourceEntity;
        this._age = 0;
        this._tutDodgeCredited = false;
        this._travelDist = 0;
        this.spiralRate = 0;
        this._curSpeed = speed;
        this.maxSpiralSpeed = speed;
        this._trailClearDist = (sourceEntity && sourceEntity.radius) ? Math.max(24, sourceEntity.radius + 10) : 26;

        let playerRangeDist = 700;
        this.hunterDistScaling = false;
        this.life = owner === 'player' ? (playerRangeDist / Math.max(1, speed)) : Math.min(3.0, 600 / Math.max(1, speed));
        this.radius = 6; let mat = SharedMat.arrow; let geo = SharedGeo.sphere;

        if (type === 'arrow') { mat = SharedMat.arrow; geo = SharedGeo.archerArrow; }
        if (type === 'player_arrow') { mat = SharedMat.playerArrow; geo = SharedGeo.projBolt; this.radius = 7.0; }
        if (type === 'explosive_arrow') { mat = SharedMat.explosiveArrow; this.radius = 16; geo = SharedGeo.projOrb; }
        if (type === 'chain_lightning') { mat = SharedMat.chainLightning; this.radius = 11; geo = SharedGeo.projBolt; }
        if (type === 'homing_arrow') { mat = SharedMat.homingArrow; this.radius = 8; geo = SharedGeo.arcaneDart; }
        if (type === 'bone_dart') { mat = SharedMat.boneDart; this.radius = 7.5; geo = SharedGeo.boneDart; this.life = 1.15; }
        if (type === 'enemy_fireball') { mat = SharedMat.enemyFireball; this.radius = 25; geo = SharedGeo.projOrb; }
        if (type === 'enemy_bolt') { mat = SharedMat.enemyBolt; this.radius = 15; geo = SharedGeo.projBolt; }
        if (type === 'fire_shape') { mat = SharedMat.fireShape; this.radius = 20; geo = SharedGeo.projOrb; }
        if (type === 'orc_club') { mat = SharedMat.orcClub; geo = SharedGeo.orcClub; this.radius = 16; this.life = 1.45; }

let projScale = 1.0;
if (owner === 'player' && Game.isCorrupted && Game.corruptedType === 'critical_mass') {
    projScale = 1.0 + Math.min(Game.combo * 0.03, 1.5);
}
this.radius *= projScale;
this._projScale = projScale;
this._isDirectionalBolt = (type === 'player_arrow' || type === 'chain_lightning' || type === 'enemy_bolt');

this.mesh.geometry = geo; this.mesh.material = mat; this.group.position.set(x, 15, y);

if (type === 'arrow') {
    this.mesh.scale.setScalar(1.04 * projScale);
    this.mesh.rotation.z = -Math.PI/2; this.mesh.rotation.y = -angle; this.mesh.rotation.x = 0;
} else if (type === 'homing_arrow') {
    this.mesh.scale.setScalar(10.5 * projScale);
    this.mesh.rotation.z = -Math.PI/2; this.mesh.rotation.y = -angle; this.mesh.rotation.x = 0;
} else if (type === 'bone_dart') {
    this.mesh.scale.setScalar(1.0 * projScale);
    this.mesh.rotation.z = -Math.PI/2; this.mesh.rotation.y = -angle; this.mesh.rotation.x = 0;
} else if (this._isDirectionalBolt) {
    this.mesh.scale.set(this.radius * 0.92, this.radius * 1.18, this.radius * 0.92);
    this.mesh.rotation.z = -Math.PI/2; this.mesh.rotation.y = -angle; this.mesh.rotation.x = 0;
} else {
    this.mesh.scale.setScalar(this.radius);
    this.mesh.rotation.set(0,0,0);
}

       this.mesh.updateMatrix(); this.group.updateMatrix();

        if (type !== 'arrow') {
            let colorHex = 0xffffff;

            let glowSize = 50;

            if (type === 'player_arrow') { colorHex = 0xffff00; glowSize = 45; }
            if (type === 'explosive_arrow') { colorHex = 0xff3300; glowSize = 85; }
            if (type === 'chain_lightning') { colorHex = 0x00aaff; glowSize = 65; }
            if (type === 'homing_arrow') { colorHex = 0x33ff00; glowSize = 65; }
            if (type === 'bone_dart') { colorHex = 0xff3b5c; glowSize = 52; }
            if (type === 'enemy_fireball' || type === 'fire_shape') { colorHex = 0xff3300; glowSize = 85; }
            if (type === 'enemy_bolt') { colorHex = 0x00aaff; glowSize = 60; }
            if (type === 'orc_club') { colorHex = 0xff4400; glowSize = 50; }

            this._glowColorHex = colorHex;
            this._glowBaseScale = glowSize * projScale;
            this._glowCurScale = this._glowBaseScale;
            this._glowCurAlpha = (!AppSettings.isLow && !AppSettings.useMobileLimits) ? 0.44 : 0.78;
            this._glowVisible = true;
            if (type !== 'orc_club') {
                const isHoming = (type === 'homing_arrow' || type === 'bone_dart');
                this._streakColorHex = isCrit ? 0xfff08a : colorHex;
                this._streakLen = (isHoming
                    ? Math.max(30, Math.min(50, speed * 0.060))
                    : Math.max(46, Math.min(138, speed * 0.145))) * projScale;
                this._streakWid = Math.max(isHoming ? 6.5 : 8.5, this.radius * (isHoming ? 1.30 : 1.55));
                this._streakMaxOpacity = (type === 'explosive_arrow' || type === 'enemy_fireball') ? 0.58 : (isCrit ? 0.78 : 0.66);
            }
            this._streakVisible = false;
        } else {
            this._glowVisible = false;
            this._streakColorHex = 0xf4d8a8;
            this._streakLen = Math.max(34, Math.min(76, speed * 0.11)) * projScale;
            this._streakWid = 5.0 * projScale;
            this._streakMaxOpacity = 0.42;
            this._streakVisible = false;
        }

        this.windX = x;
        this.windZ = y;
        this.windIntensity = 0.25;
    }
    applyPlayerPathScaling(player) {
        if (!player || !player.modifiers || this.owner !== 'player') return;
        const speed = Math.max(1, this._curSpeed || Math.hypot(this.vx, this.vy) || 1);
        if (player.modifiers.pathBlade) {
            this.life = (700 * 0.40) / speed;
            this.hunterDistScaling = false;
        } else if (player.modifiers.pathHunter) {
            this.life = (700 * 1.30) / speed;
            this.hunterDistScaling = true;
        }
    }
    update(dt) {
        if (dt === 0) return;

        if (!this.active) {
            if (this.windIntensity > 0) {
                this.windIntensity *= Math.exp(-dt * 4.8);
                if (this.windIntensity < 0.02) this.windIntensity = 0;
            }
            return;
        }

        const wakeLag = 1.0 - Math.exp(-dt * 36.0);
        this.windX += (this.x - this.windX) * wakeLag;
        this.windZ += (this.y - this.windZ) * wakeLag;
        this.windIntensity += (1.55 - this.windIntensity) * (1.0 - Math.exp(-dt * 20.0));

        if (this.type === 'homing_arrow' || this.type === 'bone_dart') {

            if (this.owner === 'player') {
                const seekRad = (this.type === 'bone_dart') ? 460 : 400;
                this._retargetCd = (this._retargetCd || 0) - dt;
                const needImmediate = this.target && (this.target.dead || this.hitEnemies.has(this.target.id));
                if (needImmediate || this._retargetCd <= 0) {
                    this._retargetCd = 0.22;
                    let closest = null; let minDistSq = seekRad * seekRad;
                    let nearby = Game.enemyGrid.findNearby(this, seekRad);
                    for(let i=0, len=nearby.length; i<len; i++) {
                        let e = nearby[i];
                        if(e && !this.hitEnemies.has(e.id) && !e.dead) { let dSq = MathUtils.distanceSq(this, e); if(dSq < minDistSq) { minDistSq = dSq; closest = e; } }
                    }
                    this.target = closest;
                }
            } else {
                this.target = Game.player;
            }

            if (this.target && !this.target.dead) {
                let targetAngle = Math.atan2(this.target.y - this.y, this.target.x - this.x);
                let diff = MathUtils.wrapAngle(targetAngle - this.angle);

                // BILANCIAMENTO: Il giocatore curva a 5.0 (Dardo d'Osso a 7.0), il boss curva a 1.40 per permettere lo scatto/schivata (Dodge)
                let turnSpeed = this.owner === 'player' ? (this.type === 'bone_dart' ? 7.0 : 5.0) : 1.40;
                this.angle += diff * turnSpeed * dt;

                let speed = Math.sqrt(this.vx*this.vx + this.vy*this.vy);
                this.vx = Math.cos(this.angle) * speed;
                this.vy = Math.sin(this.angle) * speed;
                this.mesh.rotation.y = -this.angle;
                this.mesh.updateMatrix();
            }
        } else if (this.spiralRate !== 0) {
            this.angle += this.spiralRate * dt;
            if (this._curSpeed < this.maxSpiralSpeed) {
                this._curSpeed = Math.min(this.maxSpiralSpeed, this._curSpeed + 135 * dt);
            }
            this.vx = Math.cos(this.angle) * this._curSpeed;
            this.vy = Math.sin(this.angle) * this._curSpeed;
        }
       this.x += this.vx * dt; this.y += this.vy * dt; this.life -= dt; this.group.position.set(this.x, 15, this.y);
        this._age = (this._age || 0) + dt;
        this._travelDist = (this._travelDist || 0) + Math.hypot(this.vx * dt, this.vy * dt);
        const trailClearDist = this._trailClearDist || 26;
        const trailFormed = (this._age >= 0.035 && this._travelDist > trailClearDist);

        // FIX THERMAL THROTTLING: Calcola le trasparenze del bagliore SOLO se il proiettile è nell'inquadratura.
        let isVisibleToCam = Math.abs(this.x - Game.camera.position.x) < 800 && Math.abs(this.y - Game.camera.position.z) < 1200;

        if (this.type !== 'arrow' && isVisibleToCam) {
            const flicker = (Math.sin(this.life * 30) * 0.1) + (Math.cos(this.life * 45) * 0.1);
            const baseOp = (!AppSettings.isLow && !AppSettings.useMobileLimits) ? 0.44 : 0.78;
            this._glowCurAlpha = Math.max(0.15, Math.min(1.0, baseOp + flicker * 0.5));
            this._glowCurScale = (this._glowBaseScale || 50) + (flicker * 15);
            this._glowVisible = true;
        } else {
            this._glowVisible = false;
        }
        if (this.type !== 'orc_club' && isVisibleToCam && trailFormed) {
            const targetLen = this._streakLen || 40;
            const formedLen = Math.min(targetLen, this._travelDist - trailClearDist);
            if (formedLen > 0.5) {
                const fadeIn = Math.min(1.0, formedLen / Math.max(18.0, targetLen * 0.45));
                const presetMult = AppSettings.isLow ? 0.82 : 1.0;
                this._streakCurLen = formedLen;
                this._streakCurAlpha = (this._streakMaxOpacity || 0.62) * fadeIn * presetMult;
                this._streakVisible = true;
            } else {
                this._streakVisible = false;
            }
        } else {
            this._streakVisible = false;
        }

        if (isVisibleToCam) {
            if (this.type === 'orc_club') {
                this.mesh.rotation.y = -this.angle + Math.PI / 2;
                this.mesh.rotation.x += dt * 20;
                this.mesh.rotation.z = 0;
                this.mesh.scale.setScalar(this.radius);
                this.mesh.updateMatrix();
            } else if (this._isDirectionalBolt) {
                const pulse = 1.0 + Math.sin(this.life * 22) * 0.06;
                this.mesh.rotation.z = -Math.PI / 2;
                this.mesh.rotation.y = -this.angle;
                this.mesh.rotation.x = 0;
                this.mesh.scale.set(this.radius * 0.92 * pulse, this.radius * 1.18 * pulse, this.radius * 0.92 * pulse);
                this.mesh.updateMatrix();
            } else if (this.type !== 'arrow' && this.type !== 'homing_arrow' && this.type !== 'bone_dart') {
                this.mesh.rotation.x += dt * 4.5;
                this.mesh.rotation.y += dt * 3.8;
                let pulse = this.radius * (1.0 + Math.sin(this.life * 20) * 0.06);
                this.mesh.scale.setScalar(pulse);
                this.mesh.updateMatrix();
            }
            this.group.updateMatrix();
        }

        if (this.life <= 0) { this.destroy(); return; }
        if (Game.map.isSolid(this.x, this.y, true)) { this.destroy(); return; }

        if (this.owner === 'player') {
            let searchRadius = this.radius + 30;
            let nearby = Game.enemyGrid.findNearby(this, searchRadius);

            for(let i=0, len=nearby.length; i<len; i++) {
                let e = nearby[i];
                if (!this.active) return;
                if (!e || e.dead) continue;

                if (!this.hitEnemies.has(e.id)) {
                    let exactRadSq = (this.radius + e.radius) * (this.radius + e.radius);

                    // OTTIMIZZAZIONE CPU: "Inlining" del calcolo della distanza.
                    // Evita l'overhead della chiamata a funzione MathUtils in un loop critico annidato.
                    let dx = e.x - this.x;
                    let dy = e.y - this.y;
                    let distSq = (dx * dx) + (dy * dy);

                    if (distSq < exactRadSq) {
                        e._astralBlockedHit = false;
                        Game._activeHitProj = this;
                        const applyFalloff = this.pierceFalloff && ((this.pierceHits || 0) > (this.fullPierceCount || 0));
                        let hitDmg = applyFalloff ? (this.damage * 0.65) : this.damage;
                        if (this.hunterDistScaling) {
                            const distT = Math.max(0, Math.min(1, ((this._travelDist || 0) - 110) / 320));
                            hitDmg *= (0.70 + distT * 0.60);
                        }
                        e.takeDamage(hitDmg, Game.player, this.isCrit, this.canInfect);
                        Game._activeHitProj = null;
                        if (e._astralBlockedHit) {
                            e._astralBlockedHit = false;
                            this.destroy(true);
                            return;
                        }
                        if(this.type === 'homing_arrow') e.slowedTimer = 2.0;
                        this.handleHit(e);
                    }
                }
            }
      } else {
            if (!Game.player || Game.player.dead) return;
            let effectivePlayerRadius = (Game.player.activeShieldTimer > 0 && this.type !== 'fire_shape') ? Game.player.radius + 15 : Game.player.radius;
            let pRadCheck = (this.radius + effectivePlayerRadius) * (this.radius + effectivePlayerRadius);

            let dx = Game.player.x - this.x;
            let dy = Game.player.y - this.y;

           if ((dx * dx) + (dy * dy) < pRadCheck) {
                if (Game.player.activeShieldTimer > 0 && this.type !== 'fire_shape') {
                    Game.player.shieldAbsorbed++;
                    if (typeof TutorialSystem !== 'undefined') TutorialSystem.onEvent('shield_absorb');
                    if (Game.player.onShieldParry) {
                        Game.player.onShieldParry();
                    }
                    Game.getParticle().spawn(this.x, 15, this.y, SharedMat.spriteBlue, 'spark');
                    AudioEngine.playShieldAbsorb('projectile', Game.player.shieldAbsorbed);

                    if ((Game.player.shieldHealCount || 0) < 4) {
                        Game.player.shieldHealCount = (Game.player.shieldHealCount || 0) + 1;
                        let healPct = (Game.player.essence === 'green' ? 0.05 : 0.03) * Game.getHealScale();
                        let heal = Game.player.stats.maxHp * healPct;
                        Game.player.stats.hp = Math.min(Game.player.stats.maxHp, Game.player.stats.hp + heal);
                    }

                    Game.addUltimateCharge(5.0);
                    Game.player.shieldFlashTimer = 0.15;

                    if (Game.player.essence === 'red') {
                        let returnAngle = this.angle + Math.PI;
                        if (this.sourceEntity && !this.sourceEntity.dead) {
                            returnAngle = Math.atan2(this.sourceEntity.y - this.y, this.sourceEntity.x - this.x);
                        }
                        let p = Game.getProjectile();
                        p.spawn(this.x, this.y, returnAngle, 800, Game.player.stats.maxDmg * 1.5 * Game.player.modifiers.dmgMult, 'player', 'explosive_arrow');
                        p.radius = 8; p.mesh.scale.setScalar(8); p.mesh.updateMatrix();
                        p.canInfect = false;
                        AudioEngine.playShoot('flame');
                    } else if (Game.player.essence === 'blue') {
                        if (this.sourceEntity && !this.sourceEntity.dead && this.sourceEntity.frozenTimer !== undefined) {
                            this.sourceEntity.frozenTimer = 1.5;
                            Game.getParticle().spawn(this.sourceEntity.x, 20, this.sourceEntity.y, SharedMat.spriteBlue, 'nova');
                            AudioEngine.playShoot('chain_lightning');
                        }
                    } else if (Game.player.essence === 'green') {
                        Game.player.greenSpeedTimer = 3.0;
                        Game.player.greenSpeedStacks = Math.min(4, (Game.player.greenSpeedStacks || 0) + 1);
                        Game.getParticle().spawn(Game.player.x, 20, Game.player.y, SharedMat.spriteGreen, 'spark');
                    }
                    this.handleHit(null);
                } else if (Game.player.isDashing && typeof TutorialSystem !== 'undefined' && TutorialSystem.enabled && TutorialSystem.activeStep && TutorialSystem.activeStep.id === 'dash') {
                    if (!this._tutDodgeCredited) {
                        this._tutDodgeCredited = true;
                        TutorialSystem.onEvent('dash_dodge');
                    }
                    this.handleHit(null);
                } else {
                    if (this.type !== 'fire_shape') Game.player.takeDamage(this.damage, this.sourceEntity || this);
                    this.handleHit(null);
                }
            }
        }
        if (this.life <= 0) this.destroy();
        const trailMod = AppSettings.isLow ? (isTouchDevice ? 10 : 8) : (AppSettings.isBalanced ? (isTouchDevice ? 7 : 5) : 3);
        if(this.active && trailFormed && this.type !== 'arrow' && (Game.frameCount + this.updateOffset) % trailMod === 0) {
            let pMat = SharedMat.spriteWhite;
            let pType = 'trail';

            if (this.type === 'player_arrow') pMat = SharedMat.spriteYellow;
            if (this.type === 'explosive_arrow' || this.type === 'enemy_fireball' || this.type === 'fire_shape') pMat = SharedMat.spriteRed;
            if (this.type === 'homing_arrow') pMat = SharedMat.spriteGreen;
            if (this.type === 'bone_dart') pMat = (Game.frameCount % 2 === 0) ? SharedMat.spriteWhite : SharedMat.spriteRed;
            if (this.type === 'orc_club') pMat = SharedMat.spriteWoodDust;

            if (this.type === 'chain_lightning' || this.type === 'enemy_bolt') {

                pMat = (Game.frameCount % 2 === 0) ? SharedMat.spriteBlue : SharedMat.spriteWhite;
                pType = 'electric';
            }

            let p = Game.getParticle();
            p.spawn(this.x, 15, this.y, pMat, pType);
            if (this.type === 'player_arrow' || this.type === 'homing_arrow' || this.type === 'bone_dart') {
                p.baseSize = 4;
                p.mesh.scale.set(4, 4, 1);
            }
        }
    }
    handleHit(target) {
        if (target) {
            this.hitEnemies.add(target.id);
            if (this.owner === 'player' && Game.getParticle) {
                const impMat = this.type === 'explosive_arrow'
                    ? SharedMat.spriteRed
                    : (this.type === 'chain_lightning'
                        ? SharedMat.spriteBlue
                        : (this.type === 'homing_arrow'
                            ? SharedMat.spriteGreen
                            : (this.isCrit ? SharedMat.spriteWhite : SharedMat.spriteYellow)));
                const spCount = AppSettings.isLow ? 1 : (this.isCrit ? 3 : 2);
                const baseAng = this.angle;
                for (let s = 0; s < spCount; s++) {
                    const sp = Game.getParticle();
                    const spread = (s - (spCount - 1) * 0.5) * 0.42 + (Math.random() - 0.5) * 0.22;
                    const ang = baseAng + spread;
                    const spd = (this.isCrit ? 190 : 135) + Math.random() * 65;
                    sp.spawn(this.x, 16, this.y, (this.isCrit && s === 0) ? SharedMat.spriteYellow : impMat, 'spark');
                    sp.vx = Math.cos(ang) * spd;
                    sp.vz = Math.sin(ang) * spd;
                    sp.vy = 55 + Math.random() * 65;
                    sp.baseSize = this.isCrit ? 11 : 8;
                    sp.life = this.isCrit ? 0.22 : 0.16;
                    sp.maxLife = sp.life;
                }
                if (this.isCrit && !AppSettings.isLow) {
                    const cFlash = Game.getParticle();
                    cFlash.spawn(this.x, 16, this.y, SharedMat.spriteYellow, 'nova');
                    cFlash.baseSize = 26;
                    cFlash.life = 0.12;
                    cFlash.maxLife = 0.12;
                }
            }
        }
        if (this.type === 'chain_lightning' && target && this.bounceCount > 0 && !this.piercing) {
            this.bounceCount--; let nearby = Game.enemyGrid.findNearby(this, 300); let closest = null; let minDistSq = 300*300;
            for(let i=0, len=nearby.length; i<len; i++) {
                let e = nearby[i]; if(!this.hitEnemies.has(e.id) && !e.dead) { let dSq = MathUtils.distanceSq(this, e); if(dSq < minDistSq) { minDistSq = dSq; closest = e; } }
            }
            if (closest) {
                this.angle = Math.atan2(closest.y - this.y, closest.x - this.x); let speed = Math.sqrt(this.vx*this.vx + this.vy*this.vy);
                this.vx = Math.cos(this.angle) * speed; this.vy = Math.sin(this.angle) * speed; this.damage *= 0.8; return;
            }
        }
       if (this.pierceCount > 0 || this.piercing) {
            if (this.pierceCount > 0) this.pierceCount--;
            this.pierceHits = (this.pierceHits || 0) + 1;
            this._piercedOnce = true;
            if (this.type === 'homing_arrow' || this.type === 'bone_dart') {
                this.target = null;
            } else if (this.type === 'explosive_arrow') {
                Game.addTrauma(0.3);
                Game.pushDebris(this.x, this.y, 160, 350);
                let nearby = Game.enemyGrid.findNearby(this, 120);
                for (let i = 0, len = nearby.length; i < len; i++) {
                    let e = nearby[i];
                    if (e && e !== target && !e.dead && MathUtils.distanceSq(this, e) < 120 * 120) {
                        e.takeDamage(this.damage * 1.5, Game.player, false, false);
                    }
                }
                let pCount = AppSettings.isLow ? 4 : (AppSettings.useMobileLimits ? 8 : 15);
                for (let i = 0; i < pCount; i++) {
                    let a = (Math.PI * 2 / pCount) * i;
                    Game.getParticle().spawn(this.x, 15, this.y, SharedMat.spriteRed, 'flame', a);
                }
                Game.getParticle().spawn(this.x, 15, this.y, SharedMat.spriteWhite, 'nova');
                Game.spawnLightFlash(this.x, this.y, 0xff3300, 8.0, 500);
            }
            return;
        }
        this.destroy(false, target);
    }
   neutralize() {
        if (!this.active) return;
        this._glowVisible = false;
        this._streakVisible = false;
        this.active = false;
        this.windX = this.x;
        this.windZ = this.y;
        this.windIntensity = 0.9;
        this.group.visible = false;
        AudioEngine.playProjectileNeutralize();
        let puff = Game.getParticle();
        puff.spawn(this.x, 16, this.y, SharedMat.spriteWhite, 'nova');
        puff.baseSize = 28;
        puff.life = 0.10; puff.maxLife = 0.10;
        let spCount = AppSettings.isLow ? 1 : (AppSettings.useMobileLimits ? 2 : 4);
        for (let i = 0; i < spCount; i++) {
            Game.getParticle().spawn(this.x, 16, this.y, i % 2 === 0 ? SharedMat.spriteRed : SharedMat.spriteYellow, 'spark');
        }
    }
    destroy(skipExplosion = false, directTarget = null) {
        if (!this.active) return;
        this._glowVisible = false;
        this._streakVisible = false;
        this.active = false;
        if (this.type === 'explosive_arrow' || this.type === 'enemy_fireball' || this.type === 'fire_shape') {
            this.windX = this.x;
            this.windZ = this.y;
            this.windIntensity = 3.2;
        } else {
            this.windIntensity = Math.min(this.windIntensity || 1.1, 1.35);
        }
        this.group.visible = false;
        let pMat = SharedMat.spriteWhite;
        if (this.type === 'player_arrow') pMat = SharedMat.spriteYellow;
        if (this.type === 'explosive_arrow' || this.type === 'enemy_fireball' || this.type === 'fire_shape') pMat = SharedMat.spriteRed;
       if (this.type === 'chain_lightning' || this.type === 'enemy_bolt') pMat = SharedMat.spriteBlue;
        if (this.type === 'homing_arrow') pMat = SharedMat.spriteGreen;
        if (this.type === 'orc_club') pMat = SharedMat.spriteWoodDust;
        let count = AppSettings.isLow ? 1 : (AppSettings.useMobileLimits ? 2 : (AppSettings.isDesktopUltra ? 12 : 6));
        for(let i=0; i<count; i++) Game.getParticle().spawn(this.x, 15, this.y, pMat, 'spark');
        if (this.type === 'fire_shape') Game.getHazard().spawn(this.x, this.y, 45, 8.0, this.damage, 0xff3300, 'enemy_fire');
       if (this.type === 'explosive_arrow' && !skipExplosion) {
                Game.addTrauma(0.3);
           Game.pushDebris(this.x, this.y, 160, 350);
           let nearby = Game.enemyGrid.findNearby(this, 120);
                for(let i=0, len=nearby.length; i<len; i++) { let e = nearby[i]; if (e && e !== directTarget && !e.dead && !(e.isEssencePod && this.hitEnemies.has(e.id)) && MathUtils.distanceSq(this, e) < 120*120) e.takeDamage(this.damage * 1.5, Game.player, false, false); }

                let pCount = AppSettings.isLow ? 4 : (AppSettings.useMobileLimits ? 8 : 15);
                for(let i=0; i<pCount; i++) {
                    let a = (Math.PI * 2 / pCount) * i;
                    Game.getParticle().spawn(this.x, 15, this.y, SharedMat.spriteRed, 'flame', a);
                }

                Game.getParticle().spawn(this.x, 15, this.y, SharedMat.spriteWhite, 'nova');

                Game.spawnLightFlash(this.x, this.y, 0xff3300, 8.0, 500);
                Game.spawnDecal(this.x, this.y, 'scorch');
            }
    }
}
class Particle {
    constructor() {
        this.active = false;
        this._activeIdx = -1;
        // Nodo dati leggero: renderizzato nei 3 batch GPU instanziati (Game.particleBatches) invece di 2500 nodi THREE.Sprite in scena
        this.mesh = {
            position: new THREE.Vector3(),
            scale: new THREE.Vector3(1, 1, 1),
            material: SharedMat.spriteWhite,
            visible: false,
            updateMatrix() {},
            updateMatrixWorld() {}
        };
    }

    deactivate() {
        this.active = false;
        this.mesh.visible = false;
        if (this._activeIdx !== -1 && Game.activeParticles) {
            const list = Game.activeParticles;
            const last = list.pop();
            if (last && last !== this && this._activeIdx < list.length) {
                list[this._activeIdx] = last;
                last._activeIdx = this._activeIdx;
            }
            this._activeIdx = -1;
        }
    }

    spawn(x, y, z, mat, type='spark', dirAngle=null) {
        if (Game.particlesThisFrame > AppSettings.maxParticlesPerFrame) {
            if (this.active) this.deactivate();
            return;
        }
        if (type !== 'level' && Game._camFocusX !== undefined) {
            const cullX = isTouchDevice ? 1200 : 1500;
            const cullZ = isTouchDevice ? 1300 : 1500;
            if (Math.abs(x - Game._camFocusX) > cullX || Math.abs(z - Game._camFocusZ) > cullZ) {
                if (this.active) this.deactivate();
                return;
            }
        }
        Game.particlesThisFrame = (Game.particlesThisFrame || 0) + 1;

        this.active = true;
        if (this._activeIdx === -1 && Game.activeParticles) {
            this._activeIdx = Game.activeParticles.length;
            Game.activeParticles.push(this);
        }
        this.type = type;
        this.seed = Math.random() * 100;

        if (type === 'nova') {
            this.life = 0.15;
            this.baseSize = isTouchDevice ? (AppSettings.isUltra ? MathUtils.randomRange(36, 58) : MathUtils.randomRange(30, 50)) : MathUtils.randomRange(60, 100);
            this.vx = 0; this.vy = 0; this.vz = 0;
        } else if (type === 'ambient') {
            this.life = MathUtils.randomRange(4.0, 7.0);
            this.baseSize = MathUtils.randomRange(5, 12);
            this.vx = MathUtils.randomRange(-20, 20);
            this.vy = MathUtils.randomRange(-150, -80);
            this.vz = MathUtils.randomRange(-20, 20);
        } else if (type === 'dust') {
            this.life = MathUtils.randomRange(0.4, 0.6);
            this.baseSize = MathUtils.randomRange(15, 25);
            this.vx = MathUtils.randomRange(-15, 15);
            this.vy = MathUtils.randomRange(5, 15);
            this.vz = MathUtils.randomRange(-15, 15);
        } else if (type === 'ash') {
            this.life = MathUtils.randomRange(1.4, 2.7);
            this.baseSize = isTouchDevice
                ? (AppSettings.isUltra ? MathUtils.randomRange(4.8, 9.2) : MathUtils.randomRange(4.2, 8.2))
                : MathUtils.randomRange(5.5, 11.0);
            this.vx = MathUtils.randomRange(-16, 16);
            this.vy = MathUtils.randomRange(18, 42);
            this.vz = MathUtils.randomRange(-16, 16);
        } else if (type === 'trail') {
            this.life = MathUtils.randomRange(0.2, 0.4);
            this.baseSize = 12;
            this.vx = MathUtils.randomRange(-15, 15);
            this.vy = MathUtils.randomRange(10, 30);
            this.vz = MathUtils.randomRange(-15, 15);
        } else if (type === 'electric') {
            this.life = MathUtils.randomRange(0.1, 0.2);
            this.baseSize = MathUtils.randomRange(6, 12);
            this.vx = MathUtils.randomRange(-5, 5);
            this.vy = MathUtils.randomRange(-20, 20);
            this.vz = MathUtils.randomRange(-5, 5);
        } else {
            this.life = type === 'flame' ? MathUtils.randomRange(0.15, 0.45) : MathUtils.randomRange(0.2, 0.5);

            let defaultSize = type === 'blood' ? 12 : (type==='level'? 16 : (type==='flame'? 24 : 10));
            this.baseSize = isTouchDevice ? (AppSettings.isUltra ? defaultSize * 0.72 : defaultSize * 0.6) : defaultSize;

            let a = dirAngle !== null ? dirAngle + MathUtils.randomRange(-0.4, 0.4) : Math.random() * Math.PI * 2;
            let speed = type==='blood' ? MathUtils.randomRange(50, 200) : (type==='flame' ? MathUtils.randomRange(250, 750) : MathUtils.randomRange(100, 350));
            this.vx = Math.cos(a) * speed;
            this.vy = type==='flame' ? MathUtils.randomRange(-20, 20) : MathUtils.randomRange(100, 300);
            this.vz = Math.sin(a) * speed;
        }

        this.baseMat = mat;
        this.maxLife = this.life;
        this.mesh.material = mat;
        this.mesh.position.set(x, y, z);
        let initSize = type === 'ash' ? this.baseSize * 0.35 : ((type === 'nova' || type === 'ambient') ? 0.01 : this.baseSize);
        this.mesh.scale.set(initSize, initSize, 1);
        this.mesh.visible = true;
    }

    update(dt) {
        if (!this.active) return;

        let camX = Game.camera.position.x;
        let camY = Game.camera.position.y;
        let camZ = Game.camera.position.z;
        if (Math.abs(this.mesh.position.x - camX) > 1000 || Math.abs(this.mesh.position.z - camZ) > 1400 || (camY - this.mesh.position.y) < 75) {
            this.deactivate();
            return;
        }

        if (this.type === 'nova') {
            let pct = Math.max(0, Math.min(1, (this.life - dt * 0.5) / this.maxLife));
            if (this.baseSize < 75) {
                let sSmall = Math.max(0.01, this.baseSize * 0.35 * Math.sin(pct * Math.PI));
                this.mesh.scale.set(sSmall, sSmall, 1);
            } else {
                let expand = Math.sin(pct * Math.PI);
                let currentSize = Math.max(0.01, this.baseSize * expand);
                this.mesh.scale.set(currentSize, currentSize, 1);
            }
        } else if (this.type === 'ambient') {
            this.vx += Math.sin(this.life * 2.0 + this.seed) * 20.0 * dt;
            this.vz += Math.cos(this.life * 1.5 + this.seed) * 20.0 * dt;

            if (Game.player && this.mesh.position.y < 75) {
                let pdx = this.mesh.position.x - Game.player.x;
                let pdz = this.mesh.position.z - Game.player.y;
                let pDistSq = pdx * pdx + pdz * pdz;
                if (pDistSq < 120 * 120 && pDistSq > 1) {
                    let invD = 1.0 / Math.sqrt(pDistSq);
                    let push = (1.0 - (pDistSq / 14400)) * 420.0 * dt;
                    this.vx += pdx * invD * push;
                    this.vz += pdz * invD * push;
                    this.vy += 85.0 * dt;
                }
            }
            this.mesh.position.x += this.vx * dt;
            this.mesh.position.y += this.vy * dt;
            this.mesh.position.z += this.vz * dt;
            let pct = Math.max(0, Math.min(1, (this.life - dt * 0.5) / this.maxLife));
            let fade = Math.sin(pct * Math.PI);
            let currentSize = this.baseSize * fade;
            this.mesh.scale.set(Math.max(0.01, currentSize), Math.max(0.01, currentSize), 1);
        } else if (this.type === 'dust') {
            this.mesh.position.x += this.vx * dt;
            this.mesh.position.y += this.vy * dt;
            this.mesh.position.z += this.vz * dt;
            let pct = this.life / this.maxLife;
            let currentSize = this.baseSize * pct;
            this.mesh.scale.set(currentSize, currentSize, 1);
        } else if (this.type === 'ash') {
            const sway = this.life * 3.2 + this.seed;
            this.vx += Math.sin(sway) * 28.0 * dt;
            this.vz += Math.cos(sway * 0.85) * 28.0 * dt;
            const drag = Math.max(0, 1.0 - 0.85 * dt);
            this.vx *= drag;
            this.vz *= drag;
            this.vy = Math.max(-10, this.vy - 14.0 * dt);
            this.mesh.position.x += this.vx * dt;
            this.mesh.position.y += this.vy * dt;
            this.mesh.position.z += this.vz * dt;
            if (this.mesh.position.y < 1.5) {
                this.mesh.position.y = 1.5;
                this.vy = 0;
                const gDrag = Math.exp(-dt * 30.0);
                this.vx *= gDrag;
                this.vz *= gDrag;
            }
            const pct = Math.max(0, Math.min(1, this.life / this.maxLife));
            const elapsed = 1.0 - pct;
            const envelope = elapsed < 0.18
                ? (0.35 + 0.65 * (elapsed / 0.18))
                : Math.max(0.01, pct / 0.82);
            const currentSize = Math.max(0.01, this.baseSize * envelope);
            this.mesh.scale.set(currentSize, currentSize * 0.72, 1);
        } else {
            if (this.type === 'blood' || this.type === 'spark') this.vy -= 600 * dt;
            if (this.type === 'flame') {
                this.vx -= this.vx * 2.5 * dt;
                this.vz -= this.vz * 2.5 * dt;
                this.baseSize += dt * 120;
            }
            this.mesh.position.x += this.vx * dt; this.mesh.position.y += this.vy * dt; this.mesh.position.z += this.vz * dt;
            if (this.mesh.position.y < 2) { this.mesh.position.y = 2; this.vx *= 0.5; this.vz *= 0.5; this.vy *= -0.3; }
            let currentSize = this.baseSize * (this.type === 'flame' ? (this.life / this.maxLife) * 1.5 : (this.life / this.maxLife));
            this.mesh.scale.set(Math.max(0.01, currentSize), Math.max(0.01, currentSize), 1);
        }

        this.life -= dt;
        if (this.life <= 0) { this.deactivate(); }
    }
}
class Debris {
    constructor(index) {
        this.index = index;
        this.active = false;
        this.initialScale = 1;
        this.sx = 1; this.sy = 1; this.sz = 1;
        this.isFlatPiece = false;
        this._prevShapeType = -1;
    }

    /** Return true for purely visual overlays, glowing beams, or shields that should not spawn solid debris. */
    static isExcludedMesh(child, primaryMat, parts) {
        if (!child || !child.isMesh || !child.geometry || !child.visible) return true;
        if (parts && child === parts.fireRingCore) return false;
        if (parts && (child === parts.fireRingDisc || child === parts.dangerRing)) return true;
        let m = Array.isArray(child.material) ? child.material[0] : child.material;
        if (!m) return true;
        if (parts && (m === parts.shieldLaserMat || m === parts.shieldBeamMat)) return true;
        if (
            m === SharedMat.enemyEye ||
            m === SharedMat.ringWalkerEdge ||
            m === SharedMat.prophetShield ||
            m === SharedMat.golemShield ||
            m === SharedMat.goblinWings ||
            m === SharedMat.pyroSoftRingMat ||
            m === SharedMat.telegraph ||
            m === SharedMat.blobShadow ||
            m === SharedMat.scorchMark ||
            m === SharedMat.megaAuraDisc ||
            m === SharedMat.megaAuraRing ||
            m === SharedMat.astralAuraDisc ||
            m === SharedMat.astralAuraRing ||
            m === SharedMat.heraldAuraDisc ||
            m === SharedMat.heraldAuraRing ||
            m === SharedMat.prophetBeam ||
            m === SharedMat.prophetGlow ||
            m === SharedMat.dashLine ||
            m === SharedMat.arcanePrisonBars
        ) {
            return true;
        }
        if (m.blending === THREE.AdditiveBlending) return true;
        if (m !== primaryMat && m.transparent && m.opacity < 0.72) return true;
        return false;
    }

    /** Extract and cache a compact 64x64 RGBA pixel buffer + dominant skin palette from a Texture. */
    static _getTextureSampleData(tex) {
        if (!tex || !tex.image) return null;
        const img = tex.image;
        const w = img.naturalWidth || img.width || 0;
        const h = img.naturalHeight || img.height || 0;
        if (w <= 0 || h <= 0) return null;
        if (img.complete === false) return null;

        if (tex._debrisSampleCache && tex._debrisSampleCache.img === img) {
            return tex._debrisSampleCache;
        }

        try {
            const S = 64;
            if (!Debris._sampleCanvas) {
                Debris._sampleCanvas = document.createElement('canvas');
                Debris._sampleCanvas.width = S;
                Debris._sampleCanvas.height = S;
                Debris._sampleCtx = Debris._sampleCanvas.getContext('2d', { willReadFrequently: true });
            }
            const ctx = Debris._sampleCtx;
            if (!ctx) return null;
            ctx.clearRect(0, 0, S, S);
            ctx.drawImage(img, 0, 0, S, S);
            const data = ctx.getImageData(0, 0, S, S).data;

            // Build an overall fallback palette from opaque, non-background pixels
            const dominantPalette = Debris._buildPaletteFromPixels(data, S, S, null);
            const cache = {
                img,
                w: S,
                h: S,
                data,
                flipY: tex.flipY !== false,
                dominantPalette,
                partPalettes: Object.create(null)
            };
            tex._debrisSampleCache = cache;
            return cache;
        } catch (e) {
            return null;
        }
    }

    /** Pre-campiona in cache le palette dei nemici/skin al boot per evitare ctx.getImageData() sincrono alla prima uccisione. */
    static prewarmTextures() {
        try {
            if (typeof Preloader !== 'undefined' && Preloader.textures) {
                for (const k in Preloader.textures) {
                    if (k.startsWith('mon_') || k.startsWith('skin_') || k === 'crate' || k === 'urn') {
                        Debris._getTextureSampleData(Preloader.textures[k]);
                    }
                }
            }
            if (typeof ModelTextureFactory !== 'undefined') {
                ['_enemyCache', '_skinCache'].forEach(ck => {
                    const cacheObj = ModelTextureFactory[ck];
                    if (cacheObj) {
                        for (const k in cacheObj) Debris._getTextureSampleData(cacheObj[k]);
                    }
                });
            }
        } catch (e) {}
    }

    /** Build a small palette of representative sRGB hex colors from sampled (r,g,b) triples. */
    static _buildPaletteFromPixels(data, w, h, uvCoords, flipY = true) {
        const samples = [];
        const fallbackDark = [];

        const pushPixel = (px, py) => {
            const idx = (py * w + px) * 4;
            const a = data[idx + 3];
            if (a < 40) return;
            const r = data[idx];
            const g = data[idx + 1];
            const b = data[idx + 2];
            const sum = r + g + b;
            if (sum >= 28) samples.push([r, g, b]);
            else fallbackDark.push([r, g, b]);
        };

        if (uvCoords && uvCoords.count > 0) {
            const count = uvCoords.count;
            const step = Math.max(1, Math.floor(count / 48));
            for (let i = 0; i < count; i += step) {
                let u = uvCoords.getX(i);
                let v = uvCoords.getY(i);
                if (!Number.isFinite(u) || !Number.isFinite(v)) continue;
                if (u < 0 || u > 1) { u = u - Math.floor(u); if (u < 0) u += 1; }
                if (v < 0 || v > 1) { v = v - Math.floor(v); if (v < 0) v += 1; }
                const px = Math.min(w - 1, Math.max(0, Math.floor(u * (w - 1))));
                const py = Math.min(h - 1, Math.max(0, Math.floor((flipY ? (1 - v) : v) * (h - 1))));
                pushPixel(px, py);
            }
        } else {
            const stride = 4;
            for (let py = 2; py < h - 2; py += stride) {
                for (let px = 2; px < w - 2; px += stride) {
                    pushPixel(px, py);
                }
            }
        }

        const pool = samples.length > 0 ? samples : fallbackDark;
        if (pool.length === 0) return null;

        let sr = 0, sg = 0, sb = 0;
        for (let i = 0; i < pool.length; i++) {
            sr += pool[i][0];
            sg += pool[i][1];
            sb += pool[i][2];
        }
        const avgHex = (Math.round(sr / pool.length) << 16) | (Math.round(sg / pool.length) << 8) | Math.round(sb / pool.length);

        const palette = [avgHex];
        const pickCount = Math.min(5, pool.length);
        for (let k = 0; k < pickCount; k++) {
            const p = pool[Math.floor((k * pool.length) / pickCount)];
            const hex = (p[0] << 16) | (p[1] << 8) | p[2];
            palette.push(hex);
        }
        return palette;
    }

    /** Sample a skin color hex from a texture at the mesh geometry's UVs (cached per part). */
    static sampleTextureColor(tex, geometry, tintColor = null, pickIndex = 0) {
        const cache = Debris._getTextureSampleData(tex);
        if (!cache) return null;

        let palette = null;
        const uvAttr = (geometry && geometry.attributes && geometry.attributes.uv) ? geometry.attributes.uv : null;
        if (uvAttr && uvAttr.count > 0) {
            const partKey = geometry.uuid || 'geo';
            palette = cache.partPalettes[partKey];
            if (palette === undefined) {
                palette = Debris._buildPaletteFromPixels(cache.data, cache.w, cache.h, uvAttr, cache.flipY);
                cache.partPalettes[partKey] = palette;
            }
        }
        if (!palette || palette.length === 0) palette = cache.dominantPalette;
        if (!palette || palette.length === 0) return null;

        let hex = palette[Math.abs(pickIndex) % palette.length];

        if (tintColor && typeof tintColor.getHex === 'function' && tintColor.getHex() !== 0xffffff) {
            const r = Math.min(255, Math.round(((hex >> 16) & 255) * tintColor.r));
            const g = Math.min(255, Math.round(((hex >> 8) & 255) * tintColor.g));
            const b = Math.min(255, Math.round((hex & 255) * tintColor.b));
            hex = (r << 16) | (g << 8) | b;
        }
        return hex;
    }

    /** Resolve the visible color of a traversed mesh so debris matches the enemy's actual skin. */
    static resolvePieceColorInfo(childOrMat, primaryMat, primaryHex, pickIndex = 0) {
        const isMesh = !!(childOrMat && childOrMat.isMesh);
        const rawMat = isMesh ? childOrMat.material : childOrMat;
        const geo = isMesh ? childOrMat.geometry : null;
        const m = Array.isArray(rawMat) ? rawMat[0] : rawMat;
        if (!m) return { hex: primaryHex, isSrgb: false };

        // Sample directly from the mesh's skin texture when available (custom PNG atlas or procedural atlas)
        if (m.map && (m.map._isCustomAtlas || m === primaryMat || m.map._isExternalImg)) {
            const tint = (m.color && m.color.getHex() !== 0x000000) ? m.color : null;
            const sampled = Debris.sampleTextureColor(m.map, geo, tint, pickIndex);
            if (sampled !== null) {
                return { hex: sampled, isSrgb: true };
            }
        }

        if (m === primaryMat) return { hex: primaryHex, isSrgb: false };

        let colHex = m.color ? m.color.getHex() : primaryHex;
        let emHex = m.emissive ? m.emissive.getHex() : 0x000000;
        if (emHex === 0x000000) return { hex: colHex, isSrgb: false };
        if (colHex === 0x000000) return { hex: emHex, isSrgb: false };
        let emInt = (m.emissiveIntensity !== undefined) ? m.emissiveIntensity : 1.0;
        let cLum = ((colHex >> 16) & 255) + ((colHex >> 8) & 255) + (colHex & 255);
        let eLum = (((emHex >> 16) & 255) + ((emHex >> 8) & 255) + (emHex & 255)) * emInt;
        return { hex: eLum > cLum * 1.15 ? emHex : colHex, isSrgb: false };
    }

    /** Resolve the visible hex color of a traversed mesh material so debris matches each model part. */
    static resolvePieceColor(mat, primaryMat, primaryHex, pickIndex = 0) {
        return Debris.resolvePieceColorInfo(mat, primaryMat, primaryHex, pickIndex).hex;
    }

    /** Map a mesh geometry to a coherent instanced debris shape token. */
    static resolvePieceType(geometry, enemyType, isRingPiece = false) {
        if (isRingPiece) return 'goblin';
        if (enemyType === 'roller') {
            if (geometry === SharedGeo.cone) return 'roller_spike';
            if (geometry === SharedGeo.torus) return 'roller_rim';
            return 'roller_shell';
        }
        if (
            geometry === SharedGeo.cone ||
            geometry === SharedGeo.tetrahedron ||
            geometry === SharedGeo.triLeg ||
            geometry === SharedGeo.heart ||
            geometry === SharedGeo.novaCrown
        ) {
            return 'shard_cone';
        }
        if (geometry === SharedGeo.box || geometry === SharedGeo.cylinder) {
            return 'shard_box';
        }
        return 'shard_round';
    }

    spawn(worldPos, worldQuat, scaleVec, enemyType, colorHex, enemyRadius, isElite = false, forceSpawn = false, dirX = 0, dirZ = 0, isSrgbColor = false) {
        if (!forceSpawn && Game.debrisThisFrame > AppSettings.maxDebrisPerFrame) return;
        if (!forceSpawn) Game.debrisThisFrame = (Game.debrisThisFrame || 0) + 1;

        this.active = true;
        this.isSleeping = false;
        this.isSinking = false;
        this.life = AppSettings.isLow ? MathUtils.randomRange(1.8, 2.6) : MathUtils.randomRange(3.2, 4.5);
        this.sx = 1; this.sy = 1; this.sz = 1;
        this.isFlatPiece = false;

        if (enemyType === 'shard_cone') {
            this.shapeType = 0;
        } else if (enemyType === 'shard_box') {
            this.shapeType = 1;
        } else if (enemyType === 'shard_round') {
            this.shapeType = 2;
        } else if (enemyType === 'crate_plank') {
            this.shapeType = 1;
            this.sx = MathUtils.randomRange(1.85, 2.65);
            this.sy = MathUtils.randomRange(0.18, 0.28);
            this.sz = MathUtils.randomRange(0.42, 0.68);
            this.isFlatPiece = true;
        } else if (enemyType === 'urn_shard') {

            this.shapeType = Math.random() < 0.65 ? 0 : 1;
            this.sx = MathUtils.randomRange(1.10, 1.55);
            this.sy = MathUtils.randomRange(0.20, 0.32);
            this.sz = MathUtils.randomRange(0.85, 1.25);
            this.isFlatPiece = true;
        } else if (enemyType === 'roller_spike') {
            this.shapeType = 0;
            this.sx = 0.58; this.sy = 1.35; this.sz = 0.58;
        } else if (enemyType === 'roller_rim') {
            this.shapeType = 2;
            this.sx = 1.05; this.sy = 0.50; this.sz = 1.05;
        } else if (enemyType === 'roller_shell') {
            this.shapeType = 2;
            this.sx = 0.95; this.sy = 0.85; this.sz = 0.95;
        } else if (enemyType === 'roller') {
            this.shapeType = Math.random() < 0.65 ? 0 : 2;
            if (this.shapeType === 0) { this.sx = 0.58; this.sy = 1.35; this.sz = 0.58; }
            else { this.sx = 0.95; this.sy = 0.85; this.sz = 0.95; }
        } else if (enemyType === 'golem' || enemyType === 'orc') {
            this.shapeType = 1;
        } else if (enemyType === 'slime' || enemyType === 'slime_mini') {
            this.shapeType = 2;
        } else if (enemyType === 'goblin' || enemyType === 'pyromancer' || enemyType === 'crystal') {
            this.shapeType = 0;
       } else if (enemyType === 'skeleton_archer') {
            this.shapeType = Math.random() < 0.65 ? 0 : 2;
        } else if (enemyType === 'fire_demon') {
            this.shapeType = Math.random() > 0.5 ? 0 : 1;
        } else if (enemyType === 'ring_walker') {
            this.shapeType = Math.random() < 0.55 ? 0 : 2;
        } else if (enemyType === 'boss') {
            let r = Math.random();
            this.shapeType = r < 0.33 ? 0 : (r < 0.66 ? 1 : 2);
        } else {
            this.shapeType = Math.random() > 0.5 ? 0 : 2;
        }

        if (!Game._dummyColor) Game._dummyColor = new THREE.Color();
        if (!Game._eliteMixColor) Game._eliteMixColor = new THREE.Color(0x440000);

        Game._dummyColor.setHex(colorHex);
        if (isSrgbColor) Game._dummyColor.convertSRGBToLinear();
        if (isElite && enemyType !== 'boss') Game._dummyColor.lerp(Game._eliteMixColor, 0.25);

        Game.debrisMeshes[this.shapeType].setColorAt(this.index, Game._dummyColor);
        Game.debrisMeshes[this.shapeType].instanceColor.needsUpdate = true;

        if (this._prevShapeType !== -1 && this._prevShapeType !== this.shapeType) {
            let hideDummy = Game._dummyDebris;
            hideDummy.position.set(0, -1000, 0);
            hideDummy.scale.set(0, 0, 0);
            hideDummy.updateMatrix();
            Game.debrisMeshes[this._prevShapeType].setMatrixAt(this.index, hideDummy.matrix);
            Game.debrisMeshes[this._prevShapeType].instanceMatrix.needsUpdate = true;
        }
        this._prevShapeType = this.shapeType;

        this.x = worldPos.x;
        this.y = worldPos.y;
        this.z = worldPos.z;
        this.rotX = this.isFlatPiece ? MathUtils.randomRange(-0.5, 0.5) : Math.random() * Math.PI;
        this.rotY = Math.random() * Math.PI * 2;
        this.rotZ = this.isFlatPiece ? MathUtils.randomRange(-0.5, 0.5) : Math.random() * Math.PI;

        let rawScale = Math.max(Math.abs(scaleVec.x), Math.abs(scaleVec.y), Math.abs(scaleVec.z));
        if (this.isFlatPiece) {
            this.baseScale = Math.max(3.2, Math.min(rawScale * 0.72, 7.6) * MathUtils.randomRange(0.82, 1.18));
        } else {
            let capScale = (isElite || enemyType === 'boss') ? 14.0 : Math.min(enemyRadius * 0.85, 11.5);
            this.baseScale = Math.max(3.5, Math.min(rawScale * 0.68, capScale) * MathUtils.randomRange(0.85, 1.15));
        }
        this.initialScale = this.baseScale;

        let a = Math.random() * Math.PI * 2;
        let speed = this.isFlatPiece ? MathUtils.randomRange(95, 210) : MathUtils.randomRange(65, 145);
        this.vx = Math.cos(a) * speed * (this.isFlatPiece ? 0.55 : 1.0) + dirX * speed * 0.85;
        this.vz = Math.sin(a) * speed * (this.isFlatPiece ? 0.55 : 1.0) + dirZ * speed * 0.85;
        this.vy = this.isFlatPiece ? MathUtils.randomRange(175, 320) : MathUtils.randomRange(160, 290);
        let spin = this.isFlatPiece ? 18 : 14;
        this.rx = MathUtils.randomRange(-spin, spin);
        this.ry = MathUtils.randomRange(-spin, spin);
        this.rz = MathUtils.randomRange(-spin, spin);

        this.update(0);
        if (Game.debrisMeshes && Game.debrisMeshes[this.shapeType]) {
            Game.debrisMeshes[this.shapeType].instanceMatrix.needsUpdate = true;
        }
    }

    update(dt) {
        if (!this.active) return false;

        this.life -= dt;

        if (this.life <= 0) {
            this.active = false;
            let dummy = Game._dummyDebris;
            dummy.position.set(0, -1000, 0);
            dummy.scale.set(0, 0, 0);
            dummy.updateMatrix();
            Game.debrisMeshes[this.shapeType].setMatrixAt(this.index, dummy.matrix);
            return true;
        }

        if (this.life < 0.7 && !this.isSinking) {
            this.isSleeping = false;
            this.isSinking = true;
        }

        if (this.isSleeping) {
            if (!Game.player || Game.player.dead || !Game._isPlayerMoving) return false;

            let dx = this.x - Game.player.x;
            let dz = this.z - Game.player.y;
            let distSq = dx * dx + dz * dz;

            let kickRadius = Game.player.isDashing ? 35 : 18;

            if (distSq < kickRadius * kickRadius) {
                this.isSleeping = false;
                let kickForce = Game.player.isDashing ? MathUtils.randomRange(280, 440) : MathUtils.randomRange(90, 210);

                let dist = Math.sqrt(distSq);
                if (dist === 0) { dx = 1; dist = 1; }

                this.vx = (dx / dist) * kickForce + MathUtils.randomRange(-25, 25);
                this.vz = (dz / dist) * kickForce + MathUtils.randomRange(-25, 25);
                this.vy = MathUtils.randomRange(70, 160);
                this.rx = MathUtils.randomRange(-14, 14);
                this.rz = MathUtils.randomRange(-14, 14);

                if (this.life < 1.0) this.life = 1.0;
                return true;
            }
            return false;
        }

        if (this.isSinking) {
            let sinkProgress = Math.max(0.001, this.life / 0.7);
            this.y -= dt * 12;
            this.baseScale = this.initialScale * sinkProgress;
        } else if (dt > 0) {
            this.vy -= 780 * dt;
            this.y += this.vy * dt;

            let margin = Math.max(5, this.baseScale * 0.5);
            let nextX = this.x + this.vx * dt;
            let testX = this.vx >= 0 ? nextX + margin : nextX - margin;
            if (Game.map && (Game.map.isSolid(testX, this.z, true) || Game.map.isSolid(nextX, this.z, true))) {
                this.vx *= -0.5;
            } else {
                this.x = nextX;
            }

            let nextZ = this.z + this.vz * dt;
            let testZ = this.vz >= 0 ? nextZ + margin : nextZ - margin;
            if (Game.map && (Game.map.isSolid(this.x, testZ, true) || Game.map.isSolid(this.x, nextZ, true))) {
                this.vz *= -0.5;
            } else {
                this.z = nextZ;
            }

            this.rotX += this.rx * dt;
            this.rotY += this.ry * dt;
            this.rotZ += this.rz * dt;

            let floorLimit = this.isFlatPiece ? Math.max(1.1, this.baseScale * this.sy * 0.55) : (this.baseScale * 0.28);
            if (this.y < floorLimit) {
                this.y = floorLimit;
                this.vy *= -0.36;
                this.vx *= 0.58;
                this.vz *= 0.58;
                this.rx *= 0.45;
                this.ry *= 0.6;
                this.rz *= 0.45;
                if (this.isFlatPiece) {
                    // Assi e cocci tendono ad adagiarsi piatti sul terreno a ogni rimbalzo
                    this.rotX *= 0.55;
                    this.rotZ *= 0.55;
                }

                if (Math.abs(this.vy) < 16 && Math.abs(this.vx) < 6 && Math.abs(this.vz) < 6) {
                    this.isSleeping = true;
                    this.vy = 0; this.vx = 0; this.vz = 0;
                    if (this.isFlatPiece) { this.rotX *= 0.25; this.rotZ *= 0.25; }
                }
            }
        }

        let dummy = Game._dummyDebris;
        dummy.position.set(this.x, this.y, this.z);
        dummy.rotation.set(this.rotX, this.rotY, this.rotZ);
        dummy.scale.set(this.baseScale * this.sx, this.baseScale * this.sy, this.baseScale * this.sz);

        dummy.updateMatrix();
        Game.debrisMeshes[this.shapeType].setMatrixAt(this.index, dummy.matrix);
        return true;
    }
}
class FloatingText {
    constructor() { this.active = false; }
    spawn(x, z, text, color, size, isCrit=false) {
        this.active = true;
        this.y = z;
        this.h = 40;
        this.text = text.replace('!', '');
        this.isCallout = /[A-Za-z]{2,}/.test(this.text);
        this.color = color;
        this.size = size * (this.isCallout ? 0.80 : 0.85);
        this.isCrit = isCrit;
        this.life = isCrit ? 1.2 : 0.8;
        this.maxLife = this.life;
        this.vy = isCrit ? 45 : 25;

        this.vx = MathUtils.randomRange(-25, 25);
        this.x = x + MathUtils.randomRange(-10, 10);

        this.targetId = null;
        this.scalePop = isCrit ? 1.3 : 1.1;
    }
    update(dt) {
        if(!this.active) return;
        this.h += this.vy * dt;
        this.x += this.vx * dt;
        this.vy -= 60 * dt;
        this.life -= dt;
        if(this.scalePop > 1.0) this.scalePop -= dt * 3.0; else this.scalePop = 1.0;
        if(this.life <= 0) { this.active = false; this.targetId = null; }
    }
}
