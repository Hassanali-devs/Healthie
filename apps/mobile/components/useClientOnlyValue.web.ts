// Web client bundle has no server pass — match the native helper and return the client value.
export function useClientOnlyValue<S, C>(_server: S, client: C): S | C {
  return client;
}
