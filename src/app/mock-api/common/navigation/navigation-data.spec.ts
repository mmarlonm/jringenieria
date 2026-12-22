import {
    defaultNavigation,
    compactNavigation,
    futuristicNavigation,
    horizontalNavigation
} from './data';
import { FuseNavigationItem } from '@fuse/components/navigation';
import { filtrarMenuPorVistas } from './navigation-filter';
import { construirModulos } from '../../../modules/admin/security/roles/roles-permisos.utils';

describe('Navigation Data (mock-api)', () => {
    const variantes: { nombre: string; nav: FuseNavigationItem[] }[] = [
        { nombre: 'defaultNavigation', nav: defaultNavigation },
        { nombre: 'compactNavigation', nav: compactNavigation },
        { nombre: 'futuristicNavigation', nav: futuristicNavigation },
        { nombre: 'horizontalNavigation', nav: horizontalNavigation }
    ];

    const idsCincoEtapas = [
        'ingenieria.solicitud-cliente',
        'ingenieria.levantamiento-tecnico',
        'ingenieria.diseno-calculo',
        'ingenieria.presupuesto-tecnico',
        'ingenieria.propuesta-tecnico-comercial'
    ];

    variantes.forEach(({ nombre, nav }) => {
        describe(`Variante ${nombre}`, () => {
            function buscarHijosIngenieria(items: FuseNavigationItem[]): FuseNavigationItem[] {
                for (const item of items) {
                    if (item.id === 'ingenieria' && item.children) {
                        return item.children;
                    }
                    if (item.children) {
                        const encontrado = buscarHijosIngenieria(item.children);
                        if (encontrado.length > 0) return encontrado;
                    }
                }
                return [];
            }

            it('no debe contener ingenieria.tablero-proyectos', () => {
                const hijos = buscarHijosIngenieria(nav);
                const tablero = hijos.find((h) => h.id === 'ingenieria.tablero-proyectos');
                expect(tablero).toBeUndefined(`No debe existir tablero-proyectos en ${nombre}`);
            });

            it('debe contener las 5 etapas en orden inmediatamente antes de ingenieria.control-ejecucion', () => {
                const hijos = buscarHijosIngenieria(nav);
                expect(hijos.length).toBeGreaterThan(0, `No se encontraron hijos de ingenieria en ${nombre}`);

                const indiceControlEjecucion = hijos.findIndex((h) => h.id === 'ingenieria.control-ejecucion');
                expect(indiceControlEjecucion).toBeGreaterThanOrEqual(5, `control-ejecucion debe estar tras las 5 etapas en ${nombre}`);

                const cincoAntes = hijos.slice(indiceControlEjecucion - 5, indiceControlEjecucion).map((h) => h.id);
                expect(cincoAntes).toEqual(idsCincoEtapas, `Las 5 etapas deben preceder a control-ejecucion en ${nombre}`);
            });

            it('El_menu_muestra_Cotizacion_tecnico_comercial_con_el_mismo_id_y_enlace', () => {
                function buscarItem(items: FuseNavigationItem[], id: string): FuseNavigationItem | undefined {
                    for (const item of items) {
                        if (item.id === id) return item;
                        if (item.children) {
                            const enc = buscarItem(item.children, id);
                            if (enc) return enc;
                        }
                    }
                    return undefined;
                }

                const item = buscarItem(nav, 'ingenieria.propuesta-tecnico-comercial');
                expect(item).toBeDefined(`Debe existir ingenieria.propuesta-tecnico-comercial en ${nombre}`);
                expect(item?.title).toBe('Cotización técnico-comercial');
                expect(item?.link).toBe('/engineering/propuesta-tecnico-comercial');
            });

            it('debe tener el grupo finanzas con Dashboard, Bancos, CFDI, Créditos, Cobranza, Conciliación y Despacho, en el orden del proceso, inmediatamente después de rrhh', () => {
                const indiceRrhh = nav.findIndex((i) => i.id === 'rrhh');
                expect(indiceRrhh).toBeGreaterThanOrEqual(0, `No existe el grupo rrhh en ${nombre}`);

                const finanzas = nav[indiceRrhh + 1];
                expect(finanzas?.id).toBe('finanzas', `finanzas debe seguir a rrhh en ${nombre}`);
                expect(nav.filter((i) => i.id === 'finanzas').length).toBe(1);

                const hijos = finanzas.children ?? [];
                expect(hijos.map((h) => h.id)).toEqual(['finanzas.dashboard', 'finanzas.bancos', 'finanzas.cfdi', 'finanzas.creditos', 'finanzas.cobranza', 'finanzas.conciliacion', 'finanzas.despacho']);
                hijos.forEach((h) => expect(h.link).toMatch(/^\/finanzas\//));
            });

            it('debe tener los reportes de encuestas de productos y servicios dentro de marketing.encuestas', () => {
                function buscarItem(items: FuseNavigationItem[], id: string): FuseNavigationItem | undefined {
                    for (const item of items) {
                        if (item.id === id) return item;
                        if (item.children) {
                            const enc = buscarItem(item.children, id);
                            if (enc) return enc;
                        }
                    }
                    return undefined;
                }

                const prod = buscarItem(nav, 'marketing.reporte-encuestas-productos');
                const serv = buscarItem(nav, 'marketing.reporte-encuestas-servicios');

                expect(prod).toBeDefined(`Debe existir reporte productos en ${nombre}`);
                expect(serv).toBeDefined(`Debe existir reporte servicios en ${nombre}`);
                expect(prod?.link).toBe('/dashboards/reporte-encuestas/productos');
                expect(serv?.link).toBe('/dashboards/reporte-encuestas/servicios');
            });
        });
    });

    it('Cotizaciones_va_justo_debajo_de_Requerimientos_en_Comercializacion', () => {
        const comercializacion = defaultNavigation.find((i) => i.id === 'comercializacion');
        expect(comercializacion).toBeDefined('Debe existir comercializacion en defaultNavigation');
        const hijos = comercializacion?.children ?? [];

        const idxReq = hijos.findIndex((h) => h.id === 'comercializacion.requerimientos');
        const idxCot = hijos.findIndex((h) => h.id === 'dashboards.quote-products');

        expect(idxReq).toBeGreaterThanOrEqual(0, 'Debe existir comercializacion.requerimientos');
        expect(idxCot).toBe(idxReq + 1, 'Cotizaciones debe estar justo debajo de Requerimientos');

        const itemCot = hijos[idxCot];
        expect(itemCot.id).toBe('dashboards.quote-products');
        expect(itemCot.title).toBe('Cotizaciones');
        expect(itemCot.link).toBe('/dashboards/quote-products');

        // Ya no está en comercializacion.gestion
        const gestion = hijos.find((h) => h.id === 'comercializacion.gestion');
        expect(gestion).toBeDefined();
        const enGestion = gestion?.children?.find((h) => h.id === 'dashboards.quote-products');
        expect(enGestion).toBeUndefined('No debe estar en comercializacion.gestion');
    });

    it('Quien_tiene_la_vista_de_cotizaciones_la_sigue_viendo', () => {
        const menu = filtrarMenuPorVistas(defaultNavigation, ['dashboards.quote-products']);
        const ids = (items: FuseNavigationItem[] | undefined): string[] =>
            (items ?? []).flatMap((i) => [i.id as string, ...ids(i.children)]);

        expect(ids(menu)).toContain('dashboards.quote-products');
    });

    describe('Menú de Ingeniería (1-dic)', () => {
        const ids = (items: FuseNavigationItem[] | undefined): string[] =>
            (items ?? []).flatMap((i) => [i.id as string, ...ids(i.children)]);
        const ingenieria = () => defaultNavigation.find((i) => i.id === 'ingenieria')!;

        it('Ya_no_tiene_el_submenu_PROYECTOS_ni_sus_entradas', () => {
            const todos = ids(ingenieria().children);
            expect(todos).not.toContain('ingenieria.proyectos');
            expect(todos).not.toContain('dashboards.project');
            expect(todos).not.toContain('reports.project-progress');
        });

        it('Ya_no_tiene_el_submenu_REPORTES', () => {
            const todos = ids(ingenieria().children);
            expect(todos).not.toContain('ingenieria.reportes');
            expect(todos).not.toContain('reports.report-expenses');
        });

        it('Dashboard_de_Proyectos_va_entre_Gantt_General_y_Seguimiento_de_Tareas', () => {
            const hijos = ingenieria().children!.map((h) => h.id);
            const gantt = hijos.indexOf('ingenieria.gantt-general');
            const dashboard = hijos.indexOf('reports.dashboard-proyectos');
            const tareas = hijos.indexOf('ingenieria.seguimiento-tareas');

            expect(dashboard).toBeGreaterThan(-1);
            expect(dashboard).toBe(gantt + 1);
            expect(tareas).toBe(dashboard + 1);
            const item = ingenieria().children![dashboard];
            expect(item.title).toBe('Dashboard de Proyectos');
            expect(item.link).toBe('/reports/dashboard-proyectos');
            expect(item.type).toBe('basic');
        });

        it('Dashboard_de_Proyectos_aparece_una_sola_vez_en_el_menu', () => {
            expect(ids(defaultNavigation).filter((i) => i === 'reports.dashboard-proyectos').length).toBe(1);
        });

        it('El_Reporte_de_gastos_sigue_en_Comercializacion', () => {
            const comercial = defaultNavigation.find((i) => i.id === 'comercializacion')!;
            expect(ids(comercial.children)).toContain('reports.report-expenses');
        });

        it('Quien_tiene_la_vista_del_Dashboard_de_Proyectos_la_ve_dentro_de_Ingenieria', () => {
            const menu = filtrarMenuPorVistas(defaultNavigation, ['reports.dashboard-proyectos']);
            const ing = menu.find((i) => i.id === 'ingenieria');
            expect(ing?.children?.map((h) => h.id)).toEqual(['reports.dashboard-proyectos']);
        });
    });
});

describe('Navigation Data: Revisores de pedidos por sucursal', () => {
    const buscar = (items: FuseNavigationItem[]): FuseNavigationItem[] =>
        items.flatMap((i) => [i, ...(i.children ? buscar(i.children) : [])]);
    it('Va_justo_despues_de_Pedidos_y_solo_lo_ve_quien_tiene_la_vista', () => {
        const hijos = defaultNavigation.find((i) => i.id === 'comercializacion')!.children!.map((h) => h.id);
        expect(hijos.indexOf('comercializacion.pedidos-revisores')).toBe(hijos.indexOf('comercializacion.pedidos') + 1);
        // Tener Pedidos no basta: es un módulo aparte que se asigna al rol
        const soloPedidos = filtrarMenuPorVistas(defaultNavigation, ['comercializacion.pedidos']);
        expect(buscar(soloPedidos).map((i) => i.id)).not.toContain('comercializacion.pedidos-revisores');
        const con = filtrarMenuPorVistas(defaultNavigation, ['comercializacion.pedidos-revisores']);
        expect(buscar(con).map((i) => i.id)).toContain('comercializacion.pedidos-revisores');
    });
});

describe('Navigation Data: Catálogo de Prospectos', () => {
    const buscar = (items: FuseNavigationItem[]): FuseNavigationItem[] =>
        items.flatMap((i) => [i, ...(i.children ? buscar(i.children) : [])]);

    it('Aparece_una_sola_vez_en_Comercializacion_justo_antes_de_Leads', () => {
        const comercial = defaultNavigation.find((i) => i.id === 'comercializacion')!;
        const hijos = comercial.children!.map((h) => h.id);
        expect(hijos.filter((i) => i === 'comercializacion.catalogo-prospectos').length).toBe(1);
        expect(hijos.indexOf('comercializacion.catalogo-prospectos')).toBe(hijos.indexOf('comercializacion.leads') - 1);
        const item = comercial.children!.find((h) => h.id === 'comercializacion.catalogo-prospectos')!;
        expect(item.title).toBe('Catálogo de Prospectos');
        expect(item.link).toBe('/crm/catalogo-prospectos');
    });

    it('El_menu_de_Prospectos_y_Mapa_existente_no_cambia', () => {
        const ids = buscar(defaultNavigation).map((i) => i.id);
        expect(ids).toContain('dashboards.prospects');
        expect(ids).toContain('dashboards.analytics');
    });

    it('Solo_lo_ve_quien_tiene_la_vista_asignada', () => {
        const sin = filtrarMenuPorVistas(defaultNavigation, ['comercializacion.leads']);
        expect(buscar(sin).map((i) => i.id)).not.toContain('comercializacion.catalogo-prospectos');
        const con = filtrarMenuPorVistas(defaultNavigation, ['comercializacion.catalogo-prospectos']);
        expect(buscar(con).map((i) => i.id)).toContain('comercializacion.catalogo-prospectos');
    });
});

describe('Navigation Data: Almacén', () => {
    const buscar = (items: FuseNavigationItem[]): FuseNavigationItem[] =>
        items.flatMap((i) => [i, ...(i.children ? buscar(i.children) : [])]);
    // Los ids son los nombres de vista que siembra el API y que exigen sus controladores ([RequiereVista]).
    const ALMACEN = ['administration.almacen', 'administration.almacen-back-orders', 'administration.almacen-catalogo'];
    const variantes: { nombre: string; nav: FuseNavigationItem[] }[] = [
        { nombre: 'defaultNavigation', nav: defaultNavigation },
        { nombre: 'compactNavigation', nav: compactNavigation },
        { nombre: 'futuristicNavigation', nav: futuristicNavigation },
        { nombre: 'horizontalNavigation', nav: horizontalNavigation }
    ];

    variantes.forEach(({ nombre, nav }) => {
        it(`${nombre}: Almacén, Back Orders y Catálogo van en Administración, justo después de Recepción de Compras`, () => {
            const admin = buscar(nav).find((i) => i.children?.some((h) => h.id === 'administracion.recepcion-compras'))!;
            const hijos = admin.children!.map((h) => h.id);
            const recepcion = hijos.indexOf('administracion.recepcion-compras');
            expect(hijos.slice(recepcion + 1, recepcion + 4)).toEqual(ALMACEN);
            ALMACEN.forEach((id) => expect(hijos.filter((h) => h === id).length).toBe(1));
        });

        it(`${nombre}: cada acceso lleva a su pantalla`, () => {
            const items = buscar(nav);
            const de = (id: string) => items.find((i) => i.id === id)!;
            expect([de(ALMACEN[0]).title, de(ALMACEN[0]).link]).toEqual(['Almacén', '/administration/almacen']);
            expect([de(ALMACEN[1]).title, de(ALMACEN[1]).link]).toEqual(['Back Orders', '/administration/almacen/back-orders']);
            expect([de(ALMACEN[2]).title, de(ALMACEN[2]).link]).toEqual(['Catálogo de almacenes', '/administration/almacen/catalogo']);
        });
    });

    it('Solo_lo_ve_quien_tiene_cada_vista_asignada', () => {
        const ids = (vistas: string[]) => buscar(filtrarMenuPorVistas(defaultNavigation, vistas)).map((i) => i.id);
        expect(ids(['administracion.recepcion-compras'])).not.toContain(ALMACEN[0]);
        expect(ids([ALMACEN[0]])).toContain(ALMACEN[0]);
        expect(ids([ALMACEN[0]])).not.toContain(ALMACEN[1]);
        expect(ids([ALMACEN[0]])).not.toContain(ALMACEN[2]);
        expect(ids([ALMACEN[1]])).toContain(ALMACEN[1]);
        expect(ids([ALMACEN[2]])).toContain(ALMACEN[2]);
    });

    it('Las_tres_vistas_aparecen_en_Roles_para_poder_asignarlas', () => {
        const modulo = construirModulos(defaultNavigation).find((m) => m.id === 'administracion')!;
        const idsRoles = modulo.vistas.map((v) => v.id);
        ALMACEN.forEach((id) => expect(idsRoles).toContain(id));
    });
});
