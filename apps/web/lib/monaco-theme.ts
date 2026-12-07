export const ANTIGRAVITY_DARK_THEME_NAME = "antigravity-dark";

export interface MonacoInstance {
  editor: {
    defineTheme(
      themeName: string,
      themeData: {
        base: "vs" | "vs-dark" | "hc-black" | "hc-light";
        inherit: boolean;
        rules: Array<{ token: string; foreground?: string; fontStyle?: string }>;
        colors: Record<string, string>;
      },
    ): void;
    setTheme(themeName: string): void;
  };
}

export function defineAntigravityMonacoTheme(monaco: MonacoInstance): void {
  monaco.editor.defineTheme(ANTIGRAVITY_DARK_THEME_NAME, {
    base: "vs-dark",
    inherit: true,
    rules: [
      { token: "comment", foreground: "6b7280", fontStyle: "italic" },
      { token: "keyword", foreground: "7aa2f7" },
      { token: "string", foreground: "9ece6a" },
      { token: "number", foreground: "ff9e64" },
      { token: "type", foreground: "2ac3de" },
      { token: "function", foreground: "7dcfff" },
      { token: "variable", foreground: "eceef2" },
    ],
    colors: {
      "editor.background": "#121316",
      "editor.foreground": "#eceef2",
      "editor.lineHighlightBackground": "#1c1e24",
      "editor.selectionBackground": "#264f78",
      "editorCursor.foreground": "#4f8ff7",
      "editorLineNumber.foreground": "#5c6370",
      "editorLineNumber.activeForeground": "#aeb5c2",
      "editorGutter.background": "#121316",
      "editorWidget.background": "#181a1f",
      "editorWidget.border": "#2a2d35",
      "editorSuggestWidget.background": "#181a1f",
      "editorSuggestWidget.border": "#2a2d35",
      "editorSuggestWidget.selectedBackground": "#242832",
    },
  });
}
