import { EtiquetaIvaComponent } from 'app/shared/components/etiqueta-iva/etiqueta-iva.component';
import { SelectorIvaComponent } from 'app/shared/components/selector-iva/selector-iva.component';
import { MontoIvaComponent } from 'app/shared/components/monto-iva/monto-iva.component';
import { ModoIva, ParIva, sumarPares } from 'app/shared/utils/iva';
import { FiltrosColapsablesComponent } from 'app/shared/components/filtros-colapsables/filtros-colapsables.component';
import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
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
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

// 🔹 Servicios
import { ReportExpensesService, DashboardReportResponse, ChartItem } from '../report-expenses.service';
import { ExpensesService } from 'app/modules/admin/dashboards/expenses/expenses.service';
import { Expense, ExpenseCatalogs } from 'app/modules/admin/dashboards/expenses/models/expenses.types';
import moment from 'moment';
import { jsPDF } from 'jspdf';
import html2canvas from 'html2canvas';
import { CommonExcelExportService } from 'app/shared/utils/common-excel-export.service';

@Component({
    selector: 'app-reporte-expenses-dashboard',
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
        MatProgressSpinnerModule,
        FiltrosColapsablesComponent, SelectorIvaComponent, MontoIvaComponent, EtiquetaIvaComponent]
})
export class ReportExpensesDashboardComponent implements OnInit {

    public Highcharts: typeof Highcharts = Highcharts;
    isLoading: boolean = true;

    // 🔹 Variables de Filtros (Conectados al HTML con ngModel)
    filtroAnio: number = new Date().getFullYear();
    filtroMeses: number[] = [];
    filtroAreas: string[] = [];
    filtroConceptos: string[] = [];
    filtroTipos: string[] = [];
    filtroUnidades: number = 0; // 👈 Cambiado a single number y default 0 (Todos)
    filtroMovimiento: string = ''; // '' = Todos, '1' = Ingresos, '2' = Egresos

    // 🔹 Opciones para Filtros (Cargadas de catálogos)
    areas: any[] = [];
    conceptos: any[] = [];
    tipos: any[] = [];
    unidades: any[] = []; // 👈 Nuevo: Opciones de Unidades

    // 🔹 Datos crudos para filtrado cruzado
    private allExpenses: Expense[] = [];
    private fullCatalogs: ExpenseCatalogs | null = null;
    private fullData: DashboardReportResponse | null = null;

    // 🔹 Datos filtrados para la tabla
    filteredExpenses: Expense[] = [];

    // 🔹 KPIs
    totalGastos: number = 0;
    totalIngresos: number = 0;
    totalEgresos: number = 0;
    balance: number = 0;
    totalTransacciones: number = 0;
    proporcionGastosVentas: number = 0;
    kpisPorUnidad: any[] = []; // 👈 Nuevo: Desglose de KPIs por sucursal

    // 💲 Cada gasto guarda su subtotal (cantidad, sin IVA) y su IVA (impuestos): ambos importes son reales.
    modoIva: ModoIva = 'sin';

    /** «con IVA» / «sin IVA» según el selector, para títulos, ejes y leyendas de las gráficas. */
    get etiquetaIva(): string {
        return this.modoIva === 'con' ? 'con IVA' : 'sin IVA';
    }
    ingresosPar: ParIva = { sin: 0, con: 0 };
    egresosPar: ParIva = { sin: 0, con: 0 };
    balancePar: ParIva = { sin: 0, con: 0 };

    /** Importe del gasto en la base elegida (gráficas y totales). */
    importe(e: Expense): number {
        const sin = Number(e?.cantidad) || 0;
        return this.modoIva === 'con' ? sin + (Number(e?.impuestos) || 0) : sin;
    }

    parIva(e: Expense): ParIva {
        const sin = Number(e?.cantidad) || 0;
        return { sin, con: sin + (Number(e?.impuestos) || 0) };
    }

    private esIngreso(e: Expense): boolean {
        return e.tipoMovimiento?.toString() === '1' || e.esIngreso === true;
    }

    private esEgreso(e: Expense): boolean {
        return e.tipoMovimiento?.toString() === '2' || e.esIngreso === false;
    }

    cambiarModoIva(modo: ModoIva): void {
        this.modoIva = modo;
        this.applyLocalFilters();
    }

