import {
    Component,
    OnDestroy,
    OnInit,
    ViewChild,
    ViewEncapsulation,
    ElementRef,
    NgZone,
} from '@angular/core';
import {
    MatButtonModule
} from '@angular/material/button';
import {
    MatIconModule
} from '@angular/material/icon';
import {
    MatMenuModule
} from '@angular/material/menu';
import {
    MatProgressSpinnerModule
} from '@angular/material/progress-spinner';
import {
    ActivatedRoute,
    Router,
    RouterOutlet
} from '@angular/router';
import {
    FuseFullscreenComponent
} from '@fuse/components/fullscreen';
import {
    TareasCalendarComponent
} from '@fuse/components/calendar';
import {
    FuseLoadingBarComponent
} from '@fuse/components/loading-bar';
import {
    FuseNavigationService,
    FuseVerticalNavigationComponent,
} from '@fuse/components/navigation';
import {
    FuseMediaWatcherService
} from '@fuse/services/media-watcher';
import {
    NavigationService
} from 'app/core/navigation/navigation.service';
import {
    Navigation
} from 'app/core/navigation/navigation.types';
import {
    UserService
} from 'app/core/user/user.service';
import {
    TaskService
} from '@fuse/components/calendar';
import {
    User
} from 'app/core/user/user.types';
import {
    LanguagesComponent
} from 'app/layout/common/languages/languages.component';
import {
    MessagesComponent
} from 'app/layout/common/messages/messages.component';
import {
    NotificationsComponent
} from 'app/layout/common/notifications/notifications.component';
import { AvisosModuloComponent } from 'app/layout/common/notifications/avisos-modulo.component';
import {
    QuickChatComponent
} from 'app/layout/common/quick-chat/quick-chat.component';
import {
    SearchComponent
} from 'app/layout/common/search/search.component';
import {
    ShortcutsComponent
} from 'app/layout/common/shortcuts/shortcuts.component';
import {
    UserComponent
} from 'app/layout/common/user/user.component';
import {
    ServerStatusIndicatorComponent
} from 'app/layout/common/server-status-indicator/server-status-indicator.component';
import {
    Subject,
    takeUntil
} from 'rxjs';
import {
    TaskViewConfigService
} from 'app/modules/admin/dashboards/tasks/services/task-view-config.service';
import {
    CommonModule
} from '@angular/common';
import Swal from 'sweetalert2';
import Calendar from 'tui-calendar';
import 'tui-calendar/dist/tui-calendar.css';
import { FuseConfigService } from '@fuse/services/config';
import { FuseConfig } from '@fuse/services/config/config.types';
import { PersonalManagementService } from 'app/modules/rrhh/personal-management/personal-management.service';
import { ChatNotificationService } from 'app/shared/components/chat-notification/chat-notification.service';
import { ProfileService } from 'app/modules/admin/pages/profile/profile.services';
import { ChatIaService } from 'app/core/services/chat-ia.service';

@Component({
    selector: 'classy-layout',
    templateUrl: './classy.component.html',
    styleUrls: ['./classy.component.scss'],
    encapsulation: ViewEncapsulation.None,
    standalone: true,
    imports: [
        FuseLoadingBarComponent,
        FuseVerticalNavigationComponent,
        NotificationsComponent,
        UserComponent,
        MatIconModule,
        MatButtonModule,
        LanguagesComponent,
        FuseFullscreenComponent,
        SearchComponent,
        ShortcutsComponent,
        MessagesComponent,
        RouterOutlet,
        QuickChatComponent,
        TareasCalendarComponent,
        MatMenuModule,
        MatProgressSpinnerModule,
        CommonModule,
        ServerStatusIndicatorComponent,
        AvisosModuloComponent
    ],
})
export class ClassyLayoutComponent implements OnInit, OnDestroy {
    isScreenSmall: boolean;
    navigation: Navigation;
    user: User;
    isBirthdayToday: boolean = false;
    private _unsubscribeAll: Subject<any> = new Subject<any>();
    misTareas: any[] = [];

    @ViewChild('fullCalendar') calendarComponent: TareasCalendarComponent;
    @ViewChild('tuiCalendarContainer', { static: false }) tuiCalendarContainer: ElementRef;

    googleStatus: any = null;
    calendarEvents: any;
    calendarInstance: any;

