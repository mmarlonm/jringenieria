import { EtiquetaIvaComponent } from 'app/shared/components/etiqueta-iva/etiqueta-iva.component';
import { desgloseVentasPorSucursal } from './desglose-sucursal';
import { encontrarFilaPorFolio, rangoAlrededorDe } from './folio-factura';
import { SelectorIvaComponent } from 'app/shared/components/selector-iva/selector-iva.component';
import { MontoIvaComponent } from 'app/shared/components/monto-iva/monto-iva.component';
import { ModoIva, factorIvaDeKpis, seriesVentasEnModo } from 'app/shared/utils/iva';
import { Component, OnInit, OnDestroy } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';

import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

// 🔹 Highcharts
import * as Highcharts from 'highcharts';
import { HighchartsChartModule } from 'highcharts-angular';
import Exporting from 'highcharts/modules/exporting';

// 🔹 Inicializar Módulos de Highcharts
if (typeof Exporting === 'function') {
    Exporting(Highcharts);
}

// Configuración global de idioma para Highcharts en Español
const spanishLang: any = {
    contextButtonTitle: 'Menú contextual de la gráfica',
    decimalPoint: '.',
    downloadJPEG: 'Descargar imagen JPEG',
    downloadPDF: 'Descargar documento PDF',
    downloadPNG: 'Descargar imagen PNG',
    downloadSVG: 'Descargar imagen vectorial SVG',
    drillUpText: 'Regresar a {series.name}',
    loading: 'Cargando...',
    months: ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'],
    noData: 'Sin datos para mostrar',
    printChart: 'Imprimir gráfica',
    resetZoom: 'Reiniciar zoom',
    resetZoomTitle: 'Reiniciar zoom nivel 1:1',
    shortMonths: ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'],
    thousandsSep: ',',
    weekdays: ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'],
    viewFullscreen: 'Ver en pantalla completa',
    exitFullscreen: 'Salir de pantalla completa',
    viewData: 'Ver tabla de datos',
    hideData: 'Ocultar tabla de datos'
};

Highcharts.setOptions({ lang: spanishLang });

// 🔹 Angular Material
import { MatIconModule } from "@angular/material/icon";
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { MatInputModule } from '@angular/material/input';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatNativeDateModule } from '@angular/material/core';
import { MatButtonModule } from '@angular/material/button';
import { MatTooltipModule } from '@angular/material/tooltip'; // Importante para la barra
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatSnackBarModule, MatSnackBar } from '@angular/material/snack-bar';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';

// 🔹 Servicios y Librerías Externas
import { ReportVentasService } from '../report-ventas.service';
import { jsPDF } from 'jspdf';
import html2canvas from 'html2canvas';
import { CommonExcelExportService } from 'app/shared/utils/common-excel-export.service';
import { ChatIaService } from 'app/core/services/chat-ia.service';

// 🔹 Componentes Modal
import { DetalleEmpresaModalComponent } from './detalle-empresa-modal.component';
import { DetalleVentaModalComponent } from './detalle-venta-modal.component';

@Component({
    selector: 'app-reporte-ventas-dashboard',
    standalone: true,
    templateUrl: './dashboard.component.html',
    styleUrls: ['./dashboard.component.scss'],
    imports: [
        CommonModule,
        FormsModule,
        MatIconModule,
        HighchartsChartModule,
        MatFormFieldModule,
        MatSelectModule,
        MatInputModule,
        MatDatepickerModule,
        MatNativeDateModule,
        MatButtonModule,
        MatTooltipModule,
        MatDialogModule,
        MatSnackBarModule,
        MatSlideToggleModule, SelectorIvaComponent, MontoIvaComponent, EtiquetaIvaComponent]
})
export class ReportVentasDashboardComponent implements OnInit, OnDestroy {

    // 🔹 Highcharts
    public Highcharts: typeof Highcharts = Highcharts;
    public chartOptions: Highcharts.Options = {
        title: { text: '' },
        series: [{ type: 'column', data: [] }]
    };
    public updateFlag: boolean = false;

    // 🎯 NUEVO: Modo Concurso
    public modoConcurso: boolean = false;
    private lastResponse: any = null;

    // 💲 Con o sin IVA (sp_CRM_DashboardVentas: TotalVentas, VentaPromedio, ventas por mes, clientes, vendedores y
    // marcas vienen CON IVA (CNETO + CIMPUESTO1); «UtilidadBruta» y los productos vienen SIN IVA (CNETO)).
    public modoIva: ModoIva = 'con';

    /** «con IVA» / «sin IVA» según el selector, para títulos, ejes y leyendas de las gráficas. */
    get etiquetaIva(): string {
        return this.modoIva === 'con' ? 'con IVA' : 'sin IVA';
    }

    /** IVA real del periodo: Ventas con IVA ÷ ventas sin IVA (de los KPIs del procedimiento). Si no hay datos, 16%. */
    get factorIva(): number {
        return factorIvaDeKpis(this.lastResponse?.kpis);
    }

    get ventasPar(): { sin: number; con: number } {
        return { sin: this.kpis.utilidadBruta || 0, con: this.kpis.totalVentas || 0 };
    }

    get promedioPar(): { sin: number; con: number } {
        const facturas = this.kpis.totalFacturas || 0;
        return { sin: facturas > 0 ? (this.kpis.utilidadBruta || 0) / facturas : 0, con: this.kpis.ventaPromedio || 0 };
    }

    get ivaDelPeriodo(): number {
        return (this.kpis.totalVentas || 0) - (this.kpis.utilidadBruta || 0);
    }

    /**
     * Copia de la respuesta con las series de las gráficas en la base elegida. Lo que ya viene en esa base se deja igual;
     * lo demás se convierte con el IVA real del periodo. La sección de metas NO usa esto (las metas son sin IVA).
     */
    paraGraficas(resp: any): any {
        return seriesVentasEnModo(resp, this.modoIva, this.factorIva);
    }

