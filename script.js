import { auth } from "./firebase.js";

import {

    onAuthStateChanged,

    signOut

} from "https://www.gstatic.com/firebasejs/12.15.0/firebase-auth.js";





/* =========================================================================
   EAR TRAINER PRO — script.js
   Motor de audio (Web Audio API) + lógica de interfaz.
   ========================================================================= */

(function () {
  'use strict';

  /* =======================================================================
     ESTADO GLOBAL
  ======================================================================= */

  const state = {
    ctx: null,

    trackActual: null,    // { buffer, nombre } — compartido, pero cada sección tiene su propio reproductor

    rangoActual: 'graves',
    modoEq: 'corte',       // 'corte' | 'suma'
    intensidadEq: 12,      // 12 | 6 | 3 (dB)
    modoComp: 'ratio',      // 'ratio' | 'envolvente'

    eqRespuesta: null,     // { freq, gain, indiceCorrecto }
    eqDesbloqueado: false, // true tras responder (el módulo deja de estar en gris/bloqueado)
    eqLibre: false,        // true = candado abierto: mover libremente frecuencia + ganancia
                            // false = candado cerrado: solo se puede subir/bajar dB en la banda del ejercicio

    compRespuesta: null,   // { ratio, opciones:[...] }
    compDesbloqueado: false,

    envRespuesta: null,    // { param, valores:{attack,decay,sustain,release} }
    envDesbloqueado: false,

    stats: { aciertos: 0, total: 0, racha: 0, nivel: 1, xp: 0, xpNecesaria: 100 },

    bufferCache: {}
  };

  const RANGOS = {
    graves: { bandas: [63, 125, 250], label: '31.5 – 500 Hz' },
    medias: { bandas: [500, 1000, 2000], label: '500 Hz – 2 kHz' },
    agudas: { bandas: [4000, 8000, 16000], label: '2 kHz – 16 kHz' }
  };

  const RATIO_OPCIONES = [2, 4, 8, 20];

  const LIBRERIA = {
    WhiteNoise: [
      { nombre: 'Ruido Blanco Continuo', ruido: true }
    ],
    Rock: [
      { nombre: 'Gorillaz', url: 'https://res.cloudinary.com/da7wh45em/video/upload/v1781908269/Gorillaz_hcghhb.wav' },
      { nombre: 'Led Zeppelin - Stairway To Heaven', url: 'https://res.cloudinary.com/da7wh45em/video/upload/v1782309176/Led_Zeppelin_-_Stairway_To_Heaven_Official_Audio_jqvxsm.mp3' },
      { nombre: 'Metallica - Enter Sandman', url: 'https://res.cloudinary.com/da7wh45em/video/upload/v1782310006/Metallica__Enter_Sandman_Official_Music_Video_bmw2qf.mp3' },
      { nombre: 'Radiohead - Creep', url: 'https://res.cloudinary.com/da7wh45em/video/upload/v1782310006/Radiohead_-_Creep_jqing8.mp3' },
      { nombre: 'Franz Ferdinand - Take Me Out', url: 'https://res.cloudinary.com/da7wh45em/video/upload/v1782310006/Franz_Ferdinand_-_Take_Me_Out_Video_hb8xwd.mp3' },
      { nombre: 'Linkin Park - In The End', url: 'https://res.cloudinary.com/da7wh45em/video/upload/v1782310007/In_The_End_Official_HD_Music_Video_-_Linkin_Park_izbw1a.mp3' },
      { nombre: "Guns N' Roses - Sweet Child O' Mine", url: 'https://res.cloudinary.com/da7wh45em/video/upload/v1782310007/Guns_N_Roses_-_Sweet_Child_O_Mine_Official_Music_Video_giunsw.mp3' },
      { nombre: 'Aerosmith - Dream On', url: 'https://res.cloudinary.com/da7wh45em/video/upload/v1782310008/Aerosmith_-_Dream_On_Audio_hf3ihn.mp3' },
      { nombre: 'AC/DC - Back In Black', url: 'https://res.cloudinary.com/da7wh45em/video/upload/v1782310008/ACDC_-_Back_In_Black_Official_Video_oal7qd.mp3' },
      { nombre: 'Eagles - Hotel California', url: 'https://res.cloudinary.com/da7wh45em/video/upload/v1782310008/Eagles_-_Hotel_California_Official_Audio_wrpnh9.mp3' },
      { nombre: 'Nirvana - Smells Like Teen Spirit', url: 'https://res.cloudinary.com/da7wh45em/video/upload/v1782310010/Nirvana_-_Smells_Like_Teen_Spirit_Official_Music_Video_fot58a.mp3' }
    ],
    Pop: [
      { nombre: 'Harry Styles - Sign of the Times', url: 'https://res.cloudinary.com/da7wh45em/video/upload/v1781911256/Harry_Styles_-_Sign_of_the_Times_Official_Video_1_byqhd1.wav' },
      { nombre: 'Miley Cyrus - Flowers', url: 'https://res.cloudinary.com/da7wh45em/video/upload/v1782311197/Miley_Cyrus_-_Flowers_Official_Video_iolpil.mp3' },
      { nombre: 'Michael Jackson - Beat It', url: 'https://res.cloudinary.com/da7wh45em/video/upload/v1782311197/Beat_It_-_Michael_Jackson_Lyrics_wn8cye.mp3' },
      { nombre: 'Justin Bieber - Sorry', url: 'https://res.cloudinary.com/da7wh45em/video/upload/v1782311198/Justin_Bieber_-_Sorry_PURPOSE___The_Movement_lzwslq.mp3' },
      { nombre: 'Bruno Mars - Locked Out Of Heaven', url: 'https://res.cloudinary.com/da7wh45em/video/upload/v1782311198/Bruno_Mars_-_Locked_Out_Of_Heaven_awybhb.mp3' },
      { nombre: 'Lady Gaga - Bad Romance', url: 'https://res.cloudinary.com/da7wh45em/video/upload/v1782311199/Lady_Gaga_-_Bad_Romance_Official_Music_Video_z9ovbf.mp3' },
      { nombre: 'Mark Ronson ft. Bruno Mars - Uptown Funk', url: 'https://res.cloudinary.com/da7wh45em/video/upload/v1782311199/Mark_Ronson_-_Uptown_Funk_Official_Video_ft._Bruno_Mars_nwgrys.mp3' },
      { nombre: 'Lady Gaga - Poker Face', url: 'https://res.cloudinary.com/da7wh45em/video/upload/v1782311199/Lady_Gaga_-_Poker_Face_z6oyvz.mp3' },
      { nombre: 'Katy Perry - Firework', url: 'https://res.cloudinary.com/da7wh45em/video/upload/v1782311201/Katy_Perry_-_Firework_Official_Music_Video_pyam2k.mp3' },
      { nombre: 'Adele - Rolling in the Deep', url: 'https://res.cloudinary.com/da7wh45em/video/upload/v1782311201/Adele_-_Rolling_in_the_Deep_Official_Music_Video_diqtbn.mp3' },
      { nombre: 'Michael Jackson - Billie Jean', url: 'https://res.cloudinary.com/da7wh45em/video/upload/v1782311201/Michael_Jackson_-_Billie_Jean_Official_Video_pevoaq.mp3' }
    ],
    HipHop: [
      { nombre: '2Pac ft. Talent - Changes', url: 'https://res.cloudinary.com/da7wh45em/video/upload/v1782312073/2Pac_-_Changes_ft._Talent_ch2m3b.mp3' },
      { nombre: 'Travis Scott ft. Drake - Sicko Mode', url: 'https://res.cloudinary.com/da7wh45em/video/upload/v1782312073/Travis_Scott_-_SICKO_MODE_ft._Drake_jm74hg.mp3' },
      { nombre: 'The Notorious B.I.G. - Juicy', url: 'https://res.cloudinary.com/da7wh45em/video/upload/v1782312074/The_Notorious_B.I.G._-_Juicy_Official_Video_4K_ycb3vc.mp3' },
      { nombre: 'Kanye West ft. Jamie Foxx - Gold Digger', url: 'https://res.cloudinary.com/da7wh45em/video/upload/v1782312075/Kanye_West_-_Gold_Digger_ft._Jamie_Foxx_h3ivbi.mp3' },
      { nombre: '2Pac - California Love', url: 'https://res.cloudinary.com/da7wh45em/video/upload/v1782312075/California_Love_Original_Version_dcrjqe.mp3' },
      { nombre: 'Drake - Hotline Bling', url: 'https://res.cloudinary.com/da7wh45em/video/upload/v1782312076/Drake_-_Hotline_Bling_Official_Audio_lhevdq.mp3' },
      { nombre: 'Kendrick Lamar - Humble', url: 'https://res.cloudinary.com/da7wh45em/video/upload/v1782312076/Kendrick_Lamar_-_HUMBLE._olhnp3.mp3' },
      { nombre: 'Jay-Z ft. Alicia Keys - Empire State Of Mind', url: 'https://res.cloudinary.com/da7wh45em/video/upload/v1782312077/JAY-Z_-_Empire_State_Of_Mind_ft._Alicia_Keys_zq5czq.mp3' },
      { nombre: 'Eminem - The Real Slim Shady', url: 'https://res.cloudinary.com/da7wh45em/video/upload/v1782312079/Eminem_-_The_Real_Slim_Shady_Official_Video_-_Clean_Version_fgmey6.mp3' },
      { nombre: 'Eminem - Lose Yourself', url: 'https://res.cloudinary.com/da7wh45em/video/upload/v1782312080/Eminem_-_Lose_Yourself_oaqlo5.mp3' }
    ]
  };

  /* =======================================================================
     ELEMENTOS DEL DOM
  ======================================================================= */

  const el = {};

  function cachearElementos() {
    const ids = [
      'texto-marcador', 'texto-precision', 'texto-racha', 'nivel-usuario',
      'xp-fill', 'xp-texto', 'texto-pista-actual',
     'input-audio', 'btn-pista-aleatoria',
      'texto-rango-activo',
      'btn-nuevo-ejercicio', 'texto-resultado', 'pregunta-eq',
      'modulo-eq', 'estado-eq', 'eq-svg-el', 'eq-grid', 'curva-eq', 'punto-eq',
      'fader-eq', 'eq-banda', 'eq-valor', 'btn-reset-eq',
      'btn-lock-eq', 'icon-lock-closed', 'icon-lock-open', 'hint-eq',
      'btn-nuevo-comp', 'texto-resultado-comp',
      'modulo-comp', 'estado-comp', 'comp-svg-el', 'comp-grid', 'comp-curva',
      'comp-knob', 'comp-knob-valor',
      'comp-ratio-block', 'comp-env-block',
      'btn-nuevo-env', 'pregunta-env', 'texto-resultado-env',
      'modulo-env', 'estado-env', 'env-svg-el', 'env-curva',
      'fader-env', 'env-param-label', 'env-param-valor', 'btn-replay-env',
      'explicacion-eq', 'explicacion-eq-texto',
      'explicacion-comp', 'explicacion-comp-texto',
      'explicacion-env', 'explicacion-env-texto',
      ''
    ].filter(Boolean);
    ids.forEach((id) => { el[camel(id)] = document.getElementById(id); });

  
  }

  function camel(id) {
    return id.replace(/-([a-z0-9])/g, (_, c) => c.toUpperCase());
  }

  /* =======================================================================
     MOTOR DE AUDIO
  ======================================================================= */

 let jugadorEq = null;
let jugadorComp = null;
let jugadorEnv = null;

function crearJugador(tipo, contenedor) {
    if (!contenedor) return null;
    return {
        tipo,
        nodos: null,
        sourceNode: null,
        bypass: false,
        reproduciendo: false,
        offsetInicio: 0,
        tiempoInicioCtx: 0,
        btnPlay: contenedor.querySelector('.js-play-btn'),
        btnBypass: contenedor.querySelector('.js-bypass-btn'),
        barraProgreso: contenedor.querySelector('.js-barra-progreso'),
        barraRelleno: contenedor.querySelector('.js-barra-relleno'),
        barraCursor: contenedor.querySelector('.js-barra-cursor'),
        textoTiempo: contenedor.querySelector('.js-texto-tiempo'),
        vuMascara: contenedor.querySelector('.js-vu-mascara')
    };
}

function obtenerCtx() {
    if (!state.ctx) {
        state.ctx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (state.ctx.state === 'suspended') state.ctx.resume();
    return state.ctx;
}

function crearGrafoJugador(jugador) {

    const ctx = obtenerCtx();

    const entrada = ctx.createGain();

    let proceso = null;

    if (jugador.tipo === 'eq') {

        proceso = ctx.createBiquadFilter();

        proceso.type = 'peaking';
        proceso.frequency.value = 1000;
        proceso.Q.value = 1.4;
        proceso.gain.value = 0;

    } else if (jugador.tipo === 'comp') {

        proceso = ctx.createDynamicsCompressor();

        proceso.threshold.value = 0;
        proceso.knee.value = 0;
        proceso.ratio.value = 1;
        proceso.attack.value = 0.01;
        proceso.release.value = 0.2;

    } else if (jugador.tipo === 'env') {

        proceso = ctx.createGain();

        proceso.gain.value = 1;

    }

    const analizador = ctx.createAnalyser();

    analizador.fftSize = 512;

    const salida = ctx.createGain();

    salida.gain.value = 1;

    if (proceso) {

        entrada.connect(proceso);

        proceso.connect(analizador);

    } else {

        entrada.connect(analizador);

    }

    analizador.connect(salida);

    salida.connect(ctx.destination);

    jugador.nodos = {
        entrada,
        proceso,
        analizador,
        salida
    };
}

function detenerFuente(jugador) {

    if (jugador.sourceNode) {

        try {
            jugador.sourceNode.stop();
        } catch (e) {}

        try {
            jugador.sourceNode.disconnect();
        } catch (e) {}

        jugador.sourceNode = null;
    }
}

function reproducirDesde(jugador, offset) {

    if (!jugador || !state.trackActual) {
        return;
    }

    const ctx = obtenerCtx();

    if (!jugador.nodos) {
        crearGrafoJugador(jugador);
    }

    detenerFuente(jugador);

    const src = ctx.createBufferSource();

    src.buffer = state.trackActual.buffer;
    src.loop = true;

    src.connect(
        jugador.nodos.entrada
    );

    const dur =
        src.buffer.duration;

    const pos =
        ((offset % dur) + dur) % dur;

    src.start(
        0,
        pos
    );

    jugador.sourceNode = src;

    jugador.tiempoInicioCtx =
        ctx.currentTime;

    jugador.offsetInicio =
        pos;

    jugador.reproduciendo =
        true;

    if (
        jugador.tipo === 'env' &&
        !jugador.bypass &&
        state.envRespuesta
    ) {

        programarEnvolventeCancion(
            jugador,
            state.envRespuesta.valores
        );
    }

    actualizarBotonPlay(
        jugador
    );
}

function pausar(jugador) {
    if (!jugador || !jugador.reproduciendo) return;
    jugador.offsetInicio = obtenerPosicionActual(jugador);
    detenerFuente(jugador);
    jugador.reproduciendo = false;
    actualizarBotonPlay(jugador);
}

function obtenerPosicionActual(jugador) {
    if (!state.trackActual) return 0;
    if (!jugador.reproduciendo) return jugador.offsetInicio;
    const dur = state.trackActual.buffer.duration;
    const t = jugador.offsetInicio + (state.ctx.currentTime - jugador.tiempoInicioCtx);
    return t % dur;
}


function toggleBypass(jugador) {

    if (!jugador.nodos) {
        crearGrafoJugador(jugador);
    }

    jugador.bypass = !jugador.bypass;

    const {
        entrada,
        proceso,
        analizador
    } = jugador.nodos;

    entrada.disconnect();

    if (proceso && !jugador.bypass) {
        entrada.connect(proceso);
    } else {
        entrada.connect(analizador);
    }

    if (
        jugador.tipo === 'env' &&
        proceso
    ) {

        const ctx = obtenerCtx();

        try {
            proceso.gain.cancelScheduledValues(ctx.currentTime);
        } catch (error) {
            console.warn(error);
        }

        proceso.gain.setValueAtTime(
            1,
            ctx.currentTime
        );

        if (
            !jugador.bypass &&
            state.envRespuesta
        ) {
            programarEnvolventeCancion(
                jugador,
                state.envRespuesta.valores
            );
        }
    }

    actualizarBotonBypass(jugador);
}





// Los módulos (EQ, Compresión, ADSR-tono, ADSR-pista de referencia) son independientes entre sí:
// al reproducir uno, se pausan/cortan los demás para que nunca suenen a la vez
// ni se mezclen sus efectos (EQ, compresor, tono sintetizado).
function pausarOtrosJugadores(actual) {

    [
        jugadorEq,
        jugadorComp,
        jugadorEnv
    ].forEach((jugador) => {

        if (
            jugador &&
            jugador !== actual
        ) {
            pausar(jugador);
        }

    });

}

function actualizarBotonPlay(jugador) {
    if (jugador.btnPlay)
        jugador.btnPlay.textContent =
            jugador.reproduciendo ? '⏸' : '▶';
}

function togglePlayJugador(jugador) {

    if (!jugador || !state.trackActual) return;

    if (jugador.reproduciendo) {

        pausar(jugador);

    } else {

        pausarOtrosJugadores(jugador);

        reproducirDesde(
            jugador,
            jugador.offsetInicio || 0
        );

    }
}





function actualizarBotonBypass(jugador) {
    if (!jugador.btnBypass) return;
    jugador.btnBypass.classList.toggle('activo', jugador.bypass);
    jugador.btnBypass.textContent = jugador.bypass ? 'Bypass ON' : 'Bypass';
}
function forzarBypassOff(jugador) {
    if (jugador && jugador.bypass) toggleBypass(jugador);
}

function configurarReproductorJugador(jugador) {

    if (!jugador) return;

    if (jugador.btnPlay) {

        jugador.btnPlay.addEventListener(
            'click',
            () => togglePlayJugador(jugador)
        );

    }

    if (jugador.btnBypass) {

        jugador.btnBypass.addEventListener(
            'click',
            () => toggleBypass(jugador)
        );

    }

    if (jugador.barraProgreso) {

        jugador.barraProgreso.addEventListener(
            'click',
            (evt) => {

                if (!state.trackActual) return;

                const rect =
                    jugador.barraProgreso.getBoundingClientRect();

                const fraccion =
                    Math.max(
                        0,
                        Math.min(
                            1,
                            (evt.clientX - rect.left) / rect.width
                        )
                    );

                const offset =
                    fraccion *
                    state.trackActual.buffer.duration;

                if (jugador.reproduciendo) {

                    reproducirDesde(
                        jugador,
                        offset
                    );

                } else {

                    jugador.offsetInicio =
                        offset;

                }
            }
        );

        jugador.barraProgreso.addEventListener(
            'mousemove',
            (evt) => {

                const rect =
                    jugador.barraProgreso.getBoundingClientRect();

                const fraccion =
                    Math.max(
                        0,
                        Math.min(
                            1,
                            (evt.clientX - rect.left) / rect.width
                        )
                    );

                if (jugador.barraCursor) {

                    jugador.barraCursor.style.left =
                        `${fraccion * 100}%`;

                    jugador.barraCursor.style.opacity =
                        '1';
                }
            }
        );

        jugador.barraProgreso.addEventListener(
            'mouseleave',
            () => {

                if (jugador.barraCursor) {
                    jugador.barraCursor.style.opacity = '0';
                }

            }
        );
    }
}
function cargarPista(buffer, nombre) {

    [
        jugadorEq,
        jugadorComp,
        jugadorEnv
    ].forEach((jugador) => {

        if (!jugador) {
            return;
        }

        detenerFuente(jugador);

        jugador.reproduciendo = false;
        jugador.offsetInicio = 0;

        actualizarBotonPlay(jugador);

        if (jugador.barraRelleno) {
            jugador.barraRelleno.style.width = '0%';
        }

        if (jugador.textoTiempo) {

            jugador.textoTiempo.textContent =
                `00:00 / ${formatTiempo(buffer.duration)}`;

        }

        if (jugador.btnPlay) {
            jugador.btnPlay.disabled = false;
        }

        if (jugador.btnBypass) {
            jugador.btnBypass.disabled = false;
        }

    });

    state.trackActual = {
        buffer,
        nombre
    };

    el.textoPistaActual.textContent =
        nombre;

    el.btnNuevoEjercicio.disabled =
        false;

    el.btnNuevoComp.disabled =
        false;

    el.btnNuevoEnv.disabled =
        false;
}


  /* =======================================================================
     RUIDO BLANCO (único sonido generado; el resto son pistas reales)
  ======================================================================= */

  function generarBufferRuidoBlanco(ctx, duracion) {
    const sr = ctx.sampleRate;
    const muestras = Math.floor(duracion * sr);
    const buffer = ctx.createBuffer(2, muestras, sr);
    for (let c = 0; c < 2; c++) {
      const data = buffer.getChannelData(c);
      for (let i = 0; i < muestras; i++) data[i] = (Math.random() * 2 - 1) * 0.35;
    }
    return buffer;
  }

  function obtenerBufferRuido() {
    const ctx = obtenerCtx();
    if (state.bufferCache.whitenoise) return state.bufferCache.whitenoise;
    const buffer = generarBufferRuidoBlanco(ctx, 4);
    state.bufferCache.whitenoise = buffer;
    return buffer;
  }

  /* =======================================================================
     CARGA DE PISTAS DE LA BIBLIOTECA (Cloudinary u otra URL)
  ======================================================================= */

  async function cargarPistaDesdeUrl(url, nombre, boton) {

    if (!url) {
        console.error(
            'La pista no tiene una URL válida:',
            nombre
        );

        alert(
            `La pista "${nombre}" no tiene una URL válida.`
        );

        return;
    }

    if (state.bufferCache[url]) {

        cargarPista(
            state.bufferCache[url],
            nombre
        );

        return;
    }

    const textoOriginal =
        boton ? boton.textContent : nombre;

    if (boton) {
        boton.disabled = true;
        boton.textContent =
            `${nombre} (cargando...)`;
    }

    try {

        const ctx = obtenerCtx();

        console.log(
            'Intentando cargar:',
            url
        );

        const respuesta = await fetch(
            url,
            {
                method: 'GET',
                mode: 'cors',
                cache: 'default'
            }
        );

        console.log(
            'Estado HTTP:',
            respuesta.status,
            respuesta.statusText
        );

        if (!respuesta.ok) {

            throw new Error(
                `Cloudinary respondió HTTP ${respuesta.status}`
            );
        }

        const tipoContenido =
            respuesta.headers.get('content-type');

        console.log(
            'Tipo de archivo recibido:',
            tipoContenido
        );

        const arrayBuffer =
            await respuesta.arrayBuffer();

        if (!arrayBuffer.byteLength) {

            throw new Error(
                'Cloudinary devolvió un archivo vacío.'
            );
        }

        console.log(
            'Tamaño recibido:',
            arrayBuffer.byteLength,
            'bytes'
        );

        const buffer =
            await ctx.decodeAudioData(
                arrayBuffer.slice(0)
            );

        state.bufferCache[url] =
            buffer;

        cargarPista(
            buffer,
            nombre
        );

        console.log(
            `Pista cargada correctamente: ${nombre}`,
            buffer.duration,
            'segundos'
        );

    } catch (error) {

        console.error(
            `Error cargando "${nombre}":`,
            error
        );

        alert(
            `No se pudo cargar "${nombre}".\n\n` +
            `Error: ${error.message}\n\n` +
            `Abre la consola con F12 para ver más información.`
        );

    } finally {

        if (boton) {
            boton.disabled = false;
            boton.textContent =
                textoOriginal;
        }
    }
}
  /* =======================================================================
     BIBLIOTECA — ACORDEÓN DE GÉNEROS
  ======================================================================= */

  function renderizarLibreria() {
    document.querySelectorAll('.genre-card').forEach((card) => {
      const genero = card.dataset.genero;
      const lista = card.querySelector('.song-list');
      const pistas = LIBRERIA[genero] || [];

      if (!pistas.length) {
        lista.innerHTML = '<div class="empty-message">No hay pistas disponibles.</div>';
        return;
      }

      pistas.forEach((pista) => {
        const btn = document.createElement('button');
        btn.className = 'song-item' + (pista.ruido ? ' noise-item' : '');
        btn.textContent = pista.nombre;
        btn.addEventListener('click', async () => {
          if (pista.ruido) {
            cargarPista(obtenerBufferRuido(), pista.nombre);
          } else {
            await cargarPistaDesdeUrl(pista.url, pista.nombre, btn);
          }
          document.querySelectorAll('.song-item.active').forEach((b) => b.classList.remove('active'));
          btn.classList.add('active');
        });
        lista.appendChild(btn);
      });
    });
  }

  function configurarAcordeonGeneros() {
    document.querySelectorAll('.genre-card').forEach((card) => {
      const btn = card.querySelector('.genre-btn');
      const lista = card.querySelector('.song-list');
      btn.addEventListener('click', () => {
        card.classList.toggle('open');
        lista.classList.toggle('collapsed');
      });
    });
  }

  function configurarAcordeonPrincipal() {
    document.querySelectorAll('.main-tab-card').forEach((card) => {
      const btn = card.querySelector('.main-tab-btn');
      const contenido = card.querySelector('.main-tab-content');
      btn.addEventListener('click', () => {
        card.classList.toggle('open');
        contenido.classList.toggle('collapsed');
      });
    });
  }

  /* =======================================================================
     CARGA DE AUDIO (archivo local / URL)
  ======================================================================= */

 function configurarCargaArchivos() {
    if (!el.inputAudio) return;
    el.inputAudio.addEventListener('change', async (e) => {
        const file = e.target.files[0];
        if (!file) return;
        try {
            const ctx = obtenerCtx();
            const arrayBuffer = await file.arrayBuffer();
            const buffer = await ctx.decodeAudioData(arrayBuffer);
            cargarPista(buffer, `Archivo: ${file.name}`);
        } catch (err) {
            alert('No se pudo procesar el archivo de audio seleccionado.');
        }
    });
}

function obtenerPistasAleatoriasDisponibles() {

    return Object.values(LIBRERIA)
        .flat()
        .filter((pista) => {
            return pista.ruido || pista.url;
        });

}

async function seleccionarPistaAleatoria() {

    const pistas = obtenerPistasAleatoriasDisponibles();

    if (!pistas.length) {

        alert(
            'No hay pistas disponibles en la biblioteca.'
        );

        return;
    }

    const indiceAleatorio = Math.floor(
        Math.random() * pistas.length
    );

    const pista = pistas[indiceAleatorio];

    const boton = el.btnPistaAleatoria;

    const textoOriginal = boton.textContent;

    boton.disabled = true;
    boton.textContent = 'Seleccionando pista...';

    try {

        if (pista.ruido) {

            cargarPista(
                obtenerBufferRuido(),
                pista.nombre
            );

        } else {

            await cargarPistaDesdeUrl(
                pista.url,
                pista.nombre,
                boton
            );

        }

        document
            .querySelectorAll('.song-item.active')
            .forEach((elemento) => {
                elemento.classList.remove('active');
            });

        document
            .querySelectorAll('.song-item')
            .forEach((elemento) => {

                if (
                    elemento.textContent === pista.nombre
                ) {
                    elemento.classList.add('active');
                }

            });

    } catch (error) {

        console.error(
            'Error al seleccionar pista aleatoria:',
            error
        );

    } finally {

        boton.disabled = false;
        boton.textContent = textoOriginal;

    }

}

function configurarPistaAleatoria() {

    if (!el.btnPistaAleatoria) {
        return;
    }

    el.btnPistaAleatoria.addEventListener(
        'click',
        seleccionarPistaAleatoria
    );

}
  /* =======================================================================
     RANGO DE ENTRENAMIENTO
  ======================================================================= */

  function configurarTabsRango() {
    document.querySelectorAll('.tab[data-rango]').forEach((tab) => {
      tab.addEventListener('click', () => {
        document.querySelectorAll('.tab[data-rango]').forEach((t) => t.setAttribute('aria-selected', 'false'));
        tab.setAttribute('aria-selected', 'true');
        state.rangoActual = tab.dataset.rango;
        el.textoRangoActivo.textContent = RANGOS[state.rangoActual].label;
        resetEjercicioFrecuenciaUI();
      });
    });
  }

  /* =======================================================================
     UTILIDADES DE FORMATO
  ======================================================================= */

  function formatFrecuencia(hz) {
    if (hz >= 1000) {
      const k = hz / 1000;
      return (k % 1 === 0 ? k : k.toFixed(1)) + ' kHz';
    }
    return hz + ' Hz';
  }

  function formatTiempo(seg) {
    if (!isFinite(seg)) seg = 0;
    const m = Math.floor(seg / 60);
    const s = Math.floor(seg % 60);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  function xFrecuencia(freq) {
    return 60 + 120 * Math.log2(freq / 31.5);
  }

  function freqDesdeX(x) {
    return 31.5 * Math.pow(2, (x - 60) / 120);
  }

  /* =======================================================================
     EJERCICIO: BANDAS DE FRECUENCIA (EQ)
  ======================================================================= */

  function configurarEjercicioFrecuencia() {
    document.querySelectorAll('.mode-toggle[data-group="eq"] .mode-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.mode-toggle[data-group="eq"] .mode-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        state.modoEq = btn.dataset.modo;
      });
    });

    document.querySelectorAll('.mode-toggle[data-group="eq-intensidad"] .mode-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.mode-toggle[data-group="eq-intensidad"] .mode-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        state.intensidadEq = parseInt(btn.dataset.intensidad, 10);
      });
    });

    el.btnNuevoEjercicio.addEventListener('click', generarEjercicioFrecuencia);

    document.querySelectorAll('.freq-opcion').forEach((btn) => {
      btn.addEventListener('click', () => seleccionarOpcionFrecuencia(parseInt(btn.dataset.index, 10)));
    });

    // El fader SIEMPRE mueve solo la ganancia. La frecuencia que usa depende
    // del candado: cerrado -> frecuencia fija del ejercicio; abierto -> la
    // frecuencia donde esté el punto en ese momento (puede haberse arrastrado).
    el.faderEq.addEventListener('input', () => {
      const gain = parseFloat(el.faderEq.value);
      const freq = state.eqLibre ? jugadorEq.nodos.proceso.frequency.value : state.eqRespuesta.freq;
      jugadorEq.nodos.proceso.frequency.value = freq;
      jugadorEq.nodos.proceso.gain.value = gain;
      aplicarEqVisual(freq, gain);
    });

    el.btnResetEq.addEventListener('click', () => {
      if (!state.eqRespuesta) return;
      aplicarEqVisual(state.eqRespuesta.freq, state.eqRespuesta.gain);
      jugadorEq.nodos.proceso.gain.value = state.eqRespuesta.gain;
      jugadorEq.nodos.proceso.frequency.value = state.eqRespuesta.freq;
      el.faderEq.value = state.eqRespuesta.gain;
    });

    el.btnLockEq.addEventListener('click', toggleLockEq);

    configurarArrastrePuntoEq();
    dibujarGridEq();
    aplicarEqVisual(1000, 0);
  }

  // Alterna entre "candado cerrado" (bloqueado en la frecuencia del ejercicio,
  // solo permite subir/bajar la ganancia dentro de ±intensidad) y "candado
  // abierto" (movimiento libre en frecuencia y ganancia, como el modo clásico).
  function toggleLockEq() {
    if (!state.eqDesbloqueado || !state.eqRespuesta) return;
    state.eqLibre = !state.eqLibre;

    el.btnLockEq.classList.toggle('libre', state.eqLibre);
    el.iconLockClosed.classList.toggle('hidden', state.eqLibre);
    el.iconLockOpen.classList.toggle('hidden', !state.eqLibre);
    el.btnLockEq.title = state.eqLibre
      ? 'Movimiento libre — pulsa para volver a bloquear en la frecuencia del ejercicio'
      : 'Bloqueado en la frecuencia del ejercicio — pulsa para mover libremente';
    el.puntoEq.style.cursor = state.eqLibre ? 'move' : 'ns-resize';

    const intensidad = Math.abs(state.eqRespuesta.gain);

    if (state.eqLibre) {
      // Al abrir el candado, se amplía el rango del fader a ±12 dB pero se
      // conserva la posición actual (no salta de sitio).
      el.faderEq.min = -12;
      el.faderEq.max = 12;
    } else {
      // Al cerrar el candado, la frecuencia vuelve a la del ejercicio y la
      // ganancia se ajusta (recorta) al rango permitido (±intensidad).
      const gain = Math.max(-intensidad, Math.min(intensidad, jugadorEq.nodos.proceso.gain.value));
      el.faderEq.min = -intensidad;
      el.faderEq.max = intensidad;
      el.faderEq.value = gain;
      jugadorEq.nodos.proceso.frequency.value = state.eqRespuesta.freq;
      jugadorEq.nodos.proceso.gain.value = gain;
      aplicarEqVisual(state.eqRespuesta.freq, gain);
    }
  }

  function resetEjercicioFrecuenciaUI() {
    document.querySelectorAll('.freq-opcion').forEach((b) => {
      b.textContent = '—';
      b.disabled = true;
      b.classList.remove('correcta', 'incorrecta');
    });
    el.textoResultado.textContent = 'Esperando ejercicio...';
    bloquearModuloEq();
  }

  function bloquearModuloEq() {
    state.eqDesbloqueado = false;
    state.eqLibre = false;
    el.moduloEq.classList.add('bloqueado');
    el.estadoEq.textContent = 'Bloqueado';
    el.faderEq.disabled = true;
    el.faderEq.min = -12;
    el.faderEq.max = 12;
    el.btnResetEq.disabled = true;
    el.btnLockEq.disabled = true;
    el.btnLockEq.classList.remove('libre');
    el.iconLockClosed.classList.remove('hidden');
    el.iconLockOpen.classList.add('hidden');
    el.puntoEq.style.cursor = 'default';
    aplicarEqVisual(1000, 0);
    ocultarExplicacion(el.explicacionEq);
  }

  function generarEjercicioFrecuencia() {
    if (!state.trackActual) return;

if (!jugadorEq.nodos) {
    crearGrafoJugador(jugadorEq);
}

pausarOtrosJugadores(jugadorEq);
    const bandas = RANGOS[state.rangoActual].bandas;
    const indiceCorrecto = Math.floor(Math.random() * bandas.length);
    const gain = (state.modoEq === 'corte' ? -1 : 1) * state.intensidadEq;
    const freq = bandas[indiceCorrecto];

    state.eqRespuesta = { freq, gain, indiceCorrecto };
   jugadorEq.nodos.proceso.frequency.value = freq;
jugadorEq.nodos.proceso.Q.value = 1.4;
jugadorEq.nodos.proceso.gain.value = gain;
forzarBypassOff(jugadorEq);

    document.querySelectorAll('.freq-opcion').forEach((btn, i) => {
      btn.textContent = formatFrecuencia(bandas[i]);
      btn.disabled = false;
      btn.classList.remove('correcta', 'incorrecta');
    });

    el.preguntaEq.textContent = state.modoEq === 'corte' ? '¿Qué banda fue recortada?' : '¿Qué banda fue realzada?';
    el.textoResultado.textContent = 'Escucha y elige la banda afectada.';
    bloquearModuloEq();
if (!jugadorEq.reproduciendo) reproducirDesde(jugadorEq, jugadorEq.offsetInicio || 0);
  }

  function seleccionarOpcionFrecuencia(indice) {
    if (!state.eqRespuesta) return;
    const correcto = indice === state.eqRespuesta.indiceCorrecto;
    document.querySelectorAll('.freq-opcion').forEach((btn, i) => {
      btn.disabled = true;
      if (i === state.eqRespuesta.indiceCorrecto) btn.classList.add('correcta');
      else if (i === indice) btn.classList.add('incorrecta');
    });

    el.textoResultado.textContent = correcto
      ? `¡Correcto! La banda afectada fue ${formatFrecuencia(state.eqRespuesta.freq)}.`
      : `Incorrecto. La banda afectada era ${formatFrecuencia(state.eqRespuesta.freq)}.`;

    registrarResultado(correcto);
    desbloquearModuloEq();

    const accion = state.eqRespuesta.gain < 0 ? 'recortada' : 'realzada';
    mostrarExplicacion(el.explicacionEq, el.explicacionEqTexto,
      `La banda correcta era <strong>${formatFrecuencia(state.eqRespuesta.freq)}</strong>. Se ${accion} ${Math.abs(state.eqRespuesta.gain)} dB — se nota porque esa zona ${caracterBanda(state.eqRespuesta.freq)}.`);
  }

  function desbloquearModuloEq() {
    state.eqDesbloqueado = true;
    state.eqLibre = false;
    el.moduloEq.classList.remove('bloqueado');
    el.estadoEq.textContent = 'Desbloqueado';
    el.faderEq.disabled = false;
    el.btnResetEq.disabled = false;
    el.btnLockEq.disabled = false;
    el.btnLockEq.classList.remove('libre');
    el.iconLockClosed.classList.remove('hidden');
    el.iconLockOpen.classList.add('hidden');
    el.btnLockEq.title = 'Bloqueado en la frecuencia del ejercicio — pulsa para mover libremente';
    el.puntoEq.style.cursor = 'ns-resize';

    // Candado cerrado por defecto: solo se puede mover la ganancia dentro
    // de ±intensidad (12, 6 o 3 dB, según lo elegido para este ejercicio).
    const intensidad = Math.abs(state.eqRespuesta.gain);
    el.faderEq.min = -intensidad;
    el.faderEq.max = intensidad;
    el.faderEq.value = state.eqRespuesta.gain;
    aplicarEqVisual(state.eqRespuesta.freq, state.eqRespuesta.gain);
  }

  function dibujarGridEq() {
    const svgNS = 'http://www.w3.org/2000/svg';
    const grid = el.eqGrid;
    grid.innerHTML = '';
    [-12, -6, 0, 6, 12].forEach((db) => {
      const y = 225 - db * (200 / 12);
      const line = document.createElementNS(svgNS, 'line');
      line.setAttribute('x1', 0);
      line.setAttribute('x2', 1200);
      line.setAttribute('y1', y);
      line.setAttribute('y2', y);
      line.setAttribute('class', db === 0 ? 'eq-grid-center' : 'eq-grid-line');
      grid.appendChild(line);
    });
  }

  function curvaEqPath(freq, gain) {
    const sigma = 0.55 / 1.4;
    let d = '';
    for (let x = 0; x <= 1200; x += 8) {
      const f = freqDesdeX(x);
      const xf = Math.log2(Math.max(f, 1) / freq);
      const g = gain * Math.exp(-(xf * xf) / (2 * sigma * sigma));
      const y = 225 - g * (200 / 12);
      d += (x === 0 ? 'M' : 'L') + x.toFixed(1) + ' ' + y.toFixed(1) + ' ';
    }
    return d;
  }

  function aplicarEqVisual(freq, gain) {
    el.curvaEq.setAttribute('d', curvaEqPath(freq, gain));
    const cx = Math.max(20, Math.min(1180, xFrecuencia(freq)));
    const cy = Math.max(25, Math.min(425, 225 - gain * (200 / 12)));
    el.puntoEq.setAttribute('cx', cx);
    el.puntoEq.setAttribute('cy', cy);
    el.eqBanda.textContent = `Banda: ${formatFrecuencia(Math.round(freq))}`;
    el.eqValor.textContent = `${gain >= 0 ? '+' : ''}${gain.toFixed(1)} dB`;
  }

  function configurarArrastrePuntoEq() {
    let arrastrando = false;

    function posicionDesdeEvento(evt) {
      const svg = el.eqSvgEl;
      const rect = svg.getBoundingClientRect();
      const clientX = evt.touches ? evt.touches[0].clientX : evt.clientX;
      const clientY = evt.touches ? evt.touches[0].clientY : evt.clientY;
      const x = ((clientX - rect.left) / rect.width) * 1200;
      const y = ((clientY - rect.top) / rect.height) * 450;
      return { x, y };
    }

    function iniciar(evt) {
      if (!state.eqDesbloqueado) return;
      arrastrando = true;
      mover(evt);
    }

    function mover(evt) {
      if (!arrastrando || !state.eqDesbloqueado) return;
      const { x, y } = posicionDesdeEvento(evt);
      const cy = Math.max(25, Math.min(425, y));

      let freq, gain;

      if (state.eqLibre) {
        // Candado abierto: movimiento libre en frecuencia y ganancia.
        const cx = Math.max(20, Math.min(1180, x));
        freq = Math.max(20, Math.min(20000, freqDesdeX(cx)));
        gain = Math.max(-12, Math.min(12, (225 - cy) / (200 / 12)));
      } else {
        // Candado cerrado: la frecuencia queda fija en la del ejercicio,
        // solo se puede subir/bajar la ganancia dentro de ±intensidad.
        const intensidad = Math.abs(state.eqRespuesta.gain);
        freq = state.eqRespuesta.freq;
        gain = Math.max(-intensidad, Math.min(intensidad, (225 - cy) / (200 / 12)));
      }

      jugadorEq.nodos.proceso.frequency.value = freq;
      jugadorEq.nodos.proceso.gain.value = gain;
      el.faderEq.value = gain.toFixed(1);
      aplicarEqVisual(freq, gain);
      evt.preventDefault();
    }

    function soltar() { arrastrando = false; }

    el.puntoEq.addEventListener('mousedown', iniciar);
    el.puntoEq.addEventListener('touchstart', iniciar, { passive: false });
    window.addEventListener('mousemove', mover);
    window.addEventListener('touchmove', mover, { passive: false });
    window.addEventListener('mouseup', soltar);
    window.addEventListener('touchend', soltar);
  }

  /* =======================================================================
     EJERCICIO: COMPRESIÓN — RATIO
  ======================================================================= */

  function configurarEjercicioCompresion() {
    document.querySelectorAll('.mode-toggle[data-group="comp"] .mode-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.mode-toggle[data-group="comp"] .mode-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        state.modoComp = btn.dataset.compmodo;
        el.compRatioBlock.classList.toggle('hidden', state.modoComp !== 'ratio');
        el.compEnvBlock.classList.toggle('hidden', state.modoComp !== 'envolvente');
        if (state.modoComp === 'ratio') {

    pausar(jugadorEnv);

} else {

    pausar(jugadorComp);

}
      });
    });

    el.btnNuevoComp.addEventListener('click', generarEjercicioRatio);

    document.querySelectorAll('.comp-opcion').forEach((btn) => {
      btn.addEventListener('click', () => seleccionarOpcionRatio(btn));
    });

    configurarArrastreKnob();
    dibujarGridComp();
    dibujarCurvaComp(1);
  }

  function bloquearModuloComp() {
    state.compDesbloqueado = false;
    el.moduloComp.classList.add('bloqueado');
    el.estadoComp.textContent = 'Bloqueado';
    el.compKnob.classList.add('bloqueado');
    dibujarCurvaComp(1);
    aplicarRotacionKnob(1);
    el.compKnobValor.textContent = 'Ratio 1:1';
    ocultarExplicacion(el.explicacionComp);
  }

  function generarEjercicioRatio() {
    if (!state.trackActual) return;

if (!jugadorComp.nodos) {
    crearGrafoJugador(jugadorComp);
}

pausarOtrosJugadores(jugadorComp);
    const ratioCorrecto = RATIO_OPCIONES[Math.floor(Math.random() * RATIO_OPCIONES.length)];
    const opciones = [...RATIO_OPCIONES].sort(() => Math.random() - 0.5);

    state.compRespuesta = { ratio: ratioCorrecto, opciones };
    jugadorComp.nodos.proceso.threshold.value = -24;
jugadorComp.nodos.proceso.knee.value = 6;
jugadorComp.nodos.proceso.attack.value = 0.01;
jugadorComp.nodos.proceso.release.value = 0.2;
jugadorComp.nodos.proceso.ratio.value = ratioCorrecto;
forzarBypassOff(jugadorComp);
if (!jugadorComp.reproduciendo) reproducirDesde(jugadorComp, jugadorComp.offsetInicio || 0);

    document.querySelectorAll('.comp-opcion').forEach((btn, i) => {
      btn.textContent = `${opciones[i]}:1`;
      btn.dataset.valor = opciones[i];
      btn.disabled = false;
      btn.classList.remove('correcta', 'incorrecta');
    });

    el.textoResultadoComp.textContent = 'Escucha y elige el ratio aplicado.';
    bloquearModuloComp();
  }

  function seleccionarOpcionRatio(btnSeleccionado) {
    if (!state.compRespuesta) return;
    const valorSeleccionado = parseInt(btnSeleccionado.dataset.valor, 10);
    const correcto = valorSeleccionado === state.compRespuesta.ratio;

    document.querySelectorAll('.comp-opcion').forEach((btn) => {
      btn.disabled = true;
      const valor = parseInt(btn.dataset.valor, 10);
      if (valor === state.compRespuesta.ratio) btn.classList.add('correcta');
      else if (btn === btnSeleccionado) btn.classList.add('incorrecta');
    });

    el.textoResultadoComp.textContent = correcto
      ? `¡Correcto! El ratio aplicado fue ${state.compRespuesta.ratio}:1.`
      : `Incorrecto. El ratio aplicado era ${state.compRespuesta.ratio}:1.`;

    registrarResultado(correcto);
    desbloquearModuloComp();

    mostrarExplicacion(el.explicacionComp, el.explicacionCompTexto,
      `El ratio correcto era <strong>${state.compRespuesta.ratio}:1</strong>. Por cada ${state.compRespuesta.ratio} dB que la señal supera el umbral (-24 dB), la salida solo sube 1 dB: a mayor ratio, más se "aplana" la dinámica.`);
  }

  function desbloquearModuloComp() {
    state.compDesbloqueado = true;
    el.moduloComp.classList.remove('bloqueado');
    el.estadoComp.textContent = 'Desbloqueado';
    el.compKnob.classList.remove('bloqueado');
    const ratio = state.compRespuesta.ratio;
    dibujarCurvaComp(ratio);
    aplicarRotacionKnob(ratio);
    el.compKnobValor.textContent = `Ratio ${ratio}:1`;
  }

  function dibujarGridComp() {
    const svgNS = 'http://www.w3.org/2000/svg';
    const grid = el.compGrid;
    grid.innerHTML = '';
    for (let db = -60; db <= 0; db += 20) {
      const x = 60 + ((db + 60) / 60) * 380;
      const y = 440 - ((db + 60) / 60) * 380;
      const vLinea = document.createElementNS(svgNS, 'line');
      vLinea.setAttribute('x1', x); vLinea.setAttribute('x2', x);
      vLinea.setAttribute('y1', 60); vLinea.setAttribute('y2', 440);
      vLinea.setAttribute('class', 'eq-grid-line');
      grid.appendChild(vLinea);

      const hLinea = document.createElementNS(svgNS, 'line');
      hLinea.setAttribute('x1', 60); hLinea.setAttribute('x2', 440);
      hLinea.setAttribute('y1', y); hLinea.setAttribute('y2', y);
      hLinea.setAttribute('class', 'eq-grid-line');
      grid.appendChild(hLinea);
    }
  }

  function dibujarCurvaComp(ratio) {
    const threshold = -24;
    let puntos = '';
    for (let dbIn = -60; dbIn <= 0; dbIn += 2) {
      const dbOut = dbIn <= threshold ? dbIn : threshold + (dbIn - threshold) / ratio;
      const x = 60 + ((dbIn + 60) / 60) * 380;
      const y = 440 - ((dbOut + 60) / 60) * 380;
      puntos += `${x.toFixed(1)},${y.toFixed(1)} `;
    }
    el.compCurva.setAttribute('points', puntos.trim());
  }

  function aplicarRotacionKnob(ratio) {
    const t = (ratio - 1) / (20 - 1);
    const deg = -135 + t * 270;
    el.compKnob.style.setProperty('--rot', `${deg}deg`);
  }

  function configurarArrastreKnob() {
    let arrastrando = false;
    let ratioInicio = 1;
    let yInicio = 0;

    function iniciar(evt) {
      if (!state.compDesbloqueado || !state.compRespuesta) return;
      arrastrando = true;
      yInicio = evt.touches ? evt.touches[0].clientY : evt.clientY;
    ratioInicio = jugadorComp.nodos.proceso.ratio.value;
      evt.preventDefault();
    }

    function mover(evt) {
      if (!arrastrando) return;
      const y = evt.touches ? evt.touches[0].clientY : evt.clientY;
      const delta = yInicio - y;
      let ratio = ratioInicio + delta * 0.1;
      ratio = Math.max(1, Math.min(20, ratio));
      jugadorComp.nodos.proceso.ratio.value = ratio;
      aplicarRotacionKnob(ratio);
      el.compKnobValor.textContent = `Ratio ${ratio.toFixed(1)}:1`;
      dibujarCurvaComp(ratio);
      evt.preventDefault();
    }

    function soltar() { arrastrando = false; }

    el.compKnob.addEventListener('mousedown', iniciar);
    el.compKnob.addEventListener('touchstart', iniciar, { passive: false });
    window.addEventListener('mousemove', mover);
    window.addEventListener('touchmove', mover, { passive: false });
    window.addEventListener('mouseup', soltar);
    window.addEventListener('touchend', soltar);
  }

  /* =======================================================================
     EJERCICIO: ENVOLVENTE ADSR
  ======================================================================= */

 
 /* =======================================================================
   EJERCICIO: ENVOLVENTE ADSR
======================================================================= */

