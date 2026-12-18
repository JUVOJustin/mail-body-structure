import { htmlMailMarkdown } from "../src/markdown.ts";
import { codedLines } from "./sections.test-utils.ts";
import type { SectionCase } from "./sections.test-utils.ts";

const kase = (
  id: string,
  lang: string,
  scenario: string,
  body: string,
  codes: string,
  extra: Partial<SectionCase> = {}
) =>
  ({
    id,
    lang,
    rows: codedLines(body, codes),
    scenario,
    ...extra,
  }) satisfies SectionCase;

interface HeaderLanguage {
  lang: string;
  colon: string;
  from: string;
  to: string;
  cc: string;
  sent: string;
  subject: string;
  date: string;
  sender: string;
  recipient: string;
  copy: string;
  topic: string;
  reply: string;
  quoted: string;
  greeting: string;
  typed: Record<"from" | "to" | "cc" | "sent" | "subject", string>;
}

const headerLanguages: HeaderLanguage[] = [
  {
    cc: "Cc",
    colon: ": ",
    copy: "Mia Roth",
    date: "Montag, 2. März 2026 10:00",
    from: "Von",
    greeting: "Hallo Jonas,",
    lang: "de",
    quoted: "Können Sie das Angebot bis Freitag schicken?",
    recipient: "Jonas Weber",
    reply: "Danke, das Angebot kommt morgen.",
    sender: "Lena Brandt",
    sent: "Gesendet",
    subject: "Betreff",
    to: "An",
    topic: "Angebot 2026-17",
    typed: {
      cc: "Cc: bitte immer die Buchhaltung, wenn es um Rechnungen geht.",
      from: "Von: Montag an bin ich wieder im Büro.",
      sent: "Gesendet: habe ich das Paket gestern, sagt Jonas.",
      subject: "Betreff: der Termin am Freitag fällt aus.",
      to: "An: alle, die am Freitag mitfahren, bitte bis Mittwoch melden.",
    },
  },
  {
    cc: "Cc",
    colon: ": ",
    copy: "Mia Ross",
    date: "Monday, March 2, 2026 10:00 AM",
    from: "From",
    greeting: "Hi Jonas,",
    lang: "en",
    quoted: "Could you send the offer by Friday?",
    recipient: "Jonas Webb",
    reply: "Thanks, the offer follows tomorrow.",
    sender: "Lena Brant",
    sent: "Sent",
    subject: "Subject",
    to: "To",
    topic: "Offer 2026-17",
    typed: {
      cc: "Cc: the finance team whenever it is about invoices.",
      from: "From: Monday on I am back in the office.",
      sent: "Sent: the parcel yesterday, Jonas says.",
      subject: "Subject: to Lena's approval, we can start Monday.",
      to: "To: everyone joining on Friday, please reply by Wednesday.",
    },
  },
  {
    cc: "Cc",
    colon: " : ",
    copy: "Léa Roux",
    date: "lundi 2 mars 2026 10:00",
    from: "De",
    greeting: "Bonjour Jules,",
    lang: "fr",
    quoted: "Pouvez-vous envoyer le devis avant vendredi ?",
    recipient: "Jules Petit",
    reply: "Merci, le devis part demain.",
    sender: "Claire Martin",
    sent: "Envoyé",
    subject: "Objet",
    to: "À",
    topic: "Devis 2026-17",
    typed: {
      cc: "Cc : Claire si ça concerne le budget, merci.",
      from: "De : 9 h à 12 h je suis en rendez-vous.",
      sent: "Envoyé : le colis hier, d'après Jules.",
      subject: "Objet : trouvé dans la salle B, à récupérer à l'accueil.",
      to: "À : tous ceux qui viennent vendredi, merci de répondre.",
    },
  },
  {
    cc: "CC",
    colon: ": ",
    copy: "Marta Gil",
    date: "lunes, 2 de marzo de 2026 10:00",
    from: "De",
    greeting: "Hola Pablo,",
    lang: "es",
    quoted: "¿Puede enviar el presupuesto antes del viernes?",
    recipient: "Pablo Ruiz",
    reply: "Gracias, el presupuesto sale mañana.",
    sender: "Lucía Romero",
    sent: "Enviado el",
    subject: "Asunto",
    to: "Para",
    topic: "Presupuesto 2026-17",
    typed: {
      cc: "CC: a Lucía si es del presupuesto, por favor.",
      from: "De: 9 a 12 estoy en una reunión.",
      sent: "Enviado el paquete ayer, dice Pablo.",
      subject: "Asunto: pendiente con Lucía hasta el lunes.",
      to: "Para: todos los que vienen el viernes, respondan antes del miércoles.",
    },
  },
  {
    cc: "Cc",
    colon: ": ",
    copy: "Sara Neri",
    date: "lunedì 2 marzo 2026 10:00",
    from: "Da",
    greeting: "Ciao Marco,",
    lang: "it",
    quoted: "Può inviare il preventivo entro venerdì?",
    recipient: "Marco Galli",
    reply: "Grazie, il preventivo parte domani.",
    sender: "Giulia Conti",
    sent: "Inviato",
    subject: "Oggetto",
    to: "A",
    topic: "Preventivo 2026-17",
    typed: {
      cc: "Cc: Giulia se riguarda il budget, grazie.",
      from: "Da: lunedì sono in ferie fino a mercoledì.",
      sent: "Inviato: il pacco ieri, dice Marco.",
      subject: "Oggetto: smarrito in sala riunioni, chiedere alla reception.",
      to: "A: tutti quelli che vengono venerdì, rispondete entro mercoledì.",
    },
  },
  {
    cc: "CC",
    colon: ": ",
    copy: "Eva Smit",
    date: "maandag 2 maart 2026 10:00",
    from: "Van",
    greeting: "Hoi Daan,",
    lang: "nl",
    quoted: "Kunt u de offerte voor vrijdag sturen?",
    recipient: "Daan Bakker",
    reply: "Bedankt, de offerte gaat morgen de deur uit.",
    sender: "Sanne de Vries",
    sent: "Verzonden",
    subject: "Onderwerp",
    to: "Aan",
    topic: "Offerte 2026-17",
    typed: {
      cc: "CC: Sanne als het over het budget gaat, graag.",
      from: "Van: maandag tot woensdag ben ik weg.",
      sent: "Verzonden: het pakket gisteren, zegt Daan.",
      subject: "Onderwerp: van gesprek is de planning voor maart.",
      to: "Aan: iedereen die vrijdag meegaat, graag voor woensdag reageren.",
    },
  },
  {
    cc: "Cc",
    colon: ": ",
    copy: "Rita Lopes",
    date: "segunda-feira, 2 de março de 2026 10:00",
    from: "De",
    greeting: "Olá Rui,",
    lang: "pt",
    quoted: "Pode enviar o orçamento até sexta-feira?",
    recipient: "Rui Santos",
    reply: "Obrigada, o orçamento segue amanhã.",
    sender: "Inês Costa",
    sent: "Enviada",
    subject: "Assunto",
    to: "Para",
    topic: "Orçamento 2026-17",
    typed: {
      cc: "Cc: a Inês se for sobre o orçamento, por favor.",
      from: "De: segunda a quarta estou fora do escritório.",
      sent: "Enviada: a encomenda ontem, diz o Rui.",
      subject: "Assunto: tratado com a Inês ontem à tarde.",
      to: "Para: todos os que vêm na sexta, respondam até quarta.",
    },
  },
  {
    cc: "DW",
    colon: ": ",
    copy: "Ewa Wójcik",
    date: "poniedziałek, 2 marca 2026 10:00",
    from: "Od",
    greeting: "Cześć Piotrze,",
    lang: "pl",
    quoted: "Czy może Pan wysłać ofertę do piątku?",
    recipient: "Piotr Zając",
    reply: "Dziękuję, oferta wyjdzie jutro.",
    sender: "Marta Nowak",
    sent: "Wysłano",
    subject: "Temat",
    to: "Do",
    topic: "Oferta 2026-17",
    typed: {
      cc: "DW: Marta, jeśli chodzi o budżet, proszę dołączyć.",
      from: "Od: poniedziałku jestem na urlopie.",
      sent: "Wysłano: paczkę wczoraj, mówi Piotr.",
      subject: "Temat: spotkania to budżet na marzec.",
      to: "Do: zrobienia jeszcze dziś, pisze Marta.",
    },
  },
  {
    cc: "Kopia",
    colon: ": ",
    copy: "Ida Lund",
    date: "den 2 mars 2026 10:00",
    from: "Från",
    greeting: "Hej Olof,",
    lang: "sv",
    quoted: "Kan du skicka offerten före fredag?",
    recipient: "Olof Ek",
    reply: "Tack, offerten skickas i morgon.",
    sender: "Elin Berg",
    sent: "Skickat",
    subject: "Ämne",
    to: "Till",
    topic: "Offert 2026-17",
    typed: {
      cc: "Kopia: av kvittot ligger i pärmen på kontoret.",
      from: "Från: måndag är jag på semester.",
      sent: "Skickat: paketet i går, säger Olof.",
      subject: "Ämne: för mötet är budgeten för mars.",
      to: "Till: alla som följer med på fredag, svara före onsdag.",
    },
  },
  {
    cc: "Kopi",
    colon: ": ",
    copy: "Sofie Dahl",
    date: "2. marts 2026 10:00",
    from: "Fra",
    greeting: "Hej Anders,",
    lang: "da",
    quoted: "Kan du sende tilbuddet inden fredag?",
    recipient: "Anders Krog",
    reply: "Tak, tilbuddet sendes i morgen.",
    sender: "Mads Holm",
    sent: "Sendt",
    subject: "Emne",
    to: "Til",
    topic: "Tilbud 2026-17",
    typed: {
      cc: "Kopi: af kvitteringen ligger i mappen på kontoret.",
      from: "Fra: mandag er jeg på ferie.",
      sent: "Sendt: pakken i går, siger Anders.",
      subject: "Emne: for mødet er budgettet for marts.",
      to: "Til: alle der deltager fredag, svar inden onsdag.",
    },
  },
  {
    cc: "Kopi",
    colon: ": ",
    copy: "Kari Moe",
    date: "mandag 2. mars 2026 10:00",
    from: "Fra",
    greeting: "Hei Ola,",
    lang: "nb",
    quoted: "Kan du sende tilbudet før fredag?",
    recipient: "Ola Bakke",
    reply: "Takk, tilbudet sendes i morgen.",
    sender: "Ingrid Lie",
    sent: "Sendt",
    subject: "Emne",
    to: "Til",
    topic: "Tilbud 2026-17",
    typed: {
      cc: "Kopi: av kvitteringen ligger i permen på kontoret.",
      from: "Fra: mandag er jeg på ferie.",
      sent: "Sendt: pakken i går, sier Ola.",
      subject: "Emne: for møtet er budsjettet for mars.",
      to: "Til: alle som blir med fredag, svar før onsdag.",
    },
  },
  {
    cc: "Kopio",
    colon: ": ",
    copy: "Liisa Laine",
    date: "maanantai 2. maaliskuuta 2026 10:00",
    from: "Lähettäjä",
    greeting: "Hei Mikko,",
    lang: "fi",
    quoted: "Voitko lähettää tarjouksen ennen perjantaita?",
    recipient: "Mikko Koski",
    reply: "Kiitos, tarjous lähtee huomenna.",
    sender: "Aino Virtanen",
    sent: "Lähetetty",
    subject: "Aihe",
    to: "Vastaanottaja",
    topic: "Tarjous 2026-17",
    typed: {
      cc: "Kopio: kuitista on mapissa toimistolla.",
      from: "Lähettäjä: tieto puuttuu lomakkeesta, kirjoittaa Aino.",
      sent: "Lähetetty: paketti eilen, sanoo Mikko.",
      subject: "Aihe: palaverin aiheena on maaliskuun budjetti.",
      to: "Vastaanottaja: kaikki perjantain osallistujat, vastatkaa keskiviikkoon mennessä.",
    },
  },
  {
    cc: "Kopie",
    colon: ": ",
    copy: "Jana Malá",
    date: "pondělí 2. března 2026 10:00",
    from: "Od",
    greeting: "Ahoj Petře,",
    lang: "cs",
    quoted: "Můžete poslat nabídku do pátku?",
    recipient: "Petr Novák",
    reply: "Díky, nabídka odejde zítra.",
    sender: "Tereza Dvořáková",
    sent: "Odesláno",
    subject: "Předmět",
    to: "Komu",
    topic: "Nabídka 2026-17",
    typed: {
      cc: "Kopie: smlouvy je v šanonu v kanceláři.",
      from: "Od: pondělí jsem na dovolené.",
      sent: "Odesláno: balík včera, říká Petr.",
      subject: "Předmět: schůzky je rozpočet na březen.",
      to: "Komu: všem, kdo jedou v pátek, odpovězte do středy.",
    },
  },
  {
    cc: "Bilgi",
    colon: ": ",
    copy: "Ayşe Demir",
    date: "2 Mart 2026 Pazartesi 10:00",
    from: "Kimden",
    greeting: "Merhaba Can,",
    lang: "tr",
    quoted: "Teklifi cumaya kadar gönderebilir misiniz?",
    recipient: "Can Arslan",
    reply: "Teşekkürler, teklif yarın gönderilecek.",
    sender: "Elif Yılmaz",
    sent: "Gönderildi",
    subject: "Konu",
    to: "Kime",
    topic: "Teklif 2026-17",
    typed: {
      cc: "Bilgi: toplantı salı günü saat onda.",
      from: "Kimden: bilgisi formda eksik kalmış.",
      sent: "Gönderildi: paket dün, diyor Can.",
      subject: "Konu: toplantıda bütçe konuşulacak.",
      to: "Kime: cuma günü gelecek herkese, çarşambaya kadar yanıt verin.",
    },
  },
  {
    cc: "Копия",
    colon: ": ",
    copy: "Ольга Иванова",
    date: "2 марта 2026 г. 10:00",
    from: "От",
    greeting: "Здравствуйте, Иван!",
    lang: "ru",
    quoted: "Можете прислать предложение до пятницы?",
    recipient: "Иван Смирнов",
    reply: "Спасибо, предложение уйдёт завтра.",
    sender: "Анна Петрова",
    sent: "Отправлено",
    subject: "Тема",
    to: "Кому",
    topic: "Предложение 2026-17",
    typed: {
      cc: "Копия: договора лежит в папке в офисе.",
      from: "От: понедельника я в отпуске.",
      sent: "Отправлено: посылку вчера, говорит Иван.",
      subject: "Тема: встречи — бюджет на март.",
      to: "Кому: всем, кто едет в пятницу, ответьте до среды.",
    },
  },
  {
    cc: "CC",
    colon: "：",
    copy: "佐藤美咲",
    date: "2026年3月2日 10:00",
    from: "差出人",
    greeting: "鈴木様",
    lang: "ja",
    quoted: "金曜日までにお見積りを送っていただけますか。",
    recipient: "鈴木一郎",
    reply: "ありがとうございます。お見積りは明日お送りします。",
    sender: "山田花子",
    sent: "送信日時",
    subject: "件名",
    to: "宛先",
    topic: "お見積り 2026-17",
    typed: {
      cc: "CC：経理部にも共有をお願いします、とのことです。",
      from: "差出人：の欄が空欄のまま届きました。",
      sent: "送信日時：の表示が昨日から変わっていません。",
      subject: "件名：来週の打ち合わせについて相談させてください。",
      to: "宛先：の入力を忘れないようにお願いします。",
    },
  },
  {
    cc: "抄送",
    colon: "：",
    copy: "李娜",
    date: "2026年3月2日 10:00",
    from: "发件人",
    greeting: "张先生，您好：",
    lang: "zh",
    quoted: "请在周五之前发送报价，好吗？",
    recipient: "张伟",
    reply: "谢谢，报价明天发出。",
    sender: "王芳",
    sent: "发送时间",
    subject: "主题",
    to: "收件人",
    topic: "报价 2026-17",
    typed: {
      cc: "抄送：请同时告知财务部同事。",
      from: "发件人：那一栏是空的，请再检查一下。",
      sent: "发送时间：显示的是昨天，不对。",
      subject: "主题：下周的会议安排需要再讨论。",
      to: "收件人：请填写完整的地址。",
    },
  },
  {
    cc: "참조",
    colon: "：",
    copy: "이수진",
    date: "2026년 3월 2일 월요일 오전 10:00",
    from: "보낸 사람",
    greeting: "박민수 님,",
    lang: "ko",
    quoted: "금요일까지 견적서를 보내 주실 수 있나요?",
    recipient: "박민수",
    reply: "감사합니다. 견적서는 내일 보내 드리겠습니다.",
    sender: "김지은",
    sent: "보낸 날짜",
    subject: "제목",
    to: "받는 사람",
    topic: "견적 2026-17",
    typed: {
      cc: "참조：재무팀에도 공유해 주세요.",
      from: "보낸 사람：란이 비어 있어요.",
      sent: "보낸 날짜：가 어제로 되어 있어요.",
      subject: "제목：다음 주 회의 일정을 다시 정해야 해요.",
      to: "받는 사람：주소를 꼭 확인해 주세요.",
    },
  },
];

