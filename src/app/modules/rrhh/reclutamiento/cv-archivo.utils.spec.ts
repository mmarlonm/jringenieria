import { TAMANO_MAXIMO_CV, formatearTamano, validarArchivoCv } from './cv-archivo.utils';

describe('validarArchivoCv', () => {
    it('acepta un PDF y un Word (.docx), sin importar mayúsculas', () => {
        expect(validarArchivoCv('cv.pdf', 1000)).toBeNull();
        expect(validarArchivoCv('CV Ana.DOCX', 1000)).toBeNull();
    });

    it('acepta un archivo de exactamente 5 MB y rechaza uno que lo pase', () => {
        expect(validarArchivoCv('cv.pdf', TAMANO_MAXIMO_CV)).toBeNull();
        expect(validarArchivoCv('cv.pdf', TAMANO_MAXIMO_CV + 1)).toContain('5 MB');
    });

    it('rechaza un archivo vacío', () => {
        expect(validarArchivoCv('cv.pdf', 0)).toContain('vacío');
    });

    it('explica qué hacer con un Word antiguo (.doc)', () => {
        const mensaje = validarArchivoCv('cv.doc', 1000);
        expect(mensaje).toContain('.doc');
        expect(mensaje).toContain('PDF');
    });

    it('rechaza otros formatos', () => {
        expect(validarArchivoCv('foto.png', 1000)).toContain('PDF o Word');
        expect(validarArchivoCv('sin-extension', 1000)).toContain('PDF o Word');
    });
});

describe('formatearTamano', () => {
    it('usa KB por debajo de 1 MB y MB con un decimal por encima', () => {
        expect(formatearTamano(512)).toBe('1 KB');
        expect(formatearTamano(850 * 1024)).toBe('850 KB');
        expect(formatearTamano(1.5 * 1024 * 1024)).toBe('1.5 MB');
    });
});