const ADSR_OPCIONES = {
    attack: [1, 10, 50, 100],
    decay: [50, 150, 400, 800],
    sustain: [0, -3, -6, -12],
    release: [50, 200, 600, 1500]
};

const ADSR_REFERENCIA = {
    attack: 10,
    decay: 150,
    sustain: -3,
    release: 200
};

const PARAM_LABEL = {
    attack: 'Attack',
    decay: 'Decay',
    sustain: 'Sustain',
    release: 'Release'
};

const HOLD_FIJO_MS = 350;

function msASegundos(ms) {
    return ms / 1000;
}

function dbALineal(db) {
    return Math.pow(10, db / 20);
}

function barajar(array) {
    return [...array].sort(() => Math.random() - 0.5);
}

function formatearValorEnv(param, valor) {
    if (param === 'sustain') {
        return `${valor} dB`;
    }

    return `${valor} ms`;
}

function valoresEnvEnSegundos(valores) {
    return {
        attack: msASegundos(valores.attack),
        decay: msASegundos(valores.decay),
        sustain: dbALineal(valores.sustain),
        release: msASegundos(valores.release)
    };
}

function configurarEjercicioEnvolvente() {

    el.btnNuevoEnv.addEventListener(
        'click',
        generarEjercicioEnv
    );

    el.btnReplayEnv.addEventListener(
        'click',
        () => {

            if (!state.envRespuesta || !state.trackActual) {
                return;
            }

            forzarBypassOff(jugadorEnv);

            pausarOtrosJugadores(jugadorEnv);

            reproducirDesde(
                jugadorEnv,
                jugadorEnv.offsetInicio || 0
            );
        }
    );

    document
        .querySelectorAll('.env-opcion')
        .forEach((btn) => {

            btn.addEventListener(
                'click',
                () => {

                    const valor = parseInt(
                        btn.dataset.valor,
                        10
                    );

                    seleccionarOpcionEnv(
                        valor,
                        btn
                    );
                }
            );
        });

    el.faderEnv.addEventListener(
        'input',
        () => {

            if (!state.envRespuesta) {
                return;
            }

            const param = state.envRespuesta.param;

            const valor = parseFloat(
                el.faderEnv.value
            );

            state.envRespuesta.valores[param] = valor;

            actualizarTextoParametroEnv();

            dibujarCurvaEnv(
                state.envRespuesta.valores
            );

            if (
                jugadorEnv.reproduciendo &&
                !jugadorEnv.bypass
            ) {
                programarEnvolventeCancion(
                    jugadorEnv,
                    state.envRespuesta.valores
                );
            }
        }
    );

    dibujarCurvaEnv(ADSR_REFERENCIA);
}

