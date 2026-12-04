const Game = {
    auras: [],
   getAuraAt(x, y) {
        if (!this.auras) return null;
        for (let i = 0; i < this.auras.length; i++) {
            let a = this.auras[i];
            if (!a.active) continue;

            let dx = x - a.x, dy = y - a.y;

            let detectionRadius = Math.max(a.radius, 65);

            if (dx * dx + dy * dy <= detectionRadius * detectionRadius) return a.type;
        }
        return null;
    },
    _dummyQuat: new THREE.Quaternion(),
_dummyScale: new THREE.Vector3(3, 3, 3),
    _dummyFog: new THREE.Object3D(),
    scene: null, camera: null, renderer: null, raycaster: new THREE.Raycaster(), uiCanvas: document.getElementById('uiCanvas'), uiCtx: null,
    width: window.innerWidth, height: window.innerHeight, keys: {}, mouse: { x: 0, y: 0, worldX: 0, worldY: 0, leftDown: false },
    inputs: { left: {x:0, y:0, active:false}, right: {x:0, y:0, active:false} },
    _vec2: new THREE.Vector2(), _vec3: new THREE.Vector3(), _plane: new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), _vec3Screen: new THREE.Vector3(),
    _camTarget: new THREE.Vector3(),
    _particleIdx: 0, _projectileIdx: 0, _hazardIdx: 0, _textIdx: 0, _essenceIdx: 0, _extraLifeIdx: 0, _decoyIdx: 0, _dashLineIdx: 0, _coinIdx: 0,
   lastTime: 0, accumulator: 0, state: 'MENU', floor: 1,lastRelicCount: 0, floorMaxKills: 0, floorKills: 0, totalKills: 0, coins: 0, frameCount: 0, fpsFrames: 0, fpsLastTime: performance.now(),isBossFloor: false,
    lastDrawTime: 0, frameInterval: 1000 / 60,
    hitStop: 0, trauma: 0, combo: 0, comboTimer: 0, comboMaxTime: 5.0, difficultyMult: 1.0, ultimateCharge: 0, ultimateActive: false, ultimateTimer: 0, lives: 3, playTime: 0, bossDefeatedTimer: 0, bossCountdownDelay: 0, floorEndTimer: 0, floorEndTriggered: false,
    player: null, map: null, enemyGrid: null, enemies: [], projectiles: [], particles: [], essences: [], extraLivesDrops: [], coinDrops: [], floatingTexts: [], hazards: [], decoys: [], dashLines: [], bloodDecals: [], bloodDecalIndex: 0, _debrisIdx: 0,

    composer: null, bloomPass: null, dirLight: null,

    _hpBars: Array.from({length: 500}, () => ({x:0, y:0, pct:0})),
    _hpBarCount: 0,
    _offScreenEnemies: Array.from({length: 100}, () => ({enemy: null, dist: 0})),
    _boundLoop: null,

    animBounce: 0, animFloat: 0, animArm: 0,

    enemyPool: [],
    _enemyIdx: 0,
getEnemy() {
        let startIdx = this._enemyIdx;
        do {
            let e = this.enemyPool[this._enemyIdx];
            this._enemyIdx = (this._enemyIdx + 1) % this.enemyPool.length;
            if (!e.active) return e;
        } while (this._enemyIdx !== startIdx);
        return null; // FIX CRITICO: Memoria piena! Rifiuta lo spawn invece di clonare.
    },

   init() {
        UI.init(); TouchControls.init();

    // Pre-costruisce il DOM dello Shop all'avvio così Tailwind CDN compila le classi prima di entrare in partita
        const shopTreeEl = document.getElementById('shop-tree-container');
        if (shopTreeEl && !ShopSystem._domBuilt) {
            ShopSystem.buildDOM(shopTreeEl);
        }
       const container = document.getElementById('game-container');
        this.scene = new THREE.Scene(); this.scene.fog = new THREE.Fog(0x050508, 400, 1800);
        this.camera = new THREE.PerspectiveCamera(50, this.width / this.height, 100, 3000);

        this.renderer = new THREE.WebGLRenderer({
            antialias: !isTouchDevice,
            alpha: false,
            stencil: false,
            preserveDrawingBuffer: false,
            powerPreference: AppSettings.useMobileLimits ? "default" : "high-performance"
        });
        const pixelRatio = AppSettings.getTargetPixelRatio(); this.renderer.setPixelRatio(pixelRatio); this.renderer.setSize(this.width, this.height); this.frameInterval = 1000 / AppSettings.fpsCap;
       this.renderer.outputEncoding = THREE.sRGBEncoding;
        // FIX LUMINOSITÀ: Rimuoviamo ACESFilmic per un look "arcade" più vibrante e luminoso
        this.renderer.toneMapping = THREE.NoToneMapping;
        this.renderer.shadowMap.enabled = AppSettings.shadowsEnabled;
this.renderer.shadowMap.type = isTouchDevice ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
        container.appendChild(this.renderer.domElement);

      // Luce Emisferica Bicolore (Costo GPU identico ad AmbientLight, ma dona vero volume 3D su mobile)
        const hemiLight = new THREE.HemisphereLight(0x4466aa, 0x0a0a12, 0.85);
        hemiLight.position.set(0, 500, 0);
        this.scene.add(hemiLight);
        this.ambientLight = hemiLight;

this.dirLight = new THREE.DirectionalLight(0x335577, 1.4);
        this.dirLight.position.set(-400, 1000, -400);
        this.dirLight.castShadow = true;
        this.scene.add(this.dirLight);
        this.scene.add(this.dirLight.target);
        this.updateShadowConfig();

        this.rimLight = new THREE.DirectionalLight(0x88bbff, AppSettings.isUltraPC ? (isTouchDevice ? 0.12 : 0.18) : 0.0);
        this.rimLight.position.set(420, 460, 420);
        this.rimLight.castShadow = false;
        this.scene.add(this.rimLight);

        this.ensureComposer();
        this.uiCtx = this.uiCanvas.getContext('2d'); this.resize();

        this.mistSystem = new THREE.Group();
        {
            // Texture 128x128 tileable a 2 canali indipendenti:
            // R = Macro-isole dei banchi (definisce i singoli banchi separati da ampie zone pulite)
            // G = Volute e filamenti interni (scolpisce i dettagli che ribollono dentro ogni banco)
            const NS = 128;
            const mc = document.createElement('canvas'); mc.width = NS; mc.height = NS;
            const mctx = mc.getContext('2d');
            const img = mctx.createImageData(NS, NS);

            function buildFbmChannel(octaves) {
                const grids = octaves.map(o => {
                    const g = new Float32Array(o.p * o.p);
                    for (let i = 0; i < g.length; i++) g[i] = Math.random();
                    return g;
                });
                const field = new Float32Array(NS * NS);
                let fMin = 1e9, fMax = -1e9;
                for (let y = 0; y < NS; y++) {
                    for (let x = 0; x < NS; x++) {
                        let v = 0;
                        for (let o = 0; o < octaves.length; o++) {
                            const P = octaves[o].p, g = grids[o];
                            const fx = (x / NS) * P, fy = (y / NS) * P;
                            const x0 = Math.floor(fx), y0 = Math.floor(fy);
                            const tx = fx - x0, ty = fy - y0;
                            const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
                            const x1 = (x0 + 1) % P, y1 = (y0 + 1) % P;
                            const a = g[y0 * P + x0], b = g[y0 * P + x1], c2 = g[y1 * P + x0], d = g[y1 * P + x1];
                            v += ((a + (b - a) * sx) * (1 - sy) + (c2 + (d - c2) * sx) * sy) * octaves[o].a;
                        }
                        field[y * NS + x] = v;
                        if (v < fMin) fMin = v; if (v > fMax) fMax = v;
                    }
                }
                const span = (fMax - fMin) || 1;
                for (let i = 0; i < field.length; i++) {
                    field[i] = (field[i] - fMin) / span;
                }
                return field;
            }

            const chBanks = buildFbmChannel([ { p: 6, a: 0.48 }, { p: 12, a: 0.32 }, { p: 24, a: 0.20 } ]);
            const chWisps = buildFbmChannel([ { p: 8, a: 0.45 }, { p: 16, a: 0.35 }, { p: 32, a: 0.20 } ]);

            for (let i = 0; i < NS * NS; i++) {
                img.data[i * 4]     = Math.round(chBanks[i] * 255);
                img.data[i * 4 + 1] = Math.round(chWisps[i] * 255);
                img.data[i * 4 + 2] = 0;
                img.data[i * 4 + 3] = 255;
            }
            mctx.putImageData(img, 0, 0);
            const mistNoise = new THREE.CanvasTexture(mc);
            mistNoise.wrapS = THREE.RepeatWrapping; mistNoise.wrapT = THREE.RepeatWrapping;

            this.mistScale = 0.00090;
            this.mistMat1 = new THREE.ShaderMaterial({
                uniforms: {
                    uNoise: { value: mistNoise },
                    uColor: { value: new THREE.Color(0xdde8f0) },
                    uEdgeColor: { value: new THREE.Color(0x223828) },
                    uOpacity: { value: 0.33 },
                    uScale: { value: this.mistScale },
                    uOff1: { value: new THREE.Vector2() },
                    uOff2: { value: new THREE.Vector2() },
                    uPlayerPos: { value: new THREE.Vector2(960, 960) },
                    uMapSize: { value: new THREE.Vector2(1920, 1920) },
                    uTime: { value: 0.0 },
                    uIceFactor: { value: 0.0 }
                },
                vertexShader: `
                    varying vec2 vLocal;
                    void main() {
                        vLocal = vec2(position.x, -position.y);
                        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
                    }
                `,
                fragmentShader: `
                    uniform sampler2D uNoise;
                    uniform vec3 uColor;
                    uniform vec3 uEdgeColor;
                    uniform float uOpacity;
                    uniform float uScale;
                    uniform vec2 uOff1;
                    uniform vec2 uOff2;
                    uniform vec2 uPlayerPos;
                    uniform vec2 uMapSize;
                    uniform float uTime;
                    uniform float uIceFactor;
                    varying vec2 vLocal;
                    void main() {
                        vec2 worldPos = vLocal + uPlayerPos;
                        vec2 p = worldPos * uScale;
                        if (uIceFactor > 0.001) {
                            vec2 pIce = vec2(p.x * 0.76 + p.y * 0.28, p.y * 1.28 - p.x * 0.22);
                            p = mix(p, pIce, uIceFactor);
                        }

                        // 1. Campionamento turbolento a doppia scala per volute eteree e realistiche
                        vec2 s1 = texture2D(uNoise, p + uOff1).rg;
                        vec2 warp = (s1 - 0.5) * 0.36;
                        vec2 s2 = texture2D(uNoise, p * 1.95 + uOff2 + warp).rg;

                        // Transizione morbida e progressiva (niente chiazze opache dai bordi netti)
                        float island = smoothstep(mix(0.28, 0.22, uIceFactor), 0.78, s1.r * 0.65 + s2.r * 0.35);
                        float wisps  = smoothstep(0.18, 0.85, s2.g);
                        float filament = smoothstep(0.35, 0.90, s1.g * s2.g * 1.35);
                        float d = island * (0.48 + 0.52 * wisps);

                        // Curva esponenziale soffice (senza pow() costosi su GPU mobile): bordi velati e nucleo mai gessoso
                        float sb = smoothstep(0.10, 0.76, d);
                        float bank = sb * mix(0.84, 1.0, sb);
                        float core = smoothstep(0.55, 0.92, d) * filament;

                        float r = length(vLocal);
                        float clearZone = mix(mix(0.50, 0.60, uIceFactor), 1.0, smoothstep(70.0, 340.0, r));
                        float farFade = 1.0 - smoothstep(1650.0, 2450.0, r);

                        // Colore fantasy atmosferico con velatura luminosa interna (e scie di brina nel tema ghiaccio)
                        vec3 mistCol = mix(uEdgeColor, uColor, smoothstep(mix(0.10, 0.08, uIceFactor), mix(0.68, 0.60, uIceFactor), d));
                        vec3 coreTarget = mix(uColor * 1.22 + vec3(0.06, 0.08, 0.12), vec3(0.88, 0.96, 1.0), uIceFactor);
                        mistCol = mix(mistCol, coreTarget, core * mix(0.35, 0.48, uIceFactor));
                        float mistAlpha = bank * clearZone * farFade * uOpacity;

                        // 2. LAYER ENERGIA OSCURA ESTERNA (Dietro ai muri perimetrali)
                        // Calcola la distanza dal bordo dei muri (spessore muro = 64 unità)
                        vec2 dMin = worldPos - vec2(52.0);
                        vec2 dMax = (uMapSize - vec2(52.0)) - worldPos;
                        float insideDist = min(min(dMin.x, dMin.y), min(dMax.x, dMax.y));
                        // 0.0 dentro la mappa -> 1.0 dietro ai muri all'esterno della mappa
                        float outsideMask = 1.0 - smoothstep(-28.0, 20.0, insideDist);

                        vec3 finalCol = mistCol;
                        float finalAlpha = mistAlpha;
                        if (outsideMask > 0.001) {
                            // Energia oscura abissale che copre il fumo esterno con venature viola/indaco
                            float darkPulse = 0.5 + 0.5 * sin(uTime * 1.6 + (s1.r - s2.g) * 6.2831);
                            float dv = smoothstep(0.32, 0.82, s2.r * 0.6 + s1.g * 0.4);
                            float darkVeins = dv * dv;
                            float auraRim = smoothstep(-95.0, 0.0, insideDist) * outsideMask;

                            vec3 voidBase = vec3(0.012, 0.006, 0.028);
                            vec3 voidEnergy = mix(vec3(0.11, 0.02, 0.22), vec3(0.28, 0.06, 0.48), darkPulse);
                            vec3 darkCol = mix(voidBase, voidEnergy, darkVeins * (0.35 + 0.45 * auraRim));
                            float darkAlpha = outsideMask * farFade * mix(0.92, 0.98, darkVeins);

                            finalCol = mix(mistCol, darkCol, outsideMask);
                            finalAlpha = mix(mistAlpha, darkAlpha, outsideMask);
                        }

                        gl_FragColor = vec4(finalCol, finalAlpha);
                    }
                `,
                transparent: true, depthWrite: false, depthTest: true, fog: false,
                blending: THREE.NormalBlending
            });
            this.mistMat1.opacity = this.getMistOpacity(this.currentThemeIndex || 0);
            this.mistMat1.color = this.mistMat1.uniforms.uColor.value;
            this.mistMat2 = null;

            const mistPlane = new THREE.Mesh(new THREE.PlaneGeometry(5000, 5000, 1, 1), this.mistMat1);
            mistPlane.rotation.x = -Math.PI / 2;
            mistPlane.position.y = 14;
            mistPlane.renderOrder = 3; // disegnata SOPRA terreno (-10..-8), ombre alberi (-4) e fosse (1..2), ma sotto telegraph (5+)
            mistPlane.frustumCulled = false;
            this.mistSystem.add(mistPlane);

            this.mistSystem.visible = !AppSettings.isLow; this.scene.add(this.mistSystem);
        }

        {
            const maxSnow = 220;
            this.maxSnowCount = maxSnow;
            const snowPos = new Float32Array(maxSnow * 3);
            const snowSeed = new Float32Array(maxSnow * 3);
            for (let i = 0; i < maxSnow; i++) {
                snowPos[i * 3]     = (Math.random() - 0.5) * 1440.0;
                snowPos[i * 3 + 1] = Math.random() * 420.0;
                snowPos[i * 3 + 2] = (Math.random() - 0.5) * 1440.0;
                snowSeed[i * 3]     = Math.random() * Math.PI * 2.0;
                snowSeed[i * 3 + 1] = 0.72 + Math.random() * 0.58;
                snowSeed[i * 3 + 2] = 0.75 + Math.random() * 0.65;
            }
            const snowGeo = new THREE.BufferGeometry();
            snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
            snowGeo.setAttribute('aSeed', new THREE.BufferAttribute(snowSeed, 3));
            const effectiveSnow = AppSettings.useMobileLimits ? 140 : 220;
            const snowMult = AppSettings.isLow ? 0.55 : (AppSettings.isUltra ? 1.0 : 0.80);
            snowGeo.setDrawRange(0, Math.floor(effectiveSnow * snowMult));

            this.snowMat = new THREE.ShaderMaterial({
                uniforms: {
                    uTime: { value: 0.0 },
                    uFocusPos: { value: new THREE.Vector2(960, 960) },
                    uSizeScale: { value: (AppSettings.useMobileLimits ? 1650.0 : 2100.0) * pixelRatio }
                },
                vertexShader: `
                    attribute vec3 aSeed;
                    uniform float uTime;
                    uniform vec2 uFocusPos;
                    uniform float uSizeScale;
                    varying float vAlpha;
                    varying float vTint;
                    void main() {
                        float t = uTime * aSeed.y;
                        // Caduta verticale morbida e continua tra Y = 4 e Y = 424
                        float wy = 4.0 + mod(position.y - t * 44.0, 420.0);

                        // Brezza glaciale + dondolio sinusoidale soffice del singolo fiocco
                        float swayX = sin(t * 1.45 + aSeed.x + wy * 0.018) * 16.0;
                        float swayZ = cos(t * 1.15 + aSeed.x * 1.7 + wy * 0.015) * 14.0;
                        float windX = uTime * 16.0;
                        float windZ = uTime * 8.5;

                        // Box toroidale infinito 1440x1440 ancorato al focus camera (zero pop-in anche durante il dash)
                        float rx = mod(position.x + windX - uFocusPos.x + 720.0, 1440.0) - 720.0;
                        float rz = mod(position.z + windZ - uFocusPos.y + 720.0, 1440.0) - 720.0;

                        vec3 worldPos = vec3(uFocusPos.x + rx + swayX, wy, uFocusPos.y + rz + swayZ);
                        vec4 mvPosition = modelViewMatrix * vec4(worldPos, 1.0);
                        gl_Position = projectionMatrix * mvPosition;

                        // Dissolvenza dolce in quota, vicino a terra e ai margini del volume visivo
                        float hFade = smoothstep(4.0, 36.0, wy) * (1.0 - smoothstep(340.0, 424.0, wy));
                        float edgeDist = max(abs(rx), abs(rz));
                        float boxFade = 1.0 - smoothstep(540.0, 710.0, edgeDist);
                        float twinkle = 0.82 + 0.18 * sin(uTime * 2.6 + aSeed.x * 3.0);

                        vAlpha = hFade * boxFade * twinkle;
                        vTint = fract(aSeed.x * 0.3183);

                        gl_PointSize = clamp((uSizeScale * aSeed.z) / max(120.0, -mvPosition.z), 2.2, 9.0);
                    }
                `,
                fragmentShader: `
                    varying float vAlpha;
                    varying float vTint;
                    void main() {
                        vec2 uv = gl_PointCoord - vec2(0.5);
                        float d2 = dot(uv, uv);
                        if (d2 > 0.25) discard;
                        // Fiocco soffice procedurale (zero texture fetch per massime performance su smartphone)
                        float flake = pow(1.0 - d2 * 4.0, 1.45);
                        vec3 snowCol = mix(vec3(0.62, 0.84, 0.98), vec3(0.88, 0.95, 1.00), vTint);
                        gl_FragColor = vec4(snowCol, flake * vAlpha * 0.62);
                    }
                `,
                transparent: true,
                depthWrite: false,
                depthTest: true
            });

            this.snowSystem = new THREE.Points(snowGeo, this.snowMat);
            this.snowSystem.frustumCulled = false;
            this.snowSystem.renderOrder = 6;
            this.snowSystem.visible = false;
            this.scene.add(this.snowSystem);
        }

        if (AppSettings.isUltraPC) {
            this.ensureAmbientGpuSystem();
        }

        this.prewarmShaders(); this.setupInputs(); this.initPools();

        document.addEventListener("visibilitychange", () => {
            if (document.hidden) {
                if (this.state === 'PLAYING') UIManager.togglePause();
                if (AudioEngine.ctx && AudioEngine.ctx.state === 'running') AudioEngine.ctx.suspend();
                AudioEngine.menuBGM.pause();
                AudioEngine.gameBGM.pause();
                AudioEngine.bossBGM.pause();
            } else {
                if (AudioEngine.ctx && AudioEngine.ctx.state === 'suspended' && (!AudioEngine.musicMuted || !AudioEngine.sfxMuted)) AudioEngine.ctx.resume();
                if (!AudioEngine.musicMuted) {
                    if (this.state === 'MENU') AudioEngine.menuBGM.play().catch(()=>{});
                    else if (this.state === 'PLAYING' || this.state === 'PAUSED') {
                        if (this.isBossFloor) AudioEngine.bossBGM.play().catch(()=>{});
                        else AudioEngine.gameBGM.play().catch(()=>{});
                    }
                }
                this.lastTime = performance.now();
                this.lastDrawTime = performance.now();
                if (!this._loopRunning && this._boundLoop) {
                    this._loopRunning = true;
                    requestAnimationFrame(this._boundLoop);
                }
            }
        });

        this.renderer.domElement.addEventListener('webglcontextlost', (e) => {
            e.preventDefault(); // Previene il crash nativo
            if (this.state === 'PLAYING') UIManager.togglePause();
        }, false);

        this.renderer.domElement.addEventListener('webglcontextrestored', () => {
            this.prewarmShaders(); // Ricompila i materiali distrutti da Android
        }, false);

        AppSettings.applyGraphics();
        this._boundLoop = this.loop.bind(this); requestAnimationFrame(this._boundLoop);
    },
prewarmShaders() {

        let warmScene = new THREE.Scene();
        let warmCam = new THREE.PerspectiveCamera(50, 1, 0.1, 10);

        SharedMatSet.forEach(mat => {
            let mesh = new THREE.Mesh(window.GLOBAL_WALL_GEO || SharedGeo.box, mat);
            mesh.position.z = -2;
            warmScene.add(mesh);
        });

        if (!window.GLOBAL_THEME_MATS) {
            const themeMats = ensureGlobalThemeMaterials(this.renderer);
            for (let i = 0; i < themeMats.length; i++) {
                const mats = themeMats[i];
                warmScene.add(new THREE.Mesh(SharedGeo.box, mats.dirt));
                warmScene.add(new THREE.Mesh(SharedGeo.box, mats.grass));
                warmScene.add(new THREE.Mesh(SharedGeo.box, mats.rock));
                warmScene.add(new THREE.Mesh(SharedGeo.box, mats.wall));
            }
        }

       if (!this._warmCustomMats) {
            const warmFWMats = createFireWallMaterials();
            this._warmCustomMats = {
                ring: createPlanetRingMaterial(),
                wall: warmFWMats.wallMat,
                glow: warmFWMats.glowMat
            };
        }
        warmScene.add(new THREE.Mesh(SharedGeo.planetRingDisc, this._warmCustomMats.ring));
        warmScene.add(new THREE.Mesh(SharedGeo.fireWallArc, this._warmCustomMats.wall));
        warmScene.add(new THREE.Mesh(SharedGeo.fireWallGround, this._warmCustomMats.glow));

        this.renderer.compile(warmScene, warmCam);
    },
    getBloomSpec(themeIdx) {
        const isIce = (themeIdx === 2);
        const isLava = (themeIdx === 1);
        if (isTouchDevice) {
            return {
                strength: isLava ? 0.065 : (isIce ? 0.075 : 0.095),
                radius: isLava ? 0.075 : (isIce ? 0.08 : 0.10),
                threshold: isLava ? 0.95 : (isIce ? 0.94 : 0.91)
            };
        }
        return {
            strength: isLava
                ? (AppSettings.isUltraPC ? 0.082 : 0.102)
                : (isIce
                    ? (AppSettings.isUltraPC ? 0.095 : 0.12)
                    : (AppSettings.isUltraPC ? 0.12 : 0.16)),
            radius: isLava ? 0.10 : (isIce ? 0.12 : 0.15),
            threshold: isLava ? 0.93 : (isIce ? 0.90 : 0.87)
        };
    },
    applyBloomSpec(themeIdx = this.currentThemeIndex) {
        const bloomOn = !AppSettings.isLow && !AppSettings.useMobileLimits && !!this.composer;
        if (typeof InteractiveGrassSystem !== 'undefined' && InteractiveGrassSystem.uniforms && InteractiveGrassSystem.uniforms.uBloomActive) {
            InteractiveGrassSystem.uniforms.uBloomActive.value = bloomOn ? 1.0 : 0.0;
        }
        if (!this.bloomPass) return;
        const b = this.getBloomSpec(themeIdx);
        this.bloomPass.strength = b.strength;
        this.bloomPass.radius = b.radius;
        this.bloomPass.threshold = b.threshold;
    },
    disposeComposer() {
        if (!this.composer) return;
        const disposePassResources = (p) => {
            if (!p) return;
            if (p.dispose) p.dispose();
            if (p.material && p.material.dispose) p.material.dispose();
            // UnrealBloomPass (Three.js r128) non libera i materiali interni in .dispose()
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
    ensureComposer() {
        if (this.composer || !this.renderer || !this.scene || !this.camera || AppSettings.useMobileLimits) return;
        const renderScene = new THREE.RenderPass(this.scene, this.camera);
        const bSpec = this.getBloomSpec(this.currentThemeIndex);
        const pr = AppSettings.getTargetPixelRatio();
        const bloomDiv = 2;
        const bw = Math.max(1, Math.floor((this.width * pr) / bloomDiv));
        const bh = Math.max(1, Math.floor((this.height * pr) / bloomDiv));
        this.bloomPass = new THREE.UnrealBloomPass(new THREE.Vector2(bw, bh), bSpec.strength, bSpec.radius, bSpec.threshold);
        this.composer = new THREE.EffectComposer(this.renderer);
        this.composer._pixelRatio = pr;
        this.composer.addPass(renderScene);
        this.composer.addPass(this.bloomPass);
        this.bloomPass.setSize(bw, bh);
        this.ultraPostPass = PcUltraGraphics.createPostPass();
        if (this.ultraPostPass) {
            this.ultraPostPass.enabled = !AppSettings.isLow && !AppSettings.useMobileLimits;
            this.composer.addPass(this.ultraPostPass);
        }
        this.applyBloomSpec(this.currentThemeIndex);
    },
    ensureAmbientGpuSystem() {
        if (this.ambientGpuSystem || !this.scene) return;
        const mobSpan = isTouchDevice ? 1250 : 1400;
        const halfSpan = mobSpan * 0.5;
        const ambCount = AppSettings.targetAmbientGpuCount;
        const ambPos = new Float32Array(ambCount * 3);
        const ambData = new Float32Array(ambCount * 3);
        for (let i = 0; i < ambCount; i++) {
            ambPos[i * 3] = (Math.random() - 0.5) * mobSpan;
            ambPos[i * 3 + 1] = Math.random();
            ambPos[i * 3 + 2] = (Math.random() - 0.5) * mobSpan;
            ambData[i * 3] = Math.random() * 6.2831;
            ambData[i * 3 + 1] = 0.65 + Math.random() * 0.85;
            ambData[i * 3 + 2] = 0.7 + Math.random() * 0.7;
        }
        const ambGeo = new THREE.BufferGeometry();
        ambGeo.setAttribute('position', new THREE.BufferAttribute(ambPos, 3));
        ambGeo.setAttribute('aData', new THREE.BufferAttribute(ambData, 3));
        this.ambientGpuMat = new THREE.ShaderMaterial({
            uniforms: {
                uTime: { value: 0 },
                uFocusPos: { value: new THREE.Vector2(0, 0) },
                uTheme: { value: this.currentThemeIndex || 0 },
                uSizeScale: { value: 1950.0 * AppSettings.getTargetPixelRatio() },
                uSpan: { value: mobSpan },
                uHalfSpan: { value: halfSpan }
            },
            vertexShader: `
                attribute vec3 aData;
                uniform float uTime;
                uniform vec2 uFocusPos;
                uniform float uTheme;
                uniform float uSizeScale;
                uniform float uSpan;
                uniform float uHalfSpan;
                varying float vAlpha;
                varying vec3 vTint;
                void main() {
                    float speed = aData.y;
                    float driftX = sin(uTime * 0.55 * speed + aData.x) * 42.0;
                    float driftZ = cos(uTime * 0.48 * speed + aData.x * 1.3) * 42.0;
                    float px = mod(position.x + driftX - uFocusPos.x + uHalfSpan, uSpan) - uHalfSpan + uFocusPos.x;
                    float pz = mod(position.z + driftZ - uFocusPos.y + uHalfSpan, uSpan) - uHalfSpan + uFocusPos.y;
                    float yPhase = fract(position.y + uTime * (uTheme > 0.5 ? 0.14 : 0.025) * speed);
                    float py = uTheme > 0.5 ? (6.0 + yPhase * 155.0) : (12.0 + sin(uTime * 1.1 * speed + aData.x) * 18.0 + position.y * 85.0);
                    vec4 mvPos = modelViewMatrix * vec4(px, py, pz, 1.0);
                    gl_Position = projectionMatrix * mvPos;
                    float edgeFade = smoothstep(0.0, 0.15, yPhase) * (1.0 - smoothstep(0.75, 1.0, yPhase));
                    float pulse = 0.58 + 0.42 * sin(uTime * (uTheme > 0.5 ? 3.2 : 2.8) * speed + aData.x);
                    vAlpha = uTheme > 0.5 ? (edgeFade * 0.48) : ((0.35 + 0.65 * pulse) * 0.82);
                    vTint = uTheme > 0.5 ? mix(vec3(0.84, 0.26, 0.06), vec3(0.94, 0.50, 0.14), pulse) : mix(vec3(0.45, 1.0, 0.55), vec3(0.95, 1.0, 0.45), pulse);
                    gl_PointSize = clamp((uSizeScale * aData.z * (uTheme > 0.5 ? 0.26 : 0.42)) / max(1.0, -mvPos.z), 1.5, uTheme > 0.5 ? 10.0 : 14.0);
                }
            `,
            fragmentShader: `
                varying float vAlpha;
                varying vec3 vTint;
                void main() {
                    vec2 uv = gl_PointCoord - vec2(0.5);
                    float d = length(uv);
                    if (d > 0.5) discard;
                    float glow = pow(1.0 - d * 2.0, 1.9);
                    gl_FragColor = vec4(vTint, glow * vAlpha);
                }
            `,
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending
        });
        this.ambientGpuSystem = new THREE.Points(ambGeo, this.ambientGpuMat);
        this.ambientGpuSystem.frustumCulled = false;
        this.ambientGpuSystem.renderOrder = 6;
        this.ambientGpuSystem.visible = AppSettings.isUltraPC && this.currentThemeIndex !== 2 && !(this.isCorrupted && !this.isBossFloor && this.corruptedType === 'darkness');
        this.scene.add(this.ambientGpuSystem);
    },
    ensureFlashLights() {
        if (!this.scene || AppSettings.isLow || AppSettings.useMobileLimits) return;
        if (!this.flashLights) this.flashLights = [];
        const targetCount = AppSettings.targetFlashLights;
        while (this.flashLights.length < targetCount) {
            let l = new THREE.PointLight(0xffffff, 0, 400, 2.0);
            this.scene.add(l);
            this.flashLights.push({ light: l, life: 0, maxLife: 0 });
        }
    },
    initDebrisPool(maxDynamicDebris, useDesktopMat) {
        if (!this._dummyDebris) this._dummyDebris = new THREE.Object3D();
        if (this.debrisMeshes && this.debrisMeshes.length > 0) {
            for (let m = 0; m < this.debrisMeshes.length; m++) {
                this.scene.remove(this.debrisMeshes[m]);
                if (this.debrisMeshes[m].dispose) this.debrisMeshes[m].dispose();
            }
        }
        if (this._debrisMat && this._debrisMat.dispose) {
            this._debrisMat.dispose();
        }
        this.debris = Array.from({length: maxDynamicDebris}, (_, i) => new Debris(i));
        this._debrisIdx = 0;
        const debrisMat = useDesktopMat
            ? new THREE.MeshStandardMaterial({roughness: 0.8, metalness: 0.2})
            : new THREE.MeshLambertMaterial();
        this._debrisMat = debrisMat;
        if (!this._debrisGeos) {
            this._debrisGeos = [SharedGeo.tetrahedron, SharedGeo.box, new THREE.DodecahedronGeometry(0.8, 0)];
        }
        const geos = this._debrisGeos;
        this.debrisMeshes = [];
        let hideMat = new THREE.Matrix4().makeScale(0, 0, 0);
        let defColor = new THREE.Color(0x000000);
        for (let m = 0; m < 3; m++) {
            let im = new THREE.InstancedMesh(geos[m], debrisMat, maxDynamicDebris);
            im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
            im.frustumCulled = false; // Evita la sparizione dei detriti quando l'origine (0,0,0) esce dallo schermo
            im.castShadow = false;
            im.receiveShadow = false;
            im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(maxDynamicDebris * 3), 3);
            for (let i = 0; i < maxDynamicDebris; i++) {
                im.setMatrixAt(i, hideMat);
                im.setColorAt(i, defColor);
            }
            this.debrisMeshes.push(im);
            this.scene.add(im);
        }
    },
    ensureMegaPools() {
        if (AppSettings.isLow || AppSettings.useMobileLimits || !this.scene) return;
        this.ensureComposer();
        this.ensureFlashLights();
        if (AppSettings.isUltraPC) {
            this.ensureAmbientGpuSystem();
            if (window.GLOBAL_THEME_MATS && typeof PcUltraGraphics !== 'undefined') {
                for (let i = 0; i < window.GLOBAL_THEME_MATS.length; i++) {
                    const tm = window.GLOBAL_THEME_MATS[i];
                    if (!tm) continue;
                    [
                        [tm.dirt, false, 'dirt'], [tm.grass, false, 'grass'],
                        [tm.rock, false, 'rock'], [tm.wall, true, 'wall']
                    ].forEach(([m, isWall, lType]) => {
                        if (m && !m._ultraTerrainHooked) {
                            PcUltraGraphics.applyTerrainShader(m, isWall, lType, i);
                            m.needsUpdate = true;
                        }
                    });
                }
            }
        }
        const wantParticles = AppSettings.targetParticlePool;
        if (this.particles && this.particles.length < wantParticles) {
            while (this.particles.length < wantParticles) {
                this.particles.push(new Particle());
            }
        }
        const wantDebris = AppSettings.targetDebrisPool;
        if (this.debris && this.debris.length < wantDebris) {
            this.initDebrisPool(wantDebris, true);
        }
    },
    initParticleBatches(capacity) {
        if (this.particleBatches) return;
        const baseQuad = new THREE.PlaneGeometry(1, 1);
        const makeBatch = (tex, blending, alphaTest) => {
            const geo = new THREE.InstancedBufferGeometry();
            geo.index = baseQuad.index;
            geo.setAttribute('position', baseQuad.attributes.position);
            geo.setAttribute('uv', baseQuad.attributes.uv);

            const offsets = new Float32Array(capacity * 3);
            const colors = new Float32Array(capacity * 3);
            const meta = new Float32Array(capacity * 2);

            const attrOffset = new THREE.InstancedBufferAttribute(offsets, 3);
            const attrColor = new THREE.InstancedBufferAttribute(colors, 3);
            const attrMeta = new THREE.InstancedBufferAttribute(meta, 2);
            attrOffset.setUsage(THREE.DynamicDrawUsage);
            attrColor.setUsage(THREE.DynamicDrawUsage);
            attrMeta.setUsage(THREE.DynamicDrawUsage);

            geo.setAttribute('aOffset', attrOffset);
            geo.setAttribute('aColor', attrColor);
            geo.setAttribute('aSizeAlpha', attrMeta);
            geo.instanceCount = 0;

            const mat = new THREE.ShaderMaterial({
                uniforms: {
                    uMap: { value: tex },
                    uAlphaTest: { value: alphaTest }
                },
                vertexShader: `
                    attribute vec3 aOffset;
                    attribute vec3 aColor;
                    attribute vec2 aSizeAlpha;
                    varying vec2 vUv;
                    varying vec3 vColor;
                    varying float vAlpha;
                    void main() {
                        vUv = uv;
                        vColor = aColor;
                        vAlpha = aSizeAlpha.y;
                        vec4 mvPosition = modelViewMatrix * vec4(aOffset, 1.0);
                        mvPosition.xy += position.xy * aSizeAlpha.x;
                        gl_Position = projectionMatrix * mvPosition;
                    }
                `,
                fragmentShader: `
                    uniform sampler2D uMap;
                    uniform float uAlphaTest;
                    varying vec2 vUv;
                    varying vec3 vColor;
                    varying float vAlpha;
                    void main() {
                        vec4 tex = texture2D(uMap, vUv);
                        float a = tex.a * vAlpha;
                        if (a < uAlphaTest) discard;
                        gl_FragColor = vec4(tex.rgb * vColor, a);
                        #include <encodings_fragment>
                    }
                `,
                transparent: true,
                depthWrite: false,
                blending: blending
            });

            const mesh = new THREE.Mesh(geo, mat);
            mesh.frustumCulled = false;
            mesh.renderOrder = 2;
            mesh.visible = false;
            this.scene.add(mesh);
            return { geo, mat, mesh, offsets, colors, meta, attrOffset, attrColor, attrMeta, capacity, count: 0 };
        };

        this.particleBatches = {
            addGlow: makeBatch(GLOW_TEX, THREE.AdditiveBlending, 0.02),
            addNova: makeBatch(NOVA_TEX, THREE.AdditiveBlending, 0.004),
            normalGlow: makeBatch(GLOW_TEX, THREE.NormalBlending, 0.02)
        };
    },
    syncParticleBatches() {
        const batches = this.particleBatches;
        if (!batches || !this.activeParticles) return;
        const bAddGlow = batches.addGlow;
        const bAddNova = batches.addNova;
        const bNorm = batches.normalGlow;
        bAddGlow.count = 0;
        bAddNova.count = 0;
        bNorm.count = 0;

        const list = this.activeParticles;
        for (let i = 0, len = list.length; i < len; i++) {
            const p = list[i];
            if (!p.active || !p.mesh.visible) continue;
            const sz = p.mesh.scale.x;
            if (sz <= 0.02) continue;
            const mat = p.mesh.material || p.baseMat;
            if (!mat || !mat.color) continue;

            let batch, alpha;
            if (p.type === 'nova' && p.baseSize >= 75) {
                batch = bAddNova;
                alpha = 0.78;
            } else if (mat.blending === THREE.AdditiveBlending) {
                batch = bAddGlow;
                alpha = (mat.opacity !== undefined) ? mat.opacity : 1.0;
            } else {
                batch = bNorm;
                alpha = (mat.opacity !== undefined) ? mat.opacity : 1.0;
            }

            const idx = batch.count;
            if (idx >= batch.capacity) continue;
            const i3 = idx * 3;
            const i2 = idx * 2;
            const pos = p.mesh.position;
            const col = mat.color;
            batch.offsets[i3] = pos.x;
            batch.offsets[i3 + 1] = pos.y;
            batch.offsets[i3 + 2] = pos.z;
            batch.colors[i3] = col.r;
            batch.colors[i3 + 1] = col.g;
            batch.colors[i3 + 2] = col.b;
            batch.meta[i2] = sz;
            batch.meta[i2 + 1] = alpha;
            batch.count = idx + 1;
        }

        const all = [bAddGlow, bAddNova, bNorm];
        for (let b = 0; b < 3; b++) {
            const batch = all[b];
            const c = batch.count;
            batch.geo.instanceCount = c;
            batch.mesh.visible = c > 0;
            if (c > 0) {
                batch.attrOffset.updateRange.offset = 0;
                batch.attrOffset.updateRange.count = c * 3;
                batch.attrOffset.needsUpdate = true;
                batch.attrColor.updateRange.offset = 0;
                batch.attrColor.updateRange.count = c * 3;
                batch.attrColor.needsUpdate = true;
                batch.attrMeta.updateRange.offset = 0;
                batch.attrMeta.updateRange.count = c * 2;
                batch.attrMeta.needsUpdate = true;
            }
        }
    },
    initPools() {
        const maxDynamicDebris = AppSettings.targetDebrisPool;
        this.initDebrisPool(maxDynamicDebris, !AppSettings.useMobileLimits);
        this.enemyPool = Array.from({length: 80}, () => new Enemy());

        this.propsCrates = Array.from({length: isTouchDevice ? 25 : 60}, (_, i) => new Prop(i, 'crate'));
        this.propsUrns = Array.from({length: isTouchDevice ? 25 : 60}, (_, i) => new Prop(i, 'urn'));
        this.essenceContainers = Array.from({length: 8}, (_, i) => new EssenceContainer(i));
        this._podRespawnSlots = [
            { active: false, delay: 0, avoidX: 0, avoidY: 0 },
            { active: false, delay: 0, avoidX: 0, avoidY: 0 },
            { active: false, delay: 0, avoidX: 0, avoidY: 0 }
        ];
        this.activeParticles = [];
        this.initParticleBatches(isTouchDevice ? 650 : 2500);
        this.particles = Array.from({length: AppSettings.targetParticlePool}, () => new Particle());
        this.projectiles = Array.from({length: 300}, () => new Projectile());
        this.floatingTexts = Array.from({length: 100}, () => new FloatingText());
        this.hazards = Array.from({length: 60}, () => new Hazard());
        this.totems = Array.from({length: 7}, () => new Totem());
        this.totemTetherMeshes = Array.from({length: 3}, () => {
            const mat = new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.78, depthWrite: false, blending: THREE.AdditiveBlending });
            const m = new THREE.Mesh(SharedGeo.box, mat);
            m.visible = false;
            m.renderOrder = 8;
            this.scene.add(m);
            return m;
        });
        this._totemTetherTick = 0;
        this.essences = Array.from({length: 50}, () => new Essence());
        this.extraLivesDrops = Array.from({length: 10}, () => new ExtraLife());
        this.coinDrops = Array.from({length: 80}, () => new Coin());
        this.decoys = Array.from({length: 10}, () => new Decoy());
        this.dashLines = Array.from({length: 30}, () => new DashLine());

        this.flashLights = [];
        this.ensureFlashLights();
        this._flashLightIdx = 0;
    },