    showGoogleModal = false;
    googleEvents: any[] = [];
    isLoadingGoogleEvents = false;

    currentView = 'month';
    currentDateLabel = '';
    newEvent: any;
    showAddEventForm: boolean;
    selectedEventId: any;

    config: FuseConfig;
    isDark: boolean;

    asistenciaStatus: 'ENTRADA' | 'SALIDA' | 'NINGUNO' = 'NINGUNO';
    ubicacionNombre: string = 'Detectando...';
    currentCoords: { lat: number, lon: number, lng?: number, ubicacionNombre?: string } | null = null;
    marcando = false; // un marcaje en camino: evita que un doble clic mande dos
    private ubicacionEn = 0; // cuándo se obtuvieron currentCoords (ms); pasados 2 min se vuelven a pedir al GPS
    locationPermission: 'pending' | 'granted' | 'denied' | 'unavailable' = 'pending';
    constructor(
        private _activatedRoute: ActivatedRoute,
        private _router: Router,
        private _navigationService: NavigationService,
        private _userService: UserService,
        private _fuseMediaWatcherService: FuseMediaWatcherService,
        private _fuseNavigationService: FuseNavigationService,
        private _fuseConfigService: FuseConfigService,
        private tareasService: TaskService,
        private _taskConfigService: TaskViewConfigService,
        private _personalManagementService: PersonalManagementService,
        private _ngZone: NgZone,
        private _chatNotificationService: ChatNotificationService,
        private _profileService: ProfileService,
        private _chatIaService: ChatIaService
    ) { }

    // ----------------------------------------------------------
    // LIFECYCLE
    // ----------------------------------------------------------

    ngOnInit(): void {
        this._fuseConfigService.config$.subscribe((config: FuseConfig) => {
            this.config = config;
            this.isDark = config.scheme === 'dark';
        });

        this._navigationService.navigation$
            .pipe(takeUntil(this._unsubscribeAll))
            .subscribe((navigation: Navigation) => (this.navigation = navigation));

        this._userService.user$
            .pipe(takeUntil(this._unsubscribeAll))
            .subscribe((user: any) => {
                this.user = user['usuario'];
                this._checkBirthday();
            });

        this._fuseMediaWatcherService.onMediaChange$
            .pipe(takeUntil(this._unsubscribeAll))
            .subscribe(({ matchingAliases }) => {
                this.isScreenSmall = !matchingAliases.includes('md');
            });

        this.tareasService.getTasks(Number(this.user.id)).subscribe((data) => {
            this.misTareas = data;
        });

        this.checkGoogleStatus();
        this.checkDailyStatus();
    }

    private _checkBirthday(): void {
        const userId = this.user?.id || this.user?.['usuarioId'];
        if (!userId) return;

        this._profileService.getProfile(Number(userId)).subscribe({
            next: (res: any) => {
                if (res && res.usuarioInformacion && res.usuarioInformacion.fechaNacimiento) {
                    const birthDateStr = res.usuarioInformacion.fechaNacimiento;
                    const today = new Date();
                    
                    const match = birthDateStr.match(/-(\d{2})-(\d{2})/);
                    if (match) {
                        const birthMonth = parseInt(match[1], 10);
                        const birthDay = parseInt(match[2], 10);
                        
                        const currentMonth = today.getMonth() + 1;
                        const currentDay = today.getDate();
                        
                        if (birthMonth === currentMonth && birthDay === currentDay) {
                            this.isBirthdayToday = true;
                        }
                    }
                }
            }
        });
    }

    /**
     * Verifica el estado de asistencia del día en el backend
     */
    checkDailyStatus(): void {
        if (!this.user?.id) return;

        this._personalManagementService.getDailyStatus(Number(this.user.id)).subscribe({
            next: (res: any) => {
                // Asumimos que el backend retorna: { status: 'ENTRADA' | 'SALIDA' | 'NINGUNO', ... }
                // O tal vez retorna el último registro
                // console.log('Regreso API Status:', res);
                if (res && res.status) {
                    this.asistenciaStatus = res.status;
                } else if (res && res.tipo) {
                    // Si retorna el último movimiento registrado
                    this.asistenciaStatus = res.tipo;
                }
            },
            error: (err) => {
                console.warn('No se pudo obtener estado asistencia (posiblemente endpoint no existe aún)', err);
            }
        });
    }

