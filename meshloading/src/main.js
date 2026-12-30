window.addEventListener("load", start);

function start() {
	const app = setup();

	render(app);
}

function setup() {
	const app = { };

	{
		const fileIo = { };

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
		};
	}

	return app;
}

function render(app) {
	if (app.fileIo.changed) {
		app.fileIo.changed = false;
		updateFiles(app);
	}
}

function updateFiles(app) {

}