pushDebris(px, pz, radius, force) {
        if (!this.explosionWinds) this.explosionWinds = [];
        if (!this._explosionWindPool) this._explosionWindPool = [];
        if (this.explosionWinds.length < 8) {
            let wObj = this._explosionWindPool.pop() || { x: 0, z: 0, force: 0, life: 0, maxLife: 0.35 };
            wObj.x = px; wObj.z = pz;
            wObj.force = Math.min(5.0, Math.max(2.5, force / 90));
            wObj.life = 0.35; wObj.maxLife = 0.35;
            this.explosionWinds.push(wObj);
        }
        if (!this.debris || !this.debrisMeshes) return;
        let radSq = radius * radius;
        for (let i = 0, len = this.debris.length; i < len; i++) {
            let d = this.debris[i];

            if (!d.active || !d.isSleeping || d.isSinking) continue;

            let dx = d.x - px;
            let dz = d.z - pz;
            let distSq = dx * dx + dz * dz;

            if (distSq < radSq && distSq > 0.1) {
                let dist = Math.sqrt(distSq);
                d.isSleeping = false;

                let intensity = 1.0 - (dist / radius);
                let appliedForce = force * intensity * MathUtils.randomRange(0.8, 1.2);

                d.vx = (dx / dist) * appliedForce;
                d.vz = (dz / dist) * appliedForce;
                d.vy = MathUtils.randomRange(150, 300) * intensity + 50;
                d.rx = MathUtils.randomRange(-15, 15);
                d.ry = MathUtils.randomRange(-15, 15);
                d.rz = MathUtils.randomRange(-15, 15);

                // Gli diamo 1.5s extra di vita per evitare che svanisca a mezz'aria
                if (d.life < 1.5) d.life = 1.5;
            }
        }
    },
    spawnLightFlash(x, z, colorHex, intensity, distance, duration = 0.2) {
        if (AppSettings.useMobileLimits || AppSettings.isLow || !this.flashLights || this.flashLights.length === 0) return;
        const activeCap = AppSettings.targetFlashLights || 0;
        if (activeCap <= 0) return;
        const poolCount = Math.min(this.flashLights.length, activeCap);
        let fl = this.flashLights[this._flashLightIdx % poolCount];
        this._flashLightIdx = (this._flashLightIdx + 1) % poolCount;
        fl.light.color.setHex(colorHex);
        fl.light.intensity = intensity;
        fl.light.distance = distance;
        fl.light.position.set(x, 15, z);
        fl.life = duration; fl.maxLife = duration;
    },

  spawnDecal(x, z, type) {
        if (!this.bloodMesh) return;
        let dummy = this._dummyFog;
        dummy.position.set(x, 0.15 + (this.bloodIdx * 0.001), z);

        let s = type === 'blood' ? MathUtils.randomRange(1.2, 2.5) : MathUtils.randomRange(3.0, 5.0);
        dummy.scale.set(s, 1, s);
        dummy.rotation.set(0, Math.random() * Math.PI * 2, 0);

        dummy.updateMatrix();

        this.bloodMesh.setMatrixAt(this.bloodIdx, dummy.matrix);

      if (!Game._reusableDecalColor) Game._reusableDecalColor = new THREE.Color();
        Game._reusableDecalColor.setHex(type === 'blood' ? 0x4a0000 : (type === 'scorch' ? 0x111111 : 0x113300));
        this.bloodMesh.setColorAt(this.bloodIdx, Game._reusableDecalColor);

        this.bloodMesh.instanceMatrix.needsUpdate = true;
        this.bloodMesh.instanceColor.needsUpdate = true;
        this.bloodIdx = (this.bloodIdx + 1) % this.maxBlood;
    },
    getCoin() { let c = this.coinDrops[this._coinIdx]; this._coinIdx = (this._coinIdx + 1) % this.coinDrops.length; return c; },
    getDebris() {
        let startIdx = this._debrisIdx;
        let oldestSleeping = null;

        do {
            let d = this.debris[this._debrisIdx];
            this._debrisIdx = (this._debrisIdx + 1) % this.debris.length;

            if (!d.active) return d;

            if (d.isSleeping && !oldestSleeping) oldestSleeping = d;

        } while (this._debrisIdx !== startIdx);

        if (oldestSleeping) return oldestSleeping;

        let fallback = this.debris[this._debrisIdx];
        this._debrisIdx = (this._debrisIdx + 1) % this.debris.length;
        return fallback;
    },
  getParticle() {
        if ((this.particlesThisFrame || 0) >= AppSettings.maxParticlesPerFrame) {
            if (!this._dummyParticle) {
                this._dummyParticle = { spawn() {}, mesh: { scale: { set() {} }, position: { set() {} } }, active: false, baseSize: 1, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 1 };
            }
            return this._dummyParticle;
        }
        let p = this.particles[this._particleIdx];
        this._particleIdx = (this._particleIdx + 1) % this.particles.length;
        return p;
    },
   getProjectile() {
        let startIdx = this._projectileIdx;
        do {
            let p = this.projectiles[this._projectileIdx];
            this._projectileIdx = (this._projectileIdx + 1) % this.projectiles.length;
            if (!p.active) return p;
        } while (this._projectileIdx !== startIdx);
        if(!this._dummyProj) this._dummyProj = { spawn: () => {}, group: {visible: false}, active: false };
        return this._dummyProj;
    },
    getFloatingText() {
        let f = this.floatingTexts[this._textIdx];
        this._textIdx = (this._textIdx + 1) % this.floatingTexts.length;
        return f;
    },
    getHazard() {
        let startIdx = this._hazardIdx;
        do {
            let h = this.hazards[this._hazardIdx];
            this._hazardIdx = (this._hazardIdx + 1) % this.hazards.length;
            if (!h.active) return h;
        } while (this._hazardIdx !== startIdx);
        if(!this._dummyHaz) this._dummyHaz = { spawn: () => {}, active: false };
        return this._dummyHaz;
    },
    getEssence() { let e = this.essences[this._essenceIdx]; this._essenceIdx = (this._essenceIdx + 1) % this.essences.length; return e; },
    getExtraLife() { let e = this.extraLivesDrops[this._extraLifeIdx]; this._extraLifeIdx = (this._extraLifeIdx + 1) % this.extraLivesDrops.length; return e; },
    getDecoy() { let d = this.decoys[this._decoyIdx]; this._decoyIdx = (this._decoyIdx + 1) % this.decoys.length; return d; },
    clearTotems() {
        if (this.totems) {
            for (let i = 0; i < this.totems.length; i++) {
                this.totems[i].deactivate();
            }
        }
        if (this.totemTetherMeshes) {
            for (let i = 0; i < this.totemTetherMeshes.length; i++) {
                this.totemTetherMeshes[i].visible = false;
            }
        }
    },
    spawnTotem(x, y, essenceType, opts = null) {
        if (!this.totems || this.totems.length === 0) return null;
        const isEphemeral = !!(opts && opts.ephemeral);
        const maxTotems = 2 + ((this.player && this.player.modifiers && this.player.modifiers.bonusMaxTotems) || 0);
        const live = [];
        for (let i = 0; i < this.totems.length; i++) {
            const t = this.totems[i];
            if (t.active && !t.ephemeral && (t.state === 'rising' || t.state === 'active')) live.push(t);
        }
        if (!isEphemeral && live.length >= maxTotems) {
            live.sort((a, b) => a.spawnTime - b.spawnTime);
            const excess = live.length - maxTotems + 1;
            for (let i = 0; i < excess; i++) {
                live[i].startSink();
            }
        }
        let sx = x, sy = y;
        for (let i = 0; i < this.totems.length; i++) {
            const other = this.totems[i];
            if (!other.active || other.state === 'sinking') continue;
            const dx = sx - other.x, dy = sy - other.y;
            if (dx * dx + dy * dy < 36 * 36) {
                const ang = Math.atan2(dy, dx) || (i * 1.4);
                sx = other.x + Math.cos(ang) * 42;
                sy = other.y + Math.sin(ang) * 42;
                if (this.map && this.map.isSolid && this.map.isSolid(sx, sy)) { sx = x; sy = y; }
                break;
            }
        }
        let slot = null;
        for (let i = 0; i < this.totems.length; i++) {
            if (!this.totems[i].active) { slot = this.totems[i]; break; }
        }
        if (!slot) {
            let oldest = this.totems[0];
            for (let i = 1; i < this.totems.length; i++) {
                if (this.totems[i].spawnTime < oldest.spawnTime) oldest = this.totems[i];
            }
            oldest.deactivate();
            slot = oldest;
        }
        slot.spawn(sx, sy, essenceType, opts);
        return slot;
    },
    emitPlayerTotemWave(elem) {
        const pl = this.player;
        if (!pl || pl.dead) return;
        const type = (elem === 'blue' || elem === 'green') ? elem : 'red';
        const rad = Math.round(210 * ((pl.modifiers && pl.modifiers.totemRadiusMult) || 1.0));
        const radSq = rad * rad;
        const colHex = ESSENCE_COLORS[type] || 0xff4422;
        const avgDmg = ((pl.stats.minDmg + pl.stats.maxDmg) * 0.5) * pl.modifiers.dmgMult * ((pl.modifiers && pl.modifiers.totemDmgMult) || 1.0);
        this.getHazard().spawn(pl.x, pl.y, rad, 0.45, 0, colHex, 'nova_ring');
        if (typeof AudioEngine !== 'undefined' && AudioEngine.playTotemPulse) AudioEngine.playTotemPulse(type);
        const nearby = this.enemyGrid ? this.enemyGrid.findNearby(pl, rad + 24) : [];
        let healed = 0;
        const hScale = this.getHealScale ? this.getHealScale() : 1.0;
        const waveCap = pl.stats.maxHp * 0.065 * hScale;
        for (let i = 0; i < nearby.length; i++) {
            const e = nearby[i];
            if (!e || e.dead) continue;
            const dx = e.x - pl.x, dy = e.y - pl.y;
            if (dx * dx + dy * dy <= radSq) {
                if (type === 'red') {
                    if (!e.isPursuer) {
                        e.takeDamage(avgDmg * 0.85, pl, false, false);
                        if (!e.burnInstances) e.burnInstances = [];
                        e.burnInstances.push({ dps: avgDmg * 0.32, timer: 3.0 });
                    }
                } else if (type === 'blue') {
                    e.slowedTimer = Math.max(e.slowedTimer || 0, 2.4);
                    e.slowMult = Math.min(e.slowMult !== undefined ? e.slowMult : 1.0, 0.60);
                    e.slowType = 'blue';
                    if (!e.isPursuer) e.takeDamage(avgDmg * 0.35, pl, false, false);
                } else if (type === 'green') {
                    if (!e.isPursuer) {
                        e.takeDamage(avgDmg * 0.32, pl, false, false);
                        const units = (e.isBoss || e.isMegaElite) ? 3 : 1;
                        const gain = Math.min(waveCap - healed, pl.stats.maxHp * 0.015 * units * hScale);
                        if (gain > 0) {
                            healed += gain;
                            pl.stats.hp = Math.min(pl.stats.maxHp, pl.stats.hp + gain);
                        }
                    }
                }
            }
        }
        if (healed > 0) {
            this.getFloatingText().spawn(pl.x, pl.y + 22, `+${Math.max(1, Math.round(healed))} HP`, '#4ade80', 22, false);
        }
    },
    updateTotemTethers(dt) {
        if (!this.totemTetherMeshes) return;
        const pl = this.player;
        if (!pl || pl.dead || !pl.modifiers || !pl.modifiers.monolithTether || !this.totems) {
            for (let i = 0; i < this.totemTetherMeshes.length; i++) this.totemTetherMeshes[i].visible = false;
            return;
        }
        if (!this._tetherStanding) this._tetherStanding = [];
        if (!this._tetherPairs) this._tetherPairs = [];
        if (!this._tetherTmpCol) this._tetherTmpCol = new THREE.Color();
        const standing = this._tetherStanding;
        standing.length = 0;
        for (let i = 0; i < this.totems.length; i++) {
            const t = this.totems[i];
            if (t.active && t.state === 'active') standing.push(t);
        }
        const pairs = this._tetherPairs;
        pairs.length = 0;
        const maxPairs = this.totemTetherMeshes.length;
        const maxDistSq = 480 * 480;
        for (let i = 0; i < standing.length && (pairs.length >> 1) < maxPairs; i++) {
            for (let j = i + 1; j < standing.length && (pairs.length >> 1) < maxPairs; j++) {
                const a = standing[i], b = standing[j];
                const dx = b.x - a.x, dy = b.y - a.y;
                if (dx * dx + dy * dy <= maxDistSq) { pairs.push(a, b); }
            }
        }
        const pairCount = pairs.length >> 1;
        for (let i = 0; i < maxPairs; i++) {
            const mesh = this.totemTetherMeshes[i];
            if (i >= pairCount) { mesh.visible = false; continue; }
            const a = pairs[i * 2], b = pairs[i * 2 + 1];
            const dx = b.x - a.x, dz = b.y - a.y;
            const dist = Math.hypot(dx, dz) || 1;
            const pulse = 1.0 + Math.sin((this.playTime || 0) * 14 + i * 2.1) * 0.28;
            mesh.position.set((a.x + b.x) * 0.5, 34, (a.y + b.y) * 0.5);
            mesh.rotation.set(0, -Math.atan2(dz, dx), 0);
            mesh.scale.set(dist, 3.6 * pulse, 3.6 * pulse);
            if (a.type === 'chroma' || b.type === 'chroma') {
                mesh.material.color.setHSL((((this.playTime || 0) * 0.45) + i * 0.25) % 1.0, 0.95, 0.62);
            } else {
                const colA = ESSENCE_COLORS[a.type] || 0xfde047;
                const colB = ESSENCE_COLORS[b.type] || 0xfde047;
                mesh.material.color.setHex(colA).lerp(this._tetherTmpCol.setHex(colB), 0.5);
            }
            mesh.visible = true;
        }
        if (pairCount === 0) return;
        this._totemTetherTick = (this._totemTetherTick || 0) + dt;
        if (this._totemTetherTick < 0.25) return;
        this._totemTetherTick -= 0.25;
        const standingCount = (typeof pl.getActiveTotemCount === 'function') ? pl.getActiveTotemCount() : 0;
        const triadMult = (pl.modifiers && pl.modifiers.totemSovereignty && standingCount >= 2) ? 1.20 : 1.0;
        const activeTotemMult = (pl.modifiers && pl.modifiers.totemActiveBonus) ? (1.0 + standingCount * pl.modifiers.totemActiveBonus) : 1.0;
        const avgDmg = ((pl.stats.minDmg + pl.stats.maxDmg) * 0.5) * pl.modifiers.dmgMult * ((pl.modifiers && pl.modifiers.totemDmgMult) || 1.0) * triadMult * activeTotemMult;
        const tickDmg = avgDmg * 0.65 * 0.25;
        for (let pIdx = 0; pIdx < pairCount; pIdx++) {
            const a = pairs[pIdx * 2], b = pairs[pIdx * 2 + 1];
            const mx = (a.x + b.x) * 0.5, my = (a.y + b.y) * 0.5;
            const halfLen = (Math.hypot(b.x - a.x, b.y - a.y) * 0.5) + 40;
            const nearby = this.enemyGrid ? this.enemyGrid.findNearby({ x: mx, y: my }, halfLen) : [];
            const abx = b.x - a.x, aby = b.y - a.y;
            const abLenSq = Math.max(1, abx * abx + aby * aby);
            for (let i = 0; i < nearby.length; i++) {
                const e = nearby[i];
                if (!e || e.dead || e.isEssencePod) continue;
                const tProj = Math.max(0, Math.min(1, ((e.x - a.x) * abx + (e.y - a.y) * aby) / abLenSq));
                const cx = a.x + abx * tProj, cy = a.y + aby * tProj;
                const hitR = (e.radius || 14) + 18;
                const ex = e.x - cx, ey = e.y - cy;
                if (ex * ex + ey * ey <= hitR * hitR) {
                    if (!e.isPursuer) e.takeDamage(tickDmg, pl, false, false);
                    if (a.type === 'red' || b.type === 'red' || a.type === 'chroma' || b.type === 'chroma') {
                        if (!e.isPursuer) {
                            if (!e.burnInstances) e.burnInstances = [];
                            if (e.burnInstances.length < 4) e.burnInstances.push({ dps: avgDmg * 0.22, timer: 2.0 });
                        }
                    }
                    if (a.type === 'blue' || b.type === 'blue' || a.type === 'chroma' || b.type === 'chroma') {
                        e.slowedTimer = Math.max(e.slowedTimer || 0, 1.8);
                        e.slowMult = Math.min(e.slowMult !== undefined ? e.slowMult : 1.0, 0.60);
                        e.slowType = 'blue';
                    }
                    if ((a.type === 'green' || b.type === 'green' || a.type === 'chroma' || b.type === 'chroma') && !e.isPursuer && pl.stats.hp < pl.stats.maxHp) {
                        pl.stats.hp = Math.min(pl.stats.maxHp, pl.stats.hp + pl.stats.maxHp * 0.004 * (this.getHealScale ? this.getHealScale() : 1.0));
                    }
                }
            }
        }
    },
   getDashLine() {
        let startIdx = this._dashLineIdx;
        do {
            let d = this.dashLines[this._dashLineIdx];
            this._dashLineIdx = (this._dashLineIdx + 1) % this.dashLines.length;
            if (!d.active) return d;
        } while (this._dashLineIdx !== startIdx);
        let fallback = this.dashLines[this._dashLineIdx];
        this._dashLineIdx = (this._dashLineIdx + 1) % this.dashLines.length;
        return fallback;
    },

 getHealScale() {
        let baseScale = this.floor <= 12 ? 1.0 : Math.max(0.78, 1.0 - (this.floor - 12) * 0.02);
        let healBonus = 1.0 + ((this.player && this.player.modifiers && this.player.modifiers.healEfficiencyBonus) ? this.player.modifiers.healEfficiencyBonus : 0);
        if (this.player && this.player.modifiers && this.player.modifiers.synSanctuary && this.player.isNearOwnTotem && this.player.isNearOwnTotem()) {
            healBonus += 0.15;
        }
        return baseScale * healBonus;
    },
    addCombo(amount = 1) {
        let oldCombo = this.combo;
        this.combo += amount * (this.player ? this.player.modifiers.comboStep : 1);
        let baseMaxCombo = (this.player && this.player.modifiers.flowMastery) ? 200 : 100;
        let maxCombo = (this.isCorrupted && this.corruptedType === 'combo') ? 300 : baseMaxCombo;
        this.combo = Math.min(this.combo, maxCombo);
        this.comboMaxTime = 5.0 + (this.player ? this.player.modifiers.comboDecayAdd : 0);

        this.comboTimer = this.comboMaxTime;

        if (this.isCorrupted && this.corruptedType === 'critical_mass') {
            this.addTrauma(0.15 + (this.combo * 0.005));
        }

        if (UI.triggerComboAnim) UI.triggerComboAnim(this.combo);

        const thresholds = this._comboThresholds || (this._comboThresholds = [
            { hit: 25, text: "CARNAGE!", color: "#ffaa00" },
            { hit: 50, text: "UNSTOPPABLE!", color: "#ff3300" },
            { hit: 75, text: "GODLIKE!", color: "#aa00ff" },
            { hit: 100, text: "ULTRA KILL!", color: "#00DDFF" },
            { hit: 200, text: "APOCALYPSE!", color: "#ff00ff" },
            { hit: 300, text: "TRANSCENDENT!", color: "#ffffff" }
        ]);

        for (let i = 0; i < thresholds.length; i++) {
            if (oldCombo < thresholds[i].hit && this.combo >= thresholds[i].hit) {
                if (UI.showAnnouncer) UI.showAnnouncer(thresholds[i].text, thresholds[i].color);
                AudioEngine.playLevelUp();
                this.addTrauma(1.5);
            }
        }
    },
    resetCombo() { this.combo = 0; this.comboTimer = 0; },
   addUltimateCharge(amount) {
        if (!this.ultimateActive) {
            if (SkinSystem.selectedId === 'astral_arcanist') amount *= 1.15;
            if (this.player && this.player.modifiers && this.player.modifiers.ultChargeBonus) {
                amount *= (1.0 + this.player.modifiers.ultChargeBonus);
            }
            this.ultimateCharge = Math.min(100, this.ultimateCharge + amount);
        }
    },

   activateUltimate() {
        if (this.state !== 'PLAYING' || !this.player || this.player.dead) return;
        if (this.ultimateCharge >= 100 && !this.ultimateActive) {
            this.ultimateCharge = 0; this.ultimateActive = true;
            this.ultimateTimer = (10.0 + this.player.modifiers.ascensionDurationAdd) * this.player.modifiers.ultDurationPenalty;
            this.addTrauma(1.2); this.hitStop = 0.3; AudioEngine.playUltimate();
            Haptics.onUltimate();
            if (!SharedMat.spritePurple) {
                SharedMat.spritePurple = new THREE.SpriteMaterial({color: 0xa855f7, map: GLOW_TEX, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, alphaTest: 0.02});
            }
            this.getFloatingText().spawn(this.player.x, this.player.y, "ASCENSIONE!", '#c084fc', 40, true);

            this.spawnLightFlash(this.player.x, this.player.y, 0xa855f7, 9.5, 620, 0.45);
            this.getHazard().spawn(this.player.x, this.player.y, 210, 0.40, 0, 0xc084fc, 'nova_ring');
            let uNova = this.getParticle();
            uNova.spawn(this.player.x, 20, this.player.y, SharedMat.spritePurple, 'nova');
            uNova.baseSize = 220;

            let pCount = AppSettings.isLow ? 8 : (AppSettings.useMobileLimits ? 16 : (AppSettings.isDesktopUltra ? 60 : 32));
            for (let i = 0; i < pCount; i++) {
                let a = (Math.PI * 2 / pCount) * i;
                let mat = (i % 3 === 0) ? SharedMat.spritePink : ((i % 3 === 1) ? SharedMat.spritePurple : SharedMat.spriteWhite);
                let p = this.getParticle();
                p.spawn(this.player.x, 18, this.player.y, mat, (i % 2 === 0 ? 'flame' : 'spark'), a);
                p.vy = MathUtils.randomRange(60, 190);
            }
            if (typeof UI !== 'undefined' && UI.triggerPulseClass && UI.els.btnUlt) {
                UI.triggerPulseClass(UI.els.btnUlt, 'anim-hud-pop');
            }
            if (this.player) {
                this.player.updateAppearance();
                if (this.player.modifiers && this.player.modifiers.janusMirror) {
                    this.player.spawnJanusClone('ultimate');
                }
            }
        }
    },

   addTrauma(amount) { if (!AppSettings.screenShake) return; this.trauma = Math.min(this.trauma + amount, 1.0); },

  updateShadowConfig() {
        if (!this.dirLight || !this.renderer) return;
        const enabled = AppSettings.shadowsEnabled;
        const prevEnabled = this.renderer.shadowMap.enabled;
        this.renderer.shadowMap.enabled = enabled;
        this.renderer.shadowMap.type = isTouchDevice ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;

        if (enabled) {
            const targetMapSize = isTouchDevice ? 1024 : 1536;
            const aspect = (this.width && this.height) ? (this.width / this.height) : 1.0;
            // Frustum calibrato sull'inquadratura reale (include la diagonale a 45° su smartphone verticale)
            let halfW, halfH;
            if (isTouchDevice) {
                halfW = aspect < 1.0 ? 720 : 900;
                halfH = aspect < 1.0 ? 740 : 720;
            } else {
                halfW = 920;
                halfH = 780;
            }

            const sc = this.dirLight.shadow.camera;
            sc.left = -halfW; sc.right = halfW;
            sc.top = halfH; sc.bottom = -halfH;
            sc.near = 250; sc.far = 2150;
            sc.updateProjectionMatrix();

            this._shadowStepU = (2 * halfW) / targetMapSize;
            this._shadowStepV = (2 * halfH) / (targetMapSize * 0.87038828);

            // normalBias calibrato per risoluzione shadow map mobile (1024) e PC (1536): zero acne e ombre incollate alla base
            this.dirLight.shadow.bias = isTouchDevice ? -0.00025 : -0.0002;
            this.dirLight.shadow.normalBias = isTouchDevice ? 0.80 : 0.65;
            this.dirLight.shadow.radius = AppSettings.useMobileLimits ? 1.0 : (AppSettings.isMega ? 1.25 : 1.4);

            if (this.dirLight.shadow.mapSize.width !== targetMapSize) {
                this.dirLight.shadow.mapSize.set(targetMapSize, targetMapSize);
                if (this.dirLight.shadow.map) {
                    this.dirLight.shadow.map.dispose();
                    this.dirLight.shadow.map = null;
                }
            }
        } else if (this.dirLight.shadow && this.dirLight.shadow.map) {
            // Libera subito VRAM su smartphone quando si esce da Ultra
            this.dirLight.shadow.map.dispose();
            this.dirLight.shadow.map = null;
        }

        if (prevEnabled !== enabled && this.scene) {
            this.renderer.shadowMap.needsUpdate = true;
            this.scene.traverse(obj => {
                if ((obj.isMesh || obj.isInstancedMesh) && obj.material) {
                    if (Array.isArray(obj.material)) obj.material.forEach(m => m.needsUpdate = true);
                    else obj.material.needsUpdate = true;
                }
            });
        }
    },

    resize() {
        const vp = AppSettings.getViewportSize();
        const pr = AppSettings.getTargetPixelRatio();
        this.width = vp.width; this.height = vp.height;
        this.renderer.setPixelRatio(pr);
        this.renderer.setSize(this.width, this.height);
        this.camera.aspect = this.width / this.height; this.camera.updateProjectionMatrix();

        let dpr = AppSettings.getTargetUiDpr();
        this.uiCanvas.width = Math.floor(this.width * dpr);
        this.uiCanvas.height = Math.floor(this.height * dpr);
        if (this.uiCtx) {
            this.uiCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
            this.uiCtx.imageSmoothingEnabled = false;
        }

        if (this.composer) {
            this.composer._pixelRatio = pr;
            this.composer.setSize(this.width, this.height);
        }
        if (this.bloomPass) {
            const bloomDiv = 2;
            this.bloomPass.setSize(Math.max(1, Math.floor((this.width * pr) / bloomDiv)), Math.max(1, Math.floor((this.height * pr) / bloomDiv)));
        }
        if (this.ultraPostPass && this.ultraPostPass.uniforms && this.ultraPostPass.uniforms.uResolution) {
            this.ultraPostPass.uniforms.uResolution.value.set(Math.max(1, Math.floor(this.width * pr)), Math.max(1, Math.floor(this.height * pr)));
        }
        if (this.ambientGpuMat && this.ambientGpuMat.uniforms && this.ambientGpuMat.uniforms.uSizeScale) {
            this.ambientGpuMat.uniforms.uSizeScale.value = 1950.0 * pr;
        }
        if (this.scene && this.scene.fog && !(this.isCorrupted && this.corruptedType === 'darkness')) {
            let fScale = Math.max(1.05, this.getMobileAspectScale());
            this.scene.fog.near = 700 * fScale;
            this.scene.fog.far = 1850 * fScale;
        }
        this.updateShadowConfig();
    },
    setupInputs() {
        if (!isTouchDevice && typeof GamepadSystem !== 'undefined') GamepadSystem.init();
        window.addEventListener('keydown', e => {
            const k = e.key ? e.key.toLowerCase() : '';
            this.keys[k] = true;
            if ((e.code === 'Space' || e.key === 'Enter') && !isTouchDevice) {
                const initEl = document.getElementById('initScreen');
                const startTxt = document.getElementById('startText');
                if (initEl && !initEl.classList.contains('hidden') && startTxt && !startTxt.classList.contains('hidden')) {
                    e.preventDefault();
                    initEl.click();
                    return;
                }
            }
            if (e.code === 'Space' && this.state === 'PLAYING' && this.player && !this.player.dead) this.player.dash();
            if ((e.code === 'ShiftLeft' || e.code === 'ShiftRight') && this.state === 'PLAYING' && this.player && !this.player.dead) this.player.activateShield();
            if (e.code === 'KeyQ' && !e.ctrlKey && !e.altKey && !e.metaKey && this.state === 'PLAYING' && this.player && !this.player.dead) {
                this.player.activateTotem();
            }
            if (e.code === 'Escape') {
                if (this.state === 'PLAYING') UIManager.togglePause();
                else if (UIManager.closeTopModal()) return;
                else if (this.state === 'PAUSED') UIManager.togglePause();
            }
        });
        window.addEventListener('keyup', e => { this.keys[e.key ? e.key.toLowerCase() : ''] = false; });
        window.addEventListener('blur', () => {
            for (const k in this.keys) this.keys[k] = false;
            this.mouse.leftDown = false;
            this.mouse.rightDown = false;
        });
        window.addEventListener('mousemove', e => { this.mouse.x = e.clientX; this.mouse.y = e.clientY; });
        window.addEventListener('mousedown', e => { if (e.button === 0) this.mouse.leftDown = true; if (e.button === 2) { this.mouse.rightDown = true; this.activateUltimate(); } });
        window.addEventListener('mouseup', e => { if (e.button === 0) this.mouse.leftDown = false; if (e.button === 2) this.mouse.rightDown = false; });
        window.addEventListener('contextmenu', e => e.preventDefault());
    },
   spawnSpecificEnemy(x, y, difficulty) {
        const f = this.floor || 1;
        const countAlive = (t) => {
            let c = 0;
            for (let i = 0; i < this.enemies.length; i++) {
                if (!this.enemies[i].dead && this.enemies[i].type === t) c++;
            }
            return c;
        };

        const r = Math.random();
        let type = 'goblin';

        if (f === 1) {
            if (r > 0.44) type = 'orc';
            if (r > 0.74) type = 'skeleton_archer';
        } else if (f === 2) {
            if (r > 0.34) type = 'orc';
            if (r > 0.58) type = 'skeleton_archer';
            if (r > 0.78) type = 'slime';
        } else if (f === 3) {
            if (r > 0.30) type = 'orc';
            if (r > 0.50) type = 'skeleton_archer';
            if (r > 0.68) type = 'slime';
            if (r > 0.84) type = 'ring_walker';
        } else if (f <= 5) {
            if (r > 0.24) type = 'orc';
            if (r > 0.42) type = 'skeleton_archer';
            if (r > 0.57) type = 'slime';
            if (r > 0.70) type = 'ring_walker';
            if (r > 0.82) type = 'mage';
            if (r > 0.91) type = 'leaper';
        } else if (f <= 7) {
            if (r > 0.18) type = 'orc';
            if (r > 0.33) type = 'skeleton_archer';
            if (r > 0.46) type = 'slime';
            if (r > 0.58) type = 'ring_walker';
            if (r > 0.70) type = 'mage';
            if (r > 0.80) type = 'leaper';
            if (r > 0.89) type = 'golem';
            if (f >= 7 && r > 0.95) type = 'pyromancer';
        } else {
            if (r > 0.15) type = 'orc';
            if (r > 0.28) type = 'skeleton_archer';
            if (r > 0.39) type = 'slime';
            if (r > 0.50) type = 'ring_walker';
            if (r > 0.62) type = 'mage';
            if (r > 0.72) type = 'leaper';
            if (r > 0.81) type = 'golem';
            if (r > 0.89) type = 'pyromancer';
            if (r > 0.94) type = 'fire_demon';
        }
if (this.floor >= 3 && type !== 'dark_prophet' && Math.random() < (this.floor <= 5 ? 0.14 : 0.11)) {
            type = 'roller';
        }

        if (f >= 4 && type === 'mage' && Math.random() < 0.42 && countAlive('trapper') < 2) {
            type = 'trapper';
        }

        const maxWalkers = Math.min(3, 1 + Math.floor(f / 5));
        const maxGolems = Math.min(3, 1 + Math.floor(f / 5));
        const maxDemons = Math.min(2, 1 + Math.floor((f - 6) / 5));
        if (type === 'ring_walker' && countAlive('ring_walker') >= maxWalkers) type = 'skeleton_archer';
        if (type === 'golem' && countAlive('golem') >= maxGolems) type = 'orc';
        if (type === 'fire_demon' && countAlive('fire_demon') >= maxDemons) type = 'mage';

        const maxFloorProphets = Math.min(3, 1 + Math.floor((f - 4) / 4));
        if (f >= 6 && Math.random() < 0.05 && this.floorProphets < maxFloorProphets && countAlive('dark_prophet') < 2) {
            type = 'dark_prophet';
            this.floorProphets++;
        }

        let enemy = this.getEnemy();
        if (!enemy) return;
        enemy.spawn(x, y, type, difficulty);
        this.enemies.push(enemy);
        this.enemyGrid.insert(enemy);
    },
    spawnEnemy() {
        let pos = this.map.getRandomFloorTile(); let attempts = 0;
        while(MathUtils.distance({x: pos.x*TILE_SIZE, y: pos.y*TILE_SIZE}, this.player) < TILE_SIZE * 8 && attempts < 50) { pos = this.map.getRandomFloorTile(); attempts++; }
        let prog = this.floorMaxKills > 0 ? (this.floorKills / this.floorMaxKills) : 0;
        let difficulty = this.floor + prog * 0.85;
        this.spawnSpecificEnemy(pos.x * TILE_SIZE + TILE_SIZE/2, pos.y * TILE_SIZE + TILE_SIZE/2, difficulty);
    },
    getMaxActiveEnemies() {
        let baseCap = isTouchDevice ? 22 : 35;

        if (this.floor <= 4) return baseCap;

        let reduction = Math.floor((this.floor - 4) * (isTouchDevice ? 0.6 : 0.9));
        let minCap = isTouchDevice ? 16 : 26;
        return Math.max(minCap, baseCap - reduction);
    },
    getFloorSpawnSurplus() {
        return 5;
    },
    spawnEnemies() {
        let maxActiveEnemies = this.getMaxActiveEnemies();
        let spawnTarget = this.floorMaxKills + this.getFloorSpawnSurplus();
        let initialSpawns = Math.min(maxActiveEnemies, spawnTarget);

        for(let i=0; i<initialSpawns; i++) {
            this.spawnEnemy();
        }
    },
  getMobileAspectScale() {
        let aspect = (this.width && this.height) ? (this.width / this.height) : 0.5;
        let shortSide = Math.min(this.width || 390, this.height || 390);

        let smallPhoneBoost = isTouchDevice ? MathUtils.clamp(shortSide / 410, 0.86, 1.0) : 1.0;
        if (AppSettings.orientation === 'landscape' && aspect > 1.0) {

            return (isTouchDevice ? 0.51 : 0.76) * smallPhoneBoost;
        }
        if (!isTouchDevice) return 1.0;

        let portScale = aspect < 0.65 ? Math.min(0.92, 0.82 + (0.65 - aspect) * 0.42) : 0.82;
        return portScale * smallPhoneBoost;
    },

    snapCamera() {
        let mScale = this.getMobileAspectScale();
        let isLandMobile = (AppSettings.orientation === 'landscape' && this.width > this.height);
        let camY = (isTouchDevice ? 750 : 600) * mScale;
        let distFactor = isLandMobile ? (mScale * 0.88) : mScale;
        let camZ = this.player.y + (isTouchDevice ? 500 : 400) * distFactor;
        let lookZOff = isLandMobile ? -8 : 0;
        this._camFocusX = this.player.x;
        this._camFocusZ = this.player.y;
        this._camLeadX = 0;
        this._camLeadZ = 0;
        this._camZoom = 1.0;
        this.camera.position.set(this.player.x, camY, camZ);
        this.camera.lookAt(this.player.x, 0, this.player.y + lookZOff);
        InteractiveGrassSystem.uniforms.uCamPos.value.copy(this.camera.position);
        if (this.dirLight) {
            this.dirLight.position.set(this.player.x - 400, 1000, this.player.y - 540);
            this.dirLight.target.position.set(this.player.x, 0, this.player.y - 140);
        }
    },

    updateCamera(dt) {
        if (!this.player) return;

        let targetZoom = Game.ultimateActive ? 0.90 : 1.0;
        if (this._camZoom === undefined) this._camZoom = 1.0;
        this._camZoom += (targetZoom - this._camZoom) * (1.0 - Math.exp(-dt * 4.0));

        let shakeX = 0, shakeY = 0, shakeZ = 0;
        if (this.trauma > 0) {
            let shakeForce = this.trauma * this.trauma * 6.5;
            shakeX = MathUtils.randomRange(-shakeForce, shakeForce);
            shakeY = MathUtils.randomRange(-shakeForce * 0.5, shakeForce * 0.5);
            shakeZ = MathUtils.randomRange(-shakeForce, shakeForce);
            this.trauma = Math.max(0, this.trauma - dt * 3.2);
        }

        // 3. LUCE DIREZIONALE CON TEXEL-SNAPPING IN SPAZIO LUCE (Zero tremolio e zero scatti sulle ombre statiche)
        if (this.dirLight && AppSettings.shadowsEnabled) {
            let fx = (this._camFocusX !== undefined) ? this._camFocusX : this.player.x;
            let fz = ((this._camFocusZ !== undefined) ? this._camFocusZ : this.player.y) - 140;
            let stepU = this._shadowStepU || 1.2;
            let stepV = this._shadowStepV || 1.5;
            let d1 = Math.round(((fz - fx) * 0.70710678) / stepU) * stepU;
            let d2 = Math.round(((fx + fz) * 0.70710678) / stepV) * stepV;
            let snapX = (d2 - d1) * 0.70710678;
            let snapZ = (d2 + d1) * 0.70710678;
            this.dirLight.position.set(snapX - 400, 1000, snapZ - 400);
            this.dirLight.target.position.set(snapX, 0, snapZ);
        }

        if (this.state !== 'WARPING_OUT') {
            let targetFov = Game.ultimateActive ? 54 : 50;
            if (Math.abs(targetFov - this.camera.fov) > 0.05) {
                this.camera.fov += (targetFov - this.camera.fov) * (1.0 - Math.exp(-dt * 6.0));
                this.camera.updateProjectionMatrix();
            }
        }

        if (Game.arenaEvolution) {
            if (!Game._colorDarkRed) {
                Game._colorDarkRed = new THREE.Color(0x3a0010);
                Game._colorBrightRed = new THREE.Color(0xff1100);
                Game._colorPitchBlack = new THREE.Color(0x050000);
            }
            this.ambientLight.intensity += (0.12 - this.ambientLight.intensity) * dt * 1.5;
            this.ambientLight.color.lerp(Game._colorDarkRed, dt * 0.4);
            if (this.dirLight) {
                this.dirLight.intensity += (0.15 - this.dirLight.intensity) * dt;
                this.dirLight.color.lerp(Game._colorBrightRed, dt * 0.4);
            }
            if (this.rimLight) {
                this.rimLight.intensity += (0.0 - this.rimLight.intensity) * Math.min(1, dt * 1.5);
            }
            if (this.scene.environment) this.scene.environment = null;
            this.scene.background.lerp(Game._colorPitchBlack, dt * 0.4);
            if (this.scene.fog) this.scene.fog.color.lerp(Game._colorPitchBlack, dt * 0.4);
        } else if (Game.bossLightClear) {
            const themeIdx = this.currentThemeIndex || 0;
            const currentTheme = MAP_THEMES[themeIdx] || MAP_THEMES[0];
            const normalSpec = this.getThemeMaterialSpec(themeIdx);
            if (!Game._colorNormalDir) {
                Game._colorNormalDir = new THREE.Color();
                Game._colorNormalGround = new THREE.Color();
                Game._colorNormalFog = new THREE.Color();
            }
            Game._colorNormalDir.setHex(currentTheme.dirLight);
            Game._colorNormalGround.setHex(currentTheme.ambient || currentTheme.fog);
            Game._colorNormalFog.setHex(currentTheme.fog);

            const step = Math.min(1, dt * 1.6);
            if (this.ambientLight) {
                this.ambientLight.intensity += (normalSpec.ambInt - this.ambientLight.intensity) * step;
                this.ambientLight.color.lerp(Game._colorNormalDir, step);
                if (this.ambientLight.groundColor) {
                    this.ambientLight.groundColor.lerp(Game._colorNormalGround, step);
                }
            }
            if (this.dirLight) {
                this.dirLight.intensity += (normalSpec.dirInt - this.dirLight.intensity) * step;
                this.dirLight.color.lerp(Game._colorNormalDir, step);
            }
            if (this.rimLight) {
                const targetRim = (typeof AppSettings !== 'undefined' && AppSettings.isUltraPC) ? (isTouchDevice ? 0.12 : 0.18) : 0.0;
                this.rimLight.intensity += (targetRim - this.rimLight.intensity) * Math.min(1, dt * 1.4);
            }
            if (typeof PcUltraGraphics !== 'undefined' && typeof AppSettings !== 'undefined' && AppSettings.isUltraPC && this.scene && !this.scene.environment) {
                PcUltraGraphics.applyEnvironment(themeIdx);
            }
            if (this.scene.background) {
                this.scene.background.lerp(Game._colorNormalFog, step);
            }
            if (this.scene.fog) {
                const camScale = Math.max(0.62, this.getMobileAspectScale());
                const camDist = (isTouchDevice ? 1150 : 750) * camScale;
                const normalFogNear = camDist - (themeIdx === 2 ? 115 : (themeIdx === 1 ? 90 : 100));
                const normalFogFar = camDist + (themeIdx === 2 ? 440 : 480);
                this.scene.fog.color.lerp(Game._colorNormalFog, step);
                this.scene.fog.near += (normalFogNear - this.scene.fog.near) * step;
                this.scene.fog.far += (normalFogFar - this.scene.fog.far) * step;
            }
            const targetMistOp = this.getMistOpacity ? this.getMistOpacity(themeIdx) : 0;
            if (this.mistMat1) {
                this.mistMat1.opacity += (targetMistOp - this.mistMat1.opacity) * step;
            }
            if (this.mistMat2) {
                this.mistMat2.opacity += (targetMistOp - this.mistMat2.opacity) * step;
            }
            if (window.GLOBAL_FOG_MAT && normalSpec.fogOp !== undefined) {
                window.GLOBAL_FOG_MAT.opacity += (normalSpec.fogOp - window.GLOBAL_FOG_MAT.opacity) * step;
            }
        }

        // 6. TELECAMERA COMFORT: Segue il giocatore con precisione ma filtra i micro-scatti,
        // usando un leggerissimo anticipo basato SOLO sul passo di corsa (mai sulla rotazione della mira!)
        if (this._camFocusX === undefined) {
            this._camFocusX = this.player.x;
            this._camFocusZ = this.player.y;
            this._camLeadX = 0;
            this._camLeadZ = 0;
        }

        let moveX = this.player.slideDx || 0;
        let moveZ = this.player.slideDy || 0;
        let isLandMobile = (AppSettings.orientation === 'landscape' && this.width > this.height);
        let leadDistX = isTouchDevice ? (isLandMobile ? 42.0 : 32.0) : 18.0;
        let leadDistZ = isTouchDevice ? (isLandMobile ? 28.0 : 32.0) : 18.0;
        let leadSmooth = 1.0 - Math.exp(-dt * 4.2);
        this._camLeadX += (moveX * leadDistX - this._camLeadX) * leadSmooth;
        this._camLeadZ += (moveZ * leadDistZ - this._camLeadZ) * leadSmooth;

        let posSmooth = 1.0 - Math.exp(-dt * 14.0);
        this._camFocusX += ((this.player.x + this._camLeadX) - this._camFocusX) * posSmooth;
        this._camFocusZ += ((this.player.y + this._camLeadZ) - this._camFocusZ) * posSmooth;

        let mScale = this.getMobileAspectScale();
        let distFactor = isLandMobile ? (mScale * 0.88) : mScale;
        let baseHeight = (isTouchDevice ? 750 : 600) * mScale * this._camZoom;
        let baseDist = (isTouchDevice ? 500 : 400) * distFactor * this._camZoom;
        let lookZOff = isLandMobile ? -8 : 0;

        this.camera.position.set(this._camFocusX + shakeX, baseHeight + shakeY, this._camFocusZ + baseDist + shakeZ);
        this.camera.lookAt(this._camFocusX + shakeX * 0.25, 0, this._camFocusZ + lookZOff + shakeZ * 0.25);
        InteractiveGrassSystem.uniforms.uCamPos.value.copy(this.camera.position);

        if (this.mistSystem && this.player) {
            const anchorX = (this._camFocusX !== undefined) ? this._camFocusX : this.player.x;
            const anchorZ = (this._camFocusZ !== undefined) ? this._camFocusZ : this.player.y;
            this.mistSystem.position.x = anchorX;
            this.mistSystem.position.z = anchorZ;
            this.mistWindTime = (this.mistWindTime || 0) + dt;

            if (this.mistMat1 && this.mistMat1.uniforms) {
                const u = this.mistMat1.uniforms;
                const t = this.mistWindTime;
                const iceF = u.uIceFactor ? u.uIceFactor.value : 0.0;
                const windMult = 1.0 + iceF * 0.45;
                this._mistDrift1X = ((this._mistDrift1X || 0) + dt * 0.012 * windMult) % 1;
                this._mistDrift1Z = ((this._mistDrift1Z || 0) + dt * 0.008 * windMult) % 1;
                this._mistDrift2X = ((this._mistDrift2X || 0) - dt * 0.020 * windMult) % 1;
                this._mistDrift2Z = ((this._mistDrift2Z || 0) + dt * 0.015 * windMult) % 1;
                u.uOff1.value.set(this._mistDrift1X, this._mistDrift1Z + Math.sin(t * 0.22) * 0.010);
                u.uOff2.value.set(this._mistDrift2X, this._mistDrift2Z);
                u.uOpacity.value = this.mistMat1.opacity * (0.92 + 0.08 * Math.sin(t * 0.35));
                u.uPlayerPos.value.set(anchorX, anchorZ);
                u.uTime.value = t;
                if (this.map) {
                    u.uMapSize.value.set(this.map.width * TILE_SIZE, this.map.height * TILE_SIZE);
                }
            }
            this.mistSystem.visible = !AppSettings.isLow;
        }
        if (this.snowSystem && this.snowSystem.visible && this.snowMat) {
            this.snowTime = (this.snowTime || 0) + dt;
            this.snowMat.uniforms.uTime.value = this.snowTime;
            this.snowMat.uniforms.uFocusPos.value.set(this._camFocusX, this._camFocusZ);
        }
        if (this.ambientGpuSystem && this.ambientGpuSystem.visible && this.ambientGpuMat) {
            this.ambientTime = (this.ambientTime || 0) + dt;
            this.ambientGpuMat.uniforms.uTime.value = this.ambientTime;
            this.ambientGpuMat.uniforms.uFocusPos.value.set(this._camFocusX, this._camFocusZ);
        }
    },

    updateMouseWorld() {
        if (isTouchDevice) return;
        this._vec2.set((this.mouse.x / this.width) * 2 - 1, -(this.mouse.y / this.height) * 2 + 1);
        this.raycaster.setFromCamera(this._vec2, this.camera); this.raycaster.ray.intersectPlane(this._plane, this._vec3);
        if (this._vec3) { this.mouse.worldX = this._vec3.x; this.mouse.worldY = this._vec3.z; }
    },
