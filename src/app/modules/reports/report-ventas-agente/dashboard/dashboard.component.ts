import { EtiquetaIvaComponent } from 'app/shared/components/etiqueta-iva/etiqueta-iva.component';
import { SelectorIvaComponent } from 'app/shared/components/selector-iva/selector-iva.component';
import { MontoIvaComponent } from 'app/shared/components/monto-iva/monto-iva.component';
import { ModoIva, factorIvaDeKpis, seriesVentasEnModo, sinIvaEstimado } from 'app/shared/utils/iva';
import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';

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
import { MatTooltipModule } from '@angular/material/tooltip';

// 🔹 Servicios y Librerías Externas
import { ReportVentasAgenteService, Agente } from '../report-ventas-agente.service';
import { jsPDF } from 'jspdf';
import html2canvas from 'html2canvas';
import { CommonExcelExportService } from 'app/shared/utils/common-excel-export.service';

@Component({
    selector: 'app-reporte-ventas-agente-dashboard',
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
        MatButtonModule, MatTooltipModule, SelectorIvaComponent, MontoIvaComponent, EtiquetaIvaComponent]
})
export class ReportVentasAgenteDashboardComponent implements OnInit {

    // 🔹 Highcharts
    public Highcharts: typeof Highcharts = Highcharts;
    public chartOptions: Highcharts.Options = {
        title: { text: '' },
        series: [{ type: 'column', data: [] }]
    };
    public updateFlag: boolean = false;

    // 🔹 Filtros
    public esMoral: number = 0;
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

    // 🔹 Agentes
    public listaAgentes: Agente[] = [];
    public agenteSeleccionado: number = 0; // 0 = TODOS
    private nombreVendedorFiltrar: string | null = null;

    // 🔹 KPIs
    kpis = {
        totalVentas: 0,
        totalFacturas: 0,
        totalClientes: 0,
        ventaPromedio: 0,
        utilidadBruta: 0
    };

    // 🔹 Drilldown
    detalleVentas: any[] = [];
    private datosClasificacionOriginal: any[] = [];

    // 💲 Con o sin IVA (sp_CRM_DashboardVentasPorAgente: TotalVentas, VentaPromedio, ventas por mes, clientes, vendedores
    // y marcas vienen CON IVA; «UtilidadBruta» (= ventas sin IVA, CNETO) y los productos vienen SIN IVA).
    public modoIva: ModoIva = 'con';

    /** «con IVA» / «sin IVA» según el selector, para títulos, ejes y leyendas de las gráficas. */
    get etiquetaIva(): string {
        return this.modoIva === 'con' ? 'con IVA' : 'sin IVA';
    }
    private lastResponse: any = null;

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

    /**
     * El neto del documento es real solo si el API lo manda. Un 0 con un total distinto de cero es el valor por omisión
     * del API (su lector de este reporte no lo llenaba), no un neto: en ese caso el sin IVA se calcula al 16 %.
     */
    private netoDeFilaEsReal(row: any): boolean {
        const neto = row?.netoDocumento;
        if (neto === null || neto === undefined) return false;
        return !(Number(neto) === 0 && (Number(row?.totalDocumento) || 0) !== 0);
    }

    /** Importe sin IVA de una fila del detalle: el real del sistema o, si no viene, el calculado al 16 %. */
    sinIvaFila(row: any): number {
        return this.netoDeFilaEsReal(row) ? Number(row.netoDocumento) : sinIvaEstimado(row?.totalDocumento);
    }

    /** «sin» cuando el importe sin IVA de la fila es un cálculo al 16 % (se marca con «≈»); null si es el real. */
    estimadoFila(row: any): ModoIva | null {
        return this.netoDeFilaEsReal(row) ? null : 'sin';
    }

    get ivaDelPeriodo(): number {
        return (this.kpis.totalVentas || 0) - (this.kpis.utilidadBruta || 0);
    }

    paraGraficas(resp: any): any {
        return seriesVentasEnModo(resp, this.modoIva, this.factorIva);
    }

