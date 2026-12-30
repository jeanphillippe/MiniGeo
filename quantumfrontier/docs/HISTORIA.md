# La darkship: la historia de Quantum Frontier

Lo aprobado hasta ahora: el tutorial, Helios, Nyx y Lyra, y el camino de Vesper, Keth, Vharok y el final. Los textos de esos últimos sistemas son nuevos: se pueden cambiar con libertad.

Los diálogos de este documento son los mismos que se leen en el juego. Si cambias uno aquí, se cambia también en `quantumfrontier/assets/story.js`.

**Reglas**

- Los jefes son malos y trabajan para los secuestradores o para la IA. La excepción son los Sarn, y descubrirlo es el giro de Vharok. Las pistas las da la gente que rescatas.
- **La darkship aparece cuatro veces:** el tutorial, Abisal, el rescate de Rhea y la última, al final. En el medio no vuelve.
- Los planetas de historia van en orden. Al completar los de un sistema se abre el siguiente.
- Los planetas opcionales no hacen falta para entender la historia: vences al jefe y ganas su arma.
- La estación es zona segura. Los refugios de Nyx, Keth y Vharok, también.
- Desde Vesper, cada capítulo tiene algo para hacer que no sea vencer a un jefe o acompañar una nave.
- **Una misión se completa al aterrizar, al entrar a la estación o al refugio**, nunca al pasar cerca. Lo importante se lee ahí, en un cartel y con el juego quieto. Por radio va solo lo que se entiende de paso.
- Cada frase dice de quién habla: “A Rhea la subieron a un transporte”, no “La subieron a un transporte”.
- Cada grupo rescatado tiene su propio número: 20 en el prólogo, y después 12, 7, 31, 5, 3, 9, 43 y 26.
- **VIP** es la marca de la nave que hay que proteger. Se reutiliza en las escoltas.
- Si algo sale mal (destruyen la nave VIP, se acaba el tiempo o te derriban), se reintenta desde ese tramo, no desde el principio.
- **La bitácora de Rhea** está en la pestaña Diario, que en todos lados va al lado de Equipo. Marca el próximo destino y aconseja qué mejorar. Es solo un consejo: no obliga a nada.

## Lo nuevo de cada mapa

Cada sistema suma algo que en el anterior no estaba. Nada de esto hace falta para seguir la historia, y todo queda en los bordes del mapa, lejos de las órbitas. La primera vez que llegas, te lo cuentan por radio.

| Mapa | Qué suma | Qué descubre el jugador |
|---|---|---|
| Helios | La estación y su patrulla | Que hay un lugar seguro adonde volver. |
| Nyx | Un refugio y un Tanker | Que hay enemigos para pelear en varias tandas, usando la zona segura. |
| Lyra | Un agujero negro con 2 blobs | La gravedad, y enemigos que saltan de un lugar a otro. |
| Vesper | Dos agujeros negros unidos, con 1 blob cada uno | Que caer en un agujero también puede servir para viajar. |
| Keth | Un refugio, un Tanker con escolta y un agujero negro con 2 blobs | Las dos cosas juntas, y un Tanker que pide refuerzos. |
| Vharok | Un refugio, el Tanker de guerra y un agujero negro con marea y 3 blobs | Un agujero que cada 24 segundos brilla y atrae hasta el doble. |

Los números de cada uno están en `NAVES-Y-ARTEFACTOS.md`.

## Prólogo jugable (es el tutorial)

> Tu primer trabajo: escoltar una nave con mineros y sus familias hasta Asteria Prime.

