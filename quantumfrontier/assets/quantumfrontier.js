/*
 * Quantum Frontier
 * Índice: CONFIG y WEAPONS (balance) · ShipFactory · PlanetFactory · fondos · NetClient (cooperativo) ·
 * MinimapManager · AudioManager · EventLogger · Enemy · Progress (guardado, naves, mejoras y misiones) ·
 * PlanetMenu (taller, tienda) · SpaceShooter (juego)
 * Planetas, enemigos y jefes están en world.js, que también usa el servidor.
 * La lógica corre a 60 pasos por segundo fijos: todas las duraciones "en pasos" son 1/60 s.
 */
const CONFIG = {
  net: {
    url: '', // wss://... del Worker. Vacío = modo solo, no se conecta a nada
    room: 'lobby', // sala por defecto, se puede cambiar con ?room=nombre
    sendEvery: 6, // pasos entre envíos (6 = 10 mensajes por segundo como máximo)
    delay: 150 // ms de retraso al dibujar otras naves, para interpolar
  },
  maxAllies: 6,
  player: {
    acc: 0.1,
    maxSpeed: 0.8,
    friction: 0.92
  },
  space: {
    starCount: 3000,
    rotSpeed: 0.0001,
    size: 900
  },
  bullet: {
    speed: 2,
    life: 80,
    damage: 10,
    enemySpeed: 1.5
  },
  weapons: {
    laser: {
      damage: 20,
      width: 10,
      maxDist: 100
    }
  },
  artifacts: {
    scrap: {
      color: 0xffb142
    },
    speed: {
      color: 0x00ff00,
      effect: 'speed',
      mult: 1.5,
      duration: 30000
    },
    damage: {
      color: 0xff0000,
      effect: 'damage',
      mult: 2,
      duration: 30000
    },
    health: {
      color: 0x0088ff,
      effect: 'health',
      amount: 200,
      duration: 0
    }
  }
};
// cooldown: pasos entre disparos. energy: lo que gasta cada disparo (el Tractor, cada paso)
const WEAPONS = {
  1: { name: 'Blaster', cooldown: 9, energy: 2, detail: 'Disparo simple, casi no gasta energía' },
  2: { name: 'Scatter', cooldown: 16, energy: 6, detail: 'Tres disparos en abanico' },
  3: { name: 'Shotgun', cooldown: 26, energy: 11, detail: 'Cinco disparos, mejor de cerca' },
  4: { name: 'Mines', cooldown: 40, energy: 14, detail: 'Explotan al acercarse un enemigo' },
  5: { name: 'Laser', cooldown: 10, energy: 5, detail: 'Rayo continuo que atraviesa naves' },
  6: { name: 'EMP', cooldown: 360, energy: 40, detail: 'Paraliza a los enemigos cercanos' },
  7: { name: 'Homing', cooldown: 32, energy: 12, detail: 'Misil que persigue al enemigo más cercano' },
  8: { name: 'Tractor', cooldown: 0, energy: 0.5, detail: 'Atrae y daña lo que tienes enfrente' }
};
const STEP = 1000 / 60;
// Geometrías compartidas: se crean una vez y no se liberan al quitar cada bala o explosión
const sharedSpheres = {};
function sharedSphere(radius, segments = 8) {
  const key = radius + '/' + segments;
  if (!sharedSpheres[key]) {
    sharedSpheres[key] = new THREE.SphereGeometry(radius, segments, segments);
    sharedSpheres[key].userData.shared = true;
  }
  return sharedSpheres[key];
}
function hashStringToHue(str) {
  let hash = 0;
  for (let i = 0; i < str.length; i++) hash = str.charCodeAt(i) + ((hash << 5) - hash);
  return (((hash % 360) + 360) % 360) / 360;
}

class ShipFactory {
  static templates = {
    player: {
      type: 'tie',
      scale: 0.9,
      cockpit: 'octahedron',
      cockpitScale: 1.5,
      panelCount: 2,
      panelShape: 'diamond',
      panelSize: 4,
      panelDist: 2.2,
      panelThick: 0.1,
      panelY: 0.2,
      panelZ: 0.1,
      panelRotX: -50,
      panelRotY: 0,
      panelAngle: 0,
      hasStruts: !0,
      strutType: 'hexagonal',
      strutThick: 0.19,
      strutCount: 1,
      strutAngle: -90,
      primaryColor: 0x3742fa,
      secondaryColor: 0x2f3542,
      accentColor: 0x70a1ff,
      cockpitColor: 0xff4757
    },
    fighter: {
      type: 'classic',
      scale: 1,
      bodyWidth: 1.9,
      bodyHeight: 0.9,
      bodyLength: 4,
      hasWings: true,
      wingSpan: 4,
      wingThick: 0.2,
      wingPos: -1,
      wingRotY: 0,
      wingDihedral: 0,
      engineCount: 1,
      engineSize: 0.6,
      enginePosZ: -2.4,
      engineSpacing: 1.5,
      hasCockpit: true,
      cockpit: 'sphere',
      cockpitScale: 0.7,
      cockpitY: 0.2,
      cockpitZ: 1,
      primaryColor: 0xff1100,
      secondaryColor: 0xff1900,
      accentColor: 0xfff700,
      cockpitColor: 0x2e2d2f
    },
    interceptor: {
      type: 'tie',
      scale: 1.33,
      cockpit: 'sphere',
      cockpitScale: 1.2,
      panelCount: 2,
      panelShape: 'hexagon',
      panelSize: 2,
      panelDist: 2.5,
      panelThick: 0.1,
      panelY: 0,
      panelZ: 0,
      panelRotX: 5,
      panelRotY: -90,
      panelAngle: 90,
      hasStruts: !0,
      strutType: 'cylinder',
      strutThick: 0.11,
      strutCount: 1,
      strutAngle: 90,
      primaryColor: 0x9b59b6,
      secondaryColor: 0x8e44ad,
      accentColor: 0xd63031,
      cockpitColor: 0x2d3436
    },
    heavy: {
      type: 'classic',
      scale: 1.2,
      bodyWidth: 2.5,
      bodyHeight: 0.4,
      bodyLength: 5,
      hasWings: !0,
      wingSpan: 5,
      wingThick: 0.3,
      wingPos: -1.5,
      wingRotY: 0,
      wingDihedral: 0,
      engineCount: 4,
      engineSize: 0.4,
      enginePosZ: -2.5,
      engineSpacing: 1.5,
      hasCockpit: !0,
      cockpit: 'sphere',
      cockpitScale: 0.5,
      cockpitY: 0.4,
      cockpitZ: 1.5,
      primaryColor: 0x2ed573,
      secondaryColor: 0x1e90ff,
      accentColor: 0x7bed9f,
      cockpitColor: 0xff5252
    },
    scout: {
      type: 'classic',
      scale: 1.1,
      bodyWidth: 2.8,
      bodyHeight: 1.2,
      bodyLength: 6,
      hasWings: true,
      wingSpan: 7.7,
      wingThick: 0.15,
      wingPos: -1.3,
      wingRotY: 0,
      wingDihedral: 0,
      engineCount: 6,
      engineSize: 0.5,
      enginePosZ: -1.1,
      engineSpacing: 1.3,
      hasCockpit: true,
      cockpit: 'cylinder',
      cockpitScale: 1.1,
      cockpitY: 0.2,
      cockpitZ: 1.2,
      primaryColor: 0x5f27cd,
      secondaryColor: 0x4a0b89,
      accentColor: 0xff9f43,
      cockpitColor: 0xe98d0c
    },
    purplediamond: {
      type: 'tie',
      scale: 1.8,
      cockpit: 'octahedron',
      cockpitScale: 2.1,
      panelCount: 2,
      panelShape: 'triangle',
      panelSize: 1.4,
      panelDist: 2,
      panelThick: 0.5,
      panelY: 0,
      panelZ: 0.1,
      panelRotX: 35,
      panelRotY: 5,
      panelAngle: 0,
      hasStruts: !1,
      strutType: 'cylinder',
      strutThick: 0.19,
      strutCount: 3,
      strutAngle: -10,
      primaryColor: 0x5f27cd,
      secondaryColor: 0xfeca57,
      accentColor: 0x96ceb4,
      cockpitColor: 0x5f27cd
    },
    doradito: {
      type: 'tie',
      scale: 0.5,
      cockpit: 'dodecahedron',
      cockpitScale: 2.1,
      panelCount: 2,
      panelShape: 'diamond',
      panelSize: 4,
      panelDist: 3.3,
      panelThick: 0.4,
      panelY: 0.2,
      panelZ: -2,
      panelRotX: -90,
      panelRotY: 90,
      panelAngle: 0,
      hasStruts: !0,
      strutType: 'box',
      strutThick: 0.29,
      strutCount: 2,
      strutAngle: -40,
      primaryColor: 0xff9f43,
      secondaryColor: 0xff6b6b,
      accentColor: 0xfeca57,
      cockpitColor: 0xfeca57
    }
  };
  static geometries = {
    hexagon: (sz) => new THREE.CylinderGeometry(sz, sz, 0.1, 6),
    square: (sz) => new THREE.BoxGeometry(sz, sz, 0.1),
    diamond: (sz) => {
      const g = new THREE.OctahedronGeometry(sz / 1.4);
      g.scale(1, 1, 0.1);
      return g;
    },
    circle: (sz) => new THREE.CylinderGeometry(sz / 2, sz / 2, 0.1, 16),
    triangle: (sz) => {
      const g = new THREE.ConeGeometry(sz, 0.1, 3);
      g.rotateX(Math.PI / 2);
      return g;
    },
    star: (sz) => {
      const shape = new THREE.Shape();
      const outerRadius = sz;
      const innerRadius = sz * 0.5;
      const spikes = 5;
      for (let i = 0; i < spikes * 2; i++) {
        const angle = (i / (spikes * 2)) * Math.PI * 2;
        const radius = i % 2 === 0 ? outerRadius : innerRadius;
        const x = Math.cos(angle) * radius;
        const y = Math.sin(angle) * radius;
        if (i === 0) shape.moveTo(x, y);
        else shape.lineTo(x, y);
      }
      return new THREE.ExtrudeGeometry(shape, {
        depth: 0.1,
        bevelEnabled: !1
      });
    }
  };
  static create(templateName, customProps = {}) {
    const template = {
      ...this.templates[templateName],
      ...customProps
    };
    if (!Object.hasOwn(this.templates, templateName)) {
      console.warn(`Ship template '${templateName}' not found`);
      return this.create('fighter');
    }
    return template.type === 'tie' ? this.createTieShip(template) : this.createClassicShip(template);
  }
  static createTieShip(cfg) {
    const ship = new THREE.Group();
    const sc = cfg.scale || 1.8;
    let cockpitGeom;
    switch (cfg.cockpit || 'sphere') {
      case 'sphere':
        cockpitGeom = new THREE.SphereGeometry((cfg.cockpitScale || 1.2) * sc, 12, 12);
        break;
      case 'box':
        cockpitGeom = new THREE.BoxGeometry(
          (cfg.cockpitScale || 1.2) * sc,
          (cfg.cockpitScale || 1.2) * sc,
          (cfg.cockpitScale || 1.2) * sc
        );
        break;
      case 'octahedron':
        cockpitGeom = new THREE.OctahedronGeometry((cfg.cockpitScale || 1.2) * sc);
        break;
      case 'cylinder':
        cockpitGeom = new THREE.CylinderGeometry(
          (cfg.cockpitScale || 1.2) * sc,
          (cfg.cockpitScale || 1.2) * sc,
          (cfg.cockpitScale || 1.2) * sc,
          8
        );
        break;
      case 'dodecahedron':
        cockpitGeom = new THREE.DodecahedronGeometry((cfg.cockpitScale || 1.2) * sc);
        break;
      default:
        cockpitGeom = new THREE.SphereGeometry((cfg.cockpitScale || 1.2) * sc, 12, 12);
    }
    const cockpitMat = new THREE.MeshLambertMaterial({
      color: cfg.cockpitColor || 0xff5252
    });
    const cockpit = new THREE.Mesh(cockpitGeom, cockpitMat);
    ship.add(cockpit);
    for (let i = 0; i < (cfg.panelCount || 2); i++) {
      const panelGeom = this.geometries[cfg.panelShape || 'hexagon']((cfg.panelSize || 2) * sc);
      panelGeom.scale(1, 1, (cfg.panelThick || 0.1) * sc * 10);
      const panelMat = new THREE.MeshLambertMaterial({
        color: cfg.primaryColor || 0x2ed573
      });
      const panel = new THREE.Mesh(panelGeom, panelMat);
      const angle = (i * Math.PI * 2) / (cfg.panelCount || 2);
      const x = Math.cos(angle) * (cfg.panelDist || 2.5) * sc;
      const z = Math.sin(angle) * (cfg.panelDist || 2.5) * sc;
      panel.position.set(x, (cfg.panelY || 0) * sc, z + (cfg.panelZ || 0) * sc);
      panel.rotation.x = ((cfg.panelRotX || 0) * Math.PI) / 180;
      panel.rotation.y = angle + Math.PI / 2 + ((cfg.panelRotY || 0) * Math.PI) / 180;
      panel.rotation.z = ((cfg.panelAngle || 0) * Math.PI) / 180;
      ship.add(panel);
      if (cfg.hasStruts !== !1) {
        for (let s = 0; s < (cfg.strutCount || 1); s++) {
          let strutGeom;
          const strutLength = (cfg.panelDist || 2.5) * sc * 0.8;
          switch (cfg.strutType || 'cylinder') {
            case 'cylinder':
              strutGeom = new THREE.CylinderGeometry(
                (cfg.strutThick || 0.1) * sc,
                (cfg.strutThick || 0.1) * sc,
                strutLength,
                8
              );
              break;
            case 'box':
              strutGeom = new THREE.BoxGeometry(
                (cfg.strutThick || 0.1) * sc * 2,
                strutLength,
                (cfg.strutThick || 0.1) * sc * 2
              );
              break;
            case 'hexagonal':
              strutGeom = new THREE.CylinderGeometry(
                (cfg.strutThick || 0.1) * sc,
                (cfg.strutThick || 0.1) * sc,
                strutLength,
                6
              );
              break;
            default:
              strutGeom = new THREE.CylinderGeometry(
                (cfg.strutThick || 0.1) * sc,
                (cfg.strutThick || 0.1) * sc,
                strutLength,
                8
              );
          }
          const strutMat = new THREE.MeshLambertMaterial({
            color: cfg.secondaryColor || 0x1e90ff
          });
          const strut = new THREE.Mesh(strutGeom, strutMat);
          const strutOffset = (cfg.strutCount || 1) > 1 ? (s - ((cfg.strutCount || 1) - 1) / 2) * 0.3 * sc : 0;
          const strutX = x / 2;
          const strutZ = (z + (cfg.panelZ || 0) * sc) / 2 + strutOffset;
          strut.position.set(strutX, ((cfg.panelY || 0) * sc) / 2, strutZ);
          strut.rotation.z = -angle + ((cfg.strutAngle || 0) * Math.PI) / 180;
          if ((cfg.strutType || 'cylinder') === 'box') {
            strut.rotation.y = angle;
          }
          ship.add(strut);
        }
      }
    }
    return ship;
  }
  static createClassicShip(cfg) {
    const ship = new THREE.Group();
    const sc = cfg.scale || 1.8;
    const bodyGeom = new THREE.BoxGeometry(
      (cfg.bodyWidth || 2) * sc,
      (cfg.bodyHeight || 0.3) * sc,
      (cfg.bodyLength || 4) * sc
    );
    const bodyMat = new THREE.MeshLambertMaterial({
      color: cfg.primaryColor || 0x2ed573
    });
    const body = new THREE.Mesh(bodyGeom, bodyMat);
    ship.add(body);
    if (cfg.hasWings !== !1) {
      const wingGeom = new THREE.BoxGeometry((cfg.wingSpan || 4) * sc, (cfg.wingThick || 0.2) * sc, 1 * sc);
      const wingMat = new THREE.MeshLambertMaterial({
        color: cfg.secondaryColor || 0x1e90ff
      });
      const wing = new THREE.Mesh(wingGeom, wingMat);
      wing.position.set(0, -0.1 * sc, (cfg.wingPos || -1) * sc);
      wing.rotation.z = ((cfg.wingRotY || 0) * Math.PI) / 180;
      wing.rotation.x = ((cfg.wingDihedral || 0) * Math.PI) / 180;
      ship.add(wing);
    }
    const engineCount = cfg.engineCount || 2;
    const engineSpacing = cfg.engineSpacing || 1.5;
    const enginePositions = [];
    if (engineCount === 1) {
      enginePositions.push([0, 0]);
    } else if (engineCount === 2) {
      enginePositions.push([-(engineSpacing * sc), 0], [engineSpacing * sc, 0]);
    } else if (engineCount === 3) {
      enginePositions.push([0, 0], [-(engineSpacing * sc), 0], [engineSpacing * sc, 0]);
    } else if (engineCount === 4) {
      enginePositions.push(
        [-(engineSpacing * sc), 0],
        [engineSpacing * sc, 0],
        [-(engineSpacing * sc), 0.3 * sc],
        [engineSpacing * sc, 0.3 * sc]
      );
    } else if (engineCount === 6) {
      enginePositions.push(
        [-(engineSpacing * sc), 0],
        [engineSpacing * sc, 0],
        [-(engineSpacing * sc) * 0.7, 0.3 * sc],
        [engineSpacing * sc * 0.7, 0.3 * sc],
        [-(engineSpacing * sc) * 0.7, -0.3 * sc],
        [engineSpacing * sc * 0.7, -0.3 * sc]
      );
    }
    for (let i = 0; i < enginePositions.length; i++) {
      const engineGeom = new THREE.SphereGeometry((cfg.engineSize || 0.3) * sc, 8, 8);
      const engineMat = new THREE.MeshBasicMaterial({
        color: cfg.accentColor || 0x7bed9f,
        transparent: !0,
        opacity: 0.8
      });
      const engine = new THREE.Mesh(engineGeom, engineMat);
      engine.position.set(enginePositions[i][0], enginePositions[i][1], (cfg.enginePosZ || -2) * sc);
      ship.add(engine);
    }
    if (cfg.hasCockpit !== !1) {
      let cockpitGeom;
      switch (cfg.cockpit || 'sphere') {
        case 'sphere':
          cockpitGeom = new THREE.SphereGeometry((cfg.cockpitScale || 0.4) * sc, 8, 8);
          break;
        case 'box':
          cockpitGeom = new THREE.BoxGeometry(
            (cfg.cockpitScale || 0.4) * sc,
            (cfg.cockpitScale || 0.4) * sc,
            (cfg.cockpitScale || 0.4) * sc
          );
          break;
        case 'cylinder':
          cockpitGeom = new THREE.CylinderGeometry(
            (cfg.cockpitScale || 0.4) * sc,
            (cfg.cockpitScale || 0.4) * sc,
            (cfg.cockpitScale || 0.4) * sc,
            8
          );
          break;
        case 'cone':
          cockpitGeom = new THREE.ConeGeometry((cfg.cockpitScale || 0.4) * sc, (cfg.cockpitScale || 0.4) * sc * 1.5, 8);
          break;
        default:
          cockpitGeom = new THREE.SphereGeometry((cfg.cockpitScale || 0.4) * sc, 8, 8);
      }
      const cockpitMat = new THREE.MeshLambertMaterial({
        color: cfg.cockpitColor || 0xff5252
      });
      const cockpit = new THREE.Mesh(cockpitGeom, cockpitMat);
      cockpit.position.set(0, (cfg.cockpitY || 0.3) * sc, (cfg.cockpitZ || 0.5) * sc);
      ship.add(cockpit);
    }
    return ship;
  }
}
class PlanetFactory {
  static configs = [
    {
      color: 0xff6b6b,
      style: 'sharp', // 🔧 Angular mining/industrial surface
      irregularity: 0,
      dialogue: {
        name: 'Asteria Prime',
        image: './quantumfrontier/assets/images/planets.jpeg',
        setStoryWaypoint: 'Helion IV',
        baseText:
          'Asteria Prime fue una vez el mayor exportador de minerales raros del sector, con flotas de cargueros despegando diariamente hacia los mundos centrales. Ahora solo quedan torres de perforación oxidadas y pueblos fantasma barridos por tormentas de polvo. Entre los datos fragmentados de las últimas semanas antes del abandono, algo no encaja. Transferencias nocturnas, códigos de embarque alterados, y un patrón que solo alguien con tu experiencia podría reconocer: contrabando a gran escala. El rastro apunta hacia los cañones rocosos de Helion IV, donde los mercenarios no hacen preguntas.',
        flagTexts: {
          visited_proxima:
            'Energy readings from Proxima Centauri b indicate this planet was part of an interconnected network.',
          visited_trappist:
            'The quantum signatures resonate with TRAPPIST-1e readings - confirming the ancient network theory.'
        }
      }
    },
    {
      color: 0xff0000,
      dialogue: {
        name: 'Pyrrhos',
        setStoryWaypoint: 'Helion IV',
        image: './quantumfrontier/assets/images/planets44.jpeg',
        baseText:
          'Pyrrhos es un infierno de lava y roca fundida donde los ríos de magma serpentean entre picos de basalto negro. El calor es tan intenso que incluso los drones más resistentes fallan después de pocas horas de exposición. Aquí, la supervivencia se mide en minutos. Enterrada en las profundidades rocosas, una forja milenaria late con el resplandor de cristales semi-formados. Los grabados en las paredes hablan de una civilización que dominaba energías capaces de abrir puertas entre mundos. Pero también advierten sobre el precio de tal poder. Las inscripciones apuntan hacia los cañones rocosos de Helion IV: la fortaleza de los mercenarios se levantó sobre las ruinas de sus antiguos guardianes.',
        flagTexts: {
          visited_kepler:
            'The crystalline formations here match those found on Kepler-442b - part of the same stellar engineering project.',
          visited_trappist:
            'Cross-referencing with TRAPPIST-1e data reveals this is a mining outpost for the ancient network.'
        }
      }
    },
    {
      color: 0x00ff88,
      irregularity: 0.4,
      dialogue: {
        name: 'Helion IV',
        image: 'quantumfrontier/assets/images/planets3.jpeg',
        baseText:
          'Los cañones de arenisca roja de Helion IV ocultan una de las fortalezas mercenarias más temidas del sector exterior. Durante décadas, estas paredes rocosas han protegido operaciones que los mundos centrales prefieren ignorar: tráfico de armas, información clasificada, y cargamentos que oficialmente nunca existieron. Las patrullas aéreas que surcan los desfiladeros son solo la primera advertencia. Aquí, la lealtad se compra con créditos y las preguntas equivocadas pueden costarte más que tu nave. Pero los registros de Asteria Prime no mienten: algo importante pasó por esta fortaleza. Un contacto en las cantinas subterráneas menciona algo perturbador: el FSA intentó un asalto reciente que terminó en desastre. Los mercenarios hablan de "fragmentos cristalinos" y una guerra que apenas está comenzando.',
        flagTexts: {
          visited_kepler:
            'The quantum signatures here resonate with similar readings from Kepler-442b. This confirms the ancient network theory.',
          visited_proxima:
            'Data correlation with Proxima Centauri b suggests this was the central hub of an ancient civilization.'
        }
      }
    },
    {
      color: 0x87ceeb,
      irregularity: 0,
      dialogue: {
        name: 'Glacialis',
        image: './quantumfrontier/assets/images/planets.jpeg',
        setStoryWaypoint: 'Asteria Prime',
        baseText:
          'Glacialis es un mundo de hielo eterno donde las temperaturas nunca superan los -200°C. Vastas llanuras de hielo azul se extienden hasta el horizonte, interrumpidas por imponentes cordilleras cristalinas que brillan bajo la luz de estrellas distantes. Bajo la superficie helada, antiguos complejos de investigación permanecen preservados en el tiempo. Los laboratorios criogénicos aún funcionan con energía geotérmica, manteniendo muestras de civilizaciones perdidas y experimentos que desafían la comprensión actual. Los registros hablan de "muestras de Asteria Prime" almacenadas en las bóvedas más profundas.',
        flagTexts: {
          visited_asteria:
            'Los registros criogénicos confirman que acá se guardaron muestras minerales de Asteria Prime antes de la evacuación.',
          visited_pyrrhos:
            'Los estudios térmicos entre este mundo de hielo y Pyrrhos revelan proyectos de investigación conectados.'
        }
      }
    },
    {
      color: 0x4b0082,
      irregularity: 0.6,
      dialogue: {
        name: 'Tempest Major',
        image: './quantumfrontier/assets/images/planets44.jpeg',
        setStoryWaypoint: 'Pyrrhos',
        baseText:
          'Tempest Major es un gigante gaseoso de tormentas perpetuas donde vientos de 2000 km/h crean un ballet caótico de nubes violetas y relámpagos plasmáticos. Sus tres lunas principales orbitan en formación, cada una equipada con estaciones de investigación atmosférica abandonadas. En las capas superiores de la atmósfera, plataformas flotantes extraen gases raros utilizados en la fabricación de cristales de energía. Los trabajadores que sobrevivieron al abandono masivo hablan de extrañas resonancias que emergían desde las profundidades del planeta. Las frecuencias registradas coinciden con las emanaciones cristalinas de Pyrrhos.',
        flagTexts: {
          visited_pyrrhos:
            'Los patrones de resonancia atmosférica coinciden con las formaciones de cristal de Pyrrhos.',
          visited_helion: 'Los registros de extracción de gas muestran envíos a las bases mercenarias de Helion IV.'
        }
      }
    },
    {
      color: 0xffa500,
      style: 'sharp',
      irregularity: 0.2,
      dialogue: {
        name: 'Aridus',
        image: './quantumfrontier/assets/images/planets3.jpeg',
        setStoryWaypoint: 'Glacialis',
        baseText:
          'Aridus es un desierto sin fin de dunas doradas que cambian con los vientos solares. Dos soles gemelos baten este mundo durante 30 horas al día, creando un paisaje de espejismos y oasis efímeros donde la realidad se distorsiona. Ocultas entre las dunas, estructuras piramidales de metal oxidado emergen ocasionalmente después de las tormentas. Estas ruinas contienen archivos holográficos de una civilización nómada que dominaba la navegación interdimensional. Los archivos mencionan "refugios de hielo" donde guardaban sus descubrimientos más valiosos.',
        flagTexts: {
          visited_glacialis:
            'Los archivos confirman que se ocultaron depósitos de investigación en el mundo helado de Glacialis.',
          visited_tempest:
            'Los registros de navegación muestran que esta civilización usaba la gravedad de los gigantes gaseosos para viajar entre dimensiones.'
        }
      }
    }
  ];

