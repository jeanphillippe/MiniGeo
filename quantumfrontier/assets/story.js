/*
 * Quantum Frontier: la historia, "La nave negra", y los servicios de cada planeta
 * Sale de docs/HISTORIA.md: si cambia un diálogo allá, se cambia acá.
 * SAGA: los capítulos, en orden. Cada uno es una lista de pasos que lleva saga.js. draft: provisional, todavía sin escribir en HISTORIA.md.
 * STORIES: qué se lee al aterrizar cuando no hay un paso de la historia en ese planeta.
 * PLANET_SERVICES: taller, tienda y trabajos.
 *
 * Diálogos: [quién habla, qué dice].
 * Pasos (do):
 *   tutorial  el prólogo
 *   boss      vencer al jefe del planeta. Si ya estaba vencido, sigue de largo
 *   land      aterrizar. scene: qué se ve. action: botón que hay que tocar antes de despegar, con done: lo que se dice después
 *   carry     llevar gente a la estación en la nave propia. aboard: quiénes. chase: oleadas que la persiguen. flyby: despega una nave negra
 *   escort    llevar la nave VIP a la estación. crew: quiénes van
 *   defend    cuidar la nave VIP hasta que despegue. secs: cuánto tarda
 *   chargers  destruir objetivos contra el reloj. count, secs, thing: cómo se llaman
 *   rescue    bajarle el escudo a una nave negra y apagarla con el EMP. count: cuántas
 *   radio     solo diálogo
 *   reward    weapon: arma nueva. upgrades: niveles de taller gratis
 * start, midway y arrive son los diálogos del principio, de la mitad y del final. from: a qué paso se vuelve si algo sale mal
 */
