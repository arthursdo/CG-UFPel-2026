// Salvar e carregar a cena num arquivo JSON.
//
// A regra: o JSON guarda SO o que e preciso pra remontar a cena (qual modelo,
// transform, animacao e quem e o pai), NUNCA a geometria -- ela fica no .obj, que
// so e carregado uma vez. E o pai vai como ID (o indice na lista), nao o objeto
// inteiro, senao o JSON.stringify entraria em loop com a referencia circular
// pai<->filho.

import {createInstance} from '../scene/instance.js';

/**
 * Transforma a lista de instancias numa string JSON. Cada instancia vira
 * { id, modelo, translation, rotation, scale, animacao, pai } -- so coisa leve.
 *
 * @param {object[]} instances
 * @return {string} JSON
 */
export function salvarCena(instances) {
  var instancias = instances.map(function (inst, i) {
    var paiId = inst.parent ? instances.indexOf(inst.parent) : null;
    if (paiId === -1) paiId = null;   // pai fora da lista? trato como raiz
    return {
      id: i,
      modelo: inst.model.name,        // so o NOME do modelo (referencia o catalogo)
      translation: inst.translation,
      rotation: inst.rotation,
      scale: inst.scale,
      animacao: {
        ativa: inst.animacao.ativa,
        destino: inst.animacao.destino,
        velocidade: inst.animacao.velocidade,
      },
      pai: paiId,
    };
  });
  return JSON.stringify({ instancias: instancias }, null, 2);
}

/**
 * Baixa um texto como arquivo. Truque padrao do navegador: criar um Blob, gerar
 * uma URL temporaria pra ele e "clicar" via codigo num <a download>.
 *
 * @param {string} texto
 * @param {string} [nomeArquivo]
 */
export function baixarJSON(texto, nomeArquivo) {
  var blob = new Blob([texto], { type: "application/json" });
  var url = URL.createObjectURL(blob);
  var a = document.createElement("a");
  a.href = url;
  a.download = nomeArquivo || "cena.json";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Le o arquivo que o usuario escolheu e devolve o objeto JS ja parseado.
 *
 * @param {File} file
 * @return {Promise<object>}
 */
export function lerArquivoJSON(file) {
  return file.text().then(function (texto) { return JSON.parse(texto); });
}

/**
 * Remonta a lista de instancias a partir do JSON. Feito em DUAS passadas porque um
 * filho pode aparecer no arquivo antes do pai:
 *   1a) cria todas as instancias (com transform e animacao) e anota id -> instancia;
 *   2a) so depois liga cada uma no seu pai (pelo id).
 * O getModel(nome) devolve o Model compartilhado daquele nome -- quem cuida de
 * GL/catalogo/cache e o main. Se o modelo nao existir no pacote, a entrada e pulada.
 * Os rotulos ("Modelo #N") sao gerados de novo na ordem do arquivo.
 *
 * @param {{instancias: object[]}} data
 * @param {(nome: string) => (object|null)} getModel
 * @return {object[]} as novas instancias, na ordem do JSON
 */
export function carregarCena(data, getModel) {
  var entradas = (data && data.instancias) || [];
  var porId = {};      // id salvo -> instancia criada
  var ordem = [];      // instancias na ordem em que sao criadas
  var contagem = {};   // quantas de cada modelo, pra regerar os nomes

  // 1a passada: cria as instancias (ainda sem pai).
  for (var i = 0; i < entradas.length; i++) {
    var e = entradas[i];
    var model = getModel(e.modelo);
    if (!model) {
      console.warn("Modelo nao encontrado no pacote, pulando:", e.modelo);
      continue;
    }

    contagem[e.modelo] = (contagem[e.modelo] || 0) + 1;
    var nome = e.modelo + " #" + contagem[e.modelo];

    var inst = createInstance(model, {
      translation: e.translation,
      rotation: e.rotation,
      scale: e.scale,
    }, nome);

    if (e.animacao) {
      inst.animacao.ativa = !!e.animacao.ativa;
      inst.animacao.destino = (e.animacao.destino || [0, 0, 0]).slice();
      inst.animacao.velocidade = (e.animacao.velocidade != null) ? e.animacao.velocidade : 1;
    }

    porId[e.id] = inst;
    ordem.push(inst);
  }

  // 2a passada: agora que todas existem, liga cada filho no seu pai (pelo id).
  for (var j = 0; j < entradas.length; j++) {
    var en = entradas[j];
    if (en.pai != null && porId[en.id] && porId[en.pai]) {
      porId[en.id].setParent(porId[en.pai]);
    }
  }

  return ordem;
}