  static createPlanetTexture(color, radius, type) {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    const gradient = ctx.createRadialGradient(256, 256, 0, 256, 256, 256);
    if (type === 'gas') {
      gradient.addColorStop(0, `hsl(${(color >> 16) & 255}, 70%, 60%)`);
      gradient.addColorStop(0.3, `hsl(${((color >> 8) & 255) + 20}, 80%, 45%)`);
      gradient.addColorStop(0.7, `hsl(${(color & 255) + 40}, 60%, 35%)`);
      gradient.addColorStop(1, `hsl(${(color >> 16) & 255}, 50%, 25%)`);
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 8; i++) {
        ctx.strokeStyle = `hsla(${((color >> 8) & 255) + i * 10}, 60%, ${40 + i * 3}%, 0.6)`;
        ctx.lineWidth = 2 + Math.random() * 3;
        ctx.beginPath();
        ctx.moveTo(0, 100 + i * 40 + Math.sin(i) * 20);
        for (let x = 0; x < 512; x += 10) {
          ctx.lineTo(x, 100 + i * 40 + Math.sin(x * 0.02 + i) * 15 + Math.cos(x * 0.01) * 10);
        }
        ctx.stroke();
      }
    } else if (type === 'ice') {
      const iceGrad = ctx.createLinearGradient(0, 0, 512, 512);
      iceGrad.addColorStop(0, '#b3e5fc');
      iceGrad.addColorStop(0.5, '#81d4fa');
      iceGrad.addColorStop(1, '#4fc3f7');
      ctx.fillStyle = iceGrad;
      ctx.fillRect(0, 0, 512, 512);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
      for (let i = 0; i < 200; i++) {
        const x = Math.random() * 512;
        const y = Math.random() * 512;
        const size = Math.random() * 3 + 1;
        ctx.fillRect(x, y, size, size);
      }
      for (let i = 0; i < 50; i++) {
        ctx.strokeStyle = 'rgba(200, 230, 255, 0.6)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(Math.random() * 512, Math.random() * 512, Math.random() * 20 + 5, 0, Math.PI * 2);
        ctx.stroke();
      }
    } else {
      const baseHue = (color >> 16) & 255;
      ctx.fillStyle = `hsl(${baseHue}, 40%, 35%)`;
      ctx.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 100; i++) {
        const x = Math.random() * 512;
        const y = Math.random() * 512;
        const size = Math.random() * 15 + 5;
        ctx.fillStyle = `hsla(${baseHue + Math.random() * 30 - 15}, 50%, ${25 + Math.random() * 20}%, 0.7)`;
        ctx.beginPath();
        ctx.arc(x, y, size, 0, Math.PI * 2);
        ctx.fill();
      }
      for (let i = 0; i < 50; i++) {
        const x = Math.random() * 512;
        const y = Math.random() * 512;
        const size = Math.random() * 8 + 3;
        ctx.fillStyle = `hsla(${baseHue}, 30%, 20%, 0.8)`;
        ctx.beginPath();
        ctx.arc(x, y, size, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    return new THREE.CanvasTexture(canvas);
  }
  static createIrregularPlanet(radius, irregularity = 0, style = 'highdetail') {
    // Configurar subdivisiones según el estilo

    let subdivisions;
    switch (style) {
      case 'lowpoly':
        subdivisions = [8, 6];
        break; // 🔧 Muy angular
      case 'sharp':
        subdivisions = [16, 12];
        break; // 🔧 Angular pero con más detalle
      case 'medium':
        subdivisions = [32, 24];
        break; // 🔧 Balance
      case 'smooth':
        subdivisions = [64, 64];
        break; // 🔧 Suave (original)
      case 'highdetail':
        subdivisions = [128, 96];
        break; // 🔧 Muy detallado
      default:
        subdivisions = [32, 24];
    }

    let geometry = new THREE.SphereGeometry(radius, subdivisions[0], subdivisions[1]);
    const positions = geometry.attributes.position.array;
    const noise = new PerlinNoise(Math.random());

    for (let i = 0; i < positions.length; i += 3) {
      const x = positions[i];
      const y = positions[i + 1];
      const z = positions[i + 2];
      const distance = Math.sqrt(x * x + y * y + z * z);

      const nx = x / radius;
      const ny = y / radius;
      const nz = z / radius;

      // Aplicar ruido según el estilo
      let heightVariation = 0;

      if (style === 'lowpoly') {
        // 🔧 ESTILO LOW POLY - Pocos detalles, cambios dramáticos
        heightVariation += noise.noise(nx * 2, ny * 2, nz * 2) * 0.8;
        heightVariation += noise.noise(nx * 4, ny * 4, nz * 4) * 0.4;

        // Cuantizar para crear "steps" más marcados
        heightVariation = Math.floor(heightVariation * 4) / 4;
      } else if (style === 'sharp') {
        // 🔧 ESTILO SHARP - Detalles medios con bordes definidos
        heightVariation += noise.noise(nx * 3, ny * 3, nz * 3) * 0.7;
        heightVariation += noise.noise(nx * 6, ny * 6, nz * 6) * 0.3;
        heightVariation += noise.noise(nx * 12, ny * 12, nz * 12) * 0.1;

        // Aplicar función que acentúa los contrastes
        heightVariation = Math.sign(heightVariation) * Math.pow(Math.abs(heightVariation), 0.7);
      } else if (style === 'terraced') {
        // 🔧 ESTILO TERRAZAS - Como mesas/escalones
        heightVariation += noise.noise(nx * 4, ny * 4, nz * 4) * 0.6;
        heightVariation += noise.noise(nx * 8, ny * 8, nz * 8) * 0.3;

        // Crear terrazas/escalones
        const steps = 6;
        heightVariation = Math.floor(heightVariation * steps) / steps;
      } else {
        // 🔧 ESTILO SMOOTH (original)
        heightVariation += noise.noise(nx * 4, ny * 4, nz * 4) * 0.6;
        heightVariation += noise.noise(nx * 8, ny * 8, nz * 8) * 0.3;
        heightVariation += noise.noise(nx * 16, ny * 16, nz * 16) * 0.1;
      }

      const newDistance = radius + heightVariation * irregularity * radius;
      const factor = newDistance / distance;

      positions[i] = x * factor;
      positions[i + 1] = y * factor;
      positions[i + 2] = z * factor;
    }

    geometry.attributes.position.needsUpdate = true;

    // 🔧 CONTROL DE SUAVIZADO
    if (style === 'lowpoly' || style === 'sharp' || style === 'terraced') {
      // Una normal por cara: bordes marcados
      geometry = geometry.toNonIndexed();
      geometry.computeVertexNormals();
    } else {
      // Computar normales suaves para apariencia "blobby"
      geometry.computeVertexNormals();
    }

    return geometry;
  }
  static create(index, body, config = this.configs.find((c) => c.dialogue.name === body.config.name)) {
    const radius = body ? body.config.radius : config.radius;
    const { irregularity = 0.3, style = 'medium' } = config;
    const geometry =
      irregularity === 0
        ? new THREE.SphereGeometry(radius, 32, 24)
        : this.createIrregularPlanet(radius, irregularity, style);
    let material;
    if (body) {
      const types = ['rocky', 'rocky', 'ice', 'rocky', 'rocky', 'gas'];
      const map = this.createPlanetTexture(config.color, radius, types[index]);
      material = new THREE.MeshLambertMaterial({ color: config.color, map });
    } else {
      material = new THREE.MeshBasicMaterial({ color: config.color }); // el sol no recibe luz: siempre a pleno color
    }
    const mesh = new THREE.Mesh(geometry, material);
    mesh.rotation.y = Math.random() * Math.PI * 2;
    return {
      mesh,
      body,
      center: new THREE.Vector3(body ? body.x : 0, 0, body ? body.z : 0),
      config: { ...config, radius }
    };
  }
}
class PerlinNoise {
  constructor(seed = Math.random()) {
    this.seed = seed;
    this.p = [];
    for (let i = 0; i < 512; i++) {
      this.p[i] = Math.floor(Math.random() * 256);
    }
    for (let i = 0; i < 256; i++) {
      this.p[256 + i] = this.p[i];
    }
  }
  fade(t) {
    return t * t * t * (t * (t * 6 - 15) + 10);
  }
  lerp(t, a, b) {
    return a + t * (b - a);
  }
  grad(hash, x, y, z) {
    const h = hash & 15;
    const u = h < 8 ? x : y;
    const v = h < 4 ? y : h === 12 || h === 14 ? x : z;
    return ((h & 1) === 0 ? u : -u) + ((h & 2) === 0 ? v : -v);
  }
  noise(x, y, z) {
    const X = Math.floor(x) & 255;
    const Y = Math.floor(y) & 255;
    const Z = Math.floor(z) & 255;
    x -= Math.floor(x);
    y -= Math.floor(y);
    z -= Math.floor(z);
    const u = this.fade(x);
    const v = this.fade(y);
    const w = this.fade(z);
    const A = this.p[X] + Y;
    const AA = this.p[A] + Z;
    const AB = this.p[A + 1] + Z;
    const B = this.p[X + 1] + Y;
    const BA = this.p[B] + Z;
    const BB = this.p[B + 1] + Z;
    return this.lerp(
      w,
      this.lerp(
        v,
        this.lerp(u, this.grad(this.p[AA], x, y, z), this.grad(this.p[BA], x - 1, y, z)),
        this.lerp(u, this.grad(this.p[AB], x, y - 1, z), this.grad(this.p[BB], x - 1, y - 1, z))
      ),
      this.lerp(
        v,
        this.lerp(u, this.grad(this.p[AA + 1], x, y, z - 1), this.grad(this.p[BA + 1], x - 1, y, z - 1)),
        this.lerp(u, this.grad(this.p[AB + 1], x, y - 1, z - 1), this.grad(this.p[BB + 1], x - 1, y - 1, z - 1))
      )
    );
  }
  turbulence2d(x, y, octaves, persistence) {
    let value = 0;
    let amplitude = 1;
    let frequency = 1;
    let maxValue = 0;
    for (let i = 0; i < octaves; i++) {
      value += Math.abs(this.noise(x * frequency, y * frequency, 0)) * amplitude;
      maxValue += amplitude;
      amplitude *= persistence;
      frequency *= 2;
    }
    return value / maxValue;
  }
}
class Gradient {
  constructor() {
    this.points = [];
  }
  add(point) {
    this.points.push(point);
    this.points.sort((a, b) => a[0] - b[0]);
  }
  get(t) {
    if (this.points.length === 0) return [0, 0, 0];
    if (t <= this.points[0][0]) return [this.points[0][1], this.points[0][2], this.points[0][3]];
    if (t >= this.points[this.points.length - 1][0]) {
      const last = this.points[this.points.length - 1];
      return [last[1], last[2], last[3]];
    }
    for (let i = 0; i < this.points.length - 1; i++) {
      const p1 = this.points[i];
      const p2 = this.points[i + 1];
      if (t >= p1[0] && t <= p2[0]) {
        const factor = (t - p1[0]) / (p2[0] - p1[0]);
        return [
          Math.floor(p1[1] + (p2[1] - p1[1]) * factor),
          Math.floor(p1[2] + (p2[2] - p1[2]) * factor),
          Math.floor(p1[3] + (p2[3] - p1[3]) * factor)
        ];
      }
    }
    return [0, 0, 0];
  }
}
class DeepSpaceGenerator {
  constructor() {
    this.createTexture();
  }
  createTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 512;
    const ctx = canvas.getContext('2d');
    const imageData = ctx.getImageData(0, 0, 512, 512);
    const noise1 = new PerlinNoise(Math.random());
    const noise2 = new PerlinNoise(Math.random());
    const noise3 = new PerlinNoise(Math.random());
    const gradient = new Gradient();
    const colorThemes = [
      [
        [5, 5, 15],
        [15, 25, 45],
        [25, 15, 60],
        [10, 5, 25]
      ],
      [
        [15, 5, 5],
        [45, 15, 25],
        [60, 25, 15],
        [25, 10, 5]
      ],
      [
        [5, 15, 10],
        [15, 45, 35],
        [25, 60, 45],
        [10, 25, 15]
      ],
      [
        [15, 5, 15],
        [35, 15, 45],
        [50, 25, 60],
        [20, 10, 25]
      ]
    ];
    const theme = colorThemes[Math.floor(Math.random() * colorThemes.length)];
    gradient.add([0, theme[0][0], theme[0][1], theme[0][2]]);
    gradient.add([0.3, theme[1][0], theme[1][1], theme[1][2]]);
    gradient.add([0.6, theme[2][0], theme[2][1], theme[2][2]]);
    gradient.add([1, theme[3][0], theme[3][1], theme[3][2]]);
    const data = imageData.data;
    for (let y = 0; y < 512; y++) {
      for (let x = 0; x < 512; x++) {
        const nx = (x / 512) * 4;
        const ny = (y / 512) * 4;
        let noiseValue = noise1.turbulence2d(nx, ny, 8, 0.6);
        noiseValue += noise2.turbulence2d(nx * 2, ny * 2, 4, 0.3) * 0.5;
        noiseValue += noise3.noise(nx * 4, ny * 4, 0) * 0.3;
        noiseValue = Math.pow(Math.max(0, Math.min(1, noiseValue)), 2);
        const color = gradient.get(noiseValue);
        const index = (y * 512 + x) * 4;
        data[index] = color[0];
        data[index + 1] = color[1];
        data[index + 2] = color[2];
        data[index + 3] = 255;
      }
    }
    ctx.putImageData(imageData, 0, 0);
    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(1, 1);
    texture.needsUpdate = !0;
    const geometry = new THREE.PlaneGeometry(1500, 1500);
    const material = new THREE.MeshBasicMaterial({
      map: texture,
      transparent: !1,
      depthWrite: false, // ADD THIS LINE
      depthTest: true, // ADD THIS LINE
      opacity: 1
    });
    this.mesh = new THREE.Mesh(geometry, material);
    this.drift = 0;
    this.mesh.renderOrder = -1000;
    this.texture = texture;
  }
  update(playerX, playerZ) {
    this.mesh.position.set(playerX, -795, playerZ - 800);
    this.drift += 0.000001;
    this.texture.offset.set(this.drift + playerX * 0.0002, this.drift - playerZ * 0.0002);
    // Hacia el borde del mapa el fondo vira al rojo
    const danger = Math.min(1, Math.hypot(playerX, playerZ) / QFWorld.MAP_RADIUS);
    this.mesh.material.color.setRGB(1, 1 - danger * 0.45, 1 - danger * 0.5);
  }
}
class NebulaGenerator {
  constructor() {
    this.group = new THREE.Group();
    this.createNebulas();
  }
  createNebulas() {
    const nebulaColors = [
      [
        [0, 0, 0],
        [30, 60, 120],
        [60, 150, 255],
        [120, 200, 255]
      ], // Brighter blue
      [
        [0, 0, 0],
        [120, 30, 60],
        [255, 80, 150],
        [255, 150, 200]
      ], // Brighter pink
      [
        [0, 0, 0],
        [30, 80, 60],
        [100, 255, 150],
        [150, 255, 200]
      ], // Brighter green
      [
        [0, 0, 0],
        [80, 30, 120],
        [180, 100, 255],
        [220, 150, 255]
      ], // Brighter purple
      [
        [0, 0, 0],
        [120, 60, 30],
        [255, 150, 100],
        [255, 200, 150]
      ] // Brighter orange
    ];

    for (let layer = 0; layer < 1; layer++) {
      const nebulaTexture = this.createNebulaTexture(layer, nebulaColors[layer]);
      const size = 800 + layer * 200;
      const geometry = new THREE.PlaneGeometry(size, size);
      const material = new THREE.MeshBasicMaterial({
        map: nebulaTexture,
        transparent: !0,
        opacity: 0.33 - layer * 0.03,
        blending: THREE.AdditiveBlending,
        depthWrite: false, // ADD THIS LINE
        depthTest: true // ADD THIS LINE
      });
      const nebula = new THREE.Mesh(geometry, material);
      nebula.position.set((Math.random() - 0.5) * 300, (Math.random() - 0.5) * 300, -100 - layer * 50);
      nebula.rotation.z = Math.random() * Math.PI * 2;
      nebula.renderOrder = -900 + layer;
      this.group.add(nebula);
    }
  }
  createNebulaTexture(layer, colorScheme) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 512;
    const ctx = canvas.getContext('2d');
    const imageData = ctx.getImageData(0, 0, 512, 512);
    const noise = new PerlinNoise(Math.random());
    const gradient = new Gradient();
    gradient.add([0, colorScheme[0][0], colorScheme[0][1], colorScheme[0][2]]);
    gradient.add([0.2, colorScheme[1][0], colorScheme[1][1], colorScheme[1][2]]);
    gradient.add([0.6, colorScheme[2][0], colorScheme[2][1], colorScheme[2][2]]);
    gradient.add([1, colorScheme[3][0], colorScheme[3][1], colorScheme[3][2]]);
    const data = imageData.data;
    for (let y = 0; y < 512; y++) {
      for (let x = 0; x < 512; x++) {
        const nx = ((x - 256) / 512) * 8;
        const ny = ((y - 256) / 512) * 8;
        const distance = Math.sqrt(nx * nx + ny * ny);
        const angle = Math.atan2(ny, nx);
        const spiral = Math.sin(angle * 3 + distance * 2) * 0.3;
        const radialFalloff = Math.max(0, 1 - distance / 4 + spiral * 0.2);
        let noiseValue = noise.turbulence2d(x / 80, y / 80, 6, 0.6);
        noiseValue += noise.turbulence2d(x / 40, y / 40, 4, 0.4) * 0.7;
        noiseValue += noise.noise(x / 20, y / 20, layer * 5) * 0.5;
        const flow = Math.sin(x / 30 + y / 20) * Math.cos(y / 25) * 0.3;
        noiseValue += flow;
        let intensity = noiseValue * radialFalloff;
        intensity = Math.pow(Math.max(0, Math.min(1, intensity)), 1.8);
        const color = gradient.get(intensity);
        const index = (y * 512 + x) * 4;
        data[index] = color[0];
        data[index + 1] = color[1];
        data[index + 2] = color[2];
        data[index + 3] = Math.floor(intensity * 200 * radialFalloff);
      }
    }
    ctx.putImageData(imageData, 0, 0);
    const texture = new THREE.CanvasTexture(canvas);
    texture.needsUpdate = !0;
    return texture;
  }
  update(playerX, playerZ) {
    this.group.position.set(playerX * 0.8, -95 + playerZ * 0.2, playerZ);
    this.group.children.forEach((nebula, index) => (nebula.rotation.z += 0.0001 * (index + 1)));
  }
}
class BackgroundManager {
  constructor(scene) {
    this.scene = scene;
    this.createStarField();
    this.createDeepSpace();
    this.createNebulas();
  }
  createStarField() {
    const starGeom = new THREE.BufferGeometry();
    const starCount = CONFIG.space.starCount;
    const positions = new Float32Array(starCount * 3);
    const colors = new Float32Array(starCount * 3);
    const sizes = new Float32Array(starCount);
    for (let i = 0; i < starCount; i++) {
      const i3 = i * 3;
      positions[i3] = (Math.random() - 0.5) * CONFIG.space.size;
      positions[i3 + 1] = (Math.random() - 0.5) * CONFIG.space.size;
      positions[i3 + 2] = (Math.random() - 0.5) * CONFIG.space.size;
      const starType = Math.random();
      if (starType < 0.7) {
        colors[i3] = colors[i3 + 1] = colors[i3 + 2] = 1.0;
      } else if (starType < 0.85) {
        colors[i3] = 0.7;
        colors[i3 + 1] = 0.8;
        colors[i3 + 2] = 1.0;
      } else if (starType < 0.95) {
        colors[i3] = 1.0;
        colors[i3 + 1] = 1.0;
        colors[i3 + 2] = 0.7;
      } else {
        colors[i3] = 1.0;
        colors[i3 + 1] = 0.7;
        colors[i3 + 2] = 0.7;
      }
      sizes[i] = Math.random() * 2 + 0.5;
    }
    starGeom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    starGeom.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    starGeom.setAttribute('size', new THREE.BufferAttribute(sizes, 1));
    const starMat = new THREE.PointsMaterial({
      size: 1.0,
      vertexColors: !0,
      transparent: !0,
      opacity: 0.8,
      sizeAttenuation: !0
    });
    this.stars = new THREE.Points(starGeom, starMat);
    this.scene.add(this.stars);
  }
  createDeepSpace() {
    this.deepSpaceGenerator = new DeepSpaceGenerator();
    this.scene.add(this.deepSpaceGenerator.mesh);
  }
  createNebulas() {
    this.nebulaGenerator = new NebulaGenerator();
    this.scene.add(this.nebulaGenerator.group);
  }
  update(playerX, playerZ) {
    this.stars.rotation.y += CONFIG.space.rotSpeed;
    this.stars.position.set(playerX * 0.5, 0, playerZ * 0.5);
    this.deepSpaceGenerator.update(playerX, playerZ);
    this.nebulaGenerator.update(playerX, playerZ);
  }
}
// Multijugador por WebSocket. El servidor está en quantumfrontier/worker/worker.js
// Con CONFIG.net.url vacío no hace nada y el juego funciona en modo solo.
class NetClient {
  constructor(game) {
    this.game = game;
    this.url = this.getUrl();
    this.room = this.getRoom();
    this.roomTry = 1;
    this.ws = null;
    this.id = null;
    this.clockOffset = 0;
    this.players = new Map(); // id -> { ship, snaps, health }
    this.retryDelay = 2000;
    this.retryTimer = null;
    this.idle = false;
    this.lastSent = '';
    this.clearActions();
  }
  getUrl() {
    // ?ws=ws://localhost:8787 sirve para probar, solo si el juego también corre en localhost
    const local = ['localhost', '127.0.0.1'].includes(location.hostname);
    return (local && new URLSearchParams(location.search).get('ws')) || CONFIG.net.url;
  }
  getRoom() {
    const room = new URLSearchParams(location.search).get('room') || '';
    return /^[\w-]{1,32}$/.test(room) ? room : CONFIG.net.room;
  }
  get connected() {
    return this.id !== null;
  }
  get statusText() {
    if (!this.url) return 'Modo solo';
    return this.connected ? `Jugadores: ${this.players.size + 1}` : 'Sin conexión';
  }
  connect() {
    if (!this.url || this.ws) return;
    clearTimeout(this.retryTimer);
    this.idle = false;
    const room = this.roomTry > 1 ? `${this.room}-${this.roomTry}` : this.room;
    let ws;
    try {
      ws = new WebSocket(`${this.url}?room=${encodeURIComponent(room)}`);
    } catch (err) {
      console.warn('Dirección de multijugador inválida:', err);
      return;
    }
    this.ws = ws;
    ws.onopen = () => ws.send(JSON.stringify({ t: 'join', ship: this.game.selectedShipType, ...this.getState() }));
    ws.onmessage = (e) => {
      let msg;
      try {
        msg = JSON.parse(e.data);
      } catch {
        return;
      }
      this.handle(msg);
    };
    ws.onclose = (e) => this.handleClose(e.code);
  }
  handleClose(code) {
    const wasConnected = this.connected;
    this.reset();
    if (wasConnected) this.game.eventLogger.logSystem('Conexión multijugador perdida');
    if (code === 4000) {
      this.idle = true; // desconectado por inactividad: vuelve al moverse
      return;
    }
    if (code === 4001 && this.roomTry < 5) {
      this.roomTry++; // sala llena: prueba la siguiente
      this.connect();
      return;
    }
    this.retryTimer = setTimeout(() => this.connect(), this.retryDelay);
    this.retryDelay = Math.min(this.retryDelay * 2, 60000);
  }
  handle(msg) {
    if (msg.t === 'w') {
      this.game.world.unpack(msg.e);
      msg.v.forEach((event) => this.game.handleWorldEvent(event));
    } else if (msg.t === 'hi') {
      this.id = msg.id;
      this.clockOffset = msg.now - Date.now();
      this.retryDelay = 2000;
      this.clearActions();
      this.game.world.unpack(msg.w);
      msg.players.forEach((p) => this.addPlayer(p));
      this.game.eventLogger.logSystem(`Conectado a la sala (${this.players.size + 1} en línea)`);
    } else if (msg.t === 'join') {
      this.addPlayer(msg.p);
      this.game.eventLogger.logSystem('Entró otro piloto');
    } else if (msg.t === 's') {
      this.addSnapshot(msg);
    } else if (msg.t === 'bye') {
      this.removePlayer(msg.id);
      this.game.eventLogger.logSystem('Un piloto salió');
    }
  }
  addPlayer(p) {
    if (this.players.has(p.id)) return;
    const ship = this.createShip(p.ship, p.id);
    ship.position.set(p.x, 5, p.z);
    ship.rotation.y = p.r;
    this.game.scene.add(ship);
    this.players.set(p.id, { ship, health: p.h, snaps: [{ time: performance.now(), x: p.x, z: p.z, r: p.r }] });
  }
  removePlayer(id) {
    const player = this.players.get(id);
    if (!player) return;
    this.game.removeMesh(player.ship);
    this.players.delete(id);
  }
  createShip(shipType, id) {
    const ship = ShipFactory.create(shipType);
    const hue = hashStringToHue(id);
    ship.traverse((child) => {
      if (!child.isMesh) return;
      child.material.color.multiplyScalar(0.7);
      child.material.emissive?.setHSL(hue, 0.5, 0.3);
    });
    return ship;
  }
  addSnapshot(msg) {
    const player = this.players.get(msg.id);
    if (!player) return;
    player.health = msg.h;
    const now = performance.now();
    const last = player.snaps[player.snaps.length - 1];
    // Quien está quieto no envía nada: se repite la última posición para no interpolar toda la pausa
    if (now - last.time > 250) player.snaps.push({ ...last, shot: 0, time: now - 100 });
    player.snaps.push({ time: now, x: msg.x, z: msg.z, r: msg.r, shot: msg.f });
    if (player.snaps.length > 30) player.snaps.shift();
  }
  // Un solo mensaje con posición, vida y disparo, como máximo cada CONFIG.net.sendEvery pasos
  getState() {
    const { position, rotation } = this.game.playerShip;
    return {
      x: +position.x.toFixed(1),
      z: +position.z.toFixed(1),
      r: +rotation.y.toFixed(2),
      h: Math.ceil((this.game.player.health / this.game.stats.health) * 1000), // milésimas de la vida máxima
      l: this.game.landingState === 'none' ? 0 : 1
    };
  }