const IMAGES = './quantumfrontier/assets/images/';
const BOOK = 'La nave negra';
const SAGA = [
  {
    id: 'prologo',
    system: 'helios',
    planet: 'Asteria Prime',
    title: 'La nave negra',
    log: 'Rhea y tú escoltaban una nave VIP hasta Asteria Prime. Apareció una nave negra que no figuraba en el radar. Rhea la distrajo para que pudieras llegar.',
    steps: [
      { do: 'tutorial' },
      {
        do: 'land',
        scene: 'La nave VIP aterriza a tu lado y bajan todos.',
        lines: [['Bruno', 'Llegamos todos. ¿Y Rhea?']],
        after:
          'Rhea dejó su bitácora en tu nave. Marca adónde ir y qué mejorar: está en Equipo, en la pestaña Diario. Mejora la nave en el Taller antes de salir. El Capataz Oxidado tiene encerrados a doce mineros aquí mismo.'
      }
    ]
  },

  // ---------- Helios ----------
  {
    id: 'asteria',
    system: 'helios',
    planet: 'Asteria Prime',
    title: 'Doce mineros',
    log: 'El Capataz Oxidado tenía encerrados a doce mineros para entregarlos a los secuestradores. Los llevaste a la estación en tu nave.',
    steps: [
      { do: 'boss' },
      { do: 'land', scene: 'Los mineros no tienen nave y suben a la tuya.', lines: [['Minera', 'Somos doce. ¿Entramos todos?']] },
      {
        do: 'carry',
        from: 1,
        aboard: '12 mineros',
        chase: [3, 2],
        midway: [['Minera', '¡Nos están disparando! ¿Esto aguanta?']],
        arrive: [['Minera', 'Gracias. A los otros se los llevaron a Helion IV.']]
      }
    ]
  },
  {
    id: 'helion',
    system: 'helios',
    planet: 'Helion IV',
    title: 'El taller cerrado',
    log: 'El Comandante Mercenario capturaba gente y la vendía. Liberaste a una mecánica que tenía trabajando a la fuerza. Ella vio cómo se llevaban a Rhea a Glacialis.',
    steps: [
      { do: 'boss' },
      {
        do: 'land',
        scene: 'Encuentras un taller cerrado.',
        lines: [['Mecánica', '¿Ya no hay guardias? Abre, está cerrado por fuera.']],
        action: 'Abrir el taller',
        done: [['Mecánica', 'La subieron a un transporte para Glacialis. Iba esposada.']]
      },
      { do: 'carry', from: 1, aboard: 'La mecánica', arrive: [['Mecánica', 'Trae tu nave. Empiezo por los cañones.']] },
      { do: 'reward', upgrades: { damage: 1, rate: 1 }, text: 'La mecánica mejoró tus armas' }
    ]
  },
  {
    id: 'glacialis',
    system: 'helios',
    planet: 'Glacialis',
    title: 'La prisión',
    log: 'El Centinela de Hielo vigilaba la prisión donde juntaban a todos. Escoltaste a los prisioneros hasta la estación. Llegaste tarde: a Rhea se la habían llevado a Nyx.',
    steps: [
      { do: 'boss' },
      { do: 'land', scene: 'Se abre la prisión.', lines: [['Prisionero', 'Se abrió la puerta. ¿Podemos salir?']] },
      {
        do: 'escort',
        crew: 'Prisioneros',
        midway: [['Prisionero', '¡Nos están disparando a nosotros!']],
        arrive: [['Prisionero', 'A Rhea se la llevaron ayer, a Nyx.']]
      }
    ]
  },

  // ---------- Nyx ----------
  {
    id: 'micelia',
    system: 'nyx',
    planet: 'Micelia',
    title: 'Piloto automático',
    log: 'La Tejedora de Esporas dormía a los pasajeros de las naves que pasaban, y así los capturaban sin pelear. Escoltaste hasta la estación una nave llena de gente dormida.',
    steps: [
      { do: 'boss' },
      {
        do: 'escort',
        crew: 'Pasajeros dormidos',
        start: [['Estación', 'Están todos dormidos. Va en piloto automático.']],
        midway: [['Estación', 'No puede esquivar. Cúbrela tú.']],
        arrive: [['Pasajera', 'Preguntaban quién sabía pilotar. A los que dijeron que sí se los llevaron a Fungaria.']]
      }
    ]
  },
  {
    id: 'fungaria',
    system: 'nyx',
    planet: 'Fungaria',
    title: 'Un minuto',
    log: 'El Coloso de Ocre vigilaba el campamento donde separaban a los pilotos. Defendiste la pista mientras encendían una nave y escapaban.',
    steps: [
      { do: 'boss' },
      {
        do: 'defend',
        crew: 'Pilotos',
        secs: 60,
        start: [['Piloto', 'Danos un minuto. Este motor tarda en encender.']],
        midway: [['Piloto', 'Ya casi. ¡Que no le den a la nave!']],
        arrive: [['Piloto', 'No quiso decir que era piloto, pero un guardia la reconoció. La mandaron a Abisal.']]
      }
    ]
  },
  {
    id: 'abisal',
    system: 'nyx',
    planet: 'Abisal',
    title: 'Adentro está Rhea',
    log: 'El Vigía del Abismo protegía la fábrica de naves negras. Sacaste a una obrera, y por ella supiste que en cada nave negra encierran a un piloto. En una de ellas está Rhea.',
    steps: [
      { do: 'boss' },
      {
        do: 'land',
        scene: 'La obrera sube a tu nave.',
        lines: [['Obrera', 'En cada nave negra encierran a un piloto. Una IA le controla la mente y lo obliga a volar.']]
      },
      {
        do: 'carry',
        from: 1,
        aboard: 'La obrera',
        flyby: [['Obrera', '¡No dispares! Adentro está Rhea.']],
        arrive: [['Obrera', 'Con un EMP la puedes apagar sin lastimarla.']]
      }
    ]
  },

  // ---------- Lyra ----------
  {
    id: 'coralia',
    system: 'lyra',
    planet: 'Coralia',
    title: 'El faro',
    log: 'La Farera Coral usaba su faro para transmitir la señal de la IA a las naves negras del sistema. Lo apagaste.',
    steps: [
      { do: 'boss' },
      {
        do: 'land',
        scene: 'Entras al faro.',
        lines: [['Ayudante del faro', 'La señal sale de aquí. Ayúdame a apagarlo.']],
        action: 'Apagar el faro',
        done: [
          ['Ayudante del faro', 'Listo. Ahora les llega mucho más débil.'],
          ['Ayudante del faro', 'La nave de Rhea pasa por Sonara todas las noches.']
        ]
      }
    ]
  },
  {
    id: 'sonara',
    system: 'lyra',
    planet: 'Sonara',
    title: 'Los cargadores',
    log: 'El Eco Mayor protegía la base donde recargan energía las naves negras. Destruiste los cargadores antes de que llegara la nave de Rhea.',
    steps: [
      { do: 'boss' },
      {
        do: 'chargers',
        thing: 'Cargador',
        count: 4,
        secs: 90,
        start: [['Técnico', 'Está por llegar. Sin recarga no va a aguantar mucho.']],
        midway: [['Técnico', 'Quedan dos. ¡Rápido!']],
        arrive: [['Técnico', 'Ese era el último. Prepara el EMP.']]
      }
    ]
  },
  {
    id: 'rescate',
    system: 'lyra',
    planet: 'Sonara',
    title: 'El rescate de Rhea',
    log: 'Rhea llegó a recargar, encontró la base destruida y te atacó. Le bajaste el escudo y apagaste su nave con el EMP. Está libre.',
    steps: [
      {
        do: 'rescue',
        count: 1,
        who: 'Rhea',
        start: [
          ['Técnico', 'Es ella. Bájale el escudo y usa el EMP.'],
          ['IA', 'Nave no autorizada.']
        ],
        arrive: [['Rhea', '¿Quién está ahí? No puedo soltar los controles… Se apagó. Sácame de aquí.']],
        aboard: [['Rhea', 'Me traje los modelos de sus drones. Con esto puedes armar los tuyos.']]
      },
      { do: 'reward', weapon: 21 },
      { do: 'carry', aboard: 'Rhea', arrive: [['Rhea', 'Salían de Vesper. Hay más pilotos como yo.']] }
    ]
  },

  // ---------- Provisional: Vesper, Keth y Vharok ----------
  {
    id: 'nimbra',
    draft: true,
    system: 'vesper',
    planet: 'Nimbra',
    title: 'La que creó la IA',
    log: 'La Doctora Nimbra creó la IA y la probaba con pilotos secuestrados. Apagaste las tres naves negras que la protegían y sacaste a los pilotos.',
    steps: [
      { do: 'boss', start: [['Rhea', 'Te guío por radio. La IA la creó Nimbra. Vamos por ella.']] },
      {
        do: 'rescue',
        count: 3,
        who: '3 pilotos',
        start: [['Rhea', 'Son tres, y hay un piloto en cada una. Bájales el escudo y usa el EMP.']],
        arrive: [['Piloto', '¿Dónde estoy? Lo último que recuerdo es Fungaria.']],
        aboard: [['Rhea', 'Tráelos a la estación. Los espero.']]
      },
      { do: 'carry', aboard: '3 pilotos', chase: [3], arrive: [['Piloto', 'Quedan más en Ocaso. Nos mandaban ahí cuando ya obedecíamos.']] }
    ]
  },
  {
    id: 'ocaso',
    draft: true,
    system: 'vesper',
    planet: 'Ocaso',
    title: 'La copia',
    log: 'La Sombra de Rhea era una nave negra sin nadie adentro. La volaba la IA, que había copiado a Rhea. La venciste y escoltaste a los pilotos que quedaban.',
    steps: [
      { do: 'boss', start: [['Rhea', 'Esa nave vuela igual que yo, pero no hay nadie adentro. Puedes dispararle.']] },
      {
        do: 'escort',
        crew: 'Pilotos',
        start: [['Piloto', 'Somos nueve y esta nave casi no tiene escudo. No te alejes.']],
        midway: [['Rhea', 'Van contra la nave. Cúbrela.']],
        arrive: [['Piloto', 'Las órdenes las daba un almirante, Draxis. Hablaba desde Keth.']]
      }
    ]
  },
  {
    id: 'kethmenor',
    draft: true,
    system: 'keth',
    planet: 'Keth Menor',
    title: 'Teo',
    log: 'El Contramaestre Keth recibía a la gente secuestrada y la repartía. Sacaste a Teo, el aprendiz de Rhea.',
    steps: [
      { do: 'boss', start: [['Rhea', 'Todos los que se llevaron pasaron primero por Keth Menor.']] },
      { do: 'land', scene: 'Un piloto muy joven te espera en la pista.', lines: [['Teo', 'Rhea me enseñó a volar. ¿Ella está bien?']] },
      {
        do: 'carry',
        from: 1,
        aboard: 'Teo',
        chase: [3, 3],
        midway: [['Teo', 'Nos siguen. Son los mismos que me trajeron.']],
        arrive: [['Teo', 'La IA recibe las órdenes por las antenas de Ankhara.']]
      }
    ]
  },
  {
    id: 'ankhara',
    draft: true,
    system: 'keth',
    planet: 'Ankhara',
    title: 'Las antenas',
    log: 'El Arquitecto cuidaba las antenas por donde la IA recibe las órdenes. Las destruiste.',
    steps: [
      { do: 'boss' },
      {
        do: 'chargers',
        thing: 'Antena',
        count: 4,
        secs: 90,
        start: [['Rhea', 'Son cuatro antenas. Destrúyelas antes de que avisen a Draxis.']],
        midway: [['Rhea', 'Quedan dos. ¡Rápido!']],
        arrive: [['Rhea', 'Ya no transmiten. Falta Draxis.']]
      }
    ]
  },
  {
    id: 'draxis',
    draft: true,
    system: 'keth',
    planet: 'Draxis',
    title: 'El que daba las órdenes',
    log: 'El almirante Draxis era el jefe de los secuestradores. Lo venciste y cuidaste la nave de Bruno mientras subía la gente.',
    steps: [
      { do: 'boss' },
      {
        do: 'defend',
        crew: 'Bruno',
        secs: 60,
        start: [['Bruno', 'Soy Bruno. Vine a buscarlos. Dame un minuto para que suban todos.']],
        midway: [['Bruno', 'Faltan pocos. ¡Que no le den a la nave!']],
        arrive: [['Bruno', 'Estamos todos. Las naves negras que vendió Draxis están en Vharok.']]
      }
    ]
  },
  {
    id: 'voltaria',
    draft: true,
    system: 'vharok',
    planet: 'Voltaria',
    title: 'Las que compró el Dominio',
    log: 'El Dominio Ion usaba en la guerra naves negras con pilotos adentro. Apagaste dos.',
    steps: [
      { do: 'boss' },
      {
        do: 'rescue',
        count: 2,
        who: '2 pilotos',
        start: [['Rhea', 'Dos naves negras. Hay un piloto en cada una.']],
        arrive: [['Piloto', 'Se apagó. ¿Ya puedo soltar los controles?']],
        aboard: [['Rhea', 'Bien. Tráelos.']]
      },
      { do: 'carry', aboard: '2 pilotos', chase: [3], arrive: [['Piloto', 'Los Sarn compraron otras. Las tienen en Marjal.']] }
    ]
  },
  {
    id: 'marjal',
    draft: true,
    system: 'vharok',
    planet: 'Marjal',
    title: 'Las que compraron los Sarn',
    log: 'El Rastrero Sarn guardaba a los pilotos en Marjal. Los escoltaste hasta la estación.',
    steps: [
      { do: 'boss' },
      {
        do: 'escort',
        crew: 'Pilotos',
        start: [['Piloto', 'Esta nave es de carga y va lento. Ve adelante.']],
        midway: [['Rhea', 'Los siguen. Cubre la nave.']],
        arrive: [['Piloto', 'Quedan dos grupos: uno en Trono Ion y otro en Matriz Sarn.']]
      }
    ]
  },
  {
    id: 'trono',
    draft: true,
    system: 'vharok',
    planet: 'Trono Ion',
    title: 'Trono Ion',
    log: 'El Arconte Ion usaba tres naves negras como escolta. Las apagaste y sacaste a los pilotos.',
    steps: [
      { do: 'boss' },
      {
        do: 'rescue',
        count: 3,
        who: '3 pilotos',
        start: [['Rhea', 'Era la escolta del Arconte. Son tres.']],
        arrive: [['Piloto', '¿Rhea? Pensé que era la IA otra vez.']],
        aboard: [['Rhea', 'Soy yo. Vuelvan con él.']]
      },
      { do: 'carry', aboard: '3 pilotos', chase: [4], arrive: [['Rhea', 'Falta un solo grupo. Bruno ya salió para Matriz Sarn.']] }
    ]
  },
  {
    id: 'matriz',
    draft: true,
    system: 'vharok',
    planet: 'Matriz Sarn',
    title: 'Todos de vuelta',
    log: 'Venciste a la Reina Sarn y escoltaste la nave de Bruno con los últimos pilotos.',
    steps: [
      { do: 'boss' },
      {
        do: 'escort',
        crew: 'Bruno',
        start: [['Bruno', 'Llevo 20 pasajeros, como la primera vez. Vamos.']],
        midway: [['Rhea', 'Vienen por la nave. Yo me encargo de los de la derecha.']],
        arrive: [['Bruno', 'Llegamos todos. Rhea también.']]
      }
    ]
  }
];
// Final provisional
const ENDING = {
  title: 'Llegaron todos',
  text: [
    'En la estación no queda lugar. Están los doce mineros, la mecánica, los pilotos y las familias que salieron con Bruno.',
    'Rhea tacha el último nombre de la bitácora y te la devuelve.',
    'Rhea: “Quédatela. La próxima escolta la llevas tú.”'
  ]
};

