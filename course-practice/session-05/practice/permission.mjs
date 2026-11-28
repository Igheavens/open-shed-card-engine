// Worksheet helper. The MCP runtime does not import it.
// Permit only the read-only lookup_rule operation; deny everything else.
export function isPermittedTool(name) {
  return name === 'lookup_rule';
}
