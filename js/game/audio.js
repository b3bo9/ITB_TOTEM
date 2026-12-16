const AudioEngine = {
    ctx: null, musicNode: null, noiseBuffer: null, initialized: false, musicMuted: false, sfxMuted: false,
    menuBGM: new Audio('The_Iron_Pulse.mp3'),
    gameBGM: new Audio('Gameplay.mp3'),
    bossBGM: new Audio('Boss.mp3'),
    countdownSFX: new Audio('countdown.mp3'),
    victorySFX: new Audio('Vittoria_Piano.mp3'),

    _menuFade: null, _gameFade: null, _bossFade: null,
    lastHitTime: 0, hitCount: 0, lastShootTime: 0, shootCount: 0,
    lastEnemyShootTime: 0, enemyShootCount: 0,

    heartbeatTimer: 0, isLowHp: false, _activeVoices: 0,
    canPlay() { return !this.sfxMuted && !!this.ctx && this.ctx.state !== 'suspended'; },
    getMaxVoices() {
        const mob = (typeof isTouchDevice !== 'undefined' && isTouchDevice);
        const low = (typeof AppSettings !== 'undefined' && AppSettings.isLow);
        return mob ? (low ? 12 : 18) : 28;
    },
    canSpawnVoice(priority = 1, count = 1) {
        if (!this.canPlay()) return false;
        const maxV = this.getMaxVoices();
        const cap = priority >= 2 ? (maxV + 8) : maxV;
        return ((this._activeVoices || 0) + count) <= cap;
    },
    setLowHpState(active) {
        if (this.isLowHp === active) return;
        this.isLowHp = active;
        if (active) {
            clearInterval(this._gameFade);
            clearInterval(this._bossFade);
            if (!this.musicMuted) {
                try { this.gameBGM.volume = 0.1; } catch(e) {}
                try { this.bossBGM.volume = 0.1; } catch(e) {}
            }
        } else {
            clearInterval(this._gameFade);
            clearInterval(this._bossFade);
            if (!this.musicMuted) {
                if (!this.gameBGM.paused) try { this.gameBGM.volume = 0.3; } catch(e) {}
                if (!this.bossBGM.paused) try { this.bossBGM.volume = 0.4; } catch(e) {}
            }
        }
    },
    playHeartbeat(dt) {
        if (!this.canPlay()) return;
        this.heartbeatTimer -= dt;
        if (this.heartbeatTimer <= 0) {
            this.heartbeatTimer = 0.8;
            this._playThump(this.ctx.currentTime);
            this._playThump(this.ctx.currentTime + 0.15);
        }
    },
    _playTone(type, startFreq, endFreq, dur, gainStart, gainEnd, useCompressor = true, stopPad = 0, startTime = null) {
        if (!this.canSpawnVoice(1)) return;
        try {
            const t = (startTime !== null) ? startTime : this.ctx.currentTime;
            const osc = this.ctx.createOscillator(), gain = this.ctx.createGain();
            osc.type = type;
            osc.frequency.setValueAtTime(startFreq, t);
            osc.frequency.exponentialRampToValueAtTime(endFreq, t + dur);
            gain.gain.setValueAtTime(gainStart, t);
            gain.gain.exponentialRampToValueAtTime(gainEnd, t + dur);
            osc.connect(gain); gain.connect(useCompressor ? (this.masterCompressor || this.ctx.destination) : this.ctx.destination);
            osc.addEventListener('ended', () => {
                try { osc.disconnect(); } catch(e) {}
                try { gain.disconnect(); } catch(e) {}
            }, { once: true });
            osc.start(t); osc.stop(t + dur + stopPad);
        } catch(e) {}
    },
    _playThump(t) { this._playTone('sine', 60, 20, 0.15, 0.55, 0.01, true, 0, t); },
    _fadeBGM(audioEl, timerKey, targetVol, onDone) {
        clearInterval(this[timerKey]);
        const up = targetVol > 0;
        this[timerKey] = setInterval(() => {
            const prev = audioEl.volume;
            if (up ? prev < targetVol : prev > 0.05) {
                try { audioEl.volume = up ? Math.min(targetVol, prev + 0.05) : Math.max(0, prev - 0.05); } catch(e) {}
                if (audioEl.volume === prev) {
                    clearInterval(this[timerKey]);
                    if (!up) audioEl.pause();
                    if (onDone) onDone();
                }
            } else {
                if (!up) { try { audioEl.volume = 0; } catch(e) {} audioEl.pause(); }
                clearInterval(this[timerKey]);
                if (onDone) onDone();
            }
        }, 100);
    },

    init() {
        if (this.initialized) return; window.AudioContext = window.AudioContext || window.webkitAudioContext;
        this.ctx = new AudioContext(); this.initialized = true;
        this._activeVoices = 0;

        // Traccia automaticamente tutte le voci WebAudio realmente avviate per impedire saturazione CPU/audio in late-game
        if (this.ctx && typeof this.ctx.createOscillator === 'function' && typeof this.ctx.createBufferSource === 'function') {
            const origCreateOsc = this.ctx.createOscillator.bind(this.ctx);
            const origCreateBuf = this.ctx.createBufferSource.bind(this.ctx);
            const self = this;
            const wrapVoice = (node) => {
                if (!node || typeof node.start !== 'function') return node;
                const origStart = node.start.bind(node);
                const origStop = typeof node.stop === 'function' ? node.stop.bind(node) : null;
                let counted = false;
                let dropped = false;
                node.start = function(...args) {
                    const hardCap = self.getMaxVoices() + 12;
                    if (!counted && (self._activeVoices || 0) >= hardCap) {
                        dropped = true;
                        try { node.disconnect(); } catch (e) {}
                        return;
                    }
                    let onEnd = null;
                    if (!counted) {
                        counted = true;
                        self._activeVoices = (self._activeVoices || 0) + 1;
                        let released = false;
                        onEnd = () => {
                            if (released) return;
                            released = true;
                            self._activeVoices = Math.max(0, (self._activeVoices || 1) - 1);
                            try { node.disconnect(); } catch (e) {}
                        };
                        if (typeof node.addEventListener === 'function') {
                            node.addEventListener('ended', onEnd, { once: true });
                        }
                    }
                    try {
                        return origStart(...args);
                    } catch (e) {
                        if (onEnd) onEnd();
                        throw e;
                    }
                };
                if (origStop) {
                    node.stop = function(...args) {
                        if (dropped) return;
                        return origStop(...args);
                    };
                }
                return node;
            };
            this.ctx.createOscillator = () => wrapVoice(origCreateOsc());
            this.ctx.createBufferSource = () => wrapVoice(origCreateBuf());
        }

        this.masterCompressor = this.ctx.createDynamicsCompressor();
        this.masterCompressor.threshold.setValueAtTime(-15, this.ctx.currentTime);
        this.masterCompressor.knee.setValueAtTime(10, this.ctx.currentTime);
        this.masterCompressor.ratio.setValueAtTime(12, this.ctx.currentTime);
        this.masterCompressor.attack.setValueAtTime(0.003, this.ctx.currentTime);
        this.masterCompressor.release.setValueAtTime(0.25, this.ctx.currentTime);
        this.masterCompressor.connect(this.ctx.destination);

        this.menuBGM.loop = true;
        this.gameBGM.loop = true;
        this.bossBGM.loop = true;
        this.countdownSFX.loop = false;
        this.victorySFX.loop = false;

        this.menuBGM.preload = 'auto';
        this.gameBGM.preload = 'auto';
        this.bossBGM.preload = 'auto';
        this.countdownSFX.preload = 'auto';
        this.victorySFX.preload = 'auto';

        try {
            this.menuBGM.load();
            this.gameBGM.load();
            this.bossBGM.load();
            this.countdownSFX.load();
            this.victorySFX.load();
        } catch(e) {}

        this.menuBGM.muted = this.musicMuted;
        this.gameBGM.muted = this.musicMuted;
        this.bossBGM.muted = this.musicMuted;
        this.countdownSFX.muted = this.sfxMuted;
        this.victorySFX.muted = this.sfxMuted;

      this.createNoiseBuffer();
        this.prebakeAudioBuffers();
        this.playMenuMusic();
    },

    prebakeAudioBuffers() {
        // Pre-renderizza un tick di colpo generico (0.08s) in memoria evitando micro-allocazioni a ogni frame
        let sr = this.ctx.sampleRate;
        let len = Math.floor(sr * 0.08);
        this.hitBuffer = this.ctx.createBuffer(1, len, sr);
        let data = this.hitBuffer.getChannelData(0);
        for (let i = 0; i < len; i++) {
            let t = i / sr;
            let env = 1.0 - (i / len);
            data[i] = Math.sin(2 * Math.PI * (800 - t * 6000) * t) * env * 0.3;
        }
    },
    toggleMusic() {
        this.musicMuted = !this.musicMuted;
        if (this.musicMuted) {
            clearInterval(this._menuFade); clearInterval(this._gameFade); clearInterval(this._bossFade);
            this.musicNode = null;
            this.menuBGM.muted = true; this.gameBGM.muted = true; this.bossBGM.muted = true;
            this.menuBGM.pause(); this.gameBGM.pause(); this.bossBGM.pause();
        } else {
            if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
            this.menuBGM.muted = false; this.gameBGM.muted = false; this.bossBGM.muted = false;
            if (Game.state === 'MENU') this.playMenuMusic();
            else if (Game.state === 'PLAYING' || Game.state === 'PAUSED' || Game.state === 'WARPING_IN' || Game.state === 'WARPING_OUT') {
                if (Game.isBossFloor) this.playBossMusic(); else this.playGameMusic();
            }
        }
        if (typeof AppSettings !== 'undefined' && AppSettings.save) AppSettings.save();
    },
    toggleSFX() {
        this.sfxMuted = !this.sfxMuted;
        if (!this.sfxMuted && this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
        if (this.countdownSFX) this.countdownSFX.muted = this.sfxMuted;
        if (this.victorySFX) this.victorySFX.muted = this.sfxMuted;
        if (typeof AppSettings !== 'undefined' && AppSettings.save) AppSettings.save();
    },
    createNoiseBuffer() {
        let bufferSize = this.ctx.sampleRate * 2;
        this.noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        let output = this.noiseBuffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) output[i] = Math.random() * 2 - 1;
    },
    playNoise(duration, type = 'low', vol = 0.3) {
        if (!this.canSpawnVoice(1) || !this.noiseBuffer) return;
        try {
            const t = this.ctx.currentTime;
            const safeDur = Math.max(0.01, duration || 0.05);
            const safeVol = Math.max(0.011, vol || 0.3);
            let noiseSource = this.ctx.createBufferSource();
            noiseSource.buffer = this.noiseBuffer;

            let filter = this.ctx.createBiquadFilter();
            if (type === 'low') { filter.type = 'lowpass'; filter.frequency.value = 1000; }
            else if (type === 'high') { filter.type = 'highpass'; filter.frequency.value = 2000; }
            else { filter.type = 'lowpass'; filter.frequency.value = 8000; }

            let gain = this.ctx.createGain();
            gain.gain.setValueAtTime(safeVol, t);
            gain.gain.exponentialRampToValueAtTime(0.01, t + safeDur);

            noiseSource.connect(filter); filter.connect(gain); gain.connect(this.masterCompressor || this.ctx.destination);
            noiseSource.addEventListener('ended', () => {
                try { noiseSource.disconnect(); } catch(e) {}
                try { filter.disconnect(); } catch(e) {}
                try { gain.disconnect(); } catch(e) {}
            }, { once: true });
            const bufDur = this.noiseBuffer.duration || 2.0;
            const maxOff = Math.max(0, bufDur - safeDur - 0.02);
            const randOff = maxOff > 0 ? Math.random() * maxOff : 0;
            noiseSource.start(t, randOff, safeDur);
        } catch(e) {}
    },
    playHit(type) {
        if (!this.canPlay()) {
            if (this.ctx && !this.sfxMuted && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
            return;
        }
        if (!this.canSpawnVoice(type === 'player' ? 2 : 1)) return;

        let now = Date.now();
        if (type === 'player') {
            if (this._lastPlayerHitTime && now - this._lastPlayerHitTime < 40) return;
            this._lastPlayerHitTime = now;
        } else {
            if (now - this.lastHitTime < 50) {
                this.hitCount++;
                if (this.hitCount > 2) return;
            } else {
                this.lastHitTime = now;
                this.hitCount = 1;
            }
        }

        let t = this.ctx.currentTime;
        let r = 1.0 + (Math.random() * 0.15 - 0.075);
        let dest = this.masterCompressor || this.ctx.destination;

        if (type === 'enemy') {
            if (this.hitBuffer) {
                let src = this.ctx.createBufferSource();
                src.buffer = this.hitBuffer;
                src.playbackRate.setValueAtTime(r, t);
                src.connect(dest);
                src.start(t);
            } else {
                let osc = this.ctx.createOscillator(); let gain = this.ctx.createGain();
                osc.type = 'triangle'; osc.frequency.setValueAtTime(800 * r, t); osc.frequency.exponentialRampToValueAtTime(200, t + 0.1);
                gain.gain.setValueAtTime(0.1, t); gain.gain.exponentialRampToValueAtTime(0.01, t + 0.1);
                osc.connect(gain); gain.connect(dest); osc.start(t); osc.stop(t + 0.1);
            }
        } else if (type === 'shield_clang') {
            let osc1 = this.ctx.createOscillator(); let osc2 = this.ctx.createOscillator();
            let gain = this.ctx.createGain();
            osc1.type = 'triangle'; osc2.type = 'sine';
            osc1.frequency.setValueAtTime(1350 * r, t); osc1.frequency.exponentialRampToValueAtTime(520, t + 0.12);
            osc2.frequency.setValueAtTime(2120 * r, t); osc2.frequency.exponentialRampToValueAtTime(880, t + 0.12);
            gain.gain.setValueAtTime(0.14, t); gain.gain.exponentialRampToValueAtTime(0.005, t + 0.12);
            osc1.connect(gain); osc2.connect(gain); gain.connect(dest);
            osc1.start(t); osc2.start(t); osc1.stop(t + 0.12); osc2.stop(t + 0.12);
        } else if (type === 'crit') {
            let osc = this.ctx.createOscillator(); let gain = this.ctx.createGain();
            osc.type = 'triangle'; osc.frequency.setValueAtTime(900 * r, t); osc.frequency.exponentialRampToValueAtTime(100, t + 0.15);
            gain.gain.setValueAtTime(0.08, t); gain.gain.exponentialRampToValueAtTime(0.01, t + 0.15);
            osc.connect(gain); gain.connect(dest); osc.start(t); osc.stop(t + 0.15);
            let hiOsc = this.ctx.createOscillator(); let hiGain = this.ctx.createGain();
            hiOsc.type = 'sine'; hiOsc.frequency.setValueAtTime(1650 * r, t); hiOsc.frequency.exponentialRampToValueAtTime(720, t + 0.11);
            hiGain.gain.setValueAtTime(0.07, t); hiGain.gain.exponentialRampToValueAtTime(0.002, t + 0.11);
            hiOsc.connect(hiGain); hiGain.connect(dest); hiOsc.start(t); hiOsc.stop(t + 0.11);
            this.playNoise(0.1, 'high', 0.02);
        } else if (type === 'player') {
            let osc = this.ctx.createOscillator(); let gain = this.ctx.createGain();
            osc.type = 'square';
            osc.frequency.setValueAtTime(450 * r, t);
            osc.frequency.exponentialRampToValueAtTime(120, t + 0.15);

            let filter = this.ctx.createBiquadFilter();
            filter.type = 'lowpass';
            filter.frequency.setValueAtTime(2000, t);
            filter.frequency.exponentialRampToValueAtTime(300, t + 0.15);

            gain.gain.setValueAtTime(0, t);
            gain.gain.linearRampToValueAtTime(0.4, t + 0.02);
            gain.gain.exponentialRampToValueAtTime(0.01, t + 0.2);

            osc.connect(filter); filter.connect(gain); gain.connect(dest);
            osc.start(t); osc.stop(t + 0.2);

            this.playNoise(0.05, 'high', 0.1);
        }
    },
   playBreak(type) {
        if (!this.canSpawnVoice(1)) return;
        const now = Date.now();
        if (this._lastBreakTime && now - this._lastBreakTime < 70) {
            this._breakCount = (this._breakCount || 1) + 1;
            if (this._breakCount > 2) return;
        } else {
            this._lastBreakTime = now;
            this._breakCount = 1;
        }
        let t = this.ctx.currentTime;
        let dest = this.masterCompressor || this.ctx.destination;
        let r = 0.92 + Math.random() * 0.16;

        if (type === 'urn') {

            let bodyOsc = this.ctx.createOscillator(); let bodyGain = this.ctx.createGain();
            bodyOsc.type = 'triangle';
            bodyOsc.frequency.setValueAtTime(420 * r, t);
            bodyOsc.frequency.exponentialRampToValueAtTime(115, t + 0.09);
            bodyGain.gain.setValueAtTime(0.32, t);
            bodyGain.gain.exponentialRampToValueAtTime(0.005, t + 0.09);
            bodyOsc.connect(bodyGain); bodyGain.connect(dest);
            bodyOsc.start(t); bodyOsc.stop(t + 0.09);

            this.playNoise(0.14, 'high', 0.28);
            const shardFreqs = [1380, 1890, 2460];
            for (let i = 0; i < 3; i++) {
                let sOsc = this.ctx.createOscillator(); let sGain = this.ctx.createGain();
                let st = t + i * 0.022;
                sOsc.type = 'sine';
                sOsc.frequency.setValueAtTime(shardFreqs[i] * r, st);
                sOsc.frequency.exponentialRampToValueAtTime(shardFreqs[i] * 0.65, st + 0.065);
                sGain.gain.setValueAtTime(0.12, st);
                sGain.gain.exponentialRampToValueAtTime(0.003, st + 0.065);
                sOsc.connect(sGain); sGain.connect(dest);
                sOsc.start(st); sOsc.stop(st + 0.07);
            }
        } else {

            this.playNoise(0.14, 'low', 0.55);
            let osc = this.ctx.createOscillator(); let gain = this.ctx.createGain();
            osc.type = 'square';
            osc.frequency.setValueAtTime(165 * r, t);
            osc.frequency.exponentialRampToValueAtTime(42, t + 0.11);
            gain.gain.setValueAtTime(0.34, t);
            gain.gain.exponentialRampToValueAtTime(0.008, t + 0.11);
            osc.connect(gain); gain.connect(dest);
            osc.start(t); osc.stop(t + 0.11);

            if (this.noiseBuffer) {
                for (let i = 0; i < 2; i++) {
                    let st = t + i * 0.032;
                    let nSrc = this.ctx.createBufferSource(); nSrc.buffer = this.noiseBuffer;
                    let bp = this.ctx.createBiquadFilter(); bp.type = 'bandpass';
                    bp.frequency.setValueAtTime((950 + i * 420) * r, st); bp.Q.value = 3.0;
                    let nGain = this.ctx.createGain();
                    nGain.gain.setValueAtTime(0.28, st);
                    nGain.gain.exponentialRampToValueAtTime(0.005, st + 0.06);
                    nSrc.connect(bp); bp.connect(nGain); nGain.connect(dest);
                    nSrc.start(st); nSrc.stop(st + 0.065);
                }
            }
        }
    },
    playFireWall() {
        if (!this.canSpawnVoice(1)) return;
        let t = this.ctx.currentTime;
        let dest = this.masterCompressor || this.ctx.destination;

        let osc = this.ctx.createOscillator(); let oGain = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(135, t);
        osc.frequency.exponentialRampToValueAtTime(36, t + 0.38);
        oGain.gain.setValueAtTime(0.28, t);
        oGain.gain.exponentialRampToValueAtTime(0.005, t + 0.38);
        osc.connect(oGain); oGain.connect(dest);
        osc.start(t); osc.stop(t + 0.39);

        if (this.noiseBuffer) {
            let nSrc = this.ctx.createBufferSource(); nSrc.buffer = this.noiseBuffer;
            let bp = this.ctx.createBiquadFilter(); bp.type = 'bandpass';
            bp.Q.value = 1.4;
            bp.frequency.setValueAtTime(320, t);
            bp.frequency.exponentialRampToValueAtTime(1150, t + 0.14);
            bp.frequency.exponentialRampToValueAtTime(260, t + 0.45);
            let nGain = this.ctx.createGain();
            nGain.gain.setValueAtTime(0.01, t);
            nGain.gain.linearRampToValueAtTime(0.32, t + 0.06);
            nGain.gain.exponentialRampToValueAtTime(0.005, t + 0.45);
            nSrc.connect(bp); bp.connect(nGain); nGain.connect(dest);
            nSrc.start(t); nSrc.stop(t + 0.46);
        }
    },
    playProjectileNeutralize() {
        if (!this.canSpawnVoice(1)) return;
        let now = Date.now();
        if (this._lastNeutTime && now - this._lastNeutTime < 75) return;
        this._lastNeutTime = now;

        let t = this.ctx.currentTime;
        let dest = this.masterCompressor || this.ctx.destination;
        this.playNoise(0.07, 'high', 0.12);
        let osc = this.ctx.createOscillator(); let gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(920, t);
        osc.frequency.exponentialRampToValueAtTime(240, t + 0.065);
        gain.gain.setValueAtTime(0.10, t);
        gain.gain.exponentialRampToValueAtTime(0.003, t + 0.065);
        osc.connect(gain); gain.connect(dest);
        osc.start(t); osc.stop(t + 0.07);
    },
    playEnemyDeath() {
        if (!this.canSpawnVoice(1)) return;
        const now = Date.now();
        if (this._lastDeathSfxTime && now - this._lastDeathSfxTime < 65) {
            this._deathSfxCount = (this._deathSfxCount || 1) + 1;
            if (this._deathSfxCount > 2) return;
        } else {
            this._lastDeathSfxTime = now;
            this._deathSfxCount = 1;
        }
        let t = this.ctx.currentTime;
        let dest = this.masterCompressor || this.ctx.destination;
        let osc = this.ctx.createOscillator(); let gain = this.ctx.createGain();
        osc.type = 'sawtooth'; osc.frequency.setValueAtTime(300, t); osc.frequency.exponentialRampToValueAtTime(30, t + 0.3);
        gain.gain.setValueAtTime(0.2, t); gain.gain.exponentialRampToValueAtTime(0.01, t + 0.3);
        osc.connect(gain); gain.connect(dest); osc.start(t); osc.stop(t + 0.3);
        this.playNoise(0.2, 'low');
    },
    playCollect() {
        if (!this.canSpawnVoice(1)) return;
        const now = Date.now();
        if (this._lastCollectSfxTime && now - this._lastCollectSfxTime < 45) return;
        this._lastCollectSfxTime = now;
        let t = this.ctx.currentTime;
        let dest = this.masterCompressor || this.ctx.destination;
        let osc = this.ctx.createOscillator(); let gain = this.ctx.createGain();
        osc.type = 'sine'; osc.frequency.setValueAtTime(600, t); osc.frequency.linearRampToValueAtTime(1200, t + 0.1);
        gain.gain.setValueAtTime(0.2, t); gain.gain.exponentialRampToValueAtTime(0.01, t + 0.3);
        osc.connect(gain); gain.connect(dest); osc.start(t); osc.stop(t + 0.3);
    },
    playLevelUp() {
        if (!this.canPlay()) return;
        const notes = [440, 554.37, 659.25, 880];
        let t = this.ctx.currentTime;
        let dest = this.masterCompressor || this.ctx.destination;
        notes.forEach((freq, i) => {
            let osc = this.ctx.createOscillator(); let gain = this.ctx.createGain();
            osc.type = 'square'; osc.frequency.value = freq;
            gain.gain.setValueAtTime(0, t + i * 0.1); gain.gain.linearRampToValueAtTime(0.1, t + i * 0.1 + 0.05); gain.gain.exponentialRampToValueAtTime(0.01, t + i * 0.1 + 0.5);
            let filter = this.ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 2000;
            osc.connect(filter); filter.connect(gain); gain.connect(dest); osc.start(t + i * 0.1); osc.stop(t + i * 0.1 + 0.5);
        });
    },
    playRelicDrop() {
        if (!this.canPlay()) return;
        let t = this.ctx.currentTime;
        let dest = this.masterCompressor || this.ctx.destination;

        const notes = [440, 554.37, 659.25, 880, 1108.73];

        notes.forEach((freq, i) => {
            let osc = this.ctx.createOscillator();
            let gain = this.ctx.createGain();
            osc.type = 'sine';
            osc.frequency.value = freq;

            let startTime = t + i * 0.05;

            gain.gain.setValueAtTime(0, startTime);
            gain.gain.linearRampToValueAtTime(0.3, startTime + 0.02);
            gain.gain.exponentialRampToValueAtTime(0.01, startTime + 1.2);

            osc.connect(gain);
            gain.connect(dest);

            osc.start(startTime);
            osc.stop(startTime + 1.2);
        });

        this.playNoise(0.6, 'high', 0.05);
    },
    playPerfectDodge() {
        if (!this.canPlay()) return;
        let t = this.ctx.currentTime; let dur = 0.35;
        let dest = this.masterCompressor || this.ctx.destination;
        if (this.noiseBuffer) {
            let noise = this.ctx.createBufferSource(); noise.buffer = this.noiseBuffer;
            let filter = this.ctx.createBiquadFilter(); filter.type = 'bandpass';
            filter.frequency.setValueAtTime(400, t); filter.frequency.exponentialRampToValueAtTime(1500, t + dur*0.3); filter.frequency.exponentialRampToValueAtTime(400, t + dur);
            let nGain = this.ctx.createGain(); nGain.gain.setValueAtTime(0, t); nGain.gain.linearRampToValueAtTime(0.5, t + dur*0.2); nGain.gain.exponentialRampToValueAtTime(0.01, t + dur);
            noise.connect(filter); filter.connect(nGain); nGain.connect(dest); noise.start(t); noise.stop(t + dur);
        }
        let osc = this.ctx.createOscillator(); let gain = this.ctx.createGain();
        osc.type = 'sine'; osc.frequency.setValueAtTime(250, t); osc.frequency.exponentialRampToValueAtTime(50, t + dur);
        gain.gain.setValueAtTime(0, t); gain.gain.linearRampToValueAtTime(0.4, t + dur*0.2); gain.gain.exponentialRampToValueAtTime(0.01, t + dur);
        osc.connect(gain); gain.connect(dest); osc.start(t); osc.stop(t + dur);
    },
    playHover() {
        if (!this.canSpawnVoice(1)) return;
        let t = this.ctx.currentTime;
        let osc = this.ctx.createOscillator(); let gain = this.ctx.createGain();
        osc.type = 'sine'; osc.frequency.setValueAtTime(150, t); osc.frequency.exponentialRampToValueAtTime(40, t + 0.1);
        gain.gain.setValueAtTime(0.05, t); gain.gain.exponentialRampToValueAtTime(0.01, t + 0.1);
        osc.connect(gain); gain.connect(this.masterCompressor || this.ctx.destination); osc.start(t); osc.stop(t + 0.1);
    },
    playClick() {
        if (!this.canPlay()) return;
        try {
            let t = this.ctx.currentTime;
            let osc = this.ctx.createOscillator();
            let gain = this.ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(1200, t);
            osc.frequency.exponentialRampToValueAtTime(450, t + 0.04);
            gain.gain.setValueAtTime(0.14, t);
            gain.gain.exponentialRampToValueAtTime(0.001, t + 0.04);
            osc.connect(gain);
            gain.connect(this.masterCompressor || this.ctx.destination);
            osc.start(t);
            osc.stop(t + 0.04);
        } catch(e) {}
    },
    playCountdown(sec) {
        if (this.sfxMuted) return;
        const playSynthCountdown = () => {
            if (!this.ctx || this.ctx.state === 'suspended') return;
            try {
                let t = this.ctx.currentTime;
                let osc = this.ctx.createOscillator();
                let gain = this.ctx.createGain();
                osc.type = 'triangle';
                osc.frequency.setValueAtTime(800, t);
                gain.gain.setValueAtTime(0.22, t);
                gain.gain.exponentialRampToValueAtTime(0.005, t + 0.14);
                osc.connect(gain);
                gain.connect(this.masterCompressor || this.ctx.destination);
                osc.start(t);
                osc.stop(t + 0.14);
            } catch(e) {}
        };
        try {
            if (this.countdownSFX && !this.countdownSFX.error) {
                this.countdownSFX.muted = false;
                this.countdownSFX.pause();
                try { this.countdownSFX.currentTime = 0; } catch(e) {}
                let p = this.countdownSFX.play();
                if (p !== undefined) p.catch(() => playSynthCountdown());
                return;
            }
        } catch(e) {}
        playSynthCountdown();
    },
    stopCountdown() {
        try {
            if (this.countdownSFX) {
                this.countdownSFX.pause();
                this.countdownSFX.currentTime = 0;
            }
        } catch(e) {}
    },
playCoin() {
        if (!this.canSpawnVoice(1)) return;

        let now = Date.now();
        if (this._lastCoinPlayTime && now - this._lastCoinPlayTime < 35) return;
        this._lastCoinPlayTime = now;
        if (this.lastCoinTime && now - this.lastCoinTime < 300) {
            this.coinPitch = Math.min(1.4, (this.coinPitch || 1.0) + 0.03);
        } else {
            this.coinPitch = 1.0;
        }
        this.lastCoinTime = now;

        let t = this.ctx.currentTime;
        let osc = this.ctx.createOscillator();
        let gain = this.ctx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(987.77 * this.coinPitch, t);
        osc.frequency.setValueAtTime(1318.51 * this.coinPitch, t + 0.03);

        // FIX AUDIO: Inviluppo ultra-rapido e volume dimezzato (0.04) per evitare il clipping da sovrapposizione
        gain.gain.setValueAtTime(0, t);
        gain.gain.linearRampToValueAtTime(0.04, t + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.15);

        osc.connect(gain);
        gain.connect(this.masterCompressor ? this.masterCompressor : this.ctx.destination);

        osc.start(t);
        osc.stop(t + 0.2);
    },

    playCrystalDrop() {
        if (!this.canPlay()) return;
        let t = this.ctx.currentTime + 0.08;
        let dest = this.masterCompressor ? this.masterCompressor : this.ctx.destination;

        const freqs = [587.33, 880.0, 1174.66, 1479.98, 1760.0, 2349.32];
        for (let i = 0; i < freqs.length; i++) {
            let osc = this.ctx.createOscillator();
            let gain = this.ctx.createGain();
            osc.type = i % 2 === 0 ? 'sine' : 'triangle';
            let start = t + i * 0.055;
            osc.frequency.setValueAtTime(freqs[i], start);
            osc.frequency.exponentialRampToValueAtTime(freqs[i] * 1.015, start + 0.75);
            gain.gain.setValueAtTime(0.001, start);
            gain.gain.linearRampToValueAtTime(0.24 / (i * 0.25 + 1), start + 0.015);
            gain.gain.exponentialRampToValueAtTime(0.001, start + 0.80);
            osc.connect(gain);
            gain.connect(dest);
            osc.start(start);
            osc.stop(start + 0.82);
        }
    },

   playObeliskCapture(dt) {
        if (!this.canPlay()) return;

        if (this.captureTimer === undefined) this.captureTimer = 0;
        this.captureTimer -= dt;

        if (this.captureTimer <= 0) {
            this.captureTimer = 0.3;

            let t = this.ctx.currentTime;
            let osc = this.ctx.createOscillator();
            let gain = this.ctx.createGain();

            osc.type = 'triangle';
            osc.frequency.setValueAtTime(150, t);
            osc.frequency.exponentialRampToValueAtTime(300, t + 0.25);

            gain.gain.setValueAtTime(0.0, t);
            gain.gain.linearRampToValueAtTime(0.05, t + 0.1);
            gain.gain.exponentialRampToValueAtTime(0.01, t + 0.3);

            osc.connect(gain);
            gain.connect(this.masterCompressor ? this.masterCompressor : this.ctx.destination);

            osc.start(t);
            osc.stop(t + 0.3);
        }
    },

    playBiomeTransition(themeIdx) {
        if (!this.canPlay()) return;
        const now = Date.now();
        if (this._lastBiomeTransTime && now - this._lastBiomeTransTime < 400) return;
        this._lastBiomeTransTime = now;

        const dest = this.masterCompressor || this.ctx.destination;
        const t = this.ctx.currentTime + 0.06;

        // Layer 1: Bandpass noise whoosh tailored to the incoming biome
        if (this.noiseBuffer) {
            const src = this.ctx.createBufferSource();
            src.buffer = this.noiseBuffer;
            const bp = this.ctx.createBiquadFilter();
            bp.type = 'bandpass';
            const nGain = this.ctx.createGain();
            if (themeIdx === 1) {
                bp.Q.value = 1.6;
                bp.frequency.setValueAtTime(140, t);
                bp.frequency.exponentialRampToValueAtTime(920, t + 0.35);
                bp.frequency.exponentialRampToValueAtTime(240, t + 0.95);
                nGain.gain.setValueAtTime(0.001, t);
                nGain.gain.linearRampToValueAtTime(0.16, t + 0.18);
                nGain.gain.exponentialRampToValueAtTime(0.001, t + 0.95);
            } else if (themeIdx === 2) {
                bp.Q.value = 2.4;
                bp.frequency.setValueAtTime(900, t);
                bp.frequency.exponentialRampToValueAtTime(4200, t + 0.32);
                bp.frequency.exponentialRampToValueAtTime(1800, t + 0.95);
                nGain.gain.setValueAtTime(0.001, t);
                nGain.gain.linearRampToValueAtTime(0.12, t + 0.14);
                nGain.gain.exponentialRampToValueAtTime(0.001, t + 0.95);
            } else {
                bp.Q.value = 1.4;
                bp.frequency.setValueAtTime(260, t);
                bp.frequency.exponentialRampToValueAtTime(1450, t + 0.30);
                bp.frequency.exponentialRampToValueAtTime(520, t + 0.92);
                nGain.gain.setValueAtTime(0.001, t);
                nGain.gain.linearRampToValueAtTime(0.14, t + 0.15);
                nGain.gain.exponentialRampToValueAtTime(0.001, t + 0.92);
            }
            src.connect(bp); bp.connect(nGain); nGain.connect(dest);
            src.start(t); src.stop(t + 0.98);
        }

        // Layer 2: Dimensional harmonic swell
        const swellOsc = this.ctx.createOscillator();
        const swellGain = this.ctx.createGain();
        if (themeIdx === 1) {
            swellOsc.type = 'sawtooth';
            const lp = this.ctx.createBiquadFilter();
            lp.type = 'lowpass';
            lp.frequency.setValueAtTime(420, t);
            lp.frequency.exponentialRampToValueAtTime(110, t + 0.85);
            swellOsc.frequency.setValueAtTime(92, t);
            swellOsc.frequency.exponentialRampToValueAtTime(48, t + 0.85);
            swellGain.gain.setValueAtTime(0.001, t);
            swellGain.gain.linearRampToValueAtTime(0.16, t + 0.10);
            swellGain.gain.exponentialRampToValueAtTime(0.001, t + 0.85);
            swellOsc.connect(lp); lp.connect(swellGain); swellGain.connect(dest);
        } else if (themeIdx === 2) {
            swellOsc.type = 'sine';
            swellOsc.frequency.setValueAtTime(146.8, t);
            swellOsc.frequency.exponentialRampToValueAtTime(220, t + 0.80);
            swellGain.gain.setValueAtTime(0.001, t);
            swellGain.gain.linearRampToValueAtTime(0.13, t + 0.12);
            swellGain.gain.exponentialRampToValueAtTime(0.001, t + 0.85);
            swellOsc.connect(swellGain); swellGain.connect(dest);
        } else {
            swellOsc.type = 'triangle';
            swellOsc.frequency.setValueAtTime(110, t);
            swellOsc.frequency.exponentialRampToValueAtTime(165, t + 0.35);
            swellOsc.frequency.exponentialRampToValueAtTime(130.8, t + 0.82);
            swellGain.gain.setValueAtTime(0.001, t);
            swellGain.gain.linearRampToValueAtTime(0.14, t + 0.12);
            swellGain.gain.exponentialRampToValueAtTime(0.001, t + 0.85);
            swellOsc.connect(swellGain); swellGain.connect(dest);
        }
        swellOsc.start(t); swellOsc.stop(t + 0.88);

        // Layer 3: Elemental flourish arpeggio
        if (themeIdx === 1) {
            const notes = [146.83, 220.00, 277.18];
            for (let i = 0; i < notes.length; i++) {
                const st = t + 0.12 + i * 0.10;
                const osc = this.ctx.createOscillator();
                const lp = this.ctx.createBiquadFilter();
                const gain = this.ctx.createGain();
                osc.type = 'sawtooth';
                osc.frequency.setValueAtTime(notes[i], st);
                lp.type = 'lowpass';
                lp.frequency.setValueAtTime(980, st);
                lp.frequency.exponentialRampToValueAtTime(320, st + 0.50);
                gain.gain.setValueAtTime(0.001, st);
                gain.gain.linearRampToValueAtTime(0.10 / (1 + i * 0.18), st + 0.025);
                gain.gain.exponentialRampToValueAtTime(0.001, st + 0.52);
                osc.connect(lp); lp.connect(gain); gain.connect(dest);
                osc.start(st); osc.stop(st + 0.55);
            }
        } else if (themeIdx === 2) {
            const notes = [880.00, 1174.66, 1479.98, 1760.00, 2349.32];
            for (let i = 0; i < notes.length; i++) {
                const st = t + 0.12 + i * 0.065;
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                osc.type = 'sine';
                osc.frequency.setValueAtTime(notes[i], st);
                osc.frequency.exponentialRampToValueAtTime(notes[i] * 1.012, st + 0.55);
                gain.gain.setValueAtTime(0.001, st);
                gain.gain.linearRampToValueAtTime(0.095 / (1 + i * 0.15), st + 0.015);
                gain.gain.exponentialRampToValueAtTime(0.001, st + 0.58);
                osc.connect(gain); gain.connect(dest);
                osc.start(st); osc.stop(st + 0.60);
            }
        } else {
            const notes = [293.66, 369.99, 440.00, 587.33];
            for (let i = 0; i < notes.length; i++) {
                const st = t + 0.12 + i * 0.085;
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                osc.type = i % 2 === 0 ? 'triangle' : 'sine';
                osc.frequency.setValueAtTime(notes[i], st);
                gain.gain.setValueAtTime(0.001, st);
                gain.gain.linearRampToValueAtTime(0.11 / (1 + i * 0.15), st + 0.02);
                gain.gain.exponentialRampToValueAtTime(0.001, st + 0.52);
                osc.connect(gain); gain.connect(dest);
                osc.start(st); osc.stop(st + 0.55);
            }
        }
    },

    playTotemSummon(type = 'red') {
        if (!this.canSpawnVoice(2, 2)) return;
        const dest = this.masterCompressor || this.ctx.destination;
        const t = this.ctx.currentTime;

        // 1. Stone emergence rumble (noise + sub thump)
        if (this.noiseBuffer) {
            const src = this.ctx.createBufferSource();
            src.buffer = this.noiseBuffer;
            const lp = this.ctx.createBiquadFilter();
            lp.type = 'lowpass';
            lp.frequency.setValueAtTime(340, t);
            lp.frequency.exponentialRampToValueAtTime(110, t + 0.36);
            const ng = this.ctx.createGain();
            ng.gain.setValueAtTime(0.001, t);
            ng.gain.linearRampToValueAtTime(0.24, t + 0.05);
            ng.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
            src.connect(lp); lp.connect(ng); ng.connect(dest);
            src.start(t); src.stop(t + 0.40);
        }
        const sub = this.ctx.createOscillator();
        const subG = this.ctx.createGain();
        sub.type = 'triangle';
        sub.frequency.setValueAtTime(88, t);
        sub.frequency.exponentialRampToValueAtTime(52, t + 0.28);
        subG.gain.setValueAtTime(0.001, t);
        subG.gain.linearRampToValueAtTime(0.26, t + 0.03);
        subG.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
        sub.connect(subG); subG.connect(dest);
        sub.start(t); sub.stop(t + 0.34);

        // 2. Elemental harmonic chime
        const notes = type === 'chroma'
            ? [261.63, 392.0, 523.25, 783.99]
            : (type === 'red'
                ? [196.0, 293.66, 440.0]
                : (type === 'blue' ? [523.25, 783.99, 1046.5] : [329.63, 493.88, 659.25]));
        for (let i = 0; i < notes.length; i++) {
            const st = t + 0.05 + i * 0.045;
            const osc = this.ctx.createOscillator();
            const g = this.ctx.createGain();
            osc.type = type === 'chroma' ? (i % 2 === 0 ? 'triangle' : 'sine') : (type === 'red' ? 'sawtooth' : (type === 'blue' ? 'sine' : 'triangle'));
            osc.frequency.setValueAtTime(notes[i], st);
            g.gain.setValueAtTime(0.001, st);
            g.gain.linearRampToValueAtTime(0.085 / (1 + i * 0.18), st + 0.015);
            g.gain.exponentialRampToValueAtTime(0.001, st + (type === 'chroma' ? 0.44 : 0.34));
            if (type === 'red') {
                const lp = this.ctx.createBiquadFilter();
                lp.type = 'lowpass';
                lp.frequency.setValueAtTime(1100, st);
                osc.connect(lp); lp.connect(g);
            } else {
                osc.connect(g);
            }
            g.connect(dest);
            osc.start(st); osc.stop(st + (type === 'chroma' ? 0.46 : 0.36));
        }
    },

    playTotemPulse(type = 'red') {
        if (!this.canSpawnVoice(1, 2)) return;
        const now = Date.now();
        if (this._lastTotemPulseMs && now - this._lastTotemPulseMs < 95) return;
        this._lastTotemPulseMs = now;
        const dest = this.masterCompressor || this.ctx.destination;
        const t = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = type === 'red' ? 'triangle' : 'sine';
        const f0 = type === 'chroma' ? 460 : (type === 'red' ? 210 : (type === 'blue' ? 520 : 390));
        const f1 = type === 'chroma' ? 230 : (type === 'red' ? 95 : (type === 'blue' ? 280 : 240));
        osc.frequency.setValueAtTime(f0, t);
        osc.frequency.exponentialRampToValueAtTime(f1, t + 0.24);
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.09, t + 0.018);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
        osc.connect(g); g.connect(dest);
        osc.start(t); osc.stop(t + 0.28);
        if (type === 'chroma') {
            const osc2 = this.ctx.createOscillator();
            const g2 = this.ctx.createGain();
            osc2.type = 'triangle';
            osc2.frequency.setValueAtTime(690, t + 0.02);
            osc2.frequency.exponentialRampToValueAtTime(345, t + 0.26);
            g2.gain.setValueAtTime(0.001, t + 0.02);
            g2.gain.linearRampToValueAtTime(0.055, t + 0.04);
            g2.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
            osc2.connect(g2); g2.connect(dest);
            osc2.start(t + 0.02); osc2.stop(t + 0.30);
        }
    },

    playTotemSink() {
        if (!this.canSpawnVoice(1, 2)) return;
        const dest = this.masterCompressor || this.ctx.destination;
        const t = this.ctx.currentTime;
        if (this.noiseBuffer) {
            const src = this.ctx.createBufferSource();
            src.buffer = this.noiseBuffer;
            const lp = this.ctx.createBiquadFilter();
            lp.type = 'lowpass';
            lp.frequency.setValueAtTime(260, t);
            lp.frequency.exponentialRampToValueAtTime(85, t + 0.36);
            const ng = this.ctx.createGain();
            ng.gain.setValueAtTime(0.001, t);
            ng.gain.linearRampToValueAtTime(0.16, t + 0.04);
            ng.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
            src.connect(lp); lp.connect(ng); ng.connect(dest);
            src.start(t); src.stop(t + 0.40);
        }
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(140, t);
        osc.frequency.exponentialRampToValueAtTime(55, t + 0.34);
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.12, t + 0.03);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
        osc.connect(g); g.connect(dest);
        osc.start(t); osc.stop(t + 0.38);
    },

    playPrismaticSurge() {
        if (!this.canSpawnVoice(2, 4)) return;
        const dest = this.masterCompressor || this.ctx.destination;
        const t = this.ctx.currentTime;
        const chord = [392.0, 523.25, 659.25, 783.99];
        for (let i = 0; i < chord.length; i++) {
            const st = t + i * 0.03;
            const osc = this.ctx.createOscillator();
            const g = this.ctx.createGain();
            osc.type = i % 2 === 0 ? 'triangle' : 'sine';
            osc.frequency.setValueAtTime(chord[i], st);
            osc.frequency.exponentialRampToValueAtTime(chord[i] * 1.12, st + 0.28);
            g.gain.setValueAtTime(0.001, st);
            g.gain.linearRampToValueAtTime(0.11 / (1 + i * 0.2), st + 0.015);
            g.gain.exponentialRampToValueAtTime(0.001, st + 0.32);
            osc.connect(g); g.connect(dest);
            osc.start(st); osc.stop(st + 0.34);
        }
    },

    playEnvironmentSound(envType, isMoving, dt) {
        if (!this.canSpawnVoice(1, 1) || !this.noiseBuffer) return;
        if (this.envSoundTimer === undefined) this.envSoundTimer = 0;
        this.envSoundTimer -= dt;
        if (this.envSoundTimer > 0) return;

        let t = this.ctx.currentTime;
        let dest = this.masterCompressor || this.ctx.destination;
        let r = 0.92 + Math.random() * 0.16;

        if (envType === 'water') {
            if (isMoving) {
                this.envSoundTimer = MathUtils.randomRange(0.22, 0.32);

                let src = this.ctx.createBufferSource(); src.buffer = this.noiseBuffer;
                let filter = this.ctx.createBiquadFilter(); filter.type = 'bandpass';
                filter.Q.value = 1.8;
                filter.frequency.setValueAtTime(380, t);
                filter.frequency.exponentialRampToValueAtTime(1180, t + 0.15);
                let gain = this.ctx.createGain();
                gain.gain.setValueAtTime(0.001, t);
                gain.gain.linearRampToValueAtTime(0.095, t + 0.014);
                gain.gain.exponentialRampToValueAtTime(0.003, t + 0.15);
                src.connect(filter); filter.connect(gain); gain.connect(dest);
                src.start(t); src.stop(t + 0.16);

                let src2 = this.ctx.createBufferSource(); src2.buffer = this.noiseBuffer;
                let f2 = this.ctx.createBiquadFilter(); f2.type = 'bandpass';
                f2.Q.value = 2.0;
                f2.frequency.setValueAtTime(650, t + 0.055);
                f2.frequency.exponentialRampToValueAtTime(1550, t + 0.155);
                let g2 = this.ctx.createGain();
                g2.gain.setValueAtTime(0.001, t + 0.055);
                g2.gain.linearRampToValueAtTime(0.055, t + 0.07);
                g2.gain.exponentialRampToValueAtTime(0.002, t + 0.155);
                src2.connect(f2); f2.connect(g2); g2.connect(dest);
                src2.start(t + 0.055); src2.stop(t + 0.165);

                let osc = this.ctx.createOscillator(); let oGain = this.ctx.createGain();
                osc.type = 'sine';
                osc.frequency.setValueAtTime(260 * r, t);
                osc.frequency.exponentialRampToValueAtTime(590 * r, t + 0.085);
                oGain.gain.setValueAtTime(0.048, t);
                oGain.gain.exponentialRampToValueAtTime(0.001, t + 0.085);
                osc.connect(oGain); oGain.connect(dest);
                osc.start(t); osc.stop(t + 0.09);

                let osc2 = this.ctx.createOscillator(); let oGain2 = this.ctx.createGain();
                osc2.type = 'sine';
                osc2.frequency.setValueAtTime(420 * r, t + 0.045);
                osc2.frequency.exponentialRampToValueAtTime(920 * r, t + 0.12);
                oGain2.gain.setValueAtTime(0.035, t + 0.045);
                oGain2.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
                osc2.connect(oGain2); oGain2.connect(dest);
                osc2.start(t + 0.045); osc2.stop(t + 0.125);
            } else {
                this.envSoundTimer = MathUtils.randomRange(0.60, 1.05);

                let src = this.ctx.createBufferSource(); src.buffer = this.noiseBuffer;
                let filter = this.ctx.createBiquadFilter(); filter.type = 'bandpass';
                filter.Q.value = 2.2;
                filter.frequency.setValueAtTime(600, t);
                let gain = this.ctx.createGain();
                gain.gain.setValueAtTime(0.001, t);
                gain.gain.linearRampToValueAtTime(0.018, t + 0.04);
                gain.gain.exponentialRampToValueAtTime(0.001, t + 0.20);
                src.connect(filter); filter.connect(gain); gain.connect(dest);
                src.start(t); src.stop(t + 0.21);

                let osc = this.ctx.createOscillator(); let oGain = this.ctx.createGain();
                osc.type = 'sine';
                osc.frequency.setValueAtTime(310 * r, t);
                osc.frequency.exponentialRampToValueAtTime(540 * r, t + 0.10);
                oGain.gain.setValueAtTime(0.018, t);
                oGain.gain.exponentialRampToValueAtTime(0.001, t + 0.10);
                osc.connect(oGain); oGain.connect(dest);
                osc.start(t); osc.stop(t + 0.105);

                let osc2 = this.ctx.createOscillator(); let oGain2 = this.ctx.createGain();
                osc2.type = 'sine';
                osc2.frequency.setValueAtTime(520 * r, t + 0.06);
                osc2.frequency.exponentialRampToValueAtTime(780 * r, t + 0.14);
                oGain2.gain.setValueAtTime(0.012, t + 0.06);
                oGain2.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
                osc2.connect(oGain2); oGain2.connect(dest);
                osc2.start(t + 0.06); osc2.stop(t + 0.145);
            }
        } else if (envType === 'lava') {
            this.envSoundTimer = isMoving ? MathUtils.randomRange(0.18, 0.26) : MathUtils.randomRange(0.36, 0.54);

            let rumble = this.ctx.createOscillator();
            let lp = this.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(240, t);
            let rGain = this.ctx.createGain();
            rumble.type = 'sawtooth';
            rumble.frequency.setValueAtTime(72 * r, t);
            rumble.frequency.exponentialRampToValueAtTime(26, t + 0.20);
            rGain.gain.setValueAtTime(isMoving ? 0.11 : 0.06, t);
            rGain.gain.exponentialRampToValueAtTime(0.003, t + 0.20);
            rumble.connect(lp); lp.connect(rGain); rGain.connect(dest);
            rumble.start(t); rumble.stop(t + 0.21);

            let popOsc = this.ctx.createOscillator(); let pGain = this.ctx.createGain();
            popOsc.type = 'triangle';
            popOsc.frequency.setValueAtTime(95 * r, t);
            popOsc.frequency.exponentialRampToValueAtTime(260 * r, t + 0.055);
            popOsc.frequency.exponentialRampToValueAtTime(55, t + 0.14);
            pGain.gain.setValueAtTime(0.001, t);
            pGain.gain.linearRampToValueAtTime(isMoving ? 0.085 : 0.05, t + 0.02);
            pGain.gain.exponentialRampToValueAtTime(0.002, t + 0.14);
            popOsc.connect(pGain); pGain.connect(dest);
            popOsc.start(t); popOsc.stop(t + 0.145);

            let src = this.ctx.createBufferSource(); src.buffer = this.noiseBuffer;
            let filter = this.ctx.createBiquadFilter(); filter.type = 'bandpass';
            filter.Q.value = 1.5;
            filter.frequency.setValueAtTime(1600, t);
            filter.frequency.exponentialRampToValueAtTime(3400, t + 0.18);
            let gain = this.ctx.createGain();
            gain.gain.setValueAtTime(isMoving ? 0.075 : 0.038, t);
            gain.gain.exponentialRampToValueAtTime(0.002, t + 0.18);
            src.connect(filter); filter.connect(gain); gain.connect(dest);
            src.start(t); src.stop(t + 0.19);
        } else if (envType === 'ice') {
            if (!isMoving) { this.envSoundTimer = 0.1; return; }
            this.envSoundTimer = MathUtils.randomRange(0.20, 0.30);

            let src = this.ctx.createBufferSource(); src.buffer = this.noiseBuffer;
            let filter = this.ctx.createBiquadFilter(); filter.type = 'bandpass';
            filter.Q.value = 3.2;
            filter.frequency.setValueAtTime(3200, t);
            filter.frequency.linearRampToValueAtTime(4600, t + 0.11);
            let gain = this.ctx.createGain();
            gain.gain.setValueAtTime(0.048, t);
            gain.gain.exponentialRampToValueAtTime(0.002, t + 0.11);
            src.connect(filter); filter.connect(gain); gain.connect(dest);
            src.start(t); src.stop(t + 0.12);

            let osc = this.ctx.createOscillator(); let oGain = this.ctx.createGain();
            osc.type = 'sine';
            let iceFreq1 = MathUtils.randomRange(1850, 2200);
            osc.frequency.setValueAtTime(iceFreq1, t);
            osc.frequency.exponentialRampToValueAtTime(2600 * r, t + 0.08);
            oGain.gain.setValueAtTime(0.020, t);
            oGain.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
            osc.connect(oGain); oGain.connect(dest);
            osc.start(t); osc.stop(t + 0.085);

            let osc2 = this.ctx.createOscillator(); let oGain2 = this.ctx.createGain();
            osc2.type = 'sine';
            let iceFreq2 = MathUtils.randomRange(2750, 3150);
            osc2.frequency.setValueAtTime(iceFreq2, t);
            osc2.frequency.exponentialRampToValueAtTime(3600 * r, t + 0.065);
            oGain2.gain.setValueAtTime(0.014, t);
            oGain2.gain.exponentialRampToValueAtTime(0.001, t + 0.065);
            osc2.connect(oGain2); oGain2.connect(dest);
            osc2.start(t); osc2.stop(t + 0.07);
        }
    },

    playPitSplash(envType, isDash = false) {
        if (!this.canSpawnVoice(1, 2)) return;
        const now = Date.now();
        if (this._lastPitSplashTime && now - this._lastPitSplashTime < 180) return;
        this._lastPitSplashTime = now;

        let t = this.ctx.currentTime;
        let dest = this.masterCompressor || this.ctx.destination;

        if (envType === 'water') {
            let bodyOsc = this.ctx.createOscillator(); let bodyGain = this.ctx.createGain();
            bodyOsc.type = 'sine';
            bodyOsc.frequency.setValueAtTime(195, t);
            bodyOsc.frequency.exponentialRampToValueAtTime(52, t + 0.18);
            bodyGain.gain.setValueAtTime(isDash ? 0.22 : 0.14, t);
            bodyGain.gain.exponentialRampToValueAtTime(0.002, t + 0.18);
            bodyOsc.connect(bodyGain); bodyGain.connect(dest);
            bodyOsc.start(t); bodyOsc.stop(t + 0.19);

            if (this.noiseBuffer) {
                let src = this.ctx.createBufferSource(); src.buffer = this.noiseBuffer;
                let bp = this.ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.4;
                bp.frequency.setValueAtTime(320, t);
                bp.frequency.exponentialRampToValueAtTime(1650, t + 0.22);
                let nGain = this.ctx.createGain();
                nGain.gain.setValueAtTime(0.001, t);
                nGain.gain.linearRampToValueAtTime(isDash ? 0.20 : 0.13, t + 0.02);
                nGain.gain.exponentialRampToValueAtTime(0.002, t + 0.22);
                src.connect(bp); bp.connect(nGain); nGain.connect(dest);
                src.start(t); src.stop(t + 0.23);
            }

            const dropFreqs = [360, 520, 740];
            for (let i = 0; i < dropFreqs.length; i++) {
                let st = t + i * 0.038;
                let dOsc = this.ctx.createOscillator(); let dGain = this.ctx.createGain();
                dOsc.type = 'sine';
                dOsc.frequency.setValueAtTime(dropFreqs[i], st);
                dOsc.frequency.exponentialRampToValueAtTime(dropFreqs[i] * 1.75, st + 0.07);
                dGain.gain.setValueAtTime(isDash ? 0.06 : 0.045, st);
                dGain.gain.exponentialRampToValueAtTime(0.001, st + 0.07);
                dOsc.connect(dGain); dGain.connect(dest);
                dOsc.start(st); dOsc.stop(st + 0.075);
            }
        } else if (envType === 'lava') {
            let impOsc = this.ctx.createOscillator(); let impGain = this.ctx.createGain();
            impOsc.type = 'sawtooth';
            impOsc.frequency.setValueAtTime(110, t);
            impOsc.frequency.exponentialRampToValueAtTime(28, t + 0.24);
            impGain.gain.setValueAtTime(isDash ? 0.24 : 0.16, t);
            impGain.gain.exponentialRampToValueAtTime(0.003, t + 0.24);
            impOsc.connect(impGain); impGain.connect(dest);
            impOsc.start(t); impOsc.stop(t + 0.25);

            if (this.noiseBuffer) {
                let src = this.ctx.createBufferSource(); src.buffer = this.noiseBuffer;
                let bp = this.ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.1;
                bp.frequency.setValueAtTime(280, t);
                bp.frequency.exponentialRampToValueAtTime(1900, t + 0.26);
                let nGain = this.ctx.createGain();
                nGain.gain.setValueAtTime(0.001, t);
                nGain.gain.linearRampToValueAtTime(isDash ? 0.22 : 0.14, t + 0.025);
                nGain.gain.exponentialRampToValueAtTime(0.003, t + 0.26);
                src.connect(bp); bp.connect(nGain); nGain.connect(dest);
                src.start(t); src.stop(t + 0.27);
            }

            let popOsc = this.ctx.createOscillator(); let popGain = this.ctx.createGain();
            popOsc.type = 'triangle';
            popOsc.frequency.setValueAtTime(130, t);
            popOsc.frequency.exponentialRampToValueAtTime(310, t + 0.07);
            popOsc.frequency.exponentialRampToValueAtTime(60, t + 0.18);
            popGain.gain.setValueAtTime(0.001, t);
            popGain.gain.linearRampToValueAtTime(isDash ? 0.14 : 0.10, t + 0.02);
            popGain.gain.exponentialRampToValueAtTime(0.002, t + 0.18);
            popOsc.connect(popGain); popGain.connect(dest);
            popOsc.start(t); popOsc.stop(t + 0.19);
        } else if (envType === 'ice') {
            let impOsc = this.ctx.createOscillator(); let impGain = this.ctx.createGain();
            impOsc.type = 'triangle';
            impOsc.frequency.setValueAtTime(1500, t);
            impOsc.frequency.exponentialRampToValueAtTime(620, t + 0.08);
            impGain.gain.setValueAtTime(isDash ? 0.16 : 0.11, t);
            impGain.gain.exponentialRampToValueAtTime(0.002, t + 0.08);
            impOsc.connect(impGain); impGain.connect(dest);
            impOsc.start(t); impOsc.stop(t + 0.085);

            let resOsc = this.ctx.createOscillator(); let resGain = this.ctx.createGain();
            resOsc.type = 'sine';
            resOsc.frequency.setValueAtTime(2400, t);
            resOsc.frequency.exponentialRampToValueAtTime(3200, t + 0.12);
            resGain.gain.setValueAtTime(isDash ? 0.08 : 0.05, t);
            resGain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
            resOsc.connect(resGain); resGain.connect(dest);
            resOsc.start(t); resOsc.stop(t + 0.125);
        }
    },

    playLavaBurn() {
        if (!this.canSpawnVoice(1, 2)) return;
        const now = Date.now();
        if (this._lastLavaBurnTime && now - this._lastLavaBurnTime < 120) return;
        this._lastLavaBurnTime = now;

        let t = this.ctx.currentTime;
        let dest = this.masterCompressor || this.ctx.destination;

        let flare = this.ctx.createOscillator(); let fGain = this.ctx.createGain();
        flare.type = 'sawtooth';
        flare.frequency.setValueAtTime(150, t);
        flare.frequency.exponentialRampToValueAtTime(42, t + 0.22);
        fGain.gain.setValueAtTime(0.22, t);
        fGain.gain.exponentialRampToValueAtTime(0.003, t + 0.22);
        flare.connect(fGain); fGain.connect(dest);
        flare.start(t); flare.stop(t + 0.23);

        if (this.noiseBuffer) {
            let src = this.ctx.createBufferSource(); src.buffer = this.noiseBuffer;
            let bp = this.ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.3;
            bp.frequency.setValueAtTime(900, t);
            bp.frequency.exponentialRampToValueAtTime(2800, t + 0.24);
            let nGain = this.ctx.createGain();
            nGain.gain.setValueAtTime(0.001, t);
            nGain.gain.linearRampToValueAtTime(0.18, t + 0.02);
            nGain.gain.exponentialRampToValueAtTime(0.003, t + 0.24);
            src.connect(bp); bp.connect(nGain); nGain.connect(dest);
            src.start(t); src.stop(t + 0.25);
        }

        let alertOsc = this.ctx.createOscillator(); let aGain = this.ctx.createGain();
        alertOsc.type = 'triangle';
        alertOsc.frequency.setValueAtTime(580, t);
        alertOsc.frequency.exponentialRampToValueAtTime(240, t + 0.12);
        aGain.gain.setValueAtTime(0.12, t);
        aGain.gain.exponentialRampToValueAtTime(0.002, t + 0.12);
        alertOsc.connect(aGain); aGain.connect(dest);
        alertOsc.start(t); alertOsc.stop(t + 0.125);
    },

    playShieldUp(isSeismic = false) {
        if (!this.canSpawnVoice(2, 2)) return;
        let t = this.ctx.currentTime;
        let dest = this.masterCompressor || this.ctx.destination;

        let osc1 = this.ctx.createOscillator(); let g1 = this.ctx.createGain();
        osc1.type = 'sine';
        osc1.frequency.setValueAtTime(320, t);
        osc1.frequency.exponentialRampToValueAtTime(960, t + 0.22);
        g1.gain.setValueAtTime(0.001, t);
        g1.gain.linearRampToValueAtTime(0.16, t + 0.02);
        g1.gain.exponentialRampToValueAtTime(0.002, t + 0.22);
        osc1.connect(g1); g1.connect(dest);
        osc1.start(t); osc1.stop(t + 0.23);

        let osc2 = this.ctx.createOscillator(); let g2 = this.ctx.createGain();
        osc2.type = 'triangle';
        osc2.frequency.setValueAtTime(480, t);
        osc2.frequency.exponentialRampToValueAtTime(1440, t + 0.22);
        g2.gain.setValueAtTime(0.001, t);
        g2.gain.linearRampToValueAtTime(0.12, t + 0.025);
        g2.gain.exponentialRampToValueAtTime(0.002, t + 0.22);
        osc2.connect(g2); g2.connect(dest);
        osc2.start(t); osc2.stop(t + 0.23);

        if (this.noiseBuffer) {
            let src = this.ctx.createBufferSource(); src.buffer = this.noiseBuffer;
            let bp = this.ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 2.2;
            bp.frequency.setValueAtTime(900, t);
            bp.frequency.exponentialRampToValueAtTime(3200, t + 0.20);
            let nGain = this.ctx.createGain();
            nGain.gain.setValueAtTime(0.08, t);
            nGain.gain.exponentialRampToValueAtTime(0.002, t + 0.20);
            src.connect(bp); bp.connect(nGain); nGain.connect(dest);
            src.start(t); src.stop(t + 0.21);
        }

        if (isSeismic) {
            let subOsc = this.ctx.createOscillator(); let subGain = this.ctx.createGain();
            subOsc.type = 'sine';
            subOsc.frequency.setValueAtTime(140, t);
            subOsc.frequency.exponentialRampToValueAtTime(32, t + 0.28);
            subGain.gain.setValueAtTime(0.28, t);
            subGain.gain.exponentialRampToValueAtTime(0.003, t + 0.28);
            subOsc.connect(subGain); subGain.connect(dest);
            subOsc.start(t); subOsc.stop(t + 0.29);
        }
    },

    playShieldAbsorb(kind = 'projectile', stacks = 1) {
        if (!this.canSpawnVoice(2, 2)) return;
        const now = Date.now();
        if (kind === 'pool') {
            if (this._lastShieldPoolTime && now - this._lastShieldPoolTime < 320) return;
            this._lastShieldPoolTime = now;
        } else {
            if (this._lastShieldProjTime && now - this._lastShieldProjTime < 55) return;
            this._lastShieldProjTime = now;
        }

        const t = this.ctx.currentTime;
        const dest = this.masterCompressor || this.ctx.destination;
        const clampedStacks = Math.max(0, Math.min(12, stacks || 0));
        const pitch = 1.0 + clampedStacks * 0.045;
        const jitter = 0.97 + Math.random() * 0.06;

        if (kind === 'pool') {
            const o1 = this.ctx.createOscillator(), g1 = this.ctx.createGain();
            o1.type = 'sine';
            o1.frequency.setValueAtTime(210 * jitter, t);
            o1.frequency.exponentialRampToValueAtTime(520 * pitch * jitter, t + 0.22);
            g1.gain.setValueAtTime(0.001, t);
            g1.gain.linearRampToValueAtTime(0.11, t + 0.03);
            g1.gain.exponentialRampToValueAtTime(0.002, t + 0.22);
            o1.connect(g1); g1.connect(dest);
            o1.start(t); o1.stop(t + 0.23);

            const o2 = this.ctx.createOscillator(), g2 = this.ctx.createGain();
            o2.type = 'triangle';
            o2.frequency.setValueAtTime(420 * jitter, t);
            o2.frequency.exponentialRampToValueAtTime(960 * pitch * jitter, t + 0.20);
            g2.gain.setValueAtTime(0.001, t);
            g2.gain.linearRampToValueAtTime(0.055, t + 0.025);
            g2.gain.exponentialRampToValueAtTime(0.002, t + 0.20);
            o2.connect(g2); g2.connect(dest);
            o2.start(t); o2.stop(t + 0.21);

            if (this.noiseBuffer) {
                const src = this.ctx.createBufferSource(); src.buffer = this.noiseBuffer;
                const bp = this.ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 2.4;
                bp.frequency.setValueAtTime(750, t);
                bp.frequency.exponentialRampToValueAtTime(2400, t + 0.20);
                const nGain = this.ctx.createGain();
                nGain.gain.setValueAtTime(0.001, t);
                nGain.gain.linearRampToValueAtTime(0.065, t + 0.03);
                nGain.gain.exponentialRampToValueAtTime(0.002, t + 0.20);
                src.connect(bp); bp.connect(nGain); nGain.connect(dest);
                src.start(t); src.stop(t + 0.21);
            }
        } else {
            const o1 = this.ctx.createOscillator(), g1 = this.ctx.createGain();
            o1.type = 'sine';
            o1.frequency.setValueAtTime(340 * jitter, t);
            o1.frequency.exponentialRampToValueAtTime(880 * pitch * jitter, t + 0.09);
            g1.gain.setValueAtTime(0.001, t);
            g1.gain.linearRampToValueAtTime(0.16, t + 0.008);
            g1.gain.exponentialRampToValueAtTime(0.002, t + 0.09);
            o1.connect(g1); g1.connect(dest);
            o1.start(t); o1.stop(t + 0.10);

            const o2 = this.ctx.createOscillator(), g2 = this.ctx.createGain();
            o2.type = 'triangle';
            o2.frequency.setValueAtTime(760 * pitch * jitter, t);
            o2.frequency.exponentialRampToValueAtTime(1520 * pitch * jitter, t + 0.11);
            g2.gain.setValueAtTime(0.001, t);
            g2.gain.linearRampToValueAtTime(0.09, t + 0.01);
            g2.gain.exponentialRampToValueAtTime(0.002, t + 0.11);
            o2.connect(g2); g2.connect(dest);
            o2.start(t); o2.stop(t + 0.12);

            if (this.noiseBuffer) {
                const src = this.ctx.createBufferSource(); src.buffer = this.noiseBuffer;
                const bp = this.ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 3.0;
                bp.frequency.setValueAtTime(1400, t);
                bp.frequency.exponentialRampToValueAtTime(3600, t + 0.07);
                const nGain = this.ctx.createGain();
                nGain.gain.setValueAtTime(0.07, t);
                nGain.gain.exponentialRampToValueAtTime(0.002, t + 0.07);
                src.connect(bp); bp.connect(nGain); nGain.connect(dest);
                src.start(t); src.stop(t + 0.08);
            }
        }
    },

    playOverdrive(essenceType = 'red') {
        if (!this.canPlay()) return;
        let t = this.ctx.currentTime;
        let dest = this.masterCompressor || this.ctx.destination;

        let sub = this.ctx.createOscillator(); let sGain = this.ctx.createGain();
        sub.type = 'sawtooth';
        sub.frequency.setValueAtTime(160, t);
        sub.frequency.exponentialRampToValueAtTime(38, t + 0.36);
        sGain.gain.setValueAtTime(0.26, t);
        sGain.gain.exponentialRampToValueAtTime(0.004, t + 0.36);
        sub.connect(sGain); sGain.connect(dest);
        sub.start(t); sub.stop(t + 0.37);

        const arpMap = {
            red: [220, 330, 440, 660],
            blue: [330, 495, 660, 990],
            green: [261.6, 392, 523.2, 784]
        };
        const notes = arpMap[essenceType] || arpMap.red;
        for (let i = 0; i < notes.length; i++) {
            let st = t + i * 0.065;
            let osc = this.ctx.createOscillator(); let gain = this.ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(notes[i], st);
            osc.frequency.exponentialRampToValueAtTime(notes[i] * 1.03, st + 0.22);
            gain.gain.setValueAtTime(0.001, st);
            gain.gain.linearRampToValueAtTime(0.13, st + 0.02);
            gain.gain.exponentialRampToValueAtTime(0.002, st + 0.22);
            osc.connect(gain); gain.connect(dest);
            osc.start(st); osc.stop(st + 0.23);
        }

        if (this.noiseBuffer) {
            let src = this.ctx.createBufferSource(); src.buffer = this.noiseBuffer;
            let bp = this.ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.4;
            bp.frequency.setValueAtTime(400, t);
            bp.frequency.exponentialRampToValueAtTime(2400, t + 0.42);
            let nGain = this.ctx.createGain();
            nGain.gain.setValueAtTime(0.001, t);
            nGain.gain.linearRampToValueAtTime(0.14, t + 0.05);
            nGain.gain.exponentialRampToValueAtTime(0.003, t + 0.42);
            src.connect(bp); bp.connect(nGain); nGain.connect(dest);
            src.start(t); src.stop(t + 0.43);
        }
    },

    playPortalWarp() {
        if (!this.canPlay()) return;
        let t = this.ctx.currentTime;
        let dest = this.masterCompressor || this.ctx.destination;

        let osc1 = this.ctx.createOscillator(); let g1 = this.ctx.createGain();
        osc1.type = 'sine';
        osc1.frequency.setValueAtTime(240, t);
        osc1.frequency.exponentialRampToValueAtTime(980, t + 0.12);
        osc1.frequency.exponentialRampToValueAtTime(420, t + 0.28);
        g1.gain.setValueAtTime(0.001, t);
        g1.gain.linearRampToValueAtTime(0.16, t + 0.03);
        g1.gain.exponentialRampToValueAtTime(0.002, t + 0.28);
        osc1.connect(g1); g1.connect(dest);
        osc1.start(t); osc1.stop(t + 0.29);

        let osc2 = this.ctx.createOscillator(); let g2 = this.ctx.createGain();
        osc2.type = 'triangle';
        osc2.frequency.setValueAtTime(360, t);
        osc2.frequency.exponentialRampToValueAtTime(1470, t + 0.12);
        osc2.frequency.exponentialRampToValueAtTime(630, t + 0.28);
        g2.gain.setValueAtTime(0.001, t);
        g2.gain.linearRampToValueAtTime(0.11, t + 0.03);
        g2.gain.exponentialRampToValueAtTime(0.002, t + 0.28);
        osc2.connect(g2); g2.connect(dest);
        osc2.start(t); osc2.stop(t + 0.29);

        if (this.noiseBuffer) {
            let src = this.ctx.createBufferSource(); src.buffer = this.noiseBuffer;
            let bp = this.ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.6;
            bp.frequency.setValueAtTime(400, t);
            bp.frequency.exponentialRampToValueAtTime(2200, t + 0.13);
            bp.frequency.exponentialRampToValueAtTime(500, t + 0.28);
            let nGain = this.ctx.createGain();
            nGain.gain.setValueAtTime(0.001, t);
            nGain.gain.linearRampToValueAtTime(0.15, t + 0.04);
            nGain.gain.exponentialRampToValueAtTime(0.002, t + 0.28);
            src.connect(bp); bp.connect(nGain); nGain.connect(dest);
            src.start(t); src.stop(t + 0.29);
        }
    },

    playMenuMusic() {
        if (this.musicMuted) return;
        if (this.musicNode && !this.menuBGM.paused) return;
        clearInterval(this._menuFade);
        clearInterval(this._gameFade);
        clearInterval(this._bossFade);
        this.gameBGM.pause(); try { this.gameBGM.volume = 0; } catch(e){}
        this.bossBGM.pause(); try { this.bossBGM.volume = 0; } catch(e){}
        if (this.ctx && this.ctx.state === 'suspended') {
            this.ctx.resume().catch(() => {});
        }
        this.menuBGM.muted = false;
        this.menuBGM.loop = true;
        try { this.menuBGM.volume = 0.1; } catch(e){}
        try { this.menuBGM.currentTime = 0; } catch(e){}
        let p = this.menuBGM.play();
        if (p !== undefined) {
            p.catch(() => {
                try {
                    this.menuBGM.load();
                    this.menuBGM.play().catch(() => {});
                } catch(err) {}
            });
        }
        this.musicNode = true;
        this._fadeBGM(this.menuBGM, '_menuFade', 0.4);
    },
    stopMenuMusic() {
        if (!this.musicNode) return;
        this._fadeBGM(this.menuBGM, '_menuFade', 0, () => { this.musicNode = null; });
    },
    playGameMusic() {
        if (this.musicMuted) return;
        clearInterval(this._menuFade); clearInterval(this._gameFade); clearInterval(this._bossFade);
        this.musicNode = null;
        this.menuBGM.pause(); try { this.menuBGM.volume = 0; } catch(e) {}
        this.bossBGM.pause(); try { this.bossBGM.volume = 0; } catch(e) {}
        this.gameBGM.muted = false;
        try { this.gameBGM.volume = 0; } catch(e) {}
        let p = this.gameBGM.play();
        if(p !== undefined) p.catch(e => console.warn("Audio bloccato", e));
        this._fadeBGM(this.gameBGM, '_gameFade', this.isLowHp ? 0.1 : 0.3);
    },
    stopGameMusic() { this._fadeBGM(this.gameBGM, '_gameFade', 0); },
    playBossMusic() {
        if (this.musicMuted) return;
        clearInterval(this._menuFade); clearInterval(this._gameFade); clearInterval(this._bossFade);
        this.musicNode = null;
        this.menuBGM.pause(); try { this.menuBGM.volume = 0; } catch(e) {}
        this.gameBGM.pause(); try { this.gameBGM.volume = 0; } catch(e) {}
        this.bossBGM.muted = false;
        try { this.bossBGM.volume = 0; } catch(e) {}
        try { this.bossBGM.currentTime = 0; } catch(e) {}
        let p = this.bossBGM.play();
        if(p !== undefined) p.catch(e => console.warn("Audio bloccato", e));
        this._fadeBGM(this.bossBGM, '_bossFade', this.isLowHp ? 0.1 : 0.4);
    },
    stopBossMusic() { this._fadeBGM(this.bossBGM, '_bossFade', 0); },

    stopAllMusic() {
        clearInterval(this._menuFade);
        clearInterval(this._gameFade);
        clearInterval(this._bossFade);
        this.menuBGM.pause(); try { this.menuBGM.volume = 0; } catch(e){} this.musicNode = null;
        this.gameBGM.pause(); try { this.gameBGM.volume = 0; } catch(e){}
        this.bossBGM.pause(); try { this.bossBGM.volume = 0; } catch(e){}
        this.stopCountdown();
        if (this.victorySFX) { this.victorySFX.pause(); try { this.victorySFX.currentTime = 0; } catch(e){} }
    },
       playShoot(type, isCrit = false) {
        if (!this.canPlay()) {
            if (this.ctx && !this.sfxMuted && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
            return;
        }
        const isEnemyShot = (type === 'enemy_bolt' || type === 'enemy_fireball' || type === 'enemy');
        const voiceCost = (type === 'flame') ? 3 : (isCrit ? 3 : 2);
        if (!this.canSpawnVoice(isEnemyShot ? 1 : 2, voiceCost)) return;

        let now = Date.now();
        if (isEnemyShot) {
            if (now - this.lastEnemyShootTime < 45) {
                this.enemyShootCount++;
                if (this.enemyShootCount > 2) return;
            } else {
                this.lastEnemyShootTime = now;
                this.enemyShootCount = 1;
            }
        } else {
            if (now - this.lastShootTime < 40) {
                this.shootCount++;
                if (this.shootCount > 2) return;
            } else {
                this.lastShootTime = now;
                this.shootCount = 1;
            }
        }

        let osc = this.ctx.createOscillator(); let gain = this.ctx.createGain(); let t = this.ctx.currentTime;
        const shootDest = this.masterCompressor || this.ctx.destination;
        osc.connect(gain); gain.connect(shootDest);

        let r = 1.0 + (Math.random() * 0.16 - 0.08);
        let baseVol = isCrit ? 0.25 : 0.1;

        if (type === 'explosive_arrow') {
            osc.type = 'square'; osc.frequency.setValueAtTime(150 * r, t); osc.frequency.exponentialRampToValueAtTime(40, t + 0.25);
            gain.gain.setValueAtTime(baseVol * 1.5, t); gain.gain.exponentialRampToValueAtTime(0.01, t + 0.25); osc.start(t); osc.stop(t + 0.25);
            this.playNoise(0.25, 'low', isCrit ? 0.3 : 0.1);
        } else if (type === 'chain_lightning') {
            osc.type = 'sawtooth'; osc.frequency.setValueAtTime(600 * r, t); osc.frequency.linearRampToValueAtTime(1200 * r, t + 0.05); osc.frequency.linearRampToValueAtTime(200, t + 0.15);
            gain.gain.setValueAtTime(baseVol * 1.2, t); gain.gain.exponentialRampToValueAtTime(0.01, t + 0.15); osc.start(t); osc.stop(t + 0.15);
            this.playNoise(0.1, 'high', 0.05);
        } else if (type === 'homing_arrow') {
            osc.type = 'sine'; osc.frequency.setValueAtTime(300 * r, t); osc.frequency.exponentialRampToValueAtTime(800 * r, t + 0.2);
            gain.gain.setValueAtTime(baseVol * 1.5, t); gain.gain.exponentialRampToValueAtTime(0.01, t + 0.2); osc.start(t); osc.stop(t + 0.2);
        } else if (type === 'flame') {
            osc.type = 'sawtooth'; osc.frequency.setValueAtTime(95 * r, t); osc.frequency.exponentialRampToValueAtTime(34, t + 0.12);
            gain.gain.setValueAtTime(0.065, t); gain.gain.exponentialRampToValueAtTime(0.004, t + 0.12); osc.start(t); osc.stop(t + 0.12);
            let osc2 = this.ctx.createOscillator(); osc2.type = 'square'; osc2.frequency.setValueAtTime(48 * r, t); osc2.frequency.exponentialRampToValueAtTime(24, t + 0.12); osc2.connect(gain); osc2.start(t); osc2.stop(t + 0.12);
            if (this.noiseBuffer) {
                let fSrc = this.ctx.createBufferSource(); fSrc.buffer = this.noiseBuffer;
                let fBp = this.ctx.createBiquadFilter(); fBp.type = 'bandpass'; fBp.Q.value = 1.4;
                fBp.frequency.setValueAtTime(350, t); fBp.frequency.exponentialRampToValueAtTime(1100, t + 0.12);
                let fGain = this.ctx.createGain(); fGain.gain.setValueAtTime(0.06, t); fGain.gain.exponentialRampToValueAtTime(0.003, t + 0.12);
                fSrc.connect(fBp); fBp.connect(fGain); fGain.connect(this.masterCompressor || this.ctx.destination);
                fSrc.start(t); fSrc.stop(t + 0.13);
            }
        } else {
            osc.type = 'triangle'; osc.frequency.setValueAtTime(1200 * r, t); osc.frequency.exponentialRampToValueAtTime(100, t + 0.1);
            gain.gain.setValueAtTime(baseVol, t); gain.gain.exponentialRampToValueAtTime(0.01, t + 0.1); osc.start(t); osc.stop(t + 0.1);
            this.playNoise(0.05, 'high', 0.02);
        }

        if (isCrit && type !== 'flame') {
            let critOsc = this.ctx.createOscillator(); let critGain = this.ctx.createGain();
            critOsc.type = 'sine'; critOsc.frequency.setValueAtTime(1500 * r, t); critOsc.frequency.exponentialRampToValueAtTime(600, t + 0.2);
            critGain.gain.setValueAtTime(0.06, t); critGain.gain.exponentialRampToValueAtTime(0.01, t + 0.2);
            critOsc.connect(critGain); critGain.connect(shootDest); critOsc.start(t); critOsc.stop(t + 0.2);
        }
    },
    playBoneDart() {
        if (!this.canSpawnVoice(1)) return;
        const now = Date.now();
        if (this._lastBoneDartTime && now - this._lastBoneDartTime < 65) return;
        this._lastBoneDartTime = now;

        const dest = this.masterCompressor || this.ctx.destination;
        const t = this.ctx.currentTime;
        const r = 0.94 + Math.random() * 0.12;

        // Sharp hollow bone-snap
        const snapOsc = this.ctx.createOscillator();
        const snapGain = this.ctx.createGain();
        snapOsc.type = 'triangle';
        snapOsc.frequency.setValueAtTime(920 * r, t);
        snapOsc.frequency.exponentialRampToValueAtTime(340 * r, t + 0.065);
        snapGain.gain.setValueAtTime(0.09, t);
        snapGain.gain.exponentialRampToValueAtTime(0.002, t + 0.065);
        snapOsc.connect(snapGain); snapGain.connect(dest);
        snapOsc.start(t); snapOsc.stop(t + 0.07);

        // Crimson seeker whistle
        const seekOsc = this.ctx.createOscillator();
        const seekGain = this.ctx.createGain();
        seekOsc.type = 'sine';
        seekOsc.frequency.setValueAtTime(540 * r, t);
        seekOsc.frequency.exponentialRampToValueAtTime(1120 * r, t + 0.11);
        seekGain.gain.setValueAtTime(0.065, t);
        seekGain.gain.exponentialRampToValueAtTime(0.002, t + 0.11);
        seekOsc.connect(seekGain); seekGain.connect(dest);
        seekOsc.start(t); seekOsc.stop(t + 0.12);
    },
    playDeathMusic() { this._playTone('sawtooth', 140, 30, 0.8, 0.25, 0.005, true); },
    playGameOverSound() { this._playTone('sine', 90, 20, 1.2, 0.35, 0.005, true); },

    playLevelCompleteMusic() {
        if (this.sfxMuted) return;
        const playSynthVictory = () => {
            if (!this.ctx || this.ctx.state === 'suspended') return;
            try {
                const notes = [523.25, 659.25, 783.99, 1046.50];
                let t = this.ctx.currentTime;
                notes.forEach((freq, i) => {
                    let osc = this.ctx.createOscillator();
                    let gain = this.ctx.createGain();
                    osc.type = 'triangle';
                    osc.frequency.value = freq;
                    gain.gain.setValueAtTime(0, t + i * 0.08);
                    gain.gain.linearRampToValueAtTime(0.2, t + i * 0.08 + 0.02);
                    gain.gain.exponentialRampToValueAtTime(0.005, t + i * 0.08 + 0.35);
                    osc.connect(gain);
                    gain.connect(this.masterCompressor || this.ctx.destination);
                    osc.start(t + i * 0.08);
                    osc.stop(t + i * 0.08 + 0.35);
                });
            } catch(e) {}
        };
        try {
            if (this.victorySFX && !this.victorySFX.error) {
                try { this.victorySFX.currentTime = 0; } catch(e) {}
                let p = this.victorySFX.play();
                if (p !== undefined) p.catch(() => playSynthVictory());
                return;
            }
        } catch(e) {}
        playSynthVictory();
    },

    playDescendSound() { this._playTone('sine', 150, 20, 1.5, 0.4, 0.01, true); },
    playDash() {
        if (!this.canSpawnVoice(2, 2)) return;
        let t = this.ctx.currentTime;
        let dest = this.masterCompressor || this.ctx.destination;
        this._playTone('sine', 420, 65, 0.16, 0.24, 0.005, true, 0.01, t);
        if (this.noiseBuffer) {
            let src = this.ctx.createBufferSource(); src.buffer = this.noiseBuffer;
            let bp = this.ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.6;
            bp.frequency.setValueAtTime(380, t);
            bp.frequency.exponentialRampToValueAtTime(1850, t + 0.06);
            bp.frequency.exponentialRampToValueAtTime(420, t + 0.16);
            let gain = this.ctx.createGain();
            gain.gain.setValueAtTime(0.001, t);
            gain.gain.linearRampToValueAtTime(0.24, t + 0.025);
            gain.gain.exponentialRampToValueAtTime(0.003, t + 0.16);
            src.connect(bp); bp.connect(gain); gain.connect(dest);
            src.start(t); src.stop(t + 0.17);
        }
    },
    playShieldDown() { this._playTone('sawtooth', 520, 95, 0.22, 0.18, 0.005, true, 0.01); },

    playTutorialTick() {
        if (!this.canPlay()) return;
        const dest = this.masterCompressor || this.ctx.destination;
        const t = this.ctx.currentTime;
        try {
            // Soft crystalline arcane ping for intermediate step progress (e.g. 1/2)
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(659.25, t); // E5
            osc.frequency.exponentialRampToValueAtTime(987.77, t + 0.075); // B5
            gain.gain.setValueAtTime(0.001, t);
            gain.gain.linearRampToValueAtTime(0.11, t + 0.012);
            gain.gain.exponentialRampToValueAtTime(0.002, t + 0.16);
            osc.connect(gain);
            gain.connect(dest);
            osc.start(t);
            osc.stop(t + 0.17);

            const shimmer = this.ctx.createOscillator();
            const sGain = this.ctx.createGain();
            shimmer.type = 'sine';
            shimmer.frequency.setValueAtTime(1318.51, t + 0.03); // E6
            sGain.gain.setValueAtTime(0.001, t + 0.03);
            sGain.gain.linearRampToValueAtTime(0.05, t + 0.045);
            sGain.gain.exponentialRampToValueAtTime(0.002, t + 0.19);
            shimmer.connect(sGain);
            sGain.connect(dest);
            shimmer.start(t + 0.03);
            shimmer.stop(t + 0.20);
        } catch (e) {}
    },

    playTutorialComplete() {
        if (!this.canPlay()) return;
        const dest = this.masterCompressor || this.ctx.destination;
        const t = this.ctx.currentTime;
        try {
            // Warm arcane crystalline arpeggio (C5 -> E5 -> G5 -> C6) + luminous shimmer
            const notes = [523.25, 659.25, 783.99, 1046.50];
            for (let i = 0; i < notes.length; i++) {
                const start = t + i * 0.058;
                const isFinal = (i === notes.length - 1);
                const dur = isFinal ? 0.42 : 0.22;

                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                osc.type = isFinal ? 'sine' : 'triangle';
                osc.frequency.setValueAtTime(notes[i], start);
                gain.gain.setValueAtTime(0.001, start);
                gain.gain.linearRampToValueAtTime(isFinal ? 0.15 : 0.11, start + 0.014);
                gain.gain.exponentialRampToValueAtTime(0.002, start + dur);
                osc.connect(gain);
                gain.connect(dest);
                osc.start(start);
                osc.stop(start + dur + 0.02);

                // Subtle octave-up crystal overtone
                const over = this.ctx.createOscillator();
                const oGain = this.ctx.createGain();
                over.type = 'sine';
                over.frequency.setValueAtTime(notes[i] * 2, start + 0.006);
                oGain.gain.setValueAtTime(0.001, start + 0.006);
                oGain.gain.linearRampToValueAtTime(isFinal ? 0.055 : 0.032, start + 0.02);
                oGain.gain.exponentialRampToValueAtTime(0.0015, start + dur * 0.85);
                over.connect(oGain);
                oGain.connect(dest);
                over.start(start + 0.006);
                over.stop(start + dur);
            }

            // Soft resonant arcane foundation chime
            const bed = this.ctx.createOscillator();
            const bGain = this.ctx.createGain();
            bed.type = 'sine';
            bed.frequency.setValueAtTime(261.63, t); // C4
            bGain.gain.setValueAtTime(0.001, t);
            bGain.gain.linearRampToValueAtTime(0.075, t + 0.03);
            bGain.gain.exponentialRampToValueAtTime(0.002, t + 0.48);
            bed.connect(bGain);
            bGain.connect(dest);
            bed.start(t);
            bed.stop(t + 0.50);
        } catch (e) {}
    },

    playUltimate() {
        if (!this.canPlay()) return;
        let t = this.ctx.currentTime;
        let osc1 = this.ctx.createOscillator(); let osc2 = this.ctx.createOscillator(); let gain = this.ctx.createGain();
        osc1.type = 'sawtooth'; osc1.frequency.setValueAtTime(100, t); osc1.frequency.exponentialRampToValueAtTime(800, t + 1.0);
        osc2.type = 'square'; osc2.frequency.setValueAtTime(200, t); osc2.frequency.exponentialRampToValueAtTime(20, t + 0.5);
        gain.gain.setValueAtTime(0, t); gain.gain.linearRampToValueAtTime(0.4, t + 0.1); gain.gain.exponentialRampToValueAtTime(0.01, t + 1.5);
        osc1.connect(gain); osc2.connect(gain); gain.connect(this.masterCompressor || this.ctx.destination); osc1.start(t); osc2.start(t); osc1.stop(t + 1.5); osc2.stop(t + 1.5);
        this.playNoise(1.0, 'low');
    }
};
