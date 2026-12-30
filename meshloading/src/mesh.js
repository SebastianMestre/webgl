
class Mesh {
	constructor(vertices, normals, indices) {
		this.vertices = vertices;
		this.normals = normals;
		this.indices = indices;

		this.vao = null;
		this.vertexBufferHandle = null;
		this.normalBufferHandle = null;
		this.indexBufferHandle = null;
	}

	upload(gl) {
		this.vao = gl.createVertexArray();
		gl.bindVertexArray(this.vao);

		this.vertexBufferHandle = gl.createBuffer();
		gl.bindBuffer(gl.ARRAY_BUFFER, this.vertexBufferHandle);
		gl.bufferData(gl.ARRAY_BUFFER, this.vertices, gl.STATIC_DRAW);
		gl.enableVertexAttribArray(0);
		gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);

		if (this.normals) {
			this.normalBufferHandle = gl.createBuffer();
			gl.bindBuffer(gl.ARRAY_BUFFER, this.normalBufferHandle);
			gl.bufferData(gl.ARRAY_BUFFER, this.normals, gl.STATIC_DRAW);

			gl.enableVertexAttribArray(1);
			gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);
		}

		this.indexBufferHandle = gl.createBuffer();
		gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.indexBufferHandle);
		gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, this.indices, gl.STATIC_DRAW);

		gl.bindVertexArray(null);
	}

	buffers() {
		return {
			vertex: this.vertexBufferHandle,
			normal: this.normalBufferHandle,
			index: this.indexBufferHandle,
		};
	}
}

function makeDonut(n, m) {

	const vertices = Array(n * m).fill(null);
	const normals = Array(n * m).fill(null);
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

			const s = Math.cos(phi);
			const t = Math.sin(phi);

			const normal = [
				u[0] * s + v[0] * t,
				u[1] * s + v[1] * t,
				u[2] * s + v[2] * t,
			];

			const s__ = 1 + 0.25 * s;
			const t__ = 0.25 * t;

			const vertex = [
				u[0] * s__ + v[0] * t__,
				u[1] * s__ + v[1] * t__,
				u[2] * s__ + v[2] * t__,
			];

			const id = vertexId(i, j);
			vertices[id] = vertex;
			normals[id] = normal;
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
		new Float32Array(normals.flat()),
		new Uint32Array(indices));
}

function loadGltf(file, files) {
}
