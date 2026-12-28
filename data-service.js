const { connectDatabase } = require("./database");
const siteSchema = require("./modules/siteSchema");
const { siteListPipeline } = require("./modules/siteList");

let Site;

async function ensureInitialized() {
  if (Site) return;
  const db = await connectDatabase();
  Site ??= db.model("sites", siteSchema);
}

module.exports.initialize = function () {
  return ensureInitialized();
};

module.exports.addNewSite = async function (data) {
  await ensureInitialized();
  const newSite = new Site(data);
  await newSite.save();
  return newSite;
};

module.exports.getAllSites = async function (
  page,
  perPage,
  name,
  description,
  year,
  town,
  provinceOrTerritoryCode
) {
  await ensureInitialized();

  let findBy = {};

  if (name) {
    findBy = { siteName: { $regex: name, $options: "i" } };
  }
  if (description) {
    findBy = { ...findBy, description: { $regex: description, $options: "i" } };
  }
  if (year) {
    // Aggregation does not apply Mongoose's schema casts. Match either
    // imported numeric years or strings saved through the site schema.
    findBy = { ...findBy, "dates.year": { $in: [String(Number(year)), Number(year)] } };
  }
  if (town) {
    findBy = { ...findBy, "location.town": { $regex: town, $options: "i" } };
  }
  if (provinceOrTerritoryCode) {
    findBy = { ...findBy, "provinceOrTerritory.code": provinceOrTerritoryCode };
  }

  return Site.aggregate(siteListPipeline(findBy, page, perPage))
    .collation({ locale: "simple" })
    .exec();
};

module.exports.getSiteById = async function (id) {
  await ensureInitialized();
  // Keep direct links and saved favourites tied to their original document.
  return Site.findById(id).select(
    "siteName description designated image dates.year dates.type " +
    "location.town location.latitude location.longitude " +
    "provinceOrTerritory.code provinceOrTerritory.name provinceOrTerritory.type " +
    "provinceOrTerritory.region provinceOrTerritory.capital"
  ).exec();
};

module.exports.updateSiteById = async function (data, id) {
  await ensureInitialized();
  return Site.updateOne({ _id: id }, { $set: data }, { runValidators: true }).exec();
};

module.exports.deleteSiteById = async function (id) {
  await ensureInitialized();
  return Site.deleteOne({ _id: id }).exec();
};
