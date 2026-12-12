const canvas = document.getElementById("canvas");

/** @type {WebGL2RenderingContext} */
const gl = canvas.getContext("webgl2");

const image = new Image();
image.src = "./img/gb.jpg";
window.addEventListener("load", function () {
	render(image);
});

const vShader = `#version 300 es
in vec4 a_position;
out vec3 v_position;
void main() {
	gl_Position = a_position;
	v_position = a_position.xyz;
}
`;

const fShader = `#version 300 es
precision highp float;
in vec3 v_position;
out vec4 fragColor;
void main() {
	vec2 uv = (v_position.xy + 1.0) * 0.5;
	fragColor = vec4(uv, 0.0, 1.0);
}
`;

function render(image) {

	const { program, vao } = setupFullscreenQuad();

	setupTexture(image);

	gl.useProgram(program);
	gl.bindVertexArray(vao);
	gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
}

function setupFullscreenQuad() {

	const program = linkProgram(
		compileShader(gl.VERTEX_SHADER, vShader),
		compileShader(gl.FRAGMENT_SHADER, fShader));

	// set up a vertex data buffer
	const positionBuffer = gl.createBuffer();
	const positionData = new Float32Array([
		-1, -1,
		-1, +1,
		+1, -1,
		+1, +1,
	]);
	gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer);
	gl.bufferData(gl.ARRAY_BUFFER, positionData, gl.STATIC_DRAW);

	// set up a VAO
	const vao = gl.createVertexArray();
	gl.bindVertexArray(vao);

	// set up position vertex attribute
	const positionAttrLoc = program.attributes.find(x => x.name == "a_position").location;
	gl.enableVertexAttribArray(positionAttrLoc);
	gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer);
	gl.vertexAttribPointer(positionAttrLoc, 2, gl.FLOAT, false, 0, 0);

	return { program: program.program, vao };
}

function setupTexture(image) {

	// create texture, bing to texture unit 0, upload image data
	const tex = gl.createTexture();
	gl.activeTexture(gl.TEXTURE0 + 0);
	gl.bindTexture(gl.TEXTURE_2D, tex);
	gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
	gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
	gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
	gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
	gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);

}
