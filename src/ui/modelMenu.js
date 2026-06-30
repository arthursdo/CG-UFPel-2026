// Painel da direita: a lista de modelos que o usuario pode adicionar na cena.
//
// Pra cada modelo, montar um item HTML com uma miniatura 3D (cada um no seu
// proprio <canvas>) e o nome embaixo. Clicar no item chama onPick(entry), e a
// cena usa isso pra criar uma instancia daquele modelo.
//
// PAGINACAO: cada miniatura gasta um contexto WebGL, e o pacote tem dezenas de
// modelos. Como o navegador limita os contextos (uns 16), mostrar so itemsPerPage
// por vez; ao trocar de pagina, liberar os contextos da pagina anterior
// (WEBGL_lose_context) antes de criar os da nova -- senao estoura.
//
// As miniaturas tambem aparecem texturizadas. Como textura nao da pra
// compartilhar entre contextos diferentes, cada miniatura recria a textura no
// seu contexto, a partir da imagem que a cena ja carregou (textureImage).
//
// Tudo aqui e HTML/DOM (fora do canvas principal).

import {createModel} from '../scene/model.js';
import {boundingBox} from '../scene/bounds.js';
import {m4, createTexture} from '../gl/glHelpers.js';
import {vertexShaderSource, fragmentShaderSource} from '../gl/shaders.js';

// Monta um mini-renderer 3D pra um modelo dentro de um <canvas>. Devolve
// { draw(angle), gl }: o draw redesenha o modelo girado no angulo dado, e o gl e
// o contexto (guardado pra poder liberar quando sair da pagina). Da null se o
// navegador nao tiver WebGL2.
function createPreview(canvas, entry, textureImage) {
  var gl = canvas.getContext("webgl2");
  if (!gl) return null;

  var program = webglUtils.createProgramFromSources(gl,
      [vertexShaderSource, fragmentShaderSource]);
  var attribs = {
    position: gl.getAttribLocation(program, "a_position"),
    texcoord: gl.getAttribLocation(program, "a_texcoord"),
    matrix:   gl.getAttribLocation(program, "matrix"),   // mat4 por-instancia (ocupa 4 locations)
  };
  var textureLocation = gl.getUniformLocation(program, "u_texture");

  // Textura no contexto DESTA miniatura, feita a partir da imagem que a cena carregou.
  var texture = textureImage ? createTexture(gl, textureImage) : null;

  var model = createModel(gl, entry.geometry, attribs, "preview", texture);
  var box = boundingBox(entry.geometry.positions);

  function draw(angle) {
    webglUtils.resizeCanvasToDisplaySize(gl.canvas);
    gl.viewport(0, 0, gl.canvas.width, gl.canvas.height);
    gl.clearColor(0.07, 0.07, 0.09, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
    gl.useProgram(program);
    gl.bindVertexArray(model.vao);

    // a miniatura mostra a textura do modelo
    gl.uniform1i(textureLocation, 0);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, model.texture);

    var aspect = gl.canvas.clientWidth / gl.canvas.clientHeight;
    var proj = m4.perspective(Math.PI / 4, aspect, box.size * 0.01, box.size * 100);

    // camera dando voltas em torno do modelo, um pouco de cima
    var radius = box.size * 2.2;
    var eye = [
      box.center[0] + Math.sin(angle) * radius,
      box.center[1] + box.size * 0.6,
      box.center[2] + Math.cos(angle) * radius,
    ];
    var view = m4.inverse(m4.lookAt(eye, box.center, [0, 1, 0]));
    // A miniatura e uma instancia so: mandar 1 matriz pro buffer por-instancia e
    // desenhar com drawElementsInstanced (mesmo caminho da cena, com 1 instancia).
    gl.bindBuffer(gl.ARRAY_BUFFER, model.matrixBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, m4.multiply(proj, view), gl.DYNAMIC_DRAW);
    gl.drawElementsInstanced(gl.TRIANGLES, model.numElements, gl.UNSIGNED_INT, 0, 1);
  }

  return { draw: draw, gl: gl };
}

/**
 * Monta o painel de selecao de modelos, com paginacao.
 *
 * @param {HTMLElement} container  onde inserir (ex.: #modelList)
 * @param {{name: string, geometry: object}[]} catalog  todos os modelos
 * @param {(entry: object) => void} onPick  chamado ao clicar num modelo
 * @param {HTMLImageElement} [textureImage]  imagem de textura ja carregada
 * @param {number} [itemsPerPage]  quantos modelos por pagina (padrao: todos)
 */
export function buildModelMenu(container, catalog, onPick, textureImage, itemsPerPage) {
  container.innerHTML = "";
  itemsPerPage = itemsPerPage || catalog.length || 1;
  var pageCount = Math.max(1, Math.ceil(catalog.length / itemsPerPage));
  var page = 0;
  var previews = [];   // os draws da pagina que esta na tela
  var contexts = [];   // e os contextos WebGL dela (pra liberar ao paginar)

  // Os botoes de navegacao ficam no topo (fixos quando rola a lista).
  var nav = document.createElement("div");
  nav.className = "model-pagination";
  var prevBtn = document.createElement("button");
  prevBtn.type = "button";
  prevBtn.textContent = "<";
  var pageLabel = document.createElement("span");
  pageLabel.className = "model-page-label";
  var nextBtn = document.createElement("button");
  nextBtn.type = "button";
  nextBtn.textContent = ">";
  nav.appendChild(prevBtn);
  nav.appendChild(pageLabel);
  nav.appendChild(nextBtn);
  container.appendChild(nav);

  // Onde os itens da pagina atual vao.
  var listEl = document.createElement("div");
  listEl.className = "model-list-page";
  container.appendChild(listEl);

  // Antes de montar uma pagina nova, jogar fora a antiga: liberar os contextos
  // WebGL (senao eles ficam acumulando ate o navegador reclamar) e limpar a lista.
  function disposeCurrent() {
    for (var i = 0; i < contexts.length; i++) {
      var ext = contexts[i].getExtension("WEBGL_lose_context");
      if (ext) ext.loseContext();
    }
    contexts = [];
    previews = [];
    listEl.innerHTML = "";
  }

  function renderPage() {
    disposeCurrent();
    var start = page * itemsPerPage;
    catalog.slice(start, start + itemsPerPage).forEach(function (entry) {
      var item = document.createElement("div");
      item.className = "model-item";

      var canvas = document.createElement("canvas");
      canvas.className = "model-preview";
      item.appendChild(canvas);

      var label = document.createElement("div");
      label.className = "model-name";
      label.textContent = entry.name;
      item.appendChild(label);

      item.addEventListener("click", function () { onPick(entry); });
      listEl.appendChild(item);

      var made = createPreview(canvas, entry, textureImage);
      if (made) {
        previews.push(made.draw);
        contexts.push(made.gl);
      }
    });

    pageLabel.textContent = "Pagina " + (page + 1) + "/" + pageCount;
    prevBtn.disabled = (page === 0);
    nextBtn.disabled = (page >= pageCount - 1);
  }

  prevBtn.addEventListener("click", function () { if (page > 0) { page--; renderPage(); } });
  nextBtn.addEventListener("click", function () { if (page < pageCount - 1) { page++; renderPage(); } });

  renderPage();

  // Loop leve (requestAnimationFrame) que vai girando as miniaturas da pagina atual.
  var angle = 0;
  function frame() {
    angle += 0.01;
    for (var i = 0; i < previews.length; i++) previews[i](angle);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
