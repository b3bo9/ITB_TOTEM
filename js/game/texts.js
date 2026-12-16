// ============================================================================
//  INTO THE BOX - TUTTI I TESTI DEL GIOCO (FILE CENTRALIZZATO)
// ============================================================================
//  Modifica manualmente qualsiasi riga di testo in questo file.
//  - I segnaposto tra graffe (es. {floor}, {val}, {cur}, {max}) vengono
//    sostituiti automaticamente dal gioco con i valori dinamici.
//  - Alcune voci (es. manuale e tutorial) contengono tag HTML come <strong>
//    o <span> per evidenziare parole chiave.
// ============================================================================

window.GAME_TEXTS = {

    // ==================== 1. METADATI & SCHERMATA INIZIALE ====================
    meta: {
        pageTitle: "Into the Box - Definitive"
    },
    loading: {
        loadingPrefix: "CARICAMENTO... ",
        startTouch: "Tocca per Entrare",
        startPc: "Clicca per Entrare",
        startGamepad: "Premi A o Clicca per Entrare"
    },

    // ==================== 2. MENU PRINCIPALE ====================
    menu: {
        titleTop: "INTO",
        titleMain: "THE BOX",
        skinLabel: "Skin",
        defaultSkinName: "Mago Oscuro",
        crystalsTooltip: "Cristalli Viola",
        play: "GIOCA",
        resumeFloor: "RIPRENDI (P.{floor})",
        options: "OPZIONI",
        leaderboard: "CLASSIFICA",
        tutorialOn: "TUTORIAL: ON",
        tutorialOff: "TUTORIAL: OFF",
        brandAlt: "B3BO Games",
        version: "- 2026 v1.0",
        backToMenu: "Torna al menu",
        closeTooltip: "Chiudi"
    },

    // ==================== 3. MANUALE RAPIDO ====================
    manual: {
        title: "Manuale",
        objectiveTitle: "Obiettivo del Piano",
        objectiveHtml: 'Abbatti i nemici per riempire la <span class="text-fuchsia-300 font-black">barra viola</span> in alto: al <span class="text-white font-bold">100%</span> si apre il <span class="text-cyan-300 font-bold">Portale</span> per scendere al piano successivo!',
        movementTitle: "Movimento",
        controlsTouchHtml: '<strong class="text-white">Stick SX</strong> per muoverti, <strong class="text-white">Stick DX</strong> per mirare e sparare, <strong class="text-fuchsia-300">Tasto Ult</strong> per l\'abilità suprema.',
        controlsGamepadHtml: '<strong class="text-white">Stick SX / WASD / Frecce</strong> per muoverti, <strong class="text-white">Stick DX / RT / Mouse</strong> per mirare e sparare, <strong class="text-fuchsia-300">Y / Click DX</strong> per l\'abilità suprema.',
        controlsPcHtml: '<strong class="text-white">W A S D / Frecce</strong> (o <strong class="text-sky-300">Gamepad</strong>) per muoverti, <strong class="text-white">Mouse + Click SX</strong> per mirare e sparare, <strong class="text-fuchsia-300">Click DX</strong> per l\'abilità suprema.',
        activeSkillsTitle: "Abilità Attive",
        activeSkillsHtml: '<strong class="text-white">Scatto</strong> (<span id="info-dodge-btn" class="text-amber-200 bg-white/10 px-1 py-0.5 rounded border border-white/20 font-black text-[9px] uppercase"></span>), <strong class="text-white">Scudo</strong> (<span id="info-shield-btn" class="text-cyan-200 bg-white/10 px-1 py-0.5 rounded border border-white/20 font-black text-[9px] uppercase"></span>) e <strong class="text-white">Totem</strong> (<span id="info-totem-btn" class="text-emerald-200 bg-white/10 px-1 py-0.5 rounded border border-white/20 font-black text-[9px] uppercase"></span>): consuma tutte le tue essenze per evocare Totem elementali (ha un tempo di ricarica)!',
        dodgeKeyTouch: "Doppio Tap",
        dodgeKeyGamepad: "A / LB / Spazio",
        dodgeKeyPc: "Spazio",
        shieldKeyTouch: "Tasto Scudo",
        shieldKeyGamepad: "X / Shift",
        shieldKeyPc: "Shift",
        totemKeyTouch: "Tasto Totem",
        totemKeyGamepad: "B / Q",
        totemKeyPc: "Q",
        essencesTitle: "Essenze, Totem & Overdrive",
        essencesHtml: 'Hai <span class="text-white font-bold">3 slot essenza</span>: <strong class="text-white">1 essenza</strong> = Mini Totem (35% effetto, 48% area/durata), <strong class="text-white">2 uguali o 2+1</strong> = Totem Normale (70% effetto, 75% area/durata), <strong class="text-white">3 uguali</strong> = <span class="text-fuchsia-300 font-black">Overdrive</span> (consumabile per un <strong class="text-amber-300">Mega Totem 100%</strong>!), <strong class="text-cyan-300">3 diverse (1+1+1)</strong> = <strong class="text-white">Mega Croma Totem</strong> con tutti e 3 gli effetti! Un Totem dello stesso colore del <strong class="text-emerald-300">Bioma</strong> guadagna <strong class="text-white">+20%</strong> di efficacia.',
        relicsTitle: "Reliquie Arcane",
        relicsHtml: "Decine di reliquie uniche ti aspettano tra i piani e i Boss: combinale per stravolgere i tuoi poteri e scoprire build sempre nuove!"
    },

    // ==================== 4. IMPOSTAZIONI ====================
    options: {
        title: "Impostazioni",
        graphics: "Grafica",
        graphicsBalancedDefault: "BILANCIATA",
        graphicsPerf: "PERF.",
        graphicsBalanced: "BILANC.",
        graphicsUltra: "ULTRA",
        orientation: "Visuale",
        orientationVertical: "VERTICALE",
        orientationHorizontal: "ORIZZONTALE",
        fps: "Frame Rate",
        fps60: "60 FPS",
        fps30: "30 FPS",
        music: "Musica",
        sfx: "Effetti (SFX)",
        vibration: "Vibrazione",
        screenShake: "Tremolio Schermo",
        damageNumbers: "Numeri Danno",
        colorblind: "Modalità Daltonici",
        on: "ON",
        off: "OFF"
    },

    // ==================== 5. PAUSA & RESET PARTITA ====================
    pause: {
        title: "In Pausa",
        resume: "Riprendi",
        inventory: "Inventario",
        options: "Opzioni",
        abandon: "Abbandona",
        reset: "Resetta"
    },
    confirmReset: {
        warningTag: "Attenzione",
        title: "Resetta Partita",
        bodyHtml: 'Vuoi davvero resettare la partita in corso?<br><span class="text-red-300">Perderai il piano attuale, le reliquie e tutti i potenziamenti</span> di questa run.',
        cancel: "Annulla",
        confirm: "Conferma Reset"
    },

    // ==================== 6. GAMEPAD ====================
    gamepad: {
        connected: "Gamepad Connesso",
        disconnected: "Gamepad Disconnesso"
    },

    // ==================== 7. HUD & ESSENZE ====================
    hud: {
        fpsLabel: "FPS:",
        lvlLabel: "LVL",
        floorLabel: "Piano",
        comboLabel: "HITS",
        keyTotem: "Q",
        keyDash: "SPAZIO",
        keyShield: "SHIFT",
        keyUlt: "TASTO DX",
        bossVulnerable: "VULNERABILE! +55%",
        bossCoreExposed: "NUCLEO ESPOSTO!",
        pointerObelisk: "OBELISCO",
        pointerEnemy: "NEMICO",
        corruptedShort: {
            darkness: "OSCURITÀ",
            unstable: "EVOCATORE",
            critical_mass: "MASSA CRITICA",
            combo: "COMBO",
            pursuer: "NEMESI",
            acid_pools: "ZONE INSTABILI",
            retaliation: "RAPPRESAGLIA",
            snake: "SCIA MALEDETTA"
        },
        corruptedMutators: {
            darkness: "OSCURITÀ OPPRIMENTE",
            acid_pools: "ZONE INSTABILI",
            unstable: "FRENESIA DELL'EVOCATORE",
            critical_mass: "MASSA CRITICA",
            snake: "SCIA MALEDETTA",
            retaliation: "RAPPRESAGLIA",
            pursuer: "INSEGUITORE IMPLACABILE"
        }
    },
    essences: {
        names: {
            red: "INFERNO",
            blue: "TEMPESTA",
            green: "PANDEMIA"
        },
        hudElements: {
            red: "FUOCO",
            blue: "GELO",
            green: "NATURA",
            chroma: "CROMA"
        },
        slot1Title: "Essenza 1",
        slot2Title: "Essenza 2",
        slotActiveTitle: "Essenza attiva",
        overdriveLabel: "OVERDRIVE",
        totemTagCd: "CD {cd}s",
        totemTagChroma: "CROMA III",
        totemTagMega: "{elem} III",
        totemTagNormal: "{elem} II",
        totemTagMini: "{elem} I"
    },

    // ==================== 8. SCHERMATA MORTE, CONSIGLI & CLASSIFICA ====================
    death: {
        killerPrefix: "Colpo di grazia:",
        damagePrefix: "Danno:",
        defaultKiller: "Nemico",
        unknownEntity: "Entità Oscura",
        tipDefaultLabel: "CONSIGLIO",
        tipPursuerLabel: "CONSIGLIO • INSEGUITORE",
        tipBossLabel: "CONSIGLIO • BOSS",
        tipEnemyLabel: "CONSIGLIO • {name}",
        tipGeneralLabel: "CONSIGLIO DI GIOCO",
        fallenTitle: "SEI CADUTO",
        fallenSubtitle: "Vite rimaste: {lives}",
        ripTitle: "R I P",
        ripSubtitle: "Piano: {floor} | Demoni: {kills} | Tempo: {time}",
        statDmgDealt: "DANNO FATTO",
        statDmgTaken: "DANNO SUBITO",
        statDps: "DPS MEDIO",
        statMaxHit: "COLPO MAX",
        statMaxCombo: "COMBO MAX",
        statParries: "PARATE SCUDO",
        statTopEssence: "ESSENZA TOP",
        essenceNone: "NESSUNA",
        registerPrompt: "Registra la tua fine",
        namePlaceholder: "IL TUO NOME...",
        saveBtn: "Salva",
        saveBtnUpper: "SALVA",
        savedBtn: "SALVATO!",
        retryBtn: "RIPROVA",
        respawnBtn: "RITORNA IN BATTAGLIA",
        relicsBtn: "RELIQUIE",
        menuBtn: "MENU",
        quotes: [
            "L'oscurità reclama un'altra anima.",
            "Non sei il primo a cadere, e non sarai l'ultimo.",
            "La scatola si chiude su di te.",
            "Cenere alla cenere.",
            "I demoni banchettano con i tuoi resti.",
            "Un flebile respiro, poi il buio assoluto.",
            "Hai combattuto valorosamente, ma la scatola vince sempre.",
            "Le ombre sorridono nella tua assenza.",
            "Nessuno ricorderà il tuo nome qua giù.",
            "La tua essenza svanisce nell'oscurità."
        ],
        tips: {
            pursuer: "L'Inseguitore è immortale: scatta e resisti senza sprecare colpi su di lui.",
            boss: {
                red: "Boss di Fuoco: schiva le esplosioni ad area e contrattacca tra una raffica e l'altra.",
                blue: "Boss del Gelo: muoviti in arco continuo per eludere i dardi teleguidati.",
                green: "Boss Tossico: evita le pozze acide al centro e guida i colpi lungo i bordi."
            },
            enemies: {
                orc: "Lento ma brutale: attacca a distanza o scatta di lato prima della clavata.",
                goblin: "Si muove in gruppo e colpisce rapido: eliminalo subito prima che ti circondi.",
                skeleton_archer: "Scatta indietro se ti avvicini troppo: chiudi lo spazio con lo scatto.",
                slime: "Alla morte si divide in mini-slime: mantieni la distanza colpendolo per avere la meglio.",
                slime_mini: "Piccolo ma veloce in gruppo. Alla morte rilascia pozze velenose.",
                leaper: "Carica un balzo letale: spostati lateralmente o utilizza il dash per evitarlo.",
                crystal: "Se ti avvicini troppo roteerà fino a esplodere: allontanati o colpiscilo dalla distanza.",
                crystal_trap: "L'anello corrotto esplode in sequenza: scatta fuori dal raggio o resta al riparo.",
                pyromancer: "E' protetto da uno scudo fin che lancia le fiamme. Attaccalo subito dopo.",
                fire_demon: "E' vulnerabile durante il caricamento della sfera infuocata: attaccalo per farlo esplodere.",
                mage: "Attacca da distante e si teletrasporta: colpiscilo fin che rimane fermo.",
                trapper: "Dissemina trappole sul terreno: utilizza il dash per uscire dalla sua prigione.",
                golem: "Lo scudo laser frontale respinge i colpi: attaccalo ai fianchi o alle spalle.",
                ring_walker: "Emette onde laviche che neutralizzano i proiettili: evitale e attaccalo tra un ondata e l'altra .",
                roller: "Carica in linea retta ad alta velocità: schivalo e colpiscilo quando sbatte contro le pareti.",
                dark_prophet: "Potenzia e scuda i nemici con raggi arcani. Eliminalo velocemente per avere la meglio.",
                hazard: "Fiamme e acido restano a terra: evitale o assorbile con lo scudo cinetico.",
                pit: "Controlla sempre i bordi delle fosse: uno scatto sbagliato può essere fatale."
            },
            general: [
                "utilizza lo scatto per evitare i proiettili e riposizionarti.",
                "Bilancia Velocità e Vita nel negozio: sopravvivere agli errori vale più del danno puro.",
                "Muoviti in cerchio attorno all'arena per raggruppare i nemici senza farti circondare.",
                "Le reliquie creano sinergie potenti: leggi bene gli effetti prima di scegliere.",
                "Utilizza lo scudo cinetico per assorbire i proiettili curandoti e caricando l'ultimate.",
                "Contro molti nemici a distanza, cambia direzione spesso invece di correre dritto."
            ]
        }
    },
    highScores: {
        title: "Onore ai Caduti",
        topBadge: "Top 5",
        emptyTitle: "Nessun caduto registrato",
        emptySubtitle: "Scendi nella scatola e lascia il tuo segno.",
        colFloor: "Piano",
        colKills: "Kill",
        colTime: "Tempo",
        anonymousName: "IGNOTO"
    },

    // ==================== 9. NEMICI & BOSS ====================
    enemies: {
        names: {
            orc: "Orco Guerriero",
            goblin: "Goblin",
            skeleton_archer: "Scheletro Arciere",
            slime: "Slime",
            slime_mini: "Mini Slime",
            leaper: "Saltatore",
            crystal: "Cristallo Esplosivo",
            crystal_trap: "Anello Corrotto",
            pyromancer: "Piromante",
            fire_demon: "Demone del Fuoco",
            mage: "Mago Arcano",
            trapper: "Carceriere Arcano",
            golem: "Golem di Pietra",
            ring_walker: "Dominatore degli Anelli",
            roller: "Roller Corazzato",
            dark_prophet: "Profeta Oscuro",
            boss: "Signore del Dungeon",
            hazard: "Pericolo Elementale",
            pit: "Baratro Infernale"
        },
        pursuerName: "Inseguitore Immortale",
        suffixMegaElite: " (Mega Elite)",
        suffixGolden: " (Dorato)",
        suffixElite: " (Elite)",
        bossNames: {
            red: "Colosso della Forgia",
            blue: "Arconte Cinetico",
            green: "Sovrana dell'Alveare"
        },
        bossTitles: {
            red: "COLOSSO DELLA FORGIA",
            blue: "ARCONTE CINETICO",
            green: "SOVRANA DELL'ALVEARE",
            fallback: "BOSS DEL PIANO"
        },
        bossHints: {
            red: "FALLO SCHIANTARE • COLPISCI LA FORNACE",
            blue: "DISTRUGGI I 2 CRISTALLI • SCHIVA IL BLITZ",
            green: "SCHIVA IL BALZO • SPACCA I 2 BOZZOLI"
        }
    },

    // ==================== 10. SKIN ====================
    skins: {
        modalTitle: "Shop Skin",
        statusEquipped: "IN USO",
        statusSelect: "SCEGLI",
        statusBuy: "COMPRA",
        rarities: {
            common: "COMUNE",
            rare: "RARA",
            epic: "EPICA",
            legendary: "LEGGENDARIA"
        },
        items: {
            dark_mage: {
                name: "Mago Oscuro",
                passive: "Overdrive dura +2s"
            },
            astral_arcanist: {
                name: "Arcanista Astrale",
                passive: "+15% ricarica Ultimate da tutte le fonti"
            },
            emerald_warden: {
                name: "Custode Silvano",
                passive: "+50% velocità prosciugamento e +3s bonus Obelischi"
            },
            crimson_inquisitor: {
                name: "Inquisitore Cremisi",
                passive: "Ogni 10 kill: +1 Moneta e cura 1% HP"
            },
            void_walker: {
                name: "Viandante del Vuoto",
                passive: "Volo: ignora acqua, lava e ghiaccio"
            },
            solar_archon: {
                name: "Arconte Solare",
                passive: "Brucia i nemici (100% Danno Base in 5s)"
            },
            cyber_phantom: {
                name: "Spettro Cibernetico",
                passive: "Ogni 5 spari lancia un Raggio Laser (100% Danno Base)"
            }
        }
    },

    // ==================== 11. VIE (CLASSI) ====================
    paths: {
        screenTitle: "SCEGLI LA TUA VIA",
        selectBtn: "SELEZIONA UNA VIA",
        confirmBtn: "CONFERMA LA VIA",
        pickDefault: "Scegli",
        pickSelected: "Via Scelta",
        treePrefix: "Albero: {bonus}",
        inventoryDesc: "{effect} Compromesso: {tradeoff}.",
        items: {
            guardian: {
                name: "Via del Guardiano",
                shortName: "Guardiano",
                tag: "SCUDO",
                effect: "Scudo rallenta i nemici vicini e allo scadere li stordisce (1.5s) • Colpi assorbiti (max -3.5s) e Scatto: -0.5s CD Scudo",
                tradeoff: "-15% Velocità d'Attacco",
                treeBonusLabel: "Difesa -15%"
            },
            wind: {
                name: "Via del Vento",
                shortName: "Vento",
                tag: "SCATTO",
                effect: "2 cariche di Scatto • +25 Armatura in Scatto • Attraversa i nemici (140% Danno) • Kill in Scatto: -50% ricarica",
                tradeoff: "+40% Cooldown Scudo",
                treeBonusLabel: "Utilità -15%"
            },
            blade: {
                name: "Via della Lama",
                shortName: "Lama",
                tag: "RAVVICINATO",
                effect: "Doppio colpo ravvicinato (2 proiettili al 75% Danno ciascuno, fino a 150% da vicino) • +10% Velocità",
                tradeoff: "-60% Gittata proiettili",
                treeBonusLabel: "Attacco -15%"
            },
            summoner: {
                name: "Via dell'Evocatore",
                shortName: "Evocatore",
                tag: "TOTEM",
                effect: "+30% drop Essenze • -1s CD Totem per essenza raccolta • Max 3 Totem attivi • 1 essenza casuale a inizio piano",
                tradeoff: "-15% Danno base • -15% Vel. Attacco",
                treeBonusLabel: "Utilità B/C + Attacco C -15%"
            },
            hunter: {
                name: "Via del Cacciatore",
                shortName: "Cacciatore",
                tag: "DISTANZA",
                effect: "+30% Velocità e Gittata proiettili • Perforazione +1 • Fino a +30% Danno a lunga distanza",
                tradeoff: "-15% Vel. Attacco • -30% Danno ravvicinato",
                treeBonusLabel: "Attacco -15%"
            }
        }
    },

    // ==================== 12. RELIQUIE & FORGIA COSMICA ====================
    relics: {
        screenTitle: "SCEGLI UNA RELIQUIA",
        rerollTooltip: "Rigenera le 3 Leggendarie (20 Monete)",
        rerollDone: "FATTO",
        buildBtn: "BUILD",
        subtitleBoss: "Bottino Boss (P.{floor}): Scegli 1 Reliquia Leggendaria",
        subtitleStandard: "Affina la tua build con un artefatto Leggendario",
        pickDefault: "Scegli",
        pickSelected: "Scelta",
        selectBtn: "SELEZIONA UNA RELIQUIA",
        confirmProceedBtn: "CONFERMA E PROCEDI",
        proceedNextBtn: "PROCEDI AL PROSSIMO PIANO",
        dropBannerKicker: "Reliquia",
        dropBannerDefaultTitle: "Reliquia",
        dropBannerCrystalSingular: "+1 Cristallo Viola",
        dropBannerCrystalPlural: "+{count} Cristalli Viola",
        rarities: {
            common: "COMUNE",
            rare: "RARA",
            epic: "EPICA",
            legendary: "LEGGENDARIA"
        },
        reforge: {
            sectionTitle: "Trasmutazione Leggendaria",
            statusAvailable: "1 Uso Disponibile",
            statusDone: "Completata",
            statusNeedRelic: "Richiede 1 Reliquia",
            overlayChange: "Cambia",
            btnChoose: "Scegli",
            btnDone: "Fatto",
            btnLocked: "Bloccata",
            titleAvailable: "Scambia una Leggendaria",
            descAvailable: "Sacrifica una Leggendaria che non si sposa col tuo Albero per ottenerne una nuova.",
            titleUsed: "Forgia già utilizzata",
            descUsed: "Hai già riforgiato una reliquia in questo piano.",
            titleEmpty: "Inventario Reliquie Vuoto",
            descEmpty: "Scegli la tua prima reliquia qui sopra per attivare la Forgia nei prossimi piani.",
            modalTitle: "Forgia Cosmica",
            modalSubtitle: "Tocca la reliquia da sacrificare per riforgiarla:",
            modalNoneTitle: "NESSUNA SELEZIONE",
            modalNoneDesc: "Tocca un'icona qui sopra per visualizzarne l'effetto.",
            modalCancel: "Annulla",
            modalConfirm: "Riforgia Ora",
            hintLegendary: "Trasmuta in una nuova Leggendaria",
            hintEpic: "Garantita: Epica (35% Leggendaria!)",
            hintRare: "Garantita: Rara (35% Epica!)",
            hintCommon: "Garantita: Comune (35% Rara!)",
            resultUpgradePrefix: "GRADO SUPERIORE!",
            resultNormalPrefix: "OTTENUTA:",
            noRelicAvailable: "NESSUNA RELIQUIA DISPONIBILE"
        },
        items: {
            e2: {
                name: "Riciclo Magico",
                desc: "Riduce il CD del Totem (-15%). Evocare un Totem lancia 2/3/4 dardi a ricerca (Mini/Normale/Mega, 150% Danno); l'Overdrive ne lancia 3 e a fine durata conserva 1 essenza."
            },
            l1: {
                name: "Follia Omicida",
                desc: "+40% Danni Critici. Il Teschio fluttuante diventa attivo: sui Critici spara un Dardo d'Osso a ricerca (60% Danno, non può crittare, CD 0.2s)."
            },
            l5: {
                name: "Maestria del Flow",
                desc: "Cap Combo 200. Se Combo ≥ 100: Perforazione +1; se < 100: +8 Armatura."
            },
            e6: {
                name: "Batteria a Ioni",
                desc: "Lo Scudo dura +1s, riduce i danni del 70% e folgora i nemici vicini (la frequenza scala con la Velocità d'Attacco)."
            },
            e8: {
                name: "Patto dell'Avaro",
                desc: "Le monete non spariscono. Ottieni +2% Danno e +1.5% Vel. Attacco ogni 20 monete possedute (max 10 stack: +20% Danno, +15% AtkSpd). I Critici hanno il 20% di probabilità di generare 1 moneta (CD 1.5s, non funziona su scudi o nemici invulnerabili)."
            },
            l2: {
                name: "Lama del Giudizio",
                desc: "[Mietitore d'Anime] +75% danni ai nemici sotto il 30% HP (+25% ai Boss <20% HP) e penetra il 50% degli scudi."
            },
            l4: {
                name: "Sete di Sangue Eterna",
                desc: "[Esplosione Cremisi] Ogni kill cura 1.5% HP (CD 0.5s, fino a +15% Scudo Sangue a vita piena)."
            },
            e3: {
                name: "Passo Infernale",
                desc: "La scia dello scatto scala col Danno, brucia i nemici e applica +20% danni subiti da ogni fonte. Atterraggio meteorico."
            },
            l7: {
                name: "Impatto Tonante",
                desc: "Lo scatto scatena 3 fulmini (100% Danno) che stordiscono i nemici. Atterraggio elettrico a inizio piano."
            },
            l6: {
                name: "Aegis del Guardiano",
                desc: "A fine Scudo esplode in una Nova Arcana (da 1.75x a 4.0x Danno, max 12 stack) e cura 1.5% HP per ogni colpo assorbito."
            },
            l8: {
                name: "Specchio di Giano",
                desc: "Attivare lo Scudo Cinetico o l'Ascensione lascia sul posto un Clone Olografico per 5s che replica tutti i tuoi spari al 45% del danno."
            },
            l9: {
                name: "Eco Cinetico",
                desc: "Quando esegui uno Scatto lasci al punto di partenza una Copia Spettrale che mima il tuo prossimo attacco (75% Danno) e poi esplode ad area (200% Danno)."
            },
            l10: {
                name: "Legame dei Monoliti",
                desc: "+20% Durata Totem. Collega i Totem attivi entro 480px con un Arco Energetico continuo (65% Danno/s + effetti di entrambi) e dà +12% Danno per ogni Totem in campo."
            },
            l11: {
                name: "Cuore Prismatico",
                desc: "Evocare un Totem genera anche un mini totem di colore casuale per 5s (non conta sul limite totem attivi)."
            },
            l12: {
                name: "Orbita Runica",
                desc: "2 sfere arcane orbitano attorno a te, danneggiano i nemici a contatto (55% Danno), intercettano i proiettili nemici (CD 2s per sfera) e assumono il colore della tua essenza (Bruciano, Rallentano o Curano)."
            },
            l13: {
                name: "Impatto Esoterico",
                desc: "Al cast di un Totem potenzia l'effetto per grado (Lv.1/2/3): Rosso 1.5x/2x/3x Danno, Verde Taunt 2/3/4s, Blu Freeze 2/3/4s. Totem Croma attira i nemici per 3s danneggiandoli."
            }
        }
    },

    // ==================== 13. INVENTARIO ====================
    inventory: {
        title: "Inventario",
        defaultDetailTitle: "Arsenale Eroe",
        defaultDetailBadge: "Ispettore",
        defaultDetailDesc: "Tocca un nodo o una Reliquia per scoprirne dettagli ed effetti.",
        openDetailBadge: "{relics} Leggendarie • {peaks} Peak",
        openDetailDesc: "Tocca un nodo dell'Albero delle Abilità o una Reliquia Leggendaria per leggerne l'effetto completo.",
        skillTreeHeading: "Albero Abilità",
        summaryDefault: "Piano 1 • Lv.1",
        summaryLive: "P.{floor} • Lv.{level} • Arm.{armor} • Crit ×{crit}",
        branchAttackSummary: "{minD}-{maxD} • {crit}% • {atkSec}/s",
        branchDefenseSummary: "{hp}/{maxHp} • Arm.{armor}",
        branchUtilitySummary: "Vel.{spd}% • {totems} Totem",
        relicsHeading: "Reliquie in Possesso",
        collectionBadge: "Collezione",
        relicCountSingular: "1 Leggendaria",
        relicCountPlural: "{count} Leggendarie",
        emptyRelics: "Nessuna reliquia raccolta in questa run.",
        nodeMaxWithRank: "★ MAX ({rank}/{max})",
        nodeTopLocked: "TOP • BLOCCATO",
        nodeBonusLocked: "BONUS • BLOCCATO",
        closeBtn: "Chiudi Inventario"
    },

    // ==================== 14. NEGOZIO & ALBERO ABILITÀ ====================
    shop: {
        titleMobile: "Abilità",
        titleDesktop: "Albero Abilità",
        inspectorDefaultTitle: "Seleziona Nodo",
        inspectorDefaultBadge: "Albero",
        inspectorDefaultDesc: "Tocca un nodo per vedere l'effetto.",
        inspectorDefaultBtn: "SCEGLI",
        yourRelicsPrefix: "Le Tue ",
        yourRelicsMain: "Reliquie",
        menuBtn: "Menu",
        descendBtn: "SCENDI PIÙ A FONDO",
        descendBossSub: "SFIDA IL BOSS DEL PIANO",
        descendCorruptedCoins: "+ DOPPIE MONETE",
        descendCorruptedRelic: "+ RELIQUIA GARANTITA",
        badgeTopActive: "★ TOP ATTIVO",
        badgeMax: "★ MAX",
        badgeActive: "★ ATTIVO",
        badgeTop: "★ TOP",
        badgeBonus: "BONUS",
        badgeRank: "GRADO {rank}/{max}",
        btnActive: "ATTIVO",
        btnUpgrade: "POTENZIA",
        btnUnlock: "SBLOCCA",
        btnCoinsNeeded: "MONETE",
        missingNode: "Nodo inesistente",
        reqServe: "Serve {name}",
        surchargeTop: "{n}° TOP +{pct}%",
        surchargeBranch: "{n}° ALBERO +{pct}%",
        surchargeLane: "{n}ª VIA +{pct}%",
        fmtIncZero: "{base} (max {maxShort}).",
        fmtIncMid: "Attuale: {cur} • Prossimo: {next} (max {maxShort}).",
        fmtIncMax: "{maxFull}.",
        branches: {
            attack:  { name: "Attacco", short: "ATTACCO" },
            defense: { name: "Difesa",  short: "DIFESA"  },
            utility: { name: "Utilità", short: "UTILITÀ" }
        },
        nodes: {
            // --- RAMO ATTACCO ---
            attack_root: {
                name: "Potenza", short: "Potenza",
                base: "+5% Danno Base per grado",
                cur: "+{val}% Danno Base",
                next: "+{val}%",
                maxFull: "+15% Danno Base",
                maxShort: "+15%"
            },
            attack_flat1a: {
                name: "Perforazione", short: "Perfora",
                desc: "I tuoi proiettili perforano +1 nemico (65% Danno al bersaglio secondario)."
            },
            attack_inc2a: {
                name: "Precisione", short: "Precisione",
                base: "+4% Prob. Critico per grado",
                cur: "+{val}% Prob. Critico",
                next: "+{val}%",
                maxFull: "+12% Prob. Critico",
                maxShort: "+12%"
            },
            attack_flat2a: {
                name: "Eco Critico", short: "Eco Crit.",
                desc: "I colpi Critici esplodono ad area infliggendo il 25% del danno."
            },
            attack_inc3a: {
                name: "Ferocia", short: "Ferocia",
                base: "+10% Danno Critico per grado",
                cur: "+{val}% Danno Critico",
                next: "+{val}%",
                maxFull: "+30% Danno Critico",
                maxShort: "+30%"
            },
            attack_topa: {
                name: "Colpo Mortale", short: "Mortale",
                desc: "I Critici ottengono +35% Danno Critico e penetrano il 40% degli scudi."
            },
            attack_flat1b: {
                name: "Ritmo", short: "Ritmo",
                desc: "Ogni colpo a segno genera +1 punto Combo extra."
            },
            attack_inc2b: {
                name: "Cadenza", short: "Cadenza",
                base: "+5% Velocità d'Attacco per grado",
                cur: "+{val}% Vel. Attacco",
                next: "+{val}%",
                maxFull: "+15% Velocità d'Attacco",
                maxShort: "+15%"
            },
            attack_flat2b: {
                name: "Raffica 5x", short: "Raffica",
                desc: "Ogni 5° colpo scaglia una raffica a 360° di 5 proiettili (principale 100%, radiali 60% Danno)."
            },
            attack_inc3b: {
                name: "Agguato", short: "Agguato",
                base: "+7% Danno sui nemici sopra il 70% HP per grado",
                cur: "+{val}% Danno (>70% HP)",
                next: "+{val}%",
                maxFull: "+21% Danno sui nemici sopra il 70% HP",
                maxShort: "+21%"
            },
            attack_topb: {
                name: "Tempesta", short: "Tempesta",
                desc: "30% di probabilità di sparare un proiettile extra (70% Danno) ad ogni attacco."
            },
            attack_flat1c: {
                name: "Infusione", short: "Infusione",
                desc: "Evocare un Totem infonde la tua arma di quell'elemento per 6s."
            },
            attack_inc2c: {
                name: "Furia Runica", short: "F. Runica",
                base: "+7% Danno dei Totem per grado",
                cur: "+{val}% Danno Totem",
                next: "+{val}%",
                maxFull: "+21% Danno dei Totem",
                maxShort: "+21%"
            },
            attack_flat2c: {
                name: "Frequenza", short: "Frequenza",
                desc: "Le onde dei Totem si attivano il 30% più spesso."
            },
            attack_inc3c: {
                name: "Sovraccarico", short: "Carica",
                base: "+5% Danno Totem e +3% Danno Arma per Totem attivo per grado",
                cur: "+{v1}% Totem / +{v2}% Arma",
                next: "+{v1}% / +{v2}%",
                maxFull: "+15% Danno Totem e +9% Danno Arma per ogni Totem attivo",
                maxShort: "+15% / +9%"
            },
            attack_topc: {
                name: "Sentinella Runica", short: "Sentinella",
                desc: "Ogni Totem spara un attacco singolo contro un nemico vicino con gli effetti dell'onda al 60% di efficacia."
            },

            // --- RAMO DIFESA ---
            defense_root: {
                name: "Tempra", short: "Tempra",
                descZero: "+{hpStep} HP Max (scala col piano) e +2 Armatura per grado (max 3 gradi).",
                descMid: "Attuale: +{armor} Armatura • Prossimo: +{hpStep} HP Max, +2 Armatura ({r}/3).",
                descMax: "+6 Armatura e +{totalHp} HP Massimi ottenuti."
            },
            defense_flat1a: {
                name: "Rigenerazione", short: "Rigenera",
                desc: "Recuperi l'1.5% degli HP Massimi al secondo dopo 3s fuori dal combattimento."
            },
            defense_inc2a: {
                name: "Linfa Vitale", short: "Linfa",
                base: "+7% HP Massimi per grado",
                cur: "+{val}% HP Massimi",
                next: "+{val}%",
                maxFull: "+21% HP Massimi",
                maxShort: "+21%"
            },
            defense_flat2a: {
                name: "Ristoro", short: "Ristoro",
                desc: "Ogni 10 nemici uccisi recuperi il 4% degli HP Massimi."
            },
            defense_inc3a: {
                name: "Benedizione", short: "Cure+",
                base: "+10% efficacia di tutte le Cure per grado",
                cur: "+{val}% Cure",
                next: "+{val}%",
                maxFull: "+30% efficacia di tutte le Cure",
                maxShort: "+30%"
            },
            defense_topa: {
                name: "Scudo della Fenice", short: "Fenice",
                desc: "Una volta per piano, alla morte risorgi istantaneamente con il 50% HP (1.5s invulnerabile) e respingi i nemici."
            },
            defense_flat1b: {
                name: "Barriera", short: "Barriera",
                desc: "Inizi ogni piano con una Barriera pari al 15% degli HP Massimi."
            },
            defense_inc2b: {
                name: "Corazza", short: "Corazza",
                base: "+3 Armatura per grado",
                cur: "+{val} Armatura",
                next: "+{val}",
                maxFull: "+9 Armatura",
                maxShort: "+9 Arm"
            },
            defense_flat2b: {
                name: "Pelle di Ferro", short: "P. Ferro",
                desc: "Ogni 5s limita un colpo nemico al massimo al 20% degli HP Massimi."
            },
            defense_inc3b: {
                name: "Tenacia", short: "Tenacia",
                base: "-7% danni subiti sotto il 40% HP per grado",
                cur: "-{val}% danni (<40% HP)",
                next: "-{val}%",
                maxFull: "-21% danni subiti sotto il 40% HP",
                maxShort: "-21%"
            },
            defense_topb: {
                name: "Colosso", short: "Colosso",
                desc: "+10 Armatura, +20% HP Massimi e immunità ai rallentamenti."
            },
            defense_flat1c: {
                name: "Urto Sismico", short: "Urto",
                desc: "Attivare lo Scudo sprigiona un'onda che stordisce i nemici vicini (0.8s)."
            },
            defense_inc2c: {
                name: "Bastione", short: "Bastione",
                base: "+0.40s durata dello Scudo per grado",
                cur: "+{val}s Scudo",
                next: "+{val}s",
                maxFull: "+1.2s durata dello Scudo",
                maxShort: "+1.2s"
            },
            defense_flat2c: {
                name: "Egida Auto", short: "Egida Auto",
                desc: "Attiva automaticamente uno Scudo Cinetico ogni 15 secondi."
            },
            defense_inc3c: {
                name: "Frenesia Egida", short: "Atk Scudo",
                base: "+6% Velocità d'Attacco con Scudo attivo per grado",
                cur: "+{val}% Vel. Atk",
                next: "+{val}%",
                maxFull: "+18% Velocità d'Attacco con Scudo attivo",
                maxShort: "+18%"
            },
            defense_topc: {
                name: "Egida Gemella", short: "Egida 2x",
                desc: "Finché lo Scudo è attivo spari un doppio proiettile ravvicinato (75% × 2 Danno)."
            },

            // --- RAMO UTILITÀ ---
            utility_root: {
                name: "Maestria del Tempo", short: "Tempo",
                base: "+3% Mov e -5% CDR globale (Scatto/Scudo/Totem) per grado",
                cur: "+{v1}% Mov, -{v2}% CDR",
                next: "+{v1}% / -{v2}%",
                maxFull: "+9% Mov e -15% CDR globale (Scatto/Scudo/Totem)",
                maxShort: "+9% / -15%"
            },
            utility_flat1a: {
                name: "Scatto Fantasma", short: "Fantasma",
                desc: "Invulnerabile per 0.35s in Scatto e rallenta del 30% (1.5s) i nemici vicini lungo la traiettoria."
            },
            utility_inc2a: {
                name: "Slancio", short: "Slancio",
                base: "-8% ricarica Scatto per grado",
                cur: "-{val}% CD Scatto",
                next: "-{val}%",
                maxFull: "-24% ricarica Scatto (~-35% col Root)",
                maxShort: "-24% CD"
            },
            utility_flat2a: {
                name: "Lama Vento", short: "L. Vento",
                desc: "Dopo lo Scatto, i tuoi prossimi 2 colpi sono Critici garantiti con +25% Danno Critico bonus."
            },
            utility_inc3a: {
                name: "Slancio Tattico", short: "Tattico",
                base: "+0.5s durata Combo e +6% Danno ai nemici sotto CC (Slow/Freeze/Stun) per grado",
                cur: "+{v1}s Combo, +{v2}% vs CC",
                next: "+{v1}s / +{v2}%",
                maxFull: "+1.5s durata Combo e +18% Danno ai nemici sotto CC",
                maxShort: "+1.5s / +18%"
            },
            utility_topa: {
                name: "Scatto Glaciale", short: "Glaciale",
                desc: "Ogni 3° Scatto scatena una Nova (200% Danno) che congela i nemici per 1.8s; i nemici congelati subiscono +20% Danni (Shatter)."
            },
            utility_flat1b: {
                name: "Onda Istantanea", short: "Onda 0s",
                desc: "L'impatto iniziale all'evocazione del Totem copre il 100% del raggio con +50% potenza."
            },
            utility_inc2b: {
                name: "Sintonia", short: "Sintonia",
                base: "-8% tempo di ricarica Totem per grado",
                cur: "-{val}% CD Totem",
                next: "-{val}%",
                maxFull: "-24% tempo di ricarica Totem (~-35% col Root)",
                maxShort: "-24% CD"
            },
            utility_flat2b: {
                name: "Eco del Bioma", short: "Bioma",
                desc: "+20% efficacia su Totem Bioma/Croma, +10% su tutti gli altri Totem e +10% carica Ascensione al cast."
            },
            utility_inc3b: {
                name: "Risonanza", short: "Raggio+",
                base: "+8% Raggio, +8% Durata e +4% Vulnerabilità extra sulle onde Totem per grado",
                cur: "+{v1}% Rag/Dur, +{v2}% Vuln",
                next: "+{v1}% / +{v2}%",
                maxFull: "+24% Raggio/Durata e +12% danni subiti extra sulle onde Totem",
                maxShort: "+24% / +12%"
            },
            utility_topb: {
                name: "Triade Arcana", short: "Triade",
                desc: "+1 Totem massimo attivo; con almeno 2 Totem in campo ottieni +25% potenza Totem e -15% CD Scatto/Scudo."
            },
            utility_flat1c: {
                name: "Magnete", short: "Magnete",
                desc: "Attrae automaticamente le monete a distanza."
            },
            utility_inc2c: {
                name: "Catalizzatore", short: "Ulti+",
                base: "+10% carica Ascensione per grado",
                cur: "+{val}% Carica Ulti",
                next: "+{val}%",
                maxFull: "+30% carica Ascensione",
                maxShort: "+30%"
            },
            utility_flat2c: {
                name: "Riflesso Scudo", short: "Riflesso",
                desc: "Parare con lo Scudo riduce di 0.7s CD Scatto/Totem e dà +4% Ulti; raccogliere un'Essenza riduce di 0.5s CD Scatto/Scudo."
            },
            utility_inc3c: {
                name: "Saggezza", short: "Saggezza",
                base: "+10% XP, +10% durata Essenze/Overdrive e +4% Danno con Essenza attiva per grado",
                cur: "+{v1}% XP/Ess, +{v2}% Danno",
                next: "+{v1}% / +{v2}%",
                maxFull: "+30% XP/Essenze e +12% Danno con Essenza attiva",
                maxShort: "+30% / +12%"
            },
            utility_topc: {
                name: "Ascensione Infinita", short: "Ascesa+",
                desc: "Ogni 3 kill (o 3 colpi sui Boss) estende l'Ascensione di +0.65s (max +5s); al termine conservi il 15% di carica."
            }
        }
    },

    // ==================== 15. TUTORIAL ====================
    tutorial: {
        defaultTag: "GUIDA",
        defaultTitle: "Movimento",
        closeTooltip: "Chiudi suggerimento",
        completedTag: "COMPLETATO!",
        perfectLabel: "Perfetto!",
        progressMove: "Muoviti ({pct}%)",
        progressShoot: "Colpisci ({cur}/{max})",
        progressDash: "Schiva ({cur}/{max})",
        progressShield: "Assorbi ({cur}/{max})",
        progressEssenceCollect: "Raccogli un'Essenza",
        progressEssenceHit: "Colpi infusi ({cur}/{max})",
        progressTotem: "Evoca su nemici ({cur}/{max})",
        progressClearWave: "Rimasti: {count}",
        progressClearWaveOne: "1 nemico rimasto",
        progressClearWaveMany: "{count} nemici rimasti",
        progressObeliskFind: "Trova l'Obelisco",
        progressObeliskDrain: "Prosciuga ({pct}%)",
        progressUltimate: "Attiva Ascensione",
        floatDodged: "SCHIVATO! ({cur}/{max})",
        floatTotemNearEnemies: "EVOCA VICINO AI NEMICI!",
        floatSecondChance: "SECONDA CHANCE! (+35% HP)",
        steps: {
            move: {
                tag: "BASI • 1/8",
                title: "Movimento",
                htmlTouch: 'Usa lo <kbd class="tut-key">STICK SX</kbd> in basso a sinistra per spostarti liberamente nell\'arena.',
                htmlGamepad: 'Usa lo <kbd class="tut-key">STICK SX</kbd> per muoverti liberamente nell\'arena.',
                htmlPc: 'Usa <kbd class="tut-key">W A S D</kbd> o le <kbd class="tut-key">FRECCE</kbd> per muoverti liberamente nell\'arena.'
            },
            shoot: {
                tag: "BASI • 2/8",
                title: "Attacco",
                htmlTouch: 'Arrivano gli <strong>Orchi</strong>! Trascina lo <kbd class="tut-key">STICK DX</kbd> per mirare e colpirli.',
                htmlGamepad: 'Arrivano gli <strong>Orchi</strong>! Mira con lo <kbd class="tut-key">STICK DX</kbd> e premi <kbd class="tut-key">RT</kbd> per colpirli.',
                htmlPc: 'Arrivano gli <strong>Orchi</strong>! Mira col <kbd class="tut-key">MOUSE</kbd> e tieni premuto <kbd class="tut-key">CLICK SX</kbd> per colpirli.'
            },
            dash: {
                tag: "BASI • 3/8",
                title: "Scatto Rapido",
                htmlTouch: 'I <strong>Goblin</strong> caricano in picchiata! Tocca <kbd class="tut-key">FULMINE</kbd> al momento giusto per <strong>schivare gli attacchi</strong>.',
                htmlGamepad: 'I <strong>Goblin</strong> caricano in picchiata! Premi <kbd class="tut-key">A</kbd> o <kbd class="tut-key">LB</kbd> per <strong>schivare gli attacchi</strong>.',
                htmlPc: 'I <strong>Goblin</strong> caricano in picchiata! Premi <kbd class="tut-key">SPAZIO</kbd> al momento giusto per <strong>schivare gli attacchi</strong>.'
            },
            shield: {
                tag: "BASI • 4/8",
                title: "Scudo Cinetico",
                htmlTouch: 'Gli <strong>Arcieri</strong> ti prendono di mira! Tocca <kbd class="tut-key">SCUDO</kbd> per <strong>assorbire i proiettili</strong>.',
                htmlGamepad: 'Gli <strong>Arcieri</strong> ti prendono di mira! Premi <kbd class="tut-key">X</kbd> per attivare lo Scudo e <strong>assorbire i proiettili</strong>.',
                htmlPc: 'Gli <strong>Arcieri</strong> ti prendono di mira! Premi <kbd class="tut-key">SHIFT</kbd> per attivare lo Scudo e <strong>assorbire i proiettili</strong>.'
            },
            essence: {
                tag: "BASI • 5/8",
                title: "Essenze Elementali",
                html: 'Raccogli un\'<strong>Essenza</strong> (<strong class="text-rose-300">Fuoco</strong>, <strong class="text-sky-300">Gelo</strong>, <strong class="text-emerald-300">Natura</strong>) per potenziare i proiettili e <strong>colpire i nemici</strong>!'
            },
            totem: {
                tag: "BASI • 6/8",
                title: "Evoca un Totem",
                htmlTouch: 'Avvicinati a un <strong>gruppo di nemici</strong> e tocca <kbd class="tut-key">TOTEM</kbd> per evocare un <strong>Totem</strong> su di loro: danneggia e controlla l\'area, poi eliminali!',
                htmlGamepad: 'Avvicinati a un <strong>gruppo di nemici</strong> e premi <kbd class="tut-key">B</kbd> per evocare un <strong>Totem</strong> su di loro: danneggia e controlla l\'area, poi eliminali!',
                htmlPc: 'Avvicinati a un <strong>gruppo di nemici</strong> e premi <kbd class="tut-key">Q</kbd> per evocare un <strong>Totem</strong> su di loro: danneggia e controlla l\'area, poi eliminali!'
            },
            clear_wave: {
                tag: "CONTINUA COMBATTIMENTO",
                title: "Elimina i Nemici",
                html: "Ottimo! Ora <strong>sconfiggi i nemici rimasti</strong> nell'arena per passare alla prossima prova."
            },
            obelisk: {
                tag: "BASI • 7/8",
                title: "Obelisco Arcano",
                html: "Segui l'indicatore verso l'<strong>Obelisco Arcano</strong> e resta dentro il cerchio luminoso finché si <strong>svuota completamente</strong> per un buff!"
            },
            ultimate: {
                tag: "BASI • 8/8",
                title: "Ascensione Pronta!",
                htmlTouch: 'Barra Suprema al 100%! Tocca <kbd class="tut-key">VIOLA</kbd> per scatenare l\'<strong>Ascensione</strong>: velocità, danni e rigenerazione!',
                htmlGamepad: 'Barra Suprema al 100%! Premi <kbd class="tut-key">Y</kbd> per scatenare l\'<strong>Ascensione</strong>: velocità, danni e rigenerazione!',
                htmlPc: 'Barra Suprema al 100%! Premi <kbd class="tut-key">CLICK DX</kbd> per scatenare l\'<strong>Ascensione</strong>: velocità, danni e rigenerazione!'
            },
            overdrive: {
                tag: "POTERE MASSIMO",
                titleOverdrive: "Overdrive & Mega Totem!",
                titleChroma: "Totem Croma Pronto!",
                html: '3 essenze uguali scatenano l\'<strong>Overdrive</strong> sull\'arma e permettono un <strong>Mega Totem</strong>! 3 essenze diverse evocano il potentissimo <strong class="text-amber-200">Totem Croma</strong>!'
            },
            portal: {
                tag: "FINE PIANO",
                title: "Portale Aperto!",
                html: "Barra al <strong>100%</strong>! Raccogli le <strong>monete residue</strong> durante il countdown e preparati a scendere al piano successivo."
            },
            relics: {
                tag: "PROGRESSIONE",
                title: "Reliquie Leggendarie",
                html: "Scegli <strong>1 Reliquia</strong> per stravolgere la tua build. Puoi usare il <strong>Reroll</strong> con le monete o scambiare una vecchia reliquia nella <strong>Forgia</strong>."
            },
            shop: {
                tag: "PROGRESSIONE",
                title: "Albero Abilità",
                html: "Spendi le monete tra <strong>Attacco, Difesa e Utilità</strong> per costruire e potenziare la tua build!"
            },
            corrupted: {
                tag: "SFIDA SPECIALE",
                title: "Piano Corrotto!",
                html: "Questo piano ha una <strong>Maledizione attiva</strong>, ma completarlo ti premia con <strong>Doppie Monete</strong> o una <strong>Reliquia extra</strong>!"
            },
            boss: {
                tag: "BOSS DEL PIANO",
                title: "Sfida il Boss!",
                html: "Osserva i segnali a terra per schivare e distruggi i <strong>nodi protettivi</strong> del Boss per stordirlo e infliggere danni enormi!"
            },
            mega_elite: {
                tag: "NEMICO SPECIALE",
                title: "Mega-Elite!",
                html: "I <strong>Mega-Elite</strong> sono mostri potenti da sconfiggere, ognuno dotato della <strong>propria aura unica</strong>! Droppano Essenze, tante Monete e possono rilasciare una <strong>Reliquia</strong>."
            },
            floor_goal: {
                tag: "OBIETTIVO PIANO",
                title: "Completa il Piano",
                html: "Ottimo lavoro! Ora sconfiggi i mostri finché la <strong>barra viola in alto</strong> non raggiunge il <strong>100%</strong> per aprire il portale!"
            },
            floor2_ready: {
                tag: "ADDESTRAMENTO COMPLETATO",
                title: "Metti Tutto in Pratica!",
                html: "Hai appreso tutte le basi! Ora <strong>metti in pratica</strong> schivata, scudo, essenze, totem e Ascensione per affrontare i piani più profondi. Buona fortuna!"
            }
        }
    },

    // ==================== 16. MESSAGGI DI COMBATTIMENTO & ANNUNCI ====================
    combat: {
        comboThresholds: {
            25: "CARNAGE!",
            50: "UNSTOPPABLE!",
            75: "GODLIKE!",
            100: "ULTRA KILL!",
            200: "APOCALYPSE!",
            300: "TRANSCENDENT!"
        },
        // Giocatore, Essenze, Totem & Abilità
        purpleCrystalPlus: "CRISTALLO VIOLA +1",
        overdrivePlus: "+OVERDRIVE!",
        overdriveActive: "OVERDRIVE",
        totemMegaChroma: "MEGA CROMA TOTEM!",
        totemForge: "TOTEM FUCINA",
        totemCryo: "TOTEM CRIOGENICO",
        totemSylvan: "TOTEM SILVANO",
        totemPrefixMega: "MEGA ",
        totemPrefixMini: "MINI ",
        totemBiomeBonus: " (+20% BIOMA!)",
        totemUltBonus: " +10% ULT",
        totemTaunt: "ESCA {sec}s!",
        ascension: "ASCENSIONE!",
        ascensionFull: "ASCENSIONE 100%!",
        ascensionExtend: "+{sec}s ASCENSIONE!",
        ascensionExtendMax: "+{sec}s ASCENSIONE (MAX)",
        levelUp: "LEVEL UP!",
        speedStacks: "VEL +{pct}%",
        stunnedCount: "STORDITI ({count})!",
        aegisNova: "AEGIS NOVA ({stacks}x)!",
        aegis: "EGIDA!",
        janusClone: "CLONE DI GIANO!",
        kineticEcho: "ECO CINETICO!",
        frostNova: "NOVA GELIDA!",
        ironSkin: "PELLE DI FERRO!",
        phoenixShield: "SCUDO DELLA FENICE (+50% HP)!",
        windDash50: "+50% SCATTO",
        windDash25: "+25% SCATTO",
        crimsonKillReward: "+1 MONETA | +{heal} HP",
        extraLife: "VITA EXTRA!",
        maxLivesHeal: "MAX VITE! (+{heal} HP)",
        powerAcquired: "POTERE ACQUISITO",
        criticalReforge: "RIFORGIA CRITICA!",
        allLegendariesCoins: "+30 MONETE (LEGGENDARIE COMPLETE)!",
        respawn: "RESPAWN!",
        coinsLost: "-{count} MONETE",
        portalOpening: "IL PORTALE SI APRE!",
        portalUnstable: "PORTALE INSTABILE!",
        floorCorrupted: "PIANO CORROTTO",
        floorDescent: "DISCESA AL PIANO {floor}",
        arcaneWarp: "VARCO ARCANO!",
        gfxOptimized: "GRAFICA OTTIMIZZATA",
        batterySaverOn: "RISPARMIO BATTERIA ATTIVATO",

        // Obelischi
        obeliskDrained: "OBELISCO PROSCIUGATO!",
        obeliskUlt50: "+50% ULT",
        obeliskUlt25: "+25% ULT",
        obeliskCorruptedBuff: "+10% ATK/VEL {sec}s",
        obeliskRedBuff: "FUOCO & RESPINTA {sec}s",
        obeliskBlueBuff: "GELIDITÀ & STUN {sec}s",
        obeliskGreenBuff: "RIGENERAZIONE & SCUDO {sec}s",

        // Nemici & Trappole
        prisonBroken: "PRIGIONE INFRANTA! STORDITO 1.5s",
        arcaneEvasion: "EVASIONE ARCANA!",
        arcanePrison: "PRIGIONE ARCANA!",
        slimeSurprise: "SLIME!",
        nemesisDark: "NEMESI OSCURA!",
        megaHunter: "MEGA: CACCIATORE!",
        megaOverload: "MEGA: SOVRACCARICO!",
        goldenElite: "ELITE DORATO",
        furious: "FURENTE!",
        hatch: "SCHIUSA!",
        refusion: "RIFUSIONE!",
        stunned: "STORDITO!",
        stun15: "STUN 1.5s!",
        immune: "IMMUNE",
        blockedAstral: "BLOCCATO (ASTRALE)",
        blocked: "BLOCCATO",
        coreExploded: "NUCLEO ESPLOSO!",
        jackpot: "JACKPOT!",
        megaEliteDefeated: "MEGA ELITE SCONFITTO!",
        overload: "SOVRACCARICO!",
        heraldDefeated: "ARALDO ABBATTUTO!",

        // Boss
        bossVictoryAnnouncer: "L'OSCURITÀ SI DIRADA!",
        bossVictoryFloat: "VITTORIA!",
        bossVulnerableDefault: "VULNERABILE!",
        bossVulnDmgBonus: "+55% DANNO SUBITO!",
        bossRemainingOne: "1 RIMASTO",
        bossRemainingMany: "{count} RIMASTI",
        bossCrystalBroken: "CRISTALLO INFRANTO! ({rem})",
        bossCocoonBroken: "BOZZOLO DISTRUTTO! ({rem})",
        bossCircuitBroken: "CIRCUITO SPEZZATO!",
        bossSymbiosisBroken: "SIMBIOSI SPEZZATA!",
        bossArchonExposed: "ARCONTE ESPOSTO!",
        bossQueenStunned: "SOVRANA STORDITA!",
        bossPhase2Blue: "FASE II: FURIA CINETICA!",
        bossPhase2Green: "FASE II: FURIA DELL'ALVEARE!",
        bossPhase2Red: "FASE II: FURIA DELLA FORGIA!",
        bossSymbiosisHeal: "+{heal} SIMBIOSI",
        bossOuterRing: "ANELLO ESTERNO!",
        bossFurnaceOpen: "FORNACE APERTA!",
        bossLinesArmed: "LINEE INNESCATE!",
        bossCoreExposed: "NUCLEO ESPOSTO!",
        bossMagmaRings: "DOPPIO ANELLO MAGMATICO!",
        bossForgeSlam: "MARTELLATA!",
        bossCharge: "CARICA!",
        bossTriBlitz: "TRIPLO BLITZ A TRIANGOLO!",
        bossDoubleBlitz: "DOPPIO BLITZ!",
        bossHiveCall: "RICHIAMO DELL'ALVEARE!",
        bossLeap: "BALZO!",
        bossExhausted: "ESAURITA!",
        bossCrash: "SCHIANTO!",
        bossCrashStun: "STORDITO! VULNERABILE!",
        bossCounter: "CONTRATTACCO!",
        bossParriedM: "PARATO!",
        bossParriedF: "PARATA!",
        bossOverheated: "SURRISCALDATO!",
        bossEmptyImpact: "IMPATTO A VUOTO!",
        bossOverpressure: "SOVRAPPRESSIONE!",
        bossFurnaceBroken: "FORNACE INFRANTA!"
    }
};