| Momento | Qué pasa | Diálogo |
|---|---|---|
| Sales de la estación | La cámara muestra la estación entera, tu nave enciende los motores de plasma y sale, y el plano se va cerrando sobre ella. Se puede saltar. Rhea y la nave VIP esperan afuera: no se van hasta que te mueves, y si te quedas atrás, te esperan. Aprendes a volar. Rhea y tú escoltan una nave VIP hasta Asteria Prime. | Rhea: “Aquí Rhea. Hoy escoltamos esa nave VIP hasta Asteria Prime. Sígueme.” |
| En la ruta | Aprendes a mantenerte cerca. | Rhea: “Quédate al lado de la nave VIP. Si te alejas, no la puedes cubrir.” |
| Unos segundos después | Conoces a Bruno. | Bruno: “Aquí Bruno, el piloto de la nave VIP. Llevo 20 pasajeros. Son familias de mineros.” |
| Llegan dos enemigos | Aprendes a disparar. | Rhea: “Vienen dos enemigos. Yo me encargo del de la derecha.” |
| Los derriban | Recoges la chatarra que sueltan. | Rhea: “Recoge la chatarra que soltaron. Te va a servir para mejorar tu nave.” |
| Aparece la darkship | No figura en el radar. La cámara se corre un poco hacia ella, sin alejarse. Tiene la forma de la nave del Contramaestre Keth, pero negra y con la proa afinada. | Rhea: “Es una darkship. No aparece en el radar.” |
| Le disparas | No le haces daño. | Rhea: “No gastes munición. Tus disparos no le hacen nada.” |
| Rhea se le cruza | Pelean las dos: la darkship ronda, dispara en abanico, apunta y embiste. | Rhea: “Yo distraigo a la darkship. Lleva la nave VIP a Asteria Prime. Es una orden.” |
| Te alejas | La darkship engancha a Rhea con un rayo y se la lleva. | Rhea: “Me enganchó. No vuelvas por mí.” |
| Si te quedas | Rhea sigue peleando. Si después del aviso te quedas más de 10 segundos, Rhea muere y pierdes la misión. | Rhea: “¿Qué haces aquí todavía? ¡Llévate la nave VIP!” |
| Aterrizas en Asteria Prime | La nave VIP aterriza a tu lado y bajan los 20 pasajeros. Rhea no contesta la radio: la darkship se la llevó. En tu nave quedó su bitácora. Dice que la darkship es de unos secuestradores y que el Capataz Oxidado trabaja para ellos: tiene encerrados a doce mineros en este planeta. Mejora la nave en el Taller y vence al Capataz. La bitácora está en la pestaña Diario, que en todos lados va al lado de Equipo. | Bruno: “Llegamos todos. ¿Y Rhea?” |

## Helios

Buscas a Rhea.

### 1. Asteria Prime

- **El malo:** el Capataz Oxidado tiene encerrados a doce mineros para entregarlos a los secuestradores.
- **Qué haces:** lo vences y llevas a los mineros a la estación en tu nave.
- **La pista:** a los otros se los llevaron a Helion IV.
- **Ganas:** el Dispersor.

| Momento | Qué pasa | Diálogo |
|---|---|---|
| Aterrizas en Asteria Prime | Venciste al Capataz Oxidado. Los doce mineros quedan libres, pero no tienen nave y suben a la tuya. | Minera: “Somos doce. ¿Entramos todos en tu nave?” |
| A mitad de camino | Te cortan el paso unos enemigos. No se los puede eludir: te alcanzan aunque aceleres, y si cruzas un agujero negro vuelven a salirte al paso. La estación no abre hasta que caigan. La minera habla recién cuando te disparan de cerca. A bordo: 12 mineros. | Minera: “¡Nos están disparando! ¿Esta nave aguanta?” |
| Entras a la estación | Los doce mineros bajan en la estación. Les preguntas por Rhea. | Minera: “Gracias por sacarnos. A Rhea no la vi, pero a todos los que secuestran los llevan a Helion IV.” |

### 2. Helion IV

- **El malo:** el Comandante Mercenario captura gente y la vende.
- **Qué haces:** lo vences y liberas a una mecánica que tenía trabajando a la fuerza.
- **La pista:** ella vio cómo se llevaban a Rhea a Glacialis.
- **Ganas:** la Escopeta, y la mecánica te mejora las armas en la estación (un nivel de Daño y uno de Cadencia, gratis).

| Momento | Qué pasa | Diálogo |
|---|---|---|
| Aterrizas en Helion IV | Venciste al Comandante Mercenario. Alguien golpea desde adentro la puerta de un taller. | Mecánica: “¿Ya no hay guardias? Abre, está cerrado por fuera.” |
| Abrir el taller | Sale una mecánica a la que obligaban a trabajar. Le preguntas por Rhea. | Mecánica: “Sí, la vi. A Rhea la subieron a un transporte para Glacialis. Iba esposada.”<br>Mecánica: “¿Me llevas a la estación? Allá puedo mejorarte los cañones.” |
| Entras a la estación | La mecánica abre su taller en la estación. | Mecánica: “Gracias por traerme. Deja tu nave aquí: empiezo por los cañones.” |

### 3. Glacialis

- **El malo:** el Centinela de Hielo vigila la prisión donde juntan a todos.
- **Qué haces:** lo vences y escoltas a los prisioneros en una nave VIP.
- **La pista:** llegas tarde. A Rhea se la llevaron a Nyx.
- **Ganas:** el Pulso EMP, que más adelante sirve para detener la darkship sin destruirla.

