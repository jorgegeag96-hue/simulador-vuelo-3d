'use strict';

const CAMERAS = [
  'Persecución',
  'Cabina / HUD',
  'Ala / Nacela',
  'Morro',
  'Flyby',
  'Torre',
  'Cola / Táctica'
];

const AIRCRAFT_DEFS = [
  {
    id: 'cessna',
    name: 'Cessna 172 Skyhawk',
    category: 'civ',
    tag: 'Civil / Hélice',
    desc: 'Entrenador ligero de ala alta, muy noble, ideal para despegues cortos y vistas panorámicas.',
    cockpitType: 'prop',
    audioType: 'prop',
    engLabel: 'RPM',
    maxSpeedKts: 132,
    cruiseKts: 108,
    stallKts: 48,
    vneKts: 163,
    mass: 1110,
    thrustN: 4600,
    abMultiplier: 1.0,
    hasAB: false,
    hasRev: false,
    hasRetractGear: false,
    maxG: 3.8,
    minG: -1.5,
    rollRate: 0.42,
    pitchRate: 0.28,
    yawRate: 0.21,
    inputExpo: 1.65,
    rampIn: 3.8,
    rampReturn: 4.5,
    angDamp: 4.2,
    wingArea: 16.2,
    dragBase: 0.032,
    gearDrag: 0.015,
    spoilerDrag: 0.065,
    fuelBurn: 0.0022,
    groundHeight: 1.65,
    brakeDecel: 8.5,
    flaps: [
      { label: '0°', deg: 0, cl: 0.0, cd: 0.0, stallKts: 48 },
      { label: '10°', deg: 10, cl: 0.25, cd: 0.018, stallKts: 44 },
      { label: '20°', deg: 20, cl: 0.45, cd: 0.036, stallKts: 41 },
      { label: '30°', deg: 30, cl: 0.62, cd: 0.058, stallKts: 38 }
    ],
    stats: { speed: 24, agility: 62, climb: 35, range: 65 },
    livery: { primary: 0xf4f6f9, accent: 0x0284c7, belly: 0x1e293b, glass: 0x93c5fd },
    cams: {
      cockpit: { x: 0.6, y: 0.65, z: -0.22, fov: 66 },
      wing: { x: -0.6, y: 1.35, z: 5.8, lookX: 1.4, lookY: -0.2, lookZ: 0, fov: 62 },
      nose: { x: 3.8, y: 0.25, z: 0, fov: 68 },
      tail: { x: -7.5, y: 2.8, z: 0, fov: 60 }
    }
  },
  {
    id: 'airliner',
    name: 'A320neo Comercial',
    category: 'civ',
    tag: 'Comercial / Jet',
    desc: 'Bimotor comercial de fuselaje estrecho con cabina glass-cockpit, spoilers, reversa y piloto automático completo.',
    cockpitType: 'glass',
    audioType: 'airliner',
    engLabel: 'N1',
    maxSpeedKts: 470,
    cruiseKts: 340,
    stallKts: 112,
    vneKts: 505,
    mass: 64000,
    thrustN: 350000,
    abMultiplier: 1.0,
    hasAB: false,
    hasRev: true,
    hasRetractGear: true,
    maxG: 2.5,
    minG: -1.0,
    rollRate: 0.35,
    pitchRate: 0.22,
    yawRate: 0.17,
    inputExpo: 1.70,
    rampIn: 2.9,
    rampReturn: 3.6,
    angDamp: 3.2,
    wingArea: 122.6,
    dragBase: 0.024,
    gearDrag: 0.035,
    spoilerDrag: 0.11,
    fuelBurn: 0.0032,
    groundHeight: 3.2,
    brakeDecel: 9.8,
    flaps: [
      { label: '0°', deg: 0, cl: 0.0, cd: 0.0, stallKts: 112 },
      { label: '15°', deg: 15, cl: 0.36, cd: 0.028, stallKts: 103 },
      { label: '30°', deg: 30, cl: 0.64, cd: 0.058, stallKts: 97 },
      { label: 'FULL', deg: 40, cl: 0.88, cd: 0.098, stallKts: 92 }
    ],
    stats: { speed: 58, agility: 46, climb: 58, range: 92 },
    livery: { primary: 0xf8fafc, accent: 0x0ea5e9, belly: 0x334155, glass: 0x38bdf8 },
    cams: {
      cockpit: { x: 13.6, y: 1.6, z: -0.52, fov: 64 },
      wing: { x: -1.5, y: 1.8, z: 12.2, lookX: 4, lookY: 0, lookZ: 0, fov: 58 },
      nose: { x: 18.2, y: 0.5, z: 0, fov: 68 },
      tail: { x: -24, y: 8.2, z: 0, fov: 60 }
    }
  },
  {
    id: 'viper',
    name: 'F-16C Viper',
    category: 'mil',
    tag: 'Caza Multirrol',
    desc: 'Caza ligero monomotor con cúpula burbuja, HUD holográfico verde, alta maniobrabilidad 9G y postquemador.',
    cockpitType: 'fighter',
    audioType: 'fighter',
    engLabel: 'RPM',
    maxSpeedKts: 960,
    cruiseKts: 480,
    stallKts: 118,
    vneKts: 1180,
    mass: 11800,
    thrustN: 106000,
    abMultiplier: 1.48,
    hasAB: true,
    hasRev: false,
    hasRetractGear: true,
    maxG: 9.0,
    minG: -3.0,
    rollRate: 0.90,
    pitchRate: 0.49,
    yawRate: 0.31,
    inputExpo: 1.45,
    rampIn: 4.8,
    rampReturn: 5.5,
    angDamp: 5.0,
    wingArea: 27.9,
    dragBase: 0.022,
    gearDrag: 0.04,
    spoilerDrag: 0.16,
    fuelBurn: 0.0052,
    groundHeight: 1.9,
    brakeDecel: 12.5,
    flaps: [
      { label: 'UP', deg: 0, cl: 0.0, cd: 0.0, stallKts: 118 },
      { label: 'CMB', deg: 12, cl: 0.28, cd: 0.02, stallKts: 108 },
      { label: 'LDG', deg: 28, cl: 0.56, cd: 0.055, stallKts: 98 }
    ],
    stats: { speed: 86, agility: 95, climb: 90, range: 54 },
    livery: { primary: 0x64748b, accent: 0x334155, belly: 0x94a3b8, glass: 0xfde68a },
    cams: {
      cockpit: { x: 4.1, y: 1.05, z: 0, fov: 68 },
      wing: { x: -1.8, y: 0.65, z: 5.4, lookX: 4, lookY: 0, lookZ: 0, fov: 64 },
      nose: { x: 8.8, y: 0.15, z: 0, fov: 72 },
      tail: { x: -13.5, y: 3.8, z: 0, fov: 62 }
    }
  },
  {
    id: 'interceptor',
    name: 'F-22 Raptor',
    category: 'mil',
    tag: 'Interceptor Furtivo',
    desc: 'Caza supersónico bimotor con empuje vectorial, supercrucero, doble cola inclinada y radar táctico.',
    cockpitType: 'stealth',
    audioType: 'fighter',
    engLabel: 'RPM',
    maxSpeedKts: 1180,
    cruiseKts: 620,
    stallKts: 114,
    vneKts: 1450,
    mass: 19700,
    thrustN: 215000,
    abMultiplier: 1.52,
    hasAB: true,
    hasRev: false,
    hasRetractGear: true,
    maxG: 9.5,
    minG: -3.5,
    rollRate: 0.84,
    pitchRate: 0.52,
    yawRate: 0.35,
    inputExpo: 1.45,
    rampIn: 4.6,
    rampReturn: 5.4,
    angDamp: 4.8,
    wingArea: 78.0,
    dragBase: 0.019,
    gearDrag: 0.038,
    spoilerDrag: 0.18,
    fuelBurn: 0.0058,
    groundHeight: 2.2,
    brakeDecel: 13.8,
    flaps: [
      { label: 'UP', deg: 0, cl: 0.0, cd: 0.0, stallKts: 114 },
      { label: 'MAN', deg: 15, cl: 0.34, cd: 0.022, stallKts: 102 },
      { label: 'LDG', deg: 32, cl: 0.65, cd: 0.06, stallKts: 92 }
    ],
    stats: { speed: 100, agility: 98, climb: 100, range: 74 },
    livery: { primary: 0x475569, accent: 0x1e293b, belly: 0x64748b, glass: 0xd97706 },
    cams: {
      cockpit: { x: 4.8, y: 1.15, z: 0, fov: 68 },
      wing: { x: -2.0, y: 0.7, z: 6.8, lookX: 4, lookY: 0, lookZ: 0, fov: 62 },
      nose: { x: 10.6, y: 0.15, z: 0, fov: 72 },
      tail: { x: -16.5, y: 4.4, z: 0, fov: 62 }
    }
  },
  {
    id: 'classic_v1',
    name: 'Jet Clásico v1 (EC-GML)',
    category: 'civ',
    tag: 'Clásico v1 / Jet',
    desc: 'El modelo original v1 con fuselaje perfilado, alas con diedro y winglets naranjas, turbinas con álabes animados y cola extruida azul marino.',
    cockpitType: 'glass',
    audioType: 'airliner',
    engLabel: 'N1',
    maxSpeedKts: 485,
    cruiseKts: 330,
    stallKts: 110,
    vneKts: 515,
    mass: 62000,
    thrustN: 345000,
    abMultiplier: 1.0,
    hasAB: false,
    hasRev: true,
    hasRetractGear: true,
    maxG: 2.6,
    minG: -1.0,
    rollRate: 0.38,
    pitchRate: 0.24,
    yawRate: 0.18,
    inputExpo: 1.65,
    rampIn: 3.1,
    rampReturn: 3.8,
    angDamp: 3.5,
    wingArea: 124.0,
    dragBase: 0.023,
    gearDrag: 0.034,
    spoilerDrag: 0.115,
    fuelBurn: 0.0031,
    groundHeight: 3.05,
    brakeDecel: 9.8,
    flaps: [
      { label: '0°', deg: 0, cl: 0.0, cd: 0.0, stallKts: 110 },
      { label: '10°', deg: 10, cl: 0.26, cd: 0.018, stallKts: 104 },
      { label: '20°', deg: 20, cl: 0.48, cd: 0.038, stallKts: 99 },
      { label: '30°', deg: 30, cl: 0.68, cd: 0.062, stallKts: 95 },
      { label: 'FULL', deg: 40, cl: 0.88, cd: 0.095, stallKts: 91 }
    ],
    stats: { speed: 62, agility: 52, climb: 60, range: 94 },
    livery: { primary: 0xf4f7fb, accent: 0xf97316, belly: 0x334155, glass: 0x0b1f30 },
    cams: {
      cockpit: { x: 12.8, y: 1.45, z: 0, fov: 64 },
      wing: { x: -1.6, y: 1.8, z: 12.2, lookX: 4, lookY: 0, lookZ: 0, fov: 58 },
      nose: { x: 16.8, y: 0.45, z: 0, fov: 68 },
      tail: { x: -25.0, y: 8.6, z: 0, fov: 60 }
    }
  }
];

