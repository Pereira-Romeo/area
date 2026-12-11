import i18n from "i18next";
import LanguageDetector from "i18next-browser-languagedetector";
import { initReactI18next } from "react-i18next";
import en from "./locales/en.json";
import fr from "./locales/fr.json";

export const languages = ["fr", "en"] as const;

//French and English, choice remembered, <html lang> 
function setPageLanguage(language: string) {
  document.documentElement.lang = language.split("-")[0];
}

i18n.on("languageChanged", setPageLanguage);

void i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources: { fr: { translation: fr }, en: { translation: en } },
    supportedLngs: languages,
    nonExplicitSupportedLngs: true,
    fallbackLng: "en",
    interpolation: { escapeValue: false },
    detection: {
      order: ["localStorage", "navigator"],
      lookupLocalStorage: "area.language",
      caches: ["localStorage"],
    },
  });

export default i18n;
