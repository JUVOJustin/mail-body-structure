// Each row pairs common closing lines with legal headings in the same language.
// Contact and layout evidence still decide whether the text is a signature.
const vocabulary = [
  // Arabic
  [
    ["مع خالص التحية", "مع أطيب التحيات"],
    ["إشعار السرية", "إشعار الخصوصية"],
  ],
  // Bengali
  [["শুভেচ্ছান্তে"], ["গোপনীয়তা নীতি"]],
  // Chinese (simplified and traditional)
  [
    ["顺祝商祺", "順祝商祺", "祝好", "此致敬礼", "此致敬禮"],
    ["保密声明", "保密聲明", "隐私政策", "隱私政策"],
  ],
  // Czech
  [
    ["s pozdravem"],
    ["upozornění na důvěrnost", "zásady ochrany osobních údajů"],
  ],
  // Danish, Norwegian and Swedish
  [
    ["med venlig hilsen", "med vennlig hilsen", "med vänliga hälsningar"],
    ["privatlivspolitik", "personvernerklæring", "integritetspolicy"],
  ],
  // Dutch
  [
    ["met vriendelijke groet", "met vriendelijke groeten", "hoogachtend"],
    ["privacyverklaring", "vertrouwelijkheidsverklaring"],
  ],
  // English
  [
    [
      "best",
      "best regards",
      "kind regards",
      "warm regards",
      "cheers",
      "sincerely",
      "yours sincerely",
      "yours faithfully",
    ],
    ["privacy policy", "disclaimer", "confidentiality notice"],
  ],
  // Finnish
  [["ystävällisin terveisin", "terveisin"], ["tietosuojaseloste"]],
  // French
  [
    ["cordialement", "bien cordialement", "sincères salutations"],
    [
      "mentions légales",
      "avis de confidentialité",
      "politique de confidentialité",
    ],
  ],
  // German's inflected closings use a separate pattern.
  [
    ["bis bald"],
    ["impressum", "agb", "haftungsausschluss", "datenschutzhinweis"],
  ],
  // Greek
  [
    ["με εκτίμηση", "με φιλικούς χαιρετισμούς"],
    ["δήλωση εμπιστευτικότητας", "πολιτική απορρήτου"],
  ],
  // Hebrew
  [
    ["בברכה", "בברכה רבה"],
    ["הודעת סודיות", "מדיניות פרטיות"],
  ],
  // Hindi
  [
    ["सादर", "सादर धन्यवाद"],
    ["गोपनीयता सूचना", "गोपनीयता नीति"],
  ],
  // Hungarian
  [["üdvözlettel", "tisztelettel"], ["adatvédelmi tájékoztató"]],
  // Indonesian
  [
    ["hormat kami", "salam hormat"],
    ["pemberitahuan kerahasiaan", "kebijakan privasi"],
  ],
  // Italian
  [
    ["cordiali saluti", "distinti saluti"],
    ["informativa sulla privacy", "avviso di riservatezza"],
  ],
  // Japanese
  [
    ["敬具", "よろしくお願いいたします", "何卒よろしくお願いいたします"],
    ["機密保持に関する注意事項", "プライバシーポリシー"],
  ],
  // Korean sign-offs can carry the sender's name on the same line.
  [[], ["개인정보 처리방침", "개인정보처리방침"]],
  // Persian
  [["با احترام", "با تقدیم احترام"], ["سیاست حفظ حریم خصوصی"]],
  // Polish
  [
    ["pozdrawiam", "z poważaniem", "pozdrawiam serdecznie"],
    ["nota prawna", "polityka prywatności"],
  ],
  // Portuguese
  [
    ["atenciosamente", "com os melhores cumprimentos"],
    ["aviso de confidencialidade", "política de privacidade"],
  ],
  // Romanian
  [["cu stimă", "cu respect"], ["notificare privind confidențialitatea"]],
  // Russian
  [
    ["с уважением", "с наилучшими пожеланиями"],
    ["уведомление о конфиденциальности", "политика конфиденциальности"],
  ],
  // Spanish
  [
    ["saludos", "saludos cordiales", "atentamente"],
    ["aviso legal", "aviso de confidencialidad", "política de privacidad"],
  ],
  // Thai
  [["ขอแสดงความนับถือ"], ["นโยบายความเป็นส่วนตัว"]],
  // Turkish
  [
    ["saygılarımla", "saygılarımızla"],
    ["gizlilik bildirimi", "gizlilik politikası"],
  ],
  // Ukrainian
  [["з повагою", "з найкращими побажаннями"], ["політика конфіденційності"]],
  // Vietnamese
  [["trân trọng", "trân trọng kính chào"], ["chính sách bảo mật"]],
] as const;

// Compile literal phrases once. Each language contributes complete lines.
const linePattern = (terms: readonly string[]) => {
  const alternatives = terms.map((term) =>
    term.replaceAll(/[.*+?^${}()|[\]\\]/gu, "\\$&").replaceAll(" ", "\\s+")
  );

  return new RegExp(
    `^(?:${alternatives.join("|")})\\s*[,!.:،۔。！：，।]?$`,
    "iu"
  );
};

const closings = linePattern(vocabulary.flatMap(([terms]) => [...terms]));

const legalHeadings = linePattern(
  vocabulary.flatMap(([, terms]) => [...terms])
);

const matchesLine = (line: string, terms: RegExp) =>
  line.length <= 80 && terms.test(line.normalize("NFC"));

export const hasLocalizedClosing = (line: string) =>
  matchesLine(line, closings);

export const hasLocalizedLegalHeading = (line: string) =>
  matchesLine(line, legalHeadings);
