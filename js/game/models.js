function createObeliskGeometry(ignoreCustom = false) {
    if (!ignoreCustom && typeof UVAtlasMapper !== 'undefined' && UVAtlasMapper.getCustomPropGeometry) {
        const customOb = UVAtlasMapper.getCustomPropGeometry('obelisk', true);
        if (customOb) return customOb;
    }
    const remapBand = (geo, v0, v1, wrap4Sides = false) => {
        const ng = geo.index ? geo.toNonIndexed() : geo;
        ng.clearGroups();
        const uv = ng.attributes.uv;
        const nrm = ng.attributes.normal;
        if (wrap4Sides) {
            for (let i = 0; i + 2 < uv.count; i += 3) {
                const ny = nrm ? Math.abs((nrm.getY(i) + nrm.getY(i + 1) + nrm.getY(i + 2)) / 3) : 0;
                if (ny > 0.85) {
                    // Tappi orizzontali: mappati sulla fascia pietra pulita
                    for (let k = 0; k < 3; k++) {
                        uv.setXY(i + k, 0.04 + uv.getX(i + k) * 0.28, v0 + uv.getY(i + k) * (v1 - v0));
                    }
                } else {
                    const u0 = uv.getX(i), u1 = uv.getX(i + 1), u2 = uv.getX(i + 2);
                    const minU = Math.min(u0, u1, u2);
                    const seg = Math.min(3, Math.max(0, Math.floor(minU * 4.0 + 1e-4)));
                    for (let k = 0; k < 3; k++) {
                        const uu = Math.max(0, Math.min(1, (uv.getX(i + k) - seg * 0.25) * 4.0));
                        const vv = v0 + Math.max(0, Math.min(1, uv.getY(i + k))) * (v1 - v0);
                        uv.setXY(i + k, uu, vv);
                    }
                }
            }
        } else {
            for (let i = 0; i < uv.count; i++) {
                uv.setXY(i, uv.getX(i), v0 + uv.getY(i) * (v1 - v0));
            }
        }
        uv.needsUpdate = true;
        if (ng !== geo) geo.dispose();
        return ng;
    };

    const hiPoly = (typeof isTouchDevice !== 'undefined') ? !isTouchDevice : true;
    const parts = [];
    if (hiPoly) {
        let plinth = new THREE.BoxGeometry(26, 4, 26); plinth.translate(0, 2, 0);
        parts.push(remapBand(plinth, 0.00, 0.08, false));
        let base = new THREE.BoxGeometry(21, 7, 21); base.translate(0, 7.5, 0);
        parts.push(remapBand(base, 0.08, 0.17, false));
        let shaft = new THREE.CylinderGeometry(6, 10, 48, 4); shaft.rotateY(Math.PI / 4); shaft.translate(0, 35, 0);
        parts.push(remapBand(shaft, 0.17, 0.85, true));
        let collar = new THREE.BoxGeometry(10.5, 2.5, 10.5); collar.translate(0, 59.5, 0);
        parts.push(remapBand(collar, 0.85, 0.90, false));
        let cap = new THREE.ConeGeometry(6.2 * Math.SQRT2, 12.5, 4); cap.rotateY(Math.PI / 4); cap.translate(0, 66.8, 0);
        parts.push(remapBand(cap, 0.90, 1.00, true));
    } else {
        let base = new THREE.BoxGeometry(22, 10, 22); base.translate(0, 5, 0);
        parts.push(remapBand(base, 0.00, 0.17, false));
        let shaft = new THREE.CylinderGeometry(6, 10, 50, 4); shaft.rotateY(Math.PI / 4); shaft.translate(0, 35, 0);
        parts.push(remapBand(shaft, 0.17, 0.88, true));
        let cap = new THREE.ConeGeometry(6 * Math.SQRT2, 12, 4); cap.rotateY(Math.PI / 4); cap.translate(0, 66, 0);
        parts.push(remapBand(cap, 0.88, 1.00, true));
    }
    const merged = THREE.BufferGeometryUtils.mergeBufferGeometries(parts, false);
    parts.forEach(p => p.dispose());
    merged.computeVertexNormals();
    const pos = merged.attributes.position;
    const cols = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
        const h = Math.max(0, Math.min(1, pos.getY(i) / 72.0));
        const ao = 0.48 + Math.pow(h, 0.72) * 0.62;
        cols[i * 3] = ao;
        cols[i * 3 + 1] = ao;
        cols[i * 3 + 2] = Math.min(1.14, ao * 1.04);
    }
    merged.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    return merged;
}
function createPortalFrameGeometry(ignoreCustom = false) {
    if (!ignoreCustom && typeof UVAtlasMapper !== 'undefined' && UVAtlasMapper.getCustomPropGeometry) {
        const customP = UVAtlasMapper.getCustomPropGeometry('portal', false);
        if (customP) return customP;
    }
    const remapRect = (geo, u0, v0, u1, v1) => {
        const ng = geo.index ? geo.toNonIndexed() : geo;
        ng.clearGroups();
        const uv = ng.attributes.uv;
        for (let i = 0; i < uv.count; i++) {
            uv.setXY(i, u0 + Math.max(0, Math.min(1, uv.getX(i))) * (u1 - u0), v0 + Math.max(0, Math.min(1, uv.getY(i))) * (v1 - v0));
        }
        uv.needsUpdate = true;
        if (ng !== geo) geo.dispose();
        return ng;
    };
    const parts = [];
    // 1) Piedistallo ottagonale + gradino rialzato (v: 0.00..0.28)
    const ped = new THREE.CylinderGeometry(29.0, 34.0, 4.0, 8);
    ped.translate(0, 2.0, 0);
    parts.push(remapRect(ped, 0.01, 0.01, 0.99, 0.14));

    const dais = new THREE.CylinderGeometry(23.0, 26.5, 2.0, 8);
    dais.translate(0, 5.0, 0);
    parts.push(remapRect(dais, 0.01, 0.15, 0.99, 0.27));

    // 2) Due pilastri laterali runici (u: 0.01..0.47, v: 0.31..0.71) + basi/capitelli (u: 0.53..0.99, v: 0.31..0.71)
    const addPillar = (px) => {
        const shaft = new THREE.CylinderGeometry(2.7, 4.0, 36.0, 6);
        shaft.translate(px, 22.0, 0);
        parts.push(remapRect(shaft, 0.01, 0.31, 0.47, 0.71));

        const pBase = new THREE.CylinderGeometry(4.6, 5.2, 3.2, 6);
        pBase.translate(px, 5.6, 0);
        parts.push(remapRect(pBase, 0.53, 0.31, 0.99, 0.50));

        const pCap = new THREE.CylinderGeometry(4.4, 3.3, 3.0, 6);
        pCap.translate(px, 41.2, 0);
        parts.push(remapRect(pCap, 0.53, 0.52, 0.99, 0.71));
    };
    addPillar(-25.5);
    addPillar(25.5);

    // 3) Arco monumentale ovale (v: 0.75..0.99)
    const arch = new THREE.TorusGeometry(21.2, 2.3, 10, 28);
    arch.scale(1.0, 1.24, 0.85);
    arch.translate(0, 35.0, 0);
    parts.push(remapRect(arch, 0.01, 0.75, 0.99, 0.99));

    const merged = THREE.BufferGeometryUtils.mergeBufferGeometries(parts, false);
    parts.forEach(p => p.dispose());
    merged.computeVertexNormals();
    merged.computeBoundingBox();
    merged.computeBoundingSphere();
    merged._isGlobalCached = true;
    return merged;
}
function _prepUvGeo(geo, kind, rect) {
    const ng = geo.index ? geo.toNonIndexed() : geo;
    ng.clearGroups();
    if (ng !== geo) geo.dispose();
    if (typeof UVAtlasMapper !== 'undefined' && UVAtlasMapper.unwrapPrimitive) {
        UVAtlasMapper.unwrapPrimitive(ng, kind, rect, true);
    }
    return ng;
}
function _mergeUvParts(parts) {
    const merged = THREE.BufferGeometryUtils.mergeBufferGeometries(parts, false);
    parts.forEach(p => p.dispose());
    merged.computeVertexNormals();
    merged.computeBoundingBox();
    merged.computeBoundingSphere();
    merged._isGlobalCached = true;
    return merged;
}
function createTotemPartGeometries(essenceType = 'red') {
    const elem = (essenceType === 'blue' || essenceType === 'green' || essenceType === 'chroma') ? essenceType : 'red';
    if (!createTotemPartGeometries._cache) createTotemPartGeometries._cache = {};
    if (createTotemPartGeometries._cache[elem]) return createTotemPartGeometries._cache[elem];

    const R_SHAFT    = { u0: 0.02, v0: 0.52, u1: 0.48, v1: 0.98 };
    const R_CREST    = { u0: 0.52, v0: 0.52, u1: 0.98, v1: 0.98 };
    const R_PEDESTAL = { u0: 0.02, v0: 0.02, u1: 0.48, v1: 0.48 };
    const R_ACCENTS  = { u0: 0.52, v0: 0.02, u1: 0.98, v1: 0.48 };
    const R_CORE     = { u0: 0.58, v0: 0.08, u1: 0.92, v1: 0.42 };

    const pedParts = [];
    const shaftParts = [];
    const accentParts = [];
    const crestParts = [];
    let coreGeo = null;
    let orbGeo = null;

    if (elem === 'chroma') {
        // MEGA CROMA TOTEM: altare ottagonale con 3 contrafforti elementali a 120°, guglia prismatica a tripla fascia, 3 ali cristalline e triplo giroscopio sommitale
        const base1 = new THREE.CylinderGeometry(15.6, 18.6, 4.6, 8);
        base1.translate(0, 2.3, 0);
        pedParts.push(_prepUvGeo(base1, 'cylinder', UVAtlasMapper.subRect(R_PEDESTAL, 0.02, 0.04, 0.98, 0.46)));

        const base2 = new THREE.CylinderGeometry(11.4, 14.2, 5.2, 6);
        base2.translate(0, 7.0, 0);
        pedParts.push(_prepUvGeo(base2, 'cylinder', UVAtlasMapper.subRect(R_PEDESTAL, 0.02, 0.50, 0.98, 0.84)));

        for (let i = 0; i < 3; i++) {
            const ang = (Math.PI * 2 / 3) * i;
            const fin = new THREE.BoxGeometry(3.8, 8.6, 7.4);
            fin.rotateX(-0.34);
            fin.rotateY(-ang + Math.PI / 2);
            fin.translate(Math.cos(ang) * 12.8, 5.0, Math.sin(ang) * 12.8);
            pedParts.push(_prepUvGeo(fin, 'box', UVAtlasMapper.subRect(R_PEDESTAL, 0.04 + i * 0.31, 0.86, 0.30 + i * 0.31, 0.99)));
        }

        const spire = new THREE.CylinderGeometry(4.8, 8.8, 26.5, 6);
        spire.translate(0, 22.8, 0);
        shaftParts.push(_prepUvGeo(spire, 'cylinder', UVAtlasMapper.subRect(R_SHAFT, 0.04, 0.04, 0.96, 0.72)));

        const collarLow = new THREE.TorusGeometry(8.2, 1.3, 6, 12);
        collarLow.rotateX(Math.PI / 2);
        collarLow.translate(0, 15.8, 0);
        shaftParts.push(_prepUvGeo(collarLow, 'torus', UVAtlasMapper.subRect(R_SHAFT, 0.04, 0.74, 0.48, 0.98)));

        const collarHigh = new THREE.TorusGeometry(6.8, 1.2, 6, 12);
        collarHigh.rotateX(Math.PI / 2);
        collarHigh.translate(0, 29.8, 0);
        shaftParts.push(_prepUvGeo(collarHigh, 'torus', UVAtlasMapper.subRect(R_SHAFT, 0.52, 0.74, 0.96, 0.98)));

        for (let i = 0; i < 3; i++) {
            const ang = (Math.PI * 2 / 3) * i + Math.PI / 3;
            const wing = new THREE.ConeGeometry(3.2, 19.5, 4);
            wing.rotateZ(-0.26);
            wing.rotateY(-ang);
            wing.translate(Math.cos(ang) * 10.6, 25.5, Math.sin(ang) * 10.6);
            accentParts.push(_prepUvGeo(wing, 'cone', UVAtlasMapper.subRect(R_ACCENTS, 0.04 + i * 0.31, 0.06, 0.30 + i * 0.31, 0.94)));
        }

        const crownNeck = new THREE.CylinderGeometry(8.6, 5.2, 4.4, 6);
        crownNeck.translate(0, 38.0, 0);
        crestParts.push(_prepUvGeo(crownNeck, 'cylinder', UVAtlasMapper.subRect(R_CREST, 0.04, 0.04, 0.96, 0.34)));

        const ring1 = new THREE.TorusGeometry(10.6, 1.15, 6, 18);
        ring1.rotateX(Math.PI / 2 - 0.38);
        ring1.translate(0, 44.5, 0);
        crestParts.push(_prepUvGeo(ring1, 'torus', UVAtlasMapper.subRect(R_CREST, 0.04, 0.38, 0.96, 0.66)));

        const ring2 = new THREE.TorusGeometry(8.8, 1.0, 6, 16);
        ring2.rotateX(Math.PI / 2 + 0.42);
        ring2.rotateZ(0.62);
        ring2.translate(0, 45.2, 0);
        crestParts.push(_prepUvGeo(ring2, 'torus', UVAtlasMapper.subRect(R_CREST, 0.04, 0.70, 0.96, 0.98)));

        const prism = new THREE.OctahedronGeometry(5.6, 0);
        prism.scale(0.86, 1.48, 0.86);
        coreGeo = _prepUvGeo(prism, 'poly', R_CORE);

        const orbRaw = new THREE.OctahedronGeometry(2.8, 0);
        orbGeo = _prepUvGeo(orbRaw, 'poly', R_CORE);
        orbGeo._isGlobalCached = true;
    } else if (elem === 'blue') {
        // GUGLIA CRIOGENICA (BLU): plinto esagonale, obelisco cristallino sfaccettato, 4 schegge laterali e doppi anelli giroscopici
        const p1 = new THREE.CylinderGeometry(13.8, 16.5, 4.2, 6);
        p1.translate(0, 2.1, 0);
        pedParts.push(_prepUvGeo(p1, 'cylinder', UVAtlasMapper.subRect(R_PEDESTAL, 0.02, 0.04, 0.98, 0.52)));

        const p2 = new THREE.CylinderGeometry(10.2, 12.6, 5.0, 6);
        p2.translate(0, 6.7, 0);
        pedParts.push(_prepUvGeo(p2, 'cylinder', UVAtlasMapper.subRect(R_PEDESTAL, 0.02, 0.54, 0.98, 0.98)));

        const col = new THREE.CylinderGeometry(4.4, 7.6, 25.0, 6);
        col.translate(0, 21.7, 0);
        shaftParts.push(_prepUvGeo(col, 'cylinder', UVAtlasMapper.subRect(R_SHAFT, 0.04, 0.04, 0.96, 0.78)));

        const midCollar = new THREE.CylinderGeometry(6.8, 7.2, 3.0, 6);
        midCollar.translate(0, 21.5, 0);
        shaftParts.push(_prepUvGeo(midCollar, 'cylinder', UVAtlasMapper.subRect(R_SHAFT, 0.06, 0.80, 0.94, 0.98)));

        for (let i = 0; i < 4; i++) {
            const ang = (Math.PI / 2) * i + Math.PI / 4;
            const shard = new THREE.ConeGeometry(2.7, 17.5, 5);
            shard.rotateZ(0.24);
            shard.rotateY(-ang + Math.PI / 2);
            shard.translate(Math.cos(ang) * 9.0, 22.0, Math.sin(ang) * 9.0);
            accentParts.push(_prepUvGeo(shard, 'cone', UVAtlasMapper.subRect(R_ACCENTS, (i % 2) * 0.50 + 0.03, Math.floor(i / 2) * 0.50 + 0.03, (i % 2) * 0.50 + 0.47, Math.floor(i / 2) * 0.50 + 0.47)));
        }

        const neck = new THREE.CylinderGeometry(7.2, 5.0, 3.8, 6);
        neck.translate(0, 35.6, 0);
        crestParts.push(_prepUvGeo(neck, 'cylinder', UVAtlasMapper.subRect(R_CREST, 0.04, 0.04, 0.96, 0.42)));

        const ringA = new THREE.TorusGeometry(8.8, 1.05, 6, 18);
        ringA.rotateX(Math.PI / 2 - 0.34);
        ringA.translate(0, 40.5, 0);
        crestParts.push(_prepUvGeo(ringA, 'torus', UVAtlasMapper.subRect(R_CREST, 0.04, 0.45, 0.96, 0.72)));

        const ringB = new THREE.TorusGeometry(7.0, 0.95, 6, 16);
        ringB.rotateX(Math.PI / 2 + 0.38);
        ringB.rotateZ(0.45);
        ringB.translate(0, 41.2, 0);
        crestParts.push(_prepUvGeo(ringB, 'torus', UVAtlasMapper.subRect(R_CREST, 0.04, 0.74, 0.96, 0.98)));

        const cTop = new THREE.ConeGeometry(4.4, 8.2, 6);
        cTop.translate(0, 4.1, 0);
        const cBot = new THREE.ConeGeometry(4.4, 5.6, 6);
        cBot.rotateX(Math.PI);
        cBot.translate(0, -2.8, 0);
        coreGeo = _mergeUvParts([
            _prepUvGeo(cTop, 'cone', UVAtlasMapper.subRect(R_CORE, 0.04, 0.50, 0.96, 0.96)),
            _prepUvGeo(cBot, 'cone', UVAtlasMapper.subRect(R_CORE, 0.04, 0.04, 0.96, 0.48))
        ]);
    } else if (elem === 'green') {
        // IDOLO SILVANO (VERDE): altare muschioso con radici, tronco runico, 4 rami ad arco e calice fiorito
        const base = new THREE.CylinderGeometry(14.5, 16.8, 4.4, 8);
        base.translate(0, 2.2, 0);
        pedParts.push(_prepUvGeo(base, 'cylinder', UVAtlasMapper.subRect(R_PEDESTAL, 0.02, 0.04, 0.98, 0.48)));

        const tier = new THREE.CylinderGeometry(10.4, 13.0, 5.2, 8);
        tier.translate(0, 6.8, 0);
        pedParts.push(_prepUvGeo(tier, 'cylinder', UVAtlasMapper.subRect(R_PEDESTAL, 0.02, 0.52, 0.98, 0.86)));

        for (let i = 0; i < 4; i++) {
            const ang = (Math.PI / 2) * i;
            const root = new THREE.BoxGeometry(3.4, 7.0, 5.2);
            root.rotateX(-0.28);
            root.rotateY(-ang);
            root.translate(Math.cos(ang) * 11.4, 3.8, Math.sin(ang) * 11.4);
            pedParts.push(_prepUvGeo(root, 'box', UVAtlasMapper.subRect(R_PEDESTAL, 0.04 + i * 0.23, 0.87, 0.24 + i * 0.23, 0.99)));
        }

        const trunk = new THREE.CylinderGeometry(5.6, 8.2, 23.8, 8);
        trunk.translate(0, 21.3, 0);
        shaftParts.push(_prepUvGeo(trunk, 'cylinder', UVAtlasMapper.subRect(R_SHAFT, 0.04, 0.04, 0.96, 0.78)));

        const knot = new THREE.TorusGeometry(6.8, 1.35, 6, 14);
        knot.rotateX(Math.PI / 2);
        knot.translate(0, 21.5, 0);
        shaftParts.push(_prepUvGeo(knot, 'torus', UVAtlasMapper.subRect(R_SHAFT, 0.06, 0.80, 0.94, 0.98)));

        for (let i = 0; i < 4; i++) {
            const ang = (Math.PI / 2) * i + Math.PI / 4;
            const bough = new THREE.BoxGeometry(2.6, 17.0, 2.8);
            bough.rotateZ(0.22);
            bough.rotateY(-ang);
            bough.translate(Math.cos(ang) * 8.2, 24.5, Math.sin(ang) * 8.2);
            accentParts.push(_prepUvGeo(bough, 'box', UVAtlasMapper.subRect(R_ACCENTS, (i % 2) * 0.50 + 0.04, Math.floor(i / 2) * 0.50 + 0.04, (i % 2) * 0.50 + 0.46, Math.floor(i / 2) * 0.50 + 0.46)));
        }

        const bowl = new THREE.CylinderGeometry(10.8, 6.2, 5.4, 8);
        bowl.translate(0, 35.6, 0);
        crestParts.push(_prepUvGeo(bowl, 'cylinder', UVAtlasMapper.subRect(R_CREST, 0.04, 0.04, 0.96, 0.52)));

        for (let i = 0; i < 4; i++) {
            const ang = (Math.PI / 2) * i;
            const petal = new THREE.ConeGeometry(3.4, 6.6, 4);
            petal.rotateZ(-0.55);
            petal.rotateY(-ang);
            petal.translate(Math.cos(ang) * 9.8, 37.8, Math.sin(ang) * 9.8);
            crestParts.push(_prepUvGeo(petal, 'cone', UVAtlasMapper.subRect(R_CREST, 0.04 + i * 0.23, 0.56, 0.24 + i * 0.23, 0.97)));
        }

        const seed = new THREE.IcosahedronGeometry(4.8, 0);
        seed.scale(0.86, 1.35, 0.86);
        coreGeo = _prepUvGeo(seed, 'poly', R_CORE);
    } else {
        // TOTEM DELLA FUCINA (ROSSO): incudine basaltica a gradoni, colonna fornace con bande di ferro, 4 corna laviche e braciere
        const plinth = new THREE.CylinderGeometry(14.5, 17.2, 4.4, 8);
        plinth.translate(0, 2.2, 0);
        pedParts.push(_prepUvGeo(plinth, 'cylinder', UVAtlasMapper.subRect(R_PEDESTAL, 0.02, 0.04, 0.98, 0.50)));

        const step = new THREE.BoxGeometry(18.5, 5.4, 18.5);
        step.rotateY(Math.PI / 4);
        step.translate(0, 7.1, 0);
        pedParts.push(_prepUvGeo(step, 'box', UVAtlasMapper.subRect(R_PEDESTAL, 0.04, 0.54, 0.96, 0.98)));

        const pillar = new THREE.CylinderGeometry(6.2, 8.6, 23.6, 6);
        pillar.translate(0, 21.6, 0);
        shaftParts.push(_prepUvGeo(pillar, 'cylinder', UVAtlasMapper.subRect(R_SHAFT, 0.04, 0.04, 0.96, 0.72)));

        const bandLow = new THREE.BoxGeometry(15.2, 2.8, 15.2);
        bandLow.translate(0, 14.5, 0);
        shaftParts.push(_prepUvGeo(bandLow, 'box', UVAtlasMapper.subRect(R_SHAFT, 0.04, 0.74, 0.48, 0.98)));

        const bandTop = new THREE.BoxGeometry(13.6, 2.8, 13.6);
        bandTop.translate(0, 29.0, 0);
        shaftParts.push(_prepUvGeo(bandTop, 'box', UVAtlasMapper.subRect(R_SHAFT, 0.52, 0.74, 0.96, 0.98)));

        for (let i = 0; i < 4; i++) {
            const ang = (Math.PI / 2) * i + Math.PI / 4;
            const horn = new THREE.ConeGeometry(2.6, 15.5, 5);
            horn.rotateZ(-0.28);
            horn.rotateY(-ang);
            horn.translate(Math.cos(ang) * 9.8, 28.0, Math.sin(ang) * 9.8);
            accentParts.push(_prepUvGeo(horn, 'cone', UVAtlasMapper.subRect(R_ACCENTS, (i % 2) * 0.50 + 0.04, Math.floor(i / 2) * 0.50 + 0.04, (i % 2) * 0.50 + 0.46, Math.floor(i / 2) * 0.50 + 0.46)));
        }

        const brazier = new THREE.CylinderGeometry(11.4, 6.8, 6.2, 8);
        brazier.translate(0, 36.2, 0);
        crestParts.push(_prepUvGeo(brazier, 'cylinder', UVAtlasMapper.subRect(R_CREST, 0.04, 0.04, 0.96, 0.54)));

        for (let i = 0; i < 4; i++) {
            const ang = (Math.PI / 2) * i;
            const tooth = new THREE.BoxGeometry(3.2, 4.4, 3.2);
            tooth.rotateY(-ang);
            tooth.translate(Math.cos(ang) * 9.6, 39.2, Math.sin(ang) * 9.6);
            crestParts.push(_prepUvGeo(tooth, 'box', UVAtlasMapper.subRect(R_CREST, 0.04 + i * 0.23, 0.58, 0.24 + i * 0.23, 0.97)));
        }

        const magmaCore = new THREE.IcosahedronGeometry(5.0, 0);
        magmaCore.scale(1.0, 1.28, 1.0);
        coreGeo = _prepUvGeo(magmaCore, 'poly', R_CORE);
    }

    const out = {
        pedestal: _mergeUvParts(pedParts),
        shaft: _mergeUvParts(shaftParts),
        accents: _mergeUvParts(accentParts),
        crest: _mergeUvParts(crestParts),
        core: coreGeo,
        orb: orbGeo
    };
    createTotemPartGeometries._cache[elem] = out;
    return out;
}
function createTotemGeometry(essenceType = 'red', ignoreCustom = false) {
    const elem = (essenceType === 'blue' || essenceType === 'green' || essenceType === 'chroma') ? essenceType : 'red';
    const propKey = 'totem_' + elem;
    if (!ignoreCustom && typeof UVAtlasMapper !== 'undefined' && UVAtlasMapper.getCustomPropGeometry) {
        const customT = UVAtlasMapper.getCustomPropGeometry(propKey, false) || (elem !== 'chroma' ? UVAtlasMapper.getCustomPropGeometry('totem', false) : null);
        if (customT) return customT;
    }
    const parts = createTotemPartGeometries(elem);
    const solid = [parts.pedestal.clone(), parts.shaft.clone(), parts.accents.clone(), parts.crest.clone()];
    return _mergeUvParts(solid);
}
function createBiomeDecorGeometry(bIdx = 0, ignoreCustom = false) {
    const idx = (bIdx === 1 || bIdx === 2) ? bIdx : 0;
    const envKey = 'env_' + (idx === 1 ? 'lava' : (idx === 2 ? 'ice' : 'forest'));
    if (!ignoreCustom && typeof UVAtlasMapper !== 'undefined' && UVAtlasMapper.getCustomPropGeometry) {
        const customG = UVAtlasMapper.getCustomPropGeometry(envKey, false);
        if (customG) return customG;
    }
    if (!createBiomeDecorGeometry._cache) createBiomeDecorGeometry._cache = {};
    if (createBiomeDecorGeometry._cache[idx]) return createBiomeDecorGeometry._cache[idx];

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

    const parts = [];
    const rMain  = { u0: 0.03, v0: 0.52, u1: 0.97, v1: 0.98 };
    const rSide1 = { u0: 0.02, v0: 0.02, u1: 0.48, v1: 0.48 };
    const rSide2 = { u0: 0.52, v0: 0.02, u1: 0.98, v1: 0.48 };

    if (idx === 0) {
        const mainRock = sculptRockBody(new THREE.DodecahedronGeometry(6.8, 1), 1.3, 0.72);
        mainRock.translate(0, 2.0, 0);
        const sideRock = sculptRockBody(new THREE.DodecahedronGeometry(4.4, 0), 3.7, 0.65);
        sideRock.translate(5.8, 0.8, 2.6);
        const shoulderRock = sculptRockBody(new THREE.DodecahedronGeometry(5.4, 0), 5.2, 0.56);
        shoulderRock.rotateY(0.55); shoulderRock.translate(-4.6, 0.9, -3.4);
        parts.push(_prepUvGeo(mainRock, 'poly', rMain), _prepUvGeo(sideRock, 'poly', rSide1), _prepUvGeo(shoulderRock, 'poly', rSide2));
    } else if (idx === 1) {
        const mainBasalt = sculptRockBody(new THREE.DodecahedronGeometry(6.6, 0), 2.4, 0.86);
        mainBasalt.rotateY(0.4); mainBasalt.translate(0, 2.5, 0);
        const ridge = sculptRockBody(new THREE.DodecahedronGeometry(4.6, 0), 5.1, 0.68);
        ridge.translate(-5.6, 1.0, 2.8);
        const slag = sculptRockBody(new THREE.DodecahedronGeometry(5.4, 0), 7.4, 0.56);
        slag.rotateY(-0.48); slag.translate(4.8, 0.9, -3.2);
        parts.push(_prepUvGeo(mainBasalt, 'poly', rMain), _prepUvGeo(ridge, 'poly', rSide1), _prepUvGeo(slag, 'poly', rSide2));
    } else {
        const mainGranite = sculptRockBody(new THREE.DodecahedronGeometry(6.5, 1), 4.2, 0.76);
        mainGranite.translate(0, 2.1, 0);
        const driftRock = sculptRockBody(new THREE.DodecahedronGeometry(4.5, 0), 6.8, 0.62);
        driftRock.translate(-5.2, 0.8, 3.0);
        const frostOutcrop = sculptRockBody(new THREE.DodecahedronGeometry(5.4, 0), 8.6, 0.54);
        frostOutcrop.rotateY(0.62); frostOutcrop.translate(4.4, 0.9, -2.6);
        parts.push(_prepUvGeo(mainGranite, 'poly', rMain), _prepUvGeo(driftRock, 'poly', rSide1), _prepUvGeo(frostOutcrop, 'poly', rSide2));
    }

    const geo = _mergeUvParts(parts);
    geo.translate(0, -1.5, 0);
    geo.computeVertexNormals();
    geo.computeBoundingBox();
    geo.computeBoundingSphere();

    // Ground AO + gentle top moss/frost vertex color shading
    const pos = geo.attributes.position;
    const nrm = geo.attributes.normal;
    if (pos) {
        const cols = new Float32Array(pos.count * 3);
        const topTintHex = idx === 0 ? 0x6f8f5c : (idx === 2 ? 0xbedef7 : null);
        const topTintAmt = idx === 0 ? 0.18 : (idx === 2 ? 0.22 : 0);
        const tintCol = topTintHex !== null ? new THREE.Color(topTintHex) : null;
        const tmpCol = new THREE.Color();
        const invH = 1.0 / 5.8;
        for (let i = 0; i < pos.count; i++) {
            const t = Math.max(0, Math.min(1, pos.getY(i) * invH));
            const shade = 0.44 + (1.02 - 0.44) * (t * (2.0 - t));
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
    }

    createBiomeDecorGeometry._cache[idx] = geo;
    return geo;
}
function buildIndexedGeo(pos, norm, uvs, idx) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    g.setIndex(idx);
    g.computeBoundingSphere();
    return g;
}
function _prepProjPart(geo, hexColor = null) {
    const ng = geo.index ? geo.toNonIndexed() : geo;
    ng.clearGroups();
    if (ng !== geo) geo.dispose();
    if (ng.attributes.uv) ng.deleteAttribute('uv');
    ng.computeVertexNormals();
    if (hexColor !== null) {
        const c = new THREE.Color(hexColor);
        const cnt = ng.attributes.position.count;
        const arr = new Float32Array(cnt * 3);
        for (let i = 0; i < cnt; i++) {
            arr[i * 3] = c.r;
            arr[i * 3 + 1] = c.g;
            arr[i * 3 + 2] = c.b;
        }
        ng.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    }
    return ng;
}
const SharedGeo = {
    orcClub: (function() {
        const parts = [
            new THREE.CylinderGeometry(0.16, 0.11, 1.05, 6),
            new THREE.CylinderGeometry(0.38, 0.24, 0.85, 6),
            new THREE.CylinderGeometry(0.16, 0.38, 0.22, 6),
            new THREE.BoxGeometry(0.92, 0.18, 0.18),
            new THREE.BoxGeometry(0.18, 0.18, 0.92)
        ];
        parts[0].translate(0, -0.25, 0);
        parts[1].translate(0, 0.58, 0);
        parts[2].translate(0, 1.10, 0);
        parts[3].translate(0, 0.72, 0);
        parts[4].translate(0, 0.72, 0);
        const normParts = parts.map((g) => {
            const ng = g.index ? g.toNonIndexed() : g;
            ng.clearGroups();
            if (ng !== g) g.dispose();
            return ng;
        });
        const merged = THREE.BufferGeometryUtils.mergeBufferGeometries(normParts, false);
        merged.computeVertexNormals();
        normParts.forEach((g) => g.dispose());
        return merged;
    })(),
    auraDome: new THREE.SphereGeometry(1, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2),
    auraRing: new THREE.RingGeometry(0.97, 1.0, 48),
    arcanePrisonCage: (function() {
        const parts = [];
        const numPillars = 8;
        for (let i = 0; i < numPillars; i++) {
            const a = (i / numPillars) * Math.PI * 2;
            const px = Math.cos(a) * 0.98;
            const pz = Math.sin(a) * 0.98;

            const pil = new THREE.CylinderGeometry(0.022, 0.038, 1.0, 5);
            pil.translate(px, 0.5, pz);

            const tip = new THREE.ConeGeometry(0.048, 0.24, 5);
            tip.translate(px, 1.12, pz);
            parts.push(pil.index ? pil.toNonIndexed() : pil, tip.index ? tip.toNonIndexed() : tip);
        }

        const ringMid = new THREE.TorusGeometry(0.98, 0.016, 5, 32);
        ringMid.rotateX(Math.PI / 2);
        ringMid.translate(0, 0.42, 0);
        const ringTop = new THREE.TorusGeometry(0.98, 0.022, 5, 32);
        ringTop.rotateX(Math.PI / 2);
        ringTop.translate(0, 0.88, 0);
        parts.push(ringMid.index ? ringMid.toNonIndexed() : ringMid, ringTop.index ? ringTop.toNonIndexed() : ringTop);

        parts.forEach(g => g.clearGroups());
        const merged = THREE.BufferGeometryUtils.mergeBufferGeometries(parts, false);
        merged.computeVertexNormals();
        parts.forEach(g => g.dispose());
        return merged;
    })(),
    box: new THREE.BoxGeometry(1, 1, 1),
    sphere: new THREE.SphereGeometry(1, (typeof isTouchDevice !== 'undefined' && !isTouchDevice) ? 18 : 8, (typeof isTouchDevice !== 'undefined' && !isTouchDevice) ? 14 : 8),
    cylinder: new THREE.CylinderGeometry(1, 1, 1, (typeof isTouchDevice !== 'undefined' && !isTouchDevice) ? 16 : 8),
    cone: new THREE.ConeGeometry(1, 1, (typeof isTouchDevice !== 'undefined' && !isTouchDevice) ? 16 : 8),
    icosahedron: new THREE.IcosahedronGeometry(1, 0),
    essenceGem: new THREE.SphereGeometry(
        1.0,
        (typeof isTouchDevice !== 'undefined' && !isTouchDevice) ? 20 : 14,
        (typeof isTouchDevice !== 'undefined' && !isTouchDevice) ? 16 : 12
    ),
    essenceMotes: (function() {
        const specs = [
            { x: 1.38,  y:  0.42, z:  0.00, r: 0.125 },
            { x: -0.72, y: -0.48, z:  1.16, r: 0.105 },
            { x: -0.66, y:  0.22, z: -1.22, r: 0.115 }
        ];
        const parts = specs.map((s) => {
            const g = new THREE.OctahedronGeometry(s.r, 0);
            g.translate(s.x, s.y, s.z);
            const ng = g.index ? g.toNonIndexed() : g;
            ng.clearGroups();
            if (ng !== g) g.dispose();
            return ng;
        });
        const merged = THREE.BufferGeometryUtils.mergeBufferGeometries(parts, false);
        merged.computeVertexNormals();
        parts.forEach((g) => g.dispose());
        return merged;
    })(),
    projOrb: new THREE.SphereGeometry(
        1.0,
        (typeof isTouchDevice !== 'undefined' && !isTouchDevice) ? 14 : 10,
        (typeof isTouchDevice !== 'undefined' && !isTouchDevice) ? 12 : 8
    ),
    projBolt: (function() {
        const segs = (typeof isTouchDevice !== 'undefined' && !isTouchDevice) ? 12 : 8;
        const pts = [
            new THREE.Vector2(0.001, -1.75),
            new THREE.Vector2(0.28, -1.15),
            new THREE.Vector2(0.64, -0.42),
            new THREE.Vector2(0.94,  0.22),
            new THREE.Vector2(0.90,  0.60),
            new THREE.Vector2(0.62,  0.90),
            new THREE.Vector2(0.25,  1.04),
            new THREE.Vector2(0.001, 1.09)
        ];
        const parts = [];
        parts.push(_prepProjPart(new THREE.LatheGeometry(pts, segs)));
        for (let i = 0; i < 3; i++) {
            const ang = (Math.PI * 2 / 3) * i;
            const fin = new THREE.ConeGeometry(0.26, 1.35, 4);
            fin.rotateX(Math.PI);
            fin.scale(0.45, 1.0, 1.25);
            fin.rotateX(0.26);
            fin.translate(0, -0.78, 0.56);
            fin.rotateY(ang);
            parts.push(_prepProjPart(fin));
        }
        const merged = THREE.BufferGeometryUtils.mergeBufferGeometries(parts, false);
        merged.computeVertexNormals();
        parts.forEach((g) => g.dispose());
        return merged;
    })(),
    archerArrow: (function() {
        const parts = [];
        // Punta larga in acciaio forgiato (broadhead sfaccettata)
        const headFront = new THREE.ConeGeometry(3.2, 12.2, 4);
        headFront.scale(1.0, 1.0, 0.44);
        headFront.translate(0, 16.0, 0);
        parts.push(_prepProjPart(headFront, 0xe8eef8));

        const headBarb = new THREE.ConeGeometry(2.9, 3.4, 4);
        headBarb.rotateX(Math.PI);
        headBarb.scale(1.0, 1.0, 0.44);
        headBarb.translate(0, 8.8, 0);
        parts.push(_prepProjPart(headBarb, 0x94a3b8));

        const collar = new THREE.CylinderGeometry(1.45, 1.22, 2.4, 6);
        collar.translate(0, 8.2, 0);
        parts.push(_prepProjPart(collar, 0x475569));

        // Asta in legno di quercia affusolata
        const shaft = new THREE.CylinderGeometry(1.08, 0.88, 25.5, 6);
        shaft.translate(0, -5.2, 0);
        parts.push(_prepProjPart(shaft, 0xb0723b));

        // Cocca dorata
        const nock = new THREE.CylinderGeometry(1.18, 1.02, 2.2, 6);
        nock.translate(0, -17.8, 0);
        parts.push(_prepProjPart(nock, 0xfbbf24));

        // 3 piume caudali cremisi ad alto contrasto
        for (let i = 0; i < 3; i++) {
            const ang = (Math.PI * 2 / 3) * i;
            const vane = new THREE.BoxGeometry(3.4, 9.2, 0.46);
            vane.rotateZ(-0.24);
            vane.translate(2.15, -13.2, 0);
            vane.rotateY(ang);
            parts.push(_prepProjPart(vane, 0xff2e4c));
        }

        const merged = THREE.BufferGeometryUtils.mergeBufferGeometries(parts, false);
        merged.computeVertexNormals();
        parts.forEach((g) => g.dispose());
        return merged;
    })(),
    arcaneDart: (function() {
        const parts = [];
        const tip = new THREE.ConeGeometry(0.36, 1.50, 4);
        tip.translate(0, 1.25, 0);
        parts.push(_prepProjPart(tip));

        const tail = new THREE.ConeGeometry(0.36, 2.15, 4);
        tail.rotateX(Math.PI);
        tail.translate(0, -0.58, 0);
        parts.push(_prepProjPart(tail));

        for (let i = 0; i < 3; i++) {
            const ang = (Math.PI * 2 / 3) * i;
            const wing = new THREE.ConeGeometry(0.19, 1.20, 4);
            wing.rotateX(Math.PI);
            wing.scale(0.50, 1.0, 1.25);
            wing.rotateX(0.32);
            wing.translate(0, -0.64, 0.31);
            wing.rotateY(ang);
            parts.push(_prepProjPart(wing));
        }

        const merged = THREE.BufferGeometryUtils.mergeBufferGeometries(parts, false);
        merged.computeVertexNormals();
        parts.forEach((g) => g.dispose());
        return merged;
    })(),
    boneDart: (function() {
        const parts = [];
        const fang = new THREE.ConeGeometry(3.1, 16.0, 5);
        fang.translate(0, 11.8, 0);
        parts.push(_prepProjPart(fang, 0xf8f1e0));

        const spine = new THREE.ConeGeometry(2.5, 19.5, 5);
        spine.rotateX(Math.PI);
        spine.translate(0, -5.8, 0);
        parts.push(_prepProjPart(spine, 0xd6c6a8));

        const runeRing = new THREE.OctahedronGeometry(2.75, 0);
        runeRing.scale(1.06, 0.72, 1.06);
        runeRing.translate(0, 3.2, 0);
        parts.push(_prepProjPart(runeRing, 0xff2654));

        for (let s = -1; s <= 1; s += 2) {
            const barb = new THREE.ConeGeometry(1.35, 9.5, 4);
            barb.rotateX(Math.PI);
            barb.rotateZ(s * 0.44);
            barb.translate(s * 2.9, -3.4, 0);
            parts.push(_prepProjPart(barb, 0xf0e4cc));
        }

        const merged = THREE.BufferGeometryUtils.mergeBufferGeometries(parts, false);
        merged.computeVertexNormals();
        parts.forEach((g) => g.dispose());
        return merged;
    })(),
    torus: new THREE.TorusGeometry(1, 0.1, (typeof isTouchDevice !== 'undefined' && !isTouchDevice) ? 12 : 8, (typeof isTouchDevice !== 'undefined' && !isTouchDevice) ? 36 : 24),
    bowArc: (function() {
        const g = new THREE.TorusGeometry(1.0, 0.12, 6, 14, Math.PI);
        g.rotateZ(-Math.PI / 2);
        g.rotateY(-Math.PI / 2);
        g.computeVertexNormals();
        g._uvKind = 'torus';
        return g;
    })(),
    tetrahedron: new THREE.TetrahedronGeometry(1, 0), bloodPlane: new THREE.PlaneGeometry(40, 40), rockDebris: new THREE.DodecahedronGeometry(1.5, 0),
    heart: (function(){ const shape = new THREE.Shape(); shape.moveTo(0, 1.5); shape.bezierCurveTo(2, 3.5, 4, 1.5, 0, -2.5); shape.bezierCurveTo(-4, 1.5, -2, 3.5, 0, 1.5); const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.5, bevelEnabled: true, bevelSegments: 2, steps: 1, bevelSize: 0.2, bevelThickness: 0.2 }); geo.center(); return geo; })(),
    coin: (function() {
        const g = new THREE.CylinderGeometry(10, 10, 2, (typeof isTouchDevice !== 'undefined' && !isTouchDevice) ? 24 : 16);
        const pos = g.attributes.position;
        const nrm = g.attributes.normal;
        const uv = g.attributes.uv;
        for (let i = 0; i < pos.count; i++) {
            const ny = nrm.getY(i);
            if (ny > 0.5) {
                uv.setXY(i, 0.5 + pos.getX(i) / 20, 0.5 - pos.getZ(i) / 20);
            } else if (ny < -0.5) {
                uv.setXY(i, 0.5 - pos.getX(i) / 20, 0.5 - pos.getZ(i) / 20);
            }
        }
        uv.needsUpdate = true;
        return g;
    })(),
    energyOrb: (function() {
        const subRects = [
            { u0: 0.02, v0: 0.52, u1: 0.48, v1: 0.98 },
            { u0: 0.52, v0: 0.52, u1: 0.98, v1: 0.98 },
            { u0: 0.02, v0: 0.02, u1: 0.48, v1: 0.48 },
            { u0: 0.52, v0: 0.02, u1: 0.98, v1: 0.48 }
        ];
        const rawParts = [
            { g: new THREE.IcosahedronGeometry(0.75, 1), kind: 'poly' },
            { g: new THREE.IcosahedronGeometry(0.95, 0), kind: 'poly' },
            { g: new THREE.TorusGeometry(0.92, 0.07, 5, 14).rotateX(Math.PI / 4), kind: 'torus' },
            { g: new THREE.TorusGeometry(0.92, 0.07, 5, 14).rotateX(-Math.PI / 4).rotateY(Math.PI / 2), kind: 'torus' }
        ];
        const vA = new THREE.Vector3(), vB = new THREE.Vector3(), vC = new THREE.Vector3();
        const e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), fn = new THREE.Vector3();
        const parts = rawParts.map((item, pIdx) => {
            const g = item.g.index ? item.g.toNonIndexed() : item.g;
            if (g !== item.g) item.g.dispose();
            g.clearGroups();
            const r = subRects[pIdx];
            const pos = g.attributes.position;
            const uv = g.attributes.uv;
            const outUv = new Float32Array(pos.count * 2);
            if (item.kind === 'torus' && uv) {
                for (let i = 0; i < pos.count; i++) {
                    const u = Math.max(0, Math.min(1, uv.getX(i)));
                    const v = Math.max(0, Math.min(1, uv.getY(i)));
                    outUv[i * 2]     = r.u0 + (0.04 + u * 0.92) * (r.u1 - r.u0);
                    outUv[i * 2 + 1] = r.v0 + (0.04 + v * 0.92) * (r.v1 - r.v0);
                }
            } else {
                let maxR = 1e-4;
                for (let i = 0; i < pos.count; i++) {
                    maxR = Math.max(maxR, Math.abs(pos.getX(i)), Math.abs(pos.getY(i)), Math.abs(pos.getZ(i)));
                }
                const w = r.u1 - r.u0, h = r.v1 - r.v0;
                for (let i = 0; i + 2 < pos.count; i += 3) {
                    vA.fromBufferAttribute(pos, i);
                    vB.fromBufferAttribute(pos, i + 1);
                    vC.fromBufferAttribute(pos, i + 2);
                    e1.subVectors(vB, vA); e2.subVectors(vC, vA); fn.crossVectors(e1, e2);
                    const isFront = Math.abs(fn.z) > 1e-6 ? (fn.z >= 0) : ((vA.z + vB.z + vC.z) >= 0);
                    const su0 = isFront ? (r.u0 + w * 0.04) : (r.u0 + w * 0.52);
                    const su1 = isFront ? (r.u0 + w * 0.48) : (r.u0 + w * 0.96);
                    const sv0 = r.v0 + h * 0.06, sv1 = r.v0 + h * 0.94;
                    const vs = [vA, vB, vC];
                    for (let k = 0; k < 3; k++) {
                        let nx = vs[k].x / maxR;
                        const ny = vs[k].y / maxR;
                        if (!isFront) nx = -nx;
                        outUv[(i + k) * 2]     = su0 + (nx * 0.48 + 0.5) * (su1 - su0);
                        outUv[(i + k) * 2 + 1] = sv0 + (ny * 0.48 + 0.5) * (sv1 - sv0);
                    }
                }
            }
            g.setAttribute('uv', new THREE.BufferAttribute(outUv, 2));
            return g;
        });
        const merged = THREE.BufferGeometryUtils.mergeBufferGeometries(parts, false);
        merged.computeVertexNormals();
        parts.forEach(p => p.dispose());
        return merged;
    })(),
    planetSphere: new THREE.SphereGeometry(1, 18, 14),
    triLeg: (function() {

        const g = new THREE.ConeGeometry(0.58, 1.0, 4);
        g.rotateY(Math.PI / 4);
        g.rotateX(Math.PI);
        g.scale(1.05, 1.0, 0.92);
        g.translate(0, -0.5, 0);
        const nonIdx = g.index ? g.toNonIndexed() : g;
        if (nonIdx !== g) g.dispose();
        nonIdx.computeVertexNormals();
        return nonIdx;
    })(),
    golemLaserArc: new THREE.CylinderGeometry(1, 1, 1, 24, 1, true, -1.04, 2.08),
    golemLaserEdge: (function() {
        const g = new THREE.TorusGeometry(1, 0.024, 6, 24, 2.08);
        g.rotateX(Math.PI / 2);
        g.rotateY(1.04 - Math.PI / 2);
        return g;
    })(),
    novaCrown: (function() {
        // Geometria morbida a 64 segmenti: onda espansa sul terreno (uv.y 0..1) + alone 3D soffice (uv.y 1..2)
        const segs = 64;
        const pos = [], norm = [], uvs = [], idx = [];
        let vOff = 0;

        for (let i = 0; i <= segs; i++) {
            const u = i / segs, a = u * Math.PI * 2;
            const ca = Math.cos(a), sa = Math.sin(a);
            pos.push(ca * 0.05, sa * 0.05, 0.0, ca * 1.12, sa * 1.12, 0.0);
            norm.push(0, 0, 1, 0, 0, 1);
            uvs.push(u, 0.0, u, 1.0);
        }
        for (let i = 0; i < segs; i++) {
            const p = vOff + i * 2;
            idx.push(p, p + 1, p + 2, p + 1, p + 3, p + 2);
        }
        vOff += (segs + 1) * 2;

        for (let i = 0; i <= segs; i++) {
            const u = i / segs, a = u * Math.PI * 2;
            const ca = Math.cos(a), sa = Math.sin(a);
            pos.push(ca * 0.72, sa * 0.72, 0.0, ca * 1.04, sa * 1.04, 1.0);
            norm.push(ca, sa, 0.3, ca, sa, 0.3);
            uvs.push(u, 1.0, u, 2.0);
        }
        for (let i = 0; i < segs; i++) {
            const p = vOff + i * 2;
            idx.push(p, p + 1, p + 2, p + 1, p + 3, p + 2);
        }

        return buildIndexedGeo(pos, norm, uvs, idx);

    })(),
    planetRingDisc: (function() {
        const segs = 36, rIn = 1.15, rOut = 1.95;
        const pos = [], norm = [], uvs = [], idx = [];
        for (let i = 0; i <= segs; i++) {
            const u = i / segs;
            const a = u * Math.PI * 2;
            const ca = Math.cos(a), sa = Math.sin(a);
            pos.push(ca * rIn, 0, sa * rIn, ca * rOut, 0, sa * rOut);
            norm.push(0, 1, 0, 0, 1, 0);
            uvs.push(u, 0, u, 1);
        }
        for (let i = 0; i < segs; i++) {
            const p = i * 2;
            idx.push(p, p + 1, p + 2, p + 1, p + 3, p + 2);
        }
        return buildIndexedGeo(pos, norm, uvs, idx);

    })(),
    fireWallArc: (function() {
        const halfArc = 0.68;
        const segA = 28, segY = 4;
        const pos = [], norm = [], uvs = [], idx = [];
        let vOff = 0;
        const layers = [
            { rBot: 1.02, rTop: 0.96, hMult: 1.0 },
            { rBot: 0.93, rTop: 0.90, hMult: 0.76 }
        ];
        for (let L = 0; L < layers.length; L++) {
            const lay = layers[L];
            for (let i = 0; i <= segA; i++) {
                const u = i / segA;
                const theta = -halfArc + u * (halfArc * 2);
                const ct = Math.cos(theta), st = Math.sin(theta);
                const archProfile = Math.pow(Math.sin(u * Math.PI), 0.35);
                for (let j = 0; j <= segY; j++) {
                    const v = j / segY;
                    const rad = lay.rBot + (lay.rTop - lay.rBot) * v;
                    const h = v * lay.hMult * (0.45 + 0.55 * archProfile);
                    pos.push(ct * rad, h, st * rad);
                    norm.push(ct, 0.15, st);
                    uvs.push(u, v);
                }
            }
            const stride = segY + 1;
            for (let i = 0; i < segA; i++) {
                for (let j = 0; j < segY; j++) {
                    const a = vOff + i * stride + j;
                    const b = a + 1;
                    const c = a + stride;
                    const d = c + 1;
                    idx.push(a, b, c, b, d, c);
                }
            }
            vOff += (segA + 1) * stride;
        }
        return buildIndexedGeo(pos, norm, uvs, idx);

    })(),
    fireWallGround: (function() {
        const halfArc = 0.72, segA = 24, rIn = 0.80, rOut = 1.16;
        const pos = [], norm = [], uvs = [], idx = [];
        for (let i = 0; i <= segA; i++) {
            const u = i / segA;
            const theta = -halfArc + u * (halfArc * 2);
            const ct = Math.cos(theta), st = Math.sin(theta);
            pos.push(ct * rIn, 1.2, st * rIn, ct * rOut, 1.2, st * rOut);
            norm.push(0, 1, 0, 0, 1, 0);
            uvs.push(u, 0, u, 1);
        }
        for (let i = 0; i < segA; i++) {
            const p = i * 2;
            idx.push(p, p + 1, p + 2, p + 1, p + 3, p + 2);
        }
        return buildIndexedGeo(pos, norm, uvs, idx);

    })()
};

