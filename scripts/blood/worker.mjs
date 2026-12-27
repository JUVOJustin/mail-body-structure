export const worker = (parse) => ({
  async fetch(request) {
    if (request.method === "GET") {
      return new Response("ready");
    }

    const { cases, repeats } = await request.json();

    if (!repeats) {
      return Response.json(
        cases.map(([body, options]) => parse(body, options))
      );
    }

    let count = 0;

    for (let i = 0; i < repeats; i += 1) {
      for (const [body, options] of cases) {
        const result = parse(body, options);
        count +=
          result?.document?.children?.length ??
          result?.children?.length ??
          result?.length ??
          0;
      }
    }

    return Response.json(count);
  },
});
