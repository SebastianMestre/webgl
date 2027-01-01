// conventions
// - right handed (z = cross(x, y))
// - z up
//
// camera
// - z up
// - horizontal fov
//
// clip
// - y up


function makeLookAtMatrix(direction, worldUp) {
	const fwd = normalize3(direction);
	const right = normalize3(cross(fwd, worldUp));
	const up = cross(right, fwd);
	return [
		right[0], up[0], -fwd[0], 0,
		right[1], up[1], -fwd[1], 0,
		right[2], up[2], -fwd[2], 0,
		0, 0, 0, 1,
	];
}

function cross(a, b) {
	return [
		a[1] * b[2] - a[2] * b[1],
		a[2] * b[0] - a[0] * b[2],
		a[0] * b[1] - a[1] * b[0],
	];
}

function transpose4(a) {
	return [
		a[0], a[4], a[8], a[12],
		a[1], a[5], a[9],  a[13],
		a[2], a[6], a[10], a[14],
		a[3], a[7], a[11], a[15],
	];
}

function makeTranslationMatrix(v) {
	return [
		1, 0, 0, v[0],
		0, 1, 0, v[1],
		0, 0, 1, v[2],
		0, 0, 0, 1,
	];
}

function makeWorldToClip(cameraPosition, lookat, fov, aspect, near, far) {
	// math derivation
	// lookat = makeLookAtMatrix(direction, [0, 0, 1]);
	// translation = makeTranslationMatrix(cameraPosition);
	// camera2world = matmul4x4(translation, lookat);
	// world2Camera = inverse(camera2world);
	// world2Camera = inverse(matmul4x4(translation, lookat);
	// world2Camera = matmul4x4(inverse(lookat), inverse(translation));
	// world2Camera = matmul4x4(transpose(lookat), inverse(translation));
	// world2Camera = matmul4x4(transpose(lookat), inverse(makeTranslationMatrix(cameraPosition)));
	// world2Camera = matmul4x4(transpose(lookat), makeTranslationMatrix(-cameraPosition));
	const invLookat = transpose4(makeLookAtMatrix(lookat, [0, 0, 1]));
	const invTranslation = makeTranslationMatrix([-cameraPosition[0], -cameraPosition[1], -cameraPosition[2]]);
	const world2camera = matmul4x4(invLookat, invTranslation);
	const camera2clip = makeCameraToClipMatrix(fov, aspect, near, far);
	return matmul4x4(camera2clip, world2camera);
}


function makeCameraToClipMatrix(fov, aspect, near, far) {
	const tx = 1 / Math.tan(fov / 2);
	const ty = tx * aspect;
	const a = -(far + near) / (far - near);
	const b = -near - near * (far + near) / (far - near);
	return [
		tx,  0,  0,  0,
		 0, ty,  0,  0,
		 0,  0,  a,  b,
		 0,  0, -1,  0,
	];
}

function normalize3(v) {
	const l = 1 / Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]);
	return [v[0] * l, v[1] * l, v[2] * l];
}

function eulerAngles(yaw, pitch, roll) {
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
	return c;
}

