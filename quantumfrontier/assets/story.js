/*
 * Quantum Frontier: la historia, "La darkship", y los servicios de cada planeta
 * Sale de docs/HISTORIA.md: si cambia un diálogo allá, se cambia acá.
 * SAGA: los capítulos, en orden. Cada uno es una lista de pasos que llevan saga.js y missions.js. again: se puede volver a jugar desde el Diario.
 * STORIES: qué se lee al aterrizar cuando no hay un paso de la historia en ese planeta.
 * PLANET_SERVICES: taller, tienda y trabajos.
 * MAPS: lo nuevo de cada mapa y cómo se lo cuenta.
 *
 * Diálogos: [quién habla, qué dice].
 * Pasos (do):
 *   tutorial  el prólogo
 *   boss      vencer al jefe del planeta. Si ya estaba vencido, sigue de largo. fresh: hay que vencerlo en este capítulo, aunque ya se lo haya vencido antes
 *   land      aterrizar. scene: qué se ve. action: botón que hay que tocar antes de despegar, con done: lo que se dice después
 *   carry     llevar gente en la nave propia. Termina al entrar a la estación. aboard: quiénes. chase: oleadas que la persiguen. flyby: despega una darkship
 *   escort    acompañar a la nave VIP hasta la estación. crew: quiénes van
 *   defend    cuidar la nave VIP hasta que despegue. secs: cuánto tarda
 *   chargers  destruir objetivos contra el reloj. count, secs, thing: cómo se llaman
 *   rescue    bajarle el escudo a una darkship y apagarla con el EMP. count: cuántas
 *   dock      entrar a la estación. Va después de escort, defend y chargers
 *   seek      buscar una señal sin marca en el mapa. at: [x, z]. near: a qué distancia se la encuentra
 *   cross     caer en un agujero negro. hole: cuál
 *   hack      quedarse cerca de un lugar mientras se copian archivos. at, secs
 *   sneak     abrir tres cerraduras sin que te vean los reflectores. at
 *   cloak     cruzar anillos de sensores con el Camuflaje. at. who: quién sube
 *   haven     entrar al refugio. Con action, como land. buys: ahí se compra el Camuflaje
 *   tow       remolcar una nave rota desde el planeta hasta el refugio
 *   cub       llevar la cría a su nido. friend: bando que no te ataca (también en land). Al devolverla, los Sarn quedan de aliados (ally, en missions.js)
 *   final     la última darkship
 *   radio     solo diálogo
 *   reward    weapon: arma nueva. upgrades: niveles de taller gratis
 * start, midway y arrive son los diálogos del principio, de la mitad y del final. from: a qué paso se vuelve si algo sale mal
 * En carry y dock, scene y arrive se leen en un cartel al entrar a la estación. En los demás, arrive sale por radio.
 * Una misión se completa al aterrizar o al entrar a la estación, nunca al pasar cerca. Lo importante se lee ahí, con el juego quieto;
 * por radio va solo lo que se entiende de paso. Cada frase tiene que decir de quién habla ("A Rhea la subieron", no "La subieron").
 * Cada grupo rescatado tiene su propio número: 20 en el prólogo, 12, 7, 31, 5, 3, 9, 43 y 26.
 */
