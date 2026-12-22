model.dEdit.hasPlanet = ko.observable(false);

model.dEdit.currentSpec = new function() {
	var self = this;
	
	self.original = {};
	
	self.name = ko.observable();
	self.mass = ko.observable();
	self.position_x = ko.observable();
	self.position_y = ko.observable();
	self.velocity_x = ko.observable();
	self.velocity_y = ko.observable();
	self.required_thrust_to_move = ko.observable();
	self.starting_planet = ko.observable();
	
	self.respawn = ko.observable();
	self.start_destroyed = ko.observable();
	self.min_spawn_delay = ko.observable();
	self.max_spawn_delay = ko.observable();
	
	self.planet = {
		seed: ko.observable(),
		radius: ko.observable(),
		heightRange: ko.observable(),
		waterDepth: ko.observable(),
		waterHeight: ko.observable(),
		temperature: ko.observable(),
		metalDensity: ko.observable(),
		metalClusters: ko.observable(),
		biome: ko.observable(),
		// Symmetry: HOW (geometry + fold) and independent WHAT switches. The old
		// three-valued symmetryType ("none"/"terrain"/"terrain and CSG") is read as a
		// fallback for maps written before the split and written back derived from the
		// switches, for builds that still read it. symmetryAxis was removed from the
		// engine ("point axis" is always the X axis now) and is dropped on write.
		symmetryGeometry: ko.observable(),
		symmetryFold: ko.observable(),
		symmetricalTerrain: ko.observable(),
		symmetricalHeightAdjustments: ko.observable(),
		symmetricalCsg: ko.observable(),
		symmetricalMetal: ko.observable(),
		symmetricalStarts: ko.observable(),
		symmetricalFeatures: ko.observable(),
		landingZonesPerArmy: ko.observable(),
		landingZoneSize: ko.observable(),
		shuffleLandingZones: ko.observable(),
		metalSpotLimit: ko.observable(),
		numArmies: ko.observable()
	};

	// True when the loaded map carried no symmetricalHeightAdjustments key. The live
	// editor defaults this to OFF when adjustments exist (to preserve their shape), and
	// ON when there are none.
	self.heightAdjustmentFlagAbsent = ko.observable(false);
	
	self.brushList = new dEdit.WrapperList(dEdit.BrushWrapper);
	self.metalList = new dEdit.WrapperList(dEdit.MetalWrapper);
	// Energy spots are the same raw [x,y,z] shape as metal, so they share the wrapper.
	self.energyList = new dEdit.WrapperList(dEdit.MetalWrapper);
	self.spawnList = new dEdit.WrapperList(dEdit.SpawnWrapper);
	self.heightList = new dEdit.WrapperList(dEdit.HeightWrapper);
	self.unitList = new dEdit.WrapperList(dEdit.UnitWrapper);
	
	self.read = function(planetSpec) {
		// Keep a copy of the original in memory
		// this should save anything not covered by a specific observable
		self.original = _.cloneDeep(planetSpec);
		
		// Set observable to a safe default value if it isn't found
		function setOrDefault(obs, val, alt) {
			try {
				obs(val);
			}
			catch(e) {
				obs(alt);
			}
		}
		
		setOrDefault(self.name,							self.original.name,							"");
		setOrDefault(self.mass,							self.original.mass,							10000);
		setOrDefault(self.position_x,					self.original.position_x,					50000);
		setOrDefault(self.position_y,					self.original.position_y,					0);
		setOrDefault(self.velocity_x,					self.original.velocity_x,					0);
		setOrDefault(self.velocity_y,					self.original.velocity_y,					0);
		setOrDefault(self.required_thrust_to_move,		self.original.required_thrust_to_move,		0);
		setOrDefault(self.starting_planet,				self.original.starting_planet,				false);
		
		setOrDefault(self.planet.seed,					self.original.planet.seed,					0);
		setOrDefault(self.planet.radius,				self.original.planet.radius,				500);
		setOrDefault(self.planet.heightRange,			self.original.planet.heightRange,			0);
		setOrDefault(self.planet.waterDepth,			self.original.planet.waterDepth,			0);
		setOrDefault(self.planet.waterHeight,			self.original.planet.waterHeight,			0);
		setOrDefault(self.planet.temperature,			self.original.planet.temperature,			0);
		setOrDefault(self.planet.metalDensity,			self.original.planet.metalDensity,			0);
		setOrDefault(self.planet.metalClusters,			self.original.planet.metalClusters,			0);
		// biomeScale doesn't matter
		setOrDefault(self.planet.biome,					self.original.planet.biome,					"Moon");
		setOrDefault(self.planet.symmetryGeometry,		self.original.planet.symmetryGeometry,		"line");
		setOrDefault(self.planet.symmetryFold,			self.original.planet.symmetryFold,			2);

		// Scope switches, with the pre-split enum as fallback (PlanetBP::parse /
		// SystemEditorView::createPlanetBP do the same).
		var op = self.original.planet || {};
		var legacyScope = ("" + (op.symmetryType || "none")).toLowerCase();
		var legacyTerrain = (legacyScope === "terrain" || legacyScope === "terrain and csg");
		var legacyCsg = (legacyScope === "terrain and csg");
		self.planet.symmetricalTerrain(typeof op.symmetricalTerrain !== "undefined" ? !!op.symmetricalTerrain : legacyTerrain);
		self.planet.symmetricalCsg(typeof op.symmetricalCsg !== "undefined" ? !!op.symmetricalCsg : legacyCsg);
		// Match SystemEditorView::heightAdjustmentSymmetryFor for maps without the flag.
		var hasHeightAdjustmentFlag = typeof op.symmetricalHeightAdjustments !== "undefined";
		var heightAdjustments = $.isArray(op.heightAdjustments) ? op.heightAdjustments : [];
		self.heightAdjustmentFlagAbsent(!hasHeightAdjustmentFlag);
		self.planet.symmetricalHeightAdjustments(hasHeightAdjustmentFlag
			? !!op.symmetricalHeightAdjustments
			: heightAdjustments.length === 0);
		setOrDefault(self.planet.symmetricalMetal,		self.original.planet.symmetricalMetal, 		false);
		setOrDefault(self.planet.symmetricalStarts,		self.original.planet.symmetricalStarts,		false);
		setOrDefault(self.planet.symmetricalFeatures,	self.original.planet.symmetricalFeatures,	false);
		setOrDefault(self.planet.numArmies,				self.original.planet.numArmies,				2);
		setOrDefault(self.planet.landingZonesPerArmy,	self.original.planet.landingZonesPerArmy,	1);
		setOrDefault(self.planet.landingZoneSize,		self.original.planet.landingZoneSize,		100);
		setOrDefault(self.planet.shuffleLandingZones,	self.original.planet.shuffleLandingZones,	false);
		setOrDefault(self.planet.metalSpotLimit,		self.original.planet.metalSpotLimit,		-1);
		
		setOrDefault(self.respawn,						self.original.respawn,						false);
		setOrDefault(self.start_destroyed,				self.original.start_destroyed,				false);
		setOrDefault(self.min_spawn_delay,				self.original.min_spawn_delay,				0);
		setOrDefault(self.max_spawn_delay,				self.original.max_spawn_delay,				0);
		
		// Try to read brushes
		if(typeof self.original.planetCSG !== "undefined") {
			self.brushList.readItems(self.original.planetCSG);
		}
		else if((typeof self.original.source !== "undefined") && (typeof self.original.source.brushes !== "undefined")) {
			self.brushList.readItems(self.original.source.brushes);
		}
		else {
			self.brushList.readItems([]);
		}
		
		// Try to read metal spots
		if(typeof self.original.metal_spots !== "undefined") {
			self.metalList.readItems(self.original.metal_spots);
		}
		else if((typeof self.original.source !== "undefined") && (typeof self.original.source.metal_spots !== "undefined")) {
			self.metalList.readItems(self.original.source.metal_spots);
		}
		else {
			self.metalList.readItems([]);
		}

		// Try to read energy spots
		if(typeof self.original.energy_spots !== "undefined") {
			self.energyList.readItems(self.original.energy_spots);
		}
		else if((typeof self.original.source !== "undefined") && (typeof self.original.source.energy_spots !== "undefined")) {
			self.energyList.readItems(self.original.source.energy_spots);
		}
		else {
			self.energyList.readItems([]);
		}

		// Try to read landing zones
		// This is wonky; see comment in SpawnWrapper
		
		var splitSpawnArray = [];
		
		if(typeof self.original.landing_zones !== "undefined") {
			readSpawns(self.original.landing_zones);
		}
		else if((typeof self.original.source !== "undefined") && (typeof self.original.source.landing_zones !== "undefined")) {
			readSpawns(self.original.source.landing_zones);
		}
		else {
			self.spawnList.readItems([]);
		}
		
		function readSpawns(obj) {
			var mergedArray = [];
			
			if(typeof obj.list !== "undefined" && typeof obj.rules !== "undefined") {
				for (var i = 0; i < obj.list.length; i++) {
					mergedArray.push({
						location: obj.list[i],
						min: obj.rules[i].min ? obj.rules[i].min : 0,
						max: obj.rules[i].max ? obj.rules[i].max : 10
					});
				}
			}
			else if($.isArray(obj)) {
				for (var i = 0; i < obj.length; i++) {
					mergedArray.push({
						location: obj[i],
						min: 0,
						max: 10
					});
				}
			}
			else {
				throw "Unrecognized landing zone array format";
			}
			
			self.spawnList.readItems(mergedArray);
		}

		// Try to read height adjustments
		// These live in the nested "planet" object (planet.heightAdjustments)
		if((typeof self.original.planet !== "undefined") && (typeof self.original.planet.heightAdjustments !== "undefined")) {
			self.heightList.readItems(self.original.planet.heightAdjustments);
		}
		else {
			self.heightList.readItems([]);
		}

		// Try to read units
		if(typeof self.original.units !== "undefined") {
			self.unitList.readItems(self.original.units);
		}
		else if((typeof self.original.source !== "undefined") && (typeof self.original.source.units !== "undefined")) {
			self.unitList.readItems(self.original.source.units);
		}
		else {
			self.unitList.readItems([]);
		}

		model.dEdit.hasPlanet(true);
	};
	
	// Construct valid planet object by observing observables
	self.getWritable = function() {
		// Start from the original version and paste in the current values
		var spec = _.cloneDeep(self.original);	// Some of these cloneDeeps could be removed
		
		// We do some rounding here. It seems like non-int values cause bugs.
		spec.name						 = self.name();
		spec.mass						 = Math.ceil(self.mass());
		spec.position_x					 = self.position_x();
		spec.position_y					 = self.position_y();
		spec.velocity_x					 = self.velocity_x();
		spec.velocity_y					 = self.velocity_y();
		spec.required_thrust_to_move	 = Math.ceil(self.required_thrust_to_move());
		spec.starting_planet			 = self.starting_planet();
		
		spec.planet.seed				 = Math.ceil(self.planet.seed());
		spec.planet.radius				 = Math.ceil(self.planet.radius());
		spec.planet.heightRange			 = Math.ceil(self.planet.heightRange());
		spec.planet.waterDepth			 = Math.ceil(self.planet.waterDepth());
		spec.planet.waterHeight			 = Math.ceil(self.planet.waterHeight());
		spec.planet.temperature			 = Math.ceil(self.planet.temperature());
		spec.planet.metalDensity		 = Math.ceil(self.planet.metalDensity());
		spec.planet.metalClusters		 = Math.ceil(self.planet.metalClusters());
		spec.planet.biome				 = self.planet.biome();
		spec.planet.symmetryGeometry	 = self.planet.symmetryGeometry() || "line";
		spec.planet.symmetryFold		 = Math.max(2, Math.floor(self.planet.symmetryFold()) || 2);
		spec.planet.symmetricalTerrain	 = !!self.planet.symmetricalTerrain();
		spec.planet.symmetricalCsg		 = !!self.planet.symmetricalCsg();
		spec.planet.symmetricalHeightAdjustments = !!self.planet.symmetricalHeightAdjustments();
		spec.planet.symmetricalMetal	 = !!self.planet.symmetricalMetal();
		spec.planet.symmetricalStarts	 = !!self.planet.symmetricalStarts();
		spec.planet.symmetricalFeatures	 = !!self.planet.symmetricalFeatures();
		// Pre-split readers only know the enum; keep it consistent with the switches.
		spec.planet.symmetryType		 = spec.planet.symmetricalCsg ? "terrain and CSG" : (spec.planet.symmetricalTerrain ? "terrain" : "none");
		delete spec.planet.symmetryAxis;
		spec.planet.numArmies			 = Math.max(1, Math.ceil(self.planet.numArmies()) || 2);
		spec.planet.landingZonesPerArmy	 = Math.ceil(self.planet.landingZonesPerArmy());
		spec.planet.landingZoneSize		 = Math.ceil(self.planet.landingZoneSize());
		spec.planet.shuffleLandingZones	 = !!self.planet.shuffleLandingZones();
		spec.planet.metalSpotLimit		 = Math.floor(self.planet.metalSpotLimit()*1);
		if(!(spec.planet.metalSpotLimit >= 0)) spec.planet.metalSpotLimit = -1;
		
		spec.respawn					 = self.respawn();
		spec.start_destroyed			 = self.start_destroyed();
		spec.min_spawn_delay			 = Math.ceil(self.min_spawn_delay());
		spec.max_spawn_delay			 = Math.ceil(self.max_spawn_delay());
		
		if(typeof spec.source === "undefined") {
			spec.source = {};
		}
		
		var brushes = self.brushList.getWritable();
		spec.source.brushes = brushes;
		spec.planetCSG = brushes;
		
		var metal = self.metalList.getWritable();
		spec.source.metal_spots = metal;
		spec.metal_spots = metal;

		var energy = self.energyList.getWritable();
		spec.source.energy_spots = energy;
		spec.energy_spots = energy;

		var mergedSpawns = self.spawnList.getWritable();
		var spawns = {list: [], rules: []};
		
		for(var i = 0; i < mergedSpawns.length; i++) {
			spawns.list.push(mergedSpawns[i].location);
			spawns.rules.push({min: mergedSpawns[i].min, max: mergedSpawns[i].max});
		}
		spec.source.landing_zones = spawns;
		spec.landing_zones = spawns;

		// Write height adjustments back into the nested "planet" object
		if(typeof spec.planet !== "undefined") {
			spec.planet.heightAdjustments = self.heightList.getWritable();
		}

		var units = self.unitList.getWritable();
		spec.source.units = units;
		spec.units = units;

		return spec;
	};
};
console.log("[DirectEdit] Planet handling loaded");
