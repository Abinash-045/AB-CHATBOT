declare module 'react-syntax-highlighter' {
  import * as React from 'react';
  export interface SyntaxHighlighterProps extends React.HTMLAttributes<HTMLElement> {
    language?: string;
    style?: any;
    PreTag?: React.ElementType;
    children?: React.ReactNode;
    showLineNumbers?: boolean;
    wrapLines?: boolean;
  }
  export class Prism extends React.Component<SyntaxHighlighterProps> {}
}

declare module 'react-syntax-highlighter/dist/esm/styles/prism' {
  export const oneDark: any;
  export const oneLight: any;
}



