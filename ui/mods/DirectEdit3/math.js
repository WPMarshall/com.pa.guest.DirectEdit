
/* ==================== Math functions necessary for various stuff ==================== */

dEdit.radToDeg = function (rad) {
	try {
		return rad*(180/Math.PI);
	}
	catch(e) {
		return 0;
	}
};
dEdit.degToRad = function (deg) {
	try {
		return deg*(Math.PI/180);
	}
	catch(e) {
		return 0;
	}
};
dEdit.innerProduct = function(a,b) {
	if(a.length===b.length) {
		var s = 0;
		for(var i = 0; i < a.length; i++) {
			s += a[i]*b[i];
		}
		return s;
	}
};
dEdit.outerProduct = function(a,b) {
	// Preallocate (maybe useful?)
	var M = Array(a.length);
	for(var i = 0; i < a.length; i++) {
		M[i] = Array(b.length);
	}

	for(var i = 0; i < a.length; i++) {
		for(var j = 0; j < b.length; j++) {
			M[i][j] = a[i]*b[j];
		}
	}

	return M;
};
dEdit.columnize = function(v) {
	var A = new Array(v.length);
	for(var i = 0; i < v.length; i++) {
		A[i] = [v[i]];
	}
	return A;
};
dEdit.flatten2D = function(A) {
	
	var v = _.cloneDeep(A);
	
	if(A[0].length === 1) {
		for(var i = 0; i < A.length; i++) {
			v[i] = A[i][0];
		}
	}
	if(A.length === 1) {
		v = v[0];
	}
	
	return v;
};
dEdit.matMult = function(A,B) {
	var rowsA = A.length;
	var colsA = A[0].length;
	var rowsB = B.length;
	var colsB = B[0].length;
	if(colsA === rowsB) {
		// Preallocate
		var M = new Array(rowsA);
		for(var i = 0; i < rowsA; i++) {
			M[i] = new Array(colsB);
		}
		
		// Multiply
		for(var i = 0; i < rowsA; i++) {
			for(var j = 0; j < colsB; j++) {
				M[i][j] = 0;
				for(var k = 0; k < colsA; k++) {
					M[i][j] += A[i][k] * B[k][j];
				}
			}
		}
		
		return M;
	}
};
dEdit.vMult = function(v,d) {
	var y = new Array(v.length);
	for(var i = 0; i < v.length; i++) {
		y[i] = v[i] * d;
	}
	return y;
};
dEdit.vAdd = function(a,b) {
	if(a.length===b.length) {
		var c = new Array(a.length);
		for(var i = 0; i < a.length; i++) {
			c[i] = a[i] + b[i];
		}
		return c;
	}
};
dEdit.normalize = function(v) {
	var r = Math.sqrt(dEdit.innerProduct(v,v));
	return dEdit.vMult(v,1/r);
};

dEdit.crossProduct = function(a, b) {
	return [
		a[1]*b[2] - a[2]*b[1],
		a[2]*b[0] - a[0]*b[2],
		a[0]*b[1] - a[1]*b[0]
	];
};

// Reflect vector v through the plane with given normal (passing through origin)
dEdit.reflectVector = function(v, normal) {
	var d = dEdit.innerProduct(v, normal) / dEdit.innerProduct(normal, normal);
	return dEdit.vAdd(v, dEdit.vMult(normal, -2 * d));
};

// Compute the 3x3 rotation matrix that maps [0,0,1] to the unit vector n.
// This matches the engine's Quatf::fromVecToVec(Z, position) used in CsgBrushPreview::updateTransform.
dEdit.frameFromZToDir = function(n) {
	// Handle the case where n is already Z (north pole)
	var r_xy = Math.sqrt(n[0]*n[0] + n[1]*n[1]);
	if (r_xy < 1e-8) {
		if (n[2] > 0) {
			// n ≈ +Z, rotation is identity
			return [[1,0,0],[0,1,0],[0,0,1]];
		} else {
			// n ≈ -Z, match engine fallback: 180° rotation about Y
			return [[-1,0,0],[0,1,0],[0,0,-1]];
		}
	}

	// Rodrigues rotation formula: axis = normalize(cross(Z, n)), angle = acos(nz)
	// axis = [-ny/r_xy, nx/r_xy, 0]
	// Using sin(angle) = r_xy, cos(angle) = nz, 1-cos = 1-nz
	// Simplified with (1-nz)/r_xy^2 = 1/(1+nz) since r_xy^2 = 1-nz^2 = (1-nz)(1+nz)
	var f = 1.0 / (1.0 + n[2]); // = (1 - cos) / sin^2
	var nx = n[0], ny = n[1], nz = n[2];

	return [
		[1 - nx*nx*f,    -nx*ny*f,   nx],
		[  -nx*ny*f,   1 - ny*ny*f,  ny],
		[  -nx,           -ny,        nz]
	];
};

