import mongoose from "mongoose";
import { toJSONPlugin } from "./to-json.plugin.ts";

mongoose.plugin(toJSONPlugin);
