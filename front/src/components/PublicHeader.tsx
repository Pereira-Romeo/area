import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { isNative } from "../platform";
import LanguageSwitch from "./LanguageSwitch";

export default function PublicHeader() {
  const { t } = useTranslation();

  return (
    <header className="header">
      <Link to="/" className="brand">AREA</Link>
      <nav aria-label={t("nav.label")}>
        {isNative && <Link to="/server">{t("nav.server")}</Link>}
        <Link to="/login">{t("nav.login")}</Link>
        <Link to="/signup" className="btn btn-primary">
          {t("nav.signup")}
        </Link>
        <LanguageSwitch />
      </nav>
    </header>
  );
}