// Multiply a 3x3 matrix M by a 3-vector v
dEdit.matVecMult3 = function(M, v) {
	return [
		M[0][0]*v[0] + M[0][1]*v[1] + M[0][2]*v[2],
		M[1][0]*v[0] + M[1][1]*v[1] + M[1][2]*v[2],
		M[2][0]*v[0] + M[2][1]*v[1] + M[2][2]*v[2]
	];
};

// Transpose a 3x3 matrix (inverse for rotation matrices)
dEdit.transpose3 = function(M) {
	return [
		[M[0][0], M[1][0], M[2][0]],
		[M[0][1], M[1][1], M[2][1]],
		[M[0][2], M[1][2], M[2][2]]
	];
};

/* ==================== 4x4 matrices (CSG brush transforms) ====================

	Row-major LOGICAL 4x4 matrices (M[row][col]) applied to column vectors, i.e.
	world = M * local. This is the engine's zu::Mat4x4 logical layout (it stores
	column-major internally but elem(row,col) / mul / transformPoint3x4 all behave
	as textbook column-vector math). zu::encode(Mat4x4f) writes the first three
	rows, row-major, as a 12-entry array with the translation at indices 3/7/11 --
	which is what a brush's "transform" field holds.
*/

dEdit.identityMatrix4 = function() {
	return [[1,0,0,0],[0,1,0,0],[0,0,1,0],[0,0,0,1]];
};

dEdit.cloneMat4 = function(M) {
	return [M[0].slice(), M[1].slice(), M[2].slice(), M[3].slice()];
};

dEdit.mat4FromMat3 = function(R) {
	return [
		[R[0][0], R[0][1], R[0][2], 0],
		[R[1][0], R[1][1], R[1][2], 0],
		[R[2][0], R[2][1], R[2][2], 0],
		[0, 0, 0, 1]
	];
};

dEdit.matMul4 = function(A, B) {
	var M = [[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0]];
	for(var i = 0; i < 4; i++) {
		for(var j = 0; j < 4; j++) {
			M[i][j] = A[i][0]*B[0][j] + A[i][1]*B[1][j] + A[i][2]*B[2][j] + A[i][3]*B[3][j];
		}
	}
	return M;
};

dEdit.scaleMatrix4 = function(s) {
	return [[s[0],0,0,0],[0,s[1],0,0],[0,0,s[2],0],[0,0,0,1]];
};

dEdit.translationMatrix4 = function(t) {
	return [[1,0,0,t[0]],[0,1,0,t[1]],[0,0,1,t[2]],[0,0,0,1]];
};

// Mat4x4::rotation(Z, angle): the textbook CCW rotation about +Z.
dEdit.rotationZMatrix4 = function(angle) {
	var c = Math.cos(angle), s = Math.sin(angle);
	return [[c,-s,0,0],[s,c,0,0],[0,0,1,0],[0,0,0,1]];
};

// Upper-left 3x3 of a 4x4.
dEdit.mat4Linear = function(M) {
	return [
		[M[0][0], M[0][1], M[0][2]],
		[M[1][0], M[1][1], M[1][2]],
		[M[2][0], M[2][1], M[2][2]]
	];
};

// zu::encode(Mat4x4f) for an affine matrix: 12 numbers, rows 0..2, row-major.
dEdit.encodeMat4 = function(M) {
	return [
		M[0][0], M[0][1], M[0][2], M[0][3],
		M[1][0], M[1][1], M[1][2], M[1][3],
		M[2][0], M[2][1], M[2][2], M[2][3]
	];
};

