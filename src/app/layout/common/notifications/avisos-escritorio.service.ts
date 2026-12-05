import { Injectable, NgZone } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router } from '@angular/router';
import { Notification } from 'app/layout/common/notifications/notifications.types';

/** Ids ya avisados en este navegador (compartido por todas las pestañas). */
const CLAVE_AVISADAS = 'notificacionesAvisadas';
const CLAVE_SONIDO = 'notificacionesSonido';
const CLAVE_INVITADO = 'avisosWindowsInvitado';
const MAX_AVISADAS = 300;
const ICONO = 'images/logo/LOGO-BN-SIN-FONDO.png';

export type SonidoAviso = 'campanita' | 'gota' | 'tres-tonos';
export type PermisoWindows = 'granted' | 'denied' | 'default' | 'no-soportado';

export const SONIDOS_AVISO: { id: SonidoAviso; nombre: string }[] = [
    { id: 'campanita', nombre: 'Campanita' },
    { id: 'gota', nombre: 'Gota' },
    { id: 'tres-tonos', nombre: 'Marimba' } // el id se queda para no perder lo ya elegido
];

interface Tono {
    frecuencia: number;
    /** Si viene, la nota se desliza hasta esta frecuencia (en `deslizar` segundos). */
    hasta?: number;
    deslizar?: number;
    tipo: OscillatorType;
    inicio: number;
    /** Cuánto tarda en apagarse; las notas largas suenan a campana, las cortas a golpe. */
    duracion: number;
    /** Volumen de la nota (0–1) antes del compresor. */
    volumen: number;
    /** Sobretonos [múltiplo de la frecuencia, volumen relativo]: dan el timbre de campana o marimba. */
    armonicos?: [number, number][];
}

/** Volumen general: alto, pero el compresor evita que se sature al juntarse varias notas. */
const VOLUMEN = 0.9;

const MELODIAS: Record<SonidoAviso, Tono[]> = {
    // Carillón de dos notas (Mi6 → Si6) con sobretonos de campana y cola larga
    campanita: [
        { frecuencia: 1318.5, tipo: 'sine', inicio: 0, duracion: 1.1, volumen: 0.55, armonicos: [[2.76, 0.3], [5.4, 0.12]] },
        { frecuencia: 1975.5, tipo: 'sine', inicio: 0.16, duracion: 1.4, volumen: 0.5, armonicos: [[2.76, 0.25], [5.4, 0.1]] }
    ],
    // Dos gotas que suben de tono, como agua cayendo
    gota: [
        { frecuencia: 620, hasta: 1500, deslizar: 0.09, tipo: 'sine', inicio: 0, duracion: 0.32, volumen: 0.7, armonicos: [[2, 0.15]] },
        { frecuencia: 820, hasta: 1980, deslizar: 0.08, tipo: 'sine', inicio: 0.17, duracion: 0.38, volumen: 0.6, armonicos: [[2, 0.12]] }
    ],
    // Arpegio de marimba Do–Mi–Sol–Do
    'tres-tonos': [
        { frecuencia: 1046.5, tipo: 'sine', inicio: 0, duracion: 0.55, volumen: 0.5, armonicos: [[4, 0.22], [10, 0.05]] },
        { frecuencia: 1318.5, tipo: 'sine', inicio: 0.09, duracion: 0.55, volumen: 0.5, armonicos: [[4, 0.22], [10, 0.05]] },
        { frecuencia: 1568, tipo: 'sine', inicio: 0.18, duracion: 0.6, volumen: 0.5, armonicos: [[4, 0.2], [10, 0.05]] },
        { frecuencia: 2093, tipo: 'sine', inicio: 0.27, duracion: 0.9, volumen: 0.45, armonicos: [[4, 0.18]] }
    ]
};

