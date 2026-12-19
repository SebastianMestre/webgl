const canvas = document.getElementById("canvas");

/** @type {WebGL2RenderingContext} */
const gl = canvas.getContext("webgl2");

const interpolationModeSelect = document.getElementById("interpolationMode");
const useGradientNoiseCheckbox = document.getElementById("useGradientNoise");
const octavesInput = document.getElementById("octaves");

let useGradientNoise = false;
let interpolationMode = 0;
let octaves = 1;

useGradientNoiseCheckbox.addEventListener("change", function () {
	useGradientNoise = useGradientNoiseCheckbox.checked;
});
interpolationModeSelect.addEventListener("change", function () {
	interpolationMode = interpolationModeSelect.value;
});
octavesInput.addEventListener("change", function () {
	octaves = parseInt(octavesInput.value);
});
window.addEventListener("load", function () {
	useGradientNoise = useGradientNoiseCheckbox.checked;
	interpolationMode = interpolationModeSelect.value;
	octaves = parseInt(octavesInput.value);
	render();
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

uniform float aspectRatio;

// 32 bits, for small parameters:
// [0,2) interpolation mode
// [2,3) gradient noise flag
// [3,6) octaves
uniform int flags;
#define INTERPOLATION_MODE int(flags & 3)
#define USE_GRADIENT_NOISE bool(flags & 4)
#define OCTAVES int(((flags >> 3) & 7)+1)

const int mode_nearest = 0;
const int mode_linear = 1;
const int mode_hermite = 2;
const int mode_quintic = 3;

const int CELLS = 5;



vec2 random2(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.xx + p3.yz) * p3.zy);
}

float valueNoise(vec2 c, vec2 p) {
	return random2(c).x * 2.0 - 1.0;
}

float gradientNoise(vec2 c, vec2 p) {

	vec2 d = vec2(0);
	d += random2(c);
	d += random2(c + vec2(37.0, 29.0));
	d += random2(c + vec2(17.0, 37.0));
	d -= vec2(1.5);
	d = normalize(d);

	return dot(d, p - c);
}

float noise(vec2 c, vec2 p) {
	return USE_GRADIENT_NOISE ? gradientNoise(c, p) :valueNoise(c, p);
}  



vec2 quintic(vec2 x) {
	return x*x*x*(x*(x*6.0-15.0)+10.0);
}


float result(vec2 p) {
	vec2 c = floor(p);
	vec2 t = fract(p);

	float r1 = noise(c + vec2(0.0, 0.0), p);
	float r2 = noise(c + vec2(1.0, 0.0), p);
	float r3 = noise(c + vec2(0.0, 1.0), p);
	float r4 = noise(c + vec2(1.0, 1.0), p);

	vec2 u = INTERPOLATION_MODE == mode_quintic ? quintic(t) :
	 INTERPOLATION_MODE == mode_hermite ? smoothstep(0.0, 1.0, t) :
	 INTERPOLATION_MODE == mode_linear ? t :
	 vec2(step(0.5, t.x), step(0.5, t.y));

	float n1 = mix(r1, r2, u.x);
	float n2 = mix(r3, r4, u.x);
	float n = mix(n1, n2, u.y);

	return n * 4.0;
}

float fbm(vec2 p) {
	int octaves = OCTAVES;

	// based on 3-4-5 triangle
	mat2 rot = mat2(
		3.0 / 5.0, -4.0 / 5.0,
		4.0 / 5.0, 3.0 / 5.0
	) * 2.0;

	float n = 0.0;
	float amp = 0.5;
	for (int i = 0; i < 16 && i < octaves; i++) {
		n += result(p) * amp;
		amp *= 0.5;
		p = rot * p;
	}
	return n;	
}


vec3 colorize(float x) {
	float ax = abs(x);
	float i = ax / (1.0 + ax);
	vec3 orange = vec3(1.0, 0.7, 0.3);
	vec3 blue = vec3(0.3, 0.7, 1.0);
	vec3 base = x < 0.0 ? blue : orange;
	return base * i;
}

void main() {

	float cells = float(CELLS);

	vec2 uv = (v_position.xy + 1.0) * 0.5;

	vec2 p = uv * cells * vec2(aspectRatio, 1.0) + vec2(0.5);

	// float n = result(p);
	float n = fbm(p);
	vec3 c = colorize(n);
	fragColor = vec4(sqrt(c), 1.0);



}
`;


function render() {

	const { program, vao } = setupFullscreenQuad();

	actuallyRender(program, vao);
	window.setInterval(() => {
		actuallyRender(program, vao);
	}, 100);
}

function actuallyRender(program, vao) {

	gl.useProgram(program);
	gl.bindVertexArray(vao);

	{
		let flags = 0;
		flags |= (Number(interpolationMode) & 3);
		flags |= (Number(useGradientNoise) & 1) << 2;
		flags |= ((Number(octaves)-1) & 7) << 3;
		const loc = gl.getUniformLocation(program, "flags");
		gl.uniform1i(loc, flags);
	}

	{
		const aspectRatio = canvas.width / canvas.height;
		const loc = gl.getUniformLocation(program, "aspectRatio");
		gl.uniform1f(loc, aspectRatio);
	}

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

