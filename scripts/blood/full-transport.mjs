export const route = (invoke, transport) => {
  const calls = new Map([1, 2, 3, 18].map((id) => [id, transport(invoke, id)]));

  return (source, { id, args }) => calls.get(id)(source, args);
};
