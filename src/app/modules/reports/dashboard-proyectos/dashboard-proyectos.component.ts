import { FiltrosColapsablesComponent } from 'app/shared/components/filtros-colapsables/filtros-colapsables.component';
import { Component, OnInit, OnDestroy, ChangeDetectorRef, ViewChild, ElementRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ChatIaService } from 'app/core/services/chat-ia.service';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { MatInputModule } from '@angular/material/input';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatNativeDateModule } from '@angular/material/core';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { HttpClient } from '@angular/common/http';
import { HighchartsChartModule } from 'highcharts-angular';
import * as Highcharts from 'highcharts';
import { environment } from 'environments/environment';
import { EngineeringService } from '../../admin/engineering/engineering.service';
import { DashboardDetalleDialogComponent } from './dialogs/dashboard-detalle-dialog.component';

@Component({
    selector: 'app-dashboard-proyectos',
    standalone: true,
    imports: [
        CommonModule,
        FormsModule,
        MatButtonModule,
        MatIconModule,
        MatFormFieldModule,
        MatSelectModule,
        MatInputModule,
        MatDatepickerModule,
        MatNativeDateModule,
        MatTooltipModule,
        MatDialogModule,
        HighchartsChartModule,
        FiltrosColapsablesComponent
    ],
    templateUrl: './dashboard-proyectos.component.html'
})
export class DashboardProyectosComponent implements OnInit, OnDestroy {
    Highcharts: typeof Highcharts = Highcharts;
    proyectos: any[] = [];
    selectedProyectoId: number = 0;
    fechaInicio: Date | null = null;
    fechaFin: Date | null = null;
    
    // Filtros adicionales por empresa y tipo de proyecto
    empresas: string[] = [];
    tiposProyecto: string[] = [];
    selectedEmpresa: string = '';
    selectedTipoProyecto: string = '';

    metadata: any = {
        proyecto: 'Todos',
        liderProyecto: 'Todos',
        fechaInicio: '-',
        fechaFin: '-',
        duracion: '-',
        diasLaborables: '-',
        nombreCliente: 'Todos'
    };

    tareasVencenHoy: any[] = [];
    tareasAtrasadas: any[] = [];
    todasLasTareas: any[] = [];
    eisenhower: any[] = [];
    progresoGeneral: number = 0;
    isLoading: boolean = false;

    cotizaciones: any = {};
    proyectosResumen: any = {};

    // Highcharts options
    chartPrioridades: Highcharts.Options = {};
    chartResponsables: Highcharts.Options = {};
    chartEstados: Highcharts.Options = {};

    // Nuevos Highcharts para Cotizaciones y Proyectos
    chartCotizacionesEstado: Highcharts.Options = {};
    chartCotizacionesTipo: Highcharts.Options = {};
    chartCotizacionesEmpresa: Highcharts.Options = {};
    chartUtilidadVsCotizada: Highcharts.Options = {};

    constructor(
        private _http: HttpClient,
        private _engineeringService: EngineeringService,
        private _cdr: ChangeDetectorRef,
        private _dialog: MatDialog,
        private _chatIaService: ChatIaService
    ) {}

    ngOnInit(): void {
        this.loadProyectos();
        this.onBuscar();
    }

    ngOnDestroy(): void {
        this._chatIaService.clearContext();
    }

    loadProyectos(): void {
        this._engineeringService.getSeguimientos().subscribe({
            next: (res) => {
                this.proyectos = res || [];
                // Obtener lista única de empresas
                this.empresas = Array.from(new Set(this.proyectos.map(p => p.empresa).filter(Boolean))).sort() as string[];
                // Obtener lista única de tipos de proyecto
                this.tiposProyecto = Array.from(new Set(this.proyectos.map(p => p.tipo).filter(Boolean))).sort() as string[];
                this._cdr.markForCheck();
            },
            error: (err) => console.error('Error al cargar proyectos:', err)
        });
    }

