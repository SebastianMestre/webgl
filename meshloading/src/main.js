window.addEventListener("load", start);

function start() {
	const app = setup();

	render(app);
}

function setup() {
	const app = { };

	{
		const fileIo = { };
		app.fileIo = fileIo;

		fileIo.data = null;
		fileIo.changed = false;

		const elt = document.getElementById("modelinput");

		elt.addEventListener("change", () => {
			fileIo.data = elt.files;
			fileIo.changed = true;
		});
	}

	{
		app.rendering = {
			textures: {},
			framebuffers: {},
			vaos: {},
			meshes: {},
			programs: {},
		};
	}

	{
		const canvas = document.getElementById("canvas");
		const gl = canvas.getContext("webgl2");
		window.gl = gl;
		app.rendering.gl = gl;
	}

	{
		const vertexShader = `#version 300 es
layout(location = 0) in vec3 a_position;
layout(location = 1) in vec3 a_normal;

uniform mat4 u_world2clip;

out vec3 v_position;
out vec3 v_normal;

void main() {
	// let world coords = object coords for now

	vec3 object_position = a_position;
	vec3 object_normal = a_normal;

	vec3 world_position = object_position;
	vec3 world_normal = object_normal;

	v_position = world_position;
	v_normal = world_normal;

	gl_Position = u_world2clip * vec4(world_position, 1);
}
		`;

		const fragmentShader = `#version 300 es
precision highp float;

in vec3 v_position;
in vec3 v_normal;

uniform vec3 u_camera_position;

out vec4 o_fragColor;

float schlick(vec3 l, vec3 n, float f0) {
	float d = max(0.0, dot(l, n));
	float d2 = d * d;
	return mix(1.0 - d2 * d2 * d, 1.0, f0);
}

vec3 brdf(vec3 n, vec3 v, vec3 l) {
	vec3 h = normalize(v + l);
	float f = schlick(l, h, 0.04);

	const vec3 albedo = vec3(0.8, 0.7, 0.6);
	const float pi = 3.1415926;
	vec3 diffuse_brdf = albedo / pi;

	float blinn_n = 53.0;
	float normalization = (blinn_n + 8.0) * (1.0 / (8.0 * pi));
	vec3 reflection_brdf = vec3(pow(max(0.0, dot(n, h)), blinn_n) * normalization) / max(0.00001, dot(n, l));

	return mix(reflection_brdf, diffuse_brdf, f);
}

vec3 tonemap(vec3 c) {
	float exposure = 0.3;
	c *= exposure;
	return pow(c / (c + vec3(1)), vec3(2.2));
}

vec3 gamma(vec3 c) {
	return pow(c, vec3(1.0 / 2.2));
}

void main() {
	vec3 l = normalize(vec3(0.2, -0.5, 2));
	vec3 n = normalize(v_normal);
	vec3 v = normalize(u_camera_position - v_position);

	vec3 irradiance = vec3(200, 140, 60);
	vec3 reflectance = brdf(n, v, l);
	vec3 radiance = irradiance * reflectance * max(0.0, dot(n, l));

	vec3 color = radiance;
	color = tonemap(color);
	color = gamma(color);
	o_fragColor = vec4(color, 1);
}
		`;

		const program = linkProgram(
			compileShader(gl.VERTEX_SHADER, vertexShader),
			compileShader(gl.FRAGMENT_SHADER, fragmentShader)).program;

		app.rendering.programs.main = program;

	}

	return app;
}

function render(app) {
	try {
		if (app.fileIo.changed) {
			app.fileIo.changed = false;
			updateFiles(app);
		}

		const ctx = app.rendering;
		const gl = ctx.gl;
		const mainMesh = ctx.meshes.main;

		if (mainMesh) {
			const program = ctx.programs.main;

			gl.enable(gl.DEPTH_TEST);
			gl.useProgram(program);
			gl.bindVertexArray(mainMesh.vao);

			const cameraPosition = [1, -4, 2];
			const worldToClip = makeWorldToClip(
				cameraPosition,
				[-cameraPosition[0], -cameraPosition[1], -cameraPosition[2]], // minus position, simply looking at origin
				60 * (Math.PI / 180),
				gl.canvas.width / gl.canvas.height,
				0.1, 10);

			gl.uniform3fv(gl.getUniformLocation(program, "u_camera_position"), cameraPosition);
			gl.uniformMatrix4fv(gl.getUniformLocation(program, "u_world2clip"), true, worldToClip);

			gl.drawElements(gl.TRIANGLES, mainMesh.indices.length, gl.UNSIGNED_INT, 0);
		}

		requestAnimationFrame(() => { render(app); });
	} catch (e) {
		console.error(e);
		setTimeout(() => { render(app) }, 1000);
	}
}

function updateFiles(app) {
	const files = app.fileIo.data;
	const gltf = Array.from(files).find(x => x.name.endsWith(".gltf"));
	loadGltf(gltf, files, mesh => {
		mesh.upload(app.rendering.gl);
		app.rendering.meshes.main = mesh;
	});
}