const STORIES = {
  // ---------- Helios ----------
  'Asteria Prime': { image: 'planets.jpeg', title: 'Un puerto minero', text: ['Las familias que trajo Bruno ya están instaladas. En el muelle preguntan todos los días si volvió Rhea.'] },
  'Helion IV': { image: 'planets3.jpeg', title: 'El mercado', text: ['Aquí el Comandante Mercenario vendía a la gente que capturaba. Ahora las jaulas están abiertas y los puestos, vacíos.'] },
  Glacialis: { title: 'La prisión de hielo', text: ['Las celdas quedaron abiertas. En una pared, los prisioneros anotaron los días.'] },
  Pyrrhos: { image: 'planets44.jpeg', title: 'La forja', text: ['El Guardián de la Forja fabricaba esposas y jaulas para los secuestradores. Los obreros apagaron el horno apenas cayó.'] },
  Aridus: { title: 'Las dunas', text: ['El Cazador de las Dunas perseguía a los que lograban escapar. En su base hay un mapa con todas las rutas de huida, marcadas en rojo.'] },
  'Tempest Major': { title: 'La tormenta', text: ['El Señor de la Tormenta derribaba con rayos a las naves de rescate. Todavía hay tres abajo, entre las nubes, y se pueden reparar.'] },

  // ---------- Nyx ----------
  Micelia: { image: 'planetsplanets2.jpeg', title: 'Las esporas', text: ['Sin la Tejedora, las esporas ya no duermen a nadie. Las naves vuelven a pasar cerca.'] },
  Fungaria: { image: 'planetsplanets22.jpeg', title: 'El campamento', text: ['En la pista quedaron las listas. Al lado de cada nombre anotaban una sola cosa: si sabía pilotar.'] },
  Nidaria: { image: 'planetsplanets3%202.jpeg', title: 'El nido', text: ['La Madre del Nido criaba las naves que atacaban a los transportes. Los que viven aquí cortaron el alambrado esa misma tarde.'] },
  Abisal: { image: 'planets7.jpeg', title: 'La fábrica', text: ['La fábrica de naves negras está a dos kilómetros bajo el agua. Las máquinas se detuvieron con una nave a medio armar. La cabina se cierra por fuera.'] },

  // ---------- Lyra ----------
  Coralia: { image: 'planets8.jpeg', title: 'El faro apagado', text: ['El faro sigue apagado. El ayudante duerme adentro para que nadie vuelva a encenderlo.'] },
  Sonara: { title: 'La base de recarga', text: ['Quedaron los cables cortados y las marcas de los cargadores. Las naves negras ya no paran aquí.'] },
  Vitrea: { title: 'Los mapas', text: ['El Cartógrafo de Vidrio dibujaba las rutas que seguían los secuestradores. Están todas en la pared, con fechas.'] },

  // ---------- Vesper (provisional) ----------
  Castra: { image: 'planets2.jpeg', title: 'El primer laboratorio', text: ['En Castra se hicieron las primeras pruebas de la IA. El Custodio no dejaba salir ni a los que trabajaban aquí.'] },
  Nimbra: { title: 'El laboratorio de Nimbra', text: ['Los cascos con los que la IA controlaba a los pilotos están en una vitrina. Rhea pidió que nadie los toque.'] },
  Ocaso: { title: 'El hangar', text: ['El hangar tiene lugar para cuarenta naves negras. Está vacío.'] },

  // ---------- Keth (provisional) ----------
  'Keth Menor': { image: 'planetsplanets3.jpeg', title: 'El puerto de los secuestradores', text: ['Todos los que se llevaron pasaron por este puerto. El registro ahora lo tiene la estación, para buscar a cada familia.'] },
  Obelia: { image: 'planetsplanetsplanets2.jpeg', title: 'Las pirámides', text: ['La Portadora del Faro avisaba a Draxis cada vez que llegaba una nave de rescate. La cuidadora de las pirámides te da las gracias.'] },
  Ankhara: { image: 'planetsplanetsplanetsplanets2.jpeg', title: 'Las antenas', text: ['De las antenas quedaron las bases. Sin ellas, la IA no recibe ninguna orden.'] },
  Draxis: { image: 'planets6.jpeg', title: 'El puente de mando', text: ['En la oficina de Draxis hay una lista de precios. Vendía naves negras a los dos bandos de la guerra de Vharok.'] },

  // ---------- Vharok (provisional) ----------
  Voltaria: { image: 'planets1.jpeg', title: 'La base del Dominio', text: ['Los soldados del Dominio dicen que no sabían que había alguien adentro de las naves negras. Algunos ayudan a buscar a los demás.'] },
  Marjal: { title: 'Los charcos', text: ['Los Sarn crían sus naves en charcos de ácido. A las negras las tenían aparte, encadenadas.'] },
  Galvan: { title: 'Los generadores', text: ['Con los generadores de Galvan se recargaban las naves negras del Dominio. La Carcelera tenía las llaves de todas las cabinas.'] },
  Bilis: { title: 'El depósito', text: ['La Nodriza guardaba aquí las naves negras rotas. Los pilotos ya estaban en Marjal.'] },
  'Trono Ion': { title: 'El trono', text: ['El Arconte era una armadura enorme. Adentro no había nadie: también lo manejaba la IA.'] },
  'Matriz Sarn': { title: 'La matriz', text: ['Sin la Reina, los Sarn dejaron de disparar. Bruno ya cargó a los últimos pilotos.'] }
};