    /**
     * Alternar el modo oscuro
     */
    toggleScheme(): void {
        const scheme = this.isDark ? 'light' : 'dark';
        this._fuseConfigService.config = { scheme };
    }

    /**
     * Alternar el chat global de Rayito IA
     */
    toggleChat(): void {
        this._chatIaService.toggleChat();
    }

    ngOnDestroy(): void {
        this._unsubscribeAll.next(null);
        this._unsubscribeAll.complete();
        if (this.calendarInstance) this.calendarInstance.destroy();
    }

    // ----------------------------------------------------------
    // FUNCIONES
    // ----------------------------------------------------------

    toggleNavigation(name: string): void {
        const navigation = this._fuseNavigationService.getComponent<FuseVerticalNavigationComponent>(name);
        if (navigation) {
            navigation.toggle();
            // User requested that toggling/closing the sidebar also saves configuration
            const config = this._taskConfigService.getConfig();
            this._taskConfigService.saveConfig(config);
        }
    }

    onCalendarMenuOpened(): void {
        setTimeout(() => {
            window.dispatchEvent(new Event('resize'));
        }, 100);
    }

    // ✅ Verifica estado y carga eventos
    checkGoogleStatus(): void {
        this._userService.checkGoogleStatus(Number(this.user.id)).subscribe({
            next: (res) => {
                this.googleStatus = res;

                if (res.isLoggedIn && !res.isExpired) {
                    this._userService.getCalendar(Number(this.user.id)).subscribe({
                        next: (calendar) => {
                            this.calendarEvents = calendar;
                        },
                        error: (err) => console.error('❌ Error al obtener calendario:', err)
                    });
                } else if (res.isExpired) {
                    console.warn('⚠️ Sesión Google expirada.');
                }
            },
            error: (err) => {
                console.error('❌ Error al verificar estado de Google:', err);
                this.googleStatus = { isLoggedIn: false, isExpired: true };
            }
        });
    }

    // ✅ Login manual
    loginWithGoogle(): void {
        if (this.googleStatus?.isLoggedIn && !this.googleStatus?.isExpired) {
            this._chatNotificationService.showSuccess('¡Conectado!', 'Ya estás conectado con Google 😎', 3000);
            return;
        }
        this._userService.loginWithGoogle(Number(this.user.id));
    }

    logoutFromGoogle(): void {
        this._userService.logoutFromGoogle(Number(this.user.id)).subscribe({
            next: () => {
                this._chatNotificationService.showSuccess('¡Desvinculado!', 'Tu cuenta de Google se ha desvinculado con éxito.', 3000);
                this.googleStatus = { isLoggedIn: false, isExpired: true };
                this.calendarEvents = null;
                if (this.calendarInstance) {
                    this.calendarInstance.clear();
                }
            },
            error: (err) => {
                console.error('❌ Error al desvincular Google:', err);
                this._chatNotificationService.showError('Error', 'No se pudo desvincular la cuenta de Google.', 3000);
            }
        });
    }

    // ✅ Modal con TUI Calendar
    openGoogleEventsModal(): void {
        this.showGoogleModal = true;
        if (this.googleStatus?.isLoggedIn && !this.googleStatus?.isExpired) {
            this._userService.getCalendar(Number(this.user.id)).subscribe({
                next: (calendar) => {
                    this.calendarEvents = calendar;
                },
                error: (err) => console.error('❌ Error al obtener calendario:', err)
            });
        }
        setTimeout(() => this.initializeTuiCalendar(), 100);
    }

    closeGoogleEventsModal(): void {
        this.showGoogleModal = false;
        if (this.calendarInstance) {
            this.calendarInstance.destroy();
            this.calendarInstance = null;
        }
    }

