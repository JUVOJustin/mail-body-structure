import { describe, expect, test } from "vitest";

import {
  createMailThreads,
  keepsAuthoredText,
  parseEmailBody,
} from "../src/index.ts";
import type { MailDocument } from "../src/index.ts";

// Authored text that stays visible to callers: message sections plus folded signatures.
const visibleAuthoredText = (doc: MailDocument) =>
  doc.children
    .filter(
      (section) =>
        section.type === "message" ||
        (section.type === "signature" &&
          keepsAuthoredText(section.signatureEvidence))
    )
    .map((section) => section.value)
    .join("");

// Text that is strictly hidden (removed from authored text): quotes and hidden signatures.
const hiddenText = (doc: MailDocument) =>
  doc.children
    .filter(
      (section) =>
        section.type === "quote" ||
        (section.type === "signature" &&
          !keepsAuthoredText(section.signatureEvidence))
    )
    .map((section) => section.value)
    .join("");

const messageOnlyText = (doc: MailDocument) =>
  doc.children
    .filter((section) => section.type === "message")
    .map((section) => section.value)
    .join("");

const misdeliveryNotice =
  "Our workshop treats the contents of this message as confidential. Quillfield may retain legal privilege over any enclosed drawings. If you have received it by mistake, please let us know by replying to the workshop and delete every copy. The drawings must remain private.";

