const canvas = document.getElementById("canvas");

/** @type {WebGL2RenderingContext} */
const gl = canvas.getContext("webgl2");
console.log(canvas);
console.log(gl);

window.addEventListener("load", function() {
	const app = setup();
	render(app);
	window.setInterval(() => {
		render(app);
	}, 100);
});

// by convention
// attribute 0 = position
// attribute 1 = normal

const vShader = `#version 300 es

layout(location = 0) in vec3 a_position; // (object space)
layout(location = 1) in vec3 a_normal; // (object space)

out vec3 v_position; // (world space)
out vec3 v_normal; // (world space)

uniform mat4 object2World;

void main() {

	float fov = 60.0 * (3.1415926 / 180.0);
	float aspect = 800.0 / 600.0;
	float near = 0.1;
	float far =  10.0;

	vec3 worldUp = vec3(0, 0, 1);

	vec3 donutWorldPos = vec3(4, 3, 2);

	vec3 cameraWorldPos = vec3(-2, 3, 5);

	vec3 cameraFwd = normalize(donutWorldPos - cameraWorldPos);
	vec3 cameraRight = normalize(cross(cameraFwd, worldUp));
	vec3 cameraUp = cross(cameraRight, cameraFwd);

	mat4 camera2World = mat4(
		cameraRight, 0,
		cameraUp, 0,
		-cameraFwd, 0,
		cameraWorldPos, 1
	);
	mat4 world2Camera = inverse(camera2World);
	mat4 camera2clip = mat4(
		1.0/tan(fov/2.0), 0, 0, 0,
		0, 1.0/tan(fov/2.0)*aspect, 0, 0,
		0, 0, -(far + near) / (far - near), -1,
		0, 0, -near - near * (far + near) / (far - near), 0
	);


	vec4 objectPos = vec4(a_position, 1);
	vec4 worldPos = object2World * objectPos;
	vec4 cameraPos = world2Camera * worldPos;
	vec4 clipPos = camera2clip * cameraPos;

	vec4 objectNormal = vec4(a_normal, 0);
	vec4 worldNormal = normalize(object2World * objectNormal);

	gl_Position = clipPos;

	v_position = worldPos.xyz;
	v_normal = worldNormal.xyz;
}
`;

const fShader = `#version 300 es
precision highp float;

in vec3 v_position; // (world space)
in vec3 v_normal; // (world space)

out vec4 fragColor;

uniform mat4 object2World;

vec3 gamma_decompress(vec3 c) {
	return pow(c, vec3(2.2));
}

vec3 gamma_compress(vec3 c) {
	return pow(c, vec3(1.0 / 2.2));
}

vec3 hable(vec3 x) {
    float A = 0.15;
    float B = 0.50;
    float C = 0.10;
    float D = 0.20;
    float E = 0.02;
    float F = 0.30;
    return ((x*(A*x+C*B)+D*E)/(x*(A*x+B)+D*F))-E/F;
}

vec3 reinhard(vec3 x) {
	return x / (x + vec3(1));
}

vec3 tonemap(vec3 c) {
	mat3 color_leak = mat3(
		1, 0.001, 0.001,
		0.001, 1, 0.001,
		0.001, 0.001, 1);
	c = color_leak * c;
	return hable(c);
}

vec3 red = vec3(0.8, 0.2, 0.3);
vec3 green = vec3(0.2, 0.7, 0.3);

vec3 get_albedo() {
	vec4 worldPos = vec4(v_position, 1);
	vec4 objectPos = inverse(object2World) * worldPos;
	const float twopi = 2.0 * 3.1415926;
	float angle = atan(objectPos.y, objectPos.x);
	float turn  = angle / twopi + 0.5 + 0.041;
	float mask = step(0.3, mod(turn * 7.0, 1.0));

	vec3 albedo = mix(red, green, mask);
	return gamma_decompress(albedo);
}

void main() {
	const float pi = 3.1415926;

	vec3 cameraWorldPos = vec3(-2, 3, 5);

	vec3 viewDir = normalize(cameraWorldPos - v_position);
	vec3 normalDir = v_normal;
	vec3 lightDir = normalize(vec3(-2, 1, 4));

	vec3 in_radiance = vec3(13.0);

	vec3 albedo = get_albedo();
	float diffuse_brdf = max(0.0, dot(lightDir, normalDir)) * (1.0 / pi);
	vec3 diffuse_radiance = in_radiance * albedo * diffuse_brdf;

	float blinn_exp = 20.0;
	vec3 halfDir = normalize(viewDir + lightDir);
	float glossy_brdf = (blinn_exp + 1.0) * (0.5 / pi)  * pow(dot(normalDir, halfDir), blinn_exp);
	vec3 glossy_radiance = in_radiance * glossy_brdf;

	float fresnel = mix(pow(1.0 - dot(viewDir, normalDir), 5.0), 1.0, 0.04);


	vec3 color = mix(diffuse_radiance, glossy_radiance, fresnel);

	color = tonemap(color);
	color = gamma_compress(color);
	fragColor = vec4(color, 1);
}
`;

function setup() {
	const app = { };

	{
		const program = linkProgram(
			compileShader(gl.VERTEX_SHADER, vShader),
			compileShader(gl.FRAGMENT_SHADER, fShader));
		app.program = program.program;
	}

	{
		const mesh = makeDonut(128, 64);
		mesh.upload(gl);
		const {vertex: vbo, normal: nbo, index: ebo} = mesh.buffers();
		app.mesh = mesh;

		const vao = gl.createVertexArray();
		gl.bindVertexArray(vao);

		const positionAttrLoc = 0;
		gl.enableVertexAttribArray(positionAttrLoc);
		gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
		gl.vertexAttribPointer(positionAttrLoc, 3, gl.FLOAT, false, 0, 0);

		const normalAttrLoc = 1;
		gl.enableVertexAttribArray(normalAttrLoc);
		gl.bindBuffer(gl.ARRAY_BUFFER, nbo);
		gl.vertexAttribPointer(normalAttrLoc, 3, gl.FLOAT, false, 0, 0);

		gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ebo);

		gl.bindVertexArray(null);
		app.vao = vao;
	}

	return app;
}

function makeTransform(
	zAngle,
	scaleFactor,
	translate) {

	return [
		scaleFactor * Math.cos(zAngle), scaleFactor * Math.sin(zAngle), 0, 0,
		scaleFactor * -Math.sin(zAngle), scaleFactor * Math.cos(zAngle), 0, 0,
		0, 0, scaleFactor, 0,
		translate[0], translate[1], translate[2], 1,
	]

}

function render(app) {


	const program = app.program;
	const vao = app.vao;
	const indexCount = app.mesh.indices.length

	gl.enable(gl.DEPTH_TEST);

	gl.clearColor(0.5, 0.5, 0.5, 1);
	gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

	gl.useProgram(program);
	gl.bindVertexArray(vao);

	const o2wUnifLoc = gl.getUniformLocation(program, "object2World");

	const phi = (1.0 + Math.sqrt(5)) / 2;
	const twopi = Math.PI * 2;
	const increment = twopi / phi;

	const steps = 20;

	for (let i = 0; i < steps; ++i) {

		const p = Math.exp(-i / (steps - 1) * 3);

		const t = [4, 3, 2 + (1-p) * 2.3];
		const s = p;
		const angle = i * increment;

		gl.uniformMatrix4fv(o2wUnifLoc, false, makeTransform(angle, s, t));
		gl.drawElements(gl.TRIANGLES, indexCount, gl.UNSIGNED_INT, 0);
	}

}
