export const ANTIGRAVITY_DARK_THEME_NAME = "github-dark";
export const ANTIGRAVITY_LIGHT_THEME_NAME = "github-light";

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
  monaco.editor.defineTheme(ANTIGRAVITY_LIGHT_THEME_NAME, {
    base: "vs",
    inherit: true,
    rules: [
      { token: "comment", foreground: "6e7781", fontStyle: "italic" },
      { token: "keyword", foreground: "cf222e" },
      { token: "string", foreground: "0a3069" },
      { token: "number", foreground: "0550ae" },
      { token: "type", foreground: "953800" },
      { token: "function", foreground: "8250df" },
      { token: "variable", foreground: "24292f" },
    ],
    colors: {
      "editor.background": "#f6f8fa",
      "editor.foreground": "#24292f",
      "editor.lineHighlightBackground": "#eaeef2",
      "editor.selectionBackground": "#bbdfff",
      "editorCursor.foreground": "#4f46e5",
      "editorLineNumber.foreground": "#8c959f",
      "editorLineNumber.activeForeground": "#24292f",
      "editorGutter.background": "#f6f8fa",
      "editorWidget.background": "#ffffff",
      "editorWidget.border": "#d0d7de",
      "editorSuggestWidget.background": "#ffffff",
      "editorSuggestWidget.border": "#d0d7de",
      "editorSuggestWidget.selectedBackground": "#eaeef2",
    },
  });

  monaco.editor.defineTheme(ANTIGRAVITY_DARK_THEME_NAME, {
    base: "vs-dark",
    inherit: true,
    rules: [
      { token: "comment", foreground: "8b949e", fontStyle: "italic" },
      { token: "keyword", foreground: "ff7b72" },
      { token: "string", foreground: "a5d6ff" },
      { token: "number", foreground: "79c0ff" },
      { token: "type", foreground: "ffa657" },
      { token: "function", foreground: "d2a8ff" },
      { token: "variable", foreground: "e6edf3" },
    ],
    colors: {
      "editor.background": "#0d1117",
      "editor.foreground": "#e6edf3",
      "editor.lineHighlightBackground": "#161b22",
      "editor.selectionBackground": "#264f78",
      "editorCursor.foreground": "#818cf8",
      "editorLineNumber.foreground": "#6e7681",
      "editorLineNumber.activeForeground": "#e6edf3",
      "editorGutter.background": "#0d1117",
      "editorWidget.background": "#161b22",
      "editorWidget.border": "#30363d",
      "editorSuggestWidget.background": "#161b22",
      "editorSuggestWidget.border": "#30363d",
      "editorSuggestWidget.selectedBackground": "#21262d",
    },
  });
}