    // 🔹 Opciones de Gráficas (Tema Claro)
    chartOptionsTiempo: Highcharts.Options = {};
    chartOptionsArea: Highcharts.Options = {};
    chartOptionsConcepto: Highcharts.Options = {};
    chartOptionsTipo: Highcharts.Options = {};
    chartOptionsMovimiento: Highcharts.Options = {};
    chartOptionsUnidad: Highcharts.Options = {}; // 👈 Nuevo: Gastos por Sucursal

    // 🔹 Configuración Base (Tema Claro)
    private baseTheme: Highcharts.Options = {
        chart: { 
            backgroundColor: 'transparent',
            spacingBottom: 20,
            spacingTop: 10,
            spacingLeft: 10,
            spacingRight: 10
        },
        title: { text: undefined },
        credits: { enabled: false },
        legend: { 
            itemStyle: { color: '#4b5563', fontWeight: 'normal', fontSize: '11px' },
            margin: 10,
            padding: 5
        },
        tooltip: { backgroundColor: '#ffffff', style: { color: '#1f2937' }, borderColor: '#e5e7eb', borderRadius: 8, shadow: true }
    };

    constructor(
        private reportExpensesService: ReportExpensesService,
        private _expensesService: ExpensesService,
        private _changeDetectorRef: ChangeDetectorRef,
        private _excelService: CommonExcelExportService
    ) { }

    ngOnInit(): void {
        this.consultar();
        this._loadCatalogFilters();
    }

    private _loadCatalogFilters(): void {
        this._expensesService.getCatalogos().subscribe(cat => {
            if (cat) {
                this.fullCatalogs = cat;
                this.areas = cat.areas || [];
                this.conceptos = cat.conceptos || [];
                this.tipos = cat.tipos || [];
            }
        });

        // 👈 Nuevo: Cargar Unidades
        this._expensesService.getUnidadesNegocio().subscribe(unidades => {
            this.unidades = unidades || [];
            if (this.allExpenses.length > 0) {
                this.applyLocalFilters();
            }
            this._changeDetectorRef.markForCheck();
        });
    }

    private getNombreArea(id: number, expense?: Expense): string {
        if (expense?.gastoArea) return expense.gastoArea.nombre;
        return this.fullCatalogs?.areas?.find(a => a.areaId === id)?.nombre || 'S/A';
    }

    private getNombreConcepto(id: number, expense?: Expense): string {
        if (expense?.gastoConcepto) return expense.gastoConcepto.nombre;
        return this.fullCatalogs?.conceptos?.find(c => c.conceptoId === id)?.nombre || 'S/C';
    }

    private getNombreTipo(id: number, expense?: Expense): string {
        if (expense?.gastoTipo) return expense.gastoTipo.nombre;
        return this.fullCatalogs?.tipos?.find(t => t.tipoId === id)?.nombre || 'S/T';
    }

    private getNombreSubtipo(id: number, expense?: Expense): string {
        if (expense?.gastoSubtipo) return expense.gastoSubtipo.nombre;
        return this.fullCatalogs?.subtipos?.find(s => s.subtipoId === id)?.nombre || 'S/T';
    }

    private getNombreProveedor(id: any, expense?: Expense): string {
        if (!id) return 'S/P';
        if (typeof id === 'string') return id;
        if (expense?.gastoProveedor) return expense.gastoProveedor.nombre;
        return this.fullCatalogs?.proveedores?.find(p => p.proveedorId === id)?.nombre || 'S/P';
    }

    private getNombreCuenta(id: number, expense?: Expense): string {
        if (expense?.gastoCuenta) return expense.gastoCuenta.nombre;
        return this.fullCatalogs?.cuentas?.find(c => c.cuentaId === id)?.nombre || 'S/C';
    }

    private getNombreFormaPago(id: number, expense?: Expense): string {
        if (expense?.gastoFormaPago) return expense.gastoFormaPago.nombre;
        return this.fullCatalogs?.formasPago?.find(f => f.formaPagoId === id)?.nombre || 'S/F';
    }

    private getNombreUnidad(id: number, expense?: Expense): string {
        if (expense?.gastoUnidad) return expense.gastoUnidad.nombre;
        const found = this.unidades?.find(u => (u.id || u.unidadId) === id);
        if (found) return found.nombre;
        return id ? `Unidad ${id}` : 'S/U';
    }

