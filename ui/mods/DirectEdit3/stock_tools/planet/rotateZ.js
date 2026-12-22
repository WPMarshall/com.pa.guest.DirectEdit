dEdit.api.registerPlanetTool(
	{
		label: "Rotate planet about pole",
		description: "Rigidly rotate everything authored on the planet (CSG, metal, energy, landing zones, height adjustments, units) by an angle about the Z (pole) axis. Use +90 to convert a legacy 'point axis' map that was built on the Y axis: the engine now always uses the X axis, so its twins would otherwise be re-derived in the wrong place.",
		warning: "For dihedral / point-axis maps only multiples of 180 keep existing twin groups where they are (the half-turn axis rotates with the map); use 90 only for the Y-to-X conversion. The generated terrain noise is not rotated.",

		activeFields: {num_angle: "Angle (deg, CCW from above)"},

		getFunction: function(fields) {
			var fn = {};

			fn.angle = dEdit.degToRad(fields.num_angle);
			fn.matrix = dEdit.rotationMatrix3([0,0,1], fn.angle);
			fn.quat = dEdit.quatFromAxisAngle([0,0,1], fn.angle);

			function rot(v) { return dEdit.matVecMult3(fn.matrix, v); }

			fn.applyTo = function(planetSpec) {
				var cl = _.cloneDeep(planetSpec);
				cl.source = cl.source ? cl.source : {};

				if(typeof cl.planetCSG !== "undefined") {
					var csg = cl.planetCSG;
					for(var i = 0; i < csg.length; i++) {
						// Lead components carry the whole twin group; the slot transform is
						// re-derived on write. A pure Z rotation is proper, so no scale flip.
						csg[i] = dEdit.transformBrushBy(csg[i], fn.matrix);
					}
					cl.planetCSG = csg;
					cl.source.brushes = csg;
				}
				if(typeof cl.metal_spots !== "undefined") {
					for(var i = 0; i < cl.metal_spots.length; i++) cl.metal_spots[i] = rot(cl.metal_spots[i]);
					cl.source.metal_spots = cl.metal_spots;
				}
				if(typeof cl.energy_spots !== "undefined") {
					for(var i = 0; i < cl.energy_spots.length; i++) cl.energy_spots[i] = rot(cl.energy_spots[i]);
					cl.source.energy_spots = cl.energy_spots;
				}
				if(typeof cl.landing_zones !== "undefined" && typeof cl.landing_zones.list !== "undefined") {
					for(var i = 0; i < cl.landing_zones.list.length; i++) cl.landing_zones.list[i] = rot(cl.landing_zones.list[i]);
					cl.source.landing_zones = cl.landing_zones;
				}
				if(typeof cl.units !== "undefined") {
					for(var i = 0; i < cl.units.length; i++) {
						if(typeof cl.units[i].pos === "undefined") continue;
						cl.units[i].pos = rot(cl.units[i].pos);
						if(typeof cl.units[i].orient !== "undefined" && cl.units[i].orient.length === 4) {
							cl.units[i].orient = dEdit.quatNormalize(dEdit.quatMul(fn.quat, cl.units[i].orient));
						}
					}
					cl.source.units = cl.units;
				}
				if(typeof cl.planet !== "undefined" && typeof cl.planet.heightAdjustments !== "undefined") {
					for(var i = 0; i < cl.planet.heightAdjustments.length; i++) {
						cl.planet.heightAdjustments[i].pos = rot(cl.planet.heightAdjustments[i].pos);
					}
				}

				return cl;
			};

			return fn;
		}
	}
);