    cambiarModoIva(modo: ModoIva): void {
        this.modoIva = modo;
        if (!this.lastResponse) return;
        this.calcularProgresoMetas(this.lastResponse);
        setTimeout(() => {
            const datos = this.paraGraficas(this.lastResponse);
            this.mapearGraficas(datos);
            this.datosClasificacionOriginal = datos.ventasPorClasificacion || [];
            this.generarGraficaMarcas();
            this.generarGraficaLineas();
        }, 50);
    }
    public marcaSeleccionada: string | null = null;

    // 🎯 NUEVO: Variables para Metas Mensuales y Anuales (Barra Segmentada)
    public metaAnual: number = 0;
    /** Meta anual en la base del selector (con IVA = meta × factor del periodo; sin IVA = la meta tal cual). */
    public metaAnualMostrada: number = 0;
    public ventasAnual: number = 0;
    public porcentajeMetaAnual: number = 0;

    public metaMes: number = 0;
    public ventasMes: number = 0;
    public porcentajeMetaMes: number = 0;

    // 📊 Lista para dibujar la barra de progreso dividida por meses en el HTML
    public segmentosMeses: any[] = [];

    constructor(
        private reportVentasService: ReportVentasAgenteService,
        private route: ActivatedRoute,
        private _excelService: CommonExcelExportService
    ) { }