function bloquearModuloEnv() {

    state.envDesbloqueado = false;

    el.moduloEnv.classList.add(
        'bloqueado'
    );

    el.estadoEnv.textContent =
        'Bloqueado';

    el.faderEnv.disabled = true;

    el.btnReplayEnv.disabled = true;

    dibujarCurvaEnv(
        ADSR_REFERENCIA
    );

    ocultarExplicacion(
        el.explicacionEnv
    );
}

function generarEjercicioEnv() {

    if (!state.trackActual) {
        return;
    }

    if (!jugadorEnv.nodos) {
        crearGrafoJugador(jugadorEnv);
    }

    pausarOtrosJugadores(jugadorEnv);

    const params = [
        'attack',
        'decay',
        'sustain',
        'release'
    ];

    const paramCorrecto =
        params[
            Math.floor(
                Math.random() * params.length
            )
        ];

    const opciones = barajar(
        ADSR_OPCIONES[paramCorrecto]
    );

    const valorCorrecto =
        opciones[
            Math.floor(
                Math.random() * opciones.length
            )
        ];

    const valores = {
        ...ADSR_REFERENCIA,
        [paramCorrecto]: valorCorrecto
    };

    state.envRespuesta = {
        param: paramCorrecto,
        valorCorrecto,
        opciones,
        valores
    };

    if (paramCorrecto === 'sustain') {

        el.preguntaEnv.textContent =
            '¿Qué nivel de Sustain fue aplicado a la canción?';

    } else {

        el.preguntaEnv.textContent =
            `¿Qué tiempo de ${PARAM_LABEL[paramCorrecto]} fue aplicado a la canción?`;
    }

    el.textoResultadoEnv.textContent =
        'Escucha la canción procesada y elige el valor correcto.';

    document
        .querySelectorAll('.env-opcion')
        .forEach((btn, indice) => {

            btn.textContent =
                formatearValorEnv(
                    paramCorrecto,
                    opciones[indice]
                );

            btn.dataset.valor =
                opciones[indice];

            btn.disabled = false;

            btn.classList.remove(
                'correcta',
                'incorrecta'
            );
        });

    bloquearModuloEnv();

    forzarBypassOff(jugadorEnv);

    if (!jugadorEnv.reproduciendo) {

        reproducirDesde(
            jugadorEnv,
            jugadorEnv.offsetInicio || 0
        );

    } else {

        programarEnvolventeCancion(
            jugadorEnv,
            valores
        );
    }
}

