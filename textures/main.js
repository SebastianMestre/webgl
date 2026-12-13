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
uniform sampler2D img;
uniform int use_gamma;

const float gamma_value = 2.2;

vec4 gamma(vec4 x) {
	if (use_gamma == 1) return pow(x, vec4(1.0 / gamma_value));
	else return x;
}
vec4 degamma(vec4 x) {
	if (use_gamma == 1) return pow(x, vec4(gamma_value));
	else return x;
}

void main() {
	vec2 px = vec2(1.0 / 50.0, 0.0);
	vec2 uv = (v_position.xy + 1.0) * 0.5;

	vec4 s = vec4(0.0);
	float w = 0.0;

	for (int i = -1; i <= 1; ++i) {
		for (int j = -1; j <= 1; ++j) {
			vec2 tc = uv + px.xx * vec2(i, j);

			float k = (2.0 - abs(float(i))) * (2.0 - abs(float(j)));
			w += k;
			s += k * degamma(texture(img, tc));
		}
	}

	if (uv.x <= px.x && uv.y <= px.x) {
		if (use_gamma == 1) {
			fragColor = vec4(0,1,0,1);
		} else {
			fragColor = vec4(1,0,0,1);
		}
	} else {
		fragColor = gamma(s / w);
		// fragColor = texture(img, uv);
		// fragColor = vec4(uv, 0.0, 1.0);
	}
}
`;

let useGamma = false;

function render(image) {

	const { program, vao } = setupFullscreenQuad();

	setupTexture(image);

	actuallyRender(program, vao, useGamma);
	window.setInterval(() => {
		useGamma = !useGamma;
		actuallyRender(program, vao, useGamma);
	}, 1000);
}

function actuallyRender(program, vao, useGamma) {
	gl.useProgram(program);
	gl.bindVertexArray(vao);

	const imgUnifLoc = gl.getUniformLocation(program, "img");
	gl.uniform1i(imgUnifLoc, 0);

	const useGammaUnifLoc = gl.getUniformLocation(program, "use_gamma");
	gl.uniform1i(useGammaUnifLoc, useGamma);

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
