const canvas = document.getElementById("canvas");

/** @type {WebGL2RenderingContext} */
const gl = canvas.getContext("webgl2");
console.log(canvas);
console.log(gl);
{
const ext = gl.getExtension('EXT_color_buffer_float');
if (!ext) {
  console.warn('EXT_color_buffer_float is not supported on this device/browser.');
}
}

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

const vec3 red = vec3(0.8, 0.2, 0.3);
const vec3 green = vec3(0.055, 0.11, 0.045); // already linear

vec3 get_albedo() {
	vec4 worldPos = vec4(v_position, 1);
	vec4 objectPos = inverse(object2World) * worldPos;
	const float twopi = 2.0 * 3.1415926;
	float angle = atan(objectPos.y, objectPos.x);
	float turn  = angle / twopi + 0.5 + 0.041;
	float mask = step(0.3, mod(turn * 7.0, 1.0));

	vec3 albedo = mix(gamma_decompress(red), green, mask);
	return albedo;
}

void main() {
	const float pi = 3.1415926;

	vec3 cameraWorldPos = vec3(-2, 3, 5);

	vec3 viewDir = normalize(cameraWorldPos - v_position);
	vec3 normalDir = v_normal;
	vec3 lightDir = normalize(vec3(-2, 1, 4));

	vec3 albedo = get_albedo();

	// total visible sun irradiance (~450 W/m2) times normalized "tint" color
	vec3 sun_irradiance = vec3(450.0) * vec3(0.36, 0.34, 0.30);

	float diffuse_brdf = max(0.0, dot(lightDir, normalDir)) * (1.0 / pi);
	vec3 diffuse_radiance = sun_irradiance * albedo * diffuse_brdf;

	float blinn_exp = 20.0;
	vec3 halfDir = normalize(viewDir + lightDir);
	float glossy_brdf = (blinn_exp + 1.0) * (0.5 / pi)  * pow(max(0.0, dot(normalDir, halfDir)), blinn_exp);
	vec3 glossy_radiance = sun_irradiance * glossy_brdf;

	float fresnel = mix(pow(1.0 - dot(viewDir, normalDir), 5.0), 1.0, 0.04);


	vec3 color = mix(diffuse_radiance, glossy_radiance, fresnel);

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

	// postprocessing
	{
		const framebuffer = gl.createFramebuffer();
		gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);

		// fp16 color buffer
		const texture = gl.createTexture();
		gl.bindTexture(gl.TEXTURE_2D, texture);
		gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, gl.canvas.width, gl.canvas.height, 0, gl.RGBA, gl.FLOAT, null);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

		gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);

		// depth buffer
		const depthTexture = gl.createTexture();
		gl.bindTexture(gl.TEXTURE_2D, depthTexture);
		gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, gl.canvas.width, gl.canvas.height, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

		gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depthTexture, 0);

		const vao = gl.createVertexArray();
		gl.bindVertexArray(vao);

		const vertexBuffer = gl.createBuffer();
		gl.bindBuffer(gl.ARRAY_BUFFER, vertexBuffer);
		gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
			-1, -1,
			+1, -1,
			-1, +1,
			+1, +1,
		]), gl.STATIC_DRAW);

		const positionAttrLoc = 0;
		gl.enableVertexAttribArray(positionAttrLoc);
		gl.vertexAttribPointer(positionAttrLoc, 2, gl.FLOAT, false, 0, 0);

		const vertexShader = `#version 300 es
layout(location = 0) in vec4 a_position; // already in clip space

out vec2 v_texCoord;

void main() {
	v_texCoord = vec2(
		(a_position.x + 1.0) * 0.5,
		(a_position.y + 1.0) * 0.5);
	gl_Position = a_position;
}
		`;

		const fragmentShader = `#version 300 es
precision highp float;
in vec2 v_texCoord;
uniform sampler2D u_colorBuffer;
out vec4 out_fragColor;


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

// TODO: uniform
const float aspect = 800.0 / 600.0;

float kernel(vec2 d) {
	return exp(-dot(d, d));
}

vec2 next_rot(vec2 v) {
	const vec2 GOLDEN_ROT = vec2(-0.73736888, -0.67549029);
	return vec2(
		v.x * GOLDEN_ROT.x - v.y * GOLDEN_ROT.y,
		v.x * GOLDEN_ROT.y + v.y * GOLDEN_ROT.x
	);
}

void main() {


	vec3 color = texture(u_colorBuffer, v_texCoord).xyz;

	vec3 blur = vec3(0);

	const int taps = 100;

	float wsum = 0.0;
	float max_mag = 0.05;

	const vec2 aspect_fix = vec2(1.0, aspect);

	vec2 dir = vec2(1, 0);
	for (int i = 0; i < taps; ++i) {

		float mag = sqrt(float(i+1)/float(taps));

		dir = next_rot(dir);
		vec2 s = mag * dir;

		float coeff = kernel(2.0 * s);

		blur += texture(u_colorBuffer, v_texCoord + max_mag * s * aspect_fix).xyz * coeff;
		wsum += coeff;
	}
	blur /= wsum;

	color = mix(color, blur, 0.02);

	color = tonemap(color);
	color = gamma_compress(color);

	out_fragColor = vec4(color, 1);
}
		`;

		const program = linkProgram(
			compileShader(gl.VERTEX_SHADER, vertexShader),
			compileShader(gl.FRAGMENT_SHADER, fragmentShader)).program;
			

		app.postprocess = {
			vao,
			program,
			texture,
			framebuffer,
		};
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

	// render pass

	gl.enable(gl.DEPTH_TEST);
	gl.bindFramebuffer(gl.FRAMEBUFFER, app.postprocess.framebuffer);
	gl.viewport(0, 0, gl.canvas.width, gl.canvas.height);
	gl.clearColor(0.5, 0.5, 0.5, 1);
	gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

	const program = app.program;
	const vao = app.vao;
	const indexCount = app.mesh.indices.length

	gl.useProgram(program);
	gl.bindVertexArray(vao);
	const o2wUnifLoc = gl.getUniformLocation(program, "object2World");
	const increment = 3.8832220774509327;
	const steps = 16;
	for (let i = 0; i < steps; ++i) {
		const p = Math.exp(-i / (steps - 1) * 3);
		const t = [4, 3, 2 + (1-p) * 2.3];
		const s = p;
		const angle = i * increment;
		gl.uniformMatrix4fv(o2wUnifLoc, false, makeTransform(angle, s, t));
		gl.drawElements(gl.TRIANGLES, indexCount, gl.UNSIGNED_INT, 0);
	}

	// postprocess pass

	gl.bindFramebuffer(gl.FRAMEBUFFER, null);
	gl.viewport(0, 0, gl.canvas.width, gl.canvas.height);
	gl.clearColor(0.5, 0.5, 0.5, 1);
	gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

	gl.bindTexture(gl.TEXTURE_2D, app.postprocess.texture);

	gl.useProgram(app.postprocess.program);
	gl.bindVertexArray(app.postprocess.vao);
	gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

}
