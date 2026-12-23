import type { CSSProperties, ImgHTMLAttributes } from "react";

type Props = Omit<ImgHTMLAttributes<HTMLImageElement>, "src"> & {
  src: string;
  alt: string;
  fill?: boolean;
  priority?: boolean;
  quality?: number;
  placeholder?: string;
};

/** next/image as a plain <img> (photos are already sized by Cloudinary or the build). */
export default function Image({ fill, priority, quality: _q, placeholder: _ph, style, loading, ...rest }: Props) {
  const fillStyle: CSSProperties | undefined = fill ? { position: "absolute", inset: 0, width: "100%", height: "100%", ...style } : style;
  return <img {...rest} style={fillStyle} loading={priority ? "eager" : loading ?? "lazy"} fetchPriority={priority ? "high" : undefined} decoding="async" />;
}
