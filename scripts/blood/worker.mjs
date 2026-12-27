export const worker = (parse) => ({
  async fetch(request) {
    if (request.method === "GET") {
      return new Response("ready");
    }

    const { cases, repeats } = await request.json();

    if (!repeats) {
      return new Response(
        `[${cases.map(([body, options]) => parse(body, options)).join(",")}]`
      );
    }

    let count = 0;

    for (let i = 0; i < repeats; i += 1) {
      for (const [body, options] of cases) {
        count += parse(body, options).length;
      }
    }

    return Response.json(count);
  },
});
