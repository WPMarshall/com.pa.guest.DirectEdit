
/* ==================== Miscellaneous UI stuff ==================== */

model.dEdit.opChar = function(str) {
	if		(str === "BO_Add") 		{return "+";}
	else if	(str === "BO_Subtract") {return "-";}
	else 							{return "?";}
};


model.dEdit.selectedPlanet = ko.observable({});

// Add list of planets
model.dEdit.listPlanets = ko.computed (function() {
		var planetsList = Array({});
		var planets = model.system().planets.slice();
		planetsList = planetsList.concat(planets);
		return planetsList;
	}
);

model.dEdit.canRead = ko.computed(function() {
	return(!$.isEmptyObject(model.dEdit.selectedPlanet()));
});



/* ==================== Persistent / static / global-esque variables ==================== */

model.dEdit.staticVars = {};

model.dEdit.staticVars.toolFields = {
	num_angle:		ko.observable(),
	num_add:		ko.observable(),
	num_mult:		ko.observable(),
	num_mean:		ko.observable(),
	num_sd:			ko.observable(),
	num_min:		ko.observable(),
	num_max:		ko.observable(),
	vec_direction:	[ko.observable(),ko.observable(),ko.observable()],
	vec_scaling:	[ko.observable(),ko.observable(),ko.observable()],
	vec_translate:	[ko.observable(),ko.observable(),ko.observable()]
};

model.dEdit.staticVars.getToolFieldValues = function() {
	var obj = {};
	var fields = model.dEdit.staticVars.toolFields;
	
	for (fKey in fields) {
		if ($.isArray(fields[fKey])) {
			obj[fKey] = [];
			for(var i = 0; i < fields[fKey].length; i++) {
				obj[fKey][i] = fields[fKey][i]()*1;
			}
		}
		else {
			obj[fKey] = fields[fKey]()*1;
		}
	}
	return obj;
};

/* ==================== User-friendly aliases for brush properties ==================== */

model.dEdit.staticVars.brushPropAliases = new function() {
	var self = this;
	var current = model.dEdit.currentSpec.brushList.selectionManager.current;

	// Local mirror: the engine has no "mirrored" flag any more (winding comes from the
	// transform's determinant), so flipping a brush in place is a negated x scale.
	self.orientationReversed = ko.computed({
		read: function() {
			return (current().scale[0]()*1) < 0;
		},
		write: function(value) {
			if(self.orientationReversed() !== !!value) {
				current().scale[0](-(current().scale[0]()*1));
			}
		}
	});

	// Spherical coordinate handling, on the LEAD components (a twin's own world
	// position is worldPosition on the wrapper).
	self.theta = ko.computed({
		read: function() {
			var x = current().position[0]()*1;
			var y = current().position[1]()*1;
			return(Math.atan2(x,y));
		}
	});

	// Latitude in degrees (-90 at south pole, +90 at north pole)
	self.latitude = ko.computed({
		read: function() {
			var x = current().position[0]()*1;
			var y = current().position[1]()*1;
			var z = current().position[2]()*1;
			var r_xy = Math.sqrt(x*x + y*y);
			return dEdit.radToDeg(Math.atan2(z, r_xy));
		}
	});

	// Longitude in degrees (-180 to +180)
	self.longitude = ko.computed({
		read: function() {
			return dEdit.radToDeg(self.theta());
		}
	});

	// Distance from planet center
	self.altitude = ko.computed({
		read: function() {
			var x = current().position[0]()*1;
			var y = current().position[1]()*1;
			var z = current().position[2]()*1;
			return Math.sqrt(x*x + y*y + z*z);
		}
	});

	// Rotation in degrees
	self.psi = ko.computed({
		read: function() {
			return dEdit.radToDeg(current().rotation()*1 + self.theta());
		},
		write: function(value) {
			current().rotation(dEdit.degToRad(value) - self.theta());
		}
	});

	// World position of the selected member, formatted.
	self.worldPositionText = ko.computed(function() {
		var p = current().worldPosition ? current().worldPosition() : [0,0,0];
		return p[0].toFixed(2) + ", " + p[1].toFixed(2) + ", " + p[2].toFixed(2);
	});
};

