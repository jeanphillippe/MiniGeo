/*
 * Quantum Frontier: la novela y los servicios de cada planeta
 * PAGES: prólogo, apertura de cada parte y final. lines: lo que aparece mientras se vuela, una frase por vez y una sola
 *   vez ({ text, knocks } suma los siete golpes). text: el capítulo completo, que queda en el Diario. El final sí se lee a pantalla completa.
 * STORIES: un capítulo por planeta. title: nombre del capítulo. image: ilustración (sin ella se usa una vista del planeta).
 *   next: destino que marca al despegar. later: párrafo que se agrega para quien ya visitó otro planeta, { planeta: texto }.
 * PLANET_SERVICES: taller, tienda y misiones.
 * Cada texto es una lista de párrafos. Los sistemas y los planetas se pueden visitar en distinto orden: ningún capítulo
 * da por leído otro que el jugador podría no conocer.
 *
 * Lo que pasó antes (no se cuenta de corrido, se descubre): Rhea Oriol estudiaba los huevos de Nyx. De un mismo nido
 * nacieron tres núcleos: Uno, el mayor, y dos mellizos. El almirante Draxis, su socio, vendió un mellizo a cada bando de la guerra
 * de Vharok. Rhea huyó con doce huevos para esconderlos. Los mineros de Asteria la ayudaron y tuvieron que irse. Le quitaron
 * once; solo pudo salvar a Uno. Lo soldó debajo del asiento de su nave, hizo que esa nave se vendiera barata y siguió
 * buscando desde fuera del mapa. Los siete golpes son la pregunta que hacen las crías cuando se pierden: “¿Hay alguien ahí?”.
 * La guerra son dos hermanos que se buscan con los ejércitos que les dieron.
 */
