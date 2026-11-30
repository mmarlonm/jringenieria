// Datos que se imprimen en el encabezado, los datos bancarios y el contacto de la cotización (formato de CONTPAQi).
// Cuenta y CLABE se dejan vacías a propósito: este archivo se publica con el front. Mientras estén vacías, la cotización
// imprime la «Cuenta de depósito» que se captura en cada cotización; si las llenas aquí, salen como bloque «Datos bancarios».
export const EMPRESA_COTIZACION = {
  nombre: 'JR INGENIERÍA ELÉCTRICA',
  razonSocial: 'JESUS RICARDO MENDEZ ARRILLAGA',
  rfc: 'MEAJ730516T86',
  ciudad: 'Tehuacan',
  direccion: 'JUAN ALDAMA 417',
  telefono: '+52 238 135 6972',
  sitioWeb: 'JRINGENIERIAELECTRICA.COM.MX',
  logoUrl: 'images/logo/JR-PNG-SIN-FONDO.png',
  /** Logo del distribuidor autorizado (esquina derecha del encabezado). Opcional: ruta bajo /images/logo. */
  logoDistribuidorUrl: '',
  datosBancarios: {
    titular: 'JESUS RICARDO MENDEZ ARRILLAGA',
    banco: 'BBVA',
    cuenta: '',
    clabe: '',
    /** Logo del banco (junto al bloque). Opcional. */
    logoUrl: '',
  },
};
