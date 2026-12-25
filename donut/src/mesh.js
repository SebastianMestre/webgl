
class Mesh {
	constructor(vertices, indices) {
		this.vertices = vertices;
		this.indices = indices;

		this.vertexBufferHandle = null;
		this.indexBufferHandle = null;
	}

	upload(gl) {
		this.vertexBufferHandle = gl.createBuffer();
		gl.bindBuffer(gl.ARRAY_BUFFER, this.vertexBufferHandle);
		gl.bufferData(gl.ARRAY_BUFFER, this.vertices, gl.STATIC_DRAW);

		this.indexBufferHandle = gl.createBuffer();
		gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.indexBufferHandle);
		gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, this.indices, gl.STATIC_DRAW);
	}

	buffers() {
		return {
			vertex: this.vertexBufferHandle,
			index: this.indexBufferHandle,
		};
	}
}

function makeDonut(n, m) {

	const vertices = Array(n * m).fill(null);
	const indices = Array(n * m * 2 * 3).fill(null);

	function vertexId(i, j) {
		if (i >= n) i -= n;
		if (j >= m) j -= m;
		return i * m + j;
	}

	function indexId(p, k) {
		return p * 3 + k;
	}

	for (let i = 0; i < n; ++i) {
		const theta = i / n * Math.PI * 2;

		const u = [Math.cos(theta), Math.sin(theta), 0];
		const v = [0, 0, 1];

		for (let j = 0; j < m; ++j) {
			const phi = j / m * Math.PI * 2;

			const s = 1 + 0.25 * Math.cos(phi);
			const t = 0.25 * Math.sin(phi);

			const p = [
				u[0] * s + v[0] * t,
				u[1] * s + v[1] * t,
				u[2] * s + v[2] * t,
			];

			vertices[vertexId(i, j)] = p;
		}
	}

	for (let i = 0, t = 0; i < n; ++i) {
		for (let j = 0; j < m; ++j) {

			indices[indexId(t, 0)] = vertexId(i, j);
			indices[indexId(t, 1)] = vertexId(i+1, j);
			indices[indexId(t, 2)] = vertexId(i+1, j+1);
			++t;

			indices[indexId(t, 0)] = vertexId(i, j);
			indices[indexId(t, 1)] = vertexId(i+1, j+1);
			indices[indexId(t, 2)] = vertexId(i, j+1);
			++t;
		}
	}

	return new Mesh(
		new Float32Array(vertices.flat()),
		new Uint32Array(indices));
}
