import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import PublicHeader from "../components/PublicHeader";
import { usePageTitle } from "../i18n/usePageTitle";

export default function Home() {
  const { t } = useTranslation();
  usePageTitle(t("nav.home"));

  return (
    <div className="landing">
      <PublicHeader />
      <main>
        <section className="hero">
          <h1>{t("home.title")}</h1>
          <div className="row actions center">
            <Link className="btn btn-primary btn-lg" to="/signup">
              {t("home.start")}
            </Link>
            <Link className="btn btn-lg" to="/login">
              {t("nav.login")}
            </Link>
          </div>
        </section>
        <ol className="features">
          <li>
            <h2>{t("home.step1Title")}</h2>
            <p>{t("home.step1Text")}</p>
          </li>
          <li>
            <h2>{t("home.step2Title")}</h2>
            <p>{t("home.step2Text")}</p>
          </li>
          <li>
            <h2>{t("home.step3Title")}</h2>
            <p>{t("home.step3Text")}</p>
          </li>
        </ol>
      </main>
    </div>
  );
}