    ngOnInit(): void {
        this.verificarRoles();
        this.route.queryParams.subscribe(params => {
            if (params['sucursal']) {
                this.sucursal = params['sucursal'];
            }
            if (params['vendedor']) {
                this.nombreVendedorFiltrar = params['vendedor'];
            }
            this.cargarAgentes(this.sucursal);
        });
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

    cargarAgentes(sucursal?: string): void {
        // Mapeo especial: Pachuca es tratado como Hidalgo en el catálogo de agentes
        const sucursalBusqueda = sucursal === 'Pachuca' ? 'Hidalgo' : sucursal;

        this.reportVentasService.getAgentes(sucursalBusqueda).subscribe({
            next: (agentes) => {
                this.listaAgentes = agentes;

                // Si venimos de report-ventas con un vendedor específico
                if (this.nombreVendedorFiltrar) {
                    const agente = agentes.find(a =>
                        a.nombreAgente.toLowerCase().trim() === this.nombreVendedorFiltrar?.toLowerCase().trim()
                    );
                    if (agente) {
                        this.agenteSeleccionado = agente.agenteId;
                    }
                }

                this.consultar();
            },
            error: (err) => {
                console.error('Error al cargar el catálogo de agentes', err);
                this.consultar(); // Consultar de todos modos si falla la carga de agentes
            }
        });
    }

    /**
     * Se ejecuta cuando cambia la sucursal.
     * Recarga la lista de agentes y resetea la selección.
     */
    onSucursalChange(): void {
        this.agenteSeleccionado = 0; // Regresar a TODOS
        this.cargarAgentes(this.sucursal);
    }

    // 🔹 Consulta principal
    consultar(): void {
        this.reportVentasService
            .getDashboardVentasAgente(
                this.sucursal,
                this.agenteSeleccionado,
                new Date(this.fechaInicio),
                new Date(this.fechaFin),
                this.esMoral
            )
            .subscribe({
                next: resp => {

                    // ✅ Si no hay respuesta o viene vacío → reset
                    if (!resp || !resp.detalle || resp.detalle.length === 0) {
                        this.resetDashboard();
                        return;
                    }

                    this.lastResponse = resp;
                    this.mapearKPIs(resp);
                    this.mapearGraficas(this.paraGraficas(resp));
                    this.detalleVentas = resp.detalle;

                    // 🎯 Metas y segmentos de la barra (siguen el selector con/sin IVA)
                    this.calcularProgresoMetas(resp);

                    this.datosClasificacionOriginal = this.paraGraficas(resp).ventasPorClasificacion || [];
                    this.generarGraficaMarcas();
                    this.generarGraficaLineas();
                },
                error: err => {
                    console.error('Error dashboard ventas', err);
                    this.resetDashboard();
                }
            });
    }

    /**
     * Barra de progreso anual contra la meta. Las metas están SIN IVA y el API manda las ventas CON IVA, así que
     * el porcentaje y el ancho de los segmentos se calculan siempre en base sin IVA (como en el reporte general);
     * los montos que se muestran sí siguen el selector (la meta se escala con el factor real del periodo).
     */
    private calcularProgresoMetas(resp: any): void {
        if (this.agenteSeleccionado === 0) {
            this.metaAnual = 0;
            this.metaAnualMostrada = 0;
            this.metaMes = 0;
            this.ventasAnual = 0;
            this.ventasMes = 0;
            this.porcentajeMetaAnual = 0;
            this.porcentajeMetaMes = 0;
            this.segmentosMeses = [];
            return;
        }

        const factor = this.factorIva || 1;
        const escala = this.modoIva === 'con' ? 1 : 1 / factor; // monto con IVA -> monto mostrado
        const escalaMeta = this.modoIva === 'con' ? factor : 1;  // meta sin IVA -> monto mostrado

        this.metaAnual = resp.metaAnual || 0;
        this.metaAnualMostrada = this.metaAnual * escalaMeta;
        this.metaMes = resp.metaMes || 0;

        const ventasPeriodoCon = (resp.topVendedores && resp.topVendedores.length > 0)
            ? resp.topVendedores[0].totalVendido
            : (resp.kpis?.totalVentas || 0);
        const ventasAnualCon = resp.ventasAnual || ventasPeriodoCon;

        this.ventasMes = ventasPeriodoCon * escala;
        this.ventasAnual = ventasAnualCon * escala;

        const ventasMesSin = ventasPeriodoCon / factor;
        const ventasAnualSin = ventasAnualCon / factor;
        this.porcentajeMetaMes = this.metaMes > 0 ? (ventasMesSin / this.metaMes) * 100 : 0;
        this.porcentajeMetaAnual = this.metaAnual > 0 ? (ventasAnualSin / this.metaAnual) * 100 : 0;

        this.segmentosMeses = [];
        if (this.metaAnual > 0 && Array.isArray(resp.ventasPorMes)) {
            const mesesActuales = resp.ventasPorMes
                .filter(m => (m.periodo || '').toLowerCase() === 'actual')
                .sort((a, b) => a.mes - b.mes);

            const nombresMeses = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
            const coloresMeses = [
                'bg-blue-500', 'bg-indigo-500', 'bg-purple-500',
                'bg-pink-500', 'bg-rose-500', 'bg-orange-500',
                'bg-amber-500', 'bg-yellow-500', 'bg-lime-500',
                'bg-green-500', 'bg-emerald-500', 'bg-teal-500'
            ];

            mesesActuales.forEach(mes => {
                const totalSin = mes.totalMes / factor;
                const metaMesSin = mes.metaMes || 0;
                this.segmentosMeses.push({
                    nombre: nombresMeses[mes.mes - 1],
                    mesNum: mes.mes,
                    totalVendido: mes.totalMes * escala,
                    metaMensual: metaMesSin * escalaMeta,
                    anchoPorcentaje: (totalSin / this.metaAnual) * 100,
                    porcentajeCumplimiento: metaMesSin > 0 ? (totalSin / metaMesSin) * 100 : 0,
                    metaCumplida: totalSin >= metaMesSin,
                    colorClass: coloresMeses[mes.mes - 1]
                });
            });
        }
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

        this.chartOptions = {
            title: { text: '' },
            series: [{ type: 'column', data: [] }]
        };

        this.updateFlag = true;

        ['chartComparativaMes', 'chartTopProductos', 'chartTopVendedores', 'chartMarcas', 'chartLineas', 'chartTopClientes']
            .forEach(id => {
                const el = document.getElementById(id);
                if (el) el.innerHTML = '';
            });

        // Resetear metas
        this.metaAnual = 0;
        this.metaAnualMostrada = 0;
        this.metaMes = 0;
        this.ventasAnual = 0;
        this.ventasMes = 0;
        this.porcentajeMetaAnual = 0;
        this.porcentajeMetaMes = 0;
        this.segmentosMeses = [];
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
            this.graficaTopProductos(data.topProductos);
        }

        if (Array.isArray(data.topVendedores) && data.topVendedores.length) {
            this.graficaTopVendedores(data.topVendedores);
        }

        if (Array.isArray(data.topClientes) && data.topClientes.length) {
            this.graficaTopClientes(data.topClientes);
        }
    }

