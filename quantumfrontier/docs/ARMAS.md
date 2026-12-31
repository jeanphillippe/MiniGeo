# Armas de Quantum Frontier y cómo conseguirlas

Hay 37 armas. Se llevan hasta 5 equipadas a la vez, y se cambian en **Equipo**, sección **Armas**, o en pleno vuelo.

## Cambiar de arma en vuelo

- Se mantiene apretada un arma de la barra y se abren todas las demás. Se elige una tocándola, o deslizando el dedo hasta ella sin levantarlo. En computadora, se mantiene apretada la tecla del 1 al 5, o el mouse.
- La nueva ocupa ese lugar y tarda un segundo en quedar lista. Las que estaban recargando siguen recargando aunque se las saque.
- Sirve también en combate. Jugando solo, el juego espera mientras se elige. En una sala, no.
- La esquina doblada en las armas de la barra avisa que hay más para elegir.
- Los artefactos siguen sin poder cambiarse en combate.
- Las medidas están en `SWAP`, en `quantumfrontier/assets/controls.js`.

## Cómo se consiguen

1. **De inicio.** Cada nave empieza con el Blaster y un arma propia.
2. **Venciendo jefes.** El jefe de cada planeta aparece al derribar a toda su guardia. La primera vez deja su arma. Si ya la tienes, da 200 de chatarra.
3. **En la armería de la estación.** Cada sistema vende las suyas.
4. **En las tiendas de los planetas.** Todas venden lo mismo: Dispersor, Escopeta, Minas, Láser, Pulso EMP, Misil guiado y Rayo tractor. Hay tienda en Helion IV, Aridus, Tempest Major, Micelia, Abisal, Keth Menor, Draxis, Coralia, Vitrea, Nimbra, Ocaso, Voltaria, Marjal, Trono Ion y Matriz Sarn. Para aterrizar hay que limpiar el planeta.
5. **Con la historia.** Rhea te da el Dron de combate cuando la rescatas. El Pulso EMP hace falta para ese rescate: si no lo llevas puesto, se equipa solo. En Keth, la contrabandista Mora te vende el Camuflaje (hasta ◆ 700, o lo que tengas), que hace falta para entrar a la nave prisión.
6. **En cápsulas selladas.** Las sueltan las guardias (2,5%) y los jefes que ya venciste (40%). Traen un arma de la armería del sistema donde cayeron. Si ya las tienes todas, traen un artefacto de tres líneas o más.

## Cómo leer las tablas

- **◆** es el precio en chatarra.
- **Daño:** por disparo, sin mejoras. “× 3” son tres proyectiles. “+ 14 en 3 s” es daño continuo, que se suma con cada impacto.
- **Cadencia base:** con la nave recién empezada.
- **Cadencia tope:** el límite del juego. Se llega con el taller al máximo, 250% de cadencia entre nave y artefactos, y las cualidades Frenesí y Última Carta activas a la vez. En las armas de recarga lenta (desde 1,4 s) cuenta también el tope de recarga de armas pesadas. Eco suma un 30% más de disparos por encima.
- **Energía:** por disparo. La batería recupera 15 por segundo sin mejoras, así que una cadencia alta necesita recarga de energía.

## Qué hace distinta a cada una

La nave dispara hacia donde se mueve. Por eso las que buscan solas al enemigo (Esporas, Prisma, Rayo en cadena, Enjambre) rendían mucho más que casi todas las otras: mientras se esquiva, un tiro derecho casi nunca pega. Prisma, Esporas, Rayo en cadena y el Pulso EMP quedaron con los mismos números, y las demás subieron:

- **Ayuda para apuntar:** las que salen derecho se corrigen solas hacia la nave que esté más o menos adelante, hasta 24 grados para cada lado (`AIM_HELP`), y se adelantan a la que se mueve. Lo que está atrás o al costado no se corrige. En la cabina sigue la corrección chica de antes, porque ahí se apunta.
- **Nube tóxica y Lluvia ácida:** salen disparadas hacia adelante, se abren donde chocan o donde terminan, y van despacio hacia el enemigo más cercano. Duran 6 segundos.
- **Nube tóxica:** mientras el veneno trabaja devuelve casco: 2,5% por segundo por la primera nave envenenada y 1% más por cada otra, hasta 6%. Con el casco lleno, va al escudo.
- **Láser:** cada golpe seguido a la misma nave pega un 10% más, hasta el doble.
- **Minas:** van solas hacia el enemigo que pasa a menos de 30.
- **Rayo tractor:** mientras sostiene a alguien recarga un 5% del escudo por segundo.
- **Dron de combate:** dura 40 segundos y puede haber cuatro a la vez. Con cuatro, uno nuevo reemplaza al que le queda menos.
- **Camuflaje:** lo que se dispara al salir de invisible pega el doble, durante un segundo y medio.
- **Teletransporte:** recupera un 20% del escudo. **Nanobots:** reparan el 30% en vez del 18%.

