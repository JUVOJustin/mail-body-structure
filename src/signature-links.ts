import { contactKey, isWebHostLabel } from "./contact-key.ts";
import { mentionFromLink } from "./mentions.ts";

const addressInLabel = /[\p{L}\p{M}\d.!#$%&'*+/=?^_`{|}~-]+@[\p{L}\d.-]+/gu;
const displayedPhone = /^[\p{Nd}\s+()./-]+$/u;

/** Whether text is an image that the HTML footer projection wrote, with or without a size. */
export const isProjectedImage = (text: string) =>
  /^!\[image\]\(cid:image(?:#size=\d+x\d+)?\)$/u.test(text);

// The visible text and original href stay in the document. Only the destination
// can provide a mailbox for scoring ownership; an arbitrary link label cannot.
export const signatureLinkText = (label: string, href: string) => {
  // The address pattern backtracks over a long run without a mailbox sign, so the label length is capped.
  if (label.length > 2048) {
    return label;
  }

  // Match the same visible aliases the contact scorer can recognize after width normalization.
  const comparable = /[\u3000\uFF01-\uFFEF]/u.test(label)
    ? label.normalize("NFKC")
    : label;

  const cleanLabel = comparable.includes("@")
    ? comparable
        .replaceAll(/[\u061C\u200E\u200F\u2066-\u2069]/gu, "")
        .replaceAll(addressInLabel, "")
        .trim()
    : label;

  let target = href;

  if (/^mailto:/iu.test(href)) {
    const mailbox = mentionFromLink("@contact", href);
    target = mailbox?.kind === "mailbox" ? mailbox.address : "";
  } else if (/^tel:/iu.test(href) && displayedPhone.test(label.trim())) {
    return target;
  }

  if (isProjectedImage(cleanLabel.trim())) {
    return /^(?:tel|mailto):/iu.test(href) ? target : cleanLabel;
  }

  if (isWebHostLabel(cleanLabel.trim(), target)) {
    return target;
  }

  if (!target || contactKey(cleanLabel.trim()) === contactKey(target)) {
    return cleanLabel;
  }

  return cleanLabel.trim() ? `${cleanLabel} ${target}` : target;
};
