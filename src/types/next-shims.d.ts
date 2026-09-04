declare module "*.module.css" {
  const classes: Readonly<Record<string, string>>;
  export default classes;
}

declare module "next/navigation" {
  export function redirect(url: string): never;
  export function notFound(): never;
  export function useRouter(): {
    push(url: string): void;
    replace(url: string): void;
    refresh(): void;
  };
}

declare module "next/link" {
  import type { AnchorHTMLAttributes, ReactNode } from "react";
  type LinkProps = AnchorHTMLAttributes<HTMLAnchorElement> & {
    href: string;
    children?: ReactNode;
  };
  export default function Link(props: LinkProps): ReactNode;
}

declare module "next/image" {
  import type { ImgHTMLAttributes, ReactNode } from "react";
  type ImageProps = Omit<ImgHTMLAttributes<HTMLImageElement>, "src" | "width" | "height"> & {
    src: string;
    width?: number;
    height?: number;
    alt: string;
    fill?: boolean;
    sizes?: string;
    priority?: boolean;
    unoptimized?: boolean;
  };
  export default function Image(props: ImageProps): ReactNode;
}

declare module "next/headers" {
  type CookieOptions = Record<string, unknown>;
  type Cookie = { name: string; value: string; [key: string]: unknown };
  type CookieStore = {
    get(name: string): Cookie | undefined;
    getAll(): Cookie[];
    set(name: string, value: string, options?: CookieOptions): void;
    delete(name: string): void;
  };
  export function cookies(): Promise<CookieStore>;
}

declare module "next/font/google" {
  type FontOptions = {
    subsets?: string[];
    weight?: string[];
    display?: string;
    variable?: string;
  };
  type FontResult = {
    className: string;
    variable: string;
    style: { fontFamily: string };
  };
  export function Noto_Serif_SC(options: FontOptions): FontResult;
}