    onBuscar(): void {
        this.isLoading = true;

        let params: any = {};
        if (this.selectedProyectoId > 0) {
            params.idSeguimiento = this.selectedProyectoId;
        }
        if (this.fechaInicio) {
            params.fechaInicio = this.fechaInicio.toISOString();
        }
        if (this.fechaFin) {
            params.fechaFin = this.fechaFin.toISOString();
        }
        if (this.selectedEmpresa) {
            params.empresa = this.selectedEmpresa;
        }
        if (this.selectedTipoProyecto) {
            params.tipoProyecto = this.selectedTipoProyecto;
        }

        this._http.get<any>(`${environment.apiUrl}/ReportDashboard/dashboard-proyectos`, { params }).subscribe({
            next: (res) => {
                this.isLoading = false;
                if (res) {
                    this.metadata = res.metadata || {};
                    this.tareasVencenHoy = res.tareasVencenHoy || [];
                    this.tareasAtrasadas = res.tareasAtrasadas || [];
                    this.todasLasTareas = res.todasLasTareas || [];
                    this.eisenhower = res.eisenhowerMatrix || [];
                    this.progresoGeneral = res.progresoGeneralTareas || 0;
                    this.cotizaciones = res.cotizaciones || {};
                    this.proyectosResumen = res.proyectos || {};

                    this.buildCharts(res);
                    this.actualizarContextoIa();
                }
                this._cdr.markForCheck();
            },
            error: (err) => {
                this.isLoading = false;
                console.error(err);
                this._cdr.markForCheck();
            }
        });
    }

    actualizarContextoIa(): void {
        const datos = this.obtenerContextoJson();
        this._chatIaService.setContext('Dashboard de Proyectos', datos);
    }

    clearFilters(): void {
        this.selectedProyectoId = 0;
        this.fechaInicio = null;
        this.fechaFin = null;
        this.selectedEmpresa = '';
        this.selectedTipoProyecto = '';
        this.onBuscar();
    }

    getEisenhowerColor(cuadrante: string): string {
        switch (cuadrante) {
            case 'Haz Primero': return '#ef4444'; // Red
            case 'Programar': return '#3b82f6'; // Blue
            case 'Delegar': return '#10b981'; // Green
            case 'No Hacer': return '#64748b'; // Slate
            default: return '#6366f1';
        }
    }

    getEisenhowerBg(cuadrante: string): string {
        switch (cuadrante) {
            case 'Haz Primero': return 'bg-red-50 text-red-700 border-red-200 cursor-pointer hover:shadow-md transition-shadow';
            case 'Programar': return 'bg-blue-50 text-blue-700 border-blue-200 cursor-pointer hover:shadow-md transition-shadow';
            case 'Delegar': return 'bg-emerald-50 text-emerald-700 border-emerald-200 cursor-pointer hover:shadow-md transition-shadow';
            case 'No Hacer': return 'bg-slate-50 text-slate-700 border-slate-200 cursor-pointer hover:shadow-md transition-shadow';
            default: return 'bg-slate-50 text-slate-700';
        }
    }

    getPrioridadBadge(prioridad: string): string {
        const p = prioridad?.toLowerCase() || '';
        if (p.includes('alta') || p.includes('urgente')) return 'bg-red-100 text-red-800';
        if (p.includes('baja')) return 'bg-slate-100 text-slate-800';
        return 'bg-blue-100 text-blue-800';
    }

