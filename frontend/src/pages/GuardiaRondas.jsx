import { useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import AppShell from '../components/AppShell';
import { api } from '../api/cliente';

function obtenerUbicacion() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('Este dispositivo no dispone de geolocalización'));
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({
        latitud: pos.coords.latitude,
        longitud: pos.coords.longitude,
        precisionMetros: pos.coords.accuracy
      }),
      () => reject(new Error('No se pudo obtener tu ubicación GPS')),
      {
        enableHighAccuracy: true,
        timeout: 12000,
        maximumAge: 0
      }
    );
  });
}

export default function GuardiaRondas() {
  const [contexto, setContexto] = useState({
    asignacion: null,
    rondas: [],
    ejecucion: null
  });
  const [ejecucion, setEjecucion] = useState(null);
  const [codigoManual, setCodigoManual] = useState('');
  const [mensaje, setMensaje] = useState('');
  const [error, setError] = useState('');
  const [procesando, setProcesando] = useState(false);
  const [camaraActiva, setCamaraActiva] = useState(false);

  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const rafRef = useRef(null);
  const detectandoRef = useRef(false);

  async function cargar() {
    try {
      setError('');
      const [base, actual] = await Promise.all([
        api.rondasGuardia(),
        api.ejecucionRondaActual()
      ]);
      setContexto(base);
      setEjecucion(actual);
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    cargar();
    return () => detenerCamara();
  }, []);

  async function iniciar(rondaId) {
    try {
      setProcesando(true);
      setError('');
      setMensaje('');
      const nueva = await api.iniciarRonda(rondaId);
      setEjecucion(nueva);
      setMensaje('Ronda iniciada. Escaneá el primer punto de control.');
      await cargar();
    } catch (err) {
      setError(err.message);
    } finally {
      setProcesando(false);
    }
  }

  function detenerCamara() {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }

    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }

    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }

    setCamaraActiva(false);
    detectandoRef.current = false;
  }

  async function activarCamara() {
    try {
      setError('');
      setMensaje('');

      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error('El navegador no permite usar la cámara');
      }

      detenerCamara();

      let stream;

      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: 'environment' },
            width: { ideal: 1280 },
            height: { ideal: 720 }
          },
          audio: false
        });
      } catch (primerError) {
        console.warn('No se pudo abrir cámara trasera, intentando cámara disponible:', primerError);

        stream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: false
        });
      }

      streamRef.current = stream;

      const video = videoRef.current;

      if (!video) {
        throw new Error('No se encontró el visor de cámara');
      }

      video.setAttribute('playsinline', 'true');
      video.setAttribute('autoplay', 'true');
      video.muted = true;
      video.autoplay = true;
      video.playsInline = true;
      video.srcObject = stream;

      setCamaraActiva(true);

      try {
        await video.play();
      } catch (playError) {
        console.warn('El navegador no inició play automáticamente:', playError);
      }

      const canvas = canvasRef.current;

      if (!canvas) {
        throw new Error('No se encontró el lector QR');
      }

      const ctx = canvas.getContext('2d', {
        willReadFrequently: true
      });

      const tick = async () => {
        const videoActual = videoRef.current;

        if (!videoActual || !streamRef.current) return;

        if (
          videoActual.readyState >= 2 &&
          videoActual.videoWidth > 0 &&
          videoActual.videoHeight > 0 &&
          !detectandoRef.current
        ) {
          canvas.width = videoActual.videoWidth;
          canvas.height = videoActual.videoHeight;

          ctx.drawImage(
            videoActual,
            0,
            0,
            canvas.width,
            canvas.height
          );

          const image = ctx.getImageData(
            0,
            0,
            canvas.width,
            canvas.height
          );

          let codigoDetectado = null;

          // Primero intentamos el detector QR nativo del navegador.
          if ('BarcodeDetector' in window) {
            try {
              if (!window.secureShiftBarcodeDetector) {
                window.secureShiftBarcodeDetector =
                  new BarcodeDetector({ formats: ['qr_code'] });
              }

              const codigos =
                await window.secureShiftBarcodeDetector.detect(canvas);

              if (codigos?.length && codigos[0].rawValue) {
                codigoDetectado = codigos[0].rawValue;
              }
            } catch (barcodeError) {
              console.warn(
                'BarcodeDetector no pudo leer el QR:',
                barcodeError
              );
            }
          }

          // Respaldo con jsQR.
          if (!codigoDetectado) {
            const qr = jsQR(
              image.data,
              image.width,
              image.height,
              {
                inversionAttempts: 'attemptBoth'
              }
            );

            if (qr?.data) {
              codigoDetectado = qr.data;
            }
          }

          if (codigoDetectado) {
            console.log('QR DETECTADO:', codigoDetectado);

            detectandoRef.current = true;
            detenerCamara();

            registrarCodigo(codigoDetectado).finally(() => {
              detectandoRef.current = false;
            });

            return;
          }
        }

        rafRef.current = requestAnimationFrame(tick);
      };

      rafRef.current = requestAnimationFrame(tick);

    } catch (err) {
      console.error('ERROR CAMARA:', err);
      detenerCamara();

      setError(
        `No se pudo abrir la cámara: ${err?.name || 'Error'} - ${err?.message || 'Error desconocido'}`
      );
    }
  }

  async function registrarCodigo(codigo) {
    if (!ejecucion) {
      setError('Primero tenés que iniciar una ronda.');
      return;
    }

    const valor = String(codigo || '').trim();
    if (!valor) {
      setError('Ingresá o escaneá un código QR.');
      return;
    }

    setProcesando(true);
    setError('');
    setMensaje('');

    try {
      let ubicacion = {};

      try {
        ubicacion = await obtenerUbicacion();
      } catch {
        ubicacion = {};
      }

      const resultado = await api.escanearPuntoRonda({
        ejecucionId: ejecucion.id,
        codigo: valor,
        ...ubicacion
      });

      setMensaje(resultado.mensaje);
      setCodigoManual('');
      setEjecucion(resultado.ejecucion);

      if (resultado.completada) {
        await cargar();
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setProcesando(false);
    }
  }

  const realizados = ejecucion?.puntos?.filter((p) => p.lectura_id).length || 0;
  const total = ejecucion?.puntos?.length || 0;
  const siguiente = ejecucion?.puntos?.find((p) => !p.lectura_id) || null;
  const progreso = total > 0 ? Math.round((realizados / total) * 100) : 0;

  return (
    <AppShell>
      <section className="page-head">
        <div>
          <div className="eyebrow">CONTROL DE RONDAS</div>
          <h1>Mis rondas</h1>
          <p>Escaneá los puntos QR durante tu recorrido de vigilancia.</p>
        </div>
      </section>

      {error && <div className="alert alert-error">{error}</div>}
      {mensaje && <div className="alert alert-success">{mensaje}</div>}

      {!contexto.asignacion ? (
        <section className="panel">
          <h2>Sin servicio operativo</h2>
          <p className="muted">Cuando tengas un servicio activo hoy, acá aparecerán sus rondas.</p>
        </section>
      ) : (
        <section className="panel guard-round-context">
          <div>
            <div className="eyebrow">SERVICIO ACTUAL</div>
            <h2>{contexto.asignacion.servicio}</h2>
            <p>{contexto.asignacion.cliente} · {contexto.asignacion.turno}</p>
          </div>
          <span className="pill pill-ok">{contexto.rondas.length} ronda(s)</span>
        </section>
      )}

      {!ejecucion && contexto.asignacion && (
        <section className="panel">
          <div className="panel-title">
            <div>
              <div className="eyebrow">DISPONIBLES</div>
              <h2>Elegí una ronda</h2>
            </div>
          </div>

          <div className="guard-round-list">
            {contexto.rondas.map((ronda) => (
              <article className="guard-round-card" key={ronda.id}>
                <div>
                  <strong>{ronda.nombre}</strong>
                  <span>{ronda.descripcion || 'Sin descripción adicional'}</span>
                  <small>
                    {ronda.puntos} puntos · {ronda.orden_obligatorio ? 'orden obligatorio' : 'orden libre'}
                  </small>
                </div>
                <button
                  className="btn btn-primary"
                  disabled={procesando}
                  onClick={() => iniciar(ronda.id)}
                >
                  Iniciar ronda
                </button>
              </article>
            ))}

            {contexto.rondas.length === 0 && (
              <p className="muted">Este servicio todavía no tiene rondas activas configuradas.</p>
            )}
          </div>
        </section>
      )}

      {ejecucion && (
        <>
          <section className="panel">
            <div className="round-live-head">
              <div>
                <div className="eyebrow">RONDA EN CURSO</div>
                <h2>{ejecucion.ronda}</h2>
                <p>{ejecucion.cliente} · {ejecucion.servicio}</p>
              </div>
              <strong>{realizados}/{total}</strong>
            </div>

            <div className="round-progress-bar">
              <span style={{ width: `${progreso}%` }} />
            </div>

            {siguiente && (
              <div className="next-round-point">
                <span>Siguiente punto</span>
                <strong>{siguiente.orden}. {siguiente.nombre}</strong>
                <small>{siguiente.descripcion || 'Escaneá el QR instalado en este punto.'}</small>
              </div>
            )}
          </section>

          {ejecucion.estado === 'en_curso' && (
            <section className="panel qr-scanner-panel">
              <div className="panel-title">
                <div>
                  <div className="eyebrow">ESCÁNER QR</div>
                  <h2>Registrar punto</h2>
                </div>

                {camaraActiva ? (
                  <button className="btn btn-light" onClick={detenerCamara}>
                    Cerrar cámara
                  </button>
                ) : (
                  <button className="btn btn-primary" onClick={activarCamara}>
                    Abrir cámara
                  </button>
                )}
              </div>

              <div className={`qr-camera ${camaraActiva ? 'active' : ''}`}>
                <video ref={videoRef} muted autoPlay playsInline />
                <canvas ref={canvasRef} />
                {!camaraActiva && (
                  <div className="qr-camera-placeholder">
                    <strong>Escaneo por cámara</strong>
                    <span>Apuntá al QR del punto de control.</span>
                  </div>
                )}
              </div>

              <div className="manual-qr">
                <div className="eyebrow">ALTERNATIVA MANUAL</div>
                <p>Si la cámara no está disponible, escribí o pegá el código del QR.</p>
                <div>
                  <input
                    value={codigoManual}
                    onChange={(e) => setCodigoManual(e.target.value)}
                    placeholder="SECURESHIFT:PUNTO:..."
                  />
                  <button
                    className="btn btn-outline"
                    disabled={procesando || !codigoManual.trim()}
                    onClick={() => registrarCodigo(codigoManual)}
                  >
                    Validar código
                  </button>
                </div>
              </div>
            </section>
          )}

          <section className="panel">
            <div className="eyebrow">RECORRIDO</div>
            <h2>Puntos de control</h2>

            <div className="guard-round-points">
              {ejecucion.puntos.map((punto) => (
                <article
                  className={`guard-round-point ${punto.lectura_id ? 'done' : ''}`}
                  key={punto.id}
                >
                  <span>{punto.lectura_id ? '✓' : punto.orden}</span>
                  <div>
                    <strong>{punto.nombre}</strong>
                    <small>
                      {punto.lectura_id
                        ? `Registrado ${new Date(punto.leido_at).toLocaleTimeString('es-UY')}`
                        : punto.descripcion || 'Pendiente'}
                    </small>
                  </div>
                  {punto.lectura_id && punto.distancia_punto_metros != null && (
                    <span className="pill pill-ok">
                      {Math.round(Number(punto.distancia_punto_metros))} m
                    </span>
                  )}
                </article>
              ))}
            </div>
          </section>

          {ejecucion.estado === 'completada' && (
            <div className="alert alert-success">
              Ronda completada correctamente. Todos los puntos fueron registrados.
            </div>
          )}
        </>
      )}
    </AppShell>
  );
}