SharedGeo.box._uvKind = 'box';
SharedGeo.sphere._uvKind = 'sphere';
SharedGeo.cylinder._uvKind = 'cylinder';
SharedGeo.cone._uvKind = 'cone';
SharedGeo.icosahedron._uvKind = 'poly';
SharedGeo.torus._uvKind = 'torus';
SharedGeo.tetrahedron._uvKind = 'poly';
SharedGeo.planetSphere._uvKind = 'sphere';
SharedGeo.energyOrb._uvKind = 'prepacked';
SharedGeo.triLeg._uvKind = 'cone';

function createPlanetRingMaterial() {
    const mat = new THREE.MeshBasicMaterial({
        color: 0xff1a1a,
        transparent: true,
        opacity: 0.90,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide
    });
    mat.customProgramCacheKey = () => 'planet_ring_disc_v1';
    mat.onBeforeCompile = (shader) => {
        shader.uniforms.uTime = InteractiveGrassSystem.uniforms.uTime;
        shader.vertexShader = `
            varying vec2 vPRingUv;
        ` + shader.vertexShader.replace(
            '#include <begin_vertex>',
            `
            #include <begin_vertex>
            vPRingUv = uv;
            `
        );
        shader.fragmentShader = `
            uniform float uTime;
            varying vec2 vPRingUv;
        ` + shader.fragmentShader.replace(
            '#include <color_fragment>',
            `
            #include <color_fragment>
            float ang = vPRingUv.x * 6.2831853;
            float r = vPRingUv.y;
            float swirl = sin(ang * 6.0 - r * 7.0 - uTime * 7.5) * 0.5 + 0.5;
            float tongues = sin(ang * 12.0 + r * 5.0 + uTime * 9.5) * 0.5 + 0.5;
            float bands = 0.65 + 0.35 * sin(r * 18.8495 - uTime * 4.0);
            float outerLimit = 0.58 + 0.40 * (swirl * 0.6 + tongues * 0.4);
            float radialAlpha = smoothstep(0.0, 0.16, r) * (1.0 - smoothstep(outerLimit * 0.55, outerLimit, r));

            vec3 baseTint = diffuseColor.rgb;
            vec3 coreHot = mix(baseTint, vec3(1.0, 0.72, 0.35), (1.0 - r) * 0.65);
            vec3 flameEdge = baseTint * vec3(1.0, 0.16, 0.08);
            vec3 finalCol = mix(flameEdge, coreHot, clamp((1.0 - r) * 0.75 + swirl * 0.35, 0.0, 1.0)) * bands;
            diffuseColor = vec4(finalCol * 1.35, radialAlpha * diffuseColor.a);
            `
        );
    };
   return mat;
}

function createNovaRingMaterial(hexColor = 0x00ddff) {
    const mat = new THREE.MeshBasicMaterial({
        color: hexColor,
        transparent: true,
        opacity: 0.90,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide
    });
    mat.customProgramCacheKey = () => 'nova_smooth_wave_v2';
    mat.onBeforeCompile = (shader) => {
        shader.uniforms.uTime = InteractiveGrassSystem.uniforms.uTime;
        shader.vertexShader = `
            varying vec2 vNovaUv;
        ` + shader.vertexShader.replace(
            '#include <begin_vertex>',
            `
            #include <begin_vertex>
            vNovaUv = uv;
            `
        );
        shader.fragmentShader = `
            uniform float uTime;
            varying vec2 vNovaUv;
        ` + shader.fragmentShader.replace(
            '#include <color_fragment>',
            `
            #include <color_fragment>
            vec3 baseCol = diffuseColor.rgb;
            vec3 softCore = mix(baseCol * 1.35, vec3(1.0, 0.98, 1.0), 0.55);
            vec3 deepAura = baseCol * 0.45;
            float ang = vNovaUv.x * 6.2831853;

            // Flusso energetico lento, dolce e continuo (zero seghettature o pixel)
            float flow = 0.5 + 0.5 * sin(ang * 4.0 - uTime * 5.0 + cos(ang * 2.0 + uTime * 3.5));

            if (vNovaUv.y <= 1.0) {
                float r = vNovaUv.y;
                // Campana gaussiana morbida centrata a r = 0.72 con lunga scia sfumata verso l'interno
                float distToCrest = (r - 0.72) / 0.18;
                float mainWave = exp(-distToCrest * distToCrest * 1.6);
                float innerGlow = smoothstep(0.05, 0.68, r) * (1.0 - smoothstep(0.68, 0.95, r)) * 0.45;
                float outerFade = 1.0 - smoothstep(0.82, 1.0, r);

                float alpha = (mainWave * (0.78 + 0.22 * flow) + innerGlow) * outerFade * smoothstep(0.0, 0.18, r);
                vec3 col = mix(deepAura, baseCol, smoothstep(0.15, 0.65, r));
                col = mix(col, softCore, mainWave * (0.65 + 0.25 * flow));

                diffuseColor = vec4(col, alpha * diffuseColor.a);
            } else {
                float h = vNovaUv.y - 1.0;
                // Velo 3D verticale ultra-morbido che sfuma dolcemente verso l'alto
                float softHeight = 0.65 + 0.30 * flow;
                float vFade = max(0.0, 1.0 - (h / softHeight));
                vFade = vFade * vFade * (3.0 - 2.0 * vFade);
                float baseSoft = smoothstep(0.0, 0.15, h);

                float alpha = vFade * baseSoft * 0.65;
                vec3 col = mix(baseCol, softCore, (1.0 - h) * 0.55);
                diffuseColor = vec4(col, alpha * diffuseColor.a);
            }
            `
        );
    };
    return mat;
}

function createFireWallMaterials() {
    const wallMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.95,
        depthWrite: false,
        side: THREE.DoubleSide
    });
    wallMat.customProgramCacheKey = () => 'enemy_firewall_v1';
    wallMat.onBeforeCompile = (shader) => {
        shader.uniforms.uTime = InteractiveGrassSystem.uniforms.uTime;
        shader.vertexShader = `
            uniform float uTime;
            varying vec2 vFWallUv;
        ` + shader.vertexShader.replace(
            '#include <begin_vertex>',
            `
            #include <begin_vertex>
            vFWallUv = uv;
            float wave = sin(uv.x * 22.0 + uTime * 12.0) * 0.03 * uv.y;
            transformed.xz *= (1.0 + wave);
            `
        );
        shader.fragmentShader = `
            uniform float uTime;
            varying vec2 vFWallUv;
        ` + shader.fragmentShader.replace(
            '#include <color_fragment>',
            `
            #include <color_fragment>
            float u = vFWallUv.x;
            float h = vFWallUv.y;
            float edgeFade = pow(clamp(sin(u * 3.14159265), 0.0, 1.0), 0.45);

            float n1 = sin(u * 26.0 + sin(h * 6.0 - uTime * 13.0) * 1.6);
            float n2 = cos(u * 43.0 - uTime * 9.0 + cos(h * 8.0 - uTime * 15.0) * 1.3);
            float n3 = sin(u * 68.0 + h * 10.0 - uTime * 17.0);
            float fNoise = clamp(0.5 + 0.27 * n1 + 0.15 * n2 + 0.08 * n3, 0.0, 1.0);

            float maxH = (0.44 + 0.56 * pow(fNoise, 1.15)) * mix(0.45, 1.0, edgeFade);
            float alpha = smoothstep(maxH, maxH * 0.20, h) * smoothstep(0.0, 0.06, h) * edgeFade;

            float heat = clamp((1.0 - h / max(0.05, maxH)) * 0.85 + fNoise * 0.22, 0.0, 1.0);
            vec3 deepRed    = vec3(0.82, 0.03, 0.03);
            vec3 fireOrange = vec3(1.00, 0.26, 0.02);
            vec3 brightCore = vec3(1.00, 0.82, 0.30);
            vec3 col = mix(deepRed, fireOrange, smoothstep(0.18, 0.58, heat));
            col = mix(col, brightCore, smoothstep(0.68, 0.96, heat));

            diffuseColor = vec4(col, alpha * diffuseColor.a);
            `
        );
    };

    const glowMat = new THREE.MeshBasicMaterial({
        color: 0xff2600,
        transparent: true,
        opacity: 0.55,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide
    });
    glowMat.customProgramCacheKey = () => 'enemy_firewall_glow_v1';
    glowMat.onBeforeCompile = (shader) => {
        shader.vertexShader = `
            varying vec2 vFWGlowUv;
        ` + shader.vertexShader.replace(
            '#include <begin_vertex>',
            `
            #include <begin_vertex>
            vFWGlowUv = uv;
            `
        );
        shader.fragmentShader = `
            varying vec2 vFWGlowUv;
        ` + shader.fragmentShader.replace(
            '#include <color_fragment>',
            `
            #include <color_fragment>
            float arcFade = sin(vFWGlowUv.x * 3.14159265);
            float radFade = sin(vFWGlowUv.y * 3.14159265);
            diffuseColor.a *= (arcFade * radFade);
            `
        );
    };

    return { wallMat, glowMat };
}

