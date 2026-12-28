

window.addEventListener("load", function() {

	const app = setup();

	mainLoop(app);
});

// by convention
// attribute 0 = position
// attribute 1 = normal
const MAP_RESOLUTION = 512;

function setup() {
	const app = { };

	{
		const canvases = { };
		for (const suffix of ["image", "octo", "torus"]) {
			const element = document.getElementById(`canvas-${suffix}`);
			canvases[suffix] = element;
		}
		app.canvases = canvases;
	}

	{
		const imageInput = document.getElementById("image");
		imageInput.addEventListener("change", async () => {
			console.log("image file changed");
			// TODO: store image and rerender?
			const file = imageInput.files[0];
			if (!file) return;

			const bm = await createImageBitmap(file);

			// app.rendering doesn't exist when the listener is registered, but
			// it will when the event fires
			app.rendering.textures.source = setupTexture(bm);

			bm.close();
		});
	}

	{
		const elements = { };
		const values = { };

		for (const id of ["xscale", "yscale", "xcenter", "ycenter"]) {
			const element = document.getElementById(id);
			elements[id] = element;
			values[id] = Number(element.value);
			element.addEventListener("input", evt => {
				console.log(`${id} has changed`);
				values[id] = Number(element.value);
			});
		}

		app.controls = {elements, values};
	}

	{
		const canvas = new OffscreenCanvas(MAP_RESOLUTION, MAP_RESOLUTION);
		const gl = canvas.getContext("webgl2");
		const vaos = { };
		const programs = { };
		const textures = { };
		const framebuffers = { };
		const meshes = { };

		app.rendering = { canvas, gl, vaos, programs, textures, framebuffers, meshes };

		// needed by glUtils.js
		window.gl = gl;

		{
			// set up full screen quad

			const vao = gl.createVertexArray();
			gl.bindVertexArray(vao);

			const vbo = gl.createBuffer();
			gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
			gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
				-1, -1,
				+1, -1,
				+1, +1,
				-1, +1,
			]), gl.STATIC_DRAW)

			gl.enableVertexAttribArray(0);
			gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

			gl.bindVertexArray(null);

			vaos.fullscreenQuad = vao;
		}
	}

	//setupTorus(app);
	setupPreviewShader(app);
	setupOctoShader(app);

	{
		const gl = app.rendering.gl;

		const framebuffer = gl.createFramebuffer();
		gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);

		const colorTexture = gl.createTexture();
		gl.bindTexture(gl.TEXTURE_2D, colorTexture);
		gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, MAP_RESOLUTION, MAP_RESOLUTION, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

		gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, colorTexture, 0);

		app.rendering.framebuffers.mapOutput = framebuffer;
		app.rendering.textures.octoMap = colorTexture;
	}

	{
		const gl = app.rendering.gl;

		const mesh = makeDonut(64, 32);
		mesh.upload(gl);

		const vao = gl.createVertexArray();
		gl.bindVertexArray(vao);

		const { vertex: vbo, normal: nbo, index: ebo } = mesh.buffers();

		gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
		gl.enableVertexAttribArray(0);
		gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);

		gl.bindBuffer(gl.ARRAY_BUFFER, nbo);
		gl.enableVertexAttribArray(1);
		gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);

		gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ebo);

		gl.bindVertexArray(null);

		app.rendering.vaos.donut = vao;
		app.rendering.meshes.donut = mesh;
	}

	{
		const gl = app.rendering.gl;
		const vertexShader = `#version 300 es

layout(location = 0) in vec3 a_position; // (object space)
layout(location = 1) in vec3 a_normal; // (object space)

out vec3 v_position; // (world space)
out vec3 v_normal; // (world space)

uniform mat4 object2World;

void main() {

	float fov = 30.0 * (3.1415926 / 180.0);
	float aspect = 512.0 / 512.0;
	float near = 0.1;
	float far =  10.0;

	vec3 worldUp = vec3(0, 0, 1);

	vec3 donutWorldPos = object2World[3].xyz;

	vec3 cameraWorldPos = vec3(+2, -3, 5);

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

		const fragmentShader = `#version 300 es
precision highp float;

in vec3 v_position; // (world space)
in vec3 v_normal; // (world space)

out vec4 o_fragColor;

uniform sampler2D u_octomap;

vec2 OctWrap(vec2 v) {
	// original: (1.0 - abs(v.yx)) * (v.xy >= 0.0 ? 1.0 : -1.0);
    return (1.0 - abs(v.yx)) * (step(0.0, v.xy) * 2.0 - 1.0);
}

vec2 Encode(vec3 n) {
	n /= (abs(n.x) + abs(n.y) + abs(n.z));
	n.xy = n.z >= 0.0 ? n.xy : OctWrap(n.xy);
	n.xy = n.xy * 0.5 + 0.5;
	return n.xy;
}

void main() {
	vec3 cameraWorldPos = vec3(+2, -3, 5);

	vec3 v = normalize(cameraWorldPos - v_position);
	vec3 n = v_normal;
	vec3 r = reflect(-v, n);

	vec3 color = texture(u_octomap, Encode(r)).xyz;

	o_fragColor = vec4(color, 1);
}
		`;

		const program = linkProgram(
			compileShader(gl.VERTEX_SHADER, vertexShader),
			compileShader(gl.FRAGMENT_SHADER, fragmentShader)).program;

		app.rendering.programs.donut = program;
	}

	return app;
}

function setupPreviewShader(app) {

	const gl = app.rendering.gl;

	const vertexShader = `#version 300 es
layout(location = 0) in vec4 a_position;
out vec2 v_uv;
void main() {
v_uv = vec2(a_position.xy) * vec2(0.5) + vec2(0.5);
gl_Position = a_position;
}
	`;

	const fragmentShader = `#version 300 es
precision highp float;

out vec4 o_fragColor;

uniform sampler2D u_image;
uniform vec2 u_center;
uniform vec2 u_dimensions;

in vec2 v_uv;

vec3 compress(vec3 c) {
	return pow(c.xyz, vec3(1.0 / 2.2));
}

vec3 sample_ball(vec2 uv) {
	uv -= vec2(0.5);
	uv *= u_dimensions;
	uv += u_center;
	return texture(u_image, vec2(uv.x, 1.0 - uv.y)).xyz;
}

void main() {
	vec3 layer1 = sample_ball(v_uv);

	vec3 layer2 = vec3(1);

	const float w = 1.0 / 100.0;
	float alpha = length(v_uv - vec2(0.5));
	alpha = abs(alpha - 0.5);
	alpha = 1.0 - smoothstep(0.0, w/2.0, alpha);


	vec3 color = compress(mix(layer1, layer2, alpha));
	o_fragColor = vec4(color, 1);
//
//	if (v_uv.x > 0.9 && v_uv.y > 0.9) {
//		o_fragColor = vec4(1,0,0,1);
//	}
}
	`;

	const program = linkProgram(
		compileShader(gl.VERTEX_SHADER, vertexShader),
		compileShader(gl.FRAGMENT_SHADER, fragmentShader)).program;

	app.rendering.programs.imagePreview = program;
}

function setupOctoShader(app) {

	const gl = app.rendering.gl;

	const vertexShader = `#version 300 es
layout(location = 0) in vec4 a_position;
out vec2 v_uv;
void main() {
v_uv = vec2(a_position.xy) * vec2(0.5, -0.5) + vec2(0.5);
gl_Position = a_position;
}
	`;

	const fragmentShader = `#version 300 es
precision highp float;

out vec4 o_fragColor;

uniform sampler2D u_image;
uniform vec2 u_center;
uniform vec2 u_dimensions;

in vec2 v_uv;

vec2 OctWrap(vec2 v) {
	// original: (1.0 - abs(v.yx)) * (v.xy >= 0.0 ? 1.0 : -1.0);
    return (1.0 - abs(v.yx)) * (step(0.0, v.xy) * 2.0 - 1.0);
}

	
vec2 Encode(vec3 n) {
	n /= (abs(n.x) + abs(n.y) + abs(n.z));
	n.xy = n.z >= 0.0 ? n.xy : OctWrap(n.xy);
	n.xy = n.xy * 0.5 + 0.5;
	return n.xy;
}
	
vec3 Decode(vec2 f) {
	f = f * 2.0 - 1.0;
	
	// https://twitter.com/Stubbesaurus/status/937994790553227264
	vec3 n = vec3(f.x, f.y, 1.0 - abs(f.x) - abs(f.y));
	float t = clamp(-n.z, 0.0, 1.0);
	// original: n.xy += n.xy >= 0.0 ? -t : t;
	n.xy += t * (1.0 - 2.0 * step(0.0, n.xy));
	return normalize(n);
}

vec3 sample_ball(vec2 uv) {
	uv -= vec2(0.5);
	uv *= u_dimensions;
	uv += u_center;
	return texture(u_image, vec2(uv.x, 1.0 - uv.y)).xyz;
}


vec3 compress(vec3 c) {
	return pow(c.xyz, vec3(1.0 / 2.2));
}

vec3 find_normal(vec3 r) {
	float ball_radius = 5.5 * 0.5;
	vec3 viewer_pos = vec3(35, 0, 0);

	vec3 p = vec3(0);
	vec3 v = vec3(1, 0, 0);
	vec3 n = normalize(r + v);

	for (int i = 0; i < 2; ++i) {
		p = ball_radius * n;
		v = normalize(viewer_pos - p);
		n = normalize(r + v);
	}

	return n;
}

void main() {
	vec2 f = v_uv;

	vec3 r = Decode(f); // reflection

	vec3 v = vec3(1, 0, 0); // viewer
	vec3 n = normalize(r + v); // normal (=half-vector)

	n = find_normal(r);

	vec2 uv = (n.yz + vec2(1.0)) * 0.5;

	vec3 color = sample_ball(uv);
	color = compress(color);

	o_fragColor = vec4(color, 1);

}
	`;

	const program = linkProgram(
		compileShader(gl.VERTEX_SHADER, vertexShader),
		compileShader(gl.FRAGMENT_SHADER, fragmentShader)).program;

	app.rendering.programs.octahedral = program;
}

function mainLoop(app) {
	render(app);
	requestAnimationFrame(() => { mainLoop(app) });
}

function render(app) {
	if (!app.rendering.textures.source) return;

	const gl = app.rendering.gl;

	{
		gl.bindFramebuffer(gl.FRAMEBUFFER, null);

		const program = app.rendering.programs.imagePreview;
		gl.useProgram(program);
		gl.bindVertexArray(app.rendering.vaos.fullscreenQuad);

		bindTexture(app.rendering.textures.source, 0);
		gl.uniform1i(gl.getUniformLocation(program, "u_image)"), 0);
		gl.uniform2fv(gl.getUniformLocation(program, "u_center"), new Float32Array([app.controls.values.xcenter, app.controls.values.ycenter]));
		gl.uniform2fv(gl.getUniformLocation(program, "u_dimensions"), new Float32Array([app.controls.values.xscale, app.controls.values.yscale]));

		gl.drawArrays(gl.TRIANGLE_FAN, 0, 4);

		const bmr = app.canvases.image.getContext("bitmaprenderer");
		bmr.transferFromImageBitmap(app.rendering.canvas.transferToImageBitmap());
	}

	{
		gl.bindFramebuffer(gl.FRAMEBUFFER, null);

		const program = app.rendering.programs.octahedral;
		gl.useProgram(program);
		gl.bindVertexArray(app.rendering.vaos.fullscreenQuad);

		bindTexture(app.rendering.textures.source, 0);
		gl.uniform1i(gl.getUniformLocation(program, "u_image)"), 0);
		gl.uniform2fv(gl.getUniformLocation(program, "u_center"), new Float32Array([app.controls.values.xcenter, app.controls.values.ycenter]));
		gl.uniform2fv(gl.getUniformLocation(program, "u_dimensions"), new Float32Array([app.controls.values.xscale, app.controls.values.yscale]));

		gl.drawArrays(gl.TRIANGLE_FAN, 0, 4);

		const bmr = app.canvases.octo.getContext("bitmaprenderer");
		bmr.transferFromImageBitmap(app.rendering.canvas.transferToImageBitmap());
	}

	{
		gl.bindFramebuffer(gl.FRAMEBUFFER, app.rendering.framebuffers.mapOutput);

		const program = app.rendering.programs.octahedral;
		gl.useProgram(program);
		gl.bindVertexArray(app.rendering.vaos.fullscreenQuad);

		bindTexture(app.rendering.textures.source, 0);
		gl.uniform1i(gl.getUniformLocation(program, "u_image)"), 0);
		gl.uniform2fv(gl.getUniformLocation(program, "u_center"), new Float32Array([app.controls.values.xcenter, app.controls.values.ycenter]));
		gl.uniform2fv(gl.getUniformLocation(program, "u_dimensions"), new Float32Array([app.controls.values.xscale, app.controls.values.yscale]));

		gl.drawArrays(gl.TRIANGLE_FAN, 0, 4);
	}

	{
		const program = app.rendering.programs.donut;
		const mesh = app.rendering.meshes.donut;
		const indexCount = mesh.indices.length;

		gl.bindFramebuffer(gl.FRAMEBUFFER, null);

		gl.useProgram(app.rendering.programs.donut);
		gl.bindVertexArray(app.rendering.vaos.donut);
		gl.enable(gl.DEPTH_TEST);

		bindTexture(app.rendering.textures.octoMap, 0);
		gl.uniform1i(gl.getUniformLocation(program, "u_octomap"), 0);

		gl.uniformMatrix4fv(gl.getUniformLocation(program, "object2World"), true, makeTransform());

		gl.drawElements(gl.TRIANGLES, indexCount, gl.UNSIGNED_INT, 0);

		const bmr = app.canvases.torus.getContext("bitmaprenderer");
		bmr.transferFromImageBitmap(app.rendering.canvas.transferToImageBitmap());
	}

}

function makeTransform() {
	const SECS_PER_TURN = 20;
	const TURNS_PER_SEC = 1 / SECS_PER_TURN;
	const TURNS_PER_MS = TURNS_PER_SEC / 1000;

	const yaw = performance.now() * TURNS_PER_MS * Math.PI * 2;
	const pitch = 40 / 180 * Math.PI;
	const roll = 0;

	const yawMat = rot_xy(-yaw);
	const pitchMat = rot_zx(-pitch);
	const rollMat = rot_yz(roll);

	return matmul4x4(matmul4x4(yawMat, pitchMat), rollMat);
}


function rot_xy(theta) {
	const c = Math.cos(theta);
	const s = Math.sin(theta);
	return [
		c,-s, 0, 0,
		s, c, 0, 0,
		0, 0, 1, 0,
		0, 0, 0, 1,
	];
}

function rot_yz(theta) {
	const c = Math.cos(theta);
	const s = Math.sin(theta);
	return [
		1, 0, 0, 0,
		0, c,-s, 0,
		0, s, c, 0,
		0, 0, 0, 1,
	];
}

function rot_zx(theta) {
	const c = Math.cos(theta);
	const s = Math.sin(theta);
	return [
		c, 0, s, 0,
		0, 1, 0, 0,
		-s,0, c, 0,
		0, 0, 0, 1,
	];
}


function matmul4x4(a, b) {
	const c = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
	for (let i = 0; i < 4; ++i) {
		for (let j = 0; j < 4; ++j) {
			let x = 0;
			for (let k = 0; k < 4; ++k) {
				x += a[i * 4 + k] * b[k * 4 + j];
			}
			c[i * 4 + j] = x;
		}
	}
}

function matmul4x4(a, b) {
	const c = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
	for (let i = 0; i < 4; ++i) {
		for (let j = 0; j < 4; ++j) {
			let x = 0;
			for (let k = 0; k < 4; ++k) {
				x += a[i * 4 + k] * b[k * 4 + j];
			}
			c[i * 4 + j] = x;
		}
	}
	return c;
}
