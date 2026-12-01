export const MD80_ZONES = [
  {
    id: 'zone-nose',
    code: 'ZONA 100 · PROA',
    name: 'Radomo & Sensores de Proa',
    color: '#F59E0B',
  },
  {
    id: 'zone-cockpit',
    code: 'ZONA 210 · CABINA',
    name: 'Cabina de Mando (Flight Deck)',
    color: '#38BDF8',
  },
  {
    id: 'zone-ee-bay',
    code: 'ZONA 120 · E&E BAY',
    name: 'Compartimiento Electrónico (E&E Rack)',
    color: '#22C55E',
  },
  {
    id: 'zone-fuselage',
    code: 'ZONA 130/200 · FUSELAJE',
    name: 'Fuselaje, Antenas & Pozo de Tren',
    color: '#A78BFA',
  },
  {
    id: 'zone-wings',
    code: 'ZONA 500/600 · ALAS',
    name: 'Alas, Superficies & Estática',
    color: '#EC4899',
  },
  {
    id: 'zone-tail',
    code: 'ZONA 300/400 · EMPENAJE',
    name: 'Motores Traseros & Cola en T',
    color: '#F97316',
  },
];

export const MD80_COMPONENTS = [
  {
    id: 'radome-wxr',
    name: 'Antena Radar Meteorológico (WXR) & Radomo',
    shortName: 'Radar WXR (34-43)',
    zoneId: 'zone-nose',
    ata: 'ATA 34-43',
    ataModule: 'ata34',
    station: 'STA 0 – STA 52',
    color: '#F59E0B',
    shapeType: 'radar',
    pos: [15.05, 0.0, 0],
    cameraPos: [20.5, 2.8, 5.2],
    cameraTarget: [14.5, 0.0, 0],
    summary:
      'Plato estabilizado en cabeceo/alabeo con transceptor Banda X dentro del radomo dieléctrico para detección de celdas convectivas y turbulencia.',
    specs: [
      'Montaje en mamparo delantero (STA 52) con guía de onda y actuadores de inclinación (Tilt).',
      'Integración directa con EFIS Navigation Display (ND) y modo combinado TERR/WXR en GPWS.',
      'Radomo equipado con tiras conductoras anti-rayo (lightning diverter strips) y sellado estanco.',
    ],
    maintenance: [
      'Nunca energizar transmisión WXR con personal o combustible a menos de radio de seguridad RF.',
      'Verificar inclinación cero (0° level) con inclinómetro de precisión tras remoción del pedestal.',
      'Inspeccionar pintura antiestática del radomo según AMM 53-00 y continuidad a tierra.',
    ],
    keywords: ['wxr', 'radar meteorológico', 'radomo', 'nd'],
  },
  {
    id: 'pitot-static',
    name: 'Sondas Pitot-Static, AoA & Temperatura RAT',
    shortName: 'Pitot-Static & RAT (34-11)',
    zoneId: 'zone-nose',
    ata: 'ATA 34-11',
    ataModule: 'ata34',
    station: 'STA 78 – STA 135',
    color: '#FBBF24',
    shapeType: 'pitot',
    pos: [13.1, -0.35, 0],
    cameraPos: [17.8, 1.8, 6.2],
    cameraTarget: [13.1, -0.35, 0],
    summary:
      'Conjunto de tubos Pitot calentados (Capt, F/O y Auxiliar), tomas estáticas balanceadas en ambos costados, sensores Stall Vane y sonda RAT.',
    specs: [
      'Calefacción eléctrica por buses 115 VAC y 28 VDC supervisada por shunts S4-7/8/9 en panel ICE PROTECT.',
      'Tomas estáticas alternas (ALT STATIC) y líneas separadas con drenajes inferiores para humedad.',
      'Sonda RAT provee temperatura total del aire hacia CADC 1/2 y módulo EPR/RAT.',
    ],
    maintenance: [
      'Ejecutar prueba de fugas Pitot-Static (AMM 34-11) con equipo de prueba digital tras abrir líneas.',
      'Probar calentadores solo brevemente en tierra para evitar sobrecalentamiento y quemaduras.',
      'Verificar que el área ±12 in alrededor de las tomas estáticas esté libre de abolladuras o pintura gruesa.',
    ],
    keywords: ['pitot', 'static', 'rat', 'ice protect', 'fugas'],
  },
  {
    id: 'cockpit-efis',
    name: 'Cabina: Pantallas EFIS (EADI/EHSI) & Relojes',
    shortName: 'Panel EFIS & Motor (31-60)',
    zoneId: 'zone-cockpit',
    ata: 'ATA 31-60',
    ataModule: 'ata31',
    station: 'STA 105 (Flight Deck)',
    color: '#38BDF8',
    shapeType: 'cockpit-panel',
    pos: [11.75, 0.42, 0],
    cameraPos: [14.8, 2.2, 4.2],
    cameraTarget: [11.4, 0.42, 0],
    summary:
      'Paneles frontales de Capitán y Primer Oficial con pantallas EADI/EHSI, indicadores de motor EPR/N1/EGT, altímetros barométricos y relojes de vuelo.',
    specs: [
      'Alimentados por Symbol Generators SG-1 y SG-2 (con conmutación SG XFR para respaldo).',
      'Convivencia de EFIS con instrumentos de reserva electromecánicos (ADI, ASI, Altímetro).',
      'Anunciadores de advertencia MAST WARN / MAST CAUT acoplados a la lógica del sistema CAWS.',
    ],
    maintenance: [
      'Aplicar protección ESD obligatoria antes de extraer unidades CRT/LCD o indicadores de motor.',
      'Verificar brillo, alineación de crucetas FD y banderas de validez ATT/HDG/CADC.',
      'En relojes mecánicos/digitales, inspeccionar O-ring MS28775-12 al reinstalar en tablero.',
    ],
    keywords: ['efis', 'eadi', 'ehsi', 'reloj', 'instrumentos', 'cabina'],
  },
  {
    id: 'cockpit-fgcp',
    name: 'Cabina: FGCP, MCDU (FMS) & Audio Pedestal',
    shortName: 'FGCP, MCDU & ACP (22/34/23)',
    zoneId: 'zone-cockpit',
    ata: 'ATA 22-10 / 34-60',
    ataModule: 'ata22',
    station: 'STA 108 (Glareshield & Pedestal)',
    color: '#0EA5E9',
    shapeType: 'pedestal',
    pos: [11.2, 0.12, 0],
    cameraPos: [14.5, 2.4, 4.4],
    cameraTarget: [11.2, 0.2, 0],
    summary:
      'Flight Guidance Control Panel (FGCP) en el visera central junto con MCDU dual de FMS y paneles de control VHF/HF/Audio (ACP) en el pedestal.',
    specs: [
      'FGCP selecciona modos AP, FD, A/T (IAS/MACH, ALT HOLD, VNAV, HDG SEL, VOR/LOC, AUTOLAND).',
      'MCDU con pantalla 14×24, 6 teclas LSK por lado, scratchpad y entrada al AFMC/FMS.',
      'ACP gestiona selectores enclavados de transmisión y conmutación de micrófono/audio.',
    ],
    maintenance: [
      'Confirmar funcionamiento de luces de modo FGCP y enclavamiento electromecánico del switch AP.',
      'Realizar BITE del AFMC desde la página MAINT del MCDU tras carga de base de datos Nav.',
      'Probar transferencia TFR y supresor SQ DISABLE en paneles VHF y HF.',
    ],
    keywords: ['fgcp', 'mcdu', 'fms', 'acp', 'pedestal', 'autoland'],
  },
  {
    id: 'cockpit-overhead',
    name: 'Panel Overhead: FDEP, Annunciators & Test',
    shortName: 'Overhead & FDEP (31/23)',
    zoneId: 'zone-cockpit',
    ata: 'ATA 31-31 / 23-71',
    ataModule: 'ata31',
    station: 'STA 112 (Aft Overhead)',
    color: '#7DD3FC',
    shapeType: 'overhead',
    pos: [10.6, 1.08, 0],
    cameraPos: [14.2, 2.6, 4.5],
    cameraTarget: [10.6, 1.0, 0],
    summary:
      'Panel superior de cabina que aloja el Flight Data Entry Panel (FDEP), panel de anunciadores Overhead, controles CVR y switches ICE PROTECT.',
    specs: [
      'FDEP incluye 7 ruedas selectoras (TRIP/FECHA) y enlace bidireccional con FDAU/DFDR.',
      'Alberga las luces de falla críticas: FLT RECORDER OFF, CAWS FAIL y alertas de buses.',
      'Incluye conectores de prueba y switch TEST/ERASE de grabadores.',
    ],
    maintenance: [
      'Verificar encendido correcto de FLT RECORDER OFF durante GND TEST según lógica SSM 31-31.',
      'Comprobar limpieza de contactos y sujeción de conectores traseros en el panel superior.',
    ],
    keywords: ['fdep', 'overhead', 'annunciator', 'flt recorder off'],
  },
  {
    id: 'ee-dfgc',
    name: 'Computadoras DFGC-1 & DFGC-2 + Status Test Panel',
    shortName: 'DFGC 1/2 & STP (22-10)',
    zoneId: 'zone-ee-bay',
    ata: 'ATA 22-10',
    ataModule: 'ata22',
    station: 'STA 110 – STA 165 (E&E Rack)',
    color: '#22C55E',
    shapeType: 'lru-box',
    pos: [9.2, -0.78, 0.48],
    cameraPos: [13.5, 0.8, 5.2],
    cameraTarget: [9.2, -0.75, 0.2],
    summary:
      'Cerebro dual del sistema de Vuelo Automático (Digital Flight Guidance Computer) y panel de pruebas BITE Status/Test Panel (STP) en el rack E&E.',
    specs: [
      'Arquitectura dual canal 1 & 2 con cálculo de leyes de control Pitch, Roll, Autothrottle y Yaw Damper.',
      'Status/Test Panel permite correr Power-Up Test, Return to Service (RTS) y Maintenance Tests.',
      'Buses digitales de alta velocidad conectados a CADC, IRS, FGCP, EFIS SG y actuadores.',
    ],
    maintenance: [
      'Antes de liberar a servicio tras cambio de LRU o actuador, correr prueba RTS completa en el STP.',
      'Registrar códigos de falla DFGC (004–044) del display 2×16 antes de ciclar potencia 115 VAC.',
    ],
    keywords: ['dfgc', 'status test panel', 'stp', 'auto flight', 'rts', 'bite'],
  },
  {
    id: 'ee-cadc-irs',
    name: 'CADC-1/2, Air Data Switching, IRS & AFMC',
    shortName: 'CADC, IRS & AFMC (34-12)',
    zoneId: 'zone-ee-bay',
    ata: 'ATA 34-12 / 34-20',
    ataModule: 'ata34',
    station: 'STA 140 – STA 185 (E&E Rack)',
    color: '#10B981',
    shapeType: 'lru-box',
    pos: [8.1, -0.78, -0.48],
    cameraPos: [12.5, 0.9, -5.2],
    cameraTarget: [8.1, -0.75, -0.2],
    summary:
      'Computadoras Centrales de Datos de Aire (CADC 1 y 2), Unidad de Conmutación Air Data, Unidades de Referencia Inercial (IRS) y AFMC del FMS.',
    specs: [
      'CADC convierte presiones Totales/Estáticas y RAT en Mach, IAS, TAS, Altitud y Vertical Speed.',
      'Panel frontal CADC cuenta con selector MODE SELECT, VALID WHEN ON y LEDs FAILURE HISTORY.',
      'IRS entrega actitud, rumbo verdadero/magnético y aceleraciones inerciales al EFIS y DFGC.',
    ],
    maintenance: [
      'Verificar tomas rápidas neumáticas (Total/Static) y torque de tuercas traseras en CADC.',
      'Evitar golpes mecánicos o desalineación al manipular unidades IRS (sensores giroscópicos láser).',
    ],
    keywords: ['cadc', 'irs', 'afmc', 'air data', 'switching', 'navegación'],
  },
  {
    id: 'ee-cawu-fdau',
    name: 'Central Aural Warning Unit (CAWU) & FDAU',
    shortName: 'CAWU & FDAU (31-51 / 31-31)',
    zoneId: 'zone-ee-bay',
    ata: 'ATA 31-51 / 31-31',
    ataModule: 'ata31',
    station: 'STA 170 – STA 205 (E&E Rack)',
    color: '#34D399',
    shapeType: 'lru-box',
    pos: [7.0, -0.78, 0.45],
    cameraPos: [11.5, 0.8, 5.2],
    cameraTarget: [7.0, -0.75, 0.2],
    summary:
      'Unidad Central de Alertas Sonoras y Vocales de 12 canales (CAWU) y Flight Data Acquisition Unit (FDAU) multiplexora de parámetros de vuelo.',
    specs: [
      'CAWU integra selector rotatorio frontal TEST SELECT (1–24), testigo MALFUNCTION y PUSH TO TEST.',
      'Prioriza alertas críticas: Fire, Overspeed, Cabin Alt, Stall, Takeoff Warning, Stabilizer, Windshear.',
      'FDAU recolecta señales analógicas, discretas y ARINC para enviarlas en flujo digital al DFDR.',
    ],
    maintenance: [
      'Durante BITE de CAWU, verificar todas las 24 posiciones del selector rotatorio y nivel de audio.',
      'Confirmar ausencia de lámpara CAWS FAIL y salida limpia por altavoces de Capitán/Primer Oficial.',
    ],
    keywords: ['cawu', 'caws', 'fdau', 'alerta', 'aural', '24 posiciones'],
  },
  {
    id: 'ee-comms-rack',
    name: 'Radio Rack E&E: VHF/HF, SELCAL, PA, TCAS & GPWS',
    shortName: 'Radio Rack Comms & Surv (23/34)',
    zoneId: 'zone-ee-bay',
    ata: 'ATA 23-11 / 34-45',
    ataModule: 'ata23',
    station: 'STA 190 – STA 218 (Fwd/Aft Radio Rack)',
    color: '#059669',
    shapeType: 'lru-rack',
    pos: [5.9, -0.78, -0.45],
    cameraPos: [10.4, 0.9, -5.2],
    cameraTarget: [5.9, -0.75, -0.2],
    summary:
      'Repisas de radiocomunicaciones y vigilancia en el rack E&E: VHF Comm 1/2/3, ACARS, HF-1/2, SELCAL N1335, Amplificador PA, ATC, TCAS y GPWS/EGPWS.',
    specs: [
      'Distribución en repisas Forward/Aft Right y Left Radio Racks con conectores rápidos ARINC 404/600.',
      'SELCAL Motorola N1335 con selector de código de 4 letras y activación en ACP/CAWU.',
      'EGPWS / WAGS procesan terreno, windshear (<1,600 ft) y envolventes Modos 1 al 6.',
    ],
    maintenance: [
      'Inspeccionar pines guía coaxiales (TNC/BNC/HN) y amortiguadores de vibración al deslizar LRUs.',
      'Probar VHF/ATC/VOR/ILS/TCAS con equipos de rampa IFR-4000 / IFR-6000 según AMM.',
    ],
    keywords: ['radio rack', 'vhf', 'selcal', 'pa', 'tcas', 'gpws', 'egpws', 'ifr-4000'],
  },
  {
    id: 'antennas-vhf-atc',
    name: 'Antenas Externas: VHF 1/2/3, ATC, TCAS, DME, ADF & LRRA',
    shortName: 'Antenas Fuselaje (23 / 34)',
    zoneId: 'zone-fuselage',
    ata: 'ATA 23 / 34',
    ataModule: 'ata23',
    station: 'STA 180 – STA 720 (Lomo y Vientre)',
    color: '#A78BFA',
    shapeType: 'antennas',
    pos: [3.2, 1.78, 0],
    cameraPos: [7.8, 5.2, 8.5],
    cameraTarget: [2.5, 0.5, 0],
    summary:
      'Conjunto de antenas tipo blade, direccionales TCAS, lazo ADF y apertura plana LRRA ubicadas en el lomo superior y vientre inferior del fuselaje.',
    specs: [
      'VHF-1 superior, VHF-2 inferior y VHF-3 dedicada para comunicaciones ACARS/Voz.',
      'Antenas direccionales TCAS Mode S en lomo y vientre; transpondedores ATC 1/2 y DME 1/2.',
      'Antenas receptoras/transmisoras del Radio Altímetro (LRRA) en vientre con cable coaxial calibrado.',
    ],
    maintenance: [
      'Jamás pintar sobre antenas LRRA ni sobre sellos dieléctricos de fibra; respetar espesor de sellador.',
      'Medir continuidad de enlace a masa (< 2.5 mΩ) tras reinstalación de cada antena y sellar perímetro.',
    ],
    keywords: ['antena', 'vhf', 'tcas', 'atc', 'dme', 'adf', 'lrra'],
  },
  {
    id: 'wheelwell-accel',
    name: 'Acelerómetro Triaxial DFDR & Transductores de Freno',
    shortName: 'Acelerómetro & Frenos (31-31)',
    zoneId: 'zone-fuselage',
    ata: 'ATA 31-31',
    ataModule: 'ata31',
    station: 'STA 680 (Pozo Tren Principal)',
    color: '#C084FC',
    shapeType: 'sensor',
    pos: [0.3, -1.35, 0],
    cameraPos: [5.0, -2.5, 6.2],
    cameraTarget: [0.3, -1.2, 0],
    summary:
      'Acelerómetro triaxial montado cerca del centro de gravedad en la viga quilla del pozo de tren principal derecho y transductores de presión de freno.',
    specs: [
      'Mide aceleraciones Normal (G vertical), Longitudinal y Lateral para registro obligatorio en DFDR.',
      'Transductores hidráulicos alimentados por 28 VDC Radio Left Bus ubicados en mamparo delantero.',
      'Conectores ambientales estancos resistentes a fluidos hidráulicos Skydrol y humedad.',
    ],
    maintenance: [
      'Asegurar orientación de ejes del acelerómetro (flecha FWD hacia proa) y torque de fijación.',
      'Verificar aislamiento EWIS lejos de líneas hidráulicas de alta presión en el pozo MLG.',
    ],
    keywords: ['acelerómetro', 'triaxial', 'freno', 'quilla', 'pozo'],
  },
  {
    id: 'wings-servos-sensors',
    name: 'Servos de Vuelo & 7 Sensores Sincro de Superficies',
    shortName: 'Servos & Sensores Alas (22-10)',
    zoneId: 'zone-wings',
    ata: 'ATA 22-10 / 27-00',
    ataModule: 'ata22',
    station: 'Alas Izquierda & Derecha',
    color: '#EC4899',
    shapeType: 'wing-pair',
    pos: [-2.0, -0.72, 0],
    cameraPos: [4.5, 4.5, 11.5],
    cameraTarget: [-2.0, -0.7, 0],
    summary:
      'Actuadores de alerón, spoilers de vuelo y 7 Surface Position Sensors tipo sincro que realimentan posición exacta de superficies hacia DFGC y FDAU.',
    specs: [
      'Sensores sincro conectados por líneas trifásicas hacia FDAU (DFDR) y canales del DFGC.',
      'Embragues electromagnéticos y interruptores límite integrados al bucle de enganche Autopilot.',
      'Integración con actuador Mach Trim e interconexión de spoilers en alabeo.',
    ],
    maintenance: [
      'Verificar cero eléctrico de sincros tras ajuste mecánico (rigging) de cables o varillas.',
      'Validar respuesta de actuadores mediante el menú interactivo de Maintenance Test del STP.',
    ],
    keywords: ['servo', 'actuador', 'sincro', 'surface position', 'alerón', 'alas'],
  },
  {
    id: 'wings-static-dischargers',
    name: 'Descargadores Estáticos (Static Dischargers)',
    shortName: 'Static Dischargers (23-60)',
    zoneId: 'zone-wings',
    ata: 'ATA 23-60',
    ataModule: 'ata23',
    station: 'Bordes de Fuga & Puntas',
    color: '#F472B6',
    shapeType: 'wingtip-pair',
    pos: [-5.5, -0.65, 0],
    cameraPos: [-0.5, 3.8, 14.5],
    cameraTarget: [-5.5, -0.65, 4.0],
    summary:
      'Varillas resistivas montadas en los bordes de fuga de alas, alerones y estabilizadores para disipar carga triboeléctrica (P-static) sin ruido RF.',
    specs: [
      'Reducen drásticamente interferencia de estática en bandas VHF, HF y ADF durante vuelo en nubes/hielo.',
      'Resistencia controlada en la mecha que evita descargas corona de banda ancha sobre las antenas.',
    ],
    maintenance: [
      'Regla EWIS/AMM: jamás pintar sobre la base de montaje ni sobre el cuerpo resistivo.',
      'Inspeccionar resistencia de contacto base-estructura y reemplazar puntas dobladas o quebradas.',
    ],
    keywords: ['static discharger', 'descargador', 'p-static', 'estática'],
  },
  {
    id: 'engines-jt8d',
    name: 'Motores JT8D-200: Autothrottle (A/T) & Sensores EPR/N1',
    shortName: 'Motores JT8D & A/T (22-30 / 31)',
    zoneId: 'zone-tail',
    ata: 'ATA 22-30 / 73-00',
    ataModule: 'ata22',
    station: 'STA 1040 – STA 1220 (Barquillas)',
    color: '#FB923C',
    shapeType: 'engines-pair',
    pos: [-9.8, 0.55, 0],
    cameraPos: [-3.5, 3.2, 8.8],
    cameraTarget: [-9.8, 0.5, 0],
    summary:
      'Planta motriz trasera doble JT8D-217/219 con transductores de empuje EPR, tacómetros N1/N2, termopares EGT y servos de empuje automático Autothrottle.',
    specs: [
      'Servos A/T controlados por DFGC mantienen IAS/Mach, límite EPR y modo RETARD durante Autoland.',
      'Señales de EPR, N1, Flujo de Combustible y Reversores registradas continuamente por FDAU/DFDR.',
    ],
    maintenance: [
      'Comprobar embrague de deslizamiento de palancas de empuje y microswitches Fuel Shutoff.',
      'Inspeccionar arneses de alta temperatura contra roce en pilones traseros de motores.',
    ],
    keywords: ['motor', 'jt8d', 'autothrottle', 'epr', 'n1', 'empuje'],
  },
  {
    id: 'tail-dfdr-cvr',
    name: 'Grabadores DFDR, CVR & Balizas Submarinas (ULB)',
    shortName: 'DFDR, CVR & ULB (31-31 / 23-71)',
    zoneId: 'zone-tail',
    ata: 'ATA 31-31 / 23-71',
    ataModule: 'ata31',
    station: 'STA 1140 (Cono Trasero Presurizado)',
    color: '#F97316',
    shapeType: 'tail-box',
    pos: [-11.8, 0.35, 0],
    cameraPos: [-7.0, 2.8, 6.8],
    cameraTarget: [-11.8, 0.35, 0],
    summary:
      'Digital Flight Data Recorder (DFDR) y Cockpit Voice Recorder (CVR) blindados contra choque y fuego, equipados con balizas acústicas submarinas ULB de 37.5 kHz.',
    specs: [
      'Montados en zona trasera por ser la sección de mayor supervivencia estructural ante impacto.',
      'ULB Dukane con batería de litio de 30 días de emisión continua al sumergirse en agua.',
      'DFDR alimentado por 115 VAC L ØA con monitoreo continuo POWER VALID / MOTOR VALID / ERASE VALID.',
    ],
    maintenance: [
      'Verificar fecha de vencimiento de batería ULB y limpiar interruptor de agua en inspección programada.',
      'Probar grabación CVR (4 canales: Área, Capt, F/O, PA) y prueba funcional con caja portátil de descarga.',
    ],
    keywords: ['dfdr', 'cvr', 'ulb', 'baliza', 'grabador', 'cockpit voice'],
  },
  {
    id: 'tail-hf-coupler',
    name: 'Antena HF de Cola, Acopladores & Lightning Arrestor',
    shortName: 'Antena & Acoplador HF (23-21)',
    zoneId: 'zone-tail',
    ata: 'ATA 23-21',
    ataModule: 'ata23',
    station: 'STA 1280 – Cono de Cola',
    color: '#EA580C',
    shapeType: 'tail-antenna',
    pos: [-14.4, 0.12, 0],
    cameraPos: [-10.0, 2.5, 6.8],
    cameraTarget: [-14.2, 0.15, 0],
    summary:
      'Antena HF integrada en la estructura del empenaje/cono de cola con sus acopladores de impedancia (HF Couplers 1/2), descargador de rayos y cinta de masa.',
    specs: [
      'Acopladores adaptan la impedancia de la antena física a la banda seleccionada (2–29.999 MHz).',
      'Interlock mutuo evita transmisión simultánea HF-1 y HF-2 dañando receptores adyacentes.',
      'Lightning Arrestor y Ground Strap protegen contra impactos directos de rayo en la cola.',
    ],
    maintenance: [
      'Precaución de seguridad RF y alto voltaje en sintonización (TUNE); respetar secuencia de presurización.',
      'Verificar integridad del Ground Strap y resistencia mínima de aislamiento en aisladores dieléctricos.',
    ],
    keywords: ['hf', 'acoplador', 'coupler', 'lightning arrestor', 'cola'],
  },
  {
    id: 'tail-yaw-stab-servos',
    name: 'Empenaje T-Tail: Yaw Damper, Rudder, Elevador & Mach Trim',
    shortName: 'Servos Cola en T & Trim (22-10)',
    zoneId: 'zone-tail',
    ata: 'ATA 22-10 / 27-20',
    ataModule: 'ata22',
    station: 'Estabilizador Vertical & Horizontal',
    color: '#FB7185',
    shapeType: 'tail-servos',
    pos: [-13.6, 4.1, 0],
    cameraPos: [-7.5, 6.2, 8.8],
    cameraTarget: [-13.5, 3.8, 0],
    summary:
      'Actuadores hidráulicos/eléctricos en serie y paralelo del estabilizador vertical en T: Yaw Damper, Rudder paralelo, Elevadores y Trim de Estabilizador Horizontal.',
    specs: [
      'Yaw Damper amortigua guiñada holandesa (Dutch Roll) mediante acelerómetros laterales y DFGC.',
      'Estabilizador horizontal en lo alto del empenaje con sistema Autotrim acoplado al canal de cabeceo.',
      'Interruptores de corte rápido y sensores sincro de deflexión en timón de dirección y profundidad.',
    ],
    maintenance: [
      'Ejecutar verificación de autoridad de Yaw Damper y prueba de bloqueo de actuadores en tierra.',
      'Confirmar ausencia de juego mecánico excesivo y correcta señal de Trim In Motion hacia CAWS.',
    ],
    keywords: ['yaw damper', 'rudder', 'mach trim', 'estabilizador', 'empenaje', 't-tail'],
  },
];