loop(timestamp) {

        if (document.hidden) {
            this._loopRunning = false;
            return;
        }
        this._loopRunning = true;
        if (!isTouchDevice && typeof GamepadSystem !== 'undefined') GamepadSystem.poll(timestamp);

        let targetFps = AppSettings.fpsCap;
        if (this.state === 'MENU' || this.state === 'DEAD') {
            targetFps = 30;
        } else if (this.state === 'FLOOR_TRANSITION' || this.state === 'RELIC_SELECTION' || this.state === 'PAUSED') {
            targetFps = 15;
        }
        this.frameInterval = 1000 / targetFps;

        if (this.frameInterval > 0) {
            if (!this.lastDrawTime) this.lastDrawTime = timestamp;
            const elapsed = timestamp - this.lastDrawTime;
            if (elapsed < this.frameInterval - 1.5) {
                requestAnimationFrame(this._boundLoop);
                return;
            }
            this.lastDrawTime = timestamp - (elapsed >= this.frameInterval ? (elapsed % this.frameInterval) : 0);
        }

        if (!this.lastTime) this.lastTime = timestamp;
        let frameTime = (timestamp - this.lastTime) / 1000;
        this.lastTime = timestamp;

        if (this.state === 'MENU') {
            TitleSystem.active = true;
            TitleSystem.update(frameTime);
        } else {
            TitleSystem.active = false;
        }

        if (this.state === 'DEAD') {
            if (typeof DeathSceneSystem !== 'undefined') DeathSceneSystem.update(frameTime);
            this.accumulator = 0;
            requestAnimationFrame(this._boundLoop);
            return;
        }

        let currentMaxTimeStep = (this.state === 'WARPING_OUT' || this.state === 'WARPING_IN') ? 0.03 : MAX_TIME_STEP;
        if (frameTime > currentMaxTimeStep) frameTime = currentMaxTimeStep;

        this.fpsFrames++;
        if (timestamp > this.fpsLastTime + 1000) {
            let fps = Math.round((this.fpsFrames * 1000) / (timestamp - this.fpsLastTime));
            let fpsEl = UI.els.fpsValue;
            if (fpsEl) {
                fpsEl.innerText = fps;
                if (fps >= 50) fpsEl.className = "text-green-400 ml-1";
                else if (fps >= 30) fpsEl.className = "text-yellow-400 ml-1";
                else fpsEl.className = "text-red-500 animate-pulse ml-1";
            }

            // AUTO-DEGRADE GRADUALE: Se Android strozza la CPU per il calore (< 25 FPS medi), scala di 1 livello alla volta
            if (isTouchDevice && fps < 25 && this.state === 'PLAYING') {
                this.lowFpsCounter = (this.lowFpsCounter || 0) + 1;
                if (this.lowFpsCounter > 4 && AppSettings.mode > 0) {
                    AppSettings.mode = Math.max(0, AppSettings.mode - 1);
                    AppSettings.applyGraphics();
                    if (typeof UIManager !== 'undefined') UIManager.updateOptionsUI();
                    Game.getFloatingText().spawn(this.player.x, this.player.y, AppSettings.mode > 0 ? "GRAFICA OTTIMIZZATA" : "RISPARMIO BATTERIA ATTIVATO", '#ffaa00', 40, true);
                    this.lowFpsCounter = (AppSettings.mode === 0) ? -999 : -5;
                }
            } else if (this.lowFpsCounter > 0) {
                this.lowFpsCounter = 0;
            } else if (this.lowFpsCounter < 0 && this.lowFpsCounter > -999) {
                this.lowFpsCounter++;
            }

            this.fpsLastTime = timestamp;
            this.fpsFrames = 0;
        }

        if (this.state === 'WARPING_IN') {
            this.warpTimer -= frameTime;
            let progress = 1.0 - (this.warpTimer / 1.0);
            let mods = (this.player && this.player.modifiers) ? this.player.modifiers : {};

           if (this.player && this.player.mesh) {
                this.player.mesh.visible = true;
                this.player.mesh.rotation.y += frameTime * (25 - progress * 10);

                let dropCurve = Math.pow(progress, 3);
                this.player.mesh.position.y = 800 - (800 * dropCurve);

              let baseHeroScale = isTouchDevice ? 1.22 : 1.10;
                let s = Math.max(0.01, progress * baseHeroScale);
                this.player.mesh.scale.setScalar(s);

                this.player.mesh.updateMatrix();
                this.player.mesh.updateMatrixWorld(true);

                if (this.player.shadowMesh && AppSettings.showContactShadows) {
                    this.player.shadowMesh.visible = true;
                    let dropShadowScale = (SkinSystem.selectedId === 'void_walker' ? 30 : 36) * (0.25 + 0.75 * dropCurve);
                    this.player.shadowMesh.position.set(this.player.x + 2, 0.45, this.player.y + 3);
                    this.player.shadowMesh.scale.set(dropShadowScale, 1, dropShadowScale);
                    this.player.shadowMesh.updateMatrix();
                }
            }

            if (this.camera.fov > 50) {
                this.camera.fov -= frameTime * 40;
                if (this.camera.fov < 50) this.camera.fov = 50;
                this.camera.updateProjectionMatrix();
            }

            if (this.frameCount % 2 === 0 && this.player) {
                let fallMats = [];
                if (mods.fireTrail) fallMats.push(SharedMat.spriteRed, SharedMat.spriteYellow);
                if (mods.dashLightning) fallMats.push(SharedMat.spriteWhite, SharedMat.spriteBlue);
                if (mods.explosiveShield) fallMats.push(SharedMat.spritePink, SharedMat.spriteBlackSmoke);
                if (fallMats.length === 0) fallMats.push(SharedMat.spriteBlue);

                let chosenMat = fallMats[(this.frameCount >> 1) % fallMats.length];
                Game.getParticle().spawn(this.player.x, this.player.mesh.position.y, this.player.y, chosenMat, 'trail');
            }
            for (let i = this.activeParticles.length - 1; i >= 0; i--) this.activeParticles[i].update(frameTime);

            this.frameCount++;
            this.updateCamera(frameTime);
            UI.update();

            if (this.warpTimer <= 0) {
                this.state = 'PLAYING';
                this.player.mesh.position.y = 0;
                this.player.mesh.rotation.y = 0;
               this.player.mesh.scale.setScalar(isTouchDevice ? 1.22 : 1.10);
                this.camera.fov = 50;
                this.camera.updateProjectionMatrix();

                Game.addTrauma(2.5);
                Game.spawnDecal(this.player.x, this.player.y, 'scorch');
                let hasCustomArrival = (mods.fireTrail || mods.dashLightning || mods.explosiveShield);
                let pCount = AppSettings.isLow ? 8 : 20;

                if (mods.fireTrail) {

                    let meteorDmg = this.player.stats.maxDmg * 1.5 * this.player.modifiers.dmgMult;
                    Game.getHazard().spawn(this.player.x, this.player.y, 260, 0.45, meteorDmg, 0xff3300, 'nova_ring');
                    Game.spawnLightFlash(this.player.x, this.player.y, 0xff3300, 7.5, 650);
                    for(let i=0; i<pCount; i++) {
                        let a = (Math.PI * 2 / pCount) * i;
                        Game.getParticle().spawn(this.player.x, 8, this.player.y, (i % 2 === 0 ? SharedMat.spriteRed : SharedMat.spriteYellow), 'flame', a);
                    }
                }
                if (mods.dashLightning) {

                    AudioEngine.playShoot('chain_lightning');
                    Game.spawnLightFlash(this.player.x, this.player.y, 0x00ddff, 8.0, 680);
                    for(let j=0; j<4; j++) {
                        let bolt = Game.getParticle();
                        bolt.spawn(this.player.x, 20 + j * 55, this.player.y, SharedMat.spriteWhite, 'nova');
                        bolt.baseSize = 135 - j * 25;
                    }
                    for(let i=0; i<Math.floor(pCount/2); i++) Game.getParticle().spawn(this.player.x, 12, this.player.y, SharedMat.spriteBlue, 'spark');
                }
                if (mods.explosiveShield) {

                    Game.spawnLightFlash(this.player.x, this.player.y, 0xaa00ff, 7.5, 650);
                    let n = Game.getParticle(); n.spawn(this.player.x, 15, this.player.y, SharedMat.spritePink, 'nova'); n.baseSize = 185;
                    for(let i=0; i<Math.floor(pCount/2); i++) {
                        let p = Game.getParticle();
                        p.spawn(this.player.x, 10, this.player.y, (i % 2 === 0 ? SharedMat.spriteBlackSmoke : SharedMat.spritePink), 'dust');
                        p.baseSize = 32;
                    }
                }
                if (!hasCustomArrival) {
                    Game.spawnLightFlash(this.player.x, this.player.y, 0x00DDFF, 6.0, 600);
                    for(let i=0; i<pCount; i++) Game.getParticle().spawn(this.player.x, 5, this.player.y, SharedMat.spriteDust, 'dust');
                    Game.getParticle().spawn(this.player.x, 15, this.player.y, SharedMat.spriteWhite, 'nova');
                }
                AudioEngine.playShoot('explosive_arrow');
            }

            this.draw();
            requestAnimationFrame(this._boundLoop);
            return;
        }
 if (this.state === 'WARPING_OUT') {
            let fixedDelta = frameTime;
            this.warpTimer -= frameTime;
            let progress = Math.max(0, Math.min(1, 1.0 - (this.warpTimer / 1.2)));

            if (this.player && this.player.mesh) {
               if (!this.warpOutInitialized) {
                    this.warpOutInitialized = true;
                    this.player.mesh.visible = true;
                    let pChildren = this.player.mesh.children;
                    for (let c = 0; c < pChildren.length; c++) pChildren[c].visible = true;
                    if (this.player.shieldMesh) this.player.shieldMesh.visible = false;
                    if (this.player.shieldFloorRing) this.player.shieldFloorRing.visible = false;
                    if (this.player.glacialShieldMesh) this.player.glacialShieldMesh.visible = false;
                    if (this.player.overheadCrystal) {
                        this.player.overheadCrystal.visible = false;
                        this.player.overheadCrystalTimer = 0;
                    }
                    if (this.player.shadowMesh) this.player.shadowMesh.visible = false;
                    this.player.isDashing = false;

                    if (this.nextThemeIndex === undefined) {

                        this.nextThemeIndex = this.currentThemeIndex;
                    }

                    let portalColor = this.nextThemeIndex === 2 ? 0x00DDFF : (this.nextThemeIndex === 1 ? 0xff3300 : 0x33ff00);
                    this.portalMat = this.nextThemeIndex === 2 ? SharedMat.spriteBlue : (this.nextThemeIndex === 1 ? SharedMat.spriteRed : SharedMat.spriteGreen);

                    if (!this.portalGroup) {
                        this.portalGroup = new THREE.Group();

                        let ringGeo = new THREE.RingGeometry(0.85, 1.0, 32);
                        this.portalRingMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, side: THREE.DoubleSide });
                        let ring = new THREE.Mesh(ringGeo, this.portalRingMat);

                        let voidGeo = new THREE.CircleGeometry(0.86, 32);
                        this.portalVoidMat = new THREE.MeshBasicMaterial({ color: 0x050505 });
                        let voidMesh = new THREE.Mesh(voidGeo, this.portalVoidMat);
                        voidMesh.position.z = -0.01; // Spinto un filo sotto per non buggare il ring

                        let innerGeo = new THREE.CircleGeometry(0.9, 32);
                        this.portalInnerMat = new THREE.MeshBasicMaterial({ map: GLOW_TEX, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
                        let inner = new THREE.Mesh(innerGeo, this.portalInnerMat);

                        this.portalGroup.add(ring);
                        this.portalGroup.add(voidMesh);
                        this.portalGroup.add(inner);

                        this.portalGroup.rotation.x = -Math.PI / 2;
                        this.scene.add(this.portalGroup);
                    }

                    this.portalRingMat.color.setHex(portalColor);
                    this.portalInnerMat.color.setHex(portalColor);

                    this.portalGroup.position.set(this.player.x, 0.5, this.player.y);
                    this.portalGroup.scale.set(0.01, 0.01, 1);
                    this.portalGroup.visible = true;

                    AudioEngine.playShoot('explosive_arrow');
                }

                if (progress < 0.35) {

                    let jumpProg = progress / 0.35;
                    this.player.mesh.position.y = Math.sin(jumpProg * (Math.PI / 2)) * 60;
                    this.player.mesh.rotation.y += fixedDelta * 5;

                    let pScale = Math.min(1.0, jumpProg * 1.5) * 55;
                    this.portalGroup.scale.set(pScale, pScale, 1);
                    this.portalGroup.rotation.z += fixedDelta * 3;
                    this.portalRingMat.opacity = jumpProg;
                    this.portalInnerMat.opacity = jumpProg;
                } else {

                    let descProg = (progress - 0.35) / 0.65;
                    this.player.mesh.position.y = 60 - Math.pow(descProg, 2) * 150;
                    this.player.mesh.rotation.y += fixedDelta * (25 + descProg * 35);
                    this.player.mesh.scale.setScalar(Math.max(0.01, 1.0 - descProg));

                    this.portalGroup.rotation.z -= fixedDelta * (8 + descProg * 15);
                    if (descProg > 0.8) {
                        let shrink = (1.0 - descProg) / 0.2;
                        this.portalGroup.scale.set(shrink * 55, shrink * 55, 1);
                    }
                }

                this.portalGroup.updateMatrix();
                this.player.mesh.updateMatrix();
                this.player.mesh.updateMatrixWorld(true);
            }

            this.camera.fov += frameTime * 40;
            this.camera.updateProjectionMatrix();

            if (UI.els.bloodVignette) {
                UI.els.bloodVignette.style.transition = 'none';
                UI.els.bloodVignette.style.background = `rgba(5, 5, 10, 1)`;
                UI.els.bloodVignette.style.opacity = progress;
                UI.els.bloodVignette.style.zIndex = '90';
            }

            if (this.frameCount % 2 === 0 && this.portalGroup && this.portalGroup.visible) {
                let p = Game.getParticle();
                let a = Math.random() * Math.PI * 2;
                let d = Math.random() * (this.portalGroup.scale.x * 0.9);
                p.spawn(this.player.x + Math.cos(a)*d, 2, this.player.y + Math.sin(a)*d, this.portalMat || SharedMat.spriteWhite, 'trail');
                p.vy = MathUtils.randomRange(150, 350);
                p.baseSize = MathUtils.randomRange(15, 30);
            }

            for (let i = this.activeParticles.length - 1; i >= 0; i--) this.activeParticles[i].update(frameTime);
            for (let i = 0; i < this.floatingTexts.length; i++) if(this.floatingTexts[i].active) this.floatingTexts[i].update(frameTime);

            this.frameCount++;
            this.updateCamera(frameTime);

            if (this.warpTimer <= 0) {
                if (this.portalGroup) this.portalGroup.visible = false;

                // Nascondiamo fisicamente il giocatore, così non "poppa" a schermo se la UI ha un ritardo
                this.player.mesh.visible = false;

                this.camera.fov = 50;
                this.camera.updateProjectionMatrix();

                // NOTA FONDAMENTALE: NON resettiamo l'opacity della bloodVignette qui!
                // Resterà a "1" coprendo l'intero mondo di gioco per evitare artefatti finché siamo nello Shop.

                if (this.isBossFloor) {
                    this.state = 'RELIC_SELECTION';
                    RelicSystem.showChoices();
                } else {

                    this.state = 'FLOOR_TRANSITION';
                    if (this.isCorrupted && this.corruptedReward === 'relic') {
                        let choices = RelicSystem.getChoices();
                        if (choices.length > 0) {
                            let dropRelic = choices[0];
                            dropRelic.apply(this.player); this.player.relics.push(dropRelic);
                            Game.getFloatingText().spawn(this.player.x, this.player.y, "RELIQUIA OTTENUTA!", '#fbbf24', 50, true);
                        } else {
                            Game.coins += 30;
                            Game.getFloatingText().spawn(this.player.x, this.player.y, "+30 MONETE (LEGGENDARIE COMPLETE)!", '#fbbf24', 40, true);
                        }
                    }
                    window.prepareFloorScreen();
        ShopSystem.updateUI();
        document.getElementById('floorScreen').classList.remove('hidden');
                }
            }
            this.draw();
            requestAnimationFrame(this._boundLoop);
            return;
        }

        // OTTIMIZZAZIONE GPU/CPU: Non renderizzare la scena di gioco 3D se siamo nel Menu, nello Shop, nelle Reliquie o in Pausa!
        if (this.state === 'MENU' || this.state === 'FLOOR_TRANSITION' || this.state === 'RELIC_SELECTION' || this.state === 'PAUSED') {
            this.accumulator = 0;
            requestAnimationFrame(this._boundLoop);
            return;
        }

        this.accumulator += frameTime;
        let updateCount = 0;
        while(this.accumulator >= FIXED_TIME_STEP) {
            let combatDt = (this.hitStop > 0) ? 0 : FIXED_TIME_STEP;
            if (this.hitStop > 0) this.hitStop -= FIXED_TIME_STEP;

            this.update(combatDt, FIXED_TIME_STEP);
            this.accumulator -= FIXED_TIME_STEP;

            updateCount++;
            if (updateCount >= (isTouchDevice ? 3 : 5)) {
                this.accumulator = 0;
                break;
            }
        }
        UI.update();
        this.draw();
        requestAnimationFrame(this._boundLoop);
    },

    setupFloor() {
        SkinSystem.checkFloorUnlock(this.floor);
        if (this.pursuerTimeout) {
            clearTimeout(this.pursuerTimeout);
            this.pursuerTimeout = null;
        }
        this.bossDefeatedTimer = 0; this.bossCountdownDelay = 0; this.isBossFloor = (this.floor % 5 === 0);
        this.floorEndTimer = 0; this.floorEndTriggered = false;
        this.floorProphets = 0;
        this.floorMegaElites = 0;
        this.floorBonusRelics = 0;
        this._bossIsDying = false;
        this._bossMinionKillsSinceEssence = 0;
        if (this.clearPodRespawnSlots) this.clearPodRespawnSlots();
        this.maxActiveEssenceContainers = this.isBossFloor ? 2 : 3;
        if (this.essenceContainers) {
            for (let i = 0, len = this.essenceContainers.length; i < len; i++) {
                if (this.essenceContainers[i].active) this.essenceContainers[i].destroy(true);
            }
        }
        this.enemyGrid = new SpatialHashGrid([[-1000, -1000], [CHUNK_SIZE*TILE_SIZE+1000, CHUNK_SIZE*TILE_SIZE+1000]], [200, 200]);

      // ---> FIX: ESTRAIAMO IL TEMA QUI, PRIMA DI GENERARE LA MAPPA <---
        if (this.currentThemeIndex === undefined) {

            this.currentThemeIndex = Math.floor(Math.random() * MAP_THEMES.length);
        } else if (this.nextThemeIndex !== undefined) {

            this.currentThemeIndex = this.nextThemeIndex;
            this.nextThemeIndex = undefined;
        }

        this.map = new GameMap(CHUNK_SIZE, CHUNK_SIZE); this.map.generate(this.isBossFloor);

       let floorColor = 0xffffff; let mutatorText = "";
        let camScale = Math.max(0.62, this.getMobileAspectScale());
        let camDist = (isTouchDevice ? 1150 : 750) * camScale;

        this.themeTransition = null;

        let currentTheme = MAP_THEMES[this.currentThemeIndex];
        // Riusa l'istanza THREE.Color dello sfondo senza riallocare memoria
        if (!this.scene.background) this.scene.background = new THREE.Color(currentTheme.fog);
        else this.scene.background.setHex(currentTheme.fog);

        if (this.mistSystem) {
            if (!this._mistTintTmp) {
                this._mistTintTmp = new THREE.Color();
                this._edgeTintTmp = new THREE.Color();
                this._skyTintTmp = new THREE.Color(0xe2f0ff);
                this._fogTintTmp = new THREE.Color();
            }
            this.computeMistColors(this.currentThemeIndex, this._mistTintTmp, this._edgeTintTmp);
            if (this.mistMat1) {
                this.mistMat1.color.copy(this._mistTintTmp);
                if (this.mistMat1.uniforms && this.mistMat1.uniforms.uEdgeColor) {
                    this.mistMat1.uniforms.uEdgeColor.value.copy(this._edgeTintTmp);
                }
                if (this.mistMat1.uniforms && this.mistMat1.uniforms.uIceFactor) {
                    this.mistMat1.uniforms.uIceFactor.value = (this.currentThemeIndex === 2) ? 1.0 : 0.0;
                }
                this.mistMat1.opacity = this.getMistOpacity(this.currentThemeIndex);
            }
        }
        if (this.snowSystem) {
            this.snowSystem.visible = (this.currentThemeIndex === 2);
        }
        const initSpec = this.getThemeMaterialSpec(this.currentThemeIndex);
        if (window.GLOBAL_FOG_MAT) {
            window.GLOBAL_FOG_MAT.opacity = initSpec.fogOp;
            if (currentTheme.groundMist) window.GLOBAL_FOG_MAT.color.setHex(currentTheme.groundMist);
        }
        if (window.GLOBAL_DEBRIS_MATS && window.GLOBAL_DEBRIS_MATS[this.currentThemeIndex]) {
            window.GLOBAL_DEBRIS_MAT = window.GLOBAL_DEBRIS_MATS[this.currentThemeIndex];
        }
        if (window.GLOBAL_DEBRIS_MAT && currentTheme.debris) {
            window.GLOBAL_DEBRIS_MAT.color.setHex(currentTheme.debris);
        }
        if (SharedMat.blobShadow) {
            SharedMat.blobShadow.color.setHex(this.currentThemeIndex === 2 ? 0x0f1f33 : (this.currentThemeIndex === 1 ? 0x170e0c : 0x09180d));
        }

        let fogNear = camDist - (this.currentThemeIndex === 2 ? 115 : (this.currentThemeIndex === 1 ? 90 : 100));
        let fogFar = camDist + (this.currentThemeIndex === 2 ? 440 : 480);
        if (!this.scene.fog) {
            this.scene.fog = new THREE.Fog(currentTheme.fog, fogNear, fogFar);
        } else {
            this.scene.fog.color.setHex(currentTheme.fog);
            this.scene.fog.near = fogNear;
            this.scene.fog.far = fogFar;
        }
        this.applyBloomSpec(this.currentThemeIndex);
        Game.arenaEvolution = false;
        Game.bossLightClear = false;

        let targetDirInt = initSpec.dirInt;
        let targetAmbInt = initSpec.ambInt;
        if (this.dirLight) {
            this.dirLight.intensity = targetDirInt;
            this.dirLight.color.setHex(currentTheme.dirLight);
        }
        if (this.ambientLight) {
            this.ambientLight.intensity = targetAmbInt;
            this.ambientLight.color.setHex(currentTheme.dirLight);
            if (this.ambientLight.groundColor) {
                this.ambientLight.groundColor.setHex(currentTheme.ambient || currentTheme.fog);
            }
        }
        if (InteractiveGrassSystem.mat) {
            InteractiveGrassSystem.mat.color.setHex(currentTheme.grassShader);
            InteractiveGrassSystem.mat.emissive.setHex(currentTheme.grassEmissive || 0x000000);
            if (InteractiveGrassSystem.uniforms.uGroundGrassColor) {
                InteractiveGrassSystem.uniforms.uGroundGrassColor.value.setHex(currentTheme.grassRoot || currentTheme.grass);
            }
        }
        if (TreeCanopySystem.mat) {
            TreeCanopySystem.mat.color.setHex(currentTheme.canopyShader || currentTheme.grassShader);
            TreeCanopySystem.mat.emissive.setHex(currentTheme.canopyEmissive || currentTheme.grassEmissive || 0x000000);
        }
        if (window.GLOBAL_TREE_MAT && currentTheme.tree) {
            window.GLOBAL_TREE_MAT.color.setHex(currentTheme.tree);
        }
        if (this.floor <= 5) {
            this.difficultyMult = 0.72 + (this.floor - 1) * 0.055;
        } else if (this.floor <= 12) {
            this.difficultyMult = 0.94 + (this.floor - 5) * 0.055;
        } else {
            this.difficultyMult = 1.325 + (this.floor - 12) * 0.060;
        }

        let vignetteEl = document.getElementById('vignette');
        if (vignetteEl) {
            vignetteEl.classList.remove('vignette-darkness-active');
            vignetteEl.style.transition = 'opacity 0.5s, background 0.6s ease';
            vignetteEl.style.opacity = AppSettings.isLow ? '0' : '1';
            if (this.currentThemeIndex === 0) {

                vignetteEl.style.background = 'radial-gradient(circle at center, transparent 68%, rgba(14, 24, 8, 0.22) 88%, rgba(5, 10, 3, 0.48) 100%)';
            } else if (this.currentThemeIndex === 1) {

                vignetteEl.style.background = 'radial-gradient(circle at center, transparent 68%, rgba(22, 12, 10, 0.20) 88%, rgba(10, 5, 5, 0.44) 100%)';
            } else {

                vignetteEl.style.background = 'radial-gradient(circle at center, transparent 68%, rgba(10, 14, 22, 0.20) 88%, rgba(4, 6, 12, 0.44) 100%)';
            }
        }
        if (this.isCorrupted && !this.isBossFloor) {
            this.difficultyMult *= 1.20;
            if (this.corruptedType === 'darkness') {
                mutatorText = "OSCURITÀ OPPRIMENTE"; floorColor = "#aa00ff";
                this.scene.fog.color.setHex(0x000000);

                this.scene.fog.near = camDist - 150;
                this.scene.fog.far = camDist + 220;
                this.scene.background.setHex(0x000000);
                if (this.dirLight) this.dirLight.intensity = 0.00;

                if (vignetteEl) vignetteEl.classList.add('vignette-darkness-active');
            }
            else if (this.corruptedType === 'acid_pools') { mutatorText = "POZZE CORROSIVE"; floorColor = "#99ff00"; }
            else if (this.corruptedType === 'unstable') { mutatorText = "PAVIMENTO INSTABILE"; floorColor = "#ff3300"; this.standStillTimer = 0; }
            else if (this.corruptedType === 'critical_mass') { mutatorText = "MASSA CRITICA"; floorColor = "#ffaa00"; }
            else if (this.corruptedType === 'snake') { mutatorText = "SCIA MALEDETTA"; floorColor = "#ff00aa"; this.snakeStepTimer = 0; }
            else if (this.corruptedType === 'retaliation') { mutatorText = "RAPPRESAGLIA"; floorColor = "#ff00ff"; }
            else if (this.corruptedType === 'pursuer') {
                mutatorText = "INSEGUITORE IMPLACABILE"; floorColor = "#aa00ff";

                Game.pursuerTimeout = setTimeout(() => {
                    if (this.state !== 'PLAYING') return;

                    let pos = this.map.getRandomFloorTile();
                    let attempts = 0;
                    while(MathUtils.distance({x: pos.x*TILE_SIZE, y: pos.y*TILE_SIZE}, this.player) < TILE_SIZE * 15 && attempts < 50) {
                        pos = this.map.getRandomFloorTile();
                        attempts++;
                    }

                    let pursuer = this.getEnemy();
                    if (pursuer) {
                        pursuer.spawn(pos.x * TILE_SIZE + TILE_SIZE/2, pos.y * TILE_SIZE + TILE_SIZE/2, 'pursuer', this.floor, true);
                        pursuer.isPursuer = true;
                        pursuer._wasPursuer = true;
                        pursuer.aggroRange = 9999; pursuer.aggroRangeSq = 9999 * 9999;

                        let pNova = this.getParticle();
                        pNova.spawn(pursuer.x, 22, pursuer.y, SharedMat.spriteRed, 'nova');
                        pNova.baseSize = 110;
                        let spCount = AppSettings.isLow ? 6 : 16;
                        for (let s = 0; s < spCount; s++) {
                            let a = (Math.PI * 2 / spCount) * s;
                            let sp = this.getParticle();
                            sp.spawn(pursuer.x, 18, pursuer.y, s % 2 === 0 ? SharedMat.spriteRed : SharedMat.spriteBlackSmoke, 'spark', a);
                            sp.vx = Math.cos(a) * MathUtils.randomRange(160, 320);
                            sp.vz = Math.sin(a) * MathUtils.randomRange(160, 320);
                        }
                        Game.getFloatingText().spawn(pursuer.x, pursuer.y + 30, "NEMESI OSCURA!", '#ff1144', 32, true);

                        this.enemies.push(pursuer);
                        this.enemyGrid.insert(pursuer);
                    }
                }, 1500);
            }
        }
        if (typeof PcUltraGraphics !== 'undefined') PcUltraGraphics.syncState();

        if (this.player && this.player.modifiers.shieldActive) this.player.modifiers.autoShieldTimer = 0;

        if (this.isBossFloor) {
            this.floorMaxKills = 1; this.floorKills = 0;
            let cx = Math.floor(CHUNK_SIZE / 2) * TILE_SIZE + TILE_SIZE/2; let cy = Math.floor(CHUNK_SIZE / 2) * TILE_SIZE + TILE_SIZE/2;
            if(!this.player) { this.player = new Player(cx - TILE_SIZE*6, cy - TILE_SIZE*6); }
            else { this.player.x = cx - TILE_SIZE*6; this.player.y = cy - TILE_SIZE*6; this.player.mesh.position.set(this.player.x, 0, this.player.y); Game.scene.add(this.player.mesh); }

            let themeToElement = { 0: 'green', 1: 'red', 2: 'blue' };
            let chosenElement = themeToElement[this.currentThemeIndex];
            let boss = new BossEnemy(cx, cy, this.floor, chosenElement);
            this.enemies.push(boss); this.enemyGrid.insert(boss);
            AudioEngine.playBossMusic();
            setTimeout(() => {
                if (this.player && !this.player.dead && this.state !== 'MENU') {
                    Game.getFloatingText().spawn(this.player.x, this.player.y, "ATTENZIONE: BOSS!", '#FF2244', 50, true);
                }
            }, 100);
      } else {

            this.floorMaxKills = this.floor <= 4
                ? (16 + this.floor * 6)
                : (this.floor <= 10
                    ? (40 + Math.round((this.floor - 4) * 4.5))
                    : Math.min(96, 67 + (this.floor - 10) * 3));
            for(let i=0; i<this.enemies.length; i++) { if(this.enemies[i].type === 'crystal') this.floorMaxKills++; }
            this.floorKills = 0;
            this._killsSinceEssence = 0;
            let pos = this.map.getRandomFloorTile();
           if(!this.player) {
                this.player = new Player(pos.x * TILE_SIZE + TILE_SIZE/2, pos.y * TILE_SIZE + TILE_SIZE/2);
            } else {
                this.player.x = pos.x * TILE_SIZE + TILE_SIZE/2;
                this.player.y = pos.y * TILE_SIZE + TILE_SIZE/2;
                this.player.mesh.position.set(this.player.x, 0, this.player.y);
                Game.scene.add(this.player.mesh);
                if (this.player.shadowMesh) Game.scene.add(this.player.shadowMesh);
            }
            this.spawnEnemies();
            AudioEngine.playGameMusic();
        }

       if (this.player) {
            if (this.player.shadowMesh) {
                if (!this.player.shadowMesh.parent) Game.scene.add(this.player.shadowMesh);
                this.player.shadowMesh.position.set(this.player.x + 2, 0.45, this.player.y + 3);
                this.player.shadowMesh.updateMatrix();
                this.player.shadowMesh.visible = AppSettings.showContactShadows;
            }

            this.player.essenceList.length = 0;
            this.player.essence = null;
            this.player.essenceTimer = 0;
            this.player.overdrive = false;
            this.player.totemCooldown = 0;
            this.player.obeliskDmgTimer = 0;
            this.player.obeliskSpdTimer = 0;
            this.player.obeliskHealTimer = 0;
            this.player.obeliskBurnTimer = 0;
            this.player.obeliskSlowTimer = 0;
            this.player.prismaticBuffTimer = 0;
            this.player._lastAuraType = null;
            this.player.phoenixUsedThisFloor = false;
            if (this.player.clearJanusClones) this.player.clearJanusClones();
            if (this.player.clearKineticEchoes) this.player.clearKineticEchoes();
            if (this.player.clearRunicOrbs) this.player.clearRunicOrbs(true);
            if (this.clearTotems) this.clearTotems();
            if (this.player.modifiers && this.player.modifiers.entryBarrier) {

                this.player.tempHp = Math.max(this.player.tempHp || 0, this.player.stats.maxHp * 0.15);
                this.player.glacialShieldMesh.material.color.setHex(0x22c55e);
                this.player.glacialShieldMesh.visible = true;
            }
            this.player.updateAppearance();
        }

        if (mutatorText !== "") {
            setTimeout(() => {
                if (this.player && !this.player.dead && this.state !== 'MENU') {
                    Game.getFloatingText().spawn(this.player.x, this.player.y, mutatorText, floorColor, 45, true);
                }
            }, 1500);
        }
        this.resetCombo();
        if (this.player) {
            this.snapCamera();
            if (this.camera && this.camera.updateMatrixWorld) this.camera.updateMatrixWorld(true);
        }
        this.spawnInitialEssenceContainers();
    },

