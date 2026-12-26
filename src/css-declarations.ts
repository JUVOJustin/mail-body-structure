const emptyCss: ReadonlyMap<string, string> = new Map();
const importantFlag = /!important\s*$/iu;

/** Parses an inline CSS `style` attribute into lowercase property declarations. */
export const cssDeclarations = (style: string | undefined) => {
  if (!style) {
    return emptyCss;
  }

  const values = new Map<string, string>();

  for (const declaration of style.split(";")) {
    const separator = declaration.indexOf(":");

    if (separator > 0) {
      values.set(
        declaration.slice(0, separator).trim().toLowerCase(),
        declaration
          .slice(separator + 1)
          .replace(importantFlag, "")
          .trim()
          .toLowerCase()
      );
    }
  }

  return values;
};