    // ✅ Inicializa el TUI Calendar dentro del modal
    initializeTuiCalendar(): void {
        const container = this.tuiCalendarContainer?.nativeElement;
        if (!container) return;

        this.calendarInstance = new Calendar(container, {
            defaultView: this.currentView,
            taskView: false,
            scheduleView: ['time'],
            useCreationPopup: true,  // 🔹 habilita popup de creación
            useDetailPopup: true,    // 🔹 habilita popup de edición
        });


        // ✅ Eventos del calendario
        this.calendarInstance.on('clickSchedule', (event) => this.onEventClick(event));
        this.calendarInstance.on('beforeCreateSchedule', (event) => this.saveNewEvent(event));
        this.calendarInstance.on('beforeUpdateSchedule', (event) => this.onBeforeUpdateSchedule(event));


        this.updateDateLabel();
        this.loadGoogleEventsToCalendar();
    }
    // ✅ Carga eventos de Google
    loadGoogleEventsToCalendar(): void {
        if (!this.calendarEvents || !this.calendarInstance) return;

        const items = this.calendarEvents.items || [];

        const colorMap: { [key: string]: string } = {
            '1': '#a4bdfc',
            '2': '#7ae7bf',
            '3': '#dbadff',
            '4': '#ff887c',
            '5': '#fbd75b',
            '6': '#ffb878',
            '7': '#46d6db',
            '8': '#e1e1e1',
            '9': '#5484ed',
            '10': '#51b749',
            '11': '#dc2127'
        };

        const mappedEvents = items.map((ev: any) => {
            const color = ev.backgroundColor || colorMap[ev.colorId] || '#5484ed';
            const textColor = ev.foregroundColor || '#fff';

            let start = ev.start?.dateTime || ev.start?.date;
            let end = ev.end?.dateTime || ev.end?.date;

            // 🔧 Ajustar el fin si es evento de día completo (allday)
            if (ev.start?.date && ev.end?.date) {
                const adjustedEnd = new Date(end);
                adjustedEnd.setDate(adjustedEnd.getDate() - 1);
                end = adjustedEnd.toISOString().split('T')[0]; // mantener formato YYYY-MM-DD
            }

            return {
                id: ev.id,
                calendarId: '1',
                title: ev.summary || '(Sin título)',
                category: ev.start?.dateTime ? 'time' : 'allday',
                start,
                end,
                location: ev.location || '',
                body: ev.description || '',
                isReadOnly: false,
                bgColor: color,
                borderColor: color,
                color: textColor,
                raw: {
                    htmlLink: ev.htmlLink,
                    creator: ev.creator?.email,
                    organizer: ev.organizer?.email,
                    eventType: ev.eventType
                }
            };
        });

        this.calendarInstance.clear();
        this.calendarInstance.createSchedules(mappedEvents);
        this.updateDateLabel();
    }
    // ✅ Cambia vista (month/week/day)
    changeView(view: 'month' | 'week' | 'day'): void {
        if (this.calendarInstance) {
            this.currentView = view;
            this.calendarInstance.changeView(view, true);
            this.updateDateLabel();
        }
    }
    // ✅ Navegar entre fechas
    prev(): void {
        if (this.calendarInstance) {
            this.calendarInstance.prev();
            this.updateDateLabel();
        }
    }
    next(): void {
        if (this.calendarInstance) {
            this.calendarInstance.next();
            this.updateDateLabel();
        }
    }
    today(): void {
        if (this.calendarInstance) {
            this.calendarInstance.today();
            this.updateDateLabel();
        }
    }
    updateDateLabel(): void {
        if (!this.calendarInstance) return;
        const date = this.calendarInstance.getDate();
        this.currentDateLabel = date.toDate().toLocaleString('es-MX', {
            year: 'numeric',
            month: 'long'
        });
    }
    // 🆕 Cuando el usuario hace clic en un espacio vacío (crear nuevo evento)
    onDayClick(event: any): void {

        this.selectedEventId = null;
        this.showAddEventForm = true;

        // Determinar fechas (usando _date si viene de TUI)
        const start = event.start?._date ? new Date(event.start._date) : new Date();
        const end = event.end?._date ? new Date(event.end._date) : new Date(start.getTime() + 60 * 60 * 1000);

        this.newEvent = {
            title: '',
            description: '',
            location: '',
            start: start.toISOString().slice(0, 16), // formato yyyy-MM-ddTHH:mm
            end: end.toISOString().slice(0, 16),
            allDay: event.isAllDay || false,
        };
    }
    // ✏️ Cuando el usuario hace clic en un evento existente (editar)
    onEventClick(event: any): void {

        const schedule = event.schedule;
        if (!schedule) return;

        this.selectedEventId = schedule.id;
        this.showAddEventForm = true;

        const start = schedule.start?._date || schedule.start;
        const end = schedule.end?._date || schedule.end;

        this.newEvent = {
            title: schedule.title,
            description: schedule.body || '',
            location: schedule.location || '',
            start: new Date(start).toISOString().slice(0, 16),
            end: new Date(end).toISOString().slice(0, 16),
            allDay: schedule.category === 'allday',
        };
    }