    /**
     * Se ejecuta al cargar y al presionar el botón "Consultar"
     */
    consultar(): void {
        // Solo refrescamos localmente si ya tenemos los datos base
        if (this.allExpenses.length > 0) {
            this.applyLocalFilters();
            return;
        }

        this.isLoading = true;

        let fetchUnidadId: number | null = 1;
        const SUPER_USER_IDS = [5, 13, 14, 16, 38];

        try {
            const userInformation = JSON.parse(localStorage.getItem('userInformation') || '{}');
            const user = userInformation.usuario || {};
            const userId = user.id || 0;
            const unidad = user.unidadNegocio || userInformation.unidadNegocio || {};
            
            if (SUPER_USER_IDS.includes(userId)) {
                fetchUnidadId = null;
            } else {
                fetchUnidadId = unidad.id || unidad.unidadId || 1;
            }
        } catch (e) { }

        // Obtenemos los gastos crudos para poder hacer cross-filtering real
        this._expensesService.getExpenses(fetchUnidadId).subscribe({
            next: (expenses: Expense[]) => {
                this.allExpenses = expenses;
                this.applyLocalFilters();
                this.isLoading = false;
            },
            error: (err) => {
                console.error('Error al consultar gastos crudos:', err);
                this.isLoading = false;
            }
        });
    }

