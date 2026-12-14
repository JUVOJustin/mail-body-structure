import { expect, test } from "vitest";

import { createMailThreads, parseEmailBody } from "../src/index.ts";
import { htmlMailMarkdown } from "../src/markdown.ts";
import { hiddenText } from "./authored.test-utils.ts";

const from = "updates@news.orchid.example";

const profile = (network: string, account = "orchid", label = network) =>
  `<td><a href="https://${network}.example/${account}" title="${label}"><img alt="${label}" src="https://assets.orchid.example/${network}.png"></a></td>`;

const footer = `<p>Thanks,<br>The Orchid Team</p>
<table role="presentation">
<tr><td>Copyright ©&nbsp;2031&nbsp;Orchid, Ltd.<br>42 Rose Lane, Fern Hollow, NY 00000</td></tr>
<tr><td><a href="https://www.orchid.example/">www.orchid.example</a> &nbsp;|&nbsp; <a href="https://help.orchid.example/">Help</a></td></tr>
<tr>${profile("twitter", "orchid", "X")}${profile("github")}${profile("linkedin", "company/orchid-ltd-")}</tr>
</table>`;

const intro =
  '<p>Review the <a href="https://help.orchid.example/report">report</a> before Friday.</p>';

const body = htmlMailMarkdown(intro + footer);

test("a team footer includes the linked icons on first contact and in a thread", () => {
  const thread = createMailThreads(
    [body.replace("Friday", "Tuesday"), body].map((value, i) => ({
      author: "Orchid",
      body: value,
      from,
      id: String(i),
    }))
  ).get("1");

  for (const options of [{ from }, { thread }]) {
    const sections = parseEmailBody(body, options).children;
    expect(sections.map(({ type }) => type)).toEqual(["message", "signature"]);
    expect(sections[0].value.trim()).toBe(
      `${htmlMailMarkdown(intro)}\n\nThanks,`
    );
    expect(hiddenText(body, options)).toEqual([
      ["signature", body.slice(body.indexOf("The Orchid Team"))],
    ]);
    expect(sections.map(({ value }) => value).join("")).toBe(body);
  }
});

test("a team can sign before quoted history without a postal address", () => {
  const small = footer
    .replace("<br>42 Rose Lane, Fern Hollow, NY 00000", "")
    .replace(profile("linkedin", "company/orchid-ltd-"), "")
    .replace("The Orchid Team", "Orchid-Team")
    .replace("Thanks,", "Danke,");

  const source = htmlMailMarkdown(intro + small);
  const history = "\n\nOn Monday, Iris wrote:\n> Is the report ready?";

  const parts = parseEmailBody(source + history, {
    from: "Team <HELLO@ORCHID.EXAMPLE>",
  }).children;

  expect(parts.map(({ type }) => type)).toEqual([
    "message",
    "signature",
    "quote",
  ]);
  expect(parts[1].value.trim()).toBe(
    source.slice(source.indexOf("Orchid-Team"))
  );
  expect(parts[2].value.trim()).toBe(history.trim());
});

test("a copied footer, requests and linked artwork stay visible", () => {
  for (const source of [
    footer.replace("The Orchid Team", "The Ivy Team"),
    footer.replace("Orchid, Ltd.", "Ivy, Ltd."),
    footer.replace("42 Rose Lane", "Please deliver to 42 Rose Lane"),
    footer.replace("help.orchid.example", "other.example"),
    footer.replace("Help", "Approve now"),
    footer.replace("Help", "Approve"),
    footer.replace("github.example", "other.github.example"),
    `<p>Please proofread this signature:</p>${footer}`,
    footer.replace("github.example/orchid", "github.example/other"),
    footer.replace("orchid-ltd-", "orchid-inc-"),
    footer.replace("twitter.example", "gallery.example"),
    footer.replace("github.example/orchid", "github.example/orchid/report"),
    footer.replace("help.orchid.example/", "help.orchid.example/approve"),
    footer.replace("Thanks,", "Billing contact:"),
    footer.replace(profile("github"), profile("twitter", "orchid", "X")),
    footer.replace("www.orchid.example</a>", "www.ivy.example</a>"),
    footer.replace("assets.orchid.example", "cdn.other.example"),
    footer.replace(
      "Copyright ©&nbsp;2031&nbsp;Orchid, Ltd.",
      "Please check this address."
    ),
    `<p>Forwarded message</p>${footer}`,
    `${footer}<p>Use the second link to confirm.</p>`,
  ]) {
    expect(hiddenText(htmlMailMarkdown(intro + source), { from })).toEqual([]);
  }

  expect(hiddenText(body, { from, protectedLines: [[3, 6]] })).toEqual([]);

  for (const sender of [undefined, "info@other.example", "a@gmail.com"]) {
    expect(hiddenText(body, { from: sender })).toEqual([]);
  }
});
