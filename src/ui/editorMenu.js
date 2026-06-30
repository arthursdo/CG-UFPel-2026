// Painel da esquerda: e onde da pra escolher um objeto da cena e editar ele.
//
// Tem um <select> que lista as instancias pelo nome (trocar a opcao define qual e
// a "selecionada"); abaixo, os campos de Posicao, Rotacao e Escala (X/Y/Z), que
// aparecem ja preenchidos com os valores atuais e, ao serem editados, escrevem de
// volta na instancia e mandam redesenhar. A rotacao e mostrada e editada em GRAUS
// (mais facil) e convertida pra radianos antes de guardar.
//
// Ainda tem: um botao "Apagar objeto", um checkbox "Escala uniforme" (aplica o
// mesmo valor de escala nos tres eixos), um seletor "Pai:" pra montar a hierarquia
// (sem deixar criar ciclo) e os campos de animacao (destino/velocidade + "Animar").
//
// Tudo aqui e HTML/DOM, fora do canvas.

import {isAncestor} from '../scene/sceneGraph.js';

// A rotacao fica guardada em RADIANOS na instancia, mas na tela aparece em GRAUS,
// que e mais intuitivo. Por isso a conversao ao mostrar (radToDeg) e ao editar (degToRad).
function radToDeg(r) {
  return r * 180 / Math.PI;
}

function degToRad(d) {
  return d * Math.PI / 180;
}

// Arredonda pra no maximo 3 casas, sem sobrar zero a toa (0 -> 0, 1.5 -> 1.5).
function round3(v) {
  return Math.round(v * 1000) / 1000;
}

// Monta um grupinho "Titulo  X[ ] Y[ ] Z[ ]" e devolve os 3 <input> (na ordem X,Y,Z).
function makeXYZ(parent, title, step) {
  var group = document.createElement("div");
  group.className = "editor-group";

  var titleEl = document.createElement("div");
  titleEl.className = "editor-group-title";
  titleEl.textContent = title;
  group.appendChild(titleEl);

  var row = document.createElement("div");
  row.className = "editor-xyz";

  var inputs = [];
  ["X", "Y", "Z"].forEach(function (eixo) {
    var label = document.createElement("label");
    label.className = "editor-axis";
    label.textContent = eixo;

    var input = document.createElement("input");
    input.type = "number";
    input.step = step;
    input.disabled = true;     // so fica habilitado quando tem uma instancia selecionada
    label.appendChild(input);

    row.appendChild(label);
    inputs.push(input);
  });

  group.appendChild(row);
  parent.appendChild(group);
  return inputs;
}

/**
 * Monta o painel da esquerda inteiro: seletor de objeto + seletor de pai + botao
 * de apagar + os campos que mostram e editam a instancia selecionada.
 *
 * @param {HTMLElement} container  onde inserir (ex.: #editor)
 * @param {(instance: object|null, index: number) => void} onSelect
 *        chamado quando o usuario troca a opcao do <select>
 * @param {() => void} [onEdit]  chamado depois de editar um campo (pra cena redesenhar)
 * @param {(instance: object) => void} [onDelete]  chamado ao apagar a instancia
 * @return {{refresh: (instances: object[], selectedIndex: number) => void}}
 *        refresh() repovoa a lista e mostra os valores de novo quando a cena muda.
 */
