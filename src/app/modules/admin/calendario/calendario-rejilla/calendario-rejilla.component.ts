import { AfterViewInit, ChangeDetectionStrategy, Component, ElementRef, EventEmitter, Input, OnChanges, OnInit, Output, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { EventoGoogle } from '../calendario.service';
import { EventoColocado, bandasTodoElDia, claveDia, colocarEventosDelDia, horaCorta } from '../calendario.utils';

export const PX_POR_HORA = 56;

interface ColumnaDia {
    fecha: Date;
    clave: string;
    hoy: boolean;
    nombre: string;
    colocados: EventoColocado[];
    lineaAhora: number | null;
}

interface Banda {
    evento: EventoGoogle;
    gridColumn: string;
}

/** Rejilla de 24 horas para una semana (7 columnas) o un día (1 columna), con banda de «todo el día» y línea de ahora. */
@Component({
    selector: 'calendario-rejilla',
    standalone: true,
    imports: [CommonModule],
    changeDetection: ChangeDetectionStrategy.OnPush,
    templateUrl: './calendario-rejilla.component.html',
    styleUrls: ['./calendario-rejilla.component.scss'],
})
export class CalendarioRejillaComponent implements OnInit, OnChanges, AfterViewInit {
    @Input() dias: Date[] = [];
    @Input() eventos: EventoGoogle[] = [];
    @Input() seleccionadoId: string | null = null;
    @Input() ahora = new Date();

    @Output() elegir = new EventEmitter<EventoGoogle>();
    @Output() crearEn = new EventEmitter<Date>();

    @ViewChild('scroll') scroll?: ElementRef<HTMLElement>;

    readonly px = PX_POR_HORA;
    readonly horas = Array.from({ length: 24 }, (_, h) => h);
    columnas: ColumnaDia[] = [];
    bandas: Banda[] = [];
    horaCorta = horaCorta;

    ngOnInit(): void {
        this.ngOnChanges();
    }

    ngOnChanges(): void {
        const hoy = claveDia(this.ahora);
        this.columnas = this.dias.map(fecha => {
            const clave = claveDia(fecha);
            return {
                fecha,
                clave,
                hoy: clave === hoy,
                nombre: fecha.toLocaleDateString('es-MX', { weekday: 'short' }).replace('.', ''),
                colocados: colocarEventosDelDia(this.eventos, fecha, this.px),
                lineaAhora: clave === hoy ? (this.ahora.getHours() * 60 + this.ahora.getMinutes()) / 60 * this.px : null,
            };
        });
        this.bandas = this.dias.length
            ? bandasTodoElDia(this.eventos, this.dias[0])
                .filter(b => b.columnaInicio < this.dias.length)
                .map(b => ({ evento: b.evento, gridColumn: `${b.columnaInicio + 2} / span ${Math.min(b.span, this.dias.length - b.columnaInicio)}` }))
            : [];
    }

    ngAfterViewInit(): void {
        const hoyVisible = this.columnas.some(c => c.hoy);
        this.desplazarAHora(hoyVisible ? Math.max(this.ahora.getHours() - 1, 0) : 7);
    }

    desplazarAHora(hora: number): void {
        if (this.scroll) this.scroll.nativeElement.scrollTop = hora * this.px;
    }

    /** Clic en un hueco de la columna: `y` en px desde las 00:00; se redondea hacia abajo a 30 min. */
    clicColumna(fecha: Date, y: number): void {
        const minutos = Math.floor(y / this.px * 2) * 30;
        this.crearEn.emit(new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate(), 0, minutos));
    }

    alClicColumna(ev: MouseEvent, fecha: Date): void {
        if (ev.target !== ev.currentTarget) return; // el clic cayó sobre un evento
        this.clicColumna(fecha, ev.offsetY);
    }

    etiquetaHora(h: number): string {
        return `${h % 12 || 12} ${h >= 12 ? 'pm' : 'am'}`;
    }

    trackEvento = (_: number, c: EventoColocado) => c.evento.id;
}