Daño por segundo medido en el juego con un piloto automático que esquiva en ocho direcciones, a nivel 30 y con parte del taller. El grupo son cinco naves alrededor. No cuenta la clase del enemigo.

| Arma | Grupo, antes | Grupo, ahora | Jefe, antes | Jefe, ahora |
|---|---|---|---|---|
| Corazón de Sarn | 645 | 621 | 396 | 388 |
| Juicio Ion | 231 | 487 | 126 | 362 |
| Centella | 324 | 517 | 150 | 238 |
| Misiles racimo | 154 | 355 | 146 | 342 |
| Lluvia ácida | 281 | 531 | 60 | 164 |
| Enjambre | 345 | 394 | 226 | 283 |
| Diapasón | 255 | 523 | 87 | 146 |
| Repetidor iónico | 51 | 383 | 73 | 280 |
| Carga nuclear | 176 | 381 | 37 | 218 |
| Sierra biliar | 104 | 349 | 76 | 240 |
| Esporas | 282 | 287 | 262 | 260 |
| Cañón de riel | 32 | 300 | 27 | 213 |
| Dron de combate | 178 | 232 | 205 | 260 |
| Prisma | 259 | 262 | 223 | 224 |
| Mortero biliar | 82 | 250 | 89 | 220 |
| Lanzallamas | 61 | 284 | 39 | 171 |
| Lanza de vacío | 36 | 277 | 59 | 174 |
| Minas | 117 | 218 | 46 | 165 |
| Plasma | 19 | 230 | 34 | 144 |
| Astillas | 35 | 201 | 49 | 162 |
| Bomba adhesiva | 46 | 219 | 36 | 128 |
| Misil guiado | 106 | 174 | 105 | 168 |
| Rociador ácido | 58 | 204 | 64 | 137 |
| Nova | 79 | 234 | 33 | 80 |
| Nube tóxica | 68 | 201 | 10 | 92 |
| Rayo en cadena | 192 | 187 | 87 | 87 |
| Láser | 22 | 150 | 31 | 123 |
| Ametralladora | 22 | 152 | 40 | 112 |
| Escopeta | 25 | 121 | 34 | 118 |
| Rayo tractor | 33 | 120 | 19 | 98 |
| Blaster | 26 | 122 | 38 | 90 |
| Dispersor | 28 | 93 | 41 | 92 |
| Búmeran | 23 | 103 | 41 | 80 |

## Cinéticas

Hace 50% más contra naves de clase **Ligera** y 30% menos contra clase **Escudada**.

| Arma | Qué hace | Daño | Cadencia base | Cadencia tope | Energía | Cómo conseguirla |
|---|---|---|---|---|---|---|
| **Blaster** | Disparo simple, casi no gasta energía | 12 | 6,7/s | 60/s | 1,6 | La llevan todas las naves desde el inicio |
| **Dispersor** | Tres disparos en abanico | 15 × 3 | 3,8/s | 20/s | 5 | Inicial de Caza. Tiendas de planetas, ◆ 350. Jefe Capataz Oxidado, en Asteria Prime (Helios, peligro 1) |
| **Escopeta** | Siete disparos, mejor de cerca | 17 × 7 | 2,3/s | 15/s | 10 | Inicial de Pesado. Tiendas de planetas, ◆ 350. Jefe Comandante Mercenario, en Helion IV (Helios, peligro 3) |
| **Misil guiado** | Persigue al enemigo más cercano y explota. Área 5 | 46 | 1,9/s | 12/s | 10 | Inicial de Interceptor. Tiendas de planetas, ◆ 350. Jefe Cazador de las Dunas, en Aridus (Helios, peligro 12) |
| **Cañón de riel** | Un tiro instantáneo que atraviesa todo | 300 | cada 1 s | 6/s | 18 | Jefe Portadora del Faro, en Obelia (Keth, peligro 52) |
| **Misiles racimo** | Cinco misiles guiados con explosión. Área 6 | 34 × 5 | cada 1,1 s | 5,5/s | 18 | Armería de Keth, ◆ 1.200, o cápsula sellada de ahí |
| **Bomba adhesiva** | Se pega al enemigo y explota. Área 14 | 170 | 1/s | 6/s | 15 | Armería de Nyx, ◆ 700, o cápsula sellada de ahí |
| **Ametralladora** | Cadencia muy alta, poco daño por bala | 9 | 15/s | 60/s | 0,9 | Armería de Helios y Keth, ◆ 300, o cápsula sellada de ahí |
| **Búmeran** | Atraviesa, vuelve y golpea dos veces | 34 | 1,6/s | 10/s | 6 | Armería de Helios y Lyra, ◆ 300, o cápsula sellada de ahí |
| **Astillas** | Cuatro agujas de cristal que atraviesan naves | 20 × 4 | 3,5/s | 20/s | 6 | Jefe Farera Coral, en Coralia (Lyra, peligro 24) |
| **Diapasón** | Onda de choque amplia alrededor de la nave. Área 32 | 140 | cada 1,8 s | 7,5/s | 22 | Jefe Cartógrafo de Vidrio, en Vitrea (Lyra, peligro 37) |