startGame(diffMult) {
        document.getElementById('mainMenu').classList.add('hidden'); document.getElementById('hud').classList.remove('hidden');
        if (isTouchDevice) document.getElementById('mobile-controls').classList.remove('hidden');

        this.baseDifficultyMult = 0.68;
        this.difficultyMult = this.baseDifficultyMult;
        this.floor = 1; this.totalKills = 0; this.lives = 3; this.playTime = 0; this.coins = 0; this.lastRelicCount = 0;
        this._lastGobWarn = 0;
        this.matchStats = { dmgDealt: 0, dmgTaken: 0, essencesUsed: { red: 0, blue: 0, green: 0 } };
        this.pendingDrops = [];
        this._killsSinceEssence = 0;
        this.currentThemeIndex = undefined;
        this.nextThemeIndex = undefined;
        if(UI.els.coins) UI.els.coins.innerText = "0";
        this.ultimateCharge = 0; this.ultimateActive = false;
        this.floorEndTimer = 0; this.floorEndTriggered = false; this.bossDefeatedTimer = 0; this.bossCountdownDelay = 0;
        this.isCorrupted = false; this.corruptedType = ''; this.corruptedReward = ''; this.standStillTimer = 0;
        ShopSystem.reset();
        clearScene();
        if (this.player) {
            this.player.destroy();
            this.player = null;
        }
        this.enemies = [];
        this.setupFloor();

        this.state = 'WARPING_IN';
        this.warpTimer = 1.0;
        this.camera.fov = 90;
        this.camera.updateProjectionMatrix();
        if(this.player) {
            this.player.mesh.position.y = 800;
            this.player.mesh.scale.setScalar(0.01);
            this.player.invincibilityTimer = 1.5;
        }
    },

    getMistOpacity(themeIdx = this.currentThemeIndex) {
        const tMist = (themeIdx === undefined || themeIdx === null) ? 0 : themeIdx;
        if (tMist === 2) {
            return isTouchDevice
                ? (AppSettings.isUltra ? 0.24 : 0.27)
                : (AppSettings.isUltraPC ? 0.25 : 0.29);
        }
        return isTouchDevice
            ? (AppSettings.isUltra ? (tMist === 1 ? 0.18 : 0.21) : (tMist === 1 ? 0.26 : 0.30))
            : (AppSettings.isUltraPC ? (tMist === 1 ? 0.23 : 0.26) : (tMist === 1 ? 0.29 : 0.33));
    },

    computeMistColors(themeIdx, outMain, outEdge) {
        const th = MAP_THEMES[themeIdx] || MAP_THEMES[0];
        if (!this._skyTintTmp) this._skyTintTmp = new THREE.Color(0xe2f0ff);
        if (!this._fogTintTmp) this._fogTintTmp = new THREE.Color();
        if (themeIdx === 2) {
            outMain.setHex(th.groundMist || 0x9ad2f4);
            outEdge.setHex(th.mistEdge || 0x16324f);
        } else {
            outMain.setHex(th.groundMist || th.fog).lerp(this._skyTintTmp, themeIdx === 1 ? 0.24 : 0.30);
            outEdge.setHex(th.groundMist || th.fog).lerp(this._fogTintTmp.setHex(th.fog), 0.40);
        }
    },

    getThemeMaterialSpec(themeIdx) {
        if (themeIdx === 2) {
            return {
                rockShininess: 14, rockSpec: 0x18344e,
                rockEm: 0x020710, dirtEm: 0x02060c, grassEm: 0x030810, wallEm: 0x02060e,
                skirtShininess: 14, skirtSpec: 0x18344e,
                bankShininess: 16, bankSpec: 0x1d3d58,
                rimShininess: 12, rimSpec: 0x152e46,
                fogOp: 0.16, dirInt: 0.94, ambInt: 0.52,
                bedHex: 0x123456, shoreY: -8.38, padY: -8.25,
                portalHex: 0xa855f7, portalAccentHex: 0xd946ef, portalSprite: SharedMat.spritePurple,
                vignette: 'radial-gradient(circle at center, transparent 68%, rgba(8, 18, 34, 0.22) 88%, rgba(4, 10, 22, 0.46) 100%)'
            };
        } else if (themeIdx === 1) {
            return {
                rockShininess: 9, rockSpec: 0x16100e,
                rockEm: 0x030101, dirtEm: 0x020101, grassEm: 0x030201, wallEm: 0x020101,
                skirtShininess: 6, skirtSpec: 0x0f0d0d,
                bankShininess: 8, bankSpec: 0x18100d,
                rimShininess: 6, rimSpec: 0x110e0d,
                fogOp: 0.10, dirInt: 0.98, ambInt: 0.56,
                bedHex: 0x1c0b07, shoreY: -17.35, padY: -17.12,
                portalHex: 0xa855f7, portalAccentHex: 0xd946ef, portalSprite: SharedMat.spritePurple,
                vignette: 'radial-gradient(circle at center, transparent 68%, rgba(22, 12, 10, 0.20) 88%, rgba(10, 5, 5, 0.44) 100%)'
            };
        }
        return {
            rockShininess: 14, rockSpec: 0x182212,
            rockEm: 0x030602, dirtEm: 0x030302, grassEm: 0x040902, wallEm: 0x020401,
            skirtShininess: 8, skirtSpec: 0x111111,
            bankShininess: 18, bankSpec: 0x182c38,
            rimShininess: 8, rimSpec: 0x121212,
            fogOp: 0.15, dirInt: 1.08, ambInt: 0.62,
            bedHex: 0x124e78, shoreY: -17.26, padY: -17.12,
            portalHex: 0xa855f7, portalAccentHex: 0xd946ef, portalSprite: SharedMat.spritePurple,
            vignette: 'radial-gradient(circle at center, transparent 68%, rgba(14, 24, 8, 0.22) 88%, rgba(5, 10, 3, 0.48) 100%)'
        };
    },

    applyPortalFrameTexture(themeIdx) {
        if (!this.portals || this.portals.length === 0) return;
        const nextTex = (typeof getPortalTexture === 'function')
            ? getPortalTexture(themeIdx)
            : ((typeof getPropTexture === 'function') ? getPropTexture('portal') : null);
        const isTrueCol = !!(nextTex && nextTex._isCustomAtlas);
        const updatedMats = [];
        for (let i = 0; i < this.portals.length; i++) {
            const pt = this.portals[i];
            pt.frameIsTrueColor = isTrueCol;
            pt.themeIndex = themeIdx;
            if (pt.frameMat && updatedMats.indexOf(pt.frameMat) === -1) {
                updatedMats.push(pt.frameMat);
                if (nextTex) pt.frameMat.map = nextTex;
                pt.frameMat.color.setHex(isTrueCol ? 0xffffff : 0xbec4d2);
                pt.frameMat.needsUpdate = true;
            }
        }
    },

    triggerThemeTransition(targetThemeIdx, originX, originY) {
        if (targetThemeIdx === undefined || targetThemeIdx === null || !MAP_THEMES[targetThemeIdx]) return;
        const prevThemeIdx = this.currentThemeIndex;
        // Aggiorna subito currentThemeIndex: le probabilità di drop essenze, contenitori e fisica del bioma si adeguano istantaneamente!
        this.currentThemeIndex = targetThemeIdx;
        if (this.essenceContainers) {
            for (let i = 0, len = this.essenceContainers.length; i < len; i++) {
                if (this.essenceContainers[i].active) {
                    this.essenceContainers[i].adaptBiome(targetThemeIdx, false);
                }
            }
        }

        const targetTheme = MAP_THEMES[targetThemeIdx];
        const spec = this.getThemeMaterialSpec(targetThemeIdx);

        const waveHex = targetThemeIdx === 2 ? 0x00ddff : (targetThemeIdx === 1 ? 0xff3300 : 0x33ff66);
        if (originX !== undefined && originY !== undefined) {
            this.getHazard().spawn(originX, originY, 390, 0.55, 0, waveHex, 'nova_ring');
            this.spawnLightFlash(originX, originY, waveHex, 5.2, 480, 0.48);
            if (!this.explosionWinds) this.explosionWinds = [];
            this.explosionWinds.push({ x: originX, z: originY, force: 5.2, life: 0.70, maxLife: 0.70 });
        }

        if (prevThemeIdx === targetThemeIdx && !this.themeTransition) {
            if (this.portals && this.portals.length > 0 && this.portals[0].themeIndex !== targetThemeIdx) {
                this.applyPortalFrameTexture(targetThemeIdx);
            }
            return;
        }

        if (typeof AudioEngine !== 'undefined' && AudioEngine.playBiomeTransition) {
            AudioEngine.playBiomeTransition(targetThemeIdx);
        }

        const vignetteEl = document.getElementById('vignette');
        if (vignetteEl && !(this.isCorrupted && this.corruptedType === 'darkness')) {
            vignetteEl.style.background = spec.vignette;
        }

        if (this.snowSystem) {
            this.snowSystem.visible = (targetThemeIdx === 2);
        }
        if (typeof PcUltraGraphics !== 'undefined') PcUltraGraphics.syncState();

        const map = this.map;
        const prevMats = (map && map.meshDirt && map.meshDirt.material) ? {
            dirt: map.meshDirt.material,
            grass: map.meshGrass ? map.meshGrass.material : window.GLOBAL_THEME_MATS[prevThemeIdx].grass,
            rock: map.meshRock ? map.meshRock.material : window.GLOBAL_THEME_MATS[prevThemeIdx].rock,
            wall: map.wallMesh ? map.wallMesh.material : window.GLOBAL_THEME_MATS[prevThemeIdx].wall
        } : window.GLOBAL_THEME_MATS[prevThemeIdx];

        const nextMats = window.GLOBAL_THEME_MATS ? window.GLOBAL_THEME_MATS[targetThemeIdx] : null;

        // Pre-alloca o riusa il contenitore di transizione per evitare qualsiasi allocazione GC durante il loop
        const tr = this._themeTrPool || (this._themeTrPool = {
            elapsed: 0, duration: 1.15, fromIdx: 0, toIdx: 0,
            fromDirtCol: new THREE.Color(), toDirtCol: new THREE.Color(),
            fromGrassCol: new THREE.Color(), toGrassCol: new THREE.Color(),
            fromRockCol: new THREE.Color(), toRockCol: new THREE.Color(),
            fromWallCol: new THREE.Color(), toWallCol: new THREE.Color(),
            fromDirtEm: new THREE.Color(), toDirtEm: new THREE.Color(),
            fromGrassEm: new THREE.Color(), toGrassEm: new THREE.Color(),
            fromRockEm: new THREE.Color(), toRockEm: new THREE.Color(),
            fromWallEm: new THREE.Color(), toWallEm: new THREE.Color(),
            fromRockSpec: new THREE.Color(), toRockSpec: new THREE.Color(),
            fromBgCol: new THREE.Color(), toBgCol: new THREE.Color(),
            fromFogCol: new THREE.Color(), toFogCol: new THREE.Color(),
            fromDirCol: new THREE.Color(), toDirCol: new THREE.Color(),
            fromAmbCol: new THREE.Color(), toAmbCol: new THREE.Color(),
            fromAmbGround: new THREE.Color(), toAmbGround: new THREE.Color(),
            fromGrassShader: new THREE.Color(), toGrassShader: new THREE.Color(),
            fromGrassEmShader: new THREE.Color(), toGrassEmShader: new THREE.Color(),
            fromGrassRoot: new THREE.Color(), toGrassRoot: new THREE.Color(),
            fromCanopyCol: new THREE.Color(), toCanopyCol: new THREE.Color(),
            fromCanopyEm: new THREE.Color(), toCanopyEm: new THREE.Color(),
            fromTreeCol: new THREE.Color(), toTreeCol: new THREE.Color(),
            fromDebrisCol: new THREE.Color(), toDebrisCol: new THREE.Color(),
            fromShadowCol: new THREE.Color(), toShadowCol: new THREE.Color(),
            fromGroundMistCol: new THREE.Color(), toGroundMistCol: new THREE.Color(),
            fromMist1Col: new THREE.Color(), toMist1Col: new THREE.Color(),
            fromMistEdgeCol: new THREE.Color(), toMistEdgeCol: new THREE.Color(),
            fromAbyssCol: new THREE.Color(), toAbyssCol: new THREE.Color(),
            fromBedCol: new THREE.Color(), toBedCol: new THREE.Color(),
            fromSkirtSpec: new THREE.Color(), toSkirtSpec: new THREE.Color(),
            fromBankSpec: new THREE.Color(), toBankSpec: new THREE.Color(),
            fromRimSpec: new THREE.Color(), toRimSpec: new THREE.Color(),
            fromSkirtCols: null, toSkirtCols: null,
            fromBankCols: null, toBankCols: null,
            fromRimCols: null, toRimCols: null,
            fromShoreXZ: null, toShoreXZ: null,
            fromPortalCol: new THREE.Color(), toPortalCol: new THREE.Color(),
            fromPortalAccent: new THREE.Color(), toPortalAccent: new THREE.Color(),
            portalTargetThemeIdx: 0, portalTexSwapped: true, portalFlashHex: 0xffffff, portalFlashSprite: null,
            fromPadCol: new THREE.Color(), toPadCol: new THREE.Color(),
            fromPadEm: new THREE.Color(), toPadEm: new THREE.Color(),
            fromAccentCol: new THREE.Color(), toAccentCol: new THREE.Color(),
            fromAccentEm: new THREE.Color(), toAccentEm: new THREE.Color(),
            fromDirInt: 1.16, toDirInt: 1.16,
            fromAmbInt: 0.68, toAmbInt: 0.68,
            fromFogOp: 0.15, toFogOp: 0.15,
            fromMistOp: 0.30, toMistOp: 0.30,
            fromIceFactor: 0.0, toIceFactor: 0.0,
            fromIceOp: 0.0, toIceOp: 0.80,
            fromPadOp: 1.0, toPadOp: 1.0,
            fromShoreY: 0, toShoreY: 0,
            fromPadY: 0, toPadY: 0,
            hasBloomTr: false,
            fromBloomStr: 0.16, toBloomStr: 0.16,
            fromBloomRad: 0.16, toBloomRad: 0.16,
            fromBloomThresh: 0.84, toBloomThresh: 0.84
        });

        tr.elapsed = 0;
        tr.duration = 1.15;
        tr.fromIdx = prevThemeIdx;
        tr.toIdx = targetThemeIdx;

        if (prevMats && nextMats) {
            tr.fromDirtCol.copy(prevMats.dirt.color); tr.toDirtCol.setHex(targetTheme.dirt);
            tr.fromGrassCol.copy(prevMats.grass.color); tr.toGrassCol.setHex(targetTheme.grass);
            tr.fromRockCol.copy(prevMats.rock.color); tr.toRockCol.setHex(targetTheme.rock);
            tr.fromWallCol.copy(prevMats.wall.color); tr.toWallCol.setHex(targetTheme.wall || targetTheme.rock);

            tr.fromDirtEm.copy(prevMats.dirt.emissive); tr.toDirtEm.setHex(spec.dirtEm);
            tr.fromGrassEm.copy(prevMats.grass.emissive); tr.toGrassEm.setHex(spec.grassEm);
            tr.fromRockEm.copy(prevMats.rock.emissive); tr.toRockEm.setHex(spec.rockEm);
            tr.fromWallEm.copy(prevMats.wall.emissive); tr.toWallEm.setHex(spec.wallEm);
            tr.fromRockSpec.copy(prevMats.rock.specular); tr.toRockSpec.setHex(spec.rockSpec);

            nextMats.dirt.color.copy(tr.fromDirtCol); nextMats.dirt.emissive.copy(tr.fromDirtEm);
            nextMats.grass.color.copy(tr.fromGrassCol); nextMats.grass.emissive.copy(tr.fromGrassEm);
            nextMats.rock.color.copy(tr.fromRockCol); nextMats.rock.emissive.copy(tr.fromRockEm);
            nextMats.rock.specular.copy(tr.fromRockSpec); nextMats.rock.shininess = spec.rockShininess;
            nextMats.wall.color.copy(tr.fromWallCol); nextMats.wall.emissive.copy(tr.fromWallEm);

            if (map) {
                map.floorMat = nextMats.dirt;
                map.wallMat = nextMats.wall;
                if (map.meshDirt) map.meshDirt.material = nextMats.dirt;
                if (map.meshGrass) map.meshGrass.material = nextMats.grass;
                if (map.meshRock) map.meshRock.material = nextMats.rock;
                if (map.wallMesh) map.wallMesh.material = nextMats.wall;
                if (map.meshPitApron) map.meshPitApron.material = nextMats.dirt;
            }
        }

        if (SharedMat.blobShadow) tr.fromShadowCol.copy(SharedMat.blobShadow.color);
        tr.toShadowCol.setHex(targetThemeIdx === 2 ? 0x0f1f33 : (targetThemeIdx === 1 ? 0x170e0c : 0x09180d));
        if (this.scene && this.scene.background) tr.fromBgCol.copy(this.scene.background);
        tr.toBgCol.setHex(targetTheme.fog);
        if (this.scene && this.scene.fog) tr.fromFogCol.copy(this.scene.fog.color);
        tr.toFogCol.setHex(targetTheme.fog);

        if (this.dirLight) {
            tr.fromDirCol.copy(this.dirLight.color);
            tr.fromDirInt = this.dirLight.intensity;
        }
        tr.toDirCol.setHex(targetTheme.dirLight);
        tr.toDirInt = spec.dirInt;

        if (this.ambientLight) {
            tr.fromAmbCol.copy(this.ambientLight.color);
            tr.fromAmbInt = this.ambientLight.intensity;
            if (this.ambientLight.groundColor) tr.fromAmbGround.copy(this.ambientLight.groundColor);
        }
        tr.toAmbCol.setHex(targetTheme.dirLight);
        tr.toAmbGround.setHex(targetTheme.ambient || targetTheme.fog);
        tr.toAmbInt = spec.ambInt;

        if (InteractiveGrassSystem.mat) {
            tr.fromGrassShader.copy(InteractiveGrassSystem.mat.color);
            tr.fromGrassEmShader.copy(InteractiveGrassSystem.mat.emissive);
            if (InteractiveGrassSystem.uniforms.uGroundGrassColor) {
                tr.fromGrassRoot.copy(InteractiveGrassSystem.uniforms.uGroundGrassColor.value);
            }
        }
        tr.toGrassShader.setHex(targetTheme.grassShader);
        tr.toGrassEmShader.setHex(targetTheme.grassEmissive || 0x000000);
        tr.toGrassRoot.setHex(targetTheme.grassRoot || targetTheme.grass);

        if (TreeCanopySystem.mat) {
            tr.fromCanopyCol.copy(TreeCanopySystem.mat.color);
            tr.fromCanopyEm.copy(TreeCanopySystem.mat.emissive);
        }
        tr.toCanopyCol.setHex(targetTheme.canopyShader || targetTheme.grassShader);
        tr.toCanopyEm.setHex(targetTheme.canopyEmissive || targetTheme.grassEmissive || 0x000000);

        if (window.GLOBAL_TREE_MAT) tr.fromTreeCol.copy(window.GLOBAL_TREE_MAT.color);
        tr.toTreeCol.setHex(targetTheme.tree || 0x241f16);

        if (window.GLOBAL_DEBRIS_MAT) tr.fromDebrisCol.copy(window.GLOBAL_DEBRIS_MAT.color);
        if (window.GLOBAL_DEBRIS_MATS && window.GLOBAL_DEBRIS_MATS[targetThemeIdx]) {
            window.GLOBAL_DEBRIS_MAT = window.GLOBAL_DEBRIS_MATS[targetThemeIdx];
            window.GLOBAL_DEBRIS_MAT.color.copy(tr.fromDebrisCol);
            if (map && map.debrisStaticMesh) map.debrisStaticMesh.material = window.GLOBAL_DEBRIS_MAT;
        }
        tr.toDebrisCol.setHex(targetTheme.debris || 0x7c8a76);

        if (map && map.biomeDecorMesh && window.GLOBAL_BIOME_DECOR_ASSETS && window.GLOBAL_BIOME_DECOR_ASSETS[targetThemeIdx]) {
            const decorAsset = window.GLOBAL_BIOME_DECOR_ASSETS[targetThemeIdx];
            map.biomeDecorMesh.geometry = decorAsset.geo;
            map.biomeDecorMesh.material = decorAsset.mat;
        }
        if (map && map.biomeDecalMesh && window.GLOBAL_BIOME_DECAL_MATS && window.GLOBAL_BIOME_DECAL_MATS[targetThemeIdx]) {
            map.biomeDecalMesh.material = window.GLOBAL_BIOME_DECAL_MATS[targetThemeIdx];
        }
        if (map && map.biomeFoliageMesh && window.GLOBAL_BIOME_FOLIAGE_MATS && window.GLOBAL_BIOME_FOLIAGE_MATS[targetThemeIdx]) {
            map.biomeFoliageMesh.material = window.GLOBAL_BIOME_FOLIAGE_MATS[targetThemeIdx];
        }

        if (window.GLOBAL_FOG_MAT) {
            tr.fromGroundMistCol.copy(window.GLOBAL_FOG_MAT.color);
            tr.fromFogOp = window.GLOBAL_FOG_MAT.opacity;
        }
        tr.toGroundMistCol.setHex(targetTheme.groundMist || targetTheme.fog);
        tr.toFogOp = spec.fogOp;

        if (this.mistMat1) {
            tr.fromMist1Col.copy(this.mistMat1.color);
            tr.fromMistOp = this.mistMat1.opacity;
            if (this.mistMat1.uniforms && this.mistMat1.uniforms.uEdgeColor) {
                tr.fromMistEdgeCol.copy(this.mistMat1.uniforms.uEdgeColor.value);
            }
            tr.fromIceFactor = (this.mistMat1.uniforms && this.mistMat1.uniforms.uIceFactor) ? this.mistMat1.uniforms.uIceFactor.value : 0.0;
        }
        this.computeMistColors(targetThemeIdx, tr.toMist1Col, tr.toMistEdgeCol);
        tr.toMistOp = this.getMistOpacity(targetThemeIdx);
        tr.toIceFactor = (targetThemeIdx === 2) ? 1.0 : 0.0;

        if (map && map.meshAbyss && map.meshAbyss.material) {
            tr.fromAbyssCol.copy(map.meshAbyss.material.color);
        }
        tr.toAbyssCol.setHex(targetTheme.fog).multiplyScalar(0.35);

        tr.fromSkirtCols = null; tr.toSkirtCols = null;
        tr.fromBankCols = null; tr.toBankCols = null;
        tr.fromRimCols = null; tr.toRimCols = null;
        tr.fromShoreXZ = null; tr.toShoreXZ = null;

        if (map) {
            const snapshotFloatAttr = (cacheKey, srcArr) => {
                if (!srcArr) return null;
                let buf = map[cacheKey];
                if (!buf || buf.length !== srcArr.length) {
                    buf = new Float32Array(srcArr.length);
                    map[cacheKey] = buf;
                }
                buf.set(srcArr);
                return buf;
            };
            if (map.meshPitBed && map.meshPitBed.material) {
                tr.fromBedCol.copy(map.meshPitBed.material.color);
                tr.toBedCol.setHex(spec.bedHex);
            }
            if (map.meshPitFloor && window.GLOBAL_PIT_MATS && window.GLOBAL_PIT_MATS[targetThemeIdx]) {
                map.pitMat = window.GLOBAL_PIT_MATS[targetThemeIdx];
                map.meshPitFloor.material = map.pitMat;
            }
            if (map.meshIceFloor && window.GLOBAL_ICE_MAT) {
                if (targetThemeIdx === 2) {
                    tr.fromIceOp = map.meshIceFloor.visible ? window.GLOBAL_ICE_MAT.opacity : 0.02;
                    tr.toIceOp = 0.80;
                    window.GLOBAL_ICE_MAT.opacity = tr.fromIceOp;
                    map.meshIceFloor.visible = true;
                } else {
                    tr.fromIceOp = map.meshIceFloor.visible ? window.GLOBAL_ICE_MAT.opacity : 0.0;
                    tr.toIceOp = 0.0;
                }
            }
            const v = ['', '_lava', '_ice'][targetThemeIdx];
            const tBank = Preloader.textures['rock' + v];
            if (map.meshPitSkirt && map.meshPitSkirt.material) {
                const prevSkirtMat = map.meshPitSkirt.material;
                tr.fromSkirtSpec.copy(prevSkirtMat.specular);
                tr.toSkirtSpec.setHex(spec.skirtSpec);
                const nextSkirtMat = (window.GLOBAL_PIT_SKIRT_MATS && window.GLOBAL_PIT_SKIRT_MATS[targetThemeIdx]) || prevSkirtMat;
                if (tBank && (!window.GLOBAL_PIT_SKIRT_MATS || !window.GLOBAL_PIT_SKIRT_MATS[targetThemeIdx])) nextSkirtMat.map = tBank;
                nextSkirtMat.color.setRGB(1, 1, 1);
                nextSkirtMat.shininess = spec.skirtShininess;
                nextSkirtMat.specular.copy(tr.fromSkirtSpec);
                map.meshPitSkirt.material = nextSkirtMat;
                if (map.meshPitSkirt.geometry && map.meshPitSkirt.geometry.attributes.color && map.pitSkirtThemeCols) {
                    tr.fromSkirtCols = snapshotFloatAttr('_trFromSkirtCols', map.meshPitSkirt.geometry.attributes.color.array);
                    tr.toSkirtCols = map.pitSkirtThemeCols[targetThemeIdx];
                }
            }
            if (map.meshPitBanks && map.meshPitBanks.material) {
                const prevBankMat = map.meshPitBanks.material;
                tr.fromBankSpec.copy(prevBankMat.specular);
                tr.toBankSpec.setHex(spec.bankSpec);
                const nextBankMat = (window.GLOBAL_PIT_BANK_MATS && window.GLOBAL_PIT_BANK_MATS[targetThemeIdx]) || prevBankMat;
                if (tBank && (!window.GLOBAL_PIT_BANK_MATS || !window.GLOBAL_PIT_BANK_MATS[targetThemeIdx])) nextBankMat.map = tBank;
                const wantBankBump = !AppSettings.useMobileLimits
                    ? ((typeof PcUltraGraphics !== 'undefined' && PcUltraGraphics.getHeightBumpMap && nextBankMat.map) ? (PcUltraGraphics.getHeightBumpMap(nextBankMat.map) || nextBankMat.map) : nextBankMat.map)
                    : null;
                if (nextBankMat.bumpMap !== wantBankBump) {
                    const bumpPresenceChanged = (!!nextBankMat.bumpMap !== !!wantBankBump);
                    nextBankMat.bumpMap = wantBankBump;
                    if (bumpPresenceChanged) nextBankMat.needsUpdate = true;
                }
                nextBankMat.color.setRGB(1, 1, 1);
                nextBankMat.shininess = spec.bankShininess;
                nextBankMat.specular.copy(tr.fromBankSpec);
                map.meshPitBanks.material = nextBankMat;
                if (map.meshPitBanks.geometry && map.meshPitBanks.geometry.attributes.color && map.pitBankThemeCols) {
                    tr.fromBankCols = snapshotFloatAttr('_trFromBankCols', map.meshPitBanks.geometry.attributes.color.array);
                    tr.toBankCols = map.pitBankThemeCols[targetThemeIdx];
                }
            }
            if (map.meshPitRimStones && map.meshPitRimStones.material) {
                const prevRimMat = map.meshPitRimStones.material;
                tr.fromRimSpec.copy(prevRimMat.specular);
                tr.toRimSpec.setHex(spec.rimSpec);
                const nextRimMat = (window.GLOBAL_PIT_RIMSTONE_MATS && window.GLOBAL_PIT_RIMSTONE_MATS[targetThemeIdx]) || prevRimMat;
                if (!window.GLOBAL_PIT_RIMSTONE_MATS || !window.GLOBAL_PIT_RIMSTONE_MATS[targetThemeIdx]) {
                    const tWall = Preloader.textures['wall' + v] || tBank;
                    if (tWall) nextRimMat.map = tWall;
                }
                nextRimMat.color.copy(prevRimMat.color);
                nextRimMat.emissive.copy(prevRimMat.emissive);
                nextRimMat.shininess = spec.rimShininess;
                nextRimMat.specular.copy(tr.fromRimSpec);
                map.meshPitRimStones.material = nextRimMat;
                if (map.meshPitRimStones.instanceColor && map.pitRimStoneThemeCols) {
                    tr.fromRimCols = snapshotFloatAttr('_trFromRimCols', map.meshPitRimStones.instanceColor.array);
                    tr.toRimCols = map.pitRimStoneThemeCols[targetThemeIdx];
                }
            }
            if (map.meshShoreFoam && window.GLOBAL_SHORE_MATS && window.GLOBAL_SHORE_MATS[targetThemeIdx]) {
                map.meshShoreFoam.material = window.GLOBAL_SHORE_MATS[targetThemeIdx];
                tr.fromShoreY = map.meshShoreFoam.position.y;
                tr.toShoreY = spec.shoreY - (map.shoreInitialY || 0);
                if (map.meshShoreFoam.geometry && map.meshShoreFoam.geometry.attributes.position && map.pitShoreThemeXZ) {
                    const posArr = map.meshShoreFoam.geometry.attributes.position.array;
                    const vCount = (posArr.length / 3) | 0;
                    let bufXZ = map._trFromShoreXZ;
                    if (!bufXZ || bufXZ.length !== vCount * 2) {
                        bufXZ = new Float32Array(vCount * 2);
                        map._trFromShoreXZ = bufXZ;
                    }
                    for (let k = 0; k < vCount; k++) {
                        bufXZ[k * 2] = posArr[k * 3];
                        bufXZ[k * 2 + 1] = posArr[k * 3 + 2];
                    }
                    tr.fromShoreXZ = bufXZ;
                    tr.toShoreXZ = map.pitShoreThemeXZ[targetThemeIdx];
                }
            }
            if (map.meshPitPads && window.GLOBAL_PIT_PAD_ASSETS && window.GLOBAL_PIT_PAD_ASSETS[targetThemeIdx]) {
                const targetPadAsset = window.GLOBAL_PIT_PAD_ASSETS[targetThemeIdx];
                map.meshPitPads.geometry = targetPadAsset.geo;
                tr.fromPadY = map.meshPitPads.position.y;
                tr.toPadY = spec.padY;
                if (map.meshPitPads.material) {
                    tr.fromPadCol.copy(map.meshPitPads.material.color);
                    tr.toPadCol.copy(targetPadAsset.mat.color);
                    tr.fromPadEm.copy(map.meshPitPads.material.emissive);
                    tr.toPadEm.copy(targetPadAsset.mat.emissive);
                    tr.fromPadOp = map.meshPitPads.material.opacity !== undefined ? map.meshPitPads.material.opacity : 1.0;
                    tr.toPadOp = (targetThemeIdx === 2) ? 0.84 : 1.0;
                    map.meshPitPads.material.map = targetPadAsset.mat.map || null;
                    if (map.meshPitPads.material.roughness !== undefined && targetPadAsset.mat.roughness !== undefined) map.meshPitPads.material.roughness = targetPadAsset.mat.roughness;
                    if (map.meshPitPads.material.metalness !== undefined && targetPadAsset.mat.metalness !== undefined) map.meshPitPads.material.metalness = targetPadAsset.mat.metalness;
                    map.meshPitPads.material.depthWrite = (targetThemeIdx !== 2);
                    map.meshPitPads.material.emissiveIntensity = targetPadAsset.mat.emissiveIntensity !== undefined ? targetPadAsset.mat.emissiveIntensity : 0.16;
                    map.meshPitPads.material.needsUpdate = true;
                }
            }
            if (map.meshPitAccents && window.GLOBAL_PIT_ACCENT_ASSETS && window.GLOBAL_PIT_ACCENT_ASSETS[targetThemeIdx]) {
                const targetAccentAsset = window.GLOBAL_PIT_ACCENT_ASSETS[targetThemeIdx];
                map.meshPitAccents.geometry = targetAccentAsset.geo;
                if (map.meshPitAccents.material) {
                    tr.fromAccentCol.copy(map.meshPitAccents.material.color);
                    tr.toAccentCol.copy(targetAccentAsset.mat.color);
                    tr.fromAccentEm.copy(map.meshPitAccents.material.emissive);
                    tr.toAccentEm.copy(targetAccentAsset.mat.emissive);
                    map.meshPitAccents.material.map = targetAccentAsset.mat.map || null;
                    if (map.meshPitAccents.material.roughness !== undefined && targetAccentAsset.mat.roughness !== undefined) map.meshPitAccents.material.roughness = targetAccentAsset.mat.roughness;
                    if (map.meshPitAccents.material.metalness !== undefined && targetAccentAsset.mat.metalness !== undefined) map.meshPitAccents.material.metalness = targetAccentAsset.mat.metalness;
                    map.meshPitAccents.material.emissiveIntensity = targetAccentAsset.mat.emissiveIntensity !== undefined ? targetAccentAsset.mat.emissiveIntensity : 0.18;
                    map.meshPitAccents.material.needsUpdate = true;
                }
            }
        }

        if (this.portals && this.portals.length > 0) {
            const nextAccentHex = spec.portalAccentHex || spec.portalHex;
            const nextAccentSprite = targetThemeIdx === 2 ? SharedMat.spriteYellow : SharedMat.spritePink;
            tr.fromPortalCol.setHex(this.portals[0].colorHex || spec.portalHex);
            tr.toPortalCol.setHex(spec.portalHex);
            tr.fromPortalAccent.setHex(this.portals[0].accentHex || nextAccentHex);
            tr.toPortalAccent.setHex(nextAccentHex);
            tr.portalTargetThemeIdx = targetThemeIdx;
            tr.portalTexSwapped = false;
            tr.portalFlashHex = waveHex;
            tr.portalFlashSprite = targetThemeIdx === 2 ? SharedMat.spriteBlue : (targetThemeIdx === 1 ? SharedMat.spriteRed : SharedMat.spriteGreen);
            for (let i = 0; i < this.portals.length; i++) {
                this.portals[i].colorHex = spec.portalHex;
                this.portals[i].accentHex = nextAccentHex;
                this.portals[i].particleMat = spec.portalSprite;
                this.portals[i].accentSprite = nextAccentSprite;
            }
        }

        if (this.bloomPass) {
            const targetBloom = this.getBloomSpec(targetThemeIdx);
            tr.hasBloomTr = true;
            tr.fromBloomStr = this.bloomPass.strength;
            tr.toBloomStr = targetBloom.strength;
            tr.fromBloomRad = this.bloomPass.radius;
            tr.toBloomRad = targetBloom.radius;
            tr.fromBloomThresh = this.bloomPass.threshold;
            tr.toBloomThresh = targetBloom.threshold;
        } else {
            tr.hasBloomTr = false;
        }
        if (typeof InteractiveGrassSystem !== 'undefined' && InteractiveGrassSystem.uniforms && InteractiveGrassSystem.uniforms.uBloomActive) {
            InteractiveGrassSystem.uniforms.uBloomActive.value = (!AppSettings.isLow && !AppSettings.useMobileLimits && !!this.composer) ? 1.0 : 0.0;
        }

        this.themeTransition = tr;
    },

    updateThemeTransition(dt) {
        const tr = this.themeTransition;
        if (!tr) return;
        tr.elapsed += dt;
        let rawT = Math.min(1.0, tr.elapsed / tr.duration);

        let t = rawT * rawT * (3.0 - 2.0 * rawT);

        const map = this.map;
        const nextMats = window.GLOBAL_THEME_MATS ? window.GLOBAL_THEME_MATS[tr.toIdx] : null;
        if (nextMats) {
            nextMats.dirt.color.copy(tr.fromDirtCol).lerp(tr.toDirtCol, t);
            nextMats.grass.color.copy(tr.fromGrassCol).lerp(tr.toGrassCol, t);
            nextMats.rock.color.copy(tr.fromRockCol).lerp(tr.toRockCol, t);
            nextMats.wall.color.copy(tr.fromWallCol).lerp(tr.toWallCol, t);

            nextMats.dirt.emissive.copy(tr.fromDirtEm).lerp(tr.toDirtEm, t);
            nextMats.grass.emissive.copy(tr.fromGrassEm).lerp(tr.toGrassEm, t);
            nextMats.rock.emissive.copy(tr.fromRockEm).lerp(tr.toRockEm, t);
            nextMats.wall.emissive.copy(tr.fromWallEm).lerp(tr.toWallEm, t);
            nextMats.rock.specular.copy(tr.fromRockSpec).lerp(tr.toRockSpec, t);
        }

        const isDarkness = (this.isCorrupted && this.corruptedType === 'darkness');
        if (!isDarkness && !this.arenaEvolution && !this.bossLightClear) {
            if (this.scene && this.scene.background) this.scene.background.copy(tr.fromBgCol).lerp(tr.toBgCol, t);
            if (this.scene && this.scene.fog) this.scene.fog.color.copy(tr.fromFogCol).lerp(tr.toFogCol, t);
            if (this.dirLight) {
                this.dirLight.color.copy(tr.fromDirCol).lerp(tr.toDirCol, t);
                this.dirLight.intensity = tr.fromDirInt + (tr.toDirInt - tr.fromDirInt) * t;
            }
            if (this.ambientLight) {
                this.ambientLight.color.copy(tr.fromAmbCol).lerp(tr.toAmbCol, t);
                if (this.ambientLight.groundColor) this.ambientLight.groundColor.copy(tr.fromAmbGround).lerp(tr.toAmbGround, t);
                this.ambientLight.intensity = tr.fromAmbInt + (tr.toAmbInt - tr.fromAmbInt) * t;
            }
        }

        if (InteractiveGrassSystem.mat) {
            InteractiveGrassSystem.mat.color.copy(tr.fromGrassShader).lerp(tr.toGrassShader, t);
            InteractiveGrassSystem.mat.emissive.copy(tr.fromGrassEmShader).lerp(tr.toGrassEmShader, t);
            if (InteractiveGrassSystem.uniforms.uGroundGrassColor) {
                InteractiveGrassSystem.uniforms.uGroundGrassColor.value.copy(tr.fromGrassRoot).lerp(tr.toGrassRoot, t);
            }
        }
        if (TreeCanopySystem.mat) {
            TreeCanopySystem.mat.color.copy(tr.fromCanopyCol).lerp(tr.toCanopyCol, t);
            TreeCanopySystem.mat.emissive.copy(tr.fromCanopyEm).lerp(tr.toCanopyEm, t);
        }
        if (window.GLOBAL_TREE_MAT) window.GLOBAL_TREE_MAT.color.copy(tr.fromTreeCol).lerp(tr.toTreeCol, t);
        if (window.GLOBAL_DEBRIS_MAT) window.GLOBAL_DEBRIS_MAT.color.copy(tr.fromDebrisCol).lerp(tr.toDebrisCol, t);
        if (SharedMat.blobShadow) SharedMat.blobShadow.color.copy(tr.fromShadowCol).lerp(tr.toShadowCol, t);
        if (window.GLOBAL_FOG_MAT && !this.bossLightClear) {
            window.GLOBAL_FOG_MAT.color.copy(tr.fromGroundMistCol).lerp(tr.toGroundMistCol, t);
            window.GLOBAL_FOG_MAT.opacity = tr.fromFogOp + (tr.toFogOp - tr.fromFogOp) * t;
        }
        if (this.mistMat1) {
            this.mistMat1.color.copy(tr.fromMist1Col).lerp(tr.toMist1Col, t);
            if (!this.bossLightClear) {
                this.mistMat1.opacity = tr.fromMistOp + (tr.toMistOp - tr.fromMistOp) * t;
            }
            if (this.mistMat1.uniforms && this.mistMat1.uniforms.uEdgeColor) {
                this.mistMat1.uniforms.uEdgeColor.value.copy(tr.fromMistEdgeCol).lerp(tr.toMistEdgeCol, t);
            }
            if (this.mistMat1.uniforms && this.mistMat1.uniforms.uIceFactor) {
                this.mistMat1.uniforms.uIceFactor.value = tr.fromIceFactor + (tr.toIceFactor - tr.fromIceFactor) * t;
            }
        }

        if (map) {
            if (map.meshAbyss && map.meshAbyss.material) {
                map.meshAbyss.material.color.copy(tr.fromAbyssCol).lerp(tr.toAbyssCol, t);
            }
            if (map.meshPitBed && map.meshPitBed.material) {
                map.meshPitBed.material.color.copy(tr.fromBedCol).lerp(tr.toBedCol, t);
            }
            if (map.meshIceFloor && window.GLOBAL_ICE_MAT) {
                window.GLOBAL_ICE_MAT.opacity = tr.fromIceOp + (tr.toIceOp - tr.fromIceOp) * t;
                if (rawT >= 1.0) {
                    map.meshIceFloor.visible = (tr.toIdx === 2);
                    window.GLOBAL_ICE_MAT.opacity = 0.80;
                }
            }
            const lerpFloatAttr = (attr, fromArr, toArr) => {
                if (!attr || !fromArr || !toArr) return;
                const arr = attr.array;
                for (let i = 0, len = arr.length; i < len; i++) {
                    arr[i] = fromArr[i] + (toArr[i] - fromArr[i]) * t;
                }
                attr.needsUpdate = true;
            };
            if (map.meshPitSkirt) {
                if (map.meshPitSkirt.material) {
                    map.meshPitSkirt.material.color.setRGB(1, 1, 1);
                    map.meshPitSkirt.material.specular.copy(tr.fromSkirtSpec).lerp(tr.toSkirtSpec, t);
                }
                if (map.meshPitSkirt.geometry) {
                    lerpFloatAttr(map.meshPitSkirt.geometry.attributes.color, tr.fromSkirtCols, tr.toSkirtCols);
                }
            }
            if (map.meshPitBanks) {
                if (map.meshPitBanks.material) {
                    map.meshPitBanks.material.color.setRGB(1, 1, 1);
                    map.meshPitBanks.material.specular.copy(tr.fromBankSpec).lerp(tr.toBankSpec, t);
                }
                if (map.meshPitBanks.geometry) {
                    lerpFloatAttr(map.meshPitBanks.geometry.attributes.color, tr.fromBankCols, tr.toBankCols);
                }
            }
            if (map.meshPitRimStones) {
                if (map.meshPitRimStones.material && nextMats) {
                    map.meshPitRimStones.material.color.copy(nextMats.wall.color);
                    map.meshPitRimStones.material.emissive.copy(nextMats.wall.emissive);
                    map.meshPitRimStones.material.specular.copy(tr.fromRimSpec).lerp(tr.toRimSpec, t);
                }
                lerpFloatAttr(map.meshPitRimStones.instanceColor, tr.fromRimCols, tr.toRimCols);
            }
            if (map.meshShoreFoam) {
                map.meshShoreFoam.position.y = tr.fromShoreY + (tr.toShoreY - tr.fromShoreY) * t;
                if (map.meshShoreFoam.geometry && tr.fromShoreXZ && tr.toShoreXZ) {
                    const posAttr = map.meshShoreFoam.geometry.attributes.position;
                    const posArr = posAttr.array;
                    for (let i = 0, n = tr.fromShoreXZ.length >> 1; i < n; i++) {
                        const i2 = i * 2, i3 = i * 3;
                        posArr[i3]     = tr.fromShoreXZ[i2]     + (tr.toShoreXZ[i2]     - tr.fromShoreXZ[i2])     * t;
                        posArr[i3 + 2] = tr.fromShoreXZ[i2 + 1] + (tr.toShoreXZ[i2 + 1] - tr.fromShoreXZ[i2 + 1]) * t;
                    }
                    posAttr.needsUpdate = true;
                    if (rawT >= 1.0) map.meshShoreFoam.geometry.computeBoundingSphere();
                }
            }
            if (map.meshPitPads) {
                map.meshPitPads.position.y = tr.fromPadY + (tr.toPadY - tr.fromPadY) * t;
                if (map.meshPitPads.material) {
                    map.meshPitPads.material.color.copy(tr.fromPadCol).lerp(tr.toPadCol, t);
                    map.meshPitPads.material.emissive.copy(tr.fromPadEm).lerp(tr.toPadEm, t);
                    map.meshPitPads.material.opacity = tr.fromPadOp + (tr.toPadOp - tr.fromPadOp) * t;
                }
            }
            if (map.meshPitAccents) {
                map.meshPitAccents.position.y = tr.fromPadY + (tr.toPadY - tr.fromPadY) * t;
                if (map.meshPitAccents.material) {
                    map.meshPitAccents.material.color.copy(tr.fromAccentCol).lerp(tr.toAccentCol, t);
                    map.meshPitAccents.material.emissive.copy(tr.fromAccentEm).lerp(tr.toAccentEm, t);
                }
            }
        }

        if (this.portals && this.portals.length > 0) {
            const p0 = this.portals[0];
            if (!tr.portalTexSwapped && rawT >= 0.25) {
                tr.portalTexSwapped = true;
                this.applyPortalFrameTexture(tr.portalTargetThemeIdx);
                const burstMat = tr.portalFlashSprite || SharedMat.spriteWhite;
                const pCount = AppSettings.isLow ? 4 : 8;
                for (let i = 0; i < this.portals.length; i++) {
                    const pt = this.portals[i];
                    if (this.player) {
                        const pdx = this.player.x - pt.x;
                        const pdz = this.player.y - pt.y;
                        if (pdx * pdx + pdz * pdz > 1800 * 1800) continue;
                    }
                    for (let k = 0; k < pCount; k++) {
                        const ang = (Math.PI * 2 * k) / pCount + Math.random() * 0.35;
                        const p = this.getParticle();
                        p.spawn(pt.x + Math.cos(ang) * 26, MathUtils.randomRange(8, 38), pt.y + Math.sin(ang) * 18, burstMat, 'spark');
                        p.vx = Math.cos(ang) * 55;
                        p.vy = MathUtils.randomRange(35, 75);
                        p.vz = Math.sin(ang) * 55;
                    }
                }
            }
            if (p0.frameMat && p0.frameMat.emissive) {
                if (rawT >= 1.0) {
                    p0.frameMat.emissive.setHex(0x000000);
                    p0.frameMat.emissiveIntensity = 0.0;
                } else {
                    p0.frameMat.emissive.setHex(tr.portalFlashHex);
                    p0.frameMat.emissiveIntensity = Math.sin(rawT * Math.PI) * 0.42;
                }
            }
            if (rawT >= 1.0 && !tr.portalTexSwapped) {
                tr.portalTexSwapped = true;
                this.applyPortalFrameTexture(tr.portalTargetThemeIdx);
            }
            if (p0.vortexMat && p0.vortexMat.uniforms) {
                p0.vortexMat.uniforms.uColorA.value.copy(tr.fromPortalCol).lerp(tr.toPortalCol, t);
                p0.vortexMat.uniforms.uColorB.value.copy(tr.fromPortalAccent).lerp(tr.toPortalAccent, t);
            }
            if (p0.beaconMat && p0.beaconMat.uniforms) {
                p0.beaconMat.uniforms.uColorA.value.copy(tr.fromPortalCol).lerp(tr.toPortalCol, t);
                p0.beaconMat.uniforms.uColorB.value.copy(tr.fromPortalAccent).lerp(tr.toPortalAccent, t);
            }
            if (p0.innerRimMat) p0.innerRimMat.color.copy(tr.fromPortalCol).lerp(tr.toPortalCol, t);
            if (p0.crystalMat) p0.crystalMat.emissive.copy(tr.fromPortalAccent).lerp(tr.toPortalAccent, t);
            if (p0.baseRuneMat) p0.baseRuneMat.color.copy(tr.fromPortalCol).lerp(tr.toPortalCol, t);
            if (p0.pulseRingMat) p0.pulseRingMat.color.copy(tr.fromPortalAccent).lerp(tr.toPortalAccent, t);
        }

        if (this.bloomPass && tr.hasBloomTr) {
            this.bloomPass.strength = tr.fromBloomStr + (tr.toBloomStr - tr.fromBloomStr) * t;
            this.bloomPass.radius = tr.fromBloomRad + (tr.toBloomRad - tr.fromBloomRad) * t;
            this.bloomPass.threshold = tr.fromBloomThresh + (tr.toBloomThresh - tr.fromBloomThresh) * t;
        }

        if (rawT >= 1.0) {
            this.themeTransition = null;
        }
    },

    queueDrop(type, originX, originY, spreadRadius, isVolcano = false) {
        this.pendingDrops.push({ type, x: originX, y: originY, rad: spreadRadius, isVolcano });
    },

    damageEssenceContainersInRadius(cx, cy, radius, source = 'explosion') {
        if (!this.essenceContainers) return;
        for (let i = 0, len = this.essenceContainers.length; i < len; i++) {
            const c = this.essenceContainers[i];
            if (!c || !c.active || c.dead) continue;
            const maxR = radius + (c.radius || 20);
            const dx = c.x - cx, dy = c.y - cy;
            if (dx * dx + dy * dy <= maxR * maxR) {
                c.takeDamage(1, source, false, false);
            }
        }
    },

    clearPodRespawnSlots() {
        if (!this._podRespawnSlots) return;
        for (let i = 0; i < this._podRespawnSlots.length; i++) {
            this._podRespawnSlots[i].active = false;
        }
    },

    scheduleEssenceContainerRespawn(brokenX, brokenY) {
        if (!this.player || this.player.dead) return false;
        if (this.isBossFloor ? (this.bossDefeatedTimer > 0 || this.bossCountdownDelay > 0 || this._bossIsDying) : this.floorEndTriggered) return false;
        if (!this._podRespawnSlots) {
            this._podRespawnSlots = [
                { active: false, delay: 0, avoidX: 0, avoidY: 0 },
                { active: false, delay: 0, avoidX: 0, avoidY: 0 },
                { active: false, delay: 0, avoidX: 0, avoidY: 0 }
            ];
        }
        const cap = this.maxActiveEssenceContainers || (this.isBossFloor ? 2 : 3);
        let activeCount = 0;
        if (this.essenceContainers) {
            for (let i = 0, len = this.essenceContainers.length; i < len; i++) {
                if (this.essenceContainers[i].active) activeCount++;
            }
        }
        let queuedCount = 0;
        let freeSlot = null;
        for (let i = 0; i < this._podRespawnSlots.length; i++) {
            const s = this._podRespawnSlots[i];
            if (s.active) queuedCount++;
            else if (!freeSlot) freeSlot = s;
        }
        if (activeCount + queuedCount >= cap || !freeSlot) return false;
        freeSlot.active = true;
        freeSlot.delay = MathUtils.randomRange(11.0, 14.5);
        freeSlot.avoidX = brokenX;
        freeSlot.avoidY = brokenY;
        return true;
    },

    _isPointOffCamera(wx, wy) {
        if (!this.camera || !Game._vec3Screen || typeof Game._vec3Screen.project !== 'function') return true;
        Game._vec3Screen.set(wx, 18, wy).project(this.camera);
        if (Game._vec3Screen.z < -1 || Game._vec3Screen.z > 1) return true;
        return Math.abs(Game._vec3Screen.x) > 1.12 || Math.abs(Game._vec3Screen.y) > 1.12;
    },

    spawnInitialEssenceContainers(count = null) {
        if (!this.map || !this.essenceContainers || !this.player || this.player.dead) return 0;
        const target = (typeof count === 'number') ? count : (this.maxActiveEssenceContainers || (this.isBossFloor ? 2 : 3));
        let spawned = 0;
        for (let i = 0; i < target; i++) {
            const ok = this.trySpawnEssenceContainer({ minPairDist: 260 })
                || this.trySpawnEssenceContainer({ minPairDist: 140 });
            if (ok) spawned++;
        }
        return spawned;
    },

    trySpawnEssenceContainer(opts = null) {
        if (!this.map || !this.essenceContainers || !this.player || this.player.dead) return false;
        if (this.isBossFloor && (this.bossDefeatedTimer > 0 || this.bossCountdownDelay > 0 || this._bossIsDying)) return false;

        const avoidX = (opts && typeof opts.avoidX === 'number') ? opts.avoidX : null;
        const avoidY = (opts && typeof opts.avoidY === 'number') ? opts.avoidY : null;
        const minPairDist = (opts && typeof opts.minPairDist === 'number') ? opts.minPairDist : 160;
        const minAvoidDist = (opts && typeof opts.minAvoidDist === 'number') ? opts.minAvoidDist : 200;
        const minPropClearSq = 88 * 88;
        const minPortalClearSq = 96 * 96;
        const minAuraClearSq = 84 * 84;
        const minTreeClearSq = 76 * 76;
        const cap = this.maxActiveEssenceContainers || (this.isBossFloor ? 2 : 3);
        const minPlayerDist = this.isBossFloor ? 500 : 620;
        const hardMinPlayerDist = this.isBossFloor ? 340 : 440;

        let activeCount = 0;
        let freeSlot = null;
        for (let i = 0, len = this.essenceContainers.length; i < len; i++) {
            const c = this.essenceContainers[i];
            if (c.active) activeCount++;
            else if (!freeSlot) freeSlot = c;
        }
        if (activeCount >= cap || !freeSlot) return false;

        let bossX = null, bossY = null;
        if (this.isBossFloor && this.enemies) {
            for (let i = 0, len = this.enemies.length; i < len; i++) {
                const e = this.enemies[i];
                if (e && e.isBoss && !e.dead) { bossX = e.x; bossY = e.y; break; }
            }
        }

        const grid = this.map.grid;
        const mapW = this.map.width || (grid ? grid.length : 0);
        const mapH = this.map.height || (grid && grid[0] ? grid[0].length : 0);
        const canDirectPick = !!(grid && mapW > 2 && mapH > 2 && !this.map._forceMockTile);

        let chosenX = null, chosenY = null;
        let bestOffX = null, bestOffY = null, bestOffDistSq = -1;
        const px = this.player.x, py = this.player.y;

        for (let attempt = 0; attempt < 96; attempt++) {
            let tx, ty;
            if (canDirectPick) {
                tx = 1 + ((Math.random() * (mapW - 2)) | 0);
                ty = 1 + ((Math.random() * (mapH - 2)) | 0);
                if (!grid[tx] || grid[tx][ty] !== 2) continue;
            } else {
                const tile = this.map.getRandomFloorTile ? this.map.getRandomFloorTile() : null;
                if (!tile) break;
                tx = tile.x; ty = tile.y;
                if (grid && grid[tx] && grid[tx][ty] !== 2) continue;
            }

            const wx = tx * TILE_SIZE + TILE_SIZE * 0.5;
            const wy = ty * TILE_SIZE + TILE_SIZE * 0.5;
            const dpx = wx - px, dpy = wy - py;
            const dSq = dpx * dpx + dpy * dpy;
            if (dSq < hardMinPlayerDist * hardMinPlayerDist) continue;

            if (bossX !== null) {
                const dbx = wx - bossX, dby = wy - bossY;
                if (dbx * dbx + dby * dby < 140 * 140) continue;
            }

            if (avoidX !== null && avoidY !== null) {
                const reqAvoid = attempt < 64 ? minAvoidDist : 120;
                const ax = wx - avoidX, ay = wy - avoidY;
                if (ax * ax + ay * ay < reqAvoid * reqAvoid) continue;
            }

            const reqPair = attempt < 64 ? minPairDist : 110;
            let blocked = false;
            for (let j = 0, len = this.essenceContainers.length; j < len; j++) {
                const other = this.essenceContainers[j];
                if (other.active) {
                    const ox = wx - other.x, oy = wy - other.y;
                    if (ox * ox + oy * oy < reqPair * reqPair) {
                        blocked = true;
                        break;
                    }
                }
            }
            // Distanza di sicurezza da casse, anfore, alberi, obelischi e portali
            if (!blocked && this.propsCrates) {
                for (let j = 0, len = this.propsCrates.length; j < len; j++) {
                    const pr = this.propsCrates[j];
                    if (pr && pr.active) {
                        const dx = wx - pr.x, dy = wy - pr.y;
                        if (dx * dx + dy * dy < minPropClearSq) { blocked = true; break; }
                    }
                }
            }
            if (!blocked && this.propsUrns) {
                for (let j = 0, len = this.propsUrns.length; j < len; j++) {
                    const pr = this.propsUrns[j];
                    if (pr && pr.active) {
                        const dx = wx - pr.x, dy = wy - pr.y;
                        if (dx * dx + dy * dy < minPropClearSq) { blocked = true; break; }
                    }
                }
            }
            if (!blocked && this.portals) {
                for (let j = 0, len = this.portals.length; j < len; j++) {
                    const pt = this.portals[j];
                    if (pt) {
                        const dx = wx - pt.x, dy = wy - pt.y;
                        if (dx * dx + dy * dy < minPortalClearSq) { blocked = true; break; }
                    }
                }
            }
            if (!blocked && this.auras) {
                for (let j = 0, len = this.auras.length; j < len; j++) {
                    const au = this.auras[j];
                    if (au) {
                        const dx = wx - au.x, dy = wy - au.y;
                        if (dx * dx + dy * dy < minAuraClearSq) { blocked = true; break; }
                    }
                }
            }
            if (!blocked && this.map.treePositions) {
                for (let j = 0, len = this.map.treePositions.length; j < len; j++) {
                    const tr = this.map.treePositions[j];
                    if (tr) {
                        const dx = wx - tr.x, dy = wy - tr.z;
                        if (dx * dx + dy * dy < minTreeClearSq) { blocked = true; break; }
                    }
                }
            }
            if (blocked) continue;

            const offCam = this._isPointOffCamera(wx, wy);
            if (!offCam) continue;

            if (dSq > bestOffDistSq) {
                bestOffDistSq = dSq;
                bestOffX = wx;
                bestOffY = wy;
            }
            if (dSq >= minPlayerDist * minPlayerDist) {
                chosenX = wx;
                chosenY = wy;
                break;
            }
        }

        if (chosenX === null && bestOffX !== null) {
            chosenX = bestOffX;
            chosenY = bestOffY;
        }
        if (chosenX === null || chosenY === null) return false;

        freeSlot.spawn(chosenX, chosenY, this.currentThemeIndex || 0);
        return true;
    },

    update(combatDt, visualDt) {
        if (this.state !== 'PLAYING' && this.state !== 'PAUSED') return;
        let dt = combatDt;

        let safeVisualDt = Math.min(visualDt, 0.1);
        if (this.visualTime === undefined) this.visualTime = 0;
        this.visualTime += safeVisualDt;
        this.particlesThisFrame = 0;
        this.debrisThisFrame = 0;

        if (this.themeTransition) {
            this.updateThemeTransition(safeVisualDt);
        }

        // --- SISTEMA TIME-SLICING: Elaborazione Coda Drop (Previene i freeze) ---
        if (this.pendingDrops && this.pendingDrops.length > 0) {

            let limit = AppSettings.isLow ? 2 : (AppSettings.useMobileLimits ? 4 : 10);
            let toProcess = Math.min(this.pendingDrops.length, limit);

            for (let i = 0; i < toProcess; i++) {
                let d = this.pendingDrops.pop();

                let angle = Math.random() * Math.PI * 2;
                let dist = d.rad > 0 ? MathUtils.randomRange(15, d.rad) : 0;
                let dropX = d.x + Math.cos(angle) * dist;
                let dropY = d.y + Math.sin(angle) * dist;

                if (this.map && this.map.isSolid(dropX, dropY)) { dropX = d.x; dropY = d.y; }

               if (d.type === 'coin') this.getCoin().spawn(dropX, dropY, d.isVolcano, false);
                else if (d.type === 'crystal') this.getCoin().spawn(dropX, dropY, true, true);
                else if (d.type === 'life') this.getExtraLife().spawn(dropX, dropY);
                else if (d.type === 'essence') {
                    // Drop dai mostri 100% casuale su tutti i biomi (1/3 ciascuna); le fosse generano l'essenza del bioma
                    const chosenEss = ESSENCE_TYPES[Math.floor(Math.random() * 3)];
                    this.getEssence().spawn(dropX, dropY, chosenEss);
                }
            }
        }

        let debrisMovedMask = 0;
        for (let i = 0, len = this.debris.length; i < len; i++) {
            const d = this.debris[i];
            if (d.active && d.update(safeVisualDt)) {
                debrisMovedMask |= (1 << d.shapeType);
            }
        }

        if (debrisMovedMask && Game.debrisMeshes) {
            if (debrisMovedMask & 1) Game.debrisMeshes[0].instanceMatrix.needsUpdate = true;
            if (debrisMovedMask & 2) Game.debrisMeshes[1].instanceMatrix.needsUpdate = true;
            if (debrisMovedMask & 4) Game.debrisMeshes[2].instanceMatrix.needsUpdate = true;
        }
        for (let i = this.activeParticles.length - 1; i >= 0; i--) this.activeParticles[i].update(safeVisualDt);
        for (let i = 0, len = this.floatingTexts.length; i < len; i++) if(this.floatingTexts[i].active) this.floatingTexts[i].update(safeVisualDt);

        if (this.flashLights && this.flashLights.length > 0) {
            for (let i = 0; i < this.flashLights.length; i++) {
                let fl = this.flashLights[i];
                if (fl && fl.life > 0) {
                    fl.life -= safeVisualDt;
                    fl.light.intensity *= (fl.life / fl.maxLife);
                } else if (fl && fl.light) {
                    fl.light.intensity = 0;
                }
            }
        }

        if (this.map && this.map.obeliskMat && this.map.obeliskMat.emissiveMap) {
            this.map.obeliskMat.emissiveMap.offset.y -= safeVisualDt * 0.3;
        }

        if (this.auras && combatDt > 0 && this.player && !this.player.dead) {
            // FIX GPU: Tracciamo quali instancedMesh vanno aggiornate a fine ciclo
            let updateFlags = { blue: false, green: false, red: false, corrupted: false, obelisks: false };

            for (let i = 0; i < this.auras.length; i++) {
                let a = this.auras[i];
                if (!a.active) {
                    if (a.captured && a.darkenT < 1.0 && a.obeliskMat) {
                        a.darkenT = Math.min(1.0, a.darkenT + combatDt * 2.2);
                        const st = a.darkenT * a.darkenT * (3.0 - 2.0 * a.darkenT);
                        if (a._captureFromCol && a._captureToCol) {
                            a.obeliskMat.color.copy(a._captureFromCol).lerp(a._captureToCol, st);
                        }
                        if (a.obeliskMat.emissive && a._captureFromEm) {
                            const blackCol = this._tmpObBlack || (this._tmpObBlack = new THREE.Color(0x000000));
                            a.obeliskMat.emissive.copy(a._captureFromEm).lerp(blackCol, st);
                            a.obeliskMat.emissiveIntensity = (a._captureFromEmInt || 0) * (1.0 - st);
                        }
                    }
                    if (a.captured) {
                        const pdx = this.player.x - a.x;
                        const pdy = this.player.y - a.y;
                        if ((pdx * pdx + pdy * pdy) <= 1150 * 1150) {
                            a.ashTimer = (a.ashTimer || 0) - combatDt;
                            if (a.ashTimer <= 0) {
                                const baseInterval = AppSettings.isLow ? 0.34 : (AppSettings.useMobileLimits ? (AppSettings.isUltra ? 0.14 : 0.22) : 0.085);
                                a.ashTimer = baseInterval * MathUtils.randomRange(0.75, 1.25);
                                const count = (!AppSettings.useMobileLimits && !AppSettings.isLow && Math.random() < 0.40) ? 2 : 1;
                                for (let k = 0; k < count; k++) {
                                    const ang = Math.random() * Math.PI * 2;
                                    const rad = MathUtils.randomRange(5, 16);
                                    const ay = MathUtils.randomRange(6, 68);
                                    const ashMat = Math.random() < 0.62 ? SharedMat.spriteAsh : SharedMat.spriteAshDark;
                                    const ap = this.getParticle();
                                    ap.spawn(a.x + Math.cos(ang) * rad, ay, a.y + Math.sin(ang) * rad, ashMat, 'ash');
                                    ap.vx += Math.cos(ang) * MathUtils.randomRange(4, 14);
                                    ap.vz += Math.sin(ang) * MathUtils.randomRange(4, 14);
                                }
                                if (!AppSettings.isLow && Math.random() < 0.18) {
                                    const sm = this.getParticle();
                                    sm.spawn(a.x + MathUtils.randomRange(-10, 10), MathUtils.randomRange(10, 48), a.y + MathUtils.randomRange(-10, 10), SharedMat.spriteBlackSmoke, 'dust');
                                    sm.baseSize = MathUtils.randomRange(11, 18);
                                    sm.vy = MathUtils.randomRange(14, 26);
                                    sm.life = MathUtils.randomRange(0.7, 1.15);
                                    sm.maxLife = sm.life;
                                }
                            }
                        }
                    }
                    continue;
                }

                if (!a.originalRadiusSq) a.originalRadiusSq = a.radiusSq;

                let dx = this.player.x - a.x;
                let dy = this.player.y - a.y;
                let detectionRadius = Math.max(a.radius, 65);

                if ((dx * dx + dy * dy) <= detectionRadius * detectionRadius) {

                    let shrinkSpeed = 30;

                    if (a.type === 'corrupted') {
                       if (a.hazardTimer === undefined) a.hazardTimer = 0;
                            a.hazardTimer -= combatDt;
                            if (a.hazardTimer <= 0) {
                                let angle = Math.random() * Math.PI * 2;
                                let dist = Math.random() * Math.max(10, (a.radius - 30));
                                Game.getHazard().spawn(a.x + Math.cos(angle)*dist, a.y + Math.sin(angle)*dist, 35, 2.5, Game.player.stats.maxDmg * 0.4, 0xaa00ff, 'crystal_fire');
                                a.hazardTimer = MathUtils.randomRange(0.8, 1.5);
                            }
                        }

                        if (SkinSystem.selectedId === 'emerald_warden') shrinkSpeed *= 1.5;
                        a.radius -= shrinkSpeed * combatDt;
                        a.radiusSq = a.radius * a.radius;

                        if (a.obeliskMat && a.obeliskBaseHex !== undefined) {
                            const origR = Math.max(1, a.originalRadiusSq ? Math.sqrt(a.originalRadiusSq) : 240);
                            const drainFrac = Math.max(0, Math.min(1, (origR - a.radius) / Math.max(1, origR - 45)));
                            const brightScale = 1.0 - drainFrac * 0.22;
                            const tmpCol = this._tmpObColor || (this._tmpObColor = new THREE.Color());
                            tmpCol.setHex(a.obeliskBaseHex).multiplyScalar(brightScale);
                            a.obeliskMat.color.copy(tmpCol);
                        }

                        AudioEngine.playObeliskCapture(combatDt);
                        Haptics.onObeliskDrain(a);

                        if (a.volcanoTimer === undefined) a.volcanoTimer = 0;
                        a.volcanoTimer += combatDt;
                        if (a.volcanoTimer >= 2.8) {
                            a.volcanoTimer = 0;
                            Game.getCoin().spawn(a.x, a.y, true);
                            Game.getParticle().spawn(a.x, 65, a.y, SharedMat.spriteYellow, 'spark');
                        }

                        let meshes = this.map.auraMeshes[a.type];
                    let dummy = this._dummyFog;

                    // FIX MATEMATICO: Costruiamo la matrice da zero senza decompose()

                    dummy.position.set(a.x, 0, a.y);
                    dummy.rotation.set(0,0,0);
                    dummy.scale.setScalar(a.radius);
                    dummy.updateMatrix();
                    meshes.dome.setMatrixAt(a.colorIdx, dummy.matrix);

                    dummy.position.y = 0.5;
                    dummy.rotation.x = -Math.PI / 2;
                    dummy.scale.set(a.radius, a.radius, 1);
                    dummy.updateMatrix();
                    meshes.ring.setMatrixAt(a.colorIdx, dummy.matrix);

                    updateFlags[a.type] = true;

                    if (a.radius < 45) {
                        a.active = false;
                        a.captured = true;
                        a.darkenT = 0;
                        a.ashTimer = 0.05;

                        // Scala a 0 e rotazione pulita per collassare i poligoni ed evitare cilindri giganti
                        dummy.position.set(0, -2000, 0);
                        dummy.rotation.set(0, 0, 0);
                        dummy.scale.set(0, 0, 0);
                        dummy.updateMatrix();

                        meshes.dome.setMatrixAt(a.colorIdx, dummy.matrix);
                        meshes.ring.setMatrixAt(a.colorIdx, dummy.matrix);
                        if (a.icon) a.icon.visible = false;

                        if (a.rayIdx !== undefined && a.rayIdx >= 0 && this.map.raysMesh) {
                            this.map.raysMesh.setMatrixAt(a.rayIdx, dummy.matrix);
                            this.map.raysMesh.instanceMatrix.needsUpdate = true;
                        }

                        if (a.runeIdx !== undefined && a.runeIdx >= 0 && this.map.runesMesh) {
                            this.map.runesMesh.setMatrixAt(a.runeIdx, dummy.matrix);
                            this.map.runesMesh.instanceMatrix.needsUpdate = true;
                        }
                        if (a.floorGlowIdx !== undefined && a.floorGlowIdx >= 0 && this.map.floorGlowsMesh) {
                            this.map.floorGlowsMesh.setMatrixAt(a.floorGlowIdx, dummy.matrix);
                            this.map.floorGlowsMesh.instanceMatrix.needsUpdate = true;
                        }

                        // Oscura l'obelisco mantenendo la sua skin originale e aggiungi Alone di cenere/bruciatura alla base
                        if (a.obeliskMesh && a.obeliskMat) {
                            a._captureFromCol = a.obeliskMat.color.clone();
                            a._captureToCol = new THREE.Color(a.type === 'corrupted' ? 0x241e2c : 0x2c2e35);
                            a._captureFromEm = a.obeliskMat.emissive ? a.obeliskMat.emissive.clone() : null;
                            a._captureFromEmInt = a.obeliskMat.emissiveIntensity || 0;
                            if (a.obeliskMat.roughness !== undefined) {
                                a.obeliskMat.roughness = 0.94;
                                a.obeliskMat.metalness = 0.05;
                            }
                            let scorchMark = new THREE.Mesh(window.GLOBAL_SCORCH_GEO, SharedMat.scorchMark);
                            scorchMark.rotation.x = -Math.PI / 2;
                            scorchMark.position.y = 0.2;
                            a.obeliskMesh.add(scorchMark);
                        }

                        const ashBurst = AppSettings.isLow ? 8 : (AppSettings.useMobileLimits ? 14 : 24);
                        for (let p = 0; p < ashBurst; p++) {
                            const ang = Math.random() * Math.PI * 2;
                            const rad = MathUtils.randomRange(8, 22);
                            const ay = MathUtils.randomRange(6, 66);
                            const ashMat = Math.random() < 0.60 ? SharedMat.spriteAsh : SharedMat.spriteAshDark;
                            const ap = this.getParticle();
                            ap.spawn(a.x + Math.cos(ang) * rad, ay, a.y + Math.sin(ang) * rad, ashMat, 'ash');
                            const outSpd = MathUtils.randomRange(25, 75);
                            ap.vx = Math.cos(ang) * outSpd;
                            ap.vz = Math.sin(ang) * outSpd;
                            ap.vy = MathUtils.randomRange(24, 68);
                        }
                        const smokeBurst = AppSettings.isLow ? 2 : 5;
                        for (let p = 0; p < smokeBurst; p++) {
                            const sm = this.getParticle();
                            sm.spawn(a.x + MathUtils.randomRange(-14, 14), MathUtils.randomRange(12, 52), a.y + MathUtils.randomRange(-14, 14), SharedMat.spriteBlackSmoke, 'dust');
                            sm.baseSize = MathUtils.randomRange(18, 30);
                            sm.vy = MathUtils.randomRange(18, 40);
                            sm.life = MathUtils.randomRange(0.7, 1.1);
                            sm.maxLife = sm.life;
                        }

                        this.getHazard().spawn(a.x, a.y, 250, 0.4, 0, 0xffffff, 'nova_ring');
                        this.addTrauma(1.5);
                        AudioEngine.playShoot('explosive_arrow');
                        Haptics.onObeliskComplete();

                        let pCount = AppSettings.isLow ? 5 : 12;
                        for(let p=0; p<pCount; p++) this.getParticle().spawn(a.x, 20, a.y, SharedMat.spriteWhite, 'nova');

                        if (this.enemies && this.player) {
                            let expRadSq = 250 * 250;
                            let basePlayerAtk = ((this.player.stats.minDmg + this.player.stats.maxDmg) * 0.5) * this.player.modifiers.dmgMult;
                            for (let k = 0; k < this.enemies.length; k++) {
                                let e = this.enemies[k];
                                if (e && !e.dead && e.active && e.type !== 'crystal') {
                                    let edx = e.x - a.x;
                                    let edy = e.y - a.y;
                                    let edistSq = edx * edx + edy * edy;
                                    if (edistSq <= expRadSq) {
                                        let dist = Math.sqrt(edistSq) || 1;
                                        let nx = edx / dist;
                                        let ny = edy / dist;
                                        if (a.type === 'red') {

                                            e.takeDamage(basePlayerAtk, this.player, false, false);
                                            let burnDps = basePlayerAtk * 0.20;
                                            if (e.addBurn) {
                                                e.addBurn(burnDps, 5.0);
                                            } else {
                                                e.obeliskBurnDps = (e.obeliskBurnDps || 0) + burnDps;
                                                e.obeliskBurnTimer = 5.0;
                                            }
                                            let p = Game.getParticle();
                                            p.spawn(e.x, 20, e.y, SharedMat.spriteRed, 'flame');
                                        } else if (a.type === 'blue') {

                                            e.takeDamage(basePlayerAtk * 0.35, this.player, false, false);
                                            e.frozenTimer = 4.0;
                                            let p = Game.getParticle();
                                            p.spawn(e.x, 20, e.y, SharedMat.spriteBlue, 'spark');
                                        } else if (a.type === 'green') {

                                            e.takeDamage(basePlayerAtk * 0.35, this.player, false, false);
                                            let pushDist = e.isBoss ? 15 : (e.type === 'golem' ? 30 : 70);
                                            e.push(nx, ny, pushDist);
                                            e.slowedTimer = Math.max(e.slowedTimer || 0, 5.0);
                                            e.slowMult = 0.50;
                                            e.slowType = 'green';
                                            let p = Game.getParticle();
                                            p.spawn(e.x, 20, e.y, SharedMat.spriteGreen, 'dust');
                                        }
                                    }
                                }
                            }
                        }

                        if (a.type !== 'corrupted') {
                            let targetThemeIdx = (a.type === 'green') ? 0 : ((a.type === 'red') ? 1 : 2);
                            this.triggerThemeTransition(targetThemeIdx, a.x, a.y);
                        }

                        let itemsToSpawn = [];
                        let dropsRelic = false;

                        let droppedCrystal = (a.dropsCrystal !== undefined)
                            ? a.dropsCrystal
                            : ((a.type === 'corrupted') ? true : (Math.random() < Math.min(0.85, 0.10 + (this.floor * 0.04))));

                        let obRelicPenalty = 1 / (1 + this.player.relics.length * 0.25);

                        let obLifeChance = Math.min(0.20, 0.08 + this.floor * 0.009) * (this.player ? this.player.modifiers.healDropMult : 1.0);
                        if (a.type === 'corrupted') obLifeChance *= 1.25;
                        if (this.lives >= 3) obLifeChance /= (1 + (this.lives - 2) * 0.55);
                        if (this.player && this.player.modifiers.noHealDrops) obLifeChance = 0;

                        if (a.type === 'corrupted') {
                            if ((this.floorBonusRelics || 0) < 2 && Math.random() < (0.28 * obRelicPenalty)) {
                                dropsRelic = true;
                                this.floorBonusRelics = (this.floorBonusRelics || 0) + 1;
                            } else {
                                const corrCoins = 10 + Math.min(6, Math.floor((this.floor || 1) / 4));
                                for(let c=0; c<corrCoins; c++) itemsToSpawn.push('coin');
                            }
                            if (Math.random() < obLifeChance) itemsToSpawn.push('life');
                        } else {
                            if (Math.random() < obLifeChance) itemsToSpawn.push('life');
                            const obCoins = MathUtils.randomInt(2, 4) + Math.min(3, Math.floor((this.floor || 1) / 6));
                            for(let c=0; c<obCoins; c++) itemsToSpawn.push('coin');
                            itemsToSpawn.push('essence');
                            if (Math.random() < 0.30) itemsToSpawn.push('essence');
                            if ((this.floorBonusRelics || 0) < 1 && Math.random() < (0.002 * obRelicPenalty)) {
                                dropsRelic = true;
                                this.floorBonusRelics = (this.floorBonusRelics || 0) + 1;
                            }
                        }

                        if (droppedCrystal) {
                            SkinSystem.addCrystals(1);
                            AudioEngine.playCrystalDrop();
                            if (this.player) {
                                this.player.showOverheadCrystal();
                                this.getFloatingText().spawn(this.player.x, this.player.y - 35, "CRISTALLO VIOLA +1!", '#e879f9', 42, true);
                            }
                        }

                        let minRadius = 45;
                        let maxRadius = 80;
                        let angleStep = (Math.PI * 2) / itemsToSpawn.length;

                        for (let j = 0; j < itemsToSpawn.length; j++) {
                            let type = itemsToSpawn[j];
                            let dist = MathUtils.randomRange(minRadius, maxRadius);
                            let angle = angleStep * j + Math.random();
                            let dropX = a.x + Math.cos(angle) * dist;
                            let dropY = a.y + Math.sin(angle) * dist;

                            if (this.map.isSolid(dropX, dropY)) {
                                dropX = this.player.x + MathUtils.randomRange(-15, 15);
                                dropY = this.player.y + MathUtils.randomRange(-15, 15);
                            }

                            this.queueDrop(type, dropX, dropY, 0, false);
                        }

                      if (dropsRelic) {
                                    let choices = RelicSystem.getChoices();
                                    if (choices.length > 0) {
                                        let dropRelic = choices[0];
                                        dropRelic.apply(Game.player);
                                        Game.player.relics.push(dropRelic);
                                        const relicCountEl = document.getElementById('relic-screen-count');
                if (relicCountEl) relicCountEl.innerText = Game.player.relics.length;
                AudioEngine.playRelicDrop();
                                        Game.getFloatingText().spawn(a.x, a.y + 60, "RELIQUIA: " + dropRelic.name.toUpperCase(), '#cc33ff', 45, true);
                                    } else {
                                        for(let c=0; c<8; c++) this.queueDrop('coin', a.x, a.y, 40, true);
                                    }
                                }

                                this.getFloatingText().spawn(a.x, a.y + 40, "OBELISCO PROSCIUGATO!", '#00DDFF', 40, true);

                                let obDur = (SkinSystem.selectedId === 'emerald_warden') ? 13.0 : 10.0;
                                if (a.type === 'corrupted') {
                                    Game.addUltimateCharge(50);
                                    Game.player.obeliskDmgTimer = obDur; Game.player.obeliskDmgVal = 1.10;
                                    Game.player.obeliskSpdTimer = obDur; Game.player.obeliskSpdVal = 1.10;
                                    Game.getFloatingText().spawn(Game.player.x - 15, Game.player.y + 20, `+50% ULT`, '#aa00ff', 25, true);
                                    Game.getFloatingText().spawn(Game.player.x + 15, Game.player.y + 20, `+10% ATK/VEL ${Math.round(obDur)}s`, '#ff3300', 25, true);
                                    Game.getParticle().spawn(Game.player.x, 20, Game.player.y, SharedMat.spritePink, 'spark');
                                } else if (a.type === 'red') {
                                    Game.addUltimateCharge(25);
                                    Game.player.obeliskBurnTimer = obDur;
                                    Game.getFloatingText().spawn(Game.player.x - 15, Game.player.y + 20, `+25% ULT`, '#00DDFF', 25, true);
                                    Game.getFloatingText().spawn(Game.player.x + 15, Game.player.y + 20, `FUOCO & RESPINTA ${Math.round(obDur)}s`, '#ff3300', 25, true);
                                    Game.getParticle().spawn(Game.player.x, 20, Game.player.y, SharedMat.spriteRed, 'spark');
                                } else if (a.type === 'blue') {
                                    Game.addUltimateCharge(25);
                                    Game.player.obeliskSlowTimer = obDur;
                                    Game.getFloatingText().spawn(Game.player.x - 15, Game.player.y + 20, `+25% ULT`, '#00DDFF', 25, true);
                                    Game.getFloatingText().spawn(Game.player.x + 15, Game.player.y + 20, `GELIDITÀ & STUN ${Math.round(obDur)}s`, '#00aaff', 25, true);
                                    Game.getParticle().spawn(Game.player.x, 20, Game.player.y, SharedMat.spriteBlue, 'spark');
                                } else if (a.type === 'green') {
                                    Game.addUltimateCharge(25);
                                    Game.player.obeliskHealTimer = obDur;
                                    Game.player.tempHp = Math.max(Game.player.tempHp || 0, Game.player.stats.maxHp * 0.20);
                                    if (Game.player.glacialShieldMesh) {
                                        Game.player.glacialShieldMesh.material.color.setHex(0x22ff44);
                                        Game.player.glacialShieldMesh.visible = true;
                                    }
                                    Game.getFloatingText().spawn(Game.player.x - 15, Game.player.y + 20, `+25% ULT`, '#00DDFF', 25, true);
                                    Game.getFloatingText().spawn(Game.player.x + 15, Game.player.y + 20, `RIGENERAZIONE & SCUDO ${Math.round(obDur)}s`, '#33ff00', 25, true);
                                    Game.getParticle().spawn(Game.player.x, 20, Game.player.y, SharedMat.spriteGreen, 'spark');
                                }
                                Game.getParticle().spawn(Game.player.x, 20, Game.player.y, SharedMat.spriteWhite, 'spark');

                            }
                        }
                    }

            if (updateFlags.blue) { this.map.auraMeshes.blue.dome.instanceMatrix.needsUpdate = true; this.map.auraMeshes.blue.ring.instanceMatrix.needsUpdate = true; }
            if (updateFlags.green) { this.map.auraMeshes.green.dome.instanceMatrix.needsUpdate = true; this.map.auraMeshes.green.ring.instanceMatrix.needsUpdate = true; }
            if (updateFlags.red) { this.map.auraMeshes.red.dome.instanceMatrix.needsUpdate = true; this.map.auraMeshes.red.ring.instanceMatrix.needsUpdate = true; }
            if (updateFlags.corrupted) { this.map.auraMeshes.corrupted.dome.instanceMatrix.needsUpdate = true; this.map.auraMeshes.corrupted.ring.instanceMatrix.needsUpdate = true; }
            if (updateFlags.obelisks && this.map.auraMeshes && this.map.auraMeshes.obelisks) this.map.auraMeshes.obelisks.instanceMatrix.needsUpdate = true;
        }

        InteractiveGrassSystem.uniforms.uTime.value = this.visualTime;
        if (this.camera) InteractiveGrassSystem.uniforms.uCamPos.value.copy(this.camera.position);

        let windSources = InteractiveGrassSystem.uniforms.uWindSources.value;
        let windCount = 0; const activeMaxWind = AppSettings.maxWindSources;

        // OTTIMIZZAZIONE CPU: Culling centrato sul GIOCATORE, non sulla telecamera sfalsata!
        let focalX = this.player ? this.player.x : this.camera.position.x;
        let focalZ = this.player ? this.player.y : this.camera.position.z;
        let maxWindDistSq = 1500 * 1500;

        if (this.player && !this.player.dead && windCount < activeMaxWind) {
            let windForce = this.player.isDashing ? 4.5 : (Game.ultimateActive ? 2.5 : 1.3);
            windSources[windCount].set(this.player.x, windForce, this.player.y);
            windCount++;
        }

        if (this.explosionWinds && this.explosionWinds.length > 0) {
            for (let i = this.explosionWinds.length - 1; i >= 0; i--) {
                let ew = this.explosionWinds[i];
                ew.life -= dt;
                if (ew.life <= 0) {
                    this.explosionWinds[i] = this.explosionWinds[this.explosionWinds.length - 1];
                    this.explosionWinds.pop();
                    if (this._explosionWindPool) this._explosionWindPool.push(ew);
                    continue;
                }
                if (windCount < activeMaxWind) {
                    let dx = ew.x - focalX, dz = ew.z - focalZ;
                    if ((dx * dx + dz * dz) < maxWindDistSq) {
                        let f = ew.force * (ew.life / ew.maxLife);
                        windSources[windCount++].set(ew.x, f, ew.z);
                    }
                }
            }
        }

        for (let i = 0; i < this.hazards.length; i++) {
            let h = this.hazards[i];
            if (!h.active || windCount >= activeMaxWind) continue;
            if (h.type === 'nova_ring' || h.type === 'crystal_nova_ring') {
                let dx = h.x - focalX, dz = h.y - focalZ;
                if ((dx * dx + dz * dz) < maxWindDistSq) {
                    if (h.radius < 75 || activeMaxWind - windCount < 4) {
                        windSources[windCount++].set(h.x, 3.6, h.y);
                    } else {
                        let points = Math.min(AppSettings.useMobileLimits ? 4 : 6, activeMaxWind - windCount);
                        for (let j = 0; j < points && windCount < activeMaxWind; j++) {
                            let a = (Math.PI * 2 / points) * j + (Game.playTime * 5);
                            windSources[windCount++].set(h.x + Math.cos(a) * h.radius, 2.2, h.y + Math.sin(a) * h.radius);
                        }
                    }
                }
            } else if (h.type === 'enemy_firewall') {
                let dx = h.x - focalX, dz = h.y - focalZ;
                if ((dx * dx + dz * dz) < maxWindDistSq) {
                    if (activeMaxWind - windCount < 3) {
                        let a = h.dirAngle;
                        windSources[windCount++].set(h.x + Math.cos(a) * h.radius, 2.5, h.y + Math.sin(a) * h.radius);
                    } else {
                        for (let s = -1; s <= 1 && windCount < activeMaxWind; s++) {
                            let a = h.dirAngle + s * 0.42;
                            windSources[windCount++].set(h.x + Math.cos(a) * h.radius, 2.2, h.y + Math.sin(a) * h.radius);
                        }
                    }
                }
            }
        }

        for (let i = 0, len = this.projectiles.length; i < len; i++) {
            if (windCount >= activeMaxWind) break;
            let p = this.projectiles[i];
            if (p.active || p.windIntensity > 0) {
                let wx = p.active ? p.x : p.windX;
                let wz = p.active ? p.y : p.windZ;
                let dx = wx - focalX;
                let dz = wz - focalZ;
                if ((dx * dx + dz * dz) < maxWindDistSq) {
                    let wf = p.active ? 2.0 : p.windIntensity;
                    windSources[windCount].set(wx, wf, wz);
                    windCount++;
                }
            }
        }
        InteractiveGrassSystem.uniforms.uWindCount.value = windCount;

        if (InteractiveGrassSystem.uniforms.uWaveRings) {
            let waveRings = InteractiveGrassSystem.uniforms.uWaveRings.value;
            let ringCount = 0;
            const maxWaveRings = waveRings.length;
            if (this.totems) {
                for (let i = 0; i < this.totems.length && ringCount < maxWaveRings; i++) {
                    const tt = this.totems[i];
                    if (tt.active && tt.state === 'active' && tt.waveActive) {
                        const dx = tt.x - focalX, dz = tt.y - focalZ;
                        if (dx * dx + dz * dz < maxWindDistSq) {
                            const fade = 1.0 - (tt.waveElapsed / Math.max(0.05, tt.waveDuration)) * 0.35;
                            waveRings[ringCount++].set(tt.x, tt.y, tt.waveRadius, 2.35 * fade);
                        }
                    }
                }
            }
            for (let i = 0; i < this.hazards.length && ringCount < maxWaveRings; i++) {
                const hh = this.hazards[i];
                if (hh.active && (hh.type === 'nova_ring' || hh.type === 'crystal_nova_ring' || hh.type === 'seismic_nova_ring')) {
                    const dx = hh.x - focalX, dz = hh.y - focalZ;
                    if (dx * dx + dz * dz < maxWindDistSq) {
                        waveRings[ringCount++].set(hh.x, hh.y, hh.radius, 2.1);
                    }
                }
            }
            InteractiveGrassSystem.uniforms.uWaveRingCount.value = ringCount;
        }

        this.frameCount++;
        this.playTime += combatDt;

        if (this.isCorrupted && combatDt > 0 && this.player && !this.player.dead) {
            if (this.corruptedType === 'acid_pools') {
                if (!this.acidPoolTimer) this.acidPoolTimer = 0;
                this.acidPoolTimer -= combatDt;
                if (this.acidPoolTimer <= 0) {
                    let angle = Math.random() * Math.PI * 2;
                    let dist = MathUtils.randomRange(80, 300);
                    let rx = this.player.x + Math.cos(angle) * dist;
                    let ry = this.player.y + Math.sin(angle) * dist;
                    if (!this.map.isSolid(rx, ry)) {
                        let dmg = this.player.stats.maxHp * 0.15;
                        this.getHazard().spawn(rx, ry, 150, 2.5, dmg, 0xaa00ff, 'crystal_nova_ring');
                    }
                    this.acidPoolTimer = MathUtils.randomRange(1.5, 3.0);
                }
           } else if (this.corruptedType === 'unstable') {
                let pMoving = Math.abs(this.player.slideDx || 0) > 0.05 || Math.abs(this.player.slideDy || 0) > 0.05 || this.player.isDashing;
                this.standStillTimer = (this.standStillTimer || 0) + combatDt * (pMoving ? 0.65 : 2.1);
                if (this.standStillTimer >= 1.8) {
                    this.standStillTimer = 0;
                    let dmg = this.player.stats.maxHp * 0.18;
                    this.getHazard().spawn(this.player.x, this.player.y, 45, 3.2, dmg, 0xff3300, 'enemy_fire');
                    this.getParticle().spawn(this.player.x, 10, this.player.y, SharedMat.spriteRed, 'nova');
                }
            } else if (this.corruptedType === 'snake') {

                let isMoving = Math.abs(this.player.slideDx || 0) > 0.05 || Math.abs(this.player.slideDy || 0) > 0.05 || this.player.isDashing;
                if (isMoving) {
                    this.snakeStepTimer = (this.snakeStepTimer || 0) + combatDt;
                    if (this.snakeStepTimer >= 0.22) {
                        this.snakeStepTimer = 0;
                        let dmg = this.player.stats.maxHp * 0.16;
                        this.getHazard().spawn(this.player.x, this.player.y, 28, 4.5, dmg, 0xff00aa, 'snake_fire');
                    }
                }
            }
        }

        this.animBounce = Math.sin(this.frameCount * 0.4) * 4;
        this.animFloat = Math.sin(this.frameCount * 0.1) * 5;
        this.animArm = Math.sin(this.frameCount * 0.3) * 0.5;

        let auraPulse = Math.sin(this.playTime * 2.5) * 0.05;
        SharedMat.auraBlueDome.opacity = 0.15 + auraPulse;
        SharedMat.auraGreenDome.opacity = 0.15 + auraPulse;
        SharedMat.auraRedDome.opacity = 0.15 + auraPulse;
        SharedMat.auraCorruptedDome.opacity = 0.15 + auraPulse;

        let iconPulse = Math.sin(this.playTime * 3) * 5;
        if (this.auraIcons) {
            for (let i = 0; i < this.auraIcons.length; i++) {
                if (this.auraIcons[i].visible) this.auraIcons[i].position.y = 90 + iconPulse;
            }
        }

        if (this.portals && this.portals.length === 2 && this.player && !this.player.dead) {
            if (this.player.portalCooldown === undefined) this.player.portalCooldown = 0;
            if (this.player.portalCooldown > 0) this.player.portalCooldown -= combatDt;

            let isReady = this.player.portalCooldown <= 0;
            let p0 = this.portals[0];
            if (p0._readyBlend === undefined) p0._readyBlend = isReady ? 1.0 : 0.0;
            p0._readyBlend += ((isReady ? 1.0 : 0.0) - p0._readyBlend) * Math.min(1.0, safeVisualDt * 7.5);
            let rb = p0._readyBlend;
            let shimmer = 0.5 + 0.5 * Math.sin(this.playTime * 4.8);

            if (p0.vortexMat && p0.vortexMat.uniforms) {
                p0.vortexMat.uniforms.uTime.value = this.playTime;
                p0.vortexMat.uniforms.uReady.value = rb;
            }
            if (p0.beaconMat && p0.beaconMat.uniforms) {
                p0.beaconMat.uniforms.uTime.value = this.playTime;
                p0.beaconMat.uniforms.uReady.value = rb;
            }
            if (p0.innerRimMat) p0.innerRimMat.opacity = (0.24 + rb * 0.62) * (0.88 + shimmer * 0.12);
            if (p0.baseRuneMat) p0.baseRuneMat.opacity = (0.18 + rb * 0.44) * (0.86 + shimmer * 0.14);
            if (p0.crystalMat) p0.crystalMat.emissiveIntensity = 0.28 + rb * (0.95 + shimmer * 0.32);

            // Onda di richiamo sincronizzata tra la coppia di varchi
            let pulsePhase = (this.playTime * 0.62) % 1.0;
            let pulseScale = 0.86 + pulsePhase * 0.92;
            if (p0.pulseRingMat) {
                p0.pulseRingMat.opacity = Math.sin(pulsePhase * Math.PI) * (1.0 - pulsePhase * 0.55) * (0.14 + rb * 0.64);
            }

            for (let i = 0; i < 2; i++) {
                let pt = this.portals[i];
                let dx = this.player.x - pt.x;
                let dy = this.player.y - pt.y;
                let distSq = dx * dx + dy * dy;

                if (distSq < 2200000) {
                    if (pt.baseRune) pt.baseRune.rotation.y += safeVisualDt * (isReady ? 1.45 : 0.35);
                    if (pt.pulseRing) pt.pulseRing.scale.setScalar(pulseScale);
                    if (pt.keystone) {
                        pt.keystone.position.y = 75.5 + Math.sin(this.playTime * 3.1 + i * Math.PI) * 2.4;
                        pt.keystone.rotation.y += safeVisualDt * (isReady ? 2.1 : 0.45);
                    }
                    if (pt.pillarCryL) pt.pillarCryL.rotation.y -= safeVisualDt * (isReady ? 1.6 : 0.35);
                    if (pt.pillarCryR) pt.pillarCryR.rotation.y += safeVisualDt * (isReady ? 1.6 : 0.35);

                    if (isReady && Game.frameCount % (AppSettings.isLow ? 7 : (AppSettings.useMobileLimits ? (AppSettings.isUltra ? 3 : 4) : 2)) === 0) {
                        let a = Math.random() * Math.PI * 2;
                        let px = pt.x + Math.cos(a) * MathUtils.randomRange(14, 24);
                        let py = MathUtils.randomRange(8, 52);
                        let pz = pt.y + Math.sin(a) * MathUtils.randomRange(8, 16);
                        let p = this.getParticle();
                        let pick = Math.random();
                        let matPick = pick < 0.55 ? pt.particleMat : (pick < 0.85 && pt.accentSprite ? pt.accentSprite : SharedMat.spriteWhite);
                        p.spawn(px, py, pz, matPick, 'trail');
                        p.vx = -Math.sin(a) * 28;
                        p.vy = MathUtils.randomRange(28, 52);
                        p.vz = Math.cos(a) * 18;
                        p.baseSize = MathUtils.randomRange(9, 17);
                    }
                }

                if (isReady && combatDt > 0 && distSq < 1156) {
                    let dest = this.portals[pt.targetIndex];
                    this.player.portalCooldown = 2.0;
                    this.player.invincibilityTimer = Math.max(this.player.invincibilityTimer, 0.5);

                    let pCount = AppSettings.isLow ? 6 : 16;
                    for (let k = 0; k < pCount; k++) {
                        this.getParticle().spawn(pt.x, 30, pt.y, (k % 3 === 0 && pt.accentSprite) ? pt.accentSprite : pt.particleMat, 'spark');
                    }

                    if (this.player.activePrison) {
                        this.player.activePrison.playerTrapped = false;
                        this.player.activePrison = null;
                    }
                    this.player.x = dest.x;
                    this.player.y = dest.y;
                    this.player.mesh.position.set(dest.x, this.player.mesh.position.y, dest.y);
                    this.player.mesh.updateMatrix();

                    if (this._camFocusX !== undefined) {
                        this._camFocusX = MathUtils.lerp(this._camFocusX, dest.x, 0.75);
                        this._camFocusZ = MathUtils.lerp(this._camFocusZ, dest.y, 0.75);
                    }
                    this.camera.fov = 55;
                    this.camera.updateProjectionMatrix();

                    this.spawnLightFlash(dest.x, dest.y, pt.colorHex, 6.2, 520, 0.36);
                    this.getParticle().spawn(dest.x, 30, dest.y, SharedMat.spriteWhite, 'nova');
                    for (let k = 0; k < pCount; k++) {
                        this.getParticle().spawn(dest.x, 30, dest.y, (k % 3 === 0 && pt.accentSprite) ? pt.accentSprite : pt.particleMat, 'spark');
                    }
                    AudioEngine.playPortalWarp();
                    Haptics.rumble(85, 0.35, 0.70, false);
                    Haptics.vibrate([20, 30, 40]);
                    let colStr = '#' + pt.colorHex.toString(16).padStart(6, '0');
                    this.getFloatingText().spawn(dest.x, dest.y + 25, "VARCO ARCANO!", colStr, 28, true);
                    break;
                }
            }
        }

        if (this.auras && Game.frameCount % (AppSettings.isLow ? 18 : (AppSettings.useMobileLimits ? (AppSettings.isUltra ? 8 : 12) : 5)) === 0) {
            for (let i = 0; i < this.auras.length; i++) {
                let a = this.auras[i];
                if (!a.active) continue;
                let r = a.radius * Math.sqrt(Math.random());
                let angle = Math.random() * Math.PI * 2;
                let px = a.x + Math.cos(angle) * r;
                let pz = a.y + Math.sin(angle) * r;
                let pMat = (a.type === 'blue') ? SharedMat.spriteBlue : (a.type === 'green' ? SharedMat.spriteGreen : (a.type === 'corrupted' ? SharedMat.spritePink : SharedMat.spriteRed));
                Game.getParticle().spawn(px, 2, pz, pMat, 'trail');
            }
        }

        if (this.lightningCooldown === undefined) this.lightningCooldown = 0;
        this.lightningCooldown -= combatDt;

        if (this.lightningCooldown <= 0 && !this.arenaEvolution && !this.bossLightClear && !(this.isCorrupted && this.corruptedType === 'darkness') && Math.random() < 0.002) {
            this.lightningCooldown = MathUtils.randomRange(7.0, 15.0);
            if (this.dirLight) {
                this.dirLight.intensity = 2.6;
                this.dirLight.color.setHex(0xaaccff);
                setTimeout(() => {
                    if (this.dirLight && !this.arenaEvolution && !this.bossLightClear) {
                        let currentTheme = MAP_THEMES[this.currentThemeIndex] || MAP_THEMES[0];
                        let spec = this.getThemeMaterialSpec(this.currentThemeIndex);
                        this.dirLight.intensity = (this.isCorrupted && this.corruptedType === 'darkness') ? 0.0 : spec.dirInt;
                        this.dirLight.color.setHex(currentTheme.dirLight);
                    }
                }, 180);
            }
        }

        if (this.combo > 0) {
            this.comboTimer -= combatDt * (this.player ? this.player.modifiers.comboDecayRate : 1.0);
            if (this.comboTimer <= 0) this.resetCombo();
        }
       if (this.ultimateActive) {
            this.ultimateTimer -= combatDt;
            if (this.ultimateTimer <= 0) {
                this.ultimateActive = false;
                if (this.player) {
                    if (this.player.modifiers.ultDurationPerKill) {
                        this.player.modifiers.ultKillCount = 0;
                        this.player.modifiers.ascensionDurationAdd = 0;
                    }
                    this.player.updateAppearance();
                }
            }
        }

        for (let i = 0, len = this.projectiles.length; i < len; i++) {
            if(this.projectiles[i].active || this.projectiles[i].windIntensity > 0) {
                this.projectiles[i].update(combatDt);
            }
        }

        for(let i=0, len=this.propsCrates.length; i<len; i++) this.propsCrates[i].update(visualDt);
        for(let i=0, len=this.propsUrns.length; i<len; i++) this.propsUrns[i].update(visualDt);
        if (this.essenceContainers) {
            for (let i = 0, len = this.essenceContainers.length; i < len; i++) {
                if (this.essenceContainers[i].active) this.essenceContainers[i].update(combatDt);
            }
        }

        this.updateMouseWorld();
        this.player.update(combatDt);
        this.updateCamera(visualDt);

        // Nebbia bassa (fogMesh) animata al 100% nel Vertex Shader via uTime (0 update CPU / 0 upload GPU)

        if (!AppSettings.isLow && this.map && Game.frameCount % (AppSettings.useMobileLimits ? (AppSettings.isUltra ? 4 : 6) : 3) === 0 && this.player && !this.player.dead) {
            let px = Math.floor(this.player.x / TILE_SIZE);
            let py = Math.floor(this.player.y / TILE_SIZE);
            let samples = AppSettings.useMobileLimits ? 4 : 7;

            for (let s = 0; s < samples; s++) {
                let cx = px + Math.floor(MathUtils.randomRange(-9, 10));
                let cy = py + Math.floor(MathUtils.randomRange(-9, 10));
                if (cx < 0 || cx >= this.map.width || cy < 0 || cy >= this.map.height) continue;
                if (this.map.grid[cx][cy] !== 5) continue;
                if (Game.currentThemeIndex === 0 && Math.random() >= 0.14) continue;

                let spawnX = (cx * TILE_SIZE) + MathUtils.randomRange(8, 56);
                let spawnZ = (cy * TILE_SIZE) + MathUtils.randomRange(8, 56);
                let p = Game.getParticle();

                if (Game.currentThemeIndex === 1) {
                    let rType = Math.random();
                    if (rType < 0.34) {
                        p.spawn(spawnX, -17.0, spawnZ, Math.random() < 0.55 ? SharedMat.spriteYellow : SharedMat.spriteRed, 'nova');
                        p.baseSize = MathUtils.randomRange(76, 98);
                        p.life = MathUtils.randomRange(0.26, 0.44);
                        p.maxLife = p.life;
                        if (!AppSettings.useMobileLimits && Math.random() < 0.6) {
                            let sp = Game.getParticle();
                            sp.spawn(spawnX, 2.5, spawnZ, SharedMat.spriteYellow, 'spark');
                            sp.vx = MathUtils.randomRange(-45, 45);
                            sp.vz = MathUtils.randomRange(-45, 45);
                            sp.vy = MathUtils.randomRange(100, 210);
                            sp.baseSize = MathUtils.randomRange(6, 11);
                            sp.life = MathUtils.randomRange(0.32, 0.62);
                            sp.maxLife = sp.life;
                        }
                    } else if (rType < 0.64) {
                        p.spawn(spawnX, 2.5, spawnZ, SharedMat.spriteRed, 'flame');
                        p.vx = MathUtils.randomRange(-22, 22);
                        p.vz = MathUtils.randomRange(-22, 22);
                        p.vy = MathUtils.randomRange(42, 96);
                        p.baseSize = MathUtils.randomRange(15, 25);
                        p.life = MathUtils.randomRange(0.24, 0.44);
                        p.maxLife = p.life;
                    } else if (rType < 0.84) {
                        p.spawn(spawnX, -15.5, spawnZ, Math.random() < 0.45 ? SharedMat.spriteYellow : SharedMat.spriteRed, 'ambient');
                        p.vx = MathUtils.randomRange(-18, 18);
                        p.vz = MathUtils.randomRange(-18, 18);
                        p.vy = MathUtils.randomRange(45, 95);
                        p.baseSize = MathUtils.randomRange(6, 12);
                        p.life = MathUtils.randomRange(0.55, 1.05);
                        p.maxLife = p.life;
                    } else {
                        p.spawn(spawnX, -10.0, spawnZ, SharedMat.spriteDust, 'dust');
                        p.vy = MathUtils.randomRange(28, 82);
                        p.baseSize = MathUtils.randomRange(24, 44);
                        p.life = MathUtils.randomRange(0.45, 0.80);
                        p.maxLife = p.life;
                    }
                } else if (Game.currentThemeIndex === 0) {
                    // Pozze foresta pulite: nessun flash 'nova' o bagliore bianco additivo sull'acqua, solo rarissime particelle ambientali discrete
                    p.spawn(spawnX, -15.5, spawnZ, Math.random() > 0.45 ? SharedMat.spriteBlue : SharedMat.spriteGreen, 'ambient');
                    p.vy = MathUtils.randomRange(12, 26);
                    p.vx = MathUtils.randomRange(-9, 9);
                    p.vz = MathUtils.randomRange(-9, 9);
                    p.baseSize = MathUtils.randomRange(4.0, 6.8);
                    p.life = MathUtils.randomRange(1.4, 2.5);
                    p.maxLife = p.life;
                } else {
                    p.spawn(spawnX, -10.0, spawnZ, SharedMat.spriteWhite, 'ambient');
                    p.vy = MathUtils.randomRange(6, 22);
                    p.vx = MathUtils.randomRange(-7, 7);
                    p.vz = MathUtils.randomRange(-7, 7);
                    p.baseSize = MathUtils.randomRange(8, 16);
                    p.life = MathUtils.randomRange(1.2, 2.4);
                    p.maxLife = p.life;
                }
            }
        }

        // OTTIMIZZAZIONE ZERO-COST: Se è il tema ghiaccio, dimezziamo i tempi di attesa
        // e raddoppiamo i fiocchi riciclando le particelle dal pool per simulare la nevicata.
        let isIceTheme = this.currentThemeIndex === 2;
        let baseAmbRate = AppSettings.useMobileLimits ? (AppSettings.isLow ? 44 : (AppSettings.isUltra ? 18 : 28)) : 12;
        let spawnRate = isIceTheme ? Math.max(4, Math.floor(baseAmbRate * 0.5)) : baseAmbRate;

        if (Game.frameCount % spawnRate === 0) {

            let spawnCount = isIceTheme ? 2 : 1;

            for(let i = 0; i < spawnCount; i++) {
                let angle = Math.random() * Math.PI * 2;
                let dist = Math.random() * 900;
                let px = this.player.x + Math.cos(angle) * dist;
                let pz = this.player.y + Math.sin(angle) * dist;

                let camH = (this.camera && this.camera.position.y > 200) ? this.camera.position.y : 500;
                let py = MathUtils.randomRange(Math.min(110, camH * 0.22), Math.min(220, camH * 0.40));

                let p = this.getParticle();
                let magicMat;

                if (this.currentThemeIndex === 0) {
                    magicMat = Math.random() > 0.6 ? SharedMat.spriteGreen : SharedMat.spriteYellow;
                }

                else if (this.currentThemeIndex === 1) {
                    magicMat = Math.random() > 0.6 ? SharedMat.spriteYellow : SharedMat.spriteRed;
                }

                else {
                    magicMat = Math.random() > 0.6 ? SharedMat.spriteWhite : SharedMat.spriteBlue;
                }

                p.spawn(px, py, pz, magicMat, 'ambient');

                if (isIceTheme) {

                    p.baseSize = MathUtils.randomRange(8, 18);
                    p.vy = MathUtils.randomRange(-220, -120);
                } else if (this.currentThemeIndex === 0) {

                    p.baseSize = MathUtils.randomRange(4, 9);
                    p.vy = MathUtils.randomRange(-10, 40);
                    p.vx *= 2.5;
                    p.vz *= 2.5;
                }
            }
        }

       if (!AppSettings.isLow && Game.currentThemeIndex === 1 && Game.frameCount % (AppSettings.useMobileLimits ? (AppSettings.isUltra ? 10 : 16) : 6) === 0 && this.map && this.map.treePositions && this.map.treePositions.length > 0) {
            if (!this._tempVisibleTrees) this._tempVisibleTrees = [];
            this._tempVisibleTrees.length = 0;

            let pX = this.player.x, pY = this.player.y;
            let maxDistSq = 1440000;

            for (let i = 0; i < this.map.treePositions.length; i++) {
                let t = this.map.treePositions[i];
                let dx = t.x - pX;
                let dy = t.z - pY;
                if ((dx * dx + dy * dy) < maxDistSq) {
                    this._tempVisibleTrees.push(t);
                }
            }

            let maxTreesToProcess = AppSettings.useMobileLimits ? (AppSettings.isUltra ? 4 : 2) : 8;
            let visibleCount = this._tempVisibleTrees.length;

            for (let i = 0; i < Math.min(visibleCount, maxTreesToProcess); i++) {
                let tree = this._tempVisibleTrees[Math.floor(Math.random() * visibleCount)];

                if (Math.random() < 0.5) {

                    let rx = tree.x + MathUtils.randomRange(-7, 7) * tree.scale;
                    let rz = tree.z + MathUtils.randomRange(-7, 7) * tree.scale;
                    let ry = tree.y * 0.4 + MathUtils.randomRange(0, 15);

                    let flame = this.getParticle();
                    flame.spawn(rx, ry, rz, SharedMat.spriteRed, 'trail');
                    flame.vy = MathUtils.randomRange(60, 120);
                    flame.vx = MathUtils.randomRange(-10, 10);
                    flame.vz = MathUtils.randomRange(-10, 10);
                    flame.baseSize = MathUtils.randomRange(20, 40);

                    if (Math.random() > 0.4) {
                        let spark = this.getParticle();
                        spark.spawn(rx, ry, rz, SharedMat.spriteYellow, 'trail');
                        spark.vy = MathUtils.randomRange(100, 180);
                        spark.baseSize = MathUtils.randomRange(8, 15);
                    }

                    if (Math.random() > 0.5 && !AppSettings.isLow) {
                        let smoke = this.getParticle();
                        smoke.spawn(rx, ry + 15, rz, SharedMat.spriteDust, 'trail');
                        smoke.vy = MathUtils.randomRange(40, 80);
                        smoke.baseSize = MathUtils.randomRange(30, 55);
                    }
                }
            }
        }

        let isLow = (this.player.stats.hp / this.player.stats.maxHp) < 0.30 && !this.player.dead;
        if (isLow !== AudioEngine.isLowHp) {
            AudioEngine.setLowHpState(isLow);
            // FIX RIDONDANZA DOM: La manipolazione della classe CSS per la vignetta è stata
            // spostata unicamente dentro UI.update() per permettere allo schermo di sfumare correttamente.
        }
        if (isLow) AudioEngine.playHeartbeat(combatDt);

       if (combatDt > 0) {
            let camX = this.camera.position.x;
            let camY = this.camera.position.z;

            for (let i = this.enemies.length - 1; i >= 0; i--) {
                let e = this.enemies[i];

                let distToCamSq = (camX - e.x) * (camX - e.x) + (camY - e.y) * (camY - e.y);
                let isVisible = (distToCamSq < 1600000);
                e.mesh.visible = isVisible;
                if (e.shadowMesh) e.shadowMesh.visible = isVisible && AppSettings.showContactShadows && e.type !== 'trapper';

                if (!isVisible) {
                    if (e.auraRingMesh) e.auraRingMesh.visible = false;
                    if (e.auraGlow) e.auraGlow.visible = false;
                    if (e.trapperAuraRing) e.trapperAuraRing.visible = false;
                    if (e.trapperAuraGlow) e.trapperAuraGlow.visible = false;
                    if (e.megaAuraRing) e.megaAuraRing.visible = false;
                    if (e.megaAuraGlow) e.megaAuraGlow.visible = false;
                } else {
                    if (e._lastAuraType) {
                        if (e.auraRingMesh) e.auraRingMesh.visible = true;
                        if (e.auraGlow) e.auraGlow.visible = true;
                    }
                    if (e.type === 'trapper' && e.trapperAuraGlow) e.trapperAuraGlow.visible = true;
                    if (e.isMegaElite && e.megaEliteUsesRing) {
                        if (e.megaAuraRing) e.megaAuraRing.visible = true;
                        if (e.megaAuraGlow) e.megaAuraGlow.visible = true;
                    }
                }

                e.update(combatDt);
                if ((Game.frameCount + e.thinkOffset) % 2 === 0 && (e._gridSyncX !== e.x || e._gridSyncY !== e.y)) {
                    e._gridSyncX = e.x;
                    e._gridSyncY = e.y;
                    this.enemyGrid.updateClient(e);
                }
               if (e.dead) {
                    // Se il mini-slime si è rifuso nel fratello, rimuovilo senza contare kill extra e riallinea floorMaxKills
                    if (e._absorbedByFusion) {
                        e._absorbedByFusion = false;
                        e.active = false;
                        e.mesh.visible = false;
                        e.hideAuras();
                        this.enemyGrid.remove(e);
                        this.enemies[i] = this.enemies[this.enemies.length - 1];
                        this.enemies.pop();
                        this.floorMaxKills = Math.max(this.floorKills + 1, this.floorMaxKills - 1);
                        continue;
                    }
                    e.onDeath(); this.enemyGrid.remove(e);
                    this.enemies[i] = this.enemies[this.enemies.length - 1];
                    this.enemies.pop();
                    this.floorKills++; this.totalKills++;
                    if (e.type !== 'crystal') {
                        SkinSystem.addKill(1);
                        if (SkinSystem.selectedId === 'crimson_inquisitor' && this.player && !this.player.dead) {
                            this.player.crimsonKillCount = (this.player.crimsonKillCount || 0) + 1;
                            if (this.player.crimsonKillCount >= 10) {
                                this.player.crimsonKillCount = 0;
                                this.coins++;
                                if (UI.els.coins) UI.els.coins.innerText = this.coins;
                                let heal = this.player.stats.maxHp * 0.01;
                                this.player.stats.hp = Math.min(this.player.stats.maxHp, this.player.stats.hp + heal);
                                AudioEngine.playCoin();
                                this.getFloatingText().spawn(this.player.x, this.player.y + 25, `+1 MONETA | +${Math.max(1, Math.floor(heal))} HP`, '#ef4444', 24, true);
                                this.getParticle().spawn(this.player.x, 20, this.player.y, SharedMat.spriteRed, 'spark');
                            }
                        }
                    }
                   let maxActive = this.getMaxActiveEnemies();
                    let spawnBudget = this.floorMaxKills + this.getFloorSpawnSurplus();
                    while (!this.isBossFloor && !this.floorEndTriggered && this.enemies.length < maxActive && (this.floorKills + this.enemies.length) < spawnBudget) {
                        this.spawnEnemy();
                    }
                }
            }
        }

        for (let i = 0, len = this.hazards.length; i < len; i++) if(this.hazards[i].active) this.hazards[i].update(combatDt);
        if (this.totems) {
            for (let i = 0, len = this.totems.length; i < len; i++) if (this.totems[i].active) this.totems[i].update(combatDt);
            this.updateTotemTethers(combatDt);
        }
        for (let i = 0, len = this.decoys.length; i < len; i++) if(this.decoys[i].active) this.decoys[i].update(combatDt);
        for (let i = 0, len = this.dashLines.length; i < len; i++) if(this.dashLines[i].active) this.dashLines[i].update(combatDt);

        let pickupMult = this.player ? this.player.modifiers.pickupRadiusMult : 1.0;
        let pRadiusSq = (this.player.radius + 20 * pickupMult)**2;
        let essenceRadiusSq = (this.player.radius + 20)**2;

       for (let i = 0, len = this.essences.length; i < len; i++) {
            let e = this.essences[i];
            if (e.active) {

                if (e.collecting) {
                    e.collectTimer += safeVisualDt;
                    let t = e.collectTimer / 0.18;
                    if (t >= 1.0) {
                        e.destroy();
                        continue;
                    }
                    let ease = t * t;
                    let curX = e.startX + (this.player.x - e.startX) * ease;
                    let curY = e.startY + (this.player.y - e.startY) * ease;
                    let curZ = 12 + (16 - 12) * ease;

                    let s = Math.max(0.05, 1.0 - ease * 0.95);
                    e.group.rotation.y += safeVisualDt * 12;
                    e.group.scale.set(s, s, s);
                    e.group.position.set(curX, curZ, curY);
                    e.group.updateMatrix();
                    continue;
                }

                e.life -= combatDt;
                if (e.life <= 0) { e.destroy(); continue; }
                let distSq = MathUtils.distanceSq(this.player, e);
                if (distSq < essenceRadiusSq) {
                    this.player.collectEssence(e.type);
                    e.startCollect(this.player);
                    continue;
                }

                if (distSq < 1200000) {
                    e.group.visible = (e.life < 4.0) ? (Math.floor(e.life * 8) % 2 === 0) : true;
                    e.group.rotation.y += combatDt * 1.8;
                    e.group.rotation.x += combatDt * 0.8;
                    e.group.position.y = 12 + this.animFloat;
                    e.group.updateMatrix();
                } else {
                    e.group.visible = false;
                }
            }
        }

        for (let i = 0, len = this.extraLivesDrops.length; i < len; i++) {
            let el = this.extraLivesDrops[i];
            if (el.active) {
                el.life -= combatDt;
                if (el.life <= 0) { el.destroy(); continue; }
                let distSq = MathUtils.distanceSq(this.player, el);
                if (distSq < 1200000) {
                    el.group.visible = (el.life < 3.0) ? (Math.floor(el.life * 8) % 2 === 0) : true;
                    el.group.rotation.y += combatDt * 2;
                    el.group.position.y = 12 + this.animFloat;
                    el.group.updateMatrix();
                } else {
                    el.group.visible = false;
                }
                if (distSq < pRadiusSq) {
                    el.destroy();
                    AudioEngine.playCollect();
                    if (this.lives < 6) {
                        this.lives++;
                        this.getFloatingText().spawn(this.player.x, this.player.y, "VITA EXTRA!", '#ffffff', 30, true);
                    } else {
                        let healAmount = this.player.stats.maxHp - this.player.stats.hp;
                        this.player.stats.hp = this.player.stats.maxHp;
                        this.getFloatingText().spawn(this.player.x, this.player.y, `MAX VITE! (+${Math.floor(healAmount)} HP)`, '#00DDFF', 25, true);
                    }
                }
            }
        }

     for(let i = 0, len = this.coinDrops.length; i < len; i++) {
            let c = this.coinDrops[i];
            if(c.active) {

                if (c.collecting) {
                    c.collectTimer += safeVisualDt;
                    let t = c.collectTimer / 0.22;
                    if (t >= 1.0) {
                        c.x = this.player.x; c.y = this.player.y; c.z = 24;
                        c.destroy();
                        continue;
                    }
                    let ease = t * t;
                    c.x = c.startX + (this.player.x - c.startX) * ease;
                    c.y = c.startY + (this.player.y - c.startY) * ease;
                    c.z = c.startZ + (24 - c.startZ) * t + Math.sin(t * Math.PI) * 28;

                    let s = t < 0.35 ? (1.0 + (t / 0.35) * 0.35) : (1.35 * (1.0 - (t - 0.35) / 0.65));
                    c.group.rotation.y += safeVisualDt * 28;
                    c.group.scale.set(s, s, s);
                    c.group.position.set(c.x, c.z, c.y);
                    c.group.updateMatrix();
                    continue;
                }

                if (!this.player.modifiers.miserPact) c.life -= combatDt;
                if (c.life <= 0) { c.destroy(); continue; }
                if (!this.player.modifiers.miserPact && c.life < 3.0) c.group.visible = Math.floor(c.life * 8) % 2 === 0;
                else c.group.visible = true;

                if (c.vy !== 0 || c.z > 15) {
                    c.vy -= 800 * combatDt;
                    c.x += c.vx * combatDt;
                    c.y += c.vz * combatDt;
                    c.z += c.vy * combatDt;
                    if (c.z <= 15) {
                        c.z = 15;
                        c.vy *= -0.5;
                        c.vx *= 0.6;
                        c.vz *= 0.6;
                        if (Math.abs(c.vy) < 30) { c.vy = 0; c.vx = 0; c.vz = 0; }
                    }
                }

                let dx = this.player.x - c.x;
                let dy = this.player.y - c.y;
                let distSq = dx * dx + dy * dy;

                if (this.player.modifiers.coinMagnet) {
                    if (distSq < 22500) c.isMagnetized = true;
                    if (distSq > 90000) c.isMagnetized = false;

                    if (c.isMagnetized && distSq > 100) {
                        let invDist = 1.0 / Math.sqrt(distSq);
                        c.x += (dx * invDist) * 500 * combatDt;
                        c.y += (dy * invDist) * 500 * combatDt;
                        dx = this.player.x - c.x;
                        dy = this.player.y - c.y;
                        distSq = dx * dx + dy * dy;
                    }
                } else {
                    c.isMagnetized = false;
                }

                c.group.rotation.y += combatDt * 3;
                c.group.position.set(c.x, c.z + this.animFloat, c.y);
                c.group.updateMatrix();

                if (c.groundGlow.visible) {
                    c.groundGlow.position.set(c.x, 0.2, c.y);
                }

                if (distSq < pRadiusSq) {
                    c.startCollect();
                    AudioEngine.playCoin();
                    Game.coins++;
                    if (UI.els.coins) UI.els.coins.innerText = Game.coins;
                    if (UI.els.shopCoins) UI.els.shopCoins.innerText = Game.coins;

                    if (this.player.modifiers.miserPact) {
                        if (this.player.miserBuffStacks === undefined) { this.player.miserBuffStacks = 0; this.player.miserBuffTimer = 0; }
                        this.player.miserBuffTimer = 3.0;
                        this.player.miserBuffStacks = Math.min(5, this.player.miserBuffStacks + 1);
                    }
                    if (this.player.modifiers.coinMagnet) {
                        this.player.coinSpeedTimer = 3.0;
                        this.player.coinSpeedStacks = Math.min(4, (this.player.coinSpeedStacks || 0) + 1);
                    }
                }
            }
        }

        if (this.state === 'PLAYING' && !this.player.dead && this._podRespawnSlots) {
            const canRespawnPods = this.isBossFloor
                ? (this.bossDefeatedTimer <= 0 && this.bossCountdownDelay <= 0 && !this._bossIsDying)
                : !this.floorEndTriggered;
            if (canRespawnPods) {
                for (let i = 0; i < this._podRespawnSlots.length; i++) {
                    const entry = this._podRespawnSlots[i];
                    if (!entry.active) continue;
                    entry.delay -= combatDt;
                    if (entry.delay <= 0) {
                        if (this.trySpawnEssenceContainer({ avoidX: entry.avoidX, avoidY: entry.avoidY })) {
                            entry.active = false;
                        } else {
                            entry.delay = 2.0;
                        }
                    }
                }
            }
        }

     if (this.isBossFloor && (this.bossCountdownDelay > 0 || this.bossDefeatedTimer > 0) && !this.player.dead) {
            if (this.bossCountdownDelay > 0) {
                this.bossCountdownDelay -= combatDt;
                let lootLeft = !!(this.pendingDrops && this.pendingDrops.length > 0);
                if (!lootLeft && this.coinDrops) {
                    for (let ci = 0, clen = this.coinDrops.length; ci < clen; ci++) {
                        if (this.coinDrops[ci].active && !this.coinDrops[ci].collecting) { lootLeft = true; break; }
                    }
                }
                if (!lootLeft && this.extraLivesDrops) {
                    for (let li = 0, llen = this.extraLivesDrops.length; li < llen; li++) {
                        if (this.extraLivesDrops[li].active) { lootLeft = true; break; }
                    }
                }
                if (this.bossCountdownDelay <= 0 || (!lootLeft && this.bossCountdownDelay <= 2.8)) {
                    this.bossCountdownDelay = 0;
                    this.bossDefeatedTimer = 5.0;
                    Game.getFloatingText().spawn(this.player.x, this.player.y, "IL PORTALE SI APRE!", '#00DDFF', 40, true);
                }
            } else if (this.bossDefeatedTimer > 0) {
                let oldSec = Math.ceil(this.bossDefeatedTimer);
                this.bossDefeatedTimer -= combatDt;
                let newSec = Math.ceil(this.bossDefeatedTimer);

                if (oldSec !== newSec && newSec > 0) {
                    Game.getFloatingText().spawn(this.player.x, this.player.y, newSec.toString(), '#00DDFF', 60, true);
                    AudioEngine.playCountdown(newSec);
                }

                if (this.bossDefeatedTimer <= 0 && this.state === 'PLAYING') {
                    AudioEngine.stopCountdown();

                    this.state = 'WARPING_OUT';
                    this.warpTimer = 1.2;
                    this.warpOutInitialized = false;

                    if (this.player.shadowMesh) this.player.shadowMesh.visible = false;
                    if (this.player.auraRingMesh) { this.player.auraRingMesh.visible = false; this.player.auraGlow.visible = false; }

                    AudioEngine.playShoot('explosive_arrow');
                    AudioEngine.stopBossMusic();
                    AudioEngine.playLevelCompleteMusic();
                }
            }
        } else if (!this.isBossFloor && this.state === 'PLAYING' && !this.player.dead) {

            let enemiesLeft = this.floorMaxKills - this.floorKills;

            // BUGFIX 1: Annulla il countdown se il numero di nemici sale sopra 3 (es. Slime che si divide)
            if (this.floorEndTriggered && enemiesLeft > 3) {
                this.floorEndTriggered = false;
                AudioEngine.stopCountdown();
                Game.getFloatingText().spawn(this.player.x, this.player.y, "PORTALE INSTABILE!", '#ff3300', 40, true);
            }

            if (enemiesLeft <= 3 && !this.floorEndTriggered) {
                this.floorEndTriggered = true;

                // FIX: Diamo sempre 5 secondi garantiti per permettere al giocatore di raccogliere il loot,
                // il timer non viene più azzerato artificialmente quando la stanza si svuota.
                this.floorEndTimer = 5.0;

                Game.getFloatingText().spawn(this.player.x, this.player.y, "IL PORTALE SI APRE!", '#00DDFF', 40, true);
            }

            if (this.floorEndTriggered) {
                let oldSec = Math.ceil(this.floorEndTimer);
                this.floorEndTimer -= combatDt;
                let newSec = Math.ceil(this.floorEndTimer);

                if (oldSec !== newSec && newSec > 0) {
                    Game.getFloatingText().spawn(this.player.x, this.player.y, newSec.toString(), '#00DDFF', 60, true);
                    AudioEngine.playCountdown(newSec);
                }

                if (this.floorEndTimer <= 0) {
                    this.floorEndTriggered = false;
                    AudioEngine.stopCountdown();
                    this.state = 'WARPING_OUT';
                    this.warpTimer = 1.2;
                    this.warpOutInitialized = false;

                    for (let i = this.enemies.length - 1; i >= 0; i--) {
                        let e = this.enemies[i];
                        e.dead = true; e.active = false; e.mesh.visible = false;
                        if(e.shadowMesh) e.shadowMesh.visible = false;
                        e.hideAuras();
                        if (e.beams) {
                            for (let b = 0; b < 3; b++) {
                                e.beams[b].visible = false;
                                e.beamGlows[b].visible = false;
                                e.targetShields[b].visible = false;
                            }
                        }
                    }
                    this.enemies.length = 0;

                    this.player.isDashing = false;

                    if (this.player.shadowMesh) this.player.shadowMesh.visible = false;
                    if (this.player.auraRingMesh) { this.player.auraRingMesh.visible = false; this.player.auraGlow.visible = false; }

                    AudioEngine.playShoot('explosive_arrow');
                    AudioEngine.stopGameMusic();
                    AudioEngine.playLevelCompleteMusic();
                }
            }
        }

    },

   // OTTIMIZZAZIONE GC: Metodo spostato fuori dal loop di Draw per non allocare memoria
    toScreenPosition(x, y, z) {
        this._vec3Screen.set(x, y, z); this._vec3Screen.project(this.camera);
        this._vec3Screen.x = (this._vec3Screen.x * 0.5 + 0.5) * this.width;
        this._vec3Screen.y = -(this._vec3Screen.y * 0.5 - 0.5) * this.height;
        return this._vec3Screen;
    },

   draw() {
        if(!this.scene || !this.uiCtx) return;
        if (this.camera) InteractiveGrassSystem.uniforms.uCamPos.value.copy(this.camera.position);

        this.syncParticleBatches();

        if (isTouchDevice && AppSettings.shadowsEnabled) {
            const activeMotion = (this.state === 'PLAYING' || this.state === 'WARPING_IN' || this.state === 'WARPING_OUT') && !(this.hitStop && this.hitStop > 0);
            const shouldStepShadow = activeMotion ? ((AppSettings.fpsCap <= 30) || (this.frameCount % 2 === 0)) : (this.frameCount % 16 === 0);
            this.renderer.shadowMap.autoUpdate = false;
            if (shouldStepShadow) this.renderer.shadowMap.needsUpdate = true;
        } else {
            this.renderer.shadowMap.autoUpdate = true;
        }

        if (!AppSettings.isLow && !AppSettings.useMobileLimits && this.composer) {
            PcUltraGraphics.uTrauma.value = this.trauma || 0;
            this.composer.render();
        } else {
            this.renderer.render(this.scene, this.camera);
        }

        this.uiCtx.clearRect(0, 0, this.width, this.height);
        this._hpBarCount = 0;
        const uiScale = !isTouchDevice ? (AppSettings.pcUiScale || 1.0) : 1.0;

        // FIX CRITICO: Calcolo distanza sicura (usa la telecamera se il giocatore è morto/assente)
        let refX = this.player ? this.player.x : (this.camera ? this.camera.position.x : 0);
        let refY = this.player ? this.player.y : (this.camera ? this.camera.position.z : 0);

      for (let i = 0, len = this.enemies.length; i < len; i++) {
            let e = this.enemies[i];
            if ((e.type === 'crystal' && !e.isBossNode) || e.isDying) continue;

            // Culling preventivo: usa _lastAuraType già calcolato in update()
            let isDamaged = (e.stats.hp < e.stats.maxHp);
            let auraType = e._lastAuraType;
            let hasMegaIcon = !!(e.isMegaElite && e.megaAffix);
            let hasJackpotIcon = !!e.isGolden;
            if (!isDamaged && !auraType && !e.isBoss && !e.isMegaElite && !e.isBossNode && !hasJackpotIcon) continue;

            let dx = refX - e.x;
            let dy = refY - e.y;
            let distToCamSq = (dx * dx) + (dy * dy);

            let maxUiDistSq = (e.isBoss || e.isMegaElite) ? 1800000 : 1000000;
            if (distToCamSq < maxUiDistSq) {
                let yOffset = e.isBoss ? (e.radius * 3.7) : (e.type === 'ring_walker' ? (e.radius * (e.isMegaElite ? 3.72 : 3.55)) : (e.radius + (e.isMegaElite ? 58 : (e.isElite ? 44 : 35))));
                let pos = this.toScreenPosition(e.x, yOffset, e.y);

                if (pos.z < 1 && pos.x > -60 && pos.x < this.width + 60 && pos.y > -60 && pos.y < this.height + 60) {
                    if ((isDamaged || e.isBoss || e.isMegaElite || e.isBossNode) && this._hpBarCount < this._hpBars.length) {
                        let bar = this._hpBars[this._hpBarCount];
                        bar.x = pos.x;
                        bar.y = pos.y;
                        bar.pct = Math.max(0, e.stats.hp / e.stats.maxHp);
                        bar.isElite = e.isElite;
                        bar.isMegaElite = !!e.isMegaElite;
                        bar.isGolden = !!e.isGolden;
                        bar.isBoss = !!e.isBoss;
                        bar.bossElement = e.bossElement;
                        bar.isEnraged = !!e.isEnraged;
                        bar.isStaggered = !!(e.staggerTimer && e.staggerTimer > 0);
                        bar.isCoreExposed = !!(e.redVentTimer && e.redVentTimer > 0);
                        bar.bossShieldCount = e.activeNodeCount || 0;
                        bar.flash = e.flashTimer > 0;
                        this._hpBarCount++;
                    }

                    let iconRow = this._enemyIconRow || (this._enemyIconRow = []);
                    iconRow.length = 0;
                    if (auraType) {
                        let auraMat = auraType === 'blue' ? SharedMat.iconTime : (auraType === 'green' ? SharedMat.iconMountain : (auraType === 'corrupted' ? SharedMat.iconCorrupted : SharedMat.iconHysteria));
                        if (auraMat && auraMat.map && auraMat.map.image) iconRow.push(auraMat.map.image);
                    }
                    if (hasMegaIcon) {
                        let megaMat = e.megaAffix === 'astral_shield' ? SharedMat.iconAstralShield : (e.megaAffix === 'overload' ? SharedMat.iconOverload : (e.megaAffix === 'herald' ? SharedMat.iconHerald : SharedMat.iconHunter));
                        if (megaMat && megaMat.map && megaMat.map.image) iconRow.push(megaMat.map.image);
                    }
                    if (hasJackpotIcon) {
                        if (SharedMat.iconJackpot && SharedMat.iconJackpot.map && SharedMat.iconJackpot.map.image) iconRow.push(SharedMat.iconJackpot.map.image);
                    }
                    if (iconRow.length > 0) {
                        let iconSz = 26 * uiScale;
                        let iconGap = 3 * uiScale;
                        let iconYOffset = (e.isBoss ? 42 : (e.isMegaElite ? 44 : (e.isElite ? 38 : 32))) * uiScale;
                        let totalW = iconRow.length * iconSz + (iconRow.length - 1) * iconGap;
                        let startX = pos.x - totalW * 0.5;
                        let drawY = pos.y - iconYOffset;
                        for (let ic = 0; ic < iconRow.length; ic++) {
                            this.uiCtx.drawImage(iconRow[ic], startX + ic * (iconSz + iconGap), drawY, iconSz, iconSz);
                        }
                    }
                }
            }
        }

        if (this.player && !this.player.dead) {
            let pBuff = null;
            let remTime = 0;
            if (this.player.obeliskBurnTimer > 0) { pBuff = 'red'; remTime = this.player.obeliskBurnTimer; }
            else if (this.player.obeliskSlowTimer > 0) { pBuff = 'blue'; remTime = this.player.obeliskSlowTimer; }
            else if (this.player.obeliskHealTimer > 0) { pBuff = 'green'; remTime = this.player.obeliskHealTimer; }
            else if (this.player.obeliskDmgTimer > 0) { pBuff = 'corrupted'; remTime = this.player.obeliskDmgTimer; }

            let activeIconType = pBuff || this.player._lastAuraType;
            if (activeIconType) {
                let showIcon = !pBuff || remTime > 1.5 || (Math.floor(remTime * 8) % 2 === 0);
                if (showIcon) {
                    let pPos = this.toScreenPosition(this.player.x, 82, this.player.y);
                    if (pPos.z < 1) {
                        let pIconTex = activeIconType === 'blue' ? SharedMat.iconTime.map : (activeIconType === 'green' ? SharedMat.iconMountain.map : (activeIconType === 'corrupted' ? SharedMat.iconCorrupted.map : SharedMat.iconHysteria.map));
                        if (pIconTex && pIconTex.image) {
                            this.uiCtx.save();
                            this.uiCtx.translate(pPos.x, pPos.y);
                            if (uiScale !== 1) this.uiCtx.scale(uiScale, uiScale);
                            this.uiCtx.drawImage(pIconTex.image, -18, -42, 36, 36);
                            if (pBuff) {
                                let maxDur = (SkinSystem.selectedId === 'emerald_warden') ? 13.0 : 10.0;
                                let pct = Math.max(0, Math.min(1, remTime / maxDur));
                                let arcColor = activeIconType === 'blue' ? '#00ddff' : (activeIconType === 'green' ? '#33ff00' : (activeIconType === 'corrupted' ? '#e879f9' : '#ff1133'));

                                this.uiCtx.beginPath();
                                this.uiCtx.arc(0, -24, 21, 0, Math.PI * 2);
                                this.uiCtx.strokeStyle = 'rgba(5, 7, 15, 0.75)';
                                this.uiCtx.lineWidth = 4;
                                this.uiCtx.stroke();

                                this.uiCtx.beginPath();
                                this.uiCtx.arc(0, -24, 21, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * pct));
                                this.uiCtx.strokeStyle = arcColor;
                                this.uiCtx.lineWidth = 3.2;
                                if (!isTouchDevice && !AppSettings.useMobileLimits) {
                                    this.uiCtx.shadowColor = arcColor;
                                    this.uiCtx.shadowBlur = 8;
                                }
                                this.uiCtx.stroke();
                            }
                            this.uiCtx.restore();
                        }
                    }
                }
            }

            if (this.player.activeShieldTimer > 0) {
                let sPos = this.toScreenPosition(this.player.x, 14, this.player.y);
                if (sPos.z < 1) {
                    let maxShieldDur = 3.0 + (this.player.modifiers.shieldDurationAdd || 0);
                    let pct = Math.max(0, Math.min(1, this.player.activeShieldTimer / maxShieldDur));
                    let isExpiring = this.player.activeShieldTimer < 1.0;
                    let flashAlert = isExpiring && (Math.sin(this.player.activeShieldTimer * 35) > 0);

                    let arcColor = isExpiring ? (flashAlert ? '#ffffff' : '#ff2244') :
                                   (this.player.essence === 'red' ? '#ff1838' :
                                   (this.player.essence === 'green' ? '#22ff44' : '#00ddff'));

                    this.uiCtx.beginPath();
                    this.uiCtx.arc(sPos.x, sPos.y, 28 * uiScale, 0, Math.PI * 2);
                    this.uiCtx.strokeStyle = 'rgba(5, 5, 10, 0.65)';
                    this.uiCtx.lineWidth = 4.5 * uiScale;
                    this.uiCtx.stroke();

                    this.uiCtx.beginPath();
                    this.uiCtx.arc(sPos.x, sPos.y, 28 * uiScale, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * pct));
                    this.uiCtx.strokeStyle = arcColor;
                    this.uiCtx.lineWidth = (isExpiring ? 3.5 : 2.5) * uiScale;
                    this.uiCtx.stroke();
                }
            }
        }

        if (this._hpBarCount > 0) {
            for(let i=0; i<this._hpBarCount; i++) {
                let b = this._hpBars[i];
                this.uiCtx.save();
                this.uiCtx.translate(Math.round(b.x), Math.round(b.y));
                if (uiScale !== 1) this.uiCtx.scale(uiScale, uiScale);
                if (b.isBoss) {

                    let w = 88;
                    let h = 9;
                    let bx = -w * 0.5;
                    let by = -6;

                    if (this._bossCatchupPct === undefined || this._bossCatchupPct < b.pct) this._bossCatchupPct = b.pct;
                    else this._bossCatchupPct += (b.pct - this._bossCatchupPct) * 0.08;

                    let bossCol = b.bossElement === 'blue' ? '#00ccff' : (b.bossElement === 'green' ? '#22ff44' : '#ff1838');
                    let frameCol = b.isStaggered ? '#fde047' : (b.isEnraged ? '#ff3300' : '#fbbf24');

                    this.uiCtx.fillStyle = 'rgba(5, 5, 10, 0.95)';
                    this.uiCtx.fillRect(bx - 3, by - 3, w + 6, h + 6);
                    this.uiCtx.strokeStyle = frameCol;
                    this.uiCtx.lineWidth = b.isStaggered ? 2.2 : 1.5;
                    this.uiCtx.strokeRect(bx - 2.5, by - 2.5, w + 5, h + 5);

                    this.uiCtx.fillStyle = '#ffffff';
                    this.uiCtx.fillRect(bx, by, w * this._bossCatchupPct, h);

                    this.uiCtx.fillStyle = b.flash ? '#ffffff' : (b.isStaggered ? '#facc15' : bossCol);
                    this.uiCtx.fillRect(bx, by, w * b.pct, h);
                    if (!b.flash && b.pct > 0) {
                        this.uiCtx.fillStyle = 'rgba(255, 255, 255, 0.32)';
                        this.uiCtx.fillRect(bx, by, w * b.pct, 2.5);
                    }

                    this.uiCtx.fillStyle = 'rgba(5, 5, 10, 0.75)';
                    for (let s = 1; s <= 3; s++) {
                        this.uiCtx.fillRect(bx + (w * 0.25 * s) - 0.5, by, 1, h);
                    }

                    this.uiCtx.fillStyle = frameCol;
                    this.uiCtx.beginPath();
                    this.uiCtx.moveTo(0, by - 9);
                    this.uiCtx.lineTo(5, by - 4);
                    this.uiCtx.lineTo(0, by - 1);
                    this.uiCtx.lineTo(-5, by - 4);
                    this.uiCtx.closePath();
                    this.uiCtx.fill();

                    if (b.isStaggered) {
                        this.uiCtx.font = 'bold 9px sans-serif';
                        this.uiCtx.textAlign = 'center';
                        this.uiCtx.fillStyle = '#fde047';
                        this.uiCtx.fillText('VULNERABILE!', 0, by - 12);
                    } else if (b.isCoreExposed) {
                        this.uiCtx.font = 'bold 9px sans-serif';
                        this.uiCtx.textAlign = 'center';
                        this.uiCtx.fillStyle = '#fb923c';
                        this.uiCtx.fillText('NUCLEO ESPOSTO!', 0, by - 12);
                    } else if (b.bossShieldCount > 0) {
                        let pipCol = b.bossElement === 'blue' ? '#38bdf8' : '#4ade80';
                        this.uiCtx.fillStyle = pipCol;
                        let startX = 10;
                        for (let p = 0; p < Math.min(3, b.bossShieldCount); p++) {
                            this.uiCtx.fillRect(startX + p * 7, by - 7, 5, 4);
                        }
                    }
               } else if (b.isMegaElite) {

                    let w = 68;
                    let h = 8;
                    let bx = Math.round(-w * 0.5);
                    let by = -5;
                    let fillW = Math.max(0, Math.round(w * b.pct));
                    let dangerPulse = 0.5 + 0.5 * Math.sin(Game.playTime * 9.0);

                    this.uiCtx.save();
                    this.uiCtx.globalAlpha = 0.42 + dangerPulse * 0.38;
                    this.uiCtx.strokeStyle = '#ff1040';
                    this.uiCtx.lineWidth = 3.2;
                    this.uiCtx.strokeRect(bx - 5, by - 5, w + 10, h + 10);
                    this.uiCtx.restore();

                    this.uiCtx.strokeStyle = dangerPulse > 0.5 ? '#ff2a55' : '#ff003c';
                    this.uiCtx.lineWidth = 1.5;
                    this.uiCtx.strokeRect(bx - 4.5, by - 4.5, w + 9, h + 9);

                    this.uiCtx.fillStyle = 'rgba(8, 2, 10, 0.96)';
                    this.uiCtx.fillRect(bx - 3, by - 3, w + 6, h + 6);
                    this.uiCtx.strokeStyle = '#fbbf24';
                    this.uiCtx.lineWidth = 1.4;
                    this.uiCtx.strokeRect(bx - 2, by - 2, w + 4, h + 4);

                    this.uiCtx.fillStyle = '#ff1e42';
                    this.uiCtx.beginPath();
                    this.uiCtx.moveTo(bx - 10, by + h * 0.5);
                    this.uiCtx.lineTo(bx - 5, by - 3);
                    this.uiCtx.lineTo(bx - 5, by + h + 3);
                    this.uiCtx.moveTo(bx + w + 10, by + h * 0.5);
                    this.uiCtx.lineTo(bx + w + 5, by - 3);
                    this.uiCtx.lineTo(bx + w + 5, by + h + 3);
                    this.uiCtx.fill();

                    this.uiCtx.fillStyle = b.flash ? '#ffffff' : '#e11d48';
                    this.uiCtx.fillRect(bx, by, fillW, h);
                    if (!b.flash && fillW > 2) {
                        this.uiCtx.fillStyle = '#fb7185';
                        this.uiCtx.fillRect(bx, by, fillW, 2.2);
                        this.uiCtx.fillStyle = '#ffffff';
                        this.uiCtx.fillRect(bx + fillW - 1.5, by, 1.5, h);
                    }

                    this.uiCtx.fillStyle = 'rgba(8, 2, 10, 0.85)';
                    this.uiCtx.fillRect(bx + Math.round(w * 0.333) - 0.5, by, 1.2, h);
                    this.uiCtx.fillRect(bx + Math.round(w * 0.666) - 0.5, by, 1.2, h);

                    this.uiCtx.fillStyle = '#ff1e42';
                    this.uiCtx.beginPath();
                    this.uiCtx.moveTo(0, by - 10.5);
                    this.uiCtx.lineTo(5, by - 5.5);
                    this.uiCtx.lineTo(0, by - 2);
                    this.uiCtx.lineTo(-5, by - 5.5);
                    this.uiCtx.closePath();
                    this.uiCtx.fill();
                    this.uiCtx.strokeStyle = '#fbbf24';
                    this.uiCtx.lineWidth = 1.1;
                    this.uiCtx.stroke();
               } else if (b.isElite) {

                    let w = 54;
                    let h = 7;
                    let bx = Math.round(-w * 0.5);
                    let by = -4;
                    let fillW = Math.max(0, Math.round(w * b.pct));
                    let borderCol = b.isGolden ? '#fef08a' : '#fbbf24';
                    let barCol = b.isGolden ? '#fde047' : '#f59e0b';

                    this.uiCtx.fillStyle = 'rgba(5, 5, 10, 0.94)';
                    this.uiCtx.fillRect(bx - 2.5, by - 2.5, w + 5, h + 5);
                    this.uiCtx.strokeStyle = borderCol;
                    this.uiCtx.lineWidth = 1.3;
                    this.uiCtx.strokeRect(bx - 2, by - 2, w + 4, h + 4);

                    this.uiCtx.fillStyle = borderCol;
                    this.uiCtx.fillRect(bx - 4.5, by + 1, 2, h - 2);
                    this.uiCtx.fillRect(bx + w + 2.5, by + 1, 2, h - 2);

                    this.uiCtx.fillStyle = b.flash ? '#ffffff' : barCol;
                    this.uiCtx.fillRect(bx, by, fillW, h);
                    if (!b.flash && fillW > 2) {
                        this.uiCtx.fillStyle = 'rgba(255, 255, 255, 0.40)';
                        this.uiCtx.fillRect(bx, by, fillW, 2);
                        this.uiCtx.fillStyle = '#ffffff';
                        this.uiCtx.fillRect(bx + fillW - 1.5, by, 1.5, h);
                    }

                    this.uiCtx.fillStyle = 'rgba(5, 5, 10, 0.80)';
                    this.uiCtx.fillRect(bx + Math.round(w * 0.5) - 0.5, by, 1, h);

                    this.uiCtx.fillStyle = borderCol;
                    this.uiCtx.beginPath();
                    this.uiCtx.moveTo(0, by - 6.5);
                    this.uiCtx.lineTo(3.5, by - 3.5);
                    this.uiCtx.lineTo(0, by - 1);
                    this.uiCtx.lineTo(-3.5, by - 3.5);
                    this.uiCtx.closePath();
                    this.uiCtx.fill();
                } else {
                    let w = 34;
                    let h = 5;
                    let bx = Math.round(-w * 0.5);
                    let by = -2;
                    let fillW = Math.max(0, Math.round(w * b.pct));

                    this.uiCtx.fillStyle = 'rgba(4, 7, 15, 0.92)';
                    this.uiCtx.fillRect(bx - 1.5, by - 1.5, w + 3, h + 3);
                    this.uiCtx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
                    this.uiCtx.lineWidth = 1;
                    this.uiCtx.strokeRect(bx - 1.5, by - 1.5, w + 3, h + 3);

                    this.uiCtx.fillStyle = b.flash ? '#ffffff' : '#ef4444';
                    this.uiCtx.fillRect(bx, by, fillW, h);
                    if (!b.flash && fillW > 2) {
                        this.uiCtx.fillStyle = 'rgba(255, 255, 255, 0.35)';
                        this.uiCtx.fillRect(bx, by, fillW, 1.5);
                        this.uiCtx.fillStyle = '#ffffff';
                        this.uiCtx.fillRect(bx + fillW - 1.5, by, 1.5, h);
                    }
                }
                this.uiCtx.restore();
            }
        }

       let offCount = 0;

       if (this.player) {
           for (let i = 0; i < this.enemies.length; i++) {
               let e = this.enemies[i];
               if (e.dead || e.isDying || e.type === 'crystal' || e.angle === undefined) continue;

               let distSq = MathUtils.distanceSq(this.player, e);
               if (distSq < (e.aggroRangeSq || 1000000)) {
                   let pos = this.toScreenPosition(e.x, 20, e.y);
                   let padding = 22 * uiScale;
                   if (pos.x < padding || pos.x > this.width - padding || pos.y < padding || pos.y > this.height - padding || pos.z > 1) {
                       if (offCount < this._offScreenEnemies.length) {
                           this._offScreenEnemies[offCount].enemy = e;
                           this._offScreenEnemies[offCount].dist = distSq;
                           offCount++;
                       }
                   }
               }
           }
       }

       for (let i = 1; i < offCount; i++) {
           let key = this._offScreenEnemies[i];
           let j = i - 1;
           while (j >= 0 && this._offScreenEnemies[j].dist > key.dist) {
               this._offScreenEnemies[j + 1] = this._offScreenEnemies[j];
               j = j - 1;
           }
           this._offScreenEnemies[j + 1] = key;
       }

       let maxArrows = 5;

       for (let i = 0; i < Math.min(maxArrows, offCount); i++) {
           let e = this._offScreenEnemies[i].enemy;
           let padding = 22 * uiScale;
           let cx = this.width / 2; let cy = this.height / 2;
           let angle = Math.atan2(e.y - this.player.y, e.x - this.player.x);

           let edgeX = cx + Math.cos(angle) * (this.width / 2 - padding);
           let edgeY = cy + Math.sin(angle) * (this.height / 2 - padding);
           edgeX = Math.max(padding, Math.min(this.width - padding, edgeX));
           edgeY = Math.max(padding, Math.min(this.height - padding, edgeY));

           this.uiCtx.fillStyle = e.isMegaElite ? 'rgba(255, 24, 68, 0.62)' : (e.isElite ? 'rgba(251, 191, 36, 0.32)' : 'rgba(239, 68, 68, 0.25)');
           this.uiCtx.beginPath();
           this.uiCtx.moveTo(edgeX + Math.cos(angle) * (10 * uiScale), edgeY + Math.sin(angle) * (10 * uiScale));
           this.uiCtx.lineTo(edgeX + Math.cos(angle - 2.5) * (14 * uiScale), edgeY + Math.sin(angle - 2.5) * (14 * uiScale));
           this.uiCtx.lineTo(edgeX + Math.cos(angle + 2.5) * (14 * uiScale), edgeY + Math.sin(angle + 2.5) * (14 * uiScale));
           this.uiCtx.closePath();
           this.uiCtx.fill();
       }

        this.uiCtx.textAlign = 'center';
        this.uiCtx.strokeStyle = 'rgba(0, 0, 0, 0.9)';
        this.uiCtx.lineJoin = 'round';
        this.uiCtx.lineWidth = isTouchDevice ? 2 : 4;
        let currentFont = "";
        let currentColor = "";

       let textsDrawn = 0;
       for (let i = 0, len = this.floatingTexts.length; i < len; i++) {
           let ft = this.floatingTexts[i];
           if (!ft.active) continue;

           if (ft.x < this.camera.position.x - 1000 || ft.x > this.camera.position.x + 1000 ||
               ft.y < this.camera.position.z - 1500 || ft.y > this.camera.position.z + 500) {
               continue;
           }

          // OTTIMIZZAZIONE: Scrivere sul Canvas 2D è lentissimo. Cappa i testi a schermo.
           if (textsDrawn >= AppSettings.maxTextsDrawn) break;

            let pos = this.toScreenPosition(ft.x, ft.h, ft.y);
            let progress = ft.life / ft.maxLife;

           if(pos.z < 1 && progress > 0.05) {
                textsDrawn++;
                this.uiCtx.globalAlpha = Math.max(0, progress);

                let targetSize = ft.size * (isTouchDevice ? 0.7 : uiScale);
                let dynamicScale = targetSize / 40.0;
                let finalScale = (ft.isCrit ? (1.5 - progress*0.5) : (1.2 - progress*0.2)) * dynamicScale * ft.scalePop;

               let fontStr = ft.isCallout
                    ? `italic 900 40px 'Orbitron', sans-serif`
                    : `800 40px 'JetBrains Mono', monospace`;

                if (currentFont !== fontStr) { this.uiCtx.font = fontStr; currentFont = fontStr; }
                if (currentColor !== ft.color) { this.uiCtx.fillStyle = ft.color; currentColor = ft.color; }

                this.uiCtx.save();
                this.uiCtx.translate(Math.round(pos.x), Math.round(pos.y));
                this.uiCtx.scale(finalScale, finalScale);
                this.uiCtx.lineWidth = (isTouchDevice ? 2 : 3) / finalScale;
                this.uiCtx.strokeText(ft.text, 0, 0);
                this.uiCtx.fillText(ft.text, 0, 0);
                this.uiCtx.restore();
            }
        }
        this.uiCtx.globalAlpha = 1;

    }

};

