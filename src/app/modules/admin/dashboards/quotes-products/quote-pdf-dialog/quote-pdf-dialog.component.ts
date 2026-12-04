import { Component, Inject, OnInit } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { CommonModule } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { jsPDF } from 'jspdf';
import html2canvas from 'html2canvas';
import { EMPRESA_COTIZACION } from '../sgc/empresa-cotizacion';
import { CotizacionSgcDatos } from '../quotes-products.types';
import { importeConLetra } from '../../../../../shared/utils/importe-con-letra';
import { CuentaBancaria, EMISORES } from '../../../../reports/report-customers-segmentation/emisores';

// Mientras la cotización esté en alguna de estas etapas aún no se ha enviado al cliente
const ETAPAS_BORRADOR = ['Borrador', 'EnRevision', 'Aprobada'];

@Component({
  selector: 'app-quote-pdf-dialog',
  templateUrl: './quote-pdf-dialog.component.html',
  styleUrls: ['./quote-pdf-dialog.component.scss'],
  standalone: true,
  imports: [
    CommonModule,
    MatDialogModule,
    MatButtonModule,
    MatIconModule,
  ],
})
export class QuotePdfDialogComponent implements OnInit {
  cotizacion: any;
  sgc: CotizacionSgcDatos | null = null;
  partidas: any[] = [];
  totales: any;
  esHeredadaSinGuardar: boolean = false;
  esInstantanea: boolean = false;
  fechaEmisionInstantanea: Date | string | null = null;
  version: number = 1;
  etapa: string = 'Borrador';

  constructor(@Inject(MAT_DIALOG_DATA) public data: any) {}

  ngOnInit(): void {
    if (this.data?.instantanea) {
      // Es la respuesta de GET .../sgc/versiones/{n}: los datos de la versión y, dentro de
      // `instantanea`, lo congelado al emitir: { folio, version, cabecera, sgc, partidas, totales }
      const detalle = this.data.instantanea;
      const snap = detalle.instantanea || {};
      this.esInstantanea = true;
      this.fechaEmisionInstantanea = detalle.fechaEmision || null;
      this.version = detalle.version || snap.version || 1;
      this.etapa = 'Emitida';
      this.cotizacion = {
        ...(snap.cabecera || {}),
        folio: snap.folio,
        createdDate: this.fechaEmisionInstantanea,
      };
      // Quien emitió la versión es el asesor que sale en el bloque Contacto.
      this.sgc = {
        ...(snap.sgc || {}),
        folio: snap.folio,
        version: this.version,
        creadoPorNombre: (snap.sgc || {}).creadoPorNombre || detalle.emitidaPorNombre || null,
      } as any;
      this.partidas = snap.partidas || [];
      this.totales = snap.totales || { subtotal: 0, iva: 0, total: detalle.total || 0 };
    } else if (this.data?.cotizacion) {
      this.cotizacion = this.data.cotizacion;
      this.sgc = this.data.sgc || null;
      this.partidas = this.data.partidas || [];
      this.totales = this.data.totales || {
        subtotal: this.cotizacion?.subtotal || 0,
        iva: this.cotizacion?.iva || 0,
        total: this.cotizacion?.total || 0,
      };
      this.version = this.data.sgc?.version || this.cotizacion?.version || 1;
      this.etapa = this.data.sgc?.etapa || this.cotizacion?.etapa || 'Borrador';
    } else {
      this.cotizacion = this.data;
      this.sgc = null;
      this.partidas = this.data?.detalles || [];
      this.totales = {
        subtotal: this.cotizacion?.subtotal || 0,
        iva: this.cotizacion?.iva || 0,
        total: this.cotizacion?.total || 0,
      };
      this.version = this.cotizacion?.version || 1;
      this.etapa = this.cotizacion?.etapa || 'Borrador';
    }

    this.esHeredadaSinGuardar = !this.sgc || !this.sgc.tipo;
  }

  get folioOId(): string {
    if (this.sgc && (this.sgc as any).folio) {
      return (this.sgc as any).folio;
    }
    if (this.cotizacion?.folio) {
      return this.cotizacion.folio;
    }
    if (this.cotizacion?.folioContpaq) {
      return String(this.cotizacion.folioContpaq);
    }
    return `#${this.cotizacion?.cotizacionProductosId || ''}`;
  }

  get folioConVersion(): string {
    const fol = this.folioOId;
    return this.version > 1 ? `${fol} v${this.version}` : fol;
  }

  /** Cotización que viene de CONTPAQi y no se ha trabajado en el SGC: ya es un documento oficial allá. */
  get esContpaq(): boolean {
    return !!this.cotizacion?.folioContpaq && !(this.sgc as any)?.folio;
  }

  /** «$» para pesos (como CONTPAQi); en dólares se deja «US$» para no confundir. */
  get formatoSimbolo(): string {
    return this.moneda === 'USD' ? 'symbol' : 'symbol-narrow';
  }