  update(tick) {
    if (this.idle && this.game.playerVelocity.length() > 0.1) this.connect();
    if (!this.connected) return;
    if (tick % CONFIG.net.sendEvery === 0) this.flush();
    this.interpolate();
  }
  interpolate() {
    const time = performance.now() - CONFIG.net.delay;
    this.players.forEach(({ ship, snaps }) => {
      while (snaps.length > 1 && snaps[1].time <= time) {
        snaps.shift();
        const { shot, x, z, r } = snaps[0];
        if (shot) this.game.showRemoteShot(shot, x, z, r);
      }
      const [a, b] = snaps;
      if (!b) {
        ship.position.set(a.x, 5, a.z);
        ship.rotation.y = a.r;
        return;
      }
      const k = Math.max(0, Math.min(1, (time - a.time) / (b.time - a.time || 1)));
      ship.position.set(a.x + (b.x - a.x) * k, 5, a.z + (b.z - a.z) * k);
      const turn = Math.atan2(Math.sin(b.r - a.r), Math.cos(b.r - a.r));
      ship.rotation.y = a.r + turn * k;
    });
  }
  // Las órbitas salen del reloj del servidor: todos ven los planetas en el mismo lugar sin enviar mensajes
  worldTicks() {
    return (Date.now() + this.clockOffset - Date.UTC(2026, 11, 1)) / STEP;
  }
  getPlayerPositions() {
    return [...this.players].map(([id, p]) => ({ id, position: p.ship.position, health: p.health }));
  }
  disconnect() {
    clearTimeout(this.retryTimer);
    if (!this.ws) return;
    this.ws.onclose = null;
    this.ws.close();
    this.reset();
  }
  reset() {
    this.ws = null;
    this.id = null;
    this.lastSent = '';
    [...this.players.keys()].forEach((id) => this.removePlayer(id));
  }

  clearActions() {
    this.pendingShot = 0;
    this.hits = new Map();
    this.pulls = new Map();
    this.disabled = new Set();
  }

  hit(id, damage) {
    this.hits.set(id, (this.hits.get(id) || 0) + damage);
  }

  pull(id, amount) {
    this.pulls.set(id, (this.pulls.get(id) || 0) + amount);
  }

  flush() {
    if (!this.connected) return;
    const actions = {};
    if (this.pendingShot) actions.f = this.pendingShot;
    if (this.hits.size) actions.k = [...this.hits].map(([id, damage]) => [id, Math.round(damage)]);
    if (this.pulls.size) actions.p = [...this.pulls].map(([id, amount]) => [id, +amount.toFixed(1)]);
    if (this.disabled.size) actions.m = [...this.disabled];
    const state = JSON.stringify({ t: 's', ...this.getState(), ...actions });
    if (state !== this.lastSent || Object.keys(actions).length) {
      this.ws.send(state);
      this.lastSent = state;
    }
    this.clearActions();
  }
}
class MinimapManager {
  constructor() {
    this.canvas = document.getElementById('minimapCanvas');
    this.ctx = this.canvas.getContext('2d');
    this.expanded = !1;
    this.waypoint = null;
    this.setupEvents();
  }

  setupEvents() {
    document.getElementById('minimapToggle').addEventListener('click', () => this.toggleExpanded());
    this.canvas.addEventListener('click', (e) => {
      if (this.expanded) this.setWaypoint(e);
      else this.toggleExpanded();
    });
  }

  updateWaypoint() {
    if (!this.waypoint?.planet) return;
    this.waypoint.x = this.waypoint.planet.center.x;
    this.waypoint.z = this.waypoint.planet.center.z;
  }
  setWaypoint(event) {
    const rect = this.canvas.getBoundingClientRect();
    const view = this.getView(game.playerShip.position);
    const x = (((event.clientX - rect.left) / rect.width - 0.5) * view.size) / view.scale + view.x;
    const z = (((event.clientY - rect.top) / rect.height - 0.5) * view.size) / view.scale + view.z;
    let planet = null;
    let nearest = Infinity;
    game.planets.forEach((candidate) => {
      const distance = Math.hypot(x - candidate.center.x, z - candidate.center.z);
      if (!candidate.body || distance > candidate.config.radius + 25 || distance > nearest) return;
      nearest = distance;
      planet = candidate;
    });
    this.waypoint = planet
      ? { x: planet.center.x, z: planet.center.z, planet, type: 'planet' }
      : { x, z, type: 'static' };
    game.showWaypointSetFeedback(event.clientX, event.clientY);
  }
  toggleExpanded() {
    this.expanded = !this.expanded;
    const minimap = document.getElementById('minimap');
    const toggle = document.getElementById('minimapToggle');
    if (this.expanded) {
      minimap.classList.add('expanded');
      toggle.textContent = '⊟';
      this.canvas.width = this.canvas.height = 300;
    } else {
      minimap.classList.remove('expanded');
      toggle.textContent = '⊞';
      this.canvas.width = this.canvas.height = 120;
    }
  }
  update(playerPos, playerAngle, planets, enemies, otherPlayers, conquered) {
    const { ctx, expanded } = this;
    const view = this.getView(playerPos);
    const { size, scale } = view;
    const toMap = (x, z) => [(x - view.x) * scale + size / 2, (z - view.z) * scale + size / 2];
    const circle = (x, z, radius) => {
      const [mapX, mapY] = toMap(x, z);
      ctx.beginPath();
      ctx.arc(mapX, mapY, radius, 0, Math.PI * 2);
    };

    ctx.clearRect(0, 0, size, size);
    ctx.fillStyle = 'rgba(0, 0, 20, 0.9)';
    ctx.fillRect(0, 0, size, size);

    // Zona segura y límite del mapa
    ctx.lineWidth = 1;
    ctx.fillStyle = 'rgba(0, 255, 136, 0.12)';
    circle(0, 0, QFWorld.SAFE_RADIUS * scale);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 71, 87, 0.7)';
    circle(0, 0, QFWorld.MAP_RADIUS * scale);
    ctx.stroke();

    planets.forEach((planet) => {
      const { center, body, config } = planet;
      if (expanded && body) {
        ctx.strokeStyle = 'rgba(150, 150, 150, 0.35)';
        ctx.setLineDash([4, 4]);
        circle(0, 0, body.config.distance * scale);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      const radius = Math.max(3, config.radius * scale * (expanded ? 1 : 0.3));
      ctx.fillStyle = `#${config.color.toString(16).padStart(6, '0')}`;
      circle(center.x, center.z, radius);
      ctx.fill();
      if (body && conquered.includes(body.config.name)) {
        ctx.strokeStyle = '#00ff88';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.lineWidth = 1;
      }
      if (expanded && body) {
        const [x, y] = toMap(center.x, center.z);
        ctx.fillStyle = '#ffffff';
        ctx.font = '10px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`${body.config.name} (${body.index + 1})`, Math.max(50, Math.min(size - 50, x)), y - radius - 5);
      }
    });

    enemies.forEach((enemy) => {
      if (enemy.health <= 0) return;
      const { x, z } = enemy.mesh.position;
      ctx.fillStyle = enemy.data.boss ? '#ff00ff' : enemy.attacking ? '#ff4757' : '#ff9f43';
      circle(x, z, enemy.data.boss ? 4 : expanded ? 1 : 2);
      ctx.fill();
    });

    otherPlayers.forEach((player) => {
      ctx.fillStyle = `hsl(${hashStringToHue(player.id) * 360}, 70%, 60%)`;
      ctx.strokeStyle = '#ffffff';
      circle(player.position.x, player.position.z, 3);
      ctx.fill();
      ctx.stroke();
      const [x, y] = toMap(player.position.x, player.position.z);
      ctx.fillStyle = 'rgba(255, 0, 0, 0.8)';
      ctx.fillRect(x - 6, y - 8, 12, 2);
      ctx.fillStyle = 'rgba(0, 255, 0, 0.8)';
      ctx.fillRect(x - 6, y - 8, 12 * (player.health / 1000), 2);
    });

    const [playerX, playerY] = toMap(playerPos.x, playerPos.z);
    if (this.waypoint) {
      ctx.fillStyle = '#feca57';
      ctx.strokeStyle = '#ffffff';
      circle(this.waypoint.x, this.waypoint.z, 3);
      ctx.fill();
      ctx.stroke();
      const dx = this.waypoint.x - playerPos.x;
      const dz = this.waypoint.z - playerPos.z;
      if (!expanded && Math.hypot(dx, dz) > 5) {
        // Flecha en el borde, apuntando al destino
        const angle = Math.atan2(dx, dz);
        const x = playerX + Math.sin(angle) * size * 0.4;
        const y = playerY + Math.cos(angle) * size * 0.4;
        ctx.fillStyle = '#feca57';
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - 8 * Math.sin(angle + 0.5), y - 8 * Math.cos(angle + 0.5));
        ctx.lineTo(x - 8 * Math.sin(angle - 0.5), y - 8 * Math.cos(angle - 0.5));
        ctx.fill();
      }
    }

