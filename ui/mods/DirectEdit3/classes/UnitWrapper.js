
/* ==================== Unit wrapper class ==================== */

/*	Units live in planet.units (top level of the planet spec, alongside
	planetCSG / metal_spots / landing_zones). Like those, "units" is one of the
	editor/generated keys, so it is mirrored into source.units as well. Each
	unit looks like (EditorUnitLayer::encodeUnit):

		{
			pos: [x, y, z],
			orient: [x, y, z, w],		// world quaternion, Z=up / Y=fwd / X=right
			army: <int>,				// >= 0 player slot, -1 docile map army, -2 hostile map army
			unit_spec: "/pa/units/.../foo.json",
			hp_fraction: <number>,		// 1 full, (0,1) spawns damaged, [-1,0] spawns as wreckage
			twin_id: <int>,				// optional: symmetry twin group (>= 1)
			twin_slot: <int>			// optional: symmetry element this member represents
		}

	Twin members store their REAL position/orientation (unlike CSG brushes), so
	the group fields are pure editor linkage; the sim ignores them.

	As with brushes, anything not explicitly handled is preserved via the
	cloned original.
*/

dEdit.UnitWrapper = function(unit) {
	var self = this;
	self.original = unit;

	self.isSelected = ko.observable(false);

	if(typeof self.original.pos === "undefined") {
		self.pos = [
			ko.observable(0),
			ko.observable(0),
			ko.observable(0)
		];
	}
	else {
		self.pos = [
			ko.observable(self.original.pos[0]),
			ko.observable(self.original.pos[1]),
			ko.observable(self.original.pos[2])
		];
	}

	if(typeof self.original.orient === "undefined") {
		self.orient = [
			ko.observable(0),
			ko.observable(0),
			ko.observable(0),
			ko.observable(1)
		];
	}
	else {
		self.orient = [
			ko.observable(self.original.orient[0]),
			ko.observable(self.original.orient[1]),
			ko.observable(self.original.orient[2]),
			ko.observable(self.original.orient[3])
		];
	}

	self.army = ko.observable(typeof self.original.army === "undefined" ? 0 : self.original.army);
	self.unit_spec = ko.observable(typeof self.original.unit_spec === "undefined" ? "" : self.original.unit_spec);
	self.hp_fraction = ko.observable(typeof self.original.hp_fraction === "undefined" ? 1 : self.original.hp_fraction);

	var twinId = Number(self.original.twin_id);
	self.twin_id = ko.observable(twinId >= 1 ? Math.floor(twinId) : 0);
	var twinSlot = Number(self.original.twin_slot);
	self.twin_slot = ko.observable(twinSlot >= 0 ? Math.floor(twinSlot) : 0);

	self.armyText = ko.computed(function() {
		var a = Math.round(Number(self.army()));
		if(a === -1) return "docile";
		if(a === -2) return "hostile";
		return "" + a;
	});

	self.hpText = ko.computed(function() {
		var h = Number(self.hp_fraction());
		if(!(h < 1)) return "";
		if(h <= 0) return "wreck";
		return Math.round(h * 100) + "%";
	});

	self.getWritable = function() {
		var unit = _.cloneDeep(self.original);

		unit.pos = [
			self.pos[0]()*1,
			self.pos[1]()*1,
			self.pos[2]()*1
		];
		unit.orient = [
			self.orient[0]()*1,
			self.orient[1]()*1,
			self.orient[2]()*1,
			self.orient[3]()*1
		];
		// Engine rounding: negatives ceil, positives floor (-1.5 -> -1, 1.7 -> 1).
		var army = Number(self.army());
		if(!isFinite(army)) army = 0;
		unit.army = army < 0 ? Math.ceil(army) : Math.floor(army);
		unit.unit_spec = self.unit_spec();

		var hp = Number(self.hp_fraction());
		if(!isFinite(hp)) hp = 1;
		unit.hp_fraction = Math.max(-1, Math.min(1, hp));

		var tid = Math.floor(Number(self.twin_id()) || 0);
		if(tid >= 1) {
			unit.twin_id = tid;
			unit.twin_slot = Math.max(0, Math.floor(Number(self.twin_slot()) || 0));
		}
		else {
			delete unit.twin_id;
			delete unit.twin_slot;
		}

		return unit;
	};
};

// Unit members store their real placement, so a standalone copy just drops the linkage.
dEdit.UnitWrapper.unlinkTwin = function(unit) {
	delete unit.twin_id;
	delete unit.twin_slot;
	return unit;
};

console.log("[DirectEdit] Added class: UnitWrapper");