  /** CONTPAQi sincroniza la unidad como código («0»); un código no es un nombre de unidad y no se imprime. */
  unidadDe(p: any): string {
    const u = String(p?.unidad || p?.unidadMedida || '').trim();
    if (!u) return 'PZA';
    return /^\d+$/.test(u) ? '' : u;
  }

  get esBorrador(): boolean {
    if (this.esInstantanea || this.esContpaq) return false;
    return ETAPAS_BORRADOR.includes(this.etapa);
  }

  get fechaDocumento(): Date | string | null {
    if (this.esInstantanea && this.fechaEmisionInstantanea) {
      return this.fechaEmisionInstantanea;
    }
    return this.cotizacion?.createdDate;
  }

  get moneda(): string {
    return this.sgc?.moneda || 'MXN';
  }

  /** Importe con letra del total, como lo imprime CONTPAQi («… Pesos 80/100 M.N.»). */
  get importeLetra(): string {
    return importeConLetra(Number(this.totales?.total) || 0, this.moneda);
  }

  /** Quien elaboró la cotización; sale en el bloque Contacto. */
  get asesor(): string {
    return (this.sgc as any)?.creadoPorNombre || this.data?.asesor || '';
  }

  /**
   * Empresa que cotiza: la elegida en la cotización. Si no viene (cotización anterior o de CONTPAQi),
   * la de la moneda: en dólares solo la S.A. (Jesús Ricardo no tiene cuenta en USD).
   */
  get tipoEmpresa(): 1 | 2 {
    const elegida = Number((this.sgc as any)?.empresaEmisora);
    if (elegida === 1 || elegida === 2) return elegida;
    return this.moneda === 'USD' ? 2 : EMPRESA_COTIZACION.tipoEmpresa;
  }

  /** Datos del encabezado; razón social y RFC son los de la empresa que cotiza. */
  get empresa(): typeof EMPRESA_COTIZACION {
    if (this.tipoEmpresa === EMPRESA_COTIZACION.tipoEmpresa) return EMPRESA_COTIZACION;
    const emisor = EMISORES[this.tipoEmpresa];
    return { ...EMPRESA_COTIZACION, razonSocial: emisor.nombre, rfc: emisor.rfc, tipoEmpresa: this.tipoEmpresa };
  }

  /** La cuenta capturada en la cotización manda sobre la de la configuración de la empresa. */
  get cuentaDepositoCotizacion(): string {
    return (this.sgc?.cuentaDeposito || '').trim();
  }

  /** Cuenta del emisor en la moneda de la cotización (la misma del Estado de cuenta); si no tiene en esa moneda, la primera. */
  get cuentaBancaria(): CuentaBancaria | null {
    const cuentas = EMISORES[this.empresa.tipoEmpresa]?.cuentas || [];
    return cuentas.find((c) => c.moneda === this.moneda) || cuentas[0] || null;
  }

  get mostrarDatosBancarios(): boolean {
    return !!this.cuentaDepositoCotizacion || !!this.cuentaBancaria;
  }

  get esTipoConAlcance(): boolean {
    return this.sgc?.tipo === 'CT' || this.sgc?.tipo === 'CE';
  }

  exportarPDF(): void {
    const element = document.getElementById('pdf-content');
    if (!element) return;

    // Todo el contenido aunque el diálogo esté desplazado.
    html2canvas(element, {
      scale: 2,
      backgroundColor: '#ffffff',
      windowWidth: element.scrollWidth,
      windowHeight: element.scrollHeight,
    }).then((canvas) => {
      const pdf = new jsPDF('p', 'pt', 'a4');
      const anchoPagina = pdf.internal.pageSize.getWidth();
      const altoPagina = pdf.internal.pageSize.getHeight();
      // Alto de una hoja A4 expresado en píxeles de la captura; si el contenido es más largo, sigue en la hoja siguiente.
      const pxPorHoja = Math.floor((canvas.width * altoPagina) / anchoPagina);

      for (let desde = 0, hoja = 0; desde < canvas.height; desde += pxPorHoja, hoja++) {
        const alto = Math.min(pxPorHoja, canvas.height - desde);
        const trozo = document.createElement('canvas');
        trozo.width = canvas.width;
        trozo.height = alto;
        trozo.getContext('2d')!.drawImage(canvas, 0, desde, canvas.width, alto, 0, 0, canvas.width, alto);
        if (hoja > 0) pdf.addPage();
        pdf.addImage(trozo.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, anchoPagina, (alto * anchoPagina) / canvas.width);
      }

      const filename = this.folioOId.startsWith('#')
        ? `cotizacion-${this.cotizacion?.cotizacionProductosId || 'preview'}.pdf`
        : `cotizacion-${this.folioOId}.pdf`;
      pdf.save(filename);
    });
  }
}
