import { ChangeDetectionStrategy, ChangeDetectorRef, Component, NgZone, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { CalendarioGoogle, CalendarioService, EventoGoogle } from './calendario.service';
import { claveDia, guardarSeleccion, inicioSemana, leerSeleccion, personasDe, sumarDias, tiraDeSemana } from './calendario.utils';
import { NuevoEventoDialogComponent } from './nuevo-evento-dialog/nuevo-evento-dialog.component';
import { CalendarioLateralComponent } from './calendario-lateral/calendario-lateral.component';
import { CalendarioRejillaComponent } from './calendario-rejilla/calendario-rejilla.component';
import { CalendarioAgendaComponent } from './calendario-agenda/calendario-agenda.component';
import { CalendarioDetalleComponent } from './calendario-detalle/calendario-detalle.component';

export type VistaCalendario = 'semana' | 'agenda' | 'dia';

/** Por debajo de este ancho (px) la pantalla se arma como celular y arranca en vista Día. */
const ANCHO_CELULAR = 600;

/** Calendario de Google del usuario: semana en horas, agenda o día, con detalle del evento y sus calendarios propios y compartidos. */
@Component({
    selector: 'calendario-page',
    standalone: true,
    imports: [
        CommonModule, MatButtonModule, MatIconModule,
        CalendarioLateralComponent, CalendarioRejillaComponent, CalendarioAgendaComponent, CalendarioDetalleComponent,
    ],
    changeDetection: ChangeDetectionStrategy.OnPush,
    templateUrl: './calendario.component.html',
})
export class CalendarioComponent implements OnInit, OnDestroy {
    vista: VistaCalendario = 'semana';
    semana = inicioSemana(new Date());
    diaActual = new Date();
    ahora = new Date();
    calendarios: CalendarioGoogle[] = [];
    eventos: EventoGoogle[] = [];
    /** Los de `eventos` que no quedan ocultos por el filtro de personas. */
    eventosVisibles: EventoGoogle[] = [];
    personas: { correo: string; nombre: string }[] = [];
    personasOcultas = new Set<string>();
    eventoElegido: EventoGoogle | null = null;
    detalleAbierto = false;
    lateralAbierto = false;
    cargando = false;
    error = '';
    /** 409 de Google: hay que volver a conectar la cuenta, reintentar no sirve. */
    errorDeConexion = false;

    private reloj?: ReturnType<typeof setInterval>;

    constructor(
        private calendario: CalendarioService,
        private cdr: ChangeDetectorRef,
        private dialog: MatDialog,
        private snackBar: MatSnackBar,
        private zone: NgZone
    ) {}

    /** Ancho de la ventana; se separa para poder probar el arranque en celular. */
    anchoVentana(): number {
        return window.innerWidth;
    }

    ngOnInit(): void {
        this.vista = this.anchoVentana() < ANCHO_CELULAR ? 'dia' : 'semana';
        // Fuera de la zona para no dejarla «inestable» (pruebas, SSR); solo entra a la zona al refrescar la hora.
        this.zone.runOutsideAngular(() => {
            this.reloj = setInterval(() => this.zone.run(() => { this.ahora = new Date(); this.cdr.markForCheck(); }), 60000);
        });
        this.cargarCalendarios();
    }

    ngOnDestroy(): void {
        clearInterval(this.reloj);
    }

    // ---------- Datos derivados ----------

    get dias(): Date[] {
        return this.vista === 'dia' ? [this.diaActual] : tiraDeSemana(this.semana);
    }

    get tira(): { fecha: Date; hoy: boolean; elegido: boolean; colores: string[] }[] {
        const hoy = claveDia(this.ahora);
        const actual = claveDia(this.diaActual);
        return tiraDeSemana(this.semana).map(fecha => {
            const k = claveDia(fecha);
            const colores = [...new Set(this.eventos.filter(e => claveDia(new Date(e.inicio)) === k).map(e => e.color))].slice(0, 3);
            return { fecha, hoy: k === hoy, elegido: k === actual, colores };
        });
    }

    get conteos(): Record<string, number> {
        const c: Record<string, number> = {};
        for (const e of this.eventos) c[e.calendarioId] = (c[e.calendarioId] ?? 0) + 1;
        return c;
    }

    get hayCalendariosSeleccionados(): boolean {
        return this.calendarios.some(c => c.seleccionado);
    }

    get rangoTexto(): string {
        if (this.vista === 'dia') {
            return this.diaActual.toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long' });
        }
        const fin = sumarDias(this.semana, 6);
        const mes = (d: Date) => d.toLocaleDateString('es-MX', { month: 'short' }).replace('.', '');
        return `${this.semana.getDate()} ${mes(this.semana)} – ${fin.getDate()} ${mes(fin)} ${fin.getFullYear()}`;
    }

    get delDiaElegido(): EventoGoogle[] {
        if (!this.eventoElegido) return [];
        const k = claveDia(new Date(this.eventoElegido.inicio));
        return this.eventos.filter(e => !e.esTodoElDia && claveDia(new Date(e.inicio)) === k);
    }

    get nombreCalendarioElegido(): string {
        return this.calendarios.find(c => c.id === this.eventoElegido?.calendarioId)?.nombre ?? '';
    }

    // ---------- Navegación ----------

    cambiarVista(v: VistaCalendario): void {
        this.vista = v;
        this.cdr.markForCheck();
    }

    /** Flechas: un día en la vista Día, una semana en las demás. */
    mover(delta: number): void {
        if (this.vista === 'dia') this.irA(sumarDias(this.diaActual, delta));
        else this.irA(sumarDias(this.diaActual, delta * 7));
    }

    irAHoy(): void {
        this.irA(new Date());
    }

    irA(fecha: Date): void {
        this.diaActual = fecha;
        const nueva = inicioSemana(fecha);
        if (claveDia(nueva) !== claveDia(this.semana)) {
            this.semana = nueva;
            this.cargarEventos();
        } else {
            this.cdr.markForCheck();
        }
    }

    // ---------- Selección y paneles ----------

    elegir(e: EventoGoogle): void {
        this.eventoElegido = e;
        this.detalleAbierto = true;
        this.cdr.markForCheck();
    }

    cerrarDetalle(): void {
        this.detalleAbierto = false;
        this.cdr.markForCheck();
    }

    /** Muestra u oculta a una persona; un evento sin invitados nunca se oculta. */
    alternarPersona(correo: string): void {
        const nuevo = new Set(this.personasOcultas);
        if (!nuevo.delete(correo)) nuevo.add(correo);
        this.personasOcultas = nuevo;
        this.recalcular();
        this.cdr.markForCheck();
    }

    private recalcular(): void {
        this.personas = personasDe(this.eventos);
        const oculta = (correo: string | null) => this.personasOcultas.has((correo ?? '').trim().toLowerCase());
        this.eventosVisibles = this.eventos.filter(e => !e.asistentes?.length || !e.asistentes.every(a => oculta(a.correo)));
    }

    alternarCalendario(cal: CalendarioGoogle): void {
        cal.seleccionado = !cal.seleccionado;
        guardarSeleccion(this.calendarios.filter(c => c.seleccionado).map(c => c.id));
        this.cargarEventos();
    }

    // ---------- Nuevo evento ----------

    obtenerCalendarioPorDefecto(): string {
        const escribiblesMis = this.calendarios.filter(c => c.seleccionado && c.rol === 'owner');
        if (escribiblesMis.length > 0) return escribiblesMis[0].id;

        const escribiblesOtros = this.calendarios.filter(c => c.seleccionado && (c.rol === 'owner' || c.rol === 'writer'));
        if (escribiblesOtros.length > 0) return escribiblesOtros[0].id;

        const todos = this.calendarios.filter(c => c.rol === 'owner' || c.rol === 'writer');
        return todos.length > 0 ? todos[0].id : '';
    }

    /** Abre el diálogo de nuevo evento; sin fecha usa hoy a las 9:00. */
    abrirNuevoEvento(fechaInicio?: Date): void {
        const inicio = fechaInicio ?? this.nueveDe(this.diaActual);
        const ref = this.dialog.open(NuevoEventoDialogComponent, {
            width: '32rem',
            maxWidth: '95vw',
            data: {
                calendarios: this.calendarios,
                calendarioPorDefectoId: this.obtenerCalendarioPorDefecto(),
                fechaInicio: inicio,
            },
        });

        ref.afterClosed().subscribe((creado) => {
            if (creado) {
                this.snackBar.open('Evento creado exitosamente.', 'Cerrar', { duration: 3000 });
                this.cargarEventos();
            }
        });
    }

    /** Clic en un hueco de la rejilla: fecha y hora ya vienen redondeadas. */
    crearEn(fecha: Date): void {
        this.abrirNuevoEvento(fecha);
    }

    private nueveDe(d: Date): Date {
        const r = new Date(d);
        r.setHours(9, 0, 0, 0);
        return r;
    }

    // ---------- Carga ----------

    reintentar(): void {
        this.cargarCalendarios();
    }

    cargarCalendarios(): void {
        this.cargando = true;
        this.error = '';
        this.errorDeConexion = false;
        this.cdr.markForCheck();
        this.calendario.calendarios().subscribe({
            next: lista => {
                const seleccion = leerSeleccion(lista);
                this.calendarios = lista.map(c => ({ ...c, seleccionado: seleccion.includes(c.id) }));
                this.cargarEventos();
            },
            error: (err: HttpErrorResponse) => this.mostrarError(err),
        });
    }

    cargarEventos(): void {
        this.eventos = [];
        this.recalcular();
        const ids = this.calendarios.filter(c => c.seleccionado).map(c => c.id);
        if (ids.length === 0) {
            this.cargando = false;
            this.eventoElegido = null;
            this.cdr.markForCheck();
            return;
        }
        this.cargando = true;
        this.error = '';
        this.errorDeConexion = false;
        this.cdr.markForCheck();
        this.calendario.eventos(this.semana, sumarDias(this.semana, 7), ids).subscribe({
            next: evs => {
                this.eventos = evs;
                this.recalcular();
                this.cargando = false;
                this.elegirPorDefecto();
                this.cdr.markForCheck();
            },
            error: (err: HttpErrorResponse) => this.mostrarError(err),
        });
    }

    /** Conserva el evento elegido si sigue en la semana; si no, toma el primero de hoy (o el primero de la semana). */
    private elegirPorDefecto(): void {
        const sigue = this.eventoElegido && this.eventos.find(e => e.id === this.eventoElegido!.id);
        if (sigue) {
            this.eventoElegido = sigue;
            return;
        }
        const hoy = claveDia(this.ahora);
        const conHora = this.eventosVisibles.filter(e => !e.esTodoElDia);
        this.eventoElegido = conHora.find(e => claveDia(new Date(e.inicio)) === hoy) ?? conHora[0] ?? this.eventosVisibles[0] ?? null;
        this.detalleAbierto = false;
    }

    private mostrarError(err: HttpErrorResponse): void {
        this.eventos = [];
        this.recalcular();
        this.eventoElegido = null;
        this.cargando = false;
        this.errorDeConexion = err.status === 409;
        this.error = this.errorDeConexion
            ? (err.error?.mensaje || 'Conecta tu cuenta de Google para ver tu calendario.')
            : 'No se pudo cargar el calendario. Intenta de nuevo.';
        this.cdr.markForCheck();
    }
}
