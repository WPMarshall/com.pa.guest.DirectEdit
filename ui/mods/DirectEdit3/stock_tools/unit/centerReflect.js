dEdit.api.registerUnitTool(
	{
		label: "Reflect through center",
		description: "Flip this unit to the position on the opposite side of the planet, inverting its orientation to match.",

		activeFields: {},

		getFunction: function(fields) {
			var fn = {};

			fn.applyTo = function(unit) {
				var cl = _.cloneDeep(unit);

				// Point inversion of position through the planet center
				cl.pos[0] = -cl.pos[0];
				cl.pos[1] = -cl.pos[1];
				cl.pos[2] = -cl.pos[2];

				// Invert the orientation frame: up and forward flip through the
				// center, then rebuild a proper (right-handed) unit frame.
				var up = dEdit.vMult(dEdit.quatZAxis(cl.orient), -1);
				var forward = dEdit.vMult(dEdit.quatYAxis(cl.orient), -1);
				cl.orient = dEdit.buildUnitOrient(up, forward, cl.pos);

				return cl;
			};

			return fn;
		}
	}
);