| Momento | Qué pasa | Diálogo |
|---|---|---|
| Aterrizas en Glacialis | Venciste al Centinela de Hielo y se abre la prisión. Adentro hay siete personas. Rhea no está. Los siete suben a una nave VIP. Escóltala hasta la estación. | Prisionero: “Se abrió la puerta. ¿Podemos salir?” |
| A mitad de camino | Los enemigos atacan la nave VIP. A bordo: 7 prisioneros. | Prisionero: “¡Le están disparando a nuestra nave!” |
| Entras a la estación | Los siete prisioneros bajan en la estación. Les preguntas por Rhea. | Prisionero: “Rhea estuvo presa con nosotros. Ayer se la llevaron al sistema Nyx.” |

**Termina Helios:** sabes que Rhea está viva y adónde la llevaron. Se abre Nyx.

**Opcionales:** Pyrrhos (Guardián de la Forja, Minas), Aridus (Cazador de las Dunas, Misil guiado) y Tempest Major (Señor de la Tormenta, Láser).

## Nyx

La primera vez que llegas, por radio:

> Estación: “Hay un refugio en una esquina del mapa. Venden artefactos mejores que los de aquí.”
>
> Estación: “Un Tanker da vueltas alrededor del refugio. Aguanta y pega mucho más que un jefe.”

Todavía no sabes para qué se llevan a la gente, y aquí lo descubres.

### 1. Micelia

- **El malo:** la Tejedora de Esporas duerme con sus esporas a los pasajeros de las naves que pasan, y así los capturan sin pelear.
- **Qué haces:** la vences y escoltas hasta la estación una nave VIP llena de gente dormida.
- **La pista:** a los que sabían pilotar se los llevaron a Fungaria.
- **Ganas:** las Esporas.

| Momento | Qué pasa | Diálogo |
|---|---|---|
| Aterrizas en Micelia | Venciste a la Tejedora de Esporas. Cerca del planeta hay una nave VIP que no contesta la radio. Lleva 31 pasajeros, y las esporas los durmieron a todos. | Estación: “Están todos dormidos. La nave va en piloto automático: escóltala hasta aquí.” |
| A mitad de camino | Los enemigos atacan la nave VIP. A bordo: 31 pasajeros dormidos. | Estación: “La nave VIP no puede esquivar. Cúbrela tú.” |
| Entras a la estación | Los 31 pasajeros despiertan en la estación. Rhea es piloto. Puede estar en Fungaria. | Pasajera: “Los secuestradores preguntaban quién sabía pilotar. A los que dijeron que sí se los llevaron a Fungaria.” |

### 2. Fungaria

- **El malo:** el Coloso de Ocre vigila el campamento donde separan a los pilotos.
- **Qué haces:** lo vences y defiendes la pista mientras los pilotos encienden una nave y escapan.
- **La pista:** a Rhea la mandaron a Abisal.
- **Ganas:** el Rociador ácido.

| Momento | Qué pasa | Diálogo |
|---|---|---|
| Aterrizas en Fungaria | Venciste al Coloso de Ocre. Cinco pilotos escapan del campamento y corren hacia una nave VIP. | Piloto: “Danos un minuto. El motor de esta nave tarda en encender.” |
| Defiendes la nave VIP | Está parada en una plataforma, sobre el planeta. Tarda 60 segundos en despegar. A bordo: 5 pilotos. | Piloto: “Estamos encendiendo el motor. ¡Cúbrenos!” |
| A mitad de camino | Llegan más enemigos. | Piloto: “Ya casi. ¡Que no le den a la nave!” |
| La nave VIP despega | Va sola hasta la estación. | Piloto: “Despegamos. Nos vemos en la estación.” |
| Entras a la estación | Los cinco pilotos te esperan en la estación. Uno conoció a Rhea en el campamento. | Piloto: “Rhea no quiso decir que era piloto, pero un guardia la reconoció. La mandaron a Abisal.” |

### 3. Abisal

- **El malo:** el Vigía del Abismo protege la fábrica de darkships.
- **Qué haces:** lo vences y sacas a una obrera en tu nave.
- **La pista:** en cada darkship encierran a un piloto, y una IA le controla la mente.
- **Ganas:** el Rayo en cadena.