/** El texto de Windows no interpreta HTML: se quitan las etiquetas que traen algunos mensajes. */
const textoPlano = (s?: string) => (s || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();

/**
 * Avisa de notificaciones nuevas con un sonido y una notificación de Windows (la del navegador).
 * Cada notificación se avisa una sola vez, aunque el portal esté abierto en varias pestañas.
 */
@Injectable({ providedIn: 'root' })
export class AvisosEscritorioService {
    private audio: AudioContext | null = null;

    constructor(private router: Router, private zone: NgZone, private snackBar: MatSnackBar) {
        // El navegador solo deja sonar después de un clic del usuario.
        document.addEventListener('click', () => this.prepararAudio(), { once: true, capture: true });
    }

    get permiso(): PermisoWindows {
        return 'Notification' in window ? (window.Notification.permission as PermisoWindows) : 'no-soportado';
    }

    get sonido(): SonidoAviso {
        const s = localStorage.getItem(CLAVE_SONIDO) as SonidoAviso;
        return s && MELODIAS[s] ? s : 'campanita';
    }

    /** Guarda el sonido elegido (en este navegador) y lo hace sonar para oírlo. */
    elegirSonido(s: SonidoAviso): void {
        localStorage.setItem(CLAVE_SONIDO, s);
        this.sonar(s);
    }

    /** Mientras no se haya decidido el permiso, lo ofrece una vez por sesión con un botón (el navegador exige el clic). */
    invitarAActivar(): void {
        if (this.permiso !== 'default' || sessionStorage.getItem(CLAVE_INVITADO)) return;
        sessionStorage.setItem(CLAVE_INVITADO, '1');
        this.zone.run(() =>
            this.snackBar
                .open('Activa los avisos de Windows para enterarte de tus notificaciones aunque el portal esté minimizado.', 'Activar', {
                    duration: 20000,
                    verticalPosition: 'top'
                })
                .onAction()
                .subscribe(() => this.pedirPermiso().then((p) => p === 'granted' && this.probar()))
        );
    }

    /** Pide el permiso de notificaciones del navegador (debe llamarse desde un clic). */
    async pedirPermiso(): Promise<PermisoWindows> {
        this.prepararAudio();
        if (this.permiso !== 'default') return this.permiso;
        try {
            return (await window.Notification.requestPermission()) as PermisoWindows;
        } catch {
            return this.permiso;
        }
    }

    /** Suena y manda un aviso de prueba a Windows. Devuelve false si el navegador no lo dejó mostrar. */
    probar(): boolean {
        this.sonar();
        return this.mostrarEnWindows([
            { id: `prueba-${Date.now()}`, title: 'Así se verán tus avisos', description: 'Las notificaciones nuevas del portal llegarán aquí.', time: new Date().toISOString(), read: false, view: true }
        ]);
    }

    /**
     * Suena y manda a Windows las no leídas que nunca se habían avisado.
     * `sembrar`: si este navegador nunca ha guardado avisos, solo las registra (no suena por todo lo viejo).
     */
    avisar(notificaciones: Notification[], sembrar = false): Promise<void> {
        const noLeidas = notificaciones.filter((n) => !n.read);
        return this.conCandado(() => {
            const guardadas = localStorage.getItem(CLAVE_AVISADAS);
            let avisadas: string[] = [];
            try {
                avisadas = guardadas ? JSON.parse(guardadas) : [];
            } catch {
                avisadas = [];
            }
            const nuevas = noLeidas.filter((n) => !avisadas.includes(n.id));
            if (!nuevas.length && guardadas !== null) return;
            localStorage.setItem(CLAVE_AVISADAS, JSON.stringify([...avisadas, ...nuevas.map((n) => n.id)].slice(-MAX_AVISADAS)));
            if (!nuevas.length || (sembrar && guardadas === null)) return;
            this.sonar();
            this.mostrarEnWindows(nuevas);
        });
    }

    /** Revisar y apuntar en una sola pasada entre pestañas (si el navegador no tiene candados, sin él). */
    private conCandado(fn: () => void): Promise<void> {
        const locks = (navigator as any).locks;
        if (locks?.request) return locks.request('avisos-notificaciones', fn).then(() => undefined);
        fn();
        return Promise.resolve();
    }

    private prepararAudio(): AudioContext | null {
        try {
            const Ctx = window.AudioContext || (window as any).webkitAudioContext;
            if (Ctx && !this.audio) this.audio = new Ctx();
            if (this.audio?.state === 'suspended') this.audio.resume().catch(() => {});
        } catch {
            // sin audio: solo queda la notificación de Windows
        }
        return this.audio;
    }

    private sonar(s: SonidoAviso = this.sonido): void {
        try {
            const ctx = this.prepararAudio();
            if (!ctx) return;
            // Salida: volumen general → compresor (sube lo suave y evita la saturación) → bocinas
            const compresor = ctx.createDynamicsCompressor();
            compresor.threshold.value = -14;
            compresor.knee.value = 10;
            compresor.ratio.value = 6;
            compresor.attack.value = 0.002;
            compresor.release.value = 0.2;
            const general = ctx.createGain();
            general.gain.value = VOLUMEN;
            general.connect(compresor);
            compresor.connect(ctx.destination);

            for (const t of MELODIAS[s]) {
                const inicio = ctx.currentTime + 0.01 + t.inicio;
                for (const [multiplo, relativo] of [[1, 1], ...(t.armonicos ?? [])] as [number, number][]) {
                    const osc = ctx.createOscillator();
                    const gain = ctx.createGain();
                    osc.connect(gain);
                    gain.connect(general);
                    osc.type = t.tipo;
                    osc.frequency.setValueAtTime(t.frecuencia * multiplo, inicio);
                    if (t.hasta) osc.frequency.exponentialRampToValueAtTime(t.hasta * multiplo, inicio + (t.deslizar ?? t.duracion));
                    // Los sobretonos se apagan antes que la nota, como en una campana real
                    const caida = multiplo === 1 ? t.duracion : t.duracion * 0.45;
                    gain.gain.setValueAtTime(0.0001, inicio);
                    gain.gain.exponentialRampToValueAtTime(t.volumen * relativo, inicio + 0.006);
                    gain.gain.exponentialRampToValueAtTime(0.0001, inicio + caida);
                    osc.start(inicio);
                    osc.stop(inicio + caida + 0.02);
                }
            }
        } catch {
            // sin audio no se rompe nada
        }
    }

    private mostrarEnWindows(nuevas: Notification[]): boolean {
        if (this.permiso !== 'granted') return false;
        const una = nuevas.length === 1 ? nuevas[0] : null;
        try {
            const aviso = new window.Notification(
                una ? textoPlano(una.title) || 'Nueva notificación' : `Tienes ${nuevas.length} notificaciones nuevas`,
                {
                    body: una ? textoPlano(una.description) : nuevas.slice(0, 3).map((n) => textoPlano(n.title || n.description)).join('\n'),
                    icon: ICONO,
                    tag: una ? `jr-${una.id}` : 'jr-varias',
                    silent: true // ya sonó el del portal
                }
            );
            aviso.onclick = () => {
                window.focus();
                if (una?.link) this.zone.run(() => this.router.navigateByUrl(una.link!));
                aviso.close();
            };
            return true;
        } catch {
            // p. ej. Chrome en Android solo las permite desde un service worker
            return false;
        }
    }
}