const MAP_DEFS = [
  {
    id: 'archipelago',
    name: 'Archipiélago Costero',
    tag: 'Oceánico / Islas',
    desc: 'Región de 60 km con islas volcánicas, aguas turquesa y 4 aeropuertos/bases navales muy separados.',
    size: 64000,
    waterLevel: 0,
    skyTop: 0x0f3b6e,
    skyMid: 0x4fa3d9,
    skyBottom: 0xdbeafe,
    fogColor: 0x8cc2e6,
    fogDensity: 0.000038,
    sunColor: 0xfff7e6,
    waterColor: 0x0b5d8a,
    terrainType: 'archipelago',
    airports: [
      { id: 'SKOR', name: 'Intl. Bahía', type: 'civil', x: -14000, z: 2000, elev: 4, hdg: 90, len: 2800, wid: 54 },
      { id: 'ISLN', name: 'Isla Norte', type: 'civil', x: -2500, z: -13500, elev: 8, hdg: 140, len: 1900, wid: 42 },
      { id: 'PORT', name: 'Puerto del Sur', type: 'civil', x: 6000, z: 12000, elev: 6, hdg: 60, len: 2300, wid: 48 },
      { id: 'NAVB', name: 'Base Naval Punta Roca', type: 'military', x: 15500, z: -3000, elev: 12, hdg: 180, len: 2700, wid: 52 }
    ]
  },
  {
    id: 'alpine',
    name: 'Valle Alpino',
    tag: 'Montaña / Nieve',
    desc: 'Cordillera nevada de gran altitud con lagos glaciales, valles verdes y 4 aeródromos de montaña.',
    size: 64000,
    waterLevel: 380,
    skyTop: 0x102a52,
    skyMid: 0x5c96cc,
    skyBottom: 0xe6f0fa,
    fogColor: 0xaecae2,
    fogDensity: 0.000042,
    sunColor: 0xfff9f0,
    waterColor: 0x1a5e75,
    terrainType: 'alpine',
    airports: [
      { id: 'ALPN', name: 'Valle Central', type: 'civil', x: -13500, z: 3000, elev: 520, hdg: 90, len: 2600, wid: 50 },
      { id: 'GLAC', name: 'Glaciar Alto', type: 'civil', x: -3000, z: -12500, elev: 920, hdg: 120, len: 1900, wid: 42 },
      { id: 'LAGO', name: 'Lago Esmeralda', type: 'civil', x: 10500, z: 5000, elev: 600, hdg: 70, len: 2400, wid: 48 },
      { id: 'BMTN', name: 'Base Aérea Cumbre', type: 'military', x: 14500, z: -11500, elev: 1080, hdg: 180, len: 2800, wid: 54 }
    ]
  },
  {
    id: 'desert',
    name: 'Campo Desértico',
    tag: 'Militar / Cañones',
    desc: 'Extenso desierto de mesas rojas, salares y 4 grandes bases aéreas de pruebas supersónicas.',
    size: 68000,
    waterLevel: -40,
    skyTop: 0x1c4678,
    skyMid: 0x7cb0d8,
    skyBottom: 0xf7e3c3,
    fogColor: 0xd9c2a3,
    fogDensity: 0.000032,
    sunColor: 0xffeed2,
    waterColor: 0x2b6e7f,
    terrainType: 'desert',
    airports: [
      { id: 'EDWR', name: 'Base Mojave', type: 'military', x: -16000, z: 4000, elev: 180, hdg: 90, len: 3400, wid: 60 },
      { id: 'SALT', name: 'Salares del Norte', type: 'military', x: -4000, z: -16000, elev: 140, hdg: 160, len: 3800, wid: 64 },
      { id: 'CANY', name: 'Cañón Rojo', type: 'civil', x: 6500, z: 13500, elev: 310, hdg: 40, len: 2300, wid: 46 },
      { id: 'AREA', name: 'Sector 51 Exp.', type: 'military', x: 16500, z: -4500, elev: 220, hdg: 140, len: 3500, wid: 58 }
    ]
  }
];

