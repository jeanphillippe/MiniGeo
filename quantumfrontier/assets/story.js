/*
 * Quantum Frontier: la historia, "La nave negra", y los servicios de cada planeta
 * Sale de docs/HISTORIA.md: si cambia un diálogo allá, se cambia acá.
 * SAGA: los capítulos, en orden. Cada uno es una lista de pasos que lleva saga.js. draft: provisional, todavía sin escribir en HISTORIA.md.
 * STORIES: qué se lee al aterrizar cuando no hay un paso de la historia en ese planeta.
 * PLANET_SERVICES: taller, tienda y trabajos.
 * MAPS: lo nuevo de cada mapa y cómo se lo cuenta.
 *
 * Diálogos: [quién habla, qué dice].
 * Pasos (do):
 *   tutorial  el prólogo
 *   boss      vencer al jefe del planeta. Si ya estaba vencido, sigue de largo
 *   land      aterrizar. scene: qué se ve. action: botón que hay que tocar antes de despegar, con done: lo que se dice después
 *   carry     llevar gente en la nave propia. Termina al entrar a la estación. aboard: quiénes. chase: oleadas que la persiguen. flyby: despega una nave negra
 *   escort    acompañar a la nave VIP hasta la estación. crew: quiénes van
 *   defend    cuidar la nave VIP hasta que despegue. secs: cuánto tarda
 *   chargers  destruir objetivos contra el reloj. count, secs, thing: cómo se llaman
 *   rescue    bajarle el escudo a una nave negra y apagarla con el EMP. count: cuántas
 *   dock      entrar a la estación. Va después de escort, defend y chargers
 *   radio     solo diálogo
 *   reward    weapon: arma nueva. upgrades: niveles de taller gratis
 * start, midway y arrive son los diálogos del principio, de la mitad y del final. from: a qué paso se vuelve si algo sale mal
 * En carry y dock, scene y arrive se leen en un cartel al entrar a la estación. En los demás, arrive sale por radio.
 * Una misión se completa al aterrizar o al entrar a la estación, nunca al pasar cerca. Lo importante se lee ahí, con el juego quieto;
 * por radio va solo lo que se entiende de paso. Cada frase tiene que decir de quién habla ("A Rhea la subieron", no "La subieron").
 * Cada grupo rescatado tiene su propio número: 20 en el prólogo, 12, 7, 31, 5, 3, 9, 43, 2, 14, 4 y 26.
 */
