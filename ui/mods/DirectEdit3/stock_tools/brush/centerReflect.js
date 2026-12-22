dEdit.api.registerBrushTool(
	{
		label: "Reflect through center",
		description: "Flip this brush to the position on the opposite side of the planet (point inversion, -I). The result is a mirror image.",

		activeFields: {},

		getFunction: function(fields) {
			var fn = {};
			fn.matrix = dEdit.diagMatrix3(-1);

			fn.applyTo = function(brushSpec) {
				return dEdit.transformBrushBy(brushSpec, fn.matrix);
			};

			return fn;
		}
	}
);