    ctx.fillStyle = ctx.strokeStyle = '#00f2fe';
    circle(playerPos.x, playerPos.z, expanded ? 3 : 4);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(playerX, playerY);
    ctx.lineTo(playerX + Math.sin(playerAngle) * 8, playerY + Math.cos(playerAngle) * 8);
    ctx.stroke();
  }
  clearWaypoint() {
    this.waypoint = null;
  }

  getView(playerPos) {
    if (this.expanded) return { size: 300, scale: 140 / QFWorld.MAP_RADIUS, x: 0, z: 0 };
    return { size: 120, scale: 0.3, x: playerPos.x, z: playerPos.z };
  }
}
class AudioManager {
  constructor() {
    this.initialized = false;
    this.audioContext = null;
    this.audioBuffer = null;
    this.masterGain = null;
    this.lastDamageTime = 0;
    // Sprite definitions (start time in seconds, duration in seconds)
    this.spriteMap = {
      blaster: [0, 0.132],
      enemyShot: [0.392, 0.628],
      scatter: [0.63, 1.372],
      shotgun: [0.242, 0.553],
      laser: [4.252, 4.425],
      explosion: [1.996, 2.527],
      damage: [3.092, 3.542],
      collision: [6.144, 6.53],
      enemyHit: [2.538, 3.034],
      weaponSwitch: [5.278, 5.573],
      powerUp: [5.278, 5.573],
      mine: [5.278, 5.573],
      landing: [5.607, 7.007],
      takeoff: [7.112, 8.414]
    };

    // Sound management
    this.activeSounds = new Map();
    this.maxConcurrentSounds = {
      blaster: 3,
      enemyShot: 4,
      explosion: 2,
      collision: 1
    };

    // Timing constraints
    this.lastCollisionTime = 0;
    this.lastBlasterTime = 0;
    this.lastEnemyShotTime = 0;

    // Laser state
    this.laserActive = false;
    this.laserSource = null;
    this.laserGain = null;

    // Volume settings
    this.masterVolume = 0.7;
    this.sfxVolume = 0.7;

    this.setup();
  }

  async setup() {
    try {
      // Initialize Web Audio Context
      this.audioContext = new (window.AudioContext || window.webkitAudioContext)();

      // Create master gain node
      this.masterGain = this.audioContext.createGain();
      this.masterGain.gain.value = this.masterVolume;
      this.masterGain.connect(this.audioContext.destination);

      // Load audio file
      await this.loadAudioFile('sfx-sprite.mp3');
    } catch (error) {
      console.warn('Audio setup failed:', error);
    }
  }

  async loadAudioFile(url) {
    try {
      const response = await fetch(url);
      const arrayBuffer = await response.arrayBuffer();
      this.audioBuffer = await this.audioContext.decodeAudioData(arrayBuffer);
    } catch (error) {
      console.warn('Failed to load audio file:', error);
      throw error;
    }
  }

  async start() {
    if (!this.initialized) {
      try {
        // Resume context if suspended (required for mobile)
        if (this.audioContext.state === 'suspended') {
          await this.audioContext.resume();
        }
        this.initialized = true;
      } catch (error) {
        console.warn('Audio start failed:', error);
      }
    }
  }

  createSpatialAudioSource(spriteName, sourcePos = null, listenerPos = null, baseVolume = 1.0) {
    if (!this.audioBuffer || !this.initialized) return null;

    const sprite = this.spriteMap[spriteName];
    if (!sprite) {
      console.warn(`Sprite '${spriteName}' not found`);
      return null;
    }

    // Create audio nodes
    const source = this.audioContext.createBufferSource();
    const gainNode = this.audioContext.createGain();
    const pannerNode = this.audioContext.createPanner();

    // Configure source
    source.buffer = this.audioBuffer;

    // Configure panner for 3D spatial audio
    pannerNode.panningModel = 'HRTF';
    pannerNode.distanceModel = 'inverse';
    pannerNode.refDistance = 10;
    pannerNode.maxDistance = 200;
    pannerNode.rolloffFactor = 2;
    pannerNode.coneInnerAngle = 360;
    pannerNode.coneOuterAngle = 0;
    pannerNode.coneOuterGain = 0;

    // Calculate spatial positioning and volume
    let finalVolume = baseVolume * this.sfxVolume;

    if (sourcePos && listenerPos) {
      // Set 3D position
      pannerNode.positionX.value = sourcePos.x;
      pannerNode.positionY.value = sourcePos.y;
      pannerNode.positionZ.value = sourcePos.z;

      // Calculate distance-based volume
      const distance = sourcePos.distanceTo(listenerPos);
      const maxDistance = 100;
      if (distance >= maxDistance) {
        finalVolume = 0;
      } else {
        const spatialVolume = Math.max(0, 1 - distance / maxDistance);
        finalVolume *= spatialVolume;
      }

      // Set listener position (assuming listener is always at origin in local space)
      if (this.audioContext.listener.positionX) {
        this.audioContext.listener.positionX.value = listenerPos.x;
        this.audioContext.listener.positionY.value = listenerPos.y;
        this.audioContext.listener.positionZ.value = listenerPos.z;
      } else {
        // Fallback for older browsers
        this.audioContext.listener.setPosition(listenerPos.x, listenerPos.y, listenerPos.z);
      }
    }

    // Set volume
    gainNode.gain.value = finalVolume;

    // Connect nodes
    if (sourcePos && listenerPos) {
      source.connect(pannerNode);
      pannerNode.connect(gainNode);
    } else {
      source.connect(gainNode);
    }
    gainNode.connect(this.masterGain);

    return { source, gainNode, pannerNode };
  }

  playSprite(spriteName, sourcePos = null, listenerPos = null, baseVolume = 1.0, loop = false) {
    if (!this.initialized || !this.audioBuffer) return null;

    const sprite = this.spriteMap[spriteName];
    if (!sprite) return null;

    // Check concurrent sound limits
    if (!this.canPlaySound(spriteName)) return null;

    const audioNodes = this.createSpatialAudioSource(spriteName, sourcePos, listenerPos, baseVolume);
    if (!audioNodes) return null;

    const { source, gainNode } = audioNodes;
    const [startTime, endTime] = sprite;
    const duration = endTime - startTime;

    // Configure playback
    source.loop = loop;
    if (loop) {
      source.loopStart = startTime;
      source.loopEnd = startTime + duration;
    }

    // Start playback
    source.start(0, startTime, loop ? undefined : duration);

    // Track the sound
    const soundId = this.generateSoundId();
    this.trackSound(spriteName, soundId);

    // También en los sonidos en bucle: onended se dispara al llamar a stop()
    source.onended = () => {
      this.removeSoundFromTracking(spriteName, soundId);
    };

    return { source, gainNode, soundId };
  }

  generateSoundId() {
    return Date.now() + Math.random();
  }

  canPlaySound(soundType) {
    const maxConcurrent = this.maxConcurrentSounds[soundType] || 1;
    const activeSoundsOfType = this.activeSounds.get(soundType) || [];
    return activeSoundsOfType.length < maxConcurrent;
  }

  trackSound(soundType, soundId) {
    if (!this.activeSounds.has(soundType)) {
      this.activeSounds.set(soundType, []);
    }
    this.activeSounds.get(soundType).push(soundId);
  }

  removeSoundFromTracking(soundType, soundId) {
    const sounds = this.activeSounds.get(soundType);
    if (sounds) {
      const index = sounds.indexOf(soundId);
      if (index > -1) {
        sounds.splice(index, 1);
      }
    }
  }

  // Public API methods (maintaining compatibility with existing code)
  playBlaster(sourcePos = null, listenerPos = null) {
    if (!this.initialized) return;

    const currentTime = Date.now();
    if (currentTime - this.lastBlasterTime < 50) return;
    this.lastBlasterTime = currentTime;

    this.playSprite('blaster', sourcePos, listenerPos, 0.7);
  }

  playEnemyShot(sourcePos = null, listenerPos = null) {
    if (!this.initialized) return;

    const currentTime = Date.now();
    if (currentTime - this.lastEnemyShotTime < 30) return;
    this.lastEnemyShotTime = currentTime;

    this.playSprite('enemyShot', sourcePos, listenerPos, 0.6);
  }

  playExplosion(size = 1, sourcePos = null, listenerPos = null) {
    if (!this.initialized) return;

    const volume = Math.min(size * 0.7, 1.0);
    this.playSprite('explosion', sourcePos, listenerPos, volume);
  }

  playCollision(sourcePos = null, listenerPos = null) {
    if (!this.initialized) return;
    const currentTime = Date.now();
    if (currentTime - this.lastCollisionTime < 300) return;
    this.lastCollisionTime = currentTime;
    this.playSprite('collision', sourcePos, listenerPos, 0.8);
  }
  playDamage(sourcePos = null, listenerPos = null) {
    if (!this.initialized) return;
    const currentTime = Date.now();
    if (currentTime - this.lastDamageTime < 200) return; // Changed from lastCollisionTime
    this.lastDamageTime = currentTime; // Changed from lastCollisionTime
    this.playSprite('damage', sourcePos, listenerPos, 0.7);
  }

  playLaser() {
    if (!this.initialized || this.laserActive) return;

    try {
      const audioNodes = this.playSprite('laser', null, null, 0.5, true);
      if (audioNodes) {
        this.laserActive = true;
        this.laserSource = audioNodes.source;
        this.laserGain = audioNodes.gainNode;
      }
    } catch (e) {
      this.laserActive = false;
    }
  }

  stopLaser() {
    if (!this.initialized || !this.laserActive || !this.laserSource) return;

    try {
      this.laserSource.stop();
      this.laserActive = false;
      this.laserSource = null;
      this.laserGain = null;
    } catch (e) {
      this.laserActive = false;
    }
  }

  playScatter() {
    if (this.initialized) {
      this.playSprite('scatter', null, null, 0.6);
    }
  }

  playShotgun() {
    if (this.initialized) {
      this.playSprite('shotgun', null, null, 0.7);
    }
  }

  playEnemyHit() {
    if (this.initialized) {
      this.playSprite('enemyHit', null, null, 0.5);
    }
  }

  playWeaponSwitch() {
    if (this.initialized) {
      this.playSprite('weaponSwitch', null, null, 0.6);
    }
  }

  playPowerUp() {
    if (this.initialized) {
      this.playSprite('powerUp', null, null, 0.6);
    }
  }

  playMine() {
    if (this.initialized) {
      this.playSprite('mine', null, null, 0.5);
    }
  }

  playLanding() {
    if (this.initialized) {
      this.playSprite('landing', null, null, 0.7);
    }
  }

  playTakeoff() {
    if (this.initialized) {
      this.playSprite('takeoff', null, null, 0.7);
    }
  }

  // Volume controls
  setMasterVolume(volume) {
    this.masterVolume = Math.max(0, Math.min(1, volume));
    if (this.masterGain) {
      this.masterGain.gain.value = this.masterVolume;
    }
  }

  setSFXVolume(volume) {
    this.sfxVolume = Math.max(0, Math.min(1, volume));
  }

  mute() {
    if (this.masterGain) {
      this.masterGain.gain.value = 0;
    }
  }

  unmute() {
    if (this.masterGain) {
      this.masterGain.gain.value = this.masterVolume;
    }
  }

  // Legacy compatibility methods (empty implementations to maintain interface)

  dispose() {
    try {
      this.stopLaser();

      // Stop all active sounds
      this.activeSounds.clear();

      if (this.audioContext && this.audioContext.state !== 'closed') {
        this.audioContext.close();
      }

      this.audioContext = null;
      this.audioBuffer = null;
      this.masterGain = null;
      this.initialized = false;
    } catch (error) {
      console.warn('Audio disposal error:', error);
    }
  }
}
class EventLogger {
  constructor() {
    this.events = [];
    this.maxEvents = 50; // Keep last 50 events
    this.visible = false;
    this.createEventPanel();
  }

  createEventPanel() {
    // Create the events panel HTML
    const eventsPanel = document.createElement('div');
    eventsPanel.id = 'eventsPanel';
    eventsPanel.innerHTML = `
                  <div id="eventsHeader">
                      <span>EVENTOS</span>
                      <button id="eventsToggle">×</button>
                  </div>
                  <div id="eventsContent"></div>
              `;

    // Add CSS styles
    const style = document.createElement('style');
    style.textContent = `
                  #eventsPanel {
                      position: fixed;
                      top: 20px;
                      right: 20px;
                      visibility: hidden;
                      max-width: calc(100vw - 40px);
                      max-height: calc(100vh - 40px);
                      opacity: 0;
                      width: 300px;
                      height: 400px;
                      background: rgba(0, 0, 0, 0.9);
                      border: 2px solid rgba(0, 242, 254, 0.6);
                      border-radius: 10px;
                      z-index: 1000;
                      transition: opacity 0.3s, visibility 0.3s;
                      font-family: 'Courier New', monospace;
                      overflow: hidden;
                      backdrop-filter: blur(5px);
                  }

                  #eventsPanel.visible {
                      visibility: visible;
                      opacity: 1;
                  }

                  #eventsHeader {
                      background: rgba(0, 242, 254, 0.2);
                      padding: 10px;
                      display: flex;
                      justify-content: space-between;
                      align-items: center;
                      color: #00f2fe;
                      font-weight: bold;
                      font-size: 14px;
                  }

                  #eventsToggle {
                      background: none;
                      border: none;
                      color: #00f2fe;
                      font-size: 18px;
                      cursor: pointer;
                      width: 20px;
                      height: 20px;
                      display: flex;
                      align-items: center;
                      justify-content: center;
                  }

                  #eventsContent {
                      height: calc(100% - 44px);
                      overflow-y: auto;
                      padding: 10px;
                      scrollbar-width: thin;
                      scrollbar-color: rgba(0, 242, 254, 0.6) transparent;
                  }

                  #eventsContent::-webkit-scrollbar {
                      width: 6px;
                  }

                  #eventsContent::-webkit-scrollbar-track {
                      background: transparent;
                  }

                  #eventsContent::-webkit-scrollbar-thumb {
                      background: rgba(0, 242, 254, 0.6);
                      border-radius: 3px;
                  }

                  .event-entry {
                      margin-bottom: 8px;
                      padding: 6px 8px;
                      border-left: 3px solid #00f2fe;
                      background: rgba(0, 242, 254, 0.1);
                      border-radius: 4px;
                      font-size: 12px;
                      line-height: 1.4;
                      color: #e0e0e0;
                      animation: eventFadeIn 0.3s ease-in;
                  }

                  .event-timestamp {
                      color: #888;
                      font-size: 10px;
                      display: block;
                      margin-bottom: 2px;
                  }

                  .event-content {
                      color: #fff;
                  }

                  .event-enemy-defeated {
                      border-left-color: #feca57;
                      background: rgba(254, 202, 87, 0.1);
                  }

                  .event-system {
                      border-left-color: #a55eea;
                      background: rgba(165, 94, 234, 0.1);
                  }

                  @keyframes eventFadeIn {
                      from { opacity: 0; transform: translateX(10px); }
                      to { opacity: 1; transform: translateX(0); }
                  }

                  /* Toggle button when panel is closed */
                  #eventsOpenBtn {
                      position: fixed;
                      top: 152px;
                      right: 20px;
                      background: rgba(0, 242, 254, 0.2);
                      border: 2px solid rgba(0, 242, 254, 0.6);
                      color: #00f2fe;
                      padding: 8px 12px;
                      border-radius: 5px;
                      cursor: pointer;
                      font-family: 'Courier New', monospace;
                      font-size: 12px;
                      z-index: 999;
                      transition: all 0.3s ease;
                  }

                  #eventsOpenBtn:hover {
                      background: rgba(0, 242, 254, 0.4);
                      transform: scale(1.05);
                  }

                  #eventsOpenBtn.hidden {
                      display: none;
                  }
              `;

    document.head.appendChild(style);
    document.body.appendChild(eventsPanel);

    // Create open button
    const openBtn = document.createElement('button');
    openBtn.id = 'eventsOpenBtn';
    openBtn.textContent = 'EVENTOS';
    document.body.appendChild(openBtn);

    // Setup event listeners
    this.setupEventListeners();
  }

  setupEventListeners() {
    ['eventsToggle', 'eventsOpenBtn'].forEach((id) => {
      const btn = document.getElementById(id);
      btn.addEventListener('click', () => {
        this.togglePanel();
        btn.blur(); // si queda con foco, la barra espaciadora lo activa al disparar
      });
    });
  }

  togglePanel() {
    this.visible = !this.visible;
    const panel = document.getElementById('eventsPanel');
    const openBtn = document.getElementById('eventsOpenBtn');

    panel.classList.toggle('visible', this.visible);
    openBtn.classList.toggle('hidden', this.visible);
  }

  logEvent(message, type = 'system') {
    const timestamp = new Date().toLocaleTimeString();
    const event = {
      id: Date.now() + Math.random(),
      message,
      type,
      timestamp
    };

    this.events.unshift(event);

    // Limit events array size
    if (this.events.length > this.maxEvents) {
      this.events = this.events.slice(0, this.maxEvents);
    }

    this.updateDisplay();
  }

  updateDisplay() {
    const content = document.getElementById('eventsContent');
    if (!content) return;
    content.replaceChildren(
      ...this.events.map((event) => {
        const entry = document.createElement('div');
        entry.className = `event-entry event-${event.type}`;
        const time = document.createElement('span');
        time.className = 'event-timestamp';
        time.textContent = event.timestamp;
        const text = document.createElement('div');
        text.className = 'event-content';
        text.textContent = event.message;
        entry.append(time, text);
        return entry;
      })
    );
    content.scrollTop = 0;
  }

  // Convenience methods for different event types

  logEnemyDefeated(enemy) {
    this.logEvent(`⚡ ${enemy.name} eliminado`, 'enemy-defeated');
  }

  logSystem(message) {
    this.logEvent(`📡 ${message}`, 'system');
  }
}
// Naves del jugador. weapon: arma con la que empieza, además del Blaster
const SHIPS = {
  player: { name: 'Pionera', health: 1000, shield: 300, energy: 100, speed: 1, weapon: 8 },
  fighter: { name: 'Caza', health: 900, shield: 250, energy: 110, speed: 1.1, weapon: 2 },
  interceptor: { name: 'Interceptor', health: 700, shield: 350, energy: 100, speed: 1.25, weapon: 7 },
  heavy: { name: 'Pesado', health: 1600, shield: 400, energy: 90, speed: 0.75, weapon: 3 },
  scout: { name: 'Explorador', health: 600, shield: 250, energy: 130, speed: 1.4, weapon: 6 },
  purplediamond: { name: 'Diamante', health: 900, shield: 500, energy: 110, speed: 0.95, weapon: 5 },
  doradito: { name: 'Doradito', health: 800, shield: 300, energy: 140, speed: 1.1, weapon: 4 }
};
// Mejoras del taller: cada nivel suma step a la base
const UPGRADES = {
  damage: { name: 'Daño', step: 0.15, detail: '+15% de daño' },
  rate: { name: 'Cadencia', step: 0.08, detail: '8% menos entre disparos' },
  shield: { name: 'Escudo', step: 0.2, detail: '+20% de escudo' },
  engine: { name: 'Motor', step: 0.06, detail: '+6% de velocidad' }
};
const UPGRADE_COSTS = [40, 80, 150, 260, 420];
const WEAPON_PRICE = 350;

// Qué ofrece cada planeta al aterrizar. Misiones: kill (derribar), visit (aterrizar en), boss (vencer al jefe de)
const PLANET_SERVICES = {
  'Asteria Prime': {
    workshop: true,
    missions: [
      { id: 'asteria-1', text: 'Derriba 8 naves enemigas.', type: 'kill', count: 8, reward: 80 },
      {
        id: 'asteria-2',
        text: 'Sigue el rastro del contrabando: aterriza en Helion IV.',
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
        text: 'Lleva las muestras criogénicas a Pyrrhos.',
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
        text: 'Explora la tormenta: aterriza en Tempest Major.',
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
        text: 'Lleva los registros de gas a Asteria Prime.',
        type: 'visit',
        target: 'Asteria Prime',
        reward: 400
      }
    ]
  }
};

