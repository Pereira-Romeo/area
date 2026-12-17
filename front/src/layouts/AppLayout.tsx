import { useTranslation } from "react-i18next";
import { Link, NavLink, Outlet } from "react-router-dom";
import Icon from "../components/Icon";
import LanguageSwitch from "../components/LanguageSwitch";
import { isNative } from "../platform";

export default function AppLayout() {
  const { t } = useTranslation();

  return (
    <>
      <header className="header">
        <Link to="/" className="brand">AREA</Link>
        <nav className="tabs" aria-label={t("nav.label")}>
          <NavLink to="/app" end>{t("nav.home")}</NavLink>
          <NavLink to="/app/areas" end>{t("nav.areas")}</NavLink>
          {!isNative && (
            <NavLink to="/app/areas/new" end>
              {t("nav.newArea")}
            </NavLink>
          )}
          <NavLink to="/app/services" end>{t("nav.services")}</NavLink>
          <NavLink to="/app/history" end>{t("nav.history")}</NavLink>
        </nav>
        <div className="header-tools">
          <LanguageSwitch />
          <NavLink to="/app/account" end className="icon-button" aria-label={t("nav.account")}>
            <Icon name="account" size={22} />
          </NavLink>
        </div>
      </header>
      <main>
        <Outlet />
      </main>
    </>
  );
}