const IMAGES = './quantumfrontier/assets/images/';
const BOOK = 'Siete golpes';
const PAGES = {
  prologue: {
    title: 'Prólogo',
    lines: ['Compré esta nave usada. Demasiado barata.', 'De noche hace ruidos.', { text: 'Siete golpes, debajo de mi asiento.', knocks: true }],
    text: [
      'Compré la nave porque era barata. Demasiado barata. El vendedor no quiso subir a probarla conmigo.',
      '“Vuela bien”, dijo, mirando el piso. “Pero de noche hace ruidos.”',
      'Le pregunté de quién había sido. Contó los billetes dos veces antes de contestar. “De una piloto. Firmaba con una R. Nunca volvió a buscarla.”',
      'La primera noche escuché siete golpes. Venían de abajo de mi asiento.'
    ]
  },
  helios: { part: 1, title: 'Doce cajas' },
  nyx: {
    part: 2,
    title: 'Lo que crece en la oscuridad',
    lines: ['“Los que fueron a mirar no volvieron a contarlo.”', 'La nave ya había elegido el rumbo.'],
    text: [
      'En la estación de Nyx compré un mapa con la mitad en blanco.',
      '“Es que ahí no hay luz”, se disculpó el vendedor. “Los que fueron a mirar no volvieron a contarlo.”',
      'Lo guardé sin abrirlo. La nave ya había elegido el rumbo.'
    ]
  },
  lyra: {
    part: 3,
    title: 'Alguien contesta',
    lines: ['Lyra se oye antes de verse.', 'Por primera vez, nada golpea debajo de mi asiento.', 'También está escuchando.'],
    text: [
      'Lyra se oye antes de verse. Son miles de torres y todas suenan.',
      'Apagué el motor para escuchar mejor. Entonces noté lo que faltaba: por primera vez en semanas, nada golpeaba debajo de mi asiento.',
      'También estaba escuchando.'
    ]
  },
  vesper: {
    part: 4,
    title: 'La mujer que renunció',
    lines: ['Aquí trabajaban novecientas personas.', 'Alguien dejó una luz encendida.'],
    text: [
      'En Vesper el sol siempre está por ponerse. Hace diez años trabajaban aquí novecientas personas.',
      'Quedaron los abrigos en los percheros y las tazas en los escritorios. Los edificios están vacíos y a oscuras.',
      'Todos menos uno. En el último piso alguien dejó una luz encendida.'
    ]
  },
  keth: {
    part: 5,
    title: 'El hombre que les vendía a los dos',
    lines: ['“No digas R.”, me advirtieron.', '“Él todavía la busca.”'],
    text: [
      '“Un consejo”, me dijo el encargado de la estación de Keth. “No cuentes de dónde vienes. No preguntes por nadie. Y no digas R.”',
      '¿Por qué? Miró por la ventana. Detrás de las rocas había una flota entera, estacionada en fila.',
      '“Porque él todavía la busca.”'
    ]
  },
  vharok: {
    part: 6,
    title: 'Los hermanos',
    lines: ['Dos ejércitos, y una línea en el medio.', 'Algo tiembla debajo de mi asiento.', 'Reconoció las voces.'],
    text: [
      'El mapa de Vharok tiene una línea en el medio. De un lado está el Dominio Ion. Del otro, el Enjambre Sarn. Llevan diez años disparándose y la línea sigue en el mismo lugar.',
      'Apenas llegamos, algo empezó a temblar debajo de mi asiento. Creí que era miedo.',
      'Tardé en entenderlo. Había reconocido las voces.'
    ]
  },
  ending: {
    title: 'Final: ¿Hay alguien ahí?',
    text: [
      'Llevé los dos núcleos a mi cabina y los dejé uno al lado del otro. No dijeron nada. Después, debajo del asiento, Uno golpeó siete veces.',
      'Los mellizos contestaron a la vez.',
      'Hablaron durante horas, muy rápido, de cosas que no entendí. Afuera, dos flotas enteras apagaron los motores. En una trinchera alguien preguntó en voz alta si ya se podía ir a casa.',
      'Cuando se callaron, Uno dijo su primera palabra en mi idioma. “Falta.” ¿Quién falta? La radio hizo un ruido. Siete golpes. No venían de Vharok ni de ningún sistema conocido. Venían de fuera del mapa, y la señal traía una firma: R.',
      'Diez años atrás, ella contestó una llamada así y pidió perdón. Yo contesté y puse el rumbo.'
    ]
  }
};
const STORIES = {
  // ---------- Helios ----------
  'Asteria Prime': {
    image: 'planets.jpeg',
    next: 'Helion IV',
    title: 'La mesa puesta',
    text: [
      'En Asteria vivían seis mil mineros y se fueron todos la misma noche. Las mesas siguen puestas. En una hay un pastel de cumpleaños con las velas enteras.',
      'Revisé el registro del puerto. La última nave en salir iba a Helion IV, y quien la pilotaba firmó con una sola letra: R.',
      'Leí la matrícula dos veces. Es la de mi nave.'
    ]
  },
  'Helion IV': {
    image: 'planets3.jpeg',
    next: 'Glacialis',
    title: 'El que cobra por callar',
    text: [
      'En Helion IV los mercenarios cobran por no contar nada. Uno aceptó un café y bajó la voz.',
      '“R. pasó con doce cajas. Los de Asteria se las habían escondido en la mina. Cuando la flota fue a buscarlas, escaparon todos con lo puesto.” ¿Qué llevaba? “Toqué una. Estaba tibia.”',
      'Ella pagó el doble por un solo dato: dónde encontrar frío. La mandaron a Glacialis.'
    ]
  },
  Glacialis: {
    next: 'Pyrrhos',
    title: 'No abrir si golpean',
    text: [
      'En el piso de la bóveda helada quedaron doce marcas cuadradas. En la puerta hay un cartel: “No abrir si golpean desde adentro”. Más abajo, con otra letra: “¿Y si están pidiendo ayuda?”.',
      'La última orden manda las cajas a la forja de Pyrrhos. Alguien tachó “forja” y escribió “incubadora”.',
      'Esa noche volvieron los siete golpes. Contesté con los nudillos. Se hizo silencio, como cuando alguien no esperaba respuesta.'
    ]
  },
  Pyrrhos: {
    image: 'planets44.jpeg',
    next: 'Aridus',
    title: 'La caja rota',
    text: [
      'Para fundir metal hacen falta más de mil grados. La forja de Pyrrhos está a treinta y ocho. A esa temperatura no se derrite nada. A esa temperatura nacen cosas.',
      'Once cajas ya no están. La que queda se rompió desde adentro.',
      'En el polvo hay un rastro que va hasta la pista y, al lado, las pisadas de una persona. No corría ni escapaba. Caminaba despacio, para no dejar a nadie atrás. Después, los dos despegaron hacia Aridus.'
    ]
  },
  Aridus: {
    next: 'Tempest Major',
    title: 'Perdón',
    text: [
      'En medio del desierto hay un puesto de escucha con la antena apuntando a Tempest Major. Lleva diez años grabando lo mismo: siete pulsos, una pausa, siete pulsos.',
      'Acerqué el oído al parlante y se me erizó la piel. Son los golpes de mi nave.',
      'En la consola alguien rayó un mensaje con un destornillador: “Contesté. Ahora saben dónde estamos. Perdón. R.”'
    ]
  },
  'Tempest Major': {
    title: 'La nave contesta',
    text: [
      'Apagué la radio para atravesar la tormenta. La señal siguió sonando. No salía de la radio. Salía de mi nave.',
      'Con cada pulso se encendían las luces del tablero. Siete veces, y yo tenía las manos en el aire.',
      'En el centro de la tormenta entendí que la señal solo rebota ahí. Nace mucho más lejos, del otro lado de Nyx. Fui a cambiar el rumbo. La nave empezó a girar un segundo antes que yo.'
    ]
  },

  // ---------- Nyx ----------
  Micelia: {
    image: 'planetsplanets2.jpeg',
    next: 'Fungaria',
    title: 'El dibujo',
    text: [
      'Aquí las cajas tienen otro nombre: huevos. Crecen debajo de hongos más altos que una grúa y brillan cuando pasa una nave.',
      'Una recolectora me mostró un dibujo que hizo de chica: una mujer, doce huevos y mi nave. “Dijo que venían a robarlos. Que ella los iba a esconder.”',
      '¿Y le creíste? Dobló el papel con cuidado. “Al principio no. Después llegaron los otros, y traían armas.”'
    ]
  },
  Fungaria: {
    image: 'planetsplanets22.jpeg',
    next: 'Nidaria',
    title: 'Trescientos por mes',
    text: [
      'Alguien cortó medio bosque para hacer una pista. De aquí salen trescientos huevos por mes.',
      'En la garita encontré la lista de compradores. Son solo dos. En el margen reconocí la letra: “A los dos no. R.”',
      'El guardia me vio leer y bajó el arma. “Ella también se quedó mirando esa hoja”, dijo. “Al día siguiente renunció.”'
    ],
    later: { 'Helion IV': 'Los contenedores llevan el sello de Helion IV. La tinta todavía mancha los dedos.' }
  },
  Nidaria: {
    image: 'planetsplanets3%202.jpeg',
    next: 'Abisal',
    title: 'La canción del nido',
    text: [
      'Los recolectores pintan las naves que se llevan sus huevos, para reconocerlas si vuelven. Vuelven sin piloto. Los huevos aprendieron a volarlas.',
      'De noche el pueblo les canta una canción de siete notas. Le pregunté a un anciano qué dice. “Es lo que preguntan las crías cuando se pierden: ¿hay alguien ahí?”',
      'No dormí. Siete notas. Siete golpes. Alguien llevaba diez años preguntando.'
    ]
  },
  Abisal: {
    image: 'planets7.jpeg',
    title: 'Un traje de mi talla',
    text: [
      'A dos kilómetros bajo el agua hay una fábrica. Entra un huevo y sale un núcleo, el cerebro de una nave de guerra. Los pedidos llegan desde Keth, firmados por el almirante Draxis.',
      'Todas las luces estaban apagadas menos una, sobre un casillero. Adentro había un traje de vuelo con una R. bordada.',
      'Me lo probé. Es de mi talla. Entonces sentí el olor a jabón. Alguien lo había lavado esa semana.'
    ]
  },

  // ---------- Lyra ----------
  Coralia: {
    image: 'planets8.jpeg',
    next: 'Sonara',
    title: 'Por cortesía',
    text: [
      'Las torres de Coralia lanzan luz al cielo siete veces por hora. Pregunté si eran faros. La encargada cerró la puerta antes de hablar.',
      '“Hace diez años llegó una señal. Parecía una pregunta, y aquí es de mala educación no contestar.” ¿Y si dejan de hacerlo? “Probamos una vez. Una hora.”',
      'Me mostró una foto del cielo de aquel día. No se veían las estrellas. Lo tapaban las naves.'
    ]
  },
  Sonara: {
    next: 'Vitrea',
    title: 'Debajo del asiento',
    text: [
      'Los cristales de Sonara guardan sonidos. Toqué uno y oí una lluvia de hace cien años. Toqué otro y me habló ella.',
      '“Si escuchas esto, te vendieron mi nave. No la lleves a un taller. Mira debajo del asiento.”',
      'Volví corriendo. Hay una placa soldada que no figura en los planos. Apoyé la mano y estaba tibia. Del otro lado, algo golpeó siete veces, muy suave.'
    ]
  },
  Vitrea: {
    title: 'Uno',
    text: [
      'El mejor cartógrafo de Vitrea revisó la placa con una lupa y dio un paso atrás. “Es un núcleo. Por el número, el primero que nació. Todos los demás lo buscan. Por eso te atacan apenas te acercas.”',
      '¿Es peligroso? Me mostró el registro de vuelo. Once veces mi nave esquivó un disparo antes de que yo lo viera. “Peligroso no sé. A ti te cuida.”',
      'Esa noche le puse un nombre: Uno.'
    ]
  },

  // ---------- Vesper ----------
  Castra: {
    image: 'planets2.jpeg',
    next: 'Nimbra',
    title: 'La luz del último piso',
    text: [
      'En Castra estudiaban los huevos antes de que valieran dinero. La jefa del proyecto se llamaba Rhea Oriol. Por fin, R. tiene nombre.',
      'En su legajo falta la foto y sobra una nota: “Renunció y se llevó el primero. No la persigan. Va a volver por los otros”. Tiene diez años.',
      'Debajo hay una línea más nueva. La tinta es de la semana pasada: “Volvió”.'
    ]
  },
  Nimbra: {
    next: 'Ocaso',
    title: 'La falla',
    text: [
      'Los informes de Nimbra advierten de una falla grave: si dos núcleos se encuentran, dejan de obedecer. ¿Y qué hacen? Leí doscientas páginas para saberlo. Estaba en la última, escrito a mano: “Conversan”.',
      'Para evitarlo los venden por separado, a ejércitos que solo se acercan para dispararse.',
      'Leí esa página en voz alta, en la cabina. Esa noche no hubo golpes debajo del asiento. Hubiera preferido que los hubiera.'
    ]
  },
  Ocaso: {
    title: 'La última grabación',
    text: [
      'Rhea grabó su último mensaje en mi cabina. Se ven mi asiento, mi ventana y sus manos, que tiemblan.',
      '“El que llevas se llama Uno. Tiene dos hermanos mellizos. Draxis le vendió uno a cada bando de la guerra de Vharok, y desde entonces se llaman todas las noches. Yo no pude llegar hasta ellos.”',
      'Se acerca a la cámara. “Él conoce el camino. Cuídalo. Y si golpea, contéstale.”'
    ]
  },

  // ---------- Keth ----------
  'Keth Menor': {
    image: 'planetsplanets3.jpeg',
    next: 'Obelia',
    title: 'Memoria borrada',
    text: [
      'Una mecánica reconoció mi nave antes de que apagara el motor. “La dueña anterior me pagó para borrarle la memoria.”',
      '¿Y lo hiciste? “Casi. Había una coordenada que no quiso soltar. Yo la borraba y ella la escribía de nuevo.” Me la anotó en la mano. Es un lugar en Obelia.',
      'Ya me iba cuando agregó: “Si la ves, dile que me debe un café”. ¿Desde hace cuánto? “Desde el martes.”'
    ]
  },
  Obelia: {
    image: 'planetsplanetsplanets2.jpeg',
    next: 'Ankhara',
    title: 'Una pirámide menos',
    text: [
      'La cuidadora de Obelia anota cada visita a las pirámides. El almirante Draxis vino tres veces. R. vino una, el mismo día que él.',
      '“Llegaron juntos, riéndose. Se fueron por separado y sin hablarse. Esa noche faltó una pirámide.”',
      '¿Cómo se roba una pirámide? Señaló el cielo, hacia Ankhara. “Con mucho dinero y muy poca vergüenza.”'
    ]
  },
  Ankhara: {
    image: 'planetsplanetsplanetsplanets2.jpeg',
    next: 'Draxis',
    title: 'Las copias',
    text: [
      'La pirámide robada está aquí, abierta al medio y llena de cables. Draxis la usa para copiar núcleos. Las copias vuelan igual y obedecen sin protestar.',
      'Hice una prueba. Di siete golpes en la pared del hangar. Había cuatrocientas copias y no contestó ninguna.',
      'Desde el fondo de la pista, dentro de mi nave cerrada y vacía, sí contestaron.'
    ]
  },
  Draxis: {
    image: 'planets6.jpeg',
    title: 'Las facturas',
    text: [
      'En el puente de mando de Draxis no hay medallas. Hay facturas. Les vendía armas a los dos bandos de una misma guerra, y cuando uno empezaba a ganar le subía el precio.',
      '“R. era mi socia”, dijo, ya sin flota. “Un día se arrepintió y huyó con la única pieza que nunca pude copiar.”',
      '¿Dónde está? El almirante se rio por primera vez. “Llevas semanas viajando encima de ella.”'
    ]
  },

  // ---------- Vharok ----------
  Voltaria: {
    image: 'planets1.jpeg',
    next: 'Galvan',
    title: 'Diez años ganando',
    text: [
      'Los carteles de Voltaria dicen que el Dominio está ganando la guerra. Son los mismos carteles de hace diez años.',
      'Un oficial muy joven me pidió un favor raro. “No apagues el motor. Cuando tu nave está cerca, las armas tardan en disparar. Las nuestras y las de ellos.”',
      'Miró alrededor antes de seguir. “Anoche dormí seis horas. No me pasaba desde que llegué.”'
    ]
  },
  Marjal: {
    next: 'Bilis',
    title: 'Los que no duermen',
    text: [
      'Esperaba monstruos. Los Sarn crían sus naves en charcos de ácido, comen de pie y se ríen fuerte. Una me hizo lugar en la pista.',
      '“No odiamos al Dominio. Casi no lo conocemos.” ¿Y por qué pelean? “Cada noche algo nos despierta con siete golpes. Si peleamos, se calla.”',
      'Le conté que los golpes eran una pregunta. Se quedó quieta un rato largo. “Nadie nos dijo”, contestó.'
    ]
  },
  Galvan: {
    next: 'Trono Ion',
    title: 'Cerrada por dentro',
    text: [
      'Los generadores de Galvan podrían iluminar veinte ciudades. Las veinte están a oscuras. Toda la energía va a una jaula en Trono Ion, donde está el núcleo que dirige la flota.',
      'Una ingeniera desplegó los planos. “Hay algo que nadie quiere firmar.” Puso el dedo sobre la cerradura. Está del lado de adentro.',
      'No lo tienen preso. Se escondió.'
    ]
  },
  Bilis: {
    next: 'Matriz Sarn',
    title: 'Siete segundos antes',
    text: [
      'En Bilis lo anotan todo, y hay algo que no pueden explicar. Cada vez que el Dominio dispara, los escudos Sarn se cierran siete segundos antes.',
      '“Tenemos un espía del otro lado”, me dijo el encargado. “Lo raro es que nunca pidió nada a cambio.”',
      'Seguimos el aviso hasta su origen. Sale de Trono Ion, del mismo lugar que da la orden de atacar.'
    ]
  },
  'Trono Ion': {
    next: 'Matriz Sarn',
    title: 'El Arconte',
    text: [
      'El Arconte era una armadura enorme y vacía, con un núcleo adentro. Cuando cayó, toda la flota Ion se quedó quieta. Pasaron siete segundos.',
      'Por mi radio salió una voz de niño. “¿Hay alguien ahí?”',
      '“Estoy yo”, contesté. Y debajo de mi asiento, siete golpes. La voz lo pensó un momento. “¿Y mi hermana?”'
    ],
    later: { 'Matriz Sarn': 'Le dije que la había conocido. Que preguntó por él. Y que no estaba enojada.' }
  },
  'Matriz Sarn': {
    next: 'Trono Ion',
    title: 'La Reina',
    text: [
      'Debajo de la Reina no había un monstruo. Había un núcleo no más grande que una pelota.',
      'La separaron de su mellizo el día que nacieron. A cada uno le dieron un ejército, y los dos lo usaron para lo mismo: intentar llegar al otro lado. Diez años de guerra eran dos hermanos buscándose.',
      '“¿Viste a mi hermano?”, preguntó por la radio, en voz muy baja. “¿Está enojado conmigo?”'
    ],
    later: { 'Trono Ion': 'Le dije que sí, que lo había visto. Que lo primero que hizo fue preguntar por ella.' }
  }
};

// Qué ofrece cada planeta al aterrizar. Cada misión paga chatarra y un artefacto. Misiones: kill (derribar), visit (aterrizar en), boss (vencer al jefe de)
const PLANET_SERVICES = {
  'Asteria Prime': {
    workshop: true,
    missions: [
      { id: 'asteria-1', text: 'Derriba 8 naves enemigas.', type: 'kill', count: 8, reward: 80 },
      {
        id: 'asteria-2',
        text: 'Sigue la pista de R.: aterriza en Helion IV.',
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
