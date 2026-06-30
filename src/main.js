import {loadOBJModel} from './loaders/objLoader.js';
import {createModel} from './scene/model.js';
import {createInstance, stepAnimation} from './scene/instance.js';
import {boundingBox} from './scene/bounds.js';
import {buildModelMenu} from './ui/modelMenu.js';
import {buildEditorMenu} from './ui/editorMenu.js';
import {salvarCena, baixarJSON, lerArquivoJSON, carregarCena} from './io/sceneIO.js';
import {m4, loadImage, createTexture} from './gl/glHelpers.js';
import {vertexShaderSource, fragmentShaderSource} from './gl/shaders.js';

"use strict";

// Variaveis globais:
const MODELS_PATH = "models/";
var MODEL_LIST = [];
var ITEMS_PER_PAGE = 6;         // Maximo de 16 instancias do webgl

// No navegador não tem acesso ao FS local, então solicitar como pagina WEB
async function listFiles(dir) {
  try {
    const response = await fetch(dir);
    const html = await response.text();
    const doc = new DOMParser().parseFromString(html, "text/html");
    const links = doc.querySelectorAll("a");
    for (const link of links) {
      const href = link.getAttribute("href");
      if (!href || !href.endsWith(".obj")) continue;
      const file = decodeURIComponent(href);
      MODEL_LIST.push({ name: file.slice(0, -4), url: dir + file });
    }
  } catch (err) {
    console.error(err);
  }
}

// Todos os modelos deste pacote usam a MESMA textura, entao deixar o caminho fixo
// aqui (se trocar o pacote, e so mudar isto).
var TEXTURE_URL = "models/prototypebits_texture.png";

