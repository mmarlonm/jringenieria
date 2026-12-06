import { ChangeDetectionStrategy, Component, EventEmitter, Input, OnChanges, OnInit, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { EventoGoogle } from '../calendario.service';
import { agruparPorDia, claveDia, horaCorta, sumarDias } from '../calendario.utils';

interface DiaAgenda {
    clave: string;
    fecha: Date;
    etiqueta: string;
    titulo: string;
    eventos: EventoGoogle[];
}

/** Lista por día de los eventos de la semana; los días sin eventos no aparecen. */
@Component({
    selector: 'calendario-agenda',
    standalone: true,
    imports: [CommonModule],
    changeDetection: ChangeDetectionStrategy.OnPush,
    templateUrl: './calendario-agenda.component.html',
    styleUrls: ['./calendario-agenda.component.scss'],
})
export class CalendarioAgendaComponent implements OnInit, OnChanges {
    @Input() dias: Date[] = [];
    @Input() eventos: EventoGoogle[] = [];
    @Input() seleccionadoId: string | null = null;
    @Input() ahora = new Date();

    @Output() elegir = new EventEmitter<EventoGoogle>();

    grupos: DiaAgenda[] = [];
    horaCorta = horaCorta;

    ngOnInit(): void {
        this.ngOnChanges();
    }

    ngOnChanges(): void {
        const porDia = agruparPorDia(this.eventos);
        const hoy = claveDia(this.ahora);
        const manana = claveDia(sumarDias(this.ahora, 1));
        this.grupos = this.dias
            .map(fecha => {
                const clave = claveDia(fecha);
                const nombre = fecha.toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric' });
                return {
                    clave,
                    fecha,
                    etiqueta: clave === hoy ? 'Hoy' : clave === manana ? 'Mañana' : '',
                    titulo: nombre.charAt(0).toUpperCase() + nombre.slice(1),
                    eventos: porDia.get(clave) ?? [],
                };
            })
            .filter(g => g.eventos.length > 0);
    }

    terminado(e: EventoGoogle): boolean {
        return !e.esTodoElDia && new Date(e.fin).getTime() < this.ahora.getTime();
    }

    duracion(e: EventoGoogle): string {
        const h = (new Date(e.fin).getTime() - new Date(e.inicio).getTime()) / 3600000;
        return `${Math.round(h * 10) / 10} h`;
    }
}
