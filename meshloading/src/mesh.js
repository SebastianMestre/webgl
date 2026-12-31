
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

function loadGltf(gltfFile, files, callback) {
	console.log("loadGltf");
	console.log(files);

	const gltfFileReader = new FileReader();
	gltfFileReader.onload = step2;
	gltfFileReader.readAsText(gltfFile);
	function step2(evt) {
		const gltfText = evt.target.result;
		console.log(gltfText);

		const gltfJson = JSON.parse(gltfText);
		const binFileUri = gltfJson.buffers[0].uri;
		const binFile = Array.from(files).find(x => x.name == binFileUri);

		const binFileReader = new FileReader();
		binFileReader.onload = step3;
		binFileReader.readAsArrayBuffer(binFile);
		function step3(evt) {
			const binBuffer = evt.target.result;
			console.log(binBuffer);

			const mesh = gltfJson.meshes[0];
			const primitive = mesh.primitives[0];
			const attributes = primitive.attributes;

			const positionAccessorId = attributes.POSITION;
			const normalAccessorId = attributes.NORMAL;
			const indexAccessorId = primitive.indices;

			const positionAccessor = gltfJson.accessors[positionAccessorId];
			const normalAccessor = gltfJson.accessors[normalAccessorId];
			const indexAccessor = gltfJson.accessors[indexAccessorId];

			const positionBufferViewId = positionAccessor.bufferView;
			const normalBufferViewId = normalAccessor.bufferView;
			const indexBufferViewId = indexAccessor.bufferView;

			const positionBufferView = gltfJson.bufferViews[positionBufferViewId];
			const normalBufferView = gltfJson.bufferViews[normalBufferViewId];
			const indexBufferView = gltfJson.bufferViews[indexBufferViewId];

			const positionLength = positionBufferView.byteLength;
			const positionOffset = positionBufferView.byteOffset;
			const normalLength = normalBufferView.byteLength;
			const normalOffset = normalBufferView.byteOffset;
			const indexLength = indexBufferView.byteLength;
			const indexOffset = indexBufferView.byteOffset;

			const positionBuffer = binBuffer.slice(positionOffset, positionOffset + positionLength);
			const normalBuffer = binBuffer.slice(normalOffset, normalOffset + normalLength);
			const indexBuffer = binBuffer.slice(indexOffset, indexOffset + indexLength);

			const meshObject = new Mesh(
				new Float32Array(positionBuffer),
				new Float32Array(normalBuffer),
				makeIndexArray(indexBuffer, indexAccessor.componentType));

			callback(meshObject);
		}
	}

	function makeIndexArray(buffer, componentType) {
		let src;
		if (componentType === 5125) {        // UNSIGNED_INT
			return new Uint32Array(buffer);
		} else if (componentType === 5123) { // UNSIGNED_SHORT
			src = new Uint16Array(buffer);
		} else if (componentType === 5121) { // UNSIGNED_BYTE
			src = new Uint8Array(buffer);
		} else {
			throw new Error("unsupported index componentType: " + componentType);
		}
	
		const dst = new Uint32Array(src.length);
		dst.set(src);
		return dst;
	}
}