type FieldName = "from" | "to" | "cc" | "sent" | "subject";

const field = (item: HeaderLanguage, name: FieldName, value: string) =>
  `${item[name]}${item.colon}${value}`;

const headerRows = (item: HeaderLanguage, subject = item.topic) => [
  field(item, "from", item.sender),
  field(item, "to", item.recipient),
  field(item, "cc", item.copy),
  field(item, "sent", item.date),
  field(item, "subject", subject),
];

const quotedReply = (item: HeaderLanguage, rows: readonly string[]) =>
  `${item.reply}\n\n${rows.join("\n")}\n\n${item.quoted}`;

const headerConcepts = [
  ["mailHeaderFrom", "from"],
  ["mailHeaderTo", "to"],
  ["mailHeaderCc", "cc"],
  ["mailHeaderSent", "sent"],
  ["mailHeaderSubject", "subject"],
] as const;

const headerCases: SectionCase[] = headerConcepts.flatMap(([name, part]) =>
  headerLanguages.flatMap((item) => [
    kase(
      `${name}:${item.lang}:original`,
      item.lang,
      `a ${item.lang} header block, whose ${part} label it needs, starts the history`,
      quotedReply(item, headerRows(item)),
      "T Q Q Q Q Q Q"
    ),
    kase(
      `${name}:${item.lang}:counterexample`,
      item.lang,
      `the ${part} label in a typed line, without a header block, stays typed`,
      `${item.greeting}\n\n${item.typed[part]}`,
      "M T"
    ),
  ])
);

const [german, english, french] = headerLanguages;

const turkish = headerLanguages.find(({ lang }) => lang === "tr");
const japanese = headerLanguages.find(({ lang }) => lang === "ja");
const danish = headerLanguages.find(({ lang }) => lang === "da");
const norwegian = headerLanguages.find(({ lang }) => lang === "nb");
const finnish = headerLanguages.find(({ lang }) => lang === "fi");
const polish = headerLanguages.find(({ lang }) => lang === "pl");

const required = <T>(item: T | undefined) => {
  if (item === undefined) {
    throw new Error("A header language of this fixture is missing.");
  }

  return item;
};

const tr = required(turkish);
const ja = required(japanese);
const da = required(danish);
const nb = required(norwegian);
const fi = required(finnish);
const pl = required(polish);

const capitalTurkish: HeaderLanguage = {
  ...tr,
  cc: "BİLGİ",
  from: "KİMDEN",
  sent: "GÖNDERİLDİ",
  subject: "KONU",
  to: "KİME",
};