    /**
     * «Todas las sucursales» + consolidado: desglose por sucursal y empresa armado con el detalle de partidas, para que
     * cuadre con las tarjetas (el del API sumaba el total de cada factura y dejaba fuera CIAT/Tablero).
     * El avance contra meta va SIEMPRE sin IVA (las metas son sin IVA); el Market Share sigue al selector de IVA.
     */
    private aplicarConsolidado(): void {
        const resp = this.lastResponse;
        if (!resp || this.esMoral !== '3' || this.sucursal !== 'TODAS') return;
        const filas = desgloseVentasPorSucursal(resp.detalle);
        if (!filas.length) return;

        const f = this.factorIva;
        const enModo = (sin: number) => (this.modoIva === 'con' ? sin * f : sin);
        const metas = new Map<string, number>((resp.desglosePorSucursal || []).map((d: any) => [d.sucursal, d.metaAnualSucursal || 0]));

        this.desglosePorSucursal = filas.map((r) => ({
            sucursal: r.sucursal,
            ventaFisica: enModo(r.fisicaSin),
            ventaMoral: enModo(r.moralSin),
            totalVenta: enModo(r.fisicaSin + r.moralSin),
            totalVentaSinIva: r.fisicaSin + r.moralSin,
            metaAnualSucursal: metas.get(r.sucursal) || 0
        }));

        // 📊 Avance contra la meta global. La meta es SIN IVA: el porcentaje se calcula siempre sin IVA (exacto); en «Con IVA»
        // las cantidades de venta y de meta se muestran en esa base (la meta escalada con el IVA real del periodo, para que
        // ambas queden en la misma base y el avance sea el mismo).
        const k = this.modoIva === 'con' ? f : 1;
        const metaSin = this.desglosePorSucursal.reduce((acc, curr) => acc + (curr.metaAnualSucursal || 0), 0);
        const ventaSin = this.desglosePorSucursal.reduce((acc, curr) => acc + (curr.totalVentaSinIva || 0), 0);
        this.totalMetaGlobal = metaSin * k;
        this.totalVentasGlobal = ventaSin * k;
        this.porcentajeMetaGlobal = metaSin > 0 ? (ventaSin / metaSin) * 100 : 0;

        const paletaColores = [
            { class: 'bg-blue-600', hex: '#2563eb' },
            { class: 'bg-emerald-600', hex: '#10b981' },
            { class: 'bg-amber-600', hex: '#f59e0b' },
            { class: 'bg-rose-600', hex: '#e11d48' },
            { class: 'bg-violet-600', hex: '#7c3aed' },
            { class: 'bg-cyan-600', hex: '#0891b2' },
            { class: 'bg-orange-600', hex: '#ea580c' },
            { class: 'bg-pink-600', hex: '#db2777' }
        ];

        this.segmentosSucursales = this.desglosePorSucursal
            .filter((s) => s.totalVentaSinIva > 0)
            .map((s, idx) => {
                const colorInfo = paletaColores[idx % paletaColores.length];
                const totalVendidoSucursal = s.totalVentaSinIva;
                return {
                    nombre: s.sucursal,
                    totalVendido: totalVendidoSucursal * k,
                    metaAnualSucursal: (s.metaAnualSucursal || 0) * k,
                    anchoPorcentaje: metaSin > 0 ? (totalVendidoSucursal / metaSin) * 100 : 0,
                    participacion: ventaSin > 0 ? (totalVendidoSucursal / ventaSin) * 100 : 0,
                    colorClass: colorInfo.class,
                    hexColor: colorInfo.hex
                };
            });

        this.graficarDesgloseConsolidado(this.segmentosSucursales);

        // 📊 Market Share física vs moral, en la base del selector (suma = «Ventas Totales» de ese modo)
        this.totalVentasFisica = this.desglosePorSucursal.reduce((acc, curr) => acc + (curr.ventaFisica || 0), 0);
        this.totalVentasMoral = this.desglosePorSucursal.reduce((acc, curr) => acc + (curr.ventaMoral || 0), 0);
        const granTotalVentas = this.totalVentasFisica + this.totalVentasMoral;
        this.porcentajeFisica = granTotalVentas > 0 ? (this.totalVentasFisica / granTotalVentas) * 100 : 0;
        this.porcentajeMoral = granTotalVentas > 0 ? (this.totalVentasMoral / granTotalVentas) * 100 : 0;

        this.graficarComparativaFisicaVsMoral();
    }

    /**
     * «Progreso Meta Anual» de una sucursal. La meta es SIN IVA: el porcentaje y el ancho de las barras se calculan siempre
     * sin IVA (exacto, con UtilidadBruta); en «Con IVA» las cantidades (venta, meta y vendedores) se muestran en esa base,
     * con la meta escalada por el IVA real del periodo, para que venta y meta estén en la misma base.
     */
    private calcularProgresoMeta(resp: any): void {
        if (!resp) return;
        const f = this.factorIva;
        const k = this.modoIva === 'con' ? f : 1;

        const metaSin = resp.metaAnual || 0;
        let ventaSin = resp.ventasAnual || resp.kpis?.totalVentas || 0;
        if (this.sucursal && this.sucursal !== 'TODAS') {
            // la venta sin IVA exacta del procedimiento (UtilidadBruta = CNETO)
            ventaSin = resp.kpis?.utilidadBruta ?? ventaSin / f;
        }

        this.metaAnual = metaSin * k;
        this.ventasAnual = ventaSin * k;
        this.porcentajeMetaAnual = metaSin > 0 ? (ventaSin / metaSin) * 100 : 0;

        this.segmentosAgentes = [];
        if (!Array.isArray(resp.topVendedores)) return;

        const coloresAgentes = [
            'bg-blue-500', 'bg-indigo-500', 'bg-purple-500', 'bg-pink-500',
            'bg-rose-500', 'bg-orange-500', 'bg-amber-500', 'bg-yellow-500',
            'bg-lime-500', 'bg-green-500', 'bg-emerald-500', 'bg-teal-500'
        ];
        const mesesNombres = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

        resp.topVendedores.forEach((vendedor: any, index: number) => {
            if (!(vendedor.totalVendido > 0)) return;
            // topVendedores viene CON IVA → sin IVA con el IVA real del periodo
            const totalSin = (vendedor.totalVendido || 0) / f;
            const partes = vendedor.vendedor.trim().split(/\s+/);
            const nombreCorto = partes.length > 1 ? `${partes[0]} ${partes[1]}` : partes[0];

            const ventasMensualesMap = new Map<number, number>();
            if (Array.isArray(resp.detalle)) {
                resp.detalle.forEach((d: any) => {
                    if (d.vendedor === vendedor.vendedor) {
                        const mesIndex = new Date(d.fecha).getMonth();
                        // netoMovimiento ya viene sin IVA (CNETO)
                        ventasMensualesMap.set(mesIndex, (ventasMensualesMap.get(mesIndex) || 0) + (d.netoMovimiento || 0));
                    }
                });
            }

            this.segmentosAgentes.push({
                nombreCorto,
                nombreCompleto: vendedor.vendedor,
                totalVendido: totalSin * k,
                anchoPorcentaje: metaSin > 0 ? (totalSin / metaSin) * 100 : 0,
                porcentajeParticipacion: ventaSin > 0 ? (totalSin / ventaSin) * 100 : 0,
                colorClass: coloresAgentes[index % coloresAgentes.length],
                ventasMensuales: Array.from(ventasMensualesMap.entries())
                    .map(([mesIndex, total]) => ({ mesNombre: mesesNombres[mesIndex], mesNumero: mesIndex, total: (total || 0) * k }))
                    .sort((a, b) => a.mesNumero - b.mesNumero)
            });
        });
    }

    cambiarModoIva(modo: ModoIva): void {
        this.modoIva = modo;
        if (!this.lastResponse) return;
        setTimeout(() => {
            const datos = this.paraGraficas(this.lastResponse);
            this.datosClasificacionOriginal = datos.ventasPorClasificacion || [];
            this.mapearGraficas(datos);
            this.generarGraficaMarcas();
            this.generarGraficaLineas(this.marcaSeleccionada || undefined);
            this.graficaTopClientesMonto();
            this.aplicarConsolidado();
        }, 50);
        this.calcularProgresoMeta(this.lastResponse);
    }

    toggleModoConcurso(): void {
        if (this.lastResponse) {
            this.mapearKPIs(this.lastResponse);
            
            setTimeout(() => {
                this.mapearGraficas(this.paraGraficas(this.lastResponse));
                this.generarGraficaMarcas();
                this.generarGraficaLineas(this.marcaSeleccionada || undefined);
                this.graficaTopClientesMonto();

                this.aplicarConsolidado();
            }, 50);
        }
    }

    // 🔹 Filtros
    public esMoral: string = '1';
    public sucursal: string = 'PACHUCA';
    public fechaInicio: Date = new Date(new Date().getFullYear(), 0, 1); // 1 de Enero
    public fechaFin: Date = new Date();

    public sucursales = [
        { value: 'TODAS', label: 'Todas' },
        { value: 'PACHUCA', label: 'Pachuca' },
        { value: 'Puebla', label: 'Puebla' },
        { value: 'Queretaro', label: 'Querétaro' }
    ];
    public sucursalesDisponibles: any[] = [];

    // 🔹 KPIs (alineados al JSON)
    kpis = {
        totalVentas: 0,
        totalFacturas: 0,
        totalClientes: 0,
        ventaPromedio: 0,
        utilidadBruta: 0
    };

    // 🎯 NUEVO: Variables para Metas Globales de la Sucursal (Barra Segmentada por Agentes)
    public metaAnual: number = 0;
    public ventasAnual: number = 0;
    public porcentajeMetaAnual: number = 0;
    public segmentosAgentes: any[] = []; // Array que dibujará la barra multicolor

    // 🎯 NUEVO: Variable para la tabla de desglose Física/Moral
    public desglosePorSucursal: any[] = [];
    public totalMetaGlobal: number = 0;
    public totalVentasGlobal: number = 0;
    public porcentajeMetaGlobal: number = 0;
    public segmentosSucursales: any[] = [];

