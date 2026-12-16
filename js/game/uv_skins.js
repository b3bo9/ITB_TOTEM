const UVAtlasMapper = {
    QUADRANTS: {
        BODY:   { u0: 0.00, v0: 0.50, u1: 0.50, v1: 1.00 },
        HEAD:   { u0: 0.50, v0: 0.50, u1: 1.00, v1: 1.00 },
        ACCENT: { u0: 0.00, v0: 0.00, u1: 0.50, v1: 0.50 },
        WEAPON: { u0: 0.50, v0: 0.00, u1: 1.00, v1: 0.50 }
    },
    UNIT_RECT: { u0: 0.0, v0: 0.0, u1: 1.0, v1: 1.0 },
    PLAYER_SLOTS: {
        body:       { u0: 0.02, v0: 0.52, u1: 0.48, v1: 0.98 },
        head:       { u0: 0.52, v0: 0.52, u1: 0.98, v1: 0.98 },
        scarf:      { u0: 0.02, v0: 0.36, u1: 0.48, v1: 0.48 },
        headAccent: { u0: 0.02, v0: 0.16, u1: 0.48, v1: 0.34 },
        hatBand:    { u0: 0.02, v0: 0.02, u1: 0.24, v1: 0.14 },
        accent:     { u0: 0.26, v0: 0.02, u1: 0.48, v1: 0.14 },
        staff:      { u0: 0.52, v0: 0.22, u1: 0.98, v1: 0.48 },
        gem:        { u0: 0.52, v0: 0.02, u1: 0.74, v1: 0.20 },
        halo:       { u0: 0.76, v0: 0.02, u1: 0.98, v1: 0.20 }
    },
    ENEMY_SLOTS: {
        body:   { u0: 0.02, v0: 0.52, u1: 0.48, v1: 0.98 },
        head:   { u0: 0.52, v0: 0.52, u1: 0.98, v1: 0.98 },
        accent: { u0: 0.02, v0: 0.02, u1: 0.48, v1: 0.48 },
        weapon: { u0: 0.52, v0: 0.02, u1: 0.98, v1: 0.48 }
    },
    _enemyGeoCache: {},

    subRect(parent, u0, v0, u1, v1) {
        const pw = parent.u1 - parent.u0;
        const ph = parent.v1 - parent.v0;
        return {
            u0: parent.u0 + u0 * pw,
            v0: parent.v0 + v0 * ph,
            u1: parent.u0 + u1 * pw,
            v1: parent.v0 + v1 * ph
        };
    },

    packSubRects(rect, count, preferPrimary = false) {
        if (count <= 0) return [];
        if (count === 1) return [rect];
        const out = [];
        const rw = rect.u1 - rect.u0;
        const rh = rect.v1 - rect.v0;

        let secRect = rect;
        let secCount = count;
        if (preferPrimary) {
            const primFrac = count <= 5 ? 0.62 : 0.54;
            const gap = Math.min(0.015, rh * 0.04);
            const splitV = rect.v1 - rh * primFrac;
            out.push({ u0: rect.u0, v0: splitV + gap * 0.5, u1: rect.u1, v1: rect.v1 });
            secRect = { u0: rect.u0, v0: rect.v0, u1: rect.u1, v1: splitV - gap * 0.5 };
            secCount = count - 1;
        }

        const sw = secRect.u1 - secRect.u0;
        const sh = Math.max(1e-4, secRect.v1 - secRect.v0);
        const aspect = sw / sh;
        const cols = Math.max(1, Math.min(secCount, Math.round(Math.sqrt(secCount * aspect))));
        const rows = Math.max(1, Math.ceil(secCount / cols));
        const cellW = sw / cols;
        const cellH = sh / rows;
        const padU = Math.min(cellW * 0.06, 0.008);
        const padV = Math.min(cellH * 0.06, 0.008);

        for (let i = 0; i < secCount; i++) {
            const col = i % cols;
            const row = Math.floor(i / cols);
            const u0 = secRect.u0 + col * cellW + padU;
            const u1 = secRect.u0 + (col + 1) * cellW - padU;
            const v1 = secRect.v1 - row * cellH - padV;
            const v0 = secRect.v1 - (row + 1) * cellH + padV;
            out.push({
                u0: Math.min(u0, u1 - 1e-4),
                v0: Math.min(v0, v1 - 1e-4),
                u1: Math.max(u1, u0 + 1e-4),
                v1: Math.max(v1, v0 + 1e-4)
            });
        }
        return out;
    },

    remapGeometryUVs(geo, rect) {
        if (!geo || !geo.attributes || !geo.attributes.uv || !rect) return geo;
        const uv = geo.attributes.uv;
        const rw = rect.u1 - rect.u0;
        const rh = rect.v1 - rect.v0;
        for (let i = 0; i < uv.count; i++) {
            const u = uv.getX(i);
            const v = uv.getY(i);
            uv.setXY(i, rect.u0 + u * rw, rect.v0 + v * rh);
        }
        uv.needsUpdate = true;
        return geo;
    },

    unwrapPrimitive(geo, kind = 'box', rect = null, inPlace = false) {
        const targetRect = rect || this.UNIT_RECT;
        let g = inPlace ? (geo.index ? geo.toNonIndexed() : geo) : (geo.index ? geo.toNonIndexed() : geo.clone());
        g.clearGroups();

        const pos = g.attributes.position;
        const vCount = pos ? pos.count : 0;
        if (vCount === 0) return g;

        let minX = Infinity, maxX = -Infinity;
        let minY = Infinity, maxY = -Infinity;
        let minZ = Infinity, maxZ = -Infinity;
        for (let i = 0; i < vCount; i++) {
            const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
            if (x < minX) minX = x; if (x > maxX) maxX = x;
            if (y < minY) minY = y; if (y > maxY) maxY = y;
            if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
        }
        const dx = (maxX - minX) || 1;
        const dy = (maxY - minY) || 1;
        const dz = (maxZ - minZ) || 1;
        const cx = (minX + maxX) * 0.5;
        const cy = (minY + maxY) * 0.5;
        const cz = (minZ + maxZ) * 0.5;
        const maxR = Math.max(dx * 0.5, dy * 0.5, dz * 0.5, 1e-5);

        const uvArr = new Float32Array(vCount * 2);
        const setUV = (idx, u, v, r) => {
            const cu = Math.max(0, Math.min(1, u));
            const cv = Math.max(0, Math.min(1, v));
            uvArr[idx * 2]     = r.u0 + cu * (r.u1 - r.u0);
            uvArr[idx * 2 + 1] = r.v0 + cv * (r.v1 - r.v0);
        };

        if (kind === 'prepacked') {
            const oldUv = g.attributes.uv;
            const r = this.subRect(targetRect, 0.03, 0.03, 0.97, 0.97);
            if (oldUv && oldUv.count === vCount) {
                for (let i = 0; i < vCount; i++) {
                    setUV(i, oldUv.getX(i), oldUv.getY(i), r);
                }
                g.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));
                return g;
            }
        }

        if (kind === 'torus') {
            const oldUv = g.attributes.uv;
            const r = this.subRect(targetRect, 0.04, 0.04, 0.96, 0.96);
            if (oldUv && oldUv.count === vCount) {
                let uMin = Infinity, uMax = -Infinity, vMin = Infinity, vMax = -Infinity;
                for (let i = 0; i < vCount; i++) {
                    const u = oldUv.getX(i), v = oldUv.getY(i);
                    if (u < uMin) uMin = u; if (u > uMax) uMax = u;
                    if (v < vMin) vMin = v; if (v > vMax) vMax = v;
                }
                const du = (uMax - uMin) > 1e-5 ? (uMax - uMin) : 1;
                const dv = (vMax - vMin) > 1e-5 ? (vMax - vMin) : 1;
                for (let i = 0; i < vCount; i++) {
                    setUV(i, (oldUv.getX(i) - uMin) / du, (oldUv.getY(i) - vMin) / dv, r);
                }
            } else {
                for (let i = 0; i < vCount; i++) {
                    const u = Math.atan2(pos.getX(i) - cx, pos.getZ(i) - cz) / (Math.PI * 2) + 0.5;
                    const v = (pos.getY(i) - minY) / dy;
                    setUV(i, u, v, r);
                }
            }
            g.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));
            return g;
        }

        const ax = new THREE.Vector3(), bx = new THREE.Vector3(), cxv = new THREE.Vector3();
        const e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), fn = new THREE.Vector3();

        const cylSideRect = this.subRect(targetRect, 0.04, 0.04, 0.96, 0.76);
        const cylTopRect  = this.subRect(targetRect, 0.06, 0.78, 0.46, 0.96);
        const cylBotRect  = this.subRect(targetRect, 0.54, 0.78, 0.94, 0.96);
        const coneCapRect = this.subRect(targetRect, 0.25, 0.78, 0.75, 0.96);
        const sphFront    = this.subRect(targetRect, 0.04, 0.06, 0.48, 0.94);
        const sphBack     = this.subRect(targetRect, 0.52, 0.06, 0.96, 0.94);

        const fixSeam = (us) => {
            const maxU = Math.max(us[0], us[1], us[2]);
            const minU = Math.min(us[0], us[1], us[2]);
            if (maxU - minU <= 0.5) return;
            let anchorU = us[0];
            let bestDist = -1;
            for (let k = 0; k < us.length; k++) {
                const d = Math.min(us[k], 1.0 - us[k]);
                if (d > bestDist) { bestDist = d; anchorU = us[k]; }
            }
            if (anchorU >= 0.5) {
                for (let k = 0; k < us.length; k++) if (us[k] < 0.5) us[k] = Math.min(1.0, us[k] + 1.0);
            } else {
                for (let k = 0; k < us.length; k++) if (us[k] > 0.5) us[k] = Math.max(0.0, us[k] - 1.0);
            }
        };

        for (let i = 0; i + 2 < vCount; i += 3) {
            ax.fromBufferAttribute(pos, i);
            bx.fromBufferAttribute(pos, i + 1);
            cxv.fromBufferAttribute(pos, i + 2);
            e1.subVectors(bx, ax);
            e2.subVectors(cxv, ax);
            fn.crossVectors(e1, e2);
            const len = fn.length();
            if (len > 1e-8) fn.divideScalar(len);
            else fn.set(0, 0, 1);

            const verts = [ax, bx, cxv];

            if (kind === 'box') {
                const nx = Math.abs(fn.x), ny = Math.abs(fn.y), nz = Math.abs(fn.z);
                let col = 0, row = 1;
                if (nz >= nx && nz >= ny) {
                    col = fn.z >= 0 ? 0 : 1; row = 1;
                } else if (nx >= ny && nx >= nz) {
                    col = fn.x >= 0 ? 2 : 0; row = fn.x >= 0 ? 1 : 0;
                } else {
                    col = fn.y >= 0 ? 1 : 2; row = 0;
                }
                const pad = 0.06;
                for (let k = 0; k < 3; k++) {
                    const p = verts[k];
                    const px = (p.x - minX) / dx;
                    const py = (p.y - minY) / dy;
                    const pz = (p.z - minZ) / dz;
                    let lu = 0.5, lv = 0.5;
                    if (nz >= nx && nz >= ny) {
                        lu = fn.z >= 0 ? px : (1 - px);
                        lv = py;
                    } else if (nx >= ny && nx >= nz) {
                        lu = fn.x >= 0 ? (1 - pz) : pz;
                        lv = py;
                    } else {
                        lu = px;
                        lv = fn.y >= 0 ? (1 - pz) : pz;
                    }
                    const cu = (col + pad + lu * (1 - 2 * pad)) / 3.0;
                    const cv = (row + pad + lv * (1 - 2 * pad)) / 2.0;
                    setUV(i + k, cu, cv, targetRect);
                }
            } else if (kind === 'cylinder') {
                const isFlatCap = Math.abs(fn.x) < 1e-3 && Math.abs(fn.z) < 1e-3 && Math.abs(fn.y) > 0.9;
                if (isFlatCap) {
                    const capR = fn.y > 0 ? cylTopRect : cylBotRect;
                    for (let k = 0; k < 3; k++) {
                        const p = verts[k];
                        const lu = (p.x - minX) / dx;
                        const lv = fn.y > 0 ? (1 - (p.z - minZ) / dz) : ((p.z - minZ) / dz);
                        setUV(i + k, lu, lv, capR);
                    }
                } else {
                    const us = [0, 0, 0];
                    for (let k = 0; k < 3; k++) {
                        us[k] = Math.atan2(verts[k].x - cx, verts[k].z - cz) / (Math.PI * 2) + 0.5;
                    }
                    fixSeam(us);
                    for (let k = 0; k < 3; k++) {
                        const lv = (verts[k].y - minY) / dy;
                        setUV(i + k, us[k], lv, cylSideRect);
                    }
                }
            } else if (kind === 'cone') {
                const isFlatCap = Math.abs(fn.x) < 1e-3 && Math.abs(fn.z) < 1e-3 && Math.abs(fn.y) > 0.9;
                if (isFlatCap) {
                    for (let k = 0; k < 3; k++) {
                        const p = verts[k];
                        const lu = (p.x - minX) / dx;
                        const lv = fn.y > 0 ? (1 - (p.z - minZ) / dz) : ((p.z - minZ) / dz);
                        setUV(i + k, lu, lv, coneCapRect);
                    }
                } else {
                    const isApex = [false, false, false];
                    const baseUs = [];
                    const us = [0.5, 0.5, 0.5];
                    for (let k = 0; k < 3; k++) {
                        const rx = verts[k].x - cx;
                        const rz = verts[k].z - cz;
                        if (Math.hypot(rx, rz) < 1e-4) {
                            isApex[k] = true;
                        } else {
                            us[k] = Math.atan2(rx, rz) / (Math.PI * 2) + 0.5;
                            baseUs.push(us[k]);
                        }
                    }
                    if (baseUs.length >= 2) {
                        if (baseUs.length === 2) {
                            const tmp = [baseUs[0], baseUs[1], baseUs[1]];
                            fixSeam(tmp);
                            let bi = 0;
                            for (let k = 0; k < 3; k++) {
                                if (!isApex[k]) { us[k] = tmp[bi++]; }
                            }
                            const avgU = (tmp[0] + tmp[1]) * 0.5;
                            for (let k = 0; k < 3; k++) if (isApex[k]) us[k] = avgU;
                        } else {
                            fixSeam(us);
                        }
                    } else if (baseUs.length === 1) {
                        us[0] = baseUs[0]; us[1] = baseUs[0]; us[2] = baseUs[0];
                    }
                    for (let k = 0; k < 3; k++) {
                        const lv = (verts[k].y - minY) / dy;
                        setUV(i + k, us[k], lv, cylSideRect);
                    }
                }
            } else {
                // 'sphere' / 'poly': emisfero frontale (+Z) a sinistra, posteriore (-Z) a destra
                const midZ = ((ax.z + bx.z + cxv.z) / 3) - cz;
                const isFront = Math.abs(fn.z) > 1e-4 ? (fn.z >= 0) : (midZ >= 0);
                const hemiRect = isFront ? sphFront : sphBack;
                for (let k = 0; k < 3; k++) {
                    const p = verts[k];
                    let nx = (p.x - cx) / maxR;
                    const ny = (p.y - cy) / maxR;
                    if (!isFront) nx = -nx;
                    setUV(i + k, nx * 0.48 + 0.5, ny * 0.48 + 0.5, hemiRect);
                }
            }
        }

        g.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));
        return g;
    },

    isLuminousEnemyMaterial(mat, parts = null) {
        if (!mat) return false;
        if (typeof SharedMat !== 'undefined') {
            if (mat === SharedMat.enemyEye ||
                mat === SharedMat.prophetGem ||
                mat === SharedMat.golemHead ||
                mat === SharedMat.golemCore ||
                mat === SharedMat.pyroFlameCore ||
                mat === SharedMat.pyroPilot ||
                mat === SharedMat.trapperIceBright) return true;
        }
        if (parts) {
            if (mat === parts.coreMat ||
                mat === parts.trimMat ||
                mat === parts.fireRingCoreMat ||
                mat === parts.shieldLaserMat ||
                mat === parts.shieldBeamMat) return true;
        }
        return false;
    },

    assignEnemyAtlas(type, group, size = 14, parts = null, options = null) {
        if (!group) return;
        const elem = (type === 'boss' && options && options.bossElement) ? options.bossElement : '';
        const cacheKey = (type === 'boss') ? ('boss_' + (elem || 'red')) : type;

        const isDescendant = (node, root) => {
            if (!root || !node) return false;
            let cur = node;
            while (cur) {
                if (cur === root) return true;
                cur = cur.parent;
            }
            return false;
        };

        const skipAncestors = [];
        if (parts) {
            if (parts.ringPivot) skipAncestors.push(parts.ringPivot);
            if (parts.fireShield) skipAncestors.push(parts.fireShield);
            if (parts.shield) skipAncestors.push(parts.shield);
            if (parts.fireRingBase) skipAncestors.push(parts.fireRingBase);
        }

        const meshes = [];
        group.traverse((c) => {
            if (!c.isMesh) return;
            for (let i = 0; i < skipAncestors.length; i++) {
                if (isDescendant(c, skipAncestors[i])) return;
            }
            if (typeof SharedGeo !== 'undefined') {
                if (c.geometry === SharedGeo.planetRingDisc ||
                    c.geometry === SharedGeo.auraRing ||
                    c.geometry === SharedGeo.golemLaserArc ||
                    c.geometry === SharedGeo.golemLaserEdge ||
                    c.geometry === SharedGeo.pyroRingPlane) return;
            }
            if (c.material && (c.material.wireframe || c.material.blending === THREE.AdditiveBlending || (c.material.transparent && c.material.opacity < 0.75))) return;
            meshes.push(c);
        });

        const cached = this._enemyGeoCache[cacheKey];
        if (cached && cached.length === meshes.length) {
            for (let i = 0; i < meshes.length; i++) {
                meshes[i].geometry = cached[i].geo;
                meshes[i].name = cached[i].name;
                if (cached[i].deleted) meshes[i].visible = false;
            }
            return;
        }

        group.updateMatrixWorld(true);
        const groupInv = new THREE.Matrix4().copy(group.matrixWorld).invert();
        const relPos = new THREE.Vector3();
        const buckets = { body: [], head: [], accent: [], weapon: [], glow: [] };
        const safeSize = size > 1e-4 ? size : 1;

        const weaponRoots = [];
        const headRoots = [];
        if (parts) {
            ['armL', 'armR', 'legL', 'legR', 'legFL', 'legFR', 'legBL', 'legBR', 'club', 'bowGroup', 'quiver', 'stirCenter', 'cageFocus', 'wingL', 'wingR', 'crystals'].forEach(k => {
                if (parts[k]) weaponRoots.push(parts[k]);
            });
            ['head', 'skull', 'nozzleGroup', 'crown'].forEach(k => {
                if (parts[k]) headRoots.push(parts[k]);
            });
        }

        let rollerConeIdx = 0;
        for (let i = 0; i < meshes.length; i++) {
            const m = meshes[i];
            relPos.setFromMatrixPosition(m.matrixWorld).applyMatrix4(groupInv);
            const relY = relPos.y / safeSize;
            const vol = Math.abs(m.scale.x * m.scale.y * m.scale.z);
            let slot = 'body';

            if (this.isLuminousEnemyMaterial(m.material, parts)) {
                slot = 'glow';
            } else if (type === 'goblin') {
                if (parts && isDescendant(m, parts.wings)) slot = 'weapon';
                else if (typeof SharedMat !== 'undefined' && m.material === SharedMat.enemyDark) slot = 'head';
                else slot = 'body';
            } else if (type === 'slime' || type === 'slime_mini') {
                slot = (parts && m === parts.body) ? 'body' : 'head';
            } else if (type === 'leaper') {
                if (parts && m === parts.torso) slot = 'body';
                else if (typeof SharedMat !== 'undefined' && m.material === SharedMat.leaperTeeth) slot = 'weapon';
                else slot = 'head';
            } else if (type === 'crystal') {
                if (parts && isDescendant(m, parts.gem)) slot = 'body';
                else if (m === (parts && parts.ring)) slot = 'weapon';
                else if (relY >= 1.50) slot = 'head';
                else slot = 'accent';
            } else if (type === 'roller') {
                if (parts && m === parts.torso) slot = 'body';
                else if (m.geometry && m.geometry._uvKind === 'cone') {
                    slot = (rollerConeIdx++ % 2 === 0) ? 'weapon' : 'accent';
                } else {
                    slot = 'head';
                }
            } else if (type === 'fire_demon') {
                if (parts && isDescendant(m, parts.cageR)) slot = 'weapon';
                else if (parts && isDescendant(m, parts.cageL)) slot = 'accent';
                else if (relY >= 2.65 || headRoots.some(r => isDescendant(m, r))) slot = 'head';
                else if (relY < 0.70) slot = 'accent';
                else slot = 'body';
            } else if (type === 'orc') {
                if ((parts && m === parts.torso) || (relY >= 1.20 && relY < 1.98 && Math.abs(relPos.x / safeSize) < 0.50 && !weaponRoots.some(r => isDescendant(m, r)))) {
                    slot = 'body';
                } else if (weaponRoots.some(r => isDescendant(m, r))) {
                    const isBoot = (parts && (isDescendant(m, parts.legL) || isDescendant(m, parts.legR)) && typeof SharedMat !== 'undefined' && m.material === SharedMat.enemyDark);
                    slot = isBoot ? 'accent' : 'weapon';
                } else if (headRoots.some(r => isDescendant(m, r))) {
                    slot = 'head';
                } else if (Math.abs(relPos.x / safeSize) > 0.90) {
                    // Spallaccio asimmetrico + punta spallaccio -> ACCESSORI
                    slot = 'accent';
                } else if (relY >= 1.98) {
                    slot = 'head';
                } else {
                    slot = 'accent';
                }
            } else if (parts && (m === parts.torso || m === parts.body)) {
                slot = 'body';
            } else if (weaponRoots.some(r => isDescendant(m, r))) {
                slot = 'weapon';
            } else if (headRoots.some(r => isDescendant(m, r))) {
                slot = 'head';
            } else {
                const headThreshold = (type === 'golem' || type === 'boss') ? 2.00 : 2.30;
                if (relY >= headThreshold) {
                    slot = 'head';
                } else if (type === 'boss' && elem === 'blue' && relY >= 0.60) {
                    slot = 'body';
                } else if (typeof SharedMat !== 'undefined' && (
                    m.material === SharedMat.enemyDark ||
                    m.material === SharedMat.golemArmor ||
                    m.material === SharedMat.golemShieldFrame ||
                    m.material === SharedMat.pyroObsidian ||
                    m.material === SharedMat.trapperIceSpike ||
                    m.material === SharedMat.rollerSpike ||
                    m.material === SharedMat.leaperTeeth
                )) {
                    slot = 'accent';
                } else if (relY < 0.70) {
                    slot = 'accent';
                } else {
                    slot = 'body';
                }
            }

            const isMain = !!(parts && (m === parts.torso || m === parts.body || m === parts.head));
            buckets[slot].push({ mesh: m, order: i, origGeo: m.geometry, vol, isMain });
        }

        const newCache = new Array(meshes.length);
        const slotKeys = ['body', 'head', 'accent', 'weapon', 'glow'];
        const useExternalModels = (typeof window !== 'undefined' && window.USE_EXTERNAL_CUSTOM_MODELS !== false);
        const customEnemy = (useExternalModels && window.CUSTOM_MODELS && window.CUSTOM_MODELS.enemies)
            ? window.CUSTOM_MODELS.enemies[cacheKey]
            : null;
        const hasGlowInCustom = !!(customEnemy && Object.keys(customEnemy).some(k => k.startsWith('glow_')));
        for (let s = 0; s < slotKeys.length; s++) {
            const sk = slotKeys[s];
            const list = buckets[sk];
            if (list.length === 0) continue;
            if (sk === 'body' || sk === 'head') {
                list.sort((a, b) => {
                    if (a.isMain !== b.isMain) return a.isMain ? -1 : 1;
                    return b.vol - a.vol;
                });
            }
            const slotRect = sk === 'glow' ? { u0: 0.02, v0: 0.02, u1: 0.98, v1: 0.98 } : this.ENEMY_SLOTS[sk];
            const subRects = this.packSubRects(slotRect, list.length, sk === 'body' || sk === 'head');
            for (let j = 0; j < list.length; j++) {
                const item = list[j];
                const partName = `${sk}_${String(j).padStart(2, '0')}`;
                let uGeo;
                let isDeleted = false;
                if (customEnemy) {
                    if (customEnemy[partName] && customEnemy[partName].p && customEnemy[partName].p.length >= 9) {
                        uGeo = this.decodeCustomGeo(customEnemy[partName]);
                    } else if (sk === 'glow' && !hasGlowInCustom) {
                        // Retrocompatibilità con .OBJ precedenti esportati senza parti glow_*: preserva occhi/nuclei originali
                        const kind = (item.origGeo && item.origGeo._uvKind) ? item.origGeo._uvKind : 'box';
                        uGeo = this.unwrapPrimitive(item.origGeo, kind, subRects[j], false);
                        uGeo._isGlobalCached = true;
                        if (typeof SharedGeoSet !== 'undefined') SharedGeoSet.add(uGeo);
                    } else {
                        // Parte eliminata dall'utente in Blender: nascondi la mesh invece di fare fallback al pezzo originale
                        uGeo = this.decodeCustomGeo(null);
                        isDeleted = true;
                    }
                } else {
                    const kind = (item.origGeo && item.origGeo._uvKind) ? item.origGeo._uvKind : 'box';
                    uGeo = this.unwrapPrimitive(item.origGeo, kind, subRects[j], false);
                    uGeo._isGlobalCached = true;
                    if (typeof SharedGeoSet !== 'undefined') SharedGeoSet.add(uGeo);
                }
                item.mesh.geometry = uGeo;
                item.mesh.name = partName;
                if (isDeleted) item.mesh.visible = false;
                newCache[item.order] = { geo: uGeo, name: partName, deleted: isDeleted };
            }
        }
        this._enemyGeoCache[cacheKey] = newCache;
    },

    decodeCustomGeo(data) {
        if (!data || !data.p || data.p.length < 9) {
            if (this._emptyCustomGeo) return this._emptyCustomGeo;
            const g = new THREE.BufferGeometry();
            g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(0), 3));
            g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(0), 3));
            g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(0), 2));
            g.boundingBox = new THREE.Box3();
            g.boundingSphere = new THREE.Sphere();
            g._isGlobalCached = true;
            g._isDeletedPart = true;
            if (typeof SharedGeoSet !== 'undefined') SharedGeoSet.add(g);
            this._emptyCustomGeo = g;
            return g;
        }
        if (!this._decodedGeoCache) this._decodedGeoCache = new WeakMap();
        const cached = this._decodedGeoCache.get(data);
        if (cached) return cached;

        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(data.p, 3));
        if (data.u && data.u.length === (data.p.length / 3) * 2) {
            g.setAttribute('uv', new THREE.Float32BufferAttribute(data.u, 2));
        } else {
            g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((data.p.length / 3) * 2), 2));
        }
        if (data.n && data.n.length === data.p.length) {
            g.setAttribute('normal', new THREE.Float32BufferAttribute(data.n, 3));
        } else {
            g.computeVertexNormals();
        }
        g.computeBoundingBox();
        g.computeBoundingSphere();
        g._isGlobalCached = true;
        if (typeof SharedGeoSet !== 'undefined') SharedGeoSet.add(g);
        this._decodedGeoCache.set(data, g);
        return g;
    },

    getCustomPropGeometry(propId, isObelisk = false) {
        const useExternalModels = (typeof window !== 'undefined' && window.USE_EXTERNAL_CUSTOM_MODELS !== false);
        const customProp = (useExternalModels && window.CUSTOM_MODELS && window.CUSTOM_MODELS.props)
            ? window.CUSTOM_MODELS.props[propId]
            : null;
        if (!customProp || typeof customProp !== 'object') return null;

        if (!this._customPropGeoCache) this._customPropGeoCache = {};
        const cacheKey = `${propId}:${isObelisk ? '1' : '0'}`;
        const cached = this._customPropGeoCache[cacheKey];
        if (cached && cached._srcRef === customProp) return cached;
        if (cached) {
            if (typeof SharedGeoSet !== 'undefined') SharedGeoSet.delete(cached);
            cached.dispose();
            delete this._customPropGeoCache[cacheKey];
        }

        const partKeys = Object.keys(customProp);
        if (partKeys.length === 0) return null;

        const geos = [];
        for (let i = 0; i < partKeys.length; i++) {
            const d = customProp[partKeys[i]];
            if (!d || !Array.isArray(d.p) || d.p.length < 9) continue;
            const g = this.decodeCustomGeo(d);
            if (g) geos.push(g);
        }
        if (geos.length === 0) return null;

        const merged = (geos.length === 1)
            ? geos[0].clone()
            : THREE.BufferGeometryUtils.mergeBufferGeometries(geos, false);
        if (!merged) return null;
        merged.computeBoundingBox();
        merged.computeBoundingSphere();

        if (isObelisk && !merged.attributes.color) {
            const pos = merged.attributes.position;
            const bb = merged.boundingBox;
            const minY = bb ? bb.min.y : 0;
            const spanY = Math.max(1e-3, bb ? (bb.max.y - bb.min.y) : 72.0);
            const cols = new Float32Array(pos.count * 3);
            const propsTex = window.CUSTOM_MODEL_TEXTURES && window.CUSTOM_MODEL_TEXTURES.props;
            const hasCustomTex = !!(propsTex && (
                propsTex[propId] ||
                (propId === 'obelisk' && (propsTex.obelisk_green || propsTex.obelisk_red || propsTex.obelisk_blue || propsTex.obelisk_corrupted)) ||
                (propId === 'portal' && (propsTex.portal_forest || propsTex.portal_lava || propsTex.portal_ice))
            ));
            for (let i = 0; i < pos.count; i++) {
                const h = Math.max(0, Math.min(1, (pos.getY(i) - minY) / spanY));
                const ao = hasCustomTex ? (0.86 + Math.pow(h, 0.72) * 0.14) : (0.48 + Math.pow(h, 0.72) * 0.62);
                cols[i * 3] = ao;
                cols[i * 3 + 1] = ao;
                cols[i * 3 + 2] = hasCustomTex ? ao : Math.min(1.14, ao * 1.04);
            }
            merged.setAttribute('color', new THREE.BufferAttribute(cols, 3));
        }

        merged._srcRef = customProp;
        merged._isGlobalCached = true;
        merged._isCustomPropGeo = true;
        if (typeof SharedGeoSet !== 'undefined') SharedGeoSet.add(merged);
        this._customPropGeoCache[cacheKey] = merged;
        return merged;
    }
};

