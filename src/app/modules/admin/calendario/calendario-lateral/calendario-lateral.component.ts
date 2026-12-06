import { ChangeDetectionStrategy, Component, EventEmitter, Input, OnChanges, OnInit, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { CalendarioGoogle } from '../calendario.service';
import { claveDia, diasDelMes, inicioSemana, sumarDias } from '../calendario.utils';

interface DiaMini {
    fecha: Date;
    delMes: boolean;
    enSemana: boolean;
    hoy: boolean;
}

/** Barra lateral del calendario: botón de nuevo evento, mini mes y casillas de calendarios (propios y del equipo). */
@Component({
    selector: 'calendario-lateral',
    standalone: true,
    imports: [CommonModule, MatIconModule],
    changeDetection: ChangeDetectionStrategy.OnPush,
    templateUrl: './calendario-lateral.component.html',
})
export class CalendarioLateralComponent implements OnChanges, OnInit {
    @Input() calendarios: CalendarioGoogle[] = [];
    /** Lunes de la semana que se está viendo. */
    @Input() semana = inicioSemana(new Date());
    /** Eventos por id de calendario, para el número al lado de cada uno. */
    @Input() conteos: Record<string, number> = {};

    /** Invitados de los eventos de la semana (Fase 2: solo hay si el API manda asistentes). */
    @Input() personas: { correo: string; nombre: string }[] = [];
    /** Correos (en minúsculas) que el usuario dejó de mostrar. */
    @Input() personasOcultas: Set<string> = new Set();

    @Output() alternar = new EventEmitter<CalendarioGoogle>();
    @Output() alternarPersona = new EventEmitter<string>();
    @Output() irA = new EventEmitter<Date>();
    @Output() nuevo = new EventEmitter<void>();

    mes = new Date(this.semana.getFullYear(), this.semana.getMonth(), 1);
    dias: DiaMini[] = [];
    readonly iniciales = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

    ngOnInit(): void {
        this.ngOnChanges();
    }

    ngOnChanges(): void {
        this.mes = new Date(this.semana.getFullYear(), this.semana.getMonth(), 1);
        this.armar();
    }

    get misCalendarios(): CalendarioGoogle[] {
        return this.calendarios.filter(c => c.rol === 'owner');
    }

    get delEquipo(): CalendarioGoogle[] {
        return this.calendarios.filter(c => c.rol !== 'owner');
    }

    get tituloMes(): string {
        const t = this.mes.toLocaleDateString('es-MX', { month: 'long', year: 'numeric' });
        return t.charAt(0).toUpperCase() + t.slice(1);
    }

    moverMes(delta: number): void {
        this.mes = new Date(this.mes.getFullYear(), this.mes.getMonth() + delta, 1);
        this.armar();
    }

    private armar(): void {
        const hoy = claveDia(new Date());
        const lunes = claveDia(this.semana);
        const domingo = claveDia(sumarDias(this.semana, 6));
        this.dias = diasDelMes(this.mes).map(d => {
            const k = claveDia(d.fecha);
            return { ...d, enSemana: k >= lunes && k <= domingo, hoy: k === hoy };
        });
    }
}