function seleccionarOpcionEnv(
    valorSeleccionado,
    btnSeleccionado
) {

    if (!state.envRespuesta) {
        return;
    }

    const correcto =
        valorSeleccionado ===
        state.envRespuesta.valorCorrecto;

    document
        .querySelectorAll('.env-opcion')
        .forEach((btn) => {

            btn.disabled = true;

            const valor = parseInt(
                btn.dataset.valor,
                10
            );

            if (
                valor ===
                state.envRespuesta.valorCorrecto
            ) {

                btn.classList.add(
                    'correcta'
                );

            } else if (
                btn === btnSeleccionado
            ) {

                btn.classList.add(
                    'incorrecta'
                );
            }
        });

    const param =
        state.envRespuesta.param;

    const valorTexto =
        formatearValorEnv(
            param,
            state.envRespuesta.valorCorrecto
        );

    if (correcto) {

        el.textoResultadoEnv.textContent =
            `¡Correcto! El ${PARAM_LABEL[param]} aplicado fue de ${valorTexto}.`;

    } else {

        el.textoResultadoEnv.textContent =
            `Incorrecto. El ${PARAM_LABEL[param]} aplicado fue de ${valorTexto}.`;
    }

    registrarResultado(correcto);

    desbloquearModuloEnv();

    const explicaciones = {

        attack:
            `Un Attack de <strong>${valorTexto}</strong> determina cuánto tarda la señal en alcanzar su nivel máximo.`,

        decay:
            `Un Decay de <strong>${valorTexto}</strong> determina cuánto tarda la señal en bajar desde el pico hasta el Sustain.`,

        sustain:
            `Un Sustain de <strong>${valorTexto}</strong> determina el nivel que permanece después del Attack y el Decay.`,

        release:
            `Un Release de <strong>${valorTexto}</strong> determina cuánto tarda la señal en apagarse al terminar cada ciclo.`
    };

    mostrarExplicacion(
        el.explicacionEnv,
        el.explicacionEnvTexto,
        explicaciones[param]
    );
}