    /** Dona de ventas por cliente: nombre, monto y participación al pasar el cursor o seleccionar un segmento. */
    private graficaTopClientes(data: any[]): void {
        const isDark = document.body.classList.contains('dark') || document.documentElement.classList.contains('dark');
        const textColor = isDark ? '#FFFFFF' : '#333333';
        const tooltipBg = isDark ? '#0F172A' : '#FFFFFF';
        const tooltipBorder = isDark ? '#1E293B' : '#E2E8F0';
        const ordenados = [...data].sort((a, b) => (b.totalComprado || 0) - (a.totalComprado || 0));

        Highcharts.chart('chartTopClientes', {
            chart: { type: 'pie', backgroundColor: 'transparent' },
            title: {
                text: 'Ventas por Cliente', align: 'center', verticalAlign: 'middle', y: 10,
                style: { fontSize: '14px', fontWeight: '600', color: textColor }
            },
            tooltip: {
                backgroundColor: tooltipBg, borderColor: tooltipBorder, borderWidth: 1,
                style: { color: textColor },
                headerFormat: '<span style="color:' + textColor + '; font-weight: bold;">{point.key}</span><br>',
                pointFormat: '<span style="color:' + textColor + '">Monto: <b>${point.y:,.2f}</b></span><br>' +
                    '<span style="color:' + textColor + '">Participación: <b>{point.percentage:.1f}%</b></span>'
            },
            credits: { enabled: false },
            plotOptions: {
                pie: {
                    innerSize: '65%', allowPointSelect: true, borderWidth: isDark ? 2 : 1, borderColor: isDark ? '#1E293B' : '#FFFFFF',
                    dataLabels: {
                        enabled: true,
                        format: '<span style="color:' + textColor + '; font-weight: bold;">{point.name} ({point.percentage:.0f}%)</span><br>' +
                            '<span style="opacity:.6; color:' + textColor + '">${point.y:,.0f}</span>',
                        connectorColor: isDark ? 'rgba(255,255,255,0.3)' : 'rgba(0,0,0,0.2)',
                        connectorPadding: 5, distance: 20,
                        style: { fontSize: '11px', textOutline: 'none' }
                    },
                    states: { hover: { brightness: 0.05 } }
                }
            },
            series: [{
                name: `Ventas (${this.etiquetaIva})`, type: 'pie',
                data: ordenados.map(x => ({ name: x.cliente, y: x.totalComprado }))
            }]
        });
    }