/* ==================== CSG brush placement model ====================

	A brush is stored as lead COMPONENTS (position, rotation, scale, height) plus a
	twin_slot. CsgBrushPreview::updateTransform builds, for slot 0:

		T = Q(Z -> position) * Translate(0,0,height) * Rot_z(rotation) * Scale(scale)

	and for slot k, G_k * T with G_k the planet's CSG symmetry element (twins hold
	their LEAD's components; the slot supplies the transform). Brush::parse bakes the
	serialized "transform" verbatim, so the mod computes it here on every write --
	the engine never recomputes it outside CSG edit mode.

	There is no "mirrored" flag any more: whether a brush's triangles are inside out
	is read off the sign of the transform's determinant (Csg::updateGeometry), so an
	improper placement is expressed by an improper G_k or by a negative scale.
*/

// Slot-0 transform of a brush from its components. `pos` need not be normalised.
dEdit.brushLocalTransform = function(position, rotation, scale, height) {
	var n = dEdit.normalize(position);
	var T = dEdit.scaleMatrix4(scale);
	T = dEdit.matMul4(dEdit.rotationZMatrix4(rotation), T);
	T = dEdit.matMul4(dEdit.translationMatrix4([0, 0, height]), T);
	T = dEdit.matMul4(dEdit.mat4FromMat3(dEdit.frameFromZToDir(n)), T);
	return T;
};

// Full transform for the given slot under the given op (the engine's csgSymmetryOp).
dEdit.brushTransform = function(position, rotation, scale, height, slot, op) {
	var T = dEdit.brushLocalTransform(position, rotation, scale, height);
	if(slot && op) {
		T = op.applyXform(slot, T);
	}
	return T;
};

/* Re-parameterise a brush after applying a world isometry G (3x3 orthogonal, proper
   or improper) to its whole placement, keeping the same local frame model:

       G * Q(p) * Tr(h) * Rz(r) * S  ==  Q(Gp) * Tr(h) * Rz(r') * S'

   Q(Gp)^T * G * Q(p) fixes Z, so it is Rz(a) * D with D = diag(d,1,1), d = sign(det G).
   D commutes with Tr(h), and D * Rz(r) = Rz(d*r) * D, giving r' = a + d*r and
   S' = (d*sx, sy, sz): an improper G lands as a local mirror through the brush's
   YZ plane, i.e. a negated x scale, which the engine renders/bakes correctly. */
dEdit.transformBrushBy = function(brushSpec, G) {
	var cl = _.cloneDeep(brushSpec);
	var p = cl.position;
	var pNew = dEdit.matVecMult3(G, p);

	var M = dEdit.matMul3(dEdit.transpose3(dEdit.frameFromZToDir(dEdit.normalize(pNew))),
	                      dEdit.matMul3(G, dEdit.frameFromZToDir(dEdit.normalize(p))));
	var d = dEdit.determinant3(M) < 0 ? -1 : 1;
	// M * diag(d,1,1) is a pure Z rotation; read its angle off the first column.
	var a = Math.atan2(d * M[1][0], d * M[0][0]);

	cl.position = pNew;
	cl.rotation = a + d * (Number(cl.rotation) || 0);
	if(d < 0) {
		cl.scale = [-cl.scale[0], cl.scale[1], cl.scale[2]];
	}
	return cl;
};

/* ==================== 3x3 matrix builders (symmetry) ====================

	Row-major 3x3 matrices, applied to column vectors as M*v via matVecMult3.
	These build the standard (textbook) active-rotation / reflection matrices,
	which reproduce the engine's zu::Mat3x3::rotation(...).transformPoint(v)
	result exactly (verified: the engine stores the transpose but transformPoint
	multiplies as a row-vector, so the net effect equals textbook M*v).
*/

// Standard active rotation of `angle` radians about `axis` (Rodrigues), row-major.
dEdit.rotationMatrix3 = function(axis, angle) {
	var u = dEdit.normalize(axis);
	var x = u[0], y = u[1], z = u[2];
	var c = Math.cos(angle), s = Math.sin(angle), t = 1 - c;
	return [
		[t*x*x + c,     t*x*y - s*z,   t*x*z + s*y],
		[t*x*y + s*z,   t*y*y + c,     t*y*z - s*x],
		[t*x*z - s*y,   t*y*z + s*x,   t*z*z + c  ]
	];
};

