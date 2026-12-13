import assert from "node:assert/strict";

import { test } from "vitest";

import { parseEmailBody } from "../src/index.ts";

const contacts = ["lab@quartz.example", "+1 (202) 555-0163"];

test.each([
  ["Bengali", "শুভেচ্ছান্তে,", "নীলা সেন", "গোপনীয়তা নীতি"],
  ["Czech", "S pozdravem,", "Klára Modrá", "Zásady ochrany osobních údajů"],
  ["Danish", "Med venlig hilsen", "Liv Dal", "Privatlivspolitik"],
  ["Dutch", "Hoogachtend,", "Roos Meer", "Privacyverklaring"],
  ["English", "Yours sincerely,", "Fern Reed", "Disclaimer"],
  ["Finnish", "Ystävällisin terveisin", "Helmi Salo", "Tietosuojaseloste"],
  [
    "French",
    "Sincères salutations",
    "Élise Brume",
    "Politique de confidentialité",
  ],
  ["French (short)", "Cordialement,", "Élise Brume", "Mentions légales"],
  ["German", "Mit besten Grüßen", "Mira Linden", "Impressum"],
  ["Hungarian", "Üdvözlettel,", "Fodor Mira", "Adatvédelmi tájékoztató"],
  ["Italian", "Distinti saluti,", "Livia Riva", "Informativa sulla privacy"],
  ["Norwegian", "Med vennlig hilsen", "Eli Vik", "Personvernerklæring"],
  ["Persian", "با احترام،", "مینا مهر", "سیاست حفظ حریم خصوصی"],
  ["Polish", "Z poważaniem,", "Łucja Wrona", "Nota prawna"],
  ["Polish (short)", "Pozdrawiam,", "Łucja Wrona", "Polityka prywatności"],
  [
    "Portuguese",
    "Com os melhores cumprimentos,",
    "Inês Luz",
    "Aviso de confidencialidade",
  ],
  [
    "Romanian",
    "Cu stimă,",
    "Mara Nor",
    "Notificare privind confidențialitatea",
  ],
  ["Spanish", "Atentamente,", "Inés Arroyo", "Aviso legal"],
  [
    "Spanish (courteous)",
    "Saludos cordiales,",
    "Inés Arroyo",
    "Aviso de confidencialidad",
  ],
  ["Thai", "ขอแสดงความนับถือ", "มาลี", "นโยบายความเป็นส่วนตัว"],
  ["Turkish", "Saygılarımla,", "Ece Bulut", "Gizlilik bildirimi"],
  ["Ukrainian", "З повагою,", "Марта Ясна", "Політика конфіденційності"],
  ["Vietnamese", "Trân trọng,", "Lê Minh", "Chính sách bảo mật"],
  ["Arabic", "مع خالص التحية،", "ريم نوار", "إشعار السرية:"],
  ["Chinese", "順祝商祺！", "雲星", "保密聲明："],
  [
    "Greek",
    "Με εκτίμηση,".normalize("NFD"),
    "Ίριδα Νέφους",
    "Δήλωση εμπιστευτικότητας:",
  ],
  ["Hebrew", "בברכה,", "טל שקד", "הודעת סודיות:"],
  ["Hindi", "सादर।", "किरण वन", "गोपनीयता सूचना:"],
  ["Indonesian", "Hormat kami,", "Sari Awan", "Pemberitahuan kerahasiaan:"],
  ["Japanese", "よろしくお願いいたします。", "森 葵", "プライバシーポリシー"],
  [
    "Russian",
    "С уважением,",
    "Ирина Лунная",
    "Уведомление о конфиденциальности:",
  ],
  ["Swedish", "Med vänliga hälsningar,", "Liv Löv", "Integritetspolicy:"],
])(
  "keeps the complete %s closing and legal heading in the signature",
  (_language, closing, name, heading) => {
    const body = "The samples arrived.\n\n";
    const signature = [closing, name, ...contacts, heading].join("\n");

    assert.deepEqual(
      parseEmailBody(body + signature).children.map(({ type, value }) => [
        type,
        value,
      ]),
      [
        ["message", body],
        ["signature", signature],
      ]
    );
  }
);

test("terms embedded in an instruction or a question remain authored", () => {
  const opening = [
    "Bitte übersetze die folgende Formulierung.",
    "",
    "Переведите выражение «с уважением».",
    "Ирина Лунная",
    ...contacts,
    "",
  ].join("\n");

  const footer = ["敬具", "森 葵", ...contacts, ""].join("\n");
  const question = "プライバシーポリシーをいつ公開しますか？";

  assert.deepEqual(
    parseEmailBody(opening + footer + question, {
      from: contacts[0],
    }).children.map(({ type, value }) => [type, value]),
    [
      ["message", opening],
      ["signature", footer],
      ["message", question],
    ]
  );
});

test("uses a name on the closing line with direct contact fields", () => {
  for (const [closing, notice] of [
    ["김하늘 드림", "개인정보 처리방침"],
    ["Grüße, Mira", "Impressum"],
  ]) {
    const body = "✓\n\n";
    const signature = [closing, ...contacts, notice].join("\n");
    assert.deepEqual(
      parseEmailBody(body + signature).children.map(({ type, value }) => [
        type,
        value,
      ]),
      [
        ["message", body],
        ["signature", signature],
      ]
    );
  }
});
