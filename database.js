const mongoose = require("mongoose");
const { AppError } = require("./errors");

const RETRY_DELAY_MS = 15_000;
let pending;
let retryAfter = 0;

// Use only fixed labels. Driver text, hosts, stack traces and connection
// strings must never be included in logs or sent to visitors.
function classifyFailure(error) {
  for (const cause of [error, error?.cause]) {
    if (!cause) continue;
    if (["ENOTFOUND", "ENODATA", "EAI_AGAIN", "ESERVFAIL"].includes(cause.code)) return "lookup";
    if ([13, 18].includes(cause.code)) return "access";
    if (["ECONNREFUSED", "ECONNRESET", "ETIMEDOUT", "ENETUNREACH"].includes(cause.code)) return "network";
    if (["MongoParseError", "MongoInvalidArgumentError"].includes(cause.name)) return "configuration";
  }
  if (["MongooseServerSelectionError", "MongoServerSelectionError"].includes(error?.name)) {
    return "unreachable";
  }
  return "unknown";
}

async function connectDatabase() {
  if (Date.now() < retryAfter) throw new AppError("Service temporarily unavailable", 503);

  // Both models use the same URI. Share a single connection and let a
  // subsequent request retry after an outage, without a background loop.
  if (!pending) {
    pending = mongoose.connect(process.env.MONGO_URL)
      .then((instance) => instance.connection)
      .catch((error) => {
        pending = undefined;
        retryAfter = Date.now() + RETRY_DELAY_MS;
        console.error("Service initialization failed: " + classifyFailure(error));
        throw new AppError("Service temporarily unavailable", 503);
      });
  }

  return pending;
}

module.exports = { connectDatabase };