function desbloquearModuloEnv() {

    state.envDesbloqueado = true;

    el.moduloEnv.classList.remove(
        'bloqueado'
    );

    el.estadoEnv.textContent =
        'Desbloqueado';

    el.faderEnv.disabled = false;

    el.btnReplayEnv.disabled = false;

    const param =
        state.envRespuesta.param;

    const opciones =
        ADSR_OPCIONES[param];

    el.faderEnv.min =
        Math.min(...opciones);

    el.faderEnv.max =
        Math.max(...opciones);

    el.faderEnv.step = 1;

    el.faderEnv.value =
        state.envRespuesta.valores[param];

    actualizarTextoParametroEnv();

    dibujarCurvaEnv(
        state.envRespuesta.valores
    );
}

function actualizarTextoParametroEnv() {

    const param =
        state.envRespuesta.param;

    const valor =
        state.envRespuesta.valores[param];

    el.envParamLabel.textContent =
        `Parámetro: ${PARAM_LABEL[param]}`;

    el.envParamValor.textContent =
        formatearValorEnv(
            param,
            Math.round(valor)
        );
}

function dibujarCurvaEnv(valores) {

    const baseline = 260;
    const top = 20;

    const attackMax =
        Math.max(...ADSR_OPCIONES.attack);

    const decayMax =
        Math.max(...ADSR_OPCIONES.decay);

    const releaseMax =
        Math.max(...ADSR_OPCIONES.release);

    const attackW =
        25 +
        (
            valores.attack /
            attackMax
        ) * 110;

    const decayW =
        30 +
        (
            valores.decay /
            decayMax
        ) * 120;

    const holdW = 120;

    const releaseW =
        35 +
        (
            valores.release /
            releaseMax
        ) * 170;

    const sustainLineal =
        dbALineal(
            valores.sustain
        );

    const x0 = 40;
    const y0 = baseline;

    const x1 =
        x0 + attackW;

    const y1 = top;

    const x2 =
        x1 + decayW;

    const y2 =
        baseline -
        sustainLineal *
        (
            baseline - top
        );

    const x3 =
        x2 + holdW;

    const y3 = y2;

    const x4 =
        Math.min(
            660,
            x3 + releaseW
        );

    const y4 = baseline;

    const puntos =
        `${x0},${y0} ` +
        `${x1},${y1} ` +
        `${x2},${y2} ` +
        `${x3},${y3} ` +
        `${x4},${y4}`;

    el.envCurva.setAttribute(
        'points',
        puntos
    );
}

