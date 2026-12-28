const { aggregate } = require("mingo");
const { siteListPipeline } = require("../modules/siteList");

const site = {
  siteName: "Harbour",
  description: "First landing",
  dates: [{ year: "1860", type: "built" }],
  designated: 1986,
  image: "harbour.jpg",
  location: { town: "East", latitude: 43.1, longitude: -71.5 },
  provinceOrTerritory: { code: "NS", name: "Nova Scotia" }
};
const rows = [
  { ...site, _id: "06" },
  { ...site, _id: "04", location: { ...site.location, town: "West" } },
  { ...site, _id: "03" },
  { ...site, _id: "05", siteName: "Trail" },
  { ...site, _id: "02", siteName: "Bridge" },
  { ...site, _id: "01" }
];

function list(input, page = 1, perPage = 10, filter = {}) {
  return aggregate(input, siteListPipeline(filter, page, perPage));
}

test("groups copies before paging and preserves distinct sites sharing a name", () => {
  const first = list(rows, "1", "2");
  const second = list([...rows].reverse(), "2", "2");
  expect(first.map(row => row._id)).toEqual(["02", "01"]);
  expect(second.map(row => row._id)).toEqual(["04", "05"]);
  expect(list(rows, 3, 2)).toEqual([]);
  expect(list(rows)).toEqual([...first, ...second]);
});

test("uses only public fields, independent of stored key order or internal metadata", () => {
  const extra = {
    ...site, _id: "00", extra: "ignored",
    location: { longitude: -71.5, town: "East", latitude: 43.1, extra: "ignored" },
    dates: [{ type: "built", year: 1860, extra: "ignored" }],
    provinceOrTerritory: { name: "Nova Scotia", code: "NS", extra: "ignored" }
  };
  expect(list([extra, rows[0]])).toEqual([{ ...site, _id: "00" }]);
});

test("retains sites with different dates, descriptions, images or designations", () => {
  const variants = [
    {}, { dates: [{ year: "1860", type: "restored" }] },
    { description: "Second landing" }, { image: "other.jpg" },
    { designated: 1999 }, { provinceOrTerritory: { code: "NB" } }
  ].map((change, i) => ({ ...site, ...change, _id: String(i) }));
  expect(list(variants)).toEqual(variants);
});

test("filters source records before grouping and paging", () => {
  const filter = { siteName: { $regex: "harbour", $options: "i" }, "location.town": "East" };
  expect(list(rows, 1, 2, filter)).toEqual([{ ...site, _id: "01" }]);
});

test("partial records need no location and never emit private fields", () => {
  expect(list([{ _id: "a", siteName: "Tower", extra: "ignored" }]))
    .toEqual([{ _id: "a", siteName: "Tower", dates: [] }]);
});

describe("site service read paths", () => {
  const model = {};
  let service;

  beforeAll(() => {
    jest.doMock("../database", () => ({
      connectDatabase: async () => ({ model: () => model })
    }));
    service = require("../data-service");
  });

  test("supports combined filters on imported and schema-typed years", async () => {
    const input = [
      ...rows,
      { ...site, _id: "07", dates: [{ year: 1860, type: "built" }] },
      { ...site, _id: "08", dates: [{ year: "1950", type: "built" }] }
    ];
    model.aggregate = (pipeline) => ({
      collation: () => ({ exec: () => aggregate(input, pipeline) })
    });
    const result = await service.getAllSites(1, 10, "harbour", "landing", "1860", "east", "NS");
    expect(result).toEqual([{ ...site, _id: "01" }]);
  });

  test("every original ID remains accessible without grouping or private fields", async () => {
    model.findById = (id) => ({
      select: (keys) => ({
        exec: () => aggregate(rows.filter(row => row._id === id), [
          { $project: Object.fromEntries(keys.split(" ").map(key => [key, 1])) }
        ])[0]
      })
    });
    for (const id of ["01", "03", "06"]) {
      expect(await service.getSiteById(id)).toEqual({ ...site, _id: id });
    }
  });
});

test("groups imported numeric strings with typed records and returns JSON numbers", () => {
  const imported = {
    ...site, _id: "01", designated: "1984",
    location: { town: "Saint John", latitude: "45.2740722", longitude: "-66.0631750" }
  };
  const typed = {
    ...site, _id: "02", designated: 1984,
    location: { town: "Saint John", latitude: 45.2740722, longitude: -66.063175 }
  };
  expect(list([typed, imported])).toEqual([{ ...typed, _id: "01" }]);
});

test("keeps missing numeric fields absent and blank or null numbers distinct from zero", () => {
  const input = [
    { _id: "1", siteName: "A", location: { town: "Harbour" } },
    { _id: "2", siteName: "A", designated: "", location: { latitude: null, longitude: "" } },
    { _id: "3", siteName: "A", designated: null, location: { latitude: "", longitude: null } },
    { _id: "4", siteName: "A", designated: 0, location: { latitude: "0", longitude: 0 } }
  ];
  expect(list(input)).toEqual([
    { ...input[0], dates: [] },
    { _id: "2", siteName: "A", dates: [], designated: null, location: { latitude: null, longitude: null } },
    { _id: "4", siteName: "A", dates: [], designated: 0, location: { latitude: 0, longitude: 0 } }
  ]);
});