    private applyLocalFilters(): void {
        if (!this.allExpenses.length) return;

        // 1. Filtrar Lista Maestra por todos los criterios
        const filtered = this.allExpenses.filter(e => {
            const date = moment(e.fecha);
            const matchAnio = date.year() === this.filtroAnio;
            const matchMes = this.filtroMeses.length === 0 || this.filtroMeses.includes(date.month() + 1);
            const matchArea = this.filtroAreas.length === 0 || this.filtroAreas.includes(this.getNombreArea(e.areaId, e));
            const matchConcepto = this.filtroConceptos.length === 0 || this.filtroConceptos.includes(this.getNombreConcepto(e.conceptoId, e));
            const matchTipo = this.filtroTipos.length === 0 || this.filtroTipos.includes(this.getNombreTipo(e.tipoId, e));
            // Filtro de Unidades
            const matchUnidad = this.filtroUnidades === 0 || e.unidadId === this.filtroUnidades;

            // Filtro de Movimiento
            const moveType = e.tipoMovimiento?.toString() || (e.esIngreso ? '1' : '2');
            const matchMovimiento = !this.filtroMovimiento || moveType === this.filtroMovimiento;

            return matchAnio && matchMes && matchArea && matchConcepto && matchTipo && matchMovimiento && matchUnidad;
        });

        this.filteredExpenses = filtered;

        // 2. Agregación Dinámica para KPIs
        this.totalTransacciones = filtered.length;
        this.totalEgresos = filtered
            .filter(e => e.tipoMovimiento?.toString() === '2' || e.esIngreso === false)
            .reduce((acc, curr) => acc + this.importe(curr), 0);
        this.totalIngresos = filtered
            .filter(e => e.tipoMovimiento?.toString() === '1' || e.esIngreso === true)
            .reduce((acc, curr) => acc + this.importe(curr), 0);

        this.totalGastos = this.totalEgresos; // Gasto es sinónimo de Egreso en este contexto
        this.balance = this.totalIngresos - this.totalEgresos;

        this.ingresosPar = sumarPares(filtered.filter(e => this.esIngreso(e)), e => this.parIva(e));
        this.egresosPar = sumarPares(filtered.filter(e => this.esEgreso(e)), e => this.parIva(e));
        this.balancePar = { sin: this.ingresosPar.sin - this.egresosPar.sin, con: this.ingresosPar.con - this.egresosPar.con };

        // 2.1 Desglose por Unidad para KPIs
        this.kpisPorUnidad = [];
        if (this.filtroUnidades === 0) {
            this.unidades.forEach(u => {
                const uId = u.id || u.unidadId;
                const expensesUnidad = filtered.filter(e => e.unidadId === uId);
                
                if (expensesUnidad.length > 0) {
                    const ing = expensesUnidad
                        .filter(e => e.tipoMovimiento?.toString() === '1' || e.esIngreso)
                        .reduce((acc, curr) => acc + this.importe(curr), 0);
                    const egr = expensesUnidad
                        .filter(e => e.tipoMovimiento?.toString() === '2' || !e.esIngreso)
                        .reduce((acc, curr) => acc + this.importe(curr), 0);
                        
                    const ingPar = sumarPares(expensesUnidad.filter(e => this.esIngreso(e)), e => this.parIva(e));
                    const egrPar = sumarPares(expensesUnidad.filter(e => this.esEgreso(e)), e => this.parIva(e));
                    this.kpisPorUnidad.push({
                        nombre: u.nombre || `Unidad ${uId}`,
                        ingresos: ing,
                        egresos: egr,
                        balance: ing - egr,
                        ingresosPar: ingPar,
                        egresosPar: egrPar,
                        balancePar: { sin: ingPar.sin - egrPar.sin, con: ingPar.con - egrPar.con },
                        transacciones: expensesUnidad.length
                    });
                }
            });
        }

        // --- Gráfica Tiempo (Spline con 2 líneas) ---
        const mesesMap: { [key: number]: string } = {
            1: 'Ene', 2: 'Feb', 3: 'Mar', 4: 'Abr', 5: 'May', 6: 'Jun',
            7: 'Jul', 8: 'Ago', 9: 'Sep', 10: 'Oct', 11: 'Nov', 12: 'Dic'
        };
        const tiempoDataIngresos: number[] = [];
        const tiempoDataEgresos: number[] = [];
        const categoriasEjeX: string[] = [];

        for (let i = 1; i <= 12; i++) {
            const sumIngresos = filtered
                .filter(e => moment(e.fecha).month() + 1 === i && (e.tipoMovimiento?.toString() === '1' || e.esIngreso === true))
                .reduce((a, b) => a + this.importe(b), 0);

            const sumEgresos = filtered
                .filter(e => moment(e.fecha).month() + 1 === i && (e.tipoMovimiento?.toString() === '2' || e.esIngreso === false))
                .reduce((a, b) => a + this.importe(b), 0);

            if (sumIngresos > 0 || sumEgresos > 0 || this.filtroMeses.length === 0) {
                categoriasEjeX.push(mesesMap[i]);
                tiempoDataIngresos.push(sumIngresos);
                tiempoDataEgresos.push(sumEgresos);
            }
        }
        // --- Preparación de Datos Agrupados (Área, Concepto, Tipo) ---
        const prepareGroupedData = (getter: (id: number, e: Expense) => string, idField: keyof Expense) => {
            const categoriasSet = new Set<string>();
            filtered.forEach(e => categoriasSet.add(getter.call(this, e[idField] as number, e)));
            const catArray = Array.from(categoriasSet).sort();
            
            const series: any[] = [];
            const isTodos = this.filtroUnidades === 0 && this.unidades.length > 0;

            if (!isTodos) {
                // Caso normal: Un solo Ingreso y un solo Egreso
                const ingData = catArray.map(cat => 
                    filtered.filter(e => getter.call(this, e[idField] as number, e) === cat && (e.tipoMovimiento?.toString() === '1' || e.esIngreso))
                    .reduce((acc, curr) => acc + this.importe(curr), 0)
                );
                const egrData = catArray.map(cat => 
                    filtered.filter(e => getter.call(this, e[idField] as number, e) === cat && (e.tipoMovimiento?.toString() === '2' || e.esIngreso === false))
                    .reduce((acc, curr) => acc + this.importe(curr), 0)
                );
                series.push({ name: `Ingresos (${this.etiquetaIva})`, data: ingData, color: '#10b981', stack: 'ing', type: 'column' });
                series.push({ name: `Egresos (${this.etiquetaIva})`, data: egrData, color: '#f43f5e', stack: 'egr', type: 'column' });
            } else {
                // Caso "Todos": Segmentar por Unidad y usar Stacking
                const unitColors = ['#3b82f6', '#8b5cf6', '#f59e0b', '#06b6d4', '#ec4899', '#84cc16'];
                
                this.unidades.forEach((u, uIdx) => {
                    const uId = u.id || u.unidadId;
                    const uName = u.nombre || `Unidad ${uId}`;
                    const baseColor = unitColors[uIdx % unitColors.length];

                    const ingData = catArray.map(cat => 
                        filtered.filter(e => e.unidadId === uId && getter.call(this, e[idField] as number, e) === cat && (e.tipoMovimiento?.toString() === '1' || e.esIngreso))
                        .reduce((acc, curr) => acc + this.importe(curr), 0)
                    );
                    const egrData = catArray.map(cat => 
                        filtered.filter(e => e.unidadId === uId && getter.call(this, e[idField] as number, e) === cat && (e.tipoMovimiento?.toString() === '2' || e.esIngreso === false))
                        .reduce((acc, curr) => acc + this.importe(curr), 0)
                    );

                    if (ingData.some(v => v > 0)) {
                        series.push({ 
                            name: `${uName} (Ing)`, 
                            data: ingData, 
                            stack: 'ing',
                            color: baseColor,
                            type: 'column'
                        });
                    }
                    if (egrData.some(v => v > 0)) {
                        series.push({ 
                            name: `${uName} (Egr)`, 
                            data: egrData, 
                            stack: 'egr',
                            color: baseColor,
                            opacity: 0.7,
                            type: 'column'
                        });
                    }
                });
            }

            return { categorias: catArray, series };
        };

        const areaGroup = prepareGroupedData(this.getNombreArea, 'areaId');
        const conceptoGroup = prepareGroupedData(this.getNombreConcepto, 'conceptoId');
        const tipoGroup = prepareGroupedData(this.getNombreTipo, 'tipoId');
        const unidadGroup = prepareGroupedData(this.getNombreUnidad, 'unidadId');

        // --- Gráfica Distribución Movimiento ---
        const movimientoData = [
            { name: `Ingresos (${this.etiquetaIva})`, y: this.totalIngresos, color: '#10b981' },
            { name: `Egresos (${this.etiquetaIva})`, y: this.totalEgresos, color: '#f43f5e' }
        ];

        // 3. Re-renderizar (Forzar nuevas referencias para Highcharts)
        this.chartOptionsTiempo = this.buildChartTiempoOptions(categoriasEjeX, tiempoDataIngresos, tiempoDataEgresos);
        this.chartOptionsArea = this.buildChartGroupedOptions('Movimientos por Área', areaGroup);
        this.chartOptionsConcepto = this.buildChartGroupedOptions('Movimientos por Concepto', conceptoGroup);
        this.chartOptionsTipo = this.buildChartGroupedOptions('Movimientos por Tipo', tipoGroup);
        this.chartOptionsUnidad = this.buildChartGroupedOptions('Movimientos por Sucursal', unidadGroup);
        this.chartOptionsMovimiento = this.buildChartMovimientoOptions(movimientoData);

        this._changeDetectorRef.detectChanges();
    }

