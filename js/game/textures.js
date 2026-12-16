function createOrganicAlphaMap() {
    const canvas = document.createElement('canvas');
    canvas.width = 256; canvas.height = 256;
    const ctx = canvas.getContext('2d');
    const imgData = ctx.createImageData(256, 256);
    const data = imgData.data;

    // Maschera organica multi-armonica fluida (zero scalettature poligonali e zero rumore granuloso)
    for (let y = 0; y < 256; y++) {
        let dy = y - 128;
        for (let x = 0; x < 256; x++) {
            let dx = x - 128;
            let dist = Math.sqrt(dx * dx + dy * dy);
            let angle = Math.atan2(dy, dx);

            let lobe = Math.sin(angle * 3.0 + 0.4) * 11.0
                     + Math.cos(angle * 5.0 - 0.8) * 7.5
                     + Math.sin(angle * 7.0 + 1.7) * 4.0;
            let maxRad = 114.0 + lobe;
            let norm = dist / maxRad;

            let alpha = 0;
            if (norm < 1.0) {
                let t = Math.max(0.0, (norm - 0.18) / 0.82);
                let smooth = 1.0 - (t * t * (3.0 - 2.0 * t));
                // Micro-dithering impercettibile solo nella zona di transizione per eliminare il banding
                let dither = (t > 0.02 && t < 0.98) ? ((Math.random() - 0.5) * 3.0) : 0.0;
                alpha = Math.max(0, Math.min(255, Math.round(smooth * 255.0 + dither)));
            }

            let idx = (y * 256 + x) * 4;
            data[idx] = alpha;
            data[idx + 1] = alpha;
            data[idx + 2] = alpha;
            data[idx + 3] = 255;
        }
    }
    ctx.putImageData(imgData, 0, 0);

    let tex = new THREE.CanvasTexture(canvas);
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.generateMipmaps = true;
    return tex;
}
function createPatternTexture(type) {
    const canvas = document.createElement('canvas'); canvas.width = 256; canvas.height = 256; const ctx = canvas.getContext('2d');
    if (type === 'floor') {
        ctx.fillStyle = '#0a0a0a'; ctx.fillRect(0, 0, 256, 256);
        for(let i=0; i<150; i++) {
            ctx.fillStyle = Math.random() > 0.5 ? '#111' : '#080808';
            ctx.fillRect(Math.random()*256, Math.random()*256, Math.random()*15+5, Math.random()*15+5);
        }
        ctx.strokeStyle = '#000'; ctx.lineWidth = 4;
        ctx.strokeRect(0, 0, 128, 128); ctx.strokeRect(128, 0, 128, 128);
        ctx.strokeRect(0, 128, 128, 128); ctx.strokeRect(128, 128, 128, 128);
    } else if (type === 'wall') {
        ctx.fillStyle = '#050505'; ctx.fillRect(0, 0, 256, 256); ctx.fillStyle = '#111111';
        for(let i=0; i<8; i++) { let y = i*32; let offset = (i%2)*32; ctx.fillRect(offset+2, y+2, 60, 28); ctx.fillRect(offset+66, y+2, 60, 28); ctx.fillRect(offset+130, y+2, 60, 28); ctx.fillRect(offset+194, y+2, 60, 28); if(offset > 0) ctx.fillRect(-30, y+2, 60, 28); }
    } else if (type === 'blood') {
        let grad = ctx.createRadialGradient(128,128,0,128,128,128); grad.addColorStop(0, 'rgba(200,0,0,0.8)'); grad.addColorStop(0.5, 'rgba(100,0,0,0.5)'); grad.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = grad; ctx.fillRect(0,0,256,256);
    } else if (type === 'crate' && typeof ModelTextureFactory !== 'undefined') {
        return ModelTextureFactory.getUtility('crate');
    } else if (type === 'urn' && typeof ModelTextureFactory !== 'undefined') {
        return ModelTextureFactory.getUtility('urn');
    }
    const tex = new THREE.CanvasTexture(canvas); tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
    tex.encoding = THREE.sRGBEncoding;
    return tex;
}
function createGlowTexture() {
    const canvas = document.createElement('canvas'); canvas.width = 64; canvas.height = 64; const ctx = canvas.getContext('2d');
    const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32); grad.addColorStop(0, 'rgba(255,255,255,0.88)'); grad.addColorStop(0.12, 'rgba(255,255,255,0.62)'); grad.addColorStop(0.42, 'rgba(255,255,255,0.16)'); grad.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = grad; ctx.fillRect(0,0,64,64);
    const tex = new THREE.CanvasTexture(canvas);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
}

function createAshTexture() {
    const size = 64;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, size, size);

    const soot = ctx.createRadialGradient(32, 32, 4, 32, 32, 26);
    soot.addColorStop(0, 'rgba(235, 235, 240, 0.42)');
    soot.addColorStop(0.55, 'rgba(180, 182, 190, 0.16)');
    soot.addColorStop(1, 'rgba(140, 142, 150, 0)');
    ctx.fillStyle = soot;
    ctx.fillRect(0, 0, size, size);

    const pts = [
        [20, 15], [31, 11], [44, 17], [50, 28],
        [45, 41], [36, 48], [24, 49], [14, 39], [13, 25]
    ];
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.closePath();
    const grad = ctx.createLinearGradient(14, 12, 48, 48);
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.96)');
    grad.addColorStop(0.55, 'rgba(225, 228, 234, 0.90)');
    grad.addColorStop(1, 'rgba(185, 190, 198, 0.78)');
    ctx.fillStyle = grad;
    ctx.fill();

    const flecks = [
        [10, 14, 3.2, 2.2, 0.72],
        [52, 16, 2.6, 2.0, 0.68],
        [53, 45, 3.4, 2.4, 0.70],
        [14, 51, 2.8, 1.9, 0.64]
    ];
    for (let i = 0; i < flecks.length; i++) {
        const [fx, fy, fw, fh, fa] = flecks[i];
        ctx.fillStyle = `rgba(245, 245, 248, ${fa})`;
        ctx.fillRect(fx, fy, fw, fh);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
}

function createNovaTexture() {
    const size = 512, c = size / 2;
    const canvas = document.createElement('canvas');
    canvas.width = size; canvas.height = size;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, size, size);

    const baseGrad = ctx.createRadialGradient(c, c, 0, c, c, c);
    baseGrad.addColorStop(0.0,  'rgba(255, 255, 255, 0.55)');
    baseGrad.addColorStop(0.25, 'rgba(255, 255, 255, 0.35)');
    baseGrad.addColorStop(0.55, 'rgba(255, 255, 255, 0.65)');
    baseGrad.addColorStop(0.74, 'rgba(255, 255, 255, 0.28)');
    baseGrad.addColorStop(0.90, 'rgba(255, 255, 255, 0.05)');
    baseGrad.addColorStop(1.0,  'rgba(255, 255, 255, 0.0)');
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, size, size);

    const petals = 6;
    for (let i = 0; i < petals; i++) {
        ctx.save();
        ctx.translate(c, c);
        ctx.rotate((Math.PI * 2 / petals) * i);
        ctx.scale(1.35, 0.68);
        const pGrad = ctx.createRadialGradient(0, 0, 12, 0, 0, c * 0.72);
        pGrad.addColorStop(0.0,  'rgba(255, 255, 255, 0.0)');
        pGrad.addColorStop(0.45, 'rgba(255, 255, 255, 0.22)');
        pGrad.addColorStop(0.75, 'rgba(255, 255, 255, 0.08)');
        pGrad.addColorStop(1.0,  'rgba(255, 255, 255, 0.0)');
        ctx.fillStyle = pGrad;
        ctx.beginPath();
        ctx.arc(0, 0, c * 0.72, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }

    const waveGrad = ctx.createRadialGradient(c, c, c * 0.25, c, c, c * 0.95);
    waveGrad.addColorStop(0.0,  'rgba(255, 255, 255, 0.0)');
    waveGrad.addColorStop(0.45, 'rgba(255, 255, 255, 0.42)');
    waveGrad.addColorStop(0.68, 'rgba(255, 255, 255, 0.16)');
    waveGrad.addColorStop(1.0,  'rgba(255, 255, 255, 0.0)');
    ctx.fillStyle = waveGrad;
    ctx.beginPath();
    ctx.arc(c, c, c * 0.95, 0, Math.PI * 2);
    ctx.fill();

    const tex = new THREE.CanvasTexture(canvas);
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.encoding = THREE.sRGBEncoding;
    return tex;
}
function createBlobShadowTexture() {
    const canvas = document.createElement('canvas'); canvas.width = 128; canvas.height = 128; const ctx = canvas.getContext('2d');
    const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
    grad.addColorStop(0.0, 'rgba(255,255,255,0.54)');
    grad.addColorStop(0.50, 'rgba(255,255,255,0.44)');
    grad.addColorStop(0.78, 'rgba(255,255,255,0.18)');
    grad.addColorStop(1.0, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad; ctx.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(canvas);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
}

function createRuneTexture() {
    const canvas = document.createElement('canvas'); canvas.width = 256; canvas.height = 256; const ctx = canvas.getContext('2d');

    const grad = ctx.createRadialGradient(128,128,40, 128,128,120);
    grad.addColorStop(0, 'rgba(0,0,0,1)'); grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad; ctx.fillRect(0,0,256,256);

    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4; ctx.shadowBlur = 12; ctx.shadowColor = '#ffffff';
    ctx.beginPath(); ctx.arc(128, 128, 90, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(128, 128, 80, 0, Math.PI * 2); ctx.stroke();

    for(let i=0; i<3; i++){
        ctx.save(); ctx.translate(128,128); ctx.rotate((Math.PI*2/3)*i);
        ctx.beginPath(); ctx.moveTo(0, -80); ctx.lineTo(70, 40); ctx.lineTo(-70, 40); ctx.closePath(); ctx.stroke();
        ctx.restore();
    }
    let tex = new THREE.CanvasTexture(canvas); tex.encoding = THREE.sRGBEncoding; return tex;
}
const RUNE_TEX = createRuneTexture();
function createMegaAuraTexture() {
    const size = 256, c = size / 2;
    const canvas = document.createElement('canvas');
    canvas.width = size; canvas.height = size;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, size, size);

    const grad = ctx.createRadialGradient(c, c, 8, c, c, 122);
    grad.addColorStop(0.0,  'rgba(255, 255, 255, 0.06)');
    grad.addColorStop(0.45, 'rgba(255, 255, 255, 0.14)');
    grad.addColorStop(0.76, 'rgba(255, 255, 255, 0.40)');
    grad.addColorStop(0.90, 'rgba(255, 255, 255, 0.68)');
    grad.addColorStop(0.96, 'rgba(255, 255, 255, 0.35)');
    grad.addColorStop(1.0,  'rgba(255, 255, 255, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.88)';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(c, c, 112, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.68)';
    ctx.lineWidth = 2.5;
    const segs = 12;
    for (let i = 0; i < segs; i++) {
        const a0 = (i / segs) * Math.PI * 2 + 0.06;
        const a1 = ((i + 0.62) / segs) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(c, c, 94, a0, a1);
        ctx.stroke();
    }

    ctx.fillStyle = 'rgba(255, 255, 255, 0.82)';
    const teeth = 8;
    for (let i = 0; i < teeth; i++) {
        ctx.save();
        ctx.translate(c, c);
        ctx.rotate((Math.PI * 2 / teeth) * i);
        ctx.beginPath();
        ctx.moveTo(-6, -111);
        ctx.lineTo(6, -111);
        ctx.lineTo(0, -96);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
}
const MEGA_AURA_TEX = createMegaAuraTexture();

const GLOBAL_ALPHA_TEX = createOrganicAlphaMap();

const BLOB_SHADOW_TEX = createBlobShadowTexture();
const BLOOD_TEX = createPatternTexture('blood'); const GLOW_TEX = createGlowTexture(); const ASH_TEX = createAshTexture();
const NOVA_TEX = createNovaTexture();

function createCharacterTexture() {
    const size = 128;
    const canvas = document.createElement('canvas');
    canvas.width = size; canvas.height = size;
    const ctx = canvas.getContext('2d');

    // Superficie pittorica ad alta chiave senza rumore pixelato: mantiene vividi i colori dei materiali
    ctx.fillStyle = '#f6f6f7';
    ctx.fillRect(0, 0, size, size);

    let seed = 9187;
    const rand = () => { seed = (seed * 1664525 + 1013904223) | 0; return ((seed >>> 0) / 4294967296); };

    // Pennellate morbide tileable (disegnate con wrap ai bordi per 0 cuciture)
    for (let i = 0; i < 75; i++) {
        const cx = rand() * size, cy = rand() * size, r = 10 + rand() * 18;
        const dark = rand() > 0.42;
        const a = (0.04 + rand() * 0.05).toFixed(3);
        const col = dark ? `rgba(28,32,42,${a})` : `rgba(255,255,255,${(Number(a) * 1.4).toFixed(3)})`;
        for (let ox = -1; ox <= 1; ox++) {
            for (let oy = -1; oy <= 1; oy++) {
                const px = cx + ox * size, py = cy + oy * size;
                if (px + r < 0 || px - r > size || py + r < 0 || py - r > size) continue;
                const g = ctx.createRadialGradient(px, py, 1, px, py, r);
                g.addColorStop(0, col);
                g.addColorStop(1, 'rgba(255,255,255,0)');
                ctx.fillStyle = g;
                ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.fill();
            }
        }
    }

    // Fine trama di pennello verticale morbida
    ctx.lineWidth = 1;
    for (let i = 0; i < 90; i++) {
        const x = rand() * size, y = rand() * size, len = 8 + rand() * 16;
        ctx.strokeStyle = rand() > 0.5 ? 'rgba(22,26,34,0.08)' : 'rgba(255,255,255,0.14)';
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (rand() - 0.5) * 3, y + len); ctx.stroke();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1, 1);
    tex.encoding = THREE.sRGBEncoding;
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    return tex;
}
const CHAR_GRUNGE_TEX = createCharacterTexture();

const PcUltraGraphics = {
    uUltra: { value: 0.0 },
    uBiomeId: { value: 0.0 },
    uTrauma: { value: 0.0 },
    uRimColor: { value: new THREE.Color(0x88f09c) },
    uRimIntensity: { value: 0.48 },
    uGoboStrength: { value: 0.85 },
    _rimTargetCol: new THREE.Color(0x88f09c),
    _rimBlendTmp: new THREE.Color(0x88f09c),
    _charHdTex: null,
    _skinHdCache: {},
    _normalCache: new WeakMap(),
    _heightBumpCache: new WeakMap(),
    _envCache: {},
    _envCacheByRenderer: new WeakMap(),
    _streakTex: null,

    getCharHdTexture() {
        if (this._charHdTex) return this._charHdTex;
        const mob = (typeof isTouchDevice !== 'undefined' && isTouchDevice);
        const size = 512;
        const sc = size / 512;
        const canvas = document.createElement('canvas');
        canvas.width = size; canvas.height = size;
        const ctx = canvas.getContext('2d');

        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, size, size);

        let seed = 4242;
        const rand = () => { seed = (seed * 1664525 + 1013904223) | 0; return ((seed >>> 0) / 4294967296); };

        for (let i = 0; i < 420; i++) {
            const r = (22 + rand() * 36) * sc;
            const cx = rand() * size, cy = rand() * size;
            const g = ctx.createRadialGradient(cx, cy, 2 * sc, cx, cy, r);
            const alpha = (0.04 + rand() * 0.07).toFixed(3);
            g.addColorStop(0, rand() > 0.35 ? `rgba(18,22,32,${alpha})` : `rgba(255,255,255,${alpha})`);
            g.addColorStop(1, 'rgba(255,255,255,0)');
            ctx.fillStyle = g;
            const pad = Math.ceil(r) + 1;
            ctx.fillRect(Math.floor(cx - pad), Math.floor(cy - pad), pad * 2, pad * 2);
        }

        ctx.lineWidth = Math.max(0.8, 1.2 * (0.7 + 0.3 * sc));
        for (let i = 0; i < 650; i++) {
            ctx.strokeStyle = rand() > 0.45 ? 'rgba(20,24,36,0.12)' : 'rgba(255,255,255,0.22)';
            const x = rand() * size, y = rand() * size, len = (10 + rand() * 24) * sc;
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.lineTo(x + (rand() - 0.5) * 4 * sc, y + len);
            ctx.stroke();
        }

        for (let i = 0; i < 95; i++) {
            ctx.lineWidth = (0.9 + rand() * 1.1) * (0.75 + 0.25 * sc);
            ctx.strokeStyle = i % 4 === 0 ? 'rgba(255,255,255,0.35)' : 'rgba(12,14,20,0.28)';
            const x = rand() * size, y = rand() * size;
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.lineTo(x + (rand() - 0.5) * 32 * sc, y + (rand() - 0.5) * 32 * sc);
            ctx.stroke();
        }

        const tex = new THREE.CanvasTexture(canvas);
        tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
        tex.repeat.set(1, 1);
        tex.encoding = THREE.sRGBEncoding;
        tex.magFilter = THREE.LinearFilter;
        tex.minFilter = THREE.LinearMipmapLinearFilter;
        tex.anisotropy = mob ? 4 : 8;
        this._charHdTex = tex;
        return tex;
    },

    getSkinHdTexture(skinId) {
        if (!skinId) return this.getCharHdTexture();
        if (this._skinHdCache[skinId]) return this._skinHdCache[skinId];

        const mob = (typeof isTouchDevice !== 'undefined' && isTouchDevice);
        const size = 512;
        const sc = size / 512;
        const canvas = document.createElement('canvas');
        canvas.width = size; canvas.height = size;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, size, size);

        let seed = 7331;
        for (let c = 0; c < skinId.length; c++) seed = (seed * 31 + skinId.charCodeAt(c)) | 0;
        const rand = () => { seed = (seed * 1664525 + 1013904223) | 0; return ((seed >>> 0) / 4294967296); };

        const presets = {
            dark_mage:          { dark: '24,14,48',  accent: '168,85,247', weave: true },
            astral_arcanist:    { dark: '16,38,82',  accent: '125,211,252', stars: true },
            emerald_warden:     { dark: '14,46,24',  accent: '110,231,183', weave: true },
            crimson_inquisitor: { dark: '48,10,16',  accent: '248,113,113', forged: true },
            void_walker:        { dark: '36,10,64',  accent: '216,180,254', stars: true },
            solar_archon:       { dark: '72,36,8',   accent: '253,224,71',  forged: true },
            cyber_phantom:      { dark: '14,28,48',  accent: '103,232,249', hex: true }
        };
        const p = presets[skinId] || presets.dark_mage;

        for (let i = 0; i < 360; i++) {
            const cx = rand() * size, cy = rand() * size, rad = (18 + rand() * 34) * sc;
            const g = ctx.createRadialGradient(cx, cy, 1 * sc, cx, cy, rad);
            const useAcc = rand() > 0.68;
            g.addColorStop(0, useAcc ? `rgba(${p.accent},0.16)` : `rgba(${p.dark},0.14)`);
            g.addColorStop(1, 'rgba(255,255,255,0)');
            ctx.fillStyle = g;
            const pad = Math.ceil(rad) + 1;
            ctx.fillRect(Math.floor(cx - pad), Math.floor(cy - pad), pad * 2, pad * 2);
        }

        if (p.weave) {
            const step = Math.max(3, Math.round(6 * sc));
            ctx.lineWidth = Math.max(0.8, 1.2 * (0.7 + 0.3 * sc));
            for (let x = 0; x < size; x += step) {
                ctx.strokeStyle = ((x / step) % 2 === 0) ? `rgba(${p.dark},0.11)` : 'rgba(255,255,255,0.16)';
                ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, size); ctx.stroke();
            }
        } else if (p.hex) {
            const stepY = Math.max(12, Math.round(24 * sc));
            const stepX = Math.max(14, Math.round(28 * sc));
            const boxSz = Math.max(5, Math.round(10 * sc));
            ctx.strokeStyle = `rgba(${p.accent},0.16)`;
            ctx.lineWidth = 1.0;
            for (let y = 0; y < size; y += stepY) {
                for (let x = ((y / stepY) % 2 === 0 ? 0 : Math.floor(stepX * 0.5)); x < size; x += stepX) {
                    ctx.strokeRect(x, y, boxSz, boxSz);
                }
            }
        } else if (p.stars) {
            for (let i = 0; i < 120; i++) {
                const sx = rand() * size, sy = rand() * size, sr = (1.5 + rand() * 3.5) * sc;
                const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, sr * 2.2);
                g.addColorStop(0, 'rgba(255,255,255,0.85)');
                g.addColorStop(0.5, `rgba(${p.accent},0.40)`);
                g.addColorStop(1, 'rgba(255,255,255,0)');
                ctx.fillStyle = g;
                ctx.beginPath(); ctx.arc(sx, sy, sr * 2.2, 0, Math.PI * 2); ctx.fill();
            }
        } else if (p.forged) {
            for (let i = 0; i < 85; i++) {
                ctx.lineWidth = (1.0 + rand() * 1.4) * (0.75 + 0.25 * sc);
                ctx.strokeStyle = i % 3 === 0 ? `rgba(${p.accent},0.32)` : `rgba(${p.dark},0.28)`;
                const x = rand() * size, y = rand() * size;
                ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (rand() - 0.5) * 38 * sc, y + (rand() - 0.5) * 24 * sc); ctx.stroke();
            }
        }

        const tex = new THREE.CanvasTexture(canvas);
        tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
        tex.repeat.set(1, 1);
        tex.encoding = THREE.sRGBEncoding;
        tex.magFilter = THREE.LinearFilter;
        tex.minFilter = THREE.LinearMipmapLinearFilter;
        tex.anisotropy = mob ? 4 : 8;
        this._skinHdCache[skinId] = tex;
        return tex;
    },

    getCharTex() {
        return (typeof AppSettings !== 'undefined' && AppSettings.isUltraPC) ? this.getCharHdTexture() : CHAR_GRUNGE_TEX;
    },

    getSkinTex(skinId) {
        if (typeof getCustomModelTexture === 'function') {
            const customTex = getCustomModelTexture('skins', skinId);
            if (customTex) return customTex;
        }
        const useExtModelTex = (typeof window !== 'undefined' && window.USE_EXTERNAL_MODEL_TEXTURES === true);
        if (useExtModelTex && skinId && typeof Preloader !== 'undefined' && Preloader.textures) {
            const pre = Preloader.textures['skin_' + skinId];
            if (pre && pre._isExternalImg) return pre;
        }
        if (typeof ModelTextureFactory !== 'undefined') return ModelTextureFactory.getSkinAtlas(skinId);
        return (typeof AppSettings !== 'undefined' && AppSettings.isUltraPC) ? this.getSkinHdTexture(skinId) : getSkinTexture(skinId);
    },

    _buildHeightBuffer(tex, mode = 'default') {
        if (!tex || !tex.image || !tex.image.width || !tex.image.height) return null;
        const w = 256, h = 256;
        const srcCanvas = document.createElement('canvas');
        srcCanvas.width = w; srcCanvas.height = h;
        const sCtx = srcCanvas.getContext('2d');
        sCtx.drawImage(tex.image, 0, 0, w, h);
        const src = sCtx.getImageData(0, 0, w, h).data;

        const smoothstep = (e0, e1, x) => {
            const t = Math.max(0.0, Math.min(1.0, (x - e0) / (e1 - e0)));
            return t * t * (3.0 - 2.0 * t);
        };

        const hBuf = new Float32Array(w * h);
        const len = w * h;
        for (let i = 0; i < len; i++) {
            const idx = i * 4;
            const r = src[idx] / 255.0;
            const g = src[idx + 1] / 255.0;
            const b = src[idx + 2] / 255.0;
            const luma = 0.299 * r + 0.587 * g + 0.114 * b;
            let hv;
            if (mode === 'forest_rock') {
                const moss = Math.max(0.0, Math.min(1.0, (g - r) * 3.5 + (g - b) * 1.2 - 0.14));
                const plateau = smoothstep(0.10, 0.40, luma);
                hv = (plateau * 0.86 + luma * 0.14) * (1.0 - moss * 0.85);
            } else if (mode === 'lava_rock') {
                const warm = Math.max(0.0, Math.min(1.0, ((r - b) - 0.11) * 3.6));
                const plateau = smoothstep(0.07, 0.23, luma);
                hv = (plateau * 0.85 + Math.min(1.0, luma * 2.4) * 0.15) * (1.0 - warm);
            } else if (mode === 'ice_rock') {
                const notDark = smoothstep(0.12, 0.29, luma);
                const notFrost = 1.0 - smoothstep(0.50, 0.65, luma);
                const slab = notDark * notFrost;
                hv = slab * (0.88 + 0.12 * Math.max(0.0, Math.min(1.0, (luma - 0.24) * 3.0)));
            } else {
                hv = luma;
            }
            hBuf[i] = hv;
        }

        const isRockMode = (mode === 'forest_rock' || mode === 'lava_rock' || mode === 'ice_rock');
        const passes = isRockMode ? 2 : 1;
        const edgeW = isRockMode ? 0.25 : 0.20;
        const midW = isRockMode ? 0.50 : 0.60;
        const tmp = new Float32Array(len);
        for (let p = 0; p < passes; p++) {
            for (let y = 0; y < h; y++) {
                const row = y * w;
                for (let x = 0; x < w; x++) {
                    const xm = (x - 1 + w) % w;
                    const xp = (x + 1) % w;
                    tmp[row + x] = hBuf[row + xm] * edgeW + hBuf[row + x] * midW + hBuf[row + xp] * edgeW;
                }
            }
            for (let y = 0; y < h; y++) {
                const ym = ((y - 1 + h) % h) * w;
                const y0 = y * w;
                const yp = ((y + 1) % h) * w;
                for (let x = 0; x < w; x++) {
                    hBuf[y0 + x] = tmp[ym + x] * edgeW + tmp[y0 + x] * midW + tmp[yp + x] * edgeW;
                }
            }
        }
        return { hBuf, w, h };
    },

    getNormalMap(tex, strength = 1.65, mode = null) {
        if (!tex || !tex.image || !tex.image.width || !tex.image.height) return null;
        const effMode = mode || tex._normalMode || 'default';
        const cached = this._normalCache.get(tex);
        if (cached && cached._srcImg === tex.image && cached._mode === effMode && cached._str === strength) return cached;

        try {
            const mob = (typeof isTouchDevice !== 'undefined' && isTouchDevice);
            const built = this._buildHeightBuffer(tex, effMode);
            if (!built) return null;
            const { hBuf, w, h } = built;

            const outCanvas = document.createElement('canvas');
            outCanvas.width = w; outCanvas.height = h;
            const oCtx = outCanvas.getContext('2d');
            const outImg = oCtx.createImageData(w, h);
            const dst = outImg.data;

            const lumAt = (px, py) => hBuf[(((py % h) + h) % h) * w + (((px % w) + w) % w)];

            for (let y = 0; y < h; y++) {
                for (let x = 0; x < w; x++) {
                    const tl = lumAt(x - 1, y - 1), t = lumAt(x, y - 1), tr = lumAt(x + 1, y - 1);
                    const l  = lumAt(x - 1, y),                           r  = lumAt(x + 1, y);
                    const bl = lumAt(x - 1, y + 1), b = lumAt(x, y + 1), br = lumAt(x + 1, y + 1);
                    const dX = (tr + 2.0 * r + br) - (tl + 2.0 * l + bl);
                    const dY = (bl + 2.0 * b + br) - (tl + 2.0 * t + tr);
                    // Canvas Y increases downward (-V): positive dY faces +V, matching OpenGL tangent space
                    let nx = -dX * strength, ny = dY * strength, nz = 1.0;
                    const inv = 1.0 / Math.hypot(nx, ny, nz);
                    nx *= inv; ny *= inv; nz *= inv;
                    const idx = (y * w + x) * 4;
                    dst[idx]     = Math.round((nx * 0.5 + 0.5) * 255);
                    dst[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
                    dst[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
                    dst[idx + 3] = 255;
                }
            }
            oCtx.putImageData(outImg, 0, 0);

            const nTex = new THREE.CanvasTexture(outCanvas);
            nTex.wrapS = tex.wrapS || THREE.RepeatWrapping;
            nTex.wrapT = tex.wrapT || THREE.RepeatWrapping;
            if (tex.repeat) nTex.repeat.copy(tex.repeat);
            nTex.magFilter = THREE.LinearFilter;
            nTex.minFilter = THREE.LinearMipmapLinearFilter;
            nTex.anisotropy = mob ? 4 : 8;
            nTex._srcImg = tex.image;
            nTex._mode = effMode;
            nTex._str = strength;
            if (cached && cached !== nTex && cached.dispose) cached.dispose();
            this._normalCache.set(tex, nTex);
            return nTex;
        } catch (e) {
            return null;
        }
    },

    getHeightBumpMap(tex, mode = null) {
        if (!tex || !tex.image || !tex.image.width || !tex.image.height) return null;
        const effMode = mode || tex._normalMode || 'default';
        const cached = this._heightBumpCache.get(tex);
        if (cached && cached._srcImg === tex.image && cached._mode === effMode) return cached;

        try {
            const mob = (typeof isTouchDevice !== 'undefined' && isTouchDevice);
            const built = this._buildHeightBuffer(tex, effMode);
            if (!built) return null;
            const { hBuf, w, h } = built;

            const outCanvas = document.createElement('canvas');
            outCanvas.width = w; outCanvas.height = h;
            const oCtx = outCanvas.getContext('2d');
            const outImg = oCtx.createImageData(w, h);
            const dst = outImg.data;
            const len = w * h;
            for (let i = 0; i < len; i++) {
                const v = Math.max(0, Math.min(255, Math.round(hBuf[i] * 255)));
                const idx = i * 4;
                dst[idx] = v; dst[idx + 1] = v; dst[idx + 2] = v; dst[idx + 3] = 255;
            }
            oCtx.putImageData(outImg, 0, 0);

            const bTex = new THREE.CanvasTexture(outCanvas);
            bTex.wrapS = tex.wrapS || THREE.RepeatWrapping;
            bTex.wrapT = tex.wrapT || THREE.RepeatWrapping;
            if (tex.repeat) bTex.repeat.copy(tex.repeat);
            bTex.magFilter = THREE.LinearFilter;
            bTex.minFilter = THREE.LinearMipmapLinearFilter;
            bTex.anisotropy = mob ? 4 : 8;
            bTex._srcImg = tex.image;
            bTex._mode = effMode;
            if (cached && cached !== bTex && cached.dispose) cached.dispose();
            this._heightBumpCache.set(tex, bTex);
            return bTex;
        } catch (e) {
            return null;
        }
    },

    disposeRendererEnvMaps(renderer) {
        if (!renderer || !this._envCacheByRenderer) return;
        const cache = this._envCacheByRenderer.get(renderer);
        if (cache) {
            Object.values(cache).forEach(rt => {
                if (rt && rt.dispose) rt.dispose();
            });
            this._envCacheByRenderer.delete(renderer);
        }
    },

    getEnvMap(renderer, themeIdx = 0) {
        if (!renderer || typeof THREE.PMREMGenerator === 'undefined') return null;
        const idx = (themeIdx === 1 || themeIdx === 2) ? themeIdx : 0;
        let cache = this._envCacheByRenderer.get(renderer);
        if (!cache) {
            cache = {};
            this._envCacheByRenderer.set(renderer, cache);
        }
        if (cache[idx]) return cache[idx].texture;

        const pmrem = new THREE.PMREMGenerator(renderer);
        pmrem.compileEquirectangularShader();
        const envScene = new THREE.Scene();

        const palettes = {
            0: { sky: 0x3c614b, top: 0x6ba17e, key: 0xd9f0be, rim: 0x387cb8, ground: 0x1b2e1b },
            1: { sky: 0x3a2622, top: 0x6e4738, key: 0xf2c898, rim: 0x68428a, ground: 0x1e1310 },
            2: { sky: 0x3b6388, top: 0x76acd4, key: 0xcbe6f8, rim: 0x4b92c8, ground: 0x172b42 }
        };
        const pal = palettes[idx];
        envScene.background = new THREE.Color(pal.sky);

        const hemi = new THREE.HemisphereLight(pal.top, pal.ground, 0.72);
        envScene.add(hemi);

        const panelGeo = new THREE.PlaneGeometry(24, 24);
        const addPanel = (hex, x, y, z, rx, ry) => {
            const m = new THREE.MeshBasicMaterial({ color: hex, side: THREE.DoubleSide });
            const mesh = new THREE.Mesh(panelGeo, m);
            mesh.position.set(x, y, z);
            mesh.rotation.set(rx, ry, 0);
            envScene.add(mesh);
        };
        addPanel(pal.top, 0, 10, 0, Math.PI / 2, 0);
        addPanel(pal.ground, 0, -10, 0, -Math.PI / 2, 0);
        addPanel(pal.key, -9, 5, -8, 0.3, Math.PI / 4);
        addPanel(pal.rim, 9, 4, 8, -0.2, -Math.PI * 0.75);

        const rt = pmrem.fromScene(envScene, 0.04);
        panelGeo.dispose();
        envScene.traverse(c => { if (c.material) c.material.dispose(); });
        pmrem.dispose();

        cache[idx] = rt;
        return rt.texture;
    },

    prewarmAllThemes(renderer) {
        if (!renderer) return;
        const isUltraPC = (typeof AppSettings !== 'undefined' && AppSettings.isUltraPC);
        const useBump = (typeof AppSettings === 'undefined' || AppSettings.usePrimaryBump);

        // 1. Pre-genera tutti e 3 gli EnvMap PMREM con una sola istanza PMREMGenerator (evita freeze alla prima cattura obelisco Rosso/Blu)
        if (isUltraPC && typeof THREE.PMREMGenerator !== 'undefined') {
            let cache = this._envCacheByRenderer.get(renderer);
            if (!cache) {
                cache = {};
                this._envCacheByRenderer.set(renderer, cache);
            }
            const missing = [0, 1, 2].filter(i => !cache[i]);
            if (missing.length > 0) {
                const pmrem = new THREE.PMREMGenerator(renderer);
                pmrem.compileEquirectangularShader();
                const palettes = {
                    0: { sky: 0x3c614b, top: 0x6ba17e, key: 0xd9f0be, rim: 0x387cb8, ground: 0x1b2e1b },
                    1: { sky: 0x3a2622, top: 0x6e4738, key: 0xf2c898, rim: 0x68428a, ground: 0x1e1310 },
                    2: { sky: 0x3b6388, top: 0x76acd4, key: 0xcbe6f8, rim: 0x4b92c8, ground: 0x172b42 }
                };
                const panelGeo = new THREE.PlaneGeometry(24, 24);
                for (let m = 0; m < missing.length; m++) {
                    const idx = missing[m];
                    const pal = palettes[idx];
                    const envScene = new THREE.Scene();
                    envScene.background = new THREE.Color(pal.sky);
                    envScene.add(new THREE.HemisphereLight(pal.top, pal.ground, 0.72));
                    const addPanel = (hex, x, y, z, rx, ry) => {
                        const mat = new THREE.MeshBasicMaterial({ color: hex, side: THREE.DoubleSide });
                        const mesh = new THREE.Mesh(panelGeo, mat);
                        mesh.position.set(x, y, z);
                        mesh.rotation.set(rx, ry, 0);
                        envScene.add(mesh);
                    };
                    addPanel(pal.top, 0, 10, 0, Math.PI / 2, 0);
                    addPanel(pal.ground, 0, -10, 0, -Math.PI / 2, 0);
                    addPanel(pal.key, -9, 5, -8, 0.3, Math.PI / 4);
                    addPanel(pal.rim, 9, 4, 8, -0.2, -Math.PI * 0.75);
                    cache[idx] = pmrem.fromScene(envScene, 0.04);
                    envScene.traverse(c => { if (c.material) c.material.dispose(); });
                }
                panelGeo.dispose();
                pmrem.dispose();
            }
        }

        // 2. Pre-calcola in cache height-bump e normal map dei 3 biomi (evita spike CPU Sobel su texture 512x512 in combattimento)
        if (typeof Preloader !== 'undefined' && Preloader.textures) {
            const variants = ['', '_lava', '_ice'];
            for (let i = 0; i < variants.length; i++) {
                const v = variants[i];
                const tRock = Preloader.textures['rock' + v];
                if (useBump && tRock) this.getHeightBumpMap(tRock);
                if (isUltraPC) {
                    const tDirt = Preloader.textures['dirt' + v];
                    const tWall = Preloader.textures['wall' + v] || tRock;
                    if (tDirt) this.getNormalMap(tDirt, 1.45);
                    if (tRock) this.getNormalMap(tRock, 1.95);
                    if (tWall) this.getNormalMap(tWall, 2.15);
                }
            }
        }
    },

    applyTerrainShader(mat, isWall = false, layerType = null, biomeIdx = 0) {
        if (!mat || mat._ultraTerrainHooked) return mat;
        mat._ultraTerrainHooked = true;
        const lType = layerType || (isWall ? 'wall' : 'dirt');
        const bIdx = (biomeIdx === 1 || biomeIdx === 2) ? biomeIdx : 0;
        const useWorldUv = (lType === 'rock' || lType === 'grass');
        const useWorldRockNormal = (lType === 'rock');
        const tileFreq = (lType === 'rock') ? '0.0086' : '0.0092';
        mat.customProgramCacheKey = () => 'terrain_v9_' + lType + '_b' + bIdx;
        mat.onBeforeCompile = (shader) => {
            shader.uniforms.uUltra = PcUltraGraphics.uUltra;
            shader.uniforms.uBiomeId = PcUltraGraphics.uBiomeId;
            shader.uniforms.uTime = (typeof InteractiveGrassSystem !== 'undefined' && InteractiveGrassSystem.uniforms) ? InteractiveGrassSystem.uniforms.uTime : { value: 0.0 };
            shader.uniforms.uGoboStrength = PcUltraGraphics.uGoboStrength;

            shader.vertexShader = `
                varying vec3 vUltraWPos;
                ${isWall ? 'varying vec3 vWallWNorm;' : ''}
                ${useWorldUv ? 'varying vec2 vWorldTileUv;' : ''}
                ${useWorldRockNormal ? 'varying vec3 vRockT;\nvarying vec3 vRockB;\nvarying vec3 vRockN;' : ''}
            ` + shader.vertexShader.replace(
                '#include <project_vertex>',
                `
                vec4 uWp = vec4( transformed, 1.0 );
                ${isWall ? 'vec3 uWn = objectNormal;' : ''}
                #ifdef USE_INSTANCING
                    uWp = instanceMatrix * uWp;
                    ${isWall ? 'uWn = mat3(instanceMatrix) * uWn;' : ''}
                #endif
                uWp = modelMatrix * uWp;
                vUltraWPos = uWp.xyz;
                ${isWall ? 'vWallWNorm = normalize(mat3(modelMatrix) * uWn);' : ''}
                ${useWorldUv ? `vWorldTileUv = vec2(uWp.x, -uWp.z) * ${tileFreq};` : ''}
                ${useWorldRockNormal ? `
                vRockT = normalize((viewMatrix * vec4(1.0, 0.0, 0.0, 0.0)).xyz);
                vRockB = normalize((viewMatrix * vec4(0.0, 0.0, -1.0, 0.0)).xyz);
                vRockN = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);` : ''}
                #include <project_vertex>
                `
            );

            let frag = `
                uniform float uUltra;
                uniform float uBiomeId;
                uniform float uTime;
                uniform float uGoboStrength;
                varying vec3 vUltraWPos;
                ${isWall ? 'varying vec3 vWallWNorm;' : ''}
                ${useWorldUv ? 'varying vec2 vWorldTileUv;' : ''}
                ${useWorldRockNormal ? 'varying vec3 vRockT;\nvarying vec3 vRockB;\nvarying vec3 vRockN;' : ''}
            ` + shader.fragmentShader;

            if (isWall) {
                frag = frag.replace(
                    '#include <map_fragment>',
                    `
                    #ifdef USE_MAP
                        vec3 wN = normalize(vWallWNorm);
                        vec3 triW = pow(abs(wN), vec3(4.5));
                        triW /= max(0.0001, triW.x + triW.y + triW.z);
                        vec4 txX = texture2D(map, vec2(vUltraWPos.z * 0.0068, vUltraWPos.y * 0.0115));
                        vec4 txY = texture2D(map, vec2(vUltraWPos.x * 0.0066, vUltraWPos.z * 0.0066));
                        vec4 txZ = texture2D(map, vec2(vUltraWPos.x * 0.0068, vUltraWPos.y * 0.0115));
                        vec4 triCol = txX * triW.x + txY * triW.y + txZ * triW.z;
                        triCol = mapTexelToLinear(triCol);
                        diffuseColor *= triCol;
                    #endif
                    `
                );
            } else if (useWorldUv) {
                frag = frag.replace(
                    '#include <map_fragment>',
                    `
                    vec3 rockTexLin = vec3(0.0);
                    #ifdef USE_MAP
                        vec4 texelColor = texture2D( map, vWorldTileUv );
                        texelColor = mapTexelToLinear( texelColor );
                        rockTexLin = texelColor.rgb;
                        diffuseColor *= texelColor;
                    #endif
                    `
                );
            }

            if (useWorldRockNormal) {
                frag = frag.replace(
                    '#include <normal_fragment_maps>',
                    `
                    #ifdef TANGENTSPACE_NORMALMAP
                        vec3 mapN = texture2D( normalMap, vWorldTileUv ).xyz * 2.0 - 1.0;
                        mapN.xy *= normalScale;
                        normal = normalize( vRockT * mapN.x + vRockB * mapN.y + vRockN * mapN.z );
                    #endif
                    `
                );
            }

            if (lType === 'rock' && bIdx === 1) {
                frag = frag.replace(
                    '#include <emissivemap_fragment>',
                    `
                    #include <emissivemap_fragment>
                    float magmaGlow = clamp((rockTexLin.r - rockTexLin.b * 1.45 - 0.04) * 3.4, 0.0, 1.0);
                    totalEmissiveRadiance += vec3(1.15, 0.34, 0.05) * (magmaGlow * 0.62);
                    `
                );
            }

            frag = frag.replace(
                '#include <color_fragment>',
                isWall
                ? `
                #include <color_fragment>
                {
                    vec3 cWN = normalize(vWallWNorm);
                    float upSlope = smoothstep(0.52, 0.88, cWN.y);
                    float sideFace = 1.0 - upSlope;
                    vec2 wp = vUltraWPos.xz * 0.013;
                    float warp = sin(wp.x * 1.8 + cos(wp.y * 1.5) * 1.5) * 1.85 + cos(wp.y * 2.1 - wp.x * 1.4) * 1.05;
                    float strata = sin(vUltraWPos.y * 0.22 + warp) * sideFace;
                    float fineStrata = sin(vUltraWPos.y * 0.56 - warp * 0.9 + wp.x * 2.9) * sideFace;
                    float blockVar = 0.5 + 0.30 * sin(wp.x * 0.95 + cos(wp.y * 0.85) * 1.7) + 0.20 * cos(wp.y * 1.25 - wp.x * 0.75);
                    float crackA = 1.0 - smoothstep(0.0, 0.14, abs(sin(wp.x * 2.9 + wp.y * 2.3 + warp * 0.65)));
                    float crackB = 1.0 - smoothstep(0.0, 0.12, abs(cos(wp.x * 4.2 - wp.y * 3.7 - vUltraWPos.y * 0.08)));
                    float crevice = clamp(crackA * 0.65 + crackB * 0.45, 0.0, 1.0);
                    float baseAO = smoothstep(-3.0, 26.0, vUltraWPos.y);
                    float topCrest = smoothstep(32.0, 58.0, vUltraWPos.y) * upSlope;
                    float detailStr = mix(0.68, 1.0, step(0.5, uUltra));
                    float rockMod = mix(0.46, 1.06, baseAO) * (0.88 + 0.18 * blockVar + (0.095 * strata + 0.045 * fineStrata - 0.16 * crevice) * detailStr);
                    diffuseColor.rgb *= rockMod;
                    // Accento naturale sulle terrazze superiori: muschio forestale / cenere vulcanica / brina glaciale
                    float mossPatch = smoothstep(0.32, 0.76, blockVar) * upSlope * smoothstep(24.0, 48.0, vUltraWPos.y);
                    vec3 topCapCol = uBiomeId > 1.5 ? vec3(0.42, 0.58, 0.72) : (uBiomeId > 0.5 ? vec3(0.24, 0.17, 0.14) : vec3(0.16, 0.24, 0.12));
                    diffuseColor.rgb = mix(diffuseColor.rgb, topCapCol, mossPatch * (uBiomeId > 1.5 ? 0.36 : 0.26));
                    vec3 rimTint = uBiomeId > 1.5 ? vec3(0.08, 0.16, 0.26) : (uBiomeId > 0.5 ? vec3(0.09, 0.048, 0.026) : vec3(0.04, 0.08, 0.035));
                    diffuseColor.rgb += rimTint * topCrest * mix(0.16, 0.26, detailStr);
                }
                `
                : `
                #include <color_fragment>
                ${bIdx === 2 ? `
                float iceTexMax = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b));
                if (iceTexMax > 0.38) {
                    float overI = iceTexMax - 0.38;
                    float compI = 0.38 + (0.28 * overI) / (0.28 + overI);
                    diffuseColor.rgb *= (compI / iceTexMax);
                }
                float iceL = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
                diffuseColor.rgb = max(vec3(0.0), mix(vec3(iceL), diffuseColor.rgb, 1.12));
                ` : ((lType === 'rock' && bIdx === 0) ? `
                float fL = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
                diffuseColor.rgb = max(vec3(0.0), mix(vec3(fL), diffuseColor.rgb, 1.10));
                ` : '')}
                if (uUltra > 0.5) {
                    // Anti-tiling world-space macro variazione che spezza la griglia 64x64 su schermi grandi
                    vec2 wp = vUltraWPos.xz * 0.0085;
                    float macroWaveA = sin(wp.x * 1.9 + cos(wp.y * 1.6) * 1.4);
                    float macroWaveB = cos(wp.y * 2.3 - sin(wp.x * 1.4) * 1.3);
                    float macro = clamp(0.5 + 0.26 * macroWaveA + 0.24 * macroWaveB, 0.0, 1.0);
                    float micro = sin(vUltraWPos.x * 0.22) * cos(vUltraWPos.z * 0.22) * 0.04;
                    vec3 coolShift = uBiomeId > 1.5 ? vec3(0.84, 0.94, 1.04) : (uBiomeId > 0.5 ? vec3(0.93, 0.92, 0.94) : vec3(0.91, 0.99, 0.93));
                    vec3 warmShift = uBiomeId > 1.5 ? vec3(0.93, 0.98, 1.03) : (uBiomeId > 0.5 ? vec3(1.05, 0.99, 0.94) : vec3(1.05, 1.02, 0.91));
                    float macroBright = uBiomeId > 1.5 ? (0.88 + macro * 0.12 + micro) : (0.91 + macro * 0.11 + micro);
                    diffuseColor.rgb *= mix(coolShift, warmShift, macro) * macroBright;
                } else {
                    // Anti-tiling leggero anche su smartphone Performance/Bilanciato (0 texture extra)
                    vec2 mWp = vUltraWPos.xz * 0.0082;
                    float mMacro = 0.5 + 0.28 * sin(mWp.x * 1.7 + mWp.y * 1.1) + 0.22 * cos(mWp.y * 2.1 - mWp.x * 1.3);
                    diffuseColor.rgb *= (0.93 + mMacro * 0.13);
                }
                // Ombre scorrevoli di fronde / fumo vulcanico / nuvole e aurora sul terreno (Gobo Shader a costo GPU minimo)
                if (uGoboStrength > 0.01) {
                    vec2 gp = vUltraWPos.xz * 0.0052;
                    float gt = uTime * 0.24;
                    float gWave1 = sin(gp.x * 1.75 + gt + cos(gp.y * 1.45 - gt * 0.65) * 1.25);
                    float gWave2 = cos(gp.y * 2.05 - gt * 0.85 + sin(gp.x * 1.30 + gt * 0.50) * 1.15);
                    float gMask = clamp(0.5 + 0.28 * gWave1 + 0.22 * gWave2, 0.0, 1.0);
                    float gMod = mix(1.0, mix(0.84, 1.10, gMask), uGoboStrength);
                    diffuseColor.rgb *= gMod;
                    if (uBiomeId < 0.5) {
                        // Foresta: macchie calde di sole filtrato tra le fronde
                        diffuseColor.rgb *= mix(vec3(0.97, 1.0, 1.02), vec3(1.04, 1.02, 0.94), gMask * uGoboStrength);
                    } else if (uBiomeId < 1.5) {
                        // Vulcano: bagliore caldo sottile tra le nuvole di cenere
                        float heatWave = smoothstep(0.60, 0.98, gMask) * uGoboStrength;
                        diffuseColor.rgb += vec3(0.045, 0.014, 0.003) * heatWave;
                    } else {
                        // Ghiaccio: riflesso cangiante d'aurora che scivola lentamente sulla neve
                        float aurora = smoothstep(0.56, 0.96, gMask) * uGoboStrength;
                        vec3 aurCol = mix(vec3(0.015, 0.060, 0.075), vec3(0.045, 0.030, 0.080), 0.5 + 0.5 * sin(gp.x * 0.9 - gt * 0.7));
                        diffuseColor.rgb += aurCol * aurora;
                    }
                }
                `
            );
            shader.fragmentShader = frag;
        };
        return mat;
    },

    createGodRayMaterial(opacityBoost = 1.0) {
        const mat = new THREE.MeshBasicMaterial({
            color: 0xffffff,
            transparent: true,
            opacity: 1.0,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            side: THREE.DoubleSide
        });
        mat.customProgramCacheKey = () => 'godray_v2_' + opacityBoost.toFixed(2);
        mat.onBeforeCompile = (shader) => {
            shader.uniforms.uTime = (typeof InteractiveGrassSystem !== 'undefined' && InteractiveGrassSystem.uniforms) ? InteractiveGrassSystem.uniforms.uTime : { value: 0.0 };
            shader.uniforms.uUltra = PcUltraGraphics.uUltra;
            shader.vertexShader = 'varying vec2 vRayUv;\nvarying float vRayRimFade;\n' + shader.vertexShader;
            shader.vertexShader = shader.vertexShader.replace(
                '#include <project_vertex>',
                `#include <project_vertex>
                vRayUv = uv;
                vec3 rNrm = normal;
                #ifdef USE_INSTANCING
                    rNrm = mat3(instanceMatrix) * rNrm;
                #endif
                vec3 rVN = normalize(normalMatrix * rNrm);
                vec3 rVV = normalize(-mvPosition.xyz);
                vRayRimFade = pow(abs(dot(rVN, rVV)), 1.55);`
            );
            shader.fragmentShader = 'uniform float uTime;\nuniform float uUltra;\nvarying vec2 vRayUv;\nvarying float vRayRimFade;\n' + shader.fragmentShader;
            shader.fragmentShader = shader.fragmentShader.replace(
                '#include <color_fragment>',
                `#include <color_fragment>
                float vFade = smoothstep(0.0, 0.05, vRayUv.y) * pow(1.0 - clamp(vRayUv.y, 0.0, 1.0), 2.15);
                float shaft = 0.72 + 0.28 * sin(vRayUv.x * 18.849 + uTime * 0.85);
                diffuseColor.a *= vFade * vRayRimFade * shaft * mix(0.075, 0.115, uUltra) * ${opacityBoost.toFixed(2)};`
            );
        };
        return mat;
    },

    getBattleScarAtlas() {
        if (this._battleScarAtlas) return this._battleScarAtlas;
        const size = 256, half = 128;
        const c = document.createElement('canvas');
        c.width = size; c.height = size;
        const ctx = c.getContext('2d');
        ctx.clearRect(0, 0, size, size);

        let seed = 918273;
        const rand = () => { seed = (seed * 1664525 + 1013904223) | 0; return ((seed >>> 0) / 4294967296); };

        // Cella (0, 0) in alto a sinistra -> UV (0.0, 0.5): Sangue / Veleno organico
        {
            const cx = 64, cy = 64;
            const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, 48);
            g.addColorStop(0, 'rgba(255,255,255,0.95)');
            g.addColorStop(0.58, 'rgba(235,235,235,0.78)');
            g.addColorStop(1, 'rgba(255,255,255,0)');
            ctx.fillStyle = g;
            ctx.beginPath(); ctx.arc(cx, cy, 48, 0, Math.PI * 2); ctx.fill();
            for (let i = 0; i < 16; i++) {
                const a = rand() * Math.PI * 2;
                const d = 18 + rand() * 36;
                const r = 4 + rand() * 11;
                ctx.fillStyle = `rgba(255,255,255,${(0.45 + rand() * 0.45).toFixed(2)})`;
                ctx.beginPath(); ctx.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, r, 0, Math.PI * 2); ctx.fill();
            }
        }

        // Cella (1, 0) in alto a destra -> UV (0.5, 0.5): Bruciatura / Scorch esplosiva
        {
            const cx = half + 64, cy = 64;
            const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, 56);
            g.addColorStop(0, 'rgba(255,255,255,0.96)');
            g.addColorStop(0.48, 'rgba(220,220,220,0.82)');
            g.addColorStop(0.80, 'rgba(180,180,180,0.34)');
            g.addColorStop(1, 'rgba(255,255,255,0)');
            ctx.fillStyle = g;
            ctx.beginPath(); ctx.arc(cx, cy, 56, 0, Math.PI * 2); ctx.fill();
            for (let i = 0; i < 18; i++) {
                const a = (Math.PI * 2 / 18) * i + (rand() - 0.5) * 0.28;
                const len = 30 + rand() * 26;
                ctx.strokeStyle = `rgba(255,255,255,${(0.32 + rand() * 0.35).toFixed(2)})`;
                ctx.lineWidth = 3 + rand() * 5;
                ctx.lineCap = 'round';
                ctx.beginPath();
                ctx.moveTo(cx + Math.cos(a) * 10, cy + Math.sin(a) * 10);
                ctx.lineTo(cx + Math.cos(a) * len, cy + Math.sin(a) * len);
                ctx.stroke();
            }
        }

        // Cella (0, 1) in basso a sinistra -> UV (0.0, 0.0): lasciata vuota (fiocco di neve rimosso)

        // Cella (1, 1) in basso a destra -> UV (0.5, 0.0): Crepe radiali da impatto
        {
            const cx = half + 64, cy = half + 64;
            const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, 34);
            g.addColorStop(0, 'rgba(255,255,255,0.86)');
            g.addColorStop(0.55, 'rgba(200,200,200,0.40)');
            g.addColorStop(1, 'rgba(255,255,255,0)');
            ctx.fillStyle = g;
            ctx.beginPath(); ctx.arc(cx, cy, 34, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = 'rgba(255,255,255,0.95)';
            ctx.lineCap = 'round';
            for (let i = 0; i < 9; i++) {
                let a = (Math.PI * 2 / 9) * i + (rand() - 0.5) * 0.35;
                let px = cx, py = cy;
                ctx.lineWidth = 3.4;
                ctx.beginPath(); ctx.moveTo(px, py);
                for (let seg = 1; seg <= 4; seg++) {
                    a += (rand() - 0.5) * 0.45;
                    const step = 10 + rand() * 6;
                    px += Math.cos(a) * step;
                    py += Math.sin(a) * step;
                    ctx.lineTo(px, py);
                }
                ctx.stroke();
                ctx.lineWidth = 1.6;
                const branchA = a + (rand() > 0.5 ? 0.6 : -0.6);
                ctx.beginPath(); ctx.moveTo(px - Math.cos(a) * 12, py - Math.sin(a) * 12);
                ctx.lineTo(px - Math.cos(a) * 12 + Math.cos(branchA) * 16, py - Math.sin(a) * 12 + Math.sin(branchA) * 16);
                ctx.stroke();
            }
        }

        const tex = new THREE.CanvasTexture(c);
        tex.encoding = THREE.sRGBEncoding;
        tex.magFilter = THREE.LinearFilter;
        tex.minFilter = THREE.LinearMipmapLinearFilter;
        tex._isGlobalCached = true;
        this._battleScarAtlas = tex;
        return tex;
    },

    getStreakTexture() {
        if (this._streakTex) return this._streakTex;
        const c = document.createElement('canvas');
        c.width = 128; c.height = 32;
        const ctx = c.getContext('2d');
        const g = ctx.createLinearGradient(0, 0, 128, 0);
        g.addColorStop(0.0, 'rgba(255,255,255,0.0)');
        g.addColorStop(0.45, 'rgba(255,255,255,0.42)');
        g.addColorStop(0.88, 'rgba(255,255,255,0.92)');
        g.addColorStop(1.0, 'rgba(255,255,255,0.0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 128, 32);

        ctx.globalCompositeOperation = 'destination-in';
        const vg = ctx.createLinearGradient(0, 0, 0, 32);
        vg.addColorStop(0.0, 'rgba(255,255,255,0.0)');
        vg.addColorStop(0.5, 'rgba(255,255,255,1.0)');
        vg.addColorStop(1.0, 'rgba(255,255,255,0.0)');
        ctx.fillStyle = vg;
        ctx.fillRect(0, 0, 128, 32);

        const tex = new THREE.CanvasTexture(c);
        tex.encoding = THREE.sRGBEncoding;
        this._streakTex = tex;
        return tex;
    },

    createPostPass() {
        if (typeof THREE.ShaderPass === 'undefined') return null;
        const shader = {
            uniforms: {
                tDiffuse: { value: null },
                uResolution: { value: new THREE.Vector2(window.innerWidth || 1920, window.innerHeight || 1080) },
                uBiomeId: PcUltraGraphics.uBiomeId,
                uTrauma: PcUltraGraphics.uTrauma,
                uUltra: PcUltraGraphics.uUltra,
                uIsMobile: { value: (typeof isTouchDevice !== 'undefined' && isTouchDevice) ? 1.0 : 0.0 }
            },
            vertexShader: `
                varying vec2 vUv;
                void main() {
                    vUv = uv;
                    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
                }
            `,
            fragmentShader: `
                uniform sampler2D tDiffuse;
                uniform vec2 uResolution;
                uniform float uBiomeId;
                uniform float uTrauma;
                uniform float uUltra;
                uniform float uIsMobile;
                varying vec2 vUv;

                float getLuma(vec3 c) {
                    return sqrt(max(0.0, dot(c, vec3(0.299, 0.587, 0.114))));
                }

                void main() {
                    if (uUltra < 0.5) {
                        gl_FragColor = texture2D(tDiffuse, vUv);
                        #include <encodings_fragment>
                        return;
                    }
                    vec2 invRes = 1.0 / max(uResolution, vec2(1.0));

                    // 1. FXAA adattivo sui bordi con early-out sulle zone uniformi (risparmia 4 campionamenti su ~75% dei pixel)
                    vec3 rgbNW = texture2D(tDiffuse, vUv + vec2(-1.0, -1.0) * invRes).rgb;
                    vec3 rgbNE = texture2D(tDiffuse, vUv + vec2( 1.0, -1.0) * invRes).rgb;
                    vec3 rgbSW = texture2D(tDiffuse, vUv + vec2(-1.0,  1.0) * invRes).rgb;
                    vec3 rgbSE = texture2D(tDiffuse, vUv + vec2( 1.0,  1.0) * invRes).rgb;
                    vec3 rgbM  = texture2D(tDiffuse, vUv).rgb;

                    float lumaNW = getLuma(rgbNW);
                    float lumaNE = getLuma(rgbNE);
                    float lumaSW = getLuma(rgbSW);
                    float lumaSE = getLuma(rgbSE);
                    float lumaM  = getLuma(rgbM);

                    float lumaMin = min(lumaM, min(min(lumaNW, lumaNE), min(lumaSW, lumaSE)));
                    float lumaMax = max(lumaM, max(max(lumaNW, lumaNE), max(lumaSW, lumaSE)));
                    float edgeContrast = lumaMax - lumaMin;

                    vec3 col = rgbM;
                    float edgeThresh = max(mix(0.03125, 0.045, uIsMobile), lumaMax * mix(0.125, 0.148, uIsMobile));
                    if (edgeContrast >= edgeThresh) {
                        vec2 dir;
                        dir.x = -((lumaNW + lumaNE) - (lumaSW + lumaSE));
                        dir.y =  ((lumaNW + lumaSW) - (lumaNE + lumaSE));
                        float dirReduce = max((lumaNW + lumaNE + lumaSW + lumaSE) * 0.03125, 0.0078125);
                        float rcpDirMin = 1.0 / (min(abs(dir.x), abs(dir.y)) + dirReduce);
                        float fxaaSpan = mix(6.0, 3.5, uIsMobile);
                        dir = clamp(dir * rcpDirMin, vec2(-fxaaSpan), vec2(fxaaSpan)) * invRes;

                        vec3 rgbA = 0.5 * (
                            texture2D(tDiffuse, vUv + dir * (1.0 / 3.0 - 0.5)).rgb +
                            texture2D(tDiffuse, vUv + dir * (2.0 / 3.0 - 0.5)).rgb
                        );
                        vec3 rgbB = rgbA * 0.5 + 0.25 * (
                            texture2D(tDiffuse, vUv + dir * -0.5).rgb +
                            texture2D(tDiffuse, vUv + dir *  0.5).rgb
                        );
                        float lumaB = getLuma(rgbB);
                        vec3 fxaaCol = (lumaB < lumaMin || lumaB > lumaMax) ? rgbA : rgbB;
                        col = mix(rgbM, fxaaCol, mix(1.0, 0.78, uIsMobile));
                    }

                    // 2. Contrast-Adaptive Sharpen bilanciato per DPR 1.25 su Smartphone Ultra (nitidezza pulita senza aloni o grana)
                    vec3 blur4 = (rgbNW + rgbNE + rgbSW + rgbSE) * 0.25;
                    float sharpAmt = mix(mix(0.14, 0.22, uIsMobile), mix(0.05, 0.075, uIsMobile), smoothstep(0.10, 0.55, edgeContrast));
                    float sharpCap = mix(0.10, 0.068, uIsMobile);
                    vec3 sharpDelta = clamp((col - blur4) * sharpAmt, vec3(-sharpCap), vec3(sharpCap));
                    col = clamp(col + sharpDelta, 0.0, 4.0);

                    // 3. Aberrazione cromatica radiale sugli impatti pesanti (trauma)
                    if (uTrauma > 0.08) {
                        vec2 fromCenter = vUv - vec2(0.5);
                        float edgeDist = dot(fromCenter, fromCenter);
                        vec2 shift = fromCenter * (uTrauma * 0.0065 * edgeDist);
                        col.r = mix(col.r, texture2D(tDiffuse, vUv + shift).r, 0.65);
                        col.b = mix(col.b, texture2D(tDiffuse, vUv - shift).b, 0.65);
                    }

                    // 4. Bilanciamento Esposizione, Contrasto S-Curve e Tone-Mapping a preservazione cromatica (calibrato per Smartphone Ultra e Bioma Ghiaccio)
                    float isIceBiome = smoothstep(1.5, 1.8, uBiomeId);
                    col = max(col, vec3(0.0)) * mix(mix(0.92, 0.89, isIceBiome), mix(0.89, 0.88, isIceBiome), uIsMobile);
                    float linY = dot(col, vec3(0.2126, 0.7152, 0.0722));
                    float rawMax = max(col.r, max(col.g, col.b));
                    float peakMetric = mix(linY, rawMax, 0.70);
                    if (peakMetric > 0.0001) {
                        float percP = sqrt(peakMetric);
                        float sCurve = -0.034 * sin(min(1.0, percP / 0.86) * 6.2831853) * (1.0 - smoothstep(0.62, 0.98, percP));
                        float percMapped = max(0.0, percP + sCurve);
                        float targetP = percMapped * percMapped;
                        float kneeStart = mix(0.54, mix(0.52, 0.54, isIceBiome), uIsMobile);
                        float kneeHead  = mix(0.34, mix(0.32, 0.34, isIceBiome), uIsMobile);
                        if (targetP > kneeStart) {
                            float overP = targetP - kneeStart;
                            targetP = kneeStart + (kneeHead * overP) / (kneeHead + overP);
                        }
                        col *= (targetP / peakMetric);
                    }
                    float gradedY = dot(col, vec3(0.2126, 0.7152, 0.0722));
                    float maxCh = max(col.r, max(col.g, col.b));
                    float minCh = min(col.r, min(col.g, col.b));
                    float satEst = maxCh > 0.0001 ? (maxCh - minCh) / maxCh : 0.0;
                    float isFireBiome = smoothstep(0.5, 0.8, uBiomeId) * (1.0 - isIceBiome);
                    float baseVib = mix(mix(0.12, 0.125, uIsMobile), mix(0.10, 0.09, uIsMobile), isFireBiome);
                    baseVib = mix(baseVib, mix(0.12, 0.105, uIsMobile), isIceBiome);
                    float vibAmt = baseVib * (1.0 - satEst * 0.60) * smoothstep(0.02, 0.14, gradedY);
                    col = max(vec3(0.0), vec3(gradedY) + (col - vec3(gradedY)) * (1.0 + vibAmt));

                    // Roll-off morbido solo sull'eccesso estremo di blu neon nel bioma Ghiaccio (preserva azzurri glaciali vibranti senza affaticare la vista)
                    if (isIceBiome > 0.01) {
                        float blueExcess = max(0.0, (col.b - max(col.r, col.g)) - 0.12);
                        float desatIce = clamp(blueExcess * mix(0.18, 0.28, uIsMobile), 0.0, 0.06) * isIceBiome;
                        float iceY = dot(col, vec3(0.2126, 0.7152, 0.0722));
                        col = mix(col, vec3(iceY), desatIce);
                    }
                    // Roll-off leggero dell'eccesso di rosso sui mezzitoni/ombre del bioma Fuoco (preserva intatti lava, fiamme e telegraph luminosi)
                    if (isFireBiome > 0.01) {
                        float firePeak = max(col.r, max(col.g, col.b));
                        float midRedWeight = 1.0 - smoothstep(0.42, 0.85, firePeak);
                        float redExcess = max(0.0, col.r - max(col.g, col.b));
                        float desatFire = clamp(redExcess * mix(0.22, 0.34, uIsMobile), 0.0, 0.12) * isFireBiome * midRedWeight;
                        float fireY = dot(col, vec3(0.2126, 0.7152, 0.0722));
                        col = mix(col, vec3(fireY), desatFire);
                    }

                    // Soft-ceiling a rapporto RGB costante: impedisce il clipping del singolo canale prima di LinearToSRGB
                    float curMax = max(col.r, max(col.g, col.b));
                    float ceilKnee = mix(0.84, 0.82, uIsMobile);
                    if (curMax > ceilKnee) {
                        float ceilHead = mix(0.14, 0.16, uIsMobile);
                        float overC = curMax - ceilKnee;
                        float compMax = ceilKnee + (ceilHead * overC) / (ceilHead + overC);
                        col *= (compMax / curMax);
                    }

                    vec3 shadowTint = uBiomeId > 1.5 ? vec3(0.94, 0.985, 1.045) : (uBiomeId > 0.5 ? vec3(1.015, 0.99, 0.985) : vec3(0.98, 1.02, 0.99));
                    float lum = getLuma(col);
                    col *= mix(shadowTint, vec3(0.99, 0.99, 0.99), smoothstep(0.20, 0.85, lum));

                    gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
                    #include <encodings_fragment>
                }
            `
        };
        const pass = new THREE.ShaderPass(shader);
        // Ricollega per riferimento gli uniform condivisi: ShaderPass li clona per valore con UniformsUtils.clone()
        pass.uniforms.uBiomeId = PcUltraGraphics.uBiomeId;
        pass.uniforms.uTrauma = PcUltraGraphics.uTrauma;
        pass.uniforms.uUltra = PcUltraGraphics.uUltra;
        return pass;
    },

    applyEnvironment(themeIdx = 0) {
        if (typeof Game === 'undefined' || !Game.scene || !Game.renderer) return;
        this.uBiomeId.value = (themeIdx === 1 || themeIdx === 2) ? themeIdx : 0;
        const isDarkness = !!(Game.isCorrupted && !Game.isBossFloor && Game.corruptedType === 'darkness');
        if (typeof AppSettings !== 'undefined' && AppSettings.isUltraPC && !isDarkness && !Game.arenaEvolution) {
            Game.scene.environment = this.getEnvMap(Game.renderer, themeIdx);
        } else {
            Game.scene.environment = null;
        }
    },

    getToneMappingExposure(themeIdx = 0) {
        // Calibrato per ACESFilmic su Mobile Performance/Bilanciato: mantiene colori luminosi e vibranti con roll-off morbido sui neon
        if (themeIdx === 2) return 1.18;
        if (themeIdx === 1) return 1.24;
        return 1.26;
    },

    getBiomeRimHex(themeIdx = 0) {
        if (themeIdx === 2) return 0x7ae2ff;
        if (themeIdx === 1) return 0xff9a44;
        return 0x8ef09a;
    },

    updateAtmosphereMood(dt = 0.016) {
        if (typeof Game === 'undefined') return;
        const themeIdx = (Game.currentThemeIndex !== undefined) ? Game.currentThemeIndex : 0;
        const isDarkness = !!(Game.isCorrupted && !Game.isBossFloor && Game.corruptedType === 'darkness');
        const isUltra = (typeof AppSettings !== 'undefined' && AppSettings.isUltraPC);
        const isLow = (typeof AppSettings !== 'undefined' && AppSettings.isLow);

        if (Game.ultimateActive) {
            this._rimTargetCol.setHex(0xffdf66);
        } else if (Game.isCorrupted && !Game.isBossFloor && !isDarkness) {
            this._rimBlendTmp.setHex(this.getBiomeRimHex(themeIdx));
            this._rimTargetCol.setHex(0xc87cff).lerp(this._rimBlendTmp, 0.35);
        } else {
            this._rimTargetCol.setHex(this.getBiomeRimHex(themeIdx));
        }

        const lerpStep = Math.min(1.0, Math.max(0.05, dt * 3.5));
        this.uRimColor.value.lerp(this._rimTargetCol, lerpStep);

        const targetRimInt = isDarkness ? 0.24 : (Game.ultimateActive ? 0.68 : (isUltra ? 0.44 : (isLow ? 0.52 : 0.54)));
        this.uRimIntensity.value += (targetRimInt - this.uRimIntensity.value) * lerpStep;

        const targetGobo = (isDarkness || Game.arenaEvolution || isLow) ? 0.0 : (isUltra ? 1.0 : 0.62);
        this.uGoboStrength.value += (targetGobo - this.uGoboStrength.value) * lerpStep;

        if (Game.renderer && Game.renderer.toneMapping === THREE.ACESFilmicToneMapping) {
            const targetExp = this.getToneMappingExposure(themeIdx) * (Game.ultimateActive ? 1.04 : 1.0);
            Game.renderer.toneMappingExposure += (targetExp - Game.renderer.toneMappingExposure) * lerpStep;
        }
    },

    syncState(biomeChangeOnly = false) {
        const isUltraPC = (typeof AppSettings !== 'undefined' && AppSettings.isUltraPC);
        const isLow = (typeof AppSettings !== 'undefined' && AppSettings.isLow);
        const isDarkness = (typeof Game !== 'undefined' && Game.isCorrupted && !Game.isBossFloor && Game.corruptedType === 'darkness');
        this.uUltra.value = isUltraPC ? 1.0 : 0.0;

        const themeIdx = (typeof Game !== 'undefined' && Game.currentThemeIndex !== undefined) ? Game.currentThemeIndex : 0;
        if (!biomeChangeOnly && isUltraPC && typeof Game !== 'undefined' && Game.renderer) {
            this.prewarmAllThemes(Game.renderer);
        }
        this.applyEnvironment(themeIdx);

        // ACESFilmicToneMapping attivo quando non c'è l'EffectComposer (Performance & Bilanciato mobile): zero costi extra, resa cinematografica!
        if (typeof Game !== 'undefined' && Game.renderer) {
            const useComposer = (!isLow && !AppSettings.useMobileLimits && !!Game.composer);
            const targetTM = useComposer ? THREE.NoToneMapping : THREE.ACESFilmicToneMapping;
            const prevTM = Game.renderer.toneMapping;
            Game.renderer.toneMapping = targetTM;
            Game.renderer.toneMappingExposure = useComposer ? 1.0 : this.getToneMappingExposure(themeIdx);
            if (prevTM !== targetTM && Game.scene) {
                Game.scene.traverse(obj => {
                    if ((obj.isMesh || obj.isInstancedMesh) && obj.material) {
                        if (Array.isArray(obj.material)) obj.material.forEach(m => { if (m) m.needsUpdate = true; });
                        else obj.material.needsUpdate = true;
                    }
                });
            }
        }

        this.uRimColor.value.setHex(this.getBiomeRimHex(themeIdx));
        this.uRimIntensity.value = isDarkness ? 0.24 : (isUltraPC ? 0.44 : (isLow ? 0.52 : 0.54));
        this.uGoboStrength.value = (isDarkness || isLow || (typeof Game !== 'undefined' && Game.arenaEvolution)) ? 0.0 : (isUltraPC ? 1.0 : 0.62);

        if (typeof Game !== 'undefined') {
            if (Game.rimLight) {
                Game.rimLight.intensity = (isUltraPC && !isDarkness && !Game.arenaEvolution) ? (isTouchDevice ? 0.12 : 0.18) : 0.0;
                const rimHex = themeIdx === 2 ? 0x6cc4f4 : (themeIdx === 1 ? 0xf2b078 : 0x66cc99);
                Game.rimLight.color.setHex(rimHex);
                // Rimuove fisicamente rimLight da scene in Performance/Bilanciata per dimezzare NUM_DIR_LIGHTS negli shader (Ultra invariata)
                if (Game.scene) {
                    if (isUltraPC && Game.rimLight.parent !== Game.scene) Game.scene.add(Game.rimLight);
                    else if (!isUltraPC && Game.rimLight.parent === Game.scene) Game.scene.remove(Game.rimLight);
                }
            }
            if (Game.ultraPostPass) {
                Game.ultraPostPass.enabled = !AppSettings.isLow && !AppSettings.useMobileLimits;
                if (Game.ultraPostPass.uniforms && Game.ultraPostPass.uniforms.uResolution && Game.renderer) {
                    const pr = AppSettings.getTargetPixelRatio();
                    Game.ultraPostPass.uniforms.uResolution.value.set(Math.max(1, Math.floor(Game.width * pr)), Math.max(1, Math.floor(Game.height * pr)));
                }
            }
            if (!isLow && Game.ensureAmbientGpuSystem) {
                Game.ensureAmbientGpuSystem();
            }
            if (Game.ambientGpuSystem) {
                Game.ambientGpuSystem.visible = !isLow && (themeIdx !== 2) && !isDarkness;
                if (Game.ambientGpuSystem.geometry && Game.ambientGpuSystem.geometry.attributes && Game.ambientGpuSystem.geometry.attributes.position) {
                    const maxAmb = Game.ambientGpuSystem.geometry.attributes.position.count;
                    const drawAmb = isUltraPC ? maxAmb : Math.min(maxAmb, isTouchDevice ? 44 : 72);
                    Game.ambientGpuSystem.geometry.setDrawRange(0, drawAmb);
                }
                if (Game.ambientGpuMat && Game.ambientGpuMat.uniforms) {
                    const pr = AppSettings.getTargetPixelRatio();
                    Game.ambientGpuMat.uniforms.uTheme.value = themeIdx;
                    Game.ambientGpuMat.uniforms.uSizeScale.value = 1950.0 * pr;
                }
            }
            if (!biomeChangeOnly) {
                if (Game.syncFlashLights) Game.syncFlashLights();
                else if (Game.ensureFlashLights) Game.ensureFlashLights();
            }
        }

        if (biomeChangeOnly) return;

        // Normal Maps procedurali su Terreno, Muri e Props solo in PC Ultra
        if (window.GLOBAL_THEME_MATS && typeof Preloader !== 'undefined' && Preloader.textures) {
            const variants = ['', '_lava', '_ice'];
            for (let i = 0; i < window.GLOBAL_THEME_MATS.length; i++) {
                const mats = window.GLOBAL_THEME_MATS[i];
                const v = variants[i] || '';
                if (!mats) continue;
                const pairs = [
                    { mat: mats.dirt, tex: Preloader.textures['dirt' + v], str: 1.45, scale: 0.42 },
                    { mat: mats.rock, tex: Preloader.textures['rock' + v], str: 1.95, scale: 0.62 },
                    { mat: mats.wall, tex: Preloader.textures['wall' + v] || Preloader.textures['rock' + v], str: 2.15, scale: 0.68 }
                ];
                for (let j = 0; j < pairs.length; j++) {
                    const pr = pairs[j];
                    if (!pr.mat) continue;
                    const wantNm = isUltraPC ? this.getNormalMap(pr.tex, pr.str) : null;
                    if (!!pr.mat.normalMap !== !!wantNm || pr.mat.normalMap !== wantNm) {
                        const changedPresence = (!!pr.mat.normalMap !== !!wantNm);
                        pr.mat.normalMap = wantNm;
                        if (wantNm && pr.mat.normalScale) pr.mat.normalScale.set(pr.scale, pr.scale);
                        if (changedPresence) pr.mat.needsUpdate = true;
                    }
                }
            }
        }
        if (window.GLOBAL_PIT_RIMSTONE_MATS && typeof Preloader !== 'undefined' && Preloader.textures) {
            const variants = ['', '_lava', '_ice'];
            for (let i = 0; i < 3; i++) {
                const rMat = window.GLOBAL_PIT_RIMSTONE_MATS[i];
                const v = variants[i] || '';
                const rTex = Preloader.textures['wall' + v] || Preloader.textures['rock' + v];
                if (!rMat || !rTex) continue;
                const wantRimNm = isUltraPC ? this.getNormalMap(rTex, 2.15) : null;
                if (rMat.normalMap !== wantRimNm) {
                    const changedPresence = (!!rMat.normalMap !== !!wantRimNm);
                    rMat.normalMap = wantRimNm;
                    if (wantRimNm && rMat.normalScale) rMat.normalScale.set(0.68, 0.68);
                    if (changedPresence) rMat.needsUpdate = true;
                }
            }
        }
        if (window.GLOBAL_PIT_BANK_MATS && typeof Preloader !== 'undefined' && Preloader.textures) {
            const variants = ['', '_lava', '_ice'];
            const useBump = (typeof AppSettings === 'undefined' || AppSettings.usePrimaryBump);
            for (let i = 0; i < 3; i++) {
                const mBk = window.GLOBAL_PIT_BANK_MATS[i];
                const bTex = Preloader.textures['rock' + (variants[i] || '')];
                if (!mBk || !bTex) continue;
                const wantBankBump = useBump ? (this.getHeightBumpMap(bTex) || bTex) : null;
                if (mBk.bumpMap !== wantBankBump) {
                    const changedPresence = (!!mBk.bumpMap !== !!wantBankBump);
                    mBk.bumpMap = wantBankBump;
                    if (changedPresence) mBk.needsUpdate = true;
                }
            }
        }

        if (typeof SharedMat !== 'undefined') {
            const propPairs = [
                { mat: SharedMat.crate, str: 1.7, scale: 0.50 },
                { mat: SharedMat.urn, str: 1.5, scale: 0.42 }
            ];
            for (let i = 0; i < propPairs.length; i++) {
                const pm = propPairs[i];
                if (!pm.mat) continue;
                const wantNm = isUltraPC ? this.getNormalMap(pm.mat.map, pm.str) : null;
                if (pm.mat.normalMap !== wantNm) {
                    const changedPresence = (!!pm.mat.normalMap !== !!wantNm);
                    pm.mat.normalMap = wantNm;
                    if (wantNm && pm.mat.normalScale) pm.mat.normalScale.set(pm.scale, pm.scale);
                    if (changedPresence) pm.mat.needsUpdate = true;
                }
            }
            if (SharedMat.coin) {
                SharedMat.coin.envMapIntensity = isUltraPC ? 1.18 : 1.0;
            }
            if (SharedMat.coinRim) {
                SharedMat.coinRim.envMapIntensity = isUltraPC ? 1.18 : 1.0;
            }
        }

        if (typeof Game !== 'undefined' && Game.enemies) {
            for (let i = 0; i < Game.enemies.length; i++) {
                const e = Game.enemies[i];
                if (!e || !e.mat || e.type === 'crystal' || e.isPursuer) continue;
                const eTex = getEnemyTexture(e.type, e._builtBossElement);
                const wantBump = (typeof AppSettings !== 'undefined' && AppSettings.useEnemyBump) ? eTex : null;
                if (e.mat.map !== eTex || e.mat.bumpMap !== wantBump) {
                    const chg = (!!e.mat.bumpMap !== !!wantBump);
                    e.mat.map = eTex;
                    e.mat.bumpMap = wantBump;
                    if (chg) e.mat.needsUpdate = true;
                }
            }
        }
    }
};

const ModelTextureFactory = {
    _skinCache: {},
    _enemyCache: {},
    _utilCache: {},
    _partMapCache: {},

    _makeRand(str) {
        let seed = 2166136261;
        for (let i = 0; i < str.length; i++) {
            seed ^= str.charCodeAt(i);
            seed = Math.imul(seed, 16777619);
        }
        return () => {
            seed = (seed * 1664525 + 1013904223) | 0;
            return ((seed >>> 0) / 4294967296);
        };
    },

    _rectPx(rect, sz) {
        return {
            x: rect.u0 * sz,
            y: (1.0 - rect.v1) * sz,
            w: (rect.u1 - rect.u0) * sz,
            h: (rect.v1 - rect.v0) * sz
        };
    },

    _getAtlasSize() {
        const exportSz = (typeof window !== 'undefined' && window.ATLAS_EXPORT_SIZE) ? window.ATLAS_EXPORT_SIZE : 0;
        if (exportSz) return exportSz;
        const isUltra = (typeof AppSettings !== 'undefined' && (AppSettings.isUltra || AppSettings.isUltraPC));
        const mob = (typeof isTouchDevice !== 'undefined' && isTouchDevice);
        return (mob && !isUltra) ? 256 : 512;
    },

    _finalizeTex(canvas, repeatX = false, repeatY = false, isTrueColor = false) {
        const mob = (typeof isTouchDevice !== 'undefined' && isTouchDevice);
        const tex = new THREE.CanvasTexture(canvas);
        tex.wrapS = repeatX ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
        tex.wrapT = repeatY ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
        tex.encoding = THREE.sRGBEncoding;
        tex.magFilter = THREE.LinearFilter;
        tex.minFilter = THREE.LinearMipmapLinearFilter;
        tex.anisotropy = (typeof AppSettings !== 'undefined' && AppSettings.getTargetAnisotropy)
            ? AppSettings.getTargetAnisotropy(mob ? 4 : 8)
            : (mob ? 4 : 8);
        if (isTrueColor) tex._isCustomAtlas = true;
        tex.needsUpdate = true;
        return tex;
    },

    _getPartUvStats(pd) {
        if (!pd || !pd.u || pd.u.length < 6) return null;
        const u = pd.u, p = pd.p || [];
        let u0 = 1, u1 = 0, v0 = 1, v1 = 0;
        for (let i = 0; i < u.length; i += 2) {
            const ux = u[i], vy = u[i + 1];
            if (ux < u0) u0 = ux; if (ux > u1) u1 = ux;
            if (vy < v0) v0 = vy; if (vy > v1) v1 = vy;
        }
        if (u1 <= u0 || v1 <= v0) return null;
        let zMax = -Infinity, xMin = Infinity, xMax = -Infinity, yMin = Infinity, yMax = -Infinity;
        for (let i = 0; i < p.length; i += 3) {
            if (p[i] < xMin) xMin = p[i]; if (p[i] > xMax) xMax = p[i];
            if (p[i + 1] < yMin) yMin = p[i + 1]; if (p[i + 1] > yMax) yMax = p[i + 1];
            if (p[i + 2] > zMax) zMax = p[i + 2];
        }
        const cx = (xMin + xMax) * 0.5;
        const halfX = Math.max(1e-3, (xMax - xMin) * 0.28);
        let sumU = 0, sumV = 0, cnt = 0;
        const vc = p.length / 3;
        for (let i = 0; i < vc; i++) {
            const x = p[i * 3], z = p[i * 3 + 2];
            if (z >= zMax - Math.max(0.8, (zMax * 0.28)) && Math.abs(x - cx) <= halfX) {
                sumU += u[i * 2];
                sumV += u[i * 2 + 1];
                cnt++;
            }
        }
        return {
            rect: { u0, v0, u1, v1 },
            frontU: cnt > 0 ? (sumU / cnt) : (u0 + u1) * 0.5,
            frontV: cnt > 0 ? (sumV / cnt) : (v0 + v1) * 0.5
        };
    },

    _paintGradBox(ctx, r, cTop, cMid, cBot, rand, bleed = 4, grainCount = 14) {
        const bx = r.x - bleed, by = r.y - bleed, bw = r.w + bleed * 2, bh = r.h + bleed * 2;
        ctx.save();
        ctx.beginPath(); ctx.rect(bx, by, bw, bh); ctx.clip();
        const g = ctx.createLinearGradient(0, r.y, 0, r.y + r.h);
        g.addColorStop(0.0, cTop);
        g.addColorStop(0.52, cMid);
        g.addColorStop(1.0, cBot);
        ctx.fillStyle = g;
        ctx.fillRect(bx, by, bw, bh);

        for (let i = 0; i < grainCount; i++) {
            const cx = r.x + rand() * r.w;
            const cy = r.y + rand() * r.h;
            const rad = Math.max(2, (0.08 + rand() * 0.16) * Math.max(r.w, r.h));
            const rg = ctx.createRadialGradient(cx, cy, 0.5, cx, cy, rad);
            rg.addColorStop(0, rand() > 0.48 ? 'rgba(255,255,255,0.09)' : 'rgba(0,0,0,0.16)');
            rg.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = rg;
            ctx.beginPath(); ctx.arc(cx, cy, rad, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
    },

    _drawDiamond(ctx, cx, cy, rx, ry, fill, stroke, lw = 1.5) {
        ctx.beginPath();
        ctx.moveTo(cx, cy - ry);
        ctx.lineTo(cx + rx, cy);
        ctx.lineTo(cx, cy + ry);
        ctx.lineTo(cx - rx, cy);
        ctx.closePath();
        if (fill) { ctx.fillStyle = fill; ctx.fill(); }
        if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
    },

    _drawStar4(ctx, cx, cy, r, col) {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(cx, cy - r);
        ctx.lineTo(cx + r * 0.28, cy - r * 0.28);
        ctx.lineTo(cx + r, cy);
        ctx.lineTo(cx + r * 0.28, cy + r * 0.28);
        ctx.lineTo(cx, cy + r);
        ctx.lineTo(cx - r * 0.28, cy + r * 0.28);
        ctx.lineTo(cx - r, cy);
        ctx.lineTo(cx - r * 0.28, cy - r * 0.28);
        ctx.closePath();
        ctx.fill();
    },

    _drawRivetedPlates(ctx, r, cTop, cBot, seamCol, rivetCol, rows = 2, cols = 2, sz = 512) {
        ctx.save();
        ctx.beginPath(); ctx.rect(r.x - 2, r.y - 2, r.w + 4, r.h + 4); ctx.clip();
        const cw = r.w / cols, ch = r.h / rows;
        ctx.strokeStyle = seamCol;
        ctx.lineWidth = Math.max(1, sz * 0.0045);
        const rr = Math.max(1.2, Math.min(cw, ch) * 0.065);
        for (let gx = 0; gx < cols; gx++) {
            for (let gy = 0; gy < rows; gy++) {
                const px = r.x + gx * cw, py = r.y + gy * ch;
                const pg = ctx.createLinearGradient(px, py, px, py + ch);
                pg.addColorStop(0, cTop);
                pg.addColorStop(1, cBot);
                ctx.fillStyle = pg;
                ctx.fillRect(px + 1, py + 1, cw - 2, ch - 2);
                ctx.strokeStyle = 'rgba(255,255,255,0.16)';
                ctx.strokeRect(px + 2, py + 2, Math.max(1, cw - 4), Math.max(1, ch - 4));
                ctx.strokeStyle = seamCol;
                ctx.strokeRect(px + 0.5, py + 0.5, cw - 1, ch - 1);
                if (cw > 12 && ch > 12) {
                    const inset = Math.max(3, Math.min(cw, ch) * 0.14);
                    ctx.fillStyle = rivetCol;
                    const pts = [[px + inset, py + inset], [px + cw - inset, py + inset], [px + inset, py + ch - inset], [px + cw - inset, py + ch - inset]];
                    for (let k = 0; k < 4; k++) {
                        ctx.beginPath(); ctx.arc(pts[k][0], pts[k][1], rr, 0, Math.PI * 2); ctx.fill();
                    }
                }
            }
        }
        ctx.restore();
    },

    _drawCracks(ctx, r, col, glowCol, count, lw, rand, sz = 512) {
        ctx.save();
        ctx.beginPath(); ctx.rect(r.x - 2, r.y - 2, r.w + 4, r.h + 4); ctx.clip();
        const scale = sz / 512;
        for (let i = 0; i < count; i++) {
            let x = r.x + rand() * r.w, y = r.y + rand() * r.h;
            const pts = [[x, y]];
            for (let s = 0; s < 3; s++) {
                x += (rand() - 0.5) * r.w * 0.34;
                y += (rand() - 0.5) * r.h * 0.34;
                pts.push([x, y]);
            }
            if (glowCol) {
                ctx.strokeStyle = glowCol;
                ctx.lineWidth = Math.max(2, lw * 2.4 * scale);
                ctx.lineCap = 'round';
                ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
                for (let s = 1; s < pts.length; s++) ctx.lineTo(pts[s][0], pts[s][1]);
                ctx.stroke();
            }
            ctx.strokeStyle = col;
            ctx.lineWidth = Math.max(1, lw * scale);
            ctx.lineCap = 'round';
            ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
            for (let s = 1; s < pts.length; s++) ctx.lineTo(pts[s][0], pts[s][1]);
            ctx.stroke();
        }
        ctx.restore();
    },

    _drawWoodGrain(ctx, r, cTop, cMid, cBot, bandCol, rand, bleed = 3, sz = 512) {
        this._paintGradBox(ctx, r, cTop, cMid, cBot, rand, bleed, 8);
        ctx.save();
        ctx.beginPath(); ctx.rect(r.x - bleed, r.y - bleed, r.w + bleed * 2, r.h + bleed * 2); ctx.clip();
        const lines = Math.max(6, Math.round(r.w / 6));
        for (let i = 0; i < lines; i++) {
            const lx = r.x + (i / lines) * r.w;
            ctx.strokeStyle = (i % 2 === 0) ? 'rgba(30,14,5,0.28)' : 'rgba(255,220,175,0.16)';
            ctx.lineWidth = Math.max(1, sz * 0.003);
            ctx.beginPath();
            ctx.moveTo(lx, r.y - bleed);
            ctx.quadraticCurveTo(lx + (rand() - 0.5) * 6, r.y + r.h * 0.5, lx + (rand() - 0.5) * 3, r.y + r.h + bleed);
            ctx.stroke();
        }
        if (bandCol) {
            ctx.fillStyle = bandCol;
            ctx.fillRect(r.x - bleed, r.y + r.h * 0.20, r.w + bleed * 2, Math.max(2, r.h * 0.12));
            ctx.fillRect(r.x - bleed, r.y + r.h * 0.68, r.w + bleed * 2, Math.max(2, r.h * 0.12));
        }
        ctx.restore();
    },

    _drawHexGrid(ctx, r, strokeCol, stepPx, lw) {
        ctx.save();
        ctx.beginPath(); ctx.rect(r.x - 2, r.y - 2, r.w + 4, r.h + 4); ctx.clip();
        ctx.strokeStyle = strokeCol;
        ctx.lineWidth = lw;
        const dx = Math.max(8, stepPx);
        const dy = dx * 0.866;
        for (let row = -1; row * dy < r.h + dy; row++) {
            for (let col = -1; col * dx < r.w + dx; col++) {
                const cx = r.x + col * dx + ((row & 1) ? dx * 0.5 : 0);
                const cy = r.y + row * dy;
                const rad = dx * 0.48;
                ctx.beginPath();
                for (let k = 0; k < 6; k++) {
                    const a = (Math.PI / 3) * k + Math.PI / 6;
                    const px = cx + Math.cos(a) * rad, py = cy + Math.sin(a) * rad;
                    if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
                }
                ctx.closePath();
                ctx.stroke();
            }
        }
        ctx.restore();
    },

    // =========================================================================
    // 1. ALL 7 PLAYER SKINS — 100% Unique, True-Color, Front-Aligned UV Atlases
    // =========================================================================
    getSkinAtlas(skinId) {
        const id = skinId || 'dark_mage';
        const sz = this._getAtlasSize();
        const cacheKey = `${id}_${sz}`;
        if (this._skinCache[cacheKey]) return this._skinCache[cacheKey];

        const canvas = document.createElement('canvas');
        canvas.width = sz; canvas.height = sz;
        const ctx = canvas.getContext('2d');
        const rand = this._makeRand('skin_v2_' + id);

        const slots = (typeof UVAtlasMapper !== 'undefined' && UVAtlasMapper.PLAYER_SLOTS)
            ? UVAtlasMapper.PLAYER_SLOTS
            : {
                body:       { u0: 0.02, v0: 0.52, u1: 0.48, v1: 0.98 },
                head:       { u0: 0.52, v0: 0.52, u1: 0.98, v1: 0.98 },
                scarf:      { u0: 0.02, v0: 0.36, u1: 0.48, v1: 0.48 },
                headAccent: { u0: 0.02, v0: 0.16, u1: 0.48, v1: 0.34 },
                hatBand:    { u0: 0.02, v0: 0.02, u1: 0.24, v1: 0.14 },
                accent:     { u0: 0.26, v0: 0.02, u1: 0.48, v1: 0.14 },
                staff:      { u0: 0.52, v0: 0.22, u1: 0.98, v1: 0.48 },
                gem:        { u0: 0.52, v0: 0.02, u1: 0.74, v1: 0.20 },
                halo:       { u0: 0.76, v0: 0.02, u1: 0.98, v1: 0.20 }
            };

        const customSkin = (typeof window !== 'undefined' && window.CUSTOM_MODELS && window.CUSTOM_MODELS.skins)
            ? window.CUSTOM_MODELS.skins[id] : null;
        const partStats = (name) => (customSkin && customSkin[name]) ? this._getPartUvStats(customSkin[name]) : null;

        const SPECS = {
            dark_mage: {
                bg: '#1c0b33',
                robe: ['#5b2496', '#3d166a', '#210a3d'],
                sash: '#7c3aed', hem: '#2d0f54', trim: '#facc15',
                belt: '#4c111d', buckle: '#fde047', pattern: 'arcane_runes',
                headStyle: 'hood_eyes', headBg: ['#2d124d', '#1d0a35', '#10041e'],
                faceDark: '#0b0315', eyeCol: '#facc15', eyeCore: '#ffffff', browMark: '#f59e0b',
                scarf: ['#ef4444', '#dc2626', '#991b1b'], scarfTrim: '#facc15', scarfPattern: 'weave',
                hat: ['#4c1d80', '#35125c', '#1e0838'], hatTrim: '#facc15', hatPattern: 'stars_moon',
                band: ['#dc2626', '#991b1b'], bandBuckle: '#facc15',
                staff: ['#7c4d2b', '#5a351b', '#381e0d'], staffGrip: '#991b1b', staffBand: '#facc15', staffWood: true,
                gem: ['#fef08a', '#facc15', '#b45309'], halo: ['#fde047', '#eab308', '#a16207'], accent: ['#fbbf24', '#d97706', '#78350f']
            },
            astral_arcanist: {
                bg: '#081833',
                robe: ['#2563eb', '#163d7a', '#0a1c42'],
                sash: '#38bdf8', hem: '#0c2754', trim: '#fef08a',
                belt: '#0c4a6e', buckle: '#fef08a', pattern: 'constellation',
                headStyle: 'hood_eyes', headBg: ['#1e40af', '#122a66', '#091536'],
                faceDark: '#060e24', eyeCol: '#38bdf8', eyeCore: '#ffffff', browMark: '#fde047',
                scarf: ['#38bdf8', '#0284c7', '#0369a1'], scarfTrim: '#fef08a', scarfPattern: 'zodiac',
                hat: ['#1e3a8a', '#132863', '#091538'], hatTrim: '#7dd3fc', hatPattern: 'constellation',
                band: ['#38bdf8', '#0284c7'], bandBuckle: '#fef08a',
                staff: ['#e2e8f0', '#94a3b8', '#475569'], staffGrip: '#1d4ed8', staffBand: '#fde047', staffWood: false,
                gem: ['#e0f2fe', '#38bdf8', '#0369a1'], halo: ['#fef08a', '#38bdf8', '#0284c7'], accent: ['#7dd3fc', '#0ea5e9', '#0369a1']
            },
            emerald_warden: {
                bg: '#092414',
                robe: ['#1f824a', '#145c33', '#0a331c'],
                sash: '#2da660', hem: '#104426', trim: '#d99b43',
                belt: '#7c461c', buckle: '#34d399', pattern: 'leaves',
                headStyle: 'hood_eyes', headBg: ['#1a6b3d', '#0f4727', '#072413'],
                faceDark: '#061a0e', eyeCol: '#34d399', eyeCore: '#ecfdf5', browMark: '#86efac',
                scarf: ['#b06c36', '#8a4f22', '#5c3112'], scarfTrim: '#6ee7b7', scarfPattern: 'vines',
                hat: ['#e5d3b3', '#b89b6e', '#755b38'], hatTrim: '#34d399', hatPattern: 'antler',
                band: ['#15803d', '#0f5132'], bandBuckle: '#d99b43',
                staff: ['#85532a', '#613919', '#3d210b'], staffGrip: '#4d2b12', staffBand: '#34d399', staffWood: true,
                gem: ['#a7f3d0', '#10b981', '#047857'], halo: ['#86efac', '#22c55e', '#15803d'], accent: ['#6ee7b7', '#059669', '#065f46']
            },
            crimson_inquisitor: {
                bg: '#2b090e',
                robe: ['#b51d29', '#7f111a', '#45070c'],
                sash: '#e2e8f0', hem: '#3b080d', trim: '#cbd5e1',
                belt: '#262933', buckle: '#e2e8f0', pattern: 'plates',
                headStyle: 'templar_helm', headBg: ['#e2e8f0', '#94a3b8', '#475569'],
                faceDark: '#1c1917', eyeCol: '#ef4444', eyeCore: '#fecaca', browMark: '#facc15',
                scarf: ['#b91c1c', '#7f1d1d', '#450a0a'], scarfTrim: '#fbbf24', scarfPattern: 'cross',
                hat: ['#f59e0b', '#b91c1c', '#7f1d1d'], hatTrim: '#fde047', hatPattern: 'crest',
                band: ['#475569', '#1e293b'], bandBuckle: '#fbbf24',
                staff: ['#cbd5e1', '#64748b', '#334155'], staffGrip: '#7f1d1d', staffBand: '#ef4444', staffWood: false,
                gem: ['#fecaca', '#ef4444', '#991b1b'], halo: ['#fde047', '#f59e0b', '#b45309'], accent: ['#fca5a5', '#dc2626', '#7f1d1d']
            },
            void_walker: {
                bg: '#10061f',
                robe: ['#311657', '#1c0b36', '#0b0417'],
                sash: '#7e22ce', hem: '#16072b', trim: '#e879f9',
                belt: '#1e0b36', buckle: '#f0abfc', pattern: 'void_rifts',
                headStyle: 'crystal_mask', headBg: ['#6b21a8', '#3b0764', '#160529'],
                faceDark: '#0b0218', eyeCol: '#f0abfc', eyeCore: '#ffffff', browMark: '#c084fc',
                scarf: ['#9333ea', '#6b21a8', '#3b0764'], scarfTrim: '#f0abfc', scarfPattern: 'rifts',
                hat: ['#3b0764', '#1f0538', '#0d021a'], hatTrim: '#e879f9', hatPattern: 'shards',
                band: ['#581c87', '#3b0764'], bandBuckle: '#e879f9',
                staff: ['#3b1b63', '#1f0d38', '#0d041a'], staffGrip: '#581c87', staffBand: '#e879f9', staffWood: false,
                gem: ['#fae8ff', '#d946ef', '#701a75'], halo: ['#f0abfc', '#a855f7', '#581c87'], accent: ['#e879f9', '#9333ea', '#4c1d95']
            },
            solar_archon: {
                bg: '#2e1806',
                robe: ['#f59e0b', '#b45309', '#5c2407'],
                sash: '#fef3c7', hem: '#78350f', trim: '#fef08a',
                belt: '#78350f', buckle: '#fef08a', pattern: 'sunburst',
                headStyle: 'solar_mask', headBg: ['#fef3c7', '#f59e0b', '#b45309'],
                faceDark: '#451a03', eyeCol: '#fef08a', eyeCore: '#ffffff', browMark: '#ea580c',
                scarf: ['#fbbf24', '#d97706', '#92400e'], scarfTrim: '#fef9c3', scarfPattern: 'sun',
                hat: ['#fef08a', '#f59e0b', '#b45309'], hatTrim: '#ffffff', hatPattern: 'sunburst',
                band: ['#d97706', '#92400e'], bandBuckle: '#fef08a',
                staff: ['#fde047', '#d97706', '#78350f'], staffGrip: '#fef3c7', staffBand: '#ffffff', staffWood: false,
                gem: ['#ffffff', '#fde047', '#d97706'], halo: ['#fef9c3', '#facc15', '#b45309'], accent: ['#fef08a', '#f59e0b', '#92400e']
            },
            cyber_phantom: {
                bg: '#0a1220',
                robe: ['#334155', '#1e293b', '#0f172a'],
                sash: '#0891b2', hem: '#0b1120', trim: '#22d3ee',
                belt: '#0f172a', buckle: '#22d3ee', pattern: 'cyber_hex',
                headStyle: 'cyber_visor', headBg: ['#475569', '#263448', '#0f172a'],
                faceDark: '#060c18', eyeCol: '#22d3ee', eyeCore: '#ecfeff', browMark: '#38bdf8',
                scarf: ['#1e3a5f', '#142640', '#0b1628'], scarfTrim: '#22d3ee', scarfPattern: 'circuit',
                hat: ['#475569', '#1e293b', '#0f172a'], hatTrim: '#22d3ee', hatPattern: 'circuit',
                band: ['#1e293b', '#0f172a'], bandBuckle: '#22d3ee',
                staff: ['#64748b', '#334155', '#1e293b'], staffGrip: '#0f172a', staffBand: '#22d3ee', staffWood: false,
                gem: ['#cffafe', '#22d3ee', '#0e7490'], halo: ['#a5f3fc', '#06b6d4', '#155e75'], accent: ['#67e8f9', '#0891b2', '#164e63']
            }
        };
        const sp = SPECS[id] || SPECS.dark_mage;

        // Neutral dark background matching skin palette (eliminates white seam halos)
        ctx.fillStyle = sp.bg;
        ctx.fillRect(0, 0, sz, sz);

        const bleed = Math.max(4, Math.round(sz * 0.012));

        // --- 1. BODY (Robe / Armor + Front Sash + Belt + Hem + Shoulders) ---
        const bSlotPx = this._rectPx(slots.body, sz);
        this._paintGradBox(ctx, bSlotPx, sp.robe[0], sp.robe[1], sp.robe[2], rand, bleed, 16);
        const bodySt = partStats('body');
        const bodyUv = bodySt ? bodySt.rect : slots.body;
        const bPx = this._rectPx(bodyUv, sz);
        const bodyFrontX = bodySt ? (bodySt.frontU * sz) : (bPx.x + bPx.w * 0.50);

        ctx.save();
        ctx.beginPath(); ctx.rect(bSlotPx.x - 2, bSlotPx.y - 2, bSlotPx.w + 4, bSlotPx.h + 4); ctx.clip();

        // Rich vertical cloth folds across body wrap
        const folds = 9;
        for (let i = 0; i < folds; i++) {
            const fx = bPx.x + ((i + 0.5) / folds) * bPx.w;
            const fw = bPx.w / folds;
            const fg = ctx.createLinearGradient(fx - fw * 0.65, 0, fx + fw * 0.65, 0);
            fg.addColorStop(0.0, 'rgba(0,0,0,0)');
            fg.addColorStop(0.5, 'rgba(0,0,0,0.24)');
            fg.addColorStop(1.0, 'rgba(0,0,0,0)');
            ctx.fillStyle = fg;
            ctx.fillRect(fx - fw, bPx.y, fw * 2, bPx.h);
        }

        // Skin-specific body pattern
        if (sp.pattern === 'plates') {
            this._drawRivetedPlates(ctx, bPx, 'rgba(255,255,255,0.12)', 'rgba(12,4,6,0.34)', 'rgba(18,6,8,0.60)', 'rgba(226,232,240,0.72)', 4, 4, sz);
        } else if (sp.pattern === 'cyber_hex') {
            this._drawHexGrid(ctx, bPx, 'rgba(34,211,238,0.22)', Math.max(10, bPx.w / 11), Math.max(1, sz * 0.0028));
            ctx.strokeStyle = 'rgba(34,211,238,0.75)';
            ctx.lineWidth = Math.max(1.5, sz * 0.0045);
            ctx.beginPath();
            ctx.moveTo(bPx.x, bPx.y + bPx.h * 0.28); ctx.lineTo(bPx.x + bPx.w, bPx.y + bPx.h * 0.28);
            ctx.moveTo(bPx.x, bPx.y + bPx.h * 0.72); ctx.lineTo(bPx.x + bPx.w, bPx.y + bPx.h * 0.72);
            ctx.stroke();
        } else if (sp.pattern === 'constellation') {
            ctx.strokeStyle = 'rgba(254,240,138,0.28)';
            ctx.lineWidth = Math.max(1, sz * 0.0025);
            let px0 = bPx.x + bPx.w * 0.14, py0 = bPx.y + bPx.h * 0.25;
            for (let k = 0; k < 14; k++) {
                const sx = bPx.x + (0.06 + rand() * 0.88) * bPx.w;
                const sy = bPx.y + (0.12 + rand() * 0.68) * bPx.h;
                if (k > 0 && k % 3 !== 0) {
                    ctx.beginPath(); ctx.moveTo(px0, py0); ctx.lineTo(sx, sy); ctx.stroke();
                }
                this._drawStar4(ctx, sx, sy, Math.max(2.2, sz * 0.009 * (0.6 + rand() * 0.7)), '#fef08a');
                px0 = sx; py0 = sy;
            }
        } else if (sp.pattern === 'void_rifts') {
            this._drawCracks(ctx, bPx, '#f0abfc', 'rgba(192,132,252,0.42)', 10, 1.8, rand, sz);
        } else if (sp.pattern === 'sunburst') {
            ctx.strokeStyle = 'rgba(254,240,138,0.45)';
            ctx.lineWidth = Math.max(1.2, sz * 0.004);
            for (let r = 0; r < 4; r++) {
                const ry = bPx.y + bPx.h * (0.20 + r * 0.18);
                ctx.beginPath(); ctx.moveTo(bPx.x, ry); ctx.lineTo(bPx.x + bPx.w, ry); ctx.stroke();
            }
            for (let i = 0; i < 6; i++) {
                const sx = bPx.x + (i + 0.5) * (bPx.w / 6);
                this._drawStar4(ctx, sx, bPx.y + bPx.h * 0.64, Math.max(3, sz * 0.013), '#fef08a');
            }
        } else if (sp.pattern === 'leaves') {
            ctx.strokeStyle = 'rgba(110,231,183,0.42)';
            ctx.lineWidth = Math.max(1.2, sz * 0.0038);
            for (let i = 0; i < 7; i++) {
                const lx = bPx.x + (i + 0.5) * (bPx.w / 7);
                ctx.beginPath();
                ctx.moveTo(lx, bPx.y + bPx.h * 0.22);
                ctx.quadraticCurveTo(lx + 8, bPx.y + bPx.h * 0.50, lx, bPx.y + bPx.h * 0.78);
                ctx.stroke();
                this._drawDiamond(ctx, lx + 4, bPx.y + bPx.h * 0.44, 3.2, 5.5, 'rgba(110,231,183,0.34)', null);
            }
        } else if (sp.pattern === 'arcane_runes') {
            ctx.strokeStyle = 'rgba(250,204,21,0.36)';
            ctx.lineWidth = Math.max(1.2, sz * 0.0035);
            for (let i = 0; i < 6; i++) {
                const rx = bPx.x + (i + 0.5) * (bPx.w / 6);
                this._drawDiamond(ctx, rx, bPx.y + bPx.h * 0.68, sz * 0.010, sz * 0.016, null, 'rgba(250,204,21,0.48)', Math.max(1, sz * 0.003));
            }
        }

        // Front central stole/sash aligned to actual frontU of sculpted body!
        const sashW = Math.max(10, bPx.w * 0.14);
        ctx.fillStyle = sp.sash;
        ctx.fillRect(bodyFrontX - sashW * 0.5, bPx.y + bPx.h * 0.06, sashW, bPx.h * 0.86);
        ctx.fillStyle = sp.trim;
        const pipeW = Math.max(1.8, sashW * 0.12);
        ctx.fillRect(bodyFrontX - sashW * 0.5, bPx.y + bPx.h * 0.06, pipeW, bPx.h * 0.86);
        ctx.fillRect(bodyFrontX + sashW * 0.5 - pipeW, bPx.y + bPx.h * 0.06, pipeW, bPx.h * 0.86);
        for (let d = 0; d < 3; d++) {
            const dy = bPx.y + bPx.h * (0.28 + d * 0.20);
            this._drawDiamond(ctx, bodyFrontX, dy, sashW * 0.26, sashW * 0.34, sp.trim, 'rgba(0,0,0,0.4)', 1);
        }

        // Decorative lower hem band + AO
        const hemY = bPx.y + bPx.h * 0.80;
        const hemH = bPx.h * 0.14;
        ctx.fillStyle = sp.hem;
        ctx.fillRect(bSlotPx.x - 2, hemY, bSlotPx.w + 4, hemH);
        ctx.fillStyle = sp.trim;
        ctx.fillRect(bSlotPx.x - 2, hemY, bSlotPx.w + 4, Math.max(2, hemH * 0.18));
        ctx.fillRect(bSlotPx.x - 2, hemY + hemH - Math.max(2, hemH * 0.16), bSlotPx.w + 4, Math.max(2, hemH * 0.16));

        // Belt & centered front buckle
        const beltY = bPx.y + bPx.h * 0.44;
        const beltH = Math.max(6, bPx.h * 0.095);
        ctx.fillStyle = sp.belt;
        ctx.fillRect(bSlotPx.x - 2, beltY, bSlotPx.w + 4, beltH);
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        ctx.fillRect(bSlotPx.x - 2, beltY + beltH, bSlotPx.w + 4, Math.max(2, beltH * 0.20));
        ctx.fillStyle = sp.buckle;
        ctx.fillRect(bodyFrontX - beltH * 0.72, beltY - beltH * 0.15, beltH * 1.44, beltH * 1.30);
        ctx.fillStyle = sp.belt;
        ctx.fillRect(bodyFrontX - beltH * 0.36, beltY + beltH * 0.16, beltH * 0.72, beltH * 0.68);
        ctx.restore();

        // --- 2. HEAD (Hood & Glowing Eyes / Templar Helm / Crystal Mask / Cyber Visor) ---
        const hSlotPx = this._rectPx(slots.head, sz);
        this._paintGradBox(ctx, hSlotPx, sp.headBg[0], sp.headBg[1], sp.headBg[2], rand, bleed, 14);
        const headSt = partStats('head');
        const hPx = headSt ? this._rectPx(headSt.rect, sz) : hSlotPx;
        const faceCx = headSt ? (headSt.frontU * sz) : (hPx.x + hPx.w * 0.25);
        const faceCy = headSt ? ((1.0 - headSt.frontV) * sz) : (hPx.y + hPx.h * 0.50);

        ctx.save();
        ctx.beginPath(); ctx.rect(hSlotPx.x - 2, hSlotPx.y - 2, hSlotPx.w + 4, hSlotPx.h + 4); ctx.clip();

        if (sp.headStyle === 'hood_eyes' || sp.headStyle === 'solar_mask') {
            const fw = hPx.w * 0.44, fh = hPx.h * 0.78;
            const mg = ctx.createRadialGradient(faceCx, faceCy, fw * 0.08, faceCx, faceCy, fw * 0.56);
            mg.addColorStop(0.0, sp.faceDark);
            mg.addColorStop(0.68, sp.faceDark);
            mg.addColorStop(1.0, 'rgba(0,0,0,0)');
            ctx.fillStyle = mg;
            ctx.beginPath(); ctx.ellipse(faceCx, faceCy, fw * 0.54, fh * 0.48, 0, 0, Math.PI * 2); ctx.fill();

            // Glowing hooded eyes
            const exOff = fw * 0.21;
            const ew = Math.max(5, fw * 0.22), eh = Math.max(3, fh * 0.09);
            const drawEye = (ex, ey) => {
                const eg = ctx.createRadialGradient(ex, ey, 1, ex, ey, ew * 0.95);
                eg.addColorStop(0, sp.eyeCol);
                eg.addColorStop(1, 'rgba(0,0,0,0)');
                ctx.fillStyle = eg;
                ctx.beginPath(); ctx.arc(ex, ey, ew * 0.95, 0, Math.PI * 2); ctx.fill();
                ctx.fillStyle = sp.eyeCol;
                ctx.beginPath(); ctx.ellipse(ex, ey, ew * 0.52, eh * 0.55, 0, 0, Math.PI * 2); ctx.fill();
                ctx.fillStyle = sp.eyeCore;
                ctx.beginPath(); ctx.ellipse(ex, ey, ew * 0.26, eh * 0.30, 0, 0, Math.PI * 2); ctx.fill();
            };
            drawEye(faceCx - exOff, faceCy - fh * 0.02);
            drawEye(faceCx + exOff, faceCy - fh * 0.02);
            if (sp.browMark) {
                this._drawDiamond(ctx, faceCx, faceCy - fh * 0.20, fw * 0.08, fh * 0.08, sp.browMark, null);
            }
            // Gold trim along hood rim
            ctx.strokeStyle = sp.trim;
            ctx.lineWidth = Math.max(1.8, sz * 0.005);
            ctx.beginPath(); ctx.ellipse(faceCx, faceCy, fw * 0.52, fh * 0.46, 0, 0, Math.PI * 2); ctx.stroke();
        } else if (sp.headStyle === 'templar_helm') {
            // Brushed metallic steel Templar helm with vertical nose guard + glowing red visor slit + rivets
            const hg = ctx.createLinearGradient(hPx.x, 0, hPx.x + hPx.w, 0);
            hg.addColorStop(0.0, '#475569'); hg.addColorStop(0.35, '#cbd5e1'); hg.addColorStop(0.50, '#f1f5f9');
            hg.addColorStop(0.65, '#cbd5e1'); hg.addColorStop(1.0, '#334155');
            ctx.fillStyle = hg;
            ctx.fillRect(hSlotPx.x - 2, hSlotPx.y - 2, hSlotPx.w + 4, hSlotPx.h + 4);
            // Horizontal steel bands & rivets
            ctx.strokeStyle = '#1e293b'; ctx.lineWidth = Math.max(2, sz * 0.005);
            ctx.beginPath();
            ctx.moveTo(hSlotPx.x, hPx.y + hPx.h * 0.34); ctx.lineTo(hSlotPx.x + hSlotPx.w, hPx.y + hPx.h * 0.34);
            ctx.moveTo(hSlotPx.x, hPx.y + hPx.h * 0.66); ctx.lineTo(hSlotPx.x + hSlotPx.w, hPx.y + hPx.h * 0.66);
            ctx.stroke();
            // Recessed crimson T-visor centered at faceCx, faceCy
            const vw = hPx.w * 0.36, vh = Math.max(6, hPx.h * 0.075);
            ctx.fillStyle = '#1c0507';
            ctx.fillRect(faceCx - vw * 0.5, faceCy - vh * 0.5, vw, vh);
            ctx.fillRect(faceCx - vh * 0.38, faceCy - vh * 0.5, vh * 0.76, vh * 2.4);
            ctx.fillStyle = '#ef4444';
            ctx.fillRect(faceCx - vw * 0.42, faceCy - vh * 0.22, vw * 0.84, vh * 0.44);
            ctx.fillStyle = '#fbbf24';
            ctx.fillRect(faceCx - vw * 0.52, faceCy - vh * 0.72, vw * 1.04, Math.max(2, vh * 0.22));
            // Rivets
            ctx.fillStyle = '#f8fafc';
            for (let r = 0; r < 8; r++) {
                ctx.beginPath(); ctx.arc(hPx.x + (r + 0.5) * (hPx.w / 8), hPx.y + hPx.h * 0.30, Math.max(1.5, sz * 0.0045), 0, Math.PI * 2); ctx.fill();
            }
        } else if (sp.headStyle === 'crystal_mask') {
            // Faceted void amethyst prism + piercing magenta eyes
            for (let k = 0; k < 10; k++) {
                const x1 = hPx.x + rand() * hPx.w, y1 = hPx.y + rand() * hPx.h;
                ctx.fillStyle = rand() > 0.5 ? 'rgba(240,171,252,0.16)' : 'rgba(10,2,24,0.34)';
                ctx.beginPath();
                ctx.moveTo(x1, y1);
                ctx.lineTo(x1 + (rand() - 0.5) * hPx.w * 0.5, y1 + (rand() - 0.5) * hPx.h * 0.5);
                ctx.lineTo(x1 + (rand() - 0.5) * hPx.w * 0.5, y1 + (rand() - 0.5) * hPx.h * 0.5);
                ctx.closePath(); ctx.fill();
            }
            ctx.strokeStyle = 'rgba(240,171,252,0.55)';
            ctx.lineWidth = Math.max(1.4, sz * 0.0038);
            for (let k = 0; k < 7; k++) {
                ctx.beginPath(); ctx.moveTo(hPx.x + rand() * hPx.w, hPx.y); ctx.lineTo(hPx.x + rand() * hPx.w, hPx.y + hPx.h); ctx.stroke();
            }
            const fw = hPx.w * 0.42;
            ctx.fillStyle = '#f0abfc';
            ctx.fillRect(faceCx - fw * 0.34, faceCy - 4, fw * 0.24, Math.max(3.5, hPx.h * 0.045));
            ctx.fillRect(faceCx + fw * 0.10, faceCy - 4, fw * 0.24, Math.max(3.5, hPx.h * 0.045));
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(faceCx - fw * 0.30, faceCy - 2.5, fw * 0.16, Math.max(2, hPx.h * 0.025));
            ctx.fillRect(faceCx + fw * 0.14, faceCy - 2.5, fw * 0.16, Math.max(2, hPx.h * 0.025));
        } else if (sp.headStyle === 'cyber_visor') {
            this._drawHexGrid(ctx, hPx, 'rgba(56,189,248,0.18)', Math.max(10, hPx.w / 10), 1);
            // Wide sleek glowing neon-cyan visor strip right across faceCy!
            const vh = Math.max(12, hPx.h * 0.14);
            ctx.fillStyle = '#04121f';
            ctx.fillRect(hSlotPx.x - 2, faceCy - vh * 0.72, hSlotPx.w + 4, vh * 1.44);
            const vg = ctx.createLinearGradient(0, faceCy - vh * 0.5, 0, faceCy + vh * 0.5);
            vg.addColorStop(0.0, '#06b6d4');
            vg.addColorStop(0.45, '#67e8f9');
            vg.addColorStop(0.55, '#ecfeff');
            vg.addColorStop(1.0, '#0891b2');
            ctx.fillStyle = vg;
            ctx.fillRect(hSlotPx.x - 2, faceCy - vh * 0.42, hSlotPx.w + 4, vh * 0.84);
            // Tech HUD ticks along visor
            ctx.fillStyle = 'rgba(8,30,50,0.45)';
            for (let t = 0; t < 12; t++) {
                ctx.fillRect(hPx.x + t * (hPx.w / 12), faceCy - vh * 0.42, 1.5, vh * 0.24);
            }
            // Panel seams on upper helmet
            ctx.strokeStyle = 'rgba(34,211,238,0.55)';
            ctx.lineWidth = Math.max(1.5, sz * 0.004);
            ctx.strokeRect(hPx.x + 6, hPx.y + 6, hPx.w - 12, hPx.h * 0.46);
        }
        ctx.restore();

        // --- 3. SCARF ---
        const scR = this._rectPx(slots.scarf, sz);
        this._paintGradBox(ctx, scR, sp.scarf[0], sp.scarf[1], sp.scarf[2], rand, bleed, 10);
        ctx.save();
        ctx.beginPath(); ctx.rect(scR.x - bleed, scR.y - bleed, scR.w + bleed * 2, scR.h + bleed * 2); ctx.clip();
        ctx.strokeStyle = 'rgba(0,0,0,0.18)';
        ctx.lineWidth = Math.max(1, sz * 0.003);
        for (let x = scR.x - scR.h; x < scR.x + scR.w + scR.h; x += Math.max(6, scR.h * 0.22)) {
            ctx.beginPath(); ctx.moveTo(x, scR.y); ctx.lineTo(x + scR.h, scR.y + scR.h); ctx.stroke();
        }
        ctx.fillStyle = sp.scarfTrim;
        ctx.fillRect(scR.x - bleed, scR.y + scR.h * 0.14, scR.w + bleed * 2, Math.max(2, scR.h * 0.12));
        ctx.fillRect(scR.x - bleed, scR.y + scR.h * 0.74, scR.w + bleed * 2, Math.max(2, scR.h * 0.12));
        ctx.restore();

        // --- 4. HEAD ACCENT (Wizard Hat / Antlers / Crown / Crest / Cyber Fins) ---
        const haR = this._rectPx(slots.headAccent, sz);
        this._paintGradBox(ctx, haR, sp.hat[0], sp.hat[1], sp.hat[2], rand, bleed, 12);
        ctx.save();
        ctx.beginPath(); ctx.rect(haR.x - bleed, haR.y - bleed, haR.w + bleed * 2, haR.h + bleed * 2); ctx.clip();
        ctx.fillStyle = sp.hatTrim;
        ctx.fillRect(haR.x - bleed, haR.y + haR.h * 0.76, haR.w + bleed * 2, Math.max(2.5, haR.h * 0.10));
        if (sp.hatPattern === 'stars_moon' || sp.hatPattern === 'constellation') {
            for (let i = 0; i < 12; i++) {
                this._drawStar4(ctx, haR.x + (0.06 + rand() * 0.88) * haR.w, haR.y + (0.10 + rand() * 0.62) * haR.h, Math.max(2.5, sz * 0.010 * (0.6 + rand() * 0.7)), '#fef08a');
            }
        } else if (sp.hatPattern === 'antler') {
            this._drawWoodGrain(ctx, haR, sp.hat[0], sp.hat[1], sp.hat[2], null, rand, 2, sz);
            ctx.fillStyle = 'rgba(52,211,153,0.45)';
            ctx.fillRect(haR.x, haR.y, haR.w, haR.h * 0.16);
        } else if (sp.hatPattern === 'circuit') {
            this._drawHexGrid(ctx, haR, 'rgba(34,211,238,0.34)', 10, 1);
        } else if (sp.hatPattern === 'shards') {
            this._drawCracks(ctx, haR, '#f0abfc', 'rgba(192,132,252,0.40)', 8, 1.5, rand, sz);
        } else if (sp.hatPattern === 'sunburst' || sp.hatPattern === 'crest') {
            for (let k = 0; k < 8; k++) {
                ctx.fillStyle = 'rgba(255,255,255,0.22)';
                ctx.fillRect(haR.x + k * (haR.w / 8), haR.y, haR.w / 16, haR.h * 0.74);
            }
        }
        ctx.restore();

        // --- 5. HAT BAND ---
        const hbR = this._rectPx(slots.hatBand, sz);
        this._paintGradBox(ctx, hbR, sp.band[0], sp.band[1], sp.band[1], rand, bleed, 6);
        ctx.fillStyle = sp.bandBuckle;
        ctx.fillRect(hbR.x + hbR.w * 0.40, hbR.y + hbR.h * 0.16, hbR.w * 0.20, hbR.h * 0.68);
        ctx.fillStyle = sp.band[1];
        ctx.fillRect(hbR.x + hbR.w * 0.45, hbR.y + hbR.h * 0.28, hbR.w * 0.10, hbR.h * 0.44);

        // --- 6. ACCENT (Floating Wings / Runes) ---
        const acR = this._rectPx(slots.accent, sz);
        this._paintGradBox(ctx, acR, sp.accent[0], sp.accent[1], sp.accent[2], rand, bleed, 8);
        ctx.strokeStyle = 'rgba(255,255,255,0.42)';
        ctx.lineWidth = Math.max(1.2, sz * 0.004);
        ctx.strokeRect(acR.x + 2, acR.y + 2, acR.w - 4, acR.h - 4);

        // --- 7. STAFF (Wood or Metallic Rod + Wrapped Grip + Ferrules) ---
        const stR = this._rectPx(slots.staff, sz);
        if (sp.staffWood) {
            this._drawWoodGrain(ctx, stR, sp.staff[0], sp.staff[1], sp.staff[2], null, rand, bleed, sz);
        } else {
            this._paintGradBox(ctx, stR, sp.staff[0], sp.staff[1], sp.staff[2], rand, bleed, 10);
            const mg = ctx.createLinearGradient(stR.x, 0, stR.x + stR.w, 0);
            mg.addColorStop(0.0, 'rgba(0,0,0,0.28)'); mg.addColorStop(0.45, 'rgba(255,255,255,0.28)'); mg.addColorStop(1.0, 'rgba(0,0,0,0.32)');
            ctx.fillStyle = mg; ctx.fillRect(stR.x - 2, stR.y - 2, stR.w + 4, stR.h + 4);
        }
        ctx.save();
        ctx.beginPath(); ctx.rect(stR.x - bleed, stR.y - bleed, stR.w + bleed * 2, stR.h + bleed * 2); ctx.clip();
        ctx.fillStyle = sp.staffGrip;
        ctx.fillRect(stR.x - bleed, stR.y + stR.h * 0.40, stR.w + bleed * 2, stR.h * 0.26);
        ctx.strokeStyle = 'rgba(255,255,255,0.28)';
        ctx.lineWidth = Math.max(1.2, sz * 0.004);
        for (let g = 0; g < 5; g++) {
            const gy = stR.y + stR.h * (0.43 + g * 0.05);
            ctx.beginPath(); ctx.moveTo(stR.x, gy); ctx.lineTo(stR.x + stR.w, gy + stR.h * 0.03); ctx.stroke();
        }
        ctx.fillStyle = sp.staffBand;
        ctx.fillRect(stR.x - bleed, stR.y + stR.h * 0.12, stR.w + bleed * 2, Math.max(3, stR.h * 0.11));
        ctx.fillRect(stR.x - bleed, stR.y + stR.h * 0.78, stR.w + bleed * 2, Math.max(3, stR.h * 0.09));
        ctx.restore();

        // --- 8. GEM & HALO ---
        const gmR = this._rectPx(slots.gem, sz);
        this._paintGradBox(ctx, gmR, sp.gem[0], sp.gem[1], sp.gem[2], rand, bleed, 8);
        this._drawDiamond(ctx, gmR.x + gmR.w * 0.5, gmR.y + gmR.h * 0.5, gmR.w * 0.34, gmR.h * 0.36, 'rgba(255,255,255,0.34)', '#ffffff', Math.max(1.2, sz * 0.0035));

        const hlR = this._rectPx(slots.halo, sz);
        this._paintGradBox(ctx, hlR, sp.halo[0], sp.halo[1], sp.halo[2], rand, bleed, 8);
        ctx.strokeStyle = 'rgba(255,255,255,0.52)';
        ctx.lineWidth = Math.max(1.5, sz * 0.004);
        ctx.beginPath(); ctx.arc(hlR.x + hlR.w * 0.5, hlR.y + hlR.h * 0.5, Math.min(hlR.w, hlR.h) * 0.34, 0, Math.PI * 2); ctx.stroke();

        const tex = this._finalizeTex(canvas, false, false, true);
        this._skinCache[cacheKey] = tex;
        return tex;
    },

    // =========================================================================
    // 2. ALL 18 ENEMIES & BOSSES — Part-Aware, Role-Accurate, 100% Unique!
    // =========================================================================
    _inspectEnemyParts(type, bossElement = null) {
        const key = (type === 'boss') ? ('boss_' + (bossElement || 'red')) : (type || 'orc');
        if (this._partMapCache[key]) return this._partMapCache[key];
        if (typeof ModelFactory === 'undefined' || typeof SharedMat === 'undefined' || typeof THREE === 'undefined') return null;

        const probeMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
        let built = null;
        try {
            built = ModelFactory.buildEnemy(type, type === 'boss' ? 28 : 14, probeMat, bossElement ? { bossElement } : null);
        } catch (e) {
            probeMat.dispose();
            return null;
        }
        const list = [];
        built.group.traverse((c) => {
            if (!c.isMesh || !c.visible || !c.name || c.name.startsWith('glow_')) return;
            const uv = c.geometry && c.geometry.attributes && c.geometry.attributes.uv;
            if (!uv || uv.count === 0) return;
            let u0 = 1, u1 = 0, v0 = 1, v1 = 0;
            for (let i = 0; i < uv.count; i++) {
                const ux = uv.getX(i), vy = uv.getY(i);
                if (ux < u0) u0 = ux; if (ux > u1) u1 = ux;
                if (vy < v0) v0 = vy; if (vy > v1) v1 = vy;
            }
            if (u1 <= u0 || v1 <= v0) return;

            let role = 'primary';
            const m = c.material;
            if (m === probeMat) role = 'primary';
            else if (m === SharedMat.enemyDark) role = 'darkIron';
            else if (m === SharedMat.leaperTeeth) role = 'teeth';
            else if (m === SharedMat.orcClub) role = 'orcClub';
            else if (m === SharedMat.golemArmor) role = 'golemArmor';
            else if (m === SharedMat.golemShieldFrame) role = 'golemShield';
            else if (SharedMat.pyroObsidian && m === SharedMat.pyroObsidian) role = 'pyroObsidian';
            else if (SharedMat.trapperIceSpike && m === SharedMat.trapperIceSpike) role = 'iceSpike';
            else if (SharedMat.rollerSpike && m === SharedMat.rollerSpike) role = 'rollerSpike';
            else if (m && m.color) {
                const luma = m.color.r * 0.299 + m.color.g * 0.587 + m.color.b * 0.114;
                role = luma < 0.35 ? 'darkIron' : 'primary';
            }
            list.push({
                name: c.name,
                bucket: c.name.split('_')[0],
                role,
                rect: { u0, v0, u1, v1 }
            });
        });

        // Clean up temporary probe materials
        probeMat.dispose();
        const p = built.parts || {};
        ['fireRingMat', 'fireRingCoreMat', 'ringGlowMat', 'shieldLaserMat', 'shieldBeamMat', 'shieldGlowMat', 'coreMat', 'trimMat'].forEach(k => {
            if (p[k] && typeof p[k].dispose === 'function') p[k].dispose();
        });

        this._partMapCache[key] = list;
        return list;
    },

    getEnemyAtlas(type, bossElement = null) {
        const key = (type === 'boss') ? ('boss_' + (bossElement || 'red')) : (type || 'orc');
        const sz = this._getAtlasSize();
        const cacheKey = `${key}_${sz}`;
        if (this._enemyCache[cacheKey]) return this._enemyCache[cacheKey];

        const canvas = document.createElement('canvas');
        canvas.width = sz; canvas.height = sz;
        const ctx = canvas.getContext('2d');
        const rand = this._makeRand('enemy_v2_' + key);

        const slots = (typeof UVAtlasMapper !== 'undefined' && UVAtlasMapper.ENEMY_SLOTS)
            ? UVAtlasMapper.ENEMY_SLOTS
            : {
                body:   { u0: 0.02, v0: 0.52, u1: 0.48, v1: 0.98 },
                head:   { u0: 0.52, v0: 0.52, u1: 0.98, v1: 0.98 },
                accent: { u0: 0.02, v0: 0.02, u1: 0.48, v1: 0.48 },
                weapon: { u0: 0.52, v0: 0.02, u1: 0.98, v1: 0.48 }
            };

        const THEMES = {
            goblin:          { bg: '#261404', prim: ['#fbbf24', '#ea8c00', '#9a4304'], dark: ['#3b404c', '#232730', '#12151c'], teeth: ['#fff3c4', '#eab308', '#854d0e'], accentCol: '#fde047', style: 'goblin' },
            slime:           { bg: '#220838', prim: ['#c084fc', '#9333ea', '#581c87'], dark: ['#1e1629', '#100a18', '#06030a'], teeth: ['#ffffff', '#f3e8ff', '#d8b4fe'], accentCol: '#e9d5ff', style: 'slime' },
            slime_mini:      { bg: '#30062e', prim: ['#f472b6', '#d946ef', '#86198f'], dark: ['#240e24', '#130614', '#080208'], teeth: ['#ffffff', '#fdf4ff', '#f5d0fe'], accentCol: '#67e8f9', style: 'slime_mini' },
            orc:             { bg: '#211912', prim: ['#846848', '#634930', '#3d2c1c'], dark: ['#4a505c', '#2f343e', '#1a1d24'], teeth: ['#faf3e0', '#d6c8a8', '#8a7a5c'], accentCol: '#dc2626', style: 'orc' },
            skeleton_archer: { bg: '#1e1b18', prim: ['#efe8d8', '#cbc0a8', '#8e826c'], dark: ['#3b414c', '#242830', '#13161c'], teeth: ['#faf4e6', '#e0d6be', '#9c9078'], accentCol: '#f5efe0', style: 'skeleton' },
            pyromancer:      { bg: '#240806', prim: ['#ef4423', '#c8230c', '#6e1006'], dark: ['#361d24', '#221016', '#10060a'], teeth: ['#fde047', '#f97316', '#9a3412'], accentCol: '#fb923c', style: 'pyromancer' },
            mage:            { bg: '#0a1630', prim: ['#38a3ff', '#1d6fe0', '#0d3b8a'], dark: ['#1f2f5e', '#131d40', '#090e24'], teeth: ['#bae6fd', '#38bdf8', '#0369a1'], accentCol: '#7dd3fc', style: 'mage' },
            dark_prophet:    { bg: '#1c0c08', prim: ['#fb923c', '#ea580c', '#8a2b0a'], dark: ['#33201e', '#1e1211', '#0e0707'], teeth: ['#fef08a', '#f59e0b', '#92400e'], accentCol: '#fbbf24', style: 'dark_prophet' },
            leaper:          { bg: '#1a082b', prim: ['#a855f7', '#7e22ce', '#421075'], dark: ['#36204a', '#20102e', '#0f0618'], teeth: ['#faf5e8', '#dfd4ba', '#9c8e72'], accentCol: '#ec4899', style: 'leaper' },
            fire_demon:      { bg: '#240905', prim: ['#f97316', '#dc2626', '#7a1008'], dark: ['#38221e', '#221210', '#100706'], teeth: ['#fef08a', '#fb923c', '#c2410c'], accentCol: '#fde047', style: 'fire_demon' },
            trapper:         { bg: '#081e30', prim: ['#38bdf8', '#0284c7', '#074670'], dark: ['#2e4057', '#1c2838', '#0e1622'], teeth: ['#e0f2fe', '#7dd3fc', '#0369a1'], accentCol: '#bae6fd', style: 'trapper' },
            crystal:         { bg: '#23092e', prim: ['#f0abfc', '#d946ef', '#7e1a8f'], dark: ['#3b2a4d', '#241833', '#120b1c'], teeth: ['#fae8ff', '#e879f9', '#86198f'], accentCol: '#ffffff', style: 'crystal' },
            roller:          { bg: '#241406', prim: ['#f59e0b', '#c2690a', '#6e3206'], dark: ['#444b57', '#2b303a', '#151820'], teeth: ['#f1f5f9', '#94a3b8', '#475569'], accentCol: '#fde047', style: 'roller' },
            golem:           { bg: '#0e1d30', prim: ['#3b93d6', '#21639c', '#103559'], dark: ['#3a485a', '#242e3c', '#131a24'], teeth: ['#bae6fd', '#38bdf8', '#0c4a6e'], accentCol: '#7dd3fc', style: 'golem' },
            ring_walker:     { bg: '#151720', prim: ['#4c5063', '#313442', '#1a1c26'], dark: ['#343846', '#21242f', '#11131a'], teeth: ['#fb923c', '#ef4444', '#7f1d1d'], accentCol: '#f97316', style: 'ring_walker' },
            boss_red:        { bg: '#210708', prim: ['#c92424', '#8b1616', '#450808'], dark: ['#3a282c', '#23171a', '#10090b'], teeth: ['#fde047', '#f97316', '#9a3412'], accentCol: '#fbbf24', style: 'boss_red' },
            boss_blue:       { bg: '#07182e', prim: ['#248ee0', '#145da0', '#0a2d57'], dark: ['#263b5e', '#16243d', '#0b1222'], teeth: ['#e0f2fe', '#38bdf8', '#0284c7'], accentCol: '#7dd3fc', style: 'boss_blue' },
            boss_green:      { bg: '#081f0d', prim: ['#3ba644', '#22702a', '#0e3b15'], dark: ['#243d28', '#152618', '#0a140c'], teeth: ['#ecfccb', '#a3e635', '#4d7c0f'], accentCol: '#bef264', style: 'boss_green' }
        };
        const th = THEMES[key] || THEMES.orc;

        // 1) Dark neutral background & quadrant base wash (guarantees zero seam bleed)
        ctx.fillStyle = th.bg;
        ctx.fillRect(0, 0, sz, sz);
        const bleed = Math.max(4, Math.round(sz * 0.010));
        this._paintGradBox(ctx, this._rectPx(slots.body, sz), th.prim[0], th.prim[1], th.prim[2], rand, bleed, 12);
        this._paintGradBox(ctx, this._rectPx(slots.head, sz), th.prim[0], th.prim[1], th.prim[2], rand, bleed, 10);
        this._paintGradBox(ctx, this._rectPx(slots.accent, sz), th.dark[0], th.dark[1], th.dark[2], rand, bleed, 8);
        this._paintGradBox(ctx, this._rectPx(slots.weapon, sz), th.prim[0], th.prim[1], th.prim[2], rand, bleed, 8);

        // 2) Inspect EVERY actual non-glow part island + its true material role!
        const inspected = this._inspectEnemyParts(type, bossElement) || [
            { name: 'body_00', bucket: 'body', role: 'primary', rect: slots.body },
            { name: 'head_00', bucket: 'head', role: 'primary', rect: slots.head },
            { name: 'accent_00', bucket: 'accent', role: 'darkIron', rect: slots.accent },
            { name: 'weapon_00', bucket: 'weapon', role: 'primary', rect: slots.weapon }
        ];

        const paintIsland = (part) => {
            const r = this._rectPx(part.rect, sz);
            const pBleed = Math.max(3, Math.round(sz * 0.008));
            const isPrimary = (part.role === 'primary');
            const isHeadMain = (part.name === 'head_00');
            const isBodyMain = (part.name === 'body_00');

            // A) Base material fill per exact part role!
            if (part.role === 'orcClub') {
                this._drawWoodGrain(ctx, r, '#a66b38', '#7d4c24', '#4a2a10', '#2b303a', rand, pBleed, sz);
                return;
            }
            if (part.role === 'golemArmor') {
                this._paintGradBox(ctx, r, '#647994', '#485b73', '#2a374a', rand, pBleed, 8);
                this._drawRivetedPlates(ctx, r, 'rgba(200,235,255,0.16)', 'rgba(12,20,34,0.34)', 'rgba(10,16,28,0.65)', '#7dd3fc', 2, 2, sz);
                return;
            }
            if (part.role === 'golemShield') {
                this._paintGradBox(ctx, r, '#465870', '#2f3f54', '#1a2536', rand, pBleed, 8);
                this._drawRivetedPlates(ctx, r, 'rgba(186,230,253,0.20)', 'rgba(8,14,26,0.38)', 'rgba(6,10,18,0.75)', '#cbd5e1', 2, 2, sz);
                if (key === 'golem') {
                    ctx.strokeStyle = 'rgba(56,189,248,0.72)';
                    ctx.lineWidth = Math.max(1.5, sz * 0.004);
                    ctx.strokeRect(r.x + 3, r.y + 3, Math.max(2, r.w - 6), Math.max(2, r.h - 6));
                }
                return;
            }
            if (part.role === 'pyroObsidian') {
                this._paintGradBox(ctx, r, '#361f26', '#211016', '#10060a', rand, pBleed, 8);
                this._drawCracks(ctx, r, '#fde047', 'rgba(249,115,22,0.55)', 6, 1.5, rand, sz);
                return;
            }
            if (part.role === 'iceSpike') {
                this._paintGradBox(ctx, r, '#e0f2fe', '#38bdf8', '#0284c7', rand, pBleed, 8);
                ctx.save(); ctx.beginPath(); ctx.rect(r.x, r.y, r.w, r.h); ctx.clip();
                ctx.strokeStyle = 'rgba(255,255,255,0.72)'; ctx.lineWidth = Math.max(1.2, sz * 0.0035);
                for (let k = 0; k < 4; k++) {
                    ctx.beginPath(); ctx.moveTo(r.x + rand() * r.w, r.y); ctx.lineTo(r.x + rand() * r.w, r.y + r.h); ctx.stroke();
                }
                ctx.restore();
                return;
            }
            if (part.role === 'rollerSpike') {
                this._paintGradBox(ctx, r, '#f8fafc', '#94a3b8', '#475569', rand, pBleed, 6);
                ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = Math.max(1, sz * 0.003);
                ctx.strokeRect(r.x + 2, r.y + 2, Math.max(2, r.w - 4), Math.max(2, r.h - 4));
                return;
            }
            if (part.role === 'teeth') {
                if (key === 'skeleton_archer' && part.bucket === 'weapon') {
                    // Wooden recurve bow & quiver-arrows on skeleton archer
                    this._drawWoodGrain(ctx, r, '#b5743c', '#875123', '#4f2c0f', '#2e221a', rand, pBleed, sz);
                } else {
                    this._paintGradBox(ctx, r, th.teeth[0], th.teeth[1], th.teeth[2], rand, pBleed, 6);
                    if (key === 'slime' || key === 'slime_mini') {
                        // Pure crisp glossy eye catchlight highlight!
                        ctx.fillStyle = '#ffffff';
                        ctx.fillRect(r.x - pBleed, r.y - pBleed, r.w + pBleed * 2, r.h + pBleed * 2);
                    } else if (key === 'boss_green') {
                        // Venomous green-tipped ivory mandibles
                        ctx.fillStyle = 'rgba(132,204,22,0.55)';
                        ctx.fillRect(r.x, r.y, r.w, r.h * 0.30);
                    }
                }
                return;
            }

            // Primary or darkIron base paint
            const pal = isPrimary ? th.prim : th.dark;
            this._paintGradBox(ctx, r, pal[0], pal[1], pal[2], rand, pBleed, isBodyMain || isHeadMain ? 14 : 7);

            // B) BESPOKE ANATOMICAL DETAIL PER MONSTER & PART!
            ctx.save();
            ctx.beginPath(); ctx.rect(r.x - 2, r.y - 2, r.w + 4, r.h + 4); ctx.clip();

            if (key === 'goblin') {
                if (isBodyMain) {
                    // Explosive hazard chevron stripes on bomb-imp torso
                    ctx.fillStyle = '#1f1610';
                    const step = r.h / 4.2;
                    for (let k = 0; k < 4; k++) {
                        ctx.fillRect(r.x, r.y + k * step + step * 0.45, r.w, step * 0.28);
                    }
                    ctx.fillStyle = '#fde047';
                    ctx.fillRect(r.x, r.y + r.h * 0.38, r.w, r.h * 0.14);
                } else if (!isPrimary) {
                    this._drawRivetedPlates(ctx, r, 'rgba(255,255,255,0.10)', 'rgba(0,0,0,0.34)', 'rgba(0,0,0,0.65)', '#f59e0b', 2, 2, sz);
                }
            } else if (key === 'slime' || key === 'slime_mini') {
                if (isBodyMain) {
                    const gx = r.x + r.w * 0.30, gy = r.y + r.h * 0.24;
                    const gg = ctx.createRadialGradient(gx, gy, 2, gx, gy, r.w * 0.42);
                    gg.addColorStop(0.0, 'rgba(255,255,255,0.72)');
                    gg.addColorStop(0.45, 'rgba(255,255,255,0.18)');
                    gg.addColorStop(1.0, 'rgba(255,255,255,0)');
                    ctx.fillStyle = gg; ctx.fillRect(r.x, r.y, r.w, r.h);
                    const bCnt = key === 'slime_mini' ? 24 : 16;
                    for (let i = 0; i < bCnt; i++) {
                        const bx = r.x + rand() * r.w, by = r.y + rand() * r.h;
                        const br = Math.max(2, (0.025 + rand() * 0.055) * r.w);
                        ctx.fillStyle = key === 'slime_mini' ? 'rgba(103,232,249,0.34)' : 'rgba(233,213,255,0.34)';
                        ctx.beginPath(); ctx.arc(bx, by, br, 0, Math.PI * 2); ctx.fill();
                        ctx.strokeStyle = 'rgba(255,255,255,0.48)'; ctx.lineWidth = 1; ctx.stroke();
                    }
                } else {
                    // Glossy onyx slime eye pupils
                    const eg = ctx.createRadialGradient(r.x + r.w * 0.35, r.y + r.h * 0.30, 1, r.x + r.w * 0.5, r.y + r.h * 0.5, r.w * 0.6);
                    eg.addColorStop(0, '#3b2452'); eg.addColorStop(1, '#05020a');
                    ctx.fillStyle = eg; ctx.fillRect(r.x, r.y, r.w, r.h);
                }
            } else if (key === 'orc') {
                if (isBodyMain) {
                    // Muscled chest contour + diagonal leather war-baldric + brass studs + battle scars
                    ctx.fillStyle = 'rgba(255,235,205,0.14)';
                    ctx.beginPath(); ctx.ellipse(r.x + r.w * 0.38, r.y + r.h * 0.34, r.w * 0.14, r.h * 0.11, 0, 0, Math.PI * 2); ctx.fill();
                    ctx.beginPath(); ctx.ellipse(r.x + r.w * 0.62, r.y + r.h * 0.34, r.w * 0.14, r.h * 0.11, 0, 0, Math.PI * 2); ctx.fill();
                    // Leather cross-strap baldric
                    ctx.strokeStyle = '#3b1e0e'; ctx.lineWidth = Math.max(8, r.w * 0.12);
                    ctx.beginPath(); ctx.moveTo(r.x, r.y + r.h * 0.14); ctx.lineTo(r.x + r.w, r.y + r.h * 0.82); ctx.stroke();
                    ctx.strokeStyle = '#d99b43'; ctx.lineWidth = Math.max(1.5, sz * 0.004);
                    ctx.beginPath(); ctx.moveTo(r.x, r.y + r.h * 0.14); ctx.lineTo(r.x + r.w, r.y + r.h * 0.82); ctx.stroke();
                    // Brass studs along strap
                    ctx.fillStyle = '#fbbf24';
                    for (let s = 1; s <= 5; s++) {
                        const t = s / 6;
                        ctx.beginPath(); ctx.arc(r.x + r.w * t, r.y + r.h * (0.14 + 0.68 * t), Math.max(2, sz * 0.006), 0, Math.PI * 2); ctx.fill();
                    }
                    // Leather waist belt
                    ctx.fillStyle = '#331a0c';
                    ctx.fillRect(r.x, r.y + r.h * 0.74, r.w, r.h * 0.14);
                    ctx.fillStyle = '#94a3b8';
                    ctx.fillRect(r.x + r.w * 0.44, r.y + r.h * 0.72, r.w * 0.12, r.h * 0.18);
                } else if (isHeadMain) {
                    // Fierce crimson tribal war-paint stripes + scar
                    ctx.fillStyle = 'rgba(200,28,22,0.72)';
                    ctx.fillRect(r.x + r.w * 0.08, r.y + r.h * 0.36, r.w * 0.34, Math.max(4, r.h * 0.09));
                    ctx.fillRect(r.x + r.w * 0.08, r.y + r.h * 0.52, r.w * 0.28, Math.max(3, r.h * 0.06));
                    this._drawCracks(ctx, r, 'rgba(42,18,12,0.55)', 'rgba(255,215,180,0.22)', 4, 1.5, rand, sz);
                } else if (part.bucket === 'weapon' && isPrimary) {
                    // Leather wrist/arm wraps on orc arms & legs
                    ctx.fillStyle = '#422210';
                    ctx.fillRect(r.x, r.y + r.h * 0.65, r.w, r.h * 0.20);
                    ctx.strokeStyle = '#c48342'; ctx.lineWidth = 1.2;
                    ctx.strokeRect(r.x, r.y + r.h * 0.65, r.w, r.h * 0.20);
                } else if (!isPrimary) {
                    this._drawRivetedPlates(ctx, r, 'rgba(255,255,255,0.12)', 'rgba(0,0,0,0.34)', 'rgba(0,0,0,0.65)', '#cbd5e1', 2, 2, sz);
                }
            } else if (key === 'skeleton_archer') {
                if (isBodyMain) {
                    // Carved dark inter-rib hollows & sternum
                    ctx.fillStyle = 'rgba(28,22,16,0.62)';
                    for (let rb = 0; rb < 4; rb++) {
                        const ry = r.y + r.h * (0.20 + rb * 0.16);
                        ctx.fillRect(r.x + r.w * 0.10, ry, r.w * 0.34, Math.max(3, r.h * 0.07));
                        ctx.fillRect(r.x + r.w * 0.56, ry, r.w * 0.34, Math.max(3, r.h * 0.07));
                    }
                    ctx.fillStyle = 'rgba(255,252,240,0.32)';
                    ctx.fillRect(r.x + r.w * 0.45, r.y + r.h * 0.14, r.w * 0.10, r.h * 0.72);
                } else if (isHeadMain && !isPrimary) {
                    // Tattered dark charcoal ranger hood with weathered folds & trim
                    for (let f = 0; f < 6; f++) {
                        ctx.fillStyle = (f % 2 === 0) ? 'rgba(0,0,0,0.24)' : 'rgba(255,255,255,0.06)';
                        ctx.fillRect(r.x + f * (r.w / 6), r.y, r.w / 6, r.h);
                    }
                    ctx.fillStyle = '#785a3a';
                    ctx.fillRect(r.x, r.y + r.h * 0.84, r.w, r.h * 0.10);
                } else if (isPrimary) {
                    // Cracked bone patina
                    this._drawCracks(ctx, r, 'rgba(60,48,34,0.48)', null, 5, 1.2, rand, sz);
                } else if (part.bucket === 'accent') {
                    // Worn brown leather quiver
                    this._paintGradBox(ctx, r, '#6e4326', '#4a2a14', '#2b1609', rand, 2, 6);
                    ctx.strokeStyle = '#c48342'; ctx.lineWidth = 1.5;
                    ctx.strokeRect(r.x + 2, r.y + 2, Math.max(2, r.w - 4), Math.max(2, r.h - 4));
                }
            } else if (key === 'pyromancer') {
                if (isBodyMain) {
                    // Scorched crimson flame-cultist robe + blazing ember filigree
                    for (let f = 0; f < 7; f++) {
                        ctx.fillStyle = 'rgba(20,4,2,0.28)';
                        ctx.fillRect(r.x + f * (r.w / 7), r.y, r.w / 14, r.h);
                    }
                    this._drawCracks(ctx, r, '#fef08a', 'rgba(249,115,22,0.60)', 12, 1.8, rand, sz);
                    ctx.fillStyle = '#fb923c';
                    ctx.fillRect(r.x, r.y + r.h * 0.82, r.w, r.h * 0.10);
                } else {
                    this._drawCracks(ctx, r, '#fde047', 'rgba(234,88,12,0.55)', 6, 1.4, rand, sz);
                }
            } else if (key === 'mage') {
                if (isBodyMain) {
                    // Midnight indigo robe + silver-cyan arcane stole & stars
                    for (let f = 0; f < 8; f++) {
                        ctx.fillStyle = 'rgba(4,8,24,0.28)';
                        ctx.fillRect(r.x + f * (r.w / 8), r.y, r.w / 16, r.h);
                    }
                    ctx.fillStyle = '#0ea5e9';
                    ctx.fillRect(r.x + r.w * 0.43, r.y + r.h * 0.06, r.w * 0.14, r.h * 0.84);
                    ctx.fillStyle = '#bae6fd';
                    ctx.fillRect(r.x, r.y + r.h * 0.82, r.w, r.h * 0.08);
                    for (let s = 0; s < 10; s++) {
                        this._drawStar4(ctx, r.x + rand() * r.w, r.y + rand() * r.h * 0.78, Math.max(2, sz * 0.008), '#7dd3fc');
                    }
                } else if (isHeadMain) {
                    for (let s = 0; s < 8; s++) {
                        this._drawStar4(ctx, r.x + rand() * r.w, r.y + rand() * r.h, Math.max(2.2, sz * 0.008), '#e0f2fe');
                    }
                    ctx.strokeStyle = '#bae6fd'; ctx.lineWidth = Math.max(1.5, sz * 0.004);
                    ctx.strokeRect(r.x + 4, r.y + 4, Math.max(2, r.w - 8), Math.max(2, r.h - 8));
                } else if (part.bucket === 'weapon') {
                    this._drawCracks(ctx, r, '#e0f2fe', 'rgba(56,189,248,0.55)', 6, 1.4, rand, sz);
                }
            } else if (key === 'dark_prophet') {
                if (isBodyMain) {
                    // Ash-black heresy robe embroidered with blazing orange-gold sun-eclipse runes
                    for (let f = 0; f < 8; f++) {
                        ctx.fillStyle = 'rgba(0,0,0,0.34)';
                        ctx.fillRect(r.x + f * (r.w / 8), r.y, r.w / 16, r.h);
                    }
                    ctx.fillStyle = '#ea580c';
                    ctx.fillRect(r.x + r.w * 0.42, r.y + r.h * 0.06, r.w * 0.16, r.h * 0.86);
                    ctx.strokeStyle = '#fde047'; ctx.lineWidth = Math.max(1.8, sz * 0.0045);
                    for (let d = 0; d < 3; d++) {
                        ctx.beginPath(); ctx.arc(r.x + r.w * 0.50, r.y + r.h * (0.24 + d * 0.24), Math.max(4, r.w * 0.06), 0, Math.PI * 2); ctx.stroke();
                    }
                    ctx.fillStyle = '#fbbf24';
                    ctx.fillRect(r.x, r.y + r.h * 0.84, r.w, r.h * 0.07);
                } else if (isHeadMain) {
                    ctx.strokeStyle = '#fde047'; ctx.lineWidth = Math.max(1.6, sz * 0.0045);
                    ctx.strokeRect(r.x + 5, r.y + 5, Math.max(2, r.w - 10), Math.max(2, r.h - 10));
                    this._drawDiamond(ctx, r.x + r.w * 0.5, r.y + r.h * 0.45, r.w * 0.16, r.h * 0.22, '#fef08a', '#7c2d12', 1.5);
                } else {
                    this._drawCracks(ctx, r, '#fbbf24', 'rgba(234,88,12,0.50)', 6, 1.4, rand, sz);
                }
            } else if (key === 'leaper') {
                if (isBodyMain) {
                    // Fierce dark-indigo tiger-hound dorsal stripes
                    ctx.strokeStyle = '#18052e'; ctx.lineWidth = Math.max(5, r.h * 0.075); ctx.lineCap = 'round';
                    for (let s = 0; s < 5; s++) {
                        const sy = r.y + r.h * (0.14 + s * 0.18);
                        ctx.beginPath();
                        ctx.moveTo(r.x, sy); ctx.lineTo(r.x + r.w * 0.5, sy + r.h * 0.07); ctx.lineTo(r.x + r.w, sy);
                        ctx.stroke();
                    }
                    ctx.strokeStyle = 'rgba(236,72,153,0.45)'; ctx.lineWidth = Math.max(1.5, sz * 0.004);
                    for (let s = 0; s < 5; s++) {
                        const sy = r.y + r.h * (0.18 + s * 0.18);
                        ctx.beginPath(); ctx.moveTo(r.x, sy); ctx.lineTo(r.x + r.w * 0.5, sy + r.h * 0.07); ctx.lineTo(r.x + r.w, sy); ctx.stroke();
                    }
                } else if (isHeadMain) {
                    // Crimson predator cheek slashes
                    ctx.strokeStyle = '#f43f5e'; ctx.lineWidth = Math.max(2.5, sz * 0.007);
                    for (let k = 0; k < 3; k++) {
                        const ky = r.y + r.h * (0.28 + k * 0.16);
                        ctx.beginPath(); ctx.moveTo(r.x + r.w * 0.10, ky); ctx.lineTo(r.x + r.w * 0.42, ky + 6); ctx.stroke();
                    }
                }
            } else if (key === 'fire_demon') {
                if (isPrimary) {
                    this._drawCracks(ctx, r, '#fef9c3', 'rgba(251,146,60,0.75)', isBodyMain ? 16 : 7, 2.0, rand, sz);
                } else {
                    // Blackened volcanic basalt furnace cage with glowing magma seams
                    this._drawRivetedPlates(ctx, r, 'rgba(255,140,60,0.12)', 'rgba(8,2,2,0.42)', 'rgba(249,115,22,0.55)', '#fb923c', 2, 2, sz);
                }
            } else if (key === 'trapper') {
                if (isPrimary) {
                    this._drawHexGrid(ctx, r, 'rgba(224,242,254,0.34)', Math.max(10, r.w / 8), 1.2);
                    this._drawCracks(ctx, r, '#ffffff', 'rgba(125,211,252,0.55)', isBodyMain ? 10 : 5, 1.4, rand, sz);
                } else {
                    this._drawRivetedPlates(ctx, r, 'rgba(186,230,253,0.16)', 'rgba(6,16,30,0.38)', 'rgba(6,14,26,0.72)', '#7dd3fc', 2, 2, sz);
                }
            } else if (key === 'crystal') {
                if (isPrimary) {
                    // Sharp prismatic crystal facets & specular glare
                    for (let k = 0; k < 12; k++) {
                        const x1 = r.x + rand() * r.w, y1 = r.y + rand() * r.h;
                        ctx.fillStyle = rand() > 0.45 ? 'rgba(255,255,255,0.22)' : 'rgba(59,7,100,0.28)';
                        ctx.beginPath();
                        ctx.moveTo(x1, y1);
                        ctx.lineTo(x1 + (rand() - 0.5) * r.w * 0.6, y1 + (rand() - 0.5) * r.h * 0.6);
                        ctx.lineTo(x1 + (rand() - 0.5) * r.w * 0.6, y1 + (rand() - 0.5) * r.h * 0.6);
                        ctx.closePath(); ctx.fill();
                    }
                    ctx.strokeStyle = 'rgba(255,255,255,0.72)'; ctx.lineWidth = Math.max(1.4, sz * 0.0038);
                    for (let k = 0; k < 8; k++) {
                        ctx.beginPath(); ctx.moveTo(r.x + rand() * r.w, r.y); ctx.lineTo(r.x + rand() * r.w, r.y + r.h); ctx.stroke();
                    }
                } else {
                    ctx.strokeStyle = 'rgba(240,171,252,0.58)'; ctx.lineWidth = Math.max(1.5, sz * 0.004);
                    ctx.strokeRect(r.x + 2, r.y + 2, Math.max(2, r.w - 4), Math.max(2, r.h - 4));
                }
            } else if (key === 'roller') {
                if (isBodyMain) {
                    // Heavy riveted bronze-gold saw-wheel tread bands
                    this._drawRivetedPlates(ctx, r, 'rgba(255,240,190,0.22)', 'rgba(60,24,4,0.34)', 'rgba(28,12,2,0.75)', '#e2e8f0', 4, 2, sz);
                } else if (!isPrimary) {
                    this._drawRivetedPlates(ctx, r, 'rgba(255,255,255,0.14)', 'rgba(8,10,16,0.36)', 'rgba(6,8,12,0.75)', '#f59e0b', 2, 2, sz);
                }
            } else if (key === 'golem') {
                if (isPrimary) {
                    this._drawRivetedPlates(ctx, r, 'rgba(186,230,253,0.16)', 'rgba(8,24,44,0.34)', 'rgba(6,16,32,0.72)', '#7dd3fc', isBodyMain ? 3 : 2, isBodyMain ? 3 : 2, sz);
                    if (isBodyMain) {
                        // Engraved glowing cyan monolith chest runes
                        ctx.strokeStyle = '#7dd3fc'; ctx.lineWidth = Math.max(2, sz * 0.005);
                        this._drawDiamond(ctx, r.x + r.w * 0.5, r.y + r.h * 0.5, r.w * 0.22, r.h * 0.28, 'rgba(56,189,248,0.22)', '#bae6fd', Math.max(2, sz * 0.005));
                    }
                } else {
                    this._drawRivetedPlates(ctx, r, 'rgba(200,220,240,0.14)', 'rgba(8,14,24,0.36)', 'rgba(4,8,16,0.72)', '#94a3b8', 2, 2, sz);
                }
            } else if (key === 'ring_walker') {
                if (isBodyMain) {
                    // Celestial dark obsidian astrolabe sphere with bronze-crimson equatorial meridian bands & compass rings
                    ctx.strokeStyle = '#f97316'; ctx.lineWidth = Math.max(2.5, sz * 0.006);
                    ctx.fillStyle = 'rgba(239,68,68,0.24)';
                    ctx.fillRect(r.x, r.y + r.h * 0.43, r.w, r.h * 0.14);
                    ctx.strokeRect(r.x + 2, r.y + r.h * 0.43, r.w - 4, r.h * 0.14);
                    // Latitude calibration marks
                    ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = Math.max(1.2, sz * 0.003);
                    for (let k = 0; k < 12; k++) {
                        const lx = r.x + (k + 0.5) * (r.w / 12);
                        ctx.beginPath(); ctx.moveTo(lx, r.y + r.h * 0.43); ctx.lineTo(lx, r.y + r.h * 0.57); ctx.stroke();
                    }
                    // Astrolabe compass medallions on both hemispheres
                    [0.25, 0.75].forEach(frac => {
                        const mx = r.x + r.w * frac, my = r.y + r.h * 0.50, mr = r.w * 0.14;
                        ctx.strokeStyle = '#fb923c'; ctx.lineWidth = Math.max(1.8, sz * 0.0045);
                        ctx.beginPath(); ctx.arc(mx, my, mr, 0, Math.PI * 2); ctx.stroke();
                        this._drawDiamond(ctx, mx, my, mr * 0.65, mr * 0.65, 'rgba(239,68,68,0.35)', '#fde047', 1.4);
                    });
                } else if (part.bucket === 'weapon') {
                    // Monolithic obsidian obelisk-legs with vertical ember-crimson rune strip
                    ctx.fillStyle = 'rgba(10,12,18,0.55)';
                    ctx.fillRect(r.x + r.w * 0.40, r.y + r.h * 0.06, r.w * 0.20, r.h * 0.88);
                    ctx.strokeStyle = '#f97316'; ctx.lineWidth = Math.max(1.6, sz * 0.0045);
                    for (let g = 0; g < 3; g++) {
                        this._drawDiamond(ctx, r.x + r.w * 0.50, r.y + r.h * (0.22 + g * 0.28), r.w * 0.07, r.h * 0.09, '#ef4444', '#fde047', 1.2);
                    }
                } else {
                    // Dark iron upper astrolabe crown rings with subtle copper-gold edge notches
                    ctx.strokeStyle = 'rgba(251,146,60,0.55)'; ctx.lineWidth = Math.max(1.5, sz * 0.004);
                    ctx.strokeRect(r.x + 3, r.y + 3, Math.max(2, r.w - 6), Math.max(2, r.h - 6));
                }
            } else if (key === 'boss_red') {
                if (isBodyMain) {
                    // Royal crimson forge-overlord breastplate + gold furnace trim + magma vents
                    this._drawRivetedPlates(ctx, r, 'rgba(255,200,150,0.16)', 'rgba(40,4,4,0.38)', 'rgba(25,4,4,0.78)', '#fbbf24', 3, 3, sz);
                    this._drawCracks(ctx, r, '#fef08a', 'rgba(249,115,22,0.72)', 10, 1.8, rand, sz);
                    ctx.strokeStyle = '#facc15'; ctx.lineWidth = Math.max(2, sz * 0.005);
                    ctx.strokeRect(r.x + 4, r.y + 4, r.w - 8, r.h - 8);
                } else if (isPrimary) {
                    // Crimson pauldrons, helm & greatsword blade with molten fuller
                    this._drawRivetedPlates(ctx, r, 'rgba(255,210,160,0.18)', 'rgba(40,4,4,0.34)', 'rgba(25,4,4,0.70)', '#facc15', 2, 2, sz);
                    ctx.strokeStyle = '#fde047'; ctx.lineWidth = Math.max(1.5, sz * 0.004);
                    ctx.beginPath(); ctx.moveTo(r.x + r.w * 0.5, r.y + 4); ctx.lineTo(r.x + r.w * 0.5, r.y + r.h - 4); ctx.stroke();
                } else {
                    // Blackened wrought-iron furnace rib-cages, smokestacks, horns & gauntlets
                    this._drawRivetedPlates(ctx, r, 'rgba(255,140,80,0.12)', 'rgba(8,2,2,0.42)', 'rgba(249,115,22,0.45)', '#f59e0b', 2, 2, sz);
                }
            } else if (key === 'boss_blue') {
                if (isBodyMain) {
                    // Imperial sapphire crystal-alloy cuirass + glowing cyan energy conduits
                    this._drawHexGrid(ctx, r, 'rgba(125,211,252,0.32)', Math.max(12, r.w / 8), 1.4);
                    ctx.strokeStyle = '#e0f2fe'; ctx.lineWidth = Math.max(2, sz * 0.005);
                    this._drawDiamond(ctx, r.x + r.w * 0.5, r.y + r.h * 0.5, r.w * 0.28, r.h * 0.34, 'rgba(56,189,248,0.28)', '#e0f2fe', Math.max(2, sz * 0.005));
                    this._drawCracks(ctx, r, '#e0f2fe', 'rgba(56,189,248,0.65)', 8, 1.5, rand, sz);
                } else if (isPrimary) {
                    // Radiant sapphire kinetic blade-wings with white-cyan plasma veins
                    ctx.strokeStyle = '#bae6fd'; ctx.lineWidth = Math.max(1.6, sz * 0.004);
                    for (let k = 0; k < 4; k++) {
                        const ky = r.y + (k + 0.5) * (r.h / 4);
                        ctx.beginPath(); ctx.moveTo(r.x, ky); ctx.lineTo(r.x + r.w, ky - r.h * 0.12); ctx.stroke();
                    }
                    ctx.strokeRect(r.x + 2, r.y + 2, Math.max(2, r.w - 4), Math.max(2, r.h - 4));
                } else {
                    // Midnight titanium under-frame & sovereign helm with glowing cyan trim
                    this._drawRivetedPlates(ctx, r, 'rgba(125,211,252,0.16)', 'rgba(4,10,24,0.42)', 'rgba(56,189,248,0.48)', '#bae6fd', 2, 2, sz);
                }
            } else if (key === 'boss_green') {
                if (isBodyMain) {
                    // Segmented emerald-jade beetle carapace + bioluminescent lime venom veins
                    for (let s = 0; s < 4; s++) {
                        const sy = r.y + r.h * (0.18 + s * 0.20);
                        ctx.strokeStyle = 'rgba(6,28,10,0.72)'; ctx.lineWidth = Math.max(3, sz * 0.008);
                        ctx.beginPath(); ctx.moveTo(r.x, sy); ctx.quadraticCurveTo(r.x + r.w * 0.5, sy + r.h * 0.10, r.x + r.w, sy); ctx.stroke();
                        ctx.strokeStyle = 'rgba(190,242,100,0.45)'; ctx.lineWidth = Math.max(1.2, sz * 0.003);
                        ctx.beginPath(); ctx.moveTo(r.x, sy - 2); ctx.quadraticCurveTo(r.x + r.w * 0.5, sy + r.h * 0.10 - 2, r.x + r.w, sy - 2); ctx.stroke();
                    }
                    this._drawCracks(ctx, r, '#d9f99d', 'rgba(132,204,22,0.62)', 12, 1.6, rand, sz);
                } else if (isPrimary) {
                    this._drawCracks(ctx, r, '#bef264', 'rgba(101,163,13,0.52)', 6, 1.4, rand, sz);
                } else {
                    // Glossy obsidian-emerald armored mandibles & chitin spikes
                    ctx.strokeStyle = 'rgba(163,230,53,0.48)'; ctx.lineWidth = Math.max(1.4, sz * 0.004);
                    ctx.strokeRect(r.x + 2, r.y + 2, Math.max(2, r.w - 4), Math.max(2, r.h - 4));
                }
            }
            ctx.restore();
        };

        for (let i = 0; i < inspected.length; i++) {
            paintIsland(inspected[i]);
        }

        const tex = this._finalizeTex(canvas, false, false, true);
        this._enemyCache[cacheKey] = tex;
        return tex;
    },

    // =========================================================================
    // 3. ALL 4 PROPS + UTILITY TEXTURES (Crate, Urn, Obelisk, Portal & Helpers)
    // =========================================================================
    getUtility(kind) {
        const exportSz = (typeof window !== 'undefined' && window.ATLAS_EXPORT_SIZE) ? window.ATLAS_EXPORT_SIZE : 0;
        const isProp = (
            kind === 'crate' || kind === 'urn' || kind === 'obelisk' || kind === 'portal' ||
            kind.startsWith('totem_') || kind.startsWith('obelisk_') || kind.startsWith('portal_') ||
            kind.startsWith('env_') || kind.startsWith('pet_') || kind.startsWith('essence_pod_')
        );
        const sz = (isProp || kind === 'coin')
            ? (exportSz || this._getAtlasSize())
            : 128;
        const cacheKey = `${kind}_${sz}`;
        if (this._utilCache[cacheKey]) return this._utilCache[cacheKey];

        const canvas = document.createElement('canvas');
        canvas.width = sz; canvas.height = sz;
        const ctx = canvas.getContext('2d');
        const rand = this._makeRand('util_v2_' + kind);
        let repX = true, repY = true, isTrueColor = false;

        if (kind === 'crate') {
            repX = false; repY = false; isTrueColor = true;
            // Sfondo ferro scuro nelle intercapedini tra isole UV (zero cuciture chiare)
            ctx.fillStyle = '#2c323b';
            ctx.fillRect(0, 0, sz, sz);

            // 1) FACCIA LEGNO (u: 0..0.74, v: 0.26..1.00 -> canvas x: 0..fSz, y: 0..fSz)
            const fSz = Math.round(sz * 0.74);
            ctx.fillStyle = '#c48342';
            ctx.fillRect(0, 0, fSz, fSz);
            const pad = Math.round(fSz * 0.11);
            const inner = fSz - pad * 2;
            const planks = 4;
            const ph = inner / planks;
            for (let p = 0; p < planks; p++) {
                const py = pad + p * ph;
                ctx.fillStyle = (p % 2 === 0) ? '#b87638' : '#c68444';
                ctx.fillRect(pad, py, inner, ph);
                for (let g = 0; g < 8; g++) {
                    ctx.strokeStyle = rand() > 0.5 ? 'rgba(65,34,12,0.20)' : 'rgba(255,222,175,0.18)';
                    ctx.lineWidth = Math.max(1, fSz * 0.006);
                    const gy = py + rand() * ph;
                    ctx.beginPath(); ctx.moveTo(pad, gy); ctx.lineTo(pad + inner, gy + (rand() - 0.5) * 3); ctx.stroke();
                }
                ctx.fillStyle = 'rgba(42,20,8,0.58)';
                ctx.fillRect(pad, py, inner, Math.max(1.5, fSz * 0.011));
            }
            ctx.save();
            ctx.beginPath(); ctx.rect(pad, pad, inner, inner); ctx.clip();
            ctx.strokeStyle = 'rgba(32,14,5,0.44)';
            ctx.lineWidth = fSz * 0.135;
            ctx.beginPath(); ctx.moveTo(pad - 4, pad + 6); ctx.lineTo(pad + inner + 4, pad + inner + 6); ctx.stroke();
            ctx.strokeStyle = '#9c5d28';
            ctx.lineWidth = fSz * 0.115;
            ctx.beginPath(); ctx.moveTo(pad - 4, pad); ctx.lineTo(pad + inner + 4, pad + inner); ctx.stroke();
            ctx.strokeStyle = 'rgba(245,198,132,0.36)';
            ctx.lineWidth = fSz * 0.022;
            ctx.beginPath(); ctx.moveTo(pad - 2, pad - fSz * 0.032); ctx.lineTo(pad + inner + 2, pad + inner - fSz * 0.032); ctx.stroke();
            ctx.restore();
            ctx.strokeStyle = 'rgba(28,12,4,0.50)';
            ctx.lineWidth = Math.max(2.5, fSz * 0.028);
            ctx.strokeRect(pad + 1, pad + 1, inner - 2, inner - 2);
            ctx.strokeStyle = '#73411c';
            ctx.lineWidth = pad;
            ctx.strokeRect(pad * 0.5, pad * 0.5, fSz - pad, fSz - pad);
            ctx.strokeStyle = 'rgba(240,192,126,0.28)';
            ctx.lineWidth = Math.max(1.2, fSz * 0.012);
            ctx.strokeRect(pad * 0.18, pad * 0.18, fSz - pad * 0.36, fSz - pad * 0.36);

            const drawMetalStrip = (x, y, w, h, vertical) => {
                const mg = vertical
                    ? ctx.createLinearGradient(x, y, x + w, y)
                    : ctx.createLinearGradient(x, y, x, y + h);
                mg.addColorStop(0.00, '#2a3039');
                mg.addColorStop(0.28, '#4a5462');
                mg.addColorStop(0.55, '#3b424c');
                mg.addColorStop(0.85, '#313740');
                mg.addColorStop(1.00, '#21262d');
                ctx.fillStyle = mg;
                ctx.fillRect(x, y, w, h);
                for (let s = 0; s < 16; s++) {
                    ctx.fillStyle = rand() > 0.5 ? 'rgba(205,220,240,0.14)' : 'rgba(12,15,20,0.22)';
                    const sx = x + rand() * w, sy = y + rand() * h;
                    ctx.fillRect(sx, sy, vertical ? w * 0.25 : w * 0.09, vertical ? h * 0.06 : h * 0.22);
                }
                ctx.strokeStyle = 'rgba(180,196,216,0.28)';
                ctx.lineWidth = Math.max(1.2, sz * 0.005);
                ctx.strokeRect(x + 2, y + 2, w - 4, h - 4);
                ctx.strokeStyle = '#181c22';
                ctx.lineWidth = Math.max(1.2, sz * 0.006);
                ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
                const rivCount = 4;
                const rRad = Math.max(2, Math.min(w, h) * 0.09);
                for (let r = 0; r < rivCount; r++) {
                    const t = (r + 0.5) / rivCount;
                    const rx = vertical ? (x + w * 0.5) : (x + w * t);
                    const ry = vertical ? (y + h * t) : (y + h * 0.5);
                    ctx.fillStyle = '#1a1f26';
                    ctx.beginPath(); ctx.arc(rx + 1, ry + 1, rRad * 1.15, 0, Math.PI * 2); ctx.fill();
                    ctx.fillStyle = '#9aa6b5';
                    ctx.beginPath(); ctx.arc(rx, ry, rRad, 0, Math.PI * 2); ctx.fill();
                    ctx.fillStyle = 'rgba(255,255,255,0.48)';
                    ctx.beginPath(); ctx.arc(rx - rRad * 0.28, ry - rRad * 0.28, rRad * 0.35, 0, Math.PI * 2); ctx.fill();
                }
            };
            const mOff = Math.round(sz * 0.76);
            const mW = sz - mOff;
            drawMetalStrip(mOff, 0, mW, fSz, true);
            drawMetalStrip(0, mOff, fSz, mW, false);

            ctx.fillStyle = '#3b424c';
            ctx.fillRect(mOff, mOff, mW, mW);
            ctx.strokeStyle = 'rgba(180,196,216,0.34)';
            ctx.lineWidth = Math.max(1.5, sz * 0.007);
            ctx.strokeRect(mOff + 3, mOff + 3, mW - 6, mW - 6);
            ctx.strokeStyle = '#181c22';
            ctx.lineWidth = Math.max(1.5, sz * 0.008);
            ctx.strokeRect(mOff + 0.5, mOff + 0.5, mW - 1, mW - 1);
            const cR = Math.max(3, mW * 0.16);
            ctx.fillStyle = '#1a1f26';
            ctx.beginPath(); ctx.arc(mOff + mW * 0.5 + 1.5, mOff + mW * 0.5 + 1.5, cR * 1.15, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#a7b4c4';
            ctx.beginPath(); ctx.arc(mOff + mW * 0.5, mOff + mW * 0.5, cR, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = 'rgba(255,255,255,0.52)';
            ctx.beginPath(); ctx.arc(mOff + mW * 0.5 - cR * 0.28, mOff + mW * 0.5 - cR * 0.28, cR * 0.36, 0, Math.PI * 2); ctx.fill();

        } else if (kind === 'portal' || kind === 'portal_forest' || kind === 'portal_lava' || kind === 'portal_ice') {
            repX = false; repY = false; isTrueColor = true;
            // PIETRA SCURA ANTICA NON LUMINOSA (ZERO bagliori azzurri/ciano: solo il vortice void brilla di viola!)
            // Top (y 0..26%): Arco | Mid-Left (x 0..48%, y 28..70%): Pilastri | Mid-Right (x 52..100%, y 28..70%): Capitelli | Bottom (y 72..100%): Piedistallo
            const pPal = kind === 'portal_forest'
                ? { bg: '#111812', a0: '#2d3a2c', a1: '#182218', p0: '#293629', p1: '#151d16', c0: '#354334', c1: '#1b241b', b0: '#253125', b1: '#121912', carving: 'rgba(134,178,128,0.36)', moss: 'rgba(84,132,68,0.22)' }
                : (kind === 'portal_lava'
                    ? { bg: '#181111', a0: '#3a2926', a1: '#201616', p0: '#342422', p1: '#1b1313', c0: '#422f2c', c1: '#231918', b0: '#2e2120', b1: '#171111', carving: 'rgba(218,128,84,0.38)', moss: 'rgba(180,68,32,0.16)' }
                    : (kind === 'portal_ice'
                        ? { bg: '#111923', a0: '#2c3d4f', a1: '#192533', p0: '#28384a', p1: '#16202c', c0: '#34485e', c1: '#1d2b3b', b0: '#233242', b1: '#131d28', carving: 'rgba(154,206,242,0.38)', moss: 'rgba(186,226,250,0.18)' }
                        : { bg: '#14151b', a0: '#30313b', a1: '#1b1c24', p0: '#2c2e38', p1: '#171820', c0: '#363844', c1: '#1d1f28', b0: '#282a34', b1: '#14151c', carving: 'rgba(130,122,148,0.34)', moss: null }));
            ctx.fillStyle = pPal.bg;
            ctx.fillRect(0, 0, sz, sz);

            const drawDarkStone = (x, y, w, h, cTop, cBot) => {
                const g = ctx.createLinearGradient(x, y, x, y + h);
                g.addColorStop(0, cTop);
                g.addColorStop(1, cBot);
                ctx.fillStyle = g;
                ctx.fillRect(x, y, w, h);
                for (let i = 0; i < 48; i++) {
                    const px = x + rand() * w, py = y + rand() * h, pr = (0.010 + rand() * 0.026) * Math.min(w, h);
                    ctx.fillStyle = rand() > 0.48 ? 'rgba(210,205,220,0.06)' : 'rgba(5,5,9,0.28)';
                    ctx.beginPath(); ctx.arc(px, py, pr, 0, Math.PI * 2); ctx.fill();
                }
                if (pPal.moss) {
                    ctx.fillStyle = pPal.moss;
                    for (let i = 0; i < 8; i++) {
                        const mx = x + rand() * w, my = y + rand() * h;
                        ctx.beginPath(); ctx.ellipse(mx, my, w * 0.09, h * 0.06, rand() * Math.PI, 0, Math.PI * 2); ctx.fill();
                    }
                }
            };

            // 1) ARCO PORTALE (y: 0..0.26*sz) — conci di basalto/ossidiana scuri scolpiti
            const archH = Math.round(sz * 0.26);
            drawDarkStone(0, 0, sz, archH, pPal.a0, pPal.a1);
            ctx.fillStyle = 'rgba(180,176,195,0.12)';
            ctx.fillRect(0, archH * 0.12, sz, Math.max(2, sz * 0.010));
            ctx.fillRect(0, archH * 0.84, sz, Math.max(2, sz * 0.010));
            const segs = 12, sw = sz / segs;
            ctx.strokeStyle = 'rgba(6,6,10,0.68)';
            ctx.lineWidth = Math.max(1.5, sz * 0.006);
            for (let s = 0; s < segs; s++) {
                ctx.beginPath(); ctx.moveTo(s * sw, 0); ctx.lineTo(s * sw, archH); ctx.stroke();
            }
            ctx.strokeStyle = pPal.carving;
            ctx.lineWidth = Math.max(1.4, sz * 0.005);
            for (let s = 0; s < segs; s++) {
                const sx = s * sw + sw * 0.5, sy = archH * 0.5;
                const rr = Math.min(sw * 0.26, archH * 0.22);
                this._drawDiamond(ctx, sx, sy, rr, rr, 'rgba(10,10,15,0.42)', pPal.carving, Math.max(1.4, sz * 0.005));
            }

            // 2) PILASTRI LATERALI (x: 0..0.48*sz, y: 0.28..0.70*sz)
            const midY = Math.round(sz * 0.28), midH = Math.round(sz * 0.42), halfW = Math.round(sz * 0.48);
            drawDarkStone(0, midY, halfW, midH, pPal.p0, pPal.p1);
            const pCourses = 5;
            ctx.strokeStyle = 'rgba(6,6,10,0.68)';
            ctx.lineWidth = Math.max(1.5, sz * 0.006);
            for (let c = 1; c < pCourses; c++) {
                const cy = midY + (midH / pCourses) * c;
                ctx.beginPath(); ctx.moveTo(0, cy); ctx.lineTo(halfW, cy); ctx.stroke();
            }
            const pCx = halfW * 0.5, pRw = halfW * 0.22;
            ctx.fillStyle = 'rgba(8,8,13,0.58)';
            ctx.fillRect(pCx - pRw * 0.5, midY + midH * 0.07, pRw, midH * 0.86);
            ctx.strokeStyle = pPal.carving;
            ctx.lineWidth = Math.max(1.4, sz * 0.005);
            for (let g = 0; g < 4; g++) {
                const gy = midY + midH * (0.20 + g * 0.20);
                const r = pRw * 0.34;
                this._drawDiamond(ctx, pCx, gy, r, r, null, pPal.carving, Math.max(1.4, sz * 0.005));
            }

            // 3) CAPITELLI & MODANATURE (x: 0.52..1.00*sz, y: 0.28..0.70*sz)
            const capX = Math.round(sz * 0.52), capW = sz - capX;
            drawDarkStone(capX, midY, capW, midH, pPal.c0, pPal.c1);
            ctx.strokeStyle = 'rgba(180,176,196,0.22)';
            ctx.lineWidth = Math.max(1.5, sz * 0.006);
            ctx.strokeRect(capX + 5, midY + 5, capW - 10, midH - 10);
            ctx.fillStyle = 'rgba(10,10,16,0.46)';
            ctx.fillRect(capX + 6, midY + midH * 0.44, capW - 12, midH * 0.12);
            ctx.strokeStyle = 'rgba(165,160,180,0.24)';
            ctx.beginPath();
            ctx.moveTo(capX + 6, midY + midH * 0.44); ctx.lineTo(capX + capW - 6, midY + midH * 0.44);
            ctx.stroke();

            // 4) PIEDISTALLO & GRADINO IN BASALTO (y: 0.72..1.00*sz)
            const pedY = Math.round(sz * 0.72), pedH = sz - pedY;
            drawDarkStone(0, pedY, sz, pedH, pPal.b0, pPal.b1);
            ctx.strokeStyle = 'rgba(6,6,10,0.72)';
            ctx.lineWidth = Math.max(1.8, sz * 0.007);
            for (let b = 1; b < 8; b++) {
                const bx = (sz / 8) * b;
                ctx.beginPath(); ctx.moveTo(bx, pedY); ctx.lineTo(bx, sz); ctx.stroke();
            }
            ctx.strokeStyle = 'rgba(170,166,184,0.20)';
            ctx.lineWidth = Math.max(1.4, sz * 0.006);
            ctx.beginPath();
            ctx.moveTo(0, pedY + pedH * 0.12); ctx.lineTo(sz, pedY + pedH * 0.12);
            ctx.moveTo(0, pedY + pedH * 0.54); ctx.lineTo(sz, pedY + pedH * 0.54);
            ctx.stroke();

        } else if (kind === 'urn') {
            repX = false; repY = false; isTrueColor = true;
            // 2 ZONE UV NON SOVRAPPOSTE (allineate a SharedGeo.urnBase):
            // Top (y: 0..82%, v: 0.18..1.00): Corpo anfora in terracotta smaltata
            // Bottom (y: 84..100%, v: 0.00..0.16): Manico SX (x: 0..50%) + Manico DX (x: 50..100%)
            ctx.fillStyle = '#4a2112';
            ctx.fillRect(0, 0, sz, sz);

            const bodyH = Math.round(sz * 0.83);
            const g = ctx.createLinearGradient(0, 0, 0, bodyH);
            g.addColorStop(0.00, '#5a2b17');
            g.addColorStop(0.14, '#bd623a');
            g.addColorStop(0.32, '#d4794c');
            g.addColorStop(0.56, '#b55b34');
            g.addColorStop(0.84, '#7d3a20');
            g.addColorStop(1.00, '#4a2112');
            ctx.fillStyle = g;
            ctx.fillRect(0, 0, sz, bodyH);

            // Collare scuro con bordino dorato sul collo
            ctx.fillStyle = '#441e10';
            ctx.fillRect(0, bodyH * 0.17, sz, Math.max(3, bodyH * 0.045));
            ctx.fillStyle = '#e8ba7d';
            ctx.fillRect(0, bodyH * 0.17, sz, Math.max(1.5, bodyH * 0.012));

            // Fascia decorativa geometrica sulla pancia
            const bandY = bodyH * 0.39, bandH = bodyH * 0.17;
            ctx.fillStyle = '#472112';
            ctx.fillRect(0, bandY, sz, bandH);
            ctx.fillStyle = '#e6b272';
            ctx.fillRect(0, bandY, sz, Math.max(2, bodyH * 0.016));
            ctx.fillRect(0, bandY + bandH - Math.max(2, bodyH * 0.016), sz, Math.max(2, bodyH * 0.016));
            const teeth = 10, tw = sz / teeth;
            ctx.strokeStyle = '#f0c48a';
            ctx.lineWidth = Math.max(1.8, sz * 0.010);
            ctx.beginPath();
            for (let t = 0; t <= teeth; t++) {
                const tx = t * tw;
                ctx.moveTo(tx, bandY + bandH * 0.74);
                ctx.lineTo(tx + tw * 0.5, bandY + bandH * 0.26);
                ctx.lineTo(tx + tw, bandY + bandH * 0.74);
            }
            ctx.stroke();

            // Puntinatura ceramica morbida sul corpo
            for (let i = 0; i < 180; i++) {
                ctx.fillStyle = rand() > 0.5 ? 'rgba(35,14,6,0.16)' : 'rgba(255,224,185,0.14)';
                const dSz = Math.max(1.2, sz * 0.008);
                ctx.fillRect(rand() * sz, rand() * bodyH, dSz, dSz);
            }

            // ZONA MANICI (y: 84..100%) — terracotta brunita con fasce dorate decorative
            const hY = Math.round(sz * 0.84), hH = sz - hY;
            const hg = ctx.createLinearGradient(0, hY, 0, sz);
            hg.addColorStop(0.0, '#c2693e');
            hg.addColorStop(0.5, '#964524');
            hg.addColorStop(1.0, '#5c2814');
            ctx.fillStyle = hg;
            ctx.fillRect(0, hY, sz, hH);
            ctx.fillStyle = '#e8ba7d';
            [0.14, 0.36, 0.64, 0.86].forEach(frac => {
                ctx.fillRect(sz * frac - Math.max(2, sz * 0.008), hY, Math.max(4, sz * 0.016), hH);
            });
            ctx.strokeStyle = '#3d190b';
            ctx.lineWidth = Math.max(1.5, sz * 0.005);
            ctx.beginPath(); ctx.moveTo(sz * 0.5, hY); ctx.lineTo(sz * 0.5, sz); ctx.stroke();

        } else if (kind === 'obelisk' || kind === 'obelisk_green' || kind === 'obelisk_red' || kind === 'obelisk_blue' || kind === 'obelisk_corrupted') {
            repX = false; repY = false; isTrueColor = true;
            const oPal = kind === 'obelisk_green'
                ? { s0: '#3d4c40', s1: '#2f3d32', s2: '#232e25', s3: '#151c17', trim: 'rgba(134,239,172,0.52)', glyphFill: 'rgba(34,197,94,0.28)', glyphStroke: '#86efac' }
                : (kind === 'obelisk_red'
                    ? { s0: '#4e3735', s1: '#3d2a28', s2: '#2d1f1e', s3: '#1c1212', trim: 'rgba(253,164,132,0.52)', glyphFill: 'rgba(239,68,68,0.28)', glyphStroke: '#fca5a5' }
                    : (kind === 'obelisk_blue'
                        ? { s0: '#3b4f68', s1: '#2e4057', s2: '#212f42', s3: '#131d29', trim: 'rgba(125,211,252,0.56)', glyphFill: 'rgba(56,189,248,0.28)', glyphStroke: '#bae6fd' }
                        : (kind === 'obelisk_corrupted'
                            ? { s0: '#45355a', s1: '#352748', s2: '#261b36', s3: '#160f21', trim: 'rgba(216,180,254,0.54)', glyphFill: 'rgba(168,85,247,0.30)', glyphStroke: '#e9d5ff' }
                            : { s0: '#4c5366', s1: '#3e4454', s2: '#2e3342', s3: '#1c1f29', trim: 'rgba(186,216,255,0.44)', glyphFill: 'rgba(125,211,252,0.18)', glyphStroke: 'rgba(205,235,255,0.82)' })));
            // Monolite scolpito true-color in ardesia/basalto scuro (y: 0..10% cuspide, 10..15% collare, 15..83% fusto runico, 83..100% base)
            const bg = ctx.createLinearGradient(0, 0, 0, sz);
            bg.addColorStop(0.00, oPal.s0);
            bg.addColorStop(0.20, oPal.s1);
            bg.addColorStop(0.75, oPal.s2);
            bg.addColorStop(1.00, oPal.s3);
            ctx.fillStyle = bg;
            ctx.fillRect(0, 0, sz, sz);

            const courses = 6, ch = sz / courses;
            ctx.strokeStyle = 'rgba(10,12,20,0.62)';
            ctx.lineWidth = Math.max(1.8, sz * 0.007);
            for (let c = 0; c < courses; c++) {
                const cy = c * ch;
                const cg = ctx.createLinearGradient(0, cy, 0, cy + ch);
                cg.addColorStop(0, 'rgba(220,230,248,0.12)');
                cg.addColorStop(1, 'rgba(8,10,18,0.28)');
                ctx.fillStyle = cg;
                ctx.fillRect(0, cy, sz, ch);
                ctx.beginPath(); ctx.moveTo(0, cy); ctx.lineTo(sz, cy); ctx.stroke();
            }
            for (let i = 0; i < 80; i++) {
                const px = rand() * sz, py = rand() * sz, pr = (0.012 + rand() * 0.030) * sz;
                ctx.fillStyle = rand() > 0.48 ? 'rgba(8,10,18,0.20)' : 'rgba(210,222,245,0.09)';
                ctx.beginPath(); ctx.arc(px, py, pr, 0, Math.PI * 2); ctx.fill();
            }

            // Cuspide (0..10%) + Collare modanato (10..15%)
            ctx.fillStyle = 'rgba(200,215,245,0.12)';
            ctx.fillRect(0, 0, sz, sz * 0.10);
            ctx.fillStyle = '#1f2330';
            ctx.fillRect(0, sz * 0.10, sz, sz * 0.05);
            ctx.strokeStyle = oPal.trim;
            ctx.lineWidth = Math.max(1.5, sz * 0.006);
            ctx.beginPath(); ctx.moveTo(0, sz * 0.125); ctx.lineTo(sz, sz * 0.125); ctx.stroke();

            // Zoccolo inferiore pesante (83..100%)
            ctx.fillStyle = 'rgba(10,12,18,0.42)';
            ctx.fillRect(0, sz * 0.83, sz, sz * 0.17);
            ctx.strokeStyle = oPal.trim;
            ctx.beginPath();
            ctx.moveTo(0, sz * 0.835); ctx.lineTo(sz, sz * 0.835);
            ctx.moveTo(0, sz * 0.92); ctx.lineTo(sz, sz * 0.92);
            ctx.stroke();

            // Canale centrale sul fusto con glifi runici a tema
            const cx = sz * 0.5, rw = sz * 0.19;
            const sy0 = sz * 0.16, sy1 = sz * 0.82;
            ctx.fillStyle = '#151924';
            ctx.fillRect(cx - rw * 0.5, sy0, rw, sy1 - sy0);
            ctx.strokeStyle = oPal.trim;
            ctx.lineWidth = Math.max(1.4, sz * 0.005);
            ctx.strokeRect(cx - rw * 0.5, sy0, rw, sy1 - sy0);
            ctx.strokeStyle = oPal.glyphStroke;
            ctx.lineWidth = Math.max(1.8, sz * 0.008);
            for (let g = 0; g < 4; g++) {
                const gy = sy0 + (sy1 - sy0) * (0.14 + g * 0.24);
                const r = rw * 0.34;
                this._drawDiamond(ctx, cx, gy, r, r, oPal.glyphFill, oPal.glyphStroke, Math.max(1.8, sz * 0.008));
                ctx.beginPath(); ctx.moveTo(cx, gy - r * 0.45); ctx.lineTo(cx, gy + r * 0.45); ctx.stroke();
            }

        } else if (kind === 'totem_red' || kind === 'totem_blue' || kind === 'totem_green' || kind === 'totem_chroma') {
            repX = false; repY = false; isTrueColor = true;
            const hSz = Math.round(sz * 0.5);
            const tPal = kind === 'totem_chroma'
                ? {
                    bg: '#161129',
                    shaft0: '#4c387a', shaft1: '#1d1536', band: '#3a2a66', bandHi: '#facc15',
                    crest0: '#5b4191', crest1: '#231742', rimGlow: '#38bdf8',
                    ped0: '#352757', ped1: '#140e24',
                    acc0: '#7c53b8', acc1: '#261845', rune: '#fef08a', runeGlow: 'rgba(192,132,252,0.34)'
                }
                : (kind === 'totem_red'
                    ? {
                        bg: '#241412',
                        shaft0: '#4a2923', shaft1: '#231311', band: '#3a221d', bandHi: '#f97316',
                        crest0: '#5a2e22', crest1: '#2a1510', rimGlow: '#fb923c',
                        ped0: '#352524', ped1: '#181010',
                        acc0: '#6e2e1e', acc1: '#24110e', rune: '#ffaa44', runeGlow: 'rgba(255,95,25,0.28)'
                    }
                    : (kind === 'totem_blue'
                        ? {
                            bg: '#111d2d',
                            shaft0: '#355473', shaft1: '#16283c', band: '#284560', bandHi: '#7dd3fc',
                            crest0: '#3f688a', crest1: '#1a3248', rimGlow: '#38bdf8',
                            ped0: '#273c52', ped1: '#101b28',
                            acc0: '#4da6d6', acc1: '#1d4f73', rune: '#bae6fd', runeGlow: 'rgba(56,189,248,0.28)'
                        }
                        : {
                            bg: '#132116',
                            shaft0: '#43633c', shaft1: '#1d2f1a', band: '#34522f', bandHi: '#86efac',
                            crest0: '#4d7344', crest1: '#21381d', rimGlow: '#4ade80',
                            ped0: '#374832', ped1: '#172214',
                            acc0: '#548544', acc1: '#26441e', rune: '#bbf7d0', runeGlow: 'rgba(74,222,128,0.28)'
                        }));

            ctx.fillStyle = tPal.bg;
            ctx.fillRect(0, 0, sz, sz);

            const paintStoneBlock = (x, y, w, h, cTop, cBot) => {
                const g = ctx.createLinearGradient(x, y, x, y + h);
                g.addColorStop(0, cTop); g.addColorStop(1, cBot);
                ctx.fillStyle = g;
                ctx.fillRect(x, y, w, h);
                for (let i = 0; i < 42; i++) {
                    const px = x + rand() * w, py = y + rand() * h, pr = (0.012 + rand() * 0.025) * h;
                    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.24)';
                    ctx.beginPath(); ctx.arc(px, py, pr, 0, Math.PI * 2); ctx.fill();
                }
            };

            // Q1 TOP-LEFT (v: 0.50..1.00, canvas y: 0..hSz): FUSTO TOTEM + BANDE & RUNE
            paintStoneBlock(0, 0, hSz, hSz, tPal.shaft0, tPal.shaft1);
            ctx.fillStyle = tPal.band;
            ctx.fillRect(0, hSz * 0.04, hSz, hSz * 0.22);
            ctx.strokeStyle = tPal.bandHi;
            ctx.lineWidth = Math.max(1.5, sz * 0.005);
            ctx.strokeRect(4, hSz * 0.05, hSz - 8, hSz * 0.20);
            const rCx = hSz * 0.5, rW = hSz * 0.16;
            ctx.fillStyle = 'rgba(10,12,18,0.52)';
            ctx.fillRect(rCx - rW * 0.5, hSz * 0.30, rW, hSz * 0.64);
            for (let g = 0; g < 3; g++) {
                const gy = hSz * (0.42 + g * 0.20);
                this._drawDiamond(ctx, rCx, gy, rW * 0.42, rW * 0.52, tPal.runeGlow, tPal.rune, Math.max(1.6, sz * 0.006));
            }
            ctx.strokeStyle = 'rgba(0,0,0,0.45)';
            ctx.lineWidth = Math.max(1.5, sz * 0.005);
            for (let s = 1; s < 6; s++) {
                const sx = (hSz / 6) * s;
                ctx.beginPath(); ctx.moveTo(sx, hSz * 0.28); ctx.lineTo(sx, hSz); ctx.stroke();
            }

            // Q2 TOP-RIGHT (v: 0.50..1.00, canvas y: 0..hSz): CORONA / BRACIERE / ANELLI
            paintStoneBlock(hSz, 0, hSz, hSz, tPal.crest0, tPal.crest1);
            ctx.fillStyle = tPal.rimGlow;
            ctx.globalAlpha = 0.28;
            ctx.fillRect(hSz, hSz * 0.04, hSz, hSz * 0.36);
            ctx.globalAlpha = 1.0;
            this._drawRivetedPlates(ctx, { x: hSz, y: 0, w: hSz, h: hSz }, 'rgba(255,255,255,0.12)', 'rgba(0,0,0,0.28)', 'rgba(0,0,0,0.48)', tPal.bandHi, 2, 4, sz);

            // Q3 BOTTOM-LEFT (v: 0.00..0.50, canvas y: hSz..sz): PIEDISTALLO SCOLPITO
            paintStoneBlock(0, hSz, hSz, hSz, tPal.ped0, tPal.ped1);
            ctx.strokeStyle = tPal.rimGlow;
            ctx.lineWidth = Math.max(2, sz * 0.006);
            ctx.strokeRect(4, hSz + hSz * 0.48, hSz - 8, hSz * 0.06);
            for (let b = 1; b < 4; b++) {
                const bx = (hSz / 4) * b;
                ctx.strokeStyle = 'rgba(0,0,0,0.52)';
                ctx.beginPath(); ctx.moveTo(bx, hSz); ctx.lineTo(bx, sz); ctx.stroke();
            }

            // Q4 BOTTOM-RIGHT (v: 0.00..0.50, canvas y: hSz..sz): FREGI ELEMENTALI & NUCLEO
            paintStoneBlock(hSz, hSz, hSz, hSz, tPal.acc0, tPal.acc1);
            const gCore = ctx.createRadialGradient(hSz * 1.5, hSz * 1.5, sz * 0.02, hSz * 1.5, hSz * 1.5, hSz * 0.45);
            gCore.addColorStop(0, '#ffffff');
            gCore.addColorStop(0.35, tPal.bandHi);
            gCore.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = gCore;
            ctx.fillRect(hSz, hSz, hSz, hSz);
            ctx.strokeStyle = tPal.rune;
            ctx.lineWidth = Math.max(1.5, sz * 0.005);
            for (let p = 0; p < 4; p++) {
                const qx = hSz + (p % 2) * (hSz * 0.5) + hSz * 0.25;
                const qy = hSz + Math.floor(p / 2) * (hSz * 0.5) + hSz * 0.25;
                this._drawDiamond(ctx, qx, qy, hSz * 0.14, hSz * 0.18, tPal.runeGlow, tPal.rune, Math.max(1.4, sz * 0.004));
            }
            if (kind === 'totem_chroma') {
                // Riflessi prismatici tricolore (Fuoco / Gelo / Natura) sulle 3 ali cristalline e sull'altare
                const prismCols = ['rgba(248,113,113,0.42)', 'rgba(56,189,248,0.42)', 'rgba(74,222,128,0.42)'];
                for (let i = 0; i < 3; i++) {
                    const ax = hSz + Math.round(hSz * (0.04 + i * 0.31));
                    const aw = Math.round(hSz * 0.27);
                    const pg = ctx.createLinearGradient(ax, hSz, ax, sz);
                    pg.addColorStop(0, prismCols[i]);
                    pg.addColorStop(1, 'rgba(250,204,21,0.16)');
                    ctx.fillStyle = pg;
                    ctx.fillRect(ax, hSz + 4, aw, hSz - 8);
                }
                const iris = ctx.createLinearGradient(0, 0, hSz, hSz);
                iris.addColorStop(0, 'rgba(248,113,113,0.18)');
                iris.addColorStop(0.5, 'rgba(56,189,248,0.18)');
                iris.addColorStop(1, 'rgba(74,222,128,0.18)');
                ctx.fillStyle = iris;
                ctx.fillRect(0, 0, hSz, hSz);
            }

        } else if (kind === 'essence_pod_forest' || kind === 'essence_pod_lava' || kind === 'essence_pod_ice') {
            repX = false; repY = false; isTrueColor = true;
            const hSz = Math.round(sz * 0.5);
            if (kind === 'essence_pod_forest') {
                ctx.fillStyle = '#1b2b18';
                ctx.fillRect(0, 0, sz, sz);
                // Q1 TOP-LEFT: Radici / Corteccia legno
                this._drawWoodGrain(ctx, { x: 0, y: 0, w: hSz, h: hSz }, '#6e4729', '#4f311b', '#2e1b0e', 'rgba(34,74,30,0.45)', rand, 0, sz);
                for (let i = 0; i < 24; i++) {
                    ctx.fillStyle = rand() > 0.4 ? 'rgba(74,222,128,0.18)' : 'rgba(20,40,18,0.30)';
                    ctx.beginPath();
                    ctx.arc(rand() * hSz, rand() * hSz, (0.018 + rand() * 0.03) * hSz, 0, Math.PI * 2);
                    ctx.fill();
                }
                // Q2 TOP-RIGHT: Bozzolo Essenza smeraldo luminescente
                const gPod = ctx.createRadialGradient(hSz * 1.5, hSz * 0.5, hSz * 0.04, hSz * 1.5, hSz * 0.5, hSz * 0.56);
                gPod.addColorStop(0, '#dcfce7');
                gPod.addColorStop(0.38, '#4ade80');
                gPod.addColorStop(0.78, '#16a34a');
                gPod.addColorStop(1, '#14532d');
                ctx.fillStyle = gPod;
                ctx.fillRect(hSz, 0, hSz, hSz);
                this._drawCracks(ctx, { x: hSz + 8, y: 8, w: hSz - 16, h: hSz - 16 }, 'rgba(220,252,231,0.62)', 'rgba(5,46,22,0.38)', 7, 1.8, rand, sz);
                // Q3 BOTTOM-LEFT: Base muschiosa
                const gMoss = ctx.createLinearGradient(0, hSz, 0, sz);
                gMoss.addColorStop(0, '#365e2d');
                gMoss.addColorStop(1, '#192e17');
                ctx.fillStyle = gMoss;
                ctx.fillRect(0, hSz, hSz, hSz);
                for (let i = 0; i < 48; i++) {
                    ctx.fillStyle = rand() > 0.5 ? 'rgba(134,239,172,0.20)' : 'rgba(12,24,10,0.34)';
                    ctx.beginPath();
                    ctx.arc(rand() * hSz, hSz + rand() * hSz, (0.02 + rand() * 0.04) * hSz, 0, Math.PI * 2);
                    ctx.fill();
                }
                // Q4 BOTTOM-RIGHT: 3 Indicatori fluttuanti verdi
                const gPip = ctx.createLinearGradient(hSz, hSz, hSz, sz);
                gPip.addColorStop(0, '#bbf7d0');
                gPip.addColorStop(0.5, '#4ade80');
                gPip.addColorStop(1, '#15803d');
                ctx.fillStyle = gPip;
                ctx.fillRect(hSz, hSz, hSz, hSz);
            } else if (kind === 'essence_pod_lava') {
                ctx.fillStyle = '#1f0e0b';
                ctx.fillRect(0, 0, sz, sz);
                // Q1 TOP-LEFT: Cupola Magma incandescente
                const gMag = ctx.createRadialGradient(hSz * 0.5, hSz * 0.5, hSz * 0.05, hSz * 0.5, hSz * 0.5, hSz * 0.58);
                gMag.addColorStop(0, '#fef08a');
                gMag.addColorStop(0.32, '#ff7a1a');
                gMag.addColorStop(0.72, '#dc2626');
                gMag.addColorStop(1, '#450a0a');
                ctx.fillStyle = gMag;
                ctx.fillRect(0, 0, hSz, hSz);
                this._drawCracks(ctx, { x: 8, y: 8, w: hSz - 16, h: hSz - 16 }, 'rgba(254,249,195,0.72)', 'rgba(69,10,10,0.55)', 9, 2.0, rand, sz);
                // Q2 TOP-RIGHT: Bolle di magma
                const gBub = ctx.createRadialGradient(hSz * 1.5, hSz * 0.5, hSz * 0.04, hSz * 1.5, hSz * 0.5, hSz * 0.54);
                gBub.addColorStop(0, '#fffbeb');
                gBub.addColorStop(0.45, '#fb923c');
                gBub.addColorStop(1, '#ea580c');
                ctx.fillStyle = gBub;
                ctx.fillRect(hSz, 0, hSz, hSz);
                // Q3 BOTTOM-LEFT: Crosta basaltica scura con fessure laviche
                const gCr = ctx.createLinearGradient(0, hSz, 0, sz);
                gCr.addColorStop(0, '#3d2420');
                gCr.addColorStop(1, '#180d0b');
                ctx.fillStyle = gCr;
                ctx.fillRect(0, hSz, hSz, hSz);
                for (let i = 0; i < 42; i++) {
                    ctx.fillStyle = rand() > 0.45 ? 'rgba(0,0,0,0.34)' : 'rgba(255,120,40,0.16)';
                    ctx.beginPath();
                    ctx.arc(rand() * hSz, hSz + rand() * hSz, (0.018 + rand() * 0.036) * hSz, 0, Math.PI * 2);
                    ctx.fill();
                }
                this._drawCracks(ctx, { x: 8, y: hSz + 8, w: hSz - 16, h: hSz - 16 }, 'rgba(255,95,25,0.70)', 'rgba(0,0,0,0.50)', 8, 1.8, rand, sz);
                // Q4 BOTTOM-RIGHT: 3 Indicatori fluttuanti magma
                const gPip = ctx.createLinearGradient(hSz, hSz, hSz, sz);
                gPip.addColorStop(0, '#fed7aa');
                gPip.addColorStop(0.5, '#ff7a33');
                gPip.addColorStop(1, '#c2410c');
                ctx.fillStyle = gPip;
                ctx.fillRect(hSz, hSz, hSz, hSz);
            } else {
                ctx.fillStyle = '#0f1c2e';
                ctx.fillRect(0, 0, sz, sz);
                // Q1 TOP-LEFT: Guglia cristallo glaciale centrale
                const gSp = ctx.createLinearGradient(0, 0, 0, hSz);
                gSp.addColorStop(0, '#f0f9ff');
                gSp.addColorStop(0.42, '#7dd3fc');
                gSp.addColorStop(0.82, '#0284c7');
                gSp.addColorStop(1, '#0c4a6e');
                ctx.fillStyle = gSp;
                ctx.fillRect(0, 0, hSz, hSz);
                this._drawCracks(ctx, { x: 8, y: 8, w: hSz - 16, h: hSz - 16 }, 'rgba(255,255,255,0.72)', 'rgba(12,74,110,0.35)', 8, 1.6, rand, sz);
                // Q2 TOP-RIGHT: 4 Schegge laterali scure brinate (non emissive, coerenti col terreno)
                const gSh = ctx.createLinearGradient(hSz, 0, hSz, hSz);
                gSh.addColorStop(0, '#5a7ea0');
                gSh.addColorStop(0.5, '#2b4764');
                gSh.addColorStop(1, '#162638');
                ctx.fillStyle = gSh;
                ctx.fillRect(hSz, 0, hSz, hSz);
                this._drawCracks(ctx, { x: hSz + 8, y: 8, w: hSz - 16, h: hSz - 16 }, 'rgba(148,186,216,0.48)', 'rgba(10,20,34,0.45)', 7, 1.5, rand, sz);
                // Q3 BOTTOM-LEFT: Base ardesia scura gelata
                const gBs = ctx.createLinearGradient(0, hSz, 0, sz);
                gBs.addColorStop(0, '#334155');
                gBs.addColorStop(1, '#111827');
                ctx.fillStyle = gBs;
                ctx.fillRect(0, hSz, hSz, hSz);
                for (let i = 0; i < 42; i++) {
                    ctx.fillStyle = rand() > 0.5 ? 'rgba(186,230,253,0.18)' : 'rgba(0,0,0,0.32)';
                    ctx.beginPath();
                    ctx.arc(rand() * hSz, hSz + rand() * hSz, (0.016 + rand() * 0.032) * hSz, 0, Math.PI * 2);
                    ctx.fill();
                }
                this._drawCracks(ctx, { x: 8, y: hSz + 8, w: hSz - 16, h: hSz - 16 }, 'rgba(125,211,252,0.52)', 'rgba(0,0,0,0.45)', 6, 1.5, rand, sz);
                // Q4 BOTTOM-RIGHT: 3 Indicatori fluttuanti ghiaccio
                const gPip = ctx.createLinearGradient(hSz, hSz, hSz, sz);
                gPip.addColorStop(0, '#e0f2fe');
                gPip.addColorStop(0.5, '#38bdf8');
                gPip.addColorStop(1, '#0284c7');
                ctx.fillStyle = gPip;
                ctx.fillRect(hSz, hSz, hSz, hSz);
            }

        } else if (kind === 'env_forest' || kind === 'env_lava' || kind === 'env_ice') {
            repX = false; repY = false; isTrueColor = true;
            const ePal = kind === 'env_lava'
                ? { c0: '#3c2924', c1: '#1d1210', vein: 'rgba(184,62,22,0.52)', speck: 'rgba(160,72,38,0.18)' }
                : (kind === 'env_ice'
                    ? { c0: '#496b8c', c1: '#1e334a', vein: 'rgba(144,182,212,0.48)', speck: 'rgba(176,208,232,0.20)' }
                    : { c0: '#555d43', c1: '#2d3323', vein: 'rgba(78,112,50,0.46)', speck: 'rgba(116,136,88,0.20)' });
            const bg = ctx.createLinearGradient(0, 0, 0, sz);
            bg.addColorStop(0, ePal.c0);
            bg.addColorStop(1, ePal.c1);
            ctx.fillStyle = bg;
            ctx.fillRect(0, 0, sz, sz);
            for (let i = 0; i < 95; i++) {
                const px = rand() * sz, py = rand() * sz, pr = (0.015 + rand() * 0.042) * sz;
                ctx.fillStyle = rand() > 0.45 ? 'rgba(0,0,0,0.18)' : ePal.speck;
                ctx.beginPath(); ctx.arc(px, py, pr, 0, Math.PI * 2); ctx.fill();
            }
            this._drawCracks(ctx, { x: 8, y: 8, w: sz - 16, h: sz - 16 }, ePal.vein, 'rgba(0,0,0,0.36)', 10, 1.8, rand, sz);

        } else if (kind === 'pet_skull') {
            repX = false; repY = false; isTrueColor = true;
            const g = ctx.createLinearGradient(0, 0, 0, sz);
            g.addColorStop(0, '#f8fafc');
            g.addColorStop(0.55, '#cbd5e1');
            g.addColorStop(1, '#64748b');
            ctx.fillStyle = g;
            ctx.fillRect(0, 0, sz, sz);
            ctx.strokeStyle = 'rgba(30,41,59,0.35)';
            ctx.lineWidth = Math.max(1.5, sz * 0.005);
            this._drawCracks(ctx, { x: 8, y: 8, w: sz - 16, h: sz - 16 }, 'rgba(244,63,94,0.35)', 'rgba(15,23,42,0.45)', 7, 1.5, rand, sz);
            // Occhi (Q4) rosso acceso
            ctx.fillStyle = '#ff1e3c';
            ctx.fillRect(sz * 0.50, sz * 0.50, sz * 0.50, sz * 0.50);

        } else if (kind === 'pet_wisp') {
            repX = false; repY = false; isTrueColor = true;
            const rg = ctx.createRadialGradient(sz * 0.5, sz * 0.25, sz * 0.03, sz * 0.5, sz * 0.25, sz * 0.55);
            rg.addColorStop(0, '#ffffff');
            rg.addColorStop(0.4, '#67e8f9');
            rg.addColorStop(1, '#0284c7');
            ctx.fillStyle = rg;
            ctx.fillRect(0, 0, sz, sz);
            ctx.fillStyle = '#0ea5e9';
            ctx.fillRect(0, sz * 0.52, sz * 0.48, sz * 0.48);
            ctx.fillStyle = '#e0f2fe';
            ctx.fillRect(sz * 0.52, sz * 0.52, sz * 0.48, sz * 0.48);

        } else if (kind === 'pet_box') {
            return this.getUtility('arcane_cube');

        } else if (kind === 'pet_grimoire') {
            repX = false; repY = false; isTrueColor = true;
            const hSz = Math.round(sz * 0.5);
            // Copertina viola + cornice oro (Top-Left + Bottom)
            ctx.fillStyle = '#581c87';
            ctx.fillRect(0, 0, sz, sz);
            const m = Math.round(hSz * 0.12);
            ctx.strokeStyle = '#facc15';
            ctx.lineWidth = Math.max(2, hSz * 0.045);
            ctx.strokeRect(m, m, hSz - m * 2, hSz - m * 2);
            this._drawDiamond(ctx, hSz * 0.5, hSz * 0.5, hSz * 0.15, hSz * 0.22, 'rgba(250,204,21,0.18)', '#facc15', Math.max(2, hSz * 0.04));
            // Pagine pergamena (Top-Right)
            ctx.fillStyle = '#fef3c7';
            ctx.fillRect(hSz, 0, hSz, hSz);
            ctx.strokeStyle = 'rgba(120,53,15,0.28)';
            ctx.lineWidth = Math.max(1.2, sz * 0.004);
            for (let l = 1; l < 7; l++) {
                const ly = (hSz / 7) * l;
                ctx.beginPath(); ctx.moveTo(hSz + 16, ly); ctx.lineTo(sz - 16, ly); ctx.stroke();
            }
            // Anello d'oro (Bottom)
            ctx.fillStyle = '#facc15';
            ctx.fillRect(0, hSz, sz, hSz);

        } else if (kind === 'dark_iron') {
            ctx.fillStyle = '#dadde4';
            ctx.fillRect(0, 0, sz, sz);
            for (let i = 0; i < 65; i++) {
                const cx = rand() * sz, cy = rand() * sz, r = 8 + rand() * 14;
                const rg = ctx.createRadialGradient(cx, cy, 1, cx, cy, r);
                rg.addColorStop(0, rand() > 0.45 ? 'rgba(18,22,32,0.20)' : 'rgba(255,255,255,0.20)');
                rg.addColorStop(1, 'rgba(255,255,255,0)');
                ctx.fillStyle = rg;
                ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
            }
            ctx.strokeStyle = 'rgba(255,255,255,0.16)';
            ctx.lineWidth = 1;
            for (let i = 0; i < 40; i++) {
                const x = rand() * sz, y = rand() * sz;
                ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 12 + rand() * 14, y + (rand() - 0.5) * 4); ctx.stroke();
            }
        } else if (kind === 'rune_steel') {
            ctx.fillStyle = '#e6ecf2';
            ctx.fillRect(0, 0, sz, sz);
            this._drawRivetedPlates(ctx, { x: 0, y: 0, w: sz, h: sz }, 'rgba(255,255,255,0.24)', 'rgba(18,28,44,0.24)', 'rgba(16,26,42,0.45)', 'rgba(140,215,255,0.52)', 2, 2, sz);
        } else if (kind === 'wood_club') {
            this._drawWoodGrain(ctx, { x: 0, y: 0, w: sz, h: sz }, '#e4ccb6', '#cfa987', '#9e7552', 'rgba(32,36,44,0.72)', rand, 0, sz);
        } else if (kind === 'bark') {
            ctx.fillStyle = '#9c9184';
            ctx.fillRect(0, 0, sz, sz);
            for (let i = 0; i < 42; i++) {
                const bx = rand() * sz, by = rand() * sz;
                const bw = 4 + rand() * 8, bh = 18 + rand() * 34;
                ctx.fillStyle = rand() > 0.38 ? 'rgba(38,30,22,0.44)' : 'rgba(218,208,194,0.30)';
                for (let oy = -1; oy <= 1; oy++) ctx.fillRect(bx, by + oy * sz, bw, bh);
            }
            ctx.strokeStyle = 'rgba(26,20,14,0.52)';
            ctx.lineWidth = 1.6;
            for (let i = 0; i < 24; i++) {
                const x = rand() * sz;
                ctx.beginPath();
                ctx.moveTo(x, 0);
                ctx.bezierCurveTo(x + (rand() - 0.5) * 10, sz * 0.33, x + (rand() - 0.5) * 10, sz * 0.66, x, sz);
                ctx.stroke();
            }
        } else if (kind === 'coin') {
            repX = false; repY = false;
            const c = sz * 0.5;
            const rg = ctx.createRadialGradient(c * 0.8, c * 0.72, sz * 0.04, c, c, c);
            rg.addColorStop(0.0, '#fff4a8');
            rg.addColorStop(0.55, '#f6c324');
            rg.addColorStop(0.88, '#c98810');
            rg.addColorStop(1.0, '#784604');
            ctx.fillStyle = rg;
            ctx.fillRect(0, 0, sz, sz);
            ctx.strokeStyle = '#6e3d05';
            ctx.lineWidth = sz * 0.045;
            ctx.beginPath(); ctx.arc(c, c, sz * 0.43, 0, Math.PI * 2); ctx.stroke();
            ctx.strokeStyle = '#fff1a6';
            ctx.lineWidth = sz * 0.018;
            ctx.beginPath(); ctx.arc(c, c, sz * 0.38, 0, Math.PI * 2); ctx.stroke();
            ctx.fillStyle = '#6c3904';
            ctx.beginPath(); ctx.moveTo(c - sz * 0.16, c - sz * 0.08); ctx.lineTo(c - sz * 0.25, c - sz * 0.28); ctx.lineTo(c - sz * 0.08, c - sz * 0.16); ctx.closePath(); ctx.fill();
            ctx.beginPath(); ctx.moveTo(c + sz * 0.16, c - sz * 0.08); ctx.lineTo(c + sz * 0.25, c - sz * 0.28); ctx.lineTo(c + sz * 0.08, c - sz * 0.16); ctx.closePath(); ctx.fill();
            ctx.beginPath(); ctx.moveTo(c - sz * 0.18, c - sz * 0.02); ctx.lineTo(c - sz * 0.05, c + sz * 0.04); ctx.lineTo(c - sz * 0.14, c + sz * 0.08); ctx.closePath(); ctx.fill();
            ctx.beginPath(); ctx.moveTo(c + sz * 0.18, c - sz * 0.02); ctx.lineTo(c + sz * 0.05, c + sz * 0.04); ctx.lineTo(c + sz * 0.14, c + sz * 0.08); ctx.closePath(); ctx.fill();
            ctx.strokeStyle = '#6c3904';
            ctx.lineWidth = sz * 0.036;
            ctx.lineCap = 'round';
            ctx.beginPath(); ctx.arc(c, c + sz * 0.06, sz * 0.16, 0.24, Math.PI - 0.24); ctx.stroke();
        } else if (kind === 'arcane_cube') {
            repX = false; repY = false;
            ctx.fillStyle = '#1b263b';
            ctx.fillRect(0, 0, sz, sz);
            const m = Math.round(sz * 0.11);
            ctx.strokeStyle = '#64748b';
            ctx.lineWidth = Math.max(2, sz * 0.055);
            ctx.strokeRect(m * 0.5, m * 0.5, sz - m, sz - m);
            ctx.strokeStyle = '#38bdf8';
            ctx.lineWidth = Math.max(1.5, sz * 0.024);
            ctx.strokeRect(m * 1.45, m * 1.45, sz - m * 2.9, sz - m * 2.9);
            const c = sz * 0.5, r = sz * 0.21;
            this._drawDiamond(ctx, c, c, r, r, null, '#38bdf8', Math.max(1.5, sz * 0.024));
            ctx.fillStyle = '#bae6fd';
            ctx.beginPath(); ctx.arc(c, c, sz * 0.05, 0, Math.PI * 2); ctx.fill();
        } else if (kind === 'grimoire') {
            repX = false; repY = false;
            ctx.fillStyle = '#581c87';
            ctx.fillRect(0, 0, sz, sz);
            const m = Math.round(sz * 0.10);
            ctx.strokeStyle = '#facc15';
            ctx.lineWidth = Math.max(2, sz * 0.045);
            ctx.strokeRect(m, m, sz - m * 2, sz - m * 2);
            const c = sz * 0.5, r = sz * 0.20;
            ctx.beginPath(); ctx.arc(c, c, r, 0, Math.PI * 2); ctx.stroke();
            this._drawDiamond(ctx, c, c, r * 0.7, r, null, '#facc15', Math.max(2, sz * 0.045));
        }

        const tex = this._finalizeTex(canvas, repX, repY, isTrueColor);
        this._utilCache[cacheKey] = tex;
        return tex;
    }
};

const CUSTOM_MODEL_TEX_CACHE = {};
function getCustomModelTexture(kind, key) {
    if (!kind || !key) return null;
    if (typeof window === 'undefined' || window.USE_EXTERNAL_MODEL_TEXTURES === false) return null;
    const reg = window.CUSTOM_MODEL_TEXTURES && window.CUSTOM_MODEL_TEXTURES[kind];
    const dataUri = reg && reg[key];
    if (!dataUri || typeof dataUri !== 'string') return null;
    const cacheKey = kind + ':' + key;
    if (CUSTOM_MODEL_TEX_CACHE[cacheKey] && CUSTOM_MODEL_TEX_CACHE[cacheKey]._srcUri === dataUri) {
        return CUSTOM_MODEL_TEX_CACHE[cacheKey];
    }
    const mob = (typeof isTouchDevice !== 'undefined' && isTouchDevice);
    const tex = new THREE.Texture();
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.repeat.set(1, 1);
    tex.encoding = THREE.sRGBEncoding;
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.anisotropy = mob ? 4 : 8;
    tex._isCustomAtlas = true;
    tex._isExternalImg = true;
    tex._srcUri = dataUri;
    const img = new Image();
    img.onload = () => {
        tex.image = img;
        tex.needsUpdate = true;
    };
    img.src = dataUri;
    if (img.complete && img.naturalWidth > 0) {
        tex.image = img;
        tex.needsUpdate = true;
    }
    if (CUSTOM_MODEL_TEX_CACHE[cacheKey] && CUSTOM_MODEL_TEX_CACHE[cacheKey] !== tex && CUSTOM_MODEL_TEX_CACHE[cacheKey].dispose) {
        CUSTOM_MODEL_TEX_CACHE[cacheKey].dispose();
    }
    CUSTOM_MODEL_TEX_CACHE[cacheKey] = tex;
    return tex;
}

function getPropTexture(propId) {
    if (!propId) return CHAR_GRUNGE_TEX;
    const customAtlas = getCustomModelTexture('props', propId);
    if (customAtlas) return customAtlas;
    const useExtModelTex = (typeof window !== 'undefined' && window.USE_EXTERNAL_MODEL_TEXTURES === true);
    if (useExtModelTex && typeof Preloader !== 'undefined' && Preloader.textures) {
        const pre = Preloader.textures['prop_' + propId] || Preloader.textures[propId];
        if (pre && pre._isExternalImg) return pre;
    }
    const underIdx = propId.indexOf('_');
    if (underIdx > 0) {
        const baseId = propId.slice(0, underIdx);
        const baseCustom = getCustomModelTexture('props', baseId);
        if (baseCustom) return baseCustom;
        if (useExtModelTex && typeof Preloader !== 'undefined' && Preloader.textures) {
            const basePre = Preloader.textures['prop_' + baseId] || Preloader.textures[baseId];
            if (basePre && basePre._isExternalImg) return basePre;
        }
        if (typeof ModelTextureFactory !== 'undefined') {
            if (propId.startsWith('totem_') || propId.startsWith('obelisk_') || propId.startsWith('portal_') || propId.startsWith('env_') || propId.startsWith('pet_') || propId.startsWith('essence_pod_')) {
                return ModelTextureFactory.getUtility(propId);
            }
            return ModelTextureFactory.getUtility(baseId);
        }
    }
    if (typeof ModelTextureFactory !== 'undefined') {
        return ModelTextureFactory.getUtility(propId);
    }
    return CHAR_GRUNGE_TEX;
}

function getObeliskTexture(obeliskType) {
    if (obeliskType === 'green' || obeliskType === 'red' || obeliskType === 'blue' || obeliskType === 'corrupted') {
        return getPropTexture('obelisk_' + obeliskType);
    }
    return getPropTexture('obelisk');
}

function getPortalTexture(themeIdx) {
    const key = themeIdx === 2 ? 'portal_ice' : (themeIdx === 1 ? 'portal_lava' : 'portal_forest');
    return getPropTexture(key);
}

const BIOME_DECAL_ATLAS_CACHE = {};
const BIOME_FOLIAGE_ATLAS_CACHE = {};

function _makeSeededRand(seed) {
    let s = (seed >>> 0) || 1;
    return () => {
        s = (s + 0x6D2B79F5) | 0;
        let t = Math.imul(s ^ (s >>> 15), 1 | s);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

function _finalizeAtlasTex(canvas) {
    const tex = new THREE.CanvasTexture(canvas);
    tex.encoding = THREE.sRGBEncoding;
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.anisotropy = (typeof isTouchDevice !== 'undefined' && isTouchDevice) ? 2 : 4;
    tex.needsUpdate = true;
    return tex;
}

function getBiomeDecalAtlas(themeIdx) {
    const tIdx = (themeIdx === 1 || themeIdx === 2) ? themeIdx : 0;
    if (BIOME_DECAL_ATLAS_CACHE[tIdx]) return BIOME_DECAL_ATLAS_CACHE[tIdx];

    const size = 512;
    const cell = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, size, size);

    const drawLeaf = (cx, cy, len, wid, ang, col, veinCol) => {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(ang);
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(-len * 0.5, 0);
        ctx.quadraticCurveTo(0, -wid, len * 0.5, 0);
        ctx.quadraticCurveTo(0, wid, -len * 0.5, 0);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = veinCol;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(-len * 0.42, 0);
        ctx.lineTo(len * 0.40, 0);
        ctx.stroke();
        ctx.restore();
    };

    const drawSoftBlob = (cx, cy, rad, c0, c1) => {
        const g = ctx.createRadialGradient(cx, cy, rad * 0.12, cx, cy, rad);
        g.addColorStop(0, c0);
        g.addColorStop(0.62, c1);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cx, cy, rad, 0, Math.PI * 2);
        ctx.fill();
    };

    const drawMultiPatch = (cx, cy, lobes, cInner, cMid) => {
        for (let i = 0; i < lobes.length; i++) {
            const [ox, oy, rad] = lobes[i];
            drawSoftBlob(cx + ox, cy + oy, rad, cInner, cMid);
        }
    };

    const cells = [[0, 0], [cell, 0], [0, cell], [cell, cell]];
    for (let q = 0; q < 4; q++) {
        const ox = cells[q][0], oy = cells[q][1];
        const cx = ox + 128, cy = oy + 128;
        const rand = _makeSeededRand(1009 + tIdx * 313 + q * 97);

        ctx.save();
        ctx.beginPath();
        ctx.rect(ox + 12, oy + 12, cell - 24, cell - 24);
        ctx.clip();

        if (tIdx === 0) {
            if (q === 0) {
                // Q0: Wind-drifted woodland leaves & irregular humus wash
                drawMultiPatch(
                    cx, cy,
                    [[-20, -10, 68], [22, 8, 62], [-4, 24, 54], [14, -22, 48]],
                    'rgba(36, 52, 24, 0.34)', 'rgba(28, 40, 18, 0.12)'
                );
                const leafCols = ['#48662f', '#58763a', '#7c5c2e', '#8e6b36', '#664826'];
                for (let i = 0; i < 22; i++) {
                    const u = (i / 21) - 0.5;
                    const arcX = cx + u * 124 + (rand() - 0.5) * 28;
                    const arcY = cy + Math.sin(u * 3.1) * 32 + (rand() - 0.5) * 34;
                    const col = leafCols[Math.floor(rand() * leafCols.length)];
                    drawLeaf(arcX, arcY, 15 + rand() * 13, 4.8 + rand() * 4.2, u * 0.9 + (rand() - 0.5) * 1.6, col, 'rgba(22, 24, 14, 0.32)');
                }
            } else if (q === 1) {
                // Q1: Velvety moss & clover carpet with tiny muted blossoms
                drawMultiPatch(
                    cx, cy,
                    [[-18, -14, 72], [20, 6, 66], [-6, 22, 58], [16, -20, 48]],
                    'rgba(58, 88, 38, 0.40)', 'rgba(44, 72, 28, 0.14)'
                );
                for (let c = 0; c < 11; c++) {
                    const ang = rand() * Math.PI * 2;
                    const d = 10 + Math.pow(rand(), 0.75) * 68;
                    const lx = cx + Math.cos(ang) * d;
                    const ly = cy + Math.sin(ang) * d;
                    const rotBase = rand() * Math.PI * 2;
                    ctx.fillStyle = c % 2 === 0 ? '#4e7434' : '#618742';
                    for (let p = 0; p < 3; p++) {
                        const pa = rotBase + (Math.PI * 2 * p) / 3;
                        ctx.beginPath();
                        ctx.ellipse(lx + Math.cos(pa) * 4.2, ly + Math.sin(pa) * 4.2, 4.4, 3.2, pa, 0, Math.PI * 2);
                        ctx.fill();
                    }
                }
                for (let i = 0; i < 5; i++) {
                    const ang = rand() * Math.PI * 2;
                    const d = 14 + rand() * 54;
                    const fx = cx + Math.cos(ang) * d;
                    const fy = cy + Math.sin(ang) * d;
                    ctx.fillStyle = rand() > 0.4 ? 'rgba(214, 206, 176, 0.78)' : 'rgba(208, 180, 98, 0.78)';
                    for (let p = 0; p < 5; p++) {
                        const pa = (Math.PI * 2 * p) / 5;
                        ctx.beginPath();
                        ctx.arc(fx + Math.cos(pa) * 3.4, fy + Math.sin(pa) * 3.4, 2.4, 0, Math.PI * 2);
                        ctx.fill();
                    }
                    ctx.fillStyle = '#a87620';
                    ctx.beginPath();
                    ctx.arc(fx, fy, 1.8, 0, Math.PI * 2);
                    ctx.fill();
                }
            } else if (q === 2) {
                // Q2: Moss-nestled forest pebbles & lichen (organic cluster, no circular ring)
                drawMultiPatch(
                    cx, cy,
                    [[-22, 4, 70], [18, -10, 62], [6, 20, 52]],
                    'rgba(46, 68, 32, 0.38)', 'rgba(34, 52, 22, 0.12)'
                );
                const stones = [
                    [-22, -10, 26, 18, 0.35, '#6c7864'],
                    [20, 8, 22, 15, -0.42, '#5a6654'],
                    [-4, 24, 17, 12, 0.85, '#6c7864'],
                    [14, -22, 15, 11, -0.20, '#5a6654'],
                    [-30, 18, 12, 9, 0.15, '#6c7864']
                ];
                for (const [sx, sy, rx, ry, rot, fillCol] of stones) {
                    const px = cx + sx, py = cy + sy;
                    drawSoftBlob(px + 2, py + 3, Math.max(rx, ry) * 1.25, 'rgba(18, 24, 14, 0.38)', 'rgba(18, 24, 14, 0.08)');
                    ctx.save();
                    ctx.translate(px, py);
                    ctx.rotate(rot);
                    ctx.fillStyle = fillCol;
                    ctx.beginPath();
                    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.fillStyle = 'rgba(148, 162, 136, 0.35)';
                    ctx.beginPath();
                    ctx.ellipse(-rx * 0.22, -ry * 0.24, rx * 0.56, ry * 0.44, 0, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.restore();
                    drawSoftBlob(px - rx * 0.4, py + ry * 0.4, rx * 0.72, 'rgba(64, 96, 42, 0.42)', 'rgba(48, 76, 30, 0.10)');
                }
            } else {
                // Q3: Undergrowth loam & scattered non-intersecting pine-needle litter (zero 'X' spokes)
                drawMultiPatch(
                    cx, cy,
                    [[-20, -8, 66], [20, 12, 60], [-8, 22, 52], [18, -22, 46]],
                    'rgba(42, 54, 28, 0.36)', 'rgba(30, 40, 20, 0.10)'
                );
                const twigs = [
                    [62, 74, 98, 92, '#4a3524', 3.4],
                    [156, 66, 184, 88, '#5a412d', 2.8],
                    [80, 148, 114, 162, '#4a3524', 3.2],
                    [142, 136, 174, 122, '#5a412d', 2.6],
                    [58, 114, 82, 126, '#4a3524', 2.4],
                    [164, 172, 192, 158, '#5a412d', 2.6]
                ];
                ctx.lineCap = 'round';
                for (const [x0, y0, x1, y1, col, lw] of twigs) {
                    const mx = (x0 + x1) * 0.5 + (rand() - 0.5) * 6;
                    const my = (y0 + y1) * 0.5 + (rand() - 0.5) * 6;
                    ctx.strokeStyle = col;
                    ctx.lineWidth = lw;
                    ctx.beginPath();
                    ctx.moveTo(ox + x0, oy + y0);
                    ctx.quadraticCurveTo(ox + mx, oy + my, ox + x1, oy + y1);
                    ctx.stroke();
                }
                for (let i = 0; i < 10; i++) {
                    const lx = cx + (rand() - 0.5) * 138;
                    const ly = cy + (rand() - 0.5) * 138;
                    drawLeaf(lx, ly, 12 + rand() * 8, 3.6 + rand() * 2.2, rand() * Math.PI * 2, i % 2 === 0 ? '#4e6c32' : '#647d3d', 'rgba(24, 30, 16, 0.28)');
                }
                for (let i = 0; i < 12; i++) {
                    ctx.fillStyle = i % 2 === 0 ? 'rgba(98, 106, 88, 0.55)' : 'rgba(66, 54, 42, 0.55)';
                    ctx.beginPath();
                    ctx.arc(cx + (rand() - 0.5) * 136, cy + (rand() - 0.5) * 136, 1.5 + rand() * 2.2, 0, Math.PI * 2);
                    ctx.fill();
                }
            }
        } else if (tIdx === 1) {
            if (q === 0) {
                // Q0: Volcanic ash & pumice drift
                drawMultiPatch(
                    cx, cy,
                    [[-22, -12, 72], [20, 8, 66], [-4, 24, 58], [16, -24, 50]],
                    'rgba(78, 64, 58, 0.38)', 'rgba(30, 22, 20, 0.16)'
                );
                for (let i = 0; i < 20; i++) {
                    const ang = rand() * Math.PI * 2;
                    const d = 8 + Math.pow(rand(), 0.72) * 76;
                    const rx = cx + Math.cos(ang) * d, ry = cy + Math.sin(ang) * d;
                    ctx.fillStyle = rand() > 0.42 ? '#292120' : '#645852';
                    ctx.beginPath();
                    ctx.ellipse(rx, ry, 2.2 + rand() * 4.2, 1.8 + rand() * 3.0, rand() * Math.PI, 0, Math.PI * 2);
                    ctx.fill();
                }
            } else if (q === 1) {
                // Q1: Irregular basalt crust with 2 separate meandering cooled magma fissures
                drawMultiPatch(
                    cx, cy,
                    [[-18, -8, 66], [22, 10, 62], [0, 20, 50]],
                    'rgba(28, 19, 17, 0.44)', 'rgba(20, 13, 12, 0.12)'
                );
                const fissureSeeds = [
                    [[48, 86], [84, 72], [116, 82], [150, 62], [178, 68]],
                    [[72, 170], [108, 152], [142, 164], [182, 146], [208, 156]]
                ];
                ctx.lineCap = 'round';
                ctx.lineJoin = 'round';
                for (const pathPts of fissureSeeds) {
                    ctx.strokeStyle = 'rgba(22, 14, 12, 0.72)';
                    ctx.lineWidth = 4.6;
                    ctx.beginPath();
                    ctx.moveTo(ox + pathPts[0][0], oy + pathPts[0][1]);
                    for (let s = 1; s < pathPts.length; s++) {
                        ctx.lineTo(ox + pathPts[s][0] + (rand() - 0.5) * 8, oy + pathPts[s][1] + (rand() - 0.5) * 8);
                    }
                    ctx.stroke();

                    ctx.strokeStyle = 'rgba(168, 64, 24, 0.42)';
                    ctx.lineWidth = 1.8;
                    ctx.beginPath();
                    ctx.moveTo(ox + pathPts[1][0], oy + pathPts[1][1]);
                    for (let s = 2; s < pathPts.length - 1; s++) {
                        ctx.lineTo(ox + pathPts[s][0], oy + pathPts[s][1]);
                    }
                    ctx.stroke();
                }
            } else if (q === 2) {
                // Q2: Scorched basalt gravel & scoria cluster
                drawMultiPatch(
                    cx, cy,
                    [[-16, -6, 68], [18, 12, 60], [-8, 18, 52]],
                    'rgba(24, 18, 18, 0.48)', 'rgba(62, 46, 42, 0.16)'
                );
                for (let i = 0; i < 8; i++) {
                    const ang = rand() * Math.PI * 2;
                    const d = 10 + rand() * 54;
                    const sx = cx + Math.cos(ang) * d, sy = cy + Math.sin(ang) * d;
                    const r = 7 + rand() * 9;
                    ctx.save();
                    ctx.translate(sx, sy);
                    ctx.rotate(rand() * Math.PI * 2);
                    ctx.fillStyle = i % 2 === 0 ? '#2d2426' : '#3d3234';
                    ctx.beginPath();
                    ctx.moveTo(-r, -r * 0.35); ctx.lineTo(r * 0.25, -r * 0.85); ctx.lineTo(r, r * 0.25); ctx.lineTo(-r * 0.25, r * 0.78);
                    ctx.closePath(); ctx.fill();
                    ctx.strokeStyle = 'rgba(116, 94, 86, 0.42)';
                    ctx.lineWidth = 1.2; ctx.stroke();
                    ctx.restore();
                }
            } else {
                // Q3: Smoldering soot, rust-ash & slag stones (no iron grid)
                drawMultiPatch(
                    cx, cy,
                    [[-20, -10, 68], [22, 8, 62], [-6, 20, 52]],
                    'rgba(42, 28, 24, 0.42)', 'rgba(108, 56, 32, 0.20)'
                );
                const slags = [[-26, -12, 13, 9], [18, -16, 11, 8], [-8, 22, 14, 10], [28, 16, 10, 7]];
                for (const [sx, sy, rx, ry] of slags) {
                    ctx.fillStyle = '#362928';
                    ctx.beginPath();
                    ctx.ellipse(cx + sx, cy + sy, rx, ry, rand() * Math.PI, 0, Math.PI * 2);
                    ctx.fill();
                }
                for (let i = 0; i < 10; i++) {
                    const ax = cx + (rand() - 0.5) * 124;
                    const ay = cy + (rand() - 0.5) * 124;
                    ctx.fillStyle = i % 3 === 0 ? 'rgba(196, 86, 34, 0.55)' : '#4a3c38';
                    ctx.beginPath();
                    ctx.arc(ax, ay, 1.8 + rand() * 2.5, 0, Math.PI * 2);
                    ctx.fill();
                }
            }
        } else {
            if (q === 0) {
                // Q0: Feathered powder-snow drift
                drawMultiPatch(
                    cx, cy,
                    [[-16, -10, 68], [20, 10, 62], [2, 22, 54]],
                    'rgba(52, 86, 118, 0.22)', 'rgba(42, 74, 106, 0.06)'
                );
                drawMultiPatch(
                    cx, cy,
                    [[-24, -12, 52], [4, -4, 48], [24, 12, 44], [-8, 16, 38]],
                    'rgba(206, 232, 250, 0.44)', 'rgba(158, 206, 238, 0.12)'
                );
            } else if (q === 1) {
                // Q1: Glazed frost patch with asymmetric hairline fractures
                drawMultiPatch(
                    cx, cy,
                    [[-16, -12, 70], [20, 8, 62], [-4, 18, 52]],
                    'rgba(110, 182, 228, 0.38)', 'rgba(154, 218, 252, 0.12)'
                );
                const iceCracks = [
                    [[58, 90], [96, 78], [136, 94], [182, 76]],
                    [[78, 168], [118, 148], [156, 158], [198, 138]],
                    [[120, 96], [132, 128], [122, 150]]
                ];
                ctx.strokeStyle = 'rgba(236, 250, 255, 0.62)';
                ctx.lineWidth = 1.5;
                ctx.lineCap = 'round';
                for (const pts of iceCracks) {
                    ctx.beginPath();
                    ctx.moveTo(ox + pts[0][0], oy + pts[0][1]);
                    for (let s = 1; s < pts.length; s++) {
                        ctx.lineTo(ox + pts[s][0] + (rand() - 0.5) * 6, oy + pts[s][1] + (rand() - 0.5) * 6);
                    }
                    ctx.stroke();
                }
            } else if (q === 2) {
                // Q2: Snow-tucked alpine granite cobbles (no circular ring)
                drawMultiPatch(
                    cx, cy,
                    [[-18, -8, 68], [20, 10, 60]],
                    'rgba(34, 58, 84, 0.28)', 'rgba(34, 58, 84, 0.08)'
                );
                const cobbles = [
                    [-24, -12, 24, 16, 0.25],
                    [18, 8, 20, 14, -0.35],
                    [-4, 24, 16, 12, 0.65],
                    [14, -22, 15, 11, -0.15],
                    [-28, 18, 12, 9, 0.12]
                ];
                for (const [sx, sy, rx, ry, rot] of cobbles) {
                    const px = cx + sx, py = cy + sy;
                    ctx.save();
                    ctx.translate(px, py);
                    ctx.rotate(rot);
                    ctx.fillStyle = 'rgba(82, 110, 136, 0.72)';
                    ctx.beginPath();
                    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.restore();
                    drawSoftBlob(px - rx * 0.25, py - ry * 0.35, rx * 0.72, 'rgba(222, 242, 255, 0.52)', 'rgba(182, 224, 248, 0.12)');
                }
            } else {
                // Q3: Mottled hoarfrost clouds & fine ice granules (no 6-spoke star)
                drawMultiPatch(
                    cx, cy,
                    [[-22, -16, 62], [20, -6, 56], [-8, 20, 58], [16, 22, 46]],
                    'rgba(182, 220, 246, 0.36)', 'rgba(140, 206, 244, 0.08)'
                );
                for (let i = 0; i < 24; i++) {
                    const gx = cx + (rand() - 0.5) * 144;
                    const gy = cy + (rand() - 0.5) * 144;
                    ctx.fillStyle = 'rgba(232, 248, 255, 0.55)';
                    ctx.beginPath();
                    ctx.arc(gx, gy, 1.4 + rand() * 2.4, 0, Math.PI * 2);
                    ctx.fill();
                }
            }
        }
        ctx.restore();
    }

    const tex = _finalizeAtlasTex(canvas);
    BIOME_DECAL_ATLAS_CACHE[tIdx] = tex;
    return tex;
}

function getBiomeFoliageAtlas(themeIdx) {
    const tIdx = (themeIdx === 1 || themeIdx === 2) ? themeIdx : 0;
    if (BIOME_FOLIAGE_ATLAS_CACHE[tIdx]) return BIOME_FOLIAGE_ATLAS_CACHE[tIdx];

    const size = 512;
    const cell = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, size, size);

    const drawRootSmudge = (cx, by, rad, col0, col1) => {
        const g = ctx.createRadialGradient(cx, by - 4, rad * 0.15, cx, by - 4, rad);
        g.addColorStop(0, col0);
        g.addColorStop(0.6, col1);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(cx, by - 4, rad, rad * 0.36, 0, 0, Math.PI * 2);
        ctx.fill();
    };

    const drawFrond = (bx, by, tx, ty, cpX, cpY, pairs, colBase, colTip, leafScale = 1.0, colMid = null) => {
        ctx.strokeStyle = colBase;
        ctx.lineWidth = 4.2;
        ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(bx, by); ctx.quadraticCurveTo(cpX, cpY, tx, ty); ctx.stroke();
        for (let i = 1; i <= pairs; i++) {
            const t = i / (pairs + 1);
            const omt = 1 - t;
            const px = omt * omt * bx + 2 * omt * t * cpX + t * t * tx;
            const py = omt * omt * by + 2 * omt * t * cpY + t * t * ty;
            const dx = 2 * omt * (cpX - bx) + 2 * t * (tx - cpX);
            const dy = 2 * omt * (cpY - by) + 2 * t * (ty - cpY);
            const ang = Math.atan2(dy, dx);
            const len = (1.0 - t * 0.62) * 28 * leafScale;
            const wid = len * 0.34;
            ctx.fillStyle = colMid ? (t < 0.35 ? colBase : (t < 0.72 ? colMid : colTip)) : (t > 0.55 ? colTip : colBase);
            for (const side of [-1, 1]) {
                ctx.save();
                ctx.translate(px, py);
                ctx.rotate(ang + side * 0.92);
                ctx.beginPath();
                ctx.moveTo(0, 0);
                ctx.quadraticCurveTo(len * 0.5, -wid, len, 0);
                ctx.quadraticCurveTo(len * 0.5, wid, 0, 0);
                ctx.closePath();
                ctx.fill();
                ctx.restore();
            }
        }
    };

    const drawBlade = (bx, by, tx, ty, cpX, cpY, baseW, col0, col1) => {
        const g = ctx.createLinearGradient(bx, by, tx, ty);
        g.addColorStop(0, col0);
        g.addColorStop(1, col1);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(bx - baseW, by);
        ctx.quadraticCurveTo(cpX - baseW * 0.4, cpY, tx, ty);
        ctx.quadraticCurveTo(cpX + baseW * 0.4, cpY, bx + baseW, by);
        ctx.closePath();
        ctx.fill();
    };

    const cells = [[0, 0], [cell, 0], [0, cell], [cell, cell]];
    for (let q = 0; q < 4; q++) {
        const ox = cells[q][0], oy = cells[q][1];
        const cx = ox + 128, by = oy + 242;
        const rand = _makeSeededRand(4001 + tIdx * 317 + q * 83);

        ctx.save();
        ctx.beginPath();
        ctx.rect(ox + 14, oy + 14, cell - 28, cell - 28);
        ctx.clip();

        if (tIdx === 0) {
            drawRootSmudge(cx, by, 58, 'rgba(36, 52, 26, 0.55)', 'rgba(30, 44, 20, 0.16)');
            if (q === 0) {
                // Q0: Lush arching woodland fern fronds
                const fronds = [
                    [-82, -132, -50, -78, 7, 1.12],
                    [82, -128, 50, -76, 7, 1.12],
                    [-46, -178, -28, -102, 8, 1.18],
                    [48, -174, 30, -100, 8, 1.18],
                    [2, -202, -6, -114, 9, 1.25]
                ];
                for (const [dx, dy, cpx, cpy, pr, sc] of fronds) {
                    drawFrond(cx, by, cx + dx, by + dy, cx + cpx, by + cpy, pr, '#3b5431', '#65814b', sc, '#506a3e');
                }
            } else if (q === 1) {
                // Q1: Leafy bush with small cream & pale-gold wildflowers
                for (let i = 0; i < 16; i++) {
                    const spread = ((i / 15) - 0.5) * 155;
                    const h = 94 + Math.sin((i / 15) * Math.PI) * 90 + rand() * 18;
                    const col0 = i % 2 === 0 ? '#364e2c' : '#405b34';
                    const col1 = i % 2 === 0 ? '#577342' : '#66834c';
                    drawBlade(cx + spread * 0.28, by, cx + spread, by - h, cx + spread * 0.65, by - h * 0.55, 13, col0, col1);
                }
                for (let f = 0; f < 7; f++) {
                    const fx = cx - 58 + f * 19 + (rand() - 0.5) * 10;
                    const fy = by - 82 - Math.sin((f / 6) * Math.PI) * 70 - rand() * 18;
                    ctx.fillStyle = f % 2 === 0 ? '#d4ccb0' : '#cfb364';
                    for (let p = 0; p < 5; p++) {
                        const pa = (Math.PI * 2 * p) / 5;
                        ctx.beginPath();
                        ctx.arc(fx + Math.cos(pa) * 5.6, fy + Math.sin(pa) * 5.6, 4.6, 0, Math.PI * 2);
                        ctx.fill();
                    }
                    ctx.fillStyle = '#8a5922';
                    ctx.beginPath(); ctx.arc(fx, fy, 3.2, 0, Math.PI * 2); ctx.fill();
                }
            } else if (q === 2) {
                // Q2: Painterly shaded woodland mushrooms nestled in moss & leaves
                for (let i = 0; i < 9; i++) {
                    const sx = ((i / 8) - 0.5) * 136;
                    const sh = 58 + rand() * 36;
                    drawBlade(cx + sx * 0.35, by, cx + sx, by - sh, cx + sx * 0.7, by - sh * 0.5, 13, '#3b5431', '#5e7a48');
                }
                const drawShroom = (mx, my, mh, capR, capH, capTop, capRim) => {
                    const gStem = ctx.createLinearGradient(mx - capR * 0.25, my, mx + capR * 0.25, my);
                    gStem.addColorStop(0, '#9a907c');
                    gStem.addColorStop(0.45, '#c4baa4');
                    gStem.addColorStop(1, '#8a806c');
                    ctx.fillStyle = gStem;
                    ctx.beginPath();
                    ctx.moveTo(mx - capR * 0.26, my);
                    ctx.quadraticCurveTo(mx - capR * 0.16, my - mh * 0.5, mx - capR * 0.20, my - mh);
                    ctx.lineTo(mx + capR * 0.20, my - mh);
                    ctx.quadraticCurveTo(mx + capR * 0.16, my - mh * 0.5, mx + capR * 0.26, my);
                    ctx.closePath();
                    ctx.fill();

                    // Underside gill rim
                    ctx.fillStyle = '#562e1e';
                    ctx.beginPath();
                    ctx.ellipse(mx, my - mh + 3, capR * 0.96, capH * 0.24, 0, 0, Math.PI * 2);
                    ctx.fill();

                    // Organic curved dome cap
                    const gCap = ctx.createRadialGradient(mx - capR * 0.25, my - mh - capH * 0.55, capR * 0.12, mx, my - mh - capH * 0.2, capR * 1.15);
                    gCap.addColorStop(0, capTop);
                    gCap.addColorStop(0.7, capRim);
                    gCap.addColorStop(1, '#521e11');
                    ctx.fillStyle = gCap;
                    ctx.beginPath();
                    ctx.moveTo(mx - capR, my - mh + 2);
                    ctx.bezierCurveTo(mx - capR * 0.95, my - mh - capH * 0.95, mx + capR * 0.95, my - mh - capH * 0.95, mx + capR, my - mh + 2);
                    ctx.quadraticCurveTo(mx, my - mh + capH * 0.24, mx - capR, my - mh + 2);
                    ctx.closePath();
                    ctx.fill();

                    // Subtle pale spots on dome
                    ctx.fillStyle = 'rgba(228, 218, 198, 0.68)';
                    for (const [oxs, oys, rxs] of [[-0.36, -0.45, 0.12], [0.12, -0.62, 0.10], [0.42, -0.34, 0.09]]) {
                        ctx.beginPath();
                        ctx.ellipse(mx + capR * oxs, my - mh + capH * oys, capR * rxs, capH * rxs * 0.75, 0, 0, Math.PI * 2);
                        ctx.fill();
                    }
                };
                drawShroom(cx - 42, by, 76, 36, 40, '#be643a', '#943e22');
                drawShroom(cx + 42, by, 62, 30, 34, '#c49844', '#986e28');
                drawShroom(cx - 2, by, 114, 50, 54, '#be643a', '#943e22');
            } else {
                // Q3: Dense curved woodland ivy/foliage tuft
                for (let i = 0; i < 18; i++) {
                    const spread = ((i / 17) - 0.5) * 160;
                    const h = 78 + Math.sin((i / 17) * Math.PI) * 106 + rand() * 20;
                    drawBlade(cx + spread * 0.2, by, cx + spread, by - h, cx + spread * 0.4, by - h * 0.65, 14.5, '#364e2c', i % 3 === 0 ? '#64804a' : '#557240');
                }
            }
        } else if (tIdx === 1) {
            drawRootSmudge(cx, by, 58, 'rgba(28, 18, 16, 0.52)', 'rgba(28, 18, 16, 0.14)');
            if (q === 0) {
                // Q0: Curved charred bramble blades & low glowing scoria shards (no stick lines)
                for (let i = 0; i < 10; i++) {
                    const spread = ((i / 9) - 0.5) * 148;
                    const h = 84 + Math.sin((i / 9) * Math.PI) * 86 + rand() * 20;
                    drawBlade(cx + spread * 0.24, by, cx + spread, by - h, cx + spread * 0.48, by - h * 0.52, 9.5, '#342420', '#6e5348');
                }
                const scoria = [[-26, 72, 16, -0.22], [24, 68, 14, 0.24], [0, 92, 18, 0.04]];
                for (const [sx, sh, sw, rot] of scoria) {
                    ctx.save();
                    ctx.translate(cx + sx, by);
                    ctx.rotate(rot);
                    const g = ctx.createLinearGradient(0, 0, 0, -sh);
                    g.addColorStop(0, '#3a2b29');
                    g.addColorStop(0.68, '#58413a');
                    g.addColorStop(1, '#c65824');
                    ctx.fillStyle = g;
                    ctx.beginPath();
                    ctx.moveTo(-sw * 0.5, 0); ctx.lineTo(-sw * 0.28, -sh * 0.68); ctx.lineTo(0, -sh); ctx.lineTo(sw * 0.32, -sh * 0.62); ctx.lineTo(sw * 0.5, 0);
                    ctx.closePath(); ctx.fill();
                    ctx.restore();
                }
            } else if (q === 1) {
                // Q1: Dry volcanic reeds harmonized with warm ochre-amber tips
                for (let i = 0; i < 12; i++) {
                    const spread = ((i / 11) - 0.5) * 154;
                    const h = 96 + Math.sin((i / 11) * Math.PI) * 88 + rand() * 18;
                    const g = ctx.createLinearGradient(cx, by, cx + spread, by - h);
                    g.addColorStop(0, '#58371f');
                    g.addColorStop(0.45, '#ba7b3c');
                    g.addColorStop(0.82, '#d69b58');
                    g.addColorStop(1, '#6e4122');
                    ctx.fillStyle = g;
                    ctx.beginPath();
                    ctx.moveTo(cx + spread * 0.25 - 7.5, by);
                    ctx.quadraticCurveTo(cx + spread * 0.65 - 3.5, by - h * 0.58, cx + spread, by - h);
                    ctx.quadraticCurveTo(cx + spread * 0.65 + 4.5, by - h * 0.58, cx + spread * 0.25 + 7.5, by);
                    ctx.closePath(); ctx.fill();
                }
            } else if (q === 2) {
                // Q2: Two-tone faceted obsidian/basalt spires with glowing magma base rim
                const shards = [
                    [-48, 114, 24, -0.26],
                    [46, 108, 22, 0.28],
                    [-20, 158, 28, -0.10],
                    [22, 144, 26, 0.14],
                    [0, 192, 34, 0.02]
                ];
                for (const [sx, sh, sw, rot] of shards) {
                    ctx.save();
                    ctx.translate(cx + sx * 0.45, by);
                    ctx.rotate(rot);
                    const gLit = ctx.createLinearGradient(0, 0, 0, -sh);
                    gLit.addColorStop(0, '#c84e1a');
                    gLit.addColorStop(0.32, '#56464e');
                    gLit.addColorStop(1, '#786870');
                    ctx.fillStyle = gLit;
                    ctx.beginPath();
                    ctx.moveTo(-sw * 0.5, 0); ctx.lineTo(-sw * 0.34, -sh * 0.66); ctx.lineTo(0, -sh); ctx.lineTo(-sw * 0.04, 0);
                    ctx.closePath(); ctx.fill();

                    const gShade = ctx.createLinearGradient(0, 0, 0, -sh);
                    gShade.addColorStop(0, '#8a3412');
                    gShade.addColorStop(0.30, '#2e242c');
                    gShade.addColorStop(1, '#3e323c');
                    ctx.fillStyle = gShade;
                    ctx.beginPath();
                    ctx.moveTo(-sw * 0.04, 0); ctx.lineTo(0, -sh); ctx.lineTo(sw * 0.38, -sh * 0.58); ctx.lineTo(sw * 0.5, 0);
                    ctx.closePath(); ctx.fill();
                    ctx.restore();
                }
            } else {
                // Q3: Gnarled burned roots & charred bramble rising from warm volcanic earth
                for (let i = 0; i < 11; i++) {
                    const spread = ((i / 10) - 0.5) * 144;
                    const h = 72 + Math.sin((i / 10) * Math.PI) * 88 + rand() * 20;
                    drawBlade(cx + spread * 0.22, by, cx + spread, by - h, cx + spread * 0.45, by - h * 0.5, 11, '#4a3228', '#9c7456');
                }
            }
        } else {
            drawRootSmudge(cx, by, 56, 'rgba(32, 60, 88, 0.42)', 'rgba(32, 60, 88, 0.12)');
            if (q === 0) {
                // Q0: Frost-dusted evergreen alpine bush with snow caps
                const boughs = [
                    [-78, -116, -44, -68, 6, 1.12],
                    [78, -114, 44, -66, 6, 1.12],
                    [-42, -166, -22, -94, 7, 1.18],
                    [44, -162, 24, -92, 7, 1.18],
                    [0, -192, -4, -110, 8, 1.24]
                ];
                for (const [dx, dy, cpx, cpy, pr, sc] of boughs) {
                    drawFrond(cx, by, cx + dx, by + dy, cx + cpx, by + cpy, pr, '#2c5e7a', '#e0f5ff', sc);
                }
            } else if (q === 1) {
                // Q1: Two-tone faceted glacial ice shards (smooth gradient facets, no white line stroke)
                const crystals = [
                    [-48, 120, 26, -0.28],
                    [48, 114, 24, 0.26],
                    [-20, 160, 30, -0.10],
                    [22, 146, 28, 0.14],
                    [0, 194, 36, 0.02]
                ];
                for (const [sx, sh, sw, rot] of crystals) {
                    ctx.save();
                    ctx.translate(cx + sx * 0.45, by);
                    ctx.rotate(rot);
                    const gLit = ctx.createLinearGradient(0, 0, 0, -sh);
                    gLit.addColorStop(0, '#6cbbe8');
                    gLit.addColorStop(0.50, '#a8e2fc');
                    gLit.addColorStop(1, '#ecfaff');
                    ctx.fillStyle = gLit;
                    ctx.beginPath();
                    ctx.moveTo(-sw * 0.5, 0); ctx.lineTo(-sw * 0.38, -sh * 0.72); ctx.lineTo(0, -sh); ctx.lineTo(-sw * 0.04, 0);
                    ctx.closePath(); ctx.fill();

                    const gShade = ctx.createLinearGradient(0, 0, 0, -sh);
                    gShade.addColorStop(0, '#2a6ea2');
                    gShade.addColorStop(0.55, '#387fb2');
                    gShade.addColorStop(1, '#78c5ee');
                    ctx.fillStyle = gShade;
                    ctx.beginPath();
                    ctx.moveTo(-sw * 0.04, 0); ctx.lineTo(0, -sh); ctx.lineTo(sw * 0.40, -sh * 0.66); ctx.lineTo(sw * 0.5, 0);
                    ctx.closePath(); ctx.fill();
                    ctx.restore();
                }
            } else if (q === 2) {
                // Q2: Frozen alpine reeds tipped with white hoarfrost
                for (let i = 0; i < 12; i++) {
                    const spread = ((i / 11) - 0.5) * 152;
                    const h = 92 + Math.sin((i / 11) * Math.PI) * 90 + rand() * 18;
                    drawBlade(cx + spread * 0.25, by, cx + spread, by - h, cx + spread * 0.62, by - h * 0.58, 9.5, '#366b8e', '#eaf9ff');
                }
            } else {
                // Q3: Delicate frost needles & frozen fern sprigs
                for (let i = 0; i < 14; i++) {
                    const spread = ((i / 13) - 0.5) * 154;
                    const h = 82 + Math.sin((i / 13) * Math.PI) * 100 + rand() * 16;
                    drawBlade(cx + spread * 0.22, by, cx + spread, by - h, cx + spread * 0.48, by - h * 0.52, 10.5, '#2e729e', '#dcf6ff');
                }
            }
        }
        ctx.restore();
    }

    const tex = _finalizeAtlasTex(canvas);
    BIOME_FOLIAGE_ATLAS_CACHE[tIdx] = tex;
    return tex;
}

function getEnemyTexture(type, bossElement = null) {
    const customKeyId = (type === 'boss') ? ('boss_' + (bossElement || 'red')) : type;
    const customAtlas = getCustomModelTexture('enemies', customKeyId);
    if (customAtlas) return customAtlas;

    const useExtModelTex = (typeof window !== 'undefined' && window.USE_EXTERNAL_MODEL_TEXTURES === true);
    const pt = (useExtModelTex && typeof Preloader !== 'undefined' && Preloader.textures) ? Preloader.textures : null;
    if (pt) {
        if (type === 'boss' && bossElement) {
            const bossCustomKey = 'enemy_boss_' + bossElement;
            if (pt[bossCustomKey] && pt[bossCustomKey]._isExternalImg) return pt[bossCustomKey];
        }
        const customKey = 'enemy_' + type;
        if (pt[customKey] && pt[customKey]._isExternalImg) return pt[customKey];
        let key = null;
        if (type === 'orc' || type === 'goblin' || type === 'leaper' || type === 'pyromancer') key = 'mon_flesh';
        else if (type === 'skeleton_archer') key = 'mon_bone';
        else if (type === 'slime' || type === 'slime_mini') key = 'mon_slime';
        else if (type === 'fire_demon') key = 'mon_magma';
        else if (type === 'golem' || type === 'trapper' || type === 'ring_walker') key = 'mon_rune_metal';
        else if (type === 'mage' || type === 'dark_prophet') key = 'mon_cloth';
        else if (type === 'roller') key = 'mon_chitin';
        else if (type === 'boss') {
            if (bossElement === 'blue') key = 'mon_rune_metal';
            else if (bossElement === 'green') key = 'mon_chitin';
            else key = 'mon_flesh';
        } else if (type === 'dark_armor') {
            key = 'mon_dark_armor';
        }
        if (key && pt[key] && pt[key]._isExternalImg) return pt[key];
    }
    if (type === 'dark_armor') return ModelTextureFactory.getUtility('dark_iron');
    return ModelTextureFactory.getEnemyAtlas(type, bossElement);
}

const SKIN_TEX_CACHE = {};
function getSkinTexture(skinId, forceProcedural = false) {
    if (!skinId) return CHAR_GRUNGE_TEX;
    if (!forceProcedural) {
        const customAtlas = getCustomModelTexture('skins', skinId);
        if (customAtlas) return customAtlas;
    }
    const useExtModelTex = (typeof window !== 'undefined' && window.USE_EXTERNAL_MODEL_TEXTURES === true);
    if (useExtModelTex && !forceProcedural && typeof Preloader !== 'undefined' && Preloader.textures) {
        const pre = Preloader.textures['skin_' + skinId];
        if (pre && pre._isExternalImg) return pre;
    }
    if (typeof ModelTextureFactory !== 'undefined') {
        const atlas = ModelTextureFactory.getSkinAtlas(skinId);
        SKIN_TEX_CACHE[skinId] = atlas;
        return atlas;
    }
    return CHAR_GRUNGE_TEX;
}

function getSkinMatConfig(skinId) {
    // Metalness mantenuto basso (0.08 - 0.22) sul corpo/testa per evitare l'oscuramento del colore base in assenza di HDRI
    switch (skinId) {
        case 'dark_mage':
            return { bodyRough: 0.72, bodyMetal: 0.08, headRough: 0.65, headMetal: 0.08, scarfRough: 0.85, scarfMetal: 0.05, staffRough: 0.45, staffMetal: 0.60, bumpScale: 0.07 };
        case 'astral_arcanist':
            return { bodyRough: 0.60, bodyMetal: 0.12, headRough: 0.58, headMetal: 0.10, scarfRough: 0.70, scarfMetal: 0.08, staffRough: 0.35, staffMetal: 0.70, bumpScale: 0.06 };
        case 'emerald_warden':
            return { bodyRough: 0.68, bodyMetal: 0.10, headRough: 0.60, headMetal: 0.10, scarfRough: 0.80, scarfMetal: 0.06, staffRough: 0.55, staffMetal: 0.35, bumpScale: 0.07 };
        case 'crimson_inquisitor':
            return { bodyRough: 0.56, bodyMetal: 0.18, headRough: 0.42, headMetal: 0.22, scarfRough: 0.75, scarfMetal: 0.10, staffRough: 0.35, staffMetal: 0.75, bumpScale: 0.08 };
        case 'void_walker':
            return { bodyRough: 0.52, bodyMetal: 0.16, headRough: 0.45, headMetal: 0.18, scarfRough: 0.65, scarfMetal: 0.12, staffRough: 0.35, staffMetal: 0.70, bumpScale: 0.06 };
        case 'solar_archon':
            return { bodyRough: 0.48, bodyMetal: 0.20, headRough: 0.42, headMetal: 0.18, scarfRough: 0.60, scarfMetal: 0.14, staffRough: 0.30, staffMetal: 0.75, bumpScale: 0.06 };
        case 'cyber_phantom':
            return { bodyRough: 0.46, bodyMetal: 0.22, headRough: 0.40, headMetal: 0.22, scarfRough: 0.58, scarfMetal: 0.15, staffRough: 0.30, staffMetal: 0.78, bumpScale: 0.07 };
        default:
            return { bodyRough: 0.70, bodyMetal: 0.10, headRough: 0.60, headMetal: 0.10, scarfRough: 0.85, scarfMetal: 0.05, staffRough: 0.40, staffMetal: 0.70, bumpScale: 0.07 };
    }
}

function isStarterHatSkin(skinOrId) {
    const id = (typeof skinOrId === 'string') ? skinOrId : (skinOrId && skinOrId.id);
    return id === 'dark_mage' || id === 'astral_arcanist';
}

function applySkinMaterials(parts, skin) {
    if (!parts || !skin) return;
    const isUltraPC = (typeof AppSettings !== 'undefined' && AppSettings.isUltraPC);
    const tex = (typeof PcUltraGraphics !== 'undefined') ? PcUltraGraphics.getSkinTex(skin.id) : getSkinTexture(skin.id);
    const useTrueColor = !!(tex && tex._isCustomAtlas);
    const cfg = getSkinMatConfig(skin.id);
    const metalBoost = isUltraPC ? 0.06 : 0.0;
    if (parts.body && parts.body.material && parts.body.material.isMeshStandardMaterial) {
        const m = parts.body.material;
        m.color.setHex(useTrueColor ? 0xffffff : skin.colors.body);
        m.map = tex;
        m.roughness = useTrueColor ? Math.max(cfg.bodyRough, 0.72) : cfg.bodyRough;
        m.metalness = useTrueColor ? Math.min(cfg.bodyMetal, 0.08) : Math.min(0.85, cfg.bodyMetal + metalBoost * 0.6);
        m.envMapIntensity = useTrueColor ? 0.70 : (isUltraPC ? 1.15 : 1.0);
        if (m.bumpMap) { m.bumpMap = tex; m.bumpScale = cfg.bumpScale; }
        m.needsUpdate = true;
    }
    if (parts.head && parts.head.material && parts.head.material.isMeshStandardMaterial) {
        const m = parts.head.material;
        m.color.setHex(useTrueColor ? 0xffffff : skin.colors.head);
        if (m.emissive) {
            m.emissive.setHex(useTrueColor ? 0x000000 : 0x222222);
            m.emissiveIntensity = useTrueColor ? 0.0 : 1.0;
        }
        m.map = tex;
        m.roughness = useTrueColor ? Math.max(cfg.headRough, 0.74) : cfg.headRough;
        m.metalness = useTrueColor ? Math.min(cfg.headMetal, 0.06) : Math.min(0.85, cfg.headMetal + metalBoost * 0.5);
        m.envMapIntensity = useTrueColor ? 0.65 : (isUltraPC ? 1.15 : 1.0);
        m.needsUpdate = true;
    }
    if (parts.scarf && parts.scarf.material && parts.scarf.material.isMeshStandardMaterial) {
        const m = parts.scarf.material;
        m.color.setHex(useTrueColor ? 0xffffff : skin.colors.scarf);
        m.map = tex;
        m.roughness = cfg.scarfRough;
        m.metalness = cfg.scarfMetal;
        m.envMapIntensity = useTrueColor ? 0.72 : (isUltraPC ? 1.05 : 1.0);
        if (m.bumpMap) m.bumpMap = tex;
        m.needsUpdate = true;
    }
    if (parts.staff && parts.staff.material && parts.staff.material.isMeshStandardMaterial) {
        const m = parts.staff.material;
        m.color.setHex(useTrueColor ? 0xffffff : skin.colors.staff);
        m.map = tex;
        m.roughness = useTrueColor ? Math.max(cfg.staffRough, 0.62) : cfg.staffRough;
        m.metalness = useTrueColor ? Math.min(cfg.staffMetal, 0.22) : Math.min(0.95, cfg.staffMetal + metalBoost);
        m.envMapIntensity = useTrueColor ? 0.80 : (isUltraPC ? 1.35 : 1.0);
        m.needsUpdate = true;
    }
    if (!useTrueColor && skin.id === 'dark_mage') {
        if (parts.body && parts.body.material) parts.body.material.color.setHex(0x3b1561);
        if (parts.scarf && parts.scarf.material) parts.scarf.material.color.setHex(0xdc2626);
    }
    if (isStarterHatSkin(skin)) {
        if (parts.headAccentMesh && parts.body) parts.headAccentMesh.material = parts.body.material;
    } else {
        if (parts.headAccentMesh && parts.staffGem) parts.headAccentMesh.material = parts.staffGem.material;
    }
    if (parts.hatBandMesh && parts.scarf) {
        parts.hatBandMesh.material = parts.scarf.material;
    }
}

function createAuraIcon(type) {
    const canvas = document.createElement('canvas');
    canvas.width = 96; canvas.height = 96;
    const ctx = canvas.getContext('2d');

    const palette = {
        blue:          { main: '#00ddff', glow: '#0088ff', dark: '#041e2e' },
        green:         { main: '#33ff00', glow: '#15803d', dark: '#07240c' },
        red:           { main: '#ff1133', glow: '#b91c1c', dark: '#2a060b' },
        corrupted:     { main: '#e879f9', glow: '#9333ea', dark: '#240730' },
        astral_shield: { main: '#38bdf8', glow: '#0284c7', dark: '#041d30' },
        overload:      { main: '#c084fc', glow: '#9333ea', dark: '#1e0633' },
        herald:        { main: '#f59e0b', glow: '#d97706', dark: '#2b1604' },
        hunter:        { main: '#ff4d2e', glow: '#dc2626', dark: '#2c0904' },
        jackpot:       { main: '#fde047', glow: '#eab308', dark: '#2d2104' },
        portal:        { main: '#c084fc', glow: '#a855f7', dark: '#1a062b' }
    }[type] || { main: '#ff1133', glow: '#b91c1c', dark: '#2a060b' };

    const cut = 14, m = 10, s = 96 - m * 2;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(m + cut, m);
    ctx.lineTo(m + s - cut, m);
    ctx.lineTo(m + s, m + cut);
    ctx.lineTo(m + s, m + s - cut);
    ctx.lineTo(m + s - cut, m + s);
    ctx.lineTo(m + cut, m + s);
    ctx.lineTo(m, m + s - cut);
    ctx.lineTo(m, m + cut);
    ctx.closePath();

    const bgGrad = ctx.createRadialGradient(48, 48, 6, 48, 48, 44);
    bgGrad.addColorStop(0, palette.dark);
    bgGrad.addColorStop(1, 'rgba(5, 5, 8, 0.94)');
    ctx.fillStyle = bgGrad;
    ctx.fill();

    ctx.shadowBlur = 12;
    ctx.shadowColor = palette.main;
    ctx.strokeStyle = palette.main;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(m, m + cut + 6); ctx.lineTo(m, m + cut); ctx.lineTo(m + cut, m); ctx.lineTo(m + cut + 6, m);
    ctx.moveTo(m + s, m + s - cut - 6); ctx.lineTo(m + s, m + s - cut); ctx.lineTo(m + s - cut, m + s); ctx.lineTo(m + s - cut - 6, m + s);
    ctx.stroke();

    ctx.save();
    ctx.shadowBlur = 10;
    ctx.shadowColor = palette.main;
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = palette.main;
    ctx.lineWidth = 2.5;
    ctx.lineJoin = 'miter';

    if (type === 'blue') {

        ctx.strokeStyle = palette.main;
        ctx.fillStyle = '#ffffff';
        ctx.lineWidth = 2.5;
        for (let a = 0; a < 6; a++) {
            let rad = (Math.PI / 3) * a;
            let cos = Math.cos(rad), sin = Math.sin(rad);
            ctx.beginPath();
            ctx.moveTo(48, 48);
            ctx.lineTo(48 + cos * 26, 48 + sin * 26);
            ctx.stroke();
            let p1x = 48 + cos * 16, p1y = 48 + sin * 16;
            let leftCos = Math.cos(rad - Math.PI / 4), leftSin = Math.sin(rad - Math.PI / 4);
            let rightCos = Math.cos(rad + Math.PI / 4), rightSin = Math.sin(rad + Math.PI / 4);
            ctx.beginPath();
            ctx.moveTo(p1x + leftCos * 6, p1y + leftSin * 6);
            ctx.lineTo(p1x, p1y);
            ctx.lineTo(p1x + rightCos * 6, p1y + rightSin * 6);
            ctx.stroke();
        }
        ctx.fillStyle = palette.main;
        ctx.beginPath();
        for (let a = 0; a < 6; a++) {
            let rad = (Math.PI / 3) * a;
            let px = 48 + Math.cos(rad) * 9, py = 48 + Math.sin(rad) * 9;
            if (a === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(48, 48, 3.5, 0, Math.PI * 2); ctx.fill();
    } else if (type === 'green') {

        ctx.beginPath();
        ctx.moveTo(48, 20);
        ctx.lineTo(68, 27);
        ctx.lineTo(65, 52);
        ctx.lineTo(48, 74);
        ctx.lineTo(31, 52);
        ctx.lineTo(28, 27);
        ctx.closePath();
        ctx.fillStyle = palette.main;
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.fillRect(45, 33, 6, 24);
        ctx.fillRect(36, 42, 24, 6);
    } else if (type === 'red') {

        ctx.fillStyle = palette.main;
        ctx.beginPath();
        ctx.moveTo(48, 18);
        ctx.bezierCurveTo(58, 30, 68, 44, 68, 58);
        ctx.bezierCurveTo(68, 72, 59, 78, 48, 78);
        ctx.bezierCurveTo(37, 78, 28, 72, 28, 58);
        ctx.bezierCurveTo(28, 44, 38, 30, 48, 18);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.0;
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(48, 36);
        ctx.bezierCurveTo(55, 46, 58, 54, 58, 62);
        ctx.bezierCurveTo(58, 71, 53, 74, 48, 74);
        ctx.bezierCurveTo(43, 74, 38, 71, 38, 62);
        ctx.bezierCurveTo(38, 54, 41, 46, 48, 36);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.arc(48, 62, 4, 0, Math.PI * 2);
        ctx.fill();
    } else if (type === 'corrupted') {

        ctx.fillStyle = palette.main;
        ctx.beginPath();
        ctx.moveTo(48, 18); ctx.lineTo(56, 40); ctx.lineTo(78, 48); ctx.lineTo(56, 56);
        ctx.lineTo(48, 78); ctx.lineTo(40, 56); ctx.lineTo(18, 48); ctx.lineTo(40, 40);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(48, 34); ctx.lineTo(56, 48); ctx.lineTo(48, 62); ctx.lineTo(40, 48);
        ctx.closePath();
        ctx.fill();
    } else if (type === 'astral_shield') {

        ctx.fillStyle = palette.main;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(48, 19);
        ctx.quadraticCurveTo(72, 23, 70, 50);
        ctx.quadraticCurveTo(66, 68, 48, 77);
        ctx.quadraticCurveTo(30, 68, 26, 50);
        ctx.quadraticCurveTo(24, 23, 48, 19);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.strokeStyle = palette.dark;
        ctx.lineWidth = 3.0;
        ctx.beginPath();
        ctx.arc(48, 49, 13, Math.PI * 1.12, Math.PI * 1.88);
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(48, 31); ctx.lineTo(52, 42); ctx.lineTo(63, 46); ctx.lineTo(52, 50);
        ctx.lineTo(48, 61); ctx.lineTo(44, 50); ctx.lineTo(33, 46); ctx.lineTo(44, 42);
        ctx.closePath();
        ctx.fill();
    } else if (type === 'overload') {

        ctx.strokeStyle = palette.main;
        ctx.lineCap = 'round';
        for (let a = 0; a < 3; a++) {
            let baseA = -Math.PI / 2 + a * ((Math.PI * 2) / 3);
            let ctrlA = baseA + 0.65;
            let tipA = baseA + 1.15;
            ctx.lineWidth = 5.5;
            ctx.beginPath();
            ctx.moveTo(48 + Math.cos(baseA) * 9, 48 + Math.sin(baseA) * 9);
            ctx.quadraticCurveTo(48 + Math.cos(ctrlA) * 23, 48 + Math.sin(ctrlA) * 23, 48 + Math.cos(tipA) * 27, 48 + Math.sin(tipA) * 27);
            ctx.stroke();

            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 2.0;
            ctx.stroke();
            ctx.strokeStyle = palette.main;
        }
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = palette.main;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(48, 48, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
    } else if (type === 'herald') {

        ctx.fillStyle = palette.main;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.0;
        for (let i = 0; i < 2; i++) {
            let yOff = i * 17;
            ctx.beginPath();
            ctx.moveTo(48, 22 + yOff);
            ctx.lineTo(67, 40 + yOff);
            ctx.lineTo(61, 46 + yOff);
            ctx.lineTo(48, 33 + yOff);
            ctx.lineTo(35, 46 + yOff);
            ctx.lineTo(29, 40 + yOff);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
        }
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(48, 48, 27, -0.45, 0.45);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(48, 48, 27, Math.PI - 0.45, Math.PI + 0.45);
        ctx.stroke();
    } else if (type === 'hunter') {

        ctx.lineCap = 'round';
        const slashes = [
            { x0: 61, y0: 21, x1: 23, y1: 55, cx: 40, cy: 33 },
            { x0: 71, y0: 27, x1: 27, y1: 69, cx: 48, cy: 44 },
            { x0: 73, y0: 41, x1: 39, y1: 75, cx: 56, cy: 58 }
        ];
        for (let i = 0; i < slashes.length; i++) {
            let sObj = slashes[i];
            ctx.strokeStyle = palette.main;
            ctx.lineWidth = 7.0;
            ctx.beginPath();
            ctx.moveTo(sObj.x0, sObj.y0);
            ctx.quadraticCurveTo(sObj.cx, sObj.cy, sObj.x1, sObj.y1);
            ctx.stroke();

            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 2.4;
            ctx.beginPath();
            ctx.moveTo(sObj.x0 - 2, sObj.y0 + 1);
            ctx.quadraticCurveTo(sObj.cx, sObj.cy, sObj.x1 + 2, sObj.y1 - 1);
            ctx.stroke();
        }
    } else if (type === 'jackpot') {

        ctx.fillStyle = palette.main;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(48, 48, 24, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#f59e0b';
        ctx.strokeStyle = '#78350f';
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.arc(48, 48, 17, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(48, 33);
        ctx.lineTo(53, 43);
        ctx.lineTo(63, 48);
        ctx.lineTo(53, 53);
        ctx.lineTo(48, 63);
        ctx.lineTo(43, 53);
        ctx.lineTo(33, 48);
        ctx.lineTo(43, 43);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#fef9c3';
        ctx.beginPath();
        ctx.arc(32, 31, 2.5, 0, Math.PI * 2);
        ctx.arc(65, 64, 2.2, 0, Math.PI * 2);
        ctx.fill();
    } else if (type === 'portal') {
        // Nucleo oscuro del varco dimensionale
        const voidGrad = ctx.createRadialGradient(48, 48, 2, 48, 48, 22);
        voidGrad.addColorStop(0, '#090114');
        voidGrad.addColorStop(0.62, '#2e0854');
        voidGrad.addColorStop(1, '#a855f7');
        ctx.fillStyle = voidGrad;
        ctx.beginPath();
        ctx.arc(48, 48, 19, 0, Math.PI * 2);
        ctx.fill();

        // Due archi orbitanti con frecce di teletrasporto bidirezionale
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        const arcs = [
            { start: -Math.PI * 0.85, end: -Math.PI * 0.08, tipAngle: -Math.PI * 0.08 },
            { start: Math.PI * 0.15, end: Math.PI * 0.92, tipAngle: Math.PI * 0.92 }
        ];
        for (let i = 0; i < arcs.length; i++) {
            const a = arcs[i];
            ctx.strokeStyle = i === 0 ? '#e879f9' : '#c084fc';
            ctx.lineWidth = 4.6;
            ctx.beginPath();
            ctx.arc(48, 48, 22.5, a.start, a.end);
            ctx.stroke();

            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 1.9;
            ctx.beginPath();
            ctx.arc(48, 48, 22.5, a.start + 0.12, a.end);
            ctx.stroke();

            // Punta freccia tangente al vortice
            const tx = 48 + Math.cos(a.tipAngle) * 22.5;
            const ty = 48 + Math.sin(a.tipAngle) * 22.5;
            const tanAngle = a.tipAngle + Math.PI * 0.5;
            const b1x = tx + Math.cos(tanAngle - 2.45) * 9.5;
            const b1y = ty + Math.sin(tanAngle - 2.45) * 9.5;
            const b2x = tx + Math.cos(tanAngle + 2.25) * 9.5;
            const b2y = ty + Math.sin(tanAngle + 2.25) * 9.5;
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.moveTo(tx + Math.cos(tanAngle) * 3.2, ty + Math.sin(tanAngle) * 3.2);
            ctx.lineTo(b1x, b1y);
            ctx.lineTo(b2x, b2y);
            ctx.closePath();
            ctx.fill();
        }

        // Stella arcana al centro del varco
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(48, 34); ctx.lineTo(52, 44); ctx.lineTo(62, 48); ctx.lineTo(52, 52);
        ctx.lineTo(48, 62); ctx.lineTo(44, 52); ctx.lineTo(34, 48); ctx.lineTo(44, 44);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#f5d0fe';
        ctx.beginPath();
        ctx.arc(48, 48, 3.2, 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.restore();

    let tex = new THREE.CanvasTexture(canvas);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
}

// FIX TEXTURE NERE MOBILE: Creiamo e compiliamo in anticipo i materiali della mappa!
// Questo spinge fisicamente i JPG nella VRAM della GPU del telefono DURANTE la schermata di caricamento.
function ensureGlobalThemeMaterials(renderer) {
    if (window.GLOBAL_THEME_MATS) return window.GLOBAL_THEME_MATS;
    window.GLOBAL_THEME_MATS = [];
    const variants = ['', '_lava', '_ice'];
    const MapMaterialClass = THREE.MeshPhongMaterial;
    const maxAniso = AppSettings.getTargetAnisotropy(renderer.capabilities.getMaxAnisotropy());
    for (let i = 0; i < 3; i++) {
        let v = variants[i];
        let tDirt = Preloader.textures['dirt' + v];
        let tGrass = Preloader.textures['grass' + v];
        let tRock = Preloader.textures['rock' + v];
        let tWall = Preloader.textures['wall' + v];
        [tDirt, tGrass, tRock, tWall].forEach(t => {
            if (t) { t.anisotropy = maxAniso; t.encoding = THREE.sRGBEncoding; }
        });
        if (tWall) { tWall.wrapS = THREE.RepeatWrapping; tWall.wrapT = THREE.RepeatWrapping; tWall.repeat.set(1, 1); }
        let isIceBiom = (i === 2);
        let isLavaBiom = (i === 1);
        let mats = {
            dirt: new MapMaterialClass({ map: tDirt, shininess: isIceBiom ? 6 : (isLavaBiom ? 4 : 2), specular: isIceBiom ? 0x0c1b2a : 0x050505 }),
            grass: new MapMaterialClass({ map: tGrass, shininess: isIceBiom ? 8 : (isLavaBiom ? 6 : 3), specular: isIceBiom ? 0x102236 : (isLavaBiom ? 0x140d09 : 0x060b05), alphaMap: GLOBAL_ALPHA_TEX, transparent: true, depthWrite: false, alphaTest: 0.03 }),
            rock: new MapMaterialClass({ map: tRock, shininess: isIceBiom ? 14 : 12, specular: isIceBiom ? 0x18344e : (isLavaBiom ? 0x201714 : 0x182212), alphaMap: GLOBAL_ALPHA_TEX, transparent: true, depthWrite: false, alphaTest: 0.03 }),
            wall: new MapMaterialClass({ map: tWall || tRock, shininess: isIceBiom ? 16 : (isLavaBiom ? 9 : 10), specular: isIceBiom ? 0x1a3854 : (isLavaBiom ? 0x1d130f : 0x121912), flatShading: false, vertexColors: true })
        };
        PcUltraGraphics.applyTerrainShader(mats.dirt, false, 'dirt', i);
        PcUltraGraphics.applyTerrainShader(mats.grass, false, 'grass', i);
        PcUltraGraphics.applyTerrainShader(mats.rock, false, 'rock', i);
        PcUltraGraphics.applyTerrainShader(mats.wall, true, 'wall', i);
        if (!AppSettings.useMobileLimits && AppSettings.isUltraPC) {
            mats.dirt.normalMap = PcUltraGraphics.getNormalMap(tDirt, 1.45); if (mats.dirt.normalMap && mats.dirt.normalScale) mats.dirt.normalScale.set(0.42, 0.42);
            mats.rock.normalMap = PcUltraGraphics.getNormalMap(tRock, 1.95); if (mats.rock.normalMap && mats.rock.normalScale) mats.rock.normalScale.set(0.62, 0.62);
            mats.wall.normalMap = PcUltraGraphics.getNormalMap(tWall || tRock, 2.35); if (mats.wall.normalMap && mats.wall.normalScale) mats.wall.normalScale.set(0.84, 0.84);
        } else if (AppSettings.usePrimaryBump) {
            const wallSrcTex = tWall || tRock;
            mats.wall.bumpMap = (typeof PcUltraGraphics !== 'undefined' && PcUltraGraphics.getHeightBumpMap && wallSrcTex) ? (PcUltraGraphics.getHeightBumpMap(wallSrcTex) || wallSrcTex) : wallSrcTex;
            mats.wall.bumpScale = 0.14;
        }
        window.GLOBAL_THEME_MATS.push(mats);
    }
    return window.GLOBAL_THEME_MATS;
}

const Preloader = {
    textures: {},
    createCanvasNoise(baseColor, spotColor, count = 350, size = 128) {
        const canvas = document.createElement('canvas'); canvas.width = size; canvas.height = size;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = baseColor; ctx.fillRect(0, 0, size, size);
        for(let i = 0; i < count; i++) {
            ctx.fillStyle = spotColor;
            ctx.fillRect(Math.random() * size, Math.random() * size, Math.random() * 3 + 1, Math.random() * 3 + 1);
        }
        const tex = new THREE.CanvasTexture(canvas);
        tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
        tex.encoding = THREE.sRGBEncoding;
        return tex;
    },
    createGrassTexture(type) {
        const size = 128;
        const canvas = document.createElement('canvas'); canvas.width = size; canvas.height = size;
        const ctx = canvas.getContext('2d');
        let baseColor, darkColor, lightColor;
        if (type === '_lava') {
            baseColor = '#46261e'; darkColor = 'rgba(18,12,10,0.82)'; lightColor = 'rgba(185,88,36,0.42)';
        } else if (type === '_ice') {
            baseColor = '#4a6070'; darkColor = 'rgba(22,32,44,0.48)'; lightColor = 'rgba(175,198,215,0.30)';
        } else {

            baseColor = '#37682c'; darkColor = 'rgba(22,55,16,0.42)'; lightColor = 'rgba(68,128,52,0.28)';
        }
        ctx.fillStyle = baseColor;
        ctx.fillRect(0, 0, size, size);
        const darkDots = type === '_lava' ? 340 : 280;
        for(let i = 0; i < darkDots; i++) {
            ctx.fillStyle = darkColor;
            const sz = type === '_lava' ? (Math.random() * 3.8 + 1) : (Math.random() * 3 + 1);
            ctx.fillRect(Math.random() * size, Math.random() * size, sz, sz);
        }
        const lightDots = type === '_lava' ? 280 : 240;
        for(let i = 0; i < lightDots; i++) {
            ctx.fillStyle = lightColor;
            const sz = type === '_lava' ? (Math.random() * 3.4 + 1) : (Math.random() * 3 + 1);
            ctx.fillRect(Math.random() * size, Math.random() * size, sz, sz);
        }
        const tex = new THREE.CanvasTexture(canvas);
        tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
        tex.encoding = THREE.sRGBEncoding;
        return tex;
    },
    createSmokeTexture() {
        const size = 256;
        const canvas = document.createElement('canvas'); canvas.width = size; canvas.height = size;
        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, size, size);

        function drawWisp(cx, cy, rx, ry, rot, alpha) {
            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate(rot);
            ctx.scale(1.0, ry / Math.max(1, rx));
            const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
            grad.addColorStop(0.0,  "rgba(248, 252, 255, " + (alpha * 0.85).toFixed(3) + ")");
            grad.addColorStop(0.35, "rgba(235, 245, 255, " + (alpha * 0.52).toFixed(3) + ")");
            grad.addColorStop(0.70, "rgba(215, 232, 250, " + (alpha * 0.18).toFixed(3) + ")");
            grad.addColorStop(1.0,  "rgba(200, 220, 245, 0)");
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.arc(0, 0, rx, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        }

        drawWisp(128, 128, 92, 64,  0.35, 0.26);
        drawWisp(112, 118, 76, 52, -0.45, 0.22);
        drawWisp(148, 138, 78, 50,  0.80, 0.22);
        drawWisp(92,  144, 62, 42,  0.15, 0.18);
        drawWisp(162, 108, 64, 40, -0.25, 0.18);
        drawWisp(128, 96,  55, 36,  1.10, 0.15);
        drawWisp(132, 158, 58, 38, -0.75, 0.15);

        // Smorzamento radiale e curva morbida: impedisce qualsiasi chiazza opaca e lascia trasparire il terreno
        const imgData = ctx.getImageData(0, 0, size, size);
        const d = imgData.data;
        const half = size * 0.5;
        for (let y = 0; y < size; y++) {
            for (let x = 0; x < size; x++) {
                const idx = (y * size + x) * 4;
                const dx = (x - half) / half;
                const dy = (y - half) / half;
                const dist = Math.sqrt(dx * dx + dy * dy);
                const radialMask = Math.max(0.0, 1.0 - Math.pow(Math.min(1.0, dist), 1.8));
                let a = (d[idx + 3] / 255.0) * radialMask;

                const wispMod = 0.82 + 0.18 * Math.sin(x * 0.09 + Math.cos(y * 0.08) * 2.0);
                a = Math.pow(a, 1.18) * 0.72 * wispMod;
                d[idx + 3] = a < 0.008 ? 0 : Math.min(185, Math.floor(a * 255));
            }
        }
        ctx.putImageData(imgData, 0, 0);

        const tex = new THREE.CanvasTexture(canvas);
        tex.wrapS = THREE.ClampToEdgeWrapping;
        tex.wrapT = THREE.ClampToEdgeWrapping;
        tex.encoding = THREE.sRGBEncoding;
        return tex;
    },
    createLiquidTexture(type) {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        if (type === 'lava') {
            canvas.width = 256; canvas.height = 256;
            const imgData = ctx.createImageData(256, 256);
            const d = imgData.data;
            const PI2 = Math.PI * 2;
            for (let y = 0; y < 256; y++) {
                const ny = (y / 256) * PI2;
                for (let x = 0; x < 256; x++) {
                    const nx = (x / 256) * PI2;
                    const w1 = Math.sin(nx * 2.0 + Math.cos(ny * 2.0) * 1.4);
                    const w2 = Math.cos(ny * 2.0 + Math.sin(nx * 3.0) * 1.3);
                    const cell = Math.abs(Math.sin(nx * 1.5 + w2 * 1.2) * Math.cos(ny * 1.5 - w1 * 1.2));
                    const heat = Math.pow(Math.max(0.0, Math.min(1.0, 1.0 - cell * 1.15)), 1.6);
                    const idx = (y * 256 + x) * 4;
                    d[idx]     = Math.min(255, Math.floor(48 + heat * 207));
                    d[idx + 1] = Math.min(255, Math.floor(10 + Math.pow(heat, 1.45) * 210));
                    d[idx + 2] = Math.min(255, Math.floor(4 + Math.pow(heat, 3.2) * 70));
                    d[idx + 3] = 255;
                }
            }
            ctx.putImageData(imgData, 0, 0);
        } else {

            canvas.width = 256; canvas.height = 256;
            const imgData = ctx.createImageData(256, 256);
            const d = imgData.data;
            const PI2 = Math.PI * 2;
            for (let y = 0; y < 256; y++) {
                const ny = (y / 256) * PI2;
                for (let x = 0; x < 256; x++) {
                    const nx = (x / 256) * PI2;

                    const w1 = Math.sin(nx * 2.0 + Math.cos(ny * 2.0) * 1.5);
                    const w2 = Math.cos(ny * 2.0 + Math.sin(nx * 2.0) * 1.5);
                    const w3 = Math.sin(nx * 4.0 - ny * 3.0);
                    const waveSum = w1 * 0.45 + w2 * 0.35 + w3 * 0.20;

                    const c1 = Math.sin(nx * 3.0 + Math.sin(ny * 3.0) * 1.8);
                    const c2 = Math.cos(ny * 3.0 - Math.cos(nx * 3.0) * 1.8);
                    let caust = Math.pow((c1 * c2 + 1.0) * 0.5, 3.2);

                    const foam = Math.pow(Math.max(0.0, waveSum * 0.5 + 0.5), 4.0);

                    const r = Math.min(255, Math.floor(22 + (waveSum * 0.5 + 0.5) * 42 + caust * 78 + foam * 95));
                    const g = Math.min(255, Math.floor(112 + (waveSum * 0.5 + 0.5) * 76 + caust * 64 + foam * 58));
                    const b = Math.min(255, Math.floor(162 + (waveSum * 0.5 + 0.5) * 62 + caust * 45 + foam * 42));

                    const idx = (y * 256 + x) * 4;
                    d[idx] = r; d[idx + 1] = g; d[idx + 2] = b; d[idx + 3] = 255;
                }
            }
            ctx.putImageData(imgData, 0, 0);
        }
        const tex = new THREE.CanvasTexture(canvas);
        tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
        tex.encoding = THREE.sRGBEncoding;
        return tex;
    },
    createTombstoneFallbackTexture() {
        const c = document.createElement('canvas');
        c.width = 256; c.height = 256;
        const ctx = c.getContext('2d');
        // Q1: Front arched stele (0..127, 0..159)
        const g1 = ctx.createLinearGradient(0, 0, 0, 160);
        g1.addColorStop(0, '#4a576e'); g1.addColorStop(1, '#263042');
        ctx.fillStyle = g1; ctx.fillRect(0, 0, 128, 160);
        ctx.strokeStyle = '#7b8faa'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(64, 52, 52, Math.PI, 0, false); ctx.lineTo(116, 150); ctx.lineTo(12, 150); ctx.closePath(); ctx.stroke();
        ctx.fillStyle = '#253247'; ctx.beginPath(); ctx.arc(64, 54, 42, Math.PI, 0, false); ctx.lineTo(106, 142); ctx.lineTo(22, 142); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#4f8db8'; ctx.fillRect(58, 36, 12, 52); ctx.fillRect(41, 47, 46, 12);
        ctx.fillStyle = '#9bb8d6'; ctx.font = 'bold 20px serif'; ctx.textAlign = 'center'; ctx.fillText('R·I·P', 64, 118);
        // Q2: Back/Sides stone courses (128..255, 0..159)
        ctx.fillStyle = '#344055'; ctx.fillRect(128, 0, 128, 160);
        ctx.strokeStyle = '#182030'; ctx.lineWidth = 2;
        for (let y = 0; y < 160; y += 32) { ctx.strokeRect(128, y, 128, 32); }
        // Q3: Fluted basalt pillars (0..127, 160..255)
        ctx.fillStyle = '#242d3e'; ctx.fillRect(0, 160, 128, 96);
        ctx.fillStyle = '#3d4c66'; ctx.fillRect(0, 160, 128, 13); ctx.fillRect(0, 203, 128, 10); ctx.fillRect(0, 243, 128, 13);
        // Q4: Stepped ashlar plinth (128..255, 160..255)
        ctx.fillStyle = '#2d374a'; ctx.fillRect(128, 160, 128, 96);
        ctx.strokeStyle = '#151c29'; ctx.lineWidth = 2;
        for (let y = 160; y < 256; y += 32) { ctx.strokeRect(128, y, 64, 32); ctx.strokeRect(192, y, 64, 32); }
        const tex = new THREE.CanvasTexture(c);
        tex.wrapS = THREE.ClampToEdgeWrapping;
        tex.wrapT = THREE.ClampToEdgeWrapping;
        tex.encoding = THREE.sRGBEncoding;
        return tex;
    },

    createCoinFallbackTexture() {
        if (typeof ModelTextureFactory !== 'undefined') return ModelTextureFactory.getUtility('coin');
        return CHAR_GRUNGE_TEX;
    },
    createBarkFallbackTexture() {
        if (typeof ModelTextureFactory !== 'undefined') return ModelTextureFactory.getUtility('bark');
        return CHAR_GRUNGE_TEX;
    },
    init(onComplete) {
        const loadingText = document.getElementById('loadingText');
        const loadingProgress = document.getElementById('loadingProgress');
        const startText = document.getElementById('startText');
        const initScreen = document.getElementById('initScreen');

        let totalToLoad = 0;
        let loadedCount = 0;
        let loadFinished = false;
        let ultraSyncTimer = null;
        const scheduleUltraSync = () => {
            if (typeof PcUltraGraphics === 'undefined' || typeof AppSettings === 'undefined' || AppSettings.useMobileLimits) return;
            if (!loadFinished) return; // Evita 13+ chiamate sincrone a syncState() durante il boot: verrà eseguito 1 volta in finishLoading()
            if (ultraSyncTimer) clearTimeout(ultraSyncTimer);
            ultraSyncTimer = setTimeout(() => {
                ultraSyncTimer = null;
                PcUltraGraphics.syncState();
            }, 60);
        };
        const pendingFallbacks = [];

        const finishLoading = () => {
            if (loadFinished) return;
            loadFinished = true;
            for (let i = 0; i < pendingFallbacks.length; i++) {
                pendingFallbacks[i]();
            }
            if (ultraSyncTimer) { clearTimeout(ultraSyncTimer); ultraSyncTimer = null; }
            if (typeof PcUltraGraphics !== 'undefined' && typeof AppSettings !== 'undefined' && !AppSettings.useMobileLimits) {
                PcUltraGraphics.syncState();
            }
            if (loadingProgress) loadingProgress.innerText = "100";
            if (typeof onComplete === 'function') {
                onComplete();
            }
            setTimeout(() => {
                if (loadingText) loadingText.classList.add('hidden');
                if (startText) startText.classList.remove('hidden');
                if (initScreen) initScreen.style.pointerEvents = 'auto';
                if (!isTouchDevice && typeof GamepadSystem !== 'undefined') GamepadSystem.syncConnectHints();
            }, 50);
        };

        const markOneDone = () => {
            loadedCount++;
            if (loadingProgress && totalToLoad > 0) {
                loadingProgress.innerText = Math.min(100, Math.round((loadedCount / totalToLoad) * 100));
            }
            if (loadedCount >= totalToLoad) {
                finishLoading();
            }
        };

        const loadTerrainTex = (fileName, fallbackFn) => {
            totalToLoad++;
            const tex = new THREE.Texture();
            tex.wrapS = THREE.RepeatWrapping;
            tex.wrapT = THREE.RepeatWrapping;
            tex.encoding = THREE.sRGBEncoding;
            tex._clones = [];
            const origClone = tex.clone.bind(tex);
            tex.clone = function() {
                const c = origClone();
                c.image = tex.image;
                c._normalMode = tex._normalMode;
                if (tex.image) c.needsUpdate = true;
                tex._clones.push(c);
                const origDispose = c.dispose.bind(c);
                c.dispose = function() {
                    const idx = tex._clones.indexOf(c);
                    if (idx !== -1) tex._clones.splice(idx, 1);
                    return origDispose();
                };
                return c;
            };

            let resolvedReal = false;
            let fallbackApplied = false;
            const applyImage = (imgSource) => {
                if (!imgSource) return;
                tex.image = imgSource;
                tex.needsUpdate = true;
                for (let i = 0; i < tex._clones.length; i++) {
                    tex._clones[i].image = imgSource;
                    tex._clones[i].needsUpdate = true;
                }
                scheduleUltraSync();
            };

            pendingFallbacks.push(() => {
                if (!tex.image && !fallbackApplied && fallbackFn) {
                    fallbackApplied = true;
                    const fb = fallbackFn();
                    if (fb && fb.image) applyImage(fb.image);
                }
            });

            // Su file:// Chrome blocca texImage2D (SecurityError cross-origin): usa i fallback CanvasTexture procedurali
            if (typeof window !== 'undefined' && window.location && window.location.protocol === 'file:') {
                if (fallbackFn) {
                    fallbackApplied = true;
                    const fb = fallbackFn();
                    if (fb && fb.image) applyImage(fb.image);
                }
                setTimeout(markOneDone, 0);
                return tex;
            }

            // Cerca prima il prefisso cartella già verificato, poi i percorsi standard (riduce drasticamente le 404)
            const basePrefixes = ['', '../', 'terreno/', 'Terreno/', '../terreno/', '../Terreno/', 'Texture/', '../Texture/', 'www/', '../www/'];
            const prefixes = (Preloader._preferredPrefix !== undefined && Preloader._preferredPrefix !== null)
                ? [Preloader._preferredPrefix, ...basePrefixes.filter(p => p !== Preloader._preferredPrefix)]
                : basePrefixes;
            let attempt = 0;

            const tryNext = () => {
                if (attempt >= prefixes.length) {
                    if (!resolvedReal && !fallbackApplied && fallbackFn) {
                        fallbackApplied = true;
                        const fb = fallbackFn();
                        if (fb && fb.image) applyImage(fb.image);
                    }
                    markOneDone();
                    return;
                }
                const curPrefix = prefixes[attempt];
                const img = new Image();
                img.onload = () => {
                    if ((img.naturalWidth || img.width) > 0) {
                        if (Preloader._preferredPrefix === undefined || Preloader._preferredPrefix === null) {
                            Preloader._preferredPrefix = curPrefix;
                        }
                        resolvedReal = true;
                        tex._isExternalImg = true;
                        applyImage(img);
                        markOneDone();
                    } else {
                        attempt++;
                        tryNext();
                    }
                };
                img.onerror = () => {
                    attempt++;
                    tryNext();
                };
                img.src = curPrefix + fileName;
            };

            tryNext();
            return tex;
        };

        const useExtModelTex = (typeof window !== 'undefined' && window.USE_EXTERNAL_MODEL_TEXTURES === true);
        const loadModelTex = (fileName, proceduralFn) => {
            if (useExtModelTex) return loadTerrainTex(fileName, proceduralFn);
            return proceduralFn();
        };

        this.textures.smoke = this.createSmokeTexture();
        this.textures.coin = loadModelTex('coin.png', () => this.createCoinFallbackTexture());
        this.textures.coin.wrapS = THREE.ClampToEdgeWrapping;
        this.textures.coin.wrapT = THREE.ClampToEdgeWrapping;
        if (typeof SharedMat !== 'undefined' && SharedMat.coin) {
            SharedMat.coin.map = this.textures.coin;
            SharedMat.coin.emissiveMap = this.textures.coin;
            SharedMat.coin.needsUpdate = true;
        }

        const customCrateTex = (typeof getCustomModelTexture === 'function') ? getCustomModelTexture('props', 'crate') : null;
        const customUrnTex = (typeof getCustomModelTexture === 'function') ? getCustomModelTexture('props', 'urn') : null;
        const fbCrate = (typeof SharedMat !== 'undefined' && SharedMat.crate) ? SharedMat.crate.map : null;
        const fbUrn = (typeof SharedMat !== 'undefined' && SharedMat.urn) ? SharedMat.urn.map : null;

        this.textures.crate = customCrateTex || loadModelTex('crate.png', () => fbCrate || createPatternTexture('crate'));
        this.textures.crate.wrapS = THREE.ClampToEdgeWrapping;
        this.textures.crate.wrapT = THREE.ClampToEdgeWrapping;

        this.textures.urn = customUrnTex || loadModelTex('urn.png', () => fbUrn || createPatternTexture('urn'));
        this.textures.urn.wrapS = THREE.ClampToEdgeWrapping;
        this.textures.urn.wrapT = THREE.ClampToEdgeWrapping;

        this.textures.obelisk = (typeof getPropTexture === 'function') ? getPropTexture('obelisk') : ModelTextureFactory.getUtility('obelisk');

        this.textures.treeBark = loadModelTex('tree_bark.png', () => this.createBarkFallbackTexture());
        this.textures.treeBark.wrapS = THREE.RepeatWrapping;
        this.textures.treeBark.wrapT = THREE.RepeatWrapping;
        this.textures.treeBark.repeat.set(2, 4);

        this.textures.arcaneBox = loadModelTex('arcane_box.png', () => ModelTextureFactory.getUtility('arcane_cube'));
        this.textures.arcaneBox.wrapS = THREE.ClampToEdgeWrapping;
        this.textures.arcaneBox.wrapT = THREE.ClampToEdgeWrapping;

        this.textures.runeCircle = loadModelTex('rune_circle.png', () => RUNE_TEX);
        this.textures.runeCircle.wrapS = THREE.ClampToEdgeWrapping;
        this.textures.runeCircle.wrapT = THREE.ClampToEdgeWrapping;

        this.textures.tombstone = loadTerrainTex('tombstone.png', () => this.createTombstoneFallbackTexture());
        this.textures.tombstone.wrapS = THREE.ClampToEdgeWrapping;
        this.textures.tombstone.wrapT = THREE.ClampToEdgeWrapping;
        this.textures.tombstone.encoding = THREE.sRGBEncoding;

        // Genera subito solo mon_dark_armor e mon_rune_metal (usati su SharedMat); evita di costruire 13 atlanti 512x512 inutilizzati al boot se non servono file PNG esterni
        const monFallbackMap = useExtModelTex ? {
            mon_dark_armor: () => ModelTextureFactory.getUtility('dark_iron'),
            mon_flesh:      () => ModelTextureFactory.getEnemyAtlas('orc'),
            mon_bone:       () => ModelTextureFactory.getEnemyAtlas('skeleton_archer'),
            mon_slime:      () => ModelTextureFactory.getEnemyAtlas('slime'),
            mon_magma:      () => ModelTextureFactory.getEnemyAtlas('fire_demon'),
            mon_rune_metal: () => ModelTextureFactory.getUtility('rune_steel'),
            mon_cloth:      () => ModelTextureFactory.getEnemyAtlas('mage'),
            mon_chitin:     () => ModelTextureFactory.getEnemyAtlas('boss', 'green')
        } : {
            mon_dark_armor: () => ModelTextureFactory.getUtility('dark_iron'),
            mon_rune_metal: () => ModelTextureFactory.getUtility('rune_steel')
        };
        Object.keys(monFallbackMap).forEach(mk => {
            const mt = loadModelTex(`${mk}.png`, monFallbackMap[mk]);
            mt.wrapS = (mk === 'mon_dark_armor' || mk === 'mon_rune_metal') ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
            mt.wrapT = (mk === 'mon_dark_armor' || mk === 'mon_rune_metal') ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
            mt.repeat.set(1, 1);
            this.textures[mk] = mt;
        });

        if (useExtModelTex) {
            const skinIds = [
                'dark_mage', 'astral_arcanist', 'emerald_warden',
                'crimson_inquisitor', 'void_walker', 'solar_archon', 'cyber_phantom'
            ];
            skinIds.forEach(sid => {
                const sk = loadModelTex(`skin_${sid}.png`, () => getSkinTexture(sid, true));
                sk.wrapS = THREE.RepeatWrapping;
                sk.wrapT = THREE.RepeatWrapping;
                sk.repeat.set(1, 1);
                this.textures['skin_' + sid] = sk;
            });
        }

        // Texture personalizzate opzionali per singoli nemici: imposta window.USE_EXTERNAL_MODEL_TEXTURES = true
        // e aggiungi l'ID (es. 'enemy_orc', 'enemy_boss_red') a window.CUSTOM_ENEMY_TEXTURES prima di Preloader.init
        this.loadOptionalEnemyTexture = (key, fileName) => {
            const ct = loadTerrainTex(fileName, () => CHAR_GRUNGE_TEX);
            ct.wrapS = THREE.RepeatWrapping;
            ct.wrapT = THREE.RepeatWrapping;
            ct.repeat.set(1, 1);
            this.textures[key] = ct;
            return ct;
        };
        const customEnemyTexList = (useExtModelTex && Array.isArray(window.CUSTOM_ENEMY_TEXTURES))
            ? window.CUSTOM_ENEMY_TEXTURES
            : [];
        customEnemyTexList.forEach(ck => {
            if (typeof ck === 'string' && ck) {
                const key = ck.replace(/\.png$/i, '');
                this.loadOptionalEnemyTexture(key, `${key}.png`);
            }
        });

        if (typeof SharedMat !== 'undefined') {
            if (SharedMat.crate) { SharedMat.crate.map = this.textures.crate; SharedMat.crate.needsUpdate = true; }
            if (SharedMat.urn) { SharedMat.urn.map = this.textures.urn; SharedMat.urn.needsUpdate = true; }
            if (SharedMat.enemyDark) {
                SharedMat.enemyDark.map = this.textures.mon_dark_armor;
                SharedMat.enemyDark.bumpMap = !AppSettings.useMobileLimits ? this.textures.mon_dark_armor : null;
                SharedMat.enemyDark.needsUpdate = true;
            }
            if (SharedMat.golemArmor) { SharedMat.golemArmor.map = this.textures.mon_rune_metal; SharedMat.golemArmor.needsUpdate = true; }
            if (SharedMat.golemShieldFrame) { SharedMat.golemShieldFrame.map = this.textures.mon_rune_metal; SharedMat.golemShieldFrame.needsUpdate = true; }
            if (SharedMat.orcClub) { SharedMat.orcClub.map = ModelTextureFactory.getUtility('wood_club'); SharedMat.orcClub.needsUpdate = true; }
        }

        this.textures.water = loadTerrainTex('forest_water.png', () => this.createLiquidTexture('water'));
        this.textures.waterLava = loadTerrainTex('lava_water.png', () => this.createLiquidTexture('lava'));
        this.textures.waterIce = loadTerrainTex('ice_water.png', () => this.createCanvasNoise('#19384d', '#7db3cc', 320));
        this.textures.iceCrust = this.textures.waterIce.clone();

        const variants = ['', '_lava', '_ice'];
        const prefixMap = { '': 'forest', '_lava': 'lava', '_ice': 'ice' };
        const palette = {
            '': { dirt: '#2e2518', rock: '#4b5563', wall: '#374151' },
            '_lava': { dirt: '#2c221f', rock: '#4e3c38', wall: '#362a27' },
            '_ice': { dirt: '#2d3744', rock: '#333e4c', wall: '#3e4a59' }
        };

        variants.forEach(v => {
            const p = palette[v];
            const pref = prefixMap[v];
            const rockMode = v === '_lava' ? 'lava_rock' : (v === '_ice' ? 'ice_rock' : 'forest_rock');
            this.textures['dirt' + v] = loadTerrainTex(`${pref}_dirt.png`, () => this.createCanvasNoise(p.dirt, 'rgba(0,0,0,0.4)', 350));
            this.textures['grass' + v] = loadTerrainTex(`${pref}_grass.png`, () => this.createGrassTexture(v));
            this.textures['rock' + v] = loadTerrainTex(`${pref}_rock.png`, () => this.createCanvasNoise(p.rock, 'rgba(0,0,0,0.5)', 350));
            this.textures['rock' + v]._normalMode = rockMode;
            this.textures['wall' + v] = this.createCliffRockTexture(v);
            this.textures['wall' + v]._normalMode = 'cliff';
        });
        setTimeout(() => finishLoading(), 6000);
    },

    createCliffRockTexture(variant = '') {
        const S = 256;
        const c = document.createElement('canvas');
        c.width = S; c.height = S;
        const ctx = c.getContext('2d');
        const img = ctx.createImageData(S, S);
        const d = img.data;

        // Generatore deterministico tileable (multi-ottava FBM + strati geologici + fratture angolari)
        let seed = variant === '_lava' ? 41927 : (variant === '_ice' ? 88213 : 17351);
        const rand = () => { seed = (seed * 1664525 + 1013904223) | 0; return ((seed >>> 0) / 4294967296); };
        const makeGrid = (P) => {
            const g = new Float32Array(P * P);
            for (let i = 0; i < g.length; i++) g[i] = rand();
            return g;
        };
        const g4 = makeGrid(4), g8 = makeGrid(8), g16 = makeGrid(16), g32 = makeGrid(32), g64 = makeGrid(64);
        const sample = (g, P, fx, fy) => {
            let x = fx * P, y = fy * P;
            x = ((x % P) + P) % P;
            y = ((y % P) + P) % P;
            const x0 = Math.floor(x), y0 = Math.floor(y);
            const tx = x - x0, ty = y - y0;
            const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
            const x1 = (x0 + 1) % P, y1 = (y0 + 1) % P;
            const a = g[y0 * P + x0], b = g[y0 * P + x1], c2 = g[y1 * P + x0], d2 = g[y1 * P + x1];
            return (a + (b - a) * sx) * (1 - sy) + (c2 + (d2 - c2) * sx) * sy;
        };

        // Palette roccia naturale (senza piastrelle esagonali/squame): granito/ardesia, basalto vulcanico, roccia alpina glaciale
        const pal = variant === '_lava'
            ? { dark: [42, 34, 33], mid: [98, 84, 79], hi: [152, 134, 124], accent: [122, 74, 52] }
            : (variant === '_ice'
                ? { dark: [52, 72, 94], mid: [112, 138, 162], hi: [192, 214, 232], accent: [168, 204, 228] }
                : { dark: [52, 56, 52], mid: [118, 122, 114], hi: [176, 178, 166], accent: [86, 108, 72] });

        for (let py = 0; py < S; py++) {
            const v = py / S;
            for (let px = 0; px < S; px++) {
                const u = px / S;
                const n4 = sample(g4, 4, u, v);
                const n8 = sample(g8, 8, u, v);
                const n16 = sample(g16, 16, u, v);
                const n32 = sample(g32, 32, u, v);
                const n64 = sample(g64, 64, u, v);

                // Domain warp per strati di roccia naturali non lineari
                const wu = u + (n8 - 0.5) * 0.12 + (n16 - 0.5) * 0.05;
                const wv = v + (n4 - 0.5) * 0.14 + (n16 - 0.5) * 0.06;

                // Strati geologici orizzontali spezzati
                const strataRaw = Math.sin(wv * Math.PI * 10.0 + n8 * 3.8 + n16 * 1.4);
                const strataLedge = Math.pow(0.5 + 0.5 * strataRaw, 0.75);

                // Fratture rocciose angolari (ridged noise)
                const rA = 1.0 - Math.abs(sample(g8, 8, wu, wv * 1.5) * 2.0 - 1.0);
                const rB = 1.0 - Math.abs(sample(g16, 16, wu * 1.3 + 0.27, wv * 1.8) * 2.0 - 1.0);
                const crack = Math.pow(rA, 7.0) * 0.65 + Math.pow(rB, 6.0) * 0.45;

                // Grana minerale ruvida
                const fbm = n4 * 0.28 + n8 * 0.26 + n16 * 0.22 + n32 * 0.15 + n64 * 0.09;
                const grain = (n64 - 0.5) * 0.22 + (n32 - 0.5) * 0.14;

                let h = fbm * 0.62 + strataLedge * 0.34 + grain - crack * 0.55;
                h = Math.max(0.0, Math.min(1.0, h));

                // Mix colore naturale a 3 toni (fessure scure -> corpo pietra -> spigoli chiari)
                let cr, cg, cb;
                if (h < 0.48) {
                    const t = h / 0.48;
                    cr = pal.dark[0] + (pal.mid[0] - pal.dark[0]) * t;
                    cg = pal.dark[1] + (pal.mid[1] - pal.dark[1]) * t;
                    cb = pal.dark[2] + (pal.mid[2] - pal.dark[2]) * t;
                } else {
                    const t = (h - 0.48) / 0.52;
                    cr = pal.mid[0] + (pal.hi[0] - pal.mid[0]) * t;
                    cg = pal.mid[1] + (pal.hi[1] - pal.mid[1]) * t;
                    cb = pal.mid[2] + (pal.hi[2] - pal.mid[2]) * t;
                }

                // Sottili venature minerali/muschio/brina nelle fessure o sporgenze
                const accMask = Math.max(0, Math.min(1, (n8 * 0.6 + n16 * 0.4 - 0.48) * 2.6)) * (variant === '_ice' ? h : (1.0 - crack * 0.5));
                const accAmt = variant === '_ice' ? 0.34 : 0.22;
                cr = cr * (1 - accMask * accAmt) + pal.accent[0] * (accMask * accAmt);
                cg = cg * (1 - accMask * accAmt) + pal.accent[1] * (accMask * accAmt);
                cb = cb * (1 - accMask * accAmt) + pal.accent[2] * (accMask * accAmt);

                const idx = (py * S + px) * 4;
                d[idx]     = Math.max(0, Math.min(255, Math.round(cr)));
                d[idx + 1] = Math.max(0, Math.min(255, Math.round(cg)));
                d[idx + 2] = Math.max(0, Math.min(255, Math.round(cb)));
                d[idx + 3] = 255;
            }
        }
        ctx.putImageData(img, 0, 0);
        const tex = new THREE.CanvasTexture(c);
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.RepeatWrapping;
        tex.encoding = THREE.sRGBEncoding;
        tex.needsUpdate = true;
        return tex;
    }
};
