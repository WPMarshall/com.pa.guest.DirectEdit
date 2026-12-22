
/* ==================== Symmetry twin generators (per object category) ====================

	Each function takes (writableLead, op, ctx) where op is the planet's dEdit.SymmetryOp
	(geometry, ungated) and returns an array of writable twin objects for the other
	slots of the lead's orbit. The lead object MAY be mutated (to link it into a twin
	group); SelectionManager.expandWithSymmetry re-wraps it afterwards.

	ctx: { planet: currentSpec.planet observables, nextTwinId(field): fresh group id }.

	Two conventions, matching the engine:

	  FLAT twins (metal, energy, landing zones, height adjustments): each copy stores
	  its own real position; nothing links the copies. Copies that coincide (objects
	  on a fixed set: pole, mirror plane, rotation axis) are skipped. Height
	  adjustments additionally turn the planet's symmetricalHeightAdjustments switch
	  OFF, since with it on the engine applies every stored entry at every image
	  itself and explicit twins would double up.

	  GROUP twins (CSG brushes, units): the engine's {twinId/twin_id + twin_slot}
	  groups, which the stock editor recognises (moves/deletes the whole group,
	  re-derives it on a symmetry change).
	    - Brushes: all members share the LEAD's components; the slot supplies the
	      transform (G_k * T). No de-duplication, like addCsgPreview. Needs the CSG
	      scope on, or the engine collapses every slot onto the lead -- it is turned on.
	    - Units: each member stores its real pos/orient (EditorUnitLayer::add):
	      pos = G_k p, orient re-derived (proper=rotate, improper=mirror-flip), army
	      permuted cyclically for player slots, hp_fraction copied, coincident images
	      collapsed (imageClasses, eps 1.0 like kCoincidenceEps). Units follow the CSG
	      scope in the editor, so that is turned on too.
*/

model.dEdit.symmetryTwins = new function() {
	var self = this;

	function nearlySamePos(a, b, tol) {
		tol = (typeof tol === "number") ? tol : 1.0;
		return Math.abs(a[0]-b[0]) < tol && Math.abs(a[1]-b[1]) < tol && Math.abs(a[2]-b[2]) < tol;
	}

	function seenAlready(seen, p) {
		for(var i = 0; i < seen.length; i++) {
			if(nearlySamePos(seen[i], p)) return true;
		}
		return false;
	}

	function requireTerrainAndCsgScope(ctx) {
		if(!ctx || !ctx.planet) return;
		if(!ctx.planet.symmetricalTerrain()) ctx.planet.symmetricalTerrain(true);
		if(!ctx.planet.symmetricalCsg()) ctx.planet.symmetricalCsg(true);
	}

	// Metal spots: raw [x,y,z] vectors.
	self.metal = function(lead, op) {
		var out = [], seen = [lead.slice()];
		for(var k = 1; k < op.count(); k++) {
			var p = op.applyPos(k, lead);
			if(seenAlready(seen, p)) continue;
			seen.push(p);
			out.push(p);
		}
		return out;
	};

	// Energy spots: same raw [x,y,z] shape as metal.
	self.energy = function(lead, op) {
		return self.metal(lead, op);
	};

	// Landing zones: { location:[x,y,z], min, max }.
	self.spawn = function(lead, op) {
		var out = [], seen = [lead.location.slice()];
		for(var k = 1; k < op.count(); k++) {
			var p = op.applyPos(k, lead.location);
			if(seenAlready(seen, p)) continue;
			seen.push(p);
			var twin = _.cloneDeep(lead);
			twin.location = p;
			out.push(twin);
		}
		return out;
	};

	// Height adjustments: { pos:[x,y,z], radius, adjustment, normalizedAdjustment?, flatness? }.
	self.height = function(lead, op, ctx) {
		if(ctx && ctx.planet && ctx.planet.symmetricalHeightAdjustments()) {
			console.log("[DirectEdit3] Explicit height twins: turning symmetricalHeightAdjustments OFF (the engine would mirror the stored entries again).");
			ctx.planet.symmetricalHeightAdjustments(false);
		}
		var out = [], seen = [lead.pos.slice()];
		for(var k = 1; k < op.count(); k++) {
			var p = op.applyPos(k, lead.pos);
			if(seenAlready(seen, p)) continue;
			seen.push(p);
			var twin = _.cloneDeep(lead);
			twin.pos = p;
			out.push(twin);
		}
		return out;
	};

	// Units: { pos, orient:[x,y,z,w], army, unit_spec, hp_fraction?, twin_id?, twin_slot? }.
	self.unit = function(lead, op, ctx) {
		requireTerrainAndCsgScope(ctx);

		var leadSlot = Math.max(0, Math.floor(Number(lead.twin_slot) || 0));
		if(leadSlot >= op.count()) leadSlot = 0;
		var twinId = (Number(lead.twin_id) >= 1) ? Math.floor(Number(lead.twin_id)) : ctx.nextTwinId("twin_id");
		var occupied = ctx.occupiedSlots ? ctx.occupiedSlots("twin_id", twinId) : {};
		lead.twin_id = twinId;
		lead.twin_slot = leadSlot;

		// Distinct images are found from the slot-0 position of this group.
		var p0 = op.applyPosRel(leadSlot, 0, lead.pos);
		var classes = op.imageClasses(p0, 1.0);

		var out = [];
		for(var k = 0; k < op.count(); k++) {
			if(k === leadSlot || classes[k] !== k || occupied[k]) continue;
			// The lead's own class must not be duplicated either.
			if(classes[leadSlot] === k) continue;
			var twin = _.cloneDeep(lead);
			twin.pos = op.applyPosRel(leadSlot, k, lead.pos);
			twin.orient = op.applyOrientRel(leadSlot, k, lead.orient, dEdit.normalize(twin.pos));
			twin.army = op.permuteArmyRel(lead.army, leadSlot, k);
			twin.twin_id = twinId;
			twin.twin_slot = k;
			out.push(twin);
		}
		return out;
	};

	// CSG brushes: engine twin group -- clones of the lead's components at every other slot.
	self.brush = function(lead, op, ctx) {
		requireTerrainAndCsgScope(ctx);

		var leadSlot = Math.max(0, Math.floor(Number(lead.twin_slot) || 0));
		if(leadSlot >= op.count()) leadSlot = 0;
		var twinId = (Number(lead.twinId) >= 1) ? Math.floor(Number(lead.twinId)) : ctx.nextTwinId("twinId");
		var occupied = ctx.occupiedSlots ? ctx.occupiedSlots("twinId", twinId) : {};
		lead.twinId = twinId;
		lead.twin_slot = leadSlot;
		delete lead.mirrored;

		var out = [];
		for(var k = 0; k < op.count(); k++) {
			if(k === leadSlot || occupied[k]) continue;
			var twin = _.cloneDeep(lead);
			twin.twin_slot = k;
			twin.twinId = twinId;
			out.push(twin);
		}
		return out;
	};
};

console.log("[DirectEdit3] Symmetry twin generators loaded");
