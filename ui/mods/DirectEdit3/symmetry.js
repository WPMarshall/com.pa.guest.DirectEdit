/* ==================== SymmetryOp (JS port of libs/planet/symmetry.h / .cpp) ====================

	A planet symmetry is an ordered set of world-space isometries
	G_0 = I, G_1, ..., G_{n-1} that all fix the planet centre (3x3 linear maps).
	A "lead" object lives in slot 0; its twin in slot k is G_k applied to the lead.

	This is a faithful port of the engine's SymmetryOp so Direct Edit 3 generates
	twins that match exactly what the stock system editor / planet baker produce.

	Kinds (from symmetry.h):
		none              - identity only
		reflection (line) - reflect across the equatorial Z=0 plane   (improper, n=2)
		antipodal         - -I, point inversion through the centre     (improper, n=2)
		rotational        - rotate 2*pi*k/n about the pole (Z)          (proper,   n)
		dihedral          - n-fold pole rotation + Rot_x(pi) south ring (proper,   2n)
		dihedral mirrored - n-fold pole rotation + reflect-Z south ring (improper south, 2n)

	The editor's "point axis" is Dihedral with fold 1 (buildGeometryOp in
	planetbuilder.cpp): a full turn is the identity, leaving only the half-turn
	about the X axis, (x, y, z) -> (x, -y, -z). The old per-map "symmetryAxis"
	(x or y) no longer exists in the engine; the axis is always X.

	The geometry string used in the .pas (planet.symmetryGeometry) maps as:
		"line" -> reflection, "antipodal", "point axis" -> dihedral(1),
		"rotational", "dihedral", "dihedral mirrored", "none".
*/

