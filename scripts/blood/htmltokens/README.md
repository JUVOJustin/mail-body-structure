# htmltokens

This Blood package reads tag names, attributes, text and declarations as UTF-8 byte ranges. It has no package dependencies, FFI or host capabilities. Use it when your application owns the meaning of the markup and needs neither a document tree nor URL handling.

In a local Blood workspace, include this directory as a member alongside your application. Add `Dep { name: "htmltokens" }` to the application's `deps`. For a published Git revision containing this package, use `blood pkg add github:Citation-Media/html-parser@REV --path bench/htmltokens` with the full commit hash in place of `REV`. Commit the generated package lock with the consumer.

```blood
pub fn first_href(src: str) -> Option<str> {
    let cursor = htmltokens.Cursor {}
    while cursor.at < src.len() {
        let t = cursor.next(src) ?? break
        if t.kind != htmltokens.OPEN && t.kind != htmltokens.EMPTY { continue }
        if !std.text.eq_ignore_ascii_case(src[t.start..t.end],"a") { continue }
        let attrs = src[t.end..t.after-1]
        if htmltokens.attribute(attrs,"href") is .Some(value) {
            return .Some(value.to_owned())
        }
    }
    .None
}
```

- Start a fresh cursor for each input. Pass the same complete string to each call. The cursor reads one token at a time without retaining a token list. It does not accept successive network chunks.
- Every range is half-open. For `OPEN`, `CLOSE` and `EMPTY` the slice `start..end` contains the name in its original case. `after` points just past the closing angle bracket. `EMPTY` means an explicit self-closing slash. Ordinary HTML void elements can produce `OPEN`.
- For `TEXT`, `DECL` (including comments) and `INCOMPLETE` the range contains the entire token. The last event for an unfinished tag is `INCOMPLETE`. A truncated comment is a declaration through EOF. Script and other raw text use matching end-tag delimiters.
- `attribute` searches a raw attribute slice case-insensitively. It returns the first value, `.Some("")` for a bare or empty attribute and `.None` if missing. The borrowed value keeps entity references as written. Callers decide when to decode.
- The full parser uses `tokenize` to fill an initially empty vector of four-word records in the same scan. Set a nonzero word limit divisible by four. Discard the vector on failure. This mode drops unfinished tags and can omit declarations.

This layer performs lexical scanning. Consumers own element nesting, implied end tags, entity decoding, layout decisions, URL policy and sanitization.
