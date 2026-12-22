dEdit.api.registerHeightTool(
	{
		label: "Reflect through plane",
		description: "Reflect the height adjustment across the plane normal to the input vector.",

		activeFields: {
			vec_direction: "Normal vector"
		},

		getFunction: function(fields) {
			var fn = {};
			fn.planeVector = fields.vec_direction;

			fn.applyTo = function(adjustment) {
				var cl = _.cloneDeep(adjustment);

				// Change position
				var p = dEdit.innerProduct(cl.pos,fn.planeVector) / dEdit.innerProduct(fn.planeVector,fn.planeVector);
				cl.pos = dEdit.vAdd(cl.pos,dEdit.vMult(fn.planeVector,-2*p));

				return cl;
			};

			return fn;
		}
	}
);