// Progreso del jugador, guardado en este navegador
class Progress {
  static KEY = 'quantumfrontier-v1';
  constructor(ship = 'player') {
    this.ship = ship;
    this.score = 0;
    this.scrap = 0;
    this.weapons = [1, SHIPS[ship].weapon].sort();
    this.upgrades = { damage: 0, rate: 0, shield: 0, engine: 0 };
    this.visited = []; // planetas visitados, para los textos de la historia
    this.conquered = []; // planetas con el jefe vencido: se puede aterrizar aunque vuelva la guardia
    this.mission = null; // { id, planet, done }
  }
  static load() {
    let data;
    try {
      data = JSON.parse(localStorage.getItem(this.KEY));
    } catch {
      return null;
    }
    if (!data || !Object.hasOwn(SHIPS, data.ship)) return null;
    const progress = new Progress(data.ship);
    const number = (value, max) => (Number.isFinite(value) ? Math.max(0, Math.min(max, Math.floor(value))) : 0);
    const names = (list) => (Array.isArray(list) ? list.filter((name) => typeof name === 'string') : []);
    progress.score = number(data.score, 1e9);
    progress.scrap = number(data.scrap, 1e9);
    if (Array.isArray(data.weapons)) {
      progress.weapons = [...new Set([...progress.weapons, ...data.weapons.filter((id) => WEAPONS[id])])].sort();
    }
    Object.keys(UPGRADES).forEach((key) => {
      progress.upgrades[key] = number(data.upgrades?.[key], UPGRADE_COSTS.length);
    });
    progress.visited = names(data.visited);
    progress.conquered = names(data.conquered);
    if (data.mission && Progress.findMission(data.mission)) {
      progress.mission = { id: data.mission.id, planet: data.mission.planet, done: number(data.mission.done, 1000) };
    }
    return progress;
  }
  save() {
    try {
      localStorage.setItem(Progress.KEY, JSON.stringify(this));
    } catch {
      // sin almacenamiento (modo privado): se juega igual, sin guardar
    }
  }
  static findMission({ id, planet }) {
    return PLANET_SERVICES[planet]?.missions.find((mission) => mission.id === id);
  }
  // Valores finales de la nave con sus mejoras
  getStats() {
    const ship = SHIPS[this.ship];
    const { damage, rate, shield, engine } = this.upgrades;
    return {
      health: ship.health,
      shield: Math.round(ship.shield * (1 + shield * UPGRADES.shield.step)),
      energy: ship.energy,
      speed: ship.speed * (1 + engine * UPGRADES.engine.step),
      damage: 1 + damage * UPGRADES.damage.step,
      cooldown: 1 - rate * UPGRADES.rate.step
    };
  }
}

// Pestañas que aparecen al aterrizar: Historia, Taller, Tienda y Misiones
class PlanetMenu {
  constructor(game) {
    this.game = game;
    this.tabs = document.getElementById('planetTabs');
    this.story = document.getElementById('dialogueText');
    this.panel = document.getElementById('planetPanel');
    this.scrap = document.getElementById('planetScrap');
  }
  open(planetName) {
    this.planetName = planetName;
    this.services = PLANET_SERVICES[planetName];
    const tabs = [['story', 'Historia']];
    if (this.services.workshop) tabs.push(['workshop', 'Taller']);
    if (this.services.shop) tabs.push(['shop', 'Tienda']);
    tabs.push(['missions', 'Misiones']);
    this.tabs.replaceChildren(
      ...tabs.map(([id, label]) => {
        const button = document.createElement('button');
        button.textContent = label;
        button.dataset.tab = id;
        button.addEventListener('click', () => this.show(id));
        return button;
      })
    );
    this.show('story');
  }
  show(tab) {
    this.tab = tab;
    [...this.tabs.children].forEach((button) => button.classList.toggle('active', button.dataset.tab === tab));
    this.story.hidden = tab !== 'story';
    this.panel.hidden = tab === 'story';
    this.render();
  }
  render() {
    this.scrap.textContent = `Chatarra: ${this.game.progress.scrap}`;
    if (this.tab === 'workshop') this.panel.replaceChildren(...this.workshopRows());
    if (this.tab === 'shop') this.panel.replaceChildren(...this.shopRows());
    if (this.tab === 'missions') this.panel.replaceChildren(...this.missionRows());
  }
  row(title, detail, label, onClick, enabled = true) {
    const row = document.createElement('div');
    row.className = 'planet-row';
    const info = document.createElement('div');
    const name = document.createElement('strong');
    name.textContent = title;
    const text = document.createElement('span');
    text.textContent = detail;
    info.append(name, text);
    row.append(info);
    if (label) {
      const button = document.createElement('button');
      button.textContent = label;
      button.disabled = !enabled;
      button.addEventListener('click', () => {
        onClick();
        this.render();
      });
      row.append(button);
    }
    return row;
  }
  workshopRows() {
    const { upgrades, scrap } = this.game.progress;
    return Object.entries(UPGRADES).map(([key, { name, detail }]) => {
      const level = upgrades[key];
      const cost = UPGRADE_COSTS[level];
      const title = `${name} ${level}/${UPGRADE_COSTS.length}`;
      if (cost === undefined) return this.row(title, 'Nivel máximo');
      return this.row(title, detail, `${cost}`, () => this.game.buyUpgrade(key, cost), scrap >= cost);
    });
  }
  shopRows() {
    const { game } = this;
    const { scrap, weapons } = game.progress;
    const missing = game.stats.health - game.player.health;
    const repair = Math.ceil(missing / 20);
    const rows = [
      missing > 0
        ? this.row(
            'Reparar casco',
            `Recupera ${missing} de vida`,
            `${repair}`,
            () => game.buyRepair(repair),
            scrap >= repair
          )
        : this.row('Reparar casco', 'El casco está intacto')
    ];
    Object.entries(WEAPONS).forEach(([id, { name, detail }]) => {
      if (weapons.includes(Number(id))) return;
      const buy = () => game.buyWeapon(Number(id), WEAPON_PRICE);
      rows.push(this.row(name, detail, `${WEAPON_PRICE}`, buy, scrap >= WEAPON_PRICE));
    });
    return rows;
  }
  missionRows() {
    const { game } = this;
    const { mission } = game.progress;
    const rows = [];
    if (mission) {
      const active = Progress.findMission(mission);
      const count = active.type === 'kill' ? ` (${mission.done}/${active.count})` : '';
      rows.push(this.row('Misión en curso', active.text + count, 'Dejar', () => game.dropMission()));
    }
    this.services.missions.forEach((item) => {
      if (mission?.id === item.id) return;
      const accept = () => game.acceptMission(item.id, this.planetName);
      rows.push(this.row(`Paga ${item.reward} de chatarra`, item.text, 'Aceptar', accept, !mission));
    });
    return rows;
  }
}

// Lo que se ve de un enemigo. La vida, la posición y la conducta están en world.js (data)
class Enemy {
  constructor(data) {
    this.data = data;
    this.id = data.id;
    this.name = data.name;
    this.hitRadius = data.boss ? 8 : 3;
    this.disabled = false;
    this.mesh = ShipFactory.create(data.ship);
    this.mesh.position.set(data.x, 5, data.z);
    if (data.boss) {
      this.mesh.scale.setScalar(2.8);
      this.mesh.traverse((child) => child.material?.emissive?.setHex(0x330808));
    }
  }
  get health() {
    return this.data.hp;
  }
  get attacking() {
    return this.data.state === 1;
  }
  // smooth: en cooperativo las posiciones llegan 10 veces por segundo y hay que suavizarlas
  update(smooth) {
    const { data, mesh } = this;
    const appeared = !mesh.visible && data.hp > 0;
    mesh.visible = data.hp > 0;
    if (!mesh.visible) return;
    const distance = Math.hypot(data.x - mesh.position.x, data.z - mesh.position.z);
    const factor = smooth && !appeared && distance < 30 ? 0.2 : 1;
    mesh.position.x += (data.x - mesh.position.x) * factor;
    mesh.position.z += (data.z - mesh.position.z) * factor;
    const turn = data.r - mesh.rotation.y;
    mesh.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * 0.25;
    const disabled = data.emp > 0;
    if (disabled === this.disabled) return;
    this.disabled = disabled;
    mesh.traverse((child) => child.material?.emissive?.setHex(disabled ? 0x142257 : data.boss ? 0x330808 : 0));
  }
}

class SpaceShooter {
  constructor() {
    this.initializeRenderer();
    this.initializeGameState();
    this.initializeScene();
    this.setupEventListeners();
    this.lastFrame = performance.now();
    this.pendingTime = 0;
    this.animate(this.lastFrame);
  }

  // 2. Add helper method to find planet by name (add to SpaceShooter class)
  findPlanetByName(planetName) {
    return this.planets.find((planet) => planet.body?.config.name === planetName);
  }

  // 3. Add method to show navigation notification (add to SpaceShooter class)
  showNavigationNotification(targetName) {
    this.showNotification(`Ve a: ${targetName}`);
    this.eventLogger.logSystem(`Nuevo objetivo: ${targetName}`);
  }

