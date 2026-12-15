import { ScrollViewStyleReset } from 'expo-router/html';
import type { ReactNode } from 'react';

export default function Root({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no" />
        <ScrollViewStyleReset />
        <style dangerouslySetInnerHTML={{ __html: responsiveBackground }} />
      </head>
      <body>{children}</body>
    </html>
  );
}

const responsiveBackground = `
html, body, #root {
  height: 100%;
  width: 100%;
}
body {
  background-color: #000000;
  margin: 0;
  overflow: hidden;
}
#root, [data-reactroot] {
  display: flex;
  flex: 1;
  min-height: 100%;
  width: 100%;
}
/* Let RN-web flex layouts fill the viewport instead of collapsing to phone width */
div[data-testid="root"], #root > div {
  width: 100% !important;
  max-width: 100% !important;
  flex: 1;
}
img, svg {
  max-width: 100%;
  height: auto;
}
@media (prefers-color-scheme: dark) {
  body {
    background-color: #000000;
  }
}
@media (min-width: 720px) {
  body {
    overflow: auto;
  }
}
`;