dEdit.SymmetryOp = function(geometry, fold) {
	var self = this;

	// Normalise the geometry string into a kind token + fold, like buildGeometryOp.
	function normGeom(g) {
		g = ("" + (g || "none")).toLowerCase().trim();
		if(g === "line" || g === "terrain" || g === "terrain and csg" || g === "reflection") return "reflection";
		if(g === "point axis" || g === "pointaxis" || g === "point") return "pointaxis";
		if(g === "dihedral mirrored" || g === "dihedralmirrored" || g === "dihedral m") return "dihedralmirrored";
		if(g === "antipodal" || g === "rotational" || g === "dihedral" || g === "none") return g;
		return "none";
	}

	var geom = normGeom(geometry);
	self.geometry = geom;

	var f = Math.floor(Number(fold));
	if(!(f >= 1)) f = 2;

	// Engine kinds. "point axis" is dihedral with fold 1; the folded kinds clamp
	// their fold to >= 2 (buildGeometryOp).
	if(geom === "pointaxis") {
		self.kind = "dihedral";
		self.foldValue = 1;
	}
	else {
		self.kind = geom;
		self.foldValue = (geom === "rotational" || geom === "dihedral" || geom === "dihedralmirrored") ? Math.max(2, f) : f;
	}

	// Number of members in a full orbit (1 == no symmetry / lead only). SymmetryOp::count.
	self.count = function() {
		switch(self.kind) {
		case "reflection":
		case "antipodal":        return 2;
		case "rotational":       return self.foldValue < 1 ? 1 : self.foldValue;
		case "dihedral":
		case "dihedralmirrored": return 2 * (self.foldValue < 1 ? 1 : self.foldValue);
		default:                 return 1; // none
		}
	};

	self.active = function() {
		return self.count() > 1;
	};

	// Exact half-turn about X: 2aa^T - I = diag(1,-1,-1) (engine halfTurnMatrix, trig-free).
	function halfTurnX() {
		return [[1,0,0],[0,-1,0],[0,0,-1]];
	}

	// Rotation about +Z with the axis row/column pinned exactly (engine rotationZ).
	function rotationZ(angle) {
		var c = Math.cos(angle), s = Math.sin(angle);
		return [[c,-s,0],[s,c,0],[0,0,1]];
	}

	// G_k as a 3x3 linear map (row-major, applied as M*v via matVecMult3). Slot 0 == identity.
	self.element = function(k) {
		if(k === 0 || self.kind === "none") {
			return dEdit.identityMatrix3();
		}
		switch(self.kind) {
		case "reflection":
			return dEdit.reflectionMatrix3([0,0,1]); // diag(1,1,-1)
		case "antipodal":
			return dEdit.diagMatrix3(-1); // -I
		case "rotational": {
			var n = self.count();
			return rotationZ(2 * Math.PI * (k % n) / n);
		}
		case "dihedral":
		case "dihedralmirrored": {
			var half = self.count() / 2; // rotational fold; total members = 2*half
			var rot = rotationZ(2 * Math.PI * (k % half) / half);
			if(k < half) {
				return rot; // north ring: pure pole rotation
			}
			// south ring: F * Rot_z
			var F = (self.kind === "dihedral")
				? halfTurnX()                        // proper (d<->p)
				: dEdit.reflectionMatrix3([0,0,1]);  // improper (d<->b)
			return dEdit.matMul3(F, rot);
		}
		default:
			return dEdit.identityMatrix3();
		}
	};

	// det(G_k) > 0. Improper ops (reflection, antipodal, dihedral-mirrored south) flip handedness.
	self.isProper = function(k) {
		if(k === 0 || self.kind === "none") return true;
		return dEdit.determinant3(self.element(k)) > 0;
	};

	// G_k * p  (position). Length preserved because G_k is an isometry.
	self.applyPos = function(k, p) {
		if(k === 0 || self.kind === "none") return p.slice();
		return dEdit.matVecMult3(self.element(k), p);
	};

	// G_k * d  (a direction, e.g. a spot normal). Caller renormalises if needed.
	self.applyDir = function(k, d) {
		if(k === 0 || self.kind === "none") return d.slice();
		return dEdit.matVecMult3(self.element(k), d);
	};

	// Transform a UNIT's world orientation quaternion [x,y,z,w] (Z=up / Y=fwd / X=right).
	// Reconstructs an orthonormal frame from the transformed axes: correct for both
	// proper (reproduces quat(G_k)*q) and improper (forced right-handed "mirror flip") G_k.
	// Mirrors SymmetryOp::applyOrientMat.
	self.applyOrientMat = function(g, q, fallbackUp) {
		var up = dEdit.matVecMult3(g, dEdit.quatZAxis(q));
		var forward = dEdit.matVecMult3(g, dEdit.quatYAxis(q));
		return dEdit.buildUnitOrient(up, forward, fallbackUp);
	};

	self.applyOrient = function(k, q, fallbackUp) {
		if(k === 0 || self.kind === "none") return q.slice();
		return self.applyOrientMat(self.element(k), q, fallbackUp);
	};

	// G_to * G_from^-1 (elements are orthogonal, so the inverse is the transpose).
	// Carries slot `from`'s copy directly onto slot `to`'s. SymmetryOp::relativeElement.
	self.relativeElement = function(from, to) {
		return dEdit.matMul3(self.element(to), dEdit.transpose3(self.element(from)));
	};

	self.applyPosRel = function(from, to, p) {
		if(from === to || self.kind === "none") return p.slice();
		return dEdit.matVecMult3(self.relativeElement(from, to), p);
	};

	self.applyOrientRel = function(from, to, q, fallbackUp) {
		if(from === to || self.kind === "none") return q.slice();
		return self.applyOrientMat(self.relativeElement(from, to), q, fallbackUp);
	};

	// CSG brush 4x4 (row-major logical, column-vector convention): G_k with no
	// translation, applied on the left. SymmetryOp::applyXform.
	self.applyXform = function(k, m4) {
		if(k === 0 || self.kind === "none") return dEdit.cloneMat4(m4);
		return dEdit.matMul4(dEdit.mat4FromMat3(self.element(k)), m4);
	};

	// Groups the slots by where they land: result[k] is the lowest slot whose copy of
	// `pos` shares a place with slot k's, so result[k] === k marks the one slot of each
	// group that should actually place an object. SymmetryOp::imageClasses.
	self.imageClasses = function(pos, eps) {
		var n = self.count();
		var classes = new Array(n);
		var images = new Array(n);
		var epsSq = eps * eps;
		for(var k = 0; k < n; k++) {
			images[k] = self.applyPos(k, pos);
			classes[k] = k;
			for(var rep = 0; rep < k; rep++) {
				if(classes[rep] === rep) {
					var d = dEdit.vAdd(images[k], dEdit.vMult(images[rep], -1));
					if(dEdit.innerProduct(d, d) <= epsSq) {
						classes[k] = rep;
						break;
					}
				}
			}
		}
		return classes;
	};

	// Permute a player army from slot `from` to slot `to`. Player armies (0..count-1)
	// shift cyclically; docile (-1) / hostile (-2) / out-of-range stay put.
	// Mirrors EditorUnitLayer::permuteArmy(army, from, to, count).
	self.permuteArmyRel = function(army, from, to) {
		var count = self.count();
		army = Math.round(Number(army));
		if(count < 2 || !(army >= 0) || army >= count) return army;
		var r = (army + (to - from)) % count;
		if(r < 0) r += count;
		return r;
	};

	self.permuteArmy = function(army, k) {
		return self.permuteArmyRel(army, 0, k);
	};
};

// The planet's geometry op, ungated (PlanetBP::planetSymmetryOp). Twin generation is
// an explicit user action, so it uses the geometry regardless of the scope switches;
// inactive when the geometry is "none".
// Wrapper computeds run while planet.js is still constructing currentSpec, so tolerate
// its absence (the placeholder wrappers SelectionManager builds never need a real op).
dEdit.currentPlanetFields = function() {
	var spec = model.dEdit && model.dEdit.currentSpec;
	return spec && spec.planet ? spec.planet : null;
};

dEdit.planetSymmetryOp = function() {
	var p = dEdit.currentPlanetFields();
	if(!p) return new dEdit.SymmetryOp("none", 2);
	return new dEdit.SymmetryOp(p.symmetryGeometry(), p.symmetryFold());
};

// Back-compat name.
dEdit.currentSymmetryOp = dEdit.planetSymmetryOp;

// The op the engine actually applies to CSG twin slots (PlanetBP::csgSymmetryOp):
// the geometry when "CSG" is in scope, else none. Brush transforms are computed
// with THIS op so the mod's output matches CsgBrushPreview::updateTransform exactly
// (a twin_slot on a planet with CSG scope off collapses onto its lead, as in the editor).
dEdit.csgSymmetryOp = function() {
	var p = dEdit.currentPlanetFields();
	if(!p || !p.symmetricalCsg()) return new dEdit.SymmetryOp("none", 2);
	return dEdit.planetSymmetryOp();
};

console.log("[DirectEdit3] SymmetryOp loaded");
