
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