| Momento | Qué pasa | Diálogo |
|---|---|---|
| Aterrizas en Abisal | Venciste al Vigía del Abismo. De la fábrica de darkships sale una obrera a la que obligaban a trabajar. Sube a tu nave. | Obrera: “En cada darkship encierran a un piloto. Una IA le controla la mente y lo obliga a volar.” |
| Una darkship despega delante de ti | La cámara la sigue unos segundos. Lleva el cartel “Nave de Rhea”. | Obrera: “¡No dispares! En esa darkship está Rhea.” |
| Entras a la estación | La darkship con Rhea adentro se fue hacia el sistema Lyra. La obrera sabe cómo detenerla. | Obrera: “Con un pulso EMP puedes apagar esa nave sin lastimar a Rhea.” |

**Termina Nyx:** ya sabes dónde está Rhea y por qué no puedes destruir esa nave. Se abre Lyra.

**Opcional:** Nidaria (Madre del Nido, Nube tóxica).

## Lyra

La primera vez que llegas, por radio:

> Estación: “Hay un agujero negro en una esquina del mapa. Atrae a las naves: no te acerques demasiado.”
>
> Estación: “De ahí salen blobs. Saltan de un lugar a otro y dejan los mejores artefactos.”

Llegas para rescatar a Rhea. Son dos planetas, y al terminar el segundo aparece su nave.

### 1. Coralia

- **El malo:** la Farera Coral usa su faro para transmitir la señal de la IA a las darkships del sistema.
- **Qué haces:** la vences y apagas el faro. La IA pierde fuerza en Lyra.
- **La pista:** la nave de Rhea pasa por Sonara todas las noches.
- **Ganas:** las Astillas.

| Momento | Qué pasa | Diálogo |
|---|---|---|
| Aterrizas en Coralia | Venciste a la Farera Coral. Entras al faro y encuentras a su ayudante. | Ayudante del faro: “La señal que controla a las darkships sale de este faro. Ayúdame a apagarlo.” |
| Apagar el faro | Le preguntas por Rhea. | Ayudante del faro: “Listo. Ahora a las darkships les llega una señal mucho más débil.”<br>Ayudante del faro: “La nave de Rhea pasa por Sonara todas las noches. Espérala ahí.” |

### 2. Sonara

- **El malo:** el Eco Mayor protege la base donde recargan energía las darkships.
- **Qué haces:** lo vences y destruyes los cargadores antes de que llegue la nave de Rhea.
- **La pista:** Rhea está por llegar, con poca energía.
- **Ganas:** el Prisma.

| Momento | Qué pasa | Diálogo |
|---|---|---|
| Aterrizas en Sonara | Venciste al Eco Mayor. En este planeta recargan energía las darkships. Liberas a un técnico al que obligaban a trabajar. | Técnico: “La nave de Rhea está por llegar a recargar. Si destruyes los cuatro cargadores, no va a aguantar mucho.” |
| Destruyes los cuatro cargadores | Tienes 90 segundos. | Técnico: “Quedan dos cargadores. ¡Rápido!” |
| Cae el último | Aparece la nave de Rhea. | Técnico: “Ese era el último cargador. Prepara el EMP.” |

### 3. El rescate de Rhea

Rhea llega a recargar, encuentra la base destruida y te ataca.

| Momento | Qué pasa | Diálogo |
|---|---|---|
| Aparece la darkship | Tienes que bajarle el escudo sin destruirla. | Técnico: “Ahí viene la nave de Rhea. Bájale el escudo y usa el EMP.”<br>IA: “Nave no autorizada.” |
| Le das con el EMP | Alcanza con uno. La IA se corta y la nave se apaga. | Rhea: “¿Quién está ahí? No puedo soltar los controles… Se apagó. Sácame de aquí.” |
| Rhea sube a tu nave | A bordo: Rhea. | Rhea: “Me traje los modelos de los drones que usan. Con esto puedes armar los tuyos.” |
| Entras a la estación | Rhea baja en la estación. Está libre. | Rhea: “La IA recibía las órdenes desde el sistema Vesper. Allá hay más pilotos encerrados, como estaba yo.” |

- **Ganas:** el Dron de combate.

**Termina Lyra:** Rhea está libre y te guía por radio. Se abre Vesper.

**Opcional:** Vitrea (Cartógrafo de Vidrio, Diapasón).

## Vesper

La primera vez que llegas, por radio:

> Rhea: “En Vesper hay dos agujeros negros unidos. Si entras por uno, sales por el otro.”

Llegas para encontrar a quien creó la IA y liberar a los demás pilotos. Rhea te guía por radio.

### 1. Del otro lado (Nimbra)

- **El malo:** la Doctora Nimbra creó la IA y la prueba con personas.
- **Qué haces:** buscas una señal que no figura en el mapa, cruzas los agujeros negros unidos y copias los archivos de un laboratorio escondido.
- **La pista:** quedan pilotos en Ocaso.
- **Ganas:** la Lanza de vacío.