describe("scoring improvements", () => {
  test.each([
    "This email and any attachments are confidential and may be privileged. If you have received this email in error, please notify the sender and delete it.",
    "The information in this e-mail is confidential. If you are not the addressee, please delete it and inform the sender.",
    misdeliveryNotice,
    "This email is confidential. If you received it by mistake, notify the sender and delete it. Please send time-sensitive correspondence by post as our email is not monitored for deadlines. Internet transmission is not guaranteed.",
    "This email is confidential. If you have received it by mistake, please notify the sender. Please transmit urgent notices by facsimile.",
    "This e-mail may contain confidential information. Should you have received this e-mail by mistake, please inform the sender.",
    "Niniejsza wiadomość jest poufna. Jeśli otrzymali ją Państwo przez pomyłkę, proszę powiadomić nadawcę i usunąć wiadomość.",
    "Diese Nachricht ist vertraulich. Falls Sie nicht der richtige Adressat sind oder diese Nachricht irrtümlich erhalten haben, löschen Sie sie bitte.",
  ])(
    "a misdelivery notice follows a signed card as a position signature (%s)",
    (notice) => {
      const from = "nora.vale@quillfield.example";
      const body = `The shipment arrived.\n\nBest regards,\nNora Vale\nQuillfield Ltd\nPhone: +44 20 7946 0811\n${from}\n\n${notice}`;
      const doc = parseEmailBody(body, { from });

      expect(doc.children.at(-1)).toMatchObject({
        signatureEvidence: "position",
        type: "signature",
        value: expect.stringContaining(notice),
      });
    }
  );

  test("a notice between the company and newsletter keeps the whole recurring card together", () => {
    const from = "nora.vale@quillfield.example";

    const card = [
      "Viele Grüße",
      "Nora Vale",
      "T +49 30 5550 1411",
      "Technische Leiterin",
      "![Quillfield](cid:logo)",
      "Quillfield Werkzeuge GmbH & Co. KG",
      misdeliveryNotice,
      "[Newsletter](https://quillfield.example/newsletter)",
      "-----------------------",
      "Amtsgericht Sonnental",
      "HRA 12345",
      "HRB 67890",
      "Geschäftsführer: Kai Lind",
    ].join("\n");

    const messages = [
      "Die Lieferung ist da.",
      "Der Entwurf ist fertig.",
      "Wir treffen uns am Montag.",
    ].map((text, index) => ({
      author: "Nora Vale",
      body: `${text}\n\n${card}`,
      from,
      id: String(index),
      text,
    }));

    const threads = createMailThreads(messages);

    for (const { body, id, text } of messages) {
      const doc = parseEmailBody(body, { from, thread: threads.get(id) });

      expect(messageOnlyText(doc).trim()).toBe(text);
      expect(
        doc.children
          .filter((section) => section.type === "signature")
          .map((section) => section.value)
          .join("")
          .trim()
      ).toBe(card);
    }
  });

  test.each([
    "This email is confidential. If you have received the old version, delete it.",
    "This email is confidential. If you are not available, please let us know by Friday.",
    "This email is confidential and intended only for the recipient. Please delete it after the audit.",
    "Confidentiality notice: This message is confidential and intended only for the recipient. Please send the draft to Alice instead.",
    "This email is confidential. If you received it by mistake, notify the sender and delete it. Please send the draft to Alice by post instead.",
    "This email is confidential. If you received it by mistake, please notify the sender. Please send the urgent invoice to Anna by fax.",
    "Please delete the outdated figures because this email is confidential and intended only for the person doing the audit.",
    "This email is confidential and intended only for the addressee. Please send the draft to Alice instead.",
    "This email is confidential: Tom is not the intended recipient, please resend the invoice to Anna.",
    "Ta informacja jest poufna, przeznaczona wyłącznie dla adresata. Proszę przesłać fakturę do Anny.",
  ])(
    "an unrelated request beside a confidentiality clause stays authored (%s)",
    (line) => {
      const from = "nora.vale@quillfield.example";
      const body = `The shipment arrived.\n\nBest regards,\nNora Vale\nQuillfield Ltd\nPhone: +44 20 7946 0811\n${from}\n\n${line}`;

      for (const options of [{ from }, undefined]) {
        const doc = parseEmailBody(body, options);

        expect(visibleAuthoredText(doc)).toContain(line);
        expect(hiddenText(doc)).not.toContain(line);
      }
    }
  );

  test.each([
    "Wareneingang Nord",
    "Kickoff Workshop",
    "会議室",
    "Versand Team",
    "倉庫",
    "見積",
    "订单",
  ])(
    "a dated label and an unrelated mailbox above an excerpt stay authored (%s)",
    (label) => {
      const body = `2026-03-17 10:15 ${label} <ops@prism.example>:\n> Gate 3`;

      expect(messageOnlyText(parseEmailBody(body))).toBe(body);
    }
  );

  test.each([
    "Tor Halvorsen",
    "Halle Brandt",
    "Ole Lager",
    "納谷 健",
    "確井 一郎",
    "ごとう まき",
    "おおた ひろし",
    "長谷川真理子",
    "Ana Maria Pereira da Silva Santos",
  ])(
    "a dated attribution above a multi-line reply accepts the sender name %s",
    (name) => {
      const line = `2026-03-17 10:15 ${name} <ops@prism.example>:`;
      const body = `Received.\n\n${line}\n> The plates arrived.\n> Ready for inspection.`;
      const doc = parseEmailBody(body);

      expect(messageOnlyText(doc).trim()).toBe("Received.");
      expect(
        doc.children.find((section) => section.type === "quote")?.quoted?.[0]
          ?.header?.from
      ).toEqual({ mailbox: "ops@prism.example", name });
    }
  );

  test.each([
    ["Tor Halvorsen", "TH"],
    ["Halle Brandt", "h.brandt"],
    ["Ole Lager", "ole"],
    ["Éva Martin", "EVA.MARTIN"],
    ["Ana Maria Pereira da Silva Santos", "asantos"],
  ])(
    "a mailbox matching %s confirms a single quoted line (%s)",
    (name, local) => {
      const body = `Received.\n\n2026-03-17 10:15 ${name} <${local}@prism.example>:\n> Ready?`;

      expect(messageOnlyText(parseEmailBody(body)).trim()).toBe("Received.");
    }
  );

  test.each(["On Friday, Robin wrote:", "From: Robin <robin@prism.example>"])(
    "a nested reply marker confirms an otherwise ambiguous attribution (%s)",
    (marker) => {
      const body = `Received.\n\n2026-03-17 10:15 Mira Ross <ops@prism.example>:\n> ${marker}`;

      expect(messageOnlyText(parseEmailBody(body)).trim()).toBe("Received.");
    }
  );

  test("typed sentences before notices are never hidden (isProse stays strict in templateTail)", () => {
    const notice =
      "This email is confidential and intended solely for the addressee. If you have received it in error, please delete it.";

    const from = "claire.bennett@harbor-works.example";

    const typedBeforeNotice = [
      "We can deliver the remaining parts in May.",
      "The updated drawings will be ready by Jan.",
      "Please send the signed invoice to Acme Inc.",
      "The inspector confirmed gate four is open.",
    ];

    for (const sentence of typedBeforeNotice) {
      const body = [
        "Hi team,",
        "",
        "Best regards,",
        "Claire Bennett",
        "Harbor Works Ltd",
        "Phone: +1 202 555 0140",
        from,
        "",
        sentence,
        "",
        notice,
      ].join("\n");

      const doc = parseEmailBody(body, { from });

      expect(visibleAuthoredText(doc)).toContain(sentence);
      expect(hiddenText(doc)).not.toContain(sentence);
      expect(messageOnlyText(doc)).toContain(sentence);
    }
  });

  test("short typed lines with disclaimer words stay visible in EN, PL and CJK", () => {
    const fromEn = "claire.bennett@harbor-works.example";

    const enSentenceNegatives = [
      "Please send the confidential report to the intended recipient by noon.",
      "This file is confidential for the intended recipient.",
      "The privileged doc was sent in error.",
      "This email is confidential for the recipient, please confirm tomorrow morning.",
    ];

    for (const line of [
      ...enSentenceNegatives,
      "Confidential: for the recipient.",
    ]) {
      const body = [
        "Hi team,",
        "",
        "Best regards,",
        "Claire Bennett",
        "Harbor Works Ltd",
        "Phone: +1 202 555 0140",
        fromEn,
        "",
        line,
      ].join("\n");

      const doc = parseEmailBody(body, { from: fromEn });

      expect(visibleAuthoredText(doc)).toContain(line);
      expect(hiddenText(doc)).not.toContain(line);

      if (enSentenceNegatives.includes(line)) {
        expect(messageOnlyText(doc)).toContain(line);
      }
    }

    const fromPl = "marta.kowalczyk@zaklady-warta.example";

    const plNegatives = [
      "Ta wiadomość jest poufna dla adresata.",
      "Plik poufny wysłany przez pomyłkę.",
      "Proszę wysłać poufny dokument do wskazanego adresata.",
    ];

    for (const line of plNegatives) {
      const body = [
        "Dzień dobry,",
        "",
        "Pozdrawiam,",
        "Marta Kowalczyk",
        "Zakłady Warta Sp. z o.o.",
        "Tel.: +48 58 555 0140",
        fromPl,
        "",
        line,
      ].join("\n");

      const doc = parseEmailBody(body, { from: fromPl });

      expect(visibleAuthoredText(doc)).toContain(line);
      expect(hiddenText(doc)).not.toContain(line);
      expect(messageOnlyText(doc)).toContain(line);
    }

    const fromZh = "ming.lin@huaming-mfg.example";

    const cjkNegatives = [
      "机密信息请收件人确认。",
      "保密声明：收件人已确认。",
      "本邮件包含机密信息，请收件人确认后回复我们下一步安排。",
      "機密情報なので削除してください。",
      "このメールには機密情報が含まれていますので、削除してください。",
    ];

    for (const line of cjkNegatives) {
      const body = [
        "您好，图纸已上传。",
        "",
        "顺祝商祺",
        "林明",
        "华明精密制造有限公司",
        "电话：+86 21 5550 1400",
        `邮箱：${fromZh}`,
        "",
        line,
      ].join("\n");

      const doc = parseEmailBody(body, { from: fromZh });

      // Short CJK lines below a card may fold as layout (keepsAuthoredText === true),
      // but must never be treated as a disclaimer notice and hidden.
      expect(visibleAuthoredText(doc)).toContain(line);
      expect(hiddenText(doc)).not.toContain(line);
    }
  });

  test("full EN, PL and CJK confidentiality disclaimers after a card still classify as signatures", () => {
    const enBody = [
      "The shipment left this morning.",
      "",
      "Best regards,",
      "Claire Bennett",
      "Phone: +1 202 555 0140",
      "claire.bennett@harbor-works.example",
      "",
      "This message is confidential and intended solely for the intended recipient. If you received this in error, please delete it.",
    ].join("\n");

    const enDoc = parseEmailBody(enBody, {
      from: "claire.bennett@harbor-works.example",
    });

    expect(hiddenText(enDoc)).toContain("This message is confidential");
    expect(messageOnlyText(enDoc)).toContain("The shipment left this morning.");

    const plBody = [
      "Możemy przyjąć dostawę w czwartek rano.",
      "",
      "Pozdrawiam,",
      "Marta Kowalczyk",
      "Tel: +48 58 555 0140",
      "marta.kowalczyk@zaklady-warta.example",
      "",
      "Nota prawna: Niniejsza wiadomość jest poufna, przeznaczona wyłącznie dla wskazanego adresata.",
    ].join("\n");

    const plDoc = parseEmailBody(plBody, {
      from: "marta.kowalczyk@zaklady-warta.example",
    });

    expect(hiddenText(plDoc)).toContain("Nota prawna: Niniejsza wiadomość");
    expect(messageOnlyText(plDoc)).toContain(
      "Możemy przyjąć dostawę w czwartek rano."
    );
  });

  test("explicit dotted legal suffixes (Sp. z o.o., S.r.l.) do not veto company cards", () => {
    const plBody = [
      "Rysunki są gotowe w katalogu wspólnym.",
      "",
      "Pozdrawiam,",
      "Marta Kowalczyk",
      "Kierownik Projektu",
      "Zakłady Warta Sp. z o.o.",
      "Tel.: +48 58 555 0140",
      "marta.kowalczyk@zaklady-warta.example",
      "https://www.zaklady-warta.example",
    ].join("\n");

    const plDoc = parseEmailBody(plBody, {
      from: "marta.kowalczyk@zaklady-warta.example",
    });

    expect(messageOnlyText(plDoc)).toContain(
      "Rysunki są gotowe w katalogu wspólnym."
    );
    expect(
      plDoc.children
        .filter((section) => section.type === "signature")
        .map((section) => section.value)
        .join("")
    ).toContain("Zakłady Warta Sp. z o.o.");

    const itBody = [
      "I disegni aggiornati sono nella cartella condivisa.",
      "",
      "Cordiali saluti,",
      "Giulia Conti",
      "Officine Varo S.r.l.",
      "Tel: +39 02 5550 1400",
      "giulia.conti@officine-varo.example",
    ].join("\n");

    const itDoc = parseEmailBody(itBody, {
      from: "giulia.conti@officine-varo.example",
    });

    expect(messageOnlyText(itDoc)).toContain(
      "I disegni aggiornati sono nella cartella condivisa."
    );
    expect(
      itDoc.children
        .filter((section) => section.type === "signature")
        .map((section) => section.value)
        .join("")
    ).toContain("Officine Varo S.r.l.");
  });

  test("register rows, CIF tax labels and own-domain shared mailboxes join cards", () => {
    const esBody = [
      "Adjunto el albarán revisado.",
      "",
      "Saludos cordiales,",
      "Sofía Navarro",
      "Talleres Brisa S.L.",
      "Tel: +34 91 555 0140",
      "info@talleres-brisa.example",
      "CIF: B12345678 · Domicilio social: Calle Mayor 22, 28014 Villaclara",
    ].join("\n");

    const esDoc = parseEmailBody(esBody, {
      from: "sofia.navarro@talleres-brisa.example",
    });

    const esSig = esDoc.children
      .filter((section) => section.type === "signature")
      .map((section) => section.value)
      .join("");

    expect(messageOnlyText(esDoc)).toContain("Adjunto el albarán revisado.");
    expect(esSig).toContain("info@talleres-brisa.example");
    expect(esSig).toContain("CIF: B12345678");
  });

  test("CJK two-char sender names, contact labels and Japanese postal mark", () => {
    const zhBody = [
      "图纸已经上传到共享目录，请查收。",
      "",
      "顺祝商祺",
      "林明",
      "工程经理 | 华明精密制造有限公司",
      "电话：+86 21 5550 1400",
      "邮箱：ming.lin@huaming-mfg.example",
      "https://www.huaming-mfg.example",
      "",
      "保密声明：本邮件仅限指定收件人阅读，如误收请立即删除。",
    ].join("\n");

    const zhThreads = createMailThreads([
      {
        author: "林明",
        body: zhBody,
        from: "ming.lin@huaming-mfg.example",
        id: "zh1",
      },
    ]);

    const zhDoc = parseEmailBody(zhBody, {
      from: "ming.lin@huaming-mfg.example",
      thread: zhThreads.get("zh1"),
    });

    const zhSig = zhDoc.children
      .filter((section) => section.type === "signature")
      .map((section) => section.value)
      .join("");

    expect(messageOnlyText(zhDoc)).toContain("图纸已经上传到共享目录");
    expect(zhSig).toContain("林明");
    expect(zhSig).toContain("电话：+86 21 5550 1400");
    expect(zhSig).toContain("保密声明");

    const jaBody = [
      "Please review the drawings for Hall B by Friday.",
      "",
      "佐藤 健二",
      "汐見精機株式会社 技術営業部",
      "〒100-0001 東京都港区汐見 1-2-3",
      "電話：+81 3 5550 1400",
      "メール：kenji.sato@shiomi-seiki.example",
      "https://www.shiomi-seiki.example",
      "",
      "機密保持に関する注意事項：本メールは名宛人のみを対象とした機密情報を含んでいます。",
    ].join("\n");

    const jaThreads = createMailThreads([
      {
        author: "佐藤 健二",
        body: jaBody,
        from: "kenji.sato@shiomi-seiki.example",
        id: "ja1",
      },
    ]);

    const jaDoc = parseEmailBody(jaBody, {
      from: "kenji.sato@shiomi-seiki.example",
      thread: jaThreads.get("ja1"),
    });

    const jaSigSections = jaDoc.children.filter(
      (section) => section.type === "signature"
    );

    expect(jaSigSections.length).toBeGreaterThan(0);
    // First-time layout signature is folded (keepsAuthoredText === true), never hidden.
    expect(
      jaSigSections.every((section) =>
        keepsAuthoredText(section.signatureEvidence)
      )
    ).toBe(true);
    const jaSig = jaSigSections.map((section) => section.value).join("");

    expect(jaSig).toContain("〒100-0001");
    expect(jaSig).toContain("佐藤 健二");
    expect(jaSig).toContain("機密保持に関する注意事項");
  });

  test("standalone address headings keep typed addresses in message text without folding", () => {
    const body = [
      "Bitte verwenden Sie für die nächste Rechnung folgende Anschrift.",
      "",
      "Rechnungsadresse",
      "Nordlicht Werk GmbH",
      "Hafenweg 14",
      "20457 Meerstadt",
      "Tel: +49 40 5550 1400",
      "buchhaltung@nordlicht-werk.example",
    ].join("\n");

    const doc = parseEmailBody(body, {
      from: "hannah.weber@nordlicht-werk.example",
    });

    expect(doc.children.every((section) => section.type === "message")).toBe(
      true
    );
    expect(hiddenText(doc)).toBe("");
  });

  test("small logo above sender name and abbreviated sign-off fold without hiding text", () => {
    const logoBody = [
      "The calibration check passed.",
      "",
      "BR",
      "![logo](cid:logo-small)",
      "Claire Bennett",
      "Harbor Works Ltd",
      "Phone: +1 202 555 0140",
      "claire.bennett@harbor-works.example",
    ].join("\n");

    const logoThreads = createMailThreads([
      {
        author: "Claire Bennett",
        body: logoBody,
        from: "claire.bennett@harbor-works.example",
        id: "logo1",
      },
    ]);

    const logoDoc = parseEmailBody(logoBody, {
      from: "claire.bennett@harbor-works.example",
      thread: logoThreads.get("logo1"),
    });

    const logoSigs = logoDoc.children.filter(
      (section) => section.type === "signature"
    );

    expect(logoSigs.length).toBeGreaterThan(0);
    // Abbreviated layout-only sign-off folds (keepsAuthoredText === true) and never hides.
    expect(
      logoSigs.every((section) => keepsAuthoredText(section.signatureEvidence))
    ).toBe(true);
    expect(logoSigs.map((section) => section.value).join("")).toContain("BR");
    expect(logoSigs.map((section) => section.value).join("")).toContain(
      "![logo](cid:logo-small)"
    );

    const mobileDoc = parseEmailBody(
      "Potwierdzam odbiór w czwartek.\n\nWysłane z mojego iPhone'a"
    );

    expect(mobileDoc.children.map((section) => section.type)).toEqual([
      "message",
      "signature",
    ]);
    expect(messageOnlyText(mobileDoc)).toContain(
      "Potwierdzam odbiór w czwartek."
    );
  });

  test("dated mailbox attributions split quoted history while typed sentences with date and email stay message text", () => {
    const jaReply = [
      "承知しました。木曜日の午前中に受け入れます。",
      "",
      "2026年5月4日 09:20 田中 由美 <yumi.tanaka@kawabata-ind.example>:",
      "> 納品日程のご確認をお願いいたします。",
      "> 木曜日の午前9時以降でよろしいでしょうか。",
    ].join("\n");

    const escaped = jaReply.replace("<", "&lt;").replace(":\n>", ":\n\n>");

    for (const body of [jaReply, escaped]) {
      const quote = parseEmailBody(body).children.at(-1);

      expect(quote).toMatchObject({
        quoted: [
          {
            header: {
              date: "2026年5月4日 09:20",
              from: {
                mailbox: "yumi.tanaka@kawabata-ind.example",
                name: "田中 由美",
              },
            },
          },
        ],
        type: "quote",
      });
    }

    const typedDateLines = [
      "Please call before 2026-03-17 10:15 or email Robin <robin@north.example>:",
      "Send the draft on 12.03.2026 14:30 to <ops@north.example>:",
      "Bitte bis 17.03.2026 10:15 antworten an Hannah <hannah@nordlicht.example>:",
      "2026-03-17 10:15 please send the invoice to Alice <alice@north.example>:",
      "2026-03-17 10:15 Meeting with Alice <alice@north.example>:",
      "2026-03-17 10:15 Call Alice <alice@north.example>:",
    ];

    for (const line of typedDateLines) {
      const body = [
        line,
        "> Remember to include the packing list.",
        "> Gate four closes at five.",
      ].join("\n");

      const parsed = parseEmailBody(body);

      expect(
        parsed.children.every((section) => section.type === "message")
      ).toBe(true);
      expect(hiddenText(parsed)).toBe("");
      expect(messageOnlyText(parsed)).toContain(line);
    }

    // A standalone dated mailbox line without quoted lines below stays message text.
    const notQuote = parseEmailBody(
      "Schedule update:\n2026-05-04 09:20 Robin Lane <robin@harbor-works.example>:\nDeliveries move to gate 3."
    );

    expect(
      notQuote.children.every((section) => section.type === "message")
    ).toBe(true);
  });

  test("confidentiality instructions after a card without addressee/misdelivery clause are never hidden (F1)", () => {
    const from = "nora.vale@quillfield.example";

    const card = [
      "Best regards",
      "Nora Vale",
      "Quillfield Ltd",
      "Phone: +44 20 7946 0811",
      from,
    ].join("\n");

    const messageCases = [
      "This information is confidential, delete it after the audit.",
      "Please keep this message confidential and delete it once you have saved the figures.",
      "The contents of this email are confidential, so please delete it after reading.",
      "This transmission is privileged, notify the sender team before sharing it with anyone.",
      "Niniejsza korespondencja jest poufna, kopiowanie rysunków jest zabronione do końca przetargu.",
    ];

    const cjkCases = [
      "本郵件機密內容僅限收件人，請立即刪除舊檔案並重新上傳到伺服器。",
      "このメールは機密保持のため、確認後直ちに削除してください。明日の会議で説明します。",
    ];

    for (const line of [...messageCases, ...cjkCases]) {
      for (const options of [{ from }, undefined]) {
        const body = `Hi team,\n\n${card}\n\n${line}`;
        const doc = parseEmailBody(body, options);

        expect(visibleAuthoredText(doc)).toContain(line);
        expect(hiddenText(doc)).not.toContain(line);

        if (messageCases.includes(line)) {
          expect(messageOnlyText(doc)).toContain(line);
        }
      }
    }
  });

  test("dated mailbox attributions reject logistical and CJK request lines above quotes", () => {
    const typedAboveQuote = [
      "12.05.2026 14:00 Anlieferung Rampe Nord <rampe@prism.example>:",
      "2026年5月4日 09:20 請回覆 <t@prism.example>：",
    ];

    for (const line of typedAboveQuote) {
      const doc = parseEmailBody(`${line}\n> Rampe 3`);

      expect(doc.children.every((section) => section.type === "message")).toBe(
        true
      );
      expect(hiddenText(doc)).toBe("");
      expect(visibleAuthoredText(doc)).toContain(line);
    }
  });

  test("recurring thread signatures keep authored text visible across turns", () => {
    const card = [
      "Pozdrawiam,",
      "Marta Kowalczyk",
      "Zakłady Warta Sp. z o.o.",
      "Tel.: +48 58 555 0140",
      "marta.kowalczyk@zaklady-warta.example",
    ].join("\n");

    const m1 = `Pierwsza wersja rysunku jest gotowa.\n\n${card}`;
    const m2 = `Zaktualizowałam wymiary w drugim arkuszu.\n\n${card}`;

    const threads = createMailThreads([
      {
        author: "Marta Kowalczyk",
        body: m1,
        from: "marta.kowalczyk@zaklady-warta.example",
        id: "m1",
      },
      {
        author: "Marta Kowalczyk",
        body: m2,
        from: "marta.kowalczyk@zaklady-warta.example",
        id: "m2",
      },
    ]);

    const doc2 = parseEmailBody(m2, {
      from: "marta.kowalczyk@zaklady-warta.example",
      thread: threads.get("m2"),
    });

    expect(doc2.children[0]?.type).toBe("message");
    expect(doc2.children[0]?.value).toContain(
      "Zaktualizowałam wymiary w drugim arkuszu."
    );
    expect(hiddenText(doc2)).not.toContain(
      "Zaktualizowałam wymiary w drugim arkuszu."
    );
    expect(doc2.children[1]?.type).toBe("signature");
  });
});
