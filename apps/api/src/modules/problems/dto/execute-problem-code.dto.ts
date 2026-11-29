export const SUPPORTED_CODE_LANGUAGES = [
  "CPP",
  "PYTHON",
  "JAVASCRIPT",
  "JAVA",
] as const;

export type SupportedCodeLanguage =
  (typeof SUPPORTED_CODE_LANGUAGES)[number];

export interface ExecuteProblemCodeDto {
  language: SupportedCodeLanguage;
  sourceCode: string;
  stdin?: string;
}