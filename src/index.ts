import "./db/register-plugins.ts";
import dotenv from "dotenv";
import app from "./app.ts";

import { connectDB } from "./db/index.ts";

dotenv.config({
  path: "./.env",
});

const port = process.env.PORT || 8000;

connectDB()
  .then(() => {
    app.listen(port, () => {
      console.log(`Example app listening on port ${port}`);
    });
  })
  .catch((error) => {
    console.error("MongoDB connection error", error);
  });
