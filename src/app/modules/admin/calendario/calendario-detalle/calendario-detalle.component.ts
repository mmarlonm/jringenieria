import { ChangeDetectionStrategy, ChangeDetectorRef, Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { EventoGoogle } from '../calendario.service';
import { choquesDe, huecoLibre } from '../calendario.utils';

const R0 = 7 * 60;
const R1 = 19 * 60;

/** Detalle del evento elegido: hora, lugar, enlace a Google y cómo queda el día. Panel fijo en pantallas grandes, hoja en las chicas. */
@Component({
    selector: 'calendario-detalle',
    standalone: true,
    imports: [CommonModule, MatIconModule],
    changeDetection: ChangeDetectionStrategy.OnPush,
    templateUrl: './calendario-detalle.component.html',
})
export class CalendarioDetalleComponent {
    @Input() evento: EventoGoogle | null = null;
    /** Eventos con hora del mismo día que `evento`. */
    @Input() delDia: EventoGoogle[] = [];
    @Input() calendarioNombre = '';

    @Output() cerrar = new EventEmitter<void>();

    copiado = false;

    constructor(private cdr: ChangeDetectorRef) {}

    hhmm(iso: string | Date): string {
        const d = new Date(iso);
        return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    }

    get diaTexto(): string {
        return this.evento ? new Date(this.evento.inicio).toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long' }) : '';
    }

    get diaCorto(): string {
        return this.evento ? new Date(this.evento.inicio).toLocaleDateString('es-MX', { weekday: 'long' }) : '';
    }

    get segmentos(): { id: string; izquierda: number; ancho: number; color: string; elegido: boolean }[] {
        const pos = (m: number) => Math.min(100, Math.max(0, (m - R0) / (R1 - R0) * 100));
        const min = (iso: string) => { const d = new Date(iso); return d.getHours() * 60 + d.getMinutes(); };
        return this.delDia
            .filter(x => !x.esTodoElDia)
            .map(x => ({ id: x.id, izquierda: pos(min(x.inicio)), ancho: Math.max(1.5, pos(min(x.fin)) - pos(min(x.inicio))), color: x.color, elegido: x.id === this.evento?.id }));
    }

    get hueco(): { desde: Date; hasta: Date } | null {
        return this.evento && !this.evento.esTodoElDia ? huecoLibre(this.delDia, new Date(this.evento.inicio), 90) : null;
    }

    /** Otro evento del día en el que está alguno de los mismos invitados (necesita asistentes del API). */
    get choque(): { otro: EventoGoogle; personas: string[] } | null {
        return this.evento ? choquesDe(this.evento, this.delDia) : null;
    }

    abrir(): void {
        if (this.evento?.enlace) window.open(this.evento.enlace, '_blank', 'noopener');
    }

    async copiar(): Promise<void> {
        if (!this.evento?.enlace) return;
        try {
            await navigator.clipboard.writeText(this.evento.enlace);
            this.copiado = true;
            this.cdr.markForCheck();
            setTimeout(() => { this.copiado = false; this.cdr.markForCheck(); }, 1800);
        } catch {
            // Sin permiso del portapapeles: el botón «Abrir en Google» sigue disponible
        }
    }
}
