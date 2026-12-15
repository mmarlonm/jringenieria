import { EtiquetaIvaComponent } from 'app/shared/components/etiqueta-iva/etiqueta-iva.component';
import { SelectorIvaComponent } from 'app/shared/components/selector-iva/selector-iva.component';
import { MontoIvaComponent } from 'app/shared/components/monto-iva/monto-iva.component';
import { ModoIva, sinIvaEstimado } from 'app/shared/utils/iva';
import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';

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

import { MatIconModule } from "@angular/material/icon";
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { MatInputModule } from '@angular/material/input';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatNativeDateModule } from '@angular/material/core';
import { MatButtonModule } from '@angular/material/button';

import { ReportVentasProductService } from '../report-ventas-product.service';

import { jsPDF } from 'jspdf';
import html2canvas from 'html2canvas';
import { CommonExcelExportService } from 'app/shared/utils/common-excel-export.service';

interface ProductoNode {
    producto: string;
    cantidad: number;
    total: number;
    codigo: string;
    // Nuevas columnas de existencia
    qro: number;
    pach: number;
    pue: number;
    stockTotal: number;
}

interface CategoriaNode {
    nombre: string;
    cantidad: number;
    total: number;
    productos: ProductoNode[];
    // Totales de existencia por categoría
    qro: number;
    pach: number;
    pue: number;
    stockTotal: number;
}

interface PadreNode {
    nombre: string;
    cantidad: number;
    total: number;
    categorias: CategoriaNode[];
    // Totales de existencia por clasificación padre
    qro: number;
    pach: number;
    pue: number;
    stockTotal: number;
}


@Component({
    selector: 'app-reporte-ventas-product-dashboard',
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
        MatButtonModule, SelectorIvaComponent, MontoIvaComponent, EtiquetaIvaComponent]
})
export class ReportVentasProductDashboardComponent implements OnInit {

    // =================================================
    // 🔹 Highcharts
    // =================================================
    Highcharts: typeof Highcharts = Highcharts;
    updateFlag = false;

    chartOptions: Highcharts.Options = {};

    // =================================================
    // 🔹 Data
    // =================================================
    detalle: any[] = [];
    totalGeneral = 0;

    // =================================================
    // 🔹 Filtros
    // =================================================
    esMoral = 0;
    sucursal = 'TODAS';
    fechaInicio: Date = new Date(new Date().getFullYear(), 0, 1);
    fechaFin: Date = new Date();
    codigosProducto: string = '';

    sucursales = [
        { value: 'TODAS', label: 'Todas' },
        { value: 'PACHUCA', label: 'Pachuca' },
        { value: 'Puebla', label: 'Puebla' },
        { value: 'Queretaro', label: 'Querétaro' }
    ];
    sucursalesDisponibles: any[] = [];
    detalleRaw: any[] = [];
    treeData: any[] = [];

    totalVentas = 0;
    totalCantidad = 0;
    totalProductos = 0;
    totalClasificaciones = 0;
    private productToExpand: string | null = null;
    private marcaToExpand: string | null = null;
    private lineaToExpand: string | null = null;
    public highlightedProduct: string | null = null;

    expandedPadres = new Set<string>();
    expandedCategorias = new Set<string>();

    public tablaJerarquica: PadreNode[] = [];


    constructor(
        private reportVentasProductService: ReportVentasProductService,
        private route: ActivatedRoute,
        private _excelService: CommonExcelExportService
    ) { }

