// Shaders (vertex e fragment) escritos em GLSL e guardados aqui como strings, pra
// poder compilar no JS. Em vez de pintar o modelo com uma cor fixa, jogar uma
// imagem (textura) por cima: o vertex shader recebe as coordenadas de textura que
// vieram do .obj e repassa pro fragment shader, que pega a cor da imagem (sampler2D)
// naquele ponto.
//
// A matriz NAO vem mais como uniform: ela e um atributo POR-INSTANCIA (in mat4
// matrix). Cada instancia poe a sua matriz (viewProjection * world) no buffer e um
// unico drawElementsInstanced desenha todas as instancias daquele modelo. Foi
// assim que a licao de instanced drawing fez:
//   https://webgl2fundamentals.org/webgl/lessons/webgl-instanced-drawing.html

export const vertexShaderSource = `#version 300 es

// Atributos vindos dos buffers do VAO.
in vec4 a_position;
in vec2 a_texcoord;

// Matriz por-instancia (viewProjection * world). Um mat4 ocupa 4 locations de
// atributo; quem preenche o buffer dela e o createModel + o desenho.
in mat4 matrix;

// Coords de textura repassadas ao fragment shader.
out vec2 v_texcoord;

void main() {
  gl_Position = matrix * a_position;
  v_texcoord = a_texcoord;
}
`;

export const fragmentShaderSource = `#version 300 es

precision highp float;

// Coords interpoladas vindas do vertex shader.
in vec2 v_texcoord;

// A textura do modelo.
uniform sampler2D u_texture;

out vec4 outColor;

void main() {
  outColor = texture(u_texture, v_texcoord);
}
`;
