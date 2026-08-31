declare module "next/navigation" {
  export function redirect(url: string): never;
  export function useRouter(): { replace(url: string): void; refresh(): void };
}

declare module "next/headers" {
  type CookieOptions = Record<string, unknown>;
  type Cookie = { name: string; value: string; [key: string]: unknown };
  type CookieStore = {
    getAll(): Cookie[];
    set(name: string, value: string, options?: CookieOptions): void;
  };
  export function cookies(): Promise<CookieStore>;
}
