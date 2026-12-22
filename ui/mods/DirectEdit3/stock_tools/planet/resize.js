dEdit.api.registerPlanetTool(
	{
		label: "Resize",
		description: "Change the planet's radius and adjust CSG, metal spots, energy spots, landing zones, units and height adjustments appropriately.",
		warning: "May need manual adjustment on planets with random heightmaps.",
		
		activeFields: {num_add: "New radius"},
		
		getFunction: function(fields) {
			var fn = {};
			
			fn.radius = Math.round(fields.num_add);
			
			fn.applyTo = function(planetSpec) {
				var cl = _.cloneDeep(planetSpec);
				
				var radius_old = cl.planet.radius;
				var ratio = fn.radius / radius_old;
				
				cl.planet.radius = fn.radius;
				
				cl.source = cl.source ? cl.source : {};
				
				if(typeof cl.planetCSG !== "undefined") {
					var csg = cl.planetCSG;
					for(var i = 0; i < csg.length; i++) {
						csg[i].height *= ratio;
						csg[i].scale[0] *= ratio;
						csg[i].scale[1] *= ratio;
						csg[i].scale[2] *= ratio;
						// Only the direction of position is used for the transform, but the
						// engine derives a brush's height offset from |position|, so keep them
						// in step or later drags in the system editor jump.
						if(typeof csg[i].position !== "undefined") {
							csg[i].position[0] *= ratio;
							csg[i].position[1] *= ratio;
							csg[i].position[2] *= ratio;
						}
						// transform is recomputed from the components by BrushWrapper on write.
					}
					cl.planetCSG = csg;
					cl.source.brushes = csg;
				}
				if(typeof cl.metal_spots !== "undefined") {
					var metal = cl.metal_spots;
					for(var i = 0; i < metal.length; i++) {
						metal[i][0] *= ratio;
						metal[i][1] *= ratio;
						metal[i][2] *= ratio;
					}
					cl.metal_spots = metal;
					cl.source.metal_spots = metal;
				}
				if(typeof cl.energy_spots !== "undefined") {
					var energy = cl.energy_spots;
					for(var i = 0; i < energy.length; i++) {
						energy[i][0] *= ratio;
						energy[i][1] *= ratio;
						energy[i][2] *= ratio;
					}
					cl.energy_spots = energy;
					cl.source.energy_spots = energy;
				}
				if(typeof cl.landing_zones !== "undefined" && typeof cl.landing_zones.list !== "undefined") {
					var spawns = cl.landing_zones;
					for(var i = 0; i < spawns.list.length; i++) {
						spawns.list[i][0] *= ratio;
						spawns.list[i][1] *= ratio;
						spawns.list[i][2] *= ratio;
					}
					cl.landing_zones = spawns;
					cl.source.landing_zones = spawns;
				}
				// A world-space radius. 0 means auto (engine uses radius/5), which already scales.
				if(cl.planet.landingZoneSize > 0) {
					cl.planet.landingZoneSize *= ratio;
				}
				// orient is unaffected: uniform scaling leaves normalize(pos) unchanged.
				if(typeof cl.units !== "undefined") {
					var units = cl.units;
					for(var i = 0; i < units.length; i++) {
						if(typeof units[i].pos === "undefined") continue;
						units[i].pos[0] *= ratio;
						units[i].pos[1] *= ratio;
						units[i].pos[2] *= ratio;
					}
					cl.units = units;
					cl.source.units = units;
				}
				// adjustment is a height delta tied to heightRange, which resize leaves alone.
				if(typeof cl.planet.heightAdjustments !== "undefined") {
					var height = cl.planet.heightAdjustments;
					for(var i = 0; i < height.length; i++) {
						height[i].pos[0] *= ratio;
						height[i].pos[1] *= ratio;
						height[i].pos[2] *= ratio;
						height[i].radius *= ratio;
					}
					cl.planet.heightAdjustments = height;
				}

				return cl;
			};
			
			return fn;
		}
	}
);