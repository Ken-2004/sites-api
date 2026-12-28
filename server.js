require("dotenv").config({ quiet: true });

const { createApp } = require("./app");
const { validateEnvironment } = require("./config");
const dataService = require("./data-service");
const userService = require("./user-service");

let config;

try {
  config = validateEnvironment();
} catch (error) {
  console.error(`Startup configuration error: ${error.message}`);
  throw error;
}

const app = createApp(config);

if (!process.env.VERCEL) {
  Promise.all([dataService.initialize(), userService.connect()])
    .then(() => {
      app.listen(config.port, () => {
        console.log(`Server listening on port ${config.port}`);
      });
    })
    .catch(() => {
      console.error("Unable to initialize application services");
      process.exitCode = 1;
    });
}

module.exports = app;
