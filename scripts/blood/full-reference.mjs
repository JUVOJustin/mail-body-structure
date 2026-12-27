import * as body from "../../dist/body.js";
import * as html from "../../dist/html.js";
import * as mail from "../../dist/index.js";
import * as mentions from "../../dist/mentions.js";
import { convert } from "./convert-reference.mjs";

const modules = { mail, html, body, mentions };

export const full = (value, { module, method, args }) =>
  module === "convert"
    ? convert(value, args)
    : modules[module][method](value, args);