const headerInvariants: SectionCase[] = [
  kase(
    "mailHeaderFrom:de:invariant:capitals",
    "de",
    "a German header block in capitals starts the history",
    quotedReply(german, headerRows(german)).replaceAll(
      /^(?:Von|An|Cc|Gesendet|Betreff):/gmu,
      (label) => label.toUpperCase()
    ),
    "T Q Q Q Q Q Q"
  ),
  kase(
    "mailHeaderTo:en:invariant:crlf",
    "en",
    "an English header block with CRLF line ends starts the history",
    quotedReply(english, headerRows(english)),
    "T Q Q Q Q Q Q",
    {
      input: {
        text: quotedReply(english, headerRows(english)).replaceAll(
          "\n",
          "\r\n"
        ),
      },
    }
  ),
  kase(
    "mailHeaderSent:fr:invariant:tight-colon",
    "fr",
    "a French header block without the space before its colons starts the history",
    quotedReply(
      { ...french, colon: ": " },
      headerRows({ ...french, colon: ": " })
    ),
    "T Q Q Q Q Q Q"
  ),
  kase(
    "mailHeaderFrom:tr:original:dotted-capital",
    "tr",
    "a Turkish header block in capitals with the dotted İ starts the history",
    quotedReply(capitalTurkish, headerRows(capitalTurkish)),
    "T Q Q Q Q Q Q"
  ),
  kase(
    "mailHeaderFrom:tr:counterexample:dotted-capital",
    "tr",
    "a typed Turkish line in capitals that starts with KİMDEN stays typed",
    `${tr.greeting}\n\nKİMDEN: GELDİĞİ BELLİ DEĞİL, LÜTFEN KONTROL EDİN.`,
    "M T"
  ),
  kase(
    "mailHeaderSubject:tr:invariant:dotted-capital",
    "tr",
    "a Turkish header block with capital labels and a lower-case subject starts the history",
    quotedReply(
      { ...capitalTurkish, subject: "Konu" },
      headerRows({ ...capitalTurkish, subject: "Konu" })
    ),
    "T Q Q Q Q Q Q"
  ),
  kase(
    "mailHeaderFrom:ja:original:full-width-colon",
    "ja",
    "a Japanese header block with full-width colons starts the history",
    quotedReply(ja, headerRows(ja)),
    "T Q Q Q Q Q Q"
  ),
  kase(
    "mailHeaderFrom:de:original:full-width-colon",
    "de",
    "a German header block with full-width colons starts the history",
    quotedReply(
      { ...german, colon: "：" },
      headerRows({ ...german, colon: "：" })
    ),
    "T Q Q Q Q Q Q"
  ),
  kase(
    "mailHeaderSubject:ja:counterexample:full-width-colon",
    "ja",
    "a typed Japanese line with a subject label and a full-width colon stays typed",
    `${ja.greeting}\n\n${ja.typed.subject}\n${ja.typed.from}`,
    "M T T"
  ),
  kase(
    "mailHeaderCc:pl:original:kopia",
    "pl",
    "a Polish header block with the copy label Kopia starts the history",
    quotedReply({ ...pl, cc: "Kopia" }, headerRows({ ...pl, cc: "Kopia" })),
    "T Q Q Q Q Q Q"
  ),
  kase(
    "mailHeaderCc:pl:counterexample:kopia",
    "pl",
    "a typed Polish line that starts with Kopia stays typed",
    `${pl.greeting}\n\nKopia: umowy leży w segregatorze w biurze.`,
    "M T"
  ),
  kase(
    "mailHeaderCc:fi:original:kopia",
    "fi",
    "a Finnish header block with the copy label Kopia starts the history",
    quotedReply({ ...fi, cc: "Kopia" }, headerRows({ ...fi, cc: "Kopia" })),
    "T Q Q Q Q Q Q"
  ),
  kase(
    "mailHeaderCc:nb:invariant:kopi",
    "nb",
    "a Norwegian header block with the copy label Kopi in capitals starts the history",
    quotedReply({ ...nb, cc: "KOPI" }, headerRows({ ...nb, cc: "KOPI" })),
    "T Q Q Q Q Q Q"
  ),
  kase(
    "mailHeaderCc:da:original:cc",
    "da",
    "a Danish header block with the copy label Cc starts the history",
    quotedReply({ ...da, cc: "Cc" }, headerRows({ ...da, cc: "Cc" })),
    "T Q Q Q Q Q Q"
  ),
];

interface PrefixLanguage {
  lang: string;
  reply: string;
  forward: string;
  header: HeaderLanguage;
  typedReply: string;
  typedForward: string;
}

const headerOf = (lang: string) =>
  required(headerLanguages.find((item) => item.lang === lang));

const prefixLanguages: PrefixLanguage[] = [
  {
    forward: "WG",
    header: headerOf("de"),
    lang: "de",
    reply: "AW",
    typedForward:
      "WG: steht in unserem Plan für die Wohngruppe, schreibt Jonas.",
    typedReply: "AW: steht in unserem Plan für Arbeitswoche, schreibt Jonas.",
  },
  {
    forward: "Fwd",
    header: headerOf("en"),
    lang: "en",
    reply: "RE",
    typedForward: "Fwd: is short for forward in our cargo plan.",
    typedReply: "Re: your question about Friday, yes, that works.",
  },
  {
    forward: "TR",
    header: headerOf("fr"),
    lang: "fr",
    reply: "RE",
    typedForward: "TR : c'est l'abréviation de tour dans notre planning.",
    typedReply: "RE : c'est la réunion d'équipe de lundi, pas de souci.",
  },
  {
    forward: "RV",
    header: headerOf("es"),
    lang: "es",
    reply: "RE",
    typedForward: "RV: revisión de vehículos el lunes a las nueve.",
    typedReply: "RE: es la reunión de equipo, la movemos al jueves.",
  },
  {
    forward: "I",
    header: headerOf("it"),
    lang: "it",
    reply: "R",
    typedForward: "I: punti da discutere sono tre, li mando domani.",
    typedReply: "R: è la sala riunioni grande al secondo piano.",
  },
  {
    forward: "Doorst",
    header: headerOf("nl"),
    lang: "nl",
    reply: "Antw",
    typedForward: "Doorst: is de afkorting van doorstroom in ons schema.",
    typedReply: "Antw: graag voor vrijdag, dan kan ik verder.",
  },
  {
    forward: "ENC",
    header: headerOf("pt"),
    lang: "pt",
    reply: "RES",
    typedForward: "Enc: encomenda chega amanhã de manhã.",
    typedReply: "Res: reserva confirmada para sexta-feira.",
  },
  {
    forward: "PD",
    header: headerOf("pl"),
    lang: "pl",
    reply: "Odp",
    typedForward: "PD: to skrót od podsumowania dnia w naszym planie.",
    typedReply: "Odp: odpowiedzialny za projekt jest Piotr.",
  },
];

const outlookHtml = (item: HeaderLanguage, subject: string) =>
  `<p>${item.reply}</p><div id="divRplyFwdMsg"><b>${item.from}${item.colon.trimEnd()}</b> ${item.sender}<br><b>${item.sent}${item.colon.trimEnd()}</b> ${item.date}<br><b>${item.to}${item.colon.trimEnd()}</b> ${item.recipient}<br><b>${item.subject}${item.colon.trimEnd()}</b> ${subject}</div><p>${item.quoted}</p>`;

const outlookRows = (item: HeaderLanguage, subject: string) =>
  [
    item.reply,
    field(item, "from", item.sender),
    field(item, "sent", item.date),
    field(item, "to", item.recipient),
    field(item, "subject", subject),
    item.quoted,
  ].join("\n");

const forwardedHeader = (item: HeaderLanguage, subject: string) =>
  `${item.reply}\n\n${[
    field(item, "from", item.sender),
    field(item, "sent", item.date),
    field(item, "to", item.recipient),
    field(item, "subject", subject),
  ].join("\n")}\n\n${item.quoted}`;

const prefixCases: SectionCase[] = prefixLanguages.flatMap((item) => [
  kase(
    `replyPrefix:${item.lang}:original`,
    item.lang,
    "a reply subject makes an Outlook header with a forward subject reply history",
    outlookRows(item.header, `${item.forward}: ${item.header.topic}`),
    "T Q Q Q Q Q",
    {
      formats: ["html"],
      input: {
        html: outlookHtml(item.header, `${item.forward}: ${item.header.topic}`),
      },
      subject: `${item.reply}: ${item.header.topic}`,
    }
  ),
  kase(
    `replyPrefix:${item.lang}:counterexample`,
    item.lang,
    "a reply prefix that starts a typed line stays typed",
    `${item.header.greeting}\n\n${item.typedReply}`,
    "M T"
  ),
  kase(
    `forwardPrefix:${item.lang}:original`,
    item.lang,
    "a header block whose subject has a forward prefix introduces a visible forward",
    forwardedHeader(item.header, `${item.forward}: ${item.header.topic}`),
    "M M M M M M"
  ),
  kase(
    `forwardPrefix:${item.lang}:counterexample`,
    item.lang,
    "a forward prefix that starts a typed line stays typed",
    `${item.header.greeting}\n\n${item.typedForward}`,
    "M T"
  ),
]);