export function buildEditorMenu(container, onSelect, onEdit, onDelete) {
  container.innerHTML = "";

  // seletor de objeto
  var row = document.createElement("div");
  row.className = "editor-row";

  var label = document.createElement("label");
  label.className = "editor-label";
  label.textContent = "Objeto:";
  label.htmlFor = "editorSelect";
  row.appendChild(label);

  var select = document.createElement("select");
  select.id = "editorSelect";
  select.className = "editor-select";
  row.appendChild(select);

  container.appendChild(row);

  // seletor de pai (pra hierarquia)
  var paiRow = document.createElement("div");
  paiRow.className = "editor-row";
  var paiLabel = document.createElement("label");
  paiLabel.className = "editor-label";
  paiLabel.textContent = "Pai:";
  paiLabel.htmlFor = "editorPai";
  paiRow.appendChild(paiLabel);
  var paiSelect = document.createElement("select");
  paiSelect.id = "editorPai";
  paiSelect.className = "editor-select";
  paiRow.appendChild(paiSelect);
  container.appendChild(paiRow);

  // botao de apagar (fica desabilitado quando a cena esta vazia)
  var delBtn = document.createElement("button");
  delBtn.type = "button";
  delBtn.className = "editor-delete";
  delBtn.textContent = "Apagar objeto";
  delBtn.disabled = true;
  container.appendChild(delBtn);

  // campos de transformacao (Posicao / Rotacao / Escala)
  var posInputs = makeXYZ(container, "Posicao", "0.1");
  var rotInputs = makeXYZ(container, "Rotacao (graus)", "1");
  var scaInputs = makeXYZ(container, "Escala", "0.1");

  // checkbox de escala uniforme (mexe nos 3 eixos juntos). Ja comeca marcado.
  var uniformLabel = document.createElement("label");
  uniformLabel.className = "editor-check";
  var uniformScale = document.createElement("input");
  uniformScale.type = "checkbox";
  uniformScale.checked = true;
  uniformLabel.appendChild(uniformScale);
  uniformLabel.appendChild(document.createTextNode(" Escala uniforme"));
  container.appendChild(uniformLabel);

  // campos de animacao: pra onde ir (Destino), quao rapido (Velocidade) e o liga/desliga
  var destInputs = makeXYZ(container, "Destino", "0.1");

  var velRow = document.createElement("label");
  velRow.className = "editor-field";
  velRow.textContent = "Velocidade";
  var velInput = document.createElement("input");
  velInput.type = "number";
  velInput.step = "0.1";
  velInput.min = "0";
  velInput.className = "editor-num";
  velInput.disabled = true;
  velRow.appendChild(velInput);
  container.appendChild(velRow);

  var animarLabel = document.createElement("label");
  animarLabel.className = "editor-check";
  var animarCheck = document.createElement("input");
  animarCheck.type = "checkbox";
  animarCheck.disabled = true;
  animarLabel.appendChild(animarCheck);
  animarLabel.appendChild(document.createTextNode(" Animar (ir ao destino)"));
  container.appendChild(animarLabel);

  // As instancias ficam na MESMA ordem das opcoes, entao o value de cada opcao e
  // o indice aqui dentro.
  var current = [];
  // Qual instancia esta sendo editada agora (os campos escrevem nela).
  var currentInstance = null;

  // Joga os valores da instancia selecionada nos campos. Se nao tem nenhuma
  // selecionada, limpa e desabilita tudo.
  function showInstance(instance) {
    currentInstance = instance;
    delBtn.disabled = !instance;
    uniformScale.disabled = !instance;
    velInput.disabled = !instance;
    animarCheck.disabled = !instance;
    fillPaiOptions(instance);     // monta as opcoes do seletor de pai
    var nums = posInputs.concat(rotInputs).concat(scaInputs).concat(destInputs);

    if (!instance) {
      for (var k = 0; k < nums.length; k++) {
        nums[k].value = "";
        nums[k].disabled = true;
      }
      velInput.value = "";
      animarCheck.checked = false;
      return;
    }

    for (var i = 0; i < nums.length; i++) nums[i].disabled = false;
    for (var e = 0; e < 3; e++) {
      posInputs[e].value = round3(instance.translation[e]);
      rotInputs[e].value = round3(radToDeg(instance.rotation[e]));  // rad -> graus na tela
      scaInputs[e].value = round3(instance.scale[e]);
      destInputs[e].value = round3(instance.animacao.destino[e]);
    }
    velInput.value = round3(instance.animacao.velocidade);
    animarCheck.checked = instance.animacao.ativa;
  }

  // Opcoes do seletor de pai: "(nenhum)" + as instancias que NAO sao a propria
  // nem descendentes dela (escolher um descendente como pai faria um ciclo). No
  // fim, deixar marcado o pai atual.
  function fillPaiOptions(instance) {
    paiSelect.disabled = !instance;
    paiSelect.innerHTML = "";
    var nenhum = document.createElement("option");
    nenhum.value = "-1";
    nenhum.textContent = "(nenhum)";
    paiSelect.appendChild(nenhum);
    if (!instance) { paiSelect.value = "-1"; return; }

    for (var i = 0; i < current.length; i++) {
      var cand = current[i];
      if (cand === instance || isAncestor(instance, cand)) continue;  // pula pra nao criar ciclo
      var opt = document.createElement("option");
      opt.value = String(i);
      opt.textContent = cand.name || ("objeto #" + (i + 1));
      paiSelect.appendChild(opt);
    }
    paiSelect.value = String(instance.parent ? current.indexOf(instance.parent) : -1);
  }

  select.addEventListener("change", function () {
    var i = parseInt(select.value, 10);
    var instance = current[i] || null;
    showInstance(instance);
    onSelect(instance, i);
  });

  // Apagar: pede pra cena remover a instancia atual (e ela cuida de redesenhar e
  // de repovoar a lista pelo refresh).
  delBtn.addEventListener("click", function () {
    if (!currentInstance) return;
    if (onDelete) onDelete(currentInstance);
  });

  // Ajudante: liga um listener de edicao em cada input. Ao digitar, grava o valor
  // na instancia e manda redesenhar. Ignora campo vazio/incompleto (NaN).
  function wireEdit(inputs, write) {
    inputs.forEach(function (input, eixo) {
      input.addEventListener("input", function () {
        if (!currentInstance) return;
        var v = parseFloat(input.value);
        if (!isFinite(v)) return;
        write(currentInstance, eixo, v);
        if (onEdit) onEdit();
      });
    });
  }
  wireEdit(posInputs, function (inst, e, v) { inst.translation[e] = v; });
  wireEdit(rotInputs, function (inst, e, v) { inst.rotation[e] = degToRad(v); }); // graus -> rad

  // Escala precisa de um tratamento a parte: com "escala uniforme" marcado, mexer
  // num eixo aplica o valor nos tres; senao, cada eixo anda sozinho.
  scaInputs.forEach(function (input, eixo) {
    input.addEventListener("input", function () {
      if (!currentInstance) return;
      var v = parseFloat(input.value);
      if (!isFinite(v)) return;
      if (uniformScale.checked) {
        currentInstance.scale[0] = v;
        currentInstance.scale[1] = v;
        currentInstance.scale[2] = v;
        // reflete nos OUTROS dois campos (nao no que esta sendo digitado, pra nao atrapalhar)
        for (var j = 0; j < 3; j++) if (j !== eixo) scaInputs[j].value = round3(v);
      } else {
        currentInstance.scale[eixo] = v;
      }
      if (onEdit) onEdit();
    });
  });

  // Marcar "escala uniforme" iguala na hora os 3 eixos ao valor que esta no X.
  uniformScale.addEventListener("change", function () {
    if (!uniformScale.checked || !currentInstance) return;
    var s = currentInstance.scale[0];
    currentInstance.scale[1] = s;
    currentInstance.scale[2] = s;
    scaInputs[1].value = round3(s);
    scaInputs[2].value = round3(s);
    if (onEdit) onEdit();
  });

  // Trocar o pai da instancia e redesenhar. value -1 = sem pai (vira raiz); os
  // outros valores sao indices na lista de instancias.
  paiSelect.addEventListener("change", function () {
    if (!currentInstance) return;
    var pi = parseInt(paiSelect.value, 10);
    currentInstance.setParent((pi >= 0) ? (current[pi] || null) : null);
    if (onEdit) onEdit();
  });

  // Editar destino/velocidade e ligar/desligar a animacao. Aqui so grava os
  // parametros -- quem move o objeto e o loop de animacao da cena.
  wireEdit(destInputs, function (inst, e, v) { inst.animacao.destino[e] = v; });
  velInput.addEventListener("input", function () {
    if (!currentInstance) return;
    var v = parseFloat(velInput.value);
    if (!isFinite(v)) return;
    currentInstance.animacao.velocidade = v;
  });
  animarCheck.addEventListener("change", function () {
    if (!currentInstance) return;
    currentInstance.animacao.ativa = animarCheck.checked;
  });

  // Remonta o <select> com a lista de instancias, marca a selecionada e mostra os
  // valores dela. Se a cena esta vazia, poe uma opcao desabilitada e limpa os campos.
  function refresh(instances, selectedIndex) {
    current = instances || [];
    select.innerHTML = "";

    if (current.length === 0) {
      var vazio = document.createElement("option");
      vazio.value = "-1";
      vazio.textContent = "(cena vazia)";
      select.appendChild(vazio);
      select.disabled = true;
      showInstance(null);
      return;
    }

    select.disabled = false;
    for (var i = 0; i < current.length; i++) {
      var opt = document.createElement("option");
      opt.value = String(i);
      opt.textContent = current[i].name || ("objeto #" + (i + 1));
      select.appendChild(opt);
    }
    select.value = String(selectedIndex);
    showInstance(current[selectedIndex] || null);
  }

  return { refresh: refresh };
}
