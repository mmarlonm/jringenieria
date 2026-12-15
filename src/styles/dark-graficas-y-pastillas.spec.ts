import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';

@Component({
    standalone: true,
    template: `
        <div class="highcharts-container" id="hc">
            <svg width="50" height="50">
                <rect id="tip" class="highcharts-tooltip-box" fill="#ffffff" stroke="#e2e8f0" width="10" height="10"></rect>
                <g class="highcharts-button highcharts-contextbutton">
                    <rect id="btn" class="highcharts-button-box" fill="#ffffff" stroke="#cccccc" width="10" height="10"></rect>
                    <path id="sym" class="highcharts-button-symbol" stroke="#666666" d="M0 0L5 5"></path>
                </g>
            </svg>
            <div class="highcharts-contextmenu">
                <div id="menu" class="highcharts-menu" style="background: rgb(255, 255, 255)">
                    <ul><li id="item" class="highcharts-menu-item" style="color: rgb(51, 51, 51); background: rgb(255, 255, 255)">Descargar PNG</li></ul>
                </div>
            </div>
        </div>
        <span id="p1" class="bg-indigo-50 text-indigo-700 border border-indigo-200">Compra</span>
        <span id="p2" class="bg-amber-50 text-amber-600">Pendiente</span>
        <span id="p3" class="bg-emerald-100 text-emerald-700">Aprobada</span>
        <span id="p4" class="bg-red-50 dark:bg-red-900/25">Ya tiene variante</span>
        <td id="t1" class="text-gray-700">Celda</td>
        <button id="b1" class="dark:bg-white text-slate-700"><i id="i1" class="text-slate-700">x</i></button>
        <a id="a1" class="text-indigo-700">Enlace</a>`
})
class HostComponent { }

/** Modo oscuro: tooltips, botón/menú de exportar de Highcharts y fondos claros de Tailwind (pastillas) se veían blanco sobre blanco. */
describe('Modo oscuro — gráficas y pastillas claras', () => {
    let el: HTMLElement;
    beforeEach(async () => {
        await TestBed.configureTestingModule({ imports: [HostComponent] }).compileComponents();
        document.body.style.setProperty('--fuse-text-default', 'rgb(241, 245, 249)');
        document.body.style.setProperty('--fuse-text-secondary', 'rgb(148, 163, 184)');
        document.body.classList.add('dark');
        const f = TestBed.createComponent(HostComponent);
        f.detectChanges();
        document.body.appendChild(f.nativeElement);
        el = f.nativeElement;
    });
    afterEach(() => {
        el.remove();
        document.body.classList.remove('dark');
        document.body.style.removeProperty('--fuse-text-default');
        document.body.style.removeProperty('--fuse-text-secondary');
    });
    const q = (id: string) => el.querySelector('#' + id) as HTMLElement;
    const css = (id: string) => getComputedStyle(q(id));

    it('El_cuadro_del_tooltip_de_Highcharts_es_oscuro', () => {
        expect(css('tip').fill).toBe('rgb(15, 23, 42)');
    });

    it('El_boton_de_exportar_es_oscuro_y_su_icono_claro', () => {
        expect(css('btn').fill).toBe('rgb(30, 41, 59)');
        expect(css('sym').stroke).toBe('rgb(203, 213, 225)');
    });

    it('El_menu_de_exportar_es_oscuro_con_letras_claras', () => {
        expect(css('menu').backgroundColor).toBe('rgb(30, 41, 59)');
        expect(css('item').backgroundColor).toBe('rgb(30, 41, 59)');
        expect(css('item').color).toBe('rgb(241, 245, 249)');
    });

    it('Las_pastillas_claras_pasan_a_fondo_translucido_oscuro', () => {
        expect(css('p1').backgroundColor).toBe('rgba(99, 102, 241, 0.18)');
        expect(css('p2').backgroundColor).toBe('rgba(245, 158, 11, 0.18)');
        expect(css('p3').backgroundColor).toBe('rgba(16, 185, 129, 0.18)');
    });

    it('Las_pastillas_que_ya_traen_variante_dark_no_se_tocan', () => {
        expect(css('p4').backgroundColor).not.toBe('rgba(239, 68, 68, 0.18)');
    });

    it('Las_letras_oscuras_de_gris_y_color_se_aclaran_en_celdas_y_enlaces', () => {
        expect(css('t1').color).toBe('rgb(241, 245, 249)');
        expect(css('a1').color).toBe('rgb(165, 180, 252)');
    });

    it('Dentro_de_un_boton_con_fondo_blanco_las_letras_siguen_oscuras', () => {
        expect(css('i1').color).not.toBe('rgb(241, 245, 249)');
    });
});
