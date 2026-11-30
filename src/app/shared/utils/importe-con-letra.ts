const HASTA_29 = [
    'cero', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez',
    'once', 'doce', 'trece', 'catorce', 'quince', 'dieciséis', 'diecisiete', 'dieciocho', 'diecinueve',
    'veinte', 'veintiuno', 'veintidós', 'veintitrés', 'veinticuatro', 'veinticinco', 'veintiséis',
    'veintisiete', 'veintiocho', 'veintinueve'
];
const DECENAS = ['', '', '', 'treinta', 'cuarenta', 'cincuenta', 'sesenta', 'setenta', 'ochenta', 'noventa'];
const CENTENAS = ['', 'ciento', 'doscientos', 'trescientos', 'cuatrocientos', 'quinientos', 'seiscientos', 'setecientos', 'ochocientos', 'novecientos'];

/** «uno» → «un» y «veintiuno» → «veintiún» cuando van antes de un sustantivo (un Peso, veintiún mil). */
function apocope(texto: string): string {
    return texto.replace(/veintiuno$/, 'veintiún').replace(/uno$/, 'un');
}

function menorDeMil(n: number): string {
    if (n === 0) return '';
    if (n === 100) return 'cien';
    const c = Math.floor(n / 100);
    const resto = n % 100;
    const partes: string[] = [];
    if (c > 0) partes.push(CENTENAS[c]);
    if (resto > 0) {
        if (resto < 30) {
            partes.push(HASTA_29[resto]);
        } else {
            const d = Math.floor(resto / 10);
            const u = resto % 10;
            partes.push(u === 0 ? DECENAS[d] : `${DECENAS[d]} y ${HASTA_29[u]}`);
        }
    }
    return partes.join(' ');
}

/** Número entero (0 a 999,999,999,999) en palabras, en minúsculas y sin ajustar el género final. */
export function enteroALetras(n: number): string {
    if (!Number.isInteger(n) || n < 0 || n > 999_999_999_999) {
        throw new RangeError('Solo se convierten enteros de 0 a 999,999,999,999.');
    }
    if (n === 0) return 'cero';

    const partes: string[] = [];
    const millones = Math.floor(n / 1_000_000);
    const miles = Math.floor((n % 1_000_000) / 1000);
    const resto = n % 1000;

    if (millones > 0) {
        partes.push(millones === 1 ? 'un millón' : `${apocope(enteroALetras(millones))} millones`);
    }
    if (miles > 0) {
        partes.push(miles === 1 ? 'mil' : `${apocope(menorDeMil(miles))} mil`);
    }
    if (resto > 0) {
        partes.push(menorDeMil(resto));
    }
    return partes.join(' ');
}

/**
 * Importe con letra como lo imprimen las cotizaciones y facturas de CONTPAQi:
 * «dos mil cuatrocientos doce Pesos 80/100 M.N.» (o «… Dólares 80/100 USD»).
 */
export function importeConLetra(importe: number, moneda: string = 'MXN'): string {
    const valor = Number.isFinite(importe) ? Math.abs(importe) : 0;
    let entero = Math.floor(valor);
    let centavos = Math.round((valor - entero) * 100);
    if (centavos === 100) {
        entero += 1;
        centavos = 0;
    }

    const esDolar = (moneda || '').toUpperCase() === 'USD';
    const palabras = apocope(enteroALetras(entero));
    const deMillones = entero >= 1_000_000 && entero % 1_000_000 === 0 ? ' de' : '';
    const nombreMoneda = esDolar ? (entero === 1 ? 'Dólar' : 'Dólares') : (entero === 1 ? 'Peso' : 'Pesos');
    const sufijo = esDolar ? 'USD' : 'M.N.';

    return `${palabras}${deMillones} ${nombreMoneda} ${String(centavos).padStart(2, '0')}/100 ${sufijo}`;
}