const ModelUVExporter = {
    PLAYER_PART_QUADRANTS: {
        body: 'body', head: 'head', scarf: 'accent', accent: 'accent',
        headAccent: 'accent', hatBand: 'accent', staff: 'weapon', gem: 'weapon', halo: 'weapon'
    },

    listModels() {
        const list = [];
        if (typeof SkinSystem !== 'undefined' && SkinSystem.skins) {
            SkinSystem.skins.forEach(s => {
                list.push({ kind: 'skin', category: 'skin', id: s.id, label: `Skin: ${s.name}`, texName: `skin_${s.id}.png` });
            });
        }
        const totems = [
            { id: 'totem_red', label: 'Totem della Fucina (Rosso)' },
            { id: 'totem_blue', label: 'Totem Guglia Criogenica (Blu)' },
            { id: 'totem_green', label: 'Totem Idolo Silvano (Verde)' },
            { id: 'totem_chroma', label: 'Mega Croma Totem (Prismatico)' }
        ];
        totems.forEach(t => {
            list.push({
                kind: 'prop',
                category: 'totem',
                id: t.id,
                outId: t.id,
                label: `Totem: ${t.label}`,
                texName: `prop_${t.id}.png`
            });
        });
        const containers = [
            { id: 'essence_pod_forest', label: 'Bozzolo Silvano (Foresta)' },
            { id: 'essence_pod_lava', label: 'Nucleo Lavico (Fucina)' },
            { id: 'essence_pod_ice', label: 'Cristallo Glaciale (Ghiaccio)' }
        ];
        containers.forEach(c => {
            list.push({
                kind: 'prop',
                category: 'container',
                id: c.id,
                outId: c.id,
                label: `Contenitore: ${c.label}`,
                texName: `prop_${c.id}.png`
            });
        });
        const enemies = [
            { id: 'goblin', label: 'Goblin Volante', size: 11 },
            { id: 'slime', label: 'Slime', size: 15 },
            { id: 'slime_mini', label: 'Slime Mini', size: 8 },
            { id: 'orc', label: 'Orco Bruto', size: 18 },
            { id: 'skeleton_archer', label: 'Arciere Scheletro', size: 14 },
            { id: 'pyromancer', label: 'Piromante', size: 16.5 },
            { id: 'mage', label: 'Mago Oscuro', size: 12 },
            { id: 'dark_prophet', label: 'Profeta Oscuro', size: 12 },
            { id: 'leaper', label: 'Leaper', size: 12 },
            { id: 'fire_demon', label: 'Demone di Fuoco', size: 14 },
            { id: 'trapper', label: 'Trapper Glaciale', size: 14.5 },
            { id: 'crystal', label: 'Cristallo Esplosivo', size: 12 },
            { id: 'roller', label: 'Roller Uncinato', size: 15 },
            { id: 'golem', label: 'Golem Corazzato', size: 20 },
            { id: 'ring_walker', label: 'Ring Walker', size: 15 },
            { id: 'boss', bossElement: 'red', label: 'Boss: Colosso della Forgia (Rosso)', size: 35 },
            { id: 'boss', bossElement: 'blue', label: 'Boss: Arconte Cinetico (Blu)', size: 35 },
            { id: 'boss', bossElement: 'green', label: 'Boss: Sovrana dell\'Alveare (Verde)', size: 35 }
        ];
        enemies.forEach(e => {
            const outId = e.bossElement ? `boss_${e.bossElement}` : e.id;
            list.push({
                kind: 'enemy',
                category: 'enemy',
                id: e.id,
                bossElement: e.bossElement || null,
                outId,
                size: e.size,
                label: `Nemico: ${e.label}`,
                texName: `enemy_${outId}.png`
            });
        });
        const props = [
            { id: 'crate', label: 'Cassa di Legno' },
            { id: 'urn', label: 'Urna / Anfora' },
            { id: 'obelisk', label: 'Obelisco Runico (Base)' },
            { id: 'obelisk_green', label: 'Obelisco Foresta (Verde)' },
            { id: 'obelisk_red', label: 'Obelisco Fucina (Rosso)' },
            { id: 'obelisk_blue', label: 'Obelisco Gelo (Blu)' },
            { id: 'obelisk_corrupted', label: 'Obelisco Corrotto (Viola)' },
            { id: 'portal', label: 'Portale (Base)' },
            { id: 'portal_forest', label: 'Portale Foresta' },
            { id: 'portal_lava', label: 'Portale Fucina' },
            { id: 'portal_ice', label: 'Portale Ghiaccio' }
        ];
        props.forEach(p => {
            list.push({
                kind: 'prop',
                category: 'prop',
                id: p.id,
                outId: p.id,
                label: `Oggetto: ${p.label}`,
                texName: `prop_${p.id}.png`
            });
        });
        const envs = [
            { id: 'env_forest', label: 'Rocce Foresta' },
            { id: 'env_lava', label: 'Basalto Fucina' },
            { id: 'env_ice', label: 'Granito Glaciale' }
        ];
        envs.forEach(ev => {
            list.push({
                kind: 'prop',
                category: 'env',
                id: ev.id,
                outId: ev.id,
                label: `Ambiente: ${ev.label}`,
                texName: `prop_${ev.id}.png`
            });
        });
        const pets = [
            { id: 'pet_grimoire', label: 'Grimorio (Riciclo Magico)' },
            { id: 'pet_skull', label: 'Teschio (Follia Omicida)' },
            { id: 'pet_box', label: 'Cubo Arcano (Maestria Flow)' },
            { id: 'pet_wisp', label: 'Sfera Ionica (Batteria a Ioni)' }
        ];
        pets.forEach(pt => {
            list.push({
                kind: 'prop',
                category: 'pet',
                id: pt.id,
                outId: pt.id,
                label: `Compagno: ${pt.label}`,
                texName: `prop_${pt.id}.png`
            });
        });
        return list;
    },

    buildExportGroup(kind, id, opts = {}) {
        const root = new THREE.Group();
        const dummyMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
        const entries = [];

        if (kind === 'skin') {
            if (typeof window !== 'undefined') window._isUVExportBuild = true;
            try {
                const geos = PlayerGeometryBuilder.getGeometries(id);
            const rest = PlayerGeometryBuilder.getRestPose(id);
            const gemOff = PlayerGeometryBuilder.getWeaponGemOffset(id);

            const body = new THREE.Mesh(geos.body, dummyMat);
            body.position.y = 12;
            body.name = 'body';
            root.add(body);
            entries.push({ mesh: body, name: 'body', quadrant: 'body' });

            const head = new THREE.Mesh(geos.head, dummyMat);
            head.position.y = 29;
            head.name = 'head';
            root.add(head);
            entries.push({ mesh: head, name: 'head', quadrant: 'head' });

            const scarf = new THREE.Mesh(geos.scarf, dummyMat);
            scarf.position.y = 24;
            scarf.name = 'scarf';
            root.add(scarf);
            entries.push({ mesh: scarf, name: 'scarf', quadrant: 'accent' });

            const starterHat = (id === 'dark_mage' || id === 'astral_arcanist');
            if (geos.accent) {
                const accent = new THREE.Mesh(geos.accent, dummyMat);
                accent.name = 'accent';
                body.add(accent);
                entries.push({ mesh: accent, name: 'accent', quadrant: 'accent', luminous: true });
            }
            let headAccentMesh = null;
            if (geos.headAccent) {
                headAccentMesh = new THREE.Mesh(geos.headAccent, dummyMat);
                headAccentMesh.name = 'headAccent';
                head.add(headAccentMesh);
                entries.push({ mesh: headAccentMesh, name: 'headAccent', quadrant: 'accent', luminous: !starterHat });
            }
            if (geos.hatBand) {
                const hatBand = new THREE.Mesh(geos.hatBand, dummyMat);
                hatBand.name = 'hatBand';
                (headAccentMesh || head).add(hatBand);
                entries.push({ mesh: hatBand, name: 'hatBand', quadrant: 'accent' });
            }

            const weaponGroup = new THREE.Group();
            weaponGroup.rotation.order = 'YXZ';
            weaponGroup.position.set(12, 16, 8);
            weaponGroup.rotation.set(rest.rx, rest.ry, rest.rz);
            const staff = new THREE.Mesh(geos.staff, dummyMat);
            staff.name = 'staff';
            const gem = new THREE.Mesh(geos.gem, dummyMat);
            gem.position.set(0, gemOff.y, gemOff.z);
            gem.name = 'gem';
            const halo = new THREE.Mesh(geos.halo, dummyMat);
            halo.position.set(0, gemOff.y, gemOff.z);
            halo.name = 'halo';
            weaponGroup.add(staff, gem, halo);
            root.add(weaponGroup);
            entries.push({ mesh: staff, name: 'staff', quadrant: 'weapon' });
            entries.push({ mesh: gem, name: 'gem', quadrant: 'weapon', luminous: true });
            entries.push({ mesh: halo, name: 'halo', quadrant: 'weapon', luminous: true });
            } finally {
                if (typeof window !== 'undefined') window._isUVExportBuild = false;
            }
        } else if (kind === 'prop') {
            const ignoreCustom = !!(typeof window !== 'undefined' && window._isUVExportIgnoreCustom);
            if (id && id.startsWith('totem_') && typeof ModelFactory !== 'undefined' && ModelFactory.buildTotem) {
                const elem = id.slice(6);
                const built = ModelFactory.buildTotem(elem, { ignoreCustom, noSprites: true });
                root.add(built.group);
                const p = built.parts;
                if (p.pedestal) entries.push({ mesh: p.pedestal, name: 'pedestal', quadrant: 'accent' });
                if (p.shaft)    entries.push({ mesh: p.shaft,    name: 'shaft',    quadrant: 'body' });
                if (p.accents)  entries.push({ mesh: p.accents,  name: 'accents',  quadrant: 'weapon' });
                if (p.crest)    entries.push({ mesh: p.crest,    name: 'crest',    quadrant: 'head' });
                if (p.core)     entries.push({ mesh: p.core,     name: 'core',     quadrant: 'weapon', luminous: true });
                for (let oi = 0; oi < 3; oi++) {
                    const ok = 'orb_' + oi;
                    if (p[ok]) entries.push({ mesh: p[ok], name: ok, quadrant: 'weapon', luminous: true });
                }
            } else if (id && id.startsWith('essence_pod_') && typeof ModelFactory !== 'undefined' && ModelFactory.buildEssenceContainer) {
                const themeIdx = id === 'essence_pod_lava' ? 1 : (id === 'essence_pod_ice' ? 2 : 0);
                const built = ModelFactory.buildEssenceContainer(themeIdx, { ignoreCustom, noSprites: true });
                root.add(built.group);
                const p = built.parts || {};
                if (themeIdx === 2) {
                    if (p.base)   entries.push({ mesh: p.base,   name: 'base',   quadrant: 'accent' });
                    if (p.spire)  entries.push({ mesh: p.spire,  name: 'spire',  quadrant: 'body' });
                    if (p.shards) entries.push({ mesh: p.shards, name: 'shards', quadrant: 'head' });
                } else if (themeIdx === 1) {
                    if (p.crust)    entries.push({ mesh: p.crust,    name: 'crust',    quadrant: 'accent' });
                    if (p.core)     entries.push({ mesh: p.core,     name: 'core',     quadrant: 'body' });
                    if (p.bubble_0) entries.push({ mesh: p.bubble_0, name: 'bubble_0', quadrant: 'head' });
                    if (p.bubble_1) entries.push({ mesh: p.bubble_1, name: 'bubble_1', quadrant: 'head' });
                    if (p.bubble_2) entries.push({ mesh: p.bubble_2, name: 'bubble_2', quadrant: 'head' });
                } else {
                    if (p.base)  entries.push({ mesh: p.base,  name: 'base',  quadrant: 'accent' });
                    if (p.roots) entries.push({ mesh: p.roots, name: 'roots', quadrant: 'body' });
                    if (p.core)  entries.push({ mesh: p.core,  name: 'core',  quadrant: 'head' });
                }
                for (let pi = 0; pi < 3; pi++) {
                    const pk = 'pip_' + pi;
                    if (p[pk]) entries.push({ mesh: p[pk], name: pk, quadrant: 'weapon' });
                }
            } else if (id && id.startsWith('pet_') && typeof ModelFactory !== 'undefined' && ModelFactory.buildRelicPet) {
                const petGrp = ModelFactory.buildRelicPet(id, { ignoreCustom, noSprites: true });
                root.add(petGrp);
                petGrp.traverse(c => {
                    if (!c.isMesh) return;
                    if (c.material && c.material.wireframe) return;
                    entries.push({ mesh: c, name: c.name || ('part_' + entries.length), quadrant: 'prop' });
                });
            } else {
                let geo = null;
                let baseY = 0;
                if (id === 'crate') {
                    geo = (!ignoreCustom && typeof UVAtlasMapper !== 'undefined' && UVAtlasMapper.getCustomPropGeometry('crate', false))
                        || (typeof SharedGeo !== 'undefined' && (SharedGeo.crateBase || SharedGeo.crate));
                    baseY = 12;
                } else if (id === 'urn') {
                    geo = (!ignoreCustom && typeof UVAtlasMapper !== 'undefined' && UVAtlasMapper.getCustomPropGeometry('urn', false))
                        || (typeof SharedGeo !== 'undefined' && (SharedGeo.urnBase || SharedGeo.urn));
                    baseY = 17;
                } else if (id === 'obelisk' || (id && id.startsWith('obelisk_'))) {
                    geo = (!ignoreCustom && typeof UVAtlasMapper !== 'undefined' && (UVAtlasMapper.getCustomPropGeometry(id, true) || UVAtlasMapper.getCustomPropGeometry('obelisk', true)))
                        || (typeof createObeliskGeometry === 'function' ? createObeliskGeometry(true) : null);
                    baseY = 0;
                } else if (id === 'portal' || (id && id.startsWith('portal_'))) {
                    geo = (!ignoreCustom && typeof UVAtlasMapper !== 'undefined' && (UVAtlasMapper.getCustomPropGeometry(id, false) || UVAtlasMapper.getCustomPropGeometry('portal', false)))
                        || (typeof createPortalFrameGeometry === 'function' ? createPortalFrameGeometry(true) : null);
                    baseY = 0;
                } else if (id && id.startsWith('env_')) {
                    const bIdx = id === 'env_lava' ? 1 : (id === 'env_ice' ? 2 : 0);
                    geo = (typeof createBiomeDecorGeometry === 'function')
                        ? createBiomeDecorGeometry(bIdx, ignoreCustom)
                        : (!ignoreCustom && typeof UVAtlasMapper !== 'undefined' ? UVAtlasMapper.getCustomPropGeometry(id, false) : null);
                    baseY = 0;
                }
                if (geo) {
                    const mesh = new THREE.Mesh(geo, dummyMat);
                    mesh.position.y = baseY;
                    mesh.name = id;
                    root.add(mesh);
                    entries.push({ mesh, name: id, quadrant: 'prop' });
                }
            }
        } else {
            const defSizes = {
                goblin: 11, slime: 15, slime_mini: 8, orc: 18, skeleton_archer: 14,
                pyromancer: 16.5, mage: 12, dark_prophet: 12, leaper: 12, fire_demon: 14,
                trapper: 14.5, crystal: 12, roller: 15, golem: 20, ring_walker: 15, boss: 35
            };
            const baseSize = opts.size || defSizes[id] || 14;
            const built = ModelFactory.buildEnemy(id, baseSize, dummyMat, opts.bossElement ? { bossElement: opts.bossElement } : opts);
            root.add(built.group);
            const parts = built.parts || {};
            const skipRoots = [parts.ringPivot, parts.fireShield, parts.shield, parts.fireRingBase].filter(Boolean);
            const isUnderSkip = (m) => {
                let p = m;
                while (p) { if (skipRoots.indexOf(p) !== -1) return true; p = p.parent; }
                return false;
            };
            built.group.traverse(c => {
                if (!c.isMesh || isUnderSkip(c)) return;
                if (typeof SharedGeo !== 'undefined' && (
                    c.geometry === SharedGeo.planetRingDisc || c.geometry === SharedGeo.auraRing ||
                    c.geometry === SharedGeo.golemLaserArc || c.geometry === SharedGeo.golemLaserEdge ||
                    c.geometry === SharedGeo.pyroRingPlane
                )) return;
                if (c.material && (c.material.wireframe || c.material.blending === THREE.AdditiveBlending || (c.material.transparent && c.material.opacity < 0.75))) return;
                const nm = c.name || ('part_' + entries.length);
                const q = nm.split('_')[0];
                const isLum = (q === 'glow') || (typeof UVAtlasMapper !== 'undefined' && UVAtlasMapper.isLuminousEnemyMaterial(c.material, parts));
                entries.push({ mesh: c, name: nm, quadrant: isLum ? 'glow' : ((q === 'head' || q === 'accent' || q === 'weapon') ? q : 'body'), luminous: isLum });
            });
        }

        root.updateMatrixWorld(true);
        return { root, entries, dummyMat };
    },

    exportOBJ(kind, id, opts = {}) {
        const outId = (kind === 'enemy' && id === 'boss' && opts.bossElement) ? `boss_${opts.bossElement}` : id;
        const prefix = kind === 'skin' ? 'skin' : (kind === 'prop' ? 'prop' : 'enemy');
        const baseFile = `${prefix}_${outId}`;
        const texName = opts.texName || `${prefix}_${outId}.png`;
        const mtlName = `${baseFile}.mtl`;

        const { root, entries, dummyMat } = this.buildExportGroup(kind, id, opts);
        const hasLuminous = entries.some(en => en.luminous);
        const objLines = [
            `# Into The Box - UV Atlas 3D Model (${baseFile})`,
            `mtllib ${mtlName}`,
            `usemtl atlas_material`,
            ''
        ];

        const mtlLines = [
            `# Into The Box - Material (${baseFile})`,
            `newmtl atlas_material`,
            `Ka 1.000 1.000 1.000`,
            `Kd 1.000 1.000 1.000`,
            `Ks 0.150 0.150 0.150`,
            `d 1.0`,
            `illum 2`,
            `map_Kd ${texName}`,
            ''
        ];
        if (hasLuminous) {
            mtlLines.push(
                `newmtl luminous_material`,
                `Ka 0.450 0.850 1.000`,
                `Kd 0.550 0.900 1.000`,
                `Ke 0.300 0.700 0.950`,
                `Ks 0.250 0.250 0.250`,
                `d 1.0`,
                `illum 2`,
                ''
            );
        }
        const mtlText = mtlLines.join('\n');

        let vOffset = 1;
        let vtOffset = 1;
        let vnOffset = 1;
        let totalVerts = 0;
        let totalTris = 0;
        let luminousCount = 0;
        const groups = [];

        const vTmp = new THREE.Vector3();
        const nTmp = new THREE.Vector3();
        const nMat = new THREE.Matrix3();

        for (let e = 0; e < entries.length; e++) {
            const entry = entries[e];
            const mesh = entry.mesh;
            const g = mesh.geometry;
            if (!g || !g.attributes || !g.attributes.position || g.attributes.position.count === 0 || g._isDeletedPart || mesh.visible === false) continue;
            const pos = g.attributes.position;
            const uv = g.attributes.uv;
            const nrm = g.attributes.normal;
            nMat.getNormalMatrix(mesh.matrixWorld);

            objLines.push(`o ${entry.name}`);
            objLines.push(`g ${entry.name}`);
            objLines.push(`usemtl ${entry.luminous ? 'luminous_material' : 'atlas_material'}`);

            const count = pos.count;
            for (let i = 0; i < count; i++) {
                vTmp.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
                objLines.push(`v ${vTmp.x.toFixed(5)} ${vTmp.y.toFixed(5)} ${vTmp.z.toFixed(5)}`);
            }
            for (let i = 0; i < count; i++) {
                const u = uv ? uv.getX(i) : 0;
                const v = uv ? uv.getY(i) : 0;
                objLines.push(`vt ${u.toFixed(6)} ${v.toFixed(6)}`);
            }
            for (let i = 0; i < count; i++) {
                if (nrm) {
                    nTmp.fromBufferAttribute(nrm, i).applyMatrix3(nMat).normalize();
                } else {
                    nTmp.set(0, 1, 0);
                }
                objLines.push(`vn ${nTmp.x.toFixed(5)} ${nTmp.y.toFixed(5)} ${nTmp.z.toFixed(5)}`);
            }

            const uvTris = [];
            const idx = g.index;
            if (idx) {
                for (let i = 0; i + 2 < idx.count; i += 3) {
                    const a = idx.getX(i), b = idx.getX(i + 1), c = idx.getX(i + 2);
                    objLines.push(`f ${vOffset + a}/${vtOffset + a}/${vnOffset + a} ${vOffset + b}/${vtOffset + b}/${vnOffset + b} ${vOffset + c}/${vtOffset + c}/${vnOffset + c}`);
                    if (uv) uvTris.push([uv.getX(a), uv.getY(a), uv.getX(b), uv.getY(b), uv.getX(c), uv.getY(c)]);
                    totalTris++;
                }
            } else {
                for (let i = 0; i + 2 < count; i += 3) {
                    const a = i, b = i + 1, c = i + 2;
                    objLines.push(`f ${vOffset + a}/${vtOffset + a}/${vnOffset + a} ${vOffset + b}/${vtOffset + b}/${vnOffset + b} ${vOffset + c}/${vtOffset + c}/${vnOffset + c}`);
                    if (uv) uvTris.push([uv.getX(a), uv.getY(a), uv.getX(b), uv.getY(b), uv.getX(c), uv.getY(c)]);
                    totalTris++;
                }
            }

            if (entry.luminous) luminousCount++;
            // Le parti glow_* dei nemici usano luminous_material (non mappate sulla PNG): restano nel .OBJ ma non sovrappongono la mappa UV 2D
            if (entry.quadrant !== 'glow') {
                groups.push({ name: entry.name, quadrant: entry.quadrant, luminous: !!entry.luminous, triangles: uvTris });
            }
            vOffset += count;
            vtOffset += count;
            vnOffset += count;
            totalVerts += count;
        }

        dummyMat.dispose();
        return {
            baseFile,
            mtlName,
            texName,
            objText: objLines.join('\n'),
            mtlText,
            groups,
            luminousCount,
            vertexCount: totalVerts,
            triangleCount: totalTris
        };
    },

    drawUVGuideCanvas(groups, size = 512, title = '') {
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        this.renderUVGuideToCtx(ctx, groups, size, title);
        return canvas;
    },

    renderUVGuideToCtx(ctx, groups, size = 512, title = '') {
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(0, 0, size, size);

        const isTotem = groups && groups.length > 0 && groups.some(g => g.name === 'shaft' || g.name === 'pedestal');
        const isEssencePod = !isTotem && groups && groups.length > 0 && groups.some(g => g.name === 'roots' || g.name === 'crust' || g.name === 'spire' || g.name === 'pip_0');
        const isProp = !isTotem && !isEssencePod && groups && groups.length > 0 && groups.every(g => g.quadrant === 'prop');
        const propName = isProp ? (groups[0] && groups[0].name) : '';
        const podHasRoots = isEssencePod && groups.some(g => g.name === 'roots');
        const podHasCrust = isEssencePod && groups.some(g => g.name === 'crust');
        const podHasSpire = isEssencePod && groups.some(g => g.name === 'spire');
        const qDefs = isTotem
            ? [
                { name: 'FUSTO TOTEM',       x: 0,        y: 0,        w: size / 2, h: size / 2, fill: 'rgba(56,189,248,0.10)',  stroke: '#38bdf8' },
                { name: 'CORONA / BRACIERE', x: size / 2, y: 0,        w: size / 2, h: size / 2, fill: 'rgba(244,114,182,0.10)', stroke: '#f472b6' },
                { name: 'PIEDISTALLO',       x: 0,        y: size / 2, w: size / 2, h: size / 2, fill: 'rgba(167,139,250,0.10)', stroke: '#a78bfa' },
                { name: 'FREGI / NUCLEO',    x: size / 2, y: size / 2, w: size / 2, h: size / 2, fill: 'rgba(52,211,153,0.10)',  stroke: '#34d399' }
            ]
            : (isEssencePod
                ? [
                    { name: podHasRoots ? 'RADICI / GUSCIO' : (podHasCrust ? 'CUPOLA MAGMA' : (podHasSpire ? 'GUGLIA CRISTALLO' : 'STRUTTURA')), x: 0,        y: 0,        w: size / 2, h: size / 2, fill: 'rgba(56,189,248,0.10)',  stroke: '#38bdf8' },
                    { name: podHasRoots ? 'BOZZOLO ESSENZA' : (podHasCrust ? 'BOLLE MAGMA'  : (podHasSpire ? 'SCHEGGE LATERALI' : 'NUCLEO')),    x: size / 2, y: 0,        w: size / 2, h: size / 2, fill: 'rgba(244,114,182,0.10)', stroke: '#f472b6' },
                    { name: podHasRoots ? 'BASE MUSCHIOSA'  : (podHasCrust ? 'CROSTA BASALTO' : (podHasSpire ? 'BASE ARDESIA'    : 'BASE')),      x: 0,        y: size / 2, w: size / 2, h: size / 2, fill: 'rgba(167,139,250,0.10)', stroke: '#a78bfa' },
                    { name: 'INDICATORI (PIPS)',                                                                                                   x: size / 2, y: size / 2, w: size / 2, h: size / 2, fill: 'rgba(52,211,153,0.10)',  stroke: '#34d399' }
                ]
                : (isProp
                ? (propName === 'crate'
                    ? [
                        { name: 'FACCIA LEGNO',     x: 0,           y: 0,           w: size * 0.74, h: size * 0.74, fill: 'rgba(250,204,21,0.08)',  stroke: '#facc15' },
                        { name: 'MONTANTI METALLO', x: size * 0.76, y: 0,           w: size * 0.24, h: size * 0.74, fill: 'rgba(56,189,248,0.10)',  stroke: '#38bdf8' },
                        { name: 'TRAVERSE METALLO', x: 0,           y: size * 0.76, w: size * 0.74, h: size * 0.24, fill: 'rgba(52,211,153,0.10)',  stroke: '#34d399' },
                        { name: 'ANGOLI',           x: size * 0.76, y: size * 0.76, w: size * 0.24, h: size * 0.24, fill: 'rgba(244,114,182,0.10)', stroke: '#f472b6' }
                    ]
                    : (propName && propName.startsWith('portal')
                        ? [
                            { name: 'ARCO PORTALE',   x: 0,           y: 0,           w: size,        h: size * 0.26, fill: 'rgba(167,139,250,0.10)', stroke: '#a78bfa' },
                            { name: 'PILASTRI',       x: 0,           y: size * 0.28, w: size * 0.48, h: size * 0.42, fill: 'rgba(56,189,248,0.10)',  stroke: '#38bdf8' },
                            { name: 'CAPITELLI',      x: size * 0.52, y: size * 0.28, w: size * 0.48, h: size * 0.42, fill: 'rgba(244,114,182,0.10)', stroke: '#f472b6' },
                            { name: 'PIEDISTALLO',    x: 0,           y: size * 0.72, w: size,        h: size * 0.28, fill: 'rgba(250,204,21,0.08)',  stroke: '#facc15' }
                        ]
                        : (propName === 'urn'
                            ? [
                                { name: 'CORPO ANFORA', x: 0,           y: 0,           w: size,        h: size * 0.82, fill: 'rgba(250,204,21,0.08)',  stroke: '#facc15' },
                                { name: 'MANICO SX',    x: 0,           y: size * 0.84, w: size * 0.49, h: size * 0.16, fill: 'rgba(56,189,248,0.10)',  stroke: '#38bdf8' },
                                { name: 'MANICO DX',    x: size * 0.51, y: size * 0.84, w: size * 0.49, h: size * 0.16, fill: 'rgba(52,211,153,0.10)',  stroke: '#34d399' }
                            ]
                            : (propName && propName.startsWith('obelisk')
                                ? [
                                    { name: 'CUSPIDE',        x: 0, y: 0,           w: size, h: size * 0.10, fill: 'rgba(244,114,182,0.10)', stroke: '#f472b6' },
                                    { name: 'COLLARE',        x: 0, y: size * 0.10, w: size, h: size * 0.05, fill: 'rgba(167,139,250,0.10)', stroke: '#a78bfa' },
                                    { name: 'FUSTO + RUNE',   x: 0, y: size * 0.15, w: size, h: size * 0.68, fill: 'rgba(56,189,248,0.10)',  stroke: '#38bdf8' },
                                    { name: 'BASE / ZOCCOLO', x: 0, y: size * 0.83, w: size, h: size * 0.17, fill: 'rgba(250,204,21,0.08)',  stroke: '#facc15' }
                                ]
                                : (propName && propName.startsWith('env_')
                                    ? [
                                        { name: 'MASSO PRINCIPALE', x: 0,        y: 0,        w: size,     h: size * 0.50, fill: 'rgba(56,189,248,0.10)',  stroke: '#38bdf8' },
                                        { name: 'ROCCIA SX',        x: 0,        y: size / 2, w: size / 2, h: size / 2,    fill: 'rgba(250,204,21,0.08)',  stroke: '#facc15' },
                                        { name: 'ROCCIA DX',        x: size / 2, y: size / 2, w: size / 2, h: size / 2,    fill: 'rgba(52,211,153,0.10)',  stroke: '#34d399' }
                                    ]
                                    : [
                                        { name: 'OGGETTO / PROP UV (0..1)', x: 0, y: 0, w: size, h: size, fill: 'rgba(250,204,21,0.08)', stroke: '#facc15' }
                                    ])))))
                : [
                    { name: 'CORPO (BODY)',    x: 0,        y: 0,        w: size / 2, h: size / 2, fill: 'rgba(56,189,248,0.10)',  stroke: '#38bdf8' },
                    { name: 'TESTA (HEAD)',    x: size / 2, y: 0,        w: size / 2, h: size / 2, fill: 'rgba(244,114,182,0.10)', stroke: '#f472b6' },
                    { name: 'ACCESSORI',       x: 0,        y: size / 2, w: size / 2, h: size / 2, fill: 'rgba(167,139,250,0.10)', stroke: '#a78bfa' },
                    { name: 'ARMA / ARTI',     x: size / 2, y: size / 2, w: size / 2, h: size / 2, fill: 'rgba(52,211,153,0.10)',  stroke: '#34d399' }
                ]));
        qDefs.forEach(q => {
            ctx.fillStyle = q.fill;
            ctx.fillRect(q.x, q.y, q.w, q.h);
            ctx.strokeStyle = q.stroke;
            ctx.lineWidth = 1.5;
            ctx.strokeRect(q.x + 1, q.y + 1, q.w - 2, q.h - 2);
        });

        // Griglia sottile
        ctx.strokeStyle = 'rgba(148,163,184,0.12)';
        ctx.lineWidth = 1;
        for (let step = size / 8; step < size; step += size / 8) {
            ctx.beginPath(); ctx.moveTo(step, 0); ctx.lineTo(step, size); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(0, step); ctx.lineTo(size, step); ctx.stroke();
        }

        const palette = ['#38bdf8', '#f472b6', '#facc15', '#34d399', '#a78bfa', '#fb923c', '#2dd4bf', '#f87171'];
        for (let gIdx = 0; gIdx < groups.length; gIdx++) {
            const grp = groups[gIdx];
            const isLum = !!grp.luminous;
            const col = isLum ? '#94a3b8' : palette[gIdx % palette.length];
            const tris = grp.triangles || [];
            ctx.save();
            ctx.fillStyle = isLum ? 'rgba(148,163,184,0.08)' : (col + '26');
            ctx.strokeStyle = isLum ? 'rgba(148,163,184,0.45)' : col;
            ctx.lineWidth = Math.max(0.8, size / 512);
            if (isLum && ctx.setLineDash) ctx.setLineDash([3, 3]);

            let minU = 1, maxU = 0, minV = 1, maxV = 0;
            for (let t = 0; t < tris.length; t++) {
                const tri = tris[t];
                const x0 = tri[0] * size, y0 = (1 - tri[1]) * size;
                const x1 = tri[2] * size, y1 = (1 - tri[3]) * size;
                const x2 = tri[4] * size, y2 = (1 - tri[5]) * size;
                for (let k = 0; k < 6; k += 2) {
                    if (tri[k] < minU) minU = tri[k];
                    if (tri[k] > maxU) maxU = tri[k];
                    if (tri[k + 1] < minV) minV = tri[k + 1];
                    if (tri[k + 1] > maxV) maxV = tri[k + 1];
                }
                ctx.beginPath();
                ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.lineTo(x2, y2);
                ctx.closePath();
                ctx.fill();
                ctx.stroke();
            }
            ctx.restore();

            if (tris.length > 0) {
                const lx = minU * size + 4;
                const ly = (1 - maxV) * size + 12;
                const labelTxt = isLum ? `${grp.name} [LUMINOSO]` : grp.name;
                ctx.font = `bold ${Math.max(9, Math.round(size * 0.019))}px monospace`;
                ctx.fillStyle = 'rgba(15,23,42,0.86)';
                const tw = ctx.measureText(labelTxt).width;
                ctx.fillRect(lx - 2, ly - 10, tw + 4, 13);
                ctx.fillStyle = isLum ? '#cbd5e1' : col;
                ctx.fillText(labelTxt, lx, ly);
            }
        }

        ctx.font = `bold ${Math.max(10, Math.round(size * 0.022))}px sans-serif`;
        qDefs.forEach(q => {
            ctx.fillStyle = q.stroke;
            ctx.fillText(q.name, q.x + 8, q.y + 18);
        });
        if (title) {
            ctx.fillStyle = 'rgba(255,255,255,0.75)';
            ctx.fillText(title, 8, size - 8);
        }
    },

    _triggerDownload(blob, filename) {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        setTimeout(() => { document.body.removeChild(a); URL.revokeObjectURL(url); }, 100);
    },

    downloadOBJ(kind, id, opts = {}) {
        const res = this.exportOBJ(kind, id, opts);
        this._triggerDownload(new Blob([res.objText], { type: 'text/plain;charset=utf-8' }), `${res.baseFile}.obj`);
        return res;
    },

    downloadMTL(kind, id, opts = {}) {
        const res = this.exportOBJ(kind, id, opts);
        this._triggerDownload(new Blob([res.mtlText], { type: 'text/plain;charset=utf-8' }), res.mtlName);
        return res;
    },

    downloadUVGuide(kind, id, opts = {}, size = 512) {
        const res = this.exportOBJ(kind, id, opts);
        const canvas = this.drawUVGuideCanvas(res.groups, size, res.baseFile);
        canvas.toBlob(blob => {
            if (blob) this._triggerDownload(blob, `uv_guide_${res.baseFile}.png`);
        }, 'image/png');
        return res;
    },

    parseAndConvertOBJ(objText, kind, id, opts = {}) {
        const { entries, dummyMat } = this.buildExportGroup(kind, id, opts);
        dummyMat.dispose();

        const entryMap = {};
        const knownNames = [];
        for (let i = 0; i < entries.length; i++) {
            entryMap[entries[i].name] = entries[i];
            knownNames.push(entries[i].name);
        }
        if (kind === 'skin') {
            ['headAccent', 'hatBand', 'accent', 'scarf', 'staff', 'body', 'head', 'halo', 'gem'].forEach(k => {
                if (knownNames.indexOf(k) === -1) knownNames.push(k);
            });
        }
        knownNames.sort((a, b) => b.length - a.length);

        const defaultFallback = kind === 'skin' ? 'body' : (entries[0] ? entries[0].name : 'body_00');
        const matchKnownName = (raw) => {
            if (!raw) return null;
            const low = raw.trim().toLowerCase();
            for (let i = 0; i < knownNames.length; i++) {
                if (low === knownNames[i].toLowerCase()) return knownNames[i];
            }
            for (let i = 0; i < knownNames.length; i++) {
                const kl = knownNames[i].toLowerCase();
                if (low.startsWith(kl + '_') || low.startsWith(kl + '.') || low.startsWith(kl + '-') || low.startsWith(kl + ' ')) {
                    return knownNames[i];
                }
            }
            const tokens = low.split(/[^a-z0-9]+/).filter(Boolean);
            for (let i = 0; i < knownNames.length; i++) {
                const kl = knownNames[i].toLowerCase();
                if (tokens.indexOf(kl) !== -1 || low.indexOf(kl) !== -1) return knownNames[i];
            }
            return null;
        };

        const verts = [];
        const uvs = [];
        const norms = [];
        const partRaw = {};
        const extraRaw = {};
        let curObj = '';
        let curGrp = '';

        const lines = String(objText || '').split(/\r?\n/);
        for (let li = 0; li < lines.length; li++) {
            const line = lines[li].trim();
            if (!line || line[0] === '#') continue;
            const parts = line.split(/\s+/);
            const tag = parts[0];
            if (tag === 'v' && parts.length >= 4) {
                verts.push([parseFloat(parts[1]) || 0, parseFloat(parts[2]) || 0, parseFloat(parts[3]) || 0]);
            } else if (tag === 'vt' && parts.length >= 3) {
                uvs.push([parseFloat(parts[1]) || 0, parseFloat(parts[2]) || 0]);
            } else if (tag === 'vn' && parts.length >= 4) {
                norms.push([parseFloat(parts[1]) || 0, parseFloat(parts[2]) || 0, parseFloat(parts[3]) || 0]);
            } else if (tag === 'o') {
                curObj = parts.slice(1).join(' ');
                curGrp = curObj;
            } else if (tag === 'g') {
                const gn = parts.slice(1).join(' ');
                if (gn && gn !== 'off' && gn !== '(null)') curGrp = gn;
            } else if (tag === 'f' && parts.length >= 4) {
                let matched = matchKnownName(curObj);
                if (!matched && curGrp && curGrp !== curObj) {
                    matched = matchKnownName(curGrp);
                }
                let bucket;
                if (matched) {
                    if (!partRaw[matched]) partRaw[matched] = { p: [], n: [], u: [], hasAllNormals: true };
                    bucket = partRaw[matched];
                } else if (kind === 'enemy') {
                    const extraKey = curObj || curGrp || defaultFallback;
                    if (!extraRaw[extraKey]) extraRaw[extraKey] = { p: [], n: [], u: [], hasAllNormals: true };
                    bucket = extraRaw[extraKey];
                } else {
                    if (!partRaw[defaultFallback]) partRaw[defaultFallback] = { p: [], n: [], u: [], hasAllNormals: true };
                    bucket = partRaw[defaultFallback];
                }

                const faceVerts = [];
                for (let k = 1; k < parts.length; k++) {
                    const segs = parts[k].split('/');
                    const viRaw = parseInt(segs[0], 10);
                    if (!Number.isFinite(viRaw) || viRaw === 0) continue;
                    const vi = viRaw > 0 ? (viRaw - 1) : (verts.length + viRaw);
                    const vtiRaw = segs.length > 1 && segs[1] !== '' ? parseInt(segs[1], 10) : 0;
                    const vti = vtiRaw > 0 ? (vtiRaw - 1) : (vtiRaw < 0 ? (uvs.length + vtiRaw) : -1);
                    const vniRaw = segs.length > 2 && segs[2] !== '' ? parseInt(segs[2], 10) : 0;
                    const vni = vniRaw > 0 ? (vniRaw - 1) : (vniRaw < 0 ? (norms.length + vniRaw) : -1);
                    faceVerts.push({ vi, vti, vni });
                }

                // Triangolazione a ventaglio (supporta triangoli, quad e N-gon)
                for (let k = 1; k + 1 < faceVerts.length; k++) {
                    const tri = [faceVerts[0], faceVerts[k], faceVerts[k + 1]];
                    for (let t = 0; t < 3; t++) {
                        const fv = tri[t];
                        const v = verts[fv.vi] || [0, 0, 0];
                        bucket.p.push(v[0], v[1], v[2]);
                        const uv = (fv.vti >= 0 && uvs[fv.vti]) ? uvs[fv.vti] : [0, 0];
                        bucket.u.push(uv[0], uv[1]);
                        if (fv.vni >= 0 && norms[fv.vni]) {
                            const n = norms[fv.vni];
                            bucket.n.push(n[0], n[1], n[2]);
                        } else {
                            bucket.hasAllNormals = false;
                            bucket.n.push(0, 1, 0);
                        }
                    }
                }
            }
        }

        const vTmp = new THREE.Vector3();
        if (kind === 'enemy') {
            const calcCentroid = (pArr) => {
                const n = Math.floor(pArr.length / 3);
                if (n <= 0) return { x: 0, y: 0, z: 0 };
                let sx = 0, sy = 0, sz = 0;
                for (let i = 0; i < n; i++) {
                    sx += pArr[i * 3];
                    sy += pArr[i * 3 + 1];
                    sz += pArr[i * 3 + 2];
                }
                return { x: sx / n, y: sy / n, z: sz / n };
            };
            const appendBucket = (dstName, src) => {
                if (!src || src.p.length < 9) return;
                if (!partRaw[dstName]) partRaw[dstName] = { p: [], n: [], u: [], hasAllNormals: true };
                const dst = partRaw[dstName];
                for (let i = 0; i < src.p.length; i++) dst.p.push(src.p[i]);
                for (let i = 0; i < src.n.length; i++) dst.n.push(src.n[i]);
                for (let i = 0; i < src.u.length; i++) dst.u.push(src.u[i]);
                if (!src.hasAllNormals) dst.hasAllNormals = false;
            };
            const cTmp = new THREE.Vector3();
            const entryMeta = [];
            for (let i = 0; i < entries.length; i++) {
                const e = entries[i];
                const g = e.mesh && e.mesh.geometry;
                if (g && g.attributes && g.attributes.position && g.attributes.position.count > 0) {
                    if (!g.boundingBox) g.computeBoundingBox();
                    g.boundingBox.getCenter(cTmp).applyMatrix4(e.mesh.matrixWorld);
                } else {
                    cTmp.setFromMatrixPosition(e.mesh.matrixWorld);
                }
                entryMeta.push({
                    entry: e,
                    name: e.name,
                    luminous: !!e.luminous,
                    prefix: e.name.split('_')[0],
                    wx: cTmp.x,
                    wy: cTmp.y,
                    wz: cTmp.z
                });
            }

            // Fire Demon: se weapon_08 nel .OBJ è uno spuntone dorsale centrale sulla schiena (non la spina di cageR),
            // staccalo da cageR così non ruota lateralmente quando la cassa toracica si apre
            if (id === 'fire_demon' && partRaw['weapon_08'] && partRaw['weapon_08'].p.length >= 9) {
                const c8 = calcCentroid(partRaw['weapon_08'].p);
                if (Math.abs(c8.x) < 2.5 && c8.z < -6.0) {
                    extraRaw['__dorsal_weapon_08'] = partRaw['weapon_08'];
                    delete partRaw['weapon_08'];
                }
            }

            const extraKeys = Object.keys(extraRaw);
            let dorsalHost = null;
            if (id === 'fire_demon') {
                let minZ = Infinity;
                for (let i = 0; i < entryMeta.length; i++) {
                    const em = entryMeta[i];
                    if (em.prefix === 'body' && !em.luminous && em.wz < minZ) {
                        minZ = em.wz;
                        dorsalHost = em.name;
                    }
                }
            }

            for (let ei = 0; ei < extraKeys.length; ei++) {
                const rawKey = extraKeys[ei];
                const bucket = extraRaw[rawKey];
                if (!bucket || bucket.p.length < 9) continue;

                const c = calcCentroid(bucket.p);
                if (id === 'fire_demon' && dorsalHost && Math.abs(c.x) < 2.5 && c.z < -6.0) {
                    appendBucket(dorsalHost, bucket);
                    continue;
                }

                const rawLow = rawKey.trim().toLowerCase();
                const wantLum = rawLow.indexOf('glow') === 0;
                const prefMatch = /^(body|head|accent|weapon|glow)_/.exec(rawLow);
                const rawPrefix = prefMatch ? prefMatch[1] : null;

                let chosenName = null;
                let bestUnfilledD2 = 3.5 * 3.5;
                for (let i = 0; i < entryMeta.length; i++) {
                    const em = entryMeta[i];
                    if (em.luminous !== wantLum || partRaw[em.name]) continue;
                    const dx = c.x - em.wx, dy = c.y - em.wy, dz = c.z - em.wz;
                    const d2 = dx * dx + dy * dy + dz * dz;
                    if (d2 < bestUnfilledD2) {
                        bestUnfilledD2 = d2;
                        chosenName = em.name;
                    }
                }

                if (!chosenName) {
                    let pool = entryMeta.filter(em => em.luminous === wantLum);
                    if (pool.length === 0) pool = entryMeta;

                    if (rawPrefix) {
                        const samePref = pool.filter(em => em.prefix === rawPrefix);
                        if (samePref.length > 0) {
                            let bestPref = null, bestPrefD2 = Infinity;
                            for (let i = 0; i < samePref.length; i++) {
                                const em = samePref[i];
                                const dx = c.x - em.wx, dy = c.y - em.wy, dz = c.z - em.wz;
                                const d2 = dx * dx + dy * dy + dz * dz;
                                if (d2 < bestPrefD2) { bestPrefD2 = d2; bestPref = em.name; }
                            }
                            if (bestPref && bestPrefD2 <= 18.0 * 18.0) chosenName = bestPref;
                        }
                    }

                    if (!chosenName) {
                        let bestD2 = Infinity;
                        for (let i = 0; i < pool.length; i++) {
                            const em = pool[i];
                            const dx = c.x - em.wx, dy = c.y - em.wy, dz = c.z - em.wz;
                            const d2 = dx * dx + dy * dy + dz * dz;
                            if (d2 < bestD2) { bestD2 = d2; chosenName = em.name; }
                        }
                    }
                }

                appendBucket(chosenName || defaultFallback, bucket);
            }
        }

        if (kind === 'skin' && partRaw.scarf && partRaw.scarf.p.length >= 9) {
            const srcScarf = partRaw.scarf;
            const keepScarf = { p: [], n: [], u: [], hasAllNormals: srcScarf.hasAllNormals };
            const headBandSplit = { p: [], n: [], u: [], hasAllNormals: srcScarf.hasAllNormals };
            for (let i = 0; i + 8 < srcScarf.p.length; i += 9) {
                const minY = Math.min(srcScarf.p[i + 1], srcScarf.p[i + 4], srcScarf.p[i + 7]);
                const dst = (minY >= 29.0) ? headBandSplit : keepScarf;
                for (let k = 0; k < 9; k++) {
                    dst.p.push(srcScarf.p[i + k]);
                    dst.n.push(srcScarf.n[i + k]);
                }
                const ui = (i / 9) * 6;
                for (let k = 0; k < 6; k++) dst.u.push(srcScarf.u[ui + k]);
            }
            if (headBandSplit.p.length >= 9) {
                if (!partRaw.hatBand) partRaw.hatBand = { p: [], n: [], u: [], hasAllNormals: srcScarf.hasAllNormals };
                const hb = partRaw.hatBand;
                for (let k = 0; k < headBandSplit.p.length; k++) hb.p.push(headBandSplit.p[k]);
                for (let k = 0; k < headBandSplit.n.length; k++) hb.n.push(headBandSplit.n[k]);
                for (let k = 0; k < headBandSplit.u.length; k++) hb.u.push(headBandSplit.u[k]);
                if (!headBandSplit.hasAllNormals) hb.hasAllNormals = false;
                if (keepScarf.p.length >= 9) partRaw.scarf = keepScarf;
                else delete partRaw.scarf;
            }
        }

        const out = {};
        const nTmp = new THREE.Vector3();
        const invMat = new THREE.Matrix4();
        const invNormMat = new THREE.Matrix3();
        const round5 = (x) => Math.round(x * 100000) / 100000;

        const partNames = Object.keys(partRaw);
        for (let pi = 0; pi < partNames.length; pi++) {
            const pName = partNames[pi];
            const raw = partRaw[pName];
            if (!raw || raw.p.length < 9) continue;

            const refEntry = entryMap[pName]
                || ((pName === 'hatBand' || pName === 'headAccent') ? entryMap['head'] : null)
                || ((pName === 'gem' || pName === 'halo') ? entryMap['staff'] : null)
                || entryMap[defaultFallback];
            let hasInv = false;
            if (refEntry && refEntry.mesh) {
                const det = refEntry.mesh.matrixWorld.determinant();
                if (Math.abs(det) > 1e-10) {
                    invMat.copy(refEntry.mesh.matrixWorld).invert();
                    invNormMat.getNormalMatrix(invMat);
                    hasInv = true;
                }
            }

            const count = raw.p.length / 3;
            const localP = new Array(raw.p.length);
            const localU = new Array(raw.u.length);
            const localN = new Array(raw.n.length);

            for (let i = 0; i < count; i++) {
                vTmp.set(raw.p[i * 3], raw.p[i * 3 + 1], raw.p[i * 3 + 2]);
                if (hasInv) vTmp.applyMatrix4(invMat);
                localP[i * 3]     = round5(vTmp.x);
                localP[i * 3 + 1] = round5(vTmp.y);
                localP[i * 3 + 2] = round5(vTmp.z);
                localU[i * 2]     = round5(raw.u[i * 2]);
                localU[i * 2 + 1] = round5(raw.u[i * 2 + 1]);

                if (raw.hasAllNormals) {
                    nTmp.set(raw.n[i * 3], raw.n[i * 3 + 1], raw.n[i * 3 + 2]);
                    if (hasInv) nTmp.applyMatrix3(invNormMat);
                    if (nTmp.lengthSq() > 1e-10) nTmp.normalize();
                    else nTmp.set(0, 1, 0);
                    localN[i * 3]     = round5(nTmp.x);
                    localN[i * 3 + 1] = round5(nTmp.y);
                    localN[i * 3 + 2] = round5(nTmp.z);
                }
            }

            if (!raw.hasAllNormals) {
                const tmpG = new THREE.BufferGeometry();
                tmpG.setAttribute('position', new THREE.Float32BufferAttribute(localP, 3));
                tmpG.computeVertexNormals();
                const gn = tmpG.attributes.normal;
                for (let i = 0; i < count; i++) {
                    localN[i * 3]     = round5(gn.getX(i));
                    localN[i * 3 + 1] = round5(gn.getY(i));
                    localN[i * 3 + 2] = round5(gn.getZ(i));
                }
                tmpG.dispose();
            }

            out[pName] = { p: localP, n: localN, u: localU };
        }
        return out;
    },

    serializeCustomModelsJS(modelsObj, texturesObj = null) {
        const cleanModels = {
            skins: (modelsObj && modelsObj.skins) ? modelsObj.skins : {},
            enemies: (modelsObj && modelsObj.enemies) ? modelsObj.enemies : {},
            props: (modelsObj && modelsObj.props) ? modelsObj.props : {}
        };
        const cleanTex = {
            skins: (texturesObj && texturesObj.skins) ? texturesObj.skins : {},
            enemies: (texturesObj && texturesObj.enemies) ? texturesObj.enemies : {},
            props: (texturesObj && texturesObj.props) ? texturesObj.props : {}
        };
        return [
            '// Registro modelli 3D (.OBJ) e skin/texture (.PNG) personalizzati esportati da Blender / editor',
            '// Generato automaticamente da modelli_3d_uv/converti_obj_in_js.js o www/uv_exporter.html',
            'window.CUSTOM_MODELS = ' + JSON.stringify(cleanModels) + ';',
            'window.CUSTOM_MODEL_TEXTURES = ' + JSON.stringify(cleanTex) + ';',
            ''
        ].join('\n');
    }
};
if (typeof window !== 'undefined') window.ModelUVExporter = ModelUVExporter;