## De energía

Hace 50% más contra naves de clase **Escudada** y 30% menos contra clase **Blindada**.

| Arma | Qué hace | Daño | Cadencia base | Cadencia tope | Energía | Cómo conseguirla |
|---|---|---|---|---|---|---|
| **Minas** | Van solas hacia el enemigo que se acerca y explotan. Área 13 | 70 | 1,5/s | 10/s | 12 | Inicial de Doradito. Tiendas de planetas, ◆ 350. Jefe Guardián de la Forja, en Pyrrhos (Helios, peligro 10) |
| **Láser** | Rayo continuo: cuanto más lo mantienes sobre una nave, más daño le hace | 26 | 6/s | 30/s | 3 | Inicial de Diamante. Tiendas de planetas, ◆ 350. Jefe Señor de la Tormenta, en Tempest Major (Helios, peligro 16) |
| **Rayo tractor** | Atrae y daña lo que tienes enfrente, y te recarga el escudo | 4 | continuo | continuo | 0,3 | Inicial de Pionera. Tiendas de planetas, ◆ 350 |
| **Lanzallamas** | Quema a todos los que toca | 7 + 30 en 3 s | 20/s | 60/s | 1 | Jefe Arquitecto, en Ankhara (Keth, peligro 49) |
| **Nova** | Onda que golpea a todos alrededor. Área 27 | 65 | cada 1,4 s | 8,6/s | 18 | Armería de Helios, ◆ 450, o cápsula sellada de ahí |
| **Rayo en cadena** | Salta entre cuatro enemigos | 24 | 2,7/s | 15/s | 9 | Jefe Vigía del Abismo, en Abisal (Nyx, peligro 19) |
| **Plasma** | Proyectil lento que explota y quema. Área 15 | 130 + 90 en 3 s | 1,5/s | 10/s | 14 | Jefe Contramaestre Keth, en Keth Menor (Keth, peligro 44) |
| **Carga nuclear** | Explosión enorme; tarda en recargar. Área 32 | 1100 + 300 en 3 s | cada 6,7 s | 1,8/s | 55 | Jefe Almirante Draxis, en Draxis (Keth, peligro 56) |
| **Prisma** | Tres rayos que doblan hacia el blanco y queman | 24 × 3 + 14 × 3 en 3 s | 1,8/s | 12/s | 13 | Jefe Eco Mayor, en Sonara (Lyra, peligro 29) |
| **Centella** | Un rayo que salta entre nueve enemigos | 95 | 2,5/s | 15/s | 13 | Jefe Heraldo Ion, en Voltaria (Vharok, peligro 62) |
| **Repetidor iónico** | Ráfaga continua de energía | 26 + 9 en 3 s | 15/s | 60/s | 1,2 | Jefe Carcelera Galvan, en Galvan (Vharok, peligro 80) |
| **Juicio Ion** | Un haz ancho que cruza toda la pantalla | 640 + 260 en 3 s | cada 1,6 s | 7,5/s | 36 | Jefe Arconte Ion, en Trono Ion (Vharok, peligro 78) |

## Corrosivas

Hace 50% más contra naves de clase **Blindada** y 30% menos contra clase **Ligera**.