  updatePlanets() {
    this.planets.forEach((planet) => {
      planet.mesh.rotation.y += 0.004;
      if (!planet.body) return;
      planet.center.set(planet.body.x, 0, planet.body.z);
      planet.mesh.position.copy(planet.center);
    });
  }
  initializeRenderer() {
    this.scene = new THREE.Scene();
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 2000);
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setClearColor(0x000011);
    this.resize();
    document.getElementById('gameContainer').appendChild(this.renderer.domElement);
  }
  spawnAlly(shipType = 'fighter') {
    if (this.allies.length >= CONFIG.maxAllies) return;
    const mesh = ShipFactory.create(shipType);
    const angle = Math.random() * Math.PI * 2;
    const distance = 15 + Math.random() * 10;
    mesh.position.set(
      this.playerShip.position.x + Math.cos(angle) * distance,
      5,
      this.playerShip.position.z + Math.sin(angle) * distance
    );
    this.allies.push({
      mesh,
      health: 100,
      shootCooldown: 0,
      healCooldown: 0,
      followSide: Math.random() < 0.5 ? -1 : 1,
      targetPosition: new THREE.Vector3()
    });
    this.scene.add(mesh);
  }
  calculateFormationPosition(allyIndex) {
    const positions = [
      { side: 0, back: 18 },
      { side: -15, back: 28 },
      { side: 15, back: 28 },
      { side: -25, back: 40 },
      { side: 25, back: 40 },
      { side: 0, back: 45 }
    ];
    const { side, back } = positions[allyIndex % positions.length];
    // El frente de la nave es (sin, cos) de su rotación
    const sin = Math.sin(this.playerShip.rotation.y);
    const cos = Math.cos(this.playerShip.rotation.y);
    return new THREE.Vector3(
      this.playerShip.position.x + side * cos - back * sin,
      5,
      this.playerShip.position.z - side * sin - back * cos
    );
  }
  createWaypointIndicator() {
    this.removeWaypointIndicator();

    // Create a bigger arrow indicator
    const arrowGeometry = new THREE.ConeGeometry(1.2, 4, 8); // CHANGED: bigger size (was 0.5, 2)
    const arrowMaterial = new THREE.MeshBasicMaterial({
      color: 0x6effee,
      transparent: true,
      opacity: 0.8
    });
    this.waypointIndicator = new THREE.Mesh(arrowGeometry, arrowMaterial);
    // REMOVED: this.waypointIndicator.rotation.x = -Math.PI / 2; // Let lookAt handle direction
    this.scene.add(this.waypointIndicator);
  }

  removeWaypointIndicator() {
    if (this.waypointIndicator) {
      this.removeMesh(this.waypointIndicator);
      this.waypointIndicator = null;
    }
  }

  updateWaypointIndicator() {
    const waypoint = this.minimapManager.waypoint;

    if (!waypoint) {
      this.removeWaypointIndicator();
      return;
    }

    // Check if we've reached the waypoint
    const distance = Math.sqrt(
      Math.pow(this.playerShip.position.x - waypoint.x, 2) + Math.pow(this.playerShip.position.z - waypoint.z, 2)
    );

    const reachDistance = waypoint.type === 'planet' ? (waypoint.planet ? waypoint.planet.config.radius + 25 : 20) : 20;

    if (distance < reachDistance) {
      if (this.waypointReachedCooldown <= 0) {
        this.showWaypointReachedNotification(waypoint);
        this.minimapManager.waypoint = null; // Clear waypoint
        this.removeWaypointIndicator();
        this.waypointReachedCooldown = 180; // 3 second cooldown
      }
      return;
    }

    // Create indicator if it doesn't exist
    if (!this.waypointIndicator) {
      this.createWaypointIndicator();
    }

    // Position the indicator
    const direction = new THREE.Vector3(
      waypoint.x - this.playerShip.position.x,
      0,
      waypoint.z - this.playerShip.position.z
    ).normalize();

    // Place indicator in front of player
    const indicatorDistance = 8;
    this.waypointIndicator.position.copy(this.playerShip.position);
    this.waypointIndicator.position.add(direction.multiplyScalar(indicatorDistance));
    this.waypointIndicator.position.y = 6;

    // Point toward waypoint
    // Point toward waypoint - UPDATED FOR PROPER DIRECTION
    const waypointTarget = new THREE.Vector3(waypoint.x, this.waypointIndicator.position.y, waypoint.z);
    this.waypointIndicator.lookAt(waypointTarget);
    this.waypointIndicator.rotateX(Math.PI / 2); // ADDED: Adjust for cone orientation

    // Add subtle pulsing animation
    const pulse = 0.8 + 0.2 * Math.sin(Date.now() * 0.005);
    this.waypointIndicator.scale.setScalar(pulse);
  }

  showWaypointReachedNotification(waypoint) {
    const name = waypoint.planet?.config.dialogue?.name;
    this.showNotification(name ? `Llegaste a: ${name}` : 'Llegaste al destino', true);
    this.audioManager.playWeaponSwitch();
  }
  showWaypointSetFeedback(x, y) {
    // Create brief visual feedback for mobile users
    const feedback = document.createElement('div');
    feedback.style.cssText = `
        position: fixed;
        left: ${x}px;
        top: ${y}px;
        width: 20px;
        height: 20px;
        border: 2px solid #feca57;
        border-radius: 50%;
        background: rgba(254, 202, 87, 0.3);
        transform: translate(-50%, -50%);
        z-index: 1001;
        pointer-events: none;
        animation: waypointSetPulse 0.6s ease-out forwards;
    `;

    document.body.appendChild(feedback);

    // Add CSS if not exists
    if (!document.querySelector('#waypointSetStyles')) {
      const style = document.createElement('style');
      style.id = 'waypointSetStyles';
      style.textContent = `
            @keyframes waypointSetPulse {
                0% { transform: translate(-50%, -50%) scale(0.5); opacity: 1; }
                50% { transform: translate(-50%, -50%) scale(1.2); opacity: 0.8; }
                100% { transform: translate(-50%, -50%) scale(2); opacity: 0; }
            }
        `;
      document.head.appendChild(style);
    }

    setTimeout(() => {
      if (document.body.contains(feedback)) {
        document.body.removeChild(feedback);
      }
    }, 600);
  }
  initializeGameState() {
    this.gameStarted = false;
    this.isGameOver = false;
    this.tick = 0;
    this.world = new QFWorld.World();
    this.progress = new Progress();
    this.stats = this.progress.getStats();
    this.player = {
      health: this.stats.health,
      shield: this.stats.shield,
      energy: this.stats.energy,
      currentWeapon: 1,
      effects: { speed: { active: false, endTime: 0 }, damage: { active: false, endTime: 0 } }
    };
    this.playerShip = null;
    this.playerVelocity = new THREE.Vector3();
    this.selectedShipType = 'player';
    this.keys = {};
    this.touchControls = { moveX: 0, moveY: 0, firing: false };
    this.fireQueued = false;
    this.nextShot = {};
    this.collisionCooldown = 0;
    this.planetHitCooldown = 0;
    this.limitCooldown = 0;
    this.shieldDelay = 0;

    this.planets = [];
    this.enemies = [];
    this.allies = [];
    this.bullets = [];
    this.enemyBullets = [];
    this.zones = [];
    this.artifacts = [];
    this.mines = [];
    this.empBursts = [];
    this.homingMissiles = [];
    this.explosions = [];
    this.trails = [];
    this.laserBeam = null;
    this.tractorBeam = null;

    this.landingState = 'none'; // none, landing, landed, taking_off
    this.landingTarget = null;
    this.landingStartPos = null;
    this.landingStartTime = 0;
    this.landingProgress = 0;
    this.landingDuration = 5000;
    this.takeoffDirection = null;
    this.landingGlow = null;
    this.originalPlayerMaterials = null;
    this.landingPrompts = new Map();
    this.typewriterSpeed = 7;
    this.typewriterTimer = null;

    this.waypointIndicator = null;
    this.waypointReachedCooldown = 0;
    this.previewRenderer = null;

    this.audioManager = new AudioManager();
    this.minimapManager = new MinimapManager();
    this.eventLogger = new EventLogger();
    this.planetMenu = new PlanetMenu(this);
    this.net = new NetClient(this);
  }
  initializeScene() {
    this.camera.position.set(0, 60, 60);
    this.camera.lookAt(0, 0, 0);
    const ambientLight = new THREE.AmbientLight(0x404040, 0.3);
    this.scene.add(ambientLight);
    const directionalLight = new THREE.DirectionalLight(0xffeedd, 0.8);
    directionalLight.position.set(1, 10, 5);
    this.scene.add(directionalLight);
    this.backgroundManager = new BackgroundManager(this.scene);
    //this.createPlayer();
    this.createPlanets();
    this.createEnemies();
    //this.spawnAlly();
    //this.spawnAlly('i');
    //this.spawnAlly('s');
    //this.spawnAlly('d');
    //this.spawnAlly('p');
    //this.spawnAlly('h');
  }
  createPlayer() {
    if (this.playerShip) this.removeMesh(this.playerShip);
    this.playerShip = ShipFactory.create(this.selectedShipType);
    this.playerShip.userData.shipType = this.selectedShipType;
    this.playerShip.position.copy(this.findSpawnPoint());
    this.scene.add(this.playerShip);
  }
  createPlanets() {
    const sun = PlanetFactory.create(0, null, { radius: 10, color: 0xffdf22, irregularity: 0 });
    const light = new THREE.PointLight(0xffaa00, 1, 1400);
    this.scene.add(light);
    this.planets = [sun, ...this.world.planets.map((body, index) => PlanetFactory.create(index, body))];
    this.planets.forEach((planet) => this.scene.add(planet.mesh));
  }
  createEnemies() {
    this.enemies = this.world.enemies.map((data) => new Enemy(data));
    this.enemies.forEach((enemy) => this.scene.add(enemy.mesh));
  }

  switchWeapon(weaponNumber) {
    if (!this.progress.weapons.includes(weaponNumber)) return;
    this.player.currentWeapon = weaponNumber;
    document.getElementById('currentWeapon').textContent = `${weaponNumber}-${WEAPONS[weaponNumber].name}`;
    document.getElementById('weaponBtn').innerHTML = `W<br>${weaponNumber}`;
    this.stopBeams();
    this.audioManager.playWeaponSwitch();
  }
  cycleWeapon() {
    const { weapons } = this.progress;
    this.switchWeapon(weapons[(weapons.indexOf(this.player.currentWeapon) + 1) % weapons.length]);
  }
  isPlanetLandable({ body }) {
    if (!body) return false;
    if (this.progress.conquered.includes(body.config.name)) return true;
    return this.world.enemies.every((enemy) => enemy.planet !== body || enemy.hp <= 0);
  }
  renderLandingPrompts() {
    this.planets.forEach((planet) => {
      let prompt = this.landingPrompts.get(planet);
      const isVisible =
        this.landingState === 'none' &&
        planet.center.distanceTo(this.playerShip.position) <= 80 &&
        this.isPlanetLandable(planet);
      if (!isVisible) {
        if (prompt) prompt.style.display = 'none';
        return;
      }
      if (!prompt) {
        // Se crea una sola vez por planeta: recrearlo en cada cuadro impedía hacer clic
        prompt = document.createElement('div');
        prompt.className = 'landing-prompt';
        const name = document.createElement('div');
        name.className = 'landing-name';
        name.textContent = this.getPlanetName(planet);
        const button = document.createElement('button');
        button.className = 'landing-button';
        button.textContent = 'Aterrizar [E]';
        // pointerdown y no click: el planeta se mueve y el botón se corre antes de soltar
        button.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          this.startLanding(planet);
        });
        prompt.append(name, button);
        document.getElementById('landingPrompts').appendChild(prompt);
        this.landingPrompts.set(planet, prompt);
      }
      const point = planet.center.clone().project(this.camera);
      prompt.style.display = '';
      prompt.style.left = `${(point.x * 0.5 + 0.5) * window.innerWidth}px`;
      prompt.style.top = `${(point.y * -0.5 + 0.5) * window.innerHeight - 70}px`;
    });
  }
  startLanding(planet = null) {
    if (!this.gameStarted || this.landingState !== 'none') return;
    if (!planet) {
      let nearestDistance = 80;
      this.planets.forEach((candidate) => {
        const distance = candidate.center.distanceTo(this.playerShip.position);
        if (distance >= nearestDistance || !this.isPlanetLandable(candidate)) return;
        nearestDistance = distance;
        planet = candidate;
      });
    }
    if (!planet) return;
    this.stopBeams();
    this.landingState = 'landing';
    this.landingTarget = planet;
    this.landingStartPos = this.playerShip.position.clone();
    this.landingStartTime = Date.now();
    this.playerVelocity.set(0, 0, 0);
    this.makePlayerAlwaysVisible();
    this.createLandingGlow();
    this.audioManager.playLanding();
  }
  updateLanding() {
    if (this.landingState === 'none') return;
    const center = this.landingTarget.center;
    const ship = this.playerShip;
    if (this.landingState === 'landed') {
      // La nave acompaña al planeta en su órbita mientras se lee el diálogo
      ship.position.copy(center);
      this.followPlayer();
      return;
    }
    this.landingProgress = Math.min((Date.now() - this.landingStartTime) / this.landingDuration, 1);
    const progress = this.easeInOutCubic(this.landingProgress);
    if (this.landingState === 'landing') {
      ship.position.lerpVectors(this.landingStartPos, center, progress);
      ship.scale.setScalar(Math.max(0.05, 1 - this.landingProgress * 0.95));
      const radius = this.landingTarget.config.radius;
      const angle = this.landingProgress * 0.3;
      this.camera.position.set(
        center.x + Math.cos(angle) * radius * 2.2,
        center.y + radius * 1.2,
        center.z + Math.sin(angle) * radius * 2.2
      );
      this.camera.lookAt(ship.position);
      if (this.landingProgress >= 1) {
        this.removeLandingGlow();
        this.restorePlayerDepth();
        this.landingState = 'landed';
        this.showDialogue();
      }
    } else {
      const end = center.clone().addScaledVector(this.takeoffDirection, this.landingTarget.config.radius + 20);
      end.y = 5;
      ship.position.lerpVectors(center, end, progress);
      ship.scale.setScalar(0.05 + this.landingProgress * 0.95);
      const cameraStart = new THREE.Vector3(center.x, center.y + 20, center.z + 30);
      this.camera.position.lerpVectors(cameraStart, new THREE.Vector3(end.x, 60, end.z + 60), progress);
      this.camera.lookAt(ship.position);
      if (this.landingProgress >= 1) {
        this.landingState = 'none';
        this.landingTarget = null;
        this.removeLandingGlow();
        this.restorePlayerDepth();
        ship.rotation.y = Math.atan2(this.takeoffDirection.x, this.takeoffDirection.z);
        this.playerVelocity.copy(this.takeoffDirection).multiplyScalar(0.5);
        return;
      }
    }
    this.updateLandingGlowEffect();
  }
  findSafeTakeoffDirection(planetCenter) {
    // Hacia afuera del sol: los planetas no comparten órbita, así que ese lado está libre
    return planetCenter.clone().setY(0).normalize();
  }

  easeInOutCubic(t) {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }

  showDialogue() {
    const name = this.getPlanetName(this.landingTarget);
    const { dialogue } = this.landingTarget.config;
    const image = document.getElementById('planetImage');
    const img = document.createElement('img');
    img.src = dialogue.image;
    img.alt = name;
    img.onerror = () => (image.textContent = '🪐');
    image.replaceChildren(img);
    document.getElementById('dialogueTitle').textContent = name;
    // "Asteria Prime" marca visited_asteria, que es como lo nombran los flagTexts
    const { visited } = this.progress;
    let text = dialogue.baseText;
    const extra = Object.entries(dialogue.flagTexts || {}).find(([flag]) => visited.includes(flag));
    if (extra) text += ' ' + extra[1];
    const flag = `visited_${name.toLowerCase().split(' ')[0]}`;
    if (!visited.includes(flag)) visited.push(flag);
    this.advanceMission('visit', name);
    this.planetMenu.open(name);
    this.typeWriter(text, 'dialogueText');
    document.getElementById('dialogueSystem').classList.remove('hidden');
    this.progress.save();
  }
  typeWriter(text, elementId) {
    const element = document.getElementById(elementId);
    clearInterval(this.typewriterTimer);
    element.textContent = '';
    const start = Date.now();
    this.typewriterTimer = setInterval(() => {
      const index = Math.ceil((Date.now() - start) / this.typewriterSpeed);
      element.textContent = text.slice(0, index);
      element.scrollTop = element.scrollHeight;
      if (index >= text.length) clearInterval(this.typewriterTimer);
    }, this.typewriterSpeed);
  }
  closeDialogue() {
    if (this.landingState !== 'landed') return;
    clearInterval(this.typewriterTimer);
    document.getElementById('dialogueSystem').classList.add('hidden');
    this.landingState = 'taking_off';
    this.landingStartTime = Date.now();
    this.takeoffDirection = this.findSafeTakeoffDirection(this.landingTarget.center);
    this.makePlayerAlwaysVisible();
    this.createLandingGlow();
    this.audioManager.playTakeoff();
    // La misión en curso tiene prioridad sobre el destino de la historia
    const { mission } = this.progress;
    const target = mission && Progress.findMission(mission).target;
    this.setStoryWaypoint(target || this.landingTarget.config.dialogue.setStoryWaypoint);
  }
  getPlanetName(planet) {
    return planet.body.config.name;
  }
  fireWeapon() {
    const id = this.player.currentWeapon;
    if (id === 1) this.fireBlaster();
    else if (id === 2) this.fireScatter(3);
    else if (id === 3) this.fireScatter(5);
    else if (id === 4) this.fireMine();
    else if (id === 5) this.fireLaser();
    else if (id === 6) this.fireEMPBurst();
    else if (id === 7) return this.fireHomingMissile();
    if (id <= 3) this.net.pendingShot = id;
  }
  fireEMPBurst() {
    const mesh = new THREE.Mesh(
      sharedSphere(2, 16),
      new THREE.MeshBasicMaterial({ color: 0x4169e1, transparent: true, opacity: 0.6, wireframe: true })
    );
    mesh.position.copy(this.playerShip.position);
    mesh.renderOrder = 150;
    this.empBursts.push({ mesh, life: 40, maxLife: 40, expansion: 0.8, maxRadius: 25, reached: new Set() });
    this.scene.add(mesh);
    this.audioManager.playWeaponSwitch();
  }

  // 4. TRACTOR BEAM WEAPON
  activateTractorBeam() {
    this.tractorBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.5, 2, 40, 12),
      new THREE.MeshBasicMaterial({ color: 0xff69b4, transparent: true, opacity: 0.4 })
    );
    this.scene.add(this.tractorBeam);
    this.audioManager.playLaser();
  }
  // 6. UPDATE EMP BURSTS
  updateEMPBursts() {
    this.empBursts = this.empBursts.filter((emp) => {
      emp.life--;
      emp.expansion += 0.8;
      const radius = Math.min(emp.expansion, emp.maxRadius);
      emp.mesh.scale.setScalar(radius / 2);
      emp.mesh.material.opacity = (emp.life / emp.maxLife) * 0.6;
      emp.mesh.rotation.y += 0.1;
      emp.mesh.rotation.x += 0.05;
      this.enemies.forEach((enemy) => {
        if (enemy.health <= 0 || emp.reached.has(enemy.id)) return;
        if (enemy.mesh.position.distanceTo(emp.mesh.position) >= radius) return;
        emp.reached.add(enemy.id);
        if (this.net.connected) this.net.disabled.add(enemy.id);
        else this.world.disable(enemy.id, 300);
      });
      if (emp.life > 0) return true;
      this.removeMesh(emp.mesh);
      return false;
    });
  }

  // 7. UPDATE TRACTOR BEAM
  updateTractorBeam() {
    if (!this.tractorBeam) return;
    const { position } = this.playerShip;
    const direction = this.getPlayerDirection();
    this.tractorBeam.position.copy(position).addScaledVector(direction, 20);
    this.tractorBeam.lookAt(position.clone().addScaledVector(direction, 60));
    this.tractorBeam.rotateX(Math.PI / 2);
    this.tractorBeam.material.opacity = 0.3 + 0.15 * Math.sin(Date.now() * 0.01);
    this.enemies.forEach((enemy) => {
      if (enemy.health <= 0) return;
      const toEnemy = new THREE.Vector3().subVectors(enemy.mesh.position, position);
      const distance = toEnemy.length();
      // Cono de 22,5 grados hacia adelante
      if (distance >= 40 || direction.angleTo(toEnemy) >= Math.PI / 8) return;
      const amount = Math.max(0.5, ((40 - distance) / 40) * 2);
      if (this.net.connected) this.net.pull(enemy.id, amount);
      else this.world.pull(enemy.id, position.x, position.z, amount);
      this.damageEnemy(enemy, this.playerDamage(2), true);
    });
  }

  // 8. UPDATE TIME DILATION

  // 9. UPDATE ENEMY RECOVERY FROM EMP

  updateHomingMissiles() {
    this.homingMissiles = this.homingMissiles.filter((missile) => {
      missile.life--;
      missile.delay--;
      const position = missile.mesh.position;
      if (missile.delay <= 0 && missile.target.health > 0) {
        const heading = new THREE.Vector3().subVectors(missile.target.mesh.position, position).normalize();
        missile.velocity.lerp(heading.multiplyScalar(missile.speed), missile.turnRate);
      }
      position.add(missile.velocity);
      missile.mesh.lookAt(position.clone().add(missile.velocity));
      const hit = this.enemies.find((e) => e.health > 0 && position.distanceTo(e.mesh.position) < e.hitRadius);
      if (hit) {
        this.createExplosion(position, 3);
        this.damageEnemy(hit, this.playerDamage(missile.damage));
      }
      if (!hit && missile.life > 0) return true;
      this.removeMesh(missile.mesh);
      return false;
    });
  }

  // Homing Missiles (weapon 7)
  fireHomingMissile() {
    let target = null;
    let minDistance = 80;
    this.enemies.forEach((enemy) => {
      if (enemy.health <= 0) return;
      const distance = enemy.mesh.position.distanceTo(this.playerShip.position);
      if (distance < minDistance) {
        minDistance = distance;
        target = enemy;
      }
    });
    if (!target) return false;
    const mesh = new THREE.Mesh(sharedSphere(0.4), new THREE.MeshBasicMaterial({ color: 0xfeca57 }));
    mesh.position.copy(this.playerShip.position);
    mesh.position.y += 0.5;
    const tip = new THREE.Mesh(sharedSphere(0.15, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    tip.position.set(0, 0, 0.5);
    mesh.add(tip);
    this.homingMissiles.push({
      mesh,
      target,
      velocity: this.getPlayerDirection().multiplyScalar(1.8),
      speed: 1.8,
      life: 120,
      turnRate: 0.12,
      damage: 35,
      delay: 20 // pasos en línea recta antes de buscar al objetivo
    });
    this.scene.add(mesh);
    this.audioManager.playBlaster(this.playerShip.position, this.playerShip.position);
  }

  fireBlaster() {
    this.createBullet();
    this.audioManager.playBlaster(this.playerShip.position, this.playerShip.position);
  }

  fireScatter(count) {
    const spreadAngle = Math.PI / 6;
    for (let i = 0; i < count; i++) {
      const angleOffset = (i - (count - 1) / 2) * (spreadAngle / (count - 1));
      this.createBullet(angleOffset);
    }
    if (count === 3) {
      this.audioManager.playScatter();
    } else {
      this.audioManager.playShotgun();
    }
  }
  createBullet(angleOffset = 0) {
    this.addBullet(this.playerShip.position, this.playerShip.rotation.y + angleOffset);
  }
  fireMine() {
    const mesh = new THREE.Mesh(
      sharedSphere(0.6, 12),
      new THREE.MeshBasicMaterial({ color: 0xff4757, transparent: true, opacity: 0.9 })
    );
    mesh.position.copy(this.playerShip.position);
    mesh.position.y += 0.5;
    this.mines.push({ mesh, life: 600, pulseTime: 0, pulseSpeed: 0.08 + Math.random() * 0.04 });
    this.scene.add(mesh);
    this.audioManager.playWeaponSwitch();
  }

  fireLaser() {
    const start = this.playerShip.position;
    const end = start.clone().add(this.getPlayerDirection().multiplyScalar(CONFIG.weapons.laser.maxDist));
    const damage = this.playerDamage(CONFIG.weapons.laser.damage);
    this.enemies.forEach((enemy) => {
      if (this.distancePointToLine(enemy.mesh.position, start, end) < enemy.hitRadius - 1) {
        this.damageEnemy(enemy, damage);
      }
    });
  }
  distancePointToLine(point, lineStart, lineEnd) {
    const lineDir = new THREE.Vector3().subVectors(lineEnd, lineStart);
    const pointToStart = new THREE.Vector3().subVectors(point, lineStart);
    const t = Math.max(0, Math.min(1, pointToStart.dot(lineDir) / lineDir.dot(lineDir)));
    const projection = lineStart.clone().add(lineDir.multiplyScalar(t));
    return point.distanceTo(projection);
  }
  makePlayerAlwaysVisible() {
    if (!this.originalPlayerMaterials) {
      this.originalPlayerMaterials = [];
      this.playerShip.traverse((child) => {
        if (child.isMesh) {
          this.originalPlayerMaterials.push({
            mesh: child,
            material: child.material.clone()
          });
        }
      });
    }
    this.playerShip.traverse((child) => {
      if (child.isMesh) {
        child.material.depthTest = !1;
        child.material.depthWrite = !1;
        child.renderOrder = 999;
      }
    });
    this.playerShip.renderOrder = 999;
  }
  restorePlayerDepth() {
    if (this.originalPlayerMaterials) {
      this.originalPlayerMaterials.forEach(({ mesh, material }) => {
        // ✅ Actually restore the original material
        mesh.material = material;
        mesh.renderOrder = 0;
      });
      this.playerShip.renderOrder = 0;
      // Clear the backup to prevent memory leaks
      this.originalPlayerMaterials = null;
    }
  }
  createLandingGlow() {
    this.removeLandingGlow();
    this.landingGlow = this.playerShip.clone();
    this.landingGlow.traverse((child) => {
      if (!child.isMesh) return;
      child.material = new THREE.MeshBasicMaterial({
        color: 0x00ffff,
        transparent: true,
        opacity: 0.4,
        side: THREE.DoubleSide,
        depthTest: false,
        depthWrite: false
      });
      child.renderOrder = 998;
    });
    this.scene.add(this.landingGlow);
  }
  removeLandingGlow() {
    if (!this.landingGlow) return;
    this.scene.remove(this.landingGlow);
    // La geometría es la de la nave, solo se liberan los materiales
    this.landingGlow.traverse((child) => child.material?.dispose());
    this.landingGlow = null;
  }
  updateLandingGlowEffect() {
    if (this.landingGlow && this.playerShip) {
      this.landingGlow.position.copy(this.playerShip.position);
      this.landingGlow.rotation.copy(this.playerShip.rotation);
      const baseScale = this.playerShip.scale.x * 1.3;
      this.landingGlow.scale.setScalar(baseScale);
      const pulseIntensity = 0.2 + 0.8 * Math.sin(Date.now() * 0.008);
      this.landingGlow.traverse((child) => {
        if (child.isMesh && child.material) {
          child.material.opacity = 0.2 + pulseIntensity * 0.4;
          const hue = (Date.now() * 0.001) % 1;
          child.material.color.setHSL(0.5 + hue * 0.2, 1, 0.6);
        }
      });
    }
  }

  update() {
    if (!this.gameStarted) return;
    this.tick++;
    if (this.net.connected) {
      this.world.ticks = this.net.worldTicks();
      this.world.updateOrbits();
    } else {
      this.world.step(this.getTargets());
      this.world.takeEvents().forEach((event) => this.handleWorldEvent(event));
    }
    this.updatePlanets();
    this.enemies.forEach((enemy) => enemy.update(this.net.connected));
    this.updateLanding();
    if (this.landingState === 'none') this.updatePlayer();
    this.updateRecovery();
    this.updateTrails();
    this.updateAllies();
    this.updateBullets();
    this.updateEnemyBullets();
    this.updateZones();
    this.updateArtifacts();
    this.updateMines();
    this.updateEMPBursts();
    this.updateHomingMissiles();
    this.updateTractorBeam();
    this.updateCollisions();
    this.updateBackground();
    this.updateEffects();
    this.updateExplosions();
    this.net.update(this.tick);
    this.renderLandingPrompts();
    this.minimapManager.updateWaypoint();
    this.updateWaypointIndicator();
    if (this.waypointReachedCooldown > 0) this.waypointReachedCooldown--;
    this.updateMinimap();
    this.updateHUD();
    if (this.tick % 600 === 0) this.progress.save();
  }
  updateAllies() {
    this.allies = this.allies.filter((ally) => {
      if (ally.health <= 0) {
        this.audioManager.playDamage();
        this.removeMesh(ally.mesh);
        return false;
      }

      // Define all distances at the start to avoid scoping issues
      const distanceToPlayer = ally.mesh.position.distanceTo(this.playerShip.position);
      const combatRadius = 50;
      const followDistance = 25;
      const preferredCombatDistance = 20;

      // Check if player is stationary (for formation flying)
      const playerStationary = this.playerVelocity.length() < 0.05;

      // Find nearby enemies
      const nearbyEnemies = this.enemies.filter(
        (enemy) => enemy.health > 0 && enemy.mesh.position.distanceTo(ally.mesh.position) < combatRadius
      );

      // Find closest threatening enemy to this ally
      let closestThreat = null;
      let closestThreatDistance = Infinity;
      nearbyEnemies.forEach((enemy) => {
        const distance = enemy.mesh.position.distanceTo(ally.mesh.position);
        if (distance < closestThreatDistance) {
          closestThreat = enemy;
          closestThreatDistance = distance;
        }
      });

      let moveDirection = new THREE.Vector3();
      let targetLookAt = null;

      if (closestThreat) {
        // Combat mode - maintain distance and shoot
        const threat = closestThreat;
        const distanceToThreat = ally.mesh.position.distanceTo(threat.mesh.position);

        if (distanceToThreat < preferredCombatDistance * 0.7) {
          // Too close - back away while shooting
          moveDirection.subVectors(ally.mesh.position, threat.mesh.position).normalize();
          ally.mesh.position.add(moveDirection.multiplyScalar(0.6));
        } else if (distanceToThreat > preferredCombatDistance * 1.3) {
          // Too far - move closer to effective range
          moveDirection.subVectors(threat.mesh.position, ally.mesh.position).normalize();
          ally.mesh.position.add(moveDirection.multiplyScalar(0.4));
        } else {
          // Good distance - strafe around enemy
          const strafeAngle =
            Math.atan2(threat.mesh.position.z - ally.mesh.position.z, threat.mesh.position.x - ally.mesh.position.x) +
            Math.PI / 2 +
            ally.followSide * 0.5;

          moveDirection.set(Math.cos(strafeAngle), 0, Math.sin(strafeAngle));
          ally.mesh.position.add(moveDirection.multiplyScalar(0.3));
        }

        // Always look at the threat when in combat
        targetLookAt = threat.mesh.position;

        // Shoot at threat
        ally.shootCooldown--;
        if (ally.shootCooldown <= 0 && distanceToThreat < 35) {
          this.createAllyBullet(ally, threat);
          ally.shootCooldown = 35 + Math.random() * 10;
        }
      } else if (playerStationary && distanceToPlayer < followDistance * 1.5) {
        // Formation mode - arrange in formation behind player
        const allyIndex = this.allies.indexOf(ally);
        const formationPosition = this.calculateFormationPosition(allyIndex);
        const distanceToFormation = ally.mesh.position.distanceTo(formationPosition);

        // Only move if significantly out of position (reduces twitching)
        if (distanceToFormation > 5) {
          moveDirection.subVectors(formationPosition, ally.mesh.position).normalize();
          const moveSpeed = Math.min(0.25, distanceToFormation * 0.08);
          ally.mesh.position.add(moveDirection.multiplyScalar(moveSpeed));
        }

        // In formation, look at player or same direction as player
        if (distanceToFormation > 8) {
          targetLookAt = this.playerShip.position;
        } else {
          // Face same direction as player when in formation
          ally.mesh.rotation.y = this.playerShip.rotation.y;
        }
      } else {
        // Follow mode - standard following behavior
        if (distanceToPlayer > followDistance) {
          moveDirection.subVectors(this.playerShip.position, ally.mesh.position).normalize();
          ally.mesh.position.add(moveDirection.multiplyScalar(0.7));
          targetLookAt = this.playerShip.position;
        } else {
          // Escort positioning with smoother movement
          const baseDistance = 15 + ally.followSide * 3;
          const sideAngle = (ally.followSide * Math.PI) / 4 + Math.sin(Date.now() * 0.0008 + ally.followSide) * 0.05;
          const behindOffset = new THREE.Vector3(
            -Math.sin(this.playerShip.rotation.y + sideAngle) * baseDistance,
            0,
            -Math.cos(this.playerShip.rotation.y + sideAngle) * baseDistance
          );

          ally.targetPosition.copy(this.playerShip.position).add(behindOffset);
          const distanceToTarget = ally.mesh.position.distanceTo(ally.targetPosition);

          // Smoother following with deadzone
          if (distanceToTarget > 4) {
            moveDirection.subVectors(ally.targetPosition, ally.mesh.position).normalize();
            const moveSpeed = Math.min(0.35, distanceToTarget * 0.12);
            ally.mesh.position.add(moveDirection.multiplyScalar(moveSpeed));

            const targetRotation = Math.atan2(moveDirection.x, moveDirection.z);
            this.turnTowards(ally.mesh, targetRotation, 0.08);
          } else {
            // When close to position, face same direction as player
            this.turnTowards(ally.mesh, this.playerShip.rotation.y, 0.05);
          }
        }

        // Healing logic (only when not in combat)
        ally.healCooldown--;
        const healingRange = 35; // Add healing range limit

        if (ally.healCooldown <= 0 && this.player.health < this.stats.health && distanceToPlayer <= healingRange) {
          this.player.health = Math.min(this.stats.health, this.player.health + 3);
          ally.healCooldown = 45;
          this.createHealingBeam(ally, this.playerShip);
        }
      }

      // Apply rotation smoothly if we have a target to look at
      if (targetLookAt) {
        const direction = new THREE.Vector3().subVectors(targetLookAt, ally.mesh.position);
        const targetRotation = Math.atan2(direction.x, direction.z);
        this.turnTowards(ally.mesh, targetRotation, 0.15);
      }

      // Avoidance between allies (with deadzone to reduce twitching)
      const avoidanceRadius = 12;
      this.allies.forEach((otherAlly) => {
        if (otherAlly === ally) return;
        const distance = ally.mesh.position.distanceTo(otherAlly.mesh.position);
        if (distance < avoidanceRadius && distance > 0.5) {
          const avoidDirection = new THREE.Vector3()
            .subVectors(ally.mesh.position, otherAlly.mesh.position)
            .normalize()
            .multiplyScalar((avoidanceRadius - distance) * 0.8);
          ally.mesh.position.add(avoidDirection);
        }
      });

      ally.mesh.position.y = 5;
      return true;
    });
  }

  createAllyBullet(ally, target) {
    const velocity = new THREE.Vector3()
      .subVectors(target.mesh.position, ally.mesh.position)
      .normalize()
      .multiplyScalar(CONFIG.bullet.speed * 1.8);
    const mesh = new THREE.Mesh(sharedSphere(0.25), new THREE.MeshBasicMaterial({ color: 0x00ff88 }));
    mesh.position.copy(ally.mesh.position);
    mesh.position.y += 0.5;
    this.bullets.push({ mesh, velocity, life: CONFIG.bullet.life, damage: 30 });
    this.scene.add(mesh);
    this.audioManager.playBlaster(ally.mesh.position, this.playerShip.position);
  }

  createTrail() {
    if (Math.random() > 0.3) return;
    for (let i = 0; i < 3; i++) {
      const angle = this.playerShip.rotation.y + Math.PI + (Math.random() - 0.5) * (Math.PI / 4);
      const distance = 3 + Math.random() * 2;
      const intensity = Math.random() * 0.5;
      const material = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.7, depthWrite: false });
      material.color.setHSL(((intensity * 360 + 200) % 360) / 360, 0.8, 0.6);
      const mesh = new THREE.Mesh(sharedSphere(1, 6), material);
      mesh.position.set(
        this.playerShip.position.x + Math.sin(angle) * distance,
        3.5 + Math.random() * 0.5,
        this.playerShip.position.z + Math.cos(angle) * distance
      );
      mesh.renderOrder = 50;
      const life = 60 + Math.random() * 40;
      this.trails.push({ mesh, life, maxLife: life, size: 0.3 + intensity * 0.5 });
      this.scene.add(mesh);
    }
  }

  updateTrails() {
    this.trails = this.trails.filter((trail) => {
      trail.life--;
      if (trail.life <= 0) {
        this.removeMesh(trail.mesh);
        return false;
      }
      const fade = trail.life / trail.maxLife;
      trail.mesh.material.opacity = fade * 0.7;
      trail.mesh.scale.setScalar(fade * trail.size);
      return true;
    });
  }
  updatePlayer() {
    let moveX = 0;
    let moveZ = 0;
    const { keys, touchControls } = this;
    if (keys.KeyW || keys.ArrowUp || touchControls.moveY < -0.3) moveZ -= 1;
    if (keys.KeyS || keys.ArrowDown || touchControls.moveY > 0.3) moveZ += 1;
    if (keys.KeyA || keys.ArrowLeft || touchControls.moveX < -0.3) moveX -= 1;
    if (keys.KeyD || keys.ArrowRight || touchControls.moveX > 0.3) moveX += 1;
    const boost = this.stats.speed * (this.player.effects.speed.active ? CONFIG.artifacts.speed.mult : 1);
    if (moveX || moveZ) {
      const acceleration = (CONFIG.player.acc * boost) / Math.hypot(moveX, moveZ);
      this.playerVelocity.x += moveX * acceleration;
      this.playerVelocity.z += moveZ * acceleration;
    }
    this.playerVelocity.multiplyScalar(CONFIG.player.friction).clampLength(0, CONFIG.player.maxSpeed * boost);
    const position = this.playerShip.position;
    position.add(this.playerVelocity);
    position.y = 5;

    if (this.planetHitCooldown > 0) this.planetHitCooldown--;
    const bounce = this.pushOutOfPlanets(position, 3);
    if (bounce) {
      this.playerVelocity.copy(bounce).multiplyScalar(0.5);
      if (this.planetHitCooldown === 0) {
        this.planetHitCooldown = 45;
        this.audioManager.playSprite('collision', position, position, 0.8);
        this.damagePlayer(10);
      }
    }
    this.keepInsideMap(position);
    if (this.playerVelocity.length() > 0.1) {
      this.createTrail();
      this.playerShip.rotation.y = Math.atan2(this.playerVelocity.x, this.playerVelocity.z);
    }
    if (!this.isGameOver) this.updateWeapons();
    this.followPlayer();
    this.updateCoordinates();
  }

  createEnemyBullet({ x, z, a, d }) {
    const mesh = new THREE.Mesh(sharedSphere(0.4), new THREE.MeshBasicMaterial({ color: 0xff4757 }));
    mesh.position.set(x, 5, z);
    const velocity = new THREE.Vector3(Math.sin(a), 0, Math.cos(a)).multiplyScalar(CONFIG.bullet.enemySpeed);
    this.enemyBullets.push({ mesh, velocity, life: CONFIG.bullet.life, damage: d });
    this.scene.add(mesh);
    this.audioManager.playEnemyShot(mesh.position, this.playerShip.position);
  }

  updateBullets() {
    this.bullets = this.bullets.filter((bullet) => {
      const { position } = bullet.mesh;
      position.add(bullet.velocity);
      bullet.life--;
      const enemy = this.enemies.find((e) => e.health > 0 && position.distanceTo(e.mesh.position) < e.hitRadius);
      if (enemy && !bullet.visualOnly) {
        this.damageEnemy(enemy, bullet.damage || this.playerDamage(CONFIG.bullet.damage));
      }
      const blocked = enemy || this.planets.some((p) => position.distanceTo(p.center) < p.config.radius);
      if (!blocked && bullet.life > 0) return true;
      this.removeMesh(bullet.mesh);
      return false;
    });
  }
  updateEnemyBullets() {
    this.enemyBullets = this.enemyBullets.filter((bullet) => {
      const { position } = bullet.mesh;
      position.add(bullet.velocity);
      bullet.life--;
      if (this.landingState === 'none' && position.distanceTo(this.playerShip.position) < 3) {
        const sound = Math.random() < 0.5 ? 'damage' : 'enemyHit';
        this.audioManager.playSprite(sound, this.playerShip.position, this.playerShip.position, 0.7);
        this.damagePlayer(bullet.damage);
        this.removeMesh(bullet.mesh);
        return false;
      }
      const ally = this.allies.find((a) => a.health > 0 && position.distanceTo(a.mesh.position) < 3);
      if (ally) {
        ally.health -= bullet.damage;
        this.audioManager.playDamage();
        this.createDamageEffect(ally.mesh.position);
        if (ally.health <= 0) {
          this.createExplosion(ally.mesh.position);
          this.audioManager.playExplosion();
        }
      }
      if (!ally && bullet.life > 0) return true;
      this.removeMesh(bullet.mesh);
      return false;
    });
  }
  updateArtifacts() {
    this.artifacts = this.artifacts.filter((artifact) => {
      artifact.life--;
      const { mesh, mainBody, edges } = artifact;
      const dx = this.playerShip.position.x - mesh.position.x;
      const dz = this.playerShip.position.z - mesh.position.z;
      const distance = Math.hypot(dx, dz);
      // La chatarra cercana viene hacia la nave
      if (artifact.type === 'scrap' && distance < 30 && distance > 1) {
        mesh.position.x += (dx / distance) * 1.2;
        mesh.position.z += (dz / distance) * 1.2;
      }
      mesh.position.y = 1 + Math.sin(Date.now() * 0.005 + artifact.bobOffset) * 0.8;
      mesh.rotation.y += 0.08;
      mesh.rotation.x += 0.03;
      const pulse = 0.3 + 0.4 * Math.sin(Date.now() * 0.008 + artifact.pulseOffset);
      mainBody.material.opacity = 0.7 + 0.2 * pulse;
      edges.material.opacity = 0.6 + 0.3 * pulse;
      const taken = this.landingState === 'none' && distance < 6;
      if (taken) this.applyArtifactEffect(artifact);
      if (!taken && artifact.life > 0) return true;
      this.removeMesh(mesh);
      return false;
    });
  }
  updateMines() {
    this.mines = this.mines.filter((mine) => {
      mine.life--;
      mine.pulseTime += mine.pulseSpeed;
      mine.mesh.material.opacity = 0.7 + 0.3 * Math.sin(mine.pulseTime);
      mine.mesh.scale.setScalar(1 + 0.1 * Math.sin(mine.pulseTime * 0.7));
      const triggered = this.enemies.some(
        (enemy) => enemy.health > 0 && mine.mesh.position.distanceTo(enemy.mesh.position) < 5 + enemy.hitRadius
      );
      if (triggered) this.explodeMine(mine);
      if (!triggered && mine.life > 0) return true;
      this.removeMesh(mine.mesh);
      return false;
    });
  }
  updateCollisions() {
    if (this.collisionCooldown > 0) {
      this.collisionCooldown--;
      return;
    }
    if (this.landingState !== 'none') return;
    const { position } = this.playerShip;
    const enemy = this.enemies.find((e) => e.health > 0 && e.mesh.position.distanceTo(position) < e.hitRadius + 1);
    if (!enemy) return;
    this.collisionCooldown = 60;
    this.audioManager.playCollision(enemy.mesh.position, position);
    this.damagePlayer(enemy.data.boss ? 40 : 10);
  }
  updateBackground() {
    if (this.backgroundManager) {
      this.backgroundManager.update(this.playerShip.position.x, this.playerShip.position.z);
    }
  }
  updateMinimap() {
    this.minimapManager.update(
      this.playerShip.position,
      this.playerShip.rotation.y,
      this.planets,
      this.enemies,
      this.net.getPlayerPositions(),
      this.progress.conquered
    );
  }
  updateCoordinates() {
    document.getElementById('posX').textContent = Math.round(this.playerShip.position.x);
    document.getElementById('posZ').textContent = Math.round(this.playerShip.position.z);
  }
  updateEffects() {
    const lines = [];
    Object.entries({ speed: 'VELOCIDAD', damage: 'DAÑO EXTRA' }).forEach(([type, label]) => {
      const effect = this.player.effects[type];
      const remaining = Math.ceil((effect.endTime - Date.now()) / 1000);
      if (effect.active && remaining <= 0) effect.active = false;
      if (effect.active) lines.push(`${label}: ${remaining}s`);
    });
    const text = lines.join('\n');
    const element = document.getElementById('effects');
    if (element.textContent !== text) element.textContent = text;
  }
  updateExplosions() {
    this.explosions = this.explosions.filter((explosion) => {
      explosion.scale += 0.1;
      explosion.mesh.scale.setScalar(explosion.scale * explosion.size);
      explosion.mesh.material.opacity = Math.max(0, 0.8 - explosion.scale * 0.4);
      if (explosion.scale < 2) return true;
      this.removeMesh(explosion.mesh);
      return false;
    });
  }

  createArtifact(position, type, amount = 0) {
    const { color } = CONFIG.artifacts[type];
    const geometry = type === 'scrap' ? new THREE.OctahedronGeometry(1) : new THREE.BoxGeometry(2, 0.6, 1.2);
    const mainBody = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9 }));
    const edges = new THREE.LineSegments(
      new THREE.EdgesGeometry(geometry),
      new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.8 })
    );
    const mesh = new THREE.Group();
    mesh.add(mainBody, edges);
    mesh.position.set(position.x, 1, position.z);
    mesh.rotation.y = Math.random() * Math.PI * 2;
    this.artifacts.push({
      mesh,
      mainBody,
      edges,
      type,
      amount,
      life: type === 'scrap' ? 1800 : 600,
      bobOffset: Math.random() * Math.PI * 2,
      pulseOffset: Math.random() * Math.PI * 2
    });
    this.scene.add(mesh);
  }

  dropArtifact(position) {
    const artifactTypes = ['speed', 'damage', 'health'];
    const randomType = artifactTypes[Math.floor(Math.random() * artifactTypes.length)];
    this.createArtifact(position, randomType);
  }
  applyArtifactEffect({ type, amount }) {
    const config = CONFIG.artifacts[type];
    if (type === 'scrap') this.addScrap(amount);
    else if (type === 'health') this.player.health = Math.min(this.stats.health, this.player.health + config.amount);
    else this.player.effects[type] = { active: true, endTime: Date.now() + config.duration };
    this.audioManager.playWeaponSwitch();
  }
  createExplosion(position, size = 5, color = 0xff4757) {
    const mesh = new THREE.Mesh(
      sharedSphere(1, 16),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.8 })
    );
    mesh.position.copy(position);
    mesh.scale.setScalar(0.01);
    this.scene.add(mesh);
    this.explosions.push({ mesh, size, scale: 0 });
  }
  createDamageEffect(position) {
    this.createExplosion(position, 3, 0xffffff);
  }

  explodeMine(mine) {
    const { position } = mine.mesh;
    this.createExplosion(position, 5);
    this.audioManager.playExplosion(1.5, position, this.playerShip.position);
    this.enemies.forEach((enemy) => {
      if (position.distanceTo(enemy.mesh.position) < 7 + enemy.hitRadius) {
        this.damageEnemy(enemy, this.playerDamage(60), true);
      }
    });
  }
  updateHUD() {
    const { player, stats, progress } = this;
    ['health', 'shield', 'energy'].forEach((key) => {
      document.getElementById(`${key}Bar`).style.transform = `scaleX(${player[key] / stats[key]})`;
      this.setText(`${key}Value`, Math.floor(player[key]));
    });
    document
      .getElementById('energyHud')
      .classList.toggle('empty', player.energy < WEAPONS[player.currentWeapon].energy);
    this.setText('score', progress.score);
    this.setText('scrap', progress.scrap);
    this.setText('playerCount', this.net.statusText);

    const { x, z } = this.playerShip.position;
    const level = QFWorld.zoneLevel(Math.hypot(x, z));
    this.setText('zoneHud', level === 0 ? 'Zona segura' : `Peligro ${level} de ${QFWorld.PLANETS.length}`);
    const goal = progress.mission && Progress.findMission(progress.mission);
    const count = goal?.type === 'kill' ? ` ${progress.mission.done}/${goal.count}` : '';
    this.setText('missionHud', goal ? `Misión: ${goal.text}${count}` : '');

    const boss = this.enemies.find((e) => e.data.boss && e.health > 0 && Math.hypot(e.data.x - x, e.data.z - z) < 120);
    document.getElementById('bossHud').classList.toggle('hidden', !boss);
    if (!boss) return;
    this.setText('bossName', boss.name);
    document.getElementById('bossBar').style.transform = `scaleX(${boss.health / boss.data.maxHp})`;
  }
  gameOver() {
    if (this.isGameOver) return;
    this.isGameOver = true;
    this.gameStarted = false;
    this.stopBeams();
    this.updateHUD();
    this.net.flush(); // avisa que la vida llegó a cero, para que los enemigos dejen de atacar
    const lost = Math.floor(this.progress.scrap * 0.2);
    this.progress.scrap -= lost;
    this.progress.save();
    setTimeout(() => this.showGameOverScreen(lost), 500);
  }
  showGameOverScreen(lost) {
    this.setText('finalScore', `Puntaje: ${this.progress.score}`);
    this.setText('lostScrap', lost ? `Perdiste ${lost} de chatarra. Tus mejoras y armas siguen a salvo.` : '');
    document.getElementById('gameOver').classList.remove('hidden');
  }
  createHealingBeam(ally, target) {
    const healGeom = new THREE.BufferGeometry().setFromPoints([
      ally.mesh.position.clone().add(new THREE.Vector3(0, 0.5, 0)),
      target.position.clone().add(new THREE.Vector3(0, 0.5, 0))
    ]);
    const healMat = new THREE.LineBasicMaterial({
      color: 0x00ff88,
      transparent: true,
      opacity: 0.8
    });
    const healBeam = new THREE.Line(healGeom, healMat);
    this.scene.add(healBeam);

    // Remove beam after short time
    setTimeout(() => {
      this.removeMesh(healBeam);
    }, 200);
  }

  setupEventListeners() {
    const on = (id, handler) => document.getElementById(id).addEventListener('click', handler);
    on('startBtn', () => this.startGame());
    on('continueBtn', () => this.continueGame());
    on('takeOffBtn', () => this.closeDialogue());
    on('playAgainBtn', () => {
      document.getElementById('gameOver').classList.add('hidden');
      this.resetPlayer();
      this.setInitialWaypoint();
      this.gameStarted = true;
    });
    on('backToMenuBtn', () => {
      document.getElementById('gameOver').classList.add('hidden');
      document.getElementById('intro').classList.remove('hidden');
      this.net.disconnect();
      this.updateMenu();
    });
    document.addEventListener('keydown', (e) => {
      if (!this.gameStarted || this.landingState === 'landed') return;
      if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
      this.keys[e.code] = true;
      if (e.repeat) return;
      if (e.code === 'Space') this.fireQueued = true;
      if (e.code === 'KeyE') this.startLanding();
      if (e.code === 'KeyF') this.spawnAlly();
      if (e.code === 'KeyM') this.minimapManager.toggleExpanded();
      if (e.code.startsWith('Digit')) this.switchWeapon(Number(e.code.slice(5)));
    });
    document.addEventListener('keyup', (e) => (this.keys[e.code] = false));
    // Al cambiar de ventana no llega el keyup: sin esto la nave queda acelerando o disparando
    window.addEventListener('blur', () => {
      this.keys = {};
      this.touchControls.firing = false;
    });
    window.addEventListener('pagehide', () => {
      if (this.gameStarted) this.progress.save();
      this.net.disconnect();
    });
    window.addEventListener('pageshow', (e) => {
      if (e.persisted && this.gameStarted) this.net.connect();
    });
    window.addEventListener('resize', () => this.resize());
    this.setupMobileControls();
    this.updateMenu();
  }
  setupMobileControls() {
    const dpad = document.getElementById('dpad');
    const dpadInner = document.getElementById('dpadInner');
    const fireBtn = document.getElementById('fireBtn');
    const maxDistance = 40;
    const setDpad = (x, y) => {
      dpadInner.style.transform = `translate(${x}px, ${y}px)`;
      this.touchControls.moveX = x / maxDistance;
      this.touchControls.moveY = y / maxDistance;
    };
    const moveDpad = (e) => {
      e.preventDefault();
      // targetTouches: solo el dedo que está sobre la cruceta, no el que dispara
      const touch = e.targetTouches[0];
      const rect = dpad.getBoundingClientRect();
      const x = touch.clientX - rect.left - rect.width / 2;
      const y = touch.clientY - rect.top - rect.height / 2;
      const scale = Math.min(1, maxDistance / (Math.hypot(x, y) || 1));
      setDpad(x * scale, y * scale);
    };
    const setFiring = (firing) => (e) => {
      e.preventDefault();
      this.touchControls.firing = firing;
      if (firing) this.fireQueued = true;
    };
    dpad.addEventListener('touchstart', moveDpad);
    dpad.addEventListener('touchmove', moveDpad);
    fireBtn.addEventListener('touchstart', setFiring(true));
    ['touchend', 'touchcancel'].forEach((type) => {
      dpad.addEventListener(type, () => setDpad(0, 0));
      fireBtn.addEventListener(type, setFiring(false));
    });
    document.getElementById('weaponBtn').addEventListener('touchstart', (e) => {
      e.preventDefault();
      if (this.gameStarted) this.cycleWeapon();
    });
  }
  startGame() {
    if (document.getElementById('shipSelector')) return;
    if (this.confirmNewGame) {
      // Primer clic avisa, el segundo empieza
      this.confirmNewGame = false;
      document.getElementById('startBtn').textContent = '¿BORRAR LA PARTIDA GUARDADA?';
      return;
    }
    document.getElementById('intro').classList.add('hidden');
    this.showShipSelector();
  }
  showShipSelector() {
    const selector = document.createElement('div');
    selector.id = 'shipSelector';
    const title = document.createElement('h2');
    title.textContent = 'ELIGE TU NAVE';
    const grid = document.createElement('div');
    grid.className = 'ship-grid';
    const best = { health: 1600, shield: 500, energy: 140, speed: 1.4 };
    const labels = { health: 'Casco', shield: 'Escudo', energy: 'Energía', speed: 'Motor' };
    Object.entries(SHIPS).forEach(([type, ship]) => {
      const card = document.createElement('button');
      card.className = 'ship-card';
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 200;
      const name = document.createElement('strong');
      name.textContent = ship.name;
      card.append(canvas, name);
      Object.entries(labels).forEach(([key, label]) => {
        const row = document.createElement('div');
        row.className = 'ship-stat';
        const text = document.createElement('span');
        text.textContent = label;
        const meter = document.createElement('meter');
        meter.max = best[key];
        meter.value = ship[key];
        row.append(text, meter);
        card.append(row);
      });
      const weapon = document.createElement('small');
      weapon.textContent = `Blaster + ${WEAPONS[ship.weapon].name}`;
      card.append(weapon);
      card.addEventListener('click', () => this.selectShip(type));
      grid.append(card);
      this.renderShipPreview(canvas, type);
    });
    selector.append(title, grid);
    document.body.append(selector);
  }
  async renderShipPreview(canvas, shipType) {
    // Create shared renderer only once
    if (!this.previewRenderer) {
      this.previewRenderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: true
      });
      this.previewRenderer.setSize(200, 200);
      this.previewRenderer.setClearColor(0x000000, 0);
    }

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);

    const ship = ShipFactory.create(shipType);
    ship.rotation.y = Math.PI * 0.3;
    ship.rotation.x = 0;
    scene.add(ship);

    const light = new THREE.DirectionalLight(0xffffff, 1);
    light.position.set(1, 1, 1);
    scene.add(light);

    camera.position.set(5, 10, 7);
    camera.lookAt(0, 0, 0);

    // Render once and copy to canvas
    this.previewRenderer.render(scene, camera);
    const ctx = canvas.getContext('2d');
    ctx.drawImage(this.previewRenderer.domElement, 0, 0);
  }
  selectShip(shipType) {
    const selector = document.getElementById('shipSelector');
    if (!selector) return;
    selector.remove();
    this.previewRenderer.dispose();
    this.previewRenderer.forceContextLoss();
    this.previewRenderer = null;
    this.beginPlay(new Progress(shipType));
  }
  animate(now) {
    requestAnimationFrame((t) => this.animate(t));
    let elapsed = now - this.lastFrame;
    this.lastFrame = now;
    if (Math.abs(elapsed - STEP) < 2) elapsed = STEP;
    this.pendingTime = Math.min(this.pendingTime + elapsed, STEP * 5);
    if (this.pendingTime < STEP * 0.99) return;
    while (this.pendingTime >= STEP * 0.99) {
      this.pendingTime -= STEP;
      this.update();
    }
    this.renderer.render(this.scene, this.camera);
  }

  removeMesh(mesh) {
    this.scene.remove(mesh);
    mesh.traverse((child) => {
      if (child.geometry && !child.geometry.userData.shared) child.geometry.dispose();
      if (child.material) child.material.dispose();
    });
  }

  resize() {
    const aspectRatio = window.innerWidth / window.innerHeight;
    const distance = 44;
    this.camera.left = -distance * aspectRatio;
    this.camera.right = distance * aspectRatio;
    this.camera.top = distance;
    this.camera.bottom = -distance;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }

  findSpawnPoint() {
    const angle = Math.random() * Math.PI * 2;
    return new THREE.Vector3(Math.cos(angle) * 35, 5, Math.sin(angle) * 35);
  }

  showNotification(text, isGoal = false) {
    const notification = document.createElement('div');
    notification.className = isGoal ? 'notification goal' : 'notification';
    notification.textContent = text;
    document.getElementById('notifications').append(notification);
    setTimeout(() => notification.remove(), 3000);
  }

  setInitialWaypoint() {
    const { mission, conquered } = this.progress;
    const target = mission && Progress.findMission(mission).target;
    const next = QFWorld.PLANETS.find(({ name }) => !conquered.includes(name));
    const name = target || next?.name;
    if (name) setTimeout(() => this.setPlanetWaypoint(name), 500);
  }

  updateWeapons() {
    const firing = this.keys.Space || this.touchControls.firing || this.fireQueued;
    this.fireQueued = false;
    const id = this.player.currentWeapon;
    const weapon = WEAPONS[id];
    if (!firing || this.player.energy < weapon.energy) {
      this.stopBeams();
      return;
    }
    if (id === 5) this.updateLaserBeam();
    if (id === 8) {
      if (!this.tractorBeam) this.activateTractorBeam();
      this.player.energy -= weapon.energy;
      return;
    }
    if (this.tick < (this.nextShot[id] || 0)) return;
    if (this.fireWeapon() === false) return;
    this.player.energy -= weapon.energy;
    this.nextShot[id] = this.tick + Math.max(1, Math.round(weapon.cooldown * this.stats.cooldown));
  }

  stopBeams() {
    if (!this.laserBeam && !this.tractorBeam) return;
    if (this.laserBeam) this.removeMesh(this.laserBeam);
    if (this.tractorBeam) this.removeMesh(this.tractorBeam);
    this.laserBeam = null;
    this.tractorBeam = null;
    this.audioManager.stopLaser();
  }

  getPlayerDirection(angleOffset = 0) {
    const angle = this.playerShip.rotation.y + angleOffset;
    return new THREE.Vector3(Math.sin(angle), 0, Math.cos(angle));
  }

  playerDamage(base) {
    const bonus = this.player.effects.damage.active ? CONFIG.artifacts.damage.mult : 1;
    return base * this.stats.damage * bonus;
  }

  damageEnemy(enemy, amount, silent = false) {
    if (enemy.health <= 0) return;
    if (this.net.connected) this.net.hit(enemy.id, amount);
    else this.world.hit(enemy.id, amount, 'me');
    if (!silent) this.audioManager.playEnemyHit();
  }

  damagePlayer(amount) {
    if (this.isGameOver) return;
    const absorbed = Math.min(this.player.shield, amount);
    this.player.shield -= absorbed;
    this.player.health = Math.max(0, Math.round(this.player.health - (amount - absorbed)));
    this.shieldDelay = 180;
    this.createExplosion(this.playerShip.position, 3, absorbed === amount ? 0x4facfe : 0xffffff);
    if (this.player.health === 0) this.gameOver();
  }

  addBullet(position, angle, props = {}) {
    const mesh = new THREE.Mesh(sharedSphere(0.2), new THREE.MeshBasicMaterial({ color: props.color || 0x00f2fe }));
    mesh.renderOrder = 60;
    mesh.position.set(position.x, 5.5, position.z);
    const velocity = new THREE.Vector3(Math.sin(angle), 0, Math.cos(angle)).multiplyScalar(CONFIG.bullet.speed);
    this.bullets.push({ mesh, velocity, life: CONFIG.bullet.life, ...props });
    this.scene.add(mesh);
  }

  showRemoteShot(weapon, x, z, angle) {
    const count = { 1: 1, 2: 3, 3: 5 }[weapon];
    if (!count) return;
    for (let i = 0; i < count; i++) {
      const offset = count === 1 ? 0 : (i - (count - 1) / 2) * (Math.PI / 6 / (count - 1));
      this.addBullet({ x, z }, angle + offset, { color: 0xffd166, visualOnly: true });
    }
  }

  updateLaserBeam() {
    const start = this.playerShip.position.clone();
    start.y += 0.5;
    const end = start.clone().add(this.getPlayerDirection().multiplyScalar(CONFIG.weapons.laser.maxDist));
    if (!this.laserBeam) {
      this.laserBeam = new THREE.Line(
        new THREE.BufferGeometry(),
        new THREE.LineBasicMaterial({ color: 0x00ff00, transparent: true, opacity: 0.8 })
      );
      this.laserBeam.frustumCulled = false;
      this.laserBeam.renderOrder = 100;
      this.scene.add(this.laserBeam);
    }
    this.laserBeam.geometry.setFromPoints([start, end]);
    this.audioManager.playLaser();
  }

  setStoryWaypoint(target) {
    if (!target) return;
    if (typeof target === 'string') {
      this.setPlanetWaypoint(target);
      return;
    }
    this.minimapManager.waypoint = { x: target.x, z: target.z, type: 'static' };
    this.showNavigationNotification(`Coordenadas (${target.x}, ${target.z})`);
  }

  followPlayer() {
    const { x, z } = this.playerShip.position;
    this.camera.position.set(x, 60, z + 60);
    this.camera.lookAt(this.playerShip.position);
  }

  pushOutOfPlanets(position, margin) {
    let exit = null;
    for (const planet of this.planets) {
      const height = position.y - planet.center.y;
      const minDistance = Math.sqrt((planet.config.radius + margin) ** 2 - height * height);
      const normal = new THREE.Vector3(position.x - planet.center.x, 0, position.z - planet.center.z);
      if (normal.length() >= minDistance) continue;
      if (normal.lengthSq() === 0) normal.x = 1;
      normal.normalize();
      position.x = planet.center.x + normal.x * minDistance;
      position.z = planet.center.z + normal.z * minDistance;
      exit = normal;
    }
    return exit;
  }

  turnTowards(mesh, angle, factor) {
    const diff = angle - mesh.rotation.y;
    mesh.rotation.y += Math.atan2(Math.sin(diff), Math.cos(diff)) * factor;
  }

  getTargets() {
    const { x, z } = this.playerShip.position;
    const targets = [{ id: 'me', x, z, active: this.landingState === 'none' && !this.isGameOver }];
    this.allies.forEach((ally, index) => {
      targets.push({ id: `a${index}`, x: ally.mesh.position.x, z: ally.mesh.position.z, active: ally.health > 0 });
    });
    return targets;
  }

  handleWorldEvent(event) {
    const enemy = this.enemies[event.id];
    if (event.e === 'shot') this.createEnemyBullet(event);
    else if (event.e === 'zone') this.createZone(event);
    else if (event.e === 'boss') {
      const distance = Math.hypot(enemy.data.x - this.playerShip.position.x, enemy.data.z - this.playerShip.position.z);
      if (distance < 200) this.showNotification(`Llegó el jefe: ${enemy.name}`, true);
      this.eventLogger.logSystem(`Jefe a la vista: ${enemy.name}`);
    } else if (event.e === 'kill') {
      const position = new THREE.Vector3(event.x, 5, event.z);
      this.createExplosion(position, enemy.data.boss ? 14 : 5);
      this.audioManager.playExplosion(1, position, this.playerShip.position);
      if (event.who.includes(this.net.connected ? this.net.id : 'me')) this.rewardKill(enemy, position);
    }
  }

  rewardKill(enemy, position) {
    this.progress.score += enemy.data.score;
    this.eventLogger.logEnemyDefeated(enemy);
    this.createArtifact(position, 'scrap', enemy.data.scrap);
    if (Math.random() < 0.3) this.dropArtifact(position.clone().add(new THREE.Vector3(4, 0, 3)));
    if (enemy.data.boss) this.conquerPlanet(enemy.data.planet.config);
    else this.advanceMission('kill');
  }

  conquerPlanet({ name, boss }) {
    const { progress } = this;
    this.advanceMission('boss', name);
    if (!progress.conquered.includes(name)) {
      progress.conquered.push(name);
      this.showNotification(`${name} liberado: ya puedes aterrizar`, true);
      if (progress.weapons.includes(boss.reward)) this.addScrap(200);
      else this.unlockWeapon(boss.reward);
    }
    progress.save();
  }

  resetWorld() {
    this.world = new QFWorld.World();
    this.enemies.forEach((enemy, index) => (enemy.data = this.world.enemies[index]));
    this.planets.forEach((planet, index) => {
      if (planet.body) planet.body = this.world.planets[index - 1];
    });
  }

  addScrap(amount) {
    this.progress.scrap += amount;
  }

  unlockWeapon(id) {
    const { weapons } = this.progress;
    if (weapons.includes(id)) return;
    weapons.push(id);
    weapons.sort();
    const text = `Nueva arma: ${WEAPONS[id].name} (${id})`;
    this.showNotification(text, true);
    this.eventLogger.logSystem(text);
    this.audioManager.playPowerUp();
  }

  pay(cost) {
    if (this.progress.scrap < cost) return false;
    this.progress.scrap -= cost;
    this.audioManager.playPowerUp();
    return true;
  }

  buyUpgrade(key, cost) {
    if (!this.pay(cost)) return;
    this.progress.upgrades[key]++;
    this.stats = this.progress.getStats();
    this.player.shield = this.stats.shield;
    this.progress.save();
  }

  buyRepair(cost) {
    if (!this.pay(cost)) return;
    this.player.health = this.stats.health;
    this.progress.save();
  }

  buyWeapon(id, cost) {
    if (!this.pay(cost)) return;
    this.unlockWeapon(id);
    this.progress.save();
  }

  acceptMission(id, planet) {
    this.progress.mission = { id, planet, done: 0 };
    const { target } = Progress.findMission(this.progress.mission);
    if (target) this.setPlanetWaypoint(target);
    this.progress.save();
  }

  dropMission() {
    this.progress.mission = null;
    this.progress.save();
  }

  advanceMission(type, target) {
    const { mission } = this.progress;
    if (!mission) return;
    const goal = Progress.findMission(mission);
    if (goal.type !== type || goal.target !== target) return;
    mission.done++;
    if (mission.done < (goal.count || 1)) return;
    this.progress.mission = null;
    this.addScrap(goal.reward);
    this.showNotification(`Misión cumplida: +${goal.reward} de chatarra`, true);
    this.eventLogger.logSystem(`Misión cumplida: ${goal.text}`);
    this.audioManager.playPowerUp();
    this.progress.save();
  }

  setPlanetWaypoint(name) {
    const planet = this.findPlanetByName(name);
    if (!planet) return;
    this.minimapManager.waypoint = { x: planet.center.x, z: planet.center.z, planet, type: 'planet' };
    this.showNavigationNotification(name);
  }

  createZone({ x, z, r, t, d }) {
    const material = () =>
      new THREE.MeshBasicMaterial({ color: 0xff3030, transparent: true, opacity: 0.35, depthTest: false });
    const mesh = new THREE.Group();
    const ring = new THREE.Mesh(new THREE.RingGeometry(r - 0.6, r, 48), material());
    ring.material.opacity = 0.9;
    const fill = new THREE.Mesh(new THREE.CircleGeometry(r, 48), material());
    ring.renderOrder = fill.renderOrder = 40;
    mesh.add(ring, fill);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, 4, z);
    this.scene.add(mesh);
    this.zones.push({ mesh, fill, radius: r, life: t, total: t, damage: d });
  }

  updateZones() {
    this.zones = this.zones.filter((zone) => {
      zone.life--;
      zone.fill.scale.setScalar(Math.max(0.01, 1 - zone.life / zone.total));
      if (zone.life > 0) return true;
      const { x, z } = zone.mesh.position;
      const position = new THREE.Vector3(x, 5, z);
      this.createExplosion(position, zone.radius / 2, 0xff7a30);
      this.audioManager.playExplosion(1, position, this.playerShip.position);
      if (this.landingState === 'none' && position.distanceTo(this.playerShip.position) < zone.radius) {
        this.damagePlayer(zone.damage);
      }
      this.allies.forEach((ally) => {
        if (position.distanceTo(ally.mesh.position) < zone.radius) ally.health -= zone.damage;
      });
      this.removeMesh(zone.mesh);
      return false;
    });
  }

  updateRecovery() {
    const { player, stats } = this;
    player.energy = Math.min(stats.energy, player.energy + 0.25);
    if (this.shieldDelay > 0) this.shieldDelay--;
    else player.shield = Math.min(stats.shield, player.shield + stats.shield / 300);
    const { x, z } = this.playerShip.position;
    if (Math.hypot(x, z) < QFWorld.SAFE_RADIUS && this.tick % 2 === 0) {
      player.health = Math.min(stats.health, player.health + 1);
    }
  }

  keepInsideMap(position) {
    if (this.limitCooldown > 0) this.limitCooldown--;
    const distance = Math.hypot(position.x, position.z);
    if (distance <= QFWorld.MAP_RADIUS) return;
    position.x *= QFWorld.MAP_RADIUS / distance;
    position.z *= QFWorld.MAP_RADIUS / distance;
    if (this.limitCooldown > 0) return;
    this.limitCooldown = 300;
    this.showNotification('Límite del sector');
  }

  setText(id, text) {
    const element = document.getElementById(id);
    if (element.textContent !== String(text)) element.textContent = text;
  }

  updateMenu() {
    const saved = Progress.load();
    document.getElementById('continueBtn').hidden = !saved;
    document.getElementById('startBtn').textContent = saved ? 'NUEVA PARTIDA' : 'PLAY';
    this.confirmNewGame = Boolean(saved);
  }

  continueGame() {
    const saved = Progress.load();
    if (!saved || this.gameStarted) return;
    document.getElementById('intro').classList.add('hidden');
    this.beginPlay(saved);
  }

  async beginPlay(progress) {
    this.progress = progress;
    this.selectedShipType = progress.ship;
    this.createPlayer();
    this.resetWorld();
    this.resetPlayer();
    this.progress.save();
    await this.audioManager.start();
    this.audioManager.playPowerUp();
    this.gameStarted = true;
    this.setInitialWaypoint();
    this.net.connect();
  }

  resetPlayer() {
    this.isGameOver = false;
    this.stats = this.progress.getStats();
    Object.assign(this.player, { health: this.stats.health, shield: this.stats.shield, energy: this.stats.energy });
    this.player.effects.speed.active = false;
    this.player.effects.damage.active = false;
    this.nextShot = {};
    this.keys = {};
    this.fireQueued = false;
    this.shieldDelay = 0;
    this.collisionCooldown = 0;
    this.planetHitCooldown = 0;
    this.playerVelocity.set(0, 0, 0);
    this.switchWeapon(1);

    this.landingState = 'none';
    this.landingTarget = null;
    this.removeLandingGlow();
    this.restorePlayerDepth();
    this.minimapManager.clearWaypoint();
    this.removeWaypointIndicator();
    this.waypointReachedCooldown = 0;
    document.getElementById('dialogueSystem').classList.add('hidden');
    this.landingPrompts.forEach((prompt) => (prompt.style.display = 'none'));
    const lists = ['allies', 'trails', 'bullets', 'enemyBullets', 'zones', 'artifacts', 'mines', 'empBursts'];
    [...lists, 'homingMissiles', 'explosions'].forEach((list) => {
      this[list].forEach((item) => this.removeMesh(item.mesh));
      this[list] = [];
    });
    this.playerShip.scale.setScalar(1);
    this.playerShip.position.copy(this.findSpawnPoint());
    this.followPlayer();
    this.updateHUD();
  }
}
const game = new SpaceShooter();
