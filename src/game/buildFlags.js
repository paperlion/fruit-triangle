export function debugToolsEnabled(env = import.meta.env) {
  if (!env) return false;
  if (env.DEV) return true;
  return env.VITE_BUILD_CHANNEL === 'test';
}

export function testEntryEnabled(env = import.meta.env) {
  return debugToolsEnabled(env);
}

export const SHOW_DEBUG_TOOLS = debugToolsEnabled();
export const SHOW_TEST_ENTRY = testEntryEnabled();
