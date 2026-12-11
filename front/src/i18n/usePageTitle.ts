import { useEffect } from "react";

/** Every page sets its (translated) titl follows language change. */
export function usePageTitle(title: string) {
  useEffect(() => {
    document.title = title + " – AREA";
  }, [title]);
}
