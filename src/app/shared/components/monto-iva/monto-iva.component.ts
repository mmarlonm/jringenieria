import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatTooltipModule } from '@angular/material/tooltip';
import { ModoIva } from 'app/shared/utils/iva';

/**
 * Importe con y sin IVA en el mismo lugar: el del modo elegido grande (con el estilo que ya tenía la pantalla)
 * y el otro debajo, pequeño y rotulado. Si uno de los dos se calculó al 16% (no viene del sistema), lleva «≈».
 *
 * <app-monto-iva [sinIva]="kpi.sin" [conIva]="kpi.con" [principal]="modoIva" clasePrincipal="text-2xl font-bold text-gray-800"></app-monto-iva>
 */
@Component({
    selector: 'app-monto-iva',
    standalone: true,
    imports: [CommonModule, MatTooltipModule],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <span class="block leading-tight" [ngClass]="clasePrincipal" data-testid="monto-principal"
              [matTooltip]="principal === 'con' ? 'Con IVA' : 'Sin IVA'">
            <ng-container *ngIf="estimado === principal">≈ </ng-container>{{ valorPrincipal | currency:moneda:'symbol-narrow':formato }}
        </span>
        <span class="block text-[11px] leading-tight text-gray-500 mt-0.5" data-testid="monto-secundario"
              [matTooltip]="estimado === secundario ? 'Calculado con IVA del 16%' : ''">
            {{ secundario === 'con' ? 'con IVA' : 'sin IVA' }}
            <ng-container *ngIf="estimado === secundario">≈</ng-container>{{ valorSecundario | currency:moneda:'symbol-narrow':formato }}
        </span>
    `
})
export class MontoIvaComponent {
    @Input() sinIva: number | null = 0;
    @Input() conIva: number | null = 0;
    /** Cuál se muestra grande (normalmente el modo del selector de la pantalla). */
    @Input() principal: ModoIva = 'sin';
    /** Cuál de los dos es un cálculo al 16% y no un dato del sistema (se marca con «≈»); null si ambos son reales. */
    @Input() estimado: ModoIva | null = null;
    @Input() moneda = 'MXN';
    @Input() formato = '1.2-2';
    /** Clases del importe grande, para conservar el estilo que ya tenía cada tarjeta. */
    @Input() clasePrincipal = '';

    get secundario(): ModoIva {
        return this.principal === 'con' ? 'sin' : 'con';
    }

    get valorPrincipal(): number {
        return (this.principal === 'con' ? this.conIva : this.sinIva) ?? 0;
    }

    get valorSecundario(): number {
        return (this.principal === 'con' ? this.sinIva : this.conIva) ?? 0;
    }
}