const MISSIONS = [
  // Free flight works on ANY map using user-chosen origin/destination
  {
    id: 'free',
    mapId: 'any',
    name: 'Vuelo Libre (Origen → Destino)',
    tag: 'Libre',
    desc: 'Elige aeropuerto de salida y destino. Despega, navega con piloto automático o manual y aterriza donde quieras.',
    mode: 'takeoff',
    windZ: 0,
    engineOut: false
  },
  // Archipelago missions
  {
    id: 'arch_xc',
    mapId: 'archipelago',
    name: 'Ruta Costera: Bahía → Isla Norte',
    tag: 'Ruta XC',
    desc: 'Despegue en SKOR, crucero sobre el océano (~19 km) y aterrizaje en la pista corta de Isla Norte.',
    mode: 'takeoff',
    originId: 'SKOR',
    destId: 'ISLN',
    recommendedAc: 'airliner',
    windZ: 2.5
  },
  {
    id: 'arch_nav',
    mapId: 'archipelago',
    name: 'Despliegue Naval: Bahía → Punta Roca',
    tag: 'Militar',
    desc: 'Tránsito de alta velocidad de casi 30 km cruzando el archipiélago hacia la Base Naval Punta Roca.',
    mode: 'takeoff',
    originId: 'SKOR',
    destId: 'NAVB',
    recommendedAc: 'viper',
    windZ: 4.0
  },
  {
    id: 'arch_app',
    mapId: 'archipelago',
    name: 'Aproximación con Viento Cruzado',
    tag: 'Aproximación',
    desc: 'Final establecida hacia Bahía (RWY 09) con viento lateral de 14 nudos. Corrige rumbo y toca suave.',
    mode: 'approach',
    originId: 'SKOR',
    destId: 'SKOR',
    recommendedAc: 'airliner',
    windZ: 7.2
  },
  {
    id: 'arch_eng',
    mapId: 'archipelago',
    name: 'Emergencia: Planeo Sin Motor',
    tag: 'Emergencia',
    desc: 'Fallo total de motor en aproximación al Aeropuerto Bahía. Gestiona energía y aterriza en pista.',
    mode: 'approach',
    originId: 'SKOR',
    destId: 'SKOR',
    recommendedAc: 'cessna',
    windZ: 2.0,
    engineOut: true
  },
  // Alpine missions
  {
    id: 'alp_xc',
    mapId: 'alpine',
    name: 'Cruce Alpino: Valle → Lago Esmeralda',
    tag: 'Ruta XC',
    desc: 'Despegue en Valle Central (520 m), supera las cumbres y desciende hacia Lago Esmeralda (~24 km).',
    mode: 'takeoff',
    originId: 'ALPN',
    destId: 'LAGO',
    recommendedAc: 'airliner',
    windZ: 3.5
  },
  {
    id: 'alp_glac',
    mapId: 'alpine',
    name: 'Aterrizaje en Glaciar Alto',
    tag: 'Desafío',
    desc: 'Aproximación a pista de montaña a 920 m de altitud rodeada de picos nevados.',
    mode: 'approach',
    originId: 'GLAC',
    destId: 'GLAC',
    recommendedAc: 'cessna',
    windZ: 4.5
  },
  {
    id: 'alp_mil',
    mapId: 'alpine',
    name: 'Intercepción Cumbre: Valle → Base Aérea',
    tag: 'Militar',
    desc: 'Despliegue supersónico de 31 km hacia la Base Aérea Cumbre a 1,080 m de elevación.',
    mode: 'takeoff',
    originId: 'ALPN',
    destId: 'BMTN',
    recommendedAc: 'interceptor',
    windZ: 5.0
  },
  // Desert missions
  {
    id: 'des_xc',
    mapId: 'desert',
    name: 'Prueba Supersónica: Mojave → Sector 51',
    tag: 'Militar',
    desc: '33 km a través de cañones rojos y salares hasta la base experimental Sector 51.',
    mode: 'takeoff',
    originId: 'EDWR',
    destId: 'AREA',
    recommendedAc: 'interceptor',
    windZ: 2.0
  },
  {
    id: 'des_salt',
    mapId: 'desert',
    name: 'Vuelo de Pruebas: Mojave → Salares',
    tag: 'Ruta XC',
    desc: 'Despegue de Mojave rumbo norte hacia la pista de 3.8 km en Salares del Norte (~23 km).',
    mode: 'takeoff',
    originId: 'EDWR',
    destId: 'SALT',
    recommendedAc: 'viper',
    windZ: 3.0
  },
  {
    id: 'des_app',
    mapId: 'desert',
    name: 'Aproximación Cañón Rojo',
    tag: 'Aproximación',
    desc: 'Desciende hacia la meseta de Cañón Rojo con ráfagas térmicas laterales.',
    mode: 'approach',
    originId: 'CANY',
    destId: 'CANY',
    recommendedAc: 'airliner',
    windZ: 6.0
  }
];