function programarEnvolventeCancion(
    jugador,
    valores
) {

    if (
        !jugador ||
        !jugador.nodos ||
        !jugador.nodos.proceso
    ) {
        return;
    }

    const ctx =
        obtenerCtx();

    const gainParam =
        jugador.nodos.proceso.gain;

    const env =
        valoresEnvEnSegundos(
            valores
        );

    const hold =
        msASegundos(
            HOLD_FIJO_MS
        );

    const separacion = 0.08;

    const ciclo =
        env.attack +
        env.decay +
        hold +
        env.release +
        separacion;

    const inicio =
        ctx.currentTime + 0.02;

    const horizonte =
        Math.max(
            60,
            state.trackActual
                ? state.trackActual.buffer.duration
                : 60
        );

    gainParam.cancelScheduledValues(
        ctx.currentTime
    );

    gainParam.setValueAtTime(
        0.0001,
        ctx.currentTime
    );

    for (
        let t = inicio;
        t < inicio + horizonte;
        t += ciclo
    ) {

        const pico =
            t +
            Math.max(
                0.001,
                env.attack
            );

        const finDecay =
            pico +
            Math.max(
                0.001,
                env.decay
            );

        const finHold =
            finDecay + hold;

        const finRelease =
            finHold +
            Math.max(
                0.001,
                env.release
            );

        gainParam.setValueAtTime(
            0.0001,
            t
        );

        gainParam.linearRampToValueAtTime(
            1,
            pico
        );

        gainParam.linearRampToValueAtTime(
            Math.max(
                0.0001,
                env.sustain
            ),
            finDecay
        );

        gainParam.setValueAtTime(
            Math.max(
                0.0001,
                env.sustain
            ),
            finHold
        );

        gainParam.linearRampToValueAtTime(
            0.0001,
            finRelease
        );
    }
}
  /* =======================================================================
     REPRODUCTOR
  ======================================================================= */

  function configurarAtajoTeclado() {

    document.addEventListener(
        'keydown',
        (evt) => {

            if (evt.code !== 'Space') {
                return;
            }

            const tag =
                (evt.target.tagName || '')
                    .toLowerCase();

            if (
                tag === 'input' ||
                tag === 'textarea' ||
                tag === 'button'
            ) {
                return;
            }

            evt.preventDefault();

            const tabComp =
                document.querySelector(
                    '.main-tab-card[data-tab="compresion"]'
                );

            const tabFrec =
                document.querySelector(
                    '.main-tab-card[data-tab="frecuencia"]'
                );

            if (
                tabComp &&
                tabComp.classList.contains('open')
            ) {

                if (
                    state.modoComp === 'ratio'
                ) {

                    togglePlayJugador(
                        jugadorComp
                    );

                } else {

                    togglePlayJugador(
                        jugadorEnv
                    );

                }

            } else if (
                tabFrec &&
                tabFrec.classList.contains('open')
            ) {

                togglePlayJugador(
                    jugadorEq
                );

            }

        }
    );
}

