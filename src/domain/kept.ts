/**
 * Work remembered by what went into it, outliving the component that asked:
 * a tab left and opened again finds its figures done. By identity, so its
 * inputs must be shared ones (the queries of `db/live.ts`, what another
 * `kept` gave back); the few last answers are kept.
 */
export function kept<A extends readonly unknown[], R>(
  work: (...inputs: A) => R,
  most = 6,
): (...inputs: A) => R {
  const known: Array<{ inputs: A; result: R }> = [];
  return (...inputs) => {
    const i = known.findIndex((k) => k.inputs.every((v, n) => Object.is(v, inputs[n])));
    const [hit = { inputs, result: work(...inputs) }] = i < 0 ? [] : known.splice(i, 1);
    known.unshift(hit);
    known.length = Math.min(known.length, most);
    return hit.result;
  };
}