// Qué ofrece cada planeta al aterrizar. Los trabajos no son parte de la historia: cada uno paga chatarra y un artefacto. Tipos: kill (derribar), visit (aterrizar en), boss (vencer al jefe de)
const PLANET_SERVICES = {
  'Asteria Prime': {
    workshop: true,
    missions: [
      { id: 'asteria-1', text: 'Derriba 8 naves enemigas.', type: 'kill', count: 8, reward: 80 },
      {
        id: 'asteria-2',
        text: 'Lleva repuestos a Helion IV.',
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
        text: 'Lleva comida a Pyrrhos.',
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
        text: 'Lleva cables a Tempest Major.',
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
        text: 'Lleva motores reparados a Asteria Prime.',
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
        text: 'Lleva medicinas a Fungaria.',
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
      { id: 'nidaria-1', text: 'Lleva tanques de aire a Abisal.', type: 'visit', target: 'Abisal', reward: 700 },
      { id: 'nidaria-2', text: 'Derriba 25 naves enemigas.', type: 'kill', count: 25, reward: 750 }
    ]
  },
  Abisal: {
    workshop: true,
    shop: true,
    missions: [
      {
        id: 'abisal-1',
        text: 'Lleva repuestos a Micelia.',
        type: 'visit',
        target: 'Micelia',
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
        text: 'Lleva herramientas a Obelia.',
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
      { id: 'ankhara-1', text: 'Vence al almirante Draxis, en Draxis.', type: 'boss', target: 'Draxis', reward: 2000 },
      { id: 'ankhara-2', text: 'Derriba 30 naves enemigas.', type: 'kill', count: 30, reward: 1400 }
    ]
  },
  Draxis: {
    workshop: true,
    shop: true,
    missions: [
      { id: 'draxis-1', text: 'Derriba 40 naves enemigas.', type: 'kill', count: 40, reward: 2200 },
      { id: 'draxis-2', text: 'Lleva medicinas a Micelia, en Nyx.', type: 'visit', target: 'Micelia', reward: 1800 }
    ]
  },
  Coralia: {
    shop: true,
    missions: [
      { id: 'coralia-1', text: 'Derriba 22 naves enemigas.', type: 'kill', count: 22, reward: 650 },
      { id: 'coralia-2', text: 'Lleva cristales a Sonara.', type: 'visit', target: 'Sonara', reward: 650 }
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
      { id: 'vitrea-1', text: 'Lleva mapas a Coralia.', type: 'visit', target: 'Coralia', reward: 900 },
      { id: 'vitrea-2', text: 'Derriba 26 naves enemigas.', type: 'kill', count: 26, reward: 850 }
    ]
  },
  Castra: {
    workshop: true,
    missions: [
      { id: 'castra-1', text: 'Lleva repuestos a Nimbra.', type: 'visit', target: 'Nimbra', reward: 950 },
      { id: 'castra-2', text: 'Derriba 26 naves enemigas.', type: 'kill', count: 26, reward: 950 }
    ]
  },
  Nimbra: {
    shop: true,
    missions: [
      { id: 'nimbra-1', text: 'Vence a la Sombra de Rhea, en Ocaso.', type: 'boss', target: 'Ocaso', reward: 1500 },
      { id: 'nimbra-2', text: 'Derriba 28 naves enemigas.', type: 'kill', count: 28, reward: 1100 }
    ]
  },
  Ocaso: {
    workshop: true,
    shop: true,
    missions: [
      { id: 'ocaso-1', text: 'Lleva medicinas a Nimbra.', type: 'visit', target: 'Nimbra', reward: 1600 },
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
      { id: 'trono-1', text: 'Lleva agua a Matriz Sarn.', type: 'visit', target: 'Matriz Sarn', reward: 5000 },
      { id: 'trono-2', text: 'Derriba 45 naves enemigas.', type: 'kill', count: 45, reward: 4000 }
    ]
  },
  'Matriz Sarn': {
    workshop: true,
    shop: true,
    missions: [
      { id: 'matriz-1', text: 'Lleva comida a Trono Ion.', type: 'visit', target: 'Trono Ion', reward: 5000 },
      { id: 'matriz-2', text: 'Derriba 45 naves enemigas.', type: 'kill', count: 45, reward: 4000 }
    ]
  }
};