const prefixInvariants: SectionCase[] = [
  kase(
    "replyPrefix:de:invariant:numbered",
    "de",
    "a numbered reply subject makes an Outlook header with a forward subject reply history",
    outlookRows(german, "WG: Angebot 2026-17"),
    "T Q Q Q Q Q",
    {
      formats: ["html"],
      input: { html: outlookHtml(german, "WG: Angebot 2026-17") },
      subject: "AW[2]: Angebot 2026-17",
    }
  ),
  kase(
    "forwardPrefix:en:invariant:capitals",
    "en",
    "an upper-case forward prefix in the subject row introduces a visible forward",
    forwardedHeader(english, "FWD: Offer 2026-17"),
    "M M M M M M"
  ),
  kase(
    "replyPrefix:fi:original",
    "fi",
    "a Finnish header block whose subject starts with the reply prefix VS is reply history",
    forwardedHeader(fi, "VS: Tarjous 2026-17"),
    "T Q Q Q Q Q"
  ),
  kase(
    "forwardPrefix:da:original",
    "da",
    "a Danish header block whose subject starts with the forward prefix VS introduces a visible forward",
    forwardedHeader(da, "VS: Tilbud 2026-17"),
    "M M M M M M"
  ),
  kase(
    "forwardPrefix:nb:invariant",
    "nb",
    "a Norwegian header block whose subject starts with VS introduces a visible forward",
    forwardedHeader(nb, "VS: Tilbud 2026-17"),
    "M M M M M M"
  ),
  kase(
    "forwardPrefix:da:counterexample:english-label",
    "da",
    "VS under an English subject label proves no forward on its own, so the header is reply history",
    forwardedHeader(english, "VS: Offer 2026-17"),
    "T Q Q Q Q Q"
  ),
  kase(
    "forwardPrefix:fi:original",
    "fi",
    "a Finnish header block whose subject starts with the forward prefix VL introduces a visible forward",
    forwardedHeader(fi, "VL: Tarjous 2026-17"),
    "M M M M M M"
  ),
  kase(
    "replyPrefix:da:counterexample:own-subject",
    "da",
    "a Danish forward whose own subject starts with VS stays a visible forward",
    outlookRows(da, "VS: Tilbud 2026-17"),
    "M M M M M M",
    {
      formats: ["html"],
      input: { html: outlookHtml(da, "VS: Tilbud 2026-17") },
      subject: "VS: Tilbud 2026-17",
    }
  ),
];

const bannerLanguages = [
  [
    "de",
    "-----Ursprüngliche Nachricht-----",
    "Die ursprüngliche Nachricht von Jonas finde ich leider nicht mehr.",
    "---------- Weitergeleitete Nachricht ---------",
    "Die weitergeleitete Nachricht von Jonas kam ohne Anhang an.",
  ],
  [
    "en",
    "-----Original Message-----",
    "The original message from Jonas got lost in the move.",
    "---------- Forwarded message ---------",
    "Your forwarded message from Jonas arrived without the attachment.",
  ],
  [
    "fr",
    "-------- Message d'origine --------",
    "Le message d'origine de Jules a disparu dans le déménagement.",
    "-------- Message transféré --------",
    "Le message transféré par Jules est arrivé sans la pièce jointe.",
  ],
  [
    "es",
    "-----Mensaje original-----",
    "El mensaje original de Pablo no llegó nunca.",
    "---------- Mensaje reenviado ---------",
    "El mensaje reenviado de Pablo llegó sin el adjunto.",
  ],
  [
    "it",
    "-----Messaggio originale-----",
    "Il messaggio originale di Marco era più lungo.",
    "---------- Messaggio inoltrato ---------",
    "Il messaggio inoltrato da Marco è arrivato senza allegato.",
  ],
  [
    "nl",
    "-----Oorspronkelijk bericht-----",
    "Het oorspronkelijk bericht van Daan is kwijt.",
    "---------- Doorgestuurd bericht ---------",
    "Het doorgestuurd bericht van Daan kwam zonder bijlage.",
  ],
  [
    "pt",
    "-----Mensagem original-----",
    "A mensagem original do Rui perdeu-se.",
    "---------- Mensagem encaminhada ---------",
    "A mensagem encaminhada pelo Rui chegou sem anexo.",
  ],
  [
    "pl",
    "-----Oryginalna wiadomość-----",
    "Oryginalna wiadomość od Piotra zaginęła.",
    "---------- Przekazana wiadomość ---------",
    "Przekazana wiadomość od Piotra przyszła bez załącznika.",
  ],
  [
    "nb",
    "-----Opprinnelig melding-----",
    "Den opprinnelig melding fra Ola forsvant.",
    "---------- Videresendt melding ---------",
    "Videresendt melding fra Ola kom uten vedlegg.",
  ],
  [
    "fi",
    "-----Alkuperäinen viesti-----",
    "Mikon alkuperäinen viesti katosi muutossa.",
    "---------- Välitetty viesti ---------",
    "Välitetty viesti tuli perille ilman liitettä.",
  ],
  [
    "cs",
    "-----Původní zpráva-----",
    "Původní zpráva od Petra se ztratila.",
    "---------- Přeposlaná zpráva ---------",
    "Přeposlaná zpráva od Petra přišla bez přílohy.",
  ],
  [
    "ru",
    "-----Исходное сообщение-----",
    "Исходное сообщение от Ивана потерялось.",
    "---------- Пересылаемое сообщение ---------",
    "Пересылаемое сообщение от Ивана пришло без вложения.",
  ],
] as const;

const bannerCases: SectionCase[] = bannerLanguages.flatMap(
  ([lang, original, typedOriginal, forwarded, typedForwarded]) => {
    const item = headerOf(lang);

    const header = [
      field(item, "from", item.sender),
      field(item, "sent", item.date),
      field(item, "subject", item.topic),
    ].join("\n");

    const forwardCases =
      lang === "ru"
        ? []
        : [
            kase(
              `forwardedMessageBanner:${lang}:original`,
              lang,
              "a forwarded-message banner above a header block introduces a visible forward",
              `${item.reply}\n\n${forwarded}\n${header}\n\n${item.quoted}`,
              "M M M M M M"
            ),
            kase(
              `forwardedMessageBanner:${lang}:counterexample`,
              lang,
              "the banner words in a typed sentence stay typed",
              `${item.greeting}\n\n${typedForwarded}`,
              "M T"
            ),
          ];

    return [
      kase(
        `originalMessageBanner:${lang}:original`,
        lang,
        "an original-message banner makes a header block without a mailbox or subject reply history",
        `${item.reply}\n\n${original}\n${field(item, "from", item.sender)}\n${field(item, "sent", item.date)}\n\n${item.quoted}`,
        "T Q Q Q Q"
      ),
      kase(
        `originalMessageBanner:${lang}:counterexample`,
        lang,
        "the banner words in a typed sentence stay typed",
        `${item.greeting}\n\n${typedOriginal}`,
        "M T"
      ),
      ...forwardCases,
    ];
  }
);

const bannerInvariants: SectionCase[] = [
  kase(
    "originalMessageBanner:en:invariant:capitals",
    "en",
    "an upper-case original-message banner starts reply history",
    `${english.reply}\n\n-----ORIGINAL MESSAGE-----\n${field(english, "from", english.sender)}\n${field(english, "sent", english.date)}\n\n${english.quoted}`,
    "T Q Q Q Q"
  ),
  kase(
    "forwardedMessageBanner:de:invariant:apple",
    "de",
    "Apple Mail's forward line above a header block introduces a visible forward",
    `${german.reply}\n\nAnfang der weitergeleiteten Nachricht:\n\n${field(german, "from", german.sender)}\n${field(german, "sent", german.date)}\n${field(german, "subject", german.topic)}\n\n${german.quoted}`,
    "M M M M M M"
  ),
  kase(
    "forwardedMessageBanner:tr:original",
    "tr",
    "a Turkish forwarded-message banner above a header block introduces a visible forward",
    `${tr.reply}\n\n---------- Yönlendirilen ileti ---------\n${field(tr, "from", tr.sender)}\n${field(tr, "sent", tr.date)}\n${field(tr, "subject", tr.topic)}\n\n${tr.quoted}`,
    "M M M M M M"
  ),
];

const citation = (first: string, rest: string) =>
  `<p>Bitte ansehen.</p><blockquote type="cite"><div>${first}</div><div>${rest}</div></blockquote>`;

const forwardWords = [
  [
    "de",
    "Weitergeleitet von Lena Brandt:",
    "Ich habe es gestern weitergeleitet.",
  ],
  ["en", "Forwarded by Lena Brant:", "I forwarded it to Jonas yesterday."],
  [
    "fr",
    "Message transféré par Claire Martin :",
    "Je l'ai transféré à Jules hier.",
  ],
  [
    "es",
    "Mensaje reenviado por Lucía Romero:",
    "Lo he reenviado a Pablo ayer.",
  ],
  [
    "it",
    "Messaggio inoltrato da Giulia Conti:",
    "L'ho inoltrato a Marco ieri.",
  ],
  [
    "nl",
    "Doorgestuurd door Sanne de Vries:",
    "Ik heb het gisteren doorgestuurd aan Daan.",
  ],
  [
    "pt",
    "Mensagem encaminhada por Inês Costa:",
    "Encaminhado ontem ao Rui, sem anexo.",
  ],
  [
    "pl",
    "Wiadomość przekazana przez Martę Nowak:",
    "Przekazałam to wczoraj Piotrowi.",
  ],
] as const;

const forwardedWordCases: SectionCase[] = forwardWords.flatMap(
  ([lang, first, typed]) => {
    const item = headerOf(lang);

    return [
      kase(
        `forwardedWord:${lang}:original`,
        lang,
        "a client quotation whose first line calls it forwarded is a visible forward",
        `Bitte ansehen.\n${first}\n${item.quoted}`,
        "M M M",
        { formats: ["html"], input: { html: citation(first, item.quoted) } }
      ),
      kase(
        `forwardedWord:${lang}:counterexample`,
        lang,
        "a client quotation whose first line does not end in a colon is reply history",
        `Bitte ansehen.\n${typed}\n${item.quoted}`,
        "M Q Q",
        { formats: ["html"], input: { html: citation(typed, item.quoted) } }
      ),
    ];
  }
);

const forwardedWordInvariants: SectionCase[] = [
  kase(
    "forwardedWord:de:invariant:banner",
    "de",
    "a client quotation that opens with a dashed forward banner is a visible forward",
    `Bitte ansehen.\n-------- Weitergeleitet --------\n${german.quoted}`,
    "M M M",
    {
      formats: ["html"],
      input: {
        html: citation("-------- Weitergeleitet --------", german.quoted),
      },
    }
  ),
];