function bucleUI() {
   [jugadorEq, jugadorComp, jugadorEnv].forEach((jugador) => {
        if (!jugador) return;
        if (state.trackActual) {
            const dur = state.trackActual.buffer.duration;
            const pos = obtenerPosicionActual(jugador);
            const pct = dur ? (pos / dur) * 100 : 0;
            if (jugador.barraRelleno) jugador.barraRelleno.style.width = `${pct}%`;
            if (jugador.textoTiempo) jugador.textoTiempo.textContent = `${formatTiempo(pos)} / ${formatTiempo(dur)}`;
        }
        if (jugador.nodos && jugador.reproduciendo) {
            const analizador = jugador.nodos.analizador;
            const datos = new Uint8Array(analizador.frequencyBinCount);
            analizador.getByteTimeDomainData(datos);
            let suma = 0;
            for (let i = 0; i < datos.length; i++) {
                const v = (datos[i] - 128) / 128;
                suma += v * v;
            }
            const rms = Math.sqrt(suma / datos.length);
            const nivel = Math.max(0, Math.min(1, rms * 3.2));
            if (jugador.vuMascara) jugador.vuMascara.style.width = `${(1 - nivel) * 100}%`;
        } else if (jugador.vuMascara) {
            jugador.vuMascara.style.width = '100%';
        }
    });
    requestAnimationFrame(bucleUI);
}
  /* =======================================================================
     ESTADÍSTICAS / XP / NIVEL
  ======================================================================= */

  function registrarResultado(correcto) {
    const s = state.stats;
    s.total++;
    if (correcto) {
      s.aciertos++;
      s.racha++;
      s.xp += 10 + Math.min(s.racha, 10) * 2;
    } else {
      s.racha = 0;
      s.xp += 2;
    }
    while (s.xp >= s.xpNecesaria) {
      s.xp -= s.xpNecesaria;
      s.nivel++;
      s.xpNecesaria = Math.round(s.xpNecesaria * 1.15);
    }
    actualizarUIEstadisticas();
  }

  function actualizarUIEstadisticas() {
    const s = state.stats;
    el.textoMarcador.textContent = `${s.aciertos} / ${s.total}`;
    el.textoPrecision.textContent = `${s.total ? Math.round((s.aciertos / s.total) * 100) : 0}%`;
    el.textoRacha.textContent = s.racha;
    el.nivelUsuario.textContent = s.nivel;
    el.xpFill.style.width = `${(s.xp / s.xpNecesaria) * 100}%`;
    el.xpTexto.textContent = `${s.xp} / ${s.xpNecesaria} XP`;
  }

  /* =======================================================================
     NOTA DESPLEGABLE DE EXPLICACIÓN
  ======================================================================= */

  function configurarExplicaciones() {
    document.querySelectorAll('.explicacion-card').forEach((card) => {
      const btn = card.querySelector('.explicacion-btn');
      const contenido = card.querySelector('.explicacion-content');
      btn.addEventListener('click', () => {
        card.classList.toggle('open');
        contenido.classList.toggle('collapsed');
      });
    });
  }

  function mostrarExplicacion(card, textoEl, html) {
    textoEl.innerHTML = html;
    card.classList.remove('hidden', 'open');
    card.querySelector('.explicacion-content').classList.add('collapsed');
  }

  function ocultarExplicacion(card) {
    card.classList.add('hidden');
  }

  function caracterBanda(freq) {
    if (freq <= 250) return 'aporta el cuerpo y la calidez de los graves';
    if (freq <= 2000) return 'define la presencia y claridad de las medias';
    return 'aporta el brillo y aire de las agudas';
  }

  /* =======================================================================
     INICIALIZACIÓN
  ======================================================================= */