    saveNewEvent(event: any) {
        if (!event.title || !event.start || !event.end) {
            this._chatNotificationService.showWarning('Campos incompletos', 'Completa los campos requeridos', 5000);
            return;
        }

        const payload = {
            id: this.selectedEventId,
            title: event.title,
            body: event.description,
            start: new Date(event.start).toISOString(),
            end: new Date(event.end).toISOString(),
            location: event.location,
            category: event.category,
            usuarioId: Number(this.user.id)
        };

        this._userService.createEvent(payload).subscribe({
            next: (res: any) => {
                this._chatNotificationService.showSuccess(
                    'Éxito',
                    this.selectedEventId ? 'Evento actualizado' : 'Evento creado',
                    2000
                );

                // ✅ Ajuste de fechas (restar 1 día a ambas)
                let start = new Date(res.start);
                let end = new Date(res.end);

                // 🔧 Restar siempre un día
                start.setDate(start.getDate() - 1);
                end.setDate(end.getDate() - 1);

                const newEvent = {
                    id: res.id || crypto.randomUUID(),
                    calendarId: res.calendarId || '1',
                    title: res.title || event.title,
                    category: res.category || event.category || 'time',
                    start,
                    end,
                    location: res.location || event.location,
                    bgColor: res.bgColor || '#047bfe',
                    borderColor: res.borderColor || '#047bfe',
                    color: res.color || '#fff'
                };

                // 🗓️ Agregar al calendario localmente
                this.calendarInstance.createSchedules([newEvent]);
                this.calendarInstance.render();

                this.showAddEventForm = false;
                this.selectedEventId = null;
            },
            error: (err) => {
                console.error('Error al guardar evento:', err);
                this._chatNotificationService.showError('Error', 'No se pudo guardar el evento', 5000);
            }
        });
    }


    onBeforeUpdateSchedule(event: any): void {
        const { schedule, changes } = event;

        // Combinar cambios con datos existentes
        const updated = {
            ...schedule,
            ...changes,
            start: changes.start ? changes.start._date : schedule.start,
            end: changes.end ? changes.end._date : schedule.end,
        };

        // 🧠 Construir payload para backend
        const payload = {
            id: updated.id,
            title: updated.title,
            body: updated.description,
            start: new Date(this.newEvent.start).toISOString(),
            end: new Date(this.newEvent.end).toISOString(),
            location: updated.location,
            category: updated.category,
            usuarioId: Number(this.user.id)
        };

        // 🔄 Llamar a tu API (.NET)
        this._userService.createEvent(payload).subscribe({
            next: (response: any) => {
                // ✅ Actualizar en el calendario local
                const isAllDay = response.category === 'allday';
                let start: any;
                let end: any;

                if (isAllDay) {
                    start = response.start; // Ej: '2025-11-07'

                    // ✅ Restamos un día al end porque Google usa el siguiente día como límite
                    const endDate = new Date(response.end);
                    endDate.setDate(endDate.getDate() - 1);
                    end = endDate.toISOString().split('T')[0];
                } else {
                    start = new Date(response.start);
                    end = new Date(response.end);
                }

                this.calendarInstance.updateSchedule(schedule.id, schedule.calendarId, {
                    ...changes,
                    title: response.title,
                    start,
                    end,
                });
            },
            error: (err) => {
                console.error('Error al actualizar evento', err);
                this._chatNotificationService.showError('Error', 'No se pudo actualizar el evento.', 5000);
            },
        });
    }

    solicitarPermisosUbicacion(): void {

        if (!navigator.geolocation) {
            this.locationPermission = 'unavailable';
            return;
        }

        this.estadoPermisoUbicacion().then(estado => this._ngZone.run(() => {

            if (estado === 'denied') {
                this.locationPermission = 'denied';
                this.ubicacionNombre = 'Permiso bloqueado en navegador';
                this._chatNotificationService.showError(
                    'Permiso bloqueado',
                    'Debes habilitar la ubicación manualmente en configuración del navegador.',
                    6000
                );
                return;
            }

            // Ya concedido y con una ubicación reciente: no hay nada que pedir. Si no, se lee el GPS (sin diálogo si ya se concedió).
            if (estado === 'granted' && this.currentCoords && Date.now() - this.ubicacionEn < 2 * 60 * 1000) {
                this.locationPermission = 'granted';
                return;
            }

            this.obtenerUbicacion();
        }));
    }

