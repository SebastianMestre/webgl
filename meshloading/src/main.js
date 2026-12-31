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

out vec3 v_position;
out vec3 v_normal;

void main() {
	v_position = a_position;
	v_normal = a_normal;

	// for now just make it small so it fits in clip space
	vec3 p = a_position;
	p *= 0.5;
	gl_Position = vec4(p.x, p.z, p.y, p.z + 2.);
}
		`;

		const fragmentShader = `#version 300 es
precision highp float;

in vec3 v_position;
in vec3 v_normal;

out vec4 o_fragColor;

vec3 tonemap(vec3 c) {
	c *= 5.0;
	return c / (c + vec3(1));
}

void main() {
	vec3 color = (v_normal + vec3(1)) * 0.5;
	color = pow(color, vec3(1.0 / 2.2));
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
			gl.enable(gl.DEPTH_TEST);
			gl.useProgram(ctx.programs.main);
			gl.bindVertexArray(mainMesh.vao);
			gl.drawElements(gl.TRIANGLES, mainMesh.indices.length, gl.UNSIGNED_INT, 0);
		}

		requestAnimationFrame(() => { render(app); });
	} catch (e) {
		console.error(e);
		setTimeout(() => { render(app) }, 1000);
	}
}

function updateFiles(app) {
	console.log("updateFiles");
	const files = app.fileIo.data;
	console.log(files);
	const gltf = Array.from(files).find(x => x.name.endsWith(".gltf"));
	loadGltf(gltf, files, mesh => {
		console.log("GL:", app.rendering.gl);
		mesh.upload(app.rendering.gl);
		app.rendering.meshes.main = mesh;
	});
}
