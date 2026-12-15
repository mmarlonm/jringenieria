import { sucursalDeRespuesta } from './contacto-respuesta';

/** La pregunta «Sucursal» de las encuestas guarda el texto elegido («Pachuca»), no un número. */
describe('sucursalDeRespuesta', () => {
  const campos = (extra: any = {}) => [
    { id: 'campo_a', tipo: 'input', etiqueta: 'Nombre completo' },
    { id: 'campo_suc', tipo: 'radio', etiqueta: '¿Qué sucursal le atendió?', opciones: ['Querétaro', 'Puebla', 'Pachuca'], ...extra }
  ];

  it('Traduce_el_texto_elegido_a_su_numero', () => {
    expect(sucursalDeRespuesta(campos(), { campo_suc: 'Querétaro' })).toBe(1);
    expect(sucursalDeRespuesta(campos(), { campo_suc: 'Puebla' })).toBe(2);
    expect(sucursalDeRespuesta(campos(), { campo_suc: 'Pachuca' })).toBe(3);
  });

  it('Ignora_acentos_y_mayusculas_y_acepta_Hidalgo_como_Pachuca', () => {
    expect(sucursalDeRespuesta(campos(), { campo_suc: 'QUERETARO' })).toBe(1);
    expect(sucursalDeRespuesta(campos(), { campo_suc: 'Sucursal Pachuca (Hidalgo)' })).toBe(3);
    expect(sucursalDeRespuesta(campos(), { campo_suc: 'hidalgo' })).toBe(3);
  });

  it('Acepta_el_numero_directo_1_2_o_3', () => {
    expect(sucursalDeRespuesta(campos(), { campo_suc: '2' })).toBe(2);
    expect(sucursalDeRespuesta(campos(), { campo_suc: 3 })).toBe(3);
    expect(sucursalDeRespuesta(campos(), { campo_suc: '7' })).toBeNull();
  });

  it('Encuentra_la_pregunta_por_su_id_sucursal_aunque_la_etiqueta_sea_otra', () => {
    const c = [{ id: 'sucursal', tipo: 'select', etiqueta: 'Lugar' }];
    expect(sucursalDeRespuesta(c, { sucursal: 'Puebla' })).toBe(2);
  });

  it('Si_las_opciones_son_valor_y_etiqueta_traduce_con_la_etiqueta', () => {
    const c = [{ id: 'suc', tipo: 'radio', etiqueta: 'Sucursal', opciones: [
      { valor: 'opt_a', etiqueta: 'Pachuca' }, { valor: 'opt_b', etiqueta: 'Puebla' }, { valor: 'opt_c', etiqueta: 'Querétaro' }] }];
    expect(sucursalDeRespuesta(c, { suc: 'opt_a' })).toBe(3);
    expect(sucursalDeRespuesta(c, { suc: 'opt_b' })).toBe(2);
    expect(sucursalDeRespuesta(c, { suc: 'Querétaro' })).toBe(1);
  });

  it('Sin_pregunta_de_sucursal_o_sin_respuesta_devuelve_null', () => {
    expect(sucursalDeRespuesta([{ id: 'x', tipo: 'input', etiqueta: 'Nombre' }], { x: 'Pachuca' })).toBeNull();
    expect(sucursalDeRespuesta(campos(), {})).toBeNull();
    expect(sucursalDeRespuesta(campos(), { campo_suc: 'Monterrey' })).toBeNull();
    expect(sucursalDeRespuesta(null, null)).toBeNull();
  });

  it('Acepta_los_campos_y_las_respuestas_como_texto_json', () => {
    expect(sucursalDeRespuesta(JSON.stringify(campos()), JSON.stringify({ campo_suc: 'Puebla' }))).toBe(2);
  });
});
