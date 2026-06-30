// A Instance e a versao "leve" de um objeto na cena: ela aponta pro Model (NAO
// copia a geometria) e guarda so o que e dela. Assim da pra desenhar varios objetos
// do mesmo Model -- cada um com a sua matriz -- usando uma geometria so.
//
// Na pratica uma instancia E um Node do scene graph (ver sceneGraph.js, copiado
// de https://webgl2fundamentals.org/webgl/lessons/webgl-scene-graph.html). O Node
// ja traz children/parent/localMatrix/worldMatrix/source; aqui basta criar o no com
// um TRS de source e pendurar o que e do editor:
//   model        referencia pro Model compartilhado (geometria + textura)
//   name         rotulo unico ("Barrel_A #1", "#2", ...) que aparece na selecao
//   animacao     { ativa, destino:[x,y,z], velocidade }: ligada, a instancia
//                desliza ate o destino na velocidade escolhida (unidades por segundo)
//
// translation/rotation/scale moram no source (TRS). Deixar tambem um atalho com a
// MESMA array aqui no no (node.translation === node.source.translation) so pra o
// editor mexer direto sem precisar saber do TRS. A textura NAO fica aqui -- vem do
// Model, que e compartilhado.

import {Node, TRS} from './sceneGraph.js';

/**
 * Cria uma Instance (um Node com TRS de source) apontando pra um Model. Sem
 * transform, ela nasce na origem, sem rotacao e escala 1.
 *
 * @param {object} model  um Model (de createModel)
 * @param {{translation?: number[], rotation?: number[], scale?: number[]}} [transform]
 * @param {string} [name]  rotulo unico pra lista de selecao
 * @return {object} o Node criado (com model/name/animacao + atalhos de transform)
 */
export function createInstance(model, transform = {}, name = "") {
  // O source que monta a matriz local: um TRS (translation/rotation/scale).
  var trs = new TRS();
  if (transform.translation) trs.translation = transform.translation;
  if (transform.rotation)    trs.rotation    = transform.rotation;
  if (transform.scale)       trs.scale       = transform.scale;

  var node = new Node(trs);
  node.model = model;
  node.name = name;
  // Animacao propria da instancia (um objeto novo a cada chamada, pra duas
  // instancias nao compartilharem o mesmo). Nasce desligada.
  node.animacao = { ativa: false, destino: [0, 0, 0], velocidade: 1 };

  // Atalhos pro editor: as MESMAS arrays do TRS. Editar node.translation[i] e
  // editar node.source.translation[i], entao a matriz local sai certa no proximo frame.
  node.translation = trs.translation;
  node.rotation = trs.rotation;
  node.scale = trs.scale;

  return node;
}

/**
 * Avanca a animacao da instancia por um frame. Se estiver ativa, empurra a
 * translation em direcao ao destino andando velocidade*deltaTime -- multiplicar
 * pelo deltaTime e o truque pra velocidade ficar igual em qualquer taxa de quadros
 * (ver https://webgl2fundamentals.org/webgl/lessons/webgl-animation.html). Quando
 * chega bem perto (mais proximo que um avanco), gruda no destino. Por mexer na
 * transformacao LOCAL, os filhos na hierarquia acompanham sozinhos.
 *
 * @param {{translation: number[], animacao: {ativa: boolean, destino: number[], velocidade: number}}} instance
 * @param {number} deltaTime  segundos desde o ultimo frame
 */
export function stepAnimation(instance, deltaTime) {
  var a = instance.animacao;
  if (!a || !a.ativa) return;

  var t = instance.translation;
  var d = a.destino;
  var dx = d[0] - t[0];
  var dy = d[1] - t[1];
  var dz = d[2] - t[2];
  var dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
  var step = a.velocidade * deltaTime;

  if (dist <= step || dist < 1e-6) {
    // chegou: gruda no destino (continua "ativa", so que parada)
    t[0] = d[0];
    t[1] = d[1];
    t[2] = d[2];
  } else {
    // ainda longe: avanca na direcao do destino (usando o vetor normalizado)
    t[0] += dx / dist * step;
    t[1] += dy / dist * step;
    t[2] += dz / dist * step;
  }
}