const PlayerGeometryBuilder = {
    cache: {},

    part(geo, sx, sy, sz, px, py, pz, rx = 0, ry = 0, rz = 0) {
        let g = (geo._uvKind && geo.index) ? geo.toNonIndexed() : geo.clone();
        if (geo._uvKind && typeof UVAtlasMapper !== 'undefined') {
            g.clearGroups();
            UVAtlasMapper.unwrapPrimitive(g, geo._uvKind, UVAtlasMapper.UNIT_RECT, true);
        }
        g.scale(sx, sy, sz);
        if (rx) g.rotateX(rx);
        if (ry) g.rotateY(ry);
        if (rz) g.rotateZ(rz);
        g.translate(px, py, pz);
        return g;
    },

    _prims: null,
    getPrimitives() {
        if (!this._prims) {
            const hiPoly = (typeof isTouchDevice !== 'undefined') ? !isTouchDevice : true;
            this._prims = {
                robeFrustum: new THREE.CylinderGeometry(3.8, 12.2, 1, hiPoly ? 16 : 8, hiPoly ? 2 : 1),
                robeHex: new THREE.CylinderGeometry(3.8, 12.4, 1, 6, hiPoly ? 2 : 1),
                robePyramid: new THREE.CylinderGeometry(3.8, 13.0, 1, 4, hiPoly ? 2 : 1),
                robeVoid: new THREE.CylinderGeometry(5.6, 8.0, 1, hiPoly ? 12 : 6, hiPoly ? 2 : 1),
                cone4: new THREE.ConeGeometry(1, 1, 4),
                octa: new THREE.OctahedronGeometry(1, 0),
                dodeca: new THREE.DodecahedronGeometry(1, 0),
                quad: new THREE.PlaneGeometry(1, 1)
            };
            this._prims.robeFrustum._uvKind = 'cylinder';
            this._prims.robeHex._uvKind = 'cylinder';
            this._prims.robePyramid._uvKind = 'cylinder';
            this._prims.robeVoid._uvKind = 'cylinder';
            this._prims.cone4._uvKind = 'cone';
            this._prims.octa._uvKind = 'poly';
            this._prims.dodeca._uvKind = 'poly';
            // quad resta intenzionalmente senza _uvKind per non alterare le particelle GPU auraParts
        }
        return this._prims;
    },

    getWeaponGemOffset(skinId) {
        if (skinId === 'cyber_phantom') return { y: 1.2, z: 22.5 };
        if (skinId === 'void_walker') return { y: 14.0, z: 0.0 };
        return { y: 28.0, z: 0.0 };
    },

    getRestPose(skinId) {
        switch (skinId) {
            case 'dark_mage':          return { rx: 0.10, ry: 0.0, rz: 0.0 };
            case 'astral_arcanist':    return { rx: 0.10, ry: 0.0, rz: 0.0 };
            case 'emerald_warden':     return { rx: 0.44, ry: 0.0, rz: 0.0 };
            case 'crimson_inquisitor': return { rx: 0.36, ry: 0.0, rz: 0.0 };
            case 'void_walker':        return { rx: 0.18, ry: 0.0, rz: 0.0 };
            case 'solar_archon':       return { rx: 0.40, ry: 0.0, rz: 0.0 };
            case 'cyber_phantom':      return { rx: 0.0,  ry: 0.0, rz: 0.0 };
            default:                   return { rx: 0.10, ry: 0.0, rz: 0.0 };
        }
    },

    merge(list, quadrantRect = null, preferPrimary = true) {
        if (!list || list.length === 0) return null;
        const nonIndexed = [];
        const subRects = (quadrantRect && typeof UVAtlasMapper !== 'undefined')
            ? UVAtlasMapper.packSubRects(quadrantRect, list.length, preferPrimary)
            : null;
        for (let i = 0; i < list.length; i++) {
            let g = list[i].index ? list[i].toNonIndexed() : list[i];
            g.clearGroups();
            if (subRects && subRects[i]) {
                UVAtlasMapper.remapGeometryUVs(g, subRects[i]);
            }
            nonIndexed.push(g);
            if (g !== list[i]) list[i].dispose();
        }
        let merged = THREE.BufferGeometryUtils.mergeBufferGeometries(nonIndexed, false);
        merged.computeVertexNormals();
        for (let i = 0; i < nonIndexed.length; i++) nonIndexed[i].dispose();
        return merged;
    },

    getCenterOffset(geo) {
        if (!geo) return { x: 0, y: 0, z: 0 };
        if (!geo.boundingBox) geo.computeBoundingBox();
        const c = new THREE.Vector3();
        geo.boundingBox.getCenter(c);
        return { x: c.x, y: c.y, z: c.z };
    },

    getCenteredPart(geo) {
        if (!geo || !geo.attributes || !geo.attributes.position || geo.attributes.position.count === 0) {
            return { geo, offset: { x: 0, y: 0, z: 0 } };
        }
        if (geo._centeredData) return geo._centeredData;
        const c = this.getCenterOffset(geo);
        if (Math.abs(c.x) <= 1e-4 && Math.abs(c.y) <= 1e-4 && Math.abs(c.z) <= 1e-4) {
            geo._centeredData = { geo, offset: { x: 0, y: 0, z: 0 } };
            return geo._centeredData;
        }
        const cloned = geo.clone();
        cloned.translate(-c.x, -c.y, -c.z);
        cloned.computeBoundingBox();
        cloned.computeBoundingSphere();
        cloned._isGlobalCached = true;
        if (typeof SharedGeoSet !== 'undefined') SharedGeoSet.add(cloned);
        geo._centeredData = { geo: cloned, offset: c };
        return geo._centeredData;
    },

    getGeometries(skinId) {
        if (this.cache[skinId]) return this.cache[skinId];

        const prims = this.getPrimitives();
        const robeFrustum = prims.robeFrustum;
        const robeHex = prims.robeHex;
        const robePyramid = prims.robePyramid;
        const cone = SharedGeo.cone;
        const cone4 = prims.cone4;
        const octa = prims.octa;
        const cyl = SharedGeo.cylinder;
        const box = SharedGeo.box;
        const sphere = SharedGeo.sphere;
        const icosa = SharedGeo.icosahedron;
        const dodeca = prims.dodeca;
        const torus = SharedGeo.torus;

        let bodyParts = [this.part(robeFrustum, 1, 24, 1, 0, 0, 0)];
        let headParts = [this.part(sphere, 6, 6, 6, 0, 0, 0)];
        let scarfParts = [this.part(torus, 6.4, 6.4, 2.3, 0, 0, 0, Math.PI / 2, 0, 0)];
        let staffParts = [this.part(cyl, 2, 35, 2, 0, 10, 0)];
        let gemParts = [this.part(icosa, 4, 4, 4, 0, 0, 0)];
        let haloParts = [this.part(torus, 5, 5, 5, 0, 0, 0, Math.PI / 2, 0, 0)];
        let accentParts = [];
        let headAccentParts = [];
        let hatBandParts = [];

        const robeVoid = prims.robeVoid;
        if (skinId === 'dark_mage') {
            // COMUNE 1: Mago Oscuro — Mantellina a spalle, sciarpa con coda svolazzante e cappello stregonesco piegato con tesa e fascia
            bodyParts = [
                this.part(robeFrustum, 1, 24, 1, 0, 0, 0),
                this.part(cone, 8.8, 5.2, 8.6, 0, 9.2, -0.3)
            ];
            headParts = [
                this.part(sphere, 5.8, 5.8, 5.8, 0, 0, 0)
            ];
            scarfParts = [
                this.part(torus, 6.4, 6.4, 2.3, 0, 0, 0, Math.PI / 2, 0, 0),
                this.part(box, 3.8, 1.4, 7.6, -1.6, -1.8, -5.6, -0.42, -0.18, 0.14)
            ];
            hatBandParts = [
                this.part(torus, 5.8, 5.8, 1.6, 0, 4.0, -0.2, Math.PI / 2 - 0.14, 0, 0)
            ];
            headAccentParts = [
                this.part(cyl, 9.4, 1.1, 9.4, 0, 3.4, -0.1, -0.10, 0, 0),
                this.part(cone, 6.2, 9.2, 6.2, 0, 8.0, -0.8, -0.24, 0, 0),
                this.part(cone, 3.0, 6.2, 3.0, 0.4, 13.0, -2.6, -0.78, 0, -0.14)
            ];
            staffParts = [
                this.part(cyl, 1.85, 35, 1.85, 0, 10, 0),
                this.part(octa, 3.2, 2.5, 3.2, 0, 23.0, 0),
                this.part(cyl, 2.2, 2.6, 2.2, 0, -6.2, 0)
            ];
            gemParts = [this.part(icosa, 4.2, 4.2, 4.2, 0, 0, 0)];
            haloParts = [this.part(torus, 5.5, 5.5, 4.5, 0, 0, 0, Math.PI / 2, 0, 0)];
        }
        else if (skinId === 'astral_arcanist') {
            // COMUNE 2: Arcanista Astrale — Veste esagonale con mantellina celeste, doppio nastro sciarpa e cappello da astronomo a tesa larga
            bodyParts = [
                this.part(robeHex, 1, 24, 1, 0, 0, 0),
                this.part(cone, 9.2, 4.8, 9.2, 0, 9.4, -0.2)
            ];
            headParts = [
                this.part(sphere, 5.8, 5.8, 5.8, 0, 0, 0)
            ];
            scarfParts = [
                this.part(torus, 6.4, 6.4, 2.3, 0, 0, 0, Math.PI / 2, 0, 0),
                this.part(box, 2.4, 1.0, 8.0, -2.2, -1.6, -5.8, -0.38, -0.22, 0.12),
                this.part(box, 2.4, 1.0, 7.2, 2.0, -1.8, -5.4, -0.44, 0.22, -0.12)
            ];
            hatBandParts = [
                this.part(torus, 5.6, 5.6, 1.8, 0, 4.1, -0.2, Math.PI / 2 - 0.12, 0, 0)
            ];
            headAccentParts = [
                this.part(cyl, 11.8, 1.2, 11.8, 0, 3.7, 0, -0.06, 0, 0),
                this.part(cone, 5.9, 10.5, 5.9, 0, 9.2, -0.9, -0.18, 0, 0),
                this.part(cone, 2.6, 6.4, 2.6, -0.5, 14.8, -2.5, -0.68, 0, 0.18)
            ];
            staffParts = [
                this.part(cyl, 1.85, 35, 1.85, 0, 10, 0),
                this.part(torus, 3.8, 3.8, 1.8, 0, 23.6, 0, 0, 0, 0),
                this.part(octa, 2.4, 2.2, 2.4, 0, -6.4, 0)
            ];
            gemParts = [
                this.part(cone4, 4.0, 7.2, 4.0, 0, 3.6, 0),
                this.part(cone4, 4.0, 7.2, 4.0, 0, -3.6, 0, Math.PI, 0, 0)
            ];
            haloParts = [
                this.part(torus, 6.2, 6.2, 4.8, 0, 0, 0, Math.PI / 4, 0, 0),
                this.part(torus, 6.2, 6.2, 4.8, 0, 0, 0, -Math.PI / 4, 0, 0)
            ];
        }
        else if (skinId === 'emerald_warden') {
            // COMUNE 3: Custode Silvano — Spallacci muschiosi ben raccordati, corna di cervo ramificate e bastone druidico nodoso
            bodyParts = [
                this.part(robeFrustum, 1, 24, 1, 0, 0, 0),
                this.part(dodeca, 4.8, 3.5, 4.6, -8.4, 8.6, 0, 0, 0, 0.22),
                this.part(dodeca, 4.8, 3.5, 4.6, 8.4, 8.6, 0, 0, 0, -0.22)
            ];
            headParts = [
                this.part(sphere, 6.0, 6.0, 6.0, 0, 0, 0),
                this.part(cone4, 1.6, 12.2, 1.6, -5.6, 7.4, -0.2, -0.10, 0, 0.56),
                this.part(cone4, 1.15, 7.8, 1.15, -9.0, 11.0, 0.7, 0.22, 0, 0.16),
                this.part(cone4, 0.9, 5.2, 0.9, -4.4, 11.4, 0.6, 0.20, 0, -0.22),
                this.part(cone4, 1.6, 12.2, 1.6, 5.6, 7.4, -0.2, -0.10, 0, -0.56),
                this.part(cone4, 1.15, 7.8, 1.15, 9.0, 11.0, 0.7, 0.22, 0, -0.16),
                this.part(cone4, 0.9, 5.2, 0.9, 4.4, 11.4, 0.6, 0.20, 0, 0.22)
            ];
            scarfParts = [
                this.part(torus, 6.4, 6.4, 2.4, 0, 0, 0, Math.PI / 2, 0, 0),
                this.part(cone4, 4.4, 6.5, 2.2, 0, -2.8, -5.6, -0.45, 0, 0)
            ];
            headAccentParts = [
                this.part(octa, 1.8, 3.4, 1.4, 0, 2.8, 5.6)
            ];
            staffParts = [
                this.part(cyl, 2.0, 34, 2.0, 0, 9.5, 0),
                this.part(cone4, 1.5, 6.5, 1.5, -2.4, 24.5, 0, 0, 0, 0.52),
                this.part(cone4, 1.5, 6.5, 1.5, 2.4, 24.5, 0, 0, 0, -0.52)
            ];
            gemParts = [this.part(cone4, 3.5, 18.5, 2.6, 0, 6.5, 0)];
            haloParts = [this.part(box, 5.8, 1.8, 3.4, 0, -2.5, 0)];
        }
        else if (skinId === 'crimson_inquisitor') {
            // RARA: Inquisitore Cremisi — Grande elmo da cavaliere con visiera a croce luminosa, spallacci appuntiti e alabarda
            bodyParts = [
                this.part(robeHex, 1, 24, 1, 0, 0, 0),
                this.part(cone4, 4.8, 9.0, 4.8, -9.6, 9.0, 0, 0, Math.PI / 4, 0.56),
                this.part(cone4, 4.8, 9.0, 4.8, 9.6, 9.0, 0, 0, Math.PI / 4, -0.56)
            ];
            headParts = [
                this.part(cyl, 5.8, 7.6, 5.8, 0, 0.5, 0),
                this.part(cone, 5.9, 3.0, 5.9, 0, 5.6, 0),
                this.part(cone, 2.2, 14.5, 2.2, -6.5, 8.4, -0.8, 0.24, 0, 0.56),
                this.part(cone, 2.2, 14.5, 2.2, 6.5, 8.4, -0.8, 0.24, 0, -0.56)
            ];
            scarfParts = [
                this.part(torus, 6.6, 6.6, 2.4, 0, 0, 0, Math.PI / 2, 0, 0),
                this.part(box, 5.6, 1.2, 7.8, 0, -2.0, -5.8, -0.40, 0, 0)
            ];
            headAccentParts = [
                this.part(box, 7.6, 1.5, 2.2, 0, 1.0, 4.9),
                this.part(box, 1.6, 5.2, 2.2, 0, -0.2, 4.9)
            ];
            staffParts = [
                this.part(cyl, 2.0, 38, 2.0, 0, 11, 0),
                this.part(box, 3.8, 4.4, 5.2, 0, 27.6, 0),
                this.part(cone4, 1.8, 5.2, 1.8, 0, -9.6, 0, Math.PI, 0, 0)
            ];
            gemParts = [this.part(cone4, 2.8, 20.5, 1.6, 0, 0.4, 10.2, Math.PI / 2 + 0.24, 0, 0)];
            haloParts = [this.part(box, 4.2, 1.6, 5.4, 0, 0, 0)];
        }
        else if (skinId === 'void_walker') {
            // EPICA: Viandante del Vuoto — Mantello levitante rastremato, testa cristallina, aureola del vuoto e frammenti orbitanti
            bodyParts = [
                this.part(robeVoid, 1.08, 21.5, 1.08, 0, 1.8, 0),
                this.part(cone4, 5.8, 7.5, 5.8, 0, -10.8, 0, Math.PI, Math.PI / 4, 0),
                this.part(cone4, 3.4, 9.2, 3.4, -10.4, 9.6, 0, 0, 0, 0.28),
                this.part(cone4, 3.4, 9.2, 3.4, 10.4, 9.6, 0, 0, 0, -0.28)
            ];
            headParts = [this.part(icosa, 6.0, 7.2, 6.0, 0, 0.5, 0)];
            headAccentParts = [
                this.part(torus, 4.8, 4.8, 1.6, 0, 7.8, 0, Math.PI / 2 - 0.16, 0, 0),
                this.part(octa, 1.5, 2.6, 1.2, 0, 1.0, 5.8)
            ];
            for (let i = 0; i < 3; i++) {
                let a = (i * Math.PI * 2) / 3;
                accentParts.push(this.part(icosa, 2.8, 5.4, 2.8, Math.cos(a) * 15.8, 6.2, Math.sin(a) * 15.8));
            }
            staffParts = [
                this.part(cyl, 2.0, 16, 2.0, 0, 14, 0, 0.45, 0, 0),
                this.part(octa, 3.6, 3.2, 3.6, 0, 14, 0, 0.45, 0, 0)
            ];
            gemParts = [this.part(cone4, 3.2, 17.0, 2.2, 0, 13.8, 6.6, 0.45, 0, 0)];
            haloParts = [this.part(cone4, 3.2, 17.0, 2.2, 0, -13.8, -6.6, Math.PI + 0.45, 0, 0)];
        }
        else if (skinId === 'solar_archon') {
            // LEGGENDARIA 1: Arconte Solare — Spallacci dorati, corona raggiante a 5 punte, ali di luce e tridente solare
            bodyParts = [
                this.part(robeHex, 1.02, 24, 1.02, 0, 0, 0),
                this.part(box, 5.4, 3.0, 5.0, -9.4, 9.2, 0, 0, 0, 0.30),
                this.part(box, 5.4, 3.0, 5.0, 9.4, 9.2, 0, 0, 0, -0.30)
            ];
            headAccentParts = [
                this.part(box, 6.6, 1.3, 1.8, 0, 0.8, 5.2),
                this.part(torus, 4.9, 4.9, 1.6, 0, 7.6, 0, Math.PI / 2, 0, 0),
                this.part(cone4, 1.35, 7.2, 1.0, 0, 9.0, 3.4, 0.22, 0, 0),
                this.part(cone4, 1.05, 5.8, 1.0, -4.0, 7.8, 2.5, 0.20, 0, 0.46),
                this.part(cone4, 1.05, 5.8, 1.0, 4.0, 7.8, 2.5, 0.20, 0, -0.46),
                this.part(cone4, 0.90, 4.6, 0.9, -5.6, 6.6, -0.6, -0.10, 0, 0.78),
                this.part(cone4, 0.90, 4.6, 0.9, 5.6, 6.6, -0.6, -0.10, 0, -0.78)
            ];
            accentParts = [
                this.part(cone4, 2.8, 21.5, 1.0, -14.2, 13.4, -5.5, -0.15, 0, 0.75),
                this.part(cone4, 2.8, 21.5, 1.0, 14.2, 13.4, -5.5, -0.15, 0, -0.75),
                this.part(cone4, 2.3, 15.8, 1.0, -12.8, 6.0, -5.5, -0.10, 0, 1.25),
                this.part(cone4, 2.3, 15.8, 1.0, 12.8, 6.0, -5.5, -0.10, 0, -1.25)
            ];
            staffParts = [
                this.part(cyl, 2.0, 36, 2.0, 0, 10, 0),
                this.part(box, 14.4, 2.3, 2.5, 0, 26.5, 0),
                this.part(octa, 2.4, 2.8, 2.4, 0, -8.2, 0)
            ];
            gemParts = [this.part(cone4, 2.7, 17.5, 2.6, 0, 6.6, 0)];
            haloParts = [
                this.part(cone4, 2.0, 13.8, 2.0, -6.0, 4.6, 0),
                this.part(cone4, 2.0, 13.8, 2.0, 6.0, 4.6, 0)
            ];
        }
        else if (skinId === 'cyber_phantom') {
            // LEGGENDARIA 2: Spettro Cibernetico — Cappotto stealth piramidale, kasa ronin con anello neon, ali olografiche e rail-rifle
            bodyParts = [
                this.part(robePyramid, 1, 24, 1, 0, 0, 0, 0, Math.PI / 4, 0),
                this.part(box, 4.4, 7.6, 6.4, -9.4, 8.6, -1.8, 0.25, 0, 0.22),
                this.part(box, 4.4, 7.6, 6.4, 9.4, 8.6, -1.8, 0.25, 0, -0.22)
            ];
            headParts = [
                this.part(box, 5.8, 5.8, 5.8, 0, 0, 0),
                this.part(cone, 12.6, 3.8, 12.6, 0, 4.8, 0)
            ];
            headAccentParts = [
                this.part(box, 7.8, 1.8, 2.8, 0, 0.5, 4.2),
                this.part(torus, 7.4, 7.4, 1.5, 0, 3.6, 0, Math.PI / 2, 0, 0)
            ];
            accentParts = [
                this.part(box, 14.8, 1.9, 1.0, -13.2, 12.0, -5.8, 0, 0, -0.45),
                this.part(box, 14.8, 1.9, 1.0, 13.2, 12.0, -5.8, 0, 0, 0.45),
                this.part(box, 12.2, 1.6, 1.0, -11.5, 5.0, -5.8, 0, 0, 0.45),
                this.part(box, 12.2, 1.6, 1.0, 11.5, 5.0, -5.8, 0, 0, -0.45)
            ];
            staffParts = [
                this.part(box, 3.2, 4.8, 13.4, 0, 0.5, -2.0),
                this.part(box, 2.4, 3.0, 18.6, 0, 1.2, 13.2),
                this.part(box, 2.0, 4.2, 3.2, 0, -2.2, 2.0, 0.28, 0, 0)
            ];
            gemParts = [this.part(box, 1.4, 1.3, 19.2, 0, 1.2, -9.0)];
            haloParts = [this.part(box, 2.6, 2.3, 2.5, 0, 0, 0)];
        }

        let auraParts = [];
        let moteCount = (skinId === 'crimson_inquisitor') ? 8 : (skinId === 'void_walker' ? 12 : ((skinId === 'solar_archon' || skinId === 'cyber_phantom') ? 16 : 0));
        if (moteCount > 0) {
            const quad = new THREE.PlaneGeometry(1, 1);
            for (let i = 0; i < moteCount; i++) {
                // position.xy contiene i vertici del quad (-0.5..0.5), position.z memorizza l'indice 'i' della particella
                auraParts.push(this.part(quad, 1, 1, 1, 0, 0, i));
            }
        }

        const useExternalModels = (typeof window !== 'undefined' && window.USE_EXTERNAL_CUSTOM_MODELS !== false);
        const customSkin = (useExternalModels && window.CUSTOM_MODELS && window.CUSTOM_MODELS.skins)
            ? window.CUSTOM_MODELS.skins[skinId]
            : null;
        const pickPart = (key, partsList, slotRect, preferPrimary, optional = false) => {
            if (customSkin && typeof UVAtlasMapper !== 'undefined') {
                if (customSkin[key] && customSkin[key].p && customSkin[key].p.length >= 9) {
                    return UVAtlasMapper.decodeCustomGeo(customSkin[key]);
                }
                // Parte eliminata dall'utente in Blender nel file .OBJ: non ripristinare la geometria predefinita
                return optional ? null : UVAtlasMapper.decodeCustomGeo(null);
            }
            return this.merge(partsList, slotRect, preferPrimary);
        };

        const result = {
            body: pickPart('body', bodyParts, UVAtlasMapper.PLAYER_SLOTS.body, true, false),
            head: pickPart('head', headParts, UVAtlasMapper.PLAYER_SLOTS.head, true, false),
            scarf: pickPart('scarf', scarfParts, UVAtlasMapper.PLAYER_SLOTS.scarf, false, false),
            accent: pickPart('accent', accentParts, UVAtlasMapper.PLAYER_SLOTS.accent, false, true),
            headAccent: pickPart('headAccent', headAccentParts, UVAtlasMapper.PLAYER_SLOTS.headAccent, headAccentParts.length > 2, true),
            hatBand: pickPart('hatBand', hatBandParts, UVAtlasMapper.PLAYER_SLOTS.hatBand, false, true),
            staff: pickPart('staff', staffParts, UVAtlasMapper.PLAYER_SLOTS.staff, true, false),
            gem: pickPart('gem', gemParts, UVAtlasMapper.PLAYER_SLOTS.gem, false, false),
            halo: pickPart('halo', haloParts, UVAtlasMapper.PLAYER_SLOTS.halo, false, false),
            aura: this.merge(auraParts)
        };
        this.cache[skinId] = result;
        return result;
    }
};