/* ==================== Axis preset helpers ==================== */

model.dEdit.setAxisPreset = function(x, y, z) {
	model.dEdit.staticVars.toolFields.vec_direction[0](x);
	model.dEdit.staticVars.toolFields.vec_direction[1](y);
	model.dEdit.staticVars.toolFields.vec_direction[2](z);
};

/* ==================== Symmetry UI model ====================

	Mirrors the stock system editor's model:
	  - "Geometry" = HOW things mirror (none/line/antipodal/point axis/rotational/
	    dihedral/dihedral mirrored) -> planet.symmetryGeometry; "none" is the master
	    off switch. The real geometry is kept while the dropdown reads "none"
	    (so toggling symmetry off and on does not reset the map to line).
	  - Independent scope switches = WHAT mirrors: terrain, height adjustments, CSG
	    (+ units), features, metal (+ energy), start spots. The editor's dependency
	    chain is: terrain -> height adjustments; terrain -> CSG -> features/metal/starts.
	Fold (planet.symmetryFold) shows for rotational/dihedral. "point axis" is the
	half-turn about X (no axis choice any more).
*/
model.dEdit.sym = new function() {
	var self = this;
	var P = function() { return model.dEdit.currentSpec.planet; };

	self.geometries = ["none", "line", "antipodal", "point axis", "rotational", "dihedral", "dihedral mirrored"];

	self.geometryText = function(g) {
		return g; // already human-readable enough
	};

	// Symmetry is "on" when any terrain-side switch is on; the geometry string alone
	// says nothing (the engine keeps it even when everything is unticked).
	self.active = ko.computed(function() {
		if(!model.dEdit.hasPlanet()) return false;
		return !!(P().symmetricalTerrain() || P().symmetricalCsg());
	});

	// Geometry dropdown. "none" turns every scope switch off; picking a geometry with
	// everything off seeds terrain + height adjustments + CSG, like the stock editor.
	self.geometry = ko.computed({
		read: function() {
			if(!self.active()) return "none";
			return P().symmetryGeometry() || "line";
		},
		write: function(g) {
			if(g === "none") {
				P().symmetricalTerrain(false);
				P().symmetricalHeightAdjustments(false);
				P().symmetricalCsg(false);
				P().symmetricalFeatures(false);
				P().symmetricalMetal(false);
				P().symmetricalStarts(false);
				return;
			}
			P().symmetryGeometry(g);
			if(!P().symmetricalTerrain() && !P().symmetricalCsg()) {
				P().symmetricalTerrain(true);
				P().symmetricalHeightAdjustments(true);
				P().symmetricalCsg(true);
			}
		}
	});

	// Scope checkboxes as computeds so the chain is enforced on write (the engine
	// honours any combination; the stock editor only offers these).
	function scopeBox(name, prereq, dependents) {
		return ko.computed({
			read: function() { return model.dEdit.hasPlanet() ? !!P()[name]() : false; },
			write: function(v) {
				v = !!v;
				if(v && prereq && !P()[prereq]()) return; // not offered
				P()[name](v);
				if(!v && dependents) {
					for(var i = 0; i < dependents.length; i++) P()[dependents[i]](false);
				}
			}
		});
	}
	self.terrain = scopeBox("symmetricalTerrain", null, ["symmetricalHeightAdjustments", "symmetricalCsg", "symmetricalFeatures", "symmetricalMetal", "symmetricalStarts"]);
	self.heightAdjustments = scopeBox("symmetricalHeightAdjustments", "symmetricalTerrain", null);
	self.csg = scopeBox("symmetricalCsg", "symmetricalTerrain", ["symmetricalFeatures", "symmetricalMetal", "symmetricalStarts"]);
	self.features = scopeBox("symmetricalFeatures", "symmetricalCsg", null);
	self.metal = scopeBox("symmetricalMetal", "symmetricalCsg", null);
	self.starts = scopeBox("symmetricalStarts", "symmetricalCsg", null);

	self.canHeightAdjustments = ko.computed(function() { return model.dEdit.hasPlanet() && !!P().symmetricalTerrain(); });
	self.canCsg = self.canHeightAdjustments;
	self.canCsgDependent = ko.computed(function() { return model.dEdit.hasPlanet() && !!P().symmetricalCsg(); });

	self.showScope = ko.computed(function() { return self.geometry() !== "none"; });
	self.showFold = ko.computed(function() {
		var g = self.geometry();
		return g === "rotational" || g === "dihedral" || g === "dihedral mirrored";
	});

	// Twin generation is offered whenever a geometry is set at all.
	self.canGenerateTwins = ko.computed(function() {
		return model.dEdit.hasPlanet() && dEdit.planetSymmetryOp().active();
	});

	// Explicit height-adjustment twins only make sense while the engine is NOT
	// mirroring them itself (it would apply each stored entry at every image again).
	self.canGenerateHeightTwins = ko.computed(function() {
		return self.canGenerateTwins() && !P().symmetricalHeightAdjustments();
	});

	// Human summary of the active orbit size, e.g. "6 copies".
	self.orbitSummary = ko.computed(function() {
		if(!model.dEdit.hasPlanet()) return "";
		var op = dEdit.planetSymmetryOp();
		var n = op.count();
		return n > 1 ? (n + " copies per orbit") : "no symmetry";
	});

	self.heightFlagHint = ko.computed(function() {
		if(!model.dEdit.hasPlanet()) return "";
		if(model.dEdit.currentSpec.heightAdjustmentFlagAbsent() && model.dEdit.currentSpec.heightList.items().length > 0
			&& !P().symmetricalHeightAdjustments() && P().symmetricalTerrain()) {
			return "This map has no symmetricalHeightAdjustments key. The live editor defaults mirroring OFF when adjustments already exist, to preserve their shape. Enable it only if you intend to change how they are applied.";
		}
		return "";
	});
};