    private graficaVentasPorMes(data: any[]): void {
        const mesesNombres = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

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
                        column: { grouping: true, pointPadding: 0.1, groupPadding: 0.2, borderWidth: 0, borderRadius: 3 }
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
                                s += `<span style="color:${point.color}">\u25CF</span> ${point.series.name}: <b>$${point.y.toLocaleString()}</b><br/>`;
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

    private graficaTopProductos(data: any[]): void {
        Highcharts.chart('chartTopProductos', {
            chart: { type: 'pie', backgroundColor: 'transparent' },
            title: {
                text: 'Top Productos', align: 'center', verticalAlign: 'middle', y: 10,
                style: { fontSize: '14px', fontWeight: '600' }
            },
            tooltip: { pointFormat: '<b>{point.y:,.0f}</b> vendidos' },
            credits: { enabled: false },
            plotOptions: {
                pie: {
                    innerSize: '65%', borderWidth: 0,
                    dataLabels: {
                        enabled: true,
                        format: '{point.name}<br><span style="opacity:.7">{point.percentage:.1f}%</span>',
                        style: { fontSize: '11px', fontWeight: '500' }
                    },
                    states: { hover: { brightness: 0.05 } }
                }
            },
            series: [{
                name: `Productos (${this.etiquetaIva})`, type: 'pie',
                data: data.map(x => ({ name: x.producto, y: x.cantidadVendida }))
            }]
        });
    }

    private graficaTopVendedores(data: any[]): void {
        const isDark = document.body.classList.contains('dark') || document.documentElement.classList.contains('dark');
        const textColor = isDark ? '#FFFFFF' : '#333333';
        const tooltipBg = isDark ? '#0F172A' : '#FFFFFF';
        const tooltipBorder = isDark ? '#1E293B' : '#E2E8F0';

        Highcharts.chart('chartTopVendedores', {
            chart: { type: 'pie', backgroundColor: 'transparent' },
            title: {
                text: 'Ventas por Vendedor', align: 'center', verticalAlign: 'middle', y: 10,
                style: { fontSize: '14px', fontWeight: '600', color: textColor }
            },
            tooltip: {
                backgroundColor: tooltipBg, borderColor: tooltipBorder, borderWidth: 1,
                style: { color: textColor },
                pointFormat: '<span style="color:' + textColor + '">Monto: <b>${point.y:,.2f}</b></span><br>' +
                    '<span style="color:' + textColor + '">Participación: <b>{point.percentage:.1f}%</b></span>'
            },
            credits: { enabled: false },
            plotOptions: {
                pie: {
                    innerSize: '65%', borderWidth: isDark ? 2 : 1, borderColor: isDark ? '#1E293B' : '#FFFFFF',
                    dataLabels: {
                        enabled: true,
                        format: '<span style="color:' + textColor + '; font-weight: bold;">{point.name} ({point.percentage:.0f}%)</span><br>' +
                            '<span style="opacity:.6; color:' + textColor + '">${point.y:,.0f}</span>',
                        connectorColor: isDark ? 'rgba(255,255,255,0.3)' : 'rgba(0,0,0,0.2)',
                        connectorPadding: 5, distance: 20,
                        style: { fontSize: '11px', textOutline: 'none' }
                    },
                    states: { hover: { brightness: 0.05 } }
                }
            },
            series: [{
                name: `Ventas (${this.etiquetaIva})`, type: 'pie',
                data: data.map(x => ({ name: x.vendedor, y: x.totalVendido }))
            }]
        });
    }

    exportarPDF(): void {
        const element = document.getElementById('pdf-content');
        if (!element) return;

        html2canvas(element, { scale: 2, useCORS: true, scrollY: -window.scrollY }).then(canvas => {
            const imgData = canvas.toDataURL('image/png');
            const pdf = new jsPDF('p', 'pt', 'a4');
            const pdfWidth = pdf.internal.pageSize.getWidth();
            const pdfHeight = (canvas.height * pdfWidth) / canvas.width;

            pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, pdfHeight);
            pdf.save(`reporte-ventas-${new Date().getTime()}.pdf`);
        });
    }

    // 📊 Gráfica 1: Marcas (Padre)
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

        Highcharts.chart('chartMarcas', {
            chart: {
                type: 'pie',
                backgroundColor: 'transparent'
            },
            title: {
                text: 'Ventas por Marca',
                style: { fontSize: '14px', fontWeight: 'bold' }
            },
            subtitle: {
                text: 'Haga clic para filtrar líneas',
                style: { fontSize: '11px' }
            },
            tooltip: {
                pointFormat: 'Venta: <b>${point.y:,.2f}</b><br/>Participación: <b>{point.percentage:.1f}%</b>'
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
                                self.marcaSeleccionada = this.name;
                                self.generarGraficaLineas(this.name);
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

    // 📊 Gráfica 2: Líneas (Hijo)
    private generarGraficaLineas(marca?: string): void {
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

        Highcharts.chart('chartLineas', {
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
                pointFormat: 'Venta: <b>${point.y:,.2f}</b><br/>Participación: <b>{point.percentage:.1f}%</b>'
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
            this._excelService.exportTableToExcel('Detalle_Ventas_Agente', headers, rows);
        } catch (err) {
            console.error('Error al exportar a Excel:', err);
        }
    }
}