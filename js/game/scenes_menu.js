  const TransitionSystem = {
    el: null,
    _wiping: false,
    _wipeTimer: null,
    init() { this.el = document.getElementById('wipe-transition'); },
    wipeIn(callback) {
        if (this._wiping) return;
        this._wiping = true;
        if (!this.el) this.init();
        this.el.style.transitionDuration = '300ms';
        this.el.style.clipPath = 'circle(150% at 50% 50%)';
        if (this._wipeTimer) clearTimeout(this._wipeTimer);
        this._wipeTimer = setTimeout(() => {
            this._wipeTimer = null;
            this._wiping = false;
            if (typeof callback === 'function') callback();
        }, 300);
    },
    wipeOut() {
        if (this._wipeTimer) { clearTimeout(this._wipeTimer); this._wipeTimer = null; }
        this._wiping = false;
        if (!this.el) this.init();
        this.el.style.transitionDuration = '400ms';
        this.el.style.clipPath = 'circle(0% at 50% 50%)';
    }
};
  const TitleSystem = {
    scene: null, camera: null, renderer: null, container: null,
    composer: null, bloomPass: null, ultraPostPass: null, useComposer: false,
    worldGroup: null, boxGroup: null, cubeHitMesh: null, heroGroup: null, heroParts: null,
    altarGroup: null, altarMat: null, cliffRockMat: null,
    runeMesh: null, obeliskMat: null, obeliskOrbGlow: null,
    chromaTotem: null, chromaTotemShadow: null, chromaTotemRing: null, chromaTotemRingMat: null, chromaTotemRayMat: null,
    groundGrassMat: null, groundDirtMat: null, menuGrassMat: null, menuCanopyMat: null,
    grassInst: null, totalGrassSpawned: 0, meshTrees: null, meshCanopy: null, meshTreeShadows: null,
    skyDomeMat: null, voidEnergyMat: null, mistRingMat: null, mistRingMesh: null,
    rayGroup: null, rayMat: null, crystalMat: null, isletRockMat: null, isletTopMat: null,
    gpuParticles: null, gpuPartMat: null, totalGpuParticles: 0,
    wireMat: null, mainLight: null, heroLight: null, rimLight: null, hemiLight: null, heroShadow: null,
    monsters: [], flyers: [], rings: [], orbs: [], floatingIslets: [], particles: [],
    _texCache: {}, _ownedTextures: [],
    uMenuTime: { value: 0 }, uShockwave: { value: 0 }, uMenuHover: { value: 0 },
    targetColors: null,
    time: 0, camAngle: 0.6, initialized: false, active: false,
    isExploding: false, explosionTime: 0,
    spinBoost: 0, heroActionTimer: 0, monsterPulse: 0, themeCycle: 0,
    isCubeHovered: false, _lastHoverCheck: 0,
    mouseNDC: { x: 0, y: 0 }, parallaxCur: { x: 0, y: 0 },
    raycaster: new THREE.Raycaster(), mouse: new THREE.Vector2(),
    _tmpVec3: new THREE.Vector3(),

    isSplitLayout() {
        const vp = (typeof AppSettings !== 'undefined' && AppSettings.getViewportSize)
            ? AppSettings.getViewportSize()
            : { width: window.innerWidth || 1, height: window.innerHeight || 1 };
        const aspect = vp.width / Math.max(1, vp.height);
        const isMobLand = document.body && (document.body.classList.contains('mobile-landscape') || document.body.classList.contains('force-rotate-landscape'));
        return aspect >= 1.12 && (vp.width >= 760 || isMobLand);
    },

    THEME_PRESETS: [
        {
            fog: 0x090414, skyTop: 0x060412, skyHorizon: 0x1a0b36,
            voidDeep: 0x1e063a, voidGlow: 0x9b4dff, mist: 0x7c3aed,
            dirt: 0x7b8570, grass: 0x86ad72, rock: 0x5d6b57,
            foliage: 0x1f3011, canopy: 0x243813,
            elem: 0x22FF44,
            sprite: 'spriteGreen', suffix: ''
        },
        {
            fog: 0x12040a, skyTop: 0x0c0206, skyHorizon: 0x340c12,
            voidDeep: 0x1e063a, voidGlow: 0x9b4dff, mist: 0x7c3aed,
            dirt: 0x8a5d52, grass: 0xa65a48, rock: 0x5c3c36,
            foliage: 0x1d130e, canopy: 0x291a13,
            elem: 0xFF1838,
            sprite: 'spriteRed', suffix: '_lava'
        },
        {
            fog: 0x060a1c, skyTop: 0x030816, skyHorizon: 0x0c274d,
            voidDeep: 0x1e063a, voidGlow: 0x9b4dff, mist: 0x7c3aed,
            dirt: 0x4e7598, grass: 0x5684aa, rock: 0x426486,
            foliage: 0x244662, canopy: 0x2b5476,
            elem: 0x00CCFF,
            sprite: 'spriteBlue', suffix: '_ice'
        }
    ],

    getMenuPixelRatio() {
        const dpr = window.devicePixelRatio || 1;
        if (isTouchDevice) return AppSettings.getTargetPixelRatio();
        if (AppSettings.isLow) return 0.68;
        return AppSettings.isUltra ? Math.min(dpr, 1.75) : Math.min(dpr, 1.05);
    },

    getTerrainHeight(x, z) {
        const r = Math.hypot(x, z);
        const rimT = Math.max(0, Math.min(1, (r - 190) / 36));
        const rimFade = 1.0 - rimT * rimT * (3.0 - 2.0 * rimT);

        // Centro pianeggiante per l'altare (r <= 52) e collinette organiche esterne
        const centerT = Math.max(0, Math.min(1, (r - 52) / 40));
        const centerFade = centerT * centerT * (3.0 - 2.0 * centerT);

        const hills = (Math.sin(x * 0.024 + 0.5) * Math.cos(z * 0.022 - 0.3) * 2.1 + Math.sin((x + z) * 0.036) * 0.8) * centerFade * rimFade;
        return hills;
    },

    createIslandGroundGeo(rad, rings = 16, segs = 64) {
        const positions = [0, this.getTerrainHeight(0, 0), 0];
        const uvs = [0.5, 0.5];
        const uvRepeat = 13.5;

        for (let rIdx = 1; rIdx <= rings; rIdx++) {
            const frac = rIdx / rings;
            const edgeWeight = Math.pow(frac, 1.5);
            for (let sIdx = 0; sIdx < segs; sIdx++) {
                const ang = (sIdx / segs) * Math.PI * 2;
                const jag = Math.sin(ang * 7.0) * 6.5 + Math.cos(ang * 13.0 - 1.2) * 4.2 + Math.sin(ang * 21.0 + 0.7) * 2.2;
                const dist = frac * rad + jag * edgeWeight;
                const vx = Math.cos(ang) * dist;
                const vz = Math.sin(ang) * dist;
                const vy = this.getTerrainHeight(vx, vz);
                positions.push(vx, vy, vz);
                uvs.push((vx / (rad * 2)) * uvRepeat + 0.5, (vz / (rad * 2)) * uvRepeat + 0.5);
            }
        }

        const indices = [];
        for (let sIdx = 0; sIdx < segs; sIdx++) {
            const nextS = (sIdx + 1) % segs;
            indices.push(0, 1 + nextS, 1 + sIdx);
        }
        for (let rIdx = 1; rIdx < rings; rIdx++) {
            const rowA = 1 + (rIdx - 1) * segs;
            const rowB = 1 + rIdx * segs;
            for (let sIdx = 0; sIdx < segs; sIdx++) {
                const nextS = (sIdx + 1) % segs;
                const a0 = rowA + sIdx, a1 = rowA + nextS;
                const b0 = rowB + sIdx, b1 = rowB + nextS;
                indices.push(a0, a1, b1, a0, b1, b0);
            }
        }

        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
        geo.setIndex(indices);
        geo.computeVertexNormals();
        return geo;
    },

    prepareMenuTex(key, rx = 1, ry = 1) {
        if (typeof Preloader === 'undefined' || !Preloader.textures) return CHAR_GRUNGE_TEX;
        const src = Preloader.textures[key];
        if (!src) return CHAR_GRUNGE_TEX;
        const cacheKey = `${key}_${rx}_${ry}`;
        if (!this._texCache[cacheKey]) {
            const cloned = src.clone();
            cloned.wrapS = THREE.RepeatWrapping;
            cloned.wrapT = THREE.RepeatWrapping;
            cloned.encoding = THREE.sRGBEncoding;
            cloned.repeat.set(rx, ry);
            cloned.needsUpdate = true;
            this._texCache[cacheKey] = cloned;
            this._ownedTextures.push(cloned);
        }
        const maxCap = this.renderer ? this.renderer.capabilities.getMaxAnisotropy() : 4;
        const targetAniso = AppSettings.getTargetAnisotropy(maxCap);
        const tex = this._texCache[cacheKey];
        if (tex.anisotropy !== targetAniso) {
            tex.anisotropy = targetAniso;
            tex.needsUpdate = true;
        }
        return tex;
    },

    applyMenuTerrainShader(mat, mode) {
        mat.customProgramCacheKey = () => 'title_terrain_' + mode + '_v1';
        mat.onBeforeCompile = (shader) => {
            shader.vertexShader = `varying vec3 vMenuWPos;\n` + shader.vertexShader.replace(
                '#include <project_vertex>',
                `vec4 tMenuWp = modelMatrix * vec4(transformed, 1.0);
                vMenuWPos = tMenuWp.xyz;
                #include <project_vertex>`
            );

            if (mode === 'grass') {
                // World-space UV uniforme su tutte le patch + alphaMap perimetrale preservata
                shader.fragmentShader = `varying vec3 vMenuWPos;\n` + shader.fragmentShader.replace(
                    '#include <map_fragment>',
                    `#ifdef USE_MAP
                        vec4 texelColor = texture2D( map, vMenuWPos.xz * 0.026 );
                        texelColor = mapTexelToLinear( texelColor );
                        diffuseColor *= texelColor;
                    #endif`
                );
            } else if (mode === 'cliff') {
                // Ombreggiatura di profondità verso l'abisso lungo la scogliera
                shader.fragmentShader = `varying vec3 vMenuWPos;\n` + shader.fragmentShader.replace(
                    '#include <color_fragment>',
                    `#include <color_fragment>
                    float cliffShade = mix(0.30, 1.06, smoothstep(-52.0, -2.5, vMenuWPos.y));
                    diffuseColor.rgb *= cliffShade;`
                );
            } else {
                // Anti-tiling macro-variazione world-space per il terreno dell'isola
                shader.fragmentShader = `varying vec3 vMenuWPos;\n` + shader.fragmentShader.replace(
                    '#include <color_fragment>',
                    `#include <color_fragment>
                    vec2 wp = vMenuWPos.xz * 0.014;
                    float macroA = sin(wp.x * 1.9 + cos(wp.y * 1.6) * 1.3);
                    float macroB = cos(wp.y * 2.2 - sin(wp.x * 1.5) * 1.2);
                    float macro = clamp(0.5 + 0.25 * macroA + 0.25 * macroB, 0.0, 1.0);
                    diffuseColor.rgb *= mix(0.86, 1.12, macro);`
                );
            }
        };
    },

    // Shader erba e chiome dedicato al menu: funziona a 360° su tutti gli smartphone senza mai sparire!
    createMenuFoliageMaterial(baseColorHex, isCanopy = false) {
        if (isCanopy && typeof TreeCanopySystem !== 'undefined' && !TreeCanopySystem.leafTex) {
            TreeCanopySystem.init();
        }
        const matOpts = { color: baseColorHex, emissive: 0x010401 };
        if (isCanopy && typeof TreeCanopySystem !== 'undefined' && TreeCanopySystem.leafTex) {
            matOpts.map = TreeCanopySystem.leafTex;
            matOpts.alphaTest = 0.36;
            matOpts.side = THREE.DoubleSide;
        }
        const mat = new THREE.MeshLambertMaterial(matOpts);
        mat.customProgramCacheKey = () => isCanopy ? 'menu_canopy_v5' : 'menu_grass_v2';
        mat.onBeforeCompile = (shader) => {
            shader.uniforms.uTime = this.uMenuTime;
            shader.uniforms.uShock = this.uShockwave;
            shader.vertexShader = `
                uniform float uTime;
                uniform float uShock;
                ${isCanopy ? 'attribute vec3 aCanopyData;\nvarying float vCrownSun;\nvarying vec2 vCanopyWXZ;' : ''}
                varying float vH;
                varying float vVar;
            ` + shader.vertexShader.replace(
                '#include <project_vertex>',
                `
                vec4 wPos = vec4(transformed, 1.0);
                ${isCanopy ? 'vec3 wNorm = objectNormal;' : ''}
                #ifdef USE_INSTANCING
                    wPos = instanceMatrix * wPos;
                    ${isCanopy ? 'wNorm = mat3(instanceMatrix) * wNorm;' : ''}
                #endif
                wPos = modelMatrix * wPos;
                ${isCanopy ? 'wNorm = normalize(mat3(modelMatrix) * wNorm);' : ''}

                vec4 bPos4 = vec4(0.0, 0.0, 0.0, 1.0);
                #ifdef USE_INSTANCING
                    bPos4 = instanceMatrix * bPos4;
                #endif
                vec3 bPos = (modelMatrix * bPos4).xyz;

                ${isCanopy ? `
                float tipF = aCanopyData.x;
                float cSeed = aCanopyData.y;
                float hRatio = clamp((aCanopyData.z - 18.0) / 28.0, 0.0, 1.0);
                float hFactor = clamp((0.62 + 0.38 * hRatio) * (0.86 + 0.16 * tipF), 0.0, 1.0);
                vH = tipF;
                vVar = fract(sin(dot(bPos.xz, vec2(12.9898, 78.233))) * 43758.5453 + cSeed * 0.618034);
                vCrownSun = clamp(dot(wNorm, normalize(vec3(0.50, 0.78, 0.36))), 0.0, 1.0);
                ` : `
                float hFactor = clamp(position.y / 15.0, 0.0, 1.0);
                vH = hFactor;
                vVar = fract(sin(dot(bPos.xz, vec2(12.9898, 78.233))) * 43758.5453);
                `}

                float w1 = sin(uTime * ${isCanopy ? '0.88' : '2.4'} + bPos.x * ${isCanopy ? '0.008' : '0.022'} + bPos.z * ${isCanopy ? '0.007' : '0.018'});
                float w2 = cos(uTime * ${isCanopy ? '0.56' : '1.8'} - bPos.x * ${isCanopy ? '0.006' : '0.016'} + bPos.z * ${isCanopy ? '0.009' : '0.024'});
                vec2 breeze = vec2(w1 + w2 * 0.45, w2 - w1 * 0.35) * (${isCanopy ? '2.05' : '4.2'} * hFactor * hFactor);
                ${isCanopy ? `
                float flX = sin(uTime * 1.50 + cSeed * 6.28318 + aCanopyData.z * 0.12);
                float flZ = cos(uTime * 1.24 - cSeed * 5.0265 + aCanopyData.z * 0.12);
                breeze += vec2(flX, flZ) * (0.36 * (0.45 + 0.55 * tipF));
                ` : ''}

                float dist = length(bPos.xz) + 0.001;
                vec2 radDir = bPos.xz / dist;
                float shockWave = sin(dist * 0.045 - uTime * ${isCanopy ? '6.5' : '12.0'}) * exp(-dist * 0.004) * uShock * ${isCanopy ? '6.5' : '14.0'} * hFactor;

                wPos.xz += breeze + radDir * shockWave;
                wPos.y -= length(breeze) * 0.08 * hFactor;
                ${isCanopy ? 'vCanopyWXZ = wPos.xz;' : ''}

                vec4 mvPosition = viewMatrix * wPos;
                gl_Position = projectionMatrix * mvPosition;
                `
            );
            if (isCanopy) {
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
            }
            shader.fragmentShader = `
                ${isCanopy ? 'uniform float uTime;\nvarying float vCrownSun;\nvarying vec2 vCanopyWXZ;' : ''}
                varying float vH;
                varying float vVar;
            ` + shader.fragmentShader.replace(
                '#include <color_fragment>',
                isCanopy ? `
                #include <color_fragment>
                vec3 baseCol = diffuseColor.rgb;
                vec3 rootCol = baseCol * vec3(0.46, 0.54, 0.68);
                vec3 midCol = baseCol * 1.15;
                vec3 tipCol = mix(baseCol * vec3(1.26, 1.34, 1.28), baseCol * vec3(1.48, 1.42, 1.08), vVar * 0.65);
                float tSh = smoothstep(0.06, 0.96, vH);
                vec3 col = mix(rootCol, midCol, smoothstep(0.0, 0.52, tSh));
                col = mix(col, tipCol, smoothstep(0.42, 1.0, tSh));
                float dapple = 0.5 + 0.5 * sin(vCanopyWXZ.x * 0.045 + uTime * 0.65) * cos(vCanopyWXZ.y * 0.045 - uTime * 0.45);
                col *= (0.94 + (0.12 + 0.22 * dapple) * vCrownSun * tSh + pow(clamp(vH, 0.0, 1.0), 2.0) * vCrownSun * 0.20);
                diffuseColor.rgb = col;
                ` : `
                #include <color_fragment>
                vec3 rootCol = diffuseColor.rgb * 0.44;
                vec3 rawTip = diffuseColor.rgb * mix(1.02, 1.16, vVar);
                float tipLuma = dot(rawTip, vec3(0.299, 0.587, 0.114));
                vec3 tipCol = mix(rawTip, vec3(tipLuma), 0.14);
                diffuseColor.rgb = mix(rootCol, tipCol, pow(smoothstep(0.12, 0.88, vH), 1.5));
                `
            );
        };
        return mat;
    },

    buildSkyAndAbyss(preset0) {
        this.skyDomeMat = new THREE.ShaderMaterial({
            uniforms: {
                uTime: this.uMenuTime,
                uSkyTop: { value: new THREE.Color(preset0.skyTop) },
                uSkyHorizon: { value: new THREE.Color(preset0.skyHorizon) },
                uAuroraCol: { value: new THREE.Color(preset0.voidGlow) },
                uElemCol: { value: new THREE.Color(preset0.elem) }
            },
            vertexShader: `
                varying vec3 vSkyDir;
                void main() {
                    vSkyDir = normalize(position);
                    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
                }
            `,
            fragmentShader: `
                uniform float uTime;
                uniform vec3 uSkyTop;
                uniform vec3 uSkyHorizon;
                uniform vec3 uAuroraCol;
                uniform vec3 uElemCol;
                varying vec3 vSkyDir;
                void main() {
                    float h = smoothstep(-0.14, 0.58, vSkyDir.y);
                    vec3 col = mix(uSkyHorizon, uSkyTop, h);
                    float band = exp(-abs(vSkyDir.y - 0.04) * 8.0) * 0.28;
                    col += uSkyHorizon * band;

                    // Nebulosa & Aurora arcana ondulante nel cielo superiore
                    if (vSkyDir.y > -0.02) {
                        float az = atan(vSkyDir.z, vSkyDir.x);
                        float t = uTime * 0.16;
                        float wave1 = sin(az * 3.0 + t * 1.4 + sin(az * 2.0 - t) * 0.8);
                        float wave2 = cos(az * 5.0 - t * 1.1 + vSkyDir.y * 5.5);
                        float ribbonCenter = 0.22 + wave1 * 0.09 + wave2 * 0.04;
                        float ribbon = exp(-pow((vSkyDir.y - ribbonCenter) * 7.2, 2.0));
                        float curtain = smoothstep(-0.2, 0.85, sin(az * 11.0 + t * 2.2 + wave2 * 1.6));
                        vec3 aurCol = mix(uAuroraCol, uElemCol, 0.35 + 0.35 * sin(az * 2.0 + t));
                        col += aurCol * ribbon * (0.14 + 0.22 * curtain) * smoothstep(-0.02, 0.12, vSkyDir.y);
                    }

                    // Campo stellare multi-scala scintillante
                    if (vSkyDir.y > 0.03) {
                        vec2 sUv = vec2(atan(vSkyDir.z, vSkyDir.x) * 32.0, vSkyDir.y * 62.0);
                        vec2 cid = floor(sUv);
                        vec2 f = fract(sUv) - 0.5;
                        float rnd = fract(sin(dot(cid, vec2(127.1, 311.7))) * 43758.5453);
                        if (rnd > 0.960) {
                            float star = smoothstep(0.28, 0.0, length(f)) * (0.50 + 0.50 * sin(uTime * (2.0 + rnd * 3.0) + rnd * 45.0));
                            vec3 sCol = mix(vec3(0.84, 0.92, 1.0), mix(uElemCol, vec3(1.0), 0.55), step(0.985, rnd));
                            col += sCol * star * smoothstep(0.03, 0.30, vSkyDir.y) * 1.15;
                        }
                    }
                    gl_FragColor = vec4(col, 1.0);
                }
            `,
            side: THREE.BackSide,
            depthWrite: false,
            fog: false
        });
        this.skyDomeMat.customProgramCacheKey = () => 'title_skydome_v2';
        const skyDome = new THREE.Mesh(new THREE.SphereGeometry(1280, 24, 14), this.skyDomeMat);
        skyDome.renderOrder = -10;
        this.scene.add(skyDome);

        this.voidEnergyMat = new THREE.ShaderMaterial({
            uniforms: {
                uTime: this.uMenuTime,
                uShock: this.uShockwave,
                uVoidDeep: { value: new THREE.Color(preset0.voidDeep) },
                uVoidGlow: { value: new THREE.Color(preset0.voidGlow) }
            },
            vertexShader: `
                varying vec2 vWorldXZ;
                void main() {
                    vec4 wp = modelMatrix * vec4(position, 1.0);
                    vWorldXZ = wp.xz;
                    gl_Position = projectionMatrix * viewMatrix * wp;
                }
            `,
            fragmentShader: `
                uniform float uTime;
                uniform float uShock;
                uniform vec3 uVoidDeep;
                uniform vec3 uVoidGlow;
                varying vec2 vWorldXZ;
                void main() {
                    float r = length(vWorldXZ);
                    float ang = atan(vWorldXZ.y, vWorldXZ.x);

                    float edgeJag = sin(ang * 7.0) * 6.5 + cos(ang * 13.0 - 1.2) * 4.2 + sin(ang * 21.0 + 0.7) * 2.2;
                    float distFromEdge = r - (222.0 + edgeJag);

                    float voidMask = smoothstep(-10.0, 16.0, distFromEdge);
                    float horizonFade = 1.0 - smoothstep(540.0, 1060.0, r);

                    vec2 vp = vWorldXZ * 0.0085;
                    float t = uTime * 0.55;
                    float swirl1 = sin(ang * 6.0 - r * 0.036 + t * 2.4 + sin(r * 0.022 - t) * 1.8);
                    float swirl2 = cos(ang * 10.0 + r * 0.026 - t * 1.9 + cos(ang * 4.0 + t) * 1.5);
                    float nField = sin(vp.x * 3.5 + t + cos(vp.y * 3.2 - t * 0.8) * 1.6) * cos(vp.y * 3.8 - t * 1.1 + sin(vp.x * 2.9 + t) * 1.6);

                    float nebula = clamp(0.5 + 0.28 * swirl1 + 0.22 * nField, 0.0, 1.0);
                    float veins = pow(clamp(1.0 - abs(swirl1 * 0.55 + swirl2 * 0.45), 0.0, 1.0), 3.2);

                    float rimAura = exp(-max(0.0, distFromEdge) * 0.018) * smoothstep(-8.0, 8.0, distFromEdge);
                    float shockPulse = sin(distFromEdge * 0.06 - uTime * 14.0) * exp(-max(0.0, distFromEdge) * 0.006) * uShock;

                    vec3 abyssBlack = uVoidDeep * 0.14;
                    vec3 deepTint   = uVoidDeep * 1.25;
                    vec3 brightVoid = mix(uVoidGlow, vec3(1.0), 0.35);

                    vec3 col = mix(abyssBlack, deepTint, smoothstep(0.18, 0.78, nebula));
                    col = mix(col, uVoidGlow * 0.92, clamp(veins * 0.78 + rimAura * 0.65, 0.0, 1.0));
                    col += brightVoid * (pow(veins, 2.5) * (0.35 + 0.65 * rimAura) + rimAura * 0.45 + max(0.0, shockPulse) * 0.85);

                    gl_FragColor = vec4(col, voidMask * horizonFade);
                }
            `,
            transparent: true,
            depthWrite: false,
            side: THREE.DoubleSide
        });
        this.voidEnergyMat.customProgramCacheKey = () => 'title_void_v1';
        const voidPlane = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400).rotateX(-Math.PI / 2), this.voidEnergyMat);
        voidPlane.position.y = -5.5;
        voidPlane.renderOrder = -2;
        this.worldGroup.add(voidPlane);

        // Foschia eterea lungo il bordo roccioso dell'isola
        this.mistRingMat = new THREE.ShaderMaterial({
            uniforms: {
                uTime: this.uMenuTime,
                uMistColor: { value: new THREE.Color(preset0.mist) }
            },
            vertexShader: `
                varying vec2 vMistXZ;
                void main() {
                    vec4 wp = modelMatrix * vec4(position, 1.0);
                    vMistXZ = wp.xz;
                    gl_Position = projectionMatrix * viewMatrix * wp;
                }
            `,
            fragmentShader: `
                uniform float uTime;
                uniform vec3 uMistColor;
                varying vec2 vMistXZ;
                void main() {
                    float r = length(vMistXZ);
                    float ang = atan(vMistXZ.y, vMistXZ.x);
                    float band = smoothstep(158.0, 226.0, r) * (1.0 - smoothstep(285.0, 415.0, r));
                    float n1 = sin(ang * 5.0 + uTime * 0.32 + r * 0.03);
                    float n2 = cos(ang * 9.0 - uTime * 0.24 + r * 0.02);
                    float wisp = smoothstep(-0.35, 0.85, n1 * 0.55 + n2 * 0.45);
                    gl_FragColor = vec4(uMistColor * 1.15 + vec3(0.05), band * wisp * 0.28);
                }
            `,
            transparent: true,
            depthWrite: false,
            fog: false,
            side: THREE.DoubleSide
        });
        this.mistRingMesh = new THREE.Mesh(new THREE.RingGeometry(156, 420, 64, 1).rotateX(-Math.PI / 2), this.mistRingMat);
        this.mistRingMesh.position.y = -1.8;
        this.mistRingMesh.renderOrder = -1;
        this.worldGroup.add(this.mistRingMesh);
    },

    buildFloatingIslets(preset0, tRock) {
        this.floatingIslets = [];
        this.isletRockMat = new THREE.MeshStandardMaterial({
            color: preset0.rock, map: tRock, roughness: 0.9, metalness: 0.08, flatShading: true
        });
        this.isletTopMat = new THREE.MeshStandardMaterial({
            color: preset0.grass, roughness: 0.95, metalness: 0.02, flatShading: true
        });
        this.crystalMat = new THREE.MeshStandardMaterial({
            color: preset0.elem, emissive: preset0.elem, emissiveIntensity: 1.45, roughness: 0.22, metalness: 0.15, flatShading: true
        });

        // Spigolo conico rovesciato scolpito riusato fra tutte le isole satellite
        const spireGeo = new THREE.CylinderGeometry(18, 2.2, 28, 7, 2);
        const sPos = spireGeo.attributes.position;
        for (let i = 0; i < sPos.count; i++) {
            const sx = sPos.getX(i), sy = sPos.getY(i), sz = sPos.getZ(i);
            const n = 1.0 + Math.sin(sx * 0.35 + sy * 0.25) * 0.18 + Math.cos(sz * 0.4) * 0.14;
            sPos.setXYZ(i, sx * n, sy, sz * n);
        }
        spireGeo.computeVertexNormals();
        const capGeo = new THREE.CylinderGeometry(19.2, 16.8, 4.2, 7);
        const cryGeo = new THREE.ConeGeometry(3.4, 15, 5);
        cryGeo.translate(0, 7.5, 0);

        const layout = [
            { dist: 315, ang: 0.35,  baseY: 16,  sc: 1.05 },
            { dist: 375, ang: 1.42,  baseY: -6,  sc: 1.28 },
            { dist: 335, ang: 2.48,  baseY: 28,  sc: 0.92 },
            { dist: 390, ang: 3.55,  baseY: 8,   sc: 1.22 },
            { dist: 325, ang: 4.58,  baseY: -14, sc: 0.98 },
            { dist: 365, ang: 5.52,  baseY: 36,  sc: 1.15 }
        ];

        layout.forEach((cfg, idx) => {
            const g = new THREE.Group();
            const spire = new THREE.Mesh(spireGeo, this.isletRockMat);
            spire.position.y = -14;
            const cap = new THREE.Mesh(capGeo, this.isletTopMat);
            cap.position.y = 1.5;
            g.add(spire, cap);

            const numCrystals = idx % 2 === 0 ? 2 : 1;
            for (let c = 0; c < numCrystals; c++) {
                const cm = new THREE.Mesh(cryGeo, this.crystalMat);
                cm.position.set((c === 0 ? 4.5 : -5.5), 3.0, (c === 0 ? -3.0 : 4.2));
                cm.rotation.set((c - 0.5) * 0.25, c * 1.4, (c === 0 ? -0.18 : 0.22));
                cm.scale.setScalar(c === 0 ? 1.0 : 0.68);
                g.add(cm);
            }

            g.position.set(Math.cos(cfg.ang) * cfg.dist, cfg.baseY, Math.sin(cfg.ang) * cfg.dist);
            g.rotation.y = idx * 1.15;
            g.scale.setScalar(cfg.sc);
            this.worldGroup.add(g);
            this.floatingIslets.push({
                group: g, baseY: cfg.baseY, phase: idx * 1.08,
                bobAmp: 3.5 + (idx % 3) * 1.4, bobSpeed: 0.72 + (idx % 2) * 0.22,
                rotSpeed: (idx % 2 === 0 ? 1 : -1) * 0.08
            });
        });

        // Cristalli luminescenti sparsi vicino all'obelisco e sui margini dell'isola principale
        const crystalSpots = [
            [-95, -42, 0.95], [-74, -63, 0.80], [-88, -68, 0.65],
            [115, 22, 0.75], [52, 92, 0.82], [-128, 36, 0.78]
        ];
        crystalSpots.forEach((sp, i) => {
            const cm = new THREE.Mesh(cryGeo, this.crystalMat);
            const gy = this.getTerrainHeight(sp[0], sp[1]);
            cm.position.set(sp[0], gy - 0.6, sp[1]);
            cm.rotation.set((i % 3 - 1) * 0.16, i * 1.2, (i % 2 - 0.5) * 0.22);
            cm.scale.setScalar(sp[2]);
            this.worldGroup.add(cm);
        });
    },

    buildGpuAmbientParticles(preset0) {
        const count = isTouchDevice ? 115 : 210;
        this.totalGpuParticles = count;
        const pos = new Float32Array(count * 3);
        const data = new Float32Array(count * 3); // x: phase, y: speed, z: isVoid

        for (let i = 0; i < count; i++) {
            const isVoid = (i % 3 === 0) ? 1.0 : 0.0;
            const ang = Math.random() * Math.PI * 2;
            const rad = isVoid > 0.5 ? MathUtils.randomRange(228, 355) : MathUtils.randomRange(18, 212);
            pos[i * 3]     = Math.cos(ang) * rad;
            pos[i * 3 + 1] = Math.random();
            pos[i * 3 + 2] = Math.sin(ang) * rad;
            data[i * 3]     = Math.random() * Math.PI * 2;
            data[i * 3 + 1] = isVoid > 0.5 ? MathUtils.randomRange(0.08, 0.16) : MathUtils.randomRange(0.05, 0.12);
            data[i * 3 + 2] = isVoid;
        }

        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        geo.setAttribute('aMeta', new THREE.BufferAttribute(data, 3));

        this.gpuPartMat = new THREE.ShaderMaterial({
            uniforms: {
                uTime: this.uMenuTime,
                uSizeScale: { value: (isTouchDevice ? 1350.0 : 1850.0) * this.getMenuPixelRatio() },
                uPartInner: { value: new THREE.Color(preset0.elem) },
                uPartVoid: { value: new THREE.Color(preset0.voidGlow) }
            },
            vertexShader: `
                attribute vec3 aMeta;
                uniform float uTime;
                uniform float uSizeScale;
                varying float vAlpha;
                varying float vIsVoid;
                void main() {
                    float life = fract(position.y + uTime * aMeta.y);
                    float yPos = mix(-14.0, 108.0, life);
                    float driftA = uTime * (aMeta.z > 0.5 ? 0.12 : 0.08) + aMeta.x;
                    float cosA = cos(driftA * 0.25), sinA = sin(driftA * 0.25);
                    vec2 rxz = vec2(position.x * cosA - position.z * sinA, position.x * sinA + position.z * cosA);
                    rxz += vec2(sin(uTime * 0.8 + aMeta.x), cos(uTime * 0.7 + aMeta.x)) * 8.0;

                    vec4 mvPos = modelViewMatrix * vec4(rxz.x, yPos, rxz.y, 1.0);
                    gl_Position = projectionMatrix * mvPos;

                    // Fade continuo alla nascita e in cima: zero pop visivo
                    float fadeLife = smoothstep(0.0, 0.18, life) * (1.0 - smoothstep(0.72, 1.0, life));
                    float twinkle = 0.65 + 0.35 * sin(uTime * 3.2 + aMeta.x * 3.0);
                    vAlpha = fadeLife * twinkle * (aMeta.z > 0.5 ? 0.88 : 0.78);
                    vIsVoid = aMeta.z;
                    float sizeMult = aMeta.z > 0.5 ? 0.95 : 0.68;
                    gl_PointSize = clamp((uSizeScale * sizeMult) / max(80.0, -mvPos.z), 2.0, 14.0);
                }
            `,
            fragmentShader: `
                uniform vec3 uPartInner;
                uniform vec3 uPartVoid;
                varying float vAlpha;
                varying float vIsVoid;
                void main() {
                    vec2 uv = gl_PointCoord - vec2(0.5);
                    float d = length(uv);
                    if (d > 0.5) discard;
                    float glow = pow(1.0 - d * 2.0, 1.85);
                    vec3 col = mix(uPartInner, uPartVoid, vIsVoid);
                    col = mix(col, vec3(1.0), glow * 0.38);
                    gl_FragColor = vec4(col, glow * vAlpha);
                }
            `,
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending
        });

        this.gpuParticles = new THREE.Points(geo, this.gpuPartMat);
        this.gpuParticles.frustumCulled = false;
        this.gpuParticles.renderOrder = 4;
        this.scene.add(this.gpuParticles);
    },

    disposeComposer() {
        if (!this.composer) return;
        const disposePassResources = (p) => {
            if (!p) return;
            if (p.dispose) p.dispose();
            if (p.material && p.material.dispose) p.material.dispose();
            if (p.basic && p.basic.dispose) p.basic.dispose();
            if (p.materialHighPassFilter && p.materialHighPassFilter.dispose) p.materialHighPassFilter.dispose();
            if (p.compositeMaterial && p.compositeMaterial.dispose) p.compositeMaterial.dispose();
            if (p.materialCopy && p.materialCopy.dispose) p.materialCopy.dispose();
            if (Array.isArray(p.separableBlurMaterials)) {
                for (let j = 0; j < p.separableBlurMaterials.length; j++) {
                    if (p.separableBlurMaterials[j] && p.separableBlurMaterials[j].dispose) {
                        p.separableBlurMaterials[j].dispose();
                    }
                }
            }
            // NON chiamare p.fsQuad.dispose(): in Three.js r128 distrugge la _geometry singleton condivisa di FullScreenQuad!
        };
        if (this.composer.passes) {
            for (let i = 0; i < this.composer.passes.length; i++) {
                disposePassResources(this.composer.passes[i]);
            }
        }
        if (this.composer.copyPass) {
            disposePassResources(this.composer.copyPass);
        }
        if (this.composer.renderTarget1) this.composer.renderTarget1.dispose();
        if (this.composer.renderTarget2) this.composer.renderTarget2.dispose();
        if (this.composer.dispose) this.composer.dispose();
        this.composer = null;
        this.bloomPass = null;
        this.ultraPostPass = null;
    },

    ensureMenuComposer() {
        if (this.composer || !this.renderer || !this.scene || !this.camera) return;
        if (typeof THREE.EffectComposer === 'undefined' || typeof THREE.RenderPass === 'undefined') return;
        const vp = AppSettings.getViewportSize();
        const w = Math.max(1, vp.width);
        const h = Math.max(1, vp.height);

        const renderScene = new THREE.RenderPass(this.scene, this.camera);
        const pr = this.getMenuPixelRatio();
        this.composer = new THREE.EffectComposer(this.renderer);
        this.composer._pixelRatio = pr;
        this.composer.addPass(renderScene);

        if (typeof THREE.UnrealBloomPass !== 'undefined') {
            const bloomDiv = AppSettings.bloomDivisor || 2;
            const bw = Math.max(1, Math.floor((w * pr) / bloomDiv));
            const bh = Math.max(1, Math.floor((h * pr) / bloomDiv));
            this.bloomPass = new THREE.UnrealBloomPass(
                new THREE.Vector2(bw, bh),
                isTouchDevice ? 0.13 : 0.19,
                isTouchDevice ? 0.14 : 0.25,
                isTouchDevice ? 0.91 : 0.86
            );
            this.composer.addPass(this.bloomPass);
            this.bloomPass.setSize(bw, bh);
        }
        if (typeof PcUltraGraphics !== 'undefined' && PcUltraGraphics.createPostPass) {
            this.ultraPostPass = PcUltraGraphics.createPostPass();
            if (this.ultraPostPass) this.composer.addPass(this.ultraPostPass);
        }
    },

    syncQuality() {
        if (!this.initialized || !this.renderer) return;
        const pr = this.getMenuPixelRatio();
        const vp = AppSettings.getViewportSize();
        const w = Math.max(1, vp.width), h = Math.max(1, vp.height);
        this.renderer.setPixelRatio(pr);
        this.renderer.setSize(w, h, false);
        if (this.renderer.domElement) {
            this.renderer.domElement.style.width = '100%';
            this.renderer.domElement.style.height = '100%';
            this.renderer.domElement.style.display = 'block';
        }
        if (this.camera) {
            this.camera.aspect = w / h;
            this.camera.updateProjectionMatrix();
        }

        const wantShadows = AppSettings.shadowsEnabled;
        const prevShadows = this.renderer.shadowMap.enabled;
        this.renderer.shadowMap.enabled = wantShadows;
        this.renderer.shadowMap.type = isTouchDevice ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
        this.renderer.shadowMap.autoUpdate = !(isTouchDevice && wantShadows);
        if (this.rimLight) {
            this.rimLight.castShadow = wantShadows;
            if (wantShadows) {
                const mapSize = isTouchDevice ? 1024 : 1536;
                const sc = this.rimLight.shadow.camera;
                sc.left = -245; sc.right = 245; sc.top = 245; sc.bottom = -245;
                sc.near = 60; sc.far = 920;
                sc.updateProjectionMatrix();
                this.rimLight.shadow.bias = -0.0003;
                this.rimLight.shadow.normalBias = 0.7;
                this.rimLight.shadow.radius = isTouchDevice ? 1.25 : 1.45;
                if (this.rimLight.shadow.mapSize.width !== mapSize) {
                    this.rimLight.shadow.mapSize.set(mapSize, mapSize);
                    if (this.rimLight.shadow.map) { this.rimLight.shadow.map.dispose(); this.rimLight.shadow.map = null; }
                }
                this.renderer.shadowMap.needsUpdate = true;
            } else if (this.rimLight.shadow && this.rimLight.shadow.map) {
                this.rimLight.shadow.map.dispose();
                this.rimLight.shadow.map = null;
            }
        }
        if (prevShadows !== wantShadows && this.scene) {
            this.renderer.shadowMap.needsUpdate = true;
            this.scene.traverse(obj => {
                if ((obj.isMesh || obj.isInstancedMesh) && obj.material) {
                    if (Array.isArray(obj.material)) obj.material.forEach(m => m.needsUpdate = true);
                    else obj.material.needsUpdate = true;
                }
            });
        }

        // Post-processing attivo su Bilanciata/Ultra PC e Mobile Mega; diretto su mobile base
        this.useComposer = !AppSettings.isLow && !AppSettings.useMobileLimits;
        if (this.useComposer) {
            const hadComposer = !!this.composer;
            this.ensureMenuComposer();
            if (this.composer) {
                const bloomDiv = AppSettings.bloomDivisor || 2;
                const needCompResize = !hadComposer || this._lastCompW !== w || this._lastCompH !== h || this._lastCompPR !== pr || this._lastBloomDiv !== bloomDiv;
                if (needCompResize) {
                    this.composer._pixelRatio = pr;
                    this.composer.setSize(w, h);
                    if (this.bloomPass) {
                        this.bloomPass.setSize(Math.max(1, Math.floor((w * pr) / bloomDiv)), Math.max(1, Math.floor((h * pr) / bloomDiv)));
                    }
                    this._lastCompW = w;
                    this._lastCompH = h;
                    this._lastCompPR = pr;
                    this._lastBloomDiv = bloomDiv;
                }
                if (this.ultraPostPass) {
                    this.ultraPostPass.enabled = AppSettings.isUltraPC || AppSettings.isBalanced;
                    if (this.ultraPostPass.uniforms && this.ultraPostPass.uniforms.uResolution) {
                        this.ultraPostPass.uniforms.uResolution.value.set(Math.max(1, Math.floor(w * pr)), Math.max(1, Math.floor(h * pr)));
                    }
                }
            } else {
                this.useComposer = false;
            }
        } else if (this.composer) {
            this.disposeComposer();
            this._lastCompW = 0; this._lastCompH = 0; this._lastCompPR = 0;
        }
        if (!this.useComposer) {
            this.renderer.setRenderTarget(null);
            this.renderer.setScissorTest(false);
            this.renderer.setViewport(0, 0, w, h);
        }

        // Environment PBR e Normal Map su Ultra / Mega (passa sempre le texture base Preloader per condividere la cache Sobel senza leak)
        const wantUltraPBR = AppSettings.isUltraPC && typeof PcUltraGraphics !== 'undefined';
        if (this.scene) {
            this.scene.environment = wantUltraPBR ? PcUltraGraphics.getEnvMap(this.renderer, this.themeCycle) : null;
        }
        const applyNormal = (mat, tex, sx, sy, mode = null) => {
            if (!mat) return;
            const nMap = wantUltraPBR ? PcUltraGraphics.getNormalMap(tex, sx, mode) : null;
            if (mat.normalMap !== nMap) {
                const changedPresence = (!!mat.normalMap !== !!nMap);
                mat.normalMap = nMap;
                if (nMap && mat.normalScale) mat.normalScale.set(sy, sy);
                if (changedPresence) mat.needsUpdate = true;
            }
        };
        const curPreset = this.THEME_PRESETS[this.themeCycle] || this.THEME_PRESETS[0];
        const curRockMode = ['forest_rock', 'lava_rock', 'ice_rock'][this.themeCycle] || 'forest_rock';
        const baseDirtTex = (typeof Preloader !== 'undefined' && Preloader.textures && Preloader.textures['dirt' + curPreset.suffix]) || (this.groundDirtMat && this.groundDirtMat.map);
        const baseRockTex = (typeof Preloader !== 'undefined' && Preloader.textures && Preloader.textures['rock' + curPreset.suffix]) || (this.cliffRockMat && this.cliffRockMat.map);
        if (this.groundDirtMat) applyNormal(this.groundDirtMat, baseDirtTex, 1.4, 0.42);
        if (this.cliffRockMat) applyNormal(this.cliffRockMat, baseRockTex, 1.8, 0.55, curRockMode);

        // Anisotropia su tutte le texture del menu
        const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
        const targetAniso = AppSettings.getTargetAnisotropy(maxAniso);
        this._ownedTextures.forEach(t => {
            if (t && t.anisotropy !== targetAniso) { t.anisotropy = targetAniso; t.needsUpdate = true; }
        });

        // Scala densità erba, foschia, god ray e particelle GPU
        if (this.grassInst && this.totalGrassSpawned > 0) {
            const menuGrassMult = AppSettings.isLow ? 0.30 : (AppSettings.isUltra ? 1.0 : 0.62);
            this.grassInst.count = Math.floor(this.totalGrassSpawned * menuGrassMult);
        }
        if (this.mistRingMesh) this.mistRingMesh.visible = !AppSettings.isLow;
        if (this.rayGroup) this.rayGroup.visible = !AppSettings.isLow;
        if (this.gpuParticles) {
            const pMult = AppSettings.isLow ? 0.25 : (AppSettings.isUltra ? 1.0 : 0.58);
            this.gpuParticles.geometry.setDrawRange(0, Math.floor(this.totalGpuParticles * pMult));
            if (this.gpuPartMat && this.gpuPartMat.uniforms.uSizeScale) {
                this.gpuPartMat.uniforms.uSizeScale.value = (isTouchDevice ? 1350.0 : 1850.0) * pr;
            }
        }

        // Ombre di contatto (ridotte o nascoste quando ci sono le shadow map reali)
        const showContact = !wantShadows || AppSettings.isUltraPC;
        if (this.heroShadow) this.heroShadow.visible = showContact;
        if (this.chromaTotemShadow) this.chromaTotemShadow.visible = showContact;
        if (this.meshTreeShadows) this.meshTreeShadows.visible = showContact;
        for (let i = 0; i < this.monsters.length; i++) {
            if (this.monsters[i].shadow) this.monsters[i].shadow.visible = showContact;
        }
        this.updateCameraTransform();
        if (this.active && this.scene && this.camera) {
            if (this.useComposer && this.composer) this.composer.render();
            else this.renderer.render(this.scene, this.camera);
        }
    },

    init() {
        this.container = document.getElementById('title-3d-canvas-container');
        if (!this.container || this.initialized) return;

        InteractiveGrassSystem.init();
        TreeCanopySystem.init();

        const vp = AppSettings.getViewportSize();
        const w = Math.max(1, vp.width);
        const h = Math.max(1, vp.height);
        const aspect = w / h;
        const preset0 = this.THEME_PRESETS[0];

        this.scene = new THREE.Scene();
        this.scene.fog = new THREE.Fog(preset0.fog, 360, 1080);

        this.camera = new THREE.PerspectiveCamera(47, aspect, 10, 1900);

        this.renderer = new THREE.WebGLRenderer({ alpha: false, antialias: !isTouchDevice, powerPreference: isTouchDevice ? "default" : "high-performance" });
        this.renderer.setClearColor(preset0.fog, 1);
        this.renderer.setPixelRatio(this.getMenuPixelRatio());
        this.renderer.setSize(w, h, false);
        this.renderer.domElement.style.width = '100%';
        this.renderer.domElement.style.height = '100%';
        this.renderer.domElement.style.display = 'block';
        this.renderer.outputEncoding = THREE.sRGBEncoding;
        if (this.container.replaceChildren) this.container.replaceChildren(this.renderer.domElement);
        else {
            while (this.container.firstChild) this.container.removeChild(this.container.firstChild);
            this.container.appendChild(this.renderer.domElement);
        }

        this.hemiLight = new THREE.HemisphereLight(0xe8ffbb, 0x1a1812, 0.88);
        this.hemiLight.position.set(0, 400, 0);
        this.scene.add(this.hemiLight);

        this.rimLight = new THREE.DirectionalLight(0xf3ffe0, 1.38);
        this.rimLight.position.set(-180, 340, -140);
        this.scene.add(this.rimLight);

        this.heroLight = new THREE.PointLight(0xffcc44, 3.2, 320, 1.7);
        this.heroLight.position.set(0, 38, 0);
        this.scene.add(this.heroLight);

        this.mainLight = new THREE.PointLight(preset0.elem, 5.4, 460, 1.7);
        this.mainLight.position.set(0, 74, 0);
        this.scene.add(this.mainLight);

        this.worldGroup = new THREE.Group();
        this.scene.add(this.worldGroup);

        this._texCache = {};
        this._ownedTextures = [];
        const tDirt = this.prepareMenuTex('dirt', 1, 1);
        const tGrass = this.prepareMenuTex('grass', 1, 1);
        const tRock = this.prepareMenuTex('rock', 1, 1);

        // 1A. Isola Principale scolpita (UV planari uniformi ~13.5x + rilievo organico)
        const ISLAND_RAD = 232;
        this.groundDirtMat = new THREE.MeshStandardMaterial({
            color: preset0.dirt, map: tDirt, roughness: 0.92, metalness: 0.03, envMapIntensity: 0.25
        });
        this.applyMenuTerrainShader(this.groundDirtMat, 'dirt');

        const groundGeo = this.createIslandGroundGeo(ISLAND_RAD, 16, 64);
        const groundBase = new THREE.Mesh(groundGeo, this.groundDirtMat);
        groundBase.position.y = -0.15;
        groundBase.receiveShadow = true;
        this.worldGroup.add(groundBase);

        // 1B. Scogliera perimetrale con texture naturale da falesia (senza effetto piastrelle) e rimbalzo luminoso dal vuoto
        const tCliffWall = this.prepareMenuTex('wall', 1, 1) || tRock;
        this.cliffRockMat = new THREE.MeshStandardMaterial({
            color: preset0.rock, map: tCliffWall, roughness: 0.90, metalness: 0.06, envMapIntensity: 0.25, flatShading: false
        });
        this.applyMenuTerrainShader(this.cliffRockMat, 'cliff');

        // Luce di rimbalzo abissale dal vuoto cosmico sottostante (illumina il bordo roccioso dal basso)
        this.voidBounceLight = new THREE.PointLight(preset0.voidGlow, 2.6, 520, 1.5);
        this.voidBounceLight.position.set(0, -48, 0);
        this.scene.add(this.voidBounceLight);

        const cliffGeo = new THREE.CylinderGeometry(ISLAND_RAD + 2, ISLAND_RAD * 0.62, 52, 64, 5, true);
        cliffGeo.translate(0, -26.2, 0);
        const cPos = cliffGeo.attributes.position;
        const cUv = cliffGeo.attributes.uv;
        for (let i = 0; i < cPos.count; i++) {
            const vx = cPos.getX(i), vy = cPos.getY(i), vz = cPos.getZ(i);
            const ang = Math.atan2(vz, vx);
            const rad = Math.hypot(vx, vz);
            const depthRatio = Math.min(1.0, Math.abs(vy) / 52.0);
            const jag = Math.sin(ang * 7.0) * 6.5 + Math.cos(ang * 13.0 - 1.2) * 4.2 + Math.sin(ang * 21.0 + 0.7) * 2.2 + Math.sin(ang * 19.0 + vy * 0.12) * (1.8 + depthRatio * 5.2);
            const finalRad = rad + jag;
            cPos.setXYZ(i, Math.cos(ang) * finalRad, vy + Math.sin(ang * 11.0) * 1.8 * depthRatio, Math.sin(ang) * finalRad);
            cUv.setXY(i, cUv.getX(i) * 18.0, cUv.getY(i) * 1.45);
        }
        cPos.needsUpdate = true;
        cUv.needsUpdate = true;
        cliffGeo.computeVertexNormals();
        const cliffMesh = new THREE.Mesh(cliffGeo, this.cliffRockMat);
        cliffMesh.receiveShadow = true;
        this.worldGroup.add(cliffMesh);

        // Massi lungo il ciglio e sparsi sulle radure interne
        const rimBoulderCount = 46;
        const rimBoulderMesh = new THREE.InstancedMesh(SharedGeo.rockDebris, this.cliffRockMat, rimBoulderCount);
        rimBoulderMesh.castShadow = true;
        rimBoulderMesh.receiveShadow = true;
        const bDummy = new THREE.Object3D();
        for (let i = 0; i < 36; i++) {
            const ang = (Math.PI * 2 / 36) * i + (i % 2) * 0.05;
            const jag = Math.sin(ang * 7.0) * 6.5 + Math.cos(ang * 13.0 - 1.2) * 4.2 + Math.sin(ang * 21.0 + 0.7) * 2.2;
            const rDist = (ISLAND_RAD - 4) + jag + (i % 3 - 1) * 3.5;
            const bx = Math.cos(ang) * rDist, bz = Math.sin(ang) * rDist;
            bDummy.position.set(bx, this.getTerrainHeight(bx, bz) - 0.5, bz);
            bDummy.rotation.set((i % 3 - 1) * 0.18, -ang + (i % 2) * 0.5, (i % 2 - 0.5) * 0.15);
            bDummy.scale.set(4.2 + (i % 4) * 1.3, 2.0 + (i % 3) * 0.9, 3.6 + (i % 2) * 1.4);
            bDummy.updateMatrix();
            rimBoulderMesh.setMatrixAt(i, bDummy.matrix);
        }
        const innerRocks = [
            [-104, -34, 2.6], [-62, -72, 2.1], [116, 12, 2.9], [46, 102, 2.4],
            [-118, 42, 3.1], [-146, -12, 2.5], [134, -84, 2.8], [16, -138, 2.3],
            [-36, 128, 2.7], [156, 38, 2.5]
        ];
        innerRocks.forEach((rk, k) => {
            const gy = this.getTerrainHeight(rk[0], rk[1]);
            bDummy.position.set(rk[0], gy + rk[2] * 0.45, rk[1]);
            bDummy.rotation.set(k * 0.4, k * 1.3, k * 0.2);
            bDummy.scale.set(rk[2] * 1.2, rk[2] * 0.72, rk[2]);
            bDummy.updateMatrix();
            rimBoulderMesh.setMatrixAt(36 + k, bDummy.matrix);
        });
        rimBoulderMesh.instanceMatrix.needsUpdate = true;
        this.worldGroup.add(rimBoulderMesh);

        // Chiazze d'erba in world-space UV uniforme
        this.groundGrassMat = new THREE.MeshStandardMaterial({
            color: preset0.grass, map: tGrass, alphaMap: GLOBAL_ALPHA_TEX, transparent: true, depthWrite: false, alphaTest: 0.02, roughness: 0.95, metalness: 0.0
        });
        this.applyMenuTerrainShader(this.groundGrassMat, 'grass');

        const patchCoords = [
            { x: 0, z: 0, s: 230 }, { x: -75, z: -60, s: 175 }, { x: 80, z: -55, s: 170 },
            { x: -70, z: 75, s: 175 }, { x: 75, z: 68, s: 165 }, { x: 0, z: -95, s: 180 }
        ];
        const patchGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
        patchCoords.forEach((pc, idx) => {
            const pm = new THREE.Mesh(patchGeo, this.groundGrassMat);
            pm.position.set(pc.x, 0.25 + idx * 0.02, pc.z);
            pm.scale.set(pc.s, 1, pc.s);
            pm.rotation.y = idx * 1.1;
            pm.receiveShadow = true;
            this.worldGroup.add(pm);
        });

        // Cielo + Abisso cosmico + Foschia perimetrale
        this.buildSkyAndAbyss(preset0);

        // Piedistallo Altare centrale + Runico
        this.altarGroup = new THREE.Group();
        this.altarMat = new THREE.MeshStandardMaterial({
            color: 0x3b444b, map: tRock, roughness: 0.86, metalness: 0.14, flatShading: true
        });
        const tierBottom = new THREE.Mesh(new THREE.CylinderGeometry(42, 46, 2.0, 8), this.altarMat);
        tierBottom.position.y = 0.8;
        tierBottom.receiveShadow = true; tierBottom.castShadow = true;
        const tierTop = new THREE.Mesh(new THREE.CylinderGeometry(34, 37, 1.4, 8), this.altarMat);
        tierTop.position.y = 1.65;
        tierTop.receiveShadow = true; tierTop.castShadow = true;
        this.altarGroup.add(tierBottom, tierTop);
        this.worldGroup.add(this.altarGroup);

        this.runeMesh = new THREE.Mesh(
            new THREE.PlaneGeometry(74, 74).rotateX(-Math.PI / 2),
            new THREE.MeshBasicMaterial({
                map: (typeof Preloader !== 'undefined' && Preloader.textures && Preloader.textures.runeCircle) ? Preloader.textures.runeCircle : RUNE_TEX,
                color: preset0.elem,
                transparent: true,
                opacity: 0.56,
                blending: THREE.AdditiveBlending,
                depthWrite: false,
                side: THREE.DoubleSide
            })
        );
        this.runeMesh.position.set(0, 2.42, 0);
        this.runeMesh.renderOrder = 2;
        this.worldGroup.add(this.runeMesh);

        // Secondo anello runico esterno contro-rotante + onda d'urto 3D al click sul Cubo Arcano
        this.runeOuterMesh = new THREE.Mesh(
            new THREE.PlaneGeometry(102, 102).rotateX(-Math.PI / 2),
            new THREE.MeshBasicMaterial({
                map: (typeof Preloader !== 'undefined' && Preloader.textures && Preloader.textures.runeCircle) ? Preloader.textures.runeCircle : RUNE_TEX,
                color: preset0.voidGlow,
                transparent: true,
                opacity: 0.26,
                blending: THREE.AdditiveBlending,
                depthWrite: false,
                side: THREE.DoubleSide
            })
        );
        this.runeOuterMesh.position.set(0, 2.38, 0);
        this.runeOuterMesh.renderOrder = 2;
        this.worldGroup.add(this.runeOuterMesh);

        this.shockRingMat = new THREE.MeshBasicMaterial({
            color: preset0.elem,
            transparent: true,
            opacity: 0.0,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            side: THREE.DoubleSide
        });
        this.shockRingMesh = new THREE.Mesh(new THREE.RingGeometry(0.84, 1.0, 48).rotateX(-Math.PI / 2), this.shockRingMat);
        this.shockRingMesh.position.set(0, 3.2, 0);
        this.shockRingMesh.renderOrder = 4;
        this.shockRingMesh.visible = false;
        this.worldGroup.add(this.shockRingMesh);

        // Erba 3D interattiva adagiata sul terreno reale
        this.menuGrassMat = this.createMenuFoliageMaterial(preset0.foliage, false);
        const maxGrass = isTouchDevice ? 640 : 1120;
        this.grassInst = new THREE.InstancedMesh(InteractiveGrassSystem.geo, this.menuGrassMat, maxGrass);
        this.grassInst.frustumCulled = false;

        const dummy = new THREE.Object3D();
        let gIdx = 0;
        for (let i = 0; i < maxGrass; i++) {
            const ang = Math.random() * Math.PI * 2;
            const dist = 46 + Math.pow(Math.random(), 0.82) * 165;
            const gx = Math.cos(ang) * dist;
            const gz = Math.sin(ang) * dist;
            if (Math.hypot(gx + 84, gz + 52) < 28 || Math.hypot(gx - 66, gz + 54) < 26 || Math.hypot(gx + 51, gz - 65) < 18 || Math.hypot(gx + 19, gz - 76) < 16) continue;

            const gy = this.getTerrainHeight(gx, gz);
            dummy.position.set(gx, gy + 0.1, gz);
            const sc = MathUtils.randomRange(0.9, 1.48) * (dist > 188 ? 0.76 : 1.0);
            dummy.scale.set(sc, sc, sc);
            dummy.rotation.set(MathUtils.randomRange(-0.16, 0.16), Math.random() * Math.PI * 2, MathUtils.randomRange(-0.16, 0.16));
            dummy.updateMatrix();
            this.grassInst.setMatrixAt(gIdx++, dummy.matrix);
        }
        this.totalGrassSpawned = gIdx;
        this.grassInst.count = gIdx;
        this.grassInst.instanceMatrix.needsUpdate = true;
        this.worldGroup.add(this.grassInst);

        // Alberi proporzionati in boschetti perimetrali asimmetrici: mai davanti alla linea di vista della camera
        if (typeof SharedMat !== 'undefined' && SharedMat.blobShadow) SharedMat.blobShadow.color.setHex(0x09180d);
        if (!window.GLOBAL_TREE_GEO) window.GLOBAL_TREE_GEO = createDarkTreeGeometry();
        const menuTreeTrunkMat = new THREE.MeshStandardMaterial({
            color: 0x5c4938,
            map: (typeof Preloader !== 'undefined' && Preloader.textures && Preloader.textures.treeBark) ? Preloader.textures.treeBark : null,
            roughness: 0.9,
            vertexColors: true
        });
        this.menuCanopyMat = this.createMenuFoliageMaterial(preset0.canopy, true);

        const treeSpots = [
            { x: -178, z: -48, s: 1.44 }, { x: -156, z: -102, s: 1.30 }, { x: -116, z: -150, s: 1.38 },
            { x: -172, z: 68, s: 1.46 },  { x: -128, z: 132, s: 1.28 },  { x: -48, z: 180, s: 1.40 },
            { x: 18, z: 188, s: 1.32 },   { x: 162, z: 118, s: 1.42 },  { x: 190, z: 46, s: 1.35 },
            { x: 174, z: -64, s: 1.44 },  { x: 132, z: -134, s: 1.28 }, { x: 56, z: -182, s: 1.38 }
        ];
        const treeCount = treeSpots.length;
        this.meshTrees = new THREE.InstancedMesh(window.GLOBAL_TREE_GEO, menuTreeTrunkMat, treeCount);
        this.meshCanopy = new THREE.InstancedMesh(TreeCanopySystem.geo, this.menuCanopyMat, treeCount);
        this.meshTreeShadows = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), SharedMat.blobShadow, treeCount);
        this.meshTrees.frustumCulled = false; this.meshCanopy.frustumCulled = false; this.meshTreeShadows.frustumCulled = false;
        this.meshTrees.castShadow = true; this.meshTrees.receiveShadow = true;
        this.meshCanopy.castShadow = true; this.meshCanopy.receiveShadow = true;

        for (let i = 0; i < treeCount; i++) {
            const ts = treeSpots[i];
            const gy = this.getTerrainHeight(ts.x, ts.z);
            const sy = ts.s * (1.06 + (i % 3) * 0.045);

            dummy.position.set(ts.x, gy - 0.5, ts.z);
            dummy.scale.set(ts.s, sy, ts.s);
            dummy.rotation.set(0, i * 1.7, 0);
            dummy.updateMatrix();
            this.meshTrees.setMatrixAt(i, dummy.matrix);
            this.meshCanopy.setMatrixAt(i, dummy.matrix);

            dummy.position.set(ts.x + 2.5, gy + 0.35, ts.z + 2.5);
            dummy.scale.set(ts.s * 16, 1, ts.s * 16);
            dummy.rotation.set(0, 0, 0);
            dummy.updateMatrix();
            this.meshTreeShadows.setMatrixAt(i, dummy.matrix);
        }
        this.meshTrees.instanceMatrix.needsUpdate = true;
        this.meshCanopy.instanceMatrix.needsUpdate = true;
        this.meshTreeShadows.instanceMatrix.needsUpdate = true;
        this.worldGroup.add(this.meshTrees, this.meshCanopy, this.meshTreeShadows);

        // Obelisco + Cassa + Urna
        if (!window.GLOBAL_OBELISK_GEO) window.GLOBAL_OBELISK_GEO = createObeliskGeometry();
        const titleObTex = (typeof getObeliskTexture === 'function')
            ? getObeliskTexture('green')
            : ((typeof getPropTexture === 'function') ? getPropTexture('obelisk') : CHAR_GRUNGE_TEX);
        const titleObTrueCol = !!(titleObTex && titleObTex._isCustomAtlas);
        this.obeliskMat = new THREE.MeshStandardMaterial({
            color: titleObTrueCol ? 0xffffff : 0x3a3e4a,
            emissive: preset0.elem,
            emissiveIntensity: titleObTrueCol ? 0.28 : 0.55,
            roughness: 0.72,
            metalness: titleObTrueCol ? 0.22 : 0.42,
            map: titleObTex,
            vertexColors: !titleObTrueCol
        });
        const obelisk = new THREE.Mesh(window.GLOBAL_OBELISK_GEO, this.obeliskMat);
        const obY = this.getTerrainHeight(-84, -52);
        obelisk.position.set(-84, obY, -52);
        obelisk.scale.setScalar(0.90);
        obelisk.castShadow = true; obelisk.receiveShadow = true;
        this.obeliskOrbGlow = new THREE.Sprite(SharedMat[preset0.sprite]);
        this.obeliskOrbGlow.scale.set(38, 38, 1);
        this.obeliskOrbGlow.position.set(0, 66.5, 0);
        obelisk.add(this.obeliskOrbGlow);

        const crateX = -51, crateZ = 65;
        const crateY = this.getTerrainHeight(crateX, crateZ);
        const crate = new THREE.Mesh(SharedGeo.crate, SharedMat.crate);
        crate.position.set(crateX, crateY + 11, crateZ); crate.scale.setScalar(0.92); crate.rotation.y = 0.4;
        crate.castShadow = true; crate.receiveShadow = true;

        const urnX = -19, urnZ = 76;
        const urnY = this.getTerrainHeight(urnX, urnZ);
        const urn = new THREE.Mesh(SharedGeo.urn, SharedMat.urn);
        urn.position.set(urnX, urnY + 15, urnZ); urn.scale.setScalar(0.9);
        urn.castShadow = true; urn.receiveShadow = true;
        this.worldGroup.add(obelisk, crate, urn);

        // Totem Croma (controbilancia l'Obelisco sul lato destro dell'altare)
        const totX = 66, totZ = -54;
        const totY = this.getTerrainHeight(totX, totZ);
        if (typeof ModelFactory !== 'undefined' && ModelFactory.buildTotem) {
            this.chromaTotem = ModelFactory.buildTotem('chroma');
            this.chromaTotem.group.position.set(totX, totY, totZ);
            this.chromaTotem.group.scale.setScalar(1.15);
            this.chromaTotem.group.rotation.y = Math.atan2(-totX, -totZ);
            if (this.chromaTotem.biomeAuraSprite) {
                this.chromaTotem.biomeAuraSprite.visible = true;
            }
            this.chromaTotemShadow = new THREE.Mesh(
                new THREE.PlaneGeometry(34, 34).rotateX(-Math.PI / 2),
                SharedMat.blobShadow
            );
            this.chromaTotemShadow.position.set(totX + 2, totY + 0.35, totZ + 2);
            this.chromaTotemRingMat = new THREE.MeshBasicMaterial({
                map: (typeof Preloader !== 'undefined' && Preloader.textures && Preloader.textures.runeCircle) ? Preloader.textures.runeCircle : RUNE_TEX,
                color: 0xf8fafc,
                transparent: true,
                opacity: 0.48,
                blending: THREE.AdditiveBlending,
                depthWrite: false,
                side: THREE.DoubleSide
            });
            this.chromaTotemRing = new THREE.Mesh(
                new THREE.PlaneGeometry(46, 46).rotateX(-Math.PI / 2),
                this.chromaTotemRingMat
            );
            this.chromaTotemRing.position.set(totX, totY + 0.55, totZ);
            this.chromaTotemRing.renderOrder = 2;
            this.worldGroup.add(this.chromaTotem.group, this.chromaTotemShadow, this.chromaTotemRing);
        }

        // Fasci verticali di luce (God Rays) su Altare centrale, Obelisco e Totem Croma
        this.rayGroup = new THREE.Group();
        this.rayMat = (typeof PcUltraGraphics !== 'undefined' && PcUltraGraphics.createGodRayMaterial)
            ? PcUltraGraphics.createGodRayMaterial()
            : new THREE.MeshBasicMaterial({ color: preset0.elem, transparent: true, opacity: 0.04, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
        this.rayMat.color.setHex(preset0.elem);

        const centerRayGeo = new THREE.CylinderGeometry(8, 52, 360, 18, 1, true);
        centerRayGeo.translate(0, 180, 0);
        const centerRay = new THREE.Mesh(centerRayGeo, this.rayMat);
        centerRay.position.set(0, 2, 0);
        centerRay.renderOrder = 3;

        const obRayGeo = new THREE.CylinderGeometry(5, 32, 300, 14, 1, true);
        obRayGeo.translate(0, 150, 0);
        const obRay = new THREE.Mesh(obRayGeo, this.rayMat);
        obRay.position.set(-84, obY, -52);
        obRay.renderOrder = 3;

        this.chromaTotemRayMat = (typeof PcUltraGraphics !== 'undefined' && PcUltraGraphics.createGodRayMaterial)
            ? PcUltraGraphics.createGodRayMaterial()
            : new THREE.MeshBasicMaterial({ color: 0xe879f9, transparent: true, opacity: 0.045, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
        const totRay = new THREE.Mesh(obRayGeo, this.chromaTotemRayMat);
        totRay.position.set(totX, totY, totZ);
        totRay.scale.set(0.88, 0.90, 0.88);
        totRay.renderOrder = 3;

        this.rayGroup.add(centerRay, obRay, totRay);
        this.worldGroup.add(this.rayGroup);

        // Isole satellite galleggianti & cristalli nell'abisso + frammenti rocciosi orbitanti
        this.buildFloatingIslets(preset0, tCliffWall);

        this.floatingShards = [];
        const shardCount = isTouchDevice ? 12 : 22;
        const shardGeo = new THREE.DodecahedronGeometry(3.2, 0);
        const shardMesh = new THREE.InstancedMesh(shardGeo, this.isletRockMat || this.cliffRockMat, shardCount);
        shardMesh.frustumCulled = false;
        for (let i = 0; i < shardCount; i++) {
            const ang = (Math.PI * 2 / shardCount) * i + Math.random() * 0.28;
            const rad = 246 + (i % 5) * 16 + Math.random() * 14;
            this.floatingShards.push({
                ang,
                rad,
                baseY: -10 + (i % 6) * 11,
                bobAmp: 2.2 + (i % 3) * 1.3,
                bobSpd: 0.9 + (i % 4) * 0.25,
                orbSpd: (i % 2 === 0 ? 1 : -1) * (0.045 + (i % 3) * 0.018),
                sx: 0.7 + (i % 4) * 0.38,
                sy: 0.55 + (i % 3) * 0.35,
                sz: 0.7 + ((i + 1) % 4) * 0.32,
                rx: i * 0.7, ry: i * 1.1, rz: i * 0.5
            });
        }
        this.floatingShardMesh = shardMesh;
        this._shardDummy = new THREE.Object3D();
        this.worldGroup.add(shardMesh);

        this.buildHeroModel();

        this.monsters = [];
        this.flyers = [];
        const spawnGuard = (type, size, colorHex, dist, angleDeg) => {
            const radAng = (angleDeg * Math.PI) / 180;
            const mx = Math.cos(radAng) * dist;
            const mz = Math.sin(radAng) * dist;
            const gy = this.getTerrainHeight(mx, mz);
            const guardTex = getEnemyTexture(type);
            const guardCol = (guardTex && guardTex._isCustomAtlas) ? 0xffffff : colorHex;
            let mat = applyCharacterShader(new THREE.MeshLambertMaterial({ color: guardCol, map: guardTex }), 0.75);
            if (type === 'slime') {
                const isCustSlime = !!(guardTex && guardTex._isCustomAtlas);
                mat = new THREE.MeshLambertMaterial({ color: guardCol, emissive: isCustSlime ? 0x000000 : colorHex, emissiveIntensity: isCustSlime ? 0.0 : 0.35, map: guardTex, transparent: true, opacity: 0.9 });
            }
            const obj = ModelFactory.buildEnemy(type, size, mat);
            obj.group.position.set(mx, gy, mz);
            obj.group.traverse(c => { if (c.isMesh) { c.castShadow = true; c.receiveShadow = true; } });
            const lookAng = Math.atan2(-mz, -mx);
            obj.group.rotation.y = -lookAng + Math.PI / 2;

            const sh = new THREE.Mesh(new THREE.PlaneGeometry(size * 2.9, size * 2.9).rotateX(-Math.PI / 2), SharedMat.blobShadow);
            sh.position.set(mx + 2, gy + 0.35, mz + 2);
            this.worldGroup.add(obj.group, sh);
            this.monsters.push({ type, group: obj.group, parts: obj.parts, shadow: sh, baseX: mx, baseZ: mz, baseY: gy, lookAng, size, phase: Math.random() * Math.PI * 2 });
        };

        spawnGuard('golem', 21, 0x00aaff, 150, 215);
        spawnGuard('fire_demon', 16, 0xff4400, 145, 325);
        spawnGuard('ring_walker', 15, 0x181820, 155, 145);
        spawnGuard('orc', 18, 0x5c4033, 132, 35);
        spawnGuard('orc', 17, 0x5c4033, 144, 270);
        spawnGuard('slime', 14, 0xaa00ff, 125, 95);
        spawnGuard('leaper', 13, 0xaa00ff, 138, 180);

        for (let g = 0; g < 2; g++) {
            const gobTex = getEnemyTexture('goblin');
            const isCustGob = !!(gobTex && gobTex._isCustomAtlas);
            const gobMat = new THREE.MeshLambertMaterial({ color: isCustGob ? 0xffffff : 0xffcc00, emissive: isCustGob ? 0xffffff : 0xff2200, emissiveMap: isCustGob ? gobTex : null, emissiveIntensity: isCustGob ? 0.18 : 0.75, map: gobTex });
            const gob = ModelFactory.buildEnemy('goblin', 10.5, gobMat);
            this.worldGroup.add(gob.group);
            this.flyers.push({ group: gob.group, parts: gob.parts, angle: g * Math.PI, radius: 100 + g * 24, speed: 1.05 + g * 0.2 });
        }

        // Cubo Arcano Interattivo Centrale + Nucleo Luminoso + Anelli Energetici Fluidi + Archi Ley-Line
        this.boxGroup = new THREE.Group();
        this.boxGroup.position.set(0, 68, 0);
        const wallTex = this.prepareMenuTex('wall', 1, 1);
        const boxTex = (typeof Preloader !== 'undefined' && Preloader.textures && Preloader.textures.arcaneBox) ? Preloader.textures.arcaneBox : wallTex;
        const boxMat = new THREE.MeshStandardMaterial({
            color: 0xe2e8f0,
            map: boxTex,
            emissive: preset0.elem,
            emissiveIntensity: 0.22,
            roughness: 0.30,
            metalness: 0.58
        });
        this.boxMat = boxMat;
        const boxMesh = new THREE.Mesh(new THREE.BoxGeometry(22, 22, 22), boxMat);
        boxMesh.castShadow = true;
        this.wireMat = new THREE.MeshBasicMaterial({ color: preset0.elem, wireframe: true, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false });
        const wireMesh = new THREE.Mesh(new THREE.BoxGeometry(24.4, 24.4, 24.4), this.wireMat);

        this.boxCoreGlow = new THREE.Sprite(SharedMat[preset0.sprite] || SharedMat.spriteBlue);
        this.boxCoreGlow.scale.set(66, 66, 1);
        this.boxCoreGlow.material.opacity = 0.65;

        this.cubeHitMesh = new THREE.Mesh(
            new THREE.SphereGeometry(28, 8, 8),
            new THREE.MeshBasicMaterial({ visible: false })
        );
        this.boxGroup.add(boxMesh, wireMesh, this.boxCoreGlow, this.cubeHitMesh);

        // Anelli giroscopici luminosi levigati (non wireframe grezzi)
        const elemColors = [0xFF1838, 0x00CCFF, 0x22FF44];
        this.rings = [];
        for (let i = 0; i < 3; i++) {
            const rGeo = new THREE.TorusGeometry(21 + i * 4.2, 0.48 - i * 0.06, 8, 48);
            const rMat = new THREE.MeshBasicMaterial({
                color: elemColors[i],
                transparent: true,
                opacity: 0.62 - i * 0.08,
                blending: THREE.AdditiveBlending,
                depthWrite: false
            });
            const rMesh = new THREE.Mesh(rGeo, rMat);
            rMesh.rotation.set(i * 1.1, i * 0.8, 0);
            this.boxGroup.add(rMesh);
            this.rings.push(rMesh);
        }
        this.scene.add(this.boxGroup);

        // Archi energetici animati (Ley-Lines) dall'Obelisco e dal Totem Croma verso il Cubo Arcano centrale
        this.leyLineMat = new THREE.ShaderMaterial({
            uniforms: {
                uTime: this.uMenuTime,
                uShock: this.uShockwave,
                uColorA: { value: new THREE.Color(preset0.elem) },
                uColorB: { value: new THREE.Color(preset0.voidGlow) }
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
                uniform float uShock;
                uniform vec3 uColorA;
                uniform vec3 uColorB;
                varying vec2 vUv;
                void main() {
                    float endFade = smoothstep(0.0, 0.14, vUv.x) * (1.0 - smoothstep(0.86, 1.0, vUv.x));
                    float pulse1 = pow(0.5 + 0.5 * sin(vUv.x * 18.0 - uTime * 5.2), 3.0);
                    float pulse2 = pow(0.5 + 0.5 * sin(vUv.x * 34.0 - uTime * 8.4 + 1.4), 4.0);
                    float surge = 1.0 + uShock * 1.6;
                    vec3 col = mix(uColorB, uColorA, 0.45 + 0.55 * pulse1);
                    col += vec3(0.95, 0.98, 1.0) * (pulse2 * 0.55 + uShock * 0.45);
                    float alpha = endFade * (0.20 + 0.52 * pulse1 + 0.25 * pulse2) * surge;
                    gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.92));
                }
            `,
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
            side: THREE.DoubleSide
        });
        this.leyLineMat.customProgramCacheKey = () => 'title_leyline_v1';
        const makeLeyArc = (pStart, pMid, pEnd, rad) => {
            const curve = new THREE.QuadraticBezierCurve3(pStart, pMid, pEnd);
            const geo = new THREE.TubeGeometry(curve, 28, rad, 6, false);
            const m = new THREE.Mesh(geo, this.leyLineMat);
            m.renderOrder = 3;
            return m;
        };
        const obTop = new THREE.Vector3(-84, obY + 61, -52);
        const totTop = new THREE.Vector3(totX, totY + 48, totZ);
        const boxCenter = new THREE.Vector3(0, 68, 0);
        const arcOb = makeLeyArc(obTop, new THREE.Vector3(-42, 92, -26), boxCenter, 0.62);
        const arcTot = makeLeyArc(totTop, new THREE.Vector3(34, 88, -28), boxCenter, 0.62);
        const arcAltar = makeLeyArc(new THREE.Vector3(0, 6, 0), new THREE.Vector3(0, 36, 0), new THREE.Vector3(0, 58, 0), 0.72);
        this.worldGroup.add(arcOb, arcTot, arcAltar);
        this.heroAutoCastTimer = 4.2;

        const orbMats = [SharedMat.spriteRed, SharedMat.spriteBlue, SharedMat.spriteGreen];
        this.orbs = [];
        for (let i = 0; i < 3; i++) {
            const orbGroup = new THREE.Group();
            const core = new THREE.Mesh(SharedGeo.icosahedron, new THREE.MeshBasicMaterial({ color: 0xffffff }));
            core.scale.setScalar(3.2);
            const halo = new THREE.Sprite(orbMats[i]);
            halo.scale.set(24, 24, 1);
            orbGroup.add(core, halo);
            this.scene.add(orbGroup);
            this.orbs.push({ group: orbGroup, angle: (Math.PI * 2 / 3) * i, speed: 1.4, radiusX: 44, radiusY: 9, tilt: (i - 1) * 0.2 });
        }

        // Particelle GPU morbide senza pop
        this.buildGpuAmbientParticles(preset0);

        this.targetColors = {
            fog: new THREE.Color(preset0.fog),
            skyTop: new THREE.Color(preset0.skyTop),
            skyHorizon: new THREE.Color(preset0.skyHorizon),
            voidDeep: new THREE.Color(preset0.voidDeep),
            voidGlow: new THREE.Color(preset0.voidGlow),
            mist: new THREE.Color(preset0.mist),
            dirt: new THREE.Color(preset0.dirt),
            grass: new THREE.Color(preset0.grass),
            rock: new THREE.Color(preset0.rock),
            foliage: new THREE.Color(preset0.foliage),
            canopy: new THREE.Color(preset0.canopy),
            elem: new THREE.Color(preset0.elem)
        };

        this.container.style.pointerEvents = 'auto';
        if (!this._listenersBound) {
            this._listenersBound = true;
            const updateNDC = (e, refreshRect = false) => {
                if (refreshRect || !this._containerRect || !this._containerRect.width) {
                    this._containerRect = this.container.getBoundingClientRect();
                }
                const rect = this._containerRect;
                if (!rect || !rect.width || !rect.height) return;
                if (AppSettings.isForcedLandscapeRotation()) {
                    const lx = e.clientY - rect.top;
                    const ly = rect.right - e.clientX;
                    this.mouse.x = (lx / rect.height) * 2 - 1;
                    this.mouse.y = -(ly / rect.width) * 2 + 1;
                } else if (AppSettings.isForcedPortraitRotation()) {
                    const lx = rect.bottom - e.clientY;
                    const ly = e.clientX - rect.left;
                    this.mouse.x = (lx / rect.height) * 2 - 1;
                    this.mouse.y = -(ly / rect.width) * 2 + 1;
                } else {
                    this.mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
                    this.mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
                }
                this.mouseNDC.x = this.mouse.x;
                this.mouseNDC.y = this.mouse.y;
            };

            this.container.addEventListener('pointerdown', (e) => {
                if (!this.active || this.isExploding || !this.camera || !this.boxGroup) return;
                updateNDC(e, true);
                this.raycaster.setFromCamera(this.mouse, this.camera);
                const hitBox = this.raycaster.intersectObjects(this.boxGroup.children, true);
                if (hitBox.length > 0) {
                    this.cycleBiomeTheme();
                }
            });

            if (!isTouchDevice) {
                this.container.addEventListener('pointermove', (e) => {
                    if (!this.active || this.isExploding || !this.camera || !this.boxGroup) return;
                    updateNDC(e);
                    const now = performance.now();
                    if (now - this._lastHoverCheck > 45) {
                        this._lastHoverCheck = now;
                        this.raycaster.setFromCamera(this.mouse, this.camera);
                        const hitBox = this.raycaster.intersectObjects(this.boxGroup.children, true);
                        this.isCubeHovered = hitBox.length > 0;
                        this.container.style.cursor = this.isCubeHovered ? 'pointer' : 'default';
                    }
                });
                this.container.addEventListener('pointerleave', () => {
                    this.isCubeHovered = false;
                    this.mouseNDC.x = 0;
                    this.mouseNDC.y = 0;
                    if (this.container) this.container.style.cursor = 'default';
                });
            }
        }

        this.initialized = true;
        this.active = true;
        this.syncQuality();
        this.updateCameraTransform();
    },

    buildHeroModel() {
        if (!this.worldGroup) return;
        if (this.heroGroup) {
            this.heroGroup.traverse(c => {
                if ((c.isMesh || c.isSprite) && c.material && (typeof SharedMatSet === 'undefined' || !SharedMatSet.has(c.material))) {
                    if (Array.isArray(c.material)) c.material.forEach(m => m.dispose());
                    else c.material.dispose();
                }
            });
            this.worldGroup.remove(this.heroGroup);
        }

        const skin = SkinSystem.getCurrentSkin();
        const bodyMat = new THREE.MeshStandardMaterial({ color: skin.colors.body, roughness: 0.68, metalness: 0.12, map: getSkinTexture(skin.id) });
        const gemMat = new THREE.MeshPhongMaterial({ color: 0xffdd33, emissive: 0xffdd33, emissiveIntensity: 1.5 });
        this.heroParts = ModelFactory.buildPlayer(bodyMat, gemMat);
        this.heroGroup = this.heroParts.group;
        this.heroGroup.traverse(c => {
            if (c.isMesh) {
                c.castShadow = true;
                c.receiveShadow = true;
            }
        });
        applySkinMaterials(this.heroParts, skin);

        if (!this.heroShadow) {
            this.heroShadow = new THREE.Mesh(new THREE.PlaneGeometry(34, 34).rotateX(-Math.PI / 2), SharedMat.blobShadow);
            this.heroShadow.position.set(2, 2.40, 3);
            this.worldGroup.add(this.heroShadow);
        }
        this.heroShadow.visible = !AppSettings.shadowsEnabled || AppSettings.isUltraPC;

        this.heroGroup.position.set(0, 2.35, 0);
        this.worldGroup.add(this.heroGroup);
    },

    refreshHeroSkin() {
        if (!this.initialized || !this.worldGroup) return;
        this.buildHeroModel();
        if (this.scene && this.camera && this.renderer) {
            if (isTouchDevice && AppSettings.shadowsEnabled) this.renderer.shadowMap.needsUpdate = true;
            if (this.useComposer && this.composer) this.composer.render();
            else this.renderer.render(this.scene, this.camera);
        }
    },

    cycleBiomeTheme() {
        this.themeCycle = (this.themeCycle + 1) % 3;
        const p = this.THEME_PRESETS[this.themeCycle];

        if (typeof Preloader !== 'undefined' && Preloader.textures) {
            const tDirtSwap = this.prepareMenuTex('dirt' + p.suffix, 1, 1);
            if (this.groundDirtMat && Preloader.textures['dirt' + p.suffix]) {
                this.groundDirtMat.map = tDirtSwap;
                this.groundDirtMat.needsUpdate = true;
            }
            const tGrassSwap = this.prepareMenuTex('grass' + p.suffix, 1, 1);
            if (this.groundGrassMat && Preloader.textures['grass' + p.suffix]) {
                this.groundGrassMat.map = tGrassSwap;
                this.groundGrassMat.needsUpdate = true;
            }
            const tRockSwap = this.prepareMenuTex('rock' + p.suffix, 1, 1);
            const tCliffSwap = this.prepareMenuTex('wall' + p.suffix, 1, 1) || tRockSwap;
            if (tCliffSwap) {
                [this.cliffRockMat, this.isletRockMat].forEach(m => {
                    if (m) { m.map = tCliffSwap; m.needsUpdate = true; }
                });
            }
            if (tRockSwap && this.altarMat) {
                this.altarMat.map = tRockSwap;
                this.altarMat.needsUpdate = true;
            }
        }

        if (this.targetColors) {
            this.targetColors.fog.setHex(p.fog);
            this.targetColors.skyTop.setHex(p.skyTop);
            this.targetColors.skyHorizon.setHex(p.skyHorizon);
            this.targetColors.voidDeep.setHex(p.voidDeep);
            this.targetColors.voidGlow.setHex(p.voidGlow);
            this.targetColors.mist.setHex(p.mist);
            this.targetColors.dirt.setHex(p.dirt);
            this.targetColors.grass.setHex(p.grass);
            this.targetColors.rock.setHex(p.rock);
            this.targetColors.foliage.setHex(p.foliage);
            this.targetColors.canopy.setHex(p.canopy);
            this.targetColors.elem.setHex(p.elem);
        }

        if (this.obeliskOrbGlow && typeof SharedMat !== 'undefined' && SharedMat[p.sprite]) {
            this.obeliskOrbGlow.material = SharedMat[p.sprite];
        }
        if (this.boxCoreGlow && typeof SharedMat !== 'undefined' && SharedMat[p.sprite]) {
            this.boxCoreGlow.material = SharedMat[p.sprite];
        }
        if (this.obeliskMat && typeof getObeliskTexture === 'function') {
            const nextObColor = ['green', 'red', 'blue'][this.themeCycle] || 'green';
            const nextObTex = getObeliskTexture(nextObColor);
            const nextObTrueCol = !!(nextObTex && nextObTex._isCustomAtlas);
            this.obeliskMat.map = nextObTex;
            this.obeliskMat.color.setHex(nextObTrueCol ? 0xffffff : 0x3a3e4a);
            this.obeliskMat.vertexColors = !nextObTrueCol;
            this.obeliskMat.needsUpdate = true;
        }

        if (AppSettings.isUltraPC && typeof PcUltraGraphics !== 'undefined') {
            if (this.scene && this.renderer) {
                this.scene.environment = PcUltraGraphics.getEnvMap(this.renderer, this.themeCycle);
            }
            const baseDirt = (typeof Preloader !== 'undefined' && Preloader.textures && Preloader.textures['dirt' + p.suffix]) || (this.groundDirtMat && this.groundDirtMat.map);
            const baseRock = (typeof Preloader !== 'undefined' && Preloader.textures && Preloader.textures['rock' + p.suffix]) || (this.cliffRockMat && this.cliffRockMat.map);
            if (this.groundDirtMat && baseDirt) {
                const nextDirtNm = PcUltraGraphics.getNormalMap(baseDirt, 1.4);
                const changed = (!!this.groundDirtMat.normalMap !== !!nextDirtNm);
                this.groundDirtMat.normalMap = nextDirtNm;
                if (changed) this.groundDirtMat.needsUpdate = true;
            }
            if (this.cliffRockMat && baseRock) {
                const rockMode = ['forest_rock', 'lava_rock', 'ice_rock'][this.themeCycle] || 'forest_rock';
                const nextRockNm = PcUltraGraphics.getNormalMap(baseRock, 1.8, rockMode);
                const changed = (!!this.cliffRockMat.normalMap !== !!nextRockNm);
                this.cliffRockMat.normalMap = nextRockNm;
                if (changed) this.cliffRockMat.needsUpdate = true;
            }
        }
        if (typeof PcUltraGraphics !== 'undefined' && PcUltraGraphics.uBiomeId) {
            PcUltraGraphics.uBiomeId.value = this.themeCycle;
            if (PcUltraGraphics.uTrauma) PcUltraGraphics.uTrauma.value = 0;
        }

        this.spinBoost = 16.0;
        this.uShockwave.value = 1.0;
        this.heroActionTimer = 0.55;
        this.monsterPulse = 1.0;
        if (this.boxGroup) this.boxGroup.scale.setScalar(0.76);
        if (this.mainLight) this.mainLight.intensity = 14.0;
        if (this.heroLight) this.heroLight.intensity = 8.0;

        if (typeof AudioEngine !== 'undefined') {
            AudioEngine.playCollect();
            AudioEngine.playShoot('chain_lightning');
        }
        if (typeof Haptics !== 'undefined') Haptics.vibrate([20, 30, 20]);
    },

    updateCameraTransform() {
        if (!this.camera) return;
        const aspect = this.camera.aspect || 0.6;
        const isSplit = this.isSplitLayout();

        // Inquadratura sopra le chiome perimetrali: nessun albero copre mai la linea di vista lungo i 360°
        let targetFov = 46, camDist = 238, camHeight = 132, lookY = 22;
        if (aspect < 0.78) {
            targetFov = 46; camDist = 296; camHeight = 166; lookY = 23;
        } else if (aspect < 1.12) {
            targetFov = 46; camDist = 266; camHeight = 148; lookY = 22;
        } else if (aspect > 1.85) {
            targetFov = 49; camDist = 248; camHeight = 134; lookY = 22;
        }
        if (Math.abs(this.camera.fov - targetFov) > 0.1) {
            this.camera.fov = targetFov;
            this.camera.updateProjectionMatrix();
        }

        let panShift = 0;
        if (isSplit) {
            const effDist = Math.hypot(camDist, camHeight - lookY);
            const halfW = effDist * Math.tan((targetFov * Math.PI) / 360) * aspect;
            const isMobLand = document.body && (document.body.classList.contains('mobile-landscape') || document.body.classList.contains('force-rotate-landscape'));
            panShift = halfW * (isMobLand ? 0.34 : 0.37);
        }

        const orbitA = this.camAngle + this.parallaxCur.x * 0.14;
        const bobY = Math.sin(this.time * 0.65) * 3.8 + this.parallaxCur.y * 6.5;
        const rightX = Math.sin(orbitA);
        const rightZ = -Math.cos(orbitA);

        this.camera.position.set(
            Math.cos(orbitA) * camDist + rightX * panShift,
            camHeight + bobY,
            Math.sin(orbitA) * camDist + rightZ * panShift
        );
        this.camera.lookAt(
            rightX * panShift + this.parallaxCur.x * 5.0,
            lookY,
            rightZ * panShift
        );
    },

    resize() {
        if (!this.container || !this.renderer || !this.camera) return;
        this._containerRect = null;
        const vp = AppSettings.getViewportSize();
        const w = vp.width;
        const h = vp.height;
        if (w > 0 && h > 0) {
            this.camera.aspect = w / h;
            this.camera.updateProjectionMatrix();
            if (this.initialized) this.syncQuality();
            else {
                this.renderer.setPixelRatio(this.getMenuPixelRatio());
                this.renderer.setSize(w, h, false);
                if (this.renderer.domElement) {
                    this.renderer.domElement.style.width = '100%';
                    this.renderer.domElement.style.height = '100%';
                    this.renderer.domElement.style.display = 'block';
                }
            }
            this.updateCameraTransform();
            if (this.scene) {
                if (this.useComposer && this.composer) this.composer.render();
                else this.renderer.render(this.scene, this.camera);
            }
        }
    },

    update(dt) {
        if (!this.active || !this.initialized) return;

        // Risparmia 100% di GPU/batteria quando il menu 3D è coperto da initScreen, nascosto o dietro un modale
        if (!this.isExploding) {
            if (!this._domMainMenu) {
                this._domMainMenu = document.getElementById('mainMenu');
                this._domInitScreen = document.getElementById('initScreen');
                this._domMenuModals = ['optionsModal', 'skinModal', 'infoModal', 'highScoreScreen']
                    .map(id => document.getElementById(id))
                    .filter(Boolean);
            }
            if ((this._domMainMenu && this._domMainMenu.classList.contains('hidden')) ||
                (this._domInitScreen && !this._domInitScreen.classList.contains('hidden'))) {
                return;
            }
            if (this._domMenuModals) {
                for (let i = 0; i < this._domMenuModals.length; i++) {
                    if (!this._domMenuModals[i].classList.contains('hidden')) return;
                }
            }
        }

        // Clamp di sicurezza sul delta-time per garantire fluidità burrosa su mobile
        const safeDt = Math.min(dt, 0.033);
        this.time += safeDt;
        this.uMenuTime.value = this.time;
        if (typeof InteractiveGrassSystem !== 'undefined' && InteractiveGrassSystem.uniforms) {
            InteractiveGrassSystem.uniforms.uTime.value = this.time;
        }
        if (isTouchDevice && AppSettings.shadowsEnabled && this.renderer) {
            this._shadowFrame = (this._shadowFrame || 0) + 1;
            this.renderer.shadowMap.autoUpdate = false;
            if (this._shadowFrame % 2 === 0) this.renderer.shadowMap.needsUpdate = true;
        }
        if (this.uShockwave.value > 0) {
            this.uShockwave.value = Math.max(0, this.uShockwave.value - safeDt * 1.8);
        }
        if (this.monsterPulse > 0) {
            this.monsterPulse = Math.max(0, this.monsterPulse - safeDt * 2.2);
        }

        if (this.targetColors) {
            const lerpSpd = safeDt * 4.5;
            if (this.scene && this.scene.fog) {
                this.scene.fog.color.lerp(this.targetColors.fog, lerpSpd);
                if (this.renderer) this.renderer.setClearColor(this.scene.fog.color, 1);
            }
            if (this.skyDomeMat && this.skyDomeMat.uniforms) {
                this.skyDomeMat.uniforms.uSkyTop.value.lerp(this.targetColors.skyTop, lerpSpd);
                this.skyDomeMat.uniforms.uSkyHorizon.value.lerp(this.targetColors.skyHorizon, lerpSpd);
                if (this.skyDomeMat.uniforms.uAuroraCol) this.skyDomeMat.uniforms.uAuroraCol.value.lerp(this.targetColors.voidGlow, lerpSpd);
                if (this.skyDomeMat.uniforms.uElemCol) this.skyDomeMat.uniforms.uElemCol.value.lerp(this.targetColors.elem, lerpSpd);
            }
            if (this.leyLineMat && this.leyLineMat.uniforms) {
                this.leyLineMat.uniforms.uColorA.value.lerp(this.targetColors.elem, lerpSpd);
                this.leyLineMat.uniforms.uColorB.value.lerp(this.targetColors.voidGlow, lerpSpd);
            }
            if (this.voidBounceLight) this.voidBounceLight.color.lerp(this.targetColors.voidGlow, lerpSpd);
            if (this.boxMat && this.boxMat.emissive) this.boxMat.emissive.lerp(this.targetColors.elem, lerpSpd);
            if (this.runeOuterMesh && this.runeOuterMesh.material) this.runeOuterMesh.material.color.lerp(this.targetColors.voidGlow, lerpSpd);
            if (this.shockRingMat) this.shockRingMat.color.lerp(this.targetColors.elem, lerpSpd);
            if (this.voidEnergyMat && this.voidEnergyMat.uniforms) {
                this.voidEnergyMat.uniforms.uVoidDeep.value.lerp(this.targetColors.voidDeep, lerpSpd);
                this.voidEnergyMat.uniforms.uVoidGlow.value.lerp(this.targetColors.voidGlow, lerpSpd);
            }
            if (this.mistRingMat && this.mistRingMat.uniforms) {
                this.mistRingMat.uniforms.uMistColor.value.lerp(this.targetColors.mist, lerpSpd);
            }
            if (this.gpuPartMat && this.gpuPartMat.uniforms) {
                this.gpuPartMat.uniforms.uPartInner.value.lerp(this.targetColors.elem, lerpSpd);
                this.gpuPartMat.uniforms.uPartVoid.value.lerp(this.targetColors.voidGlow, lerpSpd);
            }
            if (this.groundDirtMat) this.groundDirtMat.color.lerp(this.targetColors.dirt, lerpSpd);
            if (this.groundGrassMat) this.groundGrassMat.color.lerp(this.targetColors.grass, lerpSpd);
            if (this.cliffRockMat) this.cliffRockMat.color.lerp(this.targetColors.rock, lerpSpd);
            if (this.isletRockMat) this.isletRockMat.color.lerp(this.targetColors.rock, lerpSpd);
            if (this.isletTopMat) this.isletTopMat.color.lerp(this.targetColors.grass, lerpSpd);
            if (this.crystalMat) {
                this.crystalMat.color.lerp(this.targetColors.elem, lerpSpd);
                this.crystalMat.emissive.lerp(this.targetColors.elem, lerpSpd);
            }
            if (this.menuGrassMat) this.menuGrassMat.color.lerp(this.targetColors.foliage, lerpSpd);
            if (this.menuCanopyMat) this.menuCanopyMat.color.lerp(this.targetColors.canopy, lerpSpd);
            if (this.wireMat) this.wireMat.color.lerp(this.targetColors.elem, lerpSpd);
            if (this.mainLight) this.mainLight.color.lerp(this.targetColors.elem, lerpSpd);
            if (this.runeMesh) this.runeMesh.material.color.lerp(this.targetColors.elem, lerpSpd);
            if (this.obeliskMat) this.obeliskMat.emissive.lerp(this.targetColors.elem, lerpSpd);
            if (this.rayMat && this.rayMat.color) this.rayMat.color.lerp(this.targetColors.elem, lerpSpd);
        }

        if (this.isExploding) {
            this.explosionTime += safeDt;
            if (this.camera) {
                this.camera.position.lerp(this._tmpVec3.set(0, 48, 66), safeDt * 6.0);
                this.camera.lookAt(0, 24, 0);
            }
            if (this.boxGroup) {
                this.boxGroup.rotation.y += safeDt * 18;
                this.boxGroup.scale.addScalar(safeDt * 3.5);
            }
            if (this.useComposer && this.composer) this.composer.render();
            else this.renderer.render(this.scene, this.camera);
            return;
        }

        if (this.spinBoost > 0) this.spinBoost = Math.max(0, this.spinBoost - safeDt * 9);
        if (this.mainLight && this.mainLight.intensity > 5.4) {
            this.mainLight.intensity = Math.max(5.4, this.mainLight.intensity - safeDt * 14);
        }
        if (this.heroLight && this.heroLight.intensity > 3.2) {
            this.heroLight.intensity = Math.max(3.2, this.heroLight.intensity - safeDt * 10);
        }

        this.camAngle += safeDt * 0.14;
        const targetPx = isTouchDevice ? 0 : this.mouseNDC.x;
        const targetPy = isTouchDevice ? 0 : this.mouseNDC.y;
        const pLerp = Math.min(1, safeDt * 5.5);
        this.parallaxCur.x += (targetPx - this.parallaxCur.x) * pLerp;
        this.parallaxCur.y += (targetPy - this.parallaxCur.y) * pLerp;

        this.updateCameraTransform();

        if (this.heroGroup && this.heroParts) {
            const curSkin = SkinSystem.selectedId;
            const breath = Math.sin(this.time * 2.8);
            this.heroGroup.position.y = 2.35 + ((curSkin === 'void_walker') ? (5.0 + breath * 1.3) : ((breath + 1.0) * 0.55));
            this.heroGroup.rotation.y = Math.sin(this.time * 0.7) * 0.85 + Math.cos(this.time * 0.35) * 0.45;

            if (this.heroParts.body) {
                this.heroParts.body.rotation.x = 0.06 + breath * 0.03;
                this.heroParts.body.rotation.z = Math.cos(this.time * 1.4) * 0.04;
            }
            if (this.heroParts.head) {
                this.heroParts.head.position.y = 17 + breath * 0.32;
                this.heroParts.head.rotation.y = Math.sin(this.time * 1.3) * 0.24;
            }
            if (this.heroParts.scarf) {
                if (curSkin === 'crimson_inquisitor' || curSkin === 'cyber_phantom') {
                    this.heroParts.scarf.rotation.set(0, 0, 0);
                    this.heroParts.scarf.position.y = 12;
                } else if (curSkin === 'emerald_warden') {
                    this.heroParts.scarf.rotation.set(0.04 + Math.sin(this.time * 2.8) * 0.025, 0, 0);
                    this.heroParts.scarf.position.y = 12;
                } else {
                    this.heroParts.scarf.rotation.set(0, 0, Math.sin(this.time * 2.8) * 0.025);
                    this.heroParts.scarf.position.y = 12 + breath * 0.10;
                }
            }
            if (curSkin === 'dark_mage') {
                if (this.heroParts.halo) {
                    this.heroParts.halo.rotation.y += safeDt * 2.2;
                    this.heroParts.halo.rotation.x = Math.sin(this.time * 2.4) * 0.22;
                    this.heroParts.halo.rotation.z = Math.cos(this.time * 2.4) * 0.22;
                }
                if (this.heroParts.staffGem) this.heroParts.staffGem.rotation.y += safeDt * 2.8;
            } else if (curSkin === 'astral_arcanist') {
                if (this.heroParts.halo) {
                    this.heroParts.halo.rotation.y += safeDt * 2.0;
                    this.heroParts.halo.rotation.x += safeDt * 1.4;
                    this.heroParts.halo.rotation.z += safeDt * 1.6;
                }
                if (this.heroParts.staffGem) this.heroParts.staffGem.rotation.y += safeDt * 2.8;
            }
            if (this.heroParts.accentMesh) {
                if (curSkin === 'void_walker') this.heroParts.accentMesh.rotation.y += safeDt * 2.4;
                else if (curSkin === 'solar_archon') this.heroParts.accentMesh.scale.set(1.0 + breath * 0.05, 1.0 + breath * 0.03, 1.0);
                else if (curSkin === 'cyber_phantom') this.heroParts.accentMesh.scale.set(1.0 + breath * 0.03, 1.0, 1.0);
            }

            const rest = PlayerGeometryBuilder.getRestPose(curSkin);
            if (this.heroActionTimer > 0) {
                this.heroActionTimer -= safeDt;
                const prog = 1.0 - this.heroActionTimer / 0.55;
                const swing = Math.sin(prog * Math.PI);
                if (curSkin === 'cyber_phantom') {
                    this.heroParts.weaponGroup.rotation.set(-swing * 0.55, 0, 0);
                    this.heroParts.weaponGroup.position.set(12, 16 + swing * 1.2, 8 - swing * 11.0);
                } else {
                    this.heroParts.weaponGroup.rotation.set(rest.rx + swing * 0.85, 0, 0);
                    this.heroParts.weaponGroup.position.set(12, 16 + swing * 2.5, 8 + swing * 9.0);
                }
            } else {
                this.heroParts.weaponGroup.position.set(12, 16 + Math.cos(this.time * 2.8) * 0.8, 8);
                this.heroParts.weaponGroup.rotation.set(
                    rest.rx + Math.sin(this.time * 2.1) * 0.08,
                    rest.ry,
                    rest.rz + Math.cos(this.time * 1.7) * 0.05
                );
            }
        }

        if (this.runeMesh) {
            this.runeMesh.rotation.x = 0;
            this.runeMesh.rotation.z = 0;
            this.runeMesh.rotation.y -= safeDt * 0.40;
            this.runeMesh.position.set(0, 2.42, 0);
            const runePulse = 1.0 + Math.sin(this.time * 2.2) * 0.035;
            this.runeMesh.scale.set(runePulse, 1, runePulse);
        }
        if (this.runeOuterMesh) {
            this.runeOuterMesh.rotation.y += safeDt * 0.22;
            const oPulse = 1.0 + Math.cos(this.time * 1.6) * 0.028;
            this.runeOuterMesh.scale.set(oPulse, 1, oPulse);
        }
        if (this.shockRingMesh && this.shockRingMat) {
            if (this.uShockwave.value > 0.01) {
                const prog = 1.0 - this.uShockwave.value;
                this.shockRingMesh.visible = true;
                const sc = 26 + prog * 210;
                this.shockRingMesh.scale.set(sc, 1, sc);
                this.shockRingMat.opacity = Math.pow(this.uShockwave.value, 1.3) * 0.72;
            } else {
                this.shockRingMesh.visible = false;
            }
        }
        // Animazione periodica viva dell'eroe (incanalamento arcano verso il Cubo)
        if (!this.isExploding && this.heroActionTimer <= 0) {
            this.heroAutoCastTimer = (this.heroAutoCastTimer !== undefined ? this.heroAutoCastTimer : 4.2) - safeDt;
            if (this.heroAutoCastTimer <= 0) {
                this.heroAutoCastTimer = 5.2 + Math.random() * 2.6;
                this.heroActionTimer = 0.55;
                if (this.heroLight) this.heroLight.intensity = 6.2;
                if (this.mainLight) this.mainLight.intensity = Math.max(this.mainLight.intensity, 8.6);
            }
        }
        if (this.floatingShardMesh && this.floatingShards && this._shardDummy) {
            const sd = this._shardDummy;
            for (let i = 0, len = this.floatingShards.length; i < len; i++) {
                const sh = this.floatingShards[i];
                sh.ang += sh.orbSpd * safeDt;
                sd.position.set(
                    Math.cos(sh.ang) * sh.rad,
                    sh.baseY + Math.sin(this.time * sh.bobSpd + i) * sh.bobAmp,
                    Math.sin(sh.ang) * sh.rad
                );
                sd.rotation.set(sh.rx + this.time * 0.22, sh.ry + this.time * 0.35, sh.rz);
                sd.scale.set(sh.sx, sh.sy, sh.sz);
                sd.updateMatrix();
                this.floatingShardMesh.setMatrixAt(i, sd.matrix);
            }
            this.floatingShardMesh.instanceMatrix.needsUpdate = true;
        }
        if (this.boxCoreGlow) {
            const glowSc = (64 + Math.sin(this.time * 3.4) * 6.0) * (1.0 + this.uMenuHover.value * 0.20 + this.uShockwave.value * 0.45);
            this.boxCoreGlow.scale.set(glowSc, glowSc, 1);
        }

        if (this.chromaTotem) {
            const ct = this.chromaTotem;
            const cHue = (this.time * 0.36) % 1.0;
            if (ct.corePivot) {
                ct.corePivot.rotation.y += safeDt * 2.8;
                ct.corePivot.position.y = (ct.coreY || 46.5) + Math.sin(this.time * 3.2) * 1.8;
            }
            if (ct.chromaOrbitPivot) {
                ct.chromaOrbitPivot.rotation.y -= safeDt * 2.6;
            }
            if (ct.coreMat && ct.coreMat.emissive) {
                if (ct.coreMat.emissiveMap) {
                    ct.coreMat.emissive.setHSL(cHue, 0.32, 0.88);
                } else {
                    ct.coreMat.emissive.setHSL(cHue, 0.95, 0.56);
                }
            }
            if (ct.biomeAuraSprite && ct.biomeAuraSprite.visible) {
                const auraPulse = 1.0 + Math.sin(this.time * 4.4) * 0.10;
                ct.biomeAuraSprite.scale.set(62 * auraPulse, 70 * auraPulse, 1);
            }
            if (this.chromaTotemRing) {
                this.chromaTotemRing.rotation.y += safeDt * 0.48;
                const rPulse = 1.0 + Math.sin(this.time * 2.6) * 0.04;
                this.chromaTotemRing.scale.set(rPulse, 1, rPulse);
            }
            if (this.chromaTotemRingMat && this.chromaTotemRingMat.color) {
                this.chromaTotemRingMat.color.setHSL(cHue, 0.92, 0.60);
            }
            if (this.chromaTotemRayMat && this.chromaTotemRayMat.color) {
                this.chromaTotemRayMat.color.setHSL((cHue + 0.12) % 1.0, 0.90, 0.62);
            }
        }

        for (let i = 0; i < this.floatingIslets.length; i++) {
            const isl = this.floatingIslets[i];
            isl.group.position.y = isl.baseY + Math.sin(this.time * isl.bobSpeed + isl.phase) * isl.bobAmp;
            isl.group.rotation.y += safeDt * isl.rotSpeed;
        }

        const pulseBounce = this.monsterPulse > 0 ? Math.sin(this.monsterPulse * Math.PI) * 5.5 : 0;
        for (let i = 0; i < this.monsters.length; i++) {
            const m = this.monsters[i];
            const t = this.time * 2.8 + m.phase;
            const baseY = m.baseY || 0;
            if (m.type === 'slime' && m.parts && m.parts.body) {
                const jump = Math.max(0, Math.sin(t * 1.3));
                m.group.position.y = baseY + jump * 10 + pulseBounce;
                const sq = 1.0 + Math.cos(t * 2.6) * 0.18;
                m.parts.body.scale.set(m.size * 1.5 / sq, m.size * 0.8 * sq, m.size * 1.5 / sq);
            } else {
                const sway = Math.sin(t * 0.65) * 10;
                const perpX = -Math.sin(m.lookAng), perpZ = Math.cos(m.lookAng);
                m.group.position.x = m.baseX + perpX * sway;
                m.group.position.z = m.baseZ + perpZ * sway;
                const gy = this.getTerrainHeight(m.group.position.x, m.group.position.z);
                m.group.position.y = gy + (Math.sin(t * 1.6) + 1.0) * 1.0 + pulseBounce;
                m.group.rotation.z = Math.cos(t * 0.8) * 0.05;
                if (m.shadow) m.shadow.position.set(m.group.position.x + 2, gy + 0.35, m.group.position.z + 2);

                if (m.parts && m.parts.armL) {
                    m.parts.armL.rotation.x = Math.sin(t * 1.6) * 0.45;
                    m.parts.armR.rotation.x = -Math.sin(t * 1.6) * 0.45;
                }
                if (m.parts && m.parts.legL && m.parts.legR) {
                    m.parts.legL.rotation.x = -Math.sin(t * 1.6) * 0.28;
                    m.parts.legR.rotation.x = Math.sin(t * 1.6) * 0.28;
                }
                if (m.parts && m.parts.ringPivot) {
                    m.parts.fireRingDisc.rotation.y -= safeDt * 3.2;
                }
                if (m.parts && m.parts.core) {
                    m.parts.core.rotation.x += safeDt * 3.5;
                    m.parts.core.rotation.y += safeDt * 4.5;
                }
            }
        }

        for (let i = 0; i < this.flyers.length; i++) {
            const fl = this.flyers[i];
            fl.angle += fl.speed * safeDt;
            fl.group.position.set(
                Math.cos(fl.angle) * fl.radius,
                28 + Math.sin(this.time * 4.2 + i) * 4.5,
                Math.sin(fl.angle) * fl.radius
            );
            fl.group.rotation.y = -fl.angle;
            if (fl.parts && fl.parts.body) {
                fl.parts.body.rotation.z += safeDt * 9.0;
                fl.parts.wings.rotation.y -= safeDt * 11.0;
            }
        }

        const targetHover = (this.isCubeHovered && !this.isExploding) ? 1.0 : 0.0;
        this.uMenuHover.value += (targetHover - this.uMenuHover.value) * Math.min(1, safeDt * 10.0);

        if (this.boxGroup) {
            this.boxGroup.rotation.x += safeDt * (0.45 + this.uMenuHover.value * 0.55 + this.spinBoost);
            this.boxGroup.rotation.y += safeDt * (0.65 + this.uMenuHover.value * 0.80 + this.spinBoost * 1.4);
            this.boxGroup.position.y = 69 + Math.sin(this.time * 2.2) * 2.8;
            for (let r = 0; r < this.rings.length; r++) {
                const dir = r % 2 === 0 ? 1 : -1;
                this.rings[r].rotation.z += safeDt * (1.2 + r * 0.4 + this.uMenuHover.value * 0.6 + this.spinBoost * 0.5) * dir;
                this.rings[r].rotation.x += safeDt * 0.6 * dir;
            }
            if (this.wireMat) {
                this.wireMat.opacity = 0.82 + this.uMenuHover.value * 0.18;
            }
            const targetCubeScale = 1.0 + this.uMenuHover.value * 0.07;
            const curScale = this.boxGroup.scale.x;
            const nextScale = curScale + (targetCubeScale - curScale) * Math.min(1, safeDt * 9.0);
            this.boxGroup.scale.setScalar(nextScale);
        }

        for (let i = 0; i < this.orbs.length; i++) {
            const o = this.orbs[i];
            o.angle += (o.speed + this.spinBoost * 0.25) * safeDt;
            const x = Math.cos(o.angle) * o.radiusX;
            const z = Math.sin(o.angle) * o.radiusX;
            const y = 69 + Math.sin(o.angle * 2) * o.radiusY + x * o.tilt;
            o.group.position.set(x, y, z);
        }

        if (this.useComposer && this.composer) this.composer.render();
        else this.renderer.render(this.scene, this.camera);
    },

    triggerExplosion() {
        this.isExploding = true;
        this.explosionTime = 0;
        if (this.mainLight) {
            this.mainLight.color.setHex(0xffffff);
            this.mainLight.intensity = 20.0;
        }
    },

    reset() {
        this.isExploding = false;
        this.explosionTime = 0;
        this.spinBoost = 0;
        this.monsterPulse = 0;
        this.isCubeHovered = false;
        this.uMenuHover.value = 0;
        this.parallaxCur.x = 0;
        this.parallaxCur.y = 0;
        if (this.boxGroup) {
            this.boxGroup.scale.set(1, 1, 1);
            this.boxGroup.rotation.set(0, 0, 0);
        }
        if (this.runeMesh) {
            this.runeMesh.rotation.set(0, 0, 0);
            this.runeMesh.position.set(0, 2.42, 0);
            this.runeMesh.scale.set(1, 1, 1);
        }
        if (typeof PcUltraGraphics !== 'undefined' && PcUltraGraphics.uBiomeId) {
            PcUltraGraphics.uBiomeId.value = this.themeCycle;
            if (PcUltraGraphics.uTrauma) PcUltraGraphics.uTrauma.value = 0;
        }
        this.resize();
    },

    dispose() {
        if (!this.initialized) return;
        this.active = false;
        if (this.container) this.container.style.cursor = 'default';

        const protectedGeos = new Set([
            InteractiveGrassSystem.geo,
            TreeCanopySystem.geo,
            window.GLOBAL_TREE_GEO,
            window.GLOBAL_OBELISK_GEO
        ]);
        const protectedMats = new Set([
            InteractiveGrassSystem.mat,
            TreeCanopySystem.mat,
            window.GLOBAL_TREE_MAT
        ]);
        if (typeof PlayerGeometryBuilder !== 'undefined' && PlayerGeometryBuilder.cache) {
            Object.values(PlayerGeometryBuilder.cache).forEach(entry => {
                if (entry) Object.values(entry).forEach(g => { if (g) protectedGeos.add(g); });
            });
        }

        if (this.rimLight && this.rimLight.shadow && this.rimLight.shadow.map) {
            this.rimLight.shadow.map.dispose();
            this.rimLight.shadow.map = null;
        }

        this.disposeComposer();
        this.useComposer = false;

        if (this._ownedTextures && this._ownedTextures.length) {
            const ownedSet = new Set(this._ownedTextures);
            if (typeof Preloader !== 'undefined' && Preloader.textures) {
                Object.values(Preloader.textures).forEach(pt => {
                    if (pt && Array.isArray(pt._clones) && pt._clones.length) {
                        pt._clones = pt._clones.filter(c => !ownedSet.has(c));
                    }
                });
            }
            this._ownedTextures.forEach(t => { if (t && t.dispose) t.dispose(); });
        }
        this._ownedTextures = [];
        this._texCache = {};

        if (this.scene) {
            this.scene.environment = null;
            this.scene.traverse((child) => {
                if (child.isMesh || child.isInstancedMesh || child.isPoints || child.isSprite) {
                    if (child.geometry && !child.geometry._isGlobalCached && !protectedGeos.has(child.geometry) && (typeof SharedGeoSet === 'undefined' || !SharedGeoSet.has(child.geometry))) {
                        child.geometry.dispose();
                    }
                    if (child.material && !child.material._isGlobalCached && !protectedMats.has(child.material) && (typeof SharedMatSet === 'undefined' || !SharedMatSet.has(child.material))) {
                        if (Array.isArray(child.material)) child.material.forEach(m => m.dispose());
                        else child.material.dispose();
                    }
                    if (child.isInstancedMesh && child.dispose) child.dispose();
                }
            });
        }
        this._lastCompW = 0; this._lastCompH = 0; this._lastCompPR = 0;
        this._containerRect = null;
        if (this.renderer) {
            if (typeof PcUltraGraphics !== 'undefined' && PcUltraGraphics.disposeRendererEnvMaps) {
                PcUltraGraphics.disposeRendererEnvMaps(this.renderer);
            }
            if (this.renderer.renderLists && this.renderer.renderLists.dispose) {
                this.renderer.renderLists.dispose();
            }
            this.renderer.dispose();
            if (this.renderer.forceContextLoss) {
                try { this.renderer.forceContextLoss(); } catch (e) {}
            }
            if (this.renderer.domElement && this.renderer.domElement.parentNode) {
                this.renderer.domElement.parentNode.removeChild(this.renderer.domElement);
            }
            this.renderer = null;
        }
        this.isCubeHovered = false;
        this.mouseNDC.x = 0;
        this.mouseNDC.y = 0;
        this.parallaxCur.x = 0;
        this.parallaxCur.y = 0;

        this.scene = null;
        this.camera = null;
        this.worldGroup = null;
        this.altarGroup = null;
        this.altarMat = null;
        this.cliffRockMat = null;
        this.runeMesh = null;
        this.runeOuterMesh = null;
        this.shockRingMesh = null;
        this.shockRingMat = null;
        this.leyLineMat = null;
        this.floatingShardMesh = null;
        this.floatingShards = [];
        this.voidBounceLight = null;
        this.boxCoreGlow = null;
        this.boxMat = null;
        this.obeliskMat = null;
        this.obeliskOrbGlow = null;
        this.groundGrassMat = null;
        this.groundDirtMat = null;
        this.skyDomeMat = null;
        this.voidEnergyMat = null;
        this.mistRingMat = null;
        this.mistRingMesh = null;
        this.rayGroup = null;
        this.rayMat = null;
        this.crystalMat = null;
        this.isletRockMat = null;
        this.isletTopMat = null;
        this.gpuParticles = null;
        this.gpuPartMat = null;
        this.totalGpuParticles = 0;
        this.boxGroup = null;
        this.cubeHitMesh = null;
        this.heroGroup = null;
        this.heroParts = null;
        this.heroShadow = null;
        this.grassInst = null;
        this.totalGrassSpawned = 0;
        this.meshTrees = null;
        this.meshCanopy = null;
        this.meshTreeShadows = null;
        this.menuGrassMat = null;
        this.menuCanopyMat = null;
        this.wireMat = null;
        this.mainLight = null;
        this.heroLight = null;
        this.rimLight = null;
        this.hemiLight = null;
        this.targetColors = null;
        this.monsters = [];
        this.flyers = [];
        this.rings = [];
        this.orbs = [];
        this.floatingIslets = [];
        this.particles = [];
        this.chromaTotem = null;
        this.chromaTotemShadow = null;
        this.chromaTotemRing = null;
        this.chromaTotemRingMat = null;
        this.chromaTotemRayMat = null;
        this.initialized = false;
    }
};
const DeathSceneSystem = {
    scene: null, camera: null, renderer: null, container: null, irisEl: null,
    worldRoot: null, envGroup: null, stageGroup: null,
    boxWireGroup: null, floatingShards: [], floatingShardMesh: null, _ownedTextures: [],
    skyDomeMat: null, voidMat: null, runeFloorMat: null, gpuPartMat: null, gpuParticles: null,
    enemyGroup: null, enemyParts: null, playerGroup: null, playerParts: null,
    playerShadow: null, enemyShadow: null, tombShadow: null,
    attackProjGroup: null,
    tombGroup: null, ghostGroup: null, ghostParts: null, ghostMaterials: [],
    breakPieces: [], shattersTriggered: false, buttonsUnlocked: false,
    hemiLight: null, mainLight: null, rimLight: null, impactLight: null,
    mode: 'fallen', killerInfo: null, activePalette: null,
    time: 0, camAngle: 0.56,
    uDeathTime: { value: 0 },
    camShake: 0, impactFlash: 0, impactSlowTimer: 0, shockAge: -1, burstAge: -1,
    initialized: false, active: false,
    _usesSharedRenderer: false, _rendererAttached: false, _savedRendererState: null,
    _clearColorHex: 0x060b09, _preloaded: false, _preloadedMode: null,
    _transitionTimeout: null, _rafId: null,
    _tmpDummy: new THREE.Object3D(),

    init() {
        this.container = document.getElementById('death-3d-canvas-container');
        if (!this.container || this.initialized) return;

        // Canvas dedicato fullscreen per la transizione iris senza alcun leak o sfarfallio
        if (!document.getElementById('death-iris-canvas')) {
            const canvas = document.createElement('canvas');
            canvas.id = 'death-iris-canvas';
            canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:9998;display:none;';
            document.body.appendChild(canvas);
            this.irisEl = canvas;
        } else {
            this.irisEl = document.getElementById('death-iris-canvas');
        }

        const vp = AppSettings.getViewportSize();
        let w = vp.width;
        let h = vp.height;

        this.scene = new THREE.Scene();
        this.scene.fog = new THREE.Fog(0x060b09, 320, 1180);

        this.camera = new THREE.PerspectiveCamera(46, w / h, 5, 2200);

        // Riusa il contesto WebGL già caldo di Game.renderer: elimina 100% il freeze da creazione contesto + re-upload texture + ricompilazione shader
        if (typeof Game !== 'undefined' && Game.renderer) {
            this.renderer = Game.renderer;
            this._usesSharedRenderer = true;
            this._rendererAttached = false;
        } else {
            this.renderer = new THREE.WebGLRenderer({ alpha: false, antialias: !isTouchDevice, powerPreference: isTouchDevice ? "default" : "high-performance" });
            this.renderer.setClearColor(0x060b09, 1);
            this.renderer.setSize(w, h);
            this.renderer.setPixelRatio(AppSettings.getTargetPixelRatio());
            this.renderer.outputEncoding = THREE.sRGBEncoding;
            this.renderer.autoClear = true;
            this.container.appendChild(this.renderer.domElement);
            this._usesSharedRenderer = false;
            this._rendererAttached = true;
        }

        this.hemiLight = new THREE.HemisphereLight(0xd8f5e0, 0x101c15, 0.92);
        this.scene.add(this.hemiLight);

        this.rimLight = new THREE.DirectionalLight(0xdbeafe, 1.35);
        this.rimLight.position.set(-220, 620, -240);
        this.scene.add(this.rimLight);

        this.mainLight = new THREE.PointLight(0xffffff, 2.2, 950, 1.5);
        this.mainLight.position.set(40, 150, 60);
        this.scene.add(this.mainLight);

        this.impactLight = new THREE.PointLight(0xff2244, 0, 420, 1.6);
        this.impactLight.position.set(0, 24, 20);
        this.scene.add(this.impactLight);

        this.worldRoot = new THREE.Group();
        this.scene.add(this.worldRoot);

        this.envGroup = new THREE.Group();
        this.worldRoot.add(this.envGroup);

        this.stageGroup = new THREE.Group();
        this.worldRoot.add(this.stageGroup);

        this.initialized = true;
    },

    _attachRenderer() {
        if (!this.renderer || !this.container) return;
        if (this._usesSharedRenderer && !this._rendererAttached) {
            const savedClear = new THREE.Color();
            if (this.renderer.getClearColor) this.renderer.getClearColor(savedClear);
            this._savedRendererState = {
                clearColorHex: savedClear.getHex(),
                clearAlpha: this.renderer.getClearAlpha ? this.renderer.getClearAlpha() : 1,
                toneMapping: this.renderer.toneMapping,
                toneMappingExposure: this.renderer.toneMappingExposure,
                shadowEnabled: this.renderer.shadowMap ? this.renderer.shadowMap.enabled : false,
                autoClear: this.renderer.autoClear
            };
            if (this.renderer.domElement && this.renderer.domElement.parentNode !== this.container) {
                this.container.appendChild(this.renderer.domElement);
            }
            this._rendererAttached = true;
        }
        this.renderer.toneMapping = THREE.NoToneMapping;
        this.renderer.toneMappingExposure = 1.0;
        if (this.renderer.shadowMap) this.renderer.shadowMap.enabled = false;
        this.renderer.autoClear = true;
        this.renderer.setClearColor(this._clearColorHex || 0x060b09, 1);
    },

    _detachRenderer() {
        if (!this._usesSharedRenderer || !this._rendererAttached || !this.renderer) return;
        const gameContainer = document.getElementById('game-container');
        if (gameContainer && this.renderer.domElement && this.renderer.domElement.parentNode !== gameContainer) {
            gameContainer.appendChild(this.renderer.domElement);
        }
        if (this._savedRendererState) {
            const s = this._savedRendererState;
            this.renderer.setClearColor(s.clearColorHex, s.clearAlpha);
            this.renderer.toneMapping = s.toneMapping;
            this.renderer.toneMappingExposure = s.toneMappingExposure;
            if (this.renderer.shadowMap) this.renderer.shadowMap.enabled = s.shadowEnabled;
            this.renderer.autoClear = s.autoClear;
            this._savedRendererState = null;
        }
        this._rendererAttached = false;
        if (typeof Game !== 'undefined' && Game.resize) Game.resize();
    },

    _compileForDeathScene(renderer) {
        if (!renderer || !this.scene || !this.camera) return;
        const prevTM = renderer.toneMapping;
        const prevExp = renderer.toneMappingExposure;
        const prevSh = renderer.shadowMap ? renderer.shadowMap.enabled : false;
        try {
            renderer.toneMapping = THREE.NoToneMapping;
            renderer.toneMappingExposure = 1.0;
            if (renderer.shadowMap) renderer.shadowMap.enabled = false;
            renderer.compile(this.scene, this.camera);
        } catch (e) {
        } finally {
            renderer.toneMapping = prevTM;
            renderer.toneMappingExposure = prevExp;
            if (renderer.shadowMap) renderer.shadowMap.enabled = prevSh;
        }
    },

    prewarmShaders(renderer) {
        if (!renderer || this._shadersWarmed) return;
        this._shadersWarmed = true;
        try {
            this.init();
            const pal = this.getScenePalette(0, { type: 'orc' }, 'fallen');
            this.buildEnvironment(pal);
            this._compileForDeathScene(renderer);
            this.clearEnvironment();
        } catch (e) {}
    },

    prepareEnvironment(mode = 'fallen', killerInfo = null) {
        this.init();
        this.clearStageActors();
        this.mode = mode;
        this.killerInfo = killerInfo || { type: 'orc', color: 0x5c4033, size: 18 };
        this.time = 0;
        this.camAngle = (mode === 'fallen') ? 0.56 : 0.72;
        this.shattersTriggered = false;
        this.camShake = 0;
        this.impactFlash = 0;
        this.impactSlowTimer = 0;
        this.shockAge = -1;
        this.burstAge = -1;

        const themeIdx = (typeof Game !== 'undefined' && (Game.currentThemeIndex === 0 || Game.currentThemeIndex === 1 || Game.currentThemeIndex === 2))
            ? Game.currentThemeIndex
            : 0;
        this.activePalette = this.getScenePalette(themeIdx, this.killerInfo, mode);
        this.buildEnvironment(this.activePalette);
        this._preloaded = false;
        this._preloadedMode = mode;
    },

    prepareStageActors() {
        if (!this.initialized || !this.stageGroup) return;
        this.setButtonsLocked(false);
        if (this.mode === 'fallen') {
            this.setupFallenScene();
        } else {
            this.setupRipScene();
        }
        this._preloaded = true;
    },

    playDeathTransition(onClosedCallback, preloadInfo = null) {
        this.init();
        if (this._transitionTimeout) clearTimeout(this._transitionTimeout);
        if (this._rafId) cancelAnimationFrame(this._rafId);
        this._preloaded = false;
        this._preloadedMode = null;

        const canvas = this.irisEl;
        if (!canvas) {
            if (onClosedCallback) onClosedCallback();
            return;
        }

        const ctx = canvas.getContext('2d');
        if (!ctx) {
            if (onClosedCallback) onClosedCallback();
            return;
        }

        const vp = AppSettings.getViewportSize();
        const w = vp.width;
        const h = vp.height;
        const irisScale = 0.5;
        canvas.width = Math.max(1, Math.round(w * irisScale));
        canvas.height = Math.max(1, Math.round(h * irisScale));
        ctx.setTransform(irisScale, 0, 0, irisScale, 0, 0);
        canvas.style.transition = 'none';
        canvas.style.opacity = '1';
        canvas.style.display = 'block';

        let cx = w / 2;
        let cy = h / 2;
        try {
            if (Game && Game.player && Game.camera && typeof Game.toScreenPosition === 'function') {
                const sPos = Game.toScreenPosition(Game.player.x, 0, Game.player.y);
                if (sPos && Number.isFinite(sPos.x) && Number.isFinite(sPos.y)) {
                    cx = Math.max(0, Math.min(w, sPos.x));
                    cy = Math.max(0, Math.min(h, sPos.y));
                }
            }
        } catch (err) {
            cx = w / 2;
            cy = h / 2;
        }

        const maxRadius = Math.hypot(Math.max(cx, w - cx), Math.max(cy, h - cy)) * 1.05;
        const duration = 1350;
        const startTime = performance.now();
        let prepStage = preloadInfo ? 0 : 3;

        const renderFrame = (now) => {
            const elapsed = now - startTime;
            const p = Math.min(1.0, elapsed / duration);

            // Costruzione progressiva durante la chiusura iris: zero picchi sul frame finale
            if (prepStage === 0 && p >= 0.08) {
                prepStage = 1;
                this.prepareEnvironment(preloadInfo.mode, preloadInfo.killerInfo);
            } else if (prepStage === 1 && p >= 0.42) {
                prepStage = 2;
                this.prepareStageActors();
            } else if (prepStage === 2 && p >= 0.78) {
                prepStage = 3;
                this._compileForDeathScene(this.renderer);
            }

            const ease = p < 0.5
                ? 4 * p * p * p
                : 1 - Math.pow(-2 * p + 2, 3) / 2;
            const radius = Math.max(0, maxRadius * (1 - ease));

            ctx.clearRect(0, 0, w, h);
            ctx.globalCompositeOperation = 'source-over';
            ctx.fillStyle = '#000000';
            ctx.fillRect(0, 0, w, h);

            if (radius > 0.5) {

                ctx.globalCompositeOperation = 'destination-out';
                const feather = Math.min(68, Math.max(22, radius * 0.42));
                const grad = ctx.createRadialGradient(cx, cy, Math.max(0, radius - feather), cx, cy, radius);
                grad.addColorStop(0, 'rgba(0, 0, 0, 1)');
                grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
                ctx.fillStyle = grad;
                ctx.beginPath();
                ctx.arc(cx, cy, radius, 0, Math.PI * 2);
                ctx.fill();
            }

            if (p < 1.0) {
                this._rafId = requestAnimationFrame(renderFrame);
            } else {

                ctx.globalCompositeOperation = 'source-over';
                ctx.fillStyle = '#000000';
                ctx.fillRect(0, 0, w, h);

                if (onClosedCallback) onClosedCallback();

                if (this.active) this.update(0.016);

                canvas.style.transition = 'opacity 0.48s ease-out';
                canvas.style.opacity = '0';
                this._transitionTimeout = setTimeout(() => {
                    canvas.style.display = 'none';
                    ctx.clearRect(0, 0, w, h);
                }, 480);
            }
        };

        this._rafId = requestAnimationFrame(renderFrame);
    },

    setButtonsLocked(locked) {
        this.buttonsUnlocked = !locked;
        const panel = document.getElementById('death-action-console') || document.querySelector('#deathScreen .glass-panel');
        if (!panel) return;
        panel.style.pointerEvents = locked ? 'none' : 'auto';
        panel.style.opacity = locked ? '0.45' : '1';
        panel.style.filter = locked ? 'grayscale(0.35)' : 'none';
        panel.style.transition = 'opacity 0.25s ease';
    },

    clearStageActors() {
        if (!this.stageGroup) return;
        const cachedPlayerGeos = new Set();
        if (typeof PlayerGeometryBuilder !== 'undefined' && PlayerGeometryBuilder.cache) {
            Object.values(PlayerGeometryBuilder.cache).forEach(entry => {
                if (entry) Object.values(entry).forEach(g => { if (g) cachedPlayerGeos.add(g); });
            });
        }
        const disposedGeos = new Set();
        const disposedMats = new Set();
        this.stageGroup.traverse(c => {
            if (c.isMesh || c.isSprite || c.isPoints || c.isLineSegments) {
                if (c.geometry && !disposedGeos.has(c.geometry) && !c.geometry._isGlobalCached && !cachedPlayerGeos.has(c.geometry) && (typeof SharedGeoSet === 'undefined' || !SharedGeoSet.has(c.geometry))) {
                    disposedGeos.add(c.geometry);
                    c.geometry.dispose();
                }
                if (c.material) {
                    const mats = Array.isArray(c.material) ? c.material : [c.material];
                    for (let i = 0; i < mats.length; i++) {
                        const m = mats[i];
                        if (m && !disposedMats.has(m) && !m._isGlobalCached && (typeof SharedMatSet === 'undefined' || !SharedMatSet.has(m))) {
                            disposedMats.add(m);
                            if (m.dispose) m.dispose();
                        }
                    }
                }
                if (c.isInstancedMesh && c.dispose) c.dispose();
            }
        });
        for (let i = this.stageGroup.children.length - 1; i >= 0; i--) {
            this.stageGroup.remove(this.stageGroup.children[i]);
        }
        this.enemyGroup = null; this.enemyParts = null;
        this.playerGroup = null; this.playerParts = null;
        this.playerShadow = null; this.enemyShadow = null; this.tombShadow = null;
        this.attackProjGroup = null;
        this.tombGroup = null; this.ghostGroup = null; this.ghostParts = null;
        this.ghostMaterials = [];
        this.breakPieces = [];
    },

    getScenePalette(themeIdx, killerInfo, mode) {
        const idx = (themeIdx === 1 || themeIdx === 2) ? themeIdx : 0;
        const bases = [
            {
                themeIdx: 0, suffix: '',
                bg: 0x060b09, skyTop: 0x04070e, skyHorizon: 0x13261d,
                voidDeep: 0x0b1d17, voidGlow: 0x2dd4bf,
                dirt: 0x7d8a74, grass: 0x87ab75, rock: 0x52614d,
                crackGlow: 0x22ff66, partA: 0x4ade80, partB: 0xfde047,
                hemiSky: 0xd8f5e0, hemiGround: 0x101c15, rimCol: 0x99f6e4
            },
            {
                themeIdx: 1, suffix: '_lava',
                bg: 0x110506, skyTop: 0x090205, skyHorizon: 0x350d0c,
                voidDeep: 0x220708, voidGlow: 0xff4422,
                dirt: 0x7e6359, grass: 0x965848, rock: 0x543c37,
                crackGlow: 0xff5518, partA: 0xff6622, partB: 0xffcc44,
                hemiSky: 0xffd9be, hemiGround: 0x220c08, rimCol: 0xff9966
            },
            {
                themeIdx: 2, suffix: '_ice',
                bg: 0x060d19, skyTop: 0x030816, skyHorizon: 0x0f2d52,
                voidDeep: 0x091c36, voidGlow: 0x38bdf8,
                dirt: 0x6483a0, grass: 0x739ec0, rock: 0x4a6885,
                crackGlow: 0x38bdf8, partA: 0xd8f3ff, partB: 0x38bdf8,
                hemiSky: 0xd6eeff, hemiGround: 0x0f2035, rimCol: 0x7dd3fc
            }
        ];
        const pal = Object.assign({}, bases[idx]);
        const k = killerInfo || {};
        const rawType = k.type || 'orc';
        let accent = 0xff2244;
        let particleMode = idx * 1.0;

        if (mode === 'rip') {
            accent = 0x93c5fd;
            particleMode = 3.0;
            pal.partA = 0x93c5fd;
            pal.partB = 0xc084fc;
            pal.skyHorizon = new THREE.Color(pal.skyHorizon).lerp(new THREE.Color(0x1e1b4b), 0.42).getHex();
            pal.voidGlow = new THREE.Color(pal.voidGlow).lerp(new THREE.Color(0x818cf8), 0.45).getHex();
        } else {
            if (k.isPursuer) accent = 0xff1133;
            else if (k.isGolden) accent = 0xfbbf24;
            else if (rawType === 'boss') {
                const elem = k.bossElement || 'red';
                accent = elem === 'blue' ? 0x00ccff : (elem === 'green' ? 0x22ff55 : 0xff3311);
            } else if (rawType === 'mage' || rawType === 'crystal' || rawType === 'crystal_trap' || rawType === 'dark_prophet') {
                accent = 0xc084fc;
            } else if (rawType === 'pyromancer' || rawType === 'fire_demon') {
                accent = 0xff5500;
            }
        }
        pal.accent = accent;
        pal.particleMode = particleMode;
        return pal;
    },

    cloneBiomeTexture(key, rx = 1, ry = 1) {
        const src = (typeof Preloader !== 'undefined' && Preloader.textures && Preloader.textures[key])
            ? Preloader.textures[key]
            : CHAR_GRUNGE_TEX;
        const cloned = src.clone();
        cloned.wrapS = THREE.RepeatWrapping;
        cloned.wrapT = THREE.RepeatWrapping;
        cloned.encoding = THREE.sRGBEncoding;
        cloned.repeat.set(rx, ry);
        cloned.needsUpdate = true;
        this._ownedTextures.push(cloned);
        return cloned;
    },

    clearEnvironment() {
        if (this.envGroup) {
            this.envGroup.traverse(c => {
                if (c.isMesh || c.isSprite || c.isPoints || c.isLineSegments) {
                    if (c.geometry && !c.geometry._isGlobalCached && (typeof SharedGeoSet === 'undefined' || !SharedGeoSet.has(c.geometry))) {
                        c.geometry.dispose();
                    }
                    if (c.material && !c.material._isGlobalCached && (typeof SharedMatSet === 'undefined' || !SharedMatSet.has(c.material))) {
                        if (Array.isArray(c.material)) c.material.forEach(m => m.dispose());
                        else c.material.dispose();
                    }
                    if (c.isInstancedMesh && c.dispose) c.dispose();
                }
            });
            for (let i = this.envGroup.children.length - 1; i >= 0; i--) {
                this.envGroup.remove(this.envGroup.children[i]);
            }
        }
        if (this._ownedTextures && this._ownedTextures.length > 0) {
            for (let i = 0; i < this._ownedTextures.length; i++) {
                if (this._ownedTextures[i] && this._ownedTextures[i].dispose) this._ownedTextures[i].dispose();
            }
            this._ownedTextures.length = 0;
        }
        this.boxWireGroup = null;
        this.floatingShards = [];
        this.floatingShardMesh = null;
        this.skyDomeMat = null;
        this.voidMat = null;
        this.runeFloorMat = null;
        this.gpuPartMat = null;
        this.gpuParticles = null;
    },

    buildEnvironment(pal) {
        if (!this.envGroup || !this.scene || !this.renderer) return;
        this.clearEnvironment();

        this.scene.fog.color.setHex(pal.bg);
        this._clearColorHex = pal.bg;
        if (!this._usesSharedRenderer || this._rendererAttached) {
            this.renderer.setClearColor(pal.bg, 1);
        }
        if (this.hemiLight) {
            this.hemiLight.color.setHex(pal.hemiSky);
            this.hemiLight.groundColor.setHex(pal.hemiGround);
        }
        if (this.rimLight) this.rimLight.color.setHex(pal.rimCol);
        if (this.impactLight) {
            this.impactLight.color.setHex(pal.accent);
            this.impactLight.intensity = 0;
        }

        // IDEA 3A: Sky-dome atmosferico reattivo al bioma e al killer (1 draw call)
        this.skyDomeMat = new THREE.ShaderMaterial({
            uniforms: {
                uTime: this.uDeathTime,
                uSkyTop: { value: new THREE.Color(pal.skyTop) },
                uSkyHorizon: { value: new THREE.Color(pal.skyHorizon) },
                uAccent: { value: new THREE.Color(pal.accent) }
            },
            vertexShader: `
                varying vec3 vDir;
                void main() {
                    vDir = normalize(position);
                    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
                }
            `,
            fragmentShader: `
                uniform float uTime;
                uniform vec3 uSkyTop;
                uniform vec3 uSkyHorizon;
                uniform vec3 uAccent;
                varying vec3 vDir;
                void main() {
                    float h = smoothstep(-0.12, 0.52, vDir.y);
                    vec3 col = mix(uSkyHorizon, uSkyTop, h);
                    float band = exp(-abs(vDir.y - 0.03) * 8.5) * (0.20 + 0.06 * sin(uTime * 0.9));
                    col += mix(uSkyHorizon, uAccent, 0.25) * band;
                    if (vDir.y > 0.03) {
                        vec2 sUv = vec2(atan(vDir.z, vDir.x) * 24.0, vDir.y * 48.0);
                        vec2 cid = floor(sUv);
                        vec2 f = fract(sUv) - 0.5;
                        float rnd = fract(sin(dot(cid, vec2(127.1, 311.7))) * 43758.5453);
                        if (rnd > 0.972) {
                            float star = smoothstep(0.28, 0.0, length(f)) * (0.55 + 0.45 * sin(uTime * 2.1 + rnd * 36.0));
                            col += mix(vec3(0.82, 0.90, 1.0), uAccent, 0.22) * star * smoothstep(0.03, 0.34, vDir.y);
                        }
                    }
                    gl_FragColor = vec4(col, 1.0);
                }
            `,
            side: THREE.BackSide,
            depthWrite: false,
            fog: false
        });
        this.skyDomeMat.customProgramCacheKey = () => 'death_skydome_v1';
        const skyDome = new THREE.Mesh(new THREE.SphereGeometry(960, 20, 12), this.skyDomeMat);
        skyDome.renderOrder = -10;
        this.envGroup.add(skyDome);

        // IDEA 3B: Mare d'abisso arcano sotto la piattaforma frammentata
        this.voidMat = new THREE.ShaderMaterial({
            uniforms: {
                uTime: this.uDeathTime,
                uShock: { value: 0.0 },
                uVoidDeep: { value: new THREE.Color(pal.voidDeep) },
                uVoidGlow: { value: new THREE.Color(pal.voidGlow) },
                uAccent: { value: new THREE.Color(pal.accent) }
            },
            vertexShader: `
                varying vec2 vXZ;
                void main() {
                    vec4 wp = modelMatrix * vec4(position, 1.0);
                    vXZ = wp.xz;
                    gl_Position = projectionMatrix * viewMatrix * wp;
                }
            `,
            fragmentShader: `
                uniform float uTime;
                uniform float uShock;
                uniform vec3 uVoidDeep;
                uniform vec3 uVoidGlow;
                uniform vec3 uAccent;
                varying vec2 vXZ;
                void main() {
                    float r = length(vXZ);
                    float ang = atan(vXZ.y, vXZ.x);
                    float edgeJag = sin(ang * 7.0) * 5.0 + cos(ang * 11.0 - 0.9) * 3.2 + sin(ang * 17.0 + 0.5) * 1.6;
                    float distFromEdge = r - (118.0 + edgeJag);
                    float voidMask = smoothstep(-10.0, 14.0, distFromEdge);
                    float horizonFade = 1.0 - smoothstep(310.0, 680.0, r);

                    vec2 vp = vXZ * 0.011;
                    float t = uTime * 0.50;
                    float sw1 = sin(ang * 5.0 - r * 0.042 + t * 2.0 + sin(r * 0.024 - t) * 1.6);
                    float sw2 = cos(ang * 8.0 + r * 0.030 - t * 1.6 + cos(ang * 3.0 + t) * 1.4);
                    float nField = sin(vp.x * 3.4 + t + cos(vp.y * 3.0 - t * 0.8) * 1.5) * cos(vp.y * 3.6 - t + sin(vp.x * 2.8 + t) * 1.4);

                    float nebula = clamp(0.5 + 0.28 * sw1 + 0.22 * nField, 0.0, 1.0);
                    float vRaw = clamp(1.0 - abs(sw1 * 0.55 + sw2 * 0.45), 0.0, 1.0);
                    float veins = vRaw * vRaw * vRaw;
                    float rimAura = exp(-max(0.0, distFromEdge) * 0.025) * smoothstep(-6.0, 8.0, distFromEdge);

                    vec3 glowTint = mix(uVoidGlow, uAccent, 0.32 + uShock * 0.45);
                    vec3 col = mix(uVoidDeep * 0.24, uVoidDeep * 1.35, smoothstep(0.18, 0.78, nebula));
                    col = mix(col, glowTint * 0.95, clamp(veins * 0.75 + rimAura * 0.62, 0.0, 1.0));
                    col += mix(glowTint, vec3(1.0), 0.35) * (veins * veins * (0.35 + 0.65 * rimAura) + rimAura * (0.35 + uShock * 0.55));
                    gl_FragColor = vec4(col, voidMask * horizonFade);
                }
            `,
            transparent: true,
            depthWrite: false,
            side: THREE.DoubleSide
        });
        this.voidMat.customProgramCacheKey = () => 'death_void_v1';
        const voidPlane = new THREE.Mesh(new THREE.PlaneGeometry(1500, 1500).rotateX(-Math.PI / 2), this.voidMat);
        voidPlane.position.y = -24;
        voidPlane.renderOrder = -2;
        this.envGroup.add(voidPlane);

        // IDEA 3C: "La Scatola" — doppio cubo wireframe arcano attorno alla piattaforma
        this.boxWireGroup = new THREE.Group();
        this.boxWireGroup.position.set(0, 26, 0);
        this.boxWireGroup.rotation.set(0.16, 0.42, 0.10);

        const outerBoxTmpGeo = new THREE.BoxGeometry(360, 360, 360);
        const outerBoxEdges = new THREE.EdgesGeometry(outerBoxTmpGeo);
        outerBoxTmpGeo.dispose();
        const outerBoxMat = new THREE.LineBasicMaterial({
            color: pal.accent, transparent: true, opacity: 0.21, blending: THREE.AdditiveBlending, depthWrite: false
        });
        const outerBox = new THREE.LineSegments(outerBoxEdges, outerBoxMat);

        const innerBoxTmpGeo = new THREE.BoxGeometry(270, 270, 270);
        const innerBoxEdges = new THREE.EdgesGeometry(innerBoxTmpGeo);
        innerBoxTmpGeo.dispose();
        const innerBoxMat = new THREE.LineBasicMaterial({
            color: pal.voidGlow, transparent: true, opacity: 0.13, blending: THREE.AdditiveBlending, depthWrite: false
        });
        const innerBox = new THREE.LineSegments(innerBoxEdges, innerBoxMat);
        innerBox.rotation.set(0.32, 0.68, 0.22);

        this.boxWireGroup.add(outerBox, innerBox);
        this.boxWireGroup.userData.inner = innerBox;
        this.envGroup.add(this.boxWireGroup);

        // IDEA 1A: Piattaforma / frammento d'arena scolpito nel bioma corrente
        const ISLAND_RAD = 128;
        const edgeJag = (ang) => Math.sin(ang * 7.0) * 5.0 + Math.cos(ang * 11.0 - 0.9) * 3.2 + Math.sin(ang * 17.0 + 0.5) * 1.6;
        const RINGS = 4;
        const SEGS = 40;
        const positions = [0, 0, 0];
        const uvs = [0.5, 0.5];
        const uvRepeat = 4.6;

        for (let rIdx = 1; rIdx <= RINGS; rIdx++) {
            const frac = rIdx / RINGS;
            const edgeWeight = Math.pow(frac, 1.45);
            for (let sIdx = 0; sIdx < SEGS; sIdx++) {
                const ang = (sIdx / SEGS) * Math.PI * 2;
                const dist = frac * ISLAND_RAD + edgeJag(ang) * edgeWeight;
                const vx = Math.cos(ang) * dist;
                const vz = Math.sin(ang) * dist;
                const vy = frac > 0.72 ? -((frac - 0.72) / 0.28) * 1.8 : 0.0;
                positions.push(vx, vy, vz);
                uvs.push((vx / (ISLAND_RAD * 2)) * uvRepeat + 0.5, (vz / (ISLAND_RAD * 2)) * uvRepeat + 0.5);
            }
        }
        const indices = [];
        for (let sIdx = 0; sIdx < SEGS; sIdx++) {
            const nextS = (sIdx + 1) % SEGS;
            indices.push(0, 1 + nextS, 1 + sIdx);
        }
        for (let rIdx = 1; rIdx < RINGS; rIdx++) {
            const rowA = 1 + (rIdx - 1) * SEGS;
            const rowB = 1 + rIdx * SEGS;
            for (let sIdx = 0; sIdx < SEGS; sIdx++) {
                const nextS = (sIdx + 1) % SEGS;
                const a0 = rowA + sIdx, a1 = rowA + nextS;
                const b0 = rowB + sIdx, b1 = rowB + nextS;
                indices.push(a0, a1, b1, a0, b1, b0);
            }
        }
        const topGeo = new THREE.BufferGeometry();
        topGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        topGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
        topGeo.setIndex(indices);
        topGeo.computeVertexNormals();

        const dirtMat = new THREE.MeshLambertMaterial({
            color: pal.dirt, map: this.cloneBiomeTexture('dirt' + pal.suffix, 1, 1)
        });
        const topMesh = new THREE.Mesh(topGeo, dirtMat);
        topMesh.position.y = 0;
        this.envGroup.add(topMesh);

        // Strato organico superiore (erba / basalto / neve brinata del bioma)
        const grassMat = new THREE.MeshLambertMaterial({
            color: pal.grass,
            map: this.cloneBiomeTexture('grass' + pal.suffix, 3.6, 3.6),
            alphaMap: (typeof GLOBAL_ALPHA_TEX !== 'undefined') ? GLOBAL_ALPHA_TEX : null,
            transparent: true, depthWrite: false, alphaTest: 0.03
        });
        const grassMesh = new THREE.Mesh(new THREE.PlaneGeometry(235, 235).rotateX(-Math.PI / 2), grassMat);
        grassMesh.position.y = 0.18;
        this.envGroup.add(grassMesh);

        // Scogliera rocciosa perimetrale con ombreggiatura verso l'abisso
        const cliffGeo = new THREE.CylinderGeometry(ISLAND_RAD + 1.5, ISLAND_RAD * 0.58, 44, SEGS, 4, true);
        cliffGeo.translate(0, -22.2, 0);
        const cPos = cliffGeo.attributes.position;
        const cUv = cliffGeo.attributes.uv;
        const cCols = new Float32Array(cPos.count * 3);
        for (let i = 0; i < cPos.count; i++) {
            const vx = cPos.getX(i), vy = cPos.getY(i), vz = cPos.getZ(i);
            const ang = Math.atan2(vz, vx);
            const rad = Math.hypot(vx, vz);
            const depthRatio = Math.min(1.0, Math.abs(vy) / 44.0);
            const jag = edgeJag(ang) + Math.sin(ang * 19.0 + vy * 0.15) * (1.2 + depthRatio * 4.2);
            const finalRad = rad + jag;
            cPos.setXYZ(i, Math.cos(ang) * finalRad, vy + Math.sin(ang * 9.0) * 1.4 * depthRatio, Math.sin(ang) * finalRad);
            cUv.setXY(i, cUv.getX(i) * 9.0, cUv.getY(i) * 1.4);
            const shade = 1.0 - depthRatio * 0.78;
            cCols[i * 3] = shade; cCols[i * 3 + 1] = shade; cCols[i * 3 + 2] = shade;
        }
        cliffGeo.setAttribute('color', new THREE.BufferAttribute(cCols, 3));
        cPos.needsUpdate = true;
        cUv.needsUpdate = true;
        cliffGeo.computeVertexNormals();

        const rockMat = new THREE.MeshLambertMaterial({
            color: pal.rock,
            map: this.cloneBiomeTexture('rock' + pal.suffix, 1, 1),
            vertexColors: true
        });
        const cliffMesh = new THREE.Mesh(cliffGeo, rockMat);
        this.envGroup.add(cliffMesh);

        // IDEA 1B: Cerchio runico incrinato sul pavimento + onda d'urto all'impatto
        const runeTex = (typeof Preloader !== 'undefined' && Preloader.textures && Preloader.textures.runeCircle)
            ? Preloader.textures.runeCircle
            : RUNE_TEX;
        this.runeFloorMat = new THREE.ShaderMaterial({
            uniforms: {
                uRuneTex: { value: runeTex },
                uTime: this.uDeathTime,
                uBaseColor: { value: new THREE.Color(pal.crackGlow) },
                uImpactColor: { value: new THREE.Color(pal.accent) },
                uShockAge: { value: -1.0 },
                uImpactGlow: { value: 0.0 }
            },
            vertexShader: `
                varying vec2 vUv;
                void main() {
                    vUv = uv;
                    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
                }
            `,
            fragmentShader: `
                uniform sampler2D uRuneTex;
                uniform float uTime;
                uniform vec3 uBaseColor;
                uniform vec3 uImpactColor;
                uniform float uShockAge;
                uniform float uImpactGlow;
                varying vec2 vUv;
                void main() {
                    vec2 p = vUv - vec2(0.5);
                    float dist = length(p);
                    float rimMask = 1.0 - smoothstep(0.38, 0.49, dist);

                    float ang = uTime * 0.14;
                    float cs = cos(ang), sn = sin(ang);
                    vec2 rUv = vec2(p.x * cs - p.y * sn, p.x * sn + p.y * cs) * 1.22 + vec2(0.5);
                    float inBox = step(0.0, rUv.x) * step(rUv.x, 1.0) * step(0.0, rUv.y) * step(rUv.y, 1.0);
                    vec4 runeSample = texture2D(uRuneTex, clamp(rUv, 0.0, 1.0));
                    float runeLum = dot(runeSample.rgb, vec3(0.3333)) * runeSample.a * inBox;

                    // Crepe radiali dal punto d'impatto (z = +26 => p.y = -0.148)
                    vec2 ip = p - vec2(0.0, -0.148);
                    float iDist = length(ip);
                    float iAng = atan(ip.y, ip.x);
                    float cw1 = abs(sin(iAng * 5.0 + iDist * 18.0 + sin(iAng * 11.0) * 0.45));
                    float cw2 = abs(cos(iAng * 8.0 - iDist * 14.0 + 0.8));
                    float crackLines = (1.0 - smoothstep(0.0, 0.11, cw1)) * 0.75 + (1.0 - smoothstep(0.0, 0.08, cw2)) * 0.55;
                    float crackMask = crackLines * (1.0 - smoothstep(0.08, 0.38, iDist)) * smoothstep(0.01, 0.05, iDist);

                    float shock = 0.0;
                    if (uShockAge >= 0.0 && uShockAge < 0.95) {
                        float prog = uShockAge / 0.95;
                        float waveR = 0.03 + prog * 0.44;
                        float ring = 1.0 - smoothstep(0.0, 0.045, abs(iDist - waveR));
                        shock = ring * (1.0 - prog) * 1.15;
                    }

                    float pulse = 0.74 + 0.26 * sin(uTime * 2.2);
                    vec3 col = uBaseColor * (runeLum * 0.52 * pulse * rimMask);
                    col += mix(uBaseColor, uImpactColor, 0.68) * (crackMask * (0.20 + 0.95 * uImpactGlow));
                    col += mix(uImpactColor, vec3(1.0), 0.38) * shock;
                    float alpha = clamp(runeLum * 0.56 * rimMask + crackMask * (0.24 + 0.76 * uImpactGlow) + shock * 0.88, 0.0, 0.95);
                    gl_FragColor = vec4(col, alpha);
                }
            `,
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending
        });
        this.runeFloorMat.customProgramCacheKey = () => 'death_runefloor_v1';
        const runeFloor = new THREE.Mesh(new THREE.PlaneGeometry(176, 176).rotateX(-Math.PI / 2), this.runeFloorMat);
        runeFloor.position.y = 0.42;
        runeFloor.renderOrder = 1;
        this.envGroup.add(runeFloor);

        // IDEA 1C: Pilastri spezzati, massi perimetrali, cristalli elementali e frammenti fluttuanti (InstancedMesh)
        const pillarMat = new THREE.MeshLambertMaterial({
            color: pal.rock,
            map: this.cloneBiomeTexture('rock' + pal.suffix, 1, 1.6)
        });
        const pillarCount = 7;
        const pillarMesh = new THREE.InstancedMesh(SharedGeo.box, pillarMat, pillarCount);
        const pDummy = new THREE.Object3D();
        for (let i = 0; i < pillarCount; i++) {
            const ang = (i / pillarCount) * Math.PI * 2 + 0.38;
            const rad = 98 + (i % 3) * 7;
            const h = 14 + (i % 4) * 5.2;
            pDummy.position.set(Math.cos(ang) * rad, h * 0.46 - 1.5, Math.sin(ang) * rad);
            pDummy.rotation.set(((i % 3) - 1) * 0.09, -ang + i * 0.4, ((i % 2) - 0.5) * 0.12);
            pDummy.scale.set(9.5 + (i % 2) * 2.5, h, 9.5 + ((i + 1) % 2) * 2.5);
            pDummy.updateMatrix();
            pillarMesh.setMatrixAt(i, pDummy.matrix);
        }
        pillarMesh.instanceMatrix.needsUpdate = true;
        this.envGroup.add(pillarMesh);

        const rubbleCount = 18;
        const rubbleMesh = new THREE.InstancedMesh(SharedGeo.rockDebris, pillarMat, rubbleCount);
        for (let i = 0; i < rubbleCount; i++) {
            const ang = (i / rubbleCount) * Math.PI * 2 + (i % 2) * 0.14;
            const rad = 88 + (i % 5) * 7.5;
            const sc = 2.6 + (i % 4) * 1.15;
            pDummy.position.set(Math.cos(ang) * rad, sc * 0.55 - 0.8, Math.sin(ang) * rad);
            pDummy.rotation.set(i * 0.7, i * 1.3, i * 0.4);
            pDummy.scale.set(sc * 1.25, sc * 0.75, sc);
            pDummy.updateMatrix();
            rubbleMesh.setMatrixAt(i, pDummy.matrix);
        }
        rubbleMesh.instanceMatrix.needsUpdate = true;
        this.envGroup.add(rubbleMesh);

        const crystalGeo = new THREE.ConeGeometry(2.8, 12, 5);
        const crystalMat = new THREE.MeshLambertMaterial({
            color: pal.crackGlow, emissive: pal.crackGlow, emissiveIntensity: 0.95
        });
        const crystalCount = 8;
        const crystalMesh = new THREE.InstancedMesh(crystalGeo, crystalMat, crystalCount);
        for (let i = 0; i < crystalCount; i++) {
            const ang = (i / crystalCount) * Math.PI * 2 + 0.15;
            const rad = 90 + (i % 3) * 8;
            const sc = 0.75 + (i % 3) * 0.25;
            pDummy.position.set(Math.cos(ang) * rad, sc * 4.2, Math.sin(ang) * rad);
            pDummy.rotation.set(((i % 3) - 1) * 0.22, i * 1.1, ((i % 2) - 0.5) * 0.24);
            pDummy.scale.setScalar(sc);
            pDummy.updateMatrix();
            crystalMesh.setMatrixAt(i, pDummy.matrix);
        }
        crystalMesh.instanceMatrix.needsUpdate = true;
        this.envGroup.add(crystalMesh);

        const shardCount = 6;
        this.floatingShards = [];
        this.floatingShardMesh = new THREE.InstancedMesh(SharedGeo.rockDebris, pillarMat, shardCount);
        for (let i = 0; i < shardCount; i++) {
            const ang = (i / shardCount) * Math.PI * 2 + 0.45;
            const rad = 152 + (i % 3) * 20;
            const baseY = -6 + (i % 3) * 14;
            const sc = 3.2 + (i % 3) * 1.3;
            this.floatingShards.push({
                x: Math.cos(ang) * rad, baseY, z: Math.sin(ang) * rad,
                scale: sc, phase: i * 1.15, speed: 0.7 + (i % 2) * 0.35
            });
            pDummy.position.set(Math.cos(ang) * rad, baseY, Math.sin(ang) * rad);
            pDummy.rotation.set(i * 0.5, i * 1.1, i * 0.3);
            pDummy.scale.set(sc * 1.15, sc * 1.45, sc);
            pDummy.updateMatrix();
            this.floatingShardMesh.setMatrixAt(i, pDummy.matrix);
        }
        this.floatingShardMesh.instanceMatrix.needsUpdate = true;
        this.envGroup.add(this.floatingShardMesh);

        // IDEA 5: Particelle GPU in 1 sola draw call (ambiente bioma/RIP + esplosione scintille all'impatto)
        const count = AppSettings.isLow ? 40 : (isTouchDevice ? 84 : 140);
        const ambientCount = Math.floor(count * 0.72);
        const pos = new Float32Array(count * 3);
        const meta = new Float32Array(count * 3);
        for (let i = 0; i < count; i++) {
            if (i < ambientCount) {
                const ang = Math.random() * Math.PI * 2;
                const rad = MathUtils.randomRange(22, 172);
                pos[i * 3] = Math.cos(ang) * rad;
                pos[i * 3 + 1] = Math.random();
                pos[i * 3 + 2] = Math.sin(ang) * rad;
                meta[i * 3] = Math.random() * Math.PI * 2;
                meta[i * 3 + 1] = MathUtils.randomRange(0.07, 0.16);
                meta[i * 3 + 2] = 0.0;
            } else {
                const ang = Math.random() * Math.PI * 2;
                const spd = MathUtils.randomRange(55, 150);
                pos[i * 3] = Math.cos(ang) * spd;
                pos[i * 3 + 1] = MathUtils.randomRange(65, 175);
                pos[i * 3 + 2] = Math.sin(ang) * spd;
                meta[i * 3] = Math.random() * Math.PI * 2;
                meta[i * 3 + 1] = MathUtils.randomRange(0.7, 1.3);
                meta[i * 3 + 2] = 1.0;
            }
        }
        const pGeo = new THREE.BufferGeometry();
        pGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        pGeo.setAttribute('aMeta', new THREE.BufferAttribute(meta, 3));

        this.gpuPartMat = new THREE.ShaderMaterial({
            uniforms: {
                uTime: this.uDeathTime,
                uBurstAge: { value: -1.0 },
                uParticleMode: { value: pal.particleMode },
                uSizeScale: { value: (isTouchDevice ? 950.0 : 1250.0) * AppSettings.getTargetPixelRatio() },
                uColorA: { value: new THREE.Color(pal.partA) },
                uColorB: { value: new THREE.Color(pal.partB) },
                uBurstColor: { value: new THREE.Color(pal.accent) }
            },
            vertexShader: `
                attribute vec3 aMeta;
                uniform float uTime;
                uniform float uBurstAge;
                uniform float uParticleMode;
                uniform float uSizeScale;
                varying float vAlpha;
                varying float vMix;
                varying float vIsBurst;
                void main() {
                    vIsBurst = aMeta.z;
                    vMix = fract(aMeta.x * 0.3183);
                    if (aMeta.z > 0.5) {
                        if (uBurstAge < 0.0 || uBurstAge > 1.35) {
                            gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
                            gl_PointSize = 0.0;
                            vAlpha = 0.0;
                            return;
                        }
                        float tB = uBurstAge * aMeta.y;
                        vec3 bPos = vec3(0.0, 14.0, 24.0) + position * tB + vec3(0.0, -140.0 * tB * tB, 0.0);
                        bPos.y = max(2.0, bPos.y);
                        vec4 mvB = modelViewMatrix * vec4(bPos, 1.0);
                        gl_Position = projectionMatrix * mvB;
                        vAlpha = 1.0 - smoothstep(0.45, 1.35, uBurstAge);
                        gl_PointSize = clamp((uSizeScale * 1.15) / max(60.0, -mvB.z), 2.5, 14.0);
                        return;
                    }

                    float life = fract(position.y + uTime * aMeta.y);
                    float isSnow = step(1.5, uParticleMode) * (1.0 - step(2.5, uParticleMode));
                    float yPos = mix(mix(2.0, 125.0, life), mix(145.0, 2.0, life), isSnow);
                    float driftA = uTime * mix(0.14, 0.06, isSnow) + aMeta.x;
                    float ca = cos(driftA * 0.35), sa = sin(driftA * 0.35);
                    vec2 rxz = vec2(position.x * ca - position.z * sa, position.x * sa + position.z * ca);
                    rxz += vec2(sin(uTime * 1.3 + aMeta.x), cos(uTime * 1.1 + aMeta.x)) * mix(9.0, 14.0, isSnow);

                    vec4 mvPos = modelViewMatrix * vec4(rxz.x, yPos, rxz.y, 1.0);
                    gl_Position = projectionMatrix * mvPos;
                    float fadeLife = smoothstep(0.0, 0.18, life) * (1.0 - smoothstep(0.72, 1.0, life));
                    float twinkle = 0.68 + 0.32 * sin(uTime * 3.0 + aMeta.x * 2.5);
                    vAlpha = fadeLife * twinkle * 0.84;
                    gl_PointSize = clamp((uSizeScale * 0.72) / max(60.0, -mvPos.z), 2.0, 11.0);
                }
            `,
            fragmentShader: `
                uniform vec3 uColorA;
                uniform vec3 uColorB;
                uniform vec3 uBurstColor;
                varying float vAlpha;
                varying float vMix;
                varying float vIsBurst;
                void main() {
                    if (vAlpha <= 0.005) discard;
                    vec2 uv = gl_PointCoord - vec2(0.5);
                    float d = length(uv);
                    if (d > 0.5) discard;
                    float g = 1.0 - d * 2.0;
                    float glow = g * g;
                    vec3 baseCol = mix(uColorA, uColorB, vMix);
                    vec3 col = mix(baseCol, mix(uBurstColor, vec3(1.0), glow * 0.5), vIsBurst);
                    gl_FragColor = vec4(col, glow * vAlpha);
                }
            `,
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending
        });
        this.gpuPartMat.customProgramCacheKey = () => 'death_gpupart_v1';
        this.gpuParticles = new THREE.Points(pGeo, this.gpuPartMat);
        this.gpuParticles.frustumCulled = false;
        this.gpuParticles.renderOrder = 4;
        this.envGroup.add(this.gpuParticles);
    },

    // Rimuove sprite 2D (che creano aloni piatti sul pavimento) e abilita il DoubleSide senza mutare i materiali condivisi globali
    prepareModelForReflection(root) {
        if (!root) return;
        const spritesToRemove = [];
        const clonedShared = new Map();
        const toDoubleSide = (m) => {
            if (!m || m.side === THREE.DoubleSide) return m;
            const isShared = !!(m._isGlobalCached || (typeof SharedMatSet !== 'undefined' && SharedMatSet.has(m)));
            if (!isShared) {
                m.side = THREE.DoubleSide;
                return m;
            }
            if (clonedShared.has(m)) return clonedShared.get(m);
            const cm = m.clone();
            cm._isGlobalCached = false;
            cm.side = THREE.DoubleSide;
            clonedShared.set(m, cm);
            return cm;
        };
        root.traverse(c => {
            if (c.isSprite) {
                spritesToRemove.push(c);
            } else if (c.isMesh && c.material) {
                if (c.name === 'auraMesh' || c.material.map === GLOW_TEX) {
                    c.visible = false;
                }
                if (Array.isArray(c.material)) {
                    c.material = c.material.map(toDoubleSide);
                } else {
                    c.material = toDoubleSide(c.material);
                }
            }
        });
        for (let i = 0; i < spritesToRemove.length; i++) {
            if (spritesToRemove[i].parent) spritesToRemove[i].parent.remove(spritesToRemove[i]);
        }
    },

    start(mode = 'fallen', killerInfo = null) {
        this.init();
        if (!this._preloaded || this._preloadedMode !== mode) {
            this.prepareEnvironment(mode, killerInfo);
            this.prepareStageActors();
        }
        this._preloaded = false;
        this._attachRenderer();
        this.resize();
        this.active = true;
    },

    stop() {
        this.active = false;
        this._preloaded = false;
        this._preloadedMode = null;
        if (this._transitionTimeout) {
            clearTimeout(this._transitionTimeout);
            this._transitionTimeout = null;
        }
        if (this._rafId) {
            cancelAnimationFrame(this._rafId);
            this._rafId = null;
        }
        if (this.irisEl) {
            this.irisEl.style.transition = 'none';
            this.irisEl.style.opacity = '0';
            this.irisEl.style.display = 'none';
            const ctx = this.irisEl.getContext ? this.irisEl.getContext('2d') : null;
            if (ctx) {
                ctx.setTransform(1, 0, 0, 1, 0, 0);
                ctx.clearRect(0, 0, this.irisEl.width || window.innerWidth, this.irisEl.height || window.innerHeight);
            }
        }
        this.clearStageActors();
        this.clearEnvironment();
        if (this._usesSharedRenderer) {
            this._detachRenderer();
        } else if (this.renderer) {
            if (this.renderer.renderLists && this.renderer.renderLists.dispose) {
                this.renderer.renderLists.dispose();
            }
            this.renderer.dispose();
            if (this.renderer.forceContextLoss) {
                try { this.renderer.forceContextLoss(); } catch (e) {}
            }
            if (this.renderer.domElement && this.renderer.domElement.parentNode) {
                this.renderer.domElement.parentNode.removeChild(this.renderer.domElement);
            }
            this.renderer = null;
            this.scene = null;
            this.camera = null;
            this.worldRoot = null;
            this.envGroup = null;
            this.stageGroup = null;
            this.hemiLight = null;
            this.mainLight = null;
            this.rimLight = null;
            this.impactLight = null;
            this.initialized = false;
        }
        this.activePalette = null;
        this.setButtonsLocked(false);
    },

    setupFallenScene() {
        const k = this.killerInfo;
        const rawType = k.type || 'orc';
        const eType = (rawType === 'hazard' || rawType === 'pit' || rawType === 'crystal_trap') ? 'crystal' : rawType;
        this.mainLight.color.setHex(0xffe4e6);
        this.mainLight.intensity = 2.4;

        const skin = SkinSystem.getCurrentSkin();
        const bodyMat = new THREE.MeshStandardMaterial({ color: skin.colors.body, roughness: 0.65, metalness: 0.15, map: getSkinTexture(skin.id), side: THREE.DoubleSide });
        const gemMat = new THREE.MeshPhongMaterial({ color: 0xffdd33, emissive: 0xffdd33, emissiveIntensity: 1.2, side: THREE.DoubleSide });
        this.playerParts = ModelFactory.buildPlayer(bodyMat, gemMat);
        this.playerGroup = this.playerParts.group;
        applySkinMaterials(this.playerParts, skin);
        if (this.playerParts.auraMesh) this.playerParts.auraMesh.visible = false;
        this.prepareModelForReflection(this.playerGroup);

        this.playerGroup.position.set(0, 0, 26);
        this.playerGroup.rotation.y = Math.PI;
        this.stageGroup.add(this.playerGroup);

        const contactShadowMat = new THREE.MeshBasicMaterial({
            map: BLOB_SHADOW_TEX, color: 0x04060b, transparent: true, opacity: 0.72, depthWrite: false
        });
        this.playerShadow = new THREE.Mesh(new THREE.PlaneGeometry(34, 34).rotateX(-Math.PI / 2), contactShadowMat);
        this.playerShadow.position.set(0, 0.30, 26);
        this.playerShadow.renderOrder = 2;
        this.stageGroup.add(this.playerShadow);

        this.buildBreakablePlayerPieces(skin, bodyMat, gemMat);

        let baseSize = k.size || 16;
        if (eType === 'boss') baseSize = 28;
        else if (eType === 'golem') baseSize = 20;
        else if (eType === 'orc') baseSize = 18;

        let eColor = k.color || 0x5c4033;
        const activeSkinId = (typeof SkinSystem !== 'undefined' && SkinSystem.selectedId) ? SkinSystem.selectedId : 'dark_mage';
        const eTex = (eType === 'pursuer' && typeof getSkinTexture === 'function')
            ? getSkinTexture(activeSkinId)
            : getEnemyTexture(eType, k.bossElement || 'red');
        const isCustEnemyTex = !!(eTex && eTex._isCustomAtlas);
        const eMatColor = (eType === 'pursuer' || k.isPursuer) ? 0x1e0e28 : (isCustEnemyTex ? 0xffffff : eColor);
        let eMat = applyCharacterShader(new THREE.MeshLambertMaterial({ color: eMatColor, map: eTex, side: THREE.DoubleSide }), 0.75);
        if (eType === 'crystal') {
            eMat = new THREE.MeshLambertMaterial({ color: isCustEnemyTex ? 0xffffff : 0x110018, emissive: isCustEnemyTex ? 0xffffff : eColor, emissiveMap: isCustEnemyTex ? eTex : null, emissiveIntensity: isCustEnemyTex ? 0.35 : 0.85, map: eTex, side: THREE.DoubleSide });
        } else if (eType === 'slime' || eType === 'slime_mini') {
            eMat = new THREE.MeshLambertMaterial({ color: eMatColor, emissive: isCustEnemyTex ? 0x000000 : eColor, emissiveIntensity: isCustEnemyTex ? 0.0 : 0.3, map: eTex, transparent: true, opacity: 0.9, side: THREE.DoubleSide });
        } else if (k.isPursuer || eType === 'pursuer') {
            eMat = applyCharacterShader(new THREE.MeshLambertMaterial({ color: 0x1e0e28, emissive: 0x7a0822, emissiveIntensity: 1.0, map: eTex, side: THREE.DoubleSide }), 0.75);
        } else if (k.isGolden) {
            eMat = new THREE.MeshLambertMaterial({ color: 0xffd700, emissive: 0xffaa00, emissiveIntensity: 1.1, map: eTex, side: THREE.DoubleSide });
        } else if (k.isMegaElite) {
            eMat = new THREE.MeshLambertMaterial({ color: eMatColor, emissive: 0x77001a, emissiveIntensity: 1.15, map: eTex, side: THREE.DoubleSide });
            baseSize *= 1.22;
        }

        const builtEnemy = ModelFactory.buildEnemy(eType, baseSize, eMat, eType === 'boss' ? { bossElement: k.bossElement || 'red' } : null);
        this.enemyGroup = builtEnemy.group;
        this.enemyParts = builtEnemy.parts;
        this.prepareModelForReflection(this.enemyGroup);
        this.enemyGroup.position.set(0, 0, -38);
        this.enemyGroup.rotation.y = 0;
        this.stageGroup.add(this.enemyGroup);

        const eShScale = Math.max(32, baseSize * 2.15);
        this.enemyShadow = new THREE.Mesh(new THREE.PlaneGeometry(eShScale, eShScale).rotateX(-Math.PI / 2), contactShadowMat);
        this.enemyShadow.position.set(0, 0.30, -38);
        this.enemyShadow.renderOrder = 2;
        this.stageGroup.add(this.enemyShadow);

        // 3. EFFETTO / PROIETTILE 3D COERENTE CON IL TIPO DI NEMICO (Solo mesh 3D pulite per il riflesso)
        const isRanged = (eType === 'skeleton_archer' || eType === 'mage' || eType === 'pyromancer' || eType === 'fire_demon' || eType === 'ring_walker' || eType === 'dark_prophet' || eType === 'trapper' || eType === 'crystal');
        this.killerEnemyType = eType;
        this.killerBossElement = k.bossElement || 'red';
        this.killerIsRanged = isRanged;
        this.killerBaseSize = baseSize;
        this.attackProjGroup = null;

        if (eType === 'skeleton_archer') {
            this.attackProjGroup = new THREE.Group();
            const shaft = new THREE.Mesh(
                new THREE.CylinderGeometry(0.75, 0.75, 22, 6).rotateX(Math.PI / 2),
                new THREE.MeshBasicMaterial({ color: 0xe2e8f0, side: THREE.DoubleSide })
            );
            const tip = new THREE.Mesh(
                new THREE.ConeGeometry(2.6, 8, 6).rotateX(Math.PI / 2),
                new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide })
            );
            tip.position.z = 12;
            const fletch = new THREE.Mesh(
                new THREE.BoxGeometry(4.8, 0.5, 5.5),
                new THREE.MeshBasicMaterial({ color: 0xf87171, side: THREE.DoubleSide })
            );
            fletch.position.z = -9.5;
            this.attackProjGroup.add(shaft, tip, fletch);
            if (this.enemyParts) {
                if (this.enemyParts.nockedArrow) this.enemyParts.nockedArrow.visible = true;
                if (this.enemyParts.releaseArrow) this.enemyParts.releaseArrow.visible = false;
            }
        } else if (eType === 'mage' || eType === 'dark_prophet') {
            this.attackProjGroup = new THREE.Group();
            const isProphet = (eType === 'dark_prophet');
            const coreCol = isProphet ? 0xff5500 : 0x38bdf8;
            const ringCol = isProphet ? 0xfb7185 : 0xc084fc;
            const core = new THREE.Mesh(SharedGeo.energyOrb, new THREE.MeshBasicMaterial({ color: coreCol, side: THREE.DoubleSide }));
            core.scale.setScalar(6.8);
            const ring = new THREE.Mesh(
                new THREE.TorusGeometry(9.5, 1.3, 6, 18),
                new THREE.MeshBasicMaterial({ color: ringCol, transparent: true, opacity: 0.88, side: THREE.DoubleSide })
            );
            ring.rotation.x = Math.PI * 0.35;
            this.attackProjGroup.add(core, ring);
            this.attackProjGroup.userData.ring = ring;
        } else if (eType === 'pyromancer') {
            this.attackProjGroup = new THREE.Group();
            const makeFlameCone = (rad, len, col, op) => {
                const g = new THREE.ConeGeometry(rad, len, 10, 1, true);
                g.translate(0, len * 0.5, 0);
                g.rotateX(Math.PI / 2);
                return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: op, side: THREE.DoubleSide, depthWrite: false }));
            };
            const outer = makeFlameCone(12.5, 56, 0xff2200, 0.50);
            const mid = makeFlameCone(8.2, 50, 0xff8800, 0.72);
            const inner = makeFlameCone(4.4, 42, 0xffee55, 0.90);
            this.attackProjGroup.add(outer, mid, inner);
            this.attackProjGroup.userData.cones = [outer, mid, inner];
        } else if (eType === 'fire_demon') {
            this.attackProjGroup = new THREE.Group();
            const core = new THREE.Mesh(SharedGeo.energyOrb, new THREE.MeshBasicMaterial({ color: 0xffcc22, side: THREE.DoubleSide }));
            core.scale.setScalar(9.0);
            const shell = new THREE.Mesh(
                new THREE.IcosahedronGeometry(11.5, 1),
                new THREE.MeshBasicMaterial({ color: 0xff3300, wireframe: true, transparent: true, opacity: 0.85, side: THREE.DoubleSide })
            );
            this.attackProjGroup.add(core, shell);
            this.attackProjGroup.userData.shell = shell;
        } else if (eType === 'ring_walker') {
            this.attackProjGroup = new THREE.Group();
            const outerRing = new THREE.Mesh(
                new THREE.TorusGeometry(14.5, 2.2, 8, 24).rotateX(Math.PI / 2),
                new THREE.MeshBasicMaterial({ color: 0xff4400, side: THREE.DoubleSide })
            );
            const innerRing = new THREE.Mesh(
                new THREE.TorusGeometry(11.0, 1.3, 6, 20).rotateX(Math.PI / 2),
                new THREE.MeshBasicMaterial({ color: 0xffe066, side: THREE.DoubleSide })
            );
            this.attackProjGroup.add(outerRing, innerRing);
        } else if (eType === 'trapper') {
            this.attackProjGroup = new THREE.Group();
            const cageRing = new THREE.Mesh(
                new THREE.TorusGeometry(22, 1.4, 8, 28).rotateX(Math.PI / 2),
                new THREE.MeshBasicMaterial({ color: 0x00e5ff, transparent: true, opacity: 0.9, side: THREE.DoubleSide })
            );
            cageRing.position.y = 2.5;
            const topRing = cageRing.clone();
            topRing.position.y = 32;
            this.attackProjGroup.add(cageRing, topRing);
            const barMat = new THREE.MeshBasicMaterial({ color: 0x67e8f9, transparent: true, opacity: 0.78, side: THREE.DoubleSide });
            const barGeo = new THREE.CylinderGeometry(0.9, 0.9, 31, 6);
            for (let b = 0; b < 6; b++) {
                const a = (Math.PI * 2 / 6) * b;
                const bar = new THREE.Mesh(barGeo, barMat);
                bar.position.set(Math.cos(a) * 21.5, 17, Math.sin(a) * 21.5);
                this.attackProjGroup.add(bar);
            }
        } else if (eType === 'golem') {
            this.attackProjGroup = new THREE.Group();
            const waveRing = new THREE.Mesh(
                new THREE.TorusGeometry(14, 2.2, 6, 28).rotateX(Math.PI / 2),
                new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.88, side: THREE.DoubleSide })
            );
            waveRing.position.y = 2.0;
            this.attackProjGroup.add(waveRing);
        } else if (eType === 'crystal') {
            this.attackProjGroup = new THREE.Group();
            const lance = new THREE.Mesh(
                new THREE.ConeGeometry(4.2, 26, 6).rotateX(Math.PI / 2),
                new THREE.MeshBasicMaterial({ color: 0xd946ef, side: THREE.DoubleSide })
            );
            const halo = new THREE.Mesh(
                new THREE.TorusGeometry(7.2, 1.1, 6, 16),
                new THREE.MeshBasicMaterial({ color: 0xf0abfc, side: THREE.DoubleSide })
            );
            this.attackProjGroup.add(lance, halo);
            this.attackProjGroup.userData.halo = halo;
        } else if (eType === 'boss') {
            this.attackProjGroup = new THREE.Group();
            const bElem = this.killerBossElement;
            if (bElem === 'green') {
                const darts = [];
                const dartGeo = new THREE.ConeGeometry(3.2, 18, 6).rotateX(Math.PI / 2);
                const dartMat = new THREE.MeshBasicMaterial({ color: 0x4ade80, side: THREE.DoubleSide });
                for (let d = 0; d < 3; d++) {
                    const m = new THREE.Mesh(dartGeo, dartMat);
                    this.attackProjGroup.add(m);
                    darts.push(m);
                }
                this.attackProjGroup.userData.darts = darts;
            } else if (bElem === 'blue') {
                const spear = new THREE.Mesh(
                    new THREE.ConeGeometry(5.5, 34, 6).rotateX(Math.PI / 2),
                    new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide })
                );
                const halo = new THREE.Mesh(
                    new THREE.TorusGeometry(11.0, 1.5, 6, 18),
                    new THREE.MeshBasicMaterial({ color: 0xe0f2fe, side: THREE.DoubleSide })
                );
                this.attackProjGroup.add(spear, halo);
                this.attackProjGroup.userData.halo = halo;
            } else {
                const orb = new THREE.Mesh(SharedGeo.energyOrb, new THREE.MeshBasicMaterial({ color: 0xff5500, side: THREE.DoubleSide }));
                orb.scale.setScalar(11.5);
                const ring = new THREE.Mesh(
                    new THREE.TorusGeometry(16, 2.2, 8, 24).rotateX(Math.PI / 2),
                    new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.88, side: THREE.DoubleSide })
                );
                this.attackProjGroup.add(orb, ring);
                this.attackProjGroup.userData.ring = ring;
            }
        }

        if (this.attackProjGroup) {
            this.attackProjGroup.visible = false;
            this.stageGroup.add(this.attackProjGroup);
        }
    },

    buildBreakablePlayerPieces(skin, bodyMat, gemMat) {
        const geos = PlayerGeometryBuilder.getGeometries(skin.id);
        const headMat = this.playerParts.head.material;
        const scarfMat = this.playerParts.scarf.material;
        const staffMat = this.playerParts.staff.material;
        const starterHat = isStarterHatSkin(skin.id);

        const pBody = new THREE.Mesh(geos.body, bodyMat);
        if (geos.accent) {
            const acc = new THREE.Mesh(geos.accent, gemMat);
            pBody.add(acc);
        }

        const pHead = new THREE.Mesh(geos.head, headMat);
        let pHat = null;
        let hatCenter = null;
        if (geos.headAccent) {
            if (starterHat) {
                hatCenter = PlayerGeometryBuilder.getCenterOffset(geos.headAccent);
                pHat = new THREE.Group();
                const hatMesh = new THREE.Mesh(geos.headAccent, bodyMat);
                hatMesh.position.set(-hatCenter.x, -hatCenter.y, -hatCenter.z);
                pHat.add(hatMesh);
                if (geos.hatBand) {
                    const bandMesh = new THREE.Mesh(geos.hatBand, scarfMat);
                    bandMesh.position.set(-hatCenter.x, -hatCenter.y, -hatCenter.z);
                    pHat.add(bandMesh);
                }
            } else {
                const headAccMat = (this.playerParts && this.playerParts.headAccentMesh) ? this.playerParts.headAccentMesh.material : gemMat;
                const hAcc = new THREE.Mesh(geos.headAccent, headAccMat);
                pHead.add(hAcc);
                if (geos.hatBand) {
                    const bandMesh = new THREE.Mesh(geos.hatBand, scarfMat);
                    pHead.add(bandMesh);
                }
            }
        }

        const pScarf = new THREE.Mesh(geos.scarf, scarfMat);

        const pWeapon = new THREE.Group();
        const sMesh = new THREE.Mesh(geos.staff, staffMat);
        const gemData = PlayerGeometryBuilder.getCenteredPart(geos.gem);
        const haloData = PlayerGeometryBuilder.getCenteredPart(geos.halo);
        const gMesh = new THREE.Mesh(gemData.geo, gemMat);
        const hMesh = new THREE.Mesh(haloData.geo, gemMat);
        let gemOff = PlayerGeometryBuilder.getWeaponGemOffset(skin.id);
        gMesh.position.set(gemData.offset.x, gemOff.y + gemData.offset.y, gemOff.z + gemData.offset.z);
        hMesh.position.set(haloData.offset.x, gemOff.y + haloData.offset.y, gemOff.z + haloData.offset.z);
        pWeapon.add(sMesh, gMesh, hMesh);

        const rawList = [
            { mesh: pBody,   ox: 0,   oy: 12, oz: 0,  floorY: 3.5 },
            { mesh: pHead,   ox: 0,   oy: 29, oz: 0,  floorY: 5.5 },
            { mesh: pScarf,  ox: 0,   oy: 24, oz: 0,  floorY: 2.5 },
            { mesh: pWeapon, ox: -12, oy: 16, oz: -8, floorY: 3.0 }
        ];
        if (pHat && hatCenter) {
            rawList.push({ mesh: pHat, ox: -hatCenter.x, oy: 29 + hatCenter.y, oz: -hatCenter.z, floorY: 4.5, isHat: true });
        }

        this.breakPieces = [];
        for (let i = 0; i < rawList.length; i++) {
            const item = rawList[i];
            this.prepareModelForReflection(item.mesh);
            item.mesh.visible = false;
            this.stageGroup.add(item.mesh);
            this.breakPieces.push({
                mesh: item.mesh,
                ox: item.ox, oy: item.oy, oz: item.oz,
                floorY: item.floorY,
                isHat: !!item.isHat,
                vx: 0, vy: 0, vz: 0,
                rx: 0, ry: 0, rz: 0,
                resting: false
            });
        }
    },

    triggerPlayerBreak() {
        this.shattersTriggered = true;
        if (this.playerGroup) this.playerGroup.visible = false;
        if (this.playerShadow) this.playerShadow.visible = false;
        if (this.attackProjGroup) this.attackProjGroup.visible = false;

        this.camShake = (typeof AppSettings === 'undefined' || AppSettings.screenShake !== false) ? 1.0 : 0.0;
        this.impactFlash = 1.0;
        this.impactSlowTimer = 0.42;
        this.shockAge = 0.0;
        this.burstAge = 0.0;
        if (this.impactLight) this.impactLight.intensity = 5.2;

        const baseZ = this.playerGroup ? this.playerGroup.position.z : 26;
        const dirAngles = [0.0, -0.45, 0.52, -0.95, 0.88];

        for (let i = 0; i < this.breakPieces.length; i++) {
            const p = this.breakPieces[i];
            p.resting = false;
            p.mesh.visible = true;
            p.mesh.position.set(p.ox, p.oy, baseZ + p.oz);
            p.mesh.rotation.set(0, Math.PI, 0);

            const spreadAng = dirAngles[i % dirAngles.length] + MathUtils.randomRange(-0.18, 0.18);
            const horizSpd = MathUtils.randomRange(38, 78);
            p.vx = Math.sin(spreadAng) * horizSpd;
            p.vz = Math.cos(spreadAng) * horizSpd + MathUtils.randomRange(30, 62);
            p.vy = p.isHat ? MathUtils.randomRange(175, 245) : MathUtils.randomRange(130, 210);

            p.rx = MathUtils.randomRange(-4.5, 4.5);
            p.ry = MathUtils.randomRange(-3.5, 3.5);
            p.rz = MathUtils.randomRange(-4.5, 4.5);
        }

        if (typeof AudioEngine !== 'undefined') AudioEngine.playHit('player');
        if (typeof Haptics !== 'undefined') Haptics.vibrate([30, 20, 40]);
    },

    setupRipScene() {
        this.mainLight.color.setHex(0xe0e7ff);
        this.mainLight.intensity = 2.4;

        // 1. TOMBA 3D RIMAPPATA UV CON TEXTURE DEDICATA 256x256 (tombstone.png)
        this.tombGroup = new THREE.Group();
        this.tombGroup.scale.setScalar(1.26);

        const tombTex = (typeof Preloader !== 'undefined' && Preloader.textures && Preloader.textures.tombstone)
            ? Preloader.textures.tombstone
            : CHAR_GRUNGE_TEX;

        const tombMat = new THREE.MeshStandardMaterial({
            color: 0xffffff,
            roughness: 0.78,
            metalness: 0.16,
            map: tombTex,
            bumpMap: tombTex,
            bumpScale: 0.34,
            side: THREE.DoubleSide
        });
        const runeCrossMat = new THREE.MeshBasicMaterial({
            color: 0xe0f2fe,
            transparent: true,
            opacity: 0.92,
            side: THREE.DoubleSide
        });
        this._tombCrossMat = runeCrossMat;

        const remapBoxToAtlas = (w, h, d, u0, u1, v0, v1) => {
            const g = new THREE.BoxGeometry(w, h, d);
            const uv = g.attributes.uv;
            for (let i = 0; i < uv.count; i++) {
                const u = uv.getX(i);
                const v = uv.getY(i);
                uv.setXY(i, u0 + u * (u1 - u0), v0 + v * (v1 - v0));
            }
            uv.needsUpdate = true;
            return g;
        };

        const createRemappedSteleGeo = () => {
            const shape = new THREE.Shape();
            shape.moveTo(-10.5, 0);
            shape.lineTo(10.5, 0);
            shape.lineTo(10.5, 24);
            shape.absarc(0, 24, 10.5, 0, Math.PI, false);
            shape.lineTo(-10.5, 0);

            const g = new THREE.ExtrudeGeometry(shape, {
                depth: 6.4,
                bevelEnabled: true,
                bevelThickness: 0.55,
                bevelSize: 0.50,
                bevelSegments: 2,
                curveSegments: 22
            });
            g.translate(0, 0, -3.2);
            g.computeVertexNormals();

            const pos = g.attributes.position;
            const norm = g.attributes.normal;
            const uv = g.attributes.uv;
            for (let i = 0; i < pos.count; i++) {
                const px = pos.getX(i);
                const py = pos.getY(i);
                const pz = pos.getZ(i);
                const nz = norm.getZ(i);
                const ty = Math.max(0, Math.min(1, (py + 0.5) / 35.5));
                if (nz > 0.38) {
                    // Q1: Fronte lapide ad arco con incisione R.I.P e sede croce runica
                    const tx = Math.max(0, Math.min(1, (px + 11.0) / 22.0));
                    uv.setXY(i, 0.025 + tx * 0.450, 0.405 + ty * 0.565);
                } else if (nz < -0.38) {
                    // Q2: Retro in blocchi di pietra incisa
                    const tx = Math.max(0, Math.min(1, (11.0 - px) / 22.0));
                    uv.setXY(i, 0.520 + tx * 0.460, 0.400 + ty * 0.570);
                } else {
                    // Q2: Fianchi e ghiera superiore dell'arco
                    const tz = Math.max(0, Math.min(1, (pz + 3.75) / 7.5));
                    uv.setXY(i, 0.520 + tz * 0.440, 0.400 + ty * 0.560);
                }
            }
            uv.needsUpdate = true;
            return g;
        };

        // Basamento a 2 gradini (Q4: blocchi di granito scalpellato)
        const step1 = new THREE.Mesh(remapBoxToAtlas(36, 4.5, 24, 0.515, 0.985, 0.015, 0.365), tombMat);
        step1.position.y = 2.25;
        const step2 = new THREE.Mesh(remapBoxToAtlas(28, 4.5, 17, 0.515, 0.985, 0.015, 0.365), tombMat);
        step2.position.y = 6.75;

        // Monolite lapide ad arco unificato e smussato (Q1 fronte + Q2 retro/fianchi)
        const stele = new THREE.Mesh(createRemappedSteleGeo(), tombMat);
        stele.position.set(0, 9.0, 0);

        // Pilastri laterali scanalati con fasce e rivetti (Q3) + capitelli
        const pilGeo = remapBoxToAtlas(3.2, 24.4, 8.2, 0.015, 0.485, 0.015, 0.365);
        const pilL = new THREE.Mesh(pilGeo, tombMat);
        pilL.position.set(-11.2, 21.2, 0);
        const pilR = new THREE.Mesh(pilGeo.clone(), tombMat);
        pilR.position.set(11.2, 21.2, 0);

        const capGeo = remapBoxToAtlas(4.0, 1.8, 9.0, 0.020, 0.480, 0.305, 0.365);
        const capL = new THREE.Mesh(capGeo, tombMat);
        capL.position.set(-11.2, 34.1, 0);
        const capR = new THREE.Mesh(capGeo.clone(), tombMat);
        capR.position.set(11.2, 34.1, 0);

        // Croce spettrale incastonata nella sede runica frontale della lapide
        const crossV = new THREE.Mesh(SharedGeo.box, runeCrossMat);
        crossV.scale.set(1.85, 11.2, 0.9); crossV.position.set(0, 30.6, 3.55);
        const crossH = new THREE.Mesh(SharedGeo.box, runeCrossMat);
        crossH.scale.set(7.4, 1.85, 0.9); crossH.position.set(0, 32.7, 3.55);

        this.tombGroup.add(step1, step2, stele, pilL, pilR, capL, capR, crossV, crossH);
        this.stageGroup.add(this.tombGroup);

        const tombShadowMat = new THREE.MeshBasicMaterial({
            map: BLOB_SHADOW_TEX, color: 0x04060b, transparent: true, opacity: 0.74, depthWrite: false
        });
        this.tombShadow = new THREE.Mesh(new THREE.PlaneGeometry(68, 50).rotateX(-Math.PI / 2), tombShadowMat);
        this.tombShadow.position.set(0, 0.30, 0);
        this.tombShadow.renderOrder = 2;
        this.stageGroup.add(this.tombShadow);

        const skin = SkinSystem.getCurrentSkin();
        const starterHat = isStarterHatSkin(skin.id);
        const bodyHex = starterHat ? 0x3b1561 : skin.colors.body;
        const scarfHex = starterHat ? 0xdc2626 : skin.colors.scarf;
        const ghostTint = new THREE.Color(0x93c5fd);
        const cBody = new THREE.Color(bodyHex).lerp(ghostTint, 0.45);
        const cHead = new THREE.Color(skin.colors.head).lerp(new THREE.Color(0xe0f2fe), 0.55);
        const cScarf = new THREE.Color(scarfHex).lerp(new THREE.Color(0xc084fc), 0.35);
        const cStaff = new THREE.Color(skin.colors.staff).lerp(ghostTint, 0.45);

        const gBodyMat = new THREE.MeshPhongMaterial({
            color: cBody, emissive: cBody, emissiveIntensity: 0.55,
            transparent: true, opacity: 0.0, shininess: 80, side: THREE.DoubleSide
        });
        const gGemMat = new THREE.MeshBasicMaterial({
            color: 0xe0f2fe, transparent: true, opacity: 0.0, side: THREE.DoubleSide
        });
        const gHeadMat = new THREE.MeshPhongMaterial({
            color: cHead, emissive: cHead, emissiveIntensity: 0.6,
            transparent: true, opacity: 0.0, side: THREE.DoubleSide
        });
        const gScarfMat = new THREE.MeshPhongMaterial({
            color: cScarf, emissive: cScarf, emissiveIntensity: 0.65,
            transparent: true, opacity: 0.0, side: THREE.DoubleSide
        });
        const gStaffMat = new THREE.MeshPhongMaterial({
            color: cStaff, emissive: cStaff, emissiveIntensity: 0.5,
            transparent: true, opacity: 0.0, side: THREE.DoubleSide
        });

        this.ghostParts = ModelFactory.buildPlayer(gBodyMat, gGemMat);
        this.ghostGroup = this.ghostParts.group;
        const _disposeOldGhostMat = (m) => {
            if (m && m !== gBodyMat && m !== gGemMat && !m._isGlobalCached && (typeof SharedMatSet === 'undefined' || !SharedMatSet.has(m))) {
                m.dispose();
            }
        };
        const _oldHeadMat = this.ghostParts.head ? this.ghostParts.head.material : null;
        const _oldScarfMat = this.ghostParts.scarf ? this.ghostParts.scarf.material : null;
        const _oldStaffMat = this.ghostParts.staff ? this.ghostParts.staff.material : null;
        this.ghostParts.head.material = gHeadMat;
        this.ghostParts.scarf.material = gScarfMat;
        if (this.ghostParts.hatBandMesh) this.ghostParts.hatBandMesh.material = gScarfMat;
        if (this.ghostParts.staff) this.ghostParts.staff.material = gStaffMat;
        if (this.ghostParts.headAccentMesh) {
            this.ghostParts.headAccentMesh.material = starterHat ? gBodyMat : gGemMat;
        }
        _disposeOldGhostMat(_oldHeadMat);
        _disposeOldGhostMat(_oldScarfMat);
        _disposeOldGhostMat(_oldStaffMat);
        if (this.ghostParts.auraMesh) this.ghostParts.auraMesh.visible = false;

        const tailGeo = new THREE.ConeGeometry(8.5, 15, 8);
        tailGeo.rotateX(Math.PI);
        const ghostTail = new THREE.Mesh(tailGeo, gBodyMat);
        ghostTail.position.set(0, -5, 0);
        this.ghostParts.ghostTail = ghostTail;
        this.ghostGroup.add(ghostTail);

        const eyeMat = new THREE.MeshBasicMaterial({ color: 0x00ffff, transparent: true, opacity: 0.0, side: THREE.DoubleSide });
        const eyeL = new THREE.Mesh(SharedGeo.sphere, eyeMat);
        eyeL.scale.set(1.2, 1.5, 0.9); eyeL.position.set(-2.0, 0.5, 5.4);
        const eyeR = new THREE.Mesh(SharedGeo.sphere, eyeMat);
        eyeR.scale.set(1.2, 1.5, 0.9); eyeR.position.set(2.0, 0.5, 5.4);
        this.ghostParts.head.add(eyeL, eyeR);

        this.ghostMaterials = [
            { mat: gBodyMat, maxOp: 0.76 },
            { mat: gGemMat,  maxOp: 0.92 },
            { mat: gHeadMat, maxOp: 0.85 },
            { mat: gScarfMat, maxOp: 0.85 },
            { mat: gStaffMat, maxOp: 0.78 },
            { mat: eyeMat,   maxOp: 0.95 }
        ];

        this.prepareModelForReflection(this.ghostGroup);

        this.ghostGroup.scale.setScalar(0.25);
        this.ghostGroup.position.set(0, 6, 0);
        this.stageGroup.add(this.ghostGroup);
    },

    resize() {
        if (!this.container || !this.renderer || !this.camera) return;
        this._containerRect = null;
        const vp = AppSettings.getViewportSize();
        let w = vp.width;
        let h = vp.height;
        if (w > 0 && h > 0) {
            this.camera.aspect = w / h;
            this.camera.updateProjectionMatrix();
            const pr = AppSettings.getTargetPixelRatio();
            if (!this._usesSharedRenderer || this._rendererAttached) {
                this.renderer.setPixelRatio(pr);
                this.renderer.setSize(w, h);
            }
            if (this.gpuPartMat && this.gpuPartMat.uniforms && this.gpuPartMat.uniforms.uSizeScale) {
                this.gpuPartMat.uniforms.uSizeScale.value = (isTouchDevice ? 950.0 : 1250.0) * pr;
            }
        }
        if (this.irisEl && this.irisEl.tagName === 'CANVAS') {
            this.irisEl.width = Math.max(1, Math.round(vp.width * 0.5));
            this.irisEl.height = Math.max(1, Math.round(vp.height * 0.5));
            const iCtx = this.irisEl.getContext ? this.irisEl.getContext('2d') : null;
            if (iCtx) iCtx.setTransform(0.5, 0, 0, 0.5, 0, 0);
        }
    },

    update(dt) {
        if (!this.active || !this.initialized) return;
        const safeDt = Math.min(dt, 0.033);
        let simDt = safeDt;
        if (this.impactSlowTimer > 0) {
            this.impactSlowTimer = Math.max(0, this.impactSlowTimer - safeDt);
            const slowEase = 1.0 - (this.impactSlowTimer / 0.42);
            simDt = safeDt * (0.38 + 0.62 * slowEase);
        }
        this.time += simDt;
        this.uDeathTime.value += safeDt;

        if (!this.buttonsUnlocked) {
            this.setButtonsLocked(false);
        }

        if (this.shockAge >= 0) {
            this.shockAge += safeDt;
            if (this.shockAge > 1.0) this.shockAge = -1;
        }
        if (this.burstAge >= 0) {
            this.burstAge += safeDt;
            if (this.burstAge > 1.4) this.burstAge = -1;
        }
        if (this.camShake > 0) {
            this.camShake = Math.max(0, this.camShake - safeDt * 2.6);
        }
        if (this.impactFlash > 0) {
            this.impactFlash = Math.max(0, this.impactFlash - safeDt * 2.1);
        }
        if (this.impactLight) {
            this.impactLight.intensity = this.impactFlash * 5.2;
        }
        if (this.runeFloorMat && this.runeFloorMat.uniforms) {
            this.runeFloorMat.uniforms.uShockAge.value = this.shockAge;
            this.runeFloorMat.uniforms.uImpactGlow.value = this.shattersTriggered ? Math.max(0.28, this.impactFlash) : 0.0;
        }
        if (this.voidMat && this.voidMat.uniforms) {
            this.voidMat.uniforms.uShock.value = this.impactFlash;
        }
        if (this.gpuPartMat && this.gpuPartMat.uniforms) {
            this.gpuPartMat.uniforms.uBurstAge.value = this.burstAge;
        }

        if (this.boxWireGroup) {
            this.boxWireGroup.rotation.y += safeDt * 0.06;
            const inner = this.boxWireGroup.userData && this.boxWireGroup.userData.inner;
            if (inner) {
                inner.rotation.y -= safeDt * 0.09;
                inner.rotation.x += safeDt * 0.04;
            }
        }
        if (this.floatingShardMesh && this.floatingShards.length > 0) {
            const dummy = this._tmpDummy;
            const ut = this.uDeathTime.value;
            for (let i = 0; i < this.floatingShards.length; i++) {
                const s = this.floatingShards[i];
                const bob = Math.sin(ut * s.speed + s.phase) * 4.5;
                dummy.position.set(s.x, s.baseY + bob, s.z);
                dummy.rotation.set(ut * 0.18 + s.phase, ut * 0.28 + s.phase * 1.3, s.phase * 0.4);
                dummy.scale.set(s.scale * 1.15, s.scale * 1.45, s.scale);
                dummy.updateMatrix();
                this.floatingShardMesh.setMatrixAt(i, dummy.matrix);
            }
            this.floatingShardMesh.instanceMatrix.needsUpdate = true;
        }

        this.camAngle += safeDt * 0.19;
        const aspect = this.camera.aspect || 0.56;
        let targetFov = 45, baseH = 156, baseDist = 152;
        if (aspect < 0.78) {
            targetFov = 46; baseH = 205; baseDist = 178;
        } else if (aspect < 1.15) {
            targetFov = 46; baseH = 184; baseDist = 166;
        } else if (this.mode === 'rip') {
            targetFov = 45; baseH = 152; baseDist = 176;
        }
        if (Math.abs(this.camera.fov - targetFov) > 0.1) {
            this.camera.fov = targetFov;
            this.camera.updateProjectionMatrix();
        }

        let zoom = 1.0;
        if (this.mode === 'fallen') {
            if (this.time < 1.32) {
                const p = this.time / 1.32;
                const e = p * p * (3.0 - 2.0 * p);
                zoom = 1.10 - 0.14 * e;
            } else {
                const settle = Math.min(1.0, (this.time - 1.32) / 0.65);
                const e = 1.0 - (1.0 - settle) * (1.0 - settle);
                zoom = 0.96 + 0.04 * e;
            }
        }

        const camHeight = baseH * zoom;
        const camDist = baseDist * zoom;
        const lookY = (this.mode === 'fallen') ? 10 : (aspect >= 1.15 ? 30 : 22);

        let sx = 0, sy = 0, sz = 0;
        if (this.camShake > 0.005) {
            const amp = this.camShake * this.camShake * 6.5;
            const st = this.uDeathTime.value * 48.0;
            sx = Math.sin(st * 1.3) * amp;
            sy = Math.cos(st * 1.9) * amp * 0.65;
            sz = Math.sin(st * 2.3 + 1.1) * amp;
        }

        this.camera.position.set(
            Math.cos(this.camAngle) * camDist + sx,
            camHeight + Math.sin(this.uDeathTime.value * 0.6) * 3.5 + sy,
            Math.sin(this.camAngle) * camDist + sz
        );
        this.camera.lookAt(sx * 0.25, lookY + sy * 0.2, sz * 0.25);

        if (this.mode === 'fallen') {
            this.updateFallenAnimation(simDt);
        } else {
            this.updateRipAnimation(simDt);
        }

        this.renderer.render(this.scene, this.camera);
    },

    updateFallenAnimation(dt) {
        const t = this.time;
        const impactTime = 1.32;

        if (t < impactTime) {
            const p = t / impactTime;
            if (this.playerGroup && this.playerParts) {
                this.playerGroup.visible = true;
                this.playerGroup.position.set(0, 0, 26 + p * 2.5);
                this.playerParts.weaponGroup.rotation.x = -0.25 - p * 0.60;
                this.playerParts.body.rotation.x = -p * 0.12;
                if (this.playerShadow) {
                    this.playerShadow.visible = true;
                    this.playerShadow.position.set(0, 0.30, 26 + p * 2.5);
                }
            }

            if (this.enemyGroup) {
                const eType = this.killerEnemyType || 'orc';
                const ep = this.enemyParts || {};
                const bs = this.killerBaseSize || 16;
                let zPos = -38;
                let yPos = 0;

                if (eType === 'skeleton_archer') {
                    // Tiro con l'arco: caricamento corda + scocco freccia 3D
                    const draw = p < 0.44 ? (p / 0.44) : 1.0;
                    const rec = p < 0.44 ? -draw * 4.5 : -4.5 + Math.min(1, (p - 0.44) / 0.18) * 6.5;
                    zPos = -38 + rec;
                    if (ep.bodyGroup) ep.bodyGroup.rotation.set(draw * 0.06, p < 0.44 ? -draw * 0.22 : -0.10, 0);
                    if (ep.skull) ep.skull.rotation.set(-draw * 0.05, p < 0.44 ? draw * 0.18 : 0.08, 0);
                    if (ep.armL) ep.armL.rotation.set(-1.35 + draw * 0.05, 0, -0.45);
                    if (ep.armR) ep.armR.rotation.set(p < 0.44 ? (-1.35 + draw * 0.72) : (-0.63 - Math.min(1, (p - 0.44) / 0.16) * 0.65), 0, 0.45 - draw * 0.20);
                    if (ep.bowGroup) ep.bowGroup.position.set(0, bs * 1.88, bs * (0.85 + draw * 0.16));
                    if (ep.nockedArrow) ep.nockedArrow.visible = (p < 0.44);
                    if (ep.releaseArrow) ep.releaseArrow.visible = (p >= 0.44 && p < 0.56);
                    if (this.attackProjGroup) {
                        if (p >= 0.44) {
                            const flight = (p - 0.44) / 0.56;
                            this.attackProjGroup.visible = true;
                            this.attackProjGroup.position.set(0, bs * 1.72, -26 + flight * 52);
                            this.attackProjGroup.rotation.set(0, 0, flight * 8.0);
                        } else {
                            this.attackProjGroup.visible = false;
                        }
                    }
                } else if (eType === 'goblin') {
                    // Picchiata aerea del Goblin con eliche/ali ad alta velocità
                    if (ep.wings) ep.wings.rotation.y += dt * (p < 0.42 ? 22 : 34);
                    if (ep.body) ep.body.rotation.z += dt * 14;
                    if (p < 0.42) {
                        const w = p / 0.42;
                        zPos = -38 - w * 8;
                        yPos = 14 + w * 22;
                        if (ep.pivot) ep.pivot.rotation.x = w * 0.58;
                    } else {
                        const dive = (p - 0.42) / 0.58;
                        const ease = dive * dive;
                        zPos = -46 + ease * 68;
                        yPos = 36 - ease * 24;
                        if (ep.pivot) ep.pivot.rotation.x = 0.58 + ease * 0.42;
                    }
                } else if (eType === 'orc') {
                    // Fendente pesante dall'alto con torsione del busto e passi
                    if (p < 0.44) {
                        const w = p / 0.44;
                        zPos = -38 - w * 6;
                        this.enemyGroup.rotation.y = -w * 0.52;
                        if (ep.armR) ep.armR.rotation.x = -w * 2.55;
                        if (ep.armL) ep.armL.rotation.x = -w * 0.95;
                        if (ep.legL && ep.legR) { ep.legL.rotation.x = -w * 0.35; ep.legR.rotation.x = w * 0.35; }
                    } else {
                        const s = (p - 0.44) / 0.56;
                        const ease = s * s * (3 - 2 * s);
                        zPos = -44 + ease * 52;
                        yPos = Math.sin(s * Math.PI) * 5.5;
                        this.enemyGroup.rotation.y = -0.52 + ease * 0.96;
                        if (ep.armR) ep.armR.rotation.x = -2.55 + ease * 3.95;
                        if (ep.armL) ep.armL.rotation.x = -0.95 + ease * 1.65;
                        if (ep.legL && ep.legR) { ep.legL.rotation.x = -0.35 + ease * 0.85; ep.legR.rotation.x = 0.35 - ease * 0.85; }
                    }
                } else if (eType === 'slime' || eType === 'slime_mini') {
                    // Schiacciamento elastico + balzo parabolico e schianto sul giocatore
                    if (p < 0.42) {
                        const w = p / 0.42;
                        const sq = 1.0 + w * 0.38;
                        const vib = Math.sin(t * 42) * 0.05 * w;
                        this.enemyGroup.scale.set(sq + vib, 1.0 - w * 0.44, sq - vib);
                        zPos = -38 - w * 4;
                    } else {
                        const jump = (p - 0.42) / 0.58;
                        const arc = Math.sin(jump * Math.PI);
                        zPos = -42 + jump * 64;
                        yPos = arc * 36;
                        if (jump < 0.82) {
                            this.enemyGroup.scale.set(0.76, 1.0 + arc * 0.46, 0.76);
                        } else {
                            const splat = (jump - 0.82) / 0.18;
                            this.enemyGroup.scale.set(1.0 + splat * 0.45, 1.0 - splat * 0.42, 1.0 + splat * 0.45);
                        }
                    }
                } else if (eType === 'roller') {
                    // Carica rotolante a terra: ruota accelerata e speronamento rettilineo
                    if (p < 0.40) {
                        const w = p / 0.40;
                        zPos = -38 - w * 9;
                        if (ep.wheelGroup) ep.wheelGroup.rotation.x += dt * (10 + w * 22);
                        if (ep.torso) ep.torso.rotation.x = -w * 0.28;
                    } else {
                        const roll = (p - 0.40) / 0.60;
                        const ease = roll * roll;
                        zPos = -47 + ease * 70;
                        if (ep.wheelGroup) ep.wheelGroup.rotation.x += dt * 36;
                        if (ep.torso) ep.torso.rotation.x = -0.28 + ease * 0.52;
                    }
                } else if (eType === 'leaper') {
                    // Accovacciamento predatore + balzo fulmineo in avanti
                    if (p < 0.42) {
                        const w = p / 0.42;
                        this.enemyGroup.scale.set(1.0 + w * 0.32, 1.0 - w * 0.42, 1.0 + w * 0.32);
                        this.enemyGroup.rotation.z = Math.sin(t * 50) * 0.14 * w;
                        zPos = -38 - w * 5;
                    } else {
                        const leap = (p - 0.42) / 0.58;
                        this.enemyGroup.rotation.z = 0;
                        this.enemyGroup.scale.set(0.84, 1.0 + Math.sin(leap * Math.PI) * 0.22, 1.26);
                        this.enemyGroup.rotation.x = Math.cos(leap * Math.PI) * -0.35;
                        zPos = -43 + leap * 64;
                        yPos = Math.sin(leap * Math.PI) * 38;
                    }
                } else if (eType === 'golem') {
                    // Passo pesante + doppio schianto a terra con onda d'urto sismica
                    if (ep.core) { ep.core.rotation.y += dt * 7; ep.core.rotation.x += dt * 4; }
                    if (p < 0.50) {
                        const w = p / 0.50;
                        zPos = -38 + w * 24;
                        const step = Math.sin(w * Math.PI * 2);
                        if (ep.legL && ep.legR) { ep.legL.rotation.x = step * 0.35; ep.legR.rotation.x = -step * 0.35; }
                        if (ep.armL) ep.armL.rotation.x = -w * 2.75;
                        if (ep.armR) ep.armR.rotation.x = -w * 2.75;
                        this.enemyGroup.rotation.x = -w * 0.14;
                    } else {
                        const slam = Math.min(1, (p - 0.50) / 0.22);
                        const ease = slam * slam;
                        zPos = -14 + ease * 8;
                        if (ep.armL) ep.armL.rotation.x = -2.75 + ease * 3.85;
                        if (ep.armR) ep.armR.rotation.x = -2.75 + ease * 3.85;
                        this.enemyGroup.rotation.x = -0.14 + ease * 0.32;
                        if (this.attackProjGroup && p >= 0.58) {
                            const wf = (p - 0.58) / 0.42;
                            this.attackProjGroup.visible = true;
                            this.attackProjGroup.position.set(0, 0, -4 + wf * 30);
                            const sc = 0.55 + wf * 1.45;
                            this.attackProjGroup.scale.set(sc, 1, sc);
                        }
                    }
                } else if (eType === 'mage' || eType === 'dark_prophet') {
                    // Levitazione arcana, cristalli accelerati e lancio globo magico/maledetto
                    const isProphet = (eType === 'dark_prophet');
                    yPos = (isProphet ? 11 : 9) + Math.sin(t * 5.5) * 2.5;
                    const rec = p < 0.42 ? -(p / 0.42) * 5.0 : -5.0 + Math.min(1, (p - 0.42) / 0.22) * 9.0;
                    zPos = -38 + rec;
                    if (isProphet) this.enemyGroup.rotation.y += dt * (p < 0.42 ? 4.5 : 2.5);
                    if (ep.crystals) ep.crystals.rotation.y += dt * (p < 0.42 ? 12.0 : 6.0);
                    this.enemyGroup.rotation.x = p < 0.42 ? -(p / 0.42) * 0.16 : 0.14;
                    if (this.attackProjGroup) {
                        if (p >= 0.42) {
                            const flight = (p - 0.42) / 0.58;
                            this.attackProjGroup.visible = true;
                            this.attackProjGroup.position.set(0, 22, -28 + flight * 54);
                            this.attackProjGroup.rotation.z += dt * 11;
                            if (this.attackProjGroup.userData.ring) this.attackProjGroup.userData.ring.rotation.y += dt * 14;
                        } else {
                            this.attackProjGroup.visible = false;
                        }
                    }
                } else if (eType === 'pyromancer') {
                    // Soffio continuo lanciafiamme dal boccaglio con apertura fauci
                    yPos = 8 + Math.sin(t * 4.2) * 2.2;
                    if (ep.fireRingBase) ep.fireRingBase.rotation.y += dt * 7.5;
                    if (ep.pilotCore) ep.pilotCore.rotation.y += dt * 10;
                    const openAmt = p < 0.36 ? (p / 0.36) : 1.0;
                    if (ep.upperHead) ep.upperHead.rotation.x = -openAmt * 0.32;
                    if (ep.lowerJaw) ep.lowerJaw.rotation.x = openAmt * 0.42;
                    if (ep.armL && ep.armR) { ep.armL.rotation.x = -openAmt * 0.8; ep.armR.rotation.x = -openAmt * 0.8; }
                    zPos = -38 + (p < 0.36 ? -openAmt * 4 : 4);
                    if (this.attackProjGroup) {
                        if (p >= 0.36) {
                            const streamP = Math.min(1, (p - 0.36) / 0.35);
                            const flicker = 0.90 + Math.sin(t * 48) * 0.14;
                            this.attackProjGroup.visible = true;
                            this.attackProjGroup.position.set(0, 22, -24);
                            this.attackProjGroup.scale.set(flicker * (0.65 + streamP * 0.45), flicker * (0.65 + streamP * 0.45), Math.max(0.15, streamP * 1.06));
                            this.attackProjGroup.rotation.z += dt * 12;
                        } else {
                            this.attackProjGroup.visible = false;
                        }
                    }
                } else if (eType === 'fire_demon') {
                    // Apertura gabbie infernali + lancio enorme palla di magma
                    yPos = 6 + Math.sin(t * 3.8) * 2.0;
                    if (ep.core) { ep.core.rotation.y += dt * 9; ep.core.rotation.x += dt * 6; }
                    if (p < 0.44) {
                        const w = p / 0.44;
                        zPos = -38 - w * 6;
                        if (ep.cageL) ep.cageL.rotation.z = -w * 0.55;
                        if (ep.cageR) ep.cageR.rotation.z = w * 0.55;
                    } else {
                        const s = Math.min(1, (p - 0.44) / 0.18);
                        zPos = -44 + s * 11;
                        if (ep.cageL) ep.cageL.rotation.z = -0.55 + s * 0.72;
                        if (ep.cageR) ep.cageR.rotation.z = 0.55 - s * 0.72;
                        if (this.attackProjGroup) {
                            const flight = (p - 0.44) / 0.56;
                            this.attackProjGroup.visible = true;
                            this.attackProjGroup.position.set(0, 24, -26 + flight * 52);
                            this.attackProjGroup.rotation.x += dt * 8;
                            if (this.attackProjGroup.userData.shell) this.attackProjGroup.userData.shell.rotation.y -= dt * 12;
                        }
                    }
                } else if (eType === 'ring_walker') {
                    // Carica anello di fuoco sopra la testa + lancio rotante dell'anello solare
                    if (ep.fireRingDisc) ep.fireRingDisc.rotation.y -= dt * 22;
                    if (p < 0.44) {
                        const w = p / 0.44;
                        zPos = -38 - w * 5;
                        if (ep.ringPivot) {
                            ep.ringPivot.visible = true;
                            ep.ringPivot.scale.setScalar(1.0 + w * 0.42);
                        }
                        if (ep.legL && ep.legR) { ep.legL.rotation.x = -w * 0.2; ep.legR.rotation.x = w * 0.2; }
                    } else {
                        const flight = (p - 0.44) / 0.56;
                        zPos = -43 + Math.min(1, flight * 2.5) * 9;
                        if (ep.ringPivot) ep.ringPivot.visible = false;
                        if (this.attackProjGroup) {
                            this.attackProjGroup.visible = true;
                            this.attackProjGroup.position.set(0, 24 - flight * 4, -28 + flight * 54);
                            this.attackProjGroup.rotation.y -= dt * 24;
                        }
                    }
                } else if (eType === 'trapper') {
                    // Evocazione della Prigione Arcana ciano attorno al giocatore che si stringe all'impatto
                    yPos = 10 + Math.sin(t * 4.0) * 2.8;
                    zPos = -38 + Math.sin(p * Math.PI) * 5;
                    if (ep.ringOuter) ep.ringOuter.rotation.z += dt * 8;
                    if (ep.ringInner) ep.ringInner.rotation.x -= dt * 10;
                    if (ep.stirArmPivot) ep.stirArmPivot.rotation.y += dt * 10;
                    if (ep.prisonCore) ep.prisonCore.rotation.y += dt * 12;
                    if (ep.skirtHinges) {
                        for (let hi = 0; hi < ep.skirtHinges.length; hi++) {
                            ep.skirtHinges[hi].rotation.x = 0.25 + Math.sin(t * 6 + hi) * 0.14;
                        }
                    }
                    if (this.attackProjGroup) {
                        if (p >= 0.34) {
                            const trapP = (p - 0.34) / 0.66;
                            this.attackProjGroup.visible = true;
                            this.attackProjGroup.position.set(0, 0, 26);
                            const cageScale = trapP < 0.72 ? (1.30 - trapP * 0.35) : (1.05 - ((trapP - 0.72) / 0.28) * 0.55);
                            this.attackProjGroup.scale.set(cageScale, Math.min(1.0, trapP * 2.2), cageScale);
                            this.attackProjGroup.rotation.y += dt * (2.5 + trapP * 9.0);
                        } else {
                            this.attackProjGroup.visible = false;
                        }
                    }
                } else if (eType === 'pursuer') {
                    // Scatto spettrale rasoterra e fendente oscuro con la propria arma
                    const rPose = ep.restPose || { rx: 0, ry: 0, rz: 0 };
                    if (ep.halo) ep.halo.rotation.y += dt * 6;
                    if (ep.accentMesh) ep.accentMesh.rotation.y += dt * 5;
                    if (p < 0.40) {
                        const w = p / 0.40;
                        zPos = -38 - w * 8;
                        yPos = 3 + w * 2;
                        if (ep.body) { ep.body.rotation.x = w * 0.28; ep.body.rotation.y = -w * 0.45; }
                        if (ep.weaponGroup) ep.weaponGroup.rotation.set(rPose.rx - w * 0.85, -w * 0.45, rPose.rz);
                    } else {
                        const s = (p - 0.40) / 0.60;
                        const ease = s * s * (3 - 2 * s);
                        zPos = -46 + ease * 58;
                        yPos = 5 - ease * 3;
                        if (ep.body) { ep.body.rotation.x = 0.28; ep.body.rotation.y = -0.45 + ease * 0.95; }
                        if (ep.weaponGroup) ep.weaponGroup.rotation.set((rPose.rx - 0.85) + ease * 1.95, -0.45 + ease * 1.15, rPose.rz);
                    }
                } else if (eType === 'crystal') {
                    // Cristallo arcano: carica rotante + lancia energetica viola
                    yPos = 12 + Math.sin(t * 5.0) * 3.0;
                    zPos = -38;
                    if (ep.ring) ep.ring.rotation.y += dt * 10;
                    if (ep.gem) ep.gem.rotation.y -= dt * 12;
                    if (ep.dangerRing) {
                        const pulse = 1.0 + Math.sin(t * 24) * 0.22;
                        ep.dangerRing.scale.set(pulse, pulse, 1);
                    }
                    if (this.attackProjGroup) {
                        if (p >= 0.42) {
                            const flight = (p - 0.42) / 0.58;
                            this.attackProjGroup.visible = true;
                            this.attackProjGroup.position.set(0, 22, -26 + flight * 52);
                            this.attackProjGroup.rotation.z += dt * 14;
                        } else {
                            this.attackProjGroup.visible = false;
                        }
                    }
                } else if (eType === 'boss') {
                    // Animazione firma per ognuno dei 3 Boss elementali (Blu = Cryo Blitz, Verde = Raffica Veleno, Rosso = Schianto Vulcanico)
                    const bElem = this.killerBossElement;
                    if (ep.core) ep.core.rotation.y += dt * 8;
                    if (ep.crown) ep.crown.rotation.y -= dt * 5;
                    if (bElem === 'blue') {
                        if (p < 0.42) {
                            const w = p / 0.42;
                            zPos = -40 - w * 8;
                            yPos = 6 + w * 10;
                            if (ep.wingL) ep.wingL.rotation.z = -w * 0.65;
                            if (ep.wingR) ep.wingR.rotation.z = w * 0.65;
                            if (ep.armL) ep.armL.rotation.x = -w * 1.8;
                            if (ep.armR) ep.armR.rotation.x = -w * 1.8;
                        } else {
                            const blitz = (p - 0.42) / 0.58;
                            const ease = blitz * blitz;
                            zPos = -48 + ease * 58;
                            yPos = 16 - ease * 10;
                            if (ep.armL) ep.armL.rotation.x = -1.8 + ease * 3.1;
                            if (ep.armR) ep.armR.rotation.x = -1.8 + ease * 3.1;
                            if (this.attackProjGroup) {
                                this.attackProjGroup.visible = true;
                                this.attackProjGroup.position.set(0, 22, -22 + blitz * 48);
                                this.attackProjGroup.rotation.z += dt * 14;
                            }
                        }
                    } else if (bElem === 'green') {
                        if (p < 0.42) {
                            const w = p / 0.42;
                            zPos = -40 - w * 5;
                            this.enemyGroup.scale.set(1 + w * 0.14, 1 - w * 0.18, 1 + w * 0.14);
                            if (ep.armL) ep.armL.rotation.x = -w * 1.6;
                            if (ep.armR) ep.armR.rotation.x = -w * 1.6;
                        } else {
                            const flight = (p - 0.42) / 0.58;
                            zPos = -45 + Math.min(1, flight * 2.2) * 10;
                            this.enemyGroup.scale.setScalar(1.0);
                            if (ep.armL) ep.armL.rotation.x = -1.6 + Math.min(1, flight * 2.2) * 2.6;
                            if (ep.armR) ep.armR.rotation.x = -1.6 + Math.min(1, flight * 2.2) * 2.6;
                            if (this.attackProjGroup && this.attackProjGroup.userData.darts) {
                                this.attackProjGroup.visible = true;
                                this.attackProjGroup.position.set(0, 22, 0);
                                const darts = this.attackProjGroup.userData.darts;
                                const offsets = [-22, 0, 22];
                                for (let di = 0; di < darts.length; di++) {
                                    const curveX = offsets[di] * Math.sin(flight * Math.PI);
                                    const curZ = -26 + flight * 52;
                                    darts[di].position.set(curveX, Math.sin(flight * Math.PI) * 7, curZ);
                                    darts[di].rotation.y = -offsets[di] * 0.025 * Math.cos(flight * Math.PI);
                                }
                            }
                        }
                    } else {
                        if (p < 0.46) {
                            const w = p / 0.46;
                            zPos = -40 - w * 5;
                            if (ep.cageL) ep.cageL.rotation.z = -w * 0.55;
                            if (ep.cageR) ep.cageR.rotation.z = w * 0.55;
                            if (ep.armL) ep.armL.rotation.x = -w * 2.6;
                            if (ep.armR) ep.armR.rotation.x = -w * 2.6;
                        } else {
                            const slam = Math.min(1, (p - 0.46) / 0.22);
                            const flight = (p - 0.46) / 0.54;
                            zPos = -45 + slam * 14;
                            if (ep.armL) ep.armL.rotation.x = -2.6 + slam * 3.8;
                            if (ep.armR) ep.armR.rotation.x = -2.6 + slam * 3.8;
                            if (ep.cageL) ep.cageL.rotation.z = -0.55 + slam * 0.7;
                            if (ep.cageR) ep.cageR.rotation.z = 0.55 - slam * 0.7;
                            if (this.attackProjGroup) {
                                this.attackProjGroup.visible = true;
                                this.attackProjGroup.position.set(0, 22, -24 + flight * 50);
                                if (this.attackProjGroup.userData.ring) this.attackProjGroup.userData.ring.rotation.y += dt * 12;
                            }
                        }
                    }
                } else {
                    // Fallback generico pulito
                    if (p < 0.42) {
                        const w = p / 0.42;
                        zPos = -38 - w * 7;
                        if (ep.armR) ep.armR.rotation.x = -w * 2.2;
                        if (ep.armL) ep.armL.rotation.x = -w * 1.1;
                    } else {
                        const strike = (p - 0.42) / 0.58;
                        const ease = strike * strike * (3 - 2 * strike);
                        zPos = -45 + ease * 50;
                        yPos = Math.sin(strike * Math.PI) * 10;
                        if (ep.armR) ep.armR.rotation.x = -2.2 + ease * 3.4;
                        if (ep.armL) ep.armL.rotation.x = -1.1 + ease * 1.8;
                    }
                }

                this.enemyGroup.position.set(0, yPos, zPos);
                if (this.enemyShadow) {
                    this.enemyShadow.position.set(0, 0.30, zPos);
                    this.enemyShadow.scale.setScalar(Math.max(0.55, 1.0 - Math.min(0.45, yPos * 0.012)));
                }
            }
        } else {
            if (!this.shattersTriggered) {
                this.triggerPlayerBreak();
            }

            if (this.enemyGroup) {
                const eType = this.killerEnemyType || 'orc';
                const ep = this.enemyParts || {};
                this.enemyGroup.position.z += (-24 - this.enemyGroup.position.z) * dt * 2.2;
                this.enemyGroup.rotation.x += (0 - this.enemyGroup.rotation.x) * dt * 4.5;
                this.enemyGroup.rotation.z += (0 - this.enemyGroup.rotation.z) * dt * 4.5;
                if (eType !== 'dark_prophet') {
                    this.enemyGroup.rotation.y += (0 - this.enemyGroup.rotation.y) * dt * 4.0;
                }
                this.enemyGroup.scale.x += (1.0 - this.enemyGroup.scale.x) * dt * 5.0;
                this.enemyGroup.scale.y += (1.0 - this.enemyGroup.scale.y) * dt * 5.0;
                this.enemyGroup.scale.z += (1.0 - this.enemyGroup.scale.z) * dt * 5.0;

                const isHover = (eType === 'goblin' || eType === 'mage' || eType === 'dark_prophet' || eType === 'pyromancer' || eType === 'trapper' || eType === 'crystal' || eType === 'fire_demon');
                if (isHover) {
                    const targetH = eType === 'goblin' ? 18 : (eType === 'crystal' ? 13 : (eType === 'fire_demon' ? 6 : 10));
                    this.enemyGroup.position.y += ((targetH + Math.sin(t * 3.2) * 2.4) - this.enemyGroup.position.y) * dt * 4.0;
                    if (ep.wings) ep.wings.rotation.y += dt * 14;
                    if (ep.pivot) ep.pivot.rotation.x += (0 - ep.pivot.rotation.x) * dt * 4;
                    if (ep.crystals) ep.crystals.rotation.y += dt * 3.5;
                    if (ep.fireRingBase) ep.fireRingBase.rotation.y += dt * 3.5;
                    if (ep.upperHead) ep.upperHead.rotation.x += (0 - ep.upperHead.rotation.x) * dt * 4;
                    if (ep.lowerJaw) ep.lowerJaw.rotation.x += (0 - ep.lowerJaw.rotation.x) * dt * 4;
                    if (ep.ringOuter) ep.ringOuter.rotation.z += dt * 3.0;
                    if (ep.ringInner) ep.ringInner.rotation.x -= dt * 3.5;
                    if (ep.stirArmPivot) ep.stirArmPivot.rotation.y += dt * 3.5;
                    if (ep.ring) ep.ring.rotation.y += dt * 3.5;
                    if (ep.gem) ep.gem.rotation.y -= dt * 4.5;
                } else if (eType === 'roller') {
                    this.enemyGroup.position.y = 0;
                    if (ep.wheelGroup) ep.wheelGroup.rotation.x -= dt * 4.5;
                    if (ep.torso) ep.torso.rotation.x += (0 - ep.torso.rotation.x) * dt * 4.0;
                } else if (eType === 'golem') {
                    this.enemyGroup.position.y = 0;
                    if (ep.core) ep.core.rotation.y += dt * 3.0;
                    if (ep.armL) ep.armL.rotation.x += (-0.25 + Math.sin(t * 2.2) * 0.12 - ep.armL.rotation.x) * dt * 4;
                    if (ep.armR) ep.armR.rotation.x += (-0.25 - Math.sin(t * 2.2) * 0.12 - ep.armR.rotation.x) * dt * 4;
                } else {
                    this.enemyGroup.position.y = Math.abs(Math.sin(t * 2.2)) * 1.8;
                    if (eType === 'ring_walker' && ep.ringPivot) {
                        ep.ringPivot.visible = true;
                        ep.ringPivot.scale.setScalar(1.0);
                        if (ep.fireRingDisc) ep.fireRingDisc.rotation.y -= dt * 4.5;
                    }
                    if (eType === 'skeleton_archer') {
                        if (ep.nockedArrow) ep.nockedArrow.visible = false;
                        if (ep.releaseArrow) ep.releaseArrow.visible = false;
                        if (ep.bodyGroup) ep.bodyGroup.rotation.y += (0 - ep.bodyGroup.rotation.y) * dt * 4;
                    }
                    if (ep.core) ep.core.rotation.y += dt * 3.2;
                    if (ep.crown) ep.crown.rotation.y -= dt * 2.4;
                    if (ep.wingL) ep.wingL.rotation.z += (0 - ep.wingL.rotation.z) * dt * 4;
                    if (ep.wingR) ep.wingR.rotation.z += (0 - ep.wingR.rotation.z) * dt * 4;
                    if (ep.cageL) ep.cageL.rotation.z += (0 - ep.cageL.rotation.z) * dt * 4;
                    if (ep.cageR) ep.cageR.rotation.z += (0 - ep.cageR.rotation.z) * dt * 4;
                    if (ep.body && eType === 'pursuer') { ep.body.rotation.x += (0 - ep.body.rotation.x) * dt * 4; ep.body.rotation.y += (0 - ep.body.rotation.y) * dt * 4; }
                    if (ep.armR) ep.armR.rotation.x += (-0.35 + Math.sin(t * 2.8) * 0.18 - ep.armR.rotation.x) * dt * 4;
                    if (ep.armL) ep.armL.rotation.x += (-0.20 - Math.sin(t * 2.8) * 0.14 - ep.armL.rotation.x) * dt * 4;
                    if (ep.legL) ep.legL.rotation.x += (0 - ep.legL.rotation.x) * dt * 5;
                    if (ep.legR) ep.legR.rotation.x += (0 - ep.legR.rotation.x) * dt * 5;
                }
                if (this.enemyShadow) {
                    this.enemyShadow.position.set(this.enemyGroup.position.x, 0.30, this.enemyGroup.position.z);
                    this.enemyShadow.scale.setScalar(Math.max(0.65, 1.0 - Math.min(0.35, this.enemyGroup.position.y * 0.015)));
                }
            }

            for (let i = 0; i < this.breakPieces.length; i++) {
                const p = this.breakPieces[i];
                if (p.resting) continue;

                p.vy -= 520 * dt;
                p.mesh.position.x += p.vx * dt;
                p.mesh.position.y += p.vy * dt;
                p.mesh.position.z += p.vz * dt;

                p.mesh.rotation.x += p.rx * dt;
                p.mesh.rotation.y += p.ry * dt;
                p.mesh.rotation.z += p.rz * dt;

                if (p.mesh.position.y <= p.floorY) {
                    p.mesh.position.y = p.floorY;
                    p.vy *= -0.44;
                    p.vx *= 0.68;
                    p.vz *= 0.68;
                    p.rx *= 0.62;
                    p.ry *= 0.65;
                    p.rz *= 0.62;
                    if (Math.abs(p.vy) < 12 && (p.vx * p.vx + p.vz * p.vz) < 16) {
                        p.vy = 0; p.vx = 0; p.vz = 0;
                        p.resting = true;
                    }
                }
            }
        }
    },

    updateRipAnimation(dt) {
        if (this._tombCrossMat) {
            this._tombCrossMat.opacity = 0.78 + Math.sin(this.time * 2.4) * 0.16;
        }
        if (this.ghostGroup && this.ghostParts) {

            const riseDuration = 2.8;
            const riseProg = Math.min(1.0, this.time / riseDuration);
            const easeOut = 1.0 - Math.pow(1.0 - riseProg, 3);

            const fade = Math.min(1.0, this.time / 1.4);
            for (let i = 0; i < this.ghostMaterials.length; i++) {
                const gm = this.ghostMaterials[i];
                gm.mat.opacity = gm.maxOp * fade;
            }

            const gScale = 0.28 + 0.94 * easeOut;
            this.ghostGroup.scale.setScalar(gScale);

            const baseAscentY = 6 + easeOut * 68;
            const hoverBob = riseProg >= 1.0 ? Math.sin((this.time - riseDuration) * 1.6) * 5.5 : 0;
            const swayX = Math.sin(this.time * 1.55) * (3.5 + easeOut * 7.5);
            const swayZ = Math.cos(this.time * 1.15) * (2.0 + easeOut * 3.5);

            this.ghostGroup.position.set(swayX, baseAscentY + hoverBob, swayZ);
            this.ghostGroup.rotation.y = Math.sin(this.time * 0.8) * 0.45;
            this.ghostGroup.rotation.z = -Math.cos(this.time * 1.55) * 0.14;

            if (this.ghostParts.ghostTail) {
                this.ghostParts.ghostTail.rotation.z = Math.sin(this.time * 3.2) * 0.24;
                this.ghostParts.ghostTail.rotation.x = Math.cos(this.time * 2.6) * 0.16;
            }
            if (this.ghostParts.weaponGroup) {
                this.ghostParts.weaponGroup.position.y = 16 + Math.sin(this.time * 2.2) * 2.2;
                this.ghostParts.weaponGroup.rotation.z = Math.sin(this.time * 1.6) * 0.14;
            }
            const ghostSkinId = (typeof SkinSystem !== 'undefined' && SkinSystem.selectedId) ? SkinSystem.selectedId : 'dark_mage';
            if (ghostSkinId === 'dark_mage') {
                if (this.ghostParts.halo) {
                    this.ghostParts.halo.rotation.y += dt * 1.5;
                    this.ghostParts.halo.rotation.x = Math.sin(this.time * 2.0) * 0.22;
                    this.ghostParts.halo.rotation.z = Math.cos(this.time * 2.0) * 0.22;
                }
                if (this.ghostParts.staffGem) this.ghostParts.staffGem.rotation.y += dt * 1.8;
            } else if (ghostSkinId === 'astral_arcanist') {
                if (this.ghostParts.halo) {
                    this.ghostParts.halo.rotation.y += dt * 1.4;
                    this.ghostParts.halo.rotation.x += dt * 1.0;
                    this.ghostParts.halo.rotation.z += dt * 1.2;
                }
                if (this.ghostParts.staffGem) this.ghostParts.staffGem.rotation.y += dt * 1.8;
            }
        }
    }
};