| Momento | Qué pasa | Diálogo |
|---|---|---|
| Buscas la señal | No hay marca en el mapa. Un pitido y cinco puntos dicen si se oye más fuerte o más débil. | Rhea: “A la IA le mandaban las órdenes desde un laboratorio de Vesper. No figura en el mapa, pero su señal se oye. Búscala.” |
| La encuentras |  | Rhea: “La señal sale del agujero negro. El laboratorio tiene que estar del otro lado.” |
| Entras al agujero negro | Sales por el otro, en la otra punta del mapa. | Rhea: “Saliste por el otro agujero negro. La señal del laboratorio está mucho más cerca.” |
| Sigues la señal | Del otro lado se oye mucho más fuerte. | (sin diálogo) |
| La encuentras |  | Rhea: “Ese es el laboratorio. Quédate cerca y copia sus archivos.” |
| Copias los archivos | Te quedas 45 segundos cerca del laboratorio. Llegan dos oleadas. Si te alejas, la copia se detiene pero no se pierde. | Rhea: “El laboratorio pidió ayuda. No te alejes, que la copia se detiene.” |
| Termina la copia |  | Rhea: “Tengo los archivos. La IA la creó la Doctora Nimbra, y la prueba con personas. Está en el planeta Nimbra.” |
| Aterrizas en Nimbra | Venciste a la Doctora Nimbra. En una sala hay tres pilotos con cascos conectados a la IA: así aprendía a volar. Los desconectas y suben a tu nave. | Piloto: “¿Dónde estoy? Lo último que recuerdo es el campamento de Fungaria.” |
| A mitad de camino | Te persiguen enemigos. A bordo: 3 pilotos. | (sin diálogo) |
| Entras a la estación | Rhea recibe a los tres pilotos en la estación. | Piloto: “Quedan más pilotos en Ocaso. Un instructor los obliga a volar para que la IA los copie.” |

### 2. Sin que te vean (Ocaso)

- **El malo:** el Instructor Varo obliga a los pilotos a volar para que la IA los copie.
- **Qué haces:** entras a un hangar vigilado con reflectores y abres tres cerraduras sin que te vean.
- **La pista:** el que recibe los avances de la IA es el almirante Draxis, en Keth.
- **Ganas:** el Enjambre.

| Momento | Qué pasa | Diálogo |
|---|---|---|
| Llegas al hangar | Cinco reflectores giran alrededor. Medio segundo en la luz, o un disparo, y suena la alarma: llegan tres enemigos y después puedes volver a probar. | Rhea: “Los pilotos están en un hangar con tres cerraduras. No entres en la luz de los reflectores y no dispares, que te oyen.” |
| Abres la tercera cerradura | Los nueve pilotos se van solos. | Piloto: “¡Se abrió el hangar! Somos nueve y las naves tienen combustible. Nos vamos solos a la estación.” |
| Vas hacia Ocaso | Rhea te habla por radio. | Rhea: “Falta el Instructor Varo. Mientras siga en Ocaso, va a buscar otros pilotos.” |
| Aterrizas en Ocaso | Venciste al Instructor Varo. En su escritorio hay una carta: le mandaba los avances de la IA a un almirante que se llama Draxis. | Rhea: “A Draxis lo conozco: comanda la flota de los secuestradores, en el sistema Keth.” |
| Entras a la estación | Los nueve pilotos te esperan en la estación. | Piloto: “Con lo que nos copió, la IA ya vuela sola. No necesita encerrar a nadie más.” |

**Opcional:** Castra (Custodio de Castra, Lluvia ácida).

## Keth

La primera vez que llegas, por radio:

> Rhea: “El Tanker de Keth no pelea solo: cuando lo atacan, pide refuerzos.”
>
> Rhea: “También hay un agujero negro, en la esquina opuesta al refugio.”

Vas por el jefe de los secuestradores.

### 1. Seis segundos (Keth Menor)

- **El malo:** el Contramaestre Keth recibe a la gente secuestrada y la reparte.
- **Qué haces:** le compras el Camuflaje a Mora, una contrabandista, y entras invisible a la nave prisión donde está Teo, el aprendiz de Rhea.
- **La pista:** la IA recibe las órdenes por las antenas de Ankhara.
- **Ganas:** el Plasma y el Camuflaje.

