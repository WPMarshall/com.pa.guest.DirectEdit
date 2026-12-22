
/* ==================== Brush wrapper class ==================== */

/*	A brush in planetCSG / source.brushes:

		{
			spec, proj, op,
			position: [x,y,z],		// LEAD components (see math.js "CSG brush placement model")
			rotation: <rad>,		// spin about the brush's local Z
			scale: [x,y,z],			// a negative x scale mirrors the brush in place
			height: <number>,		// radial offset; the engine keeps |position| == height
			transform: [12 numbers],// baked 3x4, RECOMPUTED here on every write
			twinId: <int>,			// 0 = not in a symmetry group
			twin_slot: <int>,		// 0 = lead; k = G_k applied to the lead's components
			weight, weightHard, weightScale, flooded,
			pathable, mergeable, no_features
		}

	Old maps carry a boolean "mirrored" instead of twin_slot; the engine reads it as
	twin_slot 1 (Brush::parse / CsgBrushPreview::parse), and so does this wrapper.
	"mirrored" itself is no longer written -- winding is derived from the transform.

	Anything not explicitly handled is preserved via the cloned original.
*/

dEdit.BrushWrapper = function(brush) {
	var self = this;
	self.original = brush;

	// display stuff
	self.isSelected = ko.observable(false);

	// weight doesn't matter
	self.spec = ko.observable(self.original.spec);
	self.proj = ko.observable(self.original.proj);
	self.op = ko.observable(self.original.op);
	self.rotation = ko.observable(typeof self.original.rotation === "undefined" ? 0 : self.original.rotation);

	if(typeof self.original.scale === "undefined") {
		self.scale = [
			ko.observable(1),
			ko.observable(1),
			ko.observable(1)
		];
	}
	else {
		self.scale = [
			ko.observable(self.original.scale[0]),
			ko.observable(self.original.scale[1]),
			ko.observable(self.original.scale[2])
		];
	}

	if(typeof self.original.position === "undefined") {
		self.position = [
			ko.observable(0),
			ko.observable(0),
			ko.observable(0)
		];
	}
	else {
		self.position = [
			ko.observable(self.original.position[0]),
			ko.observable(self.original.position[1]),
			ko.observable(self.original.position[2])
		];
	}

	// Engine default: height = |position| when absent.
	self.height = ko.observable(typeof self.original.height === "undefined"
		? Math.sqrt(dEdit.innerProduct(
			[self.position[0](), self.position[1](), self.position[2]()],
			[self.position[0](), self.position[1](), self.position[2]()]))
		: self.original.height);

	// weightHard doesn't matter
	// weightScale doesn't matter

	// Twin group linkage, engine convention (see header comment).
	var slot = 0;
	if(typeof self.original.twin_slot !== "undefined") {
		slot = Math.min(23, Math.max(0, Math.floor(Number(self.original.twin_slot) || 0)));
	}
	else if(self.original.mirrored) {
		slot = 1;
	}
	self.twin_slot = ko.observable(slot);
	self.twinId = ko.observable(typeof self.original.twinId === "undefined" ? 0 : (Number(self.original.twinId) || 0));

	// flooded is set automatically on load
	self.pathable = ko.observable(self.original.pathable);
	self.mergeable = ko.observable(self.original.mergeable);
	self.no_features = ko.observable(self.original.no_features);

	self.isTwin = ko.computed(function() {
		return (Number(self.twin_slot()) || 0) !== 0;
	});

	// The transform the engine will bake: components + slot under the planet's CSG op.
	self.computeTransform = function() {
		var op = dEdit.csgSymmetryOp();
		return dEdit.brushTransform(
			[self.position[0]()*1, self.position[1]()*1, self.position[2]()*1],
			self.rotation()*1,
			[self.scale[0]()*1, self.scale[1]()*1, self.scale[2]()*1],
			self.height()*1,
			Number(self.twin_slot()) || 0,
			op);
	};

	// True when the baked geometry is a mirror image (Csg::reversesWinding): the
	// improper part of G_k and/or a negative scale.
	self.reversesWinding = ko.computed(function() {
		var op = dEdit.csgSymmetryOp();
		var proper = op.isProper(Number(self.twin_slot()) || 0);
		var s = self.scale[0]()*1 * self.scale[1]()*1 * self.scale[2]()*1;
		return proper ? (s < 0) : (s > 0);
	});

	// World-space position of THIS member (the lead's for slot 0).
	self.worldPosition = ko.computed(function() {
		var op = dEdit.csgSymmetryOp();
		return op.applyPos(Number(self.twin_slot()) || 0,
			[self.position[0]()*1, self.position[1]()*1, self.position[2]()*1]);
	});

	this.getWritable = function() {
		var brushSpec = _.cloneDeep(self.original);

		brushSpec.spec = self.spec();
		brushSpec.proj = self.proj();

		brushSpec.op = self.op();
		brushSpec.rotation = self.rotation()*1;
		brushSpec.scale = [self.scale[0]()*1, self.scale[1]()*1, self.scale[2]()*1];
		brushSpec.height = self.height()*1;
		brushSpec.position = [self.position[0]()*1, self.position[1]()*1, self.position[2]()*1];

		brushSpec.twin_slot = Number(self.twin_slot()) || 0;
		brushSpec.twinId = Number(self.twinId()) || 0;
		delete brushSpec.mirrored;

		brushSpec.transform = dEdit.encodeMat4(self.computeTransform());

		brushSpec.pathable = self.pathable();
		brushSpec.mergeable = self.mergeable();
		brushSpec.no_features = self.no_features();

		return brushSpec;
	};
};

// Standalone copy of a group member: a twin's world placement G_k * T(lead components)
// re-expressed as slot-0 components (an improper G_k becomes a negated x scale), with
// no group linkage. Used for clones and tool inputs (see SelectionManager).
dEdit.BrushWrapper.unlinkTwin = function(brushSpec) {
	var slot = Math.floor(Number(brushSpec.twin_slot) || 0);
	var out = brushSpec;
	if(slot !== 0) {
		var op = dEdit.csgSymmetryOp();
		out = dEdit.transformBrushBy(brushSpec, op.element(slot));
	}
	out.twin_slot = 0;
	out.twinId = 0;
	return out;
};

console.log("[DirectEdit] Added class: BrushWrapper");
