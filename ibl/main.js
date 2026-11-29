
const canvas = document.querySelector("#webgl-canvas");
const gl = canvas.getContext("webgl2");
window.gl = gl;

const fs = compileShader(gl.FRAGMENT_SHADER, `#version 300 es
precision highp float;
out vec4 outColor;
void main() {
	outColor = vec4(vec3(0.5), 1.0);
}
`);

const vs = compileShader(gl.VERTEX_SHADER, `#version 300 es
precision highp float;
in vec3 a_position;
void main() {
	gl_Position = vec4(a_position, 1);
}
`);

const pg = linkProgram(vs, fs);

console.log("---");


