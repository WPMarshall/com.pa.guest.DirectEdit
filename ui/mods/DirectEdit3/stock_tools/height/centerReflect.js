dEdit.api.registerHeightTool(
	{
		label: "Reflect through center",
		description: "Flip this height adjustment to the position on the opposite side of the planet.",

		activeFields: {},

		getFunction: function(fields) {
			var fn = {};

			fn.applyTo = function(adjustment) {
				var cl = _.cloneDeep(adjustment);

				cl.pos[0] = -cl.pos[0];
				cl.pos[1] = -cl.pos[1];
				cl.pos[2] = -cl.pos[2];

				return cl;
			};

			return fn;
		}
	}
);