const IMAGES = './quantumfrontier/assets/images/';
const BOOK = 'La darkship';
const SAGA_VERSION = 5; // cambia cuando los capítulos o sus pasos dejan de coincidir con los de las partidas guardadas (Progress.placeSaga, en quantumfrontier.js, las acomoda)
const SAGA = [
  {
    id: 'prologo',
    system: 'helios',
    planet: 'Asteria Prime',
    title: 'La darkship',
    log: 'Era tu primera escolta y acababas de conocer a Rhea. Cerca de Asteria Prime apareció una darkship que no figuraba en el radar. Rhea la distrajo para que pudieras llegar, y la darkship se la llevó.',
    steps: [
      { do: 'tutorial' },
      {
        do: 'land',
        scene: 'La nave VIP aterriza a tu lado y bajan los 20 pasajeros.',
        lines: [['Bruno', 'Llegamos todos. ¿Y Rhea?']],
        after:
          'Rhea no contesta la radio: la darkship se la llevó. La conociste hoy, y ella te salvó.\n\nEn tu nave quedó su bitácora: una lista de gente secuestrada. El primero es Teo, su aprendiz. Al final anotas un nombre más: Rhea.\n\nHay una pista en este planeta: el Capataz Oxidado trabaja para los secuestradores y tiene encerrados a doce mineros. Mejora la nave en el Taller y véncelo. La bitácora está en la pestaña Diario, al lado de Equipo.'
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
        arrive: [['Minera', 'A Rhea no la vi, pero a los que atrapan por aquí los venden en Helion IV. A nosotros nos tocaba mañana.']]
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
          'Sale una mecánica: la obligaban a reparar las naves de los secuestradores. Le muestras el nombre de Rhea.',
          ['Mecánica', 'A Rhea la subieron esposada a un transporte para Glacialis. Igual le dio un cabezazo a un guardia.'],
          ['Mecánica', '¿Me llevas a la estación? Allá puedo mejorarte los cañones.']
        ]
      },
      {
        do: 'carry',
        from: 1,
        aboard: 'La mecánica',
        scene: 'La mecánica abre su taller en la estación.',
        arrive: [['Mecánica', 'Deja tu nave aquí: empiezo por los cañones. Esta la arreglo porque quiero.']]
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
        scene: 'Los siete prisioneros bajan en la estación. Uno reconoce el nombre de Rhea en la bitácora.',
        arrive: [['Prisionero', 'Rhea repartía su comida entre nosotros. Ayer se la llevaron al sistema Nyx.']]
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
        arrive: [['Pasajera', 'Nos despertaban de a uno para preguntar quién sabía pilotar. A los que dijeron que sí se los llevaron a Fungaria.']],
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
    log: 'El Vigía del Abismo protegía la fábrica de darkships. Sacaste a una obrera, y por ella supiste que en cada darkship encierran a un piloto. En una de ellas está Rhea.',
    steps: [
      { do: 'boss' },
      {
        do: 'land',
        scene: 'Venciste al Vigía del Abismo. De la fábrica de darkships sale corriendo una obrera y sube a tu nave.',
        lines: [['Obrera', 'En cada darkship encierran a un piloto. Una IA le controla la mente y lo obliga a volar.']]
      },
      {
        do: 'carry',
        from: 1,
        aboard: 'La obrera',
        flyby: [['Obrera', '¡No dispares! En esa darkship está Rhea.']],
        scene: 'La darkship con Rhea adentro se fue hacia el sistema Lyra. La obrera sabe cómo detenerla.',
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
    log: 'La IA maneja las darkships con una red. El faro de la Farera Coral llevaba su señal por todo Lyra. Lo apagaste.',
    steps: [
      { do: 'boss' },
      {
        do: 'land',
        scene: 'Venciste a la Farera Coral. Entras al faro y encuentras a su ayudante.',
        lines: [['Ayudante del faro', 'La IA usa este faro para mandarles órdenes a las darkships de Lyra. Ayúdame a apagarlo.']],
        action: 'Apagar el faro',
        done: [
          ['Ayudante del faro', 'Listo. La IA perdió una parte de su red: a las darkships les llega una señal mucho más débil.'],
          'Le preguntas por la nave de Rhea.',
          ['Ayudante del faro', 'La nave de Rhea recarga energía en Sonara. Espérala ahí.']
        ]
      }
    ]
  },
  {
    id: 'sonara',
    system: 'lyra',
    planet: 'Sonara',
    title: 'Los cargadores',
    log: 'El Eco Mayor protegía la base donde recargan energía las darkships. Destruiste los cargadores antes de que llegara la nave de Rhea.',
    steps: [
      { do: 'boss' },
      {
        do: 'land',
        scene: 'Venciste al Eco Mayor. En este planeta recargan energía las darkships. Liberas al técnico que cuidaba los cargadores.',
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
        aboard: [['Rhea', 'Casi no me conoces y viniste igual. Toma los planos de sus drones: puedes armar los tuyos.']]
      },
      { do: 'reward', weapon: 21 },
      {
        do: 'carry',
        aboard: 'Rhea',
        scene: 'Rhea baja en la estación. Está libre.',
        arrive: [['Rhea', 'A los secuestradores los contrata la IA: yo la oía dar las órdenes. Su red sigue en Vesper, y allá hay más pilotos encerrados.']]
      }
    ]
  },

  // ---------- Vesper ----------
  {
    id: 'nimbra',
    again: true,
    system: 'vesper',
    planet: 'Nimbra',
    title: 'Del otro lado',
    log: 'Seguiste la señal de la IA hasta un agujero negro y lo cruzaste. Del otro lado había un laboratorio, y sus archivos nombraban a la Doctora Nimbra: ella creó la IA y la probaba con personas. La venciste y sacaste a tres pilotos.',
    steps: [
      {
        do: 'seek',
        at: [1240, 1240],
        near: 245,
        start: [['Rhea', 'La red de la IA pasa por un laboratorio de Vesper. No figura en el mapa, pero su señal se oye. Búscala.']],
        arrive: [['Rhea', 'La señal sale del agujero negro. El laboratorio tiene que estar del otro lado.']]
      },
      {
        do: 'cross',
        hole: 0,
        arrive: [['Rhea', 'Saliste por el otro agujero negro. La señal del laboratorio está mucho más cerca.']]
      },
      {
        do: 'seek',
        at: [-1010, -1080],
        near: 90,
        arrive: [['Rhea', 'Ese es el laboratorio. Quédate cerca y copia sus archivos.']]
      },
      {
        do: 'hack',
        at: [-1010, -1080],
        secs: 45,
        midway: [['Rhea', 'El laboratorio pidió ayuda. No te alejes, que la copia se detiene.']],
        arrive: [['Rhea', 'Tengo los archivos. A la IA la creó la Doctora Nimbra, y la prueba con personas. La doctora está en el planeta Nimbra.']]
      },
      { do: 'boss' },
      {
        do: 'land',
        scene: 'Venciste a la Doctora Nimbra. En una sala hay tres pilotos con cascos conectados a la IA: así aprendía a volar. Los desconectas y suben a tu nave.',
        lines: [['Piloto', '¿Dónde estoy? Lo último que recuerdo es el campamento de Fungaria.']]
      },
      {
        do: 'carry',
        from: 5,
        aboard: '3 pilotos',
        chase: [3],
        scene: 'Rhea recibe a los tres pilotos en la estación.',
        arrive: [['Piloto', 'Con el casco puesto oía a la IA. En Ocaso, un instructor obliga a otros pilotos a volar para que ella los copie.']]
      }
    ]
  },
  {
    id: 'ocaso',
    again: true,
    system: 'vesper',
    planet: 'Ocaso',
    title: 'Sin que te vean',
    log: 'Entraste a un hangar vigilado con reflectores y abriste sus tres cerraduras. Nueve pilotos escaparon en sus propias naves. Después venciste al Instructor Varo, que los obligaba a enseñarle a la IA.',
    steps: [
      {
        do: 'sneak',
        at: [-1180, 1240],
        start: [['Rhea', 'Los pilotos están en un hangar con tres cerraduras. No entres en la luz de los reflectores y no dispares, que te oyen.']],
        arrive: [['Piloto', '¡Se abrió el hangar! Somos nueve y las naves tienen combustible. Nos vamos solos a la estación.']]
      },
      { do: 'boss', start: [['Rhea', 'Falta el Instructor Varo. Mientras siga en Ocaso, va a buscar otros pilotos.']] },
      {
        do: 'land',
        scene: 'Venciste al Instructor Varo. En su escritorio hay una carta de un almirante, Draxis: “La IA pide más pilotos y paga bien”.',
        lines: [['Rhea', 'Draxis es almirante en el sistema Keth. Así que la flota de los secuestradores es suya.']]
      },
      {
        do: 'dock',
        scene: 'Los nueve pilotos te esperan en la estación.',
        arrive: [['Piloto', 'La IA ya aprendió a volar sola. Ahora pide obreros para construir su red, y los mandan a Keth Menor.']]
      }
    ]
  },

  // ---------- Keth ----------
  {
    id: 'kethmenor',
    again: true,
    system: 'keth',
    planet: 'Keth Menor',
    title: 'Seis segundos',
    log: 'El Contramaestre Keth recibía a los secuestrados y los mandaba a construir la red de la IA. En su registro figuraba Teo, el aprendiz de Rhea. Una contrabandista, Mora, te vendió un camuflaje, y con él entraste invisible a la nave prisión y lo sacaste.',
    steps: [
      { do: 'boss', start: [['Rhea', 'A los que la IA no usa para volar los mandan a Keth Menor. Teo tiene que haber pasado por ahí.']] },
      {
        do: 'land',
        scene: 'Venciste al Contramaestre Keth. En su registro figura Teo, el primer nombre de la bitácora. Está en una nave prisión rodeada de sensores.',
        lines: [['Rhea', 'A Teo le enseñé a volar yo. Busca a Mora, una contrabandista del refugio: sabe cómo entrar a esa prisión.']]
      },
      {
        do: 'haven',
        buys: true,
        scene: 'Mora arregla su nave en un rincón del refugio. Le preguntas cómo se entra a la nave prisión.',
        lines: [
          ['Mora', 'Los sensores ven todo, menos lo que yo vendo. Con este camuflaje eres invisible seis segundos.'],
          ['Mora', 'Son dos anillos, y cada uno gasta el camuflaje entero. Cruza uno, espera a que se recargue y cruza el otro. Si disparas, se corta.']
        ],
        action: 'Comprar el Camuflaje',
        done: [['Mora', 'Si te atrapan, no me conoces.']]
      },
      {
        do: 'cloak',
        from: 3,
        at: [-1120, 1130],
        who: 'Teo',
        start: [['Rhea', 'Ahí está la nave prisión. Usa el Camuflaje antes de cada anillo rojo.']],
        arrive: [['Teo', 'Soy Teo. Apagué los sensores desde adentro: ya puedes salir. ¿Te manda Rhea?']]
      },
      {
        do: 'carry',
        from: 3,
        aboard: 'Teo',
        chase: [3],
        midway: [['Teo', 'Nos siguen. Son los mismos que me secuestraron.']],
        scene: 'Rhea abraza a Teo en la estación y tacha su nombre de la bitácora.',
        arrive: [['Teo', 'Me hacían construir antenas en Ankhara. Por ahí pasa casi toda la red de la IA.']]
      }
    ]
  },
  {
    id: 'ankhara',
    again: true,
    system: 'keth',
    planet: 'Ankhara',
    title: 'Las antenas',
    log: 'El Arquitecto cuidaba las antenas que unían la red de la IA. Las destruiste.',
    steps: [
      { do: 'boss' },
      {
        do: 'land',
        scene: 'Venciste al Arquitecto. Alrededor del planeta están las cuatro antenas que unen la red de la IA.',
        lines: [['Rhea', 'Destruye las cuatro antenas antes de que avisen a Draxis.']]
      },
      {
        do: 'chargers',
        thing: 'Antena',
        count: 4,
        secs: 90,
        midway: [['Rhea', 'Quedan dos antenas. ¡No pares!']],
        arrive: [['Rhea', 'Esa era la última antena. Vuelve a la estación.']]
      },
      {
        do: 'dock',
        scene: 'Rhea te espera en la estación.',
        arrive: [['Rhea', 'Sin las antenas, la IA se quedó sin red en Keth. Ahora falta el que le consigue la gente: Draxis.']]
      }
    ]
  },
  {
    id: 'draxis',
    again: true,
    system: 'keth',
    planet: 'Draxis',
    title: 'El que obedecía',
    log: 'El almirante Draxis era el jefe de los secuestradores. Lo venciste y cuidaste la nave de Bruno mientras subían 43 personas. Draxis confesó que a los secuestradores los contrataba la IA, y que ella comanda el Dominio, uno de los ejércitos de Vharok.',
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
        midway: [['Bruno', 'Faltan pocos. ¡Aguanta un poco más!']],
        arrive: [['Bruno', 'Estamos todos. Nos vemos en la estación.']]
      },
      {
        do: 'dock',
        scene: 'Las 43 personas bajan en la estación. Draxis también viene en la nave, esposado, y Rhea le pregunta por la IA.',
        arrive: [
          ['Draxis', 'A nosotros nos contrató la IA. Da las órdenes desde Vharok: allá comanda un ejército entero, el Dominio.'],
          ['Rhea', 'El Dominio está en guerra con los Sarn. Mientras lo comande la IA, esa guerra no termina nunca.']
        ]
      }
    ]
  },

  // ---------- Vharok ----------
  {
    id: 'matriz',
    again: true,
    system: 'vharok',
    planet: 'Matriz Sarn',
    title: 'La Reina',
    log: 'Un pedido de auxilio te llevó hasta Matriz Sarn. La Reina Sarn te atacó, y tuviste que destruir su nave. La Reina murió. El pedido era falso: lo había mandado la IA.',
    steps: [
      { do: 'boss', fresh: true, start: [['Rhea', 'Llegó un pedido de auxilio desde Matriz Sarn. Los Sarn atacan a todos los que pasan. Ve ahí primero.']] },
      {
        do: 'land',
        scene: 'Destruiste la nave de la Reina Sarn, y ella murió adentro. Aterrizas a buscar a quien pidió auxilio, y no hay nadie.',
        lines: [['Rhea', 'El pedido de auxilio salió de Voltaria, la base del Dominio. La IA nos usó para matar a la Reina Sarn.']]
      }
    ]
  },
  {
    id: 'voltaria',
    again: true,
    system: 'vharok',
    planet: 'Voltaria',
    title: 'Nadie a bordo',
    log: 'El Heraldo Ion defendía una base sin soldados. Remolcaste hasta el refugio una nave rota del Dominio y Mora la abrió: la volaba la IA. En la bodega había una cría Sarn enjaulada: la que buscaba la Reina.',
    steps: [
      { do: 'boss', fresh: true, start: [['Rhea', 'La base del Dominio en Voltaria la defiende el Heraldo Ion. Es una máquina: el ácido le hace más daño.']] },
      {
        do: 'land',
        scene: 'Venciste al Heraldo Ion. En la base no hay ni un soldado, y las órdenes suenan igual por los altavoces. Cerca del planeta flota una nave rota del Dominio.',
        lines: [['Rhea', 'Mora está en el refugio de Vharok y puede abrir esa nave. Remólcala hasta ahí.']]
      },
      {
        do: 'tow',
        from: 2,
        start: [['Rhea', 'Acércate a la nave rota para engancharla. Con ese peso vas a ir más lento.']],
        midway: [['Rhea', 'El Dominio viene a buscar su nave. Si la golpean mucho, se corta el cable.']]
      },
      {
        do: 'haven',
        from: 3,
        scene: 'Mora corta la puerta de la nave del Dominio. La cabina está vacía: la volaba la IA. En la bodega hay una jaula, y adentro, una cría Sarn.',
        lines: [
          ['Mora', 'Es una cría Sarn. El Dominio la sacó de su nido, en Marjal.'],
          ['Rhea', 'La Reina Sarn la estaba buscando. Por eso atacaba a todos los que pasaban.']
        ],
        action: 'Subir la cría a tu nave',
        done: [['Mora', 'Mientras la lleves, los Sarn no te van a disparar. El Dominio sí.']]
      }
    ]
  },
  {
    id: 'marjal',
    again: true,
    system: 'vharok',
    planet: 'Marjal',
    title: 'La cría',
    log: 'Llevaste la cría hasta su nido con el Dominio detrás, y las naves Sarn te cubrieron. En Marjal viste los cráteres: los Sarn no empezaron la guerra, defienden su casa. Desde ese día eres su reina, y pelean de tu lado.',
    steps: [
      {
        do: 'cub',
        aboard: 'una cría Sarn',
        friend: 'sarn',
        start: [['Rhea', 'Lleva la cría a Marjal. El Dominio va a querer quitártela. No les dispares a los Sarn.']],
        midway: [['Rhea', 'Esas naves Sarn no te atacan. Vienen a cuidar a la cría.']]
      },
      {
        do: 'land',
        from: 0,
        friend: 'sarn',
        scene: 'Aterrizas entre nidos y cráteres. La cría corre con los suyos y después vuelve a tu lado. Uno por uno, los Sarn bajan la cabeza ante ti.',
        lines: [
          ['Rhea', 'Esos cráteres los hizo el Dominio. La IA quiere este planeta para su red, y los Sarn defienden su casa.'],
          ['Rhea', 'Nosotros también creíamos que los malos eran ellos.'],
          ['Rhea', 'Venciste a su Reina y les devolviste la cría. Para los Sarn, ahora la reina eres tú.']
        ],
        after: 'Desde ahora, todos los Sarn te siguen. Si el Dominio te ataca, vienen a ayudarte.'
      },
      {
        do: 'dock',
        scene: 'En la estación, Rhea sigue las órdenes del Dominio hasta el lugar de donde salen.',
        arrive: [['Rhea', 'La IA comanda el Dominio desde Trono Ion. Ahí la protege el Arconte.']]
      }
    ]
  },
  {
    id: 'trono',
    again: true,
    system: 'vharok',
    planet: 'Trono Ion',
    title: 'La armadura',
    log: 'El Arconte Ion era una armadura sin nadie adentro: la movía la IA. En las celdas estaban los 26 oficiales del Dominio que habían intentado apagarla. La IA se escapó al agujero negro.',
    steps: [
      { do: 'boss', fresh: true },
      {
        do: 'land',
        scene: 'Venciste al Arconte Ion. Abres su armadura y adentro no hay nadie: la movía la IA. En las celdas hay 26 oficiales del Dominio.',
        lines: [
          ['Oficial', 'Primero le dimos a la IA una nave. Después, la flota. Cuando quisimos apagarla, nos encerró.'],
          ['Oficial', 'La IA ya no está aquí. Se escapó antes de que llegaras.']
        ]
      },
      {
        do: 'dock',
        scene: 'Le cuentas a Rhea lo que encontraste en Trono Ion.',
        arrive: [
          ['Rhea', 'Le aviso a Bruno para que busque a los 26 oficiales.'],
          ['Rhea', 'Encontré a la IA: su señal viene del agujero negro. Los Sarn ya salieron: siguen a su reina.']
        ]
      }
    ]
  },
  {
    id: 'ultima',
    again: true,
    system: 'vharok',
    planet: 'Trono Ion',
    title: 'La última darkship',
    log: 'La IA se había hecho una darkship enorme y la escondía en el agujero negro. La rompiste parte por parte, con Rhea y los Sarn peleando a tu lado.',
    steps: [
      {
        do: 'final',
        start: [
          ['IA', 'Nave no autorizada.'],
          ['Rhea', 'Es la última darkship. La vuela la IA y no lleva a nadie adentro: a esta la puedes destruir.'],
          ['Rhea', 'Le cuesta girar: rodéala. Y mira a los costados: los Sarn vinieron por ti.']
        ],
        midway: [['Rhea', 'La darkship se quedó sin partes. ¡Dispárale al casco!']],
        arrive: [['Rhea', 'La señal de la IA se cortó en toda la red. Se terminó.']]
      },
      {
        do: 'dock',
        scene: 'Las naves del Dominio se detuvieron todas al mismo tiempo. Los Sarn volvieron a sus nidos. Quedan patrullas sueltas, pero la guerra terminó.',
        arrive: [['Rhea', 'Falta una escolta. Bruno está en Trono Ion con los 26 oficiales. Esta vez voy yo también.']]
      }
    ]
  },
  {
    id: 'regreso',
    again: true,
    system: 'vharok',
    planet: 'Trono Ion',
    title: 'Todos de vuelta',
    log: 'Escoltaste la nave de Bruno con los 26 oficiales, y Rhea voló al lado hasta la estación.',
    steps: [
      {
        do: 'escort',
        crew: '26 oficiales',
        wing: true,
        start: [
          ['Bruno', 'Soy Bruno. Ya subieron los 26 oficiales. Esta vez no quiero perder a nadie.'],
          ['Rhea', 'Quédate al lado de la nave VIP. Yo voy del otro lado.']
        ],
        midway: [['Rhea', 'A esas naves del Dominio nadie las apagó. ¡Van contra Bruno!']]
      },
      {
        do: 'dock',
        scene: 'La nave de Bruno, la de Rhea y la tuya entran juntas a la estación.',
        arrive: [['Bruno', 'Llegamos todos. Esta vez, Rhea también.']]
      }
    ]
  }
];
const ENDING = {
  title: 'Llegaron todos',
  text: [
    'En la estación no queda lugar. Están los doce mineros, la mecánica, los pilotos, los oficiales y las familias que salieron con Bruno. Teo les cuenta a todos cómo apagó los sensores.',
    'Rhea te pide la bitácora. Queda un solo nombre sin tachar: el suyo, con tu letra. Lo tacha y te la devuelve.',
    'Rhea: “Guárdala tú. Si un día falta alguien más, salimos a buscarlo.”'
  ]
};

const STORIES = {
  // ---------- Helios ----------
  'Asteria Prime': { image: 'planets.jpeg', title: 'Un puerto minero', text: ['Las familias que trajo Bruno ya están instaladas. Cada vez que llega una nave VIP, el muelle entero sale a ver quién baja.'] },
  'Helion IV': { image: 'planets3.jpeg', title: 'El mercado', text: ['Aquí el Comandante Mercenario vendía a la gente que capturaba. Ahora las jaulas están abiertas y los puestos, vacíos.'] },
  Glacialis: { title: 'La prisión de hielo', text: ['Las celdas quedaron abiertas. En una pared, los prisioneros anotaron los días.'] },
  Pyrrhos: { image: 'planets44.jpeg', title: 'La forja', text: ['El Guardián de la Forja fabricaba esposas y jaulas para los secuestradores. Los obreros apagaron el horno apenas cayó.'] },
  Aridus: { title: 'Las dunas', text: ['El Cazador de las Dunas perseguía a los que lograban escapar. En su base hay un mapa con todas las rutas de huida, marcadas en rojo.'] },
  'Tempest Major': { title: 'La tormenta', text: ['El Señor de la Tormenta derribaba con rayos a las naves de rescate. Todavía hay tres abajo, entre las nubes, y se pueden reparar.'] },

  // ---------- Nyx ----------
  Micelia: { image: 'planetsplanets2.jpeg', title: 'Las esporas', text: ['Sin la Tejedora, las esporas ya no duermen a nadie. Las naves vuelven a pasar cerca.'] },
  Fungaria: { image: 'planetsplanets22.jpeg', title: 'El campamento', text: ['En la pista quedaron las listas. Al lado de cada nombre anotaban una sola cosa: si sabía pilotar.'] },
  Nidaria: { image: 'planetsplanets3%202.jpeg', title: 'El nido', text: ['La Madre del Nido criaba las naves que atacaban a los transportes. Los que viven aquí cortaron el alambrado esa misma tarde.'] },
  Abisal: { image: 'planets7.jpeg', title: 'La fábrica', text: ['La fábrica de darkships está a dos kilómetros bajo el agua. Las máquinas se detuvieron con una nave a medio armar. La cabina se cierra por fuera.'] },

  // ---------- Lyra ----------
  Coralia: { image: 'planets8.jpeg', title: 'El faro apagado', text: ['El faro sigue apagado. El ayudante duerme adentro para que nadie vuelva a encenderlo.'] },
  Sonara: { title: 'La base de recarga', text: ['Quedaron los cables cortados y las marcas de los cargadores. Las darkships ya no paran aquí.'] },
  Vitrea: { title: 'Los mapas', text: ['El Cartógrafo de Vidrio dibujaba las rutas que seguían los secuestradores. Están todas en la pared, con fechas.'] },

  // ---------- Vesper (provisional) ----------
  Castra: { image: 'planets2.jpeg', title: 'El primer laboratorio', text: ['En Castra se hicieron las primeras pruebas de la IA. El Custodio no dejaba salir ni a los que trabajaban aquí.'] },
  Nimbra: { title: 'El laboratorio de Nimbra', text: ['Los cascos con los que la IA controlaba a los pilotos están en una vitrina. Rhea pidió que nadie los toque.'] },
  Ocaso: { title: 'La escuela', text: ['El Instructor Varo tenía un aula con cuarenta asientos. En cada uno hay un casco conectado a la IA.'] },

  // ---------- Keth (provisional) ----------
  'Keth Menor': { image: 'planetsplanets3.jpeg', title: 'El puerto de los secuestradores', text: ['Por este puerto pasaron todos los que iban a construir la red de la IA. El registro ahora lo tiene la estación, para buscar a cada familia.'] },
  Obelia: { image: 'planetsplanetsplanets2.jpeg', title: 'Las pirámides', text: ['La Portadora del Faro avisaba a Draxis cada vez que llegaba una nave de rescate. La cuidadora de las pirámides te da las gracias.'] },
  Ankhara: { image: 'planetsplanetsplanetsplanets2.jpeg', title: 'Las antenas', text: ['De las antenas quedaron las bases. Sin ellas, la IA no llega a ninguna nave de Keth.'] },
  Draxis: { image: 'planets6.jpeg', title: 'El puente de mando', text: ['En la oficina de Draxis hay una pila de contratos. Los firma todos la IA, y en cada uno él anotó lo mismo: “Cobrado”.'] },

  // ---------- Vharok (provisional) ----------
  Voltaria: { image: 'planets1.jpeg', title: 'La base vacía', text: ['En la base del Dominio las luces se prenden solas y las puertas se abren para nadie. Hace meses que no queda un soldado.'] },
  Marjal: { title: 'Los charcos', text: ['Los Sarn crían a los suyos en charcos de ácido. La cría que trajiste ya nada con las otras.'] },
  Galvan: { title: 'Los generadores', text: ['Los generadores de Galvan alimentan a la IA del Dominio. La Carcelera cortaba la luz de las celdas cuando faltaba energía.'] },
  Bilis: { title: 'La guardería', text: ['La Nodriza cuida los huevos que los Sarn pudieron salvar. Si peleaste con ella, te equivocaste de enemigo: creyó que venías por ellos.'] },
  'Trono Ion': { title: 'El trono', text: ['La armadura del Arconte sigue sentada en el trono. Adentro solo hay cables.'] },
  'Matriz Sarn': { title: 'El nido', text: ['El lugar de la Reina quedó vacío. Los nidos de alrededor también: el Dominio se llevó a las crías.'] }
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
      { id: 'nimbra-1', text: 'Vence al Instructor Varo, en Ocaso.', type: 'boss', target: 'Ocaso', reward: 1500 },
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
      { id: 'marjal-1', text: 'Vence a la Carcelera, en Galvan.', type: 'boss', target: 'Galvan', reward: 3500 },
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
      { id: 'bilis-1', text: 'Vence al Arconte Ion, en Trono Ion.', type: 'boss', target: 'Trono Ion', reward: 7000 },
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
      ['Estación', 'Un Tanker da vueltas alrededor del refugio. Aguanta y pega mucho más que un jefe.']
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
      ['Rhea', 'El Tanker de Keth no pelea solo: cuando lo atacan, pide refuerzos.'],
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
