/** One round of the agent: the prompt, what the LLM answered, what the validator said and what the tool returned. */
export type Step = { n: number; prompt: string; retry?: boolean; waiting: boolean; t0: number; reply?: any; validation?: any; tool?: any };
export const pretty = (v: any) => { try { return JSON.stringify(v, null, 2); } catch { return String(v); } };
export const parse = (s: any) => { try { return JSON.parse(s); } catch { return s; } };