    private buildChartTiempoOptions(categories: string[], ingresos: number[], egresos: number[]): Highcharts.Options {
        // ... (existing logic, maybe update to show units too if needed, but let's stick to bars first)
        return {
            ...this.baseTheme,
            chart: { type: 'spline', backgroundColor: 'transparent' },
            xAxis: {
                categories: categories,
                labels: { style: { color: '#6b7280' } },
                lineColor: '#d1d5db'
            },
            yAxis: {
                title: { text: null },
                labels: { style: { color: '#6b7280' }, format: '${value:.,0f}' },
                gridLineColor: '#f3f4f6'
            },
            plotOptions: {
                spline: {
                    dataLabels: { enabled: true, format: '${y:.,0f}', style: { color: '#374151', textOutline: 'none', fontWeight: 'bold' } }
                }
            },
            series: [
                {
                    type: 'spline',
                    name: `Ingresos (${this.etiquetaIva})`,
                    data: ingresos,
                    color: '#10b981',
                    lineWidth: 3,
                    marker: { enabled: true, radius: 4 },
                    visible: this.filtroMovimiento !== '2'
                },
                {
                    type: 'spline',
                    name: `Egresos (${this.etiquetaIva})`,
                    data: egresos,
                    color: '#f43f5e',
                    lineWidth: 3,
                    marker: { enabled: true, radius: 4 },
                    visible: this.filtroMovimiento !== '1'
                }
            ]
        };
    }

    private buildChartGroupedOptions(title: string, group: any): Highcharts.Options {
        const isColumn = group.categorias.length <= 5;
        return {
            ...this.baseTheme,
            chart: { 
                type: isColumn ? 'column' : 'bar', 
                backgroundColor: 'transparent' 
            },
            xAxis: {
                categories: group.categorias,
                labels: { style: { color: '#6b7280' } },
                lineColor: '#d1d5db'
            },
            yAxis: {
                title: { text: null },
                labels: { style: { color: '#6b7280' }, format: '${value:.,0f}' },
                gridLineColor: '#f3f4f6'
            },
            tooltip: { 
                ...this.baseTheme.tooltip, 
                valuePrefix: '$', 
                valueDecimals: 2,
                shared: true
            },
            plotOptions: {
                column: { 
                    stacking: 'normal',
                    borderRadius: 4 
                },
                bar: { 
                    stacking: 'normal',
                    borderRadius: 4 
                }
            },
            series: group.series.filter((s: any) => {
                if (this.filtroMovimiento === '1') return s.stack === 'ing';
                if (this.filtroMovimiento === '2') return s.stack === 'egr';
                return true;
            })
        };
    }