/* ==================== Tool manager initializations ==================== */

model.dEdit.brushTools = new dEdit.ToolManager();
model.dEdit.metalTools = new dEdit.ToolManager();
model.dEdit.energyTools = new dEdit.ToolManager();
model.dEdit.spawnTools = new dEdit.ToolManager();
model.dEdit.heightTools = new dEdit.ToolManager();
model.dEdit.unitTools = new dEdit.ToolManager();

model.dEdit.planetTools = new dEdit.ToolManager();

model.dEdit.applyPlanetTool = function() {
	model.dEdit.currentSpec.read(model.dEdit.planetTools.getApplicable().applyTo(model.dEdit.currentSpec.getWritable()));
}
/* ==================== Variables dictating visibility of UI sections ==================== */

model.dEdit.display = new function() {
	var self = this;
	
	self.primary = new function() {
		var primary = this;
		primary.planetDetailTabs = new dEdit.TabController(["Planet","CSG","Metal","Energy","Spawns","Height","Units","Tools"]);
	}
	
	self.secondary = new function() {
		var secondary = this;
		
		secondary.mode = ko.observable("");
		
		secondary.active = ko.observable(false);
		secondary.show = function() {secondary.active(true);};
		secondary.hide = function() {secondary.active(false);};
		
		secondary.brushDetailTabs = new dEdit.TabController(["Properties","Tools"]);
		secondary.metalDetailTabs = new dEdit.TabController(["Properties","Tools"]);
		secondary.energyDetailTabs = new dEdit.TabController(["Properties","Tools"]);
		secondary.spawnDetailTabs = new dEdit.TabController(["Properties","Tools"]);
		secondary.heightDetailTabs = new dEdit.TabController(["Properties","Tools"]);
		secondary.unitDetailTabs = new dEdit.TabController(["Properties","Tools"]);
	};
	
	// Auto-hide logic
	var emptySelectionAutohide = function(array) {
		if(array.length === 0) {
			self.secondary.hide();
		}
		else {
			self.secondary.show();
		}
	}
	
	model.dEdit.currentSpec.brushList.selectionManager.items.subscribe(emptySelectionAutohide);
	model.dEdit.currentSpec.metalList.selectionManager.items.subscribe(emptySelectionAutohide);
	model.dEdit.currentSpec.energyList.selectionManager.items.subscribe(emptySelectionAutohide);
	model.dEdit.currentSpec.spawnList.selectionManager.items.subscribe(emptySelectionAutohide);
	model.dEdit.currentSpec.heightList.selectionManager.items.subscribe(emptySelectionAutohide);
	model.dEdit.currentSpec.unitList.selectionManager.items.subscribe(emptySelectionAutohide);
	
	self.primary.planetDetailTabs.selectedTab.subscribe(function(tab) {
		if(tab.label==="CSG") {
			emptySelectionAutohide(model.dEdit.currentSpec.brushList.selectionManager.items());
		}
		else if(tab.label==="Metal") {
			emptySelectionAutohide(model.dEdit.currentSpec.metalList.selectionManager.items());
		}
		else if(tab.label==="Energy") {
			emptySelectionAutohide(model.dEdit.currentSpec.energyList.selectionManager.items());
		}
		else if(tab.label==="Spawns") {
			emptySelectionAutohide(model.dEdit.currentSpec.spawnList.selectionManager.items());
		}
		else if(tab.label==="Height") {
			emptySelectionAutohide(model.dEdit.currentSpec.heightList.selectionManager.items());
		}
		else if(tab.label==="Units") {
			emptySelectionAutohide(model.dEdit.currentSpec.unitList.selectionManager.items());
		}
		else {
			self.secondary.hide();
		}
	});
	
};

