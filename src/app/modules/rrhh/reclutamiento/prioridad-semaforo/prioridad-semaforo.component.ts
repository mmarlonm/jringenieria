import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatTooltipModule } from '@angular/material/tooltip';
import { infoPrioridad, InfoPrioridad, PRIORIDADES, vacanteAbierta } from '../reclutamiento-prioridad.utils';
import { PrioridadRequisicion } from '../reclutamiento.types';

/**
 * Semáforo de prioridad de una vacante (rojo, ámbar, verde). En una vacante abierta es un botón que abre
 * el menú para cambiarla; en una cubierta o cancelada ya no se atiende y solo muestra un guion.
 */
@Component({
    selector: 'app-prioridad-semaforo',
    standalone: true,
    imports: [CommonModule, MatIconModule, MatMenuModule, MatTooltipModule],
    templateUrl: './prioridad-semaforo.component.html'
})
export class PrioridadSemaforoComponent {
    @Input() prioridad: string | null | undefined = 'Media';
    @Input() estatus = '';
    @Output() readonly cambiar = new EventEmitter<PrioridadRequisicion>();

    readonly opciones = PRIORIDADES;

    get info(): InfoPrioridad {
        return infoPrioridad(this.prioridad);
    }

    get abierta(): boolean {
        return vacanteAbierta(this.estatus);
    }

    elegir(valor: PrioridadRequisicion): void {
        if (valor === this.info.valor) return;
        this.cambiar.emit(valor);
    }
}