const GUIDE_CONTENT = {
  instruments: [
    { title: 'Cinta de Velocidad (IAS)', text: 'Izquierda del HUD/PFD. Muestra velocidad indicada en nudos (kts). La franja roja indica entrada en pérdida (stall) o exceso de velocidad (VNE).' },
    { title: 'Altímetro / Cinta de Altitud (ALT)', text: 'Derecha del HUD/PFD. Altitud barométrica sobre el nivel del mar en pies (ft). Debajo se muestra AGL (altura real sobre el suelo por radioaltímetro).' },
    { title: 'Indicador de Velocidad Vertical (VSI)', text: 'Junto al altímetro. Indica si subes (+) o desciendes (−) en pies por minuto (fpm). Para un aterrizaje suave busca entre −100 y −300 fpm al tocar.' },
    { title: 'Horizonte Artificial y Escalera de Cabeceo', text: 'Centro de la pantalla. La línea del horizonte muestra tu ángulo de alabeo (roll) y las barras en grados tu cabeceo (pitch).' },
    { title: 'Cinta de Rumbo (HDG)', text: 'Parte superior. Rumbo magnético actual (000°–360°). El rombo/marca ámbar señala la dirección directa hacia el aeropuerto de destino.' },
    { title: 'G-Meter y Ángulo de Ataque (AoA)', text: 'Muestra la carga G actual (los cazas aguantan hasta 9G) y el AoA. Si el AoA sube demasiado a baja velocidad, suena la alerta de pérdida (STALL).' },
    { title: 'Empuje (N1 / RPM) y Combustible', text: 'Porcentaje de potencia del motor. En cazas militares, superar el 100% activa el postquemador (AB) con máximo empuje y mayor consumo.' },
    { title: 'PFD Estilo Airbus (I)', text: 'Pantalla Primaria de Vuelo con FMA superior (SPEED, G/S, LOC, AP1, FD, A/THR), horizonte artificial azul/marrón, barras verdes del Director de Vuelo (FD), cintas de velocidad/altitud con tambor verde, VSI trapezoidal, QNH 1013, radioaltímetro y diamantes ILS (LOC/G/S).' },
    { title: 'Radar Dinámico Móvil (T / U)', text: 'Esquina inferior derecha. Se centra en tu avión y gira/desplaza aeropuertos, pistas y ruta en tiempo real. Pulsa T para alternar Track-Up / North-Up y U para cambiar el alcance (10 / 20 / 40 km).' }
  ],
  controls: [
    { title: 'Vuelo Primario', text: 'W/S o ↑/↓ para cabeceo (nariz abajo/arriba). A/D o ←/→ para alabeo (virajes rápidos). Q/E para timón de dirección (yaw).' },
    { title: 'Empuje y Postquemador', text: 'Shift /Ctrl o el control deslizante inferior ajustan potencia. R activa reversa en aviones comerciales. K activa/desactiva Postquemador (AB) en cazas.' },
    { title: 'Tren, Flaps y Aerofrenos', text: 'G: Tren de aterrizaje. F: Flaps por etapas (más sustentación a baja velocidad). S / boton AIRBRK: Aerofreno/spoilers. B / Espacio: Frenos de rueda.' },
    { title: 'Trim y Luces', text: '[ y ] ajustan el compensador (trim) para mantener el morro estable sin sujetar el mando. L enciende o apaga las luces de navegación y aterrizaje.' },
    { title: 'Cámaras y Utilidades', text: 'C alterna entre las 7 cámaras (Persecución, Cabina/HUD, Ala, Morro, Flyby, Torre y Cola). H abre esta guía. P pausa. M silencia audio.' },
    { title: 'Piloto Automático', text: 'Z: AP Master. N: Modo NAV/HDG hacia destino. V: ALT Hold. X: Auto-Throttle (SPD). Mover con fuerza el mando desconecta el AP automáticamente.' }
  ],
  aircraft: [
    { title: 'Cessna 172 Skyhawk (Civil)', text: 'Ligero, hélice, cabina clásica con relojes analógicos. Muy fácil de volar, pérdida baja (48 kts), ideal para pistas cortas.' },
    { title: 'A320neo Comercial (Civil)', text: 'Reactor bimotor pesado con cabina glass-cockpit, flaps en 4 posiciones, spoilers y empuje reverso. Velocidad de crucero ~340 kts.' },
    { title: 'F-16C Viper (Militar)', text: 'Caza multirrol ultra ágil con cúpula burbuja, HUD holográfico verde, límite 9G y postquemador. Gran velocidad de alabeo.' },
    { title: 'F-22 Raptor (Militar)', text: 'Interceptor supersónico bimotor furtivo con empuje vectorial, supercrucero y radar táctico. Alcanza Mach 2+ con postquemador.' },
    { title: 'Jet Clásico v1 (EC-GML)', text: 'El modelo original de la v1 restaurado al detalle: fuselaje perfilado LatheGeometry, alas con diedro y winglets naranjas, turbinas con 14 álabes giratorios, cola extruida azul marino y tren doble retráctil.' }
  ],
  autopilot: [
    { title: 'AP MASTER (Z)', text: 'Interruptor maestro. Al activarlo, gestiona automáticamente los modos seleccionados (NAV, ALT, SPD).' },
    { title: 'HDG / NAV (N)', text: 'Gira y estabiliza la aeronave automáticamente hacia la marcación del aeropuerto de destino seleccionado en la ruta.' },
    { title: 'ALT HOLD (V)', text: 'Mantiene la altitud objetivo actual ajustando cabeceo y velocidad vertical suavemente.' },
    { title: 'SPD / Auto-Throttle (X)', text: 'Regula automáticamente la potencia del motor para sostener la velocidad objetivo indicada en nudos.' },
    { title: 'Desconexión de Seguridad', text: 'Un movimiento brusco del mando, entrar en pérdida o tocar tierra desconectará el piloto automático con aviso acústico.' }
  ],
  flight: [
    { title: '1. Despegue', text: 'Aplica frenos fuera, flaps en primera etapa (10°–15°), empuje al 100% (o AB en cazas). Tira suavemente de la palanca al alcanzar velocidad de rotación.' },
    { title: '2. Ascenso y Crucero', text: 'Retrae tren (G) y flaps (F) tras despegar. Sube a altitud de crucero y activa AP MASTER + NAV + ALT + SPD si quieres volar relajado.' },
    { title: '3. Navegación', text: 'Sigue el marcador ámbar de la cinta superior o la línea punteada del minimapa hacia el aeropuerto destino.' },
    { title: '4. Aproximación y Aterrizaje', text: 'Reduce empuje, despliega aerofreno si vas rápido, baja flaps progresivamente y baja el tren (G). Busca velocidad de aproximación y desciende suavemente.' },
    { title: '5. Frenado en Pista', text: 'Al tocar tierra, corta empuje, activa spoilers/aerofreno, reversa (R en comercial) y mantén frenos (B o Espacio) hasta detenerte.' }
  ]
};

