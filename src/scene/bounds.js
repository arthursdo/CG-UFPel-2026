// Calcula a "caixa" que envolve um modelo (bounding box) a partir do fluxo de
// posicoes (x,y,z, x,y,z, ...). Usar pra descobrir onde o modelo esta e qual o
// tamanho dele e, com isso, posicionar a camera de um jeito que ele caiba na
// tela -- vale tanto pra cena principal quanto pras miniaturas do menu da direita.

/**
 * @param {number[]} positions  fluxo linear [x,y,z, x,y,z, ...]
 * @return {{min: number[], max: number[], center: number[], size: number}}
 *   o canto minimo e o maximo em cada eixo, o centro da caixa e a maior dimensao
 *   (size, com piso em 1 pra nunca dar zero).
 */
export function boundingBox(positions) {
  // Comecar com o min "la no infinito" e o max "no menos infinito" e ir
  // encolhendo/crescendo ao olhar cada ponto.
  var min = [Infinity, Infinity, Infinity];
  var max = [-Infinity, -Infinity, -Infinity];
  for (var i = 0; i < positions.length; i += 3) {
    for (var c = 0; c < 3; c++) {        // c e o eixo: 0 = x, 1 = y, 2 = z
      var v = positions[i + c];
      if (v < min[c]) min[c] = v;
      if (v > max[c]) max[c] = v;
    }
  }
  return {
    min: min,
    max: max,
    center: [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2],
    size: Math.max(max[0] - min[0], max[1] - min[1], max[2] - min[2]) || 1,
  };
}