    // Abre el diálogo detallado según el cuadrante o listado clickeado
    openDetalle(titulo: string, tipo: string): void {
        let listadoFiltrado: any[] = [];
        const sourceList = this.todasLasTareas || [];

        if (tipo === 'vencen-hoy') {
            listadoFiltrado = this.tareasVencenHoy;
        } else if (tipo === 'atrasadas') {
            listadoFiltrado = this.tareasAtrasadas;
        } else if (tipo === 'eisenhower') {
            const cuadranteName = titulo;
            if (cuadranteName === 'Haz Primero') {
                listadoFiltrado = sourceList.filter(t => (t.prioridad === 'Alta' || t.prioridad === 'Muy Alta' || t.prioridad === 'IMPORTANTE URGENTE') && t.estado !== 'Completado');
            } else if (cuadranteName === 'Programar') {
                listadoFiltrado = sourceList.filter(t => (t.prioridad === 'Media' || t.prioridad === 'IMPORTANTE NO URGENTE') && t.estado !== 'Completado');
            } else if (cuadranteName === 'Delegar') {
                listadoFiltrado = sourceList.filter(t => (t.prioridad === 'Baja' || t.prioridad === 'NO IMPORTANTE URGENTE') && t.estado !== 'Completado');
            } else {
                listadoFiltrado = sourceList.filter(t => t.prioridad === 'Muy Baja' || t.prioridad === 'NO IMPORTANTE NO URGENTE' || t.estado === 'Completado');
            }
        } else if (tipo === 'prioridad') {
            // El título viene formateado como "Prioridad: X"
            const prioridadRequerida = titulo.replace('Prioridad:', '').trim().toLowerCase();
            listadoFiltrado = sourceList.filter(t => t.prioridad?.toLowerCase() === prioridadRequerida);
        } else if (tipo === 'responsable') {
            // El título viene formateado como "Tareas de X"
            const responsableRequerido = titulo.replace('Tareas de', '').trim().toLowerCase();
            listadoFiltrado = sourceList.filter(t => t.responsable?.toLowerCase().includes(responsableRequerido));
        } else if (tipo === 'estado') {
            // El título viene formateado como "Estado: X"
            const estadoRequerido = titulo.replace('Estado:', '').trim().toLowerCase();
            listadoFiltrado = sourceList.filter(t => t.estado?.toLowerCase() === estadoRequerido);
        }

        this._dialog.open(DashboardDetalleDialogComponent, {
            width: '90vw',
            maxWidth: '1000px',
            data: {
                titulo: titulo,
                tareas: listadoFiltrado
            }
        });
    }

