import { CommonModule } from '@angular/common';
import { Component, DestroyRef, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialog, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { AlmacenService } from '../../almacen.service';
import {
    CfdiConceptoPropuesta,
    CrearFacturaDatos,
    CrearFacturaLigaRequest,
    FacturaDetalle,
    FacturaPropuesta,
    MotivoSugerenciaLiga,
    OcPartida,
    OrdenDetalle,
    TipoFactura
} from '../../almacen.types';
import {
    etiquetaTipoFactura,
    formatearCantidadFactura,
    formatearFechaCalendario,
    formatearFolioFactura,
    formatearImporteFactura,
    formatearTamano,
    mensajeErrorAlmacen,
    tieneMasDeSeisDecimales,
    validarArchivoPdfFactura,
    validarArchivoXmlFactura
} from '../../almacen.utils';
import {
    LigarFacturaDialogComponent,
    LigarFacturaDialogData,
    LigarFacturaDialogResult
} from '../ligar-factura/ligar-factura-dialog.component';

export interface CargarFacturaDialogData {
    orden: OrdenDetalle;
}

export interface CargarFacturaDialogResult {
    recargar: boolean;
    factura?: FacturaDetalle;
    mensaje?: string;
}

export interface LineaConceptoCaptura {
    concepto: CfdiConceptoPropuesta;
    idOcPartida: number | null;
    cantidad: number | string;
    motivoSugerencia: MotivoSugerenciaLiga | null;
}

const MAX_CANTIDAD = 999_999_999;

const ETIQUETAS_SUGERENCIA: Record<MotivoSugerenciaLiga, string> = {
    EquivalenciaConocida: 'Equivalencia conocida',
    MismoCodigo: 'Mismo código',
    DescripcionSimilar: 'Descripción similar',
    Compatible: 'Compatible'
};

@Component({
    selector: 'app-almacen-cargar-factura-dialog',
    standalone: true,
    imports: [
        CommonModule,
        FormsModule,
        MatButtonModule,
        MatDialogModule,
        MatFormFieldModule,
        MatIconModule,
        MatInputModule,
        MatProgressSpinnerModule,
        MatSelectModule
    ],
    templateUrl: './cargar-factura-dialog.component.html'
})
export class CargarFacturaDialogComponent {
    private readonly _service = inject(AlmacenService);
    private readonly _dialog = inject(MatDialog);
    private readonly _dialogRef = inject<MatDialogRef<CargarFacturaDialogComponent, CargarFacturaDialogResult>>(MatDialogRef);
    private readonly _destroyRef = inject(DestroyRef);
    readonly data = inject<CargarFacturaDialogData>(MAT_DIALOG_DATA);

    readonly orden = this.data.orden;
    readonly etiquetaTipo = etiquetaTipoFactura;
    readonly formatearFolio = formatearFolioFactura;
    readonly formatearFecha = formatearFechaCalendario;
    readonly formatearImporte = formatearImporteFactura;
    readonly formatearCantidad = formatearCantidadFactura;
    readonly formatearTamano = formatearTamano;

    paso: 1 | 2 | 3 = 1;
    archivoXml: File | null = null;
    archivoPdf: File | null = null;

    propuesta: FacturaPropuesta | null = null;
    tipoSeleccionado: TipoFactura = 'Factura';
    lineas: LineaConceptoCaptura[] = [];
    importeAplicado: number | string = '';

    enviando = false;
    errorMensaje: string | null = null;

    get esPorImporte(): boolean {
        return this.tipoSeleccionado === 'Anticipo' || this.tipoSeleccionado === 'AjusteImporte';
    }

    get tiposPermitidos(): TipoFactura[] {
        const comp = this.propuesta?.cfdi.tipoComprobante;
        if (comp === 'E') {
            return ['NotaCredito', 'AjusteImporte'];
        }
        return ['Factura', 'Anticipo'];
    }

    get ligasActivas(): LineaConceptoCaptura[] {
        return this.lineas.filter((l) => l.idOcPartida !== null);
    }

    onXmlInput(evento: Event): void {
        const input = evento.target as HTMLInputElement;
        const archivo = input.files?.item(0) ?? null;
        input.value = '';
        if (archivo) {
            this.seleccionarXml(archivo);
        }
    }

    seleccionarXml(archivo: File): void {
        this.errorMensaje = null;
        const problema = validarArchivoXmlFactura(archivo);
        if (problema) {
            this.archivoXml = null;
            this.errorMensaje = problema;
            return;
        }
        this.archivoXml = archivo;
        this.propuesta = null;
    }

    onPdfInput(evento: Event): void {
        const input = evento.target as HTMLInputElement;
        const archivo = input.files?.item(0) ?? null;
        input.value = '';
        if (archivo) {
            this.seleccionarPdf(archivo);
        }
    }

    seleccionarPdf(archivo: File): void {
        this.errorMensaje = null;
        const problema = validarArchivoPdfFactura(archivo);
        if (problema) {
            this.archivoPdf = null;
            this.errorMensaje = problema;
            return;
        }
        this.archivoPdf = archivo;
    }

    quitarPdf(): void {
        this.archivoPdf = null;
    }

    analizarXml(): void {
        if (this.enviando) {
            return;
        }
        if (!this.archivoXml) {
            this.errorMensaje = 'Selecciona el archivo XML del CFDI para continuar.';
            return;
        }
        const problemaXml = validarArchivoXmlFactura(this.archivoXml);
        if (problemaXml) {
            this.errorMensaje = problemaXml;
            return;
        }
        if (this.archivoPdf) {
            const problemaPdf = validarArchivoPdfFactura(this.archivoPdf);
            if (problemaPdf) {
                this.errorMensaje = problemaPdf;
                return;
            }
        }

        this.errorMensaje = null;
        this.enviando = true;

        this._service
            .propuestaFactura(this.orden.idSolicitud, this.archivoXml)
            .pipe(takeUntilDestroyed(this._destroyRef))
            .subscribe({
                next: (propuesta) => {
                    this.enviando = false;
                    this.propuesta = propuesta;
                    if (propuesta.duplicada) {
                        this.paso = 1;
                        return;
                    }
                    this._prepararPaso2(propuesta);
                    this.paso = 2;
                },
                error: (err: unknown) => {
                    this.enviando = false;
                    this.errorMensaje = mensajeErrorAlmacen(err, 'No se pudo analizar el archivo XML.');
                }
            });
    }

    alCambiarTipo(nuevoTipo: TipoFactura): void {
        this.tipoSeleccionado = nuevoTipo;
        this.errorMensaje = null;
        if (this.esPorImporte && this.propuesta && (this.importeAplicado === '' || this.importeAplicado === null)) {
            this.importeAplicado = this.propuesta.cfdi.total;
        }
    }

    abrirLigarExistente(): void {
        const duplicada = this.propuesta?.duplicada;
        if (!duplicada || !duplicada.disponible || this.enviando) {
            return;
        }
        const ref = this._dialog.open<
            LigarFacturaDialogComponent,
            LigarFacturaDialogData,
            LigarFacturaDialogResult
        >(LigarFacturaDialogComponent, {
            data: { orden: this.orden, idFactura: duplicada.idFactura },
            width: '760px',
            maxWidth: '96vw'
        });

        ref.afterClosed()
            .pipe(takeUntilDestroyed(this._destroyRef))
            .subscribe((res) => {
                if (res?.recargar) {
                    this._dialogRef.close({
                        recargar: true,
                        factura: res.factura,
                        mensaje: res.mensaje || 'Factura ligada a la orden correctamente.'
                    });
                }
            });
    }

    volverAPaso1(): void {
        if (this.enviando) {
            return;
        }
        this.errorMensaje = null;
        this.paso = 1;
    }

    volverAPaso2(): void {
        if (this.enviando) {
            return;
        }
        this.errorMensaje = null;
        this.paso = 2;
    }

    irAPaso3(): void {
        if (this.enviando) {
            return;
        }
        const datos = this._construirDatosValidados();
        if (!datos) {
            return;
        }
        this.errorMensaje = null;
        this.paso = 3;
    }

    confirmarCarga(): void {
        if (this.enviando || !this.archivoXml || !this.propuesta) {
            return;
        }
        const datos = this._construirDatosValidados();
        if (!datos) {
            return;
        }

        this.errorMensaje = null;
        this.enviando = true;

        this._service
            .crearFactura(this.orden.idSolicitud, this.archivoXml, this.archivoPdf, datos)
            .pipe(takeUntilDestroyed(this._destroyRef))
            .subscribe({
                next: (creada) => {
                    this.enviando = false;
                    this._dialogRef.close({
                        recargar: true,
                        factura: creada,
                        mensaje: 'Factura cargada correctamente.'
                    });
                },
                error: (err: unknown) => {
                    this.enviando = false;
                    const status = (err as { status?: number } | null | undefined)?.status;
                    this.errorMensaje = mensajeErrorAlmacen(err, 'No se pudo cargar la factura.');
                    if (status === 409) {
                        this.paso = 1;
                    }
                }
            });
    }

    cancelar(): void {
        if (this.enviando) {
            return;
        }
        this._dialogRef.close();
    }

    etiquetaSugerencia(motivo: MotivoSugerenciaLiga | null): string {
        return motivo ? ETIQUETAS_SUGERENCIA[motivo] : '';
    }

    buscarPartida(idOcPartida: number | null): OcPartida | undefined {
        if (idOcPartida === null) {
            return undefined;
        }
        return this.orden.partidas.find((p) => p.idOcPartida === idOcPartida);
    }

    foliosDuplicada(): string {
        const ordenes = this.propuesta?.duplicada?.ordenes ?? [];
        return ordenes.length > 0 ? ordenes.map((o) => o.folioOC).join(', ') : 'otra orden';
    }

    /** Diferencias orientativas por liga para mostrar en el resumen del paso 3 (el API calcula las oficiales). */
    diferenciasOrientativas(linea: LineaConceptoCaptura): string[] {
        const partida = this.buscarPartida(linea.idOcPartida);
        if (!partida) {
            return [];
        }
        const diffs: string[] = [];
        const cant = this._parseNumero(linea.cantidad) ?? 0;
        if (this.tipoSeleccionado === 'Factura' && cant > partida.cantidadPendienteFacturar) {
            diffs.push('Cantidad');
        }
        if (partida.precioUnitario > 0 && linea.concepto.cantidad > 0) {
            const precioNetoXml = (linea.concepto.importe - linea.concepto.descuento) / linea.concepto.cantidad;
            if (Math.abs(precioNetoXml - partida.precioUnitario) > partida.precioUnitario * 0.01) {
                diffs.push('Precio');
            }
        }
        return diffs;
    }

    private _prepararPaso2(propuesta: FacturaPropuesta): void {
        this.tipoSeleccionado = propuesta.tipoPropuesto;
        this.importeAplicado = propuesta.cfdi.total;

        const mapaSugerencias = new Map<number, { idOcPartida: number; motivo: MotivoSugerenciaLiga }>();
        for (const s of propuesta.sugerencias) {
            if (!mapaSugerencias.has(s.indiceConcepto)) {
                mapaSugerencias.set(s.indiceConcepto, { idOcPartida: s.idOcPartida, motivo: s.motivo });
            }
        }

        const idsPartidasValidas = new Set(this.orden.partidas.map((p) => p.idOcPartida));
        this.lineas = propuesta.cfdi.conceptos.map((concepto) => {
            const sug = mapaSugerencias.get(concepto.indice);
            const idValido = sug && idsPartidasValidas.has(sug.idOcPartida) ? sug.idOcPartida : null;
            return {
                concepto,
                idOcPartida: idValido,
                cantidad: concepto.cantidad,
                motivoSugerencia: idValido !== null && sug ? sug.motivo : null
            };
        });
    }

    private _construirDatosValidados(): CrearFacturaDatos | null {
        if (!this.propuesta) {
            this.errorMensaje = 'Analiza el archivo XML antes de continuar.';
            return null;
        }
        if (this.esPorImporte) {
            const monto = this._parseNumero(this.importeAplicado);
            if (monto === null || monto <= 0) {
                this.errorMensaje = 'Captura un importe aplicado mayor a cero.';
                return null;
            }
            if (tieneMasDeSeisDecimales(this.importeAplicado)) {
                this.errorMensaje = 'El importe aplicado no puede tener más de 6 decimales.';
                return null;
            }
            if (monto > this.propuesta.cfdi.total) {
                this.errorMensaje = `El importe aplicado no puede exceder el total de la factura (${this.formatearImporte(this.propuesta.cfdi.total, this.propuesta.cfdi.moneda)}).`;
                return null;
            }
            return {
                tipo: this.tipoSeleccionado,
                ligas: [],
                importeAplicado: monto
            };
        }

        const ligas: CrearFacturaLigaRequest[] = [];
        for (const linea of this.lineas) {
            if (linea.idOcPartida === null) {
                continue;
            }
            const cant = this._parseNumero(linea.cantidad);
            if (cant === null || cant <= 0) {
                this.errorMensaje = `Concepto #${linea.concepto.indice}: captura una cantidad mayor a cero.`;
                return null;
            }
            if (tieneMasDeSeisDecimales(linea.cantidad)) {
                this.errorMensaje = `Concepto #${linea.concepto.indice}: no se permiten más de 6 decimales.`;
                return null;
            }
            if (cant > linea.concepto.cantidad || cant > MAX_CANTIDAD) {
                this.errorMensaje = `Concepto #${linea.concepto.indice}: la cantidad no puede ser mayor a la del concepto (${this.formatearCantidad(linea.concepto.cantidad)}).`;
                return null;
            }
            ligas.push({
                indiceConcepto: linea.concepto.indice,
                idOcPartida: linea.idOcPartida,
                cantidad: cant
            });
        }

        if (ligas.length === 0) {
            this.errorMensaje = 'Selecciona una partida de la orden en al menos un concepto para continuar.';
            return null;
        }

        return {
            tipo: this.tipoSeleccionado,
            ligas,
            importeAplicado: null
        };
    }

    private _parseNumero(valor: number | string | null | undefined): number | null {
        if (valor === null || valor === undefined || valor === '') {
            return null;
        }
        const n = Number(valor);
        return Number.isFinite(n) ? n : null;
    }
}