const SkinSystem = {
    skins: [
        {
            id: 'dark_mage', name: getText('skins.items.dark_mage.name', null, 'Mago Oscuro'), rarity: 'common', cost: 0,
            passive: getText('skins.items.dark_mage.passive', null, 'Overdrive dura +2s'),
            colors: { body: 0x231f33, head: 0xd6d3d1, scarf: 0x991b1b, staff: 0x4b4859 },
            svg: '<polygon points="20,10 31,34 9,34" fill="#231f33"/><polygon points="20,3 27,13 13,13" fill="#3b3354"/><circle cx="20" cy="11.5" r="4.2" fill="#d6d3d1"/><rect x="16.5" y="10.5" width="2.4" height="1.3" fill="#ffdd33"/><rect x="21.1" y="10.5" width="2.4" height="1.3" fill="#ffdd33"/><rect x="12" y="14.5" width="16" height="3.2" rx="1.5" fill="#991b1b"/><polygon points="20,24 22.5,17.5 17.5,17.5" fill="#991b1b"/>'
        },
        {
            id: 'astral_arcanist', name: getText('skins.items.astral_arcanist.name', null, 'Arcanista Astrale'), rarity: 'common', cost: 2,
            passive: getText('skins.items.astral_arcanist.passive', null, '+15% ricarica Ultimate da tutte le fonti'),
            colors: { body: 0x1e293b, head: 0xdbeafe, scarf: 0x0284c7, staff: 0x64748b },
            svg: '<circle cx="20" cy="21" r="10.5" fill="none" stroke="#38bdf8" stroke-width="1.5" stroke-dasharray="3 2"/><polygon points="20,11 30,34 10,34" fill="#1e293b"/><polygon points="20,1.5 25.5,11 14.5,11" fill="#dbeafe"/><ellipse cx="20" cy="11" rx="10.5" ry="2.2" fill="#dbeafe"/><polygon points="20,5 21.8,8 18.2,8" fill="#ffdd33"/><rect x="11" y="14" width="18" height="3" rx="1.5" fill="#0284c7"/>'
        },
        {
            id: 'emerald_warden', name: getText('skins.items.emerald_warden.name', null, 'Custode Silvano'), rarity: 'common', cost: 4,
            passive: getText('skins.items.emerald_warden.passive', null, '+50% velocità prosciugamento e +3s bonus Obelischi'),
            colors: { body: 0x1b3626, head: 0xd1fae5, scarf: 0xb45309, staff: 0x5c3a21 },
            svg: '<path d="M7,3 L14,11 M11,2 L13,7 M33,3 L26,11 M29,2 L27,7" stroke="#d1fae5" stroke-width="2.3" stroke-linecap="round"/><polygon points="20,10 30,34 10,34" fill="#1b3626"/><polygon points="7,17 14,15 12,22" fill="#244732"/><polygon points="33,17 26,15 28,22" fill="#244732"/><circle cx="20" cy="11" r="4.5" fill="#d1fae5"/><polygon points="20,7.5 21.6,10.2 20,12 18.4,10.2" fill="#34d399"/><rect x="13" y="14" width="14" height="3" rx="1.5" fill="#b45309"/>'
        },
        {
            id: 'crimson_inquisitor', name: getText('skins.items.crimson_inquisitor.name', null, 'Inquisitore Cremisi'), rarity: 'rare', cost: 8,
            passive: getText('skins.items.crimson_inquisitor.passive', null, 'Ogni 10 kill: +1 Moneta e cura 1% HP'),
            colors: { body: 0x3b1216, head: 0xa1a1aa, scarf: 0x991b1b, staff: 0x27272a },
            svg: '<polygon points="7,2 16,12 11,12" fill="#a1a1aa"/><polygon points="33,2 24,12 29,12" fill="#a1a1aa"/><polygon points="20,10 31,34 9,34" fill="#3b1216"/><polygon points="6,18 14,14 12,22" fill="#7f1d1d"/><polygon points="34,18 26,14 28,22" fill="#7f1d1d"/><rect x="15.2" y="6.5" width="9.6" height="9" rx="2" fill="#a1a1aa"/><rect x="16" y="9.2" width="8" height="1.8" fill="#ffdd33"/><rect x="19.1" y="8.2" width="1.8" height="5.2" fill="#ffdd33"/><rect x="13" y="14.5" width="14" height="3" rx="1.5" fill="#991b1b"/>'
        },
        {
            id: 'void_walker', name: getText('skins.items.void_walker.name', null, 'Viandante del Vuoto'), rarity: 'epic', cost: 14,
            passive: getText('skins.items.void_walker.passive', null, 'Volo: ignora acqua, lava e ghiaccio'),
            colors: { body: 0x27173a, head: 0xc084fc, scarf: 0x6b21a8, staff: 0x3b0764 },
            svg: '<polygon points="11,14 29,14 24,31 20,36 16,31" fill="#27173a"/><polygon points="7,13 14,16 11,22" fill="#4c1d95"/><polygon points="33,13 26,16 29,22" fill="#4c1d95"/><polygon points="20,4.5 25,10.5 20,16 15,10.5" fill="#c084fc"/><ellipse cx="20" cy="4" rx="4.8" ry="1.4" fill="none" stroke="#ffdd33" stroke-width="1.6"/><polygon points="6,20 8,16 10,20 8,24" fill="#ffdd33"/><polygon points="30,20 32,16 34,20 32,24" fill="#ffdd33"/>'
        },
        {
            id: 'solar_archon', name: getText('skins.items.solar_archon.name', null, 'Arconte Solare'), rarity: 'legendary', cost: 22,
            passive: getText('skins.items.solar_archon.passive', null, 'Brucia i nemici (100% Danno Base in 5s)'),
            colors: { body: 0x422810, head: 0xfef3c7, scarf: 0xd97706, staff: 0xb45309 },
            svg: '<polygon points="2,10 15,18 11,22" fill="#ffdd33"/><polygon points="4,19 14,22 11,27" fill="#fbbf24"/><polygon points="38,10 25,18 29,22" fill="#ffdd33"/><polygon points="36,19 26,22 29,27" fill="#fbbf24"/><polygon points="20,10 30,34 10,34" fill="#422810"/><circle cx="20" cy="11.5" r="4.4" fill="#fef3c7"/><rect x="16.5" y="10.2" width="7" height="1.6" fill="#ffdd33"/><polygon points="20,2 21.6,6.5 18.4,6.5" fill="#ffdd33"/><polygon points="15,3.5 18,6.8 15.8,7.2" fill="#ffdd33"/><polygon points="25,3.5 22,6.8 24.2,7.2" fill="#ffdd33"/>'
        },
        {
            id: 'cyber_phantom', name: getText('skins.items.cyber_phantom.name', null, 'Spettro Cibernetico'), rarity: 'legendary', cost: 30,
            passive: getText('skins.items.cyber_phantom.passive', null, 'Ogni 5 spari lancia un Raggio Laser (100% Danno Base)'),
            colors: { body: 0x182232, head: 0x475569, scarf: 0x0f172a, staff: 0x334155 },
            svg: '<polygon points="4,13 14,19 12,22" fill="#00eeff"/><polygon points="36,13 26,19 28,22" fill="#00eeff"/><polygon points="20,11 31,34 9,34" fill="#182232"/><polygon points="20,3.2 34,9.2 6,9.2" fill="#475569"/><line x1="8" y1="8.8" x2="32" y2="8.8" stroke="#ffdd33" stroke-width="1.4"/><rect x="15" y="9.6" width="10" height="2.4" fill="#ffdd33"/><rect x="23" y="17.5" width="15" height="3.4" fill="#64748b"/><rect x="26" y="18.2" width="12" height="1.5" fill="#ffdd33"/>'
        }
    ],
    selectedId: 'dark_mage',
    unlockedIds: ['dark_mage'],
    crystals: 0,
    skinKills: {},
    maxFloorReached: 1,

    init() {
        this.skinKills = {};
        for (let i = 0; i < this.skins.length; i++) this.skinKills[this.skins[i].id] = 0;

        let saved = localStorage.getItem('intoTheBoxSkins');
        if (saved) {
            try {
                let data = JSON.parse(saved);
                let parsedCrystals = Number(data.crystals);
                this.crystals = Number.isFinite(parsedCrystals) ? Math.max(0, Math.floor(parsedCrystals)) : 0;

                let parsedFloor = Number(data.maxFloorReached);
                this.maxFloorReached = Number.isFinite(parsedFloor) ? Math.max(1, Math.floor(parsedFloor)) : 1;

                if (data.skinKills && typeof data.skinKills === 'object') {
                    for (let i = 0; i < this.skins.length; i++) {
                        let id = this.skins[i].id;
                        let k = Number(data.skinKills[id]);
                        this.skinKills[id] = Number.isFinite(k) ? Math.max(0, Math.floor(k)) : 0;
                    }
                }

                if (data.shopV2 && Array.isArray(data.unlockedIds)) {
                    this.unlockedIds = data.unlockedIds.filter(id => typeof id === 'string');
                    if (typeof data.selectedId === 'string') this.selectedId = data.selectedId;
                } else {
                    this.unlockedIds = ['dark_mage'];
                    this.selectedId = 'dark_mage';
                }
            } catch (e) {
                this.crystals = 0;
                this.unlockedIds = ['dark_mage'];
                this.selectedId = 'dark_mage';
            }
        }
        if (!this.unlockedIds.includes('dark_mage')) this.unlockedIds.push('dark_mage');
        if (!this.unlockedIds.includes(this.selectedId)) this.selectedId = 'dark_mage';

        let countEl = document.getElementById('skin-crystals-count');
        if (countEl) countEl.innerText = this.crystals;

        this.updateBadge();
        this.save();

        if (!this._unloadBound) {
            this._unloadBound = true;
            window.addEventListener('pagehide', () => this.save());
            window.addEventListener('beforeunload', () => this.save());
        }
    },

    save() {
        this.crystals = Number.isFinite(this.crystals) ? Math.max(0, Math.floor(this.crystals)) : 0;
        try {
            localStorage.setItem('intoTheBoxSkins', JSON.stringify({
                shopV2: true,
                selectedId: this.selectedId,
                unlockedIds: this.unlockedIds,
                crystals: this.crystals,
                skinKills: this.skinKills,
                maxFloorReached: this.maxFloorReached
            }));
        } catch (e) {}
    },

    getCurrentSkin() {
        return this.skins.find(s => s.id === this.selectedId) || this.skins[0];
    },

    checkFloorUnlock(floor) {
        if (floor > this.maxFloorReached) {
            this.maxFloorReached = floor;
            this.save();
        }
    },

    addCrystals(amount) {
        let add = Number(amount) || 0;
        this.crystals = Math.max(0, Math.floor((Number(this.crystals) || 0) + add));
        this.save();
        this.updateBadge();
        let countEl = document.getElementById('skin-crystals-count');
        if (countEl) countEl.innerText = this.crystals;
    },

    addKill(amount = 1) {
        let id = this.selectedId || 'dark_mage';
        this.skinKills[id] = Math.max(0, Math.floor((Number(this.skinKills[id]) || 0) + amount));
        this.save();
    },

    updateBadge() {
        let canBuyAny = this.skins.some(s => !this.unlockedIds.includes(s.id) && this.crystals >= s.cost);
        let badge = document.getElementById('skin-new-badge');
        if (badge) {
            if (canBuyAny) badge.classList.remove('hidden');
            else badge.classList.add('hidden');
        }
        this.updateMenuUI();
    },

    updateMenuUI() {
        let skin = this.getCurrentSkin();
        let svgEl = document.getElementById('menu-skin-svg');
        if (svgEl && skin) svgEl.innerHTML = skin.svg;

        let nameEl = document.getElementById('menu-skin-name');
        if (nameEl && skin) nameEl.innerText = skin.name;

        let frameEl = document.getElementById('menu-skin-frame');
        if (frameEl && skin) {
            let borderCol = skin.rarity === 'legendary' ? 'border-amber-400 shadow-[0_0_10px_rgba(251,191,36,0.35)]' :
                            skin.rarity === 'epic' ? 'border-purple-400 shadow-[0_0_10px_rgba(168,85,247,0.35)]' :
                            skin.rarity === 'rare' ? 'border-blue-400 shadow-[0_0_10px_rgba(59,130,246,0.35)]' : 'border-gray-600';
            frameEl.className = `w-11 h-11 rounded-lg bg-black/90 border-2 ${borderCol} flex items-center justify-center shrink-0 transition-colors`;
        }

        let cryEl = document.getElementById('menu-crystals-count');
        if (cryEl) cryEl.innerText = this.crystals;
        if (typeof TitleSystem !== 'undefined' && TitleSystem.initialized) {
            TitleSystem.refreshHeroSkin();
        }
    },

    buySkin(id) {
        let skin = this.skins.find(s => s.id === id);
        if (!skin || this.unlockedIds.includes(id)) return;
        if (this.crystals < skin.cost) {
            AudioEngine.playClick();
            return;
        }
        this.crystals -= skin.cost;
        this.unlockedIds.push(id);
        this.selectedId = id;
        this.save();
        this.updateBadge();
        AudioEngine.playCrystalDrop();
        this.renderModal(true);
        if (Game.player) {
            Game.player.applySkin();
        }
    },

    selectSkin(id) {
        if (!this.unlockedIds.includes(id)) return;
        if (this.selectedId === id) return;
        this.selectedId = id;
        this.save();
        this.updateMenuUI();
        AudioEngine.playClick();
        this.renderModal(true);
        if (Game.player) {
            Game.player.applySkin();
        }
    },

    _getCardClass(skin, isUnlocked, isSelected, canAfford) {
        let rarityBorder = skin.rarity === 'legendary' ? 'border-amber-500/80' :
                           skin.rarity === 'epic' ? 'border-purple-500/80' :
                           skin.rarity === 'rare' ? 'border-blue-500/80' : 'border-gray-600/80';
        return `p-3 border-2 transition-colors flex items-center justify-between gap-3 ${
            isSelected ? 'rounded-xl bg-gradient-to-r from-purple-950/85 via-slate-900/95 to-purple-950/75 border-white shadow-[0_0_24px_rgba(168,85,247,0.5)]' :
            isUnlocked ? `rounded-xl bg-slate-950/90 ${rarityBorder} hover:brightness-125 cursor-pointer` :
            canAfford ? `rounded-xl bg-slate-950/90 ${rarityBorder} hover:brightness-125 cursor-pointer` :
            'rounded-xl bg-slate-950/55 border-gray-800 opacity-65'
        }`;
    },

    _getStatusHtml(skin, isUnlocked, isSelected, canAfford) {
        if (isSelected) {
            return `<div class="skin-status-badge skin-status-equipped px-3.5 py-1.5 rounded-xl text-[#fffcf4] font-display font-bold text-[10px] sm:text-xs uppercase tracking-widest shrink-0">${getText('skins.statusEquipped', null, 'IN USO')}</div>`;
        }
        if (isUnlocked) {
            return `<button class="skin-action-btn skin-action-select px-3.5 py-1.5 rounded-xl text-[#e6f9ff] font-display font-bold text-[10px] sm:text-xs uppercase tracking-widest shrink-0">${getText('skins.statusSelect', null, 'SCEGLI')}</button>`;
        }
        if (canAfford) {
            return `<button class="skin-action-btn skin-action-buy px-3.5 py-1.5 rounded-xl text-[#fffcf4] font-bold text-[10px] sm:text-xs uppercase tracking-wider flex items-center gap-1.5 shrink-0">${getText('skins.statusBuy', null, 'COMPRA')} <i class="fa-solid fa-gem text-fuchsia-200"></i> ${skin.cost}</button>`;
        }
        return `<div class="skin-status-badge skin-status-locked px-3 py-1.5 rounded-xl text-slate-300 font-bold text-[10px] sm:text-xs uppercase tracking-wider flex items-center gap-1.5 shrink-0" style="font-family:var(--arc-font-ui)"><i class="fa-solid fa-lock text-[9px] text-slate-400"></i> <i class="fa-solid fa-gem text-purple-300/90"></i> ${skin.cost}</div>`;
    },

    renderModal(inPlaceRefresh = false) {
        let countEl = document.getElementById('skin-crystals-count');
        if (countEl) countEl.innerText = this.crystals;

        let container = document.getElementById('skinListContainer');
        if (!container) return;

        // Aggiornamento in-place alla selezione/acquisto: ZERO svuotamento DOM, ZERO oscuramento, ZERO salto scroll/altezza
        if (inPlaceRefresh && container.children.length === this.skins.length) {
            container.classList.add('skin-no-stagger');
            for (let i = 0; i < this.skins.length; i++) {
                let skin = this.skins[i];
                let card = container.children[i];
                if (!card || card.dataset.skinId !== skin.id) {
                    inPlaceRefresh = false;
                    break;
                }
                let isUnlocked = this.unlockedIds.includes(skin.id);
                let isSelected = (this.selectedId === skin.id);
                let canAfford = this.crystals >= skin.cost;
                let kills = this.skinKills[skin.id] || 0;

                card.className = this._getCardClass(skin, isUnlocked, isSelected, canAfford);
                if (isUnlocked && !isSelected) {
                    card.onclick = () => this.selectSkin(skin.id);
                } else if (!isUnlocked && canAfford) {
                    card.onclick = () => this.buySkin(skin.id);
                } else {
                    card.onclick = null;
                }

                let killsEl = card.querySelector('[data-skin-kills]');
                if (killsEl) killsEl.textContent = String(kills);

                let actionEl = card.lastElementChild;
                if (actionEl) actionEl.outerHTML = this._getStatusHtml(skin, isUnlocked, isSelected, canAfford);
            }
            if (inPlaceRefresh) return;
        }

        container.classList.remove('skin-no-stagger');
        let prevScroll = container.scrollTop;
        container.innerHTML = '';
        let frag = document.createDocumentFragment();

        this.skins.forEach(skin => {
            let isUnlocked = this.unlockedIds.includes(skin.id);
            let isSelected = (this.selectedId === skin.id);
            let canAfford = this.crystals >= skin.cost;
            let kills = this.skinKills[skin.id] || 0;

            let rarityLabel = skin.rarity === 'legendary' ? `<span class="text-amber-400">${getText('skins.rarities.legendary', null, 'LEGGENDARIA')}</span>` :
                              skin.rarity === 'epic' ? `<span class="text-purple-400">${getText('skins.rarities.epic', null, 'EPICA')}</span>` :
                              skin.rarity === 'rare' ? `<span class="text-blue-400">${getText('skins.rarities.rare', null, 'RARA')}</span>` : `<span class="text-gray-400">${getText('skins.rarities.common', null, 'COMUNE')}</span>`;

            let card = document.createElement('div');
            card.dataset.skinId = skin.id;
            card.className = this._getCardClass(skin, isUnlocked, isSelected, canAfford);

            if (isUnlocked && !isSelected) {
                card.onclick = () => this.selectSkin(skin.id);
            } else if (!isUnlocked && canAfford) {
                card.onclick = () => this.buySkin(skin.id);
            }

            let statusHtml = this._getStatusHtml(skin, isUnlocked, isSelected, canAfford);

            card.innerHTML = `
                <div class="flex items-center gap-3 min-w-0">
                    <div class="w-12 h-12 shrink-0 rounded-md border border-[#c9a45c]/65 bg-[#0b0e18] flex items-center justify-center relative overflow-hidden shadow-[inset_0_2px_8px_rgba(0,0,0,0.88)]">
                        <svg viewBox="0 0 40 40" class="w-10 h-10">${skin.svg}</svg>
                    </div>
                    <div class="flex flex-col min-w-0">
                        <span class="font-bold text-xs sm:text-sm text-[#f6eedc] uppercase tracking-wide truncate">${skin.name}</span>
                        <div class="flex items-center gap-2.5 mt-0.5">
                            <span class="text-[8px] sm:text-[9px] font-bold tracking-widest uppercase" style="font-family:var(--arc-font-ui)">${rarityLabel}</span>
                            <span class="text-[9px] sm:text-[10px] font-bold text-[#ead098] flex items-center gap-1 bg-[#0a0d16]/90 px-1.5 py-0.5 rounded border border-[#c9a45c]/32" style="font-family:var(--arc-font-ui)"><i class="fa-solid fa-skull text-rose-400 text-[8px]"></i> <span data-skin-kills>${kills}</span></span>
                        </div>
                        <span class="text-[10px] sm:text-[11px] font-medium text-slate-300 leading-tight mt-1" style="font-family:var(--arc-font-ui)">${skin.passive}</span>
                    </div>
                </div>
                ${statusHtml}
            `;
            frag.appendChild(card);
        });
        container.appendChild(frag);
        container.scrollTop = prevScroll;
    }
};
