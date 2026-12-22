dEdit.api.registerUnitTool(
	{
		label: "Reflect through plane",
		description: "Reflect the unit across the plane normal to the input vector, mirroring its orientation to match.",

		activeFields: {
			vec_direction: "Normal vector"
		},

		getFunction: function(fields) {
			var fn = {};
			fn.planeVector = fields.vec_direction;

			fn.applyTo = function(unit) {
				var cl = _.cloneDeep(unit);

				// Reflect position across the plane through the origin
				cl.pos = dEdit.reflectVector(cl.pos, fn.planeVector);

				// Mirror the orientation frame the same way the stock system editor
				// does (reflect up + forward, then rebuild a proper unit frame).
				var up = dEdit.reflectVector(dEdit.quatZAxis(cl.orient), fn.planeVector);
				var forward = dEdit.reflectVector(dEdit.quatYAxis(cl.orient), fn.planeVector);
				cl.orient = dEdit.buildUnitOrient(up, forward, cl.pos);

				return cl;
			};

			return fn;
		}
	}
);