| Momento | Qué pasa | Diálogo |
|---|---|---|
| Vas hacia Keth Menor | Rhea te habla por radio. | Rhea: “A todos los secuestrados los llevaron primero a Keth Menor.” |
| Aterrizas en Keth Menor | Venciste al Contramaestre Keth. En su registro figura Teo, el aprendiz de Rhea. Está en una nave prisión rodeada de sensores. | Rhea: “A Teo le enseñé a volar yo. En el refugio hay una contrabandista, Mora. Ella sabe cómo entrar a esa prisión.” |
| Entras al refugio | Mora arregla su nave en un rincón del refugio. Le preguntas cómo se entra a la nave prisión. | Mora: “Los sensores ven todo, menos lo que yo vendo. Con este camuflaje eres invisible seis segundos.”<br>Mora: “Hay dos anillos, y cada uno gasta el camuflaje entero. Cruza el primero, espera a que se recargue y cruza el otro. Si disparas, se corta.” |
| Comprar el Camuflaje |  | Mora: “Si Teo pregunta quién te lo vendió, no me conoces.” |
| Llegas a la nave prisión | La rodean dos anillos rojos de sensores. Se cruzan con el Camuflaje, y cada uno lo gasta entero. | Rhea: “Ahí está la nave prisión. Usa el Camuflaje antes de cada anillo rojo.” |
| Llegas al centro | Teo sube a tu nave. | Teo: “Soy Teo. Apagué los sensores desde adentro: ya puedes salir. ¿Rhea está bien?” |
| A mitad de camino | Te persiguen enemigos. A bordo: Teo. | Teo: “Nos siguen. Son los mismos que me secuestraron.” |
| Entras a la estación | Rhea estaba esperando a Teo en la estación. | Teo: “La IA recibe las órdenes por las antenas de Ankhara.” |

### 2. Las antenas (Ankhara)

- **El malo:** el Arquitecto cuida las antenas por donde la IA recibe las órdenes.
- **Qué haces:** lo vences y destruyes las antenas contra el reloj.
- **La pista:** falta Draxis.
- **Ganas:** el Lanzallamas.

| Momento | Qué pasa | Diálogo |
|---|---|---|
| Aterrizas en Ankhara | Venciste al Arquitecto. Alrededor del planeta están las cuatro antenas que le pasan las órdenes a la IA. | Rhea: “Destruye las cuatro antenas antes de que avisen a Draxis.” |
| Destruyes las cuatro antenas | Tienes 90 segundos. | Rhea: “Quedan dos antenas. ¡Rápido!” |
| Cae la última |  | Rhea: “Esa era la última antena. Vuelve a la estación.” |
| Entras a la estación | Rhea te espera en la estación. | Rhea: “Las antenas ya no transmiten: Draxis no puede darle más órdenes a la IA. Ahora falta él.” |

### 3. El que daba las órdenes (Draxis)

- **El malo:** el Almirante Draxis es el jefe de los secuestradores.
- **Qué haces:** lo vences y defiendes la nave de Bruno mientras sube la gente.
- **La pista:** Draxis le vendió otra copia de la IA al Dominio, uno de los ejércitos de Vharok.
- **Ganas:** la Carga nuclear.

| Momento | Qué pasa | Diálogo |
|---|---|---|
| Aterrizas en Draxis | Venciste al almirante Draxis, el jefe de los secuestradores. En sus celdas hay 43 personas. Bruno, el piloto de tu primera escolta, vino a buscarlas con la nave VIP. | Bruno: “Son 43. Dame un minuto para que suban todos.” |
| Defiendes la nave VIP | Tarda 60 segundos en despegar. A bordo: 43 personas. | Bruno: “Ya están subiendo. ¡Cúbrenos!” |
| A mitad de camino | Llegan más enemigos. | Bruno: “Faltan pocos. ¡Que no le den a la nave!” |
| La nave VIP despega | Va sola hasta la estación. | Bruno: “Estamos todos. Nos vemos en la estación.” |
| Entras a la estación | Las 43 personas bajan en la estación. Draxis también viene en la nave, esposado, y Rhea le pregunta por la IA. | Draxis: “Sin las antenas no puedo mandarle nada. Pero hay otra copia de la IA: se la vendí al Dominio, un ejército de Vharok.”<br>Rhea: “En Vharok hay una guerra. Si la IA maneja uno de los dos ejércitos, esa guerra no termina nunca.” |

**Opcional:** Obelia (Portadora del Faro, Cañón de riel).

## Vharok

La primera vez que llegas, por radio:

> Rhea: “El agujero negro de Vharok tiene marea: cuando brilla más fuerte, atrae el doble. Aléjate antes.”
>
> Rhea: “Al norte hay un refugio, y el Tanker de guerra no se aleja de ahí.”