// Householder reflection across the plane through the origin with the given normal:
// R = I - 2 n n^T. Symmetric.
dEdit.reflectionMatrix3 = function(normal) {
	var n = dEdit.normalize(normal);
	var x = n[0], y = n[1], z = n[2];
	return [
		[1 - 2*x*x,    -2*x*y,       -2*x*z   ],
		[  -2*x*y,   1 - 2*y*y,      -2*y*z   ],
		[  -2*x*z,     -2*y*z,     1 - 2*z*z  ]
	];
};

// Diagonal 3x3 with all entries d (d=-1 gives point inversion -I).
dEdit.diagMatrix3 = function(d) {
	return [[d,0,0],[0,d,0],[0,0,d]];
};

dEdit.identityMatrix3 = function() {
	return [[1,0,0],[0,1,0],[0,0,1]];
};

// 3x3 * 3x3 (row-major). Result applied to a column vector = A*(B*v).
dEdit.matMul3 = function(A, B) {
	var M = [[0,0,0],[0,0,0],[0,0,0]];
	for(var i = 0; i < 3; i++) {
		for(var j = 0; j < 3; j++) {
			M[i][j] = A[i][0]*B[0][j] + A[i][1]*B[1][j] + A[i][2]*B[2][j];
		}
	}
	return M;
};

// Determinant of a 3x3 (sign selects proper vs improper).
dEdit.determinant3 = function(M) {
	return M[0][0]*(M[1][1]*M[2][2] - M[1][2]*M[2][1])
	     - M[0][1]*(M[1][0]*M[2][2] - M[1][2]*M[2][0])
	     + M[0][2]*(M[1][0]*M[2][1] - M[1][1]*M[2][0]);
};

/* ==================== Quaternion helpers (units) ====================

	Unit "orient" is a full world-space quaternion stored as [x, y, z, w]
	(vector part first, scalar last), matching zu::parseQuatf. The engine's
	convention (see zu::Quat and system_editor_planet.cpp) is:

		transformZAxis() -> world "up"      (away from planet center)
		transformYAxis() -> world "forward"
		transformXAxis() -> world "right"

	These helpers replicate zu::Quat exactly so unit transforms match the
	stock system editor's own symmetry math.
*/

// q = [x, y, z, w]. Returns the world-space local +Z axis (up). Mirrors zu::Quat::transformZAxis.
dEdit.quatZAxis = function(q) {
	var x = q[0], y = q[1], z = q[2], w = q[3];
	var tx = 2*x, ty = 2*y;
	var twx = tx*w, twy = ty*w;
	var txx = tx*x, txz = tx*z, tyy = ty*y, tyz = ty*z;
	return [txz+twy, tyz-twx, 1 - (txx+tyy)];
};

// q = [x, y, z, w]. Returns the world-space local +Y axis (forward). Mirrors zu::Quat::transformYAxis.
dEdit.quatYAxis = function(q) {
	var x = q[0], y = q[1], z = q[2], w = q[3];
	var tx = 2*x, tz = 2*z;
	var twx = tx*w, twz = tz*w;
	var txx = tx*x, txy = tx*y, tyz = tz*y, tzz = tz*z;
	return [txy-twz, 1 - (txx+tzz), tyz+twx];
};

// Quaternion product, Hamilton convention. (p*q) applies q first, then p.
// Mirrors zu::operator*(Quat, Quat).
dEdit.quatMul = function(p, q) {
	var pv = [p[0],p[1],p[2]], ps = p[3];
	var qv = [q[0],q[1],q[2]], qs = q[3];
	var v = dEdit.vAdd(dEdit.vAdd(dEdit.vMult(qv, ps), dEdit.vMult(pv, qs)), dEdit.crossProduct(pv, qv));
	var s = ps*qs - dEdit.innerProduct(pv, qv);
	return [v[0], v[1], v[2], s];
};

dEdit.quatNormalize = function(q) {
	var m = Math.sqrt(q[0]*q[0] + q[1]*q[1] + q[2]*q[2] + q[3]*q[3]);
	if(m < 1e-12) {
		return [0, 0, 0, 1];
	}
	return [q[0]/m, q[1]/m, q[2]/m, q[3]/m];
};

