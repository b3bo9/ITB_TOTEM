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
    _floorTimeouts: [],
    scheduleFloorTimeout(fn, ms) {
        const tid = setTimeout(() => {
            const idx = this._floorTimeouts.indexOf(tid);
            if (idx !== -1) this._floorTimeouts.splice(idx, 1);
            fn();
        }, ms);
        this._floorTimeouts.push(tid);
        return tid;
    },
    clearFloorTimeouts() {
        if (!this._floorTimeouts) return;
        while (this._floorTimeouts.length > 0) {
            clearTimeout(this._floorTimeouts.pop());
        }
    },

    animBounce: 0, animFloat: 0, animArm: 0,

    enemyPool: [],
    _enemyIdx: 0,
getEnemy(preferredType = null) {
        const len = this.enemyPool.length;
        // Riusa prima uno slot inattivo dello stesso tipo: evita dispose() + ModelFactory.buildEnemy() in combattimento!
        if (preferredType) {
            for (let i = 0; i < len; i++) {
                let idx = (this._enemyIdx + i) % len;
                let e = this.enemyPool[idx];
                if (!e.active && e.currentType === preferredType) {
                    this._enemyIdx = (idx + 1) % len;
                    return e;
                }
            }
        }
        let startIdx = this._enemyIdx;
        do {
            let e = this.enemyPool[this._enemyIdx];
            this._enemyIdx = (this._enemyIdx + 1) % len;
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
        // ACESFilmic su Mobile Performance/Bilanciato (senza composer), NoToneMapping in Ultra (gestito dal PostPass)
        const initUseComposer = (!AppSettings.isLow && !AppSettings.useMobileLimits);
        this.renderer.toneMapping = initUseComposer ? THREE.NoToneMapping : THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = initUseComposer ? 1.0 : ((typeof PcUltraGraphics !== 'undefined' && PcUltraGraphics.getToneMappingExposure) ? PcUltraGraphics.getToneMappingExposure(this.currentThemeIndex || 0) : 1.24);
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
        if (AppSettings.isUltraPC) this.scene.add(this.rimLight);

        if (!AppSettings.isLow && !AppSettings.useMobileLimits) this.ensureComposer();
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
            const defaultWallClearData = new Uint8Array([255, 255, 255, 255]);
            const defaultWallClearTex = new THREE.DataTexture(defaultWallClearData, 1, 1, THREE.RGBAFormat);
            defaultWallClearTex.needsUpdate = true;
            this._defaultWallClearTex = defaultWallClearTex;

            this.mistMat1 = new THREE.ShaderMaterial({
                uniforms: {
                    uNoise: { value: mistNoise },
                    uWallClearTex: { value: defaultWallClearTex },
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
                    uniform sampler2D uWallClearTex;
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

                        // Sfuma dolcemente la nebbia prima di toccare qualsiasi parete rocciosa (zero stacco netto sul perimetro!)
                        vec2 mapUv = worldPos / max(vec2(1.0), uMapSize);
                        float inMapBounds = step(0.0, mapUv.x) * step(mapUv.x, 1.0) * step(0.0, mapUv.y) * step(mapUv.y, 1.0);
                        float wallClear = texture2D(uWallClearTex, clamp(mapUv, 0.0, 1.0)).r * inMapBounds;
                        float wallSoftFade = smoothstep(0.10, 0.82, wallClear);

                        // Colore fantasy atmosferico con velatura luminosa interna (e scie di brina nel tema ghiaccio)
                        vec3 mistCol = mix(uEdgeColor, uColor, smoothstep(mix(0.10, 0.08, uIceFactor), mix(0.68, 0.60, uIceFactor), d));
                        vec3 coreTarget = mix(uColor * 1.22 + vec3(0.06, 0.08, 0.12), vec3(0.88, 0.96, 1.0), uIceFactor);
                        mistCol = mix(mistCol, coreTarget, core * mix(0.35, 0.48, uIceFactor));
                        float mistAlpha = bank * clearZone * farFade * wallSoftFade * uOpacity;

                        gl_FragColor = vec4(mistCol, mistAlpha);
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
                    uTheme: { value: 0.0 },
                    uFocusPos: { value: new THREE.Vector2(960, 960) },
                    uSizeScale: { value: (AppSettings.useMobileLimits ? 1650.0 : 2100.0) * pixelRatio }
                },
                vertexShader: `
                    attribute vec3 aSeed;
                    uniform float uTime;
                    uniform float uTheme;
                    uniform vec2 uFocusPos;
                    uniform float uSizeScale;
                    varying float vAlpha;
                    varying float vTint;
                    varying float vRot;
                    varying float vBiome;
                    void main() {
                        float t = uTime * aSeed.y;
                        // Raffica periodica fluida ogni ~9s (dà vita direzionale al meteo senza cambi bruschi)
                        float gustWave = pow(0.5 + 0.5 * sin(uTime * 0.68), 2.4);
                        float gust = 0.65 + 0.65 * gustWave;
                        float gustInt = uTime * 0.65 + 0.65 * (uTime * 0.35 - 0.35 * cos(uTime * 0.68));

                        float wy;
                        float windX;
                        float windZ;
                        float swayX;
                        float swayZ;
                        float sizeMult = 1.0;

                        if (uTheme < 0.5) {
                            // FORESTA: foglie e petali portati dal vento diagonale con svolazzio dolce
                            wy = 4.0 + mod(position.y - t * 29.0, 420.0);
                            windX = gustInt * 48.0;
                            windZ = gustInt * 24.0;
                            swayX = sin(t * 2.25 + aSeed.x + wy * 0.022) * 24.0;
                            swayZ = cos(t * 1.75 + aSeed.x * 1.5 + wy * 0.018) * 18.0;
                            sizeMult = 1.18;
                        } else if (uTheme < 1.5) {
                            // VULCANO: cenere e scie di braci soffiate obliquamente verso l'alto dal vento caldo
                            wy = 4.0 + mod(position.y + t * 24.0, 420.0);
                            windX = gustInt * 68.0;
                            windZ = gustInt * 30.0;
                            swayX = sin(t * 2.8 + aSeed.x) * 12.0;
                            swayZ = cos(t * 2.2 + aSeed.x * 1.3) * 10.0;
                            sizeMult = 0.92;
                        } else {
                            // GHIACCIO: nevicata artica con raffiche diagonali di tormenta (caduta sempre monotona via gustInt)
                            wy = 4.0 + mod(position.y - (t * 44.0 + gustInt * 8.0 * aSeed.y), 420.0);
                            windX = gustInt * 44.0;
                            windZ = gustInt * 20.0;
                            swayX = sin(t * 1.45 + aSeed.x + wy * 0.018) * 16.0;
                            swayZ = cos(t * 1.15 + aSeed.x * 1.7 + wy * 0.015) * 14.0;
                            sizeMult = 1.0;
                        }

                        // Box toroidale infinito 1440x1440 ancorato al focus camera
                        float rx = mod(position.x + windX - uFocusPos.x + 720.0, 1440.0) - 720.0;
                        float rz = mod(position.z + windZ - uFocusPos.y + 720.0, 1440.0) - 720.0;

                        vec3 worldPos = vec3(uFocusPos.x + rx + swayX, wy, uFocusPos.y + rz + swayZ);
                        vec4 mvPosition = modelViewMatrix * vec4(worldPos, 1.0);
                        gl_Position = projectionMatrix * mvPosition;

                        float hFade = smoothstep(4.0, 36.0, wy) * (1.0 - smoothstep(340.0, 424.0, wy));
                        float edgeDist = max(abs(rx), abs(rz));
                        float boxFade = 1.0 - smoothstep(540.0, 710.0, edgeDist);
                        float twinkle = 0.80 + 0.20 * sin(uTime * 2.8 + aSeed.x * 3.0);

                        vAlpha = hFade * boxFade * twinkle * (uTheme >= 0.5 && uTheme < 1.5 ? (0.85 + 0.25 * gust) : 1.0);
                        vTint = fract(aSeed.x * 0.3183);
                        vRot = t * 2.1 + aSeed.x * 3.0;
                        vBiome = uTheme;

                        gl_PointSize = clamp((uSizeScale * aSeed.z * sizeMult) / max(120.0, -mvPosition.z), 2.4, 10.5);
                    }
                `,
                fragmentShader: `
                    varying float vAlpha;
                    varying float vTint;
                    varying float vRot;
                    varying float vBiome;
                    void main() {
                        vec2 uv = gl_PointCoord - vec2(0.5);
                        if (vBiome < 0.5) {
                            // Foglia / petalo rotante procedurale (0 texture fetch)
                            float c = cos(vRot), s = sin(vRot);
                            vec2 ruv = vec2(uv.x * c - uv.y * s, uv.x * s + uv.y * c);
                            ruv.x *= 1.85;
                            float d2 = dot(ruv, ruv);
                            if (d2 > 0.22) discard;
                            float leaf = smoothstep(0.22, 0.05, d2);
                            vec3 col = mix(vec3(0.46, 0.88, 0.36), vec3(0.96, 0.82, 0.32), smoothstep(0.35, 0.85, vTint));
                            gl_FragColor = vec4(col, leaf * vAlpha * 0.54);
                        } else if (vBiome < 1.5) {
                            // Scia diagonale di brace / cenere vulcanica
                            vec2 suv = vec2(uv.x * 0.88 + uv.y * 0.47, -uv.x * 0.47 + uv.y * 0.88);
                            suv.y *= 2.35;
                            float d2 = dot(suv, suv);
                            if (d2 > 0.23) discard;
                            float streak = pow(1.0 - d2 / 0.23, 1.35);
                            vec3 col = mix(vec3(0.76, 0.24, 0.08), vec3(1.0, 0.58, 0.16), vTint);
                            gl_FragColor = vec4(col, streak * vAlpha * 0.56);
                        } else {
                            // Fiocco soffice procedurale
                            float d2 = dot(uv, uv);
                            if (d2 > 0.25) discard;
                            float flake = pow(1.0 - d2 * 4.0, 1.45);
                            vec3 snowCol = mix(vec3(0.62, 0.84, 0.98), vec3(0.88, 0.95, 1.00), vTint);
                            gl_FragColor = vec4(snowCol, flake * vAlpha * 0.62);
                        }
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

        if (!AppSettings.isLow) {
            this.ensureAmbientGpuSystem();
        }
        this.initGroundGlowPool();
        this.initProjectileStreakBatch();
        this.initProjectileGlowBatch();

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
                    else if (this.state === 'PLAYING') {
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
            if (this.composer) {
                this.disposeComposer();
                this.ensureComposer();
            }
            const markTex = (t) => { if (t && t.isTexture) t.needsUpdate = true; };
            if (typeof Preloader !== 'undefined' && Preloader.textures) {
                Object.values(Preloader.textures).forEach(markTex);
            }
            if (typeof SharedMatSet !== 'undefined') {
                SharedMatSet.forEach(m => {
                    if (!m) return;
                    markTex(m.map); markTex(m.emissiveMap); markTex(m.bumpMap); markTex(m.normalMap);
                });
            }
            if (this.mistMat1 && this.mistMat1.uniforms && this.mistMat1.uniforms.uNoise) {
                markTex(this.mistMat1.uniforms.uNoise.value);
            }
            this.prewarmShaders(); // Ricompila i materiali distrutti da Android
            if (typeof AppSettings !== 'undefined' && AppSettings.applyGraphics) AppSettings.applyGraphics();
        }, false);

        AppSettings.applyGraphics();
        if (typeof PcUltraGraphics !== 'undefined' && PcUltraGraphics.prewarmAllThemes) {
            PcUltraGraphics.prewarmAllThemes(this.renderer);
        }
        this.prewarmThemeMaterials();
        if (typeof Debris !== 'undefined' && Debris.prewarmTextures) {
            Debris.prewarmTextures();
        }
        if (typeof DeathSceneSystem !== 'undefined' && DeathSceneSystem.prewarmShaders) {
            DeathSceneSystem.prewarmShaders(this.renderer);
        }
        this._boundLoop = this.loop.bind(this); requestAnimationFrame(this._boundLoop);
    },
    prewarmThemeMaterials() {
        if (!this.renderer || !window.GLOBAL_THEME_MATS) return;
        try {
            const warmScene = new THREE.Scene();
            if (this.scene && this.scene.environment) warmScene.environment = this.scene.environment;
            if (this.scene && this.scene.fog) warmScene.fog = this.scene.fog;
            warmScene.add(new THREE.HemisphereLight(0x4466aa, 0x0a0a12, 0.85));
            const dl = new THREE.DirectionalLight(0x335577, 1.4);
            dl.position.set(-400, 1000, -400);
            dl.castShadow = !!AppSettings.shadowsEnabled;
            warmScene.add(dl);
            const warmCam = new THREE.PerspectiveCamera(50, 1, 0.1, 10);
            const tempInstanced = [];
            for (let i = 0; i < window.GLOBAL_THEME_MATS.length; i++) {
                const mats = window.GLOBAL_THEME_MATS[i];
                if (!mats) continue;
                ['dirt', 'grass', 'rock', 'wall'].forEach(k => {
                    if (mats[k]) {
                        const m = new THREE.InstancedMesh(SharedGeo.box, mats[k], 1);
                        m.receiveShadow = true;
                        m.position.z = -2;
                        warmScene.add(m);
                        tempInstanced.push(m);
                    }
                });
            }
            this.renderer.compile(warmScene, warmCam);
            for (let i = 0; i < tempInstanced.length; i++) tempInstanced[i].dispose();
        } catch (e) {}
    },
    prewarmBiomeFloorAssets() {
        if (!this.renderer || this._biomeAssetsWarmed) return;
        this._biomeAssetsWarmed = true;
        try {
            const warmScene = new THREE.Scene();
            if (this.scene && this.scene.environment) warmScene.environment = this.scene.environment;
            if (this.scene && this.scene.fog) warmScene.fog = this.scene.fog;
            warmScene.add(new THREE.HemisphereLight(0x4466aa, 0x0a0a12, 0.85));
            const dl = new THREE.DirectionalLight(0x335577, 1.4);
            dl.position.set(-400, 1000, -400);
            dl.castShadow = !!AppSettings.shadowsEnabled;
            warmScene.add(dl);
            const warmCam = new THREE.PerspectiveCamera(50, 1, 0.1, 10);
            const seen = new Set();
            const tempInstanced = [];
            const addMat = (mat, instanced = false, geo = null) => {
                if (!mat || seen.has(mat)) return;
                seen.add(mat);
                const g = geo || SharedGeo.box;
                const mesh = instanced ? new THREE.InstancedMesh(g, mat, 1) : new THREE.Mesh(g, mat);
                mesh.receiveShadow = true;
                mesh.position.z = -2;
                warmScene.add(mesh);
                if (instanced) tempInstanced.push(mesh);
            };
            if (window.GLOBAL_PIT_MATS) Object.values(window.GLOBAL_PIT_MATS).forEach(m => addMat(m, false));
            if (window.GLOBAL_ICE_MAT) addMat(window.GLOBAL_ICE_MAT, false);
            if (window.GLOBAL_SHORE_MATS) Object.values(window.GLOBAL_SHORE_MATS).forEach(m => addMat(m, false));
            if (window.GLOBAL_PIT_SKIRT_MATS) Object.values(window.GLOBAL_PIT_SKIRT_MATS).forEach(m => addMat(m, false));
            if (window.GLOBAL_PIT_BANK_MATS) Object.values(window.GLOBAL_PIT_BANK_MATS).forEach(m => addMat(m, false));
            if (window.GLOBAL_PIT_RIMSTONE_MATS) Object.values(window.GLOBAL_PIT_RIMSTONE_MATS).forEach(m => addMat(m, true));
            if (window.GLOBAL_DEBRIS_MATS) Object.values(window.GLOBAL_DEBRIS_MATS).forEach(m => addMat(m, true));
            if (window.GLOBAL_BIOME_DECOR_ASSETS) {
                window.GLOBAL_BIOME_DECOR_ASSETS.forEach(a => { if (a && a.mat) addMat(a.mat, true, a.geo); });
            }
            if (window.GLOBAL_BIOME_DECAL_MATS) {
                window.GLOBAL_BIOME_DECAL_MATS.forEach(m => addMat(m, true, window.GLOBAL_BIOME_DECAL_BASE_GEO));
            }
            if (window.GLOBAL_BIOME_FOLIAGE_MATS) {
                window.GLOBAL_BIOME_FOLIAGE_MATS.forEach(m => addMat(m, true, window.GLOBAL_BIOME_FOLIAGE_BASE_GEO));
            }
            if (window.GLOBAL_PIT_PAD_ASSETS) {
                Object.values(window.GLOBAL_PIT_PAD_ASSETS).forEach(a => { if (a && a.mat) addMat(a.mat, true, a.geo); });
            }
            if (window.GLOBAL_PIT_ACCENT_ASSETS) {
                Object.values(window.GLOBAL_PIT_ACCENT_ASSETS).forEach(a => { if (a && a.mat) addMat(a.mat, true, a.geo); });
            }
            if (seen.size > 0) this.renderer.compile(warmScene, warmCam);
            for (let i = 0; i < tempInstanced.length; i++) tempInstanced[i].dispose();
        } catch (e) {}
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
        this.treeSilhouettePass = null;
        this.bloomPass = null;
        this.ultraPostPass = null;
    },
    ensureComposer() {
        if (this.composer || !this.renderer || !this.scene || !this.camera || AppSettings.isLow || AppSettings.useMobileLimits) return;
        const renderScene = new THREE.RenderPass(this.scene, this.camera);
        const bSpec = this.getBloomSpec(this.currentThemeIndex);
        const pr = AppSettings.getTargetPixelRatio();
        const bloomDiv = AppSettings.bloomDivisor || 2;
        const bw = Math.max(1, Math.floor((this.width * pr) / bloomDiv));
        const bh = Math.max(1, Math.floor((this.height * pr) / bloomDiv));
        this.bloomPass = new THREE.UnrealBloomPass(new THREE.Vector2(bw, bh), bSpec.strength, bSpec.radius, bSpec.threshold);
        this.composer = new THREE.EffectComposer(this.renderer);
        this.composer._pixelRatio = pr;
        this.composer.addPass(renderScene);
        this.treeSilhouettePass = {
            enabled: true,
            needsSwap: false,
            clear: false,
            renderToScreen: false,
            setSize: () => {},
            render: (renderer, writeBuffer, readBuffer) => {
                this.renderTreeOcclusionSilhouettes(readBuffer);
            }
        };
        this.composer.addPass(this.treeSilhouettePass);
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
        if (!AppSettings.isUltraPC && ambGeo.attributes && ambGeo.attributes.position) {
            ambGeo.setDrawRange(0, Math.min(ambGeo.attributes.position.count, isTouchDevice ? 44 : 72));
        }
        this.ambientGpuSystem.visible = !AppSettings.isLow && this.currentThemeIndex !== 2 && !(this.isCorrupted && !this.isBossFloor && this.corruptedType === 'darkness');
        this.scene.add(this.ambientGpuSystem);
    },
    initGroundGlowPool() {
        if (this.groundGlowMesh || !this.scene) return;
        const maxGlows = 84;
        if (!window.GLOBAL_GROUND_GLOW_GEO) {
            const g = new THREE.PlaneGeometry(2, 2);
            g.rotateX(-Math.PI / 2);
            g.boundingSphere = window.GLOBAL_GIANT_SPHERE;
            g._isGlobalCached = true;
            window.GLOBAL_GROUND_GLOW_GEO = g;
        }
        if (!window.GLOBAL_GROUND_GLOW_MAT) {
            const m = new THREE.MeshBasicMaterial({
                map: GLOW_TEX,
                color: 0xffffff,
                transparent: true,
                opacity: 0.72,
                blending: THREE.AdditiveBlending,
                depthWrite: false,
                fog: false
            });
            m._isGlobalCached = true;
            window.GLOBAL_GROUND_GLOW_MAT = m;
        }
        const im = new THREE.InstancedMesh(window.GLOBAL_GROUND_GLOW_GEO, window.GLOBAL_GROUND_GLOW_MAT, maxGlows);
        im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(maxGlows * 3), 3);
        im.instanceColor.setUsage(THREE.DynamicDrawUsage);
        im.frustumCulled = false;
        im.renderOrder = -3;
        im.count = 0;
        const zeroMat = new THREE.Matrix4().makeScale(0, 0, 0);
        const black = new THREE.Color(0x000000);
        for (let i = 0; i < maxGlows; i++) {
            im.setMatrixAt(i, zeroMat);
            im.setColorAt(i, black);
        }
        this.scene.add(im);
        this.groundGlowMesh = im;
        this._groundGlowMax = maxGlows;
        this._glowFlashes = Array.from({ length: 32 }, () => ({ active: false, x: 0, z: 0, r: 0, hex: 0xffffff, intensity: 0, life: 0, maxLife: 0.2 }));
        this._glowFlashIdx = 0;
        this._glowDummy = new THREE.Object3D();
        this._glowColor = new THREE.Color();
    },
    initProjectileStreakBatch() {
        if (this.projectileStreakMesh || !this.scene) return;
        const maxStreaks = 160;
        if (!window.GLOBAL_STREAK_GEO) {
            const sg = new THREE.PlaneGeometry(1, 1);
            sg.rotateX(-Math.PI / 2);
            sg.translate(-0.5, 0, 0);
            sg.boundingSphere = window.GLOBAL_GIANT_SPHERE;
            sg._isGlobalCached = true;
            window.GLOBAL_STREAK_GEO = sg;
        }
        if (!window.GLOBAL_STREAK_INST_MAT) {
            const sTex = (typeof PcUltraGraphics !== 'undefined' && PcUltraGraphics.getStreakTexture) ? PcUltraGraphics.getStreakTexture() : GLOW_TEX;
            const sm = new THREE.MeshBasicMaterial({
                map: sTex,
                color: 0xffffff,
                transparent: true,
                opacity: 1.0,
                blending: THREE.AdditiveBlending,
                depthWrite: false,
                side: THREE.DoubleSide,
                fog: false
            });
            sm._isGlobalCached = true;
            window.GLOBAL_STREAK_INST_MAT = sm;
        }
        const im = new THREE.InstancedMesh(window.GLOBAL_STREAK_GEO, window.GLOBAL_STREAK_INST_MAT, maxStreaks);
        im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(maxStreaks * 3), 3);
        im.instanceColor.setUsage(THREE.DynamicDrawUsage);
        im.frustumCulled = false;
        im.renderOrder = 3;
        im.count = 0;
        const zeroMat = new THREE.Matrix4().makeScale(0, 0, 0);
        const black = new THREE.Color(0x000000);
        for (let i = 0; i < maxStreaks; i++) {
            im.setMatrixAt(i, zeroMat);
            im.setColorAt(i, black);
        }
        this.scene.add(im);
        this.projectileStreakMesh = im;
        this._streakMax = maxStreaks;
        this._streakDummy = new THREE.Object3D();
        this._streakColor = new THREE.Color();
    },
    syncProjectileStreaks() {
        const im = this.projectileStreakMesh;
        if (!im || !this.projectiles) return;
        const cap = AppSettings.isLow ? 36 : (AppSettings.isBalanced ? 96 : this._streakMax);
        const dummy = this._streakDummy;
        const col = this._streakColor;
        const list = this.activeProjectiles || this.projectiles;
        let idx = 0;
        for (let i = 0, len = list.length; i < len && idx < cap; i++) {
            const p = list[i];
            if (!p || !p.active || !p._streakVisible) continue;
            dummy.position.set(p.x, 14.5, p.y);
            dummy.rotation.set(0, -p.angle, 0);
            dummy.scale.set(p._streakCurLen || 24, 1, p._streakWid || 8);
            dummy.updateMatrix();
            im.setMatrixAt(idx, dummy.matrix);
            col.setHex(p._streakColorHex || 0xffffff).multiplyScalar(p._streakCurAlpha || 0.6);
            im.setColorAt(idx, col);
            idx++;
        }
        im.count = idx;
        if (idx > 0) {
            if (im.instanceMatrix.updateRange) {
                im.instanceMatrix.updateRange.offset = 0;
                im.instanceMatrix.updateRange.count = idx * 16;
            }
            im.instanceMatrix.needsUpdate = true;
            if (im.instanceColor) {
                if (im.instanceColor.updateRange) {
                    im.instanceColor.updateRange.offset = 0;
                    im.instanceColor.updateRange.count = idx * 3;
                }
                im.instanceColor.needsUpdate = true;
            }
        }
    },
    initProjectileGlowBatch() {
        if (this.projectileGlowMesh || !this.scene) return;
        const maxGlows = 300;
        if (!window.GLOBAL_TELEGRAPH_GEO) {
            window.GLOBAL_TELEGRAPH_GEO = new THREE.PlaneGeometry(1, 1);
            window.GLOBAL_TELEGRAPH_GEO.rotateX(-Math.PI / 2);
            window.GLOBAL_TELEGRAPH_GEO._isGlobalCached = true;
        }
        if (!window.GLOBAL_PROJ_GLOW_MAT) {
            const pm = new THREE.MeshBasicMaterial({
                map: GLOW_TEX,
                color: 0xffffff,
                transparent: true,
                opacity: 1.0,
                blending: THREE.AdditiveBlending,
                depthWrite: false,
                fog: false
            });
            pm._isGlobalCached = true;
            if (typeof SharedMatSet !== 'undefined') SharedMatSet.add(pm);
            window.GLOBAL_PROJ_GLOW_MAT = pm;
        }
        const im = new THREE.InstancedMesh(window.GLOBAL_TELEGRAPH_GEO, window.GLOBAL_PROJ_GLOW_MAT, maxGlows);
        im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(maxGlows * 3), 3);
        im.instanceColor.setUsage(THREE.DynamicDrawUsage);
        im.frustumCulled = false;
        im.renderOrder = 2;
        im.count = 0;
        const zeroMat = new THREE.Matrix4().makeScale(0, 0, 0);
        const black = new THREE.Color(0x000000);
        for (let i = 0; i < maxGlows; i++) {
            im.setMatrixAt(i, zeroMat);
            im.setColorAt(i, black);
        }
        this.scene.add(im);
        this.projectileGlowMesh = im;
        this._projGlowMax = maxGlows;
        this._projGlowDummy = new THREE.Object3D();
        this._projGlowColor = new THREE.Color();
    },
    syncProjectileGlows() {
        const im = this.projectileGlowMesh;
        if (!im || !this.projectiles) return;
        const cap = AppSettings.isLow ? 42 : (AppSettings.isBalanced ? 140 : this._projGlowMax);
        const dummy = this._projGlowDummy;
        const col = this._projGlowColor;
        const list = this.activeProjectiles || this.projectiles;
        let idx = 0;
        for (let i = 0, len = list.length; i < len && idx < cap; i++) {
            const p = list[i];
            if (!p || !p.active || !p._glowVisible) continue;
            const sc = p._glowCurScale || 50;
            dummy.position.set(p.x, 1.5, p.y);
            dummy.rotation.set(0, 0, 0);
            dummy.scale.set(sc, 1, sc);
            dummy.updateMatrix();
            im.setMatrixAt(idx, dummy.matrix);
            col.setHex(p._glowColorHex || 0xffffff).multiplyScalar(p._glowCurAlpha || 0.5);
            im.setColorAt(idx, col);
            idx++;
        }
        im.count = idx;
        if (idx > 0) {
            if (im.instanceMatrix.updateRange) {
                im.instanceMatrix.updateRange.offset = 0;
                im.instanceMatrix.updateRange.count = idx * 16;
            }
            im.instanceMatrix.needsUpdate = true;
            if (im.instanceColor) {
                if (im.instanceColor.updateRange) {
                    im.instanceColor.updateRange.offset = 0;
                    im.instanceColor.updateRange.count = idx * 3;
                }
                im.instanceColor.needsUpdate = true;
            }
        }
    },
    clearGroundGlows() {
        if (this._glowFlashes) {
            for (let i = 0; i < this._glowFlashes.length; i++) this._glowFlashes[i].active = false;
        }
        if (this.groundGlowMesh) this.groundGlowMesh.count = 0;
    },
    spawnGroundGlowFlash(x, z, colorHex, intensity, distance, duration = 0.2) {
        if (!this._glowFlashes || !this.groundGlowMesh) return;
        const maxFlashSlots = AppSettings.isLow ? 10 : (AppSettings.isBalanced ? 20 : 32);
        const fl = this._glowFlashes[this._glowFlashIdx % maxFlashSlots];
        this._glowFlashIdx = (this._glowFlashIdx + 1) % maxFlashSlots;
        const noPointFlashes = (AppSettings.targetFlashLights || 0) === 0;
        fl.active = true;
        fl.x = x;
        fl.z = z;
        fl.hex = colorHex || 0xffffff;
        fl.r = Math.max(38, Math.min(245, (distance || 260) * (noPointFlashes ? 0.40 : 0.36)));
        const rawInt = Math.max(0.22, Math.min(0.95, (intensity || 4.0) * 0.085));
        fl.intensity = AppSettings.isUltraPC ? rawInt * 0.58 : (noPointFlashes ? Math.min(1.05, rawInt * 1.12) : rawInt);
        fl.life = Math.max(0.08, duration || 0.2);
        fl.maxLife = fl.life;
    },
    updateGroundGlows(dt) {
        const im = this.groundGlowMesh;
        if (!im) return;
        const isDarkness = !!(this.isCorrupted && !this.isBossFloor && this.corruptedType === 'darkness');
        const cap = AppSettings.isLow ? 24 : (AppSettings.isBalanced ? 52 : this._groundGlowMax);
        const dummy = this._glowDummy;
        const col = this._glowColor;
        const t = this.playTime || 0;
        let idx = 0;

        const pushGlow = (x, z, radius, hex, brightness) => {
            if (idx >= cap || brightness <= 0.015 || radius <= 1) return;
            dummy.position.set(x, 0.34 + idx * 0.002, z);
            dummy.rotation.set(0, 0, 0);
            dummy.scale.set(radius, 1, radius);
            dummy.updateMatrix();
            im.setMatrixAt(idx, dummy.matrix);
            col.setHex(hex).multiplyScalar(brightness);
            im.setColorAt(idx, col);
            idx++;
        };

        // 1. Flash dinamici a terra (sostituiscono le PointLight su mobile Performance/Bilanciato a costo 1/20!)
        if (this._glowFlashes) {
            for (let i = 0; i < this._glowFlashes.length; i++) {
                const fl = this._glowFlashes[i];
                if (!fl.active) continue;
                fl.life -= dt;
                if (fl.life <= 0) {
                    fl.active = false;
                    continue;
                }
                const ratio = fl.life / fl.maxLife;
                const fade = ratio * ratio;
                const expand = 1.0 + (1.0 - ratio) * 0.28;
                pushGlow(fl.x, fl.z, fl.r * expand, fl.hex, fl.intensity * fade);
            }
        }

        // 2. Luci morbide persistenti sotto Player, Totem, Essenze, Boss/Mega Elite e Portali
        if (this.state === 'PLAYING' || this.state === 'WARPING_IN' || this.state === 'WARPING_OUT') {
            const p = this.player;
            if (p && !p.dead) {
                const pHex = this.ultimateActive
                    ? 0xffd84a
                    : (p.essence && ESSENCE_COLORS[p.essence] ? ESSENCE_COLORS[p.essence] : 0xffbe55);
                const pBright = this.ultimateActive ? 0.44 : (isDarkness ? 0.34 : (AppSettings.isUltraPC ? 0.16 : 0.24));
                const pRad = (this.ultimateActive ? 92 : 64) + Math.sin(t * 4.0) * 5;
                pushGlow(p.x, p.y, pRad, pHex, pBright);
            }

            if (this.totems) {
                for (let i = 0; i < this.totems.length && idx < cap; i++) {
                    const tot = this.totems[i];
                    if (!tot || !tot.active) continue;
                    const tHex = tot.type === 'chroma' ? 0xe879f9 : (ESSENCE_COLORS[tot.type] || 0xff4422);
                    const pulse = 0.85 + 0.25 * Math.sin(t * 5.2 + (tot._seed || i));
                    const isBig = (tot.tier === 'mega' || tot.type === 'chroma' || tot.isBiomeResonant);
                    const rad = (isBig ? 128 : 92) * (tot.waveActive ? 1.18 : 1.0);
                    pushGlow(tot.x, tot.y, rad, tHex, (isBig ? 0.42 : 0.28) * pulse);
                }
            }

            if (!AppSettings.isLow && this.essences) {
                for (let i = 0; i < this.essences.length && idx < cap; i++) {
                    const es = this.essences[i];
                    if (!es || !es.active) continue;
                    const eHex = es.type === 'chroma' ? 0xf5d0fe : (ESSENCE_COLORS[es.type] || 0x38bdf8);
                    const pulse = 0.85 + 0.18 * Math.sin(t * 4.5 + i);
                    pushGlow(es.x, es.y, 42, eHex, (AppSettings.isUltraPC ? 0.22 : 0.32) * pulse);
                }
            }

            if (this.extraLivesDrops) {
                for (let i = 0; i < this.extraLivesDrops.length && idx < cap; i++) {
                    const lv = this.extraLivesDrops[i];
                    if (!lv || !lv.active) continue;
                    pushGlow(lv.x, lv.y, 50, 0x4ade80, 0.36 + 0.10 * Math.sin(t * 5.0));
                }
            }

            if (this.enemies) {
                for (let i = 0; i < this.enemies.length && idx < cap; i++) {
                    const e = this.enemies[i];
                    if (!e || e.dead || !e.mesh || !e.mesh.visible) continue;
                    if (e.isBoss) {
                        const bHex = e.bossElement === 'blue' ? 0x00ccff : (e.bossElement === 'green' ? 0x22ff55 : 0xff4411);
                        pushGlow(e.x, e.y, 138 + Math.sin(t * 3.8) * 10, bHex, 0.38);
                    } else if (e.isMegaElite) {
                        pushGlow(e.x, e.y, 82 + Math.sin(t * 4.6 + i) * 6, 0xff2266, 0.30);
                    } else if (e.isGolden) {
                        pushGlow(e.x, e.y, 56, 0xffd700, 0.32);
                    }
                }
            }

            if (this.portals && !AppSettings.isLow) {
                for (let i = 0; i < this.portals.length && idx < cap; i++) {
                    const pt = this.portals[i];
                    if (!pt) continue;
                    pushGlow(pt.x, pt.y, 92 + Math.sin(t * 3.0 + i) * 8, pt.colorHex || 0xa855f7, 0.28);
                }
            }
        }

        im.count = idx;
        if (idx > 0) {
            if (im.instanceMatrix.updateRange) {
                im.instanceMatrix.updateRange.offset = 0;
                im.instanceMatrix.updateRange.count = idx * 16;
            }
            im.instanceMatrix.needsUpdate = true;
            if (im.instanceColor) {
                if (im.instanceColor.updateRange) {
                    im.instanceColor.updateRange.offset = 0;
                    im.instanceColor.updateRange.count = idx * 3;
                }
                im.instanceColor.needsUpdate = true;
            }
        }
    },
    syncFlashLights() {
        if (!this.scene) return;
        if (!this.flashLights) this.flashLights = [];
        const targetCount = (AppSettings.isLow || AppSettings.useMobileLimits) ? 0 : (AppSettings.targetFlashLights || 0);
        while (this.flashLights.length < targetCount) {
            let l = new THREE.PointLight(0xffffff, 0, 400, 2.0);
            this.scene.add(l);
            this.flashLights.push({ light: l, life: 0, maxLife: 0 });
        }
        while (this.flashLights.length > targetCount) {
            let removed = this.flashLights.pop();
            if (removed && removed.light) {
                removed.light.intensity = 0;
                if (removed.light.parent === this.scene) this.scene.remove(removed.light);
            }
        }
    },
    ensureFlashLights() {
        this.syncFlashLights();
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

        const all = this._particleBatchArr || (this._particleBatchArr = [bAddGlow, bAddNova, bNorm]);
        all[0] = bAddGlow; all[1] = bAddNova; all[2] = bNorm;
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
        this.initDebrisPool(maxDynamicDebris, !AppSettings.useMobileLimits && !AppSettings.isLow);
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
        this.totems = Array.from({length: 9}, () => new Totem());
        this.totemTetherMeshes = Array.from({length: 10}, () => {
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
    spawnWindWave(wx, wy, maxRadius = 460, duration = 0.95, strength = 2.65) {
        if (!this.windWaveRings) this.windWaveRings = [];
        if (!this._windWavePool) this._windWavePool = [];
        if (this.windWaveRings.length >= 6) {
            this._windWavePool.push(this.windWaveRings.shift());
        }
        const wave = this._windWavePool.pop() || { x: 0, y: 0, radius: 0, maxRadius: 460, elapsed: 0, duration: 0.95, strength: 2.65 };
        wave.x = wx;
        wave.y = wy;
        wave.radius = 20;
        wave.maxRadius = maxRadius;
        wave.elapsed = 0;
        wave.duration = Math.max(0.15, duration);
        wave.strength = strength;
        this.windWaveRings.push(wave);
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
        // Fake Dynamic Ground Glow: sempre attivo (1 sola draw call instanziata) per illuminare il terreno anche su Mobile Performance/Bilanciato!
        this.spawnGroundGlowFlash(x, z, colorHex, intensity, distance, duration);
        if (AppSettings.useMobileLimits || AppSettings.isLow || !this.flashLights || this.flashLights.length === 0) return;
        const activeCap = AppSettings.targetFlashLights || 0;
        if (activeCap <= 0) return;
        const poolCount = Math.min(this.flashLights.length, activeCap);
        let fl = this.flashLights[this._flashLightIdx % poolCount];
        this._flashLightIdx = (this._flashLightIdx + 1) % poolCount;
        fl.light.color.setHex(colorHex);
        fl.light.intensity = intensity;
        fl.baseIntensity = intensity;
        fl.light.distance = distance;
        fl.light.position.set(x, 15, z);
        fl.life = duration; fl.maxLife = Math.max(0.01, duration);
    },

  spawnDecal(x, z, type, scaleMult = 1.0) {
        if (!this.bloodMesh || type === 'frost') return;
        let dummy = this._dummyFog;
        dummy.position.set(x, 0.16 + (this.bloodIdx * 0.0012), z);

        let baseScale;
        if (type === 'blood' || type === 'poison') baseScale = MathUtils.randomRange(1.25, 2.55);
        else if (type === 'crack') baseScale = MathUtils.randomRange(3.4, 5.6);
        else baseScale = MathUtils.randomRange(3.0, 5.0);
        let s = baseScale * (scaleMult || 1.0);
        dummy.scale.set(s, 1, s);
        dummy.rotation.set(0, Math.random() * Math.PI * 2, 0);

        dummy.updateMatrix();

        this.bloodMesh.setMatrixAt(this.bloodIdx, dummy.matrix);

        if (!Game._reusableDecalColor) Game._reusableDecalColor = new THREE.Color();
        let hex = 0x520408;
        let cellU = 0.0, cellV = 0.5;
        if (type === 'poison') {
            hex = 0x164a12; cellU = 0.0; cellV = 0.5;
        } else if (type === 'scorch') {
            hex = 0x140d0a; cellU = 0.5; cellV = 0.5;
        } else if (type === 'crack') {
            hex = 0x101318; cellU = 0.5; cellV = 0.0;
        }
        Game._reusableDecalColor.setHex(hex);
        this.bloodMesh.setColorAt(this.bloodIdx, Game._reusableDecalColor);

        const cellAttr = this.bloodMesh.geometry && this.bloodMesh.geometry.attributes && this.bloodMesh.geometry.attributes.aScarCell;
        if (cellAttr) {
            cellAttr.setXY(this.bloodIdx, cellU, cellV);
            cellAttr.needsUpdate = true;
        }

        this.bloodMesh.instanceMatrix.needsUpdate = true;
        this.bloodMesh.instanceColor.needsUpdate = true;
        this.bloodIdx = (this.bloodIdx + 1) % this.maxBlood;
    },
    _acquirePooledItem(pool, cursorKey) {
        const len = pool.length;
        let idx = this[cursorKey] || 0;
        let oldest = null;
        let minLife = Infinity;
        for (let i = 0; i < len; i++) {
            const item = pool[idx];
            idx = (idx + 1) % len;
            if (!item.active) {
                this[cursorKey] = idx;
                return item;
            }
            const l = (item.life !== undefined) ? item.life : Infinity;
            if (l < minLife) {
                minLife = l;
                oldest = item;
            }
        }
        const fallback = oldest || pool[idx];
        this[cursorKey] = (idx + 1) % len;
        return fallback;
    },
    getCoin() { return this._acquirePooledItem(this.coinDrops, '_coinIdx'); },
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
        if(!this._dummyProj) this._dummyProj = { spawn: () => {}, group: {visible: false}, mesh: { scale: { setScalar() {}, set() {} }, updateMatrix() {} }, active: false };
        return this._dummyProj;
    },
    getFloatingText() { return this._acquirePooledItem(this.floatingTexts, '_textIdx'); },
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
    getEssence() { return this._acquirePooledItem(this.essences, '_essenceIdx'); },
    getExtraLife() { return this._acquirePooledItem(this.extraLivesDrops, '_extraLifeIdx'); },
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
        const summonerBonusMax = (this.isCorrupted && this.corruptedType === 'unstable') ? 3 : 0;
        const maxTotems = Math.min(this.totems.length, 2 + ((this.player && this.player.modifiers && this.player.modifiers.bonusMaxTotems) || 0) + summonerBonusMax);
        const live = [];
        const liveEph = [];
        for (let i = 0; i < this.totems.length; i++) {
            const t = this.totems[i];
            if (t.active && (t.state === 'rising' || t.state === 'active')) {
                if (t.ephemeral) liveEph.push(t);
                else live.push(t);
            }
        }
        if (!isEphemeral && live.length >= maxTotems) {
            live.sort((a, b) => a.spawnTime - b.spawnTime);
            const excess = live.length - maxTotems + 1;
            for (let i = 0; i < excess; i++) {
                live[i].startSink();
            }
        } else if (isEphemeral && liveEph.length >= 2) {
            liveEph.sort((a, b) => a.spawnTime - b.spawnTime);
            const excess = liveEph.length - 1;
            for (let i = 0; i < excess; i++) {
                liveEph[i].startSink();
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
        const rad = Math.round(179 * ((pl.modifiers && pl.modifiers.totemRadiusMult) || 1.0));
        const radSq = rad * rad;
        const colHex = ESSENCE_COLORS[type] || 0xff4422;
        const summonerMult = (this.isCorrupted && this.corruptedType === 'unstable') ? 1.80 : 1.0;
        const avgDmg = ((pl.stats.minDmg + pl.stats.maxDmg) * 0.5) * pl.modifiers.dmgMult * ((pl.modifiers && pl.modifiers.totemDmgMult) || 1.0) * summonerMult;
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
                        e.takeDamage(avgDmg * 0.85, pl, false, false, 'totem_red');
                        if (!e.burnInstances) e.burnInstances = [];
                        e.burnInstances.push({ dps: avgDmg * 0.32, timer: 3.0 });
                    }
                } else if (type === 'blue') {
                    e.slowedTimer = Math.max(e.slowedTimer || 0, 2.4);
                    e.slowMult = Math.min(e.slowMult !== undefined ? e.slowMult : 1.0, 0.60);
                    e.slowType = 'blue';
                    if (!e.isPursuer) e.takeDamage(avgDmg * 0.35, pl, false, false, 'totem_blue');
                } else if (type === 'green') {
                    if (!e.isPursuer) {
                        e.takeDamage(avgDmg * 0.32, pl, false, false, 'totem_green');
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
        const stackCount = (typeof pl.getTotemBonusStackCount === 'function') ? pl.getTotemBonusStackCount() : standingCount;
        const triadMult = (pl.modifiers && pl.modifiers.totemSovereignty && standingCount >= 2) ? 1.25 : 1.0;
        const activeTotemMult = (pl.modifiers && pl.modifiers.totemActiveBonus) ? (1.0 + stackCount * pl.modifiers.totemActiveBonus) : 1.0;
        const monolithMult = (pl.modifiers && pl.modifiers.monolithTether && stackCount > 0) ? (1.0 + stackCount * 0.12) : 1.0;
        const summonerMult = (this.isCorrupted && this.corruptedType === 'unstable') ? 1.80 : 1.0;
        const avgDmg = ((pl.stats.minDmg + pl.stats.maxDmg) * 0.5) * pl.modifiers.dmgMult * ((pl.modifiers && pl.modifiers.totemDmgMult) || 1.0) * triadMult * activeTotemMult * monolithMult * summonerMult;
        const tickDmg = avgDmg * 0.65 * 0.25;
        if (!this._tetherHitCounts) this._tetherHitCounts = new Map();
        this._tetherHitCounts.clear();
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
                    const prevHits = this._tetherHitCounts.get(e.id) || 0;
                    this._tetherHitCounts.set(e.id, prevHits + 1);
                    const hitDmgScale = prevHits === 0 ? 1.0 : (prevHits === 1 ? 0.40 : 0.0);
                    const tetherKind = (a.type === b.type && a.type !== 'chroma') ? ('totem_' + a.type) : 'totem_chroma';
                    if (!e.isPursuer && hitDmgScale > 0) e.takeDamage(tickDmg * hitDmgScale, pl, false, false, tetherKind);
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
                    if (prevHits === 0 && (a.type === 'green' || b.type === 'green' || a.type === 'chroma' || b.type === 'chroma') && !e.isPursuer && pl.stats.hp < pl.stats.maxHp) {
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
        return baseScale * healBonus;
    },
    addCombo(amount = 1) {
        let oldCombo = this.combo;
        this.combo += amount * (this.player ? this.player.modifiers.comboStep : 1);
        let baseMaxCombo = (this.player && this.player.modifiers.flowMastery) ? 200 : 100;
        let maxCombo = (this.isCorrupted && this.corruptedType === 'combo') ? 300 : baseMaxCombo;
        this.combo = Math.min(this.combo, maxCombo);
        if (this.matchStats && this.combo > (this.matchStats.maxCombo || 0)) {
            this.matchStats.maxCombo = this.combo;
        }
        this.comboMaxTime = 5.0 + (this.player ? this.player.modifiers.comboDecayAdd : 0);

        this.comboTimer = this.comboMaxTime;

        if (this.isCorrupted && this.corruptedType === 'critical_mass') {
            this.addTrauma(0.15 + (this.combo * 0.005));
        }

        if (UI.triggerComboAnim) UI.triggerComboAnim(this.combo);

        const thresholds = this._comboThresholds || (this._comboThresholds = [
            { hit: 25,  text: getText('combat.comboThresholds.25',  null, "CARNAGE!"),      color: "#ffaa00" },
            { hit: 50,  text: getText('combat.comboThresholds.50',  null, "UNSTOPPABLE!"),  color: "#ff3300" },
            { hit: 75,  text: getText('combat.comboThresholds.75',  null, "GODLIKE!"),      color: "#aa00ff" },
            { hit: 100, text: getText('combat.comboThresholds.100', null, "ULTRA KILL!"),   color: "#00DDFF" },
            { hit: 200, text: getText('combat.comboThresholds.200', null, "APOCALYPSE!"),   color: "#ff00ff" },
            { hit: 300, text: getText('combat.comboThresholds.300', null, "TRANSCENDENT!"), color: "#ffffff" }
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
            const prevCharge = this.ultimateCharge || 0;
            if (SkinSystem.selectedId === 'astral_arcanist') amount *= 1.15;
            if (this.player && this.player.modifiers && this.player.modifiers.ultChargeBonus) {
                amount *= (1.0 + this.player.modifiers.ultChargeBonus);
            }
            this.ultimateCharge = Math.min(100, this.ultimateCharge + amount);
            if (prevCharge < 100 && this.ultimateCharge >= 100 && typeof TutorialSystem !== 'undefined') {
                TutorialSystem.onEvent('ultimate_ready');
            }
        }
    },

   activateUltimate() {
        if (this.state !== 'PLAYING' || !this.player || this.player.dead) return;
        if (this.ultimateCharge >= 100 && !this.ultimateActive) {
            this.ultimateCharge = 0; this.ultimateActive = true;
            const baseUltDur = (10.0 + this.player.modifiers.ascensionDurationAdd) * this.player.modifiers.ultDurationPenalty;
            this.ultimateTimer = baseUltDur;
            this._ultMaxDur = baseUltDur;
            this._ultBonusAdded = 0;
            this.player.modifiers.ultKillCount = 0;
            this.player.modifiers.ultBossCritCount = 0;
            if (typeof TutorialSystem !== 'undefined') TutorialSystem.onEvent('ultimate_used');
            this.addTrauma(1.2); this.hitStop = 0.3; AudioEngine.playUltimate();
            Haptics.onUltimate();
            if (!SharedMat.spritePurple) {
                SharedMat.spritePurple = new THREE.SpriteMaterial({color: 0xa855f7, map: GLOW_TEX, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, alphaTest: 0.02});
                if (typeof SharedMatSet !== 'undefined') SharedMatSet.add(SharedMat.spritePurple);
            }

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
        } else if (!this.ultimateActive && typeof UI !== 'undefined' && UI.triggerPulseClass && UI.els && UI.els.btnUlt) {
            UI.triggerPulseClass(UI.els.btnUlt, 'anim-skill-blocked');
        }
    },

    extendUltimate(sec) {
        if (!this.ultimateActive || sec <= 0) return false;
        const maxExt = 5.0;
        const used = this._ultBonusAdded || 0;
        if (used >= maxExt) return false;
        const add = Math.min(sec, maxExt - used);
        if (add <= 0.001) return false;
        this._ultBonusAdded = used + add;
        this.ultimateTimer += add;
        this._ultMaxDur = Math.max(this._ultMaxDur || 10.0, this.ultimateTimer);
        if (this.player && this.getFloatingText) {
            const capped = (this._ultBonusAdded >= maxExt - 0.001);
            const lbl = capped
                ? getText('combat.ascensionExtendMax', { sec: add.toFixed(1) }, `+${add.toFixed(1)}s ASCENSIONE (MAX)`)
                : getText('combat.ascensionExtend', { sec: add.toFixed(1) }, `+${add.toFixed(1)}s ASCENSIONE!`);
            this.getFloatingText().spawn(this.player.x, this.player.y + 30, lbl, '#00DDFF', 24, true);
        }
        return true;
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
        this.camera.far = AppSettings.isLow ? 1950 : (AppSettings.isBalanced ? 2400 : 3000);
        this.camera.aspect = this.width / this.height; this.camera.updateProjectionMatrix();

        let dpr = AppSettings.getTargetUiDpr();
        this.uiCanvas.width = Math.floor(this.width * dpr);
        this.uiCanvas.height = Math.floor(this.height * dpr);
        if (this.uiCtx) {
            this.uiCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
            this.uiCtx.imageSmoothingEnabled = false;
        }
        if (this.resizeHudFxCanvas) this.resizeHudFxCanvas();

        if (this.composer) {
            this.composer._pixelRatio = pr;
            this.composer.setSize(this.width, this.height);
        }
        if (this.bloomPass) {
            const bloomDiv = AppSettings.bloomDivisor || 2;
            const bw = Math.max(1, Math.floor((this.width * pr) / bloomDiv));
            const bh = Math.max(1, Math.floor((this.height * pr) / bloomDiv));
            if (!this.bloomPass.resolution || this.bloomPass.resolution.x !== bw || this.bloomPass.resolution.y !== bh) {
                this.bloomPass.setSize(bw, bh);
            }
        }
        if (this.ultraPostPass && this.ultraPostPass.uniforms && this.ultraPostPass.uniforms.uResolution) {
            this.ultraPostPass.uniforms.uResolution.value.set(Math.max(1, Math.floor(this.width * pr)), Math.max(1, Math.floor(this.height * pr)));
        }
        if (this.ambientGpuMat && this.ambientGpuMat.uniforms && this.ambientGpuMat.uniforms.uSizeScale) {
            this.ambientGpuMat.uniforms.uSizeScale.value = 1950.0 * pr;
        }
        if (this.snowMat && this.snowMat.uniforms && this.snowMat.uniforms.uSizeScale) {
            this.snowMat.uniforms.uSizeScale.value = (AppSettings.useMobileLimits ? 1650.0 : (AppSettings.isMega ? 1900.0 : 2100.0)) * pr;
        }
        if (this.scene && this.scene.fog && !(this.isCorrupted && this.corruptedType === 'darkness')) {
            if (this.state === 'PLAYING' || this.state === 'WARPING_IN' || this.state === 'WARPING_OUT') {
                const camScale = Math.max(0.62, this.getMobileAspectScale());
                const camDist = (isTouchDevice ? 1150 : 750) * camScale;
                this.scene.fog.near = camDist - (this.currentThemeIndex === 2 ? 115 : (this.currentThemeIndex === 1 ? 90 : 100));
                this.scene.fog.far = camDist + (this.currentThemeIndex === 2 ? 440 : 480);
            } else {
                let fScale = Math.max(1.05, this.getMobileAspectScale());
                this.scene.fog.near = 700 * fScale;
                this.scene.fog.far = 1850 * fScale;
            }
        }
        if (this._hudDustTargets) this._hudDustTargets.dirty = true;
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
        const f = Math.max(1, this.floor || 1);
        const countAlive = (t) => {
            let c = 0;
            for (let i = 0; i < this.enemies.length; i++) {
                if (!this.enemies[i].dead && this.enemies[i].type === t) c++;
            }
            return c;
        };

        // Curva lunga e progressiva: al massimo 1 nuovo nemico per piano fino al Piano 13+, con peso d'ingresso morbido
        const ramp = (unlockF, baseW, maxW, span = 4) => {
            if (f < unlockF) return 0;
            const k = Math.min(1, (f - unlockF) / Math.max(1, span));
            return baseW + (maxW - baseW) * k;
        };
        const decay = (startW, endW, span = 12) => {
            const k = Math.min(1, (f - 1) / Math.max(1, span));
            return startW + (endW - startW) * k;
        };

        const weights = [
            ['goblin',          decay(42, 13, 13)],
            ['orc',             decay(34, 13, 13)],
            ['skeleton_archer', decay(24, 12, 13)],
            ['slime',           ramp(2, 16, 11, 5)],
            ['roller',          ramp(3, 11, 10, 5)],
            ['leaper',          ramp(4, 11, 10, 5)],
            ['mage',            ramp(6, 11, 11, 4)],
            ['ring_walker',     ramp(7,  9, 10, 4)],
            ['golem',           ramp(8,  8,  9, 4)],
            ['trapper',         ramp(9,  8,  8, 4)],
            ['pyromancer',      ramp(11, 8,  9, 4)],
            ['dark_prophet',    ramp(12, 5,  6, 4)],
            ['fire_demon',      ramp(13, 7,  9, 4)]
        ];

        let totalW = 0;
        for (let i = 0; i < weights.length; i++) totalW += weights[i][1];
        let roll = Math.random() * totalW;
        let type = 'goblin';
        for (let i = 0; i < weights.length; i++) {
            roll -= weights[i][1];
            if (roll <= 0) {
                type = weights[i][0];
                break;
            }
        }

        const maxWalkers = Math.min(3, 1 + Math.floor(Math.max(0, f - 7) / 4));
        const maxGolems = Math.min(3, 1 + Math.floor(Math.max(0, f - 8) / 4));
        const maxTrappers = f >= 13 ? 2 : 1;
        const maxDemons = Math.min(2, 1 + Math.floor(Math.max(0, f - 13) / 4));
        const maxFloorProphets = Math.min(3, 1 + Math.floor(Math.max(0, f - 12) / 4));

        if (type === 'ring_walker' && countAlive('ring_walker') >= maxWalkers) type = 'skeleton_archer';
        else if (type === 'golem' && countAlive('golem') >= maxGolems) type = 'orc';
        else if (type === 'trapper' && countAlive('trapper') >= maxTrappers) type = 'mage';
        else if (type === 'fire_demon' && countAlive('fire_demon') >= maxDemons) type = 'pyromancer';
        else if (type === 'dark_prophet') {
            if (this.floorProphets >= maxFloorProphets || countAlive('dark_prophet') >= 2) {
                type = 'mage';
            } else {
                this.floorProphets++;
            }
        }

        let enemy = this.getEnemy(type);
        if (!enemy) return false;
        enemy.spawn(x, y, type, difficulty);
        this.enemies.push(enemy);
        this.enemyGrid.insert(enemy);
        return true;
    },
    isPointOffScreen(x, y, margin = 44) {
        if (!this.camera || !this.width || !this.height) {
            if (!this.player) return true;
            const dx = x - this.player.x;
            const dy = y - this.player.y;
            return (dx * dx + dy * dy) >= (420 * 420);
        }
        const pos = this.toScreenPosition(x, 20, y);
        return (pos.z < -1 || pos.z > 1 || pos.x < -margin || pos.x > this.width + margin || pos.y < -margin || pos.y > this.height + margin);
    },
    spawnEnemy() {
        let pos = this.map.getRandomFloorTile(); let attempts = 0;
        let minTileDist = 8;
        const preferOffScreen = !!(typeof TutorialSystem !== 'undefined' && TutorialSystem.enabled && !this.isBossFloor && this.floor === 1);
        if (preferOffScreen) {
            minTileDist = !TutorialSystem.seen.shoot ? 11 : 9.5;
        }
        while (attempts < 55) {
            const wx = pos.x * TILE_SIZE + TILE_SIZE / 2;
            const wy = pos.y * TILE_SIZE + TILE_SIZE / 2;
            const distOk = MathUtils.distance({ x: wx, y: wy }, this.player) >= TILE_SIZE * minTileDist;
            const offOk = !preferOffScreen || this.isPointOffScreen(wx, wy, 44);
            if (distOk && offOk) break;
            pos = this.map.getRandomFloorTile();
            attempts++;
        }
        let prog = this.floorMaxKills > 0 ? (this.floorKills / this.floorMaxKills) : 0;
        let difficulty = this.floor + prog * 0.85;
        return this.spawnSpecificEnemy(pos.x * TILE_SIZE + TILE_SIZE/2, pos.y * TILE_SIZE + TILE_SIZE/2, difficulty);
    },
    getMaxActiveEnemies() {
        const f = Math.max(1, this.floor || 1);
        const startCap = isTouchDevice ? 11 : 15;
        const peakCap = isTouchDevice ? 21 : 31;
        // Curva morbida e graduale dal Piano 1 al Piano 14 (nessun muro iniziale di nemici)
        const t = Math.min(1, (f - 1) / 13);
        const ease = 1 - Math.pow(1 - t, 1.35);
        let cap = Math.round(startCap + (peakCap - startCap) * ease);

        // Densità ulteriormente addolcita ai Piani 1-2 con Tutorial ON
        if (typeof TutorialSystem !== 'undefined' && TutorialSystem.enabled && !this.isBossFloor) {
            if (f === 1) cap = Math.max(8, Math.round(cap * 0.86));
            else if (f === 2) cap = Math.max(10, Math.round(cap * 0.92));
        }
        return cap;
    },
    getFloorSpawnSurplus() {
        return 5;
    },
    spawnEnemies() {
        // Piano 1 ad-hoc con Tutorial ON: parte pulito senza nemici casuali (le ondate guidate arrivano in sequenza)
        if (typeof TutorialSystem !== 'undefined' && TutorialSystem.isGuidedFloor1 && TutorialSystem.isGuidedFloor1() && TutorialSystem.isFloor1SafeIntro()) {
            return;
        }
        let maxActiveEnemies = this.getMaxActiveEnemies();
        let spawnTarget = this.floorMaxKills + this.getFloorSpawnSurplus();
        let initialSpawns = Math.min(maxActiveEnemies, spawnTarget);

        for(let i=0; i<initialSpawns; i++) {
            this.spawnEnemy();
        }
    },
    _findTutorialSpawnPos(minDist, maxDist) {
        if (!this.map || !this.player) return null;
        if (this.camera && typeof this.camera.updateMatrixWorld === 'function') this.camera.updateMatrixWorld();
        const mapMin = TILE_SIZE * 1.6;
        const mapMaxX = (this.map.width - 1.6) * TILE_SIZE;
        const mapMaxY = (this.map.height - 1.6) * TILE_SIZE;
        const baseAng = (typeof this.player.angle === 'number' ? this.player.angle : 0);

        const isValidWalkable = (cx, cy, minEnemyDistSq = 72 * 72) => {
            const gx = Math.floor(cx / TILE_SIZE);
            const gy = Math.floor(cy / TILE_SIZE);
            if (gx < 1 || gx >= this.map.width - 1 || gy < 1 || gy >= this.map.height - 1 || this.map.grid[gx][gy] !== 2) return false;
            if (this.map.isSolid(cx, cy) || this.map.isSolid(cx + 18, cy) || this.map.isSolid(cx - 18, cy) || this.map.isSolid(cx, cy + 18) || this.map.isSolid(cx, cy - 18)) return false;
            for (let j = 0; j < this.enemies.length; j++) {
                const o = this.enemies[j];
                if (o && !o.dead && MathUtils.distanceSq({ x: cx, y: cy }, o) < minEnemyDistSq) return false;
            }
            return true;
        };

        // Pass 1: rigorosamente fuori dalla visuale, vicino al bordo dello schermo così i nemici entrano subito camminando naturalmente
        let bestOffScreen = null;
        let bestOffDistSq = Infinity;
        for (let attempt = 0; attempt < 64; attempt++) {
            const spread = attempt < 22 ? MathUtils.randomRange(-1.45, 1.45) : (Math.random() * Math.PI * 2);
            const ang = baseAng + spread;
            const ringGrow = attempt < 24 ? 0 : (attempt < 44 ? 130 : 280);
            const dist = MathUtils.randomRange(minDist + ringGrow * 0.45, maxDist + ringGrow);
            const cx = Math.max(mapMin, Math.min(mapMaxX, this.player.x + Math.cos(ang) * dist));
            const cy = Math.max(mapMin, Math.min(mapMaxY, this.player.y + Math.sin(ang) * dist));
            const dSq = MathUtils.distanceSq({ x: cx, y: cy }, this.player);
            if (dSq < 280 * 280) continue;
            if (!isValidWalkable(cx, cy)) continue;
            if (!this.isPointOffScreen(cx, cy, 46)) continue;
            if (dSq < bestOffDistSq) {
                bestOffDistSq = dSq;
                bestOffScreen = { x: cx, y: cy };
                // Se già molto vicino al bordo off-screen, usa subito per ingressi reattivi
                if (dSq <= 490 * 490 && attempt >= 10) return bestOffScreen;
            }
        }
        if (bestOffScreen) return bestOffScreen;

        // Pass 2: campiona tile pavimento su tutta la mappa scegliendo il più vicino rigorosamente fuori visuale
        let farthestTile = null;
        let farthestDistSq = -1;
        for (let attempt = 0; attempt < 70; attempt++) {
            const tile = this.map.getRandomFloorTile();
            const cx = tile.x * TILE_SIZE + TILE_SIZE / 2;
            const cy = tile.y * TILE_SIZE + TILE_SIZE / 2;
            const dSq = MathUtils.distanceSq({ x: cx, y: cy }, this.player);
            if (!isValidWalkable(cx, cy, 56 * 56)) continue;
            if (dSq > farthestDistSq) {
                farthestDistSq = dSq;
                farthestTile = { x: cx, y: cy };
            }
            if (dSq >= 260 * 260 && this.isPointOffScreen(cx, cy, 40) && dSq < bestOffDistSq) {
                bestOffDistSq = dSq;
                bestOffScreen = { x: cx, y: cy };
            }
        }
        if (bestOffScreen) return bestOffScreen;
        if (farthestTile) return farthestTile;
        const tile = this.map.getRandomFloorTile();
        return { x: tile.x * TILE_SIZE + TILE_SIZE / 2, y: tile.y * TILE_SIZE + TILE_SIZE / 2 };
    },
    spawnTutorialWave(waveTag, countOverride = null) {
        if (!this.player || this.player.dead || !this.map) return;
        const specs = {
            orcs:            { types: ['orc', 'orc', 'orc'], minD: 350, maxD: 540, hpMult: 1.55, dmgMult: 0.52, spdMult: 0.80, teleScale: 1.25 },
            goblins:         { types: ['goblin', 'goblin', 'goblin'], minD: 340, maxD: 520, hpMult: 1.68, dmgMult: 0.48, spdMult: 0.90, teleScale: 1.42 },
            archers:         { types: ['skeleton_archer', 'skeleton_archer', 'skeleton_archer'], minD: 350, maxD: 540, hpMult: 1.72, dmgMult: 0.48, spdMult: 0.85, teleScale: 1.10, initCd: 0.48 },
            essence_targets: { types: ['orc', 'goblin', 'orc'], minD: 340, maxD: 520, hpMult: 1.45, dmgMult: 0.50, spdMult: 0.82, teleScale: 1.20 },
            totem_group:     { types: ['orc', 'goblin', 'orc', 'goblin'], minD: 350, maxD: 530, hpMult: 1.35, dmgMult: 0.48, spdMult: 0.86, teleScale: 1.20 },
            ult_targets:     { types: ['orc', 'goblin', 'orc', 'goblin', 'skeleton_archer'], minD: 340, maxD: 520, hpMult: 1.0, dmgMult: 0.62, spdMult: 0.92, teleScale: 1.0 }
        };
        const cfg = specs[waveTag];
        if (!cfg) return;
        const count = (typeof countOverride === 'number' && countOverride > 0) ? countOverride : cfg.types.length;
        for (let i = 0; i < count; i++) {
            const type = cfg.types[i % cfg.types.length];
            const pos = this._findTutorialSpawnPos(cfg.minD, cfg.maxD);
            if (!pos) continue;
            const e = this.getEnemy(type);
            if (!e) break;
            e.spawn(pos.x, pos.y, type, 1, true);
            e._tutWaveTag = waveTag;
            e._tutDodgeCredited = false;
            e.stats.maxHp = Math.max(40, Math.floor(e.stats.maxHp * cfg.hpMult));
            e.stats.hp = e.stats.maxHp;
            e.stats.minDmg = Math.max(3, Math.floor(e.stats.minDmg * cfg.dmgMult));
            e.stats.maxDmg = Math.max(5, Math.floor(e.stats.maxDmg * cfg.dmgMult));
            e.baseSpeed *= cfg.spdMult;
            e.speed = e.baseSpeed;
            e.telegraphScale = cfg.teleScale || 1.0;
            e.aggroRange = 2200;
            e.aggroRangeSq = 2200 * 2200;
            if (type === 'skeleton_archer') {
                e.attackRange = 255;
                e.attackRangeSq = 255 * 255;
            }
            if (cfg.initCd !== undefined) e.attackCooldown = cfg.initCd + i * 0.25;
            this.enemies.push(e);
            this.enemyGrid.insert(e);
        }
    },
    nudgeTutorialWaveTowardPlayer(waveTag) {
        if (!this.player || !this.enemies || !waveTag) return;
        for (let i = 0; i < this.enemies.length; i++) {
            const e = this.enemies[i];
            if (!e || e.dead || e.isDying || e._tutWaveTag !== waveTag) continue;
            // Sposta solo nemici ancora fuori visuale e molto lontani verso un punto sempre fuori visuale ma più vicino al bordo
            if (!this.isPointOffScreen(e.x, e.y, 24)) continue;
            const dSq = MathUtils.distanceSq(e, this.player);
            if (dSq <= 540 * 540) continue;
            const better = this._findTutorialSpawnPos(330, 490);
            if (better && this.isPointOffScreen(better.x, better.y, 38)) {
                this.enemyGrid.remove(e);
                e.x = better.x;
                e.y = better.y;
                if (e.mesh) { e.mesh.position.set(e.x, e.mesh.position.y, e.y); e.mesh.updateMatrix(); }
                if (e.shadowMesh) { e.shadowMesh.position.set(e.x, e.shadowMesh.position.y, e.y); e.shadowMesh.updateMatrix(); }
                this.enemyGrid.insert(e);
            }
        }
    },
    clearTutorialWave(waveTag = null) {
        if (!this.enemies) return;
        for (let i = this.enemies.length - 1; i >= 0; i--) {
            const e = this.enemies[i];
            if (!e || e.dead || !e._tutWaveTag) continue;
            if (waveTag && e._tutWaveTag !== waveTag) continue;
            const puff = this.getParticle();
            if (puff) { puff.spawn(e.x, 18, e.y, SharedMat.spriteDust, 'nova'); puff.baseSize = 55; }
            e.dead = true;
            e.active = false;
            e._tutWaveTag = null;
            if (e.mesh) e.mesh.visible = false;
            if (e.shadowMesh) e.shadowMesh.visible = false;
            if (e.hideAuras) e.hideAuras();
            this.enemyGrid.remove(e);
            this.enemies[i] = this.enemies[this.enemies.length - 1];
            this.enemies.pop();
        }
    },
    spawnTutorialEssences(count = 2) {
        if (!this.player || !this.map) return;
        const elems = ['red', 'blue', 'green'];
        const startIdx = Math.floor(Math.random() * 3);
        for (let i = 0; i < count; i++) {
            const ang = (typeof this.player.angle === 'number' ? this.player.angle : 0) + (i === 0 ? -0.45 : 0.45) + MathUtils.randomRange(-0.2, 0.2);
            let ex = this.player.x + Math.cos(ang) * (62 + i * 24);
            let ey = this.player.y + Math.sin(ang) * (62 + i * 24);
            if (this.map.isSolid(ex, ey)) {
                ex = this.player.x + MathUtils.randomRange(-36, 36);
                ey = this.player.y + MathUtils.randomRange(-36, 36);
            }
            const chosen = elems[(startIdx + i) % 3];
            const ess = this.getEssence();
            if (ess) ess.spawn(ex, ey, chosen);
            const sp = this.getParticle();
            if (sp) { sp.spawn(ex, 16, ey, SharedMat.spriteWhite, 'nova'); sp.baseSize = 44; }
        }
    },
    fillTutorialUltimate() {
        if (!this.player || this.player.dead) return;
        if (!this.ultimateActive && (this.ultimateCharge || 0) < 100) {
            this.ultimateCharge = 100;
            this.spawnLightFlash(this.player.x, this.player.y, 0xc084fc, 5.2, 340, 0.32);
            this.getFloatingText().spawn(this.player.x, this.player.y + 26, getText('combat.ascensionFull', null, "ASCENSIONE 100%!"), '#c084fc', 26, true);
            if (typeof AudioEngine !== 'undefined' && AudioEngine.playTutorialTick) AudioEngine.playTutorialTick();
        }
    },
    startTutorialFinalClear() {
        if (this.isBossFloor || this.floorEndTriggered) return;
        // Lascia un buon margine di combattimento dopo l'Ascensione (~17 kill prima del countdown a enemiesLeft <= 3)
        this.floorMaxKills = Math.max(34, (this.floorKills || 0) + 20);
        if (this.essenceContainers) {
            let activePods = 0;
            for (let i = 0; i < this.essenceContainers.length; i++) if (this.essenceContainers[i].active) activePods++;
            if (activePods < 2) this.spawnInitialEssenceContainers(2);
        }
        this.topUpTutorialEnemies();
    },
    topUpTutorialEnemies() {
        if (this.isBossFloor || this.floorEndTriggered || this.state !== 'PLAYING') return;
        let maxActive = this.getMaxActiveEnemies();
        let spawnBudget = this.floorMaxKills + this.getFloorSpawnSurplus();
        let spawnGuard = 16;
        while (spawnGuard-- > 0 && this.enemies.length < maxActive && (this.floorKills + this.enemies.length) < spawnBudget) {
            if (!this.spawnEnemy()) break;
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
            if (AppSettings.isLow) {
                this.mistSystem.visible = false;
            } else {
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
                this.mistSystem.visible = true;
            }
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
        if (!isTouchDevice) this.syncPcCursor();

        let targetFps = AppSettings.fpsCap;
        if (this.state === 'MENU' || this.state === 'DEAD') {
            targetFps = 30;
        } else if (this.state === 'FLOOR_TRANSITION' || this.state === 'RELIC_SELECTION' || this.state === 'PATH_SELECTION' || this.state === 'PAUSED') {
            targetFps = 15;
        }
        this.frameInterval = 1000 / targetFps;

        if (this.frameInterval > 0) {
            if (!this.lastDrawTime) this.lastDrawTime = timestamp;
            const elapsed = timestamp - this.lastDrawTime;
            const slack = this.frameInterval >= 30 ? 1.2 : 0.75;
            if (elapsed < this.frameInterval - slack) {
                requestAnimationFrame(this._boundLoop);
                return;
            }
            if (elapsed > this.frameInterval * 2.5) {
                this.lastDrawTime = timestamp;
            } else {
                this.lastDrawTime += Math.max(1, Math.round(elapsed / this.frameInterval)) * this.frameInterval;
                if (this.lastDrawTime > timestamp + slack) this.lastDrawTime = timestamp;
            }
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
        if (typeof TutorialSystem !== 'undefined') TutorialSystem.update(frameTime);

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

            // THERMAL GUARD / DRS PREVENTIVO (Mobile Performance & Bilanciata; Ultra intatta): riduce dolcemente il pixel ratio prima del thermal throttling
            if (isTouchDevice && !AppSettings.isUltra && this.state === 'PLAYING' && this.renderer) {
                const capFps = AppSettings.fpsCap || 60;
                const drsLowThresh = Math.round(capFps * 0.78);
                const drsHighThresh = Math.round(capFps * 0.95);
                if (fps < drsLowThresh) {
                    this._thermalLowSec = (this._thermalLowSec || 0) + 1;
                    this._thermalGoodSec = 0;
                    if (this._thermalLowSec >= 3 && (AppSettings._thermalDprScale || 1.0) > 0.80) {
                        AppSettings._thermalDprScale = Math.max(0.80, +((AppSettings._thermalDprScale || 1.0) - 0.08).toFixed(2));
                        const drsPr = AppSettings.getTargetPixelRatio();
                        this.renderer.setPixelRatio(drsPr);
                        this.renderer.setSize(this.width, this.height, false);
                        this._thermalLowSec = 0;
                    }
                } else if (fps >= drsHighThresh && (AppSettings._thermalDprScale || 1.0) < 1.0) {
                    this._thermalLowSec = 0;
                    this._thermalGoodSec = (this._thermalGoodSec || 0) + 1;
                    if (this._thermalGoodSec >= 10) {
                        AppSettings._thermalDprScale = Math.min(1.0, +((AppSettings._thermalDprScale || 1.0) + 0.05).toFixed(2));
                        const drsPr = AppSettings.getTargetPixelRatio();
                        this.renderer.setPixelRatio(drsPr);
                        this.renderer.setSize(this.width, this.height, false);
                        this._thermalGoodSec = 0;
                    }
                } else {
                    this._thermalLowSec = 0;
                    this._thermalGoodSec = 0;
                }
            }

            // AUTO-DEGRADE GRADUALE: Se Android strozza la CPU per il calore (< 25 FPS medi), scala di 1 livello alla volta
            if (isTouchDevice && fps < 25 && this.state === 'PLAYING') {
                this.lowFpsCounter = (this.lowFpsCounter || 0) + 1;
                if (this.lowFpsCounter > 4 && AppSettings.mode > 0) {
                    AppSettings.mode = Math.max(0, AppSettings.mode - 1);
                    AppSettings.applyGraphics();
                    if (typeof UIManager !== 'undefined') UIManager.updateOptionsUI();
                    Game.getFloatingText().spawn(this.player.x, this.player.y, AppSettings.mode > 0 ? getText('combat.gfxOptimized', null, "GRAFICA OTTIMIZZATA") : getText('combat.batterySaverOn', null, "RISPARMIO BATTERIA ATTIVATO"), '#ffaa00', 40, true);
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
            this.particlesThisFrame = 0;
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
                if (typeof TutorialSystem !== 'undefined') {
                    TutorialSystem.onEvent('floor_started', { floor: this.floor, isBossFloor: !!this.isBossFloor, isCorrupted: !!this.isCorrupted });
                }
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

            this.draw(frameTime);
            requestAnimationFrame(this._boundLoop);
            return;
        }
 if (this.state === 'WARPING_OUT') {
            this.particlesThisFrame = 0;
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

                        let beamGeo = new THREE.CylinderGeometry(0.36, 0.88, 240, 10, 1, true);
                        beamGeo.translate(0, 120, 0);
                        beamGeo.rotateX(Math.PI / 2);
                        this.portalBeamMat = (typeof PcUltraGraphics !== 'undefined' && PcUltraGraphics.createGodRayMaterial)
                            ? PcUltraGraphics.createGodRayMaterial(1.75)
                            : new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
                        let beam = new THREE.Mesh(beamGeo, this.portalBeamMat);
                        beam.renderOrder = 5;

                        this.portalGroup.add(ring);
                        this.portalGroup.add(voidMesh);
                        this.portalGroup.add(inner);
                        this.portalGroup.add(beam);

                        this.portalGroup.rotation.x = -Math.PI / 2;
                        this.scene.add(this.portalGroup);
                    }

                    this.portalRingMat.color.setHex(portalColor);
                    this.portalInnerMat.color.setHex(portalColor);
                    if (this.portalBeamMat) this.portalBeamMat.color.setHex(portalColor);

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
                    if (this.portalBeamMat) this.portalBeamMat.opacity = jumpProg;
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
                } else if (this.floor === 1 && typeof PathSystem !== 'undefined' && !PathSystem.selectedId) {
                    this.state = 'PATH_SELECTION';
                    PathSystem.showChoices();
                } else {

                    this.state = 'FLOOR_TRANSITION';
                    if (this.isCorrupted && this.corruptedReward === 'relic') {
                        let choices = RelicSystem.getChoices();
                        if (choices.length > 0) {
                            let dropRelic = choices[0];
                            dropRelic.apply(this.player); this.player.relics.push(dropRelic);
                            if (this.player.syncRelicVisuals) this.player.syncRelicVisuals();
                            if (this.player.updateAppearance) this.player.updateAppearance();
                            if (typeof DropBanner !== 'undefined') DropBanner.showRelic(dropRelic);
                        } else {
                            Game.coins += 30;
                            if (Game.spawnHudDust) Game.spawnHudDust('coin', Game.player ? Game.player.x : undefined, Game.player ? Game.player.y : undefined, 12);
                            Game.getFloatingText().spawn(this.player.x, this.player.y, getText('combat.allLegendariesCoins', null, "+30 MONETE (LEGGENDARIE COMPLETE)!"), '#fbbf24', 40, true);
                        }
                    }
                    window.prepareFloorScreen();
        ShopSystem.updateUI();
        document.getElementById('floorScreen').classList.remove('hidden');
                }
            }
            this.draw(frameTime);
            requestAnimationFrame(this._boundLoop);
            return;
        }

        // OTTIMIZZAZIONE GPU/CPU: Non renderizzare la scena di gioco 3D se siamo nel Menu, nello Shop, nelle Reliquie, nella scelta Via o in Pausa!
        if (this.state === 'MENU' || this.state === 'FLOOR_TRANSITION' || this.state === 'RELIC_SELECTION' || this.state === 'PATH_SELECTION' || this.state === 'PAUSED') {
            this.accumulator = 0;
            requestAnimationFrame(this._boundLoop);
            return;
        }

        try {
            this.accumulator += frameTime;
            let updateCount = 0;
            const maxTicks = isTouchDevice ? 3 : 5;
            while(this.accumulator >= FIXED_TIME_STEP) {
                const tutGlobalScale = (typeof TutorialSystem !== 'undefined' && TutorialSystem.getGlobalTimeScale)
                    ? TutorialSystem.getGlobalTimeScale()
                    : 1.0;
                const scaledStep = FIXED_TIME_STEP * tutGlobalScale;
                let combatDt = (this.hitStop > 0) ? 0 : scaledStep;
                if (this.hitStop > 0) this.hitStop -= FIXED_TIME_STEP;
                const isLastTick = (this.accumulator - FIXED_TIME_STEP < FIXED_TIME_STEP) || (updateCount + 1 >= maxTicks);

                this.update(combatDt, scaledStep, isLastTick);
                this.accumulator -= FIXED_TIME_STEP;

                updateCount++;
                if (updateCount >= maxTicks) {
                    this.accumulator = 0;
                    break;
                }
            }
            UI.update();
            this.draw(frameTime);
        } catch (err) {
            this.accumulator = 0;
            const nowErr = performance.now();
            if (!this._lastLoopErrLog || nowErr - this._lastLoopErrLog > 2000) {
                this._lastLoopErrLog = nowErr;
                console.error('[Game.loop] Recovered frame error:', err);
            }
        }
        requestAnimationFrame(this._boundLoop);
    },

    setupFloor() {
        SkinSystem.checkFloorUnlock(this.floor);
        this.clearFloorTimeouts();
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
        this.maxActiveEssenceContainers = this.isBossFloor
            ? 1
            : ((this.isCorrupted && this.corruptedType === 'unstable')
                ? 6
                : ((typeof TutorialSystem !== 'undefined' && TutorialSystem.enabled && this.floor === 1) ? 4 : 3));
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
        this.syncWeatherSystem(this.currentThemeIndex);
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
        // Piano 1 calibrato leggermente più morbido (-15%) quando Tutorial è ON
        if (typeof TutorialSystem !== 'undefined' && TutorialSystem.enabled && this.floor === 1 && !this.isBossFloor) {
            this.difficultyMult *= 0.85;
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
                mutatorText = getText('hud.corruptedMutators.darkness', null, "OSCURITÀ OPPRIMENTE"); floorColor = "#aa00ff";
                this.scene.fog.color.setHex(0x000000);

                this.scene.fog.near = camDist - 150;
                this.scene.fog.far = camDist + 220;
                this.scene.background.setHex(0x000000);
                if (this.dirLight) this.dirLight.intensity = 0.00;

                if (vignetteEl) vignetteEl.classList.add('vignette-darkness-active');
            }
            else if (this.corruptedType === 'acid_pools') { mutatorText = getText('hud.corruptedMutators.acid_pools', null, "ZONE INSTABILI"); floorColor = "#a3e635"; this.acidPoolTimer = 1.6; }
            else if (this.corruptedType === 'unstable') { mutatorText = getText('hud.corruptedMutators.unstable', null, "FRENESIA DELL'EVOCATORE"); floorColor = "#34d399"; }
            else if (this.corruptedType === 'critical_mass') { mutatorText = getText('hud.corruptedMutators.critical_mass', null, "MASSA CRITICA"); floorColor = "#ffaa00"; }
            else if (this.corruptedType === 'snake') { mutatorText = getText('hud.corruptedMutators.snake', null, "SCIA MALEDETTA"); floorColor = "#ff00aa"; this.snakeStepTimer = 0; }
            else if (this.corruptedType === 'retaliation') { mutatorText = getText('hud.corruptedMutators.retaliation', null, "RAPPRESAGLIA"); floorColor = "#ff00ff"; }
            else if (this.corruptedType === 'pursuer') {
                mutatorText = getText('hud.corruptedMutators.pursuer', null, "INSEGUITORE IMPLACABILE"); floorColor = "#aa00ff";

                const spawnPursuerWhenReady = () => {
                    Game.pursuerTimeout = null;
                    if (this.state === 'WARPING_IN' || this.state === 'PAUSED') {
                        Game.pursuerTimeout = setTimeout(spawnPursuerWhenReady, 250);
                        return;
                    }
                    if (this.state !== 'PLAYING' || !this.map || !this.player || this.player.dead) return;

                    let pos = this.map.getRandomFloorTile();
                    let attempts = 0;
                    while(MathUtils.distance({x: pos.x*TILE_SIZE, y: pos.y*TILE_SIZE}, this.player) < TILE_SIZE * 15 && attempts < 50) {
                        pos = this.map.getRandomFloorTile();
                        attempts++;
                    }

                    let pursuer = this.getEnemy('pursuer');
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
                        Game.getFloatingText().spawn(pursuer.x, pursuer.y + 30, getText('combat.nemesisDark', null, "NEMESI OSCURA!"), '#ff1144', 32, true);

                        this.enemies.push(pursuer);
                        this.enemyGrid.insert(pursuer);
                    }
                };
                Game.pursuerTimeout = setTimeout(spawnPursuerWhenReady, 1500);
            }
        }
        if (typeof PcUltraGraphics !== 'undefined') PcUltraGraphics.syncState();
        this.prewarmBiomeFloorAssets();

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
            this.scheduleFloorTimeout(() => {
                if (this.player && !this.player.dead && this.state !== 'MENU') {
                    const bTitle = boss.getBossTitle ? boss.getBossTitle() : getText('enemies.bossTitles.fallback', null, 'BOSS DEL PIANO');
                    const bCol = chosenElement === 'blue' ? '#38bdf8' : (chosenElement === 'green' ? '#4ade80' : '#fb923c');
                    const bHint = chosenElement === 'blue'
                        ? getText('enemies.bossHints.blue', null, 'DISTRUGGI I 2 CRISTALLI • SCHIVA IL BLITZ')
                        : (chosenElement === 'green'
                            ? getText('enemies.bossHints.green', null, 'SCHIVA IL BALZO • SPACCA I 2 BOZZOLI')
                            : getText('enemies.bossHints.red', null, 'FALLO SCHIANTARE • COLPISCI LA FORNACE'));
                    if (typeof UI !== 'undefined' && UI.showAnnouncer) {
                        UI.showAnnouncer(bTitle, bCol, bHint);
                    }
                }
            }, 100);
      } else {

            this.floorMaxKills = (this.floor === 1 && typeof TutorialSystem !== 'undefined' && TutorialSystem.enabled)
                ? 34
                : (this.floor <= 4
                    ? (16 + this.floor * 6)
                    : (this.floor <= 10
                        ? (40 + Math.round((this.floor - 4) * 4.5))
                        : Math.min(96, 67 + (this.floor - 10) * 3)));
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
            if (this.isCorrupted && this.corruptedType === 'unstable' && this.player) {
                // Regala 2 essenze iniziali vicino al giocatore per partire subito col loop Totem
                this.queueDrop('essence', this.player.x, this.player.y, 46, false);
                this.queueDrop('essence', this.player.x, this.player.y, 58, false);
            }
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
            this.player.dashCooldown = 0;
            this.player.dashCharges = this.player.getDashMaxCharges ? this.player.getDashMaxCharges() : 1;
            this.player._guardianShieldCdRefund = 0;
            this.player._windKillWindowTimer = 0;
            this.player._windRefundsThisDash = 0;
            if (this.player.modifiers && this.player.modifiers.pathSummoner && this.floor >= 2) {
                const startEssences = ['red', 'blue', 'green'];
                const startEss = startEssences[Math.floor(Math.random() * startEssences.length)];
                this.player.essenceList.push(startEss);
                this.player.essence = startEss;
                this.player.essenceTimer = 8.0 * (this.player.modifiers.essenceDurationMult || 1.0);
            }
            this.player.obeliskDmgTimer = 0;
            this.player.obeliskSpdTimer = 0;
            this.player.obeliskHealTimer = 0;
            this.player.obeliskBurnTimer = 0;
            this.player.obeliskSlowTimer = 0;
            this.player.prismaticBuffTimer = 0;
            this.player._lastAuraType = null;
            this.player.phoenixUsedThisFloor = false;
            this.player._ironSkinCd = 0;
            if (this.player.clearInputBuffer) this.player.clearInputBuffer();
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
            this.scheduleFloorTimeout(() => {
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
        if (!(typeof TutorialSystem !== 'undefined' && TutorialSystem.isGuidedFloor1 && TutorialSystem.isGuidedFloor1() && TutorialSystem.isFloor1SafeIntro())) {
            this.spawnInitialEssenceContainers();
        }
        if (this._hudDustTargets) this._hudDustTargets.dirty = true;
    },

startGame(diffMult) {
        document.getElementById('mainMenu').classList.add('hidden'); document.getElementById('hud').classList.remove('hidden');
        if (isTouchDevice) document.getElementById('mobile-controls').classList.remove('hidden');

        this.baseDifficultyMult = 0.68;
        this.difficultyMult = this.baseDifficultyMult;
        this.floor = 1; this.totalKills = 0; this.lives = 3; this.playTime = 0; this.coins = 0; this.lastRelicCount = 0;
        this._lastGobWarn = -999;
        if (this._hudDustTargets) this._hudDustTargets.dirty = true;
        this.matchStats = { dmgDealt: 0, dmgTaken: 0, maxCombo: 0, maxHit: 0, parries: 0, critHits: 0, essencesUsed: { red: 0, blue: 0, green: 0 } };
        this.pendingDrops = [];
        this._killsSinceEssence = 0;
        this.currentThemeIndex = undefined;
        this.nextThemeIndex = undefined;
        if(UI.els.coins) UI.els.coins.innerText = "0";
        this.ultimateCharge = 0; this.ultimateActive = false;
        this.floorEndTimer = 0; this.floorEndTriggered = false; this.bossDefeatedTimer = 0; this.bossCountdownDelay = 0;
        this.isCorrupted = false; this.corruptedType = ''; this.corruptedReward = ''; this.standStillTimer = 0;
        if (typeof TutorialSystem !== 'undefined') TutorialSystem.onNewRun();
        if (typeof DropBanner !== 'undefined') DropBanner.clear();
        ShopSystem.reset();
        if (typeof PathSystem !== 'undefined') PathSystem.reset();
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

    syncWeatherSystem(themeIdx = this.currentThemeIndex || 0) {
        if (!this.snowSystem) return;
        const isDarkness = !!(this.isCorrupted && !this.isBossFloor && this.corruptedType === 'darkness');
        const isIce = (themeIdx === 2);
        // Meteo GPU direzionale su tutti e 3 i biomi (su Performance attivo solo neve Ghiaccio; su Bilanciato e Ultra attivo su tutti i biomi!)
        this.snowSystem.visible = !isDarkness && (isIce || !AppSettings.isLow);
        const weatherBase = AppSettings.isUltra
            ? (isTouchDevice ? 160 : (this.maxSnowCount || 220))
            : (AppSettings.isLow ? (isTouchDevice ? 90 : 120) : (isTouchDevice ? 110 : 180));
        const weatherMult = isIce
            ? (AppSettings.isLow ? 0.30 : (AppSettings.isUltra ? 1.0 : 0.58))
            : (AppSettings.isUltra ? 0.88 : 0.45);
        const maxPos = (this.snowSystem.geometry && this.snowSystem.geometry.attributes && this.snowSystem.geometry.attributes.position)
            ? this.snowSystem.geometry.attributes.position.count : weatherBase;
        this.snowSystem.geometry.setDrawRange(0, Math.min(maxPos, Math.floor(weatherBase * weatherMult)));
        if (this.snowMat && this.snowMat.uniforms) {
            if (this.snowMat.uniforms.uTheme) this.snowMat.uniforms.uTheme.value = themeIdx;
            if (this.snowMat.uniforms.uSizeScale) {
                const pr = AppSettings.getTargetPixelRatio();
                this.snowMat.uniforms.uSizeScale.value = (AppSettings.useMobileLimits ? 1650.0 : (AppSettings.isMega ? 1900.0 : 2100.0)) * pr;
            }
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
                const hadMap = !!pt.frameMat.map;
                if (nextTex) pt.frameMat.map = nextTex;
                pt.frameMat.color.setHex(isTrueCol ? 0xffffff : 0xbec4d2);
                if (hadMap !== !!pt.frameMat.map) pt.frameMat.needsUpdate = true;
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

        this.syncWeatherSystem(targetThemeIdx);
        if (typeof PcUltraGraphics !== 'undefined') PcUltraGraphics.syncState(true);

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
                if (map.meshWallTalus) map.meshWallTalus.material = nextMats.wall;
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

        const voidPalettes = [
            { deep: 0x0b161c, accent: 0x3f2468 },
            { deep: 0x1a0b0e, accent: 0x6b2218 },
            { deep: 0x091326, accent: 0x244a82 }
        ];
        const vTgt = voidPalettes[targetThemeIdx] || voidPalettes[0];
        if (window.GLOBAL_VOID_UNIFORMS) {
            tr.fromVoidDeep = (tr.fromVoidDeep || new THREE.Color()).copy(window.GLOBAL_VOID_UNIFORMS.uVoidDeep.value);
            tr.toVoidDeep = (tr.toVoidDeep || new THREE.Color()).setHex(vTgt.deep);
            tr.fromVoidAccent = (tr.fromVoidAccent || new THREE.Color()).copy(window.GLOBAL_VOID_UNIFORMS.uVoidAccent.value);
            tr.toVoidAccent = (tr.toVoidAccent || new THREE.Color()).setHex(vTgt.accent);
        }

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
            if (map.meshWallSkirt && map.meshWallSkirt.material) {
                const prevWSkirtMat = map.meshWallSkirt.material;
                if (!map.meshPitSkirt) {
                    tr.fromSkirtSpec.copy(prevWSkirtMat.specular);
                    tr.toSkirtSpec.setHex(spec.skirtSpec);
                }
                const nextWSkirtMat = (window.GLOBAL_PIT_SKIRT_MATS && window.GLOBAL_PIT_SKIRT_MATS[targetThemeIdx]) || prevWSkirtMat;
                nextWSkirtMat.color.setRGB(1, 1, 1);
                nextWSkirtMat.shininess = spec.skirtShininess;
                nextWSkirtMat.specular.copy(tr.fromSkirtSpec);
                map.meshWallSkirt.material = nextWSkirtMat;
                if (map.meshWallSkirt.geometry && map.meshWallSkirt.geometry.attributes.color && map.wallSkirtThemeCols) {
                    tr.fromWallSkirtCols = snapshotFloatAttr('_trFromWallSkirtCols', map.meshWallSkirt.geometry.attributes.color.array);
                    tr.toWallSkirtCols = map.wallSkirtThemeCols[targetThemeIdx];
                }
            }
            if (map.meshPitBanks && map.meshPitBanks.material) {
                const prevBankMat = map.meshPitBanks.material;
                tr.fromBankSpec.copy(prevBankMat.specular);
                tr.toBankSpec.setHex(spec.bankSpec);
                const nextBankMat = (window.GLOBAL_PIT_BANK_MATS && window.GLOBAL_PIT_BANK_MATS[targetThemeIdx]) || prevBankMat;
                if (!window.GLOBAL_PIT_BANK_MATS || !window.GLOBAL_PIT_BANK_MATS[targetThemeIdx]) {
                    const tWallBank = Preloader.textures['wall' + v] || tBank;
                    if (tWallBank) nextBankMat.map = tWallBank;
                }
                const wantBankBump = AppSettings.usePrimaryBump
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
                    const prevPadHasMap = !!map.meshPitPads.material.map;
                    const nextPadMap = targetPadAsset.mat.map || null;
                    map.meshPitPads.material.map = nextPadMap;
                    if (map.meshPitPads.material.roughness !== undefined && targetPadAsset.mat.roughness !== undefined) map.meshPitPads.material.roughness = targetPadAsset.mat.roughness;
                    if (map.meshPitPads.material.metalness !== undefined && targetPadAsset.mat.metalness !== undefined) map.meshPitPads.material.metalness = targetPadAsset.mat.metalness;
                    map.meshPitPads.material.depthWrite = (targetThemeIdx !== 2);
                    map.meshPitPads.material.emissiveIntensity = targetPadAsset.mat.emissiveIntensity !== undefined ? targetPadAsset.mat.emissiveIntensity : 0.16;
                    if (prevPadHasMap !== !!nextPadMap) map.meshPitPads.material.needsUpdate = true;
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
                    const prevAccHasMap = !!map.meshPitAccents.material.map;
                    const nextAccMap = targetAccentAsset.mat.map || null;
                    map.meshPitAccents.material.map = nextAccMap;
                    if (map.meshPitAccents.material.roughness !== undefined && targetAccentAsset.mat.roughness !== undefined) map.meshPitAccents.material.roughness = targetAccentAsset.mat.roughness;
                    if (map.meshPitAccents.material.metalness !== undefined && targetAccentAsset.mat.metalness !== undefined) map.meshPitAccents.material.metalness = targetAccentAsset.mat.metalness;
                    map.meshPitAccents.material.emissiveIntensity = targetAccentAsset.mat.emissiveIntensity !== undefined ? targetAccentAsset.mat.emissiveIntensity : 0.18;
                    if (prevAccHasMap !== !!nextAccMap) map.meshPitAccents.material.needsUpdate = true;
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
            if (window.GLOBAL_VOID_UNIFORMS && tr.fromVoidDeep && tr.toVoidDeep) {
                window.GLOBAL_VOID_UNIFORMS.uVoidDeep.value.copy(tr.fromVoidDeep).lerp(tr.toVoidDeep, t);
                window.GLOBAL_VOID_UNIFORMS.uVoidAccent.value.copy(tr.fromVoidAccent).lerp(tr.toVoidAccent, t);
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
            if (map.meshWallSkirt) {
                if (map.meshWallSkirt.material && !map.meshPitSkirt) {
                    map.meshWallSkirt.material.color.setRGB(1, 1, 1);
                    map.meshWallSkirt.material.specular.copy(tr.fromSkirtSpec).lerp(tr.toSkirtSpec, t);
                }
                if (map.meshWallSkirt.geometry) {
                    lerpFloatAttr(map.meshWallSkirt.geometry.attributes.color, tr.fromWallSkirtCols, tr.toWallSkirtCols);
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
        const cap = this.maxActiveEssenceContainers || (this.isBossFloor ? 1 : 3);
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
        const target = (typeof count === 'number') ? count : (this.maxActiveEssenceContainers || (this.isBossFloor ? 1 : 3));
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
        const cap = this.maxActiveEssenceContainers || (this.isBossFloor ? 1 : 3);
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

    update(combatDt, visualDt, isLastTick = true) {
        if (this.state !== 'PLAYING' && this.state !== 'PAUSED') return;
        let dt = combatDt;

        let safeVisualDt = Math.min(visualDt, 0.1);
        if (this.visualTime === undefined) this.visualTime = 0;
        this.visualTime += safeVisualDt;
        this._visualFrameDt = (this._visualFrameDt || 0) + safeVisualDt;
        const frameVisualDt = isLastTick ? Math.min(0.1, this._visualFrameDt) : 0;
        if (isLastTick) this._visualFrameDt = 0;
        this.particlesThisFrame = 0;
        this.debrisThisFrame = 0;
        const isMovingStick = !!(this.inputs && this.inputs.left && (this.inputs.left.x !== 0 || this.inputs.left.y !== 0));
        const isMovingKey = !!(this.keys && (this.keys['w'] || this.keys['a'] || this.keys['s'] || this.keys['d'] || this.keys['arrowup'] || this.keys['arrowdown'] || this.keys['arrowleft'] || this.keys['arrowright']));
        this._isPlayerMoving = !!(this.player && !this.player.dead && (isMovingStick || isMovingKey || this.player.isDashing));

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
                    if (fl.life <= 0) {
                        fl.life = 0;
                        fl.light.intensity = 0;
                    } else {
                        const ratio = fl.life / Math.max(0.01, fl.maxLife);
                        fl.light.intensity = (fl.baseIntensity !== undefined ? fl.baseIntensity : fl.light.intensity) * (ratio * ratio);
                    }
                } else if (fl && fl.light) {
                    fl.light.intensity = 0;
                }
            }
        }

        if (isLastTick) {
            if (typeof PcUltraGraphics !== 'undefined' && PcUltraGraphics.updateAtmosphereMood) {
                PcUltraGraphics.updateAtmosphereMood(frameVisualDt);
            }
            this.updateGroundGlows(frameVisualDt);
        }

        if (this.map && this.map.obeliskMat && this.map.obeliskMat.emissiveMap) {
            this.map.obeliskMat.emissiveMap.offset.y -= safeVisualDt * 0.3;
        }

        if (this.auras && combatDt > 0 && this.player && !this.player.dead) {
            // FIX GPU: Tracciamo quali instancedMesh vanno aggiornate a fine ciclo (riuso oggetto zero-alloc)
            const updateFlags = this._auraUpdateFlags || (this._auraUpdateFlags = { blue: false, green: false, red: false, corrupted: false, obelisks: false });
            updateFlags.blue = false; updateFlags.green = false; updateFlags.red = false; updateFlags.corrupted = false; updateFlags.obelisks = false;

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

                        const origR = Math.max(1, a.originalRadiusSq ? Math.sqrt(a.originalRadiusSq) : 240);
                        const drainFrac = Math.max(0, Math.min(1, (origR - a.radius) / Math.max(1, origR - 45)));
                        if (a.obeliskMat && a.obeliskBaseHex !== undefined) {
                            const brightScale = 1.0 - drainFrac * 0.22;
                            const tmpCol = this._tmpObColor || (this._tmpObColor = new THREE.Color());
                            tmpCol.setHex(a.obeliskBaseHex).multiplyScalar(brightScale);
                            a.obeliskMat.color.copy(tmpCol);
                        }

                        AudioEngine.playObeliskCapture(combatDt);
                        Haptics.onObeliskDrain(a);
                        if (typeof TutorialSystem !== 'undefined') TutorialSystem.onEvent('obelisk', { progress: drainFrac });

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
                        if (typeof TutorialSystem !== 'undefined') TutorialSystem.onEvent('obelisk_captured');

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
                        this.spawnWindWave(a.x, a.y, 460, 0.95, 2.65);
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
                        } else {
                            if (!this.explosionWinds) this.explosionWinds = [];
                            this.explosionWinds.push({ x: a.x, z: a.y, force: 5.2, life: 0.70, maxLife: 0.70 });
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
                            if (typeof DropBanner !== 'undefined') DropBanner.showCrystal(1);
                            if (this.player) {
                                this.player.showOverheadCrystal();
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
                                        if (Game.player.syncRelicVisuals) Game.player.syncRelicVisuals();
                                        if (Game.player.updateAppearance) Game.player.updateAppearance();
                                        const relicCountEl = document.getElementById('relic-screen-count');
                if (relicCountEl) relicCountEl.innerText = Game.player.relics.length;
                AudioEngine.playRelicDrop();
                                        if (typeof DropBanner !== 'undefined') DropBanner.showRelic(dropRelic);
                                    } else {
                                        for(let c=0; c<8; c++) this.queueDrop('coin', a.x, a.y, 40, true);
                                    }
                                }

                                let obDur = (SkinSystem.selectedId === 'emerald_warden') ? 13.0 : 10.0;
                                if (a.type === 'corrupted') {
                                    Game.addUltimateCharge(50);
                                    Game.player.obeliskDmgTimer = obDur; Game.player.obeliskDmgVal = 1.10;
                                    Game.player.obeliskSpdTimer = obDur; Game.player.obeliskSpdVal = 1.10;
                                    Game.getParticle().spawn(Game.player.x, 20, Game.player.y, SharedMat.spritePink, 'spark');
                                } else if (a.type === 'red') {
                                    Game.addUltimateCharge(25);
                                    Game.player.obeliskBurnTimer = obDur;
                                    Game.getParticle().spawn(Game.player.x, 20, Game.player.y, SharedMat.spriteRed, 'spark');
                                } else if (a.type === 'blue') {
                                    Game.addUltimateCharge(25);
                                    Game.player.obeliskSlowTimer = obDur;
                                    Game.getParticle().spawn(Game.player.x, 20, Game.player.y, SharedMat.spriteBlue, 'spark');
                                } else if (a.type === 'green') {
                                    Game.addUltimateCharge(25);
                                    Game.player.obeliskHealTimer = obDur;
                                    Game.player.tempHp = Math.max(Game.player.tempHp || 0, Game.player.stats.maxHp * 0.20);
                                    if (Game.player.glacialShieldMesh) {
                                        Game.player.glacialShieldMesh.material.color.setHex(0x22ff44);
                                        Game.player.glacialShieldMesh.visible = true;
                                    }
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

        if (isLastTick) {
        InteractiveGrassSystem.uniforms.uTime.value = this.visualTime;
        if (this.camera) InteractiveGrassSystem.uniforms.uCamPos.value.copy(this.camera.position);

        let windSources = InteractiveGrassSystem.uniforms.uWindSources.value;
        let windCount = 0; const activeMaxWind = AppSettings.maxWindSources;

        // OTTIMIZZAZIONE CPU: Culling centrato sul GIOCATORE, non sulla telecamera sfalsata!
        let focalX = this.player ? this.player.x : this.camera.position.x;
        let focalZ = this.player ? this.player.y : this.camera.position.z;
        let maxWindDistSq = 1500 * 1500;

        if (this.player && !this.player.dead && windCount < activeMaxWind) {
            const targetWindForce = this.player.isDashing ? 4.5 : (Game.ultimateActive ? 2.5 : 1.3);
            if (this._smoothedPlayerWind === undefined) this._smoothedPlayerWind = targetWindForce;
            const rate = targetWindForce > this._smoothedPlayerWind ? 22.0 : 6.5;
            this._smoothedPlayerWind += (targetWindForce - this._smoothedPlayerWind) * (1.0 - Math.exp(-frameVisualDt * rate));
            windSources[windCount].set(this.player.x, this._smoothedPlayerWind, this.player.y);
            windCount++;
        }

        if (this.explosionWinds && this.explosionWinds.length > 0) {
            for (let i = this.explosionWinds.length - 1; i >= 0; i--) {
                let ew = this.explosionWinds[i];
                ew.life -= frameVisualDt;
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
            if (h.type === 'enemy_firewall') {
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

        const windProjList = this.activeProjectiles || this.projectiles;
        for (let i = 0, len = windProjList.length; i < len; i++) {
            if (windCount >= activeMaxWind) break;
            let p = windProjList[i];
            if (p.active || p.windIntensity > 0) {
                let wx = p.windX;
                let wz = p.windZ;
                let dx = wx - focalX;
                let dz = wz - focalZ;
                if ((dx * dx + dz * dz) < maxWindDistSq) {
                    let wf = p.windIntensity;
                    windSources[windCount].set(wx, wf, wz);
                    windCount++;
                }
            }
        }
        InteractiveGrassSystem.uniforms.uWindCount.value = windCount;

        if (this.windWaveRings && this.windWaveRings.length > 0 && frameVisualDt > 0) {
            for (let i = this.windWaveRings.length - 1; i >= 0; i--) {
                const ww = this.windWaveRings[i];
                ww.elapsed += frameVisualDt;
                if (ww.elapsed >= ww.duration) {
                    this.windWaveRings[i] = this.windWaveRings[this.windWaveRings.length - 1];
                    this.windWaveRings.pop();
                    if (this._windWavePool && this._windWavePool.length < 12) this._windWavePool.push(ww);
                } else {
                    const p = ww.elapsed / ww.duration;
                    const ease = 1.0 - Math.pow(1.0 - p, 2);
                    ww.radius = 20 + (ww.maxRadius - 20) * ease;
                }
            }
        }

        if (InteractiveGrassSystem.uniforms.uWaveRings) {
            let waveRings = InteractiveGrassSystem.uniforms.uWaveRings.value;
            let ringCount = 0;
            const maxWaveRings = Math.min(waveRings.length, AppSettings.maxWaveRings !== undefined ? AppSettings.maxWaveRings : waveRings.length);
            if (maxWaveRings > 0 && this.windWaveRings) {
                for (let i = 0; i < this.windWaveRings.length && ringCount < maxWaveRings; i++) {
                    const ww = this.windWaveRings[i];
                    const dx = ww.x - focalX, dz = ww.y - focalZ;
                    if (dx * dx + dz * dz < maxWindDistSq) {
                        const fade = 1.0 - (ww.elapsed / Math.max(0.05, ww.duration)) * 0.45;
                        waveRings[ringCount++].set(ww.x, ww.y, ww.radius, ww.strength * fade);
                    }
                }
            }
            if (maxWaveRings > 0 && this.totems) {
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

        // Fisica a molla smorzata per-albero: movimento naturale e continuo su proiettili, dash, esplosioni e onde
        if (this.map && this.map.treePositions && this.map.treePositions.length > 0 && this.map.treeImpulseArr && this.map.treeImpulseAttr && frameVisualDt > 0) {
            const trees = this.map.treePositions;
            const impArr = this.map.treeImpulseArr;
            const stepDt = Math.min(0.033, frameVisualDt);
            const springK = 22.0;
            const springC = 4.2;
            const pExcess = (this.player && !this.player.dead) ? Math.max(0, ((this._smoothedPlayerWind || 0) - 1.55) / 2.95) : 0;
            const pDashCos = (this.player && this.player.isDashing) ? Math.cos(this.player.dashAngle || 0) : 0;
            const pDashSin = (this.player && this.player.isDashing) ? Math.sin(this.player.dashAngle || 0) : 0;
            const pIsDashing = !!(this.player && this.player.isDashing);
            const pxP = this.player ? this.player.x : 0;
            const pzP = this.player ? this.player.y : 0;
            const waveRings = InteractiveGrassSystem.uniforms.uWaveRings ? InteractiveGrassSystem.uniforms.uWaveRings.value : null;
            const activeWaveCount = InteractiveGrassSystem.uniforms.uWaveRingCount ? InteractiveGrassSystem.uniforms.uWaveRingCount.value : 0;
            const expWinds = this.explosionWinds;
            const projs = this.activeProjectiles || this.projectiles;
            const treeCullSq = 1650 * 1650;
            let minDirtyTree = trees.length;
            let maxDirtyTree = -1;

            for (let ti = 0, tLen = trees.length; ti < tLen; ti++) {
                const tr = trees[ti];
                const tx = tr.x;
                const tzBase = tr.z;
                const fdx = tx - focalX;
                const fdz = tzBase - focalZ;
                const curEnergy = Math.abs(tr.sx) + Math.abs(tr.sz) + Math.abs(tr.vx) + Math.abs(tr.vz) + tr.rustle;
                if ((fdx * fdx + fdz * fdz) > treeCullSq && curEnergy <= 0.004) continue;

                const tzMin = tzBase - 115.0;
                const tzMax = tzBase + 20.0;
                let ax = 0.0, az = 0.0, targetRustle = 0.0;

                // 1. Proiettili: capsula 3D lungo l'intera proiezione della chioma + scia aerodinamica allineata al volo
                for (let pi = 0, pLen = projs.length; pi < pLen; pi++) {
                    const p = projs[pi];
                    if (!p.active) continue;
                    const clampedZ = p.y < tzMin ? tzMin : (p.y > tzMax ? tzMax : p.y);
                    const dx = tx - p.x;
                    const dz = clampedZ - p.y;
                    const dSq = dx * dx + dz * dz;
                    if (dSq < 32400.0) {
                        const dist = Math.sqrt(dSq);
                        const f = 1.0 - dist * 0.0055556;
                        const sf = f * f * (3.0 - 2.0 * f);
                        const pSpd = Math.hypot(p.vx, p.vy) || 1.0;
                        const pvx = p.vx / pSpd;
                        const pvz = p.vy / pSpd;
                        const invR = 1.0 / (dist + 36.0);
                        const dirX = pvx * 0.72 + dx * invR * 0.28;
                        const dirZ = pvz * 0.72 + dz * invR * 0.28;
                        const sizeW = Math.min(1.85, 0.90 + (p.radius || 8) * 0.04);
                        const str = sf * sizeW * 840.0;
                        ax += dirX * str;
                        az += dirZ * str;
                        targetRustle += sf * sizeW * 1.45;
                    }
                }

                // 2. Esplosioni: raffica radiale soffice
                if (expWinds && expWinds.length > 0) {
                    for (let ei = 0, eLen = expWinds.length; ei < eLen; ei++) {
                        const ew = expWinds[ei];
                        const clampedZ = ew.z < tzMin ? tzMin : (ew.z > tzMax ? tzMax : ew.z);
                        const dx = tx - ew.x;
                        const dz = clampedZ - ew.z;
                        const dSq = dx * dx + dz * dz;
                        if (dSq < 62500.0) {
                            const dist = Math.sqrt(dSq);
                            const f = 1.0 - dist * 0.004;
                            const sf = f * f * (3.0 - 2.0 * f);
                            const invR = 1.0 / (dist + 36.0);
                            const eForce = Math.min(4.0, ew.force * (ew.life / Math.max(0.05, ew.maxLife)));
                            const str = sf * eForce * 780.0;
                            ax += dx * invR * str;
                            az += dz * invR * str;
                            targetRustle += sf * eForce * 0.95;
                        }
                    }
                }

                // 3. Scatto / Ultimate del giocatore (rampa continua, zero soglie brusche)
                if (pExcess > 0.01) {
                    const clampedZ = pzP < tzMin ? tzMin : (pzP > tzMax ? tzMax : pzP);
                    const dx = tx - pxP;
                    const dz = clampedZ - pzP;
                    const dSq = dx * dx + dz * dz;
                    if (dSq < 40000.0) {
                        const dist = Math.sqrt(dSq);
                        const f = 1.0 - dist * 0.005;
                        const sf = f * f * (3.0 - 2.0 * f);
                        const invR = 1.0 / (dist + 36.0);
                        const dirX = pIsDashing ? (pDashCos * 0.58 + dx * invR * 0.42) : (dx * invR);
                        const dirZ = pIsDashing ? (pDashSin * 0.58 + dz * invR * 0.42) : (dz * invR);
                        const str = sf * pExcess * 860.0;
                        ax += dirX * str;
                        az += dirZ * str;
                        targetRustle += sf * pExcess * 1.45;
                    }
                }

                // 4. Onde espansive (Totem / Obelisco / Nova)
                if (waveRings && activeWaveCount > 0) {
                    for (let wi = 0; wi < activeWaveCount; wi++) {
                        const wr = waveRings[wi];
                        const dx = tx - wr.x;
                        const dz = tzBase - wr.y;
                        const dSq = dx * dx + dz * dz;
                        if (dSq > 1.0 && dSq < 260100.0) {
                            const wDist = Math.sqrt(dSq);
                            const band = 1.0 - Math.min(1.0, Math.abs(wDist - wr.z) * 0.013889);
                            if (band > 0.0) {
                                const sb = band * band * (3.0 - 2.0 * band);
                                const str = sb * wr.w * 860.0;
                                ax += (dx / wDist) * str;
                                az += (dz / wDist) * str;
                                targetRustle += sb * wr.w * 1.05;
                            }
                        }
                    }
                }

                const energy = curEnergy + Math.abs(ax) + Math.abs(az) + targetRustle;
                if (energy > 0.004) {
                    tr.vx += (ax - springK * tr.sx - springC * tr.vx) * stepDt;
                    tr.vz += (az - springK * tr.sz - springC * tr.vz) * stepDt;
                    const vSq = tr.vx * tr.vx + tr.vz * tr.vz;
                    if (vSq > 122500.0) {
                        const invV = 350.0 / Math.sqrt(vSq);
                        tr.vx *= invV;
                        tr.vz *= invV;
                    }
                    tr.sx += tr.vx * stepDt;
                    tr.sz += tr.vz * stepDt;
                    const clampedR = Math.min(1.8, targetRustle);
                    const rRate = clampedR > tr.rustle ? 14.0 : 2.6;
                    tr.rustle += (clampedR - tr.rustle) * (1.0 - Math.exp(-stepDt * rRate));

                    const base = ti * 3;
                    if (Math.abs(tr.sx) + Math.abs(tr.sz) + Math.abs(tr.vx) + Math.abs(tr.vz) + tr.rustle < 0.004) {
                        tr.sx = 0; tr.sz = 0; tr.vx = 0; tr.vz = 0; tr.rustle = 0;
                        impArr[base] = 0; impArr[base + 1] = 0; impArr[base + 2] = 0;
                    } else {
                        impArr[base] = tr.sx;
                        impArr[base + 1] = tr.sz;
                        impArr[base + 2] = tr.rustle;
                    }
                    if (ti < minDirtyTree) minDirtyTree = ti;
                    if (ti > maxDirtyTree) maxDirtyTree = ti;
                }
            }
            if (maxDirtyTree >= minDirtyTree) {
                if (this.map.treeImpulseAttr.updateRange) {
                    this.map.treeImpulseAttr.updateRange.offset = minDirtyTree * 3;
                    this.map.treeImpulseAttr.updateRange.count = (maxDirtyTree - minDirtyTree + 1) * 3;
                }
                this.map.treeImpulseAttr.needsUpdate = true;
            }
        }
        }

        this.frameCount++;
        this.playTime += combatDt;

        if (this.isCorrupted && combatDt > 0 && this.player && !this.player.dead) {
            if (this.corruptedType === 'acid_pools') {
                if (this.acidPoolTimer === undefined) this.acidPoolTimer = 1.6;
                this.acidPoolTimer -= combatDt;
                if (this.acidPoolTimer <= 0) {
                    let rx = null, ry = null;
                    // 50% di probabilità di mirare vicino a un nemico nei paraggi per favorire giocate tattiche
                    if (Math.random() < 0.50 && this.enemyGrid) {
                        const near = this.enemyGrid.findNearby(this.player, 340);
                        for (let i = 0, len = near.length; i < len; i++) {
                            const e = near[i];
                            if (e && !e.dead && !e.isBoss && !e.isPursuer && !e.isEssencePod && e.type !== 'crystal') {
                                const jAng = Math.random() * Math.PI * 2;
                                const jDist = MathUtils.randomRange(10, 46);
                                const cx = e.x + Math.cos(jAng) * jDist;
                                const cy = e.y + Math.sin(jAng) * jDist;
                                if (!this.map.isSolid(cx, cy)) { rx = cx; ry = cy; break; }
                            }
                        }
                    }
                    if (rx === null) {
                        for (let t = 0; t < 6; t++) {
                            const angle = Math.random() * Math.PI * 2;
                            const dist = MathUtils.randomRange(65, 240);
                            const cx = this.player.x + Math.cos(angle) * dist;
                            const cy = this.player.y + Math.sin(angle) * dist;
                            if (!this.map.isSolid(cx, cy)) { rx = cx; ry = cy; break; }
                        }
                    }
                    if (rx !== null) {
                        let dmg = this.player.stats.maxHp * 0.16;
                        this.getHazard().spawn(rx, ry, 92, 1.35, dmg, 0xa3e635, 'unstable_zone');
                    }
                    this.acidPoolTimer = MathUtils.randomRange(1.9, 2.8);
                }
            } else if (this.corruptedType === 'snake') {
                let isMoving = (Math.abs(this.player.slideDx || 0) > 0.05 || Math.abs(this.player.slideDy || 0) > 0.05) && !this.player.isDashing;
                if (isMoving) {
                    this.snakeStepTimer = (this.snakeStepTimer || 0) + combatDt;
                    if (this.snakeStepTimer >= 0.24) {
                        this.snakeStepTimer = 0;
                        let dmg = this.player.stats.maxHp * 0.14;
                        this.getHazard().spawn(this.player.x, this.player.y, 26, 3.0, dmg, 0xff00aa, 'snake_fire');
                    }
                }
            }
        }

        this.animBounce = Math.sin(this.frameCount * 0.4) * 4;
        this.animFloat = Math.sin(this.frameCount * 0.1) * 5;
        this.animArm = Math.sin(this.frameCount * 0.3) * 0.5;

        let auraPulse = Math.sin(this.playTime * 2.5) * 0.06;
        SharedMat.auraBlueDome.opacity = 0.34 + auraPulse;
        SharedMat.auraGreenDome.opacity = 0.34 + auraPulse;
        SharedMat.auraRedDome.opacity = 0.34 + auraPulse;
        SharedMat.auraCorruptedDome.opacity = 0.32 + auraPulse;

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
            if (typeof SharedMat !== 'undefined' && SharedMat.iconPortal) {
                SharedMat.iconPortal.opacity = 0.38 + rb * 0.60;
            }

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
                    if (pt.iconSprite) {
                        pt.iconSprite.position.y = 95.5 + Math.sin(this.playTime * 3.1 + i * Math.PI + 0.65) * 2.6;
                        let iconSc = 20.4 + rb * 2.2 + shimmer * 1.1;
                        pt.iconSprite.scale.set(iconSc, iconSc, 1);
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
                    this.getFloatingText().spawn(dest.x, dest.y + 25, getText('combat.arcaneWarp', null, "VARCO ARCANO!"), colStr, 28, true);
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
                this.scheduleFloorTimeout(() => {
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
                this._ultBonusAdded = 0;
                this._ultMaxDur = 0;
                if (this.player) {
                    if (this.player.modifiers) {
                        this.player.modifiers.ultKillCount = 0;
                        this.player.modifiers.ultBossCritCount = 0;
                        if (this.player.modifiers.ultDurationPerKill) {
                            this.ultimateCharge = Math.max(this.ultimateCharge || 0, 15);
                        }
                    }
                    this.player.updateAppearance();
                }
            }
        }

        const tutEnemyScale = (typeof TutorialSystem !== 'undefined' && TutorialSystem.getEnemyTimeScale) ? TutorialSystem.getEnemyTimeScale() : 1.0;
        const enemyCombatDt = combatDt * tutEnemyScale;

        if (!this.activeProjectiles) this.activeProjectiles = [];
        this.activeProjectiles.length = 0;
        for (let i = 0, len = this.projectiles.length; i < len; i++) {
            const pr = this.projectiles[i];
            if (pr.active || pr.windIntensity > 0) {
                pr.update(pr.owner === 'player' ? combatDt : enemyCombatDt);
                if (pr.active || pr.windIntensity > 0) {
                    this.activeProjectiles.push(pr);
                }
            }
        }

        for(let i=0, len=this.propsCrates.length; i<len; i++) this.propsCrates[i].update(visualDt);
        for(let i=0, len=this.propsUrns.length; i<len; i++) this.propsUrns[i].update(visualDt);
        if (this.essenceContainers) {
            for (let i = 0, len = this.essenceContainers.length; i < len; i++) {
                if (this.essenceContainers[i].active) this.essenceContainers[i].update(combatDt);
            }
        }

        if (isLastTick) this.updateMouseWorld();
        this.player.update(combatDt);
        this.updateCamera(visualDt);

        // Nebbia bassa (fogMesh) animata al 100% nel Vertex Shader via uTime (0 update CPU / 0 upload GPU)

        if (!AppSettings.isLow && this.map && Game.frameCount % (AppSettings.isUltra ? 3 : 6) === 0 && this.player && !this.player.dead) {
            let px = Math.floor(this.player.x / TILE_SIZE);
            let py = Math.floor(this.player.y / TILE_SIZE);
            let samples = AppSettings.isUltra ? 7 : (isTouchDevice ? 2 : 3);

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
        let baseAmbRate = AppSettings.isUltra ? 12 : (AppSettings.isLow ? (isTouchDevice ? 68 : 54) : (isTouchDevice ? 34 : 24));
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

       if (!AppSettings.isLow && Game.currentThemeIndex === 1 && Game.frameCount % (AppSettings.isUltra ? 6 : (isTouchDevice ? 18 : 12)) === 0 && this.map && this.map.treePositions && this.map.treePositions.length > 0) {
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

            let maxTreesToProcess = AppSettings.isUltra ? 8 : (isTouchDevice ? 2 : 4);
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

                e.update(enemyCombatDt);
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
                        if (e.shadowMesh) e.shadowMesh.visible = false;
                        e.hideAuras();
                        this.enemyGrid.remove(e);
                        this.enemies[i] = this.enemies[this.enemies.length - 1];
                        this.enemies.pop();
                        this.floorMaxKills = Math.max(this.floorKills + 1, this.floorMaxKills - 1);
                        continue;
                    }
                    this.enemyGrid.remove(e);
                    this.enemies[i] = this.enemies[this.enemies.length - 1];
                    this.enemies.pop();
                    e.onDeath();
                    const inGuidedWaves = (typeof TutorialSystem !== 'undefined' && TutorialSystem.isGuidedWavesActive && TutorialSystem.isGuidedWavesActive());
                    if (inGuidedWaves) {
                        const softCap = Math.max(4, Math.floor(this.floorMaxKills * 0.48));
                        if (this.floorKills < softCap) this.floorKills++;
                    } else {
                        this.floorKills++;
                    }
                    this.totalKills++;
                    if (inGuidedWaves && typeof TutorialSystem !== 'undefined' && TutorialSystem.onEvent) {
                        TutorialSystem.onEvent('enemy_killed');
                    }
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
                                this.getFloatingText().spawn(this.player.x, this.player.y + 25, getText('combat.crimsonKillReward', { heal: Math.max(1, Math.floor(heal)) }, `+1 MONETA | +${Math.max(1, Math.floor(heal))} HP`), '#ef4444', 24, true);
                                this.getParticle().spawn(this.player.x, 20, this.player.y, SharedMat.spriteRed, 'spark');
                            }
                        }
                    }
                    if (!inGuidedWaves) {
                        let maxActive = this.getMaxActiveEnemies();
                        let spawnBudget = this.floorMaxKills + this.getFloorSpawnSurplus();
                        let spawnGuard = 12;
                        while (spawnGuard-- > 0 && !this.isBossFloor && !this.floorEndTriggered && this.enemies.length < maxActive && (this.floorKills + this.enemies.length) < spawnBudget) {
                            if (!this.spawnEnemy()) break;
                        }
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
                    let curZ = 16.0 + (18.5 - 16.0) * ease;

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
                    const isVis = (e.life < 4.0) ? (Math.floor(e.life * 8) % 2 === 0) : true;
                    e.group.visible = isVis;
                    e.groundGlow.visible = isVis;
                    e.age = (e.age || 0) + combatDt;
                    const pop = e.age < 0.18 ? (0.25 + 0.75 * (1 - Math.pow(1 - e.age / 0.18, 3))) : 1.0;
                    const bob = Math.sin(this.playTime * 3.0 + (e.phase || 0)) * 2.4;
                    const pulse = 1.0 + Math.sin(this.playTime * 3.6 + (e.phase || 0)) * 0.04;
                    e.coreMesh.scale.setScalar(10.6 * pulse);
                    e.coreMesh.rotation.y += combatDt * 1.1;
                    e.coreMesh.updateMatrix();
                    e.haloMesh.scale.setScalar(14.2 * (1.0 + Math.sin(this.playTime * 3.6 + (e.phase || 0) - 0.6) * 0.05));
                    e.haloMesh.updateMatrix();
                    if (e.motesMesh && e.motesMesh.visible) {
                        e.motesMesh.rotation.y -= combatDt * 1.55;
                        e.motesMesh.rotation.x = 0.25 + Math.sin(this.playTime * 1.8 + (e.phase || 0)) * 0.22;
                        e.motesMesh.updateMatrix();
                    }
                    e.group.scale.setScalar(pop);
                    e.group.position.y = 16.0 + bob;
                    e.group.updateMatrix();
                    const gScale = (1.20 - bob * 0.036) * pop;
                    e.groundGlow.scale.set(gScale, gScale, 1);
                    e.groundGlow.updateMatrix();
                } else {
                    e.group.visible = false;
                    e.groundGlow.visible = false;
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
                        this.getFloatingText().spawn(this.player.x, this.player.y, getText('combat.extraLife', null, "VITA EXTRA!"), '#ffffff', 30, true);
                    } else {
                        let healAmount = this.player.stats.maxHp - this.player.stats.hp;
                        this.player.stats.hp = this.player.stats.maxHp;
                        this.getFloatingText().spawn(this.player.x, this.player.y, getText('combat.maxLivesHeal', { heal: Math.floor(healAmount) }, `MAX VITE! (+${Math.floor(healAmount)} HP)`), '#00DDFF', 25, true);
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
                    if (this.spawnHudDust) this.spawnHudDust('coin', c.x, c.y, 6);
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
                    if (typeof TutorialSystem !== 'undefined') TutorialSystem.onEvent('portal');
                    Game.getFloatingText().spawn(this.player.x, this.player.y, getText('combat.portalOpening', null, "IL PORTALE SI APRE!"), '#00DDFF', 40, true);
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
                if (typeof TutorialSystem !== 'undefined') TutorialSystem.onEvent('portal_cancelled');
                Game.getFloatingText().spawn(this.player.x, this.player.y, getText('combat.portalUnstable', null, "PORTALE INSTABILE!"), '#ff3300', 40, true);
            }

            if (enemiesLeft <= 3 && !this.floorEndTriggered && !(typeof TutorialSystem !== 'undefined' && TutorialSystem.isFloorEndBlocked && TutorialSystem.isFloorEndBlocked())) {
                this.floorEndTriggered = true;
                if (typeof TutorialSystem !== 'undefined') TutorialSystem.onEvent('portal');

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
                        if (this.enemyGrid) this.enemyGrid.remove(e);
                        if (e.shadowMesh) e.shadowMesh.visible = false;
                        if (e.telegraphMesh) e.telegraphMesh.visible = false;
                        if (e.clearHunterTelegraph) e.clearHunterTelegraph();
                        if (e._archerLaser) {
                            e._archerLaser.active = false;
                            e._archerLaser.mesh.visible = false;
                            e._archerLaser = null;
                        }
                        if (e.clearTelegraphLaser) e.clearTelegraphLaser();
                        if (e.disposeTethers) e.disposeTethers();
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

    ensureTreeSilhouetteSystem() {
        if (this._silScene) return;
        this._silScene = new THREE.Scene();
        this._silScene.autoUpdate = false;
        this._silPrevClearCol = new THREE.Color();

        const scale = (AppSettings.isLow || isTouchDevice) ? 0.45 : 0.50;
        const rw = Math.max(64, Math.floor((this.width || window.innerWidth || 800) * scale));
        const rh = Math.max(64, Math.floor((this.height || window.innerHeight || 600) * scale));
        this._silRT = new THREE.WebGLRenderTarget(rw, rh, {
            minFilter: THREE.LinearFilter,
            magFilter: THREE.LinearFilter,
            format: THREE.RGBAFormat,
            depthBuffer: true,
            stencilBuffer: false
        });

        // Maschera RGBA a colore diretto in 1/2 risoluzione (supporta colori arbitrari: giocatore, nemici, elite, obelischi per colore, portali viola)
        const makeMaskMat = (r, g, b) => new THREE.ShaderMaterial({
            uniforms: { uMaskCol: { value: new THREE.Vector3(r, g, b) } },
            vertexShader: `
                void main() {
                    gl_Position = projectionMatrix * (modelViewMatrix * vec4(position, 1.0));
                }
            `,
            fragmentShader: `
                uniform vec3 uMaskCol;
                void main() {
                    gl_FragColor = vec4(uMaskCol, 1.0);
                }
            `,
            transparent: false,
            blending: THREE.NoBlending,
            depthTest: true,
            depthFunc: THREE.GreaterDepth,
            depthWrite: false,
            side: THREE.FrontSide
        });
        this._silMatPortal  = makeMaskMat(0.68, 0.30, 1.00);
        this._silMatObelisk = makeMaskMat(0.20, 0.85, 1.00);
        this._silMatEnemy   = makeMaskMat(1.00, 0.28, 0.34);
        this._silMatElite   = makeMaskMat(1.00, 0.78, 0.22);
        this._silMatPlayer  = makeMaskMat(0.45, 0.94, 1.00);
        this._silTmpColor   = new THREE.Color();

        // Pass di composizione fullscreen: estrae SOLO il contorno esterno netto (interno 100% trasparente, zero riempimento)
        this._silOverlayMat = new THREE.ShaderMaterial({
            uniforms: {
                tSil: { value: this._silRT.texture },
                uTexel: { value: new THREE.Vector2(1.0 / rw, 1.0 / rh) }
            },
            vertexShader: `
                varying vec2 vUv;
                void main() {
                    vUv = uv;
                    gl_Position = vec4(position.xy, 0.0, 1.0);
                }
            `,
            fragmentShader: `
                uniform sampler2D tSil;
                uniform vec2 uTexel;
                varying vec2 vUv;
                void main() {
                    vec4 c = texture2D(tSil, vUv);
                    if (c.a < 0.02) discard;
                    vec3 pureC = c.rgb / max(c.a, 0.02);
                    vec2 o = uTexel * 1.15;
                    vec2 d = uTexel * 0.82;
                    float minA = c.a;
                    float maxDiff = 0.0;
                    vec4 n;
                    #define SIL_TAP(off) n = texture2D(tSil, vUv + (off)); minA = min(minA, n.a); if (n.a > 0.5) { maxDiff = max(maxDiff, length(pureC - n.rgb / n.a)); }
                    SIL_TAP(vec2( o.x, 0.0))
                    SIL_TAP(vec2(-o.x, 0.0))
                    SIL_TAP(vec2(0.0,  o.y))
                    SIL_TAP(vec2(0.0, -o.y))
                    SIL_TAP(vec2( d.x,  d.y))
                    SIL_TAP(vec2(-d.x,  d.y))
                    SIL_TAP(vec2( d.x, -d.y))
                    SIL_TAP(vec2(-d.x, -d.y))
                    #undef SIL_TAP

                    float edge = clamp(max((c.a - minA) * 1.35, smoothstep(0.18, 0.55, maxDiff)), 0.0, 1.0);
                    if (edge < 0.06) discard;
                    gl_FragColor = vec4(pureC, edge * 0.94);
                }
            `,
            transparent: true,
            depthTest: false,
            depthWrite: false
        });
        this._silOverlayCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
        this._silOverlayScene = new THREE.Scene();
        this._silOverlayScene.autoUpdate = false;
        const overlayQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this._silOverlayMat);
        overlayQuad.frustumCulled = false;
        this._silOverlayScene.add(overlayQuad);

        this._silNormEnemies = [];
        this._silEliteEnemies = [];
        this._silObelisks = [];
        this._silPortals = [];
        this._silNearTrees = [];
        this._silWalkStack = [];
        this._silHiddenTemp = [];
    },

    // Nasconde temporaneamente qualsiasi Sprite, Plane/Ring VFX, wireframe o aura annidato (anche figlio di un'altra Mesh): zero piani quadrati!
    _hideNonBodyVfx(root, allowMat, skipA, skipB, skipC, skipD, skipE, skipF) {
        const stack = this._silWalkStack;
        const hidden = this._silHiddenTemp;
        stack.length = 0;
        stack.push(root);
        while (stack.length > 0) {
            const obj = stack.pop();
            if (!obj || !obj.visible) continue;
            if (obj !== root) {
                if (obj.isLight || obj.isSprite || obj.isLine || obj.isPoints ||
                    obj === skipA || obj === skipB || obj === skipC || obj === skipD || obj === skipE || obj === skipF) {
                    obj.visible = false;
                    hidden.push(obj);
                    continue;
                }
                if (obj.isMesh && obj.geometry && obj.material) {
                    const mat = Array.isArray(obj.material) ? obj.material[0] : obj.material;
                    const gType = obj.geometry.type;
                    const isFlatVfx = (gType === 'PlaneGeometry' || gType === 'PlaneBufferGeometry' ||
                                       gType === 'RingGeometry' || gType === 'RingBufferGeometry' ||
                                       gType === 'CircleGeometry' || gType === 'CircleBufferGeometry');
                    const isAllowedBody = (allowMat && mat === allowMat);
                    const isVfxMat = !mat || mat.wireframe || mat.blending === THREE.AdditiveBlending ||
                                     mat.depthWrite === false || (!isAllowedBody && mat.transparent);
                    if (isFlatVfx || isVfxMat) {
                        obj.visible = false;
                        hidden.push(obj);
                        continue;
                    }
                }
            }
            const ch = obj.children;
            if (ch && ch.length > 0) {
                for (let i = 0, len = ch.length; i < len; i++) stack.push(ch[i]);
            }
        }
    },

    _isNearAnySilTree(ex, ez, rad, nearCount) {
        const pool = this._silNearTrees;
        for (let i = 0; i < nearCount; i++) {
            const b = pool[i];
            if (ex + rad >= b.minX && ex - rad <= b.maxX && ez + rad >= b.minZ && ez - rad <= b.maxZ) return true;
        }
        return false;
    },

    renderTreeOcclusionSilhouettes(targetBuffer) {
        if (AppSettings.isLow || !this.map || !this.camera || !this.renderer) return;
        const trees = this.map.treePositions;
        if (!trees || trees.length === 0) return;
        const canopyMesh = this.map.treeCanopyMesh;
        const trunkMesh = this.map.treeTrunkMesh;
        if (!canopyMesh && !trunkMesh) return;

        this.ensureTreeSilhouetteSystem();

        const camX = this.camera.position.x;
        const camY = Math.max(120.0, this.camera.position.y);
        const camZ = this.camera.position.z;

        const nearTrees = this._silNearTrees;
        let nearCount = 0;
        for (let i = 0, len = trees.length; i < len; i++) {
            const t = trees[i];
            if (Math.abs(t.x - camX) > 950 || t.z < camZ - 1150 || t.z > camZ + 240) continue;
            const s = t.scale || 1.0;
            const kProj = (44.0 * s) / camY;
            const px = t.x + (t.x - camX) * kProj;
            const pz = t.z + (t.z - camZ) * kProj;
            const pad = 44.0 * s;
            let box = nearTrees[nearCount];
            if (!box) {
                box = { minX: 0, maxX: 0, minZ: 0, maxZ: 0 };
                nearTrees.push(box);
            }
            box.minX = (t.x < px ? t.x : px) - pad;
            box.maxX = (t.x > px ? t.x : px) + pad;
            box.minZ = (t.z < pz ? t.z : pz) - pad;
            box.maxZ = (t.z > pz ? t.z : pz) + pad;
            nearCount++;
        }
        if (nearCount === 0) return;

        const pl = this.player;
        const playerNearTree = !!(pl && !pl.dead && pl.mesh && pl.mesh.visible && this._isNearAnySilTree(pl.x, pl.y, (pl.radius || 14) + 10, nearCount));

        const normEnemies = this._silNormEnemies;
        const eliteEnemies = this._silEliteEnemies;
        normEnemies.length = 0;
        eliteEnemies.length = 0;

        for (let i = 0, len = this.enemies.length; i < len; i++) {
            const e = this.enemies[i];
            if (!e || !e.active || e.dead || !e.mesh || !e.mesh.visible) continue;
            const r = (e.radius || 14) + (e.isBoss ? 22 : (e.isMegaElite ? 16 : 10));
            if (this._isNearAnySilTree(e.x, e.y, r, nearCount)) {
                if (e.isBoss || e.isElite || e.isMegaElite || e.isPursuer || e.isGolden) eliteEnemies.push(e);
                else normEnemies.push(e);
            }
        }

        const silObelisks = this._silObelisks;
        silObelisks.length = 0;
        if (this.auras && this.auras.length > 0) {
            for (let i = 0, len = this.auras.length; i < len; i++) {
                const a = this.auras[i];
                if (!a || !a.obeliskMesh || !a.obeliskMesh.visible) continue;
                if (this._isNearAnySilTree(a.x, a.y - 16, 48, nearCount)) {
                    silObelisks.push(a);
                }
            }
        }

        const silPortals = this._silPortals;
        silPortals.length = 0;
        if (this.portals && this.portals.length > 0) {
            for (let i = 0, len = this.portals.length; i < len; i++) {
                const pt = this.portals[i];
                if (!pt || !pt.group || !pt.group.visible || !pt.frameStructure) continue;
                if (this._isNearAnySilTree(pt.x, pt.y - 16, 56, nearCount)) {
                    silPortals.push(pt);
                }
            }
        }

        if (!playerNearTree && normEnemies.length === 0 && eliteEnemies.length === 0 && silObelisks.length === 0 && silPortals.length === 0) return;

        const scale = (AppSettings.isLow || isTouchDevice) ? 0.45 : 0.50;
        const rw = Math.max(64, Math.floor((this.width || window.innerWidth || 800) * scale));
        const rh = Math.max(64, Math.floor((this.height || window.innerHeight || 600) * scale));
        if (this._silRT.width !== rw || this._silRT.height !== rh) {
            this._silRT.setSize(rw, rh);
            this._silOverlayMat.uniforms.uTexel.value.set(1.0 / rw, 1.0 / rh);
        }

        const renderer = this.renderer;
        const silScene = this._silScene;
        const prevAutoClear = renderer.autoClear;
        const prevShadow = renderer.shadowMap.enabled;
        const prevTarget = renderer.getRenderTarget();
        const prevClearCol = renderer.getClearColor(this._silPrevClearCol);
        const prevClearAlpha = renderer.getClearAlpha();

        renderer.autoClear = false;
        renderer.shadowMap.enabled = false;

        // Render su RT a 1/2 risoluzione (25% dei pixel -> impatto performance minimo!)
        renderer.setRenderTarget(this._silRT);
        renderer.setClearColor(0x000000, 0);
        renderer.clear(true, true, false);
        renderer.setClearColor(prevClearCol, prevClearAlpha);

        // Pass 1: profondità esatta di tronchi e chiome animate nel depth buffer del silRT
        silScene.overrideMaterial = null;
        silScene.children.length = 0;

        const prevTrunkCW = (trunkMesh && trunkMesh.material) ? trunkMesh.material.colorWrite : true;
        const prevCanopyCW = (canopyMesh && canopyMesh.material) ? canopyMesh.material.colorWrite : true;
        if (trunkMesh && trunkMesh.material) { trunkMesh.material.colorWrite = false; silScene.children.push(trunkMesh); }
        if (canopyMesh && canopyMesh.material) { canopyMesh.material.colorWrite = false; silScene.children.push(canopyMesh); }

        renderer.render(silScene, this.camera);
        silScene.children.length = 0;

        if (trunkMesh && trunkMesh.material) trunkMesh.material.colorWrite = prevTrunkCW;
        if (canopyMesh && canopyMesh.material) canopyMesh.material.colorWrite = prevCanopyCW;

        // Pass 2: maschera piatta delle sole mesh 3D solide coperte dagli alberi (depthFunc: GreaterDepth, priorità dal basso verso l'alto)
        const hiddenTemp = this._silHiddenTemp;
        hiddenTemp.length = 0;
        let drewAnyMask = false;

        if (silPortals.length > 0) {
            for (let i = 0; i < silPortals.length; i++) {
                const pt = silPortals[i];
                if (pt.frameStructure && pt.frameStructure.visible) silScene.children.push(pt.frameStructure);
                if (pt.keystone && pt.keystone.visible) silScene.children.push(pt.keystone);
                if (pt.pillarCryL && pt.pillarCryL.visible) silScene.children.push(pt.pillarCryL);
                if (pt.pillarCryR && pt.pillarCryR.visible) silScene.children.push(pt.pillarCryR);
            }
            if (silScene.children.length > 0) {
                silScene.overrideMaterial = this._silMatPortal;
                renderer.render(silScene, this.camera);
                silScene.children.length = 0;
                drewAnyMask = true;
            }
        }

        if (silObelisks.length > 0) {
            const tmpC = this._silTmpColor;
            silScene.overrideMaterial = this._silMatObelisk;
            for (let i = 0; i < silObelisks.length; i++) {
                const a = silObelisks[i];
                const obHex = a.captured
                    ? 0x7c8aa0
                    : (a.type === 'blue'
                        ? ESSENCE_COLORS.blue
                        : (a.type === 'green'
                            ? ESSENCE_COLORS.green
                            : (a.type === 'corrupted' ? 0xd946ef : ESSENCE_COLORS.red)));
                tmpC.setHex(obHex);
                this._silMatObelisk.uniforms.uMaskCol.value.set(tmpC.r, tmpC.g, tmpC.b);
                this._hideNonBodyVfx(a.obeliskMesh, a.obeliskMat, null, null, null, null, null, null);
                silScene.children.push(a.obeliskMesh);
                renderer.render(silScene, this.camera);
                silScene.children.length = 0;
                drewAnyMask = true;
            }
        }

        if (normEnemies.length > 0) {
            for (let i = 0; i < normEnemies.length; i++) {
                const e = normEnemies[i];
                const p = e.modelParts;
                this._hideNonBodyVfx(
                    e.mesh, e.mat,
                    p && p.ringPivot, p && p.fireShield, p && p.shield, p && p.fireRingBase, null, null
                );
                silScene.children.push(e.mesh);
            }
            silScene.overrideMaterial = this._silMatEnemy;
            renderer.render(silScene, this.camera);
            silScene.children.length = 0;
            drewAnyMask = true;
        }

        if (eliteEnemies.length > 0) {
            for (let i = 0; i < eliteEnemies.length; i++) {
                const e = eliteEnemies[i];
                const p = e.modelParts;
                this._hideNonBodyVfx(
                    e.mesh, e.mat,
                    p && p.ringPivot, p && p.fireShield, p && p.shield, p && p.fireRingBase, null, null
                );
                silScene.children.push(e.mesh);
            }
            silScene.overrideMaterial = this._silMatElite;
            renderer.render(silScene, this.camera);
            silScene.children.length = 0;
            drewAnyMask = true;
        }

        if (playerNearTree) {
            this._hideNonBodyVfx(
                pl.mesh, null,
                pl.shieldMesh, pl.shieldFloorRing, pl.glacialShieldMesh,
                pl.overheadCrystal, pl.relicPetsContainer, pl.bloodHaloGroup
            );
            silScene.children.push(pl.mesh);
            silScene.overrideMaterial = this._silMatPlayer;
            renderer.render(silScene, this.camera);
            silScene.children.length = 0;
            drewAnyMask = true;
        }

        for (let i = 0, len = hiddenTemp.length; i < len; i++) hiddenTemp[i].visible = true;
        hiddenTemp.length = 0;

        silScene.overrideMaterial = null;

        // Pass 3: disegna sul framebuffer finale SOLO il contorno netto (1 singolo quad fullscreen)
        if (drewAnyMask) {
            renderer.setRenderTarget(targetBuffer);
            renderer.render(this._silOverlayScene, this._silOverlayCam);
        }

        renderer.shadowMap.enabled = prevShadow;
        renderer.autoClear = prevAutoClear;
        renderer.setRenderTarget(prevTarget);
    },

   draw(drawDt = 1 / 60) {
        if(!this.scene || !this.uiCtx) return;
        const safeDrawDt = Math.min(0.1, Math.max(0.001, drawDt || (1 / 60)));
        if (this.camera) InteractiveGrassSystem.uniforms.uCamPos.value.copy(this.camera.position);

        this.syncParticleBatches();
        this.syncProjectileStreaks();
        this.syncProjectileGlows();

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
            this.renderTreeOcclusionSilhouettes(null);
        }

        let uiCleared = false;
        let uiDrew = false;
        const ensureUiCleared = () => {
            if (!uiCleared) {
                this.uiCtx.clearRect(0, 0, this.width, this.height);
                uiCleared = true;
            }
            uiDrew = true;
        };
        this._hpBarCount = 0;
        const uiScale = !isTouchDevice ? (AppSettings.pcUiScale || 1.0) : 1.0;

        // FIX CRITICO: Calcolo distanza sicura (usa la telecamera se il giocatore è morto/assente)
        let refX = this.player ? this.player.x : (this.camera ? this.camera.position.x : 0);
        let refY = this.player ? this.player.y : (this.camera ? this.camera.position.z : 0);
        let offCount = 0;
        const offPadding = 22 * uiScale;
        const tutWavesActive = !!(typeof TutorialSystem !== 'undefined' && TutorialSystem.isGuidedWavesActive && TutorialSystem.isGuidedWavesActive());

      for (let i = 0, len = this.enemies.length; i < len; i++) {
            let e = this.enemies[i];
            if (e.isDying) continue;

            let dx = refX - e.x;
            let dy = refY - e.y;
            let distToCamSq = (dx * dx) + (dy * dy);
            let projectedOnScreen = false;

            if (!(e.type === 'crystal' && !e.isBossNode)) {
                // Culling preventivo: usa _lastAuraType già calcolato in update()
                let isDamaged = (e.stats.hp < e.stats.maxHp);
                let auraType = e._lastAuraType;
                let hasMegaIcon = !!(e.isMegaElite && e.megaAffix);
                let hasJackpotIcon = !!e.isGolden;
                let isTutWaveEnemy = !!(e._tutWaveTag && tutWavesActive);

                if (isDamaged || auraType || e.isBoss || e.isMegaElite || e.isBossNode || hasJackpotIcon || isTutWaveEnemy) {
                    let maxUiDistSq = (e.isBoss || e.isMegaElite) ? 1800000 : 1000000;
                    if (distToCamSq < maxUiDistSq) {
                        let yOffset = e.isBoss ? (e.radius * 3.7) : (e.type === 'ring_walker' ? (e.radius * (e.isMegaElite ? 3.72 : 3.55)) : (e.radius + (e.isMegaElite ? 58 : (e.isElite ? 44 : 35))));
                        let pos = this.toScreenPosition(e.x, yOffset, e.y);
                        if (pos.z < 1 && pos.x >= offPadding && pos.x <= this.width - offPadding && pos.y >= offPadding && pos.y <= this.height - offPadding) {
                            projectedOnScreen = true;
                        }

                        if (pos.z < 1 && pos.x > -60 && pos.x < this.width + 60 && pos.y > -60 && pos.y < this.height + 60) {
                            if (isTutWaveEnemy && this.state === 'PLAYING' && pos.x > 18 && pos.x < this.width - 18 && pos.y > 18 && pos.y < this.height - 18) {
                                TutorialSystem.onEvent('wave_visible', e._tutWaveTag);
                            }
                            if (e.isMegaElite && this.state === 'PLAYING' && typeof TutorialSystem !== 'undefined' && TutorialSystem.enabled && !TutorialSystem.seen.mega_elite && pos.x > 0 && pos.x < this.width && pos.y > 0 && pos.y < this.height) {
                                TutorialSystem.onEvent('mega_elite');
                            }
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
                                ensureUiCleared();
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
            }

            if (this.player && !projectedOnScreen && !e.dead && e.type !== 'crystal' && e.angle !== undefined) {
                if (distToCamSq < (e.aggroRangeSq || 1000000)) {
                    let posOff = this.toScreenPosition(e.x, 20, e.y);
                    if (posOff.x < offPadding || posOff.x > this.width - offPadding || posOff.y < offPadding || posOff.y > this.height - offPadding || posOff.z > 1) {
                        if (offCount < this._offScreenEnemies.length) {
                            this._offScreenEnemies[offCount].enemy = e;
                            this._offScreenEnemies[offCount].dist = distToCamSq;
                            offCount++;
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
                            ensureUiCleared();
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
                                if (!isTouchDevice && !AppSettings.useMobileLimits) {
                                    this.uiCtx.save();
                                    this.uiCtx.globalAlpha = 0.32;
                                    this.uiCtx.strokeStyle = arcColor;
                                    this.uiCtx.lineWidth = 7.0;
                                    this.uiCtx.stroke();
                                    this.uiCtx.restore();
                                }
                                this.uiCtx.strokeStyle = arcColor;
                                this.uiCtx.lineWidth = 3.2;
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

                    ensureUiCleared();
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
            ensureUiCleared();
            const cnt = this._hpBarCount;
            if (!this._hpBarOrder || this._hpBarOrder.length < cnt) {
                this._hpBarOrder = new Int16Array(Math.max(128, cnt));
            }
            const order = this._hpBarOrder;
            for (let i = 0; i < cnt; i++) order[i] = i;
            // Ordina per priorità crescente (normali prima, Elite/MegaElite/Boss sopra) con insertion sort a zero allocazioni
            if (cnt > 1) {
                for (let i = 1; i < cnt; i++) {
                    const keyIdx = order[i];
                    const kb = this._hpBars[keyIdx];
                    const kPrio = kb.isBoss ? 3 : (kb.isMegaElite ? 2 : (kb.isElite ? 1 : 0));
                    let j = i - 1;
                    while (j >= 0) {
                        const jb = this._hpBars[order[j]];
                        const jPrio = jb.isBoss ? 3 : (jb.isMegaElite ? 2 : (jb.isElite ? 1 : 0));
                        if (jPrio > kPrio) { order[j + 1] = order[j]; j--; }
                        else break;
                    }
                    order[j + 1] = keyIdx;
                }
                // De-stacking leggero: evita la sovrapposizione verticale quando più nemici si ammassano
                const sepX = 34 * uiScale;
                const sepY = 10 * uiScale;
                for (let i = cnt - 2; i >= 0; i--) {
                    const b = this._hpBars[order[i]];
                    if (b.isBoss) continue;
                    let nudges = 0;
                    for (let k = i + 1; k < cnt && nudges < 3; k++) {
                        const other = this._hpBars[order[k]];
                        if (Math.abs(b.x - other.x) < sepX && Math.abs(b.y - other.y) < sepY) {
                            b.y = other.y - sepY;
                            nudges++;
                        }
                    }
                }
            }
            for(let oi=0; oi<cnt; oi++) {
                let b = this._hpBars[order[oi]];
                this.uiCtx.save();
                this.uiCtx.translate(Math.round(b.x), Math.round(b.y));
                if (uiScale !== 1) this.uiCtx.scale(uiScale, uiScale);
                if (b.isBoss) {

                    let w = 88;
                    let h = 9;
                    let bx = -w * 0.5;
                    let by = -6;

                    if (this._bossCatchupPct === undefined || this._bossCatchupPct < b.pct) this._bossCatchupPct = b.pct;
                    else this._bossCatchupPct += (b.pct - this._bossCatchupPct) * (1 - Math.exp(-safeDrawDt * 5.0));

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

                    // Tacca netta al 50% che segnala chiaramente la soglia della Fase II
                    this.uiCtx.fillStyle = 'rgba(5, 5, 10, 0.85)';
                    this.uiCtx.fillRect(bx + (w * 0.5) - 0.75, by, 1.5, h);

                    this.uiCtx.fillStyle = frameCol;
                    this.uiCtx.beginPath();
                    this.uiCtx.moveTo(0, by - 9);
                    this.uiCtx.lineTo(5, by - 4);
                    this.uiCtx.lineTo(0, by - 1);
                    this.uiCtx.lineTo(-5, by - 4);
                    this.uiCtx.closePath();
                    this.uiCtx.fill();

                    if (b.isStaggered) {
                        this.uiCtx.font = "800 10px system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";
                        this.uiCtx.textAlign = 'center';
                        this.uiCtx.strokeStyle = 'rgba(0, 0, 0, 0.92)';
                        this.uiCtx.lineWidth = 3;
                        const vulnLbl = getText('hud.bossVulnerable', null, 'VULNERABILE! +55%');
                        this.uiCtx.strokeText(vulnLbl, 0, by - 12);
                        this.uiCtx.fillStyle = '#fde047';
                        this.uiCtx.fillText(vulnLbl, 0, by - 12);
                    } else if (b.isCoreExposed) {
                        this.uiCtx.font = "800 10px system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";
                        this.uiCtx.textAlign = 'center';
                        this.uiCtx.strokeStyle = 'rgba(0, 0, 0, 0.92)';
                        this.uiCtx.lineWidth = 3;
                        const coreLbl = getText('hud.bossCoreExposed', null, 'NUCLEO ESPOSTO!');
                        this.uiCtx.strokeText(coreLbl, 0, by - 12);
                        this.uiCtx.fillStyle = '#fb923c';
                        this.uiCtx.fillText(coreLbl, 0, by - 12);
                    } else if (b.bossShieldCount > 0) {
                        let pipCol = b.bossElement === 'blue' ? '#38bdf8' : '#4ade80';
                        this.uiCtx.fillStyle = pipCol;
                        let startX = 10;
                        for (let p = 0; p < Math.min(2, b.bossShieldCount); p++) {
                            this.uiCtx.fillRect(startX + p * 8, by - 7, 6, 4);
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

       if (offCount > 0) ensureUiCleared();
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
                ensureUiCleared();
                textsDrawn++;
                this.uiCtx.globalAlpha = Math.max(0, progress);

                let targetSize = ft.size * (isTouchDevice ? 0.78 : uiScale);
                let dynamicScale = targetSize / 40.0;
                let rawScale = (ft.isCrit ? (1.5 - progress*0.5) : (1.2 - progress*0.2)) * dynamicScale * ft.scalePop;
                let finalScale = Math.max(0.28, Math.round(rawScale * 20) * 0.05);

                // Font sans nitido e ad alto contrasto sui testi piccoli di combattimento (leggibilità immediata su smartphone)
                let fontStr = ft.isCallout
                    ? `800 38px system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif`
                    : `800 38px system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif`;

                if (currentFont !== fontStr) { this.uiCtx.font = fontStr; currentFont = fontStr; }
                if (currentColor !== ft.color) { this.uiCtx.fillStyle = ft.color; currentColor = ft.color; }

                this.uiCtx.save();
                this.uiCtx.translate(Math.round(pos.x), Math.round(pos.y));
                this.uiCtx.scale(finalScale, finalScale);
                this.uiCtx.lineWidth = (isTouchDevice ? 3.2 : 3.4) / finalScale;
                this.uiCtx.strokeText(ft.text, 0, 0);
                this.uiCtx.fillText(ft.text, 0, 0);
                this.uiCtx.restore();
            }
        }
        this.uiCtx.globalAlpha = 1;

        if (typeof TutorialSystem !== 'undefined' && TutorialSystem.shouldPointToObelisk && TutorialSystem.shouldPointToObelisk()) {
            ensureUiCleared();
            this.drawObeliskPointer(uiScale);
        } else if (typeof TutorialSystem !== 'undefined' && TutorialSystem.shouldPointToClearTarget && TutorialSystem.shouldPointToClearTarget()) {
            ensureUiCleared();
            this.drawTutorialTargetPointer(uiScale);
        }

        if (!isTouchDevice && this.shouldShowPcReticle()) {
            ensureUiCleared();
            this.drawPcReticle(uiScale, safeDrawDt);
        }

        if (!uiDrew && this._uiCanvasDirty) {
            this.uiCtx.clearRect(0, 0, this.width, this.height);
            this._uiCanvasDirty = false;
        } else if (uiDrew) {
            this._uiCanvasDirty = true;
        }

        const isPlayingHud = (this.state === 'PLAYING' || this.state === 'WARPING_OUT');
        const hasBarFx = isPlayingHud && (this._hudFloorProgress > 0.02);
        const hasAmbientHudFx = isPlayingHud && !AppSettings.isLow && (
            (this.ultimateCharge >= 100 && !this.ultimateActive) ||
            (this.combo >= 15) ||
            (this.player && this.player.totemCooldown <= 0 && (this.player.overdrive || (this.player.essenceList && this.player.essenceList.length >= 3)))
        );
        if ((hasBarFx || hasAmbientHudFx) && !this._hudDustPool) this.initHudDust();
        if (this._hudDustActive > 0 || this._hudBarSparkActive > 0 || this._hudBurstActive > 0 || this._hudRingActive > 0 || hasBarFx || hasAmbientHudFx || this._hudPulseXp > 0 || this._hudPulseCoin > 0 || this._hudFxDirty) {
            this.updateAndDrawHudDust(safeDrawDt);
        }
    },

    /* ===== POLVERE MAGICA MAGNETICA XP & MONETE + SCINTILLE BARRA LIVELLO + BURST & AURE HUD (POOL STATICO ZERO-GC) ===== */
    initHudDust() {
        if (this._hudDustPool) return;
        const POOL_SIZE = 48;
        this._hudDustPool = new Array(POOL_SIZE);
        for (let i = 0; i < POOL_SIZE; i++) {
            this._hudDustPool[i] = {
                active: false, type: 0,
                x0: 0, y0: 0, cx: 0, cy: 0, tx: 0, ty: 0,
                px: 0, py: 0, t: 0, dur: 0.44, size: 2.3, shade: 0
            };
        }
        const BAR_SPARK_POOL = 28;
        this._hudBarSparks = new Array(BAR_SPARK_POOL);
        for (let i = 0; i < BAR_SPARK_POOL; i++) {
            this._hudBarSparks[i] = {
                active: false, x: 0, y: 0, vx: 0, vy: 0,
                life: 0, maxLife: 0.65, size: 1.8, shade: 0, phase: 0, isTip: false
            };
        }
        const BURST_POOL = 42;
        this._hudBursts = new Array(BURST_POOL);
        for (let i = 0; i < BURST_POOL; i++) {
            this._hudBursts[i] = {
                active: false, x: 0, y: 0, vx: 0, vy: 0,
                life: 0, maxLife: 0.5, size: 2.0, col: '#fde047', glow: 'rgba(250, 204, 21, 0.36)', drag: 2.2
            };
        }
        const RING_POOL = 8;
        this._hudRings = new Array(RING_POOL);
        for (let i = 0; i < RING_POOL; i++) {
            this._hudRings[i] = {
                active: false, x: 0, y: 0, r0: 14, r1: 36,
                life: 0, maxLife: 0.38, col: '#fde047', lw: 2.6
            };
        }
        this._hudDustCursor = 0;
        this._hudDustActive = 0;
        this._hudBarSparkCursor = 0;
        this._hudBarSparkActive = 0;
        this._hudBurstCursor = 0;
        this._hudBurstActive = 0;
        this._hudRingCursor = 0;
        this._hudRingActive = 0;
        this._hudBarEmitAcc = 0;
        this._hudUltEmitAcc = 0;
        this._hudTotemEmitAcc = 0;
        this._hudComboEmitAcc = 0;
        this._hudBarTime = 0;
        this._hudLastXpSquash = 0;
        this._hudLastCoinSquash = 0;
        this._hudFloorProgress = this._hudFloorProgress || 0;
        this._hudPulseXp = 0;
        this._hudPulseCoin = 0;
        this._hudFxDirty = false;
        this._hudDustTargets = {
            xpX: 48, xpY: 48,
            coinX: 280, coinY: 88,
            barX: 24, barY: 96, barW: 0, barH: 8,
            ultX: 0, ultY: 0, ultR: 26,
            totemX: 0, totemY: 0, totemR: 26,
            comboX: 0, comboY: 0, comboW: 0,
            dirty: true, lastRefresh: 0
        };

        let cv = document.getElementById('hudFxCanvas');
        if (!cv) {
            cv = document.createElement('canvas');
            cv.id = 'hudFxCanvas';
            cv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:60;';
            document.body.appendChild(cv);
        }
        this.hudFxCanvas = cv;
        this.hudFxCtx = cv.getContext('2d');
        this.resizeHudFxCanvas();
    },

    resizeHudFxCanvas() {
        if (this._hudDustTargets) this._hudDustTargets.dirty = true;
        if (!this.hudFxCanvas || !this.hudFxCtx) return;
        const vp = (typeof AppSettings !== 'undefined' && AppSettings.getViewportSize)
            ? AppSettings.getViewportSize()
            : { width: window.innerWidth || this.width || 1, height: window.innerHeight || this.height || 1 };
        const vw = Math.max(1, vp.width || this.width || 1);
        const vh = Math.max(1, vp.height || this.height || 1);
        const dpr = Math.min(window.devicePixelRatio || 1, isTouchDevice ? 1.25 : 1.5);
        this.hudFxCanvas.width = Math.floor(vw * dpr);
        this.hudFxCanvas.height = Math.floor(vh * dpr);
        this._hudFxW = vw;
        this._hudFxH = vh;
        this.hudFxCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    },

    _rectToHudFx(el, canvasRect) {
        if (!el || !canvasRect) return null;
        const r = el.getBoundingClientRect();
        if (r.width <= 1 || r.height <= 1) return null;
        const out = this._hudRectTmp || (this._hudRectTmp = { x: 0, y: 0, w: 0, h: 0 });
        const forceLand = (typeof AppSettings !== 'undefined' && AppSettings.isForcedLandscapeRotation && AppSettings.isForcedLandscapeRotation());
        const forcePort = (typeof AppSettings !== 'undefined' && AppSettings.isForcedPortraitRotation && AppSettings.isForcedPortraitRotation());
        if (forceLand) {
            out.x = r.top - canvasRect.top;
            out.y = canvasRect.right - r.right;
            out.w = r.height;
            out.h = r.width;
            return out;
        }
        if (forcePort) {
            out.x = canvasRect.bottom - r.bottom;
            out.y = r.left - canvasRect.left;
            out.w = r.height;
            out.h = r.width;
            return out;
        }
        out.x = r.left - canvasRect.left;
        out.y = r.top - canvasRect.top;
        out.w = r.width;
        out.h = r.height;
        return out;
    },

    refreshHudDustTargets() {
        const tg = this._hudDustTargets;
        if (!tg || !this.hudFxCanvas) return;
        if (!tg.dirty && tg.barW > 8) return;
        const now = performance.now();
        if (!tg.dirty && (now - tg.lastRefresh) < 350) return;
        const canvasRect = this.hudFxCanvas.getBoundingClientRect();
        if (!canvasRect || canvasRect.width <= 1 || canvasRect.height <= 1) return;

        const xpEl = document.getElementById('hud-level-badge');
        const coinEl = document.getElementById('hud-coins-card');
        const floorBarEl = document.getElementById('ui-floor-progress');
        const ultEl = document.getElementById('btn-ult');
        const totemEl = document.getElementById('btn-totem');
        const comboEl = document.getElementById('combo-text');

        const xpBox = this._rectToHudFx(xpEl, canvasRect);
        if (xpBox && xpBox.w > 4 && xpBox.h > 4) {
            tg.xpX = xpBox.x + xpBox.w * 0.5;
            tg.xpY = xpBox.y + xpBox.h * 0.5;
        }
        const coinBox = this._rectToHudFx(coinEl, canvasRect);
        if (coinBox && coinBox.w > 4 && coinBox.h > 4) {
            tg.coinX = coinBox.x + coinBox.w * 0.5;
            tg.coinY = coinBox.y + coinBox.h * 0.5;
        }
        const barBox = floorBarEl ? this._rectToHudFx(floorBarEl.parentElement, canvasRect) : null;
        if (barBox && barBox.w > 8 && barBox.h > 2) {
            tg.barX = barBox.x;
            tg.barY = barBox.y + barBox.h * 0.5;
            tg.barW = barBox.w;
            tg.barH = barBox.h;
        }
        const ultBox = this._rectToHudFx(ultEl, canvasRect);
        if (ultBox && ultBox.w > 8) {
            tg.ultX = ultBox.x + ultBox.w * 0.5;
            tg.ultY = ultBox.y + ultBox.h * 0.5;
            tg.ultR = ultBox.w * 0.5;
        }
        const totemBox = this._rectToHudFx(totemEl, canvasRect);
        if (totemBox && totemBox.w > 8) {
            tg.totemX = totemBox.x + totemBox.w * 0.5;
            tg.totemY = totemBox.y + totemBox.h * 0.5;
            tg.totemR = totemBox.w * 0.5;
        }
        const comboBox = this._rectToHudFx(comboEl, canvasRect);
        if (comboBox && comboBox.w > 4) {
            tg.comboX = comboBox.x + comboBox.w * 0.5;
            tg.comboY = comboBox.y + comboBox.h * 0.35;
            tg.comboW = comboBox.w;
        }
        tg.dirty = false;
        tg.lastRefresh = now;
    },

    _pushHudSpark(x, y, vx, vy, maxLife, size, col, glow, drag = 2.0) {
        if (!this._hudBursts) return;
        const pool = this._hudBursts;
        const s = pool[this._hudBurstCursor];
        this._hudBurstCursor = (this._hudBurstCursor + 1) % pool.length;
        if (!s.active) this._hudBurstActive++;
        s.active = true;
        s.x = x; s.y = y; s.vx = vx; s.vy = vy;
        s.life = 0; s.maxLife = maxLife; s.size = size;
        s.col = col; s.glow = glow; s.drag = drag;
    },

    _pushHudRing(x, y, r0, r1, maxLife, col, lw = 2.5) {
        if (!this._hudRings) return;
        const pool = this._hudRings;
        const rg = pool[this._hudRingCursor];
        this._hudRingCursor = (this._hudRingCursor + 1) % pool.length;
        if (!rg.active) this._hudRingActive++;
        rg.active = true;
        rg.x = x; rg.y = y; rg.r0 = r0; rg.r1 = r1;
        rg.life = 0; rg.maxLife = maxLife; rg.col = col; rg.lw = lw;
    },

    spawnHudBurst(targetElOrKey, col = '#fde047', count = 10, ringR = 26) {
        if (this.state !== 'PLAYING' && this.state !== 'WARPING_OUT') return;
        if (!this._hudDustPool) this.initHudDust();
        this.refreshHudDustTargets();

        let cx = 0, cy = 0, valid = false;
        const tg = this._hudDustTargets;
        if (typeof targetElOrKey === 'string') {
            if (targetElOrKey === 'level' && tg) { cx = tg.xpX; cy = tg.xpY; valid = true; }
            else if (targetElOrKey === 'coin' && tg) { cx = tg.coinX; cy = tg.coinY; valid = true; }
            else if (targetElOrKey === 'bar' && tg && tg.barW > 8) { cx = tg.barX + tg.barW; cy = tg.barY; valid = true; }
            else if (targetElOrKey === 'ult' && tg && tg.ultX > 0) { cx = tg.ultX; cy = tg.ultY; valid = true; }
            else if (targetElOrKey === 'totem' && tg && tg.totemX > 0) { cx = tg.totemX; cy = tg.totemY; valid = true; }
            else {
                const el = document.getElementById(targetElOrKey);
                if (el && this.hudFxCanvas) {
                    const box = this._rectToHudFx(el, this.hudFxCanvas.getBoundingClientRect());
                    if (box) { cx = box.x + box.w * 0.5; cy = box.y + box.h * 0.5; valid = true; }
                }
            }
        } else if (targetElOrKey && this.hudFxCanvas) {
            const box = this._rectToHudFx(targetElOrKey, this.hudFxCanvas.getBoundingClientRect());
            if (box) { cx = box.x + box.w * 0.5; cy = box.y + box.h * 0.5; valid = true; }
        }
        if (!valid) return;

        this._pushHudRing(cx, cy, Math.max(8, ringR * 0.52), ringR * 1.48, 0.42, col, 2.8);
        const n = AppSettings.isLow ? Math.min(5, count) : Math.min(16, count);
        for (let i = 0; i < n; i++) {
            const a = (Math.PI * 2 * i) / n + (Math.random() - 0.5) * 0.36;
            const spd = 48 + Math.random() * 88;
            this._pushHudSpark(
                cx + Math.cos(a) * (ringR * 0.28),
                cy + Math.sin(a) * (ringR * 0.28),
                Math.cos(a) * spd,
                Math.sin(a) * spd - 10,
                0.34 + Math.random() * 0.26,
                1.6 + Math.random() * 1.4,
                i % 3 === 0 ? '#ffffff' : col,
                col,
                3.2
            );
        }
    },

    spawnHudDust(kind, worldX, worldY, count = 6) {
        if (this.state !== 'PLAYING' && this.state !== 'WARPING_OUT') return;
        if (!this._hudDustPool) this.initHudDust();
        this.refreshHudDustTargets();

        const isCoin = (kind === 'coin');
        const tg = this._hudDustTargets;
        const tx = isCoin ? tg.coinX : tg.xpX;
        const ty = isCoin ? tg.coinY : tg.xpY;
        const vw = this._hudFxW || this.width || 1280;
        const vh = this._hudFxH || this.height || 720;

        // Direzione orizzontale morbida dalla fonte, ma origine SEMPRE confinata nella fascia alta vicino all'HUD
        // (mai traiettorie che attraversano l'intera arena di combattimento)
        let dirBiasX = 0.45;
        if (typeof worldX === 'number' && typeof worldY === 'number' && this.camera && this.toScreenPosition) {
            const sp = this.toScreenPosition(worldX, isCoin ? 18 : 26, worldY);
            if (sp && sp.z < 1) {
                const scaleX = vw / Math.max(1, this.width);
                const rawX = sp.x * scaleX;
                dirBiasX = Math.max(-0.25, Math.min(1.0, (rawX - tx) / Math.max(160, vw * 0.48)));
            }
        }

        const maxHorizReach = Math.min(155, vw * 0.26);
        const anchorX = Math.max(20, Math.min(vw - 24, tx + 22 + dirBiasX * maxHorizReach));
        const maxTopBandY = Math.min(vh * 0.24, ty + 112);
        const anchorY = Math.min(maxTopBandY, ty + 54 + Math.random() * 34);

        const n = AppSettings.isLow ? Math.min(4, Math.max(2, count - 2)) : Math.min(10, count);
        const pool = this._hudDustPool;
        const poolLen = pool.length;

        for (let i = 0; i < n; i++) {
            const p = pool[this._hudDustCursor];
            this._hudDustCursor = (this._hudDustCursor + 1) % poolLen;
            if (!p.active) this._hudDustActive++;

            const angle = Math.random() * Math.PI * 2;
            const spreadX = 14 + Math.random() * 28;
            const spreadY = 8 + Math.random() * 20;
            const x0 = Math.max(12, Math.min(vw - 12, anchorX + Math.cos(angle) * spreadX));
            const y0 = Math.max(ty + 18, Math.min(maxTopBandY + 14, anchorY + Math.sin(angle) * spreadY));

            // Arco magnetico compatto e leggiadro nella fascia alta verso il target HUD
            const dx = tx - x0;
            const dy = ty - y0;
            const arcSide = (Math.random() < 0.5 ? -1 : 1) * (16 + Math.random() * 28);
            const len = Math.max(1, Math.hypot(dx, dy));
            const nx = -dy / len;
            const ny = dx / len;

            p.active = true;
            p.type = isCoin ? 1 : 0;
            p.x0 = x0;
            p.y0 = y0;
            p.px = x0;
            p.py = y0;
            p.tx = tx + (Math.random() - 0.5) * 9;
            p.ty = ty + (Math.random() - 0.5) * 9;
            p.cx = x0 + dx * (0.38 + Math.random() * 0.22) + nx * arcSide;
            p.cy = y0 + dy * (0.38 + Math.random() * 0.22) + ny * arcSide;
            p.t = -(i * 0.020);
            p.dur = (isCoin ? 0.34 : 0.40) + Math.random() * 0.14;
            p.size = (isCoin ? 1.85 : 2.0) + Math.random() * 1.7;
            p.shade = Math.random();
        }
    },

    updateAndDrawHudDust(dt) {
        const ctx = this.hudFxCtx;
        if (!ctx) return;
        const w = this._hudFxW || this.width || 1280;
        const h = this._hudFxH || this.height || 720;

        if (this.state !== 'PLAYING' && this.state !== 'WARPING_OUT') {
            if (this._hudFxDirty) {
                ctx.clearRect(0, 0, w, h);
                this._hudFxDirty = false;
            }
            if (this._hudDustActive > 0 && this._hudDustPool) {
                for (let i = 0; i < this._hudDustPool.length; i++) this._hudDustPool[i].active = false;
                this._hudDustActive = 0;
            }
            if (this._hudBarSparkActive > 0 && this._hudBarSparks) {
                for (let i = 0; i < this._hudBarSparks.length; i++) this._hudBarSparks[i].active = false;
                this._hudBarSparkActive = 0;
            }
            if (this._hudBurstActive > 0 && this._hudBursts) {
                for (let i = 0; i < this._hudBursts.length; i++) this._hudBursts[i].active = false;
                this._hudBurstActive = 0;
            }
            if (this._hudRingActive > 0 && this._hudRings) {
                for (let i = 0; i < this._hudRings.length; i++) this._hudRings[i].active = false;
                this._hudRingActive = 0;
            }
            this._hudBarEmitAcc = 0;
            this._hudUltEmitAcc = 0;
            this._hudTotemEmitAcc = 0;
            this._hudComboEmitAcc = 0;
            this._hudPulseXp = 0;
            this._hudPulseCoin = 0;
            return;
        }

        ctx.clearRect(0, 0, w, h);
        this.refreshHudDustTargets();

        let anyDrawn = false;
        const tg = this._hudDustTargets;

        // 1. Effetto particellare magico crescente sulla Barra di Progressione Livello/Piano (con aura oro-viola al 100% Portale Aperto)
        const prog = Math.max(0, Math.min(1, this._hudFloorProgress || 0));
        if (tg && tg.barW > 8 && (prog > 0.02 || this._hudBarSparkActive > 0)) {
            this._hudBarTime = (this._hudBarTime || 0) + dt;
            const isPortalReady = prog >= 0.995;
            const intensity = isPortalReady ? 1.15 : Math.pow(prog, 1.35);
            const fillW = tg.barW * prog;
            const tipX = tg.barX + fillW;
            const barY = tg.barY;
            const isCorrupt = !!this.isCorrupted;
            const isBoss = !!this.isBossFloor;

            // Palette magica coerente con lo stato del piano (+ oro-viola radioso a Portale Aperto!)
            const glowCol = isPortalReady
                ? 'rgba(250, 204, 21, 0.44)'
                : (isBoss ? 'rgba(251, 113, 133, 0.36)' : (isCorrupt ? 'rgba(232, 121, 249, 0.42)' : 'rgba(168, 85, 247, 0.38)'));
            const auraCol = isPortalReady
                ? 'rgba(216, 180, 254, 0.50)'
                : (isBoss ? 'rgba(251, 191, 36, 0.44)' : (isCorrupt ? 'rgba(244, 114, 182, 0.46)' : 'rgba(56, 189, 248, 0.42)'));
            const coreCol = isPortalReady ? '#fffbeb' : (isBoss ? '#fef3c7' : (isCorrupt ? '#fdf4ff' : '#f0f9ff'));

            // Emissione scintille proporzionale al riempimento della barra
            if (prog > 0.02 && this._hudBarSparks) {
                const rate = AppSettings.isLow ? (1.6 + intensity * 10.5) : (2.8 + intensity * 26.0);
                this._hudBarEmitAcc = Math.min(4, (this._hudBarEmitAcc || 0) + dt * rate);
                const sparks = this._hudBarSparks;
                const sLen = sparks.length;
                while (this._hudBarEmitAcc >= 1) {
                    this._hudBarEmitAcc -= 1;
                    const s = sparks[this._hudBarSparkCursor];
                    this._hudBarSparkCursor = (this._hudBarSparkCursor + 1) % sLen;
                    if (!s.active) this._hudBarSparkActive++;

                    const fromTip = (Math.random() < 0.62);
                    const spawnX = fromTip
                        ? (tipX - Math.random() * Math.min(12, fillW))
                        : (tg.barX + 3 + Math.random() * Math.max(2, fillW - 4));
                    s.active = true;
                    s.isTip = fromTip;
                    s.x = spawnX;
                    s.y = barY + (Math.random() - 0.5) * (tg.barH + 2);
                    s.vx = (fromTip ? (6 + Math.random() * 20) : ((Math.random() - 0.45) * 14)) * (0.65 + intensity * 0.85);
                    s.vy = -(10 + Math.random() * 18) * (0.55 + intensity * 1.15);
                    s.life = 0;
                    s.maxLife = (0.36 + Math.random() * 0.42) * (0.85 + intensity * 0.45);
                    s.size = (1.05 + Math.random() * 1.15) * (0.72 + intensity * 0.92);
                    s.shade = Math.random();
                    s.phase = Math.random() * Math.PI * 2;
                }
            }

            // Bagliore magico crescente lungo la punta della barra (alone morbido senza croce/segno +)
            if (prog > 0.03) {
                const pulse = 0.84 + 0.16 * Math.sin(this._hudBarTime * (5.5 + intensity * 6.5));
                const tipRadius = (4.2 + intensity * 10.5) * pulse;
                ctx.globalAlpha = (0.18 + intensity * 0.65) * pulse;
                ctx.fillStyle = glowCol;
                ctx.beginPath();
                ctx.arc(tipX, barY, tipRadius, 0, Math.PI * 2);
                ctx.fill();

                ctx.globalAlpha = (0.28 + intensity * 0.64) * pulse;
                ctx.fillStyle = auraCol;
                ctx.beginPath();
                ctx.arc(tipX, barY, tipRadius * 0.48, 0, Math.PI * 2);
                ctx.fill();

                ctx.globalAlpha = (0.24 + intensity * 0.58) * pulse;
                ctx.fillStyle = coreCol;
                ctx.beginPath();
                ctx.arc(tipX, barY, Math.max(1.2, tipRadius * 0.22), 0, Math.PI * 2);
                ctx.fill();
                anyDrawn = true;
            }

            // Aggiornamento e disegno delle scintille magiche della barra
            if (this._hudBarSparkActive > 0 && this._hudBarSparks) {
                const sparks = this._hudBarSparks;
                for (let i = 0, len = sparks.length; i < len; i++) {
                    const s = sparks[i];
                    if (!s.active) continue;
                    s.life += dt;
                    if (s.life >= s.maxLife) {
                        s.active = false;
                        this._hudBarSparkActive--;
                        continue;
                    }
                    const u = s.life / s.maxLife;
                    const flutter = Math.sin(this._hudBarTime * 9.5 + s.phase) * 12;
                    s.x += (s.vx + flutter) * dt;
                    s.y += s.vy * dt;
                    s.vy *= (1 - Math.min(0.6, dt * 1.4));

                    const fadeIn = u < 0.18 ? (u / 0.18) : 1;
                    const fadeOut = 1 - u * u;
                    const alpha = fadeIn * fadeOut * (0.42 + intensity * 0.58);
                    const rad = s.size * (1.15 - u * 0.55);

                    ctx.globalAlpha = alpha * 0.72;
                    ctx.fillStyle = s.shade > 0.45 ? auraCol : glowCol;
                    ctx.beginPath();
                    ctx.arc(s.x, s.y, rad * 2.2, 0, Math.PI * 2);
                    ctx.fill();

                    ctx.globalAlpha = alpha;
                    ctx.fillStyle = coreCol;
                    ctx.beginPath();
                    ctx.arc(s.x, s.y, Math.max(0.65, rad * 0.78), 0, Math.PI * 2);
                    ctx.fill();
                    anyDrawn = true;
                }
            }
        }

        // 2. Polvere magica magnetica XP & Monete (fascia alta HUD -> target)
        const pool = this._hudDustPool;
        if (pool && this._hudDustActive > 0) {
            ctx.lineCap = 'round';
            for (let i = 0, len = pool.length; i < len; i++) {
                const p = pool[i];
                if (!p.active) continue;

                p.t += dt / p.dur;
                if (p.t < 0) {
                    anyDrawn = true;
                    continue;
                }
                if (p.t >= 1) {
                    p.active = false;
                    this._hudDustActive--;
                    const nowMs = performance.now();
                    if (p.type === 1) {
                        this._hudPulseCoin = 1.0;
                        if (nowMs - (this._hudLastCoinSquash || 0) > 130 && typeof UI !== 'undefined' && UI.triggerPulseClass && UI.els && UI.els.coinsCard) {
                            this._hudLastCoinSquash = nowMs;
                            UI.triggerPulseClass(UI.els.coinsCard, 'anim-hud-elastic');
                        }
                    } else {
                        this._hudPulseXp = 1.0;
                        if (nowMs - (this._hudLastXpSquash || 0) > 150 && typeof UI !== 'undefined' && UI.triggerPulseClass && UI.els && UI.els.levelBadge) {
                            this._hudLastXpSquash = nowMs;
                            UI.triggerPulseClass(UI.els.levelBadge, 'anim-hud-elastic');
                        }
                    }
                    continue;
                }

                // Curva di accelerazione magnetica (materializzazione morbida -> risucchio rapido sul target)
                const rawT = p.t;
                const u = rawT * rawT * (1.85 - 0.85 * rawT);
                const inv = 1 - u;
                const x = inv * inv * p.x0 + 2 * inv * u * p.cx + u * u * p.tx;
                const y = inv * inv * p.y0 + 2 * inv * u * p.cy + u * u * p.ty;

                const fadeIn = rawT < 0.24 ? (rawT / 0.24) : 1;
                const fadeOut = rawT > 0.84 ? ((1 - rawT) / 0.16) : 1;
                const alpha = fadeIn * fadeOut;
                const r = p.size * (0.72 + 0.45 * (1 - u));

                // Scia luminosa di polvere
                ctx.strokeStyle = p.type === 1
                    ? (p.shade > 0.5 ? 'rgba(253, 224, 71, 0.52)' : 'rgba(251, 191, 36, 0.46)')
                    : (p.shade > 0.5 ? 'rgba(103, 232, 249, 0.54)' : 'rgba(56, 189, 248, 0.48)');
                ctx.lineWidth = Math.max(1.1, r * 0.85);
                ctx.globalAlpha = alpha * 0.72;
                ctx.beginPath();
                ctx.moveTo(p.px, p.py);
                ctx.lineTo(x, y);
                ctx.stroke();

                // Alone morbido + scintilla bianca centrale (zero shadowBlur)
                ctx.fillStyle = p.type === 1 ? 'rgba(250, 204, 21, 0.34)' : 'rgba(56, 189, 248, 0.36)';
                ctx.globalAlpha = alpha;
                ctx.beginPath();
                ctx.arc(x, y, r * 2.25, 0, Math.PI * 2);
                ctx.fill();

                ctx.fillStyle = p.type === 1 ? '#fef9c3' : '#ecfeff';
                ctx.beginPath();
                ctx.arc(x, y, r * 0.85, 0, Math.PI * 2);
                ctx.fill();

                p.px = x;
                p.py = y;
                anyDrawn = true;
            }
        }

        // 3. Anello di assorbimento luminoso sul cerchio XP e sul counter Monete all'impatto
        if (this._hudPulseXp > 0 && tg) {
            this._hudPulseXp = Math.max(0, this._hudPulseXp - dt * 3.8);
            const k = 1 - this._hudPulseXp;
            ctx.globalAlpha = this._hudPulseXp * 0.82;
            ctx.strokeStyle = '#67e8f9';
            ctx.lineWidth = 2.6 * this._hudPulseXp + 0.8;
            ctx.beginPath();
            ctx.arc(tg.xpX, tg.xpY, 16 + k * 20, 0, Math.PI * 2);
            ctx.stroke();
            anyDrawn = true;
        }
        if (this._hudPulseCoin > 0 && tg) {
            this._hudPulseCoin = Math.max(0, this._hudPulseCoin - dt * 4.2);
            const k = 1 - this._hudPulseCoin;
            ctx.globalAlpha = this._hudPulseCoin * 0.85;
            ctx.strokeStyle = '#fde047';
            ctx.lineWidth = 2.4 * this._hudPulseCoin + 0.8;
            ctx.beginPath();
            ctx.arc(tg.coinX, tg.coinY, 11 + k * 17, 0, Math.PI * 2);
            ctx.stroke();
            anyDrawn = true;
        }

        // 4. Scintille ambientali leggere su Ultima pronta, Mega Totem pronto e Combo alta (x15+)
        if (this.state === 'PLAYING' && !AppSettings.isLow && tg) {
            if (this.ultimateCharge >= 100 && !this.ultimateActive && tg.ultX > 8) {
                this._hudUltEmitAcc = Math.min(3, (this._hudUltEmitAcc || 0) + dt * 4.2);
                while (this._hudUltEmitAcc >= 1) {
                    this._hudUltEmitAcc -= 1;
                    const a = Math.random() * Math.PI * 2;
                    const rad = tg.ultR + 2 + Math.random() * 4;
                    this._pushHudSpark(
                        tg.ultX + Math.cos(a) * rad,
                        tg.ultY + Math.sin(a) * rad,
                        Math.cos(a) * 10,
                        -(16 + Math.random() * 18),
                        0.52 + Math.random() * 0.34,
                        1.4 + Math.random() * 1.0,
                        Math.random() < 0.4 ? '#fae8ff' : '#e879f9',
                        '#c084fc',
                        1.2
                    );
                }
            }
            if (this.player && this.player.totemCooldown <= 0 && tg.totemX > 8 && (this.player.overdrive || (this.player.essenceList && this.player.essenceList.length >= 3))) {
                const cast = this.player.resolveTotemCast ? this.player.resolveTotemCast() : null;
                if (cast && (cast.tier === 'mega' || cast.tier === 'chroma')) {
                    this._hudTotemEmitAcc = Math.min(3, (this._hudTotemEmitAcc || 0) + dt * 3.6);
                    const tCol = cast.tier === 'chroma'
                        ? (Math.random() < 0.33 ? '#fb7185' : (Math.random() < 0.5 ? '#38bdf8' : '#4ade80'))
                        : (cast.elem === 'red' ? '#fb7185' : (cast.elem === 'blue' ? '#38bdf8' : '#4ade80'));
                    while (this._hudTotemEmitAcc >= 1) {
                        this._hudTotemEmitAcc -= 1;
                        const a = Math.random() * Math.PI * 2;
                        const rad = tg.totemR + 2 + Math.random() * 3;
                        this._pushHudSpark(
                            tg.totemX + Math.cos(a) * rad,
                            tg.totemY + Math.sin(a) * rad,
                            Math.cos(a) * 9,
                            -(14 + Math.random() * 16),
                            0.50 + Math.random() * 0.30,
                            1.35 + Math.random() * 0.9,
                            '#ffffff',
                            tCol,
                            1.2
                        );
                    }
                }
            }
            if (this.combo >= 15 && tg.comboW > 4) {
                const cRate = Math.min(7.5, 2.2 + (this.combo - 15) * 0.14);
                this._hudComboEmitAcc = Math.min(3, (this._hudComboEmitAcc || 0) + dt * cRate);
                const cCol = this.combo >= 45 ? '#f472b6' : (this.combo >= 28 ? '#fb7185' : '#fbbf24');
                while (this._hudComboEmitAcc >= 1) {
                    this._hudComboEmitAcc -= 1;
                    this._pushHudSpark(
                        tg.comboX + (Math.random() - 0.5) * Math.max(24, tg.comboW * 0.9),
                        tg.comboY + (Math.random() - 0.5) * 14,
                        (Math.random() - 0.5) * 18,
                        -(20 + Math.random() * 24),
                        0.42 + Math.random() * 0.32,
                        1.3 + Math.random() * 1.1,
                        '#fffbeb',
                        cCol,
                        1.4
                    );
                }
            }
        }

        // 5. Disegno Burst scintille & Anelli espansivi HUD (Level Up, Skill Pronta, Portale 100%, Aure)
        if (this._hudRingActive > 0 && this._hudRings) {
            const rings = this._hudRings;
            for (let i = 0, len = rings.length; i < len; i++) {
                const rg = rings[i];
                if (!rg.active) continue;
                rg.life += dt;
                if (rg.life >= rg.maxLife) {
                    rg.active = false;
                    this._hudRingActive--;
                    continue;
                }
                const u = rg.life / rg.maxLife;
                const ease = 1 - (1 - u) * (1 - u);
                const rad = rg.r0 + (rg.r1 - rg.r0) * ease;
                ctx.globalAlpha = (1 - u) * 0.88;
                ctx.strokeStyle = rg.col;
                ctx.lineWidth = Math.max(0.8, rg.lw * (1 - u * 0.65));
                ctx.beginPath();
                ctx.arc(rg.x, rg.y, rad, 0, Math.PI * 2);
                ctx.stroke();
                anyDrawn = true;
            }
        }
        if (this._hudBurstActive > 0 && this._hudBursts) {
            const sparks = this._hudBursts;
            for (let i = 0, len = sparks.length; i < len; i++) {
                const s = sparks[i];
                if (!s.active) continue;
                s.life += dt;
                if (s.life >= s.maxLife) {
                    s.active = false;
                    this._hudBurstActive--;
                    continue;
                }
                const u = s.life / s.maxLife;
                const damp = Math.max(0.2, 1 - dt * s.drag);
                s.vx *= damp;
                s.vy *= damp;
                s.x += s.vx * dt;
                s.y += s.vy * dt;

                const alpha = (u < 0.14 ? u / 0.14 : 1) * (1 - u * u);
                const rad = s.size * (1.1 - u * 0.55);
                ctx.globalAlpha = alpha * 0.42;
                ctx.fillStyle = s.glow;
                ctx.beginPath();
                ctx.arc(s.x, s.y, rad * 2.3, 0, Math.PI * 2);
                ctx.fill();

                ctx.globalAlpha = alpha;
                ctx.fillStyle = s.col;
                ctx.beginPath();
                ctx.arc(s.x, s.y, Math.max(0.6, rad * 0.85), 0, Math.PI * 2);
                ctx.fill();
                anyDrawn = true;
            }
        }

        ctx.globalAlpha = 1;
        this._hudFxDirty = anyDrawn;
    },

    drawObeliskPointer(uiScale) {
        if (!this.uiCtx || !this.player || !this.auras || this.auras.length === 0) return;
        let best = null, bestDistSq = Infinity;
        for (let i = 0; i < this.auras.length; i++) {
            const a = this.auras[i];
            if (!a || !a.active || a.captured) continue;
            const dSq = MathUtils.distanceSq(this.player, a);
            if (dSq < bestDistSq) { bestDistSq = dSq; best = a; }
        }
        if (!best) return;
        const pos = this.toScreenPosition(best.x, 78, best.y);
        const pad = 42 * uiScale;
        const onScreen = (pos.z < 1 && pos.x >= pad && pos.x <= this.width - pad && pos.y >= pad && pos.y <= this.height - pad);
        const pulse = 0.5 + 0.5 * Math.sin((this.playTime || 0) * 7.5);
        const ctx = this.uiCtx;
        ctx.save();
        if (onScreen) {
            const bob = Math.sin((this.playTime || 0) * 6.5) * 6 * uiScale;
            const px = Math.round(pos.x);
            const py = Math.round(pos.y - 24 * uiScale + bob);
            ctx.translate(px, py);
            ctx.fillStyle = '#22d3ee';
            ctx.strokeStyle = '#041e2e';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.moveTo(0, 12 * uiScale);
            ctx.lineTo(-9 * uiScale, -4 * uiScale);
            ctx.lineTo(9 * uiScale, -4 * uiScale);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            ctx.font = `800 ${Math.round(11 * uiScale)}px system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif`;
            ctx.textAlign = 'center';
            ctx.fillStyle = '#e0f2fe';
            const obLabelTop = getText('hud.pointerObelisk', null, 'OBELISCO');
            ctx.strokeText(obLabelTop, 0, -10 * uiScale);
            ctx.fillText(obLabelTop, 0, -10 * uiScale);
        } else {
            const cx = this.width * 0.5;
            const cy = this.height * 0.5;
            let dx = pos.x - cx;
            let dy = pos.y - cy;
            if (pos.z > 1) { dx = -dx; dy = -dy; }
            const ang = Math.atan2(dy, dx);
            const rx = Math.max(40, this.width * 0.5 - pad);
            const ry = Math.max(40, this.height * 0.5 - pad);
            const cosA = Math.cos(ang), sinA = Math.sin(ang);
            const scaleEdge = Math.min(Math.abs(cosA) > 0.001 ? rx / Math.abs(cosA) : 1e6, Math.abs(sinA) > 0.001 ? ry / Math.abs(sinA) : 1e6);
            const ex = cx + cosA * scaleEdge;
            const ey = cy + sinA * scaleEdge;
            ctx.translate(ex, ey);
            ctx.save();
            ctx.rotate(ang);
            const s = (1.0 + pulse * 0.14) * uiScale;
            ctx.fillStyle = '#22d3ee';
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(15 * s, 0);
            ctx.lineTo(-9 * s, -10 * s);
            ctx.lineTo(-4 * s, 0);
            ctx.lineTo(-9 * s, 10 * s);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            ctx.restore();
            ctx.font = `800 ${Math.round(10 * uiScale)}px system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif`;
            ctx.textAlign = 'center';
            ctx.fillStyle = '#7dd3fc';
            ctx.strokeStyle = 'rgba(0,0,0,0.9)';
            ctx.lineWidth = 3;
            const lblY = ey > this.height - 65 * uiScale ? -16 * uiScale : 22 * uiScale;
            const obLabelEdge = getText('hud.pointerObelisk', null, 'OBELISCO');
            ctx.strokeText(obLabelEdge, 0, lblY);
            ctx.fillText(obLabelEdge, 0, lblY);
        }
        ctx.restore();
    },

    drawTutorialTargetPointer(uiScale) {
        if (!this.uiCtx || !this.player || !this.enemies || this.enemies.length === 0) return;
        let best = null, bestDistSq = Infinity;
        const pad = 42 * uiScale;
        for (let i = 0; i < this.enemies.length; i++) {
            const e = this.enemies[i];
            if (!e || e.dead || e.isDying || e.type === 'crystal' || e.type === 'crate' || e.type === 'urn') continue;
            const posCheck = this.toScreenPosition(e.x, 24, e.y);
            // Se almeno un nemico rimasto è già ben visibile sullo schermo, non serve disegnare la freccia
            if (posCheck.z >= -1 && posCheck.z <= 1 && posCheck.x >= 24 && posCheck.x <= this.width - 24 && posCheck.y >= 24 && posCheck.y <= this.height - 24) {
                return;
            }
            const dSq = MathUtils.distanceSq(this.player, e);
            if (dSq < bestDistSq) { bestDistSq = dSq; best = e; }
        }
        if (!best) return;
        const pos = this.toScreenPosition(best.x, 30, best.y);
        const cx = this.width * 0.5;
        const cy = this.height * 0.5;
        let dx = pos.x - cx;
        let dy = pos.y - cy;
        if (pos.z > 1) { dx = -dx; dy = -dy; }
        const ang = Math.atan2(dy, dx);
        const rx = Math.max(40, this.width * 0.5 - pad);
        const ry = Math.max(40, this.height * 0.5 - pad);
        const cosA = Math.cos(ang), sinA = Math.sin(ang);
        const scaleEdge = Math.min(Math.abs(cosA) > 0.001 ? rx / Math.abs(cosA) : 1e6, Math.abs(sinA) > 0.001 ? ry / Math.abs(sinA) : 1e6);
        const ex = cx + cosA * scaleEdge;
        const ey = cy + sinA * scaleEdge;
        const pulse = 0.5 + 0.5 * Math.sin((this.playTime || 0) * 7.5);
        const ctx = this.uiCtx;
        ctx.save();
        ctx.translate(ex, ey);
        ctx.save();
        ctx.rotate(ang);
        const s = (1.0 + pulse * 0.14) * uiScale;
        ctx.fillStyle = '#fb7185';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(14 * s, 0);
        ctx.lineTo(-9 * s, -9 * s);
        ctx.lineTo(-4 * s, 0);
        ctx.lineTo(-9 * s, 9 * s);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
        ctx.font = `800 ${Math.round(10 * uiScale)}px system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillStyle = '#fecdd3';
        ctx.strokeStyle = 'rgba(0,0,0,0.9)';
        ctx.lineWidth = 3;
        const lblY = ey > this.height - 65 * uiScale ? -16 * uiScale : 22 * uiScale;
        const enemyLbl = getText('hud.pointerEnemy', null, 'NEMICO');
        ctx.strokeText(enemyLbl, 0, lblY);
        ctx.fillText(enemyLbl, 0, lblY);
        ctx.restore();
    },

    shouldShowPcReticle() {
        if (isTouchDevice || this.state !== 'PLAYING' || !this.player || this.player.dead) return false;
        if (typeof GamepadSystem !== 'undefined' && GamepadSystem.usingGamepad) return false;
        if (!this.mouse || !Number.isFinite(this.mouse.x) || !Number.isFinite(this.mouse.y)) return false;
        return (this.mouse.x > 0 || this.mouse.y > 0);
    },

    syncPcCursor() {
        if (isTouchDevice || typeof document === 'undefined' || !document.body) return;
        const wantHide = this.shouldShowPcReticle();
        if (this._pcCursorHidden !== wantHide) {
            this._pcCursorHidden = wantHide;
            document.body.classList.toggle('pc-aim-cursor-hidden', wantHide);
        }
    },

    drawPcReticle(uiScale = 1, drawDt = 1 / 60) {
        if (!this.shouldShowPcReticle() || !this.uiCtx) return;
        const ctx = this.uiCtx;
        const mx = this.mouse.x;
        const my = this.mouse.y;
        const sc = Math.max(0.9, Math.min(1.8, uiScale || 1));

        this._crosshairKick = Math.max(0, (this._crosshairKick || 0) - drawDt * 6.6);
        this._crosshairCritTimer = Math.max(0, (this._crosshairCritTimer || 0) - drawDt);

        let strokeCol = '#e2e8f0';
        if (this._crosshairCritTimer > 0) {
            strokeCol = '#fde047';
        } else if (this.ultimateActive) {
            strokeCol = '#c084fc';
        } else if (this.player && this.player.essence && typeof ESSENCE_COLORS !== 'undefined' && ESSENCE_COLORS[this.player.essence]) {
            strokeCol = '#' + ESSENCE_COLORS[this.player.essence].toString(16).padStart(6, '0');
        }

        const kick = (this._crosshairKick || 0) * 4.5 + (this.mouse.leftDown ? 1.5 : 0);
        const gap = (5.5 + kick) * sc;
        const len = 6.5 * sc;
        const dotR = (this._crosshairCritTimer > 0 ? 2.6 : 2.0) * sc;

        ctx.save();
        ctx.translate(mx, my);
        ctx.lineCap = 'round';

        // Contorno scuro per contrasto su lava/ghiaccio/bloom
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.82)';
        ctx.lineWidth = 3.6 * sc;
        ctx.beginPath();
        ctx.moveTo(-gap - len, 0); ctx.lineTo(-gap, 0);
        ctx.moveTo(gap, 0); ctx.lineTo(gap + len, 0);
        ctx.moveTo(0, -gap - len); ctx.lineTo(0, -gap);
        ctx.moveTo(0, gap); ctx.lineTo(0, gap + len);
        ctx.stroke();

        ctx.strokeStyle = strokeCol;
        ctx.lineWidth = 1.8 * sc;
        ctx.beginPath();
        ctx.moveTo(-gap - len, 0); ctx.lineTo(-gap, 0);
        ctx.moveTo(gap, 0); ctx.lineTo(gap + len, 0);
        ctx.moveTo(0, -gap - len); ctx.lineTo(0, -gap);
        ctx.moveTo(0, gap); ctx.lineTo(0, gap + len);
        ctx.stroke();

        ctx.fillStyle = 'rgba(0, 0, 0, 0.85)';
        ctx.beginPath();
        ctx.arc(0, 0, dotR + 1.1 * sc, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = strokeCol;
        ctx.beginPath();
        ctx.arc(0, 0, dotR, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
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
    if (Game.clearFloorTimeouts) Game.clearFloorTimeouts();
    if (Game.pursuerTimeout) { clearTimeout(Game.pursuerTimeout); Game.pursuerTimeout = null; }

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
      if (Game.map && Game.map.wallClearTex) {
          if (Game.mistMat1 && Game.mistMat1.uniforms && Game.mistMat1.uniforms.uWallClearTex && Game._defaultWallClearTex) {
              Game.mistMat1.uniforms.uWallClearTex.value = Game._defaultWallClearTex;
          }
          Game.map.wallClearTex.dispose();
          Game.map.wallClearTex = null;
      }
        Game.scene.remove(Game.map.mapGroup);
        Game.map.fogMesh = null;
        Game.map.auraMeshes = null;
        Game.map.treePositions = [];
        Game.map.treeImpulseArr = null;
        Game.map.treeImpulseAttr = null;
        Game.map.treeCanopyMesh = null;
        Game.map.treeTrunkMesh = null;
        Game.map = null;
        Game.bloodMesh = null;
        Game.auras = []; Game.auraIcons = [];
        Game.portals = [];
        Game.pendingDrops = [];
        if (Game.clearGroundGlows) Game.clearGroundGlows();
    }

   if (Game.debrisMeshes) {
        const hideMat = Game._hideMatrix || (Game._hideMatrix = new THREE.Matrix4().makeScale(0, 0, 0));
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
                    if (child.geometry && !SharedGeoSet.has(child.geometry) && !child.geometry._isGlobalCached) child.geometry.dispose();
                    if (child.material && !SharedMatSet.has(child.material) && !child.material._isGlobalCached) {
                        if (Array.isArray(child.material)) child.material.forEach(m => { if (m && !SharedMatSet.has(m) && !m._isGlobalCached) m.dispose(); });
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
    Game.themeTransition = null;
    if (Game._offScreenEnemies) {
        for (let i = 0; i < Game._offScreenEnemies.length; i++) {
            Game._offScreenEnemies[i].enemy = null;
            Game._offScreenEnemies[i].dist = 0;
        }
    }

 // Disattiva e nascondi tutto il pool dei nemici, azzerando gli array dei raggi per evitare memory leak visivi
    if (Game.enemyPool) {
        for(let i=0; i<Game.enemyPool.length; i++) {
            let ep = Game.enemyPool[i];
            ep.active = false;
            ep.bossRef = null;
            ep.mesh.visible = false;
            ep.hideAuras();
            if (ep.trapperAuraGlow) ep.trapperAuraGlow.visible = false; if (ep.megaAuraGlow) ep.megaAuraGlow.visible = false; if (ep.megaAuraRing) ep.megaAuraRing.visible = false;
            if (ep._hunterTelegraph) { ep._hunterTelegraph.active = false; ep._hunterTelegraph.mesh.visible = false; ep._hunterTelegraph = null; }
            if (ep._archerLaser) { ep._archerLaser.active = false; ep._archerLaser.mesh.visible = false; ep._archerLaser = null; }
            if (ep.telegraphMesh) ep.telegraphMesh.visible = false;
            if(ep.shadowMesh) ep.shadowMesh.visible = false;

            // FIX MEMORY LEAK: Rilascia subito dalla VRAM i materiali clonati per la Nemesi
            if (ep.isPursuer) {
                ep.mesh.traverse(child => {
                    if ((child.isMesh || child.isSprite) && child.material && child.material !== ep.mat && !SharedMatSet.has(child.material) && !child.material._isGlobalCached) {
                        if (Array.isArray(child.material)) child.material.forEach(m => { if (m && m !== ep.mat && !SharedMatSet.has(m) && !m._isGlobalCached) m.dispose(); });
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

    for(let i=0, len=Game.projectiles.length; i<len; i++) { Game.projectiles[i].active = false; Game.projectiles[i].windIntensity = 0; Game.projectiles[i].group.visible = false; Game.projectiles[i]._streakVisible = false; Game.projectiles[i]._glowVisible = false; }
    if (Game.activeProjectiles) Game.activeProjectiles.length = 0;
    Game.particlesThisFrame = 0;
    Game.debrisThisFrame = 0;
    Game._visualFrameDt = 0;
    if (Game.explosionWinds) Game.explosionWinds.length = 0;
    if (Game.windWaveRings) Game.windWaveRings.length = 0;
    Game._smoothedPlayerWind = 1.3;
    if (Game.projectileStreakMesh) Game.projectileStreakMesh.count = 0;
    if (Game.projectileGlowMesh) Game.projectileGlowMesh.count = 0;
    for(let i=0, len=Game.hazards.length; i<len; i++) { Game.hazards[i].active = false; Game.hazards[i].playerTrapped = false; Game.hazards[i].group.visible = false; }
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
        Game.player.activePrison = null;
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
        if (Game.player.ultArcaneGroup) Game.player.ultArcaneGroup.visible = false;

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

        if (Game.lastCoinsLost && Game.lastCoinsLost > 0) {
            Game.scheduleFloorTimeout(() => {
                if (Game.player && !Game.player.dead) {
                    Game.getFloatingText().spawn(Game.player.x, Game.player.y + 25, getText('combat.coinsLost', { count: Game.lastCoinsLost }, `-${Game.lastCoinsLost} MONETE`), '#ff3300', 35, true);
                    Game.lastCoinsLost = 0;
                }
            }, 800);
        }

        Game.player.activeShieldTimer = 0;
        Game.player.activeShieldCooldown = 0;
        Game.player.autoShieldActive = false;
        Game.player.shieldAbsorbed = 0;
        Game.player.dashCooldown = 0;
        Game.player.totemCooldown = 0;
        Game.player.dashCharges = Game.player.getDashMaxCharges ? Game.player.getDashMaxCharges() : 1;
        Game.player._guardianShieldCdRefund = 0;
        Game.player._windKillWindowTimer = 0;
        Game.player._windRefundsThisDash = 0;
        Game.player._ironSkinCd = 0;
        if (Game.player.modifiers) Game.player.modifiers.dashCritsStacks = 0;
        if (Game.player.clearInputBuffer) Game.player.clearInputBuffer();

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
        const pathScr = document.getElementById('pathScreen');
        if (pathScr) pathScr.classList.add('hidden');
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
        if (typeof TutorialSystem !== 'undefined') {
            TutorialSystem.onExitToMenu();
        }
        if (typeof DropBanner !== 'undefined') DropBanner.clear();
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
    btnSave.innerText = getText('death.savedBtn', null, 'SALVATO!'); btnSave.disabled = true; btnSave.classList.add('opacity-50', 'cursor-not-allowed', 'bg-green-700'); btnSave.classList.remove('bg-red-900', 'hover:bg-red-700'); nameInput.blur();
}

function _escapeHtml(str) {
    return String(str == null ? '' : str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function showHighScores() {
    if (typeof Game !== 'undefined' && Game.state === 'MENU' && performance.now() < (window._mainMenuLockedUntil || 0)) return;
    AudioEngine.playClick();
    const container = document.getElementById('highScoresList');

    if (ScoreManager.scores.length === 0) {
        container.innerHTML = `
            <div class="flex flex-col items-center justify-center py-12 text-center border-2 border-dashed border-gray-800 bg-black/40">
                <i class="fa-solid fa-skull text-gray-600 text-3xl mb-2"></i>
                <p class="text-xs sm:text-sm text-gray-400 font-bold uppercase tracking-widest m-0">${getText('highScores.emptyTitle', null, 'Nessun caduto registrato')}</p>
                <p class="text-[10px] text-gray-600 font-bold mt-1 m-0">${getText('highScores.emptySubtitle', null, 'Scendi nella scatola e lascia il tuo segno.')}</p>
            </div>`;
    } else {
        const rows = [];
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

            const safeScoreName = _escapeHtml(score.name);
            const safeSkinName = _escapeHtml(skinObj.name);
            const safeFloor = _escapeHtml(score.floor);
            const safeKills = _escapeHtml(score.kills);
            const safeTime = _escapeHtml(ScoreManager.formatTime(score.time));
            const pathObj = (score.pathId && typeof PathSystem !== 'undefined' && PathSystem.getById)
                ? PathSystem.getById(score.pathId)
                : null;
            const pathBadgeHtml = pathObj ? `
                        <div class="flex items-center gap-1.5 bg-black/70 px-1.5 sm:px-2 py-1 border rounded shrink-0" style="border-color:${pathObj.border}; box-shadow:0 0 10px ${pathObj.glow};" title="${_escapeHtml(pathObj.name)}">
                            <img src="${pathObj.image}" alt="${_escapeHtml(pathObj.shortName)}" class="w-5 h-5 sm:w-6 sm:h-6 rounded object-cover shrink-0">
                            <span class="hidden sm:inline text-[9px] font-black uppercase tracking-wider leading-none" style="color:${pathObj.color};">${_escapeHtml(pathObj.shortName)}</span>
                        </div>` : '';

            rows.push(`
                <div class="stagger-enter flex items-center justify-between gap-2 p-2.5 sm:p-3 border-2 ${rowBorder} transition-all" style="animation-delay: ${index * 60}ms;">
                    <div class="flex items-center gap-2 sm:gap-2.5 min-w-0">
                        <span class="font-display font-black text-base sm:text-lg w-7 text-center shrink-0 ${rankColor}">#${index + 1}</span>
                        <div class="w-10 h-10 shrink-0 rounded-lg border ${skinBorder} bg-[#090514] flex items-center justify-center relative overflow-hidden shadow-[inset_0_0_10px_rgba(0,0,0,0.85)]" title="${safeSkinName}">
                            <svg viewBox="0 0 40 40" class="w-8 h-8">${skinObj.svg}</svg>
                        </div>
                        <div class="flex flex-col min-w-0">
                            <span class="font-bold text-[#fef3c7] text-xs sm:text-sm tracking-wider uppercase truncate">${safeScoreName}</span>
                            <span class="text-[9px] text-[#e4be70]/80 font-bold uppercase tracking-widest truncate">${safeSkinName}</span>
                        </div>
                    </div>
                    <div class="flex items-center gap-1.5 sm:gap-2.5 text-[10px] sm:text-xs font-bold shrink-0">
                        ${pathBadgeHtml}
                        <div class="flex flex-col items-end bg-[#080514]/85 px-2 py-1 rounded-md border border-[#d4a957]/35">
                            <span class="text-[8px] text-[#e4be70]/75 uppercase tracking-widest">${getText('highScores.colFloor', null, 'Piano')}</span>
                            <span class="text-amber-300 font-bold leading-none mt-0.5">${safeFloor}</span>
                        </div>
                        <div class="flex flex-col items-end bg-[#080514]/85 px-2 py-1 rounded-md border border-[#d4a957]/35">
                            <span class="text-[8px] text-[#e4be70]/75 uppercase tracking-widest">${getText('highScores.colKills', null, 'Kill')}</span>
                            <span class="text-rose-300 font-bold leading-none mt-0.5">${safeKills}</span>
                        </div>
                        <div class="flex flex-col items-end bg-[#080514]/85 px-2 py-1 rounded-md border border-[#d4a957]/35 min-w-[44px]">
                            <span class="text-[8px] text-[#e4be70]/75 uppercase tracking-widest">${getText('highScores.colTime', null, 'Tempo')}</span>
                            <span class="text-[#f5e9ff] font-bold leading-none mt-0.5">${safeTime}</span>
                        </div>
                    </div>
                </div>
            `);
        });
        container.innerHTML = rows.join('');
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
        btnNext.className = baseFloorBtnClass + " bg-gradient-to-b from-[#b81c2b] via-[#87121e] to-[#520a12] hover:brightness-110 text-[#faf3e4]";
        btnNext.innerHTML = `<div class="flex items-center gap-2"><span>${getText('shop.descendBtn', null, 'SCENDI PIÙ A FONDO')}</span><i class="fa-solid fa-skull text-amber-200 animate-pulse text-sm sm:text-base"></i></div><span class="text-[10px] sm:text-xs text-amber-200 tracking-widest block mt-1 font-bold uppercase">${getText('shop.descendBossSub', null, 'SFIDA IL BOSS DEL PIANO')}</span>`;

    } else if (window.nextIsCorrupted) {
        btnNext.className = baseFloorBtnClass + " bg-gradient-to-b from-[#7e22ce] via-[#581c87] to-[#360a5c] hover:brightness-110 text-[#f5ebff]";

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
            window.nextCorruptedReward = Math.random() < 0.80 ? 'coins' : 'relic';
        }

        let rewardText = window.nextCorruptedReward === 'coins'
            ? getText('shop.descendCorruptedCoins', null, "+ DOPPIE MONETE")
            : getText('shop.descendCorruptedRelic', null, "+ RELIQUIA GARANTITA");

        btnNext.innerHTML = `<div class="flex items-center gap-2"><span>${getText('shop.descendBtn', null, 'SCENDI PIÙ A FONDO')}</span><i class="fa-solid fa-biohazard text-fuchsia-200 text-sm sm:text-base"></i></div><span class="text-[10px] sm:text-xs text-fuchsia-200 tracking-widest block mt-1 font-bold font-sans uppercase">${rewardText}</span>`;
    } else {
        btnNext.className = baseFloorBtnClass + " bg-gradient-to-b from-[#0d7bb5] via-[#095c8a] to-[#073b59] hover:brightness-110 text-[#f0f9ff]";
        btnNext.innerHTML = `<div class="flex items-center gap-2"><span>${getText('shop.descendBtn', null, 'SCENDI PIÙ A FONDO')}</span><i class="fa-solid fa-angles-down text-[#fef08a] animate-bounce text-sm sm:text-base"></i></div>`;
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
    if (typeof TutorialSystem !== 'undefined') TutorialSystem.onEvent('shop');
};

window.nextFloor = function(corrupted = false) {
    if (Game.state !== 'FLOOR_TRANSITION') return;
    if (typeof TutorialSystem !== 'undefined') TutorialSystem.hideTransient(['shop', 'relics', 'portal']);
    AudioEngine.playDescendSound(); document.getElementById('floorScreen').classList.add('hidden');
    Game.ultimateActive = false;
    Game.ultimateTimer = 0;
    Game._ultBonusAdded = 0;
    Game._ultMaxDur = 0;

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
        let txt = corrupted
        ? getText('combat.floorCorrupted', null, "PIANO CORROTTO")
        : getText('combat.floorDescent', { floor: Game.floor }, `DISCESA AL PIANO ${Game.floor}`);

        Game.scheduleFloorTimeout(() => {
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
    if (typeof TutorialSystem !== 'undefined') TutorialSystem.init();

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
