/*
 * Las reglas que trae protoframe. Una ficha elige cuáles usa en systems: [...]. El orden importa: se ejecutan así.
 *   pilot      cada jugador maneja una pieza (moverse, apuntar, volver después de caer)
 *   orders     las piezas obedecen: ir, atacar, seguir, quedarse
 *   combat     armas, proyectiles, explosiones
 *   crash      las piezas manejadas se golpean al chocar
 *   economy    sacar recursos y llevarlos al depósito
 *   building   levantar edificios, fabricar piezas, investigar mejoras
 *   waves      oleadas de enemigos
 *   pickups    objetos que se levantan del piso
 *   growth     experiencia y mejoras a elegir
 *   rivals     jugadores automáticos
 *   goal       cuándo termina y quién gana
 */
import { pilot } from './pilot.js';
import { orders } from './orders.js';
import { combat } from './combat.js';
import { crash } from './crash.js';
import { building, economy } from './economy.js';
import { growth, pickups, waves } from './waves.js';
import { rivals } from './rivals.js';
import { goal } from './goal.js';

export const SYSTEMS = { pilot, orders, combat, crash, economy, building, waves, pickups, growth, rivals, goal };
