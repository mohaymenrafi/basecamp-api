import "dotenv/config";
import "./db/register-plugins.ts";
import app from "./app.ts";

import { connectDB } from "./db/index.ts";
import { env } from "./env.ts";

const port = env.PORT || 8000;

connectDB()
  .then(() => {
    app.listen(port, () => {
      console.log(`Example app listening on port ${port}`);
    });
  })
  .catch((error) => {
    console.error("MongoDB connection error", error);
  });