function clearScene() {

   if (Game.deadObelisks) {
        for (let i = 0; i < Game.deadObelisks.length; i++) {
            Game.scene.remove(Game.deadObelisks[i]);
            // FIX MEMORY LEAK: NON distruggere il materiale condiviso SharedMat.deadObelisk!
        }
        Game.deadObelisks = [];
    }
    if (Game.pursuerTimeout) clearTimeout(Game.pursuerTimeout);

    if (Game.propsCrates) {
        for(let i=0; i<Game.propsCrates.length; i++) {
            Game.propsCrates[i].active = false;
            if(Game.enemyGrid) Game.enemyGrid.remove(Game.propsCrates[i]);
        }
    }
    if (Game.propsUrns) {
        for(let i=0; i<Game.propsUrns.length; i++) {
            Game.propsUrns[i].active = false;
            if(Game.enemyGrid) Game.enemyGrid.remove(Game.propsUrns[i]);
        }
    }
    if (Game.map) {
        Game.map.mapGroup.traverse((child) => {
            if (child.isMesh || child.isInstancedMesh) {
               if (child.geometry &&
                    !child.geometry._isGlobalCached &&
                    child.geometry !== window.GLOBAL_FLOOR_GEO &&
                    child.geometry !== InteractiveGrassSystem.geo &&
                    child.geometry !== TreeCanopySystem.geo &&
                    child.geometry !== window.GLOBAL_TREE_GEO &&
                    child.geometry !== window.GLOBAL_DEBRIS_GEO &&
                    child.geometry !== window.GLOBAL_TREE_SHADOW_GEO &&
                    child.geometry !== window.GLOBAL_BLOOD_GEO &&
                    child.geometry !== window.GLOBAL_WALL_GEO &&
                    child.geometry !== window.GLOBAL_BASE_GEO &&
                    child.geometry !== window.GLOBAL_SHAFT_GEO &&
                    child.geometry !== window.GLOBAL_CAP_GEO &&
                    child.geometry !== window.GLOBAL_FOG_GEO &&
                    child.geometry !== window.GLOBAL_DEAD_BODY_GEO &&
                    child.geometry !== window.GLOBAL_TELEGRAPH_GEO &&
                    child.geometry !== window.GLOBAL_OBELISK_GEO &&
                    child.geometry !== window.GLOBAL_SCORCH_GEO &&
                    child.geometry !== window.GLOBAL_RUNE_GEO &&
                    child.geometry !== window.GLOBAL_GODRAY_GEO &&
                    child.geometry !== window.GLOBAL_FLOORGLOW_GEO &&
                    child.geometry !== window.GLOBAL_PIT_BOULDER_GEO &&
                    child.geometry !== window.GLOBAL_WOW_PORTAL_GEO &&
                    !SharedGeoSet.has(child.geometry)) {
                    child.geometry.dispose();
                }

                if (child.material &&
                    !child.material._isGlobalCached &&
                    child.material !== window.GLOBAL_DEBRIS_MAT &&
                    child.material !== window.GLOBAL_TREE_MAT &&
                    child.material !== window.GLOBAL_BLOOD_MAT &&
                    child.material !== window.GLOBAL_FOG_MAT &&
                    child.material !== window.GLOBAL_PIT_SHADOW_MAT &&
                    child.material !== InteractiveGrassSystem.mat &&
                    child.material !== TreeCanopySystem.mat &&
                    !(window.GLOBAL_THEME_MATS && window.GLOBAL_THEME_MATS.some(mats => Object.values(mats).includes(child.material))) &&
                    !SharedMatSet.has(child.material)) {
                    if (Array.isArray(child.material)) {
                        for(let m=0; m<child.material.length; m++) {
                            if (child.material[m] && !child.material[m]._isGlobalCached) child.material[m].dispose();
                        }
                    }
                    else child.material.dispose();
                }

                if (child.dispose) child.dispose();
            }
        });
      if (Game.map && Game.map.obeliskMat) Game.map.obeliskMat.dispose();
        Game.scene.remove(Game.map.mapGroup);
        Game.map.fogMesh = null;
        Game.map.auraMeshes = null;
        Game.map.treePositions = [];
        Game.map = null;
        Game.bloodMesh = null;
        Game.auras = []; Game.auraIcons = [];
        Game.portals = [];
        Game.pendingDrops = [];
    }

   if (Game.debrisMeshes) {
        const hideMat = Game._hideMatrix || (Game._hideMatrix = new THREE.Matrix4().makeTranslation(0, -1000, 0));
        for(let i = 0, len = Game.debris.length; i < len; i++) {
            Game.debris[i].active = false;
            Game.debris[i]._prevShapeType = -1;
            Game.debrisMeshes[0].setMatrixAt(i, hideMat);
            Game.debrisMeshes[1].setMatrixAt(i, hideMat);
            Game.debrisMeshes[2].setMatrixAt(i, hideMat);
        }
        Game.debrisMeshes[0].instanceMatrix.needsUpdate = true;
        Game.debrisMeshes[1].instanceMatrix.needsUpdate = true;
        Game.debrisMeshes[2].instanceMatrix.needsUpdate = true;
    }

  // Pulizia profonda SOLO per i Boss (che sono istanze uniche, fuori dal pool)
    for(let i=0, len=Game.enemies.length; i<len; i++) {
        let e = Game.enemies[i];

      if (e.isBoss) {
          e.dead = true;
          e.active = false;
          if (e.clearTelegraphLaser) e.clearTelegraphLaser();
          if (e.disposeTethers) e.disposeTethers();
          if (e.bossNodes) e.bossNodes = [];
          e.mesh.traverse(child => {
                if (child.isMesh || child.isSprite) {
                    if (child.geometry && !SharedGeoSet.has(child.geometry)) child.geometry.dispose();
                    if (child.material && !SharedMatSet.has(child.material)) {
                        if (Array.isArray(child.material)) child.material.forEach(m => m.dispose());
                        else child.material.dispose();
                    }
                }
            });
            if (e.mat) e.mat.dispose();
            Game.scene.remove(e.mesh);

            if (e.shadowMesh) { e.shadowMesh.visible = false; Game.scene.remove(e.shadowMesh); }
            if (e.telegraphMesh) { e.telegraphMesh.visible = false; Game.scene.remove(e.telegraphMesh); }
            if (e.auraRingMesh) { e.auraRingMesh.visible = false; Game.scene.remove(e.auraRingMesh); }
            if (e.auraGlow) { e.auraGlow.visible = false; Game.scene.remove(e.auraGlow); }
        }
    }

    // [OTTIMIZZAZIONE 2]: Svuota l'array dei nemici per evitare il loop su cadaveri "Zombie"
    Game.enemies = [];

 // Disattiva e nascondi tutto il pool dei nemici, azzerando gli array dei raggi per evitare memory leak visivi
    if (Game.enemyPool) {
        for(let i=0; i<Game.enemyPool.length; i++) {
            let ep = Game.enemyPool[i];
            ep.active = false;
            ep.mesh.visible = false;
            ep.hideAuras();
            if (ep.trapperAuraGlow) ep.trapperAuraGlow.visible = false; if (ep.megaAuraGlow) ep.megaAuraGlow.visible = false; if (ep.megaAuraRing) ep.megaAuraRing.visible = false;
            if (ep._hunterTelegraph) { ep._hunterTelegraph.active = false; ep._hunterTelegraph.mesh.visible = false; ep._hunterTelegraph = null; }
            if(ep.shadowMesh) ep.shadowMesh.visible = false;

            // FIX MEMORY LEAK: Rilascia subito dalla VRAM i materiali clonati per la Nemesi
            if (ep.isPursuer) {
                ep.mesh.traverse(child => {
                    if ((child.isMesh || child.isSprite) && child.material && child.material !== ep.mat && !SharedMatSet.has(child.material)) {
                        if (Array.isArray(child.material)) child.material.forEach(m => m.dispose());
                        else child.material.dispose();
                    }
                });
                ep.currentType = null;
                ep.isPursuer = false;
            }

           if(ep.beams) {
                for(let j=0; j<3; j++) {
                    ep.beams[j].visible = false;
                    ep.beamGlows[j].visible = false;

                    ep.targetShields[j].visible = false;
                }
            }
        }
    }

    for(let i=0, len=Game.projectiles.length; i<len; i++) { Game.projectiles[i].active = false; Game.projectiles[i].group.visible = false; if (Game.projectiles[i].groundGlow) Game.projectiles[i].groundGlow.visible = false; if (Game.projectiles[i].streakMesh) Game.projectiles[i].streakMesh.visible = false; }
    for(let i=0, len=Game.hazards.length; i<len; i++) { Game.hazards[i].active = false; Game.hazards[i].group.visible = false; }
    if (Game.clearTotems) Game.clearTotems();
    Game._bossIsDying = false;
    Game._bossMinionKillsSinceEssence = 0;
    if (Game.clearPodRespawnSlots) Game.clearPodRespawnSlots();
    if (Game.essenceContainers) {
        for (let i = 0; i < Game.essenceContainers.length; i++) {
            Game.essenceContainers[i].destroy(true);
        }
    }
    for(let i=0, len=Game.particles.length; i<len; i++) { Game.particles[i].active = false; Game.particles[i]._activeIdx = -1; Game.particles[i].mesh.visible = false; }
    if (Game.activeParticles) Game.activeParticles.length = 0;
    if (Game.syncParticleBatches) Game.syncParticleBatches();
    for(let i=0, len=Game.floatingTexts.length; i<len; i++) { Game.floatingTexts[i].active = false; }
    for(let i=0, len=Game.decoys.length; i<len; i++) { Game.decoys[i].destroy(); }
    for(let i=0, len=Game.dashLines.length; i<len; i++) { Game.dashLines[i].active = false; Game.dashLines[i].mesh.visible = false; }
    for(let i=0, len=Game.essences.length; i<len; i++) { Game.essences[i].destroy(); }
    for(let i=0, len=Game.extraLivesDrops.length; i<len; i++) { Game.extraLivesDrops[i].destroy(); }
    for(let i=0, len=Game.coinDrops.length; i<len; i++) { Game.coinDrops[i].destroy(); }

 if(Game.player) {
        if (Game.player.deadPhysicsParts) {
            for (let i = 0; i < Game.player.deadPhysicsParts.length; i++) {
                Game.player.deadPhysicsParts[i].mesh.visible = false;
            }
        }
        if (Game.player.dashGhosts) {
            for (let i = 0; i < Game.player.dashGhosts.length; i++) {
                Game.player.dashGhosts[i].life = 0;
                Game.player.dashGhosts[i].mesh.visible = false;
            }
        }
        if (Game.player.clearJanusClones) Game.player.clearJanusClones();
        if (Game.player.clearKineticEchoes) Game.player.clearKineticEchoes();
        if (Game.player.clearRunicOrbs) Game.player.clearRunicOrbs(true);
        Game.scene.remove(Game.player.mesh);
        if(Game.player.shadowMesh) {
            Game.player.shadowMesh.visible = false;
            Game.scene.remove(Game.player.shadowMesh);
        }
    }
}

