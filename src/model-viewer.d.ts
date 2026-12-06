import type * as React from "react";

declare global {
  namespace JSX {
    interface IntrinsicElements {
      "model-viewer": React.DetailedHTMLProps<React.HTMLAttributes<HTMLElement>, HTMLElement> & {
        src?: string;
        alt?: string;
        "camera-controls"?: boolean;
        "auto-rotate"?: boolean;
        exposure?: string;
        "shadow-intensity"?: string;
        loading?: "auto" | "lazy" | "eager";
      };
    }
  }
}

export {};
