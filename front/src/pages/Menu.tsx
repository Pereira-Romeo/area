import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { useAuth } from "../auth";
import { usePageTitle } from "../i18n/usePageTitle";
import { isNative } from "../platform";

export default function Menu() {
  const { t } = useTranslation();
  const { user } = useAuth();
  usePageTitle(t("menu.title"));

  return (
    <>
      <div className="page-head">
        <div>
          <h1>{t("menu.greeting", { name: user ? user.username : "" })}</h1>
        </div>
      </div>
      <div className="grid-2">
        <Link to="/app/areas" className="card">
          <span className="card-icon">
            <img src="/assets/area.png" alt="AREA" width="33" height="33" />
          </span>
          <span className="card-body">
            <strong>{t("menu.areas")}</strong>
            <span>{t("menu.areasText")}</span>
          </span>
        </Link>
        {!isNative && (
          <Link to="/app/areas/new" className="card">
            <span className="card-icon">
              <img src="/assets/new.png" alt="AREA" width="33" height="33" />
            </span>
            <span className="card-body">
              <strong>{t("menu.newArea")}</strong>
              <span>{t("menu.newAreaText")}</span>
            </span>
          </Link>
        )}
        <Link to="/app/services" className="card">
          <span className="card-icon">
              <img src="/assets/service.png" alt="AREA" width="33" height="33" />
          </span>
          <span className="card-body">
            <strong>{t("menu.services")}</strong>
            <span>{t("menu.servicesText")}</span>
          </span>
        </Link>
        <Link to="/app/history" className="card">
          <span className="card-icon">
              <img src="/assets/history.png" alt="AREA" width="33" height="33" />
          </span>
          <span className="card-body">
            <strong>{t("menu.history")}</strong>
            <span>{t("menu.historyText")}</span>
          </span>
        </Link>
      </div>
    </>
  );
}
