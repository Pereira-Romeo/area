import type { CSSProperties } from "react";

type Props = { name: string; size?: number | string; className?: string };

export default function Icon({ name, size, className }: Props) {
  const style = { "--icon": 'url("/svg/' + name + '.svg")', width: size, height: size } as CSSProperties;
  return <span className={className ? "icon " + className : "icon"} style={style} aria-hidden="true" />;
}
