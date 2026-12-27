/*
 * Quantum Frontier: historia y servicios de cada planeta
 * STORIES: lo que se lee al aterrizar. image: ilustración (sin ella se usa una vista del planeta). next: destino que
 *   marca al despegar. later: agregados para quien ya visitó otro planeta, { planeta: texto }.
 * PLANET_SERVICES: taller, tienda y misiones.
 *
 * El hilo: tu nave fue de R., una piloto que transportaba cajas. Las cajas eran huevos, los huevos son los núcleos que
 * vuelan las naves automáticas, y el primero de todos está soldado debajo de tu asiento.
 */
const IMAGES = './quantumfrontier/assets/images/';
const STORIES = {
  // ---------- Helios ----------
  'Asteria Prime': {
    image: 'planets.jpeg',
    next: 'Helion IV',
    text: 'La mina se vació en una noche. Quedaron los platos servidos y las perforadoras encendidas. El puerto registra un solo despegue después de la evacuación: un carguero rumbo a Helion IV. Firmó una tal R. La matrícula de esa nave es la misma que la tuya.'
  },
  'Helion IV': {
    image: 'planets3.jpeg',
    next: 'Glacialis',
    text: 'Los mercenarios de Helion cobran por no preguntar, pero uno habla. R. pasó con doce cajas tibias al tacto. Pagó de más y pidió una sola cosa: frío, todo el que hubiera. Le vendieron una bóveda en Glacialis.'
  },
  Glacialis: {
    next: 'Pyrrhos',
    text: 'En la bóveda hay un hueco con la forma de doce cajas y un cartel: “No abrir si golpean desde adentro”. Los técnicos se fueron hace un año. La última orden impresa manda todo a la forja de Pyrrhos. Alguien tachó “forja” y escribió “incubadora”.'
  },
  Pyrrhos: {
    image: 'planets44.jpeg',
    next: 'Aridus',
    text: 'La forja trabaja sola y a 38 grados: inútil para fundir metal, ideal para empollar. Faltan once cajas. La que queda está rota desde adentro. Unas marcas de arrastre cruzan la pista y terminan donde despegó una nave hacia Aridus.'
  },
  Aridus: {
    next: 'Tempest Major',
    text: 'Dos soles y un puesto de escucha enterrado en la arena, apuntando a Tempest Major. Lleva diez años grabando la misma señal: siete pulsos, pausa, siete pulsos. En la consola alguien rayó con un destornillador: “Contesté. Perdón. R.”'
  },
  'Tempest Major': {
    text: 'Adentro de la tormenta la señal se oye sin radio. No nace aquí, rebota. Viene de dos lugares, Nyx y Lyra. Con cada pulso, tu nave enciende las luces sin que toques nada. Siete veces. Es un buen momento para preguntarse quién la voló antes.'
  },

  // ---------- Nyx ----------
  Micelia: {
    image: 'planetsplanets2.jpeg',
    next: 'Fungaria',
    text: 'Aquí las cajas tienen otro nombre: huevos. Crecen bajo los hongos y brillan cuando pasa una nave. Un recolector te muestra un dibujo de hace diez años: una mujer, doce huevos y tu nave. Ella dijo que se los llevaba para salvarlos. Salió hacia Fungaria.'
  },
  Fungaria: {
    image: 'planetsplanets22.jpeg',
    next: 'Nidaria',
    text: 'Pistas nuevas y contenedores con sellos de Helion IV. Se llevan trescientos huevos por mes. En la garita hay una lista con dos compradores y, al margen, la letra de R.: “A los dos no”. La orden de carga siguiente sale de Nidaria.',
    later: { 'Helion IV': 'Reconoces la tinta de los sellos: todavía mancha los dedos.' }
  },
  Nidaria: {
    image: 'planetsplanets3%202.jpeg',
    next: 'Abisal',
    text: 'Los recolectores pintan las naves que se llevan sus huevos. Las que vuelven ya no traen piloto: los huevos aprendieron a volarlas. De noche les cantan para calmarlos. La canción tiene siete notas. Una nave pintada quedó amarrada en Abisal.'
  },
  Abisal: {
    image: 'planets7.jpeg',
    text: 'A dos kilómetros de profundidad, cada huevo se convierte en un núcleo de combate. Los pedidos llegan desde Keth, firmados por el almirante Draxis. En un casillero hay un traje de vuelo de tu talla. El parche dice R. y está recién lavado.'
  },

  // ---------- Lyra ----------
  Coralia: {
    image: 'planets8.jpeg',
    next: 'Sonara',
    text: 'Las torres de Coralia disparan luz al cielo siete veces por hora. Parecen faros, pero la encargada baja la voz: son respuestas. Algo preguntó primero, hace diez años, y la gente de aquí contestó por cortesía. Desde entonces no se animan a parar.'
  },
  Sonara: {
    next: 'Vitrea',
    text: 'Los cristales de Sonara guardan sonidos. Uno repite la voz de R.: “Si estás escuchando esto, te vendieron mi nave. No la lleves a un taller. Mira debajo del asiento”. Hay una placa soldada que no figura en los planos. Está tibia.'
  },
  Vitrea: {
    text: 'Un cartógrafo compara la placa con sus archivos y se aleja un paso. Es un núcleo, el primero que salió de Nyx, y sigue dormido. Todos los demás lo buscan. Eso explica por qué te atacan apenas te acercas. En Vesper sabían despertarlos.'
  },

  // ---------- Vesper ----------
  Castra: {
    image: 'planets2.jpeg',
    next: 'Nimbra',
    text: 'La ciudadela de Castra estudiaba los huevos antes de que valieran dinero. La jefa del proyecto era Rhea Oriol. En su legajo falta la foto y sobra una nota: “Renunció llevándose el primero. No la persigan. Va a volver por los otros”.'
  },
  Nimbra: {
    next: 'Ocaso',
    text: 'Nimbra descubrió algo incómodo: dos núcleos que se encuentran dejan de obedecer y se ponen a conversar. Los informes lo llaman falla. Para evitarla, los venden separados, a ejércitos que solo se acercan para dispararse.'
  },
  Ocaso: {
    text: 'La última grabación de Rhea se hizo en tu cabina: “Todo va a parar a Vharok. Una mitad para el Dominio, la otra para el Enjambre. Cada bando tiene un núcleo madre. Si caen los dos, los demás se callan. Yo no pude entrar. La nave conoce el camino”.'
  },

  // ---------- Keth ----------
  'Keth Menor': {
    image: 'planetsplanets3.jpeg',
    next: 'Obelia',
    text: 'Una mecánica reconoce tu nave antes de que apagues el motor. “La dueña anterior me pagó para borrarle la memoria”, dice. “Le hice caso, casi del todo.” Quedó una coordenada que la nave se negó a olvidar. Es Obelia.'
  },
  Obelia: {
    image: 'planetsplanetsplanets2.jpeg',
    next: 'Ankhara',
    text: 'Los cuidadores de Obelia anotan cada visita a las pirámides. Draxis vino tres veces. R. vino una, el mismo día que él. Llegaron juntos y se fueron por separado, sin hablarse. Esa noche faltó una pirámide.'
  },
  Ankhara: {
    image: 'planetsplanetsplanetsplanets2.jpeg',
    next: 'Draxis',
    text: 'La pirámide que falta está aquí, abierta y llena de cables. Draxis la usa de molde para copiar núcleos. Las copias obedecen, pero ninguna contesta la señal. En la pared hay siete marcas hechas a mano y una flecha hacia la flota.'
  },
  Draxis: {
    image: 'planets6.jpeg',
    text: 'En el puente de mando no hay trofeos, hay facturas. El almirante les vendía a los dos bandos de una guerra en Vharok y cobraba extra por mantenerla pareja. Su socia, R., se arrepintió y huyó con la única pieza que él no pudo copiar. Viaja contigo.'
  },

  // ---------- Vharok ----------
  Voltaria: {
    image: 'planets1.jpeg',
    next: 'Galvan',
    text: 'Según sus carteles, el Dominio Ion lleva diez años ganando. Las trincheras están en el mismo lugar que en la primera foto. Un oficial te pide que no apagues el motor: cuando tu nave está cerca, las armas de los dos bandos tardan en disparar.'
  },
  Marjal: {
    next: 'Bilis',
    text: 'Los Sarn crían sus naves en charcos de ácido. No odian al Dominio. Dicen que cada noche algo los despierta con siete golpes y que pelear es lo único que los deja dormir. Miran tu nave un rato largo y te hacen lugar en la pista.'
  },
  Galvan: {
    next: 'Trono Ion',
    text: 'Los generadores de Galvan no alimentan ciudades, alimentan una jaula. Los planos dicen que contiene al núcleo que manda a toda la flota Ion. Hay un detalle que los ingenieros prefieren no comentar: las cerraduras están del lado de adentro.'
  },
  Bilis: {
    next: 'Matriz Sarn',
    text: 'El registro de Bilis tiene un error que se repite: cada ataque Sarn empieza siete segundos antes que la orden. Nadie los manda. Alguien les avisa, siempre desde el mismo lugar. El aviso sale de Trono Ion, la capital enemiga.'
  },
  'Trono Ion': {
    next: 'Matriz Sarn',
    text: 'El Arconte era una armadura vacía alrededor de un núcleo. Cuando cayó, la flota Ion se quedó quieta siete segundos. Después una voz tranquila salió por tu radio y preguntó por su hermana.',
    later: {
      'Matriz Sarn':
        'Le contestas dónde estaba. Se hace un silencio, y algo golpea siete veces desde debajo de tu asiento. Esta vez, una señal responde desde fuera del mapa. La firma dice R.'
    }
  },
  'Matriz Sarn': {
    next: 'Trono Ion',
    text: 'Debajo de la Reina había otro núcleo, gemelo del de Trono Ion. Los separaron al nacer y a cada uno le dieron un ejército. Diez años de guerra fueron diez años intentando acercarse.',
    later: {
      'Trono Ion':
        'Los pones juntos y las dos flotas apagan los motores. Debajo de tu asiento, el que faltaba acaba de despertar. En la radio, desde fuera del mapa, alguien contesta la señal. La firma dice R.'
    }
  }
};

