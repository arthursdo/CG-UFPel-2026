// Mini-biblioteca de matrizes 4x4. Versao do webgl2fundamentals (a "m4" que
// aparece nas licoes de 3D e de camera):
//   https://webgl2fundamentals.org/webgl/lessons/webgl-3d-camera.html
//   https://webgl2fundamentals.org/webgl/resources/m4.js
// Cada matriz e um array plano de 16 numeros (column-major, do jeito que o WebGL
// espera). Detalhe importante: m4.multiply(a, b) aplica B primeiro e depois A.
// Quase toda funcao aceita um "dst" opcional (a matriz ONDE escrever o resultado):
// quando nao for passado, cria uma Float32Array nova. Esse "dst" e o que
// deixa o scene graph reaproveitar a mesma localMatrix/worldMatrix todo frame em
// vez de ficar alocando matriz a toa (ver scene-graph e instance.js).

export const m4 = {

  // Matriz identidade. Util pra inicializar localMatrix/worldMatrix dos nos.
  // dst = Destination
  identity: function(dst) {
    dst = dst || new Float32Array(16);
    dst[ 0] = 1; dst[ 1] = 0; dst[ 2] = 0; dst[ 3] = 0;
    dst[ 4] = 0; dst[ 5] = 1; dst[ 6] = 0; dst[ 7] = 0;
    dst[ 8] = 0; dst[ 9] = 0; dst[10] = 1; dst[11] = 0;
    dst[12] = 0; dst[13] = 0; dst[14] = 0; dst[15] = 1;
    return dst;
  },

  // Copia src pra dst (usado no updateWorldMatrix quando o no e raiz: mundo = local).
  copy: function(src, dst) {
    dst = dst || new Float32Array(16);
    for (var i = 0; i < 16; i++) dst[i] = src[i];
    return dst;
  },

  perspective: function(fieldOfViewInRadians, aspect, near, far, dst) {
    dst = dst || new Float32Array(16);
    var f = Math.tan(Math.PI * 0.5 - 0.5 * fieldOfViewInRadians);
    var rangeInv = 1.0 / (near - far);

    dst[ 0] = f / aspect; dst[ 1] = 0; dst[ 2] = 0;                          dst[ 3] =  0;
    dst[ 4] = 0;          dst[ 5] = f; dst[ 6] = 0;                          dst[ 7] =  0;
    dst[ 8] = 0;          dst[ 9] = 0; dst[10] = (near + far) * rangeInv;    dst[11] = -1;
    dst[12] = 0;          dst[13] = 0; dst[14] = near * far * rangeInv * 2;  dst[15] =  0;
    return dst;
  },

  multiply: function(a, b, dst) {
    dst = dst || new Float32Array(16);
    // Le TODOS os valores de a e b primeiro dps escreve em dst. Isso permite que
    // dst seja o proprio a ou b (e o caso do m4.xRotate(m, ..., m), por exemplo).
    var a00 = a[0 * 4 + 0];
    var a01 = a[0 * 4 + 1];
    var a02 = a[0 * 4 + 2];
    var a03 = a[0 * 4 + 3];
    var a10 = a[1 * 4 + 0];
    var a11 = a[1 * 4 + 1];
    var a12 = a[1 * 4 + 2];
    var a13 = a[1 * 4 + 3];
    var a20 = a[2 * 4 + 0];
    var a21 = a[2 * 4 + 1];
    var a22 = a[2 * 4 + 2];
    var a23 = a[2 * 4 + 3];
    var a30 = a[3 * 4 + 0];
    var a31 = a[3 * 4 + 1];
    var a32 = a[3 * 4 + 2];
    var a33 = a[3 * 4 + 3];
    var b00 = b[0 * 4 + 0];
    var b01 = b[0 * 4 + 1];
    var b02 = b[0 * 4 + 2];
    var b03 = b[0 * 4 + 3];
    var b10 = b[1 * 4 + 0];
    var b11 = b[1 * 4 + 1];
    var b12 = b[1 * 4 + 2];
    var b13 = b[1 * 4 + 3];
    var b20 = b[2 * 4 + 0];
    var b21 = b[2 * 4 + 1];
    var b22 = b[2 * 4 + 2];
    var b23 = b[2 * 4 + 3];
    var b30 = b[3 * 4 + 0];
    var b31 = b[3 * 4 + 1];
    var b32 = b[3 * 4 + 2];
    var b33 = b[3 * 4 + 3];
    dst[ 0] = b00 * a00 + b01 * a10 + b02 * a20 + b03 * a30;
    dst[ 1] = b00 * a01 + b01 * a11 + b02 * a21 + b03 * a31;
    dst[ 2] = b00 * a02 + b01 * a12 + b02 * a22 + b03 * a32;
    dst[ 3] = b00 * a03 + b01 * a13 + b02 * a23 + b03 * a33;
    dst[ 4] = b10 * a00 + b11 * a10 + b12 * a20 + b13 * a30;
    dst[ 5] = b10 * a01 + b11 * a11 + b12 * a21 + b13 * a31;
    dst[ 6] = b10 * a02 + b11 * a12 + b12 * a22 + b13 * a32;
    dst[ 7] = b10 * a03 + b11 * a13 + b12 * a23 + b13 * a33;
    dst[ 8] = b20 * a00 + b21 * a10 + b22 * a20 + b23 * a30;
    dst[ 9] = b20 * a01 + b21 * a11 + b22 * a21 + b23 * a31;
    dst[10] = b20 * a02 + b21 * a12 + b22 * a22 + b23 * a32;
    dst[11] = b20 * a03 + b21 * a13 + b22 * a23 + b23 * a33;
    dst[12] = b30 * a00 + b31 * a10 + b32 * a20 + b33 * a30;
    dst[13] = b30 * a01 + b31 * a11 + b32 * a21 + b33 * a31;
    dst[14] = b30 * a02 + b31 * a12 + b32 * a22 + b33 * a32;
    dst[15] = b30 * a03 + b31 * a13 + b32 * a23 + b33 * a33;
    return dst;
  },

  translation: function(tx, ty, tz, dst) {
    dst = dst || new Float32Array(16);
    dst[ 0] = 1;  dst[ 1] = 0;  dst[ 2] = 0;  dst[ 3] = 0;
    dst[ 4] = 0;  dst[ 5] = 1;  dst[ 6] = 0;  dst[ 7] = 0;
    dst[ 8] = 0;  dst[ 9] = 0;  dst[10] = 1;  dst[11] = 0;
    dst[12] = tx; dst[13] = ty; dst[14] = tz; dst[15] = 1;
    return dst;
  },

  xRotation: function(angleInRadians, dst) {
    dst = dst || new Float32Array(16);
    var c = Math.cos(angleInRadians);
    var s = Math.sin(angleInRadians);

    dst[ 0] = 1; dst[ 1] = 0;  dst[ 2] = 0; dst[ 3] = 0;
    dst[ 4] = 0; dst[ 5] = c;  dst[ 6] = s; dst[ 7] = 0;
    dst[ 8] = 0; dst[ 9] = -s; dst[10] = c; dst[11] = 0;
    dst[12] = 0; dst[13] = 0;  dst[14] = 0; dst[15] = 1;
    return dst;
  },

  yRotation: function(angleInRadians, dst) {
    dst = dst || new Float32Array(16);
    var c = Math.cos(angleInRadians);
    var s = Math.sin(angleInRadians);

    dst[ 0] = c; dst[ 1] = 0; dst[ 2] = -s; dst[ 3] = 0;
    dst[ 4] = 0; dst[ 5] = 1; dst[ 6] = 0;  dst[ 7] = 0;
    dst[ 8] = s; dst[ 9] = 0; dst[10] = c;  dst[11] = 0;
    dst[12] = 0; dst[13] = 0; dst[14] = 0;  dst[15] = 1;
    return dst;
  },

  zRotation: function(angleInRadians, dst) {
    dst = dst || new Float32Array(16);
    var c = Math.cos(angleInRadians);
    var s = Math.sin(angleInRadians);

    dst[ 0] = c;  dst[ 1] = s; dst[ 2] = 0; dst[ 3] = 0;
    dst[ 4] = -s; dst[ 5] = c; dst[ 6] = 0; dst[ 7] = 0;
    dst[ 8] = 0;  dst[ 9] = 0; dst[10] = 1; dst[11] = 0;
    dst[12] = 0;  dst[13] = 0; dst[14] = 0; dst[15] = 1;
    return dst;
  },

  scaling: function(sx, sy, sz, dst) {
    dst = dst || new Float32Array(16);
    dst[ 0] = sx; dst[ 1] = 0;  dst[ 2] = 0;  dst[ 3] = 0;
    dst[ 4] = 0;  dst[ 5] = sy; dst[ 6] = 0;  dst[ 7] = 0;
    dst[ 8] = 0;  dst[ 9] = 0;  dst[10] = sz; dst[11] = 0;
    dst[12] = 0;  dst[13] = 0;  dst[14] = 0;  dst[15] = 1;
    return dst;
  },

  // As versoes "multiplicadoras": pegam a matriz m e ja multiplicam por uma
  // translacao/rotacao/escala. Como o multiply le tudo antes de escrever, da pra
  // mandar o proprio m como dst (ex.: m4.xRotate(m, a, m)).
  translate: function(m, tx, ty, tz, dst) {
    return m4.multiply(m, m4.translation(tx, ty, tz), dst);
  },

  xRotate: function(m, angleInRadians, dst) {
    return m4.multiply(m, m4.xRotation(angleInRadians), dst);
  },

  yRotate: function(m, angleInRadians, dst) {
    return m4.multiply(m, m4.yRotation(angleInRadians), dst);
  },

  zRotate: function(m, angleInRadians, dst) {
    return m4.multiply(m, m4.zRotation(angleInRadians), dst);
  },

  scale: function(m, sx, sy, sz, dst) {
    return m4.multiply(m, m4.scaling(sx, sy, sz), dst);
  },

  inverse: function(m, dst) {
    dst = dst || new Float32Array(16);
    var m00 = m[0 * 4 + 0];
    var m01 = m[0 * 4 + 1];
    var m02 = m[0 * 4 + 2];
    var m03 = m[0 * 4 + 3];
    var m10 = m[1 * 4 + 0];
    var m11 = m[1 * 4 + 1];
    var m12 = m[1 * 4 + 2];
    var m13 = m[1 * 4 + 3];
    var m20 = m[2 * 4 + 0];
    var m21 = m[2 * 4 + 1];
    var m22 = m[2 * 4 + 2];
    var m23 = m[2 * 4 + 3];
    var m30 = m[3 * 4 + 0];
    var m31 = m[3 * 4 + 1];
    var m32 = m[3 * 4 + 2];
    var m33 = m[3 * 4 + 3];
    var tmp_0  = m22 * m33;
    var tmp_1  = m32 * m23;
    var tmp_2  = m12 * m33;
    var tmp_3  = m32 * m13;
    var tmp_4  = m12 * m23;
    var tmp_5  = m22 * m13;
    var tmp_6  = m02 * m33;
    var tmp_7  = m32 * m03;
    var tmp_8  = m02 * m23;
    var tmp_9  = m22 * m03;
    var tmp_10 = m02 * m13;
    var tmp_11 = m12 * m03;
    var tmp_12 = m20 * m31;
    var tmp_13 = m30 * m21;
    var tmp_14 = m10 * m31;
    var tmp_15 = m30 * m11;
    var tmp_16 = m10 * m21;
    var tmp_17 = m20 * m11;
    var tmp_18 = m00 * m31;
    var tmp_19 = m30 * m01;
    var tmp_20 = m00 * m21;
    var tmp_21 = m20 * m01;
    var tmp_22 = m00 * m11;
    var tmp_23 = m10 * m01;

    var t0 = (tmp_0 * m11 + tmp_3 * m21 + tmp_4 * m31) -
             (tmp_1 * m11 + tmp_2 * m21 + tmp_5 * m31);
    var t1 = (tmp_1 * m01 + tmp_6 * m21 + tmp_9 * m31) -
             (tmp_0 * m01 + tmp_7 * m21 + tmp_8 * m31);
    var t2 = (tmp_2 * m01 + tmp_7 * m11 + tmp_10 * m31) -
             (tmp_3 * m01 + tmp_6 * m11 + tmp_11 * m31);
    var t3 = (tmp_5 * m01 + tmp_8 * m11 + tmp_11 * m21) -
             (tmp_4 * m01 + tmp_9 * m11 + tmp_10 * m21);

    var d = 1.0 / (m00 * t0 + m10 * t1 + m20 * t2 + m30 * t3);

    dst[ 0] = d * t0;
    dst[ 1] = d * t1;
    dst[ 2] = d * t2;
    dst[ 3] = d * t3;
    dst[ 4] = d * ((tmp_1 * m10 + tmp_2 * m20 + tmp_5 * m30) -
                   (tmp_0 * m10 + tmp_3 * m20 + tmp_4 * m30));
    dst[ 5] = d * ((tmp_0 * m00 + tmp_7 * m20 + tmp_8 * m30) -
                   (tmp_1 * m00 + tmp_6 * m20 + tmp_9 * m30));
    dst[ 6] = d * ((tmp_3 * m00 + tmp_6 * m10 + tmp_11 * m30) -
                   (tmp_2 * m00 + tmp_7 * m10 + tmp_10 * m30));
    dst[ 7] = d * ((tmp_4 * m00 + tmp_9 * m10 + tmp_10 * m20) -
                   (tmp_5 * m00 + tmp_8 * m10 + tmp_11 * m20));
    dst[ 8] = d * ((tmp_12 * m13 + tmp_15 * m23 + tmp_16 * m33) -
                   (tmp_13 * m13 + tmp_14 * m23 + tmp_17 * m33));
    dst[ 9] = d * ((tmp_13 * m03 + tmp_18 * m23 + tmp_21 * m33) -
                   (tmp_12 * m03 + tmp_19 * m23 + tmp_20 * m33));
    dst[10] = d * ((tmp_14 * m03 + tmp_19 * m13 + tmp_22 * m33) -
                   (tmp_15 * m03 + tmp_18 * m13 + tmp_23 * m33));
    dst[11] = d * ((tmp_17 * m03 + tmp_20 * m13 + tmp_23 * m23) -
                   (tmp_16 * m03 + tmp_21 * m13 + tmp_22 * m23));
    dst[12] = d * ((tmp_14 * m22 + tmp_17 * m32 + tmp_13 * m12) -
                   (tmp_16 * m32 + tmp_12 * m12 + tmp_15 * m22));
    dst[13] = d * ((tmp_20 * m32 + tmp_12 * m02 + tmp_19 * m22) -
                   (tmp_18 * m22 + tmp_21 * m32 + tmp_13 * m02));
    dst[14] = d * ((tmp_18 * m12 + tmp_23 * m32 + tmp_15 * m02) -
                   (tmp_22 * m32 + tmp_14 * m02 + tmp_19 * m12));
    dst[15] = d * ((tmp_22 * m22 + tmp_16 * m02 + tmp_21 * m12) -
                   (tmp_20 * m12 + tmp_23 * m22 + tmp_17 * m02));
    return dst;
  },

  cross: function(a, b, dst) {
    dst = dst || new Float32Array(3);
    dst[0] = a[1] * b[2] - a[2] * b[1];
    dst[1] = a[2] * b[0] - a[0] * b[2];
    dst[2] = a[0] * b[1] - a[1] * b[0];
    return dst;
  },

  subtractVectors: function(a, b, dst) {
    dst = dst || new Float32Array(3);
    dst[0] = a[0] - b[0];
    dst[1] = a[1] - b[1];
    dst[2] = a[2] - b[2];
    return dst;
  },

  normalize: function(v, dst) {
    dst = dst || new Float32Array(3);
    var length = Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]);
    // evitar dividir por 0.
    if (length > 0.00001) {
      dst[0] = v[0] / length;
      dst[1] = v[1] / length;
      dst[2] = v[2] / length;
    }
    return dst;
  },

  lookAt: function(cameraPosition, target, up, dst) {
    dst = dst || new Float32Array(16);
    var zAxis = m4.normalize(m4.subtractVectors(cameraPosition, target));
    var xAxis = m4.normalize(m4.cross(up, zAxis));
    var yAxis = m4.normalize(m4.cross(zAxis, xAxis));

    dst[ 0] = xAxis[0];          dst[ 1] = xAxis[1];          dst[ 2] = xAxis[2];          dst[ 3] = 0;
    dst[ 4] = yAxis[0];          dst[ 5] = yAxis[1];          dst[ 6] = yAxis[2];          dst[ 7] = 0;
    dst[ 8] = zAxis[0];          dst[ 9] = zAxis[1];          dst[10] = zAxis[2];          dst[11] = 0;
    dst[12] = cameraPosition[0]; dst[13] = cameraPosition[1]; dst[14] = cameraPosition[2]; dst[15] = 1;
    return dst;
  },

};