    // 🎯 NUEVO: Variables para Comparativa Física vs Moral
    public totalVentasFisica: number = 0;
    public totalVentasMoral: number = 0;
    public porcentajeFisica: number = 0;
    public porcentajeMoral: number = 0;

    // 🔹 Drilldown
    detalleVentas: any[] = [];
    private datosClasificacionOriginal: any[] = [];
    public detalleVentasOriginal: any[] = [];
    public marcaSeleccionada: string | null = null;

    public isLoadingIA = false; // Bandera para mostrar spinner en el botón de IA

    /** Folio de una factura de Pedidos que hay que abrir en cuanto llegue el reporte (viene en la URL). */
    private folioPorAbrir: string | null = null;

    constructor(
        private reportVentasService: ReportVentasService,
        private router: Router,
        private route: ActivatedRoute,
        private dialog: MatDialog,
        private snackBar: MatSnackBar,
        private _excelService: CommonExcelExportService,
        private _chatIaService: ChatIaService
    ) { }

    getPorcentaje(valor: number, baseTotal?: number): string {
        const base = baseTotal || this.kpis.totalVentas;
        if (!base || base === 0) return '0%';
        return ((valor / base) * 100).toFixed(1) + '%';
    }


    ngOnInit(): void {
        this.verificarRoles();
        this.prepararBusquedaDeFactura();
        this.consultar();
    }

    /**
     * Llegada desde el folio de una factura en Pedidos (?folio=…&fecha=…): se busca en todas las sucursales y en ambas
     * empresas, unos días alrededor de la fecha de la factura. Quien solo ve su sucursal la conserva.
     */
    private prepararBusquedaDeFactura(): void {
        const params = this.route.snapshot?.queryParamMap;
        const folio = (params?.get('folio') || '').trim();
        if (!folio) return;

        this.folioPorAbrir = folio;
        this.esMoral = '3';
        if (this.sucursalesDisponibles.some((s) => s.value === 'TODAS')) {
            this.sucursal = 'TODAS';
        }
        const rango = rangoAlrededorDe(params?.get('fecha'));
        if (rango) {
            this.fechaInicio = rango.inicio;
            this.fechaFin = rango.fin;
        }
    }