    /** Estado real del permiso de ubicación en el navegador; sin Permissions API se recuerda si ya se concedió en este equipo. */
    private async estadoPermisoUbicacion(): Promise<PermissionState> {
        try {
            return (await navigator.permissions.query({ name: 'geolocation' as PermissionName })).state;
        } catch {
            return localStorage.getItem('jr.ubicacionConcedida') === '1' ? 'granted' : 'prompt';
        }
    }


    private obtenerUbicacion(): void {

        this.locationPermission = 'pending';
        this.ubicacionNombre = 'Solicitando permiso...';

        const manualTimeout = setTimeout(() => {
            this._ngZone.run(() => {
                if (this.locationPermission === 'pending') {
                    this.locationPermission = 'unavailable';
                    this.ubicacionNombre = 'Tiempo de espera agotado';
                }
            });
        }, 12000);

        const geoOptions: PositionOptions = {
            enableHighAccuracy: true,
            timeout: 10000,
            maximumAge: 0
        };

        navigator.geolocation.getCurrentPosition(
            (position) => {
                clearTimeout(manualTimeout);

                this._ngZone.run(() => {
                    this.locationPermission = 'granted';
                    try { localStorage.setItem('jr.ubicacionConcedida', '1'); } catch { /* sin almacenamiento: se vuelve a consultar el permiso */ }
                    const coords: { lat: number; lon: number; lng: number; ubicacionNombre?: string } = {
                        lat: position.coords.latitude,
                        lon: position.coords.longitude,
                        lng: position.coords.longitude
                    };
                    this.currentCoords = coords;
                    this.ubicacionEn = Date.now();

                    this.ubicacionNombre =
                        `${position.coords.latitude.toFixed(5)}, ${position.coords.longitude.toFixed(5)}`;
                        
                    // Geocodificación inversa simple para mostrar una dirección más amigable
                    fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${position.coords.latitude}&lon=${position.coords.longitude}&zoom=16&addressdetails=1`)
                        .then(res => res.json())
                        .then(data => {
                            // si mientras tanto se pidió otra ubicación, esta dirección ya no corresponde
                            if (data && data.display_name && this.currentCoords === coords) {
                                this._ngZone.run(() => {
                                    // Tomar las primeras partes de la dirección para no hacerlo tan largo
                                    const partes = data.display_name.split(',');
                                    this.ubicacionNombre = partes.slice(0, 3).join(',').trim();
                                    coords.ubicacionNombre = this.ubicacionNombre;
                                });
                            }
                        }).catch(e => console.log('Error reverse geocoding', e));
                });
            },
            (error) => {
                clearTimeout(manualTimeout);

                this._ngZone.run(() => {

                    switch (error.code) {
                        case error.PERMISSION_DENIED:
                            this.locationPermission = 'denied';
                            this.ubicacionNombre = 'Permiso denegado';
                            try { localStorage.removeItem('jr.ubicacionConcedida'); } catch { /* sin almacenamiento */ }
                            break;

                        case error.TIMEOUT:
                            this.locationPermission = 'unavailable';
                            this.ubicacionNombre = 'Tiempo agotado';
                            break;

                        default:
                            this.locationPermission = 'unavailable';
                            this.ubicacionNombre = 'Error al obtener ubicación';
                    }
                });
            },
            geoOptions
        );
    }


    /**
     * Nombre: ejecutarMarcaje
     * Descripción: Gestiona permisos de GPS, obtiene coordenadas y registra asistencia.
     * Parámetros: tipo ('ENTRADA' | 'SALIDA')
     */
    ejecutarMarcaje(tipo: 'ENTRADA' | 'SALIDA'): void {
        if (this.marcando) return;

        // 0. Si ya tenemos coordenadas recientes, usarlas directamente
        if (this.currentCoords && this.locationPermission === 'granted') {
            const coords = {
                lat: this.currentCoords.lat,
                lng: this.currentCoords.lng || this.currentCoords.lon,
                ubicacionNombre: this.currentCoords.ubicacionNombre // la dirección que se mostró en el diálogo; sin ella el servidor la calcula por su cuenta
            };
            this._enviarAlServicio(tipo, coords);
            return;
        }

        // 1. Verificar si el navegador soporta Geolocalización
        if (!navigator.geolocation) {
            this._chatNotificationService.showError('Error', 'Tu navegador no soporta geolocalización. Por favor, usa uno moderno.', 6000);
            return;
        }

        // 2. Opciones de precisión
        const geoOptions = {
            enableHighAccuracy: true, // Alta precisión para GPS de obra
            timeout: 10000,           // 10 segundos máximo de espera
            maximumAge: 0             // No usar ubicaciones en caché
        };

        // 3. Solicitar ubicación (Esto disparará el permiso del navegador si no existe)
        navigator.geolocation.getCurrentPosition(
            (position) => {
                this._ngZone.run(() => {
                    // ÉXITO: Tenemos coordenadas
                    const coords = {
                        lat: position.coords.latitude,
                        lng: position.coords.longitude
                    };
                    this._enviarAlServicio(tipo, coords);
                });
            },
            (error) => {
                this._ngZone.run(() => {
                    // ERROR/DENEGADO: Gestionar según el código de error
                    this._handleLocationError(error);
                });
            },
            geoOptions
        );
    }

    /**
     * Procesa el envío final al servicio de C#
     */
    private _enviarAlServicio(tipo: string, coords: any): void {
        const payload = {
            usuarioId: Number(this.user.id),
            tipo: tipo,
            latitud: coords.lat,
            longitud: coords.lng,
            ubicacionNombre: coords.ubicacionNombre || 'Ubicación detectada por GPS'
        };

        this.marcando = true;
        this._personalManagementService.registrarAsistencia(payload).subscribe({
            next: (res) => {
                this.marcando = false;
                // El API responde 200 con success=false cuando el marcaje no procede (p. ej. una segunda entrada seguida): se avisa
                // y el botón vuelve a reflejar el estado real del día en lugar de quedarse con uno equivocado.
                if (res?.success === false) {
                    this._chatNotificationService.showWarning('No se registró el marcaje', res.message || 'Intenta de nuevo.', 6000);
                    this.checkDailyStatus();
                    return;
                }
                this.asistenciaStatus = tipo === 'ENTRADA' ? 'ENTRADA' : 'NINGUNO';
                console.log('Asistencia registrada correctamente');
            },
            error: (err) => {
                this.marcando = false;
                console.error('Error en el servidor al registrar asistencia', err);
            }
        });
    }

    /**
     * Manejo de errores de permisos y GPS
     */
    private _handleLocationError(error: GeolocationPositionError): void {
        switch (error.code) {
            case error.PERMISSION_DENIED:
                this._chatNotificationService.showError('Permiso Denegado', 'Para marcar asistencia en JR Ingeniería es OBLIGATORIO permitir la ubicación. Por favor, habilítala en la configuración de tu navegador.', 8000);
                break;
            case error.POSITION_UNAVAILABLE:
                this._chatNotificationService.showError('Ubicación No Disponible', 'No se pudo determinar tu ubicación actual. Revisa tu señal de GPS.', 6000);
                break;
            case error.TIMEOUT:
                this._chatNotificationService.showWarning('Tiempo Agotado', 'Se agotó el tiempo esperando la respuesta del GPS.', 5000);
                break;
        }
    }

    abrirMenuYSolicitarPermiso(event: MouseEvent): void {
        this.estadoPermisoUbicacion().then(estado => this._ngZone.run(() => {
            // Concedido (o bloqueado, donde solo se avisa): no se vuelve a pedir ni a explicar
            if (estado !== 'prompt') {
                this.solicitarPermisosUbicacion();
                return;
            }

            Swal.fire({
                title: '📍 Permiso de Ubicación',
                text: 'Para registrar tu asistencia en los proyectos, necesitamos acceder a tu ubicación GPS. Esto garantiza la validez del marcaje de tiempo. ¿Deseas continuar?',
                icon: 'info',
                showCancelButton: true,
                confirmButtonColor: '#4f46e5',
                cancelButtonColor: '#ef4444',
                confirmButtonText: 'Sí, permitir',
                cancelButtonText: 'Cancelar'
            }).then((result) => {
                if (result.isConfirmed) {
                    this.solicitarPermisosUbicacion();
                } else {
                    this.locationPermission = 'denied';
                    this.ubicacionNombre = 'Permiso cancelado por el usuario';
                }
            });
        }));
    }

}
