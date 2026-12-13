//helpers to compare the scopes a service needs with the ones a user granted. Pure functions, no framework.

//providers write the same scope differently: github answers "repo,read:user", microsoft may prefix graph scopes with their resource url
function normalize(scope: string): string {
  return scope.toLowerCase().replace(/^https:\/\/graph\.microsoft\.com\//, "");
}

//scopes are space separated (github: comma separated)
export function splitScopes(scopes: string | null | undefined): string[] {
  return (scopes ?? "").split(/[\s,]+/).filter((scope) => scope.length > 0);
}

//the first list keeps its order, duplicates are dropped
export function mergeScopes(...lists: string[][]): string[] {
  return [...new Set(lists.flat())];
}

//which of the required scopes are not granted. Nothing is missing when the connection doesn't record its scopes:
//we can't tell, and refusing to run would break workflows that work.
export function missingScopes(
  granted: string | null | undefined,
  required: string[]
): string[] {
  const have = new Set(splitScopes(granted).map(normalize));
  if (have.size === 0) return [];
  return required.filter((scope) => !have.has(normalize(scope)));
}