/* ==================== Planet read/write ==================== */

dEdit.readSelectedPlanet = function() {
	model.dEdit.display.secondary.hide();
	model.dEdit.currentSpec.read(model.dEdit.selectedPlanet());
};
	
// Write the stored planet copy to the system
// Also delete any planet that's already in the same location
dEdit.writePlanet = function (overwrite) {
	var planetToWrite = model.dEdit.currentSpec.getWritable();
	
	// Default behavior is to overwrite
	// TODO:SETTING
	if(typeof overwrite === "undefined") {
		overwrite = true;
	}
	
	
	if(overwrite) {
		
		var tolerance = 0.5;
		
		/*  In previous versions I would use model.removePlanet wherever I found a conflict.
			However, model.removePlanet sometimes just does nothing. Not sure why.
			This new method clears the entire system and writes all planets that don't conflict.
			
			Pros:	Guaranteed to erase planets in the write location
					Maintains order of planets in system
					
			Cons:	Unbuilds all planets
					Probably has hidden bugs that will corrupt data
					
			We'll see how it goes.
		*/
		
		var hasWritten = false;
		
		var planetsInitial = _.clone(model.system().planets);
		
		var numInitial = planetsInitial.length;
		var numDiscards = 0;
		
		
		model.removeAllPlanets();
		
		for(var i = 0; i < numInitial; i ++) {
			var xDiff = Math.abs(planetsInitial[i].position_x - planetToWrite.position_x);
			var yDiff = Math.abs(planetsInitial[i].position_y - planetToWrite.position_y);
			if((xDiff < tolerance) && (yDiff < tolerance)) {
				numDiscards++;
				if(!hasWritten) {
					hasWritten = true;
					api.systemEditor.addPlanet(planetToWrite);
				}
			}
			else {
				api.systemEditor.addPlanet(planetsInitial[i]);
			}
		}
		if(!hasWritten) {
			hasWritten = true;
			api.systemEditor.addPlanet(planetToWrite);
		}
		console.log("[DirectEdit] Overwrite: number of planets is " + numInitial + " - " + numDiscards + " + " + (hasWritten ? 1 : 0));
	}
	else {
		api.systemEditor.addPlanet(planetToWrite);
	}
};

console.log("[DirectEdit] UI components loaded");