// Hierarquia da cena (scene graph). Estrutura copiada direto do exemplo do
// webgl2fundamentals: https://webgl2fundamentals.org/webgl/lessons/webgl-scene-graph.html
//
// La cada no (Node) tem uma lista de children, uma localMatrix, uma worldMatrix e
// uma "source" (a fonte da transformacao local -- aqui um TRS). O setParent mantem
// as listas de pai/filho em dia dos dois lados, e o updateWorldMatrix desce a
// arvore a partir das raizes calculando worldMatrix = worldDoPai * local. Os nomes
// de funcao/variavel foram mantidos iguais aos do exemplo, de proposito.

import {m4} from '../gl/glHelpers.js';

// TRS: a "source" da matriz local de um no. Guarda translation/rotation/scale e
// sabe montar a matriz local (T * R * S) escrevendo no dst que o no manda (que e a
// localMatrix do no). Igualzinho ao TRS do exemplo.
export function TRS() {
  this.translation = [0, 0, 0];
  this.rotation = [0, 0, 0];
  this.scale = [1, 1, 1];
}

TRS.prototype.getMatrix = function(dst) {
  dst = dst || new Float32Array(16);
  var t = this.translation;
  var r = this.rotation;
  var s = this.scale;
  // a ordem importa: primeiro transladar, depois girar em X, Y, Z e por ultimo
  // escalar -- tudo escrevendo no mesmo dst (o m4 aceita dst === a no multiply).
  m4.translation(t[0], t[1], t[2], dst);
  m4.xRotate(dst, r[0], dst);
  m4.yRotate(dst, r[1], dst);
  m4.zRotate(dst, r[2], dst);
  m4.scale(dst, s[0], s[1], s[2], dst);
  return dst;
};

// Node: um no da arvore da cena. Mesma estrutura do exemplo (children/localMatrix/
// worldMatrix/source). Os campos extras do editor (model/name/animacao) quem
// pendura e o createInstance (ver instance.js).
export function Node(source) {
  this.children = [];
  this.localMatrix = m4.identity();
  this.worldMatrix = m4.identity();
  this.source = source;
}

// Liga este no a um pai novo (ou null pra virar raiz), tirando do pai antigo e
// pondo no novo. Copiado do exemplo (Node.prototype.setParent).
Node.prototype.setParent = function(parent) {
  // tira do pai antigo (se tinha)
  if (this.parent) {
    var ndx = this.parent.children.indexOf(this);
    if (ndx >= 0) {
      this.parent.children.splice(ndx, 1);
    }
  }
  // poe no pai novo (se tem)
  if (parent) {
    parent.children.push(this);
  }
  this.parent = parent;
};

// Recalcula a worldMatrix deste no e, em cascata, a de todos os filhos. Primeiro
// pede pro source montar a localMatrix; ai mundo = mundoDoPai * local (ou, na
// raiz, mundo = local). Chamado uma vez por frame nas raizes, atualiza a arvore
// inteira. Copiado do exemplo (Node.prototype.updateWorldMatrix).
Node.prototype.updateWorldMatrix = function(parentWorldMatrix) {
  var source = this.source;
  if (source) {
    source.getMatrix(this.localMatrix);
  }
  if (parentWorldMatrix) {
    // tem pai: encaixa o local dentro do mundo do pai
    m4.multiply(parentWorldMatrix, this.localMatrix, this.worldMatrix);
  } else {
    // raiz: o mundo e o proprio local
    m4.copy(this.localMatrix, this.worldMatrix);
  }
  // desce pros filhos passando a worldMatrix recem-calculada
  var worldMatrix = this.worldMatrix;
  this.children.forEach(function (child) {
    child.updateWorldMatrix(worldMatrix);
  });
};

/**
 * Diz se `a` e ancestral de `b` (vai subindo pelos pais de `b`). Esse helper nao
 * vem do exemplo: serve na UI pra nao deixar escolher como pai um descendente do
 * proprio objeto -- senao criaria um ciclo e a recursao do updateWorldMatrix nunca
 * pararia.
 *
 * @param {object} a
 * @param {{parent: ?object}} b
 * @return {boolean}
 */
export function isAncestor(a, b) {
  var p = b.parent;
  while (p) {
    if (p === a) return true;
    p = p.parent;
  }
  return false;
}
