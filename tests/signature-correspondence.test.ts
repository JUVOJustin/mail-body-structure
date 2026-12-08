import assert from "node:assert/strict";

import { test } from "vitest";

import { parseMailBody, renderMailBody } from "../src/body.ts";
import { parseEmailBody } from "../src/index.ts";

interface Letter {
  label: string;
  body: string;
  signature?: string;
  senderAddress?: string;
  rich?: "html" | "markdown";
}

// Original fictional correspondence. Sources describe the writing conventions,
// never the people, addresses, contact cards, proposals or instructions below.
// The OQLF distinguishes the request from the sender's name, role and contact details.
// https://vitrinelinguistique.oqlf.gouv.qc.ca/24947/la-redaction-et-la-communication/redaction-administrative-et-commerciale/correspondance/courriel/bloc-signature-dans-le-courriel
const french: Letter[] = [
  {
    body: "Bonjour Léa,\n\nLes panneaux sont bien arrivés ce matin. Il manque deux attaches dans le petit colis. Pourriez-vous les joindre à la prochaine livraison ?",
    label:
      "FR: acknowledgement of a delivery, signed by the workshop coordinator",
    signature:
      "Bien cordialement,\nCamille Vernier\nCoordination des ateliers\ncamille@argile.example\n+33 1 00 00 00 00",
  },
  {
    body: "Bonjour Madame,\n\nVous trouverez en pièce jointe l’attestation demandée pour l’exposition. Elle couvre également la journée de montage.",
    label: "FR: a sender's automatic footer on an insurance certificate",
    rich: "html",
    senderAddress: "malo@verriere.example",
    signature:
      "Malo Darnel\nRégie des collections\nmalo@verriere.example\n+33 1 00 00 00 01",
  },
  {
    body: "Bonjour Romain,\n\nJ’ai retrouvé la fiche qui accompagnait la toile avant son départ. Je te recopie ce qui figure au dos.\n\nÉlise Brume\nAtelier des Pigments\naccueil@pigments.example\n+33 1 00 00 00 02\nhttps://pigments.example\nMentions légales",
    label: "FR: the restorer named in a handwritten catalogue",
    rich: "html",
    senderAddress: "archives@verriere.example",
  },
  {
    body: "Bonjour Anne,\n\nLe transporteur propose lundi entre neuf et onze heures ou jeudi après le déjeuner. Il faut choisir un seul créneau pour les deux caisses. Voici la page qu’il m’a transmise.\n\nhttps://navette.example/reservation\n\nSi aucun horaire ne convient, je peux garder les caisses jusqu’à vendredi.",
    label: "FR: two competing delivery windows and the carrier's booking page",
  },
  {
    body: "Bonjour,\n\nLe formulaire du courtier affiche encore l’ancien bureau. J’ai relevé les informations telles qu’elles apparaissent à l’écran.\n\n[cid:abri]\nSolène Rivière\nService des prêts\nprets@abri.example\n+33 1 00 00 00 03\nhttps://abri.example/pret\nAvis de confidentialité\n\nMerci de remplacer uniquement le numéro de téléphone et de me renvoyer une épreuve avant publication.",
    label: "FR: instructions following a broker's notice",
  },
];

// The UN Ombudsman's Arabic guidance separates the request, courteous closing and signature.
// https://www.un.org/ombudsman/ar/resources/tips/email-exchanges
const arabic: Letter[] = [
  {
    body: "الأستاذة هدى المحترمة،\n\nالسلام عليكم. وصلتنا الصناديق الثلاثة صباح اليوم. يمكن للسائق استلام العبوات الفارغة من البوابة الشرقية بعد الساعة الثانية. هل يناسبكم هذا الموعد؟",
    label: "AR: a lab manager confirms the collection time",
    rich: "markdown",
    signature:
      "مع أطيب التحيات،\nريم نوار\nمسؤولة المختبر\nreem@nada.example\n+966 11 000 0000",
  },
  {
    body: "مرحباً يا سارة،\n\nراجعت النسخة الجديدة من الكتيب. أصبح ترتيب الصفحات صحيحاً، ويمكنكم الآن طباعة عشرين نسخة للورشة.",
    label: "AR: the sender signs a revision to the printing order",
    senderAddress: "nabil@waraq.example",
    signature: "نبيل غيث\nقسم المطبوعات\nnabil@waraq.example\n+966 11 000 0001",
  },
  {
    body: "السلام عليكم يا مريم،\n\nوجدت على الصندوق المرتجع ملصقاً يحمل اسم الورشة التي أصلحت المضخة العام الماضي. أنقل لك ما عليه حتى تتمكني من متابعة الضمان.\n\nليلى بدر\nورشة الندى\nrepairs@nada.example\n+966 11 000 0002\nhttps://nada.example\nإشعار الخصوصية",
    label: "AR: a supplier's card from the label on a returned box",
    senderAddress: "stores@waraq.example",
  },
  {
    body: "فريق التدريب المحترم،\n\nأقترح حجز القاعة الصغيرة صباح الثلاثاء للتجربة الأولى. أما العرض العام فيحتاج إلى القاعة الكبيرة عصر الخميس. أرسلت الإدارة رابطين منفصلين للحجز.\n\nhttps://majlis.example/small\nhttps://majlis.example/large\n\nأخبروني أي يوم تفضلون كي أرتب وصول المعدات.",
    label: "AR: a proposal with a reservation link for each room",
    rich: "markdown",
  },
  {
    body: "مرحباً خالد،\n\nعند فتح صفحة التسجيل ظهرت بيانات فرع آخر بدلاً من بيانات فرعنا. نسختها من الشاشة.\n\nمكتب الحجوزات\nbooking@madar.example\n+966 11 000 0003\nhttps://madar.example\nإشعار السرية\n\nيرجى إبقاء الحساب مفتوحاً إلى أن ننتهي من مراجعة سجل التعديلات.",
    label: "AR: instructions after an account card from a registration screen",
  },
];