function respawnPlayer() {
    AudioEngine.playClick();
    TransitionSystem.wipeIn(() => {
        if (typeof DeathSceneSystem !== 'undefined') DeathSceneSystem.stop();
        document.getElementById('deathScreen').classList.add('hidden');
        let kBadgeRespawn = document.getElementById('deathKillerBadge');
        if (kBadgeRespawn) kBadgeRespawn.classList.add('hidden');
        let dTipRespawn = document.getElementById('deathTipBox');
        if (dTipRespawn) dTipRespawn.classList.add('hidden');

        if (typeof UI !== 'undefined') UI.resetScreenEffects(); else document.body.classList.remove('crt-active');

        let pos = Game.map.getRandomFloorTile(); let attempts = 0;
        while(attempts < 100) {
            let isSafe = true;
            for(let i=0, len=Game.enemies.length; i<len; i++) {
                let e = Game.enemies[i];
                if(!e.dead && MathUtils.distanceSq({x: pos.x*TILE_SIZE, y: pos.y*TILE_SIZE}, e) < (TILE_SIZE*10)**2) { isSafe = false; break; }
            }
            if(isSafe) break; pos = Game.map.getRandomFloorTile(); attempts++;
        }
        if (Game.player.activePrison) {
            Game.player.activePrison.playerTrapped = false;
            Game.player.activePrison = null;
        }
        if (Game.hazards) {
            for (let i = 0; i < Game.hazards.length; i++) {
                if (Game.hazards[i].type === 'arcane_prison') Game.hazards[i].playerTrapped = false;
            }
        }
        Game.ultimateActive = false;
        Game.ultimateTimer = 0;

        Game.player.x = pos.x * TILE_SIZE + TILE_SIZE/2; Game.player.y = pos.y * TILE_SIZE + TILE_SIZE/2;
        Game.player.mesh.position.set(Game.player.x, 0, Game.player.y); Game.player.stats.hp = Game.player.stats.maxHp; Game.player.dead = false; Game.player.invincibilityTimer = 3.0;
        Game.player.mesh.updateMatrix();
        if (Game.player.modifiers.shieldActive) Game.player.modifiers.autoShieldTimer = 0;

        let pChildren = Game.player.mesh.children;
        for (let c = 0; c < pChildren.length; c++) pChildren[c].visible = true;
        if (Game.player.shadowMesh) {
            if (!Game.player.shadowMesh.parent) Game.scene.add(Game.player.shadowMesh);
            Game.player.shadowMesh.visible = AppSettings.showContactShadows;
        }
        Game.player.shieldMesh.visible = false;
        if (Game.player.shieldFloorRing) Game.player.shieldFloorRing.visible = false;
        Game.player.glacialShieldMesh.visible = false;
        if (Game.player.overheadCrystal) {
            Game.player.overheadCrystal.visible = false;
            Game.player.overheadCrystalTimer = 0;
        }
        Game.player.updateAppearance();

        if (Game.player.deadPhysicsParts) {
            for (let i = 0; i < Game.player.deadPhysicsParts.length; i++) {
                Game.player.deadPhysicsParts[i].mesh.visible = false;
            }
        }

        Game.snapCamera();

        Game.state = 'WARPING_IN';
        Game.warpTimer = 1.0;
        Game.camera.fov = 90;
        Game.camera.updateProjectionMatrix();
        Game.player.mesh.position.y = 800;
        Game.player.mesh.scale.setScalar(0.01);

       AudioEngine.setLowHpState(false);
        if (Game.isBossFloor) AudioEngine.playBossMusic(); else AudioEngine.playGameMusic();
        Game.getFloatingText().spawn(Game.player.x, Game.player.y, "RESPAWN!", '#ff66bb', 40, true);

        if (Game.lastCoinsLost && Game.lastCoinsLost > 0) {
            setTimeout(() => {
                if (Game.player && !Game.player.dead) {
                    Game.getFloatingText().spawn(Game.player.x, Game.player.y + 25, `-${Game.lastCoinsLost} MONETE`, '#ff3300', 35, true);
                    Game.lastCoinsLost = 0;
                }
            }, 800);
        }

        Game.player.activeShieldTimer = 0;
        Game.player.activeShieldCooldown = 0;
        Game.player.shieldAbsorbed = 0;

        setTimeout(() => TransitionSystem.wipeOut(), 50);
    });
}

