const request = require("supertest");

let mongoose;
let log;
let connect;
let app;

beforeEach(() => {
  jest.resetModules();
  jest.replaceProperty(process, "env", {
    ...process.env, VERCEL: "1", MONGO_URL: "not-a-real-uri", JWT_SECRET: "test-only"
  });
  mongoose = require("mongoose");
  connect = jest.spyOn(mongoose, "connect").mockRejectedValue(new Error("unexpected connection"));
  log = jest.spyOn(console, "error").mockImplementation(() => {});
  app = require("../server");
});

afterEach(() => jest.restoreAllMocks());

test("serverless liveness, rejected credentials and invalid requests need no database", async () => {
  await request(app).get("/").expect(200);
  await request(app).get("/api/user/favourites").expect(401);
  await request(app).get("/api/sites?page=0&perPage=10").expect(400);
  expect(connect).not.toHaveBeenCalled();
});

test("concurrent services share one pool and register separate models", async () => {
  const model = jest.fn((name) => ({ name }));
  connect.mockResolvedValue({ connection: { model } });
  const sites = require("../data-service");
  const users = require("../user-service");

  await Promise.all([sites.initialize(), users.connect(), sites.initialize(), users.connect()]);
  expect(connect).toHaveBeenCalledTimes(1);
  expect(model).toHaveBeenCalledTimes(2);
  expect(model).toHaveBeenCalledWith("sites", require("../modules/siteSchema"));
  expect(model).toHaveBeenCalledWith("users", require("../modules/userSchema"));
});

test.each([
  [{ code: "ENOTFOUND" }, "lookup"],
  [{ code: 18 }, "access"],
  [{ cause: { code: "ETIMEDOUT" } }, "network"],
  [{ name: "MongoParseError" }, "configuration"],
  [{ name: "MongooseServerSelectionError" }, "unreachable"],
  [{ name: "private metadata", code: "private code" }, "unknown"]
])("a connection failure logs only an approved category (%s)", async (details, label) => {
  connect.mockRejectedValue(Object.assign(new Error("private details"), details));
  const response = await request(app).get("/api/sites?page=1&perPage=10").expect(503);
  expect(response.body).toEqual({ error: { message: "Service temporarily unavailable" } });
  expect(log.mock.calls).toEqual([["Service initialization failed: " + label]]);
});

test("failed startup backs off across services and retries once on later demand", async () => {
  const now = jest.spyOn(Date, "now").mockReturnValue(1_000);
  const sites = require("../data-service");
  const users = require("../user-service");
  const offline = { status: 503, message: "Service temporarily unavailable" };
  await expect(sites.initialize()).rejects.toMatchObject(offline);
  now.mockReturnValue(15_999);
  await expect(users.connect()).rejects.toMatchObject(offline);
  expect(connect).toHaveBeenCalledTimes(1);
  expect(log).toHaveBeenCalledTimes(1);

  now.mockReturnValue(16_000);
  const model = jest.fn(() => ({}));
  connect.mockResolvedValue({ connection: { model } });
  await Promise.all([sites.initialize(), users.connect()]);
  expect(connect).toHaveBeenCalledTimes(2);
  expect(model).toHaveBeenCalledTimes(2);
});