// ============================================================================
//  HELPER DI LETTURA & APPLICAZIONE AL DOM (NON SERVE MODIFICARE QUI SOTTO)
// ============================================================================
window.getText = function(path, vars, fallback) {
    let cur = window.GAME_TEXTS;
    if (path && cur) {
        const parts = String(path).split('.');
        for (let i = 0; i < parts.length; i++) {
            if (cur == null || typeof cur !== 'object' || !(parts[i] in cur)) {
                cur = undefined;
                break;
            }
            cur = cur[parts[i]];
        }
    }
    let out = (typeof cur === 'string') ? cur : (fallback !== undefined ? fallback : '');
    if (vars && typeof vars === 'object' && out) {
        out = out.replace(/\{([a-zA-Z0-9_]+)\}/g, (m, k) => (vars[k] !== undefined ? String(vars[k]) : m));
    }
    return out;
};

window.applyGameTexts = function(root) {
    const scope = root || document;
    if (!scope || !scope.querySelectorAll) return;
    if (!root && window.GAME_TEXTS && window.GAME_TEXTS.meta && window.GAME_TEXTS.meta.pageTitle) {
        document.title = window.GAME_TEXTS.meta.pageTitle;
    }
    scope.querySelectorAll('[data-text-key]').forEach(el => {
        const val = window.getText(el.getAttribute('data-text-key'));
        if (val !== '') el.textContent = val;
    });
    scope.querySelectorAll('[data-text-mirror]').forEach(el => {
        const val = window.getText(el.getAttribute('data-text-mirror'));
        if (val !== '') {
            el.textContent = val;
            el.setAttribute('data-text', val);
        }
    });
    scope.querySelectorAll('[data-html-key]').forEach(el => {
        const val = window.getText(el.getAttribute('data-html-key'));
        if (val !== '') el.innerHTML = val;
    });
    scope.querySelectorAll('[data-title-key]').forEach(el => {
        const val = window.getText(el.getAttribute('data-title-key'));
        if (val !== '') el.title = val;
    });
    scope.querySelectorAll('[data-placeholder-key]').forEach(el => {
        const val = window.getText(el.getAttribute('data-placeholder-key'));
        if (val !== '') el.placeholder = val;
    });
    scope.querySelectorAll('[data-alt-key]').forEach(el => {
        const val = window.getText(el.getAttribute('data-alt-key'));
        if (val !== '') el.alt = val;
    });
};

if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => window.applyGameTexts());
    } else {
        window.applyGameTexts();
    }
}