// Osaka University's academic email guide models proposing or accepting a meeting time.
// https://plaza.cme.osaka-u.ac.jp/2024/11/20/essay09/
// Kogakuin University's handbook places the sender's signature after the body.
// https://www.kogakuin.ac.jp/career/guide_101.html
const japanese: Letter[] = [
  {
    body: "森先生\n\nお世話になっております。計測室の水野です。来月の機材貸出について、木曜の午前に十五分ほどご相談できますでしょうか。午後でしたら三時以降に伺えます。",
    label: "JA: arranging a meeting about an equipment loan",
    signature:
      "よろしくお願いいたします。\n水野 澪\n計測室\nmizuno@aoba.example\n+81 3 0000 0000",
  },
  {
    body: "設営ご担当者様\n\n昨日お送りした図面では、受付の位置が旧館側になっていました。修正版を添付しますので、当日はこちらをお使いください。",
    label: "JA: an automatic footer on the sender's correction to a drawing",
    rich: "markdown",
    senderAddress: "sorano@hibari.example",
    signature: "空野 律\n展示企画室\nsorano@hibari.example\n+81 3 0000 0001",
  },
  {
    body: "川原さん\n\n倉庫で前回の点検票が見つかりました。予備の鍵を預けた会社は、裏面の押印欄によるとこちらです。\n\n朝倉 凪\n設備管理室\nasakura@akari.example\n+81 3 0000 0002\nhttps://akari.example\nプライバシーポリシー",
    label: "JA: the contractor on an old inspection certificate",
    rich: "markdown",
  },
  {
    body: "調達課の皆様\n\n先方から、会場費に照明も含める案が届きました。下見には予約が必要です。仮予約の期限は水曜日までとのことです。\n\nhttps://yoyaku.example/preview\n\n費用について合意できるまでは、本予約に進まないようお願いします。",
    label: "JA: a bid with a booking link pending agreement on price",
  },
  {
    body: "編集部の皆様\n\n案内冊子の最終ページに載せる窓口をお送りします。\n\n森下 泉\n総合案内室\nannai@kohaku.example\n+81 3 0000 0003\nhttps://kohaku.example\nプライバシーポリシー\n\n電話番号は一行で収めてください。校正紙は明日の午前中にいただけると助かります。",
    label:
      "JA: instructions after the contact block to be printed in a brochure",
  },
];

const letters = [...french, ...arabic, ...japanese];

test.each(letters)(
  "$label (source offsets)",
  ({ body, senderAddress, signature }) => {
    const authored = signature ? `${body}\n\n` : body;
    const source = authored + (signature ?? "");

    const expected = [
      { end: authored.length, start: 0, type: "message", value: authored },
    ];

    if (signature) {
      expected.push({
        end: source.length,
        start: authored.length,
        type: "signature",
        value: signature,
      });
    }

    assert.deepEqual(
      parseEmailBody(source, { senderAddress }).children,
      expected
    );
  }
);

test.each(letters.filter(({ rich }) => rich !== undefined))(
  "$label ($rich)",
  ({ body, rich, senderAddress, signature }) => {
    assert.ok(rich);
    const source = [body, signature].filter(Boolean).join("\n\n");
    const rows = source.split("\n").filter(Boolean);

    const value =
      rich === "html"
        ? rows.map((row) => `<p>${row}</p>`).join("")
        : rows.join("\n\n");

    const doc = parseMailBody({ format: rich, senderAddress, value });

    // Compare authored and signed paragraphs independently, including contact
    // details that must stay readable. Paragraph spacing varies with the reader.
    const isFooter = (node: (typeof doc.children)[number]) =>
      node.type === "element" && node.tag === "signature";

    const paragraphs = (nodes: typeof doc.children) =>
      renderMailBody({ children: nodes, type: "document" }, { format: "text" })
        .trim()
        .split(/\n+/u);

    const footers = doc.children.filter(isFooter);
    assert.equal(footers.length, Number(Boolean(signature)));
    assert.deepEqual(
      paragraphs(doc.children.filter((node) => !isFooter(node))),
      body.split("\n").filter(Boolean)
    );

    if (signature) {
      assert.deepEqual(paragraphs(footers[0].children), signature.split("\n"));
    }
  }
);