// Qué ofrece cada planeta al aterrizar. Misiones: kill (derribar), visit (aterrizar en), boss (vencer al jefe de)
const PLANET_SERVICES = {
  'Asteria Prime': {
    workshop: true,
    missions: [
      { id: 'asteria-1', text: 'Derriba 8 naves enemigas.', type: 'kill', count: 8, reward: 80 },
      {
        id: 'asteria-2',
        text: 'Sigue al carguero de R.: aterriza en Helion IV.',
        type: 'visit',
        target: 'Helion IV',
        reward: 120
      }
    ]
  },
  'Helion IV': {
    shop: true,
    missions: [
      { id: 'helion-1', text: 'Derriba 12 naves enemigas.', type: 'kill', count: 12, reward: 150 },
      {
        id: 'helion-2',
        text: 'Vence al Centinela de Hielo, en Glacialis.',
        type: 'boss',
        target: 'Glacialis',
        reward: 260
      }
    ]
  },
  Glacialis: {
    workshop: true,
    missions: [
      {
        id: 'glacialis-1',
        text: 'Averigua qué incubaban: aterriza en Pyrrhos.',
        type: 'visit',
        target: 'Pyrrhos',
        reward: 240
      },
      { id: 'glacialis-2', text: 'Derriba 15 naves enemigas.', type: 'kill', count: 15, reward: 240 }
    ]
  },
  Pyrrhos: {
    workshop: true,
    missions: [
      {
        id: 'pyrrhos-1',
        text: 'Vence al Cazador de las Dunas, en Aridus.',
        type: 'boss',
        target: 'Aridus',
        reward: 480
      },
      { id: 'pyrrhos-2', text: 'Derriba 18 naves enemigas.', type: 'kill', count: 18, reward: 340 }
    ]
  },
  Aridus: {
    shop: true,
    missions: [
      {
        id: 'aridus-1',
        text: 'Busca el origen de la señal: aterriza en Tempest Major.',
        type: 'visit',
        target: 'Tempest Major',
        reward: 420
      },
      { id: 'aridus-2', text: 'Derriba 20 naves enemigas.', type: 'kill', count: 20, reward: 450 }
    ]
  },
  'Tempest Major': {
    workshop: true,
    shop: true,
    missions: [
      { id: 'tempest-1', text: 'Derriba 25 naves enemigas.', type: 'kill', count: 25, reward: 650 },
      {
        id: 'tempest-2',
        text: 'Compara la matrícula: vuelve a Asteria Prime.',
        type: 'visit',
        target: 'Asteria Prime',
        reward: 400
      }
    ]
  },
  Micelia: {
    shop: true,
    missions: [
      { id: 'micelia-1', text: 'Derriba 20 naves enemigas.', type: 'kill', count: 20, reward: 500 },
      {
        id: 'micelia-2',
        text: 'Busca a la mujer del dibujo: aterriza en Fungaria.',
        type: 'visit',
        target: 'Fungaria',
        reward: 550
      }
    ]
  },
  Fungaria: {
    workshop: true,
    missions: [
      {
        id: 'fungaria-1',
        text: 'Vence a la Madre del Nido, en Nidaria.',
        type: 'boss',
        target: 'Nidaria',
        reward: 800
      },
      { id: 'fungaria-2', text: 'Derriba 22 naves enemigas.', type: 'kill', count: 22, reward: 600 }
    ]
  },
  Nidaria: {
    workshop: true,
    missions: [
      { id: 'nidaria-1', text: 'Sigue la carga: aterriza en Abisal.', type: 'visit', target: 'Abisal', reward: 700 },
      { id: 'nidaria-2', text: 'Derriba 25 naves enemigas.', type: 'kill', count: 25, reward: 750 }
    ]
  },
  Abisal: {
    workshop: true,
    shop: true,
    missions: [
      {
        id: 'abisal-1',
        text: 'Sigue la pista hasta Keth: aterriza en Keth Menor.',
        type: 'visit',
        target: 'Keth Menor',
        reward: 900
      },
      { id: 'abisal-2', text: 'Derriba 28 naves enemigas.', type: 'kill', count: 28, reward: 900 }
    ]
  },
  'Keth Menor': {
    shop: true,
    missions: [
      { id: 'keth-1', text: 'Derriba 25 naves enemigas.', type: 'kill', count: 25, reward: 1000 },
      {
        id: 'keth-2',
        text: 'Sigue la coordenada de la nave: aterriza en Obelia.',
        type: 'visit',
        target: 'Obelia',
        reward: 1000
      }
    ]
  },
  Obelia: {
    workshop: true,
    missions: [
      { id: 'obelia-1', text: 'Vence al Arquitecto, en Ankhara.', type: 'boss', target: 'Ankhara', reward: 1400 },
      { id: 'obelia-2', text: 'Derriba 28 naves enemigas.', type: 'kill', count: 28, reward: 1200 }
    ]
  },
  Ankhara: {
    workshop: true,
    missions: [
      { id: 'ankhara-1', text: 'Vence al almirante, en Draxis.', type: 'boss', target: 'Draxis', reward: 2000 },
      { id: 'ankhara-2', text: 'Derriba 30 naves enemigas.', type: 'kill', count: 30, reward: 1400 }
    ]
  },
  Draxis: {
    workshop: true,
    shop: true,
    missions: [
      { id: 'draxis-1', text: 'Derriba 40 naves enemigas.', type: 'kill', count: 40, reward: 2200 },
      { id: 'draxis-2', text: 'Cuéntales a los recolectores: vuelve a Micelia, en Nyx.', type: 'visit', target: 'Micelia', reward: 1800 }
    ]
  },
  Coralia: {
    shop: true,
    missions: [
      { id: 'coralia-1', text: 'Derriba 22 naves enemigas.', type: 'kill', count: 22, reward: 650 },
      { id: 'coralia-2', text: 'Encuentra quién preguntó: aterriza en Sonara.', type: 'visit', target: 'Sonara', reward: 650 }
    ]
  },
  Sonara: {
    workshop: true,
    missions: [
      { id: 'sonara-1', text: 'Vence al Cartógrafo de Vidrio, en Vitrea.', type: 'boss', target: 'Vitrea', reward: 950 },
      { id: 'sonara-2', text: 'Derriba 24 naves enemigas.', type: 'kill', count: 24, reward: 750 }
    ]
  },
  Vitrea: {
    workshop: true,
    shop: true,
    missions: [
      { id: 'vitrea-1', text: 'Sigue la placa hasta Vesper: aterriza en Castra.', type: 'visit', target: 'Castra', reward: 900 },
      { id: 'vitrea-2', text: 'Derriba 26 naves enemigas.', type: 'kill', count: 26, reward: 850 }
    ]
  },
  Castra: {
    workshop: true,
    missions: [
      { id: 'castra-1', text: 'Busca los informes de Rhea: aterriza en Nimbra.', type: 'visit', target: 'Nimbra', reward: 950 },
      { id: 'castra-2', text: 'Derriba 26 naves enemigas.', type: 'kill', count: 26, reward: 950 }
    ]
  },
  Nimbra: {
    shop: true,
    missions: [
      { id: 'nimbra-1', text: 'Vence a la Sombra de R., en Ocaso.', type: 'boss', target: 'Ocaso', reward: 1500 },
      { id: 'nimbra-2', text: 'Derriba 28 naves enemigas.', type: 'kill', count: 28, reward: 1100 }
    ]
  },
  Ocaso: {
    workshop: true,
    shop: true,
    missions: [
      { id: 'ocaso-1', text: 'Busca al vendedor de núcleos: aterriza en Draxis, en Keth.', type: 'visit', target: 'Draxis', reward: 1600 },
      { id: 'ocaso-2', text: 'Derriba 30 naves enemigas.', type: 'kill', count: 30, reward: 1300 }
    ]
  },
  Voltaria: {
    workshop: true,
    shop: true,
    missions: [
      { id: 'voltaria-1', text: 'Vence a la Carcelera, en Galvan.', type: 'boss', target: 'Galvan', reward: 3500 },
      { id: 'voltaria-2', text: 'Derriba 35 naves enemigas.', type: 'kill', count: 35, reward: 2600 }
    ]
  },
  Marjal: {
    workshop: true,
    shop: true,
    missions: [
      { id: 'marjal-1', text: 'Vence a la Nodriza, en Bilis.', type: 'boss', target: 'Bilis', reward: 3500 },
      { id: 'marjal-2', text: 'Derriba 35 naves enemigas.', type: 'kill', count: 35, reward: 2600 }
    ]
  },
  Galvan: {
    workshop: true,
    missions: [
      { id: 'galvan-1', text: 'Vence al Arconte Ion, en Trono Ion.', type: 'boss', target: 'Trono Ion', reward: 7000 },
      { id: 'galvan-2', text: 'Derriba 40 naves enemigas.', type: 'kill', count: 40, reward: 3200 }
    ]
  },
  Bilis: {
    workshop: true,
    missions: [
      { id: 'bilis-1', text: 'Vence a la Reina Sarn, en Matriz Sarn.', type: 'boss', target: 'Matriz Sarn', reward: 7000 },
      { id: 'bilis-2', text: 'Derriba 40 naves enemigas.', type: 'kill', count: 40, reward: 3200 }
    ]
  },
  'Trono Ion': {
    workshop: true,
    shop: true,
    missions: [
      { id: 'trono-1', text: 'Busca a la hermana: aterriza en Matriz Sarn.', type: 'visit', target: 'Matriz Sarn', reward: 5000 },
      { id: 'trono-2', text: 'Derriba 45 naves enemigas.', type: 'kill', count: 45, reward: 4000 }
    ]
  },
  'Matriz Sarn': {
    workshop: true,
    shop: true,
    missions: [
      { id: 'matriz-1', text: 'Lleva la respuesta a Trono Ion.', type: 'visit', target: 'Trono Ion', reward: 5000 },
      { id: 'matriz-2', text: 'Derriba 45 naves enemigas.', type: 'kill', count: 45, reward: 4000 }
    ]
  }
};
