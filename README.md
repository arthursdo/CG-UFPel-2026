# Trabalho: Editor de Cena

Faça um site que **carrega** um conjunto de modelos 3D e implementa um **editor de cena** capaz de **salvar** e **carregar** a cena.

A partir de um conjunto de modelos 3D (arquivos `.obj` e `.mtl`), o site deve permitir montar uma cena posicionando, rotacionando e escalando os modelos.

## Layout da Interface

A interface é dividida em três áreas:

```
      MENU          |        CENA       |  SELEÇÃO DE MODELOS
--------------------|-------------------|---------------------
 Caixas de texto    |                   |  Modelo 1
 para seleção do    |                   | ---------------------
 modelo que o menu  |   (visualização   |  Modelo 2
 abaixo edita       |       3D da       | ---------------------
--------------------|       cena)       |  Modelo 3
 Caixas de texto    |                   | ---------------------
 para editar as     |                   |  ...
 transformações     |                   |
```

- **Menu (esquerda):** seleção do modelo a editar e caixas de texto para editar suas transformações.
- **Cena (centro):** visualização 3D em WebGL.
- **Seleção de modelos (direita):** lista dos modelos disponíveis, exibidos **em 3D** (não apenas os nomes).

## Passo a Passo

### 1. Baixar um pacote de modelos
- Em [itch.io/game-assets](https://itch.io/game-assets/free/tag-3d/tag-asset-pack) há vários pacotes gratuitos.
- O pacote do exemplo já vem em `.obj`, e o código aqui consegue carregá-lo.
- Se o pacote não tiver `.obj`, é possível converter usando o Blender ou o Meshlab.

### 2. Menu com a lista de modelos disponíveis
- Mostrar os modelos **em 3D**, não só os nomes.
- Ao clicar em um modelo, ele deve aparecer no centro da cena.

### 3. Menu de edição das propriedades dos modelos na cena
- A seleção pode ser por lista de nomes; selecionar com o mouse em 3D é opcional, porém mais interessante (ver [WebGL Picking](https://webgl2fundamentals.org/webgl/lessons/webgl-picking.html)).
- Deve permitir editar:
  - **Transformações:** translação, escala e rotação.
  - **Textura:** trocar suas propriedades.
  - **Animação:** para onde vai e velocidade.
- Cada objeto pode pertencer a uma **hierarquia** (ver [Scene Graph](https://webgl2fundamentals.org/webgl/lessons/webgl-scene-graph.html)).
- O mesmo modelo pode ser renderizado **várias vezes** (ver [Instanced Drawing](https://webgl2fundamentals.org/webgl/lessons/webgl-instanced-drawing.html)).
  - Não é obrigatório usar a técnica mais eficiente, mas **o modelo só pode existir 1 vez na memória** — apenas as transformações e propriedades da textura mudam entre instâncias.
- Os menus, botões e textos são em **HTML**, não dentro do WebGL.

### 4. Salvar e carregar a cena
- Salvar a cena em um arquivo **JSON**.
- Ser capaz de carregar um JSON salvo.

### 5. Entregar um vídeo explicando o trabalho
- O objetivo é verificar se você entendeu o que foi feito.

### IMPORTANTE
- Deve ser **feito em WebGL**, não em Three.js ou Babylon.js, ou seja você deve escrever os shaders e o código de renderização, tal qual é feito no webgl2fundamentals.org.

## Links Úteis

| Tópico | Link |
|--------|------|
| Setup | https://webgl2fundamentals.org/webgl/lessons/webgl-setup-and-installation.html |
| Boilerplate | https://webgl2fundamentals.org/webgl/lessons/webgl-boilerplate.html |
| Câmera 3D | https://webgl2fundamentals.org/webgl/lessons/webgl-3d-camera.html |
| Carregar OBJ com MTL | https://webgl2fundamentals.org/webgl/lessons/webgl-load-obj-w-mtl.html |
| Texturas | https://webgl2fundamentals.org/webgl/lessons/webgl-2-textures.html |
| Animação | https://webgl2fundamentals.org/webgl/lessons/webgl-animation.html |
| Hierarquia (Scene Graph) | https://webgl2fundamentals.org/webgl/lessons/webgl-scene-graph.html |
| Renderizar vários modelos | https://webgl2fundamentals.org/webgl/lessons/webgl-instanced-drawing.html |
| Desenhar várias coisas | https://webgl2fundamentals.org/webgl/lessons/webgl-drawing-multiple-things.html |
| Picking (seleção com mouse) | https://webgl2fundamentals.org/webgl/lessons/webgl-picking.html |
| Organização de código | https://webgl2fundamentals.org/webgl/lessons/webgl-less-code-more-fun.html |
