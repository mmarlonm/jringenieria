import { Injectable, NgZone } from '@angular/core';
import { Router } from '@angular/router';
import { Notification } from 'app/layout/common/notifications/notifications.types';

/** Ids ya avisados en este navegador (compartido por todas las pestañas). */
const CLAVE_AVISADAS = 'notificacionesAvisadas';
const MAX_AVISADAS = 300;
const ICONO = 'images/logo/LOGO-BN-SIN-FONDO.png';

/**
 * Avisa de notificaciones nuevas con un sonido y una notificación de Windows (la del navegador).
 * Cada notificación se avisa una sola vez, aunque el portal esté abierto en varias pestañas.
 */
@Injectable({ providedIn: 'root' })
export class AvisosEscritorioService {
    private audio: AudioContext | null = null;

    constructor(private router: Router, private zone: NgZone) {
        // El navegador solo deja sonar y pedir el permiso después de un clic del usuario.
        document.addEventListener('click', () => this.habilitar(), { once: true, capture: true });
    }

    /** Prepara el sonido y pide permiso para las notificaciones de Windows (solo la primera vez). */
    habilitar(): void {
        try {
            const Ctx = window.AudioContext || (window as any).webkitAudioContext;
            if (Ctx && !this.audio) this.audio = new Ctx();
            if (this.audio?.state === 'suspended') this.audio.resume().catch(() => {});
        } catch {
            // sin audio: solo queda la notificación de Windows
        }
        if ('Notification' in window && window.Notification.permission === 'default') {
            window.Notification.requestPermission().catch(() => {});
        }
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

    private sonar(): void {
        try {
            const Ctx = window.AudioContext || (window as any).webkitAudioContext;
            if (!Ctx) return;
            this.audio ??= new Ctx();
            const ctx = this.audio;
            const tono = (frecuencia: number, inicio: number, duracion: number) => {
                const osc = ctx.createOscillator();
                const gain = ctx.createGain();
                osc.connect(gain);
                gain.connect(ctx.destination);
                osc.type = 'sine';
                osc.frequency.setValueAtTime(frecuencia, inicio);
                gain.gain.setValueAtTime(0, inicio);
                gain.gain.linearRampToValueAtTime(0.18, inicio + 0.03);
                gain.gain.exponentialRampToValueAtTime(0.0001, inicio + duracion);
                osc.start(inicio);
                osc.stop(inicio + duracion);
            };
            tono(880, ctx.currentTime, 0.25); // A5
            tono(1318.5, ctx.currentTime + 0.12, 0.35); // E6
        } catch {
            // sin audio no se rompe nada
        }
    }

    private mostrarEnWindows(nuevas: Notification[]): void {
        if (!('Notification' in window) || window.Notification.permission !== 'granted') return;
        const una = nuevas.length === 1 ? nuevas[0] : null;
        try {
            const aviso = new window.Notification(una ? una.title || 'Nueva notificación' : `Tienes ${nuevas.length} notificaciones nuevas`, {
                body: una ? una.description || '' : nuevas.slice(0, 3).map((n) => n.title || n.description).join('\n'),
                icon: ICONO,
                tag: una ? `jr-${una.id}` : 'jr-varias',
                silent: true // ya sonó el del portal
            });
            aviso.onclick = () => {
                window.focus();
                if (una?.link) this.zone.run(() => this.router.navigateByUrl(una.link!));
                aviso.close();
            };
        } catch {
            // p. ej. Chrome en Android solo las permite desde un service worker
        }
    }
}
