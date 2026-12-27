import { parseMailBody, renderMailBody } from "../../dist/body.js";

export const convert = (value, { input: format, output, ...options }) =>
  renderMailBody(parseMailBody({ format, value }, options), { format: output });
