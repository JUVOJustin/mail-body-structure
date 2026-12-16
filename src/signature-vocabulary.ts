const vocabulary = [
  [
    [
      "مع خالص التحية",
      "مع أطيب التحيات",
      "مع التحية",
      "مع وافر التحية",
      "مع فائق الاحترام",
      "وتفضلوا بقبول فائق الاحترام",
      "وتفضلوا بقبول فائق الاحترام والتقدير",
      "تفضلوا بقبول فائق الاحترام",
      "وتقبلوا فائق الاحترام",
      "تحياتي",
    ],
    ["إشعار السرية", "إشعار الخصوصية"],
  ],

  [["শুভেচ্ছান্তে"], ["গোপনীয়তা নীতি"]],

  [
    [
      "顺祝商祺",
      "順祝商祺",
      "顺颂商祺",
      "順頌商祺",
      "顺颂时祺",
      "祝好",
      "此致",
      "敬礼",
      "敬禮",
      "此致敬礼",
      "此致敬禮",
    ],
    ["保密声明", "保密聲明", "隐私政策", "隱私政策"],
  ],

  [
    ["s pozdravem"],
    ["upozornění na důvěrnost", "zásady ochrany osobních údajů"],
  ],

  [
    ["med venlig hilsen", "med vennlig hilsen", "med vänliga hälsningar"],
    ["privatlivspolitik", "personvernerklæring", "integritetspolicy"],
  ],

  [
    ["met vriendelijke groet", "met vriendelijke groeten", "hoogachtend"],
    ["privacyverklaring", "vertrouwelijkheidsverklaring"],
  ],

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

  [["ystävällisin terveisin", "terveisin"], ["tietosuojaseloste"]],

  [
    ["cordialement", "bien cordialement", "sincères salutations"],
    [
      "mentions légales",
      "avis de confidentialité",
      "politique de confidentialité",
    ],
  ],

  [
    ["bis bald"],
    ["impressum", "agb", "haftungsausschluss", "datenschutzhinweis"],
  ],

  [
    ["με εκτίμηση", "με φιλικούς χαιρετισμούς"],
    ["δήλωση εμπιστευτικότητας", "πολιτική απορρήτου"],
  ],

  [
    ["בברכה", "בברכה רבה"],
    ["הודעת סודיות", "מדיניות פרטיות"],
  ],

  [
    ["सादर", "सादर धन्यवाद"],
    ["गोपनीयता सूचना", "गोपनीयता नीति"],
  ],

  [["üdvözlettel", "tisztelettel"], ["adatvédelmi tájékoztató"]],

  [
    ["hormat kami", "salam hormat"],
    ["pemberitahuan kerahasiaan", "kebijakan privasi"],
  ],

  [
    ["cordiali saluti", "distinti saluti"],
    ["informativa sulla privacy", "avviso di riservatezza"],
  ],

  [
    [
      "敬具",
      "よろしくお願いいたします",
      "よろしくお願い致します",
      "よろしくお願いします",
      "何卒よろしくお願いいたします",
      "引き続きよろしくお願いいたします",
      "今後ともよろしくお願いいたします",
    ],
    ["機密保持に関する注意事項", "プライバシーポリシー"],
  ],

  [[], ["개인정보 처리방침", "개인정보처리방침"]],

  [["با احترام", "با تقدیم احترام"], ["سیاست حفظ حریم خصوصی"]],

  [
    ["pozdrawiam", "z poważaniem", "pozdrawiam serdecznie"],
    ["nota prawna", "polityka prywatności"],
  ],

  [
    ["atenciosamente", "com os melhores cumprimentos"],
    ["aviso de confidencialidade", "política de privacidade"],
  ],

  [["cu stimă", "cu respect"], ["notificare privind confidențialitatea"]],

  [
    ["с уважением", "с наилучшими пожеланиями"],
    ["уведомление о конфиденциальности", "политика конфиденциальности"],
  ],

  [
    ["saludos", "saludos cordiales", "atentamente"],
    ["aviso legal", "aviso de confidencialidad", "política de privacidad"],
  ],

  [["ขอแสดงความนับถือ"], ["นโยบายความเป็นส่วนตัว"]],

  [
    ["saygılarımla", "saygılarımızla"],
    ["gizlilik bildirimi", "gizlilik politikası"],
  ],

  [["з повагою", "з найкращими побажаннями"], ["політика конфіденційності"]],

  [["trân trọng", "trân trọng kính chào"], ["chính sách bảo mật"]],
] as const;

const escaped = (text: string) =>
  text.replaceAll(/[.*+?^${}()|[\]\\]/gu, "\\$&");

const linePattern = (terms: readonly string[]) => {
  const alternatives = terms.map((term) =>
    escaped(term).replaceAll(" ", "\\s+")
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

const longestWord = (term: string) => {
  let longest = "";

  for (const word of term.split(" ")) {
    if (word.length > longest.length) {
      longest = word;
    }
  }

  return longest;
};

/** The longest word of every localized closing, as patterns: a closing holds its word. */
export const localizedClosingWords = vocabulary.flatMap(([terms]) =>
  terms.map((term) => escaped(longestWord(term)))
);

export const hasLocalizedLegalHeading = (line: string) =>
  matchesLine(line, legalHeadings);
