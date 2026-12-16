class Coin {
    constructor() {
        this.active = false; this.collecting = false; this.collectTimer = 0;
        this.x = 0; this.y = 0; this.z = 15;
        this.startX = 0; this.startY = 0; this.startZ = 15;
        this.group = new THREE.Group();
        let core = new THREE.Mesh(SharedGeo.coin, [SharedMat.coinRim, SharedMat.coin, SharedMat.coin]);
        core.rotation.x = Math.PI / 2;
        this.group.matrixAutoUpdate = false;
        core.matrixAutoUpdate = false; core.updateMatrix();
        this.group.add(core); this.group.visible = false; Game.scene.add(this.group);
        this.groundGlow = new THREE.Mesh(SharedGeo.coinGlow, SharedMat.coinGlow);
        this.groundGlow.rotation.x = -Math.PI / 2; this.groundGlow.visible = false; Game.scene.add(this.groundGlow);
        this.isHealingFromShield = false;
    }
    spawn(x, y, isVolcano = false) {
        this.active = true; this.collecting = false; this.collectTimer = 0;
        this.x = x; this.y = y; this.life = 15.0;
        this.isMagnetized = false;
        if (isVolcano) {
            this.z = 60;
            let a = Math.random() * Math.PI * 2;
            let spd = Math.random() * 80 + 40;
            this.vx = Math.cos(a) * spd;
            this.vz = Math.sin(a) * spd;
            this.vy = Math.random() * 200 + 200;
        } else {
            this.z = 15;
            this.vx = 0; this.vy = 0; this.vz = 0;
        }
        this.group.scale.set(1, 1, 1);
        this.group.position.set(x, this.z, y); this.group.updateMatrix(); this.group.visible = true;
        if (isTouchDevice) { this.groundGlow.position.set(x, 0.2, y); this.groundGlow.visible = true; }
    }
    startCollect() {
        this.collecting = true;
        this.collectTimer = 0;
        this.startX = this.x;
        this.startY = this.y;
        this.startZ = this.z;
        this.groundGlow.visible = false;
        this.group.visible = true;
    }
    destroy() {
        if (!this.active) return;
        this.active = false;
        this.collecting = false;
        this.group.visible = false;
        this.group.scale.set(1, 1, 1);
        this.groundGlow.visible = false;
        if (Game.particlesThisFrame < 40) {
            let sparkCount = isTouchDevice ? 1 : 3;
            for(let i=0; i<sparkCount; i++) {
                Game.getParticle().spawn(this.x, this.z || 15, this.y, SharedMat.spriteYellow, 'spark');
            }
        }
    }
}

class DashLine {
    constructor() {
        this.active = false;
        this.baseThickness = 4;
        this.dist = 1;

        // Gruppo contenitore: ruota esclusivamente sull'asse Y per non inclinare mai il raggio
        this.mesh = new THREE.Group();
        this.mesh.matrixAutoUpdate = false;
        this.mesh.visible = false;

        this.mat = SharedMat.dashLine.clone();
        this.outerMesh = new THREE.Mesh(SharedGeo.box, this.mat);
        this.outerMesh.position.y = 18;
        this.outerMesh.matrixAutoUpdate = false;

        this.coreMat = new THREE.MeshBasicMaterial({ color: 0xffffff, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false });
        this.coreMesh = new THREE.Mesh(SharedGeo.box, this.coreMat);
        this.coreMesh.position.y = 18;
        this.coreMesh.matrixAutoUpdate = false;

        if (!window.GLOBAL_TELEGRAPH_GEO) {
            window.GLOBAL_TELEGRAPH_GEO = new THREE.PlaneGeometry(1, 1);
            window.GLOBAL_TELEGRAPH_GEO.rotateX(-Math.PI / 2);
        }
        this.groundMat = new THREE.MeshBasicMaterial({ map: GLOW_TEX, color: 0x00ffff, transparent: true, opacity: 0.65, blending: THREE.AdditiveBlending, depthWrite: false });
        this.groundMesh = new THREE.Mesh(window.GLOBAL_TELEGRAPH_GEO, this.groundMat);
        this.groundMesh.position.y = 1.2;
        this.groundMesh.matrixAutoUpdate = false;

        this.mesh.add(this.outerMesh, this.coreMesh, this.groundMesh);
        Game.scene.add(this.mesh);
    }

    spawn(x, y, dist, angle, colorHex = 0x00ffff, thickness = 4, duration = 0.16) {
        this.active = true;
        this.life = duration;
        this.maxLife = duration;
        this.baseThickness = thickness;
        this.dist = dist;

        this.mat.color.setHex(colorHex);
        this.mat.opacity = 0.85;
        this.coreMat.opacity = 1.0;
        this.groundMat.color.setHex(colorHex);
        this.groundMat.opacity = 0.6;

        this.mesh.position.set(x, 0, y);
        this.mesh.rotation.set(0, -angle, 0);
        this.mesh.updateMatrix();
        this.mesh.visible = true;

        this.outerMesh.scale.set(dist, thickness, thickness);
        this.outerMesh.updateMatrix();

        let coreW = thickness * 0.45;
        this.coreMesh.scale.set(dist, coreW, coreW);
        this.coreMesh.updateMatrix();

        this.groundMesh.scale.set(dist, 1, thickness * 5.0);
        this.groundMesh.updateMatrix();
    }
    update(dt) {
        if (!this.active) return;
        if (dt === 0) return;
        this.life -= dt;
        if (this.life <= 0) {
            this.active = false;
            this.mesh.visible = false;
            return;
        }
        let ratio = this.life / this.maxLife;

        let vibe = 1.0 + Math.sin(this.life * 90) * 0.15;
        let pulse = (ratio > 0.7 ? 1.35 : Math.pow(ratio / 0.7, 0.65)) * vibe;
        let curT = Math.max(0.1, this.baseThickness * pulse);
        let coreT = Math.max(0.05, this.baseThickness * 0.45 * (ratio > 0.5 ? 1.25 : ratio * 2.2));

        this.mat.opacity = ratio * 0.9;
        this.coreMat.opacity = Math.min(1.0, ratio * 1.5);
        this.groundMat.opacity = ratio * 0.6;

        this.outerMesh.scale.set(this.dist, curT, curT);
        this.outerMesh.updateMatrix();

        this.coreMesh.scale.set(this.dist, coreT, coreT);
        this.coreMesh.updateMatrix();
    }
}

class Essence {
    constructor() {
        this.active = false; this.collecting = false; this.collectTimer = 0;
        this.collectAngle = 0; this.startDist = 0;
        this.phase = 0; this.age = 0;
        this.type = 'red'; this.group = new THREE.Group();
        this.coreMesh = new THREE.Mesh(SharedGeo.essenceGem, SharedMat.essenceCore_red);
        this.coreMesh.scale.setScalar(10.6);
        this.haloMesh = new THREE.Mesh(SharedGeo.essenceGem, SharedMat.essenceHalo_red);
        this.haloMesh.scale.setScalar(14.2);
        this.motesMesh = new THREE.Mesh(SharedGeo.essenceMotes, SharedMat.essenceMotes_red);
        this.motesMesh.scale.setScalar(10.6);
        this.group.matrixAutoUpdate = false;
        this.coreMesh.matrixAutoUpdate = false; this.coreMesh.updateMatrix();
        this.haloMesh.matrixAutoUpdate = false; this.haloMesh.updateMatrix();
        this.motesMesh.matrixAutoUpdate = false; this.motesMesh.updateMatrix();
        this.group.add(this.coreMesh); this.group.add(this.haloMesh); this.group.add(this.motesMesh);
        this.group.visible = false; Game.scene.add(this.group);
        this.groundGlow = new THREE.Mesh(SharedGeo.dropGlow, SharedMat.essenceGlow_red);
        this.groundGlow.rotation.x = -Math.PI / 2;
        this.groundGlow.matrixAutoUpdate = false;
        this.groundGlow.visible = false;
        Game.scene.add(this.groundGlow);
    }
    spawn(x, y, type) {
        this.active = true; this.collecting = false; this.collectTimer = 0;
        this.x = x; this.y = y; this.type = type;
        this.life = 26.0;
        this.age = 0;
        this.phase = Math.random() * Math.PI * 2;
        const cMat = SharedMat['essenceCore_' + type] || SharedMat.essenceCore_red;
        const hMat = SharedMat['essenceHalo_' + type] || SharedMat.essenceHalo_red;
        const mMat = SharedMat['essenceMotes_' + type] || SharedMat.essenceMotes_red;
        const gMat = SharedMat['essenceGlow_' + type] || SharedMat.essenceGlow_red;
        if (this.coreMesh.material !== cMat) this.coreMesh.material = cMat;
        if (this.haloMesh.material !== hMat) this.haloMesh.material = hMat;
        if (this.motesMesh.material !== mMat) this.motesMesh.material = mMat;
        if (this.groundGlow.material !== gMat) this.groundGlow.material = gMat;
        this.motesMesh.visible = !(typeof AppSettings !== 'undefined' && AppSettings.isLow);
        this.coreMesh.scale.setScalar(10.6);
        this.coreMesh.rotation.set(0, this.phase, 0);
        this.coreMesh.updateMatrix();
        this.haloMesh.scale.setScalar(14.2);
        this.haloMesh.rotation.set(0, 0, 0);
        this.haloMesh.updateMatrix();
        this.motesMesh.rotation.set(0.25, this.phase, 0.15);
        this.motesMesh.updateMatrix();
        this.group.scale.setScalar(0.25);
        this.group.rotation.set(0, 0, 0);
        this.group.position.set(x, 16.0, y); this.group.updateMatrix(); this.group.visible = true;
        gMat.opacity = isTouchDevice
            ? ((!AppSettings.isLow && !AppSettings.useMobileLimits) ? 0.40 : 0.56)
            : (AppSettings.isLow ? 0.36 : 0.30);
        this.groundGlow.position.set(x, 0.3, y);
        this.groundGlow.scale.set(1.20, 1.20, 1);
        this.groundGlow.updateMatrix();
        this.groundGlow.visible = true;
    }
    startCollect(player) {
        this.collecting = true;
        this.collectTimer = 0;
        this.startX = this.x;
        this.startY = this.y;
        this.groundGlow.visible = false;
        this.group.visible = true;
    }
    destroy() {
        if (!this.active) return;
        this.active = false;
        this.collecting = false;
        this.group.visible = false;
        this.group.scale.set(1, 1, 1);
        this.group.rotation.set(0, 0, 0);
        this.groundGlow.visible = false;
    }
}
class ExtraLife {
    constructor() {
        this.active = false; this.group = new THREE.Group();
        let core = new THREE.Mesh(SharedGeo.heart, SharedMat.heart); core.scale.setScalar(6);
        this.group.matrixAutoUpdate = false;
        core.matrixAutoUpdate = false; core.updateMatrix();
        this.group.add(core); this.group.visible = false; Game.scene.add(this.group);
        this.groundGlow = new THREE.Mesh(SharedGeo.dropGlow, SharedMat.heartGlow);
        this.groundGlow.rotation.x = -Math.PI / 2;
        this.groundGlow.visible = false;
        Game.scene.add(this.groundGlow);
    }
    spawn(x, y) {
        this.active = true; this.x = x; this.y = y; this.life = 15.0;
        this.group.position.set(x, 12, y); this.group.updateMatrix(); this.group.visible = true;
        if (isTouchDevice) {
            SharedMat.heartGlow.opacity = (!AppSettings.isLow && !AppSettings.useMobileLimits) ? 0.44 : 0.78;
            this.groundGlow.position.set(x, 0.2, y);
            this.groundGlow.visible = true;
        }
    }
    destroy() { this.active = false; this.group.visible = false; this.groundGlow.visible = false; }
}

class Hazard {
    constructor() {
        this.active = false; this.updateOffset = Math.floor(Math.random() * 6);
        this.hitCooldown = new Map();
        this.group = new THREE.Group();
        this.planeMat = new THREE.MeshBasicMaterial({color: 0x33ff00, transparent: true, opacity: 0.1, blending: THREE.AdditiveBlending, depthWrite: false});
        this.ringMat = createNovaRingMaterial(0xaaffaa);

        this.plane = new THREE.Mesh(SharedGeo.cylinder, this.planeMat); this.plane.position.y = 1;
        this.ring = new THREE.Mesh(SharedGeo.novaCrown, this.ringMat); this.ring.rotation.x = -Math.PI/2; this.ring.position.y = 1.2;

        const fwMats = createFireWallMaterials();
        this.fireWallMat = fwMats.wallMat;
        this.fireWallGlowMat = fwMats.glowMat;
        this.fireWallMesh = new THREE.Mesh(SharedGeo.fireWallArc, this.fireWallMat);
        this.fireWallGlow = new THREE.Mesh(SharedGeo.fireWallGround, this.fireWallGlowMat);
        this.fireWallMesh.matrixAutoUpdate = false;
        this.fireWallGlow.matrixAutoUpdate = false;
        this.fireWallMesh.visible = false;
        this.fireWallGlow.visible = false;
        this.fireWallMesh.renderOrder = 6;
        this.fireWallGlow.renderOrder = 5;

        this.prisonCageMat = SharedMat.arcanePrisonBars.clone();
        this.prisonCageMesh = new THREE.Mesh(SharedGeo.arcanePrisonCage, this.prisonCageMat);
        this.prisonCageMesh.matrixAutoUpdate = false;
        this.prisonCageMesh.visible = false;
        this.prisonCageMesh.renderOrder = 6;

        this.group.matrixAutoUpdate = false; this.plane.matrixAutoUpdate = false; this.ring.matrixAutoUpdate = false; this.plane.renderOrder = 5; this.ring.renderOrder = 5;
        this.group.add(this.plane, this.ring, this.fireWallMesh, this.fireWallGlow, this.prisonCageMesh);
        this.group.visible = false;
        Game.scene.add(this.group);
    }

    spawn(x, z, radius, duration, damage, colorHex, type='fire', dirAngle=0, sourceEnemy=null) {
        this.active = true; this.x = x; this.y = z; this.life = duration; this.maxLife = duration;
        this.damage = damage; this.type = type;
        this.dirAngle = dirAngle;
        this.sourceEnemy = sourceEnemy;
        this.playerTrapped = false;
        this._detonated = false;
        this.hitCooldown.clear();
        this.activationTimer = (type === 'enemy_fire') ? 1.0
            : (type === 'snake_fire' ? 0.35
                : (type === 'unstable_zone' ? 1.10 : 0.0));
        this.group.position.set(x, 0, z);
        this.prisonCageMesh.visible = false;

        if (type === 'enemy_firewall') {
            this.arcHalfAngle = 0.68;
            this.maxRadius = radius;
            this.radius = 20;
            this.expansionSpeed = Math.max(40, (radius - 20) / Math.max(0.1, duration));
            this.plane.visible = false;
            this.ring.visible = false;
            this.fireWallMesh.visible = true;
            this.fireWallGlow.visible = true;
            this.fireWallMat.opacity = 0.95;
            this.fireWallGlowMat.opacity = 0.55;
            this.group.rotation.set(0, -dirAngle, 0);
            this.fireWallMesh.scale.set(this.radius, 18, this.radius);
            this.fireWallGlow.scale.set(this.radius, 1, this.radius);
            this.fireWallMesh.updateMatrix();
            this.fireWallGlow.updateMatrix();
            this.group.updateMatrix();
            this.group.visible = true;
            return;
        }

        this.group.rotation.set(0, 0, 0);
        this.fireWallMesh.visible = false;
        this.fireWallGlow.visible = false;
        this.planeMat.color.setHex(colorHex);
        this.ringMat.color.setHex(colorHex);

        this.ring.rotation.set(-Math.PI / 2, 0, 0);
        if (type === 'arcane_prison') {
            this.radius = radius;
            this.plane.visible = true;
            this.ring.visible = true;
            this.prisonCageMesh.visible = true;
            this.prisonCageMat.color.setHex(colorHex);
            this.prisonCageMat.opacity = 0.90;
            this.planeMat.opacity = 0.16;
            this.plane.scale.set(this.radius, 0.1, this.radius);
            this.ring.scale.set(this.radius, this.radius, 14.0);
            this.prisonCageMesh.scale.set(this.radius, 1, this.radius);
            this.prisonCageMesh.updateMatrix();
            if (Game.player && !Game.player.dead) {
                let dx = Game.player.x - x, dy = Game.player.y - z;
                if (dx * dx + dy * dy <= (radius + Game.player.radius) * (radius + Game.player.radius)) {
                    this.playerTrapped = true;
                    Game.player.activePrison = this;
                }
            }
        } else if (type === 'nova_ring' || type === 'crystal_nova_ring' || type === 'seismic_nova_ring') {
            this.maxRadius = radius;
            this.radius = 12;
            this.expansionSpeed = (radius - 12) / Math.max(0.05, duration);
            this.ring.visible = true;
            this.plane.visible = false;
            this.ring.scale.set(this.radius, this.radius, 22);
        } else if (type === 'unstable_zone') {
            this.radius = radius;
            this.plane.visible = true;
            this.ring.visible = true;
            this.planeMat.opacity = 0.14;
            this.ringMat.opacity = 0.65;
            this.plane.scale.set(radius * 0.12, 0.1, radius * 0.12);
            this.ring.scale.set(radius, radius, 7.5);
        } else {
            this.radius = radius;
            this.plane.visible = true;
            this.ring.visible = true;
            this.plane.scale.set(this.radius, 0.1, this.radius);
            this.ring.scale.set(this.radius, this.radius, 7.5);
        }

        this.plane.updateMatrix(); this.ring.updateMatrix(); this.group.updateMatrix();
        this.group.visible = true;
    }

    breakPrisonByDash() {
        if (!this.active || this.type !== 'arcane_prison') return;
        this.active = false;
        this.prisonCageMesh.visible = false;
        this.group.visible = false;
        if (Game.player && Game.player.activePrison === this) {
            Game.player.activePrison = null;
        }

        AudioEngine.playShoot('chain_lightning');
        Game.addTrauma(0.45);
        Game.spawnLightFlash(this.x, this.y, 0x00f0ff, 6.5, 420, 0.25);
        let bNova = Game.getParticle();
        bNova.spawn(this.x, 18, this.y, SharedMat.spriteBlue, 'nova');
        bNova.baseSize = this.radius * 1.5;

        let spCount = AppSettings.isLow ? 6 : 14;
        for (let i = 0; i < spCount; i++) {
            let a = (Math.PI * 2 / spCount) * i;
            let p = Game.getParticle();
            p.spawn(this.x + Math.cos(a) * (this.radius * 0.85), 18, this.y + Math.sin(a) * (this.radius * 0.85), i % 2 === 0 ? SharedMat.spriteBlue : SharedMat.spriteWhite, 'spark', a);
            p.baseSize = 18;
        }

        if (this.sourceEnemy && this.sourceEnemy.active && !this.sourceEnemy.dead) {
            this.sourceEnemy.frozenTimer = Math.max(this.sourceEnemy.frozenTimer || 0, 1.5);
            this.sourceEnemy.telegraphTimer = 0;
            if (this.sourceEnemy.attackCooldown > 5) this.sourceEnemy.attackCooldown = 0.8;
            let dx = this.sourceEnemy.x - this.x;
            let dy = this.sourceEnemy.y - this.y;
            let dist = Math.sqrt(dx * dx + dy * dy) || 1;
            let ang = Math.atan2(dy, dx);

            Game.getDashLine().spawn(this.x + dx * 0.5, this.y + dy * 0.5, dist, ang, 0x00f0ff, 7.5, 0.24);
            Game.getFloatingText().spawn(this.sourceEnemy.x, this.sourceEnemy.y + 28, getText('combat.prisonBroken', null, "PRIGIONE INFRANTA! STORDITO 1.5s"), '#00f0ff', 28, true);
        } else if (Game.player) {
            Game.getFloatingText().spawn(Game.player.x, Game.player.y + 24, getText('combat.arcaneEvasion', null, "EVASIONE ARCANA!"), '#00f0ff', 26, true);
        }
    }

    update(dt) {
        if (!this.active || dt === 0) return;
        this.life -= dt;

        if (this.type === 'arcane_prison') {
            let elapsed = this.maxLife - this.life;
            let rise = Math.min(1.0, elapsed / 0.18);
            let fadeOut = this.life < 0.35 ? Math.max(0, this.life / 0.35) : 1.0;
            let cageH = 34.0 * rise * (0.85 + 0.15 * fadeOut);

            this.prisonCageMesh.rotation.y += dt * 0.65;
            this.prisonCageMesh.scale.set(this.radius, Math.max(0.1, cageH), this.radius);
            this.prisonCageMesh.updateMatrix();
            this.ring.rotation.z -= dt * 1.5;
            this.ring.updateMatrix();

            this.prisonCageMat.opacity = (0.78 + Math.sin(Game.playTime * 12) * 0.12) * fadeOut;
            this.planeMat.opacity = (0.14 + Math.sin(Game.playTime * 8) * 0.04) * fadeOut;
            this.ringMat.opacity = 0.85 * fadeOut;

            if (Game.player && !Game.player.dead) {
                let dx = Game.player.x - this.x;
                let dy = Game.player.y - this.y;
                let distSq = dx * dx + dy * dy;
                let maxInRad = Math.max(16, this.radius - Game.player.radius - 2);
                let isPlayerDashing = Game.player.isDashing || (Game.playTime - (Game.player.lastDashTime || -99) <= 0.28);

                if (distSq <= this.radius * this.radius) {
                    this.playerTrapped = true;
                    Game.player.activePrison = this;
                }

                if (this.playerTrapped) {
                    if (isPlayerDashing && distSq > (maxInRad * 0.82) * (maxInRad * 0.82)) {

                        this.breakPrisonByDash();
                        return;
                    } else if (!isPlayerDashing && distSq > maxInRad * maxInRad) {

                        let dist = Math.sqrt(distSq) || 1;
                        let nx = dx / dist, ny = dy / dist;
                        Game.player.x = this.x + nx * maxInRad;
                        Game.player.y = this.y + ny * maxInRad;
                        Game.player.mesh.position.x = Game.player.x;
                        Game.player.mesh.position.z = Game.player.y;
                        Game.player.mesh.updateMatrix();
                        if (Game.frameCount % 5 === 0) {
                            Game.getParticle().spawn(Game.player.x + nx * 10, 16, Game.player.y + ny * 10, SharedMat.spriteBlue, 'spark');
                        }
                    }
                }
            }

            if (this.life <= 0) {
                this.active = false;
                this.prisonCageMesh.visible = false;
                this.group.visible = false;
                if (Game.player && Game.player.activePrison === this) {
                    Game.player.activePrison = null;
                }
            }
            return;
        }

        if (this.type === 'enemy_firewall') {
            this.radius += this.expansionSpeed * dt;
            let lifeProg = 1.0 - Math.max(0, this.life / this.maxLife);
            let rise = Math.min(1.0, lifeProg / 0.14);
            let fadeOut = this.life < 0.28 ? Math.max(0, this.life / 0.28) : 1.0;
            let wallH = (16 + 24 * rise) * (0.85 + 0.15 * fadeOut);

            this.fireWallMesh.scale.set(this.radius, wallH, this.radius);
            this.fireWallMesh.updateMatrix();
            this.fireWallGlow.scale.set(this.radius, 1, this.radius);
            this.fireWallGlow.updateMatrix();
            this.fireWallMat.opacity = 0.95 * fadeOut;
            this.fireWallGlowMat.opacity = (0.50 + Math.sin(Game.playTime * 22) * 0.10) * fadeOut;

            if (Game.map) {
                let cL = Game.map.isSolid(this.x + Math.cos(this.dirAngle - 0.45) * this.radius, this.y + Math.sin(this.dirAngle - 0.45) * this.radius, true);
                let cM = Game.map.isSolid(this.x + Math.cos(this.dirAngle) * this.radius, this.y + Math.sin(this.dirAngle) * this.radius, true);
                let cR = Game.map.isSolid(this.x + Math.cos(this.dirAngle + 0.45) * this.radius, this.y + Math.sin(this.dirAngle + 0.45) * this.radius, true);
                if (cL && cM && cR && this.life > 0.15) {
                    this.life = 0.15;
                }
            }

            if ((Game.frameCount + this.updateOffset) % (AppSettings.useMobileLimits ? 4 : 2) === 0 && !AppSettings.isLow) {
                let pAng = this.dirAngle + MathUtils.randomRange(-this.arcHalfAngle * 0.85, this.arcHalfAngle * 0.85);
                let px = this.x + Math.cos(pAng) * this.radius;
                let pz = this.y + Math.sin(pAng) * this.radius;
                if (!Game.map || !Game.map.isSolid(px, pz, true)) {
                    let p = Game.getParticle();
                    p.spawn(px, MathUtils.randomRange(6, 26), pz, Math.random() > 0.35 ? SharedMat.spriteRed : SharedMat.spriteYellow, 'trail');
                    p.vy = MathUtils.randomRange(35, 85);
                    p.baseSize = MathUtils.randomRange(10, 18);
                }
            }

            let projBand = Math.max(20, this.radius * 0.11);
            const fwProjs = Game.activeProjectiles || Game.projectiles;
            for (let i = 0, len = fwProjs.length; i < len; i++) {
                let p = fwProjs[i];
                if (!p.active || p.owner !== 'player') continue;
                let dx = p.x - this.x;
                let dy = p.y - this.y;
                let distSq = dx * dx + dy * dy;
                let minR = Math.max(0, this.radius - projBand - p.radius);
                let maxR = this.radius + projBand + p.radius;
                if (distSq < minR * minR || distSq > maxR * maxR) continue;

                let dist = Math.sqrt(distSq) || 1;
                let ang = Math.atan2(dy, dx);
                let diff = MathUtils.wrapAngle(ang - this.dirAngle);

                if (Math.abs(diff) <= this.arcHalfAngle + (p.radius / Math.max(24, dist))) {
                    p.neutralize();
                }
            }

            let pCd = this.hitCooldown.get('player') || 0;
            let hasShield = Game.player && Game.player.activeShieldTimer > 0;
            if (Game.playTime >= pCd && Game.player && !Game.player.dead && (hasShield || !Game.player.isDashing)) {
                let dx = Game.player.x - this.x;
                let dy = Game.player.y - this.y;
                let distSq = dx * dx + dy * dy;
                let effRadius = hasShield ? (Game.player.radius + 15) : Game.player.radius;
                let hitBand = Math.max(15, this.radius * 0.08) + effRadius;
                let minR = Math.max(0, this.radius - hitBand);
                let maxR = this.radius + hitBand;

                if (distSq >= minR * minR && distSq <= maxR * maxR) {
                    let dist = Math.sqrt(distSq) || 1;
                    let ang = Math.atan2(dy, dx);
                    let diff = MathUtils.wrapAngle(ang - this.dirAngle);

                    if (Math.abs(diff) <= this.arcHalfAngle + (effRadius / Math.max(25, dist))) {
                        if (!Game.map.isSolid(this.x + dx * 0.55, this.y + dy * 0.55, true) &&
                            !Game.map.isSolid(this.x + dx * 0.85, this.y + dy * 0.85, true)) {

                            if (hasShield) {

                                Game.player.shieldAbsorbed++;
                                if (typeof TutorialSystem !== 'undefined') TutorialSystem.onEvent('shield_absorb');
                                if (Game.player.onShieldParry) {
                                    Game.player.onShieldParry();
                                }
                                Game.player.shieldFlashTimer = 0.15;
                                AudioEngine.playShieldAbsorb('projectile', Game.player.shieldAbsorbed);

                                let absNova = Game.getParticle();
                                absNova.spawn(Game.player.x, 18, Game.player.y, SharedMat.spriteBlue, 'nova');
                                absNova.baseSize = 75;
                                for (let s = 0; s < 6; s++) {
                                    Game.getParticle().spawn(Game.player.x, 18, Game.player.y, s % 2 === 0 ? SharedMat.spriteBlue : SharedMat.spriteWhite, 'spark');
                                }

                                if ((Game.player.shieldHealCount || 0) < 4) {
                                    Game.player.shieldHealCount = (Game.player.shieldHealCount || 0) + 1;
                                    let healPct = (Game.player.essence === 'green' ? 0.05 : 0.03) * Game.getHealScale();
                                    let heal = Game.player.stats.maxHp * healPct;
                                    Game.player.stats.hp = Math.min(Game.player.stats.maxHp, Game.player.stats.hp + heal);
                                    Game.getFloatingText().spawn(Game.player.x - 15, Game.player.y + 15, `+${Math.max(1, Math.floor(heal))}`, '#00ffaa', 22, true);
                                }

                                Game.addUltimateCharge(5.0);
                                Game.getFloatingText().spawn(Game.player.x + 15, Game.player.y + 15, `+5%`, '#00DDFF', 22, true);

                                if (Game.player.essence === 'red') {
                                    let retAngle = (this.sourceEnemy && !this.sourceEnemy.dead)
                                        ? Math.atan2(this.sourceEnemy.y - Game.player.y, this.sourceEnemy.x - Game.player.x)
                                        : (ang + Math.PI);
                                    let p = Game.getProjectile();
                                    p.spawn(Game.player.x, Game.player.y, retAngle, 800, Game.player.stats.maxDmg * 1.5 * Game.player.modifiers.dmgMult, 'player', 'explosive_arrow');
                                    p.radius = 8; p.mesh.scale.setScalar(8); p.mesh.updateMatrix();
                                    p.canInfect = false;
                                    AudioEngine.playShoot('flame');
                                } else if (Game.player.essence === 'blue') {
                                    if (this.sourceEnemy && !this.sourceEnemy.dead && this.sourceEnemy.frozenTimer !== undefined) {
                                        this.sourceEnemy.frozenTimer = 1.5;
                                        Game.getParticle().spawn(this.sourceEnemy.x, 20, this.sourceEnemy.y, SharedMat.spriteBlue, 'nova');
                                        AudioEngine.playShoot('chain_lightning');
                                    }
                                } else if (Game.player.essence === 'green') {
                                    Game.player.greenSpeedTimer = 3.0;
                                    Game.player.greenSpeedStacks = Math.min(4, (Game.player.greenSpeedStacks || 0) + 1);
                                    Game.getFloatingText().spawn(Game.player.x, Game.player.y - 15, getText('combat.speedStacks', { pct: Game.player.greenSpeedStacks * 5 }, `VEL +${Game.player.greenSpeedStacks * 5}%`), '#33ff00', 20, true);
                                }

                                this.active = false;
                                this.fireWallMesh.visible = false;
                                this.fireWallGlow.visible = false;
                                this.group.visible = false;
                                return;
                            }

                            Game.player.takeDamage(this.damage, this.sourceEnemy || { type: 'hazard' });
                            for (let s = 0; s < 5; s++) {
                                Game.getParticle().spawn(Game.player.x, 18, Game.player.y, SharedMat.spriteRed, 'flame');
                            }
                            this.hitCooldown.set('player', Game.playTime + 0.85);
                        }
                    }
                }
            }

            if (this.life <= 0) {
                this.active = false;
                this.fireWallMesh.visible = false;
                this.fireWallGlow.visible = false;
                this.group.visible = false;
            }
            return;
        }

        if (this.type === 'unstable_zone') {
            if (this.activationTimer > 0) {
                this.activationTimer -= dt;
                const prog = Math.max(0, Math.min(1, 1.0 - (this.activationTimer / 1.10)));
                const innerScale = this.radius * (0.12 + 0.88 * prog);
                this.plane.scale.set(innerScale, 0.1, innerScale);
                this.ring.scale.set(this.radius, this.radius, 7.5 + prog * 7.5);
                this.planeMat.opacity = 0.14 + prog * 0.36;
                this.ringMat.opacity = 0.58 + prog * 0.42 + (prog > 0.70 ? Math.sin(Game.playTime * 38) * 0.2 : 0);
                this.plane.updateMatrix();
                this.ring.updateMatrix();
            } else if (!this._detonated) {
                this._detonated = true;
                this.plane.scale.set(this.radius, 0.1, this.radius);
                this.planeMat.opacity = 0.65;
                this.ringMat.opacity = 1.0;
                this.plane.updateMatrix();

                let bNova = Game.getParticle();
                if (bNova) { bNova.spawn(this.x, 12, this.y, SharedMat.spriteGreen, 'nova'); bNova.baseSize = this.radius * 1.45; }
                const spCount = AppSettings.isLow ? 5 : (AppSettings.useMobileLimits ? 8 : 12);
                for (let k = 0; k < spCount; k++) {
                    const a = (Math.PI * 2 * k) / spCount + Math.random() * 0.3;
                    const sp = Game.getParticle();
                    sp.spawn(this.x + Math.cos(a) * (this.radius * 0.45), 14, this.y + Math.sin(a) * (this.radius * 0.45), k % 2 === 0 ? SharedMat.spriteGreen : SharedMat.spritePink, 'spark', a);
                    sp.vx = Math.cos(a) * MathUtils.randomRange(110, 220);
                    sp.vy = MathUtils.randomRange(60, 140);
                    sp.vz = Math.sin(a) * MathUtils.randomRange(110, 220);
                    sp.baseSize = 15;
                }
                Game.spawnLightFlash(this.x, this.y, 0xa3e635, 5.2, 340, 0.24);
                Game.addTrauma(0.24);
                if (typeof AudioEngine !== 'undefined' && AudioEngine.playHit) AudioEngine.playHit('enemy');

                // Danno al giocatore (schivabile con Scatto o assorbibile con Scudo)
                if (Game.player && !Game.player.dead) {
                    const pr = this.radius + Game.player.radius;
                    if (MathUtils.distanceSq(this, Game.player) <= pr * pr) {
                        if (Game.player.activeShieldTimer > 0) {
                            Game.player.shieldAbsorbed++;
                            if (Game.player.onShieldParry) Game.player.onShieldParry();
                            Game.player.shieldFlashTimer = 0.15;
                            AudioEngine.playShieldAbsorb('pool', Game.player.shieldAbsorbed);
                            Game.getParticle().spawn(Game.player.x, 15, Game.player.y, SharedMat.spriteBlue, 'spark');
                        } else if (!Game.player.isDashing) {
                            Game.player.takeDamage(this.damage, { type: 'crystal_trap', hazardKind: 'acid_pools' });
                        }
                    }
                }

                // Danno pesante anche ai nemici attirati dentro la zona!
                const pAtk = Game.player ? ((Game.player.stats.minDmg + Game.player.stats.maxDmg) * 0.5) * Game.player.modifiers.dmgMult : 50;
                const nearby = Game.enemyGrid.findNearby(this, this.radius + 36);
                for (let i = 0, len = nearby.length; i < len; i++) {
                    const e = nearby[i];
                    if (!e || e.dead || !e.stats || e.type === 'crystal' || e.type === 'crate' || e.type === 'urn' || e.isPursuer || e.isEssencePod) continue;
                    const er = this.radius + e.radius;
                    const dx = e.x - this.x, dy = e.y - this.y;
                    if (dx * dx + dy * dy <= er * er) {
                        const rawDmg = Math.max(pAtk * 2.4, e.stats.maxHp * 0.24);
                        const blastDmg = (e.isBoss || e.isMegaElite) ? Math.min(rawDmg, pAtk * 2.8) : rawDmg;
                        e.takeDamage(blastDmg, 'hazard', false, false);
                        const ang = Math.atan2(dy, dx);
                        e.push(Math.cos(ang), Math.sin(ang), 55);
                        if (!AppSettings.isLow) {
                            const sp = Game.getParticle();
                            sp.spawn(e.x, 18, e.y, SharedMat.spriteGreen, 'spark');
                            sp.baseSize = 14;
                        }
                    }
                }
            } else {
                const fade = Math.max(0, this.life / 0.25);
                this.planeMat.opacity = 0.45 * fade;
                this.ringMat.opacity = 0.85 * fade;
                const popR = this.radius * (1.0 + (1.0 - fade) * 0.18);
                this.ring.scale.set(popR, popR, 14 * fade);
                this.ring.updateMatrix();
            }
            if (this.life <= 0) { this.active = false; this.group.visible = false; }
            return;
        }

        if (this.type === 'nova_ring' || this.type === 'crystal_nova_ring' || this.type === 'seismic_nova_ring') {
            this.radius += this.expansionSpeed * dt;
            let lifeRatio = Math.max(0, this.life / this.maxLife);
            let crownH = 8.0 + 22.0 * Math.sin(lifeRatio * Math.PI);
            this.ring.scale.set(this.radius, this.radius, crownH);
            this.ring.rotation.z += dt * 2.6;
            this.ring.updateMatrix();
            this.ringMat.opacity = Math.min(1.0, Math.pow(lifeRatio, 0.65) * 1.15);

            if (Game.frameCount % 2 === 0 && !AppSettings.useMobileLimits) {
                let angle = Math.random() * Math.PI * 2;
                let matFlame = this.type === 'crystal_nova_ring' ? SharedMat.spritePink : SharedMat.spriteGreen;
                let matSpark = this.type === 'crystal_nova_ring' ? SharedMat.spritePink : SharedMat.spriteRed;
                Game.getParticle().spawn(this.x + Math.cos(angle)*this.radius, 5, this.y + Math.sin(angle)*this.radius, matFlame, 'flame');
                Game.getParticle().spawn(this.x + Math.cos(angle)*this.radius, 5, this.y + Math.sin(angle)*this.radius, matSpark, 'spark');
            }

            if (Game.frameCount % 4 === 0) {
                 let angle = Math.random() * Math.PI * 2;
                 let px = this.x + Math.cos(angle) * this.radius;
                 let pz = this.y + Math.sin(angle) * this.radius;
                 Game.getParticle().spawn(px, 2, pz, SharedMat.spriteDust, 'dust');
            }

         // FIX EXPLOIT: Solo l'onda d'urto del GIOCATORE ('nova_ring' con danno > 0 o 'seismic_nova_ring') danneggia e infetta i nemici!
            if ((this.type === 'nova_ring' && this.damage > 0) || this.type === 'seismic_nova_ring') {
                let nearby = Game.enemyGrid.findNearby(this, this.radius + 30);
                for (let i=0, len=nearby.length; i<len; i++) {
                    let e = nearby[i];
                    let cd = this.hitCooldown.get(e.id) || 0;
                    if (Game.playTime < cd) continue;

                    let dx = this.x - e.x; let dy = this.y - e.y;
                    let distSq = dx*dx + dy*dy;
                    let outerRad = this.radius + e.radius + 15;
                    let innerRad = Math.max(0, this.radius - e.radius - 15);

                    if (distSq <= outerRad * outerRad && distSq >= innerRad * innerRad) {
                        if (e.isEssencePod) {
                            if (this.damage > 0) e.takeDamage(1, 'explosion', false, false);
                            this.hitCooldown.set(e.id, Game.playTime + 1.0);
                            continue;
                        }
                        if (this.type === 'nova_ring' && this.damage > 0 && Game.player && Game.player.modifiers.fireTrailDebuff && this.ringMat && this.ringMat.color && this.ringMat.color.getHex() === 0xff3300) {
                            e.fireDebuffTimer = 3.0;
                            let baseAtk = ((Game.player.stats.minDmg + Game.player.stats.maxDmg) * 0.5) * Game.player.modifiers.dmgMult;
                            e.obeliskBurnDps = baseAtk / 5.0;
                            e.obeliskBurnTimer = 4.0;
                        }
                        if (this.damage > 0) e.takeDamage(this.damage, Game.player, true, true);
                        e.slowedTimer = 2.0;
                        if (this.type === 'seismic_nova_ring') e.frozenTimer = Math.max(e.frozenTimer || 0, 0.8);
                        let angleToEnemy = Math.atan2(-dy, -dx);
                        e.push(Math.cos(angleToEnemy), Math.sin(angleToEnemy), 80);
                        if (this.damage > 0 && Math.random() < 0.3) {
                            let p = Game.getProjectile();
                            p.spawn(e.x, e.y, Math.random() * Math.PI * 2, 400, this.damage * 0.5, 'player', 'homing_arrow');
                            p.canInfect = false;
                        }
                        this.hitCooldown.set(e.id, Game.playTime + 1.0);
                    }
                }
            }

           if (this.type === 'crystal_nova_ring') {
                let pCd = this.hitCooldown.get('player') || 0;
                if (Game.playTime >= pCd) {
                    let dx = this.x - Game.player.x; let dy = this.y - Game.player.y;
                    let distSq = dx*dx + dy*dy;
                    let outerRad = this.radius + Game.player.radius + 15;
                    let innerRad = Math.max(0, this.radius - Game.player.radius - 15);
                    if (distSq <= outerRad * outerRad && distSq >= innerRad * innerRad) {
                        if (Game.player.activeShieldTimer > 0) {
                            Game.player.shieldAbsorbed++;
                            if (Game.player.onShieldParry) Game.player.onShieldParry();
                            Game.player.shieldFlashTimer = 0.15;
                            AudioEngine.playShieldAbsorb('pool', Game.player.shieldAbsorbed);
                            Game.getParticle().spawn(Game.player.x, 15, Game.player.y, SharedMat.spriteBlue, 'spark');
                        } else {
                            Game.player.takeDamage(this.damage, this.sourceEnemy || { type: 'crystal_trap', hazardKind: 'acid_pools' });
                        }
                        this.hitCooldown.set('player', Game.playTime + 1.0);
                    }
                }
            }
        }

        else {
            if (this.activationTimer > 0) {
                this.activationTimer -= dt; let pulse = (1.0 - this.activationTimer) * 0.5;

                this.planeMat.opacity = 0.15 + pulse;
                this.ringMat.opacity = 0.2 + pulse;
            } else {
                this.planeMat.opacity = 0.35 + Math.sin(this.life * 10) * 0.1;
                this.ringMat.opacity = 0.8 + Math.sin(this.life * 15) * 0.2;
            }

            if ((Game.frameCount + this.updateOffset) % 5 === 0 && !AppSettings.useMobileLimits && this.activationTimer <= 0) {
                let isGreenHazard = (this.type === 'poison' || (this.planeMat && this.planeMat.color && this.planeMat.color.getHex() === 0x33ff00));
                let mat = isGreenHazard ? SharedMat.spriteGreen : SharedMat.spriteRed;
                if (this.type === 'crystal_fire' || this.type === 'snake_fire') mat = SharedMat.spritePink;
                Game.getParticle().spawn(this.x + MathUtils.randomRange(-this.radius, this.radius), 2, this.y + MathUtils.randomRange(-this.radius, this.radius), mat, 'trail');
            }

           const canDamageEnemiesNow = (this.activationTimer <= 0) || (this.type === 'snake_fire' && this.activationTimer <= 0.30);
           if (canDamageEnemiesNow) {
                if ((Game.frameCount + this.updateOffset) % (this.type === 'snake_fire' ? 3 : 6) === 0) {
                    if (this.type === 'fire' || this.type === 'poison' || this.type === 'crystal_fire' || this.type === 'snake_fire') {
                        let nearby = Game.enemyGrid.findNearby(this, this.radius + 32);
                        for (let i=0, len=nearby.length; i<len; i++) {
                            let e = nearby[i];
                            if (!e || e.dead || e.type === 'crystal') continue;
                            if (this.type === 'snake_fire' && e.isPursuer) continue;
                            let cd = this.hitCooldown.get(e.id) || 0;
                            if (Game.playTime < cd) continue;
                            if (this.type === 'crystal_fire' && (e.type === 'slime' || e.type === 'slime_mini')) continue;

                            let dx = this.x - e.x; let dy = this.y - e.y;
                            let radSum = this.radius + e.radius;
                            if ((dx*dx + dy*dy) < (radSum * radSum)) {
                                let dealDmg = this.damage;
                                if (this.type === 'fire' && Game.player && Game.player.modifiers.fireTrailDebuff) {
                                    e.fireDebuffTimer = 3.0;
                                    let baseAtk = ((Game.player.stats.minDmg + Game.player.stats.maxDmg) * 0.5) * Game.player.modifiers.dmgMult;
                                    e.obeliskBurnDps = baseAtk / 5.0;
                                    e.obeliskBurnTimer = 4.0;
                                } else if (this.type === 'snake_fire' && Game.player) {
                                    let baseAtk = ((Game.player.stats.minDmg + Game.player.stats.maxDmg) * 0.5) * Game.player.modifiers.dmgMult * (Game.player.obeliskDmgTimer > 0 ? Game.player.obeliskDmgVal : 1.0);
                                    dealDmg = Math.max(this.damage * 0.55, baseAtk * 0.72);
                                    e.slowedTimer = Math.max(e.slowedTimer || 0, 0.45);
                                    if (!AppSettings.isLow) {
                                        let sp = Game.getParticle();
                                        sp.spawn(e.x, 16, e.y, SharedMat.spritePink, 'spark');
                                        sp.baseSize = 11;
                                    }
                                }
                                // FIX EXPLOIT: Passiamo 'hazard' invece di Game.player per i danni Over-Time!
                                // Questo impedisce alle pozze velenose/infuocate di aumentare il contatore delle Combo in modo passivo.
                                e.takeDamage(dealDmg, 'hazard', false, false);
                                if(this.type === 'poison') e.slowedTimer = 2.0;
                                this.hitCooldown.set(e.id, Game.playTime + (this.type === 'snake_fire' ? 0.35 : 0.5));
                            }
                        }
                    }
                }
           }
           if (this.activationTimer <= 0) {
               if (this.type === 'enemy_fire' || this.type === 'crystal_fire' || this.type === 'snake_fire') {

                    if (MathUtils.distanceSq(this, Game.player) < (this.radius + Game.player.radius)**2) {
                        if (this.type === 'snake_fire' && Game.player.isDashing) {
                            // Lo Scatto permette di scavalcare la propria scia nei corridoi stretti
                        } else if (Game.player.activeShieldTimer > 0) {

                            Game.player.isHealingFromShield = true;
                        } else {

                            let pCd = this.hitCooldown.get('player') || 0;
                            if (Game.playTime >= pCd) {
                                let playerDmg = this.type === 'crystal_fire' ? Math.max(16, Game.player.stats.maxHp * 0.15) : this.damage;
                                Game.player.takeDamage(playerDmg, this.sourceEnemy || 'hazard');
                                this.hitCooldown.set('player', Game.playTime + 1.0);
                            }
                        }
                    }
                }
            }
        }

        if (this.life <= 0) { this.active = false; this.group.visible = false; }
    }
}

function _getTotemZoneTexture(isBiomeResonant) {
    const key = isBiomeResonant ? '_totemZoneTexBiome' : '_totemZoneTexStd';
    if (typeof window !== 'undefined' && window[key]) return window[key];
    if (typeof document === 'undefined' || !document.createElement || typeof THREE === 'undefined' || !THREE.CanvasTexture) return null;
    const canvas = document.createElement('canvas');
    if (!canvas || !canvas.getContext) return null;
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    if (!ctx || !ctx.createRadialGradient) return null;

    const cx = 128, cy = 128;
    // 1. Sfumatura radiale morbida interna (distingue subito l'area attiva del Totem dal cerchio vuoto dell'Obelisco)
    const grad = ctx.createRadialGradient(cx, cy, 8, cx, cy, 114);
    grad.addColorStop(0.0, 'rgba(255,255,255,0.03)');
    grad.addColorStop(0.60, 'rgba(255,255,255,0.09)');
    grad.addColorStop(0.92, 'rgba(255,255,255,0.22)');
    grad.addColorStop(1.0, 'rgba(255,255,255,0.0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, 114, 0, Math.PI * 2);
    ctx.fill();

    // 2. Perimetro segmentato runico (12 archi luminosi + tacche a rombo + filetto bianco/oro di zona amica)
    const segs = 12;
    const step = (Math.PI * 2) / segs;
    const arcSpan = step * 0.68;
    const rOuter = 110;
    const coreStyle = isBiomeResonant ? 'rgba(254, 240, 138, 0.96)' : 'rgba(255, 255, 255, 0.90)';

    ctx.lineCap = 'round';
    for (let i = 0; i < segs; i++) {
        const a0 = i * step;
        const a1 = a0 + arcSpan;
        // Alone esterno largo tinto dal colore del Totem
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
        ctx.lineWidth = 13;
        ctx.beginPath();
        ctx.arc(cx, cy, rOuter, a0, a1);
        ctx.stroke();

        // Fascia principale segmentata
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
        ctx.lineWidth = 6.5;
        ctx.beginPath();
        ctx.arc(cx, cy, rOuter, a0, a1);
        ctx.stroke();

        // Filetto interno bianco (o dorato se in risonanza Bioma)
        ctx.strokeStyle = coreStyle;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(cx, cy, rOuter, a0 + 0.03, a1 - 0.03);
        ctx.stroke();

        // Tacca runica a rombo nello spazio tra due archi
        const aMid = a1 + (step - arcSpan) * 0.5;
        const rx = cx + Math.cos(aMid) * (rOuter - 8);
        const ry = cy + Math.sin(aMid) * (rOuter - 8);
        ctx.save();
        ctx.translate(rx, ry);
        ctx.rotate(aMid);
        ctx.fillStyle = coreStyle;
        ctx.beginPath();
        ctx.moveTo(4.2, 0);
        ctx.lineTo(0, 2.8);
        ctx.lineTo(-4.2, 0);
        ctx.lineTo(0, -2.8);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.needsUpdate = true;
    if (typeof window !== 'undefined') window[key] = tex;
    return tex;
}

class Totem {
    constructor() {
        this.active = false;
        this.type = 'red';
        this.builtType = null;
        this.builtMob = null;
        this.x = 0;
        this.y = 0;
        this.state = 'inactive'; // 'rising' | 'active' | 'sinking'
        this.stateTimer = 0;
        this.riseDuration = 0.36;
        this.sinkDuration = 0.48;
        this.sinkStartY = 0;
        this.life = 0;
        this.maxLife = 12.0;
        this.spawnTime = 0;
        this.pulseTimer = 0;
        this.pulseInterval = 1.25;
        this.waveActive = false;
        this.waveRadius = 0;
        this.waveMaxRadius = 272;
        this.waveDuration = 0.42;
        this.waveElapsed = 0;
        this.waveHitEnemies = new Set();
        this._slowedProjs = new Set();
        this.waveHealGiven = 0;
        this._waveHitCount = 0;
        this._waveUltGranted = false;
        this._waveNum = 0;
        this.esotericVortexTimer = 0;
        this.esotericVortexTick = 0;
        this.ephemeral = false;
        this._midRiseSmokeDone = false;
        this._seed = Math.random() * 10;

        this.group = new THREE.Group();
        this.group.visible = false;
        Game.scene.add(this.group);

        this.rigHolder = null;
        const zoneTex = _getTotemZoneTexture(false);
        const usePlaneZone = !!(zoneTex && typeof THREE !== 'undefined' && THREE.PlaneGeometry);
        if (usePlaneZone && typeof SharedGeo !== 'undefined' && !SharedGeo.totemZonePlane) {
            SharedGeo.totemZonePlane = new THREE.PlaneGeometry(2, 2);
        }
        this._usesPlaneZone = usePlaneZone;
        this.baseRingMat = new THREE.MeshBasicMaterial({
            color: 0xff4422,
            map: zoneTex || null,
            transparent: true,
            opacity: 0.60,
            depthWrite: false,
            side: THREE.DoubleSide
        });
        this.baseRingMesh = new THREE.Mesh(
            usePlaneZone ? SharedGeo.totemZonePlane : SharedGeo.auraRing,
            this.baseRingMat
        );
        this.baseRingMesh.rotation.x = -Math.PI / 2;
        this.baseRingMesh.position.y = 1.15;
        this.baseRingMesh.renderOrder = 4;
        const initRingScale = this.waveMaxRadius * (usePlaneZone ? 1.16 : 1.0);
        this.baseRingMesh.scale.set(initRingScale, initRingScale, 1);
        this.group.add(this.baseRingMesh);

        this.waveRingMat = createNovaRingMaterial(0xff5522);
        this.waveRingMesh = new THREE.Mesh(SharedGeo.novaCrown, this.waveRingMat);
        this.waveRingMesh.rotation.x = -Math.PI / 2;
        this.waveRingMesh.position.y = 1.6;
        this.waveRingMesh.visible = false;
        this.waveRingMesh.renderOrder = 6;
        this.group.add(this.waveRingMesh);

        if (!window.GLOBAL_TOTEM_RAY_GEO) {
            const trGeo = new THREE.CylinderGeometry(16, 46, 260, 8, 1, true);
            trGeo.translate(0, 130, 0);
            trGeo._isGlobalCached = true;
            window.GLOBAL_TOTEM_RAY_GEO = trGeo;
        }
        this.megaRayMat = (typeof PcUltraGraphics !== 'undefined' && PcUltraGraphics.createGodRayMaterial)
            ? PcUltraGraphics.createGodRayMaterial(1.35)
            : new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.14, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
        this.megaRayMesh = new THREE.Mesh(window.GLOBAL_TOTEM_RAY_GEO, this.megaRayMat);
        this.megaRayMesh.position.y = 2;
        this.megaRayMesh.visible = false;
        this.megaRayMesh.renderOrder = 5;
        this.group.add(this.megaRayMesh);
        this._rayFlareTimer = 0;
    }

    _ensureModel(essenceType) {
        const useMob = !!(typeof AppSettings !== 'undefined' && AppSettings.useMobileLimits);
        if (this.rigHolder && this.builtType === essenceType && this.builtMob === useMob) return;
        if (this.rigHolder) {
            this.group.remove(this.rigHolder.group);
            if (this.rigHolder.bodyMat) this.rigHolder.bodyMat.dispose();
            if (this.rigHolder.coreMat) this.rigHolder.coreMat.dispose();
            if (this.rigHolder.chromaExtraMats) {
                for (let i = 0; i < this.rigHolder.chromaExtraMats.length; i++) {
                    if (this.rigHolder.chromaExtraMats[i]) this.rigHolder.chromaExtraMats[i].dispose();
                }
            }
            this.rigHolder = null;
        }
        if (typeof ModelFactory !== 'undefined' && ModelFactory.buildTotem) {
            this.rigHolder = ModelFactory.buildTotem(essenceType);
            this.group.add(this.rigHolder.group);
        }
        this.builtType = essenceType;
        this.builtMob = useMob;
    }

    _spawnGroundSmoke(isRising) {
        const pCount = AppSettings.isLow ? 6 : (AppSettings.useMobileLimits ? 10 : 16);
        for (let i = 0; i < pCount; i++) {
            const a = (Math.PI * 2 / pCount) * i + (Math.random() - 0.5) * 0.35;
            const r = 8 + Math.random() * 14;
            const px = this.x + Math.cos(a) * r;
            const pz = this.y + Math.sin(a) * r;
            const mat = (i % 3 === 0) ? SharedMat.spriteAshDark : ((i % 2 === 0) ? SharedMat.spriteAsh : SharedMat.spriteDust);
            const pt = Game.getParticle();
            pt.spawn(px, 3 + Math.random() * 7, pz, mat, 'ash', a);
            pt.vx = Math.cos(a) * (isRising ? 36 + Math.random() * 44 : 26 + Math.random() * 34);
            pt.vz = Math.sin(a) * (isRising ? 36 + Math.random() * 44 : 26 + Math.random() * 34);
            pt.vy = 22 + Math.random() * 34;
            pt.baseSize = 14 + Math.random() * 12;
            pt.life = 0.55 + Math.random() * 0.35;
            pt.maxLife = pt.life;
        }
        if (isRising) {
            const spCount = AppSettings.isLow ? 3 : (this.type === 'chroma' ? 9 : 6);
            const triMats = [SharedMat.spriteRed, SharedMat.spriteBlue, SharedMat.spriteGreen];
            for (let i = 0; i < spCount; i++) {
                const a = (Math.PI * 2 / spCount) * i;
                const spMat = this.type === 'chroma'
                    ? triMats[i % 3]
                    : (this.type === 'red' ? SharedMat.spriteRed : (this.type === 'blue' ? SharedMat.spriteBlue : SharedMat.spriteGreen));
                Game.getParticle().spawn(this.x + Math.cos(a) * 10, 12, this.y + Math.sin(a) * 10, spMat, 'spark', a);
            }
        }
    }

    spawn(x, y, essenceType = 'red', opts = null) {
        const elem = (essenceType === 'blue' || essenceType === 'green' || essenceType === 'chroma') ? essenceType : 'red';
        this.type = elem;
        this._ensureModel(elem);
        this.active = true;
        this.ephemeral = !!(opts && opts.ephemeral);
        this.x = x;
        this.y = y;
        this.state = 'rising';
        this.stateTimer = 0;
        this._midRiseSmokeDone = false;
        this.sinkStartY = 0;

        const pl = Game.player;
        const durMult = pl && pl.modifiers ? (pl.modifiers.essenceDurationMult || 1.0) : 1.0;
        const totemDurMult = pl && pl.modifiers ? (pl.modifiers.totemDurationMult || 1.0) : 1.0;
        let waveSpdMult = pl && pl.modifiers ? (pl.modifiers.totemWaveSpeedMult || 0) : 0;
        const radMult = pl && pl.modifiers ? (pl.modifiers.totemRadiusMult || 1.0) : 1.0;
        const prismBoost = !!(pl && pl.modifiers && pl.modifiers.prismaticSurgeBoost);

        const basePowerScale = (opts && typeof opts.powerScale === 'number') ? opts.powerScale : 1.0;
        const areaScale = (opts && typeof opts.areaScale === 'number') ? opts.areaScale : 1.0;
        const modelScale = (opts && typeof opts.modelScale === 'number') ? opts.modelScale : 1.14;
        this.modelScale = modelScale;
        this.hiddenDepth = -58;
        this.tier = (opts && opts.tier) ? opts.tier : (elem === 'chroma' ? 'chroma' : 'mega');

        const biomeElem = (pl && pl.getBiomeTotemElement)
            ? pl.getBiomeTotemElement()
            : (Game.currentThemeIndex === 1 ? 'red' : (Game.currentThemeIndex === 2 ? 'blue' : 'green'));
        this.isBiomeResonant = (opts && typeof opts.biomeResonant === 'boolean')
            ? opts.biomeResonant
            : (elem !== 'chroma' && elem === biomeElem);

        // Bonus Bioma (+20% tutte le caratteristiche; Eco del Bioma: +20% su Bioma/Croma, +10% su tutti gli altri)
        const effMult = this.isBiomeResonant
            ? (1.20 + (prismBoost ? 0.20 : 0))
            : (prismBoost ? (elem === 'chroma' ? 1.20 : 1.10) : 1.0);

        this.powerScale = basePowerScale * effMult;
        this.runicEchoTimer = 0;
        const baseDur = (opts && opts.duration) ? opts.duration : 12.0;
        this.maxLife = baseDur * (this.ephemeral ? 1.0 : durMult * totemDurMult) * effMult;
        this.life = this.maxLife;
        this.spawnTime = Game.playTime || 0;
        this.waveMaxRadius = Math.max(72, Math.round(272 * areaScale * radMult * effMult));
        const ringScale = this.waveMaxRadius * (this._usesPlaneZone ? 1.16 : 1.0);
        this.baseRingMesh.scale.set(ringScale, ringScale, 1);
        this.pulseInterval = 1.25 / Math.max(0.5, (1.0 + waveSpdMult) * effMult);
        const hasInstantTalent = !!(pl && pl.modifiers && pl.modifiers.totemInstantWave);
        this.pulseTimer = hasInstantTalent ? (this.pulseInterval * 0.55) : (this.pulseInterval * 0.72);
        this.sentinelTimer = this.pulseInterval * 0.50;
        this.waveActive = false;
        this.waveRadius = 0;
        this.waveElapsed = 0;
        this.waveHitEnemies.clear();
        if (this._slowedProjs) this._slowedProjs.clear();
        this.waveHealGiven = 0;
        this._waveHitCount = 0;
        this._waveUltGranted = false;
        this._waveNum = 0;
        this.esotericVortexTimer = 0;
        this.esotericVortexTick = 0;

        const colHex = elem === 'chroma' ? 0xf8fafc : (ESSENCE_COLORS[elem] || 0xff4422);
        this.baseRingOpacity = this._usesPlaneZone
            ? (this.isBiomeResonant ? 0.80 : (elem === 'chroma' ? 0.74 : 0.62))
            : (this.isBiomeResonant ? 0.60 : (elem === 'chroma' ? 0.52 : 0.36));
        if (this._usesPlaneZone) {
            const zTex = _getTotemZoneTexture(this.isBiomeResonant);
            if (zTex && this.baseRingMat.map !== zTex) {
                this.baseRingMat.map = zTex;
                this.baseRingMat.needsUpdate = true;
            }
        }
        this.baseRingMat.color.setHex(colHex);
        this.baseRingMat.opacity = 0.0;
        this.waveRingMat.color.setHex(colHex);
        this.waveRingMesh.visible = false;
        if (this.megaRayMesh && this.megaRayMat) {
            const showMegaRay = (this.tier === 'mega' || elem === 'chroma' || this.isBiomeResonant);
            this.megaRayMesh.visible = showMegaRay;
            if (showMegaRay) {
                this.megaRayMat.color.setHex(elem === 'chroma' ? 0xe879f9 : colHex);
                this.megaRayMat.opacity = 1.0;
                this.megaRayMesh.scale.set(1.35, 1.0, 1.35);
                this._rayFlareTimer = 0.65;
            }
        }

        this.group.position.set(x, 0, y);
        if (this.rigHolder) {
            if (this.rigHolder.group) {
                this.rigHolder.group.scale.setScalar(modelScale);
            }
            if (this.rigHolder.rigGroup) {
                this.rigHolder.rigGroup.position.y = this.hiddenDepth;
            }
            if (this.rigHolder.bodyMat && this.rigHolder.bodyMat.emissive) {
                const isCustomBodyTex = !!(this.rigHolder.bodyMat.map && this.rigHolder.bodyMat.map._isCustomAtlas);
                if (this.isBiomeResonant) {
                    this.rigHolder.bodyMat.emissive.setHex(colHex);
                    this.rigHolder.bodyMat.emissiveIntensity = isCustomBodyTex ? 0.28 : 0.45;
                } else if (elem === 'chroma') {
                    this.rigHolder.bodyMat.emissive.setHex(isCustomBodyTex ? 0x181228 : 0x3b2a66);
                    this.rigHolder.bodyMat.emissiveIntensity = isCustomBodyTex ? 0.14 : 0.35;
                } else {
                    this.rigHolder.bodyMat.emissive.setHex(0x000000);
                    this.rigHolder.bodyMat.emissiveIntensity = 0;
                }
            }
            if (this.rigHolder.coreMat) {
                const hasTexCore = !!this.rigHolder.coreMat.emissiveMap;
                this.rigHolder.coreMat.emissiveIntensity = hasTexCore
                    ? (this.isBiomeResonant ? 1.15 : (elem === 'chroma' ? 0.85 : 0.72))
                    : (this.isBiomeResonant ? 2.35 : (elem === 'chroma' ? 1.9 : 1.45));
            }
            if (this.rigHolder.glowSprite) {
                const gs = this.isBiomeResonant ? 54 : (elem === 'chroma' ? 52 : 40);
                this.rigHolder.glowSprite.scale.set(gs, gs, 1);
            }
            if (this.rigHolder.biomeAuraSprite) {
                this.rigHolder.biomeAuraSprite.visible = !!(this.isBiomeResonant || elem === 'chroma');
            }
        }
        this.group.visible = true;

        if (this.isBiomeResonant && typeof Game.spawnLightFlash === 'function') {
            Game.spawnLightFlash(x, y, colHex, 5.5, 360, 0.38);
        } else if (elem === 'chroma' && typeof Game.spawnLightFlash === 'function') {
            Game.spawnLightFlash(x, y, 0xfef08a, 6.5, 420, 0.42);
        }

        this._spawnGroundSmoke(true);
        if (typeof AudioEngine !== 'undefined' && AudioEngine.playTotemSummon) {
            AudioEngine.playTotemSummon(elem);
        }
        // Impatto istantaneo all'evocazione (Slam + micro-knockback di sicurezza)
        this._triggerSummonSlam(hasInstantTalent);
    }

    _spawnHealBeam(pl) {
        if (!pl || !Game.getParticle) return;
        const steps = (typeof AppSettings !== 'undefined' && AppSettings.isLow) ? 3 : 5;
        const startY = 38 * Math.max(0.85, this.modelScale || 1.0);
        for (let s = 0; s <= steps; s++) {
            const frac = s / steps;
            const px = this.x + (pl.x - this.x) * frac;
            const py = startY + (22 - startY) * frac + Math.sin(frac * Math.PI) * 14;
            const pz = this.y + (pl.y - this.y) * frac;
            const pt = Game.getParticle();
            pt.spawn(px, py, pz, s === steps ? SharedMat.spriteWhite : SharedMat.spriteGreen, 'spark');
            pt.vx = 0; pt.vy = 10; pt.vz = 0;
            pt.baseSize = (s === 0 || s === steps) ? 16 : 10;
            pt.life = 0.24; pt.maxLife = 0.24;
        }
    }

    /** Computes active-Totem multipliers for Triade Arcana (+20% power at >=2 Totems) and Sovraccarico (+dmg per Totem). */
    _getTotemSyncMults(pl) {
        const out = this._syncMultsOut || (this._syncMultsOut = { triadMult: 1.0, dmgBonusMult: 1.0 });
        if (!pl || !pl.modifiers) { out.triadMult = 1.0; out.dmgBonusMult = 1.0; return out; }
        const standingCount = (typeof pl.getActiveTotemCount === 'function') ? pl.getActiveTotemCount() : 0;
        const stackCount = (typeof pl.getTotemBonusStackCount === 'function') ? pl.getTotemBonusStackCount() : standingCount;
        out.triadMult = (pl.modifiers.totemSovereignty && standingCount >= 2) ? 1.25 : 1.0;
        const summonerFrenzyMult = (typeof Game !== 'undefined' && Game.isCorrupted && Game.corruptedType === 'unstable') ? 1.80 : 1.0;
        const monolithMult = (pl.modifiers.monolithTether && stackCount > 0) ? (1.0 + stackCount * 0.12) : 1.0;
        out.dmgBonusMult = (pl.modifiers.totemActiveBonus ? (1.0 + stackCount * pl.modifiers.totemActiveBonus) : 1.0) * monolithMult * summonerFrenzyMult;
        return out;
    }

    _grantPlayerHeal(pl, rawHeal, waveCap) {
        if (!pl || pl.dead || rawHeal <= 0) return 0;
        const actualHeal = Math.max(0, Math.min(waveCap - this.waveHealGiven, rawHeal));
        if (actualHeal <= 0) return 0;
        this.waveHealGiven += actualHeal;
        const hpMissing = Math.max(0, pl.stats.maxHp - pl.stats.hp);
        const toHp = Math.min(hpMissing, actualHeal);
        pl.stats.hp = Math.min(pl.stats.maxHp, pl.stats.hp + toHp);
        return toHp;
    }

    _triggerSummonSlam(hasInstantTalent) {
        const pl = Game.player;
        if (!pl) return;
        const { triadMult, dmgBonusMult } = this._getTotemSyncMults(pl);
        const hasEsoteric = !!(pl.modifiers && pl.modifiers.esotericImpact);
        const totemLvl = this.tier === 'mini' ? 1 : (this.tier === 'normal' ? 2 : 3);
        const slamRad = hasInstantTalent
            ? this.waveMaxRadius
            : (hasEsoteric ? Math.min(225, Math.max(106, Math.round(this.waveMaxRadius * 0.84))) : Math.min(143, Math.round(this.waveMaxRadius * 0.68)));
        const slamPwr = (this.powerScale || 1.0) * triadMult * (hasInstantTalent ? 0.90 : 0.60);
        const tDmgMult = ((pl.modifiers && pl.modifiers.totemDmgMult) ? pl.modifiers.totemDmgMult : 1.0) * dmgBonusMult;
        const avgDmg = ((pl.stats.minDmg + pl.stats.maxDmg) * 0.5) * pl.modifiers.dmgMult * tDmgMult;
        const hScale = Game.getHealScale ? Game.getHealScale() : 1.0;
        const redCastMult = (hasEsoteric && this.type === 'red') ? (totemLvl === 1 ? 1.5 : (totemLvl === 2 ? 2.0 : 3.0)) : 1.0;
        const blueFreezeDur = (hasEsoteric && this.type === 'blue') ? (totemLvl === 1 ? 2.0 : (totemLvl === 2 ? 3.0 : 4.0)) : 0;
        const greenTauntDur = (hasEsoteric && this.type === 'green') ? (totemLvl === 1 ? 2.0 : (totemLvl === 2 ? 3.0 : 4.0)) : 0;

        if (hasEsoteric && this.type === 'chroma') {
            this.esotericVortexTimer = 3.0;
            this.esotericVortexTick = 0;
        }
        if (greenTauntDur > 0 && typeof Game.getDecoy === 'function') {
            const decoy = Game.getDecoy();
            if (decoy) {
                decoy.spawn(this.x, this.y, greenTauntDur, Math.max(460, slamRad + 160));
            }
        }

        if (Game.getParticle) {
            const slamMat = this.type === 'red' ? SharedMat.spriteRed : (this.type === 'blue' ? SharedMat.spriteBlue : (this.type === 'green' ? SharedMat.spriteGreen : SharedMat.spriteWhite));
            const slamNova = Game.getParticle();
            slamNova.spawn(this.x, 8, this.y, slamMat, 'nova');
            slamNova.baseSize = Math.min(260, slamRad * (hasEsoteric ? 1.15 : 0.95));
        }
        if (typeof Game.spawnDecal === 'function' && this.type !== 'blue') {
            const scarType = this.type === 'red' ? 'scorch' : 'crack';
            const scarScale = (this.tier === 'mega' || this.type === 'chroma') ? 1.35 : (this.tier === 'mini' ? 0.72 : 1.0);
            Game.spawnDecal(this.x, this.y, scarType, scarScale);
        }

        let slamHeal = 0;
        if ((this.type === 'green' || this.type === 'chroma') && !pl.dead) {
            const basePct = this.type === 'green' ? 0.020 : 0.012;
            const capPct = this.type === 'green' ? 0.085 : 0.052;
            slamHeal += this._grantPlayerHeal(pl, pl.stats.maxHp * basePct * slamPwr * hScale, pl.stats.maxHp * capPct * (this.powerScale || 1.0) * triadMult * hScale);
        }

        const nearby = Game.enemyGrid ? Game.enemyGrid.findNearby(this, slamRad + 34) : [];
        for (let i = 0; i < nearby.length; i++) {
            const e = nearby[i];
            if (!e || e.dead || e.active === false || e.isEssencePod) continue;
            const dx = e.x - this.x;
            const dy = e.y - this.y;
            const distSq = dx * dx + dy * dy;
            const reach = slamRad + (e.radius || 12);
            if (distSq > reach * reach) continue;
            const dist = Math.sqrt(distSq) || 1;
            const nx = dx / dist;
            const ny = dy / dist;

            if (e.type === 'crate' || e.type === 'urn') {
                e.takeDamage(avgDmg * 0.65 * slamPwr, pl, false, false, 'totem_' + this.type);
                continue;
            }

            // Micro-knockback + freeze/stun all'evocazione (potenziato con Impatto Esoterico)
            if (typeof e.push === 'function' && !e.isPursuer && !(hasEsoteric && this.type === 'chroma')) {
                const pushForce = e.isBoss ? 12 : (e.type === 'golem' ? 22 : (hasInstantTalent ? 54 : 42));
                e.push(nx, ny, pushForce);
            }
            if (!e.isBoss && !e.isPursuer) {
                e.frozenTimer = Math.max(e.frozenTimer || 0, Math.max(hasInstantTalent ? 0.40 : 0.28, blueFreezeDur));
            }

            if (this.type === 'red' && !e.isPursuer) {
                e.takeDamage(avgDmg * 1.15 * slamPwr * redCastMult, pl, false, false, 'totem_red');
                e.totemVulnTimer = Math.max(e.totemVulnTimer || 0, 3.0);
                if (!e.burnInstances) e.burnInstances = [];
                if (e.burnInstances.length < 6) e.burnInstances.push({ dps: avgDmg * 0.36 * slamPwr * redCastMult, timer: 2.8 });
            } else if (this.type === 'blue') {
                e.slowedTimer = Math.max(e.slowedTimer || 0, Math.max(2.2, blueFreezeDur));
                e.slowMult = Math.min(e.slowMult !== undefined ? e.slowMult : 1.0, 0.55);
                e.slowType = 'blue';
                if (!e.isPursuer) {
                    e.takeDamage(avgDmg * 0.55 * slamPwr, pl, false, false, 'totem_blue');
                    e.totemVulnTimer = Math.max(e.totemVulnTimer || 0, 3.0);
                }
            } else if (this.type === 'green' && !e.isPursuer) {
                e.takeDamage(avgDmg * 0.48 * slamPwr, pl, false, false, 'totem_green');
                if (pl && pl.modifiers && pl.modifiers.totemVulnBonus > 0) {
                    e.totemVulnTimer = Math.max(e.totemVulnTimer || 0, 3.0);
                }
                if (greenTauntDur > 0) {
                    e.angle = Math.atan2(this.y - e.y, this.x - e.x);
                    e.isTargetingPlayer = false;
                }
                const units = (e.isBoss || e.isMegaElite) ? 3 : 1;
                slamHeal += this._grantPlayerHeal(pl, pl.stats.maxHp * 0.012 * units * slamPwr * hScale, pl.stats.maxHp * 0.085 * (this.powerScale || 1.0) * triadMult * hScale);
            } else if (this.type === 'chroma') {
                e.slowedTimer = Math.max(e.slowedTimer || 0, 2.0);
                e.slowMult = Math.min(e.slowMult !== undefined ? e.slowMult : 1.0, 0.65);
                e.slowType = 'blue';
                if (!e.isPursuer) {
                    e.takeDamage(avgDmg * 0.70 * slamPwr, pl, false, false, 'totem_chroma');
                    e.totemVulnTimer = Math.max(e.totemVulnTimer || 0, 3.0);
                    if (!e.burnInstances) e.burnInstances = [];
                    if (e.burnInstances.length < 6) e.burnInstances.push({ dps: avgDmg * 0.24 * slamPwr, timer: 2.5 });
                    const units = (e.isBoss || e.isMegaElite) ? 3 : 1;
                    slamHeal += this._grantPlayerHeal(pl, pl.stats.maxHp * 0.008 * units * slamPwr * hScale, pl.stats.maxHp * 0.052 * (this.powerScale || 1.0) * triadMult * hScale);
                }
            }
        }

        if (slamHeal > 0 && pl) {
            if (slamHeal >= 1 && Game.getFloatingText) {
                Game.getFloatingText().spawn(pl.x, pl.y + 22, `+${Math.round(slamHeal)} HP`, '#4ade80', 22, false);
            }
            this._spawnHealBeam(pl);
        }
    }

    startWave() {
        this.waveActive = true;
        this.waveRadius = 16;
        this.waveElapsed = 0;
        this.waveHealGiven = 0;
        this._waveHitCount = 0;
        this._waveUltGranted = false;
        this._waveNum = (this._waveNum || 0) + 1;
        this.waveHitEnemies.clear();
        if (this._slowedProjs) this._slowedProjs.clear();
        this.waveRingMesh.visible = true;
        this.waveRingMesh.scale.set(16, 16, 18);
        this.waveRingMat.opacity = 0.92;
        if (typeof AudioEngine !== 'undefined' && AudioEngine.playTotemPulse) {
            AudioEngine.playTotemPulse(this.type);
        }

        // Cura garantita per il giocatore se vicino a un Totem Natura o Mega Croma (affidabile anche in kiting)
        const pl = Game.player;
        if (pl && !pl.dead && (this.type === 'green' || this.type === 'chroma')) {
            const dx = pl.x - this.x;
            const dy = pl.y - this.y;
            const healReach = (this.waveMaxRadius || 272) + 72;
            if (dx * dx + dy * dy <= healReach * healReach) {
                const { triadMult } = this._getTotemSyncMults(pl);
                const pwr = (this.powerScale || 1.0) * triadMult;
                const hScale = Game.getHealScale ? Game.getHealScale() : 1.0;
                const basePct = this.type === 'green' ? 0.020 : 0.012;
                const capPct = this.type === 'green' ? 0.085 : 0.052;
                const healed = this._grantPlayerHeal(pl, pl.stats.maxHp * basePct * pwr * hScale, pl.stats.maxHp * capPct * pwr * hScale);
                if (healed > 0) {
                    if (healed >= 1 && Game.getFloatingText) {
                        Game.getFloatingText().spawn(pl.x, pl.y + 22, `+${Math.round(healed)} HP`, '#4ade80', 22, false);
                    }
                    this._spawnHealBeam(pl);
                }
            }
        }
    }

    fireSentinelShot() {
        if (!this.active || this.state !== 'active') return false;
        const pl = Game.player;
        if (!pl || !pl.modifiers || !pl.modifiers.totemSentinel) return false;
        if (!Game.enemyGrid || !Game.enemyGrid.findNearby) return false;

        const range = Math.max(221, (this.waveMaxRadius || 272) * 1.15);
        const nearby = Game.enemyGrid.findNearby(this, range);
        let target = null;
        let bestDistSq = range * range;
        for (let i = 0; i < nearby.length; i++) {
            const e = nearby[i];
            if (!e || e.dead || e.active === false || e.isPursuer || e.isEssencePod || e.type === 'crate' || e.type === 'urn') continue;
            const dx = e.x - this.x;
            const dy = e.y - this.y;
            const dSq = dx * dx + dy * dy;
            if (dSq <= bestDistSq) {
                bestDistSq = dSq;
                target = e;
            }
        }
        if (!target) return false;

        const { triadMult, dmgBonusMult } = this._getTotemSyncMults(pl);
        const pwr = (this.powerScale || 1.0) * triadMult;
        const sPwr = pwr * 0.60; // 60% efficacia delle ondate
        const tDmgMult = ((pl.modifiers && pl.modifiers.totemDmgMult) ? pl.modifiers.totemDmgMult : 1.0) * dmgBonusMult * (this.runicEchoTimer > 0 ? 1.20 : 1.0);
        const avgDmg = ((pl.stats.minDmg + pl.stats.maxDmg) * 0.5) * pl.modifiers.dmgMult * tDmgMult;
        const units = (target.isBoss || target.isMegaElite) ? 3 : 1;
        const hScale = Game.getHealScale ? Game.getHealScale() : 1.0;

        let boltMat = SharedMat.spriteWhite;
        if (this.type === 'red') {
            boltMat = SharedMat.spriteRed;
            target.takeDamage(avgDmg * 1.25 * sPwr, pl, false, false, 'totem_red');
            target.totemVulnTimer = Math.max(target.totemVulnTimer || 0, 2.8);
            if (!target.dead) {
                if (!target.burnInstances) target.burnInstances = [];
                if (target.burnInstances.length < 6) target.burnInstances.push({ dps: avgDmg * 0.42 * sPwr, timer: 3.0 });
            }
        } else if (this.type === 'blue') {
            boltMat = SharedMat.spriteBlue;
            const slowStr = Math.min(0.45, 0.45 * Math.min(1.4, pwr) * 0.60);
            const slowDur = (1.6 + 1.5 * Math.min(1.4, pwr)) * 0.60;
            target.slowedTimer = Math.max(target.slowedTimer || 0, slowDur);
            target.slowMult = Math.min(target.slowMult !== undefined ? target.slowMult : 1.0, Math.max(0.55, 1.0 - slowStr));
            target.slowType = 'blue';
            target.takeDamage(avgDmg * 0.55 * sPwr, pl, false, false, 'totem_blue');
            target.totemVulnTimer = Math.max(target.totemVulnTimer || 0, 2.8);
        } else if (this.type === 'green') {
            boltMat = SharedMat.spriteGreen;
            target.takeDamage(avgDmg * 0.50 * sPwr, pl, false, false, 'totem_green');
            if (pl && pl.modifiers && pl.modifiers.totemVulnBonus > 0) {
                target.totemVulnTimer = Math.max(target.totemVulnTimer || 0, 2.8);
            }
            if (!pl.dead) {
                const rawHeal = pl.stats.maxHp * 0.015 * units * sPwr * hScale;
                const toHp = Math.min(Math.max(0, pl.stats.maxHp - pl.stats.hp), rawHeal);
                if (toHp > 0) {
                    pl.stats.hp = Math.min(pl.stats.maxHp, pl.stats.hp + toHp);
                    if (toHp >= 1 && Game.getFloatingText) {
                        Game.getFloatingText().spawn(pl.x, pl.y + 18, `+${Math.round(toHp)}`, '#4ade80', 16);
                    }
                    this._spawnHealBeam(pl);
                }
            }
        } else {
            // Mega Croma: tutti e 3 gli effetti bilanciati al 60% efficacia
            boltMat = SharedMat.spriteWhite;
            const slowStr = Math.min(0.28, 0.30 * Math.min(1.3, pwr) * 0.60);
            target.slowedTimer = Math.max(target.slowedTimer || 0, 1.6);
            target.slowMult = Math.min(target.slowMult !== undefined ? target.slowMult : 1.0, Math.max(0.70, 1.0 - slowStr));
            target.slowType = 'blue';
            target.takeDamage(avgDmg * 0.72 * sPwr, pl, false, false, 'totem_chroma');
            target.totemVulnTimer = Math.max(target.totemVulnTimer || 0, 2.6);
            if (!target.dead) {
                if (!target.burnInstances) target.burnInstances = [];
                if (target.burnInstances.length < 6) target.burnInstances.push({ dps: avgDmg * 0.28 * sPwr, timer: 2.6 });
            }
            if (!pl.dead) {
                const rawHeal = pl.stats.maxHp * 0.010 * units * sPwr * hScale;
                const toHp = Math.min(Math.max(0, pl.stats.maxHp - pl.stats.hp), rawHeal);
                if (toHp > 0) {
                    pl.stats.hp = Math.min(pl.stats.maxHp, pl.stats.hp + toHp);
                    if (toHp >= 1 && Game.getFloatingText) {
                        Game.getFloatingText().spawn(pl.x, pl.y + 18, `+${Math.round(toHp)}`, '#4ade80', 16);
                    }
                    this._spawnHealBeam(pl);
                }
            }
        }

        // Scia luminosa dal cristallo del Totem al nemico colpito
        if (Game.getParticle) {
            const steps = (typeof AppSettings !== 'undefined' && AppSettings.isLow) ? 3 : 6;
            const triMats = [SharedMat.spriteRed, SharedMat.spriteBlue, SharedMat.spriteGreen];
            for (let s = 0; s <= steps; s++) {
                const frac = s / steps;
                const px = this.x + (target.x - this.x) * frac;
                const startY = 42 * Math.max(0.85, this.modelScale || 1.0);
                const py = startY + (18 - startY) * frac;
                const pz = this.y + (target.y - this.y) * frac;
                const m = this.type === 'chroma' ? triMats[s % 3] : (s === 0 ? SharedMat.spriteWhite : boltMat);
                const pt = Game.getParticle();
                pt.spawn(px, py, pz, m, 'trail');
                pt.vx = 0; pt.vy = 8; pt.vz = 0;
                pt.baseSize = (s === 0 || s === steps) ? 20 : 12;
                pt.life = 0.22; pt.maxLife = 0.22;
            }
            const hitNova = Game.getParticle();
            hitNova.spawn(target.x, 18, target.y, boltMat, 'nova');
            hitNova.baseSize = 42;
        }
        return true;
    }

    startSink() {
        if (!this.active || this.state === 'sinking') return;
        this.state = 'sinking';
        this.stateTimer = 0;
        this.waveActive = false;
        this.waveRingMesh.visible = false;
        this.sinkStartY = (this.rigHolder && this.rigHolder.rigGroup) ? this.rigHolder.rigGroup.position.y : 0;
        this._spawnGroundSmoke(false);
        if (Game.player && Game.player.modifiers && Game.player.modifiers.arcaneNexus && typeof Game.addUltimateCharge === 'function') {
            Game.addUltimateCharge(4.0);
        }
        if (typeof AudioEngine !== 'undefined' && AudioEngine.playTotemSink) {
            AudioEngine.playTotemSink();
        }
    }

    deactivate() {
        this.active = false;
        this.state = 'inactive';
        this.waveActive = false;
        this.esotericVortexTimer = 0;
        this.esotericVortexTick = 0;
        this.waveRingMesh.visible = false;
        if (this.megaRayMesh) this.megaRayMesh.visible = false;
        this.group.visible = false;
        this.waveHitEnemies.clear();
        if (this._slowedProjs) this._slowedProjs.clear();
    }

    update(dt) {
        if (!this.active || dt <= 0) return;

        if (this.rigHolder && this.rigHolder.corePivot) {
            this.rigHolder.corePivot.rotation.y += dt * (this.type === 'chroma' ? 3.2 : 2.2);
            const baseCoreY = this.type === 'chroma' ? 46.5 : (this.type === 'blue' ? 44.0 : 43.0);
            this.rigHolder.corePivot.position.y = baseCoreY + Math.sin((Game.playTime || 0) * 3.6 + this._seed) * 1.8;
        }
        if (this.type === 'chroma' && this.rigHolder) {
            if (this.rigHolder.chromaOrbitPivot) {
                this.rigHolder.chromaOrbitPivot.rotation.y -= dt * 3.0;
            }
            const hue = (((Game.playTime || 0) * 0.42) + this._seed * 0.1) % 1.0;
            if (this.rigHolder.coreMat && this.rigHolder.coreMat.emissive) {
                if (this.rigHolder.coreMat.emissiveMap) {
                    this.rigHolder.coreMat.emissive.setHSL(hue, 0.32, 0.88);
                } else {
                    this.rigHolder.coreMat.emissive.setHSL(hue, 0.95, 0.56);
                }
            }
            if (this.baseRingMat && this.baseRingMat.color) {
                this.baseRingMat.color.setHSL(hue, 0.92, 0.58);
            }
            if (this.waveRingMat && this.waveRingMat.color) {
                this.waveRingMat.color.setHSL((hue + 0.12) % 1.0, 0.95, 0.62);
            }
            if (this.megaRayMat && this.megaRayMat.color) {
                this.megaRayMat.color.setHSL((hue + 0.06) % 1.0, 0.92, 0.65);
            }
        }
        if (this.megaRayMesh && this.megaRayMesh.visible) {
            if (this._rayFlareTimer > 0) this._rayFlareTimer = Math.max(0, this._rayFlareTimer - dt);
            const flare = this._rayFlareTimer / 0.65;
            const pulseR = 0.86 + Math.sin((Game.playTime || 0) * 3.4 + this._seed) * 0.08 + flare * 0.55;
            const rayLifeFade = (this.state === 'sinking') ? Math.max(0, 1.0 - (this.stateTimer / Math.max(0.1, this.sinkDuration))) : (this.life < 1.2 ? Math.max(0, this.life / 1.2) : 1.0);
            this.megaRayMesh.scale.set(pulseR * (0.45 + 0.55 * rayLifeFade), 0.7 + 0.3 * rayLifeFade + flare * 0.25, pulseR * (0.45 + 0.55 * rayLifeFade));
            if (this.megaRayMat) this.megaRayMat.opacity = Math.min(1.0, (0.72 + flare * 0.28) * rayLifeFade);
        }
        if (this.rigHolder && this.rigHolder.biomeAuraSprite && this.rigHolder.biomeAuraSprite.visible) {
            const pulseS = 1.0 + Math.sin((Game.playTime || 0) * 5.2 + this._seed) * 0.12;
            const baseW = this.type === 'chroma' ? 68 : 66;
            const baseH = this.type === 'chroma' ? 76 : 72;
            this.rigHolder.biomeAuraSprite.scale.set(baseW * pulseS, baseH * pulseS, 1);
        }

        const targetRingOp = this.baseRingOpacity || 0.36;
        if (this.baseRingMesh) {
            this.baseRingMesh.rotation.z += dt * 0.42;
        }
        if (this.state === 'rising') {
            this.stateTimer += dt;
            const t = Math.min(1, this.stateTimer / this.riseDuration);
            const easeOut = 1 - Math.pow(1 - t, 3);
            if (this.rigHolder && this.rigHolder.rigGroup) {
                this.rigHolder.rigGroup.position.y = (this.hiddenDepth || -58) * (1 - easeOut);
            }
            this.baseRingMat.opacity = targetRingOp * easeOut;
            if (!this._midRiseSmokeDone && t >= 0.45) {
                this._midRiseSmokeDone = true;
                const p = Game.getParticle();
                p.spawn(this.x, 8, this.y, SharedMat.spriteAsh, 'ash');
                p.baseSize = 18;
            }
            if (t >= 1) {
                if (this.rigHolder && this.rigHolder.rigGroup) this.rigHolder.rigGroup.position.y = 0;
                this.state = 'active';
            }
            return;
        }

        if (this.state === 'sinking') {
            this.stateTimer += dt;
            const t = Math.min(1, this.stateTimer / this.sinkDuration);
            const easeIn = t * t;
            if (this.rigHolder && this.rigHolder.rigGroup) {
                const sinkTarget = (this.hiddenDepth || -58) - 2;
                this.rigHolder.rigGroup.position.y = this.sinkStartY + (sinkTarget - this.sinkStartY) * easeIn;
            }
            this.baseRingMat.opacity = targetRingOp * (1 - t);
            if (Game.frameCount % 6 === 0) {
                const a = Math.random() * Math.PI * 2;
                const pt = Game.getParticle();
                pt.spawn(this.x + Math.cos(a) * 12, 4, this.y + Math.sin(a) * 12, SharedMat.spriteAshDark, 'ash', a);
                pt.baseSize = 14;
                pt.vy = 20;
            }
            if (t >= 1) this.deactivate();
            return;
        }

        // ACTIVE STATE
        this.life -= dt;
        const lifeFade = this.life < 1.2 ? Math.max(0, this.life / 1.2) : 1.0;
        if (this.baseRingMesh) {
            const ringScale = this.waveMaxRadius * (this._usesPlaneZone ? 1.16 : 1.0);
            this.baseRingMesh.scale.set(ringScale, ringScale, 1);
        }
        this.baseRingMat.opacity = Math.min(1.0, targetRingOp * lifeFade);

        // Particelle glow ascendenti per Totem in risonanza col Bioma o Mega Croma
        if ((this.isBiomeResonant || this.type === 'chroma') && !AppSettings.isLow && (Game.frameCount % (AppSettings.useMobileLimits ? 14 : 8) === 0)) {
            const a = Math.random() * Math.PI * 2;
            const r = 10 + Math.random() * 14;
            const triMats = Totem._triMats || (Totem._triMats = [SharedMat.spriteRed, SharedMat.spriteBlue, SharedMat.spriteGreen]);
            const spMat = this.type === 'chroma'
                ? triMats[(Game.frameCount >> 3) % 3]
                : (this.type === 'red' ? SharedMat.spriteRed : (this.type === 'blue' ? SharedMat.spriteBlue : SharedMat.spriteGreen));
            const gp = Game.getParticle();
            gp.spawn(this.x + Math.cos(a) * r, 8 + Math.random() * 24, this.y + Math.sin(a) * r, spMat, 'spark', a);
            gp.vx = Math.cos(a) * 10;
            gp.vz = Math.sin(a) * 10;
            gp.vy = 32 + Math.random() * 28;
            gp.baseSize = 10 + Math.random() * 6;
            gp.life = 0.45;
            gp.maxLife = 0.45;
        }

        if (this.life <= 0) {
            this.startSink();
            return;
        }

        if (this.type === 'chroma' && this.esotericVortexTimer > 0) {
            this.esotericVortexTimer = Math.max(0, this.esotericVortexTimer - dt);
            this.esotericVortexTick = (this.esotericVortexTick || 0) - dt;
            const dealTick = this.esotericVortexTick <= 0;
            if (dealTick) this.esotericVortexTick = 0.50;

            const pl = Game.player;
            const { triadMult, dmgBonusMult } = this._getTotemSyncMults(pl);
            const pwr = (this.powerScale || 1.0) * triadMult;
            const tDmgMult = ((pl && pl.modifiers && pl.modifiers.totemDmgMult) ? pl.modifiers.totemDmgMult : 1.0) * dmgBonusMult * (this.runicEchoTimer > 0 ? 1.20 : 1.0);
            const avgDmg = pl ? (((pl.stats.minDmg + pl.stats.maxDmg) * 0.5) * pl.modifiers.dmgMult * tDmgMult) : 15;
            const vortexRad = Math.max(204, this.waveMaxRadius || 272);
            const nearbyV = Game.enemyGrid ? Game.enemyGrid.findNearby(this, vortexRad + 34) : [];
            for (let vi = 0; vi < nearbyV.length; vi++) {
                const e = nearbyV[vi];
                if (!e || e.dead || e.active === false || e.isPursuer || e.isEssencePod) continue;
                const dx = e.x - this.x;
                const dy = e.y - this.y;
                const distSq = dx * dx + dy * dy;
                const reach = vortexRad + (e.radius || 12);
                if (distSq > reach * reach) continue;
                const dist = Math.sqrt(distSq) || 1;
                if (typeof e.push === 'function' && dist > 26) {
                    const pullRate = e.isBoss ? 26 : (e.type === 'golem' ? 58 : 155);
                    const pullStep = Math.min(dist - 24, pullRate * dt);
                    if (pullStep > 0) e.push(-dx / dist, -dy / dist, pullStep);
                }
                if (dealTick && typeof e.takeDamage === 'function') {
                    e.takeDamage(avgDmg * 0.45 * pwr, pl, false, false, 'totem_chroma');
                }
            }
            if (Game.getParticle && !AppSettings.isLow && (Game.frameCount % 6 === 0)) {
                const a = Math.random() * Math.PI * 2;
                const r = Math.max(48, vortexRad * 0.72);
                const gp = Game.getParticle();
                gp.spawn(this.x + Math.cos(a) * r, 14, this.y + Math.sin(a) * r, SharedMat.spriteWhite, 'spark', a);
                gp.vx = -Math.cos(a) * 180;
                gp.vz = -Math.sin(a) * 180;
                gp.vy = 18;
                gp.baseSize = 11;
                gp.life = 0.34;
                gp.maxLife = 0.34;
            }
        }

        if (this.runicEchoTimer > 0) this.runicEchoTimer = Math.max(0, this.runicEchoTimer - dt);

        this.pulseTimer -= dt;
        if (this.pulseTimer <= 0) {
            this.pulseTimer = this.pulseInterval;
            this.startWave();
        }

        if (Game.player && Game.player.modifiers && Game.player.modifiers.totemSentinel) {
            this.sentinelTimer = (this.sentinelTimer !== undefined ? this.sentinelTimer : this.pulseInterval * 0.55) - dt;
            if (this.sentinelTimer <= 0) {
                this.sentinelTimer = this.pulseInterval;
                this.fireSentinelShot();
            }
        }

        if (this.waveActive) {
            this.waveElapsed += dt;
            const wt = Math.min(1.0, this.waveElapsed / this.waveDuration);
            const easeWave = 1 - Math.pow(1 - wt, 1.55);
            this.waveRadius = 16 + (this.waveMaxRadius - 16) * easeWave;
            this.waveRingMesh.visible = true;
            this.waveRingMesh.scale.set(this.waveRadius, this.waveRadius, 18 * (1 - wt * 0.45));
            this.waveRingMat.opacity = 0.90 * (1 - Math.pow(wt, 1.65));

            const pl = Game.player;
            const { triadMult, dmgBonusMult } = this._getTotemSyncMults(pl);
            const pwr = (this.powerScale || 1.0) * triadMult;
            const tDmgMult = ((pl && pl.modifiers && pl.modifiers.totemDmgMult) ? pl.modifiers.totemDmgMult : 1.0) * dmgBonusMult * (this.runicEchoTimer > 0 ? 1.20 : 1.0);
            const avgDmg = pl ? (((pl.stats.minDmg + pl.stats.maxDmg) * 0.5) * pl.modifiers.dmgMult * tDmgMult) : 15;
            const nearby = Game.enemyGrid ? Game.enemyGrid.findNearby(this, this.waveRadius + 38) : [];
            let frameHealAdded = 0;

            if ((this.type === 'blue' || this.type === 'chroma') && Game.projectiles) {
                const wRadSq = this.waveRadius * this.waveRadius;
                const projSlow = this.type === 'chroma' ? 0.78 : 0.72;
                const totProjs = Game.activeProjectiles || Game.projectiles;
                for (let pIdx = 0, pLen = totProjs.length; pIdx < pLen; pIdx++) {
                    const pr = totProjs[pIdx];
                    if (!pr.active || pr.owner === 'player' || this._slowedProjs.has(pr)) continue;
                    const pdx = pr.x - this.x, pdy = pr.y - this.y;
                    if (pdx * pdx + pdy * pdy <= wRadSq) {
                        this._slowedProjs.add(pr);
                        pr.vx *= projSlow;
                        pr.vy *= projSlow;
                        if (pr._curSpeed) pr._curSpeed *= projSlow;
                    }
                }
            }

            const triHitMats = Totem._triMats || (Totem._triMats = [SharedMat.spriteRed, SharedMat.spriteBlue, SharedMat.spriteGreen]);
            const plCritChance = (pl && pl.modifiers) ? ((pl.modifiers.critChance || 0.1) + (pl.modifiers.bonusCritChance || 0)) : 0.1;
            const plCritMult = (pl && pl.modifiers && pl.modifiers.critDmgMult) ? pl.modifiers.critDmgMult : 1.5;

            for (let i = 0; i < nearby.length; i++) {
                const e = nearby[i];
                if (!e || e.dead || e.isEssencePod || this.waveHitEnemies.has(e.id)) continue;
                const dx = e.x - this.x;
                const dy = e.y - this.y;
                const reach = this.waveRadius + (e.radius || 12);
                if (dx * dx + dy * dy <= reach * reach) {
                    this.waveHitEnemies.add(e.id);
                    if (e.type === 'crate' || e.type === 'urn') {
                        e.takeDamage(avgDmg * 0.65 * pwr, pl, false, false, 'totem_' + this.type);
                        continue;
                    }
                    this._waveHitCount++;
                    if (pl && pl.modifiers && pl.modifiers.totemWaveUltCharge && !this._waveUltGranted && this._waveHitCount >= 2) {
                        this._waveUltGranted = true;
                        if (typeof Game.addUltimateCharge === 'function') Game.addUltimateCharge(2.0);
                    }
                    if (this.type === 'chroma') {
                        // MEGA CROMA TOTEM: combina i 3 effetti (~65% ciascuno) + leggero micro-pull gravitazionale verso il centro
                        const slowStr = Math.min(0.38, 0.30 * Math.min(1.3, pwr));
                        e.slowedTimer = Math.max(e.slowedTimer || 0, 2.2);
                        e.slowMult = Math.min(e.slowMult !== undefined ? e.slowMult : 1.0, Math.max(0.58, 1.0 - slowStr));
                        e.slowType = 'blue';
                        if (!e.isPursuer) {
                            const isCrit = Math.random() < (plCritChance * 0.35);
                            const dmg = avgDmg * 0.72 * pwr * (isCrit ? plCritMult : 1.0);
                            e.takeDamage(dmg, pl, isCrit, false, 'totem_chroma');
                            e.totemVulnTimer = Math.max(e.totemVulnTimer || 0, 3.0);
                            if (!e.burnInstances) e.burnInstances = [];
                            if (e.burnInstances.length < 6) e.burnInstances.push({ dps: avgDmg * 0.28 * pwr, timer: 2.8 });
                            // Micro-pull verso il centro del Totem per trattenere i nemici nella zona
                            const dist = Math.sqrt(dx * dx + dy * dy) || 1;
                            if (typeof e.push === 'function' && dist > 36) {
                                const pullForce = Math.min(dist - 28, e.isBoss ? 8 : (e.type === 'golem' ? 14 : 30));
                                if (pullForce > 0) e.push(-dx / dist, -dy / dist, pullForce);
                            }
                            if (pl && !pl.dead) {
                                const hScale = Game.getHealScale ? Game.getHealScale() : 1.0;
                                const waveCap = pl.stats.maxHp * 0.052 * pwr * hScale;
                                const units = (e.isBoss || e.isMegaElite) ? 3 : 1;
                                const rawHeal = pl.stats.maxHp * 0.010 * units * pwr * hScale;
                                frameHealAdded += this._grantPlayerHeal(pl, rawHeal, waveCap);
                            }
                        }
                        Game.getParticle().spawn(e.x, 18, e.y, triHitMats[(i + this._waveNum) % 3], 'spark');
                    } else if (this.type === 'red') {
                        if (!e.isPursuer) {
                            const isCrit = Math.random() < (plCritChance * 0.50);
                            const dmg = avgDmg * 1.25 * pwr * (isCrit ? plCritMult : 1.0);
                            e.takeDamage(dmg, pl, isCrit, false, 'totem_red');
                            e.totemVulnTimer = Math.max(e.totemVulnTimer || 0, 3.2);
                            if (!e.burnInstances) e.burnInstances = [];
                            if (e.burnInstances.length < 6) e.burnInstances.push({ dps: avgDmg * 0.42 * pwr, timer: 3.2 });
                            Game.getParticle().spawn(e.x, 18, e.y, SharedMat.spriteRed, 'flame');
                        }
                    } else if (this.type === 'blue') {
                        const slowStr = Math.min(0.60, 0.45 * Math.min(1.4, pwr));
                        const slowDur = 1.6 + 1.5 * Math.min(1.4, pwr);
                        e.slowedTimer = Math.max(e.slowedTimer || 0, slowDur);
                        e.slowMult = Math.min(e.slowMult !== undefined ? e.slowMult : 1.0, Math.max(0.40, 1.0 - slowStr));
                        e.slowType = 'blue';
                        if (!e.isPursuer) {
                            e.takeDamage(avgDmg * 0.55 * pwr, pl, false, false, 'totem_blue');
                            e.totemVulnTimer = Math.max(e.totemVulnTimer || 0, 3.2);
                        }
                        Game.getParticle().spawn(e.x, 18, e.y, SharedMat.spriteBlue, 'spark');
                    } else if (this.type === 'green') {
                        if (!e.isPursuer) {
                            e.takeDamage(avgDmg * 0.50 * pwr, pl, false, false, 'totem_green');
                            if (pl && pl.modifiers && pl.modifiers.totemVulnBonus > 0) {
                                e.totemVulnTimer = Math.max(e.totemVulnTimer || 0, 3.2);
                            }
                            Game.getParticle().spawn(e.x, 18, e.y, SharedMat.spriteGreen, 'spark');
                            if (pl && !pl.dead) {
                                const hScale = Game.getHealScale ? Game.getHealScale() : 1.0;
                                const waveCap = pl.stats.maxHp * 0.085 * pwr * hScale;
                                const units = (e.isBoss || e.isMegaElite) ? 3 : 1;
                                const rawHeal = pl.stats.maxHp * 0.015 * units * pwr * hScale;
                                frameHealAdded += this._grantPlayerHeal(pl, rawHeal, waveCap);
                            }
                        }
                    }
                }
            }

            if (frameHealAdded > 0 && pl) {
                if (frameHealAdded >= 1 && Game.getFloatingText) {
                    Game.getFloatingText().spawn(pl.x, pl.y + 22, `+${Math.max(1, Math.round(frameHealAdded))} HP`, '#4ade80', 22, false);
                }
                this._spawnHealBeam(pl);
            }

            if (wt >= 1.0) {
                this.waveActive = false;
                this.waveRingMesh.visible = false;
            }
        }
    }
}

class Decoy {
    constructor() { this.active = false; this.tauntRadius = 0; }
    spawn(x, y, duration = 3.0, tauntRadius = 0) {
        this.active = true;
        this.x = x;
        this.y = y;
        this.life = duration;
        this.radius = 16;
        this.tauntRadius = tauntRadius;
    }
    update(dt) { if (!this.active) return; this.life -= dt; if(this.life <= 0) this.destroy(); }
    destroy() { this.active = false; this.tauntRadius = 0; }
}

class SpatialHashGrid {
    constructor(bounds, dimensions) {
        this.bounds = bounds; this.dimensions = dimensions;
        this.invDimX = 1 / dimensions[0];
        this.invDimY = 1 / dimensions[1];
        this.cells = new Map();
        this._tempKeys = [];
        // Pool ampio (24 slot) per evitare sovrascritture durante esplosioni a catena / Eco Cinetico / Fulmini
        this._tempResultsPool = Array.from({ length: 24 }, () => []);
        this._poolIdx = 0;
        this._seen = new Set();
    }

    _addClientKeys(client) {
        if (!client.gridKeys) client.gridKeys = [];
        client.gridKeys.length = 0;
        for (let i = 0; i < this._tempKeys.length; i++) {
            let k = this._tempKeys[i]; client.gridKeys.push(k);
            let cell = this.cells.get(k);
            if (!cell) { cell = []; this.cells.set(k, cell); }
            if (cell.indexOf(client) === -1) cell.push(client);
        }
    }

    insert(client) {
        this._clientKeys(client, this._tempKeys);
        this._addClientKeys(client);
    }

    updateClient(client) {
        this._clientKeys(client, this._tempKeys);
        let changed = false;
        if (!client.gridKeys || client.gridKeys.length !== this._tempKeys.length) {
            changed = true;
        } else {
            for (let i = 0; i < this._tempKeys.length; i++) {
                if (client.gridKeys[i] !== this._tempKeys[i]) { changed = true; break; }
            }
        }
        if (changed) {
            this.remove(client);
            this._addClientKeys(client);
        }
    }

    remove(client) {
        if (!client.gridKeys) return;
        for(let i=0; i<client.gridKeys.length; i++) {
            let k = client.gridKeys[i]; let cell = this.cells.get(k);
            if (cell) {
                let idx = cell.indexOf(client);
                if (idx !== -1) {
                    cell[idx] = cell[cell.length - 1];
                    cell.pop();
                }
            }
        }
        client.gridKeys.length = 0;
    }

    findNearby(client, radius) {
        // FIX BETA: Ruota l'array per permettere chiamate di ricerca dentro altre chiamate
        this._poolIdx = (this._poolIdx + 1) % this._tempResultsPool.length;
        let currentResults = this._tempResultsPool[this._poolIdx];
        currentResults.length = 0;

        this._searchId = (this._searchId || 0) + 1;

        if (!this._searchProxy) this._searchProxy = {x: 0, y: 0, radius: 0};
        this._searchProxy.x = client.x;
        this._searchProxy.y = client.y;
        this._searchProxy.radius = radius || client.radius || 10;

        this._clientKeys(this._searchProxy, this._tempKeys);
        for(let i=0; i<this._tempKeys.length; i++) {
            let cell = this.cells.get(this._tempKeys[i]);
            if (cell) {
                for (let j = 0; j < cell.length; j++) {
                    let other = cell[j];
                    if (client !== other && other._lastSearchId !== this._searchId) {
                        other._lastSearchId = this._searchId;
                        currentResults.push(other);
                    }
                }
            }
        }
        return currentResults;
    }

    _clientKeys(client, outKeys) {
        outKeys.length = 0;
        if (!client || !Number.isFinite(client.x) || !Number.isFinite(client.y)) return;
        const r = Number.isFinite(client.radius) ? Math.min(1600, Math.max(0, client.radius)) : 10;
        const minCellX = -12, maxCellX = 48;
        const minCellY = -12, maxCellY = 48;
        const startX = Math.max(minCellX, Math.min(maxCellX, Math.floor((client.x - r - this.bounds[0][0]) * this.invDimX)));
        const endX = Math.max(minCellX, Math.min(maxCellX, Math.floor((client.x + r - this.bounds[0][0]) * this.invDimX)));
        const startY = Math.max(minCellY, Math.min(maxCellY, Math.floor((client.y - r - this.bounds[0][1]) * this.invDimY)));
        const endY = Math.max(minCellY, Math.min(maxCellY, Math.floor((client.y + r - this.bounds[0][1]) * this.invDimY)));

        let idx = 0;
        for (let i = startX; i <= endX; i++) { for (let j = startY; j <= endY; j++) { outKeys[idx++] = i * 10000 + j; } }
    }
}

// Alloca 10 sorgenti max (i limiti attivi vengono controllati da AppSettings.maxWindSources tramite uWindCount)
const MAX_WIND = 10;
const MAX_WAVE_RINGS = 6;

const InteractiveGrassSystem = {
    uniforms: {
        uWindSources: { value: Array(MAX_WIND).fill(null).map(() => new THREE.Vector3(0, 0, 0)) },
        uWindCount: { value: 0 },
        uWaveRings: { value: Array(MAX_WAVE_RINGS).fill(null).map(() => new THREE.Vector4(0, 0, 0, 0)) },
        uWaveRingCount: { value: 0 },
        uTime: { value: 0 },
        uCamPos: { value: new THREE.Vector3(0, 0, 0) },
        // vec4(playerX, playerZ, moveIntensity, inPitBlend) per onde in acqua e magma fuso
        uPlayerPit: { value: new THREE.Vector4(0, 0, 0, 0) },
        // vec4(dirX, dirZ, speedRatio, wakePhase) orientamento e deformazione dinamica delle onde
        uPlayerPitDir: { value: new THREE.Vector4(1, 0, 0, 0) },
        uBloomActive: { value: 0.0 },
        uGroundGrassColor: { value: new THREE.Color(0x0b1e07) },
        uPerfScale: { value: 1.0 },
        uCullScale: { value: 1.0 }
    },
    geo: null,
    mat: null,

    init() {
        if (this.geo) return;
        // Geometria custom "Ciuffo Doppio" (2 fili asimmetrici, 8 vertici totali invece di 13 di un singolo ConeGeometry, 0 tappi inferiori invisibili = -38% carico Vertex Shader e doppio volume visivo!)
        this.geo = new THREE.BufferGeometry();
        const positions = new Float32Array([

            -1.0 + 3.6,  0.0, -0.5 + 0.0,
            -1.0 - 1.8,  0.0, -0.5 + 3.12,
            -1.0 - 1.8,  0.0, -0.5 - 3.12,
            -0.2,       18.5,  0.4,

             1.2 + 1.5,  0.0,  0.7 + 2.60,
             1.2 - 3.0,  0.0,  0.7 + 0.0,
             1.2 + 1.5,  0.0,  0.7 - 2.60,
             2.4,       14.2, -0.5
        ]);
        const normalsArr = new Float32Array([
            0, 1, 0,  0, 1, 0,  0, 1, 0,  0, 1, 0,
            0, 1, 0,  0, 1, 0,  0, 1, 0,  0, 1, 0
        ]);
        const indices = [
            0, 3, 1,  1, 3, 2,  2, 3, 0,
            4, 7, 5,  5, 7, 6,  6, 7, 4
        ];
        this.geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        this.geo.setAttribute('normal', new THREE.BufferAttribute(normalsArr, 3));
        this.geo.setIndex(indices);

        this.geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 999999);

        // Uniforma le normali verso l'alto per un'illuminazione morbida e priva di sfaccettature nere
        const normals = this.geo.attributes.normal;
        for (let i = 0; i < normals.count; i++) {
            normals.setXYZ(i, 0, 1, 0);
        }
        normals.needsUpdate = true;

        this.mat = new THREE.MeshLambertMaterial({
            color: 0x223b0d,
            emissive: 0x020501    // Usa la normale morbida (0,1,0) evitando sfaccettature nere e calcoli dFdx/dFdy nel Fragment Shader
        });

        this.mat.customProgramCacheKey = () => 'interactive_grass_v16';
        this.mat.onBeforeCompile = (shader) => {
            shader.uniforms.uWindSources = this.uniforms.uWindSources;
            shader.uniforms.uWindCount = this.uniforms.uWindCount;
            shader.uniforms.uWaveRings = this.uniforms.uWaveRings;
            shader.uniforms.uWaveRingCount = this.uniforms.uWaveRingCount;
            shader.uniforms.uTime = this.uniforms.uTime;
            shader.uniforms.uCamPos = this.uniforms.uCamPos;
            shader.uniforms.uGroundGrassColor = this.uniforms.uGroundGrassColor;
            shader.uniforms.uPerfScale = this.uniforms.uPerfScale;
            shader.uniforms.uCullScale = this.uniforms.uCullScale;

            shader.vertexShader = `
                #define MAX_WIND ${MAX_WIND}
                #define MAX_WAVE_RINGS ${MAX_WAVE_RINGS}
                uniform vec3 uWindSources[MAX_WIND];
                uniform int uWindCount;
                uniform vec4 uWaveRings[MAX_WAVE_RINGS];
                uniform int uWaveRingCount;
                uniform float uTime;
                uniform vec3 uCamPos;
                uniform float uPerfScale;
                uniform float uCullScale;
                
                // Variabili da passare al Fragment Shader
                varying float vHeight;
                varying float vColorRandom;
                varying float vBend;
                varying float vBladeShade;
                varying vec2 vGrassWXZ;
            ` + shader.vertexShader;

            shader.vertexShader = shader.vertexShader.replace(
                '#include <project_vertex>',
                `
                vec4 basePos4 = vec4( 0.0, 0.0, 0.0, 1.0 );
                #ifdef USE_INSTANCING
                    basePos4 = instanceMatrix * basePos4;
                #endif
                vec3 basePos = (modelMatrix * basePos4).xyz;

                // Scarta subito i fili d'erba fuori dall'inquadratura prima di calcolare matrici, hash e vento
                float cullX = 1400.0 * uCullScale;
                float cullZFront = 250.0 * mix(0.75, 1.0, uCullScale);
                float cullZBack = 1700.0 * uCullScale;
                if (abs(basePos.x - uCamPos.x) > cullX || basePos.z > uCamPos.z + cullZFront || basePos.z < uCamPos.z - cullZBack) {
                    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
                    return;
                }

                // Escamotage Performance/Bilanciata: ciuffi leggermente più pieni per compensare la densità ridotta (1.0 esatto in Ultra)
                vec3 scaledGrassPos = transformed;
                if (uPerfScale > 1.001) {
                    scaledGrassPos.xz *= uPerfScale;
                    scaledGrassPos.y *= (1.0 + (uPerfScale - 1.0) * 0.35);
                }
                vec4 worldPos = vec4( scaledGrassPos, 1.0 );
                #ifdef USE_INSTANCING
                    worldPos = instanceMatrix * worldPos;
                #endif
                worldPos = modelMatrix * worldPos; 

                float heightFactor = clamp(position.y / 14.5, 0.0, 1.0);
                
                // Inviamo i dati al Fragment Shader per colorare
                vHeight = heightFactor;
                // Genera un valore pseudo-casuale (da 0.0 a 1.0) basato sulle coordinate nel mondo
                vColorRandom = fract(sin(dot(basePos.xz, vec2(12.9898, 78.233))) * 43758.5453);

                vec2 windDir = vec2(0.0);
                vec2 interactDir = vec2(0.0);
                {
                    // 1. Vento ambientale morbido (onda singola leggera in Performance)
                    float windWave = (uPerfScale > 1.15)
                        ? sin(uTime * 2.6 + basePos.x * 0.015 + basePos.z * 0.015) * 0.85
                        : (sin(uTime * 3.0 + basePos.x * 0.015 + basePos.z * 0.015) * cos(uTime * 1.5 + basePos.x * 0.01 - basePos.z * 0.01));
                    windDir = vec2(windWave * 6.0, windWave * 4.0);

// 2. Interazioni localizzate e organiche: raggio stretto sui proiettili, bordo irregolare e risposta indipendente per singolo filo
                    float tuftRand2 = fract(vColorRandom * 17.31 + dot(basePos.xz, vec2(0.037, 0.053)));
                    float bladeId = step(0.3, position.x);
                    float bladeSign = bladeId * 2.0 - 1.0;
                    vBladeShade = mix(0.86, 1.08, bladeId);
                    float wakeEnergy = 0.0;

                    for(int i = 0; i < MAX_WIND; i++) {
                        if (i >= uWindCount) break;
                        
                        vec3 windData = uWindSources[i];
                        vec2 dir = basePos.xz - vec2(windData.x, windData.z);
                        float distSq = dot(dir, dir);
                        
                        // Raggio proporzionale alla sorgente (stretto ~85-100 sui proiettili, ampio ~145 su Dash/esplosioni) con bordo irregolare per ciuffo
                        float wRad = clamp(64.0 + windData.y * 20.0, 72.0, 156.0) * (0.76 + 0.48 * tuftRand2);
                        if(distSq < wRad * wRad) {
                            float dist = sqrt(distSq);
                            float falloff = 1.0 - (dist / wRad);
                            float smoothF = falloff * falloff * (3.0 - 2.0 * falloff);
                            vec2 softDir = dir * inversesqrt(distSq + 420.0);
                            float push = smoothF * 32.0 * windData.y;
                            interactDir += softDir * push;
                            wakeEnergy += smoothF * windData.y;
                        }
                    }

                    // 3. Onde espansive dei Totem / Obelischi / Impulsi sul terreno
                    for(int w = 0; w < MAX_WAVE_RINGS; w++) {
                        if (w >= uWaveRingCount) break;
                        vec4 wr = uWaveRings[w];
                        vec2 wDir = basePos.xz - wr.xy;
                        float wDistSq = dot(wDir, wDir);
                        if (wDistSq > 0.1 && wDistSq < 260100.0) {
                            float wInvD = inversesqrt(wDistSq);
                            float wDist = wDistSq * wInvD;
                            float band = 1.0 - clamp(abs(wDist - wr.z) * 0.020, 0.0, 1.0);
                            if (band > 0.0) {
                                float sb = band * band * (3.0 - 2.0 * band);
                                interactDir += (wDir * wInvD) * (sb * wr.w * 38.0);
                                wakeEnergy += sb * wr.w * 0.8;
                            }
                        }
                    }

                    // Deviazione angolare, rigidezza e fruscio indipendenti SOLO sui ciuffi sfiorati (costo 0 sui ciuffi a riposo!)
                    if (wakeEnergy > 0.001) {
                        float twistAng = (vColorRandom - 0.5) * 0.88 + bladeSign * 0.24;
                        float ct = cos(twistAng);
                        float st = sin(twistAng);
                        vec2 twistedDir = vec2(interactDir.x * ct - interactDir.y * st, interactDir.x * st + interactDir.y * ct);
                        float bladeFlex = (0.56 + 0.86 * tuftRand2) * (0.84 + 0.32 * bladeId);
                        float flutter = sin(uTime * (11.5 + vColorRandom * 8.5) + tuftRand2 * 6.28318 + bladeSign * 1.7);
                        vec2 perpDir = vec2(-twistedDir.y, twistedDir.x);
                        interactDir = twistedDir * bladeFlex + perpDir * (flutter * 0.24 * clamp(wakeEnergy, 0.0, 1.2));
                    }
                }

                vBend = clamp(dot(interactDir, interactDir) * 0.0018, 0.0, 1.0);
                vec2 totalForce = windDir + interactDir;
                // Saturazione morbida iperbolica C-infinito: curva elastica sempre fluida
                float fLenSq = dot(totalForce, totalForce);
                totalForce *= (28.0 * inversesqrt(784.0 + fLenSq));
                float bendFactor = heightFactor * (0.58 + 0.42 * heightFactor);
                vec2 disp = totalForce * (0.56 * bendFactor);
                float yDrop = dot(disp, disp) * 0.030;
                vec3 bentVector = (worldPos.xyz - basePos) + vec3(disp.x, -yDrop, disp.y);
                /*
                
                vec3 axis = vec3(1.0, 0.0, 0.0); 
                if (forceMag > 0.001) {
                    axis = normalize(vec3(totalForce.y, 0.0, -totalForce.x));
                }
                
                float maxAngle = min(forceMag * 0.04, 1.5); 
                float currentAngle = maxAngle * heightFactor; 
                
                float c = cos(currentAngle);
                float s = sin(currentAngle);
                vec3 v = worldPos.xyz - basePos; 
                
                vec3 cross_axis_v = cross(axis, v);
                float dot_axis_v = dot(axis, v);
                */
                
                vec4 finalWorldPos = vec4(basePos + bentVector, 1.0);
                vGrassWXZ = finalWorldPos.xz;
                vec4 mvPosition = viewMatrix * finalWorldPos;
                gl_Position = projectionMatrix * mvPosition;
                `
            );

            shader.fragmentShader = `
                uniform float uTime;
                uniform vec3 uGroundGrassColor;
                varying float vHeight;
                varying float vColorRandom;
                varying float vBend;
                varying float vBladeShade;
                varying vec2 vGrassWXZ;
            ` + shader.fragmentShader;

            shader.fragmentShader = shader.fragmentShader.replace(
                '#include <color_fragment>',
                `
                #include <color_fragment>

                // Variazione cromatica organica in world-space (prati più caldi/soleggiati vs zone muschiose più fresche, condivisa con le chiome)
                float meadowPatch = 0.5 + 0.5 * sin(vGrassWXZ.x * 0.011 + cos(vGrassWXZ.y * 0.009) * 1.4);
                float dapple = 0.5 + 0.5 * sin(vGrassWXZ.x * 0.042 + uTime * 0.55) * cos(vGrassWXZ.y * 0.042 - uTime * 0.38);

                // Radice ancorata 1:1 al colore reale della texture del terreno sottostante
                vec3 rootCol = uGroundGrassColor * mix(0.86, 1.08, vColorRandom);

                // Corpo vivo del filo e punte soleggiate eleganti (ricchezza e profondità senza effetto "verniciato" né piatto)
                vec3 midCol = diffuseColor.rgb * mix(vec3(0.90, 0.98, 0.92), vec3(1.12, 1.08, 0.88), meadowPatch * 0.62);
                vec3 tipCol = midCol * mix(vec3(1.10, 1.14, 1.06), vec3(1.26, 1.21, 0.94), clamp(vColorRandom * 0.55 + meadowPatch * 0.35, 0.0, 1.0));

                // Sfumatura elegante dalla base (terreno) fino alle punte con micro-profondità tra i due fili del ciuffo
                float hS = smoothstep(0.06, 0.96, vHeight);
                float hCurve = hS * (0.45 + 0.55 * hS);
                vec3 finalGrassColor = mix(rootCol, midCol, smoothstep(0.0, 0.68, hCurve));
                finalGrassColor = mix(finalGrassColor, tipCol, smoothstep(0.38, 1.0, hCurve));

                // Contrasto volumetrico leggero tra filo anteriore e posteriore del ciuffo + luce solare filtrata
                float bladeDepth = mix(1.0, vBladeShade, smoothstep(0.15, 0.85, hS));
                float sunSheen = (0.04 + 0.14 * dapple + vBend * 0.18) * hCurve;
                finalGrassColor *= bladeDepth * (0.94 + sunSheen);

                float maxGrassLuma = max(finalGrassColor.r, max(finalGrassColor.g, finalGrassColor.b));
                if (maxGrassLuma > 0.66) {
                    finalGrassColor *= (0.66 + 0.12 * smoothstep(0.66, 1.15, maxGrassLuma)) / maxGrassLuma;
                }

                diffuseColor.rgb = finalGrassColor;
                `
            );
        };
    }
};
function createDarkTreeGeometry() {
    try {
        const geometries = [];
        window.GLOBAL_TREE_ANCHORS = [];

        function buildBranch(startPoint, direction, length, radiusBase, radiusTip, depth) {
            if (depth <= 0) return;

            const radialSegments = depth === 3 ? 5 : 4;
            radiusTip = Math.max(0.01, radiusTip);
            radiusBase = Math.max(0.01, radiusBase);

            const geo = new THREE.CylinderGeometry(radiusTip, radiusBase, length, radialSegments, 3, true);
            geo.translate(0, length / 2, 0);

            const pos = geo.attributes.position;
            for (let i = 0; i < pos.count; i++) {
                let ly = pos.getY(i);
                let hRatio = ly / length;
                if (hRatio > 0.1) {
                    let offset = Math.sin(hRatio * Math.PI) * (1.5 / depth);
                    let twistX = Math.sin(ly * 12.9898) > 0 ? 1 : -0.5;
                    let twistZ = Math.cos(ly * 78.233) > 0 ? -1 : 0.5;
                    pos.setX(i, pos.getX(i) + offset * twistX);
                    pos.setZ(i, pos.getZ(i) + offset * twistZ);
                }
            }

            const axis = new THREE.Vector3(0, 1, 0);
            const quaternion = new THREE.Quaternion();
            if (direction.y < -0.999) {
                quaternion.setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI);
            } else {
                quaternion.setFromUnitVectors(axis, direction);
            }

            // ---> LA MAGIA È QUI: Creiamo la matrice senza usare applyQuaternion
            const rotationMatrix = new THREE.Matrix4().makeRotationFromQuaternion(quaternion);
            geo.applyMatrix4(rotationMatrix);

            geo.translate(startPoint.x, startPoint.y, startPoint.z);
            geo.clearGroups();

            geometries.push(geo);

            const endPoint = startPoint.clone().add(direction.clone().multiplyScalar(length));
            if (depth === 2) {
                window.GLOBAL_TREE_ANCHORS.push({
                    x: endPoint.x, y: endPoint.y, z: endPoint.z,
                    radius: 5.2, seed: window.GLOBAL_TREE_ANCHORS.length * 0.173
                });
            } else if (depth === 1) {
                const midPoint = startPoint.clone().addScaledVector(direction, length * 0.52);
                window.GLOBAL_TREE_ANCHORS.push({
                    x: midPoint.x, y: midPoint.y, z: midPoint.z,
                    radius: 4.6, seed: window.GLOBAL_TREE_ANCHORS.length * 0.173
                });
                window.GLOBAL_TREE_ANCHORS.push({
                    x: endPoint.x, y: endPoint.y, z: endPoint.z,
                    radius: 5.8, seed: window.GLOBAL_TREE_ANCHORS.length * 0.173
                });
            }

            if (depth > 1) {
                const numBranches = depth === 3 ? 3 : 2;

                for (let i = 0; i < numBranches; i++) {
                    const branchDir = direction.clone();
                    const spread = 0.65 + (3 - depth) * 0.38;

                    const angle = (Math.PI * 2 / numBranches) * i + MathUtils.randomRange(-0.35, 0.35);
                    branchDir.x += Math.cos(angle) * spread;
                    branchDir.z += Math.sin(angle) * spread;
                    branchDir.y += MathUtils.randomRange(0.25, 0.58);
                    branchDir.normalize();

                    const newLength = length * MathUtils.randomRange(0.68, 0.84);
                    const newRadiusBase = radiusTip * 0.9;
                    const newRadiusTip = depth === 2 ? 0.08 : radiusTip * 0.45;

                    buildBranch(endPoint, branchDir, newLength, newRadiusBase, newRadiusTip, depth - 1);
                }
            }
        }

        const startPos = new THREE.Vector3(0, 0, 0);
        const startDir = new THREE.Vector3(MathUtils.randomRange(-0.10, 0.10), 1, MathUtils.randomRange(-0.10, 0.10)).normalize();

        buildBranch(startPos, startDir, 22, 1.8, 1.2, 3);

        let merged = THREE.BufferGeometryUtils.mergeBufferGeometries(geometries, false);
        if (!merged) throw new Error("Merge nullo.");

        merged.computeVertexNormals();
        const tPos = merged.attributes.position;
        const tCols = new Float32Array(tPos.count * 3);
        for (let i = 0; i < tPos.count; i++) {
            const vx = tPos.getX(i), vy = tPos.getY(i), vz = tPos.getZ(i);
            const hNorm = Math.max(0, Math.min(1, vy / 42.0));
            const radOut = Math.min(1.0, Math.hypot(vx, vz) / 14.0);
            const baseAo = 0.44 + 0.56 * Math.pow(hNorm, 0.65);
            const branchLift = radOut * 0.14 * hNorm;
            const shade = Math.min(1.06, baseAo + branchLift);
            tCols[i * 3] = shade;
            tCols[i * 3 + 1] = shade * 0.99;
            tCols[i * 3 + 2] = shade * 0.97;
        }
        merged.setAttribute('color', new THREE.BufferAttribute(tCols, 3));
        return merged;

    } catch(e) {
        console.warn("Costruzione albero frattale fallita. È stato attivato l'albero di emergenza.", e);
        window.GLOBAL_TREE_ANCHORS = [
            { x: 0, y: 24, z: 0, radius: 6.5, seed: 0.1 },
            { x: -5, y: 20, z: 4, radius: 5.0, seed: 0.4 },
            { x: 5, y: 20, z: -4, radius: 5.0, seed: 0.7 }
        ];
        let safeGeo = new THREE.ConeGeometry(2, 20, 5);
        safeGeo.translate(0, 10, 0);
        const sPos = safeGeo.attributes.position;
        const sCols = new Float32Array(sPos.count * 3);
        for (let i = 0; i < sPos.count; i++) {
            const shade = 0.48 + 0.52 * Math.max(0, Math.min(1, sPos.getY(i) / 20.0));
            sCols[i * 3] = shade; sCols[i * 3 + 1] = shade; sCols[i * 3 + 2] = shade;
        }
        safeGeo.setAttribute('color', new THREE.BufferAttribute(sCols, 3));
        return safeGeo;
    }
}

const TreeCanopySystem = {
    geo: null,
    mat: null,
    leafTex: null,

    createLeafAtlas() {
        if (this.leafTex) return this.leafTex;
        const size = 256;
        const c = document.createElement('canvas');
        c.width = size;
        c.height = size;
        const ctx = c.getContext('2d');
        ctx.clearRect(0, 0, size, size);

        // Generatore deterministico per una rosetta botanica pittorica ricca, mai spigolosa
        let seed = 42719;
        const rand = () => { seed = (seed * 1664525 + 1013904223) | 0; return ((seed >>> 0) / 4294967296); };
        const cx = size * 0.5, cy = size * 0.5;

        const drawLeaf = (x, y, ang, len, wid, lumaBase, lumaTip, warmTint, withVein) => {
            ctx.save();
            ctx.translate(x, y);
            ctx.rotate(ang);

            // Leggera ombra sottostante (solo sopra foglie già dipinte: mai bordo nero sullo sfondo trasparente!)
            ctx.globalCompositeOperation = 'source-atop';
            ctx.fillStyle = 'rgba(18, 22, 20, 0.30)';
            ctx.beginPath();
            ctx.moveTo(-len * 0.14, 1.8);
            ctx.bezierCurveTo(len * 0.16, -wid * 0.96 + 1.8, len * 0.72, -wid * 0.80 + 1.8, len + 1.0, 1.8);
            ctx.bezierCurveTo(len * 0.72, wid * 0.80 + 1.8, len * 0.16, wid * 0.96 + 1.8, -len * 0.14, 1.8);
            ctx.closePath();
            ctx.fill();
            ctx.globalCompositeOperation = 'source-over';

            const grad = ctx.createLinearGradient(-len * 0.1, -wid * 0.4, len, wid * 0.3);
            const r0 = Math.min(255, Math.round(lumaBase * (1.0 + warmTint * 0.04)));
            const g0 = Math.min(255, Math.round(lumaBase * (1.0 + warmTint * 0.02)));
            const b0 = Math.min(255, Math.round(lumaBase * (1.0 - warmTint * 0.06)));
            const r1 = Math.min(255, Math.round(lumaTip * (1.0 + warmTint * 0.06)));
            const g1 = Math.min(255, Math.round(lumaTip * (1.0 + warmTint * 0.04)));
            const b1 = Math.min(255, Math.round(lumaTip * (1.0 - warmTint * 0.08)));
            grad.addColorStop(0.0, `rgb(${r0},${g0},${b0})`);
            grad.addColorStop(0.55, `rgb(${Math.round((r0 + r1) * 0.52)},${Math.round((g0 + g1) * 0.52)},${Math.round((b0 + b1) * 0.50)})`);
            grad.addColorStop(1.0, `rgb(${r1},${g1},${b1})`);

            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.moveTo(-len * 0.16, 0);
            ctx.bezierCurveTo(len * 0.18, -wid, len * 0.74, -wid * 0.82, len, 0);
            ctx.bezierCurveTo(len * 0.74, wid * 0.82, len * 0.18, wid, -len * 0.16, 0);
            ctx.closePath();
            ctx.fill();

            if (withVein) {
                ctx.strokeStyle = 'rgba(255, 255, 245, 0.28)';
                ctx.lineWidth = Math.max(1.0, wid * 0.10);
                ctx.lineCap = 'round';
                ctx.beginPath();
                ctx.moveTo(len * 0.04, 0);
                ctx.lineTo(len * 0.80, 0);
                ctx.stroke();
            }
            ctx.restore();
        };

        // Pass 1: Cuore denso in ombra (impedisce fori trasparenti al centro della fronda e crea profondità)
        for (let i = 0; i < 16; i++) {
            const ang = (i / 16) * Math.PI * 2 + (rand() - 0.5) * 0.35;
            const dist = 10 + rand() * 34;
            const lx = cx + Math.cos(ang) * dist;
            const ly = cy + Math.sin(ang) * dist;
            drawLeaf(lx, ly, ang + (rand() - 0.5) * 0.45, 36 + rand() * 18, 17 + rand() * 7, 118 + rand() * 20, 152 + rand() * 22, -0.4, false);
        }

        // Pass 2: Strato intermedio ricco di foglie ovali sovrapposte a spirale aurea
        for (let i = 0; i < 26; i++) {
            const frac = i / 26;
            const ang = i * 2.39996 + (rand() - 0.5) * 0.25;
            const dist = 20 + frac * 54 + (rand() - 0.5) * 8;
            const lx = cx + Math.cos(ang) * dist;
            const ly = cy + Math.sin(ang) * dist;
            const len = 38 + (1.0 - frac * 0.22) * 18 + rand() * 10;
            const wid = 16 + rand() * 7;
            drawLeaf(lx, ly, ang + (rand() - 0.5) * 0.35, len, wid, 158 + rand() * 24, 212 + rand() * 26, (rand() - 0.35), false);
        }

        // Pass 3: Foglie esterne e superiori baciate dalla luce per silhouette frastagliata naturale
        for (let i = 0; i < 18; i++) {
            const ang = (i / 18) * Math.PI * 2 + 0.17 + (rand() - 0.5) * 0.28;
            const dist = 34 + rand() * 44;
            const lx = cx + Math.cos(ang) * dist;
            const ly = cy + Math.sin(ang) * dist;
            const len = 36 + rand() * 18;
            const wid = 14 + rand() * 6;
            drawLeaf(lx, ly, ang + (rand() - 0.5) * 0.30, len, wid, 192 + rand() * 24, 244 + rand() * 11, 0.65, true);
        }

        // Ciuffo centrale luminoso finale
        for (let i = 0; i < 6; i++) {
            const ang = (i / 6) * Math.PI * 2 + rand() * 0.4;
            const lx = cx + Math.cos(ang) * (6 + rand() * 14);
            const ly = cy + Math.sin(ang) * (6 + rand() * 14);
            drawLeaf(lx, ly, ang, 30 + rand() * 10, 14 + rand() * 4, 184, 240, 0.5, true);
        }

        const tex = new THREE.CanvasTexture(c);
        tex.encoding = THREE.sRGBEncoding;
        tex.anisotropy = 4;
        tex.generateMipmaps = true;
        tex.minFilter = THREE.LinearMipmapLinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.needsUpdate = true;
        tex._isGlobalCached = true;
        this.leafTex = tex;
        return tex;
    },

    init() {
        if (this.geo) return;
        if (!window.GLOBAL_TREE_GEO) window.GLOBAL_TREE_GEO = createDarkTreeGeometry();

        const leafTex = this.createLeafAtlas();

        const anchors = (window.GLOBAL_TREE_ANCHORS && window.GLOBAL_TREE_ANCHORS.length > 0)
            ? window.GLOBAL_TREE_ANCHORS
            : [{ x: 0, y: 28, z: 0, radius: 7.0, seed: 0.1 }];

        // Centro complessivo della chioma per il normal-transfer sferico (ombreggiatura morbida e volumetrica da RPG AAA)
        let crownCX = 0, crownCY = 0, crownCZ = 0;
        for (let a = 0; a < anchors.length; a++) {
            crownCX += anchors[a].x;
            crownCY += anchors[a].y;
            crownCZ += anchors[a].z;
        }
        crownCX /= anchors.length;
        crownCY = (crownCY / anchors.length) - 3.2;
        crownCZ /= anchors.length;

        const posArr = [];
        const normArr = [];
        const uvArr = [];
        const dataArr = []; // vec3(tipFactor 0..1, clusterSeed 0..1, anchorY)
        const indices = [];
        let vOffset = 0;

        function pushVert(px, py, pz, ax, ay, az, u, v, tipF, cSeed, anchorY) {
            posArr.push(px, py, pz);
            // Normal-transfer morbido (70% cupola globale chioma + 30% sfera locale ramo): elimina sfaccettature rigide!
            let gx = px - crownCX, gy = (py - crownCY) * 1.15 + 5.2, gz = pz - crownCZ;
            const gLen = Math.hypot(gx, gy, gz) || 1.0;
            gx /= gLen; gy /= gLen; gz /= gLen;

            let lx = px - ax, ly = (py - ay) * 1.15 + 2.4, lz = pz - az;
            const lLen = Math.hypot(lx, ly, lz) || 1.0;
            lx /= lLen; ly /= lLen; lz /= lLen;

            let nx = gx * 0.70 + lx * 0.30;
            let ny = gy * 0.70 + ly * 0.30;
            let nz = gz * 0.70 + lz * 0.30;
            const nLen = Math.hypot(nx, ny, nz) || 1.0;
            normArr.push(nx / nLen, ny / nLen, nz / nLen);
            uvArr.push(u, v);
            dataArr.push(tipF, cSeed, anchorY);
            return vOffset++;
        }

        const addLeafFan = (cx, cy, cz, dirX, dirY, dirZ, cardR, spin, ax, ay, az, tipCenter, tipRim, fSeed, anchorY) => {
            // Base ortonormale attorno alla direzione di apertura del grappolo fogliare
            const dLen = Math.hypot(dirX, dirY, dirZ) || 1.0;
            const nx = dirX / dLen, ny = dirY / dLen, nz = dirZ / dLen;
            let ux = -nz, uy = 0.0, uz = nx;
            let uLen = Math.hypot(ux, uz);
            if (uLen < 0.05) { ux = 1.0; uy = 0.0; uz = 0.0; uLen = 1.0; }
            ux /= uLen; uz /= uLen;
            const vx = ny * uz - nz * uy;
            const vy = nz * ux - nx * uz;
            const vz = nx * uy - ny * ux;

            const cs = Math.cos(spin), sn = Math.sin(spin);
            const rx = ux * cs + vx * sn, ry = uy * cs + vy * sn, rz = uz * cs + vz * sn;
            const bx = -ux * sn + vx * cs, by = -uy * sn + vy * cs, bz = -uz * sn + vz * cs;

            // Leggera bombatura 3D (cupola) così il ciuffo fogliare non sembra mai un foglio piatto
            const lift = cardR * 0.25;
            const vc = pushVert(cx + nx * lift, cy + ny * lift, cz + nz * lift, ax, ay, az, 0.5, 0.5, tipCenter, fSeed, anchorY);
            const v0 = pushVert(cx - rx * cardR - bx * cardR, cy - ry * cardR - by * cardR, cz - rz * cardR - bz * cardR, ax, ay, az, 0.0, 0.0, tipRim, fSeed, anchorY);
            const v1 = pushVert(cx + rx * cardR - bx * cardR, cy + ry * cardR - by * cardR, cz + rz * cardR - bz * cardR, ax, ay, az, 1.0, 0.0, tipRim, fSeed, anchorY);
            const v2 = pushVert(cx + rx * cardR + bx * cardR, cy + ry * cardR + by * cardR, cz + rz * cardR + bz * cardR, ax, ay, az, 1.0, 1.0, tipRim, fSeed, anchorY);
            const v3 = pushVert(cx - rx * cardR + bx * cardR, cy - ry * cardR + by * cardR, cz - rz * cardR + bz * cardR, ax, ay, az, 0.0, 1.0, tipRim, fSeed, anchorY);

            indices.push(vc, v0, v1);
            indices.push(vc, v1, v2);
            indices.push(vc, v2, v3);
            indices.push(vc, v3, v0);
        };

        for (let a = 0; a < anchors.length; a++) {
            const anc = anchors[a];
            const ax = anc.x, ay = anc.y, az = anc.z;
            const R = anc.radius;
            const cSeed = (anc.seed % 1.0 + 1.0) % 1.0;

            // 1. Nucleo fogliare interno morbido (6 lati, UV mappate nel cuore opaco della texture -> volume pieno, zero buchi)
            const segs = 6;
            const vTop = pushVert(ax, ay + R * 0.54, az, ax, ay, az, 0.50, 0.50, 0.36, cSeed, ay);
            const midRing = [];
            const botRing = [];

            for (let s = 0; s < segs; s++) {
                const ang = (Math.PI * 2 / segs) * s + cSeed * 6.28318;
                const ca = Math.cos(ang), sa = Math.sin(ang);
                const rMid = R * (0.74 + 0.08 * Math.sin(s * 2.1 + cSeed * 10.0));
                midRing.push(pushVert(
                    ax + ca * rMid, ay + R * 0.08, az + sa * rMid,
                    ax, ay, az,
                    0.50 + ca * 0.16, 0.50 + sa * 0.16,
                    0.26, cSeed, ay
                ));
                const angBot = ang + Math.PI / segs;
                const cb = Math.cos(angBot), sb = Math.sin(angBot);
                const rBot = R * 0.46;
                botRing.push(pushVert(
                    ax + cb * rBot, ay - R * 0.32, az + sb * rBot,
                    ax, ay, az,
                    0.50 + cb * 0.12, 0.50 + sb * 0.12,
                    0.10, cSeed, ay
                ));
            }

            for (let s = 0; s < segs; s++) {
                const next = (s + 1) % segs;
                // Winding antiorario verso l'esterno (evita che il nucleo interno risulti rovesciato / backface)
                indices.push(vTop, midRing[next], midRing[s]);
                indices.push(midRing[s], midRing[next], botRing[s]);
                indices.push(botRing[s], midRing[next], botRing[next]);
            }

            // 2. Fascia esterna di fronde (6 rosette fogliari bombate ad ombrello -> silhouette morbida e rigogliosa)
            const outerFans = 6;
            for (let t = 0; t < outerFans; t++) {
                const fSeed = (cSeed + (t + 1) * 0.137) % 1.0;
                const theta = (Math.PI * 2 / outerFans) * t + cSeed * 6.28318 + (fSeed - 0.5) * 0.36;
                const ct = Math.cos(theta), st = Math.sin(theta);
                const dist = R * (0.56 + 0.22 * fSeed);
                const elev = -0.06 + 0.34 * ((t & 1) ? 0.85 : 0.25);

                const cx = ax + ct * dist;
                const cy = ay + elev * R * 0.55;
                const cz = az + st * dist;
                const cardR = R * (0.94 + 0.22 * ((fSeed * 1.73) % 1.0));
                const spin = fSeed * 6.28318;

                // Leggermente inclinate verso l'alto e l'esterno per catturare luce zenitale dalla camera top-down
                addLeafFan(cx, cy, cz, ct * 0.55, 0.82, st * 0.55, cardR, spin, ax, ay, az, 0.52, 0.94, fSeed, ay);
            }

            // 3. Corona superiore luminosa (5 grappoli fogliari bombati che completano la volta dell'albero)
            const topFans = 5;
            for (let t = 0; t < topFans; t++) {
                const fSeed = (cSeed + (t + 7) * 0.179) % 1.0;
                const theta = (Math.PI * 2 / topFans) * t + cSeed * 4.12 + 0.55;
                const ct = Math.cos(theta), st = Math.sin(theta);
                const dist = R * (0.20 + 0.32 * fSeed);

                const cx = ax + ct * dist;
                const cy = ay + R * (0.40 + 0.28 * fSeed);
                const cz = az + st * dist;
                const cardR = R * (0.82 + 0.20 * ((fSeed * 1.41) % 1.0));
                const spin = fSeed * 6.28318;

                addLeafFan(cx, cy, cz, ct * 0.24, 0.97, st * 0.24, cardR, spin, ax, ay, az, 0.68, 1.0, fSeed, ay);
            }
        }

        this.geo = new THREE.BufferGeometry();
        this.geo.setAttribute('position', new THREE.Float32BufferAttribute(posArr, 3));
        this.geo.setAttribute('normal', new THREE.Float32BufferAttribute(normArr, 3));
        this.geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvArr, 2));
        this.geo.setAttribute('aCanopyData', new THREE.Float32BufferAttribute(dataArr, 3));
        this.geo.setIndex(indices);
        this.geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 999999);
        this.geo._isGlobalCached = true;

        this.mat = new THREE.MeshLambertMaterial({
            color: 0x264c1a,
            emissive: 0x030802,
            map: leafTex,
            alphaTest: 0.36,
            side: THREE.DoubleSide
        });
        this.mat._isGlobalCached = true;
        this.mat.customProgramCacheKey = () => 'interactive_tree_canopy_v14';

        this.mat.onBeforeCompile = (shader) => {

            shader.uniforms.uTime = InteractiveGrassSystem.uniforms.uTime;
            shader.uniforms.uCamPos = InteractiveGrassSystem.uniforms.uCamPos;
            shader.uniforms.uCullScale = InteractiveGrassSystem.uniforms.uCullScale;

            shader.vertexShader = `
                uniform float uTime;
                uniform vec3 uCamPos;
                uniform float uCullScale;

                attribute vec3 aCanopyData;
                attribute vec3 aTreeImpulse;

                varying float vHeight;
                varying float vColorRandom;
                varying float vCanopyShade;
                varying float vCrownSun;
                varying vec2 vCanopyWXZ;
            ` + shader.vertexShader;

            shader.vertexShader = shader.vertexShader.replace(
                '#include <project_vertex>',
                `
                vec4 basePos4 = vec4( 0.0, 0.0, 0.0, 1.0 );
                #ifdef USE_INSTANCING
                    basePos4 = instanceMatrix * basePos4;
                #endif
                vec3 treeBase = (modelMatrix * basePos4).xyz;

                // 1. Frustum Culling istantaneo su GPU prima di calcolare vento e matrici
                float tcX = 1400.0 * uCullScale;
                float tcZF = 240.0 * mix(0.75, 1.0, uCullScale);
                float tcZB = 1750.0 * uCullScale;
                if (abs(treeBase.x - uCamPos.x) > tcX || treeBase.z > uCamPos.z + tcZF || treeBase.z < uCamPos.z - tcZB) {
                    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
                    return;
                }

                vec4 worldPos = vec4( transformed, 1.0 );
                vec3 wNorm = objectNormal;
                #ifdef USE_INSTANCING
                    worldPos = instanceMatrix * worldPos;
                    wNorm = mat3(instanceMatrix) * wNorm;
                #endif
                worldPos = modelMatrix * worldPos;
                wNorm = normalize(mat3(modelMatrix) * wNorm);

                float tipFactor = aCanopyData.x;
                float clusterSeed = aCanopyData.y;
                float heightRatio = clamp((aCanopyData.z - 18.0) / 28.0, 0.0, 1.0);

                vHeight = tipFactor;
                float treeRand = fract(sin(dot(treeBase.xz, vec2(12.9898, 78.233))) * 43758.5453);
                vColorRandom = fract(treeRand + clusterSeed * 0.618034);
                vCanopyShade = clamp(heightRatio * 0.45 + tipFactor * 0.55, 0.0, 1.0);
                vCrownSun = clamp(dot(wNorm, normalize(vec3(0.50, 0.78, 0.36))), 0.0, 1.0);

                // 2. Brezza ambientale ampia, fluida e ben visibile in armonia con l'erba sottostante
                float treePhase = treeRand * 6.2831853;
                float wavePos = treeBase.x * 0.0040 + treeBase.z * 0.0032;
                float gust = 0.64 + 0.36 * (0.5 + 0.5 * sin(uTime * 0.58 + wavePos * 0.75));
                float mainSway = sin(uTime * 1.55 + wavePos + treePhase * 0.35) * gust;
                float driftSway = cos(uTime * 0.96 - wavePos * 0.62 + treePhase * 0.55) * (0.45 + 0.35 * gust);
                float branchLag = sin(uTime * 2.05 + wavePos - clusterSeed * 6.28318 + treePhase * 0.25);

                vec2 ambientWind = vec2(
                    mainSway * 17.5 + driftSway * 6.5 + branchLag * 4.2,
                    mainSway * 9.5 + driftSway * 8.2 - branchLag * 3.0
                ) * (0.62 + 0.38 * heightRatio);

                // 3. Reazione elastica smorzata da fisica a molla per-albero (proiettili, dash, esplosioni, onde)
                vec2 interactDir = aTreeImpulse.xy;
                float rustle = clamp(aTreeImpulse.z, 0.0, 1.8);

                // Respiro fogliare coeso per singolo ramo/grappolo + fruscio morbido sulla scia dei proiettili
                // (fase coerente per grappolo e differenziale contenuto centro-bordo: nessuna fronda si piega o si capovolge)
                float flutterWeight = 0.45 + 0.55 * tipFactor;
                float slowBreathX = sin(uTime * 2.25 + clusterSeed * 6.28318 + treePhase * 0.4);
                float slowBreathZ = cos(uTime * 1.90 - clusterSeed * 5.0265 + treePhase * 0.4);
                float wakeFlutterX = sin(uTime * 4.10 + clusterSeed * 7.85 + aCanopyData.z * 0.14);
                float wakeFlutterZ = cos(uTime * 3.55 + clusterSeed * 6.40 + aCanopyData.z * 0.14);
                vec2 leafFlutter = (vec2(slowBreathX, slowBreathZ) * 3.0 + vec2(wakeFlutterX, wakeFlutterZ) * (rustle * 3.4)) * flutterWeight;

                float branchFlex = 1.0 + (clusterSeed - 0.5) * 0.22;
                float swayBase = 0.62 + 0.38 * heightRatio;
                float bendWeight = swayBase * (0.86 + 0.16 * tipFactor);
                vec2 rawDisp = (ambientWind + interactDir * branchFlex) * bendWeight + leafFlutter;

                // Saturazione morbida iperbolica C-infinito: escursione naturale senza mai staccare la chioma dal tronco
                float dSq = dot(rawDisp, rawDisp);
                vec2 disp = rawDisp * inversesqrt(1.0 + dSq * 0.00085);

                // Abbassamento d'arco coerente con la flessione + respiro verticale naturale delle fronde
                float yDisp = (slowBreathZ * 1.20 + wakeFlutterZ * (rustle * 1.35)) * flutterWeight - dot(disp, disp) * 0.0040;

                vec4 finalWorldPos = vec4(worldPos.xyz + vec3(disp.x, yDisp, disp.y), 1.0);
                vCanopyWXZ = finalWorldPos.xz;
                vec4 mvPosition = viewMatrix * finalWorldPos;
                gl_Position = projectionMatrix * mvPosition;
                `
            );

            shader.vertexShader = shader.vertexShader.replace(
                '#include <lights_lambert_vertex>',
                `
                #include <lights_lambert_vertex>
                #ifdef DOUBLE_SIDED
                    // Normal-transfer volumetrico: evita che i lati posteriori delle fronde ricevano normale invertita (completamente neri)
                    vLightBack = vLightFront;
                    vIndirectBack = vIndirectFront;
                #endif
                `
            );

            shader.fragmentShader = `
                uniform float uTime;
                varying float vHeight;
                varying float vColorRandom;
                varying float vCanopyShade;
                varying float vCrownSun;
                varying vec2 vCanopyWXZ;
            ` + shader.fragmentShader;

            shader.fragmentShader = shader.fragmentShader.replace(
                '#include <color_fragment>',
                `
                #include <color_fragment>
                vec3 baseAlbedo = diffuseColor.rgb;
                // Armonia cromatica world-space condivisa con l'erba sottostante + profondità pittorica a 3 toni
                float meadowPatch = 0.5 + 0.5 * sin(vCanopyWXZ.x * 0.011 + cos(vCanopyWXZ.y * 0.009) * 1.4);
                vec3 innerColor = baseAlbedo * vec3(0.42, 0.50, 0.68);
                vec3 midColor = baseAlbedo * mix(vec3(1.04, 1.12, 1.02), vec3(1.22, 1.18, 0.90), meadowPatch * 0.60);
                vec3 coolTip = baseAlbedo * vec3(1.18, 1.30, 1.16);
                vec3 warmTip = baseAlbedo * vec3(1.50, 1.44, 0.96);
                vec3 finalTip = mix(coolTip, warmTip, clamp(vColorRandom * 0.58 + meadowPatch * 0.28, 0.0, 1.0));

                float shadeT = smoothstep(0.05, 0.96, vHeight * 0.62 + vCanopyShade * 0.38);
                vec3 col = mix(innerColor, midColor, smoothstep(0.0, 0.55, shadeT));
                col = mix(col, finalTip, smoothstep(0.42, 1.0, shadeT));

                // Luce solare filtrata (dappled light) + leggera traslucenza sulle foglie esterne
                float dapple = 0.5 + 0.5 * sin(vCanopyWXZ.x * 0.042 + uTime * 0.55) * cos(vCanopyWXZ.y * 0.042 - uTime * 0.38);
                float sunLift = (0.12 + 0.24 * dapple) * vCrownSun * vCanopyShade;
                float vh = clamp(vHeight, 0.0, 1.0);
                float rimTrans = vh * vh * vCrownSun * 0.24;
                col *= (0.94 + sunLift + rimTrans);
                diffuseColor.rgb = col;
                `
            );
        };
    }
};

class GameMap {
    constructor(w, h) {
        this.width = w; this.height = h; this.grid = [];
        for(let x=0; x<w; x++) { this.grid[x] = []; for(let y=0; y<h; y++) this.grid[x][y] = 1; }
        this.mapGroup = new THREE.Group();
        this.floorMat = null;
        this.wallMat = null;
        this.fogData = [];
        this.treePositions = [];
        this.treeCanopyMesh = null;
        this.treeTrunkMesh = null;
    }

  generate(isBossFloor = false) {
        InteractiveGrassSystem.init();
        TreeCanopySystem.init();

        // FIX CPU Bounding Spheres: Diciamo a Three.js di non perdere tempo a calcolare
        // l'ingombro delle geometrie instanziate, assegnando una sfera gigante predefinita.
        if (!window.GLOBAL_GIANT_SPHERE) window.GLOBAL_GIANT_SPHERE = new THREE.Sphere(new THREE.Vector3(0,0,0), 999999);
        if (window.GLOBAL_WALL_GEO) window.GLOBAL_WALL_GEO.boundingSphere = window.GLOBAL_GIANT_SPHERE;
        if (window.GLOBAL_PIT_BOULDER_GEO) window.GLOBAL_PIT_BOULDER_GEO.boundingSphere = window.GLOBAL_GIANT_SPHERE;
        if (window.GLOBAL_DEBRIS_GEO) window.GLOBAL_DEBRIS_GEO.boundingSphere = window.GLOBAL_GIANT_SPHERE;
        if (window.GLOBAL_TREE_GEO) window.GLOBAL_TREE_GEO.boundingSphere = window.GLOBAL_GIANT_SPHERE;
        if (window.GLOBAL_BLOOD_GEO) window.GLOBAL_BLOOD_GEO.boundingSphere = window.GLOBAL_GIANT_SPHERE;

        const rooms = []; const numRooms = 15;

        for(let i=0; i<numRooms; i++) {
            let rw = MathUtils.randomInt(5, 10), rh = MathUtils.randomInt(5, 10);
            let rx = MathUtils.randomInt(1, this.width - rw - 1), ry = MathUtils.randomInt(1, this.height - rh - 1);
            let room = {x: rx, y: ry, w: rw, h: rh, center: {x: Math.floor(rx + rw/2), y: Math.floor(ry + rh/2)}}; rooms.push(room);
            for(let x=rx; x<rx+rw; x++) for(let y=ry; y<ry+rh; y++) this.grid[x][y] = 2;
            if (i > 0) this.carveCorridor(rooms[i-1].center.x, rooms[i-1].center.y, room.center.x, room.center.y);
        }

        if (!isBossFloor) {

            let validRooms = rooms.filter(r => r.w >= 6 && r.h >= 6);
            if (validRooms.length === 0) validRooms = rooms;

            for (let i = validRooms.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [validRooms[i], validRooms[j]] = [validRooms[j], validRooms[i]];
            }

            let obeliskCount = MathUtils.randomInt(1, Math.min(3, 1 + Math.floor(Game.floor / 5)));
            if (Game.floor === 1 && typeof TutorialSystem !== 'undefined' && TutorialSystem.enabled) {
                obeliskCount = Math.max(obeliskCount, 2);
            }
            obeliskCount = Math.min(obeliskCount, validRooms.length);

            for(let i = 0; i < obeliskCount; i++) {
                let r = validRooms[i];
                this.grid[r.center.x][r.center.y] = 3;
            }
        }

        if (isBossFloor) {
            let cx = Math.floor(this.width / 2); let cy = Math.floor(this.height / 2);
            for(let x = cx - 8; x <= cx + 8; x++) { for(let y = cy - 8; y <= cy + 8; y++) { if (x > 0 && x < this.width-1 && y > 0 && y < this.height-1) this.grid[x][y] = 2; } }
        }

        if (!isBossFloor) {
            let obelisks = [];
            for (let x = 0; x < this.width; x++) {
                for (let y = 0; y < this.height; y++) {
                    if (this.grid[x][y] === 3) obelisks.push({ x: x, y: y });
                }
            }

            const isPitSafe = (tx, ty) => {
                if (tx <= 1 || tx >= this.width - 2 || ty <= 1 || ty >= this.height - 2) return false;
                for (let dx = -1; dx <= 1; dx++) {
                    for (let dy = -1; dy <= 1; dy++) {
                        if (this.grid[tx + dx][ty + dy] === 1) return false;
                    }
                }
                for (let o of obelisks) {
                    if (Math.abs(tx - o.x) <= 2 && Math.abs(ty - o.y) <= 2) return false;
                }
                return true;
            };

            for (let i = 0; i < rooms.length; i++) {
                let r = rooms[i];
                if (r.w >= 6 && r.h >= 6 && Math.random() < 0.3) {
                    let cx = r.x + Math.floor(r.w / 2);
                    let cy = r.y + Math.floor(r.h / 2);
                    let radius = MathUtils.randomRange(1.8, Math.min(r.w, r.h) / 2.2);

                    for (let x = r.x + 1; x < r.x + r.w - 1; x++) {
                        for (let y = r.y + 1; y < r.y + r.h - 1; y++) {
                            let dx = x - cx, dy = y - cy;
                            let dist = Math.sqrt(dx * dx + dy * dy);
                            let noise = (Math.sin(x * 1.5) + Math.cos(y * 1.5)) * 0.8;
                            if (dist + noise < radius && this.grid[x][y] === 2 && isPitSafe(x, y)) {
                                this.grid[x][y] = 5;
                            }
                        }
                    }
                }
            }

            // Pulizia iterativa a convergenza: elimina speroni singoli, buche 1x1 e qualsiasi vertice a sella diagonale
            for (let iter = 0; iter < 4; iter++) {
                for (let x = 2; x < this.width - 2; x++) {
                    for (let y = 2; y < this.height - 2; y++) {
                        if (this.grid[x][y] === 2 && isPitSafe(x, y)) {
                            let cardPits = (this.grid[x - 1][y] === 5 ? 1 : 0) + (this.grid[x + 1][y] === 5 ? 1 : 0) +
                                           (this.grid[x][y - 1] === 5 ? 1 : 0) + (this.grid[x][y + 1] === 5 ? 1 : 0);
                            if (cardPits >= 3) this.grid[x][y] = 5;
                        }
                    }
                }
                for (let x = 1; x < this.width - 1; x++) {
                    for (let y = 1; y < this.height - 1; y++) {
                        if (this.grid[x][y] === 5) {
                            let cardPits = (this.grid[x - 1][y] === 5 ? 1 : 0) + (this.grid[x + 1][y] === 5 ? 1 : 0) +
                                           (this.grid[x][y - 1] === 5 ? 1 : 0) + (this.grid[x][y + 1] === 5 ? 1 : 0);
                            if (cardPits === 0) this.grid[x][y] = 2;
                        }
                    }
                }
                for (let x = 1; x < this.width - 2; x++) {
                    for (let y = 1; y < this.height - 2; y++) {
                        if (this.grid[x][y] === 5 && this.grid[x + 1][y + 1] === 5 && this.grid[x + 1][y] !== 5 && this.grid[x][y + 1] !== 5) {
                            if (isPitSafe(x + 1, y)) this.grid[x + 1][y] = 5;
                            else this.grid[x][y] = 2;
                        }
                        if (this.grid[x + 1][y] === 5 && this.grid[x][y + 1] === 5 && this.grid[x][y] !== 5 && this.grid[x + 1][y + 1] !== 5) {
                            if (isPitSafe(x, y)) this.grid[x][y] = 5;
                            else this.grid[x + 1][y] = 2;
                        }
                    }
                }
            }
        }

        let floorCount = 0, wallCount = 0, pillarCount = 0, pitFloorCount = 0;
        this.pitTiles = [];
        const PADDING = 8;

        for(let x = -PADDING; x < this.width + PADDING; x++) {
            for(let y = -PADDING; y < this.height + PADDING; y++) {
                if (x >= 0 && x < this.width && y >= 0 && y < this.height) {
                    if(this.grid[x][y] === 2) floorCount++;
                    else if (this.grid[x][y] === 3) { floorCount++; pillarCount++; }
                    else if (this.grid[x][y] === 5) {
                        wallCount++;
                        pitFloorCount++;
                        this.pitTiles.push({ x: x * TILE_SIZE + TILE_SIZE * 0.5, y: y * TILE_SIZE + TILE_SIZE * 0.5 });
                    }
                    else wallCount++;
                } else {
                    wallCount++;
                }
            }
        }

        const useDesktopMapMats = !AppSettings.useMobileLimits;
        if (window._mapMatDesktop !== useDesktopMapMats) {
            window._mapMatDesktop = useDesktopMapMats;
            if (window.GLOBAL_DEBRIS_MATS) { Object.values(window.GLOBAL_DEBRIS_MATS).forEach(m => { if (m && m.dispose) m.dispose(); }); window.GLOBAL_DEBRIS_MATS = null; }
            window.GLOBAL_DEBRIS_MAT = null;
            if (window.GLOBAL_BIOME_DECOR_ASSETS) { Object.values(window.GLOBAL_BIOME_DECOR_ASSETS).forEach(a => { if (a && a.geo && !a.geo._isGlobalCached && (typeof SharedGeoSet === 'undefined' || !SharedGeoSet.has(a.geo))) a.geo.dispose(); if (a && a.mat) a.mat.dispose(); }); window.GLOBAL_BIOME_DECOR_ASSETS = null; }
            if (window.GLOBAL_TREE_MAT) { window.GLOBAL_TREE_MAT.dispose(); window.GLOBAL_TREE_MAT = null; }
            if (window.GLOBAL_PIT_MATS) { Object.values(window.GLOBAL_PIT_MATS).forEach(m => { if (m && m.dispose) m.dispose(); }); window.GLOBAL_PIT_MATS = null; }
            if (window.GLOBAL_ICE_MAT) { window.GLOBAL_ICE_MAT.dispose(); window.GLOBAL_ICE_MAT = null; }
            if (window.GLOBAL_PIT_BANK_MATS) { Object.values(window.GLOBAL_PIT_BANK_MATS).forEach(m => { if (m && m.dispose) m.dispose(); }); window.GLOBAL_PIT_BANK_MATS = null; }
            if (window.GLOBAL_PIT_SKIRT_MATS) { Object.values(window.GLOBAL_PIT_SKIRT_MATS).forEach(m => { if (m && m.dispose) m.dispose(); }); window.GLOBAL_PIT_SKIRT_MATS = null; }
            if (window.GLOBAL_PIT_RIMSTONE_MATS) { Object.values(window.GLOBAL_PIT_RIMSTONE_MATS).forEach(m => { if (m && m.dispose) m.dispose(); }); window.GLOBAL_PIT_RIMSTONE_MATS = null; }
            if (window.GLOBAL_PIT_PAD_ASSETS) { Object.values(window.GLOBAL_PIT_PAD_ASSETS).forEach(a => { if (a && a.geo) a.geo.dispose(); if (a && a.mat) a.mat.dispose(); }); window.GLOBAL_PIT_PAD_ASSETS = null; }
            if (window.GLOBAL_PIT_PAD_DYNAMIC_MAT) { window.GLOBAL_PIT_PAD_DYNAMIC_MAT.dispose(); window.GLOBAL_PIT_PAD_DYNAMIC_MAT = null; }
            if (window.GLOBAL_PIT_ACCENT_ASSETS) { Object.values(window.GLOBAL_PIT_ACCENT_ASSETS).forEach(a => { if (a && a.geo) a.geo.dispose(); if (a && a.mat) a.mat.dispose(); }); window.GLOBAL_PIT_ACCENT_ASSETS = null; }
            if (window.GLOBAL_PIT_ACCENT_DYNAMIC_MAT) { window.GLOBAL_PIT_ACCENT_DYNAMIC_MAT.dispose(); window.GLOBAL_PIT_ACCENT_DYNAMIC_MAT = null; }
        }

        const grassModeMult = 1.0; // Allocata a capacità piena per scalare live tra Performance (30%), Bilanciata (68%) e Ultra (100%)
        const maxGrassClusters = Math.ceil(floorCount * (isTouchDevice ? 72 : 150) * grassModeMult);
        const interactiveGrassMesh = new THREE.InstancedMesh(InteractiveGrassSystem.geo, InteractiveGrassSystem.mat, maxGrassClusters);
        interactiveGrassMesh.receiveShadow = true;
        interactiveGrassMesh.castShadow = false;
        interactiveGrassMesh.frustumCulled = false;
        const syncCamPosUniform = function(renderer, scene, camera) {
            if (camera && !camera.isOrthographicCamera) {
                InteractiveGrassSystem.uniforms.uCamPos.value.setFromMatrixPosition(camera.matrixWorld);
            }
        };
        interactiveGrassMesh.onBeforeRender = syncCamPosUniform;
        let idxInteractiveGrass = 0; const grassPassTag = new Uint8Array(maxGrassClusters);

        const applyBoxTriplanarUV = (geo, uvScale = 0.05) => {
            const pos = geo.attributes.position;
            const nrm = geo.attributes.normal;
            if (!pos || !nrm) return;
            const uvs = new Float32Array(pos.count * 2);
            for (let i = 0; i < pos.count; i++) {
                const vx = pos.getX(i), vy = pos.getY(i), vz = pos.getZ(i);
                const ax = Math.abs(nrm.getX(i)), ay = Math.abs(nrm.getY(i)), az = Math.abs(nrm.getZ(i));
                if (ay >= ax && ay >= az) {
                    uvs[i * 2] = vx * uvScale + 0.5;
                    uvs[i * 2 + 1] = vz * uvScale + 0.5;
                } else if (ax >= ay && ax >= az) {
                    uvs[i * 2] = vz * uvScale + 0.5;
                    uvs[i * 2 + 1] = vy * uvScale + 0.5;
                } else {
                    uvs[i * 2] = vx * uvScale + 0.5;
                    uvs[i * 2 + 1] = vy * uvScale + 0.5;
                }
            }
            geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
        };
        const applyGroundAO = (geo, minShade, maxShade, topHeight, topTintHex = null, topTintAmt = 0) => {
            const pos = geo.attributes.position;
            const nrm = geo.attributes.normal;
            if (!pos) return;
            const cols = new Float32Array(pos.count * 3);
            const tintCol = topTintHex !== null ? new THREE.Color(topTintHex) : null;
            const tmpCol = new THREE.Color();
            const invH = 1.0 / Math.max(0.1, topHeight);
            for (let i = 0; i < pos.count; i++) {
                const t = Math.max(0, Math.min(1, pos.getY(i) * invH));
                const shade = minShade + (maxShade - minShade) * (t * (2.0 - t));
                tmpCol.setRGB(shade, shade, shade);
                if (tintCol && topTintAmt > 0 && nrm) {
                    const upMask = Math.max(0, nrm.getY(i)) * t;
                    tmpCol.lerp(tintCol, upMask * topTintAmt);
                }
                cols[i * 3] = tmpCol.r;
                cols[i * 3 + 1] = tmpCol.g;
                cols[i * 3 + 2] = tmpCol.b;
            }
            geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
        };

        const maxDebris = isTouchDevice ? Math.min(240, floorCount * 3) : Math.min(420, floorCount * 5);
        if (!window.GLOBAL_DEBRIS_GEO) {
            const rawRock = new THREE.DodecahedronGeometry(4.4, 0).toNonIndexed();
            const rPos = rawRock.attributes.position;
            for (let i = 0; i < rPos.count; i++) {
                const vx = rPos.getX(i), vy = rPos.getY(i), vz = rPos.getZ(i);
                const ang = Math.atan2(vz, vx);
                const hWarp = 0.90 + 0.10 * Math.sin(ang * 3.0 + vx * 0.22) + 0.06 * Math.cos(ang * 5.0 - vz * 0.18);
                const flatY = Math.max(-0.35, (vy + 2.4) * 0.56);
                rPos.setXYZ(i, vx * hWarp, flatY, vz * hWarp);
            }
            rawRock.computeVertexNormals();
            applyBoxTriplanarUV(rawRock, 0.055);
            applyGroundAO(rawRock, 0.62, 1.05, 4.2);
            rawRock.boundingSphere = window.GLOBAL_GIANT_SPHERE;
            rawRock._isGlobalCached = true;
            window.GLOBAL_DEBRIS_GEO = rawRock;
        }
        if (!window.GLOBAL_DEBRIS_MATS) {
            window.GLOBAL_DEBRIS_MATS = [0, 1, 2].map((bIdx) => {
                const v = ['', '_lava', '_ice'][bIdx];
                const rTex = (typeof Preloader !== 'undefined' && Preloader.textures && Preloader.textures['rock' + v])
                    ? Preloader.textures['rock' + v]
                    : null;
                const emHex = bIdx === 1 ? 0x160703 : (bIdx === 2 ? 0x051220 : 0x030804);
                const mat = AppSettings.useMobileLimits
                    ? new THREE.MeshLambertMaterial({ color: 0xffffff, map: rTex, emissive: emHex, vertexColors: true })
                    : new THREE.MeshStandardMaterial({ color: 0xffffff, map: rTex, emissive: emHex, roughness: 0.88, metalness: 0.08, vertexColors: true, flatShading: true });
                mat._isGlobalCached = true;
                return mat;
            });
        }
        window.GLOBAL_DEBRIS_MAT = window.GLOBAL_DEBRIS_MATS[Game.currentThemeIndex] || window.GLOBAL_DEBRIS_MATS[0];
        if (MAP_THEMES[Game.currentThemeIndex] && MAP_THEMES[Game.currentThemeIndex].debris) {
            window.GLOBAL_DEBRIS_MAT.color.setHex(MAP_THEMES[Game.currentThemeIndex].debris);
        }
        const meshDebris = new THREE.InstancedMesh(window.GLOBAL_DEBRIS_GEO, window.GLOBAL_DEBRIS_MAT, maxDebris);
        meshDebris.receiveShadow = true;
        meshDebris.castShadow = !isTouchDevice && AppSettings.isUltraPC;
        meshDebris.frustumCulled = false;
        meshDebris.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(maxDebris * 3), 3);
        let idxDebris = 0;

        const maxBiomeDecor = isTouchDevice ? Math.min(22, Math.ceil(floorCount * 0.09)) : Math.min(38, Math.ceil(floorCount * 0.15));
        if (!window.GLOBAL_BIOME_DECOR_ASSETS) {
            const prepStonePart = (geo) => {
                const ng = geo.index ? geo.toNonIndexed() : geo;
                ng.clearGroups();
                if (geo !== ng) geo.dispose();
                if (!ng.attributes.normal) ng.computeVertexNormals();
                if (!ng.attributes.uv) {
                    ng.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(ng.attributes.position.count * 2), 2));
                }
                return ng;
            };
            const sculptRockBody = (geo, seedOffset, sy = 1.0) => {
                const pos = geo.attributes.position;
                for (let i = 0; i < pos.count; i++) {
                    const vx = pos.getX(i), vy = pos.getY(i), vz = pos.getZ(i);
                    const n = 1.0 + 0.18 * Math.sin(vx * 0.25 + seedOffset) * Math.cos(vz * 0.22 - seedOffset * 0.7)
                                  + 0.10 * Math.cos(vy * 0.35 + vx * 0.16);
                    pos.setXYZ(i, vx * n, vy * sy * (0.94 + 0.08 * Math.sin(vx * 0.18 + vz * 0.18)), vz * n);
                }
                return geo;
            };
            const envKeys = ['forest', 'lava', 'ice'];
            window.GLOBAL_BIOME_DECOR_ASSETS = [0, 1, 2].map((bIdx) => {
                const envKey = 'env_' + envKeys[bIdx];
                const customGeo = (typeof UVAtlasMapper !== 'undefined' && UVAtlasMapper.getCustomPropGeometry)
                    ? UVAtlasMapper.getCustomPropGeometry(envKey, false)
                    : null;
                const customTex = (typeof getCustomModelTexture === 'function')
                    ? getCustomModelTexture('props', envKey)
                    : null;
                if (customGeo || (customTex && typeof createBiomeDecorGeometry === 'function')) {
                    const geoUse = customGeo || createBiomeDecorGeometry(bIdx, true);
                    geoUse.boundingSphere = window.GLOBAL_GIANT_SPHERE;
                    geoUse._isGlobalCached = true;
                    const texUse = customTex || ((typeof Preloader !== 'undefined' && Preloader.textures) ? Preloader.textures['rock' + ['', '_lava', '_ice'][bIdx]] : null);
                    const useTrueCol = !!customTex;
                    const mat = AppSettings.useMobileLimits
                        ? new THREE.MeshLambertMaterial({ color: useTrueCol ? 0xffffff : [0x8c9e84, 0x62524e, 0x729ec4][bIdx], map: texUse, vertexColors: false })
                        : new THREE.MeshStandardMaterial({ color: useTrueCol ? 0xffffff : [0x8c9e84, 0x62524e, 0x729ec4][bIdx], map: texUse, roughness: 0.85, metalness: 0.08, vertexColors: false });
                    mat._isGlobalCached = true;
                    return { geo: geoUse, mat };
                }

                const parts = [];
                if (bIdx === 0) {
                    // Bioma 0 (Foresta): roccia muschiosa radicata + masso di spalla scolpito (sotto y=0 per fusione col terreno)
                    const mainRock = sculptRockBody(new THREE.DodecahedronGeometry(6.8, 1), 1.3, 0.72);
                    mainRock.translate(0, 2.0, 0);
                    const sideRock = sculptRockBody(new THREE.DodecahedronGeometry(4.4, 0), 3.7, 0.65);
                    sideRock.translate(5.8, 0.8, 2.6);
                    const shoulderRock = sculptRockBody(new THREE.DodecahedronGeometry(5.4, 0), 5.2, 0.56);
                    shoulderRock.rotateY(0.55); shoulderRock.translate(-4.6, 0.9, -3.4);
                    parts.push(prepStonePart(mainRock), prepStonePart(sideRock), prepStonePart(shoulderRock));
                } else if (bIdx === 1) {
                    // Bioma 1 (Fucina Infernale): affioramento di basalto spaccato e scoria vulcanica radicata
                    const mainBasalt = sculptRockBody(new THREE.DodecahedronGeometry(6.6, 0), 2.4, 0.86);
                    mainBasalt.rotateY(0.4); mainBasalt.translate(0, 2.5, 0);
                    const ridge = sculptRockBody(new THREE.DodecahedronGeometry(4.6, 0), 5.1, 0.68);
                    ridge.translate(-5.6, 1.0, 2.8);
                    const slag = sculptRockBody(new THREE.DodecahedronGeometry(5.4, 0), 7.4, 0.56);
                    slag.rotateY(-0.48); slag.translate(4.8, 0.9, -3.2);
                    parts.push(prepStonePart(mainBasalt), prepStonePart(ridge), prepStonePart(slag));
                } else {
                    // Bioma 2 (Picchi Glaciali): masso di granito brinato + affioramento secondario innevato
                    const mainGranite = sculptRockBody(new THREE.DodecahedronGeometry(6.5, 1), 4.2, 0.76);
                    mainGranite.translate(0, 2.1, 0);
                    const driftRock = sculptRockBody(new THREE.DodecahedronGeometry(4.5, 0), 6.8, 0.62);
                    driftRock.translate(-5.2, 0.8, 3.0);
                    const frostOutcrop = sculptRockBody(new THREE.DodecahedronGeometry(5.4, 0), 8.6, 0.54);
                    frostOutcrop.rotateY(0.62); frostOutcrop.translate(4.4, 0.9, -2.6);
                    parts.push(prepStonePart(mainGranite), prepStonePart(driftRock), prepStonePart(frostOutcrop));
                }

                const geo = THREE.BufferGeometryUtils.mergeBufferGeometries(parts, false);
                parts.forEach(g => g.dispose());
                geo.translate(0, -1.5, 0);
                geo.computeVertexNormals();
                applyBoxTriplanarUV(geo, 0.045);
                applyGroundAO(geo, 0.44, 1.02, 5.8, bIdx === 0 ? 0x6f8f5c : (bIdx === 2 ? 0xbedef7 : null), bIdx === 0 ? 0.18 : (bIdx === 2 ? 0.22 : 0));
                geo.boundingSphere = window.GLOBAL_GIANT_SPHERE;
                geo._isGlobalCached = true;

                const v = ['', '_lava', '_ice'][bIdx];
                const rTex = (typeof Preloader !== 'undefined' && Preloader.textures && Preloader.textures['rock' + v])
                    ? Preloader.textures['rock' + v]
                    : null;
                const tintHex = [0x8c9e84, 0x62524e, 0x729ec4][bIdx];
                const emHex = [0x030703, 0x0a0301, 0x040e1a][bIdx];
                const mat = AppSettings.useMobileLimits
                    ? new THREE.MeshLambertMaterial({ color: tintHex, map: rTex, emissive: emHex, vertexColors: true })
                    : new THREE.MeshStandardMaterial({ color: tintHex, map: rTex, emissive: emHex, roughness: 0.86, metalness: 0.08, vertexColors: true, flatShading: true });
                mat._isGlobalCached = true;
                return { geo, mat };
            });
        }
        const activeDecorAsset = window.GLOBAL_BIOME_DECOR_ASSETS[Game.currentThemeIndex] || window.GLOBAL_BIOME_DECOR_ASSETS[0];
        const meshBiomeDecor = new THREE.InstancedMesh(activeDecorAsset.geo, activeDecorAsset.mat, maxBiomeDecor);
        meshBiomeDecor.receiveShadow = true;
        meshBiomeDecor.castShadow = false;
        meshBiomeDecor.frustumCulled = false;
        meshBiomeDecor.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(maxBiomeDecor * 3), 3);
        let idxBiomeDecor = 0;

        if (!window.GLOBAL_TREE_SHADOW_GEO) {
            window.GLOBAL_TREE_SHADOW_GEO = new THREE.PlaneGeometry(1, 1);
            window.GLOBAL_TREE_SHADOW_GEO.rotateX(-Math.PI / 2);
            window.GLOBAL_TREE_SHADOW_GEO.boundingSphere = window.GLOBAL_GIANT_SPHERE;
        }
        const meshBiomeDecorShadows = new THREE.InstancedMesh(window.GLOBAL_TREE_SHADOW_GEO, SharedMat.blobShadow, maxBiomeDecor);
        meshBiomeDecorShadows.frustumCulled = false;
        meshBiomeDecorShadows.renderOrder = -4;

        // Layer A: Decal pittorici fusi nel pavimento (atlas 2x2, 1 sola draw call per l'intera mappa)
        const maxBiomeDecals = isTouchDevice ? Math.min(72, Math.ceil(floorCount * 0.30)) : Math.min(135, Math.ceil(floorCount * 0.50));
        if (!window.GLOBAL_BIOME_DECAL_BASE_GEO) {
            const dGeo = new THREE.PlaneGeometry(1, 1);
            dGeo.rotateX(-Math.PI / 2);
            dGeo.boundingSphere = window.GLOBAL_GIANT_SPHERE;
            dGeo._isGlobalCached = true;
            window.GLOBAL_BIOME_DECAL_BASE_GEO = dGeo;
        }
        if (!window.GLOBAL_BIOME_DECAL_MATS) {
            window.GLOBAL_BIOME_DECAL_MATS = [0, 1, 2].map((bIdx) => {
                const decalTex = (typeof getBiomeDecalAtlas === 'function') ? getBiomeDecalAtlas(bIdx) : CHAR_GRUNGE_TEX;
                const mat = new THREE.MeshLambertMaterial({
                    color: [0xeef2e8, 0xf2e6e0, 0xc8e0f2][bIdx],
                    map: decalTex,
                    transparent: true,
                    opacity: 0.80,
                    depthWrite: false,
                    alphaTest: 0.02,
                    polygonOffset: true,
                    polygonOffsetFactor: -1,
                    polygonOffsetUnits: -1
                });
                mat.customProgramCacheKey = () => 'biome_decal_atlas_v2';
                mat.onBeforeCompile = (shader) => {
                    shader.uniforms.uCamPos = InteractiveGrassSystem.uniforms.uCamPos;
                    shader.vertexShader = `
                        uniform vec3 uCamPos;
                        attribute vec2 aAtlasCell;
                    ` + shader.vertexShader;
                    shader.vertexShader = shader.vertexShader.replace(
                        '#include <uv_vertex>',
                        `
                        #include <uv_vertex>
                        #ifdef USE_UV
                            vUv = aAtlasCell + vUv * 0.492 + vec2(0.004);
                        #endif
                        `
                    );
                    shader.vertexShader = shader.vertexShader.replace(
                        '#include <project_vertex>',
                        `
                        vec4 decalBase4 = vec4( 0.0, 0.0, 0.0, 1.0 );
                        #ifdef USE_INSTANCING
                            decalBase4 = instanceMatrix * decalBase4;
                        #endif
                        vec3 decalBase = (modelMatrix * decalBase4).xyz;
                        if (abs(decalBase.x - uCamPos.x) > 1400.0 || decalBase.z > uCamPos.z + 250.0 || decalBase.z < uCamPos.z - 1700.0) {
                            gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
                            return;
                        }
                        #include <project_vertex>
                        `
                    );
                };
                mat._isGlobalCached = true;
                return mat;
            });
        }
        const decalGeo = window.GLOBAL_BIOME_DECAL_BASE_GEO.clone();
        const decalCellArr = new Float32Array(maxBiomeDecals * 2);
        decalGeo.setAttribute('aAtlasCell', new THREE.InstancedBufferAttribute(decalCellArr, 2));
        const activeDecalMat = window.GLOBAL_BIOME_DECAL_MATS[Game.currentThemeIndex] || window.GLOBAL_BIOME_DECAL_MATS[0];
        const meshBiomeDecals = new THREE.InstancedMesh(decalGeo, activeDecalMat, maxBiomeDecals);
        meshBiomeDecals.receiveShadow = true;
        meshBiomeDecals.castShadow = false;
        meshBiomeDecals.frustumCulled = false;
        meshBiomeDecals.renderOrder = -5;
        meshBiomeDecals.onBeforeRender = syncCamPosUniform;
        let idxBiomeDecals = 0;

        // Layer B: Cross-card botaniche/minerali a rosetta svasata (3 piani inclinati, 6 triangoli)
        const maxBiomeFoliage = isTouchDevice ? Math.min(54, Math.ceil(floorCount * 0.24)) : Math.min(110, Math.ceil(floorCount * 0.42));
        if (!window.GLOBAL_BIOME_FOLIAGE_BASE_GEO) {
            const halfW = 13.5, y0 = -0.6, y1 = 18.5, r0 = 2.2, topLean = 8.8;
            const posArr = [];
            const nrmArr = [];
            const uvArr = [];
            for (let k = 0; k < 3; k++) {
                const ang = (Math.PI * 2 * k) / 3;
                const ca = Math.cos(ang), sa = Math.sin(ang);
                const rotY = (lx, ly, lz) => [lx * ca + lz * sa, ly, -lx * sa + lz * ca];
                const bl = rotY(-halfW, y0, r0);
                const br = rotY(halfW, y0, r0);
                const tr = rotY(halfW, y1, r0 + topLean);
                const tl = rotY(-halfW, y1, r0 + topLean);
                posArr.push(
                    bl[0], bl[1], bl[2], br[0], br[1], br[2], tr[0], tr[1], tr[2],
                    bl[0], bl[1], bl[2], tr[0], tr[1], tr[2], tl[0], tl[1], tl[2]
                );
                for (let v = 0; v < 6; v++) nrmArr.push(0, 1, 0);
                uvArr.push(0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1);
            }
            const fGeo = new THREE.BufferGeometry();
            fGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(posArr), 3));
            fGeo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nrmArr), 3));
            fGeo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uvArr), 2));
            fGeo.boundingSphere = window.GLOBAL_GIANT_SPHERE;
            fGeo._isGlobalCached = true;
            window.GLOBAL_BIOME_FOLIAGE_BASE_GEO = fGeo;
        }
        if (!window.GLOBAL_BIOME_FOLIAGE_MATS) {
            window.GLOBAL_BIOME_FOLIAGE_MATS = [0, 1, 2].map((bIdx) => {
                const folTex = (typeof getBiomeFoliageAtlas === 'function') ? getBiomeFoliageAtlas(bIdx) : CHAR_GRUNGE_TEX;
                const emFoliage = [0x010401, 0x100502, 0x061420][bIdx];
                const colFoliage = [0xeaece4, 0xf2e6de, 0xcce4f5][bIdx];
                const mat = new THREE.MeshLambertMaterial({
                    color: colFoliage,
                    emissive: emFoliage,
                    map: folTex,
                    side: THREE.DoubleSide,
                    alphaTest: 0.30
                });
                const swayVal = bIdx === 0 ? 0.68 : (bIdx === 1 ? 0.34 : 0.14);
                mat.customProgramCacheKey = () => 'biome_foliage_atlas_v5_' + bIdx;
                mat.onBeforeCompile = (shader) => {
                    shader.uniforms.uWindSources = InteractiveGrassSystem.uniforms.uWindSources;
                    shader.uniforms.uWindCount = InteractiveGrassSystem.uniforms.uWindCount;
                    shader.uniforms.uTime = InteractiveGrassSystem.uniforms.uTime;
                    shader.uniforms.uCamPos = InteractiveGrassSystem.uniforms.uCamPos;
                    shader.uniforms.uSwayAmp = { value: swayVal };

                    shader.vertexShader = `
                        #define MAX_WIND ${MAX_WIND}
                        uniform vec3 uWindSources[MAX_WIND];
                        uniform int uWindCount;
                        uniform float uTime;
                        uniform vec3 uCamPos;
                        uniform float uSwayAmp;
                        attribute vec2 aAtlasCell;
                        varying float vFoliageH;
                    ` + shader.vertexShader;

                    shader.vertexShader = shader.vertexShader.replace(
                        '#include <uv_vertex>',
                        `
                        #include <uv_vertex>
                        #ifdef USE_UV
                            vUv = aAtlasCell + vUv * 0.492 + vec2(0.004);
                        #endif
                        `
                    );

                    shader.vertexShader = shader.vertexShader.replace(
                        '#include <project_vertex>',
                        `
                        vec4 basePos4 = vec4( 0.0, 0.0, 0.0, 1.0 );
                        #ifdef USE_INSTANCING
                            basePos4 = instanceMatrix * basePos4;
                        #endif
                        vec3 basePos = (modelMatrix * basePos4).xyz;

                        if (abs(basePos.x - uCamPos.x) > 1400.0 || basePos.z > uCamPos.z + 250.0 || basePos.z < uCamPos.z - 1700.0) {
                            gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
                            return;
                        }

                        vec4 worldPos = vec4( transformed, 1.0 );
                        #ifdef USE_INSTANCING
                            worldPos = instanceMatrix * worldPos;
                        #endif
                        worldPos = modelMatrix * worldPos;

                        float heightFactor = clamp(position.y / 18.5, 0.0, 1.0);
                        vFoliageH = heightFactor;

                        float windWave = sin(uTime * 2.6 + basePos.x * 0.017 + basePos.z * 0.014) * cos(uTime * 1.3 + basePos.x * 0.011 - basePos.z * 0.012);
                        vec2 windDir = vec2(windWave * 2.4, windWave * 1.6) * uSwayAmp;
                        vec2 interactDir = vec2(0.0);
                        for (int i = 0; i < MAX_WIND; i++) {
                            if (i >= uWindCount) break;
                            vec3 windData = uWindSources[i];
                            vec2 dir = basePos.xz - vec2(windData.x, windData.z);
                            float distSq = dot(dir, dir);
                            if (distSq < 11025.0 && distSq > 0.1) {
                                float invDist = inversesqrt(distSq);
                                float dist = distSq * invDist;
                                float falloff = 1.0 - (dist * 0.0095238);
                                float srcWeight = (i == 0) ? 6.5 : 2.4;
                                interactDir += (dir * invDist) * (falloff * falloff * srcWeight * windData.y * uSwayAmp);
                            }
                        }
                        vec2 totalForce = windDir + interactDir;
                        float fLenSq = dot(totalForce, totalForce);
                        if (fLenSq > 27.04) totalForce *= (5.2 * inversesqrt(fLenSq));
                        vec2 disp = totalForce * (heightFactor * heightFactor);
                        vec3 finalWorld = worldPos.xyz + vec3(disp.x, -dot(disp, disp) * 0.018, disp.y);
                        vec4 mvPosition = viewMatrix * vec4(finalWorld, 1.0);
                        gl_Position = projectionMatrix * mvPosition;
                        `
                    );

                    shader.vertexShader = shader.vertexShader.replace(
                        '#include <lights_lambert_vertex>',
                        `
                        #include <lights_lambert_vertex>
                        #ifdef DOUBLE_SIDED
                            vLightBack = vLightFront;
                            vIndirectBack = vIndirectFront;
                        #endif
                        `
                    );

                    shader.fragmentShader = `
                        varying float vFoliageH;
                    ` + shader.fragmentShader;
                    shader.fragmentShader = shader.fragmentShader.replace(
                        '#include <map_fragment>',
                        `
                        #include <map_fragment>
                        diffuseColor.rgb *= mix(0.74, 1.00, smoothstep(0.0, 0.88, clamp(vFoliageH, 0.0, 1.0)));
                        `
                    );
                };
                mat._isGlobalCached = true;
                return mat;
            });
        }
        const foliageGeo = window.GLOBAL_BIOME_FOLIAGE_BASE_GEO.clone();
        const foliageCellArr = new Float32Array(maxBiomeFoliage * 2);
        foliageGeo.setAttribute('aAtlasCell', new THREE.InstancedBufferAttribute(foliageCellArr, 2));
        const activeFoliageMat = window.GLOBAL_BIOME_FOLIAGE_MATS[Game.currentThemeIndex] || window.GLOBAL_BIOME_FOLIAGE_MATS[0];
        const meshBiomeFoliage = new THREE.InstancedMesh(foliageGeo, activeFoliageMat, maxBiomeFoliage);
        meshBiomeFoliage.receiveShadow = true;
        meshBiomeFoliage.castShadow = false;
        meshBiomeFoliage.frustumCulled = false;
        meshBiomeFoliage.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(maxBiomeFoliage * 3), 3);
        meshBiomeFoliage.onBeforeRender = syncCamPosUniform;
        let idxBiomeFoliage = 0;

        const maxTrees = floorCount * (AppSettings.useMobileLimits ? 1 : 2);
        if (!window.GLOBAL_TREE_GEO) window.GLOBAL_TREE_GEO = createDarkTreeGeometry();
        if (!window.GLOBAL_TREE_MAT) {
            const barkTex = (typeof Preloader !== 'undefined' && Preloader.textures && Preloader.textures.treeBark) ? Preloader.textures.treeBark : null;
            window.GLOBAL_TREE_MAT = AppSettings.useMobileLimits
                ? new THREE.MeshLambertMaterial({ color: 0x5c4938, emissive: 0x020101, map: barkTex, vertexColors: true })
                : new THREE.MeshStandardMaterial({ color: 0x5c4938, emissive: 0x020101, roughness: 0.9, map: barkTex, vertexColors: true });
        }
        const meshTrees = new THREE.InstancedMesh(window.GLOBAL_TREE_GEO, window.GLOBAL_TREE_MAT, maxTrees);
        meshTrees.receiveShadow = true;
        meshTrees.castShadow = true;
        meshTrees.frustumCulled = false;

        const canopyGeo = TreeCanopySystem.geo.clone();
        const treeImpulseArr = new Float32Array(maxTrees * 3);
        const treeImpulseAttr = new THREE.InstancedBufferAttribute(treeImpulseArr, 3);
        treeImpulseAttr.setUsage(THREE.DynamicDrawUsage);
        canopyGeo.setAttribute('aTreeImpulse', treeImpulseAttr);
        this.treeImpulseArr = treeImpulseArr;
        this.treeImpulseAttr = treeImpulseAttr;

        const meshTreeCanopy = new THREE.InstancedMesh(canopyGeo, TreeCanopySystem.mat, maxTrees);
        meshTreeCanopy.receiveShadow = true;
        meshTreeCanopy.castShadow = AppSettings.isUltra;
        meshTreeCanopy.frustumCulled = false;
        meshTreeCanopy.onBeforeRender = syncCamPosUniform;

        // --- FAKE SHADOWS PER GLI ALBERI (Frustum Culling disattivato per non farle sparire lontano da 0,0) ---
        if (!window.GLOBAL_TREE_SHADOW_GEO) {
            window.GLOBAL_TREE_SHADOW_GEO = new THREE.PlaneGeometry(1, 1);
            window.GLOBAL_TREE_SHADOW_GEO.rotateX(-Math.PI / 2);
            window.GLOBAL_TREE_SHADOW_GEO.boundingSphere = window.GLOBAL_GIANT_SPHERE;
        }
        const meshTreeShadows = new THREE.InstancedMesh(window.GLOBAL_TREE_SHADOW_GEO, SharedMat.blobShadow, maxTrees);
        meshTreeShadows.frustumCulled = false;
        meshTreeShadows.renderOrder = -4;

        Game.maxBlood = AppSettings.targetMaxBlood;
        if (!window.GLOBAL_BLOOD_GEO) {
            window.GLOBAL_BLOOD_GEO = new THREE.PlaneGeometry(12, 12);
            window.GLOBAL_BLOOD_GEO.rotateX(-Math.PI / 2);
            window.GLOBAL_BLOOD_GEO._isGlobalCached = true;
            const scarAtlas = (typeof PcUltraGraphics !== 'undefined' && PcUltraGraphics.getBattleScarAtlas) ? PcUltraGraphics.getBattleScarAtlas() : BLOOD_TEX;
            window.GLOBAL_BLOOD_MAT = new THREE.MeshBasicMaterial({
                map: scarAtlas,
                transparent: true,
                opacity: 0.78,
                depthWrite: false,
                color: 0xffffff,
                alphaTest: 0.04,
                polygonOffset: true,
                polygonOffsetFactor: -1,
                polygonOffsetUnits: -1
            });
            window.GLOBAL_BLOOD_MAT.customProgramCacheKey = () => 'battle_scars_atlas_v1';
            window.GLOBAL_BLOOD_MAT.onBeforeCompile = (shader) => {
                shader.vertexShader = 'attribute vec2 aScarCell;\n' + shader.vertexShader.replace(
                    '#include <uv_vertex>',
                    `
                    #include <uv_vertex>
                    #ifdef USE_UV
                        vUv = aScarCell + vUv * 0.492 + vec2(0.004);
                    #endif
                    `
                );
            };
            window.GLOBAL_BLOOD_MAT._isGlobalCached = true;
        }
        const bloodInstGeo = window.GLOBAL_BLOOD_GEO.clone();
        const scarCells = new Float32Array(Game.maxBlood * 2);
        for (let i = 0; i < Game.maxBlood; i++) {
            scarCells[i * 2] = 0.0;
            scarCells[i * 2 + 1] = 0.5;
        }
        bloodInstGeo.setAttribute('aScarCell', new THREE.InstancedBufferAttribute(scarCells, 2));
        Game.bloodMesh = new THREE.InstancedMesh(bloodInstGeo, window.GLOBAL_BLOOD_MAT, Game.maxBlood);

        Game.bloodMesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(Game.maxBlood * 3), 3);

        let hideMatrix = new THREE.Matrix4().makeTranslation(0, -100, 0);
        let defaultColor = new THREE.Color(0x4a0000);
        for(let i=0; i<Game.maxBlood; i++) {
            Game.bloodMesh.setMatrixAt(i, hideMatrix);
            Game.bloodMesh.setColorAt(i, defaultColor);
        }
        Game.bloodIdx = 0;
        this.mapGroup.add(Game.bloodMesh);

        let idxTree = 0;

        ensureGlobalThemeMaterials(Game.renderer);

        if (!window.GLOBAL_FLOOR_GEO) {
            window.GLOBAL_FLOOR_GEO = new THREE.PlaneGeometry(TILE_SIZE, TILE_SIZE);
            window.GLOBAL_FLOOR_GEO.rotateX(-Math.PI/2);
            window.GLOBAL_FLOOR_GEO._isGlobalCached = true;
        }
        const floorGeo = window.GLOBAL_FLOOR_GEO;

        let currentTheme = MAP_THEMES[Game.currentThemeIndex];
        let activeMats = window.GLOBAL_THEME_MATS[Game.currentThemeIndex];

        activeMats.dirt.color.setHex(currentTheme.dirt);
        activeMats.grass.color.setHex(currentTheme.grass);
        activeMats.rock.color.setHex(currentTheme.rock);
        activeMats.wall.color.setHex(currentTheme.wall || currentTheme.rock);

        const themeSpec = Game.getThemeMaterialSpec(Game.currentThemeIndex);
        activeMats.rock.shininess = themeSpec.rockShininess;
        activeMats.rock.specular.setHex(themeSpec.rockSpec);
        activeMats.rock.emissive.setHex(themeSpec.rockEm);
        activeMats.dirt.emissive.setHex(themeSpec.dirtEm);
        activeMats.grass.emissive.setHex(themeSpec.grassEm);
        activeMats.wall.emissive.setHex(themeSpec.wallEm);

        this.floorMat = activeMats.dirt;
        this.wallMat = activeMats.wall;

       const meshDirt = new THREE.InstancedMesh(floorGeo, activeMats.dirt, floorCount + wallCount);
        const meshGrass = new THREE.InstancedMesh(floorGeo, activeMats.grass, floorCount);
        const meshRock = new THREE.InstancedMesh(floorGeo, activeMats.rock, floorCount);
        meshDirt.renderOrder = -10; meshGrass.renderOrder = -9; meshRock.renderOrder = -8;
        this.meshDirt = meshDirt;
        this.meshGrass = meshGrass;
        this.meshRock = meshRock;

        if (!window.GLOBAL_RUNE_GEO) window.GLOBAL_RUNE_GEO = new THREE.PlaneGeometry(160, 160).rotateX(-Math.PI/2);
        if (!window.GLOBAL_GODRAY_GEO) {
            // Cilindro ESTREMAMENTE ALTO (2000) per evitare che si veda la faccia tagliata in cima!
            window.GLOBAL_GODRAY_GEO = new THREE.CylinderGeometry(5, 90, 2000, !isTouchDevice ? 20 : 8, 1, true).translate(0, 1000, 0);
            window.GLOBAL_FLOORGLOW_GEO = new THREE.PlaneGeometry(80, 80).rotateX(-Math.PI/2);
        }

        let bossRuneHex = Game.currentThemeIndex === 2 ? 0x00DDFF : (Game.currentThemeIndex === 1 ? 0xff3300 : 0x33ff00);
        let bossRayHex = Game.currentThemeIndex === 2 ? 0xaaddff : (Game.currentThemeIndex === 1 ? 0xffaa66 : 0xccffaa);

       // Materiali rigorosamente Additive e senza scrittura sul Depth Buffer (per non buggare le particelle dietro)
        let runeMat = new THREE.MeshBasicMaterial({map: RUNE_TEX, color: 0xffffff, transparent: true, opacity: 0.15, blending: THREE.AdditiveBlending, depthWrite: false});
        let rayMat = (typeof PcUltraGraphics !== 'undefined' && PcUltraGraphics.createGodRayMaterial)
            ? PcUltraGraphics.createGodRayMaterial(1.0)
            : new THREE.MeshBasicMaterial({color: 0xffffff, transparent: true, opacity: 0.05, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide});
        let floorGlowMat = new THREE.MeshBasicMaterial({map: GLOW_TEX, color: 0xffffff, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false});
        let imRunes = new THREE.InstancedMesh(window.GLOBAL_RUNE_GEO, runeMat, pillarCount + 1);
        this.runesMesh = imRunes;

        // FIX: Raggi limitati esattamete al numero di obelischi + il boss (risparmio RAM massiccio)
        let imRays = new THREE.InstancedMesh(window.GLOBAL_GODRAY_GEO, rayMat, pillarCount + 1);
        this.raysMesh = imRays;

        let imFloorGlows = new THREE.InstancedMesh(window.GLOBAL_FLOORGLOW_GEO, floorGlowMat, pillarCount + 10);
        this.floorGlowsMesh = imFloorGlows;
        let idxRune = 0, idxRay = 0, idxFGlow = 0;

        let tempDummy = new THREE.Object3D();
        let tempInstColor = new THREE.Color();

        if (isBossFloor) {
            let bx = Math.floor(this.width/2) * TILE_SIZE + TILE_SIZE/2;
            let bz = Math.floor(this.height/2) * TILE_SIZE + TILE_SIZE/2;

            tempDummy.position.set(bx, 0.4, bz);
            tempDummy.rotation.set(0, Math.random() * Math.PI, 0);
            tempDummy.scale.setScalar(2.4);
            tempDummy.updateMatrix();
            imRunes.setColorAt(idxRune, tempInstColor.setHex(bossRuneHex));
            imRunes.setMatrixAt(idxRune++, tempDummy.matrix);
            tempDummy.position.set(bx, 0, bz); tempDummy.rotation.set(0, 0, 0); tempDummy.scale.setScalar(3.0); tempDummy.updateMatrix();
            imRays.setColorAt(idxRay, tempInstColor.setHex(bossRayHex));
            imRays.setMatrixAt(idxRay++, tempDummy.matrix);
        }

        const maxCrates = isTouchDevice ? 25 : 60;
        const maxUrns = isTouchDevice ? 25 : 60;
        this.crateMesh = new THREE.InstancedMesh(SharedGeo.crate, SharedMat.crate, maxCrates);
        this.urnMesh = new THREE.InstancedMesh(SharedGeo.urn, SharedMat.urn, maxUrns);
        this.crateMesh.receiveShadow = true; this.crateMesh.castShadow = true; this.crateMesh.frustumCulled = false;
        this.urnMesh.receiveShadow = true; this.urnMesh.castShadow = true; this.urnMesh.frustumCulled = false;

        this.crateShadowMesh = new THREE.InstancedMesh(window.GLOBAL_TREE_SHADOW_GEO, SharedMat.blobShadow, maxCrates);
        this.urnShadowMesh = new THREE.InstancedMesh(window.GLOBAL_TREE_SHADOW_GEO, SharedMat.blobShadow, maxUrns);
        this.crateShadowMesh.frustumCulled = false; this.crateShadowMesh.renderOrder = -4;
        this.urnShadowMesh.frustumCulled = false; this.urnShadowMesh.renderOrder = -4;

        let cPropIdx = 0, uPropIdx = 0;
        let hideMatProp = new THREE.Matrix4().makeTranslation(0,-1000,0);
        for(let i=0; i<maxCrates; i++) {
            this.crateMesh.setMatrixAt(i, hideMatProp);
            this.crateShadowMesh.setMatrixAt(i, hideMatProp);
            Game.propsCrates[i].active = false;
        }
        for(let i=0; i<maxUrns; i++) {
            this.urnMesh.setMatrixAt(i, hideMatProp);
            this.urnShadowMesh.setMatrixAt(i, hideMatProp);
            Game.propsUrns[i].active = false;
        }

        if (!window.GLOBAL_BASE_GEO) {
            window.GLOBAL_BASE_GEO = new THREE.BoxGeometry(35, 15, 35);
            window.GLOBAL_SHAFT_GEO = new THREE.CylinderGeometry(12, 14, TILE_SIZE * 1.5, 8);
            window.GLOBAL_CAP_GEO = new THREE.CylinderGeometry(20, 12, 10, 4);
        }
        if (!window.GLOBAL_TELEGRAPH_GEO) {
            window.GLOBAL_TELEGRAPH_GEO = new THREE.PlaneGeometry(1, 1);
            window.GLOBAL_TELEGRAPH_GEO.rotateX(-Math.PI / 2);
        }
        this.wallMesh = null;
        this.meshWallSkirt = null;
        this.meshWallVoidSeal = null;
        this.meshWallVoidMist = null;
        this.meshWallTalus = null;
        this.wallClearTex = null;

        let abyssColor = new THREE.Color(currentTheme.fog).multiplyScalar(0.35);
        const abyssMat = new THREE.MeshBasicMaterial({ color: abyssColor });
        const meshAbyss = new THREE.InstancedMesh(floorGeo, abyssMat, wallCount);
        meshAbyss.renderOrder = -11;
        this.meshAbyss = meshAbyss;
        let idxAbyss = 0;

        if (!window.GLOBAL_VOID_UNIFORMS) {
            window.GLOBAL_VOID_UNIFORMS = {
                uVoidDeep:   { value: new THREE.Color(0x0b1420) },
                uVoidAccent: { value: new THREE.Color(0x3a2064) }
            };
        }
        const _voidBiomePalettes = [
            { deep: 0x0b161c, accent: 0x3f2468 }, // Foresta: viola-smeraldo notturno
            { deep: 0x1a0b0e, accent: 0x6b2218 }, // Fucina: ossidiana e brace profonda
            { deep: 0x091326, accent: 0x244a82 }  // Ghiaccio: indaco glaciale astrale
        ];
        const _vPal = _voidBiomePalettes[Game.currentThemeIndex || 0] || _voidBiomePalettes[0];
        window.GLOBAL_VOID_UNIFORMS.uVoidDeep.value.setHex(_vPal.deep);
        window.GLOBAL_VOID_UNIFORMS.uVoidAccent.value.setHex(_vPal.accent);

        if (!window.GLOBAL_DARK_VOID_MAT) {
            const voidMat = new THREE.MeshBasicMaterial({
                color: 0xffffff,
                transparent: false,
                depthWrite: true,
                depthTest: true
            });
            voidMat.customProgramCacheKey = () => 'dark_energy_void_v2';
            voidMat.onBeforeCompile = (shader) => {
                shader.uniforms.uTime = InteractiveGrassSystem.uniforms.uTime;
                shader.uniforms.uVoidDeep = window.GLOBAL_VOID_UNIFORMS.uVoidDeep;
                shader.uniforms.uVoidAccent = window.GLOBAL_VOID_UNIFORMS.uVoidAccent;
                shader.vertexShader = `
                    varying vec2 vVoidWPos;
                ` + shader.vertexShader.replace(
                    '#include <project_vertex>',
                    `
                    vec4 voidWp = vec4(transformed, 1.0);
                    #ifdef USE_INSTANCING
                        voidWp = instanceMatrix * voidWp;
                    #endif
                    voidWp = modelMatrix * voidWp;
                    vVoidWPos = voidWp.xz;
                    #include <project_vertex>
                    `
                );
                shader.fragmentShader = `
                    uniform float uTime;
                    uniform vec3 uVoidDeep;
                    uniform vec3 uVoidAccent;
                    varying vec2 vVoidWPos;
                ` + shader.fragmentShader.replace(
                    '#include <color_fragment>',
                    `
                    #include <color_fragment>
                    vec2 vp = vVoidWPos * 0.0042;
                    float t = uTime * 0.42;

                    // Strato 1: nebulosa profonda lenta
                    float w1 = sin(vp.x * 3.1 + t + cos(vp.y * 2.7 - t * 0.75) * 1.5);
                    float w2 = cos(vp.y * 3.5 - t * 1.0 + sin(vp.x * 2.4 + t * 0.55) * 1.5);
                    // Strato 2: correnti arcane a parallasse incrociata
                    vec2 vp2 = vVoidWPos * 0.0076 + vec2(-t * 0.35, t * 0.28);
                    float w3 = sin((vp2.x + vp2.y) * 2.8 + w1 * 1.15);

                    float nebula = clamp(0.5 + 0.28 * w1 + 0.22 * w2, 0.0, 1.0);
                    float vRaw = clamp(1.0 - abs(w1 * 0.55 + w2 * 0.45), 0.0, 1.0);
                    float veins = vRaw * vRaw * vRaw;
                    float sRaw = clamp(0.5 + 0.5 * w3, 0.0, 1.0);
                    float sparks = sRaw * sRaw * sRaw * sRaw * veins;

                    // Strato 3: polvere stellare profonda procedurale (zero geometria extra)
                    vec2 starCell = floor(vVoidWPos * 0.014);
                    vec2 starUv = fract(vVoidWPos * 0.014) - 0.5;
                    float starHash = fract(sin(dot(starCell, vec2(127.1, 311.7))) * 43758.5453);
                    float starMask = step(0.86, starHash);
                    float starDist = length(starUv - (vec2(fract(starHash * 17.3), fract(starHash * 31.7)) - 0.5) * 0.55);
                    float twinkle = 0.55 + 0.45 * sin(uTime * (1.8 + starHash * 2.4) + starHash * 6.2831);
                    float starDot = starMask * smoothstep(0.11, 0.02, starDist) * twinkle;

                    vec3 abyssBlack = vec3(0.010, 0.007, 0.020);
                    vec3 arcaneGlow = mix(uVoidAccent * 1.55, vec3(0.68, 0.56, 0.92), 0.22);

                    vec3 col = mix(abyssBlack, uVoidDeep, smoothstep(0.22, 0.80, nebula));
                    col = mix(col, uVoidAccent, veins * 0.56);
                    col += arcaneGlow * (sparks * 0.42 + starDot * 0.55);

                    diffuseColor.rgb = col;
                    `
                );
            };
            voidMat._isGlobalCached = true;
            window.GLOBAL_DARK_VOID_MAT = voidMat;
        }
        const meshDarkVoid = new THREE.InstancedMesh(floorGeo, window.GLOBAL_DARK_VOID_MAT, wallCount + 4);
        meshDarkVoid.renderOrder = 4; // Disegnato SOPRA a fogMesh (3) e mistSystem (3) per coprire il fumo esterno
        meshDarkVoid.frustumCulled = false;
        let idxDarkVoid = 0;

        const themeIdx = Game.currentThemeIndex;
        this.pitPolys = [];

        let mapRealWidth = (this.width + 16) * TILE_SIZE;
        let mapRealHeight = (this.height + 16) * TILE_SIZE;

        // Pre-configura le 3 texture liquide e i 3 materiali fossa globali per supportare il cambio tema istantaneo a costo zero
        if (!window.GLOBAL_PIT_MATS) window.GLOBAL_PIT_MATS = {};
        for (let tIdx = 0; tIdx < 3; tIdx++) {
            let baseTexImage = (tIdx === 0) ? Preloader.textures.water : ((tIdx === 1) ? Preloader.textures.waterLava : (Preloader.textures.waterIce || Preloader.textures.water));
            let liquidTex = baseTexImage || CHAR_GRUNGE_TEX;
            if (!liquidTex._pitConfigured) {
                liquidTex.wrapS = THREE.RepeatWrapping;
                liquidTex.wrapT = THREE.RepeatWrapping;
                liquidTex.encoding = THREE.sRGBEncoding;
                liquidTex._pitConfigured = true;
                if (liquidTex.image) liquidTex.needsUpdate = true;
            }
            liquidTex.repeat.set(mapRealWidth / 250, mapRealHeight / 250);

            if (!window.GLOBAL_PIT_MATS[tIdx]) {
                const themeIdx = tIdx;
                let pitColor, pitEmissive, pitOpacity, pitRoughness, pitMetalness;
                if (themeIdx === 0) {
                    pitColor = 0xffffff; pitEmissive = 0x0c3e60; pitOpacity = 0.92; pitRoughness = 0.72; pitMetalness = 0.0;
                } else if (themeIdx === 1) {
                    pitColor = 0xffffff; pitEmissive = 0xff5512; pitOpacity = 0.99; pitRoughness = 0.96; pitMetalness = 0.0;
                } else {
                    pitColor = 0x5c8fa8; pitEmissive = 0x16384d; pitOpacity = 0.96; pitRoughness = 0.45; pitMetalness = 0.05;
                }
            const useMobPit = AppSettings.useMobileLimits;
            const PitMatClass = useMobPit ? THREE.MeshPhongMaterial : THREE.MeshStandardMaterial;
            const pitMatParams = {
                color: pitColor, emissive: pitEmissive,
                emissiveIntensity: themeIdx === 1 ? 1.24 : (themeIdx === 0 ? 0.16 : 0.62),
                map: liquidTex,
                transparent: true, opacity: pitOpacity,
                depthWrite: false
            };
            if (useMobPit) {
                pitMatParams.shininess = themeIdx === 1 ? 4 : (themeIdx === 0 ? 12 : 36);
                pitMatParams.specular = new THREE.Color(themeIdx === 1 ? 0x090200 : (themeIdx === 0 ? 0x0c283c : 0x1e4c70));
            } else {
                pitMatParams.roughness = pitRoughness;
                pitMatParams.metalness = pitMetalness;
                pitMatParams.envMapIntensity = themeIdx === 1 ? 0.04 : (themeIdx === 0 ? 0.12 : 0.45);
            }
            const cachedPitMat = new PitMatClass(pitMatParams);

            cachedPitMat.customProgramCacheKey = () => 'pit_liquid_v27_' + themeIdx + (useMobPit ? '_m' : '_d');
            cachedPitMat.onBeforeCompile = (shader) => {
                shader.uniforms.uTime = InteractiveGrassSystem.uniforms.uTime;
                shader.uniforms.uPlayerPit = InteractiveGrassSystem.uniforms.uPlayerPit;
                shader.uniforms.uPlayerPitDir = InteractiveGrassSystem.uniforms.uPlayerPitDir;
                shader.uniforms.uBloomActive = InteractiveGrassSystem.uniforms.uBloomActive;
                shader.uniforms.uCamPos = InteractiveGrassSystem.uniforms.uCamPos;
                const hasMapDecode = THREE.ShaderChunk && THREE.ShaderChunk.map_fragment && THREE.ShaderChunk.map_fragment.includes('mapTexelToLinear');
                const sampleWaterTex = (uvVar) => hasMapDecode ? `mapTexelToLinear(texture2D(map, ${uvVar}))` : `texture2D(map, ${uvVar})`;

                shader.vertexShader = `
                    uniform float uTime;
                    uniform vec4 uPlayerPit;
                    uniform vec4 uPlayerPitDir;
                    varying vec2 vPitWPos;
                ` + shader.vertexShader.replace(
                    '#include <begin_vertex>',
                    `
                    #include <begin_vertex>
                    vec4 wpPit = modelMatrix * vec4(transformed, 1.0);
                    vPitWPos = wpPit.xz;
                    ${themeIdx === 0 ? `
                    float wSw1 = sin(wpPit.x * 0.078 + wpPit.z * 0.048 + uTime * 2.55);
                    float wSw2 = cos(wpPit.z * 0.084 - wpPit.x * 0.044 - uTime * 2.15);
                    float wSw3 = sin((wpPit.x - wpPit.z) * 0.115 + uTime * 3.10);
                    transformed.y += (wSw1 * 0.48 + wSw2 * 0.36 + wSw3 * 0.16) * 1.45;
                    ` : (themeIdx === 1 ? `
                    float lv1 = sin(wpPit.x * 0.042 + uTime * 1.05 + cos(wpPit.z * 0.038 - uTime * 0.85) * 1.3);
                    float lv2 = cos(wpPit.z * 0.050 - uTime * 0.92 + sin(wpPit.x * 0.046 + uTime * 0.78) * 1.3);
                    float lv3 = sin(wpPit.x * 0.088 + wpPit.z * 0.072 - uTime * 1.65);
                    transformed.y += (lv1 * 0.48 + lv2 * 0.38 + lv3 * 0.14) * 1.35;
                    ` : `
                    transformed.y += sin(wpPit.x * 0.058 + uTime * 2.0) * cos(wpPit.z * 0.058 - uTime * 1.6) * 0.36;
                    `)}
                    `
                );
                shader.fragmentShader = `
                    uniform float uTime;
                    uniform float uBloomActive;
                    uniform vec4 uPlayerPit;
                    uniform vec4 uPlayerPitDir;
                    uniform vec3 uCamPos;
                    varying vec2 vPitWPos;
                ` + shader.fragmentShader.replace(
                    '#include <map_fragment>',
                    '// skipped redundant default UV map fetch (sampled in world space below)'
                ).replace(
                    '#include <emissivemap_fragment>',
                    `
                    #include <emissivemap_fragment>
                    float texLum = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
                    ${themeIdx === 1 ? `
                    vec3 camOffPit = vec3(uCamPos.x - vPitWPos.x, max(45.0, uCamPos.y + 18.0), uCamPos.z - vPitWPos.y);
                    vec2 viewDirXZ = normalize(camOffPit).xz;
                    ` : ''}
                    vec3 lavaHighlightCol = vec3(0.0);

                    // --- COORDINATE RADIALI ISOTROPICHE ---
                    vec2 relPos = vPitWPos - uPlayerPit.xy;
                    float pDist = length(relPos);
                    float moveInt = clamp(uPlayerPit.z, 0.0, 1.0);

                    float worldWobble = sin(vPitWPos.x * 0.13 + vPitWPos.y * 0.11 + uTime * 2.2) * 1.6
                                      + cos(vPitWPos.x * 0.09 - vPitWPos.y * 0.14 - uTime * 1.8) * 1.2;
                    float rDist = pDist + worldWobble;

                    vec2 pitRippleGrad = vec2(0.0);
                    if (uPlayerPit.w > 0.01 && pDist < 72.0) {
                        vec2 radDir = relPos / (pDist + 1.0);
                        float refWave = cos(rDist * 0.42 - uTime * mix(4.2, 7.0, moveInt));
                        float refEnv = smoothstep(4.0, 11.0, pDist) * exp(-pDist * 0.052) * uPlayerPit.w;
                        pitRippleGrad = radDir * (refWave * refEnv * 0.65);
                    }

                    ${themeIdx === 0 ? `
                        float ph1 = vPitWPos.x * 0.086 + vPitWPos.y * 0.054 + uTime * 2.45 + sin(vPitWPos.y * 0.042 - uTime * 1.25) * 0.95;
                        float ph2 = vPitWPos.y * 0.094 - vPitWPos.x * 0.050 - uTime * 2.05 + cos(vPitWPos.x * 0.044 + uTime * 1.15) * 0.88;
                        float ph3 = (vPitWPos.x - vPitWPos.y) * 0.125 + uTime * 2.95;

                        float sw1 = sin(ph1 + 0.52 * sin(ph1));
                        float sw2 = sin(ph2 + 0.46 * sin(ph2));
                        float sw3 = cos(ph3 + 0.36 * cos(ph3));
                        float swellHeight = sw1 * 0.46 + sw2 * 0.36 + sw3 * 0.18;
                        float swellNorm = clamp(0.5 + 0.5 * swellHeight, 0.0, 1.0);

                        float tr1 = 1.0 + 0.52 * cos(ph1);
                        float tr2 = 1.0 + 0.46 * cos(ph2);
                        float tr3 = 1.0 - 0.36 * sin(ph3);
                        float dSwX = cos(ph1) * tr1 * 0.086 * 0.46 - cos(ph2) * tr2 * 0.050 * 0.36 - sin(ph3) * tr3 * 0.125 * 0.18;
                        float dSwY = cos(ph1) * tr1 * 0.054 * 0.46 + cos(ph2) * tr2 * 0.094 * 0.36 + sin(ph3) * tr3 * 0.125 * 0.18;

                    #ifdef USE_MAP
                        vec2 wWarp = vec2(sw1, sw2) * 0.058 + pitRippleGrad * 0.036;
                        vec2 uvWaterA = vPitWPos / 128.0 + vec2(uTime * 0.062, uTime * 0.088) + wWarp;
                        vec2 uvWaterB = vPitWPos / 88.0 + vec2(-uTime * 0.048, uTime * 0.068) - wWarp * 0.88;
                        vec3 wA = ${sampleWaterTex('uvWaterA')}.rgb;
                        vec3 wB = ${sampleWaterTex('uvWaterB')}.rgb;
                    #else
                        vec3 wA = diffuseColor.rgb;
                        vec3 wB = diffuseColor.rgb;
                    #endif

                        float lA = pow(clamp(dot(wA, vec3(0.299, 0.587, 0.114)), 0.0, 1.0), 0.72);
                        float lB = pow(clamp(dot(wB, vec3(0.299, 0.587, 0.114)), 0.0, 1.0), 0.72);
                        float pA = smoothstep(0.08, 0.86, lA);
                        float pB = smoothstep(0.08, 0.86, lB);
                        float texWave = pA * 0.54 + pB * 0.46;
                        float texDiff = (pA - pB) * 0.72;

                        float waveH = clamp(swellNorm * 0.56 + texWave * 0.44 + texDiff * 0.18, 0.0, 1.0);
                        float waveTrough = 1.0 - smoothstep(0.06, 0.46, waveH);
                        float waveCrest = smoothstep(0.52, 0.84, waveH) * (0.55 + 0.45 * smoothstep(0.16, 0.74, pA * pB * 1.9));
                        float slopeLit = clamp(0.48 + (dSwX * 11.5 + dSwY * 10.0) + texDiff * 0.65, 0.0, 1.0);
                        float waveRibbons = smoothstep(0.60, 0.90, waveH * 0.68 + slopeLit * 0.36);
                        float foamRidge = pow(smoothstep(0.68, 0.94, waveH + pA * pB * 0.28), 1.65);

                        // Rete di caustiche subacquee morbide e ombre delle chiome (senza bagliori speculari)
                        vec2 caustPos = vPitWPos + vec2(sw1, sw2) * 14.0 + pitRippleGrad * 18.0;
                        float c1 = sin(caustPos.x * 0.074 + uTime * 2.15 + sin(caustPos.y * 0.058 - uTime * 1.50) * 1.35);
                        float c2 = cos(caustPos.y * 0.078 - uTime * 1.85 + cos(caustPos.x * 0.064 + uTime * 1.30) * 1.35);
                        float causticNet = pow(clamp(1.0 - abs(c1 * c2), 0.0, 1.0), 4.2);
                        float c3 = sin((caustPos.x + caustPos.y) * 0.105 - uTime * 2.55);
                        float causticSharp = pow(clamp(0.5 + 0.5 * c1 * c3, 0.0, 1.0), 3.6);
                        float canopyDapple = 0.80 + 0.20 * sin(vPitWPos.x * 0.024 + uTime * 0.45) * cos(vPitWPos.y * 0.022 - uTime * 0.38);

                        // Palette Laghetto Fiabesco Azzurro-Ceruleo in spazio lineare: ricca, nitida e totalmente priva di bagliori/bloom
                        float bBal0 = clamp(uBloomActive, 0.0, 1.0);
                        vec3 deepForestCol  = mix(vec3(0.012, 0.075, 0.185), vec3(0.011, 0.070, 0.172), bBal0);
                        vec3 midPondCol     = mix(vec3(0.028, 0.165, 0.340), vec3(0.026, 0.155, 0.318), bBal0);
                        vec3 sunlitJadeCol  = mix(vec3(0.058, 0.275, 0.490), vec3(0.052, 0.255, 0.455), bBal0);
                        vec3 crestAquaCol   = mix(vec3(0.115, 0.395, 0.620), vec3(0.105, 0.365, 0.575), bBal0);
                        vec3 foamSoftCol    = mix(vec3(0.185, 0.495, 0.695), vec3(0.165, 0.455, 0.640), bBal0);

                        vec3 waterCol = mix(deepForestCol, midPondCol, smoothstep(0.08, 0.52, waveH));
                        waterCol = mix(waterCol, sunlitJadeCol, smoothstep(0.38, 0.84, waveH * (0.55 + 0.45 * slopeLit)));

                        vec3 pondTexTint = vec3(0.015, 0.095, 0.220) + vec3(0.065, 0.235, 0.340) * clamp(mix(lA, lB, 0.5), 0.12, 0.92);
                        waterCol = mix(waterCol, pondTexTint, 0.30);

                        waterCol *= mix(0.76, 1.12, slopeLit) * canopyDapple;
                        waterCol *= (1.0 - waveTrough * 0.30);
                        waterCol = mix(waterCol, crestAquaCol, clamp(waveCrest * 0.40 + waveRibbons * 0.26, 0.0, 0.56));
                        waterCol = mix(waterCol, crestAquaCol, clamp(causticNet * 0.22 + causticSharp * 0.14, 0.0, 0.32));
                        waterCol = mix(waterCol, foamSoftCol, clamp(foamRidge * 0.34 + waveRibbons * 0.08, 0.0, 0.36));

                        diffuseColor.rgb = waterCol;
                        totalEmissiveRadiance = mix(
                            vec3(0.006, 0.038, 0.085),
                            vec3(0.022, 0.105, 0.195),
                            clamp(waveH * 0.45 + causticNet * 0.35 + waveRibbons * 0.20, 0.0, 1.0)
                        ) * mix(0.24, 0.16, bBal0);

                        if (uPlayerPit.w > 0.01 && pDist < 76.0) {
                            float maxR = mix(42.0, 68.0, moveInt);
                            float rEnv = smoothstep(5.0, 11.5, pDist) * (1.0 - smoothstep(18.0, maxR, pDist));
                            float wFreq = 0.48;
                            float wSpd = mix(3.6, 6.8, moveInt);
                            float wSine = sin(rDist * wFreq - uTime * wSpd);

                            float delicateRings = pow(smoothstep(0.42, 0.98, wSine), 2.0) * rEnv * (0.40 + 0.60 * moveInt);
                            float ringTrough = smoothstep(0.35, 0.90, -wSine) * rEnv * 0.14 * uPlayerPit.w;
                            float meniscus = exp(-pow(rDist - 10.2, 2.0) * 0.18) * 0.44;

                            // Scia a V dietro il giocatore lungo la direzione uPlayerPitDir.xy
                            vec2 fwdDir = normalize(uPlayerPitDir.xy + vec2(0.0001, 0.0));
                            vec2 sideDir = vec2(-fwdDir.y, fwdDir.x);
                            float dashBoost = smoothstep(0.4, 1.8, uPlayerPitDir.z);
                            float wakeBack = max(0.0, -dot(relPos, fwdDir));
                            float wakeSide = abs(dot(relPos, sideDir));
                            float wakeEdge = 5.5 + wakeBack * 0.44;
                            float vWakeEnv = smoothstep(3.0, 12.0, wakeBack) * (1.0 - smoothstep(26.0, mix(46.0, 66.0, dashBoost), wakeBack));
                            float vWake = exp(-abs(wakeSide - wakeEdge) * 0.34)
                                        * (0.55 + 0.45 * sin(wakeBack * 0.52 - uPlayerPitDir.w * 0.65 - uTime * 2.5))
                                        * vWakeEnv * clamp(moveInt + dashBoost * 0.5, 0.0, 1.0);

                            float rippleStrength = clamp(delicateRings * 0.52 + meniscus * 0.36 + vWake * 0.68, 0.0, 0.78) * uPlayerPit.w;
                            diffuseColor.rgb *= (1.0 - ringTrough);
                            vec3 wakeCol = mix(vec3(0.095, 0.345, 0.565), vec3(0.215, 0.545, 0.740), clamp(delicateRings * 0.6 + vWake * 0.7, 0.0, 1.0));
                            diffuseColor.rgb = mix(diffuseColor.rgb, wakeCol, rippleStrength * 0.68);
                        }
                        vec3 waterBaseCol = diffuseColor.rgb;
                    ` : (themeIdx === 1 ? `
                        float lavaSw1 = sin(vPitWPos.x * 0.044 + uTime * 1.18 + sin(vPitWPos.y * 0.048 - uTime * 0.92) * 1.35);
                        float lavaSw2 = cos(vPitWPos.y * 0.046 - uTime * 1.05 + cos(vPitWPos.x * 0.042 + uTime * 0.84) * 1.35);
                        float flow = 0.5 + 0.5 * lavaSw1 * lavaSw2;
                        float surge = 0.5 + 0.5 * sin(vPitWPos.x * 0.022 - uTime * 1.65 + cos(vPitWPos.y * 0.026 + uTime * 1.30) * 1.20);
                        float lGradX = 0.0;
                        float lGradZ = 0.0;

                    #ifdef USE_MAP
                        vec2 lWarp = vec2(lavaSw1, lavaSw2) * 0.036 + pitRippleGrad * 0.026;
                        vec2 uvLavaMain = vPitWPos / 125.0 + vec2(uTime * 0.036, uTime * 0.024) + lWarp;
                        vec2 uvLavaSub  = vPitWPos / 165.0 + vec2(-uTime * 0.026, uTime * 0.032) - lWarp * 0.65 - viewDirXZ * 0.028;
                        vec2 uvLavaDx   = uvLavaMain + vec2(0.011, 0.0);
                        vec2 uvLavaDz   = uvLavaMain + vec2(0.0, 0.011);
                        vec3 lMain = ${sampleWaterTex('uvLavaMain')}.rgb;
                        vec3 lSub  = ${sampleWaterTex('uvLavaSub')}.rgb;
                        vec3 lDx   = ${sampleWaterTex('uvLavaDx')}.rgb;
                        vec3 lDz   = ${sampleWaterTex('uvLavaDz')}.rgb;
                        float lumMain = dot(lMain, vec3(0.299, 0.587, 0.114));
                        float lumSub  = dot(lSub, vec3(0.299, 0.587, 0.114));
                        lGradX = dot(lDx, vec3(0.299, 0.587, 0.114)) - lumMain;
                        lGradZ = dot(lDz, vec3(0.299, 0.587, 0.114)) - lumMain;
                        vec3 lavaTexCol = mix(lMain, lSub, 0.34);
                        texLum = lumMain * 0.72 + lumSub * 0.28;
                    #else
                        vec3 lavaTexCol = diffuseColor.rgb;
                    #endif

                        vec2 plateShift = vPitWPos + vec2(uTime * 4.5, -uTime * 3.2) + vec2(lavaSw2, lavaSw1) * 14.0;
                        float crustField = sin(plateShift.x * 0.048 + sin(plateShift.y * 0.042 + uTime * 0.65) * 1.25)
                                         * cos(plateShift.y * 0.050 - cos(plateShift.x * 0.044 - uTime * 0.55) * 1.25);
                        float crustCell = 0.5 + 0.5 * crustField;
                        float innerCrack = pow(clamp(1.0 - abs(sin(plateShift.x * 0.095 - plateShift.y * 0.082 + lavaSw1 * 1.4)), 0.0, 1.0), 7.5);
                        float emberCell = 0.5 + 0.5 * sin(vPitWPos.x * 0.105 - uTime * 1.15) * cos(vPitWPos.y * 0.102 + uTime * 0.95);
                        float texRelief = smoothstep(0.06, 0.60, texLum);
                        float magmaHeat = clamp(texRelief * 0.72 + crustCell * 0.32 + surge * 0.16 + innerCrack * 0.42 - 0.14, 0.0, 1.0);
                        float moltenMask = smoothstep(0.28, 0.62, magmaHeat);
                        float fissureRim = smoothstep(0.14, 0.30, magmaHeat) * (1.0 - smoothstep(0.32, 0.58, magmaHeat));
                        float undercutGlow = smoothstep(0.24, 0.44, magmaHeat) * (1.0 - moltenMask);
                        float veinHot = smoothstep(0.46, 0.86, magmaHeat) * (0.76 + 0.30 * emberCell) * (0.74 + 0.38 * flow + 0.25 * surge);
                        float bBalLava = clamp(uBloomActive, 0.0, 1.0);

                        // Bolle di magma procedurali che si gonfiano e scoppiano sulla superficie incandescente
                        vec2 bubCoord = (vPitWPos + vec2(uTime * 3.8, -uTime * 2.9) + vec2(lavaSw1, lavaSw2) * 8.0) / 36.0;
                        vec2 bCell = floor(bubCoord);
                        vec2 bFrac = fract(bubCoord) - 0.5;
                        float bSeed = fract(sin(dot(bCell, vec2(127.1, 311.7))) * 43758.5453);
                        vec2 bOff = vec2(fract(bSeed * 17.3) - 0.5, fract(bSeed * 31.7) - 0.5) * 0.42;
                        float bPhase = fract(uTime * (0.55 + 0.45 * bSeed) + bSeed * 6.2831);
                        float bRadius = mix(0.06, 0.30, pow(bPhase, 0.65)) * step(0.38, bSeed);
                        float bDist = length(bFrac - bOff);
                        float bFade = smoothstep(0.0, 0.18, bPhase) * (1.0 - smoothstep(0.76, 1.0, bPhase));
                        float bDome = (1.0 - smoothstep(max(0.01, bRadius - 0.11), max(0.02, bRadius), bDist)) * step(0.02, bRadius) * bFade * (0.45 + 0.55 * moltenMask);
                        float bRim = (1.0 - smoothstep(0.0, 0.06, abs(bDist - bRadius))) * smoothstep(0.45, 0.92, bPhase) * (1.0 - smoothstep(0.92, 1.0, bPhase)) * step(0.38, bSeed);
                        float bubbleHot = clamp(bDome * 0.85 + bRim * 1.15, 0.0, 1.0);

                        // Rilievo netto tra crosta basaltica fredda scura e canali lavici con gradiente termico controllato (zero bagliori accecanti)
                        float bevelSlope = clamp((lGradX * 0.78 + lGradZ * 0.92) * 4.2 + (0.5 - crustCell) * 0.36, -0.45, 0.48);
                        float crustShade = clamp(0.72 + bevelSlope, 0.26, 1.24);
                        vec3 crustDark = mix(vec3(0.016, 0.011, 0.011), vec3(0.048, 0.024, 0.019), emberCell * 0.48 + texRelief * 0.32);
                        vec3 crustCol = mix(crustDark, lavaTexCol * 0.18, 0.32) * crustShade;
                        crustCol += vec3(0.56, 0.11, 0.01) * (fissureRim * 0.48 + undercutGlow * 0.40 + innerCrack * 0.34);

                        vec3 deepRuby   = vec3(0.36, 0.035, 0.004);
                        vec3 magmaOrng  = vec3(0.76, 0.21, 0.014);
                        vec3 moltenGold = vec3(0.86, 0.46, 0.065);
                        vec3 whiteHot   = vec3(0.92, 0.62, 0.200);
                        float coreHeat = clamp(veinHot * 0.84 + bubbleHot * 0.52 + innerCrack * 0.28, 0.0, 1.0);
                        vec3 magmaCol = mix(deepRuby, magmaOrng, smoothstep(0.10, 0.48, coreHeat));
                        magmaCol = mix(magmaCol, moltenGold, smoothstep(0.46, 0.82, coreHeat));
                        magmaCol = mix(magmaCol, whiteHot, smoothstep(0.78, 0.99, coreHeat) * 0.42);
                        magmaCol = mix(magmaCol, lavaTexCol * vec3(0.92, 0.62, 0.28), 0.22);

                        vec3 lavaFinal = mix(crustCol, magmaCol, moltenMask);
                        diffuseColor.rgb = lavaFinal * mix(0.74, 0.64, bBalLava);
                        diffuseColor.a = 0.99;
                        totalEmissiveRadiance = mix(vec3(0.003, 0.001, 0.001), magmaCol * mix(0.56, 0.38, bBalLava), moltenMask)
                            + vec3(0.54, 0.12, 0.01) * (fissureRim * 0.36 + undercutGlow * 0.28 + innerCrack * 0.24) * mix(1.0, 0.65, bBalLava)
                            + moltenGold * (bubbleHot * 0.24) * mix(1.0, 0.55, bBalLava);
                        lavaHighlightCol = (whiteHot * pow(smoothstep(0.72, 0.98, coreHeat), 1.8) * 0.12 + moltenGold * bubbleHot * 0.10) * mix(1.0, 0.65, bBalLava);

                        if (uPlayerPit.w > 0.01 && pDist < 74.0) {
                            float coreGlow = exp(-pDist * pDist * 0.0052) * (0.76 + 0.24 * sin(uTime * 4.2));
                            float collarRadius = 11.5 + (flow - 0.5) * 3.2;
                            float meniscusRing = exp(-abs(rDist - collarRadius) * 0.34) * (0.55 + 0.45 * moveInt);

                            float lavaPhase = rDist * 0.34 - uTime * mix(3.8, 6.2, moveInt) + flow * 2.2;
                            float lavaWave = pow(smoothstep(0.40, 0.96, sin(lavaPhase)), 2.0);
                            float lavaRings = lavaWave * smoothstep(7.0, 14.0, pDist) * exp(-pDist * 0.052) * (0.42 + 0.58 * moveInt);

                            vec2 fwdDirL = normalize(uPlayerPitDir.xy + vec2(0.0001, 0.0));
                            vec2 sideDirL = vec2(-fwdDirL.y, fwdDirL.x);
                            float dashBoostL = smoothstep(0.4, 1.8, uPlayerPitDir.z);
                            float wakeBackL = max(0.0, -dot(relPos, fwdDirL));
                            float wakeSideL = abs(dot(relPos, sideDirL));
                            float wakeEnvL = smoothstep(3.0, 11.0, wakeBackL) * (1.0 - smoothstep(24.0, mix(42.0, 62.0, dashBoostL), wakeBackL));
                            float lavaWake = exp(-wakeSideL * 0.14) * wakeEnvL * (0.65 + 0.35 * sin(wakeBackL * 0.42 - uPlayerPitDir.w * 0.5)) * clamp(moveInt + dashBoostL * 0.5, 0.0, 1.0);

                            float moltenHeat = clamp(coreGlow * 0.58 + meniscusRing * 0.50 + lavaRings * 0.48 + lavaWake * 0.65, 0.0, 0.88) * uPlayerPit.w;
                            vec3 stepMagmaCol = mix(vec3(0.76, 0.18, 0.01), vec3(0.90, 0.52, 0.12), smoothstep(0.28, 0.88, moltenHeat));

                            diffuseColor.rgb = mix(diffuseColor.rgb, stepMagmaCol, moltenHeat * 0.66);
                            totalEmissiveRadiance += stepMagmaCol * (moltenHeat * mix(0.60, 0.42, bBalLava));
                            lavaHighlightCol += vec3(0.88, 0.48, 0.12) * (moltenHeat * 0.08);
                        }
                    ` : `
                        vec2 dirFlow = vec2(0.5547, -0.8320);
                        vec2 dirCross = vec2(0.8320, 0.5547);
                        float along = dot(vPitWPos, dirFlow);
                        float across = dot(vPitWPos, dirCross);

                    #ifdef USE_MAP
                        vec2 uvSubA = vPitWPos / 135.0 + dirFlow * (uTime * 0.19) + dirCross * (sin(along * 0.025 - uTime * 1.4) * 0.035);
                        vec2 uvSubB = vPitWPos / 95.0 + dirFlow * (uTime * 0.13) - dirCross * (cos(across * 0.032 + uTime * 1.1) * 0.030);
                        vec3 subTexA = ${sampleWaterTex('uvSubA')}.rgb;
                        vec3 subTexB = ${sampleWaterTex('uvSubB')}.rgb;
                        float subLumA = pow(clamp(dot(subTexA, vec3(0.299, 0.587, 0.114)), 0.0, 1.0), 0.68);
                        float subLumB = pow(clamp(dot(subTexB, vec3(0.299, 0.587, 0.114)), 0.0, 1.0), 0.68);
                        texLum = mix(subLumA, subLumB, 0.50);
                    #endif

                        // Onde e filamenti d'acqua che scorrono visibilmente sotto la lastra di ghiaccio
                        float flowCoord = along * 0.055 - uTime * 2.65;
                        float waveA = sin(across * 0.095 + sin(flowCoord * 0.65) * 1.5 - uTime * 1.85);
                        float waveB = cos(flowCoord + sin(across * 0.072 + uTime * 1.2) * 1.2);
                        float stream = clamp(0.5 + 0.5 * waveA * waveB, 0.0, 1.0);
                        float streamRibbon = pow(smoothstep(0.25, 0.92, 0.5 + 0.5 * sin(across * 0.12 + sin(flowCoord * 0.8) * 1.6)), 2.2);

                        // Caustiche e bolle d'aria sub-glaciali trascinate dalla corrente
                        float cSub1 = sin(along * 0.088 - uTime * 3.1 + sin(across * 0.075 + uTime * 1.6) * 1.3);
                        float cSub2 = cos(across * 0.092 + uTime * 2.1 + cos(along * 0.070 - uTime * 2.4) * 1.3);
                        float subCaustic = pow(clamp(0.5 + 0.5 * cSub1 * cSub2, 0.0, 1.0), 2.4);

                        vec2 bubGrid = vec2(along - uTime * 38.0, across + sin(along * 0.04 - uTime * 2.0) * 8.0) * 0.085;
                        float subBubbles = pow(clamp(0.5 + 0.5 * sin(bubGrid.x) * cos(bubGrid.y * 1.3), 0.0, 1.0), 6.0) * smoothstep(0.35, 0.85, stream);

                        float flowMix = clamp(texLum * 0.42 + stream * 0.58, 0.0, 1.0);
                        float bBal = clamp(uBloomActive, 0.0, 1.0);
                        vec3 deepSubCol   = mix(vec3(0.065, 0.215, 0.385), vec3(0.055, 0.175, 0.320), bBal);
                        vec3 midSubCol    = mix(vec3(0.145, 0.410, 0.620), vec3(0.120, 0.340, 0.525), bBal);
                        vec3 brightSubCol = mix(vec3(0.380, 0.690, 0.860), vec3(0.300, 0.560, 0.740), bBal);

                        vec3 subWaterCol = mix(deepSubCol, midSubCol, smoothstep(0.10, 0.78, flowMix));
                        subWaterCol = mix(subWaterCol, brightSubCol, clamp(streamRibbon * 0.55 + subCaustic * 0.62, 0.0, 0.88));
                        subWaterCol += mix(vec3(0.68, 0.86, 0.96), vec3(0.54, 0.73, 0.86), bBal) * (subBubbles * mix(0.50, 0.32, bBal));

                        diffuseColor.rgb = subWaterCol;
                        totalEmissiveRadiance = mix(vec3(0.035, 0.125, 0.225), vec3(0.130, 0.355, 0.535), clamp(flowMix * 0.6 + subCaustic * 0.5 + subBubbles * 0.5, 0.0, 1.0)) * mix(0.38, 0.22, bBal);
                        vec3 waterBaseCol = diffuseColor.rgb;
                    `)}
                    `
                ).replace(
                    '#include <tonemapping_fragment>',
                    `
                    ${themeIdx === 0 ? `
                        // Foresta: applicato in spazio lineare prima di encodings_fragment e fog_fragment (zero bagliori, ombre e nebbia coerenti)
                        float baseLum = max(0.02, dot(waterBaseCol, vec3(0.299, 0.587, 0.114)));
                        float litLum = dot(gl_FragColor.rgb, vec3(0.299, 0.587, 0.114));
                        float bLim = clamp(uBloomActive, 0.0, 1.0);
                        float lumGain = clamp(litLum / baseLum, 0.76, mix(1.06, 1.02, bLim));
                        gl_FragColor.rgb = waterBaseCol * lumGain;

                        float capLim = mix(0.72, 0.64, bLim);
                        float maxC = max(gl_FragColor.r, max(gl_FragColor.g, gl_FragColor.b));
                        if (maxC > capLim) {
                            float waterSubHead = mix(0.14, 0.08, bLim);
                            float overSub = maxC - capLim;
                            float compressed = capLim + (waterSubHead * overSub) / (waterSubHead + overSub);
                            gl_FragColor.rgb *= (compressed / maxC);
                        }
                        #include <tonemapping_fragment>
                    ` : (themeIdx === 2 ? `
                        // Ghiaccio: applicato in spazio lineare prima di encodings_fragment e fog_fragment (nebbia/oscurità e sRGB coerenti)
                        float baseLum = max(0.03, dot(waterBaseCol, vec3(0.299, 0.587, 0.114)));
                        float litLum = dot(gl_FragColor.rgb, vec3(0.299, 0.587, 0.114));
                        float bLim = clamp(uBloomActive, 0.0, 1.0);
                        float lumGain = clamp(litLum / baseLum, 0.84, mix(1.14, 1.05, bLim));
                        gl_FragColor.rgb = waterBaseCol * lumGain;

                        float capLim = mix(0.86, 0.75, bLim);
                        float maxC = max(gl_FragColor.r, max(gl_FragColor.g, gl_FragColor.b));
                        if (maxC > capLim) {
                            float waterSubHead = mix(0.28, 0.09, bLim);
                            float overSub = maxC - capLim;
                            float compressed = capLim + (waterSubHead * overSub) / (waterSubHead + overSub);
                            gl_FragColor.rgb *= (compressed / maxC);
                        }
                        #include <tonemapping_fragment>
                    ` : `
                        // Compressione lineare delle alte luci sulla lava prima di encoding e fog: preserva il contrasto crosta/magma senza bagliori fastidiosi
                        vec3 lavaLit = gl_FragColor.rgb + lavaHighlightCol;
                        float lavaLuma = dot(lavaLit, vec3(0.299, 0.587, 0.114));
                        float crustSuppress = 1.0 - smoothstep(0.05, 0.24, lavaLuma);
                        lavaLit = mix(lavaLit, lavaLit * vec3(0.68, 0.62, 0.60), crustSuppress * 0.65);
                        float bLava = clamp(uBloomActive, 0.0, 1.0);
                        float lavaCap = mix(0.76, 0.62, bLava);
                        float maxLavaC = max(lavaLit.r, max(lavaLit.g, lavaLit.b));
                        if (maxLavaC > lavaCap) {
                            float headLava = mix(0.18, 0.09, bLava);
                            float overLava = maxLavaC - lavaCap;
                            float compLava = lavaCap + (headLava * overLava) / (headLava + overLava);
                            gl_FragColor.rgb = lavaLit * (compLava / maxLavaC);
                        } else {
                            gl_FragColor.rgb = lavaLit;
                        }
                        #include <tonemapping_fragment>
                    `)}
                    `
                );
            };
                cachedPitMat._isGlobalCached = true;
                window.GLOBAL_PIT_MATS[tIdx] = cachedPitMat;
            }
        }
        this.pitMat = window.GLOBAL_PIT_MATS[themeIdx];

        let pitAreaGeo = null;
        if (pitFloorCount > 0) {
            const pitQuads = [];
            const minX = -8 * TILE_SIZE;
            const minZ = -8 * TILE_SIZE;
            for (let gx = 0; gx < this.width; gx++) {
                for (let gy = 0; gy < this.height; gy++) {
                    let isPitTile = (this.grid[gx][gy] === 5);
                    let isAdjPlayableFloor = false;
                    if (!isPitTile && (this.grid[gx][gy] === 2 || this.grid[gx][gy] === 3)) {
                        for (let dx = -1; dx <= 1 && !isAdjPlayableFloor; dx++) {
                            for (let dy = -1; dy <= 1; dy++) {
                                let nx = gx + dx, ny = gy + dy;
                                if (nx >= 0 && nx < this.width && ny >= 0 && ny < this.height && this.grid[nx][ny] === 5) {
                                    isAdjPlayableFloor = true; break;
                                }
                            }
                        }
                    }
                    if (isPitTile || isAdjPlayableFloor) {
                        let q = new THREE.PlaneGeometry(TILE_SIZE, TILE_SIZE, 3, 3);
                        q.rotateX(-Math.PI / 2);
                        let wx = gx * TILE_SIZE + TILE_SIZE / 2;
                        let wz = gy * TILE_SIZE + TILE_SIZE / 2;
                        q.translate(wx, 0, wz);
                        let uv = q.attributes.uv;
                        let pos = q.attributes.position;
                        for (let i = 0; i < uv.count; i++) {
                            let u = (pos.getX(i) - minX) / mapRealWidth;
                            let v = 1.0 - (pos.getZ(i) - minZ) / mapRealHeight;
                            uv.setXY(i, u, v);
                        }
                        pitQuads.push(q);
                    }
                }
            }
            if (pitQuads.length > 0) {
                pitAreaGeo = THREE.BufferGeometryUtils.mergeBufferGeometries(pitQuads);
                for (let i = 0; i < pitQuads.length; i++) pitQuads[i].dispose();
            }
        }

        if (pitAreaGeo) {
            const bedHex = (themeIdx === 0) ? 0x124e78 : ((themeIdx === 1) ? 0x1c0b07 : 0x162e45);
            const pitBedMat = new THREE.MeshBasicMaterial({ color: bedHex });
            const meshPitBed = new THREE.Mesh(pitAreaGeo, pitBedMat);
            meshPitBed.position.set(0, -24.2, 0);
            meshPitBed.renderOrder = -7;
            this.meshPitBed = meshPitBed;
            this.mapGroup.add(meshPitBed);

            this.meshPitFloor = new THREE.Mesh(pitAreaGeo, this.pitMat);
            this.meshPitFloor.position.set(0, -17.5, 0);
            this.meshPitFloor.receiveShadow = true;
            this.meshPitFloor.renderOrder = 1;
            this.mapGroup.add(this.meshPitFloor);

            {
                let iceTex = Preloader.textures.iceCrust || Preloader.textures.waterIce || CHAR_GRUNGE_TEX;
                if (!iceTex._pitConfigured) {
                    iceTex.wrapS = THREE.RepeatWrapping;
                    iceTex.wrapT = THREE.RepeatWrapping;
                    iceTex.encoding = THREE.sRGBEncoding;
                    iceTex._pitConfigured = true;
                    if (iceTex.image) iceTex.needsUpdate = true;
                }
                iceTex.repeat.set(mapRealWidth / 210, mapRealHeight / 210);

                if (!window.GLOBAL_ICE_MAT) {
                    const useMobIce = AppSettings.useMobileLimits;
                    const IceMatClass = useMobIce ? THREE.MeshPhongMaterial : THREE.MeshStandardMaterial;
                    const iceMatParams = {
                        color: 0xa8d6f0, emissive: 0x164266,
                        emissiveIntensity: 0.24,
                        map: iceTex,
                        transparent: true, opacity: 0.80,
                        depthWrite: false
                    };
                    if (useMobIce) {
                        // Speculare Phong calibrato per ghiaccio cristallino azzurrino su smartphone
                        iceMatParams.shininess = 72;
                        iceMatParams.specular = new THREE.Color(0x1a3650);
                    } else {
                        iceMatParams.roughness = 0.28;
                        iceMatParams.metalness = 0.04;
                        iceMatParams.emissiveIntensity = 0.18;
                    }
                    const cachedIceMat = new IceMatClass(iceMatParams);
                    cachedIceMat.customProgramCacheKey = () => 'pit_ice_v18' + (useMobIce ? '_m' : '_d');
                    cachedIceMat.onBeforeCompile = (shader) => {
                        shader.uniforms.uTime = InteractiveGrassSystem.uniforms.uTime;
                        shader.uniforms.uPlayerPit = InteractiveGrassSystem.uniforms.uPlayerPit;
                        shader.uniforms.uCamPos = InteractiveGrassSystem.uniforms.uCamPos;
                        shader.uniforms.uBloomActive = InteractiveGrassSystem.uniforms.uBloomActive;
                        shader.vertexShader = `
                            varying vec2 vIceWPos;
                        ` + shader.vertexShader.replace(
                            '#include <begin_vertex>',
                            `
                            #include <begin_vertex>
                            vIceWPos = (modelMatrix * vec4(transformed, 1.0)).xz;
                            `
                        );
                        shader.fragmentShader = `
                            uniform float uTime;
                            uniform float uBloomActive;
                            uniform vec4 uPlayerPit;
                            uniform vec3 uCamPos;
                            varying vec2 vIceWPos;
                        ` + shader.fragmentShader.replace(
                            '#include <emissivemap_fragment>',
                            `
                            #include <emissivemap_fragment>
                            vec3 rawIceTex = diffuseColor.rgb;
                            float iceTexRaw = dot(rawIceTex, vec3(0.299, 0.587, 0.114));
                            float iceTex = smoothstep(0.10, 0.86, pow(clamp(iceTexRaw, 0.0, 1.0), 0.70));
                            vec3 fairyIceTex = vec3(0.32 + iceTex * 0.30, 0.56 + iceTex * 0.26, 0.74 + iceTex * 0.20);

                            // 1. Sfaccettature di cristallo fiabesco e ampie finestre di ghiaccio trasparente
                            float sheetNoise = 0.5 + 0.5 * sin(vIceWPos.x * 0.024 + sin(vIceWPos.y * 0.027) * 1.4) * cos(vIceWPos.y * 0.023 - cos(vIceWPos.x * 0.026) * 1.3);
                            float bubbleGrain = 0.5 + 0.5 * sin(vIceWPos.x * 0.12 + cos(vIceWPos.y * 0.10) * 2.1) * cos(vIceWPos.y * 0.13 - sin(vIceWPos.x * 0.11) * 2.1);

                            vec2 fp = vIceWPos * 0.025;
                            float facetA = sin(fp.x * 1.7 + fp.y * 1.1 + sin(fp.x * 0.8 - fp.y * 1.2) * 1.5);
                            float facetB = cos(fp.x * 1.2 - fp.y * 1.8 + cos(fp.x * 1.3 + fp.y * 0.7) * 1.5);
                            float facetSlope = clamp(0.5 + 0.30 * facetA + 0.26 * facetB, 0.0, 1.0);
                            float facetRidge = pow(clamp(1.0 - abs(facetA * 0.6 + facetB * 0.4), 0.0, 1.0), 3.0);

                            float frostRaw = sheetNoise * 0.48 + iceTex * 0.36 + bubbleGrain * 0.16;
                            float frostBody = smoothstep(0.24, 0.80, frostRaw);
                            float clearWindow = 1.0 - smoothstep(0.18, 0.70, frostBody);
                            float snowRime = pow(smoothstep(0.58, 0.90, frostBody * 0.74 + iceTex * 0.34), 1.40);

                            // 2. Acqua e bolle d'aria che scorrono sotto la lastra (rifratte dalle sfaccettature del ghiaccio)
                            vec2 dirFlow = vec2(0.5547, -0.8320);
                            vec2 dirCross = vec2(0.8320, 0.5547);
                            vec2 refrPos = vIceWPos + vec2(facetA, facetB) * 6.5;
                            float uAlong = dot(refrPos, dirFlow);
                            float uAcross = dot(refrPos, dirCross);

                            float uWave1 = sin(uAcross * 0.090 + sin(uAlong * 0.045 - uTime * 2.5) * 1.5 - uTime * 1.7);
                            float uWave2 = cos(uAlong * 0.062 - uTime * 2.8 + sin(uAcross * 0.075 + uTime * 1.3) * 1.2);
                            float underStream = pow(clamp(0.5 + 0.5 * uWave1 * uWave2, 0.0, 1.0), 1.9);
                            float underRibbon = pow(smoothstep(0.35, 0.94, 0.5 + 0.5 * sin(uAcross * 0.11 + sin(uAlong * 0.05 - uTime * 2.6) * 1.6)), 2.2);

                            // Bolle d'aria sub-glaciali che scivolano sotto la crosta ghiacciata
                            vec2 uBubCoord = vec2(uAlong - uTime * 36.0, uAcross + sin(uAlong * 0.04 - uTime * 1.8) * 7.0) * 0.095;
                            float underBubbles = pow(clamp(0.5 + 0.5 * sin(uBubCoord.x) * cos(uBubCoord.y * 1.25), 0.0, 1.0), 5.5) * (0.4 + 0.6 * underStream);

                            // 3. Reticolo di fratture cristalline 3D nitide su smartphone
                            vec2 ip = vIceWPos * 0.0175;
                            vec2 warp = vec2(
                                sin(ip.y * 2.4 + iceTex * 2.0) * 0.42,
                                cos(ip.x * 2.2 - iceTex * 2.0) * 0.42
                            );
                            float f1 = abs(fract((ip.x * 0.86 + ip.y * 0.50 + warp.x) * 0.54) - 0.5);
                            float f2 = abs(fract((ip.x * 0.46 - ip.y * 0.89 + warp.y) * 0.42 + 0.27) - 0.5);
                            float f3 = abs(fract((ip.x * 0.92 - ip.y * 0.38 - warp.x * 0.7) * 0.85 + 0.13) - 0.5);

                            float f1Depth = abs(fract(((ip.x + 0.034) * 0.86 + (ip.y + 0.040) * 0.50 + warp.x) * 0.54) - 0.5);
                            float f2Depth = abs(fract(((ip.x + 0.028) * 0.46 - (ip.y + 0.034) * 0.89 + warp.y) * 0.42 + 0.27) - 0.5);

                            float mainCrack  = 1.0 - smoothstep(0.0, 0.022, f1);
                            float subCrack   = (1.0 - smoothstep(0.0, 0.016, f2)) * 0.82;
                            float microCrack = (1.0 - smoothstep(0.0, 0.012, f3)) * 0.50 * smoothstep(0.28, 0.75, frostBody);
                            float crackMask  = clamp(mainCrack + subCrack + microCrack, 0.0, 1.0);
                            float crackCore  = clamp((1.0 - smoothstep(0.0, 0.009, f1)) + (1.0 - smoothstep(0.0, 0.007, f2)) * 0.70, 0.0, 1.0);

                            float depthWall = clamp((1.0 - smoothstep(0.0, 0.042, f1Depth)) * 0.80 + (1.0 - smoothstep(0.0, 0.032, f2Depth)) * 0.55, 0.0, 1.0);
                            float crackBevel = clamp((1.0 - smoothstep(0.018, 0.066, f1)) * 0.62 + (1.0 - smoothstep(0.014, 0.050, f2)) * 0.40, 0.0, 1.0);

                            float scratchCoord = (vIceWPos.x * 0.82 + vIceWPos.y * 0.57) * 0.26 + sin(vIceWPos.x * 0.03) * 1.6;
                            float scratchCoord2 = (vIceWPos.x * 0.35 - vIceWPos.y * 0.93) * 0.21 + cos(vIceWPos.y * 0.03) * 1.4;
                            float scratches = pow(clamp(0.5 + 0.5 * sin(scratchCoord), 0.0, 1.0), 12.0) * 0.42
                                            + pow(clamp(0.5 + 0.5 * cos(scratchCoord2), 0.0, 1.0), 14.0) * 0.32;
                            scratches *= smoothstep(0.20, 0.78, sheetNoise);

                            vec2 viewDirXZ = normalize(uCamPos.xz - vIceWPos + vec2(0.001));
                            vec2 facetNormXZ = normalize(vec2(facetA, facetB) + vec2(0.001));
                            float viewFacet = clamp(dot(viewDirXZ, facetNormXZ) * 0.5 + 0.5, 0.0, 1.0);
                            float crystalSpec = pow(viewFacet, 4.5) * (0.45 + 0.55 * facetRidge);

                            // 4. Palette Lastre Ghiacciate Alpine (azzurro glaciale traslucido e cristallino, luminosità controllata senza abbagliamento)
                            float bloomBal = clamp(uBloomActive, 0.0, 1.0);
                            vec3 windowIceCol     = mix(vec3(0.195, 0.460, 0.685), vec3(0.155, 0.375, 0.575), bloomBal);
                            vec3 fairyGlacierCol  = mix(vec3(0.350, 0.630, 0.820), vec3(0.280, 0.515, 0.695), bloomBal);
                            vec3 brightCrystalCol = mix(vec3(0.550, 0.775, 0.905), vec3(0.440, 0.645, 0.785), bloomBal);
                            vec3 frostRimeCol     = mix(vec3(0.680, 0.840, 0.940), vec3(0.570, 0.735, 0.855), bloomBal);
                            vec3 balFairyTex      = mix(fairyIceTex, vec3(0.24 + iceTex * 0.24, 0.45 + iceTex * 0.24, 0.64 + iceTex * 0.20), bloomBal);

                            vec3 slabCol = mix(windowIceCol, fairyGlacierCol, smoothstep(0.08, 0.55, frostBody));
                            slabCol = mix(slabCol, brightCrystalCol, smoothstep(0.45, 0.85, frostBody * (0.65 + 0.35 * facetSlope)));
                            slabCol = mix(slabCol, balFairyTex, 0.24);
                            slabCol *= mix(0.92, mix(1.06, 1.04, bloomBal), facetSlope);

                            // Correnti d'acqua e bolle che scorrono sotto la lastra, visibili attraverso le finestre di ghiaccio trasparente
                            float subFlowVis = (0.45 + 0.55 * clearWindow) * (1.0 - crackMask * 0.8);
                            vec3 subFlowGlow = mix(
                                mix(vec3(0.14, 0.41, 0.65), vec3(0.11, 0.33, 0.54), bloomBal),
                                mix(vec3(0.42, 0.72, 0.88), vec3(0.33, 0.59, 0.75), bloomBal),
                                clamp(underStream * 0.55 + underRibbon * 0.60, 0.0, 1.0)
                            );
                            slabCol = mix(slabCol, subFlowGlow, subFlowVis * (mix(0.32, 0.25, bloomBal) + mix(0.30, 0.24, bloomBal) * underRibbon));
                            slabCol += mix(vec3(0.64, 0.84, 0.95), vec3(0.49, 0.70, 0.84), bloomBal) * (underBubbles * subFlowVis * mix(0.42, 0.28, bloomBal));

                            // Rifrazione azzurrina sulle creste sfaccettate e brina alpina
                            slabCol += mix(vec3(0.10, 0.24, 0.36), vec3(0.08, 0.18, 0.28), bloomBal) * (facetRidge * mix(0.40, 0.25, bloomBal));
                            slabCol = mix(slabCol, frostRimeCol, snowRime * mix(0.46, 0.34, bloomBal));

                            // Bisello 3D interno delle fratture in blu zaffiro glaciale
                            float shadowMask = clamp(depthWall * 0.72 + crackBevel * 0.42, 0.0, 0.82) * (1.0 - crackMask);
                            slabCol = mix(slabCol, mix(vec3(0.125, 0.315, 0.520), vec3(0.100, 0.250, 0.425), bloomBal), shadowMask);

                            // Alone di pressione cristallino sotto i passi del giocatore
                            float stepFrost = 0.0;
                            if (uPlayerPit.w > 0.01) {
                                float iDist = length(vIceWPos - uPlayerPit.xy);
                                if (iDist < 68.0) {
                                    float iRing = exp(-abs(iDist - 12.0) * 0.24) * 0.64 + exp(-iDist * 0.052) * 0.50;
                                    stepFrost = clamp(iRing * (0.55 + 0.45 * crackMask), 0.0, 1.0) * uPlayerPit.w;
                                }
                            }

                            // Venature di ghiaccio brillanti azzurro-cristallo (senza picchi bianchi abbaglianti)
                            float brightVeinMask = clamp(crackMask * 0.88 + scratches * 0.60 + crystalSpec * 0.46 + stepFrost * 0.65, 0.0, 1.0);
                            vec3 veinLow  = mix(vec3(0.56, 0.79, 0.93), vec3(0.46, 0.67, 0.82), bloomBal);
                            vec3 veinHigh = mix(vec3(0.76, 0.90, 0.98), vec3(0.68, 0.82, 0.92), bloomBal);
                            vec3 veinCol = mix(veinLow, veinHigh, clamp(crackCore * 0.85 + crystalSpec * 0.60 + stepFrost * 0.50, 0.0, 1.0));
                            slabCol = mix(slabCol, veinCol, brightVeinMask * mix(0.82, 0.70, bloomBal));

                            vec3 baseIceCol = slabCol;
                            float hiScale = mix(0.74, 0.34, bloomBal);
                            vec3 iceHighlightCol = veinCol * (crackMask * 0.34 + crackCore * 0.28 + crystalSpec * 0.26 + scratches * 0.20 + stepFrost * 0.32) * hiScale;

                            diffuseColor.rgb = slabCol;
                            totalEmissiveRadiance = mix(
                                vec3(0.045, 0.145, 0.265),
                                vec3(0.155, 0.390, 0.575),
                                clamp(frostBody * 0.35 + crackMask * 0.65 + underRibbon * 0.40 + stepFrost * 0.60, 0.0, 1.0)
                            ) * mix(0.32, 0.17, bloomBal);

                            // Opacità vitrea calibrata: 0.38..0.52 nelle finestre trasparenti per lasciar vedere l'acqua che scorre sotto, 0.88..0.94 su crepe e brina
                            float slabOpacity = mix(0.38, 0.78, clamp(frostBody * 0.78 + snowRime * 0.36 - clearWindow * 0.24, 0.0, 1.0));
                            diffuseColor.a = clamp(max(slabOpacity, crackMask * 0.93), 0.38, 0.94) * clamp(opacity / 0.80, 0.0, 1.0);
                            `
                        ).replace(
                            '#include <tonemapping_fragment>',
                            `
                            // Lastre di ghiaccio in spazio lineare prima di encodings_fragment e fog_fragment (nebbia/oscurità e sRGB coerenti)
                            float baseIceLum = max(0.06, dot(baseIceCol, vec3(0.299, 0.587, 0.114)));
                            float litIceLum = dot(gl_FragColor.rgb, vec3(0.299, 0.587, 0.114));
                            float iceGainMax = mix(1.12, 1.04, clamp(uBloomActive, 0.0, 1.0));
                            float iceLumGain = clamp(litIceLum / baseIceLum, 0.88, iceGainMax);
                            gl_FragColor.rgb = baseIceCol * iceLumGain + iceHighlightCol;

                            float iceKnee = mix(0.86, 0.72, clamp(uBloomActive, 0.0, 1.0));
                            float iceHead = mix(0.18, 0.10, clamp(uBloomActive, 0.0, 1.0));
                            float maxIceC = max(gl_FragColor.r, max(gl_FragColor.g, gl_FragColor.b));
                            if (maxIceC > iceKnee) {
                                float overIce = maxIceC - iceKnee;
                                float compIce = iceKnee + (iceHead * overIce) / (iceHead + overIce);
                                gl_FragColor.rgb *= (compIce / maxIceC);
                            }
                            #include <tonemapping_fragment>
                            `
                        );
                    };
                    cachedIceMat._isGlobalCached = true;
                    window.GLOBAL_ICE_MAT = cachedIceMat;
                }
                this.iceMat = window.GLOBAL_ICE_MAT;
                this.iceMat.opacity = 0.80;

                this.meshIceFloor = new THREE.Mesh(pitAreaGeo, this.iceMat);
                this.meshIceFloor.position.set(0, -8.5, 0);
                this.meshIceFloor.receiveShadow = true;
                this.meshIceFloor.renderOrder = 2;
                this.meshIceFloor.visible = (themeIdx === 2);
                this.mapGroup.add(this.meshIceFloor);
            }
        }

        if (pitFloorCount > 0 && pitAreaGeo) {
            const isPitAt = (tx, ty) => (tx >= 0 && tx < this.width && ty >= 0 && ty < this.height && this.grid[tx][ty] === 5);

            if (!window.GLOBAL_PIT_SKIRT_ALPHA) {
                const ac = document.createElement('canvas');
                ac.width = 256; ac.height = 128;
                const actx = ac.getContext('2d');
                const img = actx.createImageData(256, 128);
                const d = img.data;
                for (let py = 0; py < 128; py++) {
                    const vNorm = 1.0 - (py / 127);
                    for (let px = 0; px < 256; px++) {
                        let alphaVal = 0;
                        if (py <= 12) {
                            alphaVal = 255;
                        } else if (py < 124) {
                            const ang = (px / 256) * Math.PI * 2;
                            const wisp = Math.sin(ang * 5) * 0.14 + Math.cos(ang * 11 + 1.3) * 0.09 + Math.sin(ang * 21 + py * 0.07) * 0.06;
                            let t = (vNorm - 0.07 + wisp * Math.sin(vNorm * Math.PI)) / 0.82;
                            t = Math.max(0, Math.min(1, t));
                            t = t * t * (3.0 - 2.0 * t);
                            alphaVal = Math.max(0, Math.min(255, Math.round(t * 255)));
                        }
                        const idx = (py * 256 + px) * 4;
                        d[idx] = alphaVal; d[idx + 1] = alphaVal; d[idx + 2] = alphaVal; d[idx + 3] = 255;
                    }
                }
                actx.putImageData(img, 0, 0);
                window.GLOBAL_PIT_SKIRT_ALPHA = new THREE.CanvasTexture(ac);
                window.GLOBAL_PIT_SKIRT_ALPHA.wrapS = THREE.RepeatWrapping;
                window.GLOBAL_PIT_SKIRT_ALPHA.wrapT = THREE.ClampToEdgeWrapping;
            }

            if (activeMats.dirt.map && activeMats.dirt.map.wrapS !== THREE.RepeatWrapping) {
                activeMats.dirt.map.wrapS = THREE.RepeatWrapping;
                activeMats.dirt.map.wrapT = THREE.RepeatWrapping;
                activeMats.dirt.map.needsUpdate = true;
            }

            const pitPalettes = [0, 1, 2].map((t) => {
                const th = MAP_THEMES[t];
                return {
                    dirt: new THREE.Color(th.dirt),
                    grass: new THREE.Color(th.grass),
                    rock: new THREE.Color(th.rock),
                    wall: new THREE.Color(th.wall),
                    deep: (t === 1)
                        ? { r: 0.68, g: 0.24, b: 0.07 }
                        : ((t === 0) ? { r: 0.16, g: 0.52, b: 0.78 } : { r: 0.14, g: 0.36, b: 0.56 }),
                    shoreD0: (t === 2) ? 3.5 : (t === 0 ? 4.5 : 6.6),
                    shoreD1: (t === 2) ? 19.5 : (t === 0 ? 28.0 : 21.5)
                };
            });
            const activePal = pitPalettes[themeIdx];
            this.initialRockColor = activePal.rock.clone();
            this.shoreInitialY = (themeIdx === 2) ? -8.38 : (themeIdx === 0 ? -17.26 : -17.35);
            this.padInitialY = (themeIdx === 2) ? -8.25 : -17.12;

            // Pesi canonici [dirt, grass, rock] per calcolare esattamente i colori vertice di ogni tema senza derive cromatiche
            const sampleTileWeights = (tx, ty) => {
                if (tx < 0 || tx >= this.width || ty < 0 || ty >= this.height) return [1, 0, 0];
                if (this.grid[tx][ty] !== 2 && this.grid[tx][ty] !== 3) return [1, 0, 0];
                let nRaw = (Math.sin(tx * 0.3) + Math.cos(ty * 0.3)) / 2.0;
                let prng = Math.abs(Math.sin(tx * 12.9898 + ty * 78.233)) * 43758.5453;
                prng = prng - Math.floor(prng);
                let val = prng * 0.4 + (nRaw * 0.6 + 0.5);
                if (val <= 0.35) return [1, 0, 0];
                if (val < 0.70) return [0, 1, 0];
                return [0, 0, 1];
            };

            const rawEdges = [];
            const startMap = new Map();
            const addRawEdge = (vx0, vy0, vx1, vy1, pitX, pitY, adjX, adjY) => {
                const idx = rawEdges.length;
                const dx = vx1 - vx0, dy = vy1 - vy0;
                rawEdges.push({ vx0, vy0, vx1, vy1, dx, dy, inX: -dy, inY: dx, pitX, pitY, adjX, adjY, used: false });
                const key = vx0 * 1000 + vy0;
                if (!startMap.has(key)) startMap.set(key, []);
                startMap.get(key).push(idx);
            };

            for (let gx = 0; gx < this.width; gx++) {
                for (let gy = 0; gy < this.height; gy++) {
                    if (!isPitAt(gx, gy)) continue;
                    if (!isPitAt(gx, gy - 1)) addRawEdge(gx, gy, gx + 1, gy, gx, gy, gx, gy - 1);
                    if (!isPitAt(gx + 1, gy)) addRawEdge(gx + 1, gy, gx + 1, gy + 1, gx, gy, gx + 1, gy);
                    if (!isPitAt(gx, gy + 1)) addRawEdge(gx + 1, gy + 1, gx, gy + 1, gx, gy, gx, gy + 1);
                    if (!isPitAt(gx - 1, gy)) addRawEdge(gx, gy + 1, gx, gy, gx, gy, gx - 1, gy);
                }
            }

            const pitLoops = [];
            for (let i = 0; i < rawEdges.length; i++) {
                if (rawEdges[i].used) continue;
                const loop = [];
                let currIdx = i, guard = 0;
                while (currIdx !== -1 && !rawEdges[currIdx].used && guard++ < 4000) {
                    const e = rawEdges[currIdx];
                    e.used = true;
                    loop.push(e);
                    const candidates = startMap.get(e.vx1 * 1000 + e.vy1);
                    if (!candidates) break;
                    let chosen = -1;
                    for (let c = 0; c < candidates.length; c++) {
                        const cIdx = candidates[c];
                        if (!rawEdges[cIdx].used) {
                            if (rawEdges[cIdx].dx === e.inX && rawEdges[cIdx].dy === e.inY) { chosen = cIdx; break; }
                            if (chosen === -1) chosen = cIdx;
                        }
                    }
                    currIdx = chosen;
                }
                if (loop.length >= 4) pitLoops.push(loop);
            }

            const apronPos = [], apronNorm = [], apronUVs = [], apronIdx = [];
            const skirtPos = [], skirtUVs = [], skirtThemeCols = [[], [], []], skirtIdx = [];
            const bankPos = [], bankUVs = [], bankThemeCols = [[], [], []], bankIdx = [];
            const shorePos = [], shoreAttr = [], shoreThemeXZ = [[], [], []], shoreIdx = [];
            const seamPairs = [];
            const rimStoneSpawns = [], padSpawns = [], accentSpawns = [];
            const reedDummy = new THREE.Object3D();

            let vOffApron = 0, vOffSkirt = 0, vOffBank = 0, vOffShore = 0;
            const SUB = 4, ROWS = 6, S_ROWS = 3;
            const INSET = 11.0;

            for (let L = 0; L < pitLoops.length; L++) {
                const loop = pitLoops[L];
                const M = loop.length;
                const pts = [];

                for (let i = 0; i < M; i++) {
                    const prev = loop[(i - 1 + M) % M];
                    const curr = loop[i];
                    const tileW = sampleTileWeights(curr.adjX, curr.adjY);
                    const prevW = sampleTileWeights(prev.adjX, prev.adjY);

                    for (let s = 0; s < SUB; s++) {
                        const t = s / SUB;
                        const bx = (curr.vx0 + curr.dx * t) * TILE_SIZE;
                        const bz = (curr.vy0 + curr.dy * t) * TILE_SIZE;

                        let mx0 = curr.inX, mz0 = curr.inY;
                        let wd = tileW[0], wg = tileW[1], wr = tileW[2];
                        let turn = 0;

                        if (s === 0) {
                            turn = prev.dx * curr.dy - prev.dy * curr.dx;
                            if (turn !== 0) {
                                mx0 = prev.inX + curr.inX;
                                mz0 = prev.inY + curr.inY;
                            }
                            wd = (tileW[0] + prevW[0]) * 0.5;
                            wg = (tileW[1] + prevW[1]) * 0.5;
                            wr = (tileW[2] + prevW[2]) * 0.5;
                        }

                        const phase = L * 2.71;
                        const w1 = Math.sin(bx * 0.033 + bz * 0.041 + phase) * 3.8;
                        const w2 = Math.cos(bx * 0.078 - bz * 0.064 + phase * 1.6) * 2.1;
                        const push = INSET + (s === 0 ? w1 * 0.35 : (w1 + w2));

                        pts.push({
                            bx: bx - mx0 * 0.5,
                            bz: bz - mz0 * 0.5,
                            px: bx + mx0 * push,
                            pz: bz + mz0 * push,
                            pitX: curr.pitX,
                            pitY: curr.pitY,
                            isCorner: (s === 0 && turn !== 0),
                            wd, wg, wr
                        });
                    }
                }

                const N = pts.length;
                for (let pass = 0; pass < 4; pass++) {
                    const nPX = new Float32Array(N), nPZ = new Float32Array(N);
                    const nD = new Float32Array(N), nG = new Float32Array(N), nR = new Float32Array(N);
                    for (let k = 0; k < N; k++) {
                        const p0 = pts[(k - 1 + N) % N], p1 = pts[k], p2 = pts[(k + 1) % N];
                        nPX[k] = p0.px * 0.25 + p1.px * 0.5 + p2.px * 0.25;
                        nPZ[k] = p0.pz * 0.25 + p1.pz * 0.5 + p2.pz * 0.25;
                        nD[k] = p0.wd * 0.25 + p1.wd * 0.5 + p2.wd * 0.25;
                        nG[k] = p0.wg * 0.25 + p1.wg * 0.5 + p2.wg * 0.25;
                        nR[k] = p0.wr * 0.25 + p1.wr * 0.5 + p2.wr * 0.25;
                    }
                    for (let k = 0; k < N; k++) {
                        pts[k].px = nPX[k]; pts[k].pz = nPZ[k];
                        pts[k].wd = nD[k]; pts[k].wg = nG[k]; pts[k].wr = nR[k];
                    }
                }

                // Salva il poligono smussato reale della fossa per il calcolo esatto dell'altezza del giocatore
                let pMinX = Infinity, pMaxX = -Infinity, pMinZ = Infinity, pMaxZ = -Infinity;
                const polyCoords = new Float32Array(N * 2);
                for (let k = 0; k < N; k++) {
                    const px = pts[k].px, pz = pts[k].pz;
                    polyCoords[k * 2] = px;
                    polyCoords[k * 2 + 1] = pz;
                    if (px < pMinX) pMinX = px;
                    if (px > pMaxX) pMaxX = px;
                    if (pz < pMinZ) pMinZ = pz;
                    if (pz > pMaxZ) pMaxZ = pz;
                }
                this.pitPolys.push({ minX: pMinX, maxX: pMaxX, minZ: pMinZ, maxZ: pMaxZ, coords: polyCoords });

                let totalLen = 0;
                for (let k = 0; k < N; k++) {
                    const prevP = pts[(k - 1 + N) % N];
                    const currP = pts[k];
                    const nextP = pts[(k + 1) % N];

                    const dxA = currP.px - prevP.px, dzA = currP.pz - prevP.pz;
                    const dxB = nextP.px - currP.px, dzB = nextP.pz - currP.pz;
                    const lA = Math.hypot(dxA, dzA) || 1, lB = Math.hypot(dxB, dzB) || 1;
                    currP.arc = totalLen;
                    totalLen += lB;

                    const nAx = -dzA / lA, nAz = dxA / lA;
                    const nBx = -dzB / lB, nBz = dxB / lB;
                    let nx = nAx + nBx, nz = nAz + nBz;
                    const nl = Math.hypot(nx, nz) || 1;
                    nx /= nl; nz /= nl;

                    const dot = Math.max(0.68, nx * nBx + nz * nBz);
                    const mScale = Math.min(1.28, 1.0 / dot);
                    currP.nx = nx; currP.nz = nz;
                    currP.mx = nx * mScale; currP.mz = nz * mScale;
                }

                const repeatCycles = Math.max(2, Math.round(totalLen / (TILE_SIZE * 1.35)));
                const loopBankStart = vOffBank;

                for (let k = 0; k <= N; k++) {
                    const p = pts[k % N];
                    const uSeamless = (k === N) ? repeatCycles : ((p.arc / (totalLen || 1)) * repeatCycles);
                    const tx = p.nz, tz = -p.nx;

                    const swell = 0.5 + 0.5 * Math.sin(uSeamless * Math.PI * 2.0 + L) * Math.cos(uSeamless * Math.PI * 4.0 - L * 0.7);
                    const crag = Math.sin(p.px * 0.11 + p.pz * 0.14) * 0.55 + Math.cos(p.px * 0.18 - p.pz * 0.13) * 0.35;
                    const rimH = 0.65 + swell * 1.65 + Math.max(0, crag) * 0.45;
                    const sunDot = (-p.nx * 0.65 - p.nz * 0.76);
                    const dirShade = 0.85 + sunDot * 0.15;

                    const ax0 = p.bx, az0 = p.bz;
                    const ax1 = p.px + p.mx * 1.4, az1 = p.pz + p.mz * 1.4;
                    apronPos.push(ax0, 0.0, az0, ax1, 0.0, az1);
                    apronNorm.push(0, 1, 0, 0, 1, 0);
                    apronUVs.push(ax0 / TILE_SIZE, 1.0 - (az0 / TILE_SIZE), ax1 / TILE_SIZE, 1.0 - (az1 / TILE_SIZE));

                    const sDists = [-21.0, -8.5, 1.2];
                    const sHeights = [0.43, 0.46 + rimH * 0.12, 0.52 + rimH * 0.35];
                    const sVs = [0.0, 0.54, 1.0];
                    for (let sr = 0; sr < S_ROWS; sr++) {
                        const sx = p.px + p.mx * sDists[sr];
                        const sz = p.pz + p.mz * sDists[sr];
                        skirtPos.push(sx, sHeights[sr], sz);
                        skirtUVs.push(uSeamless, sVs[sr]);
                        const blend = sr / (S_ROWS - 1);
                        for (let t = 0; t < 3; t++) {
                            const pal = pitPalettes[t];
                            const pr = p.wd * pal.dirt.r + p.wg * pal.grass.r + p.wr * pal.rock.r;
                            const pg = p.wd * pal.dirt.g + p.wg * pal.grass.g + p.wr * pal.rock.g;
                            const pb = p.wd * pal.dirt.b + p.wg * pal.grass.b + p.wr * pal.rock.b;
                            const rimBase = (t === 1) ? pal.wall : pal.rock;
                            const rmR = (t === 2) ? 0.90 : (t === 1 ? 0.90 : 0.92);
                            const rmG = (t === 2) ? 0.94 : (t === 1 ? 0.88 : 0.98);
                            const rmB = (t === 2) ? 0.98 : (t === 1 ? 0.87 : 0.90);
                            skirtThemeCols[t].push(
                                pr * (1.0 - blend) + (rimBase.r * rmR) * blend,
                                pg * (1.0 - blend) + (rimBase.g * rmG) * blend,
                                pb * (1.0 - blend) + (rimBase.b * rmB) * blend
                            );
                        }
                    }

                    // UV fisiche proporzionate alla lunghezza d'arco e al profilo verticale 1:1 (bump/strata nitidi senza stiramenti)
                    const ledgeJit = Math.sin(p.px * 0.09 - p.pz * 0.12) * 0.85;
                    bankPos.push(p.px - p.mx * 3.8, -0.30, p.pz - p.mz * 3.8);
                    bankUVs.push(uSeamless, 0.52);
                    bankPos.push(p.px - p.mx * 1.2, rimH, p.pz - p.mz * 1.2);
                    bankUVs.push(uSeamless, 0.46);
                    bankPos.push(p.px + p.mx * (2.2 + ledgeJit * 0.45), -0.15 + crag * 0.45, p.pz + p.mz * (2.2 + ledgeJit * 0.45));
                    bankUVs.push(uSeamless, 0.40);
                    bankPos.push(p.px + p.mx * (6.6 + ledgeJit), -8.2 + crag * 0.75, p.pz + p.mz * (6.6 + ledgeJit));
                    bankUVs.push(uSeamless, 0.25);
                    bankPos.push(p.px + p.mx * (10.8 + ledgeJit * 0.7), -17.3 + crag * 0.55, p.pz + p.mz * (10.8 + ledgeJit * 0.7));
                    bankUVs.push(uSeamless, 0.11);
                    bankPos.push(p.px + p.mx * 14.8, -24.5, p.pz + p.mz * 14.8);
                    bankUVs.push(uSeamless, 0.0);

                    const crestBoost = 1.10 * dirShade;
                    for (let t = 0; t < 3; t++) {
                        const pal = pitPalettes[t];
                        const bRock = pal.rock, bWall = pal.wall, bDeep = pal.deep;
                        const midR = (bWall.r * 0.42 + bRock.r * 0.58) * dirShade * 1.08;
                        const midG = (bWall.g * 0.42 + bRock.g * 0.58) * dirShade * 1.08;
                        const midB = (bWall.b * 0.42 + bRock.b * 0.58) * dirShade * 1.08;
                        bankThemeCols[t].push(
                            bRock.r * 0.94, bRock.g * 0.94, bRock.b * 0.94,
                            bRock.r * crestBoost, bRock.g * crestBoost, bRock.b * crestBoost,
                            bRock.r * 0.98 * dirShade, bRock.g * 0.98 * dirShade, bRock.b * 0.98 * dirShade,
                            midR, midG, midB,
                            midR * 0.70 + bDeep.r * 0.30, midG * 0.70 + bDeep.g * 0.30, midB * 0.70 + bDeep.b * 0.30,
                            bDeep.r * 0.88, bDeep.g * 0.88, bDeep.b * 0.88
                        );
                        shoreThemeXZ[t].push(
                            p.px + p.mx * pal.shoreD0, p.pz + p.mz * pal.shoreD0,
                            p.px + p.mx * pal.shoreD1, p.pz + p.mz * pal.shoreD1
                        );
                    }

                    const shoreY = this.shoreInitialY;
                    shorePos.push(
                        p.px + p.mx * activePal.shoreD0, shoreY, p.pz + p.mz * activePal.shoreD0,
                        p.px + p.mx * activePal.shoreD1, shoreY, p.pz + p.mz * activePal.shoreD1
                    );
                    shoreAttr.push(uSeamless, 0.0, uSeamless, 1.0);

                    if (k < N) {
                        const h1 = Math.abs(Math.sin((k * 12.9898 + L * 7.13) * 43758.5453)) % 1;
                        const h2 = Math.abs(Math.cos((k * 78.233 + L * 3.91) * 29431.1234)) % 1;

                        if (k % 6 === 0 && h1 < 0.56) {
                            const clusterSize = h1 < 0.22 ? 3 : 2;
                            for (let c = 0; c < clusterSize; c++) {
                                const hc = (h2 + c * 0.37) % 1;
                                const isMain = (c === 0);
                                const dSt = isMain ? (-1.6 - hc * 2.2) : (-3.5 - hc * 9.5);
                                const tJit = (c - 0.5) * (isMain ? 2.5 : 8.5);
                                const sx = isMain ? (4.0 + h1 * 2.4) : (1.5 + hc * 1.7);
                                const sy = isMain ? (1.6 + hc * 1.1) : (0.85 + h1 * 0.75);
                                const sz = isMain ? (3.2 + hc * 2.0) : (1.3 + h1 * 1.5);
                                const baseH = dSt > -2.5 ? rimH * 0.65 : 0.35;
                                rimStoneSpawns.push({
                                    x: p.px + p.mx * dSt + tx * tJit,
                                    y: baseH + sy * 0.22,
                                    z: p.pz + p.mz * dSt + tz * tJit,
                                    rx: (hc - 0.5) * 0.32,
                                    ry: Math.atan2(p.nx, p.nz) + hc * Math.PI,
                                    rz: (h1 - 0.5) * 0.32,
                                    sx, sy, sz,
                                    shade: 0.80 + hc * 0.34
                                });
                            }
                        }

                        if (k % 3 === 1 && h2 < (themeIdx === 0 ? 0.54 : 0.24) && idxInteractiveGrass < maxGrassClusters) {
                            const blades = (themeIdx === 0 && h1 > 0.50) ? 3 : 2;
                            for (let b = 0; b < blades && idxInteractiveGrass < maxGrassClusters; b++) {
                                const dGr = -5.2 - ((h1 + b * 0.29) % 1) * 8.0;
                                const tGr = (b - 1) * 3.0 + (h2 - 0.5) * 2.4;
                                reedDummy.position.set(p.px + p.mx * dGr + tx * tGr, 0.48, p.pz + p.mz * dGr + tz * tGr);
                                const gScale = (themeIdx === 0 ? 0.38 : 0.32) + ((h1 + b * 0.19) % 1) * 0.18;
                                reedDummy.scale.set(gScale, gScale, gScale);
                                reedDummy.rotation.set(
                                    (h1 - 0.5) * 0.08,
                                    h1 * Math.PI * 2 + b,
                                    (h2 - 0.5) * 0.08
                                );
                                reedDummy.updateMatrix();
                                interactiveGrassMesh.setMatrixAt(idxInteractiveGrass++, reedDummy.matrix);
                            }
                        }

                        if (k % 5 === 2 && h1 < 0.42) {
                            const padDist = 14.5 + h2 * 8.5;
                            const wx = p.px + p.mx * padDist, wz = p.pz + p.mz * padDist;
                            if (isPitAt(Math.floor(wx / TILE_SIZE), Math.floor(wz / TILE_SIZE))) {
                                padSpawns.push({ x: wx, z: wz, scale: 0.72 + h2 * 0.52, rot: h1 * Math.PI * 2 });
                                if (h2 > 0.52) {
                                    accentSpawns.push({ x: wx, y: 0.27, z: wz, scale: 0.78 + h1 * 0.38, rot: h2 * Math.PI * 2, tiltX: 0, tiltZ: 0 });
                                }
                            }
                        }
                    }
                }

                seamPairs.push([loopBankStart, vOffBank + N * ROWS]);

                for (let k = 0; k < N; k++) {
                    const apA = vOffApron + k * 2, apB = apA + 1, apC = apA + 2, apD = apA + 3;
                    apronIdx.push(apA, apB, apC, apB, apD, apC);

                    for (let sr = 0; sr < S_ROWS - 1; sr++) {
                        const sA = vOffSkirt + k * S_ROWS + sr;
                        const sB = sA + 1;
                        const sC = vOffSkirt + (k + 1) * S_ROWS + sr;
                        const sD = sC + 1;
                        skirtIdx.push(sA, sB, sC, sB, sD, sC);
                    }

                    for (let r = 0; r < ROWS - 1; r++) {
                        const bA = vOffBank + k * ROWS + r;
                        const bB = bA + 1;
                        const bC = vOffBank + (k + 1) * ROWS + r;
                        const bD = bC + 1;
                        bankIdx.push(bA, bB, bC, bB, bD, bC);
                    }

                    const shA = vOffShore + k * 2, shB = shA + 1, shC = shA + 2, shD = shA + 3;
                    shoreIdx.push(shA, shB, shC, shB, shD, shC);
                }

                vOffApron += (N + 1) * 2;
                vOffSkirt += (N + 1) * S_ROWS;
                vOffBank += (N + 1) * ROWS;
                vOffShore += (N + 1) * 2;
            }

            if (apronIdx.length > 0) {
                const apronGeo = new THREE.BufferGeometry();
                apronGeo.setAttribute('position', new THREE.Float32BufferAttribute(apronPos, 3));
                apronGeo.setAttribute('normal', new THREE.Float32BufferAttribute(apronNorm, 3));
                apronGeo.setAttribute('uv', new THREE.Float32BufferAttribute(apronUVs, 2));
                apronGeo.setIndex(apronIdx);
                apronGeo.computeBoundingSphere();

                const meshPitApron = new THREE.Mesh(apronGeo, activeMats.dirt);
                meshPitApron.renderOrder = -10;
                meshPitApron.receiveShadow = true;
                this.meshPitApron = meshPitApron;
                this.mapGroup.add(meshPitApron);
            }

            this.pitShoreThemeXZ = [
                new Float32Array(shoreThemeXZ[0]),
                new Float32Array(shoreThemeXZ[1]),
                new Float32Array(shoreThemeXZ[2])
            ];

            const bankVars = ['', '_lava', '_ice'];
            const skirtTextures = bankVars.map((bv) => {
                const tex = Preloader.textures['rock' + bv];
                if (tex) { tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping; }
                return tex;
            });
            const bankWallTextures = bankVars.map((bv) => {
                const tex = Preloader.textures['wall' + bv] || Preloader.textures['rock' + bv];
                if (tex) { tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping; }
                return tex;
            });

            if (skirtIdx.length > 0) {
                this.pitSkirtThemeCols = [
                    new Float32Array(skirtThemeCols[0]),
                    new Float32Array(skirtThemeCols[1]),
                    new Float32Array(skirtThemeCols[2])
                ];
                const skirtGeo = new THREE.BufferGeometry();
                skirtGeo.setAttribute('position', new THREE.Float32BufferAttribute(skirtPos, 3));
                skirtGeo.setAttribute('uv', new THREE.Float32BufferAttribute(skirtUVs, 2));
                skirtGeo.setAttribute('color', new THREE.Float32BufferAttribute(this.pitSkirtThemeCols[themeIdx].slice(), 3));
                skirtGeo.setIndex(skirtIdx);
                skirtGeo.computeVertexNormals();
                skirtGeo.computeBoundingSphere();

                if (!window.GLOBAL_PIT_SKIRT_MATS) window.GLOBAL_PIT_SKIRT_MATS = {};
                for (let sIdx = 0; sIdx < 3; sIdx++) {
                    const specPit = Game.getThemeMaterialSpec(sIdx);
                    const sTex = skirtTextures[sIdx];
                    if (!window.GLOBAL_PIT_SKIRT_MATS[sIdx]) {
                        const cachedSkirtMat = new THREE.MeshPhongMaterial({
                            color: 0xffffff,
                            map: sTex,
                            alphaMap: window.GLOBAL_PIT_SKIRT_ALPHA,
                            vertexColors: true,
                            transparent: true,
                            depthWrite: false,
                            shininess: specPit.skirtShininess,
                            specular: specPit.skirtSpec
                        });
                        cachedSkirtMat._isGlobalCached = true;
                        window.GLOBAL_PIT_SKIRT_MATS[sIdx] = cachedSkirtMat;
                    }
                    const mSk = window.GLOBAL_PIT_SKIRT_MATS[sIdx];
                    mSk.color.setRGB(1, 1, 1);
                    if (sTex) mSk.map = sTex;
                    mSk.shininess = specPit.skirtShininess;
                    mSk.specular.setHex(specPit.skirtSpec);
                }
                const skirtMat = window.GLOBAL_PIT_SKIRT_MATS[themeIdx];
                const meshPitSkirt = new THREE.Mesh(skirtGeo, skirtMat);
                meshPitSkirt.renderOrder = -6;
                meshPitSkirt.receiveShadow = true;
                this.meshPitSkirt = meshPitSkirt;
                this.mapGroup.add(meshPitSkirt);
            }

            if (bankIdx.length > 0) {
                this.pitBankThemeCols = [
                    new Float32Array(bankThemeCols[0]),
                    new Float32Array(bankThemeCols[1]),
                    new Float32Array(bankThemeCols[2])
                ];
                const bankGeo = new THREE.BufferGeometry();
                bankGeo.setAttribute('position', new THREE.Float32BufferAttribute(bankPos, 3));
                bankGeo.setAttribute('uv', new THREE.Float32BufferAttribute(bankUVs, 2));
                bankGeo.setAttribute('color', new THREE.Float32BufferAttribute(this.pitBankThemeCols[themeIdx].slice(), 3));
                bankGeo.setIndex(bankIdx);
                bankGeo.computeVertexNormals();

                const nAttr = bankGeo.attributes.normal;
                for (let s = 0; s < seamPairs.length; s++) {
                    const vA = seamPairs[s][0], vB = seamPairs[s][1];
                    for (let r = 0; r < ROWS; r++) {
                        let nx = nAttr.getX(vA + r) + nAttr.getX(vB + r);
                        let ny = nAttr.getY(vA + r) + nAttr.getY(vB + r);
                        let nz = nAttr.getZ(vA + r) + nAttr.getZ(vB + r);
                        let nl = Math.hypot(nx, ny, nz) || 1;
                        nx /= nl; ny /= nl; nz /= nl;
                        nAttr.setXYZ(vA + r, nx, ny, nz);
                        nAttr.setXYZ(vB + r, nx, ny, nz);
                    }
                }
                nAttr.needsUpdate = true;
                bankGeo.computeBoundingSphere();

                if (!window.GLOBAL_PIT_BANK_MATS) window.GLOBAL_PIT_BANK_MATS = {};
                for (let bIdx = 0; bIdx < 3; bIdx++) {
                    const specPit = Game.getThemeMaterialSpec(bIdx);
                    const bTex = bankWallTextures[bIdx];
                    const wantBump = !AppSettings.usePrimaryBump
                        ? null
                        : ((typeof PcUltraGraphics !== 'undefined' && PcUltraGraphics.getHeightBumpMap && bTex) ? (PcUltraGraphics.getHeightBumpMap(bTex) || bTex) : bTex);
                    if (!window.GLOBAL_PIT_BANK_MATS[bIdx]) {
                        const cachedBankMat = new THREE.MeshPhongMaterial({
                            color: 0xffffff,
                            map: bTex,
                            bumpMap: wantBump,
                            bumpScale: 0.24,
                            vertexColors: true,
                            shininess: specPit.bankShininess,
                            specular: specPit.bankSpec
                        });
                        cachedBankMat.customProgramCacheKey = () => 'pit_bank_triplanar_v2_b' + bIdx;
                        cachedBankMat.onBeforeCompile = (shader) => {
                            shader.vertexShader = `
                                varying vec3 vPitWPos;
                                varying vec3 vPitWNorm;
                            ` + shader.vertexShader.replace(
                                '#include <project_vertex>',
                                `
                                vec4 pitWp = modelMatrix * vec4(transformed, 1.0);
                                vPitWPos = pitWp.xyz;
                                vPitWNorm = normalize(mat3(modelMatrix) * objectNormal);
                                #include <project_vertex>
                                `
                            );
                            let frag = `
                                varying vec3 vPitWPos;
                                varying vec3 vPitWNorm;
                            ` + shader.fragmentShader;
                            frag = frag.replace(
                                '#include <map_fragment>',
                                `
                                #ifdef USE_MAP
                                    vec3 pWN = normalize(vPitWNorm);
                                    vec3 pTri = pow(abs(pWN), vec3(3.8));
                                    pTri /= max(0.0001, pTri.x + pTri.y + pTri.z);
                                    // Proiezione triplanare world-space nitida dedicata alle pareti verticali interne delle fosse
                                    vec4 pTxX = texture2D(map, vec2(vPitWPos.z * 0.0135, vPitWPos.y * 0.030));
                                    vec4 pTxY = texture2D(map, vec2(vPitWPos.x * 0.0120, vPitWPos.z * 0.0120));
                                    vec4 pTxZ = texture2D(map, vec2(vPitWPos.x * 0.0135, vPitWPos.y * 0.030));
                                    vec4 pTriCol = pTxX * pTri.x + pTxY * pTri.y + pTxZ * pTri.z;
                                    pTriCol = mapTexelToLinear(pTriCol);
                                    diffuseColor *= pTriCol;
                                #endif
                                `
                            );
                            frag = frag.replace(
                                '#include <color_fragment>',
                                `
                                #include <color_fragment>
                                {
                                    vec3 cPN = normalize(vPitWNorm);
                                    float pUp = smoothstep(0.55, 0.90, cPN.y);
                                    float pSide = 1.0 - pUp;
                                    vec2 pWp = vPitWPos.xz * 0.028;
                                    float pWarp = sin(pWp.x * 1.9 + cos(pWp.y * 1.7) * 1.35) * 1.25 + cos(pWp.y * 2.2 - pWp.x * 1.5) * 0.78;
                                    // Strati rocciosi orizzontali ben scolpiti e fratture verticali leggibili anche su pareti basse
                                    float pStrata = sin(vPitWPos.y * 0.58 + pWarp) * pSide;
                                    float pFine = sin(vPitWPos.y * 1.24 - pWarp * 0.85 + pWp.x * 3.1) * pSide;
                                    float pLedge = smoothstep(0.45, 0.92, pStrata) * 0.11;
                                    float pBlock = 0.5 + 0.30 * sin(pWp.x * 1.25 + cos(pWp.y * 1.15) * 1.5) + 0.20 * cos(pWp.y * 1.45 - pWp.x * 0.95);
                                    float pCrackA = 1.0 - smoothstep(0.0, 0.15, abs(sin(pWp.x * 3.4 + pWp.y * 2.8 + pWarp * 0.55)));
                                    float pCrackB = 1.0 - smoothstep(0.0, 0.13, abs(cos(pWp.x * 4.8 - pWp.y * 4.1 - vPitWPos.y * 0.18)));
                                    float pCrevice = clamp(pCrackA * 0.68 + pCrackB * 0.48, 0.0, 1.0) * (0.35 + 0.65 * pSide);
                                    float depthAO = smoothstep(-21.0, 0.5, vPitWPos.y);
                                    float pRockMod = mix(0.76, 1.08, depthAO) * (0.88 + 0.20 * pBlock + 0.17 * pStrata + 0.08 * pFine + pLedge - 0.28 * pCrevice);
                                    diffuseColor.rgb *= pRockMod;
                                    ${bIdx === 0 ? `
                                    float wetBand = 1.0 - smoothstep(-18.5, -10.5, vPitWPos.y);
                                    diffuseColor.rgb *= mix(1.0, 0.62, wetBand);
                                    float rimMoss = smoothstep(-4.0, 0.4, vPitWPos.y) * smoothstep(0.35, 0.78, pBlock) * (0.35 + 0.65 * pUp);
                                    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.14, 0.24, 0.11), rimMoss * 0.26);
                                    ` : (bIdx === 1 ? `
                                    float charBand = 1.0 - smoothstep(-18.0, -8.0, vPitWPos.y);
                                    diffuseColor.rgb *= mix(1.0, 0.68, charBand);
                                    ` : `
                                    float frostBand = (1.0 - smoothstep(-10.5, -3.5, vPitWPos.y)) * smoothstep(-18.0, -9.0, vPitWPos.y);
                                    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.56, 0.76, 0.90), frostBand * 0.24);
                                    `)}
                                }
                                `
                            );
                            if (bIdx === 1) {
                                frag = frag.replace(
                                    '#include <emissivemap_fragment>',
                                    `
                                    #include <emissivemap_fragment>
                                    {
                                        vec3 ePN = normalize(vPitWNorm);
                                        float lavaProx = 1.0 - smoothstep(-18.2, -7.2, vPitWPos.y);
                                        float sideFactor = 1.0 - smoothstep(0.55, 0.92, ePN.y);
                                        totalEmissiveRadiance += vec3(0.95, 0.26, 0.04) * (lavaProx * lavaProx * sideFactor * 0.48);
                                    }
                                    `
                                );
                            }
                            shader.fragmentShader = frag;
                        };
                        cachedBankMat._isGlobalCached = true;
                        window.GLOBAL_PIT_BANK_MATS[bIdx] = cachedBankMat;
                    }
                    const mBk = window.GLOBAL_PIT_BANK_MATS[bIdx];
                    mBk.color.setRGB(1, 1, 1);
                    if (bTex) mBk.map = bTex;
                    mBk.bumpScale = 0.24;
                    if (mBk.bumpMap !== wantBump) {
                        const bumpPresenceChanged = (!!mBk.bumpMap !== !!wantBump);
                        mBk.bumpMap = wantBump;
                        if (bumpPresenceChanged) mBk.needsUpdate = true;
                    }
                    mBk.shininess = specPit.bankShininess;
                    mBk.specular.setHex(specPit.bankSpec);
                }
                const bankMat = window.GLOBAL_PIT_BANK_MATS[themeIdx];
                const meshPitBanks = new THREE.Mesh(bankGeo, bankMat);
                meshPitBanks.renderOrder = -5;
                meshPitBanks.receiveShadow = true;
                meshPitBanks.castShadow = AppSettings.shadowsEnabled && !isTouchDevice;
                this.meshPitBanks = meshPitBanks;
                this.mapGroup.add(meshPitBanks);
            }

            if (shoreIdx.length > 0) {
                const shoreGeo = new THREE.BufferGeometry();
                shoreGeo.setAttribute('position', new THREE.Float32BufferAttribute(shorePos, 3));
                shoreGeo.setAttribute('aShoreUV', new THREE.Float32BufferAttribute(shoreAttr, 2));
                shoreGeo.setIndex(shoreIdx);
                shoreGeo.computeBoundingSphere();

                if (!window.GLOBAL_SHORE_MATS) window.GLOBAL_SHORE_MATS = {};
                for (let sIdx = 0; sIdx < 3; sIdx++) {
                    if (!window.GLOBAL_SHORE_MATS[sIdx]) {
                        const themeIdx = sIdx;
                    const cachedShoreMat = new THREE.MeshBasicMaterial({
                        color: 0xffffff,
                        transparent: true,
                        depthWrite: false,
                        polygonOffset: true,
                        polygonOffsetFactor: -1,
                        polygonOffsetUnits: -1
                    });

                    cachedShoreMat.customProgramCacheKey = () => 'pit_shore_v15_' + themeIdx;
                    cachedShoreMat.onBeforeCompile = (shader) => {
                        shader.uniforms.uTime = InteractiveGrassSystem.uniforms.uTime;
                        shader.uniforms.uBloomActive = InteractiveGrassSystem.uniforms.uBloomActive;
                        shader.vertexShader = `
                            attribute vec2 aShoreUV;
                            varying vec2 vShoreUV;
                        ` + shader.vertexShader.replace(
                            '#include <begin_vertex>',
                            `
                            #include <begin_vertex>
                            vShoreUV = aShoreUV;
                            `
                        );
                        shader.fragmentShader = `
                            uniform float uTime;
                            uniform float uBloomActive;
                            varying vec2 vShoreUV;
                        ` + shader.fragmentShader.replace(
                            '#include <color_fragment>',
                            `
                            #include <color_fragment>
                            float uArc = vShoreUV.x * 6.2831853;
                            float sDist = vShoreUV.y;
                            float deepFade = 1.0 - smoothstep(0.52, 1.0, sDist);
                            float wob = sin(uArc * 2.0 + uTime * 1.15) * 0.032 + cos(uArc * 5.0 - uTime * 0.85) * 0.018;
                            float d = clamp(sDist + wob, 0.0, 1.0);
                            ${themeIdx === 0 ? `
                                float haloFade = pow(1.0 - smoothstep(0.02, 1.0, sDist), 1.45);
                                float edgeWet = (1.0 - smoothstep(0.08, 0.34, d)) * (0.86 + 0.14 * sin(uArc * 3.0 - uTime * 1.4));
                                float shoreLap = sin(d * 28.0 - uTime * 2.35 + sin(uArc * 4.0 + uTime * 0.8) * 0.85);
                                float shoreBands = smoothstep(0.46, 0.94, shoreLap) * smoothstep(0.02, 0.12, d) * (1.0 - smoothstep(0.42, 0.96, sDist));
                                float microFoam = smoothstep(0.76, 0.98, shoreLap) * smoothstep(0.62, 0.94, 0.5 + 0.5 * sin(uArc * 19.0 + d * 12.0 - uTime * 2.1));

                                // Raccordo sponda laghetto foresta: calibrato in spazio lineare senza bagliori bianchi sul bordo
                                float sb0 = clamp(uBloomActive, 0.0, 1.0);
                                vec3 outerBankCol = mix(vec3(0.010, 0.060, 0.145), vec3(0.009, 0.054, 0.130), sb0);
                                vec3 shallowJade  = mix(vec3(0.028, 0.160, 0.330), vec3(0.025, 0.145, 0.300), sb0);
                                vec3 rimMint      = mix(vec3(0.085, 0.335, 0.550), vec3(0.075, 0.300, 0.500), sb0);
                                vec3 foamSpec     = mix(vec3(0.175, 0.485, 0.685), vec3(0.155, 0.435, 0.625), sb0);

                                vec3 haloCol = mix(outerBankCol, shallowJade, smoothstep(0.16, 0.68, haloFade));
                                haloCol = mix(haloCol, rimMint, clamp(edgeWet * 0.44 + shoreBands * 0.48, 0.0, 0.72));
                                haloCol = mix(haloCol, foamSpec, clamp(microFoam * 0.42, 0.0, 0.42));

                                float haloAlpha = clamp(haloFade * 0.34 + edgeWet * 0.16 + shoreBands * 0.20 + microFoam * 0.12, 0.0, mix(0.46, 0.38, sb0)) * (1.0 - smoothstep(0.78, 1.0, sDist));
                                diffuseColor = vec4(haloCol, haloAlpha);
                            ` : (themeIdx === 1 ? `
                                float slagNoise = clamp(sin(uArc * 5.0 + 0.8) * 0.07 + cos(uArc * 11.0 - uTime * 0.25) * 0.04 + sin(uArc * 17.0) * 0.03, -0.05, 0.10);
                                float slagCrust = 1.0 - smoothstep(0.08 + slagNoise, 0.36 + slagNoise, d);
                                float pulse = 0.84 + 0.16 * sin(uTime * 1.9 + uArc * 3.0);
                                float hotRim = (1.0 - smoothstep(0.06, 0.34, d)) * pulse;
                                float lapCrest = smoothstep(0.46, 0.94, sin(d * 20.0 - uTime * 1.8 + sin(uArc * 5.0) * 0.9)) * smoothstep(0.08, 0.26, d) * (1.0 - smoothstep(0.50, 0.95, sDist));
                                float emberGlow = 1.0 - smoothstep(0.12, 0.76, d);
                                float sb1 = clamp(uBloomActive, 0.0, 1.0);
                                vec3 slagCol = mix(vec3(0.020, 0.006, 0.005), vec3(0.09, 0.02, 0.008), pulse * 0.5);
                                vec3 hotLavaShore = mix(vec3(0.46, 0.08, 0.008), vec3(0.76, 0.32, 0.050), smoothstep(0.26, 0.88, clamp(hotRim * 0.74 + lapCrest * 0.48, 0.0, 1.0)));
                                vec3 glowCol = mix(hotLavaShore, slagCol, slagCrust * 0.58);
                                float glowAlpha = clamp(hotRim * 0.34 + lapCrest * 0.18 + emberGlow * 0.12 + slagCrust * 0.16, 0.0, mix(0.38, 0.28, sb1)) * deepFade;
                                diffuseColor = vec4(glowCol, glowAlpha);
                            ` : `
                                float frostNoise = sin(uArc * 3.0) * 0.08 + cos(uArc * 7.0 + 1.2) * 0.05 + sin(uArc * 11.0) * 0.04;
                                float rimeEdge = 1.0 - smoothstep(0.16 + frostNoise, 0.58 + frostNoise, d);
                                float crystalGlint = smoothstep(0.03, 0.14, d) * (1.0 - smoothstep(0.14, 0.30, d));
                                float innerCrack = pow(clamp(0.5 + 0.5 * sin(uArc * 14.0 + d * 18.0), 0.0, 1.0), 6.0) * rimeEdge;
                                float shoreBloomBal = clamp(uBloomActive, 0.0, 1.0);
                                vec3 rimeHi = mix(vec3(0.66, 0.84, 0.95), vec3(0.54, 0.73, 0.86), shoreBloomBal);
                                vec3 rimeCol = mix(vec3(0.16, 0.39, 0.59), rimeHi, clamp(rimeEdge * 0.68 + crystalGlint * 0.45 + innerCrack * 0.35, 0.0, 1.0));
                                float rimeAlpha = clamp(rimeEdge * 0.66 + crystalGlint * 0.22, 0.0, mix(0.76, 0.62, shoreBloomBal)) * deepFade;
                                diffuseColor = vec4(rimeCol, rimeAlpha);
                            `)}
                            `
                        );
                    };
                        cachedShoreMat._isGlobalCached = true;
                        window.GLOBAL_SHORE_MATS[sIdx] = cachedShoreMat;
                    }
                }
                const shoreMat = window.GLOBAL_SHORE_MATS[themeIdx];

                const meshShoreFoam = new THREE.Mesh(shoreGeo, shoreMat);
                meshShoreFoam.renderOrder = 3;
                this.shoreInitialY = (themeIdx === 2) ? -8.38 : (themeIdx === 0 ? -17.26 : -17.35);
                this.meshShoreFoam = meshShoreFoam;
                this.mapGroup.add(meshShoreFoam);
            }

            if (rimStoneSpawns.length > 0) {
                if (!window.GLOBAL_PIT_BOULDER_GEO) {
                    let pg = new THREE.DodecahedronGeometry(1, 1);
                    const pAttr = pg.attributes.position;
                    for (let i = 0; i < pAttr.count; i++) {
                        let vx = pAttr.getX(i), vy = pAttr.getY(i), vz = pAttr.getZ(i);
                        if (vy < -0.25) vy = -0.25 + (vy + 0.25) * 0.3;
                        const cr = 1.0 + Math.sin(vx * 3.1 + vz * 2.7) * 0.12;
                        pAttr.setXYZ(i, vx * cr, vy, vz * cr);
                    }
                    if (pg.index) {
                        const nonIdx = pg.toNonIndexed();
                        pg.dispose();
                        window.GLOBAL_PIT_BOULDER_GEO = nonIdx;
                    } else {
                        window.GLOBAL_PIT_BOULDER_GEO = pg;
                    }
                    window.GLOBAL_PIT_BOULDER_GEO._isGlobalCached = true;
                    window.GLOBAL_PIT_BOULDER_GEO.computeVertexNormals();
                    window.GLOBAL_PIT_BOULDER_GEO.boundingSphere = window.GLOBAL_GIANT_SPHERE;
                }
                if (!window.GLOBAL_PIT_RIMSTONE_MATS) window.GLOBAL_PIT_RIMSTONE_MATS = {};
                const stoneWallVars = ['', '_lava', '_ice'];
                for (let rIdx = 0; rIdx < 3; rIdx++) {
                    const sv = stoneWallVars[rIdx];
                    const tStoneWall = Preloader.textures['wall' + sv] || Preloader.textures['rock' + sv];
                    const specRim = Game.getThemeMaterialSpec(rIdx);
                    if (!window.GLOBAL_PIT_RIMSTONE_MATS[rIdx]) {
                        const baseWallMat = (window.GLOBAL_THEME_MATS && window.GLOBAL_THEME_MATS[rIdx]) ? window.GLOBAL_THEME_MATS[rIdx].wall : this.wallMat;
                        const rMat = baseWallMat.clone();
                        rMat._isGlobalCached = true;
                        window.GLOBAL_PIT_RIMSTONE_MATS[rIdx] = rMat;
                    }
                    const rMat = window.GLOBAL_PIT_RIMSTONE_MATS[rIdx];
                    if (tStoneWall) rMat.map = tStoneWall;
                    rMat.shininess = specRim.rimShininess;
                    rMat.specular.setHex(specRim.rimSpec);
                }
                const rimStoneMat = window.GLOBAL_PIT_RIMSTONE_MATS[themeIdx];
                rimStoneMat.color.copy(this.wallMat.color);
                rimStoneMat.emissive.copy(this.wallMat.emissive);
                const meshPitRimStones = new THREE.InstancedMesh(window.GLOBAL_PIT_BOULDER_GEO, rimStoneMat, rimStoneSpawns.length);
                meshPitRimStones.renderOrder = -4;
                meshPitRimStones.receiveShadow = true;
                meshPitRimStones.castShadow = AppSettings.shadowsEnabled;

                const stoneObj = new THREE.Object3D();
                const stoneCol = new THREE.Color();
                this.pitRimStoneThemeCols = [
                    new Float32Array(rimStoneSpawns.length * 3),
                    new Float32Array(rimStoneSpawns.length * 3),
                    new Float32Array(rimStoneSpawns.length * 3)
                ];
                const rimMults = [
                    [0.96, 1.03, 0.94],
                    [1.00, 0.94, 0.90],
                    [0.80, 0.91, 1.04]
                ];
                for (let i = rimStoneSpawns.length - 1; i > 0; i--) {
                    const j = (Math.random() * (i + 1)) | 0;
                    const tmpRs = rimStoneSpawns[i];
                    rimStoneSpawns[i] = rimStoneSpawns[j];
                    rimStoneSpawns[j] = tmpRs;
                }
                for (let i = 0; i < rimStoneSpawns.length; i++) {
                    const rs = rimStoneSpawns[i];
                    stoneObj.position.set(rs.x, rs.y, rs.z);
                    stoneObj.rotation.set(rs.rx, rs.ry, rs.rz);
                    stoneObj.scale.set(rs.sx, rs.sy, rs.sz);
                    stoneObj.updateMatrix();
                    meshPitRimStones.setMatrixAt(i, stoneObj.matrix);
                    for (let t = 0; t < 3; t++) {
                        const m = rimMults[t];
                        const arrT = this.pitRimStoneThemeCols[t];
                        arrT[i * 3]     = rs.shade * m[0];
                        arrT[i * 3 + 1] = rs.shade * m[1];
                        arrT[i * 3 + 2] = (t === 2) ? Math.min(1.0, rs.shade * m[2]) : rs.shade * m[2];
                    }
                    const activeArr = this.pitRimStoneThemeCols[themeIdx];
                    stoneCol.setRGB(activeArr[i * 3], activeArr[i * 3 + 1], activeArr[i * 3 + 2]);
                    meshPitRimStones.setColorAt(i, stoneCol);
                }
                this.totalPitRimStonesSpawned = rimStoneSpawns.length;
                meshPitRimStones.count = Math.floor(rimStoneSpawns.length * (AppSettings.isLow ? 0.45 : (AppSettings.isUltra ? 1.0 : 0.75)));
                meshPitRimStones.instanceMatrix.needsUpdate = true;
                if (meshPitRimStones.instanceColor) meshPitRimStones.instanceColor.needsUpdate = true;
                this.meshPitRimStones = meshPitRimStones;
                this.mapGroup.add(meshPitRimStones);
            }

            const tempObj = new THREE.Object3D();
            const createPitPropMat = (opts) => {
                if (AppSettings.useMobileLimits || AppSettings.isLow) {
                    const { roughness, metalness, flatShading, ...lambertOpts } = opts;
                    return new THREE.MeshLambertMaterial(lambertOpts);
                }
                return new THREE.MeshStandardMaterial(opts);
            };
            const ensurePitPropTextures = () => {
                if (window.GLOBAL_PIT_PROP_TEXTURES) return window.GLOBAL_PIT_PROP_TEXTURES;
                const makeTex = (drawFn) => {
                    const c = document.createElement('canvas');
                    c.width = 64; c.height = 64;
                    const ctx = c.getContext('2d');
                    drawFn(ctx, 64);
                    const t = new THREE.CanvasTexture(c);
                    t.encoding = THREE.sRGBEncoding;
                    t.wrapS = THREE.ClampToEdgeWrapping;
                    t.wrapT = THREE.ClampToEdgeWrapping;
                    t.minFilter = THREE.LinearMipmapLinearFilter;
                    t.magFilter = THREE.LinearFilter;
                    t._isGlobalCached = true;
                    return t;
                };

                // 1) PAD FORESTA (64x64): foglia di ninfea coerente con forest_grass/forest_rock + nervature ramificate
                const padForest = makeTex((ctx, s) => {
                    const cx = s * 0.5, cy = s * 0.5, r = s * 0.49;
                    const grad = ctx.createRadialGradient(cx, cy, 2, cx, cy, r);
                    grad.addColorStop(0.0, '#223d16');
                    grad.addColorStop(0.32, '#355c22');
                    grad.addColorStop(0.76, '#2b4d1b');
                    grad.addColorStop(1.0, '#1c3312');
                    ctx.fillStyle = grad;
                    ctx.fillRect(0, 0, s, s);

                    // Screziature organiche morbide della lamina
                    for (let i = 0; i < 28; i++) {
                        const a = i * 2.39996;
                        const d = 5 + ((i * 19) % 23);
                        const px = cx + Math.cos(a) * d;
                        const py = cy + Math.sin(a) * d;
                        ctx.fillStyle = (i % 2 === 0) ? 'rgba(92,134,58,0.16)' : 'rgba(18,34,12,0.20)';
                        ctx.beginPath();
                        ctx.arc(px, py, 2.2 + (i % 3) * 1.1, 0, Math.PI * 2);
                        ctx.fill();
                    }

                    // Nervature radiali primarie + piccole ramificazioni secondarie a Y (salta lo spicchio d'intaglio in alto)
                    const veinCount = 11;
                    for (let i = 0; i < veinCount; i++) {
                        const ang = -Math.PI * 0.5 + 0.52 + (i / (veinCount - 1)) * (Math.PI * 2 - 1.04);
                        const cosA = Math.cos(ang), sinA = Math.sin(ang);
                        const len = r * (0.86 + ((i % 3) * 0.03));
                        // Ombra sottile lungo la nervatura
                        ctx.strokeStyle = 'rgba(16,32,10,0.42)';
                        ctx.lineWidth = 1.6;
                        ctx.beginPath();
                        ctx.moveTo(cx + cosA * 2.5, cy + sinA * 2.5);
                        ctx.lineTo(cx + cosA * len, cy + sinA * len);
                        ctx.stroke();

                        // Nervatura principale verde salvia-oliva
                        ctx.strokeStyle = 'rgba(116,158,76,0.72)';
                        ctx.lineWidth = 1.0;
                        ctx.beginPath();
                        ctx.moveTo(cx + cosA * 2.5, cy + sinA * 2.5);
                        ctx.lineTo(cx + cosA * len, cy + sinA * len);
                        ctx.stroke();

                        // 2 coppie di ramificazioni secondarie sottili verso il bordo
                        for (let b = 0; b < 2; b++) {
                            const frac = b === 0 ? 0.44 : 0.70;
                            const bx = cx + cosA * (len * frac);
                            const by = cy + sinA * (len * frac);
                            const bLen = (b === 0 ? 7.8 : 5.4);
                            for (let sgn = -1; sgn <= 1; sgn += 2) {
                                const ba = ang + sgn * 0.46;
                                ctx.strokeStyle = 'rgba(104,146,66,0.52)';
                                ctx.lineWidth = 0.75;
                                ctx.beginPath();
                                ctx.moveTo(bx, by);
                                ctx.lineTo(bx + Math.cos(ba) * bLen, by + Math.sin(ba) * bLen);
                                ctx.stroke();
                            }
                        }
                    }

                    // Bordo fogliare leggermente brunito + picciolo centrale
                    ctx.strokeStyle = 'rgba(20,36,12,0.55)';
                    ctx.lineWidth = 2.0;
                    ctx.beginPath(); ctx.arc(cx, cy, r - 1.0, 0, Math.PI * 2); ctx.stroke();
                    ctx.fillStyle = '#4c6e30';
                    ctx.beginPath(); ctx.arc(cx, cy, 2.4, 0, Math.PI * 2); ctx.fill();
                    ctx.fillStyle = '#1b3011';
                    ctx.beginPath(); ctx.arc(cx, cy, 1.1, 0, Math.PI * 2); ctx.fill();
                });

                // 2) PAD LAVA (64x64): lastra di scoria basaltica scura coerente con lava_rock (nessun bagliore giallo)
                const padLava = makeTex((ctx, s) => {
                    const cx = s * 0.5, cy = s * 0.5, r = s * 0.49;
                    const grad = ctx.createRadialGradient(cx, cy, 2, cx, cy, r);
                    grad.addColorStop(0.0, '#2e221e');
                    grad.addColorStop(0.68, '#201614');
                    grad.addColorStop(0.90, '#160e0d');
                    grad.addColorStop(1.0, '#3a1609');
                    ctx.fillStyle = grad;
                    ctx.fillRect(0, 0, s, s);

                    for (let i = 0; i < 36; i++) {
                        const a = i * 2.39996;
                        const d = 3 + ((i * 17) % 26);
                        ctx.fillStyle = (i % 3 === 0) ? 'rgba(66,46,40,0.34)' : 'rgba(10,6,5,0.42)';
                        ctx.beginPath();
                        ctx.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, 1.4 + (i % 3), 0, Math.PI * 2);
                        ctx.fill();
                    }
                    // Crepe basaltiche sottili con lieve calore spento rosso-ruggine
                    for (let i = 0; i < 6; i++) {
                        const a = i * (Math.PI / 3) + 0.3;
                        const mx = cx + Math.cos(a + 0.16) * 14;
                        const my = cy + Math.sin(a + 0.16) * 14;
                        const ex = cx + Math.cos(a) * (r - 2);
                        const ey = cy + Math.sin(a) * (r - 2);
                        ctx.strokeStyle = 'rgba(130,38,12,0.52)';
                        ctx.lineWidth = 1.4;
                        ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(mx, my); ctx.lineTo(ex, ey); ctx.stroke();
                        ctx.strokeStyle = 'rgba(14,8,7,0.70)';
                        ctx.lineWidth = 0.7;
                        ctx.beginPath(); ctx.moveTo(cx + 1, cy); ctx.lineTo(mx + 1, my); ctx.lineTo(ex + 1, ey); ctx.stroke();
                    }
                });

                // 3) PAD GHIACCIO (64x64): lastra di ghiaccio galleggiante blu-ardesia coerente con ice_rock/ice_grass
                const padIce = makeTex((ctx, s) => {
                    const cx = s * 0.5, cy = s * 0.5, r = s * 0.49;
                    const grad = ctx.createRadialGradient(cx, cy, 3, cx, cy, r);
                    grad.addColorStop(0.0, '#2c4c6b');
                    grad.addColorStop(0.58, '#3f678a');
                    grad.addColorStop(0.86, '#5c86aa');
                    grad.addColorStop(1.0, '#78a0c0');
                    ctx.fillStyle = grad;
                    ctx.fillRect(0, 0, s, s);

                    for (let i = 0; i < 24; i++) {
                        const a = i * 2.39996;
                        const d = 4 + ((i * 15) % 24);
                        ctx.fillStyle = (i % 2 === 0) ? 'rgba(142,182,214,0.22)' : 'rgba(20,38,58,0.26)';
                        ctx.beginPath();
                        ctx.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, 2.0 + (i % 3) * 1.1, 0, Math.PI * 2);
                        ctx.fill();
                    }
                    // Venature interne cristalline sobrie
                    for (let i = 0; i < 7; i++) {
                        const a = i * 0.90 + 0.25;
                        ctx.strokeStyle = 'rgba(154,196,226,0.44)';
                        ctx.lineWidth = 0.9;
                        ctx.beginPath();
                        ctx.moveTo(cx + Math.cos(a) * 3, cy + Math.sin(a) * 3);
                        ctx.lineTo(cx + Math.cos(a + 0.14) * 16, cy + Math.sin(a + 0.14) * 16);
                        ctx.lineTo(cx + Math.cos(a - 0.05) * 28, cy + Math.sin(a - 0.05) * 28);
                        ctx.stroke();
                    }
                });

                // 4) ACCENT FORESTA (64x64): fiore di loto rosa botanico morbido con venature sui petali
                const accentForest = makeTex((ctx, s) => {
                    const g = ctx.createLinearGradient(0, 0, 0, s);
                    g.addColorStop(0.0, '#dfadc6');
                    g.addColorStop(0.45, '#bd6a93');
                    g.addColorStop(1.0, '#7a3358');
                    ctx.fillStyle = g;
                    ctx.fillRect(0, 0, s, s);
                    for (let x = 4; x < s; x += 6) {
                        ctx.strokeStyle = 'rgba(244,210,228,0.26)';
                        ctx.lineWidth = 0.9;
                        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + (x % 12 === 4 ? 1.5 : -1.5), s); ctx.stroke();
                    }
                });

                // 5) ACCENT LAVA (64x64): guglia basaltica scura con lieve calore spento alla base
                const accentLava = makeTex((ctx, s) => {
                    const g = ctx.createLinearGradient(0, 0, 0, s);
                    g.addColorStop(0.0, '#1c1412');
                    g.addColorStop(0.58, '#2b1c18');
                    g.addColorStop(0.86, '#482012');
                    g.addColorStop(1.0, '#78280d');
                    ctx.fillStyle = g;
                    ctx.fillRect(0, 0, s, s);
                    for (let i = 0; i < 16; i++) {
                        const x = (i * 11) % s;
                        ctx.strokeStyle = (i % 3 === 0) ? 'rgba(136,42,14,0.34)' : 'rgba(12,7,6,0.42)';
                        ctx.lineWidth = 1.0;
                        ctx.beginPath(); ctx.moveTo(x, s); ctx.lineTo(x + ((i % 2) ? 3 : -3), s * 0.25); ctx.stroke();
                    }
                });

                // 6) ACCENT GHIACCIO (64x64): cristallo glaciale sfaccettato coerente col bioma
                const accentIce = makeTex((ctx, s) => {
                    const g = ctx.createLinearGradient(0, 0, 0, s);
                    g.addColorStop(0.0, '#88b8da');
                    g.addColorStop(0.42, '#4d7fa6');
                    g.addColorStop(1.0, '#223e5c');
                    ctx.fillStyle = g;
                    ctx.fillRect(0, 0, s, s);
                    for (let x = 3; x < s; x += 8) {
                        ctx.fillStyle = 'rgba(170,210,236,0.16)';
                        ctx.fillRect(x, 0, 2, s);
                    }
                });

                window.GLOBAL_PIT_PROP_TEXTURES = {
                    pad: [padForest, padLava, padIce],
                    accent: [accentForest, accentLava, accentIce]
                };
                return window.GLOBAL_PIT_PROP_TEXTURES;
            };
            const pitPropTex = ensurePitPropTextures();

            if (!window.GLOBAL_PIT_PAD_ASSETS) {
                window.GLOBAL_PIT_PAD_ASSETS = {};
                for (let pIdx = 0; pIdx < 3; pIdx++) {
                    let padGeo, padMat;
                    if (pIdx === 0) {
                        padGeo = new THREE.CylinderGeometry(8.5, 8.0, 0.55, 12, 1, false, 0.42, Math.PI * 2 - 0.84);
                        padMat = createPitPropMat({ color: 0xffffff, map: pitPropTex.pad[0], emissive: 0x050e04, emissiveIntensity: 0.16, roughness: 0.72, flatShading: true });
                    } else if (pIdx === 1) {
                        padGeo = new THREE.CylinderGeometry(7.0, 9.2, 1.3, 6);
                        padMat = createPitPropMat({ color: 0xffffff, map: pitPropTex.pad[1], emissive: 0x160602, emissiveIntensity: 0.16, roughness: 0.90, flatShading: true });
                    } else {
                        padGeo = new THREE.CylinderGeometry(8.0, 8.5, 0.45, 6);
                        padMat = createPitPropMat({ color: 0xffffff, map: pitPropTex.pad[2], emissive: 0x0a2238, emissiveIntensity: 0.14, roughness: 0.44, metalness: 0.08, flatShading: true, transparent: true, opacity: 0.84, depthWrite: false });
                    }
                    padGeo.boundingSphere = window.GLOBAL_GIANT_SPHERE;
                    padGeo._isGlobalCached = true;
                    padMat._isGlobalCached = true;
                    window.GLOBAL_PIT_PAD_ASSETS[pIdx] = { geo: padGeo, mat: padMat };
                }
                window.GLOBAL_PIT_PAD_DYNAMIC_MAT = createPitPropMat({ color: 0xffffff, map: pitPropTex.pad[0], emissive: 0x050e04, emissiveIntensity: 0.16, roughness: 0.72, flatShading: true, transparent: true, opacity: 1.0 });
                window.GLOBAL_PIT_PAD_DYNAMIC_MAT._isGlobalCached = true;
            }
            if (!window.GLOBAL_PIT_ACCENT_ASSETS) {
                window.GLOBAL_PIT_ACCENT_ASSETS = {};
                for (let aIdx = 0; aIdx < 3; aIdx++) {
                    let accentGeo, accentMat;
                    if (aIdx === 0) {
                        let petals = new THREE.ConeGeometry(3.6, 2.8, 5); petals.rotateX(Math.PI); petals.translate(0, 1.2, 0);
                        let bud = new THREE.DodecahedronGeometry(1.7, 0); bud.translate(0, 1.7, 0);
                        const tmpParts = [petals.toNonIndexed(), bud.toNonIndexed()];
                        accentGeo = THREE.BufferGeometryUtils.mergeBufferGeometries(tmpParts);
                        petals.dispose(); bud.dispose(); tmpParts.forEach(g => g.dispose());
                        accentMat = createPitPropMat({ color: 0xffffff, map: pitPropTex.accent[0], emissive: 0x3b1228, emissiveIntensity: 0.16, roughness: 0.68, flatShading: true });
                    } else if (aIdx === 1) {
                        let s1 = new THREE.ConeGeometry(3.2, 11.5, 5); s1.translate(0, 5.0, 0); s1.rotateZ(0.18);
                        let s2 = new THREE.ConeGeometry(2.2, 8.0, 5); s2.translate(-2.0, 3.4, 1.1); s2.rotateZ(-0.28);
                        const tmpParts = [s1.toNonIndexed(), s2.toNonIndexed()];
                        accentGeo = THREE.BufferGeometryUtils.mergeBufferGeometries(tmpParts);
                        s1.dispose(); s2.dispose(); tmpParts.forEach(g => g.dispose());
                        accentMat = createPitPropMat({ color: 0xffffff, map: pitPropTex.accent[1], emissive: 0x2a0b03, emissiveIntensity: 0.18, roughness: 0.84, metalness: 0.12, flatShading: true });
                    } else {
                        let c1 = new THREE.CylinderGeometry(0.3, 2.4, 11.5, 6); c1.translate(0, 5.0, 0); c1.rotateZ(0.16);
                        let c2 = new THREE.CylinderGeometry(0.25, 1.8, 8.5, 6); c2.translate(-2.0, 3.6, 1.2); c2.rotateZ(-0.32); c2.rotateX(0.22);
                        let c3 = new THREE.CylinderGeometry(0.25, 1.6, 7.5, 6); c3.translate(1.8, 3.2, -1.1); c3.rotateZ(0.35); c3.rotateX(-0.20);
                        const tmpParts = [c1.toNonIndexed(), c2.toNonIndexed(), c3.toNonIndexed()];
                        accentGeo = THREE.BufferGeometryUtils.mergeBufferGeometries(tmpParts);
                        c1.dispose(); c2.dispose(); c3.dispose(); tmpParts.forEach(g => g.dispose());
                        accentMat = createPitPropMat({ color: 0xffffff, map: pitPropTex.accent[2], emissive: 0x0d3654, emissiveIntensity: 0.22, roughness: 0.34, metalness: 0.18, flatShading: true });
                    }
                    accentGeo.computeVertexNormals();
                    accentGeo.boundingSphere = window.GLOBAL_GIANT_SPHERE;
                    accentGeo._isGlobalCached = true;
                    accentMat._isGlobalCached = true;
                    window.GLOBAL_PIT_ACCENT_ASSETS[aIdx] = { geo: accentGeo, mat: accentMat };
                }
                window.GLOBAL_PIT_ACCENT_DYNAMIC_MAT = createPitPropMat({ color: 0xffffff, map: pitPropTex.accent[0], emissive: 0x3b1228, emissiveIntensity: 0.16, roughness: 0.68, flatShading: true });
                window.GLOBAL_PIT_ACCENT_DYNAMIC_MAT._isGlobalCached = true;
            }

            const padY = (themeIdx === 2) ? -8.25 : -17.12;
            this.padInitialY = padY;
            if (padSpawns.length > 0) {
                const { geo: padGeo, mat: refPadMat } = window.GLOBAL_PIT_PAD_ASSETS[themeIdx];
                const dynPadMat = window.GLOBAL_PIT_PAD_DYNAMIC_MAT;
                const padMapPresenceChanged = (!!dynPadMat.map !== !!refPadMat.map);
                dynPadMat.color.copy(refPadMat.color);
                dynPadMat.emissive.copy(refPadMat.emissive);
                dynPadMat.map = refPadMat.map;
                dynPadMat.emissiveIntensity = refPadMat.emissiveIntensity !== undefined ? refPadMat.emissiveIntensity : 0.16;
                if (dynPadMat.roughness !== undefined && refPadMat.roughness !== undefined) dynPadMat.roughness = refPadMat.roughness;
                if (dynPadMat.metalness !== undefined && refPadMat.metalness !== undefined) dynPadMat.metalness = refPadMat.metalness;
                dynPadMat.opacity = (themeIdx === 2) ? 0.84 : 1.0;
                dynPadMat.depthWrite = (themeIdx !== 2);
                if (padMapPresenceChanged) dynPadMat.needsUpdate = true;

                const meshPitPads = new THREE.InstancedMesh(padGeo, dynPadMat, padSpawns.length);
                meshPitPads.receiveShadow = true;
                meshPitPads.renderOrder = 4;
                meshPitPads.position.y = padY;
                for (let i = 0; i < padSpawns.length; i++) {
                    const ps = padSpawns[i];
                    tempObj.position.set(ps.x, 0, ps.z);
                    tempObj.rotation.set(0, ps.rot, 0);
                    tempObj.scale.set(ps.scale, 1, ps.scale);
                    tempObj.updateMatrix();
                    meshPitPads.setMatrixAt(i, tempObj.matrix);
                }
                meshPitPads.instanceMatrix.needsUpdate = true;
                this.meshPitPads = meshPitPads;
                this.mapGroup.add(meshPitPads);
            }

            if (accentSpawns.length > 0) {
                const { geo: accentGeo, mat: refAccentMat } = window.GLOBAL_PIT_ACCENT_ASSETS[themeIdx];
                const dynAccentMat = window.GLOBAL_PIT_ACCENT_DYNAMIC_MAT;
                const accMapPresenceChanged = (!!dynAccentMat.map !== !!refAccentMat.map);
                dynAccentMat.color.copy(refAccentMat.color);
                dynAccentMat.emissive.copy(refAccentMat.emissive);
                dynAccentMat.map = refAccentMat.map;
                dynAccentMat.emissiveIntensity = refAccentMat.emissiveIntensity !== undefined ? refAccentMat.emissiveIntensity : 0.18;
                if (dynAccentMat.roughness !== undefined && refAccentMat.roughness !== undefined) dynAccentMat.roughness = refAccentMat.roughness;
                if (dynAccentMat.metalness !== undefined && refAccentMat.metalness !== undefined) dynAccentMat.metalness = refAccentMat.metalness;
                if (accMapPresenceChanged) dynAccentMat.needsUpdate = true;

                const meshPitAccents = new THREE.InstancedMesh(accentGeo, dynAccentMat, accentSpawns.length);
                meshPitAccents.castShadow = AppSettings.shadowsEnabled && !isTouchDevice;
                meshPitAccents.receiveShadow = true;
                meshPitAccents.renderOrder = 5;
                meshPitAccents.position.y = padY;
                for (let i = 0; i < accentSpawns.length; i++) {
                    const as = accentSpawns[i];
                    tempObj.position.set(as.x, as.y, as.z);
                    tempObj.rotation.set(as.tiltX, as.rot, as.tiltZ);
                    tempObj.scale.setScalar(as.scale);
                    tempObj.updateMatrix();
                    meshPitAccents.setMatrixAt(i, tempObj.matrix);
                }
                meshPitAccents.instanceMatrix.needsUpdate = true;
                meshPitAccents.visible = !AppSettings.isLow;
                this.meshPitAccents = meshPitAccents;
                this.mapGroup.add(meshPitAccents);
            }
        }

        if (!window.GLOBAL_OBELISK_GEO) window.GLOBAL_OBELISK_GEO = createObeliskGeometry();
        this.obeliskMat = null;

        Game.auras = []; Game.auraIcons = [];

       const imBlueDome = new THREE.InstancedMesh(SharedGeo.auraDome, SharedMat.auraBlueDome, pillarCount);
        const imBlueRing = new THREE.InstancedMesh(SharedGeo.auraRing, SharedMat.auraBlueRing, pillarCount);
        const imGreenDome = new THREE.InstancedMesh(SharedGeo.auraDome, SharedMat.auraGreenDome, pillarCount);
        const imGreenRing = new THREE.InstancedMesh(SharedGeo.auraRing, SharedMat.auraGreenRing, pillarCount);
        const imRedDome = new THREE.InstancedMesh(SharedGeo.auraDome, SharedMat.auraRedDome, pillarCount);
        const imRedRing = new THREE.InstancedMesh(SharedGeo.auraRing, SharedMat.auraRedRing, pillarCount);

        const imCorruptedDome = new THREE.InstancedMesh(SharedGeo.auraDome, SharedMat.auraCorruptedDome, pillarCount);
        const imCorruptedRing = new THREE.InstancedMesh(SharedGeo.auraRing, SharedMat.auraCorruptedRing, pillarCount);

        let cBlue = 0, cGreen = 0, cRed = 0, cCorrupted = 0;

        this.auraMeshes = {
            blue: { dome: imBlueDome, ring: imBlueRing },
            green: { dome: imGreenDome, ring: imGreenRing },
            red: { dome: imRedDome, ring: imRedRing },
            corrupted: { dome: imCorruptedDome, ring: imCorruptedRing },
            obelisks: null
        };

        meshDirt.receiveShadow = true; meshGrass.receiveShadow = true; meshRock.receiveShadow = true;

        // Costruisce le pareti rocciose continue con contorni curvi scolpiti (esterni + isole interne)
        const wallOuterFlags = this.buildContinuousRockWalls(themeIdx);

        let dummy = new THREE.Object3D();
        let idxDirt = 0, idxGrass = 0, idxRock = 0;

        const reservedCenterTiles = new Set();
        for (let i = 0; i < rooms.length; i++) {
            reservedCenterTiles.add(((rooms[i].center.x & 0xff) << 8) | (rooms[i].center.y & 0xff));
        }
        const placedDecals = [];
        const placedFoliage = [];
        const placedDecors = [];
        const ATLAS_CELL_OFFSETS = [
            [0.0, 0.5], // Q0: top-left in Canvas
            [0.5, 0.5], // Q1: top-right in Canvas
            [0.0, 0.0], // Q2: bottom-left in Canvas
            [0.5, 0.0]  // Q3: bottom-right in Canvas
        ];
        const isFarEnough = (arr, px, pz, minDistSq) => {
            for (let i = 0; i < arr.length; i += 2) {
                const dx = arr[i] - px, dz = arr[i + 1] - pz;
                if (dx * dx + dz * dz < minDistSq) return false;
            }
            return true;
        };

        const getTileNoiseValue = (tx, ty) => {
            let nRaw = (Math.sin(tx * 0.3) + Math.cos(ty * 0.3)) / 2.0;
            let prng = Math.abs(Math.sin(tx * 12.9898 + ty * 78.233)) * 43758.5453;
            prng = prng - Math.floor(prng);
            return prng * 0.4 + (nRaw * 0.6 + 0.5);
        };
        const placedBreakables = [];
        const BREAKABLE_MIN_GAP = 8.0;
        const canPlaceBreakable = (bx, bz, br) => {
            const wallPad = br + 3.0;
            const checkPts = [
                [bx, bz],
                [bx - wallPad, bz], [bx + wallPad, bz],
                [bx, bz - wallPad], [bx, bz + wallPad]
            ];
            for (let k = 0; k < checkPts.length; k++) {
                const gx = Math.floor(checkPts[k][0] / TILE_SIZE);
                const gy = Math.floor(checkPts[k][1] / TILE_SIZE);
                if (gx < 0 || gx >= this.width || gy < 0 || gy >= this.height || this.grid[gx][gy] !== 2) {
                    return false;
                }
            }
            for (let i = 0; i < placedBreakables.length; i++) {
                const pb = placedBreakables[i];
                const minDist = br + pb.r + BREAKABLE_MIN_GAP;
                const ddx = bx - pb.x;
                const ddz = bz - pb.z;
                if (ddx * ddx + ddz * ddz < minDist * minDist) return false;
            }
            return true;
        };
        for(let x = -PADDING; x < this.width + PADDING; x++) {
            for(let y = -PADDING; y < this.height + PADDING; y++) {
                let propOnTile = false, treeOnTile = false;

                if (x >= 0 && x < this.width && y >= 0 && y < this.height) {
                    if (this.grid[x][y] === 2 || this.grid[x][y] === 3) {
                        dummy.position.set(x * TILE_SIZE + TILE_SIZE / 2, 0, y * TILE_SIZE + TILE_SIZE / 2);
                        dummy.scale.set(1, 1, 1);
                        dummy.rotation.set(0, 0, 0);
                        dummy.updateMatrix();
                        meshDirt.setMatrixAt(idxDirt++, dummy.matrix);

                        let nearPit = false, awayX = 0, awayZ = 0;
                        for (let dxp = -1; dxp <= 1; dxp++) {
                            for (let dyp = -1; dyp <= 1; dyp++) {
                                if (dxp === 0 && dyp === 0) continue;
                                let nxp = x + dxp, nyp = y + dyp;
                                if (nxp >= 0 && nxp < this.width && nyp >= 0 && nyp < this.height && this.grid[nxp][nyp] === 5) {
                                    nearPit = true; awayX -= dxp; awayZ -= dyp;
                                }
                            }
                        }

                        let nearWall = false, wallInX = 0, wallInZ = 0;
                        for (let dxw = -1; dxw <= 1; dxw++) {
                            for (let dyw = -1; dyw <= 1; dyw++) {
                                if (Math.abs(dxw) + Math.abs(dyw) !== 1) continue;
                                let nxw = x + dxw, nyw = y + dyw;
                                if (nxw < 0 || nxw >= this.width || nyw < 0 || nyw >= this.height || this.grid[nxw][nyw] === 1) {
                                    nearWall = true; wallInX -= dxw; wallInZ -= dyw;
                                }
                            }
                        }

                        let propX1 = 0, propZ1 = 0, propX2 = -99999, propZ2 = -99999;
                        let cxBoss = Math.floor(this.width / 2);
                        let cyBoss = Math.floor(this.height / 2);
                        let isBossReservedSpot = isBossFloor && (
                            (Math.abs(x - cxBoss) <= 2 && Math.abs(y - cyBoss) <= 2) ||
                            (Math.abs(x - (cxBoss - 6)) <= 1 && Math.abs(y - (cyBoss - 6)) <= 1)
                        );
                        if (this.grid[x][y] === 2 && !nearPit && !isBossReservedSpot) {
                            if (Math.random() < 0.025) {
                                let px = (x * TILE_SIZE + TILE_SIZE / 2);
                                let pz = (y * TILE_SIZE + TILE_SIZE / 2);
                                let spawnCrate = Math.random() < 0.8;

                                if (spawnCrate && cPropIdx < maxCrates) {
                                    let pScale = MathUtils.randomRange(0.9, 1.2);
                                    let pRot = Math.random() * Math.PI;
                                    let cr = 17.0 * pScale;
                                    let cx = px - 10, cz = pz - 10;
                                    if (!canPlaceBreakable(cx, cz, cr)) {
                                        cx = px; cz = pz;
                                    }
                                    if (canPlaceBreakable(cx, cz, cr)) {
                                        dummy.position.set(cx, 12 * pScale, cz);
                                        dummy.rotation.set(0, pRot, 0);
                                        dummy.scale.setScalar(pScale);
                                        dummy.updateMatrix();
                                        this.crateMesh.setMatrixAt(cPropIdx, dummy.matrix);

                                        dummy.position.set(cx + 4 * pScale, 0.45, cz + 5 * pScale);
                                        dummy.rotation.set(0, 0, 0);
                                        dummy.scale.set(48 * pScale, 1, 48 * pScale);
                                        dummy.updateMatrix();
                                        this.crateShadowMesh.setMatrixAt(cPropIdx, dummy.matrix);

                                        let pObj = Game.propsCrates[cPropIdx];
                                        pObj.spawn(cx, cz);
                                        pObj.originalScale = pScale;
                                        pObj.originalRotY = pRot;
                                        cPropIdx++;
                                        placedBreakables.push({ x: cx, z: cz, r: cr });
                                        propOnTile = true; propX1 = cx; propZ1 = cz;

                                        if (Math.random() < 0.40 && uPropIdx < maxUrns) {
                                            let uScale = MathUtils.randomRange(0.8, 1.1);
                                            let uRot = Math.random() * Math.PI;
                                            let ur = 15.6 * uScale;
                                            let pairDist = cr + ur + MathUtils.randomRange(BREAKABLE_MIN_GAP + 1.0, BREAKABLE_MIN_GAP + 5.0);
                                            let baseAng = Math.PI * 0.25 + MathUtils.randomRange(-0.35, 0.35);
                                            let ux = 0, uz = 0, foundUrnSpot = false;
                                            for (let aTry = 0; aTry < 4; aTry++) {
                                                let ang = baseAng + aTry * (Math.PI * 0.5);
                                                let candX = cx + Math.cos(ang) * pairDist;
                                                let candZ = cz + Math.sin(ang) * pairDist;
                                                if (canPlaceBreakable(candX, candZ, ur)) {
                                                    ux = candX; uz = candZ;
                                                    foundUrnSpot = true;
                                                    break;
                                                }
                                            }
                                            if (foundUrnSpot) {
                                                dummy.position.set(ux, 17 * uScale, uz);
                                                dummy.rotation.set(0, uRot, 0);
                                                dummy.scale.setScalar(uScale);
                                                dummy.updateMatrix();
                                                this.urnMesh.setMatrixAt(uPropIdx, dummy.matrix);

                                                dummy.position.set(ux + 4 * uScale, 0.45, uz + 5.5 * uScale);
                                                dummy.rotation.set(0, 0, 0);
                                                dummy.scale.set(44 * uScale, 1, 44 * uScale);
                                                dummy.updateMatrix();
                                                this.urnShadowMesh.setMatrixAt(uPropIdx, dummy.matrix);

                                                let pUrn = Game.propsUrns[uPropIdx];
                                                pUrn.spawn(ux, uz);
                                                pUrn.originalScale = uScale;
                                                pUrn.originalRotY = uRot;
                                                uPropIdx++;
                                                placedBreakables.push({ x: ux, z: uz, r: ur });
                                                propX2 = ux; propZ2 = uz;
                                            }
                                        }
                                    }
                                } else if (!spawnCrate && uPropIdx < maxUrns) {
                                    let uScale = MathUtils.randomRange(0.8, 1.1);
                                    let uRot = Math.random() * Math.PI;
                                    let ur = 15.6 * uScale;
                                    let ux = px - 10, uz = pz - 10;
                                    if (!canPlaceBreakable(ux, uz, ur)) {
                                        ux = px; uz = pz;
                                    }
                                    if (canPlaceBreakable(ux, uz, ur)) {
                                        dummy.position.set(ux, 17 * uScale, uz);
                                        dummy.rotation.set(0, uRot, 0);
                                        dummy.scale.setScalar(uScale);
                                        dummy.updateMatrix();
                                        this.urnMesh.setMatrixAt(uPropIdx, dummy.matrix);

                                        dummy.position.set(ux + 4 * uScale, 0.45, uz + 5.5 * uScale);
                                        dummy.rotation.set(0, 0, 0);
                                        dummy.scale.set(44 * uScale, 1, 44 * uScale);
                                        dummy.updateMatrix();
                                        this.urnShadowMesh.setMatrixAt(uPropIdx, dummy.matrix);

                                        let pUrn = Game.propsUrns[uPropIdx];
                                        pUrn.spawn(ux, uz);
                                        pUrn.originalScale = uScale;
                                        pUrn.originalRotY = uRot;
                                        uPropIdx++;
                                        placedBreakables.push({ x: ux, z: uz, r: ur });
                                        propOnTile = true; propX1 = ux; propZ1 = uz;
                                    }
                                }
                            }
                        }

                        let noiseRaw = (Math.sin(x * 0.3) + Math.cos(y * 0.3)) / 2.0;
                        let noiseSafe = (noiseRaw + 1.0) / 2.0;
                        let r = getTileNoiseValue(x, y);

                        // Manti ampi e morbidi: si fondono sotto la gonna sfumata della fossa senza mai sporgere nel vuoto
                        let splatScale = nearPit ? 1.55 : 2.4;
                        let offL = Math.hypot(awayX, awayZ);
                        let offX = (nearPit && offL > 0) ? (awayX / offL) * 11.5 : 0;
                        let offZ = (nearPit && offL > 0) ? (awayZ / offL) * 11.5 : 0;

                        const isUltraTrees = (typeof AppSettings !== 'undefined' && AppSettings.isUltra);
                        const treeBandMax = isUltraTrees ? 0.44 : 0.35;
                        const treeChance = isUltraTrees ? (r <= 0.35 ? 0.12 : 0.032) : 0.08;
                        if (r <= treeBandMax && this.grid[x][y] === 2 && !nearPit && !propOnTile && !isBossReservedSpot && Math.random() < treeChance && idxTree < maxTrees) {
                            let tx = (x * TILE_SIZE + TILE_SIZE / 2) + MathUtils.randomRange(-15, 15);
                            let tz = (y * TILE_SIZE + TILE_SIZE / 2) + MathUtils.randomRange(-15, 15);
                            let tooCloseToTree = false;
                            if (isUltraTrees && this.treePositions.length > 0) {
                                const minTreeDistSq = 82 * 82;
                                for (let ti = 0; ti < this.treePositions.length; ti++) {
                                    const et = this.treePositions[ti];
                                    const tdx = tx - et.x, tdz = tz - et.z;
                                    if (tdx * tdx + tdz * tdz < minTreeDistSq) { tooCloseToTree = true; break; }
                                }
                            }
                            if (!tooCloseToTree) {
                                treeOnTile = true;
                                dummy.position.set(tx, 0, tz);
                                let s = MathUtils.randomRange(2.0, 3.5);
                                let sy = s * MathUtils.randomRange(1.1, 1.5);
                                dummy.scale.set(s, sy, s);
                                dummy.rotation.set(0, Math.random() * Math.PI * 2, 0);
                                dummy.updateMatrix();
                                meshTrees.setMatrixAt(idxTree, dummy.matrix);
                                meshTreeCanopy.setMatrixAt(idxTree, dummy.matrix);

                                this.treePositions.push({ x: tx, y: sy * 20, z: tz, scale: s, sx: 0, sz: 0, vx: 0, vz: 0, rustle: 0 });

                                dummy.position.set(tx + 3 * s, 0.45, tz + 4 * s);
                                dummy.scale.set(s * 20, 1, s * 20);
                                dummy.rotation.set(0, 0, 0);
                                dummy.updateMatrix();
                                meshTreeShadows.setMatrixAt(idxTree, dummy.matrix);

                                idxTree++;
                            }
                        }

                        if (r > 0.35 && r < 0.70) {
                            dummy.scale.set(splatScale, 1, splatScale);
                            dummy.rotation.set(0, Math.random() * Math.PI * 2, 0);
                            dummy.position.set(x * TILE_SIZE + TILE_SIZE / 2 + offX, 0.2, y * TILE_SIZE + TILE_SIZE / 2 + offZ);
                            dummy.updateMatrix();
                            meshGrass.setMatrixAt(idxGrass++, dummy.matrix);

                          let bandCore = Math.max(0.0, 1.0 - Math.abs(r - 0.525) / 0.175);
                        let meadowWave = 0.5 + 0.5 * Math.sin(x * 0.45 - y * 0.35) * Math.cos(y * 0.40 + x * 0.30);
                        let patchScore = bandCore * 0.55 + meadowWave * 0.45;
                        if (patchScore > 0.15) {
                            let intensity = Math.min(1.0, (patchScore - 0.15) / 0.62);
                            let baseMax = Math.ceil((isTouchDevice ? 64 : 110));
                            let numBlades = Math.floor(baseMax * (0.5 + 0.5 * intensity));
                            let patchOffX = Math.sin(x * 1.7 + y * 2.3) * (nearPit ? 4 : 8);
                            let patchOffZ = Math.cos(x * 2.1 - y * 1.9) * (nearPit ? 4 : 8);
                            let maxPatchRad = nearPit ? 20 : 30;

                            for (let g = 0; g < numBlades; g++) {
                                let radialT = (g + Math.random() * 0.5) / Math.max(1, numBlades);
                                let rDist = Math.pow(radialT, 0.65) * maxPatchRad;
                                let rAng = g * 2.39996 + Math.random() * 0.6;
                                let gx = (x * TILE_SIZE + TILE_SIZE / 2) + patchOffX + Math.cos(rAng) * rDist;
                                let gz = (y * TILE_SIZE + TILE_SIZE / 2) + patchOffZ + Math.sin(rAng) * rDist;

                                if (nearPit) {
                                    let txA = Math.floor((gx - 8) / TILE_SIZE), txB = Math.floor((gx + 8) / TILE_SIZE);
                                    let tzA = Math.floor((gz - 8) / TILE_SIZE), tzB = Math.floor((gz + 8) / TILE_SIZE);
                                    if ((this.grid[txA] && this.grid[txA][tzA] === 5) ||
                                        (this.grid[txB] && this.grid[txB][tzA] === 5) ||
                                        (this.grid[txA] && this.grid[txA][tzB] === 5) ||
                                        (this.grid[txB] && this.grid[txB][tzB] === 5)) continue;
                                }
                                if (propOnTile) {
                                    let d1x = gx - propX1, d1z = gz - propZ1;
                                    if (d1x * d1x + d1z * d1z < 484) continue;
                                    if (propX2 > -9000) {
                                        let d2x = gx - propX2, d2z = gz - propZ2;
                                        if (d2x * d2x + d2z * d2z < 441) continue;
                                    }
                                }
                                dummy.position.set(gx, nearPit ? 0.45 : 0.2, gz);
                                let domeProfile = 1.25 - radialT * 0.35;
                                let scaleG = MathUtils.randomRange(0.85, 1.45) * domeProfile;
                                if (nearPit) scaleG = Math.min(scaleG * 0.55, 0.60);
                                let maxTilt = nearPit ? 0.06 : 0.22;
                                dummy.scale.set(scaleG, scaleG, scaleG);
                                dummy.rotation.set(
                                    MathUtils.randomRange(-maxTilt, maxTilt),
                                    Math.random() * Math.PI * 2,
                                    MathUtils.randomRange(-maxTilt, maxTilt)
                                );
                                dummy.updateMatrix();
                                if (idxInteractiveGrass < maxGrassClusters) {
                                    // Assegnazione concentrica per chiazza (0: Cuore 50% PERF, 1: Corpo 78% BILANC, 2: Bordo 100% ULTRA)
                                    grassPassTag[idxInteractiveGrass] = radialT < 0.50 ? 0 : (radialT < 0.78 ? 1 : 2);
                                    interactiveGrassMesh.setMatrixAt(idxInteractiveGrass++, dummy.matrix);
                                }
                            }
                        }
                        }

                        else if (r >= 0.70) {
                            dummy.scale.set(splatScale, 1, splatScale);
                            dummy.rotation.set(0, Math.random() * Math.PI * 2, 0);
                            dummy.position.set(x * TILE_SIZE + TILE_SIZE / 2 + offX, 0.4, y * TILE_SIZE + TILE_SIZE / 2 + offZ);
                            dummy.updateMatrix();
                            meshRock.setMatrixAt(idxRock++, dummy.matrix);
                        }

                        // Detriti rocciosi e piccoli decori di bioma non interagibili (1 draw call ciascuno)
                        if (this.grid[x][y] === 2 && !propOnTile && !isBossReservedSpot) {
                            const tileCx = x * TILE_SIZE + TILE_SIZE / 2;
                            const tileCz = y * TILE_SIZE + TILE_SIZE / 2;
                            const isRockZone = (r >= 0.70);
                            const isDirtZone = (r <= 0.35);
                            const pitLen = Math.hypot(awayX, awayZ);
                            const pitPushX = (nearPit && pitLen > 0.01) ? (awayX / pitLen) * 14.0 : 0;
                            const pitPushZ = (nearPit && pitLen > 0.01) ? (awayZ / pitLen) * 14.0 : 0;
                            const wallPushX = nearWall ? Math.sign(wallInX) * 13.0 : 0;
                            const wallPushZ = nearWall ? Math.sign(wallInZ) * 13.0 : 0;

                            const isFloorPointSafe = (wx, wz, margin = 7) => {
                                const gxA = Math.floor((wx - margin) / TILE_SIZE), gxB = Math.floor((wx + margin) / TILE_SIZE);
                                const gzA = Math.floor((wz - margin) / TILE_SIZE), gzB = Math.floor((wz + margin) / TILE_SIZE);
                                if (gxA < 0 || gxB >= this.width || gzA < 0 || gzB >= this.height) return false;
                                return this.grid[gxA][gzA] === 2 && this.grid[gxB][gzA] === 2 && this.grid[gxA][gzB] === 2 && this.grid[gxB][gzB] === 2;
                            };

                            const debChance = isRockZone ? 0.55 : ((nearWall || treeOnTile) ? 0.48 : (nearPit ? 0.38 : (isDirtZone ? 0.36 : 0.14)));
                            if (idxDebris < maxDebris && Math.random() < debChance) {
                                let baseDx = tileCx + pitPushX + wallPushX + MathUtils.randomRange(-16, 16);
                                let baseDz = tileCz + pitPushZ + wallPushZ + MathUtils.randomRange(-16, 16);
                                if (treeOnTile && Math.hypot(baseDx - tileCx, baseDz - tileCz) < 16) {
                                    const angT = Math.random() * Math.PI * 2;
                                    baseDx = tileCx + Math.cos(angT) * 20;
                                    baseDz = tileCz + Math.sin(angT) * 20;
                                }
                                if (isFloorPointSafe(baseDx, baseDz)) {
                                    const s = MathUtils.randomRange(0.85, 1.55);
                                    dummy.position.set(baseDx, 0.15, baseDz);
                                    dummy.rotation.set(MathUtils.randomRange(-0.14, 0.14), Math.random() * Math.PI * 2, MathUtils.randomRange(-0.14, 0.14));
                                    dummy.scale.set(s, s * MathUtils.randomRange(0.38, 0.70), s * MathUtils.randomRange(0.85, 1.15));
                                    dummy.updateMatrix();
                                    const sh = MathUtils.randomRange(0.80, 1.15);
                                    meshDebris.setColorAt(idxDebris, tempInstColor.setRGB(sh, sh, sh));
                                    meshDebris.setMatrixAt(idxDebris++, dummy.matrix);

                                    if (idxDebris < maxDebris && Math.random() < 0.65) {
                                        const subCount = Math.random() < 0.45 ? 2 : 1;
                                        for (let sd = 0; sd < subCount && idxDebris < maxDebris; sd++) {
                                            const angP = Math.random() * Math.PI * 2;
                                            const distP = MathUtils.randomRange(7, 16);
                                            const pxSub = baseDx + Math.cos(angP) * distP;
                                            const pzSub = baseDz + Math.sin(angP) * distP;
                                            if (!isFloorPointSafe(pxSub, pzSub)) continue;
                                            const ps = MathUtils.randomRange(0.45, 0.78);
                                            dummy.position.set(pxSub, 0.12, pzSub);
                                            dummy.rotation.set(MathUtils.randomRange(-0.18, 0.18), Math.random() * Math.PI * 2, MathUtils.randomRange(-0.18, 0.18));
                                            dummy.scale.set(ps, ps * MathUtils.randomRange(0.42, 0.75), ps);
                                            dummy.updateMatrix();
                                            const psh = MathUtils.randomRange(0.76, 1.14);
                                            meshDebris.setColorAt(idxDebris, tempInstColor.setRGB(psh, psh, psh));
                                            meshDebris.setMatrixAt(idxDebris++, dummy.matrix);
                                        }
                                    }
                                }
                            }

                            const tryAddDecal = (dx, dz, qIdx, dScale, minDistSq) => {
                                if (idxBiomeDecals >= maxBiomeDecals) return false;
                                if (!isFloorPointSafe(dx, dz, 14) || !isFarEnough(placedDecals, dx, dz, minDistSq)) return false;
                                dummy.position.set(dx, 0.43, dz);
                                dummy.rotation.set(0, Math.random() * Math.PI * 2, 0);
                                dummy.scale.set(dScale, 1, dScale * MathUtils.randomRange(0.88, 1.12));
                                dummy.updateMatrix();
                                const cellOff = ATLAS_CELL_OFFSETS[qIdx & 3];
                                decalCellArr[idxBiomeDecals * 2] = cellOff[0];
                                decalCellArr[idxBiomeDecals * 2 + 1] = cellOff[1];
                                meshBiomeDecals.setMatrixAt(idxBiomeDecals++, dummy.matrix);
                                placedDecals.push(dx, dz);
                                return true;
                            };

                            const tryAddFoliage = (fx, fz, fqIdx, minDistSq) => {
                                if (idxBiomeFoliage >= maxBiomeFoliage) return false;
                                if (!isFloorPointSafe(fx, fz, 10) || !isFarEnough(placedFoliage, fx, fz, minDistSq)) return false;
                                const scF = MathUtils.randomRange(0.84, 1.22);
                                dummy.position.set(fx, 0.05, fz);
                                dummy.rotation.set(0, Math.random() * Math.PI * 2, 0);
                                dummy.scale.set(scF, scF * MathUtils.randomRange(0.88, 1.14), scF);
                                dummy.updateMatrix();
                                const shF = MathUtils.randomRange(0.88, 1.00);
                                foliageCellArr[idxBiomeFoliage * 2] = ATLAS_CELL_OFFSETS[fqIdx & 3][0];
                                foliageCellArr[idxBiomeFoliage * 2 + 1] = ATLAS_CELL_OFFSETS[fqIdx & 3][1];
                                meshBiomeFoliage.setColorAt(idxBiomeFoliage, tempInstColor.setRGB(shF, shF, shF));
                                meshBiomeFoliage.setMatrixAt(idxBiomeFoliage++, dummy.matrix);
                                placedFoliage.push(fx, fz);
                                return true;
                            };

                            if (!reservedCenterTiles.has(((x & 0xff) << 8) | (y & 0xff))) {
                                // 1. Affioramenti rocciosi radicato presso muri/alberi + letto decal + ciuffo vicino
                                if ((nearWall || treeOnTile) && !nearPit && idxBiomeDecor < maxBiomeDecor && Math.random() < 0.36) {
                                    let bx = nearWall ? (tileCx + Math.sign(wallInX) * 8 + MathUtils.randomRange(-10, 10)) : (tileCx + MathUtils.randomRange(-14, 14));
                                    let bz = nearWall ? (tileCz + Math.sign(wallInZ) * 8 + MathUtils.randomRange(-10, 10)) : (tileCz + MathUtils.randomRange(-14, 14));
                                    if (treeOnTile) {
                                        const angD = Math.random() * Math.PI * 2;
                                        const radD = MathUtils.randomRange(20, 26);
                                        bx = tileCx + Math.cos(angD) * radD;
                                        bz = tileCz + Math.sin(angD) * radD;
                                    }
                                    if (isFloorPointSafe(bx, bz, 11) && isFarEnough(placedDecors, bx, bz, 125 * 125)) {
                                        const sc = MathUtils.randomRange(1.05, 1.40);
                                        dummy.position.set(bx, -0.4, bz);
                                        dummy.rotation.set(MathUtils.randomRange(-0.04, 0.04), Math.random() * Math.PI * 2, MathUtils.randomRange(-0.04, 0.04));
                                        dummy.scale.set(sc, sc * MathUtils.randomRange(0.92, 1.06), sc);
                                        dummy.updateMatrix();
                                        const shD = MathUtils.randomRange(0.86, 1.10);
                                        meshBiomeDecor.setColorAt(idxBiomeDecor, tempInstColor.setRGB(shD, shD, shD));
                                        meshBiomeDecor.setMatrixAt(idxBiomeDecor, dummy.matrix);

                                        dummy.position.set(bx + 2, 0.44, bz + 3);
                                        dummy.rotation.set(0, 0, 0);
                                        dummy.scale.set(sc * 20, 1, sc * 18);
                                        dummy.updateMatrix();
                                        meshBiomeDecorShadows.setMatrixAt(idxBiomeDecor, dummy.matrix);

                                        idxBiomeDecor++;
                                        placedDecors.push(bx, bz);

                                        // Ancora la roccia sul terreno con un decal organico e vegetazione adiacente
                                        tryAddDecal(
                                            bx + MathUtils.randomRange(-4, 4),
                                            bz + MathUtils.randomRange(-4, 4),
                                            treeOnTile ? 3 : 2,
                                            MathUtils.randomRange(64, 88),
                                            54 * 54
                                        );
                                        if (Math.random() < 0.55) {
                                            const angF = Math.random() * Math.PI * 2;
                                            const radF = MathUtils.randomRange(11, 16);
                                            tryAddFoliage(
                                                bx + Math.cos(angF) * radF,
                                                bz + Math.sin(angF) * radF,
                                                nearWall ? 3 : (Math.random() < 0.5 ? 0 : 2),
                                                54 * 54
                                            );
                                        }
                                    }
                                }

                                // 2. Decal contestuali fusi nel pavimento (mai segni isolati su roccia nuda)
                                const decalChance = treeOnTile ? 0.48 : (nearPit ? 0.38 : (nearWall ? 0.34 : (r < 0.70 ? 0.14 : 0.0)));
                                if (decalChance > 0 && Math.random() < decalChance) {
                                    let dx = tileCx + pitPushX * 0.7 + wallPushX * 0.7 + MathUtils.randomRange(-14, 14);
                                    let dz = tileCz + pitPushZ * 0.7 + wallPushZ * 0.7 + MathUtils.randomRange(-14, 14);
                                    if (treeOnTile) {
                                        dx = tileCx + MathUtils.randomRange(-6, 6);
                                        dz = tileCz + MathUtils.randomRange(-6, 6);
                                    }
                                    let qIdx = Math.floor(Math.random() * 4);
                                    if (treeOnTile) qIdx = Math.random() < 0.65 ? 3 : 0;
                                    else if (nearPit) qIdx = Math.random() < 0.70 ? 1 : 0;
                                    else if (nearWall) qIdx = Math.random() < 0.65 ? 2 : 0;
                                    tryAddDecal(dx, dz, qIdx, MathUtils.randomRange(56, 86), 68 * 68);
                                }

                                // 3. Fogliame contestuale sempre integrato su letto di muschio/cenere/brina
                                const foliageChance = treeOnTile ? 0.40 : (nearWall ? 0.28 : (nearPit ? 0.26 : (r > 0.32 && r < 0.70 ? 0.18 : 0.0)));
                                if (foliageChance > 0 && Math.random() < foliageChance) {
                                    let fx = tileCx + pitPushX + wallPushX + MathUtils.randomRange(-13, 13);
                                    let fz = tileCz + pitPushZ + wallPushZ + MathUtils.randomRange(-13, 13);
                                    if (treeOnTile) {
                                        const angF = Math.random() * Math.PI * 2;
                                        const radF = MathUtils.randomRange(17, 24);
                                        fx = tileCx + Math.cos(angF) * radF;
                                        fz = tileCz + Math.sin(angF) * radF;
                                    }
                                    let fqIdx = Math.floor(Math.random() * 4);
                                    if (treeOnTile) fqIdx = Math.random() < 0.55 ? 2 : 0;
                                    else if (nearPit) fqIdx = Math.random() < 0.60 ? 1 : 3;
                                    else if (nearWall) fqIdx = Math.random() < 0.55 ? 3 : 1;
                                    if (tryAddFoliage(fx, fz, fqIdx, 66 * 66)) {
                                        tryAddDecal(
                                            fx + MathUtils.randomRange(-5, 5),
                                            fz + MathUtils.randomRange(-5, 5),
                                            treeOnTile ? 0 : 1,
                                            MathUtils.randomRange(52, 74),
                                            56 * 56
                                        );
                                    }
                                }
                            }
                        }
                } else if (this.grid[x][y] === 5) {

               } else {

                        let cellCenterX = x * TILE_SIZE + TILE_SIZE / 2;
                        let cellCenterZ = y * TILE_SIZE + TILE_SIZE / 2;

                        let isBorder = false;
                        for (let dx = -1; dx <= 1; dx++) {
                            for (let dy = -1; dy <= 1; dy++) {
                                if (dx === 0 && dy === 0) continue;
                                let nx = x + dx, ny = y + dy;
                                if (nx >= 0 && nx < this.width && ny >= 0 && ny < this.height && this.grid[nx][ny] !== 1) {
                                    isBorder = true;
                                    break;
                                }
                            }
                            if (isBorder) break;
                        }

                        if (isBorder) {
                            // Estende il terreno base sotto alle celle bordo muro: elimina al 100% gli spigoli scuri quadrati agli angoli arrotondati!
                            dummy.position.set(cellCenterX, 0.0, cellCenterZ);
                            dummy.scale.set(1.02, 1, 1.02);
                            dummy.rotation.set(0, 0, 0);
                            dummy.updateMatrix();
                            meshDirt.setMatrixAt(idxDirt++, dummy.matrix);
                        } else {
                            dummy.position.set(cellCenterX, -0.05, cellCenterZ);
                            dummy.scale.set(1, 1, 1);
                            dummy.rotation.set(0, 0, 0);
                            dummy.updateMatrix();
                            meshAbyss.setMatrixAt(idxAbyss++, dummy.matrix);

                            // Il layer Energia Oscura copre solo il vuoto profondo esterno (le isole interne e il bordo curvo sono gestiti da buildContinuousRockWalls)
                            if (wallOuterFlags && wallOuterFlags[x * this.height + y]) {
                                dummy.position.set(cellCenterX, 15.5, cellCenterZ);
                                dummy.scale.set(1.04, 1, 1.04);
                                dummy.rotation.set(0, 0, 0);
                                dummy.updateMatrix();
                                meshDarkVoid.setMatrixAt(idxDarkVoid++, dummy.matrix);
                            }
                        }
                    }
                } else {

                    let cellCenterX = x * TILE_SIZE + TILE_SIZE / 2;
                    let cellCenterZ = y * TILE_SIZE + TILE_SIZE / 2;
                    dummy.position.set(cellCenterX, -0.05, cellCenterZ);
                    dummy.scale.set(1, 1, 1);
                    dummy.rotation.set(0, 0, 0);
                    dummy.updateMatrix();
                    meshAbyss.setMatrixAt(idxAbyss++, dummy.matrix);

                    dummy.position.set(cellCenterX, 15.5, cellCenterZ);
                    dummy.scale.set(1.03, 1, 1.03);
                    dummy.rotation.set(0, 0, 0);
                    dummy.updateMatrix();
                    meshDarkVoid.setMatrixAt(idxDarkVoid++, dummy.matrix);
                }

                if (x >= 0 && x < this.width && y >= 0 && y < this.height) {
                   if (this.grid[x][y] === 3) {
                            let px = x * TILE_SIZE + TILE_SIZE / 2; let pz = y * TILE_SIZE + TILE_SIZE / 2;

                            const obeliskColors = ['green', 'red', 'blue'];
                            let aType = obeliskColors[Math.floor(Math.random() * 3)];
                            if (Math.random() < 0.05) aType = 'corrupted';

                            let obRuneHex = aType === 'blue' ? 0x00DDFF : (aType === 'green' ? 0x33ff00 : (aType === 'corrupted' ? 0xaa00ff : 0xff3300));
                            let obRayHex  = aType === 'blue' ? 0xaaddff : (aType === 'green' ? 0xccffaa : (aType === 'corrupted' ? 0xdd88ff : 0xffaa66));
                            let obStoneHex = aType === 'blue' ? 0x6ea8d6 : (aType === 'green' ? 0x6ed67e : (aType === 'corrupted' ? 0xb46ed6 : 0xd6746e));

                            let auraRadius = 240;
                            let colorIdx = aType === 'blue' ? cBlue : (aType === 'green' ? cGreen : (aType === 'red' ? cRed : cCorrupted));

                        dummy.position.set(px, 0, pz); dummy.scale.set(auraRadius, auraRadius, auraRadius); dummy.rotation.set(0, 0, 0); dummy.updateMatrix();
                        if(aType === 'blue') imBlueDome.setMatrixAt(cBlue, dummy.matrix);
                        if(aType === 'green') imGreenDome.setMatrixAt(cGreen, dummy.matrix);
                        if(aType === 'red') imRedDome.setMatrixAt(cRed, dummy.matrix);
                        if(aType === 'corrupted') imCorruptedDome.setMatrixAt(cCorrupted, dummy.matrix);

                        dummy.position.y = 0.5; dummy.rotation.x = -Math.PI / 2; dummy.updateMatrix();
                        if(aType === 'blue') imBlueRing.setMatrixAt(cBlue++, dummy.matrix);
                        if(aType === 'green') imGreenRing.setMatrixAt(cGreen++, dummy.matrix);
                        if(aType === 'red') imRedRing.setMatrixAt(cRed++, dummy.matrix);
                       if(aType === 'corrupted') imCorruptedRing.setMatrixAt(cCorrupted++, dummy.matrix);

                        const obTex = (typeof getObeliskTexture === 'function') ? getObeliskTexture(aType) : getPropTexture('obelisk');
                        const obTrueCol = !!(obTex && obTex._isCustomAtlas);
                        const hasDedicatedSkin = !!(typeof getCustomModelTexture === 'function' && getCustomModelTexture('props', 'obelisk_' + aType));
                        const baseHex = hasDedicatedSkin ? 0xffffff : obStoneHex;
                        const emHex = hasDedicatedSkin ? 0x050608 : (obTrueCol ? 0x24083a : 0x0c0c14);
                        const emInt = hasDedicatedSkin ? 0.15 : (obTrueCol ? 0.30 : 0.25);
                        const obMat = (AppSettings.useMobileLimits || AppSettings.isLow)
                            ? new THREE.MeshLambertMaterial({
                                color: baseHex,
                                emissive: emHex,
                                emissiveIntensity: emInt,
                                map: obTex,
                                vertexColors: !obTrueCol,
                                transparent: false,
                                depthWrite: true,
                                depthTest: true
                            })
                            : new THREE.MeshStandardMaterial({
                                color: baseHex,
                                emissive: emHex,
                                emissiveIntensity: emInt,
                                roughness: obTrueCol ? 0.78 : 0.82,
                                metalness: obTrueCol ? 0.18 : 0.34,
                                map: obTex,
                                bumpMap: (!obTrueCol && AppSettings.useEnemyBump) ? obTex : null,
                                bumpScale: 0.15,
                                vertexColors: !obTrueCol,
                                transparent: false,
                                depthWrite: true,
                                depthTest: true
                            });
                        const obMesh = new THREE.Mesh(window.GLOBAL_OBELISK_GEO, obMat);
                        obMesh.position.set(px, 0, pz);
                        obMesh.castShadow = true;
                        obMesh.receiveShadow = true;
                        this.mapGroup.add(obMesh);

                        dummy.position.set(px, 0.6, pz);
                        dummy.scale.setScalar(1.0);
                        dummy.rotation.set(0, 0, 0);
                        dummy.updateMatrix();
                        let currentFGlowIdx = idxFGlow;
                        imFloorGlows.setColorAt(idxFGlow, tempInstColor.setHex(obRuneHex));
                        imFloorGlows.setMatrixAt(idxFGlow++, dummy.matrix);

                        dummy.position.set(px, 0.45, pz);
                        dummy.rotation.set(0, Math.random() * Math.PI, 0);
                        dummy.scale.setScalar(1.25);
                        dummy.updateMatrix();
                        let currentRuneIdx = idxRune;
                        imRunes.setColorAt(idxRune, tempInstColor.setHex(obRuneHex));
                        imRunes.setMatrixAt(idxRune++, dummy.matrix);
                        dummy.position.set(px, 0, pz); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(1.4); dummy.updateMatrix();
                        let currentRayIdx = idxRay;
                        imRays.setColorAt(idxRay, tempInstColor.setHex(obRayHex));
                        imRays.setMatrixAt(idxRay++, dummy.matrix);

let iconMat = aType === 'blue' ? SharedMat.iconTime : (aType === 'green' ? SharedMat.iconMountain : (aType === 'corrupted' ? SharedMat.iconCorrupted : SharedMat.iconHysteria));
let iconSprite = new THREE.Sprite(iconMat);
iconSprite.position.set(px, 95, pz);
iconSprite.scale.set(26, 26, 1);
this.mapGroup.add(iconSprite);
Game.auraIcons.push(iconSprite);

let singleObeliskCrystalChance = (aType === 'corrupted') ? 1.0 : Math.min(0.85, 0.10 + (Game.floor * 0.04));
let singleObeliskDropsCrystal = (Math.random() < singleObeliskCrystalChance);

Game.auras.push({
    x: px, y: pz, type: aType,
    radius: auraRadius, radiusSq: auraRadius * auraRadius,
    active: true, colorIdx: colorIdx, obeliskIdx: -1,
    obeliskMesh: obMesh, obeliskMat: obMat,
    obeliskBaseHex: baseHex, obeliskIsTrueCol: obTrueCol, hasDedicatedSkin: hasDedicatedSkin,
    captured: false, darkenT: 0, ashTimer: 0,
    icon: iconSprite,
    runeIdx: currentRuneIdx,
    rayIdx: currentRayIdx,
    floorGlowIdx: currentFGlowIdx,
    dropsCrystal: singleObeliskDropsCrystal
});
                    } else if (!isBossFloor && this.grid[x][y] === 2 && !propOnTile && !treeOnTile && Math.random() < 0.015) {
                        let crystal = Game.getEnemy('crystal');
                        if (crystal) {
                            crystal.spawn(x * TILE_SIZE + TILE_SIZE / 2, y * TILE_SIZE + TILE_SIZE / 2, 'crystal', 1);
                            Game.enemies.push(crystal); Game.enemyGrid.insert(crystal);
                        }
                    }
                }
            }
        }

        meshDirt.count = idxDirt;
        meshGrass.count = idxGrass;
        meshRock.count = idxRock;

        if (idxInteractiveGrass > 1) {
            const arr = interactiveGrassMesh.instanceMatrix.array;
            const tmpMat = new Float32Array(16);
            const swapGrass = (a, b) => {
                if (a === b) return;
                const oa = a * 16, ob = b * 16;
                for (let k = 0; k < 16; k++) tmpMat[k] = arr[oa + k];
                for (let k = 0; k < 16; k++) arr[oa + k] = arr[ob + k];
                for (let k = 0; k < 16; k++) arr[ob + k] = tmpMat[k];
                const tTag = grassPassTag[a];
                grassPassTag[a] = grassPassTag[b];
                grassPassTag[b] = tTag;
            };
            let lo = 0, mid = 0, hi = idxInteractiveGrass - 1;
            while (mid <= hi) {
                const tag = grassPassTag[mid];
                if (tag === 0) {
                    swapGrass(lo, mid);
                    lo++;
                    mid++;
                } else if (tag === 1) {
                    mid++;
                } else {
                    swapGrass(mid, hi);
                    hi--;
                }
            }
        }
        this.grassMesh = interactiveGrassMesh;
        this.totalGrassSpawned = idxInteractiveGrass;
        interactiveGrassMesh.count = Math.floor(idxInteractiveGrass * AppSettings.grassDensityMult);
        interactiveGrassMesh.instanceMatrix.needsUpdate = true;
        if (idxInteractiveGrass > 0) this.mapGroup.add(interactiveGrassMesh);
        else { interactiveGrassMesh.dispose(); this.grassMesh = null; }
        const shuffleInstanced = (mesh, count, pairedShadowMesh = null) => {
            if (!mesh || count <= 1) return;
            const arrM = mesh.instanceMatrix.array;
            const arrC = mesh.instanceColor ? mesh.instanceColor.array : null;
            const cellAttr = (mesh.geometry && mesh.geometry.attributes) ? mesh.geometry.attributes.aAtlasCell : null;
            const arrCell = cellAttr ? cellAttr.array : null;
            const arrS = pairedShadowMesh ? pairedShadowMesh.instanceMatrix.array : null;
            for (let i = count - 1; i > 0; i--) {
                const j = (Math.random() * (i + 1)) | 0;
                const am = i * 16, bm = j * 16;
                for (let k = 0; k < 16; k++) { const tm = arrM[am + k]; arrM[am + k] = arrM[bm + k]; arrM[bm + k] = tm; }
                if (arrC) {
                    const ac = i * 3, bc = j * 3;
                    for (let k = 0; k < 3; k++) { const tc = arrC[ac + k]; arrC[ac + k] = arrC[bc + k]; arrC[bc + k] = tc; }
                }
                if (arrCell) {
                    const au = i * 2, bu = j * 2;
                    for (let k = 0; k < 2; k++) { const tu = arrCell[au + k]; arrCell[au + k] = arrCell[bu + k]; arrCell[bu + k] = tu; }
                }
                if (arrS) {
                    for (let k = 0; k < 16; k++) { const ts = arrS[am + k]; arrS[am + k] = arrS[bm + k]; arrS[bm + k] = ts; }
                }
            }
        };
        shuffleInstanced(meshDebris, idxDebris);
        this.debrisStaticMesh = meshDebris;
        this.totalDebrisStaticSpawned = idxDebris;
        meshDebris.count = Math.floor(idxDebris * (AppSettings.isLow ? 0.20 : (AppSettings.isUltra ? 1.0 : 0.58)));
        meshDebris.instanceMatrix.needsUpdate = true;
        if (meshDebris.instanceColor) meshDebris.instanceColor.needsUpdate = true;

        const initEnvMult = AppSettings.isLow ? 0.18 : (AppSettings.isUltra ? 1.0 : 0.55);
        shuffleInstanced(meshBiomeDecor, idxBiomeDecor, meshBiomeDecorShadows);
        this.biomeDecorMesh = meshBiomeDecor;
        this.biomeDecorShadowMesh = meshBiomeDecorShadows;
        this.totalBiomeDecorSpawned = idxBiomeDecor;
        const initDecCount = Math.floor(idxBiomeDecor * (AppSettings.isLow ? 0.24 : (AppSettings.isUltra ? 1.0 : 0.60)));
        meshBiomeDecor.count = initDecCount;
        meshBiomeDecorShadows.count = initDecCount;
        meshBiomeDecorShadows.visible = AppSettings.showContactShadows;
        meshBiomeDecor.instanceMatrix.needsUpdate = true;
        meshBiomeDecorShadows.instanceMatrix.needsUpdate = true;
        if (meshBiomeDecor.instanceColor) meshBiomeDecor.instanceColor.needsUpdate = true;

        shuffleInstanced(meshBiomeDecals, idxBiomeDecals);
        this.biomeDecalMesh = meshBiomeDecals;
        this.totalBiomeDecalSpawned = idxBiomeDecals;
        meshBiomeDecals.count = Math.floor(idxBiomeDecals * initEnvMult);
        meshBiomeDecals.instanceMatrix.needsUpdate = true;
        if (meshBiomeDecals.geometry.attributes.aAtlasCell) meshBiomeDecals.geometry.attributes.aAtlasCell.needsUpdate = true;

        shuffleInstanced(meshBiomeFoliage, idxBiomeFoliage);
        this.biomeFoliageMesh = meshBiomeFoliage;
        this.totalBiomeFoliageSpawned = idxBiomeFoliage;
        meshBiomeFoliage.count = Math.floor(idxBiomeFoliage * initEnvMult);
        meshBiomeFoliage.instanceMatrix.needsUpdate = true;
        if (meshBiomeFoliage.instanceColor) meshBiomeFoliage.instanceColor.needsUpdate = true;
        if (meshBiomeFoliage.geometry.attributes.aAtlasCell) meshBiomeFoliage.geometry.attributes.aAtlasCell.needsUpdate = true;
       meshTrees.count = idxTree;
        meshTrees.instanceMatrix.needsUpdate = true;
        meshTreeCanopy.count = idxTree;
        meshTreeCanopy.instanceMatrix.needsUpdate = true;
        this.treeCanopyMesh = meshTreeCanopy;
        this.treeTrunkMesh = meshTrees;
        meshTreeShadows.count = idxTree;
        meshTreeShadows.instanceMatrix.needsUpdate = true;
       meshTreeShadows.visible = AppSettings.showContactShadows;

        if (idxTree > 0) {
            this.mapGroup.add(meshTrees);
            this.mapGroup.add(meshTreeCanopy);
            this.mapGroup.add(meshTreeShadows);
        } else {
            if (canopyGeo && canopyGeo.dispose) canopyGeo.dispose();
            meshTrees.dispose();
            meshTreeCanopy.dispose();
            meshTreeShadows.dispose();
            this.treeCanopyMesh = null;
            this.treeTrunkMesh = null;
        }

        this.crateMesh.count = cPropIdx;
        this.urnMesh.count = uPropIdx;
        this.crateShadowMesh.count = cPropIdx;
        this.urnShadowMesh.count = uPropIdx;
        this.crateMesh.instanceMatrix.needsUpdate = true;
        this.urnMesh.instanceMatrix.needsUpdate = true;
        this.crateShadowMesh.instanceMatrix.needsUpdate = true;
        this.urnShadowMesh.instanceMatrix.needsUpdate = true;

        this.crateShadowMesh.visible = AppSettings.showContactShadows;
        this.urnShadowMesh.visible = AppSettings.showContactShadows;

        if (cPropIdx > 0) {
            this.mapGroup.add(this.crateMesh);
            this.mapGroup.add(this.crateShadowMesh);
        } else {
            this.crateMesh.dispose(); this.crateShadowMesh.dispose();
            this.crateMesh = null; this.crateShadowMesh = null;
        }
        if (uPropIdx > 0) {
            this.mapGroup.add(this.urnMesh);
            this.mapGroup.add(this.urnShadowMesh);
        } else {
            this.urnMesh.dispose(); this.urnShadowMesh.dispose();
            this.urnMesh = null; this.urnShadowMesh = null;
        }
        if (idxDebris > 0) this.mapGroup.add(meshDebris);
        else { meshDebris.dispose(); this.debrisStaticMesh = null; }
        if (idxBiomeDecor > 0) {
            this.mapGroup.add(meshBiomeDecor);
            this.mapGroup.add(meshBiomeDecorShadows);
        } else {
            meshBiomeDecor.dispose(); this.biomeDecorMesh = null;
            meshBiomeDecorShadows.dispose(); this.biomeDecorShadowMesh = null;
        }
        if (idxBiomeDecals > 0) this.mapGroup.add(meshBiomeDecals);
        else { meshBiomeDecals.dispose(); decalGeo.dispose(); this.biomeDecalMesh = null; }
        if (idxBiomeFoliage > 0) this.mapGroup.add(meshBiomeFoliage);
        else { meshBiomeFoliage.dispose(); foliageGeo.dispose(); this.biomeFoliageMesh = null; }

      // 4 grandi quadranti esterni oltre il PADDING per coprire il fumo fino all'orizzonte estremo della telecamera
        const padMinX = -PADDING * TILE_SIZE;
        const padMaxX = (this.width + PADDING) * TILE_SIZE;
        const padMinZ = -PADDING * TILE_SIZE;
        const padMaxZ = (this.height + PADDING) * TILE_SIZE;
        const padSpanX = padMaxX - padMinX;
        const farExtent = 4000;
        const outerSlabs = [
            { x: (padMinX + padMaxX) * 0.5, z: padMinZ - farExtent * 0.5, sx: (padSpanX + farExtent * 2) / TILE_SIZE, sz: farExtent / TILE_SIZE },
            { x: (padMinX + padMaxX) * 0.5, z: padMaxZ + farExtent * 0.5, sx: (padSpanX + farExtent * 2) / TILE_SIZE, sz: farExtent / TILE_SIZE },
            { x: padMinX - farExtent * 0.5, z: (padMinZ + padMaxZ) * 0.5, sx: farExtent / TILE_SIZE, sz: (padMaxZ - padMinZ) / TILE_SIZE },
            { x: padMaxX + farExtent * 0.5, z: (padMinZ + padMaxZ) * 0.5, sx: farExtent / TILE_SIZE, sz: (padMaxZ - padMinZ) / TILE_SIZE }
        ];
        for (let s = 0; s < outerSlabs.length; s++) {
            dummy.position.set(outerSlabs[s].x, 15.5, outerSlabs[s].z);
            dummy.scale.set(outerSlabs[s].sx, 1, outerSlabs[s].sz);
            dummy.rotation.set(0, 0, 0);
            dummy.updateMatrix();
            meshDarkVoid.setMatrixAt(idxDarkVoid++, dummy.matrix);
        }

        meshAbyss.count = idxAbyss;
        meshAbyss.instanceMatrix.needsUpdate = true;
        meshDarkVoid.count = idxDarkVoid;
        meshDarkVoid.instanceMatrix.needsUpdate = true;
        this.mapGroup.add(meshAbyss, meshDarkVoid, meshDirt, meshGrass, meshRock);

        // Frammenti rocciosi/monoliti fluttuanti nell'abisso esterno (1 singola InstancedMesh, animati 100% su GPU)
        {
            const shardCandidates = [];
            if (wallOuterFlags) {
                for (let gx = 0; gx < this.width; gx += 3) {
                    for (let gy = 0; gy < this.height; gy += 3) {
                        if (!wallOuterFlags[gx * this.height + gy]) continue;
                        // Verifica che sia davvero nel vuoto aperto (almeno 2 celle lontano dal pavimento)
                        let nearFloor = false;
                        for (let dx = -2; dx <= 2 && !nearFloor; dx++) {
                            for (let dy = -2; dy <= 2; dy++) {
                                const nx = gx + dx, ny = gy + dy;
                                if (nx >= 0 && nx < this.width && ny >= 0 && ny < this.height && this.grid[nx][ny] !== 1) {
                                    nearFloor = true; break;
                                }
                            }
                        }
                        if (!nearFloor) {
                            shardCandidates.push({
                                x: gx * TILE_SIZE + TILE_SIZE * 0.5,
                                z: gy * TILE_SIZE + TILE_SIZE * 0.5
                            });
                        }
                    }
                }
            }
            const maxShards = isTouchDevice ? 14 : 24;
            if (shardCandidates.length > 0) {
                if (!window.GLOBAL_VOID_SHARD_GEO) {
                    const sg = new THREE.DodecahedronGeometry(1.0, 0);
                    sg.scale(0.85, 1.55, 0.85);
                    sg.computeVertexNormals();
                    sg._isGlobalCached = true;
                    window.GLOBAL_VOID_SHARD_GEO = sg;
                }
                if (!window.GLOBAL_VOID_SHARD_MAT) {
                    const sm = new THREE.MeshBasicMaterial({ color: 0xffffff });
                    sm.customProgramCacheKey = () => 'void_floating_shards_v1';
                    sm.onBeforeCompile = (shader) => {
                        shader.uniforms.uTime = InteractiveGrassSystem.uniforms.uTime;
                        shader.uniforms.uVoidDeep = window.GLOBAL_VOID_UNIFORMS.uVoidDeep;
                        shader.uniforms.uVoidAccent = window.GLOBAL_VOID_UNIFORMS.uVoidAccent;
                        shader.vertexShader = `
                            uniform float uTime;
                            attribute float aShardPhase;
                            varying float vShardY;
                            varying float vShardTop;
                        ` + shader.vertexShader.replace(
                            '#include <begin_vertex>',
                            `
                            #include <begin_vertex>
                            float bob = sin(uTime * 0.85 + aShardPhase) * 0.22;
                            float ang = uTime * 0.16 + aShardPhase;
                            float ca = cos(ang), sa = sin(ang);
                            transformed.xz = vec2(transformed.x * ca - transformed.z * sa, transformed.x * sa + transformed.z * ca);
                            transformed.y += bob;
                            vShardY = clamp(position.y * 0.35 + 0.5, 0.0, 1.0);
                            vShardTop = clamp(normal.y * 0.5 + 0.5, 0.0, 1.0);
                            `
                        );
                        shader.fragmentShader = `
                            uniform vec3 uVoidDeep;
                            uniform vec3 uVoidAccent;
                            varying float vShardY;
                            varying float vShardTop;
                        ` + shader.fragmentShader.replace(
                            '#include <color_fragment>',
                            `
                            #include <color_fragment>
                            vec3 baseRock = mix(uVoidDeep * 1.15, vec3(0.16, 0.19, 0.26), vShardTop * 0.65);
                            vec3 rimGlow = uVoidAccent * (0.45 + 0.55 * (1.0 - vShardY));
                            diffuseColor.rgb = baseRock + rimGlow * 0.55;
                            `
                        );
                    };
                    sm._isGlobalCached = true;
                    window.GLOBAL_VOID_SHARD_MAT = sm;
                }
                const count = Math.min(maxShards, shardCandidates.length);
                const shardGeo = window.GLOBAL_VOID_SHARD_GEO.clone();
                const phases = new Float32Array(count);
                for (let i = 0; i < count; i++) phases[i] = i * 1.731 + Math.random() * 6.283;
                shardGeo.setAttribute('aShardPhase', new THREE.InstancedBufferAttribute(phases, 1));
                const meshVoidShards = new THREE.InstancedMesh(shardGeo, window.GLOBAL_VOID_SHARD_MAT, count);
                meshVoidShards.renderOrder = 5;
                meshVoidShards.frustumCulled = false;
                meshVoidShards.visible = !AppSettings.isLow;
                const step = shardCandidates.length / count;
                for (let i = 0; i < count; i++) {
                    const c = shardCandidates[Math.min(shardCandidates.length - 1, Math.floor(i * step))];
                    const sx = 11 + ((i * 7) % 14);
                    const sy = 16 + ((i * 11) % 20);
                    const sz = 11 + ((i * 5) % 13);
                    dummy.position.set(c.x + (((i * 17) % 24) - 12), 20.0 + ((i * 9) % 14), c.z + (((i * 13) % 24) - 12));
                    dummy.rotation.set(((i % 5) - 2) * 0.12, (i * 1.37) % 6.28, (((i + 2) % 5) - 2) * 0.10);
                    dummy.scale.set(sx, sy, sz);
                    dummy.updateMatrix();
                    meshVoidShards.setMatrixAt(i, dummy.matrix);
                }
                meshVoidShards.instanceMatrix.needsUpdate = true;
                this.meshVoidShards = meshVoidShards;
                this.mapGroup.add(meshVoidShards);
            }
        }

        imRunes.count = idxRune;
        imRays.count = idxRay;
        imFloorGlows.count = idxFGlow;

        if (idxRune > 0) {
            imRunes.instanceMatrix.needsUpdate = true;
            if (imRunes.instanceColor) imRunes.instanceColor.needsUpdate = true;
            this.mapGroup.add(imRunes);
        } else {
            imRunes.dispose(); runeMat.dispose(); this.runesMesh = null;
        }
        if (idxRay > 0) {
            imRays.visible = !AppSettings.isLow;
            imRays.instanceMatrix.needsUpdate = true;
            if (imRays.instanceColor) imRays.instanceColor.needsUpdate = true;
            this.mapGroup.add(imRays);
        } else {
            imRays.dispose(); rayMat.dispose(); this.raysMesh = null;
        }
        if (idxFGlow > 0) {
            imFloorGlows.instanceMatrix.needsUpdate = true;
            if (imFloorGlows.instanceColor) imFloorGlows.instanceColor.needsUpdate = true;
            this.mapGroup.add(imFloorGlows);
        } else {
            imFloorGlows.dispose(); floorGlowMat.dispose(); this.floorGlowsMesh = null;
        }

        imBlueDome.count = cBlue; imBlueRing.count = cBlue;
        imGreenDome.count = cGreen; imGreenRing.count = cGreen;
        imRedDome.count = cRed; imRedRing.count = cRed;
        imCorruptedDome.count = cCorrupted; imCorruptedRing.count = cCorrupted;

        if (cBlue > 0) {
            this.mapGroup.add(imBlueDome, imBlueRing);
            imBlueDome.instanceMatrix.needsUpdate = true;
            imBlueRing.instanceMatrix.needsUpdate = true;
        } else { imBlueDome.dispose(); imBlueRing.dispose(); }
        if (cGreen > 0) {
            this.mapGroup.add(imGreenDome, imGreenRing);
            imGreenDome.instanceMatrix.needsUpdate = true;
            imGreenRing.instanceMatrix.needsUpdate = true;
        } else { imGreenDome.dispose(); imGreenRing.dispose(); }
        if (cRed > 0) {
            this.mapGroup.add(imRedDome, imRedRing);
            imRedDome.instanceMatrix.needsUpdate = true;
            imRedRing.instanceMatrix.needsUpdate = true;
        } else { imRedDome.dispose(); imRedRing.dispose(); }
        if (cCorrupted > 0) {
            this.mapGroup.add(imCorruptedDome, imCorruptedRing);
            imCorruptedDome.instanceMatrix.needsUpdate = true;
            imCorruptedRing.instanceMatrix.needsUpdate = true;
        } else { imCorruptedDome.dispose(); imCorruptedRing.dispose(); }

        const texSmoke = Preloader.textures.smoke;

        let fogCount = isTouchDevice ? 24 : 95; this.maxFogAllocated = fogCount;
        // Nebbia bassa 100% animata su GPU tramite Vertex Shader (uTime + attributi per istanza)
        if (texSmoke && fogCount > 0) {
            texSmoke.wrapS = THREE.RepeatWrapping;
            texSmoke.wrapT = THREE.RepeatWrapping;
            texSmoke.encoding = THREE.sRGBEncoding;

            if (!window.GLOBAL_FOG_BOUNDS_UNIFORM) {
                window.GLOBAL_FOG_BOUNDS_UNIFORM = { value: new THREE.Vector4(0, 1920, 1920, 0) };
            }
            const minBound = TILE_SIZE * 1.2;
            const spanX = Math.max(1, (this.width * TILE_SIZE) - minBound * 2);
            const spanZ = Math.max(1, (this.height * TILE_SIZE) - minBound * 2);
            window.GLOBAL_FOG_BOUNDS_UNIFORM.value.set(minBound, spanX, spanZ, 0);

            if (!window.GLOBAL_FOG_GEO) {
                window.GLOBAL_FOG_GEO = new THREE.PlaneGeometry(215, 215);
                window.GLOBAL_FOG_GEO.rotateX(-Math.PI / 2);
                window.GLOBAL_FOG_MAT = new THREE.MeshBasicMaterial({
                    map: texSmoke, color: 0x5c8568, transparent: true, opacity: 0.16, depthWrite: false, depthTest: true, blending: THREE.NormalBlending
                });
                window.GLOBAL_FOG_MAT.customProgramCacheKey = () => 'gpu_ground_fog_v1';
                window.GLOBAL_FOG_MAT.onBeforeCompile = (shader) => {
                    shader.uniforms.uTime = InteractiveGrassSystem.uniforms.uTime;
                    shader.uniforms.uFogBounds = window.GLOBAL_FOG_BOUNDS_UNIFORM;
                    shader.vertexShader = `
                        attribute vec4 aFogBase;
                        attribute vec4 aFogVel;
                        attribute float aFogIdx;
                        uniform float uTime;
                        uniform vec4 uFogBounds;
                    ` + shader.vertexShader.replace(
                        '#include <project_vertex>',
                        `
                        float fMin = uFogBounds.x;
                        float fSpanX = max(1.0, uFogBounds.y);
                        float fSpanZ = max(1.0, uFogBounds.z);
                        float fx = fMin + mod(aFogBase.x - fMin + aFogVel.x * uTime, fSpanX);
                        float fz = fMin + mod(aFogBase.z - fMin + aFogVel.y * uTime, fSpanZ);
                        float fRot = aFogVel.w + aFogVel.z * uTime;
                        float fScale = aFogBase.w * (0.94 + sin(uTime * 0.7 + aFogIdx * 1.3) * 0.08);
                        float fc = cos(fRot);
                        float fs = sin(fRot);
                        vec3 fLocal = transformed;
                        float rx = (fLocal.x * fc + fLocal.z * fs) * fScale;
                        float rz = (-fLocal.x * fs + fLocal.z * fc) * fScale;
                        vec4 mvPosition = vec4(fx + rx, aFogBase.y + fLocal.y, fz + rz, 1.0);
                        mvPosition = modelViewMatrix * mvPosition;
                        gl_Position = projectionMatrix * mvPosition;
                        `
                    );
                };
            }
            if (currentTheme && currentTheme.groundMist) {
                window.GLOBAL_FOG_MAT.color.setHex(currentTheme.groundMist);
            }
            if (typeof Game !== 'undefined' && typeof Game.getThemeMaterialSpec === 'function') {
                window.GLOBAL_FOG_MAT.opacity = Game.getThemeMaterialSpec(Game.currentThemeIndex).fogOp;
            }

            const fogGeo = window.GLOBAL_FOG_GEO.clone();
            const fogBaseArr = new Float32Array(fogCount * 4);
            const fogVelArr = new Float32Array(fogCount * 4);
            const fogIdxArr = new Float32Array(fogCount);
            const idMat = new THREE.Matrix4();

            for (let i = 0; i < fogCount; i++) {
                let tile = this.getRandomFloorTile();
                // Evita di generare nuvole basse addossate ai muri perimetrali (nessuno stacco netto sulla roccia)
                for (let tries = 0; tries < 6; tries++) {
                    if (tile.x > 1 && tile.x < this.width - 2 && tile.y > 1 && tile.y < this.height - 2 &&
                        this.grid[tile.x - 1][tile.y] !== 1 && this.grid[tile.x + 1][tile.y] !== 1 &&
                        this.grid[tile.x][tile.y - 1] !== 1 && this.grid[tile.x][tile.y + 1] !== 1) break;
                    tile = this.getRandomFloorTile();
                }
                let px = tile.x * TILE_SIZE + MathUtils.randomRange(10, TILE_SIZE - 10);
                let pz = tile.y * TILE_SIZE + MathUtils.randomRange(10, TILE_SIZE - 10);
                let py = MathUtils.randomRange(1.8, 4.4);
                let s = isTouchDevice ? MathUtils.randomRange(1.05, 1.68) : MathUtils.randomRange(0.85, 1.55);
                let rotY = Math.random() * Math.PI * 2;
                let vx = 12 + MathUtils.randomRange(-6, 6);
                let vz = 7 + MathUtils.randomRange(-5, 5);
                let vRot = MathUtils.randomRange(-0.025, 0.025);

                fogBaseArr[i * 4] = px;
                fogBaseArr[i * 4 + 1] = py;
                fogBaseArr[i * 4 + 2] = pz;
                fogBaseArr[i * 4 + 3] = s;
                fogVelArr[i * 4] = vx;
                fogVelArr[i * 4 + 1] = vz;
                fogVelArr[i * 4 + 2] = vRot;
                fogVelArr[i * 4 + 3] = rotY;
                fogIdxArr[i] = i;
            }
            fogGeo.setAttribute('aFogBase', new THREE.InstancedBufferAttribute(fogBaseArr, 4));
            fogGeo.setAttribute('aFogVel', new THREE.InstancedBufferAttribute(fogVelArr, 4));
            fogGeo.setAttribute('aFogIdx', new THREE.InstancedBufferAttribute(fogIdxArr, 1));
            fogGeo.boundingSphere = window.GLOBAL_GIANT_SPHERE;

            this.fogMesh = new THREE.InstancedMesh(fogGeo, window.GLOBAL_FOG_MAT, fogCount);
            this.fogMesh.frustumCulled = false;
            this.fogMesh.renderOrder = 3;
            for (let i = 0; i < fogCount; i++) this.fogMesh.setMatrixAt(i, idMat);
            this.fogMesh.instanceMatrix.needsUpdate = true;
            this.fogMesh.count = Math.min(AppSettings.targetFogCount, fogCount);
            this.fogMesh.visible = this.fogMesh.count > 0;
            this.mapGroup.add(this.fogMesh);
        }

        Game.portals = [];
        if (!isBossFloor && rooms.length >= 2) {
            let candidateRooms = rooms.filter(r => this.grid[r.center.x][r.center.y] === 2);
            let bestA = null, bestB = null, maxDistSq = 0;
            for (let i = 0; i < candidateRooms.length; i++) {
                for (let j = i + 1; j < candidateRooms.length; j++) {
                    let dx = candidateRooms[i].center.x - candidateRooms[j].center.x;
                    let dy = candidateRooms[i].center.y - candidateRooms[j].center.y;
                    let dSq = dx * dx + dy * dy;
                    if (dSq > maxDistSq) {
                        maxDistSq = dSq;
                        bestA = candidateRooms[i];
                        bestB = candidateRooms[j];
                    }
                }
            }

            if (bestA && bestB && maxDistSq >= 64) {
                const pSpec = Game.getThemeMaterialSpec(Game.currentThemeIndex);
                const pColor = pSpec.portalHex || 0xa855f7;
                const pAccent = pSpec.portalAccentHex || 0xd946ef;
                const pParticleMat = pSpec.portalSprite || SharedMat.spritePurple;
                const pAccentSprite = SharedMat.spritePink;

                // Geometrie globali condivise del varco (marcate _isGlobalCached per non essere mai deallocate da clearMap)
                const cachePortalGeo = (key, factory) => {
                    if (!window[key]) {
                        const g = factory();
                        g._isGlobalCached = true;
                        window[key] = g;
                    }
                    return window[key];
                };
                const portalFrameGeo = cachePortalGeo('GLOBAL_PORTAL_FRAME_GEO', () => createPortalFrameGeometry());
                const pulseRingGeo = cachePortalGeo('GLOBAL_PORTAL_PULSE_RING_GEO', () => {
                    const g = new THREE.RingGeometry(17.5, 20.8, 32);
                    g.rotateX(-Math.PI / 2);
                    return g;
                });
                const vortexGeo = cachePortalGeo('GLOBAL_PORTAL_VORTEX_GEO', () => new THREE.CircleGeometry(20.6, 32));
                const crystalGeo = cachePortalGeo('GLOBAL_PORTAL_CRYSTAL_GEO', () => {
                    const g = new THREE.OctahedronGeometry(4.4, 0);
                    g.scale(0.82, 1.55, 0.82);
                    return g;
                });
                const beaconGeo = cachePortalGeo('GLOBAL_PORTAL_BEACON_GEO', () => {
                    const g = new THREE.CylinderGeometry(9.5, 16.5, 130, 16, 1, true);
                    g.translate(0, 65.0, 0);
                    return g;
                });

                // Struttura in pietra scura opaca: ZERO emissive (solo l'apertura del portale brilla!)
                const portalTex = (typeof getPortalTexture === 'function')
                    ? getPortalTexture(Game.currentThemeIndex)
                    : ((typeof getPropTexture === 'function') ? getPropTexture('portal') : ModelTextureFactory.getUtility('portal'));
                const portalTrueCol = !!(portalTex && portalTex._isCustomAtlas);
                const frameMat = new THREE.MeshStandardMaterial({
                    color: portalTrueCol ? 0xffffff : 0xbec4d2,
                    map: portalTex,
                    emissive: 0x000000,
                    emissiveIntensity: 0.0,
                    roughness: 0.80,
                    metalness: 0.24
                });
                const innerRimMat = new THREE.MeshBasicMaterial({
                    color: pColor, transparent: true, opacity: 0.85,
                    blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
                });
                const crystalMat = new THREE.MeshStandardMaterial({
                    color: 0x3b0764, emissive: pColor, emissiveIntensity: 1.15,
                    roughness: 0.20, metalness: 0.25, flatShading: true
                });
                const baseRuneMat = new THREE.MeshBasicMaterial({
                    map: RUNE_TEX, color: pColor, transparent: true, opacity: 0.56,
                    blending: THREE.AdditiveBlending, depthWrite: false
                });
                const pulseRingMat = new THREE.MeshBasicMaterial({
                    color: pAccent, transparent: true, opacity: 0.45,
                    blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
                });
                // Shader Void Cosmico: centro nero profondo con stelle lontane risucchiate + energia viola brillante sul varco
                const vortexMat = new THREE.ShaderMaterial({
                    uniforms: {
                        uTime: { value: 0 },
                        uColorA: { value: new THREE.Color(pColor) },
                        uColorB: { value: new THREE.Color(pAccent) },
                        uReady: { value: 1.0 }
                    },
                    vertexShader: `
                        varying vec2 vUv;
                        void main() {
                            vUv = uv;
                            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
                        }
                    `,
                    fragmentShader: `
                        uniform float uTime;
                        uniform vec3 uColorA;
                        uniform vec3 uColorB;
                        uniform float uReady;
                        varying vec2 vUv;

                        float hash21(vec2 p) {
                            p = fract(p * vec2(123.34, 456.21));
                            p += dot(p, p + 45.32);
                            return fract(p.x * p.y);
                        }

                        void main() {
                            vec2 p = vUv * 2.0 - 1.0;
                            float r = length(p);
                            if (r > 1.0) discard;
                            float ang = atan(p.y, p.x);

                            float speed = mix(0.6, 2.4, uReady);

                            // Abisso nero profondo del Void al centro con stelle lontane in rotazione
                            vec3 voidCore = vec3(0.010, 0.004, 0.026);
                            float starAng = ang + uTime * 0.22 - r * 1.4;
                            vec2 starUv = vec2(cos(starAng), sin(starAng)) * r * 6.5;
                            vec2 gv = fract(starUv) - 0.5;
                            vec2 id = floor(starUv);
                            float rnd = hash21(id);
                            float star = 0.0;
                            if (rnd > 0.72) {
                                vec2 off = (vec2(hash21(id + 7.3), hash21(id + 19.1)) - 0.5) * 0.6;
                                float d = length(gv - off);
                                float twinkle = 0.55 + 0.45 * sin(uTime * (2.5 + rnd * 4.0) + rnd * 18.0);
                                star = smoothstep(0.11, 0.01, d) * twinkle * (1.0 - smoothstep(0.68, 0.96, r));
                            }

                            // Filamenti di energia viola che avvolgono l'orizzonte degli eventi lasciando intravedere il vuoto nero al centro
                            float swirl1 = sin(ang * 4.0 - r * 10.5 + uTime * speed);
                            float swirl2 = sin(ang * 3.0 + r * 7.5 - uTime * (speed * 0.72));
                            float tendrils = smoothstep(0.05, 0.92, swirl1 * 0.62 + swirl2 * 0.38);
                            float voidMask = smoothstep(0.24, 0.84, r);

                            vec3 deepViolet = vec3(0.26, 0.04, 0.48);
                            vec3 riftEnergy = mix(uColorA, uColorB, clamp(0.5 + 0.5 * sin(ang * 2.0 + r * 5.0 - uTime * 1.6), 0.0, 1.0));
                            float rim = smoothstep(0.74, 0.94, r) * (1.0 - smoothstep(0.94, 1.0, r));
                            float innerHalo = smoothstep(0.45, 0.80, r) * (1.0 - smoothstep(0.80, 0.96, r));

                            vec3 col = voidCore;
                            col += mix(vec3(0.85, 0.75, 1.0), uColorB, 0.45) * star * 1.15;
                            col = mix(col, deepViolet, innerHalo * 0.55);
                            col += riftEnergy * tendrils * voidMask * 1.05;
                            col += mix(uColorA, vec3(0.95, 0.84, 1.0), 0.42) * rim * 1.65;

                            col *= mix(0.35, 1.0, uReady);
                            float alpha = smoothstep(1.0, 0.90, r) * mix(0.78, 0.98, uReady);
                            gl_FragColor = vec4(col, alpha);
                        }
                    `,
                    transparent: true,
                    depthWrite: false,
                    side: THREE.DoubleSide
                });
                const beaconMat = new THREE.ShaderMaterial({
                    uniforms: {
                        uTime: { value: 0 },
                        uColorA: { value: new THREE.Color(pColor) },
                        uColorB: { value: new THREE.Color(pAccent) },
                        uReady: { value: 1.0 }
                    },
                    vertexShader: `
                        varying vec2 vUv;
                        varying vec3 vNormalV;
                        varying vec3 vViewPos;
                        void main() {
                            vUv = uv;
                            vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
                            vViewPos = -mvPos.xyz;
                            vNormalV = normalize(normalMatrix * normal);
                            gl_Position = projectionMatrix * mvPos;
                        }
                    `,
                    fragmentShader: `
                        uniform float uTime;
                        uniform vec3 uColorA;
                        uniform vec3 uColorB;
                        uniform float uReady;
                        varying vec2 vUv;
                        varying vec3 vNormalV;
                        varying vec3 vViewPos;
                        void main() {
                            vec3 N = normalize(vNormalV);
                            vec3 V = normalize(vViewPos);
                            float edgeSoft = pow(abs(dot(N, V)), 1.55);
                            float vFade = smoothstep(0.0, 0.14, vUv.y) * pow(1.0 - vUv.y, 2.0);
                            float bands = 0.72 + 0.28 * sin(vUv.x * 18.8495 - vUv.y * 9.0 + uTime * 2.2);
                            vec3 col = mix(uColorA, uColorB, vUv.y * 0.55);
                            float alpha = edgeSoft * vFade * bands * mix(0.04, 0.16, uReady);
                            gl_FragColor = vec4(col, alpha);
                        }
                    `,
                    transparent: true,
                    blending: THREE.AdditiveBlending,
                    depthWrite: false,
                    side: THREE.DoubleSide
                });

                const selectedRooms = [bestA, bestB];
                for (let i = 0; i < 2; i++) {
                    let px = selectedRooms[i].center.x * TILE_SIZE + TILE_SIZE / 2;
                    let pz = selectedRooms[i].center.y * TILE_SIZE + TILE_SIZE / 2;

                    for (let c = 0; c < Game.propsCrates.length; c++) {
                        if (Game.propsCrates[c].active && MathUtils.distanceSq({x: px, y: pz}, Game.propsCrates[c]) < 2500) {
                            Game.propsCrates[c].destroy(true);
                        }
                    }
                    for (let u = 0; u < Game.propsUrns.length; u++) {
                        if (Game.propsUrns[u].active && MathUtils.distanceSq({x: px, y: pz}, Game.propsUrns[u]) < 2500) {
                            Game.propsUrns[u].destroy(true);
                        }
                    }

                    let pGroup = new THREE.Group();
                    pGroup.position.set(px, 0, pz);

                    // Struttura architettonica in pietra scura opaca (non luminosa, modificabile via prop_portal.obj / .png)
                    let frameStructure = new THREE.Mesh(portalFrameGeo, frameMat);
                    pGroup.add(frameStructure);

                    // Sottile onda viola sul gradino + cerchio runico contenuto nel basamento
                    let pulseRing = new THREE.Mesh(pulseRingGeo, pulseRingMat);
                    pulseRing.position.y = 6.15;
                    let baseRune = new THREE.Mesh(window.GLOBAL_FLOORGLOW_GEO, baseRuneMat);
                    baseRune.position.y = 6.22;
                    baseRune.scale.setScalar(0.76);
                    pGroup.add(pulseRing, baseRune);

                    // Cristalli di ametista sopra i pilastri laterali
                    let pillarCryL = new THREE.Mesh(crystalGeo, crystalMat);
                    pillarCryL.position.set(-25.5, 47.0, 0);
                    pillarCryL.scale.setScalar(0.58);
                    let pillarCryR = new THREE.Mesh(crystalGeo, crystalMat);
                    pillarCryR.position.set(25.5, 47.0, 0);
                    pillarCryR.scale.setScalar(0.58);
                    pGroup.add(pillarCryL, pillarCryR);

                    // Bordo sottile viola + apertura Void dimensionale dentro l'arco
                    let archGroup = new THREE.Group();
                    archGroup.position.y = 35.0;
                    archGroup.scale.set(1.0, 1.24, 1.0);

                    let innerRim = new THREE.Mesh(SharedGeo.torus, innerRimMat);
                    innerRim.scale.set(19.6, 19.6, 5.2);
                    archGroup.add(innerRim);

                    let vortexMesh = new THREE.Mesh(vortexGeo, vortexMat);
                    vortexMesh.renderOrder = 2;
                    archGroup.add(vortexMesh);
                    pGroup.add(archGroup);

                    // Cristallo chiave in ametista fluttuante sopra la volta
                    let keystone = new THREE.Mesh(crystalGeo, crystalMat);
                    keystone.position.set(0, 75.5, 0);
                    keystone.scale.setScalar(0.90);
                    pGroup.add(keystone);

                    // Mini-icona tematica fluttuante sopra il varco (coerente con le icone degli obelischi)
                    let portalIconSprite = null;
                    if (typeof SharedMat !== 'undefined' && SharedMat.iconPortal) {
                        portalIconSprite = new THREE.Sprite(SharedMat.iconPortal);
                        portalIconSprite.position.set(0, 95.5, 0);
                        portalIconSprite.scale.set(22, 22, 1);
                        portalIconSprite.renderOrder = 4;
                        pGroup.add(portalIconSprite);
                    }

                    // Sottile fascio viola che sale solo dall'apertura del portale
                    let beaconMesh = new THREE.Mesh(beaconGeo, beaconMat);
                    beaconMesh.position.y = 14.0;
                    beaconMesh.renderOrder = 3;
                    pGroup.add(beaconMesh);

                    this.mapGroup.add(pGroup);

                    Game.portals.push({
                        x: px, y: pz, targetIndex: 1 - i,
                        group: pGroup, frameStructure: frameStructure, vortexMesh: vortexMesh, baseRune: baseRune,
                        pulseRing: pulseRing, keystone: keystone, iconSprite: portalIconSprite,
                        pillarCryL: pillarCryL, pillarCryR: pillarCryR,
                        frameMat: frameMat, frameIsTrueColor: portalTrueCol, themeIndex: Game.currentThemeIndex,
                        innerRimMat: innerRimMat, crystalMat: crystalMat,
                        baseRuneMat: baseRuneMat, pulseRingMat: pulseRingMat,
                        vortexMat: vortexMat, beaconMat: beaconMat,
                        colorHex: pColor, accentHex: pAccent,
                        particleMat: pParticleMat, accentSprite: pAccentSprite
                    });
                }
            }
        }

        this.mapGroup.traverse(c => {
            if (c.isInstancedMesh) c.frustumCulled = false;
        });
        if (Game.bloodMesh) Game.bloodMesh.renderOrder = -6;
        Game.scene.add(this.mapGroup);
    }

    carveCorridor(x1, y1, x2, y2) {
        let x = x1, y = y1;
        while (x !== x2) { this.grid[x][y] = 2; this.grid[x][y+1] = 2; x += (x2 > x) ? 1 : -1; }
        while (y !== y2) { this.grid[x][y] = 2; this.grid[x+1][y] = 2; y += (y2 > y) ? 1 : -1; }
    }
    getRandomFloorTile() {
        let attempts = 0;
        while(attempts < 1000) { let x = MathUtils.randomInt(1, this.width - 2), y = MathUtils.randomInt(1, this.height - 2); if (this.grid[x][y] === 2) return {x, y}; attempts++; }
        return {x: 2, y: 2};
    }

    getPitDepthInfo(wx, wz) {
        const out = this._pitInfo || (this._pitInfo = { groundY: 0, inPit: false, sDist: -999 });
        if (!this.pitPolys || this.pitPolys.length === 0) {
            out.groundY = 0; out.inPit = false; out.sDist = -999;
            return out;
        }

        // Fast-exit O(1): se nessuna cella 3x3 attorno al player è una fossa (5), salta ogni calcolo poligonale
        const gx = Math.floor(wx / TILE_SIZE), gz = Math.floor(wz / TILE_SIZE);
        let nearPitTile = false;
        for (let dx = -1; dx <= 1 && !nearPitTile; dx++) {
            const col = this.grid[gx + dx];
            if (col && (col[gz - 1] === 5 || col[gz] === 5 || col[gz + 1] === 5)) nearPitTile = true;
        }
        if (!nearPitTile) {
            out.groundY = 0; out.inPit = false; out.sDist = -999;
            return out;
        }

        let inside = false;
        let minDistSq = Infinity;
        for (let p = 0; p < this.pitPolys.length; p++) {
            const poly = this.pitPolys[p];
            if (wx < poly.minX - 16 || wx > poly.maxX + 16 || wz < poly.minZ - 16 || wz > poly.maxZ + 16) continue;
            const c = poly.coords;
            const n = c.length;
            const checkRay = (wz >= poly.minZ && wz <= poly.maxZ && wx <= poly.maxX);

            for (let i = 0, j = n - 2; i < n; j = i, i += 2) {
                const x0 = c[j], z0 = c[j + 1];
                const x1 = c[i], z1 = c[i + 1];

                if (checkRay && ((z0 > wz) !== (z1 > wz))) {
                    const xInt = x0 + (wz - z0) * (x1 - x0) / (z1 - z0);
                    if (wx < xInt) inside = !inside;
                }

                const dx = x1 - x0, dz = z1 - z0;
                const lenSq = dx * dx + dz * dz;
                let t = lenSq > 0.0001 ? ((wx - x0) * dx + (wz - z0) * dz) / lenSq : 0;
                if (t < 0) t = 0; else if (t > 1) t = 1;
                const px = x0 + t * dx - wx;
                const pz = z0 + t * dz - wz;
                const dSq = px * px + pz * pz;
                if (dSq < minDistSq) minDistSq = dSq;
            }
        }

        const dist = minDistSq < Infinity ? Math.sqrt(minDistSq) : 999;
        const sDist = inside ? dist : -dist;
        out.sDist = sDist;

        const isIce = (Game.currentThemeIndex === 2);
        // Il mantello ha raggio base 12: resta a quota 0 finché non supera realmente il ciglio scolpito
        if (sDist <= 8.0) {
            out.groundY = 0;
            out.inPit = false;
        } else if (isIce) {
            let t = Math.min(1.0, (sDist - 8.0) / 6.5);
            t = t * t * (3.0 - 2.0 * t);
            out.groundY = -8.5 * t;
            out.inPit = (sDist >= 11.0);
        } else {
            let t = Math.min(1.0, (sDist - 8.0) / 8.5);
            t = t * t * (3.0 - 2.0 * t);
            out.groundY = -21.0 * t;
            out.inPit = (sDist >= 12.0);
        }
        return out;
    }

    buildContinuousRockWalls(themeIdx) {
        const W = this.width, H = this.height;
        const isWallTile = (gx, gy) => (gx < 0 || gx >= W || gy < 0 || gy >= H || this.grid[gx][gy] === 1);
        const isOpenTile = (gx, gy) => (gx >= 0 && gx < W && gy >= 0 && gy < H && this.grid[gx][gy] !== 1);

        // 1. Classifica muri esterni (connessi al perimetro della mappa) vs isole rocciose interne
        const outerWallFlags = new Uint8Array(W * H);
        const bfsQueue = new Int32Array(W * H);
        let qHead = 0, qTail = 0;
        const enqueueOuter = (gx, gy) => {
            if (gx < 0 || gx >= W || gy < 0 || gy >= H) return;
            const idx = gx * H + gy;
            if (outerWallFlags[idx] || this.grid[gx][gy] !== 1) return;
            outerWallFlags[idx] = 1;
            bfsQueue[qTail++] = idx;
        };
        for (let x = 0; x < W; x++) { enqueueOuter(x, 0); enqueueOuter(x, H - 1); }
        for (let y = 0; y < H; y++) { enqueueOuter(0, y); enqueueOuter(W - 1, y); }
        while (qHead < qTail) {
            const cur = bfsQueue[qHead++];
            const cx = (cur / H) | 0;
            const cy = cur - cx * H;
            enqueueOuter(cx + 1, cy);
            enqueueOuter(cx - 1, cy);
            enqueueOuter(cx, cy + 1);
            enqueueOuter(cx, cy - 1);
        }

        // 2. Estrazione archi di contorno tra spazio aperto (grid !== 1) e parete rocciosa (grid === 1)
        const rawEdges = [];
        const startMap = new Map();
        const addEdge = (vx0, vy0, vx1, vy1, adjX, adjY) => {
            const idx = rawEdges.length;
            const dx = vx1 - vx0, dy = vy1 - vy0;
            // Normale puntata VERSO L'INTERNO della parete rocciosa: (dy, -dx)
            rawEdges.push({ vx0, vy0, vx1, vy1, dx, dy, inX: dy, inY: -dx, adjX, adjY, used: false });
            const key = vx0 * 1024 + vy0;
            let bucket = startMap.get(key);
            if (!bucket) { bucket = []; startMap.set(key, bucket); }
            bucket.push(idx);
        };

        for (let gx = 0; gx < W; gx++) {
            for (let gy = 0; gy < H; gy++) {
                if (!isOpenTile(gx, gy)) continue;
                if (isWallTile(gx, gy - 1)) addEdge(gx, gy, gx + 1, gy, gx, gy);
                if (isWallTile(gx + 1, gy)) addEdge(gx + 1, gy, gx + 1, gy + 1, gx, gy);
                if (isWallTile(gx, gy + 1)) addEdge(gx + 1, gy + 1, gx, gy + 1, gx, gy);
                if (isWallTile(gx - 1, gy)) addEdge(gx, gy + 1, gx, gy, gx, gy);
            }
        }

        const wallLoops = [];
        for (let i = 0; i < rawEdges.length; i++) {
            if (rawEdges[i].used) continue;
            const loop = [];
            let currIdx = i, guard = 0;
            while (currIdx !== -1 && !rawEdges[currIdx].used && guard++ < 8000) {
                const e = rawEdges[currIdx];
                e.used = true;
                loop.push(e);
                const cands = startMap.get(e.vx1 * 1024 + e.vy1);
                if (!cands) break;
                let chosen = -1;
                // Nei vertici di contatto diagonale, gira verso lo spazio aperto (-dy, dx) così i loop non si incrociano mai
                const prefDx = -e.dy, prefDy = e.dx;
                for (let c = 0; c < cands.length; c++) {
                    const cIdx = cands[c];
                    if (!rawEdges[cIdx].used) {
                        if (rawEdges[cIdx].dx === prefDx && rawEdges[cIdx].dy === prefDy) { chosen = cIdx; break; }
                        if (chosen === -1) chosen = cIdx;
                    }
                }
                currIdx = chosen;
            }
            if (loop.length >= 4) {
                let area2 = 0;
                for (let k = 0; k < loop.length; k++) {
                    area2 += loop[k].vx0 * loop[k].vy1 - loop[k].vx1 * loop[k].vy0;
                }
                wallLoops.push({ edges: loop, isOuter: area2 > 0 });
            }
        }
        if (wallLoops.length === 0) return outerWallFlags;

        // Pesi terreno per fondere la base della parete (skirt) con dirt/grass/rock del pavimento adiacente
        const sampleFloorWeights = (tx, ty) => {
            if (tx < 0 || tx >= W || ty < 0 || ty >= H) return [1, 0, 0];
            if (this.grid[tx][ty] !== 2 && this.grid[tx][ty] !== 3) return [1, 0, 0];
            const nRaw = (Math.sin(tx * 0.3) + Math.cos(ty * 0.3)) * 0.5;
            let prng = Math.abs(Math.sin(tx * 12.9898 + ty * 78.233)) * 43758.5453;
            prng -= Math.floor(prng);
            const val = prng * 0.4 + (nRaw * 0.6 + 0.5);
            if (val <= 0.35) return [1, 0, 0];
            if (val < 0.70) return [0, 1, 0];
            return [0, 0, 1];
        };

        const mapSeed = ((Game.floor || 1) * 2.137 + W * 0.41) % 97.0;
        const SUB = isTouchDevice ? 3 : 4;

        // 3. Suddivisione, curvatura organica non ripetitiva e smussatura Laplaciana (come le fosse)
        const smoothedLoops = [];
        const segBuckets = new Array(W * H);
        const addSegToBucket = (tx, tz, seg) => {
            if (tx < 0 || tx >= W || tz < 0 || tz >= H) return;
            const bIdx = tx * H + tz;
            let arr = segBuckets[bIdx];
            if (!arr) { arr = []; segBuckets[bIdx] = arr; }
            arr.push(seg);
        };

        for (let L = 0; L < wallLoops.length; L++) {
            const loopObj = wallLoops[L];
            const edges = loopObj.edges;
            const M = edges.length;
            const isOuter = loopObj.isOuter;
            const isTinyPillar = (!isOuter && M <= 6);
            const pts = [];

            for (let i = 0; i < M; i++) {
                const prev = edges[(i - 1 + M) % M];
                const curr = edges[i];
                const tileW = sampleFloorWeights(curr.adjX, curr.adjY);
                const prevW = sampleFloorWeights(prev.adjX, prev.adjY);

                for (let s = 0; s < SUB; s++) {
                    const t = s / SUB;
                    const bx = (curr.vx0 + curr.dx * t) * TILE_SIZE;
                    const bz = (curr.vy0 + curr.dy * t) * TILE_SIZE;

                    let mx0 = curr.inX, mz0 = curr.inY;
                    let wd = tileW[0], wg = tileW[1], wr = tileW[2];
                    if (s === 0) {
                        const turn = prev.dx * curr.dy - prev.dy * curr.dx;
                        if (turn !== 0) {
                            mx0 = (prev.inX + curr.inX) * 0.5;
                            mz0 = (prev.inY + curr.inY) * 0.5;
                        }
                        wd = (tileW[0] + prevW[0]) * 0.5;
                        wg = (tileW[1] + prevW[1]) * 0.5;
                        wr = (tileW[2] + prevW[2]) * 0.5;
                    }

                    // Ondulazione organica uniforme in world-space: nessun gradino periodico ai vertici griglia
                    const w1 = Math.sin(bx * 0.021 + bz * 0.027 + mapSeed) * 4.8;
                    const w2 = Math.cos(bx * 0.052 - bz * 0.046 + mapSeed * 1.7 + L * 1.3) * 2.2;
                    const w3 = Math.sin(bx * 0.098 + bz * 0.086 - mapSeed * 0.6) * 0.8;
                    const basePush = isTinyPillar ? -2.2 : 1.6;
                    const push = basePush + w1 + w2 + w3;

                    pts.push({
                        px: bx + mx0 * push,
                        pz: bz + mz0 * push,
                        wd, wg, wr
                    });
                }
            }

            const N = pts.length;
            const smoothPasses = isTinyPillar ? 3 : 4;
            const tmpX = new Float32Array(N), tmpZ = new Float32Array(N);
            const tmpD = new Float32Array(N), tmpG = new Float32Array(N), tmpR = new Float32Array(N);
            for (let pass = 0; pass < smoothPasses; pass++) {
                for (let k = 0; k < N; k++) {
                    const p0 = pts[(k - 1 + N) % N], p1 = pts[k], p2 = pts[(k + 1) % N];
                    tmpX[k] = p0.px * 0.25 + p1.px * 0.5 + p2.px * 0.25;
                    tmpZ[k] = p0.pz * 0.25 + p1.pz * 0.5 + p2.pz * 0.25;
                    tmpD[k] = p0.wd * 0.25 + p1.wd * 0.5 + p2.wd * 0.25;
                    tmpG[k] = p0.wg * 0.25 + p1.wg * 0.5 + p2.wg * 0.25;
                    tmpR[k] = p0.wr * 0.25 + p1.wr * 0.5 + p2.wr * 0.25;
                }
                for (let k = 0; k < N; k++) {
                    pts[k].px = tmpX[k]; pts[k].pz = tmpZ[k];
                    pts[k].wd = tmpD[k]; pts[k].wg = tmpG[k]; pts[k].wr = tmpR[k];
                }
            }

            let totalLen = 0;
            let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
            const polyCoords = new Float32Array(N * 2);
            for (let k = 0; k < N; k++) {
                const prevP = pts[(k - 1 + N) % N];
                const currP = pts[k];
                const nextP = pts[(k + 1) % N];
                currP.arc = totalLen;

                const dxA = currP.px - prevP.px, dzA = currP.pz - prevP.pz;
                const dxB = nextP.px - currP.px, dzB = nextP.pz - currP.pz;
                const lA = Math.hypot(dxA, dzA) || 1;
                const lB = Math.hypot(dxB, dzB) || 1;
                totalLen += lB;

                // Normale unitaria verso l'INTERNO della roccia: (dz, -dx)
                const nAx = dzA / lA, nAz = -dxA / lA;
                const nBx = dzB / lB, nBz = -dxB / lB;
                let nx = nAx + nBx, nz = nAz + nBz;
                const nl = Math.hypot(nx, nz) || 1;
                nx /= nl; nz /= nl;

                const dot = Math.max(0.76, nx * nBx + nz * nBz);
                const mScale = Math.min(1.12, 1.0 / dot);
                currP.nx = nx; currP.nz = nz;
                currP.mx = nx * mScale; currP.mz = nz * mScale;
                currP.maxReach = 38.0;

                polyCoords[k * 2] = currP.px;
                polyCoords[k * 2 + 1] = currP.pz;
                if (currP.px < minX) minX = currP.px;
                if (currP.px > maxX) maxX = currP.px;
                if (currP.pz < minZ) minZ = currP.pz;
                if (currP.pz > maxZ) maxZ = currP.pz;

                const seg = { x0: currP.px, z0: currP.pz, x1: nextP.px, z1: nextP.pz };
                const tx0 = Math.max(0, Math.min(W - 1, Math.floor(Math.min(seg.x0, seg.x1) / TILE_SIZE)));
                const tx1 = Math.max(0, Math.min(W - 1, Math.floor(Math.max(seg.x0, seg.x1) / TILE_SIZE)));
                const tz0 = Math.max(0, Math.min(H - 1, Math.floor(Math.min(seg.z0, seg.z1) / TILE_SIZE)));
                const tz1 = Math.max(0, Math.min(H - 1, Math.floor(Math.max(seg.z0, seg.z1) / TILE_SIZE)));
                for (let tx = tx0; tx <= tx1; tx++) {
                    for (let tz = tz0; tz <= tz1; tz++) addSegToBucket(tx, tz, seg);
                }
            }

            smoothedLoops.push({
                pts, N, isOuter, totalLen,
                minX, maxX, minZ, maxZ,
                coords: polyCoords
            });
        }

        // 4. Query esatte di inclusione poligonale e distanza con segno dal contorno curvo delle pareti
        const pointInLoop = (wx, wz, lp) => {
            if (wx < lp.minX || wx > lp.maxX || wz < lp.minZ || wz > lp.maxZ) return false;
            const c = lp.coords;
            const n = lp.N;
            let inside = false;
            for (let i = 0, j = n - 1; i < n; j = i++) {
                const xi = c[i * 2], zi = c[i * 2 + 1];
                const xj = c[j * 2], zj = c[j * 2 + 1];
                if (((zi > wz) !== (zj > wz)) && (wx < (xj - xi) * (wz - zi) / (zj - zi + 1e-9) + xi)) {
                    inside = !inside;
                }
            }
            return inside;
        };

        const classifyRock = (wx, wz) => {
            let inOuter = false;
            let inInner = false;
            for (let i = 0; i < smoothedLoops.length; i++) {
                const lp = smoothedLoops[i];
                if (lp.isOuter) {
                    if (!inOuter && pointInLoop(wx, wz, lp)) inOuter = true;
                } else {
                    if (!inInner && pointInLoop(wx, wz, lp)) inInner = true;
                }
            }
            // Spazio giocabile = dentro un loop esterno e fuori da tutte le isole interne
            return { isRock: (!inOuter || inInner), isInnerIsland: inInner };
        };

        const distToContour = (wx, wz) => {
            const cx = Math.floor(wx / TILE_SIZE);
            const cz = Math.floor(wz / TILE_SIZE);
            let minSq = 9999999;
            for (let dx = -3; dx <= 3; dx++) {
                const tx = cx + dx;
                if (tx < 0 || tx >= W) continue;
                for (let dz = -3; dz <= 3; dz++) {
                    const tz = cz + dz;
                    if (tz < 0 || tz >= H) continue;
                    const arr = segBuckets[tx * H + tz];
                    if (!arr) continue;
                    for (let i = 0, len = arr.length; i < len; i++) {
                        const s = arr[i];
                        const vx = s.x1 - s.x0, vz = s.z1 - s.z0;
                        const px = wx - s.x0, pz = wz - s.z0;
                        const l2 = vx * vx + vz * vz || 1;
                        let t = (px * vx + pz * vz) / l2;
                        if (t < 0) t = 0; else if (t > 1) t = 1;
                        const rx = px - vx * t, rz = pz - vz * t;
                        const dSq = rx * rx + rz * rz;
                        if (dSq < minSq) minSq = dSq;
                    }
                }
            }
            return minSq >= 9999999 ? 192.0 : Math.sqrt(minSq);
        };

        // Calcola la profondità interna sicura del solo nastro interno (max ~24px < raggio di curvatura: zero schiacciamenti "a salsicciotto"!)
        for (let L = 0; L < smoothedLoops.length; L++) {
            const lp = smoothedLoops[L];
            const pts = lp.pts, N = lp.N;
            const maxTarget = 38.0;
            const curvCap = new Float32Array(N);
            const innerCap = new Float32Array(N);
            for (let k = 0; k < N; k++) {
                const prevP = pts[(k - 1 + N) % N];
                const currP = pts[k];
                const nextP = pts[(k + 1) % N];
                const dxA = currP.px - prevP.px, dzA = currP.pz - prevP.pz;
                const dxB = nextP.px - currP.px, dzB = nextP.pz - currP.pz;
                const lA = Math.hypot(dxA, dzA) || 1;
                const lB = Math.hypot(dxB, dzB) || 1;
                const avgL = 0.5 * (lA + lB);
                const cross = (dxA * dzB - dzA * dxB) / (lA * lB);
                // cross < 0: le normali verso la roccia convergono (spigolo verso l'esterno) -> limita il solo nastro interno al raggio di curvatura
                curvCap[k] = (cross < -0.02)
                    ? Math.max(14.0, Math.min(maxTarget, (avgL / (-cross)) * 0.78))
                    : maxTarget;
                // cross > 0: le normali verso la stanza convergono (angolo interno della stanza)
                innerCap[k] = (cross > 0.02)
                    ? Math.max(0.42, Math.min(1.0, ((avgL / cross) * 0.65) / 18.0))
                    : 1.0;
            }
            const tmpC = new Float32Array(N);
            const tmpI = new Float32Array(N);
            for (let pass = 0; pass < 4; pass++) {
                for (let k = 0; k < N; k++) {
                    const k0 = (k - 1 + N) % N, k2 = (k + 1) % N;
                    tmpC[k] = Math.min(curvCap[k], curvCap[k0] * 0.25 + curvCap[k] * 0.5 + curvCap[k2] * 0.25);
                    tmpI[k] = innerCap[k0] * 0.25 + innerCap[k] * 0.5 + innerCap[k2] * 0.25;
                }
                for (let k = 0; k < N; k++) { curvCap[k] = tmpC[k]; innerCap[k] = tmpI[k]; }
            }
            for (let k = 0; k < N; k++) {
                const p = pts[k];
                let thickD = maxTarget;
                for (let d = 10; d <= maxTarget; d += 6) {
                    const tx = p.px + p.mx * d;
                    const tz = p.pz + p.mz * d;
                    const cl = classifyRock(tx, tz);
                    if (!cl.isRock) { thickD = Math.max(12.0, d - 5.0); break; }
                    const sd = distToContour(tx, tz);
                    if (sd < d * 0.52) { thickD = Math.max(14.0, Math.min(thickD, sd * 1.05)); break; }
                }
                p.maxReach = Math.min(thickD, curvCap[k]);
                p.innerScale = innerCap[k];
            }
            const tmpR = new Float32Array(N);
            for (let pass = 0; pass < 3; pass++) {
                for (let k = 0; k < N; k++) {
                    const k0 = (k - 1 + N) % N, k2 = (k + 1) % N;
                    tmpR[k] = pts[k0].maxReach * 0.25 + pts[k].maxReach * 0.5 + pts[k2].maxReach * 0.25;
                }
                for (let k = 0; k < N; k++) pts[k].maxReach = tmpR[k];
            }
        }

        // Funzioni continue world-space per l'altezza della cresta rocciosa (identiche tra nastro interno e altopiano 2D SDF)
        const sampleCrestH = (wx, wz) => {
            const hMacro = Math.sin(wx * 0.0080 + wz * 0.0069 + mapSeed) * 8.5
                         + Math.cos(wx * 0.0114 - wz * 0.0096 + mapSeed * 1.4) * 6.2;
            const hMid   = Math.sin(wx * 0.027 - wz * 0.023 + mapSeed * 0.8) * 4.4
                         + Math.cos(wx * 0.036 + wz * 0.030 + mapSeed * 2.1) * 3.1;
            const hCrag  = Math.sin(wx * 0.078 + wz * 0.064) * 1.8
                         + Math.cos(wx * 0.095 - wz * 0.082) * 1.4;
            return 54.0 + hMacro + hMid + hCrag;
        };
        const samplePlateauH = (wx, wz) => {
            const stepMod = Math.tanh(Math.sin(wx * 0.022 - wz * 0.026 + mapSeed) * 2.1) * 4.2;
            return sampleCrestH(wx, wz) + stepMod;
        };

        // 5. Costruzione geometria continua delle pareti rocciose:
        //    - Nastro 1D SOLO per la parete interna (7 fasce fino al ciglio d<=24px: mai auto-intersezioni o pieghe a salsicciotto sugli spigoli!)
        //    - Altopiano roccioso superiore, strapiombo esterno nel vuoto viola e velo di nebbia generati dalla griglia 2D SDF smussata (sezione 6)
        const wallPos = [], wallUVs = [], wallCols = [], wallIdx = [];
        const skirtPos = [], skirtUVs = [], skirtThemeCols = [[], [], []], skirtIdx = [];
        const voidMistPos = [], voidMistUV = [], voidMistIdx = [];
        const seamPairs = [];
        const talusSpawns = [];

        const wallPalettes = [0, 1, 2].map((t) => {
            const th = MAP_THEMES[t];
            return {
                dirt: new THREE.Color(th.dirt),
                grass: new THREE.Color(th.grass),
                rock: new THREE.Color(th.rock),
                wall: new THREE.Color(th.wall)
            };
        });

        const ROWS = 8;
        const S_ROWS = 3;
        let vOffWall = 0, vOffSkirt = 0, vOffMist = 0;

        const relaxClosedRow = (arrX, arrZ, count, passes, weight = 0.25) => {
            if (passes <= 0 || count < 4) return;
            const cW = 1.0 - 2.0 * weight;
            const tx = new Float32Array(count), tz = new Float32Array(count);
            for (let p = 0; p < passes; p++) {
                for (let k = 0; k < count; k++) {
                    const k0 = (k - 1 + count) % count;
                    const k2 = (k + 1) % count;
                    tx[k] = arrX[k0] * weight + arrX[k] * cW + arrX[k2] * weight;
                    tz[k] = arrZ[k0] * weight + arrZ[k] * cW + arrZ[k2] * weight;
                }
                for (let k = 0; k < count; k++) { arrX[k] = tx[k]; arrZ[k] = tz[k]; }
            }
        };

        for (let L = 0; L < smoothedLoops.length; L++) {
            const lp = smoothedLoops[L];
            const pts = lp.pts, N = lp.N;
            const repeatCycles = Math.max(2, Math.round(lp.totalLen / (TILE_SIZE * 1.55)));
            const loopWallStart = vOffWall;

            const rowX = Array.from({ length: ROWS }, () => new Float32Array(N));
            const rowZ = Array.from({ length: ROWS }, () => new Float32Array(N));
            const rowYBuf = Array.from({ length: ROWS }, () => new Float32Array(N));
            const rowCR = Array.from({ length: ROWS }, () => new Float32Array(N));
            const rowCG = Array.from({ length: ROWS }, () => new Float32Array(N));
            const rowCB = Array.from({ length: ROWS }, () => new Float32Array(N));
            const skX = Array.from({ length: S_ROWS }, () => new Float32Array(N));
            const skZ = Array.from({ length: S_ROWS }, () => new Float32Array(N));
            const skY = [0.36, 0.42, 0.48];

            for (let k = 0; k < N; k++) {
                const p = pts[k];
                const sIn = Math.min(1.0, Math.max(0.50, p.maxReach / 24.0));
                const iSc = p.innerScale || 1.0;
                const tx = -p.nz, tz = p.nx;

                // Scultura geologica naturale della parete interna
                const ridgeA    = 1.0 - Math.abs(Math.sin(p.px * 0.034 + p.pz * 0.040 + mapSeed * 1.3));
                const ridgeB    = 1.0 - Math.abs(Math.cos(p.px * 0.068 - p.pz * 0.056 + mapSeed * 0.9));
                const buttress  = (ridgeA * ridgeA * 1.45 - 0.55) + (ridgeB - 0.5) * 0.55;
                const strata1   = Math.sin(p.px * 0.052 - p.pz * 0.046 + 1.1) * 0.65
                                + Math.cos(p.px * 0.104 + p.pz * 0.082) * 0.35;
                const strata2   = Math.cos(p.px * 0.046 + p.pz * 0.058 + 2.4) * 0.65
                                + Math.sin(p.px * 0.092 - p.pz * 0.078) * 0.35;
                const crag      = (ridgeB * 2.0 - 1.0) * 0.55
                                + Math.cos(p.px * 0.118 - p.pz * 0.096) * 0.35;

                // 8 fasce: r=0..4 parete interna, r=5 spalla sommitale, r=6 transizione tangente sotto l'altopiano 2D, r=7 labbro rientrato
                const rowD = [
                    (-6.5 + buttress * 1.8) * iSc,
                    (-2.2 + buttress * 2.8) * iSc,
                    (2.2 + strata1 * 2.4) * sIn,
                    (8.4 + strata2 * 2.4 + buttress * 1.4) * sIn,
                    (13.4 + strata1 * 1.6) * sIn,
                    (19.2 + buttress * 0.8) * sIn,
                    (24.5 + buttress * 0.4) * sIn,
                    (28.5) * sIn
                ];
                const x5 = p.px + p.mx * rowD[5], z5 = p.pz + p.mz * rowD[5];
                const x6 = p.px + p.mx * rowD[6], z6 = p.pz + p.mz * rowD[6];
                const x7 = p.px + p.mx * rowD[7], z7 = p.pz + p.mz * rowD[7];
                const crestH = sampleCrestH(x5, z5);
                const h5 = samplePlateauH(x5, z5);
                const h6 = samplePlateauH(x6, z6);
                const h7 = samplePlateauH(x7, z7);

                const sunDot = (-p.nx * 0.60 - p.nz * 0.80);
                const dirShade = 0.83 + sunDot * 0.17;
                const mineral = 0.88 + 0.18 * (0.5 + 0.5 * Math.sin(p.px * 0.015 - p.pz * 0.021 + mapSeed));
                const warmShift = Math.sin(p.px * 0.011 + p.pz * 0.013 + mapSeed * 0.5) * 0.045;

                const rowY = [
                    -2.5,
                    10.5 + crag * 2.0,
                    crestH * 0.44 + crag * 2.0,
                    crestH * 0.58 + crag * 1.8,
                    crestH * 0.89 + crag * 1.2,
                    h5 + 0.35,
                    h6 - 0.80,
                    h7 - 6.0
                ];
                // Bordo interno sensibilmente più scuro (r=0,1,2) per sfumare con profondità nelle texture del terreno
                const rowAO = [0.32, 0.48, 0.68, 0.88, 0.98, 1.04, 1.03, 0.95];

                for (let r = 0; r < ROWS; r++) {
                    rowX[r][k] = p.px + p.mx * rowD[r];
                    rowZ[r][k] = p.pz + p.mz * rowD[r];
                    rowYBuf[r][k] = rowY[r];
                    const shade = Math.min(1.15, rowAO[r] * dirShade * mineral);
                    const iceCool = (themeIdx === 2) ? 0.08 : 0.0;
                    const ws = (themeIdx === 2) ? (warmShift * 0.30 - iceCool) : warmShift;
                    rowCR[r][k] = Math.max(0.14, shade * (1.0 + ws));
                    rowCG[r][k] = Math.max(0.12, shade * (1.0 - iceCool * 0.35));
                    rowCB[r][k] = Math.max(0.14, shade * (1.0 - ws));
                }

                // Fascia di raccordo scura/morbida al terreno (adattata agli angoli interni con iSc)
                const sDists = [-17.5 * iSc, -7.2 * iSc, 2.4];
                for (let sr = 0; sr < S_ROWS; sr++) {
                    skX[sr][k] = p.px + p.mx * sDists[sr];
                    skZ[sr][k] = p.pz + p.mz * sDists[sr];
                }

                // Piccole pietre di detrito sparse alla base per integrare la roccia nel terreno
                const h1 = Math.abs(Math.sin((k * 12.9898 + L * 7.13 + mapSeed) * 43758.5453)) % 1;
                const h2 = Math.abs(Math.cos((k * 78.233 + L * 3.91 + mapSeed) * 29431.1234)) % 1;
                if (k % 8 === 0 && h1 < 0.38) {
                    const cluster = h1 < 0.14 ? 2 : 1;
                    for (let c = 0; c < cluster; c++) {
                        const hc = (h2 + c * 0.41) % 1;
                        const isMain = (c === 0);
                        const dSt = isMain ? (-5.0 - hc * 3.0) : (-8.0 - hc * 5.0);
                        const tJit = (c - 0.5) * 6.0;
                        const sx = isMain ? (4.2 + h1 * 3.0) : (2.0 + hc * 1.8);
                        const sy = isMain ? (2.0 + hc * 1.6) : (1.0 + h1 * 0.9);
                        const sz = isMain ? (3.5 + hc * 2.5) : (1.7 + h1 * 1.5);
                        talusSpawns.push({
                            x: p.px + p.mx * dSt + tx * tJit,
                            y: sy * 0.28,
                            z: p.pz + p.mz * dSt + tz * tJit,
                            rx: (hc - 0.5) * 0.32,
                            ry: Math.atan2(p.nx, p.nz) + hc * Math.PI,
                            rz: (h1 - 0.5) * 0.32,
                            sx, sy, sz,
                            shade: 0.54 + hc * 0.24
                        });
                    }
                }
            }

            // Rilassamento uniforme lungo tutte le fasce + guardia radiale monotonica (impedisce incroci e triangoli invertiti sugli spigoli)
            const relaxClosed1D = (arr, count, passes, weight = 0.25) => {
                const cW = 1.0 - 2.0 * weight;
                const tmp = new Float32Array(count);
                for (let p = 0; p < passes; p++) {
                    for (let k = 0; k < count; k++) {
                        tmp[k] = arr[(k - 1 + count) % count] * weight + arr[k] * cW + arr[(k + 1) % count] * weight;
                    }
                    for (let k = 0; k < count; k++) arr[k] = tmp[k];
                }
            };
            const rowPasses = [1, 1, 1, 1, 2, 2, 2, 2];
            for (let r = 0; r < ROWS; r++) {
                relaxClosedRow(rowX[r], rowZ[r], N, rowPasses[r], 0.20);
            }
            relaxClosed1D(rowYBuf[4], N, 1, 0.20);
            relaxClosed1D(rowYBuf[5], N, 2, 0.22);
            relaxClosed1D(rowYBuf[6], N, 2, 0.22);
            relaxClosed1D(rowYBuf[7], N, 2, 0.22);
            for (let k = 0; k < N; k++) {
                const p = pts[k];
                let prevProj = (rowX[0][k] - p.px) * p.nx + (rowZ[0][k] - p.pz) * p.nz;
                for (let r = 1; r < ROWS; r++) {
                    const dx = rowX[r][k] - p.px;
                    const dz = rowZ[r][k] - p.pz;
                    const proj = dx * p.nx + dz * p.nz;
                    const minProj = prevProj + 1.25;
                    if (proj < minProj) {
                        const push = minProj - proj;
                        rowX[r][k] += p.nx * push;
                        rowZ[r][k] += p.nz * push;
                        prevProj = minProj;
                    } else {
                        prevProj = proj;
                    }
                }
            }
            relaxClosedRow(skX[0], skZ[0], N, 2, 0.24);
            relaxClosedRow(skX[1], skZ[1], N, 1, 0.22);

            const rowV = [0.0, 0.22, 0.48, 0.66, 0.96, 1.18, 1.38, 1.54];
            const sVs = [0.0, 0.52, 1.0];

            for (let k = 0; k <= N; k++) {
                const ki = k % N;
                const p = pts[ki];
                const uArc = (k === N) ? repeatCycles : ((p.arc / (lp.totalLen || 1)) * repeatCycles);

                for (let r = 0; r < ROWS; r++) {
                    wallPos.push(rowX[r][ki], rowYBuf[r][ki], rowZ[r][ki]);
                    wallUVs.push(uArc, rowV[r]);
                    wallCols.push(rowCR[r][ki], rowCG[r][ki], rowCB[r][ki]);
                }

                for (let sr = 0; sr < S_ROWS; sr++) {
                    skirtPos.push(skX[sr][ki], skY[sr], skZ[sr][ki]);
                    skirtUVs.push(uArc, sVs[sr]);
                    const blend = sr / (S_ROWS - 1);
                    // Sfumatura morbida più scura lungo il bordo interno della roccia per fondersi con il terreno
                    const aoBase = 1.0 - blend * 0.56;
                    for (let t = 0; t < 3; t++) {
                        const pal = wallPalettes[t];
                        const pr = p.wd * pal.dirt.r + p.wg * pal.grass.r + p.wr * pal.rock.r;
                        const pg = p.wd * pal.dirt.g + p.wg * pal.grass.g + p.wr * pal.rock.g;
                        const pb = p.wd * pal.dirt.b + p.wg * pal.grass.b + p.wr * pal.rock.b;
                        const wBase = pal.wall;
                        skirtThemeCols[t].push(
                            (pr * (1.0 - blend) + wBase.r * blend) * aoBase,
                            (pg * (1.0 - blend) + wBase.g * blend) * aoBase,
                            (pb * (1.0 - blend) + wBase.b * blend) * aoBase
                        );
                    }
                }
            }

            seamPairs.push([loopWallStart, vOffWall + N * ROWS]);

            for (let k = 0; k < N; k++) {
                for (let r = 0; r < ROWS - 1; r++) {
                    const a = vOffWall + k * ROWS + r;
                    const b = a + 1;
                    const c = vOffWall + (k + 1) * ROWS + r;
                    const d = c + 1;
                    if (((k + r) & 1) === 0) wallIdx.push(a, c, b, c, d, b);
                    else wallIdx.push(a, c, d, a, d, b);
                }
                for (let sr = 0; sr < S_ROWS - 1; sr++) {
                    const sA = vOffSkirt + k * S_ROWS + sr;
                    const sB = sA + 1;
                    const sC = vOffSkirt + (k + 1) * S_ROWS + sr;
                    const sD = sC + 1;
                    skirtIdx.push(sA, sC, sB, sC, sD, sB);
                }
            }

            vOffWall += (N + 1) * ROWS;
            vOffSkirt += (N + 1) * S_ROWS;
        }

        // 6. Griglia 2D SDF smussata (CAP_STEP=12): genera altopiano roccioso spesso, strapiombo esterno nel vuoto viola,
        //    calotta delle isole interne, sigillo Energia Oscura e velo animato di nebbia viola.
        //    Essendo un heightfield 2D puro con SDF smussato in 2D, elimina matematicamente ogni piega o "salsicciotto" sugli spigoli!
        const CAP_STEP = 12;
        const PAD_CELLS = 14; // ~168px oltre i bordi della mappa per strapiombo + nebbia viola
        const gMinX = -PAD_CELLS, gMaxX = Math.ceil((W * TILE_SIZE) / CAP_STEP) + PAD_CELLS;
        const gMinZ = -PAD_CELLS, gMaxZ = Math.ceil((H * TILE_SIZE) / CAP_STEP) + PAD_CELLS;
        const gW = gMaxX - gMinX + 1;
        const gH = gMaxZ - gMinZ + 1;

        // Maschera tile rilevanti (isole interne + fascia perimetrale fino a 3 tile dall'area giocabile)
        const CAP_MARGIN = 3;
        const needW = W + CAP_MARGIN * 2;
        const needH = H + CAP_MARGIN * 2;
        const needCapTile = new Uint8Array(needW * needH);
        for (let tx = -CAP_MARGIN; tx < W + CAP_MARGIN; tx++) {
            for (let ty = -CAP_MARGIN; ty < H + CAP_MARGIN; ty++) {
                if (!isWallTile(tx, ty)) continue;
                let nearOpen = false;
                for (let dx = -CAP_MARGIN; dx <= CAP_MARGIN && !nearOpen; dx++) {
                    for (let dy = -CAP_MARGIN; dy <= CAP_MARGIN; dy++) {
                        if (isOpenTile(tx + dx, ty + dy)) { nearOpen = true; break; }
                    }
                }
                const isInnerTile = (tx >= 0 && tx < W && ty >= 0 && ty < H && !outerWallFlags[tx * H + ty]);
                if (nearOpen || isInnerTile) {
                    needCapTile[(tx + CAP_MARGIN) * needH + (ty + CAP_MARGIN)] = 1;
                }
            }
        }

        const capVMap = new Int32Array(gW * gH).fill(-1);
        const capSD = new Float32Array(gW * gH);
        const capInner = new Uint8Array(gW * gH);
        const capValid = new Uint8Array(gW * gH);

        const voidVMap = new Int32Array(gW * gH).fill(-1);
        const voidMistVMap = new Int32Array(gW * gH).fill(-1);
        const voidPos = [], voidIdx = [];
        let vOffVoid = 0;

        for (let ix = gMinX; ix <= gMaxX; ix++) {
            const gx = Math.floor((ix * CAP_STEP) / TILE_SIZE);
            for (let iz = gMinZ; iz <= gMaxZ; iz++) {
                const gz = Math.floor((iz * CAP_STEP) / TILE_SIZE);
                let relevant = false;
                for (let ox = -1; ox <= 0 && !relevant; ox++) {
                    const tx = gx + ox;
                    if (tx < -CAP_MARGIN || tx >= W + CAP_MARGIN) continue;
                    for (let oz = -1; oz <= 0; oz++) {
                        const tz = gz + oz;
                        if (tz < -CAP_MARGIN || tz >= H + CAP_MARGIN) continue;
                        if (needCapTile[(tx + CAP_MARGIN) * needH + (tz + CAP_MARGIN)]) { relevant = true; break; }
                    }
                }
                if (!relevant) continue;

                const vx = ix * CAP_STEP;
                const vz = iz * CAP_STEP;
                const cl = classifyRock(vx, vz);
                if (!cl.isRock) continue;

                const sd = distToContour(vx, vz);
                const cellIdx = (ix - gMinX) * gH + (iz - gMinZ);
                capValid[cellIdx] = 1;
                capSD[cellIdx] = sd;
                capInner[cellIdx] = cl.isInnerIsland ? 1 : 0;
            }
        }

        // Smussamento gaussiano 2D del campo distanza esterno (capSD >= 18px) per arrotondare naturalmente tutti gli spigoli e gli assi mediani
        const sdSmooth = new Float32Array(capSD);
        const sdTmp = new Float32Array(gW * gH);
        for (let pass = 0; pass < 5; pass++) {
            sdTmp.set(sdSmooth);
            for (let ix = 1; ix < gW - 1; ix++) {
                const rowOff = ix * gH;
                for (let iz = 1; iz < gH - 1; iz++) {
                    const idx = rowOff + iz;
                    if (!capValid[idx] || capInner[idx] || capSD[idx] < 18.0) continue;
                    const c = sdSmooth[idx];
                    const nL = capValid[idx - gH] ? sdSmooth[idx - gH] : c;
                    const nR = capValid[idx + gH] ? sdSmooth[idx + gH] : c;
                    const nD = capValid[idx - 1]  ? sdSmooth[idx - 1]  : c;
                    const nU = capValid[idx + 1]  ? sdSmooth[idx + 1]  : c;
                    sdTmp[idx] = c * 0.44 + (nL + nR + nD + nU) * 0.14;
                }
            }
            sdSmooth.set(sdTmp);
        }

        // Precalcola effSD (SDF smussato + ondulazione organica della linea di costa esterna sul vuoto)
        const capEffSD = new Float32Array(gW * gH);
        for (let ix = gMinX; ix <= gMaxX; ix++) {
            const vx = ix * CAP_STEP;
            const rowOff = (ix - gMinX) * gH;
            for (let iz = gMinZ; iz <= gMaxZ; iz++) {
                const idx = rowOff + (iz - gMinZ);
                if (!capValid[idx]) continue;
                const sm = sdSmooth[idx];
                if (capInner[idx]) {
                    capEffSD[idx] = sm;
                } else {
                    const vz = iz * CAP_STEP;
                    const tW = Math.max(0.0, Math.min(1.0, (sm - 24.0) / 30.0));
                    const wBlend = tW * tW * (3.0 - 2.0 * tW);
                    const edgeWobble = (Math.sin(vx * 0.017 - vz * 0.021 + mapSeed * 1.9) * 9.0
                                      + Math.cos(vx * 0.041 + vz * 0.035 + mapSeed * 0.7) * 4.2) * wBlend;
                    capEffSD[idx] = sm + edgeWobble;
                }
            }
        }

        const getOrAddCapVert = (ix, iz) => {
            const cellIdx = (ix - gMinX) * gH + (iz - gMinZ);
            let vi = capVMap[cellIdx];
            if (vi !== -1) return vi;
            const vx = ix * CAP_STEP;
            const vz = iz * CAP_STEP;
            const sd = capSD[cellIdx];
            const effSD = capEffSD[cellIdx];
            const isInner = capInner[cellIdx] === 1;
            const plateauH = samplePlateauH(vx, vz);
            const topCrag = Math.sin(vx * 0.052 + vz * 0.044 + mapSeed) * 3.6
                          + Math.cos(vx * 0.095 - vz * 0.088) * 2.1;

            let vy, shade;
            let voidTint = 0.0;
            if (isInner) {
                if (sd < 19.0) {
                    const tIn = Math.max(0.0, Math.min(1.0, (sd - 5.0) / 14.0));
                    const sInSk = tIn * tIn * (3.0 - 2.0 * tIn);
                    vy = 2.0 + (plateauH - 2.0) * sInSk;
                    shade = 0.90 + 0.08 * sInSk;
                } else {
                    const tCrag = Math.max(0.0, Math.min(1.0, (sd - 19.0) / 12.0));
                    const cragRamp = tCrag * tCrag * (3.0 - 2.0 * tCrag);
                    const dome = Math.min(13.0, (sd - 19.0) * 0.26);
                    vy = plateauH + dome + topCrag * cragRamp;
                    shade = Math.min(1.14, 0.98 + dome * 0.011 + topCrag * cragRamp * 0.015);
                }
            } else {
                if (sd < 20.0) {
                    // Curva C1 continua strettamente sotto la parete interna (r=0..5): impossibile bucare la roccia con triangoli sporgenti!
                    const tIn = Math.max(0.0, Math.min(1.0, (sd - 5.0) / 15.0));
                    const sInSk = tIn * tIn * (3.0 - 2.0 * tIn);
                    vy = 2.0 + (plateauH - 2.0) * sInSk;
                    shade = 0.94 + 0.09 * sInSk;
                } else if (effSD <= 56.0) {
                    // Ampio altopiano roccioso C1 continuo (topCrag sfuma da 0 sul ciglio: zero gradini o z-fighting col nastro!)
                    const tTop = Math.max(0.0, Math.min(1.0, (effSD - 20.0) / 36.0));
                    const tCrag = Math.max(0.0, Math.min(1.0, (effSD - 20.0) / 14.0));
                    const cragRamp = tCrag * tCrag * (3.0 - 2.0 * tCrag);
                    const crown = Math.sin(tTop * Math.PI) * 5.0;
                    vy = plateauH + crown + topCrag * cragRamp * (0.60 + 0.40 * Math.sin(tTop * Math.PI));
                    shade = 1.03 + crown * 0.012 + topCrag * cragRamp * 0.014;
                } else {
                    // Parete rocciosa esterna ripida che sprofonda nel vuoto arcano viola
                    const u = Math.max(0.0, Math.min(1.0, (effSD - 56.0) / 40.0));
                    const sDrop = u * u * (3.0 - 2.0 * u);
                    const cliffStrata = Math.sin(vx * 0.054 + vz * 0.048 + 1.3) * 2.5 * (1.0 - u);
                    vy = (plateauH + topCrag * 0.60) * (1.0 - sDrop) + 4.0 * sDrop + cliffStrata;
                    shade = 1.01 * (1.0 - 0.74 * sDrop);
                    const vt = Math.max(0.0, Math.min(1.0, (u - 0.12) / 0.88));
                    voidTint = vt * vt * (3.0 - 2.0 * vt);
                }
            }

            const mineral = 0.90 + 0.15 * (0.5 + 0.5 * Math.sin(vx * 0.016 - vz * 0.022 + mapSeed));
            const warmShift = Math.sin(vx * 0.012 + vz * 0.014 + mapSeed * 0.5) * 0.045;
            const fs = Math.max(0.18, Math.min(1.15, shade * mineral));
            let cr = fs * (1.0 + warmShift);
            let cg = fs;
            let cb = fs * (1.0 - warmShift);

            if (voidTint > 0.001) {
                // Dissolvenza cromatica della parete esterna nel vuoto viola arcano
                const abyssR = 0.24 * (1.0 - voidTint) + 0.16 * voidTint;
                const abyssG = 0.09 * (1.0 - voidTint) + 0.045 * voidTint;
                const abyssB = 0.44 * (1.0 - voidTint) + 0.32 * voidTint;
                const mixT = voidTint * 0.88;
                cr = cr * (1.0 - mixT) + abyssR * mixT;
                cg = cg * (1.0 - mixT) + abyssG * mixT;
                cb = cb * (1.0 - mixT) + abyssB * mixT;
            }

            vi = vOffWall++;
            capVMap[cellIdx] = vi;
            wallPos.push(vx, vy, vz);
            wallUVs.push(vx / (TILE_SIZE * 1.55), vz / (TILE_SIZE * 1.55));
            wallCols.push(cr, cg, cb);
            return vi;
        };

        const getOrAddVoidVert = (ix, iz) => {
            const cellIdx = (ix - gMinX) * gH + (iz - gMinZ);
            let vi = voidVMap[cellIdx];
            if (vi !== -1) return vi;
            vi = vOffVoid++;
            voidVMap[cellIdx] = vi;
            voidPos.push(ix * CAP_STEP, 15.5, iz * CAP_STEP);
            return vi;
        };

        const getOrAddVoidMistVert = (ix, iz) => {
            const cellIdx = (ix - gMinX) * gH + (iz - gMinZ);
            let vi = voidMistVMap[cellIdx];
            if (vi !== -1) return vi;
            const vx = ix * CAP_STEP;
            const vz = iz * CAP_STEP;
            const effSD = capEffSD[cellIdx];
            const mV = Math.max(0.0, Math.min(1.0, (effSD - 64.0) / 70.0));
            const mY = (mV <= 0.45)
                ? (34.0 * (1.0 - mV / 0.45) + 16.8 * (mV / 0.45))
                : (16.8 * (1.0 - (mV - 0.45) / 0.55) + 15.8 * ((mV - 0.45) / 0.55));
            vi = vOffMist++;
            voidMistVMap[cellIdx] = vi;
            voidMistPos.push(vx, mY, vz);
            voidMistUV.push((vx + vz) * 0.005, mV);
            return vi;
        };

        for (let ix = gMinX; ix < gMaxX; ix++) {
            for (let iz = gMinZ; iz < gMaxZ; iz++) {
                const c00 = (ix - gMinX) * gH + (iz - gMinZ);
                const c10 = c00 + gH;
                const c01 = c00 + 1;
                const c11 = c10 + 1;
                const v00Ok = capValid[c00], v10Ok = capValid[c10], v01Ok = capValid[c01], v11Ok = capValid[c11];
                const validCount = v00Ok + v10Ok + v01Ok + v11Ok;
                if (validCount < 3) continue;

                if (validCount === 3) {
                    // Triangolazione mezza-cella sui bordi diagonali curvi (sigilla 100% degli spiragli triangolari sugli spigoli a 45°/90°)
                    const maxSD3 = Math.max(v00Ok ? capSD[c00] : 0, v10Ok ? capSD[c10] : 0, v01Ok ? capSD[c01] : 0, v11Ok ? capSD[c11] : 0);
                    const minEff3 = Math.min(v00Ok ? capEffSD[c00] : 999, v10Ok ? capEffSD[c10] : 999, v01Ok ? capEffSD[c01] : 999, v11Ok ? capEffSD[c11] : 999);
                    const anyIn3 = ((v00Ok && capInner[c00]) || (v10Ok && capInner[c10]) || (v01Ok && capInner[c01]) || (v11Ok && capInner[c11]));
                    if (maxSD3 >= 10.0 && (anyIn3 || minEff3 <= 98.0)) {
                        if (!v00Ok) {
                            wallIdx.push(getOrAddCapVert(ix + 1, iz), getOrAddCapVert(ix, iz + 1), getOrAddCapVert(ix + 1, iz + 1));
                        } else if (!v10Ok) {
                            wallIdx.push(getOrAddCapVert(ix, iz), getOrAddCapVert(ix, iz + 1), getOrAddCapVert(ix + 1, iz + 1));
                        } else if (!v01Ok) {
                            wallIdx.push(getOrAddCapVert(ix, iz), getOrAddCapVert(ix + 1, iz + 1), getOrAddCapVert(ix + 1, iz));
                        } else {
                            wallIdx.push(getOrAddCapVert(ix, iz), getOrAddCapVert(ix, iz + 1), getOrAddCapVert(ix + 1, iz));
                        }
                    }
                    continue;
                }

                const sd00 = capSD[c00], sd10 = capSD[c10], sd01 = capSD[c01], sd11 = capSD[c11];
                const minSD = Math.min(sd00, sd10, sd01, sd11);
                const maxSD = Math.max(sd00, sd10, sd01, sd11);
                const e00 = capEffSD[c00], e10 = capEffSD[c10], e01 = capEffSD[c01], e11 = capEffSD[c11];
                const minEff = Math.min(e00, e10, e01, e11);
                const maxEff = Math.max(e00, e10, e01, e11);
                const anyInner = (capInner[c00] | capInner[c10] | capInner[c01] | capInner[c11]) !== 0;

                // Quad dell'altopiano roccioso, strapiombo esterno nel vuoto e calotta delle isole interne (nessuna soglia minSD -> zero buchi sui 45°!)
                if ((anyInner && maxSD >= 11.0) || (!anyInner && maxSD >= 11.0 && minEff <= 98.0)) {
                    const q00 = getOrAddCapVert(ix, iz);
                    const q10 = getOrAddCapVert(ix + 1, iz);
                    const q01 = getOrAddCapVert(ix, iz + 1);
                    const q11 = getOrAddCapVert(ix + 1, iz + 1);
                    if (((ix + iz) & 1) === 0) wallIdx.push(q00, q01, q10, q10, q01, q11);
                    else wallIdx.push(q00, q01, q11, q00, q11, q10);
                }

                // Quad del sigillo curvo di Energia Oscura dietro alle pareti esterne (mai dentro isole interne)
                if (!anyInner && minSD >= 34.0 && maxSD >= 42.0) {
                    const v00 = getOrAddVoidVert(ix, iz);
                    const v10 = getOrAddVoidVert(ix + 1, iz);
                    const v01 = getOrAddVoidVert(ix, iz + 1);
                    const v11 = getOrAddVoidVert(ix + 1, iz + 1);
                    voidIdx.push(v00, v01, v10, v10, v01, v11);
                }

                // Quad del velo di nebbia arcana viola lungo lo strapiombo esterno (continuo e senza cuciture agli spigoli)
                if (!anyInner && maxEff >= 64.0 && minEff <= 136.0) {
                    const m00 = getOrAddVoidMistVert(ix, iz);
                    const m10 = getOrAddVoidMistVert(ix + 1, iz);
                    const m01 = getOrAddVoidMistVert(ix, iz + 1);
                    const m11 = getOrAddVoidMistVert(ix + 1, iz + 1);
                    voidMistIdx.push(m00, m01, m10, m10, m01, m11);
                }
            }
        }

        // 7. Creazione mesh unificata delle pareti rocciose (1 sola draw call!)
        if (wallIdx.length > 0) {
            const wallGeo = new THREE.BufferGeometry();
            wallGeo.setAttribute('position', new THREE.Float32BufferAttribute(wallPos, 3));
            wallGeo.setAttribute('uv', new THREE.Float32BufferAttribute(wallUVs, 2));
            wallGeo.setAttribute('color', new THREE.Float32BufferAttribute(wallCols, 3));
            wallGeo.setIndex(wallIdx);
            wallGeo.computeVertexNormals();

            // Salda le normali lungo la cucitura di chiusura di ogni loop curvo
            const nAttr = wallGeo.attributes.normal;
            for (let s = 0; s < seamPairs.length; s++) {
                const vA = seamPairs[s][0], vB = seamPairs[s][1];
                for (let r = 0; r < ROWS; r++) {
                    let nx = nAttr.getX(vA + r) + nAttr.getX(vB + r);
                    let ny = nAttr.getY(vA + r) + nAttr.getY(vB + r);
                    let nz = nAttr.getZ(vA + r) + nAttr.getZ(vB + r);
                    const nl = Math.hypot(nx, ny, nz) || 1;
                    nx /= nl; ny /= nl; nz /= nl;
                    nAttr.setXYZ(vA + r, nx, ny, nz);
                    nAttr.setXYZ(vB + r, nx, ny, nz);
                }
            }
            nAttr.needsUpdate = true;
            wallGeo.computeBoundingSphere();

            const meshWall = new THREE.Mesh(wallGeo, this.wallMat);
            meshWall.castShadow = AppSettings.shadowsEnabled;
            meshWall.receiveShadow = true;
            this.wallMesh = meshWall;
            this.mapGroup.add(meshWall);
        }

        // 8. Sigillo curvo Energia Oscura dietro le pareti esterne
        if (voidIdx.length > 0 && window.GLOBAL_DARK_VOID_MAT) {
            const voidGeo = new THREE.BufferGeometry();
            voidGeo.setAttribute('position', new THREE.Float32BufferAttribute(voidPos, 3));
            voidGeo.setIndex(voidIdx);
            voidGeo.computeBoundingSphere();
            const meshWallVoidSeal = new THREE.Mesh(voidGeo, window.GLOBAL_DARK_VOID_MAT);
            meshWallVoidSeal.renderOrder = 4;
            meshWallVoidSeal.frustumCulled = false;
            this.meshWallVoidSeal = meshWallVoidSeal;
            this.mapGroup.add(meshWallVoidSeal);
        }

        // 8b. Velo animato di nebbia arcana viola che avvolge la facciata esterna mentre sprofonda nel vuoto
        if (voidMistIdx.length > 0) {
            if (!window.GLOBAL_WALL_VOID_MIST_MAT) {
                const vmMat = new THREE.MeshBasicMaterial({
                    color: 0xffffff,
                    transparent: true,
                    depthWrite: false,
                    depthTest: true,
                    polygonOffset: true,
                    polygonOffsetFactor: -1,
                    polygonOffsetUnits: -1
                });
                vmMat.customProgramCacheKey = () => 'wall_void_mist_v2';
                vmMat.onBeforeCompile = (shader) => {
                    shader.uniforms.uTime = InteractiveGrassSystem.uniforms.uTime;
                    shader.uniforms.uVoidDeep = window.GLOBAL_VOID_UNIFORMS.uVoidDeep;
                    shader.uniforms.uVoidAccent = window.GLOBAL_VOID_UNIFORMS.uVoidAccent;
                    shader.vertexShader = `
                        attribute vec2 aMistUV;
                        varying vec2 vMistUV;
                        varying vec2 vMistWPos;
                    ` + shader.vertexShader.replace(
                        '#include <project_vertex>',
                        `
                        vMistUV = aMistUV;
                        vec4 mWp = modelMatrix * vec4(transformed, 1.0);
                        vMistWPos = mWp.xz;
                        #include <project_vertex>
                        `
                    );
                    shader.fragmentShader = `
                        uniform float uTime;
                        uniform vec3 uVoidDeep;
                        uniform vec3 uVoidAccent;
                        varying vec2 vMistUV;
                        varying vec2 vMistWPos;
                    ` + shader.fragmentShader.replace(
                        '#include <color_fragment>',
                        `
                        #include <color_fragment>
                        vec2 mp = vMistWPos * 0.0085;
                        float t = uTime * 0.55;
                        float s = vMistUV.y;
                        // Campana morbida: 0 in alto sul crinale, picco alla linea di immersione nel vuoto (s ~ 0.45), sfuma a 0 verso l'esterno
                        float riseFade = smoothstep(0.0, 0.42, s);
                        float outFade = 1.0 - smoothstep(0.46, 1.0, s);
                        float band = riseFade * outFade;

                        float w1 = sin(mp.x * 3.1 + t + cos(mp.y * 2.7 - t * 0.8) * 1.4);
                        float w2 = cos(mp.y * 3.5 - t * 1.05 + sin(mp.x * 2.5 + t * 0.6) * 1.4);
                        float wisp = clamp(0.5 + 0.30 * w1 + 0.25 * w2, 0.0, 1.0);
                        float vBase = clamp(1.0 - abs(w1 * 0.55 + w2 * 0.45), 0.0, 1.0);
                        float vein = vBase * vBase * (0.4 + 0.6 * vBase);

                        vec3 deepAbyss = uVoidDeep * 0.55;
                        vec3 voidViolet = uVoidAccent * 0.82;
                        vec3 arcGlow = mix(uVoidAccent * 1.35, vec3(0.65, 0.72, 0.96), 0.20);

                        vec3 col = mix(deepAbyss, voidViolet, smoothstep(0.22, 0.85, wisp) * 0.72);
                        col += arcGlow * vein * (0.34 * smoothstep(0.18, 0.58, s));

                        float alpha = band * mix(0.24, 0.54, wisp) * (0.85 + 0.15 * vein);
                        diffuseColor = vec4(col, clamp(alpha, 0.0, 0.58));
                        `
                    );
                };
                vmMat._isGlobalCached = true;
                window.GLOBAL_WALL_VOID_MIST_MAT = vmMat;
            }
            const mistGeo = new THREE.BufferGeometry();
            mistGeo.setAttribute('position', new THREE.Float32BufferAttribute(voidMistPos, 3));
            mistGeo.setAttribute('aMistUV', new THREE.Float32BufferAttribute(voidMistUV, 2));
            mistGeo.setIndex(voidMistIdx);
            mistGeo.computeBoundingSphere();

            const meshWallVoidMist = new THREE.Mesh(mistGeo, window.GLOBAL_WALL_VOID_MIST_MAT);
            meshWallVoidMist.renderOrder = 5;
            meshWallVoidMist.frustumCulled = false;
            this.meshWallVoidMist = meshWallVoidMist;
            this.mapGroup.add(meshWallVoidMist);
        }

        // 9. Fascia morbida di raccordo al terreno lungo tutta la base curva delle pareti
        if (skirtIdx.length > 0) {
            if (!window.GLOBAL_PIT_SKIRT_ALPHA) {
                const ac = document.createElement('canvas');
                ac.width = 256; ac.height = 128;
                const actx = ac.getContext('2d');
                const img = actx.createImageData(256, 128);
                const d = img.data;
                for (let py = 0; py < 128; py++) {
                    const vNorm = 1.0 - (py / 127);
                    for (let px = 0; px < 256; px++) {
                        let alphaVal = 0;
                        if (py <= 12) alphaVal = 255;
                        else if (py < 124) {
                            const ang = (px / 256) * Math.PI * 2;
                            const wisp = Math.sin(ang * 5) * 0.14 + Math.cos(ang * 11 + 1.3) * 0.09 + Math.sin(ang * 21 + py * 0.07) * 0.06;
                            let t = Math.max(0, Math.min(1, (vNorm - 0.07 + wisp * Math.sin(vNorm * Math.PI)) / 0.82));
                            t = t * t * (3.0 - 2.0 * t);
                            alphaVal = Math.max(0, Math.min(255, Math.round(t * 255)));
                        }
                        const idx = (py * 256 + px) * 4;
                        d[idx] = alphaVal; d[idx + 1] = alphaVal; d[idx + 2] = alphaVal; d[idx + 3] = 255;
                    }
                }
                actx.putImageData(img, 0, 0);
                window.GLOBAL_PIT_SKIRT_ALPHA = new THREE.CanvasTexture(ac);
                window.GLOBAL_PIT_SKIRT_ALPHA.wrapS = THREE.RepeatWrapping;
                window.GLOBAL_PIT_SKIRT_ALPHA.wrapT = THREE.ClampToEdgeWrapping;
            }
            if (!window.GLOBAL_PIT_SKIRT_MATS) window.GLOBAL_PIT_SKIRT_MATS = {};
            const skirtVars = ['', '_lava', '_ice'];
            for (let sIdx = 0; sIdx < 3; sIdx++) {
                const specSk = Game.getThemeMaterialSpec(sIdx);
                const sTex = Preloader.textures['rock' + skirtVars[sIdx]];
                if (sTex) { sTex.wrapS = THREE.RepeatWrapping; sTex.wrapT = THREE.RepeatWrapping; }
                if (!window.GLOBAL_PIT_SKIRT_MATS[sIdx]) {
                    const cachedSkirtMat = new THREE.MeshPhongMaterial({
                        color: 0xffffff,
                        map: sTex,
                        alphaMap: window.GLOBAL_PIT_SKIRT_ALPHA,
                        vertexColors: true,
                        transparent: true,
                        depthWrite: false,
                        shininess: specSk.skirtShininess,
                        specular: specSk.skirtSpec
                    });
                    cachedSkirtMat._isGlobalCached = true;
                    window.GLOBAL_PIT_SKIRT_MATS[sIdx] = cachedSkirtMat;
                }
            }

            this.wallSkirtThemeCols = [
                new Float32Array(skirtThemeCols[0]),
                new Float32Array(skirtThemeCols[1]),
                new Float32Array(skirtThemeCols[2])
            ];
            const wallSkirtGeo = new THREE.BufferGeometry();
            wallSkirtGeo.setAttribute('position', new THREE.Float32BufferAttribute(skirtPos, 3));
            wallSkirtGeo.setAttribute('uv', new THREE.Float32BufferAttribute(skirtUVs, 2));
            wallSkirtGeo.setAttribute('color', new THREE.Float32BufferAttribute(this.wallSkirtThemeCols[themeIdx].slice(), 3));
            wallSkirtGeo.setIndex(skirtIdx);
            wallSkirtGeo.computeVertexNormals();
            wallSkirtGeo.computeBoundingSphere();

            const meshWallSkirt = new THREE.Mesh(wallSkirtGeo, window.GLOBAL_PIT_SKIRT_MATS[themeIdx]);
            meshWallSkirt.renderOrder = -6;
            meshWallSkirt.receiveShadow = true;
            this.meshWallSkirt = meshWallSkirt;
            this.mapGroup.add(meshWallSkirt);
        }

        // 10. Pietre di detrito sparse alla base per rompere ulteriormente la linea di contatto col terreno
        if (talusSpawns.length > 0) {
            if (!window.GLOBAL_PIT_BOULDER_GEO) {
                let pg = new THREE.DodecahedronGeometry(1, 1);
                const pAttr = pg.attributes.position;
                for (let i = 0; i < pAttr.count; i++) {
                    let vx = pAttr.getX(i), vy = pAttr.getY(i), vz = pAttr.getZ(i);
                    if (vy < -0.25) vy = -0.25 + (vy + 0.25) * 0.3;
                    const cr = 1.0 + Math.sin(vx * 3.1 + vz * 2.7) * 0.12;
                    pAttr.setXYZ(i, vx * cr, vy, vz * cr);
                }
                const nonIdx = pg.index ? pg.toNonIndexed() : pg;
                if (pg.index) pg.dispose();
                window.GLOBAL_PIT_BOULDER_GEO = nonIdx;
                window.GLOBAL_PIT_BOULDER_GEO._isGlobalCached = true;
                window.GLOBAL_PIT_BOULDER_GEO.computeVertexNormals();
                window.GLOBAL_PIT_BOULDER_GEO.boundingSphere = window.GLOBAL_GIANT_SPHERE;
            }
            for (let i = talusSpawns.length - 1; i > 0; i--) {
                const j = (Math.random() * (i + 1)) | 0;
                const tmpT = talusSpawns[i]; talusSpawns[i] = talusSpawns[j]; talusSpawns[j] = tmpT;
            }
            const meshWallTalus = new THREE.InstancedMesh(window.GLOBAL_PIT_BOULDER_GEO, this.wallMat, talusSpawns.length);
            meshWallTalus.renderOrder = -4;
            meshWallTalus.receiveShadow = true;
            meshWallTalus.castShadow = AppSettings.shadowsEnabled && !isTouchDevice;
            const stObj = new THREE.Object3D();
            const stCol = new THREE.Color();
            for (let i = 0; i < talusSpawns.length; i++) {
                const ts = talusSpawns[i];
                stObj.position.set(ts.x, ts.y, ts.z);
                stObj.rotation.set(ts.rx, ts.ry, ts.rz);
                stObj.scale.set(ts.sx, ts.sy, ts.sz);
                stObj.updateMatrix();
                meshWallTalus.setMatrixAt(i, stObj.matrix);
                stCol.setRGB(ts.shade, ts.shade, ts.shade);
                meshWallTalus.setColorAt(i, stCol);
            }
            this.totalWallTalusSpawned = talusSpawns.length;
            meshWallTalus.count = Math.floor(talusSpawns.length * (AppSettings.isLow ? 0.35 : (AppSettings.isUltra ? 1.0 : 0.65)));
            meshWallTalus.instanceMatrix.needsUpdate = true;
            if (meshWallTalus.instanceColor) meshWallTalus.instanceColor.needsUpdate = true;
            this.meshWallTalus = meshWallTalus;
            this.mapGroup.add(meshWallTalus);
        }

        // 11. Mappa di distanza morbida dai muri per il piano nebbia (mistPlane): elimina qualsiasi stacco netto contro le rocce!
        if (typeof Game !== 'undefined' && Game.mistMat1 && Game.mistMat1.uniforms && Game.mistMat1.uniforms.uWallClearTex) {
            const CSIZE = 96;
            const mapW = W * TILE_SIZE;
            const mapH = H * TILE_SIZE;
            const cData = new Uint8Array(CSIZE * CSIZE * 4);
            for (let py = 0; py < CSIZE; py++) {
                const wz = ((py + 0.5) / CSIZE) * mapH;
                for (let px = 0; px < CSIZE; px++) {
                    const wx = ((px + 0.5) / CSIZE) * mapW;
                    const cl = classifyRock(wx, wz);
                    let val = 0;
                    if (!cl.isRock) {
                        const d = distToContour(wx, wz);
                        val = Math.max(0, Math.min(255, Math.round((d / 115.0) * 255)));
                    }
                    const idx = (py * CSIZE + px) * 4;
                    cData[idx] = val; cData[idx + 1] = val; cData[idx + 2] = val; cData[idx + 3] = 255;
                }
            }
            const clearTex = new THREE.DataTexture(cData, CSIZE, CSIZE, THREE.RGBAFormat);
            clearTex.magFilter = THREE.LinearFilter;
            clearTex.minFilter = THREE.LinearFilter;
            clearTex.wrapS = THREE.ClampToEdgeWrapping;
            clearTex.wrapT = THREE.ClampToEdgeWrapping;
            clearTex.flipY = false;
            clearTex.needsUpdate = true;
            this.wallClearTex = clearTex;
            Game.mistMat1.uniforms.uWallClearTex.value = clearTex;
            if (Game.mistMat1.uniforms.uMapSize) Game.mistMat1.uniforms.uMapSize.value.set(mapW, mapH);
        }

        return outerWallFlags;
    }

    isSolid(x, y, isFlying = false, isPlayer = false) {
        let gx = Math.floor(x / TILE_SIZE), gy = Math.floor(y / TILE_SIZE);
        if (gx < 0 || gy < 0 || gx >= this.width || gy >= this.height) return true;
        let tile = this.grid[gx][gy];
        if (tile === 1) return true;
        if (tile === 3) {
            // L'obelisco blocca solo in corrispondenza della sua base centrale (permette di avvicinarsi per prosciugarlo)
            let cx = gx * TILE_SIZE + TILE_SIZE / 2;
            let cy = gy * TILE_SIZE + TILE_SIZE / 2;
            let obHalf = isFlying ? 10 : 12;
            return Math.abs(x - cx) < obHalf && Math.abs(y - cy) < obHalf;
        }
        // Le Fosse (5) bloccano i nemici, ma il giocatore (e i proiettili volanti) passano!
        if (tile === 5 && !isFlying && !isPlayer) return true;
        return false;
    }
}
    class Prop {
    constructor(index, type) {
        this.index = index;
        this.type = type;
        this.id = 'prop_' + type + '_' + index;
        this.active = false;
        this.dead = false;
        this.dying = false;
        this.hitTimer = 0;
        this.breakTimer = 0;
        this.hitDirX = 0;
        this.hitDirZ = 1;
        this.originalScale = 1.0;
        this.originalRotY = 0;
    }

    spawn(x, y) {
        this.x = x; this.y = y;
        this.radius = 18;
        this.hp = Game.floor * 10 + 20;
        this.active = true;
        this.dead = false;
        this.dying = false;
        this.isProphetBuffed = false;
        this.hitTimer = 0;
        this.breakTimer = 0;
        Game.enemyGrid.insert(this);
    }

    takeDamage(amount, source, isCrit) {
        if (!this.active || this.dead || this.dying) return;
        if (source === Game.player && Game.player && Game.player.modifiers && Game.player.modifiers.shatterImpact) amount *= 1.30;
        if (this.isProphetBuffed) {
            amount *= 0.05;
            if (source === Game.player) AudioEngine.playHit('shield_clang');
            if (Game.frameCount % 4 === 0) Game.getParticle().spawn(this.x, 18, this.y, SharedMat.spriteWhite, 'spark');
        }
        this.hp -= amount;

        if (source && typeof source.x === 'number' && typeof source.y === 'number') {
            let dx = this.x - source.x, dz = this.y - source.y;
            let len = Math.hypot(dx, dz) || 1;
            this.hitDirX = dx / len;
            this.hitDirZ = dz / len;
        } else {
            let a = Math.random() * Math.PI * 2;
            this.hitDirX = Math.cos(a);
            this.hitDirZ = Math.sin(a);
        }

        if (source === Game.player) {
            Game.addCombo(1);
        }

        let dustMat = this.type === 'crate' ? SharedMat.spriteWoodDust : SharedMat.spriteClayDust;
        let puff = Game.getParticle();
        puff.spawn(this.x, 14, this.y, dustMat, 'dust');
        puff.baseSize = MathUtils.randomRange(18, 28);

        if (this.hp <= 0) {

            this.dead = true;
            this.dying = true;
            this.hitTimer = 0;
            this.breakTimer = 0.065;
            Game.enemyGrid.remove(this);
            AudioEngine.playBreak(this.type);
            Haptics.vibrate(12);
        } else {
            this.hitTimer = 0.28;

            if (!AppSettings.isLow) {
                let chip = Game.getDebris();
                if (chip) {
                    Game._vec3.set(this.x + MathUtils.randomRange(-6, 6), 14, this.y + MathUtils.randomRange(-6, 6));
                    Game._dummyScale.set(4.2, 4.2, 4.2);
                    let chipCol = this.type === 'crate' ? 0xb87333 : 0xb35936;
                    chip.spawn(Game._vec3, Game._dummyQuat, Game._dummyScale, this.type === 'crate' ? 'crate_plank' : 'urn_shard', chipCol, 8, false, false, this.hitDirX * 0.6, this.hitDirZ * 0.6);
                }
            }
        }
    }

    push() {}
    hideAuras() {}

    update(dt) {
        if (!this.active) return;

        if (this.dying) {
            this.breakTimer -= dt;
            if (this.breakTimer <= 0) {
                this.dying = false;
                this.destroy(false);
                return;
            }
            let p = 1.0 - (this.breakTimer / 0.065);
            let ease = p * (2.0 - p);
            let swellXZ = 1.0 + ease * 0.34;
            let squashY = 1.0 - ease * 0.24;
            let py = (this.type === 'crate' ? 12 : 17) * this.originalScale;
            let dummy = Game._dummyDebris;

            dummy.position.set(this.x + this.hitDirX * ease * 3.5, py * squashY + ease * 2.5, this.y + this.hitDirZ * ease * 3.5);
            dummy.rotation.set(this.hitDirZ * ease * 0.28, this.originalRotY + ease * 0.18, -this.hitDirX * ease * 0.28);
            dummy.scale.set(this.originalScale * swellXZ, this.originalScale * squashY, this.originalScale * swellXZ);
            dummy.updateMatrix();

            if (this.type === 'crate' && Game.map && Game.map.crateMesh) {
                Game.map.crateMesh.setMatrixAt(this.index, dummy.matrix);
                Game.map.crateMesh.instanceMatrix.needsUpdate = true;
                if (Game.map.crateShadowMesh) {
                    dummy.position.set(this.x + 4 * this.originalScale, 0.45, this.y + 5 * this.originalScale);
                    dummy.rotation.set(0, 0, 0);
                    dummy.scale.set(48 * this.originalScale * swellXZ, 1, 48 * this.originalScale * swellXZ);
                    dummy.updateMatrix();
                    Game.map.crateShadowMesh.setMatrixAt(this.index, dummy.matrix);
                    Game.map.crateShadowMesh.instanceMatrix.needsUpdate = true;
                }
            } else if (this.type === 'urn' && Game.map && Game.map.urnMesh) {
                Game.map.urnMesh.setMatrixAt(this.index, dummy.matrix);
                Game.map.urnMesh.instanceMatrix.needsUpdate = true;
                if (Game.map.urnShadowMesh) {
                    dummy.position.set(this.x + 4 * this.originalScale, 0.45, this.y + 5.5 * this.originalScale);
                    dummy.rotation.set(0, 0, 0);
                    dummy.scale.set(44 * this.originalScale * swellXZ, 1, 44 * this.originalScale * swellXZ);
                    dummy.updateMatrix();
                    Game.map.urnShadowMesh.setMatrixAt(this.index, dummy.matrix);
                    Game.map.urnShadowMesh.instanceMatrix.needsUpdate = true;
                }
            }
            return;
        }

        if (this.dead || this.hitTimer <= 0) return;

        this.hitTimer -= dt;
        let dummy = Game._dummyDebris;
        let py = (this.type === 'crate' ? 12 : 17) * this.originalScale;

        if (this.hitTimer > 0) {
            let intensity = this.hitTimer / 0.28;
            let wave = Math.sin((1.0 - intensity) * Math.PI * 3.5);
            let tilt = wave * 0.32 * intensity;
            let squish = 1.0 - Math.sin((1.0 - intensity) * Math.PI) * 0.18 * intensity;
            let expand = 1.0 + (1.0 - squish) * 0.6;

            dummy.position.set(this.x + this.hitDirX * wave * 2.2 * intensity, py * squish, this.y + this.hitDirZ * wave * 2.2 * intensity);
            dummy.rotation.set(this.hitDirZ * tilt, this.originalRotY, -this.hitDirX * tilt);
            dummy.scale.set(this.originalScale * expand, this.originalScale * squish, this.originalScale * expand);
        } else {
            dummy.position.set(this.x, py, this.y);
            dummy.rotation.set(0, this.originalRotY, 0);
            dummy.scale.setScalar(this.originalScale);
        }

        dummy.updateMatrix();
        if (this.type === 'crate') {
            Game.map.crateMesh.setMatrixAt(this.index, dummy.matrix);
            Game.map.crateMesh.instanceMatrix.needsUpdate = true;
        } else {
            Game.map.urnMesh.setMatrixAt(this.index, dummy.matrix);
            Game.map.urnMesh.instanceMatrix.needsUpdate = true;
        }
    }

    destroy(silent = false) {
        this.active = false;
        this.dying = false;
        Game.enemyGrid.remove(this);

        let dummy = Game._dummyDebris;
        dummy.position.set(0, -1000, 0);
        dummy.scale.set(0, 0, 0);
        dummy.updateMatrix();

        if (this.type === 'crate' && Game.map && Game.map.crateMesh) {
            Game.map.crateMesh.setMatrixAt(this.index, dummy.matrix);
            Game.map.crateMesh.instanceMatrix.needsUpdate = true;
            if (Game.map.crateShadowMesh) {
                Game.map.crateShadowMesh.setMatrixAt(this.index, dummy.matrix);
                Game.map.crateShadowMesh.instanceMatrix.needsUpdate = true;
            }
        } else if (this.type === 'urn' && Game.map && Game.map.urnMesh) {
            Game.map.urnMesh.setMatrixAt(this.index, dummy.matrix);
            Game.map.urnMesh.instanceMatrix.needsUpdate = true;
            if (Game.map.urnShadowMesh) {
                Game.map.urnShadowMesh.setMatrixAt(this.index, dummy.matrix);
                Game.map.urnShadowMesh.instanceMatrix.needsUpdate = true;
            }
        }

        if (silent || !Game.player) return;

        Game.addTrauma(0.14);
        Game.pushDebris(this.x, this.y, 85, 190);

        const isCrate = (this.type === 'crate');
        const cratePalette = [0xc88342, 0xa4632a, 0x5c3317, 0xd99b56];
        const urnPalette   = [0xb55a35, 0xd1744b, 0x4a2511, 0x8f4022];
        const palette = isCrate ? cratePalette : urnPalette;

        let pieceCount = AppSettings.isLow ? 5 : (AppSettings.useMobileLimits ? 7 : 11);
        for (let i = 0; i < pieceCount; i++) {
            let deb = Game.getDebris();
            if (!deb) break;
            let ringAngle = (Math.PI * 2 / pieceCount) * i + MathUtils.randomRange(-0.25, 0.25);
            let spawnR = MathUtils.randomRange(3, 11) * this.originalScale;
            let spawnY = MathUtils.randomRange(6, isCrate ? 22 : 28) * this.originalScale;
            Game._vec3.set(this.x + Math.cos(ringAngle) * spawnR, spawnY, this.y + Math.sin(ringAngle) * spawnR);
            Game._dummyScale.setScalar(this.originalScale * 9.0);

            let outX = Math.cos(ringAngle) * 0.75 + this.hitDirX * 0.55;
            let outZ = Math.sin(ringAngle) * 0.75 + this.hitDirZ * 0.55;
            deb.spawn(
                Game._vec3,
                Game._dummyQuat,
                Game._dummyScale,
                isCrate ? 'crate_plank' : 'urn_shard',
                palette[i % palette.length],
                14,
                false,
                true,
                outX,
                outZ
            );
        }

        let dustMat = isCrate ? SharedMat.spriteWoodDust : SharedMat.spriteClayDust;
        let dustCount = AppSettings.isLow ? 3 : (AppSettings.useMobileLimits ? 5 : 8);
        for (let i = 0; i < dustCount; i++) {
            let a = (Math.PI * 2 / dustCount) * i + MathUtils.randomRange(-0.3, 0.3);
            let p = Game.getParticle();
            p.spawn(this.x + Math.cos(a) * 6, MathUtils.randomRange(6, 18), this.y + Math.sin(a) * 6, dustMat, 'dust');
            p.baseSize = MathUtils.randomRange(24, 40) * this.originalScale;
            let spd = MathUtils.randomRange(35, 85);
            p.vx = Math.cos(a) * spd + this.hitDirX * 25;
            p.vz = Math.sin(a) * spd + this.hitDirZ * 25;
            p.vy = MathUtils.randomRange(18, 45);
            p.life = MathUtils.randomRange(0.42, 0.68);
            p.maxLife = p.life;
        }

        let sparkMat = isCrate ? SharedMat.spriteYellow : SharedMat.spriteWhite;
        let sparkCount = AppSettings.isLow ? 2 : 4;
        for (let i = 0; i < sparkCount; i++) {
            Game.getParticle().spawn(this.x, 15, this.y, sparkMat, 'spark');
        }

        // Le casse e anfore contengono solo monete, oppure più raramente essenze o slime mini (mai cure o stat bonus)
        let r = Math.random();
        if (r < 0.42) {
            Game.queueDrop('coin', this.x, this.y, 25, false);
            if ((Game.floor || 1) >= 7 && Math.random() < 0.22) {
                Game.queueDrop('coin', this.x, this.y, 28, false);
            }
        } else if (r < 0.48) {
            Game.queueDrop('essence', this.x, this.y, 20, false);
        } else if (r < 0.54) {
            let spawnedMini = false;
            if (!Game.isBossFloor && Game.getEnemy && Game.enemies && Game.enemyGrid) {
                let mini = Game.getEnemy('slime_mini');
                if (mini) {
                    mini.spawn(this.x, this.y, 'slime_mini', Math.max(1, Game.floor || 1), true);
                    Game.enemies.push(mini);
                    Game.enemyGrid.insert(mini);
                    Game.floorMaxKills = (Game.floorMaxKills || 0) + 1;
                    if (Game.getParticle) {
                        for (let s = 0; s < 5; s++) Game.getParticle().spawn(this.x, 16, this.y, SharedMat.spritePink, 'spark');
                    }
                    spawnedMini = true;
                }
            }
            if (!spawnedMini) {
                Game.queueDrop('coin', this.x, this.y, 25, false);
            }
        }
    }
}

const _ESSENCE_OTHER_MAP = {
    green: ['red', 'blue'],
    red: ['blue', 'green'],
    blue: ['green', 'red']
};
const _ESSENCE_DEBRIS_PALETTES = {
    0: [0x5c3a21, 0x3f6212, 0x4ade80, 0x3b2414],
    1: [0x261412, 0xff4500, 0xff9900, 0x4a1d17],
    2: [0x7dd3fc, 0x38bdf8, 0xe0f2fe, 0x0284c7]
};

class EssenceContainer {
    constructor(index = 0) {
        this.index = index;
        this.id = 'essence_pod_' + index;
        this.type = 'essence_pod';
        this.isEssencePod = true;
        this.isDestructibleProp = true;
        this.active = false;
        this.dead = false;
        this.radius = 20;
        this.maxHits = 3;
        this.hitsRemaining = 3;
        this.biomeTheme = 0;
        this.state = 'idle'; // 'idle' | 'breaking'
        this.hitTimer = 0;
        this.breakTimer = 0;
        this._hitDebounce = 0;
        this.hitDirX = 0;
        this.hitDirZ = 1;
        this.x = 0;
        this.y = 0;
        this._seed = Math.random() * 10;

        this.group = new THREE.Group();
        this.group.visible = false;
        this.rigs = [null, null, null];
        this.curRig = null;
        if (typeof Game !== 'undefined' && Game.scene && Game.scene.add) {
            Game.scene.add(this.group);
        }
    }

    _ensureRig(themeIdx) {
        const key = (themeIdx === 1 || themeIdx === 2) ? themeIdx : 0;
        if (!this.rigs[key] && typeof ModelFactory !== 'undefined' && ModelFactory.buildEssenceContainer) {
            const rig = ModelFactory.buildEssenceContainer(key);
            rig.group.visible = false;
            this.group.add(rig.group);
            this.rigs[key] = rig;
        }
        for (let k = 0; k <= 2; k++) {
            const r = this.rigs[k];
            if (r && r.group) r.group.visible = (k === key);
        }
        return this.rigs[key];
    }

    spawn(x, y, biomeTheme = 0) {
        const theme = (biomeTheme === 1 || biomeTheme === 2) ? biomeTheme : 0;
        this.biomeTheme = theme;
        this.x = x;
        this.y = y;
        this.active = true;
        this.dead = false;
        this.hitsRemaining = 3;
        this.maxHits = 3;
        this.state = 'idle';
        this.hitTimer = 0;
        this.breakTimer = 0;
        this._hitDebounce = 0;
        this.hitDirX = 0;
        this.hitDirZ = 1;

        this.curRig = this._ensureRig(theme);
        if (this.curRig) {
            if (this.curRig.pips) {
                for (let i = 0; i < this.curRig.pips.length; i++) {
                    this.curRig.pips[i].visible = true;
                }
            }
            if (this.curRig.rigGroup) {
                this.curRig.rigGroup.position.set(0, 0, 0);
                this.curRig.rigGroup.rotation.set(0, 0, 0);
                this.curRig.rigGroup.scale.setScalar(1.0);
            }
        }
        this.group.position.set(x, 0, y);
        this.group.rotation.y = Math.random() * Math.PI * 2;
        this.group.visible = true;

        if (Game.enemyGrid && Game.enemyGrid.insert) {
            Game.enemyGrid.insert(this);
        }
    }

    adaptBiome(biomeTheme, silent = false) {
        if (!this.active || this.dead || this.state === 'breaking') return false;
        const theme = (biomeTheme === 1 || biomeTheme === 2) ? biomeTheme : 0;
        if (this.biomeTheme === theme && this.curRig) return false;
        this.biomeTheme = theme;
        this.curRig = this._ensureRig(theme);
        if (this.curRig) {
            if (this.curRig.pips) {
                for (let i = 0; i < this.curRig.pips.length; i++) {
                    this.curRig.pips[i].visible = (i < this.hitsRemaining);
                }
            }
            if (this.curRig.rigGroup) {
                this.curRig.rigGroup.position.set(0, 0, 0);
                this.curRig.rigGroup.rotation.set(0, 0, 0);
                this.curRig.rigGroup.scale.setScalar(1.0);
            }
        }
        if (!silent) {
            const spMat = theme === 1 ? SharedMat.spriteRed : (theme === 2 ? SharedMat.spriteBlue : SharedMat.spriteGreen);
            const colHex = theme === 1 ? 0xff4411 : (theme === 2 ? 0x38bdf8 : 0x22c55e);
            if (Game.getParticle) {
                const nova = Game.getParticle();
                nova.spawn(this.x, 12, this.y, spMat, 'nova');
                nova.baseSize = 54;
                for (let i = 0; i < 5; i++) {
                    const a = (Math.PI * 2 / 5) * i;
                    const pt = Game.getParticle();
                    pt.spawn(this.x + Math.cos(a) * 8, 12, this.y + Math.sin(a) * 8, spMat, 'spark', a);
                    pt.vx = Math.cos(a) * 48;
                    pt.vz = Math.sin(a) * 48;
                    pt.vy = 36;
                }
            }
            if (typeof Game.spawnLightFlash === 'function') {
                Game.spawnLightFlash(this.x, this.y, colHex, 3.2, 200, 0.24);
            }
        }
        return true;
    }

    rollDroppedEssenceType() {
        const biomeEss = this.biomeTheme === 1 ? 'red' : (this.biomeTheme === 2 ? 'blue' : 'green');
        if (Math.random() < 0.70) return biomeEss;
        const others = _ESSENCE_OTHER_MAP[biomeEss];
        return others[(Math.random() < 0.5) ? 0 : 1];
    }

    takeDamage(amount, source, isCrit = false, canInfect = true) {
        if (!this.active || this.dead || this.state === 'breaking') return;
        // Ignora danni continui da pozze passive a terra; qualsiasi attacco diretto o esplosione conta come 1 colpo
        if (source === 'hazard') return;
        if (this._hitDebounce > 0) return;
        this._hitDebounce = 0.055;

        if (source && typeof source.x === 'number' && typeof source.y === 'number') {
            const dx = this.x - source.x, dz = this.y - source.y;
            const len = Math.hypot(dx, dz) || 1;
            this.hitDirX = dx / len;
            this.hitDirZ = dz / len;
        } else {
            const a = Math.random() * Math.PI * 2;
            this.hitDirX = Math.cos(a);
            this.hitDirZ = Math.sin(a);
        }

        if (source === Game.player && typeof Game.addCombo === 'function') {
            Game.addCombo(1);
        }

        this.hitsRemaining = Math.max(0, this.hitsRemaining - 1);
        if (this.curRig && this.curRig.pips) {
            for (let i = 0; i < this.curRig.pips.length; i++) {
                this.curRig.pips[i].visible = (i < this.hitsRemaining);
            }
        }

        const spMat = this.biomeTheme === 1 ? SharedMat.spriteRed : (this.biomeTheme === 2 ? SharedMat.spriteBlue : SharedMat.spriteGreen);
        const shardCol = this.biomeTheme === 1 ? 0xff4d1a : (this.biomeTheme === 2 ? 0x7dd3fc : 0x6b442a);
        if (Game.getParticle) {
            const puff = Game.getParticle();
            puff.spawn(this.x, 16, this.y, spMat, 'spark');
            puff.baseSize = 24;
        }
        if (typeof AppSettings === 'undefined' || !AppSettings.isLow) {
            const chip = Game.getDebris ? Game.getDebris() : null;
            if (chip && Game._vec3 && Game._dummyScale && Game._dummyQuat) {
                Game._vec3.set(this.x + MathUtils.randomRange(-6, 6), 16, this.y + MathUtils.randomRange(-6, 6));
                Game._dummyScale.set(4.5, 4.5, 4.5);
                const shardType = this.biomeTheme === 0 ? 'crate_plank' : (this.biomeTheme === 2 ? 'shard_cone' : 'shard_round');
                chip.spawn(Game._vec3, Game._dummyQuat, Game._dummyScale, shardType, shardCol, 8, false, false, this.hitDirX * 0.7, this.hitDirZ * 0.7);
            }
        }

        if (this.hitsRemaining <= 0) {
            this.dead = true;
            this.state = 'breaking';
            this.hitTimer = 0;
            this.breakTimer = 0.07;
            if (Game.enemyGrid && Game.enemyGrid.remove) Game.enemyGrid.remove(this);
            if (typeof AudioEngine !== 'undefined' && AudioEngine.playBreak) {
                AudioEngine.playBreak(this.biomeTheme === 2 ? 'urn' : 'crate');
            }
            if (typeof Haptics !== 'undefined' && Haptics.vibrate) Haptics.vibrate(14);
        } else {
            this.hitTimer = 0.24;
            if (typeof AudioEngine !== 'undefined' && AudioEngine.playHit) {
                AudioEngine.playHit('shield_clang');
            }
        }
    }

    push() {}
    hideAuras() {}

    update(dt) {
        if (!this.active) return;
        if (this._hitDebounce > 0) this._hitDebounce = Math.max(0, this._hitDebounce - dt);

        if (this.state === 'breaking') {
            this.breakTimer -= dt;
            if (this.breakTimer <= 0) {
                this.destroy(false);
                return;
            }
            const p = 1.0 - (this.breakTimer / 0.07);
            if (this.curRig && this.curRig.rigGroup) {
                const swell = 1.0 + p * 0.28;
                const squash = 1.0 - p * 0.22;
                this.curRig.rigGroup.scale.set(swell, squash, swell);
            }
            return;
        }

        const rig = this.curRig;
        if (rig) {
            // Salta animazioni visive superflue quando il contenitore è lontano fuori telecamera
            const ref = Game.player;
            const nearCam = !ref || (Math.abs(this.x - ref.x) < 1050 && Math.abs(this.y - ref.y) < 1050);
            if (nearCam) {
                const ptBase = Game.playTime || 0;
                if (rig.pipPivot) {
                    rig.pipPivot.rotation.y += dt * 2.4;
                    rig.pipPivot.position.y = 39 + Math.sin(ptBase * 3.8 + this._seed) * 1.6;
                }
                if (rig.coreMat) {
                    const hasTexEm = !!rig.coreMat.emissiveMap;
                    const dmgBoost = (this.maxHits - this.hitsRemaining) * (hasTexEm ? 0.22 : 0.28);
                    const baseEm = hasTexEm
                        ? (this.biomeTheme === 1 ? 0.68 : (this.biomeTheme === 2 ? 0.62 : 0.64))
                        : (this.biomeTheme === 1 ? 1.15 : (this.biomeTheme === 2 ? 0.78 : 0.95));
                    rig.coreMat.emissiveIntensity = baseEm + dmgBoost + Math.sin(ptBase * 4.5 + this._seed) * (hasTexEm ? 0.12 : 0.16);
                }
                if (this.biomeTheme === 1 && rig.bubbles) {
                    const pt = ptBase * 4.2 + this._seed;
                    for (let i = 0; i < rig.bubbles.length; i++) {
                        const b = rig.bubbles[i];
                        const wave = Math.sin(pt + b.userData.phase);
                        b.position.y = b.userData.baseY + Math.max(0, wave) * 3.2;
                        const s = 0.72 + Math.max(0, wave) * 0.45;
                        b.scale.setScalar(s);
                    }
                }
            }

            if (this.hitTimer > 0 && rig.rigGroup) {
                this.hitTimer = Math.max(0, this.hitTimer - dt);
                if (this.hitTimer > 0) {
                    const k = this.hitTimer / 0.24;
                    const wave = Math.sin((1 - k) * Math.PI * 3.5);
                    rig.rigGroup.position.set(this.hitDirX * wave * 2.5 * k, 0, this.hitDirZ * wave * 2.5 * k);
                    rig.rigGroup.rotation.set(this.hitDirZ * wave * 0.20 * k, 0, -this.hitDirX * wave * 0.20 * k);
                } else {
                    rig.rigGroup.position.set(0, 0, 0);
                    rig.rigGroup.rotation.set(0, 0, 0);
                }
            }
        }
    }

    destroy(silent = false) {
        this.active = false;
        this.dead = false;
        this.state = 'idle';
        this.group.visible = false;
        if (Game.enemyGrid && Game.enemyGrid.remove) Game.enemyGrid.remove(this);

        if (silent || !Game.player) return;

        if (typeof Game.addTrauma === 'function') Game.addTrauma(0.18);
        if (typeof Game.pushDebris === 'function') Game.pushDebris(this.x, this.y, 95, 210);

        const pal = _ESSENCE_DEBRIS_PALETTES[this.biomeTheme] || _ESSENCE_DEBRIS_PALETTES[0];
        const shardType = this.biomeTheme === 0 ? 'crate_plank' : (this.biomeTheme === 2 ? 'shard_cone' : 'shard_round');
        const pieceCount = (typeof AppSettings !== 'undefined' && AppSettings.isLow) ? 5 : 10;
        if (Game.getDebris && Game._vec3 && Game._dummyQuat && Game._dummyScale) {
            for (let i = 0; i < pieceCount; i++) {
                const deb = Game.getDebris();
                if (!deb) break;
                const ang = (Math.PI * 2 / pieceCount) * i;
                Game._vec3.set(this.x + Math.cos(ang) * 7, 10 + (i % 3) * 6, this.y + Math.sin(ang) * 7);
                Game._dummyScale.setScalar(8.5);
                deb.spawn(Game._vec3, Game._dummyQuat, Game._dummyScale, shardType, pal[i % pal.length], 14, false, true, Math.cos(ang) * 0.7, Math.sin(ang) * 0.7);
            }
        }

        const spMat = this.biomeTheme === 1 ? SharedMat.spriteRed : (this.biomeTheme === 2 ? SharedMat.spriteBlue : SharedMat.spriteGreen);
        if (Game.getParticle) {
            const bNova = Game.getParticle();
            bNova.spawn(this.x, 16, this.y, spMat, 'nova');
            bNova.baseSize = 72;
            for (let i = 0; i < 6; i++) Game.getParticle().spawn(this.x, 16, this.y, spMat, 'spark');
        }

        // Droppa SEMPRE 1 essenza (70% bioma, 30% altro colore)
        const chosenEss = this.rollDroppedEssenceType();
        const essObj = Game.getEssence ? Game.getEssence() : null;
        if (essObj) essObj.spawn(this.x, this.y, chosenEss);

        // Quando un contenitore viene distrutto, programma la rigenerazione altrove fuori telecamera
        if (typeof Game !== 'undefined' && typeof Game.scheduleEssenceContainerRespawn === 'function') {
            Game.scheduleEssenceContainerRespawn(this.x, this.y);
        }
    }

    dispose() {
        this.destroy(true);
        for (let k = 0; k < this.rigs.length; k++) {
            const rig = this.rigs[k];
            if (rig && typeof rig.dispose === 'function') rig.dispose();
            this.rigs[k] = null;
        }
        this.curRig = null;
        if (this.group && this.group.parent) {
            this.group.parent.remove(this.group);
        }
    }
}