const prints = [
  "Which colours do you prefer?",
  "Can we print in colour?",
  "Is the cover ready?",
  "When should the proof arrive?",
];

const printsHeader = [
  "From: Lee &lt;lee@studio.example&gt;",
  "Sent: Friday",
  "Subject: Re: Prints",
];

const tipLink = (text: string) =>
  `<a href="https://aka.ms/LearnAboutSenderIdentification">${text}</a>`;

const delivered = (
  id: string,
  lang: string,
  scenario: string,
  tip: string,
  tipCode: string,
  quoted: SectionCase["quoted"]
) => {
  const entries = [
    ["T", "My comments are below."],
    ...printsHeader.map((line) => ["Q", line] as const),
    [tipCode, tip],
    ...prints.map((line) => ["Q", line] as const),
  ] as const;

  const stored = entries.map(([, line]) => `<p>${line}</p>`).join("");

  return kase(
    id,
    lang,
    scenario,
    htmlMailMarkdown(stored),
    entries.map(([code]) => code).join(" "),
    {
      author: "Kim",
      current: { id: "reply" },
      formats: ["stored"],
      input: { stored },
      quoted,
      thread: [
        { author: "Kim", body: "", id: "older" },
        {
          author: "Lee",
          body: prints.join("\n"),
          from: "lee@studio.example",
          id: "sent",
        },
      ],
    }
  );
};

const firstContact = [
  [
    "de",
    "Sie erhalten nicht häufig E-Mails von",
    "Erfahren Sie, warum dies wichtig ist",
    "Sie erhalten nicht häufig E-Mails von uns, deshalb kurz vorab:",
  ],
  [
    "en",
    "You don’t often get email from",
    "Learn why this is important",
    "You don't often get email from us, so here is a short note first:",
  ],
] as const;

const firstContactCases: SectionCase[] = firstContact.flatMap(
  ([lang, banner, link, typed]) => [
    delivered(
      `firstContactBanner:${lang}:original`,
      lang,
      "Outlook's first-contact banner above the quoted copy of a sent mail belongs to the copy",
      `${banner} lee@studio.example. ${tipLink(link)}`,
      "Q",
      ["history"]
    ),
    delivered(
      `firstContactLink:${lang}:original`,
      lang,
      "the link of Outlook's first-contact banner completes the banner",
      `${banner} lee@studio.example. ${tipLink(link)}`,
      "Q",
      ["history"]
    ),
    delivered(
      `firstContactBanner:${lang}:counterexample`,
      lang,
      "the banner words in a typed line above the quoted copy stay typed",
      typed,
      "T",
      ["history", "history"]
    ),
    delivered(
      `firstContactLink:${lang}:counterexample`,
      lang,
      "the link words without the banner stay typed",
      `${link}: ${tipLink("lee@studio.example")}`,
      "T",
      ["history", "history"]
    ),
  ]
);

const firstContactInvariants: SectionCase[] = [
  delivered(
    "firstContactBanner:en:invariant:do-not",
    "en",
    "the banner with 'do not' instead of the contraction belongs to the copy",
    `You do not often get email from lee@studio.example. ${tipLink("Learn why this is important")}`,
    "Q",
    ["history"]
  ),
  delivered(
    "firstContactLink:de:invariant:oft",
    "de",
    "the German banner with 'oft' belongs to the copy",
    `Sie erhalten nicht oft E-Mails von lee@studio.example. ${tipLink("Erfahren Sie, warum dies wichtig ist")}`,
    "Q",
    ["history"]
  ),
];

const importance = [
  [
    "de",
    "Wichtigkeit",
    "Hoch",
    "Wichtigkeit: hoch, bitte heute noch erledigen.",
  ],
  ["en", "Importance", "High", "Importance: high, please finish it today."],
  [
    "fr",
    "Importance",
    "Haute",
    "Importance : haute, merci de le finir aujourd'hui.",
  ],
] as const;

const importanceCases: SectionCase[] = importance.flatMap(
  ([lang, label, value, typed]) => {
    const item = headerOf(lang);

    const rows = [
      field(item, "from", item.sender),
      field(item, "to", item.recipient),
      `${label}${item.colon}${value}`,
      field(item, "sent", item.date),
      field(item, "subject", item.topic),
    ];

    return [
      kase(
        `mailHeaderImportance:${lang}:original`,
        lang,
        "an importance row inside an Outlook header block keeps the block together",
        quotedReply(item, rows),
        "T Q Q Q Q Q Q"
      ),
      kase(
        `mailHeaderImportance:${lang}:counterexample`,
        lang,
        "the importance label in a typed line stays typed",
        `${item.greeting}\n\n${typed}`,
        "M T"
      ),
    ];
  }
);

const formCases: SectionCase[] = [
  kase(
    "formFieldLabel:de:original",
    "de",
    "a web form's sender and date labels without a dated value stay typed",
    "Neue Anfrage über das Kontaktformular:\n\nAbsender: Lena Brandt <lena@beispielwerk.example>\nGesendet am: gestern\nBetreff: Rückruf\n\nBitte rufen Sie mich zurück.",
    "T T T T T"
  ),
  kase(
    "formFieldLabel:de:counterexample",
    "de",
    "the same labels with a dated value in an Outlook header block start the history",
    "Danke, ich rufe zurück.\n\nAbsender: Lena Brandt <lena@beispielwerk.example>\nGesendet am: Montag, 2. März 2026 10:00\nBetreff: Rückruf\n\nBitte rufen Sie mich zurück.",
    "T Q Q Q Q"
  ),
  kase(
    "formFieldLabel:de:invariant:capitals",
    "de",
    "the form labels in capitals without a dated value stay typed",
    "Neue Anfrage über das Kontaktformular:\n\nABSENDER: Lena Brandt <lena@beispielwerk.example>\nGESENDET AM: gestern\nBETREFF: Rückruf\n\nBitte rufen Sie mich zurück.",
    "T T T T T"
  ),
];

const stampedAttributions = [
  [
    "de",
    "Am 02.03.2026 um 10:00 hat Lena Brandt geschrieben:",
    "Am Montag hat Lena geschrieben:",
  ],
  [
    "es",
    "El lun, 2 mar 2026 a las 10:00, Lucía Romero escribió:",
    "El jefe escribió:",
  ],
  [
    "it",
    "Il giorno lun 2 mar 2026 alle ore 10:00 Giulia Conti ha scritto:",
    "Il capo ha scritto:",
  ],
  [
    "nl",
    "Op ma 2 mrt 2026 om 10:00 schreef Sanne de Vries:",
    "Op maandag schreef ze nog:",
  ],
  [
    "pt",
    "Em seg., 2 de mar. de 2026 às 10:00, Inês Costa escreveu:",
    "Em resposta, a chefe escreveu:",
  ],
] as const;

const plainAttributions = [
  [
    "de",
    "Am Montag, 2. März 2026 schrieb Lena Brandt:",
    "Am Montag schrieb Jonas noch: lass uns das verschieben.",
  ],
  [
    "en",
    "On Monday, March 2, 2026, Lena Brant wrote:",
    "On Monday Lena wrote: let's move it to Thursday.",
  ],
  [
    "fr",
    "Le lundi 2 mars 2026, Claire Martin a écrit :",
    "Le directeur a écrit : on décale à jeudi.",
  ],
] as const;

const attributionCases: SectionCase[] = [
  ...plainAttributions.flatMap(([lang, line, typed]) => {
    const item = headerOf(lang);

    return [
      kase(
        `replyAttribution:${lang}:original`,
        lang,
        "an attribution without a clock time above a quotation is reply history",
        `${item.reply}\n\n${line}\n> ${item.quoted}`,
        "T Q Q"
      ),
      kase(
        `replyAttribution:${lang}:counterexample`,
        lang,
        "the attribution words in a typed sentence stay typed",
        `${item.greeting}\n\n${typed}`,
        "M T"
      ),
    ];
  }),
  ...stampedAttributions.flatMap(([lang, line, unstamped]) => {
    const item = headerOf(lang);

    return [
      kase(
        `stampedReplyAttribution:${lang}:original`,
        lang,
        "an attribution with a clock time above a quotation is reply history",
        `${item.reply}\n\n${line}\n> ${item.quoted}`,
        "T Q Q"
      ),
      kase(
        `stampedReplyAttribution:${lang}:counterexample`,
        lang,
        "the same wording without a clock time, in typed text above a quotation, stays typed",
        `${item.reply}\n\n${unstamped}\n> ${item.quoted}`,
        "T M M"
      ),
    ];
  }),
  kase(
    "replyAttribution:en:invariant:crlf",
    "en",
    "an English attribution with CRLF line ends is reply history",
    `${english.reply}\n\nOn Monday, March 2, 2026, Lena Brant wrote:\n> ${english.quoted}`,
    "T Q Q",
    {
      input: {
        text: `${english.reply}\r\n\r\nOn Monday, March 2, 2026, Lena Brant wrote:\r\n> ${english.quoted}`,
      },
    }
  ),
  kase(
    "stampedReplyAttribution:es:invariant:capitals",
    "es",
    "a Spanish attribution in capitals with a clock time is reply history",
    `${headerOf("es").reply}\n\nEL LUN, 2 MAR 2026 A LAS 10:00, LUCÍA ROMERO ESCRIBIÓ:\n> ${headerOf("es").quoted}`,
    "T Q Q"
  ),
];

const importanceInvariants: SectionCase[] = [
  kase(
    "mailHeaderImportance:de:invariant:capitals",
    "de",
    "an importance row in capitals inside an Outlook header block keeps the block together",
    quotedReply(german, [
      field(german, "from", german.sender),
      field(german, "to", german.recipient),
      "WICHTIGKEIT: Hoch",
      field(german, "sent", german.date),
      field(german, "subject", german.topic),
    ]),
    "T Q Q Q Q Q Q"
  ),
];