const IMAGES = './quantumfrontier/assets/images/';
const BOOK = 'La nave negra';
const SAGA = [
  {
    id: 'prologo',
    system: 'helios',
    planet: 'Asteria Prime',
    title: 'La nave negra',
    log: 'Rhea y tú escoltaban una nave VIP hasta Asteria Prime. Apareció una nave negra que no figuraba en el radar. Rhea la distrajo para que pudieras llegar, y la nave negra se la llevó.',
    steps: [
      { do: 'tutorial' },
      {
        do: 'land',
        scene: 'La nave VIP aterriza a tu lado y bajan los 20 pasajeros.',
        lines: [['Bruno', 'Llegamos todos. ¿Y Rhea?']],
        after:
          'Rhea no contesta la radio: la nave negra se la llevó.\n\nEn tu nave quedó su bitácora. Dice que la nave negra es de unos secuestradores y que el Capataz Oxidado trabaja para ellos: tiene encerrados a doce mineros en este planeta.\n\nMejora la nave en el Taller y vence al Capataz. La bitácora está en Equipo, en la pestaña Diario.'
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
      {
        do: 'land',
        scene: 'Venciste al Capataz Oxidado. Los doce mineros quedan libres, pero no tienen nave y suben a la tuya.',
        lines: [['Minera', 'Somos doce. ¿Entramos todos en tu nave?']]
      },
      {
        do: 'carry',
        from: 1,
        aboard: '12 mineros',
        chase: [3, 2],
        midway: [['Minera', '¡Nos están disparando! ¿Esta nave aguanta?']],
        scene: 'Los doce mineros bajan en la estación. Les preguntas por Rhea.',
        arrive: [['Minera', 'Gracias por sacarnos. A Rhea no la vi, pero a todos los que secuestran los llevan a Helion IV.']]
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
        scene: 'Venciste al Comandante Mercenario. Alguien golpea desde adentro la puerta de un taller.',
        lines: [['Mecánica', '¿Ya no hay guardias? Abre, está cerrado por fuera.']],
        action: 'Abrir el taller',
        done: [
          'Sale una mecánica a la que obligaban a trabajar. Le preguntas por Rhea.',
          ['Mecánica', 'Sí, la vi. A Rhea la subieron a un transporte para Glacialis. Iba esposada.'],
          ['Mecánica', '¿Me llevas a la estación? Allá puedo mejorarte los cañones.']
        ]
      },
      {
        do: 'carry',
        from: 1,
        aboard: 'La mecánica',
        scene: 'La mecánica abre su taller en la estación.',
        arrive: [['Mecánica', 'Gracias por traerme. Deja tu nave aquí: empiezo por los cañones.']]
      },
      { do: 'reward', upgrades: { damage: 1, rate: 1 }, text: 'La mecánica mejoró tus armas' }
    ]
  },
  {
    id: 'glacialis',
    system: 'helios',
    planet: 'Glacialis',
    title: 'La prisión',
    log: 'El Centinela de Hielo vigilaba la prisión donde juntaban a todos. Escoltaste a siete prisioneros hasta la estación. Llegaste tarde: a Rhea se la habían llevado a Nyx.',
    steps: [
      { do: 'boss' },
      {
        do: 'land',
        scene: 'Venciste al Centinela de Hielo y se abre la prisión. Adentro hay siete personas. Rhea no está.',
        lines: [['Prisionero', 'Se abrió la puerta. ¿Podemos salir?']],
        after: 'Los siete suben a una nave VIP. Escóltala hasta la estación.'
      },
      {
        do: 'escort',
        crew: '7 prisioneros',
        midway: [['Prisionero', '¡Le están disparando a nuestra nave!']]
      },
      {
        do: 'dock',
        scene: 'Los siete prisioneros bajan en la estación. Les preguntas por Rhea.',
        arrive: [['Prisionero', 'Rhea estuvo presa con nosotros. Ayer se la llevaron al sistema Nyx.']]
      }
    ]
  },

  // ---------- Nyx ----------
  {
    id: 'micelia',
    system: 'nyx',
    planet: 'Micelia',
    title: 'Piloto automático',
    log: 'La Tejedora de Esporas dormía a los pasajeros de las naves que pasaban, y así los capturaban sin pelear. Escoltaste hasta la estación una nave con 31 personas dormidas.',
    steps: [
      { do: 'boss' },
      {
        do: 'land',
        scene: 'Venciste a la Tejedora de Esporas. Cerca del planeta hay una nave VIP que no contesta la radio. Lleva 31 pasajeros, y las esporas los durmieron a todos.',
        lines: [['Estación', 'Están todos dormidos. La nave va en piloto automático: escóltala hasta aquí.']]
      },
      {
        do: 'escort',
        crew: '31 pasajeros dormidos',
        midway: [['Estación', 'La nave VIP no puede esquivar. Cúbrela tú.']]
      },
      {
        do: 'dock',
        scene: 'Los 31 pasajeros despiertan en la estación.',
        arrive: [['Pasajera', 'Los secuestradores preguntaban quién sabía pilotar. A los que dijeron que sí se los llevaron a Fungaria.']],
        after: 'Rhea es piloto. Puede estar en Fungaria.'
      }
    ]
  },
  {
    id: 'fungaria',
    system: 'nyx',
    planet: 'Fungaria',
    title: 'Un minuto',
    log: 'El Coloso de Ocre vigilaba el campamento donde separaban a los pilotos. Defendiste la pista mientras cinco de ellos encendían una nave y escapaban.',
    steps: [
      { do: 'boss' },
      {
        do: 'land',
        scene: 'Venciste al Coloso de Ocre. Cinco pilotos escapan del campamento y corren hacia una nave VIP.',
        lines: [['Piloto', 'Danos un minuto. El motor de esta nave tarda en encender.']]
      },
      {
        do: 'defend',
        crew: '5 pilotos',
        secs: 60,
        start: [['Piloto', 'Estamos encendiendo el motor. ¡Cúbrenos!']],
        midway: [['Piloto', 'Ya casi. ¡Que no le den a la nave!']],
        arrive: [['Piloto', 'Despegamos. Nos vemos en la estación.']]
      },
      {
        do: 'dock',
        scene: 'Los cinco pilotos te esperan en la estación. Uno conoció a Rhea en el campamento.',
        arrive: [['Piloto', 'Rhea no quiso decir que era piloto, pero un guardia la reconoció. La mandaron a Abisal.']]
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
        scene: 'Venciste al Vigía del Abismo. De la fábrica de naves negras sale una obrera a la que obligaban a trabajar. Sube a tu nave.',
        lines: [['Obrera', 'En cada nave negra encierran a un piloto. Una IA le controla la mente y lo obliga a volar.']]
      },
      {
        do: 'carry',
        from: 1,
        aboard: 'La obrera',
        flyby: [['Obrera', '¡No dispares! En esa nave negra está Rhea.']],
        scene: 'La nave negra con Rhea adentro se fue hacia el sistema Lyra. La obrera sabe cómo detenerla.',
        arrive: [['Obrera', 'Con un pulso EMP puedes apagar esa nave sin lastimar a Rhea.']]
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
        scene: 'Venciste a la Farera Coral. Entras al faro y encuentras a su ayudante.',
        lines: [['Ayudante del faro', 'La señal que controla a las naves negras sale de este faro. Ayúdame a apagarlo.']],
        action: 'Apagar el faro',
        done: [
          ['Ayudante del faro', 'Listo. Ahora a las naves negras les llega una señal mucho más débil.'],
          'Le preguntas por Rhea.',
          ['Ayudante del faro', 'La nave de Rhea pasa por Sonara todas las noches. Espérala ahí.']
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
        do: 'land',
        scene: 'Venciste al Eco Mayor. En este planeta recargan energía las naves negras. Liberas a un técnico al que obligaban a trabajar.',
        lines: [['Técnico', 'La nave de Rhea está por llegar a recargar. Si destruyes los cuatro cargadores, no va a aguantar mucho.']]
      },
      {
        do: 'chargers',
        thing: 'Cargador',
        count: 4,
        secs: 90,
        midway: [['Técnico', 'Quedan dos cargadores. ¡Rápido!']],
        arrive: [['Técnico', 'Ese era el último cargador. Prepara el EMP.']]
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
          ['Técnico', 'Ahí viene la nave de Rhea. Bájale el escudo y usa el EMP.'],
          ['IA', 'Nave no autorizada.']
        ],
        arrive: [['Rhea', '¿Quién está ahí? No puedo soltar los controles… Se apagó. Sácame de aquí.']],
        aboard: [['Rhea', 'Me traje los modelos de los drones que usan. Con esto puedes armar los tuyos.']]
      },
      { do: 'reward', weapon: 21 },
      {
        do: 'carry',
        aboard: 'Rhea',
        scene: 'Rhea baja en la estación. Está libre.',
        arrive: [['Rhea', 'La IA recibía las órdenes desde el sistema Vesper. Allá hay más pilotos encerrados, como estaba yo.']]
      }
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
      { do: 'boss', start: [['Rhea', 'Te guío por radio desde la estación. La doctora Nimbra creó la IA. Hay que vencerla.']] },
      {
        do: 'land',
        scene: 'Venciste a la Doctora Nimbra. En su laboratorio hay una lista: tres pilotos siguen encerrados en las naves negras que la protegían.',
        lines: [['Rhea', 'Son tres naves negras, con un piloto en cada una. Bájales el escudo y usa el EMP.']]
      },
      {
        do: 'rescue',
        count: 3,
        who: '3 pilotos',
        arrive: [['Piloto', '¿Dónde estoy? Lo último que recuerdo es el campamento de Fungaria.']],
        aboard: [['Rhea', 'Trae a los tres pilotos a la estación. Los espero.']]
      },
      {
        do: 'carry',
        aboard: '3 pilotos',
        chase: [3],
        scene: 'Rhea recibe a los tres pilotos en la estación.',
        arrive: [['Piloto', 'Quedan más pilotos en Ocaso. Ahí nos mandaban cuando ya obedecíamos a la IA.']]
      }
    ]
  },
  {
    id: 'ocaso',
    draft: true,
    system: 'vesper',
    planet: 'Ocaso',
    title: 'La copia',
    log: 'La Sombra de Rhea era una nave negra sin nadie adentro. La volaba la IA, que había copiado a Rhea. La venciste y escoltaste a los nueve pilotos que quedaban.',
    steps: [
      { do: 'boss', start: [['Rhea', 'La Sombra vuela igual que yo, pero no hay nadie adentro. Puedes dispararle.']] },
      {
        do: 'land',
        scene: 'Venciste a la Sombra de Rhea. En el hangar quedaban nueve pilotos. Suben a una nave VIP.',
        lines: [['Piloto', 'Somos nueve y esta nave casi no tiene escudo. No te alejes.']]
      },
      {
        do: 'escort',
        crew: '9 pilotos',
        midway: [['Rhea', 'Van contra la nave VIP. Cúbrela.']]
      },
      {
        do: 'dock',
        scene: 'Los nueve pilotos bajan en la estación.',
        arrive: [['Piloto', 'Las órdenes las daba un almirante, Draxis. Hablaba desde el sistema Keth.']]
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
      { do: 'boss', start: [['Rhea', 'A todos los secuestrados los llevaron primero a Keth Menor.']] },
      {
        do: 'land',
        scene: 'Venciste al Contramaestre Keth. Un piloto muy joven te espera en la pista.',
        lines: [['Teo', 'Soy Teo. Rhea me enseñó a volar. ¿Ella está bien?']]
      },
      {
        do: 'carry',
        from: 1,
        aboard: 'Teo',
        chase: [3, 3],
        midway: [['Teo', 'Nos siguen. Son los mismos que me secuestraron.']],
        scene: 'Rhea estaba esperando a Teo en la estación.',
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
        do: 'land',
        scene: 'Venciste al Arquitecto. Alrededor del planeta están las cuatro antenas que le pasan las órdenes a la IA.',
        lines: [['Rhea', 'Destruye las cuatro antenas antes de que avisen a Draxis.']]
      },
      {
        do: 'chargers',
        thing: 'Antena',
        count: 4,
        secs: 90,
        midway: [['Rhea', 'Quedan dos antenas. ¡Rápido!']],
        arrive: [['Rhea', 'Esa era la última antena. Vuelve a la estación.']]
      },
      {
        do: 'dock',
        scene: 'Rhea te espera en la estación.',
        arrive: [['Rhea', 'Las antenas ya no transmiten: la IA se quedó sin órdenes. Falta Draxis.']]
      }
    ]
  },
  {
    id: 'draxis',
    draft: true,
    system: 'keth',
    planet: 'Draxis',
    title: 'El que daba las órdenes',
    log: 'El almirante Draxis era el jefe de los secuestradores. Lo venciste y cuidaste la nave de Bruno mientras subían 43 personas.',
    steps: [
      { do: 'boss' },
      {
        do: 'land',
        scene: 'Venciste al almirante Draxis, el jefe de los secuestradores. En sus celdas hay 43 personas. Bruno, el piloto de tu primera escolta, vino a buscarlas con la nave VIP.',
        lines: [['Bruno', 'Son 43. Dame un minuto para que suban todos.']]
      },
      {
        do: 'defend',
        crew: '43 personas',
        secs: 60,
        start: [['Bruno', 'Ya están subiendo. ¡Cúbrenos!']],
        midway: [['Bruno', 'Faltan pocos. ¡Que no le den a la nave!']],
        arrive: [['Bruno', 'Estamos todos. Nos vemos en la estación.']]
      },
      {
        do: 'dock',
        scene: 'Las 43 personas bajan en la estación.',
        arrive: [['Bruno', 'Draxis vendió naves negras con pilotos adentro. Las compraron los dos ejércitos de Vharok.']]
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
        do: 'land',
        scene: 'Venciste al Heraldo Ion. El Dominio usaba en la guerra dos naves negras que le compró a Draxis.',
        lines: [['Rhea', 'Hay un piloto en cada nave negra. Bájales el escudo y usa el EMP.']]
      },
      {
        do: 'rescue',
        count: 2,
        who: '2 pilotos',
        arrive: [['Piloto', 'Se apagó. ¿Ya puedo soltar los controles?']],
        aboard: [['Rhea', 'Bien. Trae a los dos a la estación.']]
      },
      {
        do: 'carry',
        aboard: '2 pilotos',
        chase: [3],
        scene: 'Los dos pilotos bajan en la estación.',
        arrive: [['Piloto', 'Los Sarn compraron otras naves negras. Las tienen en Marjal.']]
      }
    ]
  },
  {
    id: 'marjal',
    draft: true,
    system: 'vharok',
    planet: 'Marjal',
    title: 'Las que compraron los Sarn',
    log: 'El Rastrero Sarn tenía encerrados a catorce pilotos en Marjal. Los escoltaste hasta la estación.',
    steps: [
      { do: 'boss' },
      {
        do: 'land',
        scene: 'Venciste al Rastrero Sarn. Aquí tenían encerrados a catorce pilotos. Suben a una nave VIP.',
        lines: [['Piloto', 'Esta nave es de carga y va lento. Ve adelante.']]
      },
      {
        do: 'escort',
        crew: '14 pilotos',
        midway: [['Rhea', 'Van contra la nave VIP. Cúbrela.']]
      },
      {
        do: 'dock',
        scene: 'Los catorce pilotos bajan en la estación.',
        arrive: [['Piloto', 'Quedan dos grupos de pilotos: uno en Trono Ion y otro en Matriz Sarn.']]
      }
    ]
  },
  {
    id: 'trono',
    draft: true,
    system: 'vharok',
    planet: 'Trono Ion',
    title: 'Trono Ion',
    log: 'El Arconte Ion usaba cuatro naves negras como escolta. Las apagaste y sacaste a los pilotos.',
    steps: [
      { do: 'boss' },
      {
        do: 'land',
        scene: 'Venciste al Arconte Ion. Lo escoltaban cuatro naves negras, y siguen volando cerca.',
        lines: [['Rhea', 'Son cuatro naves negras, con un piloto en cada una.']]
      },
      {
        do: 'rescue',
        count: 4,
        who: '4 pilotos',
        arrive: [['Piloto', '¿Rhea? Pensé que era la IA otra vez.']],
        aboard: [['Rhea', 'Soy yo, de verdad. Vuelvan a la estación.']]
      },
      {
        do: 'carry',
        aboard: '4 pilotos',
        chase: [4],
        scene: 'Los cuatro pilotos bajan en la estación.',
        arrive: [['Rhea', 'Falta un solo grupo. Bruno ya salió a buscarlo a Matriz Sarn.']]
      }
    ]
  },
  {
    id: 'matriz',
    draft: true,
    system: 'vharok',
    planet: 'Matriz Sarn',
    title: 'Todos de vuelta',
    log: 'Venciste a la Reina Sarn y escoltaste la nave de Bruno con los últimos 26 pilotos.',
    steps: [
      { do: 'boss' },
      {
        do: 'land',
        scene: 'Venciste a la Reina Sarn. Bruno ya cargó a los últimos pilotos en la nave VIP.',
        lines: [['Bruno', 'Esta vez llevo 26 pasajeros. ¿Me escoltas hasta la estación?']]
      },
      {
        do: 'escort',
        crew: '26 pilotos',
        midway: [['Rhea', 'Van contra la nave de Bruno. Cúbrela.']]
      },
      {
        do: 'dock',
        scene: 'Los 26 pilotos bajan en la estación.',
        arrive: [['Bruno', 'Llegamos todos. Esta vez, Rhea también.']]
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
  Marjal: { title: 'Los charcos', text: ['Los Sarn crían sus naves en charcos de ácido. A las naves negras las tenían aparte, encadenadas.'] },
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

// Lo nuevo de cada mapa (features, en world.js). brief: qué se lee en el mapa estelar. intro: qué dicen por radio la primera vez
const MAPS = {
  helios: {},
  nyx: {
    brief: 'Bosques de hongos. Hay un refugio y un Tanker',
    intro: [
      ['Estación', 'Hay un refugio en una esquina del mapa. Venden artefactos mejores que los de aquí.'],
      ['Estación', 'Un Tanker da vueltas alrededor del refugio. Si te supera, entra al refugio a recargar y vuelve a salir: él no se repara.']
    ]
  },
  lyra: {
    brief: 'Cristales con sonido. Hay un agujero negro',
    intro: [
      ['Estación', 'Hay un agujero negro en una esquina del mapa. Atrae a las naves: no te acerques demasiado.'],
      ['Estación', 'De ahí salen blobs. Saltan de un lugar a otro y dejan los mejores artefactos.']
    ]
  },
  vesper: {
    brief: 'Laboratorios. Hay dos agujeros negros unidos',
    intro: [['Rhea', 'En Vesper hay dos agujeros negros unidos. Si entras por uno, sales por el otro.']]
  },
  keth: {
    brief: 'Hangares. Hay un refugio y un Tanker con escolta',
    intro: [
      ['Rhea', 'El Tanker de Keth pide refuerzos cuando lo atacan. Llévalo hasta el refugio y pelea ahí.'],
      ['Rhea', 'También hay un agujero negro, en la esquina opuesta al refugio.']
    ]
  },
  vharok: {
    brief: 'Dos ejércitos. El agujero negro cambia de fuerza',
    intro: [
      ['Rhea', 'El agujero negro de Vharok tiene marea: cuando brilla más fuerte, atrae el doble. Aléjate antes.'],
      ['Rhea', 'Al norte hay un refugio, y el Tanker de guerra no se aleja de ahí.']
    ]
  }
};
