// Mongoose casts on normal reads but not in aggregation. Preserve the public
// numeric types for imported string values, including blank and missing fields.
function numberField(path) {
  return {
    $cond: [
      { $eq: [{ $type: path }, "missing"] },
      "$$REMOVE",
      {
        $convert: {
          input: { $cond: [{ $eq: [path, ""] }, null, path] },
          to: "double",
          onError: null,
          onNull: null
        }
      }
    ]
  };
}

// Build the public shape explicitly. Grouping on stored documents would
// include IDs, import metadata and the original order of nested object keys.
const publicSite = {
  siteName: "$siteName",
  description: "$description",
  designated: numberField("$designated"),
  image: "$image",
  dates: {
    $map: {
      input: { $ifNull: ["$dates", []] },
      as: "event",
      in: { year: { $toString: "$$event.year" }, type: "$$event.type" }
    }
  },
  location: {
    $cond: ["$location", {
      town: "$location.town",
      latitude: numberField("$location.latitude"),
      longitude: numberField("$location.longitude")
    }, "$$REMOVE"]
  },
  provinceOrTerritory: {
    $cond: ["$provinceOrTerritory", {
      code: "$provinceOrTerritory.code",
      name: "$provinceOrTerritory.name",
      type: "$provinceOrTerritory.type",
      region: "$provinceOrTerritory.region",
      capital: "$provinceOrTerritory.capital"
    }, "$$REMOVE"]
  }
};

function siteListPipeline(filter, page, perPage) {
  return [
    { $match: filter },
    { $group: { _id: publicSite, representative: { $min: "$_id" } } },
    { $replaceWith: { $mergeObjects: ["$_id", { _id: "$representative" }] } },
    { $sort: { siteName: 1, _id: 1 } },
    { $skip: (Number(page) - 1) * Number(perPage) },
    { $limit: Number(perPage) }
  ];
}

module.exports = { siteListPipeline };
