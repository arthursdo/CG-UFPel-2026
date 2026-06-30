// Leitor de arquivos .obj. Um .obj e texto puro; as linhas que interessam:
//   # ...                comentario (ignorado)
//   v  1.0 2.0 3.0       um VERTICE (posicao x y z)
//   vt 0.5 0.5           uma coordenada de TEXTURA (u v)
//   f  1/1/1 2/2/2 3/3/3 uma FACE: cada "palavra" e um vertice no formato v/vt/vn
//
// A sacada e que v e vt sao listas separadas e a face diz, por indice, quais
// juntar. Como cada vertice da GPU precisa de UM par (posicao, coord de textura),
// juntar cada par v/vt num vertice unico (sem repetir os pares iguais) e gerar
// uma lista de INDICES com a ordem de desenho. Assim da pra desenhar com
// gl.drawElements em vez de gl.drawArrays -- baseado na licao de vertices indexados:
//   https://webgl2fundamentals.org/webgl/lessons/webgl-indexed-vertices.html
// (O .obj tambem traz normais (vn), mas como aqui nao ha iluminacao, ficam ignoradas.)

/**
 * Baixa um .obj de uma URL e devolve os dados ja parseados e INDEXADOS.
 *
 * Estrutura devolvida:
 * {
 *   vertices: [...],       // posicoes lidas do arquivo (x,y,z, ...)
 *   textureCoords: [...],  // coords lidas do arquivo (u,v, ...)
 *   faces: [ { vertexIndex, textureCoordIndex }, ... ],  // ja triangulado
 *   positions: [...],      // posicoes dos vertices UNICOS (x,y,z por vertice)
 *   texcoords: [...],      // coords dos vertices UNICOS (u,v por vertice)
 *   indices: [...]         // ordem de desenho (3 indices por triangulo)
 * }
 *
 * @param {string} url
 * @return {Promise<{vertices: number[], textureCoords: number[], faces: {vertexIndex: number, textureCoordIndex: number}[], positions: number[], texcoords: number[], indices: number[]}>}
 */
export async function loadOBJModel(url) {

    var response = await fetch(url);
    var text = await response.text();

    text = text.split('\n');

    var objData = {
        vertices: [],
        textureCoords: [],
        faces: []
    };


    for (var i = 0; i < text.length; i++) {
        var firstChar = text[i].charAt(0);

        // So interessam as linhas que comecam com v (v/vt/vn) ou f (face).
        if (firstChar != 'v' && firstChar != 'f') {
            continue;
        }

        var parts = text[i].trim().split(/\s+/);

        if (parts[0] == 'v') {
            // vertice: posicao x y z
            objData.vertices.push(parseFloat(parts[1]));
            objData.vertices.push(parseFloat(parts[2]));
            objData.vertices.push(parseFloat(parts[3]));
        } else if (parts[0] == 'vt') {
            // coordenada de textura: u v
            objData.textureCoords.push(parseFloat(parts[1]));
            objData.textureCoords.push(parseFloat(parts[2]));
        } else if (parts[0] == 'f') {
            // Cada "palavra" da face e um vertice no formato v/vt/vn. A face pode
            // ter 3 vertices (triangulo) ou mais (quad/n-gon) -- os modelos deste
            // pacote vem em quads.
            var faceVerts = [];
            for (var j = 1; j < parts.length; j++) {
                var indices = parts[j].split('/');
                faceVerts.push({
                    // o .obj conta a partir de 1, mas array em JS comeca em 0
                    vertexIndex: parseInt(indices[0]) - 1,
                    textureCoordIndex: parseInt(indices[1]) - 1
                });
            }
            // Triangulacao em leque: (0,1,2), (0,2,3), ... Um quad vira 2
            // triangulos e um n-gon vira n-2. Sem isso, as faces de 4 lados ficam
            // com buraco (metade some).
            for (var k = 1; k + 1 < faceVerts.length; k++) {
                objData.faces.push(faceVerts[0]);
                objData.faces.push(faceVerts[k]);
                objData.faces.push(faceVerts[k + 1]);
            }
        }
    }

    // Montar os vertices UNICOS + a lista de indices. Pra cada vertice de face (um
    // par vertexIndex/textureCoordIndex): se esse par ainda nao apareceu, criar um
    // vertice novo (copiando posicao e coord de textura pros buffers); em todo caso,
    // gravar o indice desse vertice em "indices". Pares repetidos (compartilhados
    // por varios triangulos) entram uma vez so -- e a ideia dos vertices indexados.
    objData.positions = [];
    objData.texcoords = [];
    objData.indices = [];
    var vistos = {};   // "vi/ti" -> indice do vertice unico ja criado
    for (var f = 0; f < objData.faces.length; f++) {
        var face = objData.faces[f];
        var chave = face.vertexIndex + '/' + face.textureCoordIndex;
        var indice = vistos[chave];
        if (indice === undefined) {
            indice = objData.positions.length / 3;   // proximo slot livre
            var vi = face.vertexIndex * 3;
            objData.positions.push(
                objData.vertices[vi + 0],
                objData.vertices[vi + 1],
                objData.vertices[vi + 2]
            );
            // (Se a face nao tivesse vt, o indice daria NaN; o "|| 0" evita NaN.)
            var ti = face.textureCoordIndex * 2;
            objData.texcoords.push(
                objData.textureCoords[ti + 0] || 0,
                objData.textureCoords[ti + 1] || 0
            );
            vistos[chave] = indice;
        }
        objData.indices.push(indice);
    }

    return objData;
}