window.lockMainMenuBriefly = function(ms = 450) {
    window._mainMenuLockedUntil = performance.now() + ms;
    const card = document.getElementById('menu-actions-card');
    if (card) {
        card.style.pointerEvents = 'none';
        if (window._mainMenuLockTid) clearTimeout(window._mainMenuLockTid);
        window._mainMenuLockTid = setTimeout(() => {
            card.style.pointerEvents = 'auto';
        }, ms);
    }
};

function goToMainMenu(skipSave = false) {
    AudioEngine.playClick();
    if (!skipSave && Game.state !== 'MENU' && Game.state !== 'DEAD' && Game.player && !Game.player.dead && Game.lives > 0) {
        RunSaveSystem.saveCurrentRun();
    }
    // Avvia la musica del menu in modo sincrono sul click per evitare blocchi autoplay del browser
    AudioEngine.setLowHpState(false);
    AudioEngine.stopAllMusic();
    AudioEngine.playMenuMusic();

    TransitionSystem.wipeIn(() => {
        if (typeof DeathSceneSystem !== 'undefined') DeathSceneSystem.stop();
        document.getElementById('deathScreen').classList.add('hidden');
        document.getElementById('floorScreen').classList.add('hidden');
        document.getElementById('relicScreen').classList.add('hidden');
        document.getElementById('reforgeSelectModal').classList.add('hidden');
        document.getElementById('collectedRelicsModal').classList.add('hidden');
        let kBadgeMenu = document.getElementById('deathKillerBadge');
        if (kBadgeMenu) kBadgeMenu.classList.add('hidden');
        let dTipMenu = document.getElementById('deathTipBox');
        if (dTipMenu) dTipMenu.classList.add('hidden');
        document.getElementById('deathMatchStats').classList.add('hidden');
        document.getElementById('score-save-container').classList.add('hidden');
        document.getElementById('pauseModal').classList.add('hidden');

        if (typeof UI !== 'undefined') UI.resetScreenEffects(); else document.body.classList.remove('crt-active');

        document.getElementById('hud').classList.add('hidden');
        document.getElementById('mobile-controls').classList.add('hidden');

        document.getElementById('mainMenu').querySelector('.pointer-events-auto').classList.remove('opacity-0');
        document.querySelector('.title-3d-text').classList.remove('opacity-0');
        document.getElementById('mainMenu').classList.remove('hidden');
        window.lockMainMenuBriefly(450);

        clearScene();
        if (Game.player) {
            Game.player.destroy();
            Game.player = null;
        }
        Game.state = 'MENU';
        RunSaveSystem.updateMainMenuButton();
        if (AudioEngine.menuBGM.paused && !AudioEngine.musicMuted) {
            AudioEngine.playMenuMusic();
        }
        if (typeof SkinSystem !== 'undefined') SkinSystem.updateMenuUI();

        if (typeof TitleSystem !== 'undefined') {
            TitleSystem.init(); // Ricrea il renderer solo quando l'utente torna al menu
            TitleSystem.reset();
            TitleSystem.resize();
        }
        setTimeout(() => TransitionSystem.wipeOut(), 50);
    });
}