const nestedLead = (item: HeaderLanguage, lead: string) =>
  `${quotedReply(item, headerRows(item))}\n\n> ${lead}\n> ${item.quoted}`;

const mailboxLeads = [
  [
    "de",
    "Lena von Arx <lena@beispielwerk.example>",
    "Lena von Arx kommt morgen ins Büro.",
  ],
  [
    "fr",
    "Claire de La Tour <claire@exemple.example>",
    "Claire de La Tour arrive demain au bureau.",
  ],
  [
    "es",
    "Lucía de la Cruz <lucia@ejemplo.example>",
    "Lucía de la Cruz llega mañana a la oficina.",
  ],
  [
    "it",
    "Giulia della Rosa <giulia@esempio.example>",
    "Giulia della Rosa arriva domani in ufficio.",
  ],
  [
    "nl",
    "Sanne van Dijk <sanne@voorbeeld.example>",
    "Sanne van Dijk komt morgen naar kantoor.",
  ],
  [
    "pt",
    "Inês da Costa <ines@exemplo.example>",
    "Inês da Costa chega amanhã ao escritório.",
  ],
] as const;

const nameCases: SectionCase[] = mailboxLeads.flatMap(([lang, who, typed]) => {
  const item = headerOf(lang);

  return [
    kase(
      `nameParticle:${lang}:original`,
      lang,
      "a dated line with a sender whose name holds a particle introduces the quotation",
      `${item.reply}\n\n2026-03-02 10:00 ${who}:\n> ${item.quoted}`,
      "T Q Q"
    ),
    kase(
      `nameParticle:${lang}:counterexample`,
      lang,
      "the particle inside a name in a typed sentence stays typed",
      `${item.greeting}\n\n${typed}`,
      "M T"
    ),
  ];
});

const conjunctions = [
  ["de", "Jonas und Mia Weber", "Jonas und Mia kommen morgen."],
  ["en", "Jonas and Mia Webb", "Jonas and Mia arrive tomorrow."],
  ["fr", "Jules et Léa Petit", "Jules et Léa arrivent demain."],
  ["es", "Pablo y Marta Ruiz", "Pablo y Marta llegan mañana."],
  ["it", "Marco e Sara Galli", "Marco e Sara arrivano domani."],
  ["pt", "Rui e Rita Santos", "O Rui e a Rita chegam amanhã."],
] as const;

const conjunctionCases: SectionCase[] = conjunctions.flatMap(
  ([lang, who, typed]) => {
    const item = headerOf(lang);

    return [
      kase(
        `nameConjunction:${lang}:original`,
        lang,
        "a dated lead row inside reply history that names two senders joined by a conjunction",
        nestedLead(item, `2026-03-02 10:00 ${who}:`),
        "T Q Q Q Q Q Q Q Q"
      ),
      kase(
        `nameConjunction:${lang}:counterexample`,
        lang,
        "the conjunction between names in a typed sentence stays typed",
        `${item.greeting}\n\n${typed}`,
        "M T"
      ),
    ];
  }
);

const functionWords = [
  ["de", "Die Rechnung", "Die Rechnung kommt morgen."],
  ["en", "The invoice", "The invoice arrives tomorrow."],
  ["fr", "Cette facture", "Cette facture arrive demain."],
  ["es", "Esta factura", "Esta factura llega mañana."],
  ["it", "Questa fattura", "Questa fattura arriva domani."],
] as const;

const functionWordCases: SectionCase[] = functionWords.flatMap(
  ([lang, lead, typed]) => {
    const item = headerOf(lang);

    return [
      kase(
        `functionWord:${lang}:original`,
        lang,
        "a dated lead row inside reply history that starts with a function word names no sender",
        nestedLead(item, `2026-03-02 10:00 ${lead}:`),
        "T Q Q Q Q Q Q Q Q"
      ),
      kase(
        `functionWord:${lang}:counterexample`,
        lang,
        "the function word in a typed sentence stays typed",
        `${item.greeting}\n\n${typed}`,
        "M T"
      ),
    ];
  }
);

const articles = [
  ["en", "A Webb", "A courier comes tomorrow."],
  ["es", "El Amrani", "El mensajero llega mañana."],
  ["fr", "Le Goff", "Le coursier arrive demain."],
] as const;

const articleCases: SectionCase[] = articles.flatMap(([lang, who, typed]) => {
  const item = headerOf(lang);

  return [
    kase(
      `articleOrName:${lang}:original`,
      lang,
      "a dated lead row inside reply history whose sender's name starts with an article-like word",
      nestedLead(item, `2026-03-02 10:00 ${who}:`),
      "T Q Q Q Q Q Q Q Q"
    ),
    kase(
      `articleOrName:${lang}:counterexample`,
      lang,
      "the article in a typed sentence stays typed",
      `${item.greeting}\n\n${typed}`,
      "M T"
    ),
  ];
});

const openers = [
  [
    "en",
    "On Monday, March 2, 2026, Lena Brant wrote:",
    "On Monday Lena wrote: let's move it to Thursday.",
  ],
  [
    "fr",
    "Le lundi 2 mars 2026, Claire Martin a écrit :",
    "Le directeur a écrit : on décale à jeudi.",
  ],
  [
    "es",
    "El lun, 2 mar 2026 a las 10:00, Lucía Romero escribió:",
    "El jefe escribió: lo movemos al jueves.",
  ],
  [
    "it",
    "Il giorno lun 2 mar 2026 alle ore 10:00 Giulia Conti ha scritto:",
    "Il capo ha scritto: spostiamo a giovedì.",
  ],
  [
    "pt",
    "Em seg., 2 de mar. de 2026 às 10:00, Inês Costa escreveu:",
    "Em resposta, a chefe escreveu: adiamos.",
  ],
] as const;

const openerCases: SectionCase[] = openers.flatMap(([lang, line, typed]) => {
  const item = headerOf(lang);

  return ["attributionOpener", "attributionVerb"].flatMap((name) => [
    kase(
      `${name}:${lang}:original`,
      lang,
      "an attribution that opens with its date and ends with the verb introduces the quotation",
      `${item.reply}\n\n${line}\n> ${item.quoted}`,
      "T Q Q"
    ),
    kase(
      `${name}:${lang}:counterexample`,
      lang,
      "the opener and the verb in a typed sentence stay typed",
      `${item.greeting}\n\n${typed}`,
      "M T"
    ),
  ]);
});

const requests = [
  [
    "de",
    "Bitte Lena <lena@beispielwerk.example>",
    "Bitte Lena Brandt morgen zurückrufen.",
  ],
  [
    "en",
    "Please Call Lena <lena@example.example>",
    "Please call Lena Brant tomorrow.",
  ],
] as const;

const requestCases: SectionCase[] = requests.flatMap(([lang, who, typed]) => {
  const item = headerOf(lang);

  return [
    kase(
      `addressedRequestStart:${lang}:original`,
      lang,
      "a dated line with a mailbox that starts with a request names no sender",
      `${item.reply}\n\n2026-03-02 10:00 ${who}:\n> ${item.quoted}`,
      "T T M"
    ),
    kase(
      `addressedRequestStart:${lang}:counterexample`,
      lang,
      "the request in a typed sentence stays typed",
      `${item.greeting}\n\n${typed}`,
      "M T"
    ),
  ];
});

const pointerQuestions = [
  [
    "de",
    "Können Sie prüfen, ob diese Signatur so passt?",
    "Können Sie prüfen, ob die Rechnung so passt?",
  ],
  [
    "en",
    "Could you check whether this signature is right?",
    "Could you check whether the invoice is right?",
  ],
  [
    "fr",
    "Pouvez-vous vérifier si cette signature est correcte ?",
    "Pouvez-vous vérifier si la facture est correcte ?",
  ],
] as const;

const card = [
  "Viele Grüße",
  "Kai Berger",
  "Vertrieb",
  "ACME GmbH",
  "Tel. +49 30 1234567",
];

const pointerCases: SectionCase[] = pointerQuestions.flatMap(
  ([lang, question, other]) =>
    ["quotedTextPointer", "quotedTextNoun"].flatMap((name) => [
      kase(
        `${name}:${lang}:original`,
        lang,
        "a question about this signature makes the card below it typed",
        `${question}\n\n${card.join("\n")}`,
        "T T T T T T"
      ),
      kase(
        `${name}:${lang}:counterexample`,
        lang,
        "a question about something else leaves the card below it a signature",
        `${other}\n\n${card.join("\n")}`,
        "T S S S S S"
      ),
    ])
);

const mixedInvariants: SectionCase[] = [
  kase(
    "attributionOpener:it:invariant:il",
    "it",
    "an Italian attribution that opens with Il alone introduces the quotation",
    `${headerOf("it").reply}\n\nIl lun 2 mar 2026 alle ore 10:00 Giulia Conti ha scritto:\n> ${headerOf("it").quoted}`,
    "T Q Q"
  ),
  kase(
    "attributionVerb:en:invariant:crlf",
    "en",
    "an English attribution with CRLF line ends introduces the quotation",
    `${english.reply}\n\nOn Monday, March 2, 2026, Lena Brant wrote:\n> ${english.quoted}`,
    "T Q Q",
    {
      input: {
        text: `${english.reply}\r\n\r\nOn Monday, March 2, 2026, Lena Brant wrote:\r\n> ${english.quoted}`,
      },
    }
  ),
  kase(
    "nameParticle:nl:invariant:ten",
    "nl",
    "a dated line with a sender whose name holds the particle ten introduces the quotation",
    `${headerOf("nl").reply}\n\n2026-03-02 10:00 Sanne ten Bosch <sanne@voorbeeld.example>:\n> ${headerOf("nl").quoted}`,
    "T Q Q"
  ),
  kase(
    "nameConjunction:en:invariant:capitals",
    "en",
    "a lead row in capitals inside reply history that names two senders",
    nestedLead(english, "2026-03-02 10:00 JONAS AND MIA WEBB:"),
    "T Q Q Q Q Q Q Q Q"
  ),
  kase(
    "functionWord:en:invariant:capitals",
    "en",
    "a lead row in capitals inside reply history that starts with a function word",
    nestedLead(english, "2026-03-02 10:00 THE INVOICE:"),
    "T Q Q Q Q Q Q Q Q"
  ),
  kase(
    "articleOrName:es:invariant:los",
    "es",
    "a lead row inside reply history whose sender's name starts with Los",
    nestedLead(headerOf("es"), "2026-03-02 10:00 Los Santos García:"),
    "T Q Q Q Q Q Q Q Q"
  ),
  kase(
    "addressedRequestStart:en:invariant:contact",
    "en",
    "a dated line with a mailbox that starts with Contact names no sender",
    `${english.reply}\n\n2026-03-02 10:00 Contact Lena <lena@example.example>:\n> ${english.quoted}`,
    "T T M"
  ),
  kase(
    "quotedTextPointer:de:invariant:folgender",
    "de",
    "a question about the following notice makes the card below it typed",
    `Ist folgender Hinweis so in Ordnung?\n\n${card.join("\n")}`,
    "T T T T T T"
  ),
  kase(
    "quotedTextNoun:en:invariant:footer",
    "en",
    "a question about the footer below makes the card below it typed",
    `Is the following footer okay?\n\n${card.join("\n")}`,
    "T T T T T T"
  ),
];

