import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import {
    TablaEscritorioDirective,
    TablaResponsivaComponent,
    TablaTarjetasDirective
} from 'app/shared/components/tabla-responsiva/tabla-responsiva.component';
import {
    TarjetaDatoComponent,
    TarjetaFilaComponent
} from 'app/shared/components/tabla-responsiva/tarjeta-fila.component';
import { FacturaResumen, OrdenDetalle } from '../../almacen.types';
import {
    abreviarUuid,
    claseEstatusFactura,
    claseTipoFactura,
    etiquetaEstatusFactura,
    etiquetaTipoFactura,
    formatearFechaCalendario,
    formatearFolioFactura,
    formatearImporteFactura
} from '../../almacen.utils';

@Component({
    selector: 'app-almacen-facturas-tab',
    standalone: true,
    imports: [
        CommonModule,
        MatButtonModule,
        MatIconModule,
        TablaEscritorioDirective,
        TablaResponsivaComponent,
        TablaTarjetasDirective,
        TarjetaDatoComponent,
        TarjetaFilaComponent
    ],
    templateUrl: './facturas-tab.component.html'
})
export class FacturasTabComponent {
    @Input({ required: true }) orden!: OrdenDetalle;
    @Input() accionEnCurso = false;

    @Output() cargarFactura = new EventEmitter<void>();
    @Output() verEquivalencias = new EventEmitter<void>();
    @Output() verFactura = new EventEmitter<FacturaResumen>();

    readonly formatearFolio = formatearFolioFactura;
    readonly abreviarUuid = abreviarUuid;
    readonly etiquetaTipo = etiquetaTipoFactura;
    readonly claseTipo = claseTipoFactura;
    readonly etiquetaEstatus = etiquetaEstatusFactura;
    readonly claseEstatus = claseEstatusFactura;
    readonly formatearFecha = formatearFechaCalendario;
    readonly formatearImporte = formatearImporteFactura;

    abrirDetalle(factura: FacturaResumen): void {
        if (factura.estatus === 'Anulada') {
            return;
        }
        this.verFactura.emit(factura);
    }

    trackPorId(_: number, factura: FacturaResumen): number {
        return factura.idFactura;
    }
}
