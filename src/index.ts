import dotenv from "dotenv";
import app from "./app.ts";

dotenv.config({
  path: "./.env",
});

const port = process.env.PORT || 8000;

app.listen(port, () => {
  console.log(`Example app listening on port ${port}`);
});