// Parte de textura: carregar uma imagem (assincrono) e transforma-la numa textura WebGL.

/**
 * Carrega uma imagem de uma URL. Resolve so depois do onload; senao a textura
 * seria criada com a imagem ainda vazia e ficaria preta.
 *
 * @param {string} url
 * @return {Promise<HTMLImageElement>}
 */
export function loadImage(url) {
  return new Promise(function (resolve, reject) {
    var image = new Image();
    image.onload = function () { resolve(image); };
    image.onerror = function () { reject(new Error("Falha ao carregar imagem: " + url)); };
    image.src = url;
  });
}

/**
 * Cria uma textura WebGL a partir de uma imagem ja carregada. Baseado na licao de
 * texturas do webgl2fundamentals:
 * https://webgl2fundamentals.org/webgl/lessons/webgl-3d-textures.html
 *
 * Um detalhe importante: o .obj/Blender usa o V crescendo pra CIMA, mas a
 * imagem chega com a linha 0 no topo; o UNPACK_FLIP_Y_WEBGL inverte no upload pra
 * casar. Como a textura do pacote e 1024x1024 (potencia de 2), da pra gerar
 * mipmaps e usar REPEAT no wrap sem dor de cabeca.
 *
 * @param {WebGL2RenderingContext} gl
 * @param {HTMLImageElement} image
 * @return {WebGLTexture}
 */
export function createTexture(gl, image) {
  var texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);

  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
  gl.generateMipmap(gl.TEXTURE_2D);

  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);

  gl.bindTexture(gl.TEXTURE_2D, null);
  return texture;
}
