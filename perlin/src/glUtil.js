
const AttributeLocs = {
	position: 0,
};

function compileShader(type, source) {
	const shader = gl.createShader(type);
	gl.shaderSource(shader, source);
	gl.compileShader(shader);
	const ok = gl.getShaderParameter(shader, gl.COMPILE_STATUS);
	if (!ok) {
		console.log(gl.getShaderInfoLog(shader));
		throw "stop";
	}
	return shader;
}

function linkProgram(vertexShader, fragmentShader) {
	const program = gl.createProgram();
	gl.attachShader(program, vertexShader);
	gl.attachShader(program, fragmentShader);
	gl.linkProgram(program);
	const ok = gl.getProgramParameter(program, gl.LINK_STATUS);
	if (!ok) {
		console.log(gl.getProgramInfoLog(program));
		throw "stop";
	}
	const attribCount = gl.getProgramParameter(program, gl.ACTIVE_ATTRIBUTES);
	const attributes = [];
	for (let i = 0; i < attribCount; ++i) {
		const info = gl.getActiveAttrib(program, i);
		const loc = gl.getAttribLocation(program, info.name);
		attributes.push({
			name: info.name,
			location: loc,
			type: info.type,
			size: info.size,
		});
	}
	return { program, attributes };
}

function setupTexture(image) {

	// create texture, bing to texture unit 0, upload image data
	const tex = gl.createTexture();
	gl.activeTexture(gl.TEXTURE0 + 0);
	gl.bindTexture(gl.TEXTURE_2D, tex);
	gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
	gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
	gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
	gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
	// gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
	// gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8, gl.RGBA, gl.UNSIGNED_BYTE, image);
	gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, image);

	return tex;
}

function bindTexture(tex, unit) {
	gl.activeTexture(gl.TEXTURE0 + unit);
	gl.bindTexture(gl.TEXTURE_2D, tex);
}
