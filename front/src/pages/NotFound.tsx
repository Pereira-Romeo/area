import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import PublicHeader from "../components/PublicHeader";
import { usePageTitle } from "../i18n/usePageTitle";

export default function NotFound() {
  const { t } = useTranslation();
  usePageTitle(t("notFound.title"));

  return (
    <>
      <PublicHeader />
      <main className="hero">
        <h1>{t("notFound.title")}</h1>
        <div className="row actions center">
          <Link className="btn btn-primary" to="/">
            {t("notFound.back")}
          </Link>
        </div>
      </main>
    </>
  );
}