async function main() {

  // pega o contexto WebGL2 do canvas
  /** @type {HTMLCanvasElement} */
  var canvas = document.querySelector("#canvas");
  var gl = canvas.getContext("webgl2");
  if (!gl) {
    return;
  }

  // compila os shaders e linka num programa (usando o util do webgl2fundamentals pra isso)
  var program = webglUtils.createProgramFromSources(gl,
      [vertexShaderSource, fragmentShaderSource]);

  // pega as "locations" dos atributos e uniforms do shader pra usar depois
  var attribs = {
    position: gl.getAttribLocation(program, "a_position"),
    texcoord: gl.getAttribLocation(program, "a_texcoord"),
    matrix:   gl.getAttribLocation(program, "matrix"),   // mat4 por-instancia (ocupa 4 locations)
  };
  var textureLocation = gl.getUniformLocation(program, "u_texture");

  // descobre todos os .obj da pasta e carrega a geometria de cada um (uma vez so)
  await listFiles(MODELS_PATH);
  console.log("Modelos encontrados:", MODEL_LIST.length);
  var catalog = await loadCatalog(MODEL_LIST);

  // mapa nome -> entrada do catalogo, pra achar rapido (usado ao criar Model e ao carregar cena)
  var catalogByName = {};
  catalog.forEach(function (e) { catalogByName[e.name] = e; });

  // Carrega a textura (do caminho fixo) uma unica vez e compartilha: a mesma
  // imagem (textureImage) vai pras miniaturas, que recriam a textura no contexto
  // delas; e sceneTexture e a textura no contexto da cena, usada por todos os modelos.
  var textureImage = await loadImage(TEXTURE_URL);
  var sceneTexture = createTexture(gl, textureImage);

  // A cena e simplesmente uma lista de instancias. Comeca VAZIA -- o usuario vai
  // adicionando ao clicar no menu da direita. Cada TIPO de modelo vira UM Model na
  // GPU (guardado no cache sceneModels) e e compartilhado por todas as suas
  // instancias -- essa e a regra de ouro: "1 modelo = 1 copia na memoria".
  var instances = [];
  var sceneModels = {};

  // modelCounts: quantas instancias de cada modelo ja foram criadas (so cresce), pra dar
  // um nome unico pra cada uma ("Barrel_A #1", "#2", ...).
  var modelCounts = {};

  // Caixa que envolve tudo o que tem na cena, pra camera saber o que enquadrar.
  var sceneMin = null;
  var sceneMax = null;

  // Garante o Model (na GPU) de um modelo pelo nome: usa o catalogo + o cache
  // sceneModels (1 Model por nome, compartilhado). Usado tanto ao adicionar um
  // objeto quanto ao reconstruir uma cena salva.
  function getModel(nome) {
    if (!sceneModels[nome]) {
      var entry = catalogByName[nome];
      if (!entry) return null;
      sceneModels[nome] = createModel(gl, entry.geometry, attribs, nome, sceneTexture);
    }
    return sceneModels[nome];
  }

  // Cria uma instancia do modelo que foi clicado, ali no centro da cena.
  function addInstance(entry) {
    var model = getModel(entry.name);   // cria ou reaproveita o Model (1 por nome)

    // nome unico e legivel pra aparecer na lista de selecao
    modelCounts[entry.name] = (modelCounts[entry.name] || 0) + 1;
    var name = entry.name + " #" + modelCounts[entry.name];

    var instance = createInstance(model, {}, name);
    instances.push(instance);

    // Cresce a caixa da cena com este modelo (as instancias nascem na origem).
    if (!sceneMin) {
      sceneMin = entry.min.slice();
      sceneMax = entry.max.slice();
    } else {
      for (var c = 0; c < 3; c++) {
        if (entry.min[c] < sceneMin[c]) sceneMin[c] = entry.min[c];
        if (entry.max[c] > sceneMax[c]) sceneMax[c] = entry.max[c];
      }
    }

    // o objeto recem-criado ja entra selecionado (pelo refresh, no ultimo indice)
    editorMenu.refresh(instances, instances.length - 1);

    drawScene();
  }

  // Remove a instancia selecionada da cena (botao "Apagar objeto").
  function deleteInstance(instance) {
    var idx = instances.indexOf(instance);
    if (idx === -1) return;

    // Soltar os filhos (eles viram raiz) e desligar este no do proprio pai, sempre
    // pelo setParent pra manter as listas de filhos certinhas dos dois lados.
    var kids = instance.children.slice();   // copia: setParent mexe em children
    for (var k = 0; k < kids.length; k++) kids[k].setParent(null);
    instance.setParent(null);

    instances.splice(idx, 1);

    if (instances.length === 0) {
      // ficou vazio: zera o enquadramento pro proximo objeto comecar limpo
      sceneMin = null;
      sceneMax = null;
      editorMenu.refresh(instances, -1);
    } else {
      // seleciona o vizinho: o mesmo indice, ou o ultimo se apagou o do fim
      var newIdx = Math.min(idx, instances.length - 1);
      editorMenu.refresh(instances, newIdx);
    }

    drawScene();
  }

  // Troca a cena atual pela cena descrita num JSON carregado.
  function carregarCenaNaTela(data) {
    // remonta em 2 passadas (cria tudo, depois liga os pais), reusando os Models
    var novas = carregarCena(data, getModel);

    // trocar o conteudo da lista mas manter a MESMA referencia (o loop e o editor a observam)
    instances.length = 0;
    for (var i = 0; i < novas.length; i++) instances.push(novas[i]);

    // refazer a contagem de nomes pra novos objetos continuarem a numeracao sem colidir
    modelCounts = {};
    for (var j = 0; j < instances.length; j++) {
      var m = instances[j].model.name;
      modelCounts[m] = (modelCounts[m] || 0) + 1;
    }

    // recalcular a caixa da cena (pra camera enquadrar o que foi carregado)
    sceneMin = null;
    sceneMax = null;
    for (var k = 0; k < instances.length; k++) {
      var entry = catalogByName[instances[k].model.name];
      if (!entry) continue;
      if (!sceneMin) {
        sceneMin = entry.min.slice();
        sceneMax = entry.max.slice();
      } else {
        for (var c = 0; c < 3; c++) {
          if (entry.min[c] < sceneMin[c]) sceneMin[c] = entry.min[c];
          if (entry.max[c] > sceneMax[c]) sceneMax[c] = entry.max[c];
        }
      }
    }

    editorMenu.refresh(instances, instances.length ? 0 : -1);
    drawScene();
  }

  // Painel da esquerda: o seletor + os campos pra editar a instancia. Quando o
  // usuario troca a opcao, apenas registrar no console qual ficou selecionada.
  var editorEl = document.querySelector("#editor");
  var editorMenu = buildEditorMenu(editorEl, function (instance) {
    console.log("Instancia selecionada:", instance ? instance.name : "(nenhuma)");
  }, drawScene, deleteInstance);
  editorMenu.refresh(instances, -1);   // a cena comeca vazia

  // Painel da direita: as miniaturas 3D; clicar numa delas adiciona o modelo a cena.
  var modelListEl = document.querySelector("#modelList");
  buildModelMenu(modelListEl, catalog, addInstance, textureImage, ITEMS_PER_PAGE);

  // Botao "Salvar": baixa a cena atual como JSON.
  document.querySelector("#btnSalvar").addEventListener("click", function () {
    baixarJSON(salvarCena(instances), "cena.json");
  });

  // Botao "Carregar": abre o seletor de arquivo e, quando escolhem um, le o JSON
  // e reconstroi a cena.
  var inputCarregar = document.querySelector("#inputCarregar");
  document.querySelector("#btnCarregar").addEventListener("click", function () {
    inputCarregar.click();
  });
  inputCarregar.addEventListener("change", function () {
    var file = inputCarregar.files[0];
    if (!file) return;
    lerArquivoJSON(file).then(function (data) {
      carregarCenaNaTela(data);   // reconstroi a cena
    }).catch(function (err) {
      console.error("Falha ao carregar a cena:", err);
    });
    inputCarregar.value = "";   // permite escolher de novo o mesmo arquivo
  });

  function radToDeg(r) {
    return r * 180 / Math.PI;
  }

  function degToRad(d) {
    return d * Math.PI / 180;
  }

  var fieldOfViewRadians = degToRad(60);
  var cameraAngleRadians = degToRad(0);          // angulo horizontal (gira em torno de Y)
  var cameraVerticalRadians = degToRad(20);      // angulo vertical (inclina pra cima/baixo)
  var cameraZoom = 1.0;                            // multiplica a distancia da camera (zoom)

  // Loop de animacao: em vez de redesenhar so quando algo muda, o loop redesenha
  // todo frame com requestAnimationFrame. O deltaTime (em segundos entre um frame e o
  // outro) e o que faz a velocidade da animacao ficar igual em qualquer FPS. Esse
  // esquema (then / now *= 0.001 / deltaTime) veio direto da licao de animacao:
  // https://webgl2fundamentals.org/webgl/lessons/webgl-animation.html
  var then = 0;
  function loop(now) {
    now *= 0.001;                  // ms -> segundos
    var deltaTime = now - then;
    then = now;
    // avanca a animacao de cada instancia que estiver ligada
    for (var i = 0; i < instances.length; i++) stepAnimation(instances[i], deltaTime);
    drawScene();
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  // Sliders de camera no painel da esquerda: angulo horizontal, vertical e zoom.
  webglLessonsUI.setupSlider("#cameraAngle", {value: radToDeg(cameraAngleRadians), slide: updateCameraAngle, min: -360, max: 360, name: "Horizontal"});
  webglLessonsUI.setupSlider("#cameraAngleVertical", {value: radToDeg(cameraVerticalRadians), slide: updateCameraVertical, min: -85, max: 85, name: "Vertical"});
  webglLessonsUI.setupSlider("#cameraZoom", {value: cameraZoom, slide: updateCameraZoom, min: 0, max: 3, name: "Zoom", step: 0.01});

  function updateCameraAngle(event, ui) {
    cameraAngleRadians = degToRad(ui.value);
    console.log("Angulo horizontal da camera:", radToDeg(cameraAngleRadians));
    // nao chamar drawScene aqui de proposito: o loop ja redesenha todo frame
  }

  function updateCameraVertical(event, ui) {
    cameraVerticalRadians = degToRad(ui.value);
    console.log("Inclinacao da camera:", radToDeg(cameraVerticalRadians));
  }

  function updateCameraZoom(event, ui) {
    cameraZoom = ui.value;
    console.log("Zoom da camera:", cameraZoom);
  }

  // Desenha a cena inteira (chamada todo frame pelo loop).
  function drawScene() {
    // Achar o centro e o tamanho da cena pra mirar a camera (ou usar um padrao se vazia).
    var center = sceneMin
      ? [(sceneMin[0] + sceneMax[0]) / 2, (sceneMin[1] + sceneMax[1]) / 2, (sceneMin[2] + sceneMax[2]) / 2]
      : [0, 0, 0];
    var size = sceneMin
      ? (Math.max(sceneMax[0] - sceneMin[0], sceneMax[1] - sceneMin[1], sceneMax[2] - sceneMin[2]) || 1)
      : 2;
    var radius = size * 2.5;

    webglUtils.resizeCanvasToDisplaySize(gl.canvas);

    // diz pro WebGL como ir do espaco de clip pros pixels do canvas
    gl.viewport(0, 0, gl.canvas.width, gl.canvas.height);

    // limpa a tela (cor e profundidade)
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
    gl.useProgram(program);

    // a textura de todos os modelos vem da unidade 0
    gl.uniform1i(textureLocation, 0);
    gl.activeTexture(gl.TEXTURE0);

    // matriz de projecao (perspectiva)
    var aspect = gl.canvas.clientWidth / gl.canvas.clientHeight;
    var projectionMatrix = m4.perspective(fieldOfViewRadians, aspect, size * 0.01, size * 100);

    // Camera orbitando o centro da cena: aplicar o angulo horizontal (em torno de
    // Y) e o vertical (em torno de X) -- dos sliders -- e depois afastar a camera
    // do alvo por "radius" (ajustado pelo zoom). Vertical positivo = olhando de cima.
    // O m4.lookAt + inverse (camera que olha um alvo) veio da licao de camera:
    // https://webgl2fundamentals.org/webgl/lessons/webgl-3d-camera.html
    var target = center;
    var cameraMatrix = m4.yRotation(cameraAngleRadians);
    cameraMatrix = m4.xRotate(cameraMatrix, -cameraVerticalRadians);
    cameraMatrix = m4.translate(cameraMatrix, 0, 0, radius * cameraZoom);
    var cameraPosition = [
      cameraMatrix[12] + target[0],
      cameraMatrix[13] + target[1],
      cameraMatrix[14] + target[2],
    ];
    var up = [0, 1, 0];
    var viewMatrix = m4.inverse(m4.lookAt(cameraPosition, target, up));
    var viewProjectionMatrix = m4.multiply(projectionMatrix, viewMatrix);

    // Atualizar a arvore da cena a partir das RAIZES (instancias sem pai) uma vez
    // por frame: o updateWorldMatrix desce recursivamente e ja deixa a worldMatrix
    // de cada no pronta (com a hierarquia aplicada).
    for (var r = 0; r < instances.length; r++) {
      if (!instances[r].parent) instances[r].updateWorldMatrix(null);
    }

    // Desenho INSTANCIADO: agrupar as instancias por Model (mesma geometria) e mandar
    // cada grupo numa UNICA chamada. A matriz de cada instancia (viewProjection *
    // world) vai pro buffer por-instancia do Model e o drawElementsInstanced repete
    // a geometria indexada uma vez por instancia. E o casamento perfeito com a regra
    // "1 modelo = 1 copia": uma geometria, N matrizes, 1 chamada de desenho.
    // https://webgl2fundamentals.org/webgl/lessons/webgl-instanced-drawing.html
    var primitiveType = gl.TRIANGLES;

    // 1) agrupar as instancias por nome do modelo: { nome: { model, lista[] } }
    var grupos = {};
    for (var i = 0; i < instances.length; i++) {
      var inst = instances[i];
      var nome = inst.model.name;
      if (!grupos[nome]) grupos[nome] = { model: inst.model, lista: [] };
      grupos[nome].lista.push(inst);
    }

    // 2) pra cada grupo, subir as matrizes e desenhar todas as instancias de uma vez
    Object.keys(grupos).forEach(function (nome) {
      var model = grupos[nome].model;
      var lista = grupos[nome].lista;

      // uma matriz (viewProjection * world) por instancia, num Float32Array unico
      var matrixData = new Float32Array(lista.length * 16);
      for (var k = 0; k < lista.length; k++) {
        m4.multiply(viewProjectionMatrix, lista[k].worldMatrix, matrixData.subarray(k * 16, k * 16 + 16));
      }

      gl.bindVertexArray(model.vao);
      gl.bindTexture(gl.TEXTURE_2D, model.texture);

      // reescrever o buffer por-instancia com as matrizes deste frame
      gl.bindBuffer(gl.ARRAY_BUFFER, model.matrixBuffer);
      gl.bufferData(gl.ARRAY_BUFFER, matrixData, gl.DYNAMIC_DRAW);

      // 1 chamada desenha TODAS as instancias deste modelo
      gl.drawElementsInstanced(primitiveType, model.numElements, gl.UNSIGNED_INT, 0, lista.length);
    });
  }
}

// Carrega a geometria de cada .obj do catalogo (uma vez so) e devolve a lista ja
// com tudo parseado + a bounding box (que serve pra enquadrar a camera). Sao essas
// geometrias que as instancias da cena vao compartilhar.
async function loadCatalog(list) {
  var catalog = [];
  for (var i = 0; i < list.length; i++) {
    var entry = list[i];
    var geometry = await loadOBJModel(entry.url);
    var box = boundingBox(geometry.positions);
    catalog.push({
      name: entry.name,
      url: entry.url,
      geometry: geometry,
      min: box.min,
      max: box.max,
    });
  }
  return catalog;
}

main();
