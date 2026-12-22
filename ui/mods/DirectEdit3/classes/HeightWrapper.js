
/* ==================== Height adjustment wrapper class ==================== */

/*	Height adjustments live in planet.heightAdjustments (the nested "planet"
	object, not at top level or in source). Each adjustment looks like:

		{
			pos: [x, y, z],
			radius: <number>,
			adjustment: <number>,
			normalizedAdjustment: <number>,		// optional, in [-1, 1]
			flatness: <number>					// optional, in [0, 0.95]: fraction of
												// radius held flat at the target height
												// (plateau core) before falloff starts
		}

	Note: when normalizedAdjustment is present and in [-1, 1], the engine
	recomputes adjustment = normalizedAdjustment * heightRange on load. So an
	edited "adjustment" only sticks if normalizedAdjustment is cleared. Both
	fields are exposed; normalizedAdjustment is only written when it holds a
	valid number.

	As with brushes, anything not explicitly handled is preserved via the
	cloned original.
*/

dEdit.HeightWrapper = function(adjustment) {
	var self = this;
	self.original = adjustment;

	self.isSelected = ko.observable(false);

	if(typeof self.original.pos === "undefined") {
		self.pos = [
			ko.observable(0),
			ko.observable(0),
			ko.observable(0)
		];
	}
	else {
		self.pos = [
			ko.observable(self.original.pos[0]),
			ko.observable(self.original.pos[1]),
			ko.observable(self.original.pos[2])
		];
	}

	self.radius = ko.observable(self.original.radius);
	self.adjustment = ko.observable(self.original.adjustment);
	self.normalizedAdjustment = ko.observable(self.original.normalizedAdjustment);
	self.flatness = ko.observable(self.original.flatness);

	self.getWritable = function() {
		var ha = _.cloneDeep(self.original);

		ha.pos = [
			self.pos[0](),
			self.pos[1](),
			self.pos[2]()
		];
		ha.radius = self.radius();
		ha.adjustment = self.adjustment();

		var na = self.normalizedAdjustment();
		if(na === "" || na === null || typeof na === "undefined" || isNaN(na)) {
			delete ha.normalizedAdjustment;
		}
		else {
			ha.normalizedAdjustment = na * 1;
		}

		// Engine only serializes flatness when > 0 and clamps to [0, 0.95] on parse.
		var fl = self.flatness();
		if(fl === "" || fl === null || typeof fl === "undefined" || isNaN(fl) || (fl * 1) <= 0) {
			delete ha.flatness;
		}
		else {
			ha.flatness = Math.min(0.95, fl * 1);
		}

		return ha;
	};
};

console.log("[DirectEdit] Added class: HeightWrapper");