// Math / Navigation utilities
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const degToRad = d => d * Math.PI / 180;
const radToDeg = r => r * 180 / Math.PI;
const M_TO_FT = 3.28084;
const MS_TO_KTS = 1.94384;
const KTS_TO_MS = 1 / MS_TO_KTS;

function normHeading(deg) {
  let h = deg % 360;
  if (h < 0) h += 360;
  return h;
}

function angleDiffDeg(target, current) {
  let d = (target - current + 540) % 360 - 180;
  return d;
}

function getDistanceM(x1, z1, x2, z2) {
  return Math.hypot(x2 - x1, z2 - z1);
}

// Heading where +X is 090° (East) and -Z is 000° (North)
function getBearingDeg(x1, z1, x2, z2) {
  const dx = x2 - x1;
  const dz = z2 - z1;
  return normHeading(radToDeg(Math.atan2(dx, -dz)));
}

function headingToYaw(hdgDeg) {
  return degToRad(90 - hdgDeg);
}

function yawToHeading(yaw) {
  return normHeading(90 - radToDeg(yaw));
}

function getAircraftById(id) {
  return AIRCRAFT_DEFS.find(a => a.id === id) || AIRCRAFT_DEFS[1];
}

function getMapById(id) {
  return MAP_DEFS.find(m => m.id === id) || MAP_DEFS[0];
}