Dos ejércitos en guerra. Al principio los Sarn parecen los monstruos. En realidad defienden su casa: el Dominio ya no tiene soldados, lo maneja la IA.

### 1. Nadie a bordo (Voltaria)

- **El malo:** el Heraldo Ion, una máquina que defiende una base sin soldados.
- **Qué haces:** remolcas una nave rota del Dominio hasta el refugio. Adentro no hay nadie: solo una cría Sarn enjaulada.
- **La pista:** el Dominio se lleva a las crías de los Sarn.
- **Ganas:** la Centella.

| Momento | Qué pasa | Diálogo |
|---|---|---|
| Vas hacia Voltaria | Rhea te habla por radio. | Rhea: “El Dominio tiene una base en Voltaria. El Heraldo Ion la defiende: es una máquina, y el ácido les hace más daño.” |
| Aterrizas en Voltaria | Venciste al Heraldo Ion. En la base no hay ni un soldado, y las órdenes suenan igual por los altavoces. Cerca del planeta flota una nave rota del Dominio. | Rhea: “Mora está en el refugio de Vharok y puede abrir esa nave. Remólcala hasta ahí.” |
| Enganchas la nave rota | La nave va más pesada y sin crucero. El cable se corta si le pegan mucho o si te alejas: se vuelve a enganchar al acercarse. | Rhea: “Acércate a la nave rota para engancharla. Con ese peso vas a ir más lento.” |
| En el camino | Te persiguen dos oleadas del Dominio. | Rhea: “El Dominio quiere recuperar su nave. Si le pegan mucho, se corta el cable.” |
| Entras al refugio | Mora corta la puerta de la nave del Dominio. La cabina está vacía: la volaba la IA. En la bodega hay una jaula, y adentro, una cría Sarn. | Mora: “Los Sarn son esos bichos que atacan a todo el mundo. A esta la sacaron de su nido, en Marjal.”<br>Rhea: “Si el Dominio se lleva a sus crías, ya sé por qué atacan.” |
| Subir la cría a tu nave |  | Mora: “Mientras la lleves, los Sarn no te van a disparar. El Dominio sí.” |

### 2. La cría (Marjal)

- **El malo:** no hace falta vencer a nadie. El Rastrero Sarn sigue siendo un jefe opcional: deja el Mortero biliar.
- **Qué haces:** llevas la cría a su nido. Mientras la lleves, los Sarn no te atacan y te cubren; el Dominio te persigue.
- **La pista:** las órdenes del Dominio salen de Trono Ion.
- **Ganas:** un artefacto.

| Momento | Qué pasa | Diálogo |
|---|---|---|
| Sales hacia Marjal | A bordo: una cría Sarn. Te persiguen tres oleadas del Dominio. | Rhea: “Lleva la cría a Marjal. No les dispares a los Sarn: se van a defender.” |
| Cerca del nido | Cinco naves Sarn salen a cubrirte. | Rhea: “Esas naves Sarn no te atacan. Te están cubriendo.” |
| Aterrizas en Marjal | Aterrizas entre los nidos y ningún Sarn te ataca. La cría baja de un salto y corre con los suyos. Todo alrededor está lleno de cráteres. | Rhea: “Esos cráteres los hizo el Dominio. La IA quiere los planetas de los Sarn, y ellos defienden su casa.”<br>Rhea: “Nosotros también creíamos que los malos eran ellos.” |
| Entras a la estación | En la estación, Rhea sigue las órdenes del Dominio hasta el lugar de donde salen. | Rhea: “Salen todas de Trono Ion. Ahí está el Arconte, el que comanda el Dominio.” |

### 3. La armadura (Trono Ion)

- **El malo:** el Arconte Ion, una armadura vacía que mueve la IA.
- **Qué haces:** lo vences y encuentras presos a los 26 oficiales del Dominio.
- **La pista:** la IA se fue hacia Matriz Sarn.
- **Ganas:** el Juicio Ion.

| Momento | Qué pasa | Diálogo |
|---|---|---|
| Aterrizas en Trono Ion | Venciste al Arconte Ion. Abres su armadura y adentro no hay nadie: la movía la IA. En las celdas hay 26 oficiales del Dominio. | Oficial: “Primero le dimos a la IA una nave. Después, la flota. Cuando quisimos apagarla, nos encerró.”<br>Oficial: “La IA ya no está aquí. Se fue hacia Matriz Sarn, el nido más grande.” |
| Entras a la estación | Le cuentas a Rhea lo que encontraste en Trono Ion. | Rhea: “Le aviso a Bruno para que busque a los 26 oficiales.”<br>Rhea: “La IA les hizo creer a los Sarn que vas a atacar Matriz Sarn. La Reina te está esperando.” |

