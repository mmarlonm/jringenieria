import {
    abreviarUuid,
    claseEstatusFacturacion,
    destinosDevolucion,
    etiquetaEstatusFacturacion,
    formatearCantidadFactura,
    formatearFechaHoraMexico,
    formatearFolioFactura,
    formatearTamano,
    mensajeErrorAlmacen,
    validarArchivoEvidencia,
    validarArchivoPdfFactura,
    validarArchivoXmlFactura,
    etiquetaMotivoDevolucion,
    etiquetaResolucionDevolucion,
    formatearFechaCalendario,
    MOTIVOS_DEVOLUCION_MANUALES,
    tieneMasDeCuatroDecimales,
    tieneMasDeSeisDecimales,
    tituloOrigenContpaq
} from './almacen.utils';

describe('almacen.utils', () => {
    it('formatearFechaCalendario_no_depende_de_la_zona', () => {
        const dateSpy = spyOn(window, 'Date').and.callThrough();

        expect(formatearFechaCalendario('2026-12-01')).toBe('01/12/2026');
        expect(formatearFechaCalendario('2026-01-31')).toBe('31/01/2026');
        expect(formatearFechaCalendario('2024-02-29')).toBe('29/02/2024');
        expect(formatearFechaCalendario(null)).toBe('—');
        expect(formatearFechaCalendario(undefined)).toBe('—');
        expect(formatearFechaCalendario('')).toBe('—');
        expect(formatearFechaCalendario('2026-02-30')).toBe('—');
        expect(formatearFechaCalendario('invalida')).toBe('—');

        expect(dateSpy).not.toHaveBeenCalled();
    });

    it('destinosDevolucion_sigue_las_transiciones_del_contrato', () => {
        expect(destinosDevolucion('Abierta')).toEqual(['EnviadaProveedor', 'Cancelada']);
        expect(destinosDevolucion('EnviadaProveedor')).toEqual(['Resuelta', 'Cancelada']);
        expect(destinosDevolucion('Resuelta')).toEqual([]);
        expect(destinosDevolucion('Cancelada')).toEqual([]);
    });

    it('los_motivos_manuales_no_incluyen_el_excedente_que_crea_el_sistema', () => {
        expect(MOTIVOS_DEVOLUCION_MANUALES).toEqual(['Danado', 'NoCorresponde', 'Calidad', 'Otro']);
        expect(etiquetaMotivoDevolucion('ExcedenteNoAutorizado')).toBe('Excedente no autorizado');
        expect(etiquetaResolucionDevolucion(null)).toBe('—');
        expect(etiquetaResolucionDevolucion('NotaCredito')).toBe('Nota de crédito');
    });

    it('tieneMasDeCuatroDecimales_cuenta_decimales_significativos', () => {
        expect(tieneMasDeCuatroDecimales('1.2345')).toBeFalse();
        expect(tieneMasDeCuatroDecimales('1.23450')).toBeFalse();
        expect(tieneMasDeCuatroDecimales('1.23456')).toBeTrue();
        expect(tieneMasDeCuatroDecimales(2)).toBeFalse();
        expect(tieneMasDeCuatroDecimales(null)).toBeFalse();
        expect(tieneMasDeCuatroDecimales('')).toBeFalse();
    });

    describe('evidencia (G3)', () => {
        it('validarArchivoEvidencia_acepta_las_extensiones_del_contrato_sin_importar_mayusculas', () => {
            for (const nombre of ['a.jpg', 'a.JPEG', 'a.png', 'a.webp', 'A.PDF', 'remisión 2.pdf']) {
                expect(validarArchivoEvidencia({ name: nombre, size: 100 })).withContext(nombre).toBeNull();
            }
        });

        it('validarArchivoEvidencia_rechaza_extension_vacio_y_mas_de_10_MB', () => {
            expect(validarArchivoEvidencia({ name: 'virus.exe', size: 100 })).toContain('JPG, JPEG, PNG, WEBP o PDF');
            expect(validarArchivoEvidencia({ name: 'sin_extension', size: 100 })).toContain('JPG, JPEG, PNG, WEBP o PDF');
            expect(validarArchivoEvidencia({ name: 'a.pdf', size: 0 })).toContain('vacío');
            expect(validarArchivoEvidencia({ name: 'a.pdf', size: 10 * 1024 * 1024 })).toBeNull();
            expect(validarArchivoEvidencia({ name: 'a.pdf', size: 10 * 1024 * 1024 + 1 })).toContain('10 MB');
        });

        it('formatearTamano_usa_KB_y_MB', () => {
            expect(formatearTamano(500)).toBe('500 B');
            expect(formatearTamano(2048)).toBe('2.0 KB');
            expect(formatearTamano(5 * 1024 * 1024)).toBe('5.0 MB');
        });
    });

    describe('estatus de facturación de una partida (G1)', () => {
        it('las_etiquetas_no_se_confunden_con_las_de_entrega', () => {
            expect(etiquetaEstatusFacturacion('SinFacturar')).toBe('Sin facturar');
            expect(etiquetaEstatusFacturacion('Parcial')).toBe('Facturada parcial');
            expect(etiquetaEstatusFacturacion('Facturada')).toBe('Facturada');
            expect(etiquetaEstatusFacturacion('Excedida')).toBe('Facturada de más');
        });

        it('los_colores_son_gris_ambar_verde_y_rojo', () => {
            expect(claseEstatusFacturacion('SinFacturar')).toContain('bg-slate-200');
            expect(claseEstatusFacturacion('Parcial')).toContain('bg-amber-100');
            expect(claseEstatusFacturacion('Facturada')).toContain('bg-emerald-100');
            expect(claseEstatusFacturacion('Excedida')).toContain('bg-red-100');
        });
    });

    describe('facturas de proveedores (Fase 2a)', () => {
        it('formatearFolioFactura_usa_serie_folio_o_8_caracteres_del_uuid', () => {
            expect(formatearFolioFactura('A', '1042', '11111111-2222-3333-4444-555555555555')).toBe('A-1042');
            expect(formatearFolioFactura(null, '1042', '11111111-2222-3333-4444-555555555555')).toBe('1042');
            expect(formatearFolioFactura(null, null, 'ABCD1234-2222-3333-4444-555555555555')).toBe('abcd1234');
            expect(abreviarUuid('ABCD1234-2222-3333-4444-555555555555')).toBe('abcd1234');
        });

        it('tieneMasDeSeisDecimales_y_formatearCantidadFactura_respetan_6_decimales', () => {
            expect(tieneMasDeSeisDecimales('1.123456')).toBeFalse();
            expect(tieneMasDeSeisDecimales('1.1234560')).toBeFalse();
            expect(tieneMasDeSeisDecimales('1.1234567')).toBeTrue();
            expect(formatearCantidadFactura(10)).toBe('10');
            expect(formatearCantidadFactura(1.25)).toBe('1.25');
            expect(formatearCantidadFactura(0.123456)).toBe('0.123456');
        });

        it('mensajeErrorAlmacen_explica_el_413_que_corta_el_servidor_antes_del_API', () => {
            expect(mensajeErrorAlmacen({ status: 413, error: null }, 'Texto de la pantalla')).toBe('El archivo es demasiado grande.');
            expect(mensajeErrorAlmacen({ status: 413, error: '<html>Request Entity Too Large</html>' })).toBe('El archivo es demasiado grande.');
        });

        it('mensajeErrorAlmacen_prefiere_el_mensaje_del_API_aunque_sea_413_y_conserva_los_otros_casos', () => {
            expect(mensajeErrorAlmacen({ status: 413, error: { mensaje: 'El XML pesa más de 2 MB.' } })).toBe('El XML pesa más de 2 MB.');
            expect(mensajeErrorAlmacen({ status: 403, error: null })).toBe('No tienes permiso para realizar esta acción.');
            expect(mensajeErrorAlmacen({ status: 0, error: null })).toBe('No se pudo conectar con el servidor.');
            expect(mensajeErrorAlmacen({ status: 500, error: null }, 'Texto de la pantalla')).toBe('Texto de la pantalla');
        });

        it('formatearFechaHoraMexico_convierte_un_instante_UTC_a_hora_de_Mexico', () => {
            expect(formatearFechaHoraMexico('2026-12-23T03:30:00Z')).toBe('22/12/2026 21:30');
            expect(formatearFechaHoraMexico('2026-12-22T18:05:09.1234567Z')).toBe('22/12/2026 12:05');
            expect(formatearFechaHoraMexico('2026-12-22T06:00:00Z')).toBe('22/12/2026 00:00');
        });

        it('formatearFechaHoraMexico_respeta_el_desfase_que_trae_el_texto', () => {
            expect(formatearFechaHoraMexico('2026-12-22T21:30:00-06:00')).toBe('22/12/2026 21:30');
            expect(formatearFechaHoraMexico('2026-12-23T05:30:00+02:00')).toBe('22/12/2026 21:30');
            expect(formatearFechaHoraMexico('2026-12-23T03:30:00.123+00:00')).toBe('22/12/2026 21:30');
        });

        it('formatearFechaHoraMexico_toma_como_UTC_el_texto_sin_zona_y_no_inventa_fechas', () => {
            expect(formatearFechaHoraMexico('2026-12-23T03:30:00')).toBe('22/12/2026 21:30');
            expect(formatearFechaHoraMexico(null)).toBe('—');
            expect(formatearFechaHoraMexico('')).toBe('—');
            expect(formatearFechaHoraMexico('no es fecha')).toBe('—');
        });

        it('validarArchivoXmlFactura_y_Pdf_rechazan_extension_vacio_y_tamano', () => {
            expect(validarArchivoXmlFactura({ name: 'cfdi.xml', size: 100 })).toBeNull();
            expect(validarArchivoXmlFactura({ name: 'cfdi.pdf', size: 100 })).toContain('.xml');
            expect(validarArchivoXmlFactura({ name: 'cfdi.xml', size: 0 })).toContain('vacío');
            expect(validarArchivoXmlFactura({ name: 'cfdi.xml', size: 2 * 1024 * 1024 + 1 })).toContain('2 MB');

            expect(validarArchivoPdfFactura({ name: 'fac.pdf', size: 100 })).toBeNull();
            expect(validarArchivoPdfFactura({ name: 'fac.jpg', size: 100 })).toContain('.pdf');
            expect(validarArchivoPdfFactura({ name: 'fac.pdf', size: 0 })).toContain('vacío');
            expect(validarArchivoPdfFactura({ name: 'fac.pdf', size: 10 * 1024 * 1024 + 1 })).toContain('10 MB');
        });
    });

    describe('tituloOrigenContpaq', () => {
        it('dice_de_que_empresa_de_CONTPAQi_se_importo_la_OC', () => {
            expect(tituloOrigenContpaq('Moral')).toBe('Se importó de CONTPAQi (persona moral)');
            expect(tituloOrigenContpaq('Fisica')).toBe('Se importó de CONTPAQi (persona física)');
        });

        it('sin_empresa_solo_dice_que_viene_de_CONTPAQi', () => {
            expect(tituloOrigenContpaq(null)).toBe('Se importó de CONTPAQi');
            expect(tituloOrigenContpaq(undefined)).toBe('Se importó de CONTPAQi');
        });
    });
});