function startGameFromMenu() {
    if (Game.state === 'MENU' && performance.now() < (window._mainMenuLockedUntil || 0)) return;
    if (Game.state === 'WARPING_IN' || (typeof TitleSystem !== 'undefined' && TitleSystem.isExploding)) return;

    AudioEngine.playClick();
    AudioEngine.stopMenuMusic();

    if (typeof TitleSystem !== 'undefined') {
        TitleSystem.triggerExplosion();
        AudioEngine.playShoot('explosive_arrow');
    }

    document.getElementById('mainMenu').querySelector('.pointer-events-auto').classList.add('opacity-0', 'transition-opacity', 'duration-300');
    document.querySelector('.title-3d-text').classList.add('opacity-0', 'transition-opacity', 'duration-300');

    setTimeout(() => {
        TransitionSystem.wipeIn(() => {
            // Rilascia completamente il secondo contesto WebGL per liberare VRAM mobile
            if (typeof TitleSystem !== 'undefined') TitleSystem.dispose();

            if (RunSaveSystem.hasSavedRun()) {
                RunSaveSystem.resumeSavedRun();
            } else {
                Game.startGame(0.68);
            }
            document.getElementById('mainMenu').querySelector('.pointer-events-auto').classList.remove('opacity-0');
            document.querySelector('.title-3d-text').classList.remove('opacity-0');
            setTimeout(() => TransitionSystem.wipeOut(), 50);
        });
    }, 150);
}

function restartGame() {
    AudioEngine.playClick();
    TransitionSystem.wipeIn(() => {
        if (typeof DeathSceneSystem !== 'undefined') DeathSceneSystem.stop();
        document.getElementById('deathScreen').classList.add('hidden');
        let kBadgeRestart = document.getElementById('deathKillerBadge');
        if (kBadgeRestart) kBadgeRestart.classList.add('hidden');
        let dTipRestart = document.getElementById('deathTipBox');
        if (dTipRestart) dTipRestart.classList.add('hidden');
        document.getElementById('deathMatchStats').classList.add('hidden');
        document.getElementById('score-save-container').classList.add('hidden');

        if (typeof UI !== 'undefined') UI.resetScreenEffects(); else document.body.classList.remove('crt-active');

        AudioEngine.setLowHpState(false);
        Game.startGame(0.68);
        setTimeout(() => TransitionSystem.wipeOut(), 50);
    });
}

function submitScore() {
    let nameInput = document.getElementById('playerName'); let btnSave = document.getElementById('btn-save-score');
    ScoreManager.save(nameInput.value, Game.floor, Game.totalKills, Game.playTime, Game.difficultyMult);
    btnSave.innerText = 'SALVATO!'; btnSave.disabled = true; btnSave.classList.add('opacity-50', 'cursor-not-allowed', 'bg-green-700'); btnSave.classList.remove('bg-red-900', 'hover:bg-red-700'); nameInput.blur();
}

function showHighScores() {
    if (typeof Game !== 'undefined' && Game.state === 'MENU' && performance.now() < (window._mainMenuLockedUntil || 0)) return;
    AudioEngine.playClick();
    const container = document.getElementById('highScoresList');
    container.innerHTML = '';

    if (ScoreManager.scores.length === 0) {
        container.innerHTML = `
            <div class="flex flex-col items-center justify-center py-12 text-center border-2 border-dashed border-gray-800 bg-black/40">
                <i class="fa-solid fa-skull text-gray-600 text-3xl mb-2"></i>
                <p class="text-xs sm:text-sm text-gray-400 font-bold uppercase tracking-widest m-0">Nessun caduto registrato</p>
                <p class="text-[10px] text-gray-600 font-bold mt-1 m-0">Scendi nella scatola e lascia il tuo segno.</p>
            </div>`;
    } else {
        ScoreManager.scores.forEach((score, index) => {
            let isFirst = index === 0;
            let rankColor = isFirst ? 'text-amber-400 drop-shadow-[0_0_8px_rgba(251,191,36,0.8)]' : (index === 1 ? 'text-gray-200' : (index === 2 ? 'text-amber-600' : 'text-gray-500'));
            let rowBorder = isFirst ? 'border-amber-400/80 bg-gradient-to-r from-amber-950/60 via-slate-950/95 to-amber-950/40 shadow-[0_0_20px_rgba(251,191,36,0.28)]' : 'border-cyan-500/35 bg-slate-950/90 shadow-[0_0_14px_rgba(15,23,42,0.8)]';

            let skinObj = (typeof SkinSystem !== 'undefined' && SkinSystem.skins)
                ? (SkinSystem.skins.find(s => s.id === score.skinId) || SkinSystem.skins[0])
                : { name: 'Mago Oscuro', rarity: 'common', svg: '<polygon points="20,10 30,34 10,34" fill="#555"/><circle cx="20" cy="11" r="4.5" fill="#ddd"/><rect x="13" y="14" width="14" height="3" rx="1.5" fill="#880000"/>' };

            let skinBorder = skinObj.rarity === 'legendary' ? 'border-amber-400' :
                             skinObj.rarity === 'epic' ? 'border-purple-400' :
                             skinObj.rarity === 'rare' ? 'border-blue-400' : 'border-gray-600';

            container.innerHTML += `
                <div class="stagger-enter flex items-center justify-between gap-2.5 p-2.5 sm:p-3 border-2 ${rowBorder} transition-all" style="animation-delay: ${index * 60}ms;">
                    <div class="flex items-center gap-2.5 min-w-0">
                        <span class="font-display font-black text-base sm:text-lg w-7 text-center shrink-0 ${rankColor}">#${index + 1}</span>
                        <div class="w-10 h-10 shrink-0 border-2 ${skinBorder} bg-black flex items-center justify-center relative overflow-hidden" title="${skinObj.name}">
                            <svg viewBox="0 0 40 40" class="w-8 h-8">${skinObj.svg}</svg>
                        </div>
                        <div class="flex flex-col min-w-0">
                            <span class="font-black text-white text-xs sm:text-sm tracking-wider uppercase truncate">${score.name}</span>
                            <span class="text-[9px] text-gray-400 font-bold uppercase tracking-widest truncate">${skinObj.name}</span>
                        </div>
                    </div>
                    <div class="flex items-center gap-2 sm:gap-3 text-[10px] sm:text-xs font-bold shrink-0">
                        <div class="flex flex-col items-end bg-black/60 px-2 py-1 border border-gray-800">
                            <span class="text-[8px] text-gray-500 uppercase tracking-widest">Piano</span>
                            <span class="text-amber-400 font-black leading-none mt-0.5">${score.floor}</span>
                        </div>
                        <div class="flex flex-col items-end bg-black/60 px-2 py-1 border border-gray-800">
                            <span class="text-[8px] text-gray-500 uppercase tracking-widest">Kill</span>
                            <span class="text-red-400 font-black leading-none mt-0.5">${score.kills}</span>
                        </div>
                        <div class="flex flex-col items-end bg-black/60 px-2 py-1 border border-gray-800 min-w-[44px]">
                            <span class="text-[8px] text-gray-500 uppercase tracking-widest">Tempo</span>
                            <span class="text-gray-300 font-black leading-none mt-0.5">${ScoreManager.formatTime(score.time)}</span>
                        </div>
                    </div>
                </div>
            `;
        });
    }
    document.getElementById('highScoreScreen').classList.remove('hidden');
}

function hideHighScores() { AudioEngine.playClick(); document.getElementById('highScoreScreen').classList.add('hidden'); }

window.prepareFloorScreen = function(savedNext = null) {
    let nextIsBoss = ((Game.floor + 1) % 5 === 0);
    let btnNext = document.getElementById('btn-next-floor');

    if (savedNext && typeof savedNext.nextIsCorrupted === 'boolean') {
        window.nextIsCorrupted = !nextIsBoss && savedNext.nextIsCorrupted;
    } else {
        // La probabilità parte dal 15% al Piano 3 e aumenta dell'1.5% ad ogni piano,
        // fino a un cap massimo del 45% per impedire che il gioco diventi solo corrotti.
        let corruptedChance = Math.min(0.45, 0.15 + (Game.floor * 0.015));
        window.nextIsCorrupted = !nextIsBoss && Game.floor >= 3 && Math.random() < corruptedChance;
    }

    let baseFloorBtnClass = "w-full min-h-[58px] sm:min-h-[64px] py-3.5 sm:py-4 px-5 rounded-xl flex flex-col items-center justify-center font-display font-black text-lg sm:text-xl text-white tracking-wider leading-none transition-all active:scale-95 cursor-pointer select-none";

    if (nextIsBoss) {
        btnNext.className = baseFloorBtnClass + " bg-gradient-to-r from-red-800 via-rose-700 to-amber-700 hover:from-red-700 hover:to-amber-600 border-2 border-amber-300 shadow-[0_0_30px_rgba(239,68,68,0.75)]";
        btnNext.innerHTML = `<div class="flex items-center gap-2"><span>SCENDI PIÙ A FONDO</span><i class="fa-solid fa-skull text-amber-200 animate-pulse text-sm sm:text-base"></i></div><span class="text-[10px] sm:text-xs text-amber-200 tracking-widest block mt-1 font-bold font-sans uppercase">SFIDA IL BOSS DEL PIANO</span>`;

    } else if (window.nextIsCorrupted) {
        btnNext.className = baseFloorBtnClass + " bg-gradient-to-r from-purple-800 via-fuchsia-700 to-purple-900 hover:from-purple-700 hover:to-fuchsia-600 border-2 border-fuchsia-300 shadow-[0_0_28px_rgba(217,70,239,0.7)] animate-pulse";

        if (savedNext && savedNext.nextCorruptedType) {
            window.nextCorruptedType = savedNext.nextCorruptedType;
            window.nextCorruptedReward = savedNext.nextCorruptedReward || 'coins';
        } else {
            // Shuffle Bag: garantisce che tutti i livelli corrotti abbiano esattamente la stessa probabilità senza ripetizioni
            if (!window.corruptedBag || window.corruptedBag.length === 0) {
                window.corruptedBag = ['darkness', 'unstable', 'retaliation', 'critical_mass', 'pursuer', 'acid_pools', 'snake'];
                for (let i = window.corruptedBag.length - 1; i > 0; i--) {
                    const j = Math.floor(Math.random() * (i + 1));
                    [window.corruptedBag[i], window.corruptedBag[j]] = [window.corruptedBag[j], window.corruptedBag[i]];
                }
                // Evita che il primo elemento della nuova borsa sia identico all'ultimo appena giocato
                if (window.lastCorruptedType && window.corruptedBag[window.corruptedBag.length - 1] === window.lastCorruptedType) {
                    let first = window.corruptedBag[0];
                    window.corruptedBag[0] = window.corruptedBag[window.corruptedBag.length - 1];
                    window.corruptedBag[window.corruptedBag.length - 1] = first;
                }
            }
            window.nextCorruptedType = window.corruptedBag.pop();
            window.lastCorruptedType = window.nextCorruptedType;
            window.nextCorruptedReward = Math.random() < 0.5 ? 'coins' : 'relic';
        }

        let rewardText = window.nextCorruptedReward === 'coins' ? "+ DOPPIE MONETE" : "+ RELIQUIA GARANTITA";

        btnNext.innerHTML = `<div class="flex items-center gap-2"><span>SCENDI PIÙ A FONDO</span><i class="fa-solid fa-biohazard text-fuchsia-200 text-sm sm:text-base"></i></div><span class="text-[10px] sm:text-xs text-fuchsia-200 tracking-widest block mt-1 font-bold font-sans uppercase">${rewardText}</span>`;
    } else {
        btnNext.className = baseFloorBtnClass + " bg-gradient-to-r from-cyan-600 via-blue-600 to-indigo-700 hover:from-cyan-500 hover:to-indigo-600 border-2 border-cyan-300 shadow-[0_0_24px_rgba(34,211,238,0.55)]";
        btnNext.innerHTML = `<div class="flex items-center gap-2"><span>SCENDI PIÙ A FONDO</span><i class="fa-solid fa-angles-down text-cyan-200 animate-bounce text-sm sm:text-base"></i></div>`;
    }

    const btnRelics = document.querySelector('#floorScreen button[onclick="UIManager.showCollectedRelics()"]');
    const existingNotif = document.getElementById('relic-notif');

    let newRelicsCount = Game.player.relics.length - Game.lastRelicCount;

    if (newRelicsCount > 0) {
        btnRelics.classList.add('btn-relic-pulse');

        if (!existingNotif) {
            let notif = document.createElement('span');
            notif.id = 'relic-notif';
            notif.className = 'text-yellow-400 font-black ml-2 drop-shadow-md';
            notif.innerText = `(+${newRelicsCount})`;
            btnRelics.appendChild(notif);
        } else {

            existingNotif.innerText = `(+${newRelicsCount})`;
        }
    } else {
        btnRelics.classList.remove('btn-relic-pulse');
        if (existingNotif) existingNotif.remove();
    }
    RunSaveSystem.saveCurrentRun('FLOOR_TRANSITION');
};

window.nextFloor = function(corrupted = false) {
    AudioEngine.playDescendSound(); document.getElementById('floorScreen').classList.add('hidden');

    // --- RIPRISTINA LA VISIONE (Toglie la coperta nera messa dall'animazione Warp Out) ---
    let bgv = document.getElementById('blood-vignette');
    if (bgv) {
        bgv.style.transition = 'opacity 0.5s ease-out';
        bgv.style.opacity = '0';
        setTimeout(() => {
            bgv.style.background = '';
            bgv.style.zIndex = '';
        }, 500);
    }

    clearScene(); Game.floor++; Game.player.stats.hp = Math.min(Game.player.stats.maxHp, Game.player.stats.hp + 20);

    Game.player.invincibilityTimer = 1.5;

    Game.isCorrupted = corrupted;
    if (corrupted) {
        Game.corruptedType = window.nextCorruptedType;
        Game.corruptedReward = window.nextCorruptedReward;
    } else {
        Game.corruptedType = ''; Game.corruptedReward = '';
    }

    Game.setupFloor();

    Game.state = 'WARPING_IN';
    Game.warpTimer = 1.0;
    Game.camera.fov = 90;
    Game.camera.updateProjectionMatrix();
    Game.player.mesh.visible = true;
    Game.player.mesh.position.y = 800;
    Game.player.mesh.scale.setScalar(0.01);

    if (!Game.isBossFloor) {
        let txt = corrupted ? "PIANO CORROTTO" : `DISCESA AL PIANO ${Game.floor}`;

        setTimeout(() => {
            if (Game.player && !Game.player.dead && Game.state !== 'MENU') {
                Game.getFloatingText().spawn(Game.player.x, Game.player.y, txt, corrupted ? '#aa00ff' : '#FF0000', 40, true);
            }
        }, 900);
    }
    ShopSystem.updateUI();
    RunSaveSystem.saveCurrentRun('PLAYING');
};

window.addEventListener('popstate', function (event) {
    // Spingiamo un nuovo stato per evitare che il browser chiuda l'app
    history.pushState(null, null, document.URL);

    if (Game.state === 'PLAYING') {
        UIManager.togglePause();
    }
    else if (UIManager.closeTopModal()) {
        return;
    }
    else if (!document.getElementById('pauseModal').classList.contains('hidden')) {
        UIManager.togglePause();
    }
    else if (!document.getElementById('highScoreScreen').classList.contains('hidden')) {
        hideHighScores();
    }
});

history.pushState(null, null, document.URL);

    window.onload = () => {
    AppSettings.loadAndDetect(); AppSettings.init(); UIManager.updateOptionsUI();
    if (!isTouchDevice && typeof GamepadSystem !== 'undefined') GamepadSystem.init();
        RunSaveSystem.updateMainMenuButton();
    window.addEventListener('pagehide', () => RunSaveSystem.saveCurrentRun());
    window.addEventListener('beforeunload', () => RunSaveSystem.saveCurrentRun());
    Preloader.init(() => {
        AppSettings.syncColorblindMaterials();
        ScoreManager.init(); SkinSystem.init(); Game.init(); TitleSystem.init();
    }); // Avvia il caricamento texture prima di compilare i materiali 3D (DeathSceneSystem usa lazy-init alla morte)
    const initScreen = document.getElementById('initScreen'); const mainMenu = document.getElementById('mainMenu');

    UIManager.updateInfoModal();

   const handleInit = (e) => {
        if (e) { e.preventDefault(); e.stopPropagation(); }
        if (initScreen.classList.contains('hidden')) return;
        AudioEngine.init();
        if (AudioEngine.ctx && AudioEngine.ctx.state === 'suspended' && (!AudioEngine.musicMuted || !AudioEngine.sfxMuted)) {
            AudioEngine.ctx.resume();
        }
        initScreen.classList.add('hidden');
        mainMenu.classList.remove('hidden');
        window.lockMainMenuBriefly(450);
        if (typeof TitleSystem !== 'undefined' && TitleSystem.initialized) TitleSystem.resize();
    };
    initScreen.addEventListener('click', handleInit, { once: true });
    initScreen.addEventListener('pointerdown', handleInit, { once: true });
};