### 4. La Reina (Matriz Sarn)

- **El malo:** la Reina Sarn, engañada por la IA.
- **Qué haces:** peleas con ella hasta que se cansa, y la cría que salvaste la convence.
- **La pista:** la señal de la IA viene del agujero negro.
- **Ganas:** el Corazón de Sarn.

| Momento | Qué pasa | Diálogo |
|---|---|---|
| Vas hacia Matriz Sarn | Rhea te habla por radio. | Rhea: “La Reina Sarn cree que eres del Dominio. No va a parar hasta que se canse.” |
| Aterrizas en Matriz Sarn | La Reina Sarn ya no puede pelear. La cría que salvaste corre hasta tu nave y se queda al lado. La Reina la mira, y las naves Sarn dejan de apuntarte. | Rhea: “La Reina ya sabe quién eres. Y yo encontré a la IA: su señal viene del agujero negro.” |

### 5. La última darkship (Matriz Sarn)

- **El malo:** la IA, en una darkship tres veces más grande que el Arconte.
- **Qué haces:** le rompes las cuatro partes y después el casco, con Rhea y los Sarn peleando a tu lado.
- **La pista:** falta una escolta.
- **Ganas:** tres artefactos de los mejores.

| Momento | Qué pasa | Diálogo |
|---|---|---|
| Te acercas al agujero negro | Sale la última darkship. No se parece a las otras: es un erizo de púas negras, la forma de las naves que vuela la IA. La cámara va hasta ella. | IA: “Nave no autorizada.”<br>Rhea: “Es la última darkship. La vuela la IA y no lleva a nadie adentro: a esta la puedes destruir.”<br>Rhea: “Le cuesta girar: rodéala. Y mira a los costados: los Sarn vinieron con nosotros.” |
| Rompes las cuatro partes | Cada parte que cae le saca un ataque y le deja otro: púas izquierdas (mortero por espiral), púas derechas (tormenta por red), antena (refuerzos por barrido de rayos) y motor (embestida por salto). | Rhea: “Se quedó sin partes. ¡Dispárale al casco!” |
| Destruyes el casco | Se apaga de a poco y explota. | Rhea: “La señal de la IA se cortó. Se terminó.” |
| Entras a la estación | Las naves del Dominio se detuvieron todas al mismo tiempo. Los Sarn volvieron a sus nidos. Quedan patrullas sueltas, pero la guerra terminó. | Rhea: “Falta una escolta. Bruno está en Trono Ion con los 26 oficiales. Esta vez voy yo también.” |

### 6. Todos de vuelta (Trono Ion)

- **El malo:** nadie. Son naves del Dominio que quedaron sueltas.
- **Qué haces:** escoltas a Bruno, como en el tutorial, con Rhea volando al lado.

| Momento | Qué pasa | Diálogo |
|---|---|---|
| Sales con Bruno | A bordo: 26 oficiales. Rhea vuela del otro lado de la nave VIP. | Bruno: “Aquí Bruno. Llevo 26 pasajeros. ¿Me escoltan hasta la estación?”<br>Rhea: “Quédate al lado de la nave VIP. Yo voy del otro lado.” |
| A mitad de camino | Los enemigos atacan la nave VIP. | Rhea: “A esas naves del Dominio nadie las apagó. ¡Van contra Bruno!” |
| Entras a la estación | La nave de Bruno, la de Rhea y la tuya entran juntas a la estación. | Bruno: “Llegamos todos. Esta vez, Rhea también.” |

**Opcionales:** Marjal (Rastrero Sarn, Mortero biliar), Galvan (Carcelera Galvan, Repetidor iónico) y Bilis (Nodriza Bilis, Sierra biliar).

### Final

> En la estación no queda lugar. Están los doce mineros, la mecánica, los pilotos, los oficiales y las familias que salieron con Bruno. Teo les cuenta a todos cómo apagó los sensores.
>
> Rhea tacha el último nombre de la bitácora y te la devuelve.
>
> Rhea: “Quédatela. La próxima escolta la llevas tú.”

## Volver a jugar un capítulo

En el Diario, cada capítulo desde Vesper tiene el botón Volver a jugar. Al terminarlo, o con Dejar este capítulo, se sigue donde uno estaba. La recompensa se da una sola vez.

Los pasos que no son de siempre (señal, agujero, archivos, reflectores, sensores, remolque, cría y final) están en `quantumfrontier/assets/missions.js`.