export function findComponentForSlide(slide, moduleId = '') {
  if (!slide) return null;
  const titleText = String(slide.title || '').replace(/<[^>]+>/g, ' ').toLowerCase();
  const subText = String(slide.subtitle || '').replace(/<[^>]+>/g, ' ').toLowerCase();
  const capText = String(slide.image?.caption || '').replace(/<[^>]+>/g, ' ').toLowerCase();
  const bodyText = [
    ...(Array.isArray(slide.bullets) ? slide.bullets : []),
    ...(Array.isArray(slide.cards) ? slide.cards : []),
    ...(Array.isArray(slide.steps) ? slide.steps : []),
    ...(Array.isArray(slide.buses) ? slide.buses : []),
    ...(Array.isArray(slide.logicPoints) ? slide.logicPoints : []),
    ...(Array.isArray(slide.signals) ? slide.signals : []),
    ...(Array.isArray(slide.circuits) ? slide.circuits : []),
  ]
    .map((x) => (typeof x === 'string' ? x : JSON.stringify(x)))
    .join(' ')
    .replace(/<[^>]+>/g, ' ')
    .toLowerCase();

  let bestComp = null;
  let bestScore = 0;

  for (const comp of MD80_COMPONENTS) {
    let score = comp.ataModule === moduleId ? 3 : 0;
    for (const kw of comp.keywords || []) {
      const k = kw.toLowerCase();
      if (titleText.includes(k)) score += 10;
      if (subText.includes(k)) score += 5;
      if (capText.includes(k)) score += 5;
      if (bodyText.includes(k)) score += 2;
    }
    if (score > bestScore) {
      bestScore = score;
      bestComp = comp;
    }
  }

  return bestScore >= 5 ? bestComp : null;
}