| Arma | Qué hace | Daño | Cadencia base | Cadencia tope | Energía | Cómo conseguirla |
|---|---|---|---|---|---|---|
| **Rociador ácido** | Corto alcance; el ácido se acumula | 2 + 24 en 3 s | 15/s | 60/s | 1,1 | Jefe Coloso de Ocre, en Fungaria (Nyx, peligro 14) |
| **Esporas** | Buscan al enemigo y lo envenenan | 6 × 3 + 45 × 3 en 3 s | 1,3/s | 8,6/s | 15 | Jefe Tejedora de Esporas, en Micelia (Nyx, peligro 10) |
| **Nube tóxica** | Se dispara hacia adelante y se abre en una nube. Lo que envenena te devuelve casco. Área 16 | 10 + 38 en 3 s | cada 2,5 s | 5/s | 30 | Jefe Madre del Nido, en Nidaria (Nyx, peligro 23) |
| **Lluvia ácida** | Se dispara hacia adelante y se abre en una nube enorme que disuelve lo que toca. Área 25 | 12 + 36 en 3 s | cada 2,8 s | 4,6/s | 28 | Jefe Custodio de Castra, en Castra (Vesper, peligro 37) |
| **Lanza de vacío** | Atraviesa todo y deja ácido en cada nave | 170 + 190 en 3 s | 1/s | 6,7/s | 24 | Jefe Doctora Nimbra, en Nimbra (Vesper, peligro 34) |
| **Enjambre** | Ocho larvas que buscan al enemigo | 12 × 8 + 26 × 8 en 3 s | cada 1 s | 6/s | 22 | Jefe Instructor Varo, en Ocaso (Vesper, peligro 40) |
| **Mortero biliar** | Tres bombas de ácido en abanico. Área 13 | 100 × 3 + 90 × 3 en 3 s | 1,1/s | 6,7/s | 22 | Jefe Rastrero Sarn, en Marjal (Vharok, peligro 68) |
| **Sierra biliar** | Va, vuelve y corta dos veces con ácido | 85 + 80 en 3 s | 1,7/s | 10/s | 12 | Jefe Nodriza Bilis, en Bilis (Vharok, peligro 80) |
| **Corazón de Sarn** | Persigue, explota y disuelve todo alrededor. Área 22 | 150 + 320 en 3 s | cada 1,3 s | 4,6/s | 36 | Jefe Reina Sarn, en Matriz Sarn (Vharok, peligro 100) |

## De utilidad

No hacen daño directo. El dron dispara por su cuenta.

| Arma | Qué hace | Daño | Cadencia base | Cadencia tope | Energía | Cómo conseguirla |
|---|---|---|---|---|---|---|
| **Pulso EMP** | Paraliza y corta los ataques de los jefes | no hace | cada 6 s | 2,1/s | 40 | Inicial de Explorador. Tiendas de planetas, ◆ 350. Jefe Centinela de Hielo, en Glacialis (Helios, peligro 6) |
| **Dron de combate** | Un dron pelea a tu lado 40 segundos. Hasta cuatro a la vez | 32 por bala del dron | cada 7 s | 1,8/s | 45 | Te la da Rhea al rescatarla, en Lyra |
| **Teletransporte** | Salta hacia adelante al instante y recupera un 20% del escudo | no hace | cada 2,5 s | 4,6/s | 22 | Armería de Helios y Lyra, ◆ 350, o cápsula sellada de ahí |
| **Nanobots** | Repara el 30% del casco, y a tus aliados | no hace | cada 7 s | 1,8/s | 45 | Armería de Nyx, Vesper y Vharok, ◆ 600, o cápsula sellada de ahí |
| **Camuflaje** | Invisible 6 segundos o hasta disparar. Lo primero que dispares pega el doble | no hace | cada 15 s | cada 1,2 s | 45 | Armería de Nyx, Vesper y Vharok, ◆ 700, o cápsula sellada de ahí |

## Dónde buscar en cada sistema

### Helios

Peligro 1 a 16, abierto desde el inicio.

- **Solo aquí:** Nova.
- **Armería:** Ametralladora (◆ 300), Búmeran (◆ 300), Teletransporte (◆ 350) y Nova (◆ 450).

| Planeta | Peligro | Jefe | Clase, y a qué es débil | Arma que deja |
|---|---|---|---|---|
| Asteria Prime | 1 | Capataz Oxidado | Blindada, corrosivo | Dispersor |
| Helion IV | 3 | Comandante Mercenario | Escudada, energía | Escopeta |
| Glacialis | 6 | Centinela de Hielo | Ligera, cinético | Pulso EMP |
| Pyrrhos | 10 | Guardián de la Forja | Blindada, corrosivo | Minas |
| Aridus | 12 | Cazador de las Dunas | Ligera, cinético | Misil guiado |
| Tempest Major | 16 | Señor de la Tormenta | Escudada, energía | Láser |