    private buildCharts(data: any): void {
        const self = this;
        // 1. Prioridades (Highcharts Horizontal Bar)
        const prioLabels = (data.prioridadesGrafico || []).map((x: any) => x.label);
        const prioValues = (data.prioridadesGrafico || []).map((x: any) => x.cantidad);
        
        this.chartPrioridades = {
            chart: { type: 'bar', height: 260, width: null as any, backgroundColor: 'transparent', reflow: true },
            title: { text: '' },
            xAxis: { categories: prioLabels, gridLineWidth: 0 },
            yAxis: { title: { text: '' }, tickInterval: 1 },
            legend: { enabled: false },
            credits: { enabled: false },
            plotOptions: {
                bar: {
                    borderRadius: 6,
                    colorByPoint: true,
                    colors: ['#ef4444', '#f59e0b', '#3b82f6', '#64748b'],
                    cursor: 'pointer',
                    point: {
                        events: {
                            click: function() {
                                self.openDetalle(`Prioridad: ${this.category}`, 'prioridad');
                            }
                        }
                    }
                }
            },
            series: [{
                name: 'Tareas',
                type: 'bar',
                data: prioValues
            }] as any
        };

        // 2. Responsables (Highcharts Column)
        const respLabels = (data.responsablesGrafico || []).map((x: any) => x.label);
        const respValues = (data.responsablesGrafico || []).map((x: any) => x.cantidad);

        this.chartResponsables = {
            chart: { type: 'column', height: 260, width: null as any, backgroundColor: 'transparent', reflow: true },
            title: { text: '' },
            xAxis: { categories: respLabels, labels: { rotation: -45 } },
            yAxis: { title: { text: '' }, tickInterval: 1 },
            legend: { enabled: false },
            credits: { enabled: false },
            plotOptions: {
                column: {
                    borderRadius: 6,
                    color: '#6366f1',
                    cursor: 'pointer',
                    point: {
                        events: {
                            click: function() {
                                self.openDetalle(`Tareas de ${this.category}`, 'responsable');
                            }
                        }
                    }
                }
            },
            series: [{
                name: 'Tareas',
                type: 'column',
                data: respValues
            }] as any
        };

        // 3. Estados (Highcharts Pie/Donut)
        const estData = (data.estadosGrafico || []).map((x: any) => ({
            name: x.label,
            y: x.cantidad
        }));

        this.chartEstados = {
            chart: { type: 'pie', height: 260, width: null as any, backgroundColor: 'transparent', reflow: true },
            title: { text: '' },
            credits: { enabled: false },
            plotOptions: {
                pie: {
                    innerSize: '60%',
                    cursor: 'pointer',
                    dataLabels: { enabled: false },
                    showInLegend: true,
                    point: {
                        events: {
                            click: function() {
                                self.openDetalle(`Estado: ${this.name}`, 'estado');
                            }
                        }
                    }
                }
            },
            legend: { align: 'center', verticalAlign: 'bottom', layout: 'horizontal' },
            series: [{
                name: 'Tareas',
                type: 'pie',
                data: estData
            }] as any
        };

        // 4. Cotizaciones por Estado (Donut Chart)
        const cot = data.cotizaciones || {};
        this.chartCotizacionesEstado = {
            chart: { type: 'pie', height: 260, backgroundColor: 'transparent', reflow: true },
            title: { text: '' },
            credits: { enabled: false },
            plotOptions: {
                pie: {
                    innerSize: '65%',
                    dataLabels: { enabled: true, format: '{point.name}: {point.percentage:.1f}%' },
                    showInLegend: true
                }
            },
            series: [{
                name: 'Cotizaciones',
                type: 'pie',
                data: [
                    { name: 'En Proceso', y: cot.totalEnProceso || 0, color: '#f59e0b' },
                    { name: 'Aprobadas', y: cot.totalAprobadas || 0, color: '#10b981' },
                    { name: 'Rechazadas', y: cot.totalRechazadas || 0, color: '#ef4444' }
                ]
            }] as any
        };

        // 5. Cotizaciones por Tipo de Proyecto (Column Chart)
        const tipos = cot.cotizacionesPorTipo || [];
        const tipoLabels = tipos.map((t: any) => t.grupo);
        const tipoTotales = tipos.map((t: any) => t.montoTotal);
        const tipoAprobados = tipos.map((t: any) => t.montoAprobado);

        this.chartCotizacionesTipo = {
            chart: { type: 'column', height: 260, backgroundColor: 'transparent', reflow: true },
            title: { text: '' },
            xAxis: { categories: tipoLabels },
            yAxis: { title: { text: 'Monto ($ MXN)' } },
            credits: { enabled: false },
            plotOptions: { column: { borderRadius: 4 } },
            series: [
                { name: 'Monto Total Cotizado', type: 'column', data: tipoTotales, color: '#6366f1' },
                { name: 'Monto Aprobado', type: 'column', data: tipoAprobados, color: '#10b981' }
            ] as any
        };

        // 6. Cotizaciones por Empresa (Bar Chart)
        const emp = (cot.cotizacionesPorEmpresa || []).slice(0, 8);
        const empLabels = emp.map((e: any) => e.grupo);
        const empTotales = emp.map((e: any) => e.montoTotal);

        this.chartCotizacionesEmpresa = {
            chart: { type: 'bar', height: 260, backgroundColor: 'transparent', reflow: true },
            title: { text: '' },
            xAxis: { categories: empLabels },
            yAxis: { title: { text: 'Monto ($ MXN)' } },
            credits: { enabled: false },
            plotOptions: { bar: { borderRadius: 4, color: '#3b82f6' } },
            series: [{ name: 'Monto Cotizado', type: 'bar', data: empTotales }] as any
        };

        // 7. Utilidad Cotizada (Esperada) vs Real (Column Chart)
        const proy = data.proyectos || {};
        this.chartUtilidadVsCotizada = {
            chart: { type: 'column', height: 260, backgroundColor: 'transparent', reflow: true },
            title: { text: '' },
            xAxis: { categories: ['Utilidad Esperada (Cotizada)', 'Utilidad Real'] },
            yAxis: { title: { text: 'Monto ($ MXN)' } },
            credits: { enabled: false },
            plotOptions: { column: { borderRadius: 6, colorByPoint: true, colors: ['#3b82f6', '#10b981'] } },
            series: [{
                name: 'Monto',
                type: 'column',
                data: [proy.utilidadEsperadaTotal || 0, proy.utilidadRealTotal || 0]
            }] as any
        };
    }

    // ============================================
    // 🤖 AGENTE DE IA CHAT FLOTANTE
    // ============================================
    @ViewChild('chatHistoryContainer') chatHistoryContainer!: ElementRef<HTMLDivElement>;

    isChatOpen = false;
    chatInput = '';
    isChatLoading = false;
    chatMessages: Array<{ sender: 'user' | 'ia'; text: string; timestamp: Date }> = [];
    