    private buildChartMovimientoOptions(data: any[]): Highcharts.Options {
        return {
            ...this.baseTheme,
            chart: { type: 'pie', backgroundColor: 'transparent' },
            title: { text: '' },
            tooltip: { ...this.baseTheme.tooltip, pointFormat: '<b>${point.y:,.2f}</b> ({point.percentage:.1f}%)' },
            plotOptions: {
                pie: {
                    innerSize: '65%',
                    borderWidth: 2,
                    borderColor: '#ffffff',
                    dataLabels: {
                        enabled: true,
                        format: '{point.name}: {point.percentage:.1f}%',
                        style: { color: '#374151', textOutline: 'none', fontWeight: '500' },
                        distance: 10
                    },
                    showInLegend: true,
                    states: {
                        hover: {
                            brightness: 0.1,
                            halo: { size: 9, opacity: 0.1 }
                        }
                    }
                }
            },
            legend: {
                align: 'center',
                verticalAlign: 'bottom',
                layout: 'horizontal',
                itemStyle: { fontSize: '10px' },
                symbolPadding: 5,
                padding: 3
            },
            series: [{
                type: 'pie',
                name: 'Movimientos',
                data: data.filter(d => {
                    if (this.filtroMovimiento === '1') return d.name === 'Ingresos';
                    if (this.filtroMovimiento === '2') return d.name === 'Egresos';
                    return true;
                })
            }]
        };
    }

    public exportToPDF(): void {
        const data = document.getElementById('pdf-content');
        if (data) {
            html2canvas(data, { scale: 2, backgroundColor: '#f9fafb' }).then(canvas => {
                const imgWidth = 208;
                const pageHeight = 295;
                const imgHeight = canvas.height * imgWidth / canvas.width;
                const pdf = new jsPDF('p', 'mm', 'a4');
                pdf.addImage(canvas.toDataURL('image/png'), 'PNG', 0, 0, imgWidth, imgHeight);
                pdf.save(`Reporte-Gastos.pdf`);
            });
        }
    }

    public exportToCSV(): void {
        if (!this.filteredExpenses || this.filteredExpenses.length === 0) return;

        const headers = [
            'Fecha',
            'Descripción',
            'Tipo',
            'Concepto',
            'Subtipo',
            'Área',
            'Proveedor',
            'Cuenta',
            'No. Cuenta',
            'Forma Pago',
            'Factura',
            'Folio Fiscal',
            'Tipo Comprobante',
            'Movimiento',
            'Moneda',
            'Importe sin IVA',
            'Impuestos (IVA)',
            'Importe con IVA',
            'Unidad'
        ];

        const rows = this.filteredExpenses.map(exp => [
            exp.fecha ? new Date(exp.fecha) : '',
            exp.nombreGasto || '',
            this.getNombreTipo(exp.tipoId, exp) || '',
            this.getNombreConcepto(exp.conceptoId, exp) || '',
            this.getNombreSubtipo(exp.subtipoId, exp) || '',
            this.getNombreArea(exp.areaId, exp) || '',
            this.getNombreProveedor(exp.proveedor, exp) || '',
            this.getNombreCuenta(exp.cuentaId, exp) || '',
            exp.numeroCuenta || '',
            this.getNombreFormaPago(exp.formaPagoId, exp) || '',
            exp.factura || '',
            exp.folioFiscal || '',
            exp.tipoComprobante || '',
            (exp.tipoMovimiento?.toString() === '1' || exp.esIngreso) ? 'Ingreso' : 'Egreso',
            exp.moneda || '',
            exp.cantidad || 0,
            exp.impuestos || 0,
            (exp.cantidad || 0) + (exp.impuestos || 0),
            this.getNombreUnidad(exp.unidadId, exp) || ''
        ]);

        try {
            this._excelService.exportTableToExcel('Detalle_Gastos', headers, rows);
        } catch (err) {
            console.error('Error al exportar a Excel:', err);
        }
    }
}