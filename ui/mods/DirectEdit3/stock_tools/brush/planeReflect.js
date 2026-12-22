dEdit.api.registerBrushTool(
	{
		label: "Reflect through plane",
		description: "Reflect the brush across the plane normal to the input vector. The result is a mirror image (negated x scale), which the engine bakes correctly.",

		activeFields: {
			vec_direction: "Normal vector"
		},

		getFunction: function(fields) {
			var fn = {};
			fn.matrix = dEdit.reflectionMatrix3(fields.vec_direction);

			fn.applyTo = function(brushSpec) {
				return dEdit.transformBrushBy(brushSpec, fn.matrix);
			};

			return fn;
		}
	}
);
