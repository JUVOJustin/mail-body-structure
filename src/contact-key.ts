const directMailbox =
  /^[\p{L}\p{M}\d._%+'-]+@[\p{L}\p{M}\d.-]+\.\p{L}[\p{L}\p{M}]+$/iu;

export const canonicalAddress = (input: string) => {
  if (input.length > 512 || !input.includes("@")) {
    return;
  }

  const trimmed = input.trim();

  const value =
    /^[^<>@,;\r\n]*<(?<address>[^<>,;\s]+)>$/u.exec(trimmed)?.groups?.address ??
    trimmed;

  if (value.length > 320 || !directMailbox.test(value)) {
    return;
  }

  return value.toLowerCase();
};

const webHost =
  /^(?:https?:\/\/(?<host>[\p{L}\p{M}\d.-]+|\[[a-f\d:.]+\])|www\.[\p{L}\p{M}\d.-]+)(?=:\d+(?:[/?#]|$)|[/?#]|$)/iu;

export const isWebHostLabel = (label: string, href: string) =>
  label.includes(".") &&
  webHost.exec(href)?.groups?.host?.toLowerCase() === label.toLowerCase();

export const contactKey = (value: string) => {
  if (/^mailto:/iu.test(value)) {
    const end = value.search(/[?#]/u);
    const address = value.slice(7, end < 0 ? undefined : end);

    return directMailbox.test(address)
      ? `mailto:${address.toLowerCase()}${value.slice(7 + address.length)}`
      : value;
  }

  if (/^tel:/iu.test(value)) {
    return value.toLowerCase();
  }

  if (value.includes("@") && directMailbox.test(value)) {
    return value.toLowerCase();
  }

  return value.replace(webHost, (host) => host.toLowerCase());
};