const mixedCases: SectionCase[] = [
  ...mixedInvariants,
  ...importanceInvariants,
  ...nameCases,
  ...conjunctionCases,
  ...functionWordCases,
  ...articleCases,
  ...openerCases,
  ...requestCases,
  ...pointerCases,
];

const asks = new Map([
  ["cs", "můžete zkontrolovat štítek?"],
  ["da", "kan du tjekke etiketten?"],
  ["de", "können Sie das Etikett prüfen?"],
  ["en", "can you check the label?"],
  ["es", "¿puede revisar la etiqueta?"],
  ["fr", "pouvez-vous vérifier l'étiquette ?"],
  ["it", "può controllare l'etichetta?"],
  ["nb", "kan du sjekke etiketten?"],
  ["nl", "kunt u het etiket controleren?"],
  ["pl", "czy może Pan sprawdzić etykietę?"],
  ["pt", "pode verificar a etiqueta?"],
  ["ru", "можете проверить этикетку?"],
  ["sv", "kan du kontrollera etiketten?"],
  ["tr", "etiketi kontrol edebilir misiniz?"],
]);

const mobileEnd = (id: string, lang: string, scenario: string, line: string) =>
  kase(id, lang, scenario, `${asks.get(lang) ?? ""}\n\n${line}`, "T S");

const mobileTyped = (
  id: string,
  lang: string,
  scenario: string,
  line: string
) => kase(id, lang, scenario, `${asks.get(lang) ?? ""}\n\n${line}`, "T T");

type MobileTable = readonly (readonly [string, string, string])[];

const mobilePairs = (
  name: string,
  table: MobileTable,
  original: string,
  counterexample: string
) =>
  table.flatMap(([lang, line, typed]) => [
    mobileEnd(`${name}:${lang}:original`, lang, original, line),
    mobileTyped(`${name}:${lang}:counterexample`, lang, counterexample, typed),
  ]);

const sentLeads: MobileTable = [
  [
    "de",
    "Gesendet von meinem iPhone",
    "Gesendet von meinem iPhone habe ich nur das erste Foto.",
  ],
  [
    "en",
    "Sent from my iPhone",
    "Sent from my iPhone while travelling, so the photos are small.",
  ],
  [
    "fr",
    "Envoyé de mon iPhone",
    "Envoyé de mon iPhone pendant la réunion, désolée pour le retard.",
  ],
  [
    "es",
    "Enviado desde mi iPhone",
    "Enviado desde mi iPhone en el tren, revisa los adjuntos.",
  ],
  [
    "it",
    "Inviato da iPhone",
    "Inviato da iPhone in treno, controlla gli allegati.",
  ],
  [
    "nl",
    "Verzonden vanaf mijn iPhone",
    "Verzonden vanaf mijn iPhone in de trein, dus kort.",
  ],
  [
    "pt",
    "Enviado do meu iPhone",
    "Enviado do meu iPhone no comboio, vê os anexos.",
  ],
  [
    "pl",
    "Wysłane z iPhone'a",
    "Wysłane z iPhone'a w pociągu, sprawdź załączniki.",
  ],
  [
    "sv",
    "Skickat från min iPhone",
    "Skickat från min iPhone på tåget, kolla bilagorna.",
  ],
  [
    "da",
    "Sendt fra min iPhone",
    "Sendt fra min iPhone i toget, tjek vedhæftningerne.",
  ],
  [
    "cs",
    "Odesláno z iPhonu",
    "Odesláno z iPhonu ve vlaku, zkontroluj přílohy.",
  ],
  [
    "ru",
    "Отправлено с iPhone",
    "Отправлено с iPhone в поезде, проверь вложения.",
  ],
];

const possessives: MobileTable = [
  [
    "de",
    "Gesendet von meinem Samsung Galaxy",
    "Gesendet von meinem Schreibtisch im Büro.",
  ],
  ["en", "Sent from my Galaxy", "Sent from my desk at home, as usual."],
  [
    "fr",
    "Envoyé de mon Samsung Galaxy",
    "Envoyé de mon bureau à la maison, comme d'habitude.",
  ],
  [
    "es",
    "Enviado desde mi Samsung Galaxy",
    "Enviado desde mi despacho en casa, como siempre.",
  ],
  [
    "it",
    "Inviato dal mio Samsung Galaxy",
    "Inviato dal mio ufficio a casa, come sempre.",
  ],
  [
    "nl",
    "Verzonden vanaf mijn Samsung Galaxy",
    "Verzonden vanaf mijn bureau thuis, zoals altijd.",
  ],
  [
    "pt",
    "Enviado do meu Samsung Galaxy",
    "Enviado do meu escritório em casa, como sempre.",
  ],
  [
    "pl",
    "Wysłane z mojego Samsung Galaxy",
    "Wysłane z mojego biura w domu, jak zawsze.",
  ],
];

const nouns: MobileTable = [
  [
    "de",
    "Von meinem Handy gesendet",
    "Von meinem Handy aus geht das leider nicht.",
  ],
  [
    "en",
    "Sent from my mobile",
    "Sent from my mobile while on the train, so the photo is small.",
  ],
  [
    "fr",
    "Envoyé de mon téléphone",
    "Envoyé de mon téléphone dans le train, la photo est petite.",
  ],
  [
    "es",
    "Enviado desde mi móvil",
    "Enviado desde mi móvil en el tren, la foto es pequeña.",
  ],
  [
    "it",
    "Inviato dal mio cellulare",
    "Inviato dal mio cellulare in treno, la foto è piccola.",
  ],
  [
    "nl",
    "Verzonden vanaf mijn mobiel",
    "Verzonden vanaf mijn mobiel in de trein, de foto is klein.",
  ],
  [
    "pt",
    "Enviado do meu telemóvel",
    "Enviado do meu telemóvel no comboio, a foto é pequena.",
  ],
  [
    "pl",
    "Wysłane z mojego telefonu",
    "Wysłane z mojego telefonu w pociągu, zdjęcie jest małe.",
  ],
];

const linkWords: MobileTable = [
  [
    "de",
    "Gesendet von meinem Handy auf Android",
    "Gesendet von meinem Handy auf der Baustelle, sorry.",
  ],
  [
    "en",
    "Sent from my phone on Android",
    "Sent from my phone on the train, sorry.",
  ],
  [
    "fr",
    "Envoyé de mon téléphone sur Android",
    "Envoyé de mon téléphone sur le quai, désolée.",
  ],
  [
    "es",
    "Enviado desde mi móvil de Samsung",
    "Enviado desde mi móvil de camino a casa, perdona.",
  ],
  [
    "it",
    "Inviato dal mio telefono di Samsung",
    "Inviato dal mio telefono di lavoro in treno, scusa.",
  ],
  [
    "nl",
    "Verzonden vanaf mijn telefoon op Android",
    "Verzonden vanaf mijn telefoon op het perron, sorry.",
  ],
  [
    "pt",
    "Enviado do meu telemóvel de Samsung",
    "Enviado do meu telemóvel de casa, desculpa.",
  ],
];

const appNouns: MobileTable = [
  [
    "en",
    "Sent from Samsung Email app",
    "Sent from the app, but the photo is missing.",
  ],
  [
    "fr",
    "Envoyé depuis mon courriel Samsung",
    "Envoyé depuis mon courriel du bureau, la photo manque.",
  ],
  [
    "it",
    "Inviato da posta Samsung",
    "Inviato da posta ordinaria, arriva lunedì.",
  ],
];

const appLines: MobileTable = [
  [
    "de",
    "Holen Sie sich Outlook für iOS",
    "Holen Sie sich Outlook für iOS erst nach dem Update.",
  ],
  [
    "en",
    "Get Outlook for iOS",
    "Get Outlook for iOS running again before Friday, please.",
  ],
  [
    "fr",
    "Obtenir Outlook pour iOS",
    "Obtenir Outlook pour iOS a pris une heure hier.",
  ],
  [
    "es",
    "Obtener Outlook para iOS",
    "Obtener Outlook para iOS nos costó una hora ayer.",
  ],
  [
    "it",
    "Scarica Outlook per Android",
    "Scarica Outlook per Android solo dal sito ufficiale.",
  ],
  [
    "pt",
    "Obter o Outlook para iOS",
    "Obter o Outlook para iOS demorou uma hora ontem.",
  ],
  [
    "pl",
    "Pobierz aplikację Outlook dla systemu iOS",
    "Pobierz aplikację Outlook dla systemu iOS dopiero po aktualizacji.",
  ],
  [
    "sv",
    "Hämta Outlook för iOS",
    "Hämta Outlook för iOS först efter uppdateringen.",
  ],
  [
    "da",
    "Hent Outlook til iOS",
    "Hent Outlook til iOS først efter opdateringen.",
  ],
  [
    "cs",
    "Stáhnout Outlook pro iOS",
    "Stáhnout Outlook pro iOS šlo až po aktualizaci.",
  ],
];

