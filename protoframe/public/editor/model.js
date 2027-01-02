/* La solapa Modelos: la lista de figuras de un modelo y una vista para girarlo. Tocar una figura en la vista la elige */
import * as THREE from '../frame/vendor/three.js';
import { build, shapeOf } from '../frame/view/models.js';
import { el } from '../frame/ui/dom.js';
import { SHAPES } from './schema.js';

export class ModelEditor {
  constructor({ recipe, team, change }) {
    Object.assign(this, { recipe, team, change, chosen: 0, angle: [0.7, 0.45] });
    this.canvas = el('canvas', { class: 'viewer', tabIndex: 0, 'aria-label': 'El modelo. Arrastra para girarlo' });
    this.list = el('div', { class: 'figures' });
    this.fields = el('div', { class: 'figure' });
    this.root = el('div', { class: 'modeler' }, this.canvas, el('div', {}, this.list, this.fields));
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, alpha: true });
    this.scene = new THREE.Scene();
    this.scene.add(new THREE.HemisphereLight('#ffffff', '#8a8578', 2.2));
    const sun = new THREE.DirectionalLight('#fff3dc', 2.6);
    sun.position.set(-3, 5, 4);
    this.scene.add(sun, new THREE.GridHelper(8, 8, '#f2b632', '#46685f'));
    this.camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
    this.holder = new THREE.Group();
    this.scene.add(this.holder);
    this.listen();
    this.rebuild();
    this.drawList();
    this.watch = new ResizeObserver(() => this.render());
    this.watch.observe(this.canvas);
  }
  listen() {
    let from = null;
    this.canvas.addEventListener('pointerdown', (e) => {
      from = { x: e.clientX, y: e.clientY, far: 0 };
      this.canvas.setPointerCapture(e.pointerId);
    });
    this.canvas.addEventListener('pointermove', (e) => {
      if (!from) return;
      const [dx, dy] = [e.clientX - from.x, e.clientY - from.y];
      from = { x: e.clientX, y: e.clientY, far: from.far + Math.abs(dx) + Math.abs(dy) };
      this.angle = [this.angle[0] - dx * 0.01, Math.max(-0.2, Math.min(1.5, this.angle[1] + dy * 0.01))];
      this.render();
    });
    this.canvas.addEventListener('pointerup', (e) => {
      if (from?.far < 5) this.pick(e);
      from = null;
    });
    this.canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.zoom = Math.max(0.4, Math.min(3, (this.zoom ?? 1) * (1 + Math.sign(e.deltaY) * 0.1)));
      this.render();
    }, { passive: false });
  }
  rebuild() {
    this.holder.clear();
    const parts = build(this.recipe.filter(({ shape }) => shape !== 'radar'));
    const look = { body: {}, team: { color: this.team }, glow: {} };
    Object.entries(parts).forEach(([role, geometry]) => geometry && this.holder.add(new THREE.Mesh(geometry, role === 'glow' ? new THREE.MeshBasicMaterial({ vertexColors: true }) : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, ...look[role] }))));
    this.ball = new THREE.Box3().setFromObject(this.holder).getBoundingSphere(new THREE.Sphere());
    this.outline();
  }
  // Un borde alrededor de la figura elegida
  outline() {
    this.scene.remove(this.frame);
    const item = this.recipe[this.chosen];
    this.frame = new THREE.Group();
    if (item && item.shape !== 'radar') {
      [false, ...(item.twin ? [true] : [])].forEach((isMirror) => this.frame.add(new THREE.LineSegments(new THREE.EdgesGeometry(shapeOf(item, isMirror), 25), new THREE.LineBasicMaterial({ color: '#ffe14a', depthTest: false }))));
    }
    this.scene.add(this.frame);
    this.render();
  }
  render() {
    const { clientWidth: w, clientHeight: h } = this.canvas;
    if (!w || !h) return;
    this.renderer.setPixelRatio(Math.min(2, devicePixelRatio));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    const far = Math.max(1, this.ball.radius || 1) * 4.3 * (this.zoom ?? 1);
    const [turn, tilt] = this.angle;
    const center = Number.isFinite(this.ball.center.x) ? this.ball.center : new THREE.Vector3();
    this.camera.position.set(center.x + Math.sin(turn) * Math.cos(tilt) * far, center.y + Math.sin(tilt) * far, center.z + Math.cos(turn) * Math.cos(tilt) * far);
    this.camera.lookAt(center);
    this.renderer.render(this.scene, this.camera);
  }
  pick(e) {
    const box = this.canvas.getBoundingClientRect();
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(((e.clientX - box.left) / box.width) * 2 - 1, -((e.clientY - box.top) / box.height) * 2 + 1), this.camera);
    let best = null;
    this.recipe.forEach((item, i) => {
      if (item.shape === 'radar') return;
      [false, ...(item.twin ? [true] : [])].forEach((isMirror) => {
        const [hit] = ray.intersectObject(new THREE.Mesh(shapeOf(item, isMirror), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })));
        if (hit && (!best || hit.distance < best.far)) best = { i, far: hit.distance };
      });
    });
    if (best) this.choose(best.i);
  }
  choose(i) {
    this.chosen = i;
    this.outline();
    this.drawList();
    this.list.querySelector('.on')?.scrollIntoView({ block: 'nearest' });
  }
  touch() {
    this.rebuild();
    this.change();
  }
  drawList() {
    this.list.replaceChildren(
      ...this.recipe.map((item, i) => el('button', { class: i === this.chosen ? 'on' : '', onclick: () => this.choose(i) }, el('i', { style: { background: item.color === 'team' ? this.team : (item.color ?? '#ccc') } }), SHAPES[item.shape ?? 'box'] ?? item.shape)),
      el('button', { class: 'add', onclick: () => {
        this.recipe.push({ shape: 'box', size: [0.5, 0.5, 0.5], at: [0, 0.25, 0], color: '#c9a36a' });
        this.touch();
        this.choose(this.recipe.length - 1);
      } }, 'Agregar figura')
    );
    this.drawFields();
  }
  drawFields() {
    const item = this.recipe[this.chosen];
    if (!item) {
      this.fields.replaceChildren();
      return;
    }
    const trio = (key, label, names, step, normal) => el('div', { class: 'trio' }, el('span', {}, label), names.map((name, i) => el('label', {}, name, el('input', { type: 'number', step, value: (item[key] ?? normal)[i], oninput: (e) => {
      const list = [...(item[key] ?? normal)];
      list[i] = Number(e.target.value) || 0;
      item[key] = list;
      this.touch();
    } }))));
    const check = (key, label) => el('label', { class: 'row check' }, el('input', { type: 'checkbox', checked: Boolean(item[key]), onchange: (e) => {
      if (e.target.checked) item[key] = true;
      else delete item[key];
      this.touch();
    } }), el('span', { class: 'label' }, label));
    const shape = el('select', { 'aria-label': 'Figura', onchange: () => {
      item.shape = shape.value;
      this.touch();
      this.drawList();
    } }, Object.entries(SHAPES).map(([key, name]) => el('option', { value: key, selected: key === item.shape }, name)));
    const color = el('input', { type: 'color', value: item.color === 'team' ? this.team : (item.color ?? '#cccccc'), disabled: item.color === 'team', 'aria-label': 'Color', oninput: () => {
      item.color = color.value;
      this.touch();
    } });
    this.fields.replaceChildren(
      el('div', { class: 'pair' }, shape, color, el('label', { class: 'check' }, el('input', { type: 'checkbox', checked: item.color === 'team', onchange: (e) => {
        item.color = e.target.checked ? 'team' : '#c9a36a';
        this.touch();
        this.drawList();
      } }), 'Color del equipo')),
      trio('size', 'Tamaño', ['ancho', 'alto', 'fondo'], 0.05, [1, 1, 1]), trio('at', 'Lugar', ['costado', 'alto', 'adelante'], 0.05, [0, 0, 0]), trio('turn', 'Giro', ['cabecea', 'gira', 'ladea'], 5, [0, 0, 0]),
      check('twin', 'Repetir en espejo'), check('glow', 'Brilla sola'),
      el('div', { class: 'pair' }, el('button', { onclick: () => {
        this.recipe.splice(this.chosen + 1, 0, structuredClone(item));
        this.touch();
        this.choose(this.chosen + 1);
      } }, 'Duplicar'), el('button', { onclick: () => {
        this.recipe.splice(this.chosen, 1);
        this.touch();
        this.choose(Math.max(0, this.chosen - 1));
      } }, 'Quitar'))
    );
  }
  dispose() {
    this.watch.disconnect();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}