function getAirportById(mapDef, id) {
  return mapDef.airports.find(ap => ap.id === id) || mapDef.airports[0];
}

// Shared mutable simulation state
const state = {
  mode: 'menu', // 'menu' | 'playing' | 'paused' | 'debrief'
  acId: 'airliner',
  mapId: 'archipelago',
  missionId: 'arch_xc',
  originId: 'SKOR',
  destId: 'ISLN',
  cameraIndex: 0,
  pfdVisible: true,
  radarMode: 'track', // 'track' (track-up, aircraft facing up) | 'north' (north-up)
  radarRangeKm: 20,   // 10 | 20 | 40
  simTime: 0,
  missionTime: 0,
  x: 0, y: 10, z: 0,
  vx: 0, vy: 0, vz: 0,
  speed: 0,
  ias: 0,
  mach: 0,
  pitch: 0,
  roll: 0,
  yaw: 0,
  pitchVel: 0,
  rollVel: 0,
  yawVel: 0,
  throttle: 0,
  n1: 20,
  abActive: false,
  revActive: false,
  flapsIdx: 0,
  gearDown: true,
  spoilers: false,
  braking: false,
  lightsOn: true,
  trimDeg: 0,
  fuel: 100,
  aoaDeg: 0,
  vsFpm: 0,
  gLoad: 1.0,
  aglFt: 0,
  altFt: 0,
  hdgDeg: 90,
  onGround: true,
  engineOut: false,
  crashed: false,
  landedAtAirportId: null,
  landingPhase: 'none',   // none | rollout | stopped | done
  landingApId: null,
  landingTimer: 0,
  landingRollM: 0,
  tdX: 0,
  tdZ: 0,
  hasTakenOff: false,
  maxSpeedReached: 0,
  maxAltReached: 0,
  touchdownFpm: 0,
  touchdownG: 1.0,
  windZ: 0,
  windX: 0,
  camShake: 0,
  stallWarn: false,
  stallIntensity: 0,
  gpwsWarn: '',
  gearWarn: false,
  overspeedWarn: false,
  ap: {
    master: false,
    nav: false,
    alt: false,
    spd: false,
    targetAltFt: 3500,
    targetSpdKts: 220
  },
  controls: {
    pitch: 0,
    roll: 0,
    yaw: 0,
    joyPitch: 0,
    joyRoll: 0,
    tiltPitch: 0,
    tiltRoll: 0,
    smoothPitch: 0,
    smoothRoll: 0,
    smoothYaw: 0
  }
};
