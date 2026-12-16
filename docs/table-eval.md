# Evaluating email tables

The offline evaluation compares the actual cell text and order after rendering Markdown with GFM. It counts unwanted grids separately. The source HTML stays outside this repository. No email client, network access or template engine is needed during evaluation.

Place these repositories side by side under one directory at the linked revisions.

| Directory | Templates | Expected grids |
| --- | --: | --- |
| [email-blueprints](https://github.com/mailchimp/email-blueprints/tree/4d4daa85a8107baf128b88dd3baaf16137befb8e) | 44 | One scoped report in `transactional_tabular.html` |
| [Cerberus](https://github.com/emailmonday/Cerberus/tree/af3cec9dd12fbbea0c6e9a1b0bf82a0479726957) | 3 | None, including the responsive layout with `th` cells |
| [postmark-templates](https://github.com/ActiveCampaign/postmark-templates/tree/fa73527acb4eb59cf673a54572d213e908f1515c) | 11 | One each in the invoice and receipt, populated with two synthetic line items |
| [transactional-email-templates](https://github.com/mailgun/transactional-email-templates/tree/e05e59e8c1e0fa7ffbacc7a165a609fd37c590b5) | 3 | One headerless bill in `billing.html` |

```sh
pnpm run build
node scripts/evaluate-tables.mjs /path/to/templates
node scripts/evaluate-tables.mjs /path/to/templates /path/to/other/dist/markdown.js
```

A missing grid can still have readable text. A changed grid has a cell mismatch. For headerless bills an empty Markdown header preserves the first item as data. These templates share layouts, so the results measure coverage of specific patterns. They do not estimate accuracy on a mailbox.

The offline Vitest cases under "tables" in `test/markdown.test.ts` and the table rows of `test/markdown.fixture.ts` also cover the [MJML table example](https://github.com/mjmlio/mjml/tree/master/packages/mjml-table) using invented data.