function init() {
    cachearElementos();
jugadorEq = crearJugador(
    'eq',
    document.querySelector(
        '[data-player="eq"]'
    )
);

jugadorComp = crearJugador(
    'comp',
    document.querySelector(
        '[data-player="comp"]'
    )
);

jugadorEnv = crearJugador(
    'env',
    document.querySelector(
        '[data-player="env"]'
    )
);
    renderizarLibreria();
    configurarAcordeonGeneros();
    configurarAcordeonPrincipal();
    configurarTabsRango();
   configurarCargaArchivos();
configurarPistaAleatoria();
   configurarReproductorJugador(
    jugadorEq
);

configurarReproductorJugador(
    jugadorComp
);

configurarReproductorJugador(
    jugadorEnv
);

    configurarEjercicioFrecuencia();
    configurarEjercicioCompresion();
    configurarEjercicioEnvolvente();
    configurarExplicaciones();
    configurarAtajoTeclado();
    actualizarUIEstadisticas();

    requestAnimationFrame(bucleUI);
}

  init();

})();

// ===============================
// AUTENTICACIÓN
// ===============================

const logoutBtn = document.getElementById("logout");

const usuarioEmail = document.getElementById("usuarioEmail");


onAuthStateChanged(auth, (user) => {

    if (user) {

        usuarioEmail.textContent = user.email;

    }

    else {

        window.location.href = "index.html";

    }

});


logoutBtn.addEventListener("click", async () => {

    await signOut(auth);

    window.location.href = "index.html";

});