const platformPrepositions: MobileTable = [
  ...appLines.filter(
    ([lang]) => lang !== "sv" && lang !== "da" && lang !== "cs"
  ),
  [
    "nl",
    "Outlook voor iOS downloaden",
    "Outlook voor iOS downloaden lukte pas na de update.",
  ],
];

const infinitives: MobileTable = [
  [
    "de",
    "Outlook für iOS beziehen",
    "Outlook für iOS beziehen wir erst nächste Woche.",
  ],
  [
    "nl",
    "Outlook voor iOS downloaden",
    "Outlook voor iOS downloaden lukte pas na de update.",
  ],
];

const ownerLeads: MobileTable = [
  [
    "de",
    "Von meinem iPhone gesendet",
    "Von meinem iPhone gesendet habe ich gestern nichts.",
  ],
  [
    "nl",
    "Vanaf mijn iPhone verzonden",
    "Vanaf mijn iPhone verzonden lukt het niet.",
  ],
];

const participles: MobileTable = [
  [
    "de",
    "Von meinem Samsung Galaxy gesendet",
    "Gesendet habe ich das Paket gestern.",
  ],
  [
    "nl",
    "Vanaf mijn Samsung Galaxy verstuurd",
    "Verstuurd heb ik het pakket gisteren.",
  ],
];

const stems: MobileTable = [
  [
    "de",
    "Von meinem iPhone gesendet",
    "Gesendet wurde das Paket gestern um zehn.",
  ],
  ["en", "Sent from my iPhone", "I sent the file yesterday afternoon."],
  ["fr", "Envoyé de mon iPhone", "Je l'ai envoyé hier après-midi."],
  ["es", "Enviado desde mi iPhone", "Lo he enviado ayer por la tarde."],
  ["it", "Inviato da iPhone", "L'ho inviato ieri pomeriggio."],
  ["nl", "Verzonden vanaf mijn iPhone", "Ik heb het gisteren verzonden."],
  ["pt", "Enviado do meu iPhone", "Enviei ontem à tarde, já foi enviado."],
  ["pl", "Wysłane z iPhone'a", "Wysłałam to wczoraj po południu."],
];

const apologies: MobileTable = [
  [
    "de",
    "Von meinem iPhone gesendet, bitte entschuldigen Sie Tippfehler",
    "Von meinem iPhone gesendet, bitte rufen Sie mich zurück",
  ],
  [
    "en",
    "Sent from my iPhone, please excuse typos",
    "Sent from my iPhone, sorry I missed your call",
  ],
  [
    "fr",
    "Envoyé de mon iPhone, veuillez excuser les fautes de frappe",
    "Envoyé de mon iPhone, rappelez-moi demain",
  ],
  [
    "es",
    "Enviado desde mi iPhone, disculpa la brevedad",
    "Enviado desde mi iPhone, llámame mañana",
  ],
  [
    "it",
    "Inviato da iPhone, scusate eventuali errori di battitura",
    "Inviato da iPhone, chiamami domani",
  ],
  [
    "nl",
    "Verzonden vanaf mijn iPhone, excuseer eventuele typefouten",
    "Verzonden vanaf mijn iPhone, bel me morgen",
  ],
  [
    "pt",
    "Enviado do meu iPhone, desculpe eventuais erros",
    "Enviado do meu iPhone, liga-me amanhã",
  ],
  [
    "pl",
    "Wysłane z iPhone'a, przepraszam za literówki",
    "Wysłane z iPhone'a, zadzwoń jutro",
  ],
];

const mobileCases: SectionCase[] = [
  ...mobilePairs(
    "sentFromLead",
    sentLeads,
    "a client line that sends from a device ends the mail as a signature",
    "the client line with more typed words after the device stays typed"
  ),
  ...mobilePairs(
    "devicePossessive",
    possessives,
    "a client line with a possessive before the device ends the mail as a signature",
    "the possessive before something that is no device stays typed"
  ),
  ...mobilePairs(
    "deviceNoun",
    nouns,
    "a client line that names its device by a noun ends the mail as a signature",
    "the device noun with typed words after it stays typed"
  ),
  ...mobilePairs(
    "deviceLinkWord",
    linkWords,
    "a client line with a small word between device words ends the mail as a signature",
    "the small word before typed words stays typed"
  ),
  ...mobilePairs(
    "appNoun",
    appNouns,
    "a client line that names a mail app ends the mail as a signature",
    "the app noun in a typed sentence stays typed"
  ),
  ...mobilePairs(
    "getAppVerb",
    appLines.filter(([lang]) => lang !== "nl"),
    "a client's app line ends the mail as a signature",
    "the app line with more typed words stays typed"
  ),
  ...mobilePairs(
    "appPlatformPreposition",
    platformPrepositions,
    "a client's app line with its platform ends the mail as a signature",
    "the app line with more typed words stays typed"
  ),
  ...mobilePairs(
    "getAppInfinitive",
    infinitives,
    "a client's app line with its verb last ends the mail as a signature",
    "the app line with more typed words stays typed"
  ),
  ...mobilePairs(
    "sentFromOwnerLead",
    ownerLeads,
    "a client line that names the device before its verb ends the mail as a signature",
    "the same words with more typed words stay typed"
  ),
  ...mobilePairs(
    "sentParticiple",
    participles,
    "a client line whose participle follows the device ends the mail as a signature",
    "the participle in a typed sentence stays typed"
  ),
  ...mobilePairs(
    "mobileClientStem",
    stems,
    "a client line that holds its stem ends the mail as a signature",
    "the stem in a typed sentence stays typed"
  ),
  ...mobilePairs(
    "mobileApology",
    apologies,
    "a client line with an apology for typos ends the mail as a signature",
    "a client line followed by a typed request stays typed"
  ),
  mobileEnd(
    "deviceBrand:intl:original",
    "en",
    "a client line that names a device brand ends the mail as a signature",
    "Sent from my Pixel"
  ),
  mobileTyped(
    "deviceBrand:intl:counterexample",
    "en",
    "a brand in a typed sentence stays typed",
    "Sent from my Pixel while the laptop charges, so the photo is small."
  ),
  mobileEnd(
    "deviceBrand:intl:invariant:capitals",
    "en",
    "a client line with a brand in capitals ends the mail as a signature",
    "Sent from my BLACKBERRY"
  ),
  mobileEnd(
    "appPlatform:intl:original",
    "en",
    "a client's app line with its platform ends the mail as a signature",
    "Get Outlook for Android"
  ),
  mobileTyped(
    "appPlatform:intl:counterexample",
    "en",
    "a platform in a typed sentence stays typed",
    "Get Outlook for Android to stop crashing, please."
  ),
  mobileEnd(
    "appPlatform:intl:invariant:windows",
    "en",
    "a client's app line for a numbered Windows ends the mail as a signature",
    "Get Mail for Windows 11"
  ),
  mobileEnd(
    "sentFromLead:en:invariant:with",
    "en",
    "a client line that sends with an app ends the mail as a signature",
    "Sent with Proton Mail"
  ),
  mobileEnd(
    "devicePossessive:sv:invariant",
    "sv",
    "a Swedish client line with mitt before the device ends the mail as a signature",
    "Skickat från mitt Samsung Galaxy"
  ),
  mobileEnd(
    "deviceNoun:en:invariant:smartphone",
    "en",
    "a client line with a smartphone ends the mail as a signature",
    "Sent from my Samsung smartphone"
  ),
  mobileEnd(
    "deviceLinkWord:en:invariant:capitals",
    "en",
    "a client line in capitals with a small word ends the mail as a signature",
    "SENT FROM MY PHONE ON ANDROID"
  ),
  mobileEnd(
    "appNoun:en:invariant:mail",
    "en",
    "a client line that names a mail app by its brand ends the mail as a signature",
    "Sent from Yahoo Mail for iPhone"
  ),
  mobileEnd(
    "getAppVerb:pt:invariant:baixe",
    "pt",
    "a Brazilian client's app line ends the mail as a signature",
    "Baixe o Outlook para iOS"
  ),
  mobileEnd(
    "appPlatformPreposition:pl:invariant",
    "pl",
    "a Polish client's app line without the word systemu ends the mail as a signature",
    "Pobierz Outlook dla Android"
  ),
  mobileEnd(
    "getAppInfinitive:de:invariant:herunterladen",
    "de",
    "a German app line with herunterladen ends the mail as a signature",
    "Outlook für Android herunterladen"
  ),
  mobileEnd(
    "sentFromOwnerLead:de:invariant:meiner",
    "de",
    "a German client line with meiner before the device ends the mail as a signature",
    "Von meiner Galaxy Watch gesendet"
  ),
  mobileEnd(
    "sentParticiple:nl:invariant",
    "nl",
    "a Dutch client line with verzonden last ends the mail as a signature",
    "Vanaf mijn Samsung Galaxy verzonden"
  ),
  mobileEnd(
    "mobileClientStem:tr:invariant",
    "tr",
    "a Turkish client line ends the mail as a signature",
    "iPhone'umdan gönderildi"
  ),
  mobileEnd(
    "mobileApology:en:invariant:brevity",
    "en",
    "a client line with an apology for brevity ends the mail as a signature",
    "Sent from my iPhone - sorry for the brevity"
  ),
];

export const cases: SectionCase[] = [
  ...headerCases,
  ...headerInvariants,
  ...prefixCases,
  ...prefixInvariants,
  ...bannerCases,
  ...bannerInvariants,
  ...forwardedWordCases,
  ...forwardedWordInvariants,
  ...firstContactCases,
  ...firstContactInvariants,
  ...importanceCases,
  ...formCases,
  ...attributionCases,
  ...mixedCases,
  ...mobileCases,
];