    /** Abre el detalle de la factura pedida en la URL, o dice con claridad dónde buscó si no la encuentra. */
    private abrirFolioPendiente(): void {
        const folio = this.folioPorAbrir;
        if (!folio) return;
        this.folioPorAbrir = null;

        const fila = encontrarFilaPorFolio(this.detalleVentas, folio);
        if (fila) {
            this.abrirDetalleVenta(fila);
            return;
        }

        const dia = (d: Date) =>
            `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
        const sucursal = this.sucursales.find((s) => s.value === this.sucursal)?.label ?? this.sucursal;
        this.snackBar.open(
            `No encontré la factura «${folio}» entre el ${dia(new Date(this.fechaInicio))} y el ${dia(new Date(this.fechaFin))} ` +
            `(sucursal: ${sucursal}, ambas empresas). Revisa el folio o ajusta el rango y la sucursal.`,
            'Cerrar',
            { duration: 10000 }
        );
    }

    ngOnDestroy(): void {
        this._chatIaService.clearContext();
    }

    verificarRoles(): void {
        const userStr = localStorage.getItem('userInformation');
        if (userStr) {
            const userData = JSON.parse(userStr);
            const roles = userData.roles || [];
            const esAdmin = roles.some((r: string) => r && (['admin', 'pruebas'].includes(r.toLowerCase()) || r.toLowerCase().includes('queretaro')));

            if (esAdmin) {
                this.sucursalesDisponibles = [...this.sucursales];
            } else {
                const nombreUnidad = userData.usuario?.unidadNegocio?.nombre;
                if (nombreUnidad) {
                    let unidadNormalizada = nombreUnidad.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
                    if (unidadNormalizada === 'hidalgo') {
                        unidadNormalizada = 'pachuca';
                    }
                    this.sucursalesDisponibles = this.sucursales.filter(s =>
                        s.label.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "") === unidadNormalizada
                    );
                    if (this.sucursalesDisponibles.length > 0) {
                        this.sucursal = this.sucursalesDisponibles[0].value;
                    } else {
                        this.sucursalesDisponibles = [...this.sucursales];
                    }
                } else {
                    this.sucursalesDisponibles = [...this.sucursales];
                }
            }
        } else {
            this.sucursalesDisponibles = [...this.sucursales];
        }
    }

    /**
     * Integración con la Inteligencia Artificial (Gemini)
     * Consume el endpoint que genera un PDF analítico sobre el rango de fechas.
     */
    public generarReporteIA(): void {
        if (!this.fechaInicio || !this.fechaFin) {
            this.snackBar.open('Debes seleccionar un rango de fechas válido.', 'Cerrar', { duration: 3000 });
            return;
        }

        this.isLoadingIA = true;
        this.snackBar.open('✨ Gemini está analizando los datos, esto puede tardar varios segundos...', 'Cerrar', { 
            duration: 8000, 
            panelClass: ['bg-indigo-600', 'text-white', 'font-bold'] 
        });

        this.reportVentasService.generarReporteIA(
            this.sucursal,
            this.fechaInicio,
            this.fechaFin,
            this.esMoral
        ).subscribe({
            next: (blob: Blob) => {
                this.isLoadingIA = false;
                
                // Disparar descarga del Binario (PDF)
                const url = window.URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = 'Reporte_IA_JR.pdf';
                document.body.appendChild(a);
                a.click();
                
                window.URL.revokeObjectURL(url);
                document.body.removeChild(a);

                this.snackBar.open('✅ Reporte IA generado con éxito.', 'OK', { 
                    duration: 4000,
                    panelClass: ['bg-emerald-600', 'text-white', 'font-bold']
                });
            },
            error: (err) => {
                this.isLoadingIA = false;
                console.error('Error IA:', err);
                this.snackBar.open('❌ Hubo un error al conectar con el consultor IA.', 'Cerrar', { 
                    duration: 5000, 
                    panelClass: ['bg-rose-600', 'text-white', 'font-bold'] 
                });
            }
        });
    }

    // 🔹 Consulta principal
    consultar(): void {
        this.reportVentasService
            .getDashboardVentas(
                this.sucursal,
                new Date(this.fechaInicio),
                new Date(this.fechaFin),
                this.esMoral
            )
            .subscribe({
                next: (resp) => {
                    if (!resp || !resp.detalle || resp.detalle.length === 0) {
                        this.resetDashboard();
                        this.abrirFolioPendiente();
                        return;
                    }

                    this.lastResponse = resp;

                    // 1. Mapeo de datos (Esto no interactúa con el DOM, va directo)
                    this.mapearKPIs(resp);
                    this.detalleVentasOriginal = resp.detalle || [];

                    // 🛡️ Quitar duplicados por documentoId SOLO para la tabla
                    const mapUnique = new Map();
                    resp.detalle.forEach((d: any) => {
                        if (!mapUnique.has(d.documentoId)) {
                            mapUnique.set(d.documentoId, d);
                        }
                    });
                    this.detalleVentas = Array.from(mapUnique.values());
                    this.abrirFolioPendiente();

                    this.desglosePorSucursal = resp.desglosePorSucursal || [];

                    // 🛡️ Fallback: Si no hay desglose pero hay detalle, lo calculamos (usando Original)
                    if (this.desglosePorSucursal.length === 0 && Array.isArray(resp.detalle)) {
                        const map = new Map<string, number>();
                        resp.detalle.forEach((d: any) => {
                            const suc = d.sucursal || 'Sin Sucursal';
                            map.set(suc, (map.get(suc) || 0) + (d.netoMovimiento || 0));
                        });
                        this.desglosePorSucursal = Array.from(map).map(([sucursal, total]) => ({
                            sucursal,
                            totalVenta: total
                        }));
                    }

                    // 2 y 3. Progreso de la meta anual y barras por vendedor (en la base de IVA elegida)
                    this.calcularProgresoMeta(resp);

                    // 🎯 SOLUCIÓN AL ERROR #13: 
                    // Obligamos a Angular a esperar 200ms a que pinte los <div id="..."> antes de mandar a llamar a Highcharts
                    setTimeout(() => {
                        this.marcaSeleccionada = null; // 🎯 Resetear filtro al consultar
                        const datosGraficas = this.paraGraficas(resp);
                        this.datosClasificacionOriginal = datosGraficas.ventasPorClasificacion || [];
                        this.mapearGraficas(datosGraficas);
                        this.generarGraficaMarcas();
                        this.generarGraficaLineas();
                        this.graficaTopClientesMonto();


                        this.aplicarConsolidado();

                    }, 200);

                    // Registrar contexto para Rayito IA
                    setTimeout(() => this.actualizarContextoIa(resp), 300);

                },
                error: (err) => {
                    console.error('Error al consultar el dashboard:', err);
                    this.folioPorAbrir = null;
                    this.resetDashboard();
                }
            });
    }

    private actualizarContextoIa(resp: any): void {
        const datos = {
            modulo: 'Reporte de Ventas',
            filtros: {
                sucursal: this.sucursal,
                fechaInicio: this.fechaInicio,
                fechaFin: this.fechaFin,
                tipPersona: this.esMoral === '1' ? 'Física' : this.esMoral === '2' ? 'Moral' : 'Todas'
            },
            kpis: {
                totalVentas: this.kpis.totalVentas,
                totalFacturas: this.kpis.totalFacturas,
                totalClientes: this.kpis.totalClientes,
                ventaPromedio: this.kpis.ventaPromedio,
                utilidadBruta: this.kpis.utilidadBruta
            },
            metaAnual: this.metaAnual,
            ventasAnual: this.ventasAnual,
            porcentajeMetaAnual: this.porcentajeMetaAnual,
            topVendedores: (resp.topVendedores || []).map((v: any) => ({
                vendedor: v.vendedor,
                totalVendido: v.totalVendido,
                totalFacturas: v.totalFacturas
            })),
            topProductos: (resp.topProductos || []).slice(0, 10).map((p: any) => ({
                producto: p.producto,
                totalVendido: p.totalVendido,
                cantidadVendida: p.cantidadVendida
            })),
            desglosePorSucursal: this.desglosePorSucursal,
            ventasPorMes: (resp.ventasPorMes || []).filter((m: any) => m.periodo?.toLowerCase() === 'actual')
        };
        this._chatIaService.setContext('Reporte de Ventas', datos);
    }

    private resetDashboard(): void {
        this.kpis = {
            totalVentas: 0,
            totalFacturas: 0,
            totalClientes: 0,
            ventaPromedio: 0,
            utilidadBruta: 0
        };

        this.detalleVentas = [];
        this.marcaSeleccionada = null; // 🎯 Resetear filtro
        this.desglosePorSucursal = []; // 🎯 NUEVO: Limpiar la tabla de desglose
        this.metaAnual = 0;
        this.ventasAnual = 0;
        this.porcentajeMetaAnual = 0;
        this.segmentosAgentes = [];
        this.totalMetaGlobal = 0;
        this.totalVentasGlobal = 0;
        this.porcentajeMetaGlobal = 0;
        this.segmentosSucursales = [];

        this.totalVentasFisica = 0;
        this.totalVentasMoral = 0;
        this.porcentajeFisica = 0;
        this.porcentajeMoral = 0;
        
        const elFisicaMoral = document.getElementById('chartComparativoEmpresas');
        if (elFisicaMoral) elFisicaMoral.innerHTML = '';

        this.chartOptions = {
            title: { text: '' },
            series: [{ type: 'column', data: [] }]
        };

        this.updateFlag = true;

        ['chartComparativaMes', 'chartTopProductosPiezas', 'chartTopProductosMonto', 'chartTopVendedores', 'chartMarcas', 'chartLineas', 'chartTopMarcasDonut', 'chartTopLineasDonut']
            .forEach(id => {
                const el = document.getElementById(id);
                if (el) el.innerHTML = '';
            });
    }

    // =============================
    // 🔹 KPIs
    // =============================
    private mapearKPIs(data: any): void {
        if (!data.kpis) return;

        this.kpis.totalVentas = data.kpis.totalVentas ?? 0;
        this.kpis.totalFacturas = data.kpis.totalFacturas ?? 0;
        this.kpis.totalClientes = data.kpis.totalClientes ?? 0;
        this.kpis.ventaPromedio = data.kpis.ventaPromedio ?? 0;
        this.kpis.utilidadBruta = data.kpis.utilidadBruta ?? 0;
    }

    // =============================
    // 🔹 Graficas
    // =============================
    private mapearGraficas(data: any): void {

        if (Array.isArray(data.ventasPorMes) && data.ventasPorMes.length) {
            this.graficaVentasPorMes(data.ventasPorMes);
        }

        if (Array.isArray(data.topProductos) && data.topProductos.length) {
            this.graficaTopProductosMonto(data.topProductos);
            this.graficaTopProductosPiezas(data.topProductos);
        }

        if (Array.isArray(data.topVendedores) && data.topVendedores.length) {
            this.graficaTopVendedores(data.topVendedores);
        }

        if (Array.isArray(data.ventasPorClasificacion)) {
            this.graficaTopMarcasDonut(data.ventasPorClasificacion);
            this.graficaTopLineasDonut(data.ventasPorClasificacion);
        }
    }

    private graficaVentasPorMes(data: any[]): void {
        const mesesNombres = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
        const self = this;

        setTimeout(() => {
            const lineaTiempo = data
                .filter(d => d.periodo.toLowerCase() === 'actual')
                .map(d => ({ anio: d.anio, mes: d.mes }))
                .sort((a, b) => (a.anio - b.anio) || (a.mes - b.mes));

            const categorias = lineaTiempo.map(p => `${mesesNombres[p.mes - 1]} ${p.anio.toString().slice(-2)}`);

            const serieActual = lineaTiempo.map(p => {
                const item = data.find(d => d.anio === p.anio && d.mes === p.mes && d.periodo.toLowerCase() === 'actual');
                return item ? item.totalMes : 0;
            });

            const serieAnterior = lineaTiempo.map(p => {
                const item = data.find(d => d.anio === p.anio && d.mes === p.mes && d.periodo.toLowerCase() === 'anterior');
                return item ? item.totalMes : 0;
            });

            const container = document.getElementById('chartComparativaMes');
            if (container) {
                (Highcharts as any).chart(container, {
                    chart: { type: 'column', backgroundColor: 'transparent' },
                    title: { text: '' },
                    xAxis: { categories: categorias, crosshair: true },
                    yAxis: {
                        min: 0,
                        title: { text: `Monto ($) (${this.etiquetaIva})` },
                        labels: { format: '${value:,.0f}' }
                    },
                    plotOptions: {
                        column: {
                            grouping: true,
                            pointPadding: 0.1,
                            groupPadding: 0.2,
                            borderWidth: 0,
                            borderRadius: 3
                        }
                    },
                    tooltip: {
                        shared: true,
                        useHTML: true,
                        formatter: function (this: any) {
                            const anterior = this.points[0]?.y || 0;
                            const actual = this.points[1]?.y || 0;

                            let crecimientoHtml = '';
                            if (anterior > 0) {
                                const porcentaje = ((actual - anterior) / anterior) * 100;
                                const color = porcentaje >= 0 ? '#10b981' : '#ef4444';
                                const icono = porcentaje >= 0 ? '▲' : '▼';

                                crecimientoHtml = `
                                <div style="margin-top: 5px; padding-top: 5px; border-top: 1px solid #EEE;">
                                    <span style="color: ${color}; font-weight: bold;">
                                        Crecimiento: ${icono} ${porcentaje.toFixed(2)}%
                                    </span>
                                </div>`;
                            } else if (actual > 0) {
                                crecimientoHtml = `
                                <div style="margin-top: 5px; padding-top: 5px; border-top: 1px solid #EEE;">
                                    <span style="color: #10b981; font-weight: bold;">Crecimiento: N/A (Nuevo)</span>
                                </div>`;
                            }

                            let s = `<span style="font-size: 10px; font-weight: bold;">${this.x}</span><br/>`;
                            this.points.forEach((point: any) => {
                                const valor = self.modoConcurso ? self.getPorcentaje(point.y) : `$${point.y.toLocaleString()}`;
                                s += `<span style="color:${point.color}">\u25CF</span> ${point.series.name}: <b>${valor}</b><br/>`;
                            });

                            return s + crecimientoHtml;
                        }
                    },
                    series: [
                        { name: `Año Anterior (${this.etiquetaIva})`, color: '#94a3b8', data: serieAnterior },
                        { name: `Año Actual (${this.etiquetaIva})`, color: '#3b82f6', data: serieActual }
                    ],
                    credits: { enabled: false }
                });
            }
        }, 200);
    }

    // 📊 1. Gráfica Top Productos (SOLO PIEZAS / UNIDADES)
    private graficaTopProductosPiezas(data: any[]): void {
        const isDark = document.body.classList.contains('dark') || document.documentElement.classList.contains('dark');
        const textColor = isDark ? '#F1F5F9' : '#1E293B';
        const tooltipBg = isDark ? '#0F172A' : '#FFFFFF';
        const borderColor = isDark ? '#334155' : '#E2E8F0';

        const container = document.getElementById('chartTopProductosPiezas');
        if (!container) return;

        Highcharts.chart(container, { // 👈 Usamos el elemento directamente
            chart: {
                type: 'pie',
                backgroundColor: 'transparent'
            },
            title: {
                text: 'Top Productos (Unidades)',
                align: 'center',
                verticalAlign: 'middle',
                y: 10,
                style: {
                    fontSize: '15px',
                    fontWeight: '600',
                    color: textColor
                }
            },
            tooltip: {
                useHTML: true,
                backgroundColor: 'transparent',
                borderWidth: 0,
                shadow: false,
                padding: 0,
                formatter: function (this: any) {
                    return `
                    <div style="
                        background-color: ${tooltipBg}; 
                        color: ${textColor}; 
                        border: 1px solid ${borderColor}; 
                        border-radius: 8px; 
                        box-shadow: 0 10px 15px -3px rgba(0,0,0,0.2), 0 4px 6px -2px rgba(0,0,0,0.1); 
                        padding: 12px; 
                        min-width: 180px; 
                        font-family: inherit;
                        opacity: 1 !important;
                    ">
                        <div style="font-size: 14px; font-weight: 700; border-bottom: 1px solid ${borderColor}; padding-bottom: 8px; margin-bottom: 8px; line-height: 1.3;">
                            ${this.point.name}
                        </div>
                        
                        <div style="display: flex; justify-content: space-between; align-items: center; font-size: 13px;">
                            <span style="color: #64748b;">Unidades vendidas:</span>
                            <span style="font-weight: 800; color: #3b82f6; font-size: 15px;">${this.point.y.toLocaleString()}</span>
                        </div>
                    </div>
                `;
                }
            },
            credits: { enabled: false },
            plotOptions: {
                pie: {
                    innerSize: '65%',
                    borderWidth: isDark ? 2 : 1,
                    borderColor: isDark ? '#0F172A' : '#FFFFFF',
                    dataLabels: {
                        enabled: true,
                        useHTML: true,
                        formatter: function (this: any) {
                            let nombreCorto = this.point.name;
                            if (nombreCorto.length > 15) {
                                nombreCorto = nombreCorto.substring(0, 15) + '...';
                            }

                            return `
                            <div style="text-align:center; color: ${textColor}; line-height: 1.4;">
                                <b title="${this.point.name}" style="font-size: 12px;">${nombreCorto}</b><br>
                                <span style="opacity:.7; font-size: 11px;">${this.point.percentage.toFixed(1)}%</span><br>
                                <span style="color:#3b82f6; font-weight: bold; font-size: 12px;">${this.point.y.toLocaleString()} pz</span>
                            </div>
                        `;
                        },
                        style: { fontWeight: '500', textOutline: 'none' }
                    },
                    states: { hover: { brightness: 0.05 } }
                }
            },
            series: [{
                name: 'Unidades',
                type: 'pie',
                data: data.map(x => ({
                    name: x.producto,
                    y: x.cantidadVendida // 👈 El pastel se divide por cantidad de piezas
                })),
                point: {
                    events: {
                        click: (e: any) => {
                            const producto = e.point.name;
                            const sucursal = this.sucursal;
                            this.router.navigate(['/reports/report-venta-product'], { queryParams: { producto, sucursal } });
                        }
                    }
                }
            } as any]
        });

    }

    // 📊 2. Gráfica Top Productos (SOLO MONTO / DINERO)
    private graficaTopProductosMonto(data: any[]): void {
        const isDark = document.body.classList.contains('dark') || document.documentElement.classList.contains('dark');
        const textColor = isDark ? '#F1F5F9' : '#1E293B';
        const tooltipBg = isDark ? '#0F172A' : '#FFFFFF';
        const borderColor = isDark ? '#334155' : '#E2E8F0';
        const self = this;

        const container = document.getElementById('chartTopProductosMonto');
        if (!container) return;

        Highcharts.chart(container, { // 👈 Asegúrate de tener este ID en tu HTML
            chart: {
                type: 'pie',
                backgroundColor: 'transparent'
            },
            title: {
                text: 'Top Productos (Ingresos)',
                align: 'center',
                verticalAlign: 'middle',
                y: 10,
                style: {
                    fontSize: '15px',
                    fontWeight: '600',
                    color: textColor
                }
            },
            tooltip: {
                useHTML: true,
                backgroundColor: 'transparent',
                borderWidth: 0,
                shadow: false,
                padding: 0,
                formatter: function (this: any) {
                    const totalMoneda = self.modoConcurso ? self.getPorcentaje(this.y) : new Intl.NumberFormat('es-MX', {
                        style: 'currency', currency: 'MXN'
                    }).format(this.point.y); // Usamos 'y' porque ahora 'y' es el dinero

                    return `
                    <div style="
                        background-color: ${tooltipBg}; 
                        color: ${textColor}; 
                        border: 1px solid ${borderColor}; 
                        border-radius: 8px; 
                        box-shadow: 0 10px 15px -3px rgba(0,0,0,0.2), 0 4px 6px -2px rgba(0,0,0,0.1); 
                        padding: 12px; 
                        min-width: 180px; 
                        font-family: inherit;
                        opacity: 1 !important;
                    ">
                        <div style="font-size: 14px; font-weight: 700; border-bottom: 1px solid ${borderColor}; padding-bottom: 8px; margin-bottom: 8px; line-height: 1.3;">
                            ${this.point.name}
                        </div>
                        
                        <div style="display: flex; justify-content: space-between; align-items: center;">
                            <span style="color: #64748b; font-size: 13px;">Total generado:</span>
                            <span style="color: #10b981; font-weight: 800; font-size: 15px;">${totalMoneda}</span>
                        </div>
                    </div>
                `;
                }
            },
            credits: { enabled: false },
            plotOptions: {
                pie: {
                    innerSize: '65%',
                    borderWidth: isDark ? 2 : 1,
                    borderColor: isDark ? '#0F172A' : '#FFFFFF',
                    dataLabels: {
                        enabled: true,
                        useHTML: true,
                        formatter: function (this: any) {
                            const totalMoneda = self.modoConcurso ? self.getPorcentaje(this.y) : new Intl.NumberFormat('es-MX', {
                                style: 'currency', currency: 'MXN'
                            }).format(this.point.y);

                            let nombreCorto = this.point.name;
                            if (nombreCorto.length > 15) {
                                nombreCorto = nombreCorto.substring(0, 15) + '...';
                            }

                            return `
                            <div style="text-align:center; color: ${textColor}; line-height: 1.4;">
                                <b title="${this.point.name}" style="font-size: 12px;">${nombreCorto}</b><br>
                                <span style="opacity:.7; font-size: 11px;">${this.point.percentage.toFixed(1)}%</span><br>
                                <span style="color:#10b981; font-weight: bold; font-size: 12px;">${totalMoneda}</span>
                            </div>
                        `;
                        },
                        style: { fontWeight: '500', textOutline: 'none' }
                    },
                    states: { hover: { brightness: 0.05 } }
                }
            },
            series: [{
                name: `Ingresos (${this.etiquetaIva})`,
                type: 'pie',
                data: data.map(x => ({
                    name: x.producto,
                    y: x.totalVendido // 👈 El pastel se divide por el dinero generado
                })),
                point: {
                    events: {
                        click: (e: any) => {
                            const producto = e.point.name;
                            const sucursal = this.sucursal;
                            this.router.navigate(['/reports/report-venta-product'], { queryParams: { producto, sucursal } });
                        }
                    }
                }
            } as any]
        });

    }

    private graficaTopVendedores(data: any[]): void {
        const isDark = document.body.classList.contains('dark') || document.documentElement.classList.contains('dark');
        const textColor = isDark ? '#FFFFFF' : '#333333';
        const tooltipBg = isDark ? '#0F172A' : '#FFFFFF';
        const tooltipBorder = isDark ? '#1E293B' : '#E2E8F0';
        const self = this;

        const container = document.getElementById('chartTopVendedores');
        if (!container) return;

        Highcharts.chart(container, {
            chart: {
                type: 'pie',
                backgroundColor: 'transparent'
            },
            title: {
                text: 'Ventas por Vendedor',
                align: 'center',
                verticalAlign: 'middle',
                y: 10,
                style: {
                    fontSize: '14px',
                    fontWeight: '600',
                    color: textColor
                }
            },
            tooltip: {
                backgroundColor: tooltipBg,
                borderColor: tooltipBorder,
                borderWidth: 1,
                style: {
                    color: textColor
                },
                formatter: function (this: any) {
                    const val = self.modoConcurso ? self.getPorcentaje(this.point.y) : `$${this.point.y.toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2})}`;
                    return `<span style="color:${textColor}">Monto: <b>${val}</b></span><br>` +
                           `<span style="color:${textColor}">Participación: <b>${this.point.percentage.toFixed(1)}%</b></span>`;
                }
            },
            credits: { enabled: false },
            plotOptions: {
                pie: {
                    innerSize: '65%',
                    borderWidth: isDark ? 2 : 1,
                    borderColor: isDark ? '#1E293B' : '#FFFFFF',
                    dataLabels: {
                        enabled: true,
                        formatter: function (this: any) {
                            const val = self.modoConcurso ? self.getPorcentaje(this.point.y) : `$${this.point.y.toLocaleString('en-US', {minimumFractionDigits: 0, maximumFractionDigits: 0})}`;
                            return `<span style="color:${textColor}; font-weight: bold;">${this.point.name} (${this.point.percentage.toFixed(0)}%)</span><br>` +
                                   `<span style="opacity:.6; color:${textColor}">${val}</span>`;
                        },
                        connectorColor: isDark ? 'rgba(255,255,255,0.3)' : 'rgba(0,0,0,0.2)',
                        connectorPadding: 5,
                        distance: 20,
                        style: {
                            fontSize: '11px',
                            textOutline: 'none'
                        }
                    },
                    states: {
                        hover: {
                            brightness: 0.05
                        }
                    }
                }
            },
            series: [{
                name: `Ventas (${this.etiquetaIva})`,
                type: 'pie',
                data: data.map(x => ({
                    name: x.vendedor,
                    y: x.totalVendido
                })),
                point: {
                    events: {
                        click: (e: any) => {
                            const vendedor = e.point.name;
                            const sucursal = this.sucursal;
                            this.router.navigate(['/reports/report-ventas-agente'], { queryParams: { vendedor, sucursal } });
                        }
                    }
                }
            }]
        });

    }

    exportarPDF(): void {
        const element = document.getElementById('pdf-content');
        if (!element) {
            console.error('No se encontró el contenido a exportar');
            return;
        }

        html2canvas(element, {
            scale: 2,
            useCORS: true,
            scrollY: -window.scrollY
        }).then(canvas => {

            const imgData = canvas.toDataURL('image/png');
            const pdf = new jsPDF('p', 'pt', 'a4');

            const pdfWidth = pdf.internal.pageSize.getWidth();
            const pdfHeight = (canvas.height * pdfWidth) / canvas.width;

            pdf.addImage(
                imgData,
                'PNG',
                0,
                0,
                pdfWidth,
                pdfHeight
            );

            pdf.save(`reporte-ventas-${new Date().getTime()}.pdf`);
        });
    }

    exportarCsvDetalle(): void {
        if (!this.detalleVentas || this.detalleVentas.length === 0) return;

        const headers = ['Fecha', 'Sucursal', 'Folio', 'Cliente', 'Vendedor', 'Total'];

        const rows = this.detalleVentas.map(row => {
            const fechaParseada = new Date(row.fecha);
            const fechaVal = isNaN(fechaParseada.getTime()) ? row.fecha : fechaParseada;
            const total = row.totalDocumento !== undefined && row.totalDocumento !== null ? row.totalDocumento : 0;

            return [
                fechaVal,
                row.sucursal || '',
                row.folio || '',
                row.cliente || '',
                row.vendedor || '',
                total
            ];
        });

        try {
            this._excelService.exportTableToExcel('Detalle_Ventas', headers, rows);
        } catch (err) {
            console.error('Error al exportar a Excel:', err);
        }
    }

    private generarGraficaMarcas(): void {
        const dataMarcas = this.datosClasificacionOriginal.reduce((acc, curr) => {
            const existe = acc.find(x => x.name === curr.marca);
            if (existe) {
                existe.y += curr.totalVendido;
            } else {
                acc.push({ name: curr.marca, y: curr.totalVendido });
            }
            return acc;
        }, [] as any[]);

        const self = this;

        const container = document.getElementById('chartMarcas');
        if (!container) return;

        Highcharts.chart(container, {
            chart: {
                type: 'pie',
                backgroundColor: 'transparent'
            },
            title: {
                text: 'Ventas por Marca',
                style: { fontSize: '14px', fontWeight: 'bold' }
            },
            subtitle: {
                text: 'Haga clic para ver detalle por producto',
                style: { fontSize: '11px' }
            },
            tooltip: {
                formatter: function (this: any) {
                    const val = self.modoConcurso ? self.getPorcentaje(this.point.y) : `$${this.point.y.toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2})}`;
                    return `Venta: <b>${val}</b><br/>Participación: <b>${this.point.percentage.toFixed(1)}%</b>`;
                }
            },
            credits: { enabled: false },
            legend: { enabled: false },
            plotOptions: {
                pie: {
                    allowPointSelect: true,
                    cursor: 'pointer',
                    dataLabels: {
                        enabled: true,
                        format: '<b>{point.name}</b><br>{point.percentage:.1f} %',
                        distance: 20,
                        style: {
                            fontSize: '10px',
                            textOutline: 'none',
                            fontWeight: 'normal'
                        }
                    },
                    showInLegend: false,
                    point: {
                        events: {
                            click: function () {
                                const sucursal = self.sucursal;
                                const marca = this.name;
                                self.router.navigate(['/reports/report-venta-product'], { queryParams: { marca, sucursal } });
                            }
                        }
                    }
                }
            },
            series: [{
                name: `Marcas (${this.etiquetaIva})`,
                type: 'pie',
                innerSize: '60%',
                data: dataMarcas
            }]
        });
    }

    private generarGraficaLineas(marca?: string): void {
        const self = this;
        let filtrados = this.datosClasificacionOriginal;

        if (marca) {
            filtrados = this.datosClasificacionOriginal.filter(x => x.marca === marca);
        }

        const dataLineas = filtrados.reduce((acc, curr) => {
            const existe = acc.find(x => x.name === curr.linea);
            if (existe) {
                existe.y += curr.totalVendido;
            } else {
                acc.push({ name: curr.linea, y: curr.totalVendido });
            }
            return acc;
        }, [] as any[]);

        const container = document.getElementById('chartLineas');
        if (!container) return;

        Highcharts.chart(container, {
            chart: {
                type: 'pie',
                backgroundColor: 'transparent'
            },
            title: {
                text: marca ? `Líneas de ${marca}` : 'Todas las Líneas',
                style: { fontSize: '14px', fontWeight: 'bold' }
            },
            subtitle: {
                text: marca ? 'Participación por venta neta' : 'Seleccione una marca para filtrar',
                style: { fontSize: '11px' }
            },
            tooltip: {
                formatter: function (this: any) {
                    const val = self.modoConcurso ? self.getPorcentaje(this.point.y) : `$${this.point.y.toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2})}`;
                    return `Venta: <b>${val}</b><br/>Participación: <b>${this.point.percentage.toFixed(1)}%</b>`;
                }
            },
            credits: { enabled: false },
            legend: { enabled: false },
            plotOptions: {
                pie: {
                    allowPointSelect: true,
                    cursor: 'pointer',
                    point: {
                        events: {
                            click: (e: any) => {
                                const sucursal = this.sucursal;
                                const linea = e.point.name;
                                const marca = this.marcaSeleccionada;
                                this.router.navigate(['/reports/report-venta-product'], { 
                                    queryParams: { marca, linea, sucursal } 
                                });
                            }
                        }
                    },
                    dataLabels: {
                        enabled: true,
                        format: '<b>{point.name}</b><br>{point.percentage:.1f} %',
                        distance: 20,
                        style: {
                            fontSize: '10px',
                            textOutline: 'none',
                            fontWeight: 'normal'
                        }
                    },
                    showInLegend: false
                }
            },
            series: [{
                name: `Líneas (${this.etiquetaIva})`,
                type: 'pie',
                innerSize: '60%',
                data: dataLineas
            }]
        });
    }

    public resetFiltroMarca(): void {
        this.marcaSeleccionada = null;
        this.generarGraficaLineas();
    }

    private graficaTopMarcasDonut(clasificacion: any[]): void {
        const porMarca = clasificacion.reduce((acc, curr) => {
            acc[curr.marca] = (acc[curr.marca] || 0) + (curr.totalVendido || 0);
            return acc;
        }, {} as any);

        const data = Object.keys(porMarca)
            .map(key => ({ name: key, y: porMarca[key] }))
            .sort((a, b) => b.y - a.y)
            .slice(0, 5);

        this.crearMiniDonut('chartTopMarcasDonut', 'Top Marcas', data, '#10b981');
    }

    private graficaTopLineasDonut(clasificacion: any[], marca?: string): void {
        this.marcaSeleccionada = marca || null;
        let filtrados = clasificacion;
        if (marca) {
            filtrados = clasificacion.filter(x => x.marca === marca);
        }

        const porLinea = filtrados.reduce((acc, curr) => {
            acc[curr.linea] = (acc[curr.linea] || 0) + (curr.totalVendido || 0);
            return acc;
        }, {} as any);

        const data = Object.keys(porLinea)
            .map(key => ({ name: key, y: porLinea[key] }))
            .sort((a, b) => b.y - a.y)
            .slice(0, 5);

        const titulo = marca ? `Top Líneas (${marca})` : 'Top Líneas';
        this.crearMiniDonut('chartTopLineasDonut', titulo, data, '#8b5cf6');
    }
    // 📊 Gráficas Nuevas: Desglose por Sucursal y Cumplimiento de Meta
    private graficarDesgloseConsolidado(data: any[]): void {
        const isDark = document.body.classList.contains('dark') || document.documentElement.classList.contains('dark');
        const textColor = isDark ? '#F1F5F9' : '#1E293B';
        const self = this;

        if (!data || data.length === 0) return;

        // 1. Preparar data para Pastel (Participación) con colores sincronizados
        const pastelData = data.map(d => ({
            name: d.nombre || d.sucursal,
            y: d.totalVendido || d.totalVenta,
            color: d.hexColor // 👈 Color sincronizado desde el mapeo inicial
        }));

        const containerPastel = document.getElementById('chartDesglosePastel');
        if (containerPastel) {
            Highcharts.chart(containerPastel, {
                chart: { type: 'pie', backgroundColor: 'transparent' },
                title: { text: '' },
                tooltip: {
                    formatter: function (this: any) {
                        const val = self.modoConcurso ? self.getPorcentaje(this.point.y) : `$${this.point.y.toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2})}`;
                        return `Venta: <b>${val}</b><br>Participación: <b>${this.point.percentage.toFixed(1)}%</b>`;
                    }
                },
                plotOptions: {
                    pie: {
                        innerSize: '50%',
                        cursor: 'pointer',
                        dataLabels: {
                            enabled: true,
                            format: '<b>{point.name}</b><br>{point.percentage:.1f}%',
                            style: { textOutline: 'none', color: textColor, fontWeight: 'normal' }
                        }
                    }
                },
                series: [{ name: `Sucursal (${self.etiquetaIva})`, type: 'pie', data: pastelData } as any],
                credits: { enabled: false }
            });
        }

        // 2. Preparar data para Barras de Cumplimiento (Meta vs Ventas por Sucursal)
        const containerBarras = document.getElementById('chartDesgloseBarras');
        if (containerBarras) {
            const categorias = data.map(d => d.nombre || d.sucursal);
            const dataMetas = data.map(d => d.metaAnualSucursal || 0);
            const dataVentas = data.map(d => d.totalVendido || d.totalVenta || 0);

            Highcharts.chart(containerBarras, {
                chart: { type: 'column', backgroundColor: 'transparent' },
                title: { text: '' },
                xAxis: {
                    categories: categorias,
                    crosshair: true,
                    labels: { style: { color: textColor } }
                },
                yAxis: {
                    min: 0,
                    title: { text: `Monto ($, ${self.etiquetaIva})`, style: { color: textColor } },
                    labels: { style: { color: textColor }, format: '${value:,.0f}' },
                    gridLineColor: isDark ? '#334155' : '#E2E8F0'
                },
                tooltip: {
                    shared: true,
                    formatter: function (this: any) {
                        let s = `<span style="font-size: 12px"><b>${this.x}</b></span><br/>`;
                        this.points.forEach((point: any) => {
                            const val = self.modoConcurso ? self.getPorcentaje(point.y) : `$${point.y.toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2})}`;
                            s += `<span style="color:${point.series.color}">\u25CF</span> ${point.series.name}: <b>${val}</b><br/>`;
                        });
                        return s;
                    }
                },
                plotOptions: {
                    column: {
                        borderWidth: 0,
                        borderRadius: 4,
                        dataLabels: {
                            enabled: true,
                            formatter: function (this: any) {
                                return self.modoConcurso ? self.getPorcentaje(this.point.y) : `$${this.point.y.toLocaleString('en-US', {minimumFractionDigits: 0, maximumFractionDigits: 0})}`;
                            },
                            style: { fontSize: '10px', fontWeight: 'bold', textOutline: 'none', color: textColor }
                        }
                    }
                },
                series: [
                    {
                        name: self.modoIva === 'con' ? 'Meta Sucursal (equivalente con IVA)' : 'Meta Sucursal (sin IVA)',
                        type: 'column',
                        color: isDark ? '#475569' : '#CBD5E1',
                        data: dataMetas
                    },
                    {
                        name: `Venta Actual (${self.etiquetaIva})`,
                        type: 'column',
                        color: '#3b82f6',
                        data: dataVentas
                    }
                ] as any,
                credits: { enabled: false }
            });
        }
    }

    private crearMiniDonut(containerId: string, title: string, data: any[], colorPrincipal: string): void {
        const isDark = document.body.classList.contains('dark') || document.documentElement.classList.contains('dark');
        const textColor = isDark ? '#F1F5F9' : '#1E293B';
        const self = this;

        // 🛡️ CANDADO DE SEGURIDAD PARA EVITAR ERROR 13
        const container = document.getElementById(containerId);
        if (!container) return;

        Highcharts.chart(container, {
            chart: { type: 'pie', backgroundColor: 'transparent', height: 260 },
            title: {
                text: title,
                align: 'center',
                verticalAlign: 'middle',
                y: 10,
                style: { fontSize: '13px', fontWeight: 'bold', color: textColor }
            },
            tooltip: {
                formatter: function (this: any) {
                    const val = self.modoConcurso ? self.getPorcentaje(this.point.y) : `$${this.point.y.toLocaleString('en-US', {minimumFractionDigits: 0, maximumFractionDigits: 0})}`;
                    return `Monto: <b>${val}</b><br>Participación: <b>${this.point.percentage.toFixed(1)}%</b>`;
                }
            },
            credits: { enabled: false },
            plotOptions: {
                pie: {
                    innerSize: '70%',
                    borderWidth: 1,
                    borderColor: isDark ? '#1E293B' : '#FFFFFF',
                    dataLabels: {
                        enabled: true,
                        format: '{point.name}',
                        distance: 5,
                        style: { fontSize: '9px', textOutline: 'none', color: textColor }
                    },
                    point: {
                        events: {
                            click: (e: any) => {
                                if (containerId === 'chartTopMarcasDonut') {
                                    // 🎯 Ahora filtra en lugar de redireccionar
                                    this.graficaTopLineasDonut(this.datosClasificacionOriginal, e.point.name);
                                } else if (containerId === 'chartTopLineasDonut') {
                                    this.router.navigate(['/reports/report-venta-product'], {
                                        queryParams: {
                                            marca: this.marcaSeleccionada,
                                            linea: e.point.name,
                                            sucursal: this.sucursal
                                        }
                                    });
                                }
                            }
                        }
                    }
                }
            },
            series: [{
                name: title,
                type: 'pie',
                data: data
            } as any]
        });
    }

    private graficaTopClientesMonto(): void {
        const campo = this.modoIva === 'con' ? 'totalDocumento' : 'netoDocumento';
        const porCliente = this.detalleVentas.reduce((acc, curr) => {
            acc[curr.cliente] = (acc[curr.cliente] || 0) + (curr[campo] || 0);
            return acc;
        }, {} as any);

        const data = Object.keys(porCliente)
            .map(key => ({ name: key, y: porCliente[key] }))
            .sort((a, b) => b.y - a.y)
            .slice(0, 5);

        const isDark = document.body.classList.contains('dark') || document.documentElement.classList.contains('dark');
        const textColor = isDark ? '#F1F5F9' : '#1E293B';
        const self = this;

        const container = document.getElementById('chartTopClientesMonto');
        if (!container) return;

        Highcharts.chart(container, {
            chart: { type: 'pie', backgroundColor: 'transparent', height: 260 },
            title: {
                text: 'Top Clientes (Monto)',
                align: 'center',
                verticalAlign: 'middle',
                y: 10,
                style: { fontSize: '13px', fontWeight: 'bold', color: textColor }
            },
            tooltip: {
                formatter: function (this: any) {
                    const val = self.modoConcurso ? self.getPorcentaje(this.point.y) : `$${this.point.y.toLocaleString('en-US', {minimumFractionDigits: 0, maximumFractionDigits: 0})}`;
                    return `Monto: <b>${val}</b><br>Participación: <b>${this.point.percentage.toFixed(1)}%</b>`;
                }
            },
            credits: { enabled: false },
            plotOptions: {
                pie: {
                    innerSize: '70%',
                    borderWidth: 1,
                    borderColor: isDark ? '#1E293B' : '#FFFFFF',
                    cursor: 'pointer',
                    dataLabels: {
                        enabled: true,
                        format: '{point.name}',
                        distance: 5,
                        style: { fontSize: '9px', textOutline: 'none', color: textColor }
                    },
                    point: {
                        events: {
                            click: (e: any) => {
                                const cliente = e.point.name;
                                this.router.navigate(['/reports/report-customers-segmentation'], { 
                                    queryParams: { cliente } 
                                });
                            }
                        }
                    }
                }
            },
            series: [{
                name: `Clientes (${this.etiquetaIva})`,
                type: 'pie',
                data: data
            } as any]
        });
    }

    private graficarComparativaFisicaVsMoral(): void {
        setTimeout(() => {
            const isDark = document.body.classList.contains('dark') || document.documentElement.classList.contains('dark');
            const textColor = isDark ? '#F1F5F9' : '#1E293B';
            const borderColor = isDark ? '#1E293B' : '#FFFFFF';
            const self = this;

            const container = document.getElementById('chartComparativoEmpresas');
            if (!container) return;

            const granTotal = this.totalVentasFisica + this.totalVentasMoral;
            if (granTotal === 0) {
                container.innerHTML = '<div class="flex items-center justify-center h-full text-slate-400">Sin ventas registradas</div>';
                return;
            }

            const data = [
                { name: 'Jesús Méndez Arrillaga', y: this.totalVentasFisica, color: '#0ea5e9' },
                { name: 'JR Ingeniería Eléctrica', y: this.totalVentasMoral, color: '#f43f5e' }
            ];

            Highcharts.chart(container, {
                chart: { type: 'pie', backgroundColor: 'transparent', height: 260 },
                title: { text: null }, // Title is handled by the container itself
                tooltip: {
                    formatter: function (this: any) {
                        const val = self.modoConcurso ? self.getPorcentaje(this.point.y) : `$${this.point.y.toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2})}`;
                        return `Venta Total: <b>${val}</b><br>Participación: <b>${this.point.percentage.toFixed(1)}%</b>`;
                    }
                },
                credits: { enabled: false },
                plotOptions: {
                    pie: {
                        innerSize: '60%',
                        borderWidth: 2,
                        borderColor: borderColor,
                        cursor: 'pointer',
                        point: {
                            events: {
                                click: (event: any) => {
                                    const tipoEmpresaName = event.point.name;
                                    this.abrirDetalleFisicaMoral('TODAS', tipoEmpresaName);
                                }
                            }
                        },
                        dataLabels: {
                            enabled: true,
                            format: '<b>{point.name}</b><br>{point.percentage:.1f}%',
                            distance: 15,
                            style: { fontSize: '11px', textOutline: '0px', color: textColor, fontWeight: 'bold' }
                        }
                    }
                },
                series: [{
                    name: `Comparativa (${this.etiquetaIva})`,
                    type: 'pie',
                    data: data
                } as any]
            });
        }, 50); // Pequeño delay para asegurar que el DOM (*ngIf) está renderizado
    }

    public abrirDetalleFisicaMoral(sucursalName: string, tipoEmpresaName: string): void {
        const isMoral = tipoEmpresaName === 'JR Ingeniería Eléctrica' || tipoEmpresaName === 'Persona Moral';
        const modalTitle = `Detalle de Ventas - ${tipoEmpresaName}`;
        const modalSubtitle = `Sucursal: ${sucursalName}`;

        const sucursalNormalizada = (sucursalName || '').toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

        const facturasFiltradas = this.detalleVentas.filter(d => {
            const sucDetalle = (d.sucursal || '').toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
            const coincideSucursal = sucursalNormalizada === 'todas' ? true : sucDetalle.includes(sucursalNormalizada);
            
            // Tratamos undefined, null, false, 0 como Persona Física.
            const isFacturaMoral = d.esMoral === true || d.esMoral === 1 || d.esMoral === '1' || d.esMoral === 'true';
            const coincideEmpresa = isMoral ? isFacturaMoral : !isFacturaMoral;

            return coincideSucursal && coincideEmpresa;
        });

        this.dialog.open(DetalleEmpresaModalComponent, {
            data: {
                titulo: modalTitle,
                subtitulo: modalSubtitle,
                facturas: facturasFiltradas
            },
            panelClass: 'custom-dialog-container',
            width: '1000px',
            maxWidth: '90vw'
        });
    }

    public abrirDetalleVenta(row: any): void {
        // Filtrar del detalle original todos los productos que pertenecen a este folio/documento
        const items = this.detalleVentasOriginal.filter(d => 
            d.folio === row.folio && d.documentoId === row.documentoId
        );
        
        this.dialog.open(DetalleVentaModalComponent, {
            data: {
                folio: row.folio,
                cliente: row.cliente,
                fecha: row.fecha,
                sucursal: row.sucursal,
                total: row.totalDocumento,
                items: items
            }
        });
    }
}