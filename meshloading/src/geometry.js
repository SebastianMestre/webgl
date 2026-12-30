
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