### Nyx

Peligro 10 a 23, se abre al terminar la historia de Helios.

- **Solo aquí:** Esporas, Rociador ácido, Nube tóxica, Rayo en cadena y Bomba adhesiva.
- **Armería:** Bomba adhesiva (◆ 700), Nanobots (◆ 600) y Camuflaje (◆ 700).

| Planeta | Peligro | Jefe | Clase, y a qué es débil | Arma que deja |
|---|---|---|---|---|
| Micelia | 10 | Tejedora de Esporas | Ligera, cinético | Esporas |
| Fungaria | 14 | Coloso de Ocre | Blindada, corrosivo | Rociador ácido |
| Nidaria | 23 | Madre del Nido | Ligera, cinético | Nube tóxica |
| Abisal | 19 | Vigía del Abismo | Escudada, energía | Rayo en cadena |

### Lyra

Peligro 24 a 37, se abre al terminar la historia de Nyx.

- **Solo aquí:** Astillas, Prisma, Diapasón y Dron de combate.
- **Armería:** Búmeran (◆ 300) y Teletransporte (◆ 350).

| Planeta | Peligro | Jefe | Clase, y a qué es débil | Arma que deja |
|---|---|---|---|---|
| Coralia | 24 | Farera Coral | Ligera, cinético | Astillas |
| Sonara | 29 | Eco Mayor | Escudada, energía | Prisma |
| Vitrea | 37 | Cartógrafo de Vidrio | Escudada, energía | Diapasón |

### Vesper

Peligro 34 a 40, se abre al terminar la historia de Lyra.

- **Solo aquí:** Lluvia ácida, Lanza de vacío y Enjambre.
- **Armería:** Nanobots (◆ 600) y Camuflaje (◆ 700).

| Planeta | Peligro | Jefe | Clase, y a qué es débil | Arma que deja |
|---|---|---|---|---|
| Castra | 37 | Custodio de Castra | Blindada, corrosivo | Lluvia ácida |
| Nimbra | 34 | Doctora Nimbra | Escudada, energía | Lanza de vacío |
| Ocaso | 40 | Instructor Varo | Ligera, cinético | Enjambre |

### Keth

Peligro 44 a 56, se abre al terminar la historia de Vesper.

- **Solo aquí:** Plasma, Cañón de riel, Lanzallamas, Carga nuclear y Misiles racimo.
- **Armería:** Misiles racimo (◆ 1.200) y Ametralladora (◆ 300).

| Planeta | Peligro | Jefe | Clase, y a qué es débil | Arma que deja |
|---|---|---|---|---|
| Keth Menor | 44 | Contramaestre Keth | Escudada, energía | Plasma |
| Obelia | 52 | Portadora del Faro | Escudada, energía | Cañón de riel |
| Ankhara | 49 | Arquitecto | Blindada, corrosivo | Lanzallamas |
| Draxis | 56 | Almirante Draxis | Blindada, corrosivo | Carga nuclear |

### Vharok

Peligro 62 a 100, se abre al terminar la historia de Keth.

- Todas las naves del Dominio Ion, jefes incluidos, son débiles a corrosión. Todas las del Enjambre Sarn, a energía. El arma que deja un bando sirve contra el otro.
- **Solo aquí:** Centella, Mortero biliar, Repetidor iónico, Sierra biliar, Juicio Ion y Corazón de Sarn.
- **Armería:** Nanobots (◆ 600) y Camuflaje (◆ 700).

| Planeta | Peligro | Jefe | Clase, y a qué es débil | Arma que deja |
|---|---|---|---|---|
| Voltaria | 62 | Heraldo Ion | Blindada, corrosivo | Centella |
| Marjal | 68 | Rastrero Sarn | Escudada, energía | Mortero biliar |
| Galvan | 80 | Carcelera Galvan | Blindada, corrosivo | Repetidor iónico |
| Bilis | 80 | Nodriza Bilis | Escudada, energía | Sierra biliar |
| Trono Ion | 78 | Arconte Ion | Blindada, corrosivo | Juicio Ion |
| Matriz Sarn | 100 | Reina Sarn | Escudada, energía | Corazón de Sarn |
