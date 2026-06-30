// O Model guarda a parte "pesada" de um modelo: a geometria ja mandada pra GPU
// (o VAO com os buffers, INDEXADO) e a textura. A ideia central do trabalho e que
// ele existe UMA unica vez na memoria -- varias instancias na cena apontam pro
// mesmo Model e compartilham esse VAO e essa textura, em vez de cada objeto
// carregar a geometria de novo. Resumindo: "1 modelo = 1 copia na memoria".
//
// O VAO ja vem preparado pra desenho INSTANCIADO: alem dos buffers de posicao,
// coord de textura e indices, ele tem um buffer de matriz POR-INSTANCIA. Assim a
// cena desenha todas as instancias de um modelo numa unica chamada
// (drawElementsInstanced). https://webgl2fundamentals.org/webgl/lessons/webgl-instanced-drawing.html
//
// Campos do Model:
//   name         nome do modelo, so pra identificar
//   vao          Vertex Array Object (posicao + coord de textura + indices + matriz/instancia)
//   numElements  quantos indices desenhar com drawElements (indices.length)
//   texture      a textura WebGL, compartilhada
//   matrixBuffer buffer da matriz por-instancia (a cena reescreve nele a cada frame)

/**
 * Monta um Model a partir do que o objLoader devolveu: manda a geometria indexada
 * pra GPU (VAO + buffers + indices) uma vez so, prepara o buffer de matriz
 * por-instancia e guarda a textura.
 *
 * @param {WebGL2RenderingContext} gl
 * @param {{positions: number[], texcoords: number[], indices: number[]}} geometry  saida do loadOBJModel
 * @param {{position: number, texcoord: number, matrix: number}} attribs  locations dos atributos do shader
 * @param {string} [name]
 * @param {WebGLTexture} [texture]  textura ja criada (ver createTexture)
 * @return {{name: string, vao: WebGLVertexArrayObject, numElements: number, texture: WebGLTexture, matrixBuffer: WebGLBuffer}}
 */
export function createModel(gl, geometry, attribs, name = "", texture = null) {
  // O VAO "grava" toda a configuracao de atributos (e qual buffer de indices usar)
  // feita agora, pra depois bastar um bindVertexArray na hora de desenhar.
  var vao = gl.createVertexArray();
  gl.bindVertexArray(vao);

  // Posicoes (x, y, z) dos vertices unicos que o loader montou.
  var positionBuffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(geometry.positions), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(attribs.position);
  gl.vertexAttribPointer(attribs.position, 3, gl.FLOAT, false, 0, 0);

  // Coordenadas de textura (u, v) dos mesmos vertices unicos. E isso que "veste"
  // o modelo com a imagem.
  var texcoordBuffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, texcoordBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(geometry.texcoords), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(attribs.texcoord);
  gl.vertexAttribPointer(attribs.texcoord, 2, gl.FLOAT, false, 0, 0);

  // Buffer da MATRIZ POR-INSTANCIA. Um mat4 nao cabe num atributo so, entao ele
  // ocupa 4 locations consecutivas (matrix+0 .. matrix+3), cada uma com um vec4
  // (uma "linha" da matriz). O vertexAttribDivisor(loc, 1) e a chave do instancing:
  // diz "avanca 1 matriz por INSTANCIA, nao por vertice", entao cada instancia
  // desenhada pega a sua matriz. Os dados em si a cena escreve por frame (bufferData).
  // Montagem igual a da licao: https://webgl2fundamentals.org/webgl/lessons/webgl-instanced-drawing.html
  var matrixBuffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, matrixBuffer);
  var bytesPerMatrix = 4 * 16;   // 16 floats * 4 bytes cada
  for (var i = 0; i < 4; ++i) {
    var loc = attribs.matrix + i;
    gl.enableVertexAttribArray(loc);
    // (size 4 = um vec4; stride = a matriz inteira; offset = a linha i, em bytes)
    gl.vertexAttribPointer(loc, 4, gl.FLOAT, false, bytesPerMatrix, i * 16);
    gl.vertexAttribDivisor(loc, 1);
  }

  // Buffer de INDICES (ELEMENT_ARRAY_BUFFER): a ordem em que os vertices formam os
  // triangulos. Faz parte do estado do VAO, entao deve ficar ligado aqui e NAO ser
  // desligado antes de soltar o VAO. Usar Uint32 (WebGL2 aceita gl.UNSIGNED_INT) pra
  // nao ficar preso ao limite de 65535 vertices em modelos maiores.
  var indexBuffer = gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(geometry.indices), gl.STATIC_DRAW);

  // Desligar o VAO pra nao mexer nele sem querer depois; o desenho faz o bind de novo.
  gl.bindVertexArray(null);

  return {
    name: name,
    vao: vao,
    numElements: geometry.indices.length,
    texture: texture,
    matrixBuffer: matrixBuffer,
  };
}