// Quaternion from axis + angle (radians). Mirrors zu::Quat::fromAxisAngle.
dEdit.quatFromAxisAngle = function(axis, angle) {
	var half = angle * 0.5;
	if(Math.abs(half) < 1e-5) {
		return [0, 0, 0, 1];
	}
	var n = dEdit.normalize(axis);
	var sh = Math.sin(half);
	return [n[0]*sh, n[1]*sh, n[2]*sh, Math.cos(half)];
};

// Convert a 3x3 rotation matrix (row-major M[r][c]) to a quaternion [x,y,z,w].
// Mirrors zu::Quat::Quat(Mat3x3) (elem(r,c) == M[r][c]).
dEdit.matToQuat = function(M) {
	var trace = M[0][0] + M[1][1] + M[2][2];
	var x, y, z, w;
	if(trace > 0) {
		w = 0.5 * Math.sqrt(trace + 1.0);
		var inv = 0.25 / w;
		x = (M[2][1] - M[1][2]) * inv;
		y = (M[0][2] - M[2][0]) * inv;
		z = (M[1][0] - M[0][1]) * inv;
	}
	else if(M[0][0] > M[1][1] && M[0][0] > M[2][2]) {
		var s0 = 2.0 * Math.sqrt(1.0 + M[0][0] - M[1][1] - M[2][2]);
		var i0 = 1.0 / s0;
		x = 0.25 * s0;
		w = (M[2][1] - M[1][2]) * i0;
		y = (M[0][1] + M[1][0]) * i0;
		z = (M[0][2] + M[2][0]) * i0;
	}
	else if(M[1][1] > M[2][2]) {
		var s1 = 2.0 * Math.sqrt(1.0 + M[1][1] - M[0][0] - M[2][2]);
		var i1 = 1.0 / s1;
		y = 0.25 * s1;
		w = (M[0][2] - M[2][0]) * i1;
		x = (M[0][1] + M[1][0]) * i1;
		z = (M[1][2] + M[2][1]) * i1;
	}
	else {
		var s2 = 2.0 * Math.sqrt(1.0 + M[2][2] - M[0][0] - M[1][1]);
		var i2 = 1.0 / s2;
		z = 0.25 * s2;
		w = (M[1][0] - M[0][1]) * i2;
		x = (M[0][2] + M[2][0]) * i2;
		y = (M[1][2] + M[2][1]) * i2;
	}
	return [x, y, z, w];
};

// Quaternion from an orthonormal basis (columns right/forward/up). Mirrors zu::Quat::fromAxis.
dEdit.quatFromAxis = function(right, forward, up) {
	var M = [
		[right[0], forward[0], up[0]],
		[right[1], forward[1], up[1]],
		[right[2], forward[2], up[2]]
	];
	return dEdit.matToQuat(M);
};

// Rebuild a proper unit-orientation quaternion from desired up/forward directions,
// re-orthogonalizing (right = forward x up). Mirrors the tail of the engine's
// mirrorOrientationAcrossPlane so reflected/inverted units keep a valid frame.
dEdit.buildUnitOrient = function(up, forward, fallbackUp) {
	if(dEdit.innerProduct(up, up) <= 1e-6) {
		up = fallbackUp;
	}
	up = dEdit.normalize(up);

	forward = dEdit.vAdd(forward, dEdit.vMult(up, -dEdit.innerProduct(forward, up)));
	if(dEdit.innerProduct(forward, forward) <= 1e-6) {
		forward = dEdit.crossProduct([1,0,0], up);
		if(dEdit.innerProduct(forward, forward) <= 1e-6) {
			forward = dEdit.crossProduct([0,1,0], up);
		}
	}
	forward = dEdit.normalize(forward);

	var right = dEdit.crossProduct(forward, up);
	if(dEdit.innerProduct(right, right) <= 1e-6) {
		// Degenerate: fall back to a frame whose up matches (Z -> up)
		return dEdit.quatNormalize(dEdit.matToQuat(dEdit.frameFromZToDir(dEdit.normalize(up))));
	}
	right = dEdit.normalize(right);
	forward = dEdit.normalize(dEdit.crossProduct(up, right));

	return dEdit.quatNormalize(dEdit.quatFromAxis(right, forward, up));
};

console.log("[DirectEdit] Vector math loaded");