window.GLOBAL_SCORCH_GEO = new THREE.PlaneGeometry(90, 90);
window.GLOBAL_SCORCH_GEO._isGlobalCached = true;

   const ProjMatClass = isTouchDevice ? THREE.MeshBasicMaterial : THREE.MeshPhongMaterial;
    function createOrbMaterial(hexColor, isBolt = false) {
        const mat = new THREE.MeshBasicMaterial({ color: hexColor });
        mat.customProgramCacheKey = () => isBolt ? 'bolt_arcane_v3' : 'orb_plasma_v3';
        mat.onBeforeCompile = (shader) => {
            shader.uniforms.uTime = (typeof InteractiveGrassSystem !== 'undefined' && InteractiveGrassSystem.uniforms)
                ? InteractiveGrassSystem.uniforms.uTime
                : { value: 0.0 };
            shader.uniforms.uBloomActive = (typeof InteractiveGrassSystem !== 'undefined' && InteractiveGrassSystem.uniforms)
                ? InteractiveGrassSystem.uniforms.uBloomActive
                : { value: 0.0 };
            shader.vertexShader = `
                varying float vOrbNdotV;
                varying vec3 vOrbPos;
            ` + shader.vertexShader.replace(
                '#include <project_vertex>',
                `
                #include <project_vertex>
                vOrbPos = position;
                vec3 orbN = normalize(normalMatrix * normal);
                vec3 orbV = normalize(-mvPosition.xyz);
                vOrbNdotV = clamp(abs(dot(orbN, orbV)), 0.0, 1.0);
                `
            );
            shader.fragmentShader = `
                uniform float uTime;
                uniform float uBloomActive;
                varying float vOrbNdotV;
                varying vec3 vOrbPos;
            ` + shader.fragmentShader.replace(
                '#include <color_fragment>',
                isBolt ? `
                #include <color_fragment>
                vec3 col = diffuseColor.rgb;
                float t = uTime * 5.2;
                float flow = 0.5 + 0.5 * sin(vOrbPos.y * 5.5 - t + cos(vOrbPos.x * 4.5 + vOrbPos.z * 4.5) * 1.3);
                float tipHot = smoothstep(-0.2, 0.95, vOrbPos.y);
                float invRim = 1.0 - vOrbNdotV;
                float rim = invRim * invRim;
                float bOn = clamp(uBloomActive, 0.0, 1.0);
                vec3 innerCol = col * mix(0.36, 1.05, flow * 0.55 + tipHot * 0.45);
                vec3 coreTip = mix(col * 1.22, vec3(1.0, 0.98, 0.92), mix(0.22, 0.10, bOn));
                vec3 outCol = mix(innerCol, coreTip, tipHot * vOrbNdotV * 0.42) + col * (rim * 0.72);
                diffuseColor.rgb = outCol * mix(1.06, 0.82, bOn);
                ` : `
                #include <color_fragment>
                vec3 col = diffuseColor.rgb;
                float t = uTime * 2.8;
                float w1 = sin(vOrbPos.x * 4.4 + t + cos(vOrbPos.y * 3.8 - t * 0.8));
                float w2 = cos(vOrbPos.z * 4.6 - t * 1.1 + sin(vOrbPos.x * 3.4 + vOrbPos.y * 4.0));
                float swirl = smoothstep(-0.28, 0.85, 0.5 * (w1 + w2));
                float invRim = 1.0 - vOrbNdotV;
                float rim = invRim * invRim;
                float spark = swirl * swirl * swirl * vOrbNdotV * 0.36;
                float bOn = clamp(uBloomActive, 0.0, 1.0);
                vec3 innerCol = col * mix(0.30, 0.96, swirl * 0.76 + vOrbNdotV * 0.24);
                vec3 outCol = innerCol + col * (rim * 0.78 + spark);
                diffuseColor.rgb = outCol * mix(1.06, 0.82, bOn);
                `
            );
        };
        return mat;
    }

    function createAuraDomeMaterial(hexColor) {
        const mat = new THREE.MeshBasicMaterial({
            color: hexColor,
            transparent: true,
            opacity: 0.34,
            depthWrite: false,
            side: THREE.BackSide,
            blending: THREE.AdditiveBlending
        });
        mat.customProgramCacheKey = () => 'aura_dome_fresnel_v1';
        mat.onBeforeCompile = (shader) => {
            shader.uniforms.uTime = (typeof InteractiveGrassSystem !== 'undefined' && InteractiveGrassSystem.uniforms)
                ? InteractiveGrassSystem.uniforms.uTime
                : { value: 0.0 };
            shader.uniforms.uBloomActive = (typeof InteractiveGrassSystem !== 'undefined' && InteractiveGrassSystem.uniforms)
                ? InteractiveGrassSystem.uniforms.uBloomActive
                : { value: 0.0 };
            shader.vertexShader = `
                varying float vDomeNdotV;
                varying float vDomeHeight;
                varying float vDomeAzimuth;
            ` + shader.vertexShader.replace(
                '#include <project_vertex>',
                `
                #include <project_vertex>
                vec3 dN = normal;
                #ifdef USE_INSTANCING
                    dN = mat3(instanceMatrix) * dN;
                #endif
                vec3 dViewN = normalize(normalMatrix * dN);
                vec3 dViewV = normalize(-mvPosition.xyz);
                vDomeNdotV = clamp(abs(dot(dViewN, dViewV)), 0.0, 1.0);
                vDomeHeight = clamp(position.y, 0.0, 1.0);
                vDomeAzimuth = atan(position.z, position.x);
                `
            );
            shader.fragmentShader = `
                uniform float uTime;
                uniform float uBloomActive;
                varying float vDomeNdotV;
                varying float vDomeHeight;
                varying float vDomeAzimuth;
            ` + shader.fragmentShader.replace(
                '#include <color_fragment>',
                `
                #include <color_fragment>
                float invRim = 1.0 - vDomeNdotV;
                float fresnel = invRim * invRim * (0.45 + 0.55 * invRim);
                float baseBand = (1.0 - smoothstep(0.0, 0.24, vDomeHeight)) * 0.65;
                float wave = 0.5 + 0.5 * sin(vDomeHeight * 18.0 - uTime * 3.2 + sin(vDomeAzimuth * 4.0 + uTime * 1.1) * 0.7);
                float energyRibbon = smoothstep(0.55, 0.96, wave) * (0.16 + 0.34 * fresnel) * (1.0 - vDomeHeight * 0.45);
                float topFade = 1.0 - smoothstep(0.74, 1.0, vDomeHeight);
                float bOn = clamp(uBloomActive, 0.0, 1.0);
                float alphaMask = (0.04 + fresnel * 0.85 + baseBand + energyRibbon) * topFade;
                diffuseColor.rgb *= mix(0.95, 0.74, bOn);
                diffuseColor.a *= clamp(alphaMask, 0.0, 1.0);
                `
            );
        };
        return mat;
    }

    const SharedMat = {

        // OTTIMIZZAZIONE TERMICA: alphaTest: 0.02 evita che la GPU calcoli i pixel neri/invisibili ai bordi estremi del glow, risparmiando fill-rate massicciamente
        spriteLevel: new THREE.SpriteMaterial({color: 0xffffff, map: GLOW_TEX, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, alphaTest: 0.02}),
        spriteRed: new THREE.SpriteMaterial({color: ESSENCE_COLORS.red, map: GLOW_TEX, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, alphaTest: 0.02}),
        spriteBlue: new THREE.SpriteMaterial({color: ESSENCE_COLORS.blue, map: GLOW_TEX, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, alphaTest: 0.02}),
        spriteGreen: new THREE.SpriteMaterial({color: ESSENCE_COLORS.green, map: GLOW_TEX, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, alphaTest: 0.02}),
        spriteWhite: new THREE.SpriteMaterial({color: 0xffffff, map: GLOW_TEX, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, alphaTest: 0.02}),
        spritePink: new THREE.SpriteMaterial({color: 0xff66bb, map: GLOW_TEX, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, alphaTest: 0.02}),
        spritePurple: new THREE.SpriteMaterial({color: 0xa855f7, map: GLOW_TEX, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, alphaTest: 0.02}),
        spriteBlood: new THREE.SpriteMaterial({color: 0xaa0000, map: GLOW_TEX, transparent: true, depthWrite: false, alphaTest: 0.05}),
        spriteDust: new THREE.SpriteMaterial({color: 0x2a1e16, map: GLOW_TEX, transparent: true, opacity: 0.6, depthWrite: false, alphaTest: 0.02}),
        spriteWoodDust: new THREE.SpriteMaterial({color: 0xd49452, map: GLOW_TEX, transparent: true, opacity: 0.55, blending: THREE.NormalBlending, depthWrite: false, alphaTest: 0.02}),
        spriteClayDust: new THREE.SpriteMaterial({color: 0xc9643e, map: GLOW_TEX, transparent: true, opacity: 0.58, blending: THREE.NormalBlending, depthWrite: false, alphaTest: 0.02}),
        spriteBlackSmoke: new THREE.SpriteMaterial({color: 0x050505, map: GLOW_TEX, transparent: true, opacity: 0.95, blending: THREE.NormalBlending, depthWrite: false, alphaTest: 0.05}),
        spriteAsh: new THREE.SpriteMaterial({color: 0x9498a1, map: (typeof ASH_TEX !== 'undefined' ? ASH_TEX : GLOW_TEX), transparent: true, opacity: 0.86, blending: THREE.NormalBlending, depthWrite: false, alphaTest: 0.04}),
        spriteAshDark: new THREE.SpriteMaterial({color: 0x2a2c32, map: (typeof ASH_TEX !== 'undefined' ? ASH_TEX : GLOW_TEX), transparent: true, opacity: 0.90, blending: THREE.NormalBlending, depthWrite: false, alphaTest: 0.04}),
        arrow: isTouchDevice
            ? new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true, emissive: 0x381915, emissiveIntensity: 0.45 })
            : new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, emissive: 0x2b1512, emissiveIntensity: 0.42, roughness: 0.34, metalness: 0.42, flatShading: true }),
        orcClub: new THREE.MeshStandardMaterial({color: 0x6e4b38, emissive: 0x200802, roughness: 0.82, map: ModelTextureFactory.getUtility('wood_club')}),
        playerArrow: createOrbMaterial(0xffd426, true),
        spriteYellow: new THREE.SpriteMaterial({color: 0xffff00, map: GLOW_TEX, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false}),
        homingArrow: createOrbMaterial(ESSENCE_COLORS.green, true),
        boneDart: isTouchDevice
            ? new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true, emissive: 0x520d22, emissiveIntensity: 0.48 })
            : new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, emissive: 0x4a0b1d, emissiveIntensity: 0.45, roughness: 0.34, metalness: 0.15, flatShading: true }),
        explosiveArrow: createOrbMaterial(ESSENCE_COLORS.red, false),
        chainLightning: createOrbMaterial(ESSENCE_COLORS.blue, true),
        enemyFireball: createOrbMaterial(0xff3808, false),
        enemyBolt: createOrbMaterial(0xb026ff, true),
        fireShape: createOrbMaterial(0xff5500, false),
   blobShadow: new THREE.MeshBasicMaterial({map: BLOB_SHADOW_TEX, color: 0x09180d, transparent: true, opacity: 0.75, depthWrite: false, alphaTest: 0.01, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2}),
   telegraph: new THREE.MeshBasicMaterial({ color: 0xff0000, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false }),

    prophetBeam: new THREE.MeshBasicMaterial({color: 0xff5500, transparent: true, opacity: 0.8, depthWrite: false}),
    prophetGlow: new THREE.MeshBasicMaterial({color: 0xff7700, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false}),
    prophetSpriteGlow: new THREE.SpriteMaterial({color: 0xff5500, map: GLOW_TEX, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false}),

    prophetShield: new THREE.MeshBasicMaterial({color: 0xff5500, transparent: true, opacity: 0.35, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false}),

   enemyDark: new THREE.MeshStandardMaterial({
        color: 0x464a54,
        roughness: 0.78,
        metalness: 0.14,
        map: ModelTextureFactory.getUtility('dark_iron'),
        bumpMap: isTouchDevice ? null : ModelTextureFactory.getUtility('dark_iron'),
        bumpScale: 0.06
    }),
    enemyEye: new THREE.MeshBasicMaterial({color: 0xff0000}),
    leaperTeeth: new THREE.MeshBasicMaterial({color: 0xffffff}),
    archerGlint: new THREE.SpriteMaterial({color: 0xffcc55, map: GLOW_TEX, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false}),
    ringWalkerEdge: new THREE.MeshBasicMaterial({color: 0xff2a1a, wireframe: true, transparent: true, opacity: 0.45}),
    arcanePrisonBars: new THREE.MeshBasicMaterial({color: 0x00f0ff, transparent: true, opacity: 0.88, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide}),
    dashLine: new THREE.MeshBasicMaterial({color: 0x00ffff, blending: THREE.AdditiveBlending, transparent: true}),
    auraBlueDome: createAuraDomeMaterial(0x0088ff),
    auraBlueRing: new THREE.MeshBasicMaterial({color: 0x00aaff, transparent: true, opacity: 0.8, depthWrite: false}),
    auraGreenDome: createAuraDomeMaterial(0x33ff00),
    auraGreenRing: new THREE.MeshBasicMaterial({color: 0x66ff33, transparent: true, opacity: 0.8, depthWrite: false}),
    auraRedDome: createAuraDomeMaterial(0xff0000),
    auraRedRing: new THREE.MeshBasicMaterial({color: 0xff3333, transparent: true, opacity: 0.8, depthWrite: false}),
    auraCorruptedDome: createAuraDomeMaterial(0xaa00ff),
    auraCorruptedRing: new THREE.MeshBasicMaterial({color: 0xcc33ff, transparent: true, opacity: 0.8, depthWrite: false}),
    prophetGem: new THREE.MeshBasicMaterial({color: 0xff5500}),
    golemHead: new THREE.MeshPhongMaterial({color: 0x002244, emissive: 0x00ffff, emissiveIntensity: 1.5, flatShading: true}),
    golemArmor: (typeof AppSettings !== 'undefined' && AppSettings.useMobileLimits)
        ? new THREE.MeshLambertMaterial({color: 0x455569, emissive: 0x07111c, map: ModelTextureFactory.getUtility('rune_steel')})
        : new THREE.MeshPhongMaterial({color: 0x455569, emissive: 0x07111c, map: ModelTextureFactory.getUtility('rune_steel'), shininess: 34, specular: 0x38526e, flatShading: true}),
    golemShieldFrame: (typeof AppSettings !== 'undefined' && AppSettings.useMobileLimits)
        ? new THREE.MeshLambertMaterial({color: 0x263447, emissive: 0x051423, map: ModelTextureFactory.getUtility('rune_steel')})
        : new THREE.MeshPhongMaterial({color: 0x263447, emissive: 0x051423, map: ModelTextureFactory.getUtility('rune_steel'), shininess: 46, specular: 0x4b7094, flatShading: true}),
    golemCore: new THREE.MeshPhongMaterial({color: 0x38f2ff, emissive: 0x00d9ff, emissiveIntensity: 1.4, flatShading: true}),
    golemShield: new THREE.MeshPhongMaterial({color: 0x00ffff, transparent: true, opacity: 0.42, emissive: 0x0088ff, flatShading: true}),
    golemShieldGlow: new THREE.SpriteMaterial({color: 0x00ffff, map: GLOW_TEX, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false}),
    iconTime: new THREE.SpriteMaterial({map: createAuraIcon('blue'), color: 0xffffff, transparent: true, depthWrite: false}),
    iconMountain: new THREE.SpriteMaterial({map: createAuraIcon('green'), color: 0xffffff, transparent: true, depthWrite: false}),
    iconHysteria: new THREE.SpriteMaterial({map: createAuraIcon('red'), color: 0xffffff, transparent: true, depthWrite: false}),
    iconCorrupted: new THREE.SpriteMaterial({map: createAuraIcon('corrupted'), color: 0xffffff, transparent: true, depthWrite: false}),
    iconAstralShield: new THREE.SpriteMaterial({map: createAuraIcon('astral_shield'), color: 0xffffff, transparent: true, depthWrite: false}),
    iconOverload: new THREE.SpriteMaterial({map: createAuraIcon('overload'), color: 0xffffff, transparent: true, depthWrite: false}),
    iconHerald: new THREE.SpriteMaterial({map: createAuraIcon('herald'), color: 0xffffff, transparent: true, depthWrite: false}),
    iconHunter: new THREE.SpriteMaterial({map: createAuraIcon('hunter'), color: 0xffffff, transparent: true, depthWrite: false}),
    iconJackpot: new THREE.SpriteMaterial({map: createAuraIcon('jackpot'), color: 0xffffff, transparent: true, depthWrite: false}),
    iconPortal: new THREE.SpriteMaterial({map: createAuraIcon('portal'), color: 0xffffff, transparent: true, depthWrite: false}),

    deadObelisk: (function() {
        const obTex = getPropTexture('obelisk');
        const obTrueCol = !!(obTex && obTex._isCustomAtlas);
        return new THREE.MeshStandardMaterial({
            color: obTrueCol ? 0x4a4e5c : 0x1c1e26,
            roughness: 0.84,
            metalness: 0.14,
            map: obTex,
            bumpMap: (isTouchDevice || obTrueCol) ? null : obTex,
            bumpScale: 0.12,
            vertexColors: !obTrueCol
        });
    })(),

    scorchMark: new THREE.MeshBasicMaterial({ map: BLOB_SHADOW_TEX, color: 0x000000, transparent: true, opacity: 0.85, depthWrite: false }),
    megaAuraDisc: new THREE.MeshBasicMaterial({ map: MEGA_AURA_TEX, color: 0xff1844, transparent: true, opacity: 0.78, blending: THREE.AdditiveBlending, depthWrite: false, alphaTest: 0.02 }),
    megaAuraRing: new THREE.MeshBasicMaterial({ color: 0xff2255, transparent: true, opacity: 0.88, blending: THREE.AdditiveBlending, depthWrite: false }),
    astralAuraDisc: new THREE.MeshBasicMaterial({ map: MEGA_AURA_TEX, color: 0x38bdf8, transparent: true, opacity: 0.48, blending: THREE.AdditiveBlending, depthWrite: false, alphaTest: 0.02 }),
    astralAuraRing: new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.90, blending: THREE.AdditiveBlending, depthWrite: false }),
    heraldAuraDisc: new THREE.MeshBasicMaterial({ map: MEGA_AURA_TEX, color: 0xfacc15, transparent: true, opacity: 0.34, blending: THREE.AdditiveBlending, depthWrite: false, alphaTest: 0.02 }),
    heraldAuraRing: new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false })
};
SharedMat.coin = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xffd15c,
    emissiveIntensity: 0.62,
    metalness: 0.35,
    roughness: 0.28
});
SharedMat.coinRim = new THREE.MeshStandardMaterial({
    color: 0xffd700,
    emissive: 0xaa6600,
    emissiveIntensity: 0.72,
    metalness: 0.85,
    roughness: 0.22
});

SharedGeo.crateBase = (function() {
    const remapRect = (geo, u0, v0, u1, v1, swapAxes = false, capRect = null) => {
        const ng = geo.index ? geo.toNonIndexed() : geo;
        ng.clearGroups();
        const uv = ng.attributes.uv;
        const nrm = ng.attributes.normal;
        for (let i = 0; i < uv.count; i++) {
            let u = uv.getX(i), v = uv.getY(i);
            const isCapY = capRect && nrm && Math.abs(nrm.getY(i)) > 0.85;
            if (isCapY) {
                uv.setXY(i, capRect[0] + u * (capRect[2] - capRect[0]), capRect[1] + v * (capRect[3] - capRect[1]));
            } else {
                if (swapAxes && nrm && Math.abs(nrm.getY(i)) > 0.85) {
                    const tmp = u; u = v; v = tmp;
                }
                uv.setXY(i, u0 + u * (u1 - u0), v0 + v * (v1 - v0));
            }
        }
        uv.needsUpdate = true;
        if (ng !== geo) geo.dispose();
        return ng;
    };
    const parts = [];
    // 1) Nucleo incassato in doghe di legno: isola UV dedicata in alto a sinistra (u 0..0.74, v 0.26..1.00)
    const core = new THREE.BoxGeometry(22.4, 22.4, 22.4);
    parts.push(remapRect(core, 0.005, 0.265, 0.735, 0.995));

    // 2) 4 montanti angolari verticali metallici -> fascia destra dedicata (u 0.76..1.00, v 0.26..1.00), cappucci top/bottom -> angolo in basso a destra (u 0.76..1.00, v 0.00..0.24)
    const addVertBeam = (px, pz) => {
        const b = new THREE.BoxGeometry(2.2, 24.0, 2.2);
        b.translate(px, 0, pz);
        parts.push(remapRect(b, 0.765, 0.265, 0.995, 0.995, false, [0.765, 0.005, 0.995, 0.235]));
    };
    // 3) 8 traverse perimetrali orizzontali metalliche -> fascia inferiore dedicata (u 0.00..0.74, v 0.00..0.24)
    const addHorizBeam = (sx, sz, py, px, pz, alongZ) => {
        const b = new THREE.BoxGeometry(sx, 2.2, sz);
        b.translate(px, py, pz);
        parts.push(remapRect(b, 0.005, 0.005, 0.735, 0.235, alongZ));
    };
    const p = 10.9;
    addVertBeam(-p, -p);
    addVertBeam( p, -p);
    addVertBeam(-p,  p);
    addVertBeam( p,  p);
    addHorizBeam(20.0, 2.2,  p, 0, -p, false);
    addHorizBeam(20.0, 2.2,  p, 0,  p, false);
    addHorizBeam(20.0, 2.2, -p, 0, -p, false);
    addHorizBeam(20.0, 2.2, -p, 0,  p, false);
    addHorizBeam(2.2, 20.0,  p, -p, 0, true);
    addHorizBeam(2.2, 20.0,  p,  p, 0, true);
    addHorizBeam(2.2, 20.0, -p, -p, 0, true);
    addHorizBeam(2.2, 20.0, -p,  p, 0, true);
    const merged = THREE.BufferGeometryUtils.mergeBufferGeometries(parts, false);
    merged.computeVertexNormals();
    parts.forEach(g => g.dispose());
    return merged;
})();
SharedGeo.crate = (typeof UVAtlasMapper !== 'undefined' && UVAtlasMapper.getCustomPropGeometry('crate', false)) || SharedGeo.crateBase;

SharedGeo.urnBase = (function() {
    const urnPoints = [
        new THREE.Vector2(0.0, 0.0),
        new THREE.Vector2(5.6, 0.0),
        new THREE.Vector2(7.6, 3.2),
        new THREE.Vector2(15.6, 13.5),
        new THREE.Vector2(15.2, 18.8),
        new THREE.Vector2(10.8, 24.0),
        new THREE.Vector2(5.6, 27.6),
        new THREE.Vector2(5.4, 31.6),
        new THREE.Vector2(7.8, 34.0),
        new THREE.Vector2(0.0, 34.0)
    ];
    // 12 facce low-poly nitide + 2 manici laterali stilizzati fusi in una singola draw-call InstancedMesh
    const lathe = new THREE.LatheGeometry(urnPoints, 12);
    lathe.translate(0, -17, 0);
    const parts = [];
    const baseBody = lathe.index ? lathe.toNonIndexed() : lathe;
    baseBody.clearGroups();
    if (baseBody !== lathe) lathe.dispose();
    // Corpo anfora: fascia superiore dedicata (v: 0.18..1.00) separata dai manici (zero sovrapposizioni UV)
    const bodyUv = baseBody.attributes.uv;
    for (let i = 0; i < bodyUv.count; i++) {
        bodyUv.setXY(i, bodyUv.getX(i), 0.18 + bodyUv.getY(i) * 0.82);
    }
    bodyUv.needsUpdate = true;
    parts.push(baseBody);

    const addHandle = (side) => {
        const hArc = new THREE.TorusGeometry(5.0, 1.22, 5, 8, Math.PI);
        hArc.rotateZ(side > 0 ? -Math.PI / 2 : Math.PI / 2);
        hArc.scale(1.15, 1.10, 0.90);
        hArc.rotateZ(side * 0.40);
        hArc.translate(side * 7.6, 6.6, 0);
        const nh = hArc.index ? hArc.toNonIndexed() : hArc;
        nh.clearGroups();
        const uv = nh.attributes.uv;
        // Manici laterali: fascia inferiore dedicata (v: 0.01..0.15) senza alcuna sovrapposizione col corpo!
        const uStart = side < 0 ? 0.02 : 0.52;
        const uSpan = 0.46;
        for (let i = 0; i < uv.count; i++) {
            uv.setXY(i, uStart + uv.getX(i) * uSpan, 0.01 + uv.getY(i) * 0.14);
        }
        uv.needsUpdate = true;
        if (nh !== hArc) hArc.dispose();
        parts.push(nh);
    };
    addHandle(-1);
    addHandle(1);

    const merged = THREE.BufferGeometryUtils.mergeBufferGeometries(parts, false);
    merged.computeVertexNormals();
    parts.forEach(g => g.dispose());
    return merged;
})();
SharedGeo.urn = (typeof UVAtlasMapper !== 'undefined' && UVAtlasMapper.getCustomPropGeometry('urn', false)) || SharedGeo.urnBase;

SharedMat.crate = new THREE.MeshPhongMaterial({ map: getPropTexture('crate'), shininess: 14, flatShading: true });
SharedMat.urn = new THREE.MeshPhongMaterial({ map: getPropTexture('urn'), shininess: 32, flatShading: true });