    quickSuggestions: string[] = [
        'Resumen de cotizaciones aprobadas',
        '¿Cuáles tareas están atrasadas?',
        'Dime la desviación de utilidad de obra',
        'Resumen de incidencias recientes'
    ];

    toggleChat(): void {
        this.isChatOpen = !this.isChatOpen;
        this._cdr.markForCheck();
        if (this.isChatOpen) {
            setTimeout(() => this.scrollToBottom(), 50);
        }
    }

    sendSuggestion(text: string): void {
        this.chatInput = text;
        this.sendChatMessage();
    }

    sendChatMessage(): void {
        const query = this.chatInput.trim();
        if (!query || this.isChatLoading) return;

        this.chatMessages.push({
            sender: 'user',
            text: query,
            timestamp: new Date()
        });

        this.chatInput = '';
        this.isChatLoading = true;
        this._cdr.markForCheck();
        setTimeout(() => this.scrollToBottom(), 50);

        const contexto = this.obtenerContextoJson();

        this._http.post<any>(`${environment.apiUrl}/ReportDashboard/chat-agente-ia`, {
            contextoJson: contexto,
            pregunta: query,
            moduloName: 'Dashboard de Proyectos'
        }).subscribe({
            next: (res) => {
                this.isChatLoading = false;
                this.chatMessages.push({
                    sender: 'ia',
                    text: res?.respuesta || 'No he podido obtener una respuesta.',
                    timestamp: new Date()
                });
                this._cdr.markForCheck();
                setTimeout(() => this.scrollToBottom(), 50);
            },
            error: (err) => {
                this.isChatLoading = false;
                this.chatMessages.push({
                    sender: 'ia',
                    text: 'Ocurrió un error al procesar tu pregunta. Por favor, intenta de nuevo.',
                    timestamp: new Date()
                });
                console.error(err);
                this._cdr.markForCheck();
                setTimeout(() => this.scrollToBottom(), 50);
            }
        });
    }

    private obtenerContextoJson(): string {
        const datos = {
            metadata: this.metadata,
            resumenTareas: {
                totalVencenHoy: this.tareasVencenHoy.length,
                totalAtrasadas: this.tareasAtrasadas.length,
                progresoGeneral: this.progresoGeneral
            },
            eisenhower: this.eisenhower,
            cotizaciones: {
                totalRealizadas: this.cotizaciones.totalRealizadas,
                montoTotalRealizado: this.cotizaciones.montoTotalRealizado,
                totalAprobadas: this.cotizaciones.totalAprobadas,
                montoTotalAprobado: this.cotizaciones.montoTotalAprobado,
                totalRechazadas: this.cotizaciones.totalRechazadas,
                montoTotalRechazado: this.cotizaciones.montoTotalRechazado,
                tiempoPromedioLevantamientoACotizacion: this.cotizaciones.tiempoPromedioLevantamientoACotizacion,
                tiempoPromedioCotizacionAAprobacion: this.cotizaciones.tiempoPromedioCotizacionAAprobacion
            },
            proyectos: {
                enEjecucion: this.proyectosResumen.proyectosEnEjecucion,
                detenidos: this.proyectosResumen.proyectosDetenidos,
                porEjecutar: this.proyectosResumen.proyectosPorEjecutar,
                utilidadEsperadaTotal: this.proyectosResumen.utilidadEsperadaTotal,
                utilidadRealTotal: this.proyectosResumen.utilidadRealTotal,
                desviacionUtilidad: (this.proyectosResumen.utilidadRealTotal || 0) - (this.proyectosResumen.utilidadEsperadaTotal || 0),
                cumplimientoCronograma: this.proyectosResumen.cumplimientoCronogramaPorcentaje
            },
            incidencias: (this.proyectosResumen.incidencias || []).map((i: any) => ({
                empresa: i.empresa,
                actividad: i.actividad,
                tipoIncidencia: i.tipoIncidencia,
                razonDetenido: i.razonDetenido,
                fecha: i.fecha
            }))
        };
        return JSON.stringify(datos);
    }

    private scrollToBottom(): void {
        try {
            if (this.chatHistoryContainer) {
                const element = this.chatHistoryContainer.nativeElement;
                element.scrollTop = element.scrollHeight;
            }
        } catch (err) {}
    }
}
