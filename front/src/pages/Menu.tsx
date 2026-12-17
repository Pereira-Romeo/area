import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { useAuth } from "../auth";
import { usePageTitle } from "../i18n/usePageTitle";
import { isNative } from "../platform";
import Icon from "../components/Icon";

function MenuIcon({ name }: { name: string }) {
  return (
    <span className="card-icon">
      <Icon name={name} size={26} />
    </span>
  );
}

export default function Menu() {
  const { t } = useTranslation();
  const { user } = useAuth();
  usePageTitle(t("menu.title"));

  return (
    <>
      <div className="page-head">
        <div>
          <h1>{t("menu.greeting", { name: user ? user.email : "" })}</h1>
        </div>
      </div>
      <div className="grid-2">
        <Link to="/app/areas" className="card">
          <MenuIcon name="areas" />
          <span className="card-body">
            <strong>{t("menu.areas")}</strong>
            <span>{t("menu.areasText")}</span>
          </span>
        </Link>
        {!isNative && (
          <Link to="/app/areas/new" className="card">
            <MenuIcon name="new-area" />
            <span className="card-body">
              <strong>{t("menu.newArea")}</strong>
              <span>{t("menu.newAreaText")}</span>
            </span>
          </Link>
        )}
        <Link to="/app/services" className="card">
          <MenuIcon name="services" />
          <span className="card-body">
            <strong>{t("menu.services")}</strong>
            <span>{t("menu.servicesText")}</span>
          </span>
        </Link>
        <Link to="/app/history" className="card">
          <MenuIcon name="history" />
          <span className="card-body">
            <strong>{t("menu.history")}</strong>
            <span>{t("menu.historyText")}</span>
          </span>
        </Link>
      </div>
    </>
  );
}