// Materiali e geometrie condivise per Pool (Essence, Entity auras, Coin, ExtraLife) e sprite dinamici
SharedGeo.coinGlow = new THREE.PlaneGeometry(55, 55);
SharedGeo.dropGlow = new THREE.PlaneGeometry(35, 35);
SharedMat.coinGlow = new THREE.MeshBasicMaterial({ map: GLOW_TEX, color: 0xffaa00, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
SharedMat.heart = new THREE.MeshStandardMaterial({ color: 0xff5a7a, emissive: 0xff1648, roughness: 0.18, metalness: 0.25, emissiveIntensity: 1.35, flatShading: true });
SharedMat.heartGlow = new THREE.MeshBasicMaterial({ map: GLOW_TEX, color: 0xff3366, transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending, depthWrite: false });

SharedMat.spriteGoblinGlow = new THREE.SpriteMaterial({ color: 0xff5500, map: GLOW_TEX, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
SharedMat.goblinWings = new THREE.MeshBasicMaterial({ color: 0xff0055, wireframe: true, transparent: true, opacity: 0.85 });
SharedMat.trapperAuraGlow = new THREE.MeshBasicMaterial({ map: GLOW_TEX, color: 0x38bdf8, transparent: true, opacity: 0.52, blending: THREE.AdditiveBlending, depthWrite: false });
SharedMat.purpleCrystal = new THREE.MeshStandardMaterial({ color: 0xf3e8ff, emissive: 0xa855f7, emissiveIntensity: 2.2, metalness: 0.9, roughness: 0.1 });

const _entAuraHex = { blue: 0x00aaff, green: 0x66ff33, red: 0xff3333, corrupted: 0xcc33ff };
Object.keys(_entAuraHex).forEach(k => {
    const hex = _entAuraHex[k];
    SharedMat['entAuraRing_' + k] = new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending });
    SharedMat['entAuraGlow_' + k] = new THREE.MeshBasicMaterial({ map: GLOW_TEX, color: hex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
});
function createEssenceOrbMaterial(hex) {
    const mat = new THREE.MeshBasicMaterial({ color: hex });
    mat.customProgramCacheKey = () => 'essence_arcane_orb_v1';
    mat.onBeforeCompile = (shader) => {
        shader.uniforms.uTime = (typeof InteractiveGrassSystem !== 'undefined' && InteractiveGrassSystem.uniforms)
            ? InteractiveGrassSystem.uniforms.uTime
            : { value: 0.0 };
        shader.uniforms.uBloomActive = (typeof InteractiveGrassSystem !== 'undefined' && InteractiveGrassSystem.uniforms)
            ? InteractiveGrassSystem.uniforms.uBloomActive
            : { value: 0.0 };
        shader.vertexShader = `
            varying vec3 vEssPos;
            varying float vEssNdotV;
        ` + shader.vertexShader.replace(
            '#include <project_vertex>',
            `
            #include <project_vertex>
            vEssPos = position;
            vec3 essN = normalize(normalMatrix * normal);
            vec3 essV = normalize(-mvPosition.xyz);
            vEssNdotV = clamp(abs(dot(essN, essV)), 0.0, 1.0);
            `
        );
        shader.fragmentShader = `
            uniform float uTime;
            uniform float uBloomActive;
            varying vec3 vEssPos;
            varying float vEssNdotV;
        ` + shader.fragmentShader.replace(
            '#include <color_fragment>',
            `
            #include <color_fragment>
            vec3 col = diffuseColor.rgb;
            float t = uTime * 1.65;
            float w1 = sin(vEssPos.x * 4.2 + t + cos(vEssPos.y * 3.6 - t * 0.7));
            float w2 = cos(vEssPos.z * 4.5 - t * 1.1 + sin(vEssPos.x * 3.2 + vEssPos.y * 3.8));
            float swirl = smoothstep(-0.25, 0.85, 0.5 * (w1 + w2));
            float bOn = clamp(uBloomActive, 0.0, 1.0);
            vec3 innerCol = col * mix(0.26, 0.90, swirl * 0.78 + vEssNdotV * 0.22);
            float invRim = 1.0 - vEssNdotV;
            float rim = invRim * invRim;
            float spark = swirl * swirl * swirl * vEssNdotV * 0.34;
            vec3 outCol = innerCol + col * (rim * 0.76 + spark);
            diffuseColor.rgb = outCol * mix(1.05, 0.80, bOn);
            `
        );
    };
    return mat;
}
function createEssenceAuraShellMaterial(hex) {
    const mat = new THREE.MeshBasicMaterial({
        color: hex,
        transparent: true,
        opacity: 1.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false
    });
    mat.customProgramCacheKey = () => 'essence_arcane_shell_v2';
    mat.onBeforeCompile = (shader) => {
        shader.uniforms.uTime = (typeof InteractiveGrassSystem !== 'undefined' && InteractiveGrassSystem.uniforms)
            ? InteractiveGrassSystem.uniforms.uTime
            : { value: 0.0 };
        shader.uniforms.uBloomActive = (typeof InteractiveGrassSystem !== 'undefined' && InteractiveGrassSystem.uniforms)
            ? InteractiveGrassSystem.uniforms.uBloomActive
            : { value: 0.0 };
        shader.vertexShader = `
            varying vec3 vShellPos;
            varying float vShellNdotV;
        ` + shader.vertexShader.replace(
            '#include <project_vertex>',
            `
            #include <project_vertex>
            vShellPos = position;
            vec3 shN = normalize(normalMatrix * normal);
            vec3 shV = normalize(-mvPosition.xyz);
            vShellNdotV = clamp(abs(dot(shN, shV)), 0.0, 1.0);
            `
        );
        shader.fragmentShader = `
            uniform float uTime;
            uniform float uBloomActive;
            varying vec3 vShellPos;
            varying float vShellNdotV;
        ` + shader.fragmentShader.replace(
            '#include <color_fragment>',
            `
            #include <color_fragment>
            float glowBand = smoothstep(0.0, 0.52, vShellNdotV) * smoothstep(0.92, 0.48, vShellNdotV);
            float pulse = 0.84 + 0.16 * sin(uTime * 3.4 + vShellPos.y * 4.0);
            float bOn = clamp(uBloomActive, 0.0, 1.0);
            diffuseColor.rgb *= mix(0.90, 0.66, bOn);
            diffuseColor.a = glowBand * pulse * mix(0.56, 0.42, bOn);
            `
        );
    };
    return mat;
}
ESSENCE_TYPES.forEach(t => {
    const hex = ESSENCE_COLORS[t];
    SharedMat['essenceCore_' + t] = createEssenceOrbMaterial(hex);
    SharedMat['essenceHalo_' + t] = createEssenceAuraShellMaterial(hex);
    SharedMat['essenceMotes_' + t] = new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity: 0.92 });
    SharedMat['essenceGlow_' + t] = new THREE.MeshBasicMaterial({ map: GLOW_TEX, color: hex, transparent: true, opacity: 0.34, blending: THREE.AdditiveBlending, depthWrite: false, alphaTest: 0.02 });
});

const SharedGeoSet = new Set(Object.values(SharedGeo));
const SharedMatSet = new Set(Object.values(SharedMat));
function applyCharacterShader(material, rimStrength = 0.65) {
    if (!material._elemRimUniform) {
        material._elemRimUniform = { value: new THREE.Vector4(0, 0, 0, 0) };
    }
    material.customProgramCacheKey = () => 'char_rim_atmos5_' + rimStrength.toFixed(2);
    material.onBeforeCompile = (shader) => {
        shader.uniforms.uUltra = (typeof PcUltraGraphics !== 'undefined') ? PcUltraGraphics.uUltra : { value: 0.0 };
        shader.uniforms.uRimColor = (typeof PcUltraGraphics !== 'undefined' && PcUltraGraphics.uRimColor) ? PcUltraGraphics.uRimColor : { value: new THREE.Color(0x9ee8a8) };
        shader.uniforms.uRimIntensity = (typeof PcUltraGraphics !== 'undefined' && PcUltraGraphics.uRimIntensity) ? PcUltraGraphics.uRimIntensity : { value: 0.48 };
        shader.uniforms.uElemRim = material._elemRimUniform;
        shader.uniforms.uTime = (typeof InteractiveGrassSystem !== 'undefined' && InteractiveGrassSystem.uniforms) ? InteractiveGrassSystem.uniforms.uTime : { value: 0.0 };
        // Calcola Altezza in World-Space e Rim Light Fresnel nel Vertex Shader: compatibile con MeshLambertMaterial (Mobile), MeshPhongMaterial, MeshStandardMaterial (Player) e riflesso scale.y=-1 di DeathSceneSystem
        shader.vertexShader = `
            varying float vCharHeight;
            varying float vCharRim;
            varying float vCharRawRim;
        ` + shader.vertexShader.replace(
            '#include <project_vertex>',
            `
            #include <project_vertex>
            vec4 charWPos = modelMatrix * vec4( transformed, 1.0 );
            vCharHeight = clamp( abs( charWPos.y ) / 36.0, 0.0, 1.0 );
            vec3 charN = normalize( transformedNormal );
            vec3 charV = normalize( -mvPosition.xyz );
            float rawRim = 1.0 - max( dot( charV, charN ), 0.0 );
            vCharRawRim = rawRim;
            vCharRim = smoothstep( 0.46, 0.98, rawRim );
            `
        );
        const fragHook = shader.fragmentShader.includes('#include <tonemapping_fragment>')
            ? '#include <tonemapping_fragment>'
            : '#include <dithering_fragment>';
        shader.fragmentShader = `
            uniform float uUltra;
            uniform vec3 uRimColor;
            uniform float uRimIntensity;
            uniform vec4 uElemRim;
            uniform float uTime;
            varying float vCharHeight;
            varying float vCharRim;
            varying float vCharRawRim;
        ` + shader.fragmentShader.replace(
            fragHook,
            `
            // 1. Gradiente Verticale in World-Space (Ambient Occlusion ai piedi, luce sulla testa)
            float hLo = mix(0.56, 0.50, uUltra);
            float hHi = mix(1.14, 1.07, uUltra);
            gl_FragColor.rgb *= mix(hLo, hHi, vCharHeight);

            // 2. Rim Light Fresnel colorato dal bioma / Ascensione: silhouette staccata dallo sfondo a costo zero (polinomiale veloce fuori Ultra)
            float rClamped = clamp(vCharRawRim, 0.0, 1.0);
            float fresnelCore = rClamped * rClamped * (0.65 + 0.35 * rClamped);
            float rimMask = mix(max(vCharRim * 0.72, fresnelCore), smoothstep(0.48, 0.94, vCharRawRim) * 0.80, uUltra) * (0.42 + 0.58 * vCharHeight);
            vec3 rimHue = mix(gl_FragColor.rgb * 0.85 + vec3(0.08), uRimColor, 0.58);
            gl_FragColor.rgb += rimHue * rimMask * (${rimStrength.toFixed(2)} * uRimIntensity);

            // 3. Rim Elementale Ghiaccio (uElemRim.w > 0) / Fuoco (uElemRim.w < 0) per leggibilità immediata degli stati
            if (uElemRim.w > 0.01) {
                float iceEdge = pow(clamp(vCharRawRim, 0.0, 1.0), 1.65);
                float iceSparkle = 0.86 + 0.14 * sin(vCharHeight * 24.0 + uTime * 3.8);
                vec3 iceCol = mix(uElemRim.rgb, vec3(0.92, 0.98, 1.0), iceEdge * 0.42);
                gl_FragColor.rgb = mix(gl_FragColor.rgb, gl_FragColor.rgb * vec3(0.74, 0.92, 1.08), min(0.55, uElemRim.w * 0.45));
                gl_FragColor.rgb += iceCol * (iceEdge * 0.92 + 0.10) * uElemRim.w * iceSparkle;
            } else if (uElemRim.w < -0.01) {
                float fireStr = -uElemRim.w;
                float fireEdge = pow(clamp(vCharRawRim, 0.0, 1.0), 1.80);
                float fireFlicker = 0.78 + 0.26 * sin(uTime * 14.0 - vCharHeight * 11.0) + 0.12 * cos(uTime * 23.0 - vCharHeight * 17.0);
                float climbMask = 0.72 + 0.48 * (1.0 - vCharHeight * 0.45);
                vec3 fireCol = mix(uElemRim.rgb, vec3(1.0, 0.90, 0.34), fireEdge * 0.48);
                gl_FragColor.rgb += fireCol * fireEdge * fireStr * fireFlicker * climbMask;
            }

            float inkEdge = smoothstep(0.86, 0.99, vCharRawRim) * uUltra;
            gl_FragColor.rgb *= mix(1.0, 0.65, inkEdge);

            ${fragHook}
            `
        );
    };
    return material;
}

const ModelFactory = {
    setupShadows(mesh) {
        mesh.traverse(c => {
            if (c.isMesh) {
                const m = Array.isArray(c.material) ? c.material[0] : c.material;
                const isHolo = !!(m && (
                    m.wireframe ||
                    m.blending === THREE.AdditiveBlending ||
                    m.depthWrite === false ||
                    (m.transparent && m.opacity < 0.75)
                ));
                c.castShadow = !isHolo;
                c.receiveShadow = !isHolo;
            }
        });
    },
    buildPlayer(mat, gemMat) {
        let skin = SkinSystem.getCurrentSkin();
        let geos = PlayerGeometryBuilder.getGeometries(skin.id);
        let skinTex = getSkinTexture(skin.id);
        let cfg = getSkinMatConfig(skin.id);
        let group = new THREE.Group();

        let body = new THREE.Mesh(geos.body, mat);
        body.position.y = 12; // Centro di rotazione sul busto: non compenetra mai sciarpa o testa
        const useCustomSkinTex = !!(skinTex && skinTex._isCustomAtlas);

        const skipRimExport = !!(typeof window !== 'undefined' && window._isUVExportBuild);
        let headMat = new THREE.MeshStandardMaterial({color: useCustomSkinTex ? 0xffffff : skin.colors.head, emissive: useCustomSkinTex ? 0x000000 : 0x222222, emissiveIntensity: useCustomSkinTex ? 0.0 : 1.0, roughness: useCustomSkinTex ? Math.max(cfg.headRough, 0.74) : cfg.headRough, metalness: useCustomSkinTex ? Math.min(cfg.headMetal, 0.06) : cfg.headMetal, map: skinTex});
        if (!skipRimExport) applyCharacterShader(headMat, 0.52);
        let head = new THREE.Mesh(geos.head, headMat);
        head.position.y = 17;

        let scarfMat = new THREE.MeshStandardMaterial({color: useCustomSkinTex ? 0xffffff : skin.colors.scarf, roughness: cfg.scarfRough, metalness: cfg.scarfMetal, map: skinTex, bumpMap: AppSettings.useMobileLimits ? null : skinTex, bumpScale: 0.05});
        if (!skipRimExport) applyCharacterShader(scarfMat, 0.56);
        let scarf = new THREE.Mesh(geos.scarf, scarfMat);
        scarf.position.y = 12;

        let weaponGroup = new THREE.Group();
        weaponGroup.rotation.order = 'YXZ';
        weaponGroup.position.set(12, 16, 8);
        let rest = PlayerGeometryBuilder.getRestPose(skin.id);
        weaponGroup.rotation.set(rest.rx, rest.ry, rest.rz);
        let staffMat = new THREE.MeshStandardMaterial({color: useCustomSkinTex ? 0xffffff : skin.colors.staff, roughness: cfg.staffRough, metalness: cfg.staffMetal, map: skinTex});
        let staff = new THREE.Mesh(geos.staff, staffMat);
        let gemOff = PlayerGeometryBuilder.getWeaponGemOffset(skin.id);
        const useCenteredGemHalo = !(typeof window !== 'undefined' && window._isUVExportBuild);
        const gemData = useCenteredGemHalo ? PlayerGeometryBuilder.getCenteredPart(geos.gem) : { geo: geos.gem, offset: { x: 0, y: 0, z: 0 } };
        const haloData = useCenteredGemHalo ? PlayerGeometryBuilder.getCenteredPart(geos.halo) : { geo: geos.halo, offset: { x: 0, y: 0, z: 0 } };
        let staffGem = new THREE.Mesh(gemData.geo, gemMat);
        staffGem.position.set(gemData.offset.x, gemOff.y + gemData.offset.y, gemOff.z + gemData.offset.z);
        let halo = new THREE.Mesh(haloData.geo, gemMat);
        halo.position.set(haloData.offset.x, gemOff.y + haloData.offset.y, gemOff.z + haloData.offset.z);
        weaponGroup.add(staff, staffGem, halo);

        let accentMesh = new THREE.Mesh(geos.accent || SharedGeo.box, gemMat);
        accentMesh.visible = !!geos.accent;
        body.add(accentMesh);
        body.add(head, scarf);

        let headAccentMesh = new THREE.Mesh(geos.headAccent || SharedGeo.box, gemMat);
        headAccentMesh.visible = !!geos.headAccent;
        head.add(headAccentMesh);

        let hatBandMesh = new THREE.Mesh(geos.hatBand || SharedGeo.box, scarfMat);
        hatBandMesh.visible = !!geos.hatBand;
        head.add(hatBandMesh);

        group.add(body, weaponGroup);
        this.setupShadows(group);

        // Particellare Aura Sfumato 100% GPU (Usa GLOW_TEX come le lucciole del gioco, 0 costo CPU, 1 Draw Call)
        let auraMat = new THREE.MeshBasicMaterial({
            map: GLOW_TEX,
            color: 0xffff00,
            transparent: true,
            opacity: 0.40,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        });
        auraMat.customProgramCacheKey = () => 'player_aura_v1';
        auraMat.onBeforeCompile = (shader) => {
            shader.uniforms.uTime = InteractiveGrassSystem.uniforms.uTime;
            shader.vertexShader = `
                uniform float uTime;
                varying float vAuraAlpha;
            ` + shader.vertexShader;
            shader.vertexShader = shader.vertexShader.replace(
                '#include <project_vertex>',
                `
                float seed = floor(position.z + 0.5);
                vec2 corner = position.xy;

                // Ciclo lento e delicato con dissolvenza morbida in entrata e uscita
                float speed = 0.32 + mod(seed, 5.0) * 0.06;
                float cycle = fract(uTime * speed + seed * 0.618034);
                float fade = sin(cycle * 3.14159265);
                vAuraAlpha = fade * fade;

                // Fluttuazione leggera attorno al mantello (stile braci / lucciole eteree)
                float angle = seed * 2.39996 + uTime * (0.35 + mod(seed, 3.0) * 0.12) * (mod(seed, 2.0) < 0.5 ? 1.0 : -1.0);
                float radius = 6.5 + mod(seed, 4.0) * 2.0 + sin(cycle * 6.2831 + seed) * 1.8;
                vec3 moteCenter = vec3(
                    cos(angle) * radius,
                    -8.0 + cycle * 26.0,
                    sin(angle) * radius
                );

                // Billboarding 2D automatico verso la telecamera (identico a THREE.Sprite)
                vec4 mvPosition = modelViewMatrix * vec4(moteCenter, 1.0);
                float moteSize = (5.0 + mod(seed, 3.0) * 2.0) * fade;
                mvPosition.xy += corner * moteSize;
                gl_Position = projectionMatrix * mvPosition;
                `
            );
            shader.fragmentShader = `
                varying float vAuraAlpha;
            ` + shader.fragmentShader;
            shader.fragmentShader = shader.fragmentShader.replace(
                '#include <color_fragment>',
                `
                #include <color_fragment>
                diffuseColor.a *= vAuraAlpha;
                `
            );
        };

        let auraMesh = new THREE.Mesh(geos.aura || SharedGeo.box, auraMat);
        auraMesh.matrixAutoUpdate = false;
        auraMesh.updateMatrix();
        auraMesh.frustumCulled = false;
        auraMesh.castShadow = false;
        auraMesh.receiveShadow = false;
        auraMesh.visible = !!geos.aura;
        body.add(auraMesh);

        return { group, staffGem, halo, weaponGroup, body, head, scarf, staff, accentMesh, headAccentMesh, hatBandMesh, auraMesh, auraMat };
    },
    buildEnemy(type, size, mat, options = null) {
        if (SharedMat._accentMobileLimits !== AppSettings.useMobileLimits) {
            SharedMat._accentMobileLimits = AppSettings.useMobileLimits;
            ['pyroObsidian', 'trapperIceSpike', 'trapperIceBright', 'rollerSpike'].forEach(k => {
                if (SharedMat[k]) {
                    SharedMatSet.delete(SharedMat[k]);
                    SharedMat[k].dispose();
                    SharedMat[k] = null;
                }
            });
        }
        let group = new THREE.Group(); let parts = {};
        let darkMat = SharedMat.enemyDark;
       if (type === 'goblin') {
            if (!SharedMat.spriteGoblinGlow) {
                SharedMat.spriteGoblinGlow = new THREE.SpriteMaterial({color: 0xff5500, map: GLOW_TEX, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false});
                if (typeof SharedMatSet !== 'undefined') SharedMatSet.add(SharedMat.spriteGoblinGlow);
            }
            if (!SharedMat.goblinWings) {
                SharedMat.goblinWings = new THREE.MeshBasicMaterial({color: 0xff0055, wireframe: true, transparent: true, opacity: 0.85});
                if (typeof SharedMatSet !== 'undefined') SharedMatSet.add(SharedMat.goblinWings);
            }

            let pivot = new THREE.Group();
            pivot.position.y = size * 1.35;

            // Scafo Imp-Bomba affusolato con corna, occhi feroci e anello esplosivo (ruota su Z come un dardo)
            let body = new THREE.Group();
            let hull = new THREE.Mesh(SharedGeo.icosahedron, mat);
            hull.scale.set(size * 0.96, size * 0.86, size * 1.15);
            let nose = new THREE.Mesh(SharedGeo.cone, mat);
            nose.rotation.x = Math.PI / 2;
            nose.scale.set(size * 0.68, size * 1.25, size * 0.68);
            nose.position.set(0, 0, size * 1.22);
            let tailCone = new THREE.Mesh(SharedGeo.cone, darkMat);
            tailCone.rotation.x = -Math.PI / 2;
            tailCone.scale.set(size * 0.56, size * 0.95, size * 0.56);
            tailCone.position.set(0, 0, -size * 1.05);
            let band = new THREE.Mesh(SharedGeo.torus, darkMat);
            band.scale.set(size * 0.92, size * 0.92, size * 0.72);
            let gEyeL = new THREE.Mesh(SharedGeo.box, SharedMat.enemyEye);
            gEyeL.scale.set(size * 0.26, size * 0.14, size * 0.18);
            gEyeL.position.set(-size * 0.34, size * 0.28, size * 0.86);
            gEyeL.rotation.z = -0.32;
            let gEyeR = new THREE.Mesh(SharedGeo.box, SharedMat.enemyEye);
            gEyeR.scale.set(size * 0.26, size * 0.14, size * 0.18);
            gEyeR.position.set(size * 0.34, size * 0.28, size * 0.86);
            gEyeR.rotation.z = 0.32;
            let gHornL = new THREE.Mesh(SharedGeo.cone, darkMat);
            gHornL.scale.set(size * 0.16, size * 0.78, size * 0.16);
            gHornL.position.set(-size * 0.48, size * 0.68, -size * 0.18);
            gHornL.rotation.set(-0.65, 0, 0.52);
            let gHornR = new THREE.Mesh(SharedGeo.cone, darkMat);
            gHornR.scale.set(size * 0.16, size * 0.78, size * 0.16);
            gHornR.position.set(size * 0.48, size * 0.68, -size * 0.18);
            gHornR.rotation.set(-0.65, 0, -0.52);
            body.add(hull, nose, tailCone, band, gEyeL, gEyeR, gHornL, gHornR);

            // Ali a rotore energetico a doppia lama angolare (ruotano su Y)
            let wings = new THREE.Group();
            for (let s = -1; s <= 1; s += 2) {
                let blade = new THREE.Mesh(SharedGeo.cone, darkMat);
                blade.scale.set(size * 0.38, size * 1.95, size * 0.12);
                blade.position.set(s * size * 1.25, size * 0.10, -size * 0.08);
                blade.rotation.set(0.18, 0, -s * 1.32);
                let energyFin = new THREE.Mesh(SharedGeo.cone, SharedMat.goblinWings);
                energyFin.scale.set(size * 0.52, size * 2.25, size * 0.14);
                energyFin.position.set(s * size * 1.38, size * 0.14, -size * 0.10);
                energyFin.rotation.set(0.18, 0, -s * 1.32);
                wings.add(blade, energyFin);
            }

            let glow = new THREE.Sprite(SharedMat.spriteGoblinGlow);
            glow.scale.set(size * 3.8, size * 3.8, 1);

            let chargeGlow = new THREE.Sprite(SharedMat.spriteWhite);
            chargeGlow.scale.set(size * 6.5, size * 6.5, 1);
            chargeGlow.visible = false;

            pivot.add(body, wings, glow, chargeGlow);
            group.add(pivot);

            parts.pivot = pivot;
            parts.body = body;
            parts.wings = wings;
            parts.glow = glow;
            parts.chargeGlow = chargeGlow;
        }
        else if (type === 'slime' || type === 'slime_mini') {
            // Classica cupola gelatinosa morbida con occhi scuri ancorati al corpo (rimbalzano insieme alla gelatina!)
            let body = new THREE.Mesh(SharedGeo.sphere, mat);
            body.scale.set(size * 1.5, size * 0.8, size * 1.5);
            body.position.y = size * 0.8;

            let eyeL = new THREE.Mesh(SharedGeo.sphere, darkMat);
            eyeL.scale.set(0.20, 0.375, 0.135);
            eyeL.position.set(-0.40, 0.375, 0.86);

            let eyeR = new THREE.Mesh(SharedGeo.sphere, darkMat);
            eyeR.scale.set(0.20, 0.375, 0.135);
            eyeR.position.set(0.40, 0.375, 0.86);

            let glintL = new THREE.Mesh(SharedGeo.box, SharedMat.leaperTeeth);
            glintL.scale.set(0.06, 0.11, 0.05);
            glintL.position.set(-0.34, 0.50, 0.985);

            let glintR = new THREE.Mesh(SharedGeo.box, SharedMat.leaperTeeth);
            glintR.scale.set(0.06, 0.11, 0.05);
            glintR.position.set(0.46, 0.50, 0.985);

            body.add(eyeL, eyeR, glintL, glintR);

            if (!SharedMat.spritePurple) {
                SharedMat.spritePurple = new THREE.SpriteMaterial({color: 0xaa00ff, map: GLOW_TEX, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false});
                if (typeof SharedMatSet !== 'undefined') SharedMatSet.add(SharedMat.spritePurple);
            }
            let glow = new THREE.Sprite(SharedMat.spritePurple);
            glow.scale.set(size * 5, size * 5, 1);
            glow.position.y = size * 0.8;

            group.add(body, glow);
            parts.body = body;
        } else if (type === 'orc') {
            // Gambe tozze da bruto con stivali corazzati
            const buildOrcLeg = (side) => {
                const legPivot = new THREE.Group();
                legPivot.position.set(side * size * 0.56, size * 0.78, 0);
                let thigh = new THREE.Mesh(SharedGeo.box, mat);
                thigh.scale.set(size * 0.50, size * 0.48, size * 0.54);
                thigh.position.set(0, -size * 0.22, 0);
                let boot = new THREE.Mesh(SharedGeo.box, darkMat);
                boot.scale.set(size * 0.62, size * 0.36, size * 0.72);
                boot.position.set(0, -size * 0.58, size * 0.08);
                legPivot.add(thigh, boot);
                return legPivot;
            };
            let legL = buildOrcLeg(-1);
            let legR = buildOrcLeg(1);

            // Busto ingobbito massiccio con cintura e spallaccio asimmetrico
            let belt = new THREE.Mesh(SharedGeo.box, darkMat);
            belt.scale.set(size * 1.44, size * 0.36, size * 0.96);
            belt.position.set(0, size * 0.92, 0);

            let torso = new THREE.Mesh(SharedGeo.box, mat);
            torso.scale.set(size * 1.92, size * 1.18, size * 1.12);
            torso.position.set(0, size * 1.56, size * 0.04);
            torso.rotation.x = 0.12;

            let buckle = new THREE.Mesh(SharedGeo.box, SharedMat.golemShieldFrame);
            buckle.scale.set(size * 0.40, size * 0.34, size * 0.14);
            buckle.position.set(0, size * 0.92, size * 0.50);

            let shoulderPad = new THREE.Mesh(SharedGeo.box, darkMat);
            shoulderPad.scale.set(size * 0.76, size * 0.34, size * 0.88);
            shoulderPad.position.set(-size * 1.10, size * 2.16, size * 0.02);
            shoulderPad.rotation.z = 0.28;

            let padSpike = new THREE.Mesh(SharedGeo.cone, SharedMat.leaperTeeth);
            padSpike.scale.set(size * 0.14, size * 0.44, size * 0.14);
            padSpike.position.set(-size * 1.24, size * 2.48, size * 0.02);
            padSpike.rotation.z = 0.36;

            // Testa incassata, orecchie a punta, arcata scura, occhi rossi e doppie zanne
            let head = new THREE.Mesh(SharedGeo.box, mat);
            head.scale.set(size * 0.88, size * 0.74, size * 0.82);
            head.position.set(0, size * 2.38, size * 0.26);

            let earL = new THREE.Mesh(SharedGeo.cone, mat);
            earL.scale.set(size * 0.15, size * 0.44, size * 0.12);
            earL.position.set(-size * 0.58, size * 2.44, size * 0.22);
            earL.rotation.set(0, 0, 1.18);

            let earR = new THREE.Mesh(SharedGeo.cone, mat);
            earR.scale.set(size * 0.15, size * 0.44, size * 0.12);
            earR.position.set(size * 0.58, size * 2.44, size * 0.22);
            earR.rotation.set(0, 0, -1.18);

            let brow = new THREE.Mesh(SharedGeo.box, darkMat);
            brow.scale.set(size * 0.96, size * 0.22, size * 0.90);
            brow.position.set(0, size * 2.68, size * 0.30);
            brow.rotation.x = 0.16;

            let eyeL = new THREE.Mesh(SharedGeo.box, SharedMat.enemyEye);
            eyeL.scale.set(size * 0.16, size * 0.12, size * 0.12);
            eyeL.position.set(-size * 0.24, size * 2.46, size * 0.65);

            let eyeR = new THREE.Mesh(SharedGeo.box, SharedMat.enemyEye);
            eyeR.scale.set(size * 0.16, size * 0.12, size * 0.12);
            eyeR.position.set(size * 0.24, size * 2.46, size * 0.65);

            let jaw = new THREE.Mesh(SharedGeo.box, darkMat);
            jaw.scale.set(size * 0.92, size * 0.26, size * 0.82);
            jaw.position.set(0, size * 2.02, size * 0.38);

            let tuskL = new THREE.Mesh(SharedGeo.cone, SharedMat.leaperTeeth);
            tuskL.scale.set(size * 0.11, size * 0.30, size * 0.11);
            tuskL.position.set(-size * 0.28, size * 2.22, size * 0.72);

            let tuskR = new THREE.Mesh(SharedGeo.cone, SharedMat.leaperTeeth);
            tuskR.scale.set(size * 0.11, size * 0.30, size * 0.11);
            tuskR.position.set(size * 0.28, size * 2.22, size * 0.72);

            // Braccia muscolose incernierate alle spalle e clava borchiata
            const buildOrcArm = (side) => {
                const armPivot = new THREE.Group();
                armPivot.position.set(side * size * 1.16, size * 1.88, size * 0.04);
                let upperArm = new THREE.Mesh(SharedGeo.box, mat);
                upperArm.scale.set(size * 0.50, size * 0.70, size * 0.50);
                upperArm.position.set(0, -size * 0.32, 0);
                let cuff = new THREE.Mesh(SharedGeo.box, darkMat);
                cuff.scale.set(size * 0.66, size * 0.22, size * 0.66);
                cuff.position.set(0, -size * 0.68, size * 0.06);
                let fist = new THREE.Mesh(SharedGeo.box, mat);
                fist.scale.set(size * 0.62, size * 0.56, size * 0.62);
                fist.position.set(0, -size * 0.88, size * 0.08);
                armPivot.add(upperArm, cuff, fist);
                return armPivot;
            };
            let armL = buildOrcArm(-1);
            let armR = buildOrcArm(1);

            let clubGroup = new THREE.Group();
            clubGroup.position.set(0, -size * 0.92, size * 0.36);
            clubGroup.rotation.x = Math.PI / 2;
            let clubShaft = new THREE.Mesh(SharedGeo.cylinder, SharedMat.orcClub);
            clubShaft.scale.set(size * 0.18, size * 1.45, size * 0.18);
            let clubHead = new THREE.Mesh(SharedGeo.icosahedron, SharedMat.orcClub);
            clubHead.scale.set(size * 0.44, size * 0.56, size * 0.44);
            clubHead.position.set(0, size * 0.82, 0);
            let clubBand = new THREE.Mesh(SharedGeo.cylinder, darkMat);
            clubBand.scale.set(size * 0.24, size * 0.22, size * 0.24);
            clubBand.position.set(0, size * 0.36, 0);
            let clubSpikes = new THREE.Mesh(SharedGeo.box, darkMat);
            clubSpikes.scale.set(size * 1.02, size * 0.18, size * 0.18);
            clubSpikes.position.set(0, size * 0.86, 0);
            let clubSpikesZ = new THREE.Mesh(SharedGeo.box, darkMat);
            clubSpikesZ.scale.set(size * 0.18, size * 0.18, size * 1.02);
            clubSpikesZ.position.set(0, size * 0.86, 0);
            clubGroup.add(clubShaft, clubBand, clubHead, clubSpikes, clubSpikesZ);
            armR.add(clubGroup);

            group.add(legL, legR, belt, buckle, torso, shoulderPad, padSpike, head, earL, earR, brow, eyeL, eyeR, jaw, tuskL, tuskR, armL, armR);
            parts.armL = armL; parts.armR = armR; parts.legL = legL; parts.legR = legR; parts.club = clubGroup;
        } else if (type === 'skeleton_archer') {
            let bodyGroup = new THREE.Group();

            // Spuncione continuo col busto: cono rovesciato affusolato dalla base spalle alla punta a terra (y = 0)
            let bodySpike = new THREE.Mesh(SharedGeo.cone, mat);
            bodySpike.rotation.x = Math.PI;
            bodySpike.scale.set(size * 0.62, size * 2.24, size * 0.36);
            bodySpike.position.y = size * 1.12;

            let darkCore = new THREE.Mesh(SharedGeo.cone, darkMat);
            darkCore.rotation.x = Math.PI;
            darkCore.scale.set(size * 0.36, size * 1.38, size * 0.24);
            darkCore.position.set(0, size * 1.54, size * 0.05);

            // Costole scolpite + clavicole scheletriche
            let clavicle = new THREE.Mesh(SharedGeo.box, mat);
            clavicle.scale.set(size * 1.14, size * 0.16, size * 0.26);
            clavicle.position.set(0, size * 2.16, size * 0.08);
            bodyGroup.add(clavicle);
            for (let rb = 0; rb < 3; rb++) {
                let ribBar = new THREE.Mesh(SharedGeo.box, mat);
                ribBar.scale.set(size * (0.76 - rb * 0.13), size * 0.11, size * 0.34);
                ribBar.position.set(0, size * (1.92 - rb * 0.26), size * 0.14);
                bodyGroup.add(ribBar);
            }

            // Teschio con mandibola, cappuccio da cecchino e occhi rossi accesi
            let skull = new THREE.Group();
            skull.position.set(0, size * 2.66, size * 0.04);
            let cranium = new THREE.Mesh(SharedGeo.icosahedron, mat);
            cranium.scale.set(size * 0.56, size * 0.52, size * 0.58);
            let skullJaw = new THREE.Mesh(SharedGeo.box, mat);
            skullJaw.scale.set(size * 0.46, size * 0.22, size * 0.42);
            skullJaw.position.set(0, -size * 0.38, size * 0.14);
            let cowlHood = new THREE.Mesh(SharedGeo.cone, darkMat);
            cowlHood.scale.set(size * 0.68, size * 1.00, size * 0.70);
            cowlHood.position.set(0, size * 0.18, -size * 0.18);
            cowlHood.rotation.x = -0.80;
            let eyeL = new THREE.Mesh(SharedGeo.box, SharedMat.enemyEye);
            eyeL.scale.set(size * 0.17, size * 0.11, size * 0.10);
            eyeL.position.set(size * 0.20, -size * 0.02, size * 0.48);
            eyeL.rotation.z = 0.18;
            let eyeR = new THREE.Mesh(SharedGeo.box, SharedMat.enemyEye);
            eyeR.scale.set(size * 0.17, size * 0.11, size * 0.10);
            eyeR.position.set(-size * 0.20, -size * 0.02, size * 0.48);
            eyeR.rotation.z = -0.18;
            skull.add(cranium, skullJaw, cowlHood, eyeL, eyeR);

            // Faretra essenziale sulle spalle con due impennaggi
            let quiver = new THREE.Group();
            quiver.position.set(-size * 0.30, size * 1.96, -size * 0.30);
            quiver.rotation.set(0.28, 0, -0.44);
            let qTube = new THREE.Mesh(SharedGeo.cylinder, darkMat);
            qTube.scale.set(size * 0.14, size * 0.72, size * 0.14);
            let qFletchA = new THREE.Mesh(SharedGeo.cone, SharedMat.leaperTeeth);
            qFletchA.scale.set(size * 0.075, size * 0.22, size * 0.075);
            qFletchA.position.set(-size * 0.05, size * 0.44, 0);
            let qFletchB = new THREE.Mesh(SharedGeo.cone, SharedMat.leaperTeeth);
            qFletchB.scale.set(size * 0.075, size * 0.20, size * 0.075);
            qFletchB.position.set(size * 0.05, size * 0.42, size * 0.03);
            quiver.add(qTube, qFletchA, qFletchB);

            // Braccia scheletriche pulite a segmento singolo
            const makeArcherArm = (xPos) => {
                let arm = new THREE.Group();
                arm.position.set(xPos, size * 2.10, 0);
                let bone = new THREE.Mesh(SharedGeo.cylinder, mat);
                bone.scale.set(size * 0.12, size * 0.80, size * 0.12);
                bone.position.y = -size * 0.40;
                arm.add(bone);
                return arm;
            };
            let armL = makeArcherArm(size * 0.52);
            armL.rotation.set(-1.35, 0, -0.46);
            let armR = makeArcherArm(-size * 0.52);
            armR.rotation.set(-1.35, 0, 0.52);

            // Vero arco ricurvo low-poly allineato ai puntali della corda
            let bowGroup = new THREE.Group();
            bowGroup.position.set(0, size * 1.88, size * 0.85);
            let bow = new THREE.Mesh(SharedGeo.bowArc, darkMat);
            bow.scale.set(size * 0.85, size * 1.15, size * 0.66);
            let bowGrip = new THREE.Mesh(SharedGeo.cylinder, mat);
            bowGrip.scale.set(size * 0.13, size * 0.34, size * 0.13);
            bowGrip.position.set(0, 0, size * 0.66);
            let bowTipTop = new THREE.Mesh(SharedGeo.cone, SharedMat.leaperTeeth);
            bowTipTop.scale.set(size * 0.09, size * 0.24, size * 0.09);
            bowTipTop.position.set(0, size * 1.18, -size * 0.04);
            bowTipTop.rotation.x = -0.45;
            let bowTipBot = new THREE.Mesh(SharedGeo.cone, SharedMat.leaperTeeth);
            bowTipBot.scale.set(size * 0.09, size * 0.24, size * 0.09);
            bowTipBot.position.set(0, -size * 1.18, -size * 0.04);
            bowTipBot.rotation.x = Math.PI + 0.45;
            bowGroup.add(bowGrip, bowTipTop, bowTipBot);

            let bowStringTop = new THREE.Mesh(SharedGeo.cylinder, SharedMat.leaperTeeth);
            bowStringTop.scale.set(size * 0.028, size * 1.15, size * 0.028);
            bowStringTop.position.set(0, size * 0.575, 0);
            let bowStringBot = new THREE.Mesh(SharedGeo.cylinder, SharedMat.leaperTeeth);
            bowStringBot.scale.set(size * 0.028, size * 1.15, size * 0.028);
            bowStringBot.position.set(0, -size * 0.575, 0);

            let nockedArrow = new THREE.Group();
            let aShaft = new THREE.Mesh(SharedGeo.cylinder, mat);
            aShaft.scale.set(size * 0.055, size * 1.45, size * 0.055);
            aShaft.rotation.x = Math.PI / 2;
            let aHead = new THREE.Mesh(SharedGeo.cone, SharedMat.leaperTeeth);
            aHead.scale.set(size * 0.16, size * 0.42, size * 0.16);
            aHead.rotation.x = Math.PI / 2;
            aHead.position.z = size * 0.82;
            nockedArrow.add(aShaft, aHead);
            nockedArrow.visible = false;

            let releaseArrow = new THREE.Group();
            let rShaft = new THREE.Mesh(SharedGeo.cylinder, SharedMat.leaperTeeth);
            rShaft.scale.set(size * 0.06, size * 1.40, size * 0.06);
            rShaft.rotation.x = Math.PI / 2;
            rShaft.position.z = -size * 0.25;
            let rHead = new THREE.Mesh(SharedGeo.cone, SharedMat.leaperTeeth);
            rHead.scale.set(size * 0.16, size * 0.46, size * 0.16);
            rHead.rotation.x = Math.PI / 2;
            rHead.position.z = size * 0.55;
            releaseArrow.add(rShaft, rHead);
            releaseArrow.visible = false;

            let tipGlint = new THREE.Sprite(SharedMat.archerGlint);
            tipGlint.position.set(0, 0, size * 0.95);
            tipGlint.scale.set(size * 1.5, size * 1.5, 1);
            tipGlint.visible = false;

            bowGroup.add(bow, bowStringTop, bowStringBot, nockedArrow, releaseArrow, tipGlint);
            bodyGroup.add(bodySpike, darkCore, skull, quiver, armL, armR, bowGroup);
            group.add(bodyGroup);

            parts.bodyGroup = bodyGroup;
            parts.skull = skull;
            parts.armL = armL;
            parts.armR = armR;
            parts.bowGroup = bowGroup;
            parts.bowStringTop = bowStringTop;
            parts.bowStringBot = bowStringBot;
            parts.nockedArrow = nockedArrow;
            parts.releaseArrow = releaseArrow;
            parts.tipGlint = tipGlint;
       } else if (type === 'pyromancer') {

            if (!SharedMat.pyroObsidian) {
                SharedMat.pyroObsidian = AppSettings.useMobileLimits
                    ? new THREE.MeshLambertMaterial({ color: 0x1a0c0a, emissive: 0x120300 })
                    : new THREE.MeshPhongMaterial({ color: 0x1a0c0a, emissive: 0x120300, shininess: 65, flatShading: true });
                SharedMatSet.add(SharedMat.pyroObsidian);
            }
            if (!SharedMat.pyroFlameCore) {
                SharedMat.pyroFlameCore = new THREE.MeshBasicMaterial({ color: 0xff5500 });
                SharedMatSet.add(SharedMat.pyroFlameCore);
            }
            if (!SharedMat.pyroPilot) {
                SharedMat.pyroPilot = new THREE.MeshBasicMaterial({ color: 0xffee55 });
                SharedMatSet.add(SharedMat.pyroPilot);
            }
            if (!SharedMat.pyroSoftRingMat) {
                const cSize = 256;
                const canvas = document.createElement('canvas');
                canvas.width = cSize;
                canvas.height = cSize;
                const ctx = canvas.getContext('2d');
                const imgData = ctx.createImageData(cSize, cSize);
                const d = imgData.data;
                const half = cSize * 0.5;

                for (let py = 0; py < cSize; py++) {
                    for (let px = 0; px < cSize; px++) {
                        const dx = (px - half) / half;
                        const dy = (py - half) / half;
                        const r = Math.sqrt(dx * dx + dy * dy);
                        const idx = (py * cSize + px) * 4;

                        if (r >= 0.98 || r <= 0.12) {
                            d[idx + 3] = 0;
                            continue;
                        }

                        const ang = Math.atan2(dy, dx);
                        const wisp = Math.sin(ang * 8.0 + r * 5.0) * 0.028 + Math.cos(ang * 13.0 - r * 7.0) * 0.018;
                        const distFromRing = Math.abs((r + wisp) - 0.56);

                        let intensity = Math.exp(-(distFromRing * distFromRing) / (2.0 * 0.135 * 0.135));
                        const outerFade = Math.max(0, Math.min(1, (0.96 - r) / 0.24));
                        const innerFade = Math.max(0, Math.min(1, (r - 0.16) / 0.22));
                        intensity *= outerFade * innerFade;

                        const coreFactor = Math.pow(intensity, 1.8);
                        d[idx]     = 255;
                        d[idx + 1] = Math.min(255, Math.floor(35 + intensity * 135 + coreFactor * 85));
                        d[idx + 2] = Math.min(255, Math.floor(coreFactor * 140));
                        d[idx + 3] = Math.min(255, Math.floor(Math.pow(intensity, 1.15) * 240));
                    }
                }
                ctx.putImageData(imgData, 0, 0);

                const ringTex = new THREE.CanvasTexture(canvas);
                ringTex.encoding = THREE.sRGBEncoding;
                SharedMat.pyroSoftRingMat = new THREE.MeshBasicMaterial({
                    map: ringTex,
                    transparent: true,
                    opacity: 0.95,
                    blending: THREE.AdditiveBlending,
                    depthWrite: false,
                    side: THREE.DoubleSide
                });
                SharedMatSet.add(SharedMat.pyroSoftRingMat);
            }
            if (!SharedGeo.pyroRingPlane) {
                SharedGeo.pyroRingPlane = new THREE.PlaneGeometry(1, 1);
                SharedGeo.pyroRingPlane.rotateX(-Math.PI / 2);
                SharedGeoSet.add(SharedGeo.pyroRingPlane);
            }

            let fireRingBase = new THREE.Group();
            fireRingBase.position.set(0, size * 0.42, 0);

            let softFireRing = new THREE.Mesh(SharedGeo.pyroRingPlane, SharedMat.pyroSoftRingMat);
            softFireRing.scale.set(size * 3.4, 1, size * 3.4);
            fireRingBase.add(softFireRing);

            let lowerTaper = new THREE.Mesh(SharedGeo.cone, SharedMat.pyroObsidian);
            lowerTaper.scale.set(size * 0.68, size * 0.95, size * 0.62);
            lowerTaper.position.set(0, size * 1.15, 0);
            lowerTaper.rotation.x = Math.PI;

            let torso = new THREE.Mesh(SharedGeo.icosahedron, mat);
            torso.scale.set(size * 1.04, size * 1.10, size * 0.90);
            torso.position.set(0, size * 2.02, 0);

            let chestFrame = new THREE.Mesh(SharedGeo.box, SharedMat.pyroObsidian);
            chestFrame.scale.set(size * 1.12, size * 0.72, size * 0.88);
            chestFrame.position.set(0, size * 2.05, size * 0.14);

            let bellyCore = new THREE.Mesh(SharedGeo.icosahedron, SharedMat.pyroPilot);
            bellyCore.scale.set(size * 0.62, size * 0.55, size * 0.45);
            bellyCore.position.set(0, size * 1.98, size * 0.50);

            let buildPauldron = (side) => {
                let pGroup = new THREE.Group();
                pGroup.position.set(side * size * 1.05, size * 2.38, 0);
                pGroup.rotation.z = -side * 0.28;

                let plate = new THREE.Mesh(SharedGeo.icosahedron, SharedMat.pyroObsidian);
                plate.scale.set(size * 0.56, size * 0.42, size * 0.62);

                let horn = new THREE.Mesh(SharedGeo.cone, mat);
                horn.scale.set(size * 0.22, size * 0.68, size * 0.22);
                horn.position.set(side * size * 0.28, size * 0.30, 0);
                horn.rotation.z = -side * 0.65;

                pGroup.add(plate, horn);
                return pGroup;
            };
            let paulL = buildPauldron(-1);
            let paulR = buildPauldron(1);

            let dorsalSpines = new THREE.Group();
            dorsalSpines.position.set(0, size * 2.22, -size * 0.56);
            for (let i = 0; i < 3; i++) {
                let sp = new THREE.Mesh(SharedGeo.cone, (i === 1) ? SharedMat.pyroPilot : SharedMat.pyroFlameCore);
                let spH = (i === 1) ? size * 0.82 : size * 0.58;
                sp.scale.set(size * 0.18, spH, size * 0.22);
                sp.position.set(0, (i - 1) * size * 0.36, -size * 0.16);
                sp.rotation.x = -1.15 + (i - 1) * 0.20;
                dorsalSpines.add(sp);
            }

            let nozzleGroup = new THREE.Group();
            nozzleGroup.position.set(0, size * 2.85, size * 0.18);

            let upperHead = new THREE.Group();
            let skull = new THREE.Mesh(SharedGeo.icosahedron, SharedMat.pyroObsidian);
            skull.scale.set(size * 0.66, size * 0.52, size * 0.76);
            skull.position.set(0, size * 0.16, size * 0.10);

            let eyeL = new THREE.Mesh(SharedGeo.box, SharedMat.pyroPilot);
            eyeL.scale.set(size * 0.24, size * 0.11, size * 0.18);
            eyeL.position.set(-size * 0.32, size * 0.18, size * 0.66);
            eyeL.rotation.set(0, 0.25, -0.28);

            let eyeR = new THREE.Mesh(SharedGeo.box, SharedMat.pyroPilot);
            eyeR.scale.set(size * 0.24, size * 0.11, size * 0.18);
            eyeR.position.set(size * 0.32, size * 0.18, size * 0.66);
            eyeR.rotation.set(0, -0.25, 0.28);

            let crestL = new THREE.Mesh(SharedGeo.cone, mat);
            crestL.scale.set(size * 0.20, size * 0.92, size * 0.22);
            crestL.position.set(-size * 0.38, size * 0.46, -size * 0.24);
            crestL.rotation.set(-0.72, -0.25, 0.38);

            let crestR = new THREE.Mesh(SharedGeo.cone, mat);
            crestR.scale.set(size * 0.20, size * 0.92, size * 0.22);
            crestR.position.set(size * 0.38, size * 0.46, -size * 0.24);
            crestR.rotation.set(-0.72, 0.25, -0.38);

            upperHead.add(skull, eyeL, eyeR, crestL, crestR);

            let lowerJaw = new THREE.Group();
            lowerJaw.position.set(0, -size * 0.10, size * 0.05);
            let jawBone = new THREE.Mesh(SharedGeo.box, SharedMat.pyroObsidian);
            jawBone.scale.set(size * 0.62, size * 0.24, size * 0.72);
            jawBone.position.set(0, -size * 0.08, size * 0.28);
            let jawFangL = new THREE.Mesh(SharedGeo.cone, SharedMat.pyroPilot);
            jawFangL.scale.set(size * 0.09, size * 0.24, size * 0.09);
            jawFangL.position.set(-size * 0.22, size * 0.08, size * 0.56);
            let jawFangR = new THREE.Mesh(SharedGeo.cone, SharedMat.pyroPilot);
            jawFangR.scale.set(size * 0.09, size * 0.24, size * 0.09);
            jawFangR.position.set(size * 0.22, size * 0.08, size * 0.56);
            lowerJaw.add(jawBone, jawFangL, jawFangR);
            lowerJaw.rotation.x = 0.06;

            let pilotCore = new THREE.Mesh(SharedGeo.icosahedron, SharedMat.pyroPilot);
            pilotCore.scale.setScalar(size * 0.26);
            pilotCore.position.set(0, -size * 0.02, size * 0.38);

            let pilotGlow = new THREE.Sprite(SharedMat.spriteRed);
            pilotGlow.scale.set(size * 2.4, size * 2.4, 1);
            pilotGlow.position.set(0, 0, size * 0.50);

            nozzleGroup.add(upperHead, lowerJaw, pilotCore, pilotGlow);

            let buildPyroArm = (side) => {
                let arm = new THREE.Group();
                arm.position.set(side * size * 1.12, size * 2.02, size * 0.12);

                let bracer = new THREE.Mesh(SharedGeo.cylinder, SharedMat.pyroObsidian);
                bracer.scale.set(size * 0.32, size * 0.85, size * 0.32);
                bracer.position.set(0, -size * 0.25, size * 0.28);
                bracer.rotation.x = 1.05;

                let magmaVent = new THREE.Mesh(SharedGeo.torus, SharedMat.pyroPilot);
                magmaVent.scale.set(size * 0.28, size * 0.28, size * 0.75);
                magmaVent.position.set(0, -size * 0.38, size * 0.48);
                magmaVent.rotation.x = 1.05 + Math.PI / 2;

                arm.add(bracer, magmaVent);
                return arm;
            };
            let armL = buildPyroArm(-1);
            let armR = buildPyroArm(1);

            let fireShield = new THREE.Group();
            fireShield.position.set(0, size * 1.95, 0);
            let shieldSphere = new THREE.Mesh(SharedGeo.sphere, SharedMat.prophetShield);
            shieldSphere.scale.setScalar(size * 2.35);
            let shieldCage = new THREE.Mesh(SharedGeo.icosahedron, SharedMat.ringWalkerEdge);
            shieldCage.scale.setScalar(size * 2.48);
            fireShield.add(shieldSphere, shieldCage);
            fireShield.visible = false;

            group.add(fireRingBase, lowerTaper, torso, chestFrame, bellyCore, paulL, paulR, dorsalSpines, nozzleGroup, armL, armR, fireShield);
            parts.torso = torso;
            parts.fireRingBase = fireRingBase;
            parts.softFireRing = softFireRing;
            parts.nozzleGroup = nozzleGroup;
            parts.upperHead = upperHead;
            parts.lowerJaw = lowerJaw;
            parts.dorsalSpines = dorsalSpines;
            parts.pilotCore = pilotCore;
            parts.pilotGlow = pilotGlow;
            parts.armL = armL;
            parts.armR = armR;
            parts.fireShield = fireShield;
        } else if (type === 'mage' || type === 'dark_prophet') {
            const isProphet = (type === 'dark_prophet');
            // Classica veste scura slanciata con collare colorato e testa sferica luminosa (coerente col Mago Oscuro)
            let robe = new THREE.Mesh(SharedGeo.cone, darkMat);
            robe.scale.set(size * 1.22, size * 3.55, size * 1.22);
            robe.position.y = size * 1.78;

            let collar = new THREE.Mesh(SharedGeo.torus, mat);
            collar.scale.set(size * 0.52, size * 0.52, size * 0.24);
            collar.rotation.x = Math.PI / 2;
            collar.position.y = size * 2.38;

            let hood = new THREE.Mesh(SharedGeo.sphere, mat);
            hood.scale.set(size * 0.78, size * 0.78, size * 0.78);
            hood.position.y = size * 2.86;

            let hoodCap = new THREE.Mesh(SharedGeo.cone, darkMat);
            hoodCap.scale.set(size * 0.72, size * 1.05, size * 0.72);
            hoodCap.position.set(0, size * 3.38, -size * 0.22);
            hoodCap.rotation.x = -0.45;

            let eyeMat = isProphet ? SharedMat.prophetGem : SharedMat.enemyEye;
            let mEyeL = new THREE.Mesh(SharedGeo.box, eyeMat);
            mEyeL.scale.set(size * 0.18, size * 0.10, size * 0.10);
            mEyeL.position.set(-size * 0.26, size * 2.84, size * 0.73);
            mEyeL.rotation.z = -0.18;

            let mEyeR = new THREE.Mesh(SharedGeo.box, eyeMat);
            mEyeR.scale.set(size * 0.18, size * 0.10, size * 0.10);
            mEyeR.position.set(size * 0.26, size * 2.84, size * 0.73);
            mEyeR.rotation.z = 0.18;

            let crystals = new THREE.Group();
            crystals.position.y = size * 1.5;

            if (isProphet) {
                let staffGroup = new THREE.Group();
                staffGroup.position.set(-size, size * 1.5, size * 0.5);
                staffGroup.rotation.x = Math.PI / 4;

                let staff = new THREE.Mesh(SharedGeo.cylinder, darkMat);
                staff.scale.set(size * 0.18, size * 3.0, size * 0.18);

                let staffRing = new THREE.Mesh(SharedGeo.torus, darkMat);
                staffRing.scale.set(size * 0.26, size * 0.26, size * 0.12);
                staffRing.rotation.x = Math.PI / 2;
                staffRing.position.set(0, size * 1.32, 0);

                let staffGem = new THREE.Mesh(SharedGeo.icosahedron, SharedMat.prophetGem);
                staffGem.scale.set(size * 0.36, size * 0.36, size * 0.36);
                staffGem.position.set(0, size * 1.55, 0);

                let staffGlow = new THREE.Sprite(SharedMat.prophetSpriteGlow);
                staffGlow.scale.set(size * 2.5, size * 2.5, 1);
                staffGlow.position.set(0, size * 1.55, 0);

                staffGroup.add(staff, staffRing, staffGem, staffGlow);

                // Grimorio orbitante fedele alla silhouette originale con dorso scuro e pagine luminose
                let bookGroup = new THREE.Group();
                bookGroup.position.set(size, size * 1.5, size * 0.8);
                bookGroup.rotation.z = Math.PI / 4;
                let bookCover = new THREE.Mesh(SharedGeo.box, mat);
                bookCover.scale.set(size * 0.82, size * 0.22, size * 0.62);
                let bookSpine = new THREE.Mesh(SharedGeo.box, darkMat);
                bookSpine.scale.set(size * 0.14, size * 0.24, size * 0.64);
                bookSpine.position.set(-size * 0.38, 0, 0);
                let bookPages = new THREE.Mesh(SharedGeo.box, SharedMat.prophetGem);
                bookPages.scale.set(size * 0.76, size * 0.10, size * 0.54);
                bookPages.position.set(size * 0.04, 0, 0);
                bookGroup.add(bookCover, bookSpine, bookPages);

                crystals.add(staffGroup, bookGroup);

                let selfGlow = new THREE.Sprite(SharedMat.prophetSpriteGlow);
                selfGlow.scale.set(size * 6, size * 6, 1);
                selfGlow.position.y = size * 1.5;
                group.add(selfGlow);
            } else {
                for (let i = 0; i < 3; i++) {
                    let c = new THREE.Mesh(SharedGeo.icosahedron, mat);
                    c.scale.set(size * 0.42, size * 0.66, size * 0.42);
                    c.position.set(Math.cos(i * Math.PI * 2 / 3) * size * 1.5, 0, Math.sin(i * Math.PI * 2 / 3) * size * 1.5);
                    crystals.add(c);
                }
            }
            group.add(robe, collar, hood, hoodCap, mEyeL, mEyeR, crystals);
            parts.torso = robe;
            parts.head = hood;
            parts.crystals = crystals;
        } else if (type === 'leaper') {
            // Classica sfera-ariete cornuta da scatto, rifinita con occhi feroci, sopracciglio, zanne laterali e alette aerodinamiche
            let body = new THREE.Mesh(SharedGeo.sphere, mat);
            body.scale.set(size * 1.2, size * 1.15, size * 1.25);
            body.position.y = size * 1.2;

            let horn = new THREE.Mesh(SharedGeo.cone, SharedMat.leaperTeeth);
            horn.scale.set(size * 0.74, size * 2.85, size * 0.74);
            horn.position.set(0, size * 1.18, size * 1.05);
            horn.rotation.x = Math.PI / 2;

            let tuskL = new THREE.Mesh(SharedGeo.cone, SharedMat.leaperTeeth);
            tuskL.scale.set(size * 0.24, size * 0.95, size * 0.24);
            tuskL.position.set(-size * 0.56, size * 0.96, size * 0.96);
            tuskL.rotation.set(Math.PI / 2 + 0.08, -0.22, 0);

            let tuskR = new THREE.Mesh(SharedGeo.cone, SharedMat.leaperTeeth);
            tuskR.scale.set(size * 0.24, size * 0.95, size * 0.24);
            tuskR.position.set(size * 0.56, size * 0.96, size * 0.96);
            tuskR.rotation.set(Math.PI / 2 + 0.08, 0.22, 0);

            let brow = new THREE.Mesh(SharedGeo.box, darkMat);
            brow.scale.set(size * 1.18, size * 0.20, size * 0.60);
            brow.position.set(0, size * 1.78, size * 0.66);
            brow.rotation.x = 0.28;

            let eyeL = new THREE.Mesh(SharedGeo.box, SharedMat.enemyEye);
            eyeL.scale.set(size * 0.28, size * 0.14, size * 0.14);
            eyeL.position.set(-size * 0.50, size * 1.54, size * 1.06);
            eyeL.rotation.z = -0.28;

            let eyeR = new THREE.Mesh(SharedGeo.box, SharedMat.enemyEye);
            eyeR.scale.set(size * 0.28, size * 0.14, size * 0.14);
            eyeR.position.set(size * 0.50, size * 1.54, size * 1.06);
            eyeR.rotation.z = 0.28;

            let finL = new THREE.Mesh(SharedGeo.cone, darkMat);
            finL.scale.set(size * 0.22, size * 0.82, size * 0.24);
            finL.position.set(-size * 0.68, size * 1.88, -size * 0.26);
            finL.rotation.set(-0.82, 0, 0.45);

            let finR = new THREE.Mesh(SharedGeo.cone, darkMat);
            finR.scale.set(size * 0.22, size * 0.82, size * 0.24);
            finR.position.set(size * 0.68, size * 1.88, -size * 0.26);
            finR.rotation.set(-0.82, 0, -0.45);

            group.add(body, horn, tuskL, tuskR, brow, eyeL, eyeR, finL, finR);
            parts.torso = body;
       } else if (type === 'fire_demon') {

            let pelvis = new THREE.Mesh(SharedGeo.cylinder, darkMat);
            pelvis.scale.set(size * 0.68, size * 0.36, size * 0.52);
            pelvis.position.set(0, size * 0.46, 0);

            // Zampe demoniache digitigrade che ancorano il bacino al terreno
            for (let s = -1; s <= 1; s += 2) {
                let dLeg = new THREE.Mesh(SharedGeo.triLeg, darkMat);
                dLeg.scale.set(size * 0.46, size * 0.54, size * 0.46);
                dLeg.position.set(s * size * 0.44, size * 0.48, 0);
                dLeg.rotation.z = s * 0.14;
                let hoof = new THREE.Mesh(SharedGeo.box, mat);
                hoof.scale.set(size * 0.36, size * 0.14, size * 0.48);
                hoof.position.set(s * size * 0.48, size * 0.07, size * 0.08);
                group.add(dLeg, hoof);
            }

            let spine = new THREE.Mesh(SharedGeo.box, darkMat);
            spine.scale.set(size * 0.32, size * 1.96, size * 0.28);
            spine.position.set(0, size * 1.52, -size * 0.68);

            let collar = new THREE.Mesh(SharedGeo.box, darkMat);
            collar.scale.set(size * 1.44, size * 0.24, size * 0.46);
            collar.position.set(0, size * 2.54, -size * 0.40);

            let torso = new THREE.Group();
            torso.position.set(0, size * 1.50, 0);

            const buildRibHalf = (side) => {

                let half = new THREE.Group();
                half.position.set(side * size * 0.72, 0, -size * 0.50);

                let post = new THREE.Mesh(SharedGeo.box, darkMat);
                post.scale.set(size * 0.22, size * 1.56, size * 0.22);
                post.position.set(0, 0, 0);
                half.add(post);

                const ribLevels = [size * 0.56, 0, -size * 0.56];
                for (let r = 0; r < 3; r++) {
                    let ry = ribLevels[r];
                    let sideRib = new THREE.Mesh(SharedGeo.box, darkMat);
                    sideRib.scale.set(size * 0.18, size * 0.18, size * 0.68);
                    sideRib.position.set(0, ry, size * 0.45);

                    let frontRib = new THREE.Mesh(SharedGeo.box, darkMat);
                    frontRib.scale.set(size * 0.52, size * 0.17, size * 0.17);
                    frontRib.position.set(-side * size * 0.28, ry, size * 0.88);
                    frontRib.rotation.y = side * 0.40;

                    half.add(sideRib, frontRib);
                }

                let sternumBar = new THREE.Mesh(SharedGeo.box, darkMat);
                sternumBar.scale.set(size * 0.16, size * 1.38, size * 0.16);
                sternumBar.position.set(-side * size * 0.52, 0, size * 0.98);
                half.add(sternumBar);

                let spike = new THREE.Mesh(SharedGeo.cone, mat);
                spike.scale.set(size * 0.24, size * 0.72, size * 0.24);
                spike.position.set(-side * size * 0.08, size * 1.02, size * 0.10);
                spike.rotation.z = -side * 0.42;
                half.add(spike);

                return half;
            };

            let cageL = buildRibHalf(-1);
            let cageR = buildRibHalf(1);
            torso.add(cageL, cageR);

            let core = new THREE.Mesh(SharedGeo.energyOrb, mat);
            core.scale.setScalar(size * 0.44);
            core.position.set(0, size * 1.50, 0);

            let coreGlow = new THREE.Sprite(SharedMat.spriteYellow);
            coreGlow.scale.set(size * 3.8, size * 3.8, 1);
            coreGlow.position.set(0, size * 1.50, size * 0.45);
            coreGlow.visible = false;

            let head = new THREE.Mesh(SharedGeo.box, darkMat);
            head.scale.set(size * 0.66, size * 0.60, size * 0.62);
            head.position.set(0, size * 2.96, -size * 0.18);

            let fdBrow = new THREE.Mesh(SharedGeo.box, mat);
            fdBrow.scale.set(size * 0.76, size * 0.16, size * 0.68);
            fdBrow.position.set(0, size * 3.24, -size * 0.14);
            fdBrow.rotation.x = 0.16;
            group.add(fdBrow);

            let eyeL = new THREE.Mesh(SharedGeo.box, SharedMat.enemyEye);
            eyeL.scale.set(size * 0.16, size * 0.11, size * 0.06);
            eyeL.position.set(-size * 0.17, size * 2.98, size * 0.16);

            let eyeR = new THREE.Mesh(SharedGeo.box, SharedMat.enemyEye);
            eyeR.scale.set(size * 0.16, size * 0.11, size * 0.06);
            eyeR.position.set(size * 0.17, size * 2.98, size * 0.16);

            let hornL = new THREE.Mesh(SharedGeo.cone, mat);
            hornL.scale.set(size * 0.22, size * 1.35, size * 0.22);
            hornL.position.set(-size * 0.54, size * 3.40, -size * 0.18);
            hornL.rotation.z = 0.52;

            let hornR = new THREE.Mesh(SharedGeo.cone, mat);
            hornR.scale.set(size * 0.22, size * 1.35, size * 0.22);
            hornR.position.set(size * 0.54, size * 3.40, -size * 0.18);
            hornR.rotation.z = -0.52;

            group.add(pelvis, spine, collar, torso, core, head, eyeL, eyeR, hornL, hornR, coreGlow);
            parts.torso = torso;
            parts.cageL = cageL;
            parts.cageR = cageR;
            parts.core = core;
            parts.coreGlow = coreGlow;
        } else if (type === 'trapper') {

            if (!SharedMat.trapperIceSpike) {
                SharedMat.trapperIceSpike = AppSettings.useMobileLimits
                    ? new THREE.MeshLambertMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.90 })
                    : new THREE.MeshPhongMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.90, shininess: 95, flatShading: true });
                SharedMatSet.add(SharedMat.trapperIceSpike);
            }
            if (!SharedMat.trapperIceBright) {
                SharedMat.trapperIceBright = AppSettings.useMobileLimits
                    ? new THREE.MeshLambertMaterial({ color: 0xbae6fd, emissive: 0x38bdf8, emissiveIntensity: 1.05 })
                    : new THREE.MeshPhongMaterial({ color: 0xbae6fd, emissive: 0x38bdf8, emissiveIntensity: 1.05, shininess: 110, flatShading: true });
                SharedMatSet.add(SharedMat.trapperIceBright);
            }

            let spikeSkirt = new THREE.Group();
            spikeSkirt.position.set(0, size * 1.78, 0);

            let skirtHinges = [];
            const numSkirtSpikes = 10;
            const baseFlare = 0.92;

            for (let i = 0; i < numSkirtSpikes; i++) {
                let a = (i / numSkirtSpikes) * Math.PI * 2;
                let isPrimary = (i % 2 === 0);

                let sHolder = new THREE.Group();
                sHolder.rotation.y = -a;

                // Cerniera posizionata sul bordo superiore della gonna: ruotando su Z apre/chiude lo spuncione
                let hinge = new THREE.Group();
                hinge.position.set(size * 0.56, 0, 0);
                hinge.rotation.z = baseFlare;

                let spikeMat = isPrimary ? SharedMat.trapperIceSpike : SharedMat.trapperIceBright;
                let spike = new THREE.Mesh(SharedGeo.cone, spikeMat);

                let spLen = isPrimary ? size * 1.68 : size * 1.42;
                let spW = isPrimary ? size * 0.28 : size * 0.22;
                spike.scale.set(spW, spLen, spW * 0.82);
                spike.position.set(0, -spLen * 0.48, 0);
                spike.rotation.z = Math.PI;

                hinge.add(spike);
                sHolder.add(hinge);
                spikeSkirt.add(sHolder);
                skirtHinges.push(hinge);
            }

            let torso = new THREE.Mesh(SharedGeo.cone, darkMat);
            torso.scale.set(size * 0.66, size * 1.15, size * 0.66);
            torso.position.set(0, size * 2.38, 0);

            let head = new THREE.Mesh(SharedGeo.icosahedron, mat);
            head.scale.set(size * 0.54, size * 0.60, size * 0.54);
            head.position.set(0, size * 3.16, 0);

            let visor = new THREE.Mesh(SharedGeo.box, SharedMat.golemHead);
            visor.scale.set(size * 0.54, size * 0.14, size * 0.20);
            visor.position.set(0, size * 3.16, size * 0.42);

            let chestIce = new THREE.Mesh(SharedGeo.icosahedron, SharedMat.trapperIceBright);
            chestIce.scale.set(size * 0.22, size * 0.34, size * 0.16);
            chestIce.position.set(0, size * 2.38, size * 0.48);
            group.add(chestIce);

            for (let c = -1; c <= 1; c++) {
                let crownSpike = new THREE.Mesh(SharedGeo.cone, c === 0 ? SharedMat.trapperIceBright : SharedMat.trapperIceSpike);
                crownSpike.scale.set(size * 0.14, size * (c === 0 ? 0.76 : 0.58), size * 0.14);
                crownSpike.position.set(c * size * 0.34, size * (c === 0 ? 3.84 : 3.68), -size * 0.16);
                crownSpike.rotation.set(-0.34, 0, -c * 0.42);
                group.add(crownSpike);
            }

            let armL = new THREE.Mesh(SharedGeo.cylinder, darkMat);
            armL.scale.set(size * 0.18, size * 0.78, size * 0.18);
            armL.position.set(-size * 0.74, size * 2.24, size * 0.28);
            armL.rotation.set(0.75, 0, 0.25);

            let stirCenter = new THREE.Group();
            stirCenter.position.set(0, size * 2.26, size * 1.22);

            let stirArmPivot = new THREE.Group();
            let forearmR = new THREE.Mesh(SharedGeo.cylinder, darkMat);
            forearmR.scale.set(size * 0.18, size * 0.78, size * 0.18);
            forearmR.position.set(size * 0.34, size * 0.22, -size * 0.32);
            forearmR.rotation.set(1.15, 0, -0.36);

            let stirHand = new THREE.Mesh(SharedGeo.icosahedron, mat);
            stirHand.scale.set(size * 0.28, size * 0.20, size * 0.32);
            stirHand.position.set(size * 0.32, 0, 0);

            let stirClaw = new THREE.Mesh(SharedGeo.cone, SharedMat.trapperIceBright);
            stirClaw.scale.set(size * 0.11, size * 0.40, size * 0.11);
            stirClaw.position.set(size * 0.32, -size * 0.22, 0);
            stirClaw.rotation.x = Math.PI;

            stirArmPivot.add(forearmR, stirHand, stirClaw);
            stirCenter.add(stirArmPivot);

            let cageFocus = new THREE.Group();
            cageFocus.position.set(0, size * 1.72, size * 1.22);

            let ringOuter = new THREE.Mesh(SharedGeo.torus, mat);
            ringOuter.rotation.x = Math.PI / 2;
            ringOuter.scale.set(size * 0.60, size * 0.60, size * 0.85);

            let ringInner = new THREE.Mesh(SharedGeo.torus, SharedMat.golemHead);
            ringInner.scale.set(size * 0.42, size * 0.42, size * 0.75);

            let prisonCore = new THREE.Mesh(SharedGeo.icosahedron, SharedMat.trapperIceBright);
            prisonCore.scale.setScalar(size * 0.22);

            cageFocus.add(ringOuter, ringInner, prisonCore);
            group.add(spikeSkirt, torso, head, visor, armL, stirCenter, cageFocus);

            parts.cageFocus = cageFocus;
            parts.ringOuter = ringOuter;
            parts.ringInner = ringInner;
            parts.prisonCore = prisonCore;
            parts.spikeSkirt = spikeSkirt;
            parts.skirtHinges = skirtHinges;
            parts.stirArmPivot = stirArmPivot;
            parts.stirHand = stirHand;
            parts.armL = armL;
        } else if (type === 'crystal') {
            let base = new THREE.Mesh(SharedGeo.cylinder, darkMat);
            base.scale.set(size * 1.15, size * 0.36, size * 1.15);
            base.position.y = size * 0.18;

            let plinth = new THREE.Mesh(SharedGeo.cylinder, darkMat);
            plinth.scale.set(size * 0.78, size * 0.28, size * 0.78);
            plinth.position.y = size * 0.48;

            for (let p = 0; p < 4; p++) {
                let pa = (p * Math.PI) / 2 + Math.PI / 4;
                let prong = new THREE.Mesh(SharedGeo.cone, darkMat);
                prong.scale.set(size * 0.22, size * 1.05, size * 0.22);
                prong.position.set(Math.cos(pa) * size * 0.92, size * 0.78, Math.sin(pa) * size * 0.92);
                prong.rotation.set(Math.sin(pa) * 0.42, 0, -Math.cos(pa) * 0.42);
                group.add(prong);
            }

            // Cluster cristallino a 3 punte che fluttua e vibra all'unisono
            let gem = new THREE.Group();
            gem.position.y = size * 1.8;
            let mainShard = new THREE.Mesh(SharedGeo.icosahedron, mat);
            mainShard.scale.set(size * 0.76, size * 2.25, size * 0.76);
            let subShardA = new THREE.Mesh(SharedGeo.cone, mat);
            subShardA.scale.set(size * 0.36, size * 1.35, size * 0.36);
            subShardA.position.set(-size * 0.48, -size * 0.28, size * 0.24);
            subShardA.rotation.set(0.24, 0, 0.42);
            let subShardB = new THREE.Mesh(SharedGeo.cone, mat);
            subShardB.scale.set(size * 0.32, size * 1.18, size * 0.32);
            subShardB.position.set(size * 0.46, -size * 0.34, -size * 0.22);
            subShardB.rotation.set(-0.22, 0, -0.44);
            gem.add(mainShard, subShardA, subShardB);

            let ring = new THREE.Mesh(SharedGeo.torus, mat);
            ring.scale.set(size * 1.5, size * 1.5, size * 0.22);
            ring.position.y = size * 1.8;
            ring.rotation.x = Math.PI / 2;

            let dangerRing = new THREE.Mesh(SharedGeo.auraRing, mat);
            dangerRing.rotation.x = -Math.PI / 2;
            dangerRing.position.y = 0.8;
            dangerRing.visible = false;
            group.add(base, plinth, gem, ring, dangerRing);
            parts.ring = ring; parts.gem = gem; parts.dangerRing = dangerRing;
            } else if (type === 'roller') {

            if (!SharedMat.rollerSpike) {
                SharedMat.rollerSpike = AppSettings.useMobileLimits
                    ? new THREE.MeshLambertMaterial({ color: 0xe2e8f0, emissive: 0x332200 })
                    : new THREE.MeshPhongMaterial({ color: 0xe2e8f0, emissive: 0x332200, shininess: 90, flatShading: true });
                SharedMatSet.add(SharedMat.rollerSpike);
            }

            let wheelGroup = new THREE.Group();
            wheelGroup.position.set(0, size * 1.05, 0);

            let coreShell = new THREE.Mesh(SharedGeo.icosahedron, darkMat);
            coreShell.scale.set(size * 0.96, size * 0.96, size * 0.96);

            let armorPlates = new THREE.Mesh(SharedGeo.icosahedron, mat);
            armorPlates.scale.set(size * 1.04, size * 0.92, size * 1.02);

            let rimL = new THREE.Mesh(SharedGeo.torus, darkMat);
            rimL.rotation.y = Math.PI / 2;
            rimL.position.x = -size * 0.52;
            rimL.scale.set(size * 0.82, size * 0.82, size * 1.35);

            let rimR = new THREE.Mesh(SharedGeo.torus, darkMat);
            rimR.rotation.y = Math.PI / 2;
            rimR.position.x = size * 0.52;
            rimR.scale.set(size * 0.82, size * 0.82, size * 1.35);

            let eyeL = new THREE.Mesh(SharedGeo.box, SharedMat.enemyEye);
            eyeL.scale.set(size * 0.22, size * 0.12, size * 0.20);
            eyeL.position.set(-size * 0.28, size * 0.22, size * 0.88);
            eyeL.rotation.z = 0.25;

            let eyeR = new THREE.Mesh(SharedGeo.box, SharedMat.enemyEye);
            eyeR.scale.set(size * 0.22, size * 0.12, size * 0.20);
            eyeR.position.set(size * 0.28, size * 0.22, size * 0.88);
            eyeR.rotation.z = -0.25;

            let rBrowL = new THREE.Mesh(SharedGeo.box, darkMat);
            rBrowL.scale.set(size * 0.32, size * 0.11, size * 0.22);
            rBrowL.position.set(-size * 0.28, size * 0.35, size * 0.88);
            rBrowL.rotation.z = -0.28;

            let rBrowR = new THREE.Mesh(SharedGeo.box, darkMat);
            rBrowR.scale.set(size * 0.32, size * 0.11, size * 0.22);
            rBrowR.position.set(size * 0.28, size * 0.35, size * 0.88);
            rBrowR.rotation.z = 0.28;

            let hubL = new THREE.Mesh(SharedGeo.cone, SharedMat.rollerSpike);
            hubL.scale.set(size * 0.36, size * 0.44, size * 0.36);
            hubL.position.set(-size * 0.94, 0, 0);
            hubL.rotation.z = Math.PI / 2;

            let hubR = new THREE.Mesh(SharedGeo.cone, SharedMat.rollerSpike);
            hubR.scale.set(size * 0.36, size * 0.44, size * 0.36);
            hubR.position.set(size * 0.94, 0, 0);
            hubR.rotation.z = -Math.PI / 2;

            wheelGroup.add(coreShell, armorPlates, rimL, rimR, eyeL, eyeR, rBrowL, rBrowR, hubL, hubR);

            const numMainSpikes = 8;
            for (let i = 0; i < numMainSpikes; i++) {
                let a = (i / numMainSpikes) * Math.PI * 2;
                let sinA = Math.sin(a), cosA = Math.cos(a);

                let spike = new THREE.Mesh(SharedGeo.cone, SharedMat.rollerSpike);
                let spLen = size * 0.72;
                spike.scale.set(size * 0.24, spLen, size * 0.24);
                spike.position.set(0, cosA * (size * 0.92 + spLen * 0.38), sinA * (size * 0.92 + spLen * 0.38));
                spike.rotation.x = a;
                wheelGroup.add(spike);

                if (i % 2 === 0) {
                    for (let side = -1; side <= 1; side += 2) {
                        let sSpike = new THREE.Mesh(SharedGeo.cone, mat);
                        let sLen = size * 0.52;
                        sSpike.scale.set(size * 0.20, sLen, size * 0.20);
                        sSpike.position.set(
                            side * size * 0.78,
                            cosA * (size * 0.72 + sLen * 0.32),
                            sinA * (size * 0.72 + sLen * 0.32)
                        );
                        sSpike.rotation.set(a, 0, -side * 0.65);
                        wheelGroup.add(sSpike);
                    }
                }
            }

            group.add(wheelGroup);
            parts.wheelGroup = wheelGroup;
            parts.torso = armorPlates;
          } else if (type === 'golem') {
            const hasShield = !(options && options.hasShield === false);

            // Base compatta e gambe massicce a pistone
            let pelvis = new THREE.Mesh(SharedGeo.box, darkMat);
            pelvis.scale.set(size * 1.48, size * 0.36, size * 1.04);
            pelvis.position.set(0, size * 0.88, 0);
            group.add(pelvis);

            const buildTankLeg = (side) => {
                const legPivot = new THREE.Group();
                legPivot.position.set(side * size * 0.76, size * 0.86, 0);

                let thigh = new THREE.Mesh(SharedGeo.box, mat);
                thigh.scale.set(size * 0.62, size * 0.46, size * 0.68);
                thigh.position.set(0, -size * 0.22, 0);
                legPivot.add(thigh);

                let boot = new THREE.Mesh(SharedGeo.box, SharedMat.golemArmor);
                boot.scale.set(size * 0.82, size * 0.46, size * 0.98);
                boot.position.set(0, -size * 0.64, size * 0.12);
                legPivot.add(boot);

                return legPivot;
            };
            let legL = buildTankLeg(-1);
            let legR = buildTankLeg(1);
            group.add(legL, legR);

            // Scafo robusto, pettorina corazzata, nucleo e punto debole posteriore leggibile
            let torso = new THREE.Mesh(SharedGeo.box, mat);
            torso.scale.set(size * 2.18, size * 1.30, size * 1.38);
            torso.position.set(0, size * 1.78, -size * 0.02);
            group.add(torso);

            let chestPlate = new THREE.Mesh(SharedGeo.box, SharedMat.golemArmor);
            chestPlate.scale.set(size * 1.88, size * 0.82, size * 0.40);
            chestPlate.position.set(0, size * 1.92, size * 0.54);
            chestPlate.rotation.x = -0.20;
            group.add(chestPlate);

            let core = new THREE.Mesh(SharedGeo.icosahedron, SharedMat.golemCore);
            core.scale.setScalar(size * 0.28);
            core.position.set(0, size * 1.72, size * 0.72);
            group.add(core);

            let backSlab = new THREE.Mesh(SharedGeo.box, SharedMat.golemArmor);
            backSlab.scale.set(size * 1.42, size * 0.98, size * 0.40);
            backSlab.position.set(0, size * 1.84, -size * 0.74);
            group.add(backSlab);

            let rearCore = new THREE.Mesh(SharedGeo.icosahedron, SharedMat.golemCore);
            rearCore.scale.set(size * 0.34, size * 0.56, size * 0.22);
            rearCore.position.set(0, size * 1.82, -size * 0.96);
            group.add(rearCore);

            for (let s = -1; s <= 1; s += 2) {
                let vent = new THREE.Mesh(SharedGeo.box, SharedMat.golemShieldFrame);
                vent.scale.set(size * 0.26, size * 0.58, size * 0.34);
                vent.position.set(s * size * 0.68, size * 2.52, -size * 0.56);
                vent.rotation.set(-0.22, 0, -s * 0.18);
                group.add(vent);
            }

            // Elmo incassato con cresta monolitica, visiera e sopracciglio corrucciato (allineato agli occhi Pursuer)
            let head = new THREE.Mesh(SharedGeo.box, SharedMat.golemArmor);
            head.scale.set(size * 1.04, size * 0.68, size * 0.84);
            head.position.set(0, size * 2.70, size * 0.14);
            group.add(head);

            let visor = new THREE.Mesh(SharedGeo.box, SharedMat.golemHead);
            visor.scale.set(size * 0.76, size * 0.18, size * 0.14);
            visor.position.set(0, size * 2.74, size * 0.52);
            group.add(visor);

            let brow = new THREE.Mesh(SharedGeo.box, mat);
            brow.scale.set(size * 1.16, size * 0.24, size * 0.94);
            brow.position.set(0, size * 3.00, size * 0.18);
            brow.rotation.x = 0.16;
            group.add(brow);

            let helmCrest = new THREE.Mesh(SharedGeo.box, SharedMat.golemShieldFrame);
            helmCrest.scale.set(size * 0.24, size * 0.36, size * 0.78);
            helmCrest.position.set(0, size * 3.22, size * 0.10);
            group.add(helmCrest);

            // Spallacci larghi e magli corazzati
            const buildTankArm = (side) => {
                const armPivot = new THREE.Group();
                armPivot.position.set(side * size * 1.46, size * 2.08, 0);

                let pauldron = new THREE.Mesh(SharedGeo.box, SharedMat.golemArmor);
                pauldron.scale.set(size * 0.94, size * 0.62, size * 1.04);
                pauldron.position.set(side * size * 0.06, size * 0.24, 0);
                pauldron.rotation.z = -side * 0.24;
                armPivot.add(pauldron);

                let upperArm = new THREE.Mesh(SharedGeo.box, darkMat);
                upperArm.scale.set(size * 0.50, size * 0.54, size * 0.52);
                upperArm.position.set(side * size * 0.04, -size * 0.30, 0);
                armPivot.add(upperArm);

                let gauntlet = new THREE.Mesh(SharedGeo.box, mat);
                gauntlet.scale.set(size * 0.82, size * 0.98, size * 0.86);
                gauntlet.position.set(side * size * 0.08, -size * 0.94, size * 0.12);
                gauntlet.rotation.x = -0.10;
                armPivot.add(gauntlet);

                let knuckleBand = new THREE.Mesh(SharedGeo.box, SharedMat.golemShieldFrame);
                knuckleBand.scale.set(size * 0.88, size * 0.26, size * 0.92);
                knuckleBand.position.set(side * size * 0.08, -size * 1.30, size * 0.16);
                knuckleBand.rotation.x = -0.10;
                armPivot.add(knuckleBand);

                return armPivot;
            };
            let armL = buildTankArm(-1);
            let armR = buildTankArm(1);
            group.add(armL, armR);

            // Scudo laser curvo minimale allargato a protezione di torso e pettorina (lamina energetica + bordi laser + alone)
            let shield = null;
            let shieldLaserMat = null, shieldBeamMat = null, shieldGlowMat = null;
            if (hasShield) {
                shield = new THREE.Group();
                shield.position.set(0, size * 1.56, size * 0.38);

                const arcR = size * 1.58;
                const arcH = size * 1.86;

                shieldLaserMat = new THREE.MeshBasicMaterial({
                    color: 0x00d8ff,
                    transparent: true,
                    opacity: 0.30,
                    side: THREE.DoubleSide,
                    blending: THREE.AdditiveBlending,
                    depthWrite: false
                });
                shieldBeamMat = new THREE.MeshBasicMaterial({
                    color: 0x7df9ff,
                    transparent: true,
                    opacity: 0.90,
                    blending: THREE.AdditiveBlending,
                    depthWrite: false
                });
                shieldGlowMat = new THREE.SpriteMaterial({
                    map: SharedMat.golemShieldGlow ? SharedMat.golemShieldGlow.map : null,
                    color: 0x00d8ff,
                    transparent: true,
                    opacity: 0.30,
                    blending: THREE.AdditiveBlending,
                    depthWrite: false
                });

                let laserSheet = new THREE.Mesh(SharedGeo.golemLaserArc, shieldLaserMat);
                laserSheet.scale.set(arcR, arcH, arcR);

                let topRim = new THREE.Mesh(SharedGeo.golemLaserEdge, shieldBeamMat);
                topRim.scale.setScalar(arcR);
                topRim.position.y = arcH * 0.5;

                let botRim = new THREE.Mesh(SharedGeo.golemLaserEdge, shieldBeamMat);
                botRim.scale.setScalar(arcR);
                botRim.position.y = -arcH * 0.5;

                let shieldGlow = new THREE.Sprite(shieldGlowMat);
                shieldGlow.scale.set(size * 4.4, size * 3.1, 1);
                shieldGlow.position.set(0, 0, arcR * 0.88);

                shield.add(laserSheet, topRim, botRim, shieldGlow);
                group.add(shield);
            }

            parts.armL = armL; parts.armR = armR; parts.legL = legL; parts.legR = legR;
            parts.core = core; parts.shield = shield;
            parts.shieldLaserMat = shieldLaserMat;
            parts.shieldBeamMat = shieldBeamMat;
            parts.shieldGlowMat = shieldGlowMat;
      } else if (type === 'ring_walker') {

            let body = new THREE.Mesh(SharedGeo.planetSphere, mat);
            body.scale.setScalar(size * 0.80);
            body.position.y = size * 2.55;

            // Occhio ciclope frontale corazzato + guglia polare per leggibilità immediata della direzione
            let eyeHousing = new THREE.Mesh(SharedGeo.torus, darkMat);
            eyeHousing.scale.set(size * 0.34, size * 0.34, size * 0.65);
            eyeHousing.position.set(0, size * 2.58, size * 0.74);

            let eyeLens = new THREE.Mesh(SharedGeo.icosahedron, SharedMat.enemyEye);
            eyeLens.scale.set(size * 0.26, size * 0.22, size * 0.16);
            eyeLens.position.set(0, size * 2.58, size * 0.78);

            let poleSpire = new THREE.Mesh(SharedGeo.cone, darkMat);
            poleSpire.scale.set(size * 0.18, size * 0.54, size * 0.18);
            poleSpire.position.set(0, size * 3.55, 0);
            group.add(eyeHousing, eyeLens, poleSpire);

            let fireRingCoreMat = new THREE.MeshBasicMaterial({
                color: 0xff3318,
                transparent: true,
                opacity: 0.95
            });

            let legL = new THREE.Group();
            legL.position.set(-size * 0.86, size * 2.52, 0);
            legL.rotation.z = -0.13;
            let legLMesh = new THREE.Mesh(SharedGeo.triLeg, mat);
            legLMesh.scale.set(size * 1.18, size * 2.56, size * 1.12);
            let legLWire = new THREE.Mesh(SharedGeo.triLeg, SharedMat.ringWalkerEdge);
            legLWire.scale.set(size * 1.21, size * 2.57, size * 1.15);
            let hipL = new THREE.Mesh(SharedGeo.torus, fireRingCoreMat);
            hipL.rotation.x = Math.PI / 2;
            hipL.position.y = -size * 0.14;
            hipL.scale.set(size * 0.56, size * 0.56, size * 0.90);
            legL.add(legLMesh, legLWire, hipL);

            let legR = new THREE.Group();
            legR.position.set(size * 0.86, size * 2.52, 0);
            legR.rotation.z = 0.13;
            let legRMesh = new THREE.Mesh(SharedGeo.triLeg, mat);
            legRMesh.scale.set(size * 1.18, size * 2.56, size * 1.12);
            let legRWire = new THREE.Mesh(SharedGeo.triLeg, SharedMat.ringWalkerEdge);
            legRWire.scale.set(size * 1.21, size * 2.57, size * 1.15);
            let hipR = new THREE.Mesh(SharedGeo.torus, fireRingCoreMat);
            hipR.rotation.x = Math.PI / 2;
            hipR.position.y = -size * 0.14;
            hipR.scale.set(size * 0.56, size * 0.56, size * 0.90);
            legR.add(legRMesh, legRWire, hipR);

            // Alone posteriore permanente per staccare gambe e corpo dai pavimenti scuri anche a scudo spento
            let bodyBackGlow = new THREE.Sprite(SharedMat.spriteRed);
            bodyBackGlow.position.set(0, size * 1.55, 0);
            bodyBackGlow.scale.set(size * 3.8, size * 4.0, 1);

            let ringPivot = new THREE.Group();
            ringPivot.position.y = size * 2.55;
            ringPivot.rotation.set(0.26, 0, 0.20);

            let fireRingMat = createPlanetRingMaterial();
            let fireRingDisc = new THREE.Mesh(SharedGeo.planetRingDisc, fireRingMat);
            fireRingDisc.scale.setScalar(size * 1.02);

            let fireRingCore = new THREE.Mesh(SharedGeo.torus, fireRingCoreMat);
            fireRingCore.rotation.x = Math.PI / 2;
            fireRingCore.scale.set(size * 1.50, size * 1.50, size * 1.15);

            let ringGlowMat = new THREE.SpriteMaterial({
                color: 0xff2200,
                map: GLOW_TEX,
                transparent: true,
                opacity: 0.50,
                blending: THREE.AdditiveBlending,
                depthWrite: false
            });
            let ringGlow = new THREE.Sprite(ringGlowMat);
            ringGlow.scale.set(size * 4.4, size * 2.3, 1);

            ringPivot.add(fireRingDisc, fireRingCore, ringGlow);
            group.add(body, legL, legR, bodyBackGlow, ringPivot);

            parts.body = body;
            parts.legL = legL;
            parts.legR = legR;
            parts.ringPivot = ringPivot;
            parts.fireRingDisc = fireRingDisc;
            parts.fireRingCore = fireRingCore;
            parts.ringGlow = ringGlow;
            parts.fireRingMat = fireRingMat;
            parts.fireRingCoreMat = fireRingCoreMat;
            parts.ringGlowMat = ringGlowMat;
        } else if (type === 'pursuer') {
            const skin = (typeof SkinSystem !== 'undefined') ? SkinSystem.getCurrentSkin() : { id: 'dark_mage' };
            const geos = PlayerGeometryBuilder.getGeometries(skin.id);
            const rest = PlayerGeometryBuilder.getRestPose(skin.id);
            const gemOff = PlayerGeometryBuilder.getWeaponGemOffset(skin.id);
            const gemData = PlayerGeometryBuilder.getCenteredPart(geos.gem);
            const haloData = PlayerGeometryBuilder.getCenteredPart(geos.halo);

            const darkGemMat = new THREE.MeshPhongMaterial({ color: 0xff1144, emissive: 0xff0033, emissiveIntensity: 1.9 });
            let rigGroup = new THREE.Group();
            let rigScale = isTouchDevice ? 1.24 : 1.16;
            rigGroup.scale.setScalar(rigScale);

            let body = new THREE.Mesh(geos.body, mat);
            body.position.y = 12;

            let head = new THREE.Mesh(geos.head, mat);
            head.position.y = 17;

            let scarf = new THREE.Mesh(geos.scarf, mat);
            scarf.position.y = 12;

            let eyeL = new THREE.Mesh(SharedGeo.box, SharedMat.enemyEye);
            eyeL.scale.set(2.2, 1.45, 1.5);
            eyeL.position.set(-2.7, 0.8, 5.6);
            eyeL.rotation.z = -0.18;
            let eyeR = new THREE.Mesh(SharedGeo.box, SharedMat.enemyEye);
            eyeR.scale.set(2.2, 1.45, 1.5);
            eyeR.position.set(2.7, 0.8, 5.6);
            eyeR.rotation.z = 0.18;
            head.add(eyeL, eyeR);

            let accentMesh = new THREE.Mesh(geos.accent || SharedGeo.box, darkGemMat);
            accentMesh.visible = !!geos.accent;
            body.add(accentMesh);

            let headAccentMesh = new THREE.Mesh(geos.headAccent || SharedGeo.box, darkGemMat);
            headAccentMesh.visible = !!geos.headAccent;
            head.add(headAccentMesh);

            let hatBandMesh = new THREE.Mesh(geos.hatBand || SharedGeo.box, mat);
            hatBandMesh.visible = !!geos.hatBand;
            head.add(hatBandMesh);

            body.add(head, scarf);

            let weaponGroup = new THREE.Group();
            weaponGroup.rotation.order = 'YXZ';
            weaponGroup.position.set(12, 16, 8);
            weaponGroup.rotation.set(rest.rx, rest.ry, rest.rz);

            let staff = new THREE.Mesh(geos.staff, mat);
            let staffGem = new THREE.Mesh(gemData.geo, darkGemMat);
            staffGem.position.set(gemData.offset.x, gemOff.y + gemData.offset.y, gemOff.z + gemData.offset.z);
            let halo = new THREE.Mesh(haloData.geo, darkGemMat);
            halo.position.set(haloData.offset.x, gemOff.y + haloData.offset.y, gemOff.z + haloData.offset.z);
            weaponGroup.add(staff, staffGem, halo);

            let selfGlow = new THREE.Sprite(SharedMat.spriteRed);
            selfGlow.scale.set(48, 48, 1);
            selfGlow.position.set(0, 16, 0);

            rigGroup.add(body, weaponGroup, selfGlow);
            group.add(rigGroup);

            parts.rigGroup = rigGroup;
            parts.body = body;
            parts.head = head;
            parts.scarf = scarf;
            parts.weaponGroup = weaponGroup;
            parts.staff = staff;
            parts.staffGem = staffGem;
            parts.halo = halo;
            parts.accentMesh = accentMesh;
            parts.headAccentMesh = headAccentMesh;
            parts.hatBandMesh = hatBandMesh;
            parts.coreMat = darkGemMat;
            parts.skinId = skin.id;
            parts.restPose = rest;
            parts.eyeL = eyeL;
            parts.eyeR = eyeR;
        } else if (type === 'boss') {
            let elem = (options && options.bossElement) ? options.bossElement : 'red';
            let useMob = AppSettings.useMobileLimits;
            const makeGlowMat = (colHex, emHex, emInt = 1.35, shine = 85) => useMob
                ? new THREE.MeshLambertMaterial({ color: colHex, emissive: emHex, emissiveIntensity: emInt })
                : new THREE.MeshPhongMaterial({ color: colHex, emissive: emHex, emissiveIntensity: emInt, shininess: shine, flatShading: true });

            if (elem === 'blue') {
                // ARCONTE CINETICO (BLU): assetto fluttuante angolare con ali a ventaglio, lame energetiche e alone giroscopico
                let coreMat = makeGlowMat(0xe0f2fe, 0x00ddff, 1.65, 110);
                let trimMat = makeGlowMat(0x38bdf8, 0x0284c7, 1.25, 95);
                let bodyPivot = new THREE.Group();

                let keel = new THREE.Mesh(SharedGeo.cone, darkMat);
                keel.scale.set(size * 0.85, size * 1.35, size * 0.85);
                keel.position.set(0, size * 0.92, 0);
                keel.rotation.x = Math.PI;

                let thruster = new THREE.Mesh(SharedGeo.icosahedron, coreMat);
                thruster.scale.setScalar(size * 0.34);
                thruster.position.set(0, size * 0.42, 0);

                let torso = new THREE.Mesh(SharedGeo.icosahedron, mat);
                torso.scale.set(size * 0.95, size * 1.15, size * 0.72);
                torso.position.set(0, size * 2.02, 0);

                let chestFrame = new THREE.Mesh(SharedGeo.box, darkMat);
                chestFrame.scale.set(size * 1.50, size * 0.48, size * 0.86);
                chestFrame.position.set(0, size * 2.38, 0);

                let core = new THREE.Mesh(SharedGeo.energyOrb, coreMat);
                core.scale.setScalar(size * 0.46);
                core.position.set(0, size * 2.02, size * 0.56);

                let coreGlow = new THREE.Sprite(SharedMat.spriteBlue);
                coreGlow.scale.set(size * 3.8, size * 3.8, 1);
                coreGlow.position.set(0, size * 2.02, size * 0.78);

                let head = new THREE.Mesh(SharedGeo.icosahedron, mat);
                head.scale.set(size * 0.46, size * 0.56, size * 0.50);
                head.position.set(0, size * 3.04, size * 0.08);

                let visor = new THREE.Mesh(SharedGeo.box, coreMat);
                visor.scale.set(size * 0.52, size * 0.14, size * 0.20);
                visor.position.set(0, size * 3.04, size * 0.44);

                let arcCrest = new THREE.Mesh(SharedGeo.cone, trimMat);
                arcCrest.scale.set(size * 0.16, size * 0.52, size * 0.28);
                arcCrest.position.set(0, size * 3.52, size * 0.14);
                arcCrest.rotation.x = 0.28;
                bodyPivot.add(arcCrest);

                let hornL = new THREE.Mesh(SharedGeo.cone, trimMat);
                hornL.scale.set(size * 0.12, size * 0.75, size * 0.12);
                hornL.position.set(-size * 0.32, size * 3.45, -size * 0.05);
                hornL.rotation.set(-0.35, 0, 0.42);
                let hornR = new THREE.Mesh(SharedGeo.cone, trimMat);
                hornR.scale.set(size * 0.12, size * 0.75, size * 0.12);
                hornR.position.set(size * 0.32, size * 3.45, -size * 0.05);
                hornR.rotation.set(-0.35, 0, -0.42);

                let crown = new THREE.Group();
                crown.position.set(0, size * 3.62, 0.0);
                crown.rotation.x = Math.PI / 2;
                let crownOuter = new THREE.Mesh(SharedGeo.torus, trimMat);
                crownOuter.scale.set(size * 0.92, size * 0.92, size * 0.24);
                let crownInner = new THREE.Mesh(SharedGeo.torus, coreMat);
                crownInner.scale.set(size * 0.56, size * 0.56, size * 0.22);
                crownInner.rotation.y = 0.55;
                crown.add(crownOuter, crownInner);

                const buildWing = (side) => {
                    let wg = new THREE.Group();
                    wg.position.set(side * size * 0.42, size * 2.38, -size * 0.45);
                    for (let f = 0; f < 3; f++) {
                        let fin = new THREE.Mesh(SharedGeo.box, f === 1 ? trimMat : mat);
                        fin.scale.set(size * (1.28 - f * 0.18), size * 0.20, size * 0.09);
                        fin.position.set(side * (size * (0.72 + f * 0.10)), size * (0.50 - f * 0.42), -size * 0.10 * f);
                        fin.rotation.z = side * (0.55 - f * 0.34);
                        wg.add(fin);
                    }
                    return wg;
                };
                let wingL = buildWing(-1);
                let wingR = buildWing(1);

                const buildArcArm = (side) => {
                    let ag = new THREE.Group();
                    ag.position.set(side * size * 1.05, size * 2.25, 0);
                    let pauldron = new THREE.Mesh(SharedGeo.cone, mat);
                    pauldron.scale.set(size * 0.36, size * 0.65, size * 0.36);
                    pauldron.rotation.z = -side * 0.65;
                    pauldron.position.set(side * size * 0.08, size * 0.18, 0);
                    let forearm = new THREE.Mesh(SharedGeo.cylinder, darkMat);
                    forearm.scale.set(size * 0.20, size * 1.15, size * 0.20);
                    forearm.position.set(0, -size * 0.42, size * 0.16);
                    forearm.rotation.x = 0.42;
                    let blade = new THREE.Mesh(SharedGeo.cone, coreMat);
                    blade.scale.set(size * 0.14, size * 1.65, size * 0.26);
                    blade.position.set(0, -size * 0.72, size * 1.08);
                    blade.rotation.x = Math.PI / 2;
                    ag.add(pauldron, forearm, blade);
                    return ag;
                };
                let armL = buildArcArm(-1);
                let armR = buildArcArm(1);

                bodyPivot.add(keel, thruster, torso, chestFrame, core, coreGlow, head, visor, hornL, hornR, crown, wingL, wingR, armL, armR);
                group.add(bodyPivot);
                parts.bodyPivot = bodyPivot; parts.torso = torso; parts.core = core; parts.coreGlow = coreGlow;
                parts.crown = crown; parts.crownInner = crownInner;
                parts.wingL = wingL; parts.wingR = wingR; parts.armL = armL; parts.armR = armR;
                parts.coreMat = coreMat; parts.trimMat = trimMat;
            } else if (elem === 'green') {
                // SOVRANA DELL'ALVEARE (VERDE): matriarca chitinosa a 4 zampe con sacca spore, bozzoli dorsali e falci
                let coreMat = makeGlowMat(0xd9f99d, 0x33ff22, 1.50, 80);
                let trimMat = makeGlowMat(0x22c55e, 0x15803d, 1.15, 70);

                let pelvis = new THREE.Mesh(SharedGeo.box, darkMat);
                pelvis.scale.set(size * 1.35, size * 0.48, size * 1.25);
                pelvis.position.set(0, size * 1.15, -size * 0.10);

                const buildBioLeg = (xOff, zOff, tiltZ, tiltX) => {
                    let lg = new THREE.Group();
                    lg.position.set(xOff, size * 1.18, zOff);
                    lg.rotation.set(tiltX, 0, tiltZ);
                    let upper = new THREE.Mesh(SharedGeo.triLeg, mat);
                    upper.scale.set(size * 0.56, size * 1.38, size * 0.56);
                    let tip = new THREE.Mesh(SharedGeo.cone, darkMat);
                    tip.scale.set(size * 0.16, size * 0.55, size * 0.16);
                    tip.position.set(0, -size * 1.18, 0);
                    tip.rotation.x = Math.PI;
                    lg.add(upper, tip);
                    return lg;
                };
                let legFL = buildBioLeg(-size * 0.78, size * 0.35, -0.32, 0.22);
                let legFR = buildBioLeg(size * 0.78, size * 0.35, 0.32, 0.22);
                let legBL = buildBioLeg(-size * 0.85, -size * 0.55, -0.38, -0.25);
                let legBR = buildBioLeg(size * 0.85, -size * 0.55, 0.38, -0.25);

                let torso = new THREE.Mesh(SharedGeo.icosahedron, mat);
                torso.scale.set(size * 1.08, size * 0.92, size * 0.92);
                torso.position.set(0, size * 1.92, size * 0.08);

                let sac = new THREE.Group();
                sac.position.set(0, size * 1.62, -size * 0.96);
                let sacCore = new THREE.Mesh(SharedGeo.icosahedron, coreMat);
                sacCore.scale.set(size * 0.74, size * 0.68, size * 0.96);
                let sacRing = new THREE.Mesh(SharedGeo.torus, darkMat);
                sacRing.scale.set(size * 0.78, size * 0.78, size * 0.28);
                let tailStinger = new THREE.Mesh(SharedGeo.cone, darkMat);
                tailStinger.scale.set(size * 0.22, size * 0.88, size * 0.22);
                tailStinger.position.set(0, -size * 0.14, -size * 1.15);
                tailStinger.rotation.x = -1.72;
                sac.add(sacCore, sacRing, tailStinger);

                let core = new THREE.Mesh(SharedGeo.energyOrb, coreMat);
                core.scale.setScalar(size * 0.44);
                core.position.set(0, size * 1.92, size * 0.88);

                let coreGlow = new THREE.Sprite(SharedMat.spriteGreen);
                coreGlow.scale.set(size * 3.9, size * 3.9, 1);
                coreGlow.position.set(0, size * 1.92, size * 1.05);

                let pods = [];
                for (let p = 0; p < 3; p++) {
                    let px = (p - 1) * size * 0.78;
                    let podBase = new THREE.Mesh(SharedGeo.cone, darkMat);
                    podBase.scale.set(size * 0.24, size * 0.72, size * 0.24);
                    podBase.position.set(px, size * 2.66, -size * (p === 1 ? 0.22 : 0.05));
                    podBase.rotation.z = -(p - 1) * 0.35;
                    let podTip = new THREE.Mesh(SharedGeo.icosahedron, coreMat);
                    podTip.scale.setScalar(size * 0.19);
                    podTip.position.set(px * 1.15, size * 2.98, -size * (p === 1 ? 0.22 : 0.05));
                    group.add(podBase, podTip);
                    pods.push(podTip);
                }

                let head = new THREE.Mesh(SharedGeo.icosahedron, darkMat);
                head.scale.set(size * 0.56, size * 0.50, size * 0.58);
                head.position.set(0, size * 2.86, size * 0.34);

                let brow = new THREE.Mesh(SharedGeo.box, mat);
                brow.scale.set(size * 0.92, size * 0.24, size * 0.65);
                brow.position.set(0, size * 3.06, size * 0.38);

                for (let eIdx = -1; eIdx <= 1; eIdx++) {
                    let eye = new THREE.Mesh(SharedGeo.box, coreMat);
                    eye.scale.set(size * 0.13, size * (eIdx === 0 ? 0.14 : 0.10), size * 0.08);
                    eye.position.set(eIdx * size * 0.20, size * (eIdx === 0 ? 2.90 : 2.80), size * 0.86);
                    group.add(eye);
                }

                let mandL = new THREE.Mesh(SharedGeo.cone, SharedMat.leaperTeeth);
                mandL.scale.set(size * 0.10, size * 0.38, size * 0.10);
                mandL.position.set(-size * 0.20, size * 2.58, size * 0.84);
                mandL.rotation.set(0.95, 0, -0.25);
                let mandR = new THREE.Mesh(SharedGeo.cone, SharedMat.leaperTeeth);
                mandR.scale.set(size * 0.10, size * 0.38, size * 0.10);
                mandR.position.set(size * 0.20, size * 2.58, size * 0.84);
                mandR.rotation.set(0.95, 0, 0.25);

                let crown = new THREE.Group();
                crown.position.set(0, size * 3.38, size * 0.28);
                crown.rotation.x = Math.PI / 2;
                let crownRing = new THREE.Mesh(SharedGeo.torus, trimMat);
                crownRing.scale.set(size * 0.72, size * 0.72, size * 0.22);
                crown.add(crownRing);
                for (let s = 0; s < 6; s++) {
                    let sa = (Math.PI * 2 / 6) * s;
                    let thorn = new THREE.Mesh(SharedGeo.cone, coreMat);
                    thorn.scale.set(size * 0.11, size * 0.42, size * 0.11);
                    thorn.position.set(Math.cos(sa) * size * 0.76, Math.sin(sa) * size * 0.76, -size * 0.16);
                    thorn.rotation.x = -Math.PI / 2;
                    crown.add(thorn);
                }

                const buildScytheArm = (side) => {
                    let ag = new THREE.Group();
                    ag.position.set(side * size * 1.15, size * 2.02, size * 0.12);
                    let shoulder = new THREE.Mesh(SharedGeo.icosahedron, mat);
                    shoulder.scale.setScalar(size * 0.34);
                    let forearm = new THREE.Mesh(SharedGeo.cylinder, darkMat);
                    forearm.scale.set(size * 0.18, size * 1.05, size * 0.18);
                    forearm.position.set(0, -size * 0.45, size * 0.20);
                    forearm.rotation.x = 0.48;
                    let scythe = new THREE.Mesh(SharedGeo.cone, trimMat);
                    scythe.scale.set(size * 0.18, size * 1.55, size * 0.32);
                    scythe.position.set(-side * size * 0.08, -size * 0.85, size * 0.96);
                    scythe.rotation.set(Math.PI / 2 + 0.15, 0, side * 0.18);
                    ag.add(shoulder, forearm, scythe);
                    return ag;
                };
                let armL = buildScytheArm(-1);
                let armR = buildScytheArm(1);

                group.add(pelvis, legFL, legFR, legBL, legBR, torso, sac, core, coreGlow, head, brow, mandL, mandR, crown, armL, armR);
                parts.torso = torso; parts.sac = sac; parts.core = core; parts.coreGlow = coreGlow;
                parts.crown = crown; parts.pods = pods; parts.armL = armL; parts.armR = armR;
                parts.legFL = legFL; parts.legFR = legFR; parts.legBL = legBL; parts.legBR = legBR;
                parts.coreMat = coreMat; parts.trimMat = trimMat;
            } else {
                // COLOSSO DELLA FORGIA (ROSSO): titano vulcanico corazzato con fornaci dorsali, costole apribili e spadone lavico
                let coreMat = makeGlowMat(0xffcc33, 0xff5500, 1.55, 90);
                let trimMat = makeGlowMat(0xff3300, 0xff1100, 1.15, 75);

                let pelvis = new THREE.Mesh(SharedGeo.box, darkMat);
                pelvis.scale.set(size * 1.48, size * 0.46, size * 0.96);
                pelvis.position.set(0, size * 1.02, 0);

                const buildTitanLeg = (side) => {
                    let lg = new THREE.Group();
                    lg.position.set(side * size * 0.56, size * 1.02, 0);
                    let legCol = new THREE.Mesh(SharedGeo.box, darkMat);
                    legCol.scale.set(size * 0.46, size * 1.02, size * 0.54);
                    legCol.position.set(0, -size * 0.51, 0);
                    let greave = new THREE.Mesh(SharedGeo.box, mat);
                    greave.scale.set(size * 0.52, size * 0.58, size * 0.62);
                    greave.position.set(0, -size * 0.68, size * 0.04);
                    let knee = new THREE.Mesh(SharedGeo.cone, trimMat);
                    knee.scale.set(size * 0.16, size * 0.36, size * 0.16);
                    knee.position.set(0, -size * 0.36, size * 0.38);
                    knee.rotation.x = Math.PI / 2;
                    lg.add(legCol, greave, knee);
                    return lg;
                };
                let legL = buildTitanLeg(-1);
                let legR = buildTitanLeg(1);

                let spineBack = new THREE.Mesh(SharedGeo.box, darkMat);
                spineBack.scale.set(size * 1.52, size * 1.42, size * 0.58);
                spineBack.position.set(0, size * 1.92, -size * 0.24);

                let shoulderBar = new THREE.Mesh(SharedGeo.box, mat);
                shoulderBar.scale.set(size * 2.15, size * 0.36, size * 0.88);
                shoulderBar.position.set(0, size * 2.58, -size * 0.06);

                const buildCageDoor = (side) => {
                    let door = new THREE.Group();
                    door.position.set(side * size * 0.72, size * 1.92, size * 0.38);
                    let plate = new THREE.Mesh(SharedGeo.box, mat);
                    plate.scale.set(size * 0.66, size * 1.24, size * 0.24);
                    plate.position.set(-side * size * 0.34, 0, 0);
                    for (let r = -1; r <= 1; r++) {
                        let rib = new THREE.Mesh(SharedGeo.box, darkMat);
                        rib.scale.set(size * 0.68, size * 0.14, size * 0.30);
                        rib.position.set(-side * size * 0.34, r * size * 0.38, size * 0.04);
                        door.add(rib);
                    }
                    door.add(plate);
                    return door;
                };
                let cageL = buildCageDoor(-1);
                let cageR = buildCageDoor(1);

                let core = new THREE.Mesh(SharedGeo.energyOrb, coreMat);
                core.scale.setScalar(size * 0.54);
                core.position.set(0, size * 1.92, size * 0.28);

                let coreGlow = new THREE.Sprite(SharedMat.spriteYellow);
                coreGlow.scale.set(size * 4.4, size * 4.4, 1);
                coreGlow.position.set(0, size * 1.92, size * 0.62);

                const buildStack = (side) => {
                    let st = new THREE.Group();
                    st.position.set(side * size * 0.96, size * 2.75, -size * 0.26);
                    st.rotation.z = -side * 0.24;
                    let pipe = new THREE.Mesh(SharedGeo.cylinder, darkMat);
                    pipe.scale.set(size * 0.24, size * 0.82, size * 0.24);
                    pipe.position.y = size * 0.38;
                    let flame = new THREE.Mesh(SharedGeo.cone, coreMat);
                    flame.scale.set(size * 0.22, size * 0.48, size * 0.22);
                    flame.position.y = size * 0.96;
                    st.add(pipe, flame);
                    return st;
                };
                let stackL = buildStack(-1);
                let stackR = buildStack(1);

                let head = new THREE.Mesh(SharedGeo.box, darkMat);
                head.scale.set(size * 0.64, size * 0.58, size * 0.62);
                head.position.set(0, size * 2.98, size * 0.10);

                let helmBrow = new THREE.Mesh(SharedGeo.box, mat);
                helmBrow.scale.set(size * 0.72, size * 0.22, size * 0.68);
                helmBrow.position.set(0, size * 3.22, size * 0.12);

                let eyeL = new THREE.Mesh(SharedGeo.box, SharedMat.enemyEye);
                eyeL.scale.set(size * 0.16, size * 0.10, size * 0.08);
                eyeL.position.set(-size * 0.17, size * 2.98, size * 0.43);
                let eyeR = new THREE.Mesh(SharedGeo.box, SharedMat.enemyEye);
                eyeR.scale.set(size * 0.16, size * 0.10, size * 0.08);
                eyeR.position.set(size * 0.17, size * 2.98, size * 0.43);

                let hornL = new THREE.Mesh(SharedGeo.cone, trimMat);
                hornL.scale.set(size * 0.18, size * 0.92, size * 0.18);
                hornL.position.set(-size * 0.45, size * 3.40, size * 0.12);
                hornL.rotation.set(0.32, 0, 0.48);
                let hornR = new THREE.Mesh(SharedGeo.cone, trimMat);
                hornR.scale.set(size * 0.18, size * 0.92, size * 0.18);
                hornR.position.set(size * 0.45, size * 3.40, size * 0.12);
                hornR.rotation.set(0.32, 0, -0.48);

                let crown = new THREE.Group();
                crown.position.set(0, size * 3.62, size * 0.10);
                crown.rotation.x = Math.PI / 2;
                let crownRing = new THREE.Mesh(SharedGeo.torus, trimMat);
                crownRing.scale.set(size * 0.78, size * 0.78, size * 0.24);
                crown.add(crownRing);
                for (let k = 0; k < 4; k++) {
                    let ka = (Math.PI / 2) * k;
                    let spike = new THREE.Mesh(SharedGeo.cone, coreMat);
                    spike.scale.set(size * 0.12, size * 0.36, size * 0.12);
                    spike.position.set(Math.cos(ka) * size * 0.78, Math.sin(ka) * size * 0.78, -size * 0.16);
                    spike.rotation.x = -Math.PI / 2;
                    crown.add(spike);
                }

                let armL = new THREE.Group();
                armL.position.set(-size * 1.32, size * 2.25, 0);
                let pauldronL = new THREE.Mesh(SharedGeo.box, mat);
                pauldronL.scale.set(size * 0.56, size * 0.46, size * 0.62);
                let armLMesh = new THREE.Mesh(SharedGeo.cylinder, darkMat);
                armLMesh.scale.set(size * 0.30, size * 1.45, size * 0.30);
                armLMesh.position.y = -size * 0.65;
                let fistL = new THREE.Mesh(SharedGeo.box, trimMat);
                fistL.scale.set(size * 0.42, size * 0.44, size * 0.42);
                fistL.position.y = -size * 1.32;
                armL.add(pauldronL, armLMesh, fistL);

                let armR = new THREE.Group();
                armR.position.set(size * 1.32, size * 2.25, 0);
                let pauldronR = new THREE.Mesh(SharedGeo.box, mat);
                pauldronR.scale.set(size * 0.56, size * 0.46, size * 0.62);
                let armRMesh = new THREE.Mesh(SharedGeo.cylinder, darkMat);
                armRMesh.scale.set(size * 0.30, size * 1.45, size * 0.30);
                armRMesh.position.y = -size * 0.65;
                let hiltGem = new THREE.Mesh(SharedGeo.icosahedron, coreMat);
                hiltGem.scale.setScalar(size * 0.16);
                hiltGem.position.set(0, -size * 1.25, size * 0.46);
                let swordHilt = new THREE.Mesh(SharedGeo.box, darkMat);
                swordHilt.scale.set(size * 0.74, size * 0.18, size * 0.24);
                swordHilt.position.set(0, -size * 1.25, size * 0.38);
                armR.add(hiltGem);
                let sword = new THREE.Mesh(SharedGeo.box, mat);
                sword.scale.set(size * 0.20, size * 2.45, size * 0.52);
                sword.position.set(0, -size * 1.25, size * 1.55);
                sword.rotation.x = Math.PI / 2;
                let swordEdge = new THREE.Mesh(SharedGeo.box, coreMat);
                swordEdge.scale.set(size * 0.10, size * 2.52, size * 0.22);
                swordEdge.position.set(0, -size * 1.25, size * 1.62);
                swordEdge.rotation.x = Math.PI / 2;
                armR.add(pauldronR, armRMesh, swordHilt, sword, swordEdge);

                group.add(pelvis, legL, legR, spineBack, shoulderBar, cageL, cageR, core, coreGlow, stackL, stackR, head, helmBrow, eyeL, eyeR, hornL, hornR, crown, armL, armR);
                parts.legL = legL; parts.legR = legR; parts.cageL = cageL; parts.cageR = cageR;
                parts.core = core; parts.coreGlow = coreGlow; parts.crown = crown;
                parts.stackL = stackL; parts.stackR = stackR;
                parts.armL = armL; parts.armR = armR;
                parts.coreMat = coreMat; parts.trimMat = trimMat;
            }
        }

        if (type !== 'pursuer' && typeof UVAtlasMapper !== 'undefined') {
            UVAtlasMapper.assignEnemyAtlas(type, group, size, parts, options);
        }
        // Quando il nemico ha una texture atlas personalizzata (.PNG), applicala a tutte le parti solide non luminose mappate nell'atlas
        // lasciando intatti occhi, nuclei/gemme emissive, fiamme ed effetti trasparenti/wireframe
        if (mat && mat.map && mat.map._isCustomAtlas) {
            group.traverse(c => {
                if (!c.isMesh || !c.name || !c.material || c.material === mat) return;
                if (c.name.startsWith('glow_')) return;
                if (typeof UVAtlasMapper === 'undefined' || !UVAtlasMapper.isLuminousEnemyMaterial(c.material, parts)) {
                    c.material = mat;
                }
            });
        }
        this.setupShadows(group);
        if (parts.fireRingDisc) { parts.fireRingDisc.castShadow = false; parts.fireRingDisc.receiveShadow = false; }
        if (parts.fireRingCore) { parts.fireRingCore.castShadow = false; parts.fireRingCore.receiveShadow = false; }
        if (parts.softFireRing) { parts.softFireRing.castShadow = false; parts.softFireRing.receiveShadow = false; }
        if (parts.fireRingBase) {
            parts.fireRingBase.traverse(c => { if (c.isMesh) { c.castShadow = false; c.receiveShadow = false; } });
        }
        if (parts.fireShield) {
            parts.fireShield.traverse(c => { if (c.isMesh) { c.castShadow = false; c.receiveShadow = false; } });
        }
        return { group, parts };
    },
    buildTotem(essenceType = 'red', options = null) {
        const elem = (essenceType === 'blue' || essenceType === 'green' || essenceType === 'chroma') ? essenceType : 'red';
        const isChroma = (elem === 'chroma');
        const propKey = 'totem_' + elem;
        const useExt = !(options && options.ignoreCustom) && (typeof window === 'undefined' || window.USE_EXTERNAL_CUSTOM_MODELS !== false);
        const customMap = (useExt && typeof window !== 'undefined' && window.CUSTOM_MODELS && window.CUSTOM_MODELS.props)
            ? (window.CUSTOM_MODELS.props[propKey] || (!isChroma ? window.CUSTOM_MODELS.props.totem : null) || null)
            : null;
        const hasCustomKeys = !!(customMap && Object.keys(customMap).length > 0);
        const baseParts = createTotemPartGeometries(elem);

        const resolveGeo = (partKey, fallbackGeo, keepFallbackIfMissing = false) => {
            if (customMap && customMap[partKey] && customMap[partKey].p && customMap[partKey].p.length >= 9 && typeof UVAtlasMapper !== 'undefined' && UVAtlasMapper.decodeCustomGeo) {
                return UVAtlasMapper.decodeCustomGeo(customMap[partKey]);
            }
            if (customMap && customMap[partKey] && (!customMap[partKey].p || customMap[partKey].p.length < 9)) {
                return UVAtlasMapper.decodeCustomGeo(null);
            }
            if (hasCustomKeys && !keepFallbackIfMissing && typeof UVAtlasMapper !== 'undefined' && UVAtlasMapper.decodeCustomGeo) {
                return UVAtlasMapper.decodeCustomGeo(null);
            }
            return fallbackGeo;
        };

        const tex = (options && options.overrideTex)
            ? options.overrideTex
            : (typeof getPropTexture === 'function' ? getPropTexture(propKey) : CHAR_GRUNGE_TEX);
        const wire = !!(options && options.wireframe);
        const trueCol = !!(tex && tex._isCustomAtlas) || !!(options && options.trueColor);
        const mob = (typeof AppSettings !== 'undefined' && AppSettings.useMobileLimits);

        const elemTint = isChroma ? 0xdbeafe : (elem === 'red' ? 0xff4422 : (elem === 'blue' ? 0x00ddff : 0x33ff66));
        const coreHex = isChroma ? 0xffffff : (elem === 'red' ? 0xffaa33 : (elem === 'blue' ? 0x99f6ff : 0xa7f3d0));
        const coreEmHex = isChroma ? 0xf59e0b : (elem === 'red' ? 0xff3b00 : (elem === 'blue' ? 0x00ccff : 0x22c55e));

        const bodyMat = mob
            ? new THREE.MeshLambertMaterial({ color: trueCol ? 0xffffff : elemTint, emissive: isChroma ? (trueCol ? 0x181228 : 0x261a44) : 0x000000, emissiveIntensity: isChroma ? (trueCol ? 0.14 : 0.25) : 0, map: tex, wireframe: wire })
            : new THREE.MeshStandardMaterial({ color: trueCol ? 0xffffff : elemTint, emissive: isChroma ? (trueCol ? 0x181228 : 0x261a44) : 0x000000, emissiveIntensity: isChroma ? (trueCol ? 0.12 : 0.22) : 0, roughness: isChroma ? 0.34 : 0.58, metalness: isChroma ? 0.42 : 0.24, map: tex, bumpMap: tex, bumpScale: 0.08, wireframe: wire });
        const coreMat = mob
            ? new THREE.MeshLambertMaterial({ color: trueCol ? 0xffffff : coreHex, emissive: trueCol ? 0xffffff : coreEmHex, emissiveIntensity: trueCol ? (isChroma ? 0.85 : 0.72) : (isChroma ? 1.8 : 1.5), map: trueCol ? tex : null, emissiveMap: trueCol ? tex : null, wireframe: wire })
            : new THREE.MeshPhongMaterial({ color: trueCol ? 0xffffff : coreHex, emissive: trueCol ? 0xffffff : coreEmHex, emissiveIntensity: trueCol ? (isChroma ? 0.85 : 0.72) : (isChroma ? 1.75 : 1.45), shininess: 110, flatShading: true, map: trueCol ? tex : null, emissiveMap: trueCol ? tex : null, wireframe: wire });

        const group = new THREE.Group();
        const rigGroup = new THREE.Group();
        const columnGroup = new THREE.Group();

        const pedestal = new THREE.Mesh(resolveGeo('pedestal', baseParts.pedestal), bodyMat);
        pedestal.name = 'pedestal';
        const shaft = new THREE.Mesh(resolveGeo('shaft', baseParts.shaft), bodyMat);
        shaft.name = 'shaft';
        const accents = new THREE.Mesh(resolveGeo('accents', baseParts.accents), bodyMat);
        accents.name = 'accents';
        const crest = new THREE.Mesh(resolveGeo('crest', baseParts.crest), bodyMat);
        crest.name = 'crest';

        columnGroup.add(pedestal, shaft, accents, crest);

        const corePivot = new THREE.Group();
        const coreY = isChroma ? 46.5 : (elem === 'blue' ? 44.0 : 43.0);
        corePivot.position.set(0, coreY, 0);

        const coreMesh = new THREE.Mesh(resolveGeo('core', baseParts.core, true), coreMat);
        coreMesh.name = 'core';
        corePivot.add(coreMesh);

        let glowSprite = null;
        let biomeAuraSprite = null;
        let chromaOrbitPivot = null;
        const chromaExtraMats = [];
        const partsMap = { pedestal, shaft, accents, crest, core: coreMesh };

        if (!(options && options.noSprites) && typeof SharedMat !== 'undefined') {
            const gMat = isChroma
                ? (SharedMat.spriteWhite || SharedMat.spriteYellow)
                : (elem === 'red' ? SharedMat.spriteRed : (elem === 'blue' ? SharedMat.spriteBlue : SharedMat.spriteGreen));
            glowSprite = new THREE.Sprite(gMat);
            glowSprite.scale.set(isChroma ? 52 : 40, isChroma ? 52 : 40, 1);
            corePivot.add(glowSprite);

            biomeAuraSprite = new THREE.Sprite(gMat);
            biomeAuraSprite.position.set(0, 24, 0);
            biomeAuraSprite.scale.set(66, 72, 1);
            biomeAuraSprite.visible = false;
            rigGroup.add(biomeAuraSprite);
        }

        if (isChroma) {
            // 3 cristalli orbitanti Rosso, Blu e Verde attorno al nucleo del Mega Croma Totem
            chromaOrbitPivot = new THREE.Group();
            chromaOrbitPivot.position.set(0, coreY - 2.0, 0);
            const orbColors = [
                { key: 'red', col: 0xff5566, em: 0xff1838, sp: typeof SharedMat !== 'undefined' ? SharedMat.spriteRed : null },
                { key: 'blue', col: 0x67e8f9, em: 0x00ccff, sp: typeof SharedMat !== 'undefined' ? SharedMat.spriteBlue : null },
                { key: 'green', col: 0x86efac, em: 0x22ff44, sp: typeof SharedMat !== 'undefined' ? SharedMat.spriteGreen : null }
            ];
            const orbFallbackGeo = baseParts.orb || new THREE.OctahedronGeometry(2.8, 0);
            for (let i = 0; i < 3; i++) {
                const ang = (Math.PI * 2 / 3) * i;
                const oc = orbColors[i];
                const oMat = mob
                    ? new THREE.MeshLambertMaterial({ color: trueCol ? 0xffffff : oc.col, emissive: trueCol ? 0xffffff : oc.em, emissiveIntensity: trueCol ? 0.72 : 1.6, map: trueCol ? tex : null, emissiveMap: trueCol ? tex : null, wireframe: wire })
                    : new THREE.MeshPhongMaterial({ color: trueCol ? 0xffffff : oc.col, emissive: trueCol ? 0xffffff : oc.em, emissiveIntensity: trueCol ? 0.72 : 1.65, shininess: 100, flatShading: true, map: trueCol ? tex : null, emissiveMap: trueCol ? tex : null, wireframe: wire });
                chromaExtraMats.push(oMat);
                const orbName = 'orb_' + i;
                const orbGeo = resolveGeo(orbName, orbFallbackGeo, false);
                const orb = new THREE.Mesh(orbGeo, oMat);
                orb.name = orbName;
                orb.position.set(Math.cos(ang) * 14.2, Math.sin(i * 2.1) * 2.2, Math.sin(ang) * 14.2);
                orb.castShadow = false;
                if (orbGeo && orbGeo._isDeletedPart) orb.visible = false;
                if (oc.sp && !(options && options.noSprites) && !(orbGeo && orbGeo._isDeletedPart)) {
                    const miniSp = new THREE.Sprite(oc.sp);
                    miniSp.scale.set(22, 22, 1);
                    orb.add(miniSp);
                }
                chromaOrbitPivot.add(orb);
                partsMap[orbName] = orb;
            }
            rigGroup.add(chromaOrbitPivot);
        }

        rigGroup.add(columnGroup, corePivot);
        group.add(rigGroup);
        this.setupShadows(group);
        coreMesh.castShadow = false;

        return {
            group,
            rigGroup,
            columnGroup,
            corePivot,
            coreMesh,
            coreY,
            glowSprite,
            biomeAuraSprite,
            chromaOrbitPivot,
            chromaExtraMats,
            bodyMat,
            coreMat,
            parts: partsMap
        };
    },
    buildRelicPet(petId = 'pet_grimoire', options = null) {
        const useExt = !(options && options.ignoreCustom) && (typeof window === 'undefined' || window.USE_EXTERNAL_CUSTOM_MODELS !== false);
        const customMap = (useExt && typeof window !== 'undefined' && window.CUSTOM_MODELS && window.CUSTOM_MODELS.props)
            ? window.CUSTOM_MODELS.props[petId]
            : null;
        const wire = !!(options && options.wireframe);
        const tex = (options && options.overrideTex)
            ? options.overrideTex
            : (typeof getPropTexture === 'function' ? getPropTexture(petId) : CHAR_GRUNGE_TEX);
        const trueCol = !!(tex && tex._isCustomAtlas) || !!(options && options.trueColor);

        const resolveGeo = (partKey, fallbackGeoOrFactory, uvKind, rect) => {
            if (customMap && customMap[partKey]) {
                if (fallbackGeoOrFactory && typeof fallbackGeoOrFactory !== 'function' && fallbackGeoOrFactory.dispose) {
                    fallbackGeoOrFactory.dispose();
                }
                return UVAtlasMapper.decodeCustomGeo(customMap[partKey]);
            }
            const fallbackGeo = (typeof fallbackGeoOrFactory === 'function') ? fallbackGeoOrFactory() : fallbackGeoOrFactory;
            return _prepUvGeo(fallbackGeo, uvKind, rect);
        };

        const group = new THREE.Group();
        const noSprites = !!(options && options.noSprites);

        if (petId === 'pet_skull') {
            const boneMat = new THREE.MeshStandardMaterial({ color: trueCol ? 0xffffff : 0xf1f5f9, emissive: 0x2b0505, roughness: 0.55, flatShading: true, map: tex, wireframe: wire });
            const eyeMat = wire ? new THREE.MeshBasicMaterial({ color: 0xff0000, wireframe: true }) : SharedMat.enemyEye;
            const cranium = new THREE.Mesh(resolveGeo('cranium', () => new THREE.IcosahedronGeometry(1, 0), 'poly', { u0: 0.02, v0: 0.52, u1: 0.48, v1: 0.98 }), boneMat);
            cranium.scale.set(5.3, 5.1, 5.7); cranium.name = 'cranium';
            const brow = new THREE.Mesh(resolveGeo('brow', () => new THREE.BoxGeometry(1, 1, 1), 'box', { u0: 0.52, v0: 0.52, u1: 0.98, v1: 0.98 }), boneMat);
            brow.scale.set(6.2, 1.6, 2.4); brow.position.set(0, 1.8, 4.0); brow.rotation.x = 0.18; brow.name = 'brow';
            const jaw = new THREE.Mesh(resolveGeo('jaw', () => new THREE.BoxGeometry(1, 1, 1), 'box', { u0: 0.02, v0: 0.02, u1: 0.48, v1: 0.48 }), boneMat);
            jaw.scale.set(4.5, 2.6, 4.2); jaw.position.set(0, -3.7, 1.1); jaw.name = 'jaw';
            const eyeL = new THREE.Mesh(resolveGeo('eyeL', () => new THREE.BoxGeometry(1, 1, 1), 'box', { u0: 0.52, v0: 0.02, u1: 0.74, v1: 0.48 }), eyeMat);
            eyeL.scale.set(1.8, 1.4, 1.4); eyeL.position.set(-1.9, 0.3, 4.7); eyeL.rotation.z = -0.18; eyeL.name = 'eyeL';
            const eyeR = new THREE.Mesh(resolveGeo('eyeR', () => new THREE.BoxGeometry(1, 1, 1), 'box', { u0: 0.76, v0: 0.02, u1: 0.98, v1: 0.48 }), eyeMat);
            eyeR.scale.set(1.8, 1.4, 1.4); eyeR.position.set(1.9, 0.3, 4.7); eyeR.rotation.z = 0.18; eyeR.name = 'eyeR';
            group.add(cranium, brow, jaw, eyeL, eyeR);
            if (!noSprites) {
                const sGlow = new THREE.Sprite(SharedMat.spriteRed); sGlow.scale.set(30, 30, 1);
                group.add(sGlow);
                group.userData.glow = sGlow;
            }
            group.userData.mainMat = boneMat;
            return group;
        }

        if (petId === 'pet_box') {
            const cubeMat = new THREE.MeshStandardMaterial({ color: trueCol ? 0xffffff : 0xdbeafe, emissive: 0x0a3454, metalness: 0.55, roughness: 0.28, map: tex, wireframe: wire });
            const wireMat = new THREE.MeshBasicMaterial({ color: 0x00ddff, wireframe: true });
            const cube = new THREE.Mesh(resolveGeo('cube', () => new THREE.BoxGeometry(1, 1, 1), 'box', { u0: 0.04, v0: 0.04, u1: 0.96, v1: 0.96 }), cubeMat);
            cube.scale.set(7.5, 7.5, 7.5); cube.name = 'cube';
            const wireMesh = new THREE.Mesh(resolveGeo('wire', () => new THREE.BoxGeometry(1, 1, 1), 'box', { u0: 0.04, v0: 0.04, u1: 0.96, v1: 0.96 }), wireMat);
            wireMesh.scale.set(9.0, 9.0, 9.0); wireMesh.name = 'wire';
            const outerRing = new THREE.Mesh(resolveGeo('outerRing', () => new THREE.TorusGeometry(1, 0.1, 8, 24), 'torus', { u0: 0.04, v0: 0.04, u1: 0.96, v1: 0.96 }), wireMat);
            outerRing.scale.set(7.8, 7.8, 2.0); outerRing.name = 'outerRing';
            group.add(cube, wireMesh, outerRing);
            let bGlow = null;
            if (!noSprites) {
                bGlow = new THREE.Sprite(SharedMat.spriteBlue); bGlow.scale.set(28, 28, 1);
                group.add(bGlow);
            }
            group.userData = { wireMat, bGlow, outerRing, mainMat: cubeMat };
            return group;
        }

        if (petId === 'pet_wisp') {
            const wCoreMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x38bdf8, emissiveIntensity: 0.9, map: tex, roughness: 0.25, wireframe: wire });
            const ringMat1 = new THREE.MeshBasicMaterial({ color: 0x00ddff, wireframe: true });
            const ringMat2 = new THREE.MeshBasicMaterial({ color: 0xffffff, wireframe: true });
            const wCore = new THREE.Mesh(resolveGeo('core', () => new THREE.IcosahedronGeometry(1, 0), 'poly', { u0: 0.04, v0: 0.52, u1: 0.96, v1: 0.96 }), wCoreMat);
            wCore.scale.setScalar(4.4); wCore.name = 'core';
            const wRing1 = new THREE.Mesh(resolveGeo('ring1', () => new THREE.TorusGeometry(1, 0.1, 8, 24), 'torus', { u0: 0.02, v0: 0.02, u1: 0.48, v1: 0.48 }), ringMat1);
            wRing1.scale.set(7.2, 7.2, 2.2); wRing1.rotation.x = Math.PI / 3; wRing1.name = 'ring1';
            const wRing2 = new THREE.Mesh(resolveGeo('ring2', () => new THREE.TorusGeometry(1, 0.1, 8, 24), 'torus', { u0: 0.52, v0: 0.02, u1: 0.98, v1: 0.48 }), ringMat2);
            wRing2.scale.set(6.2, 6.2, 2.0); wRing2.rotation.y = Math.PI / 3; wRing2.name = 'ring2';
            group.add(wCore, wRing1, wRing2);
            if (!noSprites) {
                const wGlow = new THREE.Sprite(SharedMat.spriteBlue); wGlow.scale.set(32, 32, 1);
                group.add(wGlow);
            }
            group.userData = { wRing1, wRing2, mainMat: wCoreMat };
            return group;
        }

        // Default: pet_grimoire
        const coverMat = new THREE.MeshStandardMaterial({ color: trueCol ? 0xffffff : 0x8b46d6, emissive: 0x2e0654, roughness: 0.45, map: tex, wireframe: wire });
        const pageMat = new THREE.MeshBasicMaterial({ color: 0xfef3a8, map: tex, wireframe: wire });
        const gRingMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24, wireframe: true });
        const spine = new THREE.Mesh(resolveGeo('spine', () => new THREE.CylinderGeometry(1, 1, 1, 12), 'cylinder', { u0: 0.02, v0: 0.52, u1: 0.48, v1: 0.98 }), coverMat);
        spine.scale.set(1.1, 9.0, 1.1); spine.rotation.x = Math.PI / 2; spine.position.set(0, -0.7, 0); spine.name = 'spine';
        const coverL = new THREE.Mesh(resolveGeo('coverL', () => new THREE.BoxGeometry(1, 1, 1), 'box', { u0: 0.02, v0: 0.52, u1: 0.48, v1: 0.98 }), coverMat);
        coverL.scale.set(6.2, 1.0, 8.8); coverL.position.set(-2.9, 0.1, 0); coverL.rotation.z = 0.34; coverL.name = 'coverL';
        const coverR = new THREE.Mesh(resolveGeo('coverR', () => new THREE.BoxGeometry(1, 1, 1), 'box', { u0: 0.02, v0: 0.52, u1: 0.48, v1: 0.98 }), coverMat);
        coverR.scale.set(6.2, 1.0, 8.8); coverR.position.set(2.9, 0.1, 0); coverR.rotation.z = -0.34; coverR.name = 'coverR';
        const pageL = new THREE.Mesh(resolveGeo('pageL', () => new THREE.BoxGeometry(1, 1, 1), 'box', { u0: 0.52, v0: 0.52, u1: 0.98, v1: 0.98 }), pageMat);
        pageL.scale.set(5.4, 0.9, 7.8); pageL.position.set(-2.5, 0.9, 0); pageL.rotation.z = 0.28; pageL.name = 'pageL';
        const pageR = new THREE.Mesh(resolveGeo('pageR', () => new THREE.BoxGeometry(1, 1, 1), 'box', { u0: 0.52, v0: 0.52, u1: 0.98, v1: 0.98 }), pageMat);
        pageR.scale.set(5.4, 0.9, 7.8); pageR.position.set(2.5, 0.9, 0); pageR.rotation.z = -0.28; pageR.name = 'pageR';
        const gRing = new THREE.Mesh(resolveGeo('ring', () => new THREE.TorusGeometry(1, 0.1, 8, 24), 'torus', { u0: 0.02, v0: 0.02, u1: 0.98, v1: 0.48 }), gRingMat);
        gRing.scale.set(7.6, 7.6, 1.5); gRing.rotation.x = Math.PI / 2; gRing.name = 'ring';
        group.add(spine, coverL, coverR, pageL, pageR, gRing);
        if (!noSprites) {
            const gGlow = new THREE.Sprite(SharedMat.spriteYellow); gGlow.scale.set(28, 28, 1);
            group.add(gGlow);
        }
        group.userData.mainMat = coverMat;
        group.userData.ringMat = gRingMat;
        return group;
    },
    buildEssenceContainer(biomeTheme = 0, options = null) {
        const theme = (biomeTheme === 1 || biomeTheme === 2) ? biomeTheme : 0;
        const biomeKey = theme === 1 ? 'lava' : (theme === 2 ? 'ice' : 'forest');
        const propKey = 'essence_pod_' + biomeKey;
        const useExt = !(options && options.ignoreCustom) && (typeof window === 'undefined' || window.USE_EXTERNAL_CUSTOM_MODELS !== false);
        const customMap = (useExt && typeof window !== 'undefined' && window.CUSTOM_MODELS && window.CUSTOM_MODELS.props)
            ? (window.CUSTOM_MODELS.props[propKey] || null)
            : null;
        const hasCustomKeys = !!(customMap && Object.keys(customMap).length > 0);
        const hasAnyCustomPip = !!(customMap && (customMap.pip_0 || customMap.pip_1 || customMap.pip_2));
        const baseParts = this._getEssenceContainerPartGeometries(theme);

        const resolveGeo = (partKey, fallbackGeo, keepFallbackIfMissing = false) => {
            if (customMap && customMap[partKey] && customMap[partKey].p && customMap[partKey].p.length >= 9 && typeof UVAtlasMapper !== 'undefined' && UVAtlasMapper.decodeCustomGeo) {
                return UVAtlasMapper.decodeCustomGeo(customMap[partKey]);
            }
            if (customMap && customMap[partKey] && (!customMap[partKey].p || customMap[partKey].p.length < 9)) {
                return UVAtlasMapper.decodeCustomGeo(null);
            }
            if (hasCustomKeys && !keepFallbackIfMissing && typeof UVAtlasMapper !== 'undefined' && UVAtlasMapper.decodeCustomGeo) {
                return UVAtlasMapper.decodeCustomGeo(null);
            }
            return fallbackGeo;
        };

        const tex = (options && options.overrideTex)
            ? options.overrideTex
            : (typeof getPropTexture === 'function' ? getPropTexture(propKey) : CHAR_GRUNGE_TEX);
        const wire = !!(options && options.wireframe);
        const trueCol = !!(tex && tex._isCustomAtlas) || !!(options && options.trueColor);
        const mob = (typeof AppSettings !== 'undefined' && AppSettings.useMobileLimits);
        const noSprites = !!(options && options.noSprites);

        const group = new THREE.Group();
        const rigGroup = new THREE.Group();
        const bubbles = [];
        const pips = [];
        const partsMap = {};
        let glowSprite = null;
        let bodyMat = null;
        let coreMat = null;
        let spireMat = null;

        if (theme === 2) {
            // CONTENITORE GHIACCIO: base ardesia (bodyMat) + 4 schegge esterne opache/brinate (spireMat, zero emissione) + guglia centrale essenza luminosa (coreMat)
            bodyMat = mob
                ? new THREE.MeshLambertMaterial({ color: trueCol ? 0xffffff : 0x1e293b, map: tex, wireframe: wire })
                : new THREE.MeshStandardMaterial({ color: trueCol ? 0xffffff : 0x1e293b, roughness: 0.86, metalness: 0.14, flatShading: true, map: tex, wireframe: wire });
            spireMat = mob
                ? new THREE.MeshLambertMaterial({ color: trueCol ? 0xffffff : 0x3b5978, map: tex, wireframe: wire })
                : new THREE.MeshStandardMaterial({ color: trueCol ? 0xffffff : 0x3b5978, roughness: 0.38, metalness: 0.16, flatShading: true, map: tex, wireframe: wire });
            coreMat = mob
                ? new THREE.MeshLambertMaterial({ color: trueCol ? 0xffffff : 0x7dd3fc, emissive: trueCol ? 0xffffff : 0x0284c7, emissiveIntensity: trueCol ? 0.62 : 0.85, map: tex, emissiveMap: trueCol ? tex : null, wireframe: wire })
                : new THREE.MeshStandardMaterial({ color: trueCol ? 0xffffff : 0x7dd3fc, emissive: trueCol ? 0xffffff : 0x0284c7, emissiveIntensity: trueCol ? 0.62 : 0.85, roughness: 0.18, metalness: 0.22, flatShading: true, map: tex, emissiveMap: trueCol ? tex : null, wireframe: wire });

            const baseMesh = new THREE.Mesh(resolveGeo('base', baseParts.base), bodyMat);
            baseMesh.name = 'base';
            const spireMesh = new THREE.Mesh(resolveGeo('spire', baseParts.spire), coreMat);
            spireMesh.name = 'spire';
            const shardsMesh = new THREE.Mesh(resolveGeo('shards', baseParts.shards), spireMat);
            shardsMesh.name = 'shards';
            rigGroup.add(baseMesh, spireMesh, shardsMesh);
            partsMap.base = baseMesh;
            partsMap.spire = spireMesh;
            partsMap.shards = shardsMesh;

            if (!noSprites && typeof SharedMat !== 'undefined' && SharedMat.spriteBlue) {
                glowSprite = new THREE.Sprite(SharedMat.spriteBlue);
                glowSprite.scale.set(40, 44, 1);
                glowSprite.position.set(0, 18, 0);
                rigGroup.add(glowSprite);
            }
        } else if (theme === 1) {
            // CONTENITORE LAVA: crosta basaltica opaca senza emissione (bodyMat) + cupola magma e 3 bolle emissive (coreMat)
            bodyMat = mob
                ? new THREE.MeshLambertMaterial({ color: trueCol ? 0xffffff : 0x261412, map: tex, wireframe: wire })
                : new THREE.MeshStandardMaterial({ color: trueCol ? 0xffffff : 0x261412, roughness: 0.90, metalness: 0.10, flatShading: true, map: tex, wireframe: wire });
            coreMat = mob
                ? new THREE.MeshLambertMaterial({ color: trueCol ? 0xffffff : 0xff5a1f, emissive: trueCol ? 0xffffff : 0xff2200, emissiveIntensity: trueCol ? 0.68 : 1.15, map: tex, emissiveMap: trueCol ? tex : null, wireframe: wire })
                : new THREE.MeshStandardMaterial({ color: trueCol ? 0xffffff : 0xff5a1f, emissive: trueCol ? 0xffffff : 0xff2200, emissiveIntensity: trueCol ? 0.68 : 1.15, roughness: 0.28, flatShading: true, map: tex, emissiveMap: trueCol ? tex : null, wireframe: wire });

            const crustMesh = new THREE.Mesh(resolveGeo('crust', baseParts.crust), bodyMat);
            crustMesh.name = 'crust';
            const coreMesh = new THREE.Mesh(resolveGeo('core', baseParts.core), coreMat);
            coreMesh.name = 'core';
            rigGroup.add(crustMesh, coreMesh);
            partsMap.crust = crustMesh;
            partsMap.core = coreMesh;

            const bOffsets = [[-4.5, 19, 3], [5, 17.5, -3.5], [0, 21.5, 0]];
            for (let i = 0; i < bOffsets.length; i++) {
                const bName = 'bubble_' + i;
                const bGeo = resolveGeo(bName, baseParts.bubbles[i], false);
                const b = new THREE.Mesh(bGeo, coreMat);
                b.name = bName;
                b.position.set(bOffsets[i][0], bOffsets[i][1], bOffsets[i][2]);
                b.userData.baseY = bOffsets[i][1];
                b.userData.phase = i * 2.1;
                if (bGeo && bGeo._isDeletedPart) b.visible = false;
                rigGroup.add(b);
                bubbles.push(b);
                partsMap[bName] = b;
            }
            if (!noSprites && typeof SharedMat !== 'undefined' && SharedMat.spriteRed) {
                glowSprite = new THREE.Sprite(SharedMat.spriteRed);
                glowSprite.scale.set(44, 42, 1);
                glowSprite.position.set(0, 14, 0);
                rigGroup.add(glowSprite);
            }
        } else {
            // CONTENITORE FORESTA: base muschiosa e 5 radici opache (bodyMat, zero emissione) + bozzolo essenza luminoso (coreMat)
            bodyMat = mob
                ? new THREE.MeshLambertMaterial({ color: trueCol ? 0xffffff : 0x5c3a21, map: tex, wireframe: wire })
                : new THREE.MeshStandardMaterial({ color: trueCol ? 0xffffff : 0x5c3a21, roughness: 0.88, metalness: 0.06, flatShading: true, map: tex, wireframe: wire });
            coreMat = mob
                ? new THREE.MeshLambertMaterial({ color: trueCol ? 0xffffff : 0x4ade80, emissive: trueCol ? 0xffffff : 0x16a34a, emissiveIntensity: trueCol ? 0.64 : 0.95, map: tex, emissiveMap: trueCol ? tex : null, wireframe: wire })
                : new THREE.MeshStandardMaterial({ color: trueCol ? 0xffffff : 0x4ade80, emissive: trueCol ? 0xffffff : 0x16a34a, emissiveIntensity: trueCol ? 0.64 : 0.95, roughness: 0.24, flatShading: true, map: tex, emissiveMap: trueCol ? tex : null, wireframe: wire });

            const baseMesh = new THREE.Mesh(resolveGeo('base', baseParts.base), bodyMat);
            baseMesh.name = 'base';
            const rootsMesh = new THREE.Mesh(resolveGeo('roots', baseParts.roots), bodyMat);
            rootsMesh.name = 'roots';
            const coreMesh = new THREE.Mesh(resolveGeo('core', baseParts.core), coreMat);
            coreMesh.name = 'core';
            rigGroup.add(baseMesh, rootsMesh, coreMesh);
            partsMap.base = baseMesh;
            partsMap.roots = rootsMesh;
            partsMap.core = coreMesh;

            if (!noSprites && typeof SharedMat !== 'undefined' && SharedMat.spriteGreen) {
                glowSprite = new THREE.Sprite(SharedMat.spriteGreen);
                glowSprite.scale.set(42, 42, 1);
                glowSprite.position.set(0, 15, 0);
                rigGroup.add(glowSprite);
            }
        }

        // 3 indicatori cristallini fluttuanti in cima (mappati su Q4 e personalizzabili via .OBJ/.PNG)
        const pipCol = theme === 1 ? 0xff7a33 : (theme === 2 ? 0x38bdf8 : 0x4ade80);
        const pipMat = new THREE.MeshBasicMaterial({ color: trueCol ? 0xffffff : pipCol, map: tex, wireframe: wire });
        const pipPivot = new THREE.Group();
        pipPivot.position.set(0, 39, 0);
        for (let i = 0; i < 3; i++) {
            const a = (Math.PI * 2 / 3) * i;
            const pipName = 'pip_' + i;
            const pGeo = resolveGeo(pipName, baseParts.pips[i], !hasAnyCustomPip);
            const pip = new THREE.Mesh(pGeo, pipMat);
            pip.name = pipName;
            pip.position.set(Math.cos(a) * 8.5, 0, Math.sin(a) * 8.5);
            if (pGeo && pGeo._isDeletedPart) pip.visible = false;
            pipPivot.add(pip);
            pips.push(pip);
            partsMap[pipName] = pip;
        }
        rigGroup.add(pipPivot);

        group.add(rigGroup);
        this.setupShadows(group);
        if (glowSprite) glowSprite.castShadow = false;
        pipPivot.traverse(c => { if (c.isMesh) c.castShadow = false; });

        return {
            group,
            rigGroup,
            bubbles,
            pipPivot,
            pips,
            coreMat,
            bodyMat,
            spireMat,
            pipMat,
            glowSprite,
            parts: partsMap,
            dispose() {
                if (bodyMat && bodyMat.dispose) bodyMat.dispose();
                if (coreMat && coreMat.dispose) coreMat.dispose();
                if (spireMat && spireMat.dispose) spireMat.dispose();
                if (pipMat && pipMat.dispose) pipMat.dispose();
            }
        };
    },
    _getEssenceContainerPartGeometries(biomeTheme = 0) {
        if (!this._essenceContainerPartCache) this._essenceContainerPartCache = {};
        const key = (biomeTheme === 1 || biomeTheme === 2) ? biomeTheme : 0;
        if (this._essenceContainerPartCache[key]) return this._essenceContainerPartCache[key];

        // 4 quadranti UV puliti senza sovrapposizioni:
        // Q1 Top-Left  (R_MAIN): Struttura principale (roots / cupola magma / guglia ghiaccio)
        // Q2 Top-Right (R_CORE): Nucleo / Bolle / Schegge laterali
        // Q3 Bot-Left  (R_BASE): Base / Crosta basaltica
        // Q4 Bot-Right (R_PIPS): 3 Indicatori cristallini fluttuanti
        const R_MAIN = { u0: 0.02, v0: 0.52, u1: 0.48, v1: 0.98 };
        const R_CORE = { u0: 0.52, v0: 0.52, u1: 0.98, v1: 0.98 };
        const R_BASE = { u0: 0.02, v0: 0.02, u1: 0.48, v1: 0.48 };
        const R_PIPS = { u0: 0.52, v0: 0.02, u1: 0.98, v1: 0.48 };
        const sub = (rect, x0, y0, x1, y1) => (typeof UVAtlasMapper !== 'undefined' && UVAtlasMapper.subRect)
            ? UVAtlasMapper.subRect(rect, x0, y0, x1, y1)
            : rect;

        const pips = [];
        for (let i = 0; i < 3; i++) {
            const pGeo = new THREE.OctahedronGeometry(2.5, 0);
            pGeo.scale(0.85, 1.3, 0.85);
            const uGeo = _prepUvGeo(pGeo, 'poly', sub(R_PIPS, 0.03 + i * 0.32, 0.08, 0.31 + i * 0.32, 0.92));
            uGeo._isGlobalCached = true;
            pips.push(uGeo);
        }

        let entry = null;
        if (key === 2) {
            const baseRaw = new THREE.CylinderGeometry(16, 20, 4.5, 7);
            baseRaw.translate(0, 2.25, 0);
            const base = _prepUvGeo(baseRaw, 'cylinder', R_BASE);
            base._isGlobalCached = true;

            const spireRaw = new THREE.ConeGeometry(7.2, 34, 6);
            spireRaw.translate(0, 19, 0);
            const spire = _prepUvGeo(spireRaw, 'cone', R_MAIN);
            spire._isGlobalCached = true;

            const dirs = [[9, 10, 4, 0.38, -0.35], [-9, 9, 5, 0.35, 0.42], [4, 11, -9, -0.40, -0.18], [-6, 10, -8, -0.36, 0.28]];
            const shardParts = [];
            const mat4 = new THREE.Matrix4();
            const quat = new THREE.Quaternion();
            const posV = new THREE.Vector3();
            const sclV = new THREE.Vector3(1, 1, 1);
            for (let i = 0; i < dirs.length; i++) {
                const sh = new THREE.ConeGeometry(4.6, 21, 5);
                posV.set(dirs[i][0], dirs[i][1], dirs[i][2]);
                quat.setFromEuler(new THREE.Euler(dirs[i][3], i * 1.1, dirs[i][4]));
                mat4.compose(posV, quat, sclV);
                sh.applyMatrix4(mat4);
                const col = i % 2, row = Math.floor(i / 2);
                shardParts.push(_prepUvGeo(sh, 'cone', sub(R_CORE, col * 0.50 + 0.03, row * 0.50 + 0.03, col * 0.50 + 0.47, row * 0.50 + 0.47)));
            }
            const shards = _mergeUvParts(shardParts);
            entry = { base, spire, shards, pips };
        } else if (key === 1) {
            const coreRaw = new THREE.IcosahedronGeometry(13.5, 0);
            coreRaw.scale(1.0, 0.88, 1.0);
            coreRaw.translate(0, 12.5, 0);
            const core = _prepUvGeo(coreRaw, 'poly', R_MAIN);
            core._isGlobalCached = true;

            const crustAngles = [0.2, 1.4, 2.7, 4.0, 5.1];
            const crustParts = [];
            const mat4 = new THREE.Matrix4();
            const quat = new THREE.Quaternion();
            const posV = new THREE.Vector3();
            const sclV = new THREE.Vector3(1.0, 0.78, 1.0);
            const rockSlots = [
                [0.02, 0.52, 0.32, 0.98],
                [0.35, 0.52, 0.65, 0.98],
                [0.68, 0.52, 0.98, 0.98],
                [0.08, 0.02, 0.48, 0.48],
                [0.52, 0.02, 0.92, 0.48]
            ];
            for (let i = 0; i < crustAngles.length; i++) {
                const a = crustAngles[i];
                const r = 10.5 + (i % 2) * 2.2;
                const rk = new THREE.DodecahedronGeometry(7.5, 0);
                posV.set(Math.cos(a) * r, 5.5 + (i % 2) * 2.5, Math.sin(a) * r);
                quat.setFromEuler(new THREE.Euler(i * 0.7, a, i * 0.4));
                mat4.compose(posV, quat, sclV);
                rk.applyMatrix4(mat4);
                const sl = rockSlots[i];
                crustParts.push(_prepUvGeo(rk, 'poly', sub(R_BASE, sl[0], sl[1], sl[2], sl[3])));
            }
            const crust = _mergeUvParts(crustParts);

            const bubbles = [];
            for (let i = 0; i < 3; i++) {
                const bubRaw = new THREE.SphereGeometry(3.2, 6, 5);
                const bubGeo = _prepUvGeo(bubRaw, 'sphere', sub(R_CORE, 0.03 + i * 0.32, 0.14, 0.31 + i * 0.32, 0.86));
                bubGeo._isGlobalCached = true;
                bubbles.push(bubGeo);
            }
            entry = { crust, core, bubbles, pips };
        } else {
            const baseRaw = new THREE.CylinderGeometry(15, 18.5, 3.8, 7);
            baseRaw.translate(0, 1.9, 0);
            const base = _prepUvGeo(baseRaw, 'cylinder', R_BASE);
            base._isGlobalCached = true;

            const coreRaw = new THREE.OctahedronGeometry(9.0, 0);
            coreRaw.scale(0.95, 1.25, 0.95);
            coreRaw.translate(0, 14.5, 0);
            const core = _prepUvGeo(coreRaw, 'poly', R_CORE);
            core._isGlobalCached = true;

            const ribCount = 5;
            const rootParts = [];
            for (let i = 0; i < ribCount; i++) {
                const a = (Math.PI * 2 / ribCount) * i + 0.25;
                const rib = new THREE.CylinderGeometry(1.7, 3.1, 25, 5);
                rib.rotateZ(0.36);
                rib.translate(9.2, 12.0, 0);
                rib.rotateY(a);
                rootParts.push(_prepUvGeo(rib, 'cylinder', sub(R_MAIN, 0.02 + i * 0.192, 0.03, 0.196 + i * 0.192, 0.97)));
            }
            const roots = _mergeUvParts(rootParts);
            entry = { base, roots, core, pips };
        }

        this._essenceContainerPartCache[key] = entry;
        return entry;
    }
};
