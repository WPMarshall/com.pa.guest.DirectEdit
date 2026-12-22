dEdit.api.registerUnitTool(
	{
		label: "Rotate about axis",
		description: "Rigidly rotate this unit a certain number of degrees about a certain axis, carrying its orientation with it.",
		warning: "Rotations may not be set properly for vectors other than [0,0,1].",

		activeFields: {
			vec_direction: "Axis",
			num_angle: "Angle (deg)"
		},

		getFunction: function(fields) {
			var fn = {};

			fn.axis = fields.vec_direction;
			fn.angle = dEdit.degToRad(fields.num_angle); // This should be passed in as degrees

			// Make rotation matrix for the position (Rodrigues formula)
			fn.axisNormal = dEdit.vMult(fn.axis,1/Math.sqrt(dEdit.innerProduct(fn.axis,fn.axis)));

			var u = fn.axisNormal; // just a pointer
			var c = Math.cos(fn.angle);
			var s = Math.sin(fn.angle);
			fn.matrix = [ [c + u[0]*u[0]*(1-c),       u[0]*u[1]*(1-c) - u[2]*s,  u[0]*u[2]*(1-c) + u[1]*s],
			              [u[1]*u[0]*(1-c) + u[2]*s,  c + u[1]*u[1]*(1-c),       u[1]*u[2]*(1-c) - u[0]*s],
						  [u[2]*u[0]*(1-c) - u[1]*s,  u[2]*u[1]*(1-c) + u[0]*s,  c + u[2]*u[2]*(1-c)     ] ];

			// Same rotation as a quaternion, applied on the left of the unit's
			// orientation so the whole rigid body turns about the world axis.
			fn.rotQuat = dEdit.quatFromAxisAngle(fn.axis, fn.angle);

			fn.applyTo = function(unit) {
				var cl = _.cloneDeep(unit);

				cl.pos = dEdit.flatten2D(dEdit.matMult(fn.matrix,dEdit.columnize(cl.pos)));
				cl.orient = dEdit.quatNormalize(dEdit.quatMul(fn.rotQuat, cl.orient));

				return cl;
			};

			return fn;
		}
	}
);