    ngOnInit(): void {
        this.verificarRoles();
        this.route.queryParams.subscribe(params => {
            if (params['sucursal']) {
                this.sucursal = params['sucursal'];
            }
            if (params['producto']) {
                this.productToExpand = params['producto'];
            }
            if (params['marca']) {
                this.marcaToExpand = params['marca'];
            }
            if (params['linea']) {
                this.lineaToExpand = params['linea'];
            }
            this.consultar();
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

    // =================================================
    // 🔹 CONSULTAR API
    // =================================================
    consultar(): void {

        this.reportVentasProductService
            .getDashboardVentasProduct(
                this.sucursal,
                this.fechaInicio,
                this.fechaFin,
                this.esMoral
            )
            .subscribe(resp => {
                this.detalleRaw = resp || [];
                this.filterCodes();
            });
    }

    filterCodes(): void {
        const toExpandProd = this.productToExpand;
        const toExpandMarca = this.marcaToExpand;
        const toExpandLinea = this.lineaToExpand;
        this.productToExpand = null; 
        this.marcaToExpand = null;
        this.lineaToExpand = null;

        if (toExpandProd) {
            this.detalle = [...this.detalleRaw];
            this.codigosProducto = ''; 

            const item = this.detalle.find(r => 
                r.codigoProducto?.toUpperCase().trim() === toExpandProd.toUpperCase().trim() ||
                r.nombreProducto?.toUpperCase().trim() === toExpandProd.toUpperCase().trim()
            );

            if (item) {
                this.expandedPadres.add(item.clasificacionPadre);
                this.expandedCategorias.add(`${item.clasificacionPadre}|${item.clasificacion}`);

                // 🔹 Resaltar y hacer Scroll
                this.highlightedProduct = item.codigoProducto;
                this.scrollToHighlightedProduct(item.codigoProducto);
            }
        } else if (toExpandMarca) {
            this.detalle = [...this.detalleRaw];
            this.codigosProducto = '';
            
            // Buscar si la marca existe en los datos
            const marcaExiste = this.detalle.some(r => r.clasificacionPadre === toExpandMarca);
            if (marcaExiste) {
                this.expandedPadres.add(toExpandMarca);
            }
        } else if (toExpandLinea) {
            this.detalle = [...this.detalleRaw];
            this.codigosProducto = '';
            
            // Si viene línea, necesitamos encontrar a qué marca pertenece
            const item = this.detalle.find(r => 
                (r.clasificacion || '').trim().toUpperCase() === toExpandLinea.toUpperCase().trim() && 
                (!toExpandMarca || (r.clasificacionPadre || '').trim().toUpperCase() === toExpandMarca.toUpperCase().trim())
            );
            if (item) {
                this.expandedPadres.add(item.clasificacionPadre);
                this.expandedCategorias.add(`${item.clasificacionPadre}|${item.clasificacion}`);
            }
        } else if (!this.codigosProducto || this.codigosProducto.trim() === '') {
            this.detalle = [...this.detalleRaw];
        } else {
            const codes = this.codigosProducto.split(',')
                .map(c => c.trim().toUpperCase())
                .filter(c => c !== '');

            this.detalle = this.detalleRaw.filter(r =>
                codes.some(code => 
                    r.codigoProducto?.toUpperCase().includes(code) ||
                    r.nombreProducto?.toUpperCase().includes(code)
                )
            );
        }

        this.calcularKPIs();
        this.renderGraficaProductos();
        this.generarTablaJerarquica(this.detalle);
    }

    private scrollToHighlightedProduct(codigo: string): void {
        if (!codigo) return;
        
        setTimeout(() => {
            const el = document.getElementById(`prod-${codigo}`);
            if (el) {
                el.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
        }, 500);

        // Limpiar el resaltado después de 5 segundos
        setTimeout(() => {
            this.highlightedProduct = null;
        }, 5000);
    }


    // 💲 sp_VentasPorClasificacionDetalle trae TotalVendido CON IVA (CNETO + CIMPUESTO1) por partida y no trae el neto:
    // el importe sin IVA se calcula al 16% y se marca con «≈».
    modoIva: ModoIva = 'con';

    /** «con IVA» / «sin IVA» según el selector, para títulos, ejes y leyendas de las gráficas. */
    get etiquetaIva(): string {
        return this.modoIva === 'con' ? 'con IVA' : 'sin IVA';
    }

    sinIva(conIva: number): number {
        return sinIvaEstimado(conIva);
    }

    private enModo(conIva: number): number {
        return this.modoIva === 'con' ? conIva : sinIvaEstimado(conIva);
    }

    cambiarModoIva(modo: ModoIva): void {
        this.modoIva = modo;
        if (this.detalle?.length) setTimeout(() => this.renderGraficaProductos(), 50);
    }

    private calcularKPIs(): void {

        this.totalVentas = this.detalle
            .reduce((sum, r) => sum + Number(r.totalVendido), 0);

        this.totalCantidad = this.detalle
            .reduce((sum, r) => sum + Number(r.cantidadVendida), 0);

        this.totalProductos = new Set(
            this.detalle.map(x => x.codigoProducto)
        ).size;

        this.totalClasificaciones = new Set(
            this.detalle.map(x => x.clasificacion)
        ).size;
    }

    // 📊 Top de productos: dos gráficas independientes (por monto y por unidades), cada una con su selector de cuántos ver.
    readonly opcionesTopProductos = [5, 10, 15, 20, 25, 30];
    topMontoN = 10;
    topPiezasN = 10;
    altoTopMonto = 400;
    altoTopPiezas = 400;

    cambiarTopProductos(): void {
        this.renderGraficaProductos();
    }

    private altoGrafica(n: number): number {
        return Math.max(400, n * 32 + 120);
    }

    private renderGraficaProductos(): void {
        // 🔹 Agrupar por producto (monto en el modo del selector de IVA; unidades tal cual)
        const map = new Map<string, { total: number, cantidad: number }>();

        this.detalle.forEach(r => {
            const current = map.get(r.nombreProducto) || { total: 0, cantidad: 0 };
            map.set(r.nombreProducto, {
                total: current.total + this.enModo(Number(r.totalVendido)),
                cantidad: current.cantidad + Number(r.cantidadVendida)
            });
        });
        const productos = Array.from(map.entries());

        const porMonto = [...productos].sort((a, b) => b[1].total - a[1].total).slice(0, this.topMontoN);
        const porPiezas = [...productos].sort((a, b) => b[1].cantidad - a[1].cantidad).slice(0, this.topPiezasN);
        this.altoTopMonto = this.altoGrafica(porMonto.length);
        this.altoTopPiezas = this.altoGrafica(porPiezas.length);

        // Los contenedores cambian de alto con el número de productos: se dibuja cuando Angular ya los actualizó
        setTimeout(() => {
            this.dibujarTop('chartTopProductosMonto', porMonto.map(x => ({ name: x[0], y: x[1].total })),
                `Ventas (${this.etiquetaIva})`, '${point.y:,.2f}', 'Monto: <b>${point.y:,.2f}</b>', '#3b82f6');
            this.dibujarTop('chartTopProductosPiezas', porPiezas.map(x => ({ name: x[0], y: x[1].cantidad })),
                'Unidades vendidas', '{point.y:,.0f} pzs', 'Unidades: <b>{point.y:,.0f} pzs</b>', '#10b981');
        }, 0);
    }

    private dibujarTop(id: string, puntos: { name: string; y: number }[], nombreSerie: string,
        formatoEtiqueta: string, formatoTooltip: string, color: string): void {
        const container = document.getElementById(id);
        if (!container) return;

        // 🔹 Detectar si estamos en Modo Oscuro
        const isDark = document.body.classList.contains('dark') || document.documentElement.classList.contains('dark');
        const textColor = isDark ? '#FFFFFF' : '#333333';
        const secondaryTextColor = isDark ? '#FFFFFF' : '#666666';
        const gridColor = isDark ? '#334155' : '#E6E6E6';

        Highcharts.chart(id, {
            chart: { type: 'bar', backgroundColor: 'transparent' },
            title: { text: '' },
            xAxis: {
                categories: puntos.map(x => x.name),
                labels: { style: { fontSize: '11px', color: secondaryTextColor } },
                lineColor: gridColor,
                tickColor: gridColor
            },
            yAxis: {
                gridLineColor: gridColor,
                title: { text: nombreSerie, style: { color: secondaryTextColor } },
                labels: { style: { color: secondaryTextColor } }
            },
            tooltip: {
                backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
                style: { color: textColor },
                headerFormat: '<span style="font-size:11px">{point.key}</span><br/>',
                pointFormat: formatoTooltip
            },
            series: [{
                type: 'bar',
                name: nombreSerie,
                color,
                data: puntos,
                dataLabels: {
                    enabled: true,
                    format: formatoEtiqueta,
                    style: { fontSize: '10px', fontWeight: 'bold', textOutline: 'none', color: textColor }
                }
            }],
            legend: { enabled: false },
            credits: { enabled: false }
        });
    }


    private generarTablaJerarquica(data: any[]) {
        const mapa = new Map<string, PadreNode>();

        data.forEach(r => {
            // PADRE
            if (!mapa.has(r.clasificacionPadre)) {
                mapa.set(r.clasificacionPadre, {
                    nombre: r.clasificacionPadre,
                    cantidad: 0,
                    total: 0,
                    qro: 0,      // Inicializar
                    pach: 0,     // Inicializar
                    pue: 0,      // Inicializar
                    stockTotal: 0, // Inicializar
                    categorias: []
                });
            }

            const padre = mapa.get(r.clasificacionPadre)!;

            // CATEGORIA
            let cat = padre.categorias.find(c => c.nombre === r.clasificacion);

            if (!cat) {
                cat = {
                    nombre: r.clasificacion,
                    cantidad: 0,
                    total: 0,
                    qro: 0,      // Inicializar
                    pach: 0,     // Inicializar
                    pue: 0,      // Inicializar
                    stockTotal: 0, // Inicializar
                    productos: []
                };
                padre.categorias.push(cat);
            }

            // PRODUCTO
            // Nota: Aquí tomamos los valores tal cual vienen del DTO (qro, pach, pue, total)
            cat.productos.push({
                producto: r.nombreProducto,
                cantidad: r.cantidadVendida,
                total: r.totalVendido,
                codigo: r.codigoProducto,
                qro: r.qro || 0,
                pach: r.pach || 0,
                pue: r.pue || 0,
                stockTotal: r.total || 0
            });

            // SUMAS AL PADRE
            padre.cantidad += r.cantidadVendida;
            padre.total += r.totalVendido;
            padre.qro += (r.qro || 0);
            padre.pach += (r.pach || 0);
            padre.pue += (r.pue || 0);
            padre.stockTotal += (r.total || 0);

            // SUMAS A LA CATEGORIA
            cat.cantidad += r.cantidadVendida;
            cat.total += r.totalVendido;
            cat.qro += (r.qro || 0);
            cat.pach += (r.pach || 0);
            cat.pue += (r.pue || 0);
            cat.stockTotal += (r.total || 0);
        });

        this.tablaJerarquica = Array.from(mapa.values());
    }

    // =================================================
    // 🔹 EXPORTAR PDF
    // =================================================
    exportarPDF(): void {

        const element = document.getElementById('pdf-content');
        if (!element) return;

        html2canvas(element, {
            scale: 2,
            useCORS: true,
            scrollY: -window.scrollY
        }).then(canvas => {

            const imgData = canvas.toDataURL('image/png');
            const pdf = new jsPDF('p', 'pt', 'a4');

            const pdfWidth = pdf.internal.pageSize.getWidth();
            const pdfHeight = (canvas.height * pdfWidth) / canvas.width;

            pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, pdfHeight);
            pdf.save(`reporte-ventas-producto-${Date.now()}.pdf`);
        });
    }

    togglePadre(padre: string) {
        if (this.expandedPadres.has(padre))
            this.expandedPadres.delete(padre);
        else
            this.expandedPadres.add(padre);
    }

    toggleCategoria(key: string) {
        if (this.expandedCategorias.has(key))
            this.expandedCategorias.delete(key);
        else
            this.expandedCategorias.add(key);
    }

    getCategoriaKey(padre: string, cat: string) {
        return `${padre}|${cat}`;
    }


    // Agrega esta función dentro de tu clase ReportVentasProductDashboardComponent
    exportarExcel(): void {
        if (!this.detalle || this.detalle.length === 0) return;

        const headers = [
            'Clasificacion Padre',
            'Clasificacion',
            'Codigo Producto',
            'Producto',
            'Cantidad Vendida',
            'Total Vendido (con IVA)',
            'Total Vendido sin IVA (calculado al 16%)',
            'Stock QRO',
            'Stock PACH',
            'Stock PUE',
            'Stock Global'
        ];

        const rows = this.detalle.map(r => [
            r.clasificacionPadre || '',
            r.clasificacion || '',
            r.codigoProducto || '',
            r.nombreProducto || '',
            r.cantidadVendida || 0,
            r.totalVendido || 0,
            sinIvaEstimado(r.totalVendido || 0),
            r.qro || 0,
            r.pach || 0,
            r.pue || 0,
            r.total || 0
        ]);

        try {
            this._excelService.exportTableToExcel('Ventas_Existencias', headers, rows);
        } catch (err) {
            console.error('Error al exportar a Excel:', err);
        }
    }
}
