dEdit.api.registerBrushTool(
	{
		label: "Rotate about axis",
		description: "Rotate this brush a certain number of degrees about a certain axis, carrying its orientation with it.",

		activeFields: {
			vec_direction: "Axis",
			num_angle: "Angle (deg)"
		},

		getFunction: function(fields) {
			var fn = {};
			fn.matrix = dEdit.rotationMatrix3(fields.vec_direction, dEdit.degToRad(fields.num_angle));

			fn.applyTo = function(brushSpec) {
				return dEdit.transformBrushBy(brushSpec, fn.matrix);
			};

			return fn;
		}
	}
);
