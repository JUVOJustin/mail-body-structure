/**
 * How certain a signature section is. A section without evidence is certain.
 *
 * - `sender`: a mailbox match alone, so the contact details may answer the mail. Keep it in
 *   authored text and quotations, and show it as uncertain.
 * - `layout`: the layout pass found a possible card or footer. Its rows were not shown before,
 *   or known rows may be sent as an answer. Treat it exactly like `sender`: keep it in authored
 *   text, show it as uncertain.
 * - `position`: template paragraphs between a card and the history, omitted like the card
 *   itself.
 * - `recurring`: another message of the same sender ends with the same block, it holds
 *   signature elements and it is tied to the sender. Its rows were not shown before, so keep it
 *   in authored text like `layout`. It is more likely a signature than `layout`, and still
 *   inferred.
 */
export type SignatureEvidence = "sender" | "layout" | "position" | "recurring";

/** Whether a signature section stays in the authored text of its message. */
export const keepsAuthoredText = (evidence?: SignatureEvidence) =>
  evidence === "sender" || evidence === "layout" || evidence === "recurring